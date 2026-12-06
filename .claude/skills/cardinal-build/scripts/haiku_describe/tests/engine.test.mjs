// engine.test.mjs - the whole job against a MOCKED Anthropic API, a stand-in database (PGlite with the real
// setup SQL) and fake image hosts. Each test builds its own world.
// Round 7 (closed choices): the free-text tests 3 (banned word), 4 (digits), 5 (bad tags) and J (job address) were
// retired with the text filters they tested - the model writes no text; 3 and 4 now test answers outside the lists
// and random valid answers, P tests the image-refusal rule, S1-S3 the image sources.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, GOOD_TEXT, ok, errored1, errored2, expired, canceled, invalidReq, badRequest, fixture } from './lib/fakes.mjs';
import { rpcAs, sqlFile, execNotices, addCcCopy, addStudioCopy } from './lib/db.mjs';
import { WT } from './lib/paths.mjs';

const C = await import(WT + '/api/_describe_choices.js');

const PER_REQ = 0.5 * (2222 * 0.10 + 60 * 0.50) / 1e6;     // what the fake's usage costs at the batch price
const PROBE = (2222 * 0.10 + 60 * 0.50) / 1e6;             // the one standard-price test call
const near = (a, b, eps = 2e-6) => Math.abs(Number(a) - Number(b)) <= eps;
const say = (...a) => console.log('   ', ...a);

async function described(w) {
  return (await w.sql(`select (select count(*) from public.companycam_photos where ai_model is not null)::int cc,
                              (select count(*) from public.project_photos where ai_model is not null)::int pp`))[0];
}
async function spent(w) {
  return Number((await w.sql(`select coalesce(sum(cost_usd),0) s from public.photo_ai_batches where status = 'collected'`))[0].s);
}
const key = (s, id) => s + '-' + id;

test('1. success: dry run -> pilot -> gate -> full run; only the description columns change; nothing leaks', async () => {
  const w = await world();
  // a pilot of ten: the gate needs at least ten stored answers (the whole spread of this small world: 3 jobs + 7 projects)
  await w.sql(`update public.photo_ai_state set pilot_n = 10, batch_n = 10 where id = 1`);
  assert.ok(w.setupNotices.includes('photo_describe checks passed'));
  const before = await w.fingerprints();

  const t1 = await w.tick();
  assert.equal(t1.mode, 'dry_run');
  say('dry run report:', JSON.stringify(t1.dry_run));
  assert.equal(t1.dry_run.read_ok, 10);
  assert.equal(t1.dry_run.metadata_leaks, 0);
  assert.equal(t1.dry_run.sent_to_anthropic, 0);
  assert.equal(t1.dry_run.assumed.prompt_cache, '1h');
  assert.equal(t1.dry_run.assumed.prompt_cache_can_apply, 'unlikely');
  assert.equal(w.anthropic.calls.length, 0, 'the dry run must send nothing to Anthropic');
  assert.equal((await w.state()).mode, 'pilot');

  const t2 = await w.tick();
  say('pilot submit:', JSON.stringify(t2.pilot));
  assert.equal(t2.pilot.submitted, 10);
  assert.equal(t2.pilot.probe, 'ok');
  assert.equal(w.anthropic.probes, 1);
  // the fixed system prompt is marked for the prompt cache (one hour by default); the image and the user text are not
  const sys = w.anthropic.lastParams.system;
  assert.ok(Array.isArray(sys) && sys.length === 1);
  assert.deepEqual(sys[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.equal(JSON.stringify(w.anthropic.lastParams.messages).includes('cache_control'), false);

  const t3 = await w.tick();
  say('pilot gate:', JSON.stringify(t3.pilot.gate));
  assert.equal(t3.collected[0].written, 10);
  assert.equal(t3.pilot.gate.passed, true);
  assert.equal(t3.pilot.gate.next, 'run');
  assert.equal(t3.pilot.gate.parse_rate, 1);
  assert.equal(t3.pilot.gate.unsure_share, 0);
  assert.ok(t3.pilot.gate.per_photo_usd > 0);
  assert.equal(t3.pilot.gate.prompt_cache.ttl, '1h');
  assert.equal(t3.pilot.gate.stored_needed, 10);
  // the fake Anthropic reports no cache use: the report says plainly that the cache did not apply
  assert.equal(t3.pilot.gate.prompt_cache.applied, false);
  assert.match(t3.pilot.gate.prompt_cache.note, /^the cache did not apply/);

  const end = await w.runUntilQuiet();
  say('settled after', end.ticks, 'more ticks; spent', end.S.spent_usd);
  const d = await described(w);
  assert.deepEqual(d, { cc: 30, pp: 6 });
  assert.equal(await w.fingerprints(), before, 'a column outside the description columns changed');

  // the July Gemini captions were replaced, and kept in the backup for undo
  const gem = await w.sql(`select c.ai_description, b.ai_description as old from public.companycam_photos c
                            join public.photo_ai_gemini_backup b on b.id = c.id order by c.id`);
  assert.equal(gem.length, 3);
  for (const g of gem) { assert.equal(g.ai_description, GOOD_TEXT); assert.match(g.old, /^Gemini caption/); }

  // what is stored: the model's choices (in list order) and the sentence built from them, nothing else
  const rows = await w.sql(`select ai_description, ai_choices from public.companycam_photos limit 1`);
  assert.deepEqual(rows[0].ai_choices, C.normalizeChoices(GOOD).choices);
  assert.equal(rows[0].ai_description, 'Ground view of a roof, finished work: no damage seen; shingles and porch roof at the front; black asphalt shingles.');

  for (const [k, n] of w.anthropic.sentPerPhoto) assert.equal(n, 1, k + ' sent ' + n + ' times');
  assert.equal(w.anthropic.sentPerPhoto.size, 36);
  assert.equal(w.anthropic.batches.size, 0, 'every batch deleted at Anthropic after collection');

  const s = await spent(w);
  say('measured cost', s.toFixed(6), 'expected', (36 * PER_REQ + PROBE).toFixed(6));
  assert.ok(near(s, 36 * PER_REQ + PROBE, 1e-5));
  assert.deepEqual(await w.leakReport(), []);
});

test('2. errored / expired / canceled come back with no try used (a wait instead); missing uses a try; an image refused or a request refused is final; not billed', async () => {
  const w = await world({ seed: { cc: 30, pp: 0 }, anthropic: { bySend: true } });
  await startIn(w, 'run', { batch_n: 30, probe_ok: true });
  const [A, B, C1, D, E1, F, G, H, I] = w.ids.cc;
  const always = r => Array(14).fill(r);
  w.anthropic.opts.script = {
    [key('cc', A)]: [errored1, ok()], [key('cc', B)]: [errored2, ok()], [key('cc', C1)]: [expired, ok()],
    [key('cc', D)]: [canceled, ok()], [key('cc', E1)]: always(errored1), [key('cc', F)]: always(expired),
    [key('cc', G)]: ['MISSING', ok()], [key('cc', H)]: [invalidReq, ok()], [key('cc', I)]: [badRequest, ok()]
  };
  // the first batch: the four that Anthropic did not complete wait 15 minutes, with no try used.
  // Round 12: G's line is missing from Anthropic's own file, so each download of that batch comes down short. A short
  // file is a failed download (nothing booked, no try used) until the very same one has come down 3 times in a row:
  // then the batch is settled, G uses a try ('no result') and is booked at its reserved worst case
  const expireLease = () => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
  await w.tick(); await w.tick();
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_queue where attempts > 0 or soft_fails > 0`))[0].n, 0,
               'a short download uses no try and books nothing');
  assert.ok(near(await spent(w), 0));
  await expireLease(); await w.tick();
  await expireLease(); await w.tick();
  const first = (await w.sql(`select status, reserved_usd, n, (counts->>'no_result')::int no_result, (counts->>'no_result_usd')::float8 no_result_usd
                                from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0];
  say('the first batch, settled:', JSON.stringify(first));
  assert.deepEqual([first.status, first.no_result], ['collected', 1]);
  const gShare = Math.round(Number(first.reserved_usd) / Number(first.n) * 1e8) / 1e8;
  assert.ok(near(first.no_result_usd, gShare, 1e-9));
  const q1 = Object.fromEntries((await w.sql(`select photo_id, status, attempts, soft_fails, soft_rule, last_rule,
      not_before > now() + interval '14 minutes' as waits from public.photo_ai_queue`)).map(r => [r.photo_id, r]));
  say('after the first batch:', JSON.stringify([A, C1, D, G, H, I].map(x => q1[x])));
  for (const [x, rule] of [[A, 'server error'], [B, 'server error'], [C1, 'expired'], [D, 'canceled']]) {
    assert.deepEqual([q1[x].status, q1[x].attempts, q1[x].soft_fails, q1[x].soft_rule, q1[x].waits], ['waiting', 0, 1, rule, true], x);
  }
  assert.deepEqual([q1[G].attempts, q1[G].soft_fails], [1, 0], 'no result at all uses a try');
  assert.deepEqual([q1[H].status, q1[H].attempts, q1[H].last_rule], ['gave_up', 1, 'image unreadable'], 'an image Anthropic cannot process is final for that photo');
  assert.deepEqual([q1[I].status, q1[I].attempts, q1[I].last_rule], ['gave_up', 1, 'request error'], 'one invalid request is final for that photo');
  assert.equal((await w.state()).mode, 'run', '9 of 30 bad results do not pause the job');

  const end = await w.runUntilQuiet(120);
  const rows = await w.sql(`select id, ai_model is not null as done from public.companycam_photos`);
  const done = new Set(rows.filter(r => r.done).map(r => r.id));
  for (const x of [A, B, C1, D, G]) assert.ok(done.has(x), x + ' should be described when sent again');
  for (const x of [E1, F, H, I]) assert.ok(!done.has(x), x + ' must not be described');
  const q = await w.sql(`select photo_id, status, attempts, last_rule from public.photo_ai_queue where status <> 'done' order by photo_id`);
  say('queue after:', JSON.stringify(q), '| waits skipped:', end.waitsSkipped);
  assert.deepEqual(q.map(r => [r.photo_id, r.status, r.attempts, r.last_rule]),
    [[E1, 'gave_up', 2, 'server error'], [F, 'gave_up', 2, 'expired'], [H, 'gave_up', 1, 'image unreadable'], [I, 'gave_up', 1, 'request error']]);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', A)), 2);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', H)), 1, 'an image refused is not sent again');
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', I)), 1, 'an invalid request is not sent again');
  // six soft failures in a row use one try: two tries = twelve sends, then given up
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', E1)), 12);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', F)), 12);
  assert.equal(w.anthropic.retryTexts.length, 0, 'a request is always resent as it was: there is no retry text');
  // billed only for succeeded answers: 21 in the first batch, then A, B, C, D and G; and G's missing line in the first
  // batch at its reserved worst case (round 12: it may have been billed)
  const s = await spent(w);
  say('cost', s.toFixed(7), 'for', 26, 'succeeded answers and one missing line');
  assert.ok(near(s, 26 * PER_REQ + gShare));
  assert.equal(end.S.gave_up, 4);
  assert.deepEqual(await w.leakReport(), []);
});

