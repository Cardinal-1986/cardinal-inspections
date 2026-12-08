// gate_perch33.mjs — perch 33: the window checklist. Headless Chromium against gate_perch1.mjs's fake database (read out
// of that file, so the two never drift) plus two made-up window jobs; then the Cardinal app's OWN window measure sheet
// code (index.html <script id="cr-wms-script">, build 1513) reads what Perch wrote, to prove the shape is the one it reads.
// Usage: node gate_perch33.mjs [path-to-perch-index.html] [path-to-crm-index.html] [screenshot-folder]
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
// Every name, address and size below is made up.
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || 'perch/index.html');
const crmFile = path.resolve(process.argv[3] || path.join(path.dirname(file), '..', 'index.html'));
const shots = process.argv[4] || '';
let fails = 0, n = 0;
const ok = (c, what, d) => { n++; if (!c) fails++; let s = ''; if (!c && d !== undefined) { try { s = ' — ' + JSON.stringify(d).slice(0, 900); } catch (e) {} } console.log((c ? 'PASS ' : 'FAIL ') + what + s); };
const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 600) + ')'); } };
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(2); }, 240000).unref();

const g1 = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'gate_perch1.mjs'), 'utf8');
const a = g1.indexOf('const FAKE = () => {'), b = g1.indexOf('\nconst browser = await chromium.launch');
if (a < 0 || b < 0) { console.log('FAIL could not find FAKE in gate_perch1.mjs'); process.exit(1); }
const FAKE = '(' + g1.slice(a + 'const FAKE = '.length, b).trim().replace(/;$/, '') + ')();';

/* the sheet's own blank window (index.html wmsBlank) - the keys every written window must have, no more, no fewer */
const BLANK = (o) => Object.assign({ floor: '1', room: '', side: '', now: '', going: '', same: false, material: '', color_in: '', color_out: '', w: '', wf: '', h: '', hf: '', glass: [], grids: '', notes: '' }, o);
const SHEET = { brand: 'ProVia', job: 'Replacement', rep: 'Test Rep', date: '2026-12-01', notes: 'Ladder on the left side', windows: [
  BLANK({ room: 'Kitchen', side: 'B', now: 'Double-hung', same: true, w: '35', wf: '1/2', h: '47', hf: '' }),
  BLANK({ room: 'Living room', side: 'F', now: 'Picture', same: true }),
  BLANK({ floor: '2', room: 'Bedroom', side: 'F', now: 'Double-hung', same: true, w: '30', h: '54' }) ] };
