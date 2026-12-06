// sql.test.mjs - the setup SQL and the one write path (photo_ai_batch_collect) on a stand-in Postgres.
// Round 7 (closed choices): the tests of the free-text rules (photo_ai_text_rule, the job-detail rule, the word
// CHECKs) were retired with those rules; the CHECKs now hold every stored description to the sentence built from its
// choices, and these tests (and the setup's own checks, generated from api/_describe_choices.js) show that.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb, seed, sqlFile, execNotices, fingerprints, rpcAs } from './lib/db.mjs';
import { GOOD } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';

const C = await import(WT + '/api/_describe_choices.js');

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
  const left = (await db.query(`select count(*)::int n from pg_class where relname like 'photo_ai%'`)).rows[0].n;
  assert.equal(left, 0);
  const fns = (await db.query(`select count(*)::int n from pg_proc where proname like 'photo_ai%'`)).rows[0].n;
  assert.equal(fns, 0);
  const cols = (await db.query(`select count(*)::int n from information_schema.columns where table_name = 'project_photos' and column_name like 'ai_%'`)).rows[0].n;
  assert.equal(cols, 0);
  assert.equal(await fingerprints(db), before);
});

test('app sessions (anon, authenticated) can call none of the job functions and read none of the job tables', async () => {
  const { db } = await ready();
  for (const role of ['anon', 'authenticated']) {
    for (const fn of ['photo_ai_state', 'photo_ai_claim', 'photo_ai_batch_collect', 'photo_ai_state_set', 'photo_ai_tick',
                      'photo_ai_probe_open', 'photo_ai_probe_log', 'photo_ai_batch_dl_failed']) {
      await assert.rejects(rpcAs(db, role, fn, {}), /permission denied/, role + ' ' + fn);
    }
    // the internal helpers: not callable from the app
    for (const f of ['photo_ai_soft_fail(text, text, text)', 'photo_ai_open_ledger(bigint)', 'project_photos_ai_guard()']) {
      const p = (await db.query(`select has_function_privilege($1, $2, 'execute') x`, [role, 'public.' + f])).rows[0].x;
      assert.equal(p, false, role + ' ' + f);
    }
    // the list helpers and the sentence builder the CHECKs call stay callable (Postgres checks EXECUTE for whoever
    // writes a photo row); they are pure and read no table
    for (const f of ['photo_ai_choices_ok(jsonb)', 'photo_ai_sentence(jsonb)', 'photo_ai_codes(text)']) {
      const p = (await db.query(`select has_function_privilege($1, $2, 'execute') x`, [role, 'public.' + f])).rows[0].x;
      assert.equal(p, true, role + ' ' + f);
    }
    for (const t of ['photo_ai_state', 'photo_ai_batches', 'photo_ai_queue', 'photo_ai_gemini_backup', 'photo_ai_work']) {
      await assert.rejects(db.transaction(async tx => { await tx.exec('set local role ' + role); await tx.query('select * from public.' + t); }),
        /permission denied/, role + ' ' + t);
    }
  }
  // a signed-in session can read the choice list, nobody can change it from the app
  const n = await db.transaction(async tx => { await tx.exec('set local role authenticated'); return (await tx.query('select count(*)::int n from public.photo_ai_vocab')).rows[0].n; });
  assert.equal(n, C.FIELDS.reduce((t, f) => t + C.CODES[f].length, 0));
  await assert.rejects(db.transaction(async tx => { await tx.exec('set local role authenticated'); await tx.query(`insert into public.photo_ai_vocab (field, code, words, pos) values ('view', 'zzz', 'x', 99)`); }), /permission denied|cannot insert into view/);
});

test('the guard trigger: a signed-in session can never set the ai columns on Perch photos (and can still add a photo)', async () => {
  const { db, ids } = await ready();
  await db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    await tx.query(`update public.project_photos set ai_description = 'Forged.', ai_model = 'x', ai_choices = '{}'::jsonb, caption = 'kept' where id = $1`, [ids.pp[0]]);
    await tx.query(`insert into public.project_photos (project_id, data, section, ai_description, ai_model) values ($1, 'd', 'general', 'Forged.', 'x')`, [ids.pp[0]]);
  });
  const r = (await db.query(`select count(*) filter (where ai_description is not null or ai_model is not null or ai_choices is not null)::int forged,
                                    count(*) filter (where caption = 'kept')::int kept, count(*)::int n from public.project_photos`)).rows[0];
  assert.deepEqual(r, { forged: 0, kept: 1, n: ids.pp.length + 1 });
});

