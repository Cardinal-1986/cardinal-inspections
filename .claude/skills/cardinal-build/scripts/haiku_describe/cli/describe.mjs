#!/usr/bin/env node
// describe.mjs - a LOCAL dry run of the Haiku photo describer, and nothing else.
//
//   node cli/describe.mjs --dry-run --photos photos.json [--waiting 66940]
//        photos.json: [{ "source": "cc" | "pp", "id": "<any id>", "file": "<a .jpg or .png on this machine>" }]
//        Builds every request exactly as the job would (the same engine, api/_describe.js: metadata stripped, the
//        same prompt and answer format) and SENDS NOTHING: it reads no keys (the engine is given an empty
//        environment), and its fetch refuses every network address. Prints counts and the token / cost estimate
//        for --waiting photos.
//
// Everything that could spend money - a pilot, the full run, a resume - runs ONLY as the deployed Vercel
// production cron (api/photo-describe.js; the engine refuses a pass anywhere else, VERCEL_ENV must be
// production). It is started, paused and resumed with the SQL files (sql/photo_describe_*.sql) or the admin POST,
// each on Theo's word. The old --pilot / --full / --resume / --status / --cap-usd options are gone on purpose.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REMOVED = ['--pilot', '--full', '--resume', '--status', '--cap-usd', '--wait-s', '--max-ticks'];

export function parseArgs(argv) {
  const a = { cmd: null, photos: null, waiting: null, engine: null };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = () => argv[++i];
    if (REMOVED.includes(k)) throw new Error('removed: ' + k + ' - only the deployed cron sends to Anthropic; use the SQL files or the admin POST');
    if (k === '--dry-run') a.cmd = 'dry-run';
    else if (k === '--photos') a.photos = next();
    else if (k === '--waiting') a.waiting = Number(next());
    else if (k === '--engine') a.engine = next();
    else throw new Error('unknown option ' + k);
  }
  if (a.cmd !== 'dry-run') throw new Error('the only command is --dry-run --photos <list of local files>');
  if (!a.photos) throw new Error('--dry-run needs --photos <a JSON list of {source, id, file}>');
  if (a.waiting != null && !(a.waiting >= 0 && a.waiting <= 1e7)) throw new Error('--waiting must be 0 to 10,000,000');
  return a;
}

// a fetch that refuses everything: the dry run reads local files only
export async function noNetwork(url) {
  throw new Error('network refused by the dry run (' + new URL(String(url)).protocol + ')');
}

// the engine: --engine, or the repo's api/_describe.js (found by tests/lib/paths.mjs, which also lets it load
// @anthropic-ai/sdk from this package's node_modules, as the repo keeps none)
async function loadEngine(a) {
  const P = await import(pathToFileURL(path.join(HERE, '..', 'tests', 'lib', 'paths.mjs')).href);
  const file = a.engine ? path.resolve(a.engine) : path.join(P.WT_DIR, 'api', '_describe.js');
  return import(pathToFileURL(file).href);
}

// deps: { log, engine } - tests pass their own log; there is no fetch or env to pass
export async function main(argv, deps = {}) {
  const log = deps.log || (s => console.log(s));
  let a;
  try { a = parseArgs(argv); } catch (e) { log('error: ' + e.message); return { code: 2 }; }
  const E = deps.engine || await loadEngine(a);
  const ctx = E.setupCtx({ fetch: noNetwork, env: {} });
  let list;
  try { list = JSON.parse(fs.readFileSync(a.photos, 'utf8')); } catch (e) { log('error: --photos could not be read as JSON'); return { code: 2 }; }
  if (!Array.isArray(list)) { log('error: --photos must hold a JSON list'); return { code: 2 }; }
  const base = path.dirname(path.resolve(a.photos));
  const items = [];
  let unreadable = 0;
  for (const p of list) {
    if (!p || !['cc', 'pp'].includes(p.source) || !/^[A-Za-z0-9_-]{1,40}$/.test(String(p.id || '')) || typeof p.file !== 'string') {
      log('error: each entry needs source cc|pp, an id of letters, digits, - or _, and a file');
      return { code: 2 };
    }
    let buf;
    try { buf = fs.readFileSync(path.resolve(base, p.file)); } catch (e) { unreadable++; continue; }
    const type = E.sniff(buf) === 'image/png' ? 'png' : 'jpeg';
    items.push({ source: p.source, id: String(p.id), attempts: 0, kind: 'inline', src: 'data:image/' + type + ';base64,' + buf.toString('base64') });
  }
  const state = { model: 'claude-haiku-5-5', thinking: 'disabled', use_pattern: true };
  const report = await E.dryRun(ctx, state, items, ctx.now() + 10 * 60 * 1000);
  const waiting = a.waiting == null ? 66940 : a.waiting;
  report.files_unreadable = unreadable;
  report.waiting = waiting;
  report.projected_typical_usd = Number((waiting * report.per_photo_typical_usd).toFixed(2));
  report.projected_worst_usd = Number((waiting * report.per_photo_worst_usd).toFixed(2));
  log('DRY RUN - local files only; nothing was sent anywhere.');
  log(JSON.stringify(report));
  return { code: report.metadata_leaks ? 1 : 0, report };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main(process.argv.slice(2)).then(r => { process.exitCode = r.code; }, e => {
    console.error('error: ' + String((e && e.message) || e).slice(0, 200));
    process.exitCode = 1;
  });
}
