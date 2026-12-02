-- Build 1499 — Team Chat (Theo, 1 Dec 2026: "Can you create a group chat? With several tabs,
-- general group team chat, Questions and help, What could make this app better?").
-- Theo's answers: everyone on staff reads and posts; a phone buzzes only on an @mention.
--
-- One table, three channels: 'team', 'help', 'ideas'. Not the job thread (that lives on the job,
-- in projects.checklist.comments) and not Team Feedback (team_feedback, 1411, private to the
-- sender and the office).
--
-- created_by defaults to auth.email() and the insert policy checks it, so a message can only be
-- posted as yourself. A delete in the app is a soft delete (deleted = true). Hard delete is the
-- same fence as edit: your own row, or full access (Theo, Joan, Curtis).
--
-- Run BEFORE the index.html change. Idempotent: safe to run twice.

create table if not exists public.team_messages (
  id          uuid primary key default gen_random_uuid(),
  channel     text not null,
  body        text not null,
  created_by  text not null default auth.email(),
  created_at  timestamptz not null default now(),
  edited_at   timestamptz,
  deleted     boolean not null default false,
  constraint team_messages_channel_ck check (channel in ('team','help','ideas')),
  constraint team_messages_body_ck    check (length(btrim(body)) between 1 and 4000)
);

create index if not exists team_messages_channel_created_idx
  on public.team_messages (channel, created_at desc);

alter table public.team_messages enable row level security;

-- Everyone on the team reads every channel.
drop policy if exists team_messages_read on public.team_messages;
create policy team_messages_read on public.team_messages
  for select using (true);

-- Anyone on the team posts, as themselves.
drop policy if exists team_messages_insert on public.team_messages;
create policy team_messages_insert on public.team_messages
  for insert with check (created_by = auth.email());

-- Change or (soft-)delete: your own message, or full access.
drop policy if exists team_messages_update on public.team_messages;
create policy team_messages_update on public.team_messages
  for update using (created_by = auth.email() or is_full_access())
  with check (created_by = auth.email() or is_full_access());

drop policy if exists team_messages_delete on public.team_messages;
create policy team_messages_delete on public.team_messages
  for delete using (created_by = auth.email() or is_full_access());

-- The staff gate every table carries since 1407.
drop policy if exists staff_only_1407 on public.team_messages;
create policy staff_only_1407 on public.team_messages as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- Revert (only if asked): drop table public.team_messages;
