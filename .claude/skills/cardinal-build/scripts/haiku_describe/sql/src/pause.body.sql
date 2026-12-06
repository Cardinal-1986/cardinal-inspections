-- pause: no new batch is sent. Batches already at Anthropic are still collected and stored (a few cents), and
-- deleted there. Works from off as well: that is how batches still in flight when the job was switched off (or
-- undone) are collected and deleted before photo_describe_undo_remove.sql.
update public.photo_ai_state
   set resume_mode = case when mode in ('dry_run', 'pilot', 'run') then mode else resume_mode end,
       mode = 'paused', reason = 'paused by hand', updated_at = now(), updated_by = 'sql'
 where id = 1;
select mode, resume_mode, reason from public.photo_ai_state where id = 1;
