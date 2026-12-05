/* render_1518.mjs — Inventory (1518: full + opened, the Production amber) in REAL Chromium, booted from the real index.html through
   e2e_mock_supa.js, at a phone width (390px), in Dark, Light and Sun. Made-up data only.

   Walks the screens a person sees: the list, an item, Take out (full + opened, with the job
   list), Return (both boxes filled), the new-item form, Activity and Print stickers.
   A text on a GRADIENT (the amber action, the selected chip) is measured against EVERY stop
   of the gradient and the worst one counts: backgroundColor alone would read the dark page
   behind it and fail dark ink that is in fact on amber. On every visible text node inside #cr-stk:
     · contrast against the composited ground (4.5:1 body, 3.0:1 large / bold >= 14px)
     · the 11px type floor
     · the 44px tap-target floor for every button and link
     · no sideways scroll
   and saves screenshots for Theo's eyes, which are the real gate on colour.

   Usage: node render_1518.mjs <index.html> <outdir>
   Env:   PW_CORE = path to playwright-core, PW_CHROMIUM = chrome executable (both optional)
   Exit 1 on any failure. Pointed at 1503 it reports RED ("nothing to measure"), not a crash. */
import { createRequire } from 'module';
import { readFileSync, mkdirSync } from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
let chromium;
for (const p of [process.env.PW_CORE, 'playwright', 'playwright-core'].filter(Boolean)) { try { chromium = require(p).chromium; break; } catch (e) {} }
if (!chromium) { console.log('FAIL playwright not found (set PW_CORE)'); process.exit(1); }

const APP = process.argv[2] || 'index.html';
const OUT = process.argv[3] || '.';
mkdirSync(OUT, { recursive: true });
const MOCK = readFileSync(new URL('./e2e_mock_supa.js', import.meta.url), 'utf8');
const APP_HTML = readFileSync(APP, 'utf8');
const ME = 'theo@cardinalrenovations.net';
const ago = m => new Date(Date.now() - m * 60000).toISOString();
const I = n => '1111111' + n + '-1111-4111-8111-111111111111';
const SEED = {
  team_profiles: [{ email: ME, name: 'Test Owner', title: 'Admin', role: 'admin' }],
  inventory_items: [
    { id: I(1), name: 'Shingles \u2013 Onyx Black', category: 'roofing', unit: 'bundle', on_hand: 34, opened: 3, reorder_at: 10, location: 'B2', unit_cost: 32.5, sku: '10442', notes: 'Duration, 3 bundles a square', archived: false },
    { id: I(2), name: 'Ice & water shield', category: 'roofing', unit: 'roll', on_hand: 3, opened: 1, reorder_at: 4, location: 'A1', archived: false },
    { id: I(3), name: 'Synthetic underlayment', category: 'roofing', unit: 'roll', on_hand: 12, reorder_at: 4, location: 'A2', archived: false },
    { id: I(4), name: 'Coil nails 1-1/4 in', category: 'tools', unit: 'box', on_hand: -2, reorder_at: 3, location: 'C3', archived: false },
    { id: I(5), name: 'Gutter coil \u2013 white', category: 'gutters', unit: 'coil', on_hand: 6, reorder_at: 2, location: 'D1', archived: false },
    { id: I(6), name: 'Drip edge, 10 ft', category: 'roofing', unit: 'piece', on_hand: 48, reorder_at: 20, location: 'Back wall', archived: false }],
  inventory_moves: [
    { id: 'm1', item_id: I(1), kind: 'count', cond: 'full', qty: 40, delta: 40, on_hand_after: 40, opened_after: 0, note: 'Starting count', created_by: ME, created_at: ago(3000) },
    { id: 'm2', item_id: I(1), kind: 'out', cond: 'full', qty: 6, delta: -6, on_hand_after: 34, opened_after: 0, job_label: 'Sample \u2013 12 Elm St', created_by: ME, created_at: ago(90) },
    { id: 'm4', item_id: I(1), kind: 'return', cond: 'opened', qty: 3, delta: 3, on_hand_after: 34, opened_after: 3, job_label: 'Sample \u2013 12 Elm St', created_by: ME, created_at: ago(50) },
    { id: 'm3', item_id: I(2), kind: 'out', cond: 'full', qty: 2, delta: -2, on_hand_after: 3, opened_after: 1, job_label: 'Example \u2013 4 Oak Ave', note: 'Valleys', created_by: ME, created_at: ago(30) }],
  projects: [
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'Pat Sample', street: '12 Elm St', stage: 'Scheduled', updated_at: ago(500) },
    { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', name: 'Lee Example', street: '4 Oak Ave', stage: 'Approved', updated_at: ago(900) },
    { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', name: 'Sam Test', street: '88 Long Street Northwest Extension', stage: 'Lead', updated_at: ago(60) }],
  punch_items: [], inspection_reports: [], estimates: [], contracts: [], crew_work_orders: [], appointments: []
};
const exe = process.env.PW_CHROMIUM;
const browser = await chromium.launch(Object.assign({ args: ['--no-sandbox'] }, exe ? { executablePath: exe } : {}));
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e && e.message || e)));
await page.route('**/*', async r => {
  const u = r.request().url(), t = r.request().resourceType();
  if (u === 'https://app.cardinalroster.com/') return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: APP_HTML });
  if (u.includes('@supabase/supabase-js')) return r.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
  if (u.startsWith('https://app.cardinalroster.com/api/')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  if (t === 'image' || t === 'font' || t === 'media' || t === 'stylesheet') return r.abort();
  if (u.startsWith('https://app.cardinalroster.com/')) return r.fulfill({ status: 200, body: '' });
  return r.abort();
});
await page.addInitScript(s => { window.__SEED__ = s; }, SEED);
await page.addInitScript(MOCK);
await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);

