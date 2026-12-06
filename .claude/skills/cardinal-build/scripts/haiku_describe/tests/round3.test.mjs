// round3.test.mjs - the round-3 review fixes, each against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   R1  a pilot that fails pauses with resume_mode 'pilot': a resume tests the change on a NEW pilot sample (photos not
//       tried yet), never the full run
//   R1b a run in which most answers are not stored pauses, naming the most common rule; a resume counts afresh
//   R1c a run in which most answers pass is not paused by that check
//   R2  an image host that fails for good on most of a pass (403, an HTML page, Perch storage 403): the photos go back
//       with no try used and the job pauses naming the host; scattered failures still use a try
//   R3  (retired in round 7 with the free-text filters: the model writes no text, so nothing can be copied)
//   R4  ledger samples keep only stored answers, as codes and the database's own sentence (a refused one is its rule
//       alone); undo clears them
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, GOOD_TEXT, ok, fixture } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { makeDb, seed, sqlFile, execNotices, rpcAs, addCcCopy } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const C = await import(WT + '/api/_describe_choices.js');
const say = (...a) => console.log('   ', ...a);
// an answer outside the lists (the schema makes it impossible short of a bug; the route and the database refuse it)
const offList = () => ok(Object.assign({}, GOOD, { view: 'street_view' }));
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const described = w => n(w, `select (select count(*) from public.companycam_photos where ai_model is not null)
                                   + (select count(*) from public.project_photos where ai_model is not null) as n`);
const kinds = async w => (await w.sql(`select kind from public.photo_ai_batches where kind <> 'probe' order by id`)).map(r => r.kind);
const resume = w => execNotices(w.db, sqlFile('photo_describe_resume.sql'));
const inBatch = async (w, kind) => {
  const b = (await w.sql(`select items from public.photo_ai_batches where kind = $1 order by id desc limit 1`, [kind]))[0];
  return b.items.map(i => i.id);
};

// ------------------------------------------------------------------------------------------------ R1

test('R1. a failed pilot pauses for a NEW pilot: resume tests the change on photos not tried yet, never starts the run', async () => {
  const w = await world({ seed: { cc: 24, pp: 0, gemini: 0 } });
  // one project per photo, so each pilot's spread can fill a pilot of ten - the fewest answers the gate will judge
  await w.sql(`update public.companycam_photos set project_id = 'q' || id`);
  await startIn(w, 'pilot', { pilot_n: 10, batch_n: 10 });
  const bad = offList();                                           // a build that does not work: no answer is stored
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(i => ['cc-' + i, [bad, bad]]));
  await w.tick();                                                  // the test call + the pilot batch
  await w.tick();                                                  // collect + gate
  let S = await w.state();
  say('after the pilot:', S.mode, '| resume_mode', S.resume_mode, '|', S.reason);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
  assert.match(S.reason, /^pilot: only 0 of 10 answers were stored \(most often: malformed\)/);
  const first = await inBatch(w, 'pilot');

  await resume(w);                                                 // RUNBOOK: adjust the prompt (new build), resume
  assert.equal((await w.state()).mode, 'pilot');
  const t = await w.tick();
  say('the pass after resume:', JSON.stringify({ pilot: t.pilot && { submitted: t.pilot.submitted }, run: t.run }));
  assert.equal(t.pilot.submitted, 10, 'a new pilot batch');
  assert.equal(t.run, undefined, 'no full-run batch');
  const second = await inBatch(w, 'pilot');
  assert.equal(second.filter(id => first.includes(id)).length, 0, 'the new pilot is a new sample, not the old one again');
  await w.tick();                                                  // the same broken answers: the new pilot fails too
  S = await w.state();
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
  assert.deepEqual(await kinds(w), ['pilot', 'pilot'], 'no run batch was ever sent');
  // the first pilot's photos keep their second try
  const q = await w.sql(`select status, attempts from public.photo_ai_queue where photo_id = any($1)`, [first]);
  assert.ok(q.every(r => r.status === 'failed' && r.attempts === 1), JSON.stringify(q));

  // the change works: resume, a third pilot passes, the run follows and describes every photo
  w.anthropic.opts.script = {};
  await resume(w);
  const end = await w.runUntilQuiet(40);
  say('after the fix:', end.S.mode, '| batches', (await kinds(w)).join(','), '| described', await described(w));
  assert.equal(end.S.mode, 'run');
  assert.deepEqual((await kinds(w)).slice(0, 3), ['pilot', 'pilot', 'pilot']);
  assert.equal(await described(w), 24);
  assert.deepEqual(await w.leakReport(), []);
});

