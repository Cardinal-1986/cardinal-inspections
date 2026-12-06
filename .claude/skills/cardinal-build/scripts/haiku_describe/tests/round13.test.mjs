// round13.test.mjs - the round-13 review fixes (the ninth review), against the stand-in world (PGlite + the real setup
// SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   L1  undo_remove (and its dry run) takes every lock it needs at once, as the setup's section 0 does: before it only
//       plain read locks; after it no lock is asked for that is not already held (ACCESS EXCLUSIVE); NOWAIT in a
//       subtransaction, at most 3 s, then nothing changed. (The waits themselves were measured on a real PostgreSQL 17
//       by a script kept with the private build copy, r13/measure13.mjs; the hold on the stand-in:
//       tests/lockwin_undo.mjs.)
//   A1  one batch whose results never come down, after the backlog drained: set aside at its third failure (booked, its
//       photos kept with it), no pause, the reason says so once; new photos carry on; after 26 hours it is deleted at
//       Anthropic and (round 20) the job pauses on its held photos; a resume lets them go with no try used and they are
//       described. (Round 20 changed this test: before, the photos came back by themselves after the 26 hours, which
//       let an endless outage send them twice; now only a resume lets them go.)
//   A2  failures across two batches pause once; after the resume those two batches (set aside) never pause the job
//       again however often they fail; once their results come down they are collected for what was billed
//   S1  a 400 that says the account's usage (spend) limit is reached pauses with an honest reason, on the test call
//       and on the batch POST; no try used
//   R1  photo_describe_retry_soft_failures.sql puts back the photos given up after a long run of soft failures (an
//       image host outage), and only those; they are then described
//   N1  photo_ai_batch_open commits but its reply is lost and nothing is POSTed: after the short look (no batch at
//       Anthropic carries its marker) its photos come back at once, never held 26 hours; nothing paid twice
//   N1b a POST made after the row was marked as being sent stays on the long path
//   F1  probe_ok false: slow images can no longer eat the time kept for the test call (fetchUntilFor, hardStop)
//   C1  photo_ai_state counts described / given up at most hourly (fresh: now); the waiting count reads through the
//       partial indexes; the claim reads the per-source view photo_ai_work_cc and walks companycam_photos_ai_todo,
//       ordered as the claim (captured_at desc nulls last), with no sort; an old index of another order is re-made
//   D1  the setup dry run prints only ", skipping" NOTICEs besides its two lines (RUNBOOK step 5 names each kind)
//   D2  undo_descriptions refused by an app edit during it says that is the likely cause, nothing changed, run again
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';
import { WT, WT_DIR, BUILD_DIR, SQL_DIR } from './lib/paths.mjs';

const E = await import(WT + '/api/_describe.js');
const say = (...a) => console.log('   ', ...a);
const run = (w, f) => D.execNotices(w.db, D.sqlFile(f));
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const NL = String.fromCharCode(10);
const MODEL = 'claude-haiku-5-5';
const described = w => n(w, `select ((select count(*) from public.companycam_photos where ai_model is not null)
                                   + (select count(*) from public.project_photos where ai_model is not null))::int n`);
