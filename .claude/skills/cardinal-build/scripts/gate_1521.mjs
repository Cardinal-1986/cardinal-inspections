/*
 * Build 1521 gate - Book & brief: the booking sheet and the one-page crew work order.
 * Boots the REAL index.html in Chromium on the recording mock (made-up job and crews) and proves:
 *   A  the sheet: titled Book & brief, squares prefilled from the job's measurements, the crew preset kept
 *   B  pay lines: the crew's own rates, the install line takes the squares, a typed quantity moves the total
 *   C  Text to crew is OFF for a crew with no phone, and says why; ON once squares + color + phone are there
 *   D  roof map: no stored image says so; an attached image takes a tapped tag; tapping the tag removes it
 *   E  Save draft: the document carries the pay table (qty x rate), the booked total, the materials,
 *      the marked map, every photo checkpoint (data-wo-photos), and Spanish when asked
 *   F  the row's amount is the REAL total, not the sum of one of each rate (the 1520 bug)
 *   G  production (Curtis): no pay lines on the sheet, the document says the office handles labor, no amount
 *   node gate_1521.mjs [index.html]          node gate_1521.mjs index_1520.html  -> RED
 */
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || 'C:/Users/kpkor/AppData/Local/CardinalTools/pw/node_modules/playwright-core');
const FILE = process.argv.slice(2).find(a => !a.startsWith('--')) || 'index.html';
const APP_HTML = readFileSync(FILE, 'utf8');
const MOCK = readFileSync(new URL('./e2e_mock_supa.js', import.meta.url), 'utf8');
const EXE = process.env.PW_CHROMIUM || 'C:/Users/kpkor/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
/* a 40x30 grey PNG, so the map has something to tap */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAQ0lEQVR4nO3QwQ0AMAyDwJapM36/9QLkYxY4iTszZyNW1FNYDBP7K6yFR2WFtfCorLAWHpUV1sKjssJaeFRWWGtt9QOmrQGkAwC6GgAAAABJRU5ErkJggg==', 'base64');

const SEED = {
  team_profiles: [{ email: 'theo@cardinalrenovations.net', name: 'Theo', role: 'admin' },
                  { email: 'curtis@cardinalrenovations.net', name: 'Curtis', role: 'production' }],
  crews: [
    { id: 'c1', name: 'Alpha Roofing Test', trade: 'Roofing', archived: false, contact_name: 'Pat', contact_phone: '5550101234' },
    { id: 'c2', name: 'Bravo Roofing Test', trade: 'Roofing', archived: false, contact_name: 'Lee', contact_phone: '' },
  ],
  pricing_items: [{ id: 'pi1', name: 'Shingle install, 2/12 to 8/12 pitch', unit: 'sq' }, { id: 'pi2', name: 'OSB, overlay on 1x boards', unit: 'sheet' }],
  crew_rates: [
    { id: 'r1', crew_id: 'c1', pricing_item_id: 'pi1', rate: 90 },
    { id: 'r2', crew_id: 'c1', pricing_item_id: 'pi2', rate: 12 },
    { id: 'r3', crew_id: 'c1', pricing_item_id: null, custom_name: 'Trailer test haul', custom_unit: 'ea', rate: 300 },
  ],
  crew_work_orders: [], meas_docs: [], inspection_reports: [], appointments: [], estimates: [], punch_items: [], insurance_claims: [],
  projects: [{ id: 'p1', name: 'Test Homeowner', address: '100 Test Lane, Dayton OH', phone: '5550109999', stage: 'Approved',
    checklist: JSON.stringify({ meas: { sq: '20', ridge: '40', eave: '60', rake: '80', valley: '20', pitch: '6/12' } }) }],
};

let pass = 0, fail = 0;
const ok = (c, l, extra) => { if (c) { pass++; console.log('  PASS ' + l); } else { fail++; console.log('  FAIL ' + l + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); } };
console.log('artifact : ' + FILE);
const wait = (p, ms) => p.waitForTimeout(ms);