let fails = 0, passes = 0;
const check = (l, ok, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 700) : '')); ok ? passes++ : fails++; };

async function measure(label) {
  return await page.evaluate((label) => {
    const host = document.getElementById('cr-stk');
    const px = s => (String(s).match(/[\d.]+/g) || []).map(Number);
    const parse = c => { const n = px(c); return n.length >= 3 ? { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 } : null; };
    const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const L = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
    function ground(el) {
      const layers = [];
      for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
      let g = { r: 255, g: 255, b: 255, a: 1 };
      for (let i = layers.length - 1; i >= 0; i--) g = over(layers[i], g);
      return g;
    }
    /* the nearest gradient between the text and the first opaque colour: its stops */
    function stops(el) {
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e), bi = cs.backgroundImage;
        if (bi && bi.indexOf('gradient') !== -1) return (bi.match(/rgba?\([^)]*\)/g) || []).map(parse).filter(Boolean);
        const c = parse(cs.backgroundColor); if (c && c.a >= 1) return null;
      }
      return null;
    }
    const bad = [], small = [], taps = [];
    let n = 0;
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const tn = walker.currentNode; if (!tn.nodeValue.trim()) continue;
      const el = tn.parentElement; if (!el || seen.has(el) || el.closest('datalist, option')) continue; seen.add(el);
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const fg = parse(cs.webkitTextFillColor && cs.webkitTextFillColor !== 'rgba(0, 0, 0, 0)' ? cs.webkitTextFillColor : cs.color);
      if (!fg) continue;
      const st = stops(el);
      const grounds = st && st.length ? st.map(c => c.a < 1 ? over(c, ground(el)) : c) : [ground(el)];
      let ratio = 99, bg = grounds[0];
      for (const gd of grounds) {
        const ink = fg.a < 1 ? over(fg, gd) : fg;
        const a = L(ink), b = L(gd), r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (r < ratio) { ratio = r; bg = gd; }
      }
      const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
      const large = size >= 18.66 || (size >= 14 && weight >= 700);
      const floor = large ? 3 : 4.5; n++;
      if (ratio < floor) bad.push(label + ': "' + tn.nodeValue.trim().slice(0, 40) + '" ' + ratio.toFixed(2) + ':1 < ' + floor + ' (' + cs.color + ' on rgb(' + [bg.r, bg.g, bg.b].map(Math.round) + '))');
      if (size < 11) small.push(label + ': "' + tn.nodeValue.trim().slice(0, 30) + '" ' + size + 'px');
    }
    host.querySelectorAll('button, a, input, select, textarea').forEach(el => {
      const r = el.getBoundingClientRect(); if (!r.width) return;
      if (el.type === 'file') return;   /* the photo input is an invisible cover over its 44px button */
      if (r.height < 44 || (r.width < 44 && el.tagName !== 'INPUT' && el.tagName !== 'SELECT' && el.tagName !== 'TEXTAREA'))
        taps.push(label + ': ' + el.tagName + '.' + (el.className || '') + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    const hw = host.scrollWidth;
    return { n, bad, small, taps, overflowX: hw > host.clientWidth + 1 ? hw + ' > ' + host.clientWidth : '' };
  }, label);
}
async function setTheme(th) {
  await page.evaluate(th => { window.CardinalRBTheme.setMode(th); }, th);
  await page.waitForTimeout(150);
}
async function themeNow() { return page.evaluate(() => (document.documentElement.getAttribute('data-theme') || 'dark') + (document.documentElement.hasAttribute('data-cr-sun') ? '+sun' : '')); }
const shot = async name => page.screenshot({ path: path.join(OUT, name + '.png') });
const tap = sel => page.evaluate(sel => { const e = document.querySelector('#cr-stk ' + sel); if (e) e.click(); return !!e; }, sel);