const PRE = (sheet) => {
  window.__projAdd = [
    { id: 'w1', name: 'Test Wren', address: '41 Wren Way, Dayton, OH', street: '41 Wren Way', city: 'Dayton', stage: 'Lead', checklist: JSON.stringify({ trades: ['Windows'] }) },
    { id: 'w2', name: 'Test Willow', address: '42 Willow Ct, Dayton, OH', street: '42 Willow Ct', city: 'Dayton', stage: 'Lead', checklist: JSON.stringify({ trades: ['Windows'], win_measure: sheet }) }
  ];
};
const POST = () => {
  const C = window.PERCH_TEST_CLIENT, gs = C.auth.getSession;
  C.auth.getSession = (...x) => Promise.resolve(gs.apply(C.auth, x)).then(r => { if (r && r.data && r.data.session) r.data.session.access_token = 'test-token'; return r; });
  window.__ai = [];
  const f0 = window.fetch;
  window.fetch = (u, o) => { if (String(u).indexOf('/api/analyze') !== -1) { const body = JSON.parse(o.body); window.__ai.push({ auth: o.headers.Authorization, q: body.question, img: (body.image || '').length, mime: body.mime });
      return Promise.resolve(new Response(JSON.stringify({ text: 'Rough guess: {"w": 36, "h": 60}', via: 'test' }), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
    return f0(u, o); };
};
const CK = (pg, id) => pg.evaluate((id) => new Promise(res => window.PERCH_TEST_CLIENT.from('projects').select('checklist').eq('id', id).limit(1).then(r => res(JSON.parse(r.data[0].checklist)))), id);

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const mk = async (vp) => {
  const ctx = await browser.newContext({ viewport: vp, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await ctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(6000);
  pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e)));
  await pg.addInitScript(PRE, SHEET); await pg.addInitScript({ content: FAKE }); await pg.addInitScript(POST);
  await pg.goto(pathToFileURL(file).href);
  await pg.waitForFunction(() => window.S && S.user && S.clients && S.clients.some(p => p.id === 'w2'), null, { timeout: 10000 });
  return pg;
};
const txt = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const OPEN = async (pg, id) => { await pg.evaluate((id) => openClient(id), id); await pg.waitForFunction((id) => S.pid === id && S.view === 'profile' && !document.querySelector('main[data-opening]'), id); };
const cards = (pg) => pg.evaluate(() => [...document.querySelectorAll('#winck .wcard, #gal .wcard')].map(c => c.dataset.wid));
const card = (i) => '#gal .wcard:nth-of-type(' + (i + 1) + ')';
const nth = async (pg, i) => { const ids = await cards(pg); return '#gal .wcard[data-wid="' + ids[i] + '"]'; };
let JN = 0;   /* a different picture each time: Perch drops a second copy of the same file */
const JPG = async (pg) => Buffer.from(await pg.evaluate((k) => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); x.fillStyle = '#ccc'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#7aa'; x.fillRect(220 + k * 30, 100, 200, 300); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; }, JN++), 'base64');
const ADD = async (pg) => { const before = (await cards(pg)).length; await pg.click('#gal [data-wact="add"]'); await pg.waitForFunction((k) => document.querySelectorAll('#gal .wcard').length === k + 1, before); return nth(pg, before); };
const PHOTO = async (pg, sel) => {
  await pg.click(sel + ' .takeit'); await pg.waitForSelector('#pick #pCam');
  const h3 = await txt(pg, '#pick h3');
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#pick #pCam')]);
  await fc.setFiles({ name: 'w.jpg', mimeType: 'image/jpeg', buffer: await JPG(pg) });
  await pg.waitForSelector(sel + ' .wphoto .ph img', { timeout: 10000 });
  return h3;
};
const MEAS = async (pg, sel, w, wf, h, hf) => { await pg.fill(sel + ' input[data-wm="w"]', w); await pg.selectOption(sel + ' select[data-wm="wf"]', wf); await pg.fill(sel + ' input[data-wm="h"]', h); await pg.selectOption(sel + ' select[data-wm="hf"]', hf); };

const pg = await mk({ width: 390, height: 844 });
let ids = [];
await T('w2: the way in', async () => {
  await OPEN(pg, 'w2');
  ok(await txt(pg, '.clbar.ckbar') === 'Checklists Windows', 'a window lead with no other checklist gets a Checklists bar (the way into the window checklist)', await txt(pg, '.clbar.ckbar'));
  await pg.click('.clbar.ckbar'); await pg.waitForSelector('#gal #winsec');
  ok(await pg.locator('#gal .wcard').count() === 0 && await pg.locator('#gal [data-wact="send"][disabled]').count() === 1, 'the hub has a Windows section; with no cards, Send to estimate is off');
});
await T('cards', async () => {
  /* A: Kitchen, measured 36 x 48 (the sheet says 35 1/2 x 47: a conflict) */
  const A = await ADD(pg);
  ok(await pg.evaluate(() => document.activeElement && document.activeElement.matches('.wcard .wroom')), 'Add a window opens a new card with the room box ready');
  await pg.click(A + ' [data-wact="room"][data-v="Kitchen"]'); await MEAS(pg, A, '36', '', '48', '');
  ok(/^Measured 36 × 48 in\.$/.test(await txt(pg, A + ' .wsize')), 'a typed size reads "Measured"', await txt(pg, A + ' .wsize'));
  /* B: Living room, a photo, the AI's rough size (the sheet has the room with no size) */
  const B = await ADD(pg);
  await pg.click(B + ' [data-wact="room"][data-v="Living room"]');
  ok(await pg.locator(B + ' [data-wact="ai"]').count() === 0, 'no AI read before the window has a photo');
  const h3 = await PHOTO(pg, B);
  ok(h3 === 'Window 2', 'Take it opens the camera sheet named for the window', h3);
  await pg.waitForFunction(() => window.__calls.inserts.some(x => x.table === 'project_photos' && x.row.project_id === 'w2'), null, { timeout: 15000 });
  const row = await pg.evaluate(() => window.__calls.inserts.filter(x => x.table === 'project_photos' && x.row.project_id === 'w2').map(x => x.row).pop());
  ok(row && /^win\.w/.test(row.shot_key) && row.source === 'camera' && row.taken_at, 'the window photo is saved on the job like every Perch shot: camera, stamped, on its own shot key', row);
  await pg.click(B + ' [data-wact="ai"]');
  await pg.waitForFunction((s) => /AI estimate/.test((document.querySelector(s + ' .wsize') || {}).innerText || ''), B, { timeout: 15000 });
  const ai = await pg.evaluate(() => window.__ai[0]);
  ok(ai && ai.auth === 'Bearer test-token' && ai.img > 100 && /rough opening/.test(ai.q) && ai.mime === 'image/jpeg', 'the rough size is read through /api/analyze (the app\'s own photo AI), signed in, with the photo', ai);
  ok(await txt(pg, B + ' .wsize') === 'AI estimate, verify about 36 × 60 in.' && await pg.evaluate((s) => document.querySelector(s + ' .wsize').classList.contains('est'), B), 'the AI size says "AI estimate, verify" (amber)', await txt(pg, B + ' .wsize'));
  if (shots) { await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), B); await pg.evaluate(() => window.scrollBy(0, -60)); await pg.evaluate(() => toastOff()); await pg.screenshot({ path: path.join(shots, 'perch33_card.png') }); }
  await MEAS(pg, B, '37', '1/4', '59', '');
  ok(/^Measured 37 1\/4 × 59 in\.$/.test(await txt(pg, B + ' .wsize')), 'a measured entry replaces the AI estimate', await txt(pg, B + ' .wsize'));
  await MEAS(pg, B, '', '', '', '');
  ok(await txt(pg, B + ' .wsize') === 'AI estimate, verify about 36 × 60 in.', 'cleared, the AI estimate (still unverified) comes back', await txt(pg, B + ' .wsize'));
  /* C: 2nd floor Bedroom, measured the same as the sheet */
  const C = await ADD(pg);
  await pg.click(C + ' [data-wact="fl"][data-v="2"]'); await pg.click(C + ' [data-wact="room"][data-v="Bedroom"]'); await MEAS(pg, C, '30', '', '54', '');
  /* D: 2nd floor, a typed room, measured: new */
  const D = await ADD(pg);
  ok(await pg.evaluate((s) => document.querySelector(s + ' [data-wact="fl"][data-v="2"]').getAttribute('aria-pressed') === 'true', D), 'a new card starts on the floor of the one before');
  await pg.fill(D + ' .wroom', 'Bath upstairs'); await MEAS(pg, D, '24', '1/4', '36', '');
  /* E: basement, no room: not sent */
  const E = await ADD(pg); await pg.click(E + ' [data-wact="fl"][data-v="B"]');
  /* F: 2nd floor Hall, photo + AI only: new, as a note */
  const F = await ADD(pg); await pg.click(F + ' [data-wact="fl"][data-v="2"]'); await pg.fill(F + ' .wroom', 'Hall');
  await PHOTO(pg, F);
  await pg.click(F + ' [data-wact="ai"]');
  await pg.waitForFunction((s) => /AI estimate/.test((document.querySelector(s + ' .wsize') || {}).innerText || ''), F, { timeout: 15000 });
  ids = await cards(pg);
  ok(ids.length === 6 && /^6 windows/.test(await txt(pg, '#gal .wsum')) && /1st floor 2 · 2nd floor 3 · Basement 1/.test(await txt(pg, '#gal .wsum')), 'one card per window; the total by floor on top', await txt(pg, '#gal .wsum'));
  await pg.waitForFunction(() => { try { return (JSON.parse(S.clients.find(p => p.id === 'w2').checklist).perch_windows || { list: [] }).list.length === 6; } catch (e) { return false; } }, null, { timeout: 8000 });
  const c = await CK(pg, 'w2');
  ok(c.perch_windows.list.length === 6 && JSON.stringify(c.win_measure) === JSON.stringify(SHEET) && JSON.stringify(c.trades) === '["Windows"]', 'the cards are kept on the job (checklist.perch_windows); the Cardinal app\'s sheet is untouched until Send', c.perch_windows);
});
const before = await CK(pg, 'w2').catch(() => null);
await T('the confirm screen', async () => {
  await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 2 new, 2 already measured', 'confirm: "N windows → street, X new, Y already measured"', await txt(pg, '#wsendLine'));
  const f = await txt(pg, '#pick .wfacts');
  ok(!/measured sizes? fills?/.test(f) && /2 AI estimates go in as a note marked NOT measured/.test(f) && /1 window has no room yet and is not sent/.test(f), 'it says what each kind does: AI estimates as a NOT-measured note, a window with no room not sent', f);
  const cf = await pg.evaluate(() => [...document.querySelectorAll('#pick .wcf')].map(e => e.querySelector('p').innerText.replace(/\s+/g, ' ').trim()));
  ok(cf.length === 1 && cf[0] === 'Window 1 · Kitchen CRM says 35 1/2 × 47 in., Perch says 36 × 48 in.', 'a size the sheet already has, different: "CRM says W×H, Perch says W×H"; the same size (Bedroom) is no question', cf);
  ok(await pg.evaluate(() => document.getElementById('wsendGo').disabled) && await txt(pg, '#wsendGo') === 'Pick 1 size first', 'Send waits until the conflict is picked', await txt(pg, '#wsendGo'));
  if (shots) await pg.evaluate(() => toastOff()); await pg.screenshot({ path: path.join(shots, 'perch33_confirm.png') });
  await pg.click('#pick [data-wpick="crm"]');
  ok(!(await pg.evaluate(() => document.getElementById('wsendGo').disabled)) && await txt(pg, '#wsendGo') === 'Send', 'picked: Send is on');
  /* the sheet changes in the Cardinal app while the screen is open: nothing is written, the numbers are shown again */
  await pg.evaluate(() => new Promise(res => { const P = window.PERCH_TEST_CLIENT; P.from('projects').select('checklist').eq('id', 'w2').limit(1).then(r => { const c = JSON.parse(r.data[0].checklist); c.win_measure.windows[1].w = '36'; c.win_measure.windows[1].h = '60'; P.from('projects').update({ checklist: JSON.stringify(c) }).eq('id', 'w2').select('id').then(res); }); }));
  const ups0 = await pg.evaluate(() => window.__calls.updates.length);
  await pg.click('#wsendGo'); await pg.waitForFunction(() => /changed while this was open/.test((document.querySelector('#pick .werr') || {}).innerText || ''));
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 2 new, 3 already measured' && await pg.evaluate((u) => window.__calls.updates.length === u, ups0), 'a sheet changed meanwhile: nothing written, the new counts shown to check again', await txt(pg, '#wsendLine'));
  /* put the sheet back as it was and send */
  await pg.evaluate(() => new Promise(res => { const P = window.PERCH_TEST_CLIENT; P.from('projects').select('checklist').eq('id', 'w2').limit(1).then(r => { const c = JSON.parse(r.data[0].checklist); c.win_measure.windows[1].w = ''; c.win_measure.windows[1].h = ''; P.from('projects').update({ checklist: JSON.stringify(c) }).eq('id', 'w2').select('id').then(res); }); }));
  await pg.click('#pick #wsendNo'); await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 2 new, 2 already measured', 'opened again: the first counts', await txt(pg, '#wsendLine'));
  await pg.click('#pick [data-wpick="crm"]'); await pg.click('#wsendGo');
  await pg.waitForFunction(() => !document.querySelector('#pick.wsheet'), null, { timeout: 8000 });
});
let sent = null;
await T('what was written', async () => {
  sent = await CK(pg, 'w2'); const wm = sent.win_measure, W = wm.windows;
  ok(['brand', 'job', 'rep', 'date', 'notes'].every(k => wm[k] === SHEET[k]), 'the sheet\'s own header (brand, job, rep, date, notes) is kept', wm);
  ok(W.length === 5 && W.every(w => JSON.stringify(Object.keys(w).sort()) === JSON.stringify(Object.keys(BLANK({})).sort())), 'five windows (three there + two new), every one in the sheet\'s exact window shape', W.map(w => Object.keys(w).length));
  ok(JSON.stringify(W[0]) === JSON.stringify(SHEET.windows[0]) && JSON.stringify(W[2]) === JSON.stringify(SHEET.windows[2]), 'Kitchen (CRM kept, picked) and Bedroom (same size) are byte for byte what the Cardinal app had', [W[0], W[2]]);
  ok(W[1].w === '' && W[1].h === '' && W[1].now === 'Picture' && W[1].notes === 'Perch AI estimate: rough opening about 36 × 60 in. NOT measured, verify before ordering.', 'Living room (blank in the CRM, AI only): the size stays blank; the estimate goes in as a NOT measured note', W[1]);
  ok(JSON.stringify(W[3]) === JSON.stringify(BLANK({ floor: '2', room: 'Bath upstairs', w: '24', wf: '1/4', h: '36' })), 'a new measured window: floor, room and the size in the sheet\'s own fields and units (inches, fraction)', W[3]);
  ok(JSON.stringify(W[4]) === JSON.stringify(BLANK({ floor: '2', room: 'Hall', notes: 'Perch AI estimate: rough opening about 36 × 60 in. NOT measured, verify before ordering.' })), 'a new AI-only window: no size, the estimate flagged in its note', W[4]);
  ok(!W.some(w => w.room === '' && w.floor === 'B'), 'the window with no room was not sent');
  ok(sent.perch_windows && sent.perch_windows.sent_at && sent.perch_windows.list.length === 6, 'the cards stay on the job, marked sent');
});
await T('send again, Use Perch', async () => {
  await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 0 new, 3 already measured', 'sent twice: nothing doubles (0 new)', await txt(pg, '#wsendLine'));
  await pg.click('#pick [data-wpick="perch"]'); await pg.click('#wsendGo');
  await pg.waitForFunction(() => !document.querySelector('#pick.wsheet'), null, { timeout: 8000 });
  const W = (await CK(pg, 'w2')).win_measure.windows;
  ok(W.length === 5 && W[0].w === '36' && W[0].wf === '' && W[0].h === '48' && W[0].now === 'Double-hung' && W[0].side === 'B', 'Use Perch: only that window\'s size changes, the rest of it stays', W[0]);
  ok(W.filter(w => /^Perch AI estimate/.test(w.notes)).length === 2 && W.every(w => (w.notes.match(/Perch AI estimate/g) || []).length <= 1), 'the AI note is not repeated on a second send');
  sent = await CK(pg, 'w2');
});
await T('w1: a window job with no sheet yet', async () => {
  await OPEN(pg, 'w1'); await pg.click('.clbar.ckbar'); await pg.waitForSelector('#gal #winsec');
  const A = await ADD(pg); await pg.click(A + ' [data-wact="room"][data-v="Kitchen"]'); await MEAS(pg, A, '30', '', '40', '1/2');
  if (shots) { await pg.evaluate(() => window.scrollTo(0, document.getElementById('winsec').getBoundingClientRect().top + scrollY - 70)); await pg.evaluate(() => toastOff()); await pg.screenshot({ path: path.join(shots, 'perch33_list.png') }); }
  await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '1 window → 41 Wren Way, 1 new, 0 already measured', 'no sheet yet: all new', await txt(pg, '#wsendLine'));
  await pg.click('#wsendGo'); await pg.waitForFunction(() => !document.querySelector('#pick.wsheet'), null, { timeout: 8000 });
  const wm = (await CK(pg, 'w1')).win_measure;
  ok(wm && wm.brand === '' && wm.job === '' && /^\d{4}-\d\d-\d\d$/.test(wm.date) && wm.notes === '' && JSON.stringify(wm.windows) === JSON.stringify([BLANK({ room: 'Kitchen', w: '30', h: '40', hf: '1/2' })]), 'a new sheet in the app\'s own fresh shape', wm);
});
ok(pg.errs.length === 0, 'no page errors on the phone', pg.errs);

