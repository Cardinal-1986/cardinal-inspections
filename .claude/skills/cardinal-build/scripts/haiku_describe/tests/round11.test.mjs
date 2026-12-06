// round11.test.mjs - the round-11 review fixes (the seventh review), against the stand-in world (PGlite + the real
// setup SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   L1  the setup's locks: an unchanged re-run keeps both CHECKs as they are and reads no stored row; after a word
//       change the main part re-makes them NOT VALID (new writes are still held) and section 11 validates them; a row
//       described by another session between the read before the lock and the lock is rebuilt under it
//   T1-T3  a 429 to the batch POST or the test call holds new batches for a while; the second in a row, or a 429 that
//       says a spend limit is reached, pauses with a plain reason; never a retry every pass for ever
//   W1-W2  a refusal wave (more than a fifth of a batch, at least three) puts those photos back with no try used and
//       pauses, pilot or run; a single refusal stays final
//   U1  undo_descriptions while the one-off test call is in flight: the call's answer cannot set probe_ok back to true
//   P1  a 400 at the test call that names a request path pauses naming that path; the photo goes back marked, so a
//       resume tests another photo first and does not stop on the same one again
//   M1  batchMarker: an ended batch whose results stream is empty is unexplained, never "not this job's"
//   N1  the new choice codes (an active leak, a fallen tree, animal damage, missing drip edge, hail dents in soft metal,
//       fence, air conditioner unit, driveway or patio, concrete) build the same sentence in the route and the database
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
const endHold = w => w.sql(`update public.photo_ai_state set post_hold_until = now() - interval '1 second' where id = 1`);
const ledger = async (w, id) => (await w.sql(`select * from public.photo_ai_batches where id = $1`, [id]))[0];
const backdate = (w, id, mins) => w.sql(`update public.photo_ai_batches set created_at = now() - make_interval(mins => $2) where id = $1`, [id, mins]);
const triesUsed = w => n(w, `select coalesce(sum(attempts), 0)::int n from public.photo_ai_queue`);
const described = w => n(w, `select ((select count(*) from public.companycam_photos where ai_model is not null)
                                   + (select count(*) from public.project_photos where ai_model is not null))::int n`);
const isPost = init => String((init && init.method) || 'GET').toUpperCase() === 'POST';
const apiError = (status, type, message) => new Response(JSON.stringify({ type: 'error', error: { type, message } }),
  { status, headers: { 'content-type': 'application/json' } });
const REFUSAL = F.ok(F.GOOD, { stop_reason: 'refusal' });
const MODEL = 'claude-haiku-5-5';

// ------------------------------------------------------------------------------------------------ L1 the locks

