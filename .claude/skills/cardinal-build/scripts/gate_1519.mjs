/*
 * Build 1519 gate - Crew Dispatch: "Needs a crew" is a dropdown.
 * Boots the REAL index.html in Chromium (390px phone and a wide desktop), seeds 6 jobs that need a crew and proves:
 *   closed  : one line, no job chips on screen, a chevron bar with aria-expanded=false
 *   open    : a search box + one row per job, aria-expanded=true
 *   search  : typing filters rows in place (no re-render, the input keeps focus) and the count follows
 *   pick    : tapping a row closes the panel, shows "Booking" with that job armed, and arms the grid (.arm)
 *   again   : tapping the Booking job a second time still opens the full picker, as the armed chip did
 *   clear   : the X puts the job back
 *   height  : the closed tray is far shorter than the old wall of chips
 *   node gate_1519.mjs [index.html] [--png out.png]
 *   node gate_1519.mjs /path/to/index_1518.html      # negative control -> RED
 */
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || 'C:/Users/kpkor/AppData/Local/CardinalTools/pw/node_modules/playwright-core');
const args = process.argv.slice(2);
const pngAt = args.indexOf('--png');
const PNG = pngAt >= 0 ? args[pngAt + 1] : null;
const FILE = args.filter((a, i) => !a.startsWith('--') && (pngAt < 0 || i !== pngAt + 1))[0] || 'index.html';
const APP_HTML = readFileSync(FILE, 'utf8');
const MOCK = readFileSync(new URL('./e2e_mock_supa.js', import.meta.url), 'utf8');

const NAMES = [['Habitat Habitat', '5021 Hoover Avenue'], ['Rebecca Noble', '243 Hunter Ave'], ['Jeff Burke', '1123 Forest Drive'],
  ['Karen Humphries', '6529 Cloud Court'], ['Mark Tilley', '28 Shady Ln'], ['Janice Grill', '518 Alameda Place']];
const SEED = {
  team_profiles: [{ email: 'theo@cardinalrenovations.net', name: 'Theo', role: 'admin' }],
  crews: [
    { id: 'c1', name: 'Betos Home Improvements', trade: 'Roofing', archived: false, contact_name: 'Alberto' },
    { id: 'c2', name: 'Pineda Siding', trade: 'Siding', archived: false, contact_name: 'Jamie' },
  ],
  crew_work_orders: [], crew_rates: [], pricing_items: [],
  projects: NAMES.map((n, i) => ({ id: 'p' + (i + 1), name: n[0], address: n[1] + ', Dayton OH', stage: i % 2 ? 'Scheduled' : 'Approved', checklist: {} })),
  inspection_reports: [], appointments: [], estimates: [], punch_items: [], insurance_claims: [],
};

