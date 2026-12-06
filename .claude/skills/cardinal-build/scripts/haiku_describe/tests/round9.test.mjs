// round9.test.mjs - the round-9 review fixes (round-5 fix list), each against the stand-in world (PGlite + the real
// setup SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data
// only: every name, street and word below is made up.
//   P1  the pilot gate: expired, canceled and missing results count as not answered (with errored); an image Anthropic
//       could not process is the photo's own outcome and never fails the pilot; a minimum of stored answers
//   C1  the CompanyCam CDN ends at cdn_until for Perch rows that link to it too; it never pauses the job; the control
//       photo is never read from it
//   U1  undo_descriptions holds the same guard as undo_remove and leaves the job paused (a resume starts at the dry run)
//   D1  results that cannot be downloaded: 3 in a row (one batch, or the job) pause the job
//   B1  the test call is booked before it is made and settled after: a lost reply or a failed log call never
//       under-counts; no call without enough of the pass left
//   K1  prompt cache: 1h by default, and whether it can apply at all
//   Q1  the run's quality watch: view AND subject 'other'
//   N1  the new codes: the sentence, the same in the database
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import * as D from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const C = await import(WT + '/api/_describe_choices.js');
const say = (...a) => console.log('   ', ...a);
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const run = (w, f) => D.execNotices(w.db, D.sqlFile(f));
const key = id => 'cc-' + id;
const described = w => n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`);
// every CompanyCam photo in its own project, so the pilot spread (one photo per project) can take them all
const spread = w => w.sql(`update public.companycam_photos set project_id = 'q' || id`);
const pilotOrder = async (w, k) => (await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: k, pilot: true, peek: true })).items.map(x => x.id);
const copies = async (w, ids) => { for (const id of ids) { await D.addCcCopy(w.db, id); w.storage.set('cc/' + id + '.jpg', F.fixture('gps.jpg')); } };

// ------------------------------------------------------------------------------------------------ P1 the pilot gate

for (const [label, res] of [['expired', F.expired], ['canceled', F.canceled], ['errored', F.errored1]]) {
  test('P1a. pilot of 30 with 29 ' + label + ' and 1 answered: paused for a new pilot, never the run', async () => {
    const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
    await spread(w);
    await startIn(w, 'pilot', { pilot_n: 30, probe_ok: true });
    const ids = await pilotOrder(w, 30);
    assert.equal(ids.length, 30);
    w.anthropic.opts.script = Object.fromEntries(ids.slice(1).map(id => [key(id), [res, res, res]]));
    w.anthropic.opts.bySend = true;
    await w.tick();
    const t = await w.tick();
    const S = await w.state();
    say(label + ':', S.reason);
    assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
    assert.equal(t.pilot.gate.passed, false);
    assert.match(S.reason, new RegExp('^pilot: 29 of 30 requests errored, expired or were canceled \\(29 ' + label + '\\)'));
    assert.match(S.reason, /only 1 answers were stored, too few to judge \(at least 24 for a 30-photo pilot\)$/);
    assert.equal(S.pilot_report.not_answered[label], 29);
    assert.equal(S.pilot_report.stored_needed, 24);
    await w.tick();
    assert.equal(await n(w, `select count(*)::int n from public.photo_ai_batches where kind = 'run'`), 0, 'no run batch');
  });
}

test('P1b. image unreadable is per photo: 2 of 30 in a pilot never fail it (reported on their own)', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  await spread(w);
  await startIn(w, 'pilot', { pilot_n: 30, probe_ok: true });
  const ids = await pilotOrder(w, 30);
  w.anthropic.opts.script = Object.fromEntries(ids.slice(0, 2).map(id => [key(id), [F.invalidReq, F.invalidReq]]));
  await w.tick();
  const t = await w.tick();
  const S = await w.state();
  say('gate:', JSON.stringify({ passed: t.pilot.gate.passed, unreadable: S.pilot_report.image_unreadable, error_rate: S.pilot_report.error_rate }), '|', S.mode, S.reason);
  assert.equal(t.pilot.gate.passed, true, String(S.reason));
  assert.equal(S.pilot_report.image_unreadable, 2);
  assert.equal(S.pilot_report.error_rate, 0);
  assert.equal(S.pilot_report.stored, 28);
});

test('P1c. pilot of 30 where only 3 images load (storage answers 503 for the rest): paused, too few to judge', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  await spread(w);
  await copies(w, w.ids.cc);
  await startIn(w, 'pilot', { pilot_n: 30, probe_ok: true });
  const ids = await pilotOrder(w, 30);
  for (const id of ids.slice(3)) {                                // our storage and the CDN behind it both answer 503
    w.storage.set('cc/' + id + '.jpg', 503);
    for (const k of [...w.cdn.keys()]) if (k.endsWith('/' + id + '.jpg')) w.cdn.set(k, 503);
  }
  const t1 = await w.tick();
  await w.tick();
  const S = await w.state();
  say('pilot pass:', JSON.stringify(t1.pilot), '|', S.mode, S.reason);
  assert.equal(t1.pilot.submitted, 3);
  assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
  assert.match(S.reason, /^pilot: only 3 answers were stored, too few to judge \(at least 24 for a 30-photo pilot\)$/);
});

test('P1d. the minimum: 30, or 80% of the pilot if smaller, never under 10; the pilot is pilot_n or all the job had', () => {
  const m = (pilot_n, n, waiting) => E.pilotMinimum({ pilot_n, waiting_cc: waiting }, n);
  assert.deepEqual(m(100, 100, 5000), { planned: 100, need: 30 });
  assert.deepEqual(m(20, 20, 5000), { planned: 20, need: 16 });
  assert.deepEqual(m(8, 8, 5000), { planned: 8, need: 10 });
  assert.deepEqual(m(30, 3, 5000), { planned: 30, need: 24 }, 'images failed: the pilot is still 30');
  assert.deepEqual(m(30, 12, 0), { planned: 12, need: 10 }, 'a small job: every photo it had');
});

// ------------------------------------------------------------------------------------------------ C1 the CDN ends

async function perchCdnRows(w, k, { match } = {}) {
  const ids = [];
  for (let i = 1; i <= k; i++) {
    // match: the link of a CompanyCam row (another size), the way the 12 live rows are: same address before the '?'
    const url = match ? (await w.sql(`select preview_url from public.companycam_photos where id = $1`, [match[i - 1]]))[0].preview_url.split('?')[0] + '?d=1024x1024'
                      : 'https://static.companycam.com/lambda/projects/pz/' + (800 + i) + '.jpg?d=400x400';
    const r = await w.sql(`insert into public.project_photos (project_id, data, storage_path, section, created_at)
                           values ($1, $2, null, 'general', now() - interval '100 days') returning id::text`, [D.PP_PROJECT(i % 3), url]);
    ids.push(r[0].id);
    if (!match) w.cdn.set(new URL(url).pathname, F.fixture('prog.jpg'));
  }
  return ids;
}

test('C1a. after cdn_until: 12 Perch rows that link to the CDN read nothing from it, never pause, and are no source', async () => {
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await copies(w, w.ids.cc);
  const pp = await perchCdnRows(w, 12);
  for (const k of [...w.cdn.keys()]) w.cdn.set(k, 403);         // the account is closed
  await w.sql(`update public.photo_ai_state set cdn_until = now() - interval '1 day' where id = 1`);
  await startIn(w, 'run', { batch_n: 50, probe_ok: true });
  const before = w.fetch.counts.cdn;
  const end = await w.runUntilQuiet(30);
  const pauses = w.outputs.filter(o => o.run && o.run.stopped).length;
  const q = await w.sql(`select status, last_rule, count(*)::int n from public.photo_ai_queue where source = 'pp' group by 1, 2`);
  say('mode', end.S.mode, '| pauses', pauses, '| CDN reads', w.fetch.counts.cdn - before, '| Perch rows', JSON.stringify(q));
  assert.equal(end.S.mode, 'run');
  assert.equal(pauses, 0);
  assert.equal(w.fetch.counts.cdn - before, 0, 'the CDN was read after cdn_until');
  assert.deepEqual(q, [{ status: 'gave_up', last_rule: 'no source', n: 12 }]);
  assert.equal(await described(w), 20);
  assert.equal(await n(w, `select count(*)::int n from public.project_photos where id::text = any($1) and ai_model is not null`, [pp]), 0);
});

test('C1b. a Perch row linking to the CDN whose CompanyCam photo has its own copy: read from that copy, never the CDN', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  const pp = await perchCdnRows(w, 3, { match: w.ids.cc.slice(0, 3) });
  await copies(w, w.ids.cc);
  for (const k of [...w.cdn.keys()]) w.cdn.set(k, 403);
  await startIn(w, 'run', { batch_n: 20, probe_ok: true });      // cdn_until still ahead: the copy goes first anyway
  const before = w.fetch.counts.cdn;
  await w.runUntilQuiet(20);
  const got = await n(w, `select count(*)::int n from public.project_photos where id::text = any($1) and ai_model is not null`, [pp]);
  say('Perch rows described:', got, '| CDN reads:', w.fetch.counts.cdn - before);
  assert.equal(got, 3);
  assert.equal(w.fetch.counts.cdn - before, 0, 'the CDN was read');
});

test('C1c. before cdn_until a Perch row with no copy reads the CDN; after it, none does', async () => {
  const w = await world({ seed: { cc: 0, pp: 0, gemini: 0 } });
  const pp = await perchCdnRows(w, 2);
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  await w.runUntilQuiet(10);
  assert.equal(await n(w, `select count(*)::int n from public.project_photos where ai_model is not null`), 2);
  const now = Date.now();
  const S = { cdn_until: new Date(now - 1000).toISOString() };
  assert.equal(E.cdnOpen(S, now), false);
  assert.equal(E.cdnOpen({ cdn_until: new Date(now + 60000).toISOString() }, now), true);
  const items = [{ source: 'pp', id: pp[0], kind: 'url', src: 'https://static.companycam.com/lambda/projects/pz/801.jpg?d=400x400' },
                 { source: 'pp', id: pp[1], kind: 'storage', src: 'projects/x/photo.jpg' },
                 { source: 'cc', id: '1', kind: 'url', srcs: [{ kind: 'url', src: 'https://static.companycam.com/lambda/projects/p1/1.jpg' }] }];
  const kept = E.dropDeadCdn(S, items, now);
  say('after cdn_until:', JSON.stringify(kept.map(i => i.id + ':' + (i.srcs || []).length)));
  assert.ok(!kept.some(i => E.sourcesOf(i).some(s => E.isCdnSource(s))), 'a CDN source survived cdn_until');
  assert.deepEqual(E.sourcesOf(kept[1]), [{ kind: 'storage', src: 'projects/x/photo.jpg' }], 'other sources are kept');
});

test('C1d. the control photo is only ever a storage copy: photo_ai_control has no CDN host', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  const r = await D.rpcAs(w.db, 'service_role', 'photo_ai_control', { host: 'companycam', n: 3 });
  assert.deepEqual(r, { ok: false, error: 'bad host' });
  assert.deepEqual(E.hostsDown({ ready: [], failed: Array.from({ length: 40 }, () => ({ host: 'companycam', transient: false, status: 403, rule: 'image not found' })) }), []);
});

// ------------------------------------------------------------------------------------------------ U1 the undo

test('U1a. undo_descriptions with a batch in flight refuses and changes nothing; the photos are never paid for twice', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  const t = await w.tick();
  assert.ok(t.run.batch_id);
  const queue = await n(w, `select count(*)::int n from public.photo_ai_queue`);
  let refused = null;
  try { await run(w, 'photo_describe_undo_descriptions.sql'); } catch (e) { refused = e.message; await w.db.exec('rollback'); }
  say('refused:', (refused || '').slice(0, 150));
  assert.match(String(refused), new RegExp('batches still at Anthropic, not deleted there yet: .*' + t.run.batch_id));
  assert.match(String(refused), /Nothing was changed/);
  assert.equal((await w.state()).mode, 'run');
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue`), queue, 'the queue (and its hold) is kept');
  for (let i = 0; i < 3; i++) await w.tick();
  assert.equal([...w.anthropic.sentPerPhoto.values()].filter(v => v > 1).length, 0);
});

