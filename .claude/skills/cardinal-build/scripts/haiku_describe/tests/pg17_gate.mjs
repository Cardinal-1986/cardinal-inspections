// pg17_gate.mjs - the PERMANENT plan gate (round 15): every RPC a pass calls, timed on a REAL PostgreSQL 17 the size of
// live, as PostgREST runs them (service_role, statement_timeout 8s, each call its own transaction). FAKE rows only.
//   npm run gate:pg17            (binaries from the embedded-postgres devDependency; PG17_BIN=<dir of initdb/pg_ctl>
//                                 to use others; PG17_PORT, default 54391; KEEP=1 keeps the data folder)
// Why: the PGlite stand-in of npm test plans like a tiny database. Round 14's claim joined every old Perch row holding a
// CompanyCam CDN link to companycam_photos on that link; the planner guessed one row and read all of companycam_photos
// once per such item (1.4 s per item on live, read-only EXPLAIN ANALYZE, 6 Dec 2026): the dry run's and the run's
// first claims would have hit the 8 s limit. No test saw it. This gate builds what live looks like (read read-only on
// live, 6 Dec 2026: 66,576 CompanyCam rows, 487 Perch rows of which 12 hold only a CompanyCam CDN link, ranked 133 to
// 144 newest first and all in one project; Studio copies; storage.objects at its size; shared_buffers 224MB; the setup
// run as a NON-superuser owner), runs photo_describe.sql (the repo file, with its 11a and 11), then walks a whole
// run - dry run peek, pilot, run batches of batch_n 150, a claim after a batch, a batch whose results do not come
// down (counted, set aside, taken again, collected), a lost one, a gone one, the hold, the host control, the test
// call - and calls every RPC the setup grants to service_role at least once; then describes every photo, lets the
// mirror bring 30 new ones and makes one more pass (the months after the backlog).
// FAILS when: any call raises an error, takes over 2 s here, or comes to over 8 s on live at the factor below; an RPC
// granted to service_role is never called; the dry run's peek, the pilot or the first run claim holds no old Perch row
// with a CDN link (the shape that broke), or such a row's CompanyCam copy is not its source; a run claim, or after the
// backlog any call but the admin page's fresh count, reads more than 1,000 CompanyCam rows in full scans.
// The live factor: the whole-table hash of companycam_photos (CPU over every row, the heaviest kind of statement here)
// took 1,324 ms on live (read-only, 6 Dec 2026); the gate times the same statement here and uses live / here, or 3.8
// (the files' own factor since round 14) when that is higher. The reviewers' factors were 3.2 to 4.9 for statements
// that read many rows (17 for a bare count: mostly fixed overhead, nothing near a limit).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { WT_DIR } from './lib/paths.mjs';

const require = createRequire(import.meta.url);
const pg = require('pg');
const LIMIT_MS = 2000;
const LIVE_HASH_MS = 1324;
const FACTOR_FLOOR = 3.8;   // the files' own factor (round 14: the same hash, live against the stand-in of then)
const FULL_READ = 1000;     // more CompanyCam rows than this read in full scans by one call: it read the table
const PORT = Number(process.env.PG17_PORT || 54391);
const MODEL = 'claude-haiku-5-5';

async function bins() {
  const exe = process.platform === 'win32' ? '.exe' : '';
  if (process.env.PG17_BIN) return { initdb: path.join(process.env.PG17_BIN, 'initdb' + exe), pg_ctl: path.join(process.env.PG17_BIN, 'pg_ctl' + exe) };
  const plat = { win32: 'windows', linux: 'linux', darwin: 'darwin' }[process.platform] + '-' + (process.arch === 'arm64' ? 'arm64' : 'x64');
  const m = await import('@embedded-postgres/' + plat);
  return { initdb: m.initdb, pg_ctl: m.pg_ctl };
}

