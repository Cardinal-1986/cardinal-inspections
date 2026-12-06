// api/_describe.js - the engine behind api/photo-describe.js: a set of closed choices (view, stage, parts, materials,
// colours, conditions, where, equipment, people, weather) and one sentence BUILT FROM THEM BY CODE for every job photo
// (the CompanyCam mirror and Perch's own photos), chosen by Claude Haiku through the Message Batches API (half price),
// for Perch 'Ask' and photo search.
//
// Not a route (the leading underscore keeps Vercel from serving it). Everything that talks to the outside
// world goes through ctx.fetch, so the gate drives it with a fake database, a fake CDN and a fake Anthropic.
// Every Anthropic call is made by the official SDK (@anthropic-ai/sdk), with ctx.fetch as its fetch.
//
// WHAT GUARDS WHAT. The route runs with the Supabase service-role key, and that key can write any column of
// any table: only this code keeps it to the photo_ai_* functions. What guards the description columns is the
// database: a CHECK on each photo table (holds for every writer) and one writer function,
// photo_ai_batch_collect(), which writes only those columns and builds the sentence again itself. A bug here could
// still write elsewhere with the service key; it could not store a description that breaks the CHECKs.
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
// - The model writes no text. Its answer format (output_config.format) is a JSON schema of enums only - every field
//   required, no free string anywhere (api/_describe_choices.js) - and the stored sentence is built from the choices
//   with fixed words. The database stores the choices (ai_choices) and a CHECK holds every stored sentence to be
//   EXACTLY the one its own builder (photo_ai_sentence, generated from the same lists) makes from them, with no digit
//   and never Insurance or Retail. So a name, a street, a plate or any text read off a photo has nowhere to go.
// - The job's mode is changed only from the mode the pass started in (compare-and-set in the database), so
//   a pause, stop or off that lands while a pass is fetching images always wins; and the database confirms
//   the mode under a lock right before the one-off test call and again right before each batch is sent.
// - Money. Every batch is priced from its own results (usage, with cache writes and reads at their own prices) and
//   written to the ledger. Before any batch is sent: spent + reserved for batches in flight + this batch's worst case
//   (every text token a cache write, every answer at max_tokens) must stay under the cap (photo_ai_state.cap_usd,
//   which the database keeps at $30 or less). After the pilot, and before every batch after it, the projected total
//   (spent + waiting photos x measured cost per photo) must stay under the cap too. Either check failing pauses the
//   job with the reason in plain words. The system prompt carries a prompt-cache mark (photo_ai_state.cache_ttl, '1h'
//   unless changed: the batch docs advise the one-hour cache, batch timing being best-effort). The docs do not say
//   whether the answer format the API adds counts toward the cached prefix, and the system prompt alone is under
//   Claude Haiku 5.5's 512-token minimum, so caching most likely does not apply at all (no error and no write charge:
//   it is simply not cached). The pilot report says whether it did (prompt_cache.applied).
// - Answers. One that is not the given format (or is cut off) is sent once more as it was; a refusal is final for
//   that photo. An 'invalid request' about one image ("Could not process image", with no request path in the
//   message) is that photo's own problem: final for it as 'image unreadable' when it is alone. Many at once - three
//   or more in one batch, or every photo the one-off test call tried - may be the request (the way the images are
//   sent), not the photos: they go back with no try used and the job pauses, as for any other invalid request.
// - The job checks its own results: a pilot that fails its gate (enough answers stored to judge at all, answers
//   stored, requests not answered - errored, expired or canceled -, 'could not tell' answers, projected cost) pauses
//   for a NEW pilot (resume tests the change on photos not tried yet, never the full run); in the run, when fewer than
//   half of the latest FIRST answers (at least ten, since the job last switched into run) were stored, or when two run
//   batches in a row each had more than the pilot's 35% of stored answers that could not tell what the photo is
//   (view AND subject 'other'), it pauses naming the reason. Results that cannot be downloaded three times in a row
//   (one batch, or any batches one after another) pause it too: nothing new is sent while answers cannot be read.
// - Soft failures use no try: an image host that errors or times out, or a batch result that errored on
//   Anthropic's side, expired or was canceled, puts the photo back with a growing wait (15 minutes doubling
//   to 2 hours) and counts it; the sixth one in a row uses one of the photo's two tries. A request that
//   Anthropic calls invalid is final for that photo, unless many of one kind in one batch are (then it may be the
//   request, not the photo: they go back with no try used, marked, and the job pauses). Cardinal photo storage is
//   called down only when a pass reached ten or more photos there, half or more failed for good (403, 404, an HTML
//   page), almost none loaded, AND a photo described before from our own storage does not load either (or none was
//   described yet). Then those photos wait 15 minutes or more with no try used (a soft failure: a resume reaches
//   other photos first) and the job pauses naming the host and the answer. Otherwise the failures are the photos'
//   own: one try each. The CompanyCam CDN is never called down and never pauses the job: it is a borrowed source that
//   ends (cdn_until), so a CDN that refuses a photo for good (403, 404, an HTML page) is that photo's CDN source gone -
//   with no other source left the photo is given up as 'no source' at once (no cost; photo_describe_retry_no_source.sql
//   puts it back once a copy exists). A CDN error or timeout is soft, as for any host. No control photo is ever read
//   from the CDN.
// - Every batch is found again. Each request's custom_id carries its ledger row's id (-l<id>), so a batch
//   whose POST reply was lost (no answer, a timeout, a 5xx or 529) is matched to its row by the custom_ids in
//   its results, never by its size; its photos stay with it until the list at Anthropic shows that no such
//   batch exists. Each ledger row keeps a short fingerprint of the key that sent it (key_tag: 8 hex characters
//   of its SHA-256, never the key). A batch Anthropic will not show (404) to the SAME key, or one older than
//   29 days, is gone (deleted in the Console, or past Anthropic's 29 days): its row is closed, its reserved
//   amount booked as spent and its photos put back with no try used. To another key it pauses the job, photos
//   kept with the batch, until the key that sent it is back (or photo_describe_abandon_unseen.sql closes it).
//   A photo is never claimed again while its ledger row is still open (pending, submitted, collecting, or a lost row
//   still watched), whatever its lease says, so a batch left in flight while the job was off is never paid twice.
// - Where the pixels come from, in this order (photo_ai_claim lists them): a CompanyCam photo's own copy in Cardinal
//   storage (photos/cc/<id>.jpg), then its Studio copy (photos/studio/<id>.jpg) when that is at least 1000 px on its
//   long edge, then the CompanyCam CDN at 1024 px while the account lasts (photo_ai_state.cdn_until); a Perch photo
//   from its own 1600 px display copy (never orig/), or - an old Perch row that holds a CompanyCam CDN link - exactly
//   like a CompanyCam photo: the own copy of the CompanyCam photo with that link, its Studio copy, then the CDN until
//   cdn_until. Storage is read server side with the service key only. A photo with no source left is given up as
//   'no source'. No image over 5 MB as base64; one batch POST at or under 64 MiB.
// - Logs and replies carry counts and batch ids only: never a key, an image URL, a path or a description;
//   a database or API error is cut to its code and a short message with every quoted or bracketed value and
//   every digit taken out (PostgREST's details, where "Failing row contains (...)" lives, is never read).
// - Runs only as the deployed Vercel production cron (VERCEL_ENV=production); anything else is refused.

import { createHash } from 'node:crypto';
import Anthropic, { APIError, AnthropicError } from '@anthropic-ai/sdk';
import { SYSTEM, USER_TEXT } from './_describe_prompt.js';
import { normalizeChoices, buildSentence, sentenceOk, choiceSchema, UNSURE } from './_describe_choices.js';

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
  parseMin: 0.95,            // pilot gate: share of answers (Anthropic completed them) that were stored - the schema
                             // makes a well-formed answer the rule, so most of the rest are refusals
  unsureMax: 0.35,           // pilot gate: share of stored answers whose view or subject is 'other' (the model could
                             // not tell what the photo is: an image too small or too dark, or lists that do not fit)
  errorMax: 0.05,            // pilot gate: share of requests Anthropic did not answer - errored (not counting one image
                             // it could not process: that is the photo's own), expired or canceled, or no result at all
  pilotMinStored: 30,        // pilot gate: answers stored, at least the smaller of this ...
  pilotMinShare: 0.8,        // ... and this share of the pilot's photos (pilot_n, or every photo waiting if fewer) ...
  pilotMinFloor: 10,         // ... and never fewer than this: a pilot of a handful of answers proves nothing
  qualityRunBatches: 2,      // the run: this many run batches in a row (each with at least qualityMinN stored answers)
  qualityMinN: 5,            // each over unsureMax of stored answers with view AND subject 'other' -> the job pauses
  dlFailStop: 3,             // results of one batch that could not be downloaded this many times -> it is set aside; and
                             // (round 17) failed downloads on this many passes, from two batches or more, spanning ...
  dlFailMinutes: 30,         // ... at least this long with none working in between -> the job pauses: nothing new is
                             // sent while answers cannot be read (downloadsFailing; a 429 never counts toward it)
  probeMinMs: 8000,          // the one-off test call is made only with at least this much of the pass left (after the
                             // time kept for the POST); its timeout is what is left, at most 30 s
  dryRunFetchMin: 0.80,      // dry run gate: share of reached photos whose image could be read
  textTokensGuess: 1750,     // system prompt + structured-output prompt + the enum schema (182 codes since round 11,
                             // 2,842 characters of JSON): measured by the pilot, which prices from real usage
  outputTokensGuess: 110,    // one answer: eleven fields of codes
  pilotSamples: 30,
  runSamples: 5,
  transientStopMin: 8,       // stop fetching for this pass once at least 8 image fetches failed softly AND they are
                             // more than half of the fetches done (a host outage); a few bad photos never stop a pass
  requestErrorStop: 3,       // this many 'invalid request' results of one kind in one batch ('request error', or 'image
                             // unreadable': each kind counted on its own) - or, in a batch of at least runErrorMinN
                             // requests, two or more that are over errorMax of it - may mean the request is wrong, not the
                             // photos: those photos go back with no try used and a run pauses. Only photos not put back that
                             // way before are counted: one that comes back invalid AGAIN is that photo's own problem (final
                             // for it), and photo_ai_claim sends at most one such photo per batch. A single one is that
                             // photo's own problem as well: final for it, the job carries on
  probeTries: 3,             // the one-off test call: a photo refused because of its image (400 invalid_request_error
                             // "Could not process image") is set aside and the next photo is tried, up to this many.
                             // Once one passes, the ones set aside are given up as 'image unreadable'. If every one
                             // tried is refused for its image, the request may be what is wrong: they go back with no
                             // try used (marked, so each comes back later on its own) and the job pauses. Any other
                             // refusal (the model, the schema, the request's size, 401, 403, 404, 413) is the
                             // request's: the job pauses at once
  runErrorMax: 0.5,          // a run batch where more than half came back errored / expired / canceled pauses the job
  runErrorMinN: 10,          // ... when the batch had at least this many requests
  runPassMin: 0.5,           // the latest run batches since the job last switched into run, newest first until they hold at
                             // least runErrorMinN answers: fewer than this share stored -> the job pauses (a model that
                             // keeps refusing or answering out of format spends money and gives photos up)
  hostFailMinN: 10,          // a pass that reached at least this many photos in Cardinal photo storage ...
  hostFailShare: 0.5,        // ... and failed for good on at least this share of them (403, 404, an HTML page, ...) ...
  hostGoodMax: 0.1,          // ... while at most this share of them loaded (storage that served good images is up: the
                             // failures are those photos' own, e.g. a file removed) ...
  hostControlN: 3,           // ... and none of up to this many photos described before from our own storage loads
                             // either: storage is the problem - the photos wait with no try used and the job pauses.
                             // (The CompanyCam CDN is never judged this way: see loadImage.)
  hostControlMs: 8000,       // the most the control fetches may take
  studioMinSide: 1000,       // a Studio copy (photos/studio/<id>.jpg) is used only when its long edge is at least this
                             // (photo_ai_claim reads the size from studio_photos; most are 400 px thumbnails)
  batchKeepDays: 29,         // Anthropic keeps a batch (and its results) this long: a 404 past it means gone
  tooManyHoldMinutes: 30,    // a 429 (too many requests) to the batch POST or the test call: no new batch, no test call
                             // for this long (photo_ai_state.post_hold_until; the cron still collects meanwhile). The
                             // second 429 in a row (any passes apart, none answered in between) pauses the job, and a
                             // 429 that says the spend limit is reached pauses it at once: neither clears by waiting
  refusalWaveShare: 0.2,     // a batch where more than this share of the results are refusals (the model declined to
  refusalWaveMin: 3,         // describe the photo), and at least this many, is systemic: those photos go back with no
                             // try used, marked, and the job pauses. A single refusal (or a few) stays final for its
                             // photo, and so does a marked photo refused again (round 12: only fresh refusals count)
  shortReadSettle: 3,        // round 12: a results file that comes down short (lines missing) is a failed download; only
                             // the very same short file this many times in a row settles the batch (readCheck)
  abandonLeaseMinutes: 60,   // round 13: a batch set aside (its results failed to download dlFailStop times) is read
  watchHours: 26,            // again at most this often while it is watched (this long from when it was set aside;
                             // photo_ai_batch_abandon, photo_ai_open_ledger): its photos wait with it, and it is
                             // then deleted at Anthropic. Round 20: its photos never come back on their own: the job
                             // pauses (heldPause) and a person's resume lets them go with no try used. Round 21: a
                             // row given up as lost is watched this long from when it was made, and held the same way
  probeSlackMs: 2000,        // round 13: before the test call (probe_ok false) the images are loaded only until
  fetchStartMinMs: 2000      // probeMinMs + this before the time kept for the POST, and no fetch runs past that: one
                             // starts only with at least fetchStartMinMs left and waits at most what is left
};

