// round14.test.mjs - the round-14 review fixes (the tenth review), against the stand-in world (PGlite + the real setup
// SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   K1  the setup's exclusive lock reads no CompanyCam row on a first apply (and on an unchanged re-run): the Gemini
//       copy is made before the lock, the two _ai_todo indexes are built after COMMIT (11a, NOWAIT, SHARE lock), 2b
//       reads only where described rows can be late, the self-test's claim reads only what it takes, and "no row added
//       or removed" is read from the transaction's own counters; one read of each table (section 10) is left
//   K2  a row with no model whose text the rules refuse, written after 2b-pre's read, stops the setup BEFORE its COMMIT
//       (section 10's read), never after it in section 11
//   K3  the claim's marked photo, found from the queue, is the one photo_ai_work's marked list gives
//   K4  CREATE INDEX CONCURRENTLY cannot run in a file of many statements (why 11a is a plain build with NOWAIT)
//   U1  undo_descriptions compares only the rows it writes, as it writes them: an app edit of a row it does not write
//       no longer makes it refuse (it read every row again while the rows it took back were locked); an edit of one
//       it writes still does; the header and RUNBOOK step 17 say how long app writes wait and what to stop first
//   S1  several batches whose files come down short at once never pause the job before any could settle: each settles
//       on its third identical read
//   S2  a batch set aside whose own file lacks a line settles the same way (collected, its answers stored), never
//       deleted unread and paid for twice
//   P1  a pending row (its POST reply lost, the batch made) whose only candidate has ended but cannot be read is adopted
//       by size and time after 26 hours, then set aside and deleted at Anthropic, its reserved amount booked; a row that
//       waited on an ended batch and is given up books its reserved amount, never $0
//   X1  a 404 to its delete from ANOTHER key is no proof the batch is gone: the row stays to delete, the job pauses;
//       with the right key back it is deleted at Anthropic; abandon_unseen gives such a delete up by hand
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';
import { WT, WT_DIR, BUILD_DIR } from './lib/paths.mjs';

const E = await import(WT + '/api/_describe.js');
const say = (...a) => console.log('   ', ...a);
const run = (w, f) => D.execNotices(w.db, D.sqlFile(f));
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const NL = String.fromCharCode(10);
const MODEL = 'claude-haiku-5-5';
const described = w => n(w, `select ((select count(*) from public.companycam_photos where ai_model is not null)
                                   + (select count(*) from public.project_photos where ai_model is not null))::int n`);
const err = (s, t, m) => new Response(JSON.stringify({ type: 'error', error: { type: t, message: m } }),
                                      { status: s, headers: { 'content-type': 'application/json' } });
function insertAt(sql, needle, text) {
  const i = sql.indexOf(needle);
  assert.ok(i > 0, 'marker ' + needle);
  return sql.slice(0, i) + text + sql.slice(i);
}
// the rows of companycam_photos this transaction has read so far (sequential and through an index)
const READS = `(select json_build_object('seq', seq_tup_read, 'idx', coalesce(idx_tup_fetch, 0))
                  from pg_stat_xact_user_tables where relid = 'public.companycam_photos'::regclass)`;
const mark = tag => `do $m14$ begin raise notice '${tag} %', ${READS}; end $m14$;` + NL;
const parseTagged = (notes, tag) => {
  const x = notes.find(m => m.startsWith(tag + ' '));
  assert.ok(x, 'notice ' + tag);
  return JSON.parse(x.slice(tag.length + 1));
};
// What Anthropic bills: every succeeded result of every batch it made, whether or not its results were downloaded.
function billing(w, trim) {
  const bill = { usd: 0, perPhoto: new Map() };
  const orig = w.anthropic.makeBatch.bind(w.anthropic);
  w.anthropic.makeBatch = body => {
    const b = orig(body);
    b.results = b.requests.map(c => ({ custom_id: c, result: F.ok() }));
    for (const x of b.results) {
      bill.usd += E.usageCost(MODEL, x.result.message.usage, true);
      const k = w.anthropic.photoKey(x.custom_id).key;
      bill.perPhoto.set(k, (bill.perPhoto.get(k) || 0) + 1);
    }
    if (trim) b.results = trim(b) || b.results;
    return b;
  };
  return bill;
}

