-- undo level 2: remove everything photo_describe.sql added. Run undo_descriptions first (this file refuses
-- while any Haiku description is still stored). companycam_photos keeps the two columns it had before
-- (ai_description, ai_captioned_at) with the Gemini captions in them.
-- Locks (round 13), the same way as the setup's section 0. Three parts, and only the middle one blocks the app:
--   1. the checks, before any lock that blocks anyone (plain reads: the app, Perch and the CompanyCam mirror go on);
--   2. the lock: EVERY lock the rest of this file needs, in one statement, all at once or none - ACCESS EXCLUSIVE on
--      project_photos, companycam_photos, the job's tables (photo_ai_state, photo_ai_batches, photo_ai_queue and,
--      round 15, photo_ai_ppcc) and
--      views (photo_ai_work, photo_ai_work_pp, photo_ai_work_cc, photo_ai_vocab), each that exists. Each try asks
--      for each lock with NOWAIT: a try that cannot have them all at once holds none of them and leaves no request
--      waiting, so no read or write of a photo ever queues behind this file; it tries again 0.1-0.2 s later, for at
--      most 3 s, then the whole file fails and nothing changes. After it no statement asks for a lock it does not hold (dropping a function locks only that
--      function, which no caller holds; an index or a sequence goes with its table, held already);
--   3. held to COMMIT (to ROLLBACK in the dry run, which takes the same locks for the same time): the same checks once
--      more (nothing can change under the lock), then the drops - catalog changes only, no row is read or rewritten
--      except by the checks. Each statement may run at most 30 s (statement_timeout).
--   Measured (round 13) on a stand-in the size of live (66,576 CompanyCam rows, 487 Perch rows, tests/lockwin.mjs'
--   data) on PostgreSQL 17 with app sessions reading and writing both photo tables meanwhile: the lock HELD about
--   0.1 s (the checks under it read companycam_photos once, warm), the app's reads and writes waiting at most that
--   long; with a read open on companycam_photos for 1.5 s, the file took the lock at its next try after that read
--   ended and no app read waited behind its tries; with a read open for 6 s it gave up after 3 s and changed nothing.
--   On the PGlite stand-in of the same size, scaled to live by the whole-table hash (tests/lockwin_undo.mjs): held
--   about 0.3-0.4 s, the dry run and the real file alike.
--   Run it in the quiet window all the same (06:00-09:00 UTC; never near 03:00 UTC, the CompanyCam mirror cron).
set local lock_timeout = '3s';
set local statement_timeout = '5min';   -- the checks before the lock only; 30 s once the lock is taken (2)

