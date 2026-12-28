// gate_perch32.mjs — perch 32: Checklists, live. Headless Chromium against the same fake database gate_perch1.mjs uses
// (its FAKE fixture is read out of that file, so the two can never drift), plus perch 32's own made-up jobs.
// Usage: node gate_perch32.mjs [path-to-perch-index.html] [screenshot-folder]
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
// Every name, address and job below is made up.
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
const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 1500) + ')'); } };

/* the fake database: gate_perch1.mjs's FAKE, as text */
const g1 = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'gate_perch1.mjs'), 'utf8');
const a = g1.indexOf('const FAKE = () => {'), b = g1.indexOf('\nconst browser = await chromium.launch');
if (a < 0 || b < 0) { console.log('FAIL could not find FAKE in gate_perch1.mjs'); process.exit(1); }
const FAKE = '(' + g1.slice(a + 'const FAKE = '.length, b).trim().replace(/;$/, '') + ')();';

/* perch 32's jobs, set before FAKE runs: k33 scheduled roofing with six of seven shots explained in the chat (one
   missing); k32 a lead whose roofing inspection checklist is saved in the Cardinal app. a1 at Scheduled with three shot
   photos (perch 17's), and, set after FAKE, its two inspection checklists and a window measure sheet of three windows */
const SHOTS_R = ['Old roof, all slopes', 'Decking after tear-off', 'Underlayment', 'Flashing, chimney', 'Vents and boots', 'Ridge'];
const PRE = () => {
  window.__a1s19 = true; window.__shots17 = true;
  window.__projAdd = [
    { id: 'k33', name: 'Test Kite', address: '33 Kite Ln, Dayton, OH', street: '33 Kite Ln', city: 'Dayton', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Roofing'] }) },
    { id: 'k32', name: 'Test Kestrel', address: '32 Kestrel Ct, Dayton, OH', street: '32 Kestrel Ct', city: 'Dayton', stage: 'Lead', checklist: JSON.stringify({ structure: 'House', completed_at: '2026-11-30T15:00:00.000Z' }) }
  ];
};
const POST = (labels) => {
  const t = new Date(Date.now() - 3600e3).toISOString();
  labels.forEach((l, i) => window.__msgs.push({ id: 'k33n' + i, project_id: 'k33', body: "Can't take " + l + ': Not part of this job', photo_id: null, created_by: 'crew@cardinal.test', created_at: t, deleted: false }));
  const C = window.PERCH_TEST_CLIENT, f0 = C.from;
  C.from = (name) => { const q = f0(name); if (name !== 'projects') return q; const t0 = q.then;
    q.then = (res, rej) => t0.call(q, (r) => { if (r && Array.isArray(r.data)) r.data.forEach(p => { if (p.id !== 'a1' || !p.checklist) return; let c = {}; try { c = JSON.parse(p.checklist) || {}; } catch (e) {}
      if (!c.structure) { c.structure = 'House'; c.completed_at = '2026-11-28T15:00:00.000Z'; c.general = { roof: 'Good', completed_at: '2026-11-29T15:00:00.000Z' }; c.win_measure = { windows: [{}, {}, {}] }; p.checklist = JSON.stringify(c); } }); return r; }).then(res, rej);
    return q; };
};

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const mk = async (vp, search) => {
  const ctx = await browser.newContext({ viewport: vp, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await ctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(6000);
  pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e)));
  await pg.addInitScript(PRE); await pg.addInitScript({ content: FAKE }); await pg.addInitScript(POST, SHOTS_R);
  await pg.goto(pathToFileURL(file).href + (search || ''));
  await pg.waitForFunction(() => window.S && S.user && S.clients && S.clients.length > 5 && Object.keys(S.meta || {}).length > 0 && (S.cantRaw || []).length > 0, null, { timeout: 10000 });
  return pg;
};
const txt = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const bg = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).backgroundColor : null; }, sel);
const OPEN = async (pg, id) => { await pg.evaluate((id) => openClient(id), id); await pg.waitForFunction((id) => S.pid === id && S.view === 'profile' && !document.querySelector('main[data-opening]'), id); };