test('U1b. RUNBOOK 16-18: pause, wait, undo_descriptions leaves it paused (resume = a dry run first), undo_remove last', async () => {
  const w = await world({ seed: { cc: 12, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 12, probe_ok: true });
  await w.runUntilQuiet(10);
  assert.equal(await described(w), 12);
  // undo_remove first is refused while the job is not paused or off
  await assert.rejects(run(w, 'photo_describe_undo_remove.sql'), /the job is in run/);
  await w.db.exec('rollback');
  await run(w, 'photo_describe_pause.sql');
  await w.tick();
  await run(w, 'photo_describe_undo_descriptions.sql');
  const S = await w.state();
  say('after undo:', S.mode, S.resume_mode, S.probe_ok, '|', S.reason);
  assert.deepEqual([S.mode, S.resume_mode, S.probe_ok, S.pilot_report, S.dry_run_report], ['paused', 'dry_run', false, null, null]);
  assert.equal(await described(w), 0);
  const before = w.anthropic.requestsSeen + w.anthropic.probes;
  await run(w, 'photo_describe_resume.sql');
  const t = await w.tick();
  assert.equal(t.mode, 'dry_run');
  assert.equal(w.anthropic.requestsSeen + w.anthropic.probes, before, 'nothing went to Anthropic');
  await run(w, 'photo_describe_pause.sql');
  const notes = await run(w, 'photo_describe_undo_remove.sql');
  assert.ok(notes.includes('undo_remove checks passed'));
});

// ------------------------------------------------------------------------------------------------ D1 downloads

test('D1. every results download fails (500): at most 3 batches, then a pause (round 17: 3 passes over 30 minutes); once downloads work, all is collected once', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 }, passMinutes: 15 });
  await startIn(w, 'run', { batch_n: 5, probe_ok: true });
  let broken = true;
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (broken && u.origin === F.FAKE_BASE && /\/results$/.test(u.pathname)) {
      return new Response(JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'Internal server error' } }),
                          { status: 500, headers: { 'content-type': 'application/json' } });
    }
    return w.fetch(url, init);
  };
  for (let i = 0; i < 8; i++) {
    await w.tick({ fetch: f });
    await w.sql(`update public.photo_ai_batches set lease_until = now() - interval '1 second' where status = 'collecting'`);
  }
  const S = await w.state();
  say('batches at Anthropic', w.anthropic.batches.size, '|', S.mode, '|', S.reason);
  assert.ok(w.anthropic.batches.size <= 3, w.anthropic.batches.size + ' batches');
  assert.equal(S.mode, 'paused');
  assert.match(S.reason, /^results: result downloads failed on \d+ passes over (3\d|4\d) minutes \(\d+ failures from \d+ batches\), with none working in between \(last: HTTP 500\)/);
  broken = false;
  await run(w, 'photo_describe_resume.sql');
  const end = await w.runUntilQuiet(40);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await described(w), 40);
  assert.equal([...w.anthropic.sentPerPhoto.values()].filter(v => v > 1).length, 0, 'nothing sent twice');
});

