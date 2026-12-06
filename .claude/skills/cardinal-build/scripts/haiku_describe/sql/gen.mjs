// gen.mjs - builds every SQL file, prompt.txt and tags.json from the sources, so the tag list in the
// database can never drift from api/_describe_tags.js.
//   node sql/gen.mjs          (from the package folder; npm run gen)
// Writes (<pkg> = this test package, <repo> = the repo it belongs to, found by tests/lib/paths.mjs):
//   <pkg>/sql/photo_describe_setup.sql          (BEGIN ... COMMIT)  - runs only on Theo's yes
//   <pkg>/sql/photo_describe_setup.dryrun.sql   (BEGIN ... ROLLBACK) - the dry run Theo sees first
//   <pkg>/sql/photo_describe_<op>.sql + .dryrun.sql for pause, resume, go_full, stop_after_checks, off,
//     abandon_unseen, undo_descriptions, undo_remove
//   <pkg>/sql/photo_describe_status.sql         (read only, ends ROLLBACK)
//   <repo>/photo_describe.sql                   (the repo copy of the setup, with the undo steps as comments)
//   <pkg>/prompt.txt, <pkg>/tags.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BUILD_DIR, WT_DIR } from '../tests/lib/paths.mjs';   // also lets api/_describe.js find @anthropic-ai/sdk

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = BUILD_DIR;
const WT = WT_DIR;
const SRC = path.join(HERE, 'src');

const tagsMod = await import(pathToFileURL(path.join(WT, 'api', '_describe_tags.js')).href);
const promptMod = await import(pathToFileURL(path.join(WT, 'api', '_describe_prompt.js')).href);
const engine = await import(pathToFileURL(path.join(WT, 'api', '_describe.js')).href);

const rows = [];
for (const [grp, tags] of Object.entries(tagsMod.TAG_GROUPS)) {
  for (const t of tags) {
    if (!/^[a-z][a-z_]{1,30}$/.test(t)) throw new Error('bad tag ' + t);
    // side_unknown / stage_unknown are answers, never stored, so they are not in the table
    if (t === 'side_unknown' || t === 'stage_unknown') continue;
    rows.push([t, grp]);
  }
}
const seen = new Set();
for (const [t] of rows) { if (seen.has(t)) throw new Error('duplicate tag ' + t); seen.add(t); }

const vocab = 'insert into public.photo_tag_vocab (tag, grp) values\n' +
  rows.map(([t, g], i) => (i % 4 === 0 ? '  ' : ' ') + "('" + t + "', '" + g + "')" + (i < rows.length - 1 ? ',' : '') +
    ((i % 4 === 3 || i === rows.length - 1) ? '\n' : '')).join('') +
  'on conflict (tag) do update set grp = excluded.grp;';

function lf(s) { return s.replace(/\r\n/g, '\n'); }
function read(name) { return lf(fs.readFileSync(path.join(SRC, name + '.body.sql'), 'utf8')); }

// the word lists of api/_describe.js, written into photo_ai_words() so both layers use the same words
function wordList(name, words) {
  if (!Array.isArray(words) || !words.length) throw new Error('empty word list ' + name);
  const ok = name === 'W_SIGN_PAIR' ? /^[a-z]+ [a-z]+$/ : /^[a-z]+$/;   // sign_pair: two words, 'sign for'
  for (const w of words) if (!ok.test(w)) throw new Error('bad word in ' + name + ': ' + w);
  const out = [];
  for (let i = 0; i < words.length; i += 10) out.push(words.slice(i, i + 10).map(w => "'" + w + "'").join(', '));
  return out.join(',\n      ');
}
const WORD_LISTS = { W_STREET: engine.STREET_WORDS, W_STREET_OK: engine.STREET_OK,
                     W_STREET_STRONG: engine.STREET_STRONG, W_STREET_STRONG_OK: engine.STREET_STRONG_OK,
                     W_INSTRUCTION: engine.INSTRUCTION_WORDS, W_VOCAB: engine.VOCAB,
                     W_COPY: engine.COPY_WORDS, W_NAME: engine.NAME_WORDS, W_FIRST_NO: engine.FIRST_NO,
                     W_FIRST_VERB: engine.FIRST_VERBS, W_FIRST_DET: engine.FIRST_DET,
                     W_PERSON: engine.PERSON_WORDS, W_NUMBER_PART: engine.NUMBER_PARTS, W_NUMBER_LONG: engine.NUMBER_LONG,
                     W_LINK: engine.LINK, W_DETERMINER: engine.DETERMINERS, W_STREET_NEED_DET: engine.STREET_NEED_DET,
                     W_FACES_NEXT: engine.FACES_NEXT, W_COLOUR: engine.COLOUR_WORDS, W_MARK_OK: engine.MARK_WITH_OK,
                     W_PAPER: engine.PAPER_WORDS, W_STREET_NEXT: engine.STREET_NEXT,
                     W_STREET_SIGN_PREV: engine.STREET_SIGN_PREV, W_SIGN: engine.SIGN_WORDS, W_SIGN_PAIR: engine.SIGN_PAIRS };

