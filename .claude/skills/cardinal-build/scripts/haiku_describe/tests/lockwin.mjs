// lockwin.mjs - measures how long photo_describe_setup.sql holds its locks on a live-sized stand-in (PGlite, fake data).
// Live shape (read-only counts, 6 Dec 2026): companycam_photos 66,576 rows (avg 546 B), project_photos 487 rows (avg
// 5.4 KB, one inline image of about 1.96 MB, 12 CompanyCam links), studio_photos 60,503 rows. Nothing here is live data.
//   node --import ./tests/lib/register.mjs tests/lockwin.mjs . [label]      (from the package folder; not part of npm test)
// Prints the time of each section of the setup and the exclusive-lock time, on PGlite and scaled to live by the
// whole-table hash the round-5 reviewer timed on live (5,945 ms). Round 9: under 3 s (2.3 and 2.8 s; about 12 s before); round 10: 2.9 and 2.8 s.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const PKG = path.resolve(process.argv[2]);
const LABEL = process.argv[3] || 'run';
const D = await import(pathToFileURL(path.join(PKG, 'tests/lib/db.mjs')).href);

const db = await D.makeDb();
const t0 = Date.now();
await db.exec(`
create unique index objects_bucket_name on storage.objects (bucket_id, name);
insert into public.companycam_photos (id, description, captured_at, cc_created_at, project_id, creator_name, annotated, thumb_url,
  preview_url, synced_at, project_name, project_address, ai_description, ai_captioned_at)
select (700000000 + g)::text, case when g % 5 = 0 then repeat('fake note ', 6) end, now() - make_interval(hours => g),
       now() - make_interval(hours => g), 'p' || (g % 4000), 'Crew Member', false,
       'https://static.companycam.com/lambda/projects/p' || (g % 4000) || '/' || (700000000 + g) || '.jpg?d=200x200&x=' || md5(g::text) || md5((g + 1)::text),
       'https://static.companycam.com/lambda/projects/p' || (g % 4000) || '/' || (700000000 + g) || '.jpg?d=400x400&x=' || md5(g::text) || md5((g + 2)::text),
       now() - interval '3 days', 'Test Job ' || (g % 4000), (g % 900) || ' Test Street',
       case when g <= 107 then 'Gemini caption of a roof with shingles' end, case when g <= 107 then timestamptz '2026-07-20' end
  from generate_series(1, 66576) g;
insert into public.studio_photos (id, source, storage_path, width, height)
select (700000000 + g)::text, 'companycam', 'studio/' || (700000000 + g) || '.jpg', case when g % 5 < 2 then 1600 else 480 end, 1200
  from generate_series(1, 60503) g;
insert into storage.objects (bucket_id, name) select 'photos', storage_path from public.studio_photos;
insert into public.project_photos (project_id, data, created_at, storage_path, section)
select ('10000000-0000-4000-8000-' || lpad((g % 40)::text, 12, '0'))::uuid, repeat('d', 1300), now() - make_interval(hours => g),
       'projects/' || ('10000000-0000-4000-8000-' || lpad((g % 40)::text, 12, '0')) || '/p' || g || '.jpg', 'general'
  from generate_series(1, 474) g;
insert into public.project_photos (project_id, data, created_at, storage_path, section)
select '10000000-0000-4000-8000-000000000001'::uuid, 'https://static.companycam.com/lambda/projects/p' || g || '/' || (700000000 + g) || '.jpg?d=400x400',
       now(), null, 'general' from generate_series(1, 12) g;
insert into public.project_photos (project_id, data, created_at, storage_path, section)
values ('10000000-0000-4000-8000-000000000002', 'data:image/jpeg;base64,' || repeat('QUFB', 490000), now(), null, 'general');
analyze;
`);
const seedMs = Date.now() - t0;
const sizes = (await db.query(`select (select count(*) from public.companycam_photos)::int cc, (select avg(pg_column_size(c.*))::int from public.companycam_photos c) cc_b,
  (select count(*) from public.project_photos)::int pp, (select avg(pg_column_size(p.*))::int from public.project_photos p) pp_b`)).rows[0];

// the same whole-table hash the reviewer timed on live (5,945 ms execution): the calibration point
let h0 = Date.now();
await db.query(`select sum(length(h)) from (select md5((to_jsonb(c) - 'ai_description' - 'ai_captioned_at')::text) h from public.companycam_photos c
                union all select md5((to_jsonb(p) - 'ai_description')::text) h from public.project_photos p) x`);
const hashMs = Date.now() - h0;

// the setup, with a clock line at each section boundary (a NOTICE carries clock_timestamp())
const sql = D.sqlFile('photo_describe_setup.sql');
const mark = l => `do $mk$ begin raise notice 'MARK ${l} %', to_char(clock_timestamp(), 'HH24:MI:SS.MS'); end $mk$;\n`;
const cuts = [
  ['begin;\n', 'start'],
  ['-- 0. the lock first', 'lock (exclusive lock from here)'],
  ['-- 1. description columns', 'alter + snapshots of described rows'],
  ['-- 2b. the CHECKs', 'rules + validate'],
  ['-- 3. keep the July', 'backup, vocab, guard, tables, view, functions'],
  ['-- 9. self-test', 'self-test'],
  ['-- 10. checks', 'checks'],
  ['\ncommit;', 'commit']
];
let text = sql;
for (const [needle, label] of cuts) {
  const i = text.indexOf(needle);
  if (i < 0) { console.error('no marker for ' + label); continue; }
  const at = needle === 'begin;\n' ? i + needle.length : i;
  text = text.slice(0, at) + mark(label) + text.slice(at);
}
text = text.replace(/\ncommit;\s*$/, '\n' + mark('end') + 'rollback;\n');
const notes = [];
const s0 = Date.now();
await db.exec(text, { onNotice: n => notes.push(n.message) });
const totalMs = Date.now() - s0;
const marks = notes.filter(n => n.startsWith('MARK ')).map(n => {
  const m = /^MARK (.+) (\d\d):(\d\d):(\d\d)\.(\d\d\d)$/.exec(n);
  return { label: m[1], ms: ((+m[2] * 60 + +m[3]) * 60 + +m[4]) * 1000 + +m[5] };
});
const sections = [];
for (let i = 0; i + 1 < marks.length; i++) sections.push({ section: marks[i].label, ms: marks[i + 1].ms - marks[i].ms });
const lockStart = marks.find(m => m.label.startsWith('lock'));
const lockEnd = marks.find(m => m.label === 'end');
const exclusiveMs = lockEnd.ms - lockStart.ms;
const writeBlockMs = lockEnd.ms - lockStart.ms;
const factor = 5945 / hashMs;
console.log(JSON.stringify({ label: LABEL, model: sizes, seed_ms: seedMs, pglite_whole_table_hash_ms: hashMs,
  live_whole_table_hash_ms_reviewer: 5945, live_over_pglite: Number(factor.toFixed(2)), setup_total_ms: totalMs, sections,
  exclusive_lock_ms_pglite: exclusiveMs, writes_wait_ms_pglite: writeBlockMs,
  exclusive_lock_ms_live_estimate: Math.round(exclusiveMs * factor), writes_wait_ms_live_estimate: Math.round(writeBlockMs * factor),
  notices: notes.filter(n => !n.startsWith('MARK ')).map(n => n.slice(0, 120)) }, null, 1));
