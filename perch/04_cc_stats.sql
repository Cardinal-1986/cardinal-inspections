-- perch 36 (Theo, 16 Dec 2026): how many CompanyCam photos each CompanyCam job has, and the newest one's time,
-- so Perch's client list can count CompanyCam photos. Read only by /api/perch-cc with the service key; no one
-- signed in can call it directly. Read-only, nothing is stored. Run BEFORE the perch 36 deploy. Safe to run twice.
create or replace function public.perch_cc_stats()
returns table (project_id text, n bigint, last timestamptz)
language sql stable security definer set search_path = public as $$
  select p.project_id, count(*)::bigint, max(coalesce(p.captured_at, p.cc_created_at))
  from public.companycam_photos p
  where p.project_id is not null
  group by p.project_id
$$;
revoke all on function public.perch_cc_stats() from public, anon, authenticated;
grant execute on function public.perch_cc_stats() to service_role;
