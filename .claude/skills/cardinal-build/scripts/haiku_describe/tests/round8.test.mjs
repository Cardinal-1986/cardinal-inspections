// round8.test.mjs - the round-8 review fixes, each against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   H1-H3  (finding 1) the one-off test call: a photo refused for its image is given up only once a later call proves
//          the request (or on its second refusal). Every photo tried refused: none is given up, each goes back with no
//          try used (marked) and the job pauses with a plain reason. An image refusal is only Anthropic's own text for
//          one picture with no request path; a message that names a path in the request is the request's.
//          retry_image_unreadable puts the photos given up that way back.
//   H4-H5  (finding 2) run batches: many images refused at once (or many path-named refusals) go back with no try used
//          and pause; a pause reason says what the collector actually did (its own counts), and an image refused on
//          its own is never counted as "put back".
//   H6     (finding 3) ai_model holds only a model the job prices (photo_ai_models, generated from PRICES), from any
//          writer; batch_open and the collector refuse any other, and the collector refuses one that is not its batch's.
//   H7-H8  (finding 4) a re-run of the setup after a word change rebuilds every stored sentence from its stored choices
//          and re-makes and re-checks both CHECKs; a stored code or model the lists no longer have stops it clearly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, ok, invalidReq, expired, FAKE_BASE } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { makeDb, seed, sqlFile, execNotices, rpcAs, fingerprints } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const C = await import(WT + '/api/_describe_choices.js');
const say = (...a) => console.log('   ', ...a);
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const run = (w, f) => execNotices(w.db, sqlFile(f));
const resume = w => run(w, 'photo_describe_resume.sql');
const skipWaits = w => w.sql(`update public.photo_ai_queue set not_before = now() - interval '1 second' where not_before > now()`);
const isPost = init => String((init && init.method) || 'GET').toUpperCase() === 'POST';
const apiError = (status, type, message) => new Response(JSON.stringify({ type: 'error', error: { type, message } }),
  { status, headers: { 'content-type': 'application/json' } });
const gaveUp = (w, rule) => n(w, `select count(*)::int n from public.photo_ai_queue where status = 'gave_up' and last_rule = $1`, [rule]);

// a fetch that refuses every one-off test call as invalid with the given message (batches go to the fake as usual)
function probeRefusesAll(w, message) {
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === FAKE_BASE && u.pathname === '/v1/messages' && isPost(init)) {
      f.calls++;
      return apiError(400, 'invalid_request_error', message);
    }
    return w.fetch(url, init);
  };
  f.calls = 0;
  return f;
}

// ------------------------------------------------------------------------------------------------ finding 1

test('H1. an image refusal is only Anthropic\'s own text for one picture with no request path; a path-named refusal is a request error', () => {
  for (const m of ['Could not process image', 'could not process image.', 'Image is too large', 'image exceeds the maximum size',
                   'Unsupported image format']) {
    assert.equal(E.imageRefusal(m), true, m);
  }
  for (const m of ['messages.0.content.0.image.source.base64: invalid base64 data',
                   E.redact('messages.0.content.0.image.source.media_type: Input should be a supported media type'),
                   'messages.#.content.#.image.source.base64: Could not process image',
                   'output_config.format.schema: too many enum values', 'max_tokens: too large for this model',
                   'media type not allowed here', 'the request could not be decoded', 'invalid picture field', '', null, undefined]) {
    assert.equal(E.imageRefusal(m), false, String(m));
  }
  const line = message => ({ custom_id: 'cc-1-a1-l1', result: { type: 'errored', error: { type: 'error', error: { type: 'invalid_request_error', message } } } });
  assert.equal(E.judgeLine(line('Could not process image')).rule, 'image unreadable');
  assert.equal(E.judgeLine(line('messages.0.content.0.image.source.base64: invalid base64 data')).rule, 'request error');
  assert.equal(E.judgeLine(line('messages.0.content.0.image.source.media_type: not supported')).rule, 'request error');
});

