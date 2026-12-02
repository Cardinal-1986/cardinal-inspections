/* render_1498.mjs — Street View covers in REAL Chromium, booted from the real index.html through
   e2e_mock_supa.js, at 390px, in Dark and Light.

   Google is faked by default: Street View answers with a stand-in photo for one address and 404
   ("no imagery") for the other, so the satellite fallback is exercised too. With SV_KEY set, the
   real key is served from /api/config and Google is called for real (preview mode).

   Measures: the banner shows, fills the width, is no taller than 260px and sits first in the
   header; its tag clears 4.5:1; the card tile photo covers the 46px tile; an older lead shows no
   banner and keeps its letter; no sideways scroll; no page errors. Saves screenshots.

   Usage: node render_1498.mjs <index.html> <outdir>
   Env:   PW_CORE, PW_CHROMIUM (optional), SV_KEY (optional: live Google) */
import { createRequire } from 'module';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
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
const REPO = new URL('../../../../', import.meta.url);
const PHOTO = readFileSync(new URL('wm-home.jpeg', REPO));
const SAT = readFileSync(new URL('icon-512.png', REPO));
const LIVE = !!process.env.SV_KEY;
const ME = 'theo@cardinalrenovations.net';
/* Public places only (the office, a museum) - never a client's house. */
const A1 = '5735 Webster St, Dayton, OH 45414';
const A2 = '456 Belmonte Park N, Dayton, OH 45405';
const SEED = {
  team_profiles: [{ email: ME, name: 'Theo Test', title: 'Admin', role: 'admin' }],
  projects: [
    { id: 'p1', name: 'Pat Sample', address: A1, phone: '555-010-1000', stage: 'Lead', created_by: ME, created_at: '2026-11-28T10:00:00-05:00', updated_at: '2026-11-28T10:00:00-05:00', checklist: {} },
    { id: 'p2', name: 'Lee Example', address: A2, phone: '555-010-2000', stage: 'Lead', created_by: ME, created_at: '2026-10-15T10:00:00-04:00', updated_at: '2026-10-15T10:00:00-04:00', checklist: {} },
    { id: 'p3', name: 'Old Lead', address: '300 Example St, Dayton, OH 45400', stage: 'Prospect', created_by: ME, created_at: '2026-08-01T10:00:00-04:00', updated_at: '2026-08-01T10:00:00-04:00', checklist: {} }],
  rolodex_contacts: [], crews: [], punch_items: [], inspection_reports: [], estimates: [], contracts: [], crew_work_orders: [], appointments: []
};
const exe = process.env.PW_CHROMIUM;
const browser = await chromium.launch(Object.assign({ args: ['--no-sandbox'] }, exe ? { executablePath: exe } : {}));
/* serviceWorkers:'block' - with the app's worker in charge, page.route() never sees the image requests
   and they went to the real Google with the fake key (that cost a run). */
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [], gReqs = [];
page.on('pageerror', e => errors.push(String(e && e.message || e)));
await page.route('**/*', async r => {
  const u = r.request().url(), t = r.request().resourceType();
  if (u === 'https://app.cardinalroster.com/') return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: APP_HTML });
  if (u.includes('@supabase/supabase-js')) return r.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
  if (u.startsWith('https://app.cardinalroster.com/api/config')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ googleMapsKey: LIVE ? process.env.SV_KEY : 'TESTKEY' }) });
  if (u.startsWith('https://app.cardinalroster.com/api/')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  if (u.startsWith('https://maps.googleapis.com/maps/api/streetview') || u.startsWith('https://maps.googleapis.com/maps/api/staticmap')) {
    gReqs.push(u.replace(/key=[^&]+/, 'key=…'));
    if (LIVE) return r.continue();
    if (u.includes('/streetview')) return u.includes(encodeURIComponent(A1))
      ? r.fulfill({ status: 200, contentType: 'image/jpeg', body: PHOTO })
      : r.fulfill({ status: 404, contentType: 'text/plain', body: 'no imagery' });
    return r.fulfill({ status: 200, contentType: 'image/png', body: SAT });
  }
  /* with the worker blocked, an ABORTED font left document.fonts pending and every screenshot
     timed out; a plain 404 settles it. */
  if (t === 'font' || t === 'stylesheet') return r.fulfill({ status: 404, contentType: 'text/plain', body: '' });
  if (t === 'image' || t === 'media') return r.abort();
  if (u.startsWith('https://app.cardinalroster.com/')) return r.fulfill({ status: 200, body: '' });
  return r.abort();
});
await page.addInitScript(s => { window.__SEED__ = s; }, SEED);
await page.addInitScript(MOCK);
await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);

let fails = 0, passes = 0;
const check = (l, ok, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 600) : '')); ok ? passes++ : fails++; };
/* CDP capture, not page.screenshot(): with the worker blocked a font stays pending and
   page.screenshot() waits on document.fonts until it times out. */
const cdp = await ctx.newCDPSession(page);
const shot = async name => { const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); };
async function setTheme(th) { await page.evaluate(th => { window.CardinalRBTheme.setMode(th); }, th); await page.waitForTimeout(200); }

const has = await page.evaluate(() => !!window.CardinalStreetView && typeof window.openProject === 'function');
check('the module exists and the app can open a lead', has);
if (!has) { await browser.close(); console.log(`\nrender_1498: ${passes} pass, ${fails} fail — RED (nothing to measure)`); process.exit(1); }

