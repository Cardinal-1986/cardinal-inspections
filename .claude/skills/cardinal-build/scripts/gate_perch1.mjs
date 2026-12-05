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
  const calls = { inserts: [], uploads: [], removed: [], updates: [], selects: [] };
  const msgs = [
    { id: 'm1', project_id: 'a1', body: 'Flashing at the chimney looks <b>rough</b>', photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(0.2), deleted: false },
    { id: 'm2', project_id: 'a1', body: 'See this one', photo_id: 'p0', created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false },
    { id: 'm3', project_id: 'c3', body: 'Other client', photo_id: null, created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false }
  ];
  const table = (name) => {
    const st = { name, filters: [], lte: null, lim: null, count: false };
    const q = {
      select(_c, o) { st.count = !!(o && o.count); calls.selects.push({ table: name, cols: _c }); return q; },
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
        const slow = name === 'project_photos' && window.__slow && st.filters.some(([k, v]) => k === 'project_id' && v === window.__slow);
        return (slow ? new Promise(r => setTimeout(r, 500)) : Promise.resolve()).then(() => ({ data: rows, error: null, count: st.count ? total : null })).then(res);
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
ok(await page.evaluate(() => { const b = document.querySelector('.tabbar [data-what="To OK"]'); return !!b && getComputedStyle(b, '::after').content === '"Soon"' && getComputedStyle(b).opacity === '1'; }), 'the bottom bar marks To OK "Soon", the same as the Home button (and it still opens the page that says what is coming)');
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
/* perch 8: the drawer lists the clients */
{ const names = (await page.locator('#drawer .drow[data-dpid] b').allInnerTexts()); ok(names.length >= 6 && names.length <= 8, 'the menu lists the clients themselves', names);
  ok((await page.locator('#drawer [data-dsort]').allInnerTexts()).join('|') === 'Nearby|Recent|A\u2013Z' && await page.locator('#drawer #dStage').count() === 1, 'with Nearby, Recent, A\u2013Z and a stage filter');
  await page.click('#drawer [data-dsort="az"]'); const az = await page.locator('#drawer .drow[data-dpid] b').allInnerTexts(); ok(az.join('|') === az.slice().sort((x, y) => x.localeCompare(y)).join('|') && await page.locator('#drawer [data-dsort="az"][aria-pressed="true"]').count() === 1, 'A\u2013Z sorts the drawer by name', az);
  const all = az.length; await page.selectOption('#drawer #dStage', 'Lost'); const lost = await page.locator('#drawer .drow[data-dpid] b').allInnerTexts(); ok(lost.length >= 1 && lost.length < all && /Test Elm/.test(lost.join('|')), 'the stage filter narrows the drawer', lost);
  await page.selectOption('#drawer #dStage', ''); await page.click('#drawer [data-dsort="recent"]');
  const bb = await page.locator('#drawer .drow >> nth=0').boundingBox(); ok(bb && bb.height >= 44, 'a client row is a full-size target');
  const first = await page.locator('#drawer .drow[data-dpid] >> nth=0').getAttribute('data-dpid'); await page.click('#drawer .drow[data-dpid] >> nth=0'); await page.waitForSelector('.status');
  ok(await page.locator('#drawer').count() === 0 && !!first, 'tapping a client closes the menu and opens them');
  await page.click('.top [data-back]'); await page.waitForSelector('#menuBtn, .tab'); await page.click('#menuBtn'); await page.waitForSelector('#drawer'); }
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
{ const al = await page.evaluate(() => [...document.querySelectorAll('#gal .ph')].map(b => b.getAttribute('aria-label')));
  ok(al.length > 0 && al.every(x => /^Photo/.test(x) && /20[0-9][0-9]/.test(x)) && al.some(x => /^Photo: Hangers and spacing, /.test(x)), 'a screen reader hears each photo by its shot, who took it and when, not just "Open photo"', al.slice(0, 2)); }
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
/* perch 11: the Map. A stand-in for the map library records what the page asks it to draw. */
const FAKE_L = () => {
  const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [] };
  window.__L = rec;
  window.L = {
    map: (id) => { rec.maps++; const m = { setView(ll, z) { rec.views.push([ll, z]); return m; }, fitBounds(b) { rec.fits.push(b); return m; }, remove() { rec.removed = (rec.removed || 0) + 1; }, on() { return m; } }; document.getElementById(id).setAttribute('data-drawn', '1'); return m; },
    tileLayer: (u) => ({ addTo() { rec.tiles.push(u); return this; } }),
    circleMarker: (ll, o) => { const mk = { ll, o, h: {}, addTo() { rec.markers.push(mk); return mk; }, on(e, f) { mk.h[e] = f; return mk; }, fire(e) { mk.h[e] && mk.h[e](); } }; return mk; }
  };
  try { localStorage.setItem('geo:2 Birch Rd, Kettering, OH', JSON.stringify({ lat: 39.69, lon: -84.17 })); localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 'x', lon: null })); } catch (e) {}
};
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('map: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('.quick [data-go="map"]').count() === 1 && await pg.locator('.tabbar [data-go="map"]').count() === 1 && await pg.locator('.tabbar [data-go="map"].soon, .tabbar [data-what="Map"]').count() === 0, 'Map is a real door on Home and in the tab bar, no longer "Soon"');
  await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L.maps === 1 && /not on the map/.test(document.getElementById('mapnote').textContent));
  const m1 = await pg.evaluate(() => ({ n: window.__L.markers.length, fills: window.__L.markers.map(m => m.o.fillColor), count: document.getElementById('mapcount').textContent, note: document.getElementById('mapnote').textContent, fits: window.__L.fits.length, cur: document.querySelector('.tabbar [data-go="map"]').getAttribute('aria-current'), view: window.Perch.state.view, wide: document.documentElement.scrollWidth <= innerWidth, h: Math.round(document.getElementById('pmap').getBoundingClientRect().height), words: /Insurance|Retail/.test(document.body.innerText) }));
  /* active = a1 (no coordinates), b2 + c3 (the shared cache), f6 (a broken cache entry), g7 (none); the here-dot makes a third marker */
  ok(m1.view === 'map' && m1.count === '2 of 5' && m1.n === 3 && m1.fits >= 1 && m1.cur === 'page', 'the map pins the active clients it has coordinates for and counts them', m1);
  ok(/^3 clients are not on the map/.test(m1.note) && m1.fills.every(c => /^#[0-9a-f]{6}$/i.test(c)), 'clients it cannot place are counted in plain words, a broken saved point is not drawn, and every pin has a real colour', m1);
  ok(m1.wide && m1.h >= 320 && !m1.words, 'the map fits a phone and the page does not scroll sideways', m1);
  await pg.evaluate(() => window.__L.markers[0].fire('click')); await pg.waitForSelector('.mapcard');
  const m2 = await pg.evaluate(() => { const c = document.querySelector('.mapcard'); return { name: c.querySelector('b').textContent, line: c.querySelector('.mi span').textContent, small: [...c.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length }; });
  ok(m2.name === 'Test Birch' && /Kettering/.test(m2.line) && m2.small === 0, 'a tap on a pin shows that client under the map with Open and camera buttons', m2);
  await pg.click('.mapcard .go'); await pg.waitForSelector('.status'); await pg.click('[data-back="1"]'); await pg.waitForSelector('#pmap');
  ok(await pg.evaluate(() => window.Perch.state.view) === 'map', 'Back from a client opened on the map returns to the map');
  await pg.click('[data-mshow="sched"]'); await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '1 of 1');
  ok(await pg.locator('[data-mshow="sched"]').getAttribute('aria-pressed') === 'true' && await pg.locator('.mapcard').count() === 0, 'a filter redraws the map for that group and clears the picked client');
  ok((await pg.evaluate(() => window.__calls.inserts.length + (window.__calls.updates || []).length)) === 0, 'opening the map writes nothing');
  await pg.close(); } catch (e) { ok(false, 'the map checks could not run on this build: ' + String(e).slice(0, 140)); }
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('map2: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]');
  await pg.waitForFunction(() => /could not load/.test((document.getElementById('mapnote') || {}).textContent || ''));
  ok(true, 'with no map library the page says the map could not load');
  await pg.close(); } catch (e) { ok(false, 'the no-library map check could not run on this build: ' + String(e).slice(0, 140)); }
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
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const d0 = await pg.locator('#chat').count();
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat .cmsg');
  const d1 = await pg.evaluate(() => { const c = document.getElementById('chat').getBoundingClientRect(), w = document.querySelector('.wrap').getBoundingClientRect(), t = document.querySelector('.dtop').getBoundingClientRect(); return { cw: Math.round(c.width), right: Math.round(innerWidth - c.right), wrapClear: w.right <= c.left + 1, tabClear: t.right <= c.left + 1, row: document.querySelectorAll('.chatrow').length, n: document.querySelectorAll('#chat .cmsg').length, wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(d0 === 0 && d1.cw === 400 && d1.right === 0 && d1.wrapClear && d1.tabClear && d1.row === 0 && d1.n === 2 && d1.wide, 'at a desk a client page has the chat as a panel on the right, and the page and top bar stop short of it', { d0, d1 });
  await pg.fill('#chatmsg', 'From the desk'); await pg.press('#chatmsg', 'Enter'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 3);
  await pg.click('#side .drow[data-dpid="c3"]'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);
  ok((await pg.locator('#chat .mtx').textContent()) === 'Other client', 'Enter sends at a desk, and opening another client swaps the panel to that client\'s notes');
  await pg.click('[data-go="home"]'); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('#chat').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-chat'))), 'away from a client the panel is gone');
  await pg.close(); } catch (e) { ok(false, 'the chat checks could not run on this build: ' + String(e).slice(0, 140)); }
/* perch 9: the desk layout */
{ const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const m = await pg.evaluate(() => { const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.width)]; }; return { side: r(document.getElementById('side')), wrap: r(document.querySelector('.wrap')), menu: document.getElementById('menuBtn') ? getComputedStyle(document.getElementById('menuBtn')).display : 'none', scrim: !!document.getElementById('scrim'), rows: document.querySelectorAll('#side .drow[data-dpid]').length }; });
  ok(m.side[0] === 0 && m.side[1] === 340 && m.wrap[0] >= 340 && m.wrap[1] > 2800 && !m.scrim, 'at a desk the menu is a fixed side panel and the page takes the rest of the width', m);
  ok(m.menu === 'none' && m.rows === 7, 'the side panel lists every client and the Menu button is not needed', m);
  await pg.click('#side .drow[data-dpid="c3"]'); await pg.waitForSelector('.status');
  ok(await pg.locator('#side').count() === 1 && await pg.locator('#side .drow[data-dpid="c3"][aria-current="true"]').count() === 1, 'opening a client keeps the panel, with that client marked');
  const wv = await pg.evaluate(() => { const q = s => document.querySelector(s), n = q('.dname'), b = q('.dacts'), t = q('#gal .ph'); if (!n || !b || !t) return { missing: [n ? '' : '.dname', b ? '' : '.dacts', t ? '' : '#gal .ph'].filter(Boolean).join() }; const nr = n.getBoundingClientRect(), br = b.getBoundingClientRect(); return { gap: Math.round(br.left - nr.right), tile: Math.round(t.getBoundingClientRect().width) }; });
  ok(wv.gap >= 0 && wv.gap <= 40 && wv.tile >= 280, 'on the wide monitor the buttons sit beside the name and the photos grow with the screen', wv);
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(250);
  ok(await pg.locator('#side').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-side'))), 'narrowed to a phone, the panel is gone');
  ok(await pg.locator('.dtop').count() === 0 && await pg.locator('.tabbar #shoot').count() === 1 && await pg.locator('.chatrow').count() === 1, 'narrowed to a phone, the client page redraws in the phone layout: bottom bar, camera, chat row');
  await pg.close(); }
