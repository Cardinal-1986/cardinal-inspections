#!/usr/bin/env node
/* gate_1514 — the measure sheet's Print / PDF goes straight to the print screen.
 *
 *   A  the button says Print / PDF
 *   B  tapping it calls print with the sheet on the page (numbers, room, size), not the app behind it
 *   C  the sheet is still filed on the job, once, and the document editor did not open over the job
 *   D  "Open the saved copy to share" is offered afterwards
 *
 *   node gate_1514.mjs [index.html]      must be RED on build 1513
 */
import { readFileSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const PW = process.env.PW_CORE || (existsSync('/opt/node22/lib/node_modules/playwright/index.js') ? '/opt/node22/lib/node_modules/playwright/index.js' : 'playwright');
const { chromium } = require(PW);
const HERE = dirname(fileURLToPath(import.meta.url));
const APP = process.argv.slice(2).find(a => !a.startsWith('--')) || resolve(HERE, '../../../../index.html');
const HTML = readFileSync(APP, 'utf8');
const SETUP = readFileSync(resolve(HERE, 'sentinel_setup_cardinal.js'), 'utf8') + '\n;\n' + readFileSync(resolve(HERE, 'e2e_mock_supa.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (c, n, d) => { console.log((c ? '  PASS  ' : '  FAIL  ') + n + (d !== undefined ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); c ? pass++ : fail++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(3); }, 200000).unref();
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage(); p.on('dialog', d => d.dismiss());
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.route('**/*', r => r.request().url().startsWith('https://cardinal.test/') ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 200, contentType: 'text/plain', body: '' }));
await p.addInitScript(SETUP);
/* record what is on the page at the moment print is called */
/* runs in every frame: a desktop browser prints the hidden frame itself; an iPhone prints the app page
   with the sheet copied into #crPrintHost (a shadow root). textContent, because both are off screen. */
await p.addInitScript(() => { if (window === window.top) window.__PRINTS__ = []; window.print = function () {
  const h = document.getElementById('crPrintHost'); const t = h ? ((h.shadowRoot || h).textContent || '') : (window !== window.top ? document.body.textContent : '(the app page itself)');
  try { window.top.__PRINTS__.push(t); } catch (e) {} }; });
await p.goto('https://cardinal.test/?as=theo', { waitUntil: 'domcontentloaded' }); await wait(3800);
const tap = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const type = (sel, v) => p.evaluate(([s, v]) => { const e = document.querySelector(s); if (!e) return false; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return true; }, [sel, v]);
await p.evaluate(() => { window.openProject('p1'); }); await wait(2200);
await p.evaluate(() => { const b = document.getElementById('pWinMeasureBtn'); const t = b && b.closest('[id^="tab-"]'); if (t && window.showTab) window.showTab(t.id.slice(4)); }); await wait(500);
await tap('#pWinMeasureBtn'); await wait(300);
await tap('#cr-wms [data-wadd="1"]'); await wait(150);
await type('#cr-wms [data-wt="room"]', 'Kitchen'); await type('#cr-wms [data-wt="w"]', '35'); await type('#cr-wms [data-wt="h"]', '59');
await tap('#cr-wms [data-wact="done"]'); await wait(300);

const a = await p.evaluate(() => { const b = document.querySelector('#cr-wms [data-wact="print"]'); return b ? b.textContent.trim() : null; });
ok(a === 'Print / PDF', 'A  the button says Print / PDF', a);

await tap('#cr-wms [data-wact="print"]'); await wait(3200);
const good = t => /WINDOW\s*MEASURE SHEET/.test(t) && /1-01/.test(t) && /Kitchen/.test(t) && /35\s*×\s*59/.test(t) && /Mark Diamond/.test(t) && !/New contract/.test(t);
const b = await p.evaluate(() => window.__PRINTS__ || []);
ok(b.length === 1 && good(b[0]), 'B  desktop: print is called once, on the sheet', { n: b.length, text: (b[0] || '').replace(/\s+/g, ' ').slice(0, 200) });
await p.evaluate(() => { window.__crPrintHost = true; });           /* the app's own seam for the iPhone / iPad path */
await tap('#cr-wms [data-wact="print"]'); await wait(3200);
const b2 = await p.evaluate(() => window.__PRINTS__ || []);
ok(b2.length === 2 && good(b2[1]), 'B  iPhone path: print is called on the app page with only the sheet in the print host', { n: b2.length, text: (b2[1] || '').replace(/\s+/g, ' ').slice(0, 200) });

const c = await p.evaluate(() => ({
  docs: (window.cacheRows || []).filter(r => /^Window Measure Sheet/.test(r.title || '')).length,
  sheetStillOpen: (() => { const m = document.getElementById('cr-wms'); return !!(m && !m.hidden && m.getClientRects().length); })(),
  share: (() => { const x = document.querySelector('#cr-wms [data-wact="opendoc"]'); return x ? x.textContent.trim() : null; })()
}));
ok(c.docs === 1 && c.sheetStillOpen, 'C  the sheet is filed on the job once, and the job screen is still in front', c);
ok(c.share === 'Open the saved copy to share', 'D  the saved copy is offered for sharing', c.share);
ok(errs.length === 0, 'no page errors', errs);
await browser.close();
console.log(`GATE 1514 ${fail ? 'RED' : 'GREEN'} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
