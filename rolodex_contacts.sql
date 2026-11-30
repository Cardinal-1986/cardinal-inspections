-- Build 1495 — the Cardinal Rolodex (Theo, 30 Nov 2026: "Start step 1").
--
-- One reference list of the business-to-business people Cardinal uses:
-- supplier reps, trades and subs, realtors and property managers, referral
-- sources, nonprofits, insurance, city and inspectors. Kept OUT of projects
-- (the lead and client lists) on purpose: "they shouldn't be in our prospect".
--
-- Cardinal staff and crews are NOT copied in here. The app shows them read-only
-- from team_profiles and crews, so each person still has one home.
--
-- category is free text with no CHECK, on purpose: a new category is one line in
-- the app's CATS list, not a migration. The app never writes 'staff'.
--
-- Run BEFORE the index.html change. Idempotent: safe to run twice.

create table if not exists public.rolodex_contacts (
  id          uuid primary key default gen_random_uuid(),
  category    text not null default 'other',
  company     text,
  name        text,
  role        text,
  specialty   text,
  phone       text,
  email       text,
  website     text,
  address     text,
  notes       text,
  archived    boolean not null default false,
  created_by  text not null default auth.email(),
  created_at  timestamptz not null default now(),
  updated_by  text,
  updated_at  timestamptz not null default now(),
  constraint rolodex_contacts_named_ck
    check (coalesce(nullif(btrim(company), ''), nullif(btrim(name), '')) is not null)
);

create index if not exists rolodex_contacts_cat_idx
  on public.rolodex_contacts (category) where not archived;

alter table public.rolodex_contacts enable row level security;

-- Every signed-in member of the team reads the Rolodex.
drop policy if exists rolodex_contacts_read on public.rolodex_contacts;
create policy rolodex_contacts_read on public.rolodex_contacts
  for select using (true);

-- Anyone on the team can add a contact, as themselves.
drop policy if exists rolodex_contacts_insert on public.rolodex_contacts;
create policy rolodex_contacts_insert on public.rolodex_contacts
  for insert with check (created_by = auth.email());

-- Edit or archive: the person who added it, or full access (Theo, Joan, Curtis).
drop policy if exists rolodex_contacts_update on public.rolodex_contacts;
create policy rolodex_contacts_update on public.rolodex_contacts
  for update using (created_by = auth.email() or is_full_access())
  with check (created_by = auth.email() or is_full_access());

-- Hard delete is admin only. The app archives instead and has no delete button.
drop policy if exists rolodex_contacts_delete on public.rolodex_contacts;
create policy rolodex_contacts_delete on public.rolodex_contacts
  for delete using (is_cardinal_admin());

-- The staff gate every table carries since 1407.
drop policy if exists staff_only_1407 on public.rolodex_contacts;
create policy staff_only_1407 on public.rolodex_contacts as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- Revert (only if asked): drop table public.rolodex_contacts;
