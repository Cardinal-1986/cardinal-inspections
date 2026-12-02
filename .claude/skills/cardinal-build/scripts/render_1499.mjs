/* render_1499.mjs (from render_1499) — Team Chat in REAL Chromium, booted from the real index.html through
   e2e_mock_supa.js, at a phone width, in BOTH themes. Made-up names only.

   Measures, on every visible text node inside #cr-rdx (list, detail and form):
     · contrast against the composited ground (4.5:1 body, 3.0:1 large / bold >= 14px)
     · the 11px type floor
     · the 44px tap-target floor for every button and link
   and saves screenshots for Theo's eyes, which are the real gate on colour.

   Usage: node render_1499.mjs <index.html> <outdir>
   Env:   PW_CORE = path to playwright-core, PW_CHROMIUM = chrome executable (both optional)
   Exit 1 on any failure. */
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
const now = new Date().toISOString();
const ME = 'theo@cardinalrenovations.net';
const ago = m => new Date(Date.now() - m * 60000).toISOString();
const SEED = {
  team_profiles: [{ email: ME, name: 'Test Owner', title: 'Admin', role: 'admin' },
                  { email: 'rep@cardinalrenovations.net', name: 'Pat Sample', title: 'Sales', role: 'sales' },
                  { email: 'crew@cardinalrenovations.net', name: 'Lee Example', title: 'Production', role: 'production' }],
  team_messages: [
    { id: 'm1', channel: 'team', body: 'Morning all. Dumpster is at the yard by 8.', created_by: 'rep@cardinalrenovations.net', created_at: ago(1500), deleted: false },
    { id: 'm2', channel: 'team', body: 'Thanks @lee. The sample truck is back too.', created_by: ME, created_at: ago(1440), deleted: false },
    { id: 'm3', channel: 'team', body: 'Heads up: rain tomorrow after 2 PM, plan tear-offs early.', created_by: 'crew@cardinalrenovations.net', created_at: ago(30), deleted: false },
    { id: 'm4', channel: 'team', body: 'A long message to check wrapping: ' + 'measure twice, cut once. '.repeat(6), created_by: 'rep@cardinalrenovations.net', created_at: ago(12), deleted: false },
    { id: 'm5', channel: 'help', body: 'How do I add a photo to a punch-out?', created_by: 'rep@cardinalrenovations.net', created_at: ago(50), deleted: false },
    { id: 'm6', channel: 'help', body: 'Open the card, tap a photo slot, then Take photo.', created_by: ME, created_at: ago(45), deleted: false },
    { id: 'm7', channel: 'ideas', body: 'A button to text the client from the job page.', created_by: 'crew@cardinalrenovations.net', created_at: ago(200), deleted: false }],
  projects: [], punch_items: [], inspection_reports: [], estimates: [], contracts: [], crew_work_orders: [], appointments: []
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
const check = (l, ok, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 600) : '')); ok ? passes++ : fails++; };