async function boot(as) {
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
  await page.addInitScript(([seed, who]) => { window.__SEED__ = seed; if (who) window.__AS__ = who; }, [SEED, as || null]);
  await page.addInitScript(MOCK);
  await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.openWorkOrderPicker === 'function' && (window.sb || window.supa) && (window.cacheProjects || []).length, { timeout: 25000 });
  return { browser, page, errs };
}
const lastDoc = page => page.evaluate(() => { const w = (window.__WRITES__ || []).filter(x => x.table === 'inspection_reports' && x.payload && x.payload.html); return w.length ? String(w[w.length - 1].payload.html) : ''; });
const lastWo = page => page.evaluate(() => { const w = (window.__WRITES__ || []).filter(x => x.table === 'crew_work_orders' && x.op === 'insert'); return w.length ? w[w.length - 1].payload : null; });

/* ---------- admin ---------- */
{
  const { browser, page, errs } = await boot(null);
  try {
    await page.evaluate(() => window.openWorkOrderPicker(window.cacheProjects.find(p => p.id === 'p1'), { crew_id: 'c2', scheduled_on: '2030-03-05' }));
    await wait(page, 1800);
    const a = await page.evaluate(() => ({ title: (document.getElementById('tskModalTitle') || {}).textContent, sq: (document.getElementById('woSq') || {}).value,
      crew: (document.getElementById('woCrew') || {}).value, when: (document.getElementById('woWhen') || {}).value }));
    ok(a.title === 'Book & brief' && a.sq === '20' && a.crew === 'c2' && a.when === '2030-03-05', 'A  the sheet: titled, squares from the job, crew + day preset kept', a);

    const c1 = await page.evaluate(() => ({ dis: document.getElementById('woText').disabled, why: document.getElementById('woTextWhy').textContent }));
    ok(c1.dis === true && /phone/.test(c1.why) && /shingle color/.test(c1.why), 'C  Text to crew is off for a crew with no phone and no color, and says why', c1);

    await page.selectOption('#woCrew', 'c1'); await wait(page, 1200);
    const b = await page.evaluate(() => [...document.querySelectorAll('#woPay [data-woq]')].map(i => i.value));
    ok(b.length === 3 && b[0] === '20' && b[1] === '' && b[2] === '', 'B  the crew\'s own three rates, the install line takes the squares', b);
    await page.fill('#woPay [data-woq="1"]', '10'); await page.fill('#woPay [data-woq="2"]', '1'); await wait(page, 200);
    const tot = await page.evaluate(() => document.getElementById('woTotal').textContent);
    ok(tot === '$2,220', 'B  quantities move the total: 20x90 + 10x12 + 1x300 = $2,220', tot);

    await page.fill('#woShingle', 'Test Black'); await wait(page, 150);
    const c2 = await page.evaluate(() => ({ dis: document.getElementById('woText').disabled, why: document.getElementById('woTextWhy').textContent }));
    ok(c2.dis === false && c2.why === '', 'C  Text to crew is on once squares, color and phone are there', c2);

    const d0 = await page.evaluate(() => ({ t: (document.getElementById('woMap') || {}).textContent || '', f: !!document.getElementById('woMapFile') }));
    ok(/No aerial or diagram image is stored/.test(d0.t) && d0.f, 'D  no stored aerial: the sheet says so and offers to attach one', d0);
    await page.setInputFiles('#woMapFile', { name: 'aerial.png', mimeType: 'image/png', buffer: PNG }); await wait(page, 1200);
    await page.click('#woMap [data-wotag="Chimney"]'); await wait(page, 200);
    const box = await page.evaluate(() => { const r = document.querySelector('#woMapPad img').getBoundingClientRect(); return { x: r.left + r.width * 0.25, y: r.top + r.height * 0.5 }; });
    await page.mouse.click(box.x, box.y); await wait(page, 200);
    await page.click('#woMap [data-wotag="Ridge"]'); await wait(page, 150);
    await page.mouse.click(box.x + 40, box.y); await wait(page, 150);
    const d1 = await page.evaluate(() => [...document.querySelectorAll('#woMapPad .wo-map > span')].map(s => s.textContent));
    ok(d1.join(',') === 'Chimney,Ridge', 'D  tapping places the picked tag where tapped', d1);
    await page.evaluate(() => document.querySelectorAll('#woMapPad .wo-map > span')[1].click()); await wait(page, 150);
    const d2 = await page.evaluate(() => [...document.querySelectorAll('#woMapPad .wo-map > span')].map(s => s.textContent));
    ok(d2.join(',') === 'Chimney', 'D  tapping a tag on the map takes it off', d2);

    await page.check('#woEs');
    await page.fill('#woScope', 'Tear off to the boards.');
    await page.click('#woGo'); await wait(page, 3500);
    const h = await lastDoc(page);
    ok(/<table class="items">/.test(h) && /20 sq<\/td><td class="price">\$90<\/td><td class="price">\$1,800</.test(h), 'E  the document has the pay table: 20 sq x $90 = $1,800', h.slice(h.indexOf('class="items"'), h.indexOf('class="items"') + 300));
    ok(/Booked total[\s\S]{0,200}\$2,220/.test(h), 'E  the booked total prints', null);
    ok(/60 bundles \(20 sq\)/.test(h) && /Ice &amp; water \(eaves \+ valleys\)<\/td><td>~80 ft/.test(h), 'E  materials from the measurements', null);
    const ph = (h.match(/data-wo-photos="([^"]*)"/) || [])[1] || '';
    let steps = []; try { steps = JSON.parse(ph.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')); } catch (e) {}
    ok(steps.length === 12 && /every eave and every valley/.test(steps[4].en) && /cada alero/.test(steps[4].es), 'E  all 12 photo checkpoints ride in data-wo-photos, English + Spanish', steps.length);
    ok(/class="wo-map"[\s\S]{0,4000}>Chimney<\/span>/.test(h) && !/>Ridge<\/span>/.test(h), 'E  the marked map prints with the one tag left', null);
    ok(/\/ El trabajo/.test(h) && /Tear off to the boards\./.test(h), 'E  Spanish rides beside the English, scope as typed', null);
    ok(!/Tear-Off|Decking &amp; Wood Replacement|New Roof &#8212; Components/.test(h), 'E  the old paper-form sections are gone', null);
    const w = await lastWo(page);
    ok(w && w.amount === 2220 && w.crew_id === 'c1', 'F  the row records the real total ($2,220), not one of each rate ($402)', w);
    ok(errs.length === 0, 'no page errors (admin)', errs.slice(0, 3));
  } catch (e) { fail++; console.log('  FAIL admin harness threw: ' + String(e.message || e).split('\n')[0]); }
  await browser.close();
}

/* ---------- production ---------- */
{
  const { browser, page, errs } = await boot({ email: 'curtis@cardinalrenovations.net', name: 'Curtis' });
  try {
    await page.evaluate(() => window.openWorkOrderPicker(window.cacheProjects.find(p => p.id === 'p1'), { crew_id: 'c1' }));
    await wait(page, 1800);
    const g = await page.evaluate(() => ({ pay: !!document.getElementById('woPay'), title: (document.getElementById('tskModalTitle') || {}).textContent }));
    ok(g.title === 'Book & brief' && !g.pay, 'G  production: the sheet has no pay lines', g);
    /* production's app opens on the Production board, which sits over the modal at 390px; the button is real, drive it directly */
    await page.evaluate(() => document.getElementById('woGo').click()); await wait(page, 3500);
    const h = await lastDoc(page); const w = await lastWo(page);
    ok(/handled by the office/.test(h) && !/Booked total/.test(h), 'G  production\'s document says the office handles labor', null);
    ok(w && w.amount == null, 'G  production\'s row carries no amount', w && w.amount);
    ok(errs.length === 0, 'no page errors (production)', errs.slice(0, 3));
  } catch (e) { fail++; console.log('  FAIL production harness threw: ' + String(e.message || e).split('\n')[0]); }
  await browser.close();
}
console.log(`\n${fail ? 'RED' : 'GREEN'} - ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
