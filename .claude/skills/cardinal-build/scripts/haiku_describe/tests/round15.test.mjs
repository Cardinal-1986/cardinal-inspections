// round15.test.mjs - the round-15 review fixes (the eleventh review), against the stand-in world (PGlite + the real setup
// SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
// Timings at live size are tests/pg17_gate.mjs's (a real PostgreSQL 17, npm run gate:pg17): PGlite plans like a tiny
// database, so these tests check what is read and what is done, not how long it takes.
//   M1  an old Perch row holding only a CompanyCam CDN link is mapped to its CompanyCam photo before the lock
//       (photo_ai_ppcc); the claim reads that map by primary key and reads no CompanyCam row for it; a link no
//       CompanyCam row has is written down and not looked for again; a row added (or changed) later is mapped at the
//       next hourly count, never by a claim, and a stale mapping is never used
//   M2  photo_ai_ppcc and its fill are the job's own: no app role reads the one or calls the other; undo_remove drops
//       both; the claim takes no "srcs" any more and the self-test claims with sources
//   C1  a run claim with min_n counts the waiting photos only up to min_n
//   U1  undo_descriptions writes the job's own rows first, CompanyCam next and Perch LAST, right before its checks
//   P1  two POST replies lost 5 minutes apart, neither batch's results ever readable: each row adopts its OWN batch
//       after 26 hours (before, the older row took both as candidates, was given up, and its batch stayed at Anthropic
//       for good); both are set aside, deleted at Anthropic, booked; nothing is left there; the undo then runs.
//       Round 20: their photos come back only through the resume the test already makes at each pause (the held pause)
//   P2  two batches nearest one pending row (none can be told apart) are deleted at Anthropic before the row is given up
//   R1  a batch whose retrieve fails for good (HTTP 500) is asked again each pass for 26 hours, then counted as a failed
//       read of its results: set aside, deleted at Anthropic, its photos back and described; the undo then runs.
//       Round 20 (changed): its photos come back only after the job pauses on them (held) and a person resumes
//   B1  the SDK's own retrieve inside results() is cut off at the pass's budget (it ran on the client's 20 s), in
//       readResults and in batchMarker; the download too
//   A1  section 11 ANALYZEs both photo tables, asking for no lock stronger than VALIDATE's
//   V1  every "busy for 3 s" message names an autovacuum of companycam_photos; RUNBOOK G says how to see one
//   G1  tests/pg17_gate.mjs calls every RPC the setup grants to service_role
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';
import { WT, BUILD_DIR } from './lib/paths.mjs';

const E = await import(WT + '/api/_describe.js');
const say = (...a) => console.log('   ', ...a);
const run = (w, f) => D.execNotices(w.db, D.sqlFile(f));
const NL = String.fromCharCode(10);
const MODEL = 'claude-haiku-5-5';
const SRC = p => fs.readFileSync(path.join(BUILD_DIR, 'sql', 'src', p), 'utf8');
const err = (s, t, m) => new Response(JSON.stringify({ type: 'error', error: { type: t, message: m } }),
                                      { status: s, headers: { 'content-type': 'application/json' } });
const described = async w => (await w.sql(`select ((select count(*) from public.companycam_photos where ai_model is not null)
                                                  + (select count(*) from public.project_photos where ai_model is not null))::int n`))[0].n;
