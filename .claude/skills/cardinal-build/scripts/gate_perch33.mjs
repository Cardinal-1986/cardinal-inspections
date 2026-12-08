// gate_perch33.mjs — perch 33/35: the window checklist (perch 35: card design A+C, what's there, going in, 3rd floor, the count). Headless Chromium against gate_perch1.mjs's fake database (read out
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
const BLANK = (o) => Object.assign({ floor: '1', room: '', side: '', now: '', going: '', same: false, material: '', color_in: '', color_out: '', w: '', wf: '', h: '', hf: '', glass: [], grids: '', notes: '', color_now: '', grids_now: '', glass_now: '' }, o);   /* = wmsBlank, index.html 1543 */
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
      return Promise.resolve(new Response(JSON.stringify({ text: 'Rough guess: {"w": 36, "h": 60, "type": "Double-hung", "color": "white", "grids": true, "glass": "clear"}', via: 'test' }), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
    return f0(u, o); };
};
const CK = (pg, id) => pg.evaluate((id) => new Promise(res => window.PERCH_TEST_CLIENT.from('projects').select('checklist').eq('id', id).limit(1).then(r => res(JSON.parse(r.data[0].checklist)))), id);

let IMGBUF = null;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const mk = async (vp) => {
  const ctx = await browser.newContext({ viewport: vp, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await ctx.route('**/*', (r) => { const u = r.request().url(); if (IMGBUF && r.request().resourceType() === 'image' && /^https?:/.test(u)) return r.fulfill({ status: 200, contentType: 'image/jpeg', body: IMGBUF });   /* the fake storage's photo links show the last test photo */
    return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(6000);
  pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e)));
  await pg.addInitScript(PRE, SHEET); await pg.addInitScript({ content: FAKE }); await pg.addInitScript(POST);
  await pg.goto(pathToFileURL(file).href);
  await pg.waitForFunction(() => window.S && S.user && S.clients && S.clients.some(p => p.id === 'w2'), null, { timeout: 10000 });
  return pg;
};
const txt = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const OPEN = async (pg, id) => { await pg.evaluate((id) => openClient(id), id); await pg.waitForFunction((id) => S.pid === id && S.view === 'profile' && !document.querySelector('main[data-opening]'), id); };
const cards = (pg) => pg.evaluate(() => [...document.querySelectorAll('#gal .wcard')].map(c => c.dataset.wid));
const nth = async (pg, i) => { const ids = await cards(pg); return '#gal .wcard[data-wid="' + ids[i] + '"]'; };
const openIds = (pg) => pg.evaluate(() => [...document.querySelectorAll('#gal .wcard.open')].map(c => c.dataset.wid));
const pill = (pg, sel) => txt(pg, sel + ' .wrow .wpill');
let JN = 0;   /* a different picture each time: Perch drops a second copy of the same file */
const JPG = async (pg) => Buffer.from(await pg.evaluate((k) => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); x.fillStyle = '#ccc'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#7aa'; x.fillRect(220 + k * 30, 100, 200, 300); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; }, JN++), 'base64');
const JPG1 = async (pg) => (IMGBUF = await JPG(pg));
const ADD = async (pg) => { const before = (await cards(pg)).length; await pg.click('#gal [data-wact="add"]'); await pg.waitForFunction((k) => document.querySelectorAll('#gal .wcard').length === k + 1, before); return nth(pg, before); };
const TAP = async (pg, sel) => { if (!(await pg.evaluate((s) => document.querySelector(s).classList.contains('open'), sel))) await pg.click(sel + ' .wrow'); await pg.waitForSelector(sel + '.open .wbody'); };
const PHOTO = async (pg, sel) => {
  await TAP(pg, sel); await pg.click(sel + ' .wtake'); await pg.waitForSelector('#pick #pCam');
  const h3 = await txt(pg, '#pick h3');
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#pick #pCam')]);
  await fc.setFiles({ name: 'w.jpg', mimeType: 'image/jpeg', buffer: await JPG1(pg) });
  await pg.waitForSelector(sel + ' .wthumb img', { timeout: 10000 });
  return h3;
};
const ROOMCHIP = async (pg, sel, v) => { await pg.click(sel + ' [data-wact="rooms"]'); await pg.click(sel + ' [data-wact="room"][data-v="' + v + '"]'); };
const MEAS = async (pg, sel, w, wf, h, hf) => { await pg.fill(sel + ' input[data-wm="w"]', w); await pg.selectOption(sel + ' select[data-wm="wf"]', wf); await pg.fill(sel + ' input[data-wm="h"]', h); await pg.selectOption(sel + ' select[data-wm="hf"]', hf); };
const AIREAD = async (pg, sel) => { await pg.click(sel + ' [data-wact="ai"]'); await pg.waitForFunction((s) => /verify/i.test((document.querySelector(s + ' .wrow .wpill') || {}).innerText || ''), sel, { timeout: 15000 }); };
const SHOT = async (pg, name) => { if (!shots) return; await pg.evaluate(() => toastOff());
  /* the fake database's uploaded photos are a 1-pixel placeholder: show the test photo in their place, for the picture only */
  if (IMGBUF) await pg.evaluate((b) => document.querySelectorAll('#gal .wthumb img').forEach(i => { if (!i.naturalWidth) i.src = 'data:image/jpeg;base64,' + b; }), IMGBUF.toString('base64'));
  await pg.waitForTimeout(150); await pg.screenshot({ path: path.join(shots, name) }); };
const AINOTE = 'Perch AI estimate: rough opening about 36 × 60 in. NOT measured, verify before ordering.';

const pg = await mk({ width: 390, height: 844 });
let ids = [];
await T('w2: the way in', async () => {
  await OPEN(pg, 'w2');
  ok(await txt(pg, '.clbar.ckbar') === 'Checklists 0 of 1 done', 'a window lead with no other checklist: its Checklists bar counts the window checklist ("0 of 1 done")', await txt(pg, '.clbar.ckbar'));
  await pg.click('.clbar.ckbar'); await pg.waitForSelector('#gal #winsec');
  ok(await pg.locator('#gal .wcard').count() === 0 && await pg.locator('#gal [data-wact="send"][disabled]').count() === 1 && await txt(pg, '#gal .whd') === 'Windows · 0', 'the hub has "Windows · 0"; with no windows, Send to estimate is off', await txt(pg, '#gal .whd'));
});
await T('cards', async () => {
  /* A: Kitchen, measured 36 x 48 (the sheet says 35 1/2 x 47: a conflict) */
  const A = await ADD(pg);
  ok(await pg.evaluate(() => document.activeElement && document.activeElement.matches('.wcard.open .wroom')), 'Add a window opens the new window in place with the room box ready');
  await pg.fill(A + ' .wroom', 'Kitchen'); await MEAS(pg, A, '36', '', '48', '');
  ok(await pill(pg, A) === '36 × 48 MEASURED', 'a typed size shows on its line as "W × H" over MEASURED as it is typed', await pill(pg, A));
  /* B: Living room (from the chips under Change), a photo, the AI's read */
  const B = await ADD(pg);
  ok(JSON.stringify(await openIds(pg)) === JSON.stringify([(await cards(pg))[1]]), 'only one window is open at a time (adding one closes the one before)', await openIds(pg));
  ok(await pg.locator(B + ' [data-wact="room"]').count() === 0, 'the room chips stay hidden until "Change ▾"');
  await ROOMCHIP(pg, B, 'Living room');
  ok(await pg.evaluate((s) => document.querySelector(s + ' .wroom').value, B) === 'Living room' && await txt(pg, B + ' .wrow .wtx b') === 'Living room', 'a room chip under "Change ▾" sets the room', await txt(pg, B + ' .wrow .wtx'));
  ok(await pg.locator(B + ' [data-wact="ai"]').count() === 0 && await pill(pg, B) === '— NO SIZE', 'no AI read before the window has a photo; its line says "—" over NO SIZE', await pill(pg, B));
  const h3 = await PHOTO(pg, B);
  ok(h3 === 'Window 2', 'Take the photo opens the camera sheet named for the window', h3);
  await pg.waitForFunction(() => window.__calls.inserts.some(x => x.table === 'project_photos' && x.row.project_id === 'w2'), null, { timeout: 15000 });
  const row = await pg.evaluate(() => window.__calls.inserts.filter(x => x.table === 'project_photos' && x.row.project_id === 'w2').map(x => x.row).pop());
  ok(row && /^win\.w/.test(row.shot_key) && row.source === 'camera' && row.taken_at, 'the window photo is saved on the job like every Perch shot: camera, stamped, on its own shot key', row);
  ok(await pg.locator(B + ' .wtake').count() === 0 && (await txt(pg, B + ' .wlinks')).startsWith('Retake photo') && /Remove$/.test(await txt(pg, B + ' .wlinks')), 'with a photo: "Retake photo" and "Remove" as links', await txt(pg, B + ' .wlinks'));
  await AIREAD(pg, B);
  const ai = await pg.evaluate(() => window.__ai[0]);
  ok(ai && ai.auth === 'Bearer test-token' && ai.img > 100 && /rough opening/.test(ai.q) && /type: one of Double-hung/.test(ai.q) && /frame colour/.test(ai.q) && /grids/.test(ai.q) && /obscure/.test(ai.q) && ai.mime === 'image/jpeg', 'one AI read (/api/analyze, signed in, with the photo) asks for the size, type, colour, grids and glass', ai);
  ok(await pill(pg, B) === '≈ 36 × 60 VERIFY', 'an AI-only size is "≈ W × H" over VERIFY', await pill(pg, B));
  const ph = await pg.evaluate((s) => [document.querySelector(s + ' input[data-wm="w"]').placeholder, document.querySelector(s + ' input[data-wm="h"]').placeholder, document.querySelector(s + ' input[data-wm="w"]').value], B);
  ok(JSON.stringify(ph) === '["36","60",""]', 'the AI\'s size is the grey placeholder in the W and H boxes, not a value', ph);
  const gs = await pg.evaluate((s) => { const q = (k) => document.querySelector(s + ' [data-wx="' + k + '"]'); return { now: q('now').value, color: q('color_now').value, grids: q('grids_now').value, glass: q('glass_now').value, marks: [...document.querySelectorAll(s + ' .wguess')].length }; }, B);
  ok(gs.now === 'Double-hung' && gs.color === 'White' && gs.grids === 'Yes' && gs.glass === 'Clear' && gs.marks === 4, 'what\'s there is prefilled from the same read (type, colour, grids, glass), each marked "AI guess"', gs);
  if (shots) { await pg.evaluate((s) => { document.querySelector(s).scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); }, B); await SHOT(pg, 'perch35_open.png'); }
  await pg.fill(B + ' [data-wx="color_now"]', 'Almond');
  ok(await pg.locator(B + ' .wguess').count() === 3, 'a guess someone changes is no longer marked a guess');
  await MEAS(pg, B, '37', '1/4', '59', '');
  ok(await pill(pg, B) === '37¼ × 59 MEASURED', 'a measured size replaces the AI\'s (with the fraction)', await pill(pg, B));
  await MEAS(pg, B, '', '', '', '');
  ok(await pill(pg, B) === '≈ 36 × 60 VERIFY', 'cleared, the AI estimate (still unverified) comes back', await pill(pg, B));
  /* C: 2nd floor Bedroom, measured the same as the sheet */
  const C = await ADD(pg);
  await pg.click(C + ' [data-wact="fl"][data-v="2"]'); await ROOMCHIP(pg, C, 'Bedroom'); await MEAS(pg, C, '30', '', '54', '');
  ok(await txt(pg, C + ' .wrow .wtx small') === '2nd floor' && await pg.locator(C + ' .wseg [data-wact="fl"]').count() === 4, 'the floor is a 1st / 2nd / 3rd / Basement switch; the line shows the floor in grey', await txt(pg, C + ' .wrow .wtx small'));
  /* D: 2nd floor, a typed room, measured: new */
  const D = await ADD(pg);
  ok(await pg.evaluate((s) => document.querySelector(s + ' [data-wact="fl"][data-v="2"]').getAttribute('aria-pressed') === 'true', D), 'a new window starts on the floor of the one before');
  await pg.fill(D + ' .wroom', 'Bath upstairs'); await MEAS(pg, D, '24', '1/4', '36', '');
  /* E: basement, no room: not sent */
  const E = await ADD(pg); await pg.click(E + ' [data-wact="fl"][data-v="B"]');
  /* F: 2nd floor Hall, photo + AI only: new, as a note */
  const F = await ADD(pg); await pg.click(F + ' [data-wact="fl"][data-v="2"]'); await pg.fill(F + ' .wroom', 'Hall');
  await PHOTO(pg, F); await AIREAD(pg, F);
  ids = await cards(pg);
  ok(ids.length === 6 && await txt(pg, '#gal .whd') === 'Windows · 6 3 to measure', 'the header: "Windows · N" and an amber "K to measure" (AI-only counts as to measure)', await txt(pg, '#gal .whd'));
  ok(await txt(pg, '#gal .wsend') === 'Send to estimate · ' + (await txt(pg, '#gal .wtodo')).replace(' to measure','') + ' to measure' && /^\d+ to measure$/.test(await txt(pg, '#gal .wtodo')), 'Send and the header show ONE count: "Send to estimate · K to measure"', [await txt(pg, '#gal .wsend'), await txt(pg, '#gal .wtodo')]);
  /* Back / Next window */
  const A2 = await nth(pg, 0); await TAP(pg, A2);
  ok(JSON.stringify(await openIds(pg)) === JSON.stringify([ids[0]]), 'tapping a line opens it and closes the other', await openIds(pg));
  await pg.click(A2 + ' [data-wact="next"]');
  ok(JSON.stringify(await openIds(pg)) === JSON.stringify([ids[1]]), 'Next window ▸ closes this one and opens the next unfinished one', await openIds(pg));
  await pg.click('#gal .wcard.open [data-wact="prev"]');
  ok(JSON.stringify(await openIds(pg)) === JSON.stringify([ids[0]]), '◂ Back opens the one before', await openIds(pg));
  await pg.click('#gal .wcard.open .wrow');
  ok((await openIds(pg)).length === 0, 'tapping the open line closes it: every window one line');
  const lines = await pg.evaluate(() => [...document.querySelectorAll('#gal .wcard')].map(c => c.querySelector('.wrow').innerText.replace(/\s+/g, ' ').trim()));
  ok(JSON.stringify(lines) === JSON.stringify(['Kitchen 1st floor 36 × 48 MEASURED', 'Living room 1st floor ≈ 36 × 60 VERIFY', 'Bedroom 2nd floor 30 × 54 MEASURED', 'Bath upstairs 2nd floor 24¼ × 36 MEASURED', 'Window 5 Basement — NO SIZE', 'Hall 2nd floor ≈ 36 × 60 VERIFY']), 'each window is one line: room, floor, size pill', lines);
  if (shots) { await pg.evaluate(() => { window.scrollTo(0, document.getElementById('winsec').getBoundingClientRect().top + scrollY - 70); }); await SHOT(pg, 'perch35_list.png'); }
  ok(await pg.evaluate(() => { const p = S.clients.find(x => x.id === 'w2'), L = winData(p).list; return L[1].ai && L[1].room && winPhotos(L[1].id).length === 1 && winDone(p, L[1]) === false; }), 'a window with a photo, a room and only the AI\'s size is NOT done');
  await pg.waitForFunction(() => { try { return (JSON.parse(S.clients.find(p => p.id === 'w2').checklist).perch_windows || { list: [] }).list.length === 6; } catch (e) { return false; } }, null, { timeout: 8000 });
  const c = await CK(pg, 'w2');
  ok(c.perch_windows.list.length === 6 && JSON.stringify(c.win_measure) === JSON.stringify(SHEET) && JSON.stringify(c.trades) === '["Windows"]', 'the windows are kept on the job (checklist.perch_windows); the Cardinal app\'s sheet is untouched until Send', c.perch_windows);
});
await T('the confirm screen', async () => {
  await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 2 new, 2 already measured', 'confirm: "N windows → street, X new, Y already measured"', await txt(pg, '#wsendLine'));
  const f = await txt(pg, '#pick .wfacts');
  ok(!/measured sizes? fills?/.test(f) && /2 AI estimates go in as a note marked NOT measured/.test(f) && /1 window has no room yet and is not sent/.test(f) && /only its blank fields are filled/.test(f), 'it says what each kind does: AI estimates as a NOT-measured note, blank fields only, a window with no room not sent', f);
  const cf = await pg.evaluate(() => [...document.querySelectorAll('#pick .wcf')].map(e => e.querySelector('p').innerText.replace(/\s+/g, ' ').trim()));
  ok(cf.length === 1 && cf[0] === 'Window 1 · Kitchen CRM says 35 1/2 × 47 in., Perch says 36 × 48 in.', 'a size the sheet already has, different: "CRM says W×H, Perch says W×H"; the same size (Bedroom) is no question', cf);
  ok(await pg.evaluate(() => document.getElementById('wsendGo').disabled) && await txt(pg, '#wsendGo') === 'Pick 1 size first', 'Send waits until the conflict is picked', await txt(pg, '#wsendGo'));
  await SHOT(pg, 'perch35_send.png');
  await pg.click('#pick [data-wpick="crm"]');
  ok(!(await pg.evaluate(() => document.getElementById('wsendGo').disabled)) && await txt(pg, '#wsendGo') === 'Send', 'picked: Send is on');
  /* the sheet changes in the Cardinal app while the screen is open: nothing is written, the numbers are shown again */
  await pg.evaluate(() => new Promise(res => { const P = window.PERCH_TEST_CLIENT; P.from('projects').select('checklist').eq('id', 'w2').limit(1).then(r => { const c = JSON.parse(r.data[0].checklist); c.win_measure.windows[1].w = '36'; c.win_measure.windows[1].h = '60'; P.from('projects').update({ checklist: JSON.stringify(c) }).eq('id', 'w2').select('id').then(res); }); }));
  const ups0 = await pg.evaluate(() => window.__calls.updates.length);
  await pg.click('#wsendGo'); await pg.waitForFunction(() => /changed while this was open/.test((document.querySelector('#pick .werr') || {}).innerText || ''));
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 2 new, 3 already measured' && await pg.evaluate((u) => window.__calls.updates.length === u, ups0), 'a sheet changed meanwhile: nothing written, the new counts shown to check again', await txt(pg, '#wsendLine'));
  await pg.evaluate(() => new Promise(res => { const P = window.PERCH_TEST_CLIENT; P.from('projects').select('checklist').eq('id', 'w2').limit(1).then(r => { const c = JSON.parse(r.data[0].checklist); c.win_measure.windows[1].w = ''; c.win_measure.windows[1].h = ''; P.from('projects').update({ checklist: JSON.stringify(c) }).eq('id', 'w2').select('id').then(res); }); }));
  await pg.click('#pick #wsendNo'); await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 2 new, 2 already measured', 'opened again: the first counts', await txt(pg, '#wsendLine'));
  await pg.click('#pick [data-wpick="crm"]'); await pg.click('#wsendGo');
  await pg.waitForFunction(() => !document.querySelector('#pick.wsheet'), null, { timeout: 8000 });
});
let sent = null, sent1 = null;
await T('what was written', async () => {
  sent = await CK(pg, 'w2'); const wm = sent.win_measure, W = wm.windows;
  ok(['brand', 'job', 'rep', 'date', 'notes'].every(k => wm[k] === SHEET[k]), 'the sheet\'s own header (brand, job, rep, date, notes) is kept', wm);
  ok(W.length === 5 && [3, 4].every(i => JSON.stringify(Object.keys(W[i]).sort()) === JSON.stringify(Object.keys(BLANK({})).sort())) && [0, 1, 2].every(i => Object.keys(SHEET.windows[i]).every(k => k in W[i])), 'five windows (three there + two new); the new ones in the sheet\'s exact window shape, the old ones keep every key they had', W.map(w => Object.keys(w).length));
  ok(JSON.stringify(W[0]) === JSON.stringify(SHEET.windows[0]) && JSON.stringify(W[2]) === JSON.stringify(SHEET.windows[2]), 'Kitchen (CRM kept, picked) and Bedroom (same size) are byte for byte what the Cardinal app had', [W[0], W[2]]);
  ok(JSON.stringify(W[1]) === JSON.stringify(Object.assign({}, SHEET.windows[1], { notes: AINOTE + '\nPerch AI guessed, check: grids now, glass now.', color_now: 'Almond', grids_now: 'Yes', glass_now: 'Clear' })), 'Living room (CRM has it with no size, AI only): size and type stay as the CRM had them; the estimate goes in as a NOT measured note; what\'s there now goes in the sheet\'s own color_now / grids_now / glass_now, and which of it is the AI\'s guess in the note', W[1]);
  ok(JSON.stringify(W[3]) === JSON.stringify(BLANK({ floor: '2', room: 'Bath upstairs', w: '24', wf: '1/4', h: '36' })), 'a new measured window: floor, room and the size in the sheet\'s own fields and units (inches, fraction)', W[3]);
  ok(JSON.stringify(W[4]) === JSON.stringify(BLANK({ floor: '2', room: 'Hall', now: 'Double-hung', notes: AINOTE + '\nPerch AI guessed, check: type now, colour now, grids now, glass now.', color_now: 'White', grids_now: 'Yes', glass_now: 'Clear' })), 'a new AI-only window: no size, the type the AI read in "now", the estimate and the guesses flagged in its note', W[4]);
  ok(!W.some(w => w.room === '' && w.floor === 'B'), 'the window with no room was not sent');
  ok(sent.perch_windows && sent.perch_windows.sent_at && sent.perch_windows.list.length === 6, 'the windows stay on the job, marked sent');
});
await T('send again, Use Perch', async () => {
  await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '5 windows → 42 Willow Ct, 0 new, 3 already measured', 'sent twice: nothing doubles (0 new)', await txt(pg, '#wsendLine'));
  await pg.click('#pick [data-wpick="perch"]'); await pg.click('#wsendGo');
  await pg.waitForFunction(() => !document.querySelector('#pick.wsheet'), null, { timeout: 8000 });
  const W = (await CK(pg, 'w2')).win_measure.windows;
  ok(W.length === 5 && W[0].w === '36' && W[0].wf === '' && W[0].h === '48' && W[0].now === 'Double-hung' && W[0].side === 'B', 'Use Perch: only that window\'s size changes, the rest of it stays', W[0]);
  ok(W.filter(w => /^Perch AI estimate/.test(w.notes)).length === 2 && W.every(w => (w.notes.match(/Perch/g) || []).length <= 3), 'the Perch note lines are not repeated on a second send', W.map(w => w.notes));
  sent = await CK(pg, 'w2');
});
await T('w1: going in, tempered, a 3rd floor, a fresh sheet', async () => {
  await OPEN(pg, 'w1'); await pg.click('.clbar.ckbar'); await pg.waitForSelector('#gal #winsec');
  await pg.click('#gal .wgo summary');
  await pg.click('#gal .wgo [data-wact="brand"][data-v="Wincore"]');
  await pg.selectOption('#gal [data-wg="type"]', 'Casement'); await pg.selectOption('#gal [data-wg="material"]', 'Vinyl');
  await pg.fill('#gal [data-wg="color_in"]', 'White'); await pg.fill('#gal [data-wg="color_out"]', 'Black'); await pg.selectOption('#gal [data-wg="grids"]', 'None');
  ok(await pg.evaluate(() => document.querySelector('#gal .wgo [data-v="Wincore"]').getAttribute('aria-pressed')) === 'true' && await pg.locator('#gal .wgo [data-wact="brand"]').count() === 3, 'Going in, once for the job: brand Wincore / ProVia / Andersen, type, material, colour, grids');
  const A = await ADD(pg); await pg.fill(A + ' .wroom', 'Kitchen'); await MEAS(pg, A, '30', '', '40', '1/2');
  const inh = await pg.evaluate((s) => document.querySelector(s + ' [data-wo="type"]').value + '/' + document.querySelector(s + ' [data-wo="color_out"]').value + '/' + document.querySelector(s).innerText.replace(/\s+/g, ' '), A);
  ok(/^Casement\/Black\/.*GOING IN · AS ALL WINDOWS/i.test(inh), 'each window inherits Going in', inh);
  await pg.check(A + ' [data-wx="tempered"]');
  const B = await ADD(pg); await pg.click(B + ' [data-wact="fl"][data-v="3"]'); await pg.fill(B + ' .wroom', 'Attic'); await MEAS(pg, B, '20', '', '30', '');
  await pg.selectOption(B + ' [data-wo="type"]', 'Awning');
  await pg.waitForFunction((s) => /this window differs/i.test((document.querySelector(s) || {}).innerText || ''), B);
  ok(await txt(pg, B + ' .wrow .wtx small') === '3rd floor', 'a window can be on the 3rd floor, and one window can differ from Going in', await txt(pg, B + ' .wrow .wtx'));
  ok(await txt(pg, '#gal .wsend') === 'Send to estimate' && await pg.locator('#gal .wtodo').count() === 0, 'every window with a room and a measured size: plain "Send to estimate", no "to measure"', await txt(pg, '#gal .wsend'));
  await pg.click('#gal [data-wact="send"]'); await pg.waitForSelector('#pick.wsheet');
  ok(await txt(pg, '#wsendLine') === '2 windows → 41 Wren Way, 2 new, 0 already measured', 'no sheet yet: all new', await txt(pg, '#wsendLine'));
  await pg.click('#wsendGo'); await pg.waitForFunction(() => !document.querySelector('#pick.wsheet'), null, { timeout: 8000 });
  sent1 = await CK(pg, 'w1'); const wm = sent1.win_measure;
  const go = { going: 'Casement', material: 'Vinyl', color_in: 'White', color_out: 'Black', grids: 'None' };
  ok(wm && wm.brand === 'Wincore' && wm.job === '' && /^\d{4}-\d\d-\d\d$/.test(wm.date) && wm.notes === '', 'a new sheet in the app\'s own fresh shape, the brand from Going in', wm);
  ok(JSON.stringify(wm.windows[0]) === JSON.stringify(BLANK(Object.assign({ room: 'Kitchen', w: '30', h: '40', hf: '1/2' }, go, { glass: ['Tempered'] }))), 'Going in fills going, material, colours and grids; tempered goes in the sheet\'s own glass list', wm.windows[0]);
  ok(JSON.stringify(wm.windows[1]) === JSON.stringify(BLANK(Object.assign({ floor: '3', room: 'Attic', w: '20', h: '30' }, go, { going: 'Awning' }))), 'the 3rd floor is written as floor \'3\' (the sheet has one since 1543); its own type wins over Going in', wm.windows[1]);
});
await T('the count', async () => {
  const p = (id) => pg.evaluate((id) => { const c = ckCount(S.clients.find(x => x.id === id)); return c.n + '/' + c.m; }, id);
  ok(await p('w1') === '0/1', 'measured windows with no photos: the window checklist is not done', await p('w1'));
  const ids1 = await cards(pg);
  for (const id of ids1) await PHOTO(pg, '#gal .wcard[data-wid="' + id + '"]');
  ok(await p('w1') === '1/1', 'every window with a photo, a room and a measured size: done (1 of 1)', await p('w1'));
  await pg.evaluate(() => go('checklists')); await pg.waitForSelector('#cklist');
  const rows = await pg.evaluate(() => [...document.querySelectorAll('#cklist .ckrow')].map(r => r.dataset.ckpid + ': ' + r.innerText.replace(/\s+/g, ' ').trim()));
  ok(rows.some(r => /^w2: Test Willow 42 Willow Ct 0 of 1 done$/.test(r)) && !rows.some(r => /^w1:/.test(r)), 'window-only jobs are on the all-jobs Checklists page (w2 open, "0 of 1 done")', rows);
  await pg.click('#ckDone');
  const rows2 = await pg.evaluate(() => [...document.querySelectorAll('#cklist .ckrow')].map(r => r.dataset.ckpid + ': ' + r.innerText.replace(/\s+/g, ' ').trim()));
  ok(rows2.some(r => /^w1: Test Wren 41 Wren Way 1 of 1 done$/.test(r)), 'a finished window job is under "Show done"', rows2);
});
ok(pg.errs.length === 0, 'no page errors on the phone', pg.errs);

