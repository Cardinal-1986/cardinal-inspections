// gen.mjs - builds every SQL file, prompt.txt and choices.json from the sources, so the choice lists and the
// sentence in the database can never drift from api/_describe_choices.js.
//   node sql/gen.mjs          (from the package folder; npm run gen)
// Writes (<pkg> = this test package, <repo> = the repo it belongs to, found by tests/lib/paths.mjs):
//   <pkg>/sql/photo_describe_setup.sql          (BEGIN ... COMMIT, then BEGIN VALIDATE ... COMMIT) - runs only on Theo's yes
//   <pkg>/sql/photo_describe_setup.dryrun.sql   (BEGIN ... ROLLBACK) - the dry run Theo sees first
//   <pkg>/sql/photo_describe_<op>.sql + .dryrun.sql for pause, resume, go_full, stop_after_checks, off,
//     abandon_unseen, retry_no_source, retry_image_unreadable, retry_soft_failures, undo_descriptions, undo_remove,
//     validate
//   <pkg>/sql/photo_describe_status.sql         (read only, ends ROLLBACK)
//   <repo>/photo_describe.sql                   (the repo copy of the setup, with the undo steps as comments)
//   <repo>/photo_describe.dryrun.sql            (the same text, byte for byte, except its final lines: where the real
//                                                file has COMMIT and then the VALIDATE transaction, the dry run has an
//                                                error and ROLLBACK: nothing in it can be kept)
//   <pkg>/prompt.txt, <pkg>/choices.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BUILD_DIR, WT_DIR } from '../tests/lib/paths.mjs';   // also lets api/_describe.js find @anthropic-ai/sdk

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = BUILD_DIR;
const WT = WT_DIR;
const SRC = path.join(HERE, 'src');

const ch = await import(pathToFileURL(path.join(WT, 'api', '_describe_choices.js')).href);
const promptMod = await import(pathToFileURL(path.join(WT, 'api', '_describe_prompt.js')).href);
const engine = await import(pathToFileURL(path.join(WT, 'api', '_describe.js')).href);

// ---- the lists, checked before anything is written -------------------------------------------------------------
const CODE_RE = /^[a-z][a-z_]{1,30}$/;
const PHRASE_RE = /^[A-Za-z][A-Za-z ,-]*$/;
const q = s => "'" + s + "'";
for (const f of ch.FIELDS) {
  const codes = ch.CODES[f], words = ch.PHRASES[f];
  if (!codes.length) throw new Error('empty list ' + f);
  if (new Set(codes).size !== codes.length) throw new Error('a code twice in ' + f);
  for (const c of codes) if (!CODE_RE.test(c)) throw new Error('bad code ' + f + '.' + c);
  for (const w of words) {
    if (w !== '' && !PHRASE_RE.test(w)) throw new Error('bad phrase in ' + f + ': ' + w);
    if (/insurance|retail/.test(w.toLowerCase().replace(/[^a-z]/g, ''))) throw new Error('banned word in ' + f + ': ' + w);
  }
}
for (const f of ch.MANY_FIELDS) if (!(Number.isInteger(ch.CAPS[f]) && ch.CAPS[f] >= 1)) throw new Error('no cap for ' + f);
for (const [f, c] of Object.entries(ch.NONE)) if (!ch.CODES[f].includes(c)) throw new Error('none code not in ' + f);
// the models the job prices: the only values ai_model may hold (the CHECKs, photo_ai_batch_open and _collect)
const MODELS = Object.keys(engine.PRICES);
if (!MODELS.length) throw new Error('no model in PRICES');
for (const m of MODELS) {
  if (!/^[a-z][a-z0-9.-]{2,40}$/.test(m)) throw new Error('bad model name ' + m);
  if (/insurance|retail/.test(m.replace(/[^a-z]/g, ''))) throw new Error('banned word in model ' + m);
}

const arr = list => 'array[' + list.map(q).join(', ') + ']::text[]';
const caseOf = (fields, val) => '  select case p_field\n' +
  fields.map(f => '    when ' + q(f) + ' then ' + val(f)).join('\n') + '\n  end';
