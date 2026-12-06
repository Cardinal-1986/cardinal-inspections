// round12.test.mjs - the round-12 review fixes (the eighth review), against the stand-in world (PGlite + the real
// setup SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   K1  the setup's locks: section 0 takes, in one statement, every lock the rest of the file asks for on a table or
//       view that already exists (a first apply and a re-run), each with NOWAIT: nothing after it asks for a lock it
//       does not hold, so the file never waits in the lock queue once it holds the photo tables
//   K2  both photo tables are read in full BEFORE the lock (a first apply and an unchanged re-run), so the first, cold
//       read of a table is never made while the app waits
//   K3  a whole batch of photos described between the read before the lock and the lock is read and rebuilt before
//       the lock (2b-catch-up): fewer than 20 rows are left for under it
//   A1  an empty results download for an ended batch is a failed download: nothing booked, no try used, the batch kept
//       at Anthropic (and its reservation held), three in a row (across two batches) pause; round 13: each batch is set
//       aside at its own third failure (booked, its photos kept with it); collected in full once downloads work again
//   A2  a short results download (3 of 10 lines, no error): the same, then collected in full
//   A3  Anthropic's own file lacks a line: the same short file three times in a row settles the batch; the missing
//       request uses a try and is booked at its reserved worst case, never $0
//   B0  pure: refusalWave counts only fresh refusals; a marked photo refused again is final for it
//   B1  three photos the model always declines, in a run: at most one pause, then each is given up on its own
//   B2  the same in a pilot (a 40-photo backlog, a pilot of 12): at most one pause, and the run is reached
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';
import { WT } from './lib/paths.mjs';