const triesUsed = w => n(w, `select coalesce(sum(attempts), 0)::int n from public.photo_ai_queue`);
const expireCollecting = w => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
// an hour on for the batches set aside: their wait between reads ends
const expireSetAside = w => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second'
                                    where abandoned_at is not null and status = 'failed' and deleted_at is null`);

// What Anthropic bills: every succeeded result of every batch it made, whether or not its results were downloaded.
function billing(w) {
  const bill = { usd: 0, perBatch: new Map() };
  const orig = w.anthropic.makeBatch.bind(w.anthropic);
  w.anthropic.makeBatch = body => {
    const b = orig(body);
    b.results = b.requests.map(c => ({ custom_id: c, result: w.anthropic.result(c) })).filter(x => x.result !== 'MISSING');
    let usd = 0;
    for (const x of b.results) if (x.result.type === 'succeeded') usd += E.usageCost(MODEL, x.result.message.usage, true);
    bill.usd += usd; bill.perBatch.set(b.id, usd);
    return b;
  };
  return bill;
}
// results downloads of the batches in `bad` (or of every batch while all.on) answer 500
function failingResults(w, bad, all = { on: false }) {
  return async (url, init) => {
    const u = new URL(String(url));
    const m = /^\/v1\/messages\/batches\/([^/]+)\/results$/.exec(u.pathname);
    if (u.origin === F.FAKE_BASE && m && (all.on || bad.has(m[1]))) {
      return new Response(JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'Internal server error' } }),
                          { status: 500, headers: { 'content-type': 'application/json' } });
    }
    return w.fetch(url, init);
  };
}
async function addPhotos(w, k, tag) {
  for (let i = 1; i <= k; i++) {
    const id = tag + String(i).padStart(3, '0');
    await w.sql(`insert into public.companycam_photos (id, captured_at, project_id, preview_url, synced_at)
                 values ($1, now(), 'p13', $2, now() - interval '3 hours')`, [id, 'https://static.companycam.com/lambda/projects/p13/' + id + '.jpg?d=400x400']);
    w.cdn.set('/lambda/projects/p13/' + id + '.jpg', F.fixture('gps.jpg'));
  }
}

// ------------------------------------------------------------------------------------------------ L undo_remove's locks

const locksNow = tag => `raise notice '${tag} %', (select coalesce(json_agg(json_build_object(
    'rel', c.relnamespace::regnamespace::text || '.' || c.relname, 'kind', c.relkind::text, 'mode', l.mode)), '[]'::json)
  from pg_locks l join pg_class c on c.oid = l.relation
 where l.pid = pg_backend_pid() and l.locktype = 'relation' and l.granted and c.relpersistence <> 't'
   and c.relnamespace not in ('pg_catalog'::regnamespace, 'pg_toast'::regnamespace, 'information_schema'::regnamespace));`;
const doBlock = body => `do $k13$ begin ${body} end $k13$;` + NL;
const parseTagged = (notes, tag) => {
  const x = notes.find(m => m.startsWith(tag + ' '));
  assert.ok(x, 'notice ' + tag);
  return JSON.parse(x.slice(tag.length + 1));
};
function insertAt(sql, needle, text) {
  const i = sql.indexOf(needle);
  assert.ok(i > 0, 'marker ' + needle);
  return sql.slice(0, i) + text + sql.slice(i);
}

test('L1. undo_remove and its dry run: plain read locks only before the lock; then every lock at once (ACCESS EXCLUSIVE, NOWAIT, at most 3 s); nothing asked for after it that is not held', async () => {
  for (const file of ['photo_describe_undo_remove.dryrun.sql', 'photo_describe_undo_remove.sql']) {
    const w = await world({ seed: { cc: 8, pp: 3, gemini: 2 } });
    await startIn(w, 'run', { batch_n: 11, probe_ok: true });
    await w.runUntilQuiet(10);
    await run(w, 'photo_describe_pause.sql');
    await run(w, 'photo_describe_undo_descriptions.sql');
    const before = new Set((await w.sql(`select c.relnamespace::regnamespace::text || '.' || c.relname as rel from pg_class c
      where c.relnamespace in ('public'::regnamespace, 'storage'::regnamespace) and c.relkind in ('r', 'v', 'm', 'p')`)).map(r => r.rel));
    let sql = D.sqlFile(file);
    sql = insertAt(sql, '-- 2. the lock', doBlock(locksNow('L1PRE')));
    sql = insertAt(sql, '-- 3. under the lock', doBlock(locksNow('L1AT')));
    sql = insertAt(sql, '-- the CHECKs first', doBlock(locksNow('L1MID')));
    sql = insertAt(sql, 'do $chk$', doBlock(locksNow('L1END')));
    const notes = await D.execNotices(w.db, sql);
    assert.ok(notes.includes('undo_remove checks passed'), file);
    const pre = parseTagged(notes, 'L1PRE'), at = parseTagged(notes, 'L1AT');
    const later = parseTagged(notes, 'L1MID').concat(parseTagged(notes, 'L1END'));
    // before the lock: nothing that blocks a read or a write of a photo (AccessShareLock only, from the checks' reads)
    const preModes = [...new Set(pre.filter(l => before.has(l.rel)).map(l => l.mode))];
    say(file + ': before the lock', JSON.stringify(preModes), '| at the lock', at.filter(l => before.has(l.rel)).length, 'relations');
    assert.deepEqual(preModes.filter(m => m !== 'AccessShareLock'), [], 'a lock before section 2 that blocks the app');
    // at the lock: every photo table and every job table and view, ACCESS EXCLUSIVE
    const held = new Set(at.filter(l => l.mode === 'AccessExclusiveLock').map(l => l.rel));
    for (const r of ['public.project_photos', 'public.companycam_photos', 'public.photo_ai_state', 'public.photo_ai_batches',
                     'public.photo_ai_queue', 'public.photo_ai_work', 'public.photo_ai_work_pp', 'public.photo_ai_work_cc',
                     'public.photo_ai_vocab']) assert.ok(held.has(r), file + ': ' + r);
    const missing = [...new Set(later.filter(l => before.has(l.rel) && ['r', 'v', 'm', 'p'].includes(l.kind) && !held.has(l.rel))
      .map(l => l.rel + ' ' + l.mode))].sort();
    assert.deepEqual(missing, [], file + ': a lock asked for after section 2 that was not held there');
    if (file.endsWith('dryrun.sql')) assert.ok((await w.sql(`select to_regclass('public.photo_ai_state') is not null as t`))[0].t, 'the dry run keeps it');
    else assert.ok((await w.sql(`select to_regclass('public.photo_ai_state') is null as t`))[0].t, 'removed');
  }
  // the lock: NOWAIT in a subtransaction, retried for at most 2.8 s, then the file fails with nothing changed
  const real = D.sqlFile('photo_describe_undo_remove.sql');
  const s2 = real.slice(real.indexOf('-- 2. the lock'), real.indexOf('-- 3. under the lock'));
  assert.match(s2, /lock table %s in access exclusive mode nowait/);
  assert.match(s2, /exception when lock_not_available/);
  assert.match(s2, /interval '2\.8 seconds'/);
  assert.match(s2, /Nothing was changed: wait a few minutes, then run it again/);   // round 15: names autovacuum
  assert.doesNotMatch(real, /^\s*lock table public\.[a-z_, .]+ in [a-z ]+ mode;/m);
  assert.doesNotMatch(real, /for update/i, 'no row lock before the lock (the state row is not held while the file waits)');
  // the dry run is the same text up to its last line
  const dry = D.sqlFile('photo_describe_undo_remove.dryrun.sql');
  const body = t => t.slice(t.indexOf(NL + 'begin;' + NL), Math.max(t.lastIndexOf(NL + 'commit;' + NL), t.lastIndexOf(NL + 'rollback;' + NL)));
  assert.equal(body(dry), body(real));
});

// ------------------------------------------------------------------------------------------------ A batches set aside

test('A1. one batch whose results never come down, after the backlog drained: no pause, the reason says so once; new photos carry on; 26 hours later the job pauses on its held photos, and a resume lets them go (no try used) to be described', async () => {
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const bill = billing(w);
  const bad = new Set();
  const f = failingResults(w, bad);
  const t1 = await w.tick({ fetch: f });
  bad.add(t1.run.batch_id);
  const B1 = (await w.sql(`select id from public.photo_ai_batches where batch_id = $1`, [t1.run.batch_id]))[0].id;
  const modes = [], reasons = new Set();
  const step = async () => {
    const t = await w.tick({ fetch: f });
    const S = await w.state();
    modes.push(S.mode); if (S.reason) reasons.add(S.reason);
    await expireCollecting(w);
    return t;
  };
  for (let i = 0; i < 6; i++) await step();
  let S = await w.state();
  const row = (await w.sql(`select status, abandoned_at is not null as set_aside, cost_usd = reserved_usd as booked, dl_fails, note, deleted_at
                              from public.photo_ai_batches where id = $1`, [B1]))[0];
  say('after the backlog:', S.mode, '|', S.reason);
  say('the batch:', JSON.stringify(row));
  assert.equal(await described(w), 10);
  assert.ok(!modes.includes('paused'), 'no pause: ' + modes.join(','));
  assert.deepEqual([row.status, row.set_aside, row.booked, row.dl_fails], ['failed', true, true, 3]);
  assert.match(row.note, /^abandoned: its results failed to download 3 times \(last: HTTP 500\); its photos are held with it until a person resumes the job/);
  assert.match(S.reason, new RegExp('^results: the results of one batch \\(ledger ' + B1 + '\\) failed to download 3 times \\(last: HTTP 500\\)\\. It is set aside: .*The job carries on$'));
  assert.equal(reasons.size, 1, 'the reason is said once');
  // round 17: a batch set aside stays in the job's run (its failures since the last download that worked); one batch
  // alone never pauses
  assert.deepEqual([Number(S.dl_run_batches), Number(S.dl_abandoned_in_row)], [1, 1]);
  assert.ok(Number(S.dl_fails_in_row) >= 1);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where ledger_id = $1`, [B1]), 10, 'its photos wait with it');
  assert.equal(await triesUsed(w), 0);
  assert.equal(Number(S.watching), 1);
  // new photos: the job carries on (the set-aside batch is read again at most hourly, and never counts again)
  await addPhotos(w, 5, '9130');
  for (let i = 0; i < 4; i++) await step();
  await expireSetAside(w);                                  // an hour on: read again, fails again, set aside again
  const again = await step();
  assert.ok((again.collected || []).some(c => c.ledger_id === B1 && c.set_aside_read_failed), JSON.stringify(again.collected));
  for (let i = 0; i < 2; i++) await step();
  S = await w.state();
  say('with new photos:', S.mode, '| described', await described(w), '| reasons', reasons.size);
  assert.equal(await described(w), 15);
  assert.ok(!modes.includes('paused'), 'no pause: ' + modes.join(','));
  assert.equal(reasons.size, 1, 'said once, not again at the hourly read');
  assert.equal(Number(S.dl_abandoned_in_row), 0, 'a download that worked ends the count');
  // 26 hours on: it is deleted at Anthropic, booked; round 20: its photos stay held and the job pauses on them
  await w.sql(`update public.photo_ai_batches set abandoned_at = now() - interval '26 hours 5 minutes',
                 created_at = now() - interval '26 hours 30 minutes', lease_until = now() - interval '1 second' where id = $1`, [B1]);
  await w.sql(`update public.photo_ai_queue set lease_until = now() - interval '5 minutes' where ledger_id = $1`, [B1]);   // 26 h from the claim
  for (let i = 0; i < 2; i++) await step();
  S = await w.state();
  assert.equal(S.mode, 'paused', 'paused on the held photos');
  assert.match(S.reason, new RegExp('^held: 10 photos from batches that could not be downloaded are held \\(1 batch set aside or lost, 26-hour watch over, ledger ' + B1 + ';'));
  assert.equal(await described(w), 15, 'not sent again without a resume');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where ledger_id = $1`, [B1]), 10, 'still held');
  assert.ok(!w.anthropic.batches.has(t1.run.batch_id), 'deleted at Anthropic while held');
  await run(w, 'photo_describe_resume.sql');
  modes.length = 0;
  for (let i = 0; i < 4; i++) await step();
  S = await w.state();
  const fin = (await w.sql(`select status, deleted_at is not null as deleted, cost_usd, reserved_usd from public.photo_ai_batches where id = $1`, [B1]))[0];
  say('26 hours on:', S.mode, '| described', await described(w), '| the batch', JSON.stringify(fin), '| booked $' + Number(S.spent_usd).toFixed(6),
      '| billed $' + bill.usd.toFixed(6));
  assert.equal(await described(w), 25);
  assert.deepEqual([fin.status, fin.deleted], ['failed', true]);
  assert.equal(Number(fin.cost_usd), Number(fin.reserved_usd), 'its reserved amount stays booked');
  assert.ok(!w.anthropic.batches.has(t1.run.batch_id), 'deleted at Anthropic');
  assert.equal(await triesUsed(w), 0, 'no try used');
  assert.ok(!modes.includes('paused'), 'not paused again after the resume: ' + modes.join(','));
  assert.ok(Number(S.spent_usd) >= bill.usd - 1e-9, 'booked at least what was billed');
  assert.equal(Number(S.watching), 0);
  assert.deepEqual(await w.leakReport(), []);
});

test('A2. failures across two batches pause once; after the resume those two (set aside) never pause the job again however often they fail; when they come down they are collected for what was billed', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 }, passMinutes: 15 });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const bill = billing(w);
  const bad = new Set(), all = { on: true };
  const f = failingResults(w, bad, all);
  const outs = [];
  for (let i = 0; i < 5; i++) { outs.push(await w.tick({ fetch: f })); await expireCollecting(w); }
  let S = await w.state();
  say('paused:', S.mode, '|', S.reason);
  assert.equal(S.mode, 'paused');
  assert.match(S.reason, /^results: result downloads failed on \d+ passes over (3\d|4\d) minutes \(\d+ failures from \d+ batches\), with none working in between \(last: HTTP 500\)/);
  const setAside = await w.sql(`select id, batch_id from public.photo_ai_batches where abandoned_at is not null order by id`);
  assert.equal(setAside.length, 2, 'each set aside at its third failure, while paused');
  for (const r of setAside) bad.add(r.batch_id);
  all.on = false;                                           // new batches download; the two set aside still do not
  await run(w, 'photo_describe_resume.sql');
  const modes = [];
  for (let i = 0; i < 8; i++) {
    await expireSetAside(w);                                // every pass an hour on: each read, each failing again
    const t = await w.tick({ fetch: f });
    outs.push(t);
    modes.push((await w.state()).mode);
    await expireCollecting(w);
  }
  S = await w.state();
  const rereads = outs.flatMap(o => (o.collected || []).filter(c => c.set_aside_read_failed)).length;
  say('after the resume:', modes.join(','), '| re-reads that failed', rereads, '| described', await described(w));
  assert.ok(!modes.includes('paused'), 'paused again after the resume');
  assert.ok(rereads >= 8, rereads + ' re-reads');
  assert.equal(await described(w), 10, 'the job carried on with the photos not held by the two');
  assert.equal(S.reason, null, 'the resume cleared the reason; a re-read never sets one');
  // their results come down at last: collected for what was billed, nothing sent twice
  bad.clear();
  await expireSetAside(w);
  const fin = await w.runUntilQuiet(10);
  say('collected:', await described(w), '| booked $' + Number(fin.S.spent_usd).toFixed(6), '| billed $' + bill.usd.toFixed(6));
  assert.equal(await described(w), 30);
  assert.ok(Math.abs(Number(fin.S.spent_usd) - bill.usd) < 1e-6, 'booked what was billed');
  assert.equal(w.anthropic.batches.size, 0);
  for (const [k, c] of w.anthropic.sentPerPhoto) assert.equal(c, 1, k + ' sent ' + c + ' times');
  const notes = await w.sql(`select note from public.photo_ai_batches where abandoned_at is not null`);
  assert.ok(notes.every(r => /its results came down later and it was collected$/.test(r.note)), JSON.stringify(notes));
});

// ------------------------------------------------------------------------------------------------ S the spend limit

test('S1. a 400 that says the account\'s usage limit is reached pauses with an honest reason, on the batch POST and on the test call; no try used', async () => {
  const limit = { refuse: 400, message: 'You have reached your specified workspace API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.' };
  assert.equal(E.spendLimitReached({ status: 400, errType: 'invalid_request_error', errMsg: limit.message }), true);
  assert.equal(E.spendLimitReached({ status: 429, errCode: 'enforced_spend_limit_reached' }), true);
  assert.equal(E.spendLimitReached({ status: 400, errType: 'invalid_request_error', errMsg: 'Could not process image' }), false);
  assert.equal(E.spendLimitReached({ status: 429, errType: 'rate_limit_error', errMsg: 'Number of requests has exceeded your rate limit' }), false);
  const w = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.postMode = [limit];
  const a = await w.tick();
  const S = await w.state();
  say('POST:', JSON.stringify(a.run), '|', S.reason);
  assert.equal(a.run.spend_limit, true);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  assert.match(S.reason, /^the Anthropic account's spending limit is reached \(HTTP 400 to the batch POST\): a limit set on its workspace or its organisation\. Nothing new is sent while it lasts; batches already sent are still collected\. Raise the limit in the Anthropic Console \(Settings, Limits\) or wait for it to reset, then resume$/);
  assert.equal(await triesUsed(w), 0);
  assert.equal(w.anthropic.batches.size, 0);

  const w2 = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w2, 'run', { batch_n: 6, probe_ok: false });
  w2.anthropic.opts.probeMode = [limit];
  const b = await w2.tick();
  const S2 = await w2.state();
  say('test call:', JSON.stringify(b.run), '|', S2.reason);
  assert.equal(b.run.probe, 'refused');
  assert.deepEqual([S2.mode, S2.resume_mode], ['paused', 'run']);
  assert.match(S2.reason, /^the Anthropic account's spending limit is reached \(HTTP 400 to the test call\): /);
  assert.equal(w2.anthropic.posts.length, 0);
  assert.equal(await triesUsed(w2), 0);
  assert.equal(await n(w2, `select count(*)::int n from public.photo_ai_queue where soft_rule is not null`), 0, 'no photo marked');
  // the limit raised: a resume goes on, and every photo is described
  await run(w2, 'photo_describe_resume.sql');
  await w2.runUntilQuiet(10);
  assert.equal(await described(w2), 6);
});

// ------------------------------------------------------------------------------------------------ R retry_soft_failures

test('R1. retry_soft_failures puts back the photos given up after a long run of soft failures (an image host outage), and only those; they are then described', async () => {
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 4);
  const saved = new Map();
  for (const [p, v] of w.cdn) if (bad.some(b => p.includes(b))) { saved.set(p, v); w.cdn.set(p, 503); }
  // a photo given up for its own reason (refused twice) must stay given up
  const own = w.ids.cc[11];
  await w.sql(`insert into public.photo_ai_queue (source, photo_id, status, attempts, last_rule) values ('cc', $1, 'gave_up', 2, 'refused')`, [own]);
  await startIn(w, 'run', { batch_n: 50, probe_ok: true });
  for (let i = 0; i < 16; i++) {
    await w.sql(`update public.photo_ai_queue set not_before = now() - interval '1 second' where photo_id = any($1)`, [bad]);
    await w.tick();
  }
  const q = await w.sql(`select status, attempts, last_rule from public.photo_ai_queue where photo_id = any($1)`, [bad]);
  say('after the outage:', JSON.stringify(q));
  assert.ok(q.every(r => r.status === 'gave_up' && r.last_rule === 'image fetch error'), JSON.stringify(q));
  assert.equal(await described(w), 7);
  for (const [p, v] of saved) w.cdn.set(p, v);              // the host answers again
  const notes = await run(w, 'photo_describe_retry_soft_failures.sql');
  say('retry:', JSON.stringify(notes));
  assert.ok(notes.includes('retry_soft_failures: 4 photo(s) back in the work list'));
  assert.ok(notes.includes('retry_soft_failures checks passed'));
  await w.runUntilQuiet(10);
  assert.equal(await described(w), 11);
  assert.deepEqual((await w.sql(`select status, last_rule from public.photo_ai_queue where photo_id = $1`, [own]))[0], { status: 'gave_up', last_rule: 'refused' });
  // the dry run changes nothing; the RUNBOOK lists the file
  const dry = fs.readFileSync(path.join(SQL_DIR, 'photo_describe_retry_soft_failures.dryrun.sql'), 'utf8');
  assert.match(dry, /\nrollback;\n$/);
  const runbook = fs.readFileSync(path.join(BUILD_DIR, 'RUNBOOK.md'), 'utf8');
  assert.match(runbook, /photo_describe_retry_soft_failures\.sql/);
});

// ------------------------------------------------------------------------------------------------ N never sent

test('N1. photo_ai_batch_open commits but its reply is lost, nothing POSTed: after the short look its photos come back at once (no 26-hour hold), no try used, nothing paid twice', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  let lose = true;
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (lose && /\/rest\/v1\/rpc\/photo_ai_batch_open$/.test(u.pathname)) {
      lose = false;
      await w.fetch(url, init);                             // the row is written and committed ...
      return new Response(JSON.stringify({ message: 'upstream request timeout' }), { status: 504, headers: { 'content-type': 'application/json' } });
    }
    return w.fetch(url, init);
  };
  const t1 = await w.tick({ fetch: f });
  say('pass:', JSON.stringify(t1));
  assert.ok(t1.error, 'the pass ends on the lost reply');
  assert.equal(w.anthropic.posts.length, 0, 'nothing POSTed');
  const row = (await w.sql(`select id, status, not_posted from public.photo_ai_batches where kind = 'run'`))[0];
  assert.deepEqual([row.status, row.not_posted], ['pending', true]);
  // within the first two minutes the row waits (its batch could not exist yet; nothing is looked for)
  const t2 = await w.tick({ fetch: f });
  assert.equal(t2.run && t2.run.idle, true);
  assert.equal((await w.sql(`select status from public.photo_ai_batches where id = $1`, [row.id]))[0].status, 'pending');
  // two minutes on: the list is read, no batch carries its marker, it was never posted: its photos go back at once
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '3 minutes' where id = $1`, [row.id]);
  const t3 = await w.tick({ fetch: f });
  say('after the look:', JSON.stringify(t3.collected), JSON.stringify(t3.run));
  assert.ok((t3.collected || []).some(c => c.ledger_id === row.id && c.never_sent && c.released === 6), JSON.stringify(t3.collected));
  const r = (await w.sql(`select status, note, cost_usd from public.photo_ai_batches where id = $1`, [row.id]))[0];
  assert.equal(r.status, 'failed');
  assert.match(r.note, /^never sent: /);
  assert.equal(Number((await w.state()).watching), 0, 'not on the 26-hour watch');
  assert.equal(t3.run.submitted, 6, 'sent in the same pass');
  await w.runUntilQuiet(5);
  assert.equal(await described(w), 6);
  assert.equal(await triesUsed(w), 0);
  for (const [k, c] of w.anthropic.sentPerPhoto) assert.equal(c, 1, k + ' sent ' + c + ' times');
});

