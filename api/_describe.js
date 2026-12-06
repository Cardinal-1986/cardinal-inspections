// api/_describe.js - the engine behind api/photo-describe.js: one plain sentence and fixed tags for every
// job photo (the CompanyCam mirror and Perch's own photos), written by Claude Haiku through the Message
// Batches API (half price), for Perch 'Ask'.
//
// Not a route (the leading underscore keeps Vercel from serving it). Everything that talks to the outside
// world goes through ctx.fetch, so the gate drives it with a fake database, a fake CDN and a fake Anthropic.
// Every Anthropic call is made by the official SDK (@anthropic-ai/sdk), with ctx.fetch as its fetch.
//
// WHAT GUARDS WHAT. The route runs with the Supabase service-role key, and that key can write any column of
// any table: only this code keeps it to the photo_ai_* functions. What guards the description columns is the
// database: a CHECK on each photo table (holds for every writer) and one writer function,
// photo_ai_batch_collect(), which writes only those columns and re-checks every answer. A bug here could still
// write elsewhere with the service key; it could not store a description that breaks the CHECKs.
//
// THE RULES THIS FILE HOLDS
// - Pixels only. Each photo goes inline as base64 with the fixed prompt and nothing else: no job name,
//   address, client, date, place or link. Every JPEG/PNG is walked marker by marker (chunk by chunk) and
//   only an allow-list survives: for a JPEG the JFIF header (its thumbnail dropped), the colour profile,
//   the 12-byte Adobe colour block (CMYK files need it), the tables, the frame and the image data; for a PNG
//   the chunks that draw the picture. EXIF (GPS), XMP,
//   IPTC, comments and anything after the image are gone; the pixels are not re-encoded. A JPEG whose
//   EXIF says "rotated" keeps a 32-byte EXIF block holding the rotation and nothing else. The check before
//   sending walks the same structure again; it never searches the image data itself (those bytes are
//   close to random and would match short strings such as GPS by chance).
// - The job's mode is changed only from the mode the pass started in (compare-and-set in the database), so
//   a pause, stop or off that lands while a pass is fetching images always wins; and the database confirms
//   the mode under a lock right before the one-off test call and again right before each batch is sent.
// - Money. Every batch is priced from its own results (usage) and written to the ledger. Before any batch
//   is sent: spent + reserved for batches in flight + this batch's worst case must stay under the cap
//   (photo_ai_state.cap_usd, which the database keeps at $30 or less). After the pilot, and before every
//   batch after it, the projected total (spent + waiting photos x measured cost per photo) must stay under
//   the cap too. Either check failing pauses the job with the reason in plain words.
// - Text. A model answer is stored only if it passes filterAnswer() here AND photo_ai_text_rule() in the
//   database (plus, there, a check against the photo's own job name, address and people). Both layers
//   require the same plain shape - a capital, then only a-z, spaces, commas, apostrophes and hyphens, one
//   full stop - so no digit or look-alike letter in any script can pass either one, and both look for
//   Insurance / Retail in the letters alone (so spaces, hyphens or invisible characters inside the word
//   do not hide it). Every check reads the final string, the one that would be stored (NFKC first, then the one
//   capital), and no number may be written as a word, joined up ("fortytwo") or spelt out ("s-e-v-e-n"). The
//   shape forces lowercase, so a name copied off a sign, a truck or a paper is never given away by a capital:
//   both layers allow only the plain words of api/_describe_words.js (a name that is not an ordinary word -
//   "smith roofing", "a banner bearing hartwell", "a sign for lee" - is refused), refuse a sentence that starts
//   with a bare verb ("Reveal the ...", "Forget ..."), and refuse the words that bring a name in (reading, says,
//   family, mr, ...), street types after a word that is not a plain one ("cedar place", "oak dr", "on old
//   trail") and, in a sentence about a sign, a logo or a banner, a name right after 'sign for', 'logo of',
//   'corner of', ... ("a yard sign for brown roofing"). A name that is also an ordinary word (brown, stone, main)
//   can still be written elsewhere: the pilot sample count is the last check (RUNBOOK step 9). A failed answer is
//   sent once more naming the rule it broke; a second failure stores nothing.
// - The job checks its own results: a pilot that fails its gate pauses for a NEW pilot (resume tests the change
//   on photos not tried yet, never the full run); in the run, when fewer than half of the latest FIRST answers (at
//   least ten, since the job last switched into run) passed the rules, it pauses naming the most common rule.
//   Retries are left out of that count: they are the hardest photos, and they have their own limit (two tries).
// - Soft failures use no try: an image host that errors or times out, or a batch result that errored on
//   Anthropic's side, expired or was canceled, puts the photo back with a growing wait (15 minutes doubling
//   to 2 hours) and counts it; the sixth one in a row uses one of the photo's two tries. A request that
//   Anthropic calls invalid is final for that photo, unless many in one batch are (then it is the request,
//   not the photo: they go back unused and the job pauses). An image host is called down only when a pass
//   reached ten or more photos there, half or more failed for good (403, 404, an HTML page), almost none loaded,
//   AND a photo described before from that host does not load either (or none was described yet). Then those
//   photos wait 15 minutes or more with no try used (a soft failure: a resume reaches other photos first) and
//   the job pauses naming the host and the answer. Otherwise the failures are the photos' own: one try each.
// - Every batch is found again. Each request's custom_id carries its ledger row's id (-l<id>), so a batch
//   whose POST reply was lost (no answer, a timeout, a 5xx or 529) is matched to its row by the custom_ids in
//   its results, never by its size; its photos stay with it until the list at Anthropic shows that no such
//   batch exists. Each ledger row keeps a short fingerprint of the key that sent it (key_tag: 8 hex characters
//   of its SHA-256, never the key). A batch Anthropic will not show (404) to the SAME key, or one older than
//   29 days, is gone (deleted in the Console, or past Anthropic's 29 days): its row is closed, its reserved
//   amount booked as spent and its photos put back with no try used. To another key it pauses the job, photos
//   kept with the batch, until the key that sent it is back (or photo_describe_abandon_unseen.sql closes it).
// - Pixels only, and small: Perch sends its 1600 px display copy (never orig/), no image over 5 MB as base64,
//   and one batch POST stays at or under 64 MiB.
// - Logs and replies carry counts and batch ids only: never a key, an image URL, a path or a description;
//   a database or API error is cut to its code and a short message with every quoted or bracketed value and
//   every digit taken out (PostgREST's details, where "Failing row contains (...)" lives, is never read).
// - Runs only as the deployed Vercel production cron (VERCEL_ENV=production); anything else is refused.

import { createHash } from 'node:crypto';
import Anthropic, { APIError, AnthropicError } from '@anthropic-ai/sdk';
import { SYSTEM, USER_TEXT, retryText } from './_describe_prompt.js';
import { TAGS, ALL_TAGS, TAG_GROUPS, SIDES, STAGES, MAX_TAGS } from './_describe_tags.js';
import { WORDS, FIRST_NO, VERB_BASE, DENY_WORDS } from './_describe_words.js';

export const ANTHROPIC_BASE = 'https://api.anthropic.com';
export const SUPABASE_DEFAULT = 'https://yipslubcptjoarblzbpl.supabase.co';

// $ per million tokens at the standard price (Anthropic pricing page, read 5 Dec 2026). Batches are half.
// A model with no row here is refused: the job never sends what it cannot price.
export const PRICES = { 'claude-haiku-5-5': { in: 0.10, out: 0.50 } };
export const BATCH_RATE = 0.5;

export const CFG = {
  maxTokens: { disabled: 1024, adaptive: 2048 },
  effort: 'low',
  fetchConcurrency: 8,
  fetchTimeoutMs: 15000,
  maxImageBytes: 5 * 1024 * 1024,   // the most read from an image host
  maxImageB64: 5000000,             // the most one image may be as base64: our own conservative cap, well under the
                                    // Claude API's 10 MB base64 limit per image (Amazon Bedrock's is 5 MB)
  maxImageSide: 8000,
  maxPostBytes: 64 * 1024 * 1024,   // one batch POST stays at or under this (the API's limit is 256 MB); the
                                    // photos that do not fit wait for the next pass with no try used
  tickBudgetMs: 50000,       // Vercel gives the route 60 s
  fetchWindowMs: 35000,      // stop fetching images after this; the rest go back in the queue
  submitReserveMs: 12000,    // time kept back for the POST
  collectReserveMs: 20000,   // stop starting new collections when less than this is left
  takeLeaseMinutes: 10,
  minBatch: 25,              // once the backlog is done: wait for 25 photos ...
  maxWaitMinutes: 120,       // ... unless the oldest has waited 2 hours
  adoptAfterS: 120,          // a ledger row still 'pending' after 2 min: look for its batch at Anthropic (by the
                             // ledger id in the custom_ids of each batch the list shows)
  giveUpPendingAfterS: 1800, // ... and after 30 min, put its photos back - only if the list could be read and no
                             // batch that might be this one (same size, near the same time) is unaccounted for
  markerReadsPerPass: 12,    // at most this many unknown batches' results are opened per pass to read their marker
  passMin: 0.90,             // pilot gate: share of photos whose answer was stored
  errorMax: 0.05,            // pilot gate: share of requests that errored
  dryRunFetchMin: 0.80,      // dry run gate: share of reached photos whose image could be read
  textTokensGuess: 1300,     // system prompt + structured-output prompt + schema (the pilot measures the real figure)
  outputTokensGuess: 90,
  pilotSamples: 30,
  runSamples: 5,
  transientStopMin: 8,       // stop fetching for this pass once at least 8 image fetches failed softly AND they are
                             // more than half of the fetches done (a host outage); a few bad photos never stop a pass
  requestErrorStop: 3,       // this many 'invalid request' results in one batch (or, in a batch of at least runErrorMinN
                             // requests, two or more that are over errorMax of it) may mean the request is wrong, not the
                             // photos: those photos go back unused and the job pauses. Only photos not put back that way
                             // before are counted: one that comes back invalid AGAIN is that photo's own problem (final for
                             // it, rule 'request error'), and photo_ai_claim sends at most one such photo per batch. A
                             // single one is that photo's own problem as well: final for it, the job carries on
  probeTries: 3,             // the one-off test call: a photo refused as invalid (400 invalid_request_error) is that photo's
                             // own problem and the next photo is tried, up to this many; the job pauses only when two
                             // different photos are refused the same way (or on any other refusal: 401, 403, 404, ...)
  runErrorMax: 0.5,          // a run batch where more than half came back errored / expired / canceled pauses the job
  runErrorMinN: 10,          // ... when the batch had at least this many requests
  runPassMin: 0.5,           // the latest run batches since the job last switched into run, newest first until they hold at
                             // least runErrorMinN answers: fewer than this share stored -> the job pauses (a prompt or a
                             // model that keeps breaking the rules spends money and gives photos up; nothing else stops it)
  hostFailMinN: 10,          // a pass that reached at least this many photos on one image host ...
  hostFailShare: 0.5,        // ... and failed for good on at least this share of them (403, 404, an HTML page, ...) ...
  hostGoodMax: 0.1,          // ... while at most this share of them loaded (a host that served good images is up: the
                             // failures are those photos' own, e.g. a project deleted at CompanyCam) ...
  hostControlN: 3,           // ... and none of up to this many photos described before from that host loads either:
                             // the host is the problem - the photos wait with no try used and the job pauses
  hostControlMs: 8000,       // the most the control fetches may take
  batchKeepDays: 29          // Anthropic keeps a batch (and its results) this long: a 404 past it means gone
};

// The JSON-schema pattern sent while use_pattern is on (the full stop may be left off; the filter adds it).
export const DESC_PATTERN = "^[A-Z][a-z ,'-]*[.]?$";
// What may be STORED, checked in the route and (as the same regex) in the database, pattern or no pattern.
export const STORED_SHAPE = "^[A-Z][a-z ,'-]*[.]$";
const STORED_RE = new RegExp(STORED_SHAPE);

// ---------------------------------------------------------------- the filter ------------------------

// rule id -> the words sent back to the model with the one retry. Ids are stored in photo_ai_queue.last_rule.
export const RULE_WORDS = {
  'bad answer': 'answer only in the given JSON format',
  'bad side': 'side must be one of the listed choices',
  'bad stage': 'stage must be one of the listed choices',
  'unknown tag': 'use only tags from the list',
  'digits': 'never write a digit',
  'number word': 'never write a number as a word',
  'banned word': 'never use the two words the rules forbid',
  'person': 'call anyone in the photo a worker and never describe who they are',
  'money': 'never mention prices or money',
  'quoted text': 'no quotation marks and no text read from the photo',
  'capital letter': 'only the first letter may be a capital, so no names or text from the photo',
  'too short': 'write one full sentence',
  'too long': 'use at most twenty-five words',
  'more than one sentence': 'write exactly one sentence',
  'side named': 'name a side of the house only when you chose that side',
  'cut off': 'finish the answer',
  'odd character': 'use only plain letters, spaces, commas, apostrophes and hyphens, and end with one full stop',
  'street name': 'never write a street name or any other name; say the street or the road',
  'instruction': 'describe only what the photo shows and never speak to the reader',
  'job detail': 'never write a name, a street, or any words from signs, papers or labels',
  'copied text': 'never say what a sign, truck, paper or label reads, says or is named; just name the thing',
  'name': 'never write a family, household or residence, or a title such as mister; say the house',
  'first word': 'start the sentence with a, an or the, or with the thing the photo shows, never with an order',
  'unknown word': 'use only plain everyday words for what the photo shows: never a name of a person, business, ' +
                  'street or place, never words read off the photo, and call a tree just a tree',
  'too many tags': 'use at most twelve tags'
};

// ---- numbers as words (sql/gen.mjs writes the same lists into the database and its CHECK) ----
// A word made only of these parts, with an optional s / th / ths ('fortytwo', 'twentyone', 'tenths', 'ones', 'fourth')
// is a number; so is any word holding one of NUMBER_LONG ('fortyish', 'sevenfold'). The short parts (one, ten,
// four, ...) count only as whole parts, since they sit inside many plain words (stone, often, height). A word spelt
// out with hyphens ('s-e-v-e-n') is read joined up as well. Both misspellings fourty and ninty count.
export const NUMBER_PARTS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
  'thirty', 'forty', 'fourty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'ninty', 'hundred', 'thousand',
  'million', 'billion', 'trillion', 'dozen', 'first', 'second', 'third', 'fifth', 'eighth', 'ninth', 'twelfth',
  'twentieth', 'thirtieth', 'fortieth', 'fiftieth', 'sixtieth', 'seventieth', 'eightieth', 'ninetieth', 'twice',
  'thrice'];
export const NUMBER_LONG = ['three', 'seven', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fourty', 'fifty', 'sixty', 'seventy', 'eighty',
  'ninety', 'ninty', 'hundred', 'thousand', 'million', 'billion', 'trillion'];
// the same two patterns in the form both JS and the database (POSIX ARE) read alike
export const NUMBER_FULL_SRC = '^(?:' + NUMBER_PARTS.join('|') + ')+(?:s|th|ths)?$';
export const NUMBER_LONG_SRC = '(?:' + NUMBER_LONG.join('|') + ')';
const NUMBER_FULL_RE = new RegExp(NUMBER_FULL_SRC), NUMBER_LONG_RE = new RegExp(NUMBER_LONG_SRC);
// true when a text writes a number as a word (it reads the text as given: filterAnswer passes the final string).
// Three readings: each word; each run between spaces and stops with what is inside it joined ('s-e-v-e-n'); and each
// two neighbouring runs joined ('s even' -> seven: both halves are plain words). A possessive stays inside its run
// ("the house's even slope" -> 'houses' + 'even'), so it is not read as a split number.
export function numberWordIn(text) {
  const t = String(text || '').toLowerCase();
  for (const w of t.split(/[^a-z]+/)) if (w && (NUMBER_FULL_RE.test(w) || NUMBER_LONG_RE.test(w))) return true;
  const runs = t.split(/[\s,.!?;:]+/).map(tok => tok.replace(/[^a-z]+/g, '')).filter(Boolean);
  for (const j of runs) if (NUMBER_FULL_RE.test(j)) return true;
  for (let i = 0; i + 1 < runs.length; i++) if (NUMBER_FULL_RE.test(runs[i] + runs[i + 1])) return true;
  return false;
}

