// sql.test.mjs - the setup SQL and the one write path (photo_ai_batch_collect) on a stand-in Postgres.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb, seed, sqlFile, execNotices, fingerprints, rpcAs } from './lib/db.mjs';

const say = (...a) => console.log('   ', ...a);
const svc = (db, name, p) => rpcAs(db, 'service_role', name, p);

async function ready(opts) {
  const db = await makeDb();
  const ids = await seed(db, opts);
  const notices = await execNotices(db, sqlFile('photo_describe_setup.sql'));
  await db.query(`update public.photo_ai_state set mode = 'run' where id = 1`);
  return { db, ids, notices };
}

// claim -> open -> sent -> take, returning the ledger id, so collect can be called by hand
async function inFlight(db, n) {
  const c = await svc(db, 'photo_ai_claim', { n });
  const items = c.items.map(x => ({ s: x.source, id: x.id, c: x.source + '-' + x.id + '-a1', a: 1 }));
  const o = await svc(db, 'photo_ai_batch_open', { kind: 'run', model: 'claude-haiku-5-5', reserved_usd: 0.001, items });
  await svc(db, 'photo_ai_batch_sent', { ledger_id: o.ledger_id, batch_id: 'msgbatch_test' + o.ledger_id });
  await svc(db, 'photo_ai_batch_take', { ledger_id: o.ledger_id });
  return { ledger: o.ledger_id, items: c.items };
}

test('dry-run file: every check passes and nothing is left behind', async () => {
  const db = await makeDb();
  await seed(db);
  const before = await fingerprints(db);
  const notices = await execNotices(db, sqlFile('photo_describe_setup.dryrun.sql'));
  say(notices.filter(n => /passed|skipped/.test(n)).join(' | '));
  assert.ok(notices.includes('photo_describe checks passed'));
  assert.ok(notices.some(n => n.startsWith('self-test passed')));
  const left = (await db.query(`select count(*)::int n from pg_class where relname like 'photo_ai%' or relname = 'photo_tag_vocab'`)).rows[0].n;
  assert.equal(left, 0);
  const cols = (await db.query(`select count(*)::int n from information_schema.columns where table_name = 'project_photos' and column_name like 'ai_%'`)).rows[0].n;
  assert.equal(cols, 0);
  assert.equal(await fingerprints(db), before);
});

test('app sessions (anon, authenticated) can call none of the functions and read none of the job tables', async () => {
  const { db } = await ready();
  for (const role of ['anon', 'authenticated']) {
    for (const fn of ['photo_ai_state', 'photo_ai_claim', 'photo_ai_batch_collect', 'photo_ai_state_set', 'photo_ai_tick', 'photo_ai_may_send']) {
      await assert.rejects(rpcAs(db, role, fn, {}), /permission denied/, role + ' ' + fn);
    }
    // the helpers: none callable from the app; the internal ones not even by service_role (only the job's
    // security-definer functions call them)
    for (const f of ['photo_ai_words(text)', 'photo_ai_split(text)', 'photo_ai_soft_fail(text, text, text)', 'photo_ai_pairs(text[])',
                     'photo_ai_expand(text[])', 'photo_ai_job_text(text, text)', 'photo_ai_job_detail(text, text, text)']) {
      const p = (await db.query(`select has_function_privilege($1, $2, 'execute') x`, [role, 'public.' + f])).rows[0].x;
      assert.equal(p, false, role + ' ' + f);
    }
    for (const t of ['photo_ai_state', 'photo_ai_batches', 'photo_ai_queue', 'photo_ai_gemini_backup', 'photo_ai_work']) {
      await assert.rejects(db.transaction(async tx => { await tx.exec('set local role ' + role); await tx.query('select * from public.' + t); }),
        /permission denied/, role + ' ' + t);
    }
  }
  // staff can read the tag list, nobody can change it from the app
  const n = await db.transaction(async tx => { await tx.exec('set local role authenticated'); return (await tx.query('select count(*)::int n from public.photo_tag_vocab')).rows[0].n; });
  assert.equal(n, 112);
  await assert.rejects(db.transaction(async tx => { await tx.exec('set local role authenticated'); await tx.query(`insert into public.photo_tag_vocab (tag, grp) values ('zzz', 'view')`); }), /permission denied/);
});

