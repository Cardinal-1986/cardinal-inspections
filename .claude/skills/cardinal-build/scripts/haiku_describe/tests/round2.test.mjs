// round2.test.mjs - the round-2 review fixes, each against the stand-in world (PGlite + the real setup SQL, the
// real @anthropic-ai/sdk talking to the in-process fake Anthropic). Fake data only; nothing leaves this process.
//   1  lost replies are found by the ledger marker in custom_id, never by size; a 5xx / 529 / timeout on the POST
//      keeps the photos with the row until the batch is found or the list proves there is none
//   2  a batch Anthropic will not show (404) pauses the job, books nothing, uses no try
//   3  the calls go through the official SDK (headers, request shape, no retries, no key on a redirect)
//   4  side, stage and tags are compared without regard to case and stored lowercase (round 7: the choice codes)
//   5  Perch sends the display copy, never orig/; no image over 5 MB as base64; one POST stays under the byte cap
//   6  database errors are cut to a code and a short redacted message, in the reply and the log
//   8  companycam-sync sample_captions is retired: 410, nothing fetched, nothing written
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, GOOD_TEXT, ok, ENV, KEYS, FAKE_BASE, fixture } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { SUPABASE_URL, rpcAs } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const PER_REQ = 0.5 * (2222 * 0.10 + 60 * 0.50) / 1e6;
const near = (a, b, eps = 2e-6) => Math.abs(Number(a) - Number(b)) <= eps;
const say = (...a) => console.log('   ', ...a);
const ledger = async (w, id) => (await w.sql(`select * from public.photo_ai_batches where id = $1`, [id]))[0];
const backdate = (w, id, mins) => w.sql(`update public.photo_ai_batches set created_at = now() - make_interval(mins => $2) where id = $1`, [id, mins]);
async function described(w) {
  return (await w.sql(`select (select count(*) from public.companycam_photos where ai_model is not null)::int cc,
                              (select count(*) from public.project_photos where ai_model is not null)::int pp`))[0];
}
async function triesUsed(w) {
  return (await w.sql(`select coalesce(sum(attempts), 0)::int n from public.photo_ai_queue`))[0].n;
}
async function spent(w) {
  return Number((await w.sql(`select coalesce(sum(cost_usd),0) s from public.photo_ai_batches where status = 'collected' and kind <> 'probe'`))[0].s);
}

// ------------------------------------------------------------------------------------------------ pure parts

test('1/6 pure: the custom_id carries the ledger id; markers read back; errors are redacted', () => {
  const cid = E.customId({ source: 'pp', id: '00000000-0000-4000-8000-000000000001', attempts: 1 }, '123');
  assert.equal(cid, 'pp-00000000-0000-4000-8000-000000000001-a2-l123');
  assert.ok(E.CUSTOM_ID.test(cid));
  assert.ok(E.CUSTOM_ID.test(E.customId({ source: 'pp', id: '00000000-0000-4000-8000-000000000001' }, E.LEDGER_PLACEHOLDER)));
  assert.equal(E.markerOf(cid), '123');
  assert.equal(E.markerOf('cc-700000001-a1-l9'), '9');
  for (const bad of ['cc-700000001-a1', 'someone-else-1', 'cc-x-a1-l', 'cc-x-a1-l12x', null, '']) assert.equal(E.markerOf(bad), null, String(bad));
  assert.throws(() => E.customId({ source: 'cc', id: '1' }), /needs the ledger id/);

  const r = E.redact('new row for relation "companycam_photos" violates check constraint "x" (700000001, Quimby, 1 Wexford Ln) [a] {b}\nsecond line');
  assert.equal(r, 'new row for relation "?" violates check constraint "?" (?) [?] {?}');
  assert.ok(!/[0-9]/.test(E.redact('duplicate key 700000001 at 4:05')));
  assert.ok(E.redact('x'.repeat(500)).length <= 80);
  const brief = E.dbBrief(JSON.stringify({ code: '23514', message: 'new row for relation "project_photos" violates check constraint "y"',
    details: 'Failing row contains (Quimby Household a, 1 Wexford Ln, 39.7)', hint: 'Testville' }), []);
  assert.equal(brief, '23514 new row for relation "?" violates check constraint "?"');
  assert.equal(E.dbBrief('<html>gateway Quimby 502</html>', []), 'no readable detail');
  assert.equal(E.dbBrief(JSON.stringify({ code: 'Quimby', message: 'Key (id)=(5) already exists' }), []), 'Key (?) (?) already exists');
  assert.equal(E.safeError(new Error('boom at "1 Wexford Ln" 42'), []), 'internal error: boom at "?" #');
});