test('N1b. a POST made after the row was marked as being sent stays on the long path (a lost reply is adopted by its marker)', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.postMode = ['network'];                  // the batch is made, the reply never arrives
  await w.tick();
  const row = (await w.sql(`select id, status, not_posted from public.photo_ai_batches where kind = 'run'`))[0];
  assert.deepEqual([row.status, row.not_posted], ['pending', false]);
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '3 minutes' where id = $1`, [row.id]);
  const t = await w.tick();
  assert.ok((t.collected || []).some(c => c.ledger_id === row.id && c.adopted), JSON.stringify(t.collected));
  await w.runUntilQuiet(5);
  assert.equal(await described(w), 6);
  for (const [k, c] of w.anthropic.sentPerPhoto) assert.equal(c, 1, k + ' sent ' + c + ' times');
});

// ------------------------------------------------------------------------------------------------ F the test call's time

test('F1. probe_ok false: slow images (14 s each) no longer eat the time kept for the test call: it is made in the same pass', async () => {
  // the window: 35 s of fetching when the request is proved, but never into the POST's time and (probe_ok false) the
  // test call's: deadline - 12 s - 8 s - 2 s
  assert.equal(E.fetchUntilFor({ probe_ok: true }, 0, 50000), 35000);
  assert.equal(E.fetchUntilFor({ probe_ok: false }, 0, 50000), 28000);
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 30, probe_ok: false });
  let clock = Date.parse('2026-12-06T07:00:00Z');
  const t0 = clock;
  const realTimeout = AbortSignal.timeout;
  let lastTmo = null, fetches = 0, cut = 0, lastEnd = 0;
  AbortSignal.timeout = ms => { lastTmo = ms; return realTimeout.call(AbortSignal, ms); };
  const slow = async (url, init) => {
    const u = new URL(String(url));
    if (u.host !== 'static.companycam.com' && !u.pathname.startsWith('/storage/v1/object/')) return w.fetch(url, init);
    const tmo = lastTmo || 15000, start = clock;
    fetches++;
    await new Promise(r => setImmediate(r));
    const dur = Math.min(14000, tmo);
    clock = Math.max(clock, start + dur);
    lastEnd = Math.max(lastEnd, start + dur);
    if (dur < 14000) { cut++; throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); }
    return w.fetch(url, init);
  };
  let t;
  try { t = await w.tick({ fetch: slow, now: () => clock }); } finally { AbortSignal.timeout = realTimeout; }
  say('pass:', JSON.stringify(t.run), '| fetches', fetches, '| cut off', cut, '| last image done at', (lastEnd - t0) / 1000, 's');
  assert.equal(t.run.probe, 'ok');
  assert.ok(t.run.submitted > 0, 'the batch went in the same pass');
  assert.equal(w.anthropic.probes, 1);
  assert.ok(lastEnd - t0 <= 50000 - 12000 - 8000, 'no image fetch ran into the time kept for the test call');
  assert.equal(await triesUsed(w), 0, 'the photos not reached wait with no try used');
});

// ------------------------------------------------------------------------------------------------ C counts and indexes

test('C1. photo_ai_state: described and given up counted at most hourly (fresh: now), the waiting count read through the partial index; companycam_photos_ai_todo has the claim\'s order and an old one is re-made', async () => {
  const db = await D.makeDb();
  await D.seed(db, { cc: 40, pp: 3, gemini: 0 });
  const setup = D.sqlFile('photo_describe_setup.sql');
  await D.execNotices(db, setup);
  const idx = (await db.query(`select indexdef from pg_indexes where indexname = 'companycam_photos_ai_todo'`)).rows[0].indexdef;
  assert.match(idx, /\(captured_at DESC NULLS LAST\) WHERE \(ai_model IS NULL\)$/);
  // 6,000 described rows, a few not: the counts a pass shows must not read them all every 5 minutes
  const good = /v_good jsonb := '([^']+)'::jsonb/.exec(setup)[1];
  const model = (await db.query(`select (public.photo_ai_models())[1] as m`)).rows[0].m;
  await db.query(`insert into public.companycam_photos (id, captured_at, project_id, preview_url, synced_at, ai_choices, ai_model, ai_description)
                  select (800000000 + g)::text, now() - make_interval(hours => g), 'p' || (g % 50),
                         'https://static.companycam.com/lambda/projects/x/' || g || '.jpg', now(), $1::jsonb, $2, public.photo_ai_sentence($1::jsonb)
                    from generate_series(1, 6000) g`, [good, model]);
  await db.exec('analyze');
  // rows read by full scans of companycam_photos during the call (the stand-in keeps these counters across its
  // transactions, so the call's own reads are the difference)
  const seqRows = async tx => (await tx.query(`select coalesce(sum(seq_tup_read), 0)::int as n from pg_stat_xact_user_tables
                                                where relname = 'companycam_photos'`)).rows[0].n;
  const stateRead = async p => db.transaction(async tx => {
    await tx.exec('set local role service_role');
    const before = await seqRows(tx);
    const r = (await tx.query(`select public.photo_ai_state($1::jsonb) as s`, [JSON.stringify(p)])).rows[0].s;
    return { s: r, seqRows: (await seqRows(tx)) - before };
  });
  const first = await stateRead({});
  const second = await stateRead({});
  say('rows read by full scans of companycam_photos: first look', first.seqRows, '| within the hour', second.seqRows);
  assert.equal(first.s.described_cc, 6000);
  assert.ok(second.seqRows < 600, 'a look within the hour reads ' + second.seqRows + ' rows of companycam_photos by full scans');
  assert.equal(second.s.counted_at, first.s.counted_at, 'within the hour: the stored counts');
  assert.equal(Number(second.s.waiting_cc), 40, 'waiting is always counted now');
  // a photo described meanwhile: the stored count stays for the hour, fresh counts it now
  await db.query(`update public.companycam_photos set ai_choices = $1::jsonb, ai_model = $2, ai_description = public.photo_ai_sentence($1::jsonb)
                   where id = (select id from public.companycam_photos where ai_model is null order by id limit 1)`, [good, model]);
  assert.equal((await stateRead({})).s.described_cc, 6000);
  assert.equal((await stateRead({ fresh: true })).s.described_cc, 6001);
  // older than an hour: counted again by any look
  await db.query(`update public.companycam_photos set ai_choices = $1::jsonb, ai_model = $2, ai_description = public.photo_ai_sentence($1::jsonb)
                   where id = (select id from public.companycam_photos where ai_model is null order by id limit 1)`, [good, model]);
  await db.query(`update public.photo_ai_state set counts_at = now() - interval '61 minutes' where id = 1`);
  assert.equal((await stateRead({})).s.described_cc, 6002);
  // status.sql (a read-only transaction) asks for fresh counts and stores nothing
  const ro = await D.execNotices(db, D.sqlFile('photo_describe_status.sql'));
  assert.ok(Array.isArray(ro));
  assert.match(D.sqlFile('photo_describe_status.sql'), /photo_ai_state\('\{"fresh": true\}'::jsonb\)/);
  // the claim's CompanyCam order is the index's: the rows come out of companycam_photos_ai_todo in the claim's order
  // (captured_at desc nulls last), so no sort over the whole work list is needed. (The stand-in is small, so the
  // planner is held to the plans that keep an order: no full scan, no sort, no hash or merge join.)
  const NO_SORT = `set enable_seqscan = off; set enable_sort = off; set enable_bitmapscan = off; set enable_hashjoin = off;
                   set enable_mergejoin = off; set enable_material = off`;
  const RESET = `reset enable_seqscan; reset enable_sort; reset enable_bitmapscan; reset enable_hashjoin; reset enable_mergejoin;
                 reset enable_material`;
  const explain = async q => { await db.exec(NO_SORT); try { return (await db.query('explain ' + q)).rows.map(r => r['QUERY PLAN']).join(NL); } finally { await db.exec(RESET); } };
  const bare = `select id from public.companycam_photos where ai_model is null order by captured_at desc nulls last limit 10`;
  const claimQ = `select w.* from public.photo_ai_work_cc w where not w.marked order by w.order_at desc nulls last limit 10`;
  const short = p => p.split(NL).map(x => x.trim()).filter(x => /Scan|Sort|Limit|Loop/.test(x)).map(x => x.slice(0, 60)).join(' | ');
  for (const [label, q] of [['the order', bare], ['the claim', claimQ]]) {
    const plan = await explain(q);
    say(label + ':', short(plan));
    assert.match(plan, /Index Scan using companycam_photos_ai_todo/, label);
    assert.doesNotMatch(plan, /Sort/, label);
  }
  // an index of the old order (captured_at desc: nulls first) cannot give it: a sort
  await db.exec(`drop index public.companycam_photos_ai_todo;
                 create index companycam_photos_ai_todo on public.companycam_photos (captured_at desc) where ai_model is null;`);
  const oldPlan = await explain(bare);
  say('the old index:', short(oldPlan));
  assert.match(oldPlan, /Sort/);
  // and the setup re-makes it in the claim's order
  await D.execNotices(db, setup);
  const idx2 = (await db.query(`select indexdef from pg_indexes where indexname = 'companycam_photos_ai_todo'`)).rows[0].indexdef;
  assert.match(idx2, /\(captured_at DESC NULLS LAST\) WHERE \(ai_model IS NULL\)$/);
  assert.doesNotMatch(await explain(bare), /Sort/);
});

// ------------------------------------------------------------------------------------------------ D what the files say

test('D1. the setup dry run prints only ", skipping" NOTICEs besides its two lines (first apply and re-run), as RUNBOOK step 5 says', async () => {
  const root = fs.readFileSync(path.join(WT_DIR, 'photo_describe.dryrun.sql'), 'utf8');
  const runDry = async db => {
    const notes = [];
    let err = null;
    try { await db.exec(root, { onNotice: m => notes.push(m.message) }); } catch (e) { err = e.message; await db.exec('rollback'); }
    return { notes, err };
  };
  const runbook = fs.readFileSync(path.join(BUILD_DIR, 'RUNBOOK.md'), 'utf8');
  const step5 = runbook.slice(runbook.indexOf('5. **[PC]**'), runbook.indexOf('6. **[Theo]**'));
  for (const label of ['first apply', 're-run']) {
    const db = await D.makeDb();
    await D.seed(db, { cc: 6, pp: 3, gemini: 1 });
    if (label === 're-run') await D.execNotices(db, D.sqlFile('photo_describe_setup.sql'));
    const { notes, err } = await runDry(db);
    assert.match(String(err), /^photo_describe DRY RUN: every statement above ran and every check passed/);
    const skipping = notes.filter(m => /, skipping$/.test(m));
    const other = notes.filter(m => !/, skipping$/.test(m));
    say(label + ':', skipping.length, '", skipping" NOTICEs; the others:', JSON.stringify(other.map(m => m.slice(0, 40))));
    assert.equal(other.length, 2);
    assert.match(other[0], /^self-test passed \(/);
    assert.equal(other[1], 'photo_describe checks passed');
    // each kind of ", skipping" line it prints is named in step 5
    for (const m of skipping) {
      const kind = /^(constraint|column|relation|trigger|function)\b/.exec(m);
      assert.ok(kind, 'an unexpected NOTICE: ' + m);
      assert.ok(step5.includes('`' + kind[1] + ' '), 'RUNBOOK step 5 does not name the "' + kind[1] + ' ..., skipping" lines');
    }
  }
  assert.match(step5, /, skipping/);
});

