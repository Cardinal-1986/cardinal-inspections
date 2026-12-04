// Gate for build 1510: the two doors from the Cardinal app into Perch.
// Loads the REAL index.html in headless Chromium (no network) and checks the drawer row, its
// handler, and the Photo Album's "Open in Perch" link.
//   node gate_1510.mjs <index.html>                exit 1 on any failure
//   node gate_1510.mjs <index.html> --expect-red   the build before this one must fail (negative control)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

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

let fails = 0, n = 0;
const ok = (c, what) => { n++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + what); };
const attempt = async (what, fn) => { try { ok(!!(await fn()), what); } catch (e) { ok(false, what + ' (threw: ' + String(e).slice(0, 120) + ')'); } };

const browser = await chromium.launch(EXE ? { executablePath: EXE } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.route('**/*', route => route.request().url().startsWith('http://127.0.0.1') ? route.continue() : route.abort());
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof loadGallery === 'function', null, { timeout: 60000 });
await page.waitForTimeout(600);
const src = fs.readFileSync(FILE, 'utf8');

await attempt('the drawer has exactly one Perch row', () => page.evaluate(() => document.querySelectorAll('.navopt[data-nav="perch"]').length === 1));
await attempt('the row sits with the daily tools, above the Sell heading', () => page.evaluate(() => {
  const row = document.querySelector('.navopt[data-nav="perch"]'); if (!row) return false;
  let e = row.nextElementSibling; while (e && !e.classList.contains('navsec')) e = e.nextElementSibling;
  return !!e && e.textContent.trim() === 'Sell';
}));
await attempt('the row is not on the admin-only list', () => !/hideAdminItemsForNonAdmin[\s\S]{0,4000}'perch'/.test(src));
ok((src.match(/nav === 'perch'/g) || []).length === 1 && /nav === 'perch'\)\{ window\.location\.href = \(window\.CR_PERCH_URL \|\| '\/perch\/'\); \}/.test(src), 'the drawer handler sends the row to /perch/');
await attempt('the Photo Album has one Open in Perch link', () => page.evaluate(() => { const a = document.querySelectorAll('#galleryView #galPerchBtn'); return a.length === 1 && a[0].tagName === 'A' && a[0].getAttribute('href') === '/perch/'; }));
await attempt('a click carries the open client: /perch/?p=<id>, encoded', () => page.evaluate(() => {
  const a = document.getElementById('galPerchBtn'); if (!a) return false;
  a.addEventListener('click', e => e.preventDefault());
  currentProject = { id: 'ab 12/x' };
  a.click();
  return a.getAttribute('href') === '/perch/?p=ab%2012%2Fx';
}));
await attempt('with no client open it goes to the Perch list', () => page.evaluate(() => {
  const a = document.getElementById('galPerchBtn'); if (!a) return false;
  currentProject = null; a.click();
  return a.getAttribute('href') === '/perch/';
}));
ok(/build 1510</.test(src) && /\{ b: 1510,/.test(src), 'the stamp and the What\u2019s New entry say 1510');
ok(pageErrors.length === 0, 'no page errors' + (pageErrors.length ? ' \u2014 ' + pageErrors.slice(0, 2).join(' | ') : ''));

await browser.close(); srv.close();
console.log(`\n${n - fails}/${n} passed`);
if (EXPECT_RED) { console.log(fails ? 'negative control: RED as expected' : 'negative control FAILED: the old build passed'); process.exit(fails ? 0 : 1); }
process.exit(fails ? 1 : 0);