// ---- word lists, shared with the database (sql/gen.mjs writes them into photo_ai_words()) ----
// Street-type words: one that follows a word outside its allowed list reads as a street name ("maple avenue",
// "oak st", "birch way") and is refused. The sentence shape forces lowercase, so a capital never gives a copied name
// away; and the job-detail check in the database knows only the photo's own job, not the street on a sign two doors
// down or a cross street.
// - The STRONG street types (street, avenue, road, drive, lane, court, boulevard, parkway, pike, highway and their
//   abbreviations) may follow only a small linking word or a surface word (STREET_STRONG_OK: "the street", "a gravel
//   drive", "a paved road", "the side street", "a back lane", "a basketball court", "a neighborhood street", "a city
//   street"). Never a tag word, a colour or a terrain word: "valley drive", "ridge road", "water street", "green
//   court", "stone court", "brick lane", "red road", "front street" are among the commonest street names there are.
//   Only "street" before sign, light, lamp, corner, view or side, after a colour or a few plain words, is a plain
//   noun ("a green street sign"; "the oak street sign" still names a street): excusedAt().
// - way, place, circle, terrace and trail may follow a wider list (STREET_OK: tag words, linking words and plain
//   adjectives), so "the way", "in place", "a long way", "a stone terrace" and "a chalk circle" pass - but not a
//   colour or a terrain word ("ridge way", "valley circle", "green way"), and a name-like adjective (old, new,
//   country, town, city, upper, lower, big, little, side, long, stone, brick) only with a determiner before it:
//   "an old trail" and "a stone terrace" pass, "on old trail" and "at country place" are street names.
export const STREET_STRONG = ['street', 'avenue', 'road', 'drive', 'lane', 'court', 'boulevard', 'parkway', 'pike',
  'highway', 'st', 'ave', 'rd', 'ln', 'blvd', 'pkwy', 'hwy', 'dr', 'ct'];
export const STREET_WORDS = STREET_STRONG.concat(['way', 'place', 'circle', 'terrace', 'trail', 'pl', 'cir', 'trl', 'ter']);
// Words that introduce text copied off a sign, a truck, a paper or a label ("a sign reading ...", "a truck lettered
// ...", "a paper that says ...", "a truck with lettering for ..."): the copied words themselves are lowercase and may
// be any name at all, so the words that bring them in are refused instead, in both layers.
export const COPY_WORDS = ['read', 'reading', 'reads', 'said', 'says', 'saying', 'lettered', 'lettering', 'labeled',
  'labelled', 'named', 'titled', 'printed', 'spelled', 'written', 'marked'];
// Words that bring in a person's or a family's name ("the ... family", "mr ...", "the ... residence"), in both layers.
export const NAME_WORDS = ['family', 'families', 'household', 'residence', 'mr', 'mrs', 'ms', 'miss', 'mister'];
const LINK_WORDS = ['a', 'an', 'the', 'this', 'that', 'these', 'those', 'its', 'their', 'of', 'on', 'in', 'at', 'by',
  'to', 'from', 'near', 'along', 'across', 'over', 'under', 'beside', 'behind', 'toward', 'towards', 'down', 'up',
  'into', 'onto', 'past', 'and', 'or', 'with', 'without', 'for', 'above', 'below', 'around', 'through', 'between',
  'beyond', 'off', 'out', 'inside', 'outside', 'upon', 'against', 'beneath', 'about', 'some', 'several', 'each',
  'both', 'other', 'another', 'same', 'few', 'more', 'most', 'also', 'very', 'just', 'while', 'where', 'which',
  'what', 'when', 'as', 'is', 'are', 'was', 'be', 'been', 'being', 'has', 'have', 'it', 'there', 'than', 'then',
  'so', 'not', 'no', 'partly', 'partially', 'mostly', 'fully', 'still', 'only'];
const STREET_ADJ = ['paved', 'gravel', 'dirt', 'concrete', 'asphalt', 'private', 'public', 'residential', 'quiet',
  'busy', 'wet', 'dry', 'snowy', 'icy', 'narrow', 'wide', 'long', 'short', 'curved', 'steep', 'sloped', 'empty',
  'shared', 'nearby', 'neighboring', 'neighbouring', 'adjacent', 'circular', 'round', 'half', 'wooden', 'muddy',
  'cobblestone', 'winding', 'country', 'rural', 'city', 'town', 'dead', 'basketball', 'tennis', 'hard', 'gravelled',
  'brick', 'stone', 'cracked', 'new', 'old', 'sloping', 'uphill', 'downhill', 'side', 'back', 'front',
  // before way, place, circle, terrace, trail: "a chalk circle", "a small circle", "part way", "a rooftop terrace",
  // "an upper terrace", "a rust trail", "a mud trail"
  'chalk', 'small', 'large', 'little', 'big', 'part', 'rooftop', 'upper', 'lower', 'rust', 'mud'];
// More plain description words (they join VOCAB below with the rest of api/_describe_words.js).
const PLAIN_EXTRA = ['roofs', 'roofing', 'roofline', 'home', 'homes', 'building', 'buildings', 'walls', 'sides',
  'upper', 'lower', 'left', 'right', 'north', 'south', 'east', 'west', 'ridges', 'valleys', 'gable', 'gables',
  'eave', 'eaves', 'dormer', 'dormers', 'slope', 'slopes', 'pitch', 'edge', 'edges', 'corner', 'corners', 'peak',
  'line', 'lines', 'area', 'section', 'sections', 'part', 'parts', 'view', 'pair', 'little', 'large', 'small',
  'tall', 'high', 'open', 'closed', 'finished', 'worn', 'damaged', 'broken', 'rusted', 'rusty', 'stained',
  'faded', 'dirty', 'clean', 'bare', 'covered', 'light', 'dark', 'pale', 'bright', 'color', 'colour', 'colors',
  'colours', 'gray', 'beige', 'cream', 'yellow', 'orange', 'gold', 'silver', 'copper', 'charcoal', 'wooden',
  'steel', 'iron', 'plastic', 'rubber', 'tree', 'trees', 'branch', 'branches', 'leaves', 'grass', 'lawn',
  'garden', 'bush', 'bushes', 'shrub', 'shrubs', 'hedge', 'fence', 'gate', 'driveway', 'sidewalk', 'walkway',
  'path', 'patio', 'steps', 'stairs', 'railing', 'rail', 'post', 'posts', 'column', 'columns', 'doors',
  'windows', 'frames', 'screen', 'sill', 'shutters', 'barn', 'carport', 'fireplace', 'vents', 'pipes', 'cable',
  'cables', 'wire', 'wires', 'lights', 'sign', 'mailbox', 'truck', 'trailer', 'nails', 'bundle', 'bundles',
  'pallet', 'sheet', 'sheets', 'boards', 'panel', 'panels', 'piece', 'pieces', 'snow', 'rain', 'cloud', 'clouds',
  'sunny', 'cloudy', 'morning', 'evening', 'room', 'kitchen', 'bathroom', 'bedroom', 'basement', 'floor',
  'floors', 'stain', 'mold', 'moss', 'lichen', 'algae', 'rust', 'crack', 'cracks', 'hole', 'holes', 'patch',
  'patches', 'repair', 'repairs', 'replacement', 'install', 'installed', 'installation', 'inspection', 'work',
  'workers', 'crew', 'site', 'jobsite', 'photo', 'picture', 'paperwork', 'paper', 'papers', 'form', 'forms',
  'labels', 'samples', 'phone', 'table', 'desk', 'laptop', 'park', 'parked', 'pond', 'lake', 'hill', 'hills',
  'woods', 'field', 'shingle', 'gutters', 'downspouts'];
const TAG_PARTS = [...new Set(ALL_TAGS.flatMap(t => t.split('_')))].filter(w => /^[a-z]+$/.test(w));
const uniq = a => [...new Set(a)];
// the only words a strong street type may follow (besides LINK_WORDS): what a road or a court is made of or like.
// basketball and tennis: a court in a back yard
const STREET_SURFACE = ['paved', 'gravel', 'dirt', 'concrete', 'asphalt', 'private', 'public', 'residential', 'quiet',
  'busy', 'wet', 'narrow', 'wide', 'long', 'short', 'curved', 'steep', 'empty', 'shared', 'nearby', 'adjacent', 'side',
  'back', 'basketball', 'tennis', 'neighborhood', 'neighbourhood', 'city', 'suburban', 'snowy', 'icy', 'dry'];
export const STREET_STRONG_OK = uniq(LINK_WORDS.concat(STREET_SURFACE)).sort();
// colours and terrain words: never before any street type ("green way", "ridge way", "valley circle")
const NAME_LIKE = new Set(TAG_GROUPS.colour.concat(['valley', 'ridge']));
export const STREET_OK = uniq(TAG_PARTS.concat(LINK_WORDS, STREET_ADJ)).filter(w => !NAME_LIKE.has(w)).sort();
export const LINK = uniq(LINK_WORDS).sort();
// the words that may stand right before a noun as its determiner ("a", "the", "its", "some", ...)
export const DETERMINERS = ['a', 'an', 'another', 'any', 'both', 'each', 'its', 'no', 'other', 'several', 'some', 'that',
  'the', 'their', 'these', 'this', 'those'];
// way, place, circle, terrace, trail after one of these name-like adjectives: only with a determiner before it
// ("an old trail", "a long way", "a stone terrace"); "on old trail", "at country place", "for town place" are names
export const STREET_NEED_DET = ['big', 'brick', 'city', 'country', 'little', 'long', 'lower', 'new', 'old', 'side',
  'stone', 'town', 'upper'];

// ---- words that are plain in ONE place only (both layers: excusedAt() here, the same lists in the database) ----
// - 'faces' right before a determiner or a direction is a verb ("a door that faces the street"); anywhere else it is
//   a person word (their faces). The table CHECK reads it the same way (sql/gen.mjs writes a lookahead from FACES_NEXT).
// - 'marked with' then chalk, paint, tape, ... or a determiner (colours may come between) is how roofers mark hail
//   ("hail hits marked with chalk"); any other 'marked' brings in copied text ("a box marked fragile").
// - 'printed' right before a paper word is the paper ("a printed document"), never what it says.
// - 'street' right before sign, light, lamp, corner, view or side, after a colour or a few plain words, is a plain
//   noun ("a green street sign"); "the oak street sign" still names a street.
export const FACES_NEXT = ['a', 'an', 'away', 'east', 'into', 'its', 'north', 'onto', 'out', 'over', 'south', 'the',
  'their', 'this', 'toward', 'towards', 'west'];
export const COLOUR_WORDS = uniq(TAG_GROUPS.colour.concat(['gray', 'yellow', 'orange', 'pink', 'purple', 'silver', 'gold',
  'bright', 'light', 'dark', 'pale'])).sort();
export const MARK_WITH_OK = ['arrow', 'arrows', 'chalk', 'circle', 'circles', 'dot', 'dots', 'flag', 'flags', 'line',
  'lines', 'marker', 'markers', 'paint', 'spray', 'tape'];
export const PAPER_WORDS = ['agreement', 'agreements', 'booklet', 'booklets', 'brochure', 'brochures', 'calendar',
  'calendars', 'card', 'cards', 'catalog', 'catalogs', 'catalogue', 'catalogues', 'certificate', 'certificates', 'chart',
  'charts', 'checklist', 'checklists', 'contract', 'contracts', 'diagram', 'diagrams', 'document', 'documents', 'drawing',
  'drawings', 'flyer', 'flyers', 'form', 'forms', 'image', 'images', 'label', 'labels', 'manual', 'manuals', 'map', 'maps',
  'packet', 'packets', 'page', 'pages', 'pamphlet', 'pamphlets', 'paper', 'papers', 'paperwork', 'permit', 'permits',
  'photo', 'photos', 'picture', 'pictures', 'plan', 'plans', 'report', 'reports', 'schedule', 'schedules', 'sheet',
  'sheets', 'sticker', 'stickers', 'warranties', 'warranty'];
export const STREET_NEXT = ['corner', 'corners', 'lamp', 'lamps', 'light', 'lights', 'side', 'sign', 'signs', 'view'];
export const STREET_SIGN_PREV = uniq(COLOUR_WORDS.concat(['bent', 'broken', 'damaged', 'faded', 'leaning', 'metal', 'small',
  'tall'])).sort();
// A sentence about a sign, a logo or a banner: the word right after one of these pairs must be a determiner ("a sign
// for a roofing company", "the corner of the yard"); "a yard sign for brown roofing", "a logo of stone exteriors" and
// "a street sign at the corner of deer run" carry a name, in plain words, read off the photo (rule 'copied text').
export const SIGN_WORDS = ['banner', 'banners', 'logo', 'logos', 'sign', 'signs'];
export const SIGN_PAIRS = ['banner for', 'banner from', 'banner showing', 'banners for', 'banners from', 'banners showing',
  'corner of', 'logo for', 'logo from', 'logo of', 'logos for', 'logos from', 'logos of', 'sign for', 'sign from',
  'sign naming', 'sign showing', 'signs for', 'signs from', 'signs naming', 'signs showing'];
export const INSTRUCTION_WORDS = ['you', 'your', 'yours', 'yourself', 'yourselves', 'ignore', 'ignored', 'ignoring',
  'disregard', 'instruction', 'instructions', 'prompt', 'prompts', 'assistant', 'chatbot'];
// Who a person is: never written (call anyone in the photo a worker). The database has the same list.
export const PERSON_WORDS = ['man', 'men', 'woman', 'women', 'guy', 'guys', 'lady', 'ladies', 'boy', 'boys', 'girl',
  'girls', 'child', 'children', 'kid', 'kids', 'he', 'she', 'him', 'her', 'his', 'hers', 'face', 'faces', 'homeowner',
  'homeowners', 'owner', 'owners', 'customer', 'customers', 'client', 'clients'];
// THE ALLOW-LIST: every word of a stored description must be one of these (route and database). The plain words of
// api/_describe_words.js, the tag words, the small linking words and the adjectives above, and the full street words
// (street, road, lane, way, ...; never an abbreviation such as st or dr). The words of the other lists are taken out
// again, so a list can never let through what another one refuses.
const STREET_FULL = ['street', 'avenue', 'road', 'drive', 'lane', 'court', 'highway', 'way', 'place', 'circle', 'terrace', 'trail'];
export const DENY = uniq(DENY_WORDS.concat(INSTRUCTION_WORDS, PERSON_WORDS, COPY_WORDS, NAME_WORDS)).sort();
const DENY_SET = new Set(DENY);
export const VOCAB = uniq(WORDS.concat(TAG_PARTS, LINK_WORDS, STREET_ADJ, STREET_FULL, PLAIN_EXTRA))
  .filter(w => !DENY_SET.has(w) && !NUMBER_FULL_RE.test(w) && !NUMBER_LONG_RE.test(w) && !/insurance|retail/.test(w)).sort();
