// round6.test.mjs - the round-6 review fixes (the round-3 correctness and privacy reviewers' second list), each
// against the stand-in world (PGlite + the real setup SQL, the real @anthropic-ai/sdk talking to the in-process fake
// Anthropic, a fake CDN and storage). Fake data only: every name, street and word below is made up.
//   H1  a results download that fails right after retrieve showed the batch ended (404, 403 from the file host) is
//       soft: the row stays open and a later pass collects it once; nothing is paid twice, nothing is left there.
//       A batch closed as gone (a 404 to the key that sent it) is still deleted at Anthropic when it turns out to be
//       there after all.
//   H2  the run's pass-rate pause counts first answers only: a batch of retries alone never pauses a healthy run
//   H3  undo_remove refuses while a row is pending (the POST's reply was lost) or a lost row is still watched (26
//       hours); status shows in_flight, to_delete and watching
//   H4  ordinary descriptions pass the plain-word list in both layers and the CHECK ('faces the street', 'marked
//       with chalk', 'a printed report', 'a green street sign', ...)
//   H5  a name read off a sign, a logo or a banner ('a yard sign for brown roofing', 'the corner of deer run') and a
//       weak street type after a name-like word with no determiner ('on old trail') are refused in both layers
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { ok, FAKE_BASE, FILES_HOST, fixture } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { makeDb, seed, sqlFile, execNotices } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const say = (...a) => console.log('   ', ...a);
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const run = (w, f) => execNotices(w.db, sqlFile(f));
const resume = w => run(w, 'photo_describe_resume.sql');
const openRows = w => n(w, `select count(*)::int n from public.photo_ai_batches
                             where status in ('pending','submitted','collecting')
                                or (status = 'collected' and batch_id is not null and deleted_at is null)`);
const apiError = (status, type, message) => new Response(JSON.stringify({ type: 'error', error: { type, message } }),
  { status, headers: { 'content-type': 'application/json' } });
const leaseOver = (w, id) => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where batch_id = $1`, [id]);

// ------------------------------------------------------------------------------------------------ H1

test('H1. a 404 on the results download right after retrieve said "ended": the row stays open, the next pass collects it once and deletes it', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const t1 = await w.tick();
  const A = t1.run.batch_id;
  assert.ok(A, JSON.stringify(t1.run));
  w.anthropic.opts.autoEnd = true;
  let hits = 0;
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === FAKE_BASE && u.pathname === '/v1/messages/batches/' + A + '/results' && hits === 0) {
      hits++;
      return apiError(404, 'not_found_error', 'Not found');
    }
    return w.fetch(url, init);
  };
  const t2 = await w.tick({ fetch: f });
  say('pass 2 collected:', JSON.stringify(t2.collected));
  assert.equal(hits, 1);
  assert.ok(t2.collected.some(c => c.download_failed === 404), 'a soft failure, not "gone"');
  const mid = (await w.sql(`select status, note from public.photo_ai_batches where batch_id = $1`, [A]))[0];
  assert.equal(mid.status, 'collecting', 'still open (under its lease): ' + JSON.stringify(mid));
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'submitted' and attempts = 0`), 6, 'the photos stay with the batch');
  assert.equal((await w.state()).mode, 'run');
  await leaseOver(w, A);
  const end = await w.runUntilQuiet(10);
  const row = (await w.sql(`select status, deleted_at is not null deleted, (counts->>'written')::int written from public.photo_ai_batches where batch_id = $1`, [A]))[0];
  say('row of A:', JSON.stringify(row), '| requests sent:', w.anthropic.requestsSeen, '| at Anthropic:', w.anthropic.batches.size, '| mode', end.S.mode);
  assert.deepEqual(row, { status: 'collected', deleted: true, written: 6 });
  assert.equal(w.anthropic.requestsSeen, 6, 'each photo sent and paid for once');
  assert.ok(!w.anthropic.batches.has(A), 'deleted at Anthropic');
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 6);
});

test('H1b. a 403 from the redirected file host on the results download: no pause (the same key just retrieved the batch), collected later', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 }, anthropic: { resultsMode: 'redirect' } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const t1 = await w.tick();
  const A = t1.run.batch_id;
  w.anthropic.opts.autoEnd = true;
  let hits = 0;
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.host === FILES_HOST && hits === 0) { hits++; return new Response('<Error><Code>AccessDenied</Code></Error>', { status: 403 }); }
    return w.fetch(url, init);
  };
  await w.tick({ fetch: f });
  const S = await w.state();
  say('mode', S.mode, '|', S.reason || '');
  assert.equal(hits, 1);
  assert.equal(S.mode, 'run', 'paused by one 403 from the download host: ' + S.reason);
  await leaseOver(w, A);
  await w.runUntilQuiet(10);
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 6);
  assert.equal(w.anthropic.requestsSeen, 6);
  assert.ok(!w.anthropic.batches.has(A));
});

