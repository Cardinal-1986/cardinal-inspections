-- off: the job does nothing at all, not even collect (the same as PHOTO_DESCRIBE_OFF=1 in Vercel).
-- Batches already at Anthropic finish there and are simply never read.
update public.photo_ai_state
   set resume_mode = case when mode in ('dry_run', 'pilot', 'run') then mode else resume_mode end,
       mode = 'off', reason = 'switched off by hand', updated_at = now(), updated_by = 'sql'
 where id = 1;
select mode, resume_mode from public.photo_ai_state where id = 1;
