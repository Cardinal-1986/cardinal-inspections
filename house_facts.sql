-- Build 1533 — House report on regular leads (Theo, 6 Dec 2026: the house report runs on every new CRM lead;
-- 7 Dec: leads from the company, his phone or referrals get the house facts and the roof sheet, never a door
-- score or knock buttons).
--
-- house_facts: one row per lead (projects.id). Worked out from public data: county card (year built, size, last
-- sale, roof permit), storms near the house (NOAA radar hail, NWS reports) and Cardinal's own past jobs nearby.
--   NO score. NEVER owner names: the loader reads the county owner field only to tell a company owner from a person.
-- A rep reads a row only when the projects rules already let them see that lead (the exists() below runs under
-- the rep's own projects rules), so a rep never sees another rep's lead through this table.
--
-- Run BEFORE the index.html change. Idempotent. Rows are loaded by the loader (service role), outside the repo,
-- because they carry client and Cardinal job addresses.

create table if not exists public.house_facts (
  project_id  uuid primary key references public.projects(id) on delete cascade,
  status      text not null check (status in ('ok','no_address','no_geocode')),
  lat         double precision,
  lon         double precision,
  facts       jsonb,                       -- county card, storms, jobs nearby, roof age kind, owner kind, as_of
  address     text,                        -- the address the facts were worked out for (redo when it changes)
  computed_at timestamptz not null default now()
);

alter table public.house_facts enable row level security;
drop policy if exists house_facts_read on public.house_facts;
create policy house_facts_read on public.house_facts for select
  using (exists (select 1 from public.projects p where p.id = house_facts.project_id));
drop policy if exists house_facts_write on public.house_facts;
create policy house_facts_write on public.house_facts for all using (is_cardinal_admin()) with check (is_cardinal_admin());
drop policy if exists staff_only_1407 on public.house_facts;
create policy staff_only_1407 on public.house_facts as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- To undo: drop table if exists public.house_facts;
