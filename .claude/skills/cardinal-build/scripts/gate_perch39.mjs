// gate_perch39.mjs — perch 39: the quick camera stays open; up to 100 photos from the phone at once.
// Headless Chromium with a fake camera, against gate_perch1.mjs's fake database (read out of that file).
// Usage: node gate_perch39.mjs [path-to-perch-index.html] [screenshot-folder]
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
// Must be RED on perch 38. Every name, address and job is made up.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || 'perch/index.html');
const shots = process.argv[3] || '';
let fails = 0, n = 0;
const ok = (c, what, d) => { n++; if (!c) fails++; let s = ''; if (!c && d !== undefined) { try { s = ' — ' + JSON.stringify(d).slice(0, 900); } catch (e) {} } console.log((c ? 'PASS ' : 'FAIL ') + what + s); };
const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 600) + ')'); } };
setTimeout(() => { console.log('FAIL gate timed out'); process.exit(3); }, 240000).unref();

const g1 = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'gate_perch1.mjs'), 'utf8');
const a = g1.indexOf('const FAKE = () => {'), b = g1.indexOf('\nconst browser = await chromium.launch');
if (a < 0 || b < 0) { console.log('FAIL could not find FAKE in gate_perch1.mjs'); process.exit(1); }
const FAKE = '(' + g1.slice(a + 'const FAKE = '.length, b).trim().replace(/;$/, '') + ')();';

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const mk = async (vp, init) => {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
  await ctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
  pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e)));
  await pg.addInitScript(() => { window.PERCH_CRM_URL = 'https://crm.test/'; });
  await pg.addInitScript({ content: FAKE });
  await pg.addInitScript(() => { window.PERCH_NO_QCAM = false; });   /* FAKE turns the quick camera off for the older gates */
  /* every stream handed out is kept, so the gate can see it let go; a build may be told the camera is refused */
  await pg.addInitScript((deny) => {
    window.__streams = [];
    const md = navigator.mediaDevices, real = md && md.getUserMedia && md.getUserMedia.bind(md);
    if (md) md.getUserMedia = async (c) => { if (deny) { const e = new Error('denied'); e.name = 'NotAllowedError'; throw e; } const s = await real(c); window.__streams.push(s); return s; };
  }, !!(init && init.deny));
  await pg.goto(pathToFileURL(file).href);
  await pg.waitForFunction(() => window.S && S.user && S.clients && S.clients.length > 5, null, { timeout: 10000 });
  /* record what reaches the queue, and every click on the phone's own camera input */
  await pg.evaluate(() => {
    window.__adds = []; const orig = window.addPhotos;
    window.addPhotos = function(files, source, pk){ window.__adds.push({ n: files.length, source, pid: pk && pk.pid, type: files[0] && files[0].type, size: files[0] && files[0].size }); return orig.apply(this, arguments); };
    window.__camClicks = 0; const ci = document.getElementById('camIn'); ci.click = function(){ window.__camClicks++; };
  });
  return pg;
};
const OPEN = async (pg, id) => { await pg.evaluate((id) => openClient(id), id); await pg.waitForFunction((id) => S.pid === id && S.view === 'profile' && !document.querySelector('main[data-opening]'), id); };
const PHONE = { width: 390, height: 844 };

