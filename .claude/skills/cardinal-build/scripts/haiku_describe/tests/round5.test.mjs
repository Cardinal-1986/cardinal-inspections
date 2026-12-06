// round5.test.mjs - the round-5 review fixes (the round-3 reviewers' list), each against the stand-in world
// (PGlite + the real setup SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and
// storage). Fake data only: every name, street and word below is made up.
//   G1  'invalid request' results that are not about the image have a memory: a photo put back after a batch with
//       many of them comes back in a later batch on its own (at most one per claim), and is given up if it is refused
//       again; the share clause (2 or more over 5%) needs a batch of at least 10. Round 8: images Anthropic cannot
//       process ('Could not process image') are counted the same way on their own (G1e): one is that photo's own,
//       given up as 'image unreadable'; many at once go back with no try used and pause
//   G2  (retired in round 7 with the free-text filters)
//   G3  the one-off test call: a photo refused for its image is set aside and the next is tried; given up as 'image
//       unreadable' once one passes; if every one tried is refused, they go back with no try used and the job pauses
//       (round 8, G3c); any other refusal (the model, the format, the request) pauses at once
//   G4  'off' still deletes at Anthropic the batches whose answers are stored; undo_remove refuses while a batch
//       is still there, and pause (from off as well) lets the passes collect and delete it
//   G5  ANTHROPIC_BASE_URL is ignored in production
//   G6  a NULL inside the choices is refused by both CHECKs; an older, weaker CHECK of the same name is replaced by a
//       re-run of the setup (round 8: it re-makes both its CHECKs every time)
//   G7  a results download that breaks off partway is a soft failure; a batch past 29 days whose results cannot be
//       downloaded is gone
//   G9  (retired in round 7 with the free-text filters)
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, ok, fixture, invalidReq, badRequest, FAKE_BASE, ENV } from './lib/fakes.mjs';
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

test('G1. two requests refused as invalid (not for the image) in a small batch pause the run once; after the resume each is given up on its own', async () => {
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 2);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [badRequest, badRequest]]));
  await startIn(w, 'run', { batch_n: 150, probe_ok: true });
  const pauses = await settle(w, bad);
  const q = await w.sql(`select photo_id, status, attempts, last_rule from public.photo_ai_queue where photo_id = any($1) order by 1`, [bad]);
  say('pauses:', pauses.length, '|', pauses[0]);
  say('the two photos:', JSON.stringify(q));
  assert.equal(pauses.length, 1, 'paused once, not again and again');
  assert.match(pauses[0], /^run batch: 2 of 12 requests were refused as invalid \(2 request error\)\. So many at once points at the request .*in this batch 2 went back with no try used, 0 were given up\. Check the build, then resume/);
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

test('G1b. three requests refused as invalid in a full backlog batch: one pause, then each is given up on its own', async () => {
  const w = await world({ seed: { cc: 170, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 3);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [badRequest, badRequest]]));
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
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [badRequest, badRequest]]));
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

test('G1e. round 8: a batch where many images cannot be processed pauses once (they go back with no try used); after the resume each comes back on its own and is given up if refused again', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 12);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [invalidReq, invalidReq]]));
  await startIn(w, 'run', { batch_n: 30, probe_ok: true });
  const pauses = await settle(w, bad, 80);
  const q = await w.sql(`select status, attempts, last_rule from public.photo_ai_queue where photo_id = any($1)`, [bad]);
  say('pauses', pauses.length, '|', pauses[0], '| the twelve:', JSON.stringify([...new Set(q.map(r => r.status + '/' + r.attempts + '/' + r.last_rule))]));
  assert.equal(pauses.length, 1, 'one pause, not one per batch');
  assert.match(pauses[0], /^run batch: 12 of 30 requests were refused as invalid \(12 image unreadable\)\..*in this batch 12 went back with no try used, 0 were given up/);
  assert.ok(q.every(r => r.status === 'gave_up' && r.attempts === 1 && r.last_rule === 'image unreadable'), JSON.stringify(q));
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 18);
  for (const id of bad) assert.equal(w.anthropic.sentPerPhoto.get('cc-' + id), 2, 'sent twice: once with the others, once on its own');
  const marked = await w.sql(`select items from public.photo_ai_batches where kind = 'run' order by id`);
  assert.ok(marked.slice(1).every(r => r.items.filter(x => x.r).length <= 1), 'at most one marked photo per later batch');
});

// ------------------------------------------------------------------------------------------------ G2
// G2/G9 (street names after tag, colour and terrain words, lettering, split numbers and orders, refused by the route
// and photo_ai_text_rule) were retired in round 7: the model writes no text (choices.test.mjs, sql.test.mjs).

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