const opened = await page.evaluate(async () => { if (!window.CardinalInventory) return 'no module'; window.CardinalInventory.open(); return 'ok'; });
check('the module exists and opens', opened === 'ok', opened);
if (opened !== 'ok') {   /* BUG_CLASSES 37: on the control tree, report RED instead of crashing on a missing node */
  await browser.close();
  console.log(`\nrender_1518: ${passes} pass, ${fails} fail — RED (nothing to measure)`);
  process.exit(1);
}
await page.waitForTimeout(700);
const rows = await page.evaluate(() => document.querySelectorAll('#cr-stk .skrow').length);
check('the list renders the 6 seeded items', rows === 6, rows);
/* the states, each reached the way a person reaches it */
const STATES = [
  ['list',     async () => { await page.evaluate(() => { window.CardinalInventory.close(false); window.CardinalInventory.open(); }); await page.waitForTimeout(500); }],
  ['item',     async () => { await tap('.skrow[data-open="' + I(1) + '"]'); await page.waitForTimeout(400); }],
  ['takeout',  async () => { await tap('[data-move="out"]'); await page.waitForTimeout(400);
                             await page.evaluate(() => { const q = document.querySelector('#cr-stk [data-qty="full"]'); q.value = '40'; q.dispatchEvent(new Event('input', { bubbles: true })); });
                             await tap('.skjob[data-job]'); await page.waitForTimeout(150); }],
  ['return',   async () => { await tap('[data-kind="return"]'); await page.waitForTimeout(250);
                             await page.evaluate(() => { for (const [k, v] of [['full', '2'], ['opened', '1']]) { const q = document.querySelector('#cr-stk [data-qty="' + k + '"]'); q.value = v; q.dispatchEvent(new Event('input', { bubbles: true })); } });
                             await page.waitForTimeout(150); }],
  ['form',     async () => { await page.evaluate(() => { window.CardinalInventory.close(false); window.CardinalInventory.open(); }); await page.waitForTimeout(500);
                             await tap('[data-act="add"]'); await page.waitForTimeout(250); }],
  ['activity', async () => { await tap('[data-act="back"]'); await page.waitForTimeout(250); await tap('[data-act="log"]'); await page.waitForTimeout(400); }],
  ['stickers', async () => { await tap('[data-act="back"]'); await page.waitForTimeout(250); await tap('[data-act="labels"]'); await page.waitForTimeout(250); }]
];
const WANT = { dark: 'dark', light: 'rb-light', sun: 'rb-light+sun' };
for (const th of ['dark', 'light', 'sun']) {
  await setTheme(th);
  check(`${th}: the theme is really on`, (await themeNow()) === WANT[th], await themeNow());
  for (const [name, go] of STATES) {
    await go();
    const there = await page.evaluate(n => {
      const h = document.getElementById('cr-stk');
      const SEL = { list: '[data-q]', item: '.skbig .skopn', takeout: '[data-qty="opened"]', 'return': '[data-kind="return"].on', form: '[data-f="startopen"]',
        activity: '[data-lk]', stickers: '[data-act="printlabels"]' };
      return !!(h && h.classList.contains('open') && SEL[n] && h.querySelector(SEL[n]));
    }, name);
    check(`${th} ${name}: reached`, there);
    await page.evaluate(() => { document.getElementById('cr-stk').scrollTop = 0; });
    await shot('inventory_' + name + '_' + th);
    const m = await measure(th + ' ' + name);
    check(`${th} ${name}: every text clears its contrast floor (${m.n} text runs)`, m.n > 4 && !m.bad.length, m.bad.join(' | '));
    check(`${th} ${name}: nothing under 11px`, !m.small.length, m.small.join(' | '));
    check(`${th} ${name}: every control is at least 44px`, !m.taps.length, m.taps.join(' | '));
    check(`${th} ${name}: no sideways scroll at 390px`, !m.overflowX, m.overflowX);
  }
}
await setTheme('dark');
await page.evaluate(() => window.CardinalInventory.close(false));
check('no page errors while driving it', !errors.length, errors.join(' | '));
await browser.close();
console.log(`\nrender_1518: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}`);
process.exit(fails ? 1 : 0);
