// round19.test.mjs - the round-19 fix, against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
// Round 18 counted the job's run of failed downloads over the last 60 minutes only; a results outage that never ends,
// with batches ending more than an hour apart, then never paused: each batch was set aside, its photos came back and
// were sent, and paid for, again. Round 19 takes the window out (the run as at round 17: no time limit).
//   O1  the reviewer's probe: batch A fails on 3 passes (0, 5, 10 min), batch B ends 70 minutes on and fails at 70,
//       75 and 80 minutes (HTTP 500 on every results download): the job pauses
//   O2  a trickle: batches end 2 hours apart during an outage that never ends: the job pauses before any photo is
//       sent a second time (and before any set-aside batch's photos come back)
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';

const say = (...a) => console.log('   ', ...a);
const expireCollecting = w => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
const apiError = (status, type) => new Response(JSON.stringify({ type: 'error', error: { type, message: 'fake ' + status } }),
                                                 { status, headers: { 'content-type': 'application/json' } });
// the job's run of passes moved back, as if this many minutes had gone by
const runBack = (w, mins) => w.sql(`update public.photo_ai_state set dl_run_at = array(select x - $1::bigint from unnest(dl_run_at)
                                      with ordinality as u(x, o) order by o) where id = 1`, [Math.round(mins * 60)]);
const outage = w => async (url, init) => {
  const u = new URL(String(url));
  if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) return apiError(500, 'api_error');
  return w.fetch(url, init);
};
const maxSends = w => Math.max(0, ...w.anthropic.sentPerPhoto.values());

test('O1. outage never ends: A fails at 0/5/10 min, B ends 70 minutes on and fails at 70/75/80: the job pauses', async () => {
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  for (let i = 0; i < 2; i++) await w.tick();
  const [A, B] = await w.sql(`select id, batch_id from public.photo_ai_batches where kind = 'run' order by id`);
  assert.ok(A && B, 'two batches sent');
  const fake = id => [...w.anthropic.batches.values()].find(b => b.id === id);
  fake(A.batch_id).processing_status = 'ended';
  const f = outage(w);
  for (let i = 0; i < 3; i++) { if (i) { await runBack(w, 5); await expireCollecting(w); } await w.tick({ fetch: f }); }
  assert.equal((await w.state()).mode, 'run', 'one batch alone never pauses');
  const a = (await w.sql(`select abandoned_at is not null aside from public.photo_ai_batches where id = $1`, [A.id]))[0];
  assert.equal(a.aside, true, 'A set aside');
  await runBack(w, 60);
  fake(B.batch_id).processing_status = 'ended';
  const log = [];
  for (let i = 0; i < 3; i++) {
    if (i) { await runBack(w, 5); await expireCollecting(w); }
    await w.tick({ fetch: f });
    const S = await w.state();
    log.push([S.mode, Number(S.dl_run_passes), Number(S.dl_run_minutes), Number(S.dl_run_batches)]);
  }
  say('B at 70/75/80 min:', JSON.stringify(log));
  const S = await w.state();
  assert.equal(S.mode, 'paused', 'paused: ' + S.reason);
  assert.match(String(S.reason), /^results: result downloads failed on \d+ passes over \d+ minutes \(\d+ failures from 2 batches\)/);
  assert.equal(log[0][0], 'paused', 'paused at B\'s first failure, with A still in the run');
  assert.equal(maxSends(w), 1, 'no photo sent twice');
});

test('O2. a trickle: batches end 2 hours apart during an outage that never ends: paused before any photo is sent a second time', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const f = outage(w);
  let total = 0;
  // every clock the job reads moved back, as if this many minutes had gone by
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
  for (let i = 0; i < 4; i++) await w.tick({ fetch: f });
  const sent = await w.sql(`select id, batch_id from public.photo_ai_batches where kind = 'run' and batch_id is not null order by id`);
  say('batches sent at the start:', sent.length);
  assert.ok(sent.length >= 2, 'at least two batches sent');
  let pausedAt = null, ended = 0;
  // up to 32 hours: past the 26 hours after which a set-aside batch's photos would come back and be sent again
  for (let step = 0; step < 16 && pausedAt === null; step++) {
    if (step) await advance(120 - 10);
    // the next batch still running at Anthropic ends now (one every 2 hours)
    const next = [...w.anthropic.batches.values()].find(b => b.processing_status !== 'ended');
    if (next) { next.processing_status = 'ended'; ended++; }
    for (let i = 0; i < 3; i++) {
      if (i) await advance(5);
      await w.tick({ fetch: f });
      const S = await w.state();
      if (maxSends(w) > 1) assert.fail('a photo was sent a second time at ' + (total / 60).toFixed(1) + ' h, mode ' + S.mode);
      if (S.mode === 'paused') { pausedAt = total; say('paused at', (total / 60).toFixed(1), 'h after', ended, 'batch(es) ended:', S.reason); break; }
    }
  }
  assert.notEqual(pausedAt, null, 'the job paused during an outage that never ends');
  assert.match(String((await w.state()).reason), /^results: result downloads failed on \d+ passes over \d+ minutes/);
  assert.equal(maxSends(w), 1, 'no photo sent a second time');
  assert.ok(pausedAt < 26 * 60, 'paused before a set-aside batch\'s photos could come back: ' + pausedAt + ' min');
  // and nothing new is sent once paused
  const posts = w.anthropic.posts.length;
  for (let i = 0; i < 3; i++) { await advance(30); await w.tick({ fetch: f }); }
  assert.equal(w.anthropic.posts.length, posts, 'no batch sent while paused');
  assert.equal(maxSends(w), 1);
});