async function measure(label) {
  return await page.evaluate((label) => {
    const host = document.getElementById('cr-tchat');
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
    const bad = [], small = [], taps = [];
    let n = 0;
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const tn = walker.currentNode; if (!tn.nodeValue.trim()) continue;
      const el = tn.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const fg = parse(cs.webkitTextFillColor && cs.webkitTextFillColor !== 'rgba(0, 0, 0, 0)' ? cs.webkitTextFillColor : cs.color);
      if (!fg) continue;
      const bg = ground(el); const ink = fg.a < 1 ? over(fg, bg) : fg;
      const a = L(ink), b = L(bg); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
      const large = size >= 18.66 || (size >= 14 && weight >= 700);
      const floor = large ? 3 : 4.5; n++;
      if (ratio < floor) bad.push(label + ': "' + tn.nodeValue.trim().slice(0, 40) + '" ' + ratio.toFixed(2) + ':1 < ' + floor + ' (' + cs.color + ' on rgb(' + [bg.r, bg.g, bg.b].map(Math.round) + '))');
      if (size < 11) small.push(label + ': "' + tn.nodeValue.trim().slice(0, 30) + '" ' + size + 'px');
    }
    host.querySelectorAll('button, a, input, select, textarea').forEach(el => {
      const r = el.getBoundingClientRect(); if (!r.width) return;
      if (r.height < 44 || (r.width < 44 && el.tagName !== 'INPUT' && el.tagName !== 'SELECT' && el.tagName !== 'TEXTAREA'))
        taps.push(label + ': ' + el.tagName + '.' + (el.className || '') + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    const sw = document.documentElement.scrollWidth, hw = host.scrollWidth;
    return { n, bad, small, taps, overflowX: hw > host.clientWidth + 1 ? hw + ' > ' + host.clientWidth : '' , sw };
  }, label);
}
/* Through the app's OWN setting (CardinalRBTheme.setMode), never by writing data-theme:
   the first version wrote the attribute and the app's theme apply() put the stored
   choice back on the next tap, so the "light" detail and form shots were dark. */
async function setTheme(th) {
  const got = await page.evaluate(th => { window.CardinalRBTheme.setMode(th); return document.documentElement.getAttribute('data-theme') || 'dark'; }, th);
  await page.waitForTimeout(150);
  return got;
}
async function themeNow() { return page.evaluate(() => (document.documentElement.getAttribute('data-theme') || 'dark') + (document.documentElement.hasAttribute('data-cr-sun') ? '+sun' : '')); }
const shot = async name => page.screenshot({ path: path.join(OUT, name + '.png') });

const opened = await page.evaluate(async () => { if (!window.CardinalTeamChat) return 'no module'; window.CardinalTeamChat.open('team'); return 'ok'; });
check('the module exists and opens', opened === 'ok', opened);
if (opened !== 'ok') {   /* BUG_CLASSES 37: on the control tree, report RED instead of crashing on a missing node */
  await browser.close();
  console.log(`\nrender_1499: ${passes} pass, ${fails} fail — RED (nothing to measure)`);
  process.exit(1);
}
await page.waitForTimeout(900);
/* 1501: the strip scrolls sideways, so "no sideways scroll" on the page never saw a cut-off third tab.
   The Mac's live check did ("Make the app bette..." at 390px). Every tab must fit at iPhone widths. */
for (const w of [390, 375]) {
  await page.setViewportSize({ width: w, height: 844 });
  await page.waitForTimeout(200);
  const fit = await page.evaluate(() => { const s = document.querySelector('#cr-tchat .tctabs');
    return { sw: s.scrollWidth, cw: s.clientWidth, labels: [...s.querySelectorAll('.tctab')].map(t => t.textContent.trim()) }; });
  check(`at ${w}px all three tabs fit without scrolling the strip`, fit.labels.length === 3 && fit.sw <= fit.cw + 1, JSON.stringify(fit));
  /* the worst case: "99+" on both other tabs. The badges must stay on screen and not push a tab out. */
  const worst = await page.evaluate(() => {
    const s = document.querySelector('#cr-tchat .tctabs');
    const saved = [...s.querySelectorAll('.tcn')].map(b => [b, b.textContent]);
    s.querySelectorAll('.tcn').forEach(b => { b.textContent = '99+'; });
    const tabs = [...s.querySelectorAll('.tctab')].map(t => { const r = t.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.height)]; });
    const badges = [...s.querySelectorAll('.tcn')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.top)]; });
    const out = { sw: s.scrollWidth, cw: s.clientWidth, vw: window.innerWidth, tabs, badges };
    saved.forEach(([b, t]) => { b.textContent = t; });
    return out;
  });
  check(`at ${w}px with "99+" badges every tab and badge stays on screen, tabs >= 44px tall`,
    worst.badges.length >= 2 && worst.sw <= worst.cw + 1 && worst.tabs.every(t => t[0] >= 0 && t[1] <= worst.vw && t[2] >= 44) &&
    worst.badges.every(b => b[0] >= 0 && b[1] <= worst.vw && b[2] >= 0), JSON.stringify(worst));
}
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(200);
const n0 = await page.evaluate(() => document.querySelectorAll('#cr-tchat .tcmsg').length);
check('the Team tab renders its 4 seeded messages', n0 === 4, n0);
const geo = await page.evaluate(() => {
  const h = document.getElementById('cr-tchat'), th = h.querySelector('.tcthread'), cp = h.querySelector('.tccomp');
  const r = cp.getBoundingClientRect();
  return { thScroll: getComputedStyle(th).overflowY, compBottom: Math.round(r.bottom), vh: window.innerHeight, mine: !!h.querySelector('.tcmsg.mine'),
           mineRight: (() => { const b = h.querySelector('.tcmsg.mine .tcbub'); return b ? Math.round(window.innerWidth - b.getBoundingClientRect().right) : -1; })() };
});
check('the composer sits on the bottom edge and the thread scrolls on its own', geo.thScroll === 'auto' && Math.abs(geo.compBottom - geo.vh) <= 1, JSON.stringify(geo));
check('your own message is on the right', geo.mine && geo.mineRight >= 0 && geo.mineRight <= 24, JSON.stringify(geo));
const WANT = { dark: 'dark', light: 'rb-light', sun: 'rb-light+sun' };
for (const th of ['dark', 'light', 'sun']) {
  await setTheme(th);
  check(`${th}: the theme is really on`, (await themeNow()) === WANT[th], await themeNow());
  for (const ch of ['team', 'help', 'ideas']) {
    await page.evaluate(ch => { const t = document.querySelector('#cr-tchat .tctab[data-ch="' + ch + '"]'); if (t && !t.classList.contains('on')) t.click(); }, ch);
    await page.waitForTimeout(250);
    if (ch === 'team') {   /* show the Will-notify line in the shot */
      await page.evaluate(() => { const b = document.querySelector('#cr-tchat [data-box]'); b.value = 'Thanks @curtis, see you at the yard'; b.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.waitForTimeout(80);
    }
    await shot('teamchat_' + ch + '_' + th);
    const m = await measure(th + ' ' + ch);
    check(`${th} ${ch}: every text clears its contrast floor (${m.n} text runs)`, m.n > 5 && !m.bad.length, m.bad.join(' | '));
    check(`${th} ${ch}: nothing under 11px`, !m.small.length, m.small.join(' | '));
    check(`${th} ${ch}: every control is at least 44px`, !m.taps.length, m.taps.join(' | '));
    check(`${th} ${ch}: no sideways scroll at 390px`, !m.overflowX, m.overflowX);
    if (ch === 'team') await page.evaluate(() => { const b = document.querySelector('#cr-tchat [data-box]'); b.value = ''; b.dispatchEvent(new Event('input', { bubbles: true })); });
  }
}
await setTheme('dark');
check('no page errors while driving it', !errors.length, errors.join(' | '));
await browser.close();
console.log(`\nrender_1499: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}`);
process.exit(fails ? 1 : 0);
