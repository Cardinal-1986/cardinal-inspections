// round17.test.mjs - the round-17 review fixes, against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   T1  one pass with three ended batches whose results downloads each fail once (500, a dropped connection, 500): no
//       pause (before, "3 result downloads in a row failed" paused the job until a person resumed it); a pass where all
//       three answer 429 counts nothing; the next pass downloads all three
//   T2  a real outage over 40 minutes (every results download 500, passes 10 minutes apart): exactly one pause, at 3
//       passes over 30 minutes, with an honest reason; once it is over, a resume collects everything, nothing sent twice
//   T3  results answering 429 for an hour: never a pause, nothing counted; the batches wait and are collected after
//   P1  photo_ai_batch_collect finds a Perch row by its primary key (uuid to uuid), never by reading project_photos in
//       full; an id that is not a uuid is matched by nothing and never makes the cast fail
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';

const say = (...a) => console.log('   ', ...a);
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const described = w => n(w, `select ((select count(*) from public.companycam_photos where ai_model is not null)
                                   + (select count(*) from public.project_photos where ai_model is not null))::int n`);
const expireCollecting = w => w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
const apiError = (status, type) => new Response(JSON.stringify({ type: 'error', error: { type, message: 'fake ' + status } }),
                                                 { status, headers: { 'content-type': 'application/json' } });

// results downloads answer by batch: how(batch_id) -> '500' | '429' | 'drop' | null (the real answer)
function results(w, how) {
  return async (url, init) => {
    const u = new URL(String(url));
    const m = /^\/v1\/messages\/batches\/([^/]+)\/results$/.exec(u.pathname);
    const h = u.origin === F.FAKE_BASE && m ? how(m[1]) : null;
    if (h === '500') return apiError(500, 'api_error');
    if (h === '429') return apiError(429, 'rate_limit_error');
    if (h === 'drop') throw new TypeError('fetch failed');   // the connection dropped
    return w.fetch(url, init);
  };
}
const runBatches = w => w.sql(`select id, batch_id, status, dl_fails from public.photo_ai_batches where kind = 'run' order by id`);

test('T1. one pass with three ended batches each failing once: no pause; a pass of 429s counts nothing; the next pass downloads all three', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  for (let i = 0; i < 3; i++) await w.tick();
  let rows = await runBatches(w);
  assert.equal(rows.length, 3, 'three batches sent');
  for (const b of w.anthropic.batches.values()) b.processing_status = 'ended';
  w.anthropic.opts.autoEnd = true;
  const kinds = ['500', 'drop', '500'];
  const byId = new Map(rows.map((r, i) => [r.batch_id, kinds[i]]));
  const t = await w.tick({ fetch: results(w, id => byId.get(id) || null) });
  let S = await w.state();
  rows = await runBatches(w);
  say('the burst:', S.mode, '| run', S.dl_fails_in_row, 'failures,', S.dl_run_passes, 'pass(es),', S.dl_run_batches, 'batches |',
      JSON.stringify((t.collected || []).map(c => c.download_failed)));
  assert.equal(S.mode, 'run', String(S.reason));
  assert.equal(S.reason, null);
  assert.deepEqual(rows.map(r => r.dl_fails), [1, 1, 1]);
  assert.deepEqual([Number(S.dl_fails_in_row), Number(S.dl_run_passes), Number(S.dl_run_batches)], [3, 1, 3]);
  // a pass where every results download answers 429: it waits (as a retrieve 429 does), nothing counted
  await expireCollecting(w);
  await w.tick({ fetch: results(w, () => '429') });
  S = await w.state();
  rows = await runBatches(w);
  assert.equal(S.mode, 'run');
  assert.deepEqual(rows.map(r => r.dl_fails), [1, 1, 1], 'a 429 is not counted on the batch');
  assert.deepEqual([Number(S.dl_fails_in_row), Number(S.dl_run_passes)], [3, 1], 'nor in the job\'s run');
  // the next pass: downloads work, all three collected, the run ends
  await expireCollecting(w);
  await w.tick();
  S = await w.state();
  rows = await runBatches(w);
  say('the next pass:', S.mode, '| described', await described(w), '|', rows.map(r => r.status).join(','));
  assert.equal(S.mode, 'run');
  assert.deepEqual(rows.map(r => r.status), ['collected', 'collected', 'collected']);
  assert.equal(await described(w), 30);
  assert.deepEqual([Number(S.dl_fails_in_row), Number(S.dl_run_passes)], [0, 0]);
  assert.deepEqual(await w.leakReport(), []);
});

