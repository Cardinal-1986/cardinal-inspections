# Haiku photo descriptions - runbook

Theo, 5 Dec 2026: "Can you just do haiku?" This job has Claude Haiku sort every job photo into a few closed choices,
and code turns those choices into one plain sentence, so Perch's Ask box can find "the front brick wall before
February 10". It covers the CompanyCam mirror (66,488 photos) and Perch's own photos (452). After that, it keeps up
with new photos.

**Since review round 7 the model writes no text at all.** It answers only by picking codes from fixed lists (what the
photo is of, how it was taken, the stage of the work, where on the house, people, weather, and lists of parts,
materials, colours, damage and equipment: 182 codes; round 9 added gable, dormer, chimney cap or crown, chimney
cricket, attic or gable vent, satellite dish, solar panels, electrical mast, drywall or plaster, yellow, curling or
cupped shingles, blistering, mold, a patched or old repair, and the view "measurement shot"; round 11 added an active
leak or drip, a fallen tree or limb, animal or nest damage, missing drip edge, hail dents in soft metal, fence, air
conditioner unit, driveway or patio, and concrete). The answer format
Anthropic enforces has no free string anywhere. The sentence is built from fixed words, for example:

> Close-up of a roof: missing shingles and granule loss near the ridge; shingles and ridge; brown asphalt shingles.

So a name, a number, a street or anything copied off a sign cannot reach the database: there are no words of the
model's own to carry them. What can still be wrong is a choice (a colour, a side, a stage): step 9 checks those.

**Where it lives.** Branch `claude/haiku-describe` in the CRM repo (committed, not pushed):
- `api/photo-describe.js`, the route plus a 5-minute cron.
- `api/_describe.js`, the engine.
- `api/_describe_prompt.js`, the fixed prompt (how to choose; no list item that is not in the format).
- `api/_describe_choices.js`, the lists, the fixed words for each code, the answer format and the sentence builder:
  the one source the SQL and the tests are generated from.
- `photo_describe.sql`, the database part, and `photo_describe.dryrun.sql`, the same text byte for byte except its
  last statement: where the real file says COMMIT, the dry run raises a "DRY RUN" error and rolls back, so it can
  never keep anything.
- `vercel.json`, the cron entry.
- `.claude/skills/cardinal-build/scripts/haiku_describe/`, the test package: the SQL sources and the ready-to-run SQL
  files, the local dry-run runner, the tests (fake data only) and this runbook. Its README has the run command.

A private copy of the build folder (the same files, outside the repo) is on the office PC in
`%USERPROFILE%\Projects\haiku-describe-build\`.

**What it sends.** Only the photo's pixels and the fixed prompt and answer format in `prompt.txt`, through the official
Anthropic SDK (`@anthropic-ai/sdk`, the same package the CRM assistant uses). **The SDK is pinned to exactly
`0.117.1`** (no `^`) in all three `package.json` files: the repo root, `api/` and the test package. A newer SDK comes
only by a reviewed change that moves all three together, after `npm test` passes on it:
- no job name, address, client, date, place or link;
- GPS, camera and other hidden data are stripped from every image first: only the parts that draw the picture are
  kept (an allow-list), and a check of the file's structure refuses anything else. That check never searches the
  compressed image data, where words like "GPS" turn up by chance in about one photo in a hundred;
- no image over 5 MB as base64, and no single batch upload over 64 MB (the rest wait for the next pass, no try used).

**Which copy of each photo.** The job tries, in this order, until one gives a usable picture:
1. our own copy in storage, `cc/<id>.jpg` (1600 px; the CompanyCam copy job is making them now and should be done
   about 11:00 UTC on 6 Dec 2026);
2. the Studio copy, `studio/<id>.jpg`, but only when its long edge is at least 1000 px (24,698 of the 60,503 Studio
   copies; the other 35,730 are 240-558 px thumbnails, too small to judge a roof by);
3. the CompanyCam CDN (about 1024 px), but only until `photo_ai_state.cdn_until`, 5 Jan 2027, when the CompanyCam
   plan ends.

Perch photos use their own storage: the 1600 px display copy, never the full-size original in `orig/`. A photo with no
source left is given up as `no source`. After 5 Jan 2027 that is every CompanyCam photo still waiting that has neither a
`cc/` copy nor a large Studio copy: copying the photos into `cc/` before then (the CompanyCam exit plan) and then running
`photo_describe_retry_no_source.sql` brings them back.

**The 12 old Perch photos that are only a CompanyCam link** (their stored data is a CDN address, no Perch copy;
read-only count, 5 Dec) follow the same rule: their CompanyCam photo's own `cc/` copy first (found by the link: the
same address before the `?`, which matches all 12 on live), the CDN only until `cdn_until`, otherwise `no source`.

**The CDN is borrowed, and it ends.** It never pauses the job. A photo the CDN refuses for good (404, 403, or a web
page instead of an image) has lost that source: with nothing else to try it is `no source` at once, nothing is sent
and nothing is billed, and `photo_describe_retry_no_source.sql` brings it back once its `cc/` copy exists. A CDN that
errors (5xx, a timeout) is a soft failure as before (no try used). If the CDN stops answering before 5 Jan, set
`cdn_until` to now (SQL, Theo's word) so no pass even tries it. The image-host check (step 11) judges only Cardinal
photo storage, and its control photo is always one of our own storage copies, never the CDN.

**What it writes.** The job writes photos only through one database function, `photo_ai_batch_collect`, and that
function writes only these columns:
- `companycam_photos.ai_description`, `ai_choices`, `ai_model` and `ai_captioned_at`;
- `project_photos.ai_description`, `ai_choices`, `ai_model` and `ai_described_at`.

What guards those columns is the database: a CHECK on each photo table, for any writer. A row the job wrote (with
`ai_model` set) must name a model the job prices (`photo_ai_models()`, made from the price list in `api/_describe.js`:
today only `claude-haiku-5-5`), must hold choices that are one valid answer (every field, each code in its list, in
list order, no more than each list allows), and its description must be **exactly** the sentence the database builds
from those choices itself. Any text in the column (the 107 July Gemini captions included) must be printable ASCII, 3-600
characters, with no digit and never Insurance or Retail in its letters. The route holds the Supabase service-role
key, which could write any column of any table: only the route's code keeps it to the `photo_ai_*` functions. A bug
in the route could write elsewhere; it could not store a description that breaks the CHECK.

**What it costs.** About $16-17 for everything, under the **$30 lifetime cap** (the database refuses a cap above $30).
It was about $9 before round 7 and $12-16 before round 9; round 11's nine new codes add about 17 cents in all. Per
photo, at Message Batches' half price ($0.05 per million input tokens, $0.25 per million output tokens for
`claude-haiku-5-5`):
- the closed lists go with every photo as the answer format: about 1,750 text tokens (prompt + format, 182 codes,
  2,842 characters of schema), up from about 1,700 with 173 codes and 1,500 with 158;
- the answer: about 110 tokens of codes;
- the image: a 1600 px copy (`cc/<id>.jpg`, the large Studio copy, Perch's display copy) is about 2,500 tokens; a
  1024 px CDN copy about 1,040; a very large one is capped at about 4,800 (the API shrinks it to 2576 px on its long
  side). **Most photos now go as their 1600 px `cc/` copy**, so that is the usual case.

That is about **$0.00024 a photo** from a 1600 px copy (4,250 input + 110 output tokens), $0.00016 from the CDN and at
most about $0.00035 for the largest image. Over the backlog (about 66,940 photos, nearly all from `cc/` copies) that is
about $16.10, plus a little for the photos sent twice (about $16.90 at a 5% resend rate). The pilot measures the real cost per photo and prices the rest from
it.

**Prompt caching: it will almost certainly not apply.** The fixed prompt (the system text, the same for every photo)
carries a cache mark (`photo_ai_state.cache_ttl`: **'1h' by default** since round 9, because a batch can take longer
than 5 minutes; '5m' or 'off' are the other settings). Haiku 5.5 caches nothing shorter than **512 tokens**, and the
marked part is 1,284 characters, about 430 tokens (the job's own estimate, characters / 3): under the minimum, so
nothing is cached and nothing extra is charged. Anthropic's documentation does not say whether the answer format
(`output_config.format`) counts toward the cached part, so the job does not count on it and prices every photo
without a cache. Were it to apply, a write would cost 2 times the input price ('1h'; 1.25 times for '5m') and a read
0.1 times: the cap check always counts the write. The dry-run report says `prompt_cache_can_apply: unlikely`, and the
pilot report's `prompt_cache` says plainly whether it applied (read and write tokens, hit rate, a note). Either way
there is nothing to do; `cache_ttl = 'off'` (SQL, Theo's word) only drops the mark.

The job checks the cap before every batch (the worst case of each request, cache write included). After the pilot it
also checks the projected total, and it pauses itself if either would pass the cap.

**What happens to an answer.**
- A valid answer: the route builds the sentence, the database checks the choices, builds the sentence itself, and
  stores it only if the two are the same.
- An answer outside the lists or cut off (`malformed`, `cut off`): the format makes this impossible short of a bug;
  the photo is sent once more, the same request.
- A refusal by the model (`refused`): final for that photo, no retry - when it is one of a few. A **refusal wave**
  (more than a fifth of one batch's photos refused, and at least 3) is not about each photo (a prompt, model or image
  change): those photos go back with no try used and the job pauses, pilot or run (see the pause table). A pilot
  paused that way counts as judged, so the resume sends a new pilot. Since round 12 those photos are **marked**
  like the ones below: they come back later, at most one per batch; a marked photo refused again is given up (final
  for it, no new pause), and only fresh refusals (photos not marked) count toward a wave. So the same few photos can
  pause the job at most once. A marked photo sent again is a retry, not a first answer: in a pilot it is left out of
  the stored-answers rate, and in a run it is left out of the run's own check (round 16; before, after a wave near
  the end of the backlog, each ten of them refused again one per batch paused the run once more).
- An image Anthropic cannot process ("Could not process image": `image unreadable`): final for that photo when it is
  alone. Many in one batch (3 or more, or 2 or more that are over 5% of a batch of 10 or more) may be the way the
  images are sent, not the photos: they go back with no try used and the job pauses (see E). A refusal that names a
  place in the request (`messages.0.content.0.image.source...: ...`) is about the request, not one image: it counts
  as a `request error`.
- Any other invalid request (`request error`): final for that photo; many in one batch go back with no try used and
  pause the job, the same way (see E).
- A photo put back that way is marked: it comes back later, at most one per batch, and if it is refused again on its
  own it is given up. Nothing is billed for an invalid request.
- A server error, an expired or canceled request: no try used, the photo comes back later.

Who does what: **[PC]** is this office PC (Claude Code), **[Theo]** is Theo, **[Auto]** is the cron on its own,
**[Spark]** is the Spark.

**What is the Mac doing on this?** Nothing. There is no video, sound or finishing work in this job. If Theo wants
a second pair of eyes on the 30-photo sample in step 9, the PC can send the sample sheet to the Mac as well.

---

## A. Before anything goes live

1. **[PC]** Push the branch `claude/haiku-describe` and open its pull request. Do not merge it.
   - Before pushing, scan the staged diff for client details. There are none: the tests use made-up jobs only.
   - **CI must be green.** It checks the syntax gate and that `MIGRATIONS.md` is current.
2. **[PC]** In Vercel (project settings, names only, never values), confirm that `CRON_SECRET`,
   `SUPABASE_SERVICE_ROLE_KEY` and `ANTHROPIC_API_KEY` exist for Production.
   - `CRON_SECRET` is already used by the CompanyCam sync cron.
   - If `CRON_SECRET` were missing, the route refuses every cron call and nothing would run.
   - The job runs a pass only when `VERCEL_ENV` is `production`, which Vercel sets on the production deployment
     itself. Anywhere else (the PC, the Spark, a preview deployment, a script) it answers `refused: a pass runs only
     as the deployed Vercel production cron` and sends nothing. If the first cron reply after publishing says that,
     turn on "Automatically expose System Environment Variables" in the Vercel project settings and redeploy.
   - In production the job always talks to `https://api.anthropic.com`. An `ANTHROPIC_BASE_URL` env (if one is ever
     set for the CRM assistant) is ignored by this job there, so no env value can send the photos or the key
     anywhere else. Nothing to check.