test('2b. a run batch that mostly errors pauses the job; many invalid requests of one kind (request error, image unreadable) put the photos back with no try used and pause', async () => {
  // (a) every request of a 12-photo run batch is overloaded: nothing uses a try, the job pauses with the count and
  //     what the collector did (round 8: from its own counts)
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 12, probe_ok: true });
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(id => [key('cc', id), [errored2, errored2]]));
  const r = await w.runUntilQuiet();
  say('(a)', r.S.mode, '|', r.S.reason);
  assert.equal(r.S.mode, 'paused');
  assert.equal(r.S.resume_mode, 'run');
  assert.match(r.S.reason, /^run batch: 12 of 12 requests errored, expired or were canceled \(overloaded_error\); in this batch 12 went back with no try used, 0 were given up$/);
  const qa = (await w.sql(`select count(*)::int n from public.photo_ai_queue where attempts = 0 and status = 'waiting' and soft_fails = 1`))[0].n;
  assert.equal(qa, 12);
  assert.ok(near(await spent(w), 0));

  // (b) four invalid requests that are not about the image: the request is wrong, not the photos - none uses a try,
  //     the job pauses
  const w2 = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await startIn(w2, 'run', { batch_n: 20, probe_ok: true });
  const bad = w2.ids.cc.slice(0, 4);
  w2.anthropic.opts.script = Object.fromEntries(bad.map(id => [key('cc', id), [badRequest, badRequest]]));
  const r2 = await w2.runUntilQuiet();
  say('(b)', r2.S.mode, '|', r2.S.reason);
  assert.equal(r2.S.mode, 'paused');
  assert.match(r2.S.reason, /^run batch: 4 of 20 requests were refused as invalid \(4 request error\)\. So many at once points at the request .*in this batch 4 went back with no try used, 0 were given up/);
  const qb = await w2.sql(`select status, attempts, soft_fails, soft_rule from public.photo_ai_queue where photo_id = any($1) order by photo_id`, [bad]);
  assert.deepEqual(qb.map(x => [x.status, x.attempts, x.soft_fails, x.soft_rule]), Array(4).fill(['waiting', 0, 1, 'request error']));
  assert.deepEqual(await w2.leakReport(), []);

  // (c) four images Anthropic could not process in the same kind of batch (round 8): so many at once may be the way
  //     the images are sent, not the photos - they go back with no try used (marked 'image unreadable') and the job
  //     pauses saying so; nothing is given up
  const w3 = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await startIn(w3, 'run', { batch_n: 20, probe_ok: true });
  const unreadable = w3.ids.cc.slice(0, 4);
  w3.anthropic.opts.script = Object.fromEntries(unreadable.map(id => [key('cc', id), [invalidReq, invalidReq]]));
  const r3 = await w3.runUntilQuiet();
  say('(c)', r3.S.mode, '|', r3.S.reason);
  assert.equal(r3.S.mode, 'paused');
  assert.match(r3.S.reason, /^run batch: 4 of 20 requests were refused as invalid \(4 image unreadable\)\..*in this batch 4 went back with no try used, 0 were given up/);
  const qc = await w3.sql(`select status, attempts, soft_rule from public.photo_ai_queue where photo_id = any($1)`, [unreadable]);
  assert.deepEqual(qc.map(x => [x.status, x.attempts, x.soft_rule]), Array(4).fill(['waiting', 0, 'image unreadable']));
  assert.deepEqual(await described(w3), { cc: 16, pp: 0 });
});