// What Anthropic bills: every succeeded result of every batch it made, whether or not its results were downloaded.
function billing(w) {
  const bill = { usd: 0 };
  const orig = w.anthropic.makeBatch.bind(w.anthropic);
  w.anthropic.makeBatch = body => {
    const b = orig(body);
    b.results = b.requests.map(c => ({ custom_id: c, result: F.ok() }));
    for (const x of b.results) bill.usd += E.usageCost(MODEL, x.result.message.usage, true);
    return b;
  };
  return bill;
}
// the clock running on: every time the job keeps (and the fake Anthropic's batches) moved into the past
async function advance(w, mins) {
  const iv = `interval '${mins} minutes'`;
  await w.sql(`update public.photo_ai_batches set created_at = created_at - ${iv}, submitted_at = submitted_at - ${iv},
    lease_until = lease_until - ${iv}, collected_at = collected_at - ${iv}, abandoned_at = abandoned_at - ${iv}`);
  await w.sql(`update public.photo_ai_queue set lease_until = lease_until - ${iv}, not_before = not_before - ${iv}`);
  await w.sql(`update public.photo_ai_state set updated_at = updated_at - ${iv}, post_hold_until = post_hold_until - ${iv},
    tick_until = tick_until - ${iv}, counts_at = counts_at - ${iv},
    dl_run_at = array(select x - ${mins * 60} from unnest(dl_run_at) with ordinality as u(x, o) order by o) where id = 1`);
  for (const b of w.anthropic.batches.values()) b.created_at = new Date(Date.parse(b.created_at) - mins * 60000).toISOString();
}
// the rows of a table this transaction has read so far (full scans, index fetches)
const READS = t => `select coalesce(seq_tup_read, 0)::int seq, coalesce(idx_tup_fetch, 0)::int idx
                      from pg_stat_xact_user_tables where relid = 'public.${t}'::regclass`;
