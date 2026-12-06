// drift.test.mjs - the generated files still match their sources (run node sql/gen.mjs after any change).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WT, WT_DIR, SQL_DIR, BUILD_DIR } from './lib/paths.mjs';

const C = await import(WT + '/api/_describe_choices.js');
const setup = fs.readFileSync(path.join(SQL_DIR, 'photo_describe_setup.sql'), 'utf8');

test('the choice lists in the SQL are exactly the code lists, with the same words', () => {
  const rows = [...setup.matchAll(/^ {2}\('([a-z]+)', '([a-z_]+)', '([A-Za-z ,-]*)', ([0-9]+)\),?$/gm)].map(m => [m[1], m[2], m[3], Number(m[4])]);
  const want = [];
  for (const f of C.FIELDS) C.CODES[f].forEach((c, i) => want.push([f, c, C.PHRASES[f][i], i + 1]));
  assert.deepEqual(rows, want);
  assert.ok(setup.includes('create or replace view public.photo_ai_vocab as'), 'the list is a view of the generated rows');
  for (const f of C.FIELDS) {
    assert.ok(setup.includes("when '" + f + "' then array[" + C.CODES[f].map(c => "'" + c + "'").join(', ') + ']::text[]'), f + ' codes');
    assert.ok(setup.includes("when '" + f + "' then array[" + C.PHRASES[f].map(c => "'" + c + "'").join(', ') + ']::text[]'), f + ' words');
  }
});

test('the repo copy holds the same setup as the build file; the repo dry run is the same text byte for byte except its final lines', () => {
  const repo = fs.readFileSync(path.join(WT_DIR, 'photo_describe.sql'), 'utf8');
  const repoDry = fs.readFileSync(path.join(WT_DIR, 'photo_describe.dryrun.sql'), 'utf8');
  const body = s => s.slice(s.indexOf('\nbegin;\n'), s.indexOf('\ncommit;\n')).trim();
  assert.equal(body(repo), body(setup));
  assert.ok(body(setup).length > 30000);
  // the package dry run: the same statements, then ROLLBACK
  const dry = fs.readFileSync(path.join(SQL_DIR, 'photo_describe_setup.dryrun.sql'), 'utf8');
  assert.equal(dry.slice(dry.indexOf('\nbegin;\n'), dry.lastIndexOf('\nrollback;\n')).trim(), body(setup));
  assert.ok(dry.trimEnd().endsWith('rollback;'));
  // the repo pair: the real file has three COMMITs (the setup, then section 11a, the _ai_todo indexes, then section 11,
  // the VALIDATE transaction; round 14), the dry run none; put the real file's final lines in place of the dry run's and
  // it is the real file
  const realCommits = repo.split('\n').filter(l => l === 'commit;').length;
  assert.equal(realCommits, 3, 'the real file has three COMMIT lines: the setup, the indexes and the VALIDATE (the undo steps below are comments)');
  assert.equal(repoDry.split('\n').filter(l => l === 'commit;').length, 0, 'the dry run can never commit');
  const DRY_END = 'do $dry$ begin\n' +
    "  raise exception 'photo_describe DRY RUN: every statement above ran and every check passed; this error rolls it all back on purpose, nothing was kept';\n" +
    'end $dry$;\nrollback;\n';
  const validate = fs.readFileSync(path.join(SQL_DIR, 'photo_describe_validate.sql'), 'utf8');
  const tail = '\nbegin;\n' + validate.slice(validate.indexOf('\nbegin;\n') + 8, validate.lastIndexOf('\ncommit;\n')).trim() + '\ncommit;\n';
  const REAL_END = 'commit;\n' + tail;
  assert.ok(tail.includes('validate constraint project_photos_ai_rules') && tail.includes('validate constraint companycam_photos_ai_rules'));
  const tailCode = tail.split('\n').filter(l => !l.trim().startsWith('--')).join('\n');
  assert.ok(!/drop |update |insert |delete /i.test(tailCode), 'sections 11a and 11 only build the two indexes and validate');
  assert.deepEqual([...tailCode.matchAll(/create index[^;]*;/g)].map(m => m[0]),
    ['create index if not exists companycam_photos_ai_todo on public.companycam_photos (captured_at desc nulls last) where ai_model is null;',
     'create index if not exists project_photos_ai_todo on public.project_photos (created_at desc) where ai_model is null;']);
  assert.ok(tail.indexOf('create index') < tail.indexOf('validate constraint'), '11a (the indexes) before 11 (VALIDATE)');
  assert.equal(tail.split('\ncommit;\n').length - 1, 2, '11a and 11 are each their own transaction');
  assert.equal(repoDry.split(DRY_END).length - 1, 1);
  assert.equal(repo.split(REAL_END).length - 1, 1);
  assert.equal(repoDry.replace(DRY_END, REAL_END), repo, 'the two files differ anywhere but their final lines');
  assert.ok(setup.endsWith('\ncommit;\n' + tail), 'the package setup ends with the same VALIDATE transaction');
  // the dry run is the real file up to the line before its first COMMIT
  const cut = repo.indexOf('\ncommit;\n') + 1;
  assert.equal(repoDry.slice(0, cut), repo.slice(0, cut));
  assert.match(repo, /^-- photo_describe\.sql \/ photo_describe\.dryrun\.sql - /);
  // the header names the exact lines where they differ (round 11): check them against the files themselves
  const R = repo.split('\n'), Dl = repoDry.split('\n');
  let from = 0;
  while (R[from] === Dl[from]) from++;
  from += 1;                                                       // the first line that differs, counted from 1
  const realN = REAL_END.split('\n').length - 1, dryN = DRY_END.split('\n').length - 1;
  assert.equal(R.slice(from - 1 + realN).join('\n'), Dl.slice(from - 1 + dryN).join('\n'), 'after those lines the files agree again');
  assert.ok(repo.includes('in lines 1-' + (from - 1) + ' (to the end of the checks'), 'the header names the shared lines');
  assert.ok(repo.includes('photo_describe.dryrun.sql  - lines ' + from + '-' + (from + dryN - 1) + ', ' + dryN + ' lines: '), 'the dry run lines');
  assert.ok(repo.includes('photo_describe.sql         - lines ' + from + '-' + (from + realN - 1) + ', ' + realN + ' lines: '), 'the real lines');
  assert.match(repo.slice(0, 3000), /every lock at once with NOWAIT, never in the queue, tried for at most 3 s/);
  assert.match(repo.slice(0, 3000), /about 0\.8 s on the first apply,\n-- 0\.7 s on a re-run with the lists unchanged/);
  assert.match(repo.slice(0, 3000), /COMMIT, then sections 11a and 11,/);
  for (const f of [repo, repoDry, setup, dry]) assert.ok(!f.includes('\r'), 'CRLF in a generated file');
});