function fn(name, ret, body, comment) {
  return '-- ' + comment + '\ncreate or replace function public.' + name + '(p_field text)\nreturns ' + ret +
    '\nlanguage sql\nimmutable\nparallel safe\nset search_path = public, pg_temp\nas $fn$\n' + body + '\n$fn$;\n';
}
const LISTS_SQL = [
  '-- the fields: \'one\' (one code each), \'many\' (a list of codes each), \'all\' (one then many, as stored)\n' +
  'create or replace function public.photo_ai_fields(p_kind text)\nreturns text[]\nlanguage sql\nimmutable\n' +
  'parallel safe\nset search_path = public, pg_temp\nas $fn$\n  select case p_kind\n' +
  '    when \'one\' then ' + arr(ch.ONE_FIELDS) + '\n    when \'many\' then ' + arr(ch.MANY_FIELDS) +
  '\n    when \'all\' then ' + arr(ch.FIELDS) + '\n  end\n$fn$;\n',
  fn('photo_ai_codes', 'text[]', caseOf(ch.FIELDS, f => arr(ch.CODES[f])), "a field's codes, in list order"),
  fn('photo_ai_phrases', 'text[]', caseOf(ch.FIELDS, f => arr(ch.PHRASES[f])),
     "a field's fixed words, one per code in the same order ('' = the code adds no words)"),
  fn('photo_ai_cap', 'integer', caseOf(ch.MANY_FIELDS, f => String(ch.CAPS[f])), 'the most codes a list field keeps'),
  fn('photo_ai_none', 'text', caseOf(Object.keys(ch.NONE), f => q(ch.NONE[f])),
     'a list field\'s "nothing here" code, which is only ever stored alone (null = the field has none)'),
  '-- the models the job prices (PRICES in api/_describe.js): the only values ai_model may hold on either photo table\n' +
  'create or replace function public.photo_ai_models()\nreturns text[]\nlanguage sql\nimmutable\nparallel safe\n' +
  'set search_path = public, pg_temp\nas $fn$\n  select ' + arr(MODELS) + '\n$fn$;\n'
].join('\n');

const vocabRows = [];
for (const f of ch.FIELDS) ch.CODES[f].forEach((c, i) => vocabRows.push([f, c, ch.PHRASES[f][i], i + 1]));
const VOCAB_SQL = 'create or replace view public.photo_ai_vocab as\nselect v.field, v.code, v.words, v.pos from (values\n' +
  vocabRows.map(([f, c, w, i]) => '  (' + q(f) + ', ' + q(c) + ', ' + q(w) + ', ' + i + ')').join(',\n') +
  '\n) as v(field, code, words, pos);';