// ------------------------------------------------------------------------------------------- K the setup's lock

test('K1. the exclusive lock reads no CompanyCam row on a first apply or an unchanged re-run (one read of each table, section 10, is left); the Gemini copy is made before it; both _ai_todo indexes are built after COMMIT (11a)', async () => {
  const setup = D.sqlFile('photo_describe_setup.sql');
  const main = setup.slice(0, setup.indexOf(NL + 'commit;' + NL));
  // the reads that were under the lock are gone from it
  assert.ok(!/create index if not exists (companycam|project)_photos_ai_todo/.test(main), 'no _ai_todo build before the first COMMIT');
  assert.ok(main.indexOf('insert into public.photo_ai_gemini_backup') < main.indexOf('-- 0. the lock'), 'the Gemini copy comes before the lock');
  assert.equal(main.split('insert into public.photo_ai_gemini_backup').length - 1, 2, 'only the two copies before the lock');
  const tail = setup.slice(setup.indexOf(NL + 'commit;' + NL));
  assert.ok(tail.indexOf('_ai_todo indexes') > 0 && tail.indexOf('_ai_todo indexes') < tail.indexOf('validate constraint'),
            '11a (the indexes) before 11 (VALIDATE), each its own transaction');
  assert.match(tail, /lock table public\.companycam_photos, public\.project_photos in share mode nowait/);
  const L0 = '-- 1. description columns', L10 = '-- 10. checks';
  for (const label of ['first apply', 'unchanged re-run']) {
    const db = label === 'first apply' ? await D.makeDb() : null;
    const w = db ? { db } : await world({ seed: { cc: 30, pp: 6, gemini: 3 } });
    if (db) await D.seed(db, { cc: 30, pp: 6, gemini: 3 });
    // the newest waiting Perch photo is an old-style row holding a CompanyCam CDN link: the claim's lookup of its
    // CompanyCam photo by that link read all of companycam_photos (it did, under the lock, on the PG stand-in); round
    // 15: the self-test claims with sources again, and that lookup is one read of photo_ai_ppcc by primary key
    await w.db.query(`update public.project_photos set created_at = now() where data like 'https://static.companycam.com/%'`);
    let text = insertAt(setup, L0, mark('K1 after the lock'));
    text = insertAt(text, L10, mark('K1 before the checks'));
    text = insertAt(text, NL + 'commit;' + NL, NL + mark('K1 at commit').trimEnd());
    const notes = await D.execNotices(w.db, text);
    const a = parseTagged(notes, 'K1 after the lock'), b = parseTagged(notes, 'K1 before the checks'), c = parseTagged(notes, 'K1 at commit');
    say(label + ': CompanyCam rows read under the lock before the checks', JSON.stringify({ seq: b.seq - a.seq, idx: b.idx - a.idx }),
        '| by the checks', JSON.stringify({ seq: c.seq - b.seq, idx: c.idx - b.idx }));
    assert.equal(b.seq - a.seq, 0, label + ': a full read of companycam_photos under the lock before section 10');
    assert.equal(b.idx - a.idx, 0, label + ': CompanyCam rows read through an index under the lock before section 10');
    const ccRows = (await w.db.query(`select count(*)::int n from public.companycam_photos`)).rows[0].n;
    assert.equal(c.seq - b.seq, ccRows, label + ': section 10 reads each CompanyCam row once');
    assert.ok(notes.includes('self-test passed (claim, open with the ledger id in each custom_id, sent, one collector, a model it does not price refused, one write of the description columns only, the sentence as built, a bad choice refused, idempotent collect)'));
    assert.ok(notes.includes('photo_describe checks passed'));
    assert.ok(notes.some(m => /^photo_describe _ai_todo indexes (built|already there)$/.test(m)), '11a ran');
    const idx = (await w.db.query(`select indexname, indexdef from pg_indexes where indexname like '%_ai_todo' order by 1`)).rows;
    assert.deepEqual(idx.map(r => r.indexname), ['companycam_photos_ai_todo', 'project_photos_ai_todo']);
    assert.match(idx[0].indexdef, /\(captured_at DESC NULLS LAST\) WHERE \(ai_model IS NULL\)/);
    assert.equal((await w.db.query(`select count(*)::int n from public.photo_ai_gemini_backup`)).rows[0].n, 3);
  }
});