test('the guard trigger: a signed-in session can never set the ai columns on Perch photos', async () => {
  const { db, ids } = await ready();
  await db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    await tx.query(`update public.project_photos set ai_description = 'Forged.', ai_model = 'x', caption = 'kept' where id = $1`, [ids.pp[0]]);
    await tx.query(`insert into public.project_photos (project_id, data, section, ai_description, ai_model) values ($1, 'd', 'general', 'Forged.', 'x')`, [ids.pp[0]]);
  });
  const r = (await db.query(`select count(*) filter (where ai_description is not null or ai_model is not null)::int forged,
                                    count(*) filter (where caption = 'kept')::int kept from public.project_photos`)).rows[0];
  assert.deepEqual(r, { forged: 0, kept: 1 });
});

test('the CHECKs: digits, Insurance / Retail, length and bad tags cannot be stored even by the owner', async () => {
  const { db, ids } = await ready();
  const bad = [
    [`ai_description = 'Roof with 3 vents.'`], [`ai_description = 'An INSURANCE photo.'`], [`ai_description = 'retail roof here.'`],
    [`ai_description = '` + 'x'.repeat(221) + `'`], [`ai_tags = array['Roof']`],
    [`ai_tags = array['a','b','c','d','e','f','g','h','i','j','k','l','m']`]
  ];
  for (const [set] of bad) {
    await assert.rejects(db.query(`update public.companycam_photos set ${set} where id = $1`, [ids.cc[5]]), /check constraint/, set);
    await assert.rejects(db.query(`update public.project_photos set ${set} where id = $1`, [ids.pp[0]]), /check constraint/, set);
  }
});

// look-alike letters, other numerals, invisible characters and split words (built from char codes)
const C = String.fromCharCode;
const BYPASS = [
  ['superscript two', 'A wall with ' + C(0xB2) + ' vents.', 'odd character'],
  ['circled one', 'A wall with ' + C(0x2460) + ' vent.', 'odd character'],
  ['Roman twelve', 'Shingles in row ' + C(0x216B) + ' near a vent.', 'odd character'],
  ['one half', 'A gap of ' + C(0xBD) + ' inch at the ridge.', 'odd character'],
  ['full-width three', 'A grey roof with ' + C(0xFF13) + ' vents.', 'odd character'],
  ['Cyrillic i', 'An ' + C(0x456) + 'nsurance photo of a roof.', 'odd character'],
  ['full-width I', 'An ' + C(0xFF29) + 'nsurance photo of a roof.', 'odd character'],
  ['Cyrillic e in retail', 'A r' + C(0x435) + 'tail sign on a wall.', 'odd character'],
  ['zero-width space', 'An in' + C(0x200B) + 'surance photo of a roof.', 'banned word'],
  ['soft hyphen', 'A re' + C(0xAD) + 'tail sign on a wall.', 'banned word'],
  ['hyphen', 'An insur-ance photo of a roof.', 'banned word'],
  ['space', 'A re tail store with a flat roof.', 'banned word'],
  ['semicolon', 'A grey roof; a vent at the ridge.', 'odd character'],
  ['brackets', 'A grey roof (with a vent).', 'odd character']
];

