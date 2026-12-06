// round18.test.mjs - the round-18 review fixes, against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   S1  a stale set-aside run: batch A fails on 3 passes (0, 5 and 10 minutes) and is set aside; nothing comes down for
//       an hour; batch B then fails once (at 70 minutes). Round 19: the job PAUSES ("4 passes over 70 minutes from 2
//       batches"): round 18's 60-minute window, which made this "no pause", is taken out again (it let an outage that
//       never ends go unpaused; tests/round19.test.mjs), and an extra pause that needs a resume is the safe direction.
//   S2  a pending row (POST reply lost) adopted by size and time after 26 hours, then set aside. Round 20 changed this
//       test: round 18 closed it at the next pass with its photos back at once, and the eleventh verifier showed those
//       photos were then sent and paid for again during the outage (probe M1). Now it is watched 26 hours from when it
//       was set aside like any other, its photos held all the while and after; the job pauses on them (held) with no
//       photo sent twice, and a resume lets them go to be described
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';

const say = (...a) => console.log('   ', ...a);
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const described = w => n(w, `select ((select count(*) from public.companycam_photos where ai_model is not null)
                                   + (select count(*) from public.project_photos where ai_model is not null))::int n`);
const expireCollecting = w => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
const apiError = (status, type) => new Response(JSON.stringify({ type: 'error', error: { type, message: 'fake ' + status } }),
                                                 { status, headers: { 'content-type': 'application/json' } });
// the job's run of passes moved back, as if this many minutes had gone by
const runBack = (w, mins) => w.sql(`update public.photo_ai_state set dl_run_at = array(select x - $1::bigint from unnest(dl_run_at)
                                      with ordinality as u(x, o) order by o) where id = 1`, [Math.round(mins * 60)]);

test('S1. batch A fails on 3 passes (0, 5, 10 min) and is set aside; an hour on, batch B fails once: the job pauses (round 19)', async () => {
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  for (let i = 0; i < 2; i++) await w.tick();
  const rows = await w.sql(`select id, batch_id from public.photo_ai_batches where kind = 'run' order by id`);
  assert.equal(rows.length, 2, 'two batches sent');
  const [A, B] = rows;
  const fake = id => [...w.anthropic.batches.values()].find(b => b.id === id);
  fake(A.batch_id).processing_status = 'ended';             // A has ended, B is still running
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) return apiError(500, 'api_error');
    return w.fetch(url, init);
  };
  for (const [i, at] of [[0, 0], [1, 5], [2, 10]]) {
    if (i) { await runBack(w, 5); await expireCollecting(w); }
    await w.tick({ fetch: f });
    const S = await w.state();
    say('A at', at, 'min:', S.mode, '| passes', S.dl_run_passes, '| batches', S.dl_run_batches);
    assert.equal(S.mode, 'run', String(S.reason));
  }
  const a = (await w.sql(`select abandoned_at is not null aside, dl_fails from public.photo_ai_batches where id = $1`, [A.id]))[0];
  assert.deepEqual([a.aside, a.dl_fails], [true, 3], 'A set aside after 3 failed reads');
  let S = await w.state();
  assert.deepEqual([Number(S.dl_run_passes), Number(S.dl_run_batches)], [3, 1]);
  // an hour on (B fails at 70 minutes): nothing came down in between
  await runBack(w, 60);
  fake(B.batch_id).processing_status = 'ended';
  w.anthropic.opts.autoEnd = true;
  await w.tick({ fetch: f });
  S = await w.state();
  const b = (await w.sql(`select dl_fails from public.photo_ai_batches where id = $1`, [B.id]))[0];
  say('B at 70 min:', S.mode, '| run', S.dl_fails_in_row, 'failure(s),', S.dl_run_passes, 'pass(es),', S.dl_run_batches, 'batch(es) |', S.reason);
  assert.equal(b.dl_fails, 1, 'B failed once');
  // round 19 (round 18's 60-minute window taken out): A stays in the run as evidence, nothing worked in between, so
  // B's one failure makes 4 passes over 70 minutes from 2 batches: the job pauses (a resume starts the run again)
  assert.equal(S.mode, 'paused', 'paused: ' + S.reason);
  assert.match(String(S.reason), /^results: result downloads failed on 4 passes over 70 minutes \(4 failures from 2 batches\)/);
  assert.deepEqual([Number(S.dl_fails_in_row), Number(S.dl_run_passes), Number(S.dl_run_batches)], [4, 4, 2],
                   'A\'s passes stay in the run');
});

