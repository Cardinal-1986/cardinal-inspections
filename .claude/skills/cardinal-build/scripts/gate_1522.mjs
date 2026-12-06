/*
 * Build 1522 gate - the crew's phone link (api/crew-wo.js) and Text to crew sending it.
 *   A  the route, called directly against an in-memory Supabase (made-up rows):
 *      bad / unknown / void tokens refused; GET serves the document + the checkpoint panel;
 *      Complete is refused (409) while any checkpoint lacks a photo; photos validated (index, JPEG);
 *      the first photo moves sent -> in_progress; a retake replaces; Complete saves counts; no second Complete
 *   B  the phone page in Chromium: Complete disabled -> a photo per checkpoint -> enabled -> Complete -> thank-you
 *   C  the app: Text to crew writes crew_token + sent_via 'text' (and still marks the row sent)
 *   node gate_1522.mjs [index.html] [--api api/crew-wo.js]
 *   negative controls: index_1521.html -> C RED;  node gate_1522.mjs --selftest -> the route with its
 *   Complete guard removed must go RED
 */
import { createRequire } from 'module';
import { readFileSync, writeFileSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join, dirname, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../../..');
const { chromium } = require(process.env.PW_CORE || 'C:/Users/kpkor/AppData/Local/CardinalTools/pw/node_modules/playwright-core');
const EXE = process.env.PW_CHROMIUM || 'C:/Users/kpkor/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const FILE = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--api') || join(ROOT, 'index.html');
let API = args.includes('--api') ? args[args.indexOf('--api') + 1] : join(ROOT, 'api', 'crew-wo.js');
if (SELFTEST) {   /* poison: drop the server-side Complete guard; A must go red */
  const src = readFileSync(API, 'utf8'); const bad = src.replace('if (left.length) {', 'if (false) {');
  if (bad === src) { console.log('SELFTEST could not poison the route'); process.exit(2); }
  const d = mkdtempSync(join(tmpdir(), 'g1522-')); API = join(d, 'crew-wo.mjs'); writeFileSync(API, bad);
}
let pass = 0, fail = 0;
const ok = (c, l, x) => { if (c) { pass++; console.log('  PASS ' + l); } else { fail++; console.log('  FAIL ' + l + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 300) : '')); } };
console.log('artifact : ' + FILE + '\nroute    : ' + API);

const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
const STEPS = [{ en: 'Before you start', es: 'Antes' }, { en: 'Ice & water at "every" eave', es: 'Cada alero' }, { en: 'Clean-up', es: 'Limpieza' }];
const DOC = '<!DOCTYPE html><html><head><title>WO</title></head><body><h1>Work Order WO-9001</h1><p>Test job</p>' +
  '<ol class="wo-photos" data-wo-photos="' + esc(JSON.stringify(STEPS)) + '"><li>x</li></ol></body></html>';
const TOK = '11111111-2222-4333-8444-555555555555', VOID_TOK = '99999999-2222-4333-8444-555555555555';
const DB = {
  crew_work_orders: [
    { id: 'w1', wo_number: 'WO-9001', status: 'sent', report_id: 'r1', checkpoint_photos: [], crew_token: TOK },
    { id: 'w2', wo_number: 'WO-9002', status: 'void', report_id: 'r1', checkpoint_photos: [], crew_token: VOID_TOK }],
  inspection_reports: [{ id: 'r1', html: DOC }],
};
const uploads = [];
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url), m = (o.method || 'GET').toUpperCase();
  const J = (b, s = 200) => ({ ok: s < 300, status: s, json: async () => b });
  if (u.pathname.startsWith('/storage/v1/object/photos/')) { uploads.push({ path: u.pathname.slice(26), n: o.body.length }); return J({ Key: 'x' }); }
  const tbl = u.pathname.split('/').pop(), rows = DB[tbl] || [];
  const f = [...u.searchParams].filter(([k]) => !['select', 'limit'].includes(k)).map(([k, v]) => [k, v.replace(/^eq\./, '')]);
  const hit = rows.filter(r => f.every(([k, v]) => String(r[k]) === v));
  if (m === 'GET') return J(hit.map(r => ({ ...r })));
  if (m === 'PATCH') { const b = JSON.parse(o.body); hit.forEach(r => Object.assign(r, b)); return J(null, 204); }
  return J({}, 400);
};
const { default: handler } = await import(pathToFileURL(API).href + '?' + Date.now());
async function call(method, t, body) {
  let st = 0, out = null; const hd = {};
  const res = { status(s) { st = s; return this; }, send(b) { out = b; return this; }, json(b) { out = b; return this; }, setHeader(k, v) { hd[k] = v; } };
  await handler({ method, query: { t }, body }, res);
  return { st, out, hd };
}
const JPEG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]).toString('base64');
const w1 = () => DB.crew_work_orders[0];

