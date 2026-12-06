// lockwin.mjs - measures how long photo_describe_setup.sql holds its locks on a live-sized stand-in (PGlite, fake data).
// Live shape (read-only counts, 6 Dec 2026): companycam_photos 66,576 rows (avg 546 B), project_photos 487 rows (avg
// 5.4 KB, one inline image of about 1.96 MB, 12 CompanyCam links), studio_photos 60,503 rows. Nothing here is live data.
//   node --import ./tests/lib/register.mjs tests/lockwin.mjs . [label]      (from the package folder; not part of npm test)
// Four runs of the real file, one after another on the same stand-in, each committed (main part and section 11):
//   A. the first apply (nothing described yet);
//   then every row of both tables is described by the job (stored as the job's one write path would), and
//   B. a re-run with the same file (the lists unchanged: both CHECKs kept, no stored row read);
//   C. a re-run after a list change that leaves every stored sentence as it is (one code's words changed, a code no
//      stored row uses): both CHECKs re-made, every stored row read before the lock, none rebuilt;
//   D. a re-run after a word change that every stored sentence uses: every stored row read AND rebuilt before the lock.
// For each: the time before the lock (no lock that blocks the app), the EXCLUSIVE lock (from the LOCK statement to the
// first COMMIT: every read and write of a photo waits), and section 11 (VALIDATE: reads and writes go on). PGlite
// times, and scaled to live by the whole-table hash the round-5 reviewer timed on live (5,945 ms).
// Round 9: first apply under 3 s (2.3 and 2.8 s; about 12 s before); round 10: 2.9 and 2.8 s. Round 11 (6 Dec 2026,
// 182 codes, live/PGlite 13.9), the exclusive lock held: A 2.0 s, B 0.7 s, C 1.0 s, D 2.5 s; before the lock C 5.6 min,
// D 11.3 min; section 11 C 7.0 min, D 6.7 min (RUNBOOK step 5). Before round 11 a re-run on a described database
// held the lock for about 52 s on PGlite, some 6 minutes live. Round 12 (live/PGlite 14.0; both tables read in full
// before the lock, 2b-catch-up, every lock taken at once with NOWAIT): held A 1.6 s, B 0.8 s, C 1.1 s, D 2.5 s; before
// the lock A 1.2 s, B 1.6 s, C 5.4 min, D 13.4 min; section 11 C and D 7.4 min. PGlite's tables are always in memory:
// these are warm times (a cold first read cost 4.8 s on live, now before the lock).
// Round 14: PGlite cannot show what made round 12's A about 3 s on live, not 1.6 s: companycam_photos is larger than a
// quarter of live's shared_buffers, so each full read under the lock came from outside shared buffers. Round 14 was
// measured on a real PostgreSQL 17 with shared_buffers = 64MB instead (r14/m14.mjs and r14/m14cd.mjs in the build's
// private copy; RUNBOOK step 5 has the figures). This file still runs, for a rough look on PGlite.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const PKG = path.resolve(process.argv[2]);
const LABEL = process.argv[3] || 'run';
const D = await import(pathToFileURL(path.join(PKG, 'tests/lib/db.mjs')).href);
const { WT } = await import(pathToFileURL(path.join(PKG, 'tests/lib/paths.mjs')).href);
const C = await import(WT + '/api/_describe_choices.js');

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
const h0 = Date.now();
await db.query(`select sum(length(h)) from (select md5((to_jsonb(c) - 'ai_description' - 'ai_captioned_at')::text) h from public.companycam_photos c
                union all select md5((to_jsonb(p) - 'ai_description')::text) h from public.project_photos p) x`);
const hashMs = Date.now() - h0;
const factor = 5945 / hashMs;

