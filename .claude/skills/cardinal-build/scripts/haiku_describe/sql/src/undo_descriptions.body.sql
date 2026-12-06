-- undo level 1: take back every description the Haiku job wrote and put the July Gemini sample captions
-- back. The job's tables and functions stay; the job is left PAUSED (resume starts again with a dry run); nothing else
-- in either photo table changes.
-- The pilot from before the undo becomes history (pilot_after_id = the ledger's last id): the job has no pilot until
-- a resume sends a NEW one, so the old pilot is never judged again - had it passed, judging it again would start the
-- full run on a build no pilot has tried; had it failed, it would pause again with the old reason.
-- The order is held here, not only in the RUNBOOK (steps 16-18): this file refuses while any batch may still bring
-- answers back - sent and not collected, collected and not deleted at Anthropic yet, pending (the POST's reply was
-- lost), a lost one still watched (26 hours), or one set aside because its results did not come down (watched 26
-- hours, round 13) - exactly the guard of photo_describe_undo_remove.sql. Otherwise a batch collected after the undo
-- would write descriptions again, and its queue rows (deleted here) would be gone.
-- Its last check compares every photo row, outside the description columns, with the row as it was when this file
-- began: an ordinary edit by the app or the CompanyCam mirror during the undo makes it refuse (round 13: it says so),
-- and then nothing is kept - run it again in a quiet minute.
set local lock_timeout = '5s';
do $pre$
declare v_open text;
begin
  -- the state row first, locked to the end of this file: a pass that wants to open a batch or a test call
  -- (photo_ai_batch_open, photo_ai_probe_open lock the same row) waits, and then finds the job paused
  perform 1 from public.photo_ai_state where id = 1 for update;
  if not found then raise exception 'no photo_ai_state row: photo_describe.sql has not been run'; end if;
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
      '. Nothing was changed. Run photo_describe_pause.sql, wait for the passes to collect, find and delete them ' ||
      '(photo_describe_status.sql: in_flight, to_delete and watching all 0; a lost or set-aside row is watched for 26 hours), then ' ||
      'this file again';
  end if;
  update public.photo_ai_state
     set mode = 'paused', resume_mode = 'dry_run', probe_ok = false, pilot_report = null, dry_run_report = null,
         dl_fails_in_row = 0, dl_run = '{}', dl_abandoned_in_row = 0,
         counts_at = null,          -- round 13: the shown counts are counted again at the next look
         -- read under the state row's lock: no batch can be opened meanwhile (photo_ai_batch_open locks it first)
         pilot_after_id = (select coalesce(max(id), 0) from public.photo_ai_batches),
         reason = 'undone: descriptions removed (photo_describe_undo_descriptions.sql). Resume starts again with a dry run',
         updated_at = now(), updated_by = 'sql'
   where id = 1;
end
$pre$;
create temp table _pd_u_pp on commit drop as
  select id, md5((to_jsonb(p) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text) as h from public.project_photos p;
create temp table _pd_u_cc on commit drop as
  select id, md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text) as h from public.companycam_photos c;

update public.project_photos set ai_description = null, ai_choices = null, ai_model = null, ai_described_at = null
 where ai_model is not null or ai_description is not null;
update public.companycam_photos set ai_description = null, ai_choices = null, ai_model = null, ai_captioned_at = null
 where ai_model is not null;
update public.companycam_photos c set ai_description = b.ai_description, ai_captioned_at = b.ai_captioned_at
  from public.photo_ai_gemini_backup b where b.id = c.id and c.ai_model is null;
delete from public.photo_ai_queue;
-- the ledger keeps its costs and counts, but no sentence the model wrote
update public.photo_ai_batches set samples = null where samples is not null;

do $chk$
declare v_n int;
begin
  -- round 13: this file writes only the description columns, so a row changed anywhere else was changed by someone else
  -- while it ran - most likely an ordinary edit by the app (a Perch photo moved or renamed) or the CompanyCam mirror's
  -- sync. The undo then stops whole, so nothing of it is kept and that edit is never mixed up with it.
  select count(*) into v_n from public.project_photos p join _pd_u_pp b on b.id = p.id
   where b.h <> md5((to_jsonb(p) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text);
  if v_n <> 0 then
    raise exception '% project_photos rows changed outside the description columns while this ran: most likely an ordinary edit by the app during the undo, not the undo itself. Nothing was changed (the whole undo was rolled back): run this file again in a quiet minute', v_n;
  end if;
  select count(*) into v_n from public.companycam_photos c join _pd_u_cc b on b.id = c.id
   where b.h <> md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text);
  if v_n <> 0 then
    raise exception '% companycam_photos rows changed outside the description columns while this ran: most likely an ordinary edit by the app or the CompanyCam mirror during the undo, not the undo itself. Nothing was changed (the whole undo was rolled back): run this file again in a quiet minute (never near 03:00 UTC, the mirror cron)', v_n;
  end if;
  if exists (select 1 from public.companycam_photos where ai_model is not null)
     or exists (select 1 from public.project_photos where ai_model is not null) then
    raise exception 'a Haiku description is still stored';
  end if;
  select count(*) into v_n from public.companycam_photos c join public.photo_ai_gemini_backup b on b.id = c.id
   where c.ai_description is distinct from b.ai_description;
  if v_n <> 0 then raise exception '% Gemini captions were not restored', v_n; end if;
  if exists (select 1 from public.photo_ai_batches where samples is not null) then
    raise exception 'sample answers are still kept in photo_ai_batches';
  end if;
  if (select mode from public.photo_ai_state where id = 1) is distinct from 'paused' then
    raise exception 'the job should be left paused';
  end if;
  if exists (select 1 from public.photo_ai_batches b, public.photo_ai_state s
              where s.id = 1 and b.kind = 'pilot' and b.id > coalesce(s.pilot_after_id, 0)) then
    raise exception 'a pilot from before the undo would be judged again';
  end if;
  raise notice 'undo_descriptions checks passed';
end
$chk$;
select (select count(*) from public.companycam_photos where ai_description is not null) as companycam_with_text,
       (select count(*) from public.project_photos where ai_description is not null) as perch_with_text,
       (select mode from public.photo_ai_state where id = 1) as mode;
