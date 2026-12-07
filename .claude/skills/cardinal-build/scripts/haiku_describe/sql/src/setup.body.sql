-- photo_describe.sql - Claude Haiku photo descriptions for Perch 'Ask' (api/photo-describe.js).
-- Written 5 Dec 2026 (round 7: closed choices, no model text). Runs ONLY after Theo has seen the dry run
-- (photo_describe.dryrun.sql: this same text up to the line before this file's COMMIT; where this file then has
-- COMMIT and the short VALIDATE transaction (11), the dry run has an error that says DRY RUN and ROLLBACK) and said
-- yes in chat. Do not run near 03:00 UTC (the CompanyCam mirror cron).
--
-- What it adds. Additive only: no existing column, row, policy or index is changed or removed. Run AGAIN (after a
-- list change), it also rebuilds each sentence the job stored from that row's own stored choices with the current
-- words, and re-makes its own two CHECKs, which section 11 then validates over every row (2b); nothing else in a
-- photo row changes. Run again with the lists unchanged, it keeps both CHECKs as they are and reads no stored row.
--   1. Description columns. project_photos + ai_description, ai_choices, ai_model, ai_described_at;
--      companycam_photos + ai_choices, ai_model (ai_description and ai_captioned_at already exist).
--      ai_choices holds the model's answer: closed choices only (view, stage, parts, materials, colours, conditions,
--      where, equipment, people, weather, subject - codes from fixed lists). ai_description is ONE sentence built
--      from those choices with fixed words; the model writes no text at all.
--      The job's code writes photos only through photo_ai_batch_collect(), which writes only these columns.
--      What guards them is this database: the CHECKs in 2 (they hold for every writer) and that one writer
--      function, which builds the sentence itself. The route itself holds the service-role key, which can write any
--      column of any table: a bug in the route could write elsewhere, but could not store a description that
--      breaks the CHECKs.
--   2. A CHECK on each table (both made from one rule text, 2b). Any stored description: no digits, never the words Insurance or Retail (any case,
--      looked for in its letters alone), printable ASCII only, 3-600 characters. One written by the job (ai_model
--      set) also: ai_model is a model the job prices (photo_ai_models, from PRICES in api/_describe.js), its choices are each in
--      their list (in list order, each once, within the most kept), and the description is EXACTLY
--      photo_ai_sentence(ai_choices) - the sentence this database builds from the choices with the same fixed words
--      as the route (both generated from api/_describe_choices.js).
--   3. photo_ai_gemini_backup: a copy of the 107 July Gemini sample captions, so undo can put them back.
--   4. photo_ai_vocab: every code with its list and its words (generated from api/_describe_choices.js), for search.
--   5. trigger project_photos_ai_guard: a signed-in app session can never set the ai_* columns.
--   6. The job's own tables, all service_role only: photo_ai_state (one row: mode, the $30 cap),
--      photo_ai_batches (the ledger of every Anthropic batch and its measured cost), photo_ai_queue
--      (which photo is in which batch, attempts, why an answer was not stored, soft failures and the
--      wait before the next try), and (round 15) photo_ai_ppcc (an old Perch row holding a CompanyCam CDN link -> that
--      CompanyCam photo, ids only, 2d).
--   7. Views photo_ai_work_pp and photo_ai_work_cc (one per photo table) and photo_ai_work (the two together): the
--      photos still waiting for a description.
--   8. Functions photo_ai_*: the only way the job reads and writes any of this. EXECUTE for service_role
--      only - not anon, not authenticated, not public. The list helpers and the sentence builder are pure
--      (immutable) functions the CHECKs call.
-- Locks. Four parts: only the second (the exclusive lock) holds the app's reads, and only the second and, briefly, the
-- third (11a, round 14) its photo writes:
--   before the lock: 2a (the pure list functions, which read no photo table); 2b-pre's full read of both photo tables
--     (round 12: the early check of the rows with no model; round 14: it does NOT leave companycam_photos in memory on
--     live, see 2b-pre); 2c (round 14: the copy of the July Gemini captions, which reads all of companycam_photos); 2d
--     (round 15: the map of the old Perch rows that hold a CompanyCam CDN link, photo_ai_ppcc); and,
--     on a run AFTER a list change, the reading and rebuilding of the sentences the job stored (2b-pre), then rounds
--     that read and rebuild the rows described or changed since (2b-catch-up, until fewer than 20 are left). Plain
--     reads and row writes: the app, Perch, the CompanyCam mirror and the copy job go on as normal (a rebuilt row stays
--     locked for writes until COMMIT).
--   the exclusive lock (0 to 10), held to COMMIT. Section 0 takes EVERY lock the rest of the file needs on a table or
--     view that already exists - ACCESS EXCLUSIVE on project_photos, companycam_photos and the job's own tables and
--     views, a plain read lock on studio_photos and storage.objects - in one statement, all at once or none (round 12).
--     Each try asks for each lock with NOWAIT: a try that cannot have them all at once holds none of them and leaves
--     no request waiting, so nobody ever queues behind this file; it tries again 0.1-0.2 s later, for at most 3 s (10 s
--     while an app write waits on a row this run rebuilt, see section 0), and then the whole file fails and nothing
--     changes. After section 0 no statement asks for a lock it does not hold.
--     Holding it: every read and write of a photo (and every pass of the job) waits. Each statement under it may run
--     at most 30 s (statement_timeout) or the file fails and lets go. Under it now: the columns, the two CHECKs added
--     NOT VALID (no row is read for that; NOT VALID CHECKs still hold every new write), the job's tables and functions,
--     the self-test and section 10's checks. Round 14: on a first apply or an unchanged re-run the only read of a photo
--     table under it is section 10's one read of each (the Gemini copy is in 2c, before the lock; the _ai_todo indexes
--     in 11a, after COMMIT; 2b reads no photo row; the self-test claims Perch photos and asks for no image sources).
--     On a run that re-makes a CHECK, 2b also reads each table once for the late rows (the few written after
--     2b-catch-up's last round).
--     Round 14, measured on a REAL PostgreSQL 17 stand-in the size of live (66,576 CompanyCam rows in 3,790 pages, 487
--     Perch rows) with shared_buffers = 64MB, so that companycam_photos is larger than a quarter of shared_buffers as on
--     live and its full reads go through the small ring (r14/m14.mjs, three runs each, and r14/m14cd.mjs, one run each,
--     in the build's private copy), the exclusive lock HELD there, and on live (each full read of companycam_photos
--     left under it at the 0.5 s a full read took on live; the rest scaled by the whole-table hash timed on live, x3.8).
--     Round 18: live's shared_buffers is 224 MB (28,672 pages; round 17 misread it as 280 MB), and companycam_photos
--     (8,412 pages) is OVER a quarter of it (7,168 pages), so these figures are the expected holds on live:
--       the first apply (nothing described yet)                  0.10 s there, about 0.8 s on live (was 0.20 s there,
--                                                                 about 3 s on live: companycam_photos read 5 times in
--                                                                 full and once through an index under the lock);
--       a re-run, lists unchanged (every row described or none)   0.09 s there, about 0.7 s on live (was 0.10-0.12 s
--                                                                 there: up to twice in full and twice through an
--                                                                 index);
--       a re-run after a list change no stored sentence uses      0.10 s there, about 1.2 s on live (as before: two
--                                                                 full reads, 2b's late rows and section 10);
--       a re-run after a word change every stored sentence uses   0.17 s there, about 1.5 s on live (was 0.23 s there,
--                                                                 about 1.8 s; 67,063 rebuilt before the lock).
--     Those are warm times (the operating system still holds the table that 2b-pre read a moment before). If even
--     that cache has lost it, a read under the lock is a cold one: about 4 s on live (a cold full read there), so
--     about 4.5 s held on a first apply - still one read, where round 13 could pay for six.
--     Before round 11 a re-run on a described database held it for some 6 minutes.
--     Before the lock, on a re-run after a list change: about 7 minutes reading every stored row (about 14.5 minutes
--     when every one is rebuilt; each rebuilt row stays locked for writes until COMMIT; round 14 on the stand-in, 113
--     s and 228 s there, scaled x3.8; round 12 said 5.4 and 13.4 minutes from PGlite). About 1.5 s before the
--     first apply or an unchanged re-run (2a, the full read and the Gemini copy: 0.4 s on the stand-in), up to about
--     5 s if companycam_photos is cold; it holds up nobody.
--   after COMMIT, section 11a (round 14, its own transaction): the two _ai_todo indexes, built only when missing,
--     under a SHARE lock taken like section 0's (NOWAIT, all at once, at most 3 s, never queued): reads go on, photo
--     writes wait while companycam_photos is read and sorted (17 ms on the stand-in, about 0.5 s on live, up to about
--     4 s cold). Before round 14 they were built under the exclusive lock.
--   then section 11 (its own transaction): VALIDATE of both CHECKs over every row. It takes only a SHARE
--     UPDATE EXCLUSIVE lock: reads and writes of photos go on while it reads (about 7 minutes after a list change,
--     well under a second after the first apply), and they never queue behind it while it waits. A CHECK already
--     validated (kept) is skipped at once. Its own wait for that lock: at most 3 s per table. Round 15: then ANALYZE of
--     both photo tables under the same lock (no other lock asked for), so the planner knows the new ai_model column
--     (all null on a first apply: every photo waits) before the first pass; about 1 s on live.
-- The dry run (photo_describe.dryrun.sql) takes the same locks for the same time: run it in the same night window.
-- Run it at night all the same (06:00-09:00 UTC is quiet; never near 03:00 UTC, the mirror cron; and not while the
-- CompanyCam copy job is still writing). A run after a list change: pause the job first and wait for in_flight 0.

set local lock_timeout = '3s';
set local statement_timeout = '30min';   -- before the lock only; 30s once the lock is taken (section 0)

-- (2a comes first, before the lock: pure functions that read no photo table, and the check of the sentence
-- builder, so the photo tables are not held while they are made. Until COMMIT nobody else sees them.)
-- 2a. the lists, generated from api/_describe_choices.js (the route's own copy of them), the models the job prices
--     (generated from PRICES in api/_describe.js), and the sentence builder. Pure functions: the CHECKs call them, so
--     a list holds for good once this file has run. A list changed later needs this file run again: it replaces these
--     functions, then 2b-pre rebuilds every stored sentence with the new words, 2b re-makes both CHECKs, and section
--     11 validates them over every row (VALIDATE alone would not: a CHECK already validated is never checked again).
--@@LISTS@@

-- a code -> its fixed words ('' for a code that adds none); null for a code not in the list
create or replace function public.photo_ai_phrase(p_field text, p_code text)
returns text
language sql
immutable
parallel safe
set search_path = public, pg_temp
as $fn$
  select (public.photo_ai_phrases(p_field))[array_position(public.photo_ai_codes(p_field), p_code)]
$fn$;

-- 'a', 'a and b', 'a, b and c'
create or replace function public.photo_ai_join(p text[])
returns text
language sql
immutable
parallel safe
set search_path = public, pg_temp
as $fn$
  select case coalesce(cardinality(p), 0)
           when 0 then ''
           when 1 then p[1]
           else array_to_string(p[1:cardinality(p) - 1], ', ') || ' and ' || p[cardinality(p)] end
$fn$;

-- is c one stored answer: an object with exactly the fields, each single choice in its list, each list of choices
-- an array of codes from its list in list order, each once, at most its cap, and the "nothing here" code only alone
create or replace function public.photo_ai_choices_ok(c jsonb)
returns boolean
language plpgsql
immutable
parallel safe
set search_path = public, pg_temp
as $fn$
declare
  k text; v jsonb; n int; i int; pos int; prev int; v_none text;
begin
  if c is null or jsonb_typeof(c) <> 'object' then return false; end if;
  if (select array_agg(x order by x) from jsonb_object_keys(c) as x)
     is distinct from (select array_agg(x order by x) from unnest(public.photo_ai_fields('all')) as x) then
    return false;
  end if;
  foreach k in array public.photo_ai_fields('one') loop
    if jsonb_typeof(c->k) <> 'string' or array_position(public.photo_ai_codes(k), c->>k) is null then return false; end if;
  end loop;
  foreach k in array public.photo_ai_fields('many') loop
    v := c->k;
    if jsonb_typeof(v) <> 'array' then return false; end if;
    n := jsonb_array_length(v);
    if n > public.photo_ai_cap(k) then return false; end if;
    prev := 0;
    for i in 0 .. n - 1 loop
      if jsonb_typeof(v->i) <> 'string' then return false; end if;
      pos := array_position(public.photo_ai_codes(k), v->>i);
      if pos is null or pos <= prev then return false; end if;   -- a known code, in list order, each once
      prev := pos;
    end loop;
    v_none := public.photo_ai_none(k);
    if n > 1 and v_none is not null and v ? v_none then return false; end if;
  end loop;
  return true;
end
$fn$;

-- the stored sentence, built from one answer exactly as api/_describe_choices.js buildSentence() builds it:
--   <view>[ of <subject>][, <stage>]: may show <conditions>[ <where>]; <parts>; <colours> <materials>; with <equipment>; <people>; <weather>.
-- (round 22: 'may show' before the damage words; the stage and where phrases are all '' today)
-- null when c is not one stored answer (photo_ai_choices_ok)
create or replace function public.photo_ai_sentence(c jsonb)
returns text
language plpgsql
immutable
parallel safe
set search_path = public, pg_temp
as $fn$
declare
  v_subj text; v_stage text; v_where text; v_head text; v_w text;
  v_conds text[]; v_parts text[]; v_mats text[]; v_cols text[]; v_eq text[];
  v_cl text[] := '{}'; v_placed boolean;
begin
  if not public.photo_ai_choices_ok(c) then return null; end if;
  v_subj := public.photo_ai_phrase('subject', c->>'subject');
  v_stage := public.photo_ai_phrase('stage', c->>'stage');
  v_where := public.photo_ai_phrase('where', c->>'where');
  v_head := public.photo_ai_phrase('view', c->>'view')
            || case when v_subj <> '' then ' of ' || v_subj else '' end
            || case when v_stage <> '' then ', ' || v_stage else '' end;
  v_placed := v_where = '';
  v_conds := array(select public.photo_ai_phrase('conditions', t.x)
                     from jsonb_array_elements_text(c->'conditions') with ordinality as t(x, o)
                    where t.x <> public.photo_ai_none('conditions') order by t.o);
  if cardinality(v_conds) > 0 then
    v_cl := v_cl || ('may show ' || public.photo_ai_join(v_conds) || case when v_where <> '' then ' ' || v_where else '' end);
    v_placed := true;
  elsif c->'conditions' ? public.photo_ai_none('conditions') then
    v_cl := v_cl || public.photo_ai_phrase('conditions', public.photo_ai_none('conditions'));
  end if;
  v_parts := array(select public.photo_ai_phrase('parts', t.x)
                     from jsonb_array_elements_text(c->'parts') with ordinality as t(x, o) order by t.o);
  if cardinality(v_parts) > 0 then
    v_cl := v_cl || (public.photo_ai_join(v_parts) || case when v_placed then '' else ' ' || v_where end);
    v_placed := true;
  end if;
  if not v_placed then v_cl := v_cl || v_where; end if;
  v_mats := array(select public.photo_ai_phrase('materials', t.x)
                    from jsonb_array_elements_text(c->'materials') with ordinality as t(x, o) order by t.o);
  v_cols := array(select public.photo_ai_phrase('colours', t.x)
                    from jsonb_array_elements_text(c->'colours') with ordinality as t(x, o) order by t.o);
  if cardinality(v_mats) = 1 and cardinality(v_cols) > 0 then
    v_cl := v_cl || (public.photo_ai_join(v_cols) || ' ' || v_mats[1]);
  elsif cardinality(v_mats) > 1 and cardinality(v_cols) > 0 then
    v_cl := v_cl || (public.photo_ai_join(v_mats) || ' in ' || public.photo_ai_join(v_cols));
  elsif cardinality(v_mats) > 0 then
    v_cl := v_cl || public.photo_ai_join(v_mats);
  elsif cardinality(v_cols) > 0 then
    v_cl := v_cl || ('mostly ' || public.photo_ai_join(v_cols));
  end if;
  v_eq := array(select public.photo_ai_phrase('equipment', t.x)
                  from jsonb_array_elements_text(c->'equipment') with ordinality as t(x, o)
                 where public.photo_ai_phrase('equipment', t.x) <> '' order by t.o);
  if cardinality(v_eq) > 0 then v_cl := v_cl || ('with ' || public.photo_ai_join(v_eq)); end if;
  v_w := public.photo_ai_phrase('people', c->>'people');
  if v_w <> '' then v_cl := v_cl || v_w; end if;
  v_w := public.photo_ai_phrase('weather', c->>'weather');
  if v_w <> '' then v_cl := v_cl || v_w; end if;
  return v_head || case when cardinality(v_cl) > 0 then ': ' || array_to_string(v_cl, '; ') else '' end || '.';
end
$fn$;

-- 2a's check, before the lock: the sentence builder gives the same sentence as api/_describe_choices.js
-- buildSentence() for every case written out by gen.mjs from the route's own code (every code of every list at least
-- once), and refuses answers that are not one stored answer
do $sent$
declare v_c jsonb; v_x text;
begin
  for v_c, v_x in select v.c, v.x from (values
--@@SENTENCE_CASES@@
  ) as v(c, x) loop
    if public.photo_ai_sentence(v_c) is distinct from v_x then
      raise exception 'the sentence built here differs from the route''s for %: % / %', v_c, public.photo_ai_sentence(v_c), v_x;
    end if;
  end loop;
  for v_c in select v.c from (values
--@@BAD_CHOICES@@
  ) as v(c) loop
    if public.photo_ai_choices_ok(v_c) or public.photo_ai_sentence(v_c) is not null then
      raise exception 'an answer that is not one stored answer passed: %', v_c;
    end if;
  end loop;
end
$sent$;

-- 2b-pre. before the lock: the rule both CHECKs are made from, and, on a run after a list change, every sentence the
--     job stored, read and rebuilt here, where the app is not held up.
--     The rule (one text, both tables): any text in ai_description (the job's, or a July Gemini caption with ai_model
--     null): no digits, no Insurance / Retail in its letters, printable ASCII, 3-600 characters. What the job writes
--     (ai_model set): the model is one this job prices (photo_ai_models, generated from PRICES in api/_describe.js),
--     its choices are one stored answer and the description is exactly the sentence built from them. Choices only
--     with a model.
--     Each CHECK carries a mark (its COMMENT): a fingerprint of this rule text, of the list functions it calls (as 2a
--     just made them) and of its own definition. A CHECK with this run's mark is KEPT as it is: the lists did not
--     change, so every row it holds still passes, and no photo row is read. Any other CHECK (none yet, one made from
--     other lists or other words, or a weaker one of the same name) is RE-MADE in 2b, and first every row the job
--     described is read here:
--       1. a stored row whose model or choices the lists no longer hold (a code or a model removed or renamed) stops
--          the file here, naming the count, nothing changed: those rows need undo_descriptions, or a reviewed
--          migration, first;
--       2. a stored sentence that the current words build differently is rebuilt from the row's own stored choices
--          (photo_ai_sentence; nothing else in the row changes; a July caption, ai_model null, is never touched). A
--          row is rebuilt only if nobody wrote it since it was read (same xmin); one written since is a late row,
--          read and rebuilt by 2b-catch-up (or, the last few, under the lock in 2b). A rebuilt row stays locked for
--          writes until COMMIT.
--     Round 12: every run also reads both photo tables in full here, before the lock: the rows with no model (the July
--     captions) are held to the text rules here for a CHECK that is not kept valid (section 10 checks them again, under
--     the lock, in its one read of each table), and a table whose CHECK is kept is read all the same. Round 12 counted on
--     this read to bring the tables into memory for the reads under the lock. Round 14: on live it does not.
--     companycam_photos (8,412 pages) is larger than a quarter of live's 224 MB shared_buffers (7,168 of 28,672 pages),
--     so a full read goes through a small ring of recycled buffers and leaves the table out of shared buffers: each
--     later full read comes from the operating system's cache at best, from disk at worst (a full read of it took
--     about 0.5 s warm and about 4 s cold on live). So round 14 takes the reads out from under the lock instead: on a
--     first apply or an unchanged re-run the only read of a photo table under it is section 10's one read of each.
do $pre$
declare
  v_fp text; v_n int; v_chk boolean; v_rows bigint;
begin
  create temp table _pd_rule on commit drop as select $rule$
    (ai_description is null or (
       ai_description !~ '[0-9]'
       and lower(regexp_replace(ai_description, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
       and ai_description ~ '^[ -~]+$'
       and length(ai_description) between 3 and 600))
    and (ai_model is null or (
       ai_model = any(public.photo_ai_models())
       and public.photo_ai_choices_ok(ai_choices)
       and ai_description is not distinct from public.photo_ai_sentence(ai_choices)))
    and (ai_choices is null or ai_model is not null)$rule$::text as def, null::text as fp, null::xid as horizon;
  select md5(r.def || string_agg(pg_get_functiondef(p.oid), ' ' order by p.proname)) into v_fp
    from _pd_rule r cross join pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('photo_ai_fields', 'photo_ai_codes', 'photo_ai_phrases', 'photo_ai_cap', 'photo_ai_none',
                       'photo_ai_models', 'photo_ai_phrase', 'photo_ai_join', 'photo_ai_choices_ok', 'photo_ai_sentence')
   group by r.def;
  update _pd_rule set fp = v_fp;

  -- keep or re-make, per table; had_model (round 14): the table had ai_model before this run, so it may hold rows the
  -- job described (none on a first apply: 2b then has no late row to look for)
  create temp table _pd_plan on commit drop as
    select t.tbl, coalesce(k.keep, false) as keep, coalesce(k.valid, false) as valid,
           exists (select 1 from pg_attribute a where a.attrelid = ('public.' || t.tbl)::regclass and a.attname = 'ai_model'
                      and not a.attisdropped) as had_model
      from unnest(array['project_photos', 'companycam_photos']) as t(tbl)
      left join lateral (
        select obj_description(c.oid, 'pg_constraint') is not distinct from
                 'photo_describe rules ' || md5(v_fp || regexp_replace(pg_get_constraintdef(c.oid), ' NOT VALID$', '')) as keep,
               c.convalidated as valid
          from pg_constraint c
         where c.conrelid = ('public.' || t.tbl)::regclass and c.conname = t.tbl || '_ai_rules' and c.contype = 'c') k on true;

  -- every row the job described, for a CHECK to be re-made (none on a first run: the columns come in section 1). The
  -- horizon, taken first: every transaction that this read cannot see has an xid at or past it, so a row written
  -- after the read (a late row, 2b) carries an xmin at or past it too
  update _pd_rule set horizon = (pg_snapshot_xmin(pg_current_snapshot())::text::bigint % 4294967296)::text::xid;
  create temp table _pd_seen (tbl text, id text, xm text, m text, d text, s text) on commit drop;

  -- round 12: both photo tables read in full, every run, before the lock (see above): one pass over every row (no
  -- WHERE, and no index holds these columns, so it is a full scan; an index on ai_model would read part of a table
  -- only). It is also the early check of the rows with no model, for a CHECK that is not kept valid; a row written
  -- after the horizon is checked again under the lock (2b). Each branch names only columns that exist at that point:
  -- on a first apply companycam_photos has only ai_description (held to the text rules; no row has a model yet) and
  -- project_photos none of them (read for its size only).
  v_chk := not (select keep and valid from _pd_plan where tbl = 'project_photos');
  if exists (select 1 from pg_attribute where attrelid = 'public.project_photos'::regclass and attname = 'ai_model' and not attisdropped) then
    select count(*) filter (where v_chk and p.ai_model is null
                              and (p.ai_choices is not null
                                   or (p.ai_description is not null
                                       and not (p.ai_description !~ '[0-9]'
                                                and lower(regexp_replace(p.ai_description, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
                                                and p.ai_description ~ '^[ -~]+$' and length(p.ai_description) between 3 and 600)))),
           count(p.ai_description)
      into v_n, v_rows from public.project_photos p;
  else
    select 0, sum(age(p.xmin)) into v_n, v_rows from public.project_photos p;   -- xmin: from the table itself, never an index
  end if;
  if v_n > 0 then
    raise exception 'photo_describe: % photo row(s) with no model hold choices, or a description the text rules refuse; nothing was changed', v_n;
  end if;
  v_chk := not (select keep and valid from _pd_plan where tbl = 'companycam_photos');
  if exists (select 1 from pg_attribute where attrelid = 'public.companycam_photos'::regclass and attname = 'ai_model' and not attisdropped) then
    select count(*) filter (where v_chk and c.ai_model is null
                              and (c.ai_choices is not null
                                   or (c.ai_description is not null
                                       and not (c.ai_description !~ '[0-9]'
                                                and lower(regexp_replace(c.ai_description, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
                                                and c.ai_description ~ '^[ -~]+$' and length(c.ai_description) between 3 and 600)))),
           count(c.ai_description)
      into v_n, v_rows from public.companycam_photos c;
  else
    select count(*) filter (where v_chk and c.ai_description is not null
                              and not (c.ai_description !~ '[0-9]'
                                       and lower(regexp_replace(c.ai_description, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
                                       and c.ai_description ~ '^[ -~]+$' and length(c.ai_description) between 3 and 600)),
           count(c.ai_description)
      into v_n, v_rows from public.companycam_photos c;
  end if;
  if v_n > 0 then
    raise exception 'photo_describe: % photo row(s) with no model hold choices, or a description the text rules refuse; nothing was changed', v_n;
  end if;

  if not (select keep from _pd_plan where tbl = 'project_photos')
     and exists (select 1 from pg_attribute where attrelid = 'public.project_photos'::regclass and attname = 'ai_model' and not attisdropped) then
    insert into _pd_seen
      select 'project_photos', p.id::text, p.xmin::text, p.ai_model, p.ai_description, public.photo_ai_sentence(p.ai_choices)
        from public.project_photos p where p.ai_model is not null;
  end if;
  if not (select keep from _pd_plan where tbl = 'companycam_photos')
     and exists (select 1 from pg_attribute where attrelid = 'public.companycam_photos'::regclass and attname = 'ai_model' and not attisdropped) then
    insert into _pd_seen
      select 'companycam_photos', c.id, c.xmin::text, c.ai_model, c.ai_description, public.photo_ai_sentence(c.ai_choices)
        from public.companycam_photos c where c.ai_model is not null;
  end if;
  analyze _pd_seen;   -- (a temp table: the joins of 2b-catch-up and 2b plan from its real size)
  select count(*) into v_n from _pd_seen where s is null or not (m = any(public.photo_ai_models()));
  if v_n > 0 then
    raise exception 'photo_describe: % stored description(s) hold a model or a choice code these lists no longer have; nothing was changed. Take them back first (photo_describe_undo_descriptions.sql) or migrate them in a reviewed change, then run this file again', v_n;
  end if;
  select count(*) into v_n from _pd_seen
   where not (s !~ '[0-9]' and lower(regexp_replace(s, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
              and s ~ '^[ -~]+$' and length(s) between 3 and 600);
  if v_n > 0 then
    raise exception 'photo_describe: % stored description(s) would be rebuilt into a sentence the text rules refuse; nothing was changed. Fix the words in api/_describe_choices.js, generate again and run this file again', v_n;
  end if;

  -- rebuild the stale ones: each only if nobody wrote it since it was read (same xmin), and nothing but its sentence.
  -- r: the round (0 here; 2b-catch-up adds rounds 1, 2, ...), so each round marks only its own rows
  create temp table _pd_fix on commit drop as
    select s.tbl, s.id, s.xm, s.s, null::text as h, null::text as h2, false as done, 0 as r from _pd_seen s where s.d is distinct from s.s;
  -- (each table only when it has a row to rebuild: on a first run its columns do not exist yet)
  if exists (select 1 from _pd_fix where tbl = 'project_photos') then
    update _pd_fix f set h = md5((to_jsonb(p) - 'ai_description')::text)
      from public.project_photos p where f.tbl = 'project_photos' and f.r = 0 and p.id::text = f.id and p.xmin::text = f.xm;
    update public.project_photos p set ai_description = f.s
      from _pd_fix f where f.tbl = 'project_photos' and f.r = 0 and p.id::text = f.id and p.xmin::text = f.xm and f.h is not null;
    -- the ones this transaction wrote (xmin age 0), and that nothing but the sentence changed in them
    update _pd_fix f set done = true, h2 = md5((to_jsonb(p) - 'ai_description')::text)
      from public.project_photos p where f.tbl = 'project_photos' and f.r = 0 and p.id::text = f.id and age(p.xmin) = 0;
  end if;
  if exists (select 1 from _pd_fix where tbl = 'companycam_photos') then
    update _pd_fix f set h = md5((to_jsonb(c) - 'ai_description')::text)
      from public.companycam_photos c where f.tbl = 'companycam_photos' and f.r = 0 and c.id = f.id and c.xmin::text = f.xm;
    update public.companycam_photos c set ai_description = f.s
      from _pd_fix f where f.tbl = 'companycam_photos' and f.r = 0 and c.id = f.id and c.xmin::text = f.xm and f.h is not null;
    update _pd_fix f set done = true, h2 = md5((to_jsonb(c) - 'ai_description')::text)
      from public.companycam_photos c where f.tbl = 'companycam_photos' and f.r = 0 and c.id = f.id and age(c.xmin) = 0;
  end if;
  select count(*) into v_n from _pd_fix where done and h2 is distinct from h;
  if v_n > 0 then
    raise exception 'photo_describe: % rebuilt row(s) changed outside their sentence; nothing was changed', v_n;
  end if;
end
$pre$;

-- 2b-catch-up (round 12), still before the lock, only for a CHECK to be re-made: the rows the job described or changed
--     after 2b-pre (or the round before) read them - a batch collected meanwhile writes up to 150 at once - are read,
--     checked and rebuilt here the same way, round after round, until fewer than 20 are left. Those few are 2b's late
--     rows, under the lock. A job that keeps writing after 10 rounds stops the file (nothing changed): pause it, wait
--     for in_flight 0, run this file again. Each round reads the table once (no photo row is held for that).
do $catch$
declare
  v_round int := 0; v_n int; v_left int;
  v_pp boolean := not (select keep from _pd_plan where tbl = 'project_photos')
                  and exists (select 1 from pg_attribute where attrelid = 'public.project_photos'::regclass and attname = 'ai_model' and not attisdropped);
  v_cc boolean := not (select keep from _pd_plan where tbl = 'companycam_photos')
                  and exists (select 1 from pg_attribute where attrelid = 'public.companycam_photos'::regclass and attname = 'ai_model' and not attisdropped);
begin
  if not (v_pp or v_cc) then
    return;
  end if;
  create temp table _pd_new (tbl text, id text, xm text, m text, d text, s text) on commit drop;
  loop
    -- described, written by another transaction at or past the horizon, and not as last read (same xmin)
    truncate _pd_new;
    if v_pp then
      insert into _pd_new
        select 'project_photos', p.id::text, p.xmin::text, p.ai_model, p.ai_description, public.photo_ai_sentence(p.ai_choices)
          from public.project_photos p
         where p.ai_model is not null and age(p.xmin) <> 0 and age(p.xmin) <= age((select horizon from _pd_rule))
           and not exists (select 1 from _pd_seen v where v.tbl = 'project_photos' and v.id = p.id::text and v.xm = p.xmin::text);
    end if;
    if v_cc then
      insert into _pd_new
        select 'companycam_photos', c.id, c.xmin::text, c.ai_model, c.ai_description, public.photo_ai_sentence(c.ai_choices)
          from public.companycam_photos c
         where c.ai_model is not null and age(c.xmin) <> 0 and age(c.xmin) <= age((select horizon from _pd_rule))
           and not exists (select 1 from _pd_seen v where v.tbl = 'companycam_photos' and v.id = c.id and v.xm = c.xmin::text);
    end if;
    select count(*) into v_left from _pd_new;
    exit when v_left < 20;
    v_round := v_round + 1;
    if v_round > 10 then
      raise exception 'photo_describe: photos are still being described (% since the last read, after 10 rounds); nothing was changed. Pause the job (photo_describe_pause.sql), wait until photo_describe_status.sql shows in_flight 0, then run this file again', v_left;
    end if;
    select count(*) into v_n from _pd_new where s is null or not (m = any(public.photo_ai_models()));
    if v_n > 0 then
      raise exception 'photo_describe: % stored description(s) hold a model or a choice code these lists no longer have; nothing was changed. Take them back first (photo_describe_undo_descriptions.sql) or migrate them in a reviewed change, then run this file again', v_n;
    end if;
    select count(*) into v_n from _pd_new
     where not (s !~ '[0-9]' and lower(regexp_replace(s, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
                and s ~ '^[ -~]+$' and length(s) between 3 and 600);
    if v_n > 0 then
      raise exception 'photo_describe: % stored description(s) would be rebuilt into a sentence the text rules refuse; nothing was changed. Fix the words in api/_describe_choices.js, generate again and run this file again', v_n;
    end if;
    -- read now: as seen, with this xmin
    delete from _pd_seen v using _pd_new n where v.tbl = n.tbl and v.id = n.id;
    insert into _pd_seen select * from _pd_new;
    insert into _pd_fix (tbl, id, xm, s, h, h2, done, r)
      select n.tbl, n.id, n.xm, n.s, null, null, false, v_round from _pd_new n where n.d is distinct from n.s;
    if exists (select 1 from _pd_fix where tbl = 'project_photos' and r = v_round) then
      update _pd_fix f set h = md5((to_jsonb(p) - 'ai_description')::text)
        from public.project_photos p where f.tbl = 'project_photos' and f.r = v_round and p.id::text = f.id and p.xmin::text = f.xm;
      update public.project_photos p set ai_description = f.s
        from _pd_fix f where f.tbl = 'project_photos' and f.r = v_round and p.id::text = f.id and p.xmin::text = f.xm and f.h is not null;
      update _pd_fix f set done = true, h2 = md5((to_jsonb(p) - 'ai_description')::text)
        from public.project_photos p where f.tbl = 'project_photos' and f.r = v_round and p.id::text = f.id and age(p.xmin) = 0;
    end if;
    if exists (select 1 from _pd_fix where tbl = 'companycam_photos' and r = v_round) then
      update _pd_fix f set h = md5((to_jsonb(c) - 'ai_description')::text)
        from public.companycam_photos c where f.tbl = 'companycam_photos' and f.r = v_round and c.id = f.id and c.xmin::text = f.xm;
      update public.companycam_photos c set ai_description = f.s
        from _pd_fix f where f.tbl = 'companycam_photos' and f.r = v_round and c.id = f.id and c.xmin::text = f.xm and f.h is not null;
      update _pd_fix f set done = true, h2 = md5((to_jsonb(c) - 'ai_description')::text)
        from public.companycam_photos c where f.tbl = 'companycam_photos' and f.r = v_round and c.id = f.id and age(c.xmin) = 0;
    end if;
    select count(*) into v_n from _pd_fix where r = v_round and done and h2 is distinct from h;
    if v_n > 0 then
      raise exception 'photo_describe: % rebuilt row(s) changed outside their sentence; nothing was changed', v_n;
    end if;
  end loop;
end
$catch$;

-- 2c. (round 14) keep the July Gemini sample captions, before the lock: section 3's copy, moved out from under it (it
--     reads all of companycam_photos, 0.8 s on live). The 107 July rows never change, and a row copied already is
--     skipped. On a first apply companycam_photos has no ai_model yet, so every caption there is a July one. The
--     table is made here (seen by nobody until COMMIT); its row security and grants are set under the lock (3).
create table if not exists public.photo_ai_gemini_backup (
  id              text primary key,
  ai_description  text,
  ai_captioned_at timestamptz,
  saved_at        timestamptz not null default now()
);
do $gem$
begin
  if exists (select 1 from pg_attribute where attrelid = 'public.companycam_photos'::regclass and attname = 'ai_model' and not attisdropped) then
    insert into public.photo_ai_gemini_backup (id, ai_description, ai_captioned_at)
      select c.id, c.ai_description, c.ai_captioned_at from public.companycam_photos c
       where c.ai_description is not null and c.ai_model is null
    on conflict (id) do nothing;
  else
    insert into public.photo_ai_gemini_backup (id, ai_description, ai_captioned_at)
      select c.id, c.ai_description, c.ai_captioned_at from public.companycam_photos c
       where c.ai_description is not null
    on conflict (id) do nothing;
  end if;
end
$gem$;

-- 2d. (round 15) the old Perch rows that hold only a CompanyCam CDN link (12 on live, read-only count 6 Dec 2026), each
--     mapped to the CompanyCam photo whose link it holds, before the lock: photo_ai_claim reads this map by primary key,
--     one index lookup per item. Before round 15 the claim found each one with a join on the link that read all of
--     companycam_photos once per such item (1.4 s per item on live, read-only EXPLAIN ANALYZE, 6 Dec 2026): the dry
--     run's first claim and the run's first claim, which both hold such rows, would have hit every pass's 8 s
--     statement limit. photo_ai_ppcc_fill reads only those Perch rows, and companycam_photos once (no join: the links
--     go in as one array) only when one of them is not mapped yet; photo_ai_state calls it again with its hourly
--     counts, so a new such row is mapped within the hour (until then the claim lists only its CDN link). Seen by
--     nobody until COMMIT on a first apply; its row security and grants are set under the lock (6, grants).
create table if not exists public.photo_ai_ppcc (
  pp_id text primary key,   -- project_photos.id
  link  text not null,      -- its CDN link without the query string, as it was when mapped
  cc_id text                -- the CompanyCam photo with that preview link (the lowest id); null: looked, none has it
);
create or replace function public.photo_ai_ppcc_fill()
returns integer
language plpgsql
set search_path = public, pg_temp
as $fn$
declare v_links text[]; v_found jsonb; v_n int;
begin
  -- one filler at a time, never waiting: a pass that finds another filling (the setup's 2d, held to its COMMIT, or
  -- another pass) leaves it to that one, so no pass waits on the setup's rows here and the setup's lock never waits
  -- on a pass stuck behind them
  if not pg_try_advisory_xact_lock(hashtext('photo_ai_ppcc_fill')) then return 0; end if;
  -- the links of the Perch rows not mapped yet (or mapped from a link the row no longer holds)
  select array_agg(distinct split_part(pp.data, '?', 1)) into v_links
    from public.project_photos pp
   where pp.storage_path is null and pp.data like 'https://static.companycam.com/%'
     and not exists (select 1 from public.photo_ai_ppcc m where m.pp_id = pp.id::text and m.link = split_part(pp.data, '?', 1));
  if v_links is null then return 0; end if;
  -- one read of companycam_photos whatever the planner guesses: a filter on one array, never a join
  select coalesce(jsonb_object_agg(f.link, f.cc_id), '{}'::jsonb) into v_found
    from (select split_part(c.preview_url, '?', 1) as link, min(c.id) as cc_id
            from public.companycam_photos c
           where split_part(c.preview_url, '?', 1) = any(v_links)
           group by 1) f;
  -- every one looked for is written down, found or not (null: none has its link), so it is not looked for again
  -- until its link changes
  insert into public.photo_ai_ppcc as m (pp_id, link, cc_id)
    select pp.id::text, split_part(pp.data, '?', 1), v_found->>split_part(pp.data, '?', 1)
      from public.project_photos pp
     where pp.storage_path is null and pp.data like 'https://static.companycam.com/%'
       and split_part(pp.data, '?', 1) = any(v_links)
  on conflict (pp_id) do update set link = excluded.link, cc_id = excluded.cc_id;
  get diagnostics v_n = row_count;
  return v_n;
end
$fn$;
do $ppcc$ begin perform public.photo_ai_ppcc_fill(); end $ppcc$;

-- 0. the lock: under it nobody else can write a photo row, so the checks at the end need no copy of every row.
--    Round 12: every lock this file takes from here on, in one statement, all at once or none. Each try asks for each
--    lock with NOWAIT, so it never waits in the queue (and nobody queues behind it): a try that finds one of them
--    in use fails at once, its subtransaction rolls back and lets go of the locks it did take, and the next try comes
--    0.1-0.2 s later. After 3 s of tries the file fails and nothing changes. ACCESS EXCLUSIVE on both photo tables and
--    on every table and view of the job's that this file alters, replaces or writes (only those that exist already: one
--    made by this run is seen by nobody until COMMIT); ACCESS SHARE on the two tables the self-test reads.
--    tests/round12.test.mjs proves that no statement after this one asks for a lock it does not already hold.
--    One case waits longer, still never in the queue: a session that waits for THIS transaction to end - an app write
--    to a row 2b-pre or 2b-catch-up rebuilt (each stays locked until COMMIT) - keeps its own lock on that photo table
--    and lets go only when its own statement time limit stops it (3-8 s for the app's sessions). While one does, the
--    tries go on for up to 10 s; then the file fails, nothing changed, and says so (measured on a real PostgreSQL:
--    a writer that touches a rebuilt row again and again keeps the lock out of reach; pause what writes photos).
--    From here each statement may run at most 30 s; the locks are let go at COMMIT (or at the first error).
--    Round 14: held about 0.1 s on the PostgreSQL 17 stand-in with shared_buffers 64MB, about 0.8 s on live, on a first
--    apply or an unchanged re-run (round 13: about 3 s on live, not the 1.6 s it said: companycam_photos, larger than
--    a quarter of live's 224 MB shared_buffers, was read 5 times in full and once through an index under it, each read
--    from outside shared buffers). About 0.8 s is the expected hold on live, not an upper bound (round 18). Now
--    section 10's one read of each photo table is the only read of one under it; the
--    Gemini copy (2c) is before it, the _ai_todo indexes (11a) after COMMIT. See Locks in the header.
set local statement_timeout = '30s';
do $lock$
declare
  v_t0 timestamptz := clock_timestamp();
  v_tries int := 0;
  v_mine int := 0;
  v_rel text;
begin
  loop
    v_tries := v_tries + 1;
    begin
      foreach v_rel in array array['public.project_photos', 'public.companycam_photos', 'public.photo_ai_state',
                                   'public.photo_ai_batches', 'public.photo_ai_queue', 'public.photo_ai_gemini_backup',
                                   'public.photo_ai_ppcc', 'public.photo_ai_vocab', 'public.photo_ai_work',
                                   'public.photo_ai_work_pp', 'public.photo_ai_work_cc'] loop
        if to_regclass(v_rel) is not null then
          execute format('lock table %s in access exclusive mode nowait', v_rel);
        end if;
      end loop;
      foreach v_rel in array array['public.studio_photos', 'storage.objects'] loop
        if to_regclass(v_rel) is not null then
          execute format('lock table %s in access share mode nowait', v_rel);
        end if;
      end loop;
      exit;
    exception when lock_not_available then
      -- sessions waiting for this transaction to end (see above)
      v_mine := (select count(*)::int from pg_stat_activity a
                  where a.pid <> pg_backend_pid() and pg_backend_pid() = any(pg_blocking_pids(a.pid)));
      if clock_timestamp() - v_t0 >= (case when v_mine > 0 then interval '9.8 seconds' else interval '2.8 seconds' end) then
        if v_mine > 0 then
          raise exception 'photo_describe: % session(s) wait for this run to end (a write to a photo row it rebuilt before the lock, or another schema change) and keep the tables it needs (% tries in 10 s, never waiting in the queue); nothing was changed. Pause the job, make sure nothing else writes photos (the mirror, the copy job), then run it again', v_mine, v_tries;
        end if;
        raise exception 'photo_describe: the photo tables (or the job''s own) were in use for 3 s (% tries, never waiting in the queue); nothing was changed. Most often the app or a pass of the job; once many photos are described, an autovacuum of companycam_photos, which never gives way to a lock asked for this way (RUNBOOK G, "busy for 3 s": how to see one, read only). Wait a few minutes, then run it again', v_tries;   -- the last try starts before 3 s
      end if;
      perform pg_sleep(0.1 + random() * 0.1);
    end;
  end loop;
end
$lock$;

-- 1. description columns (added empty: no row is rewritten)
alter table public.project_photos
  add column if not exists ai_description  text,
  add column if not exists ai_choices      jsonb,
  add column if not exists ai_model        text,
  add column if not exists ai_described_at timestamptz;
alter table public.companycam_photos
  add column if not exists ai_choices jsonb,
  add column if not exists ai_model   text;

-- no row added or removed: every row this run writes is found again at the end by its xmin (2b-pre's rebuilt rows,
-- 2b's late rows: in both, nothing but the sentence changed; a row it added would be found the same way); a row it
-- does not write cannot change while the lock is held. Round 14: that no row was added or removed is read from this
-- session's own counters of rows inserted and deleted in each photo table (pg_stat_xact_user_tables, no photo row
-- read): taken here and again at the end, their difference is exactly what this transaction inserted and deleted in
-- between (the counters may also hold earlier transactions of this session not yet reported, the same in both reads,
-- and are never reported in the middle of a transaction). Only if those counters are off (track_counts, always on
-- where autovacuum runs) are the rows counted here, a full read of each table, as before.
create temp table _pd_counts on commit drop as
  select (select coalesce(sum(s.n_tup_ins + s.n_tup_del), 0) from pg_stat_xact_user_tables s
           where s.relid = 'public.project_photos'::regclass) as pp_x,
         (select coalesce(sum(s.n_tup_ins + s.n_tup_del), 0) from pg_stat_xact_user_tables s
           where s.relid = 'public.companycam_photos'::regclass) as cc_x,
         null::bigint as pp, null::bigint as cc;
do $cnt$
begin
  if not current_setting('track_counts')::boolean then
    update _pd_counts set pp = (select count(*) from public.project_photos), cc = (select count(*) from public.companycam_photos);
  end if;
end
$cnt$;

comment on column public.project_photos.ai_description is
  'One sentence built by code from ai_choices (fixed words only; the model writes no text). The job writes it only through photo_ai_batch_collect(); the CHECK project_photos_ai_rules holds for any writer.';
comment on column public.project_photos.ai_choices is
  'The model''s closed choices for this photo (codes from photo_ai_vocab). The job writes them only through photo_ai_batch_collect().';
comment on column public.project_photos.ai_model is 'Model that chose ai_choices, e.g. claude-haiku-5-5. Null = not described yet.';
comment on column public.project_photos.ai_described_at is 'When ai_description was written.';
comment on column public.companycam_photos.ai_choices is
  'The model''s closed choices for this photo (codes from photo_ai_vocab). The job writes them only through photo_ai_batch_collect().';
comment on column public.companycam_photos.ai_model is
  'Model that chose ai_choices. Null = not described by the Haiku job (the July Gemini sample rows are null).';

-- 2b. the CHECKs, under the lock (the rule text and keep-or-re-make are in 2b-pre). For each CHECK to be re-made:
--       - late rows: a row the job described or changed after 2b-catch-up's last round read it (found by its xmin;
--         fewer than 20 then, plus at most one batch's collect, up to 150, if one landed in the moment between that
--         round and the lock; none at all when the job was paused with nothing in flight, as step 5 asks) is checked
--         and rebuilt here the same way;
--       - rows with no model (the July captions) written after 2b-pre's full read are held to the text rules (2b-pre
--         checked all the others), so section 11 cannot fail on them: round 14, in section 10's one read of each
--         table (it was a read here of its own);
--       - the CHECK is dropped (only these two names, which this file makes) and added again NOT VALID from the rule
--         text: no row is read for that, and from here on it holds every new write; then it is marked with this
--         run's fingerprint. Section 11, after COMMIT, validates it over every row.
--     A kept CHECK is left exactly as it is. Round 14: a table is read here only when its CHECK is re-made and it had
--     described rows before this run (a re-run after a list change); a first apply reads no photo row here.
do $rules$
declare
  v_n int; v_pp int; v_cc int;
  v_def text := (select def from _pd_rule);
  v_fp text := (select fp from _pd_rule);
begin
  -- late rows: written by a transaction at or past 2b-pre's horizon and not by this one (xmin age 0: this run's own
  -- rebuilds), with a model, unless exactly as last read (same xmin). Found without reading the stored sentences.
  -- Round 14: looked for only where a CHECK is re-made AND the table had ai_model before this run - on a first apply
  -- no row can have a model, so 2b reads no photo row at all; an unchanged re-run keeps both CHECKs and reads none
  -- either. The rows with NO model written since 2b-pre's read are held to the text rules in section 10's one read of
  -- each table (they are never written by this file, so checking them after the writes is the same check).
  create temp table _pd_late (tbl text, id text, xm text, m text, d text, s text, h text) on commit drop;
  if (select not keep and had_model from _pd_plan where tbl = 'project_photos') then
    insert into _pd_late (tbl, id, xm)
      select 'project_photos', p.id::text, p.xmin::text from public.project_photos p
       where p.ai_model is not null and age(p.xmin) <> 0 and age(p.xmin) <= age((select horizon from _pd_rule));
  end if;
  if (select not keep and had_model from _pd_plan where tbl = 'companycam_photos') then
    insert into _pd_late (tbl, id, xm)
      select 'companycam_photos', c.id, c.xmin::text from public.companycam_photos c
       where c.ai_model is not null and age(c.xmin) <> 0 and age(c.xmin) <= age((select horizon from _pd_rule));
  end if;
  if exists (select 1 from _pd_late) then
    delete from _pd_late l using _pd_seen v where v.tbl = l.tbl and v.id = l.id and v.xm = l.xm;
    update _pd_late l set m = p.ai_model, d = p.ai_description, s = public.photo_ai_sentence(p.ai_choices),
                          h = md5((to_jsonb(p) - 'ai_description')::text)
      from public.project_photos p where l.tbl = 'project_photos' and p.id::text = l.id;
    update _pd_late l set m = c.ai_model, d = c.ai_description, s = public.photo_ai_sentence(c.ai_choices),
                          h = md5((to_jsonb(c) - 'ai_description')::text)
      from public.companycam_photos c where l.tbl = 'companycam_photos' and c.id = l.id;
  end if;
  select count(*) into v_n from _pd_late where s is null or not (m = any(public.photo_ai_models()));
  if v_n > 0 then
    raise exception 'photo_describe: % stored description(s) hold a model or a choice code these lists no longer have; nothing was changed. Take them back first (photo_describe_undo_descriptions.sql) or migrate them in a reviewed change, then run this file again', v_n;
  end if;
  select count(*) into v_n from _pd_late
   where not (s !~ '[0-9]' and lower(regexp_replace(s, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
              and s ~ '^[ -~]+$' and length(s) between 3 and 600);
  if v_n > 0 then
    raise exception 'photo_describe: % stored description(s) would be rebuilt into a sentence the text rules refuse; nothing was changed. Fix the words in api/_describe_choices.js, generate again and run this file again', v_n;
  end if;

  if not (select keep from _pd_plan where tbl = 'project_photos') then
    alter table public.project_photos drop constraint if exists project_photos_ai_rules;
  end if;
  if not (select keep from _pd_plan where tbl = 'companycam_photos') then
    alter table public.companycam_photos drop constraint if exists companycam_photos_ai_rules;
  end if;
  -- (round 14: only when there is a late row to rebuild: an empty join still touched the table)
  if exists (select 1 from _pd_late where tbl = 'project_photos' and d is distinct from s) then
    update public.project_photos p set ai_description = l.s
      from _pd_late l where l.tbl = 'project_photos' and p.id::text = l.id and l.d is distinct from l.s;
  end if;
  if exists (select 1 from _pd_late where tbl = 'companycam_photos' and d is distinct from s) then
    update public.companycam_photos c set ai_description = l.s
      from _pd_late l where l.tbl = 'companycam_photos' and c.id = l.id and l.d is distinct from l.s;
  end if;
  select count(*) filter (where x.tbl = 'project_photos'), count(*) filter (where x.tbl = 'companycam_photos') into v_pp, v_cc
    from (select tbl from _pd_fix where done union all select tbl from _pd_late where d is distinct from s) x;
  if v_pp + v_cc > 0 then
    raise notice 'photo_describe: % stored sentence(s) rebuilt from their choices with the current words (Perch %, CompanyCam %)', v_pp + v_cc, v_pp, v_cc;
  end if;
  if not (select keep from _pd_plan where tbl = 'project_photos') then
    execute format('alter table public.project_photos add constraint project_photos_ai_rules check (%s) not valid', v_def);
    execute format('comment on constraint project_photos_ai_rules on public.project_photos is %L',
      'photo_describe rules ' || md5(v_fp || (select regexp_replace(pg_get_constraintdef(k.oid), ' NOT VALID$', '')
                                                from pg_constraint k
                                               where k.conrelid = 'public.project_photos'::regclass and k.conname = 'project_photos_ai_rules')));
  end if;
  if not (select keep from _pd_plan where tbl = 'companycam_photos') then
    execute format('alter table public.companycam_photos add constraint companycam_photos_ai_rules check (%s) not valid', v_def);
    execute format('comment on constraint companycam_photos_ai_rules on public.companycam_photos is %L',
      'photo_describe rules ' || md5(v_fp || (select regexp_replace(pg_get_constraintdef(k.oid), ' NOT VALID$', '')
                                                from pg_constraint k
                                               where k.conrelid = 'public.companycam_photos'::regclass and k.conname = 'companycam_photos_ai_rules')));
  end if;
end
$rules$;

-- 3. keep the July Gemini sample captions (the Haiku job replaces them; undo puts them back). Round 14: the table is
--    made and the captions copied before the lock (2c); here only its row security and grants (catalog only).
alter table public.photo_ai_gemini_backup enable row level security;
revoke all on public.photo_ai_gemini_backup from public, anon, authenticated;

-- 4. every code, its list and its words, for search and the AI box: a view of the generated lists, so it always
--    matches them and nothing is ever deleted or rewritten. Signed-in sessions may read it (the lists hold no job
--    data: they are in the repo); nobody can write it.
--@@VOCAB@@
revoke all on public.photo_ai_vocab from public, anon, authenticated;
grant select on public.photo_ai_vocab to authenticated;

-- 5. app sessions can never write the ai_* columns of project_photos (photos_write lets staff update
--    any column of a job they can see). The job writes through a security-definer function, whose
--    current_user is the owner, so it is not affected.
create or replace function public.project_photos_ai_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.ai_description := null; new.ai_choices := null; new.ai_model := null; new.ai_described_at := null;
    else
      new.ai_description := old.ai_description; new.ai_choices := old.ai_choices;
      new.ai_model := old.ai_model; new.ai_described_at := old.ai_described_at;
    end if;
  end if;
  return new;
end
$fn$;
drop trigger if exists project_photos_ai_guard on public.project_photos;
create trigger project_photos_ai_guard before insert or update on public.project_photos
  for each row execute function public.project_photos_ai_guard();

-- 6. the job's own tables
create table if not exists public.photo_ai_state (
  id             smallint primary key default 1 check (id = 1),
  mode           text not null default 'dry_run' check (mode in ('off', 'dry_run', 'pilot', 'run', 'paused')),
  resume_mode    text check (resume_mode in ('dry_run', 'pilot', 'run')),
  auto_continue  boolean not null default true,   -- false = stop after the dry run and after the pilot
  pilot_n        integer not null default 200 check (pilot_n between 1 and 1000),
  batch_n        integer not null default 150 check (batch_n between 1 and 400),
  cap_usd        numeric(10,4) not null default 30 check (cap_usd > 0 and cap_usd <= 30),
  model          text not null default 'claude-haiku-5-5' check (model ~ '^[a-z][a-z0-9.-]{2,40}$'),
  thinking       text not null default 'disabled' check (thinking in ('disabled', 'adaptive')),
  cache_ttl      text not null default '1h' check (cache_ttl in ('off', '5m', '1h')),  -- the prompt cache mark
  cdn_until      timestamptz not null default '2027-01-05 00:00:00+00',  -- the CompanyCam CDN is a source until then
  dl_fails_in_row integer not null default 0 check (dl_fails_in_row >= 0), -- result downloads failed in a row (any batch)
  probe_ok       boolean not null default false,  -- one standard call proved the request shape
  per_photo_usd  numeric(14,10),                  -- measured: batch cost / answered requests
  dry_run_report jsonb,
  pilot_report   jsonb,
  pilot_after_id bigint check (pilot_after_id >= 0), -- the job's pilot is the newest pilot row ABOVE this ledger id:
                                                  -- undo_descriptions sets it to the ledger's last id, so a pilot from
                                                  -- before an undo is never judged again (a resume sends a new one)
  post_429_in_row integer not null default 0 check (post_429_in_row between 0 and 1000), -- "too many requests" (HTTP
                                                  -- 429) to the batch POST or the test call, in a row (photo_ai_too_many)
  post_hold_until timestamptz,                    -- no new batch and no test call before this (after a 429)
  dl_run         bigint[] not null default '{}',  -- round 13: the ledger id of each failed result download in the
                                                  -- current run (one entry per failure, the last 50; a download that
                                                  -- works empties it). dl_fails_in_row is its length. Round 17: a batch
                                                  -- set aside stays in it (the run is the job's evidence of an outage)
  dl_run_at      bigint[] not null default '{}',  -- round 17: the passes of that run, one entry per pass (the epoch
                                                  -- second of its first counted failure; a failure under 75 s after the
                                                  -- last entry is the same pass), the last 50. The job pauses only on a
                                                  -- run of 3 passes over at least 30 minutes (api/_describe.js)
  dl_abandoned_in_row integer not null default 0 check (dl_abandoned_in_row >= 0), -- batches set aside (their results
                                                  -- never came down) with no download that worked in between (shown
                                                  -- only; round 17: no longer a pause of its own)
  counts         jsonb,                           -- round 13: the counts photo_ai_state only shows (described, given
  counts_at      timestamptz,                     -- up), refreshed at most hourly: no pass reads a whole photo table
  reason         text,                            -- why it paused, in plain words
  tick_until     timestamptz,                     -- one pass at a time: the running pass's lease
  tick_token     text,
  updated_at     timestamptz not null default now(),
  updated_by     text
);
insert into public.photo_ai_state (id) values (1) on conflict (id) do nothing;
alter table public.photo_ai_state
  add column if not exists cache_ttl text not null default '1h' check (cache_ttl in ('off', '5m', '1h')),
  add column if not exists cdn_until timestamptz not null default '2027-01-05 00:00:00+00',
  add column if not exists dl_fails_in_row integer not null default 0 check (dl_fails_in_row >= 0),
  add column if not exists pilot_after_id bigint check (pilot_after_id >= 0),
  add column if not exists post_429_in_row integer not null default 0 check (post_429_in_row between 0 and 1000),
  add column if not exists post_hold_until timestamptz,
  add column if not exists dl_run bigint[] not null default '{}',
  add column if not exists dl_run_at bigint[] not null default '{}',
  add column if not exists dl_abandoned_in_row integer not null default 0 check (dl_abandoned_in_row >= 0),
  add column if not exists counts jsonb,
  add column if not exists counts_at timestamptz;
-- the one-hour cache is the default since round 9 (the batch docs advise it); a value set by hand is kept
alter table public.photo_ai_state alter column cache_ttl set default '1h';

create table if not exists public.photo_ai_batches (
  id           bigint generated always as identity primary key,
  batch_id     text unique,                        -- Anthropic batch id; null until the POST returns
  kind         text not null check (kind in ('probe', 'pilot', 'run')),
  status       text not null default 'pending'
               check (status in ('pending', 'submitted', 'collecting', 'collected', 'failed')),
  n            integer not null default 0 check (n between 0 and 100000),
  items        jsonb not null default '[]'::jsonb, -- [{s, id, c (custom_id), a (attempt)}]: ids only
  model        text,
  reserved_usd numeric(12,6) not null default 0 check (reserved_usd >= 0),
  cost_usd     numeric(14,8) check (cost_usd >= 0),-- measured from the results' usage
  usage        jsonb,
  counts       jsonb,
  samples      jsonb,                              -- a few answers for the PC's read-only check
  note         text,
  created_at   timestamptz not null default now(),
  submitted_at timestamptz,
  lease_until  timestamptz,
  collected_at timestamptz,
  deleted_at   timestamptz,                        -- when the batch was deleted at Anthropic (or, round 14, when
                                                   -- abandon_unseen gave its delete up: its note says NOT deleted)
  key_tag      text check (key_tag ~ '^[0-9a-f]{8}$'), -- 8 hex characters of the SHA-256 of the key that sent
                                                   -- it (never the key): a 404 to that same key means gone
  dl_fails     smallint not null default 0 check (dl_fails between 0 and 10000), -- its results failed to download
  dl_sig       text check (dl_sig ~ '^[0-9a-f]{16}$'), -- round 12: the last download that came down whole but SHORT
                                                   -- (lines missing): a fingerprint of the lines it held
  dl_same      smallint not null default 0 check (dl_same between 0 and 10000), -- that same short download, in a row
  abandoned_at timestamptz,                        -- round 13: set aside after its results failed to download 3 times
                                                   -- (photo_ai_batch_abandon): its reserved amount booked as spent, its
                                                   -- photos held 26 hours from then, then back with no try used
  not_posted   boolean not null default false,     -- round 13: true from photo_ai_batch_open until photo_ai_batch_posting,
                                                   -- right before the POST: a pending row still true was never sent
  delete_unseen_at timestamptz,                    -- round 14: its delete at Anthropic got a 404 from a key OTHER than the
                                                   -- one that sent it (not proof it is gone): it stays to delete, the job
                                                   -- pauses; photo_describe_abandon_unseen.sql gives the delete up
  released_at  timestamptz                         -- round 20: a set-aside batch's photos (round 21: or a lost row's) are
                                                   -- held until a person resumes the job after its 26-hour watch; the
                                                   -- resume sets this, and only then do they go back (no try used). The
                                                   -- row stays as evidence.
);
alter table public.photo_ai_batches add column if not exists key_tag text check (key_tag ~ '^[0-9a-f]{8}$');
alter table public.photo_ai_batches add column if not exists dl_fails smallint not null default 0 check (dl_fails between 0 and 10000);
alter table public.photo_ai_batches
  add column if not exists dl_sig text check (dl_sig ~ '^[0-9a-f]{16}$'),
  add column if not exists dl_same smallint not null default 0 check (dl_same between 0 and 10000),
  add column if not exists abandoned_at timestamptz,
  add column if not exists not_posted boolean not null default false,
  add column if not exists delete_unseen_at timestamptz,
  add column if not exists released_at timestamptz;

create table if not exists public.photo_ai_queue (
  source      text not null check (source in ('cc', 'pp')),
  photo_id    text not null,
  status      text not null check (status in ('claimed', 'sending', 'submitted', 'waiting', 'failed', 'gave_up', 'done')),
  attempts    smallint not null default 0 check (attempts between 0 and 10),
  last_rule   text,
  ledger_id   bigint references public.photo_ai_batches(id) on delete set null,
  lease_until timestamptz,
  soft_fails  smallint not null default 0 check (soft_fails between 0 and 20), -- in a row, no try used (host
                                                                              -- error, Anthropic error, expired)
  soft_rule   text,                                                          -- the last one's reason
  not_before  timestamptz,                                                   -- not claimed again before this
  updated_at  timestamptz not null default now(),
  primary key (source, photo_id)
);
create index if not exists photo_ai_queue_ledger on public.photo_ai_queue (ledger_id) where ledger_id is not null;
-- round 13: the photos waiting out a soft failure (photo_ai_state's backing_off), without reading the done rows
create index if not exists photo_ai_queue_waits on public.photo_ai_queue (not_before) where status in ('waiting', 'failed');
-- round 14: the photos put back marked (photo_ai_work's marked: soft_rule 'request error', 'image unreadable' or
-- 'refused'), so the claim finds its one marked photo from the queue, never by reading every waiting photo
create index if not exists photo_ai_queue_marked on public.photo_ai_queue (source, photo_id)
  where soft_rule in ('request error', 'image unreadable', 'refused');
-- the photos still to describe, in the claim's own order: CompanyCam newest first with no date last (round 13: the
-- index made before had the default NULLS FIRST, so the claim's ORDER BY ... DESC NULLS LAST could not walk it and
-- sorted instead), Perch newest first (created_at is never null). photo_ai_state counts the waiting photos through them.
-- Round 14: built AFTER the COMMIT (section 11a, its own short transaction): building companycam_photos_ai_todo reads
-- and sorts the whole table (0.6 s on live, more when cold), which held every read of a photo while it was under this
-- lock. Only an old index of another order is dropped here (catalog only); 11a makes it again.
do $todo$
begin
  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'companycam_photos_ai_todo'
                and indexdef not like '%captured_at DESC NULLS LAST%') then
    drop index public.companycam_photos_ai_todo;
  end if;
end
$todo$;

alter table public.photo_ai_state   enable row level security;
alter table public.photo_ai_batches enable row level security;
alter table public.photo_ai_queue   enable row level security;
alter table public.photo_ai_ppcc    enable row level security;   -- round 15: made and filled before the lock (2d)
revoke all on public.photo_ai_state, public.photo_ai_batches, public.photo_ai_queue, public.photo_ai_ppcc
  from public, anon, authenticated;
revoke all on sequence public.photo_ai_batches_id_seq from public, anon, authenticated;

-- 7. the work list: photos with no description yet that are not in flight, not waiting out a soft failure
--    (not_before), and have not used both tries. In flight means: claimed or being sent under a lease, OR attached
--    to a ledger row that is still open - pending (the POST's reply may have been lost), submitted, collecting, or a
--    row given up as lost or set aside whose photos no person has let go yet (released_at). The lease alone is not
--    enough: a batch left in flight while the job was off (more than 26 hours) would otherwise be sent again and
--    paid twice. A CompanyCam photo is listed whatever its sources: photo_ai_claim lists them, and a photo with none
--    left is given up as 'no source'.
--    marked: put back after a batch with many 'invalid request' results of one kind, after a test call that
--    refused every photo it tried for its image, or after a refusal wave (round 12; soft_rule 'request error',
--    'image unreadable' or 'refused'): photo_ai_claim takes at most one such photo per batch
--    Round 13: a batch set aside because its results never came down (abandoned_at, photo_ai_batch_abandon) holds its
--    photos whatever its status meanwhile (failed, or collecting while a pass reads it again).
--    Round 20: it holds them for good, not only for its 26-hour watch: they NEVER go back on their own. Once the watch
--    is over (Anthropic has finished the batch for certain) the route pauses the job (photo_ai_batch_list's held); a
--    person's resume sets released_at on the batches whose watch is over, and only then are their photos back with no
--    try used. (Before, they went back by themselves after 26 hours, so an outage that never ended sent them again and
--    paid for them twice in several shapes: results 500 with batches ending minutes apart, retrieve 500 with batches
--    made close together, results 429 for ever, a pending row adopted late.)
--    Round 21: a row given up as lost (note 'lost: ...', no batch id) holds its photos the same way, until released_at:
--    while it is watched (26 hours from when it was made) and after. Before, they went back by themselves at 26 hours
--    (or at once, for a row given up after 26 hours because two ended batches of its size could not be read), and its
--    batch - made and billed, but never read - was paid for again with no resume.
create or replace function public.photo_ai_open_ledger(p_ledger bigint)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $fn$
  select p_ledger is not null and exists (
    select 1 from public.photo_ai_batches b
     where b.id = p_ledger
       and case when b.abandoned_at is not null
                then b.status in ('collecting', 'failed') and b.released_at is null
                when b.status = 'failed' and b.batch_id is null and b.note like 'lost:%'
                then b.released_at is null
                else b.status in ('pending', 'submitted', 'collecting') end)
$fn$;

--    Round 13: one view per source (photo_ai_work_pp, photo_ai_work_cc) and photo_ai_work the two together. The claim
--    reads each source's own view: a plain join the planner sees through, so the rows come out of that table's _ai_todo
--    index already in the claim's order (newest first) and a claim reads only the rows it takes - read through the
--    UNION ALL, every waiting row was read and sorted on every pass.
create or replace view public.photo_ai_work_pp with (security_invoker = true) as
  select 'pp'::text as source, p.id::text as photo_id, p.project_id::text as project_key,
         p.created_at as arrived_at, p.created_at as order_at,
         coalesce(q.attempts, 0)::int as attempts, q.last_rule,
         coalesce(q.soft_rule in ('request error', 'image unreadable', 'refused'), false) as marked
    from public.project_photos p
    left join public.photo_ai_queue q on q.source = 'pp' and q.photo_id = p.id::text
   where p.ai_model is null
     and (p.storage_path is not null or p.data like 'data:image/%' or p.data like 'https://%')
     and (q.photo_id is null or (q.status <> 'gave_up' and q.attempts < 2
          and (q.not_before is null or q.not_before <= now())
          and not (q.status in ('claimed', 'sending', 'submitted') and q.lease_until > now())
          and not public.photo_ai_open_ledger(q.ledger_id)));
create or replace view public.photo_ai_work_cc with (security_invoker = true) as
  select 'cc'::text as source, c.id as photo_id, c.project_id as project_key, c.synced_at as arrived_at,
         c.captured_at as order_at, coalesce(q.attempts, 0)::int as attempts, q.last_rule,
         coalesce(q.soft_rule in ('request error', 'image unreadable', 'refused'), false) as marked
    from public.companycam_photos c
    left join public.photo_ai_queue q on q.source = 'cc' and q.photo_id = c.id
   where c.ai_model is null
     and (q.photo_id is null or (q.status <> 'gave_up' and q.attempts < 2
          and (q.not_before is null or q.not_before <= now())
          and not (q.status in ('claimed', 'sending', 'submitted') and q.lease_until > now())
          and not public.photo_ai_open_ledger(q.ledger_id)));
create or replace view public.photo_ai_work with (security_invoker = true) as
  select * from public.photo_ai_work_pp
  union all
  select * from public.photo_ai_work_cc;
revoke all on public.photo_ai_work, public.photo_ai_work_pp, public.photo_ai_work_cc from public, anon, authenticated;

-- 8. functions. Each RPC takes one jsonb argument (p) and returns jsonb.

-- state: the state row and the counts. Round 13: the counts that are only shown - photos described (a read of every
-- described row) and given up - come from the state row (counts, counts_at), counted again at most once an hour, or now
-- when fresh is true (the admin page's status, photo_describe_status.sql); a read-only call (status.sql) counts them
-- without storing. Round 15: when it stores them it also maps any new old-style Perch row (photo_ai_ppcc_fill, 2d).
-- The counts each pass decides by - waiting (photo_ai_work_pp and photo_ai_work_cc, read through the
-- two _ai_todo indexes: only the rows with no description) and backing off (photo_ai_queue_waits) - are always counted
-- now. So once the backlog is described no pass reads a whole photo table.
create or replace function public.photo_ai_state(p jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  s public.photo_ai_state;
  v_c jsonb;
begin
  select * into s from public.photo_ai_state where id = 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'no state row'); end if;
  v_c := s.counts;
  if v_c is null or s.counts_at is null or s.counts_at < now() - interval '1 hour'
     or coalesce((p->>'fresh')::boolean, false) then
    v_c := jsonb_build_object(
      'described_pp', (select count(*) from public.project_photos where ai_model is not null),
      'described_cc', (select count(*) from public.companycam_photos where ai_model is not null),
      'gave_up', (select count(*) from public.photo_ai_queue where status = 'gave_up'),
      'counted_at', now());
    -- stored for the next hour; never waiting on the row (a pass or a person holding it: the next call counts again),
    -- never in a read-only transaction, and updated_at left alone
    if current_setting('transaction_read_only') = 'off' then
      perform 1 from public.photo_ai_state where id = 1 for update skip locked;
      if found then
        update public.photo_ai_state set counts = v_c, counts_at = now() where id = 1;
        -- round 15: with the counts, the map of the old Perch rows holding a CompanyCam CDN link (2d): reads only those
        -- Perch rows, and companycam_photos once only when one of them is not mapped yet
        perform public.photo_ai_ppcc_fill();
      end if;
    end if;
  end if;
  return (to_jsonb(s) - 'counts' - 'dl_run' - 'dl_run_at') || v_c || jsonb_build_object(
    'ok', true,
    'now', now(),
    -- spent: every measured cost, and the reserved amount of a batch that was gone at Anthropic (status 'failed',
    -- cost set by photo_ai_batch_gone: it may have been billed); a batch refused or never sent has no cost
    'spent_usd', coalesce((select sum(cost_usd) from public.photo_ai_batches where status in ('collected', 'failed')), 0),
    'reserved_usd', coalesce((select sum(reserved_usd) from public.photo_ai_batches
                               where status in ('pending', 'submitted', 'collecting')), 0),
    'in_flight', (select count(*) from public.photo_ai_batches
                   where status in ('pending', 'submitted', 'collecting') and kind <> 'probe'),
    -- still to delete at Anthropic (collected, or closed as gone - see photo_ai_batch_list), and the rows given up
    -- as lost whose batch is still looked for (26 hours): undo_remove waits until all three are 0
    'to_delete', (select count(*) from jsonb_array_elements(public.photo_ai_batch_list('{}'::jsonb)->'open') as x
                   where x->>'status' in ('collected', 'failed') or x->>'abandoned_at' is not null),
    'watching', jsonb_array_length(public.photo_ai_batch_list('{}'::jsonb)->'watch'),
    'batch_cost_usd', coalesce((select sum(cost_usd) from public.photo_ai_batches
                                 where status = 'collected' and kind <> 'probe'), 0),
    'answered', coalesce((select sum((counts->>'succeeded')::int) from public.photo_ai_batches
                           where status = 'collected' and kind <> 'probe'), 0),
    'retried', coalesce((select sum((counts->>'not_stored')::int) from public.photo_ai_batches
                          where status = 'collected' and kind <> 'probe'), 0),
    'sent', coalesce((select sum(n) from public.photo_ai_batches where status = 'collected' and kind <> 'probe'), 0),
    'waiting_pp', (select count(*) from public.photo_ai_work_pp),
    'waiting_cc', (select count(*) from public.photo_ai_work_cc),
    'backing_off', (select count(*) from public.photo_ai_queue
                     where status in ('waiting', 'failed') and attempts < 2 and not_before > now()),
    -- the job-wide run of failed result downloads: how many different batches and passes it holds, and over how many
    -- minutes (api/_describe.js pauses only on 3 passes over at least 30 minutes, from two batches or more; one batch
    -- that never downloads is set aside instead)
    'dl_run_batches', (select count(distinct x) from unnest(s.dl_run) as x),
    'dl_run_passes', cardinality(s.dl_run_at),
    'dl_run_minutes', coalesce((s.dl_run_at[cardinality(s.dl_run_at)] - s.dl_run_at[1]) / 60, 0),
    -- round 20: the batches set aside (round 21: or given up as lost) whose 26-hour watch is over, and the photos they
    -- hold until a person resumes
    'held', public.photo_ai_held(),
    -- the job's pilot: the newest pilot row sent since the last undo (pilot_after_id). Null = no pilot yet: the route
    -- then sends one (pilotMode), and never judges one from before an undo again
    'pilot', (select jsonb_build_object('ledger_id', id, 'status', status, 'n', n, 'cost_usd', cost_usd, 'counts', counts,
                                        'usage', usage)
                from public.photo_ai_batches where kind = 'pilot' and id > coalesce(s.pilot_after_id, 0)
               order by id desc limit 1),
    -- the run batches collected since the job last changed state (a resume, a switch, a pause), newest first:
    -- the route pauses the run when too few of their answers were stored (runPassCheck), or when two in a row could
    -- not tell what too many photos were (qualityCheck: passed and unsure_both, the route's own counts; null for a
    -- batch collected before they were counted)
    'recent_runs', coalesce((select jsonb_agg(jsonb_build_object(
                     'ledger_id', r.id,
                     'passed', (r.counts->>'passed')::int,
                     'unsure_both', (r.counts->>'unsure_both')::int,
                     'answered', coalesce((r.counts->>'succeeded')::int, 0),
                     'stored', coalesce((r.counts->>'written')::int, 0) + coalesce((r.counts->>'already')::int, 0),
                     -- the photos' FIRST answers only (a batch collected before these were counted: all of it)
                     'first_answered', coalesce((r.counts->>'first_answered')::int, (r.counts->>'succeeded')::int, 0),
                     'first_stored', coalesce((r.counts->>'first_stored')::int,
                                              coalesce((r.counts->>'written')::int, 0) + coalesce((r.counts->>'already')::int, 0)),
                     'rules', coalesce(r.counts->'rules', '{}'::jsonb),
                     'database_rules', coalesce(r.counts->'database_rules', '{}'::jsonb)) order by r.id desc)
                       from (select id, counts from public.photo_ai_batches
                              where kind = 'run' and status = 'collected' and created_at >= s.updated_at
                              order by id desc limit 20) r), '[]'::jsonb));
end
$fn$;

-- state_set: the one way the job changes its own state.
--   expect_mode: change nothing (ok false, 'mode changed') unless the mode is still this one - checked under a
--     row lock, so a pause, stop or off written while a pass was busy is never overwritten by that pass.
--   advance_to ('pilot' | 'run'): move on if auto_continue is on AT THIS MOMENT, else pause with hold_reason
--     and resume_mode = advance_to (a "stop after checks" set during the pass is honoured).
create or replace function public.photo_ai_state_set(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  s     public.photo_ai_state;
  v_adv text;
  v_go  boolean;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return jsonb_build_object('ok', false, 'error', 'bad input'); end if;
  v_adv := p->>'advance_to';
  if v_adv is not null and v_adv not in ('pilot', 'run') then return jsonb_build_object('ok', false, 'error', 'bad input'); end if;
  select * into s from public.photo_ai_state where id = 1 for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no state row'); end if;
  if p ? 'expect_mode' and s.mode is distinct from p->>'expect_mode' then
    return jsonb_build_object('ok', false, 'error', 'mode changed', 'mode', s.mode, 'expected', p->>'expect_mode');
  end if;
  v_go := s.auto_continue;
  update public.photo_ai_state set
    mode           = case when v_adv is not null then (case when v_go then v_adv else 'paused' end)
                          when p ? 'mode'           then p->>'mode'                 else mode end,
    resume_mode    = case when v_adv is not null then (case when v_go then null else v_adv end)
                          when p ? 'resume_mode'    then p->>'resume_mode'          else resume_mode end,
    reason         = case when v_adv is not null
                            then (case when v_go then null else left(coalesce(p->>'hold_reason', 'waiting for go'), 400) end)
                          when p ? 'reason'         then left(p->>'reason', 400)    else reason end,
    per_photo_usd  = case when p ? 'per_photo_usd'  then (p->>'per_photo_usd')::numeric else per_photo_usd end,
    dry_run_report = case when p ? 'dry_run_report' then p->'dry_run_report'        else dry_run_report end,
    pilot_report   = case when p ? 'pilot_report'   then p->'pilot_report'          else pilot_report end,
    probe_ok       = case when p ? 'probe_ok'       then (p->>'probe_ok')::boolean  else probe_ok end,
    pilot_n        = case when p ? 'pilot_n'        then (p->>'pilot_n')::int       else pilot_n end,
    cap_usd        = case when p ? 'cap_usd'        then least((p->>'cap_usd')::numeric, cap_usd) else cap_usd end,
    auto_continue  = case when p ? 'auto_continue'  then (p->>'auto_continue')::boolean else auto_continue end,
    -- clear_hold (round 11: the admin page's resume): a run of 429s ends, the hold with it; round 13: so does the run of
    -- failed result downloads and of batches set aside (a resume starts both counts again, as photo_describe_resume.sql)
    post_429_in_row = case when coalesce((p->>'clear_hold')::boolean, false) then 0 else post_429_in_row end,
    post_hold_until = case when coalesce((p->>'clear_hold')::boolean, false) then null else post_hold_until end,
    dl_run          = case when coalesce((p->>'clear_hold')::boolean, false) then '{}' else dl_run end,
    dl_run_at       = case when coalesce((p->>'clear_hold')::boolean, false) then '{}' else dl_run_at end,
    dl_fails_in_row = case when coalesce((p->>'clear_hold')::boolean, false) then 0 else dl_fails_in_row end,
    dl_abandoned_in_row = case when coalesce((p->>'clear_hold')::boolean, false) then 0 else dl_abandoned_in_row end,
    updated_at     = now(),
    updated_by     = coalesce(left(p->>'updated_by', 40), 'describer')
  where id = 1;
  -- round 13: a resume (clear_hold) also ends the hourly wait of the batches set aside, so the next pass reads them at
  -- once; a row a pass holds right now is skipped, never waited for
  -- round 20: and it lets go the photos of the batches set aside whose 26-hour watch is over (photo_ai_held): a person
  -- has now seen the pause, so they go back with no try used. A batch still in its watch keeps them (it may still come
  -- down); when its watch ends the job pauses again for a resume. Round 21: exactly the rows photo_ai_held lists, so
  -- the rows given up as lost whose watch is over are let go the same way.
  if coalesce((p->>'clear_hold')::boolean, false) then
    update public.photo_ai_batches set released_at = now()
     where id in (select x::bigint from jsonb_array_elements_text(public.photo_ai_held()->'ledger_ids') as x)
       and released_at is null;
    update public.photo_ai_batches set lease_until = null
     where id in (select id from public.photo_ai_batches
                   where abandoned_at > now() - interval '26 hours' and status = 'failed' and deleted_at is null
                     and lease_until is not null
                   for update skip locked);
  end if;
  return public.photo_ai_state('{}'::jsonb);
end
$fn$;

-- claim: hands each photo to one batch only. pilot = a spread (up to 30 Perch photos, one per job;
-- the rest CompanyCam, one per project, md5 order; photos not tried yet first, so a pilot after a failed one is a
-- NEW sample, not the same photos again); otherwise Perch first, then CompanyCam newest first.
-- peek = choose but claim nothing (the dry run). min_n / max_wait_minutes = once the backlog is done,
-- wait for a fuller batch unless the oldest waiting photo has waited that long.
-- Each photo comes back with srcs: where its pixels may be read, best first (the route tries them in order).
--   CompanyCam: its own copy in the photos bucket (cc/<id>.jpg) when that object exists; its Studio copy
--   (studio/<id>.jpg, from studio_photos) when that object exists and its long edge is at least studio_min_side
--   (default 1000); the CompanyCam CDN link (preview_url) until photo_ai_state.cdn_until (the account's end).
--   Perch: its storage path (the display copy), an inline data URL, or a URL in data. An old Perch row whose data is
--   a CompanyCam CDN link (12 rows, read-only count 6 Dec 2026; each one is the preview link of a CompanyCam photo in
--   the mirror) is treated exactly like that CompanyCam photo: its own copy (cc/<id>.jpg), its Studio copy, then the
--   CDN link only until cdn_until. Round 15: the CompanyCam photo is read from photo_ai_ppcc by the Perch row's id (2d;
--   one index lookup, and only while the row still holds the link it was mapped from); before, a join on the link read
--   all of companycam_photos once per such item.
--   No source at all: srcs is empty and the route gives the photo up as 'no source'.
--   Every source is found by index lookups per item: no claim reads a whole photo table for its sources.
create or replace function public.photo_ai_claim(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_n      int := least(greatest(coalesce((p->>'n')::int, 0), 0), 400);
  v_pilot  boolean := coalesce((p->>'pilot')::boolean, false);
  v_peek   boolean := coalesce((p->>'peek')::boolean, false);
  v_min    int := greatest(coalesce((p->>'min_n')::int, 0), 0);
  v_wait   int := greatest(coalesce((p->>'max_wait_minutes')::int, 0), 0);
  v_side   int := least(greatest(coalesce((p->>'studio_min_side')::int, 1000), 1), 100000);
  v_cdn    boolean := now() < coalesce((select cdn_until from public.photo_ai_state where id = 1), now());
  v_count  int;
  v_oldest timestamptz;
  v_pp     jsonb;
  v_cc     jsonb;
  v_one    jsonb;
  v_room   int;
  v_pick   jsonb;
  v_got    jsonb;
  v_out    jsonb;
begin
  if v_n = 0 then return jsonb_build_object('ok', true, 'items', '[]'::jsonb); end if;
  if not v_pilot and v_min > 0 then
    -- round 15: counted only up to min_n (the first min_n rows found end it), and the oldest looked for only when fewer
    -- wait. Before, this read every waiting photo on every run pass: the whole of companycam_photos through the
    -- backlog (measured, tests/pg17_gate.mjs)
    select count(*) into v_count from (select 1 from public.photo_ai_work limit v_min) w;
    if v_count < v_min then
      select min(arrived_at) into v_oldest from public.photo_ai_work;
      if v_oldest is null or v_oldest > now() - make_interval(mins => v_wait) then
        return jsonb_build_object('ok', true, 'items', '[]'::jsonb, 'held', true, 'waiting', v_count);
      end if;
    end if;
  end if;

  -- at most ONE photo per batch that was put back after a batch with many 'invalid request' results of one kind, or
  -- after a test call that refused every photo it tried for its image (marked), and it goes last (the one-off test
  -- call uses the first): a few images Anthropic cannot process never come back together, and each is given up if it
  -- is refused again (api/_describe.js requestErrorVerdict, probeAside).
  -- Round 14: found from the queue's marked rows (index photo_ai_queue_marked), each looked up in its own source's work
  -- view by id: the same photos as photo_ai_work's marked ones, without reading every waiting photo (read through
  -- photo_ai_work, every pass and the setup's self-test, under its lock, read all of companycam_photos for it)
  select coalesce(jsonb_agg(jsonb_build_object('source', y.source, 'id', y.photo_id, 'attempts', y.attempts,
                  'last_rule', y.last_rule)), '[]'::jsonb) into v_one
    from (select w.* from public.photo_ai_queue m
            cross join lateral (select w1.* from public.photo_ai_work_pp w1 where m.source = 'pp' and w1.photo_id = m.photo_id
                                union all
                                select w2.* from public.photo_ai_work_cc w2 where m.source = 'cc' and w2.photo_id = m.photo_id) w
           where m.soft_rule in ('request error', 'image unreadable', 'refused') and w.marked
           order by w.attempts, w.order_at desc nulls last, w.source, w.photo_id limit 1) y;
  v_room := greatest(v_n - jsonb_array_length(v_one), 0);
  if v_pilot then
    select coalesce(jsonb_agg(jsonb_build_object('source', y.source, 'id', y.photo_id, 'attempts', y.attempts,
                    'last_rule', y.last_rule) order by y.attempts, y.h), '[]'::jsonb) into v_pp
      from (select z.* from (select distinct on (w.project_key) w.*, md5(w.photo_id) as h
                               from public.photo_ai_work_pp w where not w.marked
                              order by w.project_key, w.attempts, md5(w.photo_id)) z
             order by z.attempts, z.h limit least(30, v_room)) y;
    select coalesce(jsonb_agg(jsonb_build_object('source', y.source, 'id', y.photo_id, 'attempts', y.attempts,
                    'last_rule', y.last_rule) order by y.attempts, y.h), '[]'::jsonb) into v_cc
      from (select z.* from (select distinct on (w.project_key) w.*, md5(w.photo_id) as h
                               from public.photo_ai_work_cc w where not w.marked
                              order by w.project_key, w.attempts, md5(w.photo_id)) z
             order by z.attempts, z.h limit greatest(v_room - jsonb_array_length(v_pp), 0)) y;
  else
    select coalesce(jsonb_agg(jsonb_build_object('source', y.source, 'id', y.photo_id, 'attempts', y.attempts,
                    'last_rule', y.last_rule) order by y.order_at desc), '[]'::jsonb) into v_pp
      from (select w.* from public.photo_ai_work_pp w where not w.marked
             order by w.order_at desc limit v_room) y;
    select coalesce(jsonb_agg(jsonb_build_object('source', y.source, 'id', y.photo_id, 'attempts', y.attempts,
                    'last_rule', y.last_rule) order by y.order_at desc nulls last), '[]'::jsonb) into v_cc
      from (select w.* from public.photo_ai_work_cc w where not w.marked
             order by w.order_at desc nulls last limit greatest(v_room - jsonb_array_length(v_pp), 0)) y;
  end if;
  v_pick := v_pp || v_cc || v_one;

  if v_peek then
    v_got := v_pick;
  else
    -- the upsert re-checks the queue condition, so a photo another tick claimed a moment ago drops out here
    with want as (
      select e.x->>'source' as s, e.x->>'id' as i, e.o from jsonb_array_elements(v_pick) with ordinality as e(x, o)
    ), up as (
      insert into public.photo_ai_queue as q (source, photo_id, status, lease_until, updated_at)
      select s, i, 'claimed', now() + interval '15 minutes', now() from want
      on conflict (source, photo_id) do update
        set status = 'claimed', lease_until = excluded.lease_until, ledger_id = null, updated_at = now()
        where q.status <> 'gave_up' and q.attempts < 2
          and (q.not_before is null or q.not_before <= now())
          and not (q.status in ('claimed', 'sending', 'submitted') and q.lease_until > now())
          and not public.photo_ai_open_ledger(q.ledger_id)
      returning q.source, q.photo_id, q.attempts, q.last_rule, q.soft_rule
    )
    -- r: true = put back before as marked (soft_rule 'request error', 'image unreadable' or 'refused'): the route gives
    -- it up if it is refused (as invalid, or by the model) again on its own, in a batch or at the test call
    -- in the order chosen above (the one-off test call uses the first photo)
    select coalesce(jsonb_agg(jsonb_build_object('source', up.source, 'id', up.photo_id,
                    'attempts', up.attempts, 'last_rule', up.last_rule)
                    || case when up.soft_rule in ('request error', 'image unreadable', 'refused') then '{"r": true}'::jsonb else '{}'::jsonb end
                    order by want.o), '[]'::jsonb)
      into v_got from up join want on want.s = up.source and want.i = up.photo_id;
  end if;

  -- where each photo's bytes are, best first (see above). A CompanyCam source (k: the CompanyCam photo's id, its CDN
  -- link) is the same for a CompanyCam row and for a Perch row that holds one of its links (its CompanyCam photo read
  -- from photo_ai_ppcc by primary key, round 15).
  select coalesce(jsonb_agg(g.x || jsonb_build_object('srcs', case
           when k.ccid is not null or k.cdn is not null then coalesce((
             select jsonb_agg(s.v order by s.k) from (
               select 1 as k, jsonb_build_object('kind', 'storage', 'src', 'cc/' || k.ccid || '.jpg') as v
                where k.ccid ~ '^[0-9]{1,20}$'
                  and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = 'cc/' || k.ccid || '.jpg')
               union all
               select 2, jsonb_build_object('kind', 'storage', 'src', st.storage_path)
                 from public.studio_photos st
                where st.id = k.ccid and k.ccid ~ '^[0-9]{1,20}$' and st.storage_path = 'studio/' || k.ccid || '.jpg'
                  and greatest(coalesce(st.width, 0), coalesce(st.height, 0)) >= v_side
                  and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = st.storage_path)
               union all
               select 3, jsonb_build_object('kind', 'cdn', 'src', k.cdn)
                where v_cdn and k.cdn is not null) s), '[]'::jsonb)
           when pp.storage_path is not null then jsonb_build_array(jsonb_build_object('kind', 'storage', 'src', pp.storage_path))
           when pp.data like 'data:image/%' then jsonb_build_array(jsonb_build_object('kind', 'inline', 'src', pp.data))
           when pp.data like 'https://%' then jsonb_build_array(jsonb_build_object('kind', 'url', 'src', pp.data))
           else '[]'::jsonb end) order by g.o), '[]'::jsonb)
    into v_out
    from jsonb_array_elements(v_got) with ordinality as g(x, o)
    left join public.project_photos pp on g.x->>'source' = 'pp' and pp.id::text = g.x->>'id'
    -- round 14: each CompanyCam photo looked up by its id, only for a CompanyCam item (a join here could read the
    -- whole table when the planner guessed many items; the setup's self-test claims Perch photos, and reads none)
    cross join lateral (
      select case when g.x->>'source' = 'cc' then (select c.id from public.companycam_photos c where c.id = g.x->>'id')
                  when pp.storage_path is null and pp.data like 'https://static.companycam.com/%'
                    then (select m.cc_id from public.photo_ai_ppcc m
                           where m.pp_id = pp.id::text and m.link = split_part(pp.data, '?', 1)) end as ccid,
             case when g.x->>'source' = 'cc' then (select c.preview_url from public.companycam_photos c where c.id = g.x->>'id')
                  when pp.storage_path is null and pp.data like 'https://static.companycam.com/%' then pp.data end as cdn) k;
  return jsonb_build_object('ok', true, 'items', v_out, 'peek', v_peek);
end
$fn$;

-- soft_fail (internal): the photo comes back with NO try used and waits before it can be claimed again -
-- 15 minutes, doubling each time to at most 2 hours - so a photo that always fails can never sit at the head
-- of the queue. The sixth soft failure in a row uses one try (and starts the count again); with two tries
-- used the photo is given up. A whole-host outage reaches that only after about 8 hours on the same photo.
-- Returns the photo's new status.
create or replace function public.photo_ai_soft_fail(p_source text, p_id text, p_rule text)
returns text
language plpgsql
set search_path = public, pg_temp
as $fn$
declare v_status text;
begin
  update public.photo_ai_queue q
     set soft_fails  = case when q.soft_fails + 1 >= 6 then 0 else q.soft_fails + 1 end,
         attempts    = q.attempts + case when q.soft_fails + 1 >= 6 then 1 else 0 end,
         status      = case when q.soft_fails + 1 < 6 then 'waiting'
                            when q.attempts + 1 >= 2 then 'gave_up' else 'failed' end,
         last_rule   = case when q.soft_fails + 1 >= 6 then left(coalesce(p_rule, 'soft failure'), 80) else q.last_rule end,
         soft_rule   = left(coalesce(p_rule, 'soft failure'), 80),
         not_before  = now() + least(interval '15 minutes' * power(2, q.soft_fails), interval '2 hours'),
         lease_until = null, ledger_id = null, updated_at = now()
   where q.source = p_source and q.photo_id = p_id
  returning q.status into v_status;
  return v_status;
end
$fn$;

-- unclaim: 'release' puts a photo back with no try used (not fetched in time, nothing sent);
-- 'transient' is a soft failure (the image host errored or timed out; or, rule 'image unreadable', the one-off test
-- call refused every photo it tried for its image and nothing proved the request: see photo_ai_soft_fail);
-- 'fetch_failed' uses one try (the image is missing or could not be read); two tries and it is given up.
-- 'final' gives the photo up now (the one-off test call was refused as invalid for this one image, and a call
-- with another photo then passed, or it was refused so for the second time: as in a batch, an 'invalid request'
-- for one photo is final for it).
create or replace function public.photo_ai_unclaim(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare v_rel int; v_fail int; v_final int; v_soft int := 0; v_soft_try int := 0; s record; v_st text;
begin
  update public.photo_ai_queue q
     set attempts = least(q.attempts + 1, 10), last_rule = left(coalesce(x.rule, 'request error'), 80), status = 'gave_up',
         lease_until = null, ledger_id = null, updated_at = now()
    from jsonb_to_recordset(coalesce(p->'items', '[]'::jsonb)) as x(source text, id text, outcome text, rule text)
   where q.source = x.source and q.photo_id = x.id and x.outcome = 'final' and q.status in ('claimed', 'sending');
  get diagnostics v_final = row_count;
  update public.photo_ai_queue q
     set status = 'waiting', lease_until = null, ledger_id = null, updated_at = now()
    from jsonb_to_recordset(coalesce(p->'items', '[]'::jsonb)) as x(source text, id text, outcome text, rule text)
   where q.source = x.source and q.photo_id = x.id and x.outcome = 'release' and q.status in ('claimed', 'sending');
  get diagnostics v_rel = row_count;
  update public.photo_ai_queue q
     set attempts = q.attempts + 1, last_rule = left(coalesce(x.rule, 'fetch failed'), 80),
         status = case when q.attempts + 1 >= 2 then 'gave_up' else 'failed' end,
         lease_until = null, ledger_id = null, updated_at = now()
    from jsonb_to_recordset(coalesce(p->'items', '[]'::jsonb)) as x(source text, id text, outcome text, rule text)
   where q.source = x.source and q.photo_id = x.id and x.outcome = 'fetch_failed' and q.status in ('claimed', 'sending');
  get diagnostics v_fail = row_count;
  for s in select r.source, r.id, r.rule
             from jsonb_to_recordset(coalesce(p->'items', '[]'::jsonb)) as r(source text, id text, outcome text, rule text)
            where r.outcome = 'transient'
  loop
    if exists (select 1 from public.photo_ai_queue q
                where q.source = s.source and q.photo_id = s.id and q.status in ('claimed', 'sending')) then
      v_st := public.photo_ai_soft_fail(s.source, s.id, coalesce(s.rule, 'image fetch error'));
      if v_st = 'waiting' then v_soft := v_soft + 1; else v_soft_try := v_soft_try + 1; end if;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'released', v_rel, 'failed', v_fail + v_soft_try, 'backing_off', v_soft,
                            'gave_up', v_final);
end
$fn$;

-- probe_open: books the one-off test call BEFORE it is made. Under a lock on the state row: the job is still in the
-- mode the pass started in (pilot or run), and money spent + money held (batches in flight and test calls not yet
-- settled) + need_usd (the batch's worst case and this call's) stays within the cap. Then it opens a 'probe' ledger row,
-- status 'pending', holding reserved_usd (the call's worst case at the standard price): it counts as held until
-- photo_ai_probe_log settles it, and if the pass dies first (or the log call fails), the next pass's photo_ai_tick
-- books it at that worst case. So a test call can never go uncounted.
create or replace function public.photo_ai_probe_open(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  s public.photo_ai_state; v_spent numeric; v_held numeric; v_id bigint;
  v_need numeric := greatest(coalesce((p->>'need_usd')::numeric, 0), 0);
  v_res  numeric := greatest(coalesce((p->>'reserved_usd')::numeric, 0), 0);
begin
  if v_res <= 0 or v_res > 5 then return jsonb_build_object('ok', false, 'error', 'bad reserve'); end if;
  if p->>'model' is null or not (p->>'model' = any(public.photo_ai_models())) then
    return jsonb_build_object('ok', false, 'error', 'bad model');
  end if;
  select * into s from public.photo_ai_state where id = 1 for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no state row'); end if;
  if s.mode not in ('pilot', 'run') or s.mode is distinct from p->>'expect_mode' then
    return jsonb_build_object('ok', false, 'error', 'mode', 'mode', s.mode);
  end if;
  -- round 11: after a 429 (photo_ai_too_many) no test call is made before post_hold_until
  if s.post_hold_until is not null and s.post_hold_until > now() then
    return jsonb_build_object('ok', false, 'error', 'hold', 'hold_until', s.post_hold_until);
  end if;
  select coalesce(sum(cost_usd), 0) into v_spent from public.photo_ai_batches where status in ('collected', 'failed');
  select coalesce(sum(reserved_usd), 0) into v_held from public.photo_ai_batches where status in ('pending', 'submitted', 'collecting');
  if v_spent + v_held + greatest(v_need, v_res) > s.cap_usd then
    return jsonb_build_object('ok', false, 'error', 'cap', 'spent_usd', v_spent, 'reserved_usd', v_held, 'cap_usd', s.cap_usd);
  end if;
  insert into public.photo_ai_batches (kind, status, n, model, reserved_usd, note)
  values ('probe', 'pending', 1, p->>'model', v_res, 'probe: in flight')
  returning id into v_id;
  return jsonb_build_object('ok', true, 'mode', s.mode, 'ledger_id', v_id);
end
$fn$;

-- tick: one pass at a time. begin takes a lease (refused while another pass holds one); end gives it back.
-- begin also settles any test call a dead pass left booked but not logged (a 'probe' row still 'pending': only one
-- pass runs at a time and a pass lives at most 60 s, under the 75 s lease, so no live pass owns it): it may have been
-- billed and nothing can be measured, so its worst case is booked as spent.
create or replace function public.photo_ai_tick(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare v_token text; v_mode text;
begin
  if p->>'action' = 'begin' then
    v_token := md5(random()::text || clock_timestamp()::text);
    update public.photo_ai_state
       set tick_until = now() + make_interval(secs => least(greatest(coalesce((p->>'seconds')::int, 75), 10), 300)),
           tick_token = v_token
     where id = 1 and (tick_until is null or tick_until < now())
    returning mode into v_mode;
    if not found then
      return jsonb_build_object('ok', false, 'busy', true, 'mode', (select mode from public.photo_ai_state where id = 1));
    end if;
    update public.photo_ai_batches
       set status = 'failed', cost_usd = reserved_usd, collected_at = now(), deleted_at = now(),
           note = 'probe: no outcome was logged (the pass ended first); its worst case is booked'
     where kind = 'probe' and status = 'pending';
    return jsonb_build_object('ok', true, 'token', v_token, 'mode', v_mode);
  elsif p->>'action' = 'end' then
    update public.photo_ai_state set tick_until = null, tick_token = null where id = 1 and tick_token = p->>'token';
    return jsonb_build_object('ok', found);
  end if;
  return jsonb_build_object('ok', false, 'error', 'bad action');
end
$fn$;

-- batch_open: the ledger row is written BEFORE the POST to Anthropic, so a crash can never lose a paid batch.
-- It is also the last money check: under a lock on the state row, money spent + money held for batches in
-- flight + this batch's worst case must stay within the cap, and the job must still be in pilot or run (and,
-- when expect_mode is given, still in the mode the pass started in).
-- It makes each request's custom_id, <s>-<id>-a<try>-l<this row's id>, and returns them: the ledger id in every
-- custom_id is how a batch whose POST reply was lost is matched to this row (by its results, never its size).
create or replace function public.photo_ai_batch_open(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_id bigint; v_moved int; v_n int := jsonb_array_length(coalesce(p->'items', '[]'::jsonb));
  v_res numeric := greatest(coalesce((p->>'reserved_usd')::numeric, 0), 0);
  s public.photo_ai_state; v_spent numeric; v_held numeric; v_items jsonb;
begin
  if coalesce(p->>'kind', '') not in ('pilot', 'run') then return jsonb_build_object('ok', false, 'error', 'bad kind'); end if;
  if v_n = 0 then return jsonb_build_object('ok', false, 'error', 'no items'); end if;
  select * into s from public.photo_ai_state where id = 1 for update;
  if s.mode not in ('pilot', 'run') or (p ? 'expect_mode' and s.mode is distinct from p->>'expect_mode') then
    return jsonb_build_object('ok', false, 'error', 'mode', 'mode', s.mode);
  end if;
  -- round 11: after a 429 (photo_ai_too_many) no batch is opened before post_hold_until
  if s.post_hold_until is not null and s.post_hold_until > now() then
    return jsonb_build_object('ok', false, 'error', 'hold', 'hold_until', s.post_hold_until);
  end if;
  select coalesce(sum(cost_usd), 0) into v_spent from public.photo_ai_batches where status in ('collected', 'failed');
  select coalesce(sum(reserved_usd), 0) into v_held from public.photo_ai_batches where status in ('pending', 'submitted', 'collecting');
  if v_spent + v_held + v_res > s.cap_usd then
    return jsonb_build_object('ok', false, 'error', 'cap', 'spent_usd', v_spent, 'reserved_usd', v_held, 'cap_usd', s.cap_usd);
  end if;
  -- only a model the job prices (photo_ai_models): photo_ai_batch_collect writes this row's model into the photo rows
  if p->>'model' is null or not (p->>'model' = any(public.photo_ai_models())) then
    return jsonb_build_object('ok', false, 'error', 'bad model');
  end if;
  -- not_posted (round 13): true until photo_ai_batch_posting, which the route calls right before the POST and must see
  -- succeed first. A pending row still marked so was never sent (this function's reply was lost, or the pass ended
  -- before the POST): the collector puts its photos back after a short look, never the 26-hour watch.
  insert into public.photo_ai_batches (kind, status, n, items, model, reserved_usd, key_tag, not_posted)
  values (p->>'kind', 'pending', v_n, '[]'::jsonb, p->>'model', v_res,
          case when p->>'key_tag' ~ '^[0-9a-f]{8}$' then p->>'key_tag' end, true)
  returning id into v_id;
  -- r: true marks a photo put back as marked (its soft_rule 'request error', 'image unreadable' or 'refused'): if it
  -- is refused again (as invalid, or by the model), that is its own problem (final for it), not a reason to pause again
  select coalesce(jsonb_agg(jsonb_build_object('s', e.v->>'s', 'id', e.v->>'id', 'a', (e.v->>'a')::int,
           'c', (e.v->>'s') || '-' || (e.v->>'id') || '-a' || ((e.v->>'a')::int)::text || '-l' || v_id::text)
           || case when q.soft_rule in ('request error', 'image unreadable', 'refused') then '{"r": true}'::jsonb else '{}'::jsonb end order by e.o), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(p->'items') with ordinality as e(v, o)
    left join public.photo_ai_queue q on q.source = e.v->>'s' and q.photo_id = e.v->>'id';
  if exists (select 1 from jsonb_array_elements(v_items) as x
              where coalesce(x->>'c', '') !~ '^[a-zA-Z0-9_-]{1,64}$' or (x->>'a')::int is null or (x->>'a')::int not between 1 and 10) then
    raise exception 'photo_ai_batch_open: an item cannot make a valid custom_id';
  end if;
  update public.photo_ai_batches set items = v_items where id = v_id;
  update public.photo_ai_queue q
     set status = 'sending', ledger_id = v_id, lease_until = now() + interval '26 hours', updated_at = now()
    from jsonb_to_recordset(v_items) as x(s text, id text)
   where q.source = x.s and q.photo_id = x.id and q.status = 'claimed';
  get diagnostics v_moved = row_count;
  if v_moved <> v_n then
    raise exception 'photo_ai_batch_open: % of % photos were not claimed', v_n - v_moved, v_n;
  end if;
  return jsonb_build_object('ok', true, 'ledger_id', v_id, 'items', v_items);
end
$fn$;

-- batch_posting (round 13): called right before the POST; the route POSTs only when this returns ok. It ends the row's
-- not_posted mark, so from here on the row is treated as possibly sent (found by marker, or given up as lost and
-- watched 26 hours). A row the collector has already put back (no longer pending) refuses: nothing is sent.
create or replace function public.photo_ai_batch_posting(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  update public.photo_ai_batches set not_posted = false
   where id = (p->>'ledger_id')::bigint and status = 'pending' and not_posted;
  if not found then return jsonb_build_object('ok', false, 'error', 'not pending'); end if;
  return jsonb_build_object('ok', true);
end
$fn$;

-- batch_sent: the POST returned a batch id, or the collector found this row's batch at Anthropic by the ledger
-- id in its custom_ids. With adopt, a row that was already given up as lost ('failed', no batch id) also takes the
-- batch, so it is collected for its cost and deleted. Its photos stay attached to it while it is watched (26 hours,
-- photo_ai_batch_abort), so its answers are used; a photo that left it meanwhile is skipped by the collect.
-- Round 14: guess true (with adopt, a pending row only): the batch was not found by its marker but by size and time -
-- the only ended batch of its size made then, whose results could not be read for 26 hours; the note says so.
create or replace function public.photo_ai_batch_sent(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_id bigint := (p->>'ledger_id')::bigint; v_bid text := p->>'batch_id';
  v_adopt boolean := coalesce((p->>'adopt')::boolean, false); v_st text;
  v_guess boolean := coalesce((p->>'guess')::boolean, false);
begin
  if v_bid is null or v_bid !~ '^[A-Za-z0-9_-]{6,100}$' then return jsonb_build_object('ok', false, 'error', 'bad batch id'); end if;
  if exists (select 1 from public.photo_ai_batches where batch_id = v_bid) then
    return jsonb_build_object('ok', false, 'error', 'batch already known');
  end if;
  select status into v_st from public.photo_ai_batches where id = v_id and batch_id is null for update;
  if v_guess and not (v_adopt and v_st is not distinct from 'pending') then
    return jsonb_build_object('ok', false, 'error', 'not pending');
  end if;
  if v_st = 'pending' then
    update public.photo_ai_batches set status = 'submitted', batch_id = v_bid, submitted_at = now(), not_posted = false,
           note = case when v_guess then 'adopted by size and time: its POST reply was lost, and this batch (the only one of its size made then) ended but its results could not be read for 26 hours'
                       when note like 'waiting:%' then null else note end
     where id = v_id;
    update public.photo_ai_queue set status = 'submitted', updated_at = now() where ledger_id = v_id and status = 'sending';
    -- a batch POST Anthropic accepted ends a run of 429s (photo_ai_too_many); updated_at is left alone
    if not v_adopt then
      update public.photo_ai_state set post_429_in_row = 0, post_hold_until = null
       where id = 1 and (post_429_in_row <> 0 or post_hold_until is not null);
    end if;
    return jsonb_build_object('ok', true);
  end if;
  if v_st = 'failed' and v_adopt then
    update public.photo_ai_batches
       set status = 'submitted', batch_id = v_bid, submitted_at = now(),
           note = left(coalesce(note || '; ', '') || 'its batch turned up at Anthropic later and was adopted', 300)
     where id = v_id;
    return jsonb_build_object('ok', true, 'orphan', true);
  end if;
  return jsonb_build_object('ok', false, 'error', 'not pending');
end
$fn$;

-- batch_abort: the POST failed (or a pending row was never matched): its photos go back, no try used. A row given up
-- as lost (note 'lost: ...') keeps its photos attached (ledger_id): photo_ai_work and photo_ai_claim skip them while it
-- is watched (26 hours from when it was made), so a batch that turns up late is never paid for twice, and when it does
-- turn up its answers are used. Round 21: after the watch they stay held, as a set-aside batch's do (photo_ai_held
-- pauses the job), until a person resumes it.
-- Round 14: a row given up as lost with book true, or one that waited on an ENDED batch of its size whose results
-- could not be read (photo_ai_batch_waiting marked it 'waiting: ...'), is booked at its reserved amount: that batch may
-- have been its own, and billed. Otherwise a lost row is booked at nothing (no batch of it was seen at Anthropic).
create or replace function public.photo_ai_batch_abort(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare v_id bigint := (p->>'ledger_id')::bigint; v_n int; v_book boolean;
begin
  update public.photo_ai_batches
     set status = 'failed', note = left(p->>'note', 300), lease_until = null,
         cost_usd = case when coalesce((p->>'book')::boolean, false) or coalesce(note, '') like 'waiting:%' then reserved_usd end
   where id = v_id and status = 'pending'
  returning cost_usd is not null into v_book;
  if not found then return jsonb_build_object('ok', false, 'error', 'not pending'); end if;
  update public.photo_ai_queue
     set status = 'waiting', lease_until = null, updated_at = now(),
         ledger_id = case when p->>'note' like 'lost:%' then v_id end
   where ledger_id = v_id and status in ('sending', 'submitted');
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'released', v_n, 'booked', v_book);
end
$fn$;

-- batch_waiting (round 14): a pending row kept waiting by an ENDED batch of its size, made at the same time, whose
-- results could not be read (or came down empty). Marks the row ('waiting: ...', the batch ids) so that when it is
-- given up later its reserved amount is booked (photo_ai_batch_abort): that batch may have been its own, and billed.
create or replace function public.photo_ai_batch_waiting(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare v_ids text := (select string_agg(x, ', ') from jsonb_array_elements_text(
                          case when jsonb_typeof(p->'batch_ids') = 'array' then p->'batch_ids' else '[]'::jsonb end) as x
                        where x ~ '^[A-Za-z0-9_-]{6,100}$');
begin
  update public.photo_ai_batches
     set note = left('waiting: an ended batch of its size made then could not be read (' || coalesce(v_ids, '') || ')', 300)
   where id = (p->>'ledger_id')::bigint and status = 'pending';
  return jsonb_build_object('ok', found);
end
$fn$;

-- batch_gone: Anthropic will not show a batch this job sent. mark 'gone' (a 404 to the key that sent it, or a batch
-- older than the 29 days Anthropic keeps one): the row is closed as failed with its reserved amount booked as spent
-- (it may have been billed; nothing can be measured any more) and its photos go back with NO try used.
-- mark 'unseen' (a 404 to another key): only a note, so photo_describe_abandon_unseen.sql can find the row; the
-- photos stay with the batch and the route pauses the job.
-- mark 'delete_unseen' (round 14): a batch left only to delete at Anthropic (collected, closed as gone, or set aside
-- past its 26 hours) whose delete got a 404 from another key: delete_unseen_at is set (its note is left as it is) and
-- it stays on the to-delete list; the route pauses the job. photo_describe_abandon_unseen.sql gives its delete up.
create or replace function public.photo_ai_batch_gone(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare v_id bigint := (p->>'ledger_id')::bigint; v_why text := left(coalesce(p->>'why', ''), 200); v_n int;
begin
  if p->>'mark' = 'unseen' then
    update public.photo_ai_batches set note = left('unseen: ' || v_why, 300)
     where id = v_id and status in ('submitted', 'collecting');
    return jsonb_build_object('ok', found);
  end if;
  if p->>'mark' = 'delete_unseen' then
    update public.photo_ai_batches set delete_unseen_at = coalesce(delete_unseen_at, now())
     where id = v_id and batch_id is not null and deleted_at is null
       and (status in ('collected', 'failed') or abandoned_at is not null);
    return jsonb_build_object('ok', found);
  end if;
  if p->>'mark' is distinct from 'gone' then return jsonb_build_object('ok', false, 'error', 'bad mark'); end if;
  update public.photo_ai_batches
     set status = 'failed', cost_usd = reserved_usd, lease_until = null, note = left('gone: ' || v_why, 300)
   where id = v_id and status in ('submitted', 'collecting');
  if not found then return jsonb_build_object('ok', false, 'error', 'not open'); end if;
  update public.photo_ai_queue set status = 'waiting', ledger_id = null, lease_until = null, updated_at = now()
   where ledger_id = v_id and status in ('sending', 'submitted');
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'released', v_n);
end
$fn$;

-- control: up to n photos this job already described from Cardinal photo storage (Perch display copies and CompanyCam
-- photos' own copies). When most of a pass failed there, the route loads these: if one loads, storage is up and the
-- failures are those photos' own. Reads only; the paths go to the route, never into a reply or the ledger.
-- Only our own storage: never a source that can die. The CompanyCam CDN is never judged as a host (it never pauses
-- the job; a photo it refuses for good has lost that source), so there is no control photo from it.
create or replace function public.photo_ai_control(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public, pg_temp
as $fn$
declare v_n int := least(greatest(coalesce((p->>'n')::int, 3), 1), 10);
begin
  if p->>'host' = 'storage' then
    -- Perch display copies and CompanyCam photos' own copies (cc/<id>.jpg) already described
    return jsonb_build_object('ok', true, 'items', coalesce((
      select jsonb_agg(y.v) from (
        (select jsonb_build_object('source', 'pp', 'id', x.id::text, 'kind', 'storage', 'src', x.storage_path) as v
           from public.project_photos x
          where x.ai_model is not null and x.storage_path is not null
          order by x.ai_described_at desc nulls last limit v_n)
        union all
        (select jsonb_build_object('source', 'cc', 'id', c.id, 'kind', 'storage', 'src', 'cc/' || c.id || '.jpg')
           from public.companycam_photos c
          where c.ai_model is not null and c.id ~ '^[0-9]{1,20}$'
            and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = 'cc/' || c.id || '.jpg')
          order by c.ai_captioned_at desc nulls last limit v_n)) y), '[]'::jsonb));
  end if;
  return jsonb_build_object('ok', false, 'error', 'bad host');
end
$fn$;

-- held (round 20): the rows whose photos were sent and given up, whose 26-hour watch is over and whose photos no
-- person has let go yet (released_at null), and how many photos they hold. Round 21: the same one rule for both kinds
-- of row given up after its photos were sent - a batch set aside (abandoned_at: its results never came down; watched
-- 26 hours from then) and a row given up as lost (note 'lost: ...': the POST's reply was lost and its batch could not be
-- found or read; watched 26 hours from when it was made). Anthropic ends a batch within 24 hours, so by then any batch
-- of either has ended and nothing of it came down: the route pauses the job while any is left (api/_describe.js
-- heldPause), and only a resume lets their photos go (photo_ai_state_set clear_hold, photo_describe_resume.sql: both
-- release exactly the ledger_ids listed here). Small: a few rows of photo_ai_batches and the queue rows of those
-- batches through photo_ai_queue_ledger.
create or replace function public.photo_ai_held()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  with h as (
    select b.id from public.photo_ai_batches b
     where b.released_at is null
       and ((b.abandoned_at is not null and b.abandoned_at <= now() - interval '26 hours'
             and b.status in ('collecting', 'failed'))
         or (b.abandoned_at is null and b.status = 'failed' and b.batch_id is null and b.note like 'lost:%'
             and b.created_at <= now() - interval '26 hours')))
  select jsonb_build_object(
    'batches', (select count(*) from h),
    'ledger_ids', coalesce((select jsonb_agg(h.id order by h.id) from h), '[]'::jsonb),
    'photos', (select count(*) from public.photo_ai_queue q where q.ledger_id in (select h.id from h)))
$fn$;
-- an internal helper (photo_ai_batch_list and photo_ai_state call it): callable by no role of its own
revoke all on function public.photo_ai_held() from public, anon, authenticated;

-- batch_list: what the collector has to look at, plus recent batch ids (to match a pending row after a crash).
-- 'open': the batches in flight (a test call booked by photo_ai_probe_open is not a batch: never listed), the collected
-- ones not yet deleted at Anthropic, and (for 30 days) the ones closed
-- as gone by a 404 to the key that sent them - if that 404 was a passing fault the batch is still there, so the
-- collector deletes it too (a 404 to the delete settles it).
-- 'watch': rows given up as lost (note 'lost: ...') in the last 26 hours. The collector keeps looking for their
-- batches by marker, so one that shows up late at Anthropic is still collected for its cost and deleted. Round 21:
-- past the 26 hours such a row's photos are NOT back either: it is in 'held' until a person resumes.
-- Round 13: 'watch' also holds the batches set aside in the last 26 hours because their results never came down
-- (abandoned_at; these have a batch_id): the collector reads each again at most once an hour (its lease), and collects
-- it if its results come down. Past the 26 hours such a batch is in 'open', only to be deleted at Anthropic; round
-- 20: its photos are NOT back then: they stay held (photo_ai_open_ledger) and the batch is in 'held' (photo_ai_held),
-- which pauses the job until a person resumes it. A pending row carries not_posted (photo_ai_batch_posting).
create or replace function public.photo_ai_batch_list(p jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  return jsonb_build_object('ok', true,
    'open', coalesce((select jsonb_agg(jsonb_build_object('ledger_id', b.id, 'batch_id', b.batch_id, 'kind', b.kind,
                       'status', b.status, 'n', b.n, 'created_at', b.created_at, 'submitted_at', b.submitted_at,
                       'lease_until', b.lease_until, 'key_tag', b.key_tag, 'not_posted', b.not_posted,
                       'abandoned_at', b.abandoned_at,
                       'age_s', extract(epoch from now() - b.created_at)::int) order by b.id)
                        from public.photo_ai_batches b
                       where (b.status in ('pending', 'submitted', 'collecting') and b.kind <> 'probe' and b.abandoned_at is null)
                          or (b.status = 'collected' and b.batch_id is not null and b.deleted_at is null)
                          or (b.status = 'failed' and b.batch_id is not null and b.deleted_at is null
                              and b.note like 'gone: not found%' and b.created_at > now() - interval '30 days')
                          or (b.abandoned_at is not null and b.abandoned_at <= now() - interval '26 hours'
                              and b.status in ('collecting', 'failed') and b.batch_id is not null and b.deleted_at is null
                              and b.created_at > now() - interval '30 days')), '[]'::jsonb),
    'watch', coalesce((select jsonb_agg(jsonb_build_object('ledger_id', b.id, 'n', b.n, 'created_at', b.created_at,
                         'batch_id', b.batch_id, 'kind', b.kind, 'status', b.status, 'lease_until', b.lease_until,
                         'key_tag', b.key_tag, 'abandoned_at', b.abandoned_at,
                         'age_s', extract(epoch from now() - b.created_at)::int) order by b.id)
                         from public.photo_ai_batches b
                        where (b.status = 'failed' and b.batch_id is null and b.note like 'lost:%'
                               and b.created_at > now() - interval '26 hours')
                           or (b.abandoned_at > now() - interval '26 hours' and b.status in ('collecting', 'failed')
                               and b.deleted_at is null)), '[]'::jsonb),
    'known_ids', coalesce((select jsonb_agg(b.batch_id) from public.photo_ai_batches b
                            where b.batch_id is not null and b.created_at > now() - interval '3 days'), '[]'::jsonb),
    'held', public.photo_ai_held());
end
$fn$;

-- batch_take: one collector at a time per batch (a lease; a collector that died lets go after it runs out)
-- Round 13: abandoned true takes a batch set aside (photo_ai_batch_abandon) to read it once more, only while it is
-- watched (26 hours from abandoned_at) and its lease has run out: it is 'collecting' again, its reserved amount held
-- (no longer booked as spent) until photo_ai_batch_collect measures it, or photo_ai_batch_abandon books it again.
create or replace function public.photo_ai_batch_take(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_id bigint := (p->>'ledger_id')::bigint;
  v_lease int := least(greatest(coalesce((p->>'lease_minutes')::int, 10), 1), 60);
  b public.photo_ai_batches;
begin
  if coalesce((p->>'abandoned')::boolean, false) then
    update public.photo_ai_batches
       set status = 'collecting', cost_usd = null, lease_until = now() + make_interval(mins => v_lease)
     where id = v_id and abandoned_at > now() - interval '26 hours' and deleted_at is null and batch_id is not null
       and status in ('failed', 'collecting') and coalesce(lease_until, '-infinity'::timestamptz) < now()
    returning * into b;
  else
    update public.photo_ai_batches set status = 'collecting', lease_until = now() + make_interval(mins => v_lease)
     where id = v_id and abandoned_at is null and (status = 'submitted' or (status = 'collecting' and lease_until < now()))
    returning * into b;
  end if;
  if not found then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'ledger_id', b.id, 'batch_id', b.batch_id, 'kind', b.kind, 'n', b.n,
                            'model', b.model, 'items', b.items);
end
$fn$;

-- batch_collect: the job's one writer of the description columns (the CHECKs hold for any writer; the service
-- key the route holds could write other columns if the route's code were wrong). One transaction per batch: each passing
-- answer's choices are checked again (photo_ai_choices_ok), the sentence is built HERE from them
-- (photo_ai_sentence) and must be exactly the one the route built (a difference is a bug in one of the two
-- builders: nothing is stored, the photo is sent once more), and written (only if the photo has no Haiku
-- description yet); each failed answer uses one try; a result Anthropic did not complete
-- (server error, expired, canceled: release true) goes back with NO try used, as a soft failure with a
-- growing wait (photo_ai_soft_fail); the ledger row records the measured cost. Calling it twice changes nothing.
create or replace function public.photo_ai_batch_collect(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_id      bigint := (p->>'ledger_id')::bigint;
  v_model   text := p->>'model';
  v_cost    numeric := (p->>'cost_usd')::numeric;
  b         public.photo_ai_batches;
  o         record;
  v_rule    text;
  v_retry   boolean;
  v_text    text;
  v_rows    int;
  v_st      text;
  v_written int := 0; v_already int := 0; v_failed int := 0; v_gave_up int := 0; v_db int := 0; v_skip int := 0; v_lost int := 0;
  v_rel     int := 0;
  v_lost_usd numeric := 0;          -- the requests with no result line, booked at their reserved worst case
  v_first   text[];                -- '<source> <id>' of each photo sent in this batch for the first time (item a = 1, not marked r)
  v_first_answered int := 0;        -- of those, how many were answered (passed or broke a rule; not a server error)
  v_first_stored   int := 0;        -- and how many of those answers were stored
  v_ok      text[] := '{}';         -- '<source> <id>' of each photo whose answer the database accepted
  v_dbr     jsonb := '{}'::jsonb;   -- '<source> <id>' -> the database rule that refused its answer
  v_dbrules jsonb := '{}'::jsonb;   -- 'database: <rule>' -> how many answers it refused
  v_samples jsonb;
begin
  select * into b from public.photo_ai_batches where id = v_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no such batch'); end if;
  if b.status = 'collected' then return jsonb_build_object('ok', true, 'already', true); end if;
  if b.status <> 'collecting' then return jsonb_build_object('ok', false, 'error', 'not collecting'); end if;
  -- the model written into the photo rows: only one the job prices (photo_ai_models, generated from PRICES in
  -- api/_describe.js), and only the one this batch was opened for. The CHECKs hold ai_model to the same list for
  -- any writer.
  if v_model is null or not (v_model = any(public.photo_ai_models())) or v_model is distinct from b.model then
    return jsonb_build_object('ok', false, 'error', 'bad model');
  end if;
  if v_cost is null or v_cost < 0 or v_cost > 100 then return jsonb_build_object('ok', false, 'error', 'bad cost'); end if;
  -- a marked photo (r: true, put back by a refusal wave or a request error / unreadable image wave) re-sent with no try
  -- spent is a retry, not a first answer (round 16): the run's pass check leaves it out, as the pilot's does
  v_first := array(select (x->>'s') || ' ' || (x->>'id') from jsonb_array_elements(coalesce(b.items, '[]'::jsonb)) as x
                    where (x->>'a') = '1' and not coalesce((x->>'r')::boolean, false));

  -- answered: the route's mark for an outcome from a result Anthropic completed (it passed, or broke a rule); a
  -- caller that does not mark them: only the ones that passed
  for o in select * from jsonb_to_recordset(coalesce(p->'outcomes', '[]'::jsonb))
                as x(source text, id text, ok boolean, text text, choices jsonb, rule text, retry boolean, release boolean,
                     answered boolean)
  loop
    perform 1 from public.photo_ai_queue q where q.source = o.source and q.photo_id = o.id and q.ledger_id = v_id for update;
    if not found then v_skip := v_skip + 1; continue; end if;
    if (o.source || ' ' || o.id) = any(v_first) and coalesce(o.answered, o.ok, false) then
      v_first_answered := v_first_answered + 1;
    end if;
    v_rule := null; v_retry := coalesce(o.retry, true);
    if coalesce(o.release, false) and not coalesce(o.ok, false) then
      v_st := public.photo_ai_soft_fail(o.source, o.id, coalesce(o.rule, 'server error'));
      if v_st = 'waiting' then v_rel := v_rel + 1;
      elsif v_st = 'gave_up' then v_gave_up := v_gave_up + 1;
      else v_failed := v_failed + 1; end if;
      continue;
    end if;
    if coalesce(o.ok, false) then
      v_text := null;
      if not public.photo_ai_choices_ok(o.choices) then v_rule := 'bad choices';
      else
        v_text := public.photo_ai_sentence(o.choices);
        if v_text is distinct from o.text then v_rule := 'sentence differs'; end if;
      end if;
      if v_rule is null then
        if o.source = 'cc' then
          update public.companycam_photos
             set ai_description = v_text, ai_choices = o.choices, ai_model = v_model, ai_captioned_at = now()
           where id = o.id and ai_model is null;
          get diagnostics v_rows = row_count;
        elsif o.id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
          -- round 17: a Perch id is checked as a uuid in its text form first (so the cast cannot fail, and it matches
          -- exactly the rows id::text = o.id did), then compared uuid to uuid: the primary key finds the row (before,
          -- id::text = o.id read the whole table once per Perch photo)
          update public.project_photos
             set ai_description = v_text, ai_choices = o.choices, ai_model = v_model, ai_described_at = now()
           where id = o.id::uuid and ai_model is null;
          get diagnostics v_rows = row_count;
        else
          v_rows := 0;
        end if;
        -- done: tries reset, so clearing ai_model later (a re-describe) gives the photo two fresh tries
        update public.photo_ai_queue
           set status = 'done', attempts = 0, last_rule = null, ledger_id = null, lease_until = null,
               soft_fails = 0, soft_rule = null, not_before = null, updated_at = now()
         where source = o.source and photo_id = o.id;
        if v_rows = 1 then v_written := v_written + 1; else v_already := v_already + 1; end if;
        if (o.source || ' ' || o.id) = any(v_first) then v_first_stored := v_first_stored + 1; end if;
        v_ok := v_ok || (o.source || ' ' || o.id);
        continue;
      end if;
      v_rule := 'database: ' || v_rule; v_retry := true; v_db := v_db + 1;
      v_dbr := v_dbr || jsonb_build_object(o.source || ' ' || o.id, v_rule);
      v_dbrules := v_dbrules || jsonb_build_object(v_rule, coalesce((v_dbrules->>v_rule)::int, 0) + 1);
    else
      v_rule := coalesce(o.rule, 'unknown');
    end if;
    update public.photo_ai_queue
       set attempts = attempts + 1, last_rule = left(v_rule, 80),
           status = case when attempts + 1 >= 2 or not v_retry then 'gave_up' else 'failed' end,
           ledger_id = null, lease_until = null, updated_at = now()
     where source = o.source and photo_id = o.id
    returning (status = 'gave_up') into v_retry;
    if v_retry then v_gave_up := v_gave_up + 1; else v_failed := v_failed + 1; end if;
  end loop;

  -- photos of this batch with no result line at all: one try used. The route calls this with lines missing only when
  -- Anthropic's own file lacks them (the same short file came down 3 times in a row; a short or empty download is a
  -- failed download, photo_ai_batch_dl_failed, and nothing is booked from it). Each such request may still have been
  -- billed, and its usage is not known: it is booked at its share of the batch's reserved worst case (round 12; it
  -- was booked at $0).
  update public.photo_ai_queue
     set attempts = attempts + 1, last_rule = 'no result',
         status = case when attempts + 1 >= 2 then 'gave_up' else 'failed' end,
         ledger_id = null, lease_until = null, updated_at = now()
   where ledger_id = v_id;
  get diagnostics v_lost = row_count;
  if v_lost > 0 then
    v_lost_usd := round(b.reserved_usd * v_lost / greatest(b.n, v_lost, 1), 8);
    v_cost := v_cost + v_lost_usd;
  end if;

  -- the samples kept for the read-only check are judged AFTER the database's own rules: the route builds them
  -- before this verdict, so an answer this function refused (or did not use: a photo no longer with this batch)
  -- keeps only its rule, never its words. A sample the route refused keeps only its rule too. A kept sample holds
  -- choices from the lists and the sentence this database builds from them, nothing the route wrote itself.
  select coalesce(jsonb_agg(case
           when e.v ? 'description' then
             case when (it.v->>'s') || ' ' || (it.v->>'id') = any(v_ok)
                   and public.photo_ai_choices_ok(e.v->'choices')
                   and public.photo_ai_sentence(e.v->'choices') is not distinct from (e.v->>'description')
                    then jsonb_build_object('c', e.v->'c', 'description', public.photo_ai_sentence(e.v->'choices'), 'choices', e.v->'choices')
                  when (it.v->>'s') || ' ' || (it.v->>'id') = any(v_ok)
                    then jsonb_build_object('c', e.v->'c', 'rule', 'sample differs')
                  when v_dbr ? ((it.v->>'s') || ' ' || (it.v->>'id'))
                    then jsonb_build_object('c', e.v->'c', 'rule', v_dbr->((it.v->>'s') || ' ' || (it.v->>'id')))
                  else jsonb_build_object('c', e.v->'c', 'rule', 'not used') end
           else jsonb_build_object('c', e.v->'c', 'rule', left(coalesce(e.v->>'rule', 'unknown'), 80)) end
         order by e.o), '[]'::jsonb)
    into v_samples
    from jsonb_array_elements(case when jsonb_typeof(p->'samples') = 'array' then p->'samples' else '[]'::jsonb end)
           with ordinality as e(v, o)
    left join lateral (select x.v from jsonb_array_elements(b.items) as x(v) where x.v->>'c' = e.v->>'c' limit 1) it on true
   where jsonb_typeof(e.v) = 'object' and jsonb_typeof(e.v->'c') = 'string';

  update public.photo_ai_batches
     set status = 'collected', collected_at = now(), lease_until = null, model = v_model,
         cost_usd = v_cost, usage = p->'usage', samples = case when p ? 'samples' then v_samples end,
         counts = coalesce(p->'counts', '{}'::jsonb) || jsonb_build_object('written', v_written, 'already', v_already,
                    'retry_later', v_failed, 'gave_up', v_gave_up, 'database_refused', v_db, 'not_in_batch', v_skip,
                    'no_result', v_lost, 'no_result_usd', v_lost_usd, 'released', v_rel, 'not_stored', v_failed + v_gave_up + v_lost,
                    'database_rules', v_dbrules, 'first_answered', v_first_answered, 'first_stored', v_first_stored)
   where id = v_id;
  -- a batch set aside and read after all (round 13): say so on its row
  if b.abandoned_at is not null then
    update public.photo_ai_batches
       set note = left(coalesce(note, '') || '; its results came down later and it was collected', 300)
     where id = v_id;
  end if;
  -- a download that worked ends a run of failed ones (photo_ai_batch_dl_failed) and of batches set aside; updated_at is
  -- left alone (it marks the job's last change of state, which recent_runs counts from)
  update public.photo_ai_state set dl_fails_in_row = 0, dl_run = '{}', dl_run_at = '{}', dl_abandoned_in_row = 0
   where id = 1 and (dl_fails_in_row <> 0 or cardinality(dl_run) <> 0 or cardinality(dl_run_at) <> 0 or dl_abandoned_in_row <> 0);
  return jsonb_build_object('ok', true, 'written', v_written, 'already', v_already, 'retry_later', v_failed,
                            'gave_up', v_gave_up, 'database_refused', v_db, 'not_in_batch', v_skip, 'no_result', v_lost,
                            'no_result_usd', v_lost_usd, 'released', v_rel);
end
$fn$;

create or replace function public.photo_ai_batch_deleted(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
-- Round 13: a batch set aside (abandoned_at) is deleted at Anthropic only once its 26 hours are over (photo_ai_batch_list
-- lists it in 'open' then); it is closed as failed with its reserved amount booked, as when it was set aside. Round 20:
-- the row is kept as evidence and its photos stay held (photo_ai_open_ledger) until a person resumes the job.
begin
  update public.photo_ai_batches
     set deleted_at = now(),
         status      = case when abandoned_at is not null and status <> 'collected' then 'failed' else status end,
         cost_usd    = case when abandoned_at is not null and status <> 'collected' then coalesce(cost_usd, reserved_usd) else cost_usd end,
         lease_until = case when abandoned_at is not null and status <> 'collected' then null else lease_until end
   where id = (p->>'ledger_id')::bigint and deleted_at is null
     and (status = 'collected' or (status = 'failed' and note like 'gone:%')
          or (abandoned_at is not null and abandoned_at <= now() - interval '26 hours' and status in ('failed', 'collecting')));
  return jsonb_build_object('ok', found);
end
$fn$;

-- batch_dl_failed: a batch's results could not be downloaded (it has ended and this key sees it). Counts the failure
-- on the batch (dl_fails) and for the job: dl_run (round 13) holds the ledger id of each failure since the last
-- download that worked (photo_ai_batch_collect empties it; the last 50 are kept), dl_fails_in_row its length. Returns
-- batch_fails, job_in_row, job_batches (how many different batches the run holds), job_passes, job_span_s (round 17),
-- same, abandoned_in_row, counted. The route (api/_describe.js downloadsFailing) sets a batch aside at its third
-- failure (photo_ai_batch_abandon), and pauses the job only on a run across different batches, on 3 passes over at
-- least 30 minutes. A batch already set aside is not counted here (not open). updated_at is left alone.
-- Round 12: sig (16 hex characters, optional) is the fingerprint of a download that came down whole but short (an
-- empty file, or lines missing). The same sig again counts on (dl_same); anything else starts it again (no sig: 0).
-- The route settles such a batch only when the very same short file came down 3 times in a row (Anthropic's own file
-- then lacks those lines), and books each missing request at its reserved worst case (photo_ai_batch_collect).
-- Round 14:
--   settle_reads (optional, the route's dlFailStop + shortReadSettle): a short read (sig set) of a batch with fewer
--     failed reads than that can still settle, so it is NOT added to the job's run (dl_run): several batches coming
--     down short at once no longer pause the job before any could settle. One that never settles is set aside at its
--     last read (photo_ai_batch_abandon), and two set aside in a row pause.
--   aside true: a read of a batch SET ASIDE (taken again by photo_ai_batch_take abandoned, so 'collecting') that was
--     not whole: counted on the batch alone (dl_fails, dl_sig, dl_same), never in the job's counts - so a set-aside
--     batch whose own file lacks lines settles the same way (the route then collects it with missing_settled).
-- Round 17: the job's run also keeps its passes (dl_run_at: one epoch second per pass; a failure less than 75 s - the
--   pass lease - after the run's last entry is the same pass), and returns job_passes and job_span_s: the route pauses
--   only on failures on 3 passes over at least 30 minutes with no download working in between, so a brief burst (one
--   pass with several ended batches each failing once) never pauses. job false (optional): counted on the batch alone,
--   never in the job's counts (the route's results 429 past the watch hours: a 429 waits, it is no outage).
-- Round 19: round 18's 60-minute window is taken out again (it let an outage that never ends go unpaused when
--   batches end more than an hour apart: each was set aside, its photos came back and were sent and paid for again).
--   The run has no time limit: only a download that works (or a resume) starts it again. A batch set aside stays in
--   it as evidence, so one later failure of another batch with nothing working in between can pause; a pause needs
--   a resume, which is the safe direction.
create or replace function public.photo_ai_batch_dl_failed(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_id bigint := (p->>'ledger_id')::bigint; v_sig text := p->>'sig'; v_b int; v_s int; v_run bigint[]; v_at bigint[]; v_ab int;
  v_aside boolean := coalesce((p->>'aside')::boolean, false);
  v_job boolean := coalesce((p->>'job')::boolean, true);
  v_settle int := least(greatest(coalesce((p->>'settle_reads')::int, 0), 0), 100);
  v_now bigint := extract(epoch from now())::bigint;
begin
  if v_sig is not null and v_sig !~ '^[0-9a-f]{16}$' then return jsonb_build_object('ok', false, 'error', 'bad sig'); end if;
  update public.photo_ai_batches
     set dl_fails = least(dl_fails + 1, 10000),
         dl_same = case when v_sig is null then 0 when dl_sig is not distinct from v_sig then least(dl_same + 1, 10000) else 1 end,
         dl_sig = v_sig
   where id = v_id and kind <> 'probe'
     and case when v_aside then status = 'collecting' and abandoned_at is not null and deleted_at is null
              else status in ('submitted', 'collecting') and abandoned_at is null end
  returning dl_fails, dl_same into v_b, v_s;
  if not found then return jsonb_build_object('ok', false, 'error', 'not open'); end if;
  v_job := v_job and not v_aside and not (v_sig is not null and v_b < v_settle);
  if not v_job then
    -- not counted in the job's run (see above)
    select dl_run, dl_run_at, dl_abandoned_in_row into v_run, v_at, v_ab from public.photo_ai_state where id = 1;
  else
    update public.photo_ai_state
       set dl_run = (dl_run || v_id)[greatest(1, cardinality(dl_run) + 1 - 49):],
           dl_fails_in_row = least(cardinality(dl_run) + 1, 50),
           dl_run_at = case when cardinality(dl_run_at) = 0 or v_now - dl_run_at[cardinality(dl_run_at)] >= 75
                            then (dl_run_at || v_now)[greatest(1, cardinality(dl_run_at) + 1 - 49):] else dl_run_at end
     where id = 1
    returning dl_run, dl_run_at, dl_abandoned_in_row into v_run, v_at, v_ab;
  end if;
  return jsonb_build_object('ok', true, 'batch_fails', v_b, 'job_in_row', cardinality(v_run),
                            'job_batches', (select count(distinct x) from unnest(v_run) as x),
                            'job_passes', cardinality(v_at), 'job_span_s', coalesce(v_at[cardinality(v_at)] - v_at[1], 0),
                            'same', v_s, 'abandoned_in_row', v_ab,
                            'counted', v_job);
end
$fn$;

-- batch_abandon (round 13): a batch whose results failed to download 3 times (the route's dlFailStop) is set aside, so
-- one batch whose file never comes down can neither hold the job nor pause it again after each resume. Its row is
-- closed as 'failed' with its reserved amount booked as spent (it was made, and may have been billed; nothing could be
-- measured), abandoned_at = now, and a lease of lease_minutes (default 60): the collector reads it again at most that
-- often while it is watched, 26 hours from abandoned_at, and collects it for its measured cost if it comes down. Its
-- photos stay with it (photo_ai_open_ledger); it is then deleted at Anthropic, and (round 20) its photos stay held
-- until a person resumes the job (photo_ai_held pauses it; the resume sets released_at). Round 20 also takes round
-- 18's late-adopted shortcut out again (a pending row adopted after 26 hours had abandoned_at set to when it was made,
-- so its photos went back the same pass it was set aside and were sent and paid for again during an outage): this is
-- round 17's function again, only the note's words changed. The first time, dl_abandoned_in_row counts on (shown only) and the note says so; round 17: its failures
-- stay in the job's run (dl_run, dl_run_at), which is the job's evidence of an outage - the run pauses only across
-- batches and over 30 minutes, so this batch alone never pauses it. Called again for a batch already set aside (it was
-- read once more and failed again), only its booking and lease are put back: no count changes. Returns {ok, first,
-- abandoned_in_row}.
create or replace function public.photo_ai_batch_abandon(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_id bigint := (p->>'ledger_id')::bigint;
  v_lease int := least(greatest(coalesce((p->>'lease_minutes')::int, 60), 1), 600);
  b public.photo_ai_batches; v_first boolean; v_ab int;
begin
  select * into b from public.photo_ai_batches where id = v_id for update;
  if not found or b.kind = 'probe' or b.batch_id is null or b.deleted_at is not null
     or b.status not in ('submitted', 'collecting') then
    return jsonb_build_object('ok', false, 'error', 'not open');
  end if;
  v_first := b.abandoned_at is null;
  update public.photo_ai_batches
     set status = 'failed', cost_usd = reserved_usd, lease_until = now() + make_interval(mins => v_lease),
         abandoned_at = coalesce(abandoned_at, now()),
         note = case when v_first then left('abandoned: ' || coalesce(p->>'why', 'its results failed to download') ||
                                            '; its photos are held with it until a person resumes the job, '
                                            || 'never back on their own', 300)
                     else note end
   where id = v_id;
  if v_first then
    -- reason (optional): said once in the state reason, only while the job is working (a paused job keeps the reason it
    -- paused for); updated_at is left alone
    update public.photo_ai_state
       set dl_abandoned_in_row = dl_abandoned_in_row + 1,
           reason = case when p ? 'reason' and mode in ('dry_run', 'pilot', 'run') then left(p->>'reason', 400) else reason end
     where id = 1
    returning dl_abandoned_in_row into v_ab;
  else
    select dl_abandoned_in_row into v_ab from public.photo_ai_state where id = 1;
  end if;
  return jsonb_build_object('ok', true, 'first', v_first, 'abandoned_in_row', v_ab);
end
$fn$;

-- probe_log: settles the test call photo_ai_probe_open booked (ledger_id), by what came back:
--   'answered': its measured cost (usage), at most $5; ok true also records that the request shape is proved;
--   'refused':  Anthropic refused it outright (a 4xx: invalid, 401, 403, 404, 413, 429) - not billed, cost 0;
--   anything else ('no clear answer': no reply, a timeout, a 5xx): it may have been billed and nothing was measured, so
--               its worst case (reserved_usd) is booked.
-- A row already settled (photo_ai_tick booked its worst case because the pass looked dead) keeps that cost; ok true
-- still records probe_ok.
-- Round 11: a test call booked BEFORE the last undo (its ledger id is at or below pilot_after_id, which
-- photo_describe_undo_descriptions.sql sets to the ledger's last id) never sets probe_ok: an undo run while the call
-- was in flight sets probe_ok false, and the call's answer, logged after it, must not set it back to true - the build
-- the job resumes with has to prove its request again. Its cost is still settled as above. An answered call (any
-- answer) also ends a run of 429s (photo_ai_too_many).
create or replace function public.photo_ai_probe_log(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_cost numeric := greatest(coalesce((p->>'cost_usd')::numeric, 0), 0);
  v_id   bigint := (p->>'ledger_id')::bigint;
  v_out  text := coalesce(p->>'outcome', 'no clear answer');
  b      public.photo_ai_batches;
  v_proved boolean := false;
begin
  if v_cost > 5 then return jsonb_build_object('ok', false, 'error', 'bad cost'); end if;
  select * into b from public.photo_ai_batches where id = v_id and kind = 'probe' for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no such test call'); end if;
  if b.status = 'pending' then
    update public.photo_ai_batches
       set status       = case when v_out = 'answered' then 'collected' else 'failed' end,
           cost_usd     = case when v_out = 'answered' then v_cost when v_out = 'refused' then 0 else reserved_usd end,
           usage        = case when v_out = 'answered' then p->'usage' end,
           note         = left(coalesce(p->>'note', 'probe'), 300),
           collected_at = now(), deleted_at = now()
     where id = v_id;
  end if;
  if v_out = 'answered' then
    update public.photo_ai_state set post_429_in_row = 0, post_hold_until = null
     where id = 1 and (post_429_in_row <> 0 or post_hold_until is not null);
  end if;
  if v_out = 'answered' and coalesce((p->>'ok')::boolean, false) then
    update public.photo_ai_state set probe_ok = true, updated_at = now(), updated_by = 'describer'
     where id = 1 and v_id > coalesce(pilot_after_id, 0);
    v_proved := found;
  end if;
  return jsonb_build_object('ok', true, 'settled', b.status = 'pending', 'proved', v_proved);
end
$fn$;

-- too_many (round 11): Anthropic answered 429 (too many requests) to a batch POST or to the test call. Counts it in a
-- row (post_429_in_row: back to 0 when a batch POST is accepted, photo_ai_batch_sent; when a test call is answered,
-- photo_ai_probe_log; and at a resume, photo_describe_resume.sql) and holds every new batch and test call for
-- hold_minutes (post_hold_until: photo_ai_batch_open and photo_ai_probe_open refuse until then; collecting, finding
-- and deleting go on). The route pauses the job at the second 429 in a row, or at once when the 429 says a spend
-- limit is reached: neither clears by waiting. updated_at is left alone (it marks the job's last change of state).
create or replace function public.photo_ai_too_many(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare v_n int; v_until timestamptz;
begin
  update public.photo_ai_state
     set post_429_in_row = least(post_429_in_row + 1, 1000),
         post_hold_until = now() + make_interval(mins => least(greatest(coalesce((p->>'hold_minutes')::int, 30), 1), 1440))
   where id = 1
  returning post_429_in_row, post_hold_until into v_n, v_until;
  if not found then return jsonb_build_object('ok', false, 'error', 'no state row'); end if;
  return jsonb_build_object('ok', true, 'in_row', v_n, 'hold_until', v_until);
end
$fn$;

-- the test call's old money check (before round 9), replaced by photo_ai_probe_open, which books the call as well
drop function if exists public.photo_ai_may_send(jsonb);

-- grants: the RPCs to service_role only; the internal helpers to nobody (only the security-definer functions above
-- call them). The list helpers, the model list and the sentence builder (photo_ai_codes ... photo_ai_sentence,
-- photo_ai_models) are the exception:
-- the CHECKs call them, and Postgres checks EXECUTE for whoever writes a photo row (an app session adding a photo,
-- the CompanyCam mirror), so they stay callable by every role. They are pure: they read no table and only return the
-- fixed lists (the same words photo_ai_vocab shows staff).
do $grants$
declare f text;
begin
  foreach f in array array[
    'photo_ai_state(jsonb)', 'photo_ai_state_set(jsonb)', 'photo_ai_claim(jsonb)',
    'photo_ai_unclaim(jsonb)', 'photo_ai_probe_open(jsonb)', 'photo_ai_batch_open(jsonb)', 'photo_ai_batch_sent(jsonb)',
    'photo_ai_batch_abort(jsonb)', 'photo_ai_batch_list(jsonb)', 'photo_ai_batch_take(jsonb)', 'photo_ai_batch_collect(jsonb)',
    'photo_ai_batch_deleted(jsonb)', 'photo_ai_probe_log(jsonb)', 'photo_ai_tick(jsonb)',
    'photo_ai_batch_gone(jsonb)', 'photo_ai_control(jsonb)', 'photo_ai_open_ledger(bigint)', 'photo_ai_batch_dl_failed(jsonb)',
    'photo_ai_too_many(jsonb)', 'photo_ai_batch_abandon(jsonb)', 'photo_ai_batch_posting(jsonb)', 'photo_ai_batch_waiting(jsonb)',
    'project_photos_ai_guard()', 'photo_ai_soft_fail(text, text, text)', 'photo_ai_ppcc_fill()']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if f not in ('project_photos_ai_guard()', 'photo_ai_soft_fail(text, text, text)', 'photo_ai_ppcc_fill()') then
      execute format('grant execute on function public.%s to service_role', f);
    end if;
  end loop;
  foreach f in array array[
    'photo_ai_fields(text)', 'photo_ai_codes(text)', 'photo_ai_phrases(text)', 'photo_ai_cap(text)', 'photo_ai_none(text)',
    'photo_ai_phrase(text, text)', 'photo_ai_join(text[])', 'photo_ai_choices_ok(jsonb)', 'photo_ai_sentence(jsonb)',
    'photo_ai_models()']
  loop
    execute format('grant execute on function public.%s to public', f);
  end loop;
end
$grants$;

-- 9. self-test on this database, inside a block that is always rolled back: claim two waiting photos,
--    open a batch (each custom_id must carry the ledger id), mark it sent, take it, refuse a collect with a model the job
--    does not price, collect one good answer and two
--    bad ones (a choice not in its list; a sentence that is not the one built from the choices), and check that the
--    good one wrote ONLY the description columns, its sentence exactly as built, and the bad ones wrote nothing.
do $selftest$
declare
  r jsonb; v_items jsonb; v_a jsonb; v_b jsonb; v_led bigint; v_before text; v_after text; v_desc text;
  v_good jsonb := '--@@SELFTEST_CHOICES@@'::jsonb;
  v_text text := '--@@SELFTEST_TEXT@@';
  v_model text := (public.photo_ai_models())[1];
begin
  begin
    update public.photo_ai_state set mode = 'pilot' where id = 1;   -- undone with the rest of this block
    -- the newest two, not the pilot's spread over every waiting photo: the lock is held meanwhile. Round 14: the claim
    -- reads only what it takes - the marked photo from the queue, then Perch newest first (487 rows on live), and
    -- CompanyCam only for the room left (none when two Perch photos wait, so no CompanyCam row is read; on a first
    -- apply its _ai_todo index is built only after COMMIT, section 11a). Round 15: with its sources, as every claim -
    -- an old Perch row holding a CompanyCam CDN link is one lookup in photo_ai_ppcc (2d), no longer a read of all of
    -- companycam_photos, so the self-test no longer needs a way round it (round 14's "srcs": false is gone)
    r := public.photo_ai_claim('{"n": 2, "pilot": false}'::jsonb);
    v_items := r->'items';
    if jsonb_array_length(v_items) = 0 then
      raise notice 'self-test: no waiting photos, skipped';
    else
      v_a := v_items->0;
      v_b := coalesce(v_items->1, v_items->0);
      if v_a->>'source' = 'cc' then
        select md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text) into v_before
          from public.companycam_photos c where id = v_a->>'id';
      else
        select md5((to_jsonb(x) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text) into v_before
          from public.project_photos x where id::text = v_a->>'id';
      end if;
      r := public.photo_ai_batch_open(jsonb_build_object('kind', 'pilot', 'model', v_model, 'reserved_usd', 0.001,
             'items', (select jsonb_agg(jsonb_build_object('s', e->>'source', 'id', e->>'id', 'a', 1))
                         from jsonb_array_elements(v_items) e)));
      v_led := (r->>'ledger_id')::bigint;
      if (r->'items'->0->>'c') is distinct from ((v_a->>'source') || '-' || (v_a->>'id') || '-a1-l' || v_led::text) then
        raise exception 'self-test: the custom_id does not carry the ledger id';
      end if;
      if not (public.photo_ai_batch_sent(jsonb_build_object('ledger_id', v_led, 'batch_id', 'msgbatch_selftest'))->>'ok')::boolean then
        raise exception 'self-test: batch_sent failed';
      end if;
      if not (public.photo_ai_batch_take(jsonb_build_object('ledger_id', v_led))->>'ok')::boolean then
        raise exception 'self-test: batch_take failed';
      end if;
      if (public.photo_ai_batch_take(jsonb_build_object('ledger_id', v_led))->>'ok')::boolean then
        raise exception 'self-test: a second collector took the same batch';
      end if;
      if public.photo_ai_sentence(v_good) is distinct from v_text then
        raise exception 'self-test: the database builds a different sentence from the route''s';
      end if;
      if (public.photo_ai_batch_collect(jsonb_build_object('ledger_id', v_led, 'model', 'not-a-model', 'cost_usd', 0))->>'error')
         is distinct from 'bad model' then
        raise exception 'self-test: the writer took a model the job does not price';
      end if;
      r := public.photo_ai_batch_collect(jsonb_build_object('ledger_id', v_led, 'model', v_model, 'cost_usd', 0.0002,
             'outcomes', jsonb_build_array(
               jsonb_build_object('source', v_a->>'source', 'id', v_a->>'id', 'ok', true, 'text', v_text, 'choices', v_good),
               jsonb_build_object('source', v_b->>'source', 'id', v_b->>'id', 'ok', true,
                                  'text', v_text, 'choices', jsonb_set(v_good, '{view}', '"street_view"'::jsonb)))));
      if v_a->>'id' <> v_b->>'id' and ((r->>'written')::int <> 1 or (r->>'database_refused')::int <> 1) then
        raise exception 'self-test: collect returned %', r;
      end if;
      if v_a->>'source' = 'cc' then
        select md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text), c.ai_description
          into v_after, v_desc from public.companycam_photos c where id = v_a->>'id' and ai_model = v_model;
      else
        select md5((to_jsonb(x) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text), x.ai_description
          into v_after, v_desc from public.project_photos x where id::text = v_a->>'id' and ai_model = v_model;
      end if;
      if v_after is null or v_after <> v_before then
        raise exception 'self-test: the write changed a column outside the description columns';
      end if;
      if v_desc is distinct from v_text then raise exception 'self-test: the stored sentence is not the built one'; end if;
      if (public.photo_ai_batch_collect(jsonb_build_object('ledger_id', v_led, 'model', v_model, 'cost_usd', 0))->>'already') is distinct from 'true' then
        raise exception 'self-test: a second collect was not a no-op';
      end if;
      raise notice 'self-test passed (claim, open with the ledger id in each custom_id, sent, one collector, a model it does not price refused, one write of the description columns only, the sentence as built, a bad choice refused, idempotent collect)';
    end if;
    raise exception using message = 'photo_describe self-test rollback', errcode = 'P0001';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'photo_describe self-test rollback' then raise; end if;
  end;
end
$selftest$;

-- 10. checks (the dry run ends ROLLBACK after these; the real run COMMITs, then validates the CHECKs in section 11)
do $chk$
declare
  v_n int; v_b int; v_w int; v_d int; f text; t text; v_c jsonb; v_x text; v_bad int;
begin
  select count(*) into v_n from information_schema.columns
   where table_schema = 'public'
     and ((table_name = 'project_photos' and column_name in ('ai_description', 'ai_choices', 'ai_model', 'ai_described_at'))
       or (table_name = 'companycam_photos' and column_name in ('ai_description', 'ai_captioned_at', 'ai_choices', 'ai_model')));
  if v_n <> 8 then raise exception 'expected 8 description columns, found %', v_n; end if;

  -- the photo rows. The lock (section 0) kept every other writer out, so a row this run did not write is as it was. A row
  -- it wrote carries this transaction's own id in its xmin (age exactly 0; the self-test's writes were rolled back; a
  -- row another session wrote before the lock has a later id, not this one): each must be one 2b-pre or 2b-catch-up
  -- rebuilt (checked there: nothing but its sentence changed) or a late row 2b rebuilt, with nothing changed but its
  -- sentence. These sets are this run's own writes and never overlap (a row this run wrote has xmin age 0, so no later
  -- round and no late row ever finds it again; each round marks only its own rows done), so it is enough that the
  -- rows with age 0 are as many as all of them together. No row added or removed. (Before round 9 this hashed every
  -- row twice, most of the time the lock was held; round 11 counts instead of joining every rebuilt row; round 12
  -- reads each table once here, its counts taken together.)
  -- Round 14: this one read of each table also holds the rows with no model (the July captions, any text the job did
  -- not write) to the text rules, and no choices - 2b-pre checked every row before the lock; this finds one written
  -- since, so section 11 cannot fail on it (it was a read of its own under the lock, in 2b)
  if current_setting('track_counts')::boolean then
    -- what this transaction inserted and deleted in each photo table since section 1 (none; the self-test's
    -- rolled-back writes would count too)
    select (select coalesce(sum(s.n_tup_ins + s.n_tup_del), 0) from pg_stat_xact_user_tables s
             where s.relid = 'public.project_photos'::regclass) - k.pp_x
         + (select coalesce(sum(s.n_tup_ins + s.n_tup_del), 0) from pg_stat_xact_user_tables s
             where s.relid = 'public.companycam_photos'::regclass) - k.cc_x
      into v_n from _pd_counts k;
    if v_n is distinct from 0 then raise exception 'photo rows added or removed by this run: %', v_n; end if;
  end if;
  select count(*), count(*) filter (where age(p.xmin) = 0), count(*) filter (where p.ai_description is not null or p.ai_model is not null),
         count(*) filter (where p.ai_model is null
                            and (p.ai_choices is not null
                                 or (p.ai_description is not null
                                     and not (p.ai_description !~ '[0-9]'
                                              and lower(regexp_replace(p.ai_description, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
                                              and p.ai_description ~ '^[ -~]+$' and length(p.ai_description) between 3 and 600))))
    into v_n, v_w, v_d, v_bad from public.project_photos p;
  if v_bad > 0 then
    raise exception 'photo_describe: % photo row(s) with no model hold choices, or a description the text rules refuse; nothing was changed', v_bad;
  end if;
  if v_n <> coalesce((select pp from _pd_counts), v_n) then raise exception 'project_photos rows % -> %', (select pp from _pd_counts), v_n; end if;
  v_n := v_w;
  v_b := (select count(*) from _pd_fix where tbl = 'project_photos' and done)
       + (select count(*) from _pd_late where tbl = 'project_photos' and d is distinct from s);
  if v_n <> v_b then raise exception '% project_photos rows written by this run, % of them rebuilt sentences', v_n, v_b; end if;
  -- (round 14: only when a late row was rebuilt; the join read a row of the table even when there was none)
  if exists (select 1 from _pd_late where tbl = 'project_photos' and d is distinct from s) then
    select count(*) into v_n from _pd_late l join public.project_photos p on p.id::text = l.id
     where l.tbl = 'project_photos' and l.d is distinct from l.s
       and (age(p.xmin) <> 0 or l.h is distinct from md5((to_jsonb(p) - 'ai_description')::text));
    if v_n <> 0 then raise exception '% project_photos rows changed outside a stored sentence', v_n; end if;
  end if;
  if not exists (select 1 from public.photo_ai_batches where kind <> 'probe') then   -- first run only
    if v_d <> 0 then raise exception '% project_photos rows already have a description', v_d; end if;
  end if;

  select count(*), count(*) filter (where age(c.xmin) = 0), count(*) filter (where c.ai_description is not null and c.ai_model is null),
         count(*) filter (where c.ai_model is null
                            and (c.ai_choices is not null
                                 or (c.ai_description is not null
                                     and not (c.ai_description !~ '[0-9]'
                                              and lower(regexp_replace(c.ai_description, '[^A-Za-z]', '', 'g')) !~ '(insurance|retail)'
                                              and c.ai_description ~ '^[ -~]+$' and length(c.ai_description) between 3 and 600))))
    into v_n, v_w, v_d, v_bad from public.companycam_photos c;
  if v_bad > 0 then
    raise exception 'photo_describe: % photo row(s) with no model hold choices, or a description the text rules refuse; nothing was changed', v_bad;
  end if;
  if v_n <> coalesce((select cc from _pd_counts), v_n) then raise exception 'companycam_photos rows % -> %', (select cc from _pd_counts), v_n; end if;
  -- a July caption (ai_model null) is never written, so it is never in this list; no timestamp changes (ai_captioned_at
  -- is in the hash)
  v_n := v_w;
  v_b := (select count(*) from _pd_fix where tbl = 'companycam_photos' and done)
       + (select count(*) from _pd_late where tbl = 'companycam_photos' and d is distinct from s);
  if v_n <> v_b then raise exception '% companycam_photos rows written by this run, % of them rebuilt sentences', v_n, v_b; end if;
  -- (round 14: only when a late row was rebuilt; the join read a row of the table even when there was none)
  if exists (select 1 from _pd_late where tbl = 'companycam_photos' and d is distinct from s) then
    select count(*) into v_n from _pd_late l join public.companycam_photos c on c.id = l.id
     where l.tbl = 'companycam_photos' and l.d is distinct from l.s
       and (age(c.xmin) <> 0 or l.h is distinct from md5((to_jsonb(c) - 'ai_description')::text));
    if v_n <> 0 then raise exception '% companycam_photos rows changed outside a stored sentence', v_n; end if;
  end if;

  select count(*) into v_n from public.photo_ai_gemini_backup;
  if v_n < v_d then raise exception 'Gemini backup holds % rows, expected at least %', v_n, v_d; end if;

  select count(*) into v_n from public.photo_ai_vocab;
  if v_n <> --@@VOCAB_COUNT@@ then raise exception 'choice list has % rows, expected --@@VOCAB_COUNT@@', v_n; end if;

  -- both CHECKs: there, made from this run's rule text and lists (kept, or re-made in 2b: the mark), and holding the
  -- model list, the lists, the sentence and the text rules. A re-made one is NOT VALID until section 11 validates it
  -- after COMMIT (it already holds every new write); a kept one is as validated as it was.
  select count(*) into v_n from pg_constraint k
   where k.conname in ('project_photos_ai_rules', 'companycam_photos_ai_rules') and k.contype = 'c'
     and obj_description(k.oid, 'pg_constraint') =
         'photo_describe rules ' || md5((select fp from _pd_rule) || regexp_replace(pg_get_constraintdef(k.oid), ' NOT VALID$', ''))
     and pg_get_constraintdef(k.oid) like '%photo_ai_models()%'
     and pg_get_constraintdef(k.oid) like '%photo_ai_sentence(ai_choices)%'
     and pg_get_constraintdef(k.oid) like '%photo_ai_choices_ok(ai_choices)%'
     and pg_get_constraintdef(k.oid) like '%[0-9]%'
     and pg_get_constraintdef(k.oid) like '%(insurance|retail)%';
  if v_n <> 2 then
    raise exception 'both rule CHECKs must exist, be made from these rules, check the model and the lists and compare the sentence (found %)', v_n;
  end if;
  if (select count(*) from (select unnest(public.photo_ai_models())) m) = 0 then raise exception 'no model in photo_ai_models'; end if;
  if not exists (select 1 from pg_trigger where tgname = 'project_photos_ai_guard' and not tgisinternal) then
    raise exception 'guard trigger missing';
  end if;

  foreach f in array array[
    'photo_ai_state(jsonb)', 'photo_ai_state_set(jsonb)', 'photo_ai_claim(jsonb)',
    'photo_ai_unclaim(jsonb)', 'photo_ai_probe_open(jsonb)', 'photo_ai_batch_open(jsonb)', 'photo_ai_batch_sent(jsonb)',
    'photo_ai_batch_abort(jsonb)', 'photo_ai_batch_list(jsonb)', 'photo_ai_batch_take(jsonb)', 'photo_ai_batch_collect(jsonb)',
    'photo_ai_batch_deleted(jsonb)', 'photo_ai_probe_log(jsonb)', 'photo_ai_tick(jsonb)',
    'photo_ai_batch_gone(jsonb)', 'photo_ai_control(jsonb)', 'photo_ai_open_ledger(bigint)', 'photo_ai_batch_dl_failed(jsonb)',
    'photo_ai_too_many(jsonb)', 'photo_ai_batch_abandon(jsonb)', 'photo_ai_batch_posting(jsonb)', 'photo_ai_batch_waiting(jsonb)']
  loop
    if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then
      raise exception '% is callable by an app session', f;
    end if;
    if not has_function_privilege('service_role', 'public.' || f, 'execute') then
      raise exception 'service_role cannot call %', f;
    end if;
  end loop;
  foreach f in array array['photo_ai_soft_fail(text, text, text)', 'project_photos_ai_guard()', 'photo_ai_ppcc_fill()'] loop
    if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then
      raise exception '% is callable by an app session', f;
    end if;
  end loop;
  foreach f in array array['photo_ai_choices_ok(jsonb)', 'photo_ai_sentence(jsonb)', 'photo_ai_phrase(text, text)', 'photo_ai_models()'] loop
    if not has_function_privilege('authenticated', 'public.' || f, 'execute') then
      raise exception '% must stay callable by app sessions (the CHECKs call it when they add a photo)', f;
    end if;
  end loop;

  -- (the sentence builder was checked before the lock, right after 2a)

  foreach t in array array['photo_ai_state', 'photo_ai_batches', 'photo_ai_queue', 'photo_ai_gemini_backup', 'photo_ai_work',
                           'photo_ai_work_pp', 'photo_ai_work_cc', 'photo_ai_ppcc'] loop
    if has_table_privilege('anon', 'public.' || t, 'select') or has_table_privilege('authenticated', 'public.' || t, 'select')
       or has_table_privilege('authenticated', 'public.' || t, 'update') then
      raise exception '% is reachable from an app session', t;
    end if;
  end loop;

  if (select mode from public.photo_ai_state where id = 1) is distinct from 'dry_run'
     and (select count(*) from public.photo_ai_batches) = 0 then
    raise exception 'state row should start in dry_run';
  end if;
  if (select cap_usd from public.photo_ai_state where id = 1) > 30 then raise exception 'cap above $30'; end if;
  raise notice 'photo_describe checks passed';
end
$chk$;