test('3/5 pure: API base, the key-safe fetch, display copies and the base64 limit', async () => {
  assert.equal(E.apiBase(undefined), 'https://api.anthropic.com');
  assert.equal(E.apiBase(FAKE_BASE + '/'), FAKE_BASE);
  assert.equal(E.apiBase('http://evil.example'), 'https://api.anthropic.com');      // http only for this machine
  assert.equal(E.apiBase('http://127.0.0.1:4010'), 'http://127.0.0.1:4010');
  assert.equal(E.apiBase('https://u:p@x.example'), 'https://api.anthropic.com');
  assert.equal(E.apiBase('not a url'), 'https://api.anthropic.com');

  const seen = [];
  const base = async (url, init) => {
    seen.push({ url, key: new Headers(init.headers).has('x-api-key'), auth: new Headers(init.headers).has('authorization'), redirect: init.redirect, method: init.method || 'GET' });
    const u = new URL(url);
    if (u.pathname === '/go-https') return new Response(null, { status: 302, headers: { location: 'https://files.example/x' } });
    if (u.pathname === '/go-http') return new Response(null, { status: 302, headers: { location: 'http://files.example/x' } });
    return new Response('ok', { status: 200 });
  };
  const f = E.keySafeFetch(base, FAKE_BASE);
  const h = { 'x-api-key': 'k', authorization: 'Bearer k', accept: 'application/binary' };
  await f(FAKE_BASE + '/v1/x', { headers: h });
  await f('https://other.example/v1/x', { headers: h });
  await f(FAKE_BASE + '/go-https', { headers: h });
  const r1 = await f(FAKE_BASE + '/go-http', { headers: h });
  const r2 = await f(FAKE_BASE + '/go-https', { method: 'POST', headers: h, body: '{}' });
  const api = new URL(FAKE_BASE).host;
  assert.deepEqual(seen.map(s => [new URL(s.url).host, s.key, s.auth, s.redirect]), [
    [api, true, true, 'manual'],
    ['other.example', false, false, 'manual'],
    [api, true, true, 'manual'], ['files.example', false, false, 'error'],
    [api, true, true, 'manual'],
    [api, true, true, 'manual']]);
  assert.equal(r1.status, 302, 'a redirect from https to http is not followed');
  assert.equal(r2.status, 302, 'a POST is never redirected');

  assert.equal(E.displayPath('projects/job-1/orig/abc_123.HEIC'), 'projects/job-1/abc_123.jpg');
  assert.equal(E.displayPath('projects/job-1/abc_123.jpg'), 'projects/job-1/abc_123.jpg');
  assert.equal(E.ownStoragePath(SUPABASE_URL + '/storage/v1/object/public/photos/projects/job-1/orig/abc.png', SUPABASE_URL), 'projects/job-1/abc.jpg');
  assert.equal(E.b64Length(3750000), 5000000);
  assert.ok(E.b64Length(3750001) > E.CFG.maxImageB64);
  const saved = E.CFG.maxImageB64;
  try {
    E.CFG.maxImageB64 = 100000;     // big.jpg (2 MB) is now over the limit; gps.jpg (130 KB -> 175 KB base64) too
    assert.equal(E.prepareImage(fixture('big.jpg')).rule, 'image too big');
    E.CFG.maxImageB64 = 400000;
    assert.equal(E.prepareImage(fixture('gps.jpg')).ok, true);
  } finally { E.CFG.maxImageB64 = saved; }
});