/* ---------- A: the route ---------- */
try {
  ok((await call('GET', 'nope')).st === 400, 'A  a malformed token is refused (400)');
  ok((await call('GET', '00000000-2222-4333-8444-555555555555')).st === 404, 'A  an unknown token is 404');
  ok((await call('GET', VOID_TOK)).st === 404, 'A  a void work order\'s link is closed (404)');
  const g = await call('GET', TOK);
  ok(g.st === 200 && /Work Order WO-9001/.test(g.out) && /id="crWoCrew"/.test(g.out) && g.hd['Cache-Control'] === 'no-store', 'A  GET serves the document with the checkpoint panel, no-store', g.st);
  const state = JSON.parse(((g.out.match(/var S=(\{[\s\S]*?\});var L=/) || [])[1] || '{}').replace(/\\u003c/g, '<'));
  ok(state.steps && state.steps.length === 3 && state.steps[1].en === 'Ice & water at "every" eave', 'A  the three checkpoints are read out of the document (entities decoded)', state.steps);
  ok(/Found damage\? Photo it and call before you fix it/.test(g.out), 'A  the page says: found damage, photo it and call first');
  let c = await call('POST', TOK, { action: 'complete', counts: '20 sq' });
  ok(c.st === 409 && JSON.stringify(c.out.missing) === '[0,1,2]' && w1().status === 'sent', 'A  Complete with no photos is refused, naming all three', c);
  ok((await call('POST', TOK, { action: 'photo', i: 7, data: JPEG })).st === 400, 'A  a photo for a checkpoint that does not exist is refused');
  ok((await call('POST', TOK, { action: 'photo', i: 0, data: 'data:image/png;base64,AAAA' })).st === 400, 'A  a non-JPEG is refused');
  let p = await call('POST', TOK, { action: 'photo', i: 0, data: JPEG });
  ok(p.st === 200 && p.out.left === 2 && w1().status === 'in_progress' && /^crew-wo\/w1\/0-\d+\.jpg$/.test(w1().checkpoint_photos[0].path), 'A  the first photo saves, moves the job to in_progress', [p, w1()]);
  await call('POST', TOK, { action: 'photo', i: 0, data: JPEG });
  ok(w1().checkpoint_photos.length === 1 && uploads.length === 2, 'A  a retake replaces the record (one entry, both files kept)', w1().checkpoint_photos);
  await call('POST', TOK, { action: 'photo', i: 1, data: JPEG });
  c = await call('POST', TOK, { action: 'complete', counts: '20 sq' });
  ok(c.st === 409 && JSON.stringify(c.out.missing) === '[2]', 'A  Complete with one checkpoint still missing is refused, naming it', c);
  await call('POST', TOK, { action: 'photo', i: 2, data: JPEG });
  c = await call('POST', TOK, { action: 'complete', counts: '20 sq, 4 sheets OSB' });
  ok(c.st === 200 && w1().status === 'completed' && w1().actual_counts === '20 sq, 4 sheets OSB' && w1().completed_at && /^\d{4}-\d\d-\d\d$/.test(w1().completed_on), 'A  Complete with every photo in saves the counts and closes the job', w1());
  ok((await call('POST', TOK, { action: 'photo', i: 0, data: JPEG })).st === 409, 'A  a completed work order takes no more changes');
} catch (e) { fail++; console.log('  FAIL A threw: ' + String(e.message || e).split('\n')[0]); }