test('3. an answer outside the lists is retried once; a second one stores nothing; a refusal is final; letter case and order are mended', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const [X, Y, Z, V, U] = w.ids.cc;
  const with_ = o => ok(Object.assign({}, GOOD, o));
  w.anthropic.opts.script = {
    // a code not in its list (a structured output keeps to the enum; the route does not trust that)
    [key('cc', X)]: [with_({ view: 'street_view' }), ok()],
    // not JSON, then a field missing: nothing stored, both tries used
    [key('cc', Y)]: [ok('A sign says hello'), ok(Object.fromEntries(Object.entries(GOOD).filter(([k]) => k !== 'weather')))],
    [key('cc', Z)]: [ok(GOOD, { stop_reason: 'refusal' })],
    // capitals, spaces, a list out of order, a code twice, more than the cap, 'none_seen' beside a real condition
    [key('cc', V)]: [with_({ view: 'Close Up', parts: ['Ridge', 'shingles', 'ridge', 'gutter', 'fascia', 'soffit'],
                             conditions: ['none_seen', 'granule_loss'] })],
    // cut off at max_tokens: retried
    [key('cc', U)]: [ok('{"subject": "ro', { stop_reason: 'max_tokens' }), ok()]
  };
  await w.runUntilQuiet();
  const r = Object.fromEntries((await w.sql(`select id, ai_description, ai_choices from public.companycam_photos`)).map(x => [x.id, x]));
  assert.equal(r[X].ai_description, GOOD_TEXT);
  assert.equal(r[Y].ai_description, null);
  assert.equal(r[Z].ai_description, null);
  assert.equal(r[U].ai_description, GOOD_TEXT);
  // the model's order is kept for the cap (the first four it named), then the list order is stored
  assert.deepEqual(r[V].ai_choices.parts, ['shingles', 'ridge', 'gutter', 'fascia']);
  assert.deepEqual(r[V].ai_choices.conditions, ['granule_loss']);
  assert.equal(r[V].ai_choices.view, 'close_up');
  assert.equal(r[V].ai_description, 'Close-up of a roof, finished work: granule loss at the front; shingles, ridge, gutter and fascia; black asphalt shingles.');
  assert.equal(w.anthropic.retryTexts.length, 0, 'the retry is the same request: no text of the first answer goes back');
  const q = Object.fromEntries((await w.sql(`select photo_id, status, attempts, last_rule from public.photo_ai_queue`)).map(x => [x.photo_id, x]));
  assert.deepEqual([q[Y].status, q[Y].attempts, q[Y].last_rule], ['gave_up', 2, 'malformed']);
  assert.deepEqual([q[Z].status, q[Z].attempts, q[Z].last_rule], ['gave_up', 1, 'refused']);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', Z)), 1, 'a refusal is not sent again');
  // nothing the model could write reached the database: every stored sentence is one built from the lists
  const stored = await w.sql(`select ai_description, ai_choices from public.companycam_photos where ai_model is not null`);
  for (const s of stored) assert.equal(s.ai_description, C.buildSentence(s.ai_choices));
  assert.doesNotMatch(JSON.stringify(stored), /hello|sign says/i);
});

test('4. every valid answer is stored: random answers from the lists all build a sentence the database accepts (no refusals)', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 40, probe_ok: true });
  let seed = 7;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const answers = {};
  for (const id of w.ids.cc) {
    const a = {};
    for (const f of C.ONE_FIELDS) a[f] = C.CODES[f][rnd(C.CODES[f].length)];
    for (const f of C.MANY_FIELDS) {
      a[f] = [];
      for (let i = rnd(C.CAPS[f] + 2); i > 0; i--) a[f].push(C.CODES[f][rnd(C.CODES[f].length)]);
    }
    answers[id] = a;
  }
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(id => [key('cc', id), [ok(answers[id])]]));
  await w.runUntilQuiet();
  const rows = await w.sql(`select id, ai_description, ai_choices from public.companycam_photos`);
  for (const r of rows) {
    const n = C.normalizeChoices(answers[r.id]);
    assert.ok(n.ok);
    assert.deepEqual(r.ai_choices, n.choices, r.id);
    assert.equal(r.ai_description, C.buildSentence(n.choices), r.id);
    assert.doesNotMatch(r.ai_description, /[0-9]/);
  }
  const led = await w.sql(`select counts from public.photo_ai_batches where kind = 'run'`);
  assert.equal(led.reduce((t, l) => t + Number(l.counts.database_refused || 0), 0), 0, 'the database refused none of them');
  say('three of the sentences:', rows.slice(0, 3).map(r => r.ai_description).join(' | '));
});

