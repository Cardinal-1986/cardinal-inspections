-- undo level 2: remove everything photo_describe.sql added. Run undo_descriptions first (this file refuses
-- while any Haiku description is still stored). companycam_photos keeps the two columns it had before
-- (ai_description, ai_captioned_at) with the Gemini captions in them.
set local lock_timeout = '5s';
do $pre$
declare v_open text;
begin
  -- a batch Anthropic may still hold (sent, not deleted there yet): removing the ledger would forget its id. Pause
  -- (a paused job still collects and deletes; nothing is written back, the queue is empty after undo_descriptions),
  -- wait until photo_describe_status.sql shows none, then off, undo_descriptions again and this file.
  select string_agg(b.batch_id || ' (ledger ' || b.id || ', ' || b.status || ')', ', ' order by b.id) into v_open
    from public.photo_ai_batches b
   where b.batch_id is not null and b.deleted_at is null and b.status <> 'failed';
  if v_open is not null then
    raise exception using message = 'batches still at Anthropic, not deleted there yet: ' || v_open ||
      '. Run photo_describe_pause.sql, wait for the passes to collect and delete them (photo_describe_status.sql), ' ||
      'then photo_describe_off.sql, photo_describe_undo_descriptions.sql again and this file';
  end if;
  if exists (select 1 from public.companycam_photos where ai_model is not null)
     or exists (select 1 from public.project_photos where ai_model is not null or ai_description is not null) then
    raise exception 'descriptions are still stored: run undo_descriptions first';
  end if;
end
$pre$;
-- the CHECKs first: two of them call nothing, but they must go before the columns they read
alter table public.project_photos drop constraint if exists project_photos_ai_text_words;
alter table public.companycam_photos drop constraint if exists companycam_photos_ai_text_words;
drop function if exists public.photo_ai_state(jsonb), public.photo_ai_state_set(jsonb), public.photo_ai_claim(jsonb),
  public.photo_ai_unclaim(jsonb), public.photo_ai_batch_open(jsonb), public.photo_ai_batch_sent(jsonb),
  public.photo_ai_batch_abort(jsonb), public.photo_ai_batch_list(jsonb), public.photo_ai_batch_take(jsonb),
  public.photo_ai_batch_collect(jsonb), public.photo_ai_batch_deleted(jsonb), public.photo_ai_probe_log(jsonb),
  public.photo_ai_tick(jsonb), public.photo_ai_text_rule(text, text[]), public.photo_ai_may_send(jsonb),
  public.photo_ai_soft_fail(text, text, text), public.photo_ai_words(text), public.photo_ai_split(text),
  public.photo_ai_pairs(text[]), public.photo_ai_expand(text[]), public.photo_ai_job_text(text, text),
  public.photo_ai_job_detail(text, text, text), public.photo_ai_batch_gone(jsonb), public.photo_ai_control(jsonb);
drop view if exists public.photo_ai_work;
drop table if exists public.photo_ai_queue, public.photo_ai_batches, public.photo_ai_state;
drop trigger if exists project_photos_ai_guard on public.project_photos;
drop function if exists public.project_photos_ai_guard();
alter table public.project_photos drop constraint if exists project_photos_ai_text_rules;
alter table public.companycam_photos drop constraint if exists companycam_photos_ai_text_rules;
drop index if exists public.companycam_photos_ai_todo;
drop index if exists public.project_photos_ai_todo;
alter table public.project_photos
  drop column if exists ai_description, drop column if exists ai_tags,
  drop column if exists ai_model, drop column if exists ai_described_at;
alter table public.companycam_photos drop column if exists ai_tags, drop column if exists ai_model;
drop table if exists public.photo_tag_vocab;
-- photo_ai_gemini_backup is kept on purpose (the July captions are already back in companycam_photos;
-- drop it by hand once nobody needs it).
do $chk$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
              and ((table_name = 'project_photos' and column_name like 'ai\_%')
                or (table_name = 'companycam_photos' and column_name in ('ai_tags', 'ai_model')))) then
    raise exception 'a column was not removed';
  end if;
  if exists (select 1 from pg_proc where proname like 'photo\_ai\_%' and pronamespace = 'public'::regnamespace) then
    raise exception 'a function was not removed';
  end if;
  raise notice 'undo_remove checks passed';
end
$chk$;
