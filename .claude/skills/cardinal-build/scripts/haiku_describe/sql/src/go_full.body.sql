-- go: describe every waiting photo now (after a pilot that paused with "waiting for go", or to skip ahead).
-- The money checks still apply on every batch: the $30 cap and the projected total.
update public.photo_ai_state
   set mode = 'run', resume_mode = null, reason = null, updated_at = now(), updated_by = 'sql'
 where id = 1;
select mode, cap_usd, per_photo_usd from public.photo_ai_state where id = 1;