test('extra (privacy review p7): a fake ICC_PROFILE segment carrying text is dropped; a real profile is kept', () => {
  const raw = fixture('gps.jpg');
  const text = Buffer.from('ICC_PROFILE\0\x01\x01lat=12.58222 lon=-65.72250 FAKEICC', 'latin1');
  const seg = Buffer.concat([Buffer.from([0xFF, 0xE2, 0, 0]), text]);
  seg.writeUInt16BE(seg.length - 2, 2);
  // the fixture already holds a real sRGB profile; a second, fake profile chunk makes the set invalid
  const forged = Buffer.concat([raw.subarray(0, 2), seg, raw.subarray(2)]);
  assert.ok(E.metadataLeaks(forged, false).includes('ICC segment that is not a colour profile'));
  const st = E.stripJpeg(forged);
  assert.equal(st.bytes.includes('lat=12'), false);
  assert.equal(st.bytes.includes('ICC_PROFILE'), false, 'an ICC set that is not one real profile is dropped whole');
  assert.deepEqual(E.metadataLeaks(st.bytes, false), []);
  const real = E.stripJpeg(raw);
  assert.ok(real.bytes.includes('ICC_PROFILE'), 'the fixture\'s real sRGB profile is kept');
  // PNG: iCCP (its name is free text) is not sent
  const png = fixture('meta.png');
  const name = Buffer.from('lat=12.58222\0\0', 'latin1');
  const chunk = Buffer.alloc(12 + name.length);
  chunk.writeUInt32BE(name.length, 0); chunk.write('iCCP', 4, 'latin1'); name.copy(chunk, 8);
  const withIccp = Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]);   // after the 8-byte signature + IHDR
  assert.ok(E.metadataLeaks(withIccp, false).includes('chunk iCCP'));
  const sp = E.stripPng(withIccp);
  assert.equal(sp.bytes.includes('lat=12'), false);
});

// ------------------------------------------------------------------------------------------------ item 1

