-- Build 1508: Ideas — a quick idea inbox and an idea board by stage.
-- Theo, 3 Dec 2026 ("Do both", ideas 3 and 4 of the Working Genius list).
--
-- One table. An idea starts in the INBOX (stage 'wonder'), private to whoever
-- saved it and to the admins: half-formed thoughts are not the team's business
-- until Theo decides one becomes work. Moved past the inbox, it is on the board
-- the whole staff can read, so everyone can see which stage it is in. Parked
-- ideas go back to private.
--
-- The stages are the six Working Genius steps, in plain words:
--   wonder (Inbox, a question) -> invention (Solution) -> discernment (Gut-check)
--   -> galvanizing (Rally) -> enablement (Help) -> tenacity (Finish) -> done
--   plus 'parked' for "not now".
-- An idea can have an OWNER (a staff email) and a DUE date. The morning digest
-- (api/digest.js) follows up with the owner, not with Theo.
--
-- Who can do what:
--   read   — admins and the person who saved it, always; the owner, always;
--            everyone on staff once it is on the board (not inbox, not parked)
--   add    — anyone on staff, into their own inbox, unowned
--   change — admins; and the owner (move the stage, write a note) without
--            handing it to someone else
--   delete — admins; and the person who saved it, while it is still in the inbox
-- Idempotent. Run BEFORE the index.html change.

create table if not exists public.ideas (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  created_by  text not null default lower(public.my_email()),
  body        text not null,
  stage       text not null default 'wonder',
  owner       text,
  due_on      date,
  note        text,
  stage_at    timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint ideas_stage_ck check (stage in ('wonder','invention','discernment','galvanizing',
                                             'enablement','tenacity','done','parked')),
  constraint ideas_body_ck  check (length(btrim(body)) between 1 and 2000),
  constraint ideas_note_ck  check (note is null or length(note) <= 2000),
  constraint ideas_owner_ck check (owner is null or owner = lower(btrim(owner)))
);

create index if not exists ideas_stage_idx on public.ideas (stage, stage_at);
create index if not exists ideas_owner_idx on public.ideas (owner) where owner is not null;

alter table public.ideas enable row level security;

-- the 1407 rule: nobody outside Cardinal staff touches it
drop policy if exists staff_only_1407 on public.ideas;
create policy staff_only_1407 on public.ideas as restrictive for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists ideas_select on public.ideas;
create policy ideas_select on public.ideas for select to authenticated
  using ((select public.is_cardinal_admin())
         or created_by = lower((select public.my_email()))
         or owner = lower((select public.my_email()))
         or stage not in ('wonder','parked'));

drop policy if exists ideas_insert on public.ideas;
create policy ideas_insert on public.ideas for insert to authenticated
  with check (created_by = lower((select public.my_email()))
              and ((select public.is_cardinal_admin()) or (stage = 'wonder' and owner is null and due_on is null)));

drop policy if exists ideas_update on public.ideas;
create policy ideas_update on public.ideas for update to authenticated
  using ((select public.is_cardinal_admin()) or owner = lower((select public.my_email())))
  with check ((select public.is_cardinal_admin()) or owner = lower((select public.my_email())));

drop policy if exists ideas_delete on public.ideas;
create policy ideas_delete on public.ideas for delete to authenticated
  using ((select public.is_cardinal_admin())
         or (created_by = lower((select public.my_email())) and stage = 'wonder'));

revoke all on public.ideas from anon;
grant select, insert, update, delete on public.ideas to authenticated;
