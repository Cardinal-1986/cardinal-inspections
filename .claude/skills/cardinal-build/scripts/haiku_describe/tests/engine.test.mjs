// engine.test.mjs - the whole job against a MOCKED Anthropic API, a stand-in database (PGlite with the real
// setup SQL) and fake image hosts. Each test builds its own world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, ok, errored1, errored2, expired, canceled, invalidReq } from './lib/fakes.mjs';
import { rpcAs, sqlFile, execNotices } from './lib/db.mjs';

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
  await w.sql(`update public.photo_ai_state set pilot_n = 8, batch_n = 10 where id = 1`);
  assert.ok(w.setupNotices.includes('photo_describe checks passed'));
  const before = await w.fingerprints();

  const t1 = await w.tick();
  assert.equal(t1.mode, 'dry_run');
  say('dry run report:', JSON.stringify(t1.dry_run));
  assert.equal(t1.dry_run.read_ok, 8);
  assert.equal(t1.dry_run.metadata_leaks, 0);
  assert.equal(t1.dry_run.sent_to_anthropic, 0);
  assert.equal(w.anthropic.calls.length, 0, 'the dry run must send nothing to Anthropic');
  assert.equal((await w.state()).mode, 'pilot');

  const t2 = await w.tick();
  say('pilot submit:', JSON.stringify(t2.pilot));
  assert.equal(t2.pilot.submitted, 8);
  assert.equal(t2.pilot.probe, 'ok');
  assert.equal(w.anthropic.probes, 1);

  const t3 = await w.tick();
  say('pilot gate:', JSON.stringify(t3.pilot.gate));
  assert.equal(t3.collected[0].written, 8);
  assert.equal(t3.pilot.gate.passed, true);
  assert.equal(t3.pilot.gate.next, 'run');

  const end = await w.runUntilQuiet();
  say('settled after', end.ticks, 'more ticks; spent', end.S.spent_usd);
  const d = await described(w);
  assert.deepEqual(d, { cc: 30, pp: 6 });
  assert.equal(await w.fingerprints(), before, 'a column outside the description columns changed');

  // the July Gemini captions were replaced, and kept in the backup for undo
  const gem = await w.sql(`select c.ai_description, b.ai_description as old from public.companycam_photos c
                            join public.photo_ai_gemini_backup b on b.id = c.id order by c.id`);
  assert.equal(gem.length, 3);
  for (const g of gem) { assert.equal(g.ai_description, GOOD.description); assert.match(g.old, /^Gemini caption/); }

  const tags = (await w.sql(`select ai_tags from public.companycam_photos limit 1`))[0].ai_tags;
  assert.deepEqual(tags, ['front', 'after', 'exterior', 'roof', 'shingles', 'black']);

  for (const [k, n] of w.anthropic.sentPerPhoto) assert.equal(n, 1, k + ' sent ' + n + ' times');
  assert.equal(w.anthropic.sentPerPhoto.size, 36);
  assert.equal(w.anthropic.batches.size, 0, 'every batch deleted at Anthropic after collection');

  const s = await spent(w);
  say('measured cost', s.toFixed(6), 'expected', (36 * PER_REQ + PROBE).toFixed(6));
  assert.ok(near(s, 36 * PER_REQ + PROBE, 1e-5));
  assert.deepEqual(await w.leakReport(), []);
});