test('H2. probeAside: given up once a later call passed or on a second refusal; back with no try used otherwise', () => {
  const a = { item: { source: 'cc', id: 'a' } }, b = { item: { source: 'cc', id: 'b', r: true } };
  const passed = E.probeAside({ ok: true, aside: [a, b] });
  assert.deepEqual(passed.items.map(x => x.outcome + '/' + x.rule), ['final/image unreadable', 'final/image unreadable']);
  assert.deepEqual([passed.gaveUp, passed.putBack], [2, 0]);
  const all = E.probeAside({ ok: false, imagesRefused: true, aside: [a, b] });
  assert.deepEqual(all.items.map(x => x.id + ':' + x.outcome + '/' + (x.rule || '')),
                   ['a:transient/image unreadable', 'b:final/image unreadable'], 'a fresh one goes back (soft, marked); a repeat is given up');
  assert.deepEqual([all.gaveUp, all.putBack], [1, 1]);
  const fatal = E.probeAside({ ok: false, fatal: true, aside: [a, b] });
  assert.deepEqual(fatal.items.map(x => x.outcome), ['release', 'release'], 'the request was refused for something else: nothing given up');
  const later = E.probeAside({ ok: false, transient: true, aside: [a] });
  assert.deepEqual(later.items.map(x => x.outcome), ['transient']);
});

test('H3. the test call refuses every image, pass after pass: nothing is lost while it may be the request; the job pauses with a plain reason; retry_image_unreadable puts back what was given up', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: false });
  const f = probeRefusesAll(w, 'Could not process image');

  // pass 1: three fresh photos refused for their image - all back with no try used, marked; paused
  const p1 = await w.tick({ fetch: f });
  const S1 = await w.state();
  say('pass 1:', JSON.stringify(p1.run), '|', S1.reason);
  assert.equal(f.calls, E.CFG.probeTries);
  assert.deepEqual([S1.mode, S1.resume_mode], ['paused', 'run']);
  assert.match(S1.reason, /^the first test call: each of the 3 photos tried was refused as an image Anthropic could not process \(image unreadable\)\. 3 went back with no try used and 0 were given up \(refused before\)\. So many in a row points at the request/);
  assert.equal(await gaveUp(w, 'image unreadable'), 0, 'nothing given up while it may be the request');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where attempts = 0 and status = 'waiting' and soft_rule = 'image unreadable'`), 3);
  assert.equal(w.anthropic.calls.filter(c => c.startsWith('POST /v1/messages/batches')).length, 0);

  // a paused job sends nothing
  const idle = await w.tick({ fetch: f });
  assert.equal(f.calls, E.CFG.probeTries, 'paused: no test call');
  void idle;

  // pass 2 after a resume: the three photos never tried go first and are refused too - back, paused again
  await resume(w); await skipWaits(w);
  await w.tick({ fetch: f });
  assert.equal((await w.state()).mode, 'paused');
  assert.equal(await gaveUp(w, 'image unreadable'), 0);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where soft_rule = 'image unreadable' and attempts = 0`), 6);

  // pass 3: only marked photos are left, one per claim; refused AGAIN on its own: that one is given up, no pause
  await resume(w); await skipWaits(w);
  const p3 = await w.tick({ fetch: f });
  const S3 = await w.state();
  say('pass 3:', JSON.stringify(p3.run), '|', S3.mode);
  assert.equal(S3.mode, 'run', String(S3.reason));
  assert.equal(p3.run.probe_gave_up, 1);
  assert.equal(await gaveUp(w, 'image unreadable'), 1);

  // the build is fixed: the others come back one per batch and are described; retry_image_unreadable puts the one given
  // up back (a dry run changes nothing), and it is described as well
  const end = await w.runUntilQuiet(40);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 5);
  await run(w, 'photo_describe_retry_image_unreadable.dryrun.sql');
  assert.equal(await gaveUp(w, 'image unreadable'), 1, 'the dry run changed nothing');
  const notes = await run(w, 'photo_describe_retry_image_unreadable.sql');
  say(notes.join(' | '));
  assert.ok(notes.includes('retry_image_unreadable: 1 photo(s) back in the work list'));
  assert.ok(notes.includes('retry_image_unreadable checks passed'));
  await w.runUntilQuiet(20);
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 6);
  assert.deepEqual(await w.leakReport(), []);
});

