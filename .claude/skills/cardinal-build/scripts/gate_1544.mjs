// gate_1544.mjs — the window measure sheet: Wincore, a 3rd floor, "what's there now" (colour, grids, glass), and a
// reader that keeps keys it does not know. Runs the file's OWN <script id="cr-wms-script"> in Chromium against a
// recording patchProjectCk. Made-up client and sizes only.
// Usage: node gate_1544.mjs [index.html]   (the 1543 file is the negative control: it must go RED, not crash)
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || new URL('../../../../index.html', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const html = fs.readFileSync(file, 'utf8'), i0 = html.indexOf('<script id="cr-wms-script">'), i1 = html.indexOf('</script>', i0);
let fails = 0, n = 0;
const ok = (c, what, d) => { n++; if (!c) fails++; let s = ''; if (!c && d !== undefined) { try { s = ' — ' + JSON.stringify(d).slice(0, 700); } catch (e) {} } console.log((c ? 'PASS ' : 'FAIL ') + what + s); };
const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 300) + ')'); } };
if (i0 < 0) { console.log('FAIL no cr-wms-script'); process.exit(1); }
const code = html.slice(i0 + '<script id="cr-wms-script">'.length, i1);
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(2); }, 90000).unref();

/* an old sheet, written before 1544: no new keys; plus one window from a newer writer carrying keys this screen may not know */
const OLDW = { floor: '2', room: 'Bedroom', side: 'F', now: 'Double-hung', going: '', same: true, material: 'Vinyl', color_in: 'White', color_out: 'White', w: '30', wf: '', h: '54', hf: '', glass: ['Tempered'], grids: 'None', notes: 'Old note' };
const SHEET = { brand: 'ProVia', job: 'Replacement', rep: 'Test Rep', date: '2026-12-01', notes: '', windows: [
  { floor: '1', room: 'Kitchen', side: 'B', now: 'Casement', going: 'Awning', same: false, material: '', color_in: '', color_out: '', w: '35', wf: '1/2', h: '47', hf: '', glass: [], grids: '', notes: '' },
  OLDW,
  { floor: '3', room: 'Attic', now: 'Picture', same: true, w: '20', h: '30', color_now: 'Almond', grids_now: 'Yes', glass_now: 'Obscure', perch_id: 'w-test-1' },
  { floor: 'B', room: 'Laundry', now: 'Hopper', same: true, w: '32', h: '16' },
  { floor: 'X', room: 'Odd', now: 'Other', same: true } ] };

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const pg = await browser.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.setContent('<button id="pWinMeasureBtn"></button><div id="cr-wms" hidden></div>');
await pg.evaluate(([code, sheet]) => {
  window.currentProject = { id: 'p1', name: 'Test Client', street: '1 Test St', checklist: JSON.stringify({ win_measure: sheet }) };
  window.parseCkAll = (p) => JSON.parse(p.checklist || '{}');
  window.__saves = []; window.patchProjectCk = (p, o) => { window.__saves.push(JSON.parse(JSON.stringify(o))); return Promise.resolve(); };
  (0, eval)(code);
  window.CardinalWindowMeasure.toggle();
}, [code, SHEET]);
const st = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.CardinalWindowMeasure.state().data)));
const flush = () => pg.evaluate(() => window.CardinalWindowMeasure.flush());
const lastSave = () => pg.evaluate(() => window.__saves[window.__saves.length - 1].win_measure);
const openCard = (room) => pg.evaluate((room) => { const c = [...document.querySelectorAll('#cr-wms .wms-card')].find(c => c.querySelector('.wms-sumt b').textContent.indexOf(room) === 0); c.querySelector('.wms-sum').click(); }, room);

