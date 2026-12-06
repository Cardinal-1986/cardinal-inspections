// round3.test.mjs - the round-3 review fixes, each against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   R1  a pilot that fails pauses with resume_mode 'pilot': a resume tests the change on a NEW pilot sample (photos not
//       tried yet), never the full run
//   R1b a run in which most answers break the rules pauses, naming the most common rule; a resume counts afresh
//   R1c a run in which most answers pass is not paused by that check
//   R2  an image host that fails for good on most of a pass (403, an HTML page, Perch storage 403): the photos go back
//       with no try used and the job pauses naming the host; scattered failures still use a try
//   R3  names and copied text written in lowercase: words that introduce copied text or a name, and more street types,
//       refused by the route AND the database
//   R4  ledger samples keep only answers the database accepted (a refused one is its rule alone); undo clears them
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, ok } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { makeDb, seed, sqlFile, execNotices, rpcAs } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const say = (...a) => console.log('   ', ...a);
const said = d => ok(Object.assign({}, GOOD, { description: d }));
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
  await startIn(w, 'pilot', { pilot_n: 6, batch_n: 6 });
  const bad = said('A roof with 3 vents.');                       // a prompt that does not work: every answer breaks a rule
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(i => ['cc-' + i, [bad, bad]]));
  await w.tick();                                                  // the test call + the pilot batch
  await w.tick();                                                  // collect + gate
  let S = await w.state();
  say('after the pilot:', S.mode, '| resume_mode', S.resume_mode, '|', S.reason);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
  assert.match(S.reason, /^pilot: only 0 of 6 answers passed the rules \(most often: digits\)/);
  const first = await inBatch(w, 'pilot');

  await resume(w);                                                 // RUNBOOK: adjust the prompt (new build), resume
  assert.equal((await w.state()).mode, 'pilot');
  const t = await w.tick();
  say('the pass after resume:', JSON.stringify({ pilot: t.pilot && { submitted: t.pilot.submitted }, run: t.run }));
  assert.equal(t.pilot.submitted, 6, 'a new pilot batch');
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

test('R1b. a run where most answers break the rules pauses, naming the most common rule; a resume counts afresh', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const bad = said('A roof with 3 vents.');
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(i => ['cc-' + i, [bad, bad]]));
  const r = await w.runUntilQuiet(30);
  const gaveUp = await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'gave_up'`);
  say('paused:', r.S.reason, '| run batches', (await kinds(w)).length, '| gave up', gaveUp, 'of 30');
  assert.deepEqual([r.S.mode, r.S.resume_mode], ['paused', 'run']);
  assert.match(r.S.reason, /^run: only 0 of 12 first answers in the latest batches passed the rules \(most often: digits\)/);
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
  const bad = said('A roof with 3 vents.');
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.slice(0, 4).map(i => ['cc-' + i, [bad, ok()]]));   // 6 of 10 pass
  const end = await w.runUntilQuiet(30);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await described(w), 20);
  assert.ok(E.CFG.runPassMin > 0 && E.CFG.runPassMin <= 0.5);
});

// ------------------------------------------------------------------------------------------------ R2

const HTML = Buffer.from('<!doctype html><html><body>Please sign in</body></html>');
for (const [label, reply, want] of [['403', 403, /^images: 10 of 10 from the CompanyCam image host answered 403;/],
                                    ['an HTML page (200)', 'html', /^images: 10 of 10 from the CompanyCam image host came back as unsupported image;/]]) {
  test('R2. the CompanyCam host answers ' + label + ' for every image mid-run: the photos go back unused and the job pauses', async () => {
    const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
    await startIn(w, 'run', { batch_n: 10, probe_ok: true });
    const a = await w.tick();
    assert.equal(a.run.submitted, 10);
    const saved = new Map(w.cdn);
    for (const k of [...w.cdn.keys()]) w.cdn.set(k, reply === 'html' ? HTML : reply);
    const t = await w.tick();
    const S = await w.state();
    say('pass:', JSON.stringify(t.run), '|', S.reason);
    assert.equal(t.run.stopped, 'image host');
    assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
    assert.match(S.reason, want);
    assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'gave_up' or (status <> 'done' and attempts > 0)`), 0,
      'no photo used a try or was given up');
    const cdnAsked = w.fetch.counts.cdn;
    for (let i = 0; i < 3; i++) await w.tick();
    assert.equal(w.fetch.counts.cdn, cdnAsked, 'paused: no more image fetches');

    // the host is back; a person resumes; every photo is described
    for (const [k, v] of saved) w.cdn.set(k, v);
    await resume(w);
    await w.runUntilQuiet(40);
    assert.equal(await described(w), 40);
    assert.deepEqual(await w.leakReport(), []);
  });
}