test('6. crash and resume: a lost POST reply, a batch never created, a crash mid-collect, a crash before the ledger', async () => {
  const w = await world({ seed: { cc: 40, pp: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const before = await w.fingerprints();

  // (a) the POST reached Anthropic but the reply was lost: the ledger row stays 'pending'
  w.anthropic.opts.postMode = ['network'];
  const a = await w.tick();
  say('(a) lost reply:', JSON.stringify(a.run));
  assert.ok(a.run.pending);
  await w.tick();                                       // too young to look for: nothing happens
  assert.equal((await w.sql(`select status from public.photo_ai_batches where id = $1`, [a.run.pending]))[0].status, 'pending');
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '5 minutes' where id = $1`, [a.run.pending]);
  const a2 = await w.tick();
  say('(a) adopted:', JSON.stringify(a2.collected));
  assert.ok(a2.collected.some(c => c.adopted));

  // (b) the POST never reached Anthropic: after 30 minutes the row is given up as lost, its photos with no try used.
  //     Round 7: they stay with the lost row while it is watched (26 hours: its batch may still turn up), so they are
  //     not sent again before then; round 21: after that they stay held until a person resumes (the set-aside rule)
  w.anthropic.opts.postMode = ['networkNoCreate'];
  const b = await w.tick();
  assert.ok(b.run.pending);
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '31 minutes' where id = $1`, [b.run.pending]);
  const b2 = await w.tick();
  say('(b) given back:', JSON.stringify(b2.collected));
  assert.ok(b2.collected.some(c => c.lost));
  const held = await w.sql(`select photo_id, status, attempts from public.photo_ai_queue where ledger_id = $1`, [b.run.pending]);
  assert.equal(held.length, 6);
  for (const h of held) assert.deepEqual([h.status, h.attempts], ['waiting', 0]);
  const inWork = (await w.sql(`select count(*)::int n from public.photo_ai_work where photo_id = any($1)`, [held.map(h => h.photo_id)]))[0].n;
  assert.equal(inWork, 0, 'the photos of a watched lost row are not in the work list');
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '27 hours' where id = $1`, [b.run.pending]);
  const still = (await w.sql(`select count(*)::int n from public.photo_ai_work where photo_id = any($1)`, [held.map(h => h.photo_id)]))[0].n;
  assert.equal(still, 0, 'after the 26-hour watch they are still held (round 21)');
  assert.deepEqual((await w.state()).held.ledger_ids.map(Number), [Number(b.run.pending)], 'listed as held');
  await w.set({ expect_mode: 'run', mode: 'paused', resume_mode: 'run', reason: 'held' });
  await w.set({ expect_mode: 'paused', mode: 'run', resume_mode: null, reason: null, clear_hold: true, updated_by: 'admin' });
  const back = (await w.sql(`select count(*)::int n from public.photo_ai_work where photo_id = any($1)`, [held.map(h => h.photo_id)]))[0].n;
  assert.equal(back, 6, 'after a resume they are in the work list again');

  // (c) the collector dies after taking a batch: the lease runs out and the next collector finishes it once
  await w.tick();
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_batches where status = 'submitted'`))[0].n, 1,
    'a batch is waiting to be collected when the collector dies');
  const faults = { photo_ai_batch_collect: 1 };
  const w2fetch = (await import('./lib/fakes.mjs')).makeFetch({ db: w.db, anthropic: w.anthropic, cdn: w.cdn, storage: w.storage, rpcFaults: faults });
  const E = w.E;
  const env = (await import('./lib/fakes.mjs')).ENV;
  const crashed = await E.tick({ fetch: w2fetch, env });
  say('(c) crashed tick:', JSON.stringify({ error: crashed.error }));
  assert.match(String(crashed.error), /database 500 on photo_ai_batch_collect/);
  const stuck = await w.sql(`select id from public.photo_ai_batches where status = 'collecting'`);
  assert.equal(stuck.length, 1);
  await w.tick();                                       // lease still held: left alone
  assert.equal((await w.sql(`select status from public.photo_ai_batches where id = $1`, [stuck[0].id]))[0].status, 'collecting');
  await w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where id = $1`, [stuck[0].id]);

  // (d) the pass dies between claiming photos and writing the ledger row: the claims run out after 15 minutes
  const faults2 = { photo_ai_batch_open: 1 };
  const w3fetch = (await import('./lib/fakes.mjs')).makeFetch({ db: w.db, anthropic: w.anthropic, cdn: w.cdn, storage: w.storage, rpcFaults: faults2 });
  const d = await E.tick({ fetch: w3fetch, env });
  say("(d) crashed tick:", JSON.stringify(d));
  const claimed = (await w.sql(`select count(*)::int n from public.photo_ai_queue where status = 'claimed'`))[0].n;
  assert.ok(claimed > 0);
  await w.sql(`update public.photo_ai_queue set lease_until = now() - interval '1 second' where status = 'claimed'`);

  const end = await w.runUntilQuiet();
  say('settled:', end.ticks, 'ticks');
  assert.deepEqual(await described(w), { cc: 40, pp: 0 });
  assert.equal(await w.fingerprints(), before);
  for (const [k, n] of w.anthropic.sentPerPhoto) assert.ok(n <= 2, k + ' sent ' + n + ' times');
  const writes = (await w.sql(`select sum((counts->>'written')::int)::int w from public.photo_ai_batches where status = 'collected'`))[0].w;
  assert.equal(writes, 40, 'each photo written exactly once');
  const attemptsUsed = (await w.sql(`select count(*)::int n from public.photo_ai_queue where status <> 'done'`))[0].n;
  assert.equal(attemptsUsed, 0, 'nothing left in the queue');
  // the cost on the ledger is exactly the answers that came back (the batch from (a) once, not twice)
  const answered = (await w.sql(`select sum((counts->>'succeeded')::int)::int n from public.photo_ai_batches where status = 'collected'`))[0].n;
  assert.ok(near(await spent(w), answered * PER_REQ));
  assert.equal(w.anthropic.batches.size, 0);
  assert.deepEqual(await w.leakReport(), []);
});

test('7. cost cap: nothing is sent past the cap; the projection stops the run; the database re-checks', async () => {
  // (a) the cap is lower than the first pilot batch's worst case: not even the test call is made
  const w = await world({ seed: { cc: 20, pp: 0 } });
  await startIn(w, 'pilot', { pilot_n: 10 });
  await w.set({ cap_usd: 0.003 });
  const a = await w.tick();
  const Sa = await w.state();
  say('(a)', JSON.stringify(a.pilot), '|', Sa.reason);
  assert.equal(a.pilot.stopped, 'cap');
  assert.equal(Sa.mode, 'paused');
  assert.match(Sa.reason, /^cap: /);
  assert.equal(w.anthropic.calls.length, 0, 'nothing reached Anthropic');
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_queue where status <> 'waiting' or attempts <> 0`))[0].n, 0);

  // (b) the pilot fits, but the projected total for every waiting photo does not: paused after the pilot
  const w2 = await world({ seed: { cc: 80, pp: 0 } });
  // one project per photo, so the pilot's spread (one photo per project) can fill a pilot of ten - the fewest answers
  // the gate will judge
  await w2.sql(`update public.companycam_photos set project_id = 'q' || id`);
  await startIn(w2, 'pilot', { pilot_n: 10 });
  await w2.set({ cap_usd: 0.006 });
  const r = await w2.runUntilQuiet();
  say('(b)', r.S.reason, JSON.stringify(r.S.pilot_report && { projected: r.S.pilot_report.projected_usd, per_photo: r.S.pilot_report.per_photo_usd }));
  assert.equal(r.S.mode, 'paused');
  assert.match(r.S.reason, /^pilot: projected total \$0\.\d{4} passes the \$0\.0060 cap$/);
  const posts = w2.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length;
  for (let i = 0; i < 3; i++) await w2.tick();
  assert.equal(w2.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, posts, 'no batch after the stop');
  assert.ok(await spent(w2) <= 0.006);

  // (c) mid-run: the cap lowered under the projection stops the next batch; spend never passes the cap
  const w3 = await world({ seed: { cc: 60, pp: 0 } });
  await startIn(w3, 'run', { batch_n: 10, probe_ok: true });
  await w3.tick(); await w3.tick();
  const cap = Number((await spent(w3)).toFixed(4)) + 0.002;
  await w3.set({ cap_usd: cap });
  const r3 = await w3.runUntilQuiet();
  say('(c) cap', cap, 'spent', (await spent(w3)).toFixed(6), '|', r3.S.reason);
  assert.equal(r3.S.mode, 'paused');
  assert.ok(await spent(w3) <= cap);
  assert.ok(Number(r3.S.waiting_cc) > 0, 'photos are left waiting, not sent');

  // (d) the cap can only go down through the job's own controls, and never above $30 at all
  await w3.set({ cap_usd: 25 });
  assert.equal(Number((await w3.state()).cap_usd), cap);
  await assert.rejects(w3.sql(`update public.photo_ai_state set cap_usd = 31 where id = 1`), /check constraint/);
});

