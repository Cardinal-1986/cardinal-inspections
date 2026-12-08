-- Build 1542 (insurance cleanup step 3a, Theo picked option 1, 7 Dec 2026):
-- a claim's status FOLLOWS its job's stage. The stage is the one place progress is set.
--
--   job stage   -> claim status
--   Lead        -> filed            (board: Claim Filed)
--   Prospect    -> adjuster_pending (board: Adjuster Pending)
--   Approved    -> approved         (board: Scope Approved)
--   Scheduled   -> in_progress
--   Completed   -> completed        (board: Build Complete)
--   Invoiced    -> awaiting_rcv     (board: Awaiting Depreciation)
--   Closed      -> closed
--   Lost        -> denied           (board: Denied)
--   OnHold      -> unchanged
--
-- A claim with no linked job keeps a hand-set status. Safe to run twice.

create or replace function public.claim_status_for_stage(st text)
returns text language sql immutable as $$
  select case st
    when 'Lead'      then 'filed'
    when 'Prospect'  then 'adjuster_pending'
    when 'Approved'  then 'approved'
    when 'Scheduled' then 'in_progress'
    when 'Completed' then 'completed'
    when 'Invoiced'  then 'awaiting_rcv'
    when 'Closed'    then 'closed'
    when 'Lost'      then 'denied'
    else null end
$$;

-- 1. Any write to a linked claim takes its status from the job, whatever was sent.
create or replace function public.tg_claim_status_from_stage()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare s text;
begin
  if new.project_id is not null then
    select public.claim_status_for_stage(p.stage) into s from public.projects p where p.id = new.project_id;
    if s is not null then new.status := s; end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_claim_status_from_stage on public.insurance_claims;
create trigger trg_claim_status_from_stage
  before insert or update on public.insurance_claims
  for each row execute function public.tg_claim_status_from_stage();

-- 2. Moving a job on the board moves its claim. Security definer so a rep who can
--    move the job but cannot edit the claim row still keeps them in step.
create or replace function public.tg_stage_to_claim_status()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.stage is distinct from old.stage and public.claim_status_for_stage(new.stage) is not null then
    update public.insurance_claims
       set status = public.claim_status_for_stage(new.stage)
     where project_id = new.id
       and status is distinct from public.claim_status_for_stage(new.stage);
  end if;
  return new;
end $$;

drop trigger if exists trg_stage_to_claim_status on public.projects;
create trigger trg_stage_to_claim_status
  after update of stage on public.projects
  for each row execute function public.tg_stage_to_claim_status();

-- 3. One-time catch-up: every linked claim re-reads its job's stage (trigger 1 does it).
update public.insurance_claims ic
   set status = public.claim_status_for_stage(p.stage)
  from public.projects p
 where p.id = ic.project_id
   and public.claim_status_for_stage(p.stage) is not null
   and ic.status is distinct from public.claim_status_for_stage(p.stage);

-- Check: should say 0
select count(*) as claims_out_of_step
  from public.insurance_claims ic join public.projects p on p.id = ic.project_id
 where public.claim_status_for_stage(p.stage) is not null
   and ic.status is distinct from public.claim_status_for_stage(p.stage);
