#!/usr/bin/env node
/* gate_1518 — the window measure sheet, one open card per window.
 *
 *   A  every window renders open: no accordion row, no Done button
 *   B  a tile stores the full value ("Slider 2" stores "Slider (2-lite)"), on ITS card only,
 *      and redraws only that card
 *   C  Same hides the Going in grid, says what goes in and clears going; Same off brings the grid back
 *   D  the yellow tags sit on the card and clear as the size is typed, without redrawing the field
 *   E  the floor mover renumbers; Remove still asks twice
 *   F  + 1st floor adds a card with Room focused and carries material / colors / grids
 *   G  the stored sheet has the same keys as before and the window agreements count it the same
 *   H  44px targets, nothing under 11px, inks at 4.5:1, in both themes
 *   I  the printed sheet still carries numbers and sizes; hostile text is escaped
 *
 *   node gate_1518.mjs [index.html]      must be RED on build 1517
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
const ok = (c, n, d) => { console.log((c ? '  PASS  ' : '  FAIL  ') + n + (d !== undefined ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500) : '')); c ? pass++ : fail++; };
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
const C = i => '#cr-wms .wms-card[data-wi="' + i + '"] ';
const nums = p => p.evaluate(() => [...document.querySelectorAll('#cr-wms .wms-no')].map(e => e.textContent));
const data = p => p.evaluate(() => { const M = window.CardinalWindowMeasure; return M && M.state().data ? JSON.parse(JSON.stringify(M.state().data)) : null; });

const { p, errs } = await boot();
/* a tree without the card layout must report RED, not crash before printing a line */
try {
await openJob(p, 'p1');
await tap(p, '#pWinMeasureBtn'); await wait(300);
for (let k = 0; k < 3; k++) { await tap(p, '#cr-wms [data-wadd="1"]'); await wait(120); }

/* A */
const a = await p.evaluate(() => { const r = document.getElementById('cr-wms'); const cards = [...r.querySelectorAll('.wms-card')];
  return { cards: cards.length, grids: cards.map(c => c.querySelectorAll('.wms-grid').length), sizes: cards.map(c => c.querySelectorAll('.wms-sz').length), accordion: r.querySelectorAll('[data-wopen],.wms-sum,[data-wact="done"]').length,
    tiles: [...cards[0].querySelectorAll('.wms-grid')[0].querySelectorAll('.wms-t')].map(t => t.textContent), wide: [...cards[0].querySelectorAll('.wms-grid')[0].querySelectorAll('.wms-t.w2')].map(t => t.textContent),
    add: [...r.querySelectorAll('[data-wadd]')].map(b => b.textContent), rule: (r.querySelector('.wms-rule') || {}).textContent || '' }; });
ok(a.cards === 3 && a.grids.every(n => n === 2) && a.sizes.every(n => n === 2) && a.accordion === 0, 'A  every window is an open card, with no accordion row and no Done button', { cards: a.cards, grids: a.grids, accordion: a.accordion });
ok(a.tiles.join('|') === 'Double-hung|Single-hung|Casement|Awning|Slider 2|Slider 3|Picture|Bay|Bow|Hopper|Garden|Shape|Other' && a.wide.join('|') === 'Garden|Shape|Other', 'A  thirteen type tiles in the paper order, short slider labels, Shape and Other two wide', a.tiles);
ok(a.add.join('|') === '+ 1st floor|+ 2nd floor|+ Basement' && /3 windows/.test(a.rule), 'A  three add buttons and the order note counts the windows', { add: a.add, rule: a.rule.slice(-40) });

/* B */
await p.evaluate(() => { document.querySelector('#cr-wms .wms-card[data-wi="0"]').__keep = 1; document.querySelector('#cr-wms .wms-card[data-wi="2"]').__keep = 1; });
await tap(p, C(1) + '[data-wk="now"][data-wv="Slider (2-lite)"]'); await wait(80);
const b = await p.evaluate(() => { const q = i => document.querySelector('#cr-wms .wms-card[data-wi="' + i + '"]'); const on = q(1).querySelector('.wms-grid [aria-pressed="true"]');
  return { kept0: q(0).__keep === 1, kept2: q(2).__keep === 1, label: on ? on.textContent : null, others: [0, 2].map(i => q(i).querySelectorAll('.wms-grid [aria-pressed="true"]').length) }; });
const bd = await data(p);
ok(!!bd && bd.windows[1].now === 'Slider (2-lite)' && bd.windows[0].now === '' && bd.windows[2].now === '' && b.label === 'Slider 2' && b.others.join() === '0,0', 'B  "Slider 2" stores "Slider (2-lite)" on its own card only', { now: bd && bd.windows.map(w => w.now), b });
ok(b.kept0 && b.kept2, 'B  a tile tap redraws only its own card', b);

/* C */
await tap(p, C(1) + '[data-wk="going"][data-wv="Casement"]'); await wait(60);
const cH0 = await p.evaluate(() => Math.round(document.querySelector('#cr-wms .wms-card[data-wi="1"]').getBoundingClientRect().height));
await tap(p, C(1) + '[data-wk="same"]'); await wait(60);
const c1 = await p.evaluate(() => { const c = document.querySelector('#cr-wms .wms-card[data-wi="1"]'), n = c.querySelector('.wms-samenote'); return { grids: c.querySelectorAll('.wms-grid').length, note: n ? n.textContent : null, same: c.querySelector('.wms-same').getAttribute('aria-pressed'), pick: !!(c.querySelector('[data-need="go"]') || {}).offsetParent, h: Math.round(c.getBoundingClientRect().height) }; });
const cd1 = await data(p);
ok(c1.grids === 1 && c1.note === 'Same as now: Slider 2' && c1.same === 'true' && !c1.pick && cd1.windows[1].same === true && cd1.windows[1].going === '', 'C  Same hides the Going in grid, says what goes in and clears going', { c1, w: cd1.windows[1] });
ok(cH0 - c1.h >= 150, 'C  a Same window is a much shorter card', { off: cH0, on: c1.h });
console.log('  INFO  card height at 390px: Same off ' + cH0 + 'px, Same on ' + c1.h + 'px');
await tap(p, C(1) + '[data-wk="same"]'); await wait(60);
await tap(p, C(1) + '[data-wk="going"][data-wv="Picture"]'); await wait(60);
const cd2 = await data(p);
const c2 = await p.evaluate(() => { const c = document.querySelector('#cr-wms .wms-card[data-wi="1"]'); return { grids: c.querySelectorAll('.wms-grid').length, same: c.querySelector('.wms-same').getAttribute('aria-pressed') }; });
ok(cd2.windows[1].same === false && cd2.windows[1].going === 'Picture' && c2.grids === 2 && c2.same === 'false', 'C  Same off brings the grid back and a tile picks the type', { c2, w: cd2.windows[1] });
const cw = await p.evaluate(() => { const r = document.getElementById('cr-wms').getBoundingClientRect(), w = document.querySelector('#projectView .wrap'); return { left: Math.round(r.left), right: Math.round(innerWidth - r.right), width: Math.round(r.width), wrapPad: w ? getComputedStyle(w).paddingLeft : null, page: document.documentElement.scrollWidth <= innerWidth }; });
ok(cw.left >= 12 && cw.left <= 16 && cw.right >= 12 && cw.right <= 16 && cw.page, 'C  on a 390px phone the sheet runs to a 12-16px gutter and the page does not scroll sideways', cw);

/* D */
const need = i => p.evaluate(i => { const c = document.querySelector('#cr-wms .wms-card[data-wi="' + i + '"]'); const vis = e => !!(e && e.getClientRects().length); return { size: vis(c.querySelector('[data-need="size"] .wms-need')), go: vis(c.querySelector('[data-need="go"]')), warn: (document.getElementById('wms-warn') || {}).textContent || '', warnOn: vis(document.getElementById('wms-warn')) }; }, i);
const d0 = await need(1);
await p.evaluate(() => { document.querySelector('#cr-wms .wms-card[data-wi="1"] [data-wt="w"]').__same = 1; });
await type(p, C(1) + '[data-wt="w"]', '35x'); await type(p, C(1) + '[data-wt="h"]', '59');
await p.evaluate(() => { const s = document.querySelector('#cr-wms .wms-card[data-wi="1"] [data-wf="wf"]'); s.value = '1/2'; s.dispatchEvent(new Event('change', { bubbles: true })); });
const d1 = await need(1), dd = await data(p);
const dField = await p.evaluate(() => { const e = document.querySelector('#cr-wms .wms-card[data-wi="1"] [data-wt="w"]'); return { same: e.__same === 1, v: e.value, fs: parseFloat(getComputedStyle(e).fontSize) }; });
ok(d0.size && !d0.go && /3 windows are missing/.test(d0.warn) && !d1.size && /2 windows are missing/.test(d1.warn), 'D  "Needs size" sits on the card and clears as the size is typed; the bottom line recounts', { d0, d1 });
ok(dField.same && dField.v === '35' && dd.windows[1].w === '35' && dd.windows[1].wf === '1/2' && dd.windows[1].h === '59' && dField.fs >= 24, 'D  typing keeps the same field (no redraw), digits only, in a 24px number', { dField, w: dd.windows[1] });
const d2 = await need(0);
ok(d2.size && d2.go, 'D  an empty window shows both "Needs size" and "Pick one"', d2);

/* E */
const e0 = await nums(p);
await tap(p, C(1) + '[data-wk="floor"][data-wv="2"]'); await wait(120);
const e1 = await nums(p), ed = await data(p);
ok(e0.join() === '1-01,1-02,1-03' && e1.join() === '1-01,1-02,2-01' && ed.windows[1].floor === '2' && ed.windows[1].w === '35', 'E  the floor mover renumbers and keeps what was entered', { e0, e1 });
await tap(p, C(2) + '[data-wact="rm"]'); await wait(80);
const e2 = await p.evaluate(() => ({ n: document.querySelectorAll('#cr-wms .wms-card').length, t: document.querySelector('#cr-wms .wms-card[data-wi="2"] [data-wact="rm"]').textContent }));
await tap(p, C(2) + '[data-wact="rm"]'); await wait(120);
const e3 = await p.evaluate(() => document.querySelectorAll('#cr-wms .wms-card').length);
ok(e2.n === 3 && /again/i.test(e2.t) && e3 === 2, 'E  Remove asks twice, then removes that window', { e2, e3 });

/* F */
await tap(p, C(0) + '[data-wk="material"][data-wv="Fibrex"]'); await type(p, C(0) + '[data-wt="color_in"]', 'White'); await type(p, C(0) + '[data-wt="color_out"]', 'Black'); await type(p, C(0) + '[data-wt="grids"]', 'Colonial');
await type(p, C(0) + '[data-wt="room"]', 'Kitchen'); await tap(p, C(0) + '[data-wk="now"][data-wv="Double-hung"]');
await tap(p, '#cr-wms [data-wadd="1"]'); await wait(150);
const f = await p.evaluate(() => { const a = document.activeElement; const c = a && a.closest ? a.closest('.wms-card') : null; return { room: !!(a && a.classList.contains('wms-room')), wi: c ? c.getAttribute('data-wi') : null }; });
const fd = await data(p), fw = fd.windows[fd.windows.length - 1];
ok(f.room && f.wi === String(fd.windows.length - 1) && fw.material === 'Fibrex' && fw.color_in === 'White' && fw.color_out === 'Black' && fw.grids === 'Colonial' && fw.room === '' && fw.now === '' && fw.w === '', 'F  + 1st floor adds a card with Room focused and carries material, colors and grids only', { f, fw });
await tap(p, C(0) + '[data-wact="copy"]'); await wait(150);
const fc = await data(p);
ok(fc.windows.length === fd.windows.length + 1 && fc.windows[1].now === 'Double-hung' && fc.windows[1].room === '' && fc.windows[1].material === 'Fibrex', 'F  Copy to next window still copies the window without its room', fc.windows[1]);

/* G */
await p.evaluate(async () => { await window.CardinalWindowMeasure.flush(); }); await wait(300);
const g = await p.evaluate(() => { let s = null; try { s = JSON.parse(window.currentProject.checklist || '{}').win_measure || null; } catch (e) {}
  const keys = s && s.windows[0] ? Object.keys(s.windows[0]).sort().join(',') : '';
  let counted = null; try { counted = typeof fillWindowCounts === 'function' ? fillWindowCounts('<p>x</p>', window.currentProject, 'provia') : null; } catch (e) { counted = 'threw ' + e; }
  return { keys, n: s ? s.windows.length : 0, types: s ? s.windows.map(w => w.now) : [], top: s ? Object.keys(s).sort().join(',') : '', counted: typeof counted }; });
ok(g.keys === 'color_in,color_out,floor,glass,going,grids,h,hf,material,notes,now,room,same,side,w,wf' && g.types.indexOf('Slider (2-lite)') !== -1 && g.counted === 'string', 'G  the job stores the same window keys and values, and the agreement counter still reads it', g);

/* I */
await type(p, C(0) + '[data-wt="room"]', '"><img src=x onerror="window.__XSS__=1">');
await tap(p, C(0) + '[data-wk="side"][data-wv="F"]'); await wait(80);
const i1 = await p.evaluate(() => { const M = window.CardinalWindowMeasure, html = M.sheetHtml(window.currentProject, M.state().data); return { imgs: document.querySelectorAll('#cr-wms img').length, xss: window.__XSS__ || 0, raw: /<img src=x/.test(html), nums: /1-01/.test(html) && /2-01/.test(html), size: /<b>35 1\/2<\/b> × <b>59<\/b>/.test(html), money: /\$/.test(html) }; });
ok(i1.imgs === 0 && !i1.xss && !i1.raw && i1.nums && i1.size && !i1.money, 'I  the printed sheet keeps its numbers and sizes, has no money, and hostile text is escaped', i1);

/* H */
var hRun, good, h1;
hRun = async (pg) => pg.evaluate(() => {
  const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const root = document.getElementById('cr-wms'); if (!root || !root.querySelector('.wms-t')) return null;
  /* a borderless input inside a boxed label is tapped through its box */
  const box = x => x.closest('label.wms-f,label.wms-in') || x;
  const small = [...root.querySelectorAll('button,input,select,textarea')].filter(x => x.getClientRects().length).map(x => { const r = box(x).getBoundingClientRect(); return { c: x.className || x.tagName, t: (x.textContent || '').slice(0, 14), h: Math.round(r.height), w: Math.round(r.width) }; }).filter(r => r.h < 44 || r.w < 44);
  const tiny = [...root.querySelectorAll('*')].filter(x => x.getClientRects().length && [...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(x => ({ c: x.className || x.tagName, f: parseFloat(getComputedStyle(x).fontSize) })).filter(x => x.f < 11);
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(b)) return b; } return 'rgb(0, 0, 0)'; };
  const inks = ['.wms-lab > span', '.wms-lab i', '.wms-rule', '.wms-state', '.wms-who', 'h4', '.wms-floor', '.wms-t[aria-pressed="false"]', '.wms-t[aria-pressed="true"]', '.wms-seg button[aria-pressed="false"]', '.wms-sz small', '.wms-in small', '.wms-f small', '.wms-need', '.wms-btn.warn', '.wms-no', '.wms-warn']
    .map(s => { const el = root.querySelector(s); return el ? { s, r: +ratio(getComputedStyle(el).color, bgOf(el)).toFixed(2) } : { s, r: 0 }; });
  const over = [...root.querySelectorAll('.wms-t,.wms-seg button')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent);
  return { small, tiny, inks, over, wide: root.scrollWidth > root.clientWidth + 1 };
});
good = h => !!h && h.small.length === 0 && h.tiny.length === 0 && h.inks.every(x => x.r >= 4.5) && h.over.length === 0 && !h.wide;
h1 = await hRun(p);
ok(good(h1), 'H  dark: 44px targets, nothing under 11px, inks at 4.5:1 or better, no label cut off at 390px', h1 && { small: h1.small, tiny: h1.tiny, low: h1.inks.filter(x => x.r < 4.5), over: h1.over, wide: h1.wide });
} catch (e) { ok(false, 'the gate could not drive this build (no card layout?)', String(e).slice(0, 160)); }
ok(errs.length === 0, 'no page errors', errs);

try {
const L = await boot('rb-light');
await openJob(L.p, 'p1'); await tap(L.p, '#pWinMeasureBtn'); await wait(300);
await tap(L.p, '#cr-wms [data-wadd="1"]'); await wait(150);
await tap(L.p, '#cr-wms .wms-card [data-wk="now"][data-wv="Bay"]'); await wait(80);
const h2 = await hRun(L.p);
const lightOn = await L.p.evaluate(() => document.documentElement.getAttribute('data-theme'));
ok(lightOn === 'rb-light' && good(h2), 'H  light: 44px targets, nothing under 11px, inks at 4.5:1 or better', h2 && { lightOn, small: h2.small, tiny: h2.tiny, low: h2.inks.filter(x => x.r < 4.5), over: h2.over });
ok(L.errs.length === 0, 'no page errors in light', L.errs);
} catch (e) { ok(false, 'the light pass could not drive this build', String(e).slice(0, 160)); }

await browser.close();
console.log(`GATE 1518 ${fail ? 'RED' : 'GREEN'} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