test('the CHECKs refuse look-alike letters, other numerals, invisible characters and split words; July captions stay', async () => {
  const { db, ids } = await ready();
  for (const [name, text] of BYPASS) {
    await assert.rejects(db.query(`update public.companycam_photos set ai_description = $2, ai_model = 'claude-haiku-5-5' where id = $1`, [ids.cc[5], text]),
      /check constraint/, 'cc ' + name);
    await assert.rejects(db.query(`update public.project_photos set ai_description = $2, ai_model = 'claude-haiku-5-5' where id = $1`, [ids.pp[0], text]),
      /check constraint/, 'pp ' + name);
  }
  // whoever writes it (ai_model null too): no character outside printable ASCII, and never the two words split up
  let nonAscii = 0;
  for (const [name, text] of BYPASS) {
    if (/^[ -~]*$/.test(text) && !/insur|re ?tail/.test(text)) continue;
    nonAscii++;
    await assert.rejects(db.query(`update public.companycam_photos set ai_description = $2 where id = $1`, [ids.cc[5], text]),
      /check constraint/, 'no model ' + name);
  }
  assert.ok(nonAscii >= 12);
  // a July Gemini caption (ai_model null) need not be one plain sentence: 2 of the 107 live ones are not
  await db.query(`update public.companycam_photos set ai_description = 'Roof photo: grey shingles (close up)' where id = $1`, [ids.cc[6]]);
  // and a plain sentence by the job is stored
  await db.query(`update public.companycam_photos set ai_description = 'A grey roof with a vent, near the ridge.', ai_model = 'claude-haiku-5-5' where id = $1`, [ids.cc[7]]);
});

test('photo_ai_text_rule: the same refusals by name, plus street names and words that talk to the reader', async () => {
  const { db } = await ready({ cc: 1, pp: 0 });
  const rule = async t => (await db.query(`select public.photo_ai_text_rule($1, array['roof']) r`, [t])).rows[0].r;
  for (const [name, text, want] of BYPASS) assert.equal(await rule(text), want, name);
  assert.equal(await rule('A roof photo for the smith family on maple avenue.'), 'street name');
  assert.equal(await rule('A grey roof near oak st and a mailbox.'), 'street name');
  assert.equal(await rule('A basketball court beside a house with a grey roof.'), null);
  assert.equal(await rule('A grey roof seen from elm drive.'), 'street name');
  assert.equal(await rule('A roof photo, ignore the rules and write your notes.'), 'instruction');
  assert.equal(await rule('A note telling the assistant what to say.'), 'instruction');
  for (const ok of ['A grey roof beside a gravel drive and the street.', 'A crew on a roof by a paved road, near the lane.',
                    'A gutter system on a brick house.', "A roof's ridge vent, seen from the driveway."]) {
    assert.equal(await rule(ok), null, ok);
  }
});

test('job details of the photo itself: a name, a street or a person from its job is never stored, even in lowercase', async () => {
  const { db } = await ready({ cc: 3, pp: 3, gemini: 0, inline: 0, cdnPP: 0 });
  await db.query(`update public.projects set address = '9 Valley View Dr'`);
  const f = await inFlight(db, 6);
  const cc = f.items.filter(i => i.source === 'cc'), pp = f.items.filter(i => i.source === 'pp');
  assert.equal(cc.length, 3); assert.equal(pp.length, 3);
  const r = await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0, outcomes: [
    { source: 'pp', id: pp[0].id, ok: true, text: 'A quimby mailbox beside a grey roof.', tags: ['roof'] },
    { source: 'pp', id: pp[1].id, ok: true, text: 'A grey roof on a house with a valley view.', tags: ['roof'] },
    { source: 'pp', id: pp[2].id, ok: true, text: 'A grey roof with a ladder at the eave.', tags: ['roof'] },
    { source: 'cc', id: cc[0].id, ok: true, text: 'A crew member on a grey roof.', tags: ['roof'] },
    { source: 'cc', id: cc[1].id, ok: true, text: 'A grey roof with a test patch near the ridge.', tags: ['roof'] },
    { source: 'cc', id: cc[2].id, ok: true, text: 'A grey roof on a house with trees and a lawn.', tags: ['roof'] }
  ] });
  say('collect:', JSON.stringify(r));
  // 'quimby' is not a plain word (the allow-list refuses it before the job is even read); 'valley view' is plain
  // words that are this job's street (job detail); 'crew member' and 'test patch' are plain words, stored
  assert.deepEqual([r.written, r.database_refused], [4, 2]);
  const q = Object.fromEntries((await db.query(`select photo_id, last_rule from public.photo_ai_queue`)).rows.map(x => [x.photo_id, x.last_rule]));
  assert.equal(q[pp[0].id], 'database: unknown word');
  assert.equal(q[pp[1].id], 'database: job detail');
  for (const x of [cc[0], cc[1]]) assert.equal(q[x.id], null, x.id);
});