test('S2. a pending row adopted by size and time after 26 hours, then set aside: watched 26 hours from then, its photos held until a resume (round 20), never sent twice', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network'] } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const fetch500 = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) return apiError(500, 'api_error');
    return w.fetch(url, init);
  };
  let total = 0;
  async function advance(mins) {
    total += mins;
    const iv = `interval '${mins} minutes'`;
    await w.sql(`update public.photo_ai_batches set created_at = created_at - ${iv}, submitted_at = submitted_at - ${iv},
      lease_until = lease_until - ${iv}, collected_at = collected_at - ${iv}, abandoned_at = abandoned_at - ${iv}`);
    await w.sql(`update public.photo_ai_queue set lease_until = lease_until - ${iv}, not_before = not_before - ${iv}`);
    await w.sql(`update public.photo_ai_state set updated_at = updated_at - ${iv}, post_hold_until = post_hold_until - ${iv},
      tick_until = tick_until - ${iv}, dl_run_at = array(select x - ${mins * 60} from unnest(dl_run_at) with ordinality as u(x, o) order by o) where id = 1`);
    for (const b of w.anthropic.batches.values()) b.created_at = new Date(Date.parse(b.created_at) - mins * 60000).toISOString();
  }
  await w.tick();
  const row = async () => (await w.sql(`select status, batch_id, note, abandoned_at is not null aside, deleted_at is not null deleted,
                                               extract(epoch from (now() - created_at))::int age_s,
                                               extract(epoch from (abandoned_at - created_at))::int aside_from_made_s
                                          from public.photo_ai_batches where id = 2`))[0];
  assert.equal((await row()).status, 'pending');
  for (const mins of [31, 90, 24 * 60, 60]) { await advance(mins); await w.tick({ fetch: fetch500 }); }
  let r = await row();
  assert.match(String(r.note), /^adopted by size and time/, 'adopted by size and time after 26 hours');
  let asideAt = null, deletedAt = null;
  const maxSends = () => Math.max(0, ...w.anthropic.sentPerPhoto.values());
  for (let i = 0; i < 300 && !r.deleted; i++) {
    await advance(11);
    await w.tick({ fetch: fetch500 });
    r = await row();
    if (r.aside && asideAt === null) {
      asideAt = total;
      say('set aside at', (total / 60).toFixed(1), 'h:', r.note, '| abandoned_at - created_at', r.aside_from_made_s, 's');
      assert.doesNotMatch(String(r.note), /go back now/, 'round 18\'s late shortcut is gone');
      assert.match(String(r.note), /its photos are held with it until a person resumes the job/);
      assert.ok(r.aside_from_made_s > 26 * 3600, 'its watch counts from when it was set aside');
    }
    if (r.deleted) deletedAt = total;
    assert.equal(maxSends(), 1, 'no photo sent twice (' + (total / 60).toFixed(1) + ' h)');
  }
  say('deleted at Anthropic at', (deletedAt / 60).toFixed(1), 'h from when it was made; set aside at', (asideAt / 60).toFixed(1), 'h');
  assert.ok(asideAt !== null && deletedAt !== null);
  assert.ok(deletedAt - asideAt >= 26 * 60, 'watched 26 hours after it was set aside');
  assert.ok(w.anthropic.deleted.includes(r.batch_id), 'deleted at Anthropic');
  // its photos are still held by it, and the job is paused on them (nothing sent twice)
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where ledger_id = 2`), 5, 'its photos held by it');
  let S = await w.state();
  assert.equal(S.mode, 'paused', String(S.reason));
  assert.match(String(S.reason), /^held: 5 photos from batches that could not be downloaded are held \(1 batch set aside/);
  assert.equal(maxSends(), 1);
  // the outage over: the person resumes; every photo described, none given up
  await D.execNotices(w.db, D.sqlFile('photo_describe_resume.sql'));
  await expireCollecting(w);
  const end = await w.runUntilQuiet(30);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await described(w), 5);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status in ('gave_up', 'failed')`), 0, 'none given up');
  assert.equal(maxSends(), 2, 'sent once more, after the resume only');
});