test('the CHECKs: a description by the job is exactly the sentence built from its choices; any text has no digits and never Insurance / Retail', async () => {
  const { db, ids } = await ready();
  const good = C.normalizeChoices(GOOD).choices;
  const text = C.buildSentence(good);
  const j = JSON.stringify;
  const bad = [
    // any writer, any text
    [`ai_description = 'Roof with 3 vents.'`, []], [`ai_description = 'An INSURANCE photo.'`, []],
    [`ai_description = 'retail roof here.'`, []], [`ai_description = '` + 'x'.repeat(601) + `'`, []],
    // the job's columns: choices only with a model; a model only with choices that are one stored answer and the
    // sentence built from them
    [`ai_choices = $2::jsonb`, [j(good)]],
    [`ai_model = 'claude-haiku-5-5', ai_description = $2`, [text]],
    [`ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb`, ['A grey roof.', j(good)]],
    [`ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb`, [text + ' ', j(good)]],
    [`ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb`, [text, j(Object.assign({}, good, { view: 'aerial' }))]],
    [`ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb`, [text, j(Object.assign({}, good, { note: 'hello' }))]],
    [`ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb`, [text, j(Object.assign({}, good, { parts: ['porch_roof', 'shingles'] }))]],
    [`ai_model = 'claude-haiku-5-5', ai_description = null, ai_choices = $2::jsonb`, [j(good)]]
  ];
  for (const [set, extra] of bad) {
    await assert.rejects(db.query(`update public.companycam_photos set ${set} where id = $1`, [ids.cc[5], ...extra]), /check constraint/, 'cc ' + set);
    await assert.rejects(db.query(`update public.project_photos set ${set} where id = $1`, [ids.pp[0], ...extra]), /check constraint/, 'pp ' + set);
  }
  // the one thing the job may store
  await db.query(`update public.companycam_photos set ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb where id = $1`,
                 [ids.cc[5], text, j(good)]);
  await db.query(`update public.project_photos set ai_model = 'claude-haiku-5-5', ai_description = $2, ai_choices = $3::jsonb where id = $1`,
                 [ids.pp[0], text, j(good)]);
  // the database builds the very sentence the route builds
  assert.equal((await db.query(`select public.photo_ai_sentence($1::jsonb) s`, [j(good)])).rows[0].s, text);
});

// look-alike letters, other numerals, invisible characters and split words (built from char codes)
const CH = String.fromCharCode;
const BYPASS = [
  ['superscript two', 'A wall with ' + CH(0xB2) + ' vents.'],
  ['circled one', 'A wall with ' + CH(0x2460) + ' vent.'],
  ['Roman twelve', 'Shingles in row ' + CH(0x216B) + ' near a vent.'],
  ['one half', 'A gap of ' + CH(0xBD) + ' inch at the ridge.'],
  ['full-width three', 'A grey roof with ' + CH(0xFF13) + ' vents.'],
  ['Cyrillic i', 'An ' + CH(0x456) + 'nsurance photo of a roof.'],
  ['full-width I', 'An ' + CH(0xFF29) + 'nsurance photo of a roof.'],
  ['Cyrillic e in retail', 'A r' + CH(0x435) + 'tail sign on a wall.'],
  ['zero-width space', 'An in' + CH(0x200B) + 'surance photo of a roof.'],
  ['soft hyphen', 'A re' + CH(0xAD) + 'tail sign on a wall.'],
  ['hyphen', 'An insur-ance photo of a roof.'],
  ['space', 'A re tail store with a flat roof.']
];

test('the CHECKs refuse look-alike letters, other numerals, invisible characters and split words from any writer; July captions stay', async () => {
  const { db, ids } = await ready();
  for (const [name, text] of BYPASS) {
    await assert.rejects(db.query(`update public.companycam_photos set ai_description = $2 where id = $1`, [ids.cc[5], text]),
      /check constraint/, 'cc ' + name);
    await assert.rejects(db.query(`update public.project_photos set ai_description = $2 where id = $1`, [ids.pp[0], text]),
      /check constraint/, 'pp ' + name);
  }
  // a July Gemini caption (ai_model null) need not be one of the built sentences: it keeps only the rules for any text
  await db.query(`update public.companycam_photos set ai_description = 'Roof photo: grey shingles (close up)' where id = $1`, [ids.cc[6]]);
});

