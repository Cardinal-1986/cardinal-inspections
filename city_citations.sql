-- Build 1529 — City citations (Theo, 6 Dec 2026: "Love it. Check other cities too", then "1").
--
-- Public code-enforcement citations for roof, siding, gutter and exterior problems,
-- taken from the cities' own published lists (Huber Heights monthly violation
-- reports, Dayton's Housing Tracker layer, more as they are added). A rep taps
-- "Make lead" after a door knock; "Not a fit" hides one. Kept OUT of projects on
-- purpose: a citation is an address, not a person, and Leads stays clean.
--
-- Holds only: city, the city's case number when it has one, the street address,
-- zip, the problem as the city wrote it, our kind (roof / siding / gutters /
-- exterior), the case date, the status as of the list, and the list's date.
-- NEVER owner names, complainant names or contact details, even when a city's
-- list carries them.
--
-- The rows are loaded by the loader (service role), not by this file, and the
-- addresses never go in the repo.
--
-- Run BEFORE the index.html change. Idempotent: safe to run twice.

create table if not exists public.city_citations (
  id           uuid primary key default gen_random_uuid(),
  ukey         text not null unique,          -- loader's key: city + case no, or city + address + problem
  city         text not null,
  case_no      text,
  address      text not null,                 -- street line, e.g. "123 Main St"
  zip          text,
  problem      text not null,                 -- as the city wrote it
  kind         text not null default 'exterior',  -- roof | siding | gutters | exterior
  case_date    date,
  status       text,                          -- as of list_date
  list_date    date,                          -- the date of the city list this came from
  source       text,                          -- where the list lives
  dismissed_at timestamptz,
  dismissed_by text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists city_citations_open_idx
  on public.city_citations (case_date desc) where dismissed_at is null;

alter table public.city_citations enable row level security;

-- The team reads the list.
drop policy if exists city_citations_read on public.city_citations;
create policy city_citations_read on public.city_citations
  for select using (true);

-- Anyone on the team can mark one "Not a fit" (or bring it back). The app writes
-- only dismissed_at / dismissed_by / updated_at.
drop policy if exists city_citations_update on public.city_citations;
create policy city_citations_update on public.city_citations
  for update using (true) with check (true);

-- Insert and delete: admins only (the loader uses the service role).
drop policy if exists city_citations_insert on public.city_citations;
create policy city_citations_insert on public.city_citations
  for insert with check (is_cardinal_admin());
drop policy if exists city_citations_delete on public.city_citations;
create policy city_citations_delete on public.city_citations
  for delete using (is_cardinal_admin());

-- The staff gate every table carries since 1407.
drop policy if exists staff_only_1407 on public.city_citations;
create policy staff_only_1407 on public.city_citations as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- Revert (only if asked): drop table public.city_citations;
