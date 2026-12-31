// gate_perch40.mjs — perch 40: adding photos shows its progress and never drops one quietly.
// Headless Chromium against gate_perch1.mjs's fake database (read out of that file).
// Usage: node gate_perch40.mjs [path-to-perch-index.html]
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
// Must be RED on perch 39. Every name, address and job is made up.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || 'perch/index.html');
let fails = 0, n = 0;
const ok = (c, what, d) => { n++; if (!c) fails++; let s = ''; if (!c && d !== undefined) { try { s = ' — ' + JSON.stringify(d).slice(0, 900); } catch (e) {} } console.log((c ? 'PASS ' : 'FAIL ') + what + s); };
const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 600) + ')'); } };
setTimeout(() => { console.log('FAIL gate timed out'); process.exit(3); }, 240000).unref();

const g1 = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'gate_perch1.mjs'), 'utf8');
const a = g1.indexOf('const FAKE = () => {'), b = g1.indexOf('\nconst browser = await chromium.launch');
if (a < 0 || b < 0) { console.log('FAIL could not find FAKE in gate_perch1.mjs'); process.exit(1); }
const FAKE = '(' + g1.slice(a + 'const FAKE = '.length, b).trim().replace(/;$/, '') + ')();';
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const mk = async (vp) => {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
  pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e)));
  await pg.addInitScript(() => { window.PERCH_CRM_URL = 'https://crm.test/'; });
  await pg.addInitScript({ content: FAKE });
  await pg.goto(pathToFileURL(file).href);
  await pg.waitForFunction(() => window.S && S.user && S.clients && S.clients.length > 5, null, { timeout: 10000 });
  await pg.evaluate((jpg) => {
    const bin = Uint8Array.from(atob(jpg), c => c.charCodeAt(0));
    /* a file that reads slowly (so the progress can be seen), one that cannot be read, and one no browser can open */
    window.__f = (i, ms) => ({ name: 'p' + i + '.jpg', type: 'image/jpeg', size: bin.length, arrayBuffer: () => new Promise(r => setTimeout(() => r(bin.buffer.slice(0)), ms || 0)) });
    window.__bad = (i) => ({ name: 'gone' + i + '.jpg', type: 'image/jpeg', size: 9, arrayBuffer: () => Promise.reject(new Error('NotReadableError: the file could not be read')) });
    window.__heic = () => ({ name: 'IMG_1.HEIC', type: 'image/heic', size: 40, arrayBuffer: () => Promise.resolve(new Uint8Array(40).fill(7).buffer) });
  }, JPG);
  return pg;
};
const OPEN = async (pg, id) => { await pg.evaluate((id) => openClient(id), id); await pg.waitForFunction((id) => S.pid === id && S.view === 'profile' && !document.querySelector('main[data-opening]'), id); };
const strip = (pg) => pg.evaluate(() => { const e = document.getElementById('qstrip'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
const logs = (pg, type) => pg.evaluate((type) => window.__calls.audit.filter(x => x.table === 'audit_events' && x.row.type === type).map(x => Object.assign({}, x.row, { d: JSON.parse(x.row.detail || '{}') })), type);

for (const [name, vp] of [['computer', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  await T(name + ': 30 picked, one unreadable', async () => {
    const pg = await mk(vp);
    await OPEN(pg, 'a1');
    await pg.evaluate(() => { const f = []; for (let i = 0; i < 30; i++) f.push(i === 17 ? __bad(i) : __f(i, 60)); window.__done = addPhotos(f, 'library', { pid: 'a1' }); });
    await pg.waitForTimeout(700);
    const mid = await strip(pg);
    ok(/^Adding photos \d+ of 30 · keep Perch open/.test(mid), name + ': while they are being added the strip says "Adding photos N of 30 · keep Perch open"', mid);
    if (name === 'computer') {
      const blocked = await pg.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
      ok(blocked, name + ': closing the page while adding asks first', blocked);
    }
    await pg.evaluate(() => window.__done);
    await pg.waitForTimeout(6000);
    const after = await strip(pg);
    const where = name === 'computer' ? 'from this computer' : 'from the phone';
    ok(after.includes('Added 29 of 30 photos. 1 could not be read ' + where + '.'), name + ': afterwards a row that stays (6 s later) says "Added 29 of 30 photos. 1 could not be read ' + where + '."', after);
    const q = await pg.evaluate(() => window.Perch.queue.items().filter(x => x.kind === 'photo' && x.pid === 'a1').length);
    ok(q === 29, name + ': the other 29 are all in the queue (the bad one did not stop the rest)', q);
    const L = await logs(pg, 'perch_pick');
    ok(L.length === 1 && L[0].project_id === 'a1' && L[0].d.picked === 30 && L[0].d.added === 29 && L[0].d.unread === 1 && /NotReadable/.test(L[0].d.why) && /^\w+ \w+$/.test(L[0].d.on) && L[0].d.build === 'perch 40', name + ': one log line: picked 30, added 29, 1 unread and why, the browser, the build', L);
    await pg.click('[data-qaddok]');
    ok(!(await strip(pg)).includes('Added 29 of 30'), name + ': OK takes the row away');
    const blocked2 = await pg.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
    ok(!blocked2 || name === 'phone', name + ': once added, closing the page is not held up by it', blocked2);
    ok(pg.errs.length === 0, name + ': no page errors', pg.errs);
    await pg.context().close();
  });
}

await T('dropping 130 files on a client page (a computer)', async () => {
  const pg = await mk({ width: 1280, height: 900 });
  await OPEN(pg, 'a1');
  const r = await pg.evaluate(async (jpg) => {
    const bin = Uint8Array.from(atob(jpg), c => c.charCodeAt(0)), dt = new DataTransfer();
    for (let i = 0; i < 125; i++) dt.items.add(new File([bin], 'd' + i + '.jpg', { type: 'image/jpeg' }));
    for (let i = 0; i < 5; i++) dt.items.add(new File(['x'], 'clip' + i + '.mov', { type: 'video/quicktime' }));
    const t = document.querySelector('main') || document.body;
    t.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    t.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    const t0 = Date.now(); while (Date.now() - t0 < 20000) { await new Promise(r => setTimeout(r, 200)); if (QADD && !QADD.on) break; }
    return { q: window.Perch.queue.items().filter(x => x.kind === 'photo').length, s: (document.getElementById('qstrip') || {}).textContent || '' };
  }, JPG);
  ok(r.q === 100, 'the first 100 photos go in (was 50)', r.q);
  ok(/Added 100 of 130 photos\. 5 are not photos; 25 over the 100 a time \(add them in a second go\)\./.test(r.s.replace(/\s+/g, ' ')), 'the strip says 5 were not photos and 25 were over the 100', r.s);
  const L = await logs(pg, 'perch_pick');
  ok(L.length === 1 && L[0].d.notPhotos === 5 && L[0].d.over === 25 && L[0].d.added === 100, 'the log has it', L.map(x => x.d));
  ok(pg.errs.length === 0, 'no page errors', pg.errs);
  await pg.context().close();
});

await T('a photo this browser cannot open', async () => {
  const pg = await mk({ width: 1280, height: 900 });
  await OPEN(pg, 'a1');
  await pg.evaluate(() => { window.__up0 = window.__calls.uploads.length; return addPhotos([__heic()], 'library', { pid: 'a1' }); });
  await pg.waitForFunction(() => window.__calls.audit.some(x => x.table === 'audit_events' && x.row.type === 'perch_send_fail'), null, { timeout: 20000 });
  const r = await pg.evaluate(() => ({ ups: window.__calls.uploads.slice(window.__up0).map(u => u.path || u[0] || u), rows: window.__calls.inserts.filter(x => x.table === 'project_photos').length }));
  ok(r.ups.length === 0, 'nothing is uploaded for it (the copy is made before the original goes up)', r.ups);
  await pg.waitForTimeout(600);
  const s = (await strip(pg));
  ok(/1 photo can’t be opened by this browser \(often iPhone HEIC photos\)\. Add it in Safari, or export as JPEG first\./.test(s), 'the strip says what to do about it', s);
  const L = await logs(pg, 'perch_send_fail');
  ok(L.length === 1 && /could not open the photo/.test(L[0].d.err) && L[0].d.type === 'image/heic', 'the give-up is logged once, with the reason', L.map(x => x.d));
  await pg.context().close();
});

await browser.close();
console.log((fails ? 'RED' : 'GREEN') + ' — ' + (n - fails) + '/' + n + ' passed');
process.exit(fails ? 1 : 0);
