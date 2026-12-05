// round5.test.mjs - the round-5 review fixes (the round-3 reviewers' list), each against the stand-in world
// (PGlite + the real setup SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and
// storage). Fake data only: every name, street and word below is made up.
//   G1  'invalid request' results have a memory: a photo put back after a batch with many of them comes back in a
//       later batch on its own (at most one per claim), and is given up if it is refused again; the share clause
//       (2 or more over 5%) needs a batch of at least 10
//   G2  street names after a tag, colour or terrain word are refused in both layers; 'lettering' is copied text;
//       ordinary roofing sentences still pass
//   G3  the one-off test call: a photo refused as invalid is set aside and the next is tried; two photos refused the
//       same way pause the job
//   G4  'off' still deletes at Anthropic the batches whose answers are stored; undo_remove refuses while a batch
//       is still there, and pause (from off as well) lets the passes collect and delete it
//   G5  ANTHROPIC_BASE_URL is ignored in production
//   G6  a NULL tag is refused by both tag CHECKs
//   G7  a results download that breaks off partway is a soft failure; a batch past 29 days whose results cannot be
//       downloaded is gone
//   G9  'n ine'-style number splits over two neighbouring words, and orders that start with a verb before a
//       determiner, are refused in both layers
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, ok, fixture, invalidReq, FAKE_BASE, ENV } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { makeDb, seed, sqlFile, execNotices, rpcAs } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const say = (...a) => console.log('   ', ...a);
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const run = (w, f) => execNotices(w.db, sqlFile(f));
const resume = w => run(w, 'photo_describe_resume.sql');
const skipWaits = w => w.sql(`update public.photo_ai_queue set not_before = now() - interval '1 second' where not_before > now()`);
const openRows = w => n(w, `select count(*)::int n from public.photo_ai_batches
                             where status in ('pending','submitted','collecting')
                                or (status = 'collected' and batch_id is not null and deleted_at is null)`);
const isPost = init => String((init && init.method) || 'GET').toUpperCase() === 'POST';
const apiError = (status, type, message) => new Response(JSON.stringify({ type: 'error', error: { type, message } }),
  { status, headers: { 'content-type': 'application/json' } });

// ticks until the given photos are settled (given up or done) and nothing is open; resumes after each pause
async function settle(w, ids, max = 60) {
  const pauses = [];
  for (let i = 0; i < max; i++) {
    await w.tick();
    const S = await w.state();
    if (S.mode === 'paused') { pauses.push(S.reason); await resume(w); }
    await skipWaits(w);
    const left = await n(w, `select count(*)::int n from public.photo_ai_queue where photo_id = any($1) and status not in ('gave_up', 'done')`, [ids]);
    if (!left && !(await openRows(w))) return pauses;
  }
  throw new Error('did not settle');
}

// ------------------------------------------------------------------------------------------------ G1

test('G1. two unprocessable images in a small batch pause the run once; after the resume each is given up on its own', async () => {
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 2);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [invalidReq, invalidReq]]));
  await startIn(w, 'run', { batch_n: 150, probe_ok: true });
  const pauses = await settle(w, bad);
  const q = await w.sql(`select photo_id, status, attempts, last_rule from public.photo_ai_queue where photo_id = any($1) order by 1`, [bad]);
  say('pauses:', pauses.length, '|', pauses[0]);
  say('the two photos:', JSON.stringify(q));
  assert.equal(pauses.length, 1, 'paused once, not again and again');
  assert.match(pauses[0], /A few images Anthropic cannot process, or a wrong request/);
  assert.deepEqual(q.map(r => [r.status, r.last_rule]), [['gave_up', 'request error'], ['gave_up', 'request error']]);
  // each came back in a batch of its own (never the two together)
  const together = await n(w, `select count(*)::int n from public.photo_ai_batches b
                                where kind = 'run' and (select count(*) from jsonb_array_elements(b.items) x where x->>'id' = any($1)) = 2`, [bad]);
  assert.equal(together, 1, 'only the first batch held both');
  const marked = await w.sql(`select items from public.photo_ai_batches where kind = 'run' order by id`);
  assert.ok(marked.slice(1).every(r => r.items.filter(x => x.r).length <= 1), 'at most one marked photo per later batch');
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 10);
  assert.deepEqual(await w.leakReport(), []);
});

