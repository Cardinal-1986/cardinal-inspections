#!/usr/bin/env node
/* gate_1513 — the window measure sheet, in the app.
 *
 *   A  the button sits beside + New contract and opens the sheet for THIS client
 *   B  windows number by floor order (1-01, 1-02, 2-01, B-01), whatever order they were added in
 *   C  every field writes through to checklist.win_measure on the job
 *   D  a new window carries material / colors / grids from the last one, never its room, size or type
 *   E  an unfinished window says what it needs
 *   F  Print / share files ONE document on the job, and a second print updates it instead of adding another
 *   G  another client closes the sheet; coming back shows what was saved
 *   H  tap targets are 44px and nothing is under 11px, in both themes; the label ink clears 4.5:1
 *   I  hostile text in a room name is escaped on screen and in the printed sheet
 *
 *   node gate_1513.mjs [index.html]      must be RED on build 1512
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
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(3); }, 220000).unref();
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});

async function boot(theme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('dialog', d => d.dismiss());
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.route('**/*', r => r.request().url().startsWith('https://cardinal.test/') ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 200, contentType: 'text/plain', body: '' }));
  if (theme) await p.addInitScript(t => { window.__sentinelTheme = t; }, theme);
  await p.addInitScript(SETUP);
  await p.goto('https://cardinal.test/?as=theo', { waitUntil: 'domcontentloaded' }); await wait(3800);
  return { p, errs, ctx };
}
const openJob = async (p, id) => {
  await p.evaluate(id => { try { window.hideAllViews && window.hideAllViews(); } catch (e) {} window.openProject(id); }, id); await wait(2200);
  await p.evaluate(() => { const b = document.getElementById('pWinMeasureBtn'); const t = b && b.closest('[id^="tab-"]'); if (t && window.showTab) window.showTab(t.id.slice(4)); }); await wait(600);
};
/* never a timeout on a tree that lacks the control: record it and carry on */
const tap = async (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const type = async (p, sel, v) => p.evaluate(([s, v]) => { const e = document.querySelector(s); if (!e) return false; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return true; }, [sel, v]);
const nums = p => p.evaluate(() => [...document.querySelectorAll('#cr-wms .wms-no')].map(e => e.textContent));
const saved = p => p.evaluate(() => { try { return JSON.parse(window.currentProject.checklist || '{}').win_measure || null; } catch (e) { return null; } });
const docs = p => p.evaluate(() => (window.cacheRows || []).filter(r => /^Window Measure Sheet/.test(r.title || '')).map(r => ({ id: r.id, title: r.title, project_id: r.project_id })));

const { p, errs } = await boot();
await openJob(p, 'p1');

/* A */
const a0 = await p.evaluate(() => { const b = document.getElementById('pWinMeasureBtn'), n = document.getElementById('pNewContractBtn'); return { btn: !!b, beside: !!(b && n && b.parentElement === n.closest('div[style]')), visible: !!(b && b.getClientRects().length), hidden: (document.getElementById('cr-wms') || {}).hidden }; });
await tap(p, '#pWinMeasureBtn'); await wait(300);
const a1 = await p.evaluate(() => { const m = document.getElementById('cr-wms'); return { open: !!(m && !m.hidden), who: m ? (m.querySelector('.wms-who') || {}).textContent : null, rep: m && m.querySelector('#wms-rep') ? m.querySelector('#wms-rep').value : null }; });
ok(a0.btn && a0.beside && a0.visible && a0.hidden === true && a1.open && /Mark Diamond/.test(a1.who || ''), 'A  the button is beside + New contract and opens the sheet for this client', { a0, a1 });

/* B, C, D */
await tap(p, '#cr-wms [data-wadd="1"]'); await wait(150);
await type(p, '#cr-wms [data-wt="room"]', 'Kitchen');
await tap(p, '#cr-wms [data-wk="side"][data-wv="F"]');
await tap(p, '#cr-wms [data-wk="now"][data-wv="Double-hung"]');
await tap(p, '#cr-wms [data-wk="same"]');
await tap(p, '#cr-wms [data-wk="material"][data-wv="Fibrex"]');
await type(p, '#cr-wms [data-wt="color_in"]', 'White');
await type(p, '#cr-wms [data-wt="color_out"]', 'Black');
await type(p, '#cr-wms [data-wt="w"]', '35');
await p.evaluate(() => { const s = document.querySelector('#cr-wms [data-wf="wf"]'); if (s) { s.value = '1/2'; s.dispatchEvent(new Event('change', { bubbles: true })); } });
await type(p, '#cr-wms [data-wt="h"]', '59');
await tap(p, '#cr-wms [data-wk="glass"][data-wv="Tempered"]');
await tap(p, '#cr-wms [data-wk="brand"][data-wv="Andersen"]');
await tap(p, '#cr-wms [data-wadd="2"]'); await wait(150);            /* a 2nd-floor window, added BEFORE the second 1st-floor one */
await type(p, '#cr-wms [data-wt="room"]', 'Bedroom');
const d1 = await p.evaluate(() => { const M = window.CardinalWindowMeasure; if (!M) return {}; const w = M.state().data.windows[1]; return { material: w.material, ci: w.color_in, co: w.color_out, room: w.room, w: w.w, now: w.now, side: w.side }; });
await tap(p, '#cr-wms [data-wadd="1"]'); await wait(150);
await type(p, '#cr-wms [data-wt="room"]', 'Dining');
await tap(p, '#cr-wms [data-wadd="B"]'); await wait(150);
const b1 = await nums(p);
ok(JSON.stringify(b1) === JSON.stringify(['1-01', '1-02', '2-01', 'B-01']), 'B  numbers follow floor order, not the order of entry', b1);
await tap(p, '#cr-wms [data-wk="floor"][data-wv="2"]'); await wait(150);   /* the basement window was really upstairs */
const b2 = await nums(p);
ok(JSON.stringify(b2) === JSON.stringify(['1-01', '1-02', '2-01', '2-02']), 'B  changing a window\'s floor renumbers it', b2);
ok(d1.material === 'Fibrex' && d1.ci === 'White' && d1.co === 'Black' && d1.room === 'Bedroom' && d1.w === '' && d1.now === '' && d1.side === '', 'D  a new window carries material and colors, not the room, size or type', d1);
await wait(1500);
const c = await saved(p);
const k = c && c.windows && c.windows[0];
ok(!!c && c.brand === 'Andersen' && c.windows.length === 4 && k.room === 'Kitchen' && k.side === 'F' && k.now === 'Double-hung' && k.same === true && k.material === 'Fibrex' && k.w === '35' && k.wf === '1/2' && k.h === '59' && k.glass.join() === 'Tempered' && !('no' in k),
  'C  every field is on the job (checklist.win_measure), and numbers are not stored', k);
const cst = await p.evaluate(() => (document.getElementById('wms-state') || {}).textContent);
ok(cst === 'Saved', 'C  the sheet says Saved', cst);

/* E */
const e = await p.evaluate(() => ({ pills: [...document.querySelectorAll('#cr-wms .wms-need')].map(x => x.textContent), warn: (document.getElementById('wms-warn') || {}).textContent || '', first: !!document.querySelector('#cr-wms .wms-card[data-wi="0"] .wms-need') }));
ok(e.pills.length === 3 && !e.first && /^3 windows are missing/.test(e.warn), 'E  the three unfinished windows say what they need; the finished one does not', e);

/* I */
await tap(p, '#cr-wms [data-wopen="2"]'); await wait(150);
await type(p, '#cr-wms [data-wt="room"]', '"><img src=x onerror="window.__XSS__=1">');
await tap(p, '#cr-wms [data-wact="done"]'); await wait(200);
const i1 = await p.evaluate(() => { const M = window.CardinalWindowMeasure; return { has: !!M, imgs: document.querySelectorAll('#cr-wms img').length, xss: window.__XSS__ || 0, sheet: M ? /<img src=x/.test(M.sheetHtml(window.currentProject, M.state().data)) : null }; });
ok(i1.has && i1.imgs === 0 && !i1.xss && !i1.sheet, 'I  hostile text is escaped on screen and in the printed sheet', i1);

/* H */
const hRun = async (pg) => pg.evaluate(() => {
  const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const root = document.getElementById('cr-wms'); if (!root) return null;
  const small = [...root.querySelectorAll('.wms-chip,.wms-btn,.wms-sum,input,select,textarea')].filter(x => x.getClientRects().length).map(x => { const r = x.getBoundingClientRect(); return { c: x.className || x.tagName, h: Math.round(r.height), w: Math.round(r.width) }; }).filter(r => r.h < 44 || r.w < 44);
  const tiny = [...root.querySelectorAll('*')].filter(x => x.getClientRects().length && x.childNodes.length && [...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(x => ({ c: x.className || x.tagName, f: parseFloat(getComputedStyle(x).fontSize) })).filter(x => x.f < 11);
  const bg = getComputedStyle(root).backgroundColor;
  const inks = ['label.wms-l', '.wms-rule', '.wms-state', '.wms-who', 'h4'].map(s => { const el = root.querySelector(s); return el ? { s, r: +ratio(getComputedStyle(el).color, bg).toFixed(2) } : { s, r: 0 }; });
  const card = root.querySelector('.wms-card'), cbg = card ? getComputedStyle(card).backgroundColor : bg;
  const sm = root.querySelector('.wms-sumt small'); if (sm) inks.push({ s: 'summary small', r: +ratio(getComputedStyle(sm).color, cbg).toFixed(2) });
  return { small, tiny, bg, inks };
});
await tap(p, '#cr-wms [data-wopen="0"]'); await wait(200);
const h1 = await hRun(p);
ok(!!h1 && h1.small.length === 0 && h1.tiny.length === 0 && h1.inks.every(x => x.r >= 4.5), 'H  dark: 44px targets, nothing under 11px, inks at 4.5:1 or better', h1);
await tap(p, '#cr-wms [data-wact="done"]'); await wait(150);

/* F */
await tap(p, '#cr-wms [data-wact="print"]'); await wait(2600);
const f1 = await docs(p);
const f1html = await p.evaluate(async id => { try { const r = await window.db.get(id); return r ? r.html : ''; } catch (e) { return 'ERR ' + e; } }, f1[0] && f1[0].id);
const f1s = await saved(p);
ok(f1.length === 1 && f1[0].project_id === 'p1' && /Mark Diamond/.test(f1[0].title) && /1-01/.test(f1html) && /Kitchen/.test(f1html) && /35 1\/2/.test(f1html) && /2-02/.test(f1html) && !/\$/.test(f1html.replace(/<style>[\s\S]*?<\/style>/, '')) && f1s && f1s.doc_id === f1[0].id,
  'F  Print / share files one document on the job, with the numbers and sizes and no money', { f1, has: f1html.slice(0, 60), doc: f1s && f1s.doc_id });
await p.evaluate(() => { try { window.hideAllViews && window.hideAllViews(); } catch (e) {} });
await openJob(p, 'p1'); await tap(p, '#pWinMeasureBtn'); await wait(300);
await tap(p, '#cr-wms [data-wact="print"]'); await wait(2600);
const f2 = await docs(p);
ok(f2.length === 1, 'F  a second print updates that document instead of adding another', f2);

/* G */
await openJob(p, 'p1'); await tap(p, '#pWinMeasureBtn'); await wait(300);
const g0 = await p.evaluate(() => { const m = document.getElementById('cr-wms'); return !!m && !m.hidden; });
await openJob(p, 'p2');
const g1 = await p.evaluate(() => ({ hidden: (document.getElementById('cr-wms') || {}).hidden, label: (document.getElementById('pWinMeasureBtn') || {}).textContent }));
await openJob(p, 'p1');
const g2 = await p.evaluate(() => (document.getElementById('pWinMeasureBtn') || {}).textContent);
await tap(p, '#pWinMeasureBtn'); await wait(300);
const g3 = await nums(p);
ok(g1.hidden === true && g1.label === 'Window measure sheet' && /4$/.test(g2 || '') && g3.length === 4, 'G  another client closes the sheet and shows no count; coming back shows the four saved windows', { g0, g1, g2, g3 });
ok(errs.length === 0, 'no page errors', errs);

/* H, light */
const L = await boot('rb-light');
await openJob(L.p, 'p1'); await tap(L.p, '#pWinMeasureBtn'); await wait(300);
await tap(L.p, '#cr-wms [data-wadd="1"]'); await wait(200);
const h2 = await hRun(L.p);
const lightOn = await L.p.evaluate(() => document.documentElement.getAttribute('data-theme'));
ok(lightOn === 'rb-light' && !!h2 && h2.small.length === 0 && h2.tiny.length === 0 && h2.inks.every(x => x.r >= 4.5), 'H  light: 44px targets, nothing under 11px, inks at 4.5:1 or better', { lightOn, h2 });
ok(L.errs.length === 0, 'no page errors in light', L.errs);

await browser.close();
console.log(`GATE 1513 ${fail ? 'RED' : 'GREEN'} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