// ---------------------------------------------------------------- the live shape (fake rows)
const ROLES = `
do $r$ begin create role anon nologin; exception when duplicate_object then null; end $r$;
do $r$ begin create role authenticated nologin; exception when duplicate_object then null; end $r$;
do $r$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $r$;
do $r$ begin create role supabase_storage_admin nologin; exception when duplicate_object then null; end $r$;
do $r$ begin create role app_owner login nosuperuser createrole bypassrls; exception when duplicate_object then null; end $r$;
grant pg_read_all_stats, pg_signal_backend to app_owner;
grant anon, authenticated, service_role to app_owner;
alter role anon set statement_timeout = '3s';
alter role authenticated set statement_timeout = '8s';
`;
const STORAGE = `
create schema storage authorization supabase_storage_admin;
grant usage on schema storage to app_owner, anon, authenticated, service_role;
create table storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid,
  created_at timestamptz default now(), updated_at timestamptz default now(), last_accessed_at timestamptz default now(),
  metadata jsonb, path_tokens text[] generated always as (string_to_array(name, '/')) stored, version text, owner_id text,
  user_metadata jsonb, archived_at timestamptz, is_delete_marker boolean not null default false, is_versioned boolean not null default false);
alter table storage.objects owner to supabase_storage_admin;
create index name_prefix_search on storage.objects (name text_pattern_ops);
create index idx_objects_bucket_id_name on storage.objects (bucket_id, name collate "C");
create unique index idx_objects_current_version on storage.objects (bucket_id, name collate "C") where archived_at is null;
alter table storage.objects enable row level security;
grant all on storage.objects to app_owner, service_role;
`;
const BOOT = `
create schema if not exists auth authorization app_owner;
create or replace function auth.role() returns text language sql stable as $$ select 'authenticated'::text $$;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role app_owner in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role app_owner in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges for role app_owner in schema public grant all on sequences to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
create function public.is_staff() returns boolean language sql stable as $$ select true $$;
create function public.is_cardinal_admin() returns boolean language sql stable as $$ select true $$;
create function public.is_full_access() returns boolean language sql stable as $$ select true $$;
create table public.projects (id uuid primary key default gen_random_uuid(), name text, created_at timestamptz not null default now());
create table public.project_photos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  data text not null, created_by text, created_at timestamptz not null default now(), storage_path text,
  section text not null default 'Inspection', caption text, taken_at timestamptz, received_at timestamptz,
  lat double precision, lng double precision, source text, original_path text);
create index project_photos_project_idx on public.project_photos (project_id, created_at);
alter table public.project_photos enable row level security;
create policy photos_select on public.project_photos for select to authenticated using (is_full_access());
create table public.companycam_photos (
  id text primary key, description text, captured_at timestamptz, cc_created_at timestamptz, project_id text,
  creator_name text, annotated boolean not null default false, thumb_url text, preview_url text,
  synced_at timestamptz not null default now(), project_name text, project_address text,
  ai_description text, ai_captioned_at timestamptz);
create index companycam_photos_captured on public.companycam_photos (captured_at desc nulls last);
create index companycam_photos_project on public.companycam_photos (project_id);
create index companycam_photos_ai_pending on public.companycam_photos (id) where ai_description is null;
alter table public.companycam_photos enable row level security;
create policy companycam_photos_admin_read on public.companycam_photos for select using (is_cardinal_admin());
create table public.studio_photos (
  id text primary key, source text not null, spark_path text not null, storage_path text not null,
  tags text[] not null default '{}', project_address text, project_name text, captured_at timestamptz,
  width integer, height integer, pushed_at timestamptz not null default now());
alter table public.studio_photos enable row level security;
create policy studio_photos_rw on public.studio_photos using (is_cardinal_admin()) with check (is_cardinal_admin());
`;
// 66,576 CompanyCam rows; 60,503 Studio copies (41 in 100 at 1600 px); storage objects cc/<id>.jpg and -t.jpg for all
// but the newest 88, studio/<id>.jpg, and Perch's own; 473 Perch photos in storage over 29 jobs, 12 holding only a
// CompanyCam CDN link (a query string of their own) in a 30th job, ranked 133-144 newest first, and 2 inline ones
const SEED = `
insert into public.projects (id, name) select ('10000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'Test Job ' || g from generate_series(0, 29) g;
insert into public.companycam_photos (id, description, captured_at, cc_created_at, project_id, creator_name, thumb_url,
  preview_url, synced_at, project_name, project_address, ai_description, ai_captioned_at)
select (700000000 + g)::text, case when g % 40 = 0 then repeat('fake note text ', 57) end,
       now() - make_interval(mins => g * 7), now() - make_interval(mins => g * 7), (1000000 + g % 869)::text,
       'Crew Name ' || (g % 10),
       'https://static.companycam.com/' || md5(g::text) || md5((g + 7)::text) || '/' || md5((g + 1)::text) || md5((g + 3)::text) || '/thumb.jpg?d=200x200&s=' || md5((g + 9)::text),
       'https://static.companycam.com/' || md5(g::text) || md5((g + 8)::text) || '/' || md5((g + 2)::text) || md5((g + 4)::text) || '/web.jpg?d=1024x1024&s=' || md5((g + 5)::text),
       now() - interval '3 days', 'Test Job ' || (g % 832), (g % 900) || ' Test Street, Testville OH 45000',
       case when g between 30000 and 30106 then 'A brown asphalt roof seen from the ground with a gutter along the front eave' end,
       case when g between 30000 and 30106 then timestamptz '2026-07-20' end
  from generate_series(1, 66576) g;
insert into public.studio_photos (id, source, spark_path, storage_path, tags, project_address, project_name, captured_at, width, height)
select (700000000 + g)::text, 'companycam', '/fake/' || md5(g::text) || '.jpg', 'studio/' || (700000000 + g) || '.jpg',
       array['roof'], 'Test Street', 'Test Job', now() - make_interval(mins => g * 7),
       case when g % 100 < 41 then 1600 else 480 end, case when g % 100 < 41 then 1200 else 360 end
  from generate_series(89, 60591) g;
insert into storage.objects (bucket_id, name, metadata, version, owner_id, user_metadata, created_at)
select 'photos', n, jsonb_build_object('eTag', md5(n), 'size', 426077, 'mimetype', 'image/jpeg'),
       gen_random_uuid()::text, gen_random_uuid()::text, '{}'::jsonb, now() - make_interval(secs => k)
  from (select 'studio/' || (700000000 + g) || '.jpg' n, g k from generate_series(89, 60591) g
        union all select 'cc/' || (700000000 + g) || '.jpg', g from generate_series(89, 66576) g
        union all select 'cc/' || (700000000 + g) || '-t.jpg', g from generate_series(89, 66576) g
        union all select 'projects/' || ('10000000-0000-4000-8000-' || lpad((g % 29)::text, 12, '0')) || '/' || md5(g::text) || '.jpg', g
                    from generate_series(1, 473) g) x;
insert into public.project_photos (project_id, data, created_by, created_at, storage_path, section, source, caption)
select ('10000000-0000-4000-8000-' || lpad((g % 29)::text, 12, '0'))::uuid, 'storage', 'crew' || (g % 7) || '@example.test',
       now() - make_interval(hours => g),
       'projects/' || ('10000000-0000-4000-8000-' || lpad((g % 29)::text, 12, '0')) || '/' || md5(g::text) || '.jpg', 'Inspection', 'camera',
       case when g % 3 = 0 then repeat('caption ', 15) end
  from generate_series(1, 473) g;
insert into public.project_photos (project_id, data, created_at, storage_path, section)
select '10000000-0000-4000-8000-000000000029'::uuid, split_part(c.preview_url, '?', 1) || '?d=400x400',
       now() - interval '132 hours' - make_interval(mins => k::int), null, 'Inspection'
  from (select c.*, row_number() over (order by c.id) k from public.companycam_photos c
         where c.id::bigint % 5000 = 107) c
 where k <= 12;
insert into public.project_photos (project_id, data, created_at, storage_path, section)
select '10000000-0000-4000-8000-000000000002', 'data:image/jpeg;base64,' || (select string_agg(md5(g::text), '') from generate_series(1, 600) g),
       now() - interval '300 days', null, 'Inspection'
  from generate_series(1, 2);
`;