test('R2b. Perch storage answers 403 for every display copy: paused naming Perch storage, nothing given up', async () => {
  const w = await world({ seed: { cc: 0, pp: 12, gemini: 0, inline: 0, cdnPP: 0 } });
  for (const k of [...w.storage.keys()]) w.storage.set(k, 403);
  await startIn(w, 'run', { batch_n: 12, probe_ok: true });
  const t = await w.tick();
  const S = await w.state();
  say('pass:', JSON.stringify(t.run), '|', S.reason);
  assert.equal(t.run.stopped, 'image host');
  assert.match(S.reason, /^images: 12 of 12 from Perch storage answered 403;/);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where attempts > 0 or status = 'gave_up'`), 0);
  assert.equal(w.anthropic.calls.length, 0);
});

test('R2c. scattered failures are the photos\' own problem: 3 missing of 20 use their tries, the job carries on', async () => {
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  const missing = w.ids.cc.slice(2, 5);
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

// fake job words only; each is refused by the route AND by photo_ai_text_rule with the same rule
const REFUSED = [
  ['A mailbox for the green family beside the driveway.', 'name'],
  ['A sign for mr zebulon beside the porch.', 'name'],
  ['A quimby household sign beside the porch.', 'name'],
  ['A brick residence of the fakename clan.', 'name'],
  ['A truck lettered fakename hauling beside the dumpster.', 'copied text'],
  ['A sign reading zebulon near the porch.', 'copied text'],
  ['A paper that says fakename on a table.', 'copied text'],
  ['A label printed with a fakename logo on a bundle.', 'copied text'],
  ['A sign for oak dr near the garage.', 'street name'],
  ['A sign for oak terrace near the garage.', 'street name'],
  ['A sign near birch way by the porch.', 'street name'],
  ['A sign near cedar place by the porch.', 'street name'],
  ['A sign near pine circle by the porch.', 'street name'],
  ['A sign near elm trail by the porch.', 'street name'],
  ['A sign near elm ct by the porch.', 'street name']
];
const PLAIN = ['A tarp held in place along the ridge.', 'A long way down from the ridge to the gutter.',
               'A chalk circle around a hail impact on a grey shingle.', 'A stone terrace beside a brick house.',
               'A gravel trail beside the yard.', 'The way up to the roof along a ladder.', 'A material label on a shingle bundle.'];

test('R3. lowercase names and copied text: introducing words and more street types are refused in both layers', async () => {
  const db = await makeDb();
  await seed(db, { cc: 1, pp: 0, gemini: 0 });
  await db.exec(sqlFile('photo_describe_setup.sql'));
  const dbRule = async t => (await db.query(`select public.photo_ai_text_rule($1, array['roof']) r`, [t])).rows[0].r;
  for (const [d, want] of REFUSED) {
    const f = E.filterAnswer(Object.assign({}, GOOD, { side: 'side_unknown', description: d }));
    assert.equal(f.ok ? 'ok' : f.rule, want, 'route: ' + d);
    assert.equal(await dbRule(d), want, 'database: ' + d);
  }
  for (const d of PLAIN) {
    const f = E.filterAnswer(Object.assign({}, GOOD, { side: 'side_unknown', description: d }));
    assert.equal(f.ok ? 'ok' : f.rule, 'ok', 'route: ' + d);
    assert.equal(await dbRule(d), null, 'database: ' + d);
  }
  for (const r of ['copied text', 'name']) {
    assert.ok(E.RULE_WORDS[r], 'retry words for ' + r);
    assert.doesNotMatch(E.RULE_WORDS[r], /insurance|retail|\d/i);
  }
});

test('R3b. end to end: a photo whose answers copy a name off a sign twice stores nothing', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  await w.sql(`update public.companycam_photos set project_name = 'Green Residence', project_address = '9 Fakeaddress Way', creator_name = 'Zeb Fakename'`);
  const pairs = [['A mailbox for the green family beside the driveway.', 'A sign for mr zeb beside the porch.'],
                 ['A truck lettered smith hauling beside the dumpster.', 'A sign reading birch beside the porch.'],
                 ['A sign for oak terrace near the garage.', 'A sign near maple way by the porch.'],
                 ['A sign for oak dr near the garage.', 'A paper that says zeb on a table.']];
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map((id, i) => ['cc-' + id, pairs[i].map(said)]));
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  await w.runUntilQuiet(20);
  const q = await w.sql(`select status, attempts, last_rule from public.photo_ai_queue order by photo_id`);
  say(JSON.stringify(q));
  assert.equal(await described(w), 0, 'a name or copied text was stored');
  assert.ok(q.every(r => r.status === 'gave_up' && r.attempts === 2), JSON.stringify(q));
  const texts = [...new Set(w.anthropic.retryTexts.map(r => r.text))].join(' | ');
  assert.match(texts, /never say what a sign/);
});

// ------------------------------------------------------------------------------------------------ R4

test('R4. ledger samples keep only answers the database accepted; the status SQL shows no refused text; undo clears them', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  await w.sql(`update public.companycam_photos set project_name = 'Zebulon Fakename Job', project_address = '9 Valley View Rd'`);
  const [a, b] = w.ids.cc;
  // plain words only, so the route passes it; the database refuses it: 'valley view' is this job's street (job detail)
  const leaky = said('A grey roof on a house with a valley view.');
  w.anthropic.opts.script = { ['cc-' + a]: [leaky], ['cc-' + b]: [leaky] };
  await startIn(w, 'pilot', { pilot_n: 4, probe_ok: true });
  await w.tick();
  await w.tick();
  const rows = await w.sql(`select samples from public.photo_ai_batches where kind = 'pilot'`);
  const samples = rows[0].samples;
  say('samples:', JSON.stringify(samples));
  assert.equal(samples.length, 4);
  const all = JSON.stringify(rows);
  for (const t of ['valley view', 'zebulon', 'fakename']) assert.ok(!all.includes(t), 'the ledger samples hold ' + t);
  const refused = samples.filter(s => s.rule === 'database: job detail');
  assert.equal(refused.length, 2);
  for (const s of refused) assert.deepEqual(Object.keys(s).sort(), ['c', 'rule']);
  assert.equal(samples.filter(s => s.description === GOOD.description).length, 2, 'accepted answers keep their sentence');

  // the read-only status SQL, every result set: nothing the database refused
  const res = await w.db.exec(sqlFile('photo_describe_status.sql'));
  const shown = JSON.stringify(res.map(r => r.rows));
  for (const t of ['valley view', 'zebulon', 'fakename', 'Zebulon', 'Fakename']) assert.ok(!shown.includes(t), 'status.sql shows ' + t);
  assert.match(sqlFile('photo_describe_status.sql'), /only when the database accepted/);

  // undo level 1 clears every sample in the ledger
  await execNotices(w.db, sqlFile('photo_describe_off.sql'));
  const u = await execNotices(w.db, sqlFile('photo_describe_undo_descriptions.sql'));
  assert.ok(u.includes('undo_descriptions checks passed'));
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_batches where samples is not null`), 0);
});

test('R4b. a sample whose answer was not used (not in the batch, or the photo left it) keeps no sentence', async () => {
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
  const text = 'A grey roof with a ladder at the eave.';
  await svc('photo_ai_batch_collect', { ledger_id: o.ledger_id, model: 'claude-haiku-5-5', cost_usd: 0,
    outcomes: [{ source: x.s, id: x.id, ok: true, text, tags: ['roof'] }, { source: y.s, id: y.id, ok: true, text: 'A sign near the fakename shed.', tags: ['roof'] }],
    samples: [{ c: x.c, description: text, tags: ['roof'] }, { c: y.c, description: 'A sign near the fakename shed.', tags: ['roof'] },
              { c: 'cc-1-a1-l999', description: 'A fakename note.', tags: [] }, { c: x.c + 'x', rule: 'digits' }, 'stray'] });
  const s = (await db.query(`select samples from public.photo_ai_batches where id = $1`, [o.ledger_id])).rows[0].samples;
  say('samples:', JSON.stringify(s));
  assert.deepEqual(s, [{ c: x.c, description: text, tags: ['roof'] }, { c: y.c, rule: 'not used' },
                       { c: 'cc-1-a1-l999', rule: 'not used' }, { c: x.c + 'x', rule: 'digits' }]);
});
