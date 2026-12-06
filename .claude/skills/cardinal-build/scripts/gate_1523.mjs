/*
 * Build 1523 gate - the crew's checkpoint photos, counts and completion inside the CRM.
 * Boots the REAL index.html on the recording mock (made-up job, crew and work order) and proves, for an
 * admin AND for production (Curtis):
 *   A  the job's work order row carries "Crew photos 2" (two of three checkpoints sent)
 *   B  the panel: status Completed with the time, "2 of 3", "1 missing", the crew's counts,
 *      every checkpoint named from the document (entities decoded), two thumbnails + one MISSING
 *   C  tapping a thumbnail opens it full size in the existing viewer (#cr-ri-zoom), captioned
 *   D  no money in the panel; a work order never sent to the crew has no button
 *   node gate_1523.mjs [index.html]          node gate_1523.mjs index_1522.html  -> RED
 */
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || 'C:/Users/kpkor/AppData/Local/CardinalTools/pw/node_modules/playwright-core');
const FILE = process.argv.slice(2).find(a => !a.startsWith('--')) || 'index.html';
const APP_HTML = readFileSync(FILE, 'utf8');
const MOCK = readFileSync(new URL('./e2e_mock_supa.js', import.meta.url), 'utf8');
const EXE = process.env.PW_CHROMIUM || 'C:/Users/kpkor/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
const STEPS = [{ en: 'Before you start', es: 'Antes' }, { en: 'Ice & water at "every" eave', es: 'Cada alero' }, { en: 'Clean-up', es: 'Limpieza' }];
const DOC = '<h2 class="sec">Work Order WO-9101</h2><table class="items"><tr><td>Install</td><td class="price">$1,800</td></tr></table>' +
  '<ol class="wo-photos" data-wo-photos="' + esc(JSON.stringify(STEPS)) + '"><li>x</li></ol>';
const NOW = '2030-03-05T15:42:00.000Z';
const SEED = {
  team_profiles: [{ email: 'theo@cardinalrenovations.net', name: 'Theo', role: 'admin' },
                  { email: 'curtis@cardinalrenovations.net', name: 'Curtis', role: 'production' }],
  projects: [{ id: 'p1', name: 'Test Homeowner', address: '100 Test Lane, Dayton OH', stage: 'Scheduled', checklist: '{}' }],
  inspection_reports: [
    { id: 'r1', project_id: 'p1', title: 'Work Order WO-9101 - Roofing - Test Homeowner', html: DOC, status: 'sent', created_at: NOW, updated_at: NOW },
    { id: 'r2', project_id: 'p1', title: 'Work Order WO-9102 - Gutters - Test Homeowner', html: '<p>x</p>', status: 'unsent', created_at: NOW, updated_at: NOW }],
  crew_work_orders: [
    { id: 'w1', report_id: 'r1', project_id: 'p1', crew_id: 'c1', wo_number: 'WO-9101', status: 'completed', amount: 1800,
      completed_on: '2030-03-05', completed_at: NOW, crew_token: '11111111-2222-4333-8444-555555555555', actual_counts: '18 sq, 4 sheets OSB',
      checkpoint_photos: [{ i: 0, path: 'crew-wo/w1/0-1.jpg', at: NOW }, { i: 2, path: 'crew-wo/w1/2-1.jpg', at: NOW }] },
    { id: 'w2', report_id: 'r2', project_id: 'p1', crew_id: 'c1', wo_number: 'WO-9102', status: 'draft', checkpoint_photos: [] }],
  crews: [{ id: 'c1', name: 'Alpha Roofing Test', trade: 'Roofing', archived: false }],
};
let pass = 0, fail = 0;
const ok = (c, l, x) => { if (c) { pass++; console.log('  PASS ' + l); } else { fail++; console.log('  FAIL ' + l + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 400) : '')); } };
console.log('artifact : ' + FILE);