// ---- sentence cases: what the route builds, written out for the database to match --------------------------------
// every code of every list at least once, the edges of the sentence (nothing to say, only a place, colours with no
// material, two materials, the none codes), and seeded random answers
function base() {
  return { subject: 'roof', view: 'close_up', stage: 'other', where: 'not_clear', people: 'none', weather: 'dry',
           parts: [], materials: [], colours: [], conditions: [], equipment: [] };
}
const sorted = (f, list) => list.slice().sort((a, b) => ch.CODES[f].indexOf(a) - ch.CODES[f].indexOf(b));
const cases = [];
for (const f of ch.ONE_FIELDS) for (const c of ch.CODES[f]) cases.push(Object.assign(base(), { [f]: c }));
for (const f of ch.MANY_FIELDS) for (const c of ch.CODES[f]) cases.push(Object.assign(base(), { [f]: [c] }));
cases.push(Object.assign(base(), { subject: 'other', view: 'other' }));
cases.push(Object.assign(base(), { where: 'ridge' }));
cases.push(Object.assign(base(), { where: 'valley', parts: ['valley', 'flashing'] }));
cases.push(Object.assign(base(), { where: 'chimney', conditions: ['none_seen'], parts: ['chimney'] }));
cases.push(Object.assign(base(), { colours: ['black', 'grey'] }));
cases.push(Object.assign(base(), { materials: ['asphalt_shingle', 'metal'], colours: ['brown'] }));
cases.push(Object.assign(base(), { materials: ['brick', 'vinyl'] }));
cases.push(Object.assign(base(), { equipment: ['ladder', 'dumpster', 'tarp'], people: 'crew_working', weather: 'snow' }));
let seed = 20261205;
const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
for (let k = 0; k < 80; k++) {
  const c = base();
  for (const f of ch.ONE_FIELDS) c[f] = ch.CODES[f][rnd(ch.CODES[f].length)];
  for (const f of ch.MANY_FIELDS) {
    const pick = new Set();
    const n = rnd(ch.CAPS[f] + 1);
    for (let i = 0; i < n; i++) pick.add(ch.CODES[f][rnd(ch.CODES[f].length)]);
    let list = sorted(f, [...pick]);
    if (ch.NONE[f] && list.length > 1) list = list.filter(x => x !== ch.NONE[f]);
    c[f] = list;
  }
  cases.push(c);
}
const ordered = c => Object.fromEntries(ch.FIELDS.map(f => [f, c[f]]));
for (const c of cases) {
  const n = ch.normalizeChoices(c);
  if (!n.ok || JSON.stringify(n.choices) !== JSON.stringify(ordered(c))) throw new Error('a case is not one stored answer: ' + JSON.stringify(c));
  if (!ch.sentenceOk(ch.buildSentence(n.choices))) throw new Error('a built sentence fails the final check: ' + ch.buildSentence(n.choices));
}
const sqlStr = s => { if (s.includes("'")) throw new Error('a quote in ' + s); return q(s); };
const SENTENCE_SQL = cases.map(c => '    (' + sqlStr(JSON.stringify(ordered(c))) + '::jsonb, ' + sqlStr(ch.buildSentence(ordered(c))) + ')').join(',\n');

// answers the database must refuse (the route's normalizeChoices would mend some of these; the database never does)
const good = ordered(Object.assign(base(), { parts: ['shingles', 'ridge'], conditions: ['missing_shingles', 'granule_loss'],
                                              materials: ['asphalt_shingle'], colours: ['brown'], where: 'ridge' }));
const mutate = fnc => { const c = JSON.parse(JSON.stringify(good)); fnc(c); return c; };
const bad = [
  mutate(c => { c.view = 'street_view'; }),                         // not in its list
  mutate(c => { c.view = 'Close_Up'; }),                            // case is never mended here
  mutate(c => { c.parts = ['ridge', 'shingles']; }),                // out of list order
  mutate(c => { c.parts = ['shingles', 'shingles']; }),             // twice
  mutate(c => { c.parts = ch.CODES.parts.slice(0, ch.CAPS.parts + 1); }),   // over the cap
  mutate(c => { c.conditions = ['missing_shingles', 'none_seen']; }),       // nothing here, with something
  mutate(c => { c.equipment = ['ladder', 'none']; }),
  mutate(c => { delete c.weather; }),                               // a field missing
  mutate(c => { c.note = 'a sign reads hello'; }),                  // a field too many
  mutate(c => { c.subject = ['roof']; }),                           // a list where one code goes
  mutate(c => { c.parts = 'shingles'; }),                           // one code where a list goes
  mutate(c => { c.parts = ['shingles', null]; }),
  mutate(c => { c.parts = [1]; }),
  mutate(c => { c.colours = ['brown', 'Smith']; })
];
for (const b of bad) {
  const n = ch.normalizeChoices(b);
  if (n.ok && JSON.stringify(n.choices) === JSON.stringify(b)) throw new Error('a bad case passes the route as it is: ' + JSON.stringify(b));
}
const BAD_SQL = bad.map(b => '    (' + sqlStr(JSON.stringify(b)) + '::jsonb)').concat(["    ('[]'::jsonb)", "    ('null'::jsonb)"]).join(',\n');

