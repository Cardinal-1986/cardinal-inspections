-- Build 1500: a former teammate's sign-in (jerry@) off the team table.
-- Theo, 2 Dec 2026: "Take Jerry out completely."  (NOT Jerry Wamsley, jwamsley@, who stays.)
--
-- Run on Theo's yes. Order does not matter: the 1500 app already hides him with or without it.
-- What it does:
--   * keeps a copy of his one team_profiles row in team_profiles_bak_1500 (RLS on, no policies,
--     so only the server can read it), then deletes the row.
--   * is_staff() is "the email is in team_profiles", so after this his address reads nothing
--     even if the sign-in (already banned) were ever unbanned. default_sales_rep() and
--     make_commission() can no longer pick him either.
-- Checked first (2 Dec): no foreign key points at team_profiles; the only trigger is BEFORE UPDATE;
-- no project has him as sales_rep, assigned rep or creator; no commission or push rows are his.
-- Idempotent: a second run copies nothing and deletes nothing.
-- Undo:  insert into public.team_profiles select * from public.team_profiles_bak_1500;

begin;

create table if not exists public.team_profiles_bak_1500 as
  select * from public.team_profiles where false;
alter table public.team_profiles_bak_1500 enable row level security;

insert into public.team_profiles_bak_1500
  select t.* from public.team_profiles t
  where t.email = 'jerry@cardinalrenovations.net'
    and not exists (select 1 from public.team_profiles_bak_1500 b where b.email = t.email);

delete from public.team_profiles where email = 'jerry@cardinalrenovations.net';

commit;

-- Check (expect left_in_team = 0, backed_up = 1):
-- select (select count(*) from public.team_profiles where email = 'jerry@cardinalrenovations.net') as left_in_team,
--        (select count(*) from public.team_profiles_bak_1500) as backed_up;