test('D1b. the database counts: per batch and job-wide in a row; a download that works resets the job count only', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 3, probe_ok: true });
  w.anthropic.opts.autoEnd = false;
  await w.tick();
  const id = (await w.sql(`select id from public.photo_ai_batches where kind = 'run' order by id limit 1`))[0].id;
  const a = await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_dl_failed', { ledger_id: id });
  const b = await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_dl_failed', { ledger_id: id });
  assert.deepEqual([a.batch_fails, a.job_in_row, b.batch_fails, b.job_in_row], [1, 1, 2, 2]);
  assert.deepEqual(await D.rpcAs(w.db, 'service_role', 'photo_ai_batch_dl_failed', { ledger_id: 999999 }), { ok: false, error: 'not open' });
  w.anthropic.opts.autoEnd = true;
  await w.runUntilQuiet(10);
  assert.equal(Number((await w.sql(`select dl_fails_in_row from public.photo_ai_state`))[0].dl_fails_in_row), 0);
  assert.equal(Number((await w.sql(`select dl_fails from public.photo_ai_batches where id = $1`, [id]))[0].dl_fails), 2);
});

// ------------------------------------------------------------------------------------------------ B1 the test call booked

const probeRows = w => w.sql(`select status, cost_usd::float8 cost, reserved_usd::float8 res, note from public.photo_ai_batches where kind = 'probe' order by id`);