test('R1b. a run where most answers are not stored pauses, naming the most common rule; a resume counts afresh', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const bad = offList();
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(i => ['cc-' + i, [bad, bad]]));
  const r = await w.runUntilQuiet(30);
  const gaveUp = await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'gave_up'`);
  say('paused:', r.S.reason, '| run batches', (await kinds(w)).length, '| gave up', gaveUp, 'of 30');
  assert.deepEqual([r.S.mode, r.S.resume_mode], ['paused', 'run']);
  assert.match(r.S.reason, /^run: only 0 of 12 first answers in the latest batches were stored \(most often: malformed\)/);
  // round 6: only first answers count, so the batch of retries between the two fresh ones is skipped
  assert.equal((await kinds(w)).length, 3, 'it stopped after two small batches of fresh photos (and one of retries), not at the cap');
  assert.ok(gaveUp <= 6, 'only the photos already sent twice were given up');

  // fixed and resumed: the bad batches before the resume are not counted again, so the run carries on
  w.anthropic.opts.script = {};
  await resume(w);
  const end = await w.runUntilQuiet(40);
  say('after resume:', end.S.mode, '| described', await described(w));
  assert.equal(end.S.mode, 'run');
  assert.equal(await described(w), 30 - gaveUp);
});

test('R1c. a run where most answers pass is not stopped by the pass-rate check', async () => {
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const bad = offList();
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.slice(0, 4).map(i => ['cc-' + i, [bad, ok()]]));   // 6 of 10 stored
  const end = await w.runUntilQuiet(30);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await described(w), 20);
  assert.ok(E.CFG.runPassMin > 0 && E.CFG.runPassMin <= 0.5);
});

// ------------------------------------------------------------------------------------------------ R2

const HTML = Buffer.from('<!doctype html><html><body>Please sign in</body></html>');
// Round 9: the CompanyCam CDN is a borrowed source that ends (cdn_until). It is never judged as a host and never pauses
// the job: a photo it refuses for good has lost that source. With no other source the photo is 'no source' at once - no
// call to Anthropic, no cost - and photo_describe_retry_no_source.sql puts it back once its own copy exists.
for (const [label, reply] of [['403', 403], ['an HTML page (200)', 'html']]) {
  test('R2. the CompanyCam CDN answers ' + label + ' for every image mid-run: never a pause; the photos are no source until their own copies exist', async () => {
    const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
    await startIn(w, 'run', { batch_n: 10, probe_ok: true });
    const a = await w.tick();
    assert.equal(a.run.submitted, 10);
    for (const k of [...w.cdn.keys()]) w.cdn.set(k, reply === 'html' ? HTML : reply);
    const sentBefore = w.anthropic.sentPerPhoto.size;
    const t = await w.tick();
    const S = await w.state();
    say('pass:', JSON.stringify(t.run), '|', S.mode, S.reason);
    assert.equal(t.run.stopped, undefined);
    assert.equal(S.mode, 'run', 'a dead CDN never pauses the job');
    assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'gave_up' and last_rule = 'no source'`), 10);
    assert.equal(w.anthropic.sentPerPhoto.size, sentBefore, 'nothing was sent for them');

    // the copy job makes their own copies (cc/<id>.jpg); a person runs retry_no_source; every photo is described
    for (const id of w.ids.cc) { await addCcCopy(w.db, id); w.storage.set('cc/' + id + '.jpg', fixture('gps.jpg')); }
    await w.runUntilQuiet(40);
    await execNotices(w.db, sqlFile('photo_describe_retry_no_source.sql'));
    const end = await w.runUntilQuiet(40);
    assert.equal(end.S.mode, 'run');
    assert.equal(await described(w), 40);
    assert.deepEqual(await w.leakReport(), []);
  });
}