test('2. errored / expired / canceled come back with no try used (a wait instead); missing uses a try; invalid is final; not billed', async () => {
  const w = await world({ seed: { cc: 30, pp: 0 }, anthropic: { bySend: true } });
  await startIn(w, 'run', { batch_n: 30, probe_ok: true });
  const [A, B, C, D, E1, F, G, H] = w.ids.cc;
  const always = r => Array(14).fill(r);
  w.anthropic.opts.script = {
    [key('cc', A)]: [errored1, ok()], [key('cc', B)]: [errored2, ok()], [key('cc', C)]: [expired, ok()],
    [key('cc', D)]: [canceled, ok()], [key('cc', E1)]: always(errored1), [key('cc', F)]: always(expired),
    [key('cc', G)]: ['MISSING', ok()], [key('cc', H)]: [invalidReq, ok()]
  };
  // the first batch: the four that Anthropic did not complete wait 15 minutes, with no try used
  await w.tick(); await w.tick();
  const q1 = Object.fromEntries((await w.sql(`select photo_id, status, attempts, soft_fails, soft_rule,
      not_before > now() + interval '14 minutes' as waits from public.photo_ai_queue`)).map(r => [r.photo_id, r]));
  say('after the first batch:', JSON.stringify([A, C, D, G, H].map(x => q1[x])));
  for (const [x, rule] of [[A, 'server error'], [B, 'server error'], [C, 'expired'], [D, 'canceled']]) {
    assert.deepEqual([q1[x].status, q1[x].attempts, q1[x].soft_fails, q1[x].soft_rule, q1[x].waits], ['waiting', 0, 1, rule, true], x);
  }
  assert.deepEqual([q1[G].attempts, q1[G].soft_fails], [1, 0], 'no result at all uses a try');
  assert.deepEqual([q1[H].status, q1[H].attempts], ['gave_up', 1], 'one invalid request is final for that photo');
  assert.equal((await w.state()).mode, 'run', '8 of 30 bad results do not pause the job');

  const end = await w.runUntilQuiet(120);
  const rows = await w.sql(`select id, ai_model is not null as done from public.companycam_photos`);
  const done = new Set(rows.filter(r => r.done).map(r => r.id));
  for (const x of [A, B, C, D, G]) assert.ok(done.has(x), x + ' should be described when sent again');
  for (const x of [E1, F, H]) assert.ok(!done.has(x), x + ' must not be described');
  const q = await w.sql(`select photo_id, status, attempts, last_rule from public.photo_ai_queue where status <> 'done' order by photo_id`);
  say('queue after:', JSON.stringify(q), '| waits skipped:', end.waitsSkipped);
  assert.deepEqual(q.map(r => [r.photo_id, r.status, r.attempts, r.last_rule]),
    [[E1, 'gave_up', 2, 'server error'], [F, 'gave_up', 2, 'expired'], [H, 'gave_up', 1, 'request error']]);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', A)), 2);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', H)), 1, 'an invalid request is not sent again');
  // six soft failures in a row use one try: two tries = twelve sends, then given up
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', E1)), 12);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', F)), 12);
  assert.equal(w.anthropic.retryTexts.length, 0, 'an errored or expired request is resent as it was, with no rule text');
  // billed only for succeeded answers: 22 in the first batch, then A, B, C, D and G
  const s = await spent(w);
  say('cost', s.toFixed(7), 'for', 27, 'succeeded answers');
  assert.ok(near(s, 27 * PER_REQ));
  assert.equal(end.S.gave_up, 3);
  assert.deepEqual(await w.leakReport(), []);
});

test('2b. a run batch that mostly errors pauses the job; many invalid requests put the photos back unused and pause', async () => {
  // (a) every request of a 12-photo run batch is overloaded: nothing uses a try, the job pauses with the count
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 12, probe_ok: true });
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(id => [key('cc', id), [errored2, errored2]]));
  const r = await w.runUntilQuiet();
  say('(a)', r.S.mode, '|', r.S.reason);
  assert.equal(r.S.mode, 'paused');
  assert.equal(r.S.resume_mode, 'run');
  assert.match(r.S.reason, /^run batch: 12 of 12 requests errored, expired or were canceled \(overloaded_error\); those photos were put back unused$/);
  const qa = (await w.sql(`select count(*)::int n from public.photo_ai_queue where attempts = 0 and status = 'waiting' and soft_fails = 1`))[0].n;
  assert.equal(qa, 12);
  assert.ok(near(await spent(w), 0));

  // (b) four invalid requests in one batch: the request is wrong, not the photos - none uses a try, the job pauses
  const w2 = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await startIn(w2, 'run', { batch_n: 20, probe_ok: true });
  const bad = w2.ids.cc.slice(0, 4);
  w2.anthropic.opts.script = Object.fromEntries(bad.map(id => [key('cc', id), [invalidReq, invalidReq]]));
  const r2 = await w2.runUntilQuiet();
  say('(b)', r2.S.mode, '|', r2.S.reason);
  assert.equal(r2.S.mode, 'paused');
  assert.match(r2.S.reason, /^run batch: 4 of 20 requests were refused as invalid \(invalid_request_error\)/);
  const qb = await w2.sql(`select status, attempts, soft_fails from public.photo_ai_queue where photo_id = any($1) order by photo_id`, [bad]);
  assert.deepEqual(qb.map(x => [x.status, x.attempts, x.soft_fails]), Array(4).fill(['waiting', 0, 1]));
  assert.deepEqual(await w2.leakReport(), []);
});