/// ---------------------------------------------------------------- the answer ------------------------

// One parsed answer -> {ok, description, choices} | {ok:false, rule}. The model picks codes only (the schema); the
// codes are checked against the lists, deduplicated, capped and put in list order (normalizeChoices), and the
// sentence is built from fixed words (buildSentence). sentenceOk is the last cheap check (no digit, no banned word,
// printable ASCII): it cannot fail for a sentence made of the fixed words, which tests/choices.test.mjs proves for every
// word and on random answers, so a failure there is a bug and is final for the photo (nothing is sent again).
export function judgeAnswer(ans) {
  const n = normalizeChoices(ans);
  if (!n.ok) return { ok: false, rule: n.rule };
  const description = buildSentence(n.choices);
  if (!sentenceOk(description)) return { ok: false, rule: 'built sentence refused', final: true };
  return { ok: true, description, choices: n.choices };
}

// One Messages API reply (or a batch result's message) -> {ok, description, choices} | {ok:false, rule, retry}.
// A refusal is final for the photo; an answer cut off at max_tokens or one that is not the given format is sent once
// more as it was (there is nothing to tell the model: the format already says everything).
export function judgeMessage(msg) {
  if (!msg || typeof msg !== 'object') return { ok: false, rule: 'malformed', retry: true };
  if (msg.stop_reason === 'refusal') return { ok: false, rule: 'refused', retry: false };
  if (msg.stop_reason === 'max_tokens') return { ok: false, rule: 'cut off', retry: true };
  const text = (Array.isArray(msg.content) ? msg.content : [])
    .filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('');
  let ans;
  try { ans = JSON.parse(text); } catch (e) { return { ok: false, rule: 'malformed', retry: true }; }
  const j = judgeAnswer(ans);
  return j.ok ? j : { ok: false, rule: j.rule, retry: !j.final };
}

// An 'invalid request' answer that is about ONE image: only Anthropic's own texts for a picture it cannot use ("Could
// not process image", an image too large, an unsupported image), and only when the message names no request path.
// A message that names a path in the request ("messages.0.content.0.image.source.base64.media_type: ...",
// "output_config.format.schema: ...") is how Anthropic words a fault in the request's own shape - a media type, an
// encoding, a schema it refuses - whatever image it mentions: that is a 'request error', never one photo's problem.
// (The test call's message reaches here with its digits taken out by redact: "messages.#.content.#...".)
export const IMAGE_REFUSAL = /could not process image|image (is )?(too large|exceeds)|unsupported image/i;
export const REQUEST_PATH = /(^|[\s"'`])[a-z_]+(\.[a-z0-9_#]+)+\s*:/i;
export function imageRefusal(message) {
  const m = String(message == null ? '' : message);
  return !REQUEST_PATH.test(m) && IMAGE_REFUSAL.test(m);
}

// One line of a batch's results JSONL -> {custom_id, kind, ok, ..., usage}
//   invalid request about one image: final for that photo ('image unreadable') - unless collectAll finds many in one
//     batch (requestErrorVerdict), which means the request may be wrong, not the photos
//   any other invalid request (the request must be changed before it is sent again): final for that photo, no resend -
//     unless collectAll finds many in one batch, likewise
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
    const inner = (e.error && typeof e.error === 'object') ? e.error : e;   // both shapes seen in the docs
    const type = String(inner.type || 'error');
    if (/invalid_request/.test(type)) {
      if (imageRefusal(inner.message)) {
        return { custom_id: obj.custom_id, kind, errType: type, ok: false, rule: 'image unreadable', retry: false };
      }
      return { custom_id: obj.custom_id, kind, errType: type, ok: false, rule: 'request error', retry: false };
    }
    return { custom_id: obj.custom_id, kind, errType: type, ok: false, rule: 'server error', release: true };
  }
  if (kind === 'expired' || kind === 'canceled') return { custom_id: obj.custom_id, kind, ok: false, rule: kind, release: true };
  return { custom_id: obj && obj.custom_id, kind: 'unknown', ok: false, rule: 'no result', retry: true };
}

// ---------------------------------------------------------------- money ----------------------------

// Cache writes: 1.25 x the input price for the 5-minute cache, 2 x for the 1-hour one; reads 0.1 x (pricing docs,
// read 5 Dec 2026; the batch discount applies on top). usage.cache_creation splits the writes by TTL when it is
// there; a usage summed over a batch carries the split as cache_5m_input_tokens / cache_1h_input_tokens.
export const CACHE_WRITE = { '5m': 1.25, '1h': 2 };
export const CACHE_READ = 0.1;
function cacheWrites(u) {
  const cc = u.cache_creation && typeof u.cache_creation === 'object' ? u.cache_creation : null;
  const w5 = Number((cc ? cc.ephemeral_5m_input_tokens : u.cache_5m_input_tokens) || 0);
  const w1 = Number((cc ? cc.ephemeral_1h_input_tokens : u.cache_1h_input_tokens) || 0);
  const all = Number(u.cache_creation_input_tokens || 0);
  // writes not split by TTL are priced as 1-hour writes (the dearer), so a missing split never under-counts
  return { w5, w1: w1 + Math.max(0, all - w5 - w1) };
}