await T('reading', async () => {
  const d = await st(), W = d.windows;
  ok(W.length === 5, 'all five windows load', W.length);
  ok(['floor', 'room', 'side', 'now', 'going', 'same', 'material', 'color_in', 'color_out', 'w', 'wf', 'h', 'hf', 'glass', 'grids', 'notes'].every(k => JSON.stringify(W[1][k]) === JSON.stringify(OLDW[k])), 'an old window loads with every field it had, unchanged', W[1]);
  ok(W[1].color_now === '' && W[1].grids_now === '' && W[1].glass_now === '', 'an old window gets the new "now" fields blank', W[1]);
  ok(W[2].floor === '3', 'a 3rd-floor window stays on the 3rd floor (it used to become 1st)', W[2].floor);
  ok(W[2].perch_id === 'w-test-1' && W[2].color_now === 'Almond' && W[2].grids_now === 'Yes' && W[2].glass_now === 'Obscure', 'keys the screen did not write are kept, known or not', W[2]);
  ok(W[4].floor === '1', 'a floor it does not know still falls back to the 1st, as before', W[4].floor);
});
await T('the screen', async () => {
  const heads = await pg.evaluate(() => [...document.querySelectorAll('#cr-wms .wms-floor')].map(e => e.textContent));
  ok(JSON.stringify(heads) === JSON.stringify(['1st floor · 2', '2nd floor · 1', '3rd floor · 1', 'Basement · 1']), 'floors in order: 1st, 2nd, 3rd, basement', heads);
  const nos = await pg.evaluate(() => [...document.querySelectorAll('#cr-wms .wms-no')].map(e => e.textContent));
  ok(nos.includes('3-01') && nos.indexOf('3-01') > nos.indexOf('2-01') && nos.indexOf('3-01') < nos.indexOf('B-01'), 'the 3rd-floor window is numbered 3-01, after the 2nd and before the basement', nos);
  const adds = await pg.evaluate(() => [...document.querySelectorAll('#cr-wms [data-wadd]')].map(e => e.getAttribute('data-wadd')));
  ok(JSON.stringify(adds) === '["1","2","3","B"]', 'a "+ 3rd floor window" button', adds);
  const brands = await pg.evaluate(() => [...document.querySelectorAll('#cr-wms [data-wk="brand"]')].map(e => e.dataset.wv + ':' + e.getAttribute('aria-pressed')));
  ok(JSON.stringify(brands) === '["Andersen:false","ProVia:true","Wincore:false"]', 'Brand: Andersen, ProVia, Wincore (ProVia lit, as saved)', brands);
  await pg.click('#cr-wms [data-wk="brand"][data-wv="Wincore"]'); await flush();
  ok((await lastSave()).brand === 'Wincore' && await pg.evaluate(() => document.querySelector('#cr-wms [data-wk="brand"][data-wv="Wincore"]').getAttribute('aria-pressed')) === 'true', 'Wincore is picked, lit and saved like the other two');
});
await T('what is there now', async () => {
  await openCard('Bedroom');
  ok(await pg.locator('#cr-wms [data-wt="color_now"]').count() === 1 && await pg.locator('#cr-wms [data-wk="grids_now"]').count() === 2 && await pg.locator('#cr-wms [data-wk="glass_now"]').count() === 2, 'an open window has Color now, Grids now (Yes/No) and Glass now (Clear/Obscure)');
  await pg.fill('#cr-wms [data-wt="color_now"]', 'Bronze');
  await pg.click('#cr-wms [data-wk="grids_now"][data-wv="No"]'); await pg.click('#cr-wms [data-wk="glass_now"][data-wv="Clear"]');
  await pg.click('#cr-wms [data-wk="floor"][data-wv="3"]');
  await flush();
  const W = (await lastSave()).windows, b = W[1];
  ok(b.color_now === 'Bronze' && b.grids_now === 'No' && b.glass_now === 'Clear' && b.floor === '3', 'typed and tapped values are saved in color_now, grids_now, glass_now; the floor switch has a 3rd', b);
  ok(W[2].perch_id === 'w-test-1', 'saving keeps the other window\'s unknown key');
  await pg.click('#cr-wms [data-wk="glass_now"][data-wv="Clear"]'); await flush();
  ok((await lastSave()).windows[1].glass_now === '', 'tapping a lit chip clears it');
});
await T('the printed sheet', async () => {
  const sh = await pg.evaluate(() => window.CardinalWindowMeasure.sheetHtml(window.currentProject, window.CardinalWindowMeasure.state().data));
  ok(/<td>Picture<br><i>Almond, grids, obscure glass<\/i><\/td>/.test(sh), 'the print shows what is there now under the type', (sh.match(/<td>Picture[^]{0,80}/) || [''])[0]);
  ok(/<td>Double-hung<br><i>Bronze, no grids<\/i><\/td>/.test(sh), 'and only what was filled in', (sh.match(/<td>Double-hung[^]{0,80}/) || [''])[0]);
  ok(/<td class="no">3-01<\/td>/.test(sh) && /<td class="no">3-02<\/td>/.test(sh) && sh.indexOf('3-01') < sh.indexOf('B-01'), 'the print numbers 3rd-floor windows 3-0N, before the basement');
  ok(/then the 3rd; basement \(B\) last/.test(sh) && /<small>Brand<\/small>Wincore/.test(sh), 'its rule line names the 3rd floor; the brand prints Wincore');
});
ok(errs.length === 0, 'no page errors', errs);
await browser.close();
console.log(fails ? 'RED: ' + fails + ' of ' + n + ' failed' : 'GREEN: all ' + n + ' passed');
process.exit(fails ? 1 : 0);