const E = await import(WT + '/api/_describe.js');
const C = await import(WT + '/api/_describe_choices.js');
const say = (...a) => console.log('   ', ...a);
const run = (w, f) => D.execNotices(w.db, D.sqlFile(f));
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const skipWaits = w => w.sql(`update public.photo_ai_queue set not_before = now() - interval '1 second' where not_before > now()`);
// round 13: a batch set aside (abandoned_at, status failed) waits an hour between reads: its lease runs out too
const expireLeases = w => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second'
                                  where status = 'collecting' or (abandoned_at is not null and status = 'failed' and deleted_at is null)`);
const described = w => n(w, `select ((select count(*) from public.companycam_photos where ai_model is not null)
                                   + (select count(*) from public.project_photos where ai_model is not null))::int n`);
const triesUsed = w => n(w, `select coalesce(sum(attempts), 0)::int n from public.photo_ai_queue`);
const REFUSAL = F.ok(F.GOOD, { stop_reason: 'refusal' });
const MODEL = 'claude-haiku-5-5';
const NL = String.fromCharCode(10);

// What Anthropic bills: every succeeded result of every batch it made, at the batch price, whether or not its results
// were ever downloaded (results are fixed when the batch is made).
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
const money = async w => { const S = await w.state(); return { spent: Number(S.spent_usd), reserved: Number(S.reserved_usd) }; };

// ------------------------------------------------------------------------------------------------ K the setup's locks

// the locks this session holds now on tables and views (not the catalogs, not temp tables): notice "<tag> [...]"
const locksNow = tag => `raise notice '${tag} %', (select coalesce(json_agg(json_build_object(
    'rel', c.relnamespace::regnamespace::text || '.' || c.relname, 'kind', c.relkind::text, 'mode', l.mode)), '[]'::json)
  from pg_locks l join pg_class c on c.oid = l.relation
 where l.pid = pg_backend_pid() and l.locktype = 'relation' and l.granted and c.relpersistence <> 't'
   and c.relnamespace not in ('pg_catalog'::regnamespace, 'pg_toast'::regnamespace, 'information_schema'::regnamespace));`;
const doBlock = body => `do $k12$ begin ${body} end $k12$;` + NL;
const AFTER_SECTION_0 = '-- 1. description columns';
const SELFTEST_ROLLBACK = `    raise exception using message = 'photo_describe self-test rollback'`;
function instrumented(sql, { start = '', at0 = '', mid = '', end = '' } = {}) {
  const b = sql.indexOf(NL + 'begin;' + NL) + ('begin;' + NL).length + 1;
  const i = sql.indexOf(AFTER_SECTION_0);
  const j = sql.indexOf(SELFTEST_ROLLBACK);
  const k = sql.lastIndexOf(NL + 'rollback;' + NL);
  assert.ok(b > 0 && i > b && j > i && k > j, 'markers found');
  return sql.slice(0, b) + start + sql.slice(b, i) + at0 + sql.slice(i, j) + mid + sql.slice(j, k + 1) + end + sql.slice(k + 1);
}
const parseTagged = (notes, tag) => {
  const x = notes.find(m => m.startsWith(tag + ' '));
  assert.ok(x, 'notice ' + tag);
  return JSON.parse(x.slice(tag.length + 1));
};
const existing = async db => new Set((await db.query(`select c.relnamespace::regnamespace::text || '.' || c.relname as rel
    from pg_class c where c.relnamespace in ('public'::regnamespace, 'storage'::regnamespace) and c.relkind in ('r', 'v', 'm', 'p')`)).rows.map(r => r.rel));

// every lock asked for after section 0 on a table or view that existed before the run: already held at section 0,
// in the same mode or ACCESS EXCLUSIVE
function uncovered(at0, later, before) {
  const held = new Set(at0.map(l => l.rel + ' ' + l.mode));
  const out = new Set();
  for (const l of later) {
    if (!before.has(l.rel) || !['r', 'v', 'm', 'p'].includes(l.kind)) continue;
    if (!held.has(l.rel + ' AccessExclusiveLock') && !held.has(l.rel + ' ' + l.mode)) out.add(l.rel + ' ' + l.mode);
  }
  return [...out].sort();
}

test('K1. section 0 takes, in one statement and with NOWAIT, every lock the rest of the setup asks for on a table or view that exists (a first apply and a re-run): nothing after it can wait in the lock queue', async () => {
  const dry = D.sqlFile('photo_describe_setup.dryrun.sql');
  const opts = { at0: doBlock(locksNow('K1AT0')), mid: '    ' + locksNow('K1MID') + NL, end: doBlock(locksNow('K1END')) };
  for (const label of ['first apply', 're-run']) {
    const db = await D.makeDb();
    await D.seed(db, { cc: 6, pp: 3, gemini: 1, inline: 0, cdnPP: 0 });
    if (label === 're-run') await D.execNotices(db, D.sqlFile('photo_describe_setup.sql'));
    const before = await existing(db);
    const notes = await D.execNotices(db, instrumented(dry, opts));
    assert.ok(notes.includes('photo_describe checks passed'), label);
    const at0 = parseTagged(notes, 'K1AT0');
    const later = parseTagged(notes, 'K1MID').concat(parseTagged(notes, 'K1END'));
    const missing = uncovered(at0, later, before);
    say(label + ': held at section 0', JSON.stringify([...new Set(at0.filter(l => before.has(l.rel)).map(l => l.rel + ' ' + l.mode))].sort()));
    say(label + ': asked for later and not held at section 0', JSON.stringify(missing));
    assert.deepEqual(missing, [], label + ': a lock taken after section 0 may wait in the queue while the photo tables are held');
  }
  // section 0 asks with NOWAIT and gives up after about 3 s; no statement asks for a lock the plain (queueing) way
  const real = D.sqlFile('photo_describe_setup.sql');
  const s0 = real.slice(real.indexOf('-- 0. the lock:'), real.indexOf(AFTER_SECTION_0));
  assert.match(s0, /lock table %s in access exclusive mode nowait/);
  assert.match(s0, /exception when lock_not_available/);
  assert.match(s0, /interval '2\.8 seconds'/);
  assert.doesNotMatch(real, /^\s*lock table public\.[a-z_, .]+ in [a-z ]+ mode;/m);
});

test('K2. both photo tables are read in full before the lock, on a first apply and on an unchanged re-run: no first (cold) full read is made while the app waits', async () => {
  const dry = D.sqlFile('photo_describe_setup.dryrun.sql');
  // rows read by full scans of each table so far (the stand-in keeps these counters across its transactions, so the
  // run's own reads are the difference between its start and the lock)
  const reads = tag => doBlock(`raise notice '${tag} %', (select json_object_agg(relname, seq_tup_read) from pg_stat_xact_user_tables
                                                          where relname in ('companycam_photos', 'project_photos'));`);
  for (const label of ['first apply', 'unchanged re-run']) {
    const db = await D.makeDb();
    await D.seed(db, { cc: 40, pp: 5, gemini: 2, inline: 0, cdnPP: 0 });
    if (label === 'unchanged re-run') await D.execNotices(db, D.sqlFile('photo_describe_setup.sql'));
    const rows = (await db.query(`select (select count(*) from public.companycam_photos)::int cc, (select count(*) from public.project_photos)::int pp`)).rows[0];
    const notes = await D.execNotices(db, instrumented(dry, { start: reads('K2START'), at0: reads('K2LOCK') }));
    assert.ok(notes.includes('photo_describe checks passed'), label);
    const a = parseTagged(notes, 'K2START'), b = parseTagged(notes, 'K2LOCK');
    const r = { cc: Number(b.companycam_photos || 0) - Number(a.companycam_photos || 0), pp: Number(b.project_photos || 0) - Number(a.project_photos || 0) };
    say(label + ': rows read by full scans before the lock', JSON.stringify(r), 'of', JSON.stringify(rows));
    assert.ok(r.cc >= rows.cc, label + ': companycam_photos not read in full before the lock');
    assert.ok(r.pp >= rows.pp, label + ': project_photos not read in full before the lock');
  }
});

test('K3. a whole batch described between the read before the lock and the lock is rebuilt before the lock (2b-catch-up): fewer than 20 rows are left for under it, and every sentence is rebuilt', async () => {
  const db = await D.makeDb();
  const ids = await D.seed(db, { cc: 200, pp: 2, gemini: 0, inline: 0, cdnPP: 0 });
  const real = D.sqlFile('photo_describe_setup.sql');
  await D.execNotices(db, real);
  const choices = Object.assign({}, C.normalizeChoices(F.GOOD).choices, { view: 'on_roof' });
  const oldWords = C.buildSentence(choices);
  assert.match(oldWords, /^Rooftop view of /);
  const stored = ids.cc.slice(0, 30), late = ids.cc.slice(30, 180);
  await db.query(`update public.companycam_photos set ai_choices = $1::jsonb, ai_model = $2, ai_description = public.photo_ai_sentence($1::jsonb),
                  ai_captioned_at = now() where id = any($3)`, [JSON.stringify(choices), MODEL, stored]);
  await db.query(`insert into public.photo_ai_batches (batch_id, kind, status, n, model, reserved_usd, cost_usd, collected_at, deleted_at)
                  values ('msgbatch_k3', 'run', 'collected', 30, $1, 0, 0, now(), now())`, [MODEL]);
  // the words for one code change. Right after 2b-pre has read the stored rows, "the job" collects a batch of 150 with
  // the OLD words (it still sees the old functions until this commits: a savepoint that drops the old CHECK stands in
  // for that session; rows written in it carry another transaction id, as another session's would)
  const changed = real.split('Rooftop view').join('Roof top view');
  assert.notEqual(changed, real);
  const lateBatch = `savepoint late_batch;