// the lists must not let through what another one refuses (the route builds VOCAB that way; this checks it)
const vocabSet = new Set(engine.VOCAB);
for (const [name, list] of [['DENY', engine.DENY], ['PERSON_WORDS', engine.PERSON_WORDS], ['NUMBER_PARTS', engine.NUMBER_PARTS],
                            ['NUMBER_LONG', engine.NUMBER_LONG], ['INSTRUCTION_WORDS', engine.INSTRUCTION_WORDS],
                            ['COPY_WORDS', engine.COPY_WORDS], ['NAME_WORDS', engine.NAME_WORDS]]) {
  const both = list.filter(w => vocabSet.has(w));
  if (both.length) throw new Error('VOCAB holds words of ' + name + ': ' + both.join(' '));
}
for (const w of engine.VOCAB) if (engine.numberWordIn(w)) throw new Error('VOCAB holds a number word: ' + w);

// the CHECK patterns (POSIX ARE in the database; the route's NUMBER_FULL_SRC / NUMBER_LONG_SRC are the same, with
// ^ $ around one word there and \m \M around one word here)
const BS = String.fromCharCode(92);   // one backslash: \m and \M are the database's word boundaries
const RE = {
  RE_NUMBER_WORD: BS + 'm(?:' + engine.NUMBER_PARTS.join('|') + ')+(?:s|th|ths)?' + BS + 'M',
  RE_NUMBER_LONG: engine.NUMBER_LONG_SRC,
  // 'faces' only when no determiner or direction follows it (the route's excusedAt(), the database's
  // photo_ai_excused()): a CHECK stricter than the rules would fail a whole collect on one stored answer
  RE_PERSON: BS + 'm(?:' + engine.PERSON_WORDS.map(w => w !== 'faces' ? w
    : 'faces(?![^a-z]+(?:' + engine.FACES_NEXT.join('|') + ')' + BS + 'M)').join('|') + ')' + BS + 'M'
};
for (const v of Object.values(RE)) if (!/^[a-zM|()?:+![\]^-]+$/.test(v.split(BS).join(''))) throw new Error('odd CHECK pattern ' + v);
if (!RE.RE_PERSON.includes('faces(?!')) throw new Error('the person CHECK lost its faces lookahead');

let setup = read('setup').replace('--@@VOCAB@@', vocab).split('--@@VOCAB_COUNT@@').join(String(rows.length));
for (const [k, words] of Object.entries(WORD_LISTS)) {
  if (!setup.includes('--@@' + k + '@@')) throw new Error('placeholder missing: ' + k);
  setup = setup.split('--@@' + k + '@@').join(wordList(k, words));
}
for (const [k, v] of Object.entries(RE)) {
  if (!setup.includes('--@@' + k + '@@')) throw new Error('placeholder missing: ' + k);
  setup = setup.split('--@@' + k + '@@').join(v);
}
if (/@@/.test(setup)) throw new Error('placeholder left in setup');

const GEN = '-- GENERATED by .claude/skills/cardinal-build/scripts/haiku_describe/sql/gen.mjs from its sql/src/*.body.sql\n' +
  '-- and api/_describe_tags.js. Edit those, not this.\n';

function wrap(body, name, kind) {
  const head = kind === 'dry'
    ? '-- ' + name + '.dryrun.sql - DRY RUN: the same statements, then ROLLBACK. Changes nothing.\n' +
      '-- Every check below must print "passed" (a NOTICE) and no ERROR may appear.\n'
    : kind === 'ro'
      ? '-- ' + name + '.sql - READ ONLY (a read-only transaction that ends ROLLBACK).\n'
      : '-- ' + name + '.sql - THE REAL RUN (ends COMMIT). Only after its .dryrun.sql came back clean and Theo said yes.\n';
  const begin = kind === 'ro' ? 'begin;\nset transaction read only;\n' : 'begin;\n';
  const end = kind === 'commit' ? '\ncommit;\n' : '\nrollback;\n';
  return head + GEN + '\n' + begin + body.trim() + '\n' + end;
}

const OUT = HERE;
const written = [];
function put(file, text) {
  fs.writeFileSync(file, lf(text), { encoding: 'utf8' });
  written.push(path.basename(file));
}

