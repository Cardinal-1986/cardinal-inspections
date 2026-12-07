// api/_describe_choices.js - THE one list of what Claude Haiku may answer about a job photo, and the fixed words each
// answer becomes. Round 7 of the haiku describe build (5 Dec 2026): the model writes NO text of its own. It picks
// from closed lists only (a JSON schema of enums, see choiceSchema), and the stored sentence is built here by code
// from fixed words (buildSentence). The database builds the same sentence from the same lists (photo_ai_sentence,
// generated from this file by the test package's sql/gen.mjs) and a CHECK on each photo table refuses any stored
// sentence that is not exactly that one. So nothing the model reads in a photo (a sign, a truck, a paper, a screen)
// can ever reach a stored description: there is no field it could be written into.
//
// The lists were made from the July tag list (the old api/_describe_tags.js), the owner's roofing words, and a
// read-only word count of the CompanyCam captions already in Supabase (aggregate counts only, 5 Dec 2026: water
// stains, granule loss, soft decking, nail pops, sealant, ventilation, chimney, fascia, soffit, ...). Round 9 (6 Dec)
// added what the reviewers found missing in the same counts: gable, dormer, chimney cap, cricket, satellite dish,
// solar panels, attic or gable vent, electrical mast; curling, blistering, patched repairs, mold; drywall or plaster;
// yellow; and the measurement photo (a tape measure on a part). Round 11 (6 Dec) added the gaps the sixth review found:
// an active leak or drip, a fallen tree or limb, animal or nest damage, missing drip edge, hail dents in soft metal;
// fence, air conditioner unit, driveway or patio; concrete.
//
// Rules every list keeps (tests/choices.test.mjs checks each one):
//   - a code is lowercase snake_case (a-z and _), unique within its list; codes never differ only in case
//     (structured outputs may change the case of an enum's letters, so codes are compared lowercase);
//   - a phrase is plain words only: no digit, never the words insurance or retail, printable ASCII; no phrase names a
//     person, a place, a business or anything read off the photo;
//   - every single-choice list has a way to say "I cannot tell" (other / not_clear / none).
// Editing a list: change it here, run `npm run gen` in the test package (it regenerates the SQL), then `npm test`.

// One answer, single choice: [code, phrase]. A phrase of '' adds nothing to the sentence.
export const ONE = {
  // what the photo is of (the head of the sentence says "<view> of <subject>")
  subject: [
    ['house', 'a house'], ['roof', 'a roof'], ['garage', 'a garage'], ['shed', 'a shed or outbuilding'],
    ['attic', 'an attic'], ['interior', 'an interior room'], ['building_materials', 'building materials'],
    ['paperwork', 'paperwork'], ['screen', 'a screen capture'], ['product_label', 'a product label'],
    ['sample_board', 'a sample board'], ['vehicle', 'a vehicle'], ['yard', 'a yard'], ['other', '']
  ],
  view: [
    ['aerial', 'Aerial view'], ['from_ground', 'Ground view'], ['on_roof', 'Rooftop view'],
    ['close_up', 'Close-up'], ['attic_or_interior', 'Inside view'], ['measurement', 'Measurement shot'],
    ['other', 'Photo']
  ],
  // the stage of the job; never a word about claims or who pays. Round 22 (7 Dec, a 60-photo check against the
  // photos): the stage was clearly right in 28% of answers, so the model still answers it (kept in ai_choices) but
  // no stage word goes into the sentence.
  stage: [
    ['before', ''], ['tear_off', ''], ['deck_repair', ''],
    ['underlayment', ''], ['install', ''], ['finished', ''],
    ['inspection', ''], ['delivery', ''], ['cleanup', ''],
    ['other', '']
  ],
  // where on the roof or house the damage (or else the parts) are. Round 22: wrong or unseen in 31% of answers
  // ("across the whole roof" on close-ups of one vent), so kept in ai_choices only, never in the sentence.
  where: [
    ['front', ''], ['back', ''], ['left_side', ''],
    ['right_side', ''], ['ridge', ''], ['valley', ''],
    ['edge', ''], ['chimney', ''], ['whole_roof', ''],
    ['not_clear', '']
  ],
  // never who: only whether people are there. Round 22: 'a person in view' was often the photographer's shadow.
  people: [['none', ''], ['crew_working', 'crew at work'], ['person_present', '']],
  weather: [['dry', ''], ['wet', 'wet surfaces'], ['snow', 'snow present'], ['not_clear', '']]
};