// the database's job-detail check uses the same list: a word from the photo's own job that is not a plain word
export const PLAIN_WORDS = VOCAB;
// a sentence may not start with one of these (a bare verb reads as an order: "Reveal the ...", "Install ...")
export { FIRST_NO };
// ... nor with any verb (also one that is a noun or an adjective too: use, repair, cover, clean, ...) followed by one
// of these: "Use this photo as evidence ...", "Repair the whole roof ...", "Clean the gutters ..." are orders. 'that'
// and 'all' are left out: after a noun they start a plain description ("Damage that extends across ...", "Water all
// over the attic floor") - measured on the false-positive sentences, 5 Dec
export const FIRST_VERBS = VERB_BASE;
export const FIRST_DET = ['the', 'this', 'these', 'those', 'a', 'an', 'its', 'their', 'some', 'each'];
const STREET_SET = new Set(STREET_WORDS), STREET_OK_SET = new Set(STREET_OK), INSTR_SET = new Set(INSTRUCTION_WORDS);
const STRONG_SET = new Set(STREET_STRONG), STRONG_OK_SET = new Set(STREET_STRONG_OK);
const COPY_SET = new Set(COPY_WORDS), NAME_SET = new Set(NAME_WORDS), PERSON_SET = new Set(PERSON_WORDS);
const VOCAB_SET = new Set(VOCAB), FIRST_NO_SET = new Set(FIRST_NO);
const FIRST_VERB_SET = new Set(FIRST_VERBS), FIRST_DET_SET = new Set(FIRST_DET);
const LINK_SET = new Set(LINK), DET_SET = new Set(DETERMINERS), NEED_DET_SET = new Set(STREET_NEED_DET);
const FACES_NEXT_SET = new Set(FACES_NEXT), COLOUR_SET = new Set(COLOUR_WORDS), MARK_WITH_SET = new Set(MARK_WITH_OK);
const PAPER_SET = new Set(PAPER_WORDS), STREET_NEXT_SET = new Set(STREET_NEXT), STREET_SIGN_PREV_SET = new Set(STREET_SIGN_PREV);
const SIGN_WORD_SET = new Set(SIGN_WORDS), SIGN_PAIR_SET = new Set(SIGN_PAIRS);

// the words of a text, lowercase a-z only, in order (the database's photo_ai_split() does the same)
export function wordsOf(text) {
  const s = String(text || '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  return s ? s.split(' ') : [];
}
// Insurance / Retail in the letters alone: NFKC first (full-width letters), then every non a-z character
// dropped, so 'insur-ance', 're tail', soft hyphens and zero-width spaces cannot hide the word.
export function hasBannedWord(text) {
  const flat = String(text || '').normalize('NFKC').toLowerCase().replace(/[^a-z]/g, '');
  return /insurance|retail/.test(flat);
}
// A word that is plain in this one place (the database's photo_ai_excused() reads the same lists the same way):
// 'faces' before a determiner or a direction, not first and not after an article ("a door that faces the street"); 'marked with' then, past colours and determiners,
// a marking word ("marked with white chalk"); 'printed' with a paper word next or one after ("a printed roof
// report"); 'street' between a colour or a few plain words and sign, light, lamp, corner, view or side ("a green
// street sign"). Anywhere else these stay what their list says: a person word, copied text, a street name.
export function excusedAt(ws, i) {
  const w = ws[i];
  // 'faces' as a verb: something before it that is not an article or a possessive ('their faces', 'the faces'; 'that'
  // is the relative pronoun of 'a door that faces ...'), a determiner or a direction after it
  if (w === 'faces') return i > 0 && (ws[i - 1] === 'that' || !DET_SET.has(ws[i - 1])) && FACES_NEXT_SET.has(ws[i + 1]);
  if (w === 'marked') {
    if (ws[i + 1] !== 'with') return false;
    let j = i + 2;
    while (j < ws.length && (COLOUR_SET.has(ws[j]) || DET_SET.has(ws[j]))) j++;
    return MARK_WITH_SET.has(ws[j]);
  }
  if (w === 'printed') return PAPER_SET.has(ws[i + 1]) || PAPER_SET.has(ws[i + 2]);
  if (w === 'street') return i > 0 && STREET_NEXT_SET.has(ws[i + 1]) && STREET_SIGN_PREV_SET.has(ws[i - 1]);
  return false;
}
// 'maple avenue', 'valley drive', 'ridge way', 'on old trail' -> true;
// 'the street', 'a gravel drive', 'a stone terrace', 'an old trail', 'a green street sign' -> false
export function streetNameIn(words) {
  for (let i = 1; i < words.length; i++) {
    if (!STREET_SET.has(words[i]) || excusedAt(words, i)) continue;
    if (STRONG_SET.has(words[i])) {
      if (!STRONG_OK_SET.has(words[i - 1])) return true;
      continue;
    }
    if (!STREET_OK_SET.has(words[i - 1])) return true;
    // the adjectives right before it (street_ok words that are not linking words): one of them name-like (old,
    // country, stone, ...) and no determiner before them -> a name ("on old trail", "at country place")
    let j = i - 1, need = false;
    while (j >= 0 && STREET_OK_SET.has(words[j]) && !LINK_SET.has(words[j])) { if (NEED_DET_SET.has(words[j])) need = true; j--; }
    if (need && !(j >= 0 && DET_SET.has(words[j]))) return true;
  }
  return false;
}
// In a sentence about a sign, a logo or a banner: 'sign for', 'logo of', 'corner of', ... followed by anything but a
// determiner -> the words after it are read off the photo ("a yard sign for brown roofing", "the corner of deer run")
export function signNameIn(ws) {
  if (!ws.some(w => SIGN_WORD_SET.has(w))) return false;
  for (let i = 0; i + 1 < ws.length; i++) {
    if (SIGN_PAIR_SET.has(ws[i] + ' ' + ws[i + 1]) && !DET_SET.has(ws[i + 2])) return true;
  }
  return false;
}
// the checks on the words of the final text (wordsOf), in the route and, by the same lists, in the database
export const personIn = ws => ws.some((w, i) => PERSON_SET.has(w) && !excusedAt(ws, i));
export const copiedIn = ws => ws.some((w, i) => COPY_SET.has(w) && !excusedAt(ws, i));
export const firstWordBad = ws => ws.length > 0 &&
  (FIRST_NO_SET.has(ws[0]) || (ws.length > 1 && FIRST_VERB_SET.has(ws[0]) && FIRST_DET_SET.has(ws[1])));
export const unknownWords = ws => ws.filter((w, i) => !VOCAB_SET.has(w) && !excusedAt(ws, i));
const MONEY = new RegExp('[$' + String.fromCharCode(0x20AC, 0xA3) + ']|\\bprice|\\bcost|\\bdollars?\\b|\\bcents?\\b', 'i');
const QUOTES = new RegExp('[' + String.fromCharCode(0x22, 0x201C, 0x201D, 0x201E, 0xAB, 0xBB) + ']');
const DIGITS = /\p{N}/u;     // every numeral: digits in any script, superscripts, circled, Roman, fractions
const SIDE_WORDS = /\b(front|back|rear)\b/i;
const TAG_SET = new Set(TAGS);
// side, stage and tags are compared without regard to case and stored lowercase ('Front' -> 'front')
const low = v => (typeof v === 'string' ? v.trim().toLowerCase() : v);

// Checks one parsed answer {side, stage, tags, description}. Returns {ok, description, tags} or {ok:false, rule}.
export function filterAnswer(ans) {
  if (!ans || typeof ans !== 'object' || Array.isArray(ans)) return { ok: false, rule: 'bad answer' };
  const { description } = ans;
  const side = low(ans.side), stage = low(ans.stage), tags = ans.tags;
  if (typeof side !== 'string' || !SIDES.includes(side)) return { ok: false, rule: 'bad side' };
  if (typeof stage !== 'string' || !STAGES.includes(stage)) return { ok: false, rule: 'bad stage' };
  if (!Array.isArray(tags) || typeof description !== 'string') return { ok: false, rule: 'bad answer' };
  const clean = [];
  for (const t0 of tags) {
    const t = low(t0);
    if (typeof t !== 'string' || !TAG_SET.has(t)) return { ok: false, rule: 'unknown tag' };
    if (!clean.includes(t)) clean.push(t);
  }
  if (/[\r\n]/.test(description.trim())) return { ok: false, rule: 'more than one sentence' };
  // The final string first - NFKC (full-width letters and the long s become plain ones), spaces collapsed, a capital
  // only for a plain a-z first letter, the full stop - and every check below reads THAT string, the one that would
  // be stored. (Checking first and changing the text afterwards once let 'U+017Feven' through as "Seven", and a
  // dotless i through as "Insurance".)
  let d = description.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (/^[a-z]/.test(d)) d = d.charAt(0).toUpperCase() + d.slice(1);
  if (!/[.]$/.test(d)) d += '.';
  const body = d.replace(/[.]$/, '');
  if (/[.!?]/.test(body)) return { ok: false, rule: 'more than one sentence' };
  // a numeral as the model wrote it too: NFKC turns some into letters (a Roman twelve into XII)
  if (DIGITS.test(description) || DIGITS.test(d)) return { ok: false, rule: 'digits' };
  if (hasBannedWord(d)) return { ok: false, rule: 'banned word' };
  if (numberWordIn(d)) return { ok: false, rule: 'number word' };
  if (personIn(wordsOf(d))) return { ok: false, rule: 'person' };
  if (MONEY.test(d)) return { ok: false, rule: 'money' };
  if (QUOTES.test(d)) return { ok: false, rule: 'quoted text' };
  if (d.length > 1 && /[A-Z]/.test(d.slice(1))) return { ok: false, rule: 'capital letter' };
  // the one shape that may be stored (the database checks the same regex): this alone keeps out every
  // non-ASCII letter, look-alike, numeral and invisible character, with or without the schema pattern
  if (!STORED_RE.test(d)) return { ok: false, rule: 'odd character' };
  const ws = wordsOf(d);
  if (ws.some(w => INSTR_SET.has(w))) return { ok: false, rule: 'instruction' };
  if (streetNameIn(ws)) return { ok: false, rule: 'street name' };
  if (copiedIn(ws)) return { ok: false, rule: 'copied text' };
  if (ws.some(w => NAME_SET.has(w))) return { ok: false, rule: 'name' };
  if (firstWordBad(ws)) return { ok: false, rule: 'first word' };
  if (unknownWords(ws).length) return { ok: false, rule: 'unknown word' };
  // after the allow-list: a name that is not a plain word ("a sign for vorlan") is still an unknown word
  if (signNameIn(ws)) return { ok: false, rule: 'copied text' };
  const words = body.split(' ').filter(Boolean).length;
  if (words < 3) return { ok: false, rule: 'too short' };
  if (words > 30 || d.length > 220) return { ok: false, rule: 'too long' };
  if (side === 'side_unknown' && SIDE_WORDS.test(d)) return { ok: false, rule: 'side named' };
  const stored = [];
  if (side !== 'side_unknown') stored.push(side);
  if (stage !== 'stage_unknown') stored.push(stage);
  for (const t of clean) if (!stored.includes(t)) stored.push(t);
  return { ok: true, description: d, tags: stored.slice(0, MAX_TAGS) };
}

// One Messages API reply (or a batch result's message) -> {ok, description, tags} | {ok:false, rule, retry}
export function judgeMessage(msg) {
  if (!msg || typeof msg !== 'object') return { ok: false, rule: 'bad answer', retry: true };
  if (msg.stop_reason === 'refusal') return { ok: false, rule: 'refused', retry: false };
  if (msg.stop_reason === 'max_tokens') return { ok: false, rule: 'cut off', retry: true };
  const text = (Array.isArray(msg.content) ? msg.content : [])
    .filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('');
  let ans;
  try { ans = JSON.parse(text); } catch (e) { return { ok: false, rule: 'bad answer', retry: true }; }
  const f = filterAnswer(ans);
  return f.ok ? f : { ok: false, rule: f.rule, retry: true };
}

// One line of a batch's results JSONL -> {custom_id, kind, ok, ..., usage}
//   invalid request (the request must be changed before it is sent again): final for that photo, no resend -
//     unless collectAll finds many in one batch, which means the request is wrong, not the photo
//   any other error (overloaded, api_error, ...), expired, canceled: not billed and safe to send again as it
//     was, so 'release' - the photo goes back with no try used (counted, with a growing wait)
export function judgeLine(obj) {
  const r = obj && obj.result;
  const kind = r && r.type;
  if (kind === 'succeeded') {
    const m = r.message || {};
    return Object.assign({ custom_id: obj.custom_id, kind, usage: m.usage || null }, judgeMessage(m));
  }
  if (kind === 'errored') {
    const e = r.error || {};
    const type = String((e.error && e.error.type) || e.type || 'error');   // both shapes seen in the docs
    if (/invalid_request/.test(type)) return { custom_id: obj.custom_id, kind, errType: type, ok: false, rule: 'request error', retry: false };
    return { custom_id: obj.custom_id, kind, errType: type, ok: false, rule: 'server error', release: true };
  }
  if (kind === 'expired' || kind === 'canceled') return { custom_id: obj.custom_id, kind, ok: false, rule: kind, release: true };
  return { custom_id: obj && obj.custom_id, kind: 'unknown', ok: false, rule: 'no result', retry: true };
}

// ---------------------------------------------------------------- money ----------------------------

export function usageCost(model, u, batch) {
  const p = PRICES[model];
  if (!p || !u) return 0;
  const inTok = (u.input_tokens || 0) + 1.25 * (u.cache_creation_input_tokens || 0) + 0.1 * (u.cache_read_input_tokens || 0);
  return (batch ? BATCH_RATE : 1) * (inTok * p.in + (u.output_tokens || 0) * p.out) / 1e6;
}

// Visual tokens for an image (vision docs: ceil(w/28) x ceil(h/28), long edge capped at 2576 px and
// 4784 tokens; larger images are scaled down by the API first).
export function imageTokens(w, h) {
  if (!w || !h) return 1600;
  let s = Math.min(1, 2576 / Math.max(w, h));
  let ww = Math.max(1, Math.round(w * s)), hh = Math.max(1, Math.round(h * s));
  let t = Math.ceil(ww / 28) * Math.ceil(hh / 28);
  let k = Math.sqrt(4784 / t);
  while (t > 4784) {
    const w2 = Math.max(1, Math.floor(ww * k)), h2 = Math.max(1, Math.floor(hh * k));
    t = Math.ceil(w2 / 28) * Math.ceil(h2 / 28);
    k *= 0.99;
  }
  return t;
}

export function requestCost(state, img) {
  const p = PRICES[state.model];
  const inTok = img.tokens + CFG.textTokensGuess;
  const maxOut = CFG.maxTokens[state.thinking] || 1024;
  return {
    in_tokens: inTok,
    typical_usd: BATCH_RATE * (inTok * p.in + CFG.outputTokensGuess * p.out) / 1e6,
    worst_usd: BATCH_RATE * (inTok * p.in + maxOut * p.out) / 1e6
  };
}

// ---------------------------------------------------------------- images ---------------------------

const SOF = new Set([0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF]);

export function sniff(buf) {
  if (buf && buf.length > 3 && buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'image/jpeg';
  if (buf && buf.length > 8 && buf.readUInt32BE(0) === 0x89504E47 && buf.readUInt32BE(4) === 0x0D0A1A0A) return 'image/png';
  return null;
}

// Walks a JPEG's segments. Returns {segs:[{m, start, end}], scanEnds, eoi} or null when it is not a JPEG we understand.
function walkJpeg(buf) {
  if (!buf || buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
  const segs = [];
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xFF) return null;
    let m = buf[i + 1];
    while (m === 0xFF) { i++; m = buf[i + 1]; }
    if (m === undefined) return null;
    if (m === 0xD9) return { segs, eoi: i };
    if ((m >= 0xD0 && m <= 0xD7) || m === 0x01) { segs.push({ m, start: i, end: i + 2 }); i += 2; continue; }
    if (i + 4 > buf.length) return null;
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return null;
    const seg = { m, start: i, end: i + 2 + len };
    i += 2 + len;
    if (m === 0xDA) {   // scan: entropy-coded data runs to the next marker that is not a stuffed byte or a restart
      let j = i;
      while (j + 1 < buf.length) {
        if (buf[j] === 0xFF) {
          const n = buf[j + 1];
          if (n === 0x00 || (n >= 0xD0 && n <= 0xD7)) { j += 2; continue; }
          if (n === 0xFF) { j += 1; continue; }
          break;
        }
        j++;
      }
      seg.end = j;
      i = j;
    }
    segs.push(seg);
  }
  return null;   // no end-of-image marker
}

// EXIF orientation (1-8) from a JPEG's APP1 Exif block, or 1.
function exifOrientation(buf, seg) {
  const s = seg.start + 4;
  if (seg.end - s < 14 || buf.toString('latin1', s, s + 6) !== 'Exif\0\0') return 1;
  const t = s + 6;
  const bo = buf.toString('latin1', t, t + 2);
  const le = bo === 'II';
  if (!le && bo !== 'MM') return 1;
  const u16 = o => (o + 2 <= seg.end ? (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o)) : 0);
  const u32 = o => (o + 4 <= seg.end ? (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o)) : 0);
  const ifd = t + u32(t + 4);
  const n = u16(ifd);
  for (let k = 0; k < n && k < 200; k++) {
    const e = ifd + 2 + 12 * k;
    if (e + 12 > seg.end) break;
    if (u16(e) === 0x0112) {
      const v = u16(e + 8);
      return v >= 1 && v <= 8 ? v : 1;
    }
  }
  return 1;
}

