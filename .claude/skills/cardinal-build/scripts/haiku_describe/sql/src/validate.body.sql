-- 11. validate the two rule CHECKs over every row: its own transaction, right after the setup's COMMIT (and the same
--     text as photo_describe_validate.sql, which runs it again on its own).
--     VALIDATE takes only a SHARE UPDATE EXCLUSIVE lock: the app, Perch, the CompanyCam mirror and the copy job keep
--     reading and writing photos while it reads every row (it does block another schema change or a manual VACUUM
--     of the two tables meanwhile). Waiting for that lock: at most 3 s (lock_timeout). A CHECK that is already
--     validated (the setup kept it) is skipped at once.
--     Round 15: then ANALYZE of both photo tables, under the lock VALIDATE already holds (ANALYZE asks for the same
--     SHARE UPDATE EXCLUSIVE lock, so nothing new is waited for and the app's reads and writes go on). After the setup
--     added ai_model (null in every row: every photo waits) the planner had no figures for it until an autovacuum
--     came round; now the first pass's claim and photo_ai_state are planned with the real waiting counts.
--     If this part fails or is stopped, everything the setup did stays committed and each re-made CHECK stays NOT
--     VALID - still held by every new write - until photo_describe_validate.sql is run.
set local lock_timeout = '3s';
set local statement_timeout = '30min';
alter table public.project_photos validate constraint project_photos_ai_rules;
alter table public.companycam_photos validate constraint companycam_photos_ai_rules;
analyze public.project_photos, public.companycam_photos;
do $valid$
declare v_n int;
begin
  select count(*) into v_n from pg_constraint
   where conname in ('project_photos_ai_rules', 'companycam_photos_ai_rules') and contype = 'c' and convalidated;
  if v_n <> 2 then raise exception 'photo_describe: both rule CHECKs must be validated (found %)', v_n; end if;
  raise notice 'photo_describe CHECKs validated over every row';
end
$valid$;