-- 1. the checks (they are made again under the lock, in 3)
do $pre$
declare v_open text; v_mode text;
begin
  -- a batch Anthropic may still hold: removing the ledger would forget it. That is every row the collector still
  -- has to look at (photo_ai_batch_list): 'open' - sent and not collected, collected and not deleted there yet, or
  -- PENDING (the POST's reply was lost: a batch may exist with no id written down yet; only the collector's search
  -- by marker finds it) - and 'watch' - a row given up as lost in the last 26 hours, whose batch is still looked
  -- for, or a batch set aside in the last 26 hours because its results did not come down (round 13). Pause (a
  -- paused job still collects, searches and deletes), wait until photo_describe_status.sql shows in_flight,
  -- to_delete and watching all 0, then undo_descriptions (it holds the same guard, and leaves the job paused) and
  -- this file. The job must be paused or off: a job that was resumed after undo_descriptions may be sending again.
  select mode into v_mode from public.photo_ai_state where id = 1;
  if v_mode is not null and v_mode not in ('paused', 'off') then
    raise exception 'the job is in %: run photo_describe_pause.sql, wait for the passes to collect and delete its batches, then photo_describe_undo_descriptions.sql and this file', v_mode;
  end if;
  select string_agg(x.what, ', ' order by x.id) into v_open
    from (select (o->>'ledger_id')::bigint as id,
                 coalesce(o->>'batch_id', 'no batch id yet') || ' (ledger ' || (o->>'ledger_id') || ', ' || (o->>'status') || ')' as what
            from jsonb_array_elements(public.photo_ai_batch_list('{}'::jsonb)->'open') as o
          union all
          select (o->>'ledger_id')::bigint,
                 case when o->>'abandoned_at' is not null
                      then 'a batch set aside, its results not read yet (ledger ' || (o->>'ledger_id') || ', set aside ' ||
                           to_char(((o->>'abandoned_at')::timestamptz) at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC, watched 26 hours)'
                      else 'a lost batch still looked for (ledger ' || (o->>'ledger_id') || ', given up ' ||
                           to_char(((o->>'created_at')::timestamptz) at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC, watched 26 hours)' end
            from jsonb_array_elements(public.photo_ai_batch_list('{}'::jsonb)->'watch') as o) x;
  if v_open is not null then
    raise exception using message = 'batches still at Anthropic, not deleted there yet: ' || v_open ||
      '. Run photo_describe_pause.sql, wait for the passes to collect, find and delete them (photo_describe_status.sql: ' ||
      'in_flight, to_delete and watching all 0; a lost or set-aside row is watched for 26 hours), then ' ||
      'photo_describe_undo_descriptions.sql again and this file';
  end if;
  if exists (select 1 from public.companycam_photos where ai_model is not null)
     or exists (select 1 from public.project_photos where ai_model is not null or ai_description is not null) then
    raise exception 'descriptions are still stored: run undo_descriptions first';
  end if;
end
$pre$;

-- 2. the lock
set local statement_timeout = '30s';
do $lock$
declare v_t0 timestamptz := clock_timestamp(); v_tries int := 0; v_rel text;
begin
  loop
    v_tries := v_tries + 1;
    begin
      foreach v_rel in array array['public.project_photos', 'public.companycam_photos', 'public.photo_ai_state',
                                   'public.photo_ai_batches', 'public.photo_ai_queue', 'public.photo_ai_ppcc',
                                   'public.photo_ai_work', 'public.photo_ai_work_pp', 'public.photo_ai_work_cc',
                                   'public.photo_ai_vocab'] loop
        if to_regclass(v_rel) is not null then
          execute format('lock table %s in access exclusive mode nowait', v_rel);
        end if;
      end loop;
      exit;
    exception when lock_not_available then
      -- this try's locks are let go with its subtransaction: nothing is held, nothing waits
      if clock_timestamp() - v_t0 >= interval '2.8 seconds' then
        raise exception 'undo_remove: the photo tables were busy for 3 s (% tries: the app, the CompanyCam mirror or a pass of the job held them; right after undo_descriptions, most likely an autovacuum of companycam_photos, which never gives way to a lock asked for this way: RUNBOOK G, "busy for 3 s", how to see one, read only). Nothing was changed: wait a few minutes, then run it again', v_tries;
      end if;
      perform pg_sleep(0.1 + random() * 0.1);
    end;
  end loop;
end
$lock$;

-- 3. under the lock: the same checks again, then the drops
do $pre2$
declare v_open text; v_mode text;
begin
  select mode into v_mode from public.photo_ai_state where id = 1;
  if v_mode is not null and v_mode not in ('paused', 'off') then
    raise exception 'the job is in %: run photo_describe_pause.sql, wait for the passes to collect and delete its batches, then photo_describe_undo_descriptions.sql and this file', v_mode;
  end if;
  select string_agg(x.what, ', ' order by x.id) into v_open
    from (select (o->>'ledger_id')::bigint as id, coalesce(o->>'batch_id', 'no batch id yet') || ' (ledger ' || (o->>'ledger_id') || ')' as what
            from jsonb_array_elements(public.photo_ai_batch_list('{}'::jsonb)->'open') as o
          union all
          select (o->>'ledger_id')::bigint, 'ledger ' || (o->>'ledger_id') || ' (watched)'
            from jsonb_array_elements(public.photo_ai_batch_list('{}'::jsonb)->'watch') as o) x;
  if v_open is not null then
    raise exception using message = 'batches still at Anthropic, not deleted there yet: ' || v_open ||
      ' (one came in after the checks above). Nothing was changed: wait for the passes to collect and delete it, then ' ||
      'photo_describe_undo_descriptions.sql again and this file';
  end if;
  if exists (select 1 from public.companycam_photos where ai_model is not null)
     or exists (select 1 from public.project_photos where ai_model is not null or ai_description is not null) then
    raise exception 'descriptions are still stored: run undo_descriptions first';
  end if;
