-- resume: back to what it was doing when it paused (dry_run, pilot or run). The cap is unchanged.
update public.photo_ai_state
   set mode = coalesce(resume_mode, 'dry_run'), reason = null, updated_at = now(), updated_by = 'sql'
 where id = 1 and mode in ('paused', 'off');
select mode, resume_mode, reason from public.photo_ai_state where id = 1;
