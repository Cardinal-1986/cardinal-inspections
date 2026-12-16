-- Build 1545 — Messages on each Rolodex contact (Theo, 16 Dec 2026:
-- "Make a message section for each Rolodex contact. Let Jerry see it and me and [Joan]").
--
-- An internal thread per Rolodex card: notes the three of them leave each other
-- about that contact. Nothing is sent to the contact and nobody is notified.
--
-- Who can read and post: Theo, Jerry Wamsley, Joan. That list lives in ONE place,
-- rolodex_msg_member() below, and the app's MSG list mirrors it. One grows, both grow.
--
-- Run BEFORE the index.html change. Idempotent: safe to run twice.

create or replace function public.rolodex_msg_member()
returns boolean language sql stable security definer set search_path = public as $$
  select lower(coalesce(auth.email(), '')) in (
    'theo@cardinalrenovations.net',
    'jwamsley@cardinalrenovations.net',
    'joan@cardinalrenovations.net'
  );
$$;
revoke all on function public.rolodex_msg_member() from public, anon;
grant execute on function public.rolodex_msg_member() to authenticated;

create table if not exists public.rolodex_messages (
  id           uuid primary key default gen_random_uuid(),
  contact_id   uuid not null references public.rolodex_contacts(id) on delete cascade,
  author_email text not null default auth.email(),
  body         text not null check (length(btrim(body)) between 1 and 4000),
  created_at   timestamptz not null default now()
);

create index if not exists rolodex_messages_contact_idx
  on public.rolodex_messages (contact_id, created_at);

alter table public.rolodex_messages enable row level security;

drop policy if exists rolodex_messages_read on public.rolodex_messages;
create policy rolodex_messages_read on public.rolodex_messages
  for select using (public.rolodex_msg_member());

drop policy if exists rolodex_messages_insert on public.rolodex_messages;
create policy rolodex_messages_insert on public.rolodex_messages
  for insert with check (public.rolodex_msg_member() and author_email = auth.email());

-- A message can be taken back by the person who wrote it. No edits.
drop policy if exists rolodex_messages_delete on public.rolodex_messages;
create policy rolodex_messages_delete on public.rolodex_messages
  for delete using (public.rolodex_msg_member() and author_email = auth.email());

drop policy if exists staff_only_1407 on public.rolodex_messages;
create policy staff_only_1407 on public.rolodex_messages as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- Revert (only if asked): drop table public.rolodex_messages; drop function public.rolodex_msg_member();