alter table public.companycam_photos drop constraint companycam_photos_ai_rules;
update public.companycam_photos set ai_choices = '${JSON.stringify(choices)}'::jsonb, ai_model = '${MODEL}', ai_description = '${oldWords}',
       ai_captioned_at = now() where id = any(array[${late.map(x => "'" + x + "'").join(',')}]);
release savepoint late_batch;
`;
  const afterPre = changed.indexOf(NL + '$pre$;' + NL) + ('$pre$;' + NL).length + 1;
  const afterRules = changed.indexOf(NL + '$rules$;' + NL) + ('$rules$;' + NL).length + 1;
  assert.ok(afterPre > 0 && afterRules > afterPre);
  const lateCount = doBlock(`raise notice 'K3LATE %', (select count(*) from _pd_late);`);
  const text = changed.slice(0, afterPre) + lateBatch + changed.slice(afterPre, afterRules) + lateCount + changed.slice(afterRules);
  const notes = await D.execNotices(db, text);
  const lateN = Number(notes.find(m => m.startsWith('K3LATE ')).slice(7));
  say('rebuilt:', notes.filter(m => /rebuilt/.test(m)).join(' | '), '| left for under the lock:', lateN);
  assert.ok(notes.includes('photo_describe checks passed'));
  assert.ok(notes.includes('photo_describe CHECKs validated over every row'));
  assert.ok(notes.includes('photo_describe: 180 stored sentence(s) rebuilt from their choices with the current words (Perch 0, CompanyCam 180)'));
  assert.ok(lateN < 20, lateN + ' late rows were read and rebuilt one by one under the exclusive lock');
  const words = (await db.query(`select count(*) filter (where ai_description like 'Roof top view of %')::int new,
                                        count(*) filter (where ai_model is not null)::int described from public.companycam_photos`)).rows[0];
  assert.deepEqual(words, { new: 180, described: 180 });
});

// ------------------------------------------------------------------------------------------------ A empty / short reads

test('A1. an empty results download for an ended batch is a failed download: nothing booked, no try used, the batch kept at Anthropic and its reservation held; three in a row pause; all collected once downloads work', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 }, passMinutes: 15 });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const bill = billing(w);
  await w.tick();                                   // batch 1 sent
  await w.tick();                                   // batch 1 collected, batch 2 sent
  assert.equal(await described(w), 10);
  const orig = w.anthropic.jsonl.bind(w.anthropic);
  w.anthropic.jsonl = () => '';                     // from now on every download is an empty 200 body
  const outs = [];
  for (let i = 0; i < 6; i++) { outs.push(await w.tick()); await expireLeases(w); await skipWaits(w); }
  const S = await w.state();
  const m = await money(w);
  const fails = outs.flatMap(o => (o.collected || []).filter(x => x.download_failed).map(x => x.download_failed));
  say('mode', S.mode, '|', S.reason);
  say('download failures', JSON.stringify(fails), '| booked $' + m.spent.toFixed(6), '+ reserved $' + m.reserved.toFixed(6),
      '| billed $' + bill.usd.toFixed(6), '| at Anthropic', w.anthropic.batches.size);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  assert.match(S.reason, /^results: result downloads failed on \d+ passes over (3\d|4\d) minutes \(\d+ failures from \d+ batches\), with none working in between \(last: an empty results file\)/);
  assert.equal(await described(w), 10);
  assert.equal(await triesUsed(w), 0, 'no try used for a download that came back empty');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where last_rule = 'no result'`), 0);
  // round 13: a batch whose results failed three times is set aside (status failed, abandoned_at): it still holds its
  // photos and stays at Anthropic, its reserved amount booked as spent
  const held = await n(w, `select count(*)::int n from public.photo_ai_batches where kind = 'run'
                             and (status in ('submitted', 'collecting') or (abandoned_at is not null and deleted_at is null))`);
  assert.ok(held >= 2, held + ' batches open');
  assert.equal(w.anthropic.batches.size, held, 'the batches stay at Anthropic');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where ledger_id is not null`), held * 10, 'their photos stay with them');
  assert.ok(m.spent + m.reserved >= bill.usd - 1e-9, 'the reservation is held for what Anthropic billed');
  // downloads work again: the resume collects every batch in full, nothing lost, nothing paid twice
  w.anthropic.jsonl = orig;
  await expireLeases(w);
  await run(w, 'photo_describe_resume.sql');
  const fin = await w.runUntilQuiet(40);
  say('after the resume:', fin.ticks, 'passes | described', await described(w), '| booked $' + Number(fin.S.spent_usd).toFixed(6));
  assert.equal(await described(w), 40);
  assert.equal(await triesUsed(w), 0);
  assert.ok(Math.abs(Number(fin.S.spent_usd) - bill.usd) < 1e-6, 'booked what was billed');
  assert.equal(w.anthropic.batches.size, 0, 'nothing left at Anthropic');
  for (const [k, c] of w.anthropic.sentPerPhoto) assert.equal(c, 1, k + ' sent ' + c + ' times');
});

test('A2. a short results download (3 of 10 lines, no error) is a failed download: nothing booked, no try used; then collected in full', async () => {
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const bill = billing(w);
  const orig = w.anthropic.jsonl.bind(w.anthropic);
  w.anthropic.jsonl = b => orig(b).split(NL).slice(0, 3).join(NL) + NL;
  const t1 = await w.tick();
  const batch = t1.run.batch_id;
  const t2 = await w.tick();
  const row = (await w.sql(`select status, cost_usd, dl_fails from public.photo_ai_batches where batch_id = $1`, [batch]))[0];
  const m = await money(w);
  say('short read:', JSON.stringify(t2.collected), '| ledger', JSON.stringify(row), '| booked $' + m.spent.toFixed(6), '+ reserved $' + m.reserved.toFixed(6));
  assert.match(String(t2.collected[0] && t2.collected[0].download_failed), /^a short results file \(3 of 10 answers; Anthropic counts 10 results\)$/);
  assert.deepEqual([row.status, row.cost_usd, row.dl_fails], ['collecting', null, 1]);
  assert.equal(await described(w), 0, 'nothing stored from half a file');
  assert.equal(await triesUsed(w), 0);
  assert.ok(m.spent + m.reserved >= bill.perBatch.get(batch) - 1e-9);
  assert.ok(w.anthropic.batches.has(batch), 'kept at Anthropic');
  // the next download is whole
  w.anthropic.jsonl = orig;
  await expireLeases(w);
  await w.tick();
  const S = await w.state();
  assert.equal(await described(w), 10);
  assert.equal(await triesUsed(w), 0);
  assert.ok(Math.abs(Number(S.spent_usd) - bill.usd) < 1e-6);
  assert.equal(Number(S.dl_fails_in_row), 0);
  assert.equal(w.anthropic.batches.size, 0);
});

test('A3. Anthropic\'s own file lacks a line: the very same short file three times in a row settles the batch; the missing request uses a try and is booked at its reserved worst case, never $0; no pause', async () => {
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0 }, anthropic: { bySend: true } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const bill = billing(w);
  const G = w.ids.cc[4];
  w.anthropic.opts.script = { ['cc-' + G]: ['MISSING', F.ok()] };
  await w.tick();                                   // sent
  const seen = [];
  for (let i = 0; i < 3; i++) {
    const t = await w.tick();
    seen.push(JSON.stringify(t.collected));
    if (i < 2) {
      assert.equal(await described(w), 0, 'read ' + (i + 1) + ': nothing stored yet');
      assert.equal(await triesUsed(w), 0);
    }
    await expireLeases(w);
  }
  say('three reads:', seen.join(' || '));
  const led = (await w.sql(`select status, cost_usd::float8 cost, reserved_usd::float8 res, n, (counts->>'no_result')::int no_result
                              from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0];
  const q = (await w.sql(`select status, attempts, last_rule from public.photo_ai_queue where photo_id = $1`, [G]))[0];
  const S = await w.state();
  say('settled:', JSON.stringify(led), '| G', JSON.stringify(q), '| mode', S.mode);
  assert.deepEqual([led.status, led.no_result], ['collected', 1]);
  assert.deepEqual([q.attempts, q.last_rule], [1, 'no result'], 'the missing request used one try');
  assert.ok(['failed', 'submitted'].includes(q.status), q.status + ': back in the queue (or already sent again in that pass)');
  assert.equal(S.mode, 'run', String(S.reason));
  const firstBilled = [...bill.perBatch.values()][0];
  const share = Math.round(led.res / led.n * 1e8) / 1e8;
  assert.ok(share > 0);
  assert.ok(Math.abs(led.cost - (firstBilled + share)) < 1e-6, 'the nine answers as measured, the missing one at its reserved worst case');
  assert.ok(led.cost >= firstBilled + share - 1e-9);
  // G is sent again and described
  await skipWaits(w);
  const fin = await w.runUntilQuiet(20);
  assert.equal(await described(w), 10);
  assert.ok(Number(fin.S.spent_usd) >= bill.usd - 1e-9);
});