/* perch 11: no take-photo buttons at a computer (wide + mouse); a phone and an iPad keep them */
const CLICKS = () => { window.__clicked = []; const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { window.__clicked.push(this.id); if (this.type !== 'file') return c.call(this); }; };
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); await pg.addInitScript(CLICKS); pg.on('pageerror', e => errs.push('nocam: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const h = await pg.evaluate(() => ({ shoot: document.querySelectorAll('#shoot').length, cam: [...document.querySelectorAll('[data-cam]')].filter(e => e.offsetParent).length, top: document.querySelectorAll('.dtop #dq').length, bar: document.querySelectorAll('.tabbar').length }));
  ok(h.shoot === 0 && h.cam === 0 && h.top === 1 && h.bar === 0, 'at a computer Home has no take-photo button: no bottom bar, a search bar on top, no camera on the client cards', h);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable');
  ok(await pg.locator('#shoot').count() === 0 && await pg.locator('.cardcam').count() === 0, 'at a computer the Clients table has no camera buttons');
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('.status');
  ok(await pg.locator('#shoot').count() === 0 && await pg.locator('#upBtn').count() === 1, 'at a computer a client page has no camera button, and a small Upload button by Gallery');
  await pg.click('#upBtn'); await pg.waitForTimeout(200);
  const u = await pg.evaluate(() => ({ clicked: window.__clicked.slice(), sheet: !!document.getElementById('pick') }));
  ok(u.clicked.join() === 'libIn' && !u.sheet, 'Upload opens the file picker straight away (not the camera, no sheet)', u);
  await pg.click('[data-go="shots"]'); await pg.waitForSelector('.takeit');
  const t = await pg.evaluate(() => [...document.querySelectorAll('.takeit')].map(b => b.textContent.trim()));
  ok(t.length > 0 && t.every(x => /^Upload/.test(x) && !/Take it/.test(x)), 'at a computer an empty shot reads Upload, not Take it', t.slice(0, 3));
  await pg.click('#side [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.markers.length > 0);
  await pg.evaluate(() => window.__L.markers[0].fire('click')); await pg.waitForSelector('.mapcard');
  ok(await pg.locator('.mapcard [data-cam]').count() === 0 && await pg.locator('.mapcard .go').count() === 1, 'at a computer the map card has Open and no camera');
  await pg.close(); } catch (e) { ok(false, 'the computer camera checks could not run on this build: ' + String(e).slice(0, 140)); }
try { const c2 = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true });
  const pg = await c2.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('ipad: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  const i = await pg.evaluate(() => ({ shoot: document.querySelectorAll('#shoot').length, coarse: matchMedia('(pointer:coarse)').matches }));
  ok(i.shoot === 1 && i.coarse, 'an iPad (touch, 1194 wide) keeps the camera button', i);
  const ip = await pg.evaluate(() => ({ side: document.querySelectorAll('#side').length, top: document.querySelectorAll('.dtop').length, bar: document.querySelectorAll('.tabbar').length }));
  ok(ip.side === 0 && ip.top === 0 && ip.bar === 1, 'an iPad keeps the phone layout: it is shown to homeowners, so no list of every client and no team chat', ip);
  await c2.close(); } catch (e) { ok(false, 'the iPad camera check could not run on this build: ' + String(e).slice(0, 140)); }
{ const pg = await ctx.newPage(); await pg.addInitScript(FAKE); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  const s1 = await pg.locator('#shoot').count(); await pg.click('[data-go="list"]'); await pg.waitForSelector('.card.client');
  ok(s1 === 1 && await pg.locator('#shoot').count() === 1 && await pg.locator('.card.client .cardcam').count() > 0, 'a phone keeps the camera button and the camera on each client card');
  await pg.close(); }
/* perch 12: the computer layout is its own design (Theo, 4 Dec); the phone checks above are unchanged */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk12: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const h = await pg.evaluate(() => { const r = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const m = r('#home .dmain'), c = r('#home .dcol'), t = r('.dtop');
    return { bar: document.querySelectorAll('.tabbar').length, top: !!t && Math.round(t.top) === 0 && Math.round(t.left) === 340, cols: !!m && !!c && c.left >= m.right && Math.abs(c.top - m.top) < 40, today: (document.getElementById('dtoday') || {}).innerText || '', upd: !!document.querySelector('.dcol #hupd'), home: document.querySelectorAll('#side .mrow[data-go="home"][aria-current="page"]').length }; });
  ok(h.bar === 0 && h.top && h.home === 1, 'at a computer there is no bottom bar: a search bar runs across the top, and Home is a row in the side menu', h);
  ok(h.cols && h.upd && /Test Cedar/.test(h.today) && /Test Birch/.test(h.today), 'Home is columns: client cards on the left, Today (crew on site, appointments) and Updates on the right', h);
  await pg.fill('#dq', 'birch'); await pg.waitForSelector('.ctable');
  const s = await pg.evaluate(() => ({ rows: document.querySelectorAll('.ctable tbody tr').length, name: (document.querySelector('.ctable tbody tr') || {}).innerText || '', focus: document.activeElement && document.activeElement.id, view: window.Perch.state.view }));
  ok(s.rows === 1 && /Test Birch/.test(s.name) && s.focus === 'dq' && s.view === 'list', 'typing in the top search opens Clients filtered, and the typing carries on', s);
  await pg.fill('#dq', ''); await pg.waitForFunction(() => document.querySelectorAll('.ctable tbody tr').length === 7);
  const heads = await pg.locator('.ctable thead th').allInnerTexts();
  ok(heads.map(x => x.replace(/[\u2191\u2193]/g, '').trim()).join('|') === 'Client|Address|Stage|Work|Photos|Last photo|Last change', 'Clients is a table: Client, Address, Stage, Work, Photos, Last photo, Last change', heads);
  await pg.click('[data-tsort="photos"]'); await pg.waitForSelector('th[aria-sort="descending"] [data-tsort="photos"]');
  const first = await pg.locator('.ctable tbody tr >> nth=0').innerText();
  await pg.click('[data-tsort="photos"]'); await pg.waitForSelector('th[aria-sort="ascending"] [data-tsort="photos"]');
  const last = await pg.locator('.ctable tbody tr >> nth=-1').innerText();
  ok(/Test Alder/.test(first) && /Test Alder/.test(last), 'clicking a column heading sorts by it; clicking again turns the order round', { first: first.slice(0, 30), last: last.slice(0, 30) });
  await pg.click('#stageChip'); await pg.waitForSelector('#pick');
  const pk = await pg.evaluate(() => { const r = document.getElementById('pick').getBoundingClientRect(); return { mid: Math.round(r.left + r.width / 2 - innerWidth / 2), top: Math.round(r.top), w: Math.round(r.width) }; });
  await pg.keyboard.press('Escape');
  ok(Math.abs(pk.mid) <= 2 && pk.top < 300 && pk.w <= 480 && await pg.locator('#pick').count() === 0, 'at a computer a sheet opens as a centred box, and Esc closes it', pk);
  await pg.click('.ctable tbody tr:has-text("Test Alder") td:nth-child(2)'); await pg.waitForSelector('#chat .status');
  const p = await pg.evaluate(() => ({ bar: document.querySelectorAll('.tabbar').length, row: document.querySelectorAll('.chatrow').length, job: document.querySelectorAll('#jobBtn').length, det: [...document.querySelectorAll('#chat .ddet dt')].map(e => e.textContent).join('|'), facts: (document.querySelector('.facts') || {}).innerText || '', tabs: [...document.querySelectorAll('.dtabs .dtab')].map(e => e.textContent.replace(/\s+/g, ' ').trim()), call: document.querySelectorAll('.dacts #call').length, wide: document.documentElement.scrollWidth <= innerWidth }));
  ok(p.bar === 0 && p.row === 0 && p.job === 0 && p.call === 1 && /Work\|Address\|Phone/.test(p.det) && /130/.test(p.facts) && /Shot list/.test(p.facts) && p.wide, 'a client page: name and buttons on top, a facts strip, and the status bar and job details laid out in the right column (no pop-up)', p);
  ok(p.tabs.length === 2 && p.tabs[0] === 'Photos 130' && p.tabs[1] === 'By shot 0 of 14', 'the photos have tabs: Photos and By shot', p.tabs);
  await pg.click('.dtabs [data-go="shots"]'); await pg.waitForSelector('.takeit');
  const bs = await pg.evaluate(() => { const t = [...document.querySelectorAll('.takeit')]; const tops = t.map(b => Math.round(b.getBoundingClientRect().top));
    return { n: t.length, grids: new Set(t.map(b => b.parentElement)).size, row1: tops.filter(x => x === tops[0]).length, named: t.filter(b => b.querySelector('small') && b.querySelector('small').textContent.length > 3).length }; });
  ok(bs.n === 14 && bs.grids === 2 && bs.row1 >= 3 && bs.named === 14, 'at a computer By shot puts the missing shots side by side in a grid, each tile named, not one tile per row', bs);
  const sh = await pg.evaluate(() => ({ view: window.Perch.state.view, sel: (document.querySelector('.dtab[aria-selected="true"]') || {}).textContent || '' }));
  await pg.click('.dtabs [data-go="gallery"]'); await pg.waitForSelector('#gal .ph');
  ok(sh.view === 'profile' && /By shot/.test(sh.sel), 'By shot opens in place, on the same page', sh);
  ok(await pg.locator('#gal .ph .hov').count() > 0 && /^Rep \u00b7 /.test(await pg.locator('#gal .ph .hov >> nth=1').textContent()), 'pointing at a photo shows who took it and when');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vside');
  const v1 = await pg.evaluate(() => ({ head: document.querySelector('#viewer .shead b').textContent, side: document.querySelector('#viewer .vside').innerText, stamp: document.querySelectorAll('#viewer .stamp').length }));
  await pg.keyboard.press('ArrowRight'); await pg.waitForFunction(() => /^2 of/.test((document.querySelector('#viewer .shead b') || {}).textContent || ''));
  const v2 = await pg.evaluate(() => document.querySelector('#viewer .vside').innerText);
  await pg.keyboard.press('Escape');
  ok(v1.head === '1 of 130' && /Not stamped/.test(v1.side) && /See this one/.test(v1.side) && v1.stamp === 0, 'a photo opens large with a details panel: proof, who, and the team notes on that photo', v1);
  ok(/Proof-stamped/.test(v2) && /39\.88/.test(v2) && await pg.locator('#viewer').count() === 0, 'the arrow keys move to the next photo (with its place); Esc closes', v2.slice(0, 140));
  const dz = await pg.evaluate(() => {
    const b = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([b], 'roof.gif', { type: 'image/gif' }));
    document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    const shown = !!document.getElementById('dropz');
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    return { shown, gone: !document.getElementById('dropz') }; });
  await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'project_photos'), null, { timeout: 8000 });
  const ins = await pg.evaluate(() => window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => ({ pid: i.row.project_id, src: i.row.source, taken: i.row.taken_at })));
  ok(dz.shown && dz.gone && ins.length === 1 && ins[0].pid === 'a1' && ins[0].src === 'library' && ins[0].taken === null, 'dropping a photo on a client page adds it to that client, marked not stamped', { dz, ins });
  await pg.close(); } catch (e) { ok(false, 'the perch 12 computer-layout checks could not run on this build: ' + String(e).slice(0, 160)); }
