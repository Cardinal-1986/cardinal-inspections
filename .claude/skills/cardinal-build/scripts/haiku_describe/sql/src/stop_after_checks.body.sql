-- stop after each check: the job pauses after the dry run and again after the pilot, and waits for go_full.
update public.photo_ai_state set auto_continue = false, updated_at = now(), updated_by = 'sql' where id = 1;
select mode, auto_continue from public.photo_ai_state where id = 1;