test('open ledger rows hold their photos: a photo whose batch is still open is never claimed again, however old its lease (the job off for days)', async () => {
  const { db } = await ready({ cc: 4, pp: 0, gemini: 0 });
  const f = await inFlight(db, 2);
  // the job was off for two days: every lease ran out, the batch is still 'collecting' / 'submitted' at Anthropic
  await db.query(`update public.photo_ai_queue set lease_until = now() - interval '2 days'`);
  await db.query(`update public.photo_ai_batches set lease_until = now() - interval '2 days', status = 'submitted' where id = $1`, [f.ledger]);
  const held = f.items.map(i => i.id);
  const inWork = (await db.query(`select count(*)::int n from public.photo_ai_work where photo_id = any($1)`, [held])).rows[0].n;
  assert.equal(inWork, 0);
  const c = await svc(db, 'photo_ai_claim', { n: 10 });
  assert.deepEqual(c.items.map(i => i.id).filter(id => held.includes(id)), [], 'never handed out while its batch is open');
  // a pending row (the POST reply was lost) holds them too; a row given up as lost holds them for its 26-hour watch
  // and (round 21) after it, until a resume sets released_at
  await db.query(`update public.photo_ai_batches set status = 'pending', batch_id = null where id = $1`, [f.ledger]);
  assert.equal((await svc(db, 'photo_ai_claim', { n: 10, peek: true })).items.filter(i => held.includes(i.id)).length, 0);
  await svc(db, 'photo_ai_batch_abort', { ledger_id: f.ledger, note: 'lost: no batch found' });
  const q = (await db.query(`select status, ledger_id, attempts from public.photo_ai_queue where photo_id = any($1)`, [held])).rows;
  assert.deepEqual(q.map(x => [x.status, Number(x.ledger_id), x.attempts]), Array(2).fill(['waiting', f.ledger, 0]));
  assert.equal((await svc(db, 'photo_ai_claim', { n: 10, peek: true })).items.filter(i => held.includes(i.id)).length, 0);
  await db.query(`update public.photo_ai_batches set created_at = now() - interval '27 hours' where id = $1`, [f.ledger]);
  assert.equal((await svc(db, 'photo_ai_claim', { n: 10, peek: true })).items.filter(i => held.includes(i.id)).length, 0);
  const h = (await db.query(`select public.photo_ai_held() h`)).rows[0].h;
  assert.deepEqual([h.batches, h.photos, h.ledger_ids.map(Number)].map(String), ['1', '2', String(f.ledger)]);
  const mode = (await db.query(`select mode from public.photo_ai_state where id = 1`)).rows[0].mode;
  assert.equal((await svc(db, 'photo_ai_state_set', { expect_mode: mode, clear_hold: true })).ok, true);
  assert.equal((await svc(db, 'photo_ai_claim', { n: 10, peek: true })).items.filter(i => held.includes(i.id)).length, 2);
  // a batch that failed for good (not lost: refused at the POST) frees its photos at once
  const g = await inFlight(db, 1);
  await db.query(`update public.photo_ai_batches set status = 'pending', batch_id = null where id = $1`, [g.ledger]);
  await svc(db, 'photo_ai_batch_abort', { ledger_id: g.ledger, note: 'refused: HTTP 400' });
  assert.equal((await db.query(`select ledger_id from public.photo_ai_queue where photo_id = $1`, [g.items[0].id])).rows[0].ledger_id, null);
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

test('state_set only from the expected mode, and "advance" reads auto_continue at that moment; probe_open checks mode and money and books the call', async () => {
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

  const probe = p => svc(db, 'photo_ai_probe_open', Object.assign({ model: 'claude-haiku-5-5', reserved_usd: 0.001 }, p));
  const held = async () => Number((await svc(db, 'photo_ai_state', {})).reserved_usd);
  const p1 = await probe({ expect_mode: 'run', need_usd: 0.002 });
  assert.equal(p1.ok, true);
  assert.ok(p1.ledger_id > 0);
  assert.equal(await held(), 0.001, 'the booked call is held toward the cap until it is settled');
  assert.equal((await probe({ expect_mode: 'pilot', need_usd: 0.001 })).error, 'mode');
  assert.equal((await probe({ expect_mode: 'run', need_usd: 1000 })).error, 'cap');
  assert.equal((await probe({ expect_mode: 'run', model: 'not-a-model' })).error, 'bad model');
  assert.equal((await probe({ expect_mode: 'run', reserved_usd: 0 })).error, 'bad reserve');
  // settled: answered at its measured cost; refused outright at nothing; no clear answer at its worst case
  const p2 = await probe({ expect_mode: 'run' }), p3 = await probe({ expect_mode: 'run' });
  await svc(db, 'photo_ai_probe_log', { ledger_id: p1.ledger_id, outcome: 'answered', ok: true, cost_usd: 0.0002, model: 'claude-haiku-5-5' });
  await svc(db, 'photo_ai_probe_log', { ledger_id: p2.ledger_id, outcome: 'refused', ok: false });
  await svc(db, 'photo_ai_probe_log', { ledger_id: p3.ledger_id, outcome: 'no clear answer', ok: false });
  const rows = (await db.query(`select id, status, cost_usd::float8 c from public.photo_ai_batches where kind = 'probe' order by id`)).rows;
  assert.deepEqual(rows.map(r => [r.status, r.c]), [['collected', 0.0002], ['failed', 0], ['failed', 0.001]]);
  assert.equal(await held(), 0);
  assert.equal((await db.query(`select probe_ok from public.photo_ai_state`)).rows[0].probe_ok, true);
  // a pass that died after booking a call: the next pass's lease books its worst case; a late log keeps it
  const p4 = await probe({ expect_mode: 'run' });
  await svc(db, 'photo_ai_tick', { action: 'begin', seconds: 75 });
  assert.deepEqual((await db.query(`select status, cost_usd::float8 c from public.photo_ai_batches where id = $1`, [p4.ledger_id])).rows[0],
                   { status: 'failed', c: 0.001 });
  assert.equal((await svc(db, 'photo_ai_probe_log', { ledger_id: p4.ledger_id, outcome: 'answered', ok: true, cost_usd: 0.0002 })).settled, false);
  assert.equal((await db.query(`select cost_usd::float8 c from public.photo_ai_batches where id = $1`, [p4.ledger_id])).rows[0].c, 0.001);
  assert.equal((await svc(db, 'photo_ai_batch_list', {})).open.length, 0, 'a test call is never listed as a batch');
  await db.query(`update public.photo_ai_state set tick_until = null, tick_token = null`);
  const c = await svc(db, 'photo_ai_claim', { n: 1 });
  const items = c.items.map(x => ({ s: x.source, id: x.id, c: 'k' + x.id, a: 1 }));
  const wrong = await svc(db, 'photo_ai_batch_open', { kind: 'run', model: 'm', expect_mode: 'pilot', reserved_usd: 0.001, items });
  assert.deepEqual([wrong.ok, wrong.error], [false, 'mode']);
  await db.query(`update public.photo_ai_state set mode = 'off'`);
  assert.equal((await probe({ expect_mode: 'off', need_usd: 0 })).error, 'mode');
});

test('the one write path builds the sentence itself, refuses choices outside the lists or a sentence that differs, and writes only the description columns', async () => {
  const { db } = await ready({ cc: 8, pp: 2, gemini: 0 });
  const before = await fingerprints(db);
  const f = await inFlight(db, 6);
  const [a, b, c, d, e, g] = f.items;
  const good = C.normalizeChoices(GOOD).choices;
  const r = await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0.0005, outcomes: [
    { source: a.source, id: a.id, ok: true, text: C.buildSentence(good), choices: good },
    { source: b.source, id: b.id, ok: true, text: 'A sign reads hello.', choices: good },
    { source: c.source, id: c.id, ok: true, text: C.buildSentence(good), choices: Object.assign({}, good, { view: 'street_view' }) },
    { source: d.source, id: d.id, ok: true, text: C.buildSentence(good), choices: null },
    { source: e.source, id: e.id, ok: false, rule: 'refused', retry: false }
    // g: no result line at all
  ] });
  say('collect:', JSON.stringify(r));
  assert.deepEqual([r.written, r.database_refused, r.gave_up, r.no_result], [1, 3, 1, 1]);
  const q = Object.fromEntries((await db.query(`select photo_id, status, attempts, last_rule from public.photo_ai_queue`)).rows.map(x => [x.photo_id, x]));
  assert.equal(q[b.id].last_rule, 'database: sentence differs');
  assert.equal(q[c.id].last_rule, 'database: bad choices');
  assert.equal(q[d.id].last_rule, 'database: bad choices');
  assert.deepEqual([q[e.id].status, q[e.id].attempts], ['gave_up', 1]);
  assert.deepEqual([q[g.id].status, q[g.id].attempts, q[g.id].last_rule], ['failed', 1, 'no result']);
  const src = a.source === 'cc' ? 'companycam_photos' : 'project_photos';
  const row = (await db.query(`select ai_description, ai_choices, ai_model from public.${src} where id::text = $1`, [a.id])).rows[0];
  assert.deepEqual(row, { ai_description: C.buildSentence(good), ai_choices: good, ai_model: 'claude-haiku-5-5' });
  for (const x of [b, c, d]) {
    const t = x.source === 'cc' ? 'companycam_photos' : 'project_photos';
    const w = (await db.query(`select ai_description, ai_model from public.${t} where id::text = $1`, [x.id])).rows[0];
    assert.equal(w.ai_model, null, x.id);
  }
  assert.equal(await fingerprints(db), before, 'a column outside the description columns changed');
  const again = await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 9, outcomes: [] });
  assert.equal(again.already, true);
  // round 12: the request with no result line (g) may have been billed and its usage is unknown: it is booked at its
  // share of the batch's reserved worst case (reserved_usd / n), never $0
  const led = (await db.query(`select cost_usd, reserved_usd, n from public.photo_ai_batches where id = $1`, [f.ledger])).rows[0];
  const share = Math.round(Number(led.reserved_usd) / Number(led.n) * 1e8) / 1e8;
  assert.ok(share > 0);
  assert.equal(Number(r.no_result_usd), share);
  assert.equal(Number(led.cost_usd), Number((0.0005 + share).toFixed(8)));
});