// a run of the real file with a clock line at each boundary (a NOTICE carries clock_timestamp()); committed
const mark = l => `do $mk$ begin raise notice 'MARK ${l} %', to_char(clock_timestamp(), 'HH24:MI:SS.MS'); end $mk$;\n`;
function marked(sql) {
  const cuts = [
    ['begin;\n', 'start'],
    ['-- 2b-pre. before the lock', 'before the lock: 2b-pre'],
    ['-- 2b-catch-up', 'before the lock: 2b-catch-up'],
    ['-- 0. the lock:', 'EXCLUSIVE LOCK'],
    ['-- 2b. the CHECKs, under the lock', 'under the lock: 2b'],
    ['-- 3. keep the July', 'under the lock: 3-8'],
    ['-- 9. self-test', 'under the lock: self-test'],
    ['-- 10. checks', 'under the lock: checks'],
    ['\ncommit;\n', 'COMMIT (lock let go)'],
    ['-- 11. validate', 'section 11 VALIDATE'],
  ];
  let text = sql;
  for (const [needle, label] of cuts) {
    const i = text.indexOf(needle);
    if (i < 0) throw new Error('no marker for ' + label);
    const at = needle === 'begin;\n' ? i + needle.length : needle === '\ncommit;\n' ? i + 1 : i;
    text = text.slice(0, at) + mark(label) + text.slice(at);
  }
  const last = text.lastIndexOf('\ncommit;\n');
  return text.slice(0, last + 1) + mark('end') + text.slice(last + 1);
}
async function run(name, sql) {
  const notes = [];
  const s0 = Date.now();
  await db.exec(marked(sql), { onNotice: n => notes.push(n.message) });
  const totalMs = Date.now() - s0;
  const marks = notes.filter(n => n.startsWith('MARK ')).map(n => {
    const m = /^MARK (.+) (\d\d):(\d\d):(\d\d)\.(\d\d\d)$/.exec(n);
    return { label: m[1], ms: ((+m[2] * 60 + +m[3]) * 60 + +m[4]) * 1000 + +m[5] };
  });
  const at = l => marks.find(m => m.label === l).ms;
  const sections = [];
  for (let i = 0; i + 1 < marks.length; i++) sections.push({ section: marks[i].label, ms: marks[i + 1].ms - marks[i].ms });
  const before = at('EXCLUSIVE LOCK') - at('start'), locked = at('COMMIT (lock let go)') - at('EXCLUSIVE LOCK');
  const validate = at('end') - at('section 11 VALIDATE');
  const live = ms => Math.round(ms * factor);
  return { run: name, total_ms_pglite: totalMs, sections,
           before_lock_ms: { pglite: before, live_estimate: live(before) },
           EXCLUSIVE_LOCK_ms: { pglite: locked, live_estimate: live(locked) },
           validate_after_commit_ms: { pglite: validate, live_estimate: live(validate) },
           notices: notes.filter(n => !n.startsWith('MARK ') && !/^self-test|checks passed|CHECKs validated/.test(n)).map(n => n.slice(0, 140)) };
}

const sql = D.sqlFile('photo_describe_setup.sql');
const results = [];
results.push(await run('A first apply (nothing described)', sql));

// every row of both tables described with the self-test's valid choices, as the job's write path would store them
const good = /v_good jsonb := '([^']+)'::jsonb/.exec(sql)[1];
const model = (await db.query(`select (public.photo_ai_models())[1] as m`)).rows[0].m;
const u0 = Date.now();
await db.query(`update public.companycam_photos set ai_choices = $1::jsonb, ai_model = $2,
                  ai_description = public.photo_ai_sentence($1::jsonb), ai_captioned_at = now()`, [good, model]);
await db.query(`update public.project_photos set ai_choices = $1::jsonb, ai_model = $2,
                  ai_description = public.photo_ai_sentence($1::jsonb), ai_described_at = now()`, [good, model]);
const describeMs = Date.now() - u0;
// the ledger the job keeps (one collected, deleted run batch stands for all of them)
await db.query(`insert into public.photo_ai_batches (batch_id, kind, status, n, model, reserved_usd, cost_usd, collected_at, deleted_at)
                values ('msgbatch_lockwin', 'run', 'collected', 0, $1, 0, 0, now(), now())`, [model]);
await db.exec('vacuum analyze public.companycam_photos');
await db.exec('vacuum analyze public.project_photos');
const described = (await db.query(`select (select count(*) from public.companycam_photos where ai_model is not null)::int cc,
                                          (select count(*) from public.project_photos where ai_model is not null)::int pp`)).rows[0];

results.push(await run('B re-run, lists unchanged (every row described)', sql));

// C: words changed for a code no stored row uses (view on_roof): the fingerprint changes, no stored sentence does
const goodObj = JSON.parse(good);
const onRoof = C.PHRASES.view[C.CODES.view.indexOf('on_roof')];
if (goodObj.view === 'on_roof') throw new Error('the stored rows use on_roof');
// (as tests/round8.test.mjs H7 does: the words changed everywhere in the file, the lists and the written-out sentences)
const sqlC = sql.split(onRoof).join(onRoof + ' here');
if (sqlC === sql) throw new Error('C changed nothing');
results.push(await run('C re-run after a list change no stored sentence uses (CHECKs re-made, nothing rebuilt)', sqlC));

// D: words changed for the view every stored row uses: every stored sentence rebuilt
const used = C.PHRASES.view[C.CODES.view.indexOf(goodObj.view)];
const sqlD = sqlC.split(used).join(used + ' shot');
if (sqlD === sqlC) throw new Error('D changed nothing');
results.push(await run('D re-run after a word change every stored sentence uses (every row rebuilt)', sqlD));
const after = (await db.query(`select count(*)::int n from public.companycam_photos where ai_description like $1`, [used + ' shot%'])).rows[0].n;

console.log(JSON.stringify({ label: LABEL, model: sizes, seed_ms: seedMs, pglite_whole_table_hash_ms: hashMs,
  live_whole_table_hash_ms_reviewer: 5945, live_over_pglite: Number(factor.toFixed(2)),
  described_rows: described, describe_all_ms_pglite: describeMs, rows_rebuilt_in_D: after, results }, null, 1));