test('L1. an unchanged re-run keeps both CHECKs (same OIDs, still validated) and reads no stored row; a word change re-makes them NOT VALID under the lock (new writes still held), section 11 validates them; a row another session described before the lock is rebuilt under it', async () => {
  const db = await D.makeDb();
  const ids = await D.seed(db, { cc: 4, pp: 2, gemini: 0, inline: 0, cdnPP: 0 });
  const real = D.sqlFile('photo_describe_setup.sql');
  await D.execNotices(db, real);
  const choices = Object.assign({}, C.normalizeChoices(F.GOOD).choices, { view: 'on_roof' });
  const oldWords = C.buildSentence(choices);
  assert.match(oldWords, /^Rooftop view of /);
  // one photo described as the job's write path would store it, and the ledger the job keeps
  await db.query(`update public.companycam_photos set ai_choices = $1::jsonb, ai_model = $2, ai_description = public.photo_ai_sentence($1::jsonb),
                  ai_captioned_at = now() where id = $3`, [JSON.stringify(choices), MODEL, ids.cc[0]]);
  await db.query(`insert into public.photo_ai_batches (batch_id, kind, status, n, model, reserved_usd, cost_usd, collected_at, deleted_at)
                  values ('msgbatch_l1', 'run', 'collected', 1, $1, 0, 0, now(), now())`, [MODEL]);
  const rules = async () => (await db.query(`select conname, oid::int as oid, convalidated as valid, obj_description(oid, 'pg_constraint') as mark
      from pg_constraint where conname in ('project_photos_ai_rules', 'companycam_photos_ai_rules') order by conname`)).rows;
  const first = await rules();
  assert.equal(first.length, 2);
  for (const r of first) { assert.equal(r.valid, true); assert.match(r.mark, /^photo_describe rules [0-9a-f]{32}$/); }

  // how many stored rows 2b-pre read, told just before the lock
  const peek = `do $peek$ begin raise notice 'PEEK seen %', (select count(*) from _pd_seen); end $peek$;\n`;
  const atLock = (s, extra) => { const i = s.indexOf('-- 0. the lock:'); assert.ok(i > 0); return s.slice(0, i) + extra + s.slice(i); };

  // (a) the same file again: both CHECKs kept as they are, no stored row read, nothing rebuilt
  const na = await D.execNotices(db, atLock(real, peek));
  say('(a) unchanged re-run:', na.filter(x => /PEEK|rebuilt|validated/.test(x)).join(' | '));
  assert.deepEqual(await rules(), first, 'the same two CHECKs, same OIDs, same marks, still validated');
  assert.ok(na.includes('PEEK seen 0'), 'no stored row was read');
  assert.ok(!na.some(x => /rebuilt/.test(x)));

  // (b) the words for one code change: the main part (to its COMMIT) re-makes both CHECKs NOT VALID. Between the read
  //     before the lock and the lock, "another session" describes a second photo with the OLD words (it still sees the
  //     old functions until this commits: here a savepoint that drops the old CHECK stands in for that session)
  const changed = real.split('Rooftop view').join('Roof top view');
  assert.notEqual(changed, real);
  const late = ids.cc[1];
  const lateWrite = `savepoint late_write;
alter table public.companycam_photos drop constraint companycam_photos_ai_rules;
update public.companycam_photos set ai_choices = '${JSON.stringify(choices)}'::jsonb, ai_model = '${MODEL}', ai_description = '${oldWords}',
       ai_captioned_at = now() where id = '${late}';
release savepoint late_write;
`;
  const cut = changed.indexOf('\ncommit;\n') + '\ncommit;\n'.length;
  const nb = await D.execNotices(db, atLock(changed.slice(0, cut), peek + lateWrite));
  say('(b) main part after a word change:', nb.filter(x => /PEEK|rebuilt/.test(x)).join(' | '));
  assert.ok(nb.includes('PEEK seen 1'), 'the one stored row was read before the lock');
  assert.ok(nb.includes('photo_describe: 2 stored sentence(s) rebuilt from their choices with the current words (Perch 0, CompanyCam 2)'),
            'the stored row (before the lock) and the late one (under it)');
  const mid = await rules();
  for (const r of mid) assert.equal(r.valid, false, r.conname + ' is NOT VALID until section 11');
  assert.notDeepEqual(mid.map(r => r.oid), first.map(r => r.oid));
  const rows = (await db.query(`select id, ai_description from public.companycam_photos where id = any($1) order by id`, [[ids.cc[0], late]])).rows;
  for (const r of rows) assert.match(r.ai_description, /^Roof top view of /, r.id);
  // a NOT VALID CHECK still holds every new write
  await assert.rejects(db.query(`update public.companycam_photos set ai_description = 'Roof top view of a roof seven' where id = $1`, [ids.cc[0]]), /check constraint/);
  await assert.rejects(db.query(`update public.companycam_photos set ai_description = 'A note 42' where id = $1`, [ids.cc[2]]), /check constraint/);

  // (c) section 11: VALIDATE in its own transaction
  const nc = await D.execNotices(db, changed.slice(cut));
  assert.ok(nc.includes('photo_describe CHECKs validated over every row'));
  const after = await rules();
  assert.deepEqual(after.map(r => [r.oid, r.valid]), mid.map(r => [r.oid, true]));

  // (d) the changed file again: kept as they are
  const nd = await D.execNotices(db, atLock(changed, peek));
  assert.ok(nd.includes('PEEK seen 0'));
  assert.deepEqual(await rules(), after);
});

// ------------------------------------------------------------------------------------------------ T 429s