3. **[Theo] (optional, recommended)** Give the job its own Anthropic key:
   1. In the Anthropic Console, make a workspace called "Photo describe".
   2. Give that workspace a **monthly spend limit of $30**.
   3. Create a key in it.
   4. In Vercel, add the key as `ANTHROPIC_PHOTO_KEY` (Production).

   This puts a second, outside wall behind the job's own $30 cap. It also keeps this spending apart from the CRM
   assistant on the Console's usage page. If you skip it, the job uses the existing `ANTHROPIC_API_KEY`.
4. **[Theo] (optional)** Do you want to see the dry run and the pilot before the full run starts? The default is no:
   the automatic checks decide, which fits "just do haiku". To stop at each check:
   - **[PC]** runs `photo_describe_stop_after_checks.sql` right after step 6. Use its `.dryrun.sql` first, as always.

## B. The database part (SQL)

5. **[PC]** Run `photo_describe.dryrun.sql` (repo root; the same as `sql/photo_describe_setup.dryrun.sql`) on the live
   database. Its last statement raises `photo_describe DRY RUN: every statement above ran and every check passed;
   this error rolls it all back on purpose, nothing was kept`, so it changes nothing.
   - **Run it at night: 06:00-09:00 UTC (01:00-04:00 Eastern).** Never around 03:00 UTC (22:00 Eastern), when the
     CompanyCam mirror cron runs, and not while the CompanyCam copy job is still writing (it should finish about
     13:30 UTC on 6 Dec 2026), so the first window is the night after.
   - **The dry run takes the same locks, for the same time, as the real file** (it is the same text up to section
     10): run it in the same night window, never in the day.
   - **The locks (round 12; measured again in round 14).** Four parts: only the second holds the app's reads, and only
     the second and, briefly, the third its photo writes:
     1. *Before the lock*: the pure list functions (2a); a full read of both photo tables (2b-pre: the early check of
        the rows with no model); the copy of the July Gemini captions (2c, round 14: it reads all of
        `companycam_photos`; it was under the lock); and, on a run after a list change, the reading and rebuilding of
        every stored sentence (2b-pre), then up to 10 short rounds that read and rebuild the rows the job described
        since (2b-catch-up), until fewer than 20 are left. Plain reads and row writes: the app, Perch, the mirror and
        the copy job go on. A rebuilt row stays locked for writes until COMMIT.
        **Round 14 correction:** round 12 said 2b-pre's read "brings both tables into memory, so no read under the
        lock is a cold one". On live it does not: `companycam_photos` (8,412 pages) is larger than a quarter of live's
        224 MB shared_buffers (7,168 of 28,672 pages), so a full read of it goes through a small ring of recycled
        buffers and leaves nothing in shared buffers; each later full read comes from the operating system's cache at
        best, from disk at worst (on live a full read took about 0.5 s warm, about 4 s cold). So round 14 takes the
        reads out from under the lock instead (part 2). (Round 17 said live's shared_buffers was 280 MB and the holds
        below an upper bound; that was a misreading. Round 18: it is 224 MB, and the holds below are the expected ones
        on live.)
     2. *The exclusive lock* on `project_photos`, `companycam_photos` and the job's own tables, from section 0 to the
        first COMMIT: every read and write of a photo, and every pass of the job, waits meanwhile. Section 0 asks for
        **every** lock the rest of the file needs in one statement (also a plain read lock on `studio_photos` and
        `storage.objects`), each with NOWAIT: a try that cannot have them all holds none of them and leaves nothing
        waiting, so **no reader ever queues behind the file**. It tries again 0.1-0.2 s later, **for at most 3 s**;
        then the file fails, nothing changed (`the photo tables (or the job's own) were in use for 3 s ...`) - try
        again a few minutes later. After section 0 no statement asks for a lock it does not already hold, so the
        app's wait is the hold time below and nothing more (a write to a row rebuilt before the lock waits from its
        start until COMMIT, as in round 11).
        One exception, on a re-run that rebuilt stored sentences: an app write to a rebuilt row waits for this run to
        end while holding its own lock on that table, so no try can succeed until its own time limit (3-8 s for the
        app) stops it. While such a write waits the tries go on for up to 10 s (still never in the queue); then the
        file fails, nothing changed: `photo_describe: N session(s) wait for this run to end ...`. Measured on a real
        PostgreSQL 17: a writer that updates rebuilt rows again and again keeps the lock out of reach, so **before a
        re-run after a word change, pause the job and make sure nothing else updates photo rows** (not during the
        mirror cron or the copy job).
        **Under the lock since round 14**: on a first apply or an unchanged re-run the only read of a photo table is
        section 10's one read of each (the row counts, and the rows with no model held to the text rules); a run that
        re-makes a CHECK reads each once more in 2b (the late rows). The self-test claims Perch photos and asks for no
        image sources, so it reads no CompanyCam row. **Held**, measured on a real PostgreSQL 17 stand-in the size of
        live (66,576 CompanyCam rows in 3,790 pages, 487 Perch rows) with **shared_buffers = 64MB**, so that
        `companycam_photos` is larger than a quarter of it as on live (`r14/m14.mjs`, `r14/m14cd.mjs` in the build's
        private copy; three runs each for the first apply and an unchanged re-run, one each for the list-change
        re-runs). On live: each full read of `companycam_photos` left under the lock at the 0.5 s it took there, the
        rest scaled by the whole-table hash timed on live (x3.8):

        | run | held on the stand-in (round 13 there) | held on live (round 13) | before the lock | after COMMIT (11a + 11) |
        |---|---|---|---|---|
        | first apply (nothing described) | 0.10 s (0.20 s) | **about 0.8 s** (about 3 s) | about 1.5 s | about 0.5 s + under 1 s |
        | re-run, lists unchanged | 0.09 s (0.10-0.12 s) | **about 0.7 s** | about 1.5 s | none (both there) |
        | re-run after a list change no stored sentence uses | 0.10 s (0.10 s) | **about 1.2 s** (the same: two full reads, 2b's late rows and section 10) | about 7 min | about 7 min |
        | re-run after a word change every stored sentence uses (67,063 rebuilt) | 0.17 s (0.23 s) | **about 1.5 s** (about 1.8 s) | about 14.5 min | about 7 min |

        These are warm times: the operating system still holds `companycam_photos` from 2b-pre's read a moment
        before. If even that cache has lost it, a read under the lock is a cold one, about 4 s on live, so about
        4.5 s held on a first apply (round 13 could pay for that six times over: five full reads and one through an index). Each
        statement under the lock may run at most 30 s (`statement_timeout`) or the file fails and lets go. Before
        round 11 a re-run on a described database held the exclusive lock for about 6 minutes.
        (Round 12's cross-check on a real PostgreSQL 17 with the default shared_buffers held 0.08-0.21 s: there the
        table fitted in shared buffers, which hid the ring.) Before the lock: the list-change times are round 14's
        stand-in (113 s and 228 s there) scaled x3.8; round 12 said 5.4 and 13.4 minutes from PGlite.
     3. *Section 11a* (round 14), its own transaction after that COMMIT: the two `_ai_todo` indexes, built only when
        missing, under a SHARE lock taken like section 0's (NOWAIT, all at once, at most 3 s, never queued). Reads go
        on; photo writes wait while `companycam_photos` is read and sorted: 17 ms on the stand-in, about 0.5 s on
        live, up to about 4 s cold. Before round 14 they were built under the exclusive lock. Not `CREATE INDEX
        CONCURRENTLY`: it cannot run in a query of many statements, even after a COMMIT (measured on PostgreSQL 17).
     4. *Section 11*, its own transaction after that: `VALIDATE` of both CHECKs over every row. It takes only a SHARE
        UPDATE EXCLUSIVE lock (reads and writes of photos go on, and never queue behind it; it only blocks another
        schema change or a manual VACUUM of the two tables). Its own wait at most 3 s per table. A CHECK the run kept
        is skipped at once. If 11a or 11 fails or is stopped, the setup stays committed, the job works without the
        indexes (each claim sorts the waiting photos), and a re-made CHECK stays NOT VALID - still held by every new
        write - until `photo_describe_validate.sql` (sections 11a and 11 on their own) is run.
     - **A re-run after a list change: pause the job first (`photo_describe_pause.sql`), then run
       `photo_describe_status.sql` until it shows `in_flight` 0** (the batches already sent are collected first;
       that can take some hours), and only then run it, in the night window. A batch collected while it runs is
       caught by 2b-catch-up before the lock; if photos keep being described (10 rounds of 20 or more), it stops,
       nothing changed, and says to pause and wait for `in_flight` 0.
   - Before that DRY RUN error it prints two NOTICE lines of its own, and no other ERROR:
     - `self-test passed (...)`
     - `photo_describe checks passed`

     Around them Postgres prints its own NOTICEs, one for each `if exists` / `if not exists` that had nothing to do.
     They all end `, skipping` and are expected (round 14: measured on the PostgreSQL 17 stand-in, 21 on a first
     apply, 31 on a re-run; round 13: 20 and 31):
     - `constraint "project_photos_ai_rules" of relation "project_photos" does not exist, skipping` and the same for
       `companycam_photos_ai_rules` (first apply: the CHECKs are dropped before they are made);
     - `trigger "project_photos_ai_guard" for relation "public.project_photos" does not exist, skipping` (first
       apply: an old trigger the file drops if it is there);
     - `column "..." of relation "..." already exists, skipping` (a column a later section adds again; on a re-run
       every column the job added);
     - `relation "..." already exists, skipping` (a re-run: the job's tables and indexes);
     - `function public.photo_ai_may_send(jsonb) does not exist, skipping` (an old function the file drops if it is
       there).

     Any other NOTICE, or any ERROR before the DRY RUN one, is not expected: stop and look.
   - The checks compare 270 sentences built by the database with the ones the route builds; any difference stops it.
   - **The dry run differs from the real file only in its final lines**: from the line after section 10's checks,
     the real file has `commit;` and then two short transactions of its own - section 11a (round 14: `begin;`, the two
     `_ai_todo` indexes, `commit;`) and section 11 (`begin;`, the two `validate constraint` lines, a check,
     `commit;`) - where the dry run has the DRY RUN error and `rollback;`. Everything above is the same text, byte for
     byte (tests/drift.test.mjs). So the dry run never runs sections 11a and 11 (nothing is committed for them).
   - Each run makes both CHECKs from one rule text and marks each with a fingerprint of that text and of the list
     functions it calls (`comment on constraint`). **An unchanged re-run keeps both CHECKs as they are** (same
     constraint, still validated) and reads no stored row. After a change to the lists or their words it re-makes them
     (`project_photos_ai_rules`, `companycam_photos_ai_rules`; it drops no other constraint), added NOT VALID under the
     lock and validated by section 11. Before that it rebuilds each stored sentence from that row's own stored choices
     with the current words, and prints `photo_describe: N stored sentence(s) rebuilt ...`. Photos the job described
     after that read are read and rebuilt in short rounds before the lock (2b-catch-up); only the few (under 20)
     described after its last round are rebuilt under the lock, all counted in the same line. Nothing else in a row
     changes, and a July caption is never touched.
   - Because of those two `alter table ... drop constraint` lines, the repo's `MIGRATIONS.md` (generated) marks
     `photo_describe.sql` and its dry run **DESTRUCTIVE**. They delete no row and drop nothing else: both CHECKs are
     added back in the same transaction (NOT VALID, so they hold every new write at once) and validated in section 11.
   - If it stops with `photo_describe: N stored description(s) hold a model or a choice code these lists no longer
     have; nothing was changed`, the change removed or renamed a code (or a model) that stored rows still hold. Nothing
     changed (the error rolls everything back). Stop and tell Theo: those rows need undo level 1 first (H, steps 16-17), or a
     reviewed migration, before the new lists can go in.

   Show Theo those two lines.
6. **[Theo]** One word to run it, e.g. "run photo SQL".
   **[PC]** then runs `photo_describe.sql`, the same text ending in COMMIT and sections 11a and 11, in the same night
   window (the same locks). It prints the same two lines, then `photo_describe _ai_todo indexes built` (on a re-run
   `photo_describe _ai_todo indexes already there`) and `photo_describe CHECKs validated over every row`.
   - If 11a stops with `photo_describe: the photo tables were in use for 3 s ...; the setup above IS committed, only
     the _ai_todo indexes are not built yet`, the setup is in and the job works without them (each claim sorts the
     waiting photos): run `photo_describe_validate.sql` (11a and 11 on their own) in a quiet minute.
   - The job is now set up but idle, in mode `dry_run`, because the route is not deployed yet.
   - The undo steps are written at its foot as comments.

## C. Going live

7. **[Theo]** One word to publish, e.g. "publish haiku".
   **[PC]** merges the pull request. Vercel deploys and the cron starts calling `/api/photo-describe` every
   5 minutes.
8. **[Auto]** The checks run by themselves, one step per 5-minute pass:
   1. **Dry run.** It reads 200 spread-out photos, one per job:
      - up to 30 Perch photos;
      - the rest from CompanyCam.

      It strips them and builds every request in memory. **It sends nothing.** It records in
      `photo_ai_state.dry_run_report` the counts (`read_ok_by_copy`: how many came from `cc/`, the Studio copy, the
      CDN or Perch storage), the cache setting and the cost estimate. It moves on only if:
      - at least 80% of the images could be read;
      - no hidden data was left in any image;
      - the estimate is under the cap.

      Otherwise it pauses with the reason.
   2. **One test call.** A normal call (about $0.0005 at the standard price) proves the request shape. Right before
      it, the job books it (`photo_ai_probe_open`): under a lock it checks again that it is still in the same mode
      and within the cap (the batch's worst case and this call's), so a pause or "off" given while it was reading
      images always wins, and it holds the call's worst case in the ledger (a `probe` row). After the call that row
      is settled: the measured cost when it was answered, nothing when Anthropic refused it outright (a 4xx is not
      billed), its worst case when no clear answer came back (no reply, a timeout, a 5xx: it may have been billed).
      A pass that dies in between, or whose settling call fails, leaves the row held, and the next pass books its
      worst case: a test call is never under-counted. No test call is made with less than 8 seconds of the pass left
      after the time kept for the batch upload (the photos wait for the next pass, no try used), and its timeout is
      what is left of the pass (at most 30 seconds). Round 13: while the request is not proved yet, loading the
      images stops early enough to leave those 8 seconds (and 2 more), no image is started with under 2 seconds of
      that time left, and each image's own timeout is cut to what is left: slow images can no longer use up the test
      call's time pass after pass. A pass that starts with too little time left claims nothing and says `not enough
      time left in this pass; next pass`.
      - If Anthropic cannot process that photo's image, the photo is set aside and the next one is tried, up to 3.
        Once one passes, the ones set aside are given up (`image unreadable`).
      - If all 3 are refused for their image, nothing proved the request, and three in a row is more likely the way
        the image is sent than three bad photos: none is given up, each goes back with no try used (marked), nothing
        is sent, and the job **pauses** with `the first test call: each of the 3 photos tried was refused as an image
        Anthropic could not process ...`. A photo already put back once that is refused again on its own is given up.
      - Any other refusal (the model, the answer format, the key, the size of the request) **pauses** at once: the
        request itself is wrong, whatever the photo. **[PC]** reads the Vercel log line, fixes, resumes. Round 11: a
        400 that names a part of the request (`... at messages.#.content.#.image.source.base64: ...`) says so in the
        reason, and the photo it went with goes back marked (no try used, tried last), so the resume tests the request
        with another photo first and never stops on that same photo again.
      - A 429 (too many requests) holds new batches and test calls for 30 minutes (collecting goes on); the second in
        a row pauses, and one that says the spend limit is reached pauses at once (see the pause table). Never a
        retry every pass for ever. Round 13: a **400** that says the workspace's or the organisation's usage limit is
        reached is that same spend limit, not a wrong request: the same pause, with the same plain reason (`the
        Anthropic account's spending limit is reached (HTTP 400 to the test call ...)`), on the test call and on the
        batch upload, and no photo is marked or uses a try.
   3. **Pilot.** One batch of those 200 photos, about $0.05. It usually comes back within minutes, and at most within
      24 hours.
   4. **Gate.** The run starts only if all of these hold:
      - **enough answers to judge:** at least 30 answers stored, or 80% of the pilot's photos if that is fewer, and
        never fewer than 10. The pilot's photos are `pilot_n` (200), or every photo the job had if that is fewer. A
        pilot whose images mostly failed to load, or whose requests mostly came back unanswered, has too few answers
        to show anything and is never passed, however good the few look (so never set `pilot_n` under 10: such a
        pilot cannot pass; and since the pilot takes one photo per job, it fills only while at least `pilot_n` jobs
        still have photos waiting - the mirror has 869 jobs, so 200 is safe);
      - at least 95% of the answers Anthropic completed were stored (the format makes a well-formed answer the rule,
        so most of the rest are refusals);
      - at most 35% of the stored answers say `other` for what the photo is or how it was taken (the model could not
        tell: images too small or too dark, or lists that do not fit the photos);
      - at most 5% of the requests went unanswered: errored, **expired, canceled**, or with no result at all. An image
        Anthropic could not process (`image unreadable`) is that photo's own outcome: it is left out of this count
        and never fails the pilot (it is reported on its own);
      - the **projected total** stays within $30. That is the money spent so far, plus every waiting photo times the
        measured cost per photo, plus the measured retry rate.

      Otherwise it pauses with the reason in plain words. The report is in `photo_ai_state.pilot_report`: photos,
      answered, stored and `stored_needed`, the parse rate, refused, malformed, image unreadable, `not_answered`
      (errored, expired, canceled, no result), the share of each "cannot tell" answer (with
      `view_and_subject_other`), the error rate, the cost and the cost per photo, and `prompt_cache` (applied or not,
      read and write tokens, hit rate, the marked part's size against the 512-token minimum, and a plain note).

      **A failed pilot never leads straight into the full run.** It pauses with `resume_mode` set to `pilot`. After
      the fix (usually a new build) and a resume, the job sends a **new pilot**: photos not tried yet, one per job,
      judged by the same gate. Only a pilot that passes starts the run. The photos of the failed pilot keep their
      second try for the run.

## D. Checking the sample

9. **[PC]** As soon as the pilot is collected, run `sql/photo_describe_status.sql` (read only). Read:
   - the state: mode, reason, spent, waiting, described and gave up;
   - the last 20 batches with their counts;
   - which rules failed, and how often;
   - how often each code was chosen, field by field;
   - the pilot's 30 sample answers: the codes and the sentence the database built. A sample keeps them only when the
     database stored that answer; any other keeps only its rule;
   - 30 random stored descriptions (and 10 from Perch), with their choices.

   **Look at the photos beside their sentences** and count the wrong choices:
   - a side named that you can't see;
   - colours or materials that are wrong;
   - damage named that is not there, or plain damage missed;
   - "crew at work" where no one is in the photo;
   - a stage that does not fit (tear-off on a finished roof).

   Names, numbers and copied text cannot appear: the sentence has only the fixed words. One wrong choice in 5 or more:
   pause and tell Theo, with the count and which field.

   If anything is wrong, run `photo_describe_pause.sql` at once. Pausing is always safe and needs no one's word.
   Then tell Theo what you saw.

   **(optional)** For Theo's phone, make a sheet of 30 pilot photos, each with its sentence. Use no job names or
   addresses, only the photo.
10. **[Theo]** If you asked to see it (step 4): look, and say "go".
    **[PC]** runs `photo_describe_go_full.sql` (dry run first).

## E. The full run

11. **[Auto]** Each 5-minute pass:
    - collects finished batches and stores what passes;
    - deletes each collected batch at Anthropic;
    - sends the next batch of up to 150 photos: Perch photos first, then CompanyCam newest first.

    That is about 1,800 photos an hour, so **about 37 hours** for the backlog.
    - A photo whose ledger row is still open (its batch is sent and not yet collected, its upload got no clear
      answer, or its batch was set aside or given up as lost and no person has resumed since) is never sent again
      meanwhile. So no photo is paid for twice without a person seeing it first (the one designed exception: a batch
      Anthropic answers 404 to the key that sent it is gone, and its photos go back).
    - Photos whose copies are all missing or can't be read use one of their two tries (a project deleted at
      CompanyCam, a file removed). A photo with no copy to try at all is given up at once as `no source`.
    - **Unless the image host is the problem.** Only Cardinal photo storage is ever judged so (the CompanyCam CDN
      never pauses the job: see "Which copy of each photo"). It is blamed only when a pass reaches 10 or more photos
      on it, half or more of them fail for good (403, 404, 400, a
      200 that is a web page, an empty file), at most 1 in 10 loaded, **and** up to 3 photos the job described
      before from storage do not load either (or none was described yet). Then those photos wait 15 minutes or
      more with **no try used** (a soft failure, below), nothing is sent, and the job pauses with `images: N of M
      from Cardinal photo storage answered 403` (or `came back as unsupported image`). Because they wait, a resume reaches other
      photos first: the same photos can never pause the job pass after pass. Dead photos beside good ones, or while
      photos described before still load, are the photos' own problem and use their tries.
    - **Soft failures use no try:** the image host errors or times out, or Anthropic answers a request with a server
      error, or it expires or is canceled. The photo goes back with a wait: 15 minutes, doubling each time to
      2 hours, so a photo that always fails never blocks the queue. The sixth soft failure in a row uses one try; with
      both tries used the photo is given up.
    - If more than half of a pass's image fetches fail (8 or more), the pass stops fetching: the host is down. The
      photos it did not reach go back untouched.
    - An "invalid request" for one photo is final for that photo: `image unreadable` (Anthropic could not process its
      image) or `request error` (anything else, or a refusal that names a place in the request). Each kind is counted
      on its own: three or more of one kind in one batch (or, in a batch of 10 or more, two or more that are over 5%
      of it) mean the request itself may be wrong (a build that sends every image wrongly makes every image
      "unreadable"): those photos go back with **no try used** and the job pauses. After the resume each comes back in
      a later batch **on its own** (at most one per batch), and one that is refused again is given up with no new
      pause.
    - A run batch where more than half the requests errored, expired or were canceled pauses the job. A photo refused
      on its own (above) is not counted in that half.
    - Every run-batch pause reason ends with what the collector actually did with that batch: `in this batch N went
      back with no try used, K were given up`.
    - Photos given up as `image unreadable` can be queued again after a fix (a new build that sends images
      differently): `photo_describe_retry_image_unreadable.sql` (dry run first, Theo's word; see G).
    - **The run checks its own answers.** Before each batch it looks at the latest run batches since the job last
      changed mode (a resume, a pause, a switch), newest first, until they hold at least 10 FIRST answers (photos
      sent for the first time and not marked; each batch's ledger counts hold `first_answered` and `first_stored`). If fewer than
      half of those were stored, it pauses with `run: only N of M first answers in the latest batches were stored
      (most often: <rule>)`. Retries are not counted (a batch of only retries is skipped): they have their own limit
      of two tries. A resume starts the count afresh.
    - **The quality watch.** If in each of the last 2 run batches (since the job last changed mode; a batch with
      fewer than 5 stored answers is passed over) more than 35% of the stored answers could not tell what the photo
      is at all - `other` for both what it is of and how it was taken - the model has stopped seeing the photos (dark
      or tiny images from one source, a broken image step). The job pauses with `run: in each of the last 2 batches
      more than 35% of the stored answers could not tell what the photo is ...`. The answers are stored; nothing is
      lost.
    - **Results that cannot be downloaded.** Every failed results download is counted, for its batch and for the job
      in a row (a download that works resets the job's count), with the batches and the passes the run is made of.
      Round 17: a **429** ("too many requests") on a results download is never counted toward the job's pause: it
      waits, as a 429 to the status check does (the batch is read again after its 10-minute lease; only once the
      batch is 26 hours old does a 429 count, on that batch alone, so one that never comes down is still set aside).
      - **One batch that never comes down** (round 13): at that batch's third failed download it is **set aside**,
        and the job carries on with new photos (no pause). Its reserved amount stays booked; its photos wait with it
        (no try used) for 26 hours, while the job reads it again about once an hour; if it comes down, its answers
        are stored and booked for what was billed. After 26 hours it is deleted at Anthropic; its photos stay held
        (round 20: see "Held photos pause" below). The reason says so once: `results: the results of one batch
        (ledger N) failed to download 3 times (last: ...). It is set aside: ... The job carries on`. One batch alone
        never pauses the job before its 26 hours end.
        (Round 18 closed a late-adopted `pending` row at the next pass once it was set aside, counting its 26 hours
        from when it was made. Round 20 takes that out: its photos went back the same pass and were sent and paid for
        again during an outage. Such a row is watched 26 hours from when it is set aside, like any other.)
      - **An outage spread over time pauses (round 17: one rule).** The job pauses only when results downloads
        (5xx, dropped connections, empty or cut-off files) have failed on **at least 3 different passes spanning at
        least 30 minutes, from 2 or more batches, with no download working in between**:
        `results: result downloads failed on N passes over M minutes (F failures from B batches), with none working
        in between (last: HTTP 500). Nothing new is sent ...`. A brief burst never pauses: one pass in which several
        ended batches each fail once, or a few minutes of 5xx. (Before round 17, 3 failures in a row over 2 batches -
        even within one pass - or 2 batches set aside in a row paused the job until a person resumed it.) A batch set
        aside stays in the run, as part of the evidence. No new batch is opened, and paid for, once it pauses. The
        batches stay at Anthropic with their photos (no try used); a paused job keeps trying to read them, and a
        resume reads the set-aside ones at once and starts the run again.
        Round 19: the run has **no time limit** (round 18 counted only the last 60 minutes, and an outage that never
        ended then went unpaused when batches ended more than an hour apart: each was set aside, its photos came back
        and were sent and paid for again). Only a download that works, or a resume, starts the run again, so a batch
        set aside hours ago plus one failure of another batch, with nothing working in between, pauses: check the
        Anthropic status page and resume.
      - **Held photos pause (round 20: one rule for set-aside photos).** The photos of a batch set aside **never go
        back to the queue on their own**. When a set-aside batch's 26-hour watch ends (Anthropic has finished it for
        certain, and its results never came down), the job pauses: `held: N photos from batches that could not be
        downloaded are held (B batches set aside more than 26 hours ago, ledger ...; Anthropic has finished them and
        nothing came down). Resume to send them again, or check the RUNBOOK`. The batch is still deleted at
        Anthropic, and its ledger row is kept as evidence (`abandoned_at`, its note, its booked reserved amount;
        `released_at` stays empty until the resume). Nothing new is sent while paused. A **resume** (the admin page,
        or `photo_describe_resume.sql`) lets those photos go back with no try used (`released_at` set) and starts
        the job again; they are then sent, and paid for, once more. A batch still inside its 26 hours at a resume
        keeps its photos (it may still come down); when its watch ends the job pauses again. Before round 20 the
        photos came back by themselves after the watch, and an outage that never ended sent them again, and paid
        twice, before any pause in several shapes: results 500 with batches ending minutes apart, a status check
        (retrieve) that fails for good with batches made close together, results 429 for ever (a 429 still never
        counts toward the outage pause above; it now simply ends in this held pause), a pending row adopted late.
        Round 21: **the same rule for a row given up as lost** (its upload got no reply and its batch was never found,
        or two ended batches of its size could not be read; step 12). Its photos stay with it while it is watched (26
        hours from when it was made) and after: then it is in `held` too, the job pauses with the same reason, and
        only a resume lets them go. Before, they went back by themselves at 26 hours, and a batch that had been made
        and billed but never read (a key changed while the reply was lost, an outside batch of the same size in the
        workspace) was paid for again with no resume.
        **Before resuming a held pause, check that result downloads work again** (the Anthropic status page, the
        Vercel log of the last pass: a results download that worked). A resume during an outage that still goes on
        sends the held photos once more into the same outage, and they are set aside, held, and paid for again.
        **Check `held` even when the pause reason is something else.** Only one reason is kept: a job already paused
        for another reason (a `cap:` pause, a person's pause, an outage pause) keeps that reason, and the held photos
        show only in `photo_describe_status.sql` (`held`: batches, photos, ledger ids). Any resume lets them go, so
        before resuming any pause, read `held` and, if it is not 0, check downloads first as above.
    - **A results file that is empty or short is a failed download too** (round 12). An ended batch's file must hold
      one line for each of its requests. An empty file, one that answers none of them, or one with fewer lines than
      requests (a cut-off read) is counted as above (`last: an empty results file` / `a short results file (X of Y
      answers; Anthropic counts Z results)`): nothing is stored or booked, no try is used, the batch stays at
      Anthropic and its reserved amount stays reserved. Only when the very same short file (the same lines answered)
      comes back 3 times in a row is Anthropic taken at its word: the missing requests are `no result` (each uses a
      try) and each is booked at its reserved worst case, never $0. An empty file never settles.
      Round 14: a short read that may still settle (a fingerprint, and fewer than 6 failed reads of its batch) is
      **not counted in the job's run**, so several batches coming down short at the same time no longer pause the job
      before any of them could settle; only a batch that went past its 6 reads without settling (it is set aside then)
      counts toward a pause. A batch already set aside settles the same way: each hourly read that comes down short is
      counted on that batch alone, and the third identical one collects it (`set_aside_settled` in the pass's reply),
      so its answers are stored and only the missing requests are sent again - never deleted unread after 26 hours
      and paid for twice.
12. **[PC]** Twice a day while it runs, run `photo_describe_status.sql`. Check:
    - spent is rising by about $0.40-0.45 an hour, and the projection stays well under $30;
    - waiting is falling;
    - "gave up" stays small, under 1-2% (`no source` and `image unreadable` are counted apart);
    - "backing off" (photos waiting out a soft failure) stays small; the soft-failure table says why;
    - no batch is stuck in `pending` or `collecting` for more than an hour;
    - `downloads_failing` (round 13): `in_row` failed results downloads in a row, over `batches` batches and
      (round 17) `passes` passes spanning `minutes` minutes (the pause needs 3 passes, 30 minutes and 2 batches), and
      `set_aside_in_row` batches set aside in a row (shown only); `watching` counts set-aside batches too. The status
      file shows the same as `dl_fails_in_row`, `dl_run_batches`, `dl_run_passes` and `dl_run_minutes`.

    "Described" and "gave up" are counted at most once an hour (round 13: they read every described row, so a pass no
    longer counts them; `counted_at` says when). `photo_describe_status.sql` and the admin page's status count them
    afresh; "waiting" and "backing off" are always counted now, through the indexes.

    The job sorts out stuck batches itself:
    - A batch upload that got no clear answer (no reply, a timeout, a 5xx or 529) leaves its ledger row `pending`
      with its photos. After 2 minutes the job lists the batches at Anthropic and finds this row's batch by the
      ledger id that every request's `custom_id` carries (`-l<id>`), never by its size.
    - A ledger row opened whose reply was lost before the upload was ever made (round 13: the row is marked
      `not_posted` until the moment before the upload): after the same 2-minute look, if the list could be read and
      no batch carries its ledger id, it is closed (`never sent: ...`) and its photos go back at once with no try
      used, never held for 26 hours. A row whose upload was started keeps the long path below.
    - After 30 minutes with no batch found (the list could be read, and no batch that might be this one, same size
      and made near the same time, is still running), the row is closed as lost. Its photos **stay with it** while
      the job keeps looking for it, 26 hours from when it was made: a batch that turns up later is adopted, its
      answers are used and it is deleted. Round 21: after 26 hours the photos stay held (the "Held photos pause"
      rule): the job pauses, and a resume lets them go with no try used.
    - Round 14: a batch of the same size made near the same time that has **ended but whose results cannot be read**
      (or come down empty) keeps such a row waiting, but at most 26 hours from the upload (Anthropic ends every batch
      within 24 hours, so waiting longer tells nothing more). Then, if it is the only one, it is **adopted by size and
      time** (note `adopted by size and time: ...`; the workspace is the job's own, step 4) and goes the way of any batch
      whose results do not come down: read again, set aside, deleted at Anthropic after 26 more hours, its photos held
      until a resume (round 20: the job pauses then), its reserved amount booked. If there are two or more, none can be told apart: they are deleted at Anthropic and the row is given
      up as lost **with its reserved amount booked**; round 21: its photos are held at once (its 26 hours are
      already over) and the job pauses on them for a resume. A row that waited on such a batch and is given up later is
      booked the same way, never at $0.
    - A collector that died lets go after 10 minutes.
    - A results download that fails right after Anthropic showed the batch as ended (a 404 or 5xx on the results
      file, a 403 from the file host, a download that breaks off) is not a gone batch: the row stays open, its
      photos stay with it, nothing is booked, and a later pass (after the 10-minute lease) reads it again. Only a
      batch older than 29 days whose results cannot be downloaded any more is gone.
    - A batch Anthropic answers 404 for, to the same key that sent it (each ledger row keeps 8 characters of that
      key's SHA-256 in `key_tag`, never the key), or one older than 29 days, is gone: deleted in the Console or
      expired. Its row is closed (`failed`, note `gone: ...`), its reserved amount is counted as spent (it may have
      been billed) and its photos go back with no try used. The job carries on. If that 404 was a passing fault and
      the batch is still there, the next pass deletes it at Anthropic (for 30 days the row stays on the list of
      batches to delete; status counts it under `to_delete`).
    - Round 14: the same rule holds for the **delete** of a batch whose answers are stored. A 404 there is taken as
      "already deleted" only from the key that sent it, from a key that has just read the batch, past 29 days, or for
      a row from before `key_tag`. A 404 from another key is no proof (the batch, with its request images, may still
      be at Anthropic): the row stays on the to-delete list (`delete_unseen_at` set) and the job pauses with
      `Anthropic cannot see a batch this job sent (HTTP 404) ...` (see the pause table).
13. **[PC]** When "waiting", "backing off" and "watching" all reach 0, tell Theo (a few photos backing off can take
    some hours to finish or give up; the photos of a lost or set-aside batch are not counted as waiting until a
    resume lets them go, and `held` should be 0):
    - the total spent;
    - how many photos were described, and how many gave up (with the rule counts, `no source` apart).

    Ask works on CompanyCam photos at once: perch 21's `find_photos` already reads `ai_description`. Perch photos need
    the small follow-up build, (E) in perch 21's args (`args21.haiku.json`, in the private build folder).

    **The CDN date.** From `cdn_until` (5 Jan 2027) the job no longer reads the CompanyCam CDN, for CompanyCam photos
    and for the 12 Perch photos that are only a CDN link. If the backlog is not done by then, those with no `cc/` copy
    (and, for CompanyCam photos, no large Studio copy) are given up as `no source`.
    Once the CompanyCam exit has copied them into storage as `cc/<id>.jpg`, **[PC]** runs
    `photo_describe_retry_no_source.sql` (dry run first, Theo's word) and they are queued again with two fresh tries.

## F. Every day after that

14. **[Auto]** The same cron keeps going. Two things bring in new photos:
    - the 03:00 UTC CompanyCam mirror top-up (until the CompanyCam plan ends);
    - new Perch photos.

    They are described once 25 are waiting, or once the oldest has waited 2 hours. Typically that is within 2 hours,
    at about $0.02-0.03 per 100 photos. Nothing for anyone to do.
15. **[PC]** Once a week, run `photo_describe_status.sql`. The $30 cap is **lifetime**: after the backlog (about
    $16-17) there is about $13-14 left, roughly 55,000 more photos, which is years at today's pace. When the cap is
    reached, the job pauses with a "cap:" reason. Raising the cap past $30 needs a reviewed SQL change and Theo's word.

## G. Pause, resume, switch off

Use the SQL files. They work at once, and each has a `.dryrun.sql` that changes nothing.

| What | File | Effect |
|---|---|---|
| Pause | `photo_describe_pause.sql` | No new batch. Batches already at Anthropic are still collected and stored (cents), then deleted there. Works from off as well. |
| Resume | `photo_describe_resume.sql` | Back to what it was doing (dry run, pilot or run). After a failed pilot that is a **new pilot**, never the full run. After an undo (step 17): the dry run, then a **new pilot**. It also ends a run of "too many requests" answers and their hold (round 11), so the next pass may send at once, and (round 13) a run of failed results downloads: batches set aside are read again on the next pass. Round 20: it also lets go the photos held by set-aside batches whose 26-hour watch is over (`released_at`): they go back with no try used and are sent again. Round 21: exactly the rows `held` lists, lost rows included. With `held` above 0, check that result downloads work again first, whatever the pause reason (see "Held photos pause"). |
| Go | `photo_describe_go_full.sql` | Full run now (after a pilot that waited for "go"). |
| Stop after checks | `photo_describe_stop_after_checks.sql` | Pause after the dry run and after the pilot, for a look. |
| Off | `photo_describe_off.sql` | Sends and collects nothing. It still deletes at Anthropic each batch whose answers are already stored (free). Batches in flight are not read: to have them collected and deleted, pause instead. Their photos stay with them, so they are never sent twice. |
| Abandon unseen | `photo_describe_abandon_unseen.sql` | Only after `Anthropic cannot see a batch this job sent` when the key that sent it is never coming back: closes those batches as gone (reserved amount counted as spent), photos back with no try used. Round 14: it also gives up the delete of each batch whose delete that key could not see (`delete_unseen_at`): marked done with the note `NOT deleted at Anthropic: its delete was given up by hand ...` (Anthropic drops it 29 days after it was made; Theo can delete it sooner in the Console with the old workspace), and it leaves the to-delete list. Prints `abandon_unseen: N batch(es) closed as gone, P photo(s) back ..., D delete(s) given up`. Then resume. |
| Retry no source | `photo_describe_retry_no_source.sql` | Queues again, with two fresh tries, the photos given up as `no source` (after `cc/` copies were made). |
| Retry image unreadable | `photo_describe_retry_image_unreadable.sql` | Queues again, with two fresh tries, the photos given up as `image unreadable` (after a fix to the way images are sent). Nothing was billed for them. Any still refused are given up again on their own, or, many at once, go back with no try used and pause the job. |
| Retry soft failures | `photo_describe_retry_soft_failures.sql` | Round 13. Queues again, with two fresh tries, the photos given up after a long run of soft failures, never their own fault: `image fetch error` (an image host that errored or timed out), `image host down`, or Anthropic not completing the request (`server error`, `expired`, `canceled`). A photo is given up that way only after two runs of six, about 14 hours of an outage. Nothing was billed for them. Run it once the outage is over. A photo given up for its own reason (refused, out of the lists, `image unreadable`, `no source`, too big) is not touched. Prints `retry_soft_failures: N photo(s) back in the work list`. |

- A switch always wins over a pass that is already running: the job changes its own mode only from the mode it
  started the pass in, checked under a lock, and reads "stop after checks" at the moment it would move on.
- **[Theo] or Joan** can also pause, resume or read the status while signed in. Send POST `/api/photo-describe` with
  `{"action":"pause"|"resume"|"status"}`. Only admins can do this. If the mode changed between reading and
  switching, nothing is changed and the reply carries a `note` saying so: look at the mode and ask again.
- **[PC]** A Vercel env `PHOTO_DESCRIBE_OFF=1` is the hard stop: with it a pass does nothing at all, not even the
  delete. Vercel only reads env changes on the next deploy, so the SQL `off` is the quick way.

### "busy for 3 s": is it an autovacuum? (round 15)

The setup, 11a (`photo_describe_validate.sql`) and `photo_describe_undo_remove.sql` ask for their locks without
waiting in the queue, again and again for 3 s, and then stop with nothing changed (`... were in use for 3 s ...` or
`... were busy for 3 s ...`). Usually an app write or a pass of the job held the table for a moment: try again a few
minutes later. Once many photos are described (and right after `photo_describe_undo_descriptions.sql`, which rewrites
each described row), the likeliest holder is an **autovacuum of companycam_photos**: it runs for minutes and never
gives way to a lock asked for this way. **[PC]** To see one, read only, in the Supabase SQL editor:

```sql
select p.pid, p.relid::regclass as tbl, p.phase, p.heap_blks_scanned, p.heap_blks_total, a.query_start
  from pg_stat_progress_vacuum p join pg_stat_activity a using (pid);
```

A row for `companycam_photos` (or `project_photos`) means one is running: wait until the query returns no row, then
run the file again. **Never cancel or terminate it** (it is the database's own clean-up); just wait.

## H. Undo

The SQL holds the order of these three steps: step 17 refuses until step 16 is done, and step 18 refuses until
step 17 is done.

16. **[PC]** Run `photo_describe_pause.sql` (it works from off too). Wait until `photo_describe_status.sql` shows
    `in_flight`, `to_delete` and `watching` all 0 (a paused job still collects, looks for lost batches and deletes;
    what it collects meanwhile is stored, and step 17 takes it back). In flight and to delete clear in one or two
    passes. `watching` counts batches given up as lost (their upload got no reply and none was found): the job keeps
    looking for each for 26 hours, so one that turns up late is still collected and deleted; wait those hours out
    (round 21: then its photos are in `held` until a resume, as a set-aside batch's are).
    It counts batches set aside too (round 13: their results did not come down 3 times): a paused job reads each
    again about once an hour, and after 26 hours deletes it at Anthropic (round 20: its photos stay held until a
    resume; `watching` and `to_delete` no longer count it). Round 14: a `pending` row whose only
    possible batch has ended but cannot be read is adopted after 26 hours and then set aside, so it can take up to
    about 52 hours in all. Leave the job paused. `to_delete` that stays above 0 with the job paused for `Anthropic
    cannot see a batch` is a delete another key could not see: put back the key that sent it, or, if it is gone for
    good, `photo_describe_abandon_unseen.sql` (G).
17. **[PC]** Run `photo_describe_undo_descriptions.dryrun.sql` and show Theo the line
    `undo_descriptions checks passed`. **[Theo]** says yes. **[PC]** runs `photo_describe_undo_descriptions.sql`.
    - **App writes to described photos wait while it runs (rounds 14-15).** From its first UPDATE to its COMMIT
      every photo row it takes back is locked for writes (reads never wait; the dry run locks them the same way): an
      edit of a described photo waits, and fails if the app's own limit comes first (3 s signed out, 8 s signed in).
      Round 15 writes the Perch rows **last**, right before its checks: on the PostgreSQL 17 stand-in with every
      photo described a Perch edit waited at most about 30 ms (1.9 s before), **about 0.1 s on live**, so Perch can
      be used as usual. **But it may need a second run (round 17):** if someone edits a described Perch photo while
      it runs, its last check finds that row changed and the whole undo is rolled back with nothing changed (the
      `project_photos rows changed outside the description columns` message below): just run it again. A CompanyCam row (only the mirror and the **CompanyCam copy job** write those) waits about
      1.7 s there, **about 6-7 s on live**. So **first**: pause the job (step 16), **switch the CompanyCam mirror off
      for the night** (or run well away from its 03:00 UTC cron) and make sure the CompanyCam copy job is finished or
      stopped; run both the dry run and the real file in the night window (06:00-09:00 UTC). Each row it writes is
      compared as it is written (round 14), so an edit of a photo it does not write never makes it refuse.
    - It **refuses while any batch may still be at Anthropic** - sent and not collected, collected and not deleted
      there yet, `pending` (its upload got no reply: a batch may exist with no id written down yet), or a lost one
      still watched (26 hours) - and names each one (`batches still at Anthropic, not deleted there yet:
      msgbatch_... (ledger N, status)`, `no batch id yet (ledger N, pending)`, `a lost batch still looked for (ledger
      N, ...)`). Nothing is changed then: a batch collected after the undo would write descriptions back, or its
      photos would be sent and paid for twice. Go back to step 16.
    - Otherwise it clears every description and every set of choices the job wrote, on both tables; puts the 107
      July Gemini captions back exactly; empties the queue; clears the sample answers kept in the batch ledger
      (`photo_ai_batches.samples`; the costs and counts stay); and changes nothing else (a check proves this).
    - A batch set aside is named `a batch set aside, its results not read yet (ledger N, set aside ... UTC, watched
      26 hours)`: wait as in step 16.
    - If that last check finds a photo row it wrote changed in another column while the undo ran (round 14: only the
      rows it writes are compared), it says `N companycam_photos
      rows changed outside the description columns while this ran: most likely an ordinary edit by the app or the
      CompanyCam mirror during the undo, not the undo itself. Nothing was changed (the whole undo was rolled back):
      run this file again in a quiet minute` (or `project_photos`, edited by the app). That is an edit by someone
      else, not a fault of the undo: run it again in the night window, never near 03:00 UTC.
    - It **leaves the job paused**, with `resume_mode` `dry_run` and the test call to be proved again: a resume
      after an undo starts again at the dry run and a **new pilot**, never straight into the full run.
    - The pilot from before the undo becomes history (`photo_ai_state.pilot_after_id`: the ledger's last id at the
      undo). It is never judged again, whether it had passed (that would start the full run on a build no pilot has
      tried) or failed (that would pause again with the old reason). `photo_describe_status.sql` shows no pilot
      (`"pilot": null`) until the resume sends the new one.
    - A one-off test call still out when the undo runs (it is not a batch, so the guard above does not wait for it):
      its answer, logged after the undo, is booked for its cost but **cannot set `probe_ok` back to true** (round 11:
      a call booked at or below `pilot_after_id` never proves the request), so the build the job resumes with proves
      its request again.
18. **[Theo] (only to remove it completely)** Say yes.
    **[PC]** first waits for any autovacuum (round 17): step 17 rewrites every described row, so an autovacuum of
    `companycam_photos` usually starts right after it and runs for minutes, and `undo_remove` never cancels one (its
    NOWAIT lock gives up after 3 s with `busy for 3 s`). Run the read-only query in G ("busy for 3 s") until it returns
    no row for `companycam_photos` or `project_photos`; never cancel the vacuum.
    **[PC]** then runs `photo_describe_undo_remove.dryrun.sql`, then `photo_describe_undo_remove.sql`. That removes the
    columns, tables, functions, trigger, CHECKs and the choice lists (`photo_ai_vocab`). `photo_ai_gemini_backup` is
    kept until someone drops it by hand.
    - It refuses unless the job is paused or off (`the job is in run: ...`: a job resumed after step 17 may be
      sending again), while any batch may still be at Anthropic (the same guard as step 17, named the same way), and
      while any description is still stored (`descriptions are still stored: run undo_descriptions first`). Then:
      pause, wait as in step 16, step 17 again, and this step again.
    - **The locks (round 13), the same way as the setup's section 0.** It makes its checks first with plain reads
      (nothing waits for them). Then it asks for **every** lock it needs in one statement (ACCESS EXCLUSIVE on both
      photo tables and the job's tables and views), each with NOWAIT: a try that cannot have them all holds none and
      leaves nothing waiting, so **no read or write of a photo ever queues behind it**. It tries again 0.1-0.2 s
      later for at most 3 s, then fails with nothing changed: `undo_remove: the photo tables were busy for 3 s (N
      tries ...). Nothing was changed: run it again in a quiet minute`. Under the lock it checks again and drops
      (catalog changes, no row rewritten).
    - **Held**, measured: on the stand-in the size of live (`tests/lockwin_undo.mjs`, scaled to live by the
      whole-table hash) about 0.3-0.4 s, the dry run and the real file alike (two runs: 0.31 and 0.42 s, 0.36
      and 0.37 s); on a real PostgreSQL 17 with the
      same fake rows and app sessions reading and writing both photo tables all the while, 0.07-0.1 s, and no app
      read or write waited more than 0.1 s. With a read open on a photo table for 1.5 s or 2 s the file took the
      lock at its next try after it ended (the app never waited behind those tries); with one open for 6 s it gave
      up after 3 s and nothing changed. The dry run takes the same locks for the same time.
    - Run both in the night window (06:00-09:00 UTC), never near 03:00 UTC (the CompanyCam mirror cron).
    - Both print `undo_remove checks passed`, after one NOTICE of Postgres's own that is expected:
      `function public.photo_ai_may_send(jsonb) does not exist, skipping`.
    **[PC]** then reverts the branch's commit on main, and Theo gives the publish word.
19. Anthropic side:
    - batches are deleted there as soon as their answers are stored (also while the job is off);
    - any still in flight when the job was switched off are not read while it is off: pause to have them collected and
      deleted (step 16), or Anthropic drops them after 29 days;
    - **[Theo]** can delete them sooner in the Console under Batches;
    - if the job is resumed later with the same key, such a batch answers 404 and is closed as gone on the next pass
      (reserved amount counted as spent, photos back with no try used): it never stops the job.

## I. The Spark

20. **[Spark]** Nothing. **Do not build or start `describe_photos.py` or the Qwen3-VL reader for this.** It was
    perch 21's plan (A), now replaced (see `args21.haiku.json` in the private build folder), and it would write the same columns.
21. **[PC] / [Spark]** No key goes into a shell on either machine for this job: not the service-role key, not an
    Anthropic key. Nothing that can spend money runs anywhere but the deployed Vercel cron. The engine refuses a pass
    off production, and the runner can only do a local dry run:

    ```
    node cli/describe.mjs --dry-run --photos photos.json [--waiting 66940]
    ```

    `photos.json` lists local files, `[{"source": "cc", "id": "x1", "file": "x1.jpg"}]`. The runner reads no keys
    and its network is switched off; it builds every request exactly as the job would and prints the counts and the
    cost estimate. The old `--pilot`, `--full`, `--resume`, `--status` and `--cap-usd` options are gone: start, pause
    and resume with the SQL files or the admin POST, each on Theo's word.

## When it pauses by itself (`photo_ai_state.reason`)

| Reason starts with | Means | Do |
|---|---|---|
| `dry run: only N of M images could be read` | CompanyCam's image links or storage changed, or (after `cdn_until`) most photos have no copy left. | [PC] check one link by hand; fix the allow-list in `api/_describe.js` (new build), or make the `cc/` copies. |
| `dry run: estimated $X passes the $30 cap` | Images are bigger than expected. | [PC] report to Theo; nothing was spent. |
| `the first test call was refused (HTTP 400, invalid_request_error) at <path>: Anthropic names a part of the request ...` | Anthropic refused the request and named the part of it (`messages.#.content.#.image.source.base64`, `output_config.format.schema`, ...): the request as this build makes it is wrong there. Nothing was sent. The photo it went with went back with no try used and marked, so it is tried last. | [PC] read the Vercel log; check that part of the request (new build if needed); resume. The resume tests the request with **another** photo first: if that passes, the marked photo comes back later on its own (and is given up if refused again); if it is refused the same way, it is the build. |
| `the first test call was refused (HTTP 4xx ...)` | The key cannot use `claude-haiku-5-5` (401, 403, 404), or a 400 that names no part of the request (`: the request itself is wrong, not an image`). | [PC] read the Vercel log line, fix, resume. |
| `the first test call: each of the 3 photos tried was refused as an image Anthropic could not process ...` | Three photos in a row refused for their image, and no call passed to prove the request: more likely the way the image is sent (a build or a change at Anthropic) than three bad photos. They went back with no try used (the reason gives the counts; one refused before is given up). Nothing was sent. | [PC] read the Vercel log; check the image part of the request (new build if needed); resume. The resume tries photos never refused first; each marked photo comes back later on its own and is given up if refused again. If the same pause comes back at once with new photos, it is the request: fix before resuming again. |
| `run batch: N of M requests errored, expired or were canceled (...); in this batch ...` | Anthropic trouble (overloaded, outage). The photos counted went back with no try used; the reason says how many, and how many of the batch were given up for their own reasons. | [PC] check the Anthropic status page and the Vercel log; resume when it is over. |
| `run batch: N of M requests were refused as invalid (K request error, J image unreadable). So many at once ...` | Many requests of one kind refused as invalid in one batch: the request itself may be wrong (a change at Anthropic, or a bug, for instance in the way the images are sent). Those photos went back with no try used (the reason ends with the collector's counts). | [PC] read the Vercel log. Resume: each comes back in a later batch on its own and is given up if refused again, with no new pause. If the next batches are refused as invalid too: fix (new build), resume; after a fix, `photo_describe_retry_image_unreadable.sql` queues again any given up as `image unreadable` meanwhile. |
| `run batch: the model declined to describe N of M photos (refusals). So many at once ...` / `pilot batch: ...` | A refusal wave: more than a fifth of one batch's photos (and at least 3) refused by the model - a prompt, model or image change, not each photo. Only fresh refusals count (photos not already put back marked). Those photos went back with no try used, marked (the reason ends with the collector's counts). A pilot paused this way counts as judged. | [PC] status.sql: the samples; Anthropic's model notes; fix (new build) if needed; resume (a pilot: a **new pilot**). A refusal now and then stays final for its photo. Each marked photo comes back later on its own (at most one per batch) and is given up if refused again, with no new pause: the same photos cannot pause the job twice. |
| `the Anthropic account's spending limit is reached (HTTP 429 / HTTP 400 to the batch POST / the test call, ...)` | The Anthropic workspace (or organisation) spend or usage limit is reached: a 429 that says so, or (round 13) a 400 that says the workspace's or the organisation's usage limit is reached. It does not clear by waiting. Nothing new is sent; batches already sent are still collected. No photo used a try or was marked. | [Theo] raise the limit in the Console (Settings, Limits) or wait for it to reset; then [PC] `photo_describe_resume.sql`. |
| `Anthropic answered "too many requests" (HTTP 429) to the batch POST / the test call 2 times in a row ...` | The first 429 only holds new batches and test calls for 30 minutes (`post_hold_until`; collecting goes on); a second one in a row after that hold pauses. A rate limit that does not clear by waiting. | [PC] check the rate limits and usage in the Console (another job using the same key?); resume (it ends the hold and the count). |
| `pilot: only N of M answers were stored (most often: <rule>)` | Many refusals, or answers outside the lists (a bug or a change in the format). | [PC] status.sql: which rule; fix (new build), resume. The resume sends a **new pilot** of photos not tried yet (about $0.05); the run starts only if that one passes. |
| `pilot: N of M answers could not tell what the photo is (view or subject other)` | The images are too small or dark, or the lists do not fit these photos. | [PC] status.sql: the code counts and the samples; tell Theo; adjust the lists (new build, `npm run gen`), resume (a new pilot). |
| `pilot: N of M requests errored, expired or were canceled (...)` | Anthropic trouble during the pilot (an image it could not process is not counted here). | [PC] resume when it is over (a new pilot). |
| `pilot: only N answers were stored, too few to judge (at least K for a P-photo pilot)` | Too few answers to show anything: most images failed to load, or most requests came back unanswered. Known edge (round 18, left as is): when every photo still waiting is a marked one (put back after an invalid, refusal or test-call wave), each pilot batch carries one photo, so each pilot pauses with `only 1 answers were stored` (not reachable with 66k photos waiting at the start). | [PC] status.sql and the Vercel log: which images failed, or Anthropic's status; fix or wait, resume (a new pilot). In the known edge: **resume**, once per pause, until the marked photos are through. |
| `run: in each of the last 2 batches more than 35% of the stored answers could not tell what the photo is (...)` | The model has stopped seeing the photos: dark, tiny or broken images from one source, or a broken image step. The answers are stored. | [PC] status.sql: the samples and the copy counts; tell Theo; fix (new build) if needed, resume. |
| `results: 3 result downloads in a row failed (last: ...)` / `results: the results of N batches in a row failed to download 3 times each` | Anthropic's results files cannot be read for more than one batch (an outage, a change), or come back empty or short (`last: an empty results file` / `a short results file (X of Y answers ...)`). Nothing new was sent and nothing was booked; the batches stay at Anthropic with their photos and their reserved amount. Round 14: a short file that may still settle never counts toward this; a short file counts only once its batch went 6 reads without settling. | [PC] check the Anthropic status page and the Vercel log; resume when it is over (the batches set aside are read on the next pass). A paused job keeps trying to read them. |
| `results: the results of one batch (ledger N) failed to download 3 times ... It is set aside ... The job carries on` | **Not a pause** (round 13): the job's mode is unchanged and this reason is only a note, given once. One batch's results would not come down; it is read again hourly for 26 hours, then deleted at Anthropic, its reserved amount booked. Round 20: its photos stay held, and the job pauses when the 26 hours end (next row). | Nothing yet. |
| `held: N photos from batches that could not be downloaded are held (B batches set aside or lost, 26-hour watch over, ledger ...; ...). Resume to send them again, or check the RUNBOOK` | Round 20. One or more batches were set aside because their results never came down (5xx, a status check that kept failing, 429s for over a day, empty or short files), or (round 21) given up as lost (the upload's reply was lost and its batch was never found or read: note `lost: ...`), and their 26-hour watch is over: Anthropic has finished them for certain. Their photos never go back on their own, so an outage that never ends cannot send them, and pay for them, a second time. Nothing new is sent while paused. The ledger rows are kept (`abandoned_at`, the note, the booked reserved amount). | [PC] 1. **Check that downloads work again before resuming**: the Anthropic status page and the Vercel log (a results download that worked since). For a `lost:` row, also check that the Anthropic key in Vercel is the job's own (step 3). 2. `photo_describe_status.sql`: `held` (batches, photos, ledger ids) and those rows' notes (what failed). 3. If downloads work again (or the failure was one batch's own), **resume**: the held photos go back with no try used and are sent once more (the first sending stays booked at its reserved amount). If the outage goes on, leave it paused and resume when it is over. A resume while another set-aside batch is still in its 26 hours keeps that one's photos; the job pauses again when its watch ends, and a second resume lets them go. |
| `run: only N of M first answers in the latest batches were stored (most often: <rule>)` | Mid-run, most first answers (retries and marked photos are not counted) were not stored: a model change, or a bug. | [PC] status.sql: which rule and the samples; tell Theo; fix (new build) if needed, resume. The count starts afresh. |
| `images: N of M from Cardinal photo storage answered 403` (or 404, 400, `came back as unsupported image`) | Our storage refused or changed for almost every photo of a pass, and a photo described before does not load from it either (a storage policy or firewall change). Nothing was sent; the failed photos wait 15 minutes or more with no try used. (The CompanyCam CDN never pauses the job: photos it refuses become `no source`.) | [PC] check the storage bucket; when it loads again, resume. A resume reaches other photos first. |
| `pilot: projected total $X passes the $30 cap` / `projected total ...` | It would cost more than $30. | [PC] tell Theo the measured cost per photo. |
| `cap: spent ... would pass the $30 cap` | The lifetime cap is reached. | [Theo] decides; a cap above $30 needs a reviewed SQL change. Round 21: also read `held` in `photo_describe_status.sql`; a job already paused keeps its first reason, so held photos may be waiting behind this one. A resume lets them go too: if `held` is above 0, check that result downloads work again first (see the `held:` row). |
| `Anthropic refused the batch (HTTP 413 ...)` | A batch is too big (the job keeps each upload under 64 MB, so this should not happen). | [PC] `update photo_ai_state set batch_n = 75` (SQL, Theo's word), resume. |
| `Anthropic refused the batch (HTTP 400 / 401 / 403 / 404 ...)` | Anthropic said no to the upload, so no batch was made; the photos went back unused. (A 429 is the two rows above: a hold, then a pause.) | [PC] read the Vercel log line (code and a short message only), fix, resume. |
| `Anthropic cannot see a batch this job sent (HTTP 404 ...)` | The Anthropic key in Vercel is not the one that sent the batch (its `key_tag` differs): another workspace's key, or it was changed. Nothing was booked and no try was used; the photos stay with the batch. Round 14: also when only the **delete** of a batch whose answers are stored got that 404: the row stays on the to-delete list (`delete_unseen_at`), never recorded as deleted while it may still be at Anthropic. (A 404 to the same key, or past 29 days, never pauses: that batch is gone and is closed by itself.) | [Theo] put back the key that sent it (Vercel, Production, redeploy); then [PC] `photo_describe_resume.sql`. The batch is collected on the next pass. Only if that key is gone for good: [PC] `photo_describe_abandon_unseen.sql` (dry run first, Theo's word), then resume. |

The route's reply to the cron says `not set up`: the SQL (step 6) has not run yet. It says `refused: a pass runs
only as the deployed Vercel production cron`: see step 2.

Errors in the cron reply and the Vercel log are cut to a code and a short message: every quoted or bracketed value
and every digit is taken out (`database 400 on photo_ai_batch_collect: 23514 new row for relation "?" violates check
constraint "?"`). Postgres's "Failing row contains (...)" detail is never read.

## Tests

In the repo, `.claude/skills/cardinal-build/scripts/haiku_describe/` (see its README):
- `npm install` once (dev dependencies only: PGlite and `@anthropic-ai/sdk`; `node_modules` is not committed).
- `npm test` runs the gate with Node's test runner, a stand-in Postgres (PGlite) carrying the real setup SQL, and the
  real Anthropic SDK talking to an in-process **fake** Anthropic API: the job's own fetch answers
  `https://api.anthropic.com` itself, and the tests' `ANTHROPIC_BASE_URL` names a decoy that production must ignore.
  A fake CDN and storage too (with stand-in `studio_photos` and `storage.objects` for the image sources). The global
  fetch is switched off, so nothing can leave the machine. The last output is in `tests/last_run.txt`.
  - `tests/choices.test.mjs`: the lists, the answer format (enum only, every field required), the sentence and the
    final check; the database builds the same sentence as the route for every code and thousands of random answers,
    and refuses none of them.
  - `tests/drift.test.mjs`: the generated files are current; the repo's dry run differs from `photo_describe.sql`
    only in its final lines (COMMIT and sections 11a and 11 against the DRY RUN error and ROLLBACK), and runs clean to its
    DRY RUN error leaving nothing behind.
  - `tests/sql.test.mjs`, `tests/engine.test.mjs`: the database part and the engine, including the image sources in
    order (S1-S3), the open-ledger hold, the test call's image rule (P), and the pilot gate.
  - `tests/round2.test.mjs` - `tests/round6.test.mjs`: the review cases of rounds 2-6 that still mean something
    (lost replies, 404s, the SDK, image hosts, gone batches, invalid-request memory, results downloads, undo). The
    free-text cases (banned words, digits, names, street names, number words, plain words) were retired in round 7
    with the free-text filters; each file says which.
  - `tests/round8.test.mjs`: the round-8 cases: the test call that refuses every image (back with no try used, a
    pause, nothing lost), which refusals count as one image's, many images refused in a run batch, pause reasons
    from the collector's own counts, `retry_image_unreadable`, the model list in the CHECKs, and a setup run again
    after a word change (stored sentences rebuilt, both CHECKs re-made and re-checked) or after a code was removed
    (stops, nothing changed).
  - `tests/round9.test.mjs`: the round-9 cases: the pilot gate (29 of 30 expired, canceled or errored; image
    unreadable never fails it; 3 images of 30 loaded; the minimum), the CDN's end for the Perch rows that link to it
    (no CDN read, no pause, `no source`; their `cc/` copy first), the control photo, undo with a batch in flight
    (refused, nothing changed) and the undo order (left paused, a resume starts at the dry run), results downloads
    that keep failing (at most 3 batches, a pause, then all collected once), the test call's booking (answered,
    refused, a 500, a lost reply, a failed settling call, too little time, the cap), the 1h cache default, the
    quality watch, and the new codes' sentences (the database builds the same).
  - `tests/round10.test.mjs`: the round-10 case: after `undo_descriptions` and a resume, a **new pilot** goes out
    before any run batch and is the only one judged, whether the pilot from before the undo had passed or failed,
    also with "stop after checks"; a setup run again keeps the mark (`pilot_after_id`).
  - `tests/round11.test.mjs`: the round-11 cases: an unchanged setup re-run keeps both CHECKs (same constraints,
    still validated, no stored row read); after a word change they are re-made NOT VALID under the lock (new writes
    still refused) and section 11 validates them, and a photo described between the read and the lock is rebuilt
    under it; a 429 to the batch POST or the test call (a hold, no call each pass, the second in a row pauses, a
    resume and an accepted POST end the run), the spend-limit 429 (a pause at once); a refusal wave in a run batch
    and in the pilot (a new pilot after the resume), one refusal still final; an undo while the test call is out
    (`probe_ok` stays false); a path-named 400 at the test call (the reason names the path, the resume tests another
    photo); an empty results stream (unexplained, the row not given up); the new codes' sentences.
  - `tests/round12.test.mjs`: the round-12 cases: section 0 takes, in one statement and with NOWAIT, every lock the
    rest of the setup asks for on a table or view that exists (first apply and re-run: nothing after it can queue);
    both photo tables are read in full before the lock; a batch of 150 described between the read and the lock is
    rebuilt before the lock (fewer than 20 left for under it); an empty or short results download is a failed
    download (nothing booked, no try used, the batch and its reservation kept, three in a row pause, all collected
    once downloads work), and the same short file three times in a row settles with the missing request booked at
    its reserved worst case; refusal waves count only fresh refusals, and three photos the model always declines
    pause a run, or a pilot, at most once.
  - `tests/round13.test.mjs`: the round-13 cases: `undo_remove` and its dry run take plain read locks only before the
    lock, then every lock at once with NOWAIT for at most 3 s, nothing asked for after it; one batch whose results
    never come down after the backlog drained (at most one note, no pause, new photos carry on; round 20: after 26
    hours the job pauses on its held photos and a resume lets them go with no try used), failures across two batches (one pause, then never again for those two); a 400 usage
    limit (an honest reason on the POST and the test call); `retry_soft_failures`; an open whose reply was lost and
    nothing POSTed (photos back after the short look); slow images while the request is unproved (the test call is
    still made); the state counts (described and given up at most hourly, the claim read in the index's order); the
    setup dry run's `, skipping` NOTICEs (each kind named in step 5); and the undo_descriptions refusal after an app
    edit (it says so, keeps nothing, goes through when run again).
  - `tests/round14.test.mjs`: the round-14 cases: under the setup's exclusive lock no row of `companycam_photos` is
    read before section 10, which reads each table once (first apply and unchanged re-run, the newest Perch photo
    an old row holding a CompanyCam CDN link); the Gemini copy comes before the lock and both `_ai_todo` indexes after
    COMMIT (11a); a caption edited to break the text rules after 2b-pre's read stops the setup before its COMMIT; the
    claim's marked photo comes from the queue; `CREATE INDEX CONCURRENTLY` cannot run in a query of many statements;
    `undo_descriptions` compares only the rows it writes (an app edit of another row during it no longer stops it;
    step 17 says how long app writes wait); several short results files at once never pause before any could settle;
    a set-aside batch whose own file is short settles (its answers stored, only the missing photo sent again); a
    `pending` row whose only candidate ended unreadable is adopted after 26 hours and later deleted, booked; a row
    that waited on such a batch and is given up is booked; a 404 to a delete from another key keeps the row to delete
    and pauses (the right key back deletes it; `abandon_unseen` gives it up by hand), from the same key it is gone.
  - `tests/round15.test.mjs`: the round-15 cases: an old Perch row holding a CompanyCam CDN link is mapped to its
    CompanyCam photo before the lock (`photo_ai_ppcc`, refreshed with the hourly counts), and the claim reads that
    map by primary key and no CompanyCam row (it read every one, per such photo, before); a stale mapping is never
    used; the map and its fill are reachable by no app role and `undo_remove` drops them; a run claim counts the
    waiting photos only up to `min_n`; `undo_descriptions` writes Perch last; two lost POST replies 5 minutes apart,
    neither batch readable: each row adopts its own batch, both are deleted at Anthropic and booked; two batches no
    pass can tell apart are deleted at Anthropic before the row is given up (a failed delete keeps it waiting); a
    retrieve that fails for good is set aside after 26 hours like a failed download; the SDK's own retrieve inside a
    results read is cut off at the pass's budget; section 11 ANALYZEs both photo tables; the "busy for 3 s" messages
    name an autovacuum; the PostgreSQL 17 gate calls every granted RPC.
  - `tests/round16.test.mjs`: after a refusal wave, the marked photos the model refuses again come back one per batch
    once nothing fresh is waiting and are given up with no new pause (only the wave pauses, at 40 and 60 photos): a
    marked photo is never a first answer for the run's check (before, every ten of them paused the run again).
  - `tests/round17.test.mjs`: one pass with three ended batches whose downloads each fail once (500, a dropped
    connection, 500) does not pause, a pass of 429s counts nothing, and the next pass downloads all three; a real
    outage over 40 minutes (passes 10 minutes apart) pauses exactly once, at 4 passes over 30 minutes, with the
    honest reason, and a resume then collects everything with nothing sent twice; an hour of 429s never pauses and
    counts nothing; `photo_ai_batch_collect` writes a Perch row by its primary key (uuid to uuid; an id that is not a
    plain uuid matches nothing and never fails the cast). The harness's `passMinutes` (and the tests' clock helpers)
    move the run's pass times (`dl_run_at`) back as the clock runs on.
  - `tests/round20.test.mjs` (round 20, the held-photos rule): H1-H4 are the eleventh verifier's probes M1-M4 and
    the endless results 429 made permanent: a pending row adopted late with new photos right after (results 500 for
    ever), results 429 for ever, retrieve 500 for ever with batches made close together, results 500 for ever with
    the last two batches ending 0 or 15 minutes apart. Each fails the moment any photo is sent a second time with no
    resume, and asserts that the job ends paused and sends nothing while paused (all failed on round 19, 5d04d4e).
    H5: a resume inside a batch's watch keeps its photos; past it the job pauses on them (`held: 5 photos ...`), stays
    paused with nothing sent; the admin resume lets them go with no try used, they are sent once more and described,
    and the row is kept (`released_at` set).
  - `tests/round21.test.mjs` (round 21, the held rule for lost rows): L1 and L2 are the twelfth round's money probes
    P1 and P2 made permanent: a lost upload reply plus a second batch of the same size made a minute later with
    results 500 for ever (the row is given up after 26 hours, both batches deleted, booked), and a lost upload reply
    whose batch the key in use cannot see (lost after 30 minutes). Each fails the moment any photo is sent a second
    time with no resume, and asserts the job ends paused on `held:` and sends nothing while paused (both failed on
    round 20, ac247b7, at 26.0 h). L3: a resume while the lost row is still watched keeps its photos; past the watch
    the job pauses; the admin resume lets them go with no try used, they are sent once more and described, and the
    row is kept (`released_at` set).
- Round 15: **`npm run gate:pg17`** (`tests/pg17_gate.mjs`, permanent) starts a real PostgreSQL 17 (the
  `embedded-postgres` dev dependency, a temporary folder, port 54391 or `PG17_PORT`, `shared_buffers` 224MB), seeds a
  live-sized fake database (66,576 CompanyCam rows at live row widths, 473 Perch rows in storage, 12 old Perch rows
  holding only a CompanyCam CDN link), applies `photo_describe.sql` and then calls **every RPC the setup grants to
  `service_role`** through the dry run, the pilot, five run passes and the time after the backlog, each in its own
  transaction as `service_role` with `statement_timeout = 8s`. It fails if any call errors, takes over **2 s** there,
  or would take over 8 s on live (scaled by the whole-table hash timed on live, at least x3.8), if a run claim reads
  more than 1,000 CompanyCam rows in full scans, if a collect reads `project_photos` in full (round 17: it reads
  each Perch row by its primary key; `collect_pp_seq` in its output, 0 for each collect), or if a granted RPC is
  never called (`tests/round15.test.mjs` G1).
  It deletes its folder and stops its server at the end. Round 15's run: 89 calls, the slowest 0.63 s there (a pilot
  collect of 198, about 2.4 s on live); claims 0.13-0.14 s (pilot, about 0.5 s on live); a run claim after the
  backlog reads no CompanyCam row in a full scan. Round 17's run: 89 calls, the slowest 0.64 s there (the same pilot
  collect, about 2.4 s on live), every collect 0 Perch rows read in full scans (a 150-photo run collect read 73,050
  before: 150 x 487). Run it after any change to `sql/src/`; it takes about 3 minutes.
- `python -X utf8 -I tests/fixtures/make_fixtures.py scan_gps tests/fixtures/scan_gps.jpg` remakes the clean photo
  with "GPS" in its image data, if it is ever lost.
- `node sql/gen.mjs` regenerates every SQL file, both repo SQL files, `prompt.txt` and `choices.json` from the code.
  Run it after any change to `api/_describe_choices.js`, the prompt or `sql/src/`.
- `node --import ./tests/lib/register.mjs tests/lockwin.mjs .` (not part of `npm test`) measures how long the setup
  holds its lock, section by section, on a stand-in the size of live (fake rows), scaled to live by a whole-table
  hash timed there. Round 9: under 3 seconds (2.3 and 2.8 in two measurements; about 12 before); round 10: 2.9 and 2.8.
  Round 11: four runs on the same stand-in (the first apply, then every row described and three re-runs: unchanged,
  a list change, a word change every stored sentence uses); the exclusive lock held 2.0, 0.7, 1.0 and 2.5 seconds.
  Round 12 (both tables read in full before the lock, 2b-catch-up, every lock at once with NOWAIT): 1.6, 0.8, 1.1
  and 2.5 seconds (step 5 has the table). These are warm times: the stand-in's tables are always in memory, and on
  live the cold first read (4.8 s) now comes before the lock.
- `node --import ./tests/lib/register.mjs tests/lockwin_undo.mjs .` (round 13; not part of `npm test`) measures the
  same way how long `photo_describe_undo_remove.sql` and its dry run hold their locks (step 18 has the figures).