test('the repo dry run runs clean to its DRY RUN error and leaves nothing behind', async () => {
  const { makeDb, seed, execNotices, fingerprints } = await import('./lib/db.mjs');
  const db = await makeDb();
  await seed(db);
  const before = await fingerprints(db);
  const repoDry = fs.readFileSync(path.join(WT_DIR, 'photo_describe.dryrun.sql'), 'utf8');
  let err = null;
  const notices = [];
  try { await db.exec(repoDry, { onNotice: n => notices.push(n.message) }); } catch (e) { err = e; }
  assert.ok(err && /photo_describe DRY RUN: every statement above ran and every check passed/.test(err.message), String(err && err.message));
  await db.exec('rollback');
  assert.ok(notices.includes('photo_describe checks passed'));
  assert.equal((await db.query(`select count(*)::int n from pg_class where relname like 'photo_ai%'`)).rows[0].n, 0);
  assert.equal(await fingerprints(db), before);
  void execNotices;
});

test('prompt.txt and choices.json are current', async () => {
  const P = await import(WT + '/api/_describe_prompt.js');
  const txt = fs.readFileSync(path.join(BUILD_DIR, 'prompt.txt'), 'utf8');
  assert.ok(txt.includes(P.SYSTEM));
  assert.ok(txt.includes(JSON.stringify(C.choiceSchema(), null, 2)));
  const cj = JSON.parse(fs.readFileSync(path.join(BUILD_DIR, 'choices.json'), 'utf8'));
  for (const f of C.ONE_FIELDS) assert.deepEqual(Object.keys(cj.one[f]), C.CODES[f]);
  for (const f of C.MANY_FIELDS) assert.deepEqual(Object.keys(cj.many[f]), C.CODES[f]);
  assert.ok(!fs.existsSync(path.join(BUILD_DIR, 'tags.json')), 'the old tag list is gone');
});
