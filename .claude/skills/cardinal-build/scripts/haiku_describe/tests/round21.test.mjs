// round21.test.mjs - round 20's one rule, now for rows given up as lost too, against the stand-in world (PGlite + the
// real setup SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake
// data only. The rule: every row whose photos are given up after being sent - set aside (its results never came down)
// OR lost (its POST's reply was lost and its batch was never found or read) - holds its photos until a person resumes.
// Before, a lost row's photos went back by themselves 26 hours after it was made, and were sent and paid for again
// with no resume (the twelfth round's money verifier, probes P1 and P2):
//   L1  (P1) a POST whose reply was lost, and a second batch of the same size made a minute later (an outside batch in
//       the workspace); results HTTP 500 for ever. After 26 hours both ended unreadable batches are deleted at
//       Anthropic and the row is given up as lost, booked: its photos are held, the job pauses on them.
//   L2  (P2) a POST whose reply was lost, its batch not visible to the key in use (the key was changed): the list reads
//       fine and shows nothing, so the row is lost after 30 minutes; at the end of its 26-hour watch the job pauses.
//   L3  the person's resume lets a lost row's held photos go (sent once more, described), keeps the row as evidence;
//       a resume while the lost row is still watched does not let them go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';

const say = (...a) => console.log('   ', ...a);
const apiError = (status, type) => new Response(JSON.stringify({ type: 'error', error: { type, message: 'fake ' + status } }),
                                                 { status, headers: { 'content-type': 'application/json' } });
const resultsDown = w => async (url, init) => {
  const u = new URL(String(url));
  if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) return apiError(500, 'api_error');
  return w.fetch(url, init);
};
const maxSends = w => Math.max(0, ...w.anthropic.sentPerPhoto.values());

// every clock the job reads moved back, as if this many minutes had gone by
function clock(w) {
  const c = { total: 0 };
  c.advance = async mins => {
    c.total += mins;
    const iv = `interval '${mins} minutes'`;
    await w.sql(`update public.photo_ai_batches set created_at = created_at - ${iv}, submitted_at = submitted_at - ${iv},
      lease_until = lease_until - ${iv}, collected_at = collected_at - ${iv}, abandoned_at = abandoned_at - ${iv},
      released_at = released_at - ${iv}`);
    await w.sql(`update public.photo_ai_queue set lease_until = lease_until - ${iv}, not_before = not_before - ${iv}`);
    await w.sql(`update public.photo_ai_state set updated_at = updated_at - ${iv}, post_hold_until = post_hold_until - ${iv},
      tick_until = tick_until - ${iv}, dl_run_at = array(select x - ${mins * 60} from unnest(dl_run_at) with ordinality as u(x, o) order by o) where id = 1`);
    for (const b of w.anthropic.batches.values()) b.created_at = new Date(Date.parse(b.created_at) - mins * 60000).toISOString();
  };
  return c;
}

// passes every `every` minutes for up to `hours`, until paused; then `after` more hours of passes while paused.
// Fails the moment any photo is sent a second time (no person has resumed in these tests).
async function drive(w, c, f, { hours, every = 5, after = 4 } = {}) {
  let pausedAt = null;
  const limit = c.total + hours * 60;
  while (c.total < limit && pausedAt === null) {
    await c.advance(every);
    await w.tick({ fetch: f });
    const S = await w.state();
    if (maxSends(w) > 1) assert.fail('a photo was sent a second time at ' + (c.total / 60).toFixed(1) + ' h with no resume, mode ' + S.mode);
    if (S.mode === 'paused') pausedAt = c.total;
  }
  assert.notEqual(pausedAt, null, 'the job paused within ' + hours + ' h of passes');
  const posts = w.anthropic.posts.length;
  for (let m = 0; m < after * 60; m += 30) { await c.advance(30); await w.tick({ fetch: f }); }
  const S = await w.state();
  assert.equal(S.mode, 'paused', 'still paused with no resume');
  assert.equal(w.anthropic.posts.length, posts, 'nothing sent while paused');
  assert.equal(maxSends(w), 1, 'no photo sent twice');
  return { pausedAt, S };
}

const heldRe = /^held: \d+ photos from batches that could not be downloaded are held \(.*\)\. Resume to send them again, or check the RUNBOOK$/;
const lostRow = async w => (await w.sql(`select id, status, batch_id, note, cost_usd, reserved_usd, released_at
                                           from public.photo_ai_batches where note like 'lost:%' order by id`));

