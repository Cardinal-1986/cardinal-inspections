-- resume: back to what it was doing when it paused (dry_run, pilot or run). The cap is unchanged.
-- A resume also ends a run of "too many requests" answers (round 11: post_429_in_row back to 0, no hold): the next
-- pass may send at once, and a 429 then starts the count again (a hold first, a pause at the second in a row).
update public.photo_ai_state
   set mode = coalesce(resume_mode, 'dry_run'), reason = null, post_429_in_row = 0, post_hold_until = null,
       updated_at = now(), updated_by = 'sql'
 where id = 1 and mode in ('paused', 'off');
select mode, resume_mode, reason from public.photo_ai_state where id = 1;
