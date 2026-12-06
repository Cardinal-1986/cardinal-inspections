// round20.test.mjs - round 20's one rule, against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
// The rule: the photos of a batch set aside (its results never came down) NEVER go back to the queue on their own.
// When its 26-hour watch ends (Anthropic has finished it for certain) the job pauses ("held: N photos from batches that
// could not be downloaded are held ... Resume to send them again, or check the RUNBOOK") and the row is kept; only a
// resume lets them go. Before, they came back by themselves after the watch, and the shapes below sent them again, and
// paid for them twice, with nobody told (the eleventh verifier's probes M1-M4 and the endless results 429). Each test
// asserts that no photo is ever sent twice without a person resuming, and that the job ends paused.
//   H1  (M1) a pending row adopted late (POST reply lost, adopted by size and time after 26 h), new photos arriving
//       right after, results HTTP 500 for ever
//   H2  (endless 429) results downloads answer 429 for ever, two batches, 5-minute passes
//   H3  (M3) retrieve answers 500 for ever (GET /v1/messages/batches/:id), two batches made in the same passes
//   H4  (M4) results 500 for ever, the last two batches ending 0 and 15 minutes apart, nothing new to send
//   H5  a resume lets the held photos go (sent once more, described), keeps the row as evidence; a resume while a
//       set-aside batch is still in its watch does not let its photos go
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';

const say = (...a) => console.log('   ', ...a);
const apiError = (status, type) => new Response(JSON.stringify({ type: 'error', error: { type, message: 'fake ' + status } }),
                                                 { status, headers: { 'content-type': 'application/json' } });
const resultsDown = (w, status = 500) => async (url, init) => {
  const u = new URL(String(url));
  if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) return apiError(status, status === 429 ? 'rate_limit_error' : 'api_error');
  return w.fetch(url, init);
};
const retrieveDown = w => async (url, init) => {
  const u = new URL(String(url));
  const m = String((init && init.method) || 'GET').toUpperCase();
  if (u.origin === F.FAKE_BASE && /\/messages\/batches\/[^/]+(\/results)?$/.test(u.pathname) && m === 'GET') return apiError(500, 'api_error');
  return w.fetch(url, init);
};
const maxSends = w => Math.max(0, ...w.anthropic.sentPerPhoto.values());

// every clock the job reads moved back, as if this many minutes had gone by
function clock(w) {
  const c = { total: 0 };
  c.advance = async mins => {
    c.total += mins;
    const iv = `interval '${mins} minutes'`;
    // released_at only where it exists (the negative control runs these tests against round 19's SQL, which lacks it)
    if (c.rel === undefined) {
      c.rel = (await w.sql(`select count(*)::int n from information_schema.columns
                             where table_schema = 'public' and table_name = 'photo_ai_batches' and column_name = 'released_at'`))[0].n > 0;
    }
    await w.sql(`update public.photo_ai_batches set created_at = created_at - ${iv}, submitted_at = submitted_at - ${iv},
      lease_until = lease_until - ${iv}, collected_at = collected_at - ${iv}, abandoned_at = abandoned_at - ${iv}` +
      (c.rel ? `, released_at = released_at - ${iv}` : ''));
    await w.sql(`update public.photo_ai_queue set lease_until = lease_until - ${iv}, not_before = not_before - ${iv}`);
    await w.sql(`update public.photo_ai_state set updated_at = updated_at - ${iv}, post_hold_until = post_hold_until - ${iv},
      tick_until = tick_until - ${iv}, dl_run_at = array(select x - ${mins * 60} from unnest(dl_run_at) with ordinality as u(x, o) order by o) where id = 1`);
    for (const b of w.anthropic.batches.values()) b.created_at = new Date(Date.parse(b.created_at) - mins * 60000).toISOString();
  };
  return c;
}

async function addPhotos(w, from, n) {
  for (let i = from; i < from + n; i++) {
    const id = String(700000000 + i);
    await w.sql(`insert into public.companycam_photos (id, description, captured_at, project_id, creator_name, preview_url,
        thumb_url, synced_at, project_name, project_address)
      values ($1, null, now(), 'p1', 'Crew Member', $2, $3, now() - interval '3 hours', 'Test Job p1', '1 Test Street')`,
      [id, 'https://static.companycam.com/lambda/projects/p1/' + id + '.jpg?d=400x400',
       'https://static.companycam.com/lambda/projects/p1/' + id + '.jpg?d=200x200']);
  }
  await F.wireImages(w.db, w.cdn, w.storage);
}

