-- Build 1522: the crew's phone link for a work order (Book & brief, part 4).
-- Theo, 6 Dec 2026: the crew opens the work order on their phone, takes a photo at each
-- checkpoint (each before the next step covers it), enters the actual counts and taps Complete.
-- Complete stays locked until every checkpoint has a photo.
--
-- RUN THIS BEFORE publishing build 1522. Until it runs, the app keeps texting the read-only
-- /api/share link (1521's behaviour): woTextCrew writes crew_token and falls back when it fails.
--
-- RLS: NO anon policy is added. The phone link is served by api/crew-wo.js with the service role,
-- server-side only, and only for the one row whose crew_token matches; the browser never sees a key.
-- The existing crew_work_orders policies (admin + production) are unchanged.
-- Idempotent.

alter table public.crew_work_orders
  add column if not exists crew_token        uuid,
  add column if not exists checkpoint_photos jsonb not null default '[]'::jsonb,  -- [{i, path, at}]
  add column if not exists actual_counts     text,                               -- what the crew typed
  add column if not exists completed_at      timestamptz;

create unique index if not exists crew_wo_crew_token_uq
  on public.crew_work_orders(crew_token) where crew_token is not null;

comment on column public.crew_work_orders.crew_token is
  'Build 1522: unguessable token in the link texted to the crew (/api/crew-wo?t=). '
  'Only api/crew-wo.js reads it, with the service role. Null = never texted.';
comment on column public.crew_work_orders.checkpoint_photos is
  'Build 1522: the crew''s checkpoint photos, [{i, path, at}]; i indexes the document''s '
  'data-wo-photos list; path is in the photos bucket under crew-wo/<work order id>/.';

-- the app has written sent_via = 'link' since 843 and the check only allowed email/print,
-- so those writes were refused. Widen it to what the app actually sends.
alter table public.crew_work_orders drop constraint if exists crew_work_orders_sent_via_check;
alter table public.crew_work_orders
  add constraint crew_work_orders_sent_via_check
  check (sent_via is null or sent_via in ('email','print','link','text'));

-- revert:
-- alter table public.crew_work_orders drop constraint if exists crew_work_orders_sent_via_check;
-- alter table public.crew_work_orders add constraint crew_work_orders_sent_via_check check (sent_via in ('email','print'));
-- drop index if exists crew_wo_crew_token_uq;
-- alter table public.crew_work_orders drop column if exists crew_token, drop column if exists checkpoint_photos,
--   drop column if exists actual_counts, drop column if exists completed_at;