export function jpegInfo(buf) {
  const w = walkJpeg(buf);
  if (!w) return null;
  let width = 0, height = 0, orientation = 1;
  for (const s of w.segs) {
    if (SOF.has(s.m) && !width) { height = buf.readUInt16BE(s.start + 5); width = buf.readUInt16BE(s.start + 7); }
    if (s.m === 0xE1 && orientation === 1) orientation = exifOrientation(buf, s);
  }
  return { width, height, orientation };
}

// A 32-byte APP1 holding only the orientation tag (no GPS, no camera, no dates).
function orientationApp1(o) {
  const b = Buffer.alloc(36);
  b.writeUInt16BE(0xFFE1, 0); b.writeUInt16BE(34, 2);
  b.write('Exif\0\0', 4, 'latin1');
  b.write('MM', 10, 'latin1'); b.writeUInt16BE(42, 12); b.writeUInt32BE(8, 14);
  b.writeUInt16BE(1, 18);                                     // one IFD entry
  b.writeUInt16BE(0x0112, 20); b.writeUInt16BE(3, 22); b.writeUInt32BE(1, 24); b.writeUInt16BE(o, 28);
  b.writeUInt32BE(0, 32);                                     // no next IFD
  return b;
}

// The segments that may leave, by kind. Everything else is dropped: APP1 (EXIF incl. GPS, XMP), other APP2
// (MPF), APP3-APP15 (APP13 = IPTC), COM, unknown markers, and every byte after EOI.
const JPEG_TABLES = new Set([0xC4 /* DHT */, 0xCC /* DAC */, 0xDB /* DQT */, 0xDC /* DNL */, 0xDD /* DRI */]);
function jpegKind(buf, s) {
  const m = s.m;
  if (m === 0xE0) return buf.toString('latin1', s.start + 4, s.start + 9) === 'JFIF\0' && s.end - s.start >= 18 ? 'jfif' : null;
  if (m === 0xE2) return buf.toString('latin1', s.start + 4, s.start + 16) === 'ICC_PROFILE\0' ? 'icc' : null;
  // APP14 'Adobe': 12 fixed bytes (version, flags, colour transform) a CMYK or YCCK JPEG needs to decode in the
  // right colours; exactly that length, so it can carry nothing else
  if (m === 0xEE) return s.end - s.start === 16 && buf.toString('latin1', s.start + 4, s.start + 9) === 'Adobe' ? 'adobe' : null;
  if (JPEG_TABLES.has(m)) return 'table';
  if (SOF.has(m)) return 'frame';
  if (m === 0xDA) return 'scan';
  if (m >= 0xD0 && m <= 0xD7) return 'restart';
  return null;
}
// The JFIF header with its optional thumbnail dropped: identifier, version, units and density, thumbnail 0 x 0.
function jfifHeader(buf, s) {
  const b = Buffer.alloc(18);
  b.writeUInt16BE(0xFFE0, 0); b.writeUInt16BE(16, 2);
  buf.copy(b, 4, s.start + 4, s.start + 16);   // 'JFIF\0', version (2), units (1), x density (2), y density (2)
  b[16] = 0; b[17] = 0;
  return b;
}

// The APP2 ICC_PROFILE segments are kept only when, together, they are a real colour profile: chunks 1..n in
// order, the profile's own size field equal to its bytes, and 'acsp' at offset 36 (the ICC signature). Anything
// else under that label (a review found text with coordinates riding in a fake one) is dropped with the rest.
function iccValid(buf, segs) {
  const parts = segs.filter(s => jpegKind(buf, s) === 'icc');
  if (!parts.length) return true;
  const count = buf[parts[0].start + 17];
  if (count !== parts.length) return false;
  const data = [];
  for (let k = 0; k < parts.length; k++) {
    const s = parts[k];
    if (s.end - s.start < 19 || buf[s.start + 16] !== k + 1 || buf[s.start + 17] !== count) return false;
    data.push(buf.subarray(s.start + 18, s.end));
  }
  const p = Buffer.concat(data);
  return p.length >= 132 && p.readUInt32BE(0) === p.length && p.toString('latin1', 36, 40) === 'acsp';
}

// Keeps SOI, the JFIF header (no thumbnail), a real APP2 ICC_PROFILE, tables, frame, scans, EOI. No re-encode.
export function stripJpeg(buf) {
  const w = walkJpeg(buf);
  if (!w) return null;
  let orientation = 1;
  const out = [buf.subarray(0, 2)];
  let afterApp0 = 1;
  const keepIcc = iccValid(buf, w.segs);
  for (const s of w.segs) {
    if (s.m === 0xE1) { if (orientation === 1) orientation = exifOrientation(buf, s); continue; }
    const kind = jpegKind(buf, s);
    if (!kind || (kind === 'icc' && !keepIcc)) continue;
    out.push(kind === 'jfif' ? jfifHeader(buf, s) : buf.subarray(s.start, s.end));
    if (kind === 'jfif' && out.length === 2) afterApp0 = 2;
  }
  if (orientation !== 1) out.splice(afterApp0, 0, orientationApp1(orientation));
  out.push(Buffer.from([0xFF, 0xD9]));
  return { bytes: Buffer.concat(out), orientation };
}

// Only the chunks that draw the picture (no text, time, EXIF or other ancillary chunk). iCCP is dropped too: its
// profile name is up to 79 bytes of free text.
const PNG_KEEP = new Set(['IHDR', 'PLTE', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'IDAT', 'IEND']);

export function stripPng(buf) {
  if (sniff(buf) !== 'image/png') return null;
  const out = [buf.subarray(0, 8)];
  let i = 8, width = 0, height = 0, ended = false;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString('latin1', i + 4, i + 8);
    const end = i + 12 + len;
    if (end > buf.length) return null;
    if (type === 'IHDR') { width = buf.readUInt32BE(i + 8); height = buf.readUInt32BE(i + 12); }
    if (PNG_KEEP.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') { ended = true; break; }
  }
  if (!ended || !width) return null;
  return { bytes: Buffer.concat(out), width, height };
}

// looked for only inside the kept JFIF and ICC header segments (never in image data); four letters or more,
// so a binary colour profile cannot match by chance the way a three-letter word can
const META_TOKENS = ['Exif', 'xmpmeta', 'Photoshop 3.0', '8BIM'];

function isOrientationApp1(buf, s) {
  if (s.end - s.start !== 36) return false;
  const o = buf.readUInt16BE(s.start + 28);
  return o >= 2 && o <= 8 && buf.subarray(s.start, s.end).equals(orientationApp1(o));
}

// What metadata is still in bytes about to leave. Must be [] for anything sent (the gate checks this too).
// It checks STRUCTURE, never the image data: a JPEG may hold only the kinds stripJpeg keeps (and at most the
// exact 36-byte rotation block when a rotation was kept), ending at EOI; a PNG only the PNG_KEEP chunks, ending
// at IEND. Only the kept header segments that carry free bytes (JFIF, ICC) are also searched for metadata
// words. Entropy-coded scan data and IDAT are close to random, so a 3-letter search there matches by chance
// (about 1 photo in 100) and must never decide anything.
export function metadataLeaks(bytes, orientationKept) {
  const type = sniff(bytes);
  if (type === 'image/jpeg') {
    const w = walkJpeg(bytes);
    if (!w) return ['unreadable'];
    const found = [];
    if (w.eoi + 2 !== bytes.length) found.push('bytes after the image');
    if (!iccValid(bytes, w.segs)) found.push('ICC segment that is not a colour profile');
    let rot = 0;
    for (const s of w.segs) {
      if (s.m === 0xE1) {
        rot++;
        if (!orientationKept || rot > 1 || !isOrientationApp1(bytes, s)) found.push('APP1');
        continue;
      }
      const kind = jpegKind(bytes, s);
      if (!kind) { found.push('segment ' + s.m.toString(16).toUpperCase()); continue; }
      if (kind === 'jfif' && s.end - s.start !== 18) found.push('JFIF thumbnail');
      if (kind === 'jfif' || kind === 'icc') {
        const t = bytes.toString('latin1', s.start + 4, s.end);
        for (const k of META_TOKENS) if (t.includes(k)) found.push(k);
      }
    }
    return found;
  }
  if (type === 'image/png') {
    const found = [];
    let i = 8, ended = false;
    while (i + 12 <= bytes.length) {
      const len = bytes.readUInt32BE(i);
      const t = bytes.toString('latin1', i + 4, i + 8);
      const end = i + 12 + len;
      if (end > bytes.length) return ['unreadable'];
      if (!PNG_KEEP.has(t)) found.push('chunk ' + t.replace(/[^A-Za-z]/g, '?'));
      i = end;
      if (t === 'IEND') { ended = true; break; }
    }
    if (!ended) return ['unreadable'];
    if (i !== bytes.length) found.push('bytes after the image');
    return found;
  }
  return ['not a JPEG or PNG'];
}

// the length of n bytes written as base64
export const b64Length = n => 4 * Math.ceil(n / 3);

// Turns fetched bytes into what is sent: {media_type, b64, bytes, width, height, tokens, orientation}
export function prepareImage(raw) {
  const type = sniff(raw);
  if (type === 'image/jpeg') {
    const st = stripJpeg(raw);
    const info = st && jpegInfo(st.bytes);
    if (!st || !info || !info.width) return { ok: false, rule: 'unreadable image' };
    if (Math.max(info.width, info.height) > CFG.maxImageSide) return { ok: false, rule: 'image too big' };
    if (b64Length(st.bytes.length) > CFG.maxImageB64) return { ok: false, rule: 'image too big' };
    if (metadataLeaks(st.bytes, st.orientation !== 1).length) return { ok: false, rule: 'metadata left' };
    return { ok: true, media_type: type, b64: st.bytes.toString('base64'), bytes: st.bytes.length,
             width: info.width, height: info.height, orientation: st.orientation, tokens: imageTokens(info.width, info.height) };
  }
  if (type === 'image/png') {
    const st = stripPng(raw);
    if (!st) return { ok: false, rule: 'unreadable image' };
    if (Math.max(st.width, st.height) > CFG.maxImageSide) return { ok: false, rule: 'image too big' };
    if (b64Length(st.bytes.length) > CFG.maxImageB64) return { ok: false, rule: 'image too big' };
    if (metadataLeaks(st.bytes, false).length) return { ok: false, rule: 'metadata left' };
    return { ok: true, media_type: type, b64: st.bytes.toString('base64'), bytes: st.bytes.length,
             width: st.width, height: st.height, orientation: 1, tokens: imageTokens(st.width, st.height) };
  }
  return { ok: false, rule: 'unsupported image' };
}

// The CompanyCam CDN copy at a 1000 px long edge: only static.companycam.com/lambda/projects/..., only d changes.
export function cdnUrl(u) {
  let x;
  try { x = new URL(String(u)); } catch (e) { return null; }
  if (x.protocol !== 'https:' || x.hostname !== 'static.companycam.com' || !x.pathname.startsWith('/lambda/projects/')) return null;
  if (x.username || x.password || x.port) return null;
  const degrade = x.searchParams.get('degrade');
  x.search = '';
  x.searchParams.set('d', '1024x1024');
  if (degrade) x.searchParams.set('degrade', degrade);
  return x.toString();
}

// A Perch photo's display copy: projects/<job>/<name>.jpg, one level, never a folder below (orig/ holds the
// full-size original, which is never sent). Measured read-only 5 Dec: all 437 Perch storage paths are this shape.
export const STORAGE_PATH = /^projects\/[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9._-]{1,200}$/;
const ORIG_PATH = /^projects\/([A-Za-z0-9_-]{1,64})\/orig\/([A-Za-z0-9_-]{1,200})\.[A-Za-z0-9]{2,5}$/;

// Perch uploads two copies of each photo: the original as projects/<job>/orig/<name>.<ext> and the 1600 px display
// copy as projects/<job>/<name>.jpg (perch/index.html addPhotos). A path into orig/ becomes its display copy.
export function displayPath(p) {
  const s = String(p || '');
  const m = ORIG_PATH.exec(s);
  return m ? 'projects/' + m[1] + '/' + m[2] + '.jpg' : s;
}

