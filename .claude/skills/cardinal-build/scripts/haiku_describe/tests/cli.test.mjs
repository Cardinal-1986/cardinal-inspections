// cli.test.mjs - the local dry-run runner (cli/describe.mjs). It is the only thing left that runs off the cron, and it
// can send nothing: local files in, counts out.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { KEYS } from './lib/fakes.mjs';
import { BUILD_DIR, FIXTURES, WT } from './lib/paths.mjs';
import { globalFetchCalls } from './lib/harness.mjs';

const { main, parseArgs } = await import(pathToFileURL(path.join(BUILD_DIR, 'cli', 'describe.mjs')).href);
const say = (...a) => console.log('   ', ...a);

function photoList(n, extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-'));
  const list = [];
  for (let i = 0; i < n; i++) {
    const name = i === n - 1 ? 'big.jpg' : 'gps.jpg';
    fs.copyFileSync(path.join(FIXTURES, name), path.join(dir, i + '-' + name));
    list.push({ source: i % 2 ? 'pp' : 'cc', id: 'fake' + i, file: i + '-' + name });
  }
  for (const e of extra || []) list.push(e);
  fs.writeFileSync(path.join(dir, 'photos.json'), JSON.stringify(list));
  return path.join(dir, 'photos.json');
}

test('--dry-run --photos: local files only, sends nothing, reads no keys, prints counts and the cost estimate', async () => {
  const file = photoList(5, [{ source: 'cc', id: 'gone', file: 'no-such-file.jpg' }]);
  const lines = [];
  // keys in the process environment must not matter: the runner hands the engine an empty one
  const saved = { a: process.env.ANTHROPIC_API_KEY, s: process.env.SUPABASE_SERVICE_ROLE_KEY };
  process.env.ANTHROPIC_API_KEY = KEYS.anthropic; process.env.SUPABASE_SERVICE_ROLE_KEY = KEYS.service;
  const before = globalFetchCalls.length;
  let r;
  try { r = await main(['--dry-run', '--photos', file, '--waiting', '66940'], { log: s => lines.push(s) }); }
  finally {
    if (saved.a === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = saved.a;
    if (saved.s === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = saved.s;
  }
  say(lines.join('\n    '));
  assert.equal(r.code, 0);
  assert.equal(globalFetchCalls.length, before, 'the dry run fetched something');
  assert.equal(r.report.read_ok, 5);
  assert.equal(r.report.files_unreadable, 1);
  assert.equal(r.report.sent_to_anthropic, 0);
  assert.equal(r.report.metadata_leaks, 0);
  assert.ok(r.report.projected_typical_usd > 5 && r.report.projected_typical_usd < 30, 'estimate for 66,940 photos: $' + r.report.projected_typical_usd);
  const t = lines.join('\n');
  for (const s of [KEYS.service, KEYS.anthropic, 'http', 'projects/', os.tmpdir()]) assert.ok(!t.includes(s), 'runner printed ' + s);
});

test('the money-spending commands are gone: --pilot, --full, --resume, --status, --cap-usd each refuse', async () => {
  for (const argv of [['--pilot', '6'], ['--full'], ['--resume'], ['--status'], ['--dry-run', '--cap-usd', '5'], ['--max-ticks', '3']]) {
    const lines = [];
    const r = await main(argv, { log: s => lines.push(s) });
    assert.equal(r.code, 2, argv.join(' '));
    assert.match(lines.join(' '), /removed: .* only the deployed cron sends/);
  }
  assert.throws(() => parseArgs(['--dry-run']), /needs --photos/);
  assert.throws(() => parseArgs([]), /only command is --dry-run/);
});

test('the runner\'s fetch refuses the network even if the engine tried', async () => {
  const { noNetwork } = await import(pathToFileURL(path.join(BUILD_DIR, 'cli', 'describe.mjs')).href);
  await assert.rejects(noNetwork('https://api.anthropic.com/v1/messages/batches'), /network refused/);
  await assert.rejects(noNetwork('https://static.companycam.com/x.jpg'), /network refused/);
  // and the engine refuses a pass off the cron, whatever keys it is given
  const E = await import(WT + '/api/_describe.js');
  const out = await E.tick({ fetch: noNetwork, env: { SUPABASE_SERVICE_ROLE_KEY: KEYS.service, ANTHROPIC_API_KEY: KEYS.anthropic } });
  assert.match(out.error, /^refused: a pass runs only as the deployed Vercel production cron/);
  const preview = await E.tick({ fetch: noNetwork, env: { VERCEL_ENV: 'preview', SUPABASE_SERVICE_ROLE_KEY: KEYS.service, ANTHROPIC_API_KEY: KEYS.anthropic } });
  assert.match(preview.error, /^refused/);
});
