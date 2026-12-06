-- undo level 1: take back every description the Haiku job wrote and put the July Gemini sample captions
-- back. The job's tables and functions stay (switched off); nothing else in either photo table changes.
set local lock_timeout = '5s';
create temp table _pd_u_pp on commit drop as
  select id, md5((to_jsonb(p) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text) as h from public.project_photos p;
create temp table _pd_u_cc on commit drop as
  select id, md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text) as h from public.companycam_photos c;

update public.photo_ai_state set mode = 'off', reason = 'undone: descriptions removed', updated_at = now(), updated_by = 'sql' where id = 1;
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
  select count(*) into v_n from public.project_photos p join _pd_u_pp b on b.id = p.id
   where b.h <> md5((to_jsonb(p) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text);
  if v_n <> 0 then raise exception '% project_photos rows changed outside the description columns', v_n; end if;
  select count(*) into v_n from public.companycam_photos c join _pd_u_cc b on b.id = c.id
   where b.h <> md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text);
  if v_n <> 0 then raise exception '% companycam_photos rows changed outside the description columns', v_n; end if;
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
  raise notice 'undo_descriptions checks passed';
end
$chk$;
select (select count(*) from public.companycam_photos where ai_description is not null) as companycam_with_text,
       (select count(*) from public.project_photos where ai_description is not null) as perch_with_text,
       (select mode from public.photo_ai_state where id = 1) as mode;