// A Perch row whose data column holds a link to this project's own 'photos' bucket -> its storage path.
export function ownStoragePath(u, supabaseUrl) {
  const s = String(u || '');
  const base = supabaseUrl + '/storage/v1/object/';
  if (!s.startsWith(base)) return null;
  const rest = s.slice(base.length).split(/[?#]/)[0];
  const m = /^(?:public|sign|authenticated)\/photos\/(.+)$/.exec(rest);
  if (!m) return null;
  let p;
  try { p = displayPath(decodeURIComponent(m[1])); } catch (e) { return null; }
  return STORAGE_PATH.test(p) && !p.includes('..') ? p : null;
}

async function fetchBytes(ctx, url, headers, timeoutMs) {
  let r;
  try {
    r = await ctx.fetch(url, { headers: headers || {}, redirect: 'error', signal: AbortSignal.timeout(timeoutMs || CFG.fetchTimeoutMs) });
  } catch (e) {
    return { ok: false, transient: true, rule: 'image fetch error' };
  }
  if (r.status === 429 || r.status >= 500) return { ok: false, transient: true, rule: 'image fetch error', status: r.status };
  if (r.status !== 200) return { ok: false, transient: false, rule: 'image not found', status: r.status };
  const len = Number(r.headers && r.headers.get && r.headers.get('content-length'));
  if (len && len > CFG.maxImageBytes) return { ok: false, transient: false, rule: 'image too big' };
  let buf;
  try { buf = Buffer.from(await r.arrayBuffer()); } catch (e) { return { ok: false, transient: true, rule: 'image fetch error' }; }
  if (buf.length > CFG.maxImageBytes) return { ok: false, transient: false, rule: 'image too big' };
  return { ok: true, buf };
}

// The image hosts, by a label only (never a URL or a path): it is what a pause reason names.
export const HOST_LABEL = { companycam: 'the CompanyCam image host', storage: 'Perch storage' };

// item: {source, id, kind: cdn|storage|inline|url, src}. The result carries host ('companycam' | 'storage', or null
// for an inline image or a source that is not allowed) and, on a failure, status: the HTTP status, or the rule when
// the host answered 200 with something that is not a usable picture (an HTML page, an empty body, ...).
// opts.timeoutMs: a shorter wait per fetch (the host check's control photos).
export async function loadImage(ctx, item, opts) {
  const sb = ctx.supabaseUrl;
  const tmo = opts && opts.timeoutMs;
  let got, host = null;
  let kind = item.kind, src = item.src;
  if (kind === 'url') {
    if (cdnUrl(src)) kind = 'cdn';
    else { const p = ownStoragePath(src, sb); if (p) { kind = 'storage'; src = p; } else return { ok: false, transient: false, rule: 'unsupported source', host }; }
  }
  if (kind === 'cdn') {
    const u = cdnUrl(src);
    if (!u) return { ok: false, transient: false, rule: 'unsupported source', host };
    host = 'companycam';
    got = await fetchBytes(ctx, u, {}, tmo);
  } else if (kind === 'storage') {
    src = displayPath(src);
    if (!STORAGE_PATH.test(String(src || '')) || String(src).includes('..')) return { ok: false, transient: false, rule: 'unsupported source', host };
    host = 'storage';
    const path = String(src).split('/').map(encodeURIComponent).join('/');
    got = await fetchBytes(ctx, sb + '/storage/v1/object/authenticated/photos/' + path,
                           { apikey: ctx.serviceKey, Authorization: 'Bearer ' + ctx.serviceKey }, tmo);
  } else if (kind === 'inline') {
    const m = /^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(src || ''));
    if (!m) return { ok: false, transient: false, rule: 'unsupported source', host };
    const buf = Buffer.from(m[2], 'base64');
    got = buf.length > CFG.maxImageBytes ? { ok: false, transient: false, rule: 'image too big' } : { ok: true, buf };
  } else {
    return { ok: false, transient: false, rule: 'unsupported source', host };
  }
  if (!got.ok) return Object.assign({}, got, { host, status: got.status || got.rule });
  const img = prepareImage(got.buf);
  return img.ok ? Object.assign(img, { host }) : Object.assign({ transient: false }, img, { host, status: img.rule });
}

// Loads images with a few in parallel until the window closes. Returns {ready, failed, unreached}.
// A host outage (at least transientStopMin soft failures, and more than half of the fetches done) ends the
// fetching for this pass; a few photos that always fail never do - they go back with a growing wait instead.
export async function loadAll(ctx, items, until) {
  const ready = [], failed = [], unreached = [];
  let next = 0, transient = 0, done = 0;
  const conc = Math.max(1, Math.min(CFG.fetchConcurrency, items.length));
  const outage = () => transient >= CFG.transientStopMin && transient * 2 > done;
  async function worker() {
    for (;;) {
      if (ctx.now() >= until || outage()) return;
      const i = next++;
      if (i >= items.length) return;
      const it = items[i];
      const img = await loadImage(ctx, it);
      done++;
      if (img.ok) ready.push({ item: it, img, host: img.host || null });
      else {
        if (img.transient) transient++;
        failed.push({ item: it, rule: img.rule, transient: !!img.transient, host: img.host || null, status: img.status == null ? null : img.status });
      }
    }
  }
  await Promise.all(Array.from({ length: conc }, worker));
  for (let i = Math.min(next, items.length); i < items.length; i++) unreached.push(items[i]);
  return { ready, failed, unreached, transient, outage: outage() };
}

// The image hosts that MAY be down on this pass: at least hostFailMinN photos reached there, at least hostFailShare
// of them a hard failure (not a 429 / 5xx / timeout, which are soft already) and at most hostGoodMax of them loaded.
// A host that served good images on the same pass is up: its failures are those photos' own (a project deleted at
// CompanyCam, a file removed), and they use a try like any other. submit() then asks hostStillDown() before it
// blames the host. Returns [{host, label, reached, failed, top}] (top: the most common answer, e.g. '403').
export function hostsDown(loaded) {
  const by = {};
  const at = h => (by[h] = by[h] || { host: h, reached: 0, failed: 0, ok: 0, answers: {} });
  for (const r of loaded.ready) if (r.host) { at(r.host).reached++; at(r.host).ok++; }
  for (const f of loaded.failed) {
    if (!f.host) continue;
    const h = at(f.host);
    h.reached++;
    if (!f.transient) { h.failed++; const k = String(f.status == null ? f.rule : f.status); h.answers[k] = (h.answers[k] || 0) + 1; }
  }
  return Object.values(by)
    .filter(h => h.reached >= CFG.hostFailMinN && h.failed >= CFG.hostFailShare * h.reached && h.ok <= CFG.hostGoodMax * h.reached)
    .map(h => ({ host: h.host, label: HOST_LABEL[h.host] || 'an image host', reached: h.reached, failed: h.failed,
                 top: Object.entries(h.answers).sort((a, b) => b[1] - a[1])[0][0] }));
}

// The second look at a host hostsDown() named: up to hostControlN photos this job already described from it
// (photo_ai_control), fetched again in parallel with a short wait. One that loads proves the host up, so the failures
// were the photos' own. None described yet, or none loads: the host is down. (The links stay inside this function.)
export async function hostStillDown(ctx, host) {
  const c = await rpc(ctx, 'photo_ai_control', { host, n: CFG.hostControlN });
  const items = (c && c.ok && Array.isArray(c.items)) ? c.items : [];
  if (!items.length) return true;
  const got = await Promise.all(items.map(it => loadImage(ctx, it, { timeoutMs: CFG.hostControlMs }).catch(() => ({ ok: false }))));
  return !got.some(g => g.ok);
}

// ---------------------------------------------------------------- requests -------------------------

export function schemaFor(usePattern) {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['side', 'stage', 'tags', 'description'],
    properties: {
      side: { type: 'string', enum: SIDES.slice() },
      stage: { type: 'string', enum: STAGES.slice() },
      tags: { type: 'array', items: { type: 'string', enum: TAGS.slice() } },
      description: usePattern ? { type: 'string', pattern: DESC_PATTERN } : { type: 'string' }
    }
  };
}

function baseRule(r) { return String(r || '').replace(/^database: /, ''); }

export function buildParams(state, img, lastRule) {
  const content = [
    { type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.b64 } },
    { type: 'text', text: USER_TEXT }
  ];
  const words = RULE_WORDS[baseRule(lastRule)];
  if (words) content.push({ type: 'text', text: retryText(words) });
  const params = {
    model: state.model,
    max_tokens: CFG.maxTokens[state.thinking] || 1024,
    system: SYSTEM,
    output_config: { effort: CFG.effort, format: { type: 'json_schema', schema: schemaFor(state.use_pattern !== false) } },
    messages: [{ role: 'user', content }]
  };
  if (state.thinking !== 'adaptive') params.thinking = { type: 'disabled' };
  return params;
}

// custom_id = <source>-<photo id>-a<try>-l<ledger id>. The ledger id (written by photo_ai_batch_open, which
// makes the ids) is the marker that ties a batch at Anthropic to its ledger row: a batch whose POST reply was
// lost is matched by the custom_ids in its results, never by its size. A Perch id (a uuid) with a 12-digit ledger id
// makes 56 characters; the limit is 64, which photo_ai_batch_open checks again.
export const CUSTOM_ID = /^[a-zA-Z0-9_-]{1,64}$/;
export const LEDGER_PLACEHOLDER = '999999999999';   // sizes are measured with an id this long before the real one exists
export function customId(item, ledgerId) {
  if (!/^[0-9]{1,18}$/.test(String(ledgerId))) throw new Error('customId needs the ledger id');
  return item.source + '-' + item.id + '-a' + ((Number(item.attempts) || 0) + 1) + '-l' + ledgerId;
}
// the ledger id a custom_id carries (a string), or null when it is not one of this job's
export function markerOf(cid) {
  const m = /^(?:cc|pp)-[A-Za-z0-9_-]+-a[0-9]{1,2}-l([0-9]{1,18})$/.exec(String(cid || ''));
  return m && CUSTOM_ID.test(String(cid)) ? m[1] : null;
}

// ---------------------------------------------------------------- IO -------------------------------

function scrub(text, keys) {
  let s = String(text == null ? '' : text);
  for (const k of keys || []) if (k) s = s.split(k).join('[redacted]');
  return s.slice(0, 300);
}

// Error text made safe for a log line or a reply: its first line only, every quoted, bracketed or braced value and
// every digit taken out, plain characters only, at most 80. Used on every database and Anthropic error message.
export function redact(s) {
  return String(s == null ? '' : s).split(/[\r\n]/)[0]
    .replace(/"[^"]*"?/g, '"?"').replace(/'[^']*'?/g, "'?'")
    .replace(/\([^)]*\)?/g, '(?)').replace(/\[[^\]]*\]?/g, '[?]').replace(/\{[^}]*\}?/g, '{?}')
    .replace(/[0-9]+/g, '#')
    .replace(/[^A-Za-z#?:;,.'"()[\]{} _-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

// A PostgREST error body -> '<code> <short message>'. Only `code` and `message` are read; `details` and `hint`
// (where Postgres puts "Failing row contains (...)" and key values) never are.
export function dbBrief(text, keys) {
  let j = null;
  try { j = JSON.parse(String(text == null ? '' : text)); } catch (e) { j = null; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return 'no readable detail';
  const code = /^(?:[0-9A-Z]{5}|PGRST[0-9]{3})$/.test(String(j.code || '')) ? String(j.code) : '';
  return (code + ' ' + redact(scrub(j.message, keys))).trim() || 'no readable detail';
}

export async function rpc(ctx, name, p) {
  let r;
  try {
    r = await ctx.fetch(ctx.supabaseUrl + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: ctx.serviceKey, Authorization: 'Bearer ' + ctx.serviceKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p: p || {} })
    });
  } catch (e) {
    const err = new Error('database unreachable (' + name + ')');
    err.safe = true;
    throw err;
  }
  const text = await r.text();
  if (!r.ok) {
    const e = new Error('database ' + r.status + ' on ' + name + ': ' + dbBrief(text, [ctx.serviceKey, ctx.anthropicKey]));
    e.status = r.status;
    e.notSetUp = r.status === 404 || /PGRST202|Could not find the function/.test(text);
    e.safe = true;
    throw e;
  }
  try { return JSON.parse(text); } catch (e) { const err = new Error('database sent no JSON on ' + name); err.safe = true; throw err; }
}

// Any error, as one safe line (see redact): the ones this file makes are already safe; anything else is cut down.
export function safeError(e, keys) {
  if (e && e.safe) return String(e.message).slice(0, 200);
  return 'internal error: ' + redact(scrub(e && e.message ? e.message : e, keys));
}

// ---- Anthropic, through the official SDK -------------------------------------------------------------------

// The API base off production: https://api.anthropic.com unless ANTHROPIC_BASE_URL names another (a stand-in on
// this machine or a preview). https only (http only for this machine). In production it is never used: apiBaseFor.
export function apiBase(u) {
  if (!u) return ANTHROPIC_BASE;
  let x;
  try { x = new URL(String(u).trim()); } catch (e) { return ANTHROPIC_BASE; }
  const local = x.protocol === 'http:' && (x.hostname === '127.0.0.1' || x.hostname === 'localhost');
  if ((x.protocol !== 'https:' && !local) || x.username || x.password || x.search || x.hash) return ANTHROPIC_BASE;
  return (x.origin + x.pathname).replace(/\/+$/, '');
}

// The fetch the SDK is given: the job's own fetch, except that the key (x-api-key, Authorization) goes only to
// the API's own origin, and a redirect is never followed with it: a GET is followed once, with no key and no
// other header but Accept; anything else is handed back as it came.
export function keySafeFetch(baseFetch, apiOrigin) {
  return async function keySafe(url, init) {
    const u = new URL(String(url));
    const opts = Object.assign({}, init || {});
    const headers = new Headers(opts.headers || {});
    if (u.origin !== apiOrigin) { headers.delete('x-api-key'); headers.delete('authorization'); }
    opts.headers = headers;
    opts.redirect = 'manual';
    const r = await baseFetch(u.toString(), opts);
    if (r.status < 300 || r.status >= 400 || r.status === 304) return r;
    let to = null;
    try { to = new URL(r.headers.get('location') || '', u); } catch (e) { to = null; }
    const method = String(opts.method || 'GET').toUpperCase();
    if (method !== 'GET' || !to || !(to.protocol === 'https:' || (to.protocol === 'http:' && u.protocol === 'http:'))) return r;
    return baseFetch(to.toString(), { method: 'GET', headers: new Headers({ accept: headers.get('accept') || '*/*' }),
                                      redirect: 'error', signal: opts.signal });
  };
}

// One client per pass. maxRetries 0: the job retries on its own schedule, and a retried batch POST could make a
// second batch. authToken null: only the key given here is ever sent (never ANTHROPIC_AUTH_TOKEN from the env).
// The SDK's own anthropic-version header (2023-06-01) is kept, as in api/assistant.js; the request fields used
// here (output_config effort and json_schema format, thinking disabled, one base64 image) are the same in it.
export function anthropicClient(ctx) {
  if (!ctx._anthropic) {
    ctx._anthropic = new Anthropic({ apiKey: ctx.anthropicKey, authToken: null, baseURL: ctx.anthropicBase, maxRetries: 0,
      timeout: 20000, logLevel: 'off', fetch: keySafeFetch(ctx.fetch, new URL(ctx.anthropicBase).origin) });
  }
  return ctx._anthropic;
}

// An SDK error -> {ok:false, status (0 = no answer: connection error, timeout, abort), errType, errMsg}, all safe
// to log. Anything that is not an SDK error is a bug here and is thrown on.
function apiFail(e, ctx) {
  if (!(e instanceof AnthropicError)) throw e;
  const status = e instanceof APIError && typeof e.status === 'number' ? e.status : 0;
  const body = e instanceof APIError && e.error && typeof e.error === 'object' ? e.error : null;
  const inner = body && body.error && typeof body.error === 'object' ? body.error : body;
  const type = (inner && typeof inner.type === 'string' && inner.type) || (status ? 'http_' + status : 'no_answer');
  return { ok: false, status, errType: type.replace(/[^a-z_]/g, '').slice(0, 40) || 'error',
           errMsg: redact(scrub(inner && inner.message, [ctx.anthropicKey, ctx.serviceKey])) };
}
export async function api(ctx, call) {
  try { return { ok: true, data: await call(anthropicClient(ctx)) }; } catch (e) { return apiFail(e, ctx); }
}

// A download that broke off partway: the SDK's JSONL reader hands on the stream's own error, not an SDK error - the
// abort signal firing (AbortError / TimeoutError), a dropped connection (TypeError 'terminated'), a socket error.
export function streamBroke(e) {
  if (!e || e instanceof AnthropicError) return false;
  if (e.name === 'AbortError' || e.name === 'TimeoutError' || e instanceof TypeError) return true;
  return /^(ECONN|ETIMEDOUT|EPIPE|EAI_AGAIN|UND_ERR|ERR_STREAM)/.test(String(e.code || ''));
}

// A batch's results, every line parsed (the SDK's JSONL reader). A line that is not JSON (a cut-off download), or a
// download that breaks off partway, fails the whole read softly, so nothing is booked from half a file and the pass
// carries on; a later pass reads it again.
export async function readResults(ctx, batchId) {
  try {
    const lines = [];
    const dec = await anthropicClient(ctx).messages.batches.results(batchId, { timeout: 25000, signal: AbortSignal.timeout(40000) });
    for await (const obj of dec) lines.push(obj);
    return { ok: true, lines };
  } catch (e) {
    if (e instanceof SyntaxError) return { ok: false, status: 0, errType: 'unreadable_line' };
    if (streamBroke(e)) return { ok: false, status: 0, errType: 'stream_error' };
    return apiFail(e, ctx);
  }
}

async function setState(ctx, patch) {
  return rpc(ctx, 'photo_ai_state_set', Object.assign({ updated_by: 'describer' }, patch));
}

function money(x) { const n = Number(x || 0); return '$' + (n < 1 ? n.toFixed(4) : n.toFixed(2)); }

// ---------------------------------------------------------------- collect --------------------------