// ---- the setup -------------------------------------------------------------------------------------------------
function lf(s) { return s.replace(/\r\n/g, '\n'); }
function read(name) { return lf(fs.readFileSync(path.join(SRC, name + '.body.sql'), 'utf8')); }
const fill = {
  '--@@LISTS@@': LISTS_SQL.trim(),
  '--@@VOCAB@@': VOCAB_SQL,
  '--@@VOCAB_COUNT@@': String(vocabRows.length),
  '--@@SENTENCE_CASES@@': SENTENCE_SQL,
  '--@@BAD_CHOICES@@': BAD_SQL,
  '--@@SELFTEST_CHOICES@@': JSON.stringify(good),
  '--@@SELFTEST_TEXT@@': ch.buildSentence(good)
};
let setup = read('setup');
for (const [k, v] of Object.entries(fill)) {
  if (!setup.includes(k)) throw new Error('placeholder missing: ' + k);
  setup = setup.split(k).join(v);
}
if (/@@/.test(setup)) throw new Error('placeholder left in setup');

const GEN = '-- GENERATED by .claude/skills/cardinal-build/scripts/haiku_describe/sql/gen.mjs from its sql/src/*.body.sql\n' +
  '-- and api/_describe_choices.js. Edit those, not this.\n';

function wrap(body, name, kind, tail) {
  const head = kind === 'dry'
    ? '-- ' + name + '.dryrun.sql - DRY RUN: the same statements, then ROLLBACK. Changes nothing.\n' +
      (tail ? '-- (The real file then validates the CHECKs in its own transaction, section 11; the dry run stops before.)\n' : '') +
      '-- Every check below must print "passed" (a NOTICE) and no ERROR may appear.\n'
    : kind === 'ro'
      ? '-- ' + name + '.sql - READ ONLY (a read-only transaction that ends ROLLBACK).\n'
      : '-- ' + name + '.sql - THE REAL RUN (ends COMMIT). Only after its .dryrun.sql came back clean and Theo said yes.\n';
  const begin = kind === 'ro' ? 'begin;\nset transaction read only;\n' : 'begin;\n';
  const end = kind === 'commit' ? '\ncommit;\n' + (tail || '') : '\nrollback;\n';
  return head + GEN + '\n' + begin + body.trim() + '\n' + end;
}
// sections 11a and 11, after the setup's COMMIT, each its own short transaction (round 14: 11a builds the two _ai_todo
// indexes, under a SHARE lock taken with NOWAIT; 11 validates both CHECKs, SHARE UPDATE EXCLUSIVE only). The same two
// transactions are photo_describe_validate.sql
const VALIDATE_BODY = read('todo_index').trim() + '\ncommit;\n\nbegin;\n' + read('validate').trim();
const VALIDATE_TAIL = '\nbegin;\n' + VALIDATE_BODY + '\ncommit;\n';

const OUT = HERE;
const written = [];
function put(file, text) {
  fs.writeFileSync(file, lf(text), { encoding: 'utf8' });
  written.push(path.basename(file));
}

const OPS = ['pause', 'resume', 'go_full', 'stop_after_checks', 'off', 'abandon_unseen', 'retry_no_source',
             'retry_image_unreadable', 'retry_soft_failures', 'undo_descriptions', 'undo_remove', 'validate'];
put(path.join(OUT, 'photo_describe_setup.sql'), wrap(setup, 'photo_describe_setup', 'commit', VALIDATE_TAIL));
put(path.join(OUT, 'photo_describe_setup.dryrun.sql'), wrap(setup, 'photo_describe_setup', 'dry', VALIDATE_TAIL));
for (const op of OPS) {
  // validate: both after-COMMIT transactions (its dry run: both, in one transaction that ends ROLLBACK)
  const b = op === 'validate' ? VALIDATE_BODY : read(op);
  const bDry = op === 'validate' ? read('todo_index').trim() + '\n' + read('validate').trim() : b;
  put(path.join(OUT, 'photo_describe_' + op + '.sql'), wrap(b, 'photo_describe_' + op, 'commit'));
  put(path.join(OUT, 'photo_describe_' + op + '.dryrun.sql'), wrap(bDry, 'photo_describe_' + op, 'dry'));
}
put(path.join(OUT, 'photo_describe_status.sql'), wrap(read('status'), 'photo_describe_status', 'ro'));

