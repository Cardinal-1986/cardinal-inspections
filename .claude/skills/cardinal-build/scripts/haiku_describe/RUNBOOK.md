# Haiku photo descriptions - runbook

Theo, 5 Dec 2026: "Can you just do haiku?" This job has Claude Haiku sort every job photo into a few closed choices,
and code turns those choices into one plain sentence, so Perch's Ask box can find "the front brick wall before
February 10". It covers the CompanyCam mirror (66,488 photos) and Perch's own photos (452). After that, it keeps up
with new photos.

**Since review round 7 the model writes no text at all.** It answers only by picking codes from fixed lists (what the
photo is of, how it was taken, the stage of the work, where on the house, people, weather, and lists of parts,
materials, colours, damage and equipment: 158 codes). The answer format Anthropic enforces has no free string
anywhere. The sentence is built from fixed words, for example:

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
Anthropic SDK (`@anthropic-ai/sdk`, the same package the CRM assistant uses):
- no job name, address, client, date, place or link;
- GPS, camera and other hidden data are stripped from every image first: only the parts that draw the picture are
  kept (an allow-list), and a check of the file's structure refuses anything else. That check never searches the
  compressed image data, where words like "GPS" turn up by chance in about one photo in a hundred;
- no image over 5 MB as base64, and no single batch upload over 64 MB (the rest wait for the next pass, no try used).

**Which copy of each photo.** The job tries, in this order, until one gives a usable picture:
1. our own copy in storage, `cc/<id>.jpg` (none exist yet: measured 5 Dec, 0 objects);
2. the Studio copy, `studio/<id>.jpg`, but only when its long edge is at least 1000 px (24,698 of the 60,503 Studio
   copies; the other 35,730 are 240-558 px thumbnails, too small to judge a roof by);
3. the CompanyCam CDN (about 1024 px), but only until `photo_ai_state.cdn_until`, 5 Jan 2027, when the CompanyCam
   plan ends.

Perch photos use their own storage: the 1600 px display copy, never the full-size original in `orig/`. A photo with no
source left is given up as `no source`. After 5 Jan 2027 that is every CompanyCam photo still waiting that has neither a
`cc/` copy nor a large Studio copy: copying the photos into `cc/` before then (the CompanyCam exit plan) and then running
`photo_describe_retry_no_source.sql` brings them back.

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

**What it costs.** About $12-16 for everything, under the **$30 lifetime cap** (the database refuses a cap above $30).
Before round 7 the estimate was about $9. Per photo, at Message Batches' half price:
- the closed lists go with every photo as the answer format: about 1,500 text tokens (prompt + format), up from about
  1,300 with the old free-text format;
- the answer: about 110 tokens of codes, up from about 90 (eleven fields instead of a sentence and tags);
- the image: a 1024 px CDN copy is about 1,040 tokens, as before; a 1600 px Studio copy about 2,500; a very large one
  is capped at about 4,800 (the API shrinks it to 2576 px on its long side). **This is most of the rise**: about
  24,700 photos now go as their larger Studio copy.

That is about $0.00015 a photo from the CDN (about $10 if every photo went that way) and $0.00023-0.00034 from a large
Studio copy (about $2-5 more over those photos). The pilot measures the real cost per photo and prices the rest from
it.