test('H1c. retrieve answers 404 once to the key that sent it: closed as gone (photos back, no try), and the batch still there is deleted by the next pass', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const t1 = await w.tick();
  const A = t1.run.batch_id;
  let hits = 0;
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.origin === FAKE_BASE && u.pathname === '/v1/messages/batches/' + A && String((init && init.method) || 'GET').toUpperCase() === 'GET' && hits === 0) {
      hits++;
      return apiError(404, 'not_found_error', 'Not found');
    }
    return w.fetch(url, init);
  };
  const t2 = await w.tick({ fetch: f });
  say('pass 2 collected:', JSON.stringify(t2.collected));
  const gone = (await w.sql(`select status, note, deleted_at from public.photo_ai_batches where batch_id = $1`, [A]))[0];
  assert.equal(gone.status, 'failed');
  assert.match(gone.note, /^gone: not found/);
  assert.equal(gone.deleted_at, null);
  assert.ok(w.anthropic.batches.has(A), 'the fake still holds it (the 404 was a passing fault)');
  // the gone row is on the collector's list until it is deleted there; status counts it
  const listed = (await w.sql(`select public.photo_ai_batch_list('{}'::jsonb) l`))[0].l;
  assert.ok(listed.open.some(o => o.batch_id === A && o.status === 'failed'), JSON.stringify(listed.open));
  assert.ok(Number((await w.state()).to_delete) >= 1);
  w.anthropic.opts.autoEnd = true;
  await w.runUntilQuiet(10);
  const row = (await w.sql(`select status, deleted_at is not null deleted from public.photo_ai_batches where batch_id = $1`, [A]))[0];
  say('row of A after:', JSON.stringify(row), '| at Anthropic:', w.anthropic.batches.has(A), '| deleted:', JSON.stringify(w.anthropic.deleted));
  assert.deepEqual(row, { status: 'failed', deleted: true });
  assert.ok(!w.anthropic.batches.has(A), 'deleted at Anthropic');
  assert.ok(w.anthropic.deleted.includes(A));
  assert.equal(Number((await w.state()).to_delete), 0);
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), 4, 'the photos were sent again and described');
});

test('H1d. off: the delete sweep also deletes a batch closed as gone', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const A = (await w.tick()).run.batch_id;
  const g = await w.sql(`select public.photo_ai_batch_gone(jsonb_build_object('ledger_id', id, 'mark', 'gone', 'why', 'not found (HTTP 404) by the key that sent it')) r
                           from public.photo_ai_batches where batch_id = $1`, [A]);
  assert.equal(g[0].r.ok, true);
  await run(w, 'photo_describe_off.sql');
  await w.tick();
  assert.ok(!w.anthropic.batches.has(A), 'the off sweep deleted it');
  assert.ok((await w.sql(`select deleted_at from public.photo_ai_batches where batch_id = $1`, [A]))[0].deleted_at);
});

// ------------------------------------------------------------------------------------------------ H2