test('a described photo is marked done; clearing its ai_model later queues it again with two fresh tries', async () => {
  const { db } = await ready({ cc: 3, pp: 0, gemini: 0 });
  const f = await inFlight(db, 1);
  const it = f.items[0];
  const good = C.normalizeChoices(GOOD).choices;
  await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0,
    outcomes: [{ source: it.source, id: it.id, ok: true, text: C.buildSentence(good), choices: good }] });
  const q = (await db.query(`select status, attempts from public.photo_ai_queue where photo_id = $1`, [it.id])).rows[0];
  assert.deepEqual(q, { status: 'done', attempts: 0 });
  const notWaiting = (await db.query(`select count(*)::int n from public.photo_ai_work where photo_id = $1`, [it.id])).rows[0].n;
  assert.equal(notWaiting, 0);
  await db.query(`update public.companycam_photos set ai_model = null, ai_choices = null where id = $1`, [it.id]);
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
  const good = C.normalizeChoices(GOOD).choices;
  await svc(db, 'photo_ai_batch_collect', { ledger_id: f.ledger, model: 'claude-haiku-5-5', cost_usd: 0.001,
    outcomes: f.items.map(i => ({ source: i.source, id: i.id, ok: true, text: C.buildSentence(good), choices: good })) });
  assert.equal((await db.query(`select count(*)::int n from public.companycam_photos where ai_model is not null`)).rows[0].n, 6);

  // the batch is still at Anthropic (collected, not deleted there yet): undo_descriptions refuses and names it (round 9:
  // the same guard as undo_remove), changes nothing, and goes through once it is deleted (the paused job's next pass)
  await assert.rejects(execNotices(db, sqlFile('photo_describe_undo_descriptions.sql')),
    e => /batches still at Anthropic, not deleted there yet: msgbatch_test[0-9]+ \(ledger [0-9]+, collected\)/.test(e.message));
  await db.exec('rollback');   // the file's own transaction stopped at the refusal
  assert.equal((await db.query(`select count(*)::int n from public.companycam_photos where ai_model is not null`)).rows[0].n, 6, 'the refusal changed nothing');
  assert.equal((await db.query(`select mode from public.photo_ai_state`)).rows[0].mode, 'run');
  await svc(db, 'photo_ai_batch_deleted', { ledger_id: f.ledger });

  const dry = await execNotices(db, sqlFile('photo_describe_undo_descriptions.dryrun.sql'));
  assert.ok(dry.includes('undo_descriptions checks passed'));
  assert.equal((await db.query(`select count(*)::int n from public.companycam_photos where ai_model is not null`)).rows[0].n, 6, 'dry run changed nothing');

  const n1 = await execNotices(db, sqlFile('photo_describe_undo_descriptions.sql'));
  say('undo level 1:', n1.join(' | '));
  const gemAfter = (await db.query(`select id, ai_description, ai_captioned_at from public.companycam_photos where ai_description is not null order by id`)).rows;
  assert.deepEqual(gemAfter, gemBefore, 'the July captions are back exactly');
  assert.equal((await db.query(`select count(*)::int n from public.project_photos where ai_description is not null`)).rows[0].n, 0);
  // left paused, never off and never sending: resume starts again with a dry run
  assert.deepEqual((await db.query(`select mode, resume_mode, probe_ok from public.photo_ai_state`)).rows[0],
                   { mode: 'paused', resume_mode: 'dry_run', probe_ok: false });

  // a job resumed into run after the undo, with a batch in flight: undo_remove refuses for the mode, then for the batch,
  // so the batch's id is never lost; once it is collected and deleted it goes through
  await db.query(`update public.photo_ai_state set mode = 'run'`);
  const g = await inFlight(db, 2);
  await assert.rejects(execNotices(db, sqlFile('photo_describe_undo_remove.sql')), e => /^the job is in run: run photo_describe_pause\.sql/.test(e.message));
  await db.exec('rollback');
  await db.query(`update public.photo_ai_state set mode = 'paused'`);
  await assert.rejects(execNotices(db, sqlFile('photo_describe_undo_remove.sql')),
    e => /batches still at Anthropic, not deleted there yet: msgbatch_test[0-9]+ \(ledger [0-9]+, collecting\)/.test(e.message));
  await db.exec('rollback');
  assert.equal((await db.query(`select count(*)::int n from public.photo_ai_batches`)).rows[0].n > 0, true, 'nothing was removed');
  await svc(db, 'photo_ai_batch_collect', { ledger_id: g.ledger, model: 'claude-haiku-5-5', cost_usd: 0, outcomes: [] });
  await svc(db, 'photo_ai_batch_deleted', { ledger_id: g.ledger });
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

