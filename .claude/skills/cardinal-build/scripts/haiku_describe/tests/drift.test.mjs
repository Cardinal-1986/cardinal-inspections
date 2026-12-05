// drift.test.mjs - the generated files still match their sources (run node sql/gen.mjs after any change).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WT, WT_DIR, SQL_DIR, BUILD_DIR } from './lib/paths.mjs';

const T = await import(WT + '/api/_describe_tags.js');
const setup = fs.readFileSync(path.join(SQL_DIR, 'photo_describe_setup.sql'), 'utf8');

test('the tag list in the SQL is exactly the code list (minus the two unknowns)', () => {
  const inSql = [...setup.matchAll(/\('([a-z_]+)', '(view|subject|side|stage|part|material|colour|equipment|people|damage)'\)/g)].map(m => m[1]);
  const want = T.ALL_TAGS.filter(t => t !== 'side_unknown' && t !== 'stage_unknown');
  assert.deepEqual(inSql, want);
  assert.equal(inSql.length, 112);
});

test('the repo copy holds the same setup as the build file, and the dry run differs only in its last line', () => {
  const repo = fs.readFileSync(path.join(WT_DIR, 'photo_describe.sql'), 'utf8');
  const body = s => s.slice(s.indexOf('\nbegin;\n'), s.indexOf('\ncommit;\n')).trim();
  assert.equal(body(repo), body(setup));
  assert.ok(body(setup).length > 30000);
  const dry = fs.readFileSync(path.join(SQL_DIR, 'photo_describe_setup.dryrun.sql'), 'utf8');
  assert.equal(dry.slice(dry.indexOf('\nbegin;\n'), dry.lastIndexOf('\nrollback;\n')).trim(), body(setup));
  assert.ok(dry.trimEnd().endsWith('rollback;'));
  for (const f of [repo, setup, dry]) assert.ok(!f.includes('\r'), 'CRLF in a generated file');
});

test('prompt.txt and tags.json are current', async () => {
  const P = await import(WT + '/api/_describe_prompt.js');
  const txt = fs.readFileSync(path.join(BUILD_DIR, 'prompt.txt'), 'utf8');
  assert.ok(txt.includes(P.SYSTEM));
  const tj = JSON.parse(fs.readFileSync(path.join(BUILD_DIR, 'tags.json'), 'utf8'));
  assert.deepEqual(tj.model_tags, T.TAGS);
});