// ------------------------------------------------------------------------------------------------ B refusals that stay

test('B0. pure: only fresh refusals make a wave; a marked photo refused again is final for it, unless the batch is a wave on fresh photos alone', () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ s: 'cc', id: String(i), ...(i < 3 ? { r: true } : {}) }));
  const outs = refusedIds => items.map(it => (refusedIds.includes(it.id)
    ? { source: 'cc', id: it.id, ok: false, rule: 'refused', retry: false } : { source: 'cc', id: it.id, ok: true }));
  // three marked photos refused again, two fresh: no wave; the marked ones final, the fresh ones final as always
  let o = outs(['0', '1', '2', '3', '4']);
  let v = E.refusalWave(o, 10, items);
  assert.deepEqual([v.wave, v.refused, v.fresh, v.again], [false, 5, 2, 3]);
  assert.equal(o.filter(x => x.release).length, 0);
  assert.ok(o.filter(x => x.rule === 'refused').every(x => x.retry === false));
  // three fresh (and one marked): a wave - all four go back with no try used
  o = outs(['0', '3', '4', '5']);
  v = E.refusalWave(o, 10, items);
  assert.deepEqual([v.wave, v.fresh, v.again], [true, 3, 1]);
  assert.equal(o.filter(x => x.release && x.retry).length, 4);
  // without items (no photo marked): as in round 11
  assert.equal(E.refusalWave(outs(['0', '1', '2']), 10).wave, true);
});

