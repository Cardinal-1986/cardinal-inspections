// gate_perch34.mjs — perch 38: the Report button opens the job's inspection reports in the Cardinal app.
// Headless Chromium against gate_perch1.mjs's fake database (read out of that file, so the two cannot drift).
// Usage: node gate_perch34.mjs [path-to-perch-index.html] [screenshot-folder]
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
// Must be RED on perch 37. Every name, address and job is made up.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || 'perch/index.html');
const shots = process.argv[3] || '';
let fails = 0, n = 0;
const ok = (c, what, d) => { n++; if (!c) fails++; let s = ''; if (!c && d !== undefined) { try { s = ' — ' + JSON.stringify(d).slice(0, 900); } catch (e) {} } console.log((c ? 'PASS ' : 'FAIL ') + what + s); };
const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 600) + ')'); } };
setTimeout(() => { console.log('FAIL gate timed out'); process.exit(3); }, 180000).unref();

const g1 = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'gate_perch1.mjs'), 'utf8');
const a = g1.indexOf('const FAKE = () => {'), b = g1.indexOf('\nconst browser = await chromium.launch');
if (a < 0 || b < 0) { console.log('FAIL could not find FAKE in gate_perch1.mjs'); process.exit(1); }
const FAKE = '(' + g1.slice(a + 'const FAKE = '.length, b).trim().replace(/;$/, '') + ')();';

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const mk = async (vp) => {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(6000);
  pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e)));
  await pg.addInitScript(() => { window.PERCH_CRM_URL = 'https://crm.test/'; });
  await pg.addInitScript({ content: FAKE });
  await pg.goto(pathToFileURL(file).href);
  await pg.waitForFunction(() => window.S && S.user && S.clients && S.clients.length > 5, null, { timeout: 10000 });
  return pg;
};
const OPEN = async (pg, id) => { await pg.evaluate((id) => openClient(id), id); await pg.waitForFunction((id) => S.pid === id && S.view === 'profile' && !document.querySelector('main[data-opening]'), id); };
const look = (pg) => pg.evaluate(() => {
  const el = document.querySelector('#rptBtn'), nb = document.querySelector('.trio button');
  const cs = e => { if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), bd: c.borderTopWidth + ' ' + c.borderTopStyle, deco: c.textDecorationLine, fw: c.fontWeight, disp: c.display }; };
  return { tag: el && el.tagName, href: el && el.getAttribute('href'), text: el && el.textContent.trim(), soon: el ? (el.classList.contains('soon') || el.hasAttribute('data-soon')) : null,
    me: cs(el), nb: cs(nb), inTrio: !!(el && el.closest('.trio')), dead: document.querySelectorAll('[data-soon="Inspection reports"]').length, pv: !!S.pv };
});

for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['desk', { width: 1280, height: 900 }]]) {
  const pg = await mk(vp);
  await T(name + ': the Report button', async () => {
    await OPEN(pg, 'a1');
    const r = await look(pg);
    ok(r.tag === 'A' && r.text === 'Report' && r.inTrio && r.soon === false, name + ': Report is a live link in the job\'s button row', r);
    ok(r.href === 'https://crm.test/#p/a1/inspections', name + ': it opens that job\'s Inspections section in the Cardinal app', r.href);
    ok(r.dead === 0, name + ': no "Coming soon" Report control is left', r.dead);
    ok(r.me && r.me.h >= 44 && r.me.deco === 'none' && r.me.disp === 'flex', name + ': 44px tall, no underline', r.me);
    if (r.nb) ok(r.me && r.me.h === r.nb.h && r.me.bd === r.nb.bd && r.me.fw === r.nb.fw, name + ': it looks like the button beside it', [r.me, r.nb]);
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await pg.screenshot({ path: path.join(shots, 'perch38_' + name + '.png') }); }
  });
  await T(name + ': a job only in the offline queue', async () => {
    const h = await pg.evaluate(() => [rptBtnHtml({ id: 'q1', _q: true }), rptBtnHtml(null), rptBtnHtml({ id: 'a b/c' })]);
    ok(h[0] === '' && h[1] === '', name + ': no Report button for a job the Cardinal app does not have yet', h.slice(0, 2));
    ok(/#p\/a%20b%2Fc\/inspections"/.test(h[2]), name + ': the job id is encoded in the link', h[2]);
  });
  ok(pg.errs.length === 0, name + ': no page errors', pg.errs.slice(0, 2));
  await pg.context().close();
}
await browser.close();
console.log(fails ? `\nRED — ${fails} of ${n} failed` : `\nGREEN — gate_perch34: ${n} passed`);
process.exit(fails ? 1 : 0);