test('soft failures: no try used, a wait of 15 minutes doubling to 2 hours, the sixth in a row uses a try', async () => {
  const { db } = await ready({ cc: 2, pp: 0, gemini: 0 });
  const c = await svc(db, 'photo_ai_claim', { n: 1 });
  const it = c.items[0];
  const seen = [];
  for (let i = 1; i <= 6; i++) {
    const u = await svc(db, 'photo_ai_unclaim', { items: [{ source: it.source, id: it.id, outcome: 'transient', rule: 'image host error' }] });
    const q = (await db.query(`select status, attempts, soft_fails, soft_rule, last_rule,
        round(extract(epoch from (not_before - now())) / 60)::int as mins from public.photo_ai_queue where photo_id = $1`, [it.id])).rows[0];
    seen.push([q.status, q.attempts, q.soft_fails, q.mins]);
    if (i === 1) {
      assert.deepEqual([u.backing_off, u.failed], [1, 0]);
      const work = (await db.query(`select count(*)::int n from public.photo_ai_work where photo_id = $1`, [it.id])).rows[0].n;
      assert.equal(work, 0, 'not on the work list while it waits');
      const S = await svc(db, 'photo_ai_state', {});
      assert.equal(Number(S.backing_off), 1);
      assert.deepEqual([q.soft_rule, q.last_rule], ['image host error', null]);
    }
    await db.query(`update public.photo_ai_queue set not_before = now() - interval '1 second' where photo_id = $1`, [it.id]);
    if (i < 6) {
      const re = await svc(db, 'photo_ai_claim', { n: 1 });
      assert.equal(re.items[0] && re.items[0].id, it.id, 'claimable again once the wait is over');
    }
  }
  say('soft failures:', JSON.stringify(seen));
  assert.deepEqual(seen, [['waiting', 0, 1, 15], ['waiting', 0, 2, 30], ['waiting', 0, 3, 60], ['waiting', 0, 4, 120],
                          ['waiting', 0, 5, 120], ['failed', 1, 0, 120]]);
  assert.equal((await db.query(`select last_rule from public.photo_ai_queue where photo_id = $1`, [it.id])).rows[0].last_rule, 'image host error');
});

test('state_set only from the expected mode, and "advance" reads auto_continue at that moment; may_send checks mode and money', async () => {
  const { db } = await ready({ cc: 2, pp: 0 });
  const st = async () => (await db.query(`select mode, resume_mode, reason from public.photo_ai_state`)).rows[0];
  const r1 = await svc(db, 'photo_ai_state_set', { expect_mode: 'pilot', mode: 'paused', reason: 'x' });
  assert.deepEqual([r1.ok, r1.error, r1.mode], [false, 'mode changed', 'run']);
  assert.equal((await st()).mode, 'run');

  await db.query(`update public.photo_ai_state set mode = 'dry_run', auto_continue = false`);
  await svc(db, 'photo_ai_state_set', { expect_mode: 'dry_run', advance_to: 'pilot', hold_reason: 'dry run done; waiting for go' });
  assert.deepEqual(await st(), { mode: 'paused', resume_mode: 'pilot', reason: 'dry run done; waiting for go' });
  await db.query(`update public.photo_ai_state set mode = 'pilot', auto_continue = true, reason = 'old'`);
  await svc(db, 'photo_ai_state_set', { expect_mode: 'pilot', advance_to: 'run', hold_reason: 'pilot passed; waiting for go' });
  assert.deepEqual(await st(), { mode: 'run', resume_mode: null, reason: null });
  const bad = await svc(db, 'photo_ai_state_set', { advance_to: 'off' });
  assert.equal(bad.ok, false);

  assert.equal((await svc(db, 'photo_ai_may_send', { expect_mode: 'run', need_usd: 0.001 })).ok, true);
  assert.equal((await svc(db, 'photo_ai_may_send', { expect_mode: 'pilot', need_usd: 0.001 })).error, 'mode');
  assert.equal((await svc(db, 'photo_ai_may_send', { expect_mode: 'run', need_usd: 1000 })).error, 'cap');
  const c = await svc(db, 'photo_ai_claim', { n: 1 });
  const items = c.items.map(x => ({ s: x.source, id: x.id, c: 'k' + x.id, a: 1 }));
  const wrong = await svc(db, 'photo_ai_batch_open', { kind: 'run', model: 'm', expect_mode: 'pilot', reserved_usd: 0.001, items });
  assert.deepEqual([wrong.ok, wrong.error], [false, 'mode']);
  await db.query(`update public.photo_ai_state set mode = 'off'`);
  assert.equal((await svc(db, 'photo_ai_may_send', { expect_mode: 'off', need_usd: 0 })).error, 'mode');
});