end
$pre2$;
-- the CHECKs first: they call the list functions and read the columns
alter table public.project_photos drop constraint if exists project_photos_ai_rules;
alter table public.companycam_photos drop constraint if exists companycam_photos_ai_rules;
drop function if exists public.photo_ai_state(jsonb), public.photo_ai_state_set(jsonb), public.photo_ai_claim(jsonb),
  public.photo_ai_unclaim(jsonb), public.photo_ai_batch_open(jsonb), public.photo_ai_batch_sent(jsonb),
  public.photo_ai_batch_abort(jsonb), public.photo_ai_batch_list(jsonb), public.photo_ai_batch_take(jsonb),
  public.photo_ai_batch_collect(jsonb), public.photo_ai_batch_deleted(jsonb), public.photo_ai_probe_log(jsonb),
  public.photo_ai_tick(jsonb), public.photo_ai_may_send(jsonb), public.photo_ai_soft_fail(text, text, text),
  public.photo_ai_batch_gone(jsonb), public.photo_ai_control(jsonb), public.photo_ai_probe_open(jsonb),
  public.photo_ai_batch_dl_failed(jsonb), public.photo_ai_too_many(jsonb), public.photo_ai_batch_abandon(jsonb),
  public.photo_ai_batch_posting(jsonb), public.photo_ai_batch_waiting(jsonb), public.photo_ai_ppcc_fill(),
  public.photo_ai_held();
drop view if exists public.photo_ai_work;
drop view if exists public.photo_ai_work_pp, public.photo_ai_work_cc;
drop function if exists public.photo_ai_open_ledger(bigint);
drop table if exists public.photo_ai_queue, public.photo_ai_batches, public.photo_ai_state, public.photo_ai_ppcc;
drop trigger if exists project_photos_ai_guard on public.project_photos;
drop function if exists public.project_photos_ai_guard();
drop function if exists public.photo_ai_sentence(jsonb), public.photo_ai_choices_ok(jsonb), public.photo_ai_join(text[]),
  public.photo_ai_phrase(text, text), public.photo_ai_none(text), public.photo_ai_cap(text), public.photo_ai_phrases(text),
  public.photo_ai_codes(text), public.photo_ai_fields(text), public.photo_ai_models();
drop index if exists public.companycam_photos_ai_todo;
drop index if exists public.project_photos_ai_todo;
alter table public.project_photos
  drop column if exists ai_description, drop column if exists ai_choices,
  drop column if exists ai_model, drop column if exists ai_described_at;
alter table public.companycam_photos drop column if exists ai_choices, drop column if exists ai_model;
drop view if exists public.photo_ai_vocab;
-- photo_ai_gemini_backup is kept on purpose (the July captions are already back in companycam_photos;
-- drop it by hand once nobody needs it).
do $chk$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
              and ((table_name = 'project_photos' and column_name like 'ai\_%')
                or (table_name = 'companycam_photos' and column_name in ('ai_choices', 'ai_model')))) then
    raise exception 'a column was not removed';
  end if;
  if exists (select 1 from pg_proc where proname like 'photo\_ai\_%' and pronamespace = 'public'::regnamespace) then
    raise exception 'a function was not removed';
  end if;
  raise notice 'undo_remove checks passed';
end
$chk$;
