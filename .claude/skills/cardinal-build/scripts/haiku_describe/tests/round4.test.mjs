// round4.test.mjs - the round-4 review fixes, each against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only: every name,
// street and word below is made up.
//   F1  an image host is blamed only when almost nothing loaded there AND a photo described before does not load
//       either; the photos of a host that is down wait with no try used, so a resume reaches other photos first.
//       Round 9: only Cardinal photo storage is ever judged so (the CompanyCam CDN never pauses the job: a photo it
//       refuses has lost that source), so these photos come from their own copies, cc/<id>.jpg
//   F2  a batch Anthropic no longer has (a 404 to the key that sent it, or past 29 days) is closed, its reserved
//       amount booked as spent, its photos back with no try used, and the job carries on; a 404 to another key pauses,
//       and photo_describe_abandon_unseen.sql closes it when that key is never coming back
//   F3-F6 (the free-text word rules) retired in round 7: the model writes no text
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { ok, fixture, KEYS } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { seed, sqlFile, execNotices, addCcCopy } from './lib/db.mjs';

const E = await import(WT + '/api/_describe.js');
const say = (...a) => console.log('   ', ...a);
const n = async (w, q, p) => (await w.sql(q, p))[0].n;
const describedCc = w => n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`);
const run = (w, f) => execNotices(w.db, sqlFile(f));

// new CompanyCam photos of one made-up project, each with its own copy (cc/<id>.jpg); dead = that copy is missing and
// the CDN answers 404 too (a project deleted at CompanyCam, its copy never made)
let next = 720000000;
async function arrive(w, count, project, dead) {
  const ids = [];
  for (let i = 0; i < count; i++) {
    const id = String(next++);
    await w.sql(`insert into public.companycam_photos (id, captured_at, project_id, creator_name, preview_url, synced_at, project_name, project_address)
                 values ($1, now() - make_interval(secs => $3), $2, 'Crew Member', $4, now() - interval '2 days', 'Test Job ' || $2, '1 Test Street')`,
      [id, project, i, 'https://static.companycam.com/lambda/projects/' + project + '/' + id + '.jpg?d=400x400']);
    w.cdn.set('/lambda/projects/' + project + '/' + id + '.jpg', dead ? 404 : fixture('gps.jpg'));
    await addCcCopy(w.db, id);
    w.storage.set('cc/' + id + '.jpg', dead ? 404 : fixture('gps.jpg'));
    ids.push(id);
  }
  return ids;
}
// the seed's photos get their own copies too
async function copies(w) {
  for (const id of w.ids.cc) { await addCcCopy(w.db, id); w.storage.set('cc/' + id + '.jpg', fixture('gps.jpg')); }
}

// ------------------------------------------------------------------------------------------------ F1

test('F1a. dead photos of a deleted project beside good new ones: never a pause; the dead use their tries', async () => {
  const w = await world({ seed: { cc: 20, pp: 0, gemini: 0 } });
  await copies(w);
  await startIn(w, 'run', { batch_n: 150, probe_ok: true });
  await w.runUntilQuiet(10);                               // the backlog: all 20 described
  assert.equal(await describedCc(w), 20);
  const dead = await arrive(w, 15, 'pdel', true);
  const fresh = await arrive(w, 12, 'pnew', false);
  const log = [];
  for (let pass = 1; pass <= 4; pass++) {
    await w.tick();
    const st = await w.state();
    log.push({ pass, mode: st.mode, reason: st.reason && st.reason.slice(0, 40) });
    if (st.mode === 'paused') await run(w, 'photo_describe_resume.sql');
  }
  say(JSON.stringify(log));
  assert.ok(log.every(l => l.mode === 'run'), 'a healthy image host was blamed: ' + JSON.stringify(log));
  assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where id = any($1) and ai_model is not null`, [fresh]), 12);
  const q = await w.sql(`select attempts, last_rule from public.photo_ai_queue where photo_id = any($1)`, [dead]);
  assert.ok(q.length === 15 && q.every(r => r.attempts >= 1 && r.last_rule === 'image not found'), JSON.stringify(q.slice(0, 3)));
  assert.deepEqual(await w.leakReport(), []);
});