put(path.join(OUT, 'photo_describe_setup.sql'), wrap(setup, 'photo_describe_setup', 'commit'));
put(path.join(OUT, 'photo_describe_setup.dryrun.sql'), wrap(setup, 'photo_describe_setup', 'dry'));
for (const op of ['pause', 'resume', 'go_full', 'stop_after_checks', 'off', 'abandon_unseen', 'undo_descriptions', 'undo_remove']) {
  const b = read(op);
  put(path.join(OUT, 'photo_describe_' + op + '.sql'), wrap(b, 'photo_describe_' + op, 'commit'));
  put(path.join(OUT, 'photo_describe_' + op + '.dryrun.sql'), wrap(b, 'photo_describe_' + op, 'dry'));
}
put(path.join(OUT, 'photo_describe_status.sql'), wrap(read('status'), 'photo_describe_status', 'ro'));

// the repo copy: the setup (COMMIT) plus the undo steps as comments, so the branch alone can undo it
const asComment = s => s.trim().split('\n').map(l => '-- ' + l).join('\n').replace(/-- $/gm, '--');
const repo = '-- photo_describe.sql - Claude Haiku photo descriptions (api/photo-describe.js). See the build log entry\n' +
  '-- "haiku describe (5 Dec 2026)". Run the DRY RUN first: the same text with the last line changed to ROLLBACK.\n' +
  GEN + '\nbegin;\n' + setup.trim() + '\ncommit;\n\n' +
  '-- ======================================================================================================\n' +
  '-- UNDO - NOT PART OF THIS FILE. Each block below is its own transaction, run by hand on Theo\'s word,\n' +
  '-- dry run (ROLLBACK) first. Level 1 takes the descriptions back and restores the July Gemini captions;\n' +
  '-- level 2 then removes everything this file added.\n' +
  '-- ------------------------------------------------------------------------------------------ level 1\n' +
  asComment('begin;\n' + read('undo_descriptions').trim() + '\ncommit;') + '\n' +
  '-- ------------------------------------------------------------------------------------------ level 2\n' +
  asComment('begin;\n' + read('undo_remove').trim() + '\ncommit;') + '\n';
put(path.join(WT, 'photo_describe.sql'), repo);

// prompt.txt: exactly what goes with every photo (the image goes first, then these)
const schema = engine.schemaFor(true);
const promptTxt = '# The fixed prompt sent with every photo (generated from api/_describe_prompt.js)\n\n' +
  '## system\n\n' + promptMod.SYSTEM + '\n\n' +
  '## user message (after the image)\n\n' + promptMod.USER_TEXT + '\n\n' +
  '## added on the one retry ({rule} = the plain words for the rule the first answer broke)\n\n' + promptMod.RETRY_TEXT + '\n\n' +
  '## rule words used in {rule}\n\n' + Object.entries(engine.RULE_WORDS).map(([k, v]) => '- ' + k + ': ' + v).join('\n') + '\n\n' +
  '## request settings\n\n' +
  'model claude-haiku-5-5 (photo_ai_state.model), max_tokens ' + engine.CFG.maxTokens.disabled +
  ', thinking disabled, output_config.effort ' + engine.CFG.effort + ', output_config.format json_schema.\n' +
  'Sent with the official SDK (@anthropic-ai/sdk, messages.batches.create); each custom_id is ' +
  '<source>-<photo id>-a<try>-l<ledger id>. Schema:\n\n' +
  JSON.stringify(schema, null, 2) + '\n\n' +
  '(If Anthropic refuses the "pattern" on description, the job turns it off and PAUSES with that reason; a person resumes. ' +
  'The route filter and the database enforce the same sentence shape either way.)\n';
fs.writeFileSync(path.join(BUILD, 'prompt.txt'), lf(promptTxt), 'utf8');
written.push('prompt.txt');

const tagsJson = {
  generated_from: 'api/_describe_tags.js',
  max_tags_stored: tagsMod.MAX_TAGS,
  note: 'side and stage are answered in their own fields; a known side or stage is stored as a tag. ' +
        'side_unknown and stage_unknown are never stored.',
  groups: tagsMod.TAG_GROUPS,
  model_tags: tagsMod.TAGS,
  stored_vocab: rows.map(r => r[0]),
  counts: { groups: Object.keys(tagsMod.TAG_GROUPS).length, model_tags: tagsMod.TAGS.length, stored_vocab: rows.length }
};
fs.writeFileSync(path.join(BUILD, 'tags.json'), JSON.stringify(tagsJson, null, 2) + '\n', 'utf8');
written.push('tags.json');

console.log(JSON.stringify({ vocab_rows: rows.length, model_tags: tagsMod.TAGS.length, written }, null, 1));