// One answer, any number of choices (the schema cannot cap an array: the API supports minItems 0 or 1 only, so the
// code keeps the first CAPS[field] the model gave, then puts them in list order).
export const MANY = {
  parts: [
    ['shingles', 'shingles'], ['ridge', 'ridge'], ['ridge_vent', 'ridge vent'], ['hip', 'hip'], ['valley', 'valley'],
    ['gable', 'gable'], ['dormer', 'dormer'],
    ['eave', 'eave'], ['rake', 'rake edge'], ['drip_edge', 'drip edge'], ['flashing', 'flashing'],
    ['step_flashing', 'step flashing'], ['chimney', 'chimney'], ['chimney_cap', 'chimney cap or crown'],
    ['cricket', 'chimney cricket'], ['skylight', 'skylight'], ['pipe_boot', 'pipe boot'],
    ['roof_vent', 'roof vent'], ['gable_vent', 'attic or gable vent'], ['satellite_dish', 'satellite dish'],
    ['solar_panel', 'solar panels'], ['electrical_mast', 'electrical mast'], ['ac_condenser', 'air conditioner unit'],
    ['gutter', 'gutter'], ['downspout', 'downspout'], ['gutter_guard', 'gutter guard'],
    ['fascia', 'fascia'], ['soffit', 'soffit'], ['siding', 'siding'], ['trim', 'trim'], ['wall', 'wall'],
    ['window', 'window'], ['door', 'door'], ['garage_door', 'garage door'], ['shutters', 'shutters'],
    ['deck_boards', 'deck boards or sheathing'], ['underlayment', 'underlayment'],
    ['ice_water_shield', 'ice and water shield'], ['attic', 'attic'], ['rafters', 'rafters'],
    ['insulation', 'insulation'], ['ceiling', 'ceiling'], ['porch_roof', 'porch roof'],
    ['flat_roof', 'flat roof section'], ['foundation', 'foundation'], ['outdoor_deck', 'outdoor deck'],
    ['fence', 'fence'], ['driveway_patio', 'driveway or patio']
  ],
  materials: [
    ['asphalt_shingle', 'asphalt shingles'], ['metal', 'metal'], ['flat_membrane', 'flat roof membrane'],
    ['slate', 'slate'], ['tile', 'roof tile'], ['wood_shake', 'wood shakes'], ['brick', 'brick'], ['stone', 'stone'],
    ['concrete', 'concrete'],
    ['vinyl', 'vinyl'], ['wood', 'wood'], ['fiber_cement', 'fiber cement'], ['stucco', 'stucco'],
    ['aluminum', 'aluminum'], ['osb', 'OSB board'], ['plywood', 'plywood'], ['glass', 'glass'],
    ['sealant', 'sealant or caulk'], ['copper', 'copper'], ['drywall_plaster', 'drywall or plaster']
  ],
  colours: [
    ['black', 'black'], ['grey', 'grey'], ['brown', 'brown'], ['tan', 'tan'], ['white', 'white'], ['red', 'red'],
    ['blue', 'blue'], ['green', 'green'], ['yellow', 'yellow']
  ],
  conditions: [
    ['missing_shingles', 'missing shingles'], ['lifted_shingles', 'lifted or creased shingles'],
    ['curling_shingles', 'curling or cupped shingles'], ['blistering', 'blistering'],
    ['granule_loss', 'granule loss'], ['hail_marks', 'hail marks'], ['soft_metal_dents', 'hail dents in soft metal'],
    ['wind_damage', 'wind damage'],
    ['cracked', 'cracking'], ['nail_pops', 'nail pops'], ['exposed_nails', 'exposed nails'],
    ['loose_flashing', 'loose flashing'], ['missing_flashing', 'missing flashing'],
    ['missing_drip_edge', 'missing drip edge'], ['worn_sealant', 'worn sealant'],
    ['moss_algae', 'moss or algae'], ['mold', 'mold'], ['rot', 'rot'], ['water_stain', 'water stains'],
    ['active_leak', 'an active leak or drip'],
    // round 23 (7 Dec): a photo cannot show softness, so the code keeps its name (stored answers stay valid,
    // no photo is asked again) and now reads "rotted decking"
    ['soft_decking', 'rotted decking'], ['patched_repair', 'a patched or old repair'],
    ['sagging', 'sagging'], ['hole', 'a hole'], ['rust', 'rust'], ['ice_dam', 'an ice dam'],
    ['standing_water', 'standing water'], ['debris', 'debris'], ['animal_damage', 'animal or nest damage'],
    ['clogged_gutter', 'clogged gutter'],
    ['damaged_gutter', 'damaged gutter'], ['damaged_downspout', 'damaged downspout'],
    ['damaged_soffit', 'damaged soffit'], ['damaged_fascia', 'damaged fascia'], ['damaged_siding', 'damaged siding'],
    ['damaged_masonry', 'damaged brick or masonry'], ['branches_touching', 'branches touching the roof'],
    ['fallen_tree', 'a fallen tree or limb'],
    ['peeling_paint', 'peeling paint'], ['broken_glass', 'broken glass'], ['foggy_glass', 'foggy window glass'],
    ['damaged_window_frame', 'damaged window frame'], ['exposed_underlayment', 'exposed underlayment'],
    ['exposed_wiring', 'exposed wiring'], ['tarp_on_roof', 'a tarp on the roof'], ['none_seen', 'no damage seen']
  ],
  equipment: [
    ['ladder', 'a ladder'], ['dumpster', 'a dumpster'], ['tarp', 'a tarp'], ['harness', 'a safety harness'],
    ['truck', 'a truck'], ['trailer', 'a trailer'], ['lift', 'a lift'], ['roof_jacks', 'roof jacks'],
    ['scaffold', 'scaffolding'], ['tools', 'tools'], ['none', '']
  ]
};