test('T0. pure: a 429 that says a spend limit is reached (its error code, or its words) pauses at once; a plain 429 does not', () => {
  assert.equal(E.spendLimit429({ status: 429, errCode: 'enforced_spend_limit_reached' }), true);
  assert.equal(E.spendLimit429({ status: 429, errCode: null, errMsg: 'You have reached your specified workspace spend limit' }), true);
  assert.equal(E.spendLimit429({ status: 429, errCode: null, errMsg: 'Number of request tokens has exceeded your per-minute rate limit' }), false);
  assert.equal(E.spendLimit429({ status: 400, errCode: 'enforced_spend_limit_reached' }), false);
  assert.equal(E.spendLimit429(null), false);
});

test('T1. a 429 to the batch POST holds new batches (nothing claimed or sent; the database refuses a batch and a test call meanwhile); the second in a row pauses with a plain reason; a resume ends the run of them', async () => {
  const w = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = [429];
  const a = await w.tick();
  let S = await w.state();
  say('first 429:', JSON.stringify(a.run), '| in a row', S.post_429_in_row, '| hold until', S.post_hold_until);
  assert.equal(a.run.refused, 429);
  assert.equal(a.run.too_many, 1);
  assert.equal(S.mode, 'run');
  assert.equal(S.post_429_in_row, 1);
  assert.ok(Date.parse(S.post_hold_until) > Date.now() + (E.CFG.tooManyHoldMinutes - 1) * 60000);
  const posts = w.anthropic.posts.length;
  const b = await w.tick();
  await w.tick();
  assert.ok(b.run.held_until, JSON.stringify(b.run));
  assert.equal(w.anthropic.posts.length, posts, 'no POST while held');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status in ('claimed', 'sending')`), 0, 'nothing claimed');
  const svc = (name, p) => D.rpcAs(w.db, 'service_role', name, p);
  assert.equal((await svc('photo_ai_batch_open', { kind: 'run', model: MODEL, reserved_usd: 0.001, expect_mode: 'run',
                                                   items: [{ s: 'cc', id: w.ids.cc[0], a: 1 }] })).error, 'hold');
  assert.equal((await svc('photo_ai_probe_open', { expect_mode: 'run', model: MODEL, reserved_usd: 0.001, need_usd: 0.001 })).error, 'hold');

  // the hold runs out; the next POST gets a 429 again: the second in a row pauses
  await endHold(w);
  w.anthropic.opts.postMode = [429];
  const c = await w.tick();
  S = await w.state();
  say('second 429:', JSON.stringify(c.run), '|', S.reason);
  assert.equal(c.run.paused, true);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  assert.match(S.reason, /^Anthropic answered "too many requests" \(HTTP 429\) to the batch POST 2 times in a row, at least 30 minutes apart\. Nothing new is sent/);
  assert.equal(await triesUsed(w), 0);
  const posts2 = w.anthropic.posts.length;
  await w.tick(); await w.tick();
  assert.equal(w.anthropic.posts.length, posts2, 'a paused job sends nothing');

  // a resume ends the run of 429s and the hold: the job sends at once and finishes
  await run(w, 'photo_describe_resume.sql');
  S = await w.state();
  assert.deepEqual([S.mode, S.post_429_in_row, S.post_hold_until], ['run', 0, null]);
  await w.runUntilQuiet();
  assert.equal(await described(w), 6);
});

test('T1b. an accepted batch POST ends a run of 429s: a 429 after it holds again, it does not pause', async () => {
  const w = await world({ seed: { cc: 9, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = [429, 'ok', 429];
  await w.tick();
  assert.equal((await w.state()).post_429_in_row, 1);
  await endHold(w);
  const b = await w.tick();
  assert.ok(b.run.batch_id, JSON.stringify(b.run));
  let S = await w.state();
  assert.deepEqual([S.post_429_in_row, S.post_hold_until], [0, null]);
  const c = await w.tick();
  S = await w.state();
  say('after ok then 429:', JSON.stringify(c.run), '|', S.mode, S.post_429_in_row);
  assert.equal(c.run.too_many, 1);
  assert.equal(S.mode, 'run');
});

test('T2. a 429 that says the spend limit is reached pauses at once, saying so (batch POST and test call)', async () => {
  const spend = { refuse: 429, code: 'enforced_spend_limit_reached', message: 'You have reached your specified workspace spend limit.' };
  const w = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = [spend];
  const a = await w.tick();
  const S = await w.state();
  say('POST:', JSON.stringify(a.run), '|', S.reason);
  assert.equal(a.run.spend_limit, true);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  // round 13: the same words as a 400 that says so (round13 S1)
  assert.match(S.reason, /^the Anthropic account's spending limit is reached \(HTTP 429 to the batch POST, enforced_spend_limit_reached\): .*Nothing new is sent/);
  assert.equal(await triesUsed(w), 0);

  const w2 = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w2, 'run', { batch_n: 3, probe_ok: false });
  w2.anthropic.opts.probeMode = [spend];
  const b = await w2.tick();
  const S2 = await w2.state();
  say('test call:', JSON.stringify(b.run), '|', S2.reason);
  assert.equal(b.run.probe, 'too many requests');
  assert.deepEqual([S2.mode, S2.resume_mode], ['paused', 'run']);
  assert.match(S2.reason, /^the Anthropic account's spending limit is reached \(HTTP 429 to the test call, enforced_spend_limit_reached\)/);
  assert.equal(w2.anthropic.posts.length, 0);
});

test('T3. a 429 to the test call holds too: no test call each pass, and the second in a row pauses', async () => {
  const w = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: false });
  w.anthropic.opts.probeMode = [429];
  const a = await w.tick();
  say('first:', JSON.stringify(a.run));
  assert.deepEqual([a.run.probe, a.run.too_many], ['too many requests', 1]);
  assert.equal((await w.state()).mode, 'run');
  for (let i = 0; i < 3; i++) await w.tick();
  assert.equal(w.anthropic.probes, 1, 'one test call, not one per pass');
  await endHold(w);
  w.anthropic.opts.probeMode = [429];
  await w.tick();
  const S = await w.state();
  say('second:', S.reason);
  assert.equal(w.anthropic.probes, 2);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  assert.match(S.reason, /to the test call 2 times in a row/);
  assert.equal(await triesUsed(w), 0);
});

// ------------------------------------------------------------------------------------------------ W refusal waves

test('W0. pure: a wave is more than a fifth of the batch and at least three; the refused outcomes then go back with no try used', () => {
  const outs = k => Array.from({ length: 10 }, (_, i) => (i < k ? { rule: 'refused', retry: false } : { ok: true }));
  for (const [k, want] of [[1, false], [2, false], [3, true], [4, true]]) {
    const o = outs(k);
    const v = E.refusalWave(o, 10);
    assert.equal(v.wave, want, String(k));
    assert.equal(o.filter(x => x.release).length, want ? k : 0);
  }
  assert.equal(E.refusalWave(outs(3), 20).wave, false, 'three of twenty is not more than a fifth');
});

test('W1. a refusal wave in a run batch: the refused photos go back with no try used and the job pauses saying so; a single refusal stays final', async () => {
  const w = await world({ seed: { cc: 10, pp: 0 }, anthropic: { bySend: true } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const refused = w.ids.cc.slice(0, 4);
  w.anthropic.opts.script = Object.fromEntries(refused.map(id => ['cc-' + id, [REFUSAL, F.ok()]]));
  await w.tick();                                    // sent
  const t = await w.tick();                          // collected: a wave
  const S = await w.state();
  say('wave:', JSON.stringify(t.collected), '|', S.reason);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  assert.match(S.reason, /^run batch: the model declined to describe 4 of 10 photos \(refusals\)\. So many at once is not about each photo/);
  assert.match(S.reason, /\(in this batch 4 went back with no try used, 0 were given up\)/);
  const q = await w.sql(`select status, attempts, soft_rule from public.photo_ai_queue where photo_id = any($1)`, [refused]);
  assert.deepEqual(q.map(r => [r.status, r.attempts, r.soft_rule]), refused.map(() => ['waiting', 0, 'refused']));
  assert.equal(await described(w), 6);
  await run(w, 'photo_describe_resume.sql');
  await skipWaits(w);
  await w.runUntilQuiet();
  assert.equal(await described(w), 10, 'each refused photo is described when it comes back');

  // a single refusal in a batch of ten: final for that photo, no pause
  const w2 = await world({ seed: { cc: 10, pp: 0 } });
  await startIn(w2, 'run', { batch_n: 10, probe_ok: true });
  w2.anthropic.opts.script = { ['cc-' + w2.ids.cc[0]]: [REFUSAL, REFUSAL] };
  await w2.tick(); await w2.tick();
  const S2 = await w2.state();
  const q2 = (await w2.sql(`select status, last_rule from public.photo_ai_queue where photo_id = $1`, [w2.ids.cc[0]]))[0];
  assert.equal(S2.mode, 'run', String(S2.reason));
  assert.deepEqual([q2.status, q2.last_rule], ['gave_up', 'refused']);
});

test('W2. a refusal wave in the pilot pauses it as judged, so a resume sends a NEW pilot instead of pausing again on the same one', async () => {
  const w = await world({ seed: { cc: 8, pp: 0 } });
  await w.sql(`update public.companycam_photos set project_id = 'q' || id`);
  await startIn(w, 'pilot', { pilot_n: 8, batch_n: 10, probe_ok: true });
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.slice(0, 3).map(id => ['cc-' + id, [REFUSAL, REFUSAL]]));
  await w.tick();
  await w.tick();
  let S = await w.state();
  const oldPilot = Number(S.pilot.ledger_id);
  say('pilot wave:', S.reason, '| report', JSON.stringify(S.pilot_report));
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
  assert.match(S.reason, /^pilot batch: the model declined to describe 3 of 8 photos \(refusals\)/);
  assert.deepEqual([Number(S.pilot_report.ledger_id), S.pilot_report.refusal_wave, S.pilot_report.passed], [oldPilot, true, false]);
  await run(w, 'photo_describe_resume.sql');
  await skipWaits(w);                                // the three refused photos may be claimed again
  w.anthropic.opts.script = {};                      // (the build was fixed)
  const t = await w.tick();
  S = await w.state();
  say('after the resume:', JSON.stringify(t.pilot), '|', S.mode);
  assert.equal(S.mode, 'pilot');
  assert.ok(t.pilot.batch_id, 'a new pilot was sent');
  assert.ok(Number(S.pilot.ledger_id) > oldPilot);
});

// ------------------------------------------------------------------------------------------------ U undo during the test call

test('U1. undo_descriptions while the one-off test call is in flight: its answer, logged after the undo, cannot set probe_ok back to true (its cost is booked); nothing is sent; after the resume a new call proves the request', async () => {
  const w = await world({ seed: { cc: 4, pp: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: false });
  let undone = false;
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (!undone && u.origin === F.FAKE_BASE && u.pathname === '/v1/messages' && isPost(init)) {
      undone = true;                                 // RUNBOOK H while the call is out: pause, then undo
      await run(w, 'photo_describe_pause.sql');
      await run(w, 'photo_describe_undo_descriptions.sql');
    }
    return w.fetch(url, init);
  };
  const t = await w.tick({ fetch: f });
  const S = await w.state();
  const row = (await w.sql(`select status, cost_usd::float8 as cost from public.photo_ai_batches where kind = 'probe'`))[0];
  say('pass:', JSON.stringify(t.run), '| probe_ok', S.probe_ok, '| mode', S.mode, '| probe row', JSON.stringify(row));
  assert.ok(undone);
  assert.equal(S.probe_ok, false, 'the call booked before the undo did not prove the build the job resumes with');
  assert.equal(S.mode, 'paused');
  assert.equal(row.status, 'collected');
  assert.ok(row.cost > 0, 'its cost is still booked');
  assert.equal(w.anthropic.posts.length, 0, 'nothing was sent');
  // the database rule itself: a call booked at or below pilot_after_id never sets probe_ok
  const svc = (name, p) => D.rpcAs(w.db, 'service_role', name, p);
  await w.sql(`update public.photo_ai_state set mode = 'run' where id = 1`);
  const op = await svc('photo_ai_probe_open', { expect_mode: 'run', model: MODEL, reserved_usd: 0.001, need_usd: 0.001 });
  await w.sql(`update public.photo_ai_state set pilot_after_id = $1 where id = 1`, [op.ledger_id]);
  const lg = await svc('photo_ai_probe_log', { ledger_id: op.ledger_id, outcome: 'answered', ok: true, cost_usd: 0.0002, note: 'probe ok' });
  assert.deepEqual([lg.ok, lg.proved], [true, false]);
  assert.equal((await w.state()).probe_ok, false);
  // a call booked after the undo proves the request as before: back in run (standing in for the resume's dry run and
  // pilot), the next pass makes a NEW test call, which proves it, and the job finishes
  await w.sql(`update public.photo_ai_state set mode = 'run', pilot_after_id = $1::bigint - 1 where id = 1`, [op.ledger_id]);
  await w.runUntilQuiet(30);
  assert.equal((await w.state()).probe_ok, true);
  assert.equal(await described(w), 4);
  assert.equal(w.anthropic.probes, 2);
});

// ------------------------------------------------------------------------------------------------ P path-named 400

test('P0. pure: requestPath names the path a message names, and nothing else', () => {
  assert.equal(E.requestPath('messages.#.content.#.image.source.base64: image exceeds # MB maximum'), 'messages.#.content.#.image.source.base64');
  assert.equal(E.requestPath('output_config.format.schema: too many enum values'), 'output_config.format.schema');
  assert.equal(E.requestPath('messages.0.content.12.image.source.media_type: Input should be a supported media type'),
               'messages.#.content.#.image.source.media_type');
  assert.equal(E.requestPath('Could not process image'), null);
  assert.equal(E.requestPath('max_tokens: too large'), null);
});

test('P1. a 400 at the test call that names a request path pauses with a reason naming that path; the photo goes back marked, so the resume tests another photo first and finishes', async () => {
  const w = await world({ seed: { cc: 6, pp: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: false });
  const first = (await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 6, peek: true, studio_min_side: 1000 })).items[0].id;
  for (const [p] of w.cdn) if (p.includes(first)) w.cdn.set(p, F.fixture('rot6.jpg'));
  // Anthropic refuses the test call whenever it carries THAT photo's image block, naming the block's path
  let bad = null;
  const seen = [];
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === F.FAKE_BASE && u.pathname === '/v1/messages' && isPost(init)) {
      const data = JSON.parse(init.body).messages[0].content[0].source.data;
      if (bad === null) bad = data;
      seen.push(data === bad ? 'that photo' : 'another photo');
      if (data === bad) return apiError(400, 'invalid_request_error', 'messages.0.content.0.image.source.base64: image exceeds 5 MB maximum');
    }
    return w.fetch(url, init);
  };
  const a = await w.tick({ fetch: f });
  let S = await w.state();
  say('pass:', JSON.stringify(a.run), '|', S.reason);
  assert.equal(a.run.probe, 'refused');
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  assert.match(S.reason, /^the first test call was refused \(HTTP 400, invalid_request_error\) at messages\.#\.content\.#\.image\.source\.base64: Anthropic names a part of the request, so the request as this build makes it is wrong there - not the photo as such/);
  assert.doesNotMatch(S.reason, /not an image/);
  const q = (await w.sql(`select status, attempts, soft_rule from public.photo_ai_queue where photo_id = $1`, [first]))[0];
  assert.deepEqual([q.status, q.attempts, q.soft_rule], ['waiting', 0, 'request error'], 'back with no try used, marked');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where photo_id <> $1 and (status <> 'waiting' or attempts <> 0 or soft_rule is not null)`, [first]), 0);
  // the resume: the request is tested with another photo first; it passes, and the job finishes
  await run(w, 'photo_describe_resume.sql');
  await skipWaits(w);
  const b = await w.tick({ fetch: f });
  S = await w.state();
  say('after the resume:', JSON.stringify(b.run), '| test calls:', seen.join(', '));
  assert.deepEqual(seen, ['that photo', 'another photo']);
  assert.equal(S.mode, 'run', String(S.reason));
  assert.equal(b.run.probe, 'ok');
  await w.runUntilQuiet();
  assert.equal(await described(w), 6);
});