test('R2b. Perch storage answers 403 for every display copy: paused naming the photo storage, nothing given up', async () => {
  const w = await world({ seed: { cc: 0, pp: 12, gemini: 0, inline: 0, cdnPP: 0 } });
  for (const k of [...w.storage.keys()]) w.storage.set(k, 403);
  await startIn(w, 'run', { batch_n: 12, probe_ok: true });
  const t = await w.tick();
  const S = await w.state();
  say('pass:', JSON.stringify(t.run), '|', S.reason);
  assert.equal(t.run.stopped, 'image host');
  assert.match(S.reason, /^images: 12 of 12 from Cardinal photo storage answered 403;/);   // round 7: Perch and the cc/ copies share it
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where attempts > 0 or status = 'gave_up'`), 0);
  assert.equal(w.anthropic.calls.length, 0);
});

test('R2c. scattered failures are the photos\' own problem: 3 missing of 20 use their tries, the job carries on', async () => {
  // every photo has its own copy (cc/<id>.jpg); three of those copies are missing (and the CDN has nothing for them)
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  for (const id of w.ids.cc) { await addCcCopy(w.db, id); w.storage.set('cc/' + id + '.jpg', fixture('gps.jpg')); }
  const missing = w.ids.cc.slice(2, 5);
  for (const id of missing) w.storage.set('cc/' + id + '.jpg', 404);
  for (const [p] of w.cdn) if (missing.some(m => p.includes(m))) w.cdn.set(p, 404);
  await startIn(w, 'run', { batch_n: 20, probe_ok: true });
  const end = await w.runUntilQuiet(30);
  const q = await w.sql(`select status, attempts, last_rule from public.photo_ai_queue where photo_id = any($1)`, [missing]);
  say('mode', end.S.mode, '| the missing three:', JSON.stringify(q));
  assert.equal(end.S.mode, 'run');
  assert.equal(await described(w), 17);
  assert.ok(q.every(r => r.status === 'gave_up' && r.attempts === 2 && r.last_rule === 'image not found'), JSON.stringify(q));
});

// ------------------------------------------------------------------------------------------------ R3
// R3 and R3b (lowercase names, copied text and street types refused by the route and photo_ai_text_rule) were retired
// in round 7: the model picks codes from closed lists and the sentence is built from fixed words, so there is no text
// of its own to filter. choices.test.mjs and sql.test.mjs prove that nothing outside the lists is stored.

// ------------------------------------------------------------------------------------------------ R4

test('R4. ledger samples keep only stored answers, as codes and the sentence built from them; an extra field or a refused answer leaves no words; undo clears them', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  const [a, b, c] = w.ids.cc;
  // a stored answer with a field the format does not have (dropped); an answer outside the lists carrying fake words
  const extra = ok(Object.assign({}, GOOD, { note: 'zebulon fakename' }));
  const off = ok(Object.assign({}, GOOD, { view: 'street_view', subject: 'zebulon fakename' }));
  w.anthropic.opts.script = { ['cc-' + a]: [extra], ['cc-' + b]: [off], ['cc-' + c]: [off] };
  await startIn(w, 'pilot', { pilot_n: 4, probe_ok: true });
  await w.tick();
  await w.tick();
  const rows = await w.sql(`select samples from public.photo_ai_batches where kind = 'pilot'`);
  const samples = rows[0].samples;
  say('samples:', JSON.stringify(samples));
  assert.equal(samples.length, 4);
  const all = JSON.stringify(rows);
  for (const t of ['zebulon', 'fakename', 'street_view']) assert.ok(!all.includes(t), 'the ledger samples hold ' + t);
  const refused = samples.filter(s => s.rule === 'malformed');
  assert.equal(refused.length, 2);
  for (const s of refused) assert.deepEqual(Object.keys(s).sort(), ['c', 'rule']);
  const kept = samples.filter(s => s.description);
  assert.equal(kept.length, 2);
  for (const s of kept) {
    assert.equal(s.description, GOOD_TEXT);
    assert.deepEqual(Object.keys(s.choices).sort(), C.FIELDS.slice().sort());
  }

  // the read-only status SQL, every result set: nothing the lists do not hold
  const res = await w.db.exec(sqlFile('photo_describe_status.sql'));
  const shown = JSON.stringify(res.map(r => r.rows));
  for (const t of ['zebulon', 'fakename', 'Zebulon', 'Fakename', 'street_view']) assert.ok(!shown.includes(t), 'status.sql shows ' + t);
  assert.match(sqlFile('photo_describe_status.sql'), /only when the database accepted/);

  // undo level 1 clears every sample in the ledger
  await execNotices(w.db, sqlFile('photo_describe_off.sql'));
  const u = await execNotices(w.db, sqlFile('photo_describe_undo_descriptions.sql'));
  assert.ok(u.includes('undo_descriptions checks passed'));
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_batches where samples is not null`), 0);
});