test('8. idempotent re-run: a finished job sends nothing more; collect twice is a no-op; the setup can run again', async () => {
  const w = await world({ seed: { cc: 15, pp: 3 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  await w.runUntilQuiet();
  const posts = w.anthropic.requestsSeen;
  const before = JSON.stringify(await w.sql(`select id, ai_description, ai_choices, ai_model, ai_captioned_at from public.companycam_photos order by id`));
  for (let i = 0; i < 4; i++) await w.tick();
  assert.equal(w.anthropic.requestsSeen, posts, 'no photo sent twice');
  const led = await w.sql(`select id from public.photo_ai_batches where status = 'collected' and kind = 'run'`);
  const other = Object.assign({}, C.normalizeChoices(GOOD).choices, { view: 'aerial' });
  for (const l of led) {
    const again = await rpcAs(w.db, 'service_role', 'photo_ai_batch_collect', { ledger_id: l.id, model: 'claude-haiku-5-5', cost_usd: 1,
      outcomes: [{ source: 'cc', id: w.ids.cc[0], ok: true, text: C.buildSentence(other), choices: other }] });
    assert.equal(again.already, true);
  }
  const spentBefore = await spent(w);
  const notices = await execNotices(w.db, sqlFile('photo_describe_setup.sql'));
  say('setup again:', notices.filter(n => /passed|skipped/.test(n)).join(' | '));
  assert.ok(notices.includes('photo_describe checks passed'));
  const after = JSON.stringify(await w.sql(`select id, ai_description, ai_choices, ai_model, ai_captioned_at from public.companycam_photos order by id`));
  assert.equal(after, before, 'running the setup again changed stored descriptions');
  assert.equal(await spent(w), spentBefore);
});

test('9. daily: new photos wait for a fuller batch or two hours, then go in one batch', async () => {
  const w = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w, 'run', { batch_n: 150, probe_ok: true });
  await w.runUntilQuiet();
  for (let i = 1; i <= 3; i++) {
    await w.sql(`insert into public.companycam_photos (id, captured_at, project_id, preview_url, synced_at)
                 values ($1, now(), 'p9', $2, now())`, ['80000000' + i, 'https://static.companycam.com/lambda/projects/p9/n' + i + '.jpg?d=400x400']);
    w.cdn.set('/lambda/projects/p9/n' + i + '.jpg', (await import('./lib/fakes.mjs')).fixture('gps.jpg'));
  }
  const held = await w.tick();
  say('3 new photos:', JSON.stringify(held.run));
  assert.equal(held.run.idle, true); assert.equal(held.run.held, true);
  await w.sql(`update public.companycam_photos set synced_at = now() - interval '121 minutes' where id like '80000000%'`);
  const go = await w.tick();
  say('after two hours:', JSON.stringify(go.run));
  assert.equal(go.run.submitted, 3);
  await w.tick();
  assert.deepEqual(await described(w), { cc: 9, pp: 0 });
});

test('10. switched off: PHOTO_DESCRIBE_OFF and mode off do nothing at all; a second pass at the same time is turned away', async () => {
  const w = await world({ seed: { cc: 5, pp: 0 } });
  await startIn(w, 'run', { probe_ok: true });
  const E = w.E;
  const env = Object.assign({}, (await import('./lib/fakes.mjs')).ENV, { PHOTO_DESCRIBE_OFF: '1' });
  const o = await E.tick({ fetch: w.fetch, env });
  assert.equal(o.skipped, 'PHOTO_DESCRIBE_OFF is set');
  assert.equal(Object.keys(w.fetch.counts.rpc).length, 0);
  await rpcAs(w.db, 'service_role', 'photo_ai_tick', { action: 'begin', seconds: 75 });   // another pass holds the lease
  const busy = await w.tick();
  assert.equal(busy.busy, true);
  assert.equal(w.anthropic.calls.length, 0);
  await w.sql(`update public.photo_ai_state set tick_until = null, mode = 'off' where id = 1`);
  const off = await w.tick();
  assert.equal(off.mode, 'off');
  assert.equal(w.anthropic.calls.length, 0);
});

test('11. images that cannot be read use a try; a host error puts the photo back with no try used; the CDN refusing a photo is that source gone', async () => {
  // photos 1-3 have only the CompanyCam CDN; photos 4-6 have their own copy (cc/<id>.jpg) in our storage
  const fx = (await import('./lib/fakes.mjs')).fixture;
  const w = await world({ seed: { cc: 6, pp: 0 }, pick: (s, id) => (id.endsWith('1') ? 404 : id.endsWith('2') ? 503 : id.endsWith('3') ? Buffer.from('<html>') : null) });
  for (const [p, v] of w.cdn) if (v === null) w.cdn.set(p, fx('gps.jpg'));
  for (const id of w.ids.cc.slice(3)) await addCcCopy(w.db, id);
  w.storage.set('cc/' + w.ids.cc[3] + '.jpg', 404);                       // our own copy missing
  w.storage.set('cc/' + w.ids.cc[4] + '.jpg', Buffer.from('<html>'));      // our own copy is not an image
  w.storage.set('cc/' + w.ids.cc[5] + '.jpg', 503);                       // storage errors for a moment
  // the CDN behind 4-6 answers 404 too, so nothing is described from it
  for (const id of w.ids.cc.slice(3)) w.cdn.set(new URL((await w.sql(`select preview_url from public.companycam_photos where id = $1`, [id]))[0].preview_url).pathname, 404);
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const t = await w.tick();
  say('first pass:', JSON.stringify(t.run));
  const q = Object.fromEntries((await w.sql(`select photo_id, status, attempts, last_rule, soft_fails, soft_rule,
      not_before > now() as waits from public.photo_ai_queue`)).map(r => [r.photo_id.slice(-1), r]));
  // the CDN refuses for good (404, a page that is not an image): that source is gone; with no other source the photo is
  // 'no source' at once (no cost; photo_describe_retry_no_source.sql puts it back once its copy exists), never a pause
  assert.deepEqual([q['1'].status, q['1'].attempts, q['1'].last_rule], ['gave_up', 1, 'no source']);
  assert.deepEqual([q['3'].status, q['3'].attempts, q['3'].last_rule], ['gave_up', 1, 'no source']);
  // a CDN error is soft, as for any host
  assert.deepEqual([q['2'].status, q['2'].attempts, q['2'].soft_fails, q['2'].waits], ['waiting', 0, 1, true]);
  assert.ok(q['2'].soft_rule, 'the soft failure says why');
  // our own copy missing or not an image: the photo's own problem, one try (the CDN behind it being gone changes nothing)
  assert.deepEqual([q['4'].status, q['4'].attempts, q['4'].last_rule], ['failed', 1, 'image not found']);
  assert.deepEqual([q['5'].status, q['5'].attempts, q['5'].last_rule], ['failed', 1, 'unsupported image']);
  // our storage erroring: soft, no try used
  assert.deepEqual([q['6'].status, q['6'].attempts, q['6'].soft_fails], ['waiting', 0, 1]);
  assert.equal((await w.state()).mode, 'run', 'a refusing CDN never pauses the job');
});

// ---------------------------------------------------------------- review fixes (5 Dec) -------------------
const { ENV } = await import('./lib/fakes.mjs');
// a fetch that runs `sqlName` (an operation file) the first time the pass asks the CompanyCam CDN for an image
function racing(w, sqlName) {
  let done = false;
  const inner = w.fetch;
  const f = async (url, init) => {
    if (!done && new URL(url).host === 'static.companycam.com') { done = true; await execNotices(w.db, sqlFile(sqlName)); }
    return inner(url, init);
  };
  f.counts = inner.counts;
  return f;
}

test('B. off during the dry-run pass wins: the pass does not move the job on and nothing is ever sent', async () => {
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0 } });
  await w.sql(`update public.photo_ai_state set pilot_n = 6, batch_n = 6 where id = 1`);   // starts in dry_run
  const t1 = await w.E.tick({ fetch: racing(w, 'photo_describe_off.sql'), env: ENV });
  const S = await w.state();
  say('after the pass:', S.mode, '| report note:', t1.dry_run && t1.dry_run.not_applied);
  assert.equal(S.mode, 'off');
  assert.match(String(t1.dry_run.not_applied), /mode changed to off/);
  for (let i = 0; i < 3; i++) await w.tick();
  assert.equal(w.anthropic.calls.length, 0, 'nothing reached Anthropic after off');
});