test('B1a. every test call is booked before it is made; an answered one is settled at its measured cost', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: false });
  await w.tick();
  const rows = await probeRows(w);
  say('probe rows:', JSON.stringify(rows));
  assert.equal(w.anthropic.probes, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'collected');
  assert.ok(rows[0].cost > 0 && rows[0].cost <= rows[0].res, 'measured cost within the worst case');
  assert.equal((await w.state()).probe_ok, true);
});

test('B1b. the log call fails after an answered test call: the row stays open and the next pass books its worst case', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 }, rpcFaults: { photo_ai_probe_log: 1 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: false });
  const t1 = await w.tick();
  say('pass 1:', JSON.stringify(t1).slice(0, 160));
  let rows = await probeRows(w);
  assert.equal(rows[0].status, 'pending');
  assert.ok(Number((await w.state()).reserved_usd) >= rows[0].res, 'its worst case is held meanwhile');
  await w.sql(`update public.photo_ai_queue set lease_until = now() - interval '1 second'`);
  await w.runUntilQuiet(10);
  rows = await probeRows(w);
  say('probe rows:', JSON.stringify(rows), '| calls', w.anthropic.probes);
  assert.equal(rows.length, w.anthropic.probes, 'calls = booked');
  assert.equal(rows[0].status, 'failed');
  assert.equal(rows[0].cost, rows[0].res, 'the worst case is booked');
  assert.equal(await described(w), 6);
});

