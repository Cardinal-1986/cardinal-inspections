/*
 * gate_perch31 - the crew link camera (deck page 4: "One link. Every photo stamped."), api/crew-wo.js.
 *   A  the route, against an in-memory Supabase (made-up rows, 100 Sample Ln):
 *      a camera photo saves its proof stamp into perch 2's columns (taken_at, lat, lng, place_accuracy_m, heading_deg),
 *      the typed name rides on taken_by, received_at is never taken from the phone; a phone-picked photo is source
 *      'library' with NO stamp whatever the phone sent; bad stamp values are dropped; a retry with the same qid is not
 *      saved twice; extra photos after the list; the 1522-1530 rules unchanged (job day 409, Complete 409 while
 *      a checkpoint is missing, completed 409, 8 days after Complete 404, superseded 404)
 *   B  the phone page in Chromium (real IndexedDB, real canvas, geolocation granted, a compass event):
 *      the header (address, job type, first name), Your name, "Shot list - 0 of 3" and NEXT SHOT; Take photos saves a
 *      stamped photo and NEXT SHOT moves on; Choose from my phone is marked not stamped; with no signal the photo waits
 *      (count shown, nothing saved) and sends when the signal is back; a photo queued offline in a page that is then
 *      closed sends from the next page that opens the link; Complete unlocks only when every shot is in
 *   node gate_perch31.mjs [--api path/to/crew-wo.js]      negative control: --api <origin/main's crew-wo.js> -> RED
 */
import { createRequire } from 'module';
import { dirname, join, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../../..');
const { chromium } = require(process.env.PW_CORE || 'C:/Users/kpkor/AppData/Local/CardinalTools/pw/node_modules/playwright-core');
const EXE = process.env.PW_CHROMIUM || 'C:/Users/kpkor/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const args = process.argv.slice(2);
const API = args.includes('--api') ? resolve(args[args.indexOf('--api') + 1]) : join(ROOT, 'api', 'crew-wo.js');
let pass = 0, fail = 0;
const ok = (c, l, x) => { if (c) { pass++; console.log('  PASS ' + l); } else { fail++; console.log('  FAIL ' + l + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 300) : '')); } };
console.log('route: ' + API);

const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
const STEPS = [{ en: 'Old roof, back slope, before tear-off', es: 'Techo viejo, antes' }, { en: 'Decking after tear-off', es: 'Tablas' }, { en: 'Finished, all slopes', es: 'Terminado' }];
const DOC = '<!DOCTYPE html><html><head><title>WO</title></head><body><h1>Work Order WO-9001</h1>' +
  '<ol data-wo-photos="' + esc(JSON.stringify(STEPS)) + '"><li>x</li></ol></body></html>';
const TOK = '11111111-2222-4333-8444-555555555555';
const dayISO = n => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() + n * 864e5));
let DB;
const reset = (wo = {}) => { DB = {
  crew_work_orders: [Object.assign({ id: 'w1', wo_number: 'WO-9001', status: 'sent', report_id: 'r1', checkpoint_photos: [], project_id: 'p1', crew_id: 'c1', crew_token: TOK, scheduled_on: null, completed_at: null, completed_on: null }, wo)],
  inspection_reports: [{ id: 'r1', html: DOC, title: 'Work Order \u2014 Roofing \u2014 Pat Sample' }],
  projects: [{ id: 'p1', name: 'Pat Sample', address: '100 Sample Ln, Testville OH' }],
  crews: [{ id: 'c1', name: 'Test crew' }],
  project_photos: [] }; DB.uploads = []; DB.bodies = []; };
