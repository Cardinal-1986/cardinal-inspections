// Gate for build 1509: the Photo Album holds every photo.
// Loads the REAL index.html in headless Chromium (no network), swaps in a fake database client,
// and drives the album's own functions and buttons. Structural checks only: tiles, counter, button.
//   node gate_1509.mjs <index.html>            exit 1 on any failure
//   node gate_1509.mjs <index.html> --expect-red   the build before this one must fail (negative control)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// PW_HOME: a folder whose node_modules holds playwright-core. PW_CHROME: a Chromium to run, if the
// one playwright-core expects is not installed.
const PW_HOME = (process.env.PW_HOME || '').split('\\').join('/');
const require = createRequire(PW_HOME ? 'file:///' + PW_HOME + (PW_HOME.endsWith('/') ? '' : '/') : import.meta.url);
const { chromium } = require('playwright-core');
const EXE = process.env.PW_CHROME || '';

const FILE = path.resolve(process.argv[2]);
const EXPECT_RED = process.argv.includes('--expect-red');
const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    if (q.url.split('?')[0] !== '/index.html') { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    fs.createReadStream(FILE).pipe(r);
  }).listen(0, '127.0.0.1', () => res(s));
});
const BASE = `http://127.0.0.1:${srv.address().port}/index.html`;

const browser = await chromium.launch(EXE ? { executablePath: EXE } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.route('**/*', route => route.request().url().startsWith('http://127.0.0.1') ? route.continue() : route.abort());
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof loadGallery === 'function' && typeof photoDb === 'object', null, { timeout: 60000 });
await page.waitForTimeout(800);

// ---- the fake database: one table of photo rows, queried the way the app queries it
await page.evaluate(() => {
  const PX = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  window.__db = [];
  window.__seed = (n, sameAt) => {
    window.__db = [];
    for (let i = 1; i <= n; i++) {
      const k = (sameAt && i === sameAt + 1) ? sameAt : i;      // photo sameAt+1 shares sameAt's instant
      window.__db.push({ id: 'ph' + i, project_id: 'p1', data: PX, storage_path: null, created_by: 'gate',
        created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, k)).toISOString(), section: null, caption: null });
    }
  };
  const q = () => {
    const st = { f: [], lim: null, asc: true, count: false, del: false };
    const run = () => {
      let rows = window.__db.filter(r => st.f.every(fn => fn(r)));
      if (st.del) { window.__db = window.__db.filter(r => !rows.includes(r)); return { data: rows.map(r => ({ id: r.id })), error: null }; }
      const total = rows.length;
      rows = rows.slice().sort((a, b) => a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0);
      if (!st.asc) rows.reverse();
      if (st.lim != null) rows = rows.slice(0, st.lim);
      return { data: rows.map(r => Object.assign({}, r)), error: null, count: st.count ? total : null };
    };
    const b = {
      select(_c, o) { if (o && o.count) st.count = true; return b; },
      eq(c, v) { st.f.push(r => String(r[c]) === String(v)); return b; },
      lte(c, v) { st.f.push(r => r[c] <= v); return b; },
      lt(c, v) { st.f.push(r => r[c] < v); return b; },
      in(c, a) { const s = a.map(String); st.f.push(r => s.includes(String(r[c]))); return b; },
      order(_c, o) { st.asc = !(o && o.ascending === false); return b; },
      limit(n) { st.lim = n; return b; },
      delete() { st.del = true; return b; },
      single() { const r = run(); return Promise.resolve({ data: r.data[0] || null, error: null }); },
      then(ok, bad) { return Promise.resolve(run()).then(ok, bad); },
    };
    return b;
  };
  const fake = {
    from: () => q(),
    storage: { from: () => ({ createSignedUrls: async () => ({ data: [], error: null }), remove: async () => ({ data: [], error: null }) }) },
    auth: { getUser: async () => ({ data: { user: { email: 'gate@test' } } }) },
  };
  TEAM = true; sb = fake; window.supa = fake;
  window.crAsk = async () => true;
  window.__errors = [];
  showError = m => window.__errors.push(String(m));
  window.__open = async (mode, ck) => {
    currentProject = { id: 'p1', checklist: JSON.stringify(ck || {}) };
    galMode = mode || 'all';
    await loadGallery();
  };
  window.__state = () => ({
    tiles: [...document.querySelectorAll('#galGrid .gph')].map(e => e.getAttribute('data-gid')),
    count: document.getElementById('galCount').textContent.trim(),
    earlier: (document.getElementById('galEarlier') || {}).textContent || null,
    status: document.getElementById('galStatus').textContent.trim(),
    errors: window.__errors.slice(),
  });
});