test('K2. a row with no model whose text the rules refuse, written after 2b-pre read the table, stops the setup before its COMMIT (section 10), not in section 11 after it', async () => {
  const db = await D.makeDb();
  await D.seed(db, { cc: 8, pp: 3, gemini: 2 });
  const before = await D.fingerprints(db);
  // the stand-in for a write landing between 2b-pre's read and the lock: a July caption edited to hold a digit
  const setup = insertAt(D.sqlFile('photo_describe_setup.sql'), '-- 0. the lock:',
    `update public.companycam_photos set ai_description = 'a roof seen from 9 feet' where id = '700000001';` + NL);
  let e = null;
  try { await D.execNotices(db, setup); } catch (x) { e = x; await db.exec('rollback'); }
  say('refused:', e && e.message);
  assert.match(String(e && e.message), /^photo_describe: 1 photo row\(s\) with no model hold choices, or a description the text rules refuse; nothing was changed$/);
  assert.equal((await db.query(`select count(*)::int n from pg_class where relname like 'photo_ai%'`)).rows[0].n, 0, 'nothing committed');
  assert.equal(await D.fingerprints(db), before);
});

test('K3. the claim finds its one marked photo from the queue: the same photo photo_ai_work marks, never by reading every waiting photo', async () => {
  const w = await world({ seed: { cc: 12, pp: 3, gemini: 0 } });
  const old = `select w.source, w.photo_id from public.photo_ai_work w where w.marked
                order by w.attempts, w.order_at desc nulls last, w.source, w.photo_id limit 1`;
  const peek = async () => {
    const r = await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 4, peek: true });
    return r.items.filter(i => i.r !== undefined || true).map(i => i.source + ' ' + i.id);
  };
  const cases = [
    [],
    [['cc', '700000004', 'request error', 0], ['cc', '700000009', 'refused', 1], ['pp', w.ids.pp[1], 'image unreadable', 0]],
    [['cc', '700000004', 'request error', 1], ['cc', '700000009', 'refused', 1], ['pp', w.ids.pp[1], 'image unreadable', 1]],
    [['cc', '700000011', 'retrying', 0], ['cc', '700000002', 'refused', 0]]];
  for (const rows of cases) {
    await w.sql(`delete from public.photo_ai_queue`);
    for (const [s, id, rule, att] of rows) {
      await w.sql(`insert into public.photo_ai_queue (source, photo_id, status, attempts, soft_rule, updated_at)
                   values ($1, $2, 'waiting', $3, $4, now())`, [s, id, att, rule]);
    }
    const want = (await w.sql(old)).map(r => r.source + ' ' + r.photo_id);
    const got = await peek();
    say('marked', JSON.stringify(want), '| claim (last is the marked one)', JSON.stringify(got));
    if (want.length) assert.equal(got[got.length - 1], want[0]);
    else assert.equal(got.length, 4);
  }
});

test('K4. CREATE INDEX CONCURRENTLY cannot run in a query of many statements, even after a COMMIT (why section 11a is a plain build under a SHARE lock taken with NOWAIT)', async () => {
  const db = await D.makeDb();
  await D.seed(db, { cc: 3, pp: 1, gemini: 0 });
  await assert.rejects(db.exec(`begin; select 1; commit; create index concurrently k14 on public.companycam_photos (synced_at);`),
                       /CREATE INDEX CONCURRENTLY cannot run inside a transaction block/);
});

