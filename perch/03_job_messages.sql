-- perch 10 (4 Dec 2026): the job chat. Team notes per client, staff only.
-- Run by hand in the Supabase SQL editor BEFORE perch 10 goes live. Safe to run twice.
-- A person reads and posts only on a client they can already see (the projects
-- row-level rules decide that); change or remove is your own note, or full access.

create table if not exists public.job_messages (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  body        text not null,
  photo_id    text,
  created_by  text not null default auth.email(),
  created_at  timestamptz not null default now(),
  edited_at   timestamptz,
  deleted     boolean not null default false,
  constraint job_messages_body_ck check (length(btrim(body)) between 1 and 4000)
);

create index if not exists job_messages_project_created_idx
  on public.job_messages (project_id, created_at);

alter table public.job_messages enable row level security;

drop policy if exists job_messages_read on public.job_messages;
create policy job_messages_read on public.job_messages
  for select using (exists (select 1 from public.projects p where p.id = project_id));

drop policy if exists job_messages_insert on public.job_messages;
create policy job_messages_insert on public.job_messages
  for insert with check (created_by = auth.email()
    and exists (select 1 from public.projects p where p.id = project_id));

drop policy if exists job_messages_update on public.job_messages;
create policy job_messages_update on public.job_messages
  for update using (created_by = auth.email() or is_full_access())
  with check (created_by = auth.email() or is_full_access());

drop policy if exists job_messages_delete on public.job_messages;
create policy job_messages_delete on public.job_messages
  for delete using (created_by = auth.email() or is_full_access());

-- The staff gate every table carries since 1407.
drop policy if exists staff_only_1407 on public.job_messages;
create policy staff_only_1407 on public.job_messages as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- Revert (only if asked): drop table public.job_messages;