test('B2. "stop after checks" set during the dry-run pass is honoured: the job pauses before the pilot', async () => {
  const w = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  await w.sql(`update public.photo_ai_state set pilot_n = 4 where id = 1`);
  await w.E.tick({ fetch: racing(w, 'photo_describe_stop_after_checks.sql'), env: ENV });
  const S = await w.state();
  say('after the dry run:', S.mode, S.resume_mode, '|', S.reason);
  assert.deepEqual([S.mode, S.resume_mode, S.reason, S.auto_continue], ['paused', 'pilot', 'dry run done; waiting for go', false]);
  await w.tick();
  assert.equal(w.anthropic.calls.length, 0);
});

test('B3. off during a first pilot pass: the mode is checked again before the test call, so nothing is sent', async () => {
  const w = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 4, probe_ok: false });
  const out = await w.E.tick({ fetch: racing(w, 'photo_describe_off.sql'), env: ENV });
  say('pass:', JSON.stringify(out.pilot), '| mode:', (await w.state()).mode);
  assert.equal(w.anthropic.calls.length, 0, 'a photo went to Anthropic after the job was switched off');
  assert.equal(w.anthropic.probes, 0);
  assert.match(String(out.pilot.error), /mode changed to off/);
  assert.equal((await w.state()).mode, 'off');
  const q = (await w.sql(`select count(*)::int n from public.photo_ai_queue where status <> 'waiting' or attempts <> 0`))[0].n;
  assert.equal(q, 0, 'the photos went back with no try used');
});

test('B4. a pause during a run pass wins over the pass (the batch is not opened)', async () => {
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const out = await w.E.tick({ fetch: racing(w, 'photo_describe_pause.sql'), env: ENV });
  say('pass:', JSON.stringify(out.run));
  assert.equal((await w.state()).mode, 'paused');
  assert.equal(w.anthropic.calls.filter(c => c.startsWith('POST')).length, 0);
  assert.match(String(out.run.error), /ledger: mode/);
});