/* ---- the Cardinal app reads what Perch wrote, with its own code ---- */
await T('the CRM reads it', async () => {
  if (!sent) throw new Error('nothing was sent');
  const html = fs.readFileSync(crmFile, 'utf8'), i0 = html.indexOf('<script id="cr-wms-script">'), i1 = html.indexOf('</script>', i0);
  if (i0 < 0) throw new Error('no cr-wms-script in ' + crmFile);
  const code = html.slice(i0 + '<script id="cr-wms-script">'.length, i1);
  const ctx = await browser.newContext(); const cp = await ctx.newPage(); cp.errs = []; cp.on('pageerror', e => cp.errs.push(String(e)));
  await cp.setContent('<button id="pWinMeasureBtn"></button><div id="cr-wms" hidden></div>');
  const r = await cp.evaluate(([code, ck]) => {
    window.currentProject = { id: 'w2', name: 'Test Willow', street: '42 Willow Ct', checklist: JSON.stringify(ck) };
    window.parseCkAll = (p) => JSON.parse(p.checklist || '{}');
    (0, eval)(code);
    window.CardinalWindowMeasure.toggle();
    const st = window.CardinalWindowMeasure.state(), d = st.data;
    const needs = [...document.querySelectorAll('#cr-wms .wms-card')].map(c => ({ t: c.querySelector('.wms-sumt').innerText.replace(/\s+/g, ' '), need: (c.querySelector('.wms-need') || {}).innerText || '' }));
    const sheet = window.CardinalWindowMeasure.sheetHtml(window.currentProject, d);
    return { open: st.open, windows: d.windows, btn: document.getElementById('pWinMeasureBtn').textContent, needs, notMeasured: (sheet.match(/NOT MEASURED/g) || []).length, aiNotes: (sheet.match(/Perch AI estimate/g) || []).length };
  }, [code, sent]);
  ok(r.open && JSON.stringify(r.windows) === JSON.stringify(sent.win_measure.windows), 'the Cardinal app\'s own sheet code (cr-wms-script) reads every window exactly as Perch wrote it: nothing dropped, nothing re-shaped', r.windows);
  ok(r.btn === 'Window measure sheet · 5', 'its button counts the five windows', r.btn);
  const need = r.needs.filter(x => x.need === 'Needs size').map(x => x.t);
  ok(need.length === 2 && /Living room/.test(need[0]) && /Hall/.test(need[1]), 'the two AI-only windows still say "Needs size" in the Cardinal app', r.needs);
  ok(r.notMeasured === 2 && r.aiNotes === 2, 'its printed sheet prints NOT MEASURED for those two, with the AI estimate beside it as a note', r);
  ok(cp.errs.length === 0, 'no page errors in the Cardinal app\'s sheet', cp.errs);
});

/* ---- a computer: the tab ---- */
await T('desk', async () => {
  const pd = await mk({ width: 1720, height: 1000 });
  await OPEN(pd, 'w1');
  const t = await pd.evaluate(() => [...document.querySelectorAll('.dtabs .dtab')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
  ok(t.includes('Checklists'), 'at a computer a window job has a Checklists tab', t);
  await pd.click('.dtabs .dtab[data-go="checks"]'); await pd.waitForSelector('#gal #winsec');
  await ADD(pd);
  ok(await pd.locator('#gal .wcard').count() === 1 && (await pd.locator('#gal .wcard .takeit').innerText()).trim() === 'Upload', 'a window card can be added there; at a computer the photo button uploads');
  ok(pd.errs.length === 0, 'no page errors at a computer', pd.errs);
});

await browser.close();
console.log(fails ? 'RED: ' + fails + ' of ' + n + ' failed' : 'GREEN: all ' + n + ' passed');
process.exit(fails ? 1 : 0);