// the most kept of each many-choice answer (the first ones the model gave)
export const CAPS = { parts: 4, materials: 2, colours: 2, conditions: 4, equipment: 3 };
// the "nothing here" code of a many-choice list: kept only on its own
export const NONE = { conditions: 'none_seen', equipment: 'none' };

export const ONE_FIELDS = Object.keys(ONE);
export const MANY_FIELDS = Object.keys(MANY);
export const FIELDS = ONE_FIELDS.concat(MANY_FIELDS);
// the single-choice answers that mean "could not tell" (the pilot reports their share)
export const UNSURE = { subject: 'other', view: 'other', stage: 'other', where: 'not_clear', weather: 'not_clear' };

const LISTS = Object.assign({}, ONE, MANY);
export const CODES = Object.fromEntries(FIELDS.map(f => [f, LISTS[f].map(x => x[0])]));
export const PHRASES = Object.fromEntries(FIELDS.map(f => [f, LISTS[f].map(x => x[1])]));
const POS = Object.fromEntries(FIELDS.map(f => [f, new Map(CODES[f].map((c, i) => [c, i]))]));

// a code -> its fixed words ('' adds nothing); undefined for a code not in the list
export function phrase(field, code) {
  const i = POS[field] && POS[field].get(code);
  return i === undefined ? undefined : PHRASES[field][i];
}

// The answer format sent with every photo (output_config.format json_schema). Every field required, no free string
// anywhere, no array bound (not supported by structured outputs beyond minItems 0 or 1).
export function choiceSchema() {
  const props = {};
  for (const f of ONE_FIELDS) props[f] = { type: 'string', enum: CODES[f].slice() };
  for (const f of MANY_FIELDS) props[f] = { type: 'array', items: { type: 'string', enum: CODES[f].slice() } };
  return { type: 'object', additionalProperties: false, required: FIELDS.slice(), properties: props };
}

// structured outputs may change an enum's letter case ('Close_up'): compare lowercase, and read a space or a hyphen
// as the underscore it stands for
const code = v => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s-]+/g, '_') : null);