// ------------------------------------------------------------------------------------------- U undo_descriptions

test('U1. undo_descriptions compares only the rows it writes, as it writes them: an app edit of another row during it no longer makes it refuse; an edit of a row it writes still does; the header and RUNBOOK step 17 say how long app writes wait', async () => {
  const w = await world({ seed: { cc: 6, pp: 2, gemini: 1 } });
  await startIn(w, 'run', { batch_n: 8, probe_ok: true });
  await w.runUntilQuiet(10);
  await run(w, 'photo_describe_pause.sql');
  assert.equal(await described(w), 8);
  // a photo the mirror brought in after the run (not described): the undo does not write it
  await w.sql(`insert into public.companycam_photos (id, captured_at, project_id, synced_at) values ('799999999', now() - interval '400 days', 'p14', now())`);
  // an app edit of a row the undo does not write, landing while it runs (fired by the undo's own UPDATE)
  await w.db.exec(`create function public.t14_other_edit() returns trigger language plpgsql as $f$
                     begin update public.companycam_photos set synced_at = now() + interval '1 minute' where id = '799999999'; return null; end $f$;
                   create trigger t14_other_edit after update on public.companycam_photos for each statement
                     when (pg_trigger_depth() = 0) execute function public.t14_other_edit();`);
  const notes = await run(w, 'photo_describe_undo_descriptions.sql');
  assert.ok(notes.includes('undo_descriptions checks passed'), 'an edit of a row it did not write is not its concern');
  assert.equal(await described(w), 0);
  await w.db.exec(`drop trigger t14_other_edit on public.companycam_photos; drop function public.t14_other_edit()`);
  // the comparison is made as each row is written, never by reading every row again after the UPDATEs
  const body = fs.readFileSync(path.join(BUILD_DIR, 'sql', 'src', 'undo_descriptions.body.sql'), 'utf8');
  const chk = body.slice(body.indexOf('do $chk$'));
  assert.ok(!/md5\(/.test(chk), 'no hash of the photo rows after the UPDATEs');
  assert.equal(body.split('returning').length - 1, 3, 'each of the three UPDATEs compares the rows it writes');
  assert.match(body, /WRITES WAIT \(round 1[45]\)/);   // round 15: Perch written last
  const rb = fs.readFileSync(path.join(BUILD_DIR, 'RUNBOOK.md'), 'utf8');
  const s17 = rb.slice(rb.indexOf('17. **[PC]**'), rb.indexOf('18. **'));
  assert.match(s17, /app writes .*wait/i);
  assert.match(s17, /CompanyCam copy job/);
  assert.match(s17, /mirror/);
  assert.match(s17, /Perch/);
});

// ------------------------------------------------------------------------------------------- S short results files

test('S1. several batches whose files come down short at once never pause the job before any could settle: each settles on its third identical read, its missing request booked at its reserved worst case', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { autoEnd: false } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const orig = w.anthropic.jsonl.bind(w.anthropic);
  w.anthropic.jsonl = b => orig(b).split(NL).filter(Boolean).slice(1).join(NL) + NL;   // each file lacks its first line
  const endAll = () => { for (const b of w.anthropic.batches.values()) b.processing_status = 'ended'; };
  // the 10-minute collect lease of each batch read meanwhile runs out before the next pass
  const leasesOut = () => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
  await w.tick(); await w.tick();
  endAll();
  const seen = [];
  for (let i = 3; i <= 9; i++) {
    const o = await w.tick();
    const S = await w.state();
    seen.push([i, S.mode, (o.collected || []).map(c => c.ledger_id + ':' + (c.download_failed ? 'short' : c.missing_settled ? 'settled' : c.kind || Object.keys(c).join('/'))).join(' ')]);
    assert.equal(S.mode, 'run', 'pass ' + i + ' paused: ' + S.reason);
    endAll();
    await leasesOut();
  }
  for (const s of seen) say(JSON.stringify(s));
  const rows = await w.sql(`select id, status, dl_fails, abandoned_at is not null as aside, (counts->>'missing_settled')::int ms, cost_usd, reserved_usd, n
                              from public.photo_ai_batches where kind = 'run' order by id`);
  const settled = rows.filter(r => r.ms === 1);
  assert.ok(settled.length >= 3, 'at least the first three batches settled: ' + JSON.stringify(rows));
  for (const r of settled) {
    assert.equal(r.status, 'collected');
    assert.equal(r.aside, false, 'settled, not set aside');
    assert.equal(r.dl_fails, 3, 'settled on its third identical read (the batch keeps its own count)');
    assert.ok(r.cost_usd !== null, 'booked');
  }
  // none of those short reads was counted toward the job's pause
  const S = await w.state();
  assert.equal(Number(S.dl_fails_in_row), 0);
});