test('C. photos whose host always fails wait instead of blocking the queue; the sixth soft failure uses a try', async () => {
  const N = 60;
  const w = await world({ seed: { cc: N, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 5);                      // the newest: claimed first
  for (const [p] of w.cdn) if (bad.some(b => p.includes(b))) w.cdn.set(p, 503);
  await startIn(w, 'run', { batch_n: 50, probe_ok: true });
  for (let i = 0; i < 6; i++) await w.tick();
  const c = await world({ seed: { cc: N, pp: 0, gemini: 0 } });
  await startIn(c, 'run', { batch_n: 50, probe_ok: true });
  for (let i = 0; i < 6; i++) await c.tick();
  const d = await described(w), dc = await described(c);
  say('described after 6 passes:', d.cc, 'with five failing photos;', dc.cc, 'without');
  assert.ok(d.cc >= dc.cc - 5, 'five failing photos cut the throughput');
  let q = await w.sql(`select attempts, soft_fails, status from public.photo_ai_queue where photo_id = any($1)`, [bad]);
  assert.ok(q.every(r => r.attempts === 0 && r.soft_fails === 1 && r.status === 'waiting'), JSON.stringify(q));
  // the clock runs on: each wait ends, each try fails softly again; the sixth uses one try
  for (let k = 2; k <= 6; k++) {
    await w.sql(`update public.photo_ai_queue set not_before = now() - interval '1 second' where photo_id = any($1)`, [bad]);
    await w.tick();
  }
  q = await w.sql(`select attempts, soft_fails, status from public.photo_ai_queue where photo_id = any($1)`, [bad]);
  say('after six soft failures:', JSON.stringify(q));
  assert.ok(q.every(r => r.attempts === 1 && r.soft_fails === 0 && r.status === 'failed'), JSON.stringify(q));
});

test('C2. a host outage ends the fetching for that pass; the photos it reached wait, the rest go back untouched', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
  for (const [p] of w.cdn) w.cdn.set(p, 503);
  await startIn(w, 'run', { batch_n: 40, probe_ok: true });
  const out = await w.tick();
  say('pass:', JSON.stringify(out.run));
  assert.ok(out.run.host_errors >= 8);
  assert.ok(out.run.not_reached > 0, 'the pass stopped fetching');
  const q = (await w.sql(`select count(*) filter (where soft_fails = 1)::int soft, count(*) filter (where attempts > 0)::int used
                           from public.photo_ai_queue`))[0];
  assert.equal(q.used, 0, 'no try used by an outage');
  assert.equal(q.soft, out.run.image_failed);
  assert.equal(w.anthropic.calls.length, 0);
});

test('P. the first test call: an image Anthropic cannot process is given up once another photo passes; every photo refused puts them back and pauses; a refused request pauses', async () => {
  // (a) the first photo's image is refused: given up as 'image unreadable', the next is tried and passes, the batch
  //     goes without the first one
  const w = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 4, probe_ok: false });
  w.anthropic.opts.probeMode = ['image'];
  const a = await w.tick();
  say('(a)', JSON.stringify(a.pilot));
  assert.equal(a.pilot.probe, 'ok');
  assert.equal(a.pilot.probe_gave_up, 1);
  assert.equal(a.pilot.submitted, 3);
  assert.equal(w.anthropic.probes, 2);
  const g = await w.sql(`select status, attempts, last_rule from public.photo_ai_queue where last_rule = 'image unreadable'`);
  assert.deepEqual(g.map(x => [x.status, x.attempts]), [['gave_up', 1]]);

  // (b) every photo tried is refused for its image (probeTries of them): nothing proved the request, so that may be the
  //     request - round 8: none is given up; each goes back with no try used (marked 'image unreadable'), nothing is
  //     sent and the job pauses saying so. After the resume the photos never refused go first, a marked one last
  const w2 = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  await startIn(w2, 'pilot', { pilot_n: 4, probe_ok: false });
  w2.anthropic.opts.probeMode = ['image', 'image', 'image', 'image', 'image', 'image'];
  const b = await w2.tick();
  const Sb = await w2.state();
  say('(b)', JSON.stringify(b.pilot), '|', Sb.mode, '|', Sb.reason);
  assert.equal(b.pilot.probe, 'each photo tried was refused for its image');
  assert.equal(b.pilot.probe_gave_up, undefined);
  assert.equal(b.pilot.probe_put_back, w2.E.CFG.probeTries);
  assert.deepEqual([Sb.mode, Sb.resume_mode], ['paused', 'pilot']);
  assert.match(Sb.reason, /^the first test call: each of the 3 photos tried was refused as an image Anthropic could not process/);
  assert.equal(w2.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, 0);
  assert.equal((await w2.sql(`select count(*)::int n from public.photo_ai_queue where status = 'claimed'`))[0].n, 0, 'the rest went back');
  assert.equal((await w2.sql(`select count(*)::int n from public.photo_ai_queue where status = 'waiting' and attempts = 0 and soft_rule = 'image unreadable'`))[0].n,
               w2.E.CFG.probeTries, 'no try used, marked');
  await execNotices(w2.db, sqlFile('photo_describe_resume.sql'));
  await w2.sql(`update public.photo_ai_queue set not_before = now() - interval '1 second' where not_before > now()`);
  w2.anthropic.opts.probeMode = [];
  const b3 = await w2.tick();
  say('(b) after the resume', JSON.stringify(b3.pilot));
  assert.equal(b3.pilot.probe, 'ok');
  assert.equal(b3.pilot.submitted, 4, 'three photos never refused and one marked photo (last)');

  // (c) the request itself is refused (the answer format, not an image): the job pauses with the reason, nothing is
  //     given up, no try used, nothing sent
  const w3 = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  await startIn(w3, 'pilot', { pilot_n: 4, probe_ok: false });
  w3.anthropic.opts.probeMode = ['schema'];
  const c = await w3.tick();
  const Sc = await w3.state();
  say('(c)', JSON.stringify(c.pilot), '|', Sc.reason);
  assert.equal(c.pilot.probe, 'refused');
  assert.deepEqual([Sc.mode, Sc.resume_mode], ['paused', 'pilot']);
  // round 11: the message names a path in the request, and the reason names that path (never "this image"); the photo
  // tried goes back marked (no try used, tried last), so a resume tests the request with another photo first
  assert.match(Sc.reason, /^the first test call was refused \(HTTP 400, invalid_request_error\) at output_config\.format\.schema: Anthropic names a part of the request/);
  assert.equal((await w3.sql(`select count(*)::int n from public.photo_ai_queue where status <> 'waiting' or attempts <> 0`))[0].n, 0);
  assert.equal((await w3.sql(`select count(*)::int n from public.photo_ai_queue where soft_rule = 'request error'`))[0].n, 1);
  assert.equal(w3.anthropic.probes, 1, 'one refused request is enough to stop');

  // (d) a key refused (401) pauses too
  const w4 = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  await startIn(w4, 'pilot', { pilot_n: 4, probe_ok: false });
  w4.anthropic.opts.probeMode = [401];
  await w4.tick();
  const Sd = await w4.state();
  assert.equal(Sd.mode, 'paused');
  assert.match(Sd.reason, /HTTP 401/);
  assert.deepEqual(await w.leakReport(), []);
});