test('G3. the test call: a photo refused for its image is given up as image unreadable and the next one is tried; the batch goes without it', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 6, probe_ok: false });
  const peek = await rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 6, pilot: true, peek: true });
  const firstId = peek.items[0].id;
  w.cdn.set(new URL(peek.items[0].srcs.find(x => x.kind === 'cdn').src).pathname, fixture('prog.jpg'));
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
  assert.deepEqual([q.status, q.attempts, q.last_rule], ['gave_up', 1, 'image unreadable']);
  assert.deepEqual(await w.leakReport(), []);
});

test('G3b. the test call refused for anything but the image pauses at once, naming the request; nothing is given up, no try used', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'pilot', { pilot_n: 6, probe_ok: false });
  const f = probeRefuses(w, () => true, 'output_config.format.schema: too many enum values');
  const out = await w.tick({ fetch: f });
  const S = await w.state();
  say('probes:', f.seen.join(','), '|', S.reason);
  assert.deepEqual(f.seen, ['bad'], 'one refusal is enough: it is not about a photo');
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
  // round 11: the reason names the path the message names (the request as built), never the image
  assert.match(S.reason, /the first test call was refused \(HTTP 400, invalid_request_error\) at output_config\.format\.schema: Anthropic names a part of the request/);
  assert.equal(out.pilot.probe, 'refused');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status <> 'waiting' or attempts <> 0`), 0, 'no try used');
  assert.equal(w.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, 0);
});

test('G3c. round 8: the test call refused for the image of every photo tried: none is given up, each goes back with no try used (marked), nothing is sent, the job pauses', async () => {
  const w = await world({ seed: { cc: 5, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: false });
  const f = probeRefuses(w, () => true, 'Could not process image');
  const out = await w.tick({ fetch: f });
  const S = await w.state();
  const q = await w.sql(`select status, attempts, soft_rule from public.photo_ai_queue order by status`);
  say('pass:', JSON.stringify(out.run), '| queue:', JSON.stringify(q), '|', S.reason);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'run']);
  assert.match(S.reason, /each of the 3 photos tried was refused as an image Anthropic could not process \(image unreadable\)\. 3 went back with no try used and 0 were given up/);
  assert.equal(f.seen.length, E.CFG.probeTries);
  assert.equal(out.run.probe, 'each photo tried was refused for its image');
  assert.equal(out.run.probe_put_back, E.CFG.probeTries);
  assert.equal(q.filter(r => r.status === 'gave_up').length, 0, 'nothing given up');
  assert.equal(q.filter(r => r.soft_rule === 'image unreadable').length, E.CFG.probeTries);
  assert.ok(q.every(r => r.attempts === 0), 'no try used');
  assert.equal(w.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, 0);
  // after the resume the photos never refused go first (a marked one last); they are fine: a batch goes
  await resume(w);
  await skipWaits(w);
  const out2 = await w.tick();
  assert.equal(out2.run.probe, 'ok');
  assert.equal(out2.run.submitted, 5 - E.CFG.probeTries + 1);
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

test('G4b. undo: undo_descriptions (like undo_remove) refuses while a batch is still at Anthropic; pause (from off) collects and deletes it, then both go through', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const t = await w.tick();                                  // a batch goes out and stays in flight
  const batchId = t.run.batch_id;
  assert.ok(batchId);
  await run(w, 'photo_describe_off.sql');
  // round 9: the undo of the descriptions holds the same guard as undo_remove - a batch collected after it would
  // write descriptions again - and changes nothing when it refuses
  for (const f of ['photo_describe_undo_descriptions.sql', 'photo_describe_undo_remove.sql']) {
    await assert.rejects(run(w, f), e => e.message.includes(batchId), f);
    await w.db.exec('rollback');
  }
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_batches where batch_id = $1`, [batchId]), 1, 'the id is kept');
  assert.equal((await w.state()).mode, 'off', 'the refusal changed nothing');
  await run(w, 'photo_describe_pause.sql');                 // works from off: a paused job collects and deletes
  assert.equal((await w.state()).mode, 'paused');
  w.anthropic.opts.autoEnd = true;
  await w.tick();
  const row = (await w.sql(`select status, deleted_at, counts->>'written' written from public.photo_ai_batches where batch_id = $1`, [batchId]))[0];
  say('after the paused pass:', JSON.stringify(row));
  assert.equal(row.status, 'collected');
  assert.ok(row.deleted_at, 'deleted at Anthropic');
  assert.equal(row.written, '6', 'its answers were stored (paid for once)');
  assert.ok(w.anthropic.deleted.includes(batchId));
  await run(w, 'photo_describe_undo_descriptions.sql');
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 0);
  assert.equal((await w.state()).mode, 'paused', 'left paused');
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