/* ---- the Cardinal app reads what Perch wrote, with its own code ---- */
const CRM = async (ck, name) => {
  const html = fs.readFileSync(crmFile, 'utf8'), i0 = html.indexOf('<script id="cr-wms-script">'), i1 = html.indexOf('</script>', i0);
  if (i0 < 0) throw new Error('no cr-wms-script in ' + crmFile);
  const code = html.slice(i0 + '<script id="cr-wms-script">'.length, i1);
  const ctx = await browser.newContext(); const cp = await ctx.newPage(); cp.errs = []; cp.on('pageerror', e => cp.errs.push(String(e)));
  await cp.setContent('<button id="pWinMeasureBtn"></button><div id="cr-wms" hidden></div>');
  const r = await cp.evaluate(([code, ck, name]) => {
    window.currentProject = { id: 'x', name: name, street: '1 Test St', checklist: JSON.stringify(ck) };
    window.parseCkAll = (p) => JSON.parse(p.checklist || '{}');
    (0, eval)(code);
    window.CardinalWindowMeasure.toggle();
    const st = window.CardinalWindowMeasure.state(), d = st.data;
    const needs = [...document.querySelectorAll('#cr-wms .wms-card')].map(c => ({ t: c.querySelector('.wms-sumt').innerText.replace(/\s+/g, ' '), need: (c.querySelector('.wms-need') || {}).innerText || '' }));
    const sheet = window.CardinalWindowMeasure.sheetHtml(window.currentProject, d);
    return { open: st.open, brand: d.brand, windows: d.windows, btn: document.getElementById('pWinMeasureBtn').textContent, needs, notMeasured: (sheet.match(/NOT MEASURED/g) || []).length, aiNotes: (sheet.match(/Perch AI estimate/g) || []).length, sheet };
  }, [code, ck, name]);
  r.errs = cp.errs; await ctx.close(); return r;
};
await T('the CRM reads it', async () => {
  if (!sent) throw new Error('nothing was sent');
  const r = await CRM(sent, 'Test Willow');
  ok(r.open && JSON.stringify(r.windows) === JSON.stringify(sent.win_measure.windows.map(w => BLANK(w))), 'the Cardinal app\'s own sheet code (cr-wms-script) reads every window exactly as Perch wrote it: nothing dropped, nothing re-shaped', r.windows);
  ok(r.btn === 'Window measure sheet · 5', 'its button counts the five windows', r.btn);
  const need = r.needs.filter(x => x.need === 'Needs size').map(x => x.t);
  ok(need.length === 2 && /Living room/.test(need[0]) && /Hall/.test(need[1]), 'the two AI-only windows still say "Needs size" in the Cardinal app', r.needs);
  ok(r.notMeasured === 2 && r.aiNotes === 2, 'its printed sheet prints NOT MEASURED for those two, with the AI estimate beside it as a note', { nm: r.notMeasured, ai: r.aiNotes });
  ok(r.errs.length === 0, 'no page errors in the Cardinal app\'s sheet', r.errs);
  if (!sent1) throw new Error('w1 was not sent');
  const r1 = await CRM(sent1, 'Test Wren');
  ok(r1.brand === 'Wincore' && JSON.stringify(r1.windows) === JSON.stringify(sent1.win_measure.windows.map(w => BLANK(w))) && r1.windows[1].floor === '3' && /<td class="no">3-01<\/td><td><b>Attic<\/b>/.test(r1.sheet) && r1.errs.length === 0, 'the Cardinal app (1543) reads the Going-in fields, the brand and the 3rd-floor window (3-01) as written', r1.windows);
});

/* ---- a computer: the tab ---- */
await T('desk', async () => {
  const pd = await mk({ width: 1720, height: 1000 });
  await OPEN(pd, 'w1');
  const t = await pd.evaluate(() => [...document.querySelectorAll('.dtabs .dtab')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
  ok(t.some(x => /^Checklists/.test(x)), 'at a computer a window job has a Checklists tab', t);
  await pd.click('.dtabs .dtab[data-go="checks"]'); await pd.waitForSelector('#gal #winsec');
  await ADD(pd);
  ok(await pd.locator('#gal .wcard').count() === 1 && (await pd.locator('#gal .wcard .wtake').innerText()).trim() === 'Upload the photo', 'a window can be added there; at a computer the photo button uploads');
  ok(pd.errs.length === 0, 'no page errors at a computer', pd.errs);
});

await browser.close();
console.log(fails ? 'RED: ' + fails + ' of ' + n + ' failed' : 'GREEN: all ' + n + ' passed');
process.exit(fails ? 1 : 0);
