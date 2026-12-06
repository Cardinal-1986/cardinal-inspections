// fakes.mjs - a fake Anthropic (Message Batches + Messages), a fake CompanyCam CDN and fake Supabase storage,
// plus PostgREST RPC routed into PGlite. Nothing here touches the network: the job's Anthropic calls are made by
// the real SDK (@anthropic-ai/sdk) at the official origin (in production the job ignores ANTHROPIC_BASE_URL), and
// given the job's fetch, which is the makeFetch() below: it answers https://api.anthropic.com itself, in process.
// ENV sets ANTHROPIC_BASE_URL to a decoy host, and reaching it is reported as a leak.
import fs from 'node:fs';
import path from 'node:path';
import { FIXTURES, WT } from './paths.mjs';
import { SUPABASE_URL } from './db.mjs';

const E = await import(WT + '/api/_describe.js');
const C = await import(WT + '/api/_describe_choices.js');

export const FAKE_BASE = 'https://api.anthropic.com';   // answered by the fake below, never the network
export const DECOY_HOST = 'gateway.decoy.test';          // ENV's ANTHROPIC_BASE_URL: production must not follow it
export const FILES_HOST = 'files.fake.test';           // where a redirected results download lands
export const KEYS = { service: 'svc-test-key-DO-NOT-LEAK', anthropic: 'sk-ant-test-key-DO-NOT-LEAK' };
export const ENV = { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: KEYS.service, ANTHROPIC_API_KEY: KEYS.anthropic,
                     ANTHROPIC_BASE_URL: 'https://' + DECOY_HOST, VERCEL_ENV: 'production' };

const json = (obj, status = 200, headers = {}) => new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'content-type': 'application/json' }, headers) });
const apiErr = (status, type, message, code) => json({ type: 'error', error: Object.assign({ type, message: message || type },
  code ? { details: { error_code: code } } : {}) }, status);
// round 11: { refuse: <status>, code, message } - a refusal with error.details.error_code (e.g. the spend-limit 429)
const refuseErr = m => apiErr(m.refuse, m.refuse === 429 ? 'rate_limit_error' : m.refuse >= 500 ? 'api_error' : 'invalid_request_error',
  m.message || 'nope', m.code);

// a good answer: closed choices only (the model writes no text); GOOD_TEXT is the sentence built from it
export const GOOD = { subject: 'roof', view: 'from_ground', stage: 'finished', where: 'front', people: 'none', weather: 'dry',
  parts: ['shingles', 'porch_roof'], materials: ['asphalt_shingle'], colours: ['black'], conditions: ['none_seen'], equipment: [] };
export const GOOD_TEXT = C.buildSentence(C.normalizeChoices(GOOD).choices);
// the same photo, answered with the view and subject 'other' (counted as unsure by the pilot gate)
export const UNSURE_ANSWER = Object.assign({}, GOOD, { view: 'other', subject: 'other' });

export function message(answerObj, over) {
  return Object.assign({ id: 'msg_x', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn',
    content: [{ type: 'text', text: typeof answerObj === 'string' ? answerObj : JSON.stringify(answerObj) }],
    usage: { input_tokens: 2222, output_tokens: 60, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } }, over || {});
}
export const ok = (ans, over) => ({ type: 'succeeded', message: message(ans || GOOD, over) });
export const errored1 = { type: 'errored', error: { type: 'error', error: { type: 'api_error', message: 'Internal server error' } } };
export const errored2 = { type: 'errored', error: { type: 'overloaded_error', message: 'Overloaded' } };
export const expired = { type: 'expired' };
export const canceled = { type: 'canceled' };
// a request Anthropic refused for its image (the photo's own problem) / for something else (the request is wrong)
export const invalidReq = { type: 'errored', error: { type: 'error', error: { type: 'invalid_request_error', message: 'Could not process image' } } };
export const badRequest = { type: 'errored', error: { type: 'error', error: { type: 'invalid_request_error', message: 'max_tokens: too large for this model' } } };