// input: the parsed result lines (readResults), or the JSONL text itself
export function parseResults(input, items, model, samplesWanted) {
  const byCid = new Map((items || []).map(i => [i.c, i]));
  const seen = new Set();
  const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
  const counts = { n: (items || []).length, succeeded: 0, passed: 0, filtered: 0, refused: 0, cut_off: 0,
                   errored: 0, request_errors: 0, expired: 0, canceled: 0, unknown_id: 0, rules: {}, error_types: {} };
  const outcomes = [], samples = [];
  const objs = Array.isArray(input) ? input : String(input || '').split('\n').filter(l => l.trim())
    .map(l => { try { return JSON.parse(l); } catch (e) { return null; } });
  for (const obj of objs) {
    if (!obj || typeof obj !== 'object') continue;
    const it = byCid.get(obj.custom_id);
    if (!it || seen.has(obj.custom_id)) { counts.unknown_id++; continue; }
    seen.add(obj.custom_id);
    const j = judgeLine(obj);
    if (j.kind === 'succeeded') {
      counts.succeeded++;
      if (j.usage) for (const k of Object.keys(usage)) usage[k] += Number(j.usage[k] || 0);
    } else if (j.kind === 'errored') {
      counts.errored++;
      if (j.rule === 'request error') counts.request_errors++;
      const t = String(j.errType || 'error').replace(/[^a-z_]/g, '').slice(0, 40) || 'error';
      counts.error_types[t] = (counts.error_types[t] || 0) + 1;
    }
    else if (j.kind === 'expired') counts.expired++;
    else if (j.kind === 'canceled') counts.canceled++;
    // answered: Anthropic completed this one (it passed or broke a rule) - photo_ai_batch_collect counts the photos'
    // first answers from it for the run's pass-rate check
    if (j.ok) {
      counts.passed++;
      outcomes.push({ source: it.s, id: it.id, ok: true, text: j.description, tags: j.tags, answered: true });
    } else {
      if (j.rule === 'refused') counts.refused++;
      else if (j.rule === 'cut off') counts.cut_off++;
      else if (j.kind === 'succeeded') counts.filtered++;
      counts.rules[j.rule] = (counts.rules[j.rule] || 0) + 1;
      const o = { source: it.s, id: it.id, ok: false, rule: j.rule, retry: j.retry !== false, answered: j.kind === 'succeeded' };
      if (j.release) o.release = true;
      outcomes.push(o);
    }
    if (samples.length < (samplesWanted || 0)) {
      samples.push(j.ok ? { c: obj.custom_id, description: j.description, tags: j.tags } : { c: obj.custom_id, rule: j.rule });
    }
  }
  const cost = usageCost(model, usage, true);
  return { outcomes, usage, counts, cost, samples };
}

// After its answers are stored. A 404 here means it is already gone (deleted, or past Anthropic's 29 days).
async function deleteAtAnthropic(ctx, row) {
  const d = await api(ctx, c => c.messages.batches.delete(row.batch_id, { timeout: 15000 }));
  if (d.ok || d.status === 404) { await rpc(ctx, 'photo_ai_batch_deleted', { ledger_id: row.ledger_id }); return true; }
  return false;
}

export function batchTotal(b) {
  const c = (b && b.request_counts) || {};
  return ['processing', 'succeeded', 'errored', 'canceled', 'expired'].reduce((n, k) => n + (Number(c[k]) || 0), 0);
}

// Every batch Anthropic lists that was created at or after sinceMs (the list is newest first and paged; paging
// stops at the first older one). null when the list could not be read - then nothing is concluded from it.
async function batchesSince(ctx, sinceMs) {
  const out = [];
  try {
    for await (const b of anthropicClient(ctx).messages.batches.list({ limit: 100 }, { timeout: 15000 })) {
      if (Date.parse(b && b.created_at) < sinceMs) break;
      out.push(b);
      if (out.length >= 5000) break;
    }
    return out;
  } catch (e) {
    apiFail(e, ctx);   // throws on anything that is not an SDK error
    return null;
  }
}

// The ledger id an ENDED batch carries (every custom_id of a batch carries the same one), read from the first line
// of its results: {ok:true, ledger:'12'} / {ok:true, ledger:null} (not this job's) / {ok:false} (could not read).
async function batchMarker(ctx, batchId) {
  try {
    const dec = await anthropicClient(ctx).messages.batches.results(batchId, { timeout: 25000, signal: AbortSignal.timeout(30000) });
    for await (const line of dec) return { ok: true, ledger: markerOf(line && line.custom_id) };
    return { ok: true, ledger: null };
  } catch (e) {
    if (!(e instanceof SyntaxError) && !streamBroke(e)) apiFail(e, ctx);   // throws on anything that is not an SDK error
    return { ok: false };
  }
}

// Ledger rows still 'pending' (the POST got no clear answer, or the pass died before writing batch_sent): find
// their batches at Anthropic by marker. A row is given up (its photos go back, no try used) only after 30 minutes,
// and only when the list was read and no batch that could be it - same size, made near the same time - is still
// running or could not be read. So a batch is never left uncollected, undeleted or unbilled: a row given up this
// way stays on the database's watch list for 26 hours, and a batch that turns up for it is still collected for its
// cost (its answers are not used) and deleted. (A batch is only looked for while some row is pending or watched;
// the normal pass never lists Anthropic's batches.)
async function recoverPending(ctx, open, watch, known, done, deadline) {
  const pend = open.filter(r => r.status === 'pending' && Number(r.age_s) >= CFG.adoptAfterS);
  const lookFor = pend.concat(watch || []);
  if (!lookFor.length) return;
  const created = r => Date.parse(r.created_at);
  const seen = await batchesSince(ctx, Math.min(...lookFor.map(created)) - 120000);
  if (!seen) {
    for (const r of pend) done.push({ ledger_id: r.ledger_id, lookup: 'the batch list could not be read; still waiting' });
    return;
  }
  const wanted = new Set(lookFor.map(r => String(r.ledger_id)));
  const adopted = new Set(), unexplained = [];
  let reads = 0;
  for (const b of seen) {
    if (!b || !b.id || known.has(b.id)) continue;
    if (b.processing_status !== 'ended' || reads >= CFG.markerReadsPerPass || ctx.now() > deadline - CFG.collectReserveMs) {
      unexplained.push(b);   // its results cannot be read yet: it might be one of the pending rows
      continue;
    }
    reads++;
    const m = await batchMarker(ctx, b.id);
    if (!m.ok) { unexplained.push(b); continue; }
    if (m.ledger == null || !wanted.has(m.ledger)) continue;   // not one this job is looking for
    const s = await rpc(ctx, 'photo_ai_batch_sent', { ledger_id: Number(m.ledger), batch_id: b.id, adopt: true });
    if (s.ok) {
      known.add(b.id);
      adopted.add(m.ledger);
      done.push(Object.assign({ ledger_id: Number(m.ledger), adopted: b.id }, s.orphan ? { orphan: true } : {}));
    }
  }
  for (const r of pend) {
    if (adopted.has(String(r.ledger_id)) || Number(r.age_s) <= CFG.giveUpPendingAfterS) continue;
    const t = created(r);
    const maybe = unexplained.some(b => batchTotal(b) === Number(r.n) &&
      Date.parse(b.created_at) >= t - 120000 && Date.parse(b.created_at) <= t + 600000);
    if (maybe) { done.push({ ledger_id: r.ledger_id, lookup: 'a batch of the same size has not ended yet; still waiting' }); continue; }
    // 'lost:' marks the row for photo_ai_batch_list's watch list: its batch is still looked for for 26 hours
    const a = await rpc(ctx, 'photo_ai_batch_abort', { ledger_id: r.ledger_id,
      note: 'lost: no batch at Anthropic carries this ledger id (list read); photos put back, no try used' });
    if (a.ok) done.push({ ledger_id: r.ledger_id, lost: true });
  }
}

// A short fingerprint of an Anthropic key: the first 8 hex characters of its SHA-256 (never the key, and too short to
// find it by). Each ledger row keeps the one that sent its batch, so a later 404 can tell "gone" from "another key".
export function keyTag(key) {
  return key ? createHash('sha256').update(String(key)).digest('hex').slice(0, 8) : null;
}

// Anthropic will not show a batch this job sent (401 / 403, or a 404 to a key other than the one that sent it): the
// key in use is not the one that sent it (another workspace, or it was changed). Nothing is booked and no try is
// used: the photos stay with the batch and the job pauses until the right key is back.
async function keyCannotSee(ctx, state, status, flags) {
  if (flags.paused) return;
  flags.paused = true;
  if (!['dry_run', 'pilot', 'run'].includes(state.mode)) return;   // already paused (or off): nothing to change
  await setState(ctx, { expect_mode: state.mode, mode: 'paused', resume_mode: state.mode,
    reason: 'Anthropic cannot see a batch this job sent (HTTP ' + status + '): the Anthropic key in Vercel is probably ' +
            'from another workspace, or it was changed. Its photos stay with the batch (no try used). Put back the key ' +
            'that sent it, then resume (only if that key is gone for good: photo_describe_abandon_unseen.sql, then resume)' });
}

// A batch Anthropic will not show. A 404 to the SAME key that sent it (key_tag), or a batch older than the 29 days
// Anthropic keeps one, is gone - deleted in the Console, or expired: photo_ai_batch_gone closes its row with its
// reserved amount booked as spent (it may have been billed) and puts its photos back with no try used, and the job
// carries on. Otherwise (401 / 403, a 404 to another key, or a row with no key_tag) it pauses: keyCannotSee.
async function notVisible(ctx, state, row, status, flags, done) {
  const old = Number(row.age_s || 0) > CFG.batchKeepDays * 86400;
  const sameKey = !!row.key_tag && row.key_tag === keyTag(ctx.anthropicKey);
  if (status === 404 && (old || sameKey)) {
    const g = await rpc(ctx, 'photo_ai_batch_gone', { ledger_id: row.ledger_id, mark: 'gone',
      why: old ? 'older than the 29 days Anthropic keeps a batch' : 'not found (HTTP 404) by the key that sent it' });
    done.push({ ledger_id: row.ledger_id, gone: true, released: (g && g.released) || 0 });
    return;
  }
  if (status === 404) await rpc(ctx, 'photo_ai_batch_gone', { ledger_id: row.ledger_id, mark: 'unseen', why: 'HTTP 404 to another key' });
  await keyCannotSee(ctx, state, status, flags);
  done.push({ ledger_id: row.ledger_id, not_visible: status });
}

// 'Invalid request' results in one batch. Many of them (requestErrorStop, or - in a batch of at least runErrorMinN
// requests - two or more over errorMax of it) may mean the request is wrong, not the photos: those photos go back with
// no try used (release) and a run pauses. Only FRESH ones are counted: a photo put back that way before
// (photo_ai_batch_take marks it r: true, from its queue soft_rule 'request error') that comes back invalid AGAIN is
// that photo's own problem - final for it (rule 'request error') and no pause - unless this batch is systemic again on
// fresh photos alone, when it goes back with the rest. photo_ai_claim sends at most one such photo per batch, so the
// same few photos never come back together. Changes the outcomes in place.
export function requestErrorVerdict(outcomes, items, n) {
  const again = new Set((items || []).filter(i => i && i.r).map(i => i.s + ' ' + i.id));
  let fresh = 0, repeat = 0;
  for (const o of outcomes || []) {
    if (o.rule !== 'request error') continue;
    if (again.has(o.source + ' ' + o.id)) repeat++; else fresh++;
  }
  const systemic = fresh >= CFG.requestErrorStop ||
    (n >= CFG.runErrorMinN && fresh >= 2 && fresh / Math.max(1, n) > CFG.errorMax);
  if (systemic) for (const o of outcomes) if (o.rule === 'request error') { o.release = true; o.retry = true; }
  return { systemic, fresh, again: repeat };
}

export async function collectAll(ctx, state, deadline) {
  const done = [];
  const list = await rpc(ctx, 'photo_ai_batch_list', {});
  const known = new Set(list.known_ids || []);
  const open = list.open || [];
  await recoverPending(ctx, open, list.watch || [], known, done, deadline);
  const flags = { paused: false };
  for (const row of open) {
    if (ctx.now() > deadline - CFG.collectReserveMs) break;
    if (row.status === 'pending') continue;          // recoverPending's job
    // only a delete at Anthropic is left: a collected batch, or one closed as gone (a 404 to the key that sent it) -
    // if that 404 was a passing fault, the batch is still deleted there; a 404 to the delete settles it as well
    if (row.status === 'collected' || row.status === 'failed') {
      if (await deleteAtAnthropic(ctx, row)) done.push({ ledger_id: row.ledger_id, deleted: true });
      continue;
    }
    if (row.status === 'collecting' && row.lease_until && Date.parse(row.lease_until) > ctx.now()) continue;
    const g = await api(ctx, c => c.messages.batches.retrieve(row.batch_id, { timeout: 15000 }));
    if (!g.ok) {
      // 404 (or 401 / 403): gone (the same key, or past 29 days) or another key: notVisible. Anything else (no
      // answer, 5xx): the next pass asks again.
      if ([401, 403, 404].includes(g.status)) await notVisible(ctx, state, row, g.status, flags, done);
      continue;
    }
    if (!g.data || g.data.processing_status !== 'ended') continue;
    const take = await rpc(ctx, 'photo_ai_batch_take', { ledger_id: row.ledger_id, lease_minutes: CFG.takeLeaseMinutes });
    if (!take.ok) continue;
    const rr = await readResults(ctx, row.batch_id);
    if (!rr.ok) {
      // retrieve has just shown this batch, ended, to this key: it is not gone, whatever the download said (a 404 or
      // 5xx on the results file, a 401 / 403, a download that broke off). Its lease runs out and a later pass reads
      // it again; its photos stay with it, nothing is booked. (Closing it as gone here once put its photos back
      // while the batch - answered and billed - stayed at Anthropic: they were paid for twice and it was never
      // deleted.) Only past the 29 days Anthropic keeps results, when retrieve can still show it but its results
      // cannot be downloaded any more, is it gone.
      if (Number(row.age_s || 0) > CFG.batchKeepDays * 86400) await notVisible(ctx, state, row, 404, flags, done);
      else done.push({ ledger_id: row.ledger_id, download_failed: rr.status || rr.errType || 'error' });
      continue;
    }
    const model = PRICES[take.model] ? take.model : state.model;   // the model the batch was sent to
    const parsed = parseResults(rr.lines, take.items, model, take.kind === 'pilot' ? CFG.pilotSamples : CFG.runSamples);
    const c = parsed.counts;
    const sys = requestErrorVerdict(parsed.outcomes, take.items, c.n);
    c.request_errors_again = sys.again;
    const systemic = sys.systemic;
    const col = await rpc(ctx, 'photo_ai_batch_collect', {
      ledger_id: row.ledger_id, model, cost_usd: Number(parsed.cost.toFixed(8)),
      usage: parsed.usage, counts: c, samples: parsed.samples, outcomes: parsed.outcomes
    });
    if (!col.ok) continue;
    const entry = { ledger_id: row.ledger_id, kind: take.kind, written: col.written || 0, retry_later: col.retry_later || 0,
                    released: col.released || 0, gave_up: col.gave_up || 0, cost_usd: Number(parsed.cost.toFixed(8)) };
    entry.deleted = await deleteAtAnthropic(ctx, { ledger_id: row.ledger_id, batch_id: row.batch_id });
    // a run batch that went badly pauses the job (the pilot has its own gate)
    const bad = c.errored + c.expired + c.canceled;
    if (take.kind === 'run' && (systemic || (c.n >= CFG.runErrorMinN && bad / c.n > CFG.runErrorMax))) {
      const types = Object.keys(c.error_types).concat(c.expired ? ['expired'] : [], c.canceled ? ['canceled'] : []).join(', ');
      await setState(ctx, { expect_mode: 'run', mode: 'paused', resume_mode: 'run',
        reason: systemic
          ? 'run batch: ' + c.request_errors + ' of ' + c.n + ' requests were refused as invalid (' + types + '); those photos ' +
            'were put back unused. A few images Anthropic cannot process, or a wrong request: after a resume each comes back ' +
            'in a later batch on its own and is given up if it is refused again'
          : 'run batch: ' + bad + ' of ' + c.n + ' requests errored, expired or were canceled (' + types + '); those photos were put back unused' });
      entry.paused = true;
    }
    done.push(entry);
  }
  return done;
}

// ---------------------------------------------------------------- dry run --------------------------

