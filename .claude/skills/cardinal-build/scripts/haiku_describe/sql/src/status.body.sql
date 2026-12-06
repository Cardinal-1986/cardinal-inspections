-- status: read-only. What the job is doing, what it has cost, and a sample of what it wrote.
-- It selects no job name, address or client column. It prints stored sentences: the pilot's sample answers (a
-- sentence is kept there only when the database accepted it; a refused answer keeps only its rule) and forty stored
-- descriptions picked at random. Each is built by code from the model's closed choices with fixed words only (the
-- model writes no text), so what to look for is whether the CHOICES fit the photo (RUNBOOK step 9).
-- How often each answer came back: the 'could not tell' answers (view/subject other, where/weather not clear).
-- fresh: the described and given-up counts counted now (a pass shows them as counted within the hour)
select public.photo_ai_state('{"fresh": true}'::jsonb) - 'dry_run_report' - 'pilot_report' - 'tick_token' as state;
select dry_run_report, pilot_report from public.photo_ai_state where id = 1;
select id, kind, status, n, round(reserved_usd, 4) as reserved_usd, round(cost_usd, 4) as cost_usd,
       counts, created_at, collected_at, deleted_at is not null as deleted_at_anthropic, note
  from public.photo_ai_batches order by id desc limit 20;
select last_rule, status, count(*) from public.photo_ai_queue group by 1, 2 order by 3 desc limit 30;
-- soft failures (host errors, Anthropic errors, expired): no try used, waiting until not_before
select soft_rule, soft_fails, count(*) as photos, count(*) filter (where not_before > now()) as still_waiting,
       max(not_before) as last_wait_ends
  from public.photo_ai_queue where soft_fails > 0 or soft_rule is not null
 group by 1, 2 order by 3 desc limit 30;
-- the pilot's sample answers (what the model said when the database accepted it, else only the rule it broke)
select jsonb_array_elements(samples) as sample from public.photo_ai_batches
 where kind = 'pilot' and samples is not null order by id desc limit 30;
-- thirty stored descriptions picked at random
select field, code, count(*) as photos from (
  select x.k as field, x.v as code from public.companycam_photos c,
         lateral (select key as k, value #>> '{}' as v from jsonb_each(c.ai_choices) where jsonb_typeof(value) = 'string') x
   where c.ai_model is not null
  union all
  select x.k, x.v from public.project_photos p,
         lateral (select key as k, value #>> '{}' as v from jsonb_each(p.ai_choices) where jsonb_typeof(value) = 'string') x
   where p.ai_model is not null) t
 group by 1, 2 order by 1, 3 desc;
select 'cc' as source, id, ai_description, ai_choices from public.companycam_photos
 where ai_model is not null order by random() limit 30;
select 'pp' as source, id::text, ai_description, ai_choices from public.project_photos
 where ai_model is not null order by random() limit 10;
