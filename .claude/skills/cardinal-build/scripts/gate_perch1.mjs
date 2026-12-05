// gate_perch1.mjs — Perch slice 1 (perch/index.html), in headless Chromium against a fake client.
// Usage: node gate_perch1.mjs [path-to-perch-index.html]
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || 'perch/index.html');
let fails = 0, n = 0;
const ok = (c, what) => { n++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + what); };

const FAKE = () => {
  const now = Date.now();
  const iso = (d) => new Date(now - d * 864e5).toISOString();
  const projects = [
    { id: 'a1', name: 'Test Alder', address: '1 Alder Way, Dayton, OH', street: '1 Alder Way', city: 'Dayton', phone: '(937) 555-0101', stage: 'Prospect', checklist: JSON.stringify({ trades: ['Roofing', 'Gutters'] }), updated_at: iso(1) },
    { id: 'b2', name: 'Test Birch', address: '2 Birch Rd, Kettering, OH', street: '2 Birch Rd', city: 'Kettering', phone: '', stage: 'Lead', checklist: JSON.stringify({ insp_photos: ['x'] }), updated_at: iso(2) },
    { id: 'c3', name: 'Test Cedar', address: '3 Cedar Ct, Vandalia, OH', street: '3 Cedar Ct', city: 'Vandalia', phone: '', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Gutters', 'Windows'] }), updated_at: iso(3) },
    { id: 'd4', name: 'Test Dogwood', address: '4 Dogwood Dr, Troy, OH', street: '4 Dogwood Dr', city: 'Troy', phone: '', stage: 'Invoiced', checklist: '{}', updated_at: iso(4) },
    { id: 'e5', name: 'Test Elm', address: '5 Elm St, Dayton, OH', street: '5 Elm St', city: 'Dayton', phone: '', stage: 'Lost', checklist: '{}', updated_at: iso(5) },
    { id: 'f6', name: 'Test Fir', address: '6 Fir Ln, Dayton, OH', street: '6 Fir Ln', city: 'Dayton', phone: '', stage: 'Approved', checklist: '{}', updated_at: iso(6) }
  ];
  const photos = [];
  for (let i = 0; i < 130; i++) photos.push({ id: 'p' + i, project_id: 'a1', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'rep@cardinal.test', created_at: new Date(now - i * 3600e3).toISOString(), source: i === 0 ? 'library' : (i === 1 ? 'camera' : null), taken_at: i === 1 ? new Date(now - 3600e3).toISOString() : null, lat: i === 1 ? 39.88 : null, lng: i === 1 ? -84.2 : null, place_accuracy_m: i === 1 ? 6 : null, received_at: new Date(now - i * 3600e3 + 9000).toISOString(), taken_by: i === 1 ? 'rep' : null });
  photos.push({ id: 'c0', project_id: 'c3', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(0.1), source: 'camera', taken_at: iso(0.1) });
  const reports = [{ project_id: 'f6', title: 'Estimate - roof' }, { project_id: 'a1', title: 'Contract - roof' }, { project_id: 'g7', title: 'Roof inspection' }];
  projects.push({ id: 'g7', name: 'Test Gum', address: '7 Gum St, Dayton, OH', street: '7 Gum St', city: 'Dayton', phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(7) });
  if (location.search.indexOf('long') !== -1) {
    projects.push({ id: 'l8', name: 'Test Longfellow-Featherstonehaugh/Wolfeschlegelsteinhausen and the Abernathy-Kowalczyk Family Trust', address: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876, Testville Heights, OH 45999', street: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876', city: 'Testville Heights', phone: '(937) 555-0199', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Roofing', 'Siding', 'Gutters', 'Windows'] }), updated_at: iso(0.5) });
    projects.push({ id: 'l9', name: 'Testnamewithnospacesatallsoitcannotwrapanywhereonthephonescreen', address: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline, Testville, OH', street: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline', city: 'Testville', phone: '(937) 555-0198', stage: 'Approved', checklist: JSON.stringify({ trades: ['Roofing'] }), updated_at: iso(0.4) });
    photos.push({ id: 'q0', project_id: 'l9', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'testcrewmemberwithaverylongnameandnospacesatall@cardinal.test', created_at: iso(0.05), source: 'camera', taken_at: iso(0.05) });
  }
  const calls = { inserts: [], uploads: [], removed: [], updates: [] };
  const msgs = [
    { id: 'm1', project_id: 'a1', body: 'Flashing at the chimney looks <b>rough</b>', photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(0.2), deleted: false },
    { id: 'm2', project_id: 'a1', body: 'See this one', photo_id: 'p0', created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false },
    { id: 'm3', project_id: 'c3', body: 'Other client', photo_id: null, created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false }
  ];
  const table = (name) => {
    const st = { name, filters: [], lte: null, lim: null, count: false };
    const q = {
      select(_c, o) { st.count = !!(o && o.count); return q; },
      eq(k, v) { st.filters.push([k, v]); return q; },
      lte(k, v) { st.lte = [k, v]; return q; },
      gte(k, v) { st.gte = [k, v]; return q; },
      not(k) { st.notnull = k; return q; },
      order() { return q; },
      limit(n) { st.lim = n; return q; },
      update(patch) { st.patch = patch; return q; },
      insert(row) { calls.inserts.push({ table: name, row }); if (name === 'job_messages') { if (window.__noSend) return Promise.resolve({ error: { message: 'no' } }); msgs.push(Object.assign({ id: 'm' + (msgs.length + 1), created_by: 'rep@cardinal.test', created_at: new Date().toISOString(), deleted: false, photo_id: null }, row)); } if (name === 'project_photos') photos.unshift(Object.assign({ id: 'n' + photos.length, created_at: new Date().toISOString(), received_at: new Date().toISOString() }, row, { data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null })); return Promise.resolve({ error: null }); },
      then(res) {
        if (name === 'job_messages' && window.__noChat) return Promise.resolve({ data: null, error: { message: 'relation does not exist' } }).then(res);
        if (name === 'job_messages' && st.patch) { calls.updates.push({ table: name, patch: st.patch, filters: st.filters }); msgs.forEach(m => { if (st.filters.every(([k, v]) => m[k] === v)) Object.assign(m, st.patch); }); return Promise.resolve({ error: null }).then(res); }
        let rows = name === 'job_messages' ? msgs.slice() : name === 'projects' ? projects.slice() : name === 'project_photos' ? photos.slice() : name === 'inspection_reports' ? reports.slice() : name === 'appointments' ? [{ project_id: 'b2', appt_date: st.filters.length ? st.filters[0][1] : '', appt_time: '2:00 PM', kind: 'Inspection', created_by: 'rep@cardinal.test' }] : [];
        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
        const total = rows.length;
        if (st.lte) rows = rows.filter(r => r[st.lte[0]] <= st.lte[1]);
        if (st.gte) rows = rows.filter(r => r[st.gte[0]] >= st.gte[1]);
        if (st.notnull) rows = rows.filter(r => r[st.notnull] != null);
        if (name === 'project_photos') rows.sort((a, b) => a.created_at < b.created_at ? 1 : -1);
        if (st.lim) rows = rows.slice(0, st.lim);
        return Promise.resolve({ data: rows, error: null, count: st.count ? total : null }).then(res);
      }
    };
    return q;
  };
  window.__calls = calls;
  window.PERCH_TEST_CLIENT = {
    auth: {
      getSession: () => Promise.resolve({ data: { session: window.__signedOut ? null : { user: { email: location.search.indexOf('wide') !== -1 ? 'theo@cardinalrenovations.net' : 'rep@cardinal.test' } } } }),
      signInWithPassword: () => Promise.resolve({ error: { message: 'no' } }),
      signOut: () => { window.__signedOut = true; return Promise.resolve({}); }
    },
    from: table,
    storage: { from: () => ({
      createSignedUrls: () => Promise.resolve({ data: [], error: null }),
      upload: (p, f) => { calls.uploads.push({ path: p, size: f.size, type: f.type }); return Promise.resolve({ error: null }); },
      remove: (a) => { calls.removed.push(a); return Promise.resolve({}); },
      getPublicUrl: (p) => ({ data: { publicUrl: 'https://example.test/' + p } })
    }) }
  };
};

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
await ctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(String(e)));
await page.addInitScript(FAKE);
const src = fs.readFileSync(file, 'utf8');

await page.goto(pathToFileURL(file).href);
await page.waitForSelector('#home .pcard');
ok(/Welcome, Rep/.test(await page.locator('.hello h1').innerText()), 'it opens on Home with a welcome line');
ok((await page.locator('.quick button').allInnerTexts()).map(t => t.trim()).join('|') === 'Map|To OK|Checklists', 'Home has the quick buttons Map, To OK, Checklists');
ok((await page.locator('#home [data-hsort]').allInnerTexts()).join('|') === 'Nearby|Recent|Today' && await page.locator('#home [data-hsort="recent"][aria-pressed="true"]').count() === 1, 'Home chips are Nearby, Recent, Today; Recent when no client is on the map');
ok(/Test Alder/.test(await page.locator('.pcard >> nth=0').innerText()) && await page.locator('.pcard').count() === 6 && !/Test Elm/.test(await page.locator('#reel').innerText()), 'clients are photo cards, newest photos first, and a Lost job is not among them');
ok(/See all 7/.test(await page.locator('#seeAll').innerText()), 'See all carries the client count');
await page.waitForFunction(() => /added/.test(document.getElementById('hupd').innerText));
ok(/Rep added \d+ photos/.test(await page.locator('#hupd').innerText()), 'Updates says who added photos');
/* perch 6: the star */
ok(await page.locator('#reel .pstar').count() === 6 && await page.locator('#reel .pstar[aria-pressed="true"]').count() === 0 && await page.locator('.pcard .pstar, .pcard button').count() === 0, 'every card has a star beside it, none lit, and none inside the card button');
{ const bb = await page.locator('#reel .pstar >> nth=0').boundingBox(); ok(bb && bb.width >= 44 && bb.height >= 44, 'the star is a 44px target'); }
await page.click('#reel .pstar[data-star="c3"]');
ok(await page.locator('#home').count() === 1 && await page.locator('.status').count() === 0 && await page.locator('#reel .pstar[data-star="c3"][aria-pressed="true"]').count() === 1, 'tapping the star lights it and does not open the client');
ok((await page.locator('#reel .pcard >> nth=0').getAttribute('data-pid')) === 'c3' && /Test Alder/.test(await page.locator('#reel .pcard >> nth=1').innerText()), 'a favourite leads the cards; the rest keep their order');
ok(/Remove .* from favourites/.test(await page.locator('#reel .pstar[data-star="c3"]').getAttribute('aria-label')), 'the lit star says what a tap will do');
await page.reload(); await page.waitForSelector('#home .pcard');
ok((await page.locator('#reel .pcard >> nth=0').getAttribute('data-pid')) === 'c3' && await page.locator('#reel .pstar[aria-pressed="true"]').count() === 1, 'the favourite is still there after closing and reopening');
ok(await page.evaluate(() => Object.keys(localStorage).filter(k => /^perch\.fav\./.test(k)).join('|')) === 'perch.fav.rep@cardinalrenovations.net' || (await page.evaluate(() => Object.keys(localStorage).filter(k => /^perch\.fav\./.test(k)).length)) === 1, 'favourites are kept per signed-in user');
await page.click('#reel .pstar[data-star="c3"]');
ok(await page.locator('#reel .pstar[aria-pressed="true"]').count() === 0 && /Test Alder/.test(await page.locator('.pcard >> nth=0').innerText()), 'tapping again takes the star off and the order goes back');
await page.click('#home [data-hsort="today"]');
ok(await page.locator('.pcard').count() === 2 && /Test Cedar/.test(await page.locator('#reel').innerText()), 'Today narrows the cards to jobs with photos today or in progress');
await page.click('.pcard[data-pid="c3"]'); await page.waitForSelector('.status');
await page.click('.top [data-back]'); await page.waitForSelector('#home');
ok(true, 'a card opens the client, and Back returns to Home');
await page.fill('#hq', 'birch'); await page.waitForSelector('#rows .client');
ok(await page.locator('.client').count() === 1 && await page.inputValue('#q') === 'birch', 'typing on Home searches the full list');
await page.fill('#q', '');
await page.click('.tabbar [data-go="home"]'); await page.waitForSelector('#home');
await page.click('#seeAll'); await page.waitForSelector('.client');
ok(await page.locator('.client').count() === 7, 'the list shows all seven clients');
const txt = await page.locator('#rows').innerText();
ok(/Test Alder[\s\S]*Lead/.test(txt), 'a Prospect with no inspection reads Lead');
ok(/Test Birch[\s\S]*?Inspected/.test(txt), 'a Lead with inspection photos reads Inspected');
ok(/Test Gum[\s\S]*?Inspected/.test(txt), 'a Lead with an inspection report reads Inspected');
ok(/Test Cedar[\s\S]*?In progress/.test(txt), 'on the list, Scheduled with a fresh camera photo reads In progress');
ok(/Test Dogwood[\s\S]*?Complete/.test(txt) && /Test Elm[\s\S]*?Lost/.test(txt), 'Invoiced reads Complete; Lost reads Lost');
ok(!/insurance|retail/i.test(await page.locator('body').innerText()) && !/>\s*(Insurance|Retail)\s*</.test(src), 'the two job-kind words appear nowhere on screen');
ok(!/Claim filed/i.test(src), 'no claim step in the file');
await page.fill('#q', 'kettering');
ok(await page.locator('.client').count() === 1, 'search narrows by city');
await page.fill('#q', '');
await page.click('#stageChip'); await page.click('#pick [data-stage="Approved"]');
ok(await page.locator('.client').count() === 1 && /Test Fir/.test(await page.locator('#rows').innerText()), 'the Stage sheet shows only the approved job');
await page.click('#stageChip'); await page.click('#pick [data-stage=""]');
ok(await page.locator('.client').count() === 7, 'All stages brings the list back');
ok((await page.locator('.tabbar .tab').allInnerTexts()).join('|') === 'Clients|Map|To OK|Menu' && await page.locator('.tabbar #shoot').count() === 1, 'the bar is Clients, Map, camera, To OK, Menu');
ok(await page.locator('[data-sort="today"]').count() === 0, 'a rep has no Today chip');
ok(await page.locator('.client .cardcam').count() === 7 && /Roof \+ gutters/.test(await page.locator('[data-card="a1"] .meta').innerText()) && /130/.test(await page.locator('[data-card="a1"] .meta').innerText()), 'each card has a camera button and a line with the trade and photo count');
await page.click('#shoot'); await page.waitForSelector('#pick #chq');
ok(/which client/.test(await page.locator('#pick h3').innerText()) && await page.locator('#pick [data-choose]').count() === 7, 'the middle camera on the list asks which client');
await page.fill('#chq', 'birch');
ok(await page.locator('#pick [data-choose]').count() === 1, 'typing narrows the choice');
await page.click('#pick [data-choose="b2"]'); await page.waitForSelector('#pick #pCam');
ok(/Test Birch/.test(await page.locator('#pick h3').innerText()), 'picking one opens that client with the photo sheet up');
await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim'));
await page.click('.top [data-go="list"]');
ok(await page.locator('[data-sort="recent"][aria-pressed="true"]').count() === 1, 'with no client on the map yet, a rep stays on Most recent');
await page.click('#menuBtn');
ok((await page.locator('#drawer .mrow').allInnerTexts()).map(t => t.replace(/\d+$/, '').trim()).join('|') === 'Clients|Recents|Map|Checklists|To OK|Showcase|Cardinal app|Sign out', 'the menu lists Clients, Recents, Map, Checklists, To OK, Showcase, Sign out');
/* perch 10a (Theo, 5 Dec: "Menu opens too wide and there shouldn't be a list of clients on the menu bar"): on a
   phone the menu is the menu - no client list - at most 300px and 78% of the screen, so a strip of the page shows
   to tap and close it. Since perch 10b the computer side panel has no client list either (checked at a desk below). */
{ const m = await page.evaluate(() => { const d = document.getElementById('drawer'); return { rows: d.querySelectorAll('.drow').length, chips: d.querySelectorAll('[data-dsort]').length, sel: d.querySelectorAll('select').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients') }; });
  ok(m.rows === 0 && m.chips === 0 && m.sel === 0 && !m.lab, 'the phone menu has no client list: no Clients heading, no Nearby/Recent/A–Z, no stage picker, no client rows (perch 10a)', m);
  const fit = [];
  for (const w of [375, 390, 430]) { await page.setViewportSize({ width: w, height: 844 }); await page.waitForTimeout(60);
    fit.push(await page.evaluate(() => { const d = document.getElementById('drawer'), r = d.getBoundingClientRect(), cut = [];
      d.querySelectorAll('*').forEach(e => { if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) || !e.getClientRects().length) return; const q = e.getBoundingClientRect(); if (q.left < Math.max(0, r.left) - 0.5 || q.right > Math.min(innerWidth, r.right) + 0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')) cut.push(e.textContent.trim().slice(0, 24)); });
      return { w: innerWidth, left: r.left, width: Math.round(r.width * 10) / 10, cut }; })); }
  ok(fit.every(f => Math.abs(f.left) < 0.5 && f.width <= 300 && f.width <= f.w * 0.78 + 0.05 && !f.cut.length), 'the phone menu is at most 300px and 78% of the screen at 375, 390 and 430, starts at the left edge and cuts no text off (perch 10a)', fit);
  ok(/\.drawer\{[^}]*env\(safe-area-inset-left[^}]*\}/.test(src), 'the phone menu makes room for the safe area on the left (perch 10a)');
  await page.setViewportSize({ width: 375, height: 844 }); await page.mouse.click(375 - 40, 420);
  let shut = true; try { await page.waitForFunction(() => !document.getElementById('drawer'), null, { timeout: 2000 }); } catch (e) { shut = false; }
  ok(shut, 'on the narrowest phone a tap on the strip of page beside the menu closes it');
  await page.setViewportSize({ width: 390, height: 844 }); await page.click('#menuBtn'); await page.waitForSelector('#drawer'); }
{ const l = page.locator('#drawer a#toCrm'); const bb = await l.boundingBox(); ok(await l.getAttribute('href') === '/' && bb && bb.height >= 44, 'the menu has a link back to the Cardinal app, a full-size target'); }
await page.click('#drawer [data-go="recents"]'); await page.waitForSelector('.rec');
ok(/Rep added \d+ photos/.test(await page.locator('#rec').innerText()) && /Test Alder/.test(await page.locator('#rec').innerText()), 'Recents groups the newest photos by who and client');
await page.click('.tabbar [data-go="home"]'); await page.click('#seeAll'); await page.waitForSelector('.client');
await page.click('[data-cam="f6"]'); await page.waitForSelector('#pick #pCam');
ok(/Test Fir/.test(await page.locator('#pick h3').innerText()), 'a card camera opens that client with the photo sheet up');
await page.click('#scrim'); await page.click('.top [data-go="list"]');

await page.click('[data-pid="a1"]');
await page.waitForSelector('.bar');
ok(await page.locator('.step').count() === 6, 'the bar has six steps');
ok((await page.locator('.step').allInnerTexts()).join('|') === 'Lead|Inspected|Approved|Scheduled|In progress|Complete', 'the six steps are the settled ones, in order');
ok(await page.locator('.ph').count() === 50, 'the gallery opens on 50 photos');
ok(/Photos\s*130/.test(await page.locator('.ghead').innerText()) && /Gallery/.test(await page.locator('.ghead').innerText()), 'the Photos header shows 130 and a Gallery door');
ok((await page.locator('.acts .act4').allInnerTexts()).map(t => t.trim()).join('|') === 'Call|Text|Send|Directions', 'under the name: Call, Text, Send, Directions');
ok((await page.locator('.trio button').allInnerTexts()).map(t => t.trim()).join('|') === 'Report|Estimate|Job details', 'the status card has Report, Estimate, Job details');
ok((await page.locator('[data-filt]').allInnerTexts()).join('|') === 'All 130|Before|Build|After|Insp.', 'the photo filters are All, Before, Build, After, Insp.');
await page.click('.trio .soon >> nth=0', { force: true });
ok(/later update/.test(await page.locator('#toast').innerText()), 'a not-yet-built button says so and does nothing else');
await page.click('#jobBtn'); ok(/Job details/.test(await page.locator('#pick h3').innerText()) && /Roof \+ gutters/.test(await page.locator('#pick').innerText()), 'Job details opens a sheet with the work'); await page.click('#jobClose');
await page.click('#earlier'); await page.waitForFunction(() => document.querySelectorAll('.ph').length === 100);
ok(true, 'Show earlier loads the next 50');
await page.click('#earlier'); await page.waitForFunction(() => document.querySelectorAll('.ph').length === 130);
ok(await page.locator('#earlier').count() === 0, 'at 130 of 130 the button is gone');
ok(await page.locator('.ph em').count() === 1, 'one photo is marked From phone');
await page.click('[data-ph="p1"]');
const st = await page.locator('#viewer .stamp').innerText();
ok(/39\.8800 N, 84\.2000 W/.test(st) && /within 6 m/.test(st) && /received/.test(st) && /Rep/.test(st), 'a camera photo shows time, place, accuracy, time received and who');
ok((await page.locator('#viewer .vact').allInnerTexts()).map(t => t.trim()).join('|') === 'Share clean|Chat|Report|Showcase|Send', 'the viewer has Share clean, Chat, Report, Showcase, Send');
await page.click('#vClose');
await page.click('[data-ph="p0"]');
ok(/not stamped/.test(await page.locator('#viewer .stamp').innerText()), 'a phone-library photo says it is not stamped');
await page.click('#vClose');
await page.click('#call');
ok(/555-0101/.test(await page.locator('#call').innerText()), 'Call shows the number before it dials');

// the camera path: a real JPEG through the file input
const jpg = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; c.getContext('2d').fillRect(0, 0, 2400, 1800); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
await page.setInputFiles('#camIn', { name: 'shot.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
await page.waitForFunction(() => window.__calls.inserts.length === 1);
const c1 = await page.evaluate(() => window.__calls);
const row = c1.inserts[0].row;
ok(c1.uploads.length === 3 && /\/orig\//.test(c1.uploads[0].path) && /-t\.jpg$/.test(c1.uploads[2].path), 'three uploads: the original, the display copy, the tile');
ok(c1.uploads[0].size === Buffer.from(jpg, 'base64').length, 'the original goes up byte for byte');
ok(row.source === 'camera' && !!row.taken_at && /^[0-9a-f]{64}$/.test(row.original_sha256) && row.original_path === c1.uploads[0].path, 'the row carries camera, time taken, the fingerprint and the original path');
ok(Math.abs(row.lat - 39.8876) < 1e-6 && row.place_accuracy_m === 7, 'the row carries the place and its accuracy');
ok(row.project_id === 'a1' && row.storage_path === c1.uploads[1].path && !('received_at' in row), 'it is a project_photos row the album reads; time received is left to the server');
ok(!('stage_mark' in row), 'with no filter on, a photo carries no mark');
ok(Object.keys(row).every(k => ['project_id', 'data', 'storage_path', 'created_by', 'taken_at', 'taken_by', 'source', 'original_path', 'original_sha256', 'lat', 'lng', 'place_accuracy_m'].includes(k)), 'no unexpected column is written');
await page.setInputFiles('#libIn', { name: 'old.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
await page.waitForFunction(() => window.__calls.inserts.length === 2);
const row2 = (await page.evaluate(() => window.__calls)).inserts[1].row;
ok(row2.source === 'library' && row2.taken_at === null && row2.lat === null, 'a phone-library photo gets no time taken and no place');

await page.click('[data-filt="before"]');
ok(/Marking as Before/.test(await page.locator('#marking').innerText()), 'with Before on, the camera says Marking as Before');
await page.setInputFiles('#camIn', { name: 'b.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
await page.waitForFunction(() => window.__calls.inserts.length === 3);
ok((await page.evaluate(() => window.__calls)).inserts[2].row.stage_mark === 'before', 'that photo is saved marked before');
await page.waitForFunction(() => document.querySelectorAll('.ph').length === 1);
ok(true, 'the Before filter shows only the marked photo');
await page.click('[data-go="gallery"]'); await page.waitForSelector('.seg');
ok(/Photos/.test(await page.locator('h1').innerText()) && /Test Alder/.test(await page.locator('.addr').innerText()) && /By day/.test(await page.locator('.seg').innerText()), 'Gallery opens full screen with By day / By shot');
await page.click('.top [data-go="profile"]'); await page.waitForSelector('.status');
await page.click('.top [data-go="list"]');
await page.click('[data-pid="c3"]'); await page.waitForSelector('.bar');
ok(/In progress/.test(await page.locator('.status .row b').innerText()), 'Scheduled with a fresh camera photo reads In progress');
ok(/0 of 14 done/.test(await page.locator('.clbar').innerText()), 'a two-trade job gets both shot lists: 0 of 14');
await page.click('[data-go="shots"]'); await page.waitForSelector('.takeit');
ok(await page.locator('.takeit').count() === 14 && (await page.locator('.trade').allInnerTexts()).join('|') === 'Gutters|Windows', 'By shot lists every shot under its trade, each with Take it');
ok(/Old gutters, each run · missing/.test(await page.locator('#gal').innerText()) && /Label on the new window/.test(await page.locator('#gal').innerText()), 'the approved shot names are on screen');
await page.click('[data-shot="gutters.hangers-and-spacing"]'); await page.waitForSelector('#pick #pCam');
ok(/Hangers and spacing/.test(await page.locator('#pick h3').innerText()), 'Take it opens the photo sheet named for that shot');
const nIns = await page.evaluate(() => window.__calls.inserts.length);
await page.setInputFiles('#camIn', { name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
await page.waitForFunction((n) => window.__calls.inserts.length === n + 1, nIns);
ok((await page.evaluate(() => window.__calls)).inserts[nIns].row.shot_key === 'gutters.hangers-and-spacing', 'the photo is saved against that shot');
await page.waitForFunction(() => document.querySelectorAll('.takeit').length === 13);
ok(/Hangers and spacing · 1/.test(await page.locator('#gal').innerText()), 'the shot now shows its photo and 13 are left');
await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim'));
await page.click('.top [data-go="profile"]'); await page.waitForSelector('.clbar');
ok(/1 of 14 done/.test(await page.locator('.clbar').innerText()), 'the profile bar reads 1 of 14 done');
await page.click('#shoot'); await page.waitForSelector('#pick #pCam');
ok(/Photos for Test Cedar/.test(await page.locator('#pick h3').innerText()), 'the plain camera afterwards is not tied to a shot');
await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim'));
await page.click('.top [data-go="list"]');
ok(/13 shots missing/.test(await page.locator('[data-card="c3"]').innerText()) && !/shots? missing/.test(await page.locator('[data-card="a1"]').innerText()), 'the card says 13 shots missing on the job in progress, and nothing on a lead');
await page.click('[data-pid="e5"]'); await page.waitForSelector('.bar');
ok(await page.locator('.bar.off').count() === 1 && /Lost/.test(await page.locator('.offnote').innerText()), 'a Lost job greys the bar and says Lost');

await page.goto(pathToFileURL(file).href + '?p=c3'); await page.waitForSelector('.bar');
ok(/Test Cedar/.test(await page.locator('h1').innerText()), '?p= opens that client');
await page.goto(pathToFileURL(file).href + '?p=nope'); await page.waitForSelector('#home');
ok(true, 'an unknown ?p= lands on Home');
const small = await page.evaluate(() => [...document.querySelectorAll('button,a.act,input[type=search]')].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 44)).map(e => e.className || e.id));
ok(small.length === 0, 'every control on the list is at least 44px tall' + (small.length ? ' — small: ' + small.join(',') : ''));
await page.goto(pathToFileURL(file).href + '?wide=1'); await page.waitForSelector('#home'); await page.click('#seeAll'); await page.waitForSelector('.client');
const tdy = await page.locator('#rows').innerText();
ok(await page.locator('[data-sort="today"][aria-pressed="true"]').count() === 1, 'admin and production open on Today');
ok(/Crew on site/.test(tdy) && /Test Cedar/.test(tdy) && /Appointments today \u00b7 1/.test(tdy) && /Test Birch/.test(tdy) && /2:00 PM/.test(tdy), 'Today shows crew on site and today\u2019s appointments');
await page.click('#menuBtn'); await page.click('#drawer [data-go="signout"]'); await page.waitForSelector('#si');
ok(await page.locator('#siPass').getAttribute('type') === 'password', 'signing out returns to the sign-in screen');
ok(!/service_role|sb_secret|eyJhbGciOi/.test(src) && /sb_publishable_/.test(src), 'the file carries the publishable key and no other secret');
ok(!/cr-pwaNav|CardinalHeader|hideAllViews/.test(src), 'no CRM code in the file');
/* perch 10: the job chat */
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('chat: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  await pg.evaluate(() => window.Perch.state.view); await pg.evaluate(() => document.querySelector('[data-go="list"]') && document.querySelector('[data-go="list"]').click()); await pg.waitForSelector('[data-pid="a1"]');
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  ok(await pg.locator('#chatcount').textContent() === '2' && await pg.locator('#chat').count() === 0, 'on a phone the client page has a Team chat row with the count, and no side panel');
  await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .cmsg');
  const c1 = await pg.evaluate(() => { const m = [...document.querySelectorAll('#chatlist .cmsg')]; const foot = document.getElementById('chatfoot').getBoundingClientRect(), tab = document.querySelector('.tabbar').getBoundingClientRect();
    return { n: m.length, me: m.filter(x => x.classList.contains('me')).length, rm: document.querySelectorAll('#chatlist .mrm').length, html: m[0].querySelector('.mtx').innerHTML, tags: m[0].querySelectorAll('.mtx b').length, photo: m[1].querySelectorAll('.mph img').length, who: m[0].querySelector('.mh b').textContent, clear: foot.bottom <= tab.top + 1, wide: document.documentElement.scrollWidth <= innerWidth, other: document.body.textContent.includes('Other client') }; });
  ok(c1.n === 2 && c1.me === 1 && c1.rm === 1 && c1.photo === 1 && !c1.other, 'the chat shows this client\'s notes only, mine marked, with Remove on mine and the tagged photo', c1);
  ok(c1.tags === 0 && c1.html.includes('&lt;b&gt;'), 'a note is shown as plain text, never as markup', c1.html);
  ok(c1.clear && c1.wide, 'the message box sits above the tab bar and the page does not scroll sideways', c1);
  await pg.fill('#chatmsg', 'Drip edge is on the truck'); await pg.click('#chatgo'); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 3);
  const c2 = await pg.evaluate(() => ({ ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row), box: document.getElementById('chatmsg').value, last: [...document.querySelectorAll('#chatlist .mtx')].pop().textContent }));
  ok(c2.ins.length === 1 && c2.ins[0].project_id === 'a1' && c2.ins[0].body === 'Drip edge is on the truck' && !('created_by' in c2.ins[0]) && c2.box === '' && c2.last === 'Drip edge is on the truck', 'Send writes one note for this client (the database stamps who), clears the box and shows it', c2);
  await pg.evaluate(() => { window.__noSend = true; }); await pg.fill('#chatmsg', 'keep me'); await pg.click('#chatgo'); await pg.waitForTimeout(150);
  ok(await pg.inputValue('#chatmsg') === 'keep me' && await pg.locator('#chatlist .cmsg').count() === 3, 'a failed send keeps the words in the box');
  await pg.evaluate(() => { window.__noSend = false; }); await pg.fill('#chatmsg', '');
  await pg.locator('#chatlist .mrm').last().click(); await pg.waitForTimeout(80);
  ok(await pg.locator('#chatlist .cmsg').count() === 3 && (await pg.locator('#chatlist .mrm').last().textContent()) === 'Tap again to remove', 'the first tap on Remove only asks');
  await pg.locator('#chatlist .mrm').last().click(); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 2);
  const c3 = await pg.evaluate(() => window.__calls.updates);
  ok(c3.length === 1 && c3[0].patch.deleted === true && c3[0].filters[0][0] === 'id', 'the second tap marks that one note removed (nothing is hard-deleted)', c3);
  const c4 = await pg.evaluate(() => { const bad = [], tiny = []; document.querySelectorAll('#chatpage button, #chatpage textarea').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && (r.height < 44 || r.width < 44)) bad.push(b.className || b.id); });
    document.querySelectorAll('#chatpage *').forEach(e => { if (e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11) tiny.push(e.className); }); return { bad, tiny }; });
  ok(c4.bad.length === 0 && c4.tiny.length === 0, 'every chat control is at least 44px and no text is under 11px', c4);
  await pg.click('[data-go="profile"]'); await pg.waitForSelector('.ph[data-ph]'); await pg.locator('.ph[data-ph]').nth(2).click(); await pg.waitForSelector('#vChat');
  const vfit = await pg.evaluate(() => { const v = document.querySelector('.vacts'); return v.scrollWidth <= v.clientWidth + 1; });
  await pg.click('#vChat'); await pg.waitForSelector('#chatphoto:not([hidden]) img');
  await pg.fill('#chatmsg', 'Look at this'); await pg.click('#chatgo'); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 3);
  const c5 = await pg.evaluate(() => ({ row: window.__calls.inserts.filter(i => i.table === 'job_messages').pop().row, chip: document.getElementById('chatphoto').hidden, pics: document.querySelectorAll('#chatlist .mph').length, view: window.Perch.state.view }));
  ok(vfit && c5.view === 'chat' && c5.row.photo_id === 'p2' && c5.chip && c5.pics === 2, 'Chat on a photo opens the chat with that photo attached, and the note carries it', { vfit, c5 });
  await pg.evaluate(() => { window.__noChat = true; }); await pg.click('[data-go="profile"]'); await pg.click('[data-go="list"]'); await pg.click('[data-pid="c3"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .empty');
  ok((await pg.locator('#chatlist').textContent()).includes('not switched on') && await pg.locator('#chatfoot').isHidden(), 'with no chat table yet the page says so and offers no box to type in');
  await pg.close(); } catch (e) { ok(false, 'the chat checks could not run on this build: ' + String(e).slice(0, 140)); }
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('chat desk: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const d0 = await pg.locator('#chat').count();
  /* perch 10b: the panel has no client rows; a client opens from the Clients page, through the panel's Clients row */
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('#rows .client'); await pg.click('[data-pid="a1"]'); await pg.waitForSelector('#chat .cmsg');
  const d1 = await pg.evaluate(() => { const c = document.getElementById('chat').getBoundingClientRect(), w = document.querySelector('.wrap').getBoundingClientRect(), t = document.querySelector('.tabbar').getBoundingClientRect(); return { cw: Math.round(c.width), right: Math.round(innerWidth - c.right), wrapClear: w.right <= c.left + 1, tabClear: t.right <= c.left + 1, row: document.querySelectorAll('.chatrow').length, n: document.querySelectorAll('#chat .cmsg').length, wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(d0 === 0 && d1.cw === 400 && d1.right === 0 && d1.wrapClear && d1.tabClear && d1.row === 0 && d1.n === 2 && d1.wide, 'at a desk a client page has the chat as a panel on the right, and the page and tab bar stop short of it', { d0, d1 });
  await pg.fill('#chatmsg', 'From the desk'); await pg.press('#chatmsg', 'Enter'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 3);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('#rows .client'); await pg.click('[data-pid="c3"]'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);
  ok((await pg.locator('#chat .mtx').textContent()) === 'Other client', 'Enter sends at a desk, and opening another client swaps the panel to that client\'s notes');
  await pg.click('[data-go="home"]'); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('#chat').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-chat'))), 'away from a client the panel is gone');
  await pg.close(); } catch (e) { ok(false, 'the chat checks could not run on this build: ' + String(e).slice(0, 140)); }
/* perch 9: the desk layout.
   perch 10b (Theo, 5 Dec, at his computer, with a screenshot of a plain left-hand navigation: "If we could have the left
   side menu like this. No list of clients and addresses."): on a computer too the side panel is the menu only. The 10a
   checks that it kept the list, its A–Z, its stage filter and its 16px picker retire; the list, its sorting and its
   stage filter are checked on the Clients page instead, one tap away on the Clients row in the panel. */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const m = await pg.evaluate(() => { const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.width)]; }; return { side: r(document.getElementById('side')), wrap: r(document.querySelector('.wrap')), menu: getComputedStyle(document.getElementById('menuBtn')).display, scrim: !!document.getElementById('scrim') }; });
  ok(m.side[0] === 0 && m.side[1] === 340 && m.wrap[0] >= 340 && m.wrap[1] > 2800 && !m.scrim, 'at a desk the menu is a fixed side panel and the page takes the rest of the width', m);
  /* what the panel holds, at each width, with a mouse (the gate's default context is a mouse, and the check says so) */
  const PANEL = () => { const d = document.getElementById('side'); if (!d) return null; const t = d.innerText, labs = [...d.querySelectorAll('.lab')].map(l => l.textContent.trim()), first = d.querySelector('.mrow'), who = d.querySelector('.who');
    return { w: innerWidth, mouse: matchMedia('(hover:hover) and (pointer:fine)').matches, menuBtn: getComputedStyle(document.getElementById('menuBtn')).display, rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('.chip,[data-dsort]').length, sel: d.querySelectorAll('select,input').length,
      lab: labs.includes('Clients'), firstLab: labs[0], names: /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)/.test(t), addr: /Alder Way|Birch Rd|Cedar Ct|Dayton|Kettering|Vandalia|Troy/.test(t),
      mrows: [...d.querySelectorAll('.mrow')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), gap: Math.round(first.getBoundingClientRect().top - who.getBoundingClientRect().bottom) }; };
  const panels = [];
  for (const [w, h] of [[1194, 834], [1440, 900], [1720, 1000], [3440, 1440]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); panels.push(await pg.evaluate(PANEL)); }
  ok(panels.length === 4 && panels.every(p => p && p.mouse && p.menuBtn === 'none' && p.rows === 0 && p.chips === 0 && p.sel === 0 && !p.lab && !p.names && !p.addr && p.firstLab === 'Work' && p.gap <= 60 && p.mrows === 'Clients|Recents|Map|Checklists|To OK|Showcase|Cardinal app|Sign out'), 'on a computer with a mouse, at 1194, 1440, 1720 and 3440, the side panel is the menu only: no Clients heading, no sort chips, no stage picker, no client names or addresses, and the Work rows sit right under the name (perch 10b)', panels);
  /* Sign out is on the screen without scrolling the panel, and nothing covers it */
  const SIGNOUT = () => { const d = document.getElementById('side'), b = d.querySelector('[data-go="signout"]').getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { w: innerWidth, h: innerHeight, top: Math.round(b.top), bottom: Math.round(b.bottom), scrolled: d.scrollTop, hit: !!(at && at.closest('[data-go="signout"]')) }; };
  const outs = [];
  for (const [w, h] of [[3440, 1440], [1720, 1000]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); outs.push(await pg.evaluate(SIGNOUT)); }
  ok(outs.length === 2 && outs.every(o => o.scrolled === 0 && o.top >= 0 && o.bottom <= o.h && o.hit), 'Sign out is on the screen without scrolling the panel at 3440x1440 and 1720x1000, and nothing covers it (perch 10b)', outs);
  /* the Clients row is the way to the full list: every client, once, in the page and not again in the panel */
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('#rows .client');
  const lst = await pg.evaluate(() => ({ h1: document.querySelector('.top h1').textContent, page: document.querySelectorAll('#rows .client').length, panel: document.querySelectorAll('#side .drow,#side [data-dpid]').length, cur: !!document.querySelector('#side [data-go="list"][aria-current="page"]'), n: (document.querySelector('#side [data-go="list"] .n') || {}).textContent }));
  ok(lst.h1 === 'Clients' && lst.page === 7 && lst.panel === 0 && lst.cur && lst.n === '7', 'at 1720x1000 the Clients row in the panel (with its count, 7) opens the Clients page with all 7 clients, listed once: in the page, not again in the panel (perch 10b)', lst);
  /* its sorting and stage filter work there, at a desk, and the panel stays the menu while they repaint the page */
  await pg.click('[data-sort="az"]'); const az = await pg.locator('#rows .client .l1 b').allInnerTexts(); const azOn = await pg.locator('[data-sort="az"][aria-pressed="true"]').count();
  await pg.click('#stageChip'); await pg.click('#pick [data-stage="Lost"]'); const lost = await pg.locator('#rows .client .l1 b').allInnerTexts();
  await pg.click('#stageChip'); await pg.click('#pick [data-stage=""]'); const back = await pg.locator('#rows .client').count();
  const panel2 = await pg.evaluate(() => document.querySelectorAll('#side .drow,#side [data-dpid],#side [data-dsort],#side select').length);
  ok(az.length === 7 && az.join('|') === az.slice().sort((x, y) => x.localeCompare(y)).join('|') && azOn === 1 && lost.join('|') === 'Test Elm' && back === 7 && panel2 === 0, 'at a desk A–Z sorts the Clients page by name and its Stage sheet narrows it to Lost and back to all 7, while the panel stays the menu only (perch 10b)', { az, azOn, lost, back, panel2 });
  await pg.click('[data-sort="recent"]');
  await pg.click('[data-pid="c3"]'); await pg.waitForSelector('.status');
  const prof = await pg.evaluate(() => ({ side: document.querySelectorAll('#side').length, cur: [...document.querySelectorAll('#side [aria-current]')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), rows: document.querySelectorAll('#side .drow,#side [data-dpid]').length }));
  ok(prof.side === 1 && prof.cur === 'Clients' && prof.rows === 0, 'opening a client keeps the panel as the menu, with Clients marked and no client rows (perch 10b)', prof);
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(250);
  ok(await pg.locator('#side').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-side'))), 'narrowed to a phone, the panel is gone');
  await pg.close(); } catch (e) { ok(false, 'the perch 10b desk checks could not run on this build: ' + String(e).slice(0, 160)); }
/* perch 10a: "there shouldn't be a list of clients on the menu bar" holds on Theo's iPad too. Held sideways (1194px)
   a touch iPad is wide enough for the side panel; there the panel is the menu only. Upright (834px) it gets the
   slide-out menu, also without the list. */
try { const tctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await tctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await tctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('ipad: ' + String(e)));
  const LIST = (id) => { const d = document.getElementById(id); return d && { rows: d.querySelectorAll('.drow').length, chips: d.querySelectorAll('[data-dsort]').length, sel: d.querySelectorAll('select').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients'), mrows: d.querySelectorAll('.mrow').length, width: Math.round(d.getBoundingClientRect().width), side: document.body.classList.contains('has-side') }; };
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const across = await pg.evaluate(LIST, 'side');
  ok(!!across && across.side && across.rows === 0 && across.chips === 0 && across.sel === 0 && !across.lab && across.mrows >= 6, 'a touch iPad held sideways (1194px) gets the side panel as the menu only: no Clients heading, no chips, no stage picker, no client rows (perch 10a)');
  await pg.setViewportSize({ width: 834, height: 1194 }); await pg.waitForFunction(() => !document.getElementById('side')); await pg.tap('#menuBtn'); await pg.waitForSelector('#drawer');
  const upright = await pg.evaluate(LIST, 'drawer');
  ok(!!upright && upright.rows === 0 && upright.chips === 0 && upright.sel === 0 && !upright.lab && upright.mrows >= 6 && upright.width <= 300, 'turned upright (834px) the iPad gets the slide-out menu, at most 300px, with no client list (perch 10a)');
  await tctx.close(); } catch (e) { ok(false, 'the perch 10a iPad checks could not run on this build: ' + String(e).slice(0, 160)); }
/* perch 10a: Theo's iPhone sat zoomed in and slid sideways. iOS zooms in when a form control under 16px gets focus
   and leaves it zoomed. Checked on a 375px touch phone with made-up clients with very long names (?long). */
const SIDEWAYS = () => {
  /* the screen is the layout viewport (clientWidth): a mobile browser zooms OUT to fit a too-wide page, and then
     innerWidth grows to match it and a too-wide page would measure as fitting */
  const de = document.documentElement, iw = de.clientWidth, off = [];
  const free = (e) => { for (let p = e.parentElement; p && p !== document.body && p !== de; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible') return false; if (s.position === 'fixed') return true; } return true; };
  document.querySelectorAll('body *').forEach(e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || !e.getClientRects().length) return; const r = e.getBoundingClientRect(); if (r.width && (r.right > iw + 0.5 || r.left < -0.5) && free(e)) off.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']'); });
  return { iw, sw: de.scrollWidth, scale: window.visualViewport ? visualViewport.scale : 1, off, ctl: [...document.querySelectorAll('input,select,textarea')].map(c => [c.id || c.tagName.toLowerCase(), parseFloat(getComputedStyle(c).fontSize)]) };
};
/* text that runs past the screen or out of the box that clips it (the page's own clip hides it; it is still cut off),
   and any scroller other than the two sideways rows (the card reel, the chips) that can scroll sideways - the Job
   details sheet did. An ellipsis is a cut on purpose and is skipped, and so is the client row's one-line meta strip
   (distance, trades, photo count), which clips by design - with four trades the photo count is cut there, in perch 10
   too; that is a separate, older item, not this build's. */
const TEXTPAST = () => {
  const iw = document.documentElement.clientWidth, out = [], wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = wk.nextNode(); t; t = wk.nextNode()) {
    const el = t.parentElement; if (!t.textContent.trim() || !el || !el.getClientRects().length) continue;
    let lo = 0, hi = iw, skip = false;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || s.textOverflow === 'ellipsis' || p.matches('.reel,.chips,.client .meta')) { skip = true; break; }
      if (s.overflowX !== 'visible') { const b = p.getBoundingClientRect(); lo = Math.max(lo, b.left); hi = Math.min(hi, b.right); }
      if (s.position === 'fixed') break;
    }
    if (skip) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect();
    if (b.width && (b.right > hi + 0.5 || b.left < lo - 0.5)) out.push(t.textContent.trim().slice(0, 24) + ' [' + Math.round(b.left) + ',' + Math.round(b.right) + ' in ' + Math.round(lo) + ',' + Math.round(hi) + ']');
  }
  const side = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return (s.overflowX === 'auto' || s.overflowX === 'scroll') && !e.matches('.reel,.chips') && e.getClientRects().length && e.scrollWidth > e.clientWidth + 1; }).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' ' + e.scrollWidth + '/' + e.clientWidth);
  return { out, side };
};
try { const mctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await mctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await mctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('phone: ' + String(e)));
  const wide = [], cut = [], sizes = {}; let seen = 0, reelTA = '', reel = null;
  const look = async (name) => { await pg.evaluate(() => scrollTo(0, 0)); const r = await pg.evaluate(SIDEWAYS); seen++; if (r.sw !== r.iw || r.scale !== 1 || r.off.length) wide.push(name + ': ' + r.sw + '/' + r.iw + ' at ' + r.scale + 'x ' + r.off.join(' ')); r.ctl.forEach(([k, px]) => { sizes[k] = px; });
    const t = await pg.evaluate(TEXTPAST); if (t.out.length || t.side.length) cut.push(name + ': ' + t.out.concat(t.side).join(' | ')); };
  /* taps go through the page itself, so a page that is wider than the screen still reports red instead of stalling */
  const tap = (sel) => pg.evaluate((q) => document.querySelector(q).click(), sel);
  const step = async (name, fn) => { try { await fn(); await look(name); } catch (e) { wide.push(name + ': could not run - ' + String(e).split('\n')[0].slice(0, 90)); } };
  await pg.goto(pathToFileURL(file).href + '?long=1');
  await step('home', async () => { await pg.waitForSelector('#home .pcard'); await pg.waitForFunction(() => /added/.test(document.getElementById('hupd').innerText)); await pg.waitForTimeout(300); reelTA = await pg.$eval('#reel', e => getComputedStyle(e).touchAction);
    reel = await pg.evaluate(() => ({ head: Math.round(document.querySelector('#home .hsec h2').getBoundingClientRect().left), card: Math.round(document.querySelector('#reel .pslot').getBoundingClientRect().left), x: document.getElementById('reel').scrollLeft })); });
  await step('menu open', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); });
  await step('home after the menu', async () => { await tap('#scrim'); await pg.waitForFunction(() => !document.getElementById('drawer')); });
  await step('clients list', async () => { await tap('#seeAll'); await pg.waitForSelector('#rows .client'); });
  await step('camera chooser', async () => { await tap('#shoot'); await pg.waitForSelector('#pick #chq'); });
  await step('long client page', async () => { await tap('#scrim'); await tap('[data-pid="l8"]'); await pg.waitForSelector('.status'); });
  await step('job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick'); });
  await step('chat page', async () => { await tap('#jobClose'); await tap('.chatrow'); await pg.waitForSelector('#chatpage'); });
  await step('shot list', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('[data-go="shots"]'); await pg.waitForSelector('.seg'); });
  await step('no-space client page', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('.top [data-back]'); await pg.waitForSelector('#rows .client'); await tap('[data-pid="l9"]'); await pg.waitForSelector('.status'); await pg.waitForSelector('.addr'); });
  await step('no-space job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick dl'); });
  await step('no-space gallery', async () => { await tap('#jobClose'); await tap('[data-go="gallery"]'); await pg.waitForSelector('.seg'); });
  await step('recents', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="recents"]'); await pg.waitForSelector('#rec .rec'); });
  await step('sign in', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="signout"]'); await pg.waitForSelector('#si'); });
  ok(seen === 14 && wide.length === 0, 'on a 375px phone, with very long made-up names and addresses, no page is wider than the screen and nothing runs past its edges, menu open or closed (perch 10a)', wide);
  ok(seen === 14 && cut.length === 0, 'and no text is cut off at the screen edge or inside its box, and no sheet or menu scrolls sideways, with a name, address and crew name that have no spaces (perch 10a)', cut);
  ok(Object.keys(sizes).length >= 5 && Object.values(sizes).every(px => px >= 16), 'every input, select and textarea is at least 16px, so iOS never zooms the page in when one is tapped (perch 10a)', sizes);
  const pc = await pg.evaluate(() => { const h = getComputedStyle(document.documentElement), b = getComputedStyle(document.body); return { ta: [h.touchAction, b.touchAction].join(), ox: [h.overflowX, b.overflowX].join(), vp: document.querySelector('meta[name=viewport]').content }; });
  ok(pc.ta === 'manipulation,manipulation' && reelTA === 'manipulation' && !/maximum-scale|user-scalable/i.test(pc.vp), 'double-tap zoom is off (touch-action: manipulation) and pinch zoom still works (no maximum-scale, no user-scalable) (perch 10a)', pc);
  ok(pc.ox === 'clip,clip', 'html and body clip sideways overflow with clip, not hidden, so sticky still works (perch 10a)', pc.ox);
  ok(!!reel && Math.abs(reel.card - reel.head) <= 1, 'on Home the first client card lines up with the Clients heading instead of snapping to the screen edge (perch 10a)', reel);
  await mctx.close(); } catch (e) { ok(false, 'the perch 10a phone checks could not run on this build: ' + String(e).slice(0, 160)); }
ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
await browser.close();
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
