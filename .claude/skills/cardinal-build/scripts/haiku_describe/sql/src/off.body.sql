-- off: the job sends nothing and collects nothing. The one thing a pass still does is delete at Anthropic each
-- batch whose answers are already stored here (a delete costs nothing and leaves no copy of the answers there).
-- Batches still in flight finish at Anthropic and are not read while the job is off: to collect and delete them,
-- pause instead (a paused job still collects and deletes), and switch off once photo_describe_status.sql shows no
-- batch in flight. PHOTO_DESCRIBE_OFF=1 in Vercel is the hard stop: with it a pass does nothing at all.
update public.photo_ai_state
   set resume_mode = case when mode in ('dry_run', 'pilot', 'run') then mode else resume_mode end,
       mode = 'off', reason = 'switched off by hand', updated_at = now(), updated_by = 'sql'
 where id = 1;
select mode, resume_mode from public.photo_ai_state where id = 1;