export function usageCost(model, u, batch) {
  const p = PRICES[model];
  if (!p || !u) return 0;
  const w = cacheWrites(u);
  const inTok = Number(u.input_tokens || 0) + CACHE_WRITE['5m'] * w.w5 + CACHE_WRITE['1h'] * w.w1 +
                CACHE_READ * Number(u.cache_read_input_tokens || 0);
  return (batch ? BATCH_RATE : 1) * (inTok * p.in + Number(u.output_tokens || 0) * p.out) / 1e6;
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

// The prompt cache setting in force: photo_ai_state.cache_ttl ('1h' | '5m' | 'off'; '1h' when not set - the batch docs
// advise the one-hour cache, because the order and timing of a batch's requests are best-effort).
export function cacheTtl(state) {
  const t = state && state.cache_ttl;
  return t === '5m' || t === 'off' ? t : '1h';
}

// What can be said about the prompt cache before any usage comes back: the part this job marks (the system prompt,
// by its length; the answer format the API adds is left out because the docs do not say it counts) against Claude
// Haiku 5.5's minimum cacheable prefix. Text runs about four characters a token in English, and Haiku 5.5's newer
// tokenizer counts about a third more, so chars / 3 is a generous estimate. Under the minimum the mark is simply
// ignored: nothing is cached, nothing extra is charged.
export const CACHE_MIN_TOKENS = 512;
export function cacheOutlook() {
  const est = Math.ceil(SYSTEM.length / 3);
  return { marked_chars: SYSTEM.length, marked_tokens_estimate: est, minimum_tokens: CACHE_MIN_TOKENS,
           can_apply: est >= CACHE_MIN_TOKENS ? 'likely' : 'unlikely' };
}

// typical: the text part at the plain input price (a cache hit is cheaper); worst: every text token a cache WRITE
// (the dearer price) and the answer at max_tokens - what the cap reserves.
export function requestCost(state, img) {
  const p = PRICES[state.model];
  const ttl = cacheTtl(state);
  const textWorst = CFG.textTokensGuess * (ttl === 'off' ? 1 : CACHE_WRITE[ttl]);
  const maxOut = CFG.maxTokens[state.thinking] || 1024;
  return {
    in_tokens: img.tokens + CFG.textTokensGuess,
    typical_usd: BATCH_RATE * ((img.tokens + CFG.textTokensGuess) * p.in + CFG.outputTokensGuess * p.out) / 1e6,
    worst_usd: BATCH_RATE * ((img.tokens + textWorst) * p.in + maxOut * p.out) / 1e6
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
// A CompanyCam photo's own copies in the same bucket: cc/<CompanyCam id>.jpg (the 1600 px copy made before the
// CompanyCam account ends, location removed) and studio/<CompanyCam id>.jpg (the Studio's copy; measured read-only
// 5 Dec: 60,503 rows, every path exactly this shape, about 24,700 of them 1000 px or more on the long edge).
export const OWN_COPY_PATH = /^(?:cc|studio)\/[0-9]{1,20}\.jpg$/;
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

// The image hosts that can pause the job, by a label only (never a URL or a path): it is what a pause reason names.
// Only our own storage: the CompanyCam CDN never pauses the job (loadImage).
export const HOST_LABEL = { storage: 'Cardinal photo storage' };

// A CompanyCam CDN source (a CompanyCam photo's preview link, or an old Perch row's link to the CDN)
export function isCdnSource(s) {
  return !!s && (s.kind === 'cdn' || (s.kind === 'url' && !!cdnUrl(s.src)));
}
// The CDN is a source only until photo_ai_state.cdn_until (photo_ai_claim lists it only until then; this is the
// route's own second look, so a claim made a moment before that date can never read it after).
export function cdnOpen(S, now) {
  const until = Date.parse(S && S.cdn_until);
  return !Number.isFinite(until) || now < until;
}
export function dropDeadCdn(S, items, now) {
  if (cdnOpen(S, now)) return items;
  // an item in the older single {kind, src} form that names the CDN is left with no source at all
  return items.map(it => Array.isArray(it.srcs) ? Object.assign({}, it, { srcs: it.srcs.filter(s => !isCdnSource(s)) })
                       : isCdnSource(it) ? Object.assign({}, it, { srcs: [] }) : it);
}

// Where one photo's pixels may come from, best first: item.srcs from photo_ai_claim ([{kind, src}, ...]), or the
// single {kind, src} of an older caller (the host check's control photos).
export function sourcesOf(item) {
  if (item && Array.isArray(item.srcs)) return item.srcs.filter(s => s && typeof s === 'object');
  return item && item.kind ? [{ kind: item.kind, src: item.src }] : [];
}
// which kind of copy a source is, for the counts only (never the path)
function viaOf(s) {
  if (s.kind === 'cdn' || (s.kind === 'url' && cdnUrl(s.src))) return 'companycam_cdn';
  if (s.kind === 'storage' && /^cc\//.test(String(s.src))) return 'cc_copy';
  if (s.kind === 'storage' && /^studio\//.test(String(s.src))) return 'studio_copy';
  if (s.kind === 'inline') return 'inline';
  return 'perch_copy';
}

// item: {source, id, srcs: [{kind: cdn|storage|inline|url, src}, ...]}. Each source is tried in its order until one
// gives a usable picture: one that is missing, unreadable or too big is passed over for the next. The result
// carries host ('companycam' | 'storage', or null for an inline image), via (cc_copy, studio_copy, companycam_cdn,
// perch_copy, inline) and, when every source failed, the last failure (status: the HTTP status, or the rule when the
// host answered 200 with something that is not a usable picture) - soft (transient) if any source failed softly, so a
// photo whose own copy is down for a minute waits instead of using a try. No source at all: 'no source', final.
// The CompanyCam CDN is a borrowed source that ends: when it refuses a photo for good (a 4xx such as 403 or 404, or a
// page that is not an image), that photo's CDN source is gone, never a host outage. It counts as no source at all: with
// nothing else that failed, the photo is 'no source' (final, host null - so it can never trip the host check and
// pause the job; photo_describe_retry_no_source.sql puts it back once a copy exists). An image the CDN did give that
// cannot be used (too big, unreadable) is the photo's own problem, as from any source: one try.
// opts.timeoutMs: a shorter wait per fetch (the host check's control photos).
export function cdnGone(r) {
  return !!r && !r.ok && !r.transient && r.host === 'companycam' && (r.rule === 'image not found' || r.rule === 'unsupported image');
}
export async function loadImage(ctx, item, opts) {
  const list = sourcesOf(item);
  const none = { ok: false, transient: false, final: true, rule: 'no source', host: null, status: 'no source' };
  if (!list.length) return none;
  let last = null, soft = false;
  for (const s of list) {
    const r = await loadOne(ctx, s, opts);
    if (r.ok) return Object.assign(r, { via: viaOf(s) });
    if (r.transient) soft = true;
    else if (cdnGone(r)) continue;                  // the CDN refused it for good: that source is gone
    last = r;
  }
  if (!last) return none;
  return Object.assign({}, last, { transient: soft });
}

async function loadOne(ctx, s, opts) {
  const sb = ctx.supabaseUrl;
  const tmo = opts && opts.timeoutMs;
  let got, host = null;
  let kind = s.kind, src = s.src;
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
    const okPath = STORAGE_PATH.test(String(src || '')) || OWN_COPY_PATH.test(String(src || ''));
    if (!okPath || String(src).includes('..')) return { ok: false, transient: false, rule: 'unsupported source', host };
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
// opts.hardStop (round 13; the pass that makes the test call first): no fetch runs past until - one starts only with at
// least CFG.fetchStartMinMs left and waits at most what is left (a fetch cut off is a soft failure, no try used) - so
// slow images can never eat the time kept for the test call.
export async function loadAll(ctx, items, until, opts) {
  const hard = !!(opts && opts.hardStop);
  const ready = [], failed = [], unreached = [];
  let next = 0, transient = 0, done = 0;
  const conc = Math.max(1, Math.min(CFG.fetchConcurrency, items.length));
  const outage = () => transient >= CFG.transientStopMin && transient * 2 > done;
  async function worker() {
    for (;;) {
      if (ctx.now() >= until || outage()) return;
      const left = until - ctx.now();
      if (hard && left < CFG.fetchStartMinMs) return;
      const i = next++;
      if (i >= items.length) return;
      const it = items[i];
      const img = await loadImage(ctx, it, hard ? { timeoutMs: Math.min(CFG.fetchTimeoutMs, left) } : undefined);
      done++;
      if (img.ok) ready.push({ item: it, img, host: img.host || null, via: img.via || null });
      else {
        if (img.transient) transient++;
        failed.push({ item: it, rule: img.rule, transient: !!img.transient, final: !!img.final, host: img.host || null,
                      status: img.status == null ? null : img.status });
      }
    }
  }
  await Promise.all(Array.from({ length: conc }, worker));
  for (let i = Math.min(next, items.length); i < items.length; i++) unreached.push(items[i]);
  return { ready, failed, unreached, transient, outage: outage() };
}

// The image hosts that MAY be down on this pass: at least hostFailMinN photos reached there, at least hostFailShare
// of them a hard failure (not a 429 / 5xx / timeout, which are soft already) and at most hostGoodMax of them loaded.
// A host that served good images on the same pass is up: its failures are those photos' own (a file removed), and
// they use a try like any other. submit() then asks hostStillDown() before it blames the host. Only the hosts in
// HOST_LABEL (our own storage) are ever judged: the CompanyCam CDN never pauses the job (loadImage).
// Returns [{host, label, reached, failed, top}] (top: the most common answer, e.g. '403').
export function hostsDown(loaded) {
  const by = {};
  const at = h => (by[h] = by[h] || { host: h, reached: 0, failed: 0, ok: 0, answers: {} });
  for (const r of loaded.ready) if (HOST_LABEL[r.host]) { at(r.host).reached++; at(r.host).ok++; }
  for (const f of loaded.failed) {
    if (!HOST_LABEL[f.host]) continue;
    const h = at(f.host);
    h.reached++;
    if (!f.transient) { h.failed++; const k = String(f.status == null ? f.rule : f.status); h.answers[k] = (h.answers[k] || 0) + 1; }
  }
  return Object.values(by)
    .filter(h => h.reached >= CFG.hostFailMinN && h.failed >= CFG.hostFailShare * h.reached && h.ok <= CFG.hostGoodMax * h.reached)
    .map(h => ({ host: h.host, label: HOST_LABEL[h.host], reached: h.reached, failed: h.failed,
                 top: Object.entries(h.answers).sort((a, b) => b[1] - a[1])[0][0] }));
}

// The second look at a host hostsDown() named: up to hostControlN photos this job already described from it
// (photo_ai_control), fetched again in parallel with a short wait. One that loads proves the host up, so the failures
// were the photos' own. None described yet, or none loads: the host is down. (The links stay inside this function.)
// The control photos are our own storage copies only (Perch display copies, cc/<id>.jpg): never a source that can
// die, such as the CompanyCam CDN.
export async function hostStillDown(ctx, host) {
  const c = await rpc(ctx, 'photo_ai_control', { host, n: CFG.hostControlN });
  const items = (c && c.ok && Array.isArray(c.items)) ? c.items : [];
  if (!items.length) return true;
  const got = await Promise.all(items.map(it => loadImage(ctx, it, { timeoutMs: CFG.hostControlMs }).catch(() => ({ ok: false }))));
  return !got.some(g => g.ok);
}

// ---------------------------------------------------------------- requests -------------------------

// The answer format: closed choices only (api/_describe_choices.js). Kept under this name for the generator and the
// tests; there is no free-text field any more, so there is nothing a pattern could guard.
export function schemaFor() {
  return choiceSchema();
}

// One request. The system prompt is the same for every photo, so it carries the prompt-cache mark (cache_control on
// its last block: the cached prefix is the request up to that mark - the photo itself, after it, is never cached).
// Whether the answer format the API adds (output_config.format) is part of that prefix the docs do not say; the system
// prompt alone is under Claude Haiku 5.5's 512-token minimum, so the mark most likely caches nothing (cacheOutlook;
// the pilot report shows what really happened). '1h' (the default) asks for the one-hour cache (writes cost 2 x
// instead of 1.25 x), '5m' for the five-minute one; 'off' sends no mark. A retry is the same request again: the
// format already says everything there is to say.
export function buildParams(state, img) {
  const ttl = cacheTtl(state);
  const sys = { type: 'text', text: SYSTEM };
  if (ttl !== 'off') sys.cache_control = ttl === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };
  const params = {
    model: state.model,
    max_tokens: CFG.maxTokens[state.thinking] || 1024,
    system: [sys],
    output_config: { effort: CFG.effort, format: { type: 'json_schema', schema: schemaFor() } },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.b64 } },
      { type: 'text', text: USER_TEXT }
    ] }]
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

// An SDK error -> {ok:false, status (0 = no answer: connection error, timeout, abort), errType, errCode, errMsg}, all
// safe to log. errCode is the API's error.details.error_code when it sends one (e.g. the code that says a spend limit
// is reached), letters and underscores only. Anything that is not an SDK error is a bug here and is thrown on.
function apiFail(e, ctx) {
  if (!(e instanceof AnthropicError)) throw e;
  const status = e instanceof APIError && typeof e.status === 'number' ? e.status : 0;
  const body = e instanceof APIError && e.error && typeof e.error === 'object' ? e.error : null;
  const inner = body && body.error && typeof body.error === 'object' ? body.error : body;
  const type = (inner && typeof inner.type === 'string' && inner.type) || (status ? 'http_' + status : 'no_answer');
  const det = inner && inner.details && typeof inner.details === 'object' ? inner.details : null;
  const code = det && typeof det.error_code === 'string' ? det.error_code.toLowerCase().replace(/[^a-z_]/g, '').slice(0, 60) : '';
  const raw = scrub(inner && inner.message, [ctx.anthropicKey, ctx.serviceKey]);
  return { ok: false, status, errType: type.replace(/[^a-z_]/g, '').slice(0, 40) || 'error', errCode: code || null,
           errMsg: redact(raw), errPath: requestPath(raw) };
}

// A 429 that says a spend limit is reached (the organisation's or the workspace's monthly limit): it does not clear by
// waiting, so the job pauses at once. Read from error.details.error_code, or from the message's own words.
export function spendLimit429(f) {
  return !!f && f.status === 429 && (/spend_limit|spend_cap|usage_limit/.test(String(f.errCode || '')) ||
                                     /spend(ing)? limit|usage limit|spend cap/i.test(String(f.errMsg || '')));
}
// Round 13: a spend limit set on the account (the workspace's or the organisation's) also comes back as a 400
// invalid_request_error ("You have reached your specified workspace API usage limits ..."), not only as a 429. It does
// not clear by waiting and it is not the request's fault: the job pauses at once and says what it is.
export function spendLimitReached(f) {
  if (!f) return false;
  if (spendLimit429(f)) return true;
  return f.status === 400 && (/spend_limit|spend_cap|usage_limit/.test(String(f.errCode || '')) ||
                              /usage limits?|spend(ing)? limits?|spend cap/i.test(String(f.errMsg || '')));
}
export function spendReason(f, what) {
  return 'the Anthropic account\'s spending limit is reached (HTTP ' + f.status + ' to ' + what +
    (f.errCode ? ', ' + f.errCode : '') + '): a limit set on its workspace or its organisation. Nothing new is sent ' +
    'while it lasts; batches already sent are still collected. Raise the limit in the Anthropic Console (Settings, ' +
    'Limits) or wait for it to reset, then resume';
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
// deadline (optional): the pass's own end. The whole read - the SDK's own retrieve inside results() and the download -
// is cut off 3 s before it, so a slow answer can never run the pass past Vercel's 60 s.
export function leftFor(ctx, deadline, most) {
  return deadline ? Math.max(3000, Math.floor(Math.min(most, deadline - ctx.now() - 3000))) : most;
}
// Round 15: a batch's results stream with the pass's budget on BOTH of its requests. The SDK's results() first asks for
// the batch (its own retrieve) WITHOUT the options handed to results(): that request ran on the client's 20 s and no
// signal, so a hanging retrieve could run a pass past its end. A copy of the pass's client made with them
// (withOptions: its timeout, and a fetch signal it puts on every request it makes) carries them on both. The one way
// readResults and batchMarker read results.
function resultsStream(ctx, batchId, ms) {
  const signal = AbortSignal.timeout(ms);
  return anthropicClient(ctx).withOptions({ timeout: Math.min(25000, ms), fetchOptions: { signal } })
    .messages.batches.results(batchId, { signal });
}
export async function readResults(ctx, batchId, deadline) {
  try {
    const lines = [];
    const dec = await resultsStream(ctx, batchId, leftFor(ctx, deadline, 40000));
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

/// input: the parsed result lines (readResults), or the JSONL text itself
// counts: succeeded (Anthropic completed it), passed (stored by the route's checks), malformed / cut_off / refused,
// image_unreadable, errored / request_errors / expired / canceled, unsure (a stored answer whose view or subject is
// 'other'), unsure_both (view AND subject 'other': the run's quality watch) and unsure_<field> for each 'could not
// tell' answer, and the cache's reads and writes in tokens.
export function parseResults(input, items, model, samplesWanted) {
  const byCid = new Map((items || []).map(i => [i.c, i]));
  const seen = new Set();
  const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0,
                  cache_5m_input_tokens: 0, cache_1h_input_tokens: 0 };
  const counts = { n: (items || []).length, succeeded: 0, passed: 0, malformed: 0, refused: 0, cut_off: 0,
                   image_unreadable: 0, errored: 0, request_errors: 0, expired: 0, canceled: 0, unknown_id: 0, unsure: 0,
                   unsure_both: 0, rules: {}, error_types: {} };
  for (const f of Object.keys(UNSURE)) counts['unsure_' + f] = 0;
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
      const u = j.usage || {};
      for (const k of ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens']) usage[k] += Number(u[k] || 0);
      const cc = u.cache_creation && typeof u.cache_creation === 'object' ? u.cache_creation : {};
      usage.cache_5m_input_tokens += Number(cc.ephemeral_5m_input_tokens || 0);
      usage.cache_1h_input_tokens += Number(cc.ephemeral_1h_input_tokens || 0);
    } else if (j.kind === 'errored') {
      counts.errored++;
      if (j.rule === 'request error') counts.request_errors++;
      if (j.rule === 'image unreadable') counts.image_unreadable++;
      const t = String(j.errType || 'error').replace(/[^a-z_]/g, '').slice(0, 40) || 'error';
      counts.error_types[t] = (counts.error_types[t] || 0) + 1;
    }
    else if (j.kind === 'expired') counts.expired++;
    else if (j.kind === 'canceled') counts.canceled++;
    // answered: Anthropic completed this one (stored, or refused / out of format) - photo_ai_batch_collect counts the
    // photos' first answers from it for the run's pass-rate check
    if (j.ok) {
      counts.passed++;
      const c = j.choices;
      for (const [f, v] of Object.entries(UNSURE)) if (c[f] === v) counts['unsure_' + f]++;
      if (c.view === UNSURE.view || c.subject === UNSURE.subject) counts.unsure++;
      if (c.view === UNSURE.view && c.subject === UNSURE.subject) counts.unsure_both++;   // the run's quality watch
      outcomes.push({ source: it.s, id: it.id, ok: true, text: j.description, choices: c, answered: true });
    } else {
      if (j.rule === 'refused') counts.refused++;
      else if (j.rule === 'cut off') counts.cut_off++;
      else if (j.kind === 'succeeded') counts.malformed++;
      counts.rules[j.rule] = (counts.rules[j.rule] || 0) + 1;
      const o = { source: it.s, id: it.id, ok: false, rule: j.rule, retry: j.retry !== false, answered: j.kind === 'succeeded' };
      if (j.release) o.release = true;
      outcomes.push(o);
    }
    if (samples.length < (samplesWanted || 0)) {
      samples.push(j.ok ? { c: obj.custom_id, description: j.description, choices: j.choices } : { c: obj.custom_id, rule: j.rule });
    }
  }
  const cost = usageCost(model, usage, true);
  return { outcomes, usage, counts, cost, samples };
}

// After its answers are stored. A 404 here means it is already gone (deleted, or past Anthropic's 29 days) - but only
// to the key that sent it (row.key_tag), or when this key has just read the batch (opt.seen: finishCollect), or past
// the 29 days, or for a row from before key_tag. Round 14: a 404 to ANOTHER key (the key in Vercel was changed to one of
// another workspace) is no proof: the batch, with its request images, may still be at Anthropic. Then the row stays
// on the to-delete list, is marked (photo_ai_batch_gone 'delete_unseen', for photo_describe_abandon_unseen.sql) and
// the job pauses as notVisible does (keyCannotSee). opt: {state, flags, done, seen}.
async function deleteAtAnthropic(ctx, row, opt = {}) {
  const d = await api(ctx, c => c.messages.batches.delete(row.batch_id, { timeout: 15000 }));
  if (d.ok) { await rpc(ctx, 'photo_ai_batch_deleted', { ledger_id: row.ledger_id }); return true; }
  if (d.status !== 404) return false;
  const old = Number(row.age_s || 0) > CFG.batchKeepDays * 86400;
  const sameKey = !row.key_tag || row.key_tag === keyTag(ctx.anthropicKey);
  if (opt.seen || old || sameKey) { await rpc(ctx, 'photo_ai_batch_deleted', { ledger_id: row.ledger_id }); return true; }
  await rpc(ctx, 'photo_ai_batch_gone', { ledger_id: row.ledger_id, mark: 'delete_unseen', why: 'HTTP 404 to another key at its delete' });
  if (opt.state && opt.flags) await keyCannotSee(ctx, opt.state, 404, opt.flags);
  if (opt.done) opt.done.push({ ledger_id: row.ledger_id, not_visible: 404, at: 'delete' });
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
// of its results: {ok:true, ledger:'12'} / {ok:true, ledger:null} (a first line with no marker of this job: not this
// job's) / {ok:false} (could not read). Round 11: a results stream that ends with NO line at all proves nothing - an
// ended batch always has a result per request, so an empty stream is a read that went wrong (or results not ready
// yet), never "not this job's": it is {ok:false}, so the batch stays unexplained and the row stays on watch.
export async function batchMarker(ctx, batchId, deadline) {
  try {
    const dec = await resultsStream(ctx, batchId, leftFor(ctx, deadline, 30000));
    for await (const line of dec) return { ok: true, ledger: markerOf(line && line.custom_id) };
    return { ok: false, empty: true };
  } catch (e) {
    if (!(e instanceof SyntaxError) && !streamBroke(e)) apiFail(e, ctx);   // throws on anything that is not an SDK error
    return { ok: false };
  }
}

// Ledger rows still 'pending' (the POST got no clear answer, or the pass died before writing batch_sent): find
// their batches at Anthropic by marker. A row is given up as lost only after 30 minutes, and only when the list was
// read and no batch that could be it - same size, made near the same time - is still running or could not be read.
// So a batch is never left uncollected, undeleted or unbilled: a row given up this way stays on the database's watch
// list for 26 hours from when it was made, and a batch that turns up for it is adopted and collected. Round 21: its
// photos never go back on their own (they may have been sent and billed): after the watch they are held, the job
// pauses (heldPause) and only a person's resume lets them go, no try used - the set-aside rule. (A batch is only
// looked for while some row is pending or watched; the normal pass never lists Anthropic's batches.)
// Round 13: a pending row still marked not_posted was never sent (photo_ai_batch_posting comes right before the POST;
// photo_ai_batch_open's reply was lost, or the pass ended before the POST). After the same short look - the list read,
// no batch there carrying its marker - its photos go back at once with no try used ('never sent'), never on the
// 26-hour watch. Rows set aside with a batch id (abandoned) are on the watch list too, but they are collectAll's: they
// are never looked for by marker here.
async function recoverPending(ctx, open, watch, known, done, deadline) {
  const pend = open.filter(r => r.status === 'pending' && Number(r.age_s) >= CFG.adoptAfterS);
  const lookFor = pend.concat((watch || []).filter(r => !r.batch_id));
  if (!lookFor.length) return;
  const created = r => Date.parse(r.created_at);
  const seen = await batchesSince(ctx, Math.min(...lookFor.map(created)) - 120000);
  if (!seen) {
    for (const r of pend) done.push({ ledger_id: r.ledger_id, lookup: 'the batch list could not be read; still waiting' });
    return;
  }
  const wanted = new Set(lookFor.map(r => String(r.ledger_id)));
  const adopted = new Set(), unexplained = [];
  // round 14: of the unexplained, the ENDED ones whose marker read failed or came down empty this pass (not the ones
  // still running, or left unread for lack of time or reads)
  const unreadable = new Set();
  let reads = 0;
  for (const b of seen) {
    if (!b || !b.id || known.has(b.id)) continue;
    if (b.processing_status !== 'ended' || reads >= CFG.markerReadsPerPass || ctx.now() > deadline - CFG.collectReserveMs) {
      unexplained.push(b);   // its results cannot be read yet: it might be one of the pending rows
      continue;
    }
    reads++;
    const m = await batchMarker(ctx, b.id, deadline);
    // could not read, or (round 11) an ended batch whose results came down EMPTY: it might still be one of the
    // pending rows, so it keeps them waiting (and keeps a watched row watched) - never "not this job's"
    if (!m.ok) { unexplained.push(b); unreadable.add(b); continue; }
    if (m.ledger == null || !wanted.has(m.ledger)) continue;   // not one this job is looking for
    const s = await rpc(ctx, 'photo_ai_batch_sent', { ledger_id: Number(m.ledger), batch_id: b.id, adopt: true });
    if (s.ok) {
      known.add(b.id);
      adopted.add(m.ledger);
      done.push(Object.assign({ ledger_id: Number(m.ledger), adopted: b.id }, s.orphan ? { orphan: true } : {}));
    }
  }
  // round 15: each batch that could be a pending row's (the same size, made from 2 minutes before the row to 10 minutes
  // after it) counts for ONE row only: the one made nearest to it (the older on a tie), of the rows still looking for
  // theirs (not adopted above, not marked never posted). Before, a batch counted for every row whose window held it: two
  // rows sent 5 minutes apart whose batches both could not be read gave the older row both batches - it was given up at
  // its 26 hours ("two, none can be told apart") while the newer one adopted only its own a pass later, and the older
  // row's batch was left at Anthropic for good. Now each row adopts its own.
  const fits = (b, r) => batchTotal(b) === Number(r.n) &&
    Date.parse(b.created_at) >= created(r) - 120000 && Date.parse(b.created_at) <= created(r) + 600000;
  const gap = (b, r) => Math.abs(Date.parse(b.created_at) - created(r));
  const owner = new Map();
  const looking = pend.filter(r => !adopted.has(String(r.ledger_id)) && r.not_posted !== true);
  for (const b of unexplained) {
    let best = null;
    for (const r of looking) if (fits(b, r) && (!best || gap(b, r) < gap(b, best))) best = r;
    if (best) owner.set(b, best);
  }
  for (const r of pend) {
    if (adopted.has(String(r.ledger_id))) continue;
    if (r.not_posted === true) {
      const a = await rpc(ctx, 'photo_ai_batch_abort', { ledger_id: r.ledger_id,
        note: 'never sent: the POST was never made (the row was still marked not posted) and no batch at Anthropic carries this ledger id (list read); its photos went back, no try used' });
      if (a.ok) done.push({ ledger_id: r.ledger_id, never_sent: true, released: a.released || 0 });
      continue;
    }
    if (Number(r.age_s) <= CFG.giveUpPendingAfterS) continue;
    const maybe = unexplained.filter(b => !known.has(b.id) && owner.get(b) === r);
    const ended = maybe.filter(b => unreadable.has(b));
    // round 14: a row kept waiting only by ENDED batches whose results cannot be read (or come down empty) waits at most
    // CFG.watchHours from its own start - by then any batch of its own has ended (Anthropic ends a batch within 24
    // hours), so waiting longer cannot tell more. Then exactly one such batch (the same size, made within the same
    // minutes, in the job's own "Photo describe" workspace, RUNBOOK step 4) is adopted by size and time: it becomes the
    // row's batch and goes the way of any batch whose results do not come down (read again, set aside, deleted at
    // Anthropic after 26 hours, its reserved amount booked, its photos held until a resume) - never orphaned at
    // Anthropic. Two or more (round 15: both nearest to this row - a second batch made for one POST, or a batch of the
    // same size from outside the job in its workspace): none can be told from the others, and no other row will take
    // them, so each is deleted at Anthropic first (it was listed to this key just now, so a 404 there means it is gone)
    // and the row is given up as lost with its reserved amount booked (one of them may be its batch, billed); round 21:
    // its watch is already over, so its photos are held at once and the next pass pauses on them (heldPause). A delete
    // that fails keeps the row waiting, tried again next pass: a batch is never left at Anthropic with no row looking
    // for it. A row sent with another key (key_tag) never had its batch in this key's list: nothing is deleted for it.
    if (ended.length && ended.length === maybe.length && Number(r.age_s) > CFG.watchHours * 3600) {
      if (ended.length === 1) {
        const s = await rpc(ctx, 'photo_ai_batch_sent', { ledger_id: r.ledger_id, batch_id: ended[0].id, adopt: true, guess: true });
        if (s.ok) { known.add(ended[0].id); done.push({ ledger_id: r.ledger_id, adopted: ended[0].id, guessed: true }); continue; }
      }
      let kept = 0;
      if (!r.key_tag || r.key_tag === keyTag(ctx.anthropicKey)) {
        for (const b of ended) {
          const d = await api(ctx, c => c.messages.batches.delete(b.id, { timeout: leftFor(ctx, deadline, 15000) }));
          if (d.ok || d.status === 404) known.add(b.id); else kept++;
        }
      }
      if (kept) {
        done.push({ ledger_id: r.ledger_id, lookup: kept + ' ended batch(es) it might be could not be deleted at Anthropic; tried again next pass' });
        continue;
      }
      const a = await rpc(ctx, 'photo_ai_batch_abort', { ledger_id: r.ledger_id, book: true,
        note: 'lost: ' + ended.length + ' ended batch(es) of the same size made then (' + ended.map(b => b.id).join(', ').slice(0, 120) +
              ') could not be read for ' + CFG.watchHours + ' hours; deleted at Anthropic; its reserved amount is booked; its photos are held until a person resumes the job, no try used' });
      if (a.ok) done.push({ ledger_id: r.ledger_id, lost: true, booked: true });
      continue;
    }
    if (maybe.length) {
      // round 14: remember that it waited on an ended batch, so a later give-up books its reserved amount
      if (ended.length) await rpc(ctx, 'photo_ai_batch_waiting', { ledger_id: r.ledger_id, batch_ids: ended.map(b => b.id).slice(0, 5) });
      done.push({ ledger_id: r.ledger_id, lookup: ended.length
        ? 'a batch of the same size has ended but its results could not be read; still waiting (at most ' + CFG.watchHours + ' hours)'
        : 'a batch of the same size has not ended yet, or its results could not be read; still waiting' });
      continue;
    }
    // 'lost:' marks the row for photo_ai_batch_list's watch list: its batch is still looked for until 26 hours after it
    // was made, then its photos are held until a resume (photo_ai_held). A row that waited on an ended batch before
    // (photo_ai_batch_waiting) is booked at its reserved amount (photo_ai_batch_abort)
    const a = await rpc(ctx, 'photo_ai_batch_abort', { ledger_id: r.ledger_id,
      note: 'lost: no batch at Anthropic carries this ledger id (list read); its photos are held with it until a person resumes the job after its ' + CFG.watchHours + '-hour watch, no try used' });
    if (a.ok) done.push(Object.assign({ ledger_id: r.ledger_id, lost: true }, a.booked ? { booked: true } : {}));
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

// 'Invalid request' results in one batch, of two kinds, each counted on its own: 'request error' (about the request)
// and 'image unreadable' (Anthropic's text for one picture it cannot use). Many of one kind (requestErrorStop, or - in
// a batch of at least runErrorMinN requests - two or more over errorMax of it) may mean the request is wrong, not the
// photos (a build that sends the image block wrongly makes every image "unreadable"): those photos go back with no try
// used (release, a soft failure whose soft_rule is the kind) and a run pauses. Only FRESH ones are counted: a photo put
// back that way before (photo_ai_batch_open marks it r: true, from its queue soft_rule 'request error' or 'image
// unreadable') that comes back invalid AGAIN is that photo's own problem - final for it and no pause - unless this
// batch is systemic again on fresh photos alone, when it goes back with the rest. photo_ai_claim sends at most one
// such photo per batch, so the same few photos never come back together. Changes the outcomes in place.
export const INVALID_RULES = ['request error', 'image unreadable'];
export function requestErrorVerdict(outcomes, items, n) {
  const again = new Set((items || []).filter(i => i && i.r).map(i => i.s + ' ' + i.id));
  const by = Object.fromEntries(INVALID_RULES.map(r => [r, { fresh: 0, again: 0 }]));
  for (const o of outcomes || []) {
    const b = by[o.rule];
    if (!b) continue;
    if (again.has(o.source + ' ' + o.id)) b.again++; else b.fresh++;
  }
  const many = f => f >= CFG.requestErrorStop || (n >= CFG.runErrorMinN && f >= 2 && f / Math.max(1, n) > CFG.errorMax);
  const rules = INVALID_RULES.filter(r => many(by[r].fresh));
  for (const o of outcomes || []) if (rules.includes(o.rule)) { o.release = true; o.retry = true; }
  const sum = k => INVALID_RULES.reduce((t, r) => t + by[r][k], 0);
  return { systemic: rules.length > 0, rules, fresh: sum('fresh'), again: sum('again'), by };
}

// Round 11: a refusal wave. The model declining to describe a photo (stop_reason 'refusal') is final for that photo -
// one now and then is that photo's own. But more than CFG.refusalWaveShare of a batch's requests refused, and at least
// CFG.refusalWaveMin of them, is not about each photo: a prompt or model change, a policy change, a broken image step.
// Then every refused photo goes back with NO try used (release, a soft failure 'refused') and the job pauses (pilot or
// run). Round 12: the soft_rule 'refused' marks those photos (photo_ai_work), as an invalid request does: each comes
// back later, last in a claim and at most one per batch (items r: true). Only FRESH refusals count toward a wave: a
// marked photo refused AGAIN is that photo's own - final for it (given up), never a new pause - unless the batch is a
// wave on fresh photos alone, when it goes back with the rest. So the same few photos can never pause a run, or a
// pilot, pass after pass. Changes the outcomes in place; returns {wave, refused, fresh, again, n}.
export function refusalWave(outcomes, n, items) {
  const marked = new Set((items || []).filter(i => i && i.r).map(i => i.s + ' ' + i.id));
  const refused = (outcomes || []).filter(o => o && o.rule === 'refused');
  const fresh = refused.filter(o => !marked.has(o.source + ' ' + o.id)).length;
  const wave = fresh >= CFG.refusalWaveMin && fresh / Math.max(1, n) > CFG.refusalWaveShare;
  for (const o of refused) {
    if (wave) { o.release = true; o.retry = true; }
    else if (marked.has(o.source + ' ' + o.id)) o.retry = false;   // refused again: final for it
  }
  return { wave, refused: refused.length, fresh, again: refused.length - fresh, n };
}

// Results that cannot be downloaded (the batch has ended and this key sees it, but its answers do not come down):
// photo_ai_batch_dl_failed counts the failures of this batch (dl_fails) and the job's run (dl_run: the batch of each
// failure since the last download that worked). Round 13:
//   - a batch whose results failed CFG.dlFailStop times is SET ASIDE (photo_ai_batch_abandon): its reserved amount is
//     booked as spent, its photos wait with it (round 20: until a person resumes after its CFG.watchHours watch; see
//     heldPause - never back on their own), it is read again
//     at most every CFG.abandonLeaseMinutes meanwhile and collected if it comes down, and its failures leave the job's
//     run - so one batch whose file never comes down can neither hold the job nor pause it again after each resume. The
//     first time, the state reason says so once (only while the job works; a paused job keeps its own reason). A short
//     read that may still settle (the same short file again, readCheck) gets up to CFG.shortReadSettle more reads first,
//     and (round 14) is not counted in the job's run at all while it may settle (photo_ai_batch_dl_failed settle_reads):
//     only a batch that went past its settle window without settling - set aside then - counts toward a pause;
//   - round 17: the job pauses on ONE rule, an outage spread over time: result downloads failed on at least
//     CFG.dlFailStop different passes spanning at least CFG.dlFailMinutes, from at least two batches, with no download
//     that worked in between (photo_ai_batch_dl_failed keeps the run's passes, dl_run_at). A brief burst - one pass
//     with several ended batches each failing once, or a few passes in a row - never pauses; a 429 never counts toward
//     it at all (collectAll: it waits, as a retrieve 429 does). A batch set aside stays in the run (its failures are the
//     outage's evidence), but one batch alone never pauses. (Before, any 3 failures in a row from two batches - even in
//     one pass - or a second batch set aside paused the job until a person resumed it: two rules, now one.) Then
//     nothing new is sent while answers cannot be read; every pass, paused or not, tries them again. A resume starts
//     the run again. Round 19: the run has no time limit (round 18's 60-minute window let an outage with batches
//     ending more than an hour apart go on unpaused, its photos sent and paid for again); a set-aside batch stays in
//     it as evidence, so one later failure of another batch with nothing working in between can pause (needs a resume).
async function downloadsFailing(ctx, state, row, f, why, flags, done) {
  if (!f || !f.ok) return;
  const mine = Number(f.batch_fails || 0);
  const settling = Number(f.same || 0) >= 1 && mine < CFG.dlFailStop + CFG.shortReadSettle;
  const last = /^[0-9]{3}$/.test(String(why)) ? 'HTTP ' + why : String(why);
  if (mine >= CFG.dlFailStop && !settling) {
    const working = ['dry_run', 'pilot', 'run'].includes(state.mode) && !flags.paused;
    const a = await rpc(ctx, 'photo_ai_batch_abandon', { ledger_id: row.ledger_id, lease_minutes: CFG.abandonLeaseMinutes,
      why: 'its results failed to download ' + mine + ' times (last: ' + last + ')',
      reason: working ? 'results: the results of one batch (ledger ' + row.ledger_id + ') failed to download ' + mine +
        ' times (last: ' + last + '). It is set aside: its reserved amount is booked, it is read again hourly for ' +
        CFG.watchHours + ' hours, and its photos are held with it until a person resumes the job (the job pauses when ' +
        'the ' + CFG.watchHours + ' hours end). The job carries on' : undefined });
    if (a && a.ok && done) done.push({ ledger_id: row.ledger_id, set_aside: true });
  }
  if (flags.paused || !['dry_run', 'pilot', 'run'].includes(state.mode)) return;
  const passes = Number(f.job_passes || 0), minutes = Math.floor(Number(f.job_span_s || 0) / 60);
  const batches = Number(f.job_batches || 0), inRow = Number(f.job_in_row || 0);
  if (!(f.counted !== false && passes >= CFG.dlFailStop && minutes >= CFG.dlFailMinutes && batches >= 2)) return;
  flags.paused = true;
  await setState(ctx, { expect_mode: state.mode, mode: 'paused', resume_mode: state.mode,
    reason: 'results: result downloads failed on ' + passes + ' passes over ' + minutes + ' minutes (' + inRow +
            ' failures from ' + batches + ' batches), with none working in between (last: ' + last + '). ' +
            'Nothing new is sent while answers cannot be read; the batches stay at Anthropic with their photos (no try ' +
            'used) and every pass tries them again. Check Anthropic\'s status, then resume' });
}

// Round 13: a batch set aside (on the watch list with its batch id). While it is watched and its lease has run out, it
// is taken again (photo_ai_batch_take abandoned) and read: whole, it is collected like any other batch (for its measured
// cost); not, it is set aside again (booked, a new lease) and counts toward nothing. Returns the take, with the lines,
// or null when it was not read this pass.
// Round 14: the same settle rule as the main path. Each read that is not whole is counted on the batch alone
// (photo_ai_batch_dl_failed aside: true - never in the job's counts), with the short file's fingerprint; once the very
// same short file has come down CFG.shortReadSettle times in a row, Anthropic's own file lacks those lines: the batch is
// collected (finishCollect) with missing_settled set, so the answers that came down are stored and only the missing
// requests use a try and are booked at their reserved worst case - never deleted unread and paid for twice.
async function readSetAside(ctx, state, row, deadline, done) {
  if (row.lease_until && Date.parse(row.lease_until) > ctx.now()) return null;
  const take = await rpc(ctx, 'photo_ai_batch_take', { ledger_id: row.ledger_id, abandoned: true, lease_minutes: CFG.takeLeaseMinutes });
  if (!take.ok) return null;
  const model = PRICES[take.model] ? take.model : state.model;   // the model the batch was sent to
  const rr = await readResults(ctx, row.batch_id, deadline);
  let parsed = null, chk = { complete: false, why: String(rr.status || rr.errType || 'error'), sig: null };
  if (rr.ok) {
    parsed = parseResults(rr.lines, take.items, model, take.kind === 'pilot' ? CFG.pilotSamples : CFG.runSamples);
    chk = readCheck(rr.lines, parsed, take.items, null);
  }
  if (!chk.complete) {
    const f = await rpc(ctx, 'photo_ai_batch_dl_failed', { ledger_id: row.ledger_id, sig: chk.sig || null, aside: true });
    if (chk.sig && f && f.ok && Number(f.same || 0) >= CFG.shortReadSettle) {
      // the very same short file, CFG.shortReadSettle times in a row: settled as on the main path
      parsed.counts.missing_settled = chk.missing;
      done.push({ ledger_id: row.ledger_id, set_aside_settled: chk.missing });
      return { take, parsed, model };
    }
    // not whole again: set aside again (booked, a new lease); no count of the job changes
    await rpc(ctx, 'photo_ai_batch_abandon', { ledger_id: row.ledger_id, lease_minutes: CFG.abandonLeaseMinutes });
    done.push({ ledger_id: row.ledger_id, set_aside_read_failed: chk.why });
    return null;
  }
  return { take, parsed, model };
}

// Round 12: is a results file whole? Every request of the batch must have its line. An ended batch's file that is
// empty, or lacks lines, came down short (a download cut off at a line break, an empty body from a proxy or a fault at
// Anthropic): it is a failed download like any other - nothing is booked from it, no try is used, the batch stays at
// Anthropic with its photos and its reservation stays held, and the failure counts toward the dlFailStop pause.
// Settled only when the very same short file (sig: its line count and which requests it answers) has come down
// CFG.shortReadSettle times in a row: then Anthropic's own file lacks those lines, and each missing request uses a try
// ('no result') and is booked at its reserved worst case, never $0. An empty file (or one that answers none of this
// batch's requests) never settles that way. Returns {complete} or {complete: false, why, sig, missing}.
export function readCheck(lines, parsed, items, requestCounts) {
  const want = (items || []).length;
  const outs = (parsed && parsed.outcomes) || [];
  if (outs.length >= want) return { complete: true };
  const got = (lines || []).length;
  const rc = requestCounts || {};
  const ended = ['succeeded', 'errored', 'canceled', 'expired'].reduce((t, k) => t + (Number(rc[k]) || 0), 0);
  if (!outs.length) {
    return { complete: false, missing: want, sig: null,
             why: got ? 'a results file that answers none of the batch\'s requests' : 'an empty results file' };
  }
  const ids = outs.map(o => o.source + ' ' + o.id).sort().join('\n');
  return { complete: false, missing: want - outs.length,
           sig: createHash('sha256').update(got + '\n' + ids).digest('hex').slice(0, 16),
           why: 'a short results file (' + outs.length + ' of ' + want + ' answers' +
                (ended > got ? '; Anthropic counts ' + ended + ' results' : '') + ')' };
}

// The pause reason's tail: what photo_ai_batch_collect did with this batch's photos (its own counts, not a guess).
function batchFate(col) {
  const rel = Number((col && col.released) || 0), gave = Number((col && col.gave_up) || 0), later = Number((col && col.retry_later) || 0);
  return 'in this batch ' + rel + ' went back with no try used, ' + gave + (gave === 1 ? ' was' : ' were') + ' given up' +
    (later ? ' and ' + later + ' used a try' : '');
}

// Round 20: ONE rule for the photos of a batch set aside. They never go back to the queue on their own. When a set-aside
// batch's CFG.watchHours watch is over (Anthropic has finished it for certain, and its results never came down), the
// job pauses with a plain reason, and the batch row is kept as evidence; a person's resume (photo_ai_state_set
// clear_hold, photo_describe_resume.sql) lets those photos go back with no try used and starts the job again. Round 21:
// the same rule for a row given up as lost (recoverPending: its POST's reply was lost and its batch was never found or
// read), watched CFG.watchHours from when it was made. So no outage of these shapes, however long, sends a photo a
// second time, and pays for it twice, without a person seeing it first (the designed exception: a batch Anthropic
// answers 404 to the key that sent it is gone, notVisible, and its photos go back). (Before, the photos came back by themselves after the watch, and several endless-outage shapes sent them
// again before any pause: results 500 with batches ending minutes apart, retrieve 500 with batches made close
// together, results 429 for ever, a pending row adopted late.) A job already paused keeps its own reason (any resume
// lets them go too); a job not working (off) is left as it is.
async function heldPause(ctx, state, held, flags, done) {
  const batches = Number((held && held.batches) || 0);
  if (!batches || flags.paused || !['dry_run', 'pilot', 'run'].includes(state.mode)) return;
  const photos = Number(held.photos || 0);
  flags.paused = true;
  const ids = (held.ledger_ids || []).slice(0, 10).join(', ') + (batches > 10 ? ', ...' : '');
  await setState(ctx, { expect_mode: state.mode, mode: 'paused', resume_mode: state.mode,
    reason: 'held: ' + photos + ' photos from batches that could not be downloaded are held (' +
            (batches === 1 ? '1 batch' : batches + ' batches') + ' set aside or lost, ' + CFG.watchHours + '-hour watch over, ledger ' + ids + '; Anthropic has finished ' +
            'them and nothing came down). Resume to send them again, or check the RUNBOOK' });
  done.push({ held_pause: photos, held_batches: batches });
}

export async function collectAll(ctx, state, deadline) {
  const done = [];
  const list = await rpc(ctx, 'photo_ai_batch_list', {});
  const known = new Set(list.known_ids || []);
  const open = list.open || [];
  await recoverPending(ctx, open, list.watch || [], known, done, deadline);
  const flags = { paused: false };
  await heldPause(ctx, state, list.held, flags, done);
  for (const row of open) {
    if (ctx.now() > deadline - CFG.collectReserveMs) break;
    if (row.status === 'pending') continue;          // recoverPending's job
    // only a delete at Anthropic is left: a collected batch, or one closed as gone (a 404 to the key that sent it) -
    // if that 404 was a passing fault, the batch is still deleted there; a 404 to the delete settles it as well - or
    // (round 13) a batch set aside whose 26 hours are over (photo_ai_batch_deleted closes it booked; round 20: its
    // photos stay held until a resume, heldPause)
    if (row.status === 'collected' || row.status === 'failed' || row.abandoned_at) {
      if (await deleteAtAnthropic(ctx, row, { state, flags, done })) done.push({ ledger_id: row.ledger_id, deleted: true });
      continue;
    }
    if (row.status === 'collecting' && row.lease_until && Date.parse(row.lease_until) > ctx.now()) continue;
    const g = await api(ctx, c => c.messages.batches.retrieve(row.batch_id, { timeout: leftFor(ctx, deadline, 15000) }));
    // 404 (or 401 / 403): gone (the same key, or past 29 days) or another key: notVisible
    if (!g.ok && [401, 403, 404].includes(g.status)) { await notVisible(ctx, state, row, g.status, flags, done); continue; }
    // anything else (no answer, 5xx, 429): the next pass asks again. Round 15: once the batch is CFG.watchHours old it
    // has ended for sure (Anthropic ends a batch within 24 hours), so from then on a failed retrieve is a failed read
    // of its results, counted by the one rule below: three in a row set it aside (booked), it is read again hourly for
    // 26 hours, then deleted at Anthropic and (round 20) its photos held until a resume (heldPause). Before, a batch whose retrieve
    // failed for good was asked again every pass for ever: never counted, its photos held, the undo refused.
    if (!g.ok && Number(row.age_s || 0) <= CFG.watchHours * 3600) {
      done.push({ ledger_id: row.ledger_id, retrieve_failed: g.status || g.errType || 'error' });
      continue;
    }
    if (g.ok && (!g.data || g.data.processing_status !== 'ended')) continue;
    const take = await rpc(ctx, 'photo_ai_batch_take', { ledger_id: row.ledger_id, lease_minutes: CFG.takeLeaseMinutes });
    if (!take.ok) continue;
    const rr = g.ok ? await readResults(ctx, row.batch_id, deadline) : g;
    if (!rr.ok) {
      // (or, round 15, retrieve failed and the batch is past CFG.watchHours: see above)
      // retrieve has just shown this batch, ended, to this key: it is not gone, whatever the download said (a 404 or
      // 5xx on the results file, a 401 / 403, a download that broke off). Its lease runs out and a later pass reads
      // it again; its photos stay with it, nothing is booked. (Closing it as gone here once put its photos back
      // while the batch - answered and billed - stayed at Anthropic: they were paid for twice and it was never
      // deleted.) Only past the 29 days Anthropic keeps results, when retrieve can still show it but its results
      // cannot be downloaded any more, is it gone.
      if (Number(row.age_s || 0) > CFG.batchKeepDays * 86400) await notVisible(ctx, state, row, 404, flags, done);
      else {
        const why = rr.status || rr.errType || 'error';
        done.push({ ledger_id: row.ledger_id, download_failed: why });
        // round 17: a 429 ("too many requests") waits, as a retrieve 429 does: never counted toward the job's pause,
        // and until the batch is CFG.watchHours old not counted at all (its lease runs out and a later pass reads it
        // again). Past then it counts on the batch alone (job false), so one that never comes down is still set aside.
        const r429 = rr.status === 429;
        if (r429 && Number(row.age_s || 0) <= CFG.watchHours * 3600) continue;
        await downloadsFailing(ctx, state, row, await rpc(ctx, 'photo_ai_batch_dl_failed', { ledger_id: row.ledger_id, job: !r429 }),
                               why, flags, done);
      }
      continue;
    }
    const model = PRICES[take.model] ? take.model : state.model;   // the model the batch was sent to
    const parsed = parseResults(rr.lines, take.items, model, take.kind === 'pilot' ? CFG.pilotSamples : CFG.runSamples);
    const c = parsed.counts;
    // round 12: an empty or short file is a download that failed, never 'no result' for the photos (see readCheck)
    const chk = readCheck(rr.lines, parsed, take.items, g.data.request_counts);
    if (!chk.complete) {
      // round 14: settle_reads - a short read that can still settle (sig set, fewer than dlFailStop + shortReadSettle
      // failed reads of this batch) is left out of the job's run of failed downloads (dl_run): several batches each
      // coming down short at once never pause the job before any of them could settle
      const f = await rpc(ctx, 'photo_ai_batch_dl_failed', { ledger_id: row.ledger_id, sig: chk.sig,
                                                             settle_reads: CFG.dlFailStop + CFG.shortReadSettle });
      if (!(chk.sig && f && f.ok && Number(f.same || 0) >= CFG.shortReadSettle)) {
        done.push({ ledger_id: row.ledger_id, download_failed: chk.why });
        await downloadsFailing(ctx, state, row, f, chk.why, flags, done);
        continue;
      }
      // the very same short file, CFG.shortReadSettle times in a row: Anthropic's own file lacks those lines. Settled:
      // each missing request uses a try ('no result') and is booked at its reserved worst case (photo_ai_batch_collect)
      c.missing_settled = chk.missing;
    }
    await finishCollect(ctx, state, row, take, parsed, model, done);
  }
  // round 13: the batches set aside (their results failed to download dlFailStop times), read again at most every
  // CFG.abandonLeaseMinutes while they are watched: one that comes down whole is collected like any other
  for (const row of (list.watch || [])) {
    if (!row.batch_id || !row.abandoned_at) continue;   // a lost row: recoverPending looks for it by marker
    if (ctx.now() > deadline - CFG.collectReserveMs) break;
    const got = await readSetAside(ctx, state, row, deadline, done);
    if (got) await finishCollect(ctx, state, row, got.take, got.parsed, got.model, done);
  }
  return done;
}

// One batch read whole: photo_ai_batch_collect books it, it is deleted at Anthropic, and a run (or pilot) batch that
// went badly pauses the job. (Split out of collectAll in round 13, so a batch set aside and read later goes the same way.)
async function finishCollect(ctx, state, row, take, parsed, model, done) {
  const c = parsed.counts;
  const sys = requestErrorVerdict(parsed.outcomes, take.items, c.n);
  c.request_errors_again = sys.by['request error'].again;
  c.image_unreadable_again = sys.by['image unreadable'].again;
  if (sys.systemic) c.invalid_put_back = sys.rules.slice();
  const systemic = sys.systemic;
  const wave = refusalWave(parsed.outcomes, c.n, take.items);
  if (wave.wave) c.refusal_wave = true;
  c.refused_again = wave.wave ? 0 : wave.again;   // marked photos refused again, given up as their own (no wave)
  const col = await rpc(ctx, 'photo_ai_batch_collect', {
    ledger_id: row.ledger_id, model, cost_usd: Number(parsed.cost.toFixed(8)),
    usage: parsed.usage, counts: c, samples: parsed.samples, outcomes: parsed.outcomes
  });
  if (!col.ok) return;
  const entry = { ledger_id: row.ledger_id, kind: take.kind, written: col.written || 0, retry_later: col.retry_later || 0,
                  released: col.released || 0, gave_up: col.gave_up || 0, cost_usd: Number(parsed.cost.toFixed(8)) };
  // this key has just read the batch's results: a 404 to its delete now means it is gone (round 14: seen)
  entry.deleted = await deleteAtAnthropic(ctx, { ledger_id: row.ledger_id, batch_id: row.batch_id, key_tag: row.key_tag,
                                                 age_s: row.age_s }, { seen: true });
  // a run batch that went badly pauses the job (the pilot has its own gate). "Badly": many invalid requests of one
  // kind (requestErrorVerdict: they went back with no try used), or more than half of the requests not completed by
  // Anthropic (an error on its side, expired, canceled: they went back with no try used too). An invalid request
  // that is one photo's own (a single image Anthropic cannot process, a single request error) was final for that
  // photo and never counts toward a pause. The reason says what photo_ai_batch_collect actually did (col).
  const invalid = c.request_errors + c.image_unreadable;
  const notDone = c.errored - invalid + c.expired + c.canceled;
  if (wave.wave && (take.kind === 'run' || take.kind === 'pilot') && state.mode === take.kind) {
    // round 11: a refusal wave pauses a pilot as well as a run. A pilot paused so is marked judged (pilot_report), so
    // a resume sends a NEW pilot instead of judging this one again (and pausing again on the same refusals)
    const patch = { expect_mode: take.kind, mode: 'paused', resume_mode: take.kind,
      reason: (take.kind === 'pilot' ? 'pilot' : 'run') + ' batch: the model declined to describe ' + wave.refused + ' of ' +
              c.n + ' photos (refusals). So many at once is not about each photo (a prompt, model or image-step change?): ' +
              'the refused photos go back with no try used (' + batchFate(col) + '). Look at the samples and the build, ' +
              'then resume: a refusal now and then stays final for its photo' };
    if (take.kind === 'pilot') {
      patch.pilot_report = { ledger_id: row.ledger_id, photos: c.n, answered: c.succeeded, refused: wave.refused,
                             refusal_wave: true, passed: false };
    }
    await setState(ctx, patch);
    entry.paused = true;
    entry.refusal_wave = wave.refused;
  } else if (take.kind === 'run' && (systemic || (c.n >= CFG.runErrorMinN && notDone / c.n > CFG.runErrorMax))) {
    const kinds = [c.request_errors ? c.request_errors + ' request error' : null,
                   c.image_unreadable ? c.image_unreadable + ' image unreadable' : null].filter(Boolean).join(', ');
    const types = Object.keys(c.error_types).filter(t => !/invalid_request/.test(t))
      .concat(c.expired ? ['expired'] : [], c.canceled ? ['canceled'] : []).join(', ');
    await setState(ctx, { expect_mode: 'run', mode: 'paused', resume_mode: 'run',
      reason: systemic
        ? 'run batch: ' + invalid + ' of ' + c.n + ' requests were refused as invalid (' + kinds + '). So many at once ' +
          'points at the request (the way the images or the format are sent), not at each photo: ' + batchFate(col) +
          '. Check the build, then resume: each comes back in a later batch on its own and is given up if it is ' +
          'refused again'
        : 'run batch: ' + notDone + ' of ' + c.n + ' requests errored, expired or were canceled (' + (types || 'error') + '); ' +
          batchFate(col) });
    entry.paused = true;
  }
  done.push(entry);
}

// ---------------------------------------------------------------- dry run --------------------------

// Builds every request for these photos in memory and sends nothing. The report holds counts only.
export async function dryRun(ctx, state, items, until) {
  const t0 = ctx.now();
  const res = await loadAll(ctx, items, until);
  const rules = {};
  for (const f of res.failed) rules[f.rule] = (rules[f.rule] || 0) + 1;
  let bytes = 0, tokens = 0, reqBytes = 0, typical = 0, worst = 0, leaks = 0, rotated = 0;
  const bySource = { cc: 0, pp: 0 }, byVia = {};
  for (const r of res.ready) {
    const params = buildParams(state, r.img);
    reqBytes += Buffer.byteLength(JSON.stringify({ custom_id: customId(r.item, LEDGER_PLACEHOLDER), params }));
    const c = requestCost(state, r.img);
    bytes += r.img.bytes; tokens += r.img.tokens; typical += c.typical_usd; worst += c.worst_usd;
    if (metadataLeaks(Buffer.from(r.img.b64, 'base64'), r.img.orientation !== 1).length) leaks++;
    if (r.img.orientation !== 1) rotated++;
    bySource[r.item.source] = (bySource[r.item.source] || 0) + 1;
    if (r.via) byVia[r.via] = (byVia[r.via] || 0) + 1;
  }
  const n = res.ready.length;
  const reached = n + res.failed.length;
  return {
    photos: items.length, reached, read_ok: n, read_ok_by_source: bySource, read_ok_by_copy: byVia, failed: rules, not_reached: res.unreached.length,
    transient_errors: res.transient, metadata_leaks: leaks, kept_rotation: rotated,
    mean_image_kb: n ? Math.round(bytes / n / 1024) : 0,
    mean_image_tokens: n ? Math.round(tokens / n) : 0,
    request_mb: Number((reqBytes / 1048576).toFixed(2)),
    per_photo_typical_usd: n ? Number((typical / n).toFixed(7)) : 0,
    per_photo_worst_usd: n ? Number((worst / n).toFixed(7)) : 0,
    assumed: { text_tokens: CFG.textTokensGuess, output_tokens: CFG.outputTokensGuess, max_tokens: CFG.maxTokens[state.thinking] || 1024,
               prompt_cache: cacheTtl(state),
               // can the mark cache anything at all? (the marked part against the model's minimum; the pilot measures it)
               prompt_cache_can_apply: cacheTtl(state) === 'off' ? 'no (off)' : cacheOutlook().can_apply },
    ms: ctx.now() - t0,
    sent_to_anthropic: 0
  };
}

// ---------------------------------------------------------------- submit ---------------------------

async function unclaim(ctx, list) {
  if (list.length) await rpc(ctx, 'photo_ai_unclaim', { items: list });
}

// The one-off test call with one photo: {ok} / {transient} / {tooMany, fail} (a 429: tooMany holds or pauses, round
// 11) / {imageRefused} (400 invalid_request_error in Anthropic's words for one picture it cannot use, with no request
// path: imageRefusal) / {fatal, reason} (any other refusal: the model, the schema, a media type or an encoding the
// request names by its path - pathRefused, the reason names that path -, the size of the whole request, 401, 403, 404,
// 413 - the request is wrong, whatever the photo) / {notSent, may} (photo_ai_probe_open refused: the mode changed, the
// money, or a 429 hold).
// Every call is booked BEFORE it is made: photo_ai_probe_open checks the mode and the money (spent + held + need_usd,
// the batch's worst case, + this call's worst case) under the state lock and opens a 'probe' ledger row holding the
// call's worst case at the standard price. photo_ai_probe_log then settles that row: the measured cost when it was
// answered; nothing when Anthropic refused it outright (a 4xx is not billed); its worst case when no clear answer came
// back (no reply, a timeout, a 5xx: it may have been billed). A pass that dies in between (or whose log call fails)
// leaves the row open, and the next pass books its worst case (photo_ai_tick). So a call can never go uncounted.
// Its timeout is what is left of the pass after the time kept for the POST (at most 30 s): it can never run the pass
// past Vercel's 60 s.
async function probe(ctx, state, ready, need, deadline) {
  const params = buildParams(state, ready.img);
  const worst = requestCost(state, ready.img).worst_usd / BATCH_RATE;
  const op = await rpc(ctx, 'photo_ai_probe_open', { expect_mode: state.mode, model: state.model,
    reserved_usd: Number(worst.toFixed(6)), need_usd: Number(((need || 0) + worst).toFixed(6)) });
  if (!op || !op.ok) return { ok: false, notSent: true, may: op || {} };
  const r = await api(ctx, c => c.messages.create(params, { timeout: leftFor(ctx, deadline - CFG.submitReserveMs, 30000) }));
  if (r.ok && r.data) {
    const cost = usageCost(state.model, r.data.usage, false);
    const j = judgeMessage(r.data);
    await rpc(ctx, 'photo_ai_probe_log', { ledger_id: op.ledger_id, outcome: 'answered', ok: true, model: state.model,
      cost_usd: Number(cost.toFixed(8)), usage: r.data.usage || null,
      note: j.ok ? 'probe ok' : 'probe ok; its answer was not stored: ' + j.rule });
    return { ok: true };
  }
  const unclear = r.status === 0 || r.status >= 500;    // no clear answer: it may have been billed
  await rpc(ctx, 'photo_ai_probe_log', { ledger_id: op.ledger_id, outcome: unclear ? 'no clear answer' : 'refused', ok: false,
    note: 'probe ' + (unclear ? 'got no clear answer' : 'refused') + ' (HTTP ' + r.status + ', ' + (r.errType || 'error') + ')' });
  // round 11: a 429 is "too many requests" (or a spend limit reached): submit counts it (tooMany), never a plain retry
  if (r.status === 429) return { ok: false, tooMany: true, fail: { status: r.status, errType: r.errType, errCode: r.errCode, errMsg: r.errMsg } };
  if (r.status === 0 || r.status >= 500) return { ok: false, transient: true };
  // round 13: a 400 that says the account's spend limit is reached is neither the photo's nor the request's: the job
  // pauses saying so (the photo goes back with no try used, unmarked)
  if (spendLimitReached(r)) return { ok: false, fatal: true, spendLimit: true, reason: spendReason(r, 'the test call') };
  if (r.status === 400 && r.errType === 'invalid_request_error' && imageRefusal(r.errMsg)) {
    return { ok: false, imageRefused: true };
  }
  // round 11: a 400 whose message names a part of the request by its path ("messages.#.content.#.image.source...:",
  // "output_config.format.schema:") is about the request as built - the reason names that path, never "this image".
  // The photo it went with is marked (pathRefused: back with no try used, soft_rule 'request error', claimed last), so
  // a resume tests the request with ANOTHER photo first and cannot stop on the same photo again and again.
  const path = r.status === 400 ? (r.errPath || requestPath(r.errMsg)) : null;
  if (path) {
    return { ok: false, fatal: true, pathRefused: true, path,
      reason: 'the first test call was refused (HTTP 400, ' + (r.errType || 'error') + ') at ' + path + ': Anthropic names a ' +
              'part of the request, so the request as this build makes it is wrong there - not the photo as such. Nothing ' +
              'was sent; the photo tried went back with no try used and is tried last, so a resume tests the request with ' +
              'another photo first. Check the build (that part of the request), then resume' };
  }
  return { ok: false, fatal: true, reason: 'the first test call was refused (HTTP ' + r.status + ', ' + (r.errType || 'error') + ')' +
    (r.status === 400 ? ': the request itself is wrong, not an image' : '') };
}

// The request path an 'invalid request' message names ("messages.0.content.0.image.source.base64" ->
// "messages.#.content.#.image.source.base64"): field names only - letters, digits, dots and underscores; an index (a
// part that is all digits) becomes '#'; at most 80 characters; null when it names none. Read from the message with the
// keys taken out (scrub), so a field name like base64 keeps its digits.
export function requestPath(message) {
  const m = REQUEST_PATH.exec(String(message == null ? '' : message));
  if (!m) return null;
  const p = m[0].replace(/^[\s"'`]/, '').replace(/\s*:$/, '').replace(/[^A-Za-z0-9_.#]/g, '')
    .split('.').map(s => (/^[0-9#]+$/.test(s) ? '#' : s)).join('.').slice(0, 80);
  return p || null;
}

// The test call goes with the first ready photo. A photo refused because of its image is set aside and the next ready
// photo is tried, up to CFG.probeTries. Returns the verdict of the last call plus aside (the photos refused for their
// image); imagesRefused when every call made was refused for its image. What happens to the ones set aside is
// probeAside's to say. A call is made only with at least CFG.probeMinMs of the pass left after the time kept for the
// POST; otherwise it waits for the next pass (noTime, like a soft failure: nothing proved the request).
// need: the batch's worst case, checked with each call's own by photo_ai_probe_open.
async function probeFirst(ctx, state, ready, need, deadline) {
  const aside = [];
  for (let i = 0; i < ready.length && i < CFG.probeTries; i++) {
    if (deadline - CFG.submitReserveMs - ctx.now() < CFG.probeMinMs) return { ok: false, transient: true, noTime: true, aside };
    const pr = await probe(ctx, state, ready[i], need, deadline);
    if (pr.imageRefused) { aside.push(ready[i]); continue; }
    return Object.assign(pr, { aside, tried: ready[i] });
  }
  return { ok: false, imagesRefused: true, aside };
}

// The photos the test call set aside (refused for their image) -> unclaim items, and how many were given up / put back.
//   A later call with the same request passed (pr.ok): the refusals were the images' own - given up as 'image
//     unreadable', as one in a batch is.
//   The request was refused for something else (pr.fatal): the refusals may have been the request's too - back with no
//     try used ('release'); the job pauses on the fatal reason.
//   Otherwise (every call refused for its image, or the last answer was transient) nothing proved the request: a photo
//     refused for its image for the SECOND time (r: true, put back once already) is given up; the others go back with
//     no try used as a soft failure 'image unreadable' (transient), which marks them - each comes back later, last in a
//     claim and at most one per batch - so the same photos can never pause the job pass after pass.
// Exported for the tests.
export function probeAside(pr) {
  const items = [];
  let gaveUp = 0, putBack = 0;
  for (const r of pr.aside || []) {
    const it = { source: r.item.source, id: r.item.id };
    if (pr.ok || (!pr.fatal && r.item.r)) { items.push(Object.assign(it, { outcome: 'final', rule: 'image unreadable' })); gaveUp++; }
    else if (pr.fatal) { items.push(Object.assign(it, { outcome: 'release' })); putBack++; }
    else { items.push(Object.assign(it, { outcome: 'transient', rule: 'image unreadable' })); putBack++; }
  }
  return { items, gaveUp, putBack };
}

// Round 11: Anthropic answered 429 (too many requests) to the batch POST or the test call. photo_ai_too_many counts it
// (post_429_in_row: back to 0 when a batch POST is accepted, a test call is answered, or the job is resumed) and holds
// new batches and test calls for CFG.tooManyHoldMinutes (post_hold_until: submit sends nothing before then, and
// photo_ai_batch_open / photo_ai_probe_open refuse; collecting goes on). A 429 that says a spend limit is reached
// pauses the job at once, and so does the second 429 in a row: neither clears by waiting, and a POST every pass for
// ever is what this replaces. The photos have already gone back with no try used.
async function tooMany(ctx, S, f, what) {
  const t = await rpc(ctx, 'photo_ai_too_many', { hold_minutes: CFG.tooManyHoldMinutes });
  const inRow = Number((t && t.in_row) || 1);
  const spend = spendLimit429(f);
  if (!spend && inRow < 2) return { too_many: inRow, hold_until: (t && t.hold_until) || null };
  await setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode,
    reason: spend
      ? spendReason(f, what)   // round 13: the same words as a 400 that says so
      : 'Anthropic answered "too many requests" (HTTP 429) to ' + what + ' ' + inRow + ' times in a row, at least ' +
        CFG.tooManyHoldMinutes + ' minutes apart. Nothing new is sent; batches already sent are still collected. Check ' +
        'the rate limits and usage in the Anthropic Console, then resume' });
  return { too_many: inRow, paused: true, spend_limit: spend };
}

// The end of the image loading in a pass: fetchWindowMs from now, and never into the time kept for the POST. Round 13:
// a pass that must make the test call first (probe_ok false) also keeps probeMinMs + probeSlackMs for it, and loads
// with hardStop (no fetch runs past this), so slow images can never leave the test call too little time pass after pass.
export function fetchUntilFor(S, now, deadline) {
  const keep = CFG.submitReserveMs + (S && S.probe_ok ? 0 : CFG.probeMinMs + CFG.probeSlackMs);
  return Math.min(now + CFG.fetchWindowMs, deadline - keep);
}

async function submit(ctx, S, deadline, spec) {
  // round 11: after a 429 nothing new is sent before post_hold_until (nothing is claimed either)
  if (S.post_hold_until && Date.parse(S.post_hold_until) > Date.parse(S.now || new Date(ctx.now()).toISOString())) {
    return { held_until: S.post_hold_until, why: 'too many requests: no new batch or test call before then' };
  }
  const fetchUntil = fetchUntilFor(S, ctx.now(), deadline);
  // round 13: a pass that must make the test call first, with too little time left to fetch even one image before the
  // time kept for the test call and the POST, claims nothing: the photos wait for the next pass, no try used
  if (!S.probe_ok && fetchUntil - ctx.now() < CFG.fetchStartMinMs) {
    return { probe: 'not enough time left in this pass; next pass' };
  }
  const claim = await rpc(ctx, 'photo_ai_claim', Object.assign({ studio_min_side: CFG.studioMinSide }, spec.claim));
  const items = dropDeadCdn(S, claim.items || [], ctx.now());
  if (!items.length) return { idle: true, held: !!claim.held };
  const loaded = await loadAll(ctx, items, fetchUntil, { hardStop: !S.probe_ok });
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
    // A photo with no source at all (no own copy, no Studio copy big enough, the CDN past cdn_until): given up as
    // 'no source' at once (photo_describe_retry_no_source.sql puts those back once their copies exist)
    const hostDown = !f.transient && f.host && downHosts.has(f.host);
    back.push({ source: f.item.source, id: f.item.id,
                outcome: f.final ? 'final' : hostDown || f.transient ? 'transient' : 'fetch_failed',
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
    const n = Buffer.byteLength(JSON.stringify({ custom_id: c, params: buildParams(S, r.img) })) + 1;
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
    // too little of the pass left for a test call and the POST after it: the photos wait for the next pass
    if (deadline - CFG.submitReserveMs - ctx.now() < CFG.probeMinMs) {
      await releaseReady();
      return Object.assign(out, { probe: 'not enough time left in this pass; next pass' });
    }
    // each test call is booked first (photo_ai_probe_open: the mode and the money again, under a lock, right before
    // it - a pause, stop or off that landed while this pass was fetching images wins, and nothing reaches Anthropic)
    const pr = await probeFirst(ctx, S, ready, reserve, deadline);
    // the photos refused for their image (probeAside: given up only once a later call proved the request, or on their
    // second refusal; otherwise back with no try used)
    const aside = probeAside(pr);
    if (pr.notSent) {
      const set = new Set(pr.aside);
      await unclaim(ctx, aside.items.concat(ready.filter(r => !set.has(r)).map(r => ({ source: r.item.source, id: r.item.id, outcome: 'release' }))));
      const may = pr.may || {};
      if (may.error === 'cap') { await pauseCap(may.spent_usd, may.reserved_usd, may.cap_usd, reserve + probeWorst); return Object.assign(out, { stopped: 'cap' }); }
      if (may.error === 'mode') return Object.assign(out, { error: 'mode changed to ' + String(may.mode) + ' during the pass; nothing sent' });
      if (may.error === 'hold') return Object.assign(out, { held_until: may.hold_until || null, why: 'too many requests: no test call before then' });
      return Object.assign(out, { error: 'the test call was not booked (' + String(may.error || 'refused') + '); nothing sent' });
    }
    if (!pr.ok) {
      // nothing is sent this pass: the rest go back with no try used. Round 11: the photo a path-named 400 went with
      // goes back marked ('request error', no try used, claimed last), so a resume tries the request with another one
      const set = new Set(pr.aside);
      const rest = ready.filter(r => !set.has(r)).map(r => (pr.pathRefused && r === pr.tried
        ? { source: r.item.source, id: r.item.id, outcome: 'transient', rule: 'request error' }
        : { source: r.item.source, id: r.item.id, outcome: 'release' }));
      await unclaim(ctx, aside.items.concat(rest));
      if (pr.tooMany) Object.assign(out, await tooMany(ctx, S, pr.fail, 'the test call'));
      if (pr.fatal) await setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode, reason: pr.reason });
      else if (pr.imagesRefused && aside.putBack) {
        // every photo tried was refused for its image, and nothing proved the request: that is more likely the request
        // (the way the image is sent) than so many photos in a row. A paused job sends nothing, so this cannot loop;
        // the photos wait (marked) and a resume tries other photos first.
        await setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode,
          reason: 'the first test call: each of the ' + pr.aside.length + ' photos tried was refused as an image Anthropic ' +
                  'could not process (image unreadable). ' + aside.putBack + ' went back with no try used and ' + aside.gaveUp +
                  (aside.gaveUp === 1 ? ' was' : ' were') + ' given up (refused before). So many in a row points at the request ' +
                  '(the way the image is sent), not at the photos: check the build, then resume. Each comes back later on ' +
                  'its own and is given up if it is refused again' });
      }
      const verdict = pr.fatal ? 'refused' : pr.imagesRefused ? 'each photo tried was refused for its image'
        : pr.tooMany ? 'too many requests' : 'try again later';
      return Object.assign(out, { probe: verdict }, aside.gaveUp ? { probe_gave_up: aside.gaveUp } : {},
                           aside.putBack ? { probe_put_back: aside.putBack } : {});
    }
    out.probe = 'ok';
    if (pr.aside.length) {
      // the batch goes without them
      await unclaim(ctx, aside.items);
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
    if (op.error === 'hold') return Object.assign(out, { held_until: op.hold_until || null, why: 'too many requests: no new batch before then' });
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
    return { custom_id: c, params: buildParams(S, r.img) };
  });
  out.request_mb = Number((postBytes / 1048576).toFixed(2));
  // round 13: the row's not_posted mark ends right before the POST, and nothing is sent unless that worked: a pending row
  // still marked was never sent, so the collector can put its photos back after a short look instead of 26 hours
  const posting = await rpc(ctx, 'photo_ai_batch_posting', { ledger_id: op.ledger_id });
  if (!posting || !posting.ok) {
    await rpc(ctx, 'photo_ai_batch_abort', { ledger_id: op.ledger_id, note: 'never sent: the row could not be marked as being sent' });
    return Object.assign(out, { error: 'ledger: not marked as being sent; nothing sent' });
  }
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
  // round 11: a 429 holds new batches for a while (the first) or pauses (a spend limit; the second in a row): tooMany
  if (post.status === 429) return Object.assign(out, { refused: post.status }, await tooMany(ctx, S, post, 'the batch POST'));
  // round 13: a 400 that says the account's spend limit is reached pauses saying so, not "refused the batch"
  const spend = spendLimitReached(post);
  await setState(ctx, { expect_mode: S.mode, mode: 'paused', resume_mode: S.mode,
    reason: spend ? spendReason(post, 'the batch POST')
                  : 'Anthropic refused the batch (HTTP ' + post.status + ', ' + (post.errType || 'error') + ')' });
  return Object.assign(out, { refused: post.status }, spend ? { spend_limit: true } : {});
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
  const claim = await rpc(ctx, 'photo_ai_claim', { n: S.pilot_n, pilot: true, peek: true, studio_min_side: CFG.studioMinSide });
  const until = Math.min(ctx.now() + CFG.fetchWindowMs, deadline - 3000);
  const report = await dryRun(ctx, S, dropDeadCdn(S, claim.items || [], ctx.now()), until);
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
const NOT_ANSWER = new Set(['server error', 'request error', 'image unreadable', 'expired', 'canceled', 'no result', 'unknown']);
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
// runPassMin of those stored -> {answered, stored, top}; otherwise null. A model that keeps refusing or answering
// outside the lists (or a broken build) would otherwise spend money and give every photo up, one batch after another.
// Retries are left out: they are the photos whose first answer was not stored, so a batch of them alone fails far
// more often on a healthy run; they have their own limit of two tries. A marked photo (r: true, put back by a wave)
// sent again is a retry too (round 16), as in pilotGate. A batch with no first answer is skipped. (A
// batch collected before these counts existed gives first_* = all of its answers.)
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

// The run's quality watch: the pilot's unsureMax, held batch by batch. The latest qualityRunBatches run batches (the
// same recent_runs: since the job last changed state, newest first) that each stored at least qualityMinN answers
// (a smaller batch says too little and is passed over): if in every one of them more than unsureMax of the stored
// answers could not tell what the photo is at all (view AND subject 'other'), the model has stopped seeing the photos
// (dark or tiny images from one source, a broken image step) and the job pauses. Returns
// {batches: [{ledger_id, unsure_both, passed}]} or null. A batch collected before these counts existed is passed over.
export function qualityCheck(S) {
  const runs = (Array.isArray(S.recent_runs) ? S.recent_runs : [])
    .filter(b => b && b.passed != null && Number(b.passed) >= CFG.qualityMinN);
  if (runs.length < CFG.qualityRunBatches) return null;
  const last = runs.slice(0, CFG.qualityRunBatches);
  if (!last.every(b => Number(b.unsure_both || 0) / Number(b.passed) > CFG.unsureMax)) return null;
  return { batches: last.map(b => ({ ledger_id: b.ledger_id, unsure_both: Number(b.unsure_both || 0), passed: Number(b.passed) })) };
}

// The pilot's verdict, from its ledger row (photo_ai_state.pilot: counts and usage as collected):
//   enough to judge: answers stored - at least pilotMinStored (30) or pilotMinShare (80%) of the pilot's photos,
//     whichever is smaller, and never under pilotMinFloor (10). The pilot's photos are pilot_n, or every photo the
//     job had (this batch + all still waiting) if that is fewer: a pilot whose images mostly failed to load, or whose
//     requests mostly came back unanswered, has too few answers to show anything and is never passed;
//   parse rate: answers stored / answers Anthropic completed - at least parseMin (the schema makes a well-formed
//     answer the rule, so a low rate means refusals or a broken build). A marked photo (put back by an earlier
//     refusal wave) refused again is its own outcome and left out (round 12; reported as refused_again);
//   unsure share: stored answers whose view or subject is 'other' - at most unsureMax (the shares of every 'could not
//     tell' answer are in the report too: stage other, where not_clear, weather not_clear);
//   not answered: requests Anthropic did not answer - errored, expired, canceled, or with no result line at all - out of
//     the requests sent, at most errorMax. An image Anthropic could not process ('image unreadable') is that photo's
//     own outcome: it is left out of both counts and never fails the pilot (reported on its own);
//   cost: the measured cost per answered photo, projected over every photo still waiting, within the cap.
// The report also says whether the prompt cache applied at all (prompt_cache: reads and writes in tokens, hit rate).
export function pilotMinimum(S, n) {
  const waiting = Number(S.waiting_cc || 0) + Number(S.waiting_pp || 0) + Number(S.backing_off || 0);
  const planned = Math.min(Number(S.pilot_n || 0) || n, n + waiting);
  return { planned, need: Math.max(CFG.pilotMinFloor, Math.min(CFG.pilotMinStored, Math.ceil(CFG.pilotMinShare * planned))) };
}
async function pilotGate(ctx, S, P) {
  const c = P.counts || {};
  const u = P.usage || {};
  const n = Number(c.n || P.n || 0);
  const answered = Number(c.succeeded || 0);
  const stored = Number(c.written || 0) + Number(c.already || 0);
  const passed = Number(c.passed || stored);
  const cost = Number(P.cost_usd || 0);
  const perPhoto = answered ? cost / answered : null;
  // round 12: a photo refused before in a refusal wave (marked) and refused again is that photo's own outcome, like an
  // image Anthropic cannot process: left out of the parse rate (reported on its own), so it cannot fail a new pilot
  const refusedAgain = Math.min(answered, Number(c.refused_again || 0));
  const judgedN = answered - refusedAgain;
  const parseRate = judgedN ? stored / judgedN : 0;
  const unsure = passed ? Number(c.unsure || 0) / passed : 0;
  const unreadable = Number(c.image_unreadable || 0);
  const errored = Math.max(0, Number(c.errored || 0) - unreadable);
  const noResult = Math.max(0, n - answered - Number(c.errored || 0) - Number(c.expired || 0) - Number(c.canceled || 0));
  const notAnswered = errored + Number(c.expired || 0) + Number(c.canceled || 0) + noResult;
  const asked = Math.max(0, n - unreadable);
  const errRate = asked ? notAnswered / asked : 1;
  const min = pilotMinimum(S, n);
  const retryRate = n ? Math.min(1, (n - stored) / n) : 1;
  const waiting = Number(S.waiting_cc || 0) + Number(S.waiting_pp || 0) + Number(S.backing_off || 0);
  const projected = perPhoto == null ? null
    : Number(S.spent_usd || 0) + Number(S.reserved_usd || 0) + waiting * perPhoto * (1 + retryRate);
  const share = k => (passed ? Number((Number(c[k] || 0) / passed).toFixed(3)) : 0);
  const reads = Number(u.cache_read_input_tokens || 0), writes = Number(u.cache_creation_input_tokens || 0);
  const outlook = cacheOutlook();
  const ttl = cacheTtl(S);
  const report = {
    ledger_id: P.ledger_id, photos: n, answered, stored, stored_needed: min.need, pilot_photos: min.planned,
    parse_rate: Number(parseRate.toFixed(3)),
    refused: Number(c.refused || 0), refused_again: refusedAgain, malformed: Number(c.malformed || 0) + Number(c.cut_off || 0),
    image_unreadable: unreadable,
    not_answered: { errored, expired: Number(c.expired || 0), canceled: Number(c.canceled || 0), no_result: noResult },
    unsure_share: Number(unsure.toFixed(3)),
    unsure_by_answer: { subject_other: share('unsure_subject'), view_other: share('unsure_view'),
                        stage_other: share('unsure_stage'), where_not_clear: share('unsure_where'),
                        weather_not_clear: share('unsure_weather'), view_and_subject_other: share('unsure_both') },
    error_rate: Number(errRate.toFixed(3)), cost_usd: Number(cost.toFixed(4)),
    per_photo_usd: perPhoto == null ? null : Number(perPhoto.toFixed(7)),
    prompt_cache: { ttl, applied: ttl === 'off' ? false : reads + writes > 0, read_tokens: reads, write_tokens: writes,
                    hit_rate: reads + writes ? Number((reads / (reads + writes)).toFixed(3)) : null,
                    marked_tokens_estimate: outlook.marked_tokens_estimate, minimum_tokens: outlook.minimum_tokens,
                    note: ttl === 'off' ? 'no cache mark is sent (cache_ttl off)'
                      : reads + writes > 0 ? 'the cache applied: the pilot cost already counts its writes and reads'
                      : 'the cache did not apply: nothing was cached and nothing extra was charged (the marked part is ' +
                        'under the model\'s ' + outlook.minimum_tokens + '-token minimum, or the batch did not reuse it)' },
    waiting, projected_usd: projected == null ? null : Number(projected.toFixed(2)), cap_usd: Number(S.cap_usd),
    rules: c.rules || {}, database_rules: c.database_rules || {}
  };
  const problems = [];
  if (!answered) problems.push('no answers came back');
  if (projected != null && projected > Number(S.cap_usd)) problems.push('projected total ' + money(projected) + ' passes the ' + money(S.cap_usd) + ' cap');
  const top = topRule(addRules({}, c));
  if (answered && parseRate < CFG.parseMin) problems.push('only ' + stored + ' of ' + judgedN + ' answers were stored' + (top ? ' (most often: ' + top + ')' : ''));
  if (passed && unsure > CFG.unsureMax) problems.push(Number(c.unsure || 0) + ' of ' + passed + ' answers could not tell what the photo is (view or subject other)');
  if (errRate > CFG.errorMax) {
    const kinds = [errored ? errored + ' errored' : null, c.expired ? c.expired + ' expired' : null,
                   c.canceled ? c.canceled + ' canceled' : null, noResult ? noResult + ' with no result' : null].filter(Boolean).join(', ');
    problems.push(notAnswered + ' of ' + asked + ' requests errored, expired or were canceled (' + (kinds || 'none') + ')');
  }
  // last: the shares above may look fine on a handful of answers, which prove nothing (not said again when the
  // answers were already refused above)
  if (answered && stored < min.need && !(parseRate < CFG.parseMin)) {
    problems.push('only ' + stored + ' answers were stored, too few to judge (at least ' + min.need + ' for a ' +
                  min.planned + '-photo pilot)');
  }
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
  // a collected pilot not yet judged -> judge it. One already judged (pilot asked for again), or none (S.pilot is null
  // before the first pilot and after undo_descriptions: photo_ai_state lists only pilots sent since the last undo,
  // pilot_after_id) -> a fresh pilot of photos not yet described. A pilot from before an undo is never judged again.
  const judged = S.pilot_report && Number(S.pilot_report.ledger_id) === Number(P && P.ledger_id);
  if (P && P.status === 'collected' && !judged) return { gate: await pilotGate(ctx, S, P) };
  return submit(ctx, S, deadline, { kind: 'pilot', claim: { n: S.pilot_n, pilot: true } });
}

async function runMode(ctx, S, deadline) {
  const pass = runPassCheck(S);
  if (pass) {
    await setState(ctx, { expect_mode: 'run', mode: 'paused', resume_mode: 'run',
      reason: 'run: only ' + pass.stored + ' of ' + pass.answered + ' first answers in the latest batches were stored' +
              (pass.top ? ' (most often: ' + pass.top + ')' : '') + '; check the samples, fix the build if needed, then resume' });
    return { stopped: 'pass rate', answered: pass.answered, stored: pass.stored, rule: pass.top };
  }
  const q = qualityCheck(S);
  if (q) {
    const pct = Math.round(CFG.unsureMax * 100);
    await setState(ctx, { expect_mode: 'run', mode: 'paused', resume_mode: 'run',
      reason: 'run: in each of the last ' + q.batches.length + ' batches more than ' + pct + '% of the stored answers could ' +
              'not tell what the photo is (view and subject both other: ' +
              q.batches.map(b => b.unsure_both + ' of ' + b.passed).join(', ') + '). The answers are stored; check the ' +
              'samples (dark, tiny or broken images?), fix the build if needed, then resume' });
    return { stopped: 'quality', batches: q.batches };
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
    model: S.model, thinking: S.thinking, cache_ttl: cacheTtl(S), cdn_until: S.cdn_until || null, probe_ok: S.probe_ok,
    cap_usd: Number(S.cap_usd), spent_usd: Number(Number(S.spent_usd || 0).toFixed(4)),
    reserved_usd: Number(Number(S.reserved_usd || 0).toFixed(4)), in_flight: S.in_flight,
    too_many_in_row: Number(S.post_429_in_row || 0), hold_until: S.post_hold_until || null,
    per_photo_usd: m.perPhoto == null ? null : Number(m.perPhoto.toFixed(7)),
    projected_usd: proj == null ? null : Number(proj.toFixed(2)),
    waiting: { companycam: S.waiting_cc, perch: S.waiting_pp }, backing_off: S.backing_off,
    described: { companycam: S.described_cc, perch: S.described_pp }, gave_up: S.gave_up,
    // round 13: described and gave_up are counted at most hourly by the passes (the admin status asks for them fresh)
    counted_at: S.counted_at || null,
    downloads_failing: { in_row: Number(S.dl_fails_in_row || 0), batches: Number(S.dl_run_batches || 0),
                         passes: Number(S.dl_run_passes || 0), minutes: Number(S.dl_run_minutes || 0),
                         set_aside_in_row: Number(S.dl_abandoned_in_row || 0) },
    // round 20: photos of set-aside batches (round 21: or lost rows) past their watch, held until a person resumes
    // (the job pauses on them)
    held: { batches: Number((S.held && S.held.batches) || 0), photos: Number((S.held && S.held.photos) || 0) },
    watching: S.watching, to_delete: S.to_delete,
    pilot: S.pilot || null, pilot_report: S.pilot_report || null, dry_run_report: S.dry_run_report || null,
    updated_at: S.updated_at
  };
}