/* ---- the phone, a rep ---- */
const pg = await mk({ width: 390, height: 844 });
await T('Home', async () => {
  await pg.waitForSelector('#home .quick');
  const q = await pg.evaluate(() => [...document.querySelectorAll('#home .quick button')].map(b => ({ t: b.innerText.trim(), go: b.dataset.go || '', soon: b.hasAttribute('data-soon') || b.classList.contains('soon') })));
  ok(q.some(x => x.t === 'Checklists' && x.go === 'checklists' && !x.soon), 'Home: a live Checklists quick button for a rep (not a Coming-soon control)', q);
});
await T('menu', async () => {
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer .mrow');
  const r = await pg.evaluate(() => [...document.querySelectorAll('#drawer .mrow')].map(b => ({ t: b.textContent.replace(/\d+$/, '').trim(), go: b.dataset.go || '', soon: b.hasAttribute('data-soon') })));
  const i = r.findIndex(x => x.t === 'Checklists');
  ok(i > 0 && r[i].go === 'checklists' && !r[i].soon && r[i - 1].t === 'Map' && r[i + 1].t === 'To OK', 'the menu: Checklists is live, between Map and To OK', r);
  ok(await pg.locator('[data-soon="Checklists"]').count() === 0, 'no Coming-soon Checklists control is left anywhere');
  await pg.click('#drawer .mrow[data-go="checklists"]'); await pg.waitForSelector('#cklist');
});
await T('the all-jobs page', async () => {
  const L = await pg.evaluate(() => [...document.querySelectorAll('#cklist .ckrow')].map(b => ({ id: b.dataset.ckpid, pill: b.querySelector('.pill').innerText.trim(), sm: b.querySelector('small').innerText })));
  const ids = L.map(x => x.id);
  ok(JSON.stringify(ids) === JSON.stringify(['c3', 'a1', 'k33']), 'Checklists lists the jobs not done, most shots missing first (c3 14, a1 11, k33 1); a lead with no checklist is not there', L);
  const P = (id) => (L.find(x => x.id === id) || {});
  ok(P('a1').pill === '2 of 4 done' && /11 shots missing/.test(P('a1').sm), 'a1: 2 of 4 done (two shot lists from its photos, two inspection checklists from the Cardinal app), 11 shots missing', P('a1'));
  ok(P('k33').pill === '0 of 1 done' && /1 shot missing/.test(P('k33').sm), 'k33: six shots explained by Can\'t take notes, one missing: 0 of 1 done', P('k33'));
  ok(await txt(pg, '#ckDone') === 'Show 1 done', 'the done ones wait behind "Show 1 done"', await txt(pg, '#ckDone'));
  await pg.click('#ckDone'); await pg.waitForSelector('.ckrow[data-ckpid="k32"]');
  ok(/1 of 1 done/.test(await txt(pg, '.ckrow[data-ckpid="k32"]')), 'Show 1 done: k32, a lead with its roofing inspection checklist saved, 1 of 1 done');
  await pg.click('.ckrow[data-ckpid="k33"]');
  await pg.waitForFunction(() => S.pid === 'k33' && S.view === 'gallery' && S.ckHub, null, { timeout: 8000 });
  ok(await txt(pg, 'main .top h1') === 'Checklists' && /^1 shot missing$/.test((await txt(pg, '.cksum')).trim()), 'a job on the page opens its own Checklists', await txt(pg, '.cksum'));
});
await T('k33: the bar, the missing shot, Take it', async () => {
  await OPEN(pg, 'k33');
  ok(await txt(pg, '.clbar.ckbar') === 'Checklists 0 of 1 done' && await bg(pg, '.clbar.ckbar') === 'rgb(255, 208, 0)', 'the client page: a big Checklists bar, "0 of 1 done", yellow', [await txt(pg, '.clbar.ckbar'), await bg(pg, '.clbar.ckbar')]);
  ok(await txt(pg, '.status .smiss') === '1 shot missing', 'the status card says "1 shot missing"', await txt(pg, '.status .smiss'));
  await pg.click('.status .smiss'); await pg.waitForSelector('#gal .srow.focus');
  const f = await pg.evaluate(() => { const r = document.querySelector('#gal .srow.focus'), b = r && r.querySelector('.takeit'), bx = r && r.getBoundingClientRect(); return { key: r && r.dataset.skey, take: b && b.innerText.trim(), inView: !!bx && bx.top >= 0 && bx.bottom <= innerHeight, focus: document.activeElement === b, n: document.querySelectorAll('#gal .srow').length, ex: document.querySelectorAll('#gal .srow .tick.ex').length }; });
  ok(f.key === 'roofing.finished-all-slopes' && f.take === 'Take it' && f.inView && f.focus, '"1 shot missing" opens the checklist on that shot, in view, with a Take it button', f);
  ok(f.n === 7 && f.ex === 6, 'the hub lists the seven roofing shots, six marked can\'t be taken', f);
  if (shots) { await pg.evaluate(() => window.scrollTo(0, 0)); await pg.screenshot({ path: path.join(shots, 'perch32_hub.png') }); }
  await pg.click('#gal .srow.focus .takeit'); await pg.waitForSelector('#pick #pCam');
  ok(await txt(pg, '#pick h3') === 'Finished, all slopes', 'Take it opens the camera sheet for that shot', await txt(pg, '#pick h3'));
  const jpg = await pg.evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; c.getContext('2d').fillRect(0, 0, 800, 600); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#pick #pCam')]);   /* Take a photo, as a person taps it */
  await fc.setFiles({ name: 'k.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  await pg.waitForFunction(() => window.__calls.inserts.some(x => x.table === 'project_photos' && x.row.project_id === 'k33'), null, { timeout: 15000 });
  const row = await pg.evaluate(() => window.__calls.inserts.filter(x => x.table === 'project_photos' && x.row.project_id === 'k33').map(x => x.row)[0]);
  ok(row && row.shot_key === 'roofing.finished-all-slopes' && row.source === 'camera', 'the photo is saved on that shot, from the camera', row);
  await pg.waitForFunction(() => /All done/.test((document.querySelector('.cksum') || {}).innerText || ''), null, { timeout: 8000 });
  ok(/^All done$/.test((await txt(pg, '.cksum')).trim()) && !/ of /.test(await txt(pg, '.cksum')) && await pg.evaluate(() => document.querySelector('.cksum').classList.contains('done')), 'the hub counts the new photo: 1 of 1 done');
  await pg.click('main .top [data-go="profile"]'); await pg.waitForSelector('.clbar.ckbar');
  ok(await txt(pg, '.clbar.ckbar') === 'Checklists 1 of 1 done' && await bg(pg, '.clbar.ckbar') === 'rgb(255, 255, 255)' && await pg.locator('.clbar.ckbar.done').count() === 1 && await pg.locator('.smiss').count() === 0, 'back on the client page the bar reads 1 of 1 done and is no longer yellow; no missing line', [await txt(pg, '.clbar.ckbar'), await bg(pg, '.clbar.ckbar')]);
});
await T('a1: shot lists from photos, the Cardinal app\'s checklists linked', async () => {
  await OPEN(pg, 'a1');
  ok(await txt(pg, '.clbar.ckbar') === 'Checklists 2 of 4 done' && await bg(pg, '.clbar.ckbar') === 'rgb(255, 208, 0)', 'a1: "Checklists 2 of 4 done", yellow', await txt(pg, '.clbar.ckbar'));
  ok(await txt(pg, '.status .smiss') === '11 shots missing', 'a1: 11 shots missing', await txt(pg, '.status .smiss'));
  if (shots) { await pg.evaluate(() => { const e = document.querySelector('.clbar.ckbar'); window.scrollTo(0, Math.max(0, document.querySelector('.status').getBoundingClientRect().top + scrollY - 70)); toastOff(); }); await pg.screenshot({ path: path.join(shots, 'perch32_profile.png') }); }
  await pg.click('.clbar.ckbar'); await pg.waitForSelector('#gal .cksum');
  const h = await pg.evaluate(() => ({ trades: [...document.querySelectorAll('#gal .trade')].map(e => e.innerText.replace(/\s+/g, ' ').trim()), rows: document.querySelectorAll('#gal .srow').length, on: document.querySelectorAll('#gal .srow .tick.on').length,
    crm: [...document.querySelectorAll('#gal a.ckcrm')].map(a => ({ t: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), tgt: a.target, tick: !!a.querySelector('.tick.on') })) }));
  ok(JSON.stringify(h.trades) === JSON.stringify(['Roofing shot list 2 of 7 done', 'Gutters shot list 1 of 7 done']) && h.rows === 14 && h.on === 3, 'the hub: each trade\'s shot list with its own count, done from real photos', h);
  const C = h.crm;
  ok(C.length === 4 && /^Roofing inspection checklist Done/.test(C[0].t) && C[0].tick && /^General inspection checklist Done/.test(C[1].t) && C[1].tick && /^Window measure sheet 3 windows/.test(C[2].t) && !C[2].tick && /Open this job’s checklists in the Cardinal app/.test(C[3].t), 'the Cardinal app\'s checklists are shown (done, with a tick), the window measure sheet as a link only, and a way to the app', C);
  ok(C.every(x => /#p\/a1\/checklists$/.test(x.href) && x.tgt === '_blank'), 'each links to the job\'s Checklists tab in the Cardinal app, not a copy', C.map(x => x.href));
  await pg.click('main .top [data-go="profile"]'); await pg.waitForSelector('.clbar.ckbar');
  ok(await pg.evaluate(() => S.view === 'profile'), 'Back from Checklists is the client page');
});
await T('c3: Can\'t take it from the hub', async () => {
  await OPEN(pg, 'c3'); await pg.click('.clbar.ckbar'); await pg.waitForSelector('#gal .srow .cant');
  await pg.click('#gal .srow[data-skey="gutters.old-gutters-each-run"] .cant'); await pg.waitForSelector('#pick [data-why="2"]');
  await pg.click('#pick [data-why="2"]');
  await pg.waitForFunction(() => !!document.querySelector('#gal .srow[data-skey="gutters.old-gutters-each-run"] .tick.ex'), null, { timeout: 8000 });
  ok(/Gutters shot list 1 of 7 done/.test(await txt(pg, '#gal .trade')) && /shots? missing|checklists? to finish/.test(await txt(pg, '.cksum')) && !/ of /.test(await txt(pg, '.cksum')), 'Can\'t take it posts to the chat and the shot counts on its list', [await txt(pg, '#gal .trade'), await txt(pg, '.cksum')]);
});
await T('a lead', async () => {
  await OPEN(pg, 'b2');
  ok(await pg.locator('.clbar').count() === 0 && await pg.locator('.smiss').count() === 0, 'a lead with no checklist has no Checklists bar and no missing line');
  await OPEN(pg, 'k32');
  ok(await txt(pg, '.clbar.ckbar') === 'Checklists 1 of 1 done' && await pg.locator('.clbar.ckbar.done').count() === 1, 'a lead whose roofing inspection checklist is saved: 1 of 1 done, not yellow');
  await pg.click('.clbar.ckbar'); await pg.waitForSelector('#gal .cksum');
  ok(/The shot list starts when the job is scheduled\./.test(await txt(pg, '#gal')), 'its hub says the shot list starts when the job is scheduled');
});
ok(pg.errs.length === 0, 'no page errors on the phone', pg.errs);

/* ---- Theo: the other Coming-soon controls are still there ---- */
await T('Theo', async () => {
  const pt = await mk({ width: 390, height: 844 }, '?wide');
  await pt.click('#menuBtn'); await pt.waitForSelector('#drawer .mrow');
  const s = await pt.evaluate(() => [...document.querySelectorAll('#drawer [data-soon]')].map(e => e.dataset.soon));
  ok(JSON.stringify(s) === '["Showcase"]' && await pt.locator('#drawer .mrow[data-go="checklists"]').count() === 1, 'for Theo the menu keeps Showcase as Coming soon; only Checklists went live', s);
  await pt.evaluate(() => closeOver()); await OPEN(pt, 'a1');
  const c = await pt.evaluate(() => [...document.querySelectorAll('#app [data-soon]')].map(e => e.dataset.soon).sort());
  /* perch 38: Report is live now (gate_perch34); Send and Estimate are still to come */
  ok(JSON.stringify(c) === JSON.stringify(['Estimates', 'Sending to the homeowner']), 'for Theo a client page keeps Send and Estimate as Coming soon', c);
  ok(pt.errs.length === 0, 'no page errors for Theo', pt.errs);
});

/* ---- a computer ---- */
await T('desk', async () => {
  const pd = await mk({ width: 1720, height: 1000 });
  await OPEN(pd, 'a1');
  const t = await pd.evaluate(() => [...document.querySelectorAll('.dtabs .dtab')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
  ok(t.includes('Checklists 2 of 4') && await pd.locator('.dinfo2 .clbar.ckbar').count() === 1, 'at a computer: a Checklists tab beside Photos and By shot, and the bar in the status card', t);
  await pd.click('.dtabs .dtab[data-go="checks"]'); await pd.waitForSelector('#gal .cksum');
  ok(await pd.evaluate(() => document.querySelector('.dtab[data-go="checks"]').getAttribute('aria-selected') === 'true' && document.querySelector('.dtab[data-go="shots"]').getAttribute('aria-selected') === 'false'), 'the Checklists tab shows the hub and is the one selected');
  ok(pd.errs.length === 0, 'no page errors at a computer', pd.errs);
});

await browser.close();
console.log(fails ? 'RED: ' + fails + ' of ' + n + ' failed' : 'GREEN: all ' + n + ' passed');
process.exit(fails ? 1 : 0);