for (const [label, how] of [['a lost reply (the call was made)', 'lost'], ['a 500', 500], ['a 400 refusal', 400]]) {
  test('B1c. the test call gets ' + label + ': booked ' + (how === 400 ? 'at nothing (a 4xx is not billed)' : 'at its worst case'), async () => {
    const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
    await startIn(w, 'run', { batch_n: 6, probe_ok: false });
    if (how !== 'lost') w.anthropic.opts.probeMode = [how];
    const f = async (url, init) => {
      const u = new URL(String(url));
      if (how === 'lost' && u.origin === F.FAKE_BASE && u.pathname === '/v1/messages') {
        const r = await w.fetch(url, init);
        await r.arrayBuffer();
        throw new TypeError('fetch failed');
      }
      return w.fetch(url, init);
    };
    await w.tick({ fetch: f });
    const rows = await probeRows(w);
    say(label + ':', JSON.stringify(rows));
    assert.equal(w.anthropic.probes, 1);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, 'failed');
    assert.equal(rows[0].cost, how === 400 ? 0 : rows[0].res);
    assert.equal(Number((await w.state()).spent_usd), rows[0].cost);
  });
}

test('B1d. with too little of the pass left for a test call and the POST, none is made: the photos wait, no try used', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 }, budgetMs: 19000 });
  await startIn(w, 'run', { batch_n: 6, probe_ok: false });
  const t = await w.tick();
  say('pass:', JSON.stringify(t.run));
  assert.equal(t.run.probe, 'not enough time left in this pass; next pass');
  assert.equal(w.anthropic.probes, 0);
  assert.equal((await probeRows(w)).length, 0);
  assert.equal(await n(w, `select coalesce(sum(attempts), 0)::int n from public.photo_ai_queue`), 0);
});