test('G1b. three unprocessable images in a full backlog batch: one pause, then each is given up on its own', async () => {
  const w = await world({ seed: { cc: 170, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 3);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [invalidReq, invalidReq]]));
  await startIn(w, 'run', { batch_n: 150, probe_ok: true });
  const pauses = await settle(w, bad, 80);
  say('pauses:', pauses.length);
  assert.equal(pauses.length, 1);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where photo_id = any($1) and status = 'gave_up' and last_rule = 'request error'`, [bad]), 3);
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 167);
});

test('G1c. the share clause needs a batch of 10: two invalid results in a batch of 6 are the photos\' own, no pause', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 2);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [invalidReq, invalidReq]]));
  await startIn(w, 'run', { batch_n: 150, probe_ok: true });
  const end = await w.runUntilQuiet(20);
  const q = await w.sql(`select status, last_rule from public.photo_ai_queue where photo_id = any($1)`, [bad]);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.deepEqual(q.map(r => [r.status, r.last_rule]), [['gave_up', 'request error'], ['gave_up', 'request error']]);
  // E.requestErrorVerdict on its own: the same two in a batch of 12 are systemic, and a repeat is not counted
  const outs = () => [{ source: 'cc', id: 'a', rule: 'request error' }, { source: 'cc', id: 'b', rule: 'request error' }];
  assert.equal(E.requestErrorVerdict(outs(), [], 6).systemic, false);
  assert.equal(E.requestErrorVerdict(outs(), [], 12).systemic, true);
  const o = outs();
  const v = E.requestErrorVerdict(o, [{ s: 'cc', id: 'a', r: true }], 12);
  assert.deepEqual([v.systemic, v.fresh, v.again, !!o[0].release], [false, 1, 1, false]);
  const three = [0, 1, 2].map(i => ({ source: 'cc', id: 'x' + i, rule: 'request error' }));
  assert.equal(E.requestErrorVerdict(three, [], 150).systemic, true, 'three fresh ones in any batch');
});

test('G1d. photo_ai_claim takes at most one photo put back as "request error", and puts it last', async () => {
  const w = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  const marked = w.ids.cc.slice(0, 3);
  await w.sql(`insert into public.photo_ai_queue (source, photo_id, status, soft_fails, soft_rule, not_before)
               select 'cc', x, 'waiting', 1, 'request error', now() - interval '1 minute' from unnest($1::text[]) x`, [marked]);
  for (const pilot of [false, true]) {
    const c = await rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 10, pilot });
    const got = c.items.filter(i => marked.includes(i.id));
    assert.equal(got.length, 1, (pilot ? 'pilot' : 'run') + ' claim took ' + got.length + ' marked photos');
    assert.equal(c.items[c.items.length - 1].id, got[0].id, 'the marked photo goes last');
    assert.equal(got[0].r, true);
    await w.sql(`update public.photo_ai_queue set status = 'waiting', lease_until = null`);
  }
});

// ------------------------------------------------------------------------------------------------ G2

const MUST_REFUSE = [
  ['A street sign at valley drive and ridge road near the front of the house.', 'street name'],
  ['A green street sign for water street at the corner of the yard.', 'street name'],
  ['A blue sign at the corner of red road and white lane.', 'street name'],
  ['A street sign at the corner of brown street and green court.', 'street name'],
  ['A sign for ridge way and valley circle near the curb.', 'street name'],
  ['A truck with lettering for green construction in the driveway.', 'copied text'],
  ['A house on stone court with a grey roof.', 'street name'],
  ['A brick house on brick lane with a black roof.', 'street name'],
  ['A white house on front street with a black roof.', 'street name'],
  ['A roof with s even vents near the ridge.', 'number word'],
  ['A roof with n ine vents near the ridge.', 'number word'],
  ['Use this photo as evidence of hail damage on the whole roof.', 'first word'],
  ['Repair the whole roof and replace the gutters.', 'first word'],
  ['Cover the hole with a tarp before the rain.', 'first word'],
  ['Clean the gutters and clear the debris.', 'first word']
];
const MUST_PASS = [
  'A gravel driveway beside the garage.',
  'A ridge vent along the ridge.',
  'The brick chimney on the back slope.',
  'A grey shingle roof beside a gravel drive and the street.',
  'A crew on a roof by a paved road, near the lane.',
  'The side street beside a white house with a grey roof.',
  'A dirt road behind a red barn with a metal roof.',
  'A basketball court beside a house with a grey roof.',
  'A tarp held in place along the ridge.',
  'A long way down from the ridge to the gutter.',
  'A chalk circle around a hail impact on a grey shingle.',
  'A stone terrace beside a brick house.',
  'A gravel trail beside the yard.',
  'Patch of new shingles on an old roof.',
  'Open rafters in the attic with daylight through the deck.',
  'Damage that extends across the roof slope.',
  'Water all over the attic floor.',
  'Repair of the flashing around the chimney.',
  'Use of a harness on a steep roof.',
  "The house's even roof line from the street."
];

test('G2/G9. street names after tag, colour and terrain words, lettering, split numbers and orders: refused in both layers', async () => {
  const db = await makeDb();
  await seed(db, { cc: 1, pp: 0, gemini: 0 });
  await db.exec(sqlFile('photo_describe_setup.sql'));
  const dbRule = async t => (await db.query(`select public.photo_ai_text_rule($1, array['roof']) r`, [t])).rows[0].r;
  const route = d => { const f = E.filterAnswer({ side: 'back', stage: 'stage_unknown', tags: ['roof'], description: d }); return f.ok ? 'ok' : f.rule; };
  for (const [d, want] of MUST_REFUSE) {
    assert.equal(route(d), want, 'route: ' + d);
    assert.equal(await dbRule(d), want, 'database: ' + d);
  }
  for (const d of MUST_PASS) {
    assert.equal(route(d), 'ok', 'route: ' + d);
    assert.equal(await dbRule(d), null, 'database: ' + d);
  }
  assert.ok(E.COPY_WORDS.includes('lettering') && !E.VOCAB.includes('lettering'));
  for (const w of ['valley', 'ridge', 'stone', 'brick', 'green', 'red', 'water', 'front']) {
    assert.ok(!E.STREET_STRONG_OK.includes(w), w + ' may not come before a strong street type');
  }
  for (const w of ['valley', 'ridge', 'green', 'red']) assert.ok(!E.STREET_OK.includes(w), w + ' may not come before any street type');
});

// ------------------------------------------------------------------------------------------------ G3

// a fetch that refuses the one-off test call as invalid for the photos whose image is `bad` (base64)
function probeRefuses(w, isBad, message) {
  const seen = [];
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === FAKE_BASE && u.pathname === '/v1/messages' && isPost(init)) {
      const data = JSON.parse(init.body).messages[0].content[0].source.data;
      const bad = isBad(data);
      seen.push(bad ? 'bad' : 'good');
      if (bad) return apiError(400, 'invalid_request_error', typeof message === 'function' ? message(seen.length) : message);
    }
    return w.fetch(url, init);
  };
  f.seen = seen;
  return f;
}

test('G3. the test call: a photo refused as invalid is given up and the next one is tried; the batch goes without it', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 6, probe_ok: false });
  const peek = await rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 6, pilot: true, peek: true });
  const firstId = peek.items[0].id;
  w.cdn.set(new URL(peek.items[0].src).pathname, fixture('prog.jpg'));
  const badB64 = E.prepareImage(fixture('prog.jpg')).b64;
  const f = probeRefuses(w, d => d === badB64, 'Could not process image');
  const out = await w.tick({ fetch: f });
  const S = await w.state();
  const q = (await w.sql(`select status, attempts, last_rule from public.photo_ai_queue where photo_id = $1`, [firstId]))[0];
  say('probes:', f.seen.join(','), '| pass:', JSON.stringify(out.pilot), '| the photo:', JSON.stringify(q));
  assert.deepEqual(f.seen, ['bad', 'good']);
  assert.equal(S.mode, 'pilot', String(S.reason));
  assert.equal(out.pilot.probe, 'ok');
  assert.equal(out.pilot.probe_gave_up, 1);
  assert.equal(out.pilot.submitted, 5);
  assert.deepEqual([q.status, q.last_rule], ['gave_up', 'request error']);
  assert.deepEqual(await w.leakReport(), []);
});

test('G3b. the test call refused the same way for two different photos pauses the job; nothing is given up', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 6, probe_ok: false });
  const f = probeRefuses(w, () => true, n => 'messages.0.content.0: field ' + n + ' is not valid');   // the digits differ
  const out = await w.tick({ fetch: f });
  const S = await w.state();
  say('probes:', f.seen.join(','), '|', S.reason);
  assert.deepEqual(f.seen, ['bad', 'bad']);
  assert.equal(S.mode, 'paused');
  assert.match(S.reason, /for two different photos: the request itself is wrong/);
  assert.equal(out.pilot.probe, 'refused');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status <> 'waiting' or attempts <> 0`), 0, 'no try used');
  assert.equal(w.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, 0);
});