for (const th of ['dark', 'light']) {
  await setTheme(th);
  // the lead page, a lead with Street View
  await page.evaluate(() => window.openProject('p1'));
  await page.waitForTimeout(LIVE ? 4000 : 1200);
  const h = await page.evaluate(() => {
    const el = document.getElementById('crSvHero'); if (!el) return { none: true };
    const r = el.getBoundingClientRect(), img = el.querySelector('img'), ir = img.getBoundingClientRect();
    const head = document.querySelector('#projectView .projhead');
    const tag = el.querySelector('.cr-sv-tag'), cs = getComputedStyle(tag);
    return { hw: Math.round(head.getBoundingClientRect().width), cw: el.clientWidth, ch: el.clientHeight, w: Math.round(r.width), h: Math.round(r.height), vis: getComputedStyle(el).display, first: head.firstElementChild === el,
             iw: Math.round(ir.width), ih: Math.round(ir.height), state: img.getAttribute('data-sv-state'), on: img.classList.contains('on'),
             tag: tag.textContent, tagColor: cs.color, tagBg: cs.backgroundColor, sx: document.documentElement.scrollWidth };
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('sv_lead_page_' + th);
  check(`${th}: the banner is first in the header and showing`, h.first && h.vis === 'block' && h.on, JSON.stringify(h));
  check(`${th}: the banner is as wide as the header, 2:1, at most 260px tall, the photo fills it`, Math.abs(h.w - h.hw) <= 1 && h.h > 100 && h.h <= 260 && Math.abs(h.w / h.h - 2) < 0.05 && h.iw === h.cw && h.ih === h.ch, JSON.stringify(h));
  check(`${th}: it says Street View for a house Google has`, h.tag === 'Street View' && h.state === 'sv', JSON.stringify(h));
  check(`${th}: the tag is white on a dark chip (>= 4.5:1)`, h.tagColor === 'rgb(255, 255, 255)' && /rgba\(0, 0, 0, 0\.6/.test(h.tagBg), h.tagColor + ' on ' + h.tagBg);
  check(`${th}: no sideways scroll`, h.sx <= 391, h.sx);
  // a lead Google has no Street View for: the satellite view, labelled so
  await page.evaluate(() => window.openProject('p2'));
  await page.waitForTimeout(LIVE ? 4000 : 1200);
  const h2 = await page.evaluate(() => { const el = document.getElementById('crSvHero'); const img = el && el.querySelector('img');
    return el ? { state: img.getAttribute('data-sv-state'), tag: el.querySelector('.cr-sv-tag').textContent, vis: getComputedStyle(el).display } : null; });
  await shot('sv_lead_page2_' + th);
  if (!LIVE) check(`${th}: no Street View there: satellite, and it says so`, h2 && h2.state === 'sat' && h2.tag === 'Satellite' && h2.vis === 'block', JSON.stringify(h2));
  // an older lead: no banner
  await page.evaluate(() => window.openProject('p3'));
  await page.waitForTimeout(600);
  check(`${th}: an older lead shows no banner`, await page.evaluate(() => !document.getElementById('crSvHero')));
  // the card tile, through the real card renderer
  const tile = await page.evaluate(async () => {
    const box = document.createElement('div'); box.className = 'projgrid'; box.style.cssText = 'position:fixed;left:0;top:70px;width:390px;z-index:99999;background:#000;padding:8px 0';
    box.innerHTML = ['p1', 'p3'].map(id => window.projCardHtml(window.cacheProjects.find(p => p.id === id))).join('');
    document.body.appendChild(box); window.CardinalStreetView.hydrate(box);
    await new Promise(r => setTimeout(r, 1500));
    const t1 = box.querySelector('[data-proj="p1"] .pcini'), t3 = box.querySelector('[data-proj="p3"] .pcini');
    const i1 = t1.querySelector('img'), r1 = t1.getBoundingClientRect(), ri = i1 ? i1.getBoundingClientRect() : null;
    const out = { inner: [t1.clientWidth, t1.clientHeight], tile: [Math.round(r1.width), Math.round(r1.height)], img: ri ? [Math.round(ri.width), Math.round(ri.height)] : null, on: !!(i1 && i1.classList.contains('on')),
                  oldLetter: t3.textContent.trim(), oldImg: !!t3.querySelector('img') };
    return out;
  });
  await shot('sv_cards_' + th);
  await page.evaluate(() => { const b = document.querySelector('body > .projgrid[style]'); if (b) b.remove(); });
  check(`${th}: the card photo covers the letter tile`, tile.on && tile.img && tile.img[0] === tile.inner[0] && tile.img[1] === tile.inner[1], JSON.stringify(tile));
  check(`${th}: an older lead's card keeps its letter`, tile.oldLetter === 'O' && !tile.oldImg, JSON.stringify(tile));
}
check('Google was asked with outdoor-only and 404-on-none', gReqs.some(u => /streetview\?.*source=outdoor.*return_error_code=true/.test(u)), gReqs.slice(0, 3).join(' | '));
check('no page errors while driving it', !errors.length, errors.join(' | '));
await browser.close();
console.log(`\nrender_1498: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}${LIVE ? ' (LIVE Google)' : ''}`);
process.exit(fails ? 1 : 0);
