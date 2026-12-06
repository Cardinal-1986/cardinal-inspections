-- undo level 2: remove everything photo_describe.sql added. Run undo_descriptions first (this file refuses
-- while any Haiku description is still stored). companycam_photos keeps the two columns it had before
-- (ai_description, ai_captioned_at) with the Gemini captions in them.
set local lock_timeout = '5s';
do $pre$
declare v_open text; v_mode text;
begin
  -- a batch Anthropic may still hold: removing the ledger would forget it. That is every row the collector still
  -- has to look at (photo_ai_batch_list): 'open' - sent and not collected, collected and not deleted there yet, or
  -- PENDING (the POST's reply was lost: a batch may exist with no id written down yet; only the collector's search
  -- by marker finds it) - and 'watch' - a row given up as lost in the last 26 hours, whose batch is still looked
  -- for. Pause (a paused job still collects, searches and deletes), wait until photo_describe_status.sql shows
  -- in_flight, to_delete and watching all 0, then undo_descriptions (it holds the same guard, and leaves the job
  -- paused) and this file. The state row is locked first, so no pass can open a batch or a test call meanwhile, and
  -- the job must be paused or off: a job that was resumed after undo_descriptions may be sending again.
  select mode into v_mode from public.photo_ai_state where id = 1 for update;
  if v_mode is not null and v_mode not in ('paused', 'off') then
    raise exception 'the job is in %: run photo_describe_pause.sql, wait for the passes to collect and delete its batches, then photo_describe_undo_descriptions.sql and this file', v_mode;
  end if;
  select string_agg(x.what, ', ' order by x.id) into v_open
    from (select (o->>'ledger_id')::bigint as id,
                 coalesce(o->>'batch_id', 'no batch id yet') || ' (ledger ' || (o->>'ledger_id') || ', ' || (o->>'status') || ')' as what
            from jsonb_array_elements(public.photo_ai_batch_list('{}'::jsonb)->'open') as o
          union all
          select (o->>'ledger_id')::bigint,
                 'a lost batch still looked for (ledger ' || (o->>'ledger_id') || ', given up ' ||
                 to_char(((o->>'created_at')::timestamptz) at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC, watched 26 hours)'
            from jsonb_array_elements(public.photo_ai_batch_list('{}'::jsonb)->'watch') as o) x;
  if v_open is not null then
    raise exception using message = 'batches still at Anthropic, not deleted there yet: ' || v_open ||
      '. Run photo_describe_pause.sql, wait for the passes to collect, find and delete them (photo_describe_status.sql: ' ||
      'in_flight, to_delete and watching all 0; a lost row is watched for 26 hours), then ' ||
      'photo_describe_undo_descriptions.sql again and this file';
  end if;
  if exists (select 1 from public.companycam_photos where ai_model is not null)
     or exists (select 1 from public.project_photos where ai_model is not null or ai_description is not null) then
    raise exception 'descriptions are still stored: run undo_descriptions first';
  end if;
end
$pre$;
-- the CHECKs first: they call the list functions and read the columns
alter table public.project_photos drop constraint if exists project_photos_ai_rules;
alter table public.companycam_photos drop constraint if exists companycam_photos_ai_rules;
drop function if exists public.photo_ai_state(jsonb), public.photo_ai_state_set(jsonb), public.photo_ai_claim(jsonb),
  public.photo_ai_unclaim(jsonb), public.photo_ai_batch_open(jsonb), public.photo_ai_batch_sent(jsonb),
  public.photo_ai_batch_abort(jsonb), public.photo_ai_batch_list(jsonb), public.photo_ai_batch_take(jsonb),
  public.photo_ai_batch_collect(jsonb), public.photo_ai_batch_deleted(jsonb), public.photo_ai_probe_log(jsonb),
  public.photo_ai_tick(jsonb), public.photo_ai_may_send(jsonb), public.photo_ai_soft_fail(text, text, text),
  public.photo_ai_batch_gone(jsonb), public.photo_ai_control(jsonb), public.photo_ai_probe_open(jsonb),
  public.photo_ai_batch_dl_failed(jsonb), public.photo_ai_too_many(jsonb);
drop view if exists public.photo_ai_work;
drop function if exists public.photo_ai_open_ledger(bigint);
drop table if exists public.photo_ai_queue, public.photo_ai_batches, public.photo_ai_state;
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
