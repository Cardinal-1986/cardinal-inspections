// db.mjs - a throwaway Postgres (PGlite, in memory) shaped like the live tables, with Supabase's roles and
// default grants, so the real setup SQL can be applied and driven exactly as on the server.
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { SQL_DIR, FIXTURES } from './paths.mjs';

export const SUPABASE_URL = 'https://yipslubcptjoarblzbpl.supabase.co';

// Supabase gives anon / authenticated / service_role ALL on new tables and functions in public by default.
// The setup must take those away itself, so the stand-in does the same.
const BOOT = `
create role anon nologin; create role authenticated nologin; create role service_role nologin;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
create function public.is_staff() returns boolean language sql stable as $$ select true $$;
create table public.project_photos (
  id uuid primary key default gen_random_uuid(), project_id uuid not null, data text not null,
  created_by uuid, created_at timestamptz not null default now(), storage_path text, section text not null default 'general',
  caption text, taken_at timestamptz, received_at timestamptz, lat double precision, lng double precision,
  place_accuracy_m double precision, heading_deg double precision, taken_by text, source text, shot_key text,
  stage_mark text, original_path text, original_sha256 text);
create table public.companycam_photos (
  id text primary key, description text, captured_at timestamptz, cc_created_at timestamptz, project_id text,
  creator_name text, annotated boolean not null default false, thumb_url text, preview_url text,
  synced_at timestamptz not null default now(), project_name text, project_address text,
  ai_description text, ai_captioned_at timestamptz);
create table public.projects (
  id uuid primary key default gen_random_uuid(), name text, address text, street text, city text, state text,
  zip text, sales_rep text, created_at timestamptz not null default now());
create table public.studio_photos (
  id text primary key, source text, storage_path text, width integer, height integer, captured_at timestamptz);
create schema storage;
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
`;

export function sqlFile(name) { return fs.readFileSync(path.join(SQL_DIR, name), 'utf8'); }

export async function makeDb() {
  const db = new PGlite();
  await db.exec(BOOT);
  return db;
}

export async function execNotices(db, sql) {
  const notices = [];
  await db.exec(sql, { onNotice: n => notices.push(n.message) });
  return notices;
}

const uuid = i => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
export const PP_PROJECT = i => '10000000-0000-4000-8000-' + String(i).padStart(12, '0');

// cc: CompanyCam rows (ids are digits, like the live ones); pp: Perch rows. gemini: the first k CompanyCam rows
// carry a July-style caption. inline / cdnPP: Perch rows whose bytes are a data URL / a CompanyCam link.
export async function seed(db, { cc = 30, pp = 6, gemini = 3, inline = 1, cdnPP = 1 } = {}) {
  const ids = { cc: [], pp: [] };
  for (let i = 1; i <= cc; i++) {
    const id = String(700000000 + i);
    ids.cc.push(id);
    await db.query(`insert into public.companycam_photos (id, description, captured_at, project_id, creator_name, preview_url,
        thumb_url, synced_at, project_name, project_address, ai_description, ai_captioned_at)
      values ($1, null, now() - make_interval(days => $2), $3, 'Crew Member', $4, $5, now() - interval '3 days',
              'Test Job ' || $3, '1 Test Street', $6, $7)`,
      [id, i, 'p' + (i % 7), 'https://static.companycam.com/lambda/projects/p' + (i % 7) + '/' + id + '.jpg?d=400x400',
       'https://static.companycam.com/lambda/projects/p' + (i % 7) + '/' + id + '.jpg?d=200x200',
       i <= gemini ? 'Gemini caption number ' + 'x'.repeat(i) + ' of a roof' : null, i <= gemini ? '2026-07-20T00:00:00Z' : null]);
  }
  // the Perch jobs (made-up names and streets: the job-detail rule reads them)
  for (let k = 0; k < 3; k++) {
    await db.query(`insert into public.projects (id, name, address, street, city, state, sales_rep)
      values ($1, $2, $3, null, 'Testville', 'OH', 'Rep Person') on conflict (id) do nothing`,
      [PP_PROJECT(k), 'Quimby Household ' + 'abc'[k], (k + 1) + ' Wexford Ln']);
  }
  for (let i = 1; i <= pp; i++) {
    const id = uuid(i);
    ids.pp.push(id);
    let data = 'storage', storage = 'projects/' + PP_PROJECT(i % 3) + '/photo' + i + '.jpg';
    if (i === pp && inline) {
      data = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(FIXTURES, 'prog.jpg')).toString('base64'); storage = null;
    }
    else if (i === pp - 1 && cdnPP) { data = 'https://static.companycam.com/lambda/projects/pz/' + i + '.jpg?d=400x400'; storage = null; }
    await db.query(`insert into public.project_photos (id, project_id, data, created_at, storage_path, section, lat, lng)
      values ($1, $2, $3, now() - make_interval(hours => $4), $5, 'general', 39.7, -84.1)`,
      [id, PP_PROJECT(i % 3), data, 30 + i, storage]);
  }
  return ids;
}

// own copies of CompanyCam photos: cc/<id>.jpg objects in the photos bucket, and Studio copies (studio/<id>.jpg) with
// their size. Fake rows only.
export async function addCcCopy(db, id) {
  await db.query(`insert into storage.objects (bucket_id, name) values ('photos', $1)`, ['cc/' + id + '.jpg']);
}
export async function addStudioCopy(db, id, side, { object = true } = {}) {
  await db.query(`insert into public.studio_photos (id, source, storage_path, width, height) values ($1, 'companycam', $2, $3, $4)
                  on conflict (id) do update set width = excluded.width, height = excluded.height`,
                 [id, 'studio/' + id + '.jpg', side, Math.round(side * 0.75)]);
  if (object) await db.query(`insert into storage.objects (bucket_id, name) values ('photos', $1)`, ['studio/' + id + '.jpg']);
}

// md5 of every column except the description columns, per row: proves a write touched nothing else
export async function fingerprints(db) {
  const pp = await db.query(`select id::text, md5((to_jsonb(p) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_described_at')::text) h from public.project_photos p order by 1`);
  const cc = await db.query(`select id, md5((to_jsonb(c) - 'ai_description' - 'ai_choices' - 'ai_model' - 'ai_captioned_at')::text) h from public.companycam_photos c order by 1`);
  return JSON.stringify([pp.rows, cc.rows]);
}

export async function one(db, sql, params) {
  const r = await db.query(sql, params || []);
  return r.rows[0];
}

export async function rpcAs(db, role, name, p) {
  return db.transaction(async tx => {
    await tx.exec('set local role ' + role);
    const r = await tx.query('select public.' + name + '($1::jsonb) as r', [JSON.stringify(p || {})]);
    return r.rows[0].r;
  });
}