test('L1 (P1). lost POST + a second same-size batch, results 500 for ever: never sent twice, ends paused on the held photos', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network'] } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const f = resultsDown(w);
  await w.tick({ fetch: f });
  const mine = [...w.anthropic.batches.values()][0];
  assert.ok(mine, 'the lost POST made a batch');
  w.anthropic.batches.set('msgbatch_outside1', { id: 'msgbatch_outside1', type: 'message_batch', processing_status: 'in_progress',
    created_at: new Date(Date.parse(mine.created_at) + 60000).toISOString(), requests: ['x1', 'x2', 'x3', 'x4', 'x5'], results: null });
  const c = clock(w);
  const { pausedAt, S } = await drive(w, c, f, { hours: 40 });
  say('paused at', (pausedAt / 60).toFixed(1), 'h:', String(S.reason).slice(0, 200));
  assert.match(String(S.reason), heldRe);
  assert.match(String(S.reason), /^held: 5 photos /);
  const rows = await lostRow(w);
  assert.equal(rows.length, 1, 'given up as lost');
  assert.match(String(rows[0].note), /^lost: 2 ended batch\(es\) .* deleted at Anthropic; its reserved amount is booked; its photos are held until a person resumes the job/);
  assert.equal(Number(rows[0].cost_usd), Number(rows[0].reserved_usd), 'booked at its reserved amount');
  assert.equal(rows[0].released_at, null, 'not let go without a resume');
  assert.ok(w.anthropic.deleted.includes(mine.id), 'its batch deleted at Anthropic');
  assert.deepEqual(S.held.ledger_ids.map(Number), [Number(rows[0].id)], 'the lost row is the held one');
});

test('L2 (P2). lost POST, its batch not visible to the current key: never sent twice, pauses when the watch ends', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network'] } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  await w.tick();
  const mine = [...w.anthropic.batches.values()][0];
  w.anthropic.opts.hidden.add(mine.id);
  const c = clock(w);
  const { pausedAt, S } = await drive(w, c, w.fetch, { hours: 40 });
  say('paused at', (pausedAt / 60).toFixed(1), 'h:', String(S.reason).slice(0, 200));
  assert.ok(pausedAt >= 26 * 60, 'held only once its 26-hour watch is over (paused at ' + (pausedAt / 60).toFixed(1) + ' h)');
  assert.match(String(S.reason), heldRe);
  const rows = await lostRow(w);
  assert.equal(rows.length, 1);
  assert.match(String(rows[0].note), /^lost: no batch at Anthropic carries this ledger id \(list read\); its photos are held with it until a person resumes the job after its 26-hour watch/);
});

test('L3. a resume lets a lost row\'s held photos go (sent once more, described); one still watched stays held', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network'] } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  await w.tick();
  const mine = [...w.anthropic.batches.values()][0];
  w.anthropic.opts.hidden.add(mine.id);
  const c = clock(w);
  for (let i = 0; i < 4; i++) { await c.advance(15); await w.tick(); }
  let L = (await lostRow(w))[0];
  assert.ok(L, 'given up as lost after 30 minutes');
  assert.equal((await w.state()).mode, 'run');
  // a resume while L is still watched (a pause from elsewhere): its photos stay with it
  await w.set({ mode: 'paused', resume_mode: 'run', reason: 'a person paused it' });
  await D.execNotices(w.db, D.sqlFile('photo_describe_resume.sql'));
  L = (await lostRow(w))[0];
  assert.equal(L.released_at, null, 'not let go inside the watch');
  assert.equal(Number((await w.sql(`select count(*)::int n from public.photo_ai_work`))[0].n), 0, 'its photos still held');
  // past the watch: the job pauses on the held photos
  await c.advance(26 * 60);
  await w.tick();
  let S = await w.state();
  assert.equal(S.mode, 'paused');
  assert.match(String(S.reason), heldRe);
  assert.equal(maxSends(w), 1, 'not sent again with no resume');
  // the person resumes (the admin page's resume): the photos go back with no try used and are sent once more
  await w.set({ expect_mode: 'paused', mode: 'run', resume_mode: null, reason: null, clear_hold: true, updated_by: 'admin' });
  L = (await lostRow(w))[0];
  assert.notEqual(L.released_at, null, 'released by the resume');
  assert.equal(L.status, 'failed', 'row kept as evidence');
  assert.equal(Number((await w.state()).held.batches), 0, 'nothing held after the resume');
  const tries = await w.sql(`select attempts from public.photo_ai_queue where source = 'cc'`);
  assert.ok(tries.every(t => Number(t.attempts) === 0), 'no try used');
  for (let i = 0; i < 4; i++) { await c.advance(10); await w.tick(); }
  S = await w.state();
  assert.equal(S.mode, 'run', String(S.reason));
  assert.equal(maxSends(w), 2, 'sent once more, after the resume only');
  const desc = Number((await w.sql(`select count(*)::int n from public.companycam_photos where ai_model is not null`))[0].n);
  assert.equal(desc, 5, 'described after the resume');
});
