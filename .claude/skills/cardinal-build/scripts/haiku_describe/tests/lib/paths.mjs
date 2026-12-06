// paths.mjs - where things are, from the test package's own folder. The package works in two places:
//   in the repo:  <repo>/.claude/skills/cardinal-build/scripts/haiku_describe/  (the repo is a folder above)
//   in a build folder with the repo checked out beside it as 'wt'               (the PC's scratch layout)
// HAIKU_REPO=<path to the repo> overrides both.
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BUILD_DIR = path.resolve(HERE, '..', '..');          // the test package
const isRepo = d => fs.existsSync(path.join(d, 'api', '_describe.js')) && fs.existsSync(path.join(d, 'vercel.json'));

function findRepo() {
  if (process.env.HAIKU_REPO) return path.resolve(process.env.HAIKU_REPO);
  for (let d = path.dirname(BUILD_DIR); d !== path.dirname(d); d = path.dirname(d)) if (isRepo(d)) return d;
  const beside = path.resolve(BUILD_DIR, '..', 'wt');
  if (isRepo(beside)) return beside;
  throw new Error('cannot find the repo (api/_describe.js); set HAIKU_REPO');
}

export const WT_DIR = findRepo();
export const WT = pathToFileURL(WT_DIR).href;            // for import(WT + '/api/...')
export const FIXTURES = path.join(BUILD_DIR, 'tests', 'fixtures');
export const SQL_DIR = path.join(BUILD_DIR, 'sql');
export const REPO_SQL = path.join(WT_DIR, 'photo_describe.sql');

// api/_describe.js imports @anthropic-ai/sdk. The repo keeps no node_modules (Vercel installs api/package.json at
// deploy), so here that one name resolves from this package's node_modules (its package.json devDependencies,
// the same version range as api/package.json). Everything else resolves as usual.
if (!globalThis.__haikuSdkResolve) {
  globalThis.__haikuSdkResolve = true;
  register('./sdk_resolve.mjs', import.meta.url);
}