test('T2. a real outage over 40 minutes: exactly one pause, at 3 passes over 30 minutes, with an honest reason; then all collected once', async () => {
  const w = await world({ seed: { cc: 60, pp: 0, gemini: 0 }, passMinutes: 10 });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const outage = { on: true };
  const f = results(w, () => outage.on ? '500' : null);
  const seen = [];
  let pauses = 0, prev = 'run', firstReason = null;
  for (let i = 0; i < 7; i++) {                             // seven passes, ten minutes apart: an hour, the outage 40+ minutes
    await w.tick({ fetch: f });
    await expireCollecting(w);
    const S = await w.state();
    seen.push(S.mode + '@' + (i * 10) + 'm');
    if (S.mode === 'paused' && prev !== 'paused') { pauses++; firstReason = firstReason || S.reason; }
    prev = S.mode;
  }
  const S = await w.state();
  say('modes', seen.join(' '));
  say('reason', S.reason);
  assert.equal(pauses, 1, 'one pause');
  assert.equal(S.mode, 'paused');
  assert.equal(S.reason, firstReason, 'the reason it paused for is kept');
  assert.match(S.reason, /^results: result downloads failed on 4 passes over 30 minutes \(\d+ failures from [2-9] batches\), with none working in between \(last: HTTP 500\)\. Nothing new is sent while answers cannot be read/);
  // not before 30 minutes of failures: the passes before it were all 'run'
  assert.ok(seen.slice(0, 3).every(m => m.startsWith('run@')), seen.join(' '));
  outage.on = false;
  await D.execNotices(w.db, D.sqlFile('photo_describe_resume.sql'));
  const end = await w.runUntilQuiet(60);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await described(w), 60);
  assert.equal([...w.anthropic.sentPerPhoto.values()].filter(v => v > 1).length, 0, 'nothing sent twice');
  assert.deepEqual(await w.leakReport(), []);
});

test('T3. results answering 429 for an hour: never a pause, nothing counted; the batches wait and are collected after', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 }, passMinutes: 10 });
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const busy = { on: true };
  const f = results(w, () => busy.on ? '429' : null);
  for (let i = 0; i < 7; i++) {
    await w.tick({ fetch: f });
    await expireCollecting(w);
    const S = await w.state();
    assert.equal(S.mode, 'run', 'pass ' + i + ': ' + S.reason);
  }
  const S = await w.state();
  assert.deepEqual([Number(S.dl_fails_in_row), Number(S.dl_run_passes), Number(S.dl_abandoned_in_row)], [0, 0, 0]);
  assert.equal(await n(w, `select coalesce(sum(dl_fails), 0)::int n from public.photo_ai_batches`), 0);
  busy.on = false;
  const end = await w.runUntilQuiet(30);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await described(w), 30);
  assert.equal([...w.anthropic.sentPerPhoto.values()].filter(v => v > 1).length, 0, 'nothing sent twice');
});

test('P1. photo_ai_batch_collect finds a Perch row by its primary key (uuid to uuid); an id that is not a uuid matches nothing and never fails the cast', async () => {
  const w = await world({ seed: { cc: 0, pp: 8, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 8, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  await w.tick();
  w.anthropic.opts.autoEnd = true;
  const b = (await w.sql(`select id, items from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0];
  assert.ok(b && b.items.length === 8, 'eight Perch photos in one batch');
  const src = D.sqlFile('photo_describe_setup.sql');
  const body = src.slice(src.indexOf('create or replace function public.photo_ai_batch_collect('), src.indexOf('create or replace function public.photo_ai_batch_deleted('));
  assert.match(body, /where id = o\.id::uuid and ai_model is null/);
  assert.doesNotMatch(body, /^\s*where id::text = o\.id/m);
  // the plan of the statement: an index scan of the primary key, never a sequential scan of project_photos
  await w.sql(`set enable_seqscan = off`);
  const plan = (await w.sql(`explain update public.project_photos set ai_model = ai_model where id = $1::text::uuid and ai_model is null`,
                            [b.items[0].id])).map(r => r['QUERY PLAN']).join(' | ');
  await w.sql(`reset enable_seqscan`);
  say('plan:', plan);
  assert.match(plan, /Index Scan using project_photos_pkey/);
  // collected for real: every Perch photo written (by its uuid)
  await w.tick();
  assert.equal(await described(w), 8);
});

test('P1b. a Perch id in the queue that is not a uuid (or not in its plain text form): matched by nothing, no cast error, the batch collected', async () => {
  const w = await world({ seed: { cc: 0, pp: 3, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  await w.tick();
  const b = (await w.sql(`select id, items from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0];
  const upper = '{' + String(b.items[0].id) + '}';   // a form the uuid cast takes, but not id::text
  for (const id of ['not-a-uuid', upper]) {
    await w.sql(`insert into public.photo_ai_queue (source, photo_id, status, attempts, ledger_id, lease_until)
                 values ('pp', $1, 'claimed', 0, $2, now() + interval '1 hour')`, [id, b.id]);
  }
  await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_take', { ledger_id: b.id });
  const col = await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_collect', { ledger_id: b.id, model: 'claude-haiku-5-5', cost_usd: 0,
    outcomes: ['not-a-uuid', upper].map(id => ({ source: 'pp', id, ok: true, text: F.GOOD_TEXT, choices: F.GOOD, answered: true })) });
  say('collect:', JSON.stringify(col));
  assert.equal(col.ok, true);
  assert.deepEqual([col.written, col.already], [0, 2], 'neither id matched a photo row (as id::text = o.id matched none)');
  assert.equal(await described(w), 0);
});