await T('the camera stays open for many photos', async () => {
  const pg = await mk(PHONE);
  await OPEN(pg, 'a1');
  await pg.click('#shoot');
  await pg.waitForSelector('#qcam', { timeout: 4000 });
  ok(true, 'the camera button opens the camera inside Perch');
  await pg.waitForFunction(() => { const b = document.querySelector('#qcS'); return b && !b.disabled; }, null, { timeout: 8000 });
  const r0 = await pg.evaluate(() => { const v = document.querySelector('#qcV'); return { w: v.videoWidth, h: v.videoHeight, cam: window.__camClicks, who: document.querySelector('.qcwho b').textContent, msgHidden: document.querySelector('#qcMsg').hidden }; });
  ok(r0.w > 0 && r0.h > 0 && r0.msgHidden, 'the live picture is showing and the shutter is ready', r0);
  ok(r0.cam === 0, "the phone's own camera did not open", r0.cam);
  ok(r0.who === 'Test Client A1' || r0.who.length > 0, 'the top says whose photos these are', r0.who);
  for (let i = 0; i < 6; i++) await pg.tap('#qcS');
  await pg.waitForFunction(() => window.__adds.length >= 6, null, { timeout: 8000 });
  const r1 = await pg.evaluate(() => ({ adds: window.__adds, open: !!document.querySelector('#qcam'), n: document.querySelector('#qcN').textContent, thumb: document.querySelector('#qcT').classList.contains('on'), bg: document.querySelector('#qcT').style.backgroundImage }));
  ok(r1.open, 'the camera is still open after six shots (no confirm between them)', r1.open);
  ok(r1.n === '6' && r1.thumb && /^url\("blob:/.test(r1.bg), 'the counter reads 6 and the tile shows the last photo', [r1.n, r1.thumb, r1.bg.slice(0, 20)]);
  ok(r1.adds.length === 6 && r1.adds.every(x => x.n === 1 && x.source === 'camera' && x.pid === 'a1' && x.type === 'image/jpeg' && x.size > 1000), 'six photos went into the queue as camera photos (stamped) for this client', r1.adds);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await pg.screenshot({ path: path.join(shots, 'perch39_camera.png') }); }
  await pg.click('#qcD');
  const r2 = await pg.evaluate(() => ({ open: !!document.querySelector('#qcam'), ended: window.__streams.every(s => s.getTracks().every(t => t.readyState === 'ended')), toast: (document.getElementById('toast') || {}).textContent, view: S.view, pid: S.pid }));
  ok(!r2.open && r2.ended, 'Done closes it and lets go of the camera', r2);
  ok(r2.toast === '6 photos saved. They send in the background.', 'it says how many were saved', r2.toast);
  ok(r2.view === 'profile' && r2.pid === 'a1', 'it is back on the client', r2);
  ok(pg.errs.length === 0, 'no page errors', pg.errs);
  await pg.context().close();
});

await T('Back closes the camera, not the client', async () => {
  const pg = await mk(PHONE);
  await OPEN(pg, 'a1');
  await pg.click('#shoot'); await pg.waitForSelector('#qcam');
  await pg.waitForTimeout(300);
  await pg.goBack({ waitUntil: 'commit' }).catch(() => {});
  await pg.waitForFunction(() => !document.querySelector('#qcam'), null, { timeout: 4000 });
  await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => ({ view: S.view, pid: S.pid, ended: window.__streams.every(s => s.getTracks().every(t => t.readyState === 'ended')) }));
  ok(r.view === 'profile' && r.pid === 'a1' && r.ended, 'Back closed the camera and stayed on the client', r);
  await pg.click('#shoot'); await pg.waitForSelector('#qcam');
  await pg.keyboard.press('Escape');
  ok(await pg.evaluate(() => !document.querySelector('#qcam') && S.view === 'profile'), 'Esc closes it too');
  ok(pg.errs.length === 0, 'no page errors', pg.errs);
  await pg.context().close();
});

await T('a refused camera falls back to the phone camera', async () => {
  const pg = await mk(PHONE, { deny: true });
  await OPEN(pg, 'a1');
  await pg.click('#shoot'); await pg.waitForSelector('#qcP', { timeout: 4000 });
  const t = await pg.evaluate(() => document.querySelector('#qcMsg').textContent);
  ok(/camera permission is off/.test(t), 'it says the camera permission is off', t);
  await pg.click('#qcP');
  const r = await pg.evaluate(() => ({ cam: window.__camClicks, open: !!document.querySelector('#qcam') }));
  ok(r.cam === 1 && !r.open, "'Use the phone's camera' opens the phone's camera", r);
  await pg.context().close();
});

await T('100 photos from the phone at once', async () => {
  const pg = await mk(PHONE);
  await OPEN(pg, 'a1');
  const jpg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
  const mkf = (k) => Array.from({ length: k }, (_, i) => ({ name: 'p' + i + '.jpg', mimeType: 'image/jpeg', buffer: jpg }));
  await pg.evaluate(() => { window.__adds = []; });
  await pg.evaluate(() => qPick());
  await pg.setInputFiles('#libIn', mkf(100));
  await pg.waitForFunction(() => window.__adds.length >= 1, null, { timeout: 8000 });
  let r = await pg.evaluate(() => window.__adds.slice());
  ok(r.length === 1 && r[0].n === 100 && r[0].source === 'library', 'all 100 go in one pick', r);
  await pg.evaluate(() => { window.__adds = []; qPick(); });
  await pg.setInputFiles('#libIn', mkf(120));
  await pg.waitForFunction(() => window.__adds.length >= 1, null, { timeout: 8000 });
  await pg.waitForTimeout(800);
  r = await pg.evaluate(() => ({ a: window.__adds.slice(), t: (document.getElementById('toast') || {}).textContent, s: ((document.getElementById('qstrip') || {}).textContent || '').replace(/\s+/g, ' ') }));
  ok(r.a[0] && r.a[0].n === 100 && (/^Added 100 photos\. 20 were not added/.test(r.t) || /Added 100 of 120 photos\. 20 over the 100 a time/.test(r.s)), '120 picked: 100 go in and it says the other 20 need a second go', r);
  ok(pg.errs.length === 0, 'no page errors', pg.errs);
  await pg.context().close();
});

await browser.close();
console.log((fails ? 'RED' : 'GREEN') + ' — ' + (n - fails) + '/' + n + ' passed');
process.exit(fails ? 1 : 0);
