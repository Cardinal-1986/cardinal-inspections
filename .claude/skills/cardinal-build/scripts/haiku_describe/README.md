# haiku_describe - the gate for api/photo-describe.js

Claude Haiku writes one plain sentence and fixed tags for every job photo (haiku describe, 5 Dec 2026). The job
itself lives in the repo's `api/` folder (`photo-describe.js`, `_describe.js`, `_describe_prompt.js`,
`_describe_tags.js`, `_describe_words.js`) and `photo_describe.sql`. This folder holds what checks it and how it is run:

| Path | What |
|---|---|
| `RUNBOOK.md` | Every step from the dry run to the full run, pause / resume / undo, and what each pause reason means. |
| `tests/` | The gate. Fake data only: made-up jobs, synthetic images (`tests/fixtures/make_fixtures.py`). |
| `sql/src/*.body.sql`, `sql/gen.mjs` | The SQL sources and the generator. |
| `sql/*.sql` | The generated, ready-to-run SQL files (each with a `.dryrun.sql` that ends ROLLBACK). |
| `prompt.txt`, `tags.json` | Generated: exactly what goes with every photo, and the tag list. |
| `cli/describe.mjs` | A local dry run on local image files. It sends nothing and reads no keys. |

## Run the tests

```
cd .claude/skills/cardinal-build/scripts/haiku_describe
npm install
npm test
```

The tests find the repo by walking up from this folder. Run from a copy outside the repo, set `HAIKU_REPO` to the
repo's folder first. Node 22. `npm install` fetches the two dev dependencies only (`@electric-sql/pglite`, `@anthropic-ai/sdk` in the
same range as `api/package.json`); `node_modules` is not committed. The tests strip images with Python (`python` with
Pillow) for the pixel-for-pixel check.

What the tests run against:
- a stand-in Postgres (PGlite) carrying the real setup SQL from `sql/`;
- the real `@anthropic-ai/sdk` at `https://api.anthropic.com`, which the job's own fetch answers in process with a
  fake Anthropic API (`tests/lib/fakes.mjs`), with a fake CompanyCam CDN and fake Supabase storage. In production the
  job ignores `ANTHROPIC_BASE_URL`; the tests set it to a decoy host, and reaching that host is recorded as a failure;
- the global `fetch` switched off (`tests/lib/harness.mjs`), so nothing can leave the machine. A request to any
  other `anthropic.com` host is recorded as a failure.

The repo keeps no `node_modules`, so `api/_describe.js`'s `import '@anthropic-ai/sdk'` is resolved from this
folder's `node_modules` by a small resolve hook (`tests/lib/sdk_resolve.mjs`, registered by `tests/lib/paths.mjs`).
A script outside this folder that imports `api/_describe.js` can use it too:
`node --import ./tests/lib/register.mjs <script>`.

## After a change

- To the tags, the prompt, the word lists (`api/_describe.js`, `api/_describe_words.js`) or `sql/src/`: `npm run gen`
  (regenerates `sql/*.sql`, the repo's `photo_describe.sql`, `prompt.txt` and `tags.json`), then `npm test`.
  `tests/drift.test.mjs` and `tests/round4.test.mjs` (F6) fail while they are out of date.
- The repo's `MIGRATIONS.md` lists `photo_describe.sql`: `python -X utf8 -I .claude/skills/cardinal-build/scripts/migration_manifest.py --check`.

## The local dry run

```
node cli/describe.mjs --dry-run --photos photos.json [--waiting 66940]
```

`photos.json` lists local files: `[{"source": "cc", "id": "x1", "file": "x1.jpg"}]`. It builds every request exactly as
the job would and prints counts and the cost estimate. Nothing that can spend money runs outside the deployed Vercel
cron: the engine refuses a pass unless `VERCEL_ENV` is `production`.