// the repo copies: the setup plus the undo steps as comments, so the branch alone can undo it. The two files are
// the same text except their final lines after the setup: COMMIT and the VALIDATE transaction in the real file, the
// DRY RUN error and ROLLBACK in the dry run (tests/drift.test.mjs checks that).
const REAL_END = 'commit;\n' + VALIDATE_TAIL;
const DRY_END = 'do $dry$ begin\n' +
  "  raise exception 'photo_describe DRY RUN: every statement above ran and every check passed; this error rolls it all back on purpose, nothing was kept';\n" +
  'end $dry$;\nrollback;\n';
const asComment = s => s.trim().split('\n').map(l => '-- ' + l).join('\n').replace(/-- $/gm, '--');
// The header names the exact lines where the two files differ. It has the same number of lines whatever the
// numbers in it, so it is built once to count the shared lines and again with them.
const nLines = s => s.split('\n').length - 1;
const repoHeadFor = (from, realN, dryN) =>
  '-- photo_describe.sql / photo_describe.dryrun.sql - Claude Haiku photo descriptions (api/photo-describe.js). See the\n' +
  '-- build log entry "haiku describe (5 Dec 2026)" and its round 7.\n' +
  '-- These two files are the same text, byte for byte, in lines 1-' + (from - 1) + ' (to the end of the checks, section 10),\n' +
  '-- and they differ only in the lines that follow, before the undo steps (the same comments in both):\n' +
  '--   photo_describe.dryrun.sql  - lines ' + from + '-' + (from + dryN - 1) + ', ' + dryN + ' lines: an error that says DRY RUN, then ROLLBACK:\n' +
  '--                                nothing it did can be kept. Run it FIRST: every check must print "passed" and\n' +
  '--                                the only ERROR must be that DRY RUN one. It never runs section 11.\n' +
  '--   photo_describe.sql         - lines ' + from + '-' + (from + realN - 1) + ', ' + realN + ' lines: COMMIT, then sections 11a and 11,\n' +
  '--                                each its own transaction (11a: the two _ai_todo indexes, under a SHARE lock taken\n' +
  '--                                with NOWAIT; 11: VALIDATE of both CHECKs over every row, under a SHARE UPDATE\n' +
  '--                                EXCLUSIVE lock only; a check; COMMIT). Only after the dry run came back clean and\n' +
  '--                                Theo said yes in chat.\n' +
  '-- The exclusive lock: every lock at once with NOWAIT, never in the queue, tried for at most 3 s (then the file fails\n' +
  '-- and nothing changes), then held to the first COMMIT. Round 14, measured on a PostgreSQL 17 stand-in the size of live\n' +
  '-- with shared_buffers 64MB and scaled to live: about 0.8 s on the first apply,\n' +
  '-- 0.7 s on a re-run with the lists unchanged (one read of each photo table under it), 1.2-1.5 s on a re-run\n' +
  '-- after a list change (the full reads, the Gemini copy and the reading and rebuilding of stored sentences run before\n' +
  '-- the lock, the _ai_todo indexes and VALIDATE after it). Round 13 said 1.6 s; it was about 3 s on live. These are\n' +
  '-- the expected holds on live: companycam_photos (8,412 pages) is over a quarter of live\'s 224 MB shared_buffers\n' +
  '-- (7,168 pages). Details under Locks below.\n';
const sharedLines = nLines(repoHeadFor(0, 0, 0) + GEN + '\nbegin;\n' + setup.trim() + '\n');
const repoHead = repoHeadFor(sharedLines + 1, nLines(REAL_END), nLines(DRY_END));
if (nLines(repoHead) !== nLines(repoHeadFor(0, 0, 0))) throw new Error('gen: the repo header changed its line count');
const repoBody = (end) => repoHead + GEN + '\nbegin;\n' + setup.trim() + '\n' + end + '\n' +
  '-- ======================================================================================================\n' +
  '-- UNDO - NOT PART OF THIS FILE. Each block below is its own transaction, run by hand on Theo\'s word,\n' +
  '-- dry run (ROLLBACK) first. Level 1 takes the descriptions back and restores the July Gemini captions;\n' +
  '-- level 2 then removes everything this file added. Level 1 may need a second run if a Perch photo is edited while\n' +
  '-- it runs (it rolls back with nothing changed and says so). Before level 2, wait until no autovacuum of\n' +
  '-- companycam_photos runs (RUNBOOK G, a read-only query): level 1 rewrites every described row, one usually starts\n' +
  '-- right after it, and level 2 never cancels it (it gives up after 3 s, "busy for 3 s").\n' +
  '-- ------------------------------------------------------------------------------------------ level 1\n' +
  asComment('begin;\n' + read('undo_descriptions').trim() + '\ncommit;') + '\n' +
  '-- ------------------------------------------------------------------------------------------ level 2\n' +
  asComment('begin;\n' + read('undo_remove').trim() + '\ncommit;') + '\n';