// passes every `every` minutes for up to `hours`, until paused; then `after` more hours of passes while paused.
// Fails the moment any photo is sent a second time (no person has resumed in these tests).
async function drive(w, c, f, { hours, every = 5, after = 4, onPass } = {}) {
  let pausedAt = null;
  const limit = c.total + hours * 60;
  while (c.total < limit && pausedAt === null) {
    if (onPass) await onPass(c.total);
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

test('H1 (M1). a pending row adopted after 26 h, new photos right after, results 500 for ever: never sent twice, ends paused', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network'] } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const f = resultsDown(w, 500);
  const c = clock(w);
  await w.tick();
  for (const mins of [31, 90, 24 * 60, 60]) { await c.advance(mins); await w.tick({ fetch: f }); }
  const L = (await w.sql(`select id, note from public.photo_ai_batches where note like 'adopted by size and time%'`))[0];
  assert.ok(L, 'the pending row was adopted by size and time');
  await addPhotos(w, 101, 5);
  const { pausedAt, S } = await drive(w, c, f, { hours: 60 });
  const row = (await w.sql(`select abandoned_at is not null aside, released_at, note from public.photo_ai_batches where id = $1`, [L.id]))[0];
  say('paused at', (pausedAt / 60).toFixed(1), 'h:', String(S.reason).slice(0, 160));
  assert.equal(row.aside, true, 'L set aside');
  assert.equal(row.released_at, null, 'its photos not let go without a resume');
  assert.doesNotMatch(String(row.note), /go back now/, 'round 18\'s late-adopted shortcut is gone');
});

test('H2. results 429 for ever, two batches: never sent twice, ends paused on the held photos', async () => {
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const c = clock(w);
  const { pausedAt, S } = await drive(w, c, resultsDown(w, 429), { hours: 70, every: 15 });
  say('paused at', (pausedAt / 60).toFixed(1), 'h:', String(S.reason).slice(0, 200));
  assert.match(String(S.reason), heldRe, 'a 429 never counts toward the outage pause: it ends in the held pause');
  assert.ok(Number(S.held.photos) >= 5, 'held photos counted: ' + JSON.stringify(S.held));
});

test('H3 (M3). retrieve 500 for ever, two batches made close together: never sent twice, ends paused', async () => {
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const c = clock(w);
  const { pausedAt, S } = await drive(w, c, retrieveDown(w), { hours: 70, every: 5 });
  say('paused at', (pausedAt / 60).toFixed(1), 'h:', String(S.reason).slice(0, 200));
  assert.match(String(S.reason), /^(held|results): /);
});

for (const gap of [0, 15]) {
  test('H4 (M4). results 500 for ever, the last two batches ending ' + gap + ' min apart: never sent twice, ends paused', async () => {
    const w = await world({ seed: { cc: 10, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
    await startIn(w, 'run', { batch_n: 5, probe_ok: true });
    w.anthropic.opts.autoEnd = false;
    const f = resultsDown(w, 500);
    const c = clock(w);
    for (let i = 0; i < 2; i++) await w.tick({ fetch: f });
    const bs = [...w.anthropic.batches.values()];
    assert.equal(bs.length, 2, 'two batches sent');
    bs[0].processing_status = 'ended';
    if (!gap) bs[1].processing_status = 'ended';
    w.anthropic.opts.autoEnd = true;
    const { pausedAt, S } = await drive(w, c, f, { hours: 60,
      onPass: t => { if (gap && t >= gap) bs[1].processing_status = 'ended'; } });
    say('gap', gap, ': paused at', (pausedAt / 60).toFixed(1), 'h:', String(S.reason).slice(0, 200));
    assert.match(String(S.reason), heldRe);
  });
}

test('H5. a resume lets the held photos go (sent once more, described) and keeps the row; one in its watch stays held', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const f = resultsDown(w, 500);
  const c = clock(w);
  await w.tick();
  const A = (await w.sql(`select id from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0];
  for (let i = 0; i < 4; i++) { await c.advance(15); await w.tick({ fetch: f }); }
  let row = (await w.sql(`select abandoned_at is not null aside from public.photo_ai_batches where id = $1`, [A.id]))[0];
  assert.equal(row.aside, true, 'A set aside after its failed reads');
  assert.equal((await w.state()).mode, 'run', 'one batch alone does not pause');
  // a resume while A is still in its watch (a pause from elsewhere): its photos stay with it
  await w.set({ mode: 'paused', resume_mode: 'run', reason: 'a person paused it' });
  await D.execNotices(w.db, D.sqlFile('photo_describe_resume.sql'));
  row = (await w.sql(`select released_at from public.photo_ai_batches where id = $1`, [A.id]))[0];
  assert.equal(row.released_at, null, 'not let go inside the watch');
  assert.equal(Number((await w.sql(`select count(*)::int n from public.photo_ai_work`))[0].n), 0, 'its photos still held');
  // past the watch: the job pauses on the held photos
  await c.advance(26 * 60);
  await w.tick({ fetch: f });
  let S = await w.state();
  assert.equal(S.mode, 'paused');
  assert.match(String(S.reason), heldRe);
  assert.match(String(S.reason), /^held: 5 photos /);
  assert.equal(Number((await w.sql(`select count(*)::int n from public.photo_ai_work`))[0].n), 0, 'held while paused');
  for (let i = 0; i < 3; i++) { await c.advance(60); await w.tick({ fetch: f }); }
  assert.equal(maxSends(w), 1, 'not sent again with no resume');
  assert.equal((await w.state()).mode, 'paused');
  // the person resumes (the admin page's resume): the photos go back with no try used and are sent once more
  await w.set({ expect_mode: 'paused', mode: 'run', resume_mode: null, reason: null, clear_hold: true, updated_by: 'admin' });
  row = (await w.sql(`select released_at is not null rel, abandoned_at is not null aside, status, note from public.photo_ai_batches where id = $1`, [A.id]))[0];
  assert.deepEqual([row.rel, row.aside, row.status], [true, true, 'failed'], 'row kept as evidence, released');
  assert.match(String(row.note), /held with it until a person resumes/);
  const tries = await w.sql(`select attempts from public.photo_ai_queue where source = 'cc'`);
  assert.ok(tries.every(t => Number(t.attempts) === 0), 'no try used');
  for (let i = 0; i < 4; i++) { await c.advance(10); await w.tick(); }
  S = await w.state();
  assert.equal(S.mode, 'run', String(S.reason));
  assert.equal(maxSends(w), 2, 'sent once more, after the resume only');
  const desc = Number((await w.sql(`select count(*)::int n from public.companycam_photos where ai_model is not null`))[0].n);
  assert.equal(desc, 5, 'described after the resume');
});