test('R4b. a sample whose answer was not used, or that differs from what the database built, keeps no sentence', async () => {
  const db = await makeDb();
  await seed(db, { cc: 3, pp: 0, gemini: 0 });
  await db.exec(sqlFile('photo_describe_setup.sql'));
  await db.query(`update public.photo_ai_state set mode = 'run' where id = 1`);
  const svc = (name, p) => rpcAs(db, 'service_role', name, p);
  const c = await svc('photo_ai_claim', { n: 2 });
  const o = await svc('photo_ai_batch_open', { kind: 'run', model: 'claude-haiku-5-5', reserved_usd: 0.001,
    items: c.items.map(x => ({ s: x.source, id: x.id, a: 1 })) });
  await svc('photo_ai_batch_sent', { ledger_id: o.ledger_id, batch_id: 'msgbatch_r4b' });
  await svc('photo_ai_batch_take', { ledger_id: o.ledger_id });
  const [x, y] = o.items;
  // y left the batch (as an orphan batch's photos do): its answer is not used
  await db.query(`update public.photo_ai_queue set ledger_id = null, status = 'waiting' where photo_id = $1`, [y.id]);
  const good = C.normalizeChoices(GOOD).choices;
  const text = C.buildSentence(good);
  await svc('photo_ai_batch_collect', { ledger_id: o.ledger_id, model: 'claude-haiku-5-5', cost_usd: 0,
    outcomes: [{ source: x.s, id: x.id, ok: true, text, choices: good }, { source: y.s, id: y.id, ok: true, text, choices: good }],
    samples: [{ c: x.c, description: text, choices: good },
              { c: x.c, description: 'A sign near the fakename shed.', choices: good },
              { c: x.c, description: text, choices: Object.assign({}, good, { note: 'fakename' }) },
              { c: y.c, description: text, choices: good },
              { c: 'cc-1-a1-l999', description: 'A fakename note.', choices: good }, { c: x.c + 'x', rule: 'malformed' }, 'stray'] });
  const s = (await db.query(`select samples from public.photo_ai_batches where id = $1`, [o.ledger_id])).rows[0].samples;
  say('samples:', JSON.stringify(s));
  assert.deepEqual(s, [{ c: x.c, description: text, choices: good }, { c: x.c, rule: 'sample differs' }, { c: x.c, rule: 'sample differs' },
                       { c: y.c, rule: 'not used' }, { c: 'cc-1-a1-l999', rule: 'not used' }, { c: x.c + 'x', rule: 'malformed' }]);
  assert.ok(!JSON.stringify(s).includes('fakename'));
});
