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
//   H4, H5 (the plain-word list and the sign / street rules of the free-text filters) retired in round 7: the model
//       writes no text
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { GOOD, ok, FAKE_BASE, FILES_HOST, fixture } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { sqlFile, execNotices } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const C = await import(WT + '/api/_describe_choices.js');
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
  const bad = Object.assign({}, GOOD, { view: 'street_view' });   // outside the lists: malformed, sent once more
  assert.equal(C.normalizeChoices(bad).rule, 'malformed');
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
  // round 9: undo_descriptions holds the same guard (the first file of the undo), and so does undo_remove
  for (const f of ['photo_describe_undo_descriptions.sql', 'photo_describe_undo_remove.sql']) {
    let refused = null;
    try { await run(w, f); } catch (e) { refused = e.message; await w.db.exec('rollback'); }
    say(f + ':', refused ? refused.slice(0, 160) : 'PASSED');
    assert.ok(refused, f + ' went through while a row was pending and its batch ' + A + ' sat at Anthropic');
    assert.match(refused, new RegExp('no batch id yet \\(ledger ' + t.run.pending + ', pending\\)'));
  }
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
  let refused = null;
  try { await run(w, 'photo_describe_undo_descriptions.sql'); } catch (e) { refused = e.message; await w.db.exec('rollback'); }
  say('undo_descriptions:', refused ? refused.slice(0, 160) : 'PASSED');
  assert.ok(refused, 'undo_descriptions went through while lost row ' + L1 + ' was still watched');
  assert.match(refused, new RegExp('a lost batch still looked for \\(ledger ' + L1 + ','));
  refused = null;
  try { await run(w, 'photo_describe_undo_remove.sql'); } catch (e) { refused = e.message; await w.db.exec('rollback'); }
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
// H4/H5 and H4b (ordinary sentences kept; names off signs, weak street names, faces, marked and printed text refused
// in both layers; the generated context lists) were retired in round 7 with the free-text filters.