test('H2. a batch of retries alone does not pause a healthy run (first answers pass at 90%), on either day', async () => {
  const w = await world({ seed: { cc: 100, pp: 0, gemini: 0 } });
  const bad = { side: 'side_unknown', stage: 'stage_unknown', tags: ['roof', 'chimney'],
                description: 'A brick chimney with zorvex near the flashing.' };   // 'zorvex': not a plain word
  assert.equal(E.filterAnswer(bad).rule, 'unknown word');
  const script = {};
  const plan = ids => {
    ids.slice(0, 4).forEach(id => { script['cc-' + id] = [ok(bad), ok()]; });          // fixed on the retry
    ids.slice(4, 10).forEach(id => { script['cc-' + id] = [ok(bad), ok(bad)]; });      // broken twice
  };
  plan(w.ids.cc);
  w.anthropic.opts.script = script;
  await startIn(w, 'run', { batch_n: 150, probe_ok: true });
  await w.sql(`update public.photo_ai_state set updated_at = now() - interval '1 day' where id = 1`);
  const pauses = [];
  const day = async label => {
    for (let i = 0; i < 6; i++) {
      await w.tick();
      const S = await w.state();
      if (S.mode === 'paused') { pauses.push(label + ': ' + S.reason); return; }
      if (Number(S.waiting_cc) === 0 && !(await openRows(w))) return;
    }
  };
  await day('day 1');
  const newIds = [];
  for (let i = 1; i <= 100; i++) {
    const id = String(800000000 + i);
    newIds.push(id);
    const url = 'https://static.companycam.com/lambda/projects/pd/' + id + '.jpg?d=400x400';
    await w.sql(`insert into public.companycam_photos (id, captured_at, project_id, creator_name, preview_url, synced_at, project_name, project_address)
                 values ($1, now() - interval '3 hours', 'pd', 'Crew Member', $2, now() - interval '3 hours', 'Test Job pd', '1 Test Street')`, [id, url]);
    w.cdn.set(new URL(url).pathname, fixture('gps.jpg'));
  }
  plan(newIds);
  if ((await w.state()).mode === 'paused') await resume(w);
  await day('day 2');
  const rows = await w.sql(`select id, n, (counts->>'succeeded')::int answered, (counts->>'first_answered')::int first_answered,
                                   (counts->>'first_stored')::int first_stored from public.photo_ai_batches where kind = 'run' order by id`);
  say('batches:', JSON.stringify(rows));
  for (const p of pauses) say(p);
  assert.equal(pauses.length, 0, 'the run paused on batches made only of retries: ' + pauses.join(' | '));
  // the counts photo_ai_batch_collect writes: the fresh batches answer 100 first answers, 90 stored; the batches of
  // retries alone hold no first answer
  const fresh = rows.filter(r => r.first_answered > 0), retries = rows.filter(r => r.first_answered === 0);
  assert.ok(fresh.length >= 2 && retries.length >= 2, JSON.stringify(rows));
  for (const r of fresh) assert.deepEqual([r.first_answered, r.first_stored], [100, 90]);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where status = 'done'`), 2 * 94);
});

test('H2b. runPassCheck counts first answers, skips batches of retries, and reads a batch from before these counts as all first answers', () => {
  const R = (first_answered, first_stored, answered, stored, rules) => ({ first_answered, first_stored, answered, stored, rules: rules || {} });
  // retries alone (0 first answers) are skipped; the fresh batches pass
  assert.equal(E.runPassCheck({ recent_runs: [R(0, 0, 10, 4, { 'unknown word': 6 }), R(100, 90, 100, 90)] }), null);
  // fresh answers mostly breaking a rule still pause
  const p = E.runPassCheck({ recent_runs: [R(0, 0, 6, 0), R(6, 0, 6, 0, { digits: 6 }), R(6, 0, 6, 0, { digits: 6 })] });
  assert.deepEqual([p.answered, p.stored, p.top], [12, 0, 'digits']);
  // a batch collected before first_* existed: its own answered / stored
  assert.deepEqual(E.runPassCheck({ recent_runs: [{ answered: 12, stored: 1, rules: { name: 11 } }] }), { answered: 12, stored: 1, top: 'name' });
});

// ------------------------------------------------------------------------------------------------ H3

test('H3. undo_remove refuses while a row is pending (the POST reply was lost, the batch exists); status counts it in flight', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  w.anthropic.opts.postMode = ['network'];       // batch made, the reply never arrives
  const t = await w.tick();
  assert.ok(t.run.pending, JSON.stringify(t.run));
  const A = [...w.anthropic.batches.keys()][0];
  assert.equal(Number((await w.state()).in_flight), 1);
  await run(w, 'photo_describe_off.sql');
  await run(w, 'photo_describe_undo_descriptions.sql');
  let refused = null;
  try { await run(w, 'photo_describe_undo_remove.sql'); } catch (e) { refused = e.message; await w.db.exec('rollback'); }
  say('undo_remove:', refused ? refused.slice(0, 160) : 'PASSED');
  assert.ok(refused, 'undo_remove removed the ledger while a row was pending and its batch ' + A + ' sat at Anthropic');
  assert.match(refused, new RegExp('no batch id yet \\(ledger ' + t.run.pending + ', pending\\)'));
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_batches where id = $1`, [t.run.pending]), 1, 'the ledger is kept');
});