test('F1b. a pass of nothing but dead photos, while photos described before still load: the host is up, tries are used', async () => {
  const w = await world({ seed: { cc: 10, pp: 0, gemini: 0 } });
  await copies(w);
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  await w.runUntilQuiet(10);
  assert.equal(await describedCc(w), 10);
  const dead = await arrive(w, 12, 'pdel', true);
  const end = await w.runUntilQuiet(20);
  const q = await w.sql(`select status, attempts from public.photo_ai_queue where photo_id = any($1)`, [dead]);
  say('mode', end.S.mode, '| dead:', JSON.stringify(q.reduce((a, r) => (a[r.status + '/' + r.attempts] = (a[r.status + '/' + r.attempts] || 0) + 1, a), {})));
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.ok(q.every(r => r.status === 'gave_up' && r.attempts === 2), 'the dead photos used their two tries');
});

test('F1c. the host really is down (nothing described yet): pause; the failed photos wait, so a resume reaches others', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  await copies(w);
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  const saved = new Map(w.storage);
  for (const k of [...w.storage.keys()]) w.storage.set(k, 403);
  for (const k of [...w.cdn.keys()]) w.cdn.set(k, 403);
  const t = await w.tick();
  let st = await w.state();
  say('pass 1:', JSON.stringify(t.run), '|', st.reason);
  assert.equal(st.mode, 'paused');
  assert.match(st.reason, /^images: 10 of 10 from Cardinal photo storage answered 403;/);
  const waiting = (await w.sql(`select photo_id, attempts, soft_rule, not_before > now() as later
                                  from public.photo_ai_queue where soft_rule = 'image host down'`));
  assert.equal(waiting.length, 10, 'the ten failed photos wait out a soft failure');
  assert.ok(waiting.every(r => r.attempts === 0 && r.later), JSON.stringify(waiting.slice(0, 2)));
  const dead = waiting.map(r => r.photo_id);
  // storage is back for every photo except those ten (they stay 403); a person resumes
  for (const [k, v] of saved) if (!dead.some(d => k.includes(d))) w.storage.set(k, v);
  await run(w, 'photo_describe_resume.sql');
  const t2 = await w.tick();
  st = await w.state();
  const sent = (await w.sql(`select items from public.photo_ai_batches where kind = 'run' order by id desc limit 1`))[0];
  say('pass 2:', JSON.stringify(t2.run), '|', st.mode);
  assert.equal(st.mode, 'run', 'the same dead photos paused the job again: ' + st.reason);
  assert.equal(t2.run.submitted, 10);
  assert.equal(sent.items.filter(i => dead.includes(i.id)).length, 0, 'other photos were sent first');
  // the rest of the run: the twenty good photos are described; the ten dead ones, tried again after their wait while
  // described photos load, use their two tries
  const end = await w.runUntilQuiet(40);
  assert.equal(end.S.mode, 'run', String(end.S.reason));
  assert.equal(await describedCc(w), 20);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where photo_id = any($1) and status = 'gave_up'`, [dead]), 10);
  assert.deepEqual(await w.leakReport(), []);
});

test('F1d. hostsDown: a host that served good images on the pass is not a candidate; the CompanyCam CDN never is', () => {
  const mk = (okN, badN, host) => ({
    ready: Array.from({ length: okN }, () => ({ host })),
    failed: Array.from({ length: badN }, () => ({ host, transient: false, status: 404, rule: 'image not found' }))
  });
  assert.equal(E.hostsDown(mk(12, 15, 'storage')).length, 0, '15 dead beside 12 good');
  assert.equal(E.hostsDown(mk(1, 14, 'storage')).length, 1, 'almost nothing loaded');
  assert.equal(E.hostsDown(mk(0, 9, 'storage')).length, 0, 'too few reached');
  assert.equal(E.hostsDown(mk(0, 40, 'companycam')).length, 0, 'the CDN is a borrowed source: never a host to pause for');
});

// ------------------------------------------------------------------------------------------------ F2

test('F2a. a batch deleted at Anthropic (the same key): closed as gone, reserved booked, photos back unused, the job runs', async () => {
  const w = await world({ seed: { cc: 30, pp: 0, gemini: 0 } });
  w.anthropic.opts.autoEnd = false;
  await startIn(w, 'run', { batch_n: 10, probe_ok: true });
  await w.tick();
  const [row] = await w.sql(`select id, batch_id, reserved_usd, key_tag from public.photo_ai_batches where kind = 'run'`);
  assert.equal(row.key_tag, E.keyTag ? E.keyTag(KEYS.anthropic) : 'no key tag', 'the ledger keeps the key fingerprint');
  assert.match(String(row.key_tag), /^[0-9a-f]{8}$/);
  await run(w, 'photo_describe_off.sql');
  w.anthropic.batches.delete(row.batch_id);                // deleted in the Console (or 29 days passed)
  w.anthropic.opts.autoEnd = true;
  const log = [];
  for (let i = 0; i < 3; i++) {
    await run(w, 'photo_describe_resume.sql');
    const out = await w.tick();
    const st = await w.state();
    log.push({ pass: i + 1, mode: st.mode, sent: (out.run && out.run.submitted) || 0 });
  }
  say(JSON.stringify(log));
  assert.ok(log.every(l => l.mode === 'run'), 'paused with the same key: ' + JSON.stringify(log));
  const r = (await w.sql(`select status, cost_usd, reserved_usd, note from public.photo_ai_batches where id = $1`, [row.id]))[0];
  assert.equal(r.status, 'failed');
  assert.match(r.note, /^gone: /);
  assert.equal(Number(r.cost_usd), Number(r.reserved_usd), 'its reserved amount is booked');
  const st = await w.state();
  assert.ok(Number(st.spent_usd) >= Number(r.reserved_usd), 'spent counts the gone batch');
  const end = await w.runUntilQuiet(30);
  assert.equal(end.S.mode, 'run');
  assert.equal(await describedCc(w), 30);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where attempts > 0`), 0, 'no try used');
  assert.deepEqual(await w.leakReport(), []);
});

