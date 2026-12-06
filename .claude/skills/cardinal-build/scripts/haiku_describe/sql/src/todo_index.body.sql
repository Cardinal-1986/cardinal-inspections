-- 11a. (round 14) the two _ai_todo indexes: the photos still to describe, in the claim's own order (CompanyCam newest
--     first with no date last, Perch newest first). Its own short transaction right after the setup's COMMIT (and the
--     same text in photo_describe_validate.sql, which runs it again on its own); built under the setup's exclusive
--     lock before round 14, where building companycam_photos_ai_todo (a read and sort of the whole table) held every
--     read of a photo.
--     Here each build takes a SHARE lock on its table: reads go on, the photo writes (the app, Perch, the mirror, the
--     copy job) wait while it builds: one read and sort of companycam_photos, 17 ms on the PostgreSQL 17 stand-in
--     (shared_buffers 64MB, round 14), about 0.5 s on live (a full read there took 0.5 s), up to about 4 s if the table
--     is not in memory; a moment for Perch. The lock is asked for with NOWAIT, all at once or none, tried every 0.1-0.2
--     s for at most 3 s, never in the queue: nobody queues behind it. Both indexes there already with this order:
--     nothing is locked or built.
--     Not CREATE INDEX CONCURRENTLY: it cannot run inside a transaction block, and every way this file is run (one
--     query of many statements: Supabase's SQL editor, execute_sql, psql -c) runs each statement in one, even after a
--     COMMIT, even with no BEGIN at all (measured on PostgreSQL 17, round 14: "CREATE INDEX CONCURRENTLY cannot run
--     inside a transaction block" both ways; on its own as a single statement it runs).
--     If this part fails, everything above stays committed; the job works without the indexes (each claim then sorts
--     the waiting photos), and photo_describe_validate.sql builds them.
set local lock_timeout = '3s';
set local statement_timeout = '5min';
do $todo$
declare
  v_t0 timestamptz := clock_timestamp();
  v_tries int := 0;
  v_have int;
begin
  select count(*) into v_have from pg_indexes
   where schemaname = 'public'
     and ((indexname = 'companycam_photos_ai_todo' and indexdef like '%(captured_at DESC NULLS LAST) WHERE (ai_model IS NULL)')
       or (indexname = 'project_photos_ai_todo' and indexdef like '%(created_at DESC) WHERE (ai_model IS NULL)'));
  if v_have = 2 then
    raise notice 'photo_describe _ai_todo indexes already there';
    return;
  end if;
  loop
    v_tries := v_tries + 1;
    begin
      lock table public.companycam_photos, public.project_photos in share mode nowait;
      exit;
    exception when lock_not_available then
      if clock_timestamp() - v_t0 >= interval '2.8 seconds' then
        raise exception 'photo_describe: the photo tables were in use for 3 s (% tries, never waiting in the queue); the setup above IS committed, only the _ai_todo indexes are not built yet. Most often app writes; once many photos are described, an autovacuum of companycam_photos, which never gives way to a lock asked for this way (RUNBOOK G, "busy for 3 s": how to see one, read only). Wait a few minutes, then run photo_describe_validate.sql', v_tries;
      end if;
      perform pg_sleep(0.1 + random() * 0.1);
    end;
  end loop;
  create index if not exists companycam_photos_ai_todo on public.companycam_photos (captured_at desc nulls last) where ai_model is null;
  create index if not exists project_photos_ai_todo on public.project_photos (created_at desc) where ai_model is null;
  select count(*) into v_have from pg_indexes
   where schemaname = 'public'
     and ((indexname = 'companycam_photos_ai_todo' and indexdef like '%(captured_at DESC NULLS LAST) WHERE (ai_model IS NULL)')
       or (indexname = 'project_photos_ai_todo' and indexdef like '%(created_at DESC) WHERE (ai_model IS NULL)'));
  if v_have <> 2 then raise exception 'photo_describe: both _ai_todo indexes must exist in the claim''s order (found %)', v_have; end if;
  raise notice 'photo_describe _ai_todo indexes built';
end
$todo$;