test('1a. two lost replies of the SAME size are each matched to their own row by the ledger marker', async () => {
  const w = await world({ seed: { cc: 12, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = ['network', 'network'];
  const a = await w.tick();
  const b = await w.tick();
  assert.ok(a.run.pending && b.run.pending && a.run.pending !== b.run.pending);
  assert.equal((await ledger(w, a.run.pending)).n, (await ledger(w, b.run.pending)).n, 'same size');
  await backdate(w, a.run.pending, 5); await backdate(w, b.run.pending, 5);
  const t = await w.tick();
  say('adopted:', JSON.stringify(t.collected.filter(c => c.adopted)));
  for (const id of [a.run.pending, b.run.pending]) {
    const row = await ledger(w, id);
    assert.equal(row.status, 'submitted', 'row ' + id);
    const batch = w.anthropic.batches.get(row.batch_id);
    assert.ok(batch.requests.every(c => c.endsWith('-l' + id)), 'row ' + id + ' took the batch that carries its marker');
  }
  const end = await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 12, pp: 0 });
  assert.equal(await triesUsed(w), 0);
  assert.ok(near(await spent(w), 12 * PER_REQ), 'each request billed once');
  assert.equal(w.anthropic.batches.size, 0, 'every batch deleted at Anthropic');
  assert.deepEqual(await w.leakReport(), []);
  say('settled in', end.ticks, 'ticks');
});

test('1b. a 529 (or 500 / 504) on the POST whose batch WAS made: kept pending, found by marker, billed once', async () => {
  const w = await world({ seed: { cc: 9, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = [{ status: 529, create: true }, { status: 500, create: true }, { status: 504, create: true }];
  const outs = [await w.tick(), await w.tick(), await w.tick()];
  say('POST replies:', JSON.stringify(outs.map(o => o.run)));
  assert.deepEqual(outs.map(o => o.run.post_status), [529, 500, 504]);
  assert.equal(w.anthropic.posts.length, 3, 'the SDK made one POST each: no retry that could make a second batch');
  for (const o of outs) {
    assert.equal((await ledger(w, o.run.pending)).status, 'pending');
    await backdate(w, o.run.pending, 5);
  }
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_queue where status = 'sending'`))[0].n, 9, 'photos stay with the rows');
  await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 9, pp: 0 });
  assert.equal(await triesUsed(w), 0);
  assert.ok(near(await spent(w), 9 * PER_REQ));
  assert.equal(w.anthropic.batches.size, 0);
});

test('1c. a 500 with NO batch made: the row waits 30 minutes, the list proves no batch; its photos wait out the 26-hour watch, are held until a resume, then go out with no try used', async () => {
  const w = await world({ seed: { cc: 3, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = [500];
  const a = await w.tick();
  assert.equal(a.run.post_status, 500);
  await backdate(w, a.run.pending, 10);
  const t1 = await w.tick();
  assert.equal((await ledger(w, a.run.pending)).status, 'pending', 'not given up before 30 minutes');
  assert.equal(t1.run.idle, true, 'and nothing else to send: its photos are still held');
  await backdate(w, a.run.pending, 31);
  // the list cannot be read: never conclude "lost" from that
  w.anthropic.opts.listMode = [500];
  const t2 = await w.tick();
  say('list failed:', JSON.stringify(t2.collected));
  assert.equal((await ledger(w, a.run.pending)).status, 'pending');
  assert.ok(t2.collected.some(c => /could not be read/.test(c.lookup || '')));
  const t3 = await w.tick();
  say('given back:', JSON.stringify(t3.collected));
  assert.ok(t3.collected.some(c => c.lost));
  assert.equal((await ledger(w, a.run.pending)).status, 'failed');
  assert.equal(await triesUsed(w), 0);
  // round 7: the photos stay with the lost row while it is watched (26 hours), so they are never paid for twice
  const t4 = await w.tick();
  assert.equal(t4.run.idle, true, 'not sent again while the lost row is watched');
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '27 hours' where id = $1`, [a.run.pending]);
  // round 21: past the watch they are held (the set-aside rule): the job pauses on them, and only a resume lets them go
  await w.runUntilQuiet();
  const S = await w.state();
  assert.equal(S.mode, 'paused');
  assert.match(String(S.reason), /^held: 3 photos /);
  assert.deepEqual(await described(w), { cc: 0, pp: 0 }, 'not sent again with no resume');
  await w.set({ expect_mode: 'paused', mode: 'run', resume_mode: null, reason: null, clear_hold: true, updated_by: 'admin' });
  await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 3, pp: 0 });
  assert.equal(await triesUsed(w), 0);
});

test('1d. a timeout on the POST (no reply at all): kept pending, then adopted by marker', async () => {
  const w = await world({ seed: { cc: 3, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = ['hang'];
  const saved = E.CFG.submitReserveMs;
  E.CFG.submitReserveMs = 3000;
  let a;
  const t0 = Date.now();
  try { a = await w.tick({ budgetMs: 9000 }); } finally { E.CFG.submitReserveMs = saved; }
  say('timed out after', Date.now() - t0, 'ms:', JSON.stringify(a.run));
  assert.equal(a.run.post_status, 0);
  assert.equal((await ledger(w, a.run.pending)).status, 'pending');
  await backdate(w, a.run.pending, 3);
  await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 3, pp: 0 });
  assert.ok(near(await spent(w), 3 * PER_REQ));
  assert.equal(w.anthropic.batches.size, 0);
});

test('1e. a running batch of the same size made near the same time blocks the give-up until it can be read', async () => {
  const w = await world({ seed: { cc: 3, pp: 0 }, anthropic: { autoEnd: false } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = ['networkNoCreate'];
  const a = await w.tick();
  await backdate(w, a.run.pending, 31);
  const row = await ledger(w, a.run.pending);
  // someone's batch of 3 made at the same moment, still running, marker unreadable until it ends
  w.anthropic.batches.set('msgbatch_other', { id: 'msgbatch_other', processing_status: 'in_progress', created_at: new Date(row.created_at).toISOString(),
    requests: ['cc-1-a1-l999999', 'cc-2-a1-l999999', 'cc-3-a1-l999999'], results: null });
  const t1 = await w.tick();
  say('blocked:', JSON.stringify(t1.collected));
  assert.ok(t1.collected.some(c => /same size has not ended/.test(c.lookup || '')));
  assert.equal((await ledger(w, a.run.pending)).status, 'pending');
  w.anthropic.batches.get('msgbatch_other').processing_status = 'ended';   // it ends: its marker is not this row's
  const t2 = await w.tick();
  assert.ok(t2.collected.some(c => c.lost));
  assert.equal(await triesUsed(w), 0);
});

test('1f. a definite refusal releases at once: a 429 does not pause (round 11: it holds new batches), 400 pauses', async () => {
  const w = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = [429];
  const a = await w.tick();
  assert.equal(a.run.refused, 429);
  assert.equal((await ledger(w, (await w.sql(`select max(id) id from public.photo_ai_batches`))[0].id)).status, 'failed');
  assert.equal((await w.state()).mode, 'run');
  // round 11: the 429 holds new batches (tests/round11.test.mjs has the rest); the hold is ended here by hand
  await w.sql(`update public.photo_ai_state set post_hold_until = null where id = 1`);
  w.anthropic.opts.postMode = [400];
  const b = await w.tick();
  assert.equal(b.run.refused, 400);
  const S = await w.state();
  assert.equal(S.mode, 'paused');
  assert.match(S.reason, /Anthropic refused the batch \(HTTP 400, invalid_request_error\)/);
  assert.equal(await triesUsed(w), 0);
});

test('1g. a batch that turns up after its row was given up is adopted: its answers are used, it is deleted, and the photos were never sent twice', async () => {
  const w = await world({ seed: { cc: 3, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = [{ status: 500, create: true }];
  const a = await w.tick();
  const orphanId = [...w.anthropic.batches.keys()][0];
  w.anthropic.opts.hidden.add(orphanId);           // the list does not show it yet
  await backdate(w, a.run.pending, 31);
  const t1 = await w.tick();                       // given up as lost; round 7: its photos wait with it (26 hours)
  assert.ok(t1.collected.some(c => c.lost));
  assert.equal(t1.run.idle, true, 'the photos are not sent again while the lost row is watched');
  w.anthropic.opts.hidden.delete(orphanId);        // now it shows
  const t2 = await w.tick();
  say('orphan:', JSON.stringify(t2.collected));
  assert.ok(t2.collected.some(c => c.adopted === orphanId && c.orphan));
  await w.runUntilQuiet();
  const row = await ledger(w, a.run.pending);
  assert.equal(row.status, 'collected');
  assert.match(row.note, /turned up at Anthropic later and was adopted/);
  assert.equal(row.counts.written, 3, 'its answers were used');
  assert.ok(near(row.cost_usd, 3 * PER_REQ), 'its cost is booked');
  assert.ok(row.deleted_at, 'and it is deleted at Anthropic');
  assert.deepEqual(await described(w), { cc: 3, pp: 0 });
  for (const [k, n] of w.anthropic.sentPerPhoto) assert.equal(n, 1, k + ' sent ' + n + ' times');
  assert.ok(near(await spent(w), 3 * PER_REQ), 'one batch billed');
  assert.equal(w.anthropic.batches.size, 0);
});

// ------------------------------------------------------------------------------------------------ item 2

test('2. GET batch answers 404 (another workspace\'s key): pause with the reason, nothing booked, no try, photos kept', async () => {
  const w = await world({ seed: { cc: 4, pp: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  const a = await w.tick();
  assert.equal(a.run.submitted, 4);
  // sent by another key (its fingerprint differs): a 404 to the SAME key means gone (round4.test.mjs F2a)
  await w.sql(`update public.photo_ai_batches set key_tag = 'deadbeef' where batch_id = $1`, [a.run.batch_id]);
  w.anthropic.opts.hidden.add(a.run.batch_id);
  const t1 = await w.tick();
  const S = await w.state();
  say('paused:', S.reason);
  assert.equal(S.mode, 'paused');
  assert.equal(S.resume_mode, 'run');
  assert.match(S.reason, /Anthropic cannot see a batch this job sent \(HTTP 404\).*another workspace.*no try used/);
  assert.ok(t1.collected.some(c => c.not_visible === 404));
  const row = (await w.sql(`select * from public.photo_ai_batches where batch_id = $1`, [a.run.batch_id]))[0];
  assert.equal(row.status, 'submitted', 'not booked as gone');
  assert.equal(Number(row.cost_usd || 0), 0);
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_queue where status = 'submitted' and attempts = 0`))[0].n, 4);
  await w.tick();                                   // still hidden: still nothing booked, still paused
  assert.equal((await w.sql(`select status from public.photo_ai_batches where id = $1`, [row.id]))[0].status, 'submitted');
  // the right key is back; a person resumes
  w.anthropic.opts.hidden.delete(a.run.batch_id);
  await w.sql(`update public.photo_ai_state set mode = 'run', reason = null where id = 1`);
  const t3 = await w.tick();
  assert.equal(t3.collected.find(c => c.ledger_id === row.id).written, 4);
  assert.equal(await triesUsed(w), 0);
  assert.ok(near(await spent(w), 4 * PER_REQ));
  // the results download answering 404 while retrieve has just shown the batch: the key in use CAN see it, so it is
  // not another key's batch (round 6: no pause) and not gone - the row stays open (collecting, under its lease),
  // nothing is booked, no try used, and a later pass reads it again
  const w2 = await world({ seed: { cc: 2, pp: 0 } });
  await startIn(w2, 'run', { batch_n: 2, probe_ok: true });
  const b = await w2.tick();
  await w2.sql(`update public.photo_ai_batches set key_tag = 'deadbeef' where batch_id = $1`, [b.run.batch_id]);
  const realHandle = w2.anthropic.handle.bind(w2.anthropic);
  w2.anthropic.handle = async (url, init) => (/\/results$/.test(new URL(url).pathname)
    ? new Response(JSON.stringify({ type: 'error', error: { type: 'not_found_error', message: 'x' } }), { status: 404, headers: { 'content-type': 'application/json' } })
    : realHandle(url, init));
  const t4 = await w2.tick();
  assert.equal((await w2.state()).mode, 'run');
  assert.ok(t4.collected.some(c => c.download_failed === 404), JSON.stringify(t4.collected));
  assert.equal((await w2.sql(`select status from public.photo_ai_batches where batch_id = $1`, [b.run.batch_id]))[0].status, 'collecting');
  assert.equal(await triesUsed(w2), 0);
});

// ------------------------------------------------------------------------------------------------ item 3

test('3. the official SDK makes every call: its headers, the same request shape, no key off the API origin', async () => {
  const w = await world({ seed: { cc: 3, pp: 0 }, anthropic: { resultsMode: 'redirect' } });
  await startIn(w, 'pilot', { pilot_n: 3 });
  await w.tick();
  await w.tick();
  const hs = w.anthropic.headers;
  say('calls:', [...new Set(hs.map(h => h.call))].join(' | '));
  assert.ok(hs.length >= 4);
  for (const h of hs) {
    assert.equal(h.version, '2023-06-01', 'the SDK default anthropic-version');
    assert.equal(h.sdk, 'js', 'sent by @anthropic-ai/sdk');
    assert.equal(h.retry, '0');
    assert.equal(h.key, true);
    assert.equal(h.auth, false, 'never an Authorization header (authToken null)');
  }
  assert.ok(hs.some(h => h.call === 'POST /v1/messages'), 'the one test call');
  assert.ok(hs.some(h => h.call === 'POST /v1/messages/batches'));
  const p = w.anthropic.lastParams;
  assert.equal(p.model, 'claude-haiku-5-5');
  assert.deepEqual(p.thinking, { type: 'disabled' });
  assert.equal(p.output_config.effort, 'low');
  assert.equal(p.output_config.format.type, 'json_schema');
  assert.ok(Array.isArray(p.system) && p.system[0].type === 'text' && p.system[0].cache_control.type === 'ephemeral');
  assert.equal(p.messages[0].content[0].type, 'image');
  assert.equal(p.messages[0].content[0].source.type, 'base64');
  assert.equal(p.messages[0].content.filter(c => c.type === 'image').length, 1);
  // the results came through a redirect, fetched with no key
  assert.ok(w.anthropic.fileFetches.length >= 1);
  assert.ok(w.anthropic.fileFetches.every(f => !f.key && !f.auth));
  assert.equal(w.fetch.counts.realAnthropic, 0, 'no other Anthropic host was reached');
  assert.equal(w.fetch.counts.decoy, 0, 'ANTHROPIC_BASE_URL was ignored in production');
  assert.equal((await described(w)).cc, 3);
  assert.deepEqual(await w.leakReport(), []);
});

test('3b. a results download cut short is never booked: the next pass reads it again', async () => {
  const w = await world({ seed: { cc: 3, pp: 0 }, anthropic: { resultsMode: 'truncated' } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  const a = await w.tick();
  await w.tick();
  const row = (await w.sql(`select * from public.photo_ai_batches where batch_id = $1`, [a.run.batch_id]))[0];
  assert.equal(row.status, 'collecting');
  assert.equal(await triesUsed(w), 0);
  w.anthropic.opts.resultsMode = 'ok';
  await w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where id = $1`, [row.id]);
  await w.tick();
  assert.deepEqual(await described(w), { cc: 3, pp: 0 });
});

// ------------------------------------------------------------------------------------------------ item 4

test('4. choice codes in capitals or with spaces: accepted, stored lowercase; the CHECK refuses capitals from any writer', async () => {
  const w = await world({ seed: { cc: 2, pp: 1, inline: 1, cdnPP: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  const ans = Object.assign({}, GOOD, { view: 'From Ground', stage: 'FINISHED', parts: ['Porch_Roof', 'SHINGLES', 'shingles'] });
  w.anthropic.opts.script = Object.fromEntries([...w.ids.cc.map(i => 'cc-' + i), ...w.ids.pp.map(i => 'pp-' + i)].map(k => [k, [ok(ans)]]));
  await w.runUntilQuiet();
  const rows = await w.sql(`select ai_description, ai_choices from public.companycam_photos union all select ai_description, ai_choices from public.project_photos`);
  assert.equal(rows.length, 3);
  for (const r of rows) {
    assert.equal(r.ai_description, GOOD_TEXT);
    assert.deepEqual([r.ai_choices.view, r.ai_choices.stage, r.ai_choices.parts], ['from_ground', 'finished', ['shingles', 'porch_roof']]);
  }
  // the database never mends: a code in capitals from any writer is refused
  const id = w.ids.cc[0];
  const bad = Object.assign({}, rows[0].ai_choices, { view: 'From_Ground' });
  await assert.rejects(w.sql(`update public.companycam_photos set ai_choices = $2::jsonb where id = $1`, [id, JSON.stringify(bad)]),
    /companycam_photos_ai_rules/);
  const col = await rpcAs(w.db, 'service_role', 'photo_ai_batch_collect', { ledger_id: 999999, model: 'claude-haiku-5-5', cost_usd: 0, outcomes: [] });
  assert.equal(col.ok, false);
});

// ------------------------------------------------------------------------------------------------ item 5

test('5a. Perch: a photo whose path points into orig/ is read from its display copy; orig/ is never fetched', async () => {
  const w = await world({ seed: { cc: 0, pp: 3, inline: 0, cdnPP: 0 } });
  const rows = await w.sql(`select id::text, storage_path from public.project_photos order by id`);
  // the display copies are what wireImages serves; point one row at its original instead
  const orig = rows[0].storage_path.replace(/\/([^/]+)\.jpg$/, '/orig/$1.heic');
  await w.sql(`update public.project_photos set storage_path = $2 where id::text = $1`, [rows[0].id, orig]);
  w.storage.set(orig, 500);       // were orig/ ever asked for, it would fail
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 0, pp: 3 });
  assert.ok(w.fetch.storagePaths.length >= 3);
  assert.ok(w.fetch.storagePaths.every(p => !p.includes('/orig/')), JSON.stringify(w.fetch.storagePaths));
});

test('5b. an image over the base64 limit uses a try and is never sent; one POST stays under the byte cap', async () => {
  const w = await world({ seed: { cc: 7, pp: 0 }, pick: (s, id) => fixture('gps.jpg') });
  await startIn(w, 'run', { batch_n: 7, probe_ok: true });
  const bigId = w.ids.cc[6];
  w.cdn.set(new URL((await w.sql(`select preview_url from public.companycam_photos where id = $1`, [bigId]))[0].preview_url).pathname, fixture('big.jpg'));
  const saved = { b64: E.CFG.maxImageB64, post: E.CFG.maxPostBytes };
  E.CFG.maxImageB64 = 1000000;          // big.jpg (2 MB) is over; gps.jpg is not
  E.CFG.maxPostBytes = 420000;          // two gps.jpg requests fit, a third does not
  try {
    const a = await w.tick();
    say('first pass:', JSON.stringify(a.run));
    assert.equal(a.run.submitted, 2);
    assert.equal(a.run.next_pass, 4);
    assert.equal(a.run.image_failed, 1);
    await w.runUntilQuiet();
  } finally { E.CFG.maxImageB64 = saved.b64; E.CFG.maxPostBytes = saved.post; }
  say('POST sizes:', w.anthropic.posts.map(p => p.n + ' req / ' + p.bytes + ' B').join(', '));
  assert.ok(w.anthropic.posts.every(p => p.bytes <= 420000));
  assert.deepEqual(await described(w), { cc: 6, pp: 0 });
  const big = (await w.sql(`select status, last_rule from public.photo_ai_queue where photo_id = $1`, [bigId]))[0];
  assert.deepEqual(big, { status: 'gave_up', last_rule: 'image too big' });
  assert.equal((await w.sql(`select coalesce(sum(attempts),0)::int n from public.photo_ai_queue where photo_id <> $1`, [bigId]))[0].n, 0,
    'the photos held back for size used no try');
});

// ------------------------------------------------------------------------------------------------ item 6

test('6. database errors: code + redacted message only, in the pass reply, the cron reply and its log', async () => {
  const body = { code: '23514', message: 'new row for relation "companycam_photos" violates check constraint "z" for 700000001',
                 details: 'Failing row contains (700000001, Quimby Household a, 1 Wexford Ln, Testville).', hint: 'Rep Person' };
  const rpcBodies = {};
  const w = await world({ seed: { cc: 2, pp: 0 }, rpcBodies });
  await startIn(w, 'run', { batch_n: 2, probe_ok: true });
  await w.tick();
  rpcBodies.photo_ai_batch_collect = [{ status: 400, body }];
  const t = await w.tick();
  say('pass error:', t.error);
  assert.equal(t.error, 'database 400 on photo_ai_batch_collect: 23514 new row for relation "?" violates check constraint "?" for #');
  for (const s of ['Failing', 'Quimby', 'Wexford', 'Testville', 'Rep Person', '700000001']) assert.ok(!t.error.includes(s));

  // the route: its reply and its console line
  const { default: handler } = await import(WT + '/api/photo-describe.js');
  const saved = { fetch: globalThis.fetch, env: Object.assign({}, process.env), log: console.log };
  const logged = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    if (u.origin === SUPABASE_URL && u.pathname === '/auth/v1/user') return new Response(JSON.stringify({ email: 'theo@cardinalrenovations.net' }), { status: 200 });
    return w.fetch(url, init);
  };
  Object.assign(process.env, ENV, { CRON_SECRET: 'cron-secret-test' });
  const res = () => { const r = { code: 0, body: null }; r.status = c => { r.code = c; return r; }; r.json = b => { r.body = b; return r; }; return r; };
  try {
    console.log = (...a) => logged.push(a.join(' '));
    await w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
    rpcBodies.photo_ai_batch_collect = [{ status: 400, body }];
    const r = res();
    await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret-test' } }, r);
    rpcBodies.photo_ai_state = [{ status: 400, body: { code: 'P0001', message: 'state "Quimby Household a" 4567', details: 'Failing row contains (1 Wexford Ln)' } }];
    const r2 = res();
    await handler({ method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'status' } }, r2);
    console.log = saved.log;
    say('cron reply error:', r.body.error);
    say('admin reply error:', r2.body.error);
    assert.equal(r.code, 500);
    assert.equal(r2.code, 500);
    assert.equal(r2.body.error, 'database 400 on photo_ai_state: P0001 state "?" #');
    const all = JSON.stringify([r.body, r2.body]) + logged.join('\n');
    for (const s of ['Failing', 'Quimby', 'Wexford', 'Testville', 'Rep Person', '700000001', '4567', KEYS.service, KEYS.anthropic]) {
      assert.ok(!all.includes(s), 'reply or log holds ' + s);
    }
    assert.ok(logged.some(l => /database 400 on photo_ai_batch_collect: 23514/.test(l)), 'the log line names the code');
  } finally {
    console.log = saved.log;
    globalThis.fetch = saved.fetch;
    for (const k of Object.keys(process.env)) if (!(k in saved.env)) delete process.env[k];
    Object.assign(process.env, saved.env);
  }
});

// ------------------------------------------------------------------------------------------------ item 8

test('8. companycam-sync sample_captions is retired: 410, no image fetched, no model called, nothing written', async () => {
  const { default: handler } = await import(WT + '/api/companycam-sync.js');
  const saved = { fetch: globalThis.fetch, env: Object.assign({}, process.env) };
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    calls.push(((init && init.method) || 'GET') + ' ' + u.host + u.pathname);
    if (u.pathname === '/auth/v1/user') return new Response(JSON.stringify({ email: 'theo@cardinalrenovations.net' }), { status: 200 });
    return new Response('not expected', { status: 599 });
  };
  Object.assign(process.env, { COMPANYCAM_API_KEY: 'cc-test-key', SUPABASE_SERVICE_ROLE_KEY: KEYS.service, GEMINI_API_KEY: 'gem-test-key', OPENAI_API_KEY: 'oa-test-key' });
  try {
    const r = { code: 0, body: null };
    r.status = c => { r.code = c; return r; };
    r.json = b => { r.body = b; return r; };
    await handler({ method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'sample_captions', limit: 50, per: 6 } }, r);
    say('reply:', JSON.stringify(r.body), '| calls:', calls.join(', '));
    assert.equal(r.code, 410);
    assert.equal(r.body.error, 'Retired');
    assert.match(r.body.detail, /^Retired: replaced by photo-describe/);
    assert.deepEqual(calls, ['GET yipslubcptjoarblzbpl.supabase.co/auth/v1/user'], 'only the sign-in check ran');
  } finally {
    globalThis.fetch = saved.fetch;
    for (const k of Object.keys(process.env)) if (!(k in saved.env)) delete process.env[k];
    Object.assign(process.env, saved.env);
  }
});
