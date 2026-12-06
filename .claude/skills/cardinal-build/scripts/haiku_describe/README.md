# haiku_describe - the gate for api/photo-describe.js

Claude Haiku sorts every job photo into closed choices, and code builds one plain sentence from them (haiku describe,
5 Dec 2026; closed choices since review round 7). The model writes no text of its own. The job itself lives in the
repo's `api/` folder (`photo-describe.js`, `_describe.js`, `_describe_prompt.js`, `_describe_choices.js`) and
`photo_describe.sql` with its dry run `photo_describe.dryrun.sql`. This folder holds what checks it and how it is run:

| Path | What |
|---|---|
| `RUNBOOK.md` | Every step from the dry run to the full run, pause / resume / undo, and what each pause reason means. |
| `tests/` | The gate. Fake data only: made-up jobs, synthetic images (`tests/fixtures/make_fixtures.py`). |
| `sql/src/*.body.sql`, `sql/gen.mjs` | The SQL sources and the generator. |
| `sql/*.sql` | The generated, ready-to-run SQL files (each with a `.dryrun.sql` that ends ROLLBACK). |
| `prompt.txt`, `choices.json` | Generated: exactly what goes with every photo (the prompt and the answer format), and the lists with the fixed words each code becomes. |
| `cli/describe.mjs` | A local dry run on local image files. It sends nothing and reads no keys. |

**One source for the lists.** `api/_describe_choices.js` holds every list (182 codes in 11 fields since round 11) and the fixed words
for each code, the answer format (an enum-only JSON schema), the sentence builder and the final check. `sql/gen.mjs`
generates from it the database's list functions, the `photo_ai_vocab` table, 270 sentence cases compared inside the
setup (before it takes its lock on the photo tables), and the test cases. The database builds the same sentence step for step (`photo_ai_sentence`) and its CHECK
refuses any row the job wrote whose sentence is not exactly the one built from its choices. The models `ai_model` may
hold (`photo_ai_models`) are generated from `PRICES` in `api/_describe.js`.

## Run the tests

```
cd .claude/skills/cardinal-build/scripts/haiku_describe
npm install
npm test
```

The tests find the repo by walking up from this folder. Run from a copy outside the repo, set `HAIKU_REPO` to the
repo's folder first. Node 22. `npm install` fetches the two dev dependencies only (`@electric-sql/pglite`, and
`@anthropic-ai/sdk` pinned to exactly `0.117.1`, the same pin as the repo's `package.json` and `api/package.json`;
move all three together, and only after `npm test` passes on the new version); `node_modules` is not committed. The tests strip images with Python (`python` with
Pillow) for the pixel-for-pixel check.

What the tests run against:
- a stand-in Postgres (PGlite) carrying the real setup SQL from `sql/`, with stand-ins for `studio_photos` and
  `storage.objects` (the image sources);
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

- To the lists, the words, the sentence builder (`api/_describe_choices.js`), the prompt or `sql/src/`: `npm run gen`
  (regenerates `sql/*.sql`, the repo's `photo_describe.sql` and `photo_describe.dryrun.sql`, `prompt.txt` and
  `choices.json`), then `npm test`. `tests/drift.test.mjs` fails while they are out of date, and checks that the two
  repo files differ only in their final lines (COMMIT and section 11, the VALIDATE transaction, in one; a DRY RUN
  error and ROLLBACK in the other).
- On a database that already holds descriptions, running the new setup again rebuilds every stored sentence from its
  stored choices with the new words BEFORE it takes its lock, re-makes both CHECKs NOT VALID under the lock, and
  validates them after the COMMIT (section 11, a SHARE UPDATE EXCLUSIVE lock only). Run again with the lists unchanged
  it keeps both CHECKs as they are and reads no stored row. A change that removes or renames a code
  (or a model) that stored rows hold stops the setup with nothing changed: take those rows back first (undo level 1)
  or migrate them in a reviewed change.
- A change to the sentence builder must be made in `photo_ai_sentence` (`sql/src/setup.body.sql`) too:
  `tests/choices.test.mjs` compares the two on every code and on thousands of random answers, and the setup itself
  stops if any generated case differs.
