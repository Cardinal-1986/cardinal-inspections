// lockwin_undo.mjs - round 13: measures how long photo_describe_undo_remove.sql (and its dry run) holds its locks on the
// same live-sized stand-in as tests/lockwin.mjs (PGlite, fake data: its seed is read from that file).
//   node --import ./tests/lib/register.mjs tests/lockwin_undo.mjs . [label]      (from the package folder; not part of npm test)
// The setup is applied (committed), every row of both tables is described as the job's write path would store them,
// the job is paused and photo_describe_undo_descriptions.sql takes the descriptions back (committed). Then, on that
// database: undo_remove's dry run (ROLLBACK), then the real file (COMMIT). For each: the time before the lock (the
// checks: plain reads, nothing blocks the app), taking the lock (section 2: every lock at once, NOWAIT), and the hold
// (section 3 to COMMIT or ROLLBACK: every read and write of a photo waits). PGlite times, and scaled to live by the
// whole-table hash the round-5 reviewer timed on live (5,945 ms).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const PKG = path.resolve(process.argv[2]);
const LABEL = process.argv[3] || 'run';
const D = await import(pathToFileURL(path.join(PKG, 'tests/lib/db.mjs')).href);
const lockwin = fs.readFileSync(path.join(PKG, 'tests/lockwin.mjs'), 'utf8');
const SEED = /await db\.exec\(`\n(create unique index objects_bucket_name[\s\S]*?analyze;\n)`\);/.exec(lockwin)[1];

const db = await D.makeDb();
await db.exec(SEED);
const h0 = Date.now();
await db.query(`select sum(length(h)) from (select md5((to_jsonb(c) - 'ai_description' - 'ai_captioned_at')::text) h from public.companycam_photos c
                union all select md5((to_jsonb(p) - 'ai_description')::text) h from public.project_photos p) x`);
const hashMs = Date.now() - h0;
const factor = 5945 / hashMs;

const setup = D.sqlFile('photo_describe_setup.sql');
await db.exec(setup);
const good = /v_good jsonb := '([^']+)'::jsonb/.exec(setup)[1];
const model = (await db.query(`select (public.photo_ai_models())[1] as m`)).rows[0].m;
await db.query(`update public.companycam_photos set ai_choices = $1::jsonb, ai_model = $2,
                  ai_description = public.photo_ai_sentence($1::jsonb), ai_captioned_at = now()`, [good, model]);
await db.query(`update public.project_photos set ai_choices = $1::jsonb, ai_model = $2,
                  ai_description = public.photo_ai_sentence($1::jsonb), ai_described_at = now()`, [good, model]);
await db.query(`insert into public.photo_ai_batches (batch_id, kind, status, n, model, reserved_usd, cost_usd, collected_at, deleted_at)
                values ('msgbatch_lockwin', 'run', 'collected', 0, $1, 0, 0, now(), now())`, [model]);
await db.query(`update public.photo_ai_state set mode = 'paused', reason = 'stand-in' where id = 1`);
await db.exec('vacuum analyze');
const u0 = Date.now();
await db.exec(D.sqlFile('photo_describe_undo_descriptions.sql'));
const undoDescriptionsMs = Date.now() - u0;
await db.exec('vacuum analyze');

const mark = l => `do $mk$ begin raise notice 'MARK ${l} %', to_char(clock_timestamp(), 'HH24:MI:SS.MS'); end $mk$;\n`;
function marked(sql) {
  const cuts = [['begin;\n', 'start'], ['-- 2. the lock', 'LOCK'], ['-- 3. under the lock', 'LOCKED']];
  let text = sql;
  for (const [needle, label] of cuts) {
    const i = text.indexOf(needle);
    if (i < 0) throw new Error('no marker for ' + label);
    const at = needle === 'begin;\n' ? i + needle.length : i;
    text = text.slice(0, at) + mark(label) + text.slice(at);
  }
  const last = Math.max(text.lastIndexOf('\ncommit;\n'), text.lastIndexOf('\nrollback;\n'));
  return text.slice(0, last + 1) + mark('end') + text.slice(last + 1);
}
async function run(name, file) {
  const notes = [];
  const s0 = Date.now();
  await db.exec(marked(D.sqlFile(file)), { onNotice: n => notes.push(n.message) });
  const totalMs = Date.now() - s0;
  const M = {};
  for (const n of notes) {
    const m = /^MARK (\S+) (\d\d):(\d\d):(\d\d)\.(\d\d\d)$/.exec(n);
    if (m) M[m[1]] = ((+m[2] * 60 + +m[3]) * 60 + +m[4]) * 1000 + +m[5];
  }
  const live = ms => Math.round(ms * factor);
  const span = (a, b) => ({ pglite: M[b] - M[a], live_estimate: live(M[b] - M[a]) });
  return { run: name, total_ms_pglite: totalMs, before_lock_ms: span('start', 'LOCK'), taking_the_lock_ms: span('LOCK', 'LOCKED'),
           EXCLUSIVE_LOCK_held_ms: span('LOCKED', 'end'), notices: notes.filter(n => !n.startsWith('MARK ')).map(n => n.slice(0, 140)) };
}
const results = [];
results.push(await run('undo_remove dry run (ROLLBACK)', 'photo_describe_undo_remove.dryrun.sql'));
results.push(await run('undo_remove (COMMIT)', 'photo_describe_undo_remove.sql'));
const gone = (await db.query(`select to_regclass('public.photo_ai_state') is null as removed,
  (select count(*) from public.companycam_photos where ai_description is not null)::int as captions_kept`)).rows[0];
console.log(JSON.stringify({ label: LABEL, pglite_whole_table_hash_ms: hashMs, live_over_pglite: Number(factor.toFixed(2)),
  undo_descriptions_ms_pglite: undoDescriptionsMs, after: gone, results }, null, 1));