test('F2b. a 404 to ANOTHER key pauses (photos kept); abandon_unseen closes it when that key is gone for good', async () => {
  const w = await world({ seed: { cc: 8, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  const a = await w.tick();
  await w.sql(`update public.photo_ai_batches set key_tag = 'deadbeef' where batch_id = $1`, [a.run.batch_id]);
  w.anthropic.opts.hidden.add(a.run.batch_id);
  await w.tick();
  let st = await w.state();
  assert.equal(st.mode, 'paused');
  assert.match(st.reason, /Anthropic cannot see a batch this job sent \(HTTP 404\)/);
  assert.match(st.reason, /abandon_unseen/);
  let row = (await w.sql(`select id, status, note from public.photo_ai_batches where batch_id = $1`, [a.run.batch_id]))[0];
  assert.equal(row.status, 'submitted');
  assert.match(row.note, /^unseen: /);
  const notices = await run(w, 'photo_describe_abandon_unseen.sql');
  assert.ok(notices.some(m => /abandon_unseen checks passed/.test(m)), notices.join(' | '));
  row = (await w.sql(`select status, note, cost_usd, reserved_usd from public.photo_ai_batches where batch_id = $1`, [a.run.batch_id]))[0];
  assert.equal(row.status, 'failed');
  assert.match(row.note, /^gone: abandoned by hand/);
  assert.equal(Number(row.cost_usd), Number(row.reserved_usd));
  await run(w, 'photo_describe_resume.sql');
  const end = await w.runUntilQuiet(20);
  assert.equal(end.S.mode, 'run');
  assert.equal(await describedCc(w), 8);
  assert.equal(await n(w, `select count(*)::int n from public.photo_ai_queue where attempts > 0`), 0);
});

test('F2c. a 404 for a batch older than 29 days is gone whatever key asks', async () => {
  const w = await world({ seed: { cc: 4, pp: 0, gemini: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  const a = await w.tick();
  await w.sql(`update public.photo_ai_batches set key_tag = 'deadbeef', created_at = now() - interval '30 days' where batch_id = $1`, [a.run.batch_id]);
  w.anthropic.opts.hidden.add(a.run.batch_id);
  const t = await w.tick();
  const st = await w.state();
  assert.equal(st.mode, 'run', String(st.reason));
  assert.ok((t.collected || []).some(c => c.gone), JSON.stringify(t.collected));
  assert.equal((await w.sql(`select status from public.photo_ai_batches where batch_id = $1`, [a.run.batch_id]))[0].status, 'failed');
});

// ------------------------------------------------------------------------------------------------ F3 - F6
// F3-F6, F6 and F3-F4 (plain words kept, lowercase names, orders and number words refused by the route,
// photo_ai_text_rule and the table CHECK; job detail) were retired in round 7 with the free-text filters: the model
// picks codes from closed lists and the sentence is built from fixed words (choices.test.mjs, sql.test.mjs).