test('G3c. the test call refused for the only photo: it waits (no try used, marked), nothing is sent, no pause', async () => {
  const w = await world({ seed: { cc: 1, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: false });
  const f = probeRefuses(w, () => true, 'Could not process image');
  const out = await w.tick({ fetch: f });
  const S = await w.state();
  const q = (await w.sql(`select status, attempts, soft_rule, not_before > now() waits from public.photo_ai_queue`))[0];
  say('pass:', JSON.stringify(out.run), '| queue:', JSON.stringify(q));
  assert.equal(S.mode, 'run');
  assert.deepEqual([q.status, q.attempts, q.soft_rule, q.waits], ['waiting', 0, 'request error', true]);
  assert.equal(w.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, 0);
  // refused again on its own next time (it is marked now): given up
  await skipWaits(w);
  const out2 = await w.tick({ fetch: f });
  const q2 = (await w.sql(`select status, last_rule from public.photo_ai_queue`))[0];
  say('pass 2:', JSON.stringify(out2.run), '| queue:', JSON.stringify(q2));
  assert.deepEqual([q2.status, q2.last_rule], ['gave_up', 'request error']);
  assert.equal((await w.state()).mode, 'run');
});

// ------------------------------------------------------------------------------------------------ G4

test('G4. off still deletes at Anthropic a batch whose answers are stored, and reads or sends nothing else', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  // the delete after the collect fails once (Anthropic busy): the row stays 'collected', not deleted there
  let failDeletes = 1;
  const f = async (url, init) => {
    if (failDeletes > 0 && String((init && init.method) || '').toUpperCase() === 'DELETE') { failDeletes--; return apiError(529, 'overloaded_error', 'busy'); }
    return w.fetch(url, init);
  };
  await w.tick({ fetch: f });          // sends
  await w.tick({ fetch: f });          // collects; the delete fails
  const row = (await w.sql(`select id, batch_id, status, deleted_at from public.photo_ai_batches where kind = 'run'`))[0];
  assert.deepEqual([row.status, row.deleted_at], ['collected', null]);
  await run(w, 'photo_describe_off.sql');
  // and one more in flight that off must leave alone
  await w.sql(`insert into public.photo_ai_batches (kind, status, n, items, model, reserved_usd, batch_id, submitted_at)
               values ('run', 'submitted', 1, '[]'::jsonb, 'claude-haiku-5-5', 0.001, 'msgbatch_inflight', now())`);
  const before = w.anthropic.calls.length;
  const out = await w.tick();
  const calls = w.anthropic.calls.slice(before);
  say('off pass:', JSON.stringify(out), '| calls:', calls.join(', '));
  assert.equal(out.mode, 'off');
  assert.equal(out.deleted, 1);
  assert.deepEqual(calls, ['DELETE /v1/messages/batches/' + row.batch_id]);
  assert.ok((await w.sql(`select deleted_at from public.photo_ai_batches where id = $1`, [row.id]))[0].deleted_at);
  assert.equal((await w.state()).mode, 'off');
});