test('G6. a NULL inside the choices is refused by both CHECKs, from any writer; the collector refuses it as bad choices', async () => {
  const w = await world({ seed: { cc: 2, pp: 2, gemini: 0, inline: 0, cdnPP: 0 } });
  const C = await import(WT + '/api/_describe_choices.js');
  const good = C.normalizeChoices(GOOD).choices;
  const text = C.buildSentence(good);
  const tryWrite = async (table, id, choices) => {
    try {
      await w.db.transaction(async tx => {
        await tx.query(`update public.${table} set ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb where id::text = $1`,
                       [id, text, JSON.stringify(choices)]);
        throw new Error('ROLLBACK_OK');
      });
    } catch (e) { return e.message === 'ROLLBACK_OK' ? 'allowed' : 'refused'; }
  };
  const pp = (await w.sql(`select id::text id from public.project_photos limit 1`))[0].id;
  for (const [table, id] of [['companycam_photos', w.ids.cc[0]], ['project_photos', pp]]) {
    assert.equal(await tryWrite(table, id, Object.assign({}, good, { parts: ['shingles', null] })), 'refused', table);
    assert.equal(await tryWrite(table, id, Object.assign({}, good, { view: null })), 'refused', table);
    assert.equal(await tryWrite(table, id, good), 'allowed', table);
  }
  const c = await rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 1, pilot: false });
  const it = c.items[0];
  await w.sql(`update public.photo_ai_state set mode = 'run' where id = 1`);
  const o = await rpcAs(w.db, 'service_role', 'photo_ai_batch_open', { kind: 'run', model: 'claude-haiku-5-5', reserved_usd: 0.001,
    items: [{ s: it.source, id: it.id, a: 1 }] });
  await rpcAs(w.db, 'service_role', 'photo_ai_batch_sent', { ledger_id: o.ledger_id, batch_id: 'msgbatch_nullchoice' });
  await rpcAs(w.db, 'service_role', 'photo_ai_batch_take', { ledger_id: o.ledger_id });
  const col = await rpcAs(w.db, 'service_role', 'photo_ai_batch_collect', { ledger_id: o.ledger_id, model: 'claude-haiku-5-5', cost_usd: 0.0001,
    outcomes: [{ source: it.source, id: it.id, ok: true, text, choices: Object.assign({}, good, { parts: ['shingles', null] }) }] });
  assert.deepEqual([col.written, col.database_refused], [0, 1]);
});

test('G6b. round 8: a re-run of the setup re-makes its own two rule CHECKs, so an older, weaker one of the same name is replaced; it drops no other constraint', async () => {
  const db = await makeDb();
  await seed(db, { cc: 1, pp: 0, gemini: 0 });
  await db.exec(sqlFile('photo_describe_setup.sql'));
  await db.exec(`alter table public.companycam_photos drop constraint companycam_photos_ai_rules;
                 alter table public.companycam_photos add constraint companycam_photos_ai_rules
                   check (ai_model is null or ai_description is not distinct from public.photo_ai_sentence(ai_choices))`);
  const notices = await execNotices(db, sqlFile('photo_describe_setup.sql'));
  assert.ok(notices.includes('photo_describe checks passed'));
  const defs = (await db.query(`select conname, convalidated, pg_get_constraintdef(oid) d from pg_constraint
                                 where conname in ('project_photos_ai_rules', 'companycam_photos_ai_rules') order by 1`)).rows;
  assert.equal(defs.length, 2);
  for (const c of defs) {
    assert.equal(c.convalidated, true, c.conname);
    for (const part of ['photo_ai_models()', 'photo_ai_choices_ok(ai_choices)', 'photo_ai_sentence(ai_choices)', '[0-9]', '(insurance|retail)']) {
      assert.ok(c.d.includes(part), c.conname + ' lacks ' + part);
    }
  }
  // the only constraints the setup drops are its own two rule CHECKs
  const NL = String.fromCharCode(10);
  const statements = sqlFile('photo_describe_setup.sql').split(NL).filter(l => !l.trim().startsWith('--')).join(NL);
  const drops = [...statements.matchAll(/drop constraint if exists ([a-z_]+)/gi)].map(m => m[1]).sort();
  assert.deepEqual(drops, ['companycam_photos_ai_rules', 'project_photos_ai_rules']);
  assert.equal((statements.match(/drop constraint/gi) || []).length, 2);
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