test('3. banned word: retried once with the rule named; a second offence stores nothing; a refusal is final', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const [X, Y, Z] = w.ids.cc;
  w.anthropic.opts.script = {
    [key('cc', X)]: [ok(Object.assign({}, GOOD, { description: 'Insurance adjuster photo of a grey roof.' })), ok()],
    [key('cc', Y)]: [ok(Object.assign({}, GOOD, { description: 'A RETAIL sign on a brick wall.' })),
                     ok(Object.assign({}, GOOD, { description: 'A retail store with a flat roof.' }))],
    [key('cc', Z)]: [ok(GOOD, { stop_reason: 'refusal' })]
  };
  await w.runUntilQuiet();
  const r = Object.fromEntries((await w.sql(`select id, ai_description from public.companycam_photos`)).map(x => [x.id, x.ai_description]));
  assert.equal(r[X], GOOD.description);
  assert.equal(r[Y], null);
  assert.equal(r[Z], null);
  const all = (await w.sql(`select string_agg(coalesce(ai_description,''), ' ') t from public.companycam_photos`))[0].t;
  assert.doesNotMatch(all, /insurance|retail/i);
  const retry = w.anthropic.retryTexts.filter(t => t.customId.startsWith('cc-' + X));
  say('retry text sent:', JSON.stringify(retry));
  assert.match(retry[0].text, /never use the two words the rules forbid/);
  assert.doesNotMatch(retry[0].text, /insurance|retail/i);
  const q = Object.fromEntries((await w.sql(`select photo_id, status, attempts, last_rule from public.photo_ai_queue`)).map(x => [x.photo_id, x]));
  assert.deepEqual([q[Y].status, q[Y].attempts, q[Y].last_rule], ['gave_up', 2, 'banned word']);
  assert.deepEqual([q[Z].status, q[Z].attempts, q[Z].last_rule], ['gave_up', 1, 'refused']);
  assert.equal(w.anthropic.sentPerPhoto.get(key('cc', Z)), 1, 'a refusal is not sent again');
});

test('4. digits: refused (ASCII and other scripts), numbers as words too; retried with the rule named', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  const [P, Q, R] = w.ids.cc;
  const d = s => ok(Object.assign({}, GOOD, { description: s }));
  w.anthropic.opts.script = {
    [key('cc', P)]: [d('A grey roof with 3 vents near the ridge.'), ok()],
    [key('cc', Q)]: [d('A grey roof with three vents.'), d('A grey roof with 3 vents.')],
    [key('cc', R)]: [d('A grey roof with ３ vents.'), ok()]
  };
  await w.runUntilQuiet();
  const r = Object.fromEntries((await w.sql(`select id, ai_description from public.companycam_photos`)).map(x => [x.id, x.ai_description]));
  assert.equal(r[P], GOOD.description);
  assert.equal(r[Q], null);
  assert.equal(r[R], GOOD.description);
  const any = (await w.sql(`select count(*)::int n from public.companycam_photos where ai_description ~ '[0-9]'`))[0].n;
  assert.equal(any, 0);
  const texts = w.anthropic.retryTexts.map(t => t.text).join(' | ');
  say('retry texts:', texts);
  assert.match(texts, /never write a digit/);
  assert.match(texts, /never write a number as a word/);
  const q = (await w.sql(`select last_rule from public.photo_ai_queue where photo_id = $1`, [Q]))[0];
  assert.equal(q.last_rule, 'digits');
});