reset();
const W = () => DB.crew_work_orders[0];
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url), m = (o.method || 'GET').toUpperCase();
  const J = (b, s = 200) => ({ ok: s < 300, status: s, json: async () => b });
  if (u.pathname.startsWith('/storage/v1/object/photos/')) {
    const p = decodeURIComponent(u.pathname.slice(26)); if (DB.uploads.includes(p)) return J({ error: 'Duplicate' }, 409); DB.uploads.push(p); return J({ Key: p }); }
  const tbl = u.pathname.split('/').pop(), rows = DB[tbl] || [];
  const f = [...u.searchParams].filter(([k]) => !['select', 'limit'].includes(k)).map(([k, v]) => [k, v.replace(/^eq\./, '')]);
  const hit = rows.filter(r => f.every(([k, v]) => String(r[k]) === v));
  if (m === 'GET') return J(hit.map(r => ({ ...r })));
  if (m === 'PATCH') { const b = JSON.parse(o.body); hit.forEach(r => Object.assign(r, b)); return J(null, 204); }
  if (m === 'DELETE') { DB[tbl] = rows.filter(r => !hit.includes(r)); return J(null, 204); }
  if (m === 'POST' && tbl === 'project_photos') {   /* the perch_stamp_received trigger: received_at is the database's */
    DB.bodies.push(JSON.parse(o.body));
    const row = Object.assign({ id: 'ph' + (rows.length + 1) }, JSON.parse(o.body), { received_at: new Date().toISOString() }); rows.push(row);
    return J(/representation/.test((o.headers || {}).Prefer || '') ? [{ received_at: row.received_at }] : null, 201); }
  return J({}, 400);
};
const mod = await import(pathToFileURL(API).href + '?' + Date.now());
const handler = mod.default;
async function call(method, body, t = TOK) {
  let st = 0, out = null; const res = { status(s) { st = s; return this; }, send(b) { out = b; return this; }, json(b) { out = b; return this; }, setHeader() {} };
  await handler({ method, query: { t }, body }, res); return { st, out };
}
const JPEG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]).toString('base64');
const Q1 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1';

/* ---------- A: the route ---------- */
try {
  const t0 = new Date(Date.now() - 5 * 6e4).toISOString();
  let r = await call('POST', { action: 'photo', i: 0, data: JPEG, source: 'camera', who: 'Alex', qid: Q1, stamp: { taken_at: t0, lat: 39.7589, lng: -84.1916, acc: 8, heading: 47 } });
  const p0 = DB.project_photos[0] || {};
  ok(r.st === 200 && p0.source === 'camera' && p0.taken_at === t0 && p0.lat === 39.7589 && p0.lng === -84.1916 && p0.place_accuracy_m === 8 && p0.heading_deg === 47,
    'A  a camera photo saves its stamp: time taken (the phone\'s, a queued photo keeps it), GPS, accuracy, heading', [r, p0]);
  ok(/^Alex \(Test crew\)$/.test(p0.taken_by || '') && p0.shot_key === 'roofing.old-roof-all-slopes', 'A  the typed name rides on taken_by with the crew; the 1524 shot key stays', p0.taken_by);
  ok(r.out && typeof r.out.received_at === 'string' && DB.bodies.length === 1 && !('received_at' in DB.bodies[0]), 'A  received_at comes back from the database (the trigger), the phone never sends it', r.out);
  r = await call('POST', { action: 'photo', i: 0, data: JPEG, source: 'camera', who: 'Alex', qid: Q1, stamp: { taken_at: t0, lat: 39.7589, lng: -84.1916 } });
  ok(r.st === 200 && DB.project_photos.length === 1 && W().checkpoint_photos.length === 1 && r.out.again === true, 'A  the same photo sent again (a lost reply) is not saved twice', [r, DB.project_photos.length]);
  r = await call('POST', { action: 'photo', i: 1, data: JPEG, source: 'library', who: 'Alex', stamp: { taken_at: t0, lat: 1, lng: 2, acc: 3, heading: 90 } });
  const p1 = DB.project_photos.find(x => /Decking/.test(x.caption || '')) || {};
  ok(r.st === 200 && p1.source === 'library' && p1.taken_at === null && p1.lat === null && p1.lng === null && p1.heading_deg === null,
    'A  a phone-picked photo is source library with no stamp, whatever the phone sent', p1);
  ok((W().checkpoint_photos.find(x => x.i === 1) || {}).source === 'library', 'A  the checkpoint record says it came from the phone');
  r = await call('POST', { action: 'photo', i: 2, data: JPEG, stamp: { taken_at: '2001-01-01T00:00:00Z', lat: 95, lng: -84, heading: 400 } });
  const p2 = DB.project_photos.find(x => /Finished/.test(x.caption || '')) || {};
  ok(r.st === 200 && p2.lat === null && p2.lng === null && p2.heading_deg === null && Math.abs(Date.parse(p2.taken_at) - Date.now()) < 6e4 && p2.source === 'camera',
    'A  impossible values are dropped (latitude 95, heading 400, a 2001 time -> the time it arrived)', p2);
  r = await call('POST', { action: 'photo', extra: true, data: JPEG, stamp: { taken_at: t0, lat: 39.7, lng: -84.2 } });
  ok(r.st === 200 && DB.project_photos.some(x => x.caption === 'Crew photo' && x.lat === 39.7) && W().checkpoint_photos.length === 3, 'A  an extra photo goes on the job, outside the checklist', r);
  ok((await call('POST', { action: 'photo', i: 9, data: JPEG })).st === 400, 'A  an unknown checkpoint is still refused');
  r = await call('GET');
  ok(r.st === 200 && /id="crWoCam"/.test(r.out) && r.out.indexOf('crWoCam') < r.out.indexOf('Work Order WO-9001') && /100 Sample Ln/.test(r.out) && /Roofing/.test(r.out) && /Client: Pat</.test(r.out),
    'A  the page opens with the camera on top: address, job type, client first name', (r.out || '').slice(0, 200));
  ok(!/Sample<\/div>/.test(r.out.split('crWoCrew')[0]), 'A  only the first name of the client is on the page');
  /* the 1522-1530 rules */
  reset({ scheduled_on: dayISO(2) });
  r = await call('POST', { action: 'photo', i: 0, data: JPEG, stamp: {} });
  ok(r.st === 409 && /job day/.test(r.out.error) && DB.project_photos.length === 0, 'A  before the job day a photo is refused (409), nothing saved');
  r = await call('POST', { action: 'photo', extra: true, data: JPEG });
  ok(r.st === 409, 'A  ... an extra photo too');
  reset();
  r = await call('POST', { action: 'complete', counts: 'x' });
  ok(r.st === 409 && JSON.stringify(r.out.missing) === '[0,1,2]', 'A  Complete with checkpoints missing is refused (409)');
  reset({ status: 'completed', completed_at: new Date(Date.now() - 864e5).toISOString() });
  ok((await call('POST', { action: 'photo', i: 0, data: JPEG })).st === 409, 'A  a completed work order takes no more photos (409)');
  reset({ status: 'completed', completed_at: new Date(Date.now() - 8 * 864e5).toISOString() });
  ok((await call('GET')).st === 404, 'A  8 days after Complete the link has ended (404)');
  reset({ status: 'superseded' });
  ok((await call('GET')).st === 404, 'A  a superseded work order does not open (404)');
} catch (e) { fail++; console.log('  FAIL A threw: ' + String(e.stack || e).split('\n').slice(0, 2).join(' | ')); }

