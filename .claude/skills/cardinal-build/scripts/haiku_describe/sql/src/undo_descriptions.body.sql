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
-- Its last check compares every photo row it writes, outside the description columns, with the row as it was when
-- this file began: an ordinary edit by the app or the CompanyCam mirror to such a row during the undo makes it refuse
-- (round 13: it says so), and then nothing is kept - run it again in a quiet minute.
-- WRITES WAIT (round 15). From its first UPDATE of a photo row to its COMMIT every row it takes back is locked for
-- writes: an edit of a described photo waits until the file ends, and fails if its own statement limit comes first
-- (the app's sessions: 3 s signed out, 8 s signed in). Reads never wait. Round 15 writes the job's own rows first
-- (queue, samples), then CompanyCam, and the Perch rows LAST, right before the checks, so a Perch edit waits only for
-- the Perch UPDATE and the checks. Measured on a live-sized PostgreSQL 17 stand-in (66,576 CompanyCam rows, 487 Perch
-- rows, every photo described, a no-op write to a described row every few ms; three runs): a Perch write waited at
-- most 23-32 ms (1.9 s before round 15), about 0.1 s on live (x3.8, the whole-table hash timed on live) - well inside
-- the app's limits, so Perch needs no warning; a CompanyCam write waited 1.6-1.75 s, about 6-7 s on live (longer when
-- the table is not in memory). Only the 03:00 UTC mirror and the CompanyCam copy job write those rows, so BEFORE it:
-- pause the job, switch the CompanyCam mirror off for the night (or run well away from its 03:00 UTC cron) and make
-- sure the CompanyCam copy job is finished or stopped (RUNBOOK step 17). Round 14: each written row is compared as it
-- is written (UPDATE ... RETURNING), not every row of both tables read again while the rows are locked, so an app
-- edit of a row it does not write never makes it refuse.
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
         dl_fails_in_row = 0, dl_run = '{}', dl_run_at = '{}', dl_abandoned_in_row = 0,
         counts_at = null,          -- round 13: the shown counts are counted again at the next look
         -- read under the state row's lock: no batch can be opened meanwhile (photo_ai_batch_open locks it first)
         pilot_after_id = (select coalesce(max(id), 0) from public.photo_ai_batches),
         reason = 'undone: descriptions removed (photo_describe_undo_descriptions.sql). Resume starts again with a dry run',
         updated_at = now(), updated_by = 'sql'
   where id = 1;
end
$pre$;
-- every row this file may write, as it is before any is written (no photo row is locked yet: nobody waits for this)
create temp table _pd_u_pp on commit drop as
  select id, md5((to_jsonb(p) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text) as h
    from public.project_photos p where p.ai_model is not null or p.ai_description is not null;
create temp table _pd_u_cc on commit drop as
  select id, md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text) as h
    from public.companycam_photos c
   where c.ai_model is not null or c.ai_description is not null
      or exists (select 1 from public.photo_ai_gemini_backup g where g.id = c.id);
create temp table _pd_u_bad (tbl text, n bigint) on commit drop;
-- round 15: the job's own rows first, before any photo row is written (no photo row waits on these)
delete from public.photo_ai_queue;
-- the ledger keeps its costs and counts, but no sentence the model wrote
update public.photo_ai_batches set samples = null where samples is not null;
-- from here each row written stays locked for writes until COMMIT (see WRITES WAIT above). Each written row is
-- compared as it is written (RETURNING: the row as stored, after any trigger) with the row as it was above.
-- CompanyCam first (only the 03:00 UTC mirror and the copy job write those rows), Perch LAST (round 15), right before
-- the checks: a Perch edit of a described photo waits only for the Perch UPDATE and the checks
with u as (
  update public.companycam_photos c set ai_description = null, ai_choices = null, ai_model = null, ai_captioned_at = null
   where c.ai_model is not null
  returning c.id, md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text) as h)
insert into _pd_u_bad
  select 'companycam_photos', count(*) from u left join _pd_u_cc b on b.id = u.id where b.h is distinct from u.h;
with u as (
  update public.companycam_photos c set ai_description = g.ai_description, ai_captioned_at = g.ai_captioned_at
    from public.photo_ai_gemini_backup g where g.id = c.id and c.ai_model is null
  returning c.id, md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text) as h)
insert into _pd_u_bad
  select 'companycam_photos', count(*) from u left join _pd_u_cc b on b.id = u.id where b.h is distinct from u.h;
with u as (
  update public.project_photos p set ai_description = null, ai_choices = null, ai_model = null, ai_described_at = null
   where p.ai_model is not null or p.ai_description is not null
  returning p.id, md5((to_jsonb(p) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text) as h)
insert into _pd_u_bad
  select 'project_photos', count(*) from u left join _pd_u_pp b on b.id = u.id where b.h is distinct from u.h;

do $chk$
declare v_n int;
begin
  -- round 13: this file writes only the description columns, so a row changed anywhere else was changed by someone else
  -- while it ran - most likely an ordinary edit by the app (a Perch photo moved or renamed) or the CompanyCam mirror's
  -- sync. The undo then stops whole, so nothing of it is kept and that edit is never mixed up with it. Round 14: the
  -- rows it wrote, compared as they were written (above); a row it did not write is not its concern
  select coalesce(sum(n), 0) into v_n from _pd_u_bad where tbl = 'project_photos';
  if v_n <> 0 then
    raise exception '% project_photos rows changed outside the description columns while this ran: most likely an ordinary edit by the app during the undo, not the undo itself. Nothing was changed (the whole undo was rolled back): run this file again in a quiet minute', v_n;
  end if;
  select coalesce(sum(n), 0) into v_n from _pd_u_bad where tbl = 'companycam_photos';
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