test('5. bad tags: an unknown tag is retried; more than twelve are trimmed; the database refuses what slips past', async () => {
  const w = await world({ seed: { cc: 4, pp: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  const [S1, S2, S3] = w.ids.cc;
  const T = (await import('./lib/paths.mjs')).WT;
  const tagsMod = await import(T + '/api/_describe_tags.js');
  w.anthropic.opts.script = {
    [key('cc', S1)]: [ok(Object.assign({}, GOOD, { tags: ['roof', 'unicorn'] })), ok()],
    [key('cc', S2)]: [ok(Object.assign({}, GOOD, { tags: tagsMod.TAGS.slice(0, 20) }))],
    [key('cc', S3)]: [ok(Object.assign({}, GOOD, { tags: ['Roof'] })), ok(Object.assign({}, GOOD, { tags: ['roof', 'drone'] }))]
  };
  await w.runUntilQuiet();
  const r = Object.fromEntries((await w.sql(`select id, ai_tags from public.companycam_photos`)).map(x => [x.id, x.ai_tags]));
  assert.deepEqual(r[S1], ['front', 'after', 'exterior', 'roof', 'shingles', 'black']);
  assert.equal(r[S2].length, 12);
  assert.deepEqual(r[S3], ['front', 'after', 'roof']);   // round 2: 'Roof' is the tag roof, stored lowercase
  assert.match(w.anthropic.retryTexts.map(t => t.text).join(' '), /use only tags from the list/);
  const unknown = (await w.sql(`select count(*)::int n from public.companycam_photos c, unnest(c.ai_tags) t
                                 where t not in (select tag from public.photo_tag_vocab)`))[0].n;
  assert.equal(unknown, 0);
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

  // (b) the POST never reached Anthropic: after 30 minutes the photos go back with no try used
  w.anthropic.opts.postMode = ['networkNoCreate'];
  const b = await w.tick();
  assert.ok(b.run.pending);
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '31 minutes' where id = $1`, [b.run.pending]);
  const b2 = await w.tick();
  say('(b) given back:', JSON.stringify(b2.collected));
  assert.ok(b2.collected.some(c => c.lost));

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
  say('(d) crashed tick:', JSON.stringify({ error: d.error }));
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
  const w2 = await world({ seed: { cc: 40, pp: 0 } });
  await startIn(w2, 'pilot', { pilot_n: 8 });
  await w2.set({ cap_usd: 0.005 });
  const r = await w2.runUntilQuiet();
  say('(b)', r.S.reason, JSON.stringify(r.S.pilot_report && { projected: r.S.pilot_report.projected_usd, per_photo: r.S.pilot_report.per_photo_usd }));
  assert.equal(r.S.mode, 'paused');
  assert.match(r.S.reason, /^pilot: projected total \$0\.\d{4} passes the \$0\.0050 cap$/);
  const posts = w2.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length;
  for (let i = 0; i < 3; i++) await w2.tick();
  assert.equal(w2.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, posts, 'no batch after the stop');
  assert.ok(await spent(w2) <= 0.005);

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
  const before = JSON.stringify(await w.sql(`select id, ai_description, ai_tags, ai_model, ai_captioned_at from public.companycam_photos order by id`));
  for (let i = 0; i < 4; i++) await w.tick();
  assert.equal(w.anthropic.requestsSeen, posts, 'no photo sent twice');
  const led = await w.sql(`select id from public.photo_ai_batches where status = 'collected' and kind = 'run'`);
  for (const l of led) {
    const again = await rpcAs(w.db, 'service_role', 'photo_ai_batch_collect', { ledger_id: l.id, model: 'claude-haiku-5-5', cost_usd: 1,
      outcomes: [{ source: 'cc', id: w.ids.cc[0], ok: true, text: 'A different sentence about a roof.', tags: ['roof'] }] });
    assert.equal(again.already, true);
  }
  const spentBefore = await spent(w);
  const notices = await execNotices(w.db, sqlFile('photo_describe_setup.sql'));
  say('setup again:', notices.filter(n => /passed|skipped/.test(n)).join(' | '));
  assert.ok(notices.includes('photo_describe checks passed'));
  const after = JSON.stringify(await w.sql(`select id, ai_description, ai_tags, ai_model, ai_captioned_at from public.companycam_photos order by id`));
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

test('11. images that cannot be read use a try; a host that is down puts the photo back with no try used', async () => {
  const w = await world({ seed: { cc: 6, pp: 0 }, pick: (s, id) => (id.endsWith('1') ? 404 : id.endsWith('2') ? 503 : id.endsWith('3') ? Buffer.from('<html>') : null) });
  // pick() returning null -> the default fixture
  for (const [p, v] of w.cdn) if (v === null) w.cdn.set(p, (await import('./lib/fakes.mjs')).fixture('gps.jpg'));
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  const t = await w.tick();
  say('first pass:', JSON.stringify(t.run));
  const q = Object.fromEntries((await w.sql(`select photo_id, status, attempts, last_rule, soft_fails, soft_rule,
      not_before > now() as waits from public.photo_ai_queue`)).map(r => [r.photo_id.slice(-1), r]));
  assert.deepEqual([q['1'].status, q['1'].attempts, q['1'].last_rule], ['failed', 1, 'image not found']);
  assert.deepEqual([q['2'].status, q['2'].attempts, q['2'].soft_fails, q['2'].waits], ['waiting', 0, 1, true]);
  assert.ok(q['2'].soft_rule, 'the soft failure says why');
  assert.deepEqual([q['3'].status, q['3'].attempts, q['3'].last_rule], ['failed', 1, 'unsupported image']);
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

test('P. the first test call refuses the sentence pattern: the job pauses (never carries on silently); resume goes on without it', async () => {
  const w = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 4, probe_ok: false });
  w.anthropic.opts.probeMode = ['pattern'];
  const out = await w.tick();
  const S = await w.state();
  say('pass:', JSON.stringify(out.pilot), '|', S.reason);
  assert.equal(out.pilot.probe, 'pattern refused');
  assert.deepEqual([S.mode, S.resume_mode, S.use_pattern], ['paused', 'pilot', false]);
  assert.match(S.reason, /refused the sentence pattern/);
  assert.equal(w.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, 0, 'no batch in that pass');
  assert.equal((await w.sql(`select count(*)::int n from public.photo_ai_queue where status <> 'waiting' or attempts <> 0`))[0].n, 0);
  await execNotices(w.db, sqlFile('photo_describe_resume.sql'));
  const t2 = await w.tick();
  say('after resume:', JSON.stringify(t2.pilot));
  assert.equal(t2.pilot.probe, 'ok');
  assert.ok(t2.pilot.submitted > 0);
  assert.equal(JSON.stringify(w.anthropic.lastParams.output_config).includes('"pattern"'), false, 'sent without the pattern');
});

test('M. a metadata-free photo whose image data happens to hold G P S is described, not refused', async () => {
  const w = await world({ seed: { cc: 3, pp: 0, gemini: 0 } });
  const victim = w.ids.cc[0];
  for (const [p] of w.cdn) if (p.includes(victim)) w.cdn.set(p, (await import('./lib/fakes.mjs')).fixture('scan_gps.jpg'));
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  await w.runUntilQuiet();
  const d = (await w.sql(`select ai_description from public.companycam_photos where id = $1`, [victim]))[0];
  assert.equal(d.ai_description, GOOD.description);
  assert.deepEqual(await w.leakReport(), []);
});

test('J. a description that repeats the photo job address is refused by the database and retried with the rule named', async () => {
  const w = await world({ seed: { cc: 0, pp: 3, gemini: 0, inline: 0, cdnPP: 0 } });
  await w.sql(`update public.projects set address = '9 Valley View Dr'`);
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  const X = w.ids.pp[0];
  // every word is a plain one (the route passes it); only the database knows 'valley view' is this job's street
  w.anthropic.opts.script = { [key('pp', X)]: [ok(Object.assign({}, GOOD, { description: 'A black roof on a house with a valley view.' })), ok()] };
  await w.runUntilQuiet();
  const r = (await w.sql(`select ai_description from public.project_photos where id = $1`, [X]))[0];
  assert.equal(r.ai_description, GOOD.description);
  const retry = w.anthropic.retryTexts.filter(t => t.customId.startsWith('pp-' + X));
  say('retry text:', JSON.stringify(retry));
  assert.match(retry[0].text, /never write a name, a street, or any words from signs, papers or labels/);
  const all = (await w.sql(`select string_agg(coalesce(ai_description, ''), ' ') t from public.project_photos`))[0].t;
  assert.doesNotMatch(all, /valley view/i);
  assert.deepEqual(await w.leakReport(), []);
});