// A parsed answer -> {ok, choices} (every field, codes only, the arrays deduplicated, capped and in list order) or
// {ok:false, rule:'malformed'} when a field is missing or holds something that is not one of its codes (the schema
// makes that impossible short of a bug; the photo is sent once more).
export function normalizeChoices(ans) {
  if (!ans || typeof ans !== 'object' || Array.isArray(ans)) return { ok: false, rule: 'malformed' };
  const out = {};
  for (const f of ONE_FIELDS) {
    const v = code(ans[f]);
    if (v === null || !POS[f].has(v)) return { ok: false, rule: 'malformed' };
    out[f] = v;
  }
  for (const f of MANY_FIELDS) {
    if (!Array.isArray(ans[f])) return { ok: false, rule: 'malformed' };
    let keep = [];
    for (const x of ans[f]) {
      const v = code(x);
      if (v === null || !POS[f].has(v)) return { ok: false, rule: 'malformed' };
      if (!keep.includes(v)) keep.push(v);
    }
    if (NONE[f] && keep.length > 1) keep = keep.filter(v => v !== NONE[f]);
    keep = keep.slice(0, CAPS[f]);
    keep.sort((a, b) => POS[f].get(a) - POS[f].get(b));
    out[f] = keep;
  }
  return { ok: true, choices: out };
}

// 'a', 'a and b', 'a, b and c'
export function joinWords(list) {
  if (list.length <= 1) return list.join('');
  return list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
}

// The stored sentence, built from normalized choices with fixed templates. The database's photo_ai_sentence() is the
// same, step for step; tests/choices.test.mjs compares the two on every code and on thousands of random answers.
//   <view>[ of <subject>][, <stage>]: may show <conditions>[ <where>]; <parts>; <colours> <materials>; with <equipment>; <people>; <weather>.
// Round 22: damage the model names is a lead to check, not a finding, so it reads "may show ..."; stage and where
// phrases are all '' (see ONE), so those steps add nothing today.
// <where> goes with the conditions; with none, with the parts; with neither, on its own.
export function buildSentence(c) {
  const p = (f, x) => phrase(f, x);
  const subj = p('subject', c.subject), stage = p('stage', c.stage), where = p('where', c.where);
  let head = p('view', c.view) + (subj ? ' of ' + subj : '') + (stage ? ', ' + stage : '');
  const clauses = [];
  let placed = !where;
  const conds = c.conditions.filter(x => x !== NONE.conditions).map(x => p('conditions', x));
  if (conds.length) { clauses.push('may show ' + joinWords(conds) + (where ? ' ' + where : '')); placed = true; }
  else if (c.conditions.includes(NONE.conditions)) clauses.push(p('conditions', NONE.conditions));
  const parts = c.parts.map(x => p('parts', x));
  if (parts.length) { clauses.push(joinWords(parts) + (placed ? '' : ' ' + where)); placed = true; }
  if (!placed) clauses.push(where);
  const mats = c.materials.map(x => p('materials', x)), cols = c.colours.map(x => p('colours', x));
  if (mats.length === 1 && cols.length) clauses.push(joinWords(cols) + ' ' + mats[0]);
  else if (mats.length > 1 && cols.length) clauses.push(joinWords(mats) + ' in ' + joinWords(cols));
  else if (mats.length) clauses.push(joinWords(mats));
  else if (cols.length) clauses.push('mostly ' + joinWords(cols));
  const eq = c.equipment.map(x => p('equipment', x)).filter(Boolean);
  if (eq.length) clauses.push('with ' + joinWords(eq));
  for (const f of ['people', 'weather']) { const w = p(f, c[f]); if (w) clauses.push(w); }
  return head + (clauses.length ? ': ' + clauses.join('; ') : '') + '.';
}

// The last cheap check on a built sentence before it goes to the database (which checks the same, and that the
// sentence is exactly the one its own builder makes): printable ASCII, no digit, never insurance or retail - looked
// for in the letters alone, so no gap or hyphen can hide either word.
export function sentenceOk(s) {
  if (typeof s !== 'string' || s.length < 3 || s.length > 600) return false;
  if (!/^[ -~]+$/.test(s) || /[0-9]/.test(s)) return false;
  return !/insurance|retail/.test(s.toLowerCase().replace(/[^a-z]/g, ''));
}