// ---------------------------------------------------------------- the run
const now = () => performance.now();
const cfg = (db, user) => ({ host: '127.0.0.1', port: PORT, user: user || 'postgres', database: db });
const READS = `select coalesce(json_object_agg(relname, json_build_object('seq', coalesce(seq_tup_read, 0), 'idx', coalesce(idx_tup_fetch, 0))), '{}')
                 as r from pg_stat_xact_user_tables where relname in ('companycam_photos', 'project_photos')`;

async function main() {
  const B = await bins();
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'haiku-pg17-gate-'));
  const out = { server: null, sizes: null, live_factor: null, setup_ms: null, calls: [], fails: [] };
  let started = false;
  try {
    execFileSync(B.initdb, ['-D', DATA, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale-provider=icu', '--icu-locale=en-US', '--locale=C'], { stdio: 'ignore' });
    execFileSync(B.pg_ctl, ['-D', DATA, '-l', path.join(DATA, 'pg.log'), '-o',
      `-p ${PORT} -c shared_buffers=224MB -c max_connections=20 -c work_mem=2184kB -c maintenance_work_mem=32MB`, '-w', 'start'], { stdio: 'ignore' });
    started = true;
    const su = async (db, sql) => { const c = new pg.Client(cfg(db)); await c.connect(); try { return await c.query(sql); } finally { await c.end(); } };
    await su('postgres', ROLES);
    await su('postgres', 'create database gate owner app_owner');
    await su('gate', STORAGE);
    const own = new pg.Client(cfg('gate', 'app_owner')); await own.connect();
    await own.query(BOOT); await own.query(SEED);
    await su('gate', 'vacuum analyze');
    out.server = (await own.query('select version() v')).rows[0].v.split(',')[0];
    out.sizes = (await own.query(`select (select count(*) from public.companycam_photos)::int cc, (select count(*) from public.project_photos)::int pp,
      (select count(*) from public.project_photos where storage_path is null and data like 'https://static.companycam.com/%')::int pp_cdn_only,
      (select count(*) from public.studio_photos)::int studio, (select count(*) from storage.objects)::int objects`)).rows[0];
    // the live factor: the same whole-table hash as on live (best of 3, warm)
    const ht = [];
    for (let i = 0; i < 4; i++) {
      const s = now();
      await own.query(`select md5(string_agg(md5((to_jsonb(c) - 'ai_description' - 'ai_captioned_at')::text), '')) from public.companycam_photos c`);
      ht.push(Math.round(now() - s));
    }
    const local = Math.min(...ht.slice(1));
    const measured = Number((LIVE_HASH_MS / Math.max(1, local)).toFixed(1));
    out.live_factor = { statement: 'whole-table hash of companycam_photos', live_ms: LIVE_HASH_MS, here_ms: local, measured,
                        factor: Math.max(measured, FACTOR_FLOOR) };
    // the setup, as live would run it (a non-superuser owner), its 11a and 11 included
    const setup = fs.readFileSync(path.join(WT_DIR, 'photo_describe.sql'), 'utf8');
    const notes = [];
    own.on('notice', n => notes.push(n.message));
    let s = now();
    await own.query(setup);
    out.setup_ms = Math.round(now() - s);
    if (!notes.includes('photo_describe checks passed')) out.fails.push('the setup did not pass its checks');
    if (!notes.includes('photo_describe CHECKs validated over every row')) out.fails.push('section 11 did not run');
    const GOOD = JSON.parse(/v_good jsonb := '([^']+)'::jsonb/.exec(setup)[1]);
    const text = (await own.query(`select public.photo_ai_sentence($1::jsonb) s`, [JSON.stringify(GOOD)])).rows[0].s;
    const mapped = (await own.query(`select count(*)::int n, count(cc_id)::int found from public.photo_ai_ppcc`)).rows[0];
    out.ppcc = mapped;
    if (mapped.found !== out.sizes.pp_cdn_only) out.fails.push('photo_ai_ppcc maps ' + mapped.found + ' of ' + out.sizes.pp_cdn_only + ' CDN-only Perch rows');
    await own.query(`update public.photo_ai_state set mode = 'dry_run', pilot_n = 200, batch_n = 150, cap_usd = 30, probe_ok = false where id = 1`);

    // ---- one RPC as PostgREST runs it: its own transaction, service_role, statement_timeout 8s
    const svc = new pg.Client(cfg('gate', 'app_owner')); await svc.connect();
    const called = new Set();
    async function call(label, fn, p, { gate = true, sql } = {}) {
      called.add(fn);
      let r = null, err = null;
      await svc.query('begin');
      await svc.query(`set local role service_role; set local statement_timeout = '8s'`);
      const before = (await svc.query(READS)).rows[0].r;
      const s0 = now();
      try {
        r = (await svc.query(sql || `select public.${fn}($1::jsonb) r`, sql ? p : [JSON.stringify(p || {})])).rows[0].r;
      } catch (e) { err = (e.code || '') + ' ' + String(e.message).slice(0, 160); }
      const ms = Math.round(now() - s0);
      let reads = {};
      if (!err) { reads = (await svc.query(READS)).rows[0].r; await svc.query('commit'); } else await svc.query('rollback');
      const rd = t => ({ seq: Number((reads[t] || {}).seq || 0) - Number((before[t] || {}).seq || 0),
                         idx: Number((reads[t] || {}).idx || 0) - Number((before[t] || {}).idx || 0) });
      const row = { label, fn, ms, live_est_ms: Math.round(ms * out.live_factor.factor), cc_seq: rd('companycam_photos').seq,
                    cc_idx: rd('companycam_photos').idx, pp_seq: rd('project_photos').seq, ok: r && typeof r === 'object' ? r.ok !== false : true };
      if (err) row.err = err;
      out.calls.push(row);
      if (err) out.fails.push(label + ': ' + err);
      else if (gate && ms > LIMIT_MS) out.fails.push(label + ': ' + ms + ' ms here (over ' + LIMIT_MS + ')');
      else if (gate && row.live_est_ms > 8000) out.fails.push(label + ': about ' + row.live_est_ms + ' ms on live (over the 8 s limit)');
      return r;
    }
    const cdnIn = items => (items || []).filter(i => i.source === 'pp' && (i.srcs || []).some(x => x.kind === 'cdn')).length;
    const viaCc = items => (items || []).filter(i => i.source === 'pp' && (i.srcs || []).some(x => /^cc\//.test(x.src || ''))).length;
    const asItems = items => items.map(x => ({ s: x.source, id: x.id, a: (Number(x.attempts) || 0) + 1 }));
    const outcomes = items => items.map(x => ({ source: x.source, id: x.id, ok: true, text, choices: GOOD, answered: true }));
    let seq = 0;
    async function openSend(kind, mode, items, label, { send = true } = {}) {
      const op = await call(label + ': batch_open', 'photo_ai_batch_open', { kind, model: MODEL, expect_mode: mode, reserved_usd: 0.05,
        key_tag: 'abcdef01', items: asItems(items) });
      if (!op || !op.ok) { out.fails.push(label + ': batch_open refused ' + JSON.stringify(op).slice(0, 120)); return null; }
      await call(label + ': batch_posting', 'photo_ai_batch_posting', { ledger_id: op.ledger_id });
      const batch_id = 'msgbatch_0gate' + String(++seq).padStart(4, '0');
      if (send) await call(label + ': batch_sent', 'photo_ai_batch_sent', { ledger_id: op.ledger_id, batch_id });
      return { ledger_id: op.ledger_id, batch_id, items };
    }
    async function collect(b, label) {
      await call(label + ': batch_take', 'photo_ai_batch_take', { ledger_id: b.ledger_id, lease_minutes: 10 });
      const col = await call(label + ': batch_collect (' + b.items.length + ')', 'photo_ai_batch_collect', { ledger_id: b.ledger_id, model: MODEL,
        cost_usd: 0.01, usage: { input_tokens: 1000, output_tokens: 100 }, counts: { n: b.items.length },
        samples: b.items.slice(0, 30).map(() => ({ description: text, choices: GOOD })), outcomes: outcomes(b.items) });
      if (!col || !col.ok) out.fails.push(label + ': collect refused ' + JSON.stringify(col).slice(0, 120));
      await call(label + ': batch_deleted', 'photo_ai_batch_deleted', { ledger_id: b.ledger_id });
    }
    async function passStart(label) {
      const t = await call(label + ': tick begin', 'photo_ai_tick', { action: 'begin', seconds: 75 });
      await call(label + ': state', 'photo_ai_state', {});
      await call(label + ': batch_list', 'photo_ai_batch_list', {});
      return t && t.token;
    }
    const passEnd = (label, token) => call(label + ': tick end', 'photo_ai_tick', { action: 'end', token });

    // the dry run (pass 1): the state's first look counts (hourly) and maps; the peek at pilot_n
    let tok = await call('dry run: tick begin', 'photo_ai_tick', { action: 'begin', seconds: 75 });
    await call('dry run: state (the hourly counts and the map)', 'photo_ai_state', {});
    const cached = await call('dry run: state (between the hourly counts)', 'photo_ai_state', {});
    await call('dry run: batch_list', 'photo_ai_batch_list', {});
    const peek = await call('dry run: claim peek, pilot_n 200', 'photo_ai_claim', { n: 200, pilot: true, peek: true, studio_min_side: 1000 });
    out.peek = { items: (peek.items || []).length, pp_cdn: cdnIn(peek.items), pp_via_cc_copy: viaCc(peek.items) };
    if (!out.peek.pp_cdn) out.fails.push('the dry run peek holds no Perch row with only a CDN link: the gate does not test the shape that broke');
    if (out.peek.pp_via_cc_copy !== out.peek.pp_cdn) out.fails.push('a CDN-only Perch row in the peek has no CompanyCam copy as its source');
    await call('dry run: control (storage host)', 'photo_ai_control', { host: 'storage', n: 3 });
    await call('dry run: state_set to pilot', 'photo_ai_state_set', { expect_mode: 'dry_run', mode: 'pilot', updated_by: 'describer' });
    await passEnd('dry run', tok && tok.token);

    // the pilot (pass 2: the test call, the pilot batch; pass 3: collected)
    tok = await passStart('pilot');
    const pr = await call('pilot: probe_open', 'photo_ai_probe_open', { expect_mode: 'pilot', model: MODEL, reserved_usd: 0.002, need_usd: 0.4 });
    await call('pilot: probe_log', 'photo_ai_probe_log', { ledger_id: pr && pr.ledger_id, outcome: 'answered', ok: true, model: MODEL,
      cost_usd: 0.001, usage: { input_tokens: 900, output_tokens: 60 }, note: 'probe ok' });
    const pc = await call('pilot: claim, pilot_n 200', 'photo_ai_claim', { n: 200, pilot: true });
    const pItems = pc.items || [];
    out.pilot = { items: pItems.length, pp_cdn: cdnIn(pItems) };
    if (!out.pilot.pp_cdn) out.fails.push('the pilot claim holds no Perch row with only a CDN link');
    const back = pItems.slice(-2);
    await call('pilot: unclaim 2', 'photo_ai_unclaim', { items: back.map(x => ({ source: x.source, id: x.id, outcome: 'release' })) });
    const pb = await openSend('pilot', 'pilot', pItems.slice(0, -2), 'pilot');
    await passEnd('pilot', tok);
    tok = await passStart('pilot collect');
    await collect(pb, 'pilot collect');
    await call('pilot collect: state_set to run', 'photo_ai_state_set', { expect_mode: 'pilot', mode: 'run', updated_by: 'describer' });
    await passEnd('pilot collect', tok);

    // the run: batch_n 150; the first claim, a claim after it, one marked photo waiting (v_one)
    tok = await passStart('run 1');
    const r1c = await call('run 1: claim, batch_n 150 (the first run claim)', 'photo_ai_claim', { n: 150, pilot: false, min_n: 25, max_wait_minutes: 120 });
    out.run1 = { items: (r1c.items || []).length, pp_cdn: cdnIn(r1c.items) };
    if (!out.run1.pp_cdn) out.fails.push('the first run claim holds no Perch row with only a CDN link');
    const r1 = await openSend('run', 'run', r1c.items || [], 'run 1');
    await passEnd('run 1', tok);
    // a photo put back marked after a batch of invalid requests: the claim's v_one finds it from the queue
    await own.query(`insert into public.photo_ai_queue (source, photo_id, status, attempts, soft_rule, updated_at)
                     select 'cc', id, 'waiting', 1, 'request error', now() from public.companycam_photos
                      where ai_model is null order by captured_at asc nulls first limit 1
                     on conflict (source, photo_id) do update set status = 'waiting', attempts = 1, soft_rule = 'request error'`);
    tok = await passStart('run 2');
    const r2c = await call('run 2: claim after the first batch, batch_n 150 (one marked)', 'photo_ai_claim', { n: 150, pilot: false, min_n: 25, max_wait_minutes: 120 });
    const r2 = await openSend('run', 'run', r2c.items || [], 'run 2');
    await collect(r1, 'run 2');
    await passEnd('run 2', tok);

    // a batch whose results do not come down: counted three times, set aside, taken again later, then read whole
    tok = await passStart('run 3');
    await call('run 3: batch_take', 'photo_ai_batch_take', { ledger_id: r2.ledger_id, lease_minutes: 10 });
    for (let k = 1; k <= 3; k++) await call('run 3: batch_dl_failed ' + k, 'photo_ai_batch_dl_failed', { ledger_id: r2.ledger_id, sig: null, settle_reads: 6 });
    await call('run 3: batch_abandon (set aside)', 'photo_ai_batch_abandon', { ledger_id: r2.ledger_id, lease_minutes: 60, why: 'its results failed to download 3 times' });
    await call('run 3: open_ledger', 'photo_ai_open_ledger', [r2.ledger_id], { sql: 'select public.photo_ai_open_ledger($1::bigint) r' });
    const r3c = await call('run 3: claim, batch_n 150 (after a collect)', 'photo_ai_claim', { n: 150, pilot: false, min_n: 25, max_wait_minutes: 120 });
    // its POST got no clear answer: pending, then looked for, then given up as lost (watched)
    const r3 = await openSend('run', 'run', r3c.items || [], 'run 3', { send: false });
    await passEnd('run 3', tok);
    await own.query(`update public.photo_ai_batches set lease_until = now() - interval '1 minute' where id = $1`, [r2.ledger_id]);
    tok = await passStart('run 4');
    await call('run 4: batch_take (set aside, read again)', 'photo_ai_batch_take', { ledger_id: r2.ledger_id, abandoned: true, lease_minutes: 10 });
    await call('run 4: batch_dl_failed (set aside)', 'photo_ai_batch_dl_failed', { ledger_id: r2.ledger_id, aside: true });
    await call('run 4: batch_abandon again', 'photo_ai_batch_abandon', { ledger_id: r2.ledger_id, lease_minutes: 60 });
    await call('run 4: batch_waiting', 'photo_ai_batch_waiting', { ledger_id: r3.ledger_id, batch_ids: ['msgbatch_0gatex'] });
    await call('run 4: batch_abort (lost)', 'photo_ai_batch_abort', { ledger_id: r3.ledger_id, note: 'lost: no batch at Anthropic carries this ledger id (list read)' });
    await passEnd('run 4', tok);
    await own.query(`update public.photo_ai_batches set lease_until = now() - interval '1 minute' where id = $1`, [r2.ledger_id]);
    tok = await passStart('run 5');
    await call('run 5: batch_take (set aside, read again)', 'photo_ai_batch_take', { ledger_id: r2.ledger_id, abandoned: true, lease_minutes: 10 });
    const col2 = await call('run 5: batch_collect (set aside, read whole, 150)', 'photo_ai_batch_collect', { ledger_id: r2.ledger_id, model: MODEL,
      cost_usd: 0.01, usage: { input_tokens: 1000, output_tokens: 100 }, counts: { n: r2.items.length }, samples: [], outcomes: outcomes(r2.items) });
    if (!col2 || !col2.ok) out.fails.push('the set-aside batch was not collected: ' + JSON.stringify(col2).slice(0, 120));
    await call('run 5: batch_deleted', 'photo_ai_batch_deleted', { ledger_id: r2.ledger_id });
    // a batch closed as gone (a 404 to the key that sent it); a 429 holds new batches
    const r5c = await call('run 5: claim, batch_n 150', 'photo_ai_claim', { n: 150, pilot: false, min_n: 25, max_wait_minutes: 120 });
    const r5 = await openSend('run', 'run', r5c.items || [], 'run 5');
    await call('run 5: batch_gone', 'photo_ai_batch_gone', { ledger_id: r5.ledger_id, mark: 'gone', why: 'not found (HTTP 404) by the key that sent it' });
    await call('run 5: too_many', 'photo_ai_too_many', { hold_minutes: 60 });
    await call('run 5: state_set clear_hold (resume)', 'photo_ai_state_set', { expect_mode: 'run', clear_hold: true, updated_by: 'admin' });
    await call('run 5: state fresh (the admin page)', 'photo_ai_state', { fresh: true });
    await passEnd('run 5', tok);

    // after the backlog: every photo described (as the job's one write path stores it; autovacuum's ANALYZE stood in
    // by one), then the mirror brings 30 new ones: a pass's look and its claim (min_n 25) read no table in full
    let t0 = now();
    await own.query(`update public.photo_ai_batches set status = 'failed', note = coalesce(note, 'gate') where status in ('pending', 'submitted', 'collecting')`);
    await own.query(`update public.companycam_photos set ai_choices = $1::jsonb, ai_model = $2, ai_description = $3, ai_captioned_at = now()
                      where ai_model is null`, [JSON.stringify(GOOD), MODEL, text]);
    await own.query(`update public.project_photos set ai_choices = $1::jsonb, ai_model = $2, ai_description = $3, ai_described_at = now()
                      where ai_model is null`, [JSON.stringify(GOOD), MODEL, text]);
    await su('gate', 'vacuum analyze public.companycam_photos'); await su('gate', 'vacuum analyze public.project_photos');
    await own.query(`insert into public.companycam_photos (id, captured_at, project_id, preview_url, synced_at)
                     select (800000000 + g)::text, now() - make_interval(mins => g), 'pnew', 'https://static.companycam.com/new/' || g || '.jpg', now()
                       from generate_series(1, 30) g`);
    out.described_ms = Math.round(now() - t0);
    tok = await passStart('after the backlog');
    await call('after the backlog: state fresh (the admin page)', 'photo_ai_state', { fresh: true });
    const late = await call('after the backlog: claim, batch_n 150, min_n 25', 'photo_ai_claim', { n: 150, pilot: false, min_n: 25, max_wait_minutes: 120 });
    out.after = { items: (late.items || []).length, held: !!late.held };
    if (out.after.items !== 30) out.fails.push('after the backlog the claim took ' + out.after.items + ' of the 30 new photos');
    await passEnd('after the backlog', tok);
    await svc.end();
    await own.end();

    // every RPC the setup grants to service_role is called
    const g = /do \$grants\$[\s\S]*?foreach f in array array\[([\s\S]*?)\]\s*loop/.exec(setup);
    const granted = [...g[1].matchAll(/'([a-z_]+)\(/g)].map(m => m[1])
      .filter(f => !['project_photos_ai_guard', 'photo_ai_soft_fail', 'photo_ai_ppcc_fill'].includes(f));
    out.granted = granted.length;
    for (const f of granted) if (!called.has(f)) out.fails.push(f + ' is granted to service_role but the gate never calls it');
    // a run claim, and a state look between the hourly counts, never read companycam_photos in full
    for (const c of out.calls) {
      if (/claim.*batch_n/.test(c.label) && c.cc_seq > FULL_READ) out.fails.push(c.label + ': read ' + c.cc_seq + ' CompanyCam rows in full scans');
      // round 17: a collect finds each Perch row by its primary key (uuid to uuid): it never reads project_photos in
      // full (before, id::text = o.id read the whole table once per Perch photo: 150 x 487 rows for one run batch)
      if (c.fn === 'photo_ai_batch_collect' && c.pp_seq >= out.sizes.pp) out.fails.push(c.label + ': read ' + c.pp_seq + ' Perch rows in full scans');
    }
    out.collect_pp_seq = out.calls.filter(c => c.fn === 'photo_ai_batch_collect').map(c => c.label + ': ' + c.pp_seq);
    for (const c of out.calls) {
      // (not the admin page's fresh count: it reads every described row by design, as the hourly count does)
      if (/^after the backlog/.test(c.label) && !/fresh/.test(c.label) && c.cc_seq > FULL_READ) {
        out.fails.push(c.label + ': read ' + c.cc_seq + ' CompanyCam rows in full scans');
      }
    }
    if (!cached || cached.ok === false) out.fails.push('photo_ai_state refused');
  } finally {
    if (started) { try { execFileSync(B.pg_ctl, ['-D', DATA, 'stop', '-m', 'fast', '-w'], { stdio: 'ignore' }); } catch (e) { out.fails.push('could not stop the server: ' + e.message); } }
    if (!process.env.KEEP) fs.rmSync(DATA, { recursive: true, force: true });
  }
  return out;
}

const out = await main();
const slow = [...out.calls].sort((a, b) => b.ms - a.ms).slice(0, 12);
console.log(JSON.stringify({ server: out.server, sizes: out.sizes, live_factor: out.live_factor, setup_ms: out.setup_ms, ppcc: out.ppcc,
  peek: out.peek, pilot: out.pilot, run1: out.run1, after_backlog: out.after, collect_pp_seq: out.collect_pp_seq, described_ms: out.described_ms, rpcs_granted: out.granted, calls: out.calls.length, slowest: slow }, null, 1));
for (const c of out.calls) console.log([String(c.ms).padStart(5), String(c.live_est_ms).padStart(6), String(c.cc_seq).padStart(6), String(c.cc_idx).padStart(6), String(c.pp_seq).padStart(6), c.label].join(' '));
if (out.fails.length) {
  console.log('GATE FAILED:\n  ' + out.fails.join('\n  '));
  process.exit(1);
}
console.log('pg17 gate passed: ' + out.calls.length + ' calls, every one under ' + LIMIT_MS + ' ms here (live factor x' + out.live_factor.factor + ')');