async function claimReading(db, p) {
  return db.transaction(async tx => {
    const a = (await tx.query(READS('companycam_photos'))).rows[0];
    await tx.exec('set local role service_role');
    const r = (await tx.query(`select public.photo_ai_claim($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r;
    await tx.exec('reset role');
    const b = (await tx.query(READS('companycam_photos'))).rows[0];
    return { r, seq: b.seq - a.seq, idx: b.idx - a.idx };
  });
}
const srcsOf = item => (item.srcs || []).map(s => s.kind + (s.kind === 'cdn' ? '' : ':' + s.src));

// ------------------------------------------------------------------------------------------- M the CDN-link map

test('M1. an old Perch row holding a CompanyCam CDN link is mapped before the lock; the claim reads the map by primary key and no CompanyCam row; later rows are mapped hourly, never by a claim; a stale mapping is never used', async () => {
  const db = await D.makeDb();
  await D.seed(db, { cc: 12, pp: 4, gemini: 0, inline: 0, cdnPP: 1 });   // cdnPP: a link no CompanyCam row has
  const link = async id => (await db.query(`select preview_url u from public.companycam_photos where id = $1`, [id])).rows[0].u;
  const addPerch = async (id, ccId, hoursAgo) => db.query(`insert into public.project_photos (id, project_id, data, created_at, storage_path, section)
      values ($1, $2, $3, now() - make_interval(hours => $4), null, 'general')`,
    [id, D.PP_PROJECT(1), (await link(ccId)).split('?')[0] + '?d=1024x1024', hoursAgo]);
  const A = '00000000-0000-4000-8000-0000000000a1', B = '00000000-0000-4000-8000-0000000000b1', C = '00000000-0000-4000-8000-0000000000c1';
  await addPerch(A, '700000003', 0);
  for (const id of ['700000003', '700000005', '700000006']) await D.addCcCopy(db, id);
  const notes = await D.execNotices(db, D.sqlFile('photo_describe_setup.sql'));
  assert.ok(notes.includes('photo_describe checks passed'));
  const map = async () => Object.fromEntries((await db.query(`select pp_id, cc_id from public.photo_ai_ppcc`)).rows.map(r => [r.pp_id, r.cc_id]));
  let m = await map();
  say('mapped before the lock:', JSON.stringify(m));
  assert.equal(m[A], '700000003');
  assert.equal(Object.keys(m).length, 2, 'both CDN-link rows looked for');
  assert.ok(Object.values(m).includes(null), 'the link no CompanyCam row has is written down as such');
  // the setup made it before the lock: its section 0 asks for photo_ai_ppcc like every table of the job's
  const setup = D.sqlFile('photo_describe_setup.sql');
  assert.ok(setup.indexOf('create table if not exists public.photo_ai_ppcc') < setup.indexOf('-- 0. the lock:'));
  assert.match(setup.slice(setup.indexOf('-- 0. the lock:'), setup.indexOf('-- 1. description columns')), /'public\.photo_ai_ppcc'/);

  // a claim of Perch rows only, the mapped one first: its CompanyCam copy is its first source, and the claim read no
  // CompanyCam row at all (before round 15 its lookup by link read every one, per such item)
  let c = await claimReading(db, { n: 4, peek: true });
  const byId = Object.fromEntries(c.r.items.map(i => [i.id, i]));
  say('claim reads of companycam_photos', JSON.stringify({ seq: c.seq, idx: c.idx }), '| A', JSON.stringify(srcsOf(byId[A])));
  assert.deepEqual(srcsOf(byId[A]), ['storage:cc/700000003.jpg', 'cdn']);
  assert.equal(c.seq, 0, 'a full read of companycam_photos by the claim');
  assert.equal(c.idx, 0, 'CompanyCam rows read by the claim for Perch rows');
  const cdnOnly = c.r.items.find(i => i.source === 'pp' && i.id !== A && srcsOf(i).includes('cdn'));
  assert.deepEqual(srcsOf(cdnOnly), ['cdn'], 'a link no CompanyCam row has: the link only');

  // the fill again: nothing new, so companycam_photos is not read at all
  const fill = () => db.transaction(async tx => {
    const a = (await tx.query(READS('companycam_photos'))).rows[0];
    const n = (await tx.query(`select public.photo_ai_ppcc_fill() n`)).rows[0].n;
    const b = (await tx.query(READS('companycam_photos'))).rows[0];
    return { n, seq: b.seq - a.seq };
  });
  assert.deepEqual(await fill(), { n: 0, seq: 0 });

  // a row added after the setup: until the next hourly count the claim lists only its link (the claim never maps)
  await D.rpcAs(db, 'service_role', 'photo_ai_state', {});        // the first look counts (and maps nothing new)
  await addPerch(B, '700000005', 0);
  await D.rpcAs(db, 'service_role', 'photo_ai_state', {});        // within the hour: no count, no map
  assert.equal((await map())[B], undefined);
  c = await claimReading(db, { n: 2, peek: true });
  assert.deepEqual(srcsOf(c.r.items.find(i => i.id === B)), ['cdn']);
  assert.equal(c.seq + c.idx, 0);
  await db.query(`update public.photo_ai_state set counts_at = now() - interval '61 minutes' where id = 1`);
  await D.rpcAs(db, 'service_role', 'photo_ai_state', {});        // the hourly count maps it
  m = await map();
  assert.equal(m[B], '700000005');
  c = await claimReading(db, { n: 2, peek: true });
  assert.deepEqual(srcsOf(c.r.items.find(i => i.id === B)), ['storage:cc/700000005.jpg', 'cdn']);
  // the admin page's fresh count maps too
  await addPerch(C, '700000006', 0);
  await D.rpcAs(db, 'service_role', 'photo_ai_state', { fresh: true });
  assert.equal((await map())[C], '700000006');

  // a row whose link changes: the old mapping is never used; the next fill maps the new link
  await db.query(`update public.project_photos set data = $2 where id = $1`, [A, (await link('700000006')).split('?')[0]]);
  c = await claimReading(db, { n: 4, peek: true });
  assert.deepEqual(srcsOf(c.r.items.find(i => i.id === A)), ['cdn'], 'a mapping made from another link');
  assert.equal((await fill()).n, 2, 'A, and C (A now holds its link: every row with a link looked for is written down again)');
  c = await claimReading(db, { n: 4, peek: true });
  assert.deepEqual(srcsOf(c.r.items.find(i => i.id === A)), ['storage:cc/700000006.jpg', 'cdn']);
});

test('M2. photo_ai_ppcc and its fill are the job\'s own (no app role reads or calls them); undo_remove drops both; the claim has no "srcs" switch and the self-test claims with sources', async () => {
  const w = await world({ seed: { cc: 4, pp: 2, gemini: 0, inline: 0, cdnPP: 1 } });
  // (service_role is the job itself; like the guard and photo_ai_soft_fail the fill is granted to nobody else)
  for (const role of ['anon', 'authenticated']) {
    await assert.rejects(w.db.transaction(async tx => { await tx.exec('set local role ' + role); await tx.query('select public.photo_ai_ppcc_fill()'); }),
                         /permission denied/, role + ' calls the fill');
    await assert.rejects(w.db.transaction(async tx => { await tx.exec('set local role ' + role); await tx.query('select * from public.photo_ai_ppcc'); }),
                         /permission denied/, role + ' reads the map');
  }
  assert.equal((await w.sql(`select relrowsecurity r from pg_class where oid = 'public.photo_ai_ppcc'::regclass`))[0].r, true);
  const setup = SRC('setup.body.sql');
  assert.ok(!/p->>'srcs'|v_srcs|v_ppcc/.test(setup), 'the claim reads no srcs parameter and builds no link map of its own');
  assert.match(setup, /r := public\.photo_ai_claim\('\{"n": 2, "pilot": false\}'::jsonb\);/);
  await run(w, 'photo_describe_pause.sql');
  assert.ok((await run(w, 'photo_describe_undo_descriptions.sql')).includes('undo_descriptions checks passed'));
  assert.ok((await run(w, 'photo_describe_undo_remove.sql')).includes('undo_remove checks passed'));
  assert.equal((await w.sql(`select to_regclass('public.photo_ai_ppcc') is null gone`))[0].gone, true);
  assert.equal((await w.sql(`select count(*)::int n from pg_proc where proname = 'photo_ai_ppcc_fill'`))[0].n, 0);
});

// ------------------------------------------------------------------------------------------- C the claim's min_n

test('C1. a run claim with min_n counts the waiting photos only up to min_n, and still holds a small batch (with the true count) until the oldest has waited long enough', async () => {
  const body = SRC('setup.body.sql');
  const claim = body.slice(body.indexOf('create or replace function public.photo_ai_claim'), body.indexOf('$fn$;', body.indexOf('create or replace function public.photo_ai_claim')));
  assert.match(claim, /select count\(\*\) into v_count from \(select 1 from public\.photo_ai_work limit v_min\) w;/);
  assert.ok(!/select count\(\*\), min\(arrived_at\)/.test(claim), 'no count of every waiting photo');
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  await w.sql(`update public.companycam_photos set synced_at = now() - interval '10 minutes'`);   // they came in just now
  let r = await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 10, min_n: 25, max_wait_minutes: 120, peek: true });
  assert.equal(r.held, true);
  assert.equal(r.waiting, 6);
  r = await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 10, min_n: 4, max_wait_minutes: 120, peek: true });
  assert.ok(!r.held);
  assert.equal(r.items.length, 6);
  await w.sql(`update public.companycam_photos set synced_at = now() - interval '3 hours'`);
  r = await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 10, min_n: 25, max_wait_minutes: 120, peek: true });
  assert.ok(!r.held, 'the oldest waited past max_wait_minutes');
});

// ------------------------------------------------------------------------------------------- U undo order

test('U1. undo_descriptions writes the job\'s own rows first, CompanyCam next, Perch LAST right before its checks; RUNBOOK step 17 and the header say how long each waits', async () => {
  const body = SRC('undo_descriptions.body.sql');
  const at = s => { const i = body.indexOf(s); assert.ok(i > 0, s); return i; };
  const q = at('delete from public.photo_ai_queue;'), smp = at('update public.photo_ai_batches set samples = null');
  const cc = at('update public.companycam_photos c set ai_description = null'), gem = at('update public.companycam_photos c set ai_description = g.ai_description');
  const pp = at('update public.project_photos p set ai_description = null'), chk = at('do $chk$');
  assert.ok(q < cc && smp < cc && cc < gem && gem < pp && pp < chk, 'order: queue, samples, CompanyCam, Gemini, Perch, checks');
  // nothing but the Perch UPDATE's own comparison between it and the checks
  assert.ok(!/update |delete |insert into public/.test(body.slice(body.indexOf(NL, pp + 200), chk).replace(/insert into _pd_u_bad/g, '')));
  assert.match(body, /WRITES WAIT \(round 15\)/);
  const rb = fs.readFileSync(path.join(BUILD_DIR, 'RUNBOOK.md'), 'utf8');
  const s17 = rb.slice(rb.indexOf('17. **[PC]**'), rb.indexOf('18. **'));
  assert.match(s17, /Perch/);
  assert.match(s17, /CompanyCam copy job/);
  assert.ok(!/nobody edits photos in Perch/i.test(s17), 'step 17 no longer asks that nobody edits photos in Perch');
  // and it still works, with an ordinary app edit of a row it does not write landing meanwhile (round 14's U1)
  const w = await world({ seed: { cc: 5, pp: 2, gemini: 1 } });
  await startIn(w, 'run', { batch_n: 8, probe_ok: true });
  await w.runUntilQuiet(10);
  await run(w, 'photo_describe_pause.sql');
  assert.ok((await run(w, 'photo_describe_undo_descriptions.sql')).includes('undo_descriptions checks passed'));
  assert.equal(await described(w), 0);
});

// ------------------------------------------------------------------------------------------- P pending rows' batches

test('P1. two POST replies lost 5 minutes apart, neither batch ever readable: each row adopts its OWN batch after 26 hours; both set aside, deleted at Anthropic and booked; nothing left there; the undo then runs', async () => {
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network', 'network'] } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const bill = billing(w);
  const unreadable = new Set(['msgbatch_000001', 'msgbatch_000002']);
  const f = async (url, init) => {
    const u = new URL(String(url));
    const m = /^\/v1\/messages\/batches\/(msgbatch_[0-9]+)\/results$/.exec(u.pathname);
    if (u.origin === F.FAKE_BASE && m && unreadable.has(m[1])) return err(500, 'api_error', 'Internal server error');
    return w.fetch(url, init);
  };
  await w.tick({ fetch: f });                 // POST 1: the batch is made, its reply lost
  await advance(w, 5);
  await w.tick({ fetch: f });                 // POST 2, five minutes later: the same
  const rows = async () => w.sql(`select id, status, batch_id, note, abandoned_at is not null aside, deleted_at is not null deleted,
                                         cost_usd::float8 cost, reserved_usd::float8 res from public.photo_ai_batches where kind = 'run' order by id limit 2`);
  let r = await rows();
  assert.deepEqual(r.map(x => x.status), ['pending', 'pending']);
  const guesses = [];
  let pauses = 0, h = 0;
  for (; h < 100; h += 0.5) {
    await advance(w, 30);
    const o = await w.tick({ fetch: f });
    for (const x of o.collected || []) if (x.guessed) guesses.push(x);
    const S = await w.state();
    if (S.mode === 'paused') { pauses++; await run(w, 'photo_describe_resume.sql'); }
    r = await rows();
    // round 20: their photos come back only through a resume (the held pause), so wait for them to be described too
    if (r.every(x => x.deleted) && Number(S.in_flight) + Number(S.to_delete) + Number(S.watching) === 0 &&
        await described(w) === 12) break;
  }
  say('after', h, 'hours:', JSON.stringify(r.map(x => [x.id, x.status, x.batch_id, x.aside, x.deleted, x.cost, x.res])), '| pauses', pauses,
      '| guesses', JSON.stringify(guesses), '| deleted at Anthropic', JSON.stringify(w.anthropic.deleted));
  assert.deepEqual(guesses.map(g => [g.ledger_id, g.adopted]), [[r[0].id, 'msgbatch_000001'], [r[1].id, 'msgbatch_000002']],
                   'each row adopted its own batch by size and time');
  for (const x of r) {
    assert.equal(x.deleted, true);
    assert.equal(x.cost, x.res, 'booked at its reserved amount, never $0');
  }
  for (const id of unreadable) assert.ok(w.anthropic.deleted.includes(id), id + ' deleted at Anthropic');
  assert.deepEqual([...w.anthropic.batches.keys()], [], 'no batch left at Anthropic');
  const S = await w.state();
  assert.ok(Number(S.spent_usd) >= bill.usd - 1e-9, 'booked ' + S.spent_usd + ' >= billed ' + bill.usd);
  assert.equal(await described(w), 12, 'their photos came back and were described');
  await run(w, 'photo_describe_pause.sql');
  assert.ok((await run(w, 'photo_describe_undo_descriptions.sql')).includes('undo_descriptions checks passed'));
});

test('P2. two ended batches nearest one pending row, neither readable (none can be told apart): after 26 hours both are deleted at Anthropic, then the row is given up booked; a delete that fails keeps the row waiting, and nothing is ever left at Anthropic', async () => {
  for (const failFirst of [0, 1]) {
    const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network'] } });
    await startIn(w, 'run', { batch_n: 5, probe_ok: true });
    await w.tick();                                  // the row's POST: made, its reply lost
    // a second batch of the same size made in the same minute (from outside the job, in its workspace)
    const first = w.anthropic.batches.get('msgbatch_000001');
    const dup = w.anthropic.makeBatch({ requests: first.requests.map(c => ({ custom_id: c, params: w.anthropic.lastParams })) });
    w.anthropic.batches.set(dup.id, dup);
    let failDeletes = failFirst;
    const f = async (url, init) => {
      const u = new URL(String(url));
      if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) return err(500, 'api_error', 'Internal server error');
      if (u.origin === F.FAKE_BASE && String((init && init.method) || '').toUpperCase() === 'DELETE' && failDeletes > 0) {
        failDeletes--; return err(500, 'api_error', 'Internal server error');
      }
      return w.fetch(url, init);
    };
    const row = async () => (await w.sql(`select status, batch_id, note, cost_usd::float8 cost, reserved_usd::float8 res
                                            from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0];
    for (const mins of [31, 24 * 60]) { await advance(w, mins); await w.tick({ fetch: f }); }
    assert.equal((await row()).status, 'pending', 'waiting on the two (under 26 hours)');
    await advance(w, 120);
    await w.tick({ fetch: f });
    let r = await row();
    say(failFirst ? 'one delete failed:' : 'both deleted:', JSON.stringify(r), JSON.stringify(w.anthropic.deleted));
    if (!failFirst) {
      assert.equal(r.status, 'failed');
      assert.match(r.note, /^lost: 2 ended batch\(es\) .* deleted at Anthropic; its reserved amount is booked/);
      assert.equal(r.cost, r.res);
      assert.deepEqual(w.anthropic.deleted.slice().sort(), ['msgbatch_000001', dup.id].sort(), 'both deleted at Anthropic');
      continue;
    }
    assert.equal(r.status, 'pending', 'a failed delete keeps the row waiting');
    // the one left is the row's only candidate now: adopted, read again, set aside and deleted like any other
    // round 18: once its batch is closed its photos come back at once and are sent again; under the same outage those
    // new batches are watched in turn, so only the row's own two candidates are followed here
    const mine = () => ['msgbatch_000001', dup.id].filter(id => w.anthropic.batches.has(id));
    for (let h = 0; h < 60 && mine().length; h += 0.5) { await advance(w, 30); await w.tick({ fetch: f }); }
    r = await row();
    say('then:', JSON.stringify(r), JSON.stringify(w.anthropic.deleted));
    assert.deepEqual(mine(), [], 'nothing of it left at Anthropic');
    assert.equal(r.cost, r.res, 'booked');
  }
});

// ------------------------------------------------------------------------------------------- R a retrieve that always fails

test('R1. a batch whose retrieve fails for good is asked again each pass for 26 hours, then counted as a failed read: set aside, deleted at Anthropic after 26 more, the job pauses on its held photos, a resume lets them go and they are described; the undo then runs', async () => {
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const f = async (url, init) => {
    const u = new URL(String(url));
    const get = String((init && init.method) || 'GET').toUpperCase() === 'GET';
    if (u.origin === F.FAKE_BASE && get && /^\/v1\/messages\/batches\/msgbatch_000001(\/results)?$/.test(u.pathname)) return err(500, 'api_error', 'Internal server error');
    return w.fetch(url, init);
  };
  await w.tick({ fetch: f });
  const row = async () => (await w.sql(`select status, dl_fails, abandoned_at is not null aside, deleted_at is not null deleted,
                                               cost_usd::float8 cost, reserved_usd::float8 res from public.photo_ai_batches where batch_id = 'msgbatch_000001'`))[0];
  let sawRetrieveFailed = 0, h = 0, at25 = null;
  const pauses = [];
  for (; h < 80; h += 0.5) {
    await advance(w, 30);
    const o = await w.tick({ fetch: f });
    sawRetrieveFailed += (o.collected || []).filter(x => x.retrieve_failed).length;
    if (h === 25) at25 = await row();
    const r = await row(), S = await w.state();
    // round 20: its photos never come back on their own; the job pauses on them, and the person resumes
    if (S.mode === 'paused') {
      pauses.push(S.reason);
      assert.equal(Math.max(0, ...w.anthropic.sentPerPhoto.values()), 1, 'nothing sent twice before the resume');
      await run(w, 'photo_describe_resume.sql');
    }
    if (r.deleted && Number(S.in_flight) + Number(S.to_delete) + Number(S.watching) === 0 && await described(w) === 10) break;
  }
  const r = await row();
  say('at 25.5 h:', JSON.stringify(at25), '| retrieve failures seen', sawRetrieveFailed, '| after', h, 'h:', JSON.stringify(r));
  assert.equal(at25.status, 'submitted');
  assert.equal(Number(at25.dl_fails || 0), 0, 'not counted while it may still be running');
  assert.ok(sawRetrieveFailed >= 40, 'each pass asked again');
  assert.equal(r.aside, true, 'set aside like a download failure');
  assert.equal(r.deleted, true);
  assert.ok(w.anthropic.deleted.includes('msgbatch_000001'), 'deleted at Anthropic');
  assert.equal(r.cost, r.res, 'its reserved amount booked');
  assert.equal(await described(w), 10, 'its photos came back after the resume and were described');
  assert.equal(pauses.length, 1, 'one pause, on the held photos: ' + JSON.stringify(pauses));
  assert.match(String(pauses[0]), /^held: 5 photos from batches that could not be downloaded are held \(1 batch set aside/);
  assert.equal((await w.state()).mode, 'run', 'running again after the resume');
  await run(w, 'photo_describe_pause.sql');
  assert.ok((await run(w, 'photo_describe_undo_descriptions.sql')).includes('undo_descriptions checks passed'));
});

// ------------------------------------------------------------------------------------------- B the read budget

test('B1. a results read gives both of its requests the pass\'s budget: a hanging retrieve inside results() (it ran on the client\'s 20 s) is cut off at about 3 s, in readResults and in batchMarker; a hanging download too', async () => {
  const seen = [];
  const hang = (url, init) => new Promise((resolve, reject) => {
    seen.push({ path: new URL(String(url)).pathname, signal: !!(init && init.signal) });
    const s = init && init.signal;
    if (s) s.addEventListener('abort', () => reject(new DOMException('The operation was aborted', 'AbortError')), { once: true });
  });
  const ctx = E.setupCtx({ fetch: hang, env: F.ENV });
  for (const [name, fn] of [['readResults', E.readResults], ['batchMarker', E.batchMarker]]) {
    seen.length = 0;
    const t0 = Date.now();
    const r = await fn(ctx, 'msgbatch_000123', ctx.now() + 6000);   // 3 s left for it (the last 3 s are the pass's)
    const ms = Date.now() - t0;
    say(name, 'hanging retrieve:', ms, 'ms', JSON.stringify(r), JSON.stringify(seen));
    assert.equal(r.ok, false);
    assert.ok(ms >= 2500 && ms < 6000, name + ' took ' + ms + ' ms');
    assert.deepEqual(seen.map(s => s.path), ['/v1/messages/batches/msgbatch_000123'], 'the SDK\'s own retrieve');
  }
  // the retrieve answers; the download hangs
  const ctx2 = E.setupCtx({ env: F.ENV, fetch: (url, init) => {
    const p = new URL(String(url)).pathname;
    if (p.endsWith('/results')) return hang(url, init);
    return Promise.resolve(new Response(JSON.stringify({ id: 'msgbatch_000124', type: 'message_batch', processing_status: 'ended',
      created_at: new Date().toISOString(), request_counts: { processing: 0, succeeded: 1, errored: 0, canceled: 0, expired: 0 },
      results_url: F.FAKE_BASE + '/v1/messages/batches/msgbatch_000124/results' }), { status: 200, headers: { 'content-type': 'application/json' } }));
  } });
  const t0 = Date.now();
  const r = await E.readResults(ctx2, 'msgbatch_000124', ctx2.now() + 6000);
  const ms = Date.now() - t0;
  say('hanging download:', ms, 'ms', JSON.stringify(r));
  assert.equal(r.ok, false);
  assert.ok(ms < 6000);
  // one way to read results: the helper, used by both
  const src = fs.readFileSync(path.join(path.dirname(new URL(WT + '/api/_describe.js').pathname.replace(/^\/([A-Za-z]:)/, '$1')), '_describe.js'), 'utf8');
  assert.equal(src.split('.messages.batches.results(').length - 1, 1, 'one call of results(), in resultsStream');
  assert.match(src, /withOptions\(\{ timeout: Math\.min\(25000, ms\), fetchOptions: \{ signal \} \}\)/);
});

// ------------------------------------------------------------------------------------------- A ANALYZE after the setup

test('A1. section 11 ANALYZEs both photo tables after VALIDATE, asking for no lock stronger than VALIDATE\'s (SHARE UPDATE EXCLUSIVE: the app reads and writes on)', async () => {
  const body = SRC('validate.body.sql');
  assert.ok(body.indexOf('analyze public.project_photos, public.companycam_photos;') > body.indexOf('validate constraint companycam_photos_ai_rules'));
  const db = await D.makeDb();
  await D.seed(db, { cc: 8, pp: 3, gemini: 1 });
  await D.execNotices(db, D.sqlFile('photo_describe_setup.sql'));
  const an = (await db.query(`select relname, last_analyze is not null a from pg_stat_user_tables
                               where relname in ('project_photos', 'companycam_photos') order by 1`)).rows;
  say('analyzed by the setup:', JSON.stringify(an));
  assert.deepEqual(an.map(x => x.a), [true, true]);
  const notes = [];
  const locks = `do $a15$ begin raise notice 'A1 %', (select json_agg(json_build_object('rel', c.relname, 'mode', l.mode))
                   from pg_locks l join pg_class c on c.oid = l.relation
                  where l.pid = pg_backend_pid() and l.granted and c.relname in ('project_photos', 'companycam_photos')); end $a15$;`;
  notes.push(...await D.execNotices(db, 'begin;' + NL + body + NL + locks + NL + 'rollback;' + NL));
  const held = JSON.parse(notes.find(m => m.startsWith('A1 ')).slice(3));
  say('locks held by section 11:', JSON.stringify(held));
  assert.ok(held.length > 0);
  for (const l of held) assert.ok(['AccessShareLock', 'ShareUpdateExclusiveLock'].includes(l.mode), JSON.stringify(l));
});

// ------------------------------------------------------------------------------------------- V the busy messages

test('V1. every "busy for 3 s" message names an autovacuum of companycam_photos (it never gives way to a NOWAIT lock); RUNBOOK G says how to see one, read only', () => {
  const files = { 'photo_describe_setup.sql': 2, 'photo_describe_validate.sql': 1, 'photo_describe_undo_remove.sql': 1 };
  for (const [f, n] of Object.entries(files)) {
    const t = D.sqlFile(f);
    const msgs = t.split(NL).filter(l => /raise exception '.*(in use|busy) for 3 s/.test(l));
    assert.equal(msgs.length, n, f);
    for (const m of msgs) assert.match(m, /an autovacuum of companycam_photos/, f);
  }
  const rb = fs.readFileSync(path.join(BUILD_DIR, 'RUNBOOK.md'), 'utf8');
  const g = rb.slice(rb.indexOf('## G.'), rb.indexOf('## H.'));
  assert.match(g, /busy for 3 s/);
  assert.match(g, /pg_stat_progress_vacuum/);
  assert.match(g, /never cancel/i);
});

// ------------------------------------------------------------------------------------------- G the PG17 gate

test('G1. tests/pg17_gate.mjs calls every RPC the setup grants to service_role, and npm run gate:pg17 runs it', () => {
  const setup = SRC('setup.body.sql');
  const g = /do \$grants\$[\s\S]*?foreach f in array array\[([\s\S]*?)\]\s*loop/.exec(setup);
  const granted = [...g[1].matchAll(/'([a-z_]+)\(/g)].map(m => m[1])
    .filter(f => !['project_photos_ai_guard', 'photo_ai_soft_fail', 'photo_ai_ppcc_fill'].includes(f));
  const gate = fs.readFileSync(path.join(BUILD_DIR, 'tests', 'pg17_gate.mjs'), 'utf8');
  const missing = granted.filter(f => !gate.includes("'" + f + "'"));
  assert.deepEqual(missing, []);
  assert.ok(granted.length >= 22);
  const pkg = JSON.parse(fs.readFileSync(path.join(BUILD_DIR, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['gate:pg17'], 'node tests/pg17_gate.mjs');
  assert.match(gate, /const LIMIT_MS = 2000;/);
});