test('B1. three photos the model always declines, in a run: at most one pause; then each comes back on its own and is given up', async () => {
  const w = await world({ seed: { cc: 13, pp: 0, gemini: 0 }, anthropic: { bySend: true } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const bad = w.ids.cc.slice(-3);                   // the oldest three: the run goes newest first
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, Array(30).fill(REFUSAL)]));
  let pauses = 0, passes = 0;
  const reasons = [];
  for (; passes < 120; passes++) {
    await w.tick();
    const S = await w.state();
    if (S.mode === 'paused') {
      pauses++;
      reasons.push(String(S.reason).slice(0, 90));
      await run(w, 'photo_describe_resume.sql');
    }
    await skipWaits(w);
    const left = Number(S.waiting_cc) + Number(S.backing_off) + Number(S.in_flight);
    if (S.mode === 'run' && !left && passes > 2) break;
  }
  const q = await w.sql(`select photo_id, status, attempts, last_rule, soft_rule from public.photo_ai_queue where photo_id = any($1) order by photo_id`, [bad]);
  say('passes', passes, '| pauses', pauses, '| described', await described(w), '| the three:', JSON.stringify(q));
  for (const r of [...new Set(reasons)]) say('reason:', r);
  assert.ok(pauses <= 1, pauses + ' pauses, each needing a resume, for three photos the model declines');
  assert.equal(await described(w), 10);
  assert.deepEqual(q.map(r => [r.status, r.last_rule]), bad.map(() => ['gave_up', 'refused']));
  for (const id of bad) assert.ok(w.anthropic.sentPerPhoto.get('cc-' + id) <= 2, id + ' sent ' + w.anthropic.sentPerPhoto.get('cc-' + id) + ' times');
});