test('B1e. a test call that would pass the cap is never made: photo_ai_probe_open refuses it, the job pauses', async () => {
  const w = await world({ seed: { cc: 6, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 6, probe_ok: false });
  const r = await D.rpcAs(w.db, 'service_role', 'photo_ai_probe_open', { expect_mode: 'run', model: (await w.state()).model, reserved_usd: 0.001, need_usd: 1000000 });
  assert.equal(r.error, 'cap');
  assert.equal((await probeRows(w)).length, 0);
});

// ------------------------------------------------------------------------------------------------ K1 prompt cache

test('K1. the prompt cache: 1h by default; the marked part is likely under the 512-token minimum, said plainly', async () => {
  const w = await world({ seed: { cc: 2, pp: 0, gemini: 0 } });
  const S = await w.state();
  assert.equal(S.cache_ttl, '1h');
  const o = E.cacheOutlook();
  say('cache outlook:', JSON.stringify(o));
  assert.equal(o.minimum_tokens, 512);
  assert.ok(o.marked_tokens_estimate < 512);
  assert.equal(o.can_apply, 'unlikely');
  const p = E.buildParams(S, { media_type: 'image/jpeg', b64: 'AAAA' });
  assert.deepEqual(p.system[p.system.length - 1].cache_control, { type: 'ephemeral', ttl: '1h' });
});

// ------------------------------------------------------------------------------------------------ Q1 quality watch

test('Q1. two run batches in a row where most stored answers are view and subject other: paused (the answers are kept)', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  w.anthropic.opts.script = Object.fromEntries(w.ids.cc.map(id => [key(id), [F.ok(F.UNSURE_ANSWER), F.ok(F.UNSURE_ANSWER)]]));
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const end = await w.runUntilQuiet(20);
  say(end.S.mode, '|', end.S.reason);
  assert.equal(end.S.mode, 'paused');
  assert.match(end.S.reason, /^run: in each of the last 2 batches more than 35% of the stored answers could not tell what the photo is \(view and subject both other: 10 of 10, 10 of 10\)/);
  assert.equal(await described(w), 20, 'two batches stored, the third never sent');
});

test('Q1b. one bad batch between good ones, or a share at the line: no pause', () => {
  const R = (passed, both) => ({ passed, unsure_both: both });
  assert.equal(E.qualityCheck({ recent_runs: [R(10, 10), R(10, 1), R(10, 10)] }), null);
  assert.equal(E.qualityCheck({ recent_runs: [R(20, 7), R(20, 7)] }), null, '35% is not more than 35%');
  assert.equal(E.qualityCheck({ recent_runs: [R(3, 3), R(10, 10), R(4, 4), R(10, 10)] })?.batches.length, 2, 'small batches are passed over');
  assert.equal(E.qualityCheck({ recent_runs: [R(10, 10)] }), null);
});

// ------------------------------------------------------------------------------------------------ N1 new codes

export const NEW_CODE_EXAMPLES = [
  { subject: 'roof', view: 'close_up', stage: 'inspection', where: 'chimney', people: 'none', weather: 'dry',
    parts: ['chimney', 'chimney_cap', 'cricket'], materials: ['brick'], colours: ['red'], conditions: ['cracked', 'patched_repair'], equipment: [] },
  { subject: 'roof', view: 'from_ground', stage: 'before', where: 'front', people: 'none', weather: 'dry',
    parts: ['gable', 'dormer', 'gable_vent'], materials: ['asphalt_shingle'], colours: ['grey'], conditions: ['curling_shingles', 'blistering'], equipment: [] },
  { subject: 'house', view: 'aerial', stage: 'other', where: 'whole_roof', people: 'none', weather: 'dry',
    parts: ['solar_panel', 'satellite_dish', 'electrical_mast'], materials: ['asphalt_shingle'], colours: ['black'], conditions: ['none_seen'], equipment: [] },
  { subject: 'interior', view: 'attic_or_interior', stage: 'inspection', where: 'not_clear', people: 'none', weather: 'not_clear',
    parts: ['ceiling'], materials: ['drywall_plaster'], colours: ['yellow'], conditions: ['water_stain', 'mold'], equipment: [] },
  { subject: 'roof', view: 'measurement', stage: 'install', where: 'edge', people: 'crew_working', weather: 'dry',
    parts: ['drip_edge', 'eave'], materials: ['aluminum'], colours: ['white'], conditions: [], equipment: ['tools', 'ladder'] }
];

test('N1. the new codes build plain sentences, and the database builds exactly the same ones', async () => {
  const w = await world({ seed: { cc: 0, pp: 0, gemini: 0 } });
  for (const ex of NEW_CODE_EXAMPLES) {
    const norm = C.normalizeChoices(ex);
    assert.equal(norm.ok, true, JSON.stringify(norm));
    const s = C.buildSentence(norm.choices);
    const db = (await w.sql(`select public.photo_ai_sentence($1::jsonb) s, public.photo_ai_choices_ok($1::jsonb) ok`, [JSON.stringify(norm.choices)]))[0];
    say(s);
    assert.equal(db.ok, true);
    assert.equal(db.s, s);
    assert.ok(C.sentenceOk(s), s);
    assert.ok(!/[0-9]/.test(s) && s.length <= 600);
  }
});