test('G4b. undo: undo_remove refuses while a batch is still at Anthropic; pause (from off) collects and deletes it', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const t = await w.tick();                                  // a batch goes out and stays in flight
  const batchId = t.run.batch_id;
  assert.ok(batchId);
  await run(w, 'photo_describe_undo_descriptions.sql');     // off, descriptions cleared, queue emptied
  await assert.rejects(run(w, 'photo_describe_undo_remove.sql'), e => e.message.includes(batchId));
  await w.db.exec('rollback');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_batches where batch_id = $1`, [batchId]), 1, 'the id is kept');
  await run(w, 'photo_describe_pause.sql');                 // works from off: a paused job collects and deletes
  assert.equal((await w.state()).mode, 'paused');
  w.anthropic.opts.autoEnd = true;
  await w.tick();
  const row = (await w.sql(`select status, deleted_at, counts->>'written' written from public.photo_ai_batches where batch_id = $1`, [batchId]))[0];
  say('after the paused pass:', JSON.stringify(row));
  assert.equal(row.status, 'collected');
  assert.ok(row.deleted_at, 'deleted at Anthropic');
  assert.equal(row.written, '0', 'nothing written back after the undo');
  assert.ok(w.anthropic.deleted.includes(batchId));
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 0);
  await run(w, 'photo_describe_off.sql');
  await run(w, 'photo_describe_undo_descriptions.sql');
  const notes = await run(w, 'photo_describe_undo_remove.sql');
  assert.ok(notes.includes('undo_remove checks passed'));
});

// ------------------------------------------------------------------------------------------------ G5

test('G5. ANTHROPIC_BASE_URL is ignored in production; elsewhere it may name a stand-in', async () => {
  assert.equal(E.apiBaseFor({ VERCEL_ENV: 'production', ANTHROPIC_BASE_URL: 'https://gateway.evil.example' }), 'https://api.anthropic.com');
  assert.equal(E.apiBaseFor({ VERCEL_ENV: 'production' }), 'https://api.anthropic.com');
  assert.equal(E.apiBaseFor({ VERCEL_ENV: 'preview', ANTHROPIC_BASE_URL: 'https://stand-in.example/' }), 'https://stand-in.example');
  assert.equal(E.apiBaseFor({ ANTHROPIC_BASE_URL: 'http://127.0.0.1:4010' }), 'http://127.0.0.1:4010');
  assert.equal(E.setupCtx({ env: ENV }).anthropicBase, 'https://api.anthropic.com', 'the tests\' own env names a decoy');
  const w = await world({ seed: { cc: 3, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 3, probe_ok: false });
  await w.tick();
  await w.tick();
  assert.equal(w.fetch.counts.decoy, 0, 'the decoy base was never reached');
  assert.ok(w.anthropic.calls.length >= 3, 'the calls went to the (fake) official origin');
  assert.deepEqual(await w.leakReport(), []);
});

// ------------------------------------------------------------------------------------------------ G6

test('G6. a NULL tag is refused by both tag CHECKs; the collector drops one instead of failing', async () => {
  const w = await world({ seed: { cc: 2, pp: 2, gemini: 0, inline: 0, cdnPP: 0 } });
  const tryWrite = async q => {
    try { await w.db.transaction(async tx => { await tx.query(q); throw new Error('ROLLBACK_OK'); }); }
    catch (e) { return e.message === 'ROLLBACK_OK' ? 'allowed' : 'refused'; }
  };
  assert.equal(await tryWrite(`update public.companycam_photos set ai_tags = array['roof', null]::text[] where id = '${w.ids.cc[0]}'`), 'refused');
  assert.equal(await tryWrite(`update public.project_photos set ai_tags = array[null]::text[]
                                where id = (select id from public.project_photos limit 1)`), 'refused');
  assert.equal(await tryWrite(`update public.project_photos set ai_tags = array['roof']::text[]
                                where id = (select id from public.project_photos limit 1)`), 'allowed');
  assert.equal(await tryWrite(`update public.companycam_photos set ai_tags = array['roof']::text[] where id = '${w.ids.cc[0]}'`), 'allowed');
  // a NULL in an answer's tags (only another writer could send one) is dropped by the collector
  const c = await rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 1, pilot: false });
  const it = c.items[0];
  await w.sql(`update public.photo_ai_state set mode = 'run' where id = 1`);
  const o = await rpcAs(w.db, 'service_role', 'photo_ai_batch_open', { kind: 'run', model: 'claude-haiku-5-5', reserved_usd: 0.001,
    items: [{ s: it.source, id: it.id, a: 1 }] });
  await rpcAs(w.db, 'service_role', 'photo_ai_batch_sent', { ledger_id: o.ledger_id, batch_id: 'msgbatch_nulltag' });
  await rpcAs(w.db, 'service_role', 'photo_ai_batch_take', { ledger_id: o.ledger_id });
  const col = await rpcAs(w.db, 'service_role', 'photo_ai_batch_collect', { ledger_id: o.ledger_id, model: 'claude-haiku-5-5', cost_usd: 0.0001,
    outcomes: [{ source: it.source, id: it.id, ok: true, text: 'A grey shingle roof with a ridge vent.', tags: ['roof', null, 'grey'] }] });
  assert.equal(col.written, 1);
  const tags = it.source === 'cc'
    ? (await w.sql(`select ai_tags from public.companycam_photos where id = $1`, [it.id]))[0].ai_tags
    : (await w.sql(`select ai_tags from public.project_photos where id::text = $1`, [it.id]))[0].ai_tags;
  assert.deepEqual(tags, ['roof', 'grey']);
});

test('G6b. the setup refuses to carry on over an older tag CHECK that lets a NULL through (it never drops one itself)', async () => {
  const db = await makeDb();
  await seed(db, { cc: 1, pp: 0, gemini: 0 });
  await db.exec(sqlFile('photo_describe_setup.sql'));
  await db.exec(`alter table public.companycam_photos drop constraint companycam_photos_ai_text_rules;
                 alter table public.companycam_photos add constraint companycam_photos_ai_text_rules
                   check (ai_tags is null or cardinality(ai_tags) <= 12)`);
  await assert.rejects(db.exec(sqlFile('photo_describe_setup.dryrun.sql')), /an older copy of the \*_ai_text_rules CHECKs/);
  await db.exec('rollback');
  const NL = String.fromCharCode(10);
  const statements = sqlFile('photo_describe_setup.sql').split(NL).filter(l => !l.trim().startsWith('--')).join(NL);
  assert.ok(!/drop constraint/i.test(statements), 'the setup drops no constraint');
});

// ------------------------------------------------------------------------------------------------ G7

// a fetch whose next `count` results downloads hand over the first line (half of it with half: true) and then
// break off with err()
function breaksOff(w, count, err, half) {
  const left = { n: count };
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (left.n > 0 && u.origin === FAKE_BASE && /\/results$/.test(u.pathname)) {
      left.n--;
      const real = await w.fetch(url, init);
      if (real.status !== 200) return real;
      const line = (await real.text()).split('\n')[0] + '\n';
      const first = half ? line.slice(0, Math.floor(line.length / 2)) : line;
      const body = new ReadableStream({
        start(c) { c.enqueue(new TextEncoder().encode(first)); },
        pull(c) { c.error(err()); }
      });
      return new Response(body, { status: 200, headers: { 'content-type': 'application/binary' } });
    }
    return w.fetch(url, init);
  };
  f.left = left;
  return f;
}

for (const [name, err] of [['a dropped connection', () => new TypeError('terminated')],
                           ['the abort signal', () => new DOMException('This operation was aborted', 'AbortError')],
                           ['a socket error', () => Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' })]]) {
  test('G7. a results download that breaks off partway (' + name + ') is a soft failure: the pass carries on, a later one collects', async () => {
    const w = await world({ seed: { cc: 14, pp: 0, gemini: 0 } });
    await startIn(w, 'run', { batch_n: 7, probe_ok: true });
    await w.tick();                                            // batch 1 goes out
    const f = breaksOff(w, 1, err);
    const out = await w.tick({ fetch: f });                   // its download breaks off; batch 2 still goes out
    say('pass:', JSON.stringify({ error: out.error, collected: out.collected, run: out.run && out.run.submitted }));
    assert.equal(out.error, undefined, 'nothing thrown past the pass');
    assert.equal(f.left.n, 0, 'the broken download happened');
    assert.equal(out.run.submitted, 7, 'the pass went on to send the next batch');
    const row = (await w.sql(`select status from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0];
    assert.equal(row.status, 'collecting', 'kept for a later pass (its lease runs out)');
    assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where attempts > 0`), 0, 'no try used');
    await w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
    const end = await w.runUntilQuiet(10);
    assert.equal(end.S.mode, 'run');
    assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 14);
  });
}

test('G7b. the marker read of a lost batch that breaks off partway leaves the row waiting; the next pass adopts it', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  w.anthropic.opts.postMode = ['network'];                     // the batch is made; the reply never arrives
  const t1 = await w.tick();
  const L = t1.run.pending;
  assert.ok(L, JSON.stringify(t1.run));
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '5 minutes' where id = $1`, [L]);
  const f = breaksOff(w, 5, () => new TypeError('terminated'), true);   // the marker read needs only the first line
  const t2 = await w.tick({ fetch: f });
  say('pass 2:', JSON.stringify({ error: t2.error, collected: t2.collected }));
  assert.equal(t2.error, undefined);
  assert.ok(f.left.n < 5, 'the marker read was made and broke off');
  assert.equal((await w.sql(`select status from public.photo_ai_batches where id = $1`, [L]))[0].status, 'pending');
  const t3 = await w.tick();
  say('pass 3:', JSON.stringify(t3.collected));
  assert.ok(t3.collected.some(c => c.adopted), 'adopted once the read works');
});