put(path.join(WT, 'photo_describe.sql'), repoBody(REAL_END));
put(path.join(WT, 'photo_describe.dryrun.sql'), repoBody(DRY_END));

// prompt.txt: exactly what goes with every photo (the image goes first, then the user text)
const schema = engine.schemaFor();
const promptTxt = '# The fixed prompt sent with every photo (generated from api/_describe_prompt.js and api/_describe_choices.js)\n\n' +
  '## system (carries the prompt-cache mark: photo_ai_state.cache_ttl, default 1h. About ' +
  engine.cacheOutlook().marked_tokens_estimate + ' tokens by a generous estimate, ' +
  (engine.cacheOutlook().can_apply === 'unlikely'
    ? 'under Claude Haiku 5.5\'s ' + engine.CACHE_MIN_TOKENS + '-token minimum, so the mark most likely caches nothing: no\n' +
      'error, no extra charge.'
    : 'at or over Claude Haiku 5.5\'s ' + engine.CACHE_MIN_TOKENS + '-token minimum, so the mark may cache it.') +
  ' Whether the answer format below counts toward the cached part the docs do not say; the pilot report\n' +
  'shows what happened.)\n\n' +
  promptMod.SYSTEM + '\n\n' +
  '## user message (after the image)\n\n' + promptMod.USER_TEXT + '\n\n' +
  '## request settings\n\n' +
  'model claude-haiku-5-5 (photo_ai_state.model), max_tokens ' + engine.CFG.maxTokens.disabled +
  ', thinking disabled, output_config.effort ' + engine.CFG.effort + ', output_config.format json_schema.\n' +
  'Sent with the official SDK (@anthropic-ai/sdk, messages.batches.create); each custom_id is ' +
  '<source>-<photo id>-a<try>-l<ledger id>.\n' +
  'The answer is closed choices only; the stored sentence is built from them by code (buildSentence in\n' +
  'api/_describe_choices.js; photo_ai_sentence in the database, the same words). Schema:\n\n' +
  JSON.stringify(schema, null, 2) + '\n';
fs.writeFileSync(path.join(BUILD, 'prompt.txt'), lf(promptTxt), 'utf8');
written.push('prompt.txt');

const choicesJson = {
  generated_from: 'api/_describe_choices.js',
  note: 'The model answers each field from its list only; the sentence is built from the fixed words. A list field ' +
        'keeps at most its cap, in list order; its "none" code is only ever stored alone.',
  one: Object.fromEntries(ch.ONE_FIELDS.map(f => [f, Object.fromEntries(ch.CODES[f].map((c, i) => [c, ch.PHRASES[f][i]]))])),
  many: Object.fromEntries(ch.MANY_FIELDS.map(f => [f, Object.fromEntries(ch.CODES[f].map((c, i) => [c, ch.PHRASES[f][i]]))])),
  caps: ch.CAPS, none: ch.NONE, unsure: ch.UNSURE,
  counts: { fields: ch.FIELDS.length, codes: vocabRows.length, sentence_cases: cases.length, refused_cases: bad.length + 2,
            schema_chars: JSON.stringify(schema).length }
};
fs.writeFileSync(path.join(BUILD, 'choices.json'), JSON.stringify(choicesJson, null, 2) + '\n', 'utf8');
written.push('choices.json');
if (fs.existsSync(path.join(BUILD, 'tags.json'))) { fs.unlinkSync(path.join(BUILD, 'tags.json')); written.push('(removed tags.json)'); }

console.log(JSON.stringify({ codes: vocabRows.length, sentence_cases: cases.length, written }, null, 1));