let pass = 0, fail = 0;
const ok = (l, c, extra) => { if (c) { pass++; console.log('  PASS ' + l); } else { fail++; console.log('  FAIL ' + l + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } };
console.log('artifact : ' + FILE);

async function run(width, height, shot) {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || 'C:/Users/kpkor/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e)));
  await page.route('**/*', async route => {
    const url = route.request().url(), rt = route.request().resourceType();
    if (url === 'https://app.cardinalroster.com/' || url === 'https://app.cardinalroster.com/index.html')
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: APP_HTML });
    if (url.includes('@supabase/supabase-js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
    if (url.includes('chart.js') || url.includes('papaparse')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.Chart=function(){};window.Papa={parse:()=>({data:[]}),unparse:()=>""};' });
    if (url.startsWith('https://app.cardinalroster.com/api/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    if (rt === 'image' || rt === 'font' || rt === 'media' || rt === 'stylesheet') return route.abort();
    if (url.startsWith('https://app.cardinalroster.com/')) return route.fulfill({ status: 200, body: '' });
    return route.abort();
  });
  await page.addInitScript(seed => { window.__SEED__ = seed; }, SEED);
  await page.addInitScript(MOCK);
  const tag = `[${width}px] `;
  try {
    await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.CardinalDispatch && typeof window.CardinalDispatch.open === 'function' && (window.sb || window.supa), { timeout: 20000 });
    await page.evaluate(async () => { await window.CardinalDispatch.open(); await new Promise(r => setTimeout(r, 600)); });

    const closed = await page.evaluate(() => {
      const rail = document.querySelector('#cr-disp .drail');
      const tog = document.querySelector('#cr-disp [data-needtog]');
      return { hasRail: !!rail, h: rail ? Math.round(rail.getBoundingClientRect().height) : -1,
        chipsShown: Array.from(document.querySelectorAll('#cr-disp .drail .uch')).filter(e => e.offsetParent !== null).length,
        tog: !!tog, exp: tog && tog.getAttribute('aria-expanded'), title: tog ? tog.textContent.replace(/\s+/g, ' ').trim() : '' };
    });
    ok(tag + 'closed: a single tray bar with a toggle', closed.hasRail && closed.tog, closed);
    ok(tag + 'closed: aria-expanded=false', closed.exp === 'false', closed.exp);
    ok(tag + 'closed: no job chips on screen', closed.chipsShown === 0, closed.chipsShown);
    ok(tag + 'closed: the bar names the count (6)', /Needs a crew \(6\)/.test(closed.title), closed.title);
    ok(tag + 'closed: tray is one short line (<= 70px)', closed.h > 0 && closed.h <= 70, closed.h);

    await page.click('#cr-disp [data-needtog]');
    await page.waitForTimeout(250);
    const open = await page.evaluate(() => ({
      exp: document.querySelector('#cr-disp [data-needtog]').getAttribute('aria-expanded'),
      rows: document.querySelectorAll('#cr-disp .npanel .nlist .uch').length,
      shown: Array.from(document.querySelectorAll('#cr-disp .npanel .nlist .uch')).filter(e => e.offsetParent !== null).length,
      input: !!document.querySelector('#cr-disp .npanel .nq'), count: (document.querySelector('#cr-disp .ncount') || {}).textContent }));
    ok(tag + 'open: aria-expanded=true', open.exp === 'true', open.exp);
    ok(tag + 'open: a search box and 6 rows, all visible', open.input && open.rows === 6 && open.shown === 6, open);
    if (shot) await page.screenshot({ path: shot.replace('.png', '-open.png') });

    await page.focus('#cr-disp .npanel .nq');
    await page.keyboard.type('hunter');
    await page.waitForTimeout(150);
    const f = await page.evaluate(() => ({
      shown: Array.from(document.querySelectorAll('#cr-disp .npanel .nlist .uch')).filter(e => e.offsetParent !== null).map(e => e.textContent),
      focused: document.activeElement && document.activeElement.classList.contains('nq'),
      count: document.querySelector('#cr-disp .ncount').textContent }));
    ok(tag + 'search "hunter" matches the address, one row', f.shown.length === 1 && /Rebecca Noble/.test(f.shown[0]), f);
    ok(tag + 'search: input keeps focus (no re-render)', f.focused === true, f.focused);
    ok(tag + 'search: count follows', /^1 of 6/.test(f.count), f.count);

    await page.fill('#cr-disp .npanel .nq', '');
    await page.keyboard.type('Jeff');
    await page.waitForTimeout(150);
    ok(tag + 'search "Jeff" matches the name', await page.evaluate(() => Array.from(document.querySelectorAll('#cr-disp .npanel .nlist .uch')).filter(e => e.offsetParent !== null).length) === 1);
    await page.click('#cr-disp .npanel .nlist .uch:not([hidden])');
    await page.waitForTimeout(300);
    const picked = await page.evaluate(() => ({
      panel: !!document.querySelector('#cr-disp .npanel'),
      open: document.querySelector('#cr-disp .drail').classList.contains('open'),
      nbk: Array.from(document.querySelectorAll('#cr-disp .nbk .uch.armed')).map(e => e.textContent),
      arm: document.querySelector('#cr-disp').classList.contains('arm'),
      lab: (document.querySelector('#cr-disp .nbk .lab') || {}).textContent, h: Math.round(document.querySelector('#cr-disp .drail').getBoundingClientRect().height) }));
    ok(tag + 'pick: the panel closes', !picked.panel && !picked.open, picked);
    ok(tag + 'pick: "Booking" tag shows that job armed', picked.nbk.length === 1 && /Jeff Burke/.test(picked.nbk[0]) && /booking/i.test(picked.lab || ''), picked);
    ok(tag + 'pick: the crew grid is armed (.arm)', picked.arm === true, picked.arm);
    ok(tag + 'pick: tray still short (<= 170px; 1520 adds the sold line)', picked.h <= 170, picked.h);
    if (shot) await page.screenshot({ path: shot });

    await page.click('#cr-disp [data-needclr]');
    await page.waitForTimeout(250);
    const cleared = await page.evaluate(() => ({ nbk: !!document.querySelector('#cr-disp .nbk'), arm: document.querySelector('#cr-disp').classList.contains('arm') }));
    ok(tag + 'clear: the X puts the job back', !cleared.nbk && !cleared.arm, cleared);

    await page.evaluate(() => { window.__wop = []; window.openWorkOrderPicker = function (p) { window.__wop.push(p && p.name); return Promise.resolve(); }; });
    await page.click('#cr-disp [data-needtog]');
    await page.waitForTimeout(200);
    await page.click('#cr-disp .npanel .nlist .uch');
    await page.waitForTimeout(250);
    const firstJob = await page.evaluate(() => (document.querySelector('#cr-disp .nbk .uch.armed .c') || {}).textContent);
    await page.click('#cr-disp .nbk .uch.armed');
    await page.waitForTimeout(500);
    const again = await page.evaluate(() => window.__wop);
    ok(tag + 'second tap on the Booking job opens the full picker for that job', again.length === 1 && again[0] === firstJob, { firstJob, again });
    ok(tag + 'no page errors', errs.length === 0, errs.slice(0, 3));
  } catch (e) { fail++; console.log('  FAIL ' + tag + 'harness threw: ' + String(e.message || e).split('\n')[0]); }
  await browser.close();
}

await run(390, 844, PNG);
await run(1280, 800, null);
console.log(`\n${fail ? 'RED' : 'GREEN'} - ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
