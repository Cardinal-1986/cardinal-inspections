-- Build 1518 — Inventory (run live 3 Dec 2026 20:11 as Supabase migration `inventory_1506`: built as 1506, renumbered 1508 then 1518 as other branches took those numbers). Theo, 3 Dec 2026: "My storage unit is a mess. There are materials
-- everywhere. Is there an app ... that inventories the materials and has a count, and every
-- time a material gets taken out, it subtracts it from the material list". Then: "Build it").
--
-- Two tables:
--   inventory_items  one row per material on the shelf: name, unit, shelf spot, reorder-at,
--                    and two live counts: on_hand (full, sealed units) and opened (opened,
--                    part-used units). Theo, 3 Dec: "Also full bundles, opened bundles. Bundles
--                    returned." A crew brings back two full bundles and one opened one; those
--                    are different things on the shelf, and reorder-at watches the full count.
--   inventory_moves  the ledger. Every take-out, return, delivery and recount is one row, with
--                    who, when, how many and which job. Append-only: nobody edits a move. A
--                    mistake is fixed by a new move (the app's Undo writes the opposite move).
--
-- THE COUNTS ARE ONLY EVER CHANGED BY A MOVE. Every move names its condition, 'full' or
-- 'opened', and changes that count only. A trigger on inventory_moves locks the item row,
-- works out the change (out = minus, return/in = plus, count = set to the number counted),
-- writes on_hand or opened, and stamps the move with both counts after it (on_hand_after,
-- opened_after). Two people taking the same item at
-- the same moment cannot lose either take. The app never writes on_hand or opened: neither
-- column is granted to signed-in users for insert or update, so a direct write is refused.
--
-- The count may go below zero. That is on purpose: if the shelf has more than the app thinks,
-- the crew still logs what they took, and the app shows the item as "count is off" so somebody
-- recounts. Blocking the take would only teach people to skip logging.
--
-- Who does what:
--   read everything ............ all staff
--   take out / return / received  all staff, as themselves
--   recount (set the count) ..... full access (Theo, Joan, Curtis)
--   add / edit / archive items .. full access
--   hard delete ................. admin only, and the app has no delete button
--   staff_only_1407 ............. the restrictive staff gate every table carries
--
-- project_id has NO foreign key to projects, on purpose: adding one takes a lock on projects,
-- and field_role.sql records policy changes on projects hanging past 60s. job_label keeps a
-- readable copy of the job's name and street, so the log still reads if a job is deleted or
-- the reader cannot see that job.
--
-- Run BEFORE the index.html change. Idempotent: safe to run twice.

create table if not exists public.inventory_items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null default 'roofing',
  unit        text not null default 'ea',
  on_hand     numeric not null default 0,   -- full, sealed units
  opened      numeric not null default 0,   -- opened, part-used units
  reorder_at  numeric,
  location    text,
  sku         text,
  unit_cost   numeric,
  notes       text,
  archived    boolean not null default false,
  created_by  text not null default auth.email(),
  created_at  timestamptz not null default now(),
  updated_by  text,
  updated_at  timestamptz not null default now(),
  constraint inventory_items_name_ck check (length(btrim(name)) between 1 and 200),
  constraint inventory_items_reorder_ck check (reorder_at is null or reorder_at >= 0),
  constraint inventory_items_cost_ck check (unit_cost is null or unit_cost >= 0)
);

create table if not exists public.inventory_moves (
  id             uuid primary key default gen_random_uuid(),
  item_id        uuid not null references public.inventory_items(id) on delete restrict,
  kind           text not null,
  cond           text not null default 'full',
  qty            numeric not null,
  delta          numeric not null default 0,
  on_hand_after  numeric,
  opened_after   numeric,
  project_id     uuid,
  job_label      text,
  note           text,
  unit_cost      numeric,
  created_by     text not null default auth.email(),
  created_at     timestamptz not null default now(),
  constraint inventory_moves_kind_ck check (kind in ('out','return','in','count')),
  constraint inventory_moves_cond_ck check (cond in ('full','opened')),
  constraint inventory_moves_qty_ck  check (qty >= 0 and qty <= 1000000)
);

create index if not exists inventory_items_cat_idx
  on public.inventory_items (category) where not archived;
