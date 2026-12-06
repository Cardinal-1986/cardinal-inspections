-- resume: back to what it was doing when it paused (dry_run, pilot or run). The cap is unchanged.
-- A resume also ends a run of "too many requests" answers (round 11: post_429_in_row back to 0, no hold): the next
-- pass may send at once, and a 429 then starts the count again (a hold first, a pause at the second in a row).
-- Round 13: it also starts the counts of failed result downloads again (the run across batches, dl_run, and the batches
-- set aside in a row), and ends the hourly wait of the batches set aside, so the next pass reads them at once. A batch
-- set aside stays set aside (watched 26 hours from when it was set aside) and never counts again: only new failures,
-- across different batches, on 3 passes over at least 30 minutes (round 17: dl_run_at), can pause the job again.
-- Round 20: a resume also lets go the photos of the batches set aside whose 26-hour watch is over (released_at): they
-- never go back on their own, and the job pauses ("N photos from batches that could not be downloaded are held") until
-- this runs. A batch still in its watch keeps its photos; the job pauses again when that watch ends. Round 21: the
-- rows given up as lost (a POST whose reply was lost, its batch never found or read) the same way: exactly the rows
-- photo_ai_held lists. Before running this, check that result downloads work again (RUNBOOK, "Held photos pause").
-- the batches first (a row a pass holds right now is skipped, never waited for), then the state row
update public.photo_ai_batches set released_at = now()
 where id in (select x::bigint from jsonb_array_elements_text(public.photo_ai_held()->'ledger_ids') as x)
   and released_at is null
   and (select mode from public.photo_ai_state where id = 1) in ('paused', 'off');
update public.photo_ai_batches set lease_until = null
 where id in (select id from public.photo_ai_batches
               where abandoned_at > now() - interval '26 hours' and status = 'failed' and deleted_at is null
                 and lease_until is not null
                 and (select mode from public.photo_ai_state where id = 1) in ('paused', 'off')
               for update skip locked);
update public.photo_ai_state
   set mode = coalesce(resume_mode, 'dry_run'), reason = null, post_429_in_row = 0, post_hold_until = null,
       dl_run = '{}', dl_run_at = '{}', dl_fails_in_row = 0, dl_abandoned_in_row = 0,
       updated_at = now(), updated_by = 'sql'
 where id = 1 and mode in ('paused', 'off');
select mode, resume_mode, reason from public.photo_ai_state where id = 1;