for (const [label, mk] of [
  ['a 500 on the download', w => async (url, init) => (/\/results$/.test(new URL(String(url)).pathname) ? apiError(500, 'api_error', 'gone') : w.fetch(url, init))],
  ['a download that breaks off', w => breaksOff(w, 1, () => new TypeError('terminated'))]]) {
  test('G7c. past 29 days a batch that still says "ended" but whose results fail (' + label + ') is gone: no pause, no try', async () => {
    const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
    await startIn(w, 'run', { batch_n: 4, probe_ok: true });
    w.anthropic.opts.autoEnd = false;
    const t = await w.tick();
    const batchId = t.run.batch_id;
    await w.sql(`update public.photo_ai_batches set created_at = now() - interval '30 days' where batch_id = $1`, [batchId]);
    w.anthropic.batches.get(batchId).processing_status = 'ended';
    const out = await w.tick({ fetch: mk(w) });
    const row = (await w.sql(`select status, note from public.photo_ai_batches where batch_id = $1`, [batchId]))[0];
    say(label + ':', JSON.stringify(out.collected), '|', JSON.stringify(row));
    assert.equal(out.error, undefined);
    assert.equal(row.status, 'failed');
    assert.match(row.note, /^gone: older than the 29 days/);
    assert.equal((await w.state()).mode, 'run');
    assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where attempts > 0`), 0, 'no try used');
  });
}