/* ---------- B: the phone page ---------- */
reset();
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: { latitude: 39.75891, longitude: -84.19162, accuracy: 9 } });
  let OFF = false;
  await ctx.route('**/*', async route => {
    const rq = route.request(), u = new URL(rq.url());
    if (u.pathname !== '/api/crew-wo') return route.abort();
    if (OFF) return route.abort('internetdisconnected');
    const r = await call(rq.method(), rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : undefined, u.searchParams.get('t'));
    return route.fulfill({ status: r.st, contentType: typeof r.out === 'string' ? 'text/html; charset=utf-8' : 'application/json', body: typeof r.out === 'string' ? r.out : JSON.stringify(r.out) });
  });
  const URL0 = 'https://app.cardinalroster.com/api/crew-wo?t=' + TOK;
  const errs = [];
  const open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e.message || e))); await p.goto(URL0); return p; };
  const txt = (p, id) => p.evaluate(i => (document.getElementById(i) || {}).textContent || '', id);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
  const pic = { name: 'p.png', mimeType: 'image/png', buffer: png };
  let page = await open();
  ok(/100 Sample Ln/.test(await txt(page, 'crWoAddr')) && /Roofing/.test(await txt(page, 'crWoJob')) && /Client: Pat$/.test(await txt(page, 'crWoJob')), 'B  header: address, job type, client first name');
  ok(/Shot list · 0 of 3/.test(await txt(page, 'crWoShots')) && /NEXT SHOT: Old roof, back slope, before tear-off/.test(await txt(page, 'crWoNext')), 'B  "Shot list · 0 of 3" and NEXT SHOT: the first checkpoint');
  const sz = await page.evaluate(() => ['crWoTakeBtn', 'crWoPickBtn', 'crWoName'].map(i => document.getElementById(i).getBoundingClientRect().height));
  ok(sz.every(h => h >= 56), 'B  thumb-size targets: Take photos, Choose from my phone and Your name are 56px+ tall', sz);
  await page.fill('#crWoName', 'Alex Test');
  await page.evaluate(() => { const e = new Event('deviceorientation'); e.webkitCompassHeading = 44; window.dispatchEvent(e); });
  await page.waitForFunction(() => /GPS on/.test(document.getElementById('crWoGps').textContent), null, { timeout: 8000 });
  await page.setInputFiles('#crWoTake', pic);
  await page.waitForFunction(() => /Shot list · 1 of 3/.test(document.getElementById('crWoShots').textContent), null, { timeout: 10000 });
  const c0 = DB.project_photos[0] || {};
  ok(c0.source === 'camera' && Math.abs(c0.lat - 39.75891) < 1e-6 && Math.abs(c0.lng + 84.19162) < 1e-6 && c0.place_accuracy_m === 9 && c0.heading_deg === 44 && /^Alex Test \(Test crew\)$/.test(c0.taken_by) && Date.parse(c0.taken_at) > Date.now() - 6e4,
    'B  Take photos: the row carries time, GPS, accuracy, heading and the typed name', c0);
  ok(/NEXT SHOT: Decking after tear-off/.test(await txt(page, 'crWoNext')), 'B  NEXT SHOT moves on to the second checkpoint');
  const s0 = await txt(page, 'crWoStamp');
  ok(/39\.75891 N, 84\.19162 W/.test(s0) && /facing about NE/.test(s0) && /received/.test(s0), 'B  the stamp shows on the phone: place, "facing about NE", received', s0);
  await page.setInputFiles('#crWoPick', pic);
  await page.waitForFunction(() => /Shot list · 2 of 3/.test(document.getElementById('crWoShots').textContent), null, { timeout: 10000 });
  const c1 = DB.project_photos[1] || {};
  ok(c1.source === 'library' && c1.taken_at === null && c1.lat === null && c1.heading_deg === null, 'B  Choose from my phone: saved as library, no stamp', c1);
  ok(/added from phone, not stamped/.test(await txt(page, 'crWoStamp')) && /not stamped/.test(await txt(page, 'crWoWarn')) && /from phone, not stamped/.test(await txt(page, 'crWoSteps')), 'B  ... and the page says "added from phone, not stamped"');
  ok(await page.evaluate(() => document.getElementById('crWoDone').disabled), 'B  Complete stays locked with a shot missing');
  /* no signal */
  OFF = true; await ctx.setOffline(true);
  await page.setInputFiles('#crWoTake', pic);
  await page.waitForFunction(() => /1 photo waiting to send/.test(document.getElementById('crWoQ').textContent), null, { timeout: 10000 });
  ok(DB.project_photos.length === 2 && /no signal/.test(await txt(page, 'crWoQ')) && /Waiting to send/.test(await txt(page, 'crWoSteps')), 'B  no signal: the photo waits on the phone, "1 photo waiting to send", nothing saved yet');
  ok(await page.evaluate(() => !document.getElementById('crWoRetry').hidden && document.getElementById('crWoDone').disabled), 'B  ... Retry is shown; Complete waits for it');
  OFF = false; await ctx.setOffline(false);
  await page.waitForFunction(() => /Shot list · 3 of 3/.test(document.getElementById('crWoShots').textContent) && !/waiting/.test(document.getElementById('crWoQ').textContent), null, { timeout: 15000 });
  ok(DB.project_photos.length === 3 && DB.project_photos[2].lat != null && W().checkpoint_photos.length === 3, 'B  signal back: it sends by itself, with its stamp', DB.project_photos.length);
  ok(await page.evaluate(() => !document.getElementById('crWoDone').disabled) && /All shots taken/.test(await txt(page, 'crWoNext')), 'B  every shot in: Complete unlocks, "All shots taken"');
  /* queued offline, page closed, sent from the next page */
  OFF = true; await ctx.setOffline(true);
  await page.setInputFiles('#crWoTake', pic);
  await page.waitForFunction(() => /1 photo waiting/.test(document.getElementById('crWoQ').textContent), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  await page.close();
  ok(DB.project_photos.length === 3, 'B  the extra photo taken with no signal has not been sent');
  OFF = false; await ctx.setOffline(false);
  page = await open();
  await page.waitForFunction(() => /Every photo is in/.test(document.getElementById('crWoQ').textContent), null, { timeout: 15000 }).catch(() => {});
  ok(DB.project_photos.length === 4 && DB.project_photos[3].caption === 'Crew photo', 'B  the page was closed: the next time the link opens, the waiting photo sends (kept in IndexedDB)', DB.project_photos.map(x => x.caption));
  await page.fill('#crWoCounts', '18 sq');
  await page.click('#crWoDone'); await page.waitForTimeout(500);
  ok(W().status === 'completed' && /Sent to Cardinal/.test(await txt(page, 'crWoMsg')), 'B  Complete still sends the counts and closes the job');
  ok(errs.length === 0, 'B  no page errors', errs);
} catch (e) { fail++; console.log('  FAIL B threw: ' + String(e.message || e).split('\n')[0]); }
await browser.close();
console.log(`\n${fail ? 'RED' : 'GREEN'} - ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