create index if not exists inventory_moves_item_idx
  on public.inventory_moves (item_id, created_at desc);
create index if not exists inventory_moves_created_idx
  on public.inventory_moves (created_at desc);
create index if not exists inventory_moves_project_idx
  on public.inventory_moves (project_id) where project_id is not null;

-- The one writer of on_hand. SECURITY DEFINER so a crew member's take can update the item row
-- that RLS only lets full access edit; it touches nothing but that one row.
create or replace function public.inventory_apply_move()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  full_n numeric;
  open_n numeric;
  cur    numeric;
  arch   boolean;
  cost   numeric;
begin
  select on_hand, opened, archived, unit_cost into full_n, open_n, arch, cost
    from public.inventory_items where id = new.item_id for update;
  if not found then
    raise exception 'inventory item % not found', new.item_id;
  end if;
  if arch then
    raise exception 'that item is archived';
  end if;
  if new.kind <> 'count' and new.qty <= 0 then
    raise exception 'the quantity must be more than zero';
  end if;
  cur := case when new.cond = 'opened' then open_n else full_n end;
  new.delta := case new.kind
                 when 'out'   then -new.qty
                 when 'count' then new.qty - cur
                 else new.qty
               end;
  if new.cond = 'opened' then open_n := open_n + new.delta; else full_n := full_n + new.delta; end if;
  new.on_hand_after := full_n;
  new.opened_after := open_n;
  new.created_at := now();
  if new.unit_cost is null then new.unit_cost := cost; end if;
  update public.inventory_items
     set on_hand = full_n, opened = open_n, updated_at = now(), updated_by = auth.email()
   where id = new.item_id;
  return new;
end;
$$;

drop trigger if exists inventory_moves_apply on public.inventory_moves;
create trigger inventory_moves_apply
  before insert on public.inventory_moves
  for each row execute function public.inventory_apply_move();

-- on_hand and opened are not writable by anyone signed in: the trigger above is their only writer.
revoke insert, update on public.inventory_items from anon, authenticated;
grant insert (name, category, unit, reorder_at, location, sku, unit_cost, notes, created_by)
  on public.inventory_items to authenticated;
grant update (name, category, unit, reorder_at, location, sku, unit_cost, notes, archived, updated_by, updated_at)
  on public.inventory_items to authenticated;
-- The ledger is append-only for everyone signed in.
revoke update on public.inventory_moves from anon, authenticated;

alter table public.inventory_items enable row level security;
alter table public.inventory_moves enable row level security;

drop policy if exists inventory_items_read on public.inventory_items;
create policy inventory_items_read on public.inventory_items
  for select using (true);

drop policy if exists inventory_items_insert on public.inventory_items;
create policy inventory_items_insert on public.inventory_items
  for insert with check (is_full_access() and created_by = auth.email());

drop policy if exists inventory_items_update on public.inventory_items;
create policy inventory_items_update on public.inventory_items
  for update using (is_full_access()) with check (is_full_access());

drop policy if exists inventory_items_delete on public.inventory_items;
create policy inventory_items_delete on public.inventory_items
  for delete using (is_cardinal_admin());

drop policy if exists inventory_moves_read on public.inventory_moves;
create policy inventory_moves_read on public.inventory_moves
  for select using (true);

-- Anyone on the team logs a take, a return or a delivery, as themselves. A recount sets the
-- number outright, so only full access may log one.
drop policy if exists inventory_moves_insert on public.inventory_moves;
create policy inventory_moves_insert on public.inventory_moves
  for insert with check (created_by = auth.email() and (kind <> 'count' or is_full_access()));

drop policy if exists inventory_moves_delete on public.inventory_moves;
create policy inventory_moves_delete on public.inventory_moves
  for delete using (is_cardinal_admin());

-- The staff gate every table carries since 1407.
drop policy if exists staff_only_1407 on public.inventory_items;
create policy staff_only_1407 on public.inventory_items as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));
drop policy if exists staff_only_1407 on public.inventory_moves;
create policy staff_only_1407 on public.inventory_moves as restrictive
  for all using ((select is_staff())) with check ((select is_staff()));

-- Revert (only if asked):
--   drop table public.inventory_moves; drop table public.inventory_items;
--   drop function public.inventory_apply_move();