test('the operation files: pause, resume, go_full, stop_after_checks, off, retry_no_source - dry runs change nothing', async () => {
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
  await db.query(`insert into public.photo_ai_queue (source, photo_id, status, attempts, last_rule) select 'cc', id, 'gave_up', 1, 'no source' from public.companycam_photos limit 1`);
  await execNotices(db, sqlFile('photo_describe_retry_no_source.dryrun.sql'));
  assert.equal((await db.query(`select count(*)::int n from public.photo_ai_queue where last_rule = 'no source'`)).rows[0].n, 1);
  const rn = await execNotices(db, sqlFile('photo_describe_retry_no_source.sql'));
  assert.ok(rn.includes('retry_no_source checks passed'));
  assert.equal((await db.query(`select count(*)::int n from public.photo_ai_queue where last_rule = 'no source'`)).rows[0].n, 0);
  await execNotices(db, sqlFile('photo_describe_status.sql'));   // read only: must not error
});

test('negative control: with the sentence rule cut out of the CHECK, the forged-sentence test notices', async () => {
  const db = await makeDb();
  const ids = await seed(db, { cc: 3, pp: 0, gemini: 0 });
  const real = sqlFile('photo_describe_setup.sql');
  const cut = 'and ai_description is not distinct from public.photo_ai_sentence(ai_choices)';
  assert.equal(real.split(cut).length - 1, 1, 'the one rule text both CHECKs are made from (round 11) carries the sentence rule');
  const broken = real.split(cut).join('').replace(/do \$chk\$[\s\S]*?\$chk\$;/, '').replace(/do \$selftest\$[\s\S]*?\$selftest\$;/, '');
  await execNotices(db, broken);
  const good = C.normalizeChoices(GOOD).choices;
  await db.query(`update public.companycam_photos set ai_model = 'claude-haiku-5-5', ai_description = 'A note the model wrote.', ai_choices = $2::jsonb where id = $1`,
                 [ids.cc[0], JSON.stringify(good)]);
  say('broken SQL stored a sentence that was not built from the choices');
  // and the real CHECK refuses the same write
  const db2 = await makeDb();
  const ids2 = await seed(db2, { cc: 3, pp: 0, gemini: 0 });
  await execNotices(db2, real);
  await assert.rejects(db2.query(`update public.companycam_photos set ai_model = 'claude-haiku-5-5', ai_description = 'A note the model wrote.', ai_choices = $2::jsonb where id = $1`,
                                 [ids2.cc[0], JSON.stringify(good)]), /check constraint/);
});