**Prompt caching.** The fixed prompt carries a cache mark (`photo_ai_state.cache_ttl`: '5m' by default, '1h' or
'off'). A cache write costs 1.25 times the normal input price (2 times for '1h'), a read 0.1 times. If the prompt and
format are cached, that can save up to about $4.5 over the backlog. Two cautions: Haiku 5.5 caches nothing under
512 tokens, and the prompt alone is about 300; whether the answer format counts toward the cached part is not
documented. If nothing caches, nothing is charged for it either. The pilot report shows `prompt_cache` (read and
write tokens, hit rate): with no reads at all, set `cache_ttl = 'off'` (SQL, Theo's word) and nothing changes.

The job checks the cap before every batch (the worst case of each request, cache write included). After the pilot it
also checks the projected total, and it pauses itself if either would pass the cap.

**What happens to an answer.**
- A valid answer: the route builds the sentence, the database checks the choices, builds the sentence itself, and
  stores it only if the two are the same.
- An answer outside the lists or cut off (`malformed`, `cut off`): the format makes this impossible short of a bug;
  the photo is sent once more, the same request.
- A refusal by the model (`refused`): final for that photo, no retry.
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
   - Don't run it around 03:00 UTC (22:00 Eastern), when the CompanyCam mirror cron runs.
   - It takes a short lock on the two photo tables, a few seconds, and fails rather than waits if they are busy.
   - Before that DRY RUN error it must print two NOTICE lines and no other ERROR:
     - `self-test passed (...)`
     - `photo_describe checks passed`
   - The checks compare 246 sentences built by the database with the ones the route builds; any difference stops it.
   - Each run re-makes its own two CHECKs (`project_photos_ai_rules`, `companycam_photos_ai_rules`; it drops no
     other constraint) and checks them over every row. On a database that already holds descriptions (a run after a
     change to the lists or their words) it first rebuilds each stored sentence from that row's own stored choices
     with the current words, and prints `photo_describe: N stored sentence(s) rebuilt ...`. Nothing else in a row
     changes, and a July caption is never touched.
   - Because of those two `alter table ... drop constraint` lines, the repo's `MIGRATIONS.md` (generated) marks
     `photo_describe.sql` and its dry run **DESTRUCTIVE**. They delete no row and drop nothing else: both CHECKs are
     added back, and validated, in the same transaction.
   - If it stops with `photo_describe: N stored description(s) hold a model or a choice code these lists no longer
     have; nothing was changed`, the change removed or renamed a code (or a model) that stored rows still hold. Nothing
     changed (the error rolls everything back). Stop and tell Theo: those rows need undo level 1 first (H, steps 16-17), or a
     reviewed migration, before the new lists can go in.

   Show Theo those two lines.
6. **[Theo]** One word to run it, e.g. "run photo SQL".
   **[PC]** then runs `photo_describe.sql`, the same text ending in COMMIT. It prints the same two lines.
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
   2. **One test call.** A normal call (about $0.0003) proves the request shape. Right before it, the job checks
      again, under a lock, that it is still in the same mode and within the cap, so a pause or "off" given while
      it was reading images always wins.
      - If Anthropic cannot process that photo's image, the photo is set aside and the next one is tried, up to 3.
        Once one passes, the ones set aside are given up (`image unreadable`).
      - If all 3 are refused for their image, nothing proved the request, and three in a row is more likely the way
        the image is sent than three bad photos: none is given up, each goes back with no try used (marked), nothing
        is sent, and the job **pauses** with `the first test call: each of the 3 photos tried was refused as an image
        Anthropic could not process ...`. A photo already put back once that is refused again on its own is given up.
      - Any other refusal (the model, the answer format, the key, the size of the request) **pauses** at once: the
        request itself is wrong, whatever the photo. **[PC]** reads the Vercel log line, fixes, resumes.
   3. **Pilot.** One batch of those 200 photos, about $0.04. It usually comes back within minutes, and at most within
      24 hours.
   4. **Gate.** The run starts only if all of these hold:
      - at least 95% of the answers Anthropic completed were stored (the format makes a well-formed answer the rule,
        so most of the rest are refusals);
      - at most 35% of the stored answers say `other` for what the photo is or how it was taken (the model could not
        tell: images too small or too dark, or lists that do not fit the photos);
      - at most 5% of the requests errored;
      - the **projected total** stays within $30. That is the money spent so far, plus every waiting photo times the
        measured cost per photo, plus the measured retry rate.

      Otherwise it pauses with the reason in plain words. The report is in `photo_ai_state.pilot_report`: photos,
      answered, stored, the parse rate, refused, malformed, image unreadable, the share of each "cannot tell"
      answer, the error rate, the cost and the cost per photo, and the prompt cache (read and write tokens, hit rate).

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
      answer, or a lost batch is still looked for, up to 26 hours) is never sent again meanwhile. So no photo is
      ever paid for twice.
    - Photos whose copies are all missing or can't be read use one of their two tries (a project deleted at
      CompanyCam, a file removed). A photo with no copy to try at all is given up at once as `no source`.
    - **Unless the image host is the problem.** The host is blamed only when a pass reaches 10 or more photos on it
      (the CompanyCam image host, or Cardinal photo storage), half or more of them fail for good (403, 404, 400, a
      200 that is a web page, an empty file), at most 1 in 10 loaded, **and** up to 3 photos the job described
      before from that host do not load either (or none was described yet). Then those photos wait 15 minutes or
      more with **no try used** (a soft failure, below), nothing is sent, and the job pauses with `images: N of M
      from <host> answered 403` (or `came back as unsupported image`). Because they wait, a resume reaches other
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
      sent for the first time; each batch's ledger counts hold `first_answered` and `first_stored`). If fewer than
      half of those were stored, it pauses with `run: only N of M first answers in the latest batches were stored
      (most often: <rule>)`. Retries are not counted (a batch of only retries is skipped): they have their own limit
      of two tries. A resume starts the count afresh.