test('D2. undo_descriptions refused because a photo row changed during it (an ordinary app edit) says so, keeps nothing, and goes through when run again', async () => {
  const w = await world({ seed: { cc: 6, pp: 2, gemini: 1 } });
  await startIn(w, 'run', { batch_n: 8, probe_ok: true });
  await w.runUntilQuiet(10);
  await run(w, 'photo_describe_pause.sql');
  const before = await described(w);
  assert.equal(before, 8);
  // the stand-in for an app edit landing while the file runs: a row's other column changes in the same moment
  await w.db.exec(`create function public.t13_app_edit() returns trigger language plpgsql as $f$
                 begin if old.ai_model is not null and new.ai_model is null then new.synced_at := now() + interval '1 minute'; end if; return new; end $f$;
               create trigger t13_app_edit before update on public.companycam_photos for each row execute function public.t13_app_edit();`);
  let refused = null;
  try { await run(w, 'photo_describe_undo_descriptions.sql'); } catch (e) { refused = e.message; await w.db.exec('rollback'); }
  say('refused:', String(refused).slice(0, 220));
  assert.match(String(refused), /^[0-9]+ companycam_photos rows changed outside the description columns while this ran: most likely an ordinary edit by the app or the CompanyCam mirror during the undo, not the undo itself\. Nothing was changed \(the whole undo was rolled back\): run this file again in a quiet minute/);
  assert.equal(await described(w), 8, 'nothing was changed');
  assert.equal((await w.state()).reason !== null && /^undone/.test((await w.state()).reason), false);
  // the app is quiet again: the same file goes through
  await w.db.exec(`drop trigger t13_app_edit on public.companycam_photos; drop function public.t13_app_edit()`);
  const notes = await run(w, 'photo_describe_undo_descriptions.sql');
  assert.ok(notes.includes('undo_descriptions checks passed'));
  assert.equal(await described(w), 0);
});
