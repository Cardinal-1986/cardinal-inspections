-- pause: no new batch is sent. Batches already at Anthropic are still collected and stored (a few cents).
update public.photo_ai_state
   set resume_mode = case when mode in ('dry_run', 'pilot', 'run') then mode else resume_mode end,
       mode = 'paused', reason = 'paused by hand', updated_at = now(), updated_by = 'sql'
 where id = 1 and mode <> 'off';
select mode, resume_mode, reason from public.photo_ai_state where id = 1;