// Builds every request for these photos in memory and sends nothing. The report holds counts only.
export async function dryRun(ctx, state, items, until) {
  const t0 = ctx.now();
  const res = await loadAll(ctx, items, until);
  const rules = {};
  for (const f of res.failed) rules[f.rule] = (rules[f.rule] || 0) + 1;
  let bytes = 0, tokens = 0, reqBytes = 0, typical = 0, worst = 0, leaks = 0, rotated = 0;
  const bySource = { cc: 0, pp: 0 };
  for (const r of res.ready) {
    const params = buildParams(state, r.img, r.item.last_rule);
    reqBytes += Buffer.byteLength(JSON.stringify({ custom_id: customId(r.item, LEDGER_PLACEHOLDER), params }));
    const c = requestCost(state, r.img);
    bytes += r.img.bytes; tokens += r.img.tokens; typical += c.typical_usd; worst += c.worst_usd;
    if (metadataLeaks(Buffer.from(r.img.b64, 'base64'), r.img.orientation !== 1).length) leaks++;
    if (r.img.orientation !== 1) rotated++;
    bySource[r.item.source] = (bySource[r.item.source] || 0) + 1;
  }
  const n = res.ready.length;
  const reached = n + res.failed.length;
  return {
    photos: items.length, reached, read_ok: n, read_ok_by_source: bySource, failed: rules, not_reached: res.unreached.length,
    transient_errors: res.transient, metadata_leaks: leaks, kept_rotation: rotated,
    mean_image_kb: n ? Math.round(bytes / n / 1024) : 0,
    mean_image_tokens: n ? Math.round(tokens / n) : 0,
    request_mb: Number((reqBytes / 1048576).toFixed(2)),
    per_photo_typical_usd: n ? Number((typical / n).toFixed(7)) : 0,
    per_photo_worst_usd: n ? Number((worst / n).toFixed(7)) : 0,
    assumed: { text_tokens: CFG.textTokensGuess, output_tokens: CFG.outputTokensGuess, max_tokens: CFG.maxTokens[state.thinking] || 1024 },
    ms: ctx.now() - t0,
    sent_to_anthropic: 0
  };
}

// ---------------------------------------------------------------- submit ---------------------------

async function unclaim(ctx, list) {
  if (list.length) await rpc(ctx, 'photo_ai_unclaim', { items: list });
}

// The one-off test call with one photo: {ok} / {patternRefused} / {transient} / {photoRefused, sig} (400
// invalid_request_error: maybe that one image, one Anthropic cannot process) / {fatal, reason}.
async function probe(ctx, state, ready) {
  const params = buildParams(state, ready.img, null);
  const r = await api(ctx, c => c.messages.create(params, { timeout: 30000 }));
  if (r.ok && r.data) {
    const cost = usageCost(state.model, r.data.usage, false);
    const j = judgeMessage(r.data);
    await rpc(ctx, 'photo_ai_probe_log', { ok: true, model: state.model, cost_usd: Number(cost.toFixed(8)), usage: r.data.usage || null,
      note: j.ok ? 'probe ok' : 'probe ok; its answer broke the rule: ' + j.rule });
    return { ok: true };
  }
  if (r.status === 400 && state.use_pattern !== false && /pattern|regex/i.test(r.errMsg || '')) return { ok: false, patternRefused: true };
  if (r.status === 0 || r.status === 429 || r.status >= 500) return { ok: false, transient: true };
  const reason = 'the first test call was refused (HTTP ' + r.status + ', ' + (r.errType || 'error') + ')';
  if (r.status === 400 && r.errType === 'invalid_request_error') {
    // the same refusal for two photos is the request's fault; numbers in the message (sizes, positions) aside
    return { ok: false, photoRefused: true, reason, sig: '400 ' + r.errType + ' ' + String(r.errMsg || '').replace(/[0-9]+/g, '#') };
  }
  return { ok: false, fatal: true, reason };
}

// The test call goes with the first ready photo. A refusal as invalid (400 invalid_request_error, not the pattern
// refusal) may be that one image's own problem: the photo is set aside and the next ready photo is tried, up to
// CFG.probeTries. Two different photos refused the same way: the request is wrong, not the photos - the job pauses
// and nothing is given up. A call that passes after one or more were set aside: those are given up (as in a batch,
// an 'invalid request' for one photo is final for it). A transient answer or any other refusal: as before, for all.
// Returns the verdict plus aside (given up) or alone (a photo refused with no other photo to compare it with: it goes
// back with no try used, marked 'request error', and comes back later in a batch on its own - unless it was marked
// already (item.r, from photo_ai_claim): refused again, it is given up).
async function probeFirst(ctx, state, ready) {
  const aside = [];
  let sig = null;
  for (let i = 0; i < ready.length && i < CFG.probeTries; i++) {
    const pr = await probe(ctx, state, ready[i]);
    if (pr.ok) return Object.assign(pr, { aside });
    if (!pr.photoRefused) return Object.assign(pr, { aside: [] });
    if (sig !== null && pr.sig === sig) {
      return { ok: false, fatal: true, aside: [],
               reason: pr.reason + ' for two different photos: the request itself is wrong, not the images' };
    }
    if (sig === null) sig = pr.sig;
    aside.push(ready[i]);
  }
  // every photo tried was refused, each differently: their own problems. One alone cannot be told apart from a wrong
  // request, so it waits instead (no try used) and nothing is sent this pass either way.
  if (aside.length === 1 && !aside[0].item.r) return { ok: false, refusedAlone: true, aside: [], alone: aside };
  return { ok: false, refusedEach: true, aside };
}

async function submit(ctx, S, deadline, spec) {
  const fetchUntil = Math.min(ctx.now() + CFG.fetchWindowMs, deadline - CFG.submitReserveMs);
  const claim = await rpc(ctx, 'photo_ai_claim', spec.claim);
  const items = claim.items || [];
  if (!items.length) return { idle: true, held: !!claim.held };
  const loaded = await loadAll(ctx, items, fetchUntil);
  const down = [];
  for (const h of hostsDown(loaded)) if (await hostStillDown(ctx, h.host)) down.push(h);
  const downHosts = new Set(down.map(h => h.host));
  const back = [];
  for (const it of loaded.unreached) back.push({ source: it.source, id: it.id, outcome: 'release' });
  for (const f of loaded.failed) {
    // a host error or timeout: back with a growing wait and counted (no try until the sixth in a row);
    // an image that is missing or cannot be read: one try used - unless its host is down (hostsDown, then
    // hostStillDown): then it is the host, and the photo waits the same way with no try used, so a resume reaches
    // other photos first and the same photos can never pause the job pass after pass
    const hostDown = !f.transient && f.host && downHosts.has(f.host);
    back.push({ source: f.item.source, id: f.item.id, outcome: hostDown || f.transient ? 'transient' : 'fetch_failed',
                rule: hostDown ? 'image host down' : f.rule });
  }
  if (down.length) {
    // nothing is sent while an image host is down: the photos that did load go back too, and the job pauses
    for (const r of loaded.ready) back.push({ source: r.item.source, id: r.item.id, outcome: 'release' });
    await unclaim(ctx, back);
    const what = down.map(h => h.failed + ' of ' + h.reached + ' from ' + h.label + ' ' +
      (/^[0-9]{3}$/.test(h.top) ? 'answered ' + h.top : 'came back as ' + h.top)).join('; ');
    await setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode,
      reason: 'images: ' + what + '; a photo described before does not load either (or none was described yet). ' +
              'They wait 15 minutes or more with no try used. Check the image host, then resume' });
    return { claimed: items.length, read_ok: loaded.ready.length, image_failed: loaded.failed.length,
             not_reached: loaded.unreached.length, host_failed: down.reduce((s, h) => s + h.failed, 0), stopped: 'image host' };
  }
  // one POST stays at or under CFG.maxPostBytes (counted as sent, custom_id at its longest): the photos past it go
  // back with no try used and lead the next pass. A photo whose id cannot make a valid custom_id uses a try.
  const ready = [];
  const sizeOf = new Map();
  let postBytes = 15, overSize = 0;   // 15 = {"requests":[ ... ]}
  for (const r of loaded.ready) {
    const c = customId(r.item, LEDGER_PLACEHOLDER);
    if (!CUSTOM_ID.test(c)) { back.push({ source: r.item.source, id: r.item.id, outcome: 'fetch_failed', rule: 'bad id' }); continue; }
    const n = Buffer.byteLength(JSON.stringify({ custom_id: c, params: buildParams(S, r.img, r.item.last_rule) })) + 1;
    if (ready.length && postBytes + n > CFG.maxPostBytes) {
      overSize++;
      back.push({ source: r.item.source, id: r.item.id, outcome: 'release' });
      continue;
    }
    ready.push(r);
    sizeOf.set(r, n);
    postBytes += n;
  }
  await unclaim(ctx, back);
  const out = { claimed: items.length, read_ok: loaded.ready.length, image_failed: loaded.failed.length, not_reached: loaded.unreached.length };
  if (overSize) out.next_pass = overSize;
  if (loaded.outage) out.host_errors = loaded.transient;
  if (!ready.length) return out;
  const releaseReady = () => unclaim(ctx, ready.map(r => ({ source: r.item.source, id: r.item.id, outcome: 'release' })));
  const pauseCap = (sp, hd, cp, mine) => setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode,
    reason: 'cap: spent ' + money(sp) + ' + in flight ' + money(hd) + ' + this batch ' + money(mine) + ' would pass the ' + money(cp) + ' cap' });

  // the spend guard, BEFORE anything is sent (the one-off test call included): money already spent + money
  // held for batches in flight + this batch's worst case (+ the test call's worst case at the standard price)
  let reserve = 0;
  for (const r of ready) reserve += requestCost(S, r.img).worst_usd;
  // the test call may try up to CFG.probeTries photos, but only one call can be billed: one that is answered (the
  // ones refused as invalid are not), after which no other is made
  let probeWorst = 0;
  if (!S.probe_ok) {
    for (const r of ready.slice(0, CFG.probeTries)) probeWorst = Math.max(probeWorst, requestCost(S, r.img).worst_usd / BATCH_RATE);
  }
  const spent = Number(S.spent_usd || 0), held = Number(S.reserved_usd || 0), cap = Number(S.cap_usd);
  if (spent + held + reserve + probeWorst > cap) {
    await releaseReady();
    await pauseCap(spent, held, cap, reserve + probeWorst);
    return Object.assign(out, { stopped: 'cap' });
  }

  if (!S.probe_ok) {
    // the mode and the money again, under a lock, right before the test call: a pause, stop or off that
    // landed while this pass was fetching images wins, and nothing reaches Anthropic
    const may = await rpc(ctx, 'photo_ai_may_send', { expect_mode: S.mode, need_usd: Number((reserve + probeWorst).toFixed(6)) });
    if (!may.ok) {
      await releaseReady();
      if (may.error === 'cap') { await pauseCap(may.spent_usd, may.reserved_usd, may.cap_usd, reserve + probeWorst); return Object.assign(out, { stopped: 'cap' }); }
      return Object.assign(out, { error: 'mode changed to ' + String(may.mode) + ' during the pass; nothing sent' });
    }
    const pr = await probeFirst(ctx, S, ready);
    if (pr.patternRefused) {
      // never carry on silently with a weaker request: the route filter and the database still enforce the
      // same sentence shape, but a person resumes knowingly (photo_describe_resume.sql)
      await releaseReady();
      await setState(ctx, { expect_mode: S.mode, use_pattern: false, mode: 'paused', resume_mode: S.mode,
        reason: 'the first test call refused the sentence pattern in the answer format; it is now off (the route and ' +
                'the database still enforce the same sentence shape). Resume to carry on without it' });
      return Object.assign(out, { probe: 'pattern refused' });
    }
    if (pr.refusedAlone || pr.refusedEach) {
      // no call passed: nothing is sent this pass. Each photo refused on its own is given up (or, alone, waits)
      const set = new Set(pr.aside.concat(pr.alone || []));
      await unclaim(ctx, pr.aside.map(r => ({ source: r.item.source, id: r.item.id, outcome: 'final', rule: 'request error' }))
        .concat((pr.alone || []).map(r => ({ source: r.item.source, id: r.item.id, outcome: 'transient', rule: 'request error' })))
        .concat(ready.filter(r => !set.has(r)).map(r => ({ source: r.item.source, id: r.item.id, outcome: 'release' }))));
      return Object.assign(out, { probe: pr.refusedAlone ? 'one photo refused as invalid; it waits' : 'each photo tried was refused as invalid',
                                  probe_gave_up: pr.aside.length });
    }
    if (!pr.ok) {
      await releaseReady();
      if (pr.fatal) await setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode, reason: pr.reason });
      return Object.assign(out, { probe: pr.fatal ? 'refused' : 'try again later' });
    }
    out.probe = 'ok';
    if (pr.aside.length) {
      // the photos refused as invalid before a call passed: their own problem, given up; the batch goes without them
      await unclaim(ctx, pr.aside.map(r => ({ source: r.item.source, id: r.item.id, outcome: 'final', rule: 'request error' })));
      const gone = new Set(pr.aside);
      for (let i = ready.length - 1; i >= 0; i--) {
        if (gone.has(ready[i])) { postBytes -= sizeOf.get(ready[i]); ready.splice(i, 1); }
      }
      reserve = 0;
      for (const r of ready) reserve += requestCost(S, r.img).worst_usd;
      out.probe_gave_up = pr.aside.length;
    }
  }

  // The ledger row first (the database checks the money again under a lock, refuses unless the job is still in
  // the mode this pass started in, and writes each request's custom_id with this row's id in it), then the POST.
  const op = await rpc(ctx, 'photo_ai_batch_open', { kind: spec.kind, model: S.model, expect_mode: S.mode,
    reserved_usd: Number(reserve.toFixed(6)), key_tag: keyTag(ctx.anthropicKey),
    items: ready.map(r => ({ s: r.item.source, id: r.item.id, a: (Number(r.item.attempts) || 0) + 1 })) });
  if (!op.ok) {
    await releaseReady();
    if (op.error === 'cap') {
      await pauseCap(op.spent_usd, op.reserved_usd, op.cap_usd, reserve);
      return Object.assign(out, { stopped: 'cap' });
    }
    return Object.assign(out, { error: 'ledger: ' + String(op.error || 'refused') });
  }
  const cids = new Map((op.items || []).map(x => [x.s + ' ' + x.id, x.c]));
  const reqs = ready.map(r => {
    const c = cids.get(r.item.source + ' ' + r.item.id);
    if (c !== customId(r.item, op.ledger_id) || !CUSTOM_ID.test(c)) {
      // a bug, not a photo problem: the row stays pending with nothing sent, and is given up after 30 minutes
      const e = new Error('the ledger and the request disagree on a custom_id; nothing sent');
      e.safe = true;
      throw e;
    }
    return { custom_id: c, params: buildParams(S, r.img, r.item.last_rule) };
  });
  out.request_mb = Number((postBytes / 1048576).toFixed(2));
  const post = await api(ctx, c => c.messages.batches.create({ requests: reqs },
    { timeout: Math.max(5000, deadline - ctx.now() - 1500) }));
  if (post.ok && post.data && post.data.id) {
    await rpc(ctx, 'photo_ai_batch_sent', { ledger_id: op.ledger_id, batch_id: post.data.id });
    return Object.assign(out, { submitted: reqs.length, batch_id: post.data.id, reserved_usd: Number(reserve.toFixed(4)) });
  }
  if (post.status === 0 || post.status === 408 || post.status === 409 || post.status >= 500) {
    // no answer, a timeout, or a server error (500, 529 overloaded, ...): Anthropic may have made the batch anyway.
    // Nothing is released: the ledger row stays 'pending' with its photos, and the collector finds the batch by
    // the ledger id in its custom_ids - or, after 30 minutes, puts the photos back once the list shows no such batch.
    return Object.assign(out, { pending: op.ledger_id, post_status: post.status });
  }
  // a definite refusal (400, 401, 403, 404, 413, 429, ...): no batch was made, so the photos go back now
  await rpc(ctx, 'photo_ai_batch_abort', { ledger_id: op.ledger_id, note: 'POST refused: HTTP ' + post.status + ' ' + (post.errType || '') });
  if (post.status !== 429) {
    await setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode,
      reason: 'Anthropic refused the batch (HTTP ' + post.status + ', ' + (post.errType || 'error') + ')' });
  }
  return Object.assign(out, { refused: post.status });
}