test('B2. the same in a pilot (a 40-photo backlog, a pilot of 12): at most one pause, and the run is reached', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 }, anthropic: { bySend: true } });
  await w.sql(`update public.companycam_photos set project_id = 'q' || id`);
  await startIn(w, 'pilot', { pilot_n: 12, batch_n: 10, probe_ok: true });
  const first = (await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 12, pilot: true, peek: true })).items.map(x => x.id);
  const bad = first.slice(0, 3);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, Array(30).fill(REFUSAL)]));
  let pauses = 0, passes = 0, reachedRun = false;
  const reasons = [];
  for (; passes < 60; passes++) {
    await w.tick();
    const S = await w.state();
    if (S.mode === 'run') { reachedRun = true; break; }
    if (S.mode === 'paused') {
      pauses++;
      reasons.push(String(S.reason).slice(0, 90));
      await run(w, 'photo_describe_resume.sql');
    }
    await skipWaits(w);
  }
  const S = await w.state();
  say('passes', passes, '| pauses', pauses, '| reached the run', reachedRun, '| pilots sent',
      await n(w, `select count(*)::int n from public.photo_ai_batches where kind = 'pilot'`), '| last pilot report', JSON.stringify(S.pilot_report));
  for (const r of [...new Set(reasons)]) say('reason:', r);
  assert.ok(pauses <= 1, pauses + ' pilot pauses for three photos the model declines');
  assert.ok(reachedRun, 'the pilot passed and the run started');
  // the new pilot held one marked photo (at most one per batch), refused again: its own outcome, left out of the rate
  assert.ok(Number(S.pilot_report.refused_again) <= 1);
  assert.equal(S.pilot_report.parse_rate, 1);
  const q = await w.sql(`select status, last_rule from public.photo_ai_queue where photo_id = any($1) and status = 'gave_up'`, [bad]);
  assert.ok(q.every(r => r.last_rule === 'refused'));
});