test('H3b. retry_image_unreadable puts back only the photos given up as image unreadable', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  const [a, b, c] = w.ids.cc;
  await w.sql(`insert into public.photo_ai_queue (source, photo_id, status, attempts, last_rule)
               values ('cc', $1, 'gave_up', 1, 'image unreadable'), ('cc', $2, 'gave_up', 1, 'request error'), ('cc', $3, 'gave_up', 1, 'no source')`, [a, b, c]);
  await run(w, 'photo_describe_retry_image_unreadable.sql');
  const q = await w.sql(`select photo_id, last_rule from public.photo_ai_queue order by photo_id`);
  assert.deepEqual(q.map(r => r.last_rule), ['request error', 'no source']);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_work where photo_id = $1`, [a]), 1, 'back in the work list');
});

// ------------------------------------------------------------------------------------------------ finding 2

test('H4. every request of a run batch refused with a path-named image-block message: a request error, back with no try used, paused saying so (nothing given up)', async () => {
  const w = await world({ seed: { cc: 15, pp: 0, gemini: 0 } });
  const pathMsg = { type: 'errored', error: { type: 'error', error: { type: 'invalid_request_error',
                    message: 'messages.0.content.0.image.source.base64: invalid base64 data' } } };
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(id => ['cc-' + id, [pathMsg, pathMsg]]));
  await startIn(w, 'run', { batch_n: 15, probe_ok: true });
  const end = await w.runUntilQuiet(10);
  say(end.S.mode, '|', end.S.reason);
  assert.equal(end.S.mode, 'paused');
  assert.match(end.S.reason, /^run batch: 15 of 15 requests were refused as invalid \(15 request error\)\. So many at once points at the request .*in this batch 15 went back with no try used, 0 were given up\. Check the build, then resume/);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'gave_up'`), 0, 'nothing given up');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'waiting' and attempts = 0 and soft_rule = 'request error'`), 15);
});

test('H4b. sixteen of thirty images refused in one run batch: back with no try used (marked), one pause whose reason is true', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  const bad = w.ids.cc.slice(0, 16);
  w.anthropic.opts.script = Object.fromEntries(bad.map(id => ['cc-' + id, [invalidReq, invalidReq]]));
  await startIn(w, 'run', { batch_n: 30, probe_ok: true });
  await w.tick(); await w.tick();
  const S = await w.state();
  say(S.mode, '|', S.reason);
  assert.equal(S.mode, 'paused');
  assert.match(S.reason, /^run batch: 16 of 30 requests were refused as invalid \(16 image unreadable\)\..*in this batch 16 went back with no try used, 0 were given up/);
  assert.doesNotMatch(S.reason, /errored, expired or were canceled/);
  const q = await w.sql(`select status, attempts, soft_rule from public.photo_ai_queue where photo_id = any($1)`, [bad]);
  assert.ok(q.every(r => r.status === 'waiting' && r.attempts === 0 && r.soft_rule === 'image unreadable'), JSON.stringify(q));
});

test('H5. an image refused on its own is never counted as put back: the pause share and the reason count only what went back', async () => {
  // one image refused (its own: given up) and six expired of ten: six of ten went back - paused, and the reason says
  // six went back and one was given up
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0 }, anthropic: { bySend: true } });
  const [img, ...rest] = w.ids.cc;
  w.anthropic.opts.script = Object.assign({ ['cc-' + img]: [invalidReq] },
    Object.fromEntries(rest.slice(0, 6).map(id => ['cc-' + id, [expired, ok()]])));
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  await w.tick(); await w.tick();
  const S = await w.state();
  say('(a)', S.mode, '|', S.reason);
  assert.equal(S.mode, 'paused');
  assert.equal(S.reason, 'run batch: 6 of 10 requests errored, expired or were canceled (expired); in this batch 6 went back with no try used, 1 was given up');
  assert.equal(await gaveUp(w, 'image unreadable'), 1);

  // one image refused and five expired of ten: five of ten went back, not more than half - no pause
  const w2 = await world({ seed: { cc: 10, pp: 0, gemini: 0 }, anthropic: { bySend: true } });
  const [img2, ...rest2] = w2.ids.cc;
  w2.anthropic.opts.script = Object.assign({ ['cc-' + img2]: [invalidReq] },
    Object.fromEntries(rest2.slice(0, 5).map(id => ['cc-' + id, [expired, ok()]])));
  await startIn(w2, 'run', { batch_n: 10, probe_ok: true });
  await w2.tick(); await w2.tick();
  const S2 = await w2.state();
  say('(b)', S2.mode, '|', S2.reason);
  assert.equal(S2.mode, 'run', String(S2.reason));
});

// ------------------------------------------------------------------------------------------------ finding 3

test('H6. ai_model holds only a model the job prices, from any writer; batch_open and the collector refuse any other, and the collector refuses one that is not its batch\'s', async () => {
  const db = await makeDb();
  const ids = await seed(db, { cc: 3, pp: 2, gemini: 0, inline: 0, cdnPP: 0 });
  await execNotices(db, sqlFile('photo_describe_setup.sql'));
  const svc = (name, p) => rpcAs(db, 'service_role', name, p);
  const good = C.normalizeChoices(GOOD).choices;
  const text = C.buildSentence(good);
  const j = JSON.stringify(good);
  // any writer: a model the job does not price is refused, with choices and a sentence that are otherwise right
  for (const model of ['claude-other-model', 'x', 'insurance-model', 'claude-haiku-5-5 ']) {
    await assert.rejects(db.query(`update public.companycam_photos set ai_model = $2, ai_description = $3, ai_choices = $4::jsonb where id = $1`,
                                  [ids.cc[0], model, text, j]), /check constraint/, 'cc ' + model);
    await assert.rejects(db.query(`update public.project_photos set ai_model = $2, ai_description = $3, ai_choices = $4::jsonb where id = $1`,
                                  [ids.pp[0], model, text, j]), /check constraint/, 'pp ' + model);
  }
  await db.query(`update public.companycam_photos set ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb where id = $1`, [ids.cc[0], text, j]);
  // the list is generated from PRICES in api/_describe.js, and the app's roles can call it (the CHECKs do)
  assert.deepEqual((await db.query(`select public.photo_ai_models() m`)).rows[0].m, Object.keys(E.PRICES));
  for (const role of ['anon', 'authenticated']) {
    assert.equal((await db.query(`select has_function_privilege($1, 'public.photo_ai_models()', 'execute') x`, [role])).rows[0].x, true, role);
  }

  await db.query(`update public.photo_ai_state set mode = 'run' where id = 1`);
  const c = await svc('photo_ai_claim', { n: 1 });
  const items = c.items.map(x => ({ s: x.source, id: x.id, a: 1 }));
  assert.deepEqual(await svc('photo_ai_batch_open', { kind: 'run', model: 'claude-other-model', reserved_usd: 0.001, items }), { ok: false, error: 'bad model' });
  assert.deepEqual(await svc('photo_ai_batch_open', { kind: 'run', reserved_usd: 0.001, items }), { ok: false, error: 'bad model' });
  const o = await svc('photo_ai_batch_open', { kind: 'run', model: 'claude-haiku-5-5', reserved_usd: 0.001, items });
  assert.equal(o.ok, true);
  await svc('photo_ai_batch_sent', { ledger_id: o.ledger_id, batch_id: 'msgbatch_model' });
  await svc('photo_ai_batch_take', { ledger_id: o.ledger_id });
  const outcomes = c.items.map(x => ({ source: x.source, id: x.id, ok: true, text, choices: good }));
  const col = p => svc('photo_ai_batch_collect', Object.assign({ ledger_id: o.ledger_id, cost_usd: 0.0001, outcomes }, p));
  assert.equal((await col({ model: 'claude-other-model' })).error, 'bad model');
  assert.equal((await col({})).error, 'bad model');
  // a model the job prices, but not the one this batch was opened for
  await db.query(`update public.photo_ai_batches set model = 'claude-haiku-5-5x' where id = $1`, [o.ledger_id]);
  assert.equal((await col({ model: 'claude-haiku-5-5' })).error, 'bad model');
  await db.query(`update public.photo_ai_batches set model = 'claude-haiku-5-5' where id = $1`, [o.ledger_id]);
  const done = await col({ model: 'claude-haiku-5-5' });
  assert.equal(done.written, 1);
  const stored = (await db.query(`select count(*)::int n from public.companycam_photos where ai_model is not null and not (ai_model = any(public.photo_ai_models()))`)).rows[0].n;
  assert.equal(stored, 0);
});

// ------------------------------------------------------------------------------------------------ finding 4

test('H7. a re-run of the setup after a word change rebuilds every stored sentence from its choices and re-checks both CHECKs; ordinary edits still work', async () => {
  const db = await makeDb();
  const ids = await seed(db, { cc: 4, pp: 2, gemini: 2, inline: 0, cdnPP: 0 });
  const real = sqlFile('photo_describe_setup.sql');
  await execNotices(db, real);
  const choices = Object.assign({}, C.normalizeChoices(GOOD).choices, { view: 'on_roof' });
  const old = C.buildSentence(choices);
  assert.match(old, /^Rooftop view of /);
  // the job describes one Perch and one CompanyCam photo (its one write path); the others in the batch go back unused
  const svc = (name, p) => rpcAs(db, 'service_role', name, p);
  await db.query(`update public.photo_ai_state set mode = 'run' where id = 1`);
  const c = await svc('photo_ai_claim', { n: 10 });
  const o = await svc('photo_ai_batch_open', { kind: 'run', model: 'claude-haiku-5-5', reserved_usd: 0.001,
                                               items: c.items.map(x => ({ s: x.source, id: x.id, a: 1 })) });
  await svc('photo_ai_batch_sent', { ledger_id: o.ledger_id, batch_id: 'msgbatch_words' });
  await svc('photo_ai_batch_take', { ledger_id: o.ledger_id });
  const pick = new Set([ids.cc[3], ids.pp[0]]);
  const col = await svc('photo_ai_batch_collect', { ledger_id: o.ledger_id, model: 'claude-haiku-5-5', cost_usd: 0.0001,
    outcomes: c.items.map(x => pick.has(x.id) ? { source: x.source, id: x.id, ok: true, text: old, choices }
                                              : { source: x.source, id: x.id, ok: false, release: true, rule: 'server error' }) });
  assert.equal(col.written, 2);
  const july = (await db.query(`select id, ai_description, ai_captioned_at from public.companycam_photos where ai_model is null and ai_description is not null order by id`)).rows;
  assert.equal(july.length, 2);
  const before = await fingerprints(db);
  const stamps = (await db.query(`select (select ai_captioned_at from public.companycam_photos where id = $1) c, (select ai_described_at from public.project_photos where id = $2) p`, [ids.cc[3], ids.pp[0]])).rows[0];

  // the same setup, regenerated after the words for one code changed
  const changed = real.split('Rooftop view').join('Roof top view');
  assert.notEqual(changed, real);
  const notices = await execNotices(db, changed);
  say(notices.filter(x => /rebuilt|checks passed/.test(x)).join(' | '));
  assert.ok(notices.includes('photo_describe checks passed'));
  assert.equal(await fingerprints(db), before, 'nothing outside the description columns changed');
  assert.deepEqual((await db.query(`select (select ai_captioned_at from public.companycam_photos where id = $1) c, (select ai_described_at from public.project_photos where id = $2) p`, [ids.cc[3], ids.pp[0]])).rows[0], stamps);

  // ordinary edits by the app to a row the job described still work (before round 8 the stored sentence no longer
  // matched the new words, so this ordinary UPDATE failed its CHECK, 23514)
  await db.query(`update public.companycam_photos set description = 'edited by hand' where id = $1`, [ids.cc[3]]);
  await db.query(`update public.project_photos set caption = 'edited by hand' where id = $1`, [ids.pp[0]]);

  // because the stored sentences were rebuilt from their choices, and both CHECKs re-made and validated
  assert.ok(notices.includes('photo_describe: 2 stored sentence(s) rebuilt from their choices with the current words (Perch 1, CompanyCam 1)'));
  const now = old.replace('Rooftop view', 'Roof top view');
  assert.equal((await db.query(`select ai_description d from public.companycam_photos where id = $1`, [ids.cc[3]])).rows[0].d, now);
  assert.equal((await db.query(`select ai_description d from public.project_photos where id = $1`, [ids.pp[0]])).rows[0].d, now);
  assert.deepEqual((await db.query(`select id, ai_description, ai_captioned_at from public.companycam_photos where ai_model is null and ai_description is not null order by id`)).rows, july, 'July captions untouched');
  const cons = (await db.query(`select count(*)::int n from pg_constraint where conname in ('project_photos_ai_rules', 'companycam_photos_ai_rules') and convalidated`)).rows[0].n;
  assert.equal(cons, 2);
  // the CHECK now holds the rows to the new words
  await assert.rejects(db.query(`update public.companycam_photos set ai_description = $2 where id = $1`, [ids.cc[3], old]), /check constraint/);

  // the same file once more: nothing to rebuild
  const again = await execNotices(db, changed);
  assert.ok(again.includes('photo_describe checks passed'));
  assert.ok(!again.some(x => /rebuilt/.test(x)));
});

test('H8. a re-run with a list that no longer has a stored code or model stops clearly and changes nothing', async () => {
  for (const [what, from, to] of [['a code', 'granule_loss', 'granule_wear'],
                                  ['a model', "array['claude-haiku-5-5']::text[]", "array['claude-haiku-6-0']::text[]"]]) {
    const db = await makeDb();
    const ids = await seed(db, { cc: 2, pp: 0, gemini: 0, inline: 0, cdnPP: 0 });
    const real = sqlFile('photo_describe_setup.sql');
    await execNotices(db, real);
    const choices = Object.assign({}, C.normalizeChoices(GOOD).choices, { conditions: ['granule_loss'] });
    const text = C.buildSentence(choices);
    // stored by hand as a writer other than the job might (the CHECK allows it: the code and the model are valid now)
    await db.query(`update public.companycam_photos set ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb where id = $1`,
                   [ids.cc[0], text, JSON.stringify(choices)]);
    const changed = real.split(from).join(to);
    assert.notEqual(changed, real, what);
    await assert.rejects(db.exec(changed), /photo_describe: 1 stored description\(s\) hold a model or a choice code these lists no longer have; nothing was changed/, what);
    await db.exec('rollback');
    const row = (await db.query(`select ai_description, ai_model from public.companycam_photos where id = $1`, [ids.cc[0]])).rows[0];
    assert.deepEqual(row, { ai_description: text, ai_model: 'claude-haiku-5-5' }, what);
    const cons = (await db.query(`select count(*)::int n from pg_constraint where conname in ('project_photos_ai_rules', 'companycam_photos_ai_rules') and convalidated`)).rows[0].n;
    assert.equal(cons, 2, what + ': both CHECKs still there');
    assert.deepEqual((await db.query(`select public.photo_ai_models() m`)).rows[0].m, ['claude-haiku-5-5'], what + ': the old functions are still there');
  }
});