async function run(who, label) {
  console.log(label);
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e.message || e)));
  await page.route('**/*', async route => {
    const url = route.request().url(), rt = route.request().resourceType();
    if (url === 'https://app.cardinalroster.com/') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: APP_HTML });
    if (url.includes('@supabase/supabase-js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
    if (url.includes('chart.js') || url.includes('papaparse')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.Chart=function(){};window.Papa={parse:()=>({data:[]}),unparse:()=>""};' });
    if (url.startsWith('https://app.cardinalroster.com/api/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    if (rt === 'font' || rt === 'media' || rt === 'stylesheet') return route.abort();
    if (url.startsWith('https://app.cardinalroster.com/')) return route.fulfill({ status: 200, body: '' });
    if (url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  await page.addInitScript(([seed, w]) => { window.__SEED__ = seed; if (w) window.__AS__ = w; }, [SEED, who]);
  await page.addInitScript(MOCK);
  await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction(() => (window.cacheProjects || []).length && typeof window.openProject === 'function', { timeout: 25000 });
    await page.evaluate(() => window.openProject('p1')); await page.waitForTimeout(2200);
    await page.evaluate(() => { if (typeof window.showTab === 'function') window.showTab('workorders'); }); await page.waitForTimeout(1200);
    const a = await page.evaluate(() => ({
      btn: [...document.querySelectorAll('button[data-act="wophotos"]')].map(b => b.getAttribute('data-id') + ':' + b.textContent) }));
    ok(a.btn.length === 1 && a.btn[0] === 'r1:Crew photos 2', 'A  the sent work order carries "Crew photos 2"; the draft one has no button', a);
    await page.evaluate(() => document.querySelector('button[data-act="wophotos"][data-id="r1"]').click());
    await page.waitForFunction(() => document.getElementById('woCrewShots'), { timeout: 8000 });
    const b = await page.evaluate(() => {
      const m = document.getElementById('tskModal'), t = (document.getElementById('tskModalBody') || {}).innerText || '';
      return { shown: getComputedStyle(m).display !== 'none', title: document.getElementById('tskModalTitle').textContent, t,
        names: [...document.querySelectorAll('#woCrewShots li')].map(li => li.querySelector('div > div').textContent),
        thumbs: [...document.querySelectorAll('#woCrewShots [data-wo-full]')].map(i => i.getAttribute('data-wo-full')),
        missing: [...document.querySelectorAll('#woCrewShots li')].filter(li => /MISSING/.test(li.textContent)).map(li => li.querySelector('div > div').textContent) };
    });
    ok(b.shown && b.title === 'Crew photos & counts', 'B  the panel opens in the existing modal', b.title);
    ok(/Completed/.test(b.t) && /2 of 3/.test(b.t) && /1 missing/.test(b.t), 'B  status Completed, 2 of 3, 1 missing', b.t.slice(0, 200));
    ok(/Mar\D*5/.test(b.t) || /2030/.test(b.t) || /3\/5/.test(b.t), 'B  the completed time shows', b.t.slice(0, 160));
    ok(/18 sq, 4 sheets OSB/.test(b.t), 'B  the crew\'s actual counts show');
    ok(b.names.join('|') === 'Before you start|Ice & water at "every" eave|Clean-up', 'B  every checkpoint named from the document, entities decoded', b.names);
    ok(b.thumbs.length === 2 && /crew-wo\/w1\/0-1\.jpg/.test(b.thumbs[0]) && /crew-wo\/w1\/2-1\.jpg/.test(b.thumbs[1]) &&
       b.missing.join('|') === 'Ice & water at "every" eave', 'B  two signed thumbnails, the middle checkpoint MISSING', b);
    ok(!/\$\s?\d/.test(b.t) && !/1,800|1800/.test(b.t), 'D  no money in the panel', b.t.slice(0, 200));
    await page.evaluate(() => document.querySelectorAll('#woCrewShots [data-wo-full]')[1].click()); await page.waitForTimeout(300);
    const c = await page.evaluate(() => { const z = document.getElementById('cr-ri-zoom');
      return z ? { open: z.classList.contains('open'), src: z.querySelector('img').getAttribute('src'), cap: z.querySelector('.cap').textContent,
        top: (document.elementFromPoint(innerWidth / 2, innerHeight / 2) || {}).closest ? !!document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('#cr-ri-zoom') : false } : null; });
    ok(c && c.open && /2-1\.jpg/.test(c.src) && c.cap === 'Clean-up' && c.top, 'C  tapping a thumbnail opens it full size in the existing viewer, on top', c);
    ok(errs.length === 0, 'no page errors', errs.slice(0, 3));
  } catch (e) { fail++; console.log('  FAIL harness threw: ' + String(e.message || e).split('\n')[0]); }
  await browser.close();
}
await run(null, 'admin (Theo)');
await run({ email: 'curtis@cardinalrenovations.net', name: 'Curtis' }, 'production (Curtis)');
console.log(`\n${fail ? 'RED' : 'GREEN'} - ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