test('H3b. RUNBOOK H.16: a lost row stays on the watch list; undo_remove waits for it; the batch that turns up is collected and deleted, then undo goes through', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  await w.sql(`update public.photo_ai_state set updated_at = now() - interval '2 hours' where id = 1`);
  w.anthropic.opts.autoEnd = false;
  w.anthropic.opts.postMode = ['network'];
  const t1 = await w.tick();
  const L1 = t1.run.pending;
  const A = [...w.anthropic.batches.keys()][0];
  w.anthropic.opts.hidden.add(A);                // not in the list yet
  await w.sql(`update public.photo_ai_batches set created_at = now() - interval '31 minutes' where id = $1`, [L1]);
  w.anthropic.opts.autoEnd = true;
  const t2 = await w.tick();                     // L1 given up as lost; the photos go out again in B
  assert.ok(t2.collected.some(c => c.lost), JSON.stringify(t2.collected));
  await run(w, 'photo_describe_pause.sql');
  for (let i = 0; i < 5 && (await openRows(w)); i++) await w.tick();
  const S = await w.state();
  say('after the paused passes: in_flight', S.in_flight, '| to_delete', S.to_delete, '| watching', S.watching);
  assert.deepEqual([Number(S.in_flight), Number(S.to_delete), Number(S.watching)], [0, 0, 1]);
  await run(w, 'photo_describe_off.sql');
  await run(w, 'photo_describe_undo_descriptions.sql');
  let refused = null;
  try { await run(w, 'photo_describe_undo_remove.sql'); } catch (e) { refused = e.message; await w.db.exec('rollback'); }
  say('undo_remove:', refused ? refused.slice(0, 160) : 'PASSED');
  assert.ok(refused, 'undo_remove dropped the ledger while lost row ' + L1 + ' was still watched');
  assert.match(refused, new RegExp('a lost batch still looked for \\(ledger ' + L1 + ','));
  // A turns up within the 26 hours: the paused job finds it, collects it for its cost and deletes it
  w.anthropic.opts.hidden.delete(A);
  await run(w, 'photo_describe_pause.sql');
  for (let i = 0; i < 5; i++) {
    await w.tick();
    const s = await w.state();
    if (!Number(s.in_flight) && !Number(s.to_delete) && !Number(s.watching)) break;
  }
  const S2 = await w.state();
  assert.deepEqual([Number(S2.in_flight), Number(S2.to_delete), Number(S2.watching)], [0, 0, 0]);
  assert.ok(!w.anthropic.batches.has(A), 'the batch that turned up was deleted');
  await run(w, 'photo_describe_off.sql');
  await run(w, 'photo_describe_undo_descriptions.sql');
  const notes = await run(w, 'photo_describe_undo_remove.sql');
  assert.ok(notes.includes('undo_remove checks passed'));
});

// ------------------------------------------------------------------------------------------------ H4 / H5

const MUST_PASS = [
  'Roofing equipment located near the garage on the driveway.',
  'A ladder positioned against the gutter beside the porch.',
  'Seepage on a basement wall with white efflorescence near the floor.',
  'Hail hits circled and outlined in chalk on a grey shingle.',
  'Hail hits marked with white chalk on the slope.',
  'Hail hits marked with a circle on the shingles.',
  'A printed roof report on a table.',
  'A printed contract on the desk.',
  'A garage door that faces the street.',
  'A window that faces north over the yard.',
  'A neighborhood street with houses and parked cars.',
  'A green street sign at the corner of the yard.',
  'A yard sign for a roofing project near the curb.',
  'An old trail behind the house beside a wooden fence.',
  'A stone terrace beside a brick house.',
  'A long way down from the ridge to the gutter.',
  'A sign of hail damage on the shingles.'
];
const MUST_REFUSE = [
  ['Workers with their faces hidden on the roof.', 'person'],
  ['A worker on the ridge who faces.', 'person'],
  ['A box marked fragile on the porch.', 'copied text'],
  ['A box marked with the words on the porch.', 'copied text'],
  ['A sign printed with brown roofing near the curb.', 'copied text'],
  ['The oak street sign near the curb.', 'street name'],
  ['A yard sign for brown roofing near the curb.', 'copied text'],
  ['A white truck with a logo for stone exteriors in the driveway.', 'copied text'],
  ['A banner for green construction on a fence.', 'copied text'],
  ['A street sign at the corner of deer run.', 'copied text'],
  ['A street sign for pine ridge near the curb.', 'copied text'],
  ['A green sign showing oak hill beside the porch.', 'copied text'],
  ['A street sign for valley view near the curb.', 'copied text'],
  ['A street sign for spring creek near the curb.', 'copied text'],
  ['A street sign at the corner of park and main.', 'copied text'],
  ['A house on old trail with a grey roof.', 'street name'],
  ['A barn at country place beside a field.', 'street name'],
  ['A street sign for stone terrace at the corner.', 'street name'],
  ['A street sign for town place near the curb.', 'street name']
];

