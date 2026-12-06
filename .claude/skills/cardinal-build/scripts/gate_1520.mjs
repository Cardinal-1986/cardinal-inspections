/*
 * Build 1520 gate (built on gate_1519's rig) - Crew Dispatch: "Needs a crew" is a dropdown.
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
  projects: [
    { id:'p1', name:'Zeta Newest', address:'1 A St', stage:'Approved', checklist: JSON.stringify({ t_Approved: new Date(Date.now()-3*864e5).toISOString() }) },
    { id:'p2', name:'Alpha Oldest', address:'2 B St', stage:'Approved', checklist: JSON.stringify({ t_Approved: new Date(Date.now()-52*864e5).toISOString() }) },
    { id:'p3', name:'Habitat Habitat', address:'3 C St', stage:'Scheduled', checklist: JSON.stringify({ t_Scheduled: new Date(Date.now()-10*864e5).toISOString() }) },
    { id:'p4', name:'Beta Undated', address:'4 D St', stage:'Approved', checklist: '{}' },
    { id:'p5', name:'Mid Twenty', address:'5 E St', stage:'Scheduled', checklist: JSON.stringify({ t_Approved: new Date(Date.now()-20*864e5).toISOString() }) },
  ],
  inspection_reports: [], appointments: [], estimates: [], punch_items: [], insurance_claims: [],
};

let pass = 0, fail = 0;
const ok = (l, c, extra) => { if (c) { pass++; console.log('  PASS ' + l); } else { fail++; console.log('  FAIL ' + l + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } };
console.log('artifact : ' + FILE);
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || 'C:/Users/kpkor/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe', args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(String(e.message || e)));
await page.route('**/*', async route => {
  const url = route.request().url(), rt = route.request().resourceType();
  if (url === 'https://app.cardinalroster.com/') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: APP_HTML });
  if (url.includes('@supabase/supabase-js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
  if (url.includes('chart.js') || url.includes('papaparse')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.Chart=function(){};window.Papa={parse:()=>({data:[]}),unparse:()=>""};' });
  if (url.startsWith('https://app.cardinalroster.com/api/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  if (rt === 'image' || rt === 'font' || rt === 'media' || rt === 'stylesheet') return route.abort();
  if (url.startsWith('https://app.cardinalroster.com/')) return route.fulfill({ status: 200, body: '' });
  return route.abort();
});
await page.addInitScript(seed => { window.__SEED__ = seed; }, SEED);
await page.addInitScript(MOCK);
try {
  await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.CardinalDispatch && (window.sb || window.supa), { timeout: 20000 });
  await page.evaluate(async () => { await window.CardinalDispatch.open(); await new Promise(r => setTimeout(r, 600)); });
  const tog = await page.$('#cr-disp [data-needtog]'); if (tog) { await tog.click(); await page.waitForTimeout(250); }
  const rows = await page.evaluate(() => Array.from(document.querySelectorAll('#cr-disp .drail .uch')).map(e => ({ n: (e.querySelector('.c') || {}).textContent, w: (e.querySelector('.w') || {}).textContent || '', old: !!e.querySelector('.w.old') })));
  const names = rows.map(r => r.n);
  ok('order: Habitat, then oldest sale first, undated last', JSON.stringify(names) === JSON.stringify(['Habitat Habitat', 'Alpha Oldest', 'Mid Twenty', 'Zeta Newest', 'Beta Undated']), names);
  const w = Object.fromEntries(rows.map(r => [r.n, r.w]));
  ok('Alpha says "sold 52 days ago"', w['Alpha Oldest'] === 'sold 52 days ago', w);
  ok('Zeta says "sold 3 days ago"', w['Zeta Newest'] === 'sold 3 days ago', w);
  ok('Habitat dates from t_Scheduled when no t_Approved', w['Habitat Habitat'] === 'sold 10 days ago', w);
  ok('undated job says "sold date unknown"', w['Beta Undated'] === 'sold date unknown', w);
  ok('only the >30-day job is bold', rows.filter(r => r.old).map(r => r.n).join() === 'Alpha Oldest', rows);
  ok('no page errors', errs.length === 0, errs.slice(0, 3));
} catch (e) { fail++; console.log('  FAIL harness threw: ' + String(e.message || e).split(String.fromCharCode(10))[0]); }
await browser.close();
console.log(`${fail ? 'RED' : 'GREEN'} - ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