/* ---------- B: the phone page in Chromium ---------- */
{
  Object.assign(w1(), { status: 'sent', checkpoint_photos: [], actual_counts: null, completed_at: null, completed_on: null });
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    const errs = []; page.on('pageerror', e => errs.push(String(e.message || e)));
    await page.route('**/*', async route => {
      const rq = route.request(), u = new URL(rq.url());
      if (u.pathname !== '/api/crew-wo') return route.abort();
      const r = await call(rq.method(), u.searchParams.get('t'), rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : undefined);
      return route.fulfill({ status: r.st, contentType: typeof r.out === 'string' ? 'text/html' : 'application/json', body: typeof r.out === 'string' ? r.out : JSON.stringify(r.out) });
    });
    await page.goto('https://app.cardinalroster.com/api/crew-wo?t=' + TOK);
    const b0 = await page.evaluate(() => ({ dis: document.getElementById('crWoDone').disabled, why: document.getElementById('crWoWhy').textContent, n: document.querySelectorAll('#crWoSteps [data-step]').length }));
    ok(b0.dis && b0.n === 3 && /3 photos still to take/.test(b0.why), 'B  phone: three Take photo buttons, Complete locked and says why', b0);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
    for (let i = 0; i < 3; i++) {
      await page.setInputFiles(`#crWoSteps [data-step="${i}"] input`, { name: 'p.png', mimeType: 'image/png', buffer: png });
      await page.waitForFunction(n => document.querySelectorAll('#crWoSteps [data-step]')[n] && /Photo saved/.test(document.querySelectorAll('#crWoSteps [data-step]')[n].textContent), i, { timeout: 8000 });
    }
    const b1 = await page.evaluate(() => document.getElementById('crWoDone').disabled);
    ok(b1 === false && w1().checkpoint_photos.length === 3, 'B  a photo at each checkpoint unlocks Complete', w1().checkpoint_photos.length);
    await page.fill('#crWoCounts', '18 sq');
    await page.click('#crWoDone'); await page.waitForTimeout(600);
    const msg = await page.evaluate(() => document.getElementById('crWoMsg').textContent);
    ok(/Sent to Cardinal/.test(msg) && w1().status === 'completed' && w1().actual_counts === '18 sq', 'B  Complete sends, the row is completed with the counts', [msg, w1().status]);
    ok(errs.length === 0, 'B  no page errors', errs);
  } catch (e) { fail++; console.log('  FAIL B threw: ' + String(e.message || e).split('\n')[0]); }
  await browser.close();
}

/* ---------- C: the app writes the crew token ---------- */
if (!SELFTEST) {
  const APP = readFileSync(FILE, 'utf8'), MOCK = readFileSync(join(HERE, 'e2e_mock_supa.js'), 'utf8');
  const SEED = { team_profiles: [{ email: 'theo@cardinalrenovations.net', name: 'Theo', role: 'admin' }],
    projects: [{ id: 'p1', name: 'Test Homeowner', address: '100 Test Lane', stage: 'Approved', checklist: '{}' }],
    inspection_reports: [{ id: 'r9', project_id: 'p1', title: 'WORK ORDER', html: DOC }],
    crew_work_orders: [{ id: 'w9', report_id: 'r9', status: 'draft' }] };
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  try {
    const page = await (await browser.newContext()).newPage();
    await page.route('**/*', async route => {
      const url = route.request().url(), rt = route.request().resourceType();
      if (url === 'https://app.cardinalroster.com/') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: APP });
      if (url.includes('@supabase/supabase-js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
      if (url.startsWith('https://app.cardinalroster.com/api/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      if (rt === 'document' && !url.startsWith('https://app.cardinalroster.com/')) return route.abort();
      if (url.startsWith('https://app.cardinalroster.com/')) return route.fulfill({ status: 200, body: '' });
      return route.abort();
    });
    await page.addInitScript(seed => { window.__SEED__ = seed; }, SEED);
    await page.addInitScript(MOCK);
    await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.woTextCrew === 'function' && (window.cacheProjects || []).length, { timeout: 25000 });
    /* the crew has no phone here, so no sms: navigation; the writes are what is checked */
    await page.evaluate(() => window.woTextCrew('r9', { contact_phone: '' }, 'WO-9009'));
    const w = await page.evaluate(() => (window.__WRITES__ || []).filter(x => x.table === 'crew_work_orders').map(x => x.payload));
    ok(w.some(p => p.status === 'sent'), 'C  Text to crew still marks the row sent', w);
    ok(w.some(p => /^[0-9a-f-]{36}$/.test(p.crew_token || '') && p.sent_via === 'text'), 'C  Text to crew writes the crew token (sent_via text)', w);
  } catch (e) { fail++; console.log('  FAIL C threw: ' + String(e.message || e).split('\n')[0]); }
  await browser.close();
}
console.log(`\n${fail ? 'RED' : 'GREEN'} - ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