/* perch 12, second part: what the 20-judge audit found */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('race: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const order = await pg.evaluate(() => { const m = document.querySelector('#side .mrow[data-go="map"]'), d = document.querySelector('#side .drow[data-dpid]'), o = [...document.querySelectorAll('#side .mrow')].find(x => /Sign out/.test(x.textContent)); return { mapFirst: !!m && !!d && m.getBoundingClientRect().top < d.getBoundingClientRect().top, out: !!o && o.getBoundingClientRect().bottom <= innerHeight }; });
  ok(order.mapFirst && order.out, 'the side panel puts Home, Clients, Recents and Map above the client list, and Sign out stays on screen', order);
  await pg.evaluate(() => { window.__slow = 'a1'; }); await pg.click('#side .drow[data-dpid="a1"]'); await pg.click('#side .drow[data-dpid="c3"]');
  await pg.waitForSelector('#chat .status'); await pg.waitForTimeout(900);
  const r = await pg.evaluate(() => ({ pid: window.Perch.state.pid, h1: (document.querySelector('.dname h1') || {}).textContent, photos: window.Perch.state.photos.map(x => x.project_id).filter((v, i, a) => a.indexOf(v) === i), tiles: document.querySelectorAll('#gal .ph').length }));
  ok(r.pid === 'c3' && r.h1 === 'Test Cedar' && r.photos.join() === 'c3' && r.tiles === 1, 'clicking a second client before the first has loaded never shows the first family\'s photos under the second name', r);
  await pg.close(); } catch (e) { ok(false, 'the quick-click check could not run on this build: ' + String(e).slice(0, 160)); }
{ const sel = await page.evaluate(() => window.__calls.selects.filter(x => x.table === 'project_photos').map(x => x.cols));
  const bad = sel.filter(c => !/shot_key/.test(String(c)));
  const full = sel.some(c => /stage_mark/.test(String(c)));
  ok(sel.length >= 2 && full && bad.length === 0, 'every photo read asks which shot a photo answers, so the shot list can count' + (bad.length || !full ? ' [' + sel.length + ' reads; missing: ' + [...new Set(bad.map(String))].join(' | ').slice(0, 200) + ']' : '')); }
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('lock: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph');
  await pg.click('#gal .ph[data-ph="p2"]'); await pg.waitForSelector('#viewer .stamp'); const old = await pg.locator('#viewer .stamp b svg').count(); await pg.click('#vClose');
  await pg.click('#gal .ph[data-ph="p1"]'); await pg.waitForSelector('#viewer .stamp'); const cam = await pg.locator('#viewer .stamp b svg').count(); await pg.click('#vClose');
  const dot = await pg.evaluate(() => getComputedStyle(document.querySelector('.step'), '::after').zIndex);
  ok(old === 0 && cam === 1, 'the proof lock shows only on a photo Perch\'s camera stamped, not on an old Cardinal-app photo', { old, cam });
  ok(dot === '1', 'the status bar draws each dot above the line', dot);
  await pg.close(); } catch (e) { ok(false, 'the lock checks could not run on this build: ' + String(e).slice(0, 160)); }
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('admin list: ' + String(e)));
  await pg.goto(pathToFileURL(file).href + '?wide'); await pg.waitForSelector('#side .drow');
  const cp = await pg.evaluate(() => [...document.querySelectorAll('.dmain .hsec .chip')].map(b => parseFloat(getComputedStyle(b).paddingRight)));
  ok(cp.length === 3 && cp.every(p => p >= 12), 'at a computer the Home chips keep their padding (the selected one does not touch its edge)', cp);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable', { timeout: 5000 });
  ok(await pg.locator('.ctable tbody tr').count() >= 5, 'at a computer an admin\'s Clients row opens the client table, not the Today cards');
  await pg.close(); } catch (e) { ok(false, 'at a computer an admin\'s Clients row opens the client table (could not: ' + String(e).slice(0, 120) + ')'); }
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('ultrawide: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const uw = await pg.evaluate(() => { const c = document.querySelector('#home .dcol'), k = document.querySelector('#home .pcard'); if (!c || !k) return { missing: [c ? '' : '.dcol', k ? '' : '.pcard'].filter(Boolean).join() }; return { gap: Math.round(innerWidth - c.getBoundingClientRect().right), card: Math.round(k.getBoundingClientRect().width) }; });
  ok(!uw.missing && uw.gap <= 40 && uw.card >= 250 && uw.card <= 420, 'on a 3440-wide monitor Home runs the full width (no blank band on the right) and the client cards stay a sensible size', uw);
  await pg.close(); } catch (e) { ok(false, 'the 3440-wide Home check could not run: ' + String(e).slice(0, 120)); }
ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
await browser.close();
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
