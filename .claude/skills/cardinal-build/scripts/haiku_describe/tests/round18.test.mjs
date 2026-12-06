// round18.test.mjs - the round-18 review fixes, against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   S1  a stale set-aside run: batch A fails on 3 passes (0, 5 and 10 minutes) and is set aside; nothing comes down for
//       an hour; batch B then fails once (at 70 minutes): no pause (before, A's old passes stayed in the run and B's one
//       failure made "4 passes over 70 minutes from 2 batches"). The run starts again from B's failure.
//   S2  a pending row (POST reply lost) adopted by size and time after 26 hours, then set aside: closed at the next pass
//       (deleted at Anthropic, its photos back) - about 26 hours from when it was made, not 26 more (about 52 in all)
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

test('S1. batch A fails on 3 passes (0, 5, 10 min) and is set aside; an hour on, batch B fails once: no pause, the run starts again', async () => {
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
  assert.equal(S.mode, 'run', 'no pause: ' + S.reason);
  assert.doesNotMatch(String(S.reason), /^results: result downloads failed on/);
  assert.deepEqual([Number(S.dl_fails_in_row), Number(S.dl_run_passes), Number(S.dl_run_batches)], [1, 1, 1],
                   'A\'s hour-old passes dropped out; the run starts again from B');
  // and a direct check of the window: B failing again 2 minutes on is a second pass of a recent run
  await runBack(w, 2);
  const r = await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_dl_failed', { ledger_id: B.id });
  assert.deepEqual([r.job_passes, r.job_in_row, r.job_batches], [2, 2, 1]);
  assert.ok(r.job_span_s >= 120 && r.job_span_s < 200, String(r.job_span_s));
});

test('S2. a pending row adopted by size and time after 26 hours, then set aside: closed at the next pass, about 26 hours from when it was made, not 52', async () => {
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
  for (let i = 0; i < 300 && !r.deleted; i++) {
    await advance(11);
    await w.tick({ fetch: fetch500 });
    r = await row();
    if (r.aside && asideAt === null) {
      asideAt = total;
      say('set aside at', (total / 60).toFixed(1), 'h:', r.note, '| abandoned_at - created_at', r.aside_from_made_s, 's');
      assert.match(String(r.note), /it was made more than 26 hours ago, so its photos go back now/);
      assert.equal(r.aside_from_made_s, 0, 'its watch counts from when it was made');
    }
    if (r.deleted) deletedAt = total;
  }
  say('deleted at Anthropic at', (deletedAt / 60).toFixed(1), 'h from when it was made; set aside at', (asideAt / 60).toFixed(1), 'h');
  assert.ok(asideAt !== null && deletedAt !== null);
  assert.ok(deletedAt - asideAt <= 22, 'closed at the next pass after it was set aside, not 26 hours later');
  assert.ok(deletedAt < 28 * 60, 'about 26 hours in all, not 52: ' + deletedAt + ' min');
  assert.ok(w.anthropic.deleted.includes(r.batch_id), 'deleted at Anthropic');
  // its photos are no longer held by it (back with no try used; the job sent them again while the outage went on)
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where ledger_id = 2`), 0, 'no photo held by it');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status in ('gave_up', 'failed')`), 0, 'none given up');
  // the outage over (resume if it paused meanwhile): every photo described
  if ((await w.state()).mode === 'paused') await D.execNotices(w.db, D.sqlFile('photo_describe_resume.sql'));
  await expireCollecting(w);
  const end = await w.runUntilQuiet(30);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await described(w), 5);
});