test('M. a metadata-free photo whose image data happens to hold G P S is described, not refused', async () => {
  const w = await world({ seed: { cc: 3, pp: 0, gemini: 0 } });
  const victim = w.ids.cc[0];
  for (const [p] of w.cdn) if (p.includes(victim)) w.cdn.set(p, (await import('./lib/fakes.mjs')).fixture('scan_gps.jpg'));
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  await w.runUntilQuiet();
  const d = (await w.sql(`select ai_description from public.companycam_photos where id = $1`, [victim]))[0];
  assert.equal(d.ai_description, GOOD_TEXT);
  assert.deepEqual(await w.leakReport(), []);
});

test('S1. CompanyCam sources, best first: own copy cc/<id>.jpg, then a Studio copy of 1000 px or more, then the CDN; location is stripped from each', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  const [A, B, C2, D, E2] = w.ids.cc;
  // A: own copy (and a big Studio copy, not needed); B: big Studio copy only; C: small Studio copy only -> CDN;
  // D: own copy listed but missing in storage -> its big Studio copy; E: a Studio row whose object is missing -> CDN
  await addCcCopy(w.db, A); w.storage.set('cc/' + A + '.jpg', fixture('gps.jpg'));
  await addStudioCopy(w.db, A, 4032); w.storage.set('studio/' + A + '.jpg', fixture('gps.jpg'));
  await addStudioCopy(w.db, B, 1600); w.storage.set('studio/' + B + '.jpg', fixture('gps.jpg'));
  await addStudioCopy(w.db, C2, 480); w.storage.set('studio/' + C2 + '.jpg', fixture('gps.jpg'));
  await addCcCopy(w.db, D);
  await addStudioCopy(w.db, D, 2000); w.storage.set('studio/' + D + '.jpg', fixture('gps.jpg'));
  await addStudioCopy(w.db, E2, 3000, { object: false });
  // the claim lists the sources in order (peek: nothing claimed)
  const peek = await rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 6, peek: true, studio_min_side: 1000 });
  const srcs = Object.fromEntries(peek.items.map(i => [i.id, i.srcs.map(s => s.kind + ':' + (s.kind === 'cdn' ? 'cdn' : s.src))]));
  say('sources:', JSON.stringify(srcs));
  assert.deepEqual(srcs[A], ['storage:cc/' + A + '.jpg', 'storage:studio/' + A + '.jpg', 'cdn:cdn']);
  assert.deepEqual(srcs[B], ['storage:studio/' + B + '.jpg', 'cdn:cdn']);
  assert.deepEqual(srcs[C2], ['cdn:cdn'], 'a Studio thumbnail under 1000 px is never used');
  assert.deepEqual(srcs[D], ['storage:cc/' + D + '.jpg', 'storage:studio/' + D + '.jpg', 'cdn:cdn']);
  assert.deepEqual(srcs[E2], ['cdn:cdn'], 'a Studio row without its object is not a source');

  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const cdnBefore = w.fetch.counts.cdn;
  await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 6, pp: 0 });
  const fetched = w.fetch.storagePaths || [];
  say('storage reads:', JSON.stringify(fetched), '| CDN reads:', w.fetch.counts.cdn - cdnBefore);
  assert.ok(fetched.includes('cc/' + A + '.jpg'));
  assert.ok(!fetched.includes('studio/' + A + '.jpg'), 'the own copy came first');
  assert.ok(fetched.includes('studio/' + B + '.jpg'));
  assert.ok(fetched.includes('cc/' + D + '.jpg') && fetched.includes('studio/' + D + '.jpg'), 'a missing own copy falls through to the next');
  assert.ok(!fetched.includes('studio/' + C2 + '.jpg'));
  assert.equal(w.fetch.counts.cdn - cdnBefore, 3, 'C, E and the sixth photo came from the CDN');
  // every image sent was stripped of its location (the fake checks each request; gps.jpg carries GPS)
  assert.deepEqual(await w.leakReport(), []);
});

test('S2. after the CDN end date a photo with no copy is given up as "no source" (nothing sent, no cost); retry_no_source puts it back once a copy exists', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  const [A, B] = w.ids.cc;
  await w.sql(`update public.photo_ai_state set cdn_until = now() - interval '1 day' where id = 1`);
  await addStudioCopy(w.db, A, 2400); w.storage.set('studio/' + A + '.jpg', fixture('gps.jpg'));
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  const cdnBefore = w.fetch.counts.cdn;
  const r = await w.runUntilQuiet();
  assert.equal(r.S.mode, 'run', 'photos with no source never pause the job');
  assert.equal(w.fetch.counts.cdn, cdnBefore, 'the CDN is not asked after its end date');
  assert.deepEqual(await described(w), { cc: 1, pp: 0 });
  const q = await w.sql(`select photo_id, status, attempts, last_rule from public.photo_ai_queue where photo_id <> $1 order by photo_id`, [A]);
  assert.deepEqual(q.map(x => [x.status, x.last_rule]), Array(3).fill(['gave_up', 'no source']));
  assert.equal(w.anthropic.sentPerPhoto.size, 1, 'only the photo with a copy was sent');
  const cost = Number((await w.sql(`select coalesce(sum(cost_usd), 0) s from public.photo_ai_batches where kind = 'run'`))[0].s);
  assert.ok(near(cost, PER_REQ), 'no cost for the photos with no source');

  // B's own copy is made later: retry_no_source puts the three back; B is described, the other two given up again
  await addCcCopy(w.db, B); w.storage.set('cc/' + B + '.jpg', fixture('gps.jpg'));
  const notices = await execNotices(w.db, sqlFile('photo_describe_retry_no_source.sql'));
  assert.ok(notices.some(n => /retry_no_source: 3 photo\(s\) back/.test(n)), notices.join(' | '));
  assert.ok(notices.includes('retry_no_source checks passed'));
  await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 2, pp: 0 });
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_queue where last_rule = 'no source'`))[0].n, 2);
  assert.deepEqual(await w.leakReport(), []);
});

test('S3. Perch photos read their own display copy from storage; a Perch row with nothing to read is not in the work list', async () => {
  const w = await world({ seed: { cc: 0, pp: 3, gemini: 0, inline: 0, cdnPP: 0 } });
  await w.sql(`insert into public.project_photos (project_id, data, storage_path, section) values ($1, 'nothing', null, 'general')`,
              ['10000000-0000-4000-8000-000000000001']);
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  await w.runUntilQuiet();
  assert.deepEqual(await described(w), { cc: 0, pp: 3 });
  assert.equal((await w.sql(`select count(*)::int n from public.project_photos where ai_model is null`))[0].n, 1);
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_work`))[0].n, 0);
  assert.ok((w.fetch.storagePaths || []).every(p => p.startsWith('projects/')));
  assert.deepEqual(await w.leakReport(), []);
});