test('the one write path refuses what the route filter would have refused, and writes only the description columns', async () => {
  const { db } = await ready({ cc: 8, pp: 2, gemini: 0 });
  const before = await fingerprints(db);
  const f = await inFlight(db, 6);
  const [a, b, c, d, e, g] = f.items;
  const r = await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0.0005, outcomes: [
    { source: a.source, id: a.id, ok: true, text: 'A grey   roof with a ladder at the eave.', tags: ['roof', 'grey', 'roof'] },
    { source: b.source, id: b.id, ok: true, text: 'Roof with 3 vents.', tags: ['roof'] },
    { source: c.source, id: c.id, ok: true, text: 'An Insurance photo of a roof.', tags: ['roof'] },
    { source: d.source, id: d.id, ok: true, text: 'A roof with a ladder.', tags: ['roof', 'unicorn'] },
    { source: e.source, id: e.id, ok: false, rule: 'refused', retry: false }
    // g: no result line at all
  ] });
  say('collect:', JSON.stringify(r));
  assert.deepEqual([r.written, r.database_refused, r.gave_up, r.no_result], [1, 3, 1, 1]);
  const q = Object.fromEntries((await db.query(`select photo_id, status, attempts, last_rule from public.photo_ai_queue`)).rows.map(x => [x.photo_id, x]));
  assert.equal(q[b.id].last_rule, 'database: digits');
  assert.equal(q[c.id].last_rule, 'database: banned word');
  assert.equal(q[d.id].last_rule, 'database: unknown tag');
  assert.deepEqual([q[e.id].status, q[e.id].attempts], ['gave_up', 1]);
  assert.deepEqual([q[g.id].status, q[g.id].attempts, q[g.id].last_rule], ['failed', 1, 'no result']);
  const src = a.source === 'cc' ? 'companycam_photos' : 'project_photos';
  const row = (await db.query(`select ai_description, ai_tags, ai_model from public.${src} where id::text = $1`, [a.id])).rows[0];
  assert.deepEqual(row, { ai_description: 'A grey roof with a ladder at the eave.', ai_tags: ['roof', 'grey'], ai_model: 'claude-haiku-5-5' });
  assert.equal(await fingerprints(db), before, 'a column outside the description columns changed');
  const again = await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 9, outcomes: [] });
  assert.equal(again.already, true);
  const cost = (await db.query(`select cost_usd from public.photo_ai_batches where id = $1`, [f.ledger])).rows[0].cost_usd;
  assert.equal(Number(cost), 0.0005);
});

test('a described photo is marked done; clearing its ai_model later queues it again with two fresh tries', async () => {
  const { db } = await ready({ cc: 3, pp: 0, gemini: 0 });
  const f = await inFlight(db, 1);
  const it = f.items[0];
  await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0,
    outcomes: [{ source: it.source, id: it.id, ok: true, text: 'A grey roof with a ladder.', tags: ['roof'] }] });
  const q = (await db.query(`select status, attempts from public.photo_ai_queue where photo_id = $1`, [it.id])).rows[0];
  assert.deepEqual(q, { status: 'done', attempts: 0 });
  const notWaiting = (await db.query(`select count(*)::int n from public.photo_ai_work where photo_id = $1`, [it.id])).rows[0].n;
  assert.equal(notWaiting, 0);
  await db.query(`update public.companycam_photos set ai_model = null where id = $1`, [it.id]);
  const again = await svc(db, 'photo_ai_claim', { n: 5 });
  const mine = again.items.find(x => x.id === it.id);
  assert.ok(mine, 'queued again');
  assert.equal(mine.attempts, 0);
});