12. **[PC]** Twice a day while it runs, run `photo_describe_status.sql`. Check:
    - spent is rising by about $0.30-0.45 an hour, and the projection stays well under $30;
    - waiting is falling;
    - "gave up" stays small, under 1-2% (`no source` and `image unreadable` are counted apart);
    - "backing off" (photos waiting out a soft failure) stays small; the soft-failure table says why;
    - no batch is stuck in `pending` or `collecting` for more than an hour.

    The job sorts out stuck batches itself:
    - A batch upload that got no clear answer (no reply, a timeout, a 5xx or 529) leaves its ledger row `pending`
      with its photos. After 2 minutes the job lists the batches at Anthropic and finds this row's batch by the
      ledger id that every request's `custom_id` carries (`-l<id>`), never by its size.
    - After 30 minutes with no batch found (the list could be read, and no batch that might be this one, same size
      and made near the same time, is still running), the row is closed as lost. Its photos **stay with it** while
      the job keeps looking for it, 26 hours: a batch that turns up later is adopted, its answers are used and it is
      deleted. After 26 hours the photos go back with no try used.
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
13. **[PC]** When "waiting", "backing off" and "watching" all reach 0, tell Theo (a few photos backing off can take
    some hours to finish or give up; the photos of a lost batch are not counted as waiting while it is watched, up to
    26 hours):
    - the total spent;
    - how many photos were described, and how many gave up (with the rule counts, `no source` apart).

    Ask works on CompanyCam photos at once: perch 21's `find_photos` already reads `ai_description`. Perch photos need
    the small follow-up build, (E) in perch 21's args (`args21.haiku.json`, in the private build folder).

    **The CDN date.** From `cdn_until` (5 Jan 2027) the job no longer reads the CompanyCam CDN. If the backlog is not
    done by then, the CompanyCam photos with no `cc/` copy and no large Studio copy are given up as `no source`.
    Once the CompanyCam exit has copied them into storage as `cc/<id>.jpg`, **[PC]** runs
    `photo_describe_retry_no_source.sql` (dry run first, Theo's word) and they are queued again with two fresh tries.

## F. Every day after that

14. **[Auto]** The same cron keeps going. Two things bring in new photos:
    - the 03:00 UTC CompanyCam mirror top-up (until the CompanyCam plan ends);
    - new Perch photos.

    They are described once 25 are waiting, or once the oldest has waited 2 hours. Typically that is within 2 hours,
    at about $0.02-0.03 per 100 photos. Nothing for anyone to do.
15. **[PC]** Once a week, run `photo_describe_status.sql`. The $30 cap is **lifetime**: after the backlog (about
    $12-16) there is about $14-18 left, roughly 60,000 more photos, which is years at today's pace. When the cap is
    reached, the job pauses with a "cap:" reason. Raising the cap past $30 needs a reviewed SQL change and Theo's word.

## G. Pause, resume, switch off

Use the SQL files. They work at once, and each has a `.dryrun.sql` that changes nothing.

| What | File | Effect |
|---|---|---|
| Pause | `photo_describe_pause.sql` | No new batch. Batches already at Anthropic are still collected and stored (cents), then deleted there. Works from off as well. |
| Resume | `photo_describe_resume.sql` | Back to what it was doing (dry run, pilot or run). After a failed pilot that is a **new pilot**, never the full run. |
| Go | `photo_describe_go_full.sql` | Full run now (after a pilot that waited for "go"). |
| Stop after checks | `photo_describe_stop_after_checks.sql` | Pause after the dry run and after the pilot, for a look. |
| Off | `photo_describe_off.sql` | Sends and collects nothing. It still deletes at Anthropic each batch whose answers are already stored (free). Batches in flight are not read: to have them collected and deleted, pause instead. Their photos stay with them, so they are never sent twice. |
| Abandon unseen | `photo_describe_abandon_unseen.sql` | Only after `Anthropic cannot see a batch this job sent` when the key that sent it is never coming back: closes those batches as gone (reserved amount counted as spent), photos back with no try used. Then resume. |
| Retry no source | `photo_describe_retry_no_source.sql` | Queues again, with two fresh tries, the photos given up as `no source` (after `cc/` copies were made). |
| Retry image unreadable | `photo_describe_retry_image_unreadable.sql` | Queues again, with two fresh tries, the photos given up as `image unreadable` (after a fix to the way images are sent). Nothing was billed for them. Any still refused are given up again on their own, or, many at once, go back with no try used and pause the job. |

- A switch always wins over a pass that is already running: the job changes its own mode only from the mode it
  started the pass in, checked under a lock, and reads "stop after checks" at the moment it would move on.
- **[Theo] or Joan** can also pause, resume or read the status while signed in. Send POST `/api/photo-describe` with
  `{"action":"pause"|"resume"|"status"}`. Only admins can do this. If the mode changed between reading and
  switching, nothing is changed and the reply carries a `note` saying so: look at the mode and ask again.
- **[PC]** A Vercel env `PHOTO_DESCRIBE_OFF=1` is the hard stop: with it a pass does nothing at all, not even the
  delete. Vercel only reads env changes on the next deploy, so the SQL `off` is the quick way.

## H. Undo

16. **[PC]** Run `photo_describe_pause.sql`. Wait until `photo_describe_status.sql` shows `in_flight`, `to_delete`
    and `watching` all 0 (a paused job still collects, looks for lost batches and deletes). In flight and to delete
    clear in one or two passes. `watching` counts batches given up as lost (their upload got no reply and none was
    found): the job keeps looking for each for 26 hours, so one that turns up late is still collected and deleted;
    wait those hours out. Then run `photo_describe_off.sql`.
17. **[PC]** Run `photo_describe_undo_descriptions.dryrun.sql` and show Theo the line
    `undo_descriptions checks passed`. **[Theo]** says yes. **[PC]** runs `photo_describe_undo_descriptions.sql`.
    That:
    - clears every description and every set of choices the job wrote, on both tables;
    - puts the 107 July Gemini captions back exactly;
    - empties the queue;
    - clears the sample answers kept in the batch ledger (`photo_ai_batches.samples`); the costs and counts stay;
    - changes nothing else. A check proves this.
18. **[Theo] (only to remove it completely)** Say yes.
    **[PC]** runs `photo_describe_undo_remove.dryrun.sql`, then `photo_describe_undo_remove.sql`. That removes the
    columns, tables, functions, trigger, CHECKs and the choice lists (`photo_ai_vocab`). `photo_ai_gemini_backup` is
    kept until someone drops it by hand.
    - It refuses while any batch may still be at Anthropic - sent and not collected, collected and not deleted
      there yet, `pending` (its upload got no reply: a batch may exist with no id written down yet), or a lost one
      still watched (26 hours) - and names each one (`batches still at Anthropic, not deleted there yet:
      msgbatch_... (ledger N, status)`, `no batch id yet (ledger N, pending)`, `a lost batch still looked for (ledger
      N, ...)`), so no batch is ever forgotten. Then: `photo_describe_pause.sql` (it works from off), wait as in
      step 16 (nothing is written back: the queue is empty after step 17), `photo_describe_off.sql`, step 17 again,
      and this step again.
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
| `the first test call was refused (HTTP 4xx ...)` | The key cannot use `claude-haiku-5-5`, or the request shape changed (with `: the request itself is wrong, not an image` for a 400). | [PC] read the Vercel log line, fix, resume. |
| `the first test call: each of the 3 photos tried was refused as an image Anthropic could not process ...` | Three photos in a row refused for their image, and no call passed to prove the request: more likely the way the image is sent (a build or a change at Anthropic) than three bad photos. They went back with no try used (the reason gives the counts; one refused before is given up). Nothing was sent. | [PC] read the Vercel log; check the image part of the request (new build if needed); resume. The resume tries photos never refused first; each marked photo comes back later on its own and is given up if refused again. If the same pause comes back at once with new photos, it is the request: fix before resuming again. |
| `run batch: N of M requests errored, expired or were canceled (...); in this batch ...` | Anthropic trouble (overloaded, outage). The photos counted went back with no try used; the reason says how many, and how many of the batch were given up for their own reasons. | [PC] check the Anthropic status page and the Vercel log; resume when it is over. |
| `run batch: N of M requests were refused as invalid (K request error, J image unreadable). So many at once ...` | Many requests of one kind refused as invalid in one batch: the request itself may be wrong (a change at Anthropic, or a bug, for instance in the way the images are sent). Those photos went back with no try used (the reason ends with the collector's counts). | [PC] read the Vercel log. Resume: each comes back in a later batch on its own and is given up if refused again, with no new pause. If the next batches are refused as invalid too: fix (new build), resume; after a fix, `photo_describe_retry_image_unreadable.sql` queues again any given up as `image unreadable` meanwhile. |
| `pilot: only N of M answers were stored (most often: <rule>)` | Many refusals, or answers outside the lists (a bug or a change in the format). | [PC] status.sql: which rule; fix (new build), resume. The resume sends a **new pilot** of photos not tried yet (about $0.04); the run starts only if that one passes. |
| `pilot: N of M answers could not tell what the photo is (view or subject other)` | The images are too small or dark, or the lists do not fit these photos. | [PC] status.sql: the code counts and the samples; tell Theo; adjust the lists (new build, `npm run gen`), resume (a new pilot). |
| `pilot: N of M requests errored` | Anthropic trouble during the pilot. | [PC] resume when it is over (a new pilot). |
| `run: only N of M first answers in the latest batches were stored (most often: <rule>)` | Mid-run, most first answers (retries are not counted) were not stored: a model change, or a bug. | [PC] status.sql: which rule and the samples; tell Theo; fix (new build) if needed, resume. The count starts afresh. |
| `images: N of M from the CompanyCam image host answered 403` (or 404, 400, `came back as unsupported image`) / `... from Cardinal photo storage ...` | The image host refused or changed for almost every photo of a pass, and a photo described before does not load either (a storage policy, a CDN or firewall change, a sign-in page). Nothing was sent; the failed photos wait 15 minutes or more with no try used. | [PC] open one image link by hand (or check the storage bucket); when it loads again, resume. A resume reaches other photos first. |
| `pilot: projected total $X passes the $30 cap` / `projected total ...` | It would cost more than $30. | [PC] tell Theo the measured cost per photo. |
| `cap: spent ... would pass the $30 cap` | The lifetime cap is reached. | [Theo] decides; a cap above $30 needs a reviewed SQL change. |
| `Anthropic refused the batch (HTTP 413 ...)` | A batch is too big (the job keeps each upload under 64 MB, so this should not happen). | [PC] `update photo_ai_state set batch_n = 75` (SQL, Theo's word), resume. |
| `Anthropic refused the batch (HTTP 400 / 401 / 403 / 404 ...)` | Anthropic said no to the upload, so no batch was made; the photos went back unused. (A 429, too many requests, does not pause: the next pass tries again.) | [PC] read the Vercel log line (code and a short message only), fix, resume. |
| `Anthropic cannot see a batch this job sent (HTTP 404 ...)` | The Anthropic key in Vercel is not the one that sent the batch (its `key_tag` differs): another workspace's key, or it was changed. Nothing was booked and no try was used; the photos stay with the batch. (A 404 to the same key, or past 29 days, never pauses: that batch is gone and is closed by itself.) | [Theo] put back the key that sent it (Vercel, Production, redeploy); then [PC] `photo_describe_resume.sql`. The batch is collected on the next pass. Only if that key is gone for good: [PC] `photo_describe_abandon_unseen.sql` (dry run first, Theo's word), then resume. |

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
    only in its last statement, and runs clean to its DRY RUN error leaving nothing behind.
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
- `python -X utf8 -I tests/fixtures/make_fixtures.py scan_gps tests/fixtures/scan_gps.jpg` remakes the clean photo
  with "GPS" in its image data, if it is ever lost.
- `node sql/gen.mjs` regenerates every SQL file, both repo SQL files, `prompt.txt` and `choices.json` from the code.
  Run it after any change to `api/_describe_choices.js`, the prompt or `sql/src/`.