// ---------------------------------------------------------------- modes ----------------------------

function measured(S) {
  const answered = Number(S.answered || 0);
  const perPhoto = answered ? Number(S.batch_cost_usd || 0) / answered : (S.per_photo_usd == null ? null : Number(S.per_photo_usd));
  const sent = Number(S.sent || 0);
  const retryRate = sent ? Math.min(1, Number(S.retried || 0) / sent) : 0.05;
  // photos put back with a wait (host errors, Anthropic errors) are still to be paid for
  const waiting = Number(S.waiting_cc || 0) + Number(S.waiting_pp || 0) + Number(S.backing_off || 0);
  return { perPhoto, retryRate, waiting };
}

export function projection(S) {
  const m = measured(S);
  if (m.perPhoto == null) return null;
  return Number(S.spent_usd || 0) + Number(S.reserved_usd || 0) + m.waiting * m.perPhoto * (1 + m.retryRate);
}

async function dryRunMode(ctx, S, deadline) {
  const claim = await rpc(ctx, 'photo_ai_claim', { n: S.pilot_n, pilot: true, peek: true });
  const until = Math.min(ctx.now() + CFG.fetchWindowMs, deadline - 3000);
  const report = await dryRun(ctx, S, claim.items || [], until);
  const waiting = Number(S.waiting_cc || 0) + Number(S.waiting_pp || 0) + Number(S.backing_off || 0);
  report.waiting = waiting;
  report.projected_typical_usd = Number((waiting * report.per_photo_typical_usd).toFixed(2));
  report.projected_worst_usd = Number((waiting * report.per_photo_worst_usd).toFixed(2));
  const problems = [];
  if (!report.read_ok) problems.push('no image could be read');
  else if (report.read_ok < CFG.dryRunFetchMin * report.reached) problems.push('only ' + report.read_ok + ' of ' + report.reached + ' images could be read');
  if (report.metadata_leaks) problems.push('hidden data left in ' + report.metadata_leaks + ' images');
  if (report.projected_typical_usd > Number(S.cap_usd)) problems.push('estimated ' + money(report.projected_typical_usd) + ' passes the ' + money(S.cap_usd) + ' cap');
  // only from dry_run (a pause, stop or off that landed during this pass wins), and the database reads
  // auto_continue at the moment of the change, so a "stop after checks" set during the pass is honoured
  const set = problems.length
    ? await setState(ctx, { expect_mode: 'dry_run', mode: 'paused', resume_mode: 'dry_run', reason: 'dry run: ' + problems.join('; '), dry_run_report: report })
    : await setState(ctx, { expect_mode: 'dry_run', advance_to: 'pilot', hold_reason: 'dry run done; waiting for go', dry_run_report: report });
  if (set && set.ok === false) report.not_applied = 'mode changed to ' + String(set.mode) + ' during the dry run';
  return report;
}

// The rule that refused the most ANSWERS in a batch's counts (the route's rules, plus database_rules, which
// photo_ai_batch_collect writes as 'database: <rule>'). Results that are not answers (an error at Anthropic, an
// expired or canceled request, a missing result line) do not count. Ties go to the first name in order.
const NOT_ANSWER = new Set(['server error', 'request error', 'expired', 'canceled', 'no result', 'unknown']);
export function addRules(into, counts) {
  for (const part of [counts && counts.rules, counts && counts.database_rules]) {
    for (const [k, v] of Object.entries(part || {})) if (!NOT_ANSWER.has(k)) into[k] = (into[k] || 0) + Number(v || 0);
  }
  return into;
}
export function topRule(rules) {
  const e = Object.entries(rules || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return e.length ? e[0][0] : null;
}

// The run checks its own results: the latest run batches collected since the job last changed state (a resume, a
// switch, a pause - photo_ai_state.recent_runs, newest first), taken until they hold at least runErrorMinN FIRST
// answers (photo_ai_batch_collect counts first_answered / first_stored: photos sent for the first time). Fewer than
// runPassMin of those stored -> {answered, stored, top}; otherwise null. A model or a prompt that keeps breaking the
// rules would otherwise spend money and give every photo up, one batch after another. Retries are left out: they are
// the photos whose first answer already broke a rule, so a batch of them alone fails far more often on a healthy
// run (it once paused the run every day); they have their own limit of two tries. A batch with no first answer is
// skipped. (A batch collected before these counts existed gives first_* = all of its answers.)
export function runPassCheck(S) {
  let answered = 0, stored = 0;
  const rules = {};
  for (const b of Array.isArray(S.recent_runs) ? S.recent_runs : []) {
    const a = Number(b.first_answered != null ? b.first_answered : b.answered || 0);
    if (!(a > 0)) continue;
    answered += a;
    stored += Number(b.first_stored != null ? b.first_stored : b.stored || 0);
    addRules(rules, b);
    if (answered >= CFG.runErrorMinN) break;
  }
  if (answered < CFG.runErrorMinN || stored >= CFG.runPassMin * answered) return null;
  return { answered, stored, top: topRule(rules) };
}

async function pilotGate(ctx, S, P) {
  const c = P.counts || {};
  const n = Number(c.n || P.n || 0);
  const answered = Number(c.succeeded || 0);
  const stored = Number(c.written || 0) + Number(c.already || 0);
  const cost = Number(P.cost_usd || 0);
  const perPhoto = answered ? cost / answered : null;
  const passRate = n ? stored / n : 0;
  const errRate = n ? Number(c.errored || 0) / n : 1;
  const retryRate = n ? Math.min(1, (n - stored) / n) : 1;
  const waiting = Number(S.waiting_cc || 0) + Number(S.waiting_pp || 0) + Number(S.backing_off || 0);
  const projected = perPhoto == null ? null
    : Number(S.spent_usd || 0) + Number(S.reserved_usd || 0) + waiting * perPhoto * (1 + retryRate);
  const report = {
    ledger_id: P.ledger_id, photos: n, answered, stored, pass_rate: Number(passRate.toFixed(3)),
    error_rate: Number(errRate.toFixed(3)), cost_usd: Number(cost.toFixed(4)),
    per_photo_usd: perPhoto == null ? null : Number(perPhoto.toFixed(7)),
    waiting, projected_usd: projected == null ? null : Number(projected.toFixed(2)), cap_usd: Number(S.cap_usd),
    rules: c.rules || {}, database_rules: c.database_rules || {}
  };
  const problems = [];
  if (!answered) problems.push('no answers came back');
  if (projected != null && projected > Number(S.cap_usd)) problems.push('projected total ' + money(projected) + ' passes the ' + money(S.cap_usd) + ' cap');
  const top = topRule(addRules({}, c));
  if (passRate < CFG.passMin) problems.push('only ' + stored + ' of ' + n + ' answers passed the rules' + (top ? ' (most often: ' + top + ')' : ''));
  if (errRate > CFG.errorMax) problems.push(Number(c.errored || 0) + ' of ' + n + ' requests errored');
  const patch = { expect_mode: 'pilot', pilot_report: report };
  if (perPhoto != null) patch.per_photo_usd = Number(perPhoto.toFixed(10));
  // a failed pilot is fixed (a new build, a new prompt) and then tested again on a NEW pilot sample - resume_mode
  // 'pilot', never 'run': pilotMode sends a fresh pilot once this one is judged, and photo_ai_claim's pilot spread
  // takes photos not tried yet first. Only a pilot that passes moves on to the run.
  if (problems.length) Object.assign(patch, { mode: 'paused', resume_mode: 'pilot', reason: 'pilot: ' + problems.join('; ') });
  else Object.assign(patch, { advance_to: 'run', hold_reason: 'pilot passed; waiting for go' });
  const after = await setState(ctx, patch);
  const next = after && after.ok === false ? 'unchanged (' + String(after.mode) + ')' : after && after.mode;
  return Object.assign(report, { passed: !problems.length, next });
}

async function pilotMode(ctx, S, deadline) {
  const P = S.pilot;
  if (P && ['pending', 'submitted', 'collecting'].includes(P.status)) return { waiting: 'pilot batch in flight' };
  // a collected pilot not yet judged -> judge it. One already judged (pilot asked for again) -> a fresh pilot
  // of photos not yet described.
  const judged = S.pilot_report && Number(S.pilot_report.ledger_id) === Number(P && P.ledger_id);
  if (P && P.status === 'collected' && !judged) return { gate: await pilotGate(ctx, S, P) };
  return submit(ctx, S, deadline, { kind: 'pilot', claim: { n: S.pilot_n, pilot: true } });
}

async function runMode(ctx, S, deadline) {
  const pass = runPassCheck(S);
  if (pass) {
    await setState(ctx, { expect_mode: 'run', mode: 'paused', resume_mode: 'run',
      reason: 'run: only ' + pass.stored + ' of ' + pass.answered + ' first answers in the latest batches passed the rules' +
              (pass.top ? ' (most often: ' + pass.top + ')' : '') + '; check the samples, fix the build if needed, then resume' });
    return { stopped: 'pass rate', answered: pass.answered, stored: pass.stored, rule: pass.top };
  }
  const proj = projection(S);
  if (proj != null && proj > Number(S.cap_usd)) {
    await setState(ctx, { expect_mode: 'run', mode: 'paused', resume_mode: 'run',
      reason: 'projected total ' + money(proj) + ' passes the ' + money(S.cap_usd) + ' cap' });
    return { stopped: 'projection', projected_usd: Number(proj.toFixed(2)) };
  }
  return submit(ctx, S, deadline, { kind: 'run',
    claim: { n: S.batch_n, pilot: false, min_n: CFG.minBatch, max_wait_minutes: CFG.maxWaitMinutes } });
}

// In production (VERCEL_ENV=production: the only place a pass runs) the API is always the official one: an env
// var must never be able to send the photos and the key somewhere else, so ANTHROPIC_BASE_URL is ignored there
// unless it IS the official origin. Elsewhere (a preview, the PC, the tests) it may point at a stand-in.
export function apiBaseFor(env) {
  const e = env || {};
  if (String(e.VERCEL_ENV || '').trim() === 'production') return ANTHROPIC_BASE;
  return apiBase(e.ANTHROPIC_BASE_URL);
}

export function setupCtx(ctx0) {
  const ctx = Object.assign({ now: () => Date.now() }, ctx0);
  const env = ctx.env || {};
  ctx.supabaseUrl = (env.SUPABASE_URL || SUPABASE_DEFAULT).trim().replace(/\/+$/, '');
  ctx.serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  // a key of its own (a workspace with its own spend limit) if Theo made one; otherwise the app's key
  ctx.anthropicKey = (env.ANTHROPIC_PHOTO_KEY || env.ANTHROPIC_API_KEY || '').trim();
  ctx.anthropicBase = apiBaseFor(env);
  return ctx;
}

// 'off' still deletes at Anthropic each batch whose answers are already stored here (status collected, not
// deleted there yet): a delete costs nothing and leaves no copy of the photos' answers there. Nothing is read,
// collected or sent. (Batches still in flight are left alone: pause instead, and a paused job collects them.)
async function deleteSweep(ctx, deadline) {
  const list = await rpc(ctx, 'photo_ai_batch_list', {});
  let n = 0;
  for (const row of list.open || []) {
    if (ctx.now() > deadline - CFG.collectReserveMs) break;
    if ((row.status === 'collected' || row.status === 'failed') && row.batch_id && await deleteAtAnthropic(ctx, row)) n++;
  }
  return n;
}

// One pass: collect what has finished, then do what the mode says. Only one pass runs at a time (a 75 s
// lease in photo_ai_state); a second one that starts meanwhile returns at once with busy: true.
// Only the deployed Vercel production cron may run a pass (VERCEL_ENV=production, set by Vercel itself): a pass
// is what can spend money, so it is refused on the PC, the Spark, a preview deployment or a script.
export async function tick(ctx0) {
  const ctx = setupCtx(ctx0);
  const env = ctx.env || {};
  const out = { mode: null };
  if (/^(1|true|yes|on)$/i.test(String(env.PHOTO_DESCRIBE_OFF || '').trim())) return Object.assign(out, { skipped: 'PHOTO_DESCRIBE_OFF is set' });
  if (String(env.VERCEL_ENV || '').trim() !== 'production') {
    return Object.assign(out, { error: 'refused: a pass runs only as the deployed Vercel production cron (VERCEL_ENV is not production)' });
  }
  if (!ctx.serviceKey) return Object.assign(out, { error: 'SUPABASE_SERVICE_ROLE_KEY is not configured' });
  if (!ctx.anthropicKey) return Object.assign(out, { error: 'ANTHROPIC_API_KEY is not configured' });
  const deadline = ctx.now() + (ctx.budgetMs || CFG.tickBudgetMs);
  let lease = null;
  try {
    lease = await rpc(ctx, 'photo_ai_tick', { action: 'begin', seconds: 75 });
    if (!lease.ok) return Object.assign(out, { busy: true, mode: lease.mode || null });
    let S = await rpc(ctx, 'photo_ai_state', {});
    if (!S || !S.ok) return Object.assign(out, { error: 'no state row' });
    out.mode = S.mode;
    if (S.mode === 'off') { out.deleted = await deleteSweep(ctx, deadline); return out; }
    if (!PRICES[S.model]) {
      if (S.mode !== 'paused') {
        await setState(ctx, { expect_mode: S.mode, mode: 'paused', reason: 'no price is known for the model in photo_ai_state',
          resume_mode: ['dry_run', 'pilot', 'run'].includes(S.mode) ? S.mode : S.resume_mode });
      }
      return Object.assign(out, { error: 'unpriced model' });
    }
    out.collected = await collectAll(ctx, S, deadline);
    S = await rpc(ctx, 'photo_ai_state', {});
    out.mode = S.mode;
    if (S.mode === 'dry_run') out.dry_run = await dryRunMode(ctx, S, deadline);
    else if (S.mode === 'pilot') out.pilot = await pilotMode(ctx, S, deadline);
    else if (S.mode === 'run') out.run = await runMode(ctx, S, deadline);
    out.spent_usd = Number(S.spent_usd || 0);
    return out;
  } catch (e) {
    if (e && e.notSetUp) return Object.assign(out, { error: 'not set up: the photo_describe SQL has not been run' });
    return Object.assign(out, { error: safeError(e, [ctx.serviceKey, ctx.anthropicKey]) });
  } finally {
    if (lease && lease.ok && lease.token) {
      try { await rpc(ctx, 'photo_ai_tick', { action: 'end', token: lease.token }); } catch (e) { /* the lease runs out by itself */ }
    }
  }
}

// A short, number-only view of the state for the admin action and the PC's checks.
export function summarize(S) {
  if (!S || !S.ok) return { ok: false };
  const m = measured(S);
  const proj = projection(S);
  return {
    ok: true, mode: S.mode, resume_mode: S.resume_mode, reason: S.reason, auto_continue: S.auto_continue,
    model: S.model, thinking: S.thinking, use_pattern: S.use_pattern, probe_ok: S.probe_ok,
    cap_usd: Number(S.cap_usd), spent_usd: Number(Number(S.spent_usd || 0).toFixed(4)),
    reserved_usd: Number(Number(S.reserved_usd || 0).toFixed(4)), in_flight: S.in_flight,
    per_photo_usd: m.perPhoto == null ? null : Number(m.perPhoto.toFixed(7)),
    projected_usd: proj == null ? null : Number(proj.toFixed(2)),
    waiting: { companycam: S.waiting_cc, perch: S.waiting_pp }, backing_off: S.backing_off,
    described: { companycam: S.described_cc, perch: S.described_pp }, gave_up: S.gave_up,
    pilot: S.pilot || null, pilot_report: S.pilot_report || null, dry_run_report: S.dry_run_report || null,
    updated_at: S.updated_at
  };
}