test('H4/H5. both layers and the CHECK agree: ordinary sentences stored; names off signs, weak street names, faces, marked and printed text refused', async () => {
  const db = await makeDb();
  await seed(db, { cc: 1, pp: 0, gemini: 0 });
  await db.exec(sqlFile('photo_describe_setup.sql'));
  const dbRule = async t => (await db.query(`select public.photo_ai_text_rule($1, array['roof']) r`, [t])).rows[0].r;
  const check = async t => {
    try {
      await db.transaction(async tx => {
        await tx.query(`update public.companycam_photos set ai_description = $1, ai_model = 'claude-haiku-5-5'`, [t]);
        throw new Error('ROLLBACK_OK');
      });
    } catch (e) { return e.message === 'ROLLBACK_OK' ? 'allowed' : 'refused'; }
  };
  const route = d => { const f = E.filterAnswer({ side: 'side_unknown', stage: 'stage_unknown', tags: ['roof'], description: d }); return f.ok ? 'ok' : f.rule; };
  for (const d of MUST_PASS) {
    assert.equal(route(d), 'ok', 'route: ' + d);
    assert.equal(await dbRule(d), null, 'database: ' + d);
    assert.equal(await check(d), 'allowed', 'check: ' + d);
  }
  for (const [d, want] of MUST_REFUSE) {
    assert.equal(route(d), want, 'route: ' + d);
    assert.equal(await dbRule(d), want, 'database: ' + d);
  }
  // the person CHECK refuses 'faces' unless a determiner or a direction follows (never stricter than the rules: what
  // they store it allows; the rules also refuse 'faces' first or after an article)
  for (const d of ['Workers with their faces hidden on the roof.', 'A worker on the ridge who faces.', 'Faces of the crew near a ladder.']) {
    assert.equal(route(d), 'person', d);
    assert.equal(await check(d), 'refused', 'check: ' + d);
  }
  for (const d of ['Faces, the crew and a ladder.', 'Workers with their faces toward the ridge.']) assert.equal(route(d), 'person', d);
  assert.equal(await check('A garage door that faces the street.'), 'allowed');
});

test('H4b. the database gets the new context lists (generated); the helper is internal; the CHECK carries the faces lookahead; an older CHECK stops the setup', async () => {
  const db = await makeDb();
  await seed(db, { cc: 1, pp: 0, gemini: 0 });
  await db.exec(sqlFile('photo_describe_setup.sql'));
  const words = async k => (await db.query(`select public.photo_ai_words($1) w`, [k])).rows[0].w;
  const pairs = [['link', E.LINK], ['determiner', E.DETERMINERS], ['street_need_det', E.STREET_NEED_DET], ['faces_next', E.FACES_NEXT],
                 ['colour', E.COLOUR_WORDS], ['mark_ok', E.MARK_WITH_OK], ['paper', E.PAPER_WORDS], ['street_next', E.STREET_NEXT],
                 ['street_sign_prev', E.STREET_SIGN_PREV], ['sign', E.SIGN_WORDS], ['sign_pair', E.SIGN_PAIRS],
                 ['vocab', E.VOCAB], ['street_strong_ok', E.STREET_STRONG_OK]];
  for (const [k, list] of pairs) assert.deepEqual(await words(k), list, k);
  for (const role of ['anon', 'authenticated']) {
    const p = (await db.query(`select has_function_privilege($1, 'public.photo_ai_excused(text[], integer)', 'execute') x`, [role])).rows[0].x;
    assert.equal(p, false, role);
  }
  // excusedAt and photo_ai_excused agree word by word
  for (const d of MUST_PASS.concat(MUST_REFUSE.map(x => x[0]))) {
    const ws = E.wordsOf(d);
    const got = (await db.query(`select array(select public.photo_ai_excused(w, i) from (select $1::text[] w) x, generate_subscripts(w, 1) i order by i) a`, [ws])).rows[0].a;
    assert.deepEqual(got, ws.map((_, i) => E.excusedAt(ws, i)), d);
  }
  const defs = (await db.query(`select pg_get_constraintdef(oid) d from pg_constraint where conname like '%_ai_text_words'`)).rows;
  assert.equal(defs.length, 2);
  for (const r of defs) assert.ok(r.d.includes('faces(?!'), r.d);
  // an older copy (refusing every 'faces') in place: the setup stops, names it, and drops nothing itself
  await db.exec(`alter table public.companycam_photos drop constraint companycam_photos_ai_text_words;
                 alter table public.companycam_photos add constraint companycam_photos_ai_text_words
                   check (ai_model is null or ai_description is null or lower(ai_description) !~ '\\mfaces\\M')`);
  await assert.rejects(db.exec(sqlFile('photo_describe_setup.dryrun.sql')), /an older copy of the \*_ai_text_words CHECKs/);
  await db.exec('rollback');
});