// script: { '<source>-<id>': [result for attempt 1, result for attempt 2] } ; default: ok(GOOD)
// postMode: one entry per batch POST, in order:
//   'ok' | <status> (refused, no batch made) | { status, create: true } (the batch IS made, the reply says <status>)
//   | { refuse: <status>, code, message } (refused, no batch made, with error.details.error_code: round 11)
//   | 'network' (made, then the connection drops) | 'networkNoCreate' | 'hang' (made, no reply until the job gives up)
//   | 'hangNoCreate'
// listMode: one entry per list call: 'ok' | <status>. hidden: batch ids GET / results answer 404 for (another
// workspace's key). resultsMode: 'ok' | 'redirect' (a 302 to FILES_HOST) | 'truncated' (the last line cut short).
export class FakeAnthropic {
  constructor(opts = {}) {
    this.opts = Object.assign({ autoEnd: true, postMode: [], probeMode: [], listMode: [], script: {}, hidden: new Set(),
                                resultsMode: 'ok' }, opts);
    this.batches = new Map();
    this.seq = 0;
    this.calls = [];
    this.leaks = [];
    this.headers = [];
    this.sentPerPhoto = new Map();
    this.requestsSeen = 0;
    this.retryTexts = [];
    this.probes = 0;
    this.deleted = [];
    this.posts = [];
    this.fileFetches = [];
  }
  photoKey(customId) { const m = /^(cc|pp)-(.+)-a(\d+)(?:-l\d+)?$/.exec(customId); return m ? { key: m[1] + '-' + m[2], attempt: Number(m[3]) } : null; }
  inspect(params, customId) {
    this.lastParams = params;
    const s = JSON.stringify(params);
    for (const bad of ['static.companycam.com', 'supabase.co', 'projects/', 'Test Job', 'Test Street', 'Crew Member', 'Quimby',
                       'Wexford', 'Rep Person', 'Testville', KEYS.service]) {
      if (s.includes(bad)) this.leaks.push(customId + ': request text holds ' + bad);
    }
    const img = params.messages[0].content[0];
    const buf = Buffer.from(img.source.data, 'base64');
    const st = E.sniff(buf) === 'image/jpeg' ? E.jpegInfo(buf) : null;
    const leaks = E.metadataLeaks(buf, !!(st && st.orientation !== 1));
    if (leaks.length) this.leaks.push(customId + ': image holds ' + leaks.join(','));
    for (const t of ['FakeCam', 'FakeCity', 'fake comment', 'TRAILING']) if (buf.includes(t)) this.leaks.push(customId + ': image holds ' + t);
    if (params.model !== 'claude-haiku-5-5') this.leaks.push(customId + ': model ' + params.model);
    if (!params.output_config || params.output_config.format.schema.additionalProperties !== false) this.leaks.push(customId + ': schema');
    // the schema is closed choices only: no field may take free text
    const props = (params.output_config && params.output_config.format.schema.properties) || {};
    for (const [k, v] of Object.entries(props)) {
      const en = v.type === 'array' ? v.items && v.items.enum : v.enum;
      if (!Array.isArray(en) || !en.length) this.leaks.push(customId + ': free text field ' + k);
    }
    if (params.thinking && params.thinking.type !== 'disabled') this.leaks.push(customId + ': thinking');
    if ('temperature' in params || 'top_p' in params) this.leaks.push(customId + ': sampling param');
    const extra = params.messages[0].content.slice(2).map(c => c.text);
    if (extra.length) this.retryTexts.push({ customId, text: extra.join(' ') });
  }
  // the script is read by try number (the -aN in custom_id), or with opts.bySend by how many times the photo
  // has been sent (a result that uses no try - server error, expired, canceled - is sent again as the same try)
  result(customId) {
    const pk = this.photoKey(customId);
    const list = pk && this.opts.script[pk.key];
    const n = pk ? (this.opts.bySend ? (this.sentPerPhoto.get(pk.key) || 1) : pk.attempt) : 1;
    const r = list ? list[Math.min(n, list.length) - 1] : null;
    return typeof r === 'function' ? r(customId) : (r || ok());
  }
  makeBatch(body) {
    for (const r of body.requests) {
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(r.custom_id)) this.leaks.push('bad custom_id ' + r.custom_id);
      if (!/-l[0-9]+$/.test(r.custom_id)) this.leaks.push('custom_id without the ledger marker ' + r.custom_id);
      this.inspect(r.params, r.custom_id);
      const pk = this.photoKey(r.custom_id);
      this.sentPerPhoto.set(pk.key, (this.sentPerPhoto.get(pk.key) || 0) + 1);
    }
    this.requestsSeen += body.requests.length;
    const id = 'msgbatch_' + String(++this.seq).padStart(6, '0');
    const b = { id, type: 'message_batch', processing_status: 'in_progress', created_at: new Date(Date.now() + this.seq).toISOString(),
                requests: body.requests.map(r => r.custom_id), results: null };
    this.batches.set(id, b);
    return b;
  }
  async handle(url, init) {
    const u = new URL(url);
    const method = String((init && init.method) || 'GET').toUpperCase();
    const h = new Headers((init && init.headers) || {});
    this.calls.push(method + ' ' + u.pathname + u.search);
    this.headers.push({ call: method + ' ' + u.pathname, version: h.get('anthropic-version'), key: h.get('x-api-key') === KEYS.anthropic,
                        auth: h.has('authorization'), sdk: h.get('x-stainless-lang') || null, retry: h.get('x-stainless-retry-count') });
    if (h.get('x-api-key') !== KEYS.anthropic) return apiErr(401, 'authentication_error', 'bad key');
    if (method === 'POST' && u.pathname === '/v1/messages/batches') {
      const mode = this.opts.postMode.length ? this.opts.postMode.shift() : 'ok';
      const body = JSON.parse(init.body);
      this.posts.push({ mode, bytes: Buffer.byteLength(init.body), n: body.requests.length });
      if (mode === 'networkNoCreate') throw new TypeError('fetch failed');
      if (mode === 'hangNoCreate') return this.hang(init);
      if (typeof mode === 'number') return apiErr(mode, mode === 429 ? 'rate_limit_error' : mode === 529 ? 'overloaded_error' : mode >= 500 ? 'api_error' : 'invalid_request_error', 'nope');
      if (mode && typeof mode === 'object' && mode.refuse) return refuseErr(mode);
      const b = this.makeBatch(body);
      if (mode && typeof mode === 'object') return apiErr(mode.status, mode.status === 529 ? 'overloaded_error' : mode.status === 504 ? 'timeout_error' : 'api_error', 'made, but the reply was an error');
      if (mode === 'network') throw new TypeError('fetch failed');   // the batch exists, the reply never arrives
      if (mode === 'hang') return this.hang(init);
      return json(this.view(b));
    }
    if (method === 'GET' && u.pathname === '/v1/messages/batches') {
      const lm = this.opts.listMode.length ? this.opts.listMode.shift() : 'ok';
      if (typeof lm === 'number') return apiErr(lm, lm >= 500 ? 'api_error' : 'invalid_request_error', 'list failed');
      const all = [...this.batches.values()].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      const limit = Math.min(Number(u.searchParams.get('limit') || 20), 1000);
      const after = u.searchParams.get('after_id');
      const start = after ? all.findIndex(b => b.id === after) + 1 : 0;
      const page = all.slice(start, start + limit);
      for (const b of page) if (this.opts.autoEnd && !this.opts.hidden.has(b.id)) b.processing_status = 'ended';
      const visible = page.filter(b => !this.opts.hidden.has(b.id));
      return json({ data: visible.map(b => this.view(b)), has_more: start + limit < all.length,
                    first_id: page.length ? page[0].id : null, last_id: page.length ? page[page.length - 1].id : null });
    }
    let m = /^\/v1\/messages\/batches\/([^/]+)(\/results)?$/.exec(u.pathname);
    if (m) {
      const b = this.batches.get(m[1]);
      if (!b || this.opts.hidden.has(m[1])) return apiErr(404, 'not_found_error', 'not found');
      if (method === 'DELETE') {
        this.batches.delete(m[1]); this.deleted.push(m[1]);
        return json({ id: m[1], type: 'message_batch_deleted' });
      }
      if (!m[2]) {
        if (this.opts.autoEnd) b.processing_status = 'ended';
        return json(this.view(b));
      }
      if (b.processing_status !== 'ended') return apiErr(400, 'invalid_request_error', 'not ended');
      if (this.opts.resultsMode === 'redirect') {
        return new Response(null, { status: 302, headers: { location: 'https://' + FILES_HOST + '/dl/' + b.id + '.jsonl' } });
      }
      return new Response(this.jsonl(b), { status: 200, headers: { 'content-type': 'application/binary' } });
    }
    if (method === 'POST' && u.pathname === '/v1/messages') {
      this.probes++;
      const mode = this.opts.probeMode.length ? this.opts.probeMode.shift() : 'ok';
      const params = JSON.parse(init.body);
      this.inspect(params, 'probe');
      if (mode === 'image') return apiErr(400, 'invalid_request_error', 'Could not process image');
      if (mode === 'schema') return apiErr(400, 'invalid_request_error', 'output_config.format.schema: too many enum values');
      // round 11: a 400 that names the image block by its path (about the request as built, whatever image it names)
      if (mode === 'path') return apiErr(400, 'invalid_request_error', 'messages.0.content.0.image.source.base64: image exceeds 5 MB maximum');
      if (mode && typeof mode === 'object' && mode.refuse) return refuseErr(mode);
      if (typeof mode === 'number') return apiErr(mode, mode === 429 ? 'rate_limit_error' : mode >= 500 ? 'api_error' : 'invalid_request_error', 'nope');
      return json(message(GOOD, { usage: { input_tokens: 2222, output_tokens: 60 } }));
    }
    return apiErr(404, 'not_found_error', 'no such route');
  }
  jsonl(b) {
    if (!b.results) b.results = b.requests.map(c => ({ custom_id: c, result: this.result(c) })).filter(x => x.result !== 'MISSING');
    // round 11: no result at all (results: []) is an empty body - a stream with no line
    const text = b.results.length ? b.results.map(x => JSON.stringify(x)).join('\n') + '\n' : '';
    return this.opts.resultsMode === 'truncated' ? text.slice(0, text.length - 25) : text;
  }
  // the redirected download: served only without the key
  async handleFile(url, init) {
    const u = new URL(url);
    const h = new Headers((init && init.headers) || {});
    this.fileFetches.push({ path: u.pathname, key: h.has('x-api-key'), auth: h.has('authorization') });
    if (h.has('x-api-key') || h.has('authorization')) this.leaks.push('the key went to the download host');
    const m = /^\/dl\/([^/]+)\.jsonl$/.exec(u.pathname);
    const b = m && this.batches.get(m[1]);
    return b ? new Response(this.jsonl(b), { status: 200 }) : new Response('missing', { status: 404 });
  }
  hang(init) {
    return new Promise((resolve, reject) => {
      const sig = init && init.signal;
      if (!sig) return;   // never answers
      if (sig.aborted) return reject(sig.reason || new DOMException('aborted', 'AbortError'));
      sig.addEventListener('abort', () => reject(sig.reason || new DOMException('aborted', 'AbortError')), { once: true });
    });
  }
  view(b) {
    const n = b.requests.length;
    const ended = b.processing_status === 'ended';
    return { id: b.id, type: 'message_batch', processing_status: b.processing_status, created_at: b.created_at,
      ended_at: ended ? b.created_at : null, expires_at: b.created_at, archived_at: null, cancel_initiated_at: null,
      request_counts: { processing: ended ? 0 : n, succeeded: ended ? n : 0, errored: 0, canceled: 0, expired: 0 },
      results_url: ended ? FAKE_BASE + '/v1/messages/batches/' + b.id + '/results' : null };
  }
}

