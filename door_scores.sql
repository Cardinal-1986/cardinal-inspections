-- Build 1532 — Door score on canvass houses (Theo, 7 Dec 2026: "Go" on the CRM build; "1" = all city
-- citation lists count; leads from the company, Theo's phone or referrals never get a door score).
--
-- door_scores: one row per city citation (joined on city_citations.ukey). Worked out on the office PC from public
--   data: county card (year built, size, last sale), storms near the house (NOAA radar hail, NWS reports) and
--   Cardinal's own past jobs nearby. Proposed rules, each part 2-10:
--   storm 35%, roof age 35%, our jobs 20%, new owner 10%. Bands: under 5 skip, 5-6.9 maybe, 7-8.9 knock, 9+ first.
--   NEVER owner names: the loader reads the county owner field only to tell a company owner from a person.
-- door_knocks: what happened at the door, saved with the score and its parts at that moment (for tuning the rules).
--
-- Run BEFORE the index.html change. Idempotent. The score rows are loaded by the loader (service role), outside
-- the repo, because they carry Cardinal job addresses.

create table if not exists public.door_scores (
  ukey        text primary key,               -- city_citations.ukey
  score       numeric(3,1) not null,
  band        text not null,                  -- skip | maybe | knock | first
  parts       jsonb not null,                 -- {storm, roof, jobs, owner}
  facts       jsonb not null,                 -- county card, storms, jobs nearby, notes
  test_house  boolean not null default false, -- 1 in 10: knock it whatever the score
  computed_at timestamptz not null default now()
);

alter table public.door_scores enable row level security;
drop policy if exists door_scores_read on public.door_scores;
create policy door_scores_read on public.door_scores for select using (true);
drop policy if exists door_scores_write on public.door_scores;
create policy door_scores_write on public.door_scores for all using (is_cardinal_admin()) with check (is_cardinal_admin());
drop policy if exists staff_only_1407 on public.door_scores;
create policy staff_only_1407 on public.door_scores as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

create table if not exists public.door_knocks (
  id          uuid primary key default gen_random_uuid(),
  citation_id uuid not null references public.city_citations(id) on delete cascade,
  result      text not null check (result in ('not_home','talked','come_back','not_interested','appointment')),
  score       numeric(3,1),
  parts       jsonb,
  test_house  boolean,
  by_email    text,
  created_at  timestamptz not null default now()
);
create index if not exists door_knocks_citation_idx on public.door_knocks (citation_id, created_at desc);

alter table public.door_knocks enable row level security;
drop policy if exists door_knocks_read on public.door_knocks;
create policy door_knocks_read on public.door_knocks for select using (true);
-- A rep logs knocks as themselves.
drop policy if exists door_knocks_insert on public.door_knocks;
create policy door_knocks_insert on public.door_knocks for insert
  with check (lower(by_email) = lower(coalesce(auth.jwt() ->> 'email', '')));
-- Undo: the rep who logged it, or an admin.
drop policy if exists door_knocks_delete on public.door_knocks;
create policy door_knocks_delete on public.door_knocks for delete
  using (lower(by_email) = lower(coalesce(auth.jwt() ->> 'email', '')) or is_cardinal_admin());
drop policy if exists staff_only_1407 on public.door_knocks;
create policy staff_only_1407 on public.door_knocks as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- Revert (only if asked): drop table public.door_knocks; drop table public.door_scores;