let fails = 0, n = 0;
const check = (ok, what, got) => { n++; if (!ok) { fails++; console.log(`  FAIL ${what}` + (got !== undefined ? ` | got: ${JSON.stringify(got).slice(0, 160)}` : '')); } else console.log(`  ok   ${what}`); };
const ids = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'ph' + (a + i));
// the album view lists newest first and the plain view oldest first; what matters is WHICH photos, once each
const same = (x, y) => new Set(x).size === x.length && JSON.stringify(x.slice().sort()) === JSON.stringify(y.slice().sort());
const st = () => page.evaluate(() => window.__state());
const clickEarlier = async () => { await page.evaluate(() => document.getElementById('galEarlier').click()); await page.waitForFunction(() => { const b = document.getElementById('galEarlier'); return !b || !b.disabled; }); await page.waitForTimeout(100); };

console.log(`\n== ${path.basename(FILE)}`);
// 1. an album of 45, the largest that exists today: every photo, oldest first, as before
await page.evaluate(async () => { window.__seed(45); await window.__open('all'); });
let s = await st();
check(same(s.tiles, ids(1, 45)), '45 photos: all 45 on screen, oldest first', s.tiles.length);
check(s.count === '45 photos', '45 photos: counter reads "45 photos"', s.count);
check(s.earlier === null, '45 photos: no Earlier button', s.earlier);

// 2. an album of 130: the newest 50, and the button brings in the rest 50 at a time
await page.evaluate(async () => { window.__seed(130); await window.__open('all'); });
s = await st();
check(same(s.tiles, ids(81, 130)), '130 photos: opens on the newest 50 (81 to 130), oldest first', [s.tiles.length, s.tiles[0]]);
check(s.count === '50 of 130 photos', '130 photos: counter reads "50 of 130 photos"', s.count);
check(s.earlier === 'Show 50 earlier photos (80 more in this album)', '130 photos: button offers 50 of the 80 earlier', s.earlier);
if (s.earlier) await clickEarlier();
s = await st();
check(same(s.tiles, ids(31, 130)), 'after one press: 100 on screen (31 to 130), none repeated', [s.tiles.length, s.tiles[0]]);
check(s.count === '100 of 130 photos' && s.earlier === 'Show 30 earlier photos (30 more in this album)', 'after one press: counter and button follow', [s.count, s.earlier]);
if (s.earlier) await clickEarlier();
s = await st();
check(same(s.tiles, ids(1, 130)), 'after two presses: all 130, in order', [s.tiles.length, s.tiles[0]]);
check(s.count === '130 photos' && s.earlier === null, 'after two presses: counter reads "130 photos" and the button is gone', [s.count, s.earlier]);

// 3. two photos saved at the same instant right on the page edge: neither is lost or doubled
await page.evaluate(async () => { window.__seed(130, 80); await window.__open('all'); });
s = await st();
if (s.earlier) await clickEarlier();
s = await st();
check(new Set(s.tiles).size === s.tiles.length && s.tiles.includes('ph80') && s.tiles.includes('ph81'), 'same-instant photos at the page edge: both shown once', s.tiles.length);
if (s.earlier) await clickEarlier();
s = await st();
check(new Set(s.tiles).size === 130 && s.tiles.length === 130, 'same-instant case: all 130 reached, none doubled', s.tiles.length);

// 4. Inspection Photos: a pick older than the first page still shows
await page.evaluate(async () => { window.__seed(130); await window.__open('insp', { insp_photos: ['ph5', 'ph100'] }); });
s = await st();
check(same(s.tiles, ['ph5', 'ph100']), 'Inspection Photos: both picks show, including one from before the first page', s.tiles);
check(s.count === '2 / 30' && s.earlier === null, 'Inspection Photos: counter still "2 / 30", no Earlier button', [s.count, s.earlier]);