- The repo's `MIGRATIONS.md` lists both repo SQL files: `python -X utf8 -I .claude/skills/cardinal-build/scripts/migration_manifest.py --check`.
- After a change to `sql/src/setup.body.sql`, measure the lock again: `node --import ./tests/lib/register.mjs
  tests/lockwin.mjs .` (a live-sized stand-in, fake rows; rounds 9 and 10: under 3 seconds on live, from about 12;
  round 11, the exclusive lock held: first apply 2.0 s, an unchanged re-run 0.7 s, a list change 1.0 s, a word change
  every stored sentence uses 2.5 s; it was about 6 minutes for a re-run before; round 12: 1.6, 0.8, 1.1 and 2.5 s,
  warm, with both tables read in full before the lock and every lock taken at once with NOWAIT, tried for at most
  3 s, or 10 s while an app write waits on a row the run rebuilt, and never queued), and put the figures in the RUNBOOK (step 5), the setup's header and the repo header in
  `sql/gen.mjs` (`tests/drift.test.mjs` checks them). `tests/round12.test.mjs` K1 fails if a statement after section 0
  asks for a lock section 0 did not take. Round 14: PGlite keeps every table in memory, so it hid that on live
  `companycam_photos` (8,412 pages) is larger than a quarter of the 224 MB shared_buffers (7,168 pages) and each full
  read of it under the lock came from outside shared buffers (round 12's 1.6 s was about 3 s on live). The 64MB
  figures below are the expected holds on live, not an upper bound (round 17 misread shared_buffers as 280 MB; round
  18 corrected it). Measure on a real PostgreSQL 17 with
  `shared_buffers = 64MB` as well (`r14/m14.mjs`, `r14/m14cd.mjs` in the build's private copy; round 14: held 0.10 s
  on a first apply and 0.09 s on an unchanged re-run there, about 0.8 and 0.7 s on live, one read of each photo table
  left under the lock). `tests/round14.test.mjs` K1 fails if a CompanyCam row is read under the lock before section 10.
- After a change to `sql/src/undo_remove.body.sql`, measure its lock the same way: `node --import
  ./tests/lib/register.mjs tests/lockwin_undo.mjs .` (round 13: every lock at once with NOWAIT, tried for at most 3 s,
  never queued; held about 0.3-0.4 s for the dry run and the real file alike, scaled to live, and 0.07-0.1 s on a real
  PostgreSQL 17 with app sessions working meanwhile), and put the figures in its header and RUNBOOK step 18.
  `tests/round13.test.mjs` L1 fails if a statement after its lock asks for a lock it did not take.
- The ops files (`sql/photo_describe_*.sql`, each with its `.dryrun.sql`) are listed in RUNBOOK section G; round 13
  added `photo_describe_retry_soft_failures.sql`. Round 14: `photo_describe_validate.sql` is sections 11a (the two
  `_ai_todo` indexes, `sql/src/todo_index.body.sql`) and 11 on their own; `photo_describe_abandon_unseen.sql` also
  gives up by hand the deletes another key could not see. The undo files are measured with `r14/m14u.mjs` (private
  copy): `undo_descriptions` keeps the rows it takes back locked for writes about 2.6 s on the stand-in with every
  row described (RUNBOOK step 17). Round 15: Perch rows are written last, so a Perch edit waits about 30 ms there
  (about 0.1 s on live) and Perch needs no warning; a CompanyCam row about 1.7 s (only the mirror and the copy job).
- Round 15: **`npm run gate:pg17`** (`tests/pg17_gate.mjs`, permanent) starts a real PostgreSQL 17 (the
  `embedded-postgres` dev dependency, a temporary folder, port 54391 or `PG17_PORT`, `shared_buffers` 224MB), seeds a
  live-sized fake database (66,576 CompanyCam rows at live row widths, 473 Perch rows in storage, 12 old Perch rows
  holding only a CompanyCam CDN link), applies `photo_describe.sql` and then calls **every RPC the setup grants to
  `service_role`** through the dry run, the pilot, five run passes and the time after the backlog, each in its own
  transaction as `service_role` with `statement_timeout = 8s`. It fails if any call errors, takes over **2 s** there,
  or would take over 8 s on live (scaled by the whole-table hash timed on live, at least x3.8), if a run claim reads
  more than 1,000 CompanyCam rows in full scans, if a collect reads `project_photos` in full (round 17), or if a
  granted RPC is never called (`tests/round15.test.mjs` G1).
  It deletes its folder and stops its server at the end. Round 15's run: 89 calls, the slowest 0.63 s there (a pilot
  collect of 198, about 2.4 s on live); claims 0.13-0.14 s (pilot, about 0.5 s on live); a run claim after the
  backlog reads no CompanyCam row in a full scan. Round 17's run: 89 calls, the slowest 0.64 s (the same collect);
  every collect reads 0 Perch rows in full scans (`collect_pp_seq`; a 150-photo collect read 73,050 before). Run it
  after any change to `sql/src/`; it takes about 3 minutes.
- Round 17: the job's run of failed results downloads keeps its passes (`photo_ai_state.dl_run_at`, epoch seconds of
  the database clock). A test that runs passes back to back must move them back as its clock runs on: the harness's
  `world({ passMinutes })` does it before each pass, and the round 14-16 clock helpers do it with the rest.
- Round 20: **set-aside photos are held until a person resumes.** A batch whose results never come down is set aside
  (round 13) and watched 26 hours. Its photos never go back to the queue on their own: when the watch ends the job
  pauses (`held: N photos from batches that could not be downloaded are held ...`), the ledger row is kept as evidence,
  and a resume (`photo_ai_state_set` clear_hold, `photo_describe_resume.sql`) sets `photo_ai_batches.released_at`, after
  which they go back with no try used (`photo_ai_open_ledger`, `photo_ai_held`, `api/_describe.js` heldPause). This one
  rule replaces the timing rules that let an endless outage send photos twice (round 18's late-adopted shortcut is
  gone; `photo_ai_batch_abandon` is round 17's again). `tests/round20.test.mjs` H1-H4 fail if any photo is sent twice
  without a resume. A test clock that moves time back must move `released_at` too.
- Round 21: **the same rule for rows given up as lost.** A ledger row whose upload got no reply and whose batch was
  never found or read (note `lost: ...`) holds its photos exactly like a set-aside row: while it is watched (26 hours
  from when it was made) and after, until a resume sets `released_at`. `photo_ai_held` is the one list of held rows
  (both kinds), `photo_ai_open_ledger` holds a lost row's photos while `released_at` is null, and the two resumes
  (`photo_ai_state_set` clear_hold, `photo_describe_resume.sql`) release exactly the rows `photo_ai_held` lists. The
  designed 404-gone path (`photo_ai_batch_gone`) is unchanged. `tests/round21.test.mjs` L1-L2 fail if any photo is
  sent twice without a resume.

## The local dry run

```
node cli/describe.mjs --dry-run --photos photos.json [--waiting 66940]
```

`photos.json` lists local files: `[{"source": "cc", "id": "x1", "file": "x1.jpg"}]`. It builds every request exactly as
the job would and prints counts and the cost estimate. Nothing that can spend money runs outside the deployed Vercel
cron: the engine refuses a pass unless `VERCEL_ENV` is `production`.