export function fixture(name) { return fs.readFileSync(path.join(FIXTURES, name)); }

// cdn: Map pathname -> Buffer | status number. storage: Map path -> Buffer | status. rpcFaults: { fn: count }.
// rpcBodies: { fn: [ {status, body} ] } - a reply PostgREST could give, used once each, in order.
export function makeFetch({ db, anthropic, cdn = new Map(), storage = new Map(), rpcFaults = {}, rpcBodies = {}, log = [] }) {
  const counts = { rpc: {}, cdn: 0, storage: 0, realAnthropic: 0, decoy: 0 };
  async function f(url, init = {}) {
    const u = new URL(url);
    log.push(((init && init.method) || 'GET') + ' ' + u.host);
    if (u.origin === FAKE_BASE) return anthropic.handle(url, init);
    if (u.host === FILES_HOST) return anthropic.handleFile(url, init);
    if (u.hostname === DECOY_HOST) {
      counts.decoy++;
      anthropic.leaks.push('ANTHROPIC_BASE_URL was followed: ' + u.hostname);
      return new Response('decoy reached', { status: 599 });
    }
    if (/(^|\.)anthropic\.com$/.test(u.hostname)) {   // any other Anthropic host (or plain http)
      counts.realAnthropic++;
      anthropic.leaks.push('an unexpected Anthropic host was reached: ' + u.origin);
      return new Response('unexpected Anthropic host reached', { status: 599 });
    }
    if (u.origin === SUPABASE_URL && u.pathname.startsWith('/rest/v1/rpc/')) {
      const name = u.pathname.slice('/rest/v1/rpc/'.length);
      counts.rpc[name] = (counts.rpc[name] || 0) + 1;
      if (init.headers.apikey !== KEYS.service) return json({ message: 'bad key' }, 401);
      if (rpcFaults[name] > 0) { rpcFaults[name]--; return json({ message: 'injected fault' }, 500); }
      if (rpcBodies[name] && rpcBodies[name].length) {
        const x = rpcBodies[name].shift();
        return new Response(typeof x.body === 'string' ? x.body : JSON.stringify(x.body), { status: x.status, headers: { 'content-type': 'application/json' } });
      }
      if (!/^photo_ai_[a-z_]+$/.test(name)) return json({ code: 'PGRST202', message: 'Could not find the function' }, 404);
      const p = JSON.parse(init.body).p;
      try {
        const r = await db.transaction(async tx => {
          await tx.exec('set local role service_role');
          return tx.query('select public.' + name + '($1::jsonb) as r', [JSON.stringify(p)]);
        });
        return json(r.rows[0].r);
      } catch (e) {
        if (/does not exist/.test(e.message)) return json({ code: 'PGRST202', message: 'Could not find the function' }, 404);
        // what PostgREST sends: code, message, details (where Postgres puts "Failing row contains (...)"), hint
        return json({ code: e.code, message: e.message, details: e.detail || null, hint: e.hint || null }, 400);
      }
    }
    if (u.origin === SUPABASE_URL && u.pathname.startsWith('/storage/v1/object/authenticated/photos/')) {
      counts.storage++;
      if (init.headers.apikey !== KEYS.service) return new Response('no', { status: 401 });
      const p = decodeURIComponent(u.pathname.slice('/storage/v1/object/authenticated/photos/'.length));
      (f.storagePaths || (f.storagePaths = [])).push(p);
      const v = storage.get(p);
      if (typeof v === 'number') return new Response('err', { status: v });
      return v ? new Response(v, { status: 200, headers: { 'content-length': String(v.length) } }) : new Response('missing', { status: 404 });
    }
    if (u.host === 'static.companycam.com') {
      counts.cdn++;
      if (u.searchParams.get('d') !== '1024x1024') return new Response('wrong size asked', { status: 400 });
      const v = cdn.get(u.pathname);
      if (typeof v === 'number') return new Response('err', { status: v });
      return v ? new Response(v, { status: 200 }) : new Response('missing', { status: 404 });
    }
    return new Response('unexpected host ' + u.host, { status: 599 });
  }
  f.counts = counts;
  return f;
}

// every image source of the seeded rows -> a fixture
export async function wireImages(db, cdn, storage, pick) {
  const cc = await db.query('select id, preview_url from public.companycam_photos');
  for (const r of cc.rows) cdn.set(new URL(r.preview_url).pathname, pick ? pick('cc', r.id) : fixture('gps.jpg'));
  const pp = await db.query('select id::text, storage_path, data from public.project_photos');
  for (const r of pp.rows) {
    if (r.storage_path) storage.set(E.displayPath(r.storage_path), pick ? pick('pp', r.id) : fixture('rot6.jpg'));
    else if (r.data.startsWith('https://')) cdn.set(new URL(r.data).pathname, pick ? pick('pp', r.id) : fixture('prog.jpg'));
  }
}