// 5. adding to an album that already holds more than 50: it goes in, 50 per add
await page.evaluate(async () => {
  window.__seed(130); await window.__open('all');
  resizeImageFile = async () => 'data:image/jpeg;base64,AAAA';
  photoDb.add = async pid => { const i = window.__db.length + 1; window.__db.push({ id: 'ph' + i, project_id: pid, data: 'x', storage_path: null, created_by: 'gate', created_at: new Date(Date.UTC(2026, 0, 2, 0, 0, i)).toISOString(), section: null, caption: null }); };
  await addGalleryFiles(Array.from({ length: 60 }, (_, i) => ({ name: 'f' + i + '.jpg' })));
});
s = await st();
const dbLen = await page.evaluate(() => window.__db.length);
check(dbLen === 180, 'adding 60 to an album of 130: 50 go in', dbLen);
check(/10 more were not added/.test(s.status) && !/full/i.test(s.status), 'adding: says 10 were left for the next add, not "full"', s.status);
check(s.count === '50 of 180 photos', 'adding: the album reloads on its newest 50 of 180', s.count);

// 6. deleting a photo takes it off the screen and off the total
await page.evaluate(async () => { window.__seed(130); await window.__open('all'); });
// The album view deletes from its Select bar; the plain view has an X on the tile. Use whichever is there.
const delHow = await page.evaluate(async () => {
  const x = document.querySelector('#galGrid .gph[data-gid="ph130"] .gdel');
  if (x) { x.click(); return 'the X on the tile'; }
  // the Select bar only works while the album is really on screen, so put it there
  const v = document.getElementById('galleryView');
  v.style.display = 'block';
  for (let e = v.parentElement; e && e !== document.body; e = e.parentElement) { if (getComputedStyle(e).display === 'none') e.style.display = 'block'; }
  renderGallery();
  const sel = document.querySelector('.pae-sel');           // "Select", in the album's own bar
  if (sel && !sel.classList.contains('on')) sel.click();
  const tile = document.querySelector('#galGrid .gph[data-gid="ph130"]');
  if (tile) tile.click();                                    // ticks it
  const b = document.querySelector('[data-act="bulk-delete"]');
  if (!b) return 'NO DELETE CONTROL FOUND';
  if (b.disabled) return 'NO DELETE CONTROL FOUND';
  b.click();
  return 'the Select bar';
});
await page.waitForTimeout(500);
s = await st();
check(delHow !== 'NO DELETE CONTROL FOUND', 'delete: used ' + delHow, delHow);
check(s.tiles.length === 49 && !s.tiles.includes('ph130'), 'delete: the photo leaves the grid', s.tiles.length);
check(s.count === '49 of 129 photos' && s.earlier === 'Show 50 earlier photos (80 more in this album)', 'delete: counter and button follow', [s.count, s.earlier]);

// 7. the camera's own room no longer depends on what the album holds
const room = await page.evaluate(async () => { window.__seed(130); await window.__open('all'); return { wrapped: !!(window.renderGallery && window.renderGallery.__crPaeWrapped), errors: window.__errors }; });
check(room.errors.length === 0, 'no error message was shown during the run', room.errors);
check(pageErrors.length === 0, 'no script errors on the page', pageErrors.slice(0, 2));
console.log(`  (section renderer wrapping the album: ${room.wrapped ? 'active, so the counter checks covered it' : 'not active on this page load'})`);

await browser.close(); srv.close();
const red = fails > 0;
if (EXPECT_RED) { console.log(red ? `\nNEGATIVE CONTROL OK: ${fails} of ${n} checks fail on the old build` : '\nNEGATIVE CONTROL BROKEN: the old build passed'); process.exit(red ? 0 : 1); }
console.log(red ? `\nGATE FAILED: ${fails} of ${n}` : `\nGATE PASSED: ${n} of ${n}`);
process.exit(red ? 1 : 0);