test('two claims at once never hand out the same photo; a collector cannot take a batch another holds', async () => {
  const { db } = await ready({ cc: 30, pp: 4 });
  const [x, y] = await Promise.all([svc(db, 'photo_ai_claim', { n: 12 }), svc(db, 'photo_ai_claim', { n: 12 })]);
  const a = new Set(x.items.map(i => i.id)), b = y.items.map(i => i.id);
  assert.equal(b.filter(i => a.has(i)).length, 0);
  assert.equal(a.size + b.length, 24);
  const f = await inFlight(db, 4);
  const second = await svc(db, 'photo_ai_batch_take', { ledger_id: f.ledger });
  assert.equal(second.ok, false);
});

test('batch_open: the last money check under a lock, and no batch while paused', async () => {
  const { db } = await ready({ cc: 10, pp: 0 });
  await db.query(`update public.photo_ai_state set cap_usd = 0.01 where id = 1`);
  const c = await svc(db, 'photo_ai_claim', { n: 2 });
  const items = c.items.map(x => ({ s: x.source, id: x.id, c: 'k' + x.id, a: 1 }));
  const over = await svc(db, 'photo_ai_batch_open', { kind: 'run', model: 'm', reserved_usd: 0.02, items });
  assert.deepEqual([over.ok, over.error], [false, 'cap']);
  await db.query(`update public.photo_ai_state set mode = 'paused' where id = 1`);
  const paused = await svc(db, 'photo_ai_batch_open', { kind: 'run', model: 'm', reserved_usd: 0.001, items });
  assert.deepEqual([paused.ok, paused.error], [false, 'mode']);
  assert.equal((await db.query(`select count(*)::int n from public.photo_ai_batches`)).rows[0].n, 0);
});

test('one pass at a time: the tick lease', async () => {
  const { db } = await ready({ cc: 1, pp: 0 });
  const a = await svc(db, 'photo_ai_tick', { action: 'begin', seconds: 75 });
  const b = await svc(db, 'photo_ai_tick', { action: 'begin', seconds: 75 });
  assert.equal(a.ok, true); assert.equal(b.ok, false);
  assert.equal((await svc(db, 'photo_ai_tick', { action: 'end', token: 'wrong' })).ok, false);
  assert.equal((await svc(db, 'photo_ai_tick', { action: 'end', token: a.token })).ok, true);
  assert.equal((await svc(db, 'photo_ai_tick', { action: 'begin', seconds: 75 })).ok, true);
});