test('S2. a batch set aside whose own file lacks a line settles at its third identical hourly read: its answers are stored and only the missing photo is sent again (it was never paid for twice otherwise)', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const bill = billing(w, b => (b.id === 'msgbatch_000001' ? b.results.slice(1) : null));   // Anthropic's own file lacks a line
  let fail = 3;   // the first three results downloads answer 500: set aside
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname) && fail > 0) { fail--; return err(500, 'api_error', 'Internal server error'); }
    return w.fetch(url, init);
  };
  const age = mins => w.sql(`update public.photo_ai_batches set lease_until = lease_until - make_interval(mins => $1),
                               abandoned_at = abandoned_at - make_interval(mins => $1), created_at = created_at - make_interval(mins => $1)`, [mins])
    .then(() => w.sql(`update public.photo_ai_queue set lease_until = lease_until - make_interval(mins => $1), not_before = not_before - make_interval(mins => $1)`, [mins]));
  await w.tick({ fetch: f });
  for (let i = 0; i < 3; i++) { await w.tick({ fetch: f }); await age(11); }
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_batches where abandoned_at is not null`), 1, 'set aside');
  const log = [];
  for (let h = 1; h <= 5; h++) {
    await age(61);
    const o = await w.tick({ fetch: f });
    log.push(JSON.stringify(o.collected));
  }
  for (const l of log) say(l);
  const row = (await w.sql(`select status, deleted_at is not null deleted, (counts->>'missing_settled')::int ms, (counts->>'written')::int written
                              from public.photo_ai_batches where batch_id = 'msgbatch_000001'`))[0];
  say('set-aside batch:', JSON.stringify(row));
  assert.equal(row.status, 'collected');
  assert.equal(row.ms, 1);
  assert.equal(row.written, 5, 'its five answers that came down are stored');
  assert.ok(log.some(l => l.includes('set_aside_settled')), 'settled in the set-aside path');
  await w.runUntilQuiet(10);
  assert.equal(await described(w), 6);
  const twice = [...bill.perPhoto.values()].filter(v => v > 1).length;
  say('photos billed twice:', twice, 'of', bill.perPhoto.size);
  assert.ok(twice <= 1, 'only the photo whose line Anthropic lost is sent again');
});

// ------------------------------------------------------------------------------------------- P a pending row's batch

test('P1. a pending row (POST reply lost, batch made) whose only candidate ended and cannot be read is adopted by size and time after 26 hours, then set aside and deleted at Anthropic, its reserved amount booked; never waits for ever', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 }, anthropic: { postMode: ['network'] } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  billing(w);
  const fetch500 = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) return err(500, 'api_error', 'Internal server error');
    return w.fetch(url, init);
  };
  async function advance(mins) {
    const iv = `interval '${mins} minutes'`;
    await w.sql(`update public.photo_ai_batches set created_at = created_at - ${iv}, submitted_at = submitted_at - ${iv},
      lease_until = lease_until - ${iv}, collected_at = collected_at - ${iv}, abandoned_at = abandoned_at - ${iv}`);
    await w.sql(`update public.photo_ai_queue set lease_until = lease_until - ${iv}, not_before = not_before - ${iv}`);
    await w.sql(`update public.photo_ai_state set updated_at = updated_at - ${iv}, post_hold_until = post_hold_until - ${iv},
      tick_until = tick_until - ${iv}, dl_run_at = array(select x - ${mins * 60} from unnest(dl_run_at) with ordinality as u(x, o) order by o) where id = 1`);
    for (const b of w.anthropic.batches.values()) b.created_at = new Date(Date.parse(b.created_at) - mins * 60000).toISOString();
  }
  await w.tick();
  const row = async () => (await w.sql(`select status, batch_id, note, cost_usd, reserved_usd, abandoned_at is not null aside,
                                               deleted_at is not null deleted from public.photo_ai_batches where id = 2`))[0];
  assert.equal((await row()).status, 'pending');
  const steps = [['+31 min', 31], ['+2 h', 90], ['+26 h', 24 * 60], ['+27 h', 60]];
  for (const [label, mins] of steps) {
    await advance(mins);
    const o = await w.tick({ fetch: fetch500 });
    say(label, JSON.stringify(o.collected), JSON.stringify(await row()));
  }
  let r = await row();
  assert.equal(r.batch_id, 'msgbatch_000001', 'adopted by size and time');
  assert.match(String(r.note), /^adopted by size and time/);
  // its results never come down: read again, set aside, then deleted at Anthropic after 26 hours
  for (let i = 0; i < 4; i++) { await advance(11); await w.tick({ fetch: fetch500 }); }
  r = await row();
  assert.equal(r.aside, true, 'set aside: ' + JSON.stringify(r));
  for (let h = 0; h < 28 && !r.deleted; h++) { await advance(61); await w.tick({ fetch: fetch500 }); r = await row(); }
  say('at the end', JSON.stringify(r), '| deleted at Anthropic', JSON.stringify(w.anthropic.deleted));
  assert.equal(r.deleted, true);
  assert.ok(w.anthropic.deleted.includes('msgbatch_000001'), 'deleted at Anthropic, never left there');
  assert.equal(Number(r.cost_usd), Number(r.reserved_usd), 'its reserved amount booked, never $0');
  // round 20 (this assertion changed): its photos never come back on their own (round 18 let them back at once, and
  // they were sent and paid for again during the outage). The job pauses on them once its watch is over; no photo was
  // sent twice
  const S = await w.state();
  assert.equal(S.mode, 'paused', S.reason);
  assert.match(String(S.reason), /^held: 5 photos from batches that could not be downloaded are held/);
  assert.equal(Math.max(0, ...w.anthropic.sentPerPhoto.values()), 1, 'no photo sent twice');
});

test('P1b. a row that waited on an ended batch it could not read, then given up as lost, books its reserved amount; a lost row that never did books nothing; two ended candidates: given up booked', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  // ledger rows left pending (their POST got no reply)
  const open = async () => (await w.sql(`insert into public.photo_ai_batches (kind, status, n, model, reserved_usd)
                                          values ('run', 'pending', 1, $1, 0.004) returning id`, [MODEL]))[0].id;
  const a = await open(), b = await open();
  assert.equal((await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_waiting', { ledger_id: a, batch_ids: ['msgbatch_000077'] })).ok, true);
  for (const id of [a, b]) {
    const r = await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_abort', { ledger_id: id, note: 'lost: no batch at Anthropic carries this ledger id (list read)' });
    assert.equal(r.ok, true);
  }
  const rows = await w.sql(`select id, cost_usd, reserved_usd from public.photo_ai_batches where id in ($1, $2) order by id`, [a, b]);
  say(JSON.stringify(rows));
  assert.equal(Number(rows[0].cost_usd), 0.004, 'waited on an ended batch: booked');
  assert.equal(rows[1].cost_usd, null, 'never saw one: nothing booked');
  const c = await open();
  const r = await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_abort', { ledger_id: c, book: true, note: 'lost: 2 ended batch(es) of the same size' });
  assert.equal(r.booked, true);
  // a guess adopts a pending row only
  assert.equal((await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_sent', { ledger_id: a, batch_id: 'msgbatch_000078', adopt: true, guess: true })).ok, false);
});

// ------------------------------------------------------------------------------------------- X a delete another key cannot see

test('X1. a 404 to its delete from ANOTHER key is no proof it is gone: the row stays to delete and the job pauses; with the right key back it is deleted at Anthropic; abandon_unseen gives such a delete up by hand', async () => {
  for (const ending of ['key back', 'abandon_unseen']) {
    const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
    await startIn(w, 'run', { batch_n: 5, probe_ok: true });
    const OTHER = 'sk-ant-other-workspace-fake';
    let failDelete = true;
    const f = async (url, init) => {
      const u = new URL(String(url));
      if (u.origin === F.FAKE_BASE) {
        const h = new Headers((init && init.headers) || {});
        if (h.get('x-api-key') === OTHER && /\/v1\/messages\/batches\/[^/]+/.test(u.pathname)) return err(404, 'not_found_error', 'batch not found');
        if ((init && init.method) === 'DELETE' && failDelete) { failDelete = false; return err(500, 'api_error', 'Internal server error'); }
      }
      return w.fetch(url, init);
    };
    await w.tick({ fetch: f });
    await w.tick({ fetch: f });   // collected with key A; its delete fails (500)
    const keyB = { fetch: f, env: Object.assign({}, F.ENV, { ANTHROPIC_API_KEY: OTHER }) };
    const o = await w.tick(keyB);
    const row = async () => (await w.sql(`select status, deleted_at is not null deleted, delete_unseen_at is not null unseen, note
                                            from public.photo_ai_batches where batch_id = 'msgbatch_000001'`))[0];
    const S = await w.state();
    say(ending, '| key B:', JSON.stringify(o.collected), JSON.stringify(await row()), S.mode);
    assert.equal((await row()).deleted, false, 'not recorded as deleted');
    assert.equal((await row()).unseen, true);
    assert.equal(S.mode, 'paused');
    assert.match(S.reason, /^Anthropic cannot see a batch this job sent \(HTTP 404\)/);
    assert.equal(S.to_delete, 1, 'still on the to-delete list');
    assert.deepEqual(w.anthropic.deleted, []);
    if (ending === 'key back') {
      await run(w, 'photo_describe_resume.sql');
      await w.tick({ fetch: f });
      assert.equal((await row()).deleted, true);
      assert.ok(w.anthropic.deleted.includes('msgbatch_000001'), 'deleted at Anthropic for real');
    } else {
      const notes = await run(w, 'photo_describe_abandon_unseen.sql');
      assert.ok(notes.includes('abandon_unseen: 0 batch(es) closed as gone, 0 photo(s) back in the queue with no try used, 1 delete(s) given up'));
      assert.ok(notes.includes('abandon_unseen checks passed'));
      const r = await row();
      assert.equal(r.deleted, true);
      assert.match(r.note, /NOT deleted at Anthropic: its delete was given up by hand/);
      assert.equal((await w.state()).to_delete, 0);
    }
  }
});

test('X2. a 404 to its delete from the key that sent it (or a row from before key_tag) is still gone at once, no pause', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0, inline: 0, cdnPP: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  let failDelete = true;
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === F.FAKE_BASE && (init && init.method) === 'DELETE') {
      if (failDelete) { failDelete = false; return err(500, 'api_error', 'Internal server error'); }
      return err(404, 'not_found_error', 'batch not found');
    }
    return w.fetch(url, init);
  };
  await w.tick({ fetch: f });
  await w.tick({ fetch: f });
  await w.tick({ fetch: f });
  const r = (await w.sql(`select deleted_at is not null deleted, delete_unseen_at from public.photo_ai_batches where batch_id = 'msgbatch_000001'`))[0];
  assert.equal(r.deleted, true);
  assert.equal(r.delete_unseen_at, null);
  assert.equal((await w.state()).mode, 'run');
});