// ------------------------------------------------------------------------------------------------ M empty results

test('M1. batchMarker: an ended batch whose results stream is empty is unexplained ({ok:false}), never "not this job\'s": a pending row of the same size made then is not given up', async () => {
  const w = await world({ seed: { cc: 3, pp: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.postMode = ['networkNoCreate'];
  const a = await w.tick();
  await backdate(w, a.run.pending, 31);
  const row = await ledger(w, a.run.pending);
  const made = new Date(row.created_at).toISOString();
  w.anthropic.batches.set('msgbatch_empty', { id: 'msgbatch_empty', processing_status: 'ended', created_at: made,
    requests: ['cc-1-a1-l999999', 'cc-2-a1-l999999', 'cc-3-a1-l999999'], results: [] });
  w.anthropic.batches.set('msgbatch_theirs', { id: 'msgbatch_theirs', processing_status: 'ended', created_at: made,
    requests: ['cc-9-a1-l999999'], results: null });
  const ctx = E.setupCtx({ fetch: w.fetch, env: F.ENV });
  assert.deepEqual(await E.batchMarker(ctx, 'msgbatch_empty', Date.now() + 30000), { ok: false, empty: true });
  assert.deepEqual(await E.batchMarker(ctx, 'msgbatch_theirs', Date.now() + 30000), { ok: true, ledger: '999999' });
  const t = await w.tick();
  say('collected:', JSON.stringify(t.collected));
  assert.ok(t.collected.some(c => /could not be read; still waiting/.test(c.lookup || '')));
  assert.equal((await ledger(w, a.run.pending)).status, 'pending', 'not given up while that batch is unexplained');
  assert.equal(await triesUsed(w), 0);
});

// ------------------------------------------------------------------------------------------------ N new codes

export const EXAMPLES = [
  { subject: 'attic', view: 'attic_or_interior', stage: 'inspection', where: 'valley', people: 'none', weather: 'wet',
    parts: ['deck_boards', 'rafters'], materials: ['plywood'], colours: [], conditions: ['water_stain', 'active_leak'], equipment: [] },
  { subject: 'house', view: 'from_ground', stage: 'before', where: 'back', people: 'none', weather: 'dry',
    parts: ['shingles', 'gutter', 'fence'], materials: ['asphalt_shingle'], colours: ['brown'],
    conditions: ['missing_shingles', 'fallen_tree', 'animal_damage'], equipment: ['tarp'] },
  { subject: 'house', view: 'close_up', stage: 'inspection', where: 'edge', people: 'none', weather: 'dry',
    parts: ['drip_edge', 'ac_condenser', 'driveway_patio'], materials: ['aluminum', 'concrete'], colours: ['grey'],
    conditions: ['soft_metal_dents', 'missing_drip_edge'], equipment: ['ladder'] }
];

test('N1. the round-11 codes: each is in the lists and the schema, builds a sentence the database builds the same way; three examples', async () => {
  const added = { conditions: ['active_leak', 'fallen_tree', 'animal_damage', 'missing_drip_edge', 'soft_metal_dents'],
                  parts: ['fence', 'ac_condenser', 'driveway_patio'], materials: ['concrete'] };
  const schema = C.choiceSchema();
  for (const [f, codes] of Object.entries(added)) {
    for (const c of codes) {
      assert.ok(C.CODES[f].includes(c), f + '.' + c);
      assert.ok(schema.properties[f].items.enum.includes(c), 'schema ' + f + '.' + c);
      assert.doesNotMatch(C.phrase(f, c), /[0-9]|insurance|retail/i);
    }
  }
  const db = await D.makeDb();
  await D.execNotices(db, D.sqlFile('photo_describe_setup.sql'));
  for (const ex of EXAMPLES) {
    const nc = C.normalizeChoices(ex);
    assert.ok(nc.ok);
    const js = C.buildSentence(nc.choices);
    const r = (await db.query(`select public.photo_ai_choices_ok($1::jsonb) ok, public.photo_ai_sentence($1::jsonb) s`, [JSON.stringify(nc.choices)])).rows[0];
    say('example:', js);
    assert.equal(r.ok, true);
    assert.equal(r.s, js);
    assert.ok(C.sentenceOk(js));
    assert.doesNotMatch(js, /[0-9]/);
  }
});