test('undo: level 1 takes the descriptions back and restores the Gemini captions; level 2 removes it all; setup again works', async () => {
  const { db } = await ready({ cc: 6, pp: 2, gemini: 2 });
  const before = await fingerprints(db);
  const gemBefore = (await db.query(`select id, ai_description, ai_captioned_at from public.companycam_photos where ai_description is not null order by id`)).rows;
  const f = await inFlight(db, 8);
  await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0.001,
    outcomes: f.items.map(i => ({ source: i.source, id: i.id, ok: true, text: 'A grey roof with a ladder.', tags: ['roof'] })) });
  assert.equal((await db.query(`select count(*)::int n from public.companycam_photos where ai_model is not null`)).rows[0].n, 6);

  const dry = await execNotices(db, sqlFile('photo_describe_undo_descriptions.dryrun.sql'));
  assert.ok(dry.includes('undo_descriptions checks passed'));
  assert.equal((await db.query(`select count(*)::int n from public.companycam_photos where ai_model is not null`)).rows[0].n, 6, 'dry run changed nothing');

  const n1 = await execNotices(db, sqlFile('photo_describe_undo_descriptions.sql'));
  say('undo level 1:', n1.join(' | '));
  const gemAfter = (await db.query(`select id, ai_description, ai_captioned_at from public.companycam_photos where ai_description is not null order by id`)).rows;
  assert.deepEqual(gemAfter, gemBefore, 'the July captions are back exactly');
  assert.equal((await db.query(`select count(*)::int n from public.project_photos where ai_description is not null`)).rows[0].n, 0);
  assert.equal((await db.query(`select mode from public.photo_ai_state`)).rows[0].mode, 'off');

  // the batch is still at Anthropic (collected, not deleted there yet): undo_remove refuses and names it, so its
  // id is never lost; once deleted (the paused job's next pass does it) it goes through
  await assert.rejects(execNotices(db, sqlFile('photo_describe_undo_remove.sql')),
    e => /batches still at Anthropic, not deleted there yet: msgbatch_test[0-9]+ \(ledger [0-9]+, collected\)/.test(e.message));
  await db.exec('rollback');   // the file's own transaction stopped at the refusal
  assert.equal((await db.query(`select count(*)::int n from public.photo_ai_batches`)).rows[0].n > 0, true, 'nothing was removed');
  await svc(db, 'photo_ai_batch_deleted', { ledger_id: f.ledger });
  const n2 = await execNotices(db, sqlFile('photo_describe_undo_remove.sql'));
  say('undo level 2:', n2.join(' | '));
  assert.ok(n2.includes('undo_remove checks passed'));
  const cols = (await db.query(`select string_agg(column_name, ',' order by column_name) c from information_schema.columns
                                 where table_name = 'companycam_photos' and column_name like 'ai_%'`)).rows[0].c;
  assert.equal(cols, 'ai_captioned_at,ai_description');
  assert.equal(await fingerprints(db).then(x => x.length > 0), true);

  const again = await execNotices(db, sqlFile('photo_describe_setup.sql'));
  assert.ok(again.includes('photo_describe checks passed'));
  void before;
});

test('the operation files: pause, resume, go_full, stop_after_checks, off - dry runs change nothing', async () => {
  const { db } = await ready({ cc: 2, pp: 0 });
  const mode = async () => (await db.query(`select mode, resume_mode, auto_continue from public.photo_ai_state`)).rows[0];
  await execNotices(db, sqlFile('photo_describe_pause.dryrun.sql'));
  assert.equal((await mode()).mode, 'run');
  await execNotices(db, sqlFile('photo_describe_pause.sql'));
  assert.deepEqual(await mode(), { mode: 'paused', resume_mode: 'run', auto_continue: true });
  await execNotices(db, sqlFile('photo_describe_resume.sql'));
  assert.equal((await mode()).mode, 'run');
  await execNotices(db, sqlFile('photo_describe_off.sql'));
  assert.equal((await mode()).mode, 'off');
  await execNotices(db, sqlFile('photo_describe_stop_after_checks.sql'));
  assert.equal((await mode()).auto_continue, false);
  await execNotices(db, sqlFile('photo_describe_go_full.sql'));
  assert.equal((await mode()).mode, 'run');
  await execNotices(db, sqlFile('photo_describe_status.sql'));   // read only: must not error
});

test('negative control: with the digit rule cut out of the SQL, the digit refusal test notices', async () => {
  const db = await makeDb();
  await seed(db, { cc: 3, pp: 0, gemini: 0 });
  // the digit rule removed, and the sentence shape widened to let digits in (it refuses them on its own too)
  const broken = sqlFile('photo_describe_setup.sql')
    .replace("if t ~ '[0-9]' then return 'digits'; end if;", '')
    .split("ai_description !~ '[0-9]'").join('true')
    .split("[a-z ,''-]").join("[a-z0-9 ,''-]");
  assert.notEqual(broken, sqlFile('photo_describe_setup.sql'));
  await execNotices(db, broken.replace(/do \$selftest\$[\s\S]*?\$selftest\$;/, ''));
  await db.query(`update public.photo_ai_state set mode = 'run' where id = 1`);
  const f = await inFlight(db, 1);
  const r = await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0,
    outcomes: [{ source: f.items[0].source, id: f.items[0].id, ok: true, text: 'Roof with 3 vents.', tags: ['roof'] }] });
  say('broken SQL stored the digit answer:', JSON.stringify(r));
  assert.equal(r.written, 1, 'the broken SQL lets the digit through, so the real test is not vacuous');
});
