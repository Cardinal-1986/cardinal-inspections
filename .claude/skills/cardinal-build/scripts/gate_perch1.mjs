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
  const calls = { inserts: [], uploads: [], removed: [], updates: [], selects: [], rpcs: [], signed: [] };
  /* perch 13: the past-jobs tables, sample streets only. pi1 is linked to d4; pi2 sits next to a1's house. */
  const who = () => location.search.indexOf('prod') !== -1 ? 'curtis@cardinalrenovations.net' : location.search.indexOf('wide') !== -1 ? 'theo@cardinalrenovations.net' : 'rep@cardinal.test';
  const PH = (id, label, d, sv, cust) => ({ label, path: 'past-installs/' + id + '/' + label.toLowerCase() + '.jpg', taken_on: d, same_view: sv, cust, companycam_photo_id: null });
  const past = [
    { id: 'pi1', source_key: 'roof:s1', trade: 'roof', street: '12 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.76, lng: -84.19, install_date: '2026-06-02', product: 'Owens Corning Duration', colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'supplier order', units: null, gutter_ft: null, downspout_ft: null, photos: [PH('pi1', 'Before', '2026-05-25', true, true), PH('pi1', 'During', '2026-05-26', false, false), PH('pi1', 'After', '2026-05-28', true, true)], project_id: 'd4' },
    { id: 'pi2', source_key: 'roof:s2', trade: 'roof', street: '40 Example Rd', city: 'Kettering', state: 'OH', zip: '45400', lat: 39.70, lng: -84.17, install_date: '2025-09-15', product: 'Owens Corning Duration', colour: 'Estate Gray', colour_hex: null, colour_source: 'supplier order', photos: [PH('pi2', 'After', '2025-09-16', false, true)], project_id: null },
    { id: 'pi3', source_key: 'roof:s3', trade: 'roof', street: '7 Test Ct', city: 'Troy', state: 'OH', zip: '45400', lat: 40.04, lng: -84.20, install_date: '2024-05-10', product: 'Owens Corning Oakridge', colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'owner', photos: [PH('pi3', 'After', '2024-05-11', false, false)], project_id: null },
    { id: 'pi4', source_key: 'roof:s4', trade: 'roof', street: '3 Mock Ln', city: 'Vandalia', state: 'OH', zip: '45400', lat: 39.89, lng: -84.20, install_date: '2025-07-01', product: 'Owens Corning Duration', colour: 'onyx-black', colour_hex: '#3A3E41', colour_source: 'wrapper', photos: [PH('pi4', 'After', '2025-07-02', false, true)], project_id: null },
    { id: 'pi5', source_key: 'roof:s5', trade: 'roof', street: '9 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: null, lng: null, install_date: '2025-04-01', product: 'Owens Corning Duration', colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'supplier order', photos: [PH('pi5', 'After', '2025-04-02', false, true)], project_id: null },
    { id: 'pi6', source_key: 'roof:s6', trade: 'roof', street: '15 Pattern Pl', city: 'Huber Heights', state: 'OH', zip: '45400', lat: 39.84, lng: -84.12, install_date: null, product: null, colour: null, colour_hex: null, colour_source: null, photos: [], project_id: null },
    { id: 'pi7', source_key: 'siding:s7', trade: 'siding', street: '22 Example Rd', city: 'Kettering', state: 'OH', zip: '45400', lat: 39.69, lng: -84.16, install_date: '2025-10-01', product: 'Sample siding', colour: null, colour_hex: null, colour_source: null, photos: [PH('pi7', 'After', '2025-10-02', false, false)], project_id: null },
    { id: 'pi8', source_key: 'gutters:s8', trade: 'gutters', street: '5 Demo Dr', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.75, lng: -84.20, install_date: '2025-11-01', product: 'Seamless, 6 in', colour: null, gutter_ft: 140, downspout_ft: 60, photos: [], project_id: null },
    { id: 'pi9', source_key: 'windows:s9', trade: 'windows', street: '8 Trial St', city: 'Troy', state: 'OH', zip: '45400', lat: 40.03, lng: -84.21, install_date: '2024-08-01', product: 'Sample windows', colour: null, units: 12, photos: [], project_id: null },
    { id: 'pi10', source_key: 'roof:s10', trade: 'roof', street: '30 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.77, lng: -84.18, install_date: '2026-03-01', product: 'Owens Corning Duration', colour: 'driftwood', colour_hex: '#8A7B66', colour_source: 'visual', photos: [PH('pi10', 'Before', '2026-02-27', true, true), PH('pi10', 'After', '2026-03-02', true, true)], project_id: null }
  ];
  const oc = [{ slug: 'estate-gray', name: 'Estate Gray', hex: '#6B6E70' }, { slug: 'onyx-black', name: 'Onyx Black', hex: '#3A3E41' }, { slug: 'driftwood', name: 'Driftwood', hex: '#8A7B66' }, { slug: 'teak', name: 'Teak', hex: '#6E5A45' }];
  const priv = [{ install_id: 'pi1', client_name: 'Test Dogwood', crew: 'Sample Crew', crew_pay: 1000, invoice_ref: 'TEST-001', invoice_date: '2026-06-10', squares: 24.5, supplier_order: { date: '2026-05-27', bundles: 74 }, note: 'sample' },
    /* perch 13e: the other shapes a supplier order is saved in: a siding order, a windows order, a roof with intake
       vents, a list of orders, and intake vents with no shingle order */
    { install_id: 'pi7', client_name: null, crew: 'Sample Crew B', crew_pay: 2500, invoice_ref: null, invoice_date: null, squares: null, supplier_order: { supplier: 'Sample Supply', date: '2025-09-20', po_or_name: 'TEST-PO-7', where: 'Sample Yard', total: 3210.5, product: 'Sample siding panels', note: null }, note: 'sample' },
    { install_id: 'pi9', client_name: null, crew: null, crew_pay: 900, invoice_ref: null, invoice_date: null, squares: null, supplier_order: { supplier: 'Sample Supply', po: 'TEST-PO-9', orders: ['TEST-ORD-1', 'TEST-ORD-2'], material: 1234.5 }, note: 'sample' },
    { install_id: 'pi10', client_name: 'Test Example', crew: 'Sample Crew', crew_pay: null, invoice_ref: 'TEST-010', invoice_date: '2026-03-09', squares: 30, supplier_order: { supplier: 'Sample Supply', date: '2026-02-20', bundles: 90, item: 'Sample shingle', vents: { kind: 'Sample', pieces: 12, orders: ['TEST-ORD-3'], note: null, extra: null } }, note: 'sample' },
    { install_id: 'pi8', client_name: null, crew: 'Sample Crew C', crew_pay: null, invoice_ref: null, invoice_date: null, squares: null, supplier_order: [{ supplier: 'Sample Supply', date: '2025-10-20' }, { supplier: 'Sample Supply', po: 'TEST-PO-8' }], note: 'sample' },
    { install_id: 'pi3', client_name: null, crew: null, crew_pay: null, invoice_ref: null, invoice_date: null, squares: null, supplier_order: { vents: { kind: 'Sample', pieces: 6, orders: ['TEST-ORD-4', 'TEST-ORD-5'], note: null, extra: 'Sample extra' } }, note: 'sample' },
    /* perch 13f: order lists saved as dates, intake-vent orders saved as [date, order, what], a date inside an invoice reference */
    { install_id: 'pi4', client_name: null, crew: null, crew_pay: null, invoice_ref: 'Sample 2025-07-12', invoice_date: '2025-07-12', squares: null, supplier_order: { supplier: 'Sample Supply', orders: ['2025-03-14', '2025-04-15'], vents: { kind: 'Sample', pieces: 4, orders: [['2025-08-11', 'TEST-ORD-6', 'Sample 4 pieces'], ['2025-09-18', 'TEST-ORD-7', 'Sample 2 pieces']] } }, note: 'sample' }];
  /* perch 13f: the admin note in the shape the load writes it */
  priv[0].note = 'Sample note one | Date: 2026-06-21 from install-day photos | Installs app key: TEST-KEY-1';
  /* three more finished jobs, only where a check asks for them: finished today with no After photo (To OK lists it),
     finished before 4 Dec (not listed), finished today with an After photo (not listed) */
  if (window.__more) {
    projects.push({ id: 'h8', name: 'Test Hazel', address: '8 Hazel Ct, Dayton, OH', street: '8 Hazel Ct', city: 'Dayton', phone: '', stage: 'Completed', checklist: JSON.stringify({ trades: ['Roofing'], t_Completed: new Date(now).toISOString() }), updated_at: iso(0.2) });
    projects.push({ id: 'i9', name: 'Test Ivy', address: '9 Ivy Pl, Dayton, OH', street: '9 Ivy Pl', city: 'Dayton', phone: '', stage: 'Completed', checklist: JSON.stringify({ t_Completed: '2026-11-20T15:00:00.000Z' }), updated_at: iso(0.3) });
    projects.push({ id: 'j10', name: 'Test Juniper', address: '10 Juniper Way, Dayton, OH', street: '10 Juniper Way', city: 'Dayton', phone: '', stage: 'Closed', checklist: JSON.stringify({ t_Closed: new Date(now).toISOString() }), updated_at: iso(0.4) });
    photos.push({ id: 'jx', project_id: 'j10', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(0.5), source: 'camera', taken_at: iso(0.5), stage_mark: 'after' });
  }
  /* perch 13 review: when a job counts as finished. k11 was closed today and m13 invoiced today, neither ever marked
     Completed (no finish date on record); l12 has sat at Completed since today. */
  if (window.__more2) {
    projects.push({ id: 'k11', name: 'Test Kauri', address: '11 Kauri Ct, Dayton, OH', street: '11 Kauri Ct', city: 'Dayton', phone: '', stage: 'Closed', checklist: JSON.stringify({ t_Closed: new Date(now).toISOString() }), updated_at: iso(0.2) });
    projects.push({ id: 'l12', name: 'Test Laurel', address: '12 Laurel Ln, Dayton, OH', street: '12 Laurel Ln', city: 'Dayton', phone: '', stage: 'Completed', checklist: JSON.stringify({ stage_since: new Date(now).toISOString() }), updated_at: iso(0.2) });
    projects.push({ id: 'm13', name: 'Test Maple', address: '13 Maple St, Dayton, OH', street: '13 Maple St', city: 'Dayton', phone: '', stage: 'Invoiced', checklist: JSON.stringify({ t_Invoiced: new Date(now).toISOString() }), updated_at: iso(0.2) });
  }
  if (window.__mine) past.find(r => r.id === 'pi4').project_id = 'c3';   /* a client whose house was roofed before */
  if (window.__guess) past.find(r => r.id === 'pi10').project_id = 'f6';   /* perch 13e: a client whose roof colour was judged by eye */
  /* perch 13f: the real shape of the photos (same_view only on the Before or During photo, never on the After), a
     roof paired by a During photo, and a windows job with a photo */
  if (window.__sv) { past.forEach(r => (r.photos || []).forEach(p => { if (p.label === 'After') p.same_view = false; }));
    past.find(r => r.id === 'pi4').photos.unshift(PH('pi4', 'During', '2025-06-14', true, true)); past.find(r => r.id === 'pi9').photos = [PH('pi9', 'After', '2024-08-19', false, false)]; }
  if (window.__two) past.find(r => r.id === 'pi8').project_id = 'd4';   /* perch 13f: a client with two finished jobs */
  if (window.__notown) { const r = past.find(x => x.id === 'pi5'); r.city = null; r.zip = null; }   /* perch 13f: no point, no town, no zip */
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
        if (name === 'past_installs' && window.__pastErr) return Promise.resolve({ data: null, error: { message: 'offline' } }).then(res);
        if (name === 'past_installs') rows = past.map(r => Object.assign({}, r));
        if (name === 'oc_colors') rows = oc.slice();
        if (name === 'past_installs_private') rows = who() === 'theo@cardinalrenovations.net' ? priv.slice() : [];   /* the database's rule: admins only */
        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
        const total = rows.length;
        if (st.lte) rows = rows.filter(r => r[st.lte[0]] <= st.lte[1]);
        if (st.gte) rows = rows.filter(r => r[st.gte[0]] >= st.gte[1]);
        if (st.notnull) rows = rows.filter(r => r[st.notnull] != null);
        if (name === 'project_photos') rows.sort((a, b) => a.created_at < b.created_at ? 1 : -1);
        if (st.lim) rows = rows.slice(0, st.lim);
        const slow = (name === 'project_photos' && window.__slow && st.filters.some(([k, v]) => k === 'project_id' && v === window.__slow)) || (name === 'past_installs_private' && window.__slowPriv);
        return (slow ? new Promise(r => setTimeout(r, name === 'past_installs_private' ? window.__slowPriv : (window.__slowMs || 500))) : Promise.resolve()).then(() => ({ data: rows, error: null, count: st.count ? total : null })).then(res);
      }
    };
    return q;
  };
  window.__calls = calls;
  window.PERCH_TEST_CLIENT = {
    auth: {
      getSession: () => Promise.resolve({ data: { session: window.__signedOut ? null : { user: { email: who() } } } }),
      signInWithPassword: () => Promise.resolve({ error: { message: 'no' } }),
      signOut: () => { window.__signedOut = true; return Promise.resolve({}); }
    },
    from: table,
    rpc: (fn) => { calls.rpcs.push(fn); return Promise.resolve({ data: fn === 'is_perch_admin' ? who() === 'theo@cardinalrenovations.net' : null, error: null }); },
    storage: { from: () => ({
      createSignedUrls: (paths) => { const ps = (paths || []).filter(p => /^past-installs\//.test(p)); calls.signed.push(...ps); if (window.__signFail) return Promise.resolve({ data: null, error: { message: 'offline' } }); return (window.__slowSign ? new Promise(r => setTimeout(r, window.__slowSign)) : Promise.resolve()).then(() => ({ data: ps.map(p => /-t\.jpg$/.test(p) && !window.__thumbs ? { path: p, error: 'Object not found', signedUrl: null } : { path: p, signedUrl: (window.__badFull === p ? 'data:image/gif;base64,AAAA#' : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#') + p }), error: null })); },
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
ok(await page.evaluate(() => { const b = document.querySelector('.tabbar [data-go="took"]'); return !!b && !b.classList.contains('soon') && !b.hasAttribute('aria-disabled') && getComputedStyle(b, '::after').content === 'none' && !document.querySelector('.tabbar [data-what="To OK"]'); }), 'perch 13: the bottom bar\'s To OK is a real button now, with no Soon tag');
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
ok((await page.locator('#drawer .mrow').allInnerTexts()).map(t => t.replace(/\d+$/, '').trim()).join('|') === 'Clients|Recents|Map|Checklists|To OK|Past jobs|Showcase|Cardinal app|Sign out', 'the menu lists Clients, Recents, Map, Checklists, To OK, Past jobs, Showcase, Sign out');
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
  const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [], vopts: [], fopts: [] };
  window.__L = rec;
  window.L = {
    map: (id) => { rec.maps++; const m = { setView(ll, z, o) { rec.views.push([ll, z]); rec.vopts.push(o || null); return m; }, fitBounds(b, o) { rec.fits.push(b); rec.fopts.push(o || null); return m; }, remove() { rec.removed = (rec.removed || 0) + 1; }, on() { return m; }, latLngToContainerPoint(ll) { const a = Array.isArray(ll) ? ll : [ll.lat, ll.lng]; return { x: a[1] * 1000, y: -a[0] * 1000 }; } }; document.getElementById(id).setAttribute('data-drawn', '1'); return m; },
    tileLayer: (u) => ({ addTo() { rec.tiles.push(u); return this; } }),
    circleMarker: (ll, o) => { const mk = { ll, o, h: {}, addTo() { rec.markers.push(mk); return mk; }, on(e, f) { mk.h[e] = f; return mk; }, fire(e, a) { mk.h[e] && mk.h[e](a); } }; return mk; }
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
/* perch 13: past jobs, names and pay for admins only, Show a customer, Before and after, colour on the map, To OK */
const SEED13 = () => { try { localStorage.setItem('geo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lon: -84.171 })); } catch (e) {} };
const MORE = () => { window.__more = true; };
const FLOOR = (scope) => { const bad = [], tiny = [];
  document.querySelectorAll(scope).forEach(R => {
    R.querySelectorAll('button, a, input, select, textarea').forEach(b => { const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') return; if (r.height < 44 || r.width < 44) bad.push((b.id || b.className || b.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
    R.querySelectorAll('*').forEach(e => { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 11) tiny.push(e.className || e.tagName); }); });
  return { bad, tiny }; };
const COVER = () => { const s = document.getElementById('scrim'), bg = s ? getComputedStyle(s).backgroundColor : '', nums = bg.replace(/[^0-9.,]/g, '').split(',').map(Number), alpha = !s ? 0 : nums.length === 4 ? nums[3] : 1;
  const seen = [...document.body.querySelectorAll('*')].filter(e => !e.closest('#pick, #scrim, #cmp, #toast') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => e.textContent.trim().slice(0, 32));
  return { alpha, bg, n: seen.length, seen: seen.slice(0, 8) }; };
const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 140) + ')'); } };
const P13 = pathToFileURL(file).href;
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13 phone: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(250);
  const b0 = await pg.evaluate(() => ({ past: window.__calls.selects.filter(x => /^past_installs/.test(x.table)).length, rpc: (window.__calls.rpcs || []).join(), padmin: window.Perch.state.padmin, build: window.Perch.build }));
  ok(b0.past === 0 && b0.rpc === 'is_perch_admin' && b0.padmin === false && b0.build === 'perch 13g · past jobs · 2026-12-05', 'perch 13: nothing from the past jobs is read at start-up; the admin question is asked once after sign-in, and a rep is not an admin', b0);
  const t0 = await pg.evaluate(() => { const tab = document.querySelector('.tabbar [data-go="took"]'), q = [...document.querySelectorAll('.quick button')].find(b => /To OK/.test(b.textContent));
    return { tab: !!tab && !tab.classList.contains('soon') && !tab.hasAttribute('aria-disabled') && getComputedStyle(tab, '::after').content === 'none', quick: !!q && !q.classList.contains('soon') && !q.hasAttribute('aria-disabled') && q.getAttribute('data-go') === 'took' }; });
  ok(t0.tab && t0.quick, 'To OK opens: no Soon tag on the bottom bar or on Home\'s To OK button', t0);
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer');
  await pg.waitForFunction(() => /^\d+$/.test(((document.querySelector('#drawer .mrow[data-go="past"] .n') || {}).textContent) || ''));
  const m0 = await pg.evaluate(() => { const lab = [...document.querySelectorAll('#drawer .lab')].find(x => x.textContent === 'Work'), pj = document.querySelector('#drawer .mrow[data-go="past"]'), ok1 = [...document.querySelectorAll('#drawer .mrow')].find(b => /To OK/.test(b.textContent));
    return { n: pj.querySelector('.n').textContent, under: !!lab && !!ok1 && ok1.nextElementSibling === pj && !!(lab.compareDocumentPosition(pj) & Node.DOCUMENT_POSITION_FOLLOWING), okReal: !!ok1 && !ok1.classList.contains('soon') && ok1.getAttribute('data-go') === 'took', reads: window.__calls.selects.filter(x => x.table === 'past_installs').length }; });
  ok(m0.n === '10' && m0.under && m0.okReal && m0.reads === 1, 'perch 13: the menu has Past jobs under Work right after To OK (perch 13g: a staff screen), with its count, read once when the menu opens; To OK is a real row', m0);
  await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow');
  await pg.waitForFunction(() => document.querySelectorAll('#plist .prow img').length === 7);
  const l0 = await pg.evaluate(() => { const r = [...document.querySelectorAll('#plist .prow')]; return { n: r.length, first: r[0].innerText.replace(/\s+/g, ' ').trim(), last: r[r.length - 1].dataset.past, tint: r.filter(x => !x.querySelector('img')).map(x => x.querySelector('.pth').getAttribute('style')), chips: [...document.querySelectorAll('[data-ptrade]')].map(b => b.textContent).join('|'), count: document.getElementById('pcount').textContent, clients: window.Perch.state.clients.length, wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(l0.n === 10 && l0.clients === 7 && l0.chips === 'All|Roof|Siding|Gutters|Windows' && l0.count === '10' && l0.wide, 'perch 13: Past jobs is its own list of every past job (none is added to the clients), with All, Roof, Siding, Gutters, Windows', l0);
  ok(/^12 Sample Ave/.test(l0.first) && /Dayton · Jun 2026/.test(l0.first) && /Estate Gray · Roof$/.test(l0.first) && l0.last === 'pi6', 'a row shows the street, town, month and year, colour and trade; newest first, a job with no date last', l0.first);
  ok(l0.tint.length === 3 && l0.tint.every(x => /^background:#[0-9A-Fa-f]{6}$/.test(x)), 'a past job with no finished photo shows a colour-tinted tile instead of a photo', l0.tint);
  ok(await pg.evaluate(() => { const c = document.getElementById('pcolChip'), r = c.getBoundingClientRect(); return c.parentElement.firstElementChild === c && r.left >= 0 && r.right <= innerWidth; }), 'the Colour chip leads the row, so a phone always shows it (and the colour picked)');
  /* perch 13g: the list is redrawn 150 ms after the last key, so each search waits for it */
  await pg.fill('#pq', 'kettering'); await pg.waitForTimeout(400); const s1 = await pg.locator('#plist .prow').count();
  await pg.fill('#pq', 'sample ave'); await pg.waitForTimeout(400); const s2 = await pg.locator('#plist .prow').count(); const c2 = await pg.locator('#pcount').textContent();
  await pg.fill('#pq', ''); await pg.waitForTimeout(400);
  ok(s1 === 2 && s2 === 3 && c2 === '3 of 10', 'search finds past jobs by town or street', { s1, s2, c2 });
  await pg.click('[data-ptrade="roof"]'); const s3 = await pg.locator('#plist .prow').count();
  await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol]');
  const sh0 = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-pcol]')].map(b => b.textContent.trim()));
  await pg.click('#pick [data-pcol="estate-gray"]'); await pg.waitForSelector('#pcolChip[aria-pressed="true"]');
  const s4 = await pg.locator('#plist .prow').count(), cl = await pg.locator('#pcolChip').innerText();
  ok(s3 === 7 && sh0.join('|') === 'All colours7|Estate Gray4|Driftwood (not confirmed)1|Onyx Black1|Colour not on record1' && s4 === 4 && /Estate Gray/.test(cl), 'Roof narrows to roofs; the Colour sheet lists the colours present with counts, and picking one filters', { s3, sh0, s4, cl });
  await T('the Colour sheet check', async () => {
    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol]');
    const cs0 = await pg.evaluate(() => { const cur = document.querySelector('#pick .opt[aria-current="true"]'), other = document.querySelector('#pick .opt:not([aria-current="true"])'), x = document.querySelector('#pick .xbtn'), xr = x ? x.getBoundingClientRect() : null;
      return { cur: cur ? cur.dataset.pcol : null, tick: !!(cur && cur.querySelector('svg')), otherTick: !!(other && other.querySelector('svg')), differs: !!(cur && other) && (getComputedStyle(cur).backgroundColor !== getComputedStyle(other).backgroundColor), x: xr ? [Math.round(xr.width), Math.round(xr.height)] : null, xname: x ? x.getAttribute('aria-label') : '' }; });
    const csf = await pg.evaluate(FLOOR, '#pick');
    await pg.evaluate(() => { const x = document.querySelector('#pick .xbtn'); if (x) x.click(); });
    const cs1 = await pg.evaluate(() => ({ pick: !!document.getElementById('pick'), col: window.Perch.state.pcol }));
    if (cs1.pick) await pg.keyboard.press('Escape');
    ok(cs0.cur === 'estate-gray' && cs0.tick && !cs0.otherTick && cs0.differs && cs0.x && cs0.x[0] >= 44 && cs0.x[1] >= 44 && cs0.xname === 'Close' && !cs1.pick && cs1.col === 'estate-gray' && csf.bad.length === 0 && csf.tiny.length === 0, 'perch 13 review: the Colour sheet marks the colour picked (a tick and a tint) and has a 44px Close that keeps the filter', { cs0, cs1, csf });
  });
  await pg.click('#pcolChip'); await pg.click('#pick [data-pcol=""]'); await pg.click('[data-ptrade="all"]'); await pg.waitForFunction(() => document.querySelectorAll('#plist .prow').length === 10);
  const fl0 = await pg.evaluate(FLOOR, '#app');
  ok(fl0.bad.length === 0 && fl0.tiny.length === 0, 'on Past jobs every control is at least 44px and no text is under 11px', fl0);
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
  await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
  const j0 = await pg.evaluate(() => ({ h1: document.querySelector('.pjob h1').textContent, fact: document.querySelector('.pfact').innerText, cap: [...document.querySelectorAll('#pjstrip figcaption')].map(x => x.textContent).join('|'), dir: ((document.querySelector('.pfact a[href*="google.com/maps"]') || {}).href) || '', open: document.querySelectorAll('.pfact [data-pclient="d4"]').length, adm: document.querySelectorAll('#padBtn, #padBox').length, cmp: document.querySelectorAll('.pjob [data-cmp="pi1"]').length, priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length, text: document.body.innerText }));
  ok(j0.h1 === '12 Sample Ave' && /Installed\s+June 2026\s+Colour/.test(j0.fact) && /Colour\s+Estate Gray\s+From the supplier order/.test(j0.fact) && j0.cap === 'After · May 2026|Before · May 2026|During · May 2026', 'perch 13: a past job shows its photos (the finished one first), when it was installed, the colour and where the colour came from', j0);
  ok(/destination=39\.76,-84\.19/.test(j0.dir) && j0.open === 1 && j0.cmp === 1, 'it has Directions to the roof, Open client (its address matched a client), and Before and after', j0);
  ok(j0.adm === 0 && j0.priv === 0 && !/Test Dogwood|Sample Crew|\$/.test(j0.text), 'a rep sees no Admin details button and the private table is never asked; no name or money on the page', { adm: j0.adm, priv: j0.priv });
  const fl1 = await pg.evaluate(FLOOR, '#app');
  ok(fl1.bad.length === 0 && fl1.tiny.length === 0, 'on a past job every control is at least 44px and no text is under 11px', fl1);
  await pg.click('.pjob [data-cmp="pi1"]'); await pg.waitForSelector('#cmp #cmpR');
  const k0 = await pg.evaluate(() => ({ clip: document.getElementById('cmpB').style.clipPath, labels: [...document.querySelectorAll('#cmp .cmpl')].map(x => x.textContent).join('|'), h: Math.round(document.getElementById('cmpR').getBoundingClientRect().height), focus: document.activeElement && document.activeElement.id, bg: getComputedStyle(document.getElementById('cmp')).backgroundColor, srcs: [...document.querySelectorAll('#cmp img')].map(i => i.getAttribute('src').split('#')[1]).join('|'), cap: ((document.querySelector('#cmp .cmpcap') || {}).textContent || ''), knob: !!document.querySelector('#cmp #cmpKnob'), title: ((document.querySelector('#cmp .shead b') || {}).textContent || '') }));
  await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight');
  const k1 = await pg.evaluate(() => document.getElementById('cmpB').style.clipPath);
  const fl2 = await pg.evaluate(FLOOR, '#cmp');
  await pg.keyboard.press('Escape');
  const k2 = await pg.evaluate(() => ({ gone: !document.getElementById('cmp'), focus: document.activeElement && document.activeElement.getAttribute('data-cmp') }));
  ok(/inset\(0(px)? 50% 0(px)? 0(px)?\)/.test(k0.clip) && k0.labels === 'Before · May 2026|After · May 2026' && k0.h >= 44 && k0.focus === 'cmpR' && k0.bg === 'rgb(11, 13, 15)' && k0.srcs === 'past-installs/pi1/after.jpg|past-installs/pi1/before.jpg', 'perch 13: Before and after opens dark with the two photos stacked, the top one clipped at the middle, dated labels, and a slider at least 44px', k0);
  ok(/inset\(0(px)? 48% /.test(k1) && k2.gone && k2.focus === 'pi1' && fl2.bad.length === 0 && fl2.tiny.length === 0, 'the arrow keys move the line; Esc closes it and goes back to the button', { k1, k2, fl2 });
  ok(k0.cap === 'Estate GrayFrom the supplier order' && k0.knob, 'under the photos it names the colour and where the colour came from, and a round handle sits on the line', k0);
  ok(k0.title === 'Before and after' && !src.includes(String.fromCodePoint(0x2194)), 'perch 13 review: the compare sheet is titled "Before and after" in words (no arrow character, which some phones draw as an emoji)', k0.title);
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
  await pg.click('.tabbar [data-go="home"]'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn');
  const q0 = await pg.evaluate(() => ({ trio: [...document.querySelectorAll('.trio button')].map(b => b.textContent.trim()).join('|'), inCard: !!document.querySelector('.status #showBtn'), h: Math.round(document.getElementById('showBtn').getBoundingClientRect().height) }));
  await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2);
  const q1 = await pg.evaluate(() => { const p = document.getElementById('pick'); return { chips: [...p.querySelectorAll('[data-sccol]')].map(b => b.textContent).join('|'), on: (p.querySelector('[data-sccol][aria-pressed="true"]') || {}).textContent, rows: [...p.querySelectorAll('.scrow b')].map(b => b.textContent).join('|'), line: [...p.querySelectorAll('.scrow')].map(r => r.querySelectorAll('small')[1].textContent), dir: [...p.querySelectorAll('.scdir')].map(a => { const b = a.getBoundingClientRect(); return { href: a.getAttribute('href'), w: Math.round(b.width), h: Math.round(b.height) }; }), cmp: [...p.querySelectorAll('[data-cmp]')].map(b => b.dataset.cmp + ':' + b.dataset.cust).join(), open: p.querySelectorAll('[data-past], #padBtn').length, foot: (p.querySelector('.scfoot') || {}).textContent, text: p.innerText, imgs: [...p.querySelectorAll('.scrow img')].map(i => i.getAttribute('src').split('#')[1]).join('|') }; });
  ok(q0.trio === 'Report|Estimate|Job details' && q0.inCard && q0.h >= 44, 'perch 13: a client not yet complete has Show a customer in the status card (the trio is unchanged)', q0);
  ok(q1.chips === 'Estate Gray|Onyx Black' && q1.on === 'Estate Gray' && q1.rows === '40 Example Rd|12 Sample Ave' && q1.line[0] === '0.1 mi · Sep 2025', 'Show a customer lists the roofs in a colour nearest the client\'s house (not the phone), with distance and month', q1);
  ok(q1.dir.length === 2 && q1.dir.every(d => d.w >= 48 && d.h >= 48) && /destination=39\.7,-84\.17$/.test(q1.dir[0].href) && q1.cmp === 'pi1:1', 'each row has a 48px Directions button to the roof, and Compare only where a before and after are cleared for customers', q1);
  const q1b = await pg.evaluate(() => { const b = document.querySelector('#pick [data-cmp]'), r = b.getBoundingClientRect(), l = b.querySelector('.sclabel'), lr = l ? l.getBoundingClientRect() : null; return { w: Math.round(r.width), h: Math.round(r.height), name: b.getAttribute('aria-label'), cap: l && lr.width > 20 && lr.height >= 11 && parseFloat(getComputedStyle(l).fontSize) >= 11 && l.scrollWidth <= l.clientWidth + 1 ? l.textContent : '', cut: [...document.querySelectorAll('#pick .scmid b')].filter(x => x.scrollWidth > x.clientWidth).map(x => x.textContent) }; });
  ok(q1b.w >= 48 && q1b.w <= 60 && q1b.h >= 48 && q1b.cap === 'Compare' && /^Compare before and after/.test(q1b.name) && q1b.cut.length === 0, 'on a phone Compare is a 48px button with a visible Compare caption under its icon (not a second round button beside Directions) and a spoken name, and no street is cut short', q1b);
  ok(q1.open === 0 && q1.foot === 'Street and photos only. No names, no prices.' && !/Test |\$|Sample Crew/.test(q1.text) && q1.imgs === 'past-installs/pi2/after.jpg|past-installs/pi1/after.jpg', 'it shows street and photos cleared for customers only: no names, no prices, no way into the past-job page or the admin card', q1);
  const fl3 = await pg.evaluate(FLOOR, '#pick');
  const cv0 = await pg.evaluate(COVER);
  ok(cv0.alpha >= 0.9 && cv0.n === 0, 'perch 13 review: on a phone nothing behind Show a customer can be read (an opaque cover; the page is hidden while it is open)', cv0);
  await pg.click('#pick [data-cmp="pi1"]'); await pg.waitForSelector('#cmp');
  await pg.keyboard.press('Escape'); const q2 = await pg.evaluate(() => ({ cmp: !!document.getElementById('cmp'), pick: !!document.getElementById('pick') }));
  await pg.keyboard.press('Escape'); const q3 = await pg.evaluate(() => !!document.getElementById('pick'));
  ok(fl3.bad.length === 0 && fl3.tiny.length === 0 && !q2.cmp && q2.pick && !q3, 'Compare opens over the sheet; Esc closes the compare first, then the sheet; every control 44px or more', { fl3, q2, q3 });
  ok(await pg.evaluate(() => !document.body.classList.contains('scs-on') && getComputedStyle(document.getElementById('app')).visibility === 'visible'), 'closing Show a customer shows the page again');
  await T('the many-colours check', async () => {
    await pg.evaluate(() => { const st = window.Perch.state; for (let i = 1; i <= 14; i++) st.past.push({ id: 'zz' + i, source_key: 'roof:zz' + i, trade: 'roof', street: (100 + i) + ' Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.70 + i / 1000, lng: -84.17, install_date: '2024-01-02', product: null, colour: 'sample-shade-' + i, colour_hex: '#556677', colour_source: 'owner', photos: [{ label: 'After', path: 'past-installs/zz' + i + '/after.jpg', taken_on: '2024-01-03', same_view: false, cust: true }], project_id: null }); });
    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    const mc0 = await pg.evaluate(() => { const row = document.querySelector('#pick .scchips'), ch = [...row.querySelectorAll('.chip')], r = row.getBoundingClientRect(), first = document.querySelector('#pick .scrow').getBoundingClientRect(); return { n: ch.length, h: Math.round(r.height), oneRow: ch.every(c => Math.abs(c.getBoundingClientRect().top - ch[0].getBoundingClientRect().top) < 2), scrolls: row.scrollWidth > row.clientWidth, below: Math.round(first.top - r.top) }; });
    await pg.click('#pick [data-sccol="sample-shade-9"]'); await pg.waitForTimeout(150);
    const mc1 = await pg.evaluate(() => { const row = document.querySelector('#pick .scchips'), on = row.querySelector('[aria-pressed="true"]'), a = on.getBoundingClientRect(), b = row.getBoundingClientRect(); return { on: on.dataset.sccol, inView: a.left >= b.left - 1 && a.right <= b.right + 1 }; });
    ok(mc0.n === 16 && mc0.oneRow && mc0.scrolls && mc0.h <= 60 && mc0.below <= 130 &&mc1.on === 'sample-shade-9' && mc1.inView, 'perch 13 review: with many colours Show a customer keeps the chips on one scrolling row, so the roofs stay in view, and the colour picked scrolls into view', { mc0, mc1 });
  });
  await pg.evaluate(() => { const st = window.Perch.state; st.past = st.past.filter(r => !/^zz/.test(r.id)); });
  if (await pg.locator('#pick').count()) await pg.keyboard.press('Escape');
  await pg.click('.top [data-back]'); await pg.waitForSelector('#home'); await pg.click('#seeAll'); await pg.waitForSelector('[data-pid="d4"]'); await pg.click('[data-pid="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
  const c0 = await pg.evaluate(() => ({ t: document.querySelector('#pcolour .pcolr').innerText, show: document.querySelectorAll('#showBtn').length, inCard: !!document.querySelector('.status #pcolour'), h: Math.round(document.querySelector('.pcolr').getBoundingClientRect().height) }));
  ok(/^Roof colour: Estate Gray · from the supplier order/.test(c0.t) && c0.show === 0 && c0.inCard && c0.h >= 44, 'perch 13: a finished client shows its roof colour and where it came from, with a link to the finished job, and no Show a customer', c0);
  await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact'); const c1 = await pg.locator('.pjob h1').textContent();
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('.status'); const c3 = await pg.locator('h1').first().textContent();
  ok(c1 === '12 Sample Ave' && c3 === 'Test Dogwood', 'the link opens that finished job, and Back returns to the client', { c1, c3 });
  await T('the Back-loop check', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact [data-pclient="d4"]');
    await pg.click('.pfact [data-pclient="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
    await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');
    await pg.click('.pjob .top [data-go]'); await pg.waitForTimeout(300);
    const bl = await pg.evaluate(() => window.Perch.state.view);
    ok(bl === 'past', 'perch 13 review: Past jobs, a job, Open client, See the finished job, then Back goes back to Past jobs (no loop between the client and the job)', bl);
  });
  await pg.close(); } catch (e) { ok(false, 'perch 13 phone checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13 map: ' + String(e)));
  /* the phone checks saved a1's house location in this browser; the map counts below assume the map test's own points */
  await pg.addInitScript(() => { try { localStorage.removeItem('geo:1 Alder Way, Dayton, OH'); } catch (e) {} });
  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L.maps === 1 && /not on the map/.test(document.getElementById('mapnote').textContent));
  const chips = await pg.locator('[data-mshow]').allInnerTexts();
  await pg.evaluate(() => { window.__L.markers = []; }); await pg.click('[data-mshow="done"]');
  await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '6 of 7');
  const d0 = await pg.evaluate(() => { const ms = window.__L.markers, vis = ms.filter(m => m.o.radius === 9), hit = ms.filter(m => m.o.radius >= 22);
    return { vis: vis.map(m => m.o.fillColor), visTap: vis.filter(m => m.o.interactive !== false || m.h.click).length, hit: hit.length, hitTap: hit.filter(m => m.h.click && m.o.interactive !== false).length, leg: document.getElementById('mapleg').innerText.replace(/\s+/g, ' '), chip: !!document.getElementById('mapColChip'), note: document.getElementById('mapnote').textContent, names: /Test /.test(document.getElementById('app').innerText) }; });
  ok(chips.join('|') === 'Active jobs|Scheduled and in progress|Everyone|Finished roofs' && d0.vis.length === 6 && d0.vis.includes('#9AA0A6') && d0.vis.includes('#3A3E41') && d0.vis.every(c => /^#[0-9A-Fa-f]{6}$/.test(c)) && !d0.names, 'perch 13: Finished roofs pins every past roof that has a location, filled with its colour (grey when the colour is not on record)', { chips, d0 });
  ok(d0.hit === 6 && d0.hitTap === 6 && d0.visTap === 0 && /Colour not on record/.test(d0.leg) && /Estate Gray/.test(d0.leg) && d0.chip && /^1 finished roof has no map location/.test(d0.note), 'each pin takes taps on a clear 44px circle; the legend lists the colours and Colour not on record; a roof with no location is counted in words', d0);
  ok(await pg.evaluate(() => { const v = window.__L.markers.filter(m => m.o.radius === 9); return v.length === 6 && v.every(m => (m.o.fillColor === '#9AA0A6') === !!m.o.dashArray) && !!document.querySelector('#mapleg i.cd.none'); }), 'a roof with no colour on record also gets a dashed ring (on the map and in the legend), so it is not read as a grey shingle');
  await T('the nearest-roof check', async () => {
    const nm = await pg.evaluate(() => { const top = window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.77 && m.ll[1] === -84.18); if (!top) return { none: true }; top.fire('click', { latlng: { lat: 39.76, lng: -84.19 } }); const c = document.querySelector('.mapcard b');
      return { b: c ? c.textContent : '', ring: window.__L.markers.some(m => m.o.radius === 14 && m.ll[0] === 39.76 && m.ll[1] === -84.19), halos: window.__L.markers.filter(m => m.o.radius === 11 && m.o.fillColor === '#ffffff' && m.o.interactive === false).length }; });
    ok(nm.b === '12 Sample Ave', 'perch 13 review: a tap goes to the finished roof nearest the finger, not to whichever 44px circle was drawn last (two roofs 14px apart)', nm);
    ok(nm.ring && nm.halos === 6, 'perch 13 review: the tapped roof is ringed on the map, and every roof pin sits on a white ring so a dark shingle shows', nm);
  });
  await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.waitForSelector('.mapcard');
  const d1 = await pg.evaluate(() => { const c = document.querySelector('.mapcard'); return { b: c.querySelector('b').textContent, line: c.querySelector('.mi span').textContent, col: ((c.querySelector('.mi .mcol') || {}).textContent || ''), cut: [...c.querySelectorAll('.mi span')].some(x => x.scrollWidth > x.clientWidth), dir: (c.querySelector('a') || {}).href || '', open: (c.querySelector('[data-past]') || {}).textContent, small: [...c.querySelectorAll('button, a')].filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length, text: c.innerText }; });
  ok(d1.b === '12 Sample Ave' && d1.line === 'Dayton · Jun 2026' && d1.col === 'Estate Gray' && !d1.cut && /destination=39\.76,-84\.19/.test(d1.dir) && d1.open === 'Open' && d1.small === 0 && !/Test /.test(d1.text), 'a tap on a finished roof shows street, town, month, colour (on its own line, never cut short), Directions and Open, never a name', d1);
  await pg.click('#mapColChip'); await pg.waitForSelector('#pick [data-pcol]');
  await pg.evaluate(() => { window.__L.markers = []; }); await pg.click('#pick [data-pcol="onyx-black"]');
  await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '1 of 1');
  const d2 = await pg.evaluate(() => ({ vis: window.__L.markers.filter(m => m.o.radius === 9).map(m => m.o.fillColor), chip: document.getElementById('mapColChip').innerText, card: !!document.querySelector('.mapcard') }));
  ok(d2.vis.join() === '#3A3E41' && /Onyx Black/.test(d2.chip) && !d2.card, 'picking a colour keeps only the roofs in that colour', d2);
  const lg2 = await pg.evaluate(() => [...document.querySelectorAll('#mapleg span')].map(x => x.textContent.trim()).join('|'));
  ok(lg2 === 'Onyx Black', 'perch 13 review: with a colour picked, the legend shows only that colour', lg2);
  await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22).fire('click')); await pg.waitForSelector('.mapcard [data-past]');
  await pg.click('.mapcard [data-past]'); await pg.waitForSelector('.pfact'); const d3 = await pg.locator('.pjob h1').textContent();
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#pmap');
  const d4 = await pg.evaluate(() => ({ view: window.Perch.state.view, show: window.Perch.state.mapShow }));
  await pg.click('[data-mshow="active"]'); await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '2 of 5');
  ok(d3 === '3 Mock Ln' && d4.view === 'map' && d4.show === 'done', 'Open goes to that past job and Back returns to the map; the old chips still work', { d3, d4 });
  await pg.close(); } catch (e) { ok(false, 'perch 13 map checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(MORE); await pg.addInitScript(FAKE); await pg.addInitScript(CLICKS); pg.on('pageerror', e => errs.push('p13 took: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('.took'); await pg.waitForSelector('#okPast');
  const o0 = await pg.evaluate(() => ({ rows: [...document.querySelectorAll('.okrow b')].map(b => b.textContent).join('|'), cnt: (document.querySelector('.okh span') || {}).textContent, cur: document.querySelector('.tabbar [data-go="took"]').getAttribute('aria-current'), later: /Spoken notes and AI guesses will land here later/.test(document.body.innerText), sec2: document.getElementById('okPast').textContent, exp: document.getElementById('okPast').getAttribute('aria-expanded'), listed: document.querySelectorAll('.took .prow').length, btns: [...document.querySelectorAll('.okrow button')].map(b => b.textContent.trim()).join('|'), line: (document.querySelector('.okrow small') || {}).textContent }));
  ok(o0.rows === 'Test Hazel' && o0.cnt === '1' && o0.cur === 'page' && o0.btns === 'Ask crew|Add from library' && /8 Hazel Ct, Dayton/.test(o0.line), 'perch 13: To OK lists the jobs finished since 4 Dec with no After photo (not one finished before, not one that has one), each with Ask crew and Add from library', o0);
  ok(/Past jobs without a finished photo · 3/.test(o0.sec2) && o0.exp === 'false' && o0.listed === 0 && o0.later, 'the past jobs without a finished photo are counted in a closed section, and a line says spoken notes and AI guesses come later', o0);
  const fl4 = await pg.evaluate(FLOOR, '#app');
  ok(fl4.bad.length === 0 && fl4.tiny.length === 0, 'on To OK every control is at least 44px and no text is under 11px', fl4);
  await pg.click('#okPast'); await pg.waitForSelector('.took .prow');
  const o1 = await pg.evaluate(() => ({ ids: [...document.querySelectorAll('.took .prow')].map(b => b.dataset.past).join(), exp: document.getElementById('okPast').getAttribute('aria-expanded') }));
  await pg.click('.took .prow[data-past="pi8"]'); await pg.waitForSelector('.pfact'); const o2 = await pg.evaluate(() => ({ h1: document.querySelector('.pjob h1').textContent, fact: document.querySelector('.pfact').innerText }));
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('.took');
  ok(o1.ids === 'pi8,pi9,pi6' && o1.exp === 'true' && o2.h1 === '5 Demo Dr' && /Gutters\s+140 ft/.test(o2.fact) && /Downspouts\s+60 ft/.test(o2.fact) && await pg.evaluate(() => window.Perch.state.view) === 'took', 'opened, its rows open the past job (with the trade facts), and Back returns to To OK', { o1, o2 });
  await pg.click('[data-ask="h8"]'); await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'job_messages')); await pg.waitForSelector('[data-ask="h8"][disabled]');
  const o3 = await pg.evaluate(() => ({ ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row), btn: document.querySelector('[data-ask="h8"]').textContent.trim() }));
  ok(o3.ins.length === 1 && o3.ins[0].project_id === 'h8' && o3.ins[0].body === 'Needs a finished photo' && Object.keys(o3.ins[0]).length === 2 && /Asked/.test(o3.btn), 'Ask crew posts "Needs a finished photo" to that job\'s chat once (the database stamps who)', o3);
  await pg.click('[data-addlib="h8"]'); await pg.waitForSelector('.status');
  const o4 = await pg.evaluate(() => ({ clicked: window.__clicked.slice(), pid: window.Perch.state.pid, filt: window.Perch.state.filt, mark: (document.getElementById('marking') || {}).textContent || '', on: (document.querySelector('[data-filt][aria-pressed="true"]') || {}).textContent }));
  await pg.setInputFiles('#libIn', { name: 'done.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'project_photos'));
  const o5 = await pg.evaluate(() => window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => ({ pid: i.row.project_id, mark: i.row.stage_mark, src: i.row.source })));
  await pg.click('.top [data-back]'); await pg.waitForSelector('.took');
  const o6 = await pg.evaluate(() => ({ rows: document.querySelectorAll('.okrow').length, none: (document.querySelector('.oknone') || {}).textContent || '' }));
  ok(o4.clicked.join() === 'libIn' && o4.pid === 'h8' && o4.filt === 'after' && /Marking as After/.test(o4.mark) && o4.on === 'After', 'Add from library opens that client with After on and the photo library straight away', o4);
  ok(o5.length === 1 && o5[0].pid === 'h8' && o5[0].mark === 'after' && o5[0].src === 'library' && o6.rows === 0 && /After photo/.test(o6.none), 'the photo is saved marked After, and back on To OK the job has left the list', { o5, o6 });
  await pg.close(); } catch (e) { ok(false, 'perch 13 To OK checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13 admin: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#side .drow'); await pg.waitForTimeout(200);
  const a0 = await pg.evaluate(() => ({ padmin: window.Perch.state.padmin, past: window.__calls.selects.filter(x => /^past_installs/.test(x.table)).length }));
  await pg.hover('#side .mrow[data-go="past"]'); await pg.waitForFunction(() => /^\d+$/.test(((document.querySelector('#side .mrow[data-go="past"] .n') || {}).textContent) || ''));
  await pg.click('#side .mrow[data-go="past"]'); await pg.waitForSelector('.pgrid .prow');
  const a1 = await pg.evaluate(() => { const c = [...document.querySelectorAll('.pgrid .prow')].map(b => b.getBoundingClientRect()); return { n: c.length, row1: c.filter(r => Math.abs(r.top - c[0].top) < 2).length, cur: !!document.querySelector('#side .mrow[data-go="past"][aria-current="page"]'), wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(a0.padmin === true && a0.past === 0 && a1.n === 10 && a1.row1 >= 4 && a1.cur && a1.wide, 'perch 13: at a computer Past jobs is a grid of cards, read when the side menu is first used; Theo is an admin', { a0, a1 });
  const df1 = await pg.evaluate(FLOOR, '#app .past');
  await pg.click('.pgrid .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  const a2 = await pg.evaluate(() => { const l = document.querySelector('.pjgrid > :first-child').getBoundingClientRect(), r = document.querySelector('.pjgrid > :last-child').getBoundingClientRect(); return { cols: r.left >= l.right, exp: document.getElementById('padBtn').getAttribute('aria-expanded'), hidden: document.getElementById('padBox').hidden, label: document.getElementById('padBtn').innerText.replace(/\s+/g, ' '), lock: !!document.querySelector('#padBtn svg'), priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }; });
  ok(a2.cols && a2.exp === 'false' && a2.hidden && /Admin details/.test(a2.label) && /Theo and Joan only/.test(a2.label) && a2.lock && a2.priv === 0, 'for an admin a past job has a closed Admin details button (lock, "Theo and Joan only"); nothing private is fetched until it is tapped', a2);
  const a2b = await pg.evaluate(() => { const st = document.getElementById('pjstrip'), f = st ? st.querySelector('figure') : null, c = document.querySelector('.pjob .pcmp'); if (!f) return { none: true }; return { first: f.querySelector('figcaption').textContent, span: Math.abs(f.getBoundingClientRect().width - st.getBoundingClientRect().width) < 2, cmpW: c ? Math.round(c.getBoundingClientRect().width) : 0 }; });
  ok(a2b.first === 'After · May 2026' && a2b.span && a2b.cmpW >= 44 && a2b.cmpW < 500, 'perch 13 review: at a computer a past job leads with the finished photo across the photo column, and Before and after is a normal-size button', a2b);
  const df2 = await pg.evaluate(FLOOR, '#app .pjob');
  await pg.click('#padBtn'); await pg.waitForFunction(() => /Test Dogwood/.test(document.getElementById('padBox').innerText));
  const a3 = await pg.evaluate(() => ({ box: document.getElementById('padBox').innerText, sel: window.__calls.selects.filter(x => x.table === 'past_installs_private').map(x => x.cols) }));
  ok(a3.sel.length === 1 && /Client\s+Test Dogwood/.test(a3.box) && /Crew\s+Sample Crew/.test(a3.box) && /Crew paid\s+\$1,000\.00/.test(a3.box) && /TEST-001/.test(a3.box) && /Squares\s+24\.5/.test(a3.box) && /May 27, 2026 · 74 bundles/.test(a3.box), 'a tap fetches the private row once and shows the client name, crew, crew paid, invoice, squares and the supplier order', a3);
  const df3 = await pg.evaluate(FLOOR, '#padBox');
  await pg.click('#padBtn'); await pg.click('#side .mrow[data-go="past"]'); await pg.click('.pgrid .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  const a4 = await pg.evaluate(() => ({ exp: document.getElementById('padBtn').getAttribute('aria-expanded'), hidden: document.getElementById('padBox').hidden, sel: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }));
  ok(a4.exp === 'false' && a4.hidden && a4.sel === 1, 'opened again it starts closed (it never opens by itself)', a4);
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat #showBtn');
  await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow');
  const a5 = await pg.evaluate(() => { const r = document.getElementById('pick').getBoundingClientRect(); return { mid: Math.round(r.left + r.width / 2 - innerWidth / 2), w: Math.round(r.width), past: document.querySelectorAll('#pick [data-past], #pick #padBtn').length, text: document.getElementById('pick').innerText, sel: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }; });
  const cv1 = await pg.evaluate(COVER), df4 = await pg.evaluate(FLOOR, '#pick');
  ok(cv1.alpha >= 0.9 && cv1.n === 0, 'perch 13 review: at a computer nothing behind Show a customer can be read: not the side menu\'s client names, not the team chat (an opaque cover; both are hidden while it is open)', cv1);
  await pg.keyboard.press('Escape');
  ok(Math.abs(a5.mid) <= 2 && a5.w <= 480 && a5.past === 0 && !/Test |Sample Crew|\$/.test(a5.text) && a5.sel === 1, 'at a computer Show a customer opens as a centred box from the right-hand panel, and an admin\'s names and pay are not reachable from it', a5);
  await pg.click('#side .mrow[data-go="took"]'); await pg.waitForSelector('.took');
  const a6 = await pg.evaluate(() => { const g = document.querySelector('.okgrid'); if (!g) return { none: true }; const k = [...g.children].map(c => c.getBoundingClientRect()); return { cols: k.length === 2 && k[1].left >= k[0].right, bar: document.querySelectorAll('.tabbar').length }; });
  ok(a6.cols && a6.bar === 0, 'at a computer To OK is two columns, with no bottom bar', a6);
  const df5 = await pg.evaluate(FLOOR, '#app .took'), dfs = { df1, df2, df3, df4, df5 };
  ok(Object.values(dfs).every(f => f.bad.length === 0 && f.tiny.length === 0), 'perch 13 review: at a computer every control is 44px or more and no text is under 11px (Past jobs, a past job, Admin details, Show a customer, To OK)', dfs);
  await pg.close(); } catch (e) { ok(false, 'perch 13 admin and computer checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13 prod: ' + String(e)));
  await pg.goto(P13 + '?prod'); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow'); await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
  const e0 = await pg.evaluate(() => ({ who: window.Perch.state.user.email, padmin: window.Perch.state.padmin, btn: document.querySelectorAll('#padBtn').length, priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length, cols: window.__calls.selects.filter(x => x.table === 'past_installs').map(x => x.cols).join('|') }));
  ok(/^curtis@/.test(e0.who) && e0.padmin === false && e0.btn === 0 && e0.priv === 0 && !/client_name|crew|invoice|squares|supplier_order|(^|,)rep(,|$)/.test(e0.cols) && /colour_hex/.test(e0.cols), 'production (who opens on Today) is still not an admin: no Admin details, the private table is never asked, and the past-jobs read names no private column', e0);
  await pg.close(); } catch (e) { ok(false, 'perch 13 production check could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13, the reviews */
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r admin phone: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  await pg.click('#padBtn'); await pg.waitForFunction(() => /Test Dogwood/.test(document.getElementById('padBox').innerText)); await pg.waitForTimeout(250);
  const ap = await pg.evaluate(() => { const b = document.getElementById('padBox').getBoundingClientRect(), t = document.querySelector('.tabbar').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), tab: Math.round(t.top), y: Math.round(scrollY), h3: document.querySelectorAll('#padBox h3').length }; });
  const apf = await pg.evaluate(FLOOR, '#padBox');
  ok(ap.top >= 0 && ap.bottom <= ap.tab + 1, 'perch 13 review: on a phone, tapping Admin details brings the opened card into view above the bottom bar', ap);
  ok(ap.h3 === 0 && apf.bad.length === 0 && apf.tiny.length === 0, 'perch 13 review: the opened card does not repeat its heading (the button above it is the header), and its text is 11px or more', { ap, apf });
  await pg.close(); } catch (e) { ok(false, 'perch 13 review: Admin details on a phone could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__slowPriv = 700; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r signout: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  await pg.click('#padBtn'); await pg.click('#menuBtn'); await pg.click('#drawer [data-go="signout"]'); await pg.waitForSelector('#si'); await pg.waitForTimeout(1000);
  const so = await pg.evaluate(() => ({ kept: Object.keys(window.Perch.state.ppriv || {}).length, asked: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }));
  ok(so.asked === 1 && so.kept === 0, 'perch 13 review: an admin who signs out while Admin details is loading keeps nothing: the late reply is dropped, not left for the next person on the device', so);
  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the sign-out check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r signing: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const IMGS = () => document.querySelectorAll('#plist .prow img').length;
  await T('the failed-signing check', async () => {
    await pg.evaluate(() => { window.__signFail = 1; });
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow'); await pg.waitForTimeout(300);
    const f0 = await pg.evaluate(IMGS);
    await pg.evaluate(() => { window.__signFail = 0; const u = window.Perch.state.pastUrl; for (const k in u) { const x = u[k]; if (x && typeof x === 'object' && !x.u) x.at -= 31000; } });
    await pg.click('[data-ptrade="roof"]'); await pg.click('[data-ptrade="all"]');
    await pg.waitForFunction(() => document.querySelectorAll('#plist .prow img').length === 7, null, { timeout: 2500 }).catch(() => {});
    const f1 = await pg.evaluate(IMGS);
    ok(f0 === 0 && f1 === 7, 'perch 13 review: when signing the photo links fails, they are asked for again on a later paint, not left blank for the session', { f0, f1 });
  });
  await T('the slow-signing check', async () => {
    await pg.evaluate(() => { window.__slowSign = 600; });
    await pg.click('#plist .prow[data-past="pi10"]'); await pg.waitForSelector('.pjob [data-cmp="pi10"]'); await pg.click('.pjob [data-cmp="pi10"]');
    await pg.waitForSelector('#cmp', { timeout: 3000 });
    const s2 = await pg.evaluate(() => [...document.querySelectorAll('#cmp img')].map(i => i.getAttribute('src') || ''));
    await pg.keyboard.press('Escape');
    ok(s2.length === 2 && s2.every(Boolean), 'perch 13 review: Before and after tapped while the photo links are still being signed waits for them and never opens with a blank photo', s2.map(x => x.split('#')[1] || '(empty)'));
  });
  await T('the leave-early check', async () => {
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pjob [data-cmp="pi1"]');
    await pg.evaluate(() => { document.querySelector('.pjob [data-cmp="pi1"]').click(); document.querySelector('.pjob .top [data-go]').click(); });
    await pg.waitForTimeout(900);
    const s3 = await pg.evaluate(() => ({ cmp: !!document.getElementById('cmp'), view: window.Perch.state.view }));
    if (s3.cmp) await pg.keyboard.press('Escape');
    ok(!s3.cmp && s3.view === 'past', 'perch 13 review: leaving a past job before its photos arrive does not pop Before and after open over the next page', s3);
  });
  await T('the expiry check', async () => {
    await pg.evaluate(() => { window.__slowSign = 0; }); await pg.waitForTimeout(700);
    const n0 = await pg.evaluate(() => { const u = window.Perch.state.pastUrl; for (const k in u) { const x = u[k]; if (x && typeof x === 'object') x.at -= 51 * 60000; } return window.__calls.signed.length; });
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
    await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3, null, { timeout: 2500 }).catch(() => {});
    const n1 = await pg.evaluate(() => ({ signed: window.__calls.signed.length, imgs: document.querySelectorAll('#pjstrip img').length }));
    ok(n1.signed > n0 && n1.imgs === 3, 'perch 13 review: photo links are signed again after 50 minutes (they expire after an hour), so a Perch left open all day still shows the photos', { n0, n1 });
  });
  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the photo-link checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__pastErr = 1; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r read error: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  await pg.click('#menuBtn'); await pg.waitForTimeout(200); await pg.click('#drawer [data-go="past"]');
  await pg.waitForFunction(() => /Could not load the past jobs/.test((document.getElementById('plist') || {}).textContent || ''));
  ok(await pg.locator('#plist .prow').count() === 0, 'perch 13 review: when the past jobs cannot be read, Past jobs says so in words and nothing throws');
  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the failed-read check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__more2 = true; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r took: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('.took');
  const m2 = await pg.evaluate(() => ({ rows: [...document.querySelectorAll('.okrow b')].map(b => b.textContent).join('|'), line: [...document.querySelectorAll('.okrow')].map(r => r.querySelectorAll('small').length + ':' + ((r.querySelector('small') || {}).textContent || '')) }));
  ok(m2.rows === 'Test Laurel', 'perch 13 review: To OK dates a job by when it was marked Completed: one closed or invoiced today but never marked Completed is not listed as finished today; one at Completed since today is', m2);
  ok(m2.line.length === 1 && m2.line[0] === '1:12 Laurel Ln, Dayton · Done today', 'perch 13 review: a To OK row is a line shorter: the address and Done share one line', m2.line);
  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the To OK date check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); } catch (e) {} }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r mine: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="c3"]'); await pg.waitForSelector('#showBtn');
  await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
  const mc = await pg.evaluate(() => ({ chips: [...document.querySelectorAll('#pick [data-sccol]')].map(b => b.textContent).join('|'), on: (document.querySelector('#pick [data-sccol][aria-pressed="true"]') || {}).textContent, rows: [...document.querySelectorAll('#pick .scrow b')].map(b => b.textContent).join('|') }));
  ok(mc.chips === 'Onyx Black|Estate Gray' && mc.on === 'Onyx Black' && mc.rows === '3 Mock Ln', 'perch 13 review: for a client whose house was roofed before, Show a customer leads with that roof\'s colour (ahead of more common ones)', mc);
  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the client-colour check could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13e: the admin card only from the Past jobs list; month dates (windows: the year); colours judged by eye; the
   supplier order in every shape it is saved in */
const PRIVN = () => window.__calls.selects.filter(x => x.table === 'past_installs_private').length;
/* a stray Admin details tap on a page that must not have one: the tap handler itself must refuse */
const STRAY = () => { const m = document.querySelector('#app main') || document.body, b = document.createElement('button'), x = document.createElement('div');
  b.id = 'padBtn'; b.className = 'stray'; b.setAttribute('aria-expanded', 'false'); x.id = 'padBox'; x.className = 'stray'; x.hidden = true; m.appendChild(b); m.appendChild(x); b.click(); };
const PJ = () => ({ h1: (document.querySelector('.pjob h1') || {}).textContent || '', btn: document.querySelectorAll('#padBtn:not(.stray)').length, priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length });
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13e reach: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  const rs = {};
  await T('the admin-card reach check (map)', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.evaluate(() => { window.__L.markers = []; }); await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.click('.mapcard [data-past]'); await pg.waitForSelector('.pfact');
    rs.map = await pg.evaluate(PJ); await pg.evaluate(STRAY); await pg.waitForTimeout(300); rs.mapStray = await pg.evaluate(PRIVN);
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#pmap');
  });
  await T('the admin-card reach check (client page)', async () => {
    /* an admin's client list opens on Today: All clients first, so the sample client is listed */
    await pg.click('.tabbar [data-go="home"]'); await pg.click('#seeAll'); await pg.click('#app .chips [data-sort="recent"]'); await pg.click('[data-pid="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
    await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');
    rs.client = await pg.evaluate(PJ); await pg.evaluate(STRAY); await pg.waitForTimeout(300); rs.clientStray = await pg.evaluate(PRIVN);
  });
  await T('the admin-card reach check (To OK)', async () => {
    await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('#okPast'); await pg.click('#okPast'); await pg.click('.took .prow[data-past="pi8"]'); await pg.waitForSelector('.pfact');
    rs.took = await pg.evaluate(PJ); await pg.evaluate(STRAY); await pg.waitForTimeout(300); rs.tookStray = await pg.evaluate(PRIVN);
  });
  await T('the admin-card reach check (Past jobs list)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
    rs.list = await pg.evaluate(PJ);
    await pg.click('.pfact [data-pclient="d4"]'); await pg.waitForSelector('#pcolour .pcolr'); await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');
    rs.again = await pg.evaluate(PJ);
  });
  ok(!!(rs.map && rs.client && rs.took) && rs.map.btn === 0 && rs.client.btn === 0 && rs.took.btn === 0 && rs.map.h1 === '12 Sample Ave' && rs.client.h1 === '12 Sample Ave' && rs.took.h1 === '5 Demo Dr' && rs.tookStray === 0, 'perch 13e: as an admin, a past job opened from the map pin card, from a client page (See the finished job) or from To OK has no Admin details button, and a stray Admin details tap there asks the private table nothing (0 requests)', rs);
  ok(!!(rs.list && rs.again) && rs.list.btn === 1 && rs.list.priv === 0 && rs.again.btn === 0 && rs.again.priv === 0, 'perch 13e: opened from the Past jobs list it has the Admin details button (closed, nothing fetched); back through Open client and See the finished job it has none', rs);
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the admin-card reach checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13e dates: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi9"]');
  const dl = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#plist .prow')].map(b => [b.dataset.past, b.querySelector('small').textContent])));
  const dp = {};
  for (const id of ['pi10', 'pi9', 'pi4', 'pi1', 'pi6']) {
    await T('the date check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('.pfact');
      dp[id] = await pg.evaluate(() => { const dt = [...document.querySelectorAll('.pfact dt')].find(d => d.textContent === 'Installed'); return { inst: dt ? dt.nextElementSibling.textContent : '', sub: (document.querySelector('.pjsub') || {}).textContent || '' }; });
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  let dk = '';
  await T('the To OK date check', async () => {
    await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('#okPast'); await pg.click('#okPast'); await pg.waitForSelector('.took .prow[data-past="pi9"]');
    dk = await pg.evaluate(() => document.querySelector('.took .prow[data-past="pi9"] small').textContent);
  });
  const vals = Object.values(dp).map(x => x.inst);
  ok(!!(dp.pi10 && dp.pi4 && dp.pi1) && dp.pi10.inst === 'March 2026' && dp.pi10.sub === 'Dayton · Roof · Mar 2026' && dl.pi10 === 'Dayton · Mar 2026' && dp.pi4.inst === 'July 2025' && dp.pi1.inst === 'June 2026' && vals.length === 5 && vals.every(v => /^([A-Z][a-z]+ \d{4}|\d{4}|Date not on record)$/.test(v)), 'perch 13e: a past job dated the 1st of a month (saved that way when only the month is known) shows "March 2026", never a day; every Installed line is a month and year, a year or "Date not on record"', { dp, dl });
  ok(!!dp.pi9 && dp.pi9.inst === '2024' && dp.pi9.sub === 'Troy · Windows · 2024' && dl.pi9 === 'Troy · 2024' && dk === 'Troy · 2024', 'perch 13e: a windows job shows the year only: on its page, in Past jobs and in To OK', { pi9: dp.pi9, list: dl.pi9, took: dk });
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the date checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__guess = true; }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); await pg.addInitScript(SEED13);
  await pg.addInitScript(() => { try { localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 39.75, lon: -84.19 })); } catch (e) {} });
  pg.on('pageerror', e => errs.push('p13e guess: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const gs = {};
  await T('the eye-guess check (Past jobs)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi10"]');
    gs.row = await pg.evaluate(() => { const c = document.querySelector('#plist .prow[data-past="pi10"] .pcl'); return { t: c.textContent, cut: c.scrollWidth > c.clientWidth + 1 }; });
    await pg.click('#plist .prow[data-past="pi10"]'); await pg.waitForSelector('.pfact');
    gs.page = await pg.evaluate(() => { const dt = [...document.querySelectorAll('.pfact dt')].find(d => d.textContent === 'Colour'); return dt ? dt.nextElementSibling.innerText.replace(/\s+/g, ' ').trim() : ''; });
  });
  const SC = async () => { await pg.click('#showBtn'); await pg.waitForSelector('#pick .scchips');
    const keys = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-sccol]')].map(b => b.dataset.sccol)), out = { rows: [] };
    for (const k of keys) { await pg.click('#pick [data-sccol="' + k + '"]'); await pg.waitForTimeout(60); out.rows.push(...await pg.evaluate(() => [...document.querySelectorAll('#pick .scrow b')].map(b => b.textContent))); }
    Object.assign(out, await pg.evaluate(() => ({ chips: [...document.querySelectorAll('#pick [data-sccol]')].map(b => b.textContent), cols: (window.Perch.state.scCols || []).map(c => c.key), text: document.getElementById('pick').innerText })));
    await pg.keyboard.press('Escape'); return out; };
  await T('the eye-guess check (Show a customer)', async () => {
    await pg.click('.tabbar [data-go="home"]'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn');
    gs.a1 = await SC();
    await pg.click('.top [data-back]'); await pg.waitForSelector('#home'); await pg.click('#seeAll'); await pg.click('[data-pid="f6"]'); await pg.waitForSelector('#pcolour .pcolr');
    gs.f6line = await pg.evaluate(() => document.querySelector('#pcolour .pcolr').innerText.replace(/\s+/g, ' ').trim());
    gs.f6 = await SC();
  });
  await T('the eye-guess check (map)', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.77).fire('click')); await pg.waitForSelector('.mapcard .mcol');
    gs.map = await pg.evaluate(() => { const c = document.querySelector('.mapcard .mcol'); return { t: c.textContent, cut: c.scrollWidth > c.clientWidth + 1, b: document.querySelector('.mapcard b').textContent }; });
  });
  const noGuess = x => !!x && !x.chips.some(c => /Driftwood/.test(c)) && !x.cols.includes('driftwood') && !x.rows.includes('30 Sample Ave') && !/Driftwood|30 Sample Ave|not confirmed/i.test(x.text);
  ok(noGuess(gs.a1) && noGuess(gs.f6) && gs.a1.rows.length >= 3 && gs.f6.chips.join('|') === 'Estate Gray|Onyx Black', 'perch 13e: a roof whose colour was judged by eye from the photos never appears in Show a customer, even with a finished photo cleared for customers, and its colour is never a chip there, not even for the client whose roof it is', { a1: gs.a1 && { chips: gs.a1.chips, rows: gs.a1.rows }, f6: gs.f6 && { chips: gs.f6.chips, rows: gs.f6.rows } });
  ok(!!gs.row && gs.row.t === 'Driftwood (not confirmed) · Roof' && !gs.row.cut && gs.page === 'Driftwood Not confirmed (judged by eye from the photos)' && /^Roof colour: Driftwood · not confirmed \(judged by eye from the photos\)/.test(gs.f6line || '') && !!gs.map && gs.map.b === '30 Sample Ave' && gs.map.t === 'Driftwood (not confirmed)' && !gs.map.cut, 'perch 13e: everywhere else that colour says "not confirmed" in plain words: the Past jobs row, the past-job page, the client\'s Roof colour line and the map card, none cut short', { row: gs.row, page: gs.page, f6line: gs.f6line, map: gs.map });
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the eye-guess colour checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13e shapes: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi9"]');
  const sp = {};
  for (const id of ['pi9', 'pi7', 'pi10', 'pi8', 'pi3']) {
    await T('the supplier-order shape check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('#padBtn'); await pg.click('#padBtn');
      await pg.waitForFunction(() => { const b = document.getElementById('padBox'); return !!(b && b.querySelector('dl')); });
      sp[id] = await pg.evaluate(() => { const b = document.getElementById('padBox'); return { text: b.innerText.replace(/\s+/g, ' '), html: b.innerHTML, rows: Object.fromEntries([...b.querySelectorAll('dt')].map(d => [d.textContent, d.nextElementSibling ? d.nextElementSibling.textContent : ''])) }; });
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  const bad = Object.keys(sp).filter(k => /\bundefined\b|\bnull\b|\bNaN\b|\[object|[{}]/.test(sp[k].text) || /undefined|<dd>\s*<\/dd>|<dt>\s*<\/dt>/.test(sp[k].html));
  ok(Object.keys(sp).length === 5 && !bad.length && ['pi9', 'pi7', 'pi10', 'pi8'].every(k => !!sp[k].rows['Supplier order']) && !!sp.pi3.rows['Vents'], 'perch 13e: the admin card has a line in plain words for every shape a supplier order is saved in (an ABC order, a siding order, a windows order, intake vents with or without a shingle order, a list of orders): no "undefined", "null", "NaN", "[object" or brace, and no empty line', { bad, rows: Object.fromEntries(Object.keys(sp).map(k => [k, sp[k].rows])) });
  const so = k => (sp[k] && sp[k].rows['Supplier order']) || '';
  ok(so('pi9') === 'Sample Supply · PO TEST-PO-9 · Orders TEST-ORD-1, TEST-ORD-2 · Material $1,234.50' && so('pi7') === 'Sample Supply · Sep 20, 2025 · Sample siding panels · TEST-PO-7 · Total $3,210.50 · Sample Yard' && so('pi10') === 'Sample Supply · Feb 20, 2026 · 90 bundles · Sample shingle' && !!sp.pi10 && sp.pi10.rows['Vents'] === 'Sample · 12 pieces · order TEST-ORD-3' && so('pi8') === 'Sample Supply · Oct 20, 2025; Sample Supply · PO TEST-PO-8' && !!sp.pi3 && sp.pi3.rows['Vents'] === 'Sample · 6 pieces · orders TEST-ORD-4, TEST-ORD-5 · Sample extra' && !('Supplier order' in sp.pi3.rows), 'perch 13e: nothing on a supplier order is left off the admin card: the supplier, item, PO, order numbers, material, total, yard, intake vents (on their own line, also when there is no shingle order) and every order of a list (a windows order had shown no supplier line at all)', { pi9: so('pi9'), pi7: so('pi7'), pi10: so('pi10'), vents: sp.pi10 && sp.pi10.rows['Vents'], pi8: so('pi8'), pi3: sp.pi3 && sp.pi3.rows });
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the supplier-order shape checks could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13f: the admin card stays off a job reached back through a client page; photo dates; Before and after on the
   real shape; "not confirmed" in the colour lists; Back never loops; the admin note; dates in order lists; the map
   never animates a redraw; near-white tiles; Directions with no town; long streets on the map card */
const BACKB = '#app main button[aria-label="Back"]';
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); } catch (e) {} }); await pg.addInitScript(FAKE);
  pg.on('pageerror', e => errs.push('p13f reach: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  const rb = {};
  await T('the admin-card Back check (Open client, Back)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact'); rb.list = await pg.evaluate(PJ);
    await pg.click('.pfact [data-pclient="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
    await pg.locator(BACKB).first().click(); await pg.waitForSelector('.pfact'); rb.a = await pg.evaluate(PJ);
    await pg.evaluate(STRAY); await pg.waitForTimeout(300); rb.aStray = await pg.evaluate(PRIVN);
  });
  await T('the admin-card Back check (Show a customer, Esc, Back)', async () => {
    await pg.locator(BACKB).first().click(); await pg.waitForSelector('#plist .prow[data-past="pi4"]');
    await pg.click('#plist .prow[data-past="pi4"]'); await pg.waitForSelector('.pfact [data-pclient="c3"]');
    await pg.click('.pfact [data-pclient="c3"]'); await pg.waitForSelector('#showBtn');
    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('pick'));
    await pg.locator(BACKB).first().click(); await pg.waitForSelector('.pfact'); rb.b = await pg.evaluate(PJ);
    await pg.evaluate(STRAY); await pg.waitForTimeout(300); rb.bStray = await pg.evaluate(PRIVN);
  });
  await pg.close();
  const pw = await ctx.newPage(); pw.setDefaultTimeout(5000); await pw.setViewportSize({ width: 1400, height: 900 }); await pw.addInitScript(FAKE); pw.on('pageerror', e => errs.push('p13f reach desk: ' + String(e)));
  await T('the admin-card Back check at a computer', async () => {
    await pw.goto(P13 + '?wide'); await pw.waitForSelector('#side .drow'); await pw.waitForTimeout(200);
    await pw.hover('#side .mrow[data-go="past"]'); await pw.waitForTimeout(200); await pw.click('#side .mrow[data-go="past"]'); await pw.waitForSelector('#plist .prow[data-past="pi1"]');
    await pw.click('#plist .prow[data-past="pi1"]'); await pw.waitForSelector('.pfact'); rb.dlist = await pw.evaluate(PJ);
    await pw.click('.pfact [data-pclient="d4"]'); await pw.waitForSelector('#pcolour .pcolr');
    await pw.locator(BACKB).first().click(); await pw.waitForSelector('.pfact'); rb.d = await pw.evaluate(PJ);
    await pw.evaluate(STRAY); await pw.waitForTimeout(300); rb.dStray = await pw.evaluate(PRIVN);
  });
  await pw.close();
  ok(!!(rb.list && rb.a && rb.b) && rb.list.btn === 1 && rb.a.h1 === '12 Sample Ave' && rb.a.btn === 0 && rb.aStray === 0 && rb.b.h1 === '3 Mock Ln' && rb.b.btn === 0 && rb.bStray === 0, 'perch 13f: as an admin, a past job reached back through Open client and the client\'s Back arrow (also after Show a customer) has no Admin details button, and a stray Admin details tap there asks the private table nothing', rb);
  ok(!!(rb.dlist && rb.d) && rb.dlist.btn === 1 && rb.d.h1 === '12 Sample Ave' && rb.d.btn === 0 && rb.dStray === 0, 'perch 13f: the same at a computer (1400 px): opened from Past jobs it has Admin details; back through Open client and the client\'s Back arrow it has none and asks nothing', { dlist: rb.dlist, d: rb.d, dStray: rb.dStray });
} catch (e) { ok(false, 'perch 13f: the admin-card Back checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__sv = true; }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13f pairs: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const CMPL = () => [...document.querySelectorAll('#cmp .cmpl')].map(x => x.textContent).join('|');
  const CAPS = () => [...document.querySelectorAll('#pjstrip figcaption')].map(x => x.textContent).join('|');
  const pj = {}, sc = {};
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
  for (const id of ['pi1', 'pi4', 'pi9']) {
    await T('the photo-date and pair check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('.pfact');
      pj[id] = { caps: await pg.evaluate(CAPS), cmp: await pg.locator('.pjob [data-cmp]').count() };
      if (pj[id].cmp) { await pg.click('.pjob [data-cmp]'); await pg.waitForSelector('#cmp #cmpR'); pj[id].lab = await pg.evaluate(CMPL); await pg.keyboard.press('Escape'); }
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  await T('the Show a customer Compare check', async () => {
    await pg.click('.tabbar [data-go="home"]'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn');
    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    sc.gray = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-cmp]')].map(b => b.dataset.cmp).join());
    if (sc.gray) { await pg.click('#pick [data-cmp="pi1"]'); await pg.waitForSelector('#cmp #cmpR'); sc.grayLab = await pg.evaluate(CMPL); await pg.keyboard.press('Escape'); }
    await pg.click('#pick [data-sccol="onyx-black"]'); await pg.waitForTimeout(150);
    sc.onyx = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-cmp]')].map(b => b.dataset.cmp).join());
    if (sc.onyx) { await pg.click('#pick [data-cmp="pi4"]'); await pg.waitForSelector('#cmp #cmpR'); sc.onyxLab = await pg.evaluate(CMPL); await pg.keyboard.press('Escape'); }
    await pg.keyboard.press('Escape');
  });
  ok(!!(pj.pi1 && pj.pi4) && pj.pi1.cmp === 1 && pj.pi1.lab === 'Before · May 2026|After · May 2026' && pj.pi4.cmp === 1 && pj.pi4.lab === 'During · Jun 2025|After · Jul 2025' && sc.gray === 'pi1' && sc.onyx === 'pi4', 'perch 13f: Before and after opens on the real shape of the past jobs (same_view marked on the Before or During photo only, never on the After): on the job page and in Show a customer, with a During photo when there is no Before', { pj, sc });
  const noDay = x => !/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}\b(?!\d)/.test(x || '');
  ok(!!(pj.pi1 && pj.pi9) && pj.pi1.caps === 'After · May 2026|Before · May 2026|During · May 2026' && pj.pi9.caps === 'After · 2024' && pj.pi9.cmp === 0 && sc.grayLab === 'Before · May 2026|After · May 2026' && sc.onyxLab === 'During · Jun 2025|After · Jul 2025' && [pj.pi1.caps, pj.pi4 && pj.pi4.caps, pj.pi9.caps, sc.grayLab, sc.onyxLab].every(noDay), 'perch 13f: photo captions and the Before and after labels say the month and year (windows: the year), never a day: on the job page and in Show a customer', { pj, sc });
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the photo-date and pair checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13f guess lists: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const nc = {};
  await T('the not-confirmed list check (Past jobs)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow');
    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol="driftwood"]');
    nc.sheet = await pg.evaluate(() => document.querySelector('#pick [data-pcol="driftwood"]').textContent.trim());
    await pg.click('#pick [data-pcol="driftwood"]'); await pg.waitForSelector('#pcolChip[aria-pressed="true"]');
    nc.chip = (await pg.locator('#pcolChip').innerText()).trim();
    /* a confirmed Driftwood roof joins it: the entry then says how many of them were judged by eye */
    await pg.evaluate(() => { window.Perch.state.past.push({ id: 'zq1', source_key: 'roof:zq1', trade: 'roof', street: '44 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.78, lng: -84.17, install_date: '2025-05-18', product: null, colour: 'driftwood', colour_hex: '#8A7B66', colour_source: 'supplier order', photos: [], project_id: null }); });
    await pg.click('[data-ptrade="roof"]'); await pg.waitForSelector('#plist .prow[data-past="zq1"]');
    nc.chip2 = (await pg.locator('#pcolChip').innerText()).trim();
    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol="driftwood"]');
    nc.sheet2 = await pg.evaluate(() => document.querySelector('#pick [data-pcol="driftwood"]').textContent.trim());
    await pg.click('#pick [data-pcol=""]'); await pg.click('[data-ptrade="all"]');
    await pg.evaluate(() => { const st = window.Perch.state; st.past = st.past.filter(r => r.id !== 'zq1'); });
  });
  await T('the not-confirmed list check (map)', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    nc.leg = await pg.evaluate(() => [...document.querySelectorAll('#mapleg span')].map(x => x.textContent.trim()).join('|'));
    await pg.click('#mapColChip'); await pg.waitForSelector('#pick [data-pcol="driftwood"]');
    nc.msheet = await pg.evaluate(() => document.querySelector('#pick [data-pcol="driftwood"]').textContent.trim());
    await pg.click('#pick [data-pcol="driftwood"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '1 of 1');
    nc.mchip = (await pg.locator('#mapColChip').innerText()).trim();
  });
  ok(nc.sheet === 'Driftwood (not confirmed)1' && nc.chip === 'Driftwood (not confirmed)' && nc.sheet2 === 'Driftwood (1 not confirmed)2' && nc.chip2 === 'Driftwood (1 not confirmed)' && /(^|\|)Driftwood \(not confirmed\)(\||$)/.test(nc.leg || '') && nc.msheet === 'Driftwood (not confirmed)1' && nc.mchip === 'Driftwood (not confirmed)', 'perch 13f: a colour judged by eye says "not confirmed" in the Colour sheets, the Colour chips and the map legend too; when some of its roofs are confirmed it says how many are not', nc);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the not-confirmed list checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__two = true; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13f two jobs: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const trail = [];
  await T('the two-jobs Back check', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi8"]');
    await pg.click('#plist .prow[data-past="pi8"]'); await pg.waitForSelector('.pfact [data-pclient="d4"]');
    await pg.click('.pfact [data-pclient="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
    await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');
    const at = () => pg.evaluate(() => { const v = window.Perch.state.view, h = document.querySelector('#app h1'); return v + ':' + (v === 'pastjob' || v === 'profile' ? (h ? h.textContent : '') : ''); });
    trail.push(await at());
    for (let i = 0; i < 5; i++) { await pg.locator(BACKB).first().click(); await pg.waitForTimeout(250); trail.push(await at()); if (/^past:/.test(trail[trail.length - 1])) break; }
  });
  ok(trail.join(' > ') === 'pastjob:12 Sample Ave > profile:Test Dogwood > past:', 'perch 13f: Past jobs, a job, Open client, then the client\'s other finished job: Back goes to the client and then to Past jobs, never round and round between the two (a client with two finished jobs)', trail);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the two-jobs Back check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13f note: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
  const an = {};
  for (const id of ['pi1', 'pi4']) {
    await T('the admin note and order-date check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('#padBtn'); await pg.click('#padBtn');
      await pg.waitForFunction(() => { const b = document.getElementById('padBox'); return !!(b && b.querySelector('dl')); });
      an[id] = await pg.evaluate(() => { const b = document.getElementById('padBox'); return { text: b.innerText, rows: Object.fromEntries([...b.querySelectorAll('dt')].map(d => [d.textContent, d.nextElementSibling ? d.nextElementSibling.textContent : ''])) }; });
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  an.cols = await pg.evaluate(() => window.__calls.selects.filter(x => x.table === 'past_installs_private').map(x => x.cols).join('|'));
  const r1 = (an.pi1 && an.pi1.rows) || {}, r4 = (an.pi4 && an.pi4.rows) || {};
  ok(r1['Original date'] === 'Jun 21, 2026 from install-day photos' && r1['Installs app key'] === 'TEST-KEY-1' && r1['Note'] === 'Sample note one' && /(^|,)note(,|$)/.test(an.cols.split('|')[0] || ''), 'perch 13f: the admin card reads the admin row\'s note: the original date and where it came from (plan fix 3), the old Installs-app key, and the rest of the note', { r1, cols: an.cols });
  ok(r4['Supplier order'] === 'Sample Supply · Orders Mar 14, 2025; Apr 15, 2025' && r4['Vents'] === 'Sample · 4 pieces · orders TEST-ORD-6 Sample 4 pieces (Aug 11, 2025); TEST-ORD-7 Sample 2 pieces (Sep 18, 2025)' && r4['Invoice'] === 'Sample Jul 12, 2025 · Jul 12, 2025' && !/\d{4}-\d{2}-\d{2}/.test((an.pi4 && an.pi4.text) || 'x'), 'perch 13f: dates inside order lists and an invoice reference read as dates, and an intake-vent order saved as [date, order, what] stays one item with its date', r4);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the admin note checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13f map views: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  let mo = null;
  await T('the map animation check', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1 && /not on the map/.test(document.getElementById('mapnote').textContent));
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    await pg.click('#mapColChip'); await pg.waitForSelector('#pick [data-pcol="onyx-black"]'); await pg.click('#pick [data-pcol="onyx-black"]');
    await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '1 of 1');
    mo = await pg.evaluate(() => ({ f: window.__L.fopts.map(o => o ? o.animate : 'none'), v: window.__L.vopts.map(o => o ? o.animate : 'none'), fits: window.__L.fits.length, views: window.__L.views.length }));
  });
  ok(!!mo && mo.fits >= 2 && mo.views >= 4 && mo.f.every(a => a === false) && mo.v.every(a => a === false), 'perch 13f: the map never animates a redraw (every setView and fitBounds asks for no animation), so a chip or colour tapped while a zoom is still running cannot throw inside the map library', mo);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the map animation check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__notown = true; }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13f tiles: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const lt = {};
  const INK = (el) => { const c = (getComputedStyle(el).color.match(/\d+(\.\d+)?/g) || []).map(Number); return c.slice(0, 3).reduce((a, b) => a + b, 0); };
  await T('the near-white tile check', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi6"]');
    await pg.evaluate(() => { const r = window.Perch.state.past.find(x => x.id === 'pi6'); r.colour = 'Sample White'; r.colour_hex = '#F7F7F4'; r.colour_source = 'owner'; });
    await pg.click('[data-ptrade="roof"]'); await pg.waitForSelector('#plist .prow[data-past="pi6"]');
    lt.tile = await pg.evaluate((ink) => { const t = document.querySelector('#plist .prow[data-past="pi6"] .pth'), f = new Function('el', 'return (' + ink + ')(el)'); return { ring: getComputedStyle(t).boxShadow, ink: f(t.querySelector('svg')) }; }, INK.toString());
    await pg.click('#plist .prow[data-past="pi6"]'); await pg.waitForSelector('.pnone');
    lt.none = await pg.evaluate((ink) => { const t = document.querySelector('.pnone'), f = new Function('el', 'return (' + ink + ')(el)'); return { ring: getComputedStyle(t).boxShadow, ink: f(t.querySelector('svg')), span: getComputedStyle(t.querySelector('span')).color }; }, INK.toString());
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow'); await pg.click('[data-ptrade="all"]');
  });
  await T('the no-town Directions check', async () => {
    await pg.waitForSelector('#plist .prow[data-past="pi5"]'); await pg.click('#plist .prow[data-past="pi5"]'); await pg.waitForSelector('.pfact');
    lt.dir5 = await pg.evaluate(() => document.querySelectorAll('.pfact a[href*="google.com/maps"]').length);
    /* the same job once its town is known: Directions to the address */
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow[data-past="pi5"]');
    await pg.evaluate(() => { window.Perch.state.past.find(x => x.id === 'pi5').city = 'Dayton'; });
    await pg.click('#plist .prow[data-past="pi5"]'); await pg.waitForSelector('.pfact');
    lt.dir5b = await pg.evaluate(() => ((document.querySelector('.pfact a[href*="google.com/maps"]') || {}).href) || '');
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow[data-past="pi2"]'); await pg.click('#plist .prow[data-past="pi2"]'); await pg.waitForSelector('.pfact');
    lt.dir2 = await pg.evaluate(() => ((document.querySelector('.pfact a[href*="google.com/maps"]') || {}).href) || '');
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
  });
  await T('the long-street map card check', async () => {
    await pg.evaluate(() => { const r = window.Perch.state.past.find(x => x.id === 'pi1'); r.street = '12345 Sample Meadow Ridge Boulevard North'; r.city = 'Sample Heights Township'; });
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => / of 7$/.test((document.getElementById('mapcount') || {}).textContent));
    await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.waitForSelector('.mapcard .mcol');
    lt.card = await pg.evaluate(() => { const c = document.querySelector('.mapcard'), els = [c.querySelector('.mi b'), ...c.querySelectorAll('.mi span')]; return { b: c.querySelector('.mi b').textContent, line: c.querySelector('.mi span').textContent, cut: els.filter(x => x.scrollWidth > x.clientWidth + 1).length, w: innerWidth }; });
  });
  ok(!!(lt.tile && lt.none) && lt.tile.ink < 400 && lt.tile.ring !== 'none' && lt.none.ink < 400 && lt.none.ring !== 'none' && /255, 255, 255/.test(lt.none.span), 'perch 13f: a near-white colour tile (no photo) has a hairline and a dark tick, in the list and on the job page, so it is never a blank gap on the white card', { tile: lt.tile, none: lt.none });
  ok(lt.dir5 === 0 && /destination=9%20Sample%20Ave%2C%20Dayton%2C%20OH/.test(lt.dir5b || '') && /destination=39\.7,-84\.17/.test(lt.dir2 || ''), 'perch 13f: a past job with no map point, no town and no zip has no Directions (the street and the state alone could pick the wrong town); with its town it has Directions to the address, and one with a point keeps them', { dir5: lt.dir5, dir5b: lt.dir5b, dir2: lt.dir2 });
  ok(!!lt.card && lt.card.w === 390 && lt.card.b === '12345 Sample Meadow Ridge Boulevard North' && /^Sample Heights Township · Jun 2026$/.test(lt.card.line) && lt.card.cut === 0, 'perch 13f: on a phone the map card wraps a long street and town instead of cutting them short', lt.card);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the tile, Directions and map card checks could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13g: the real-data check of perch 13f. Show a customer: a tap outside it, Back, the customer Before and after,
   the street, the header, the pressed chip, the thumbnails, a wide touch screen; at a computer a past job's first
   photo; the Past jobs search; the menu */
const SCOPEN = () => { const a = document.getElementById('app'); return { pick: !!document.querySelector('#pick.scs'), on: document.body.classList.contains('scs-on'), app: a ? getComputedStyle(a).visibility : '' }; };
const HIT = (pt) => { const e = document.elementFromPoint(pt[0], pt[1]); return e ? (e.id || String(e.className) || e.tagName) : ''; };
/* 14 more sample roofs in Estate Gray with a finished photo cleared for customers, 7 miles or more from the sample
   prospect a1, so the sheet's list is long (12 rows) and its own sample roofs stay in it */
const MANY = () => { const st = window.Perch.state; for (let i = 1; i <= 14; i++) st.past.push({ id: 'zy' + i, source_key: 'roof:zy' + i, trade: 'roof', street: (200 + i) + ' Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.80 + i / 1000, lng: -84.17, install_date: '2024-01-02', product: null, colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'owner', photos: [{ label: 'After', path: 'past-installs/zy' + i + '/after.jpg', taken_on: '2024-01-03', same_view: false, cust: true }], project_id: null }); };
/* where the sheet's X and title are (the list already scrolled): inside the sheet, on screen, and not covered; and
   no row shows in the strip above them (band: what is 4px under the sheet's top edge, at its middle) */
const XEND = () => { const p = document.getElementById('pick'), x = document.getElementById('scX'); if (!p || !x) return { none: true }; const r = x.getBoundingClientRect(), pr = p.getBoundingClientRect(), h = p.querySelector('h3'), hr = h ? h.getBoundingClientRect() : null, at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { scrolled: Math.round(p.scrollTop), room: p.scrollHeight - p.clientHeight, top: Math.round(r.top - pr.top), inPick: r.top >= pr.top - 1 && r.bottom <= pr.bottom + 1, inView: r.top >= 0 && r.bottom <= innerHeight, onTop: !!at && (at === x || x.contains(at)), title: !!hr && hr.top >= pr.top - 1 && hr.bottom <= pr.bottom + 1 && !!document.elementFromPoint(hr.left + 4, hr.top + hr.height / 2) && h.contains(document.elementFromPoint(hr.left + 4, hr.top + hr.height / 2)), band: (() => { const e = document.elementFromPoint(pr.left + pr.width / 2, pr.top + 4); return !e ? 'none' : e.closest('.scrow') ? 'a row' : e.closest('.schead') ? 'header' : (e.id || String(e.className) || e.tagName); })() }; };
/* a light ring outside a colour dot (not the inset hairline): white or nearly, mostly opaque, at least 1px */
const RINGOF = (sel) => { const e = document.querySelector(sel); if (!e) return null; const bs = getComputedStyle(e).boxShadow || '', parts = bs.split(/,(?![^(]*\))/).map(x => x.trim());
  const ring = parts.some(p => { if (/inset/.test(p)) return false; const m = /rgba?\(([^)]*)\)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(p); if (!m) return false; const c = m[1].split(',').map(Number), a = c.length > 3 ? c[3] : 1; return c[0] >= 200 && c[1] >= 200 && c[2] >= 200 && a >= 0.6 && +m[5] >= 1; });
  const ch = e.closest('.chip'); return { bs, ring, bg: ch ? getComputedStyle(ch).backgroundColor : '' }; };
const CAPOF = () => { const c = document.querySelector('#cmp .cmpcap'); return c ? { t: c.textContent, span: c.querySelectorAll('span').length } : null; };
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g phone: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const tp = { taps: [] }, cc = {}, rg = {};
  await T('the tap-outside check (phone)', async () => {
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    const top = await pg.evaluate(() => Math.round(document.getElementById('pick').getBoundingClientRect().top)); tp.top = top;   /* four points on the cover above the sheet */
    for (const pt of [[195, 12], [20, Math.round(top / 2)], [370, Math.round(top / 2)], [195, top - 8]]) {
      const hit = await pg.evaluate(HIT, pt); await pg.mouse.click(pt[0], pt[1]); await pg.waitForTimeout(150);
      const o = await pg.evaluate(SCOPEN); tp.taps.push(Object.assign({ at: pt.join(','), hit }, o));
      if (!o.pick) { await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); }   /* a build that closed it: open it again for the next point */
    }
    await pg.click('#scX'); await pg.waitForTimeout(150); tp.x = await pg.evaluate(SCOPEN);
    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); tp.esc = await pg.evaluate(SCOPEN);
  });
  ok(tp.top > 40 && tp.taps.length === 4 && tp.taps.every(t => t.hit === 'scrim' && t.pick && t.on && t.app === 'hidden') && !!tp.x && !tp.x.pick && tp.x.app === 'visible' && !!tp.esc && !tp.esc.pick && tp.esc.app === 'visible', 'perch 13g: on a phone a tap anywhere outside Show a customer (on the cover, at four points) leaves it open and the staff page hidden; its X closes it, and so does Esc', tp);
  await T('the customer Before and after check', async () => {
    await pg.click('#showBtn'); await pg.waitForSelector('#pick [data-cmp="pi1"]'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2);
    rg.thumb = await pg.evaluate(() => { const i = document.querySelector('#pick .scth img'); return i ? { pos: getComputedStyle(i).objectPosition, fit: getComputedStyle(i).objectFit } : null; });
    await pg.click('#pick [data-cmp="pi1"]'); await pg.waitForSelector('#cmp .cmpcap'); cc.cust = await pg.evaluate(CAPOF);
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('cmp'));
    await pg.click('#pick [data-sccol="onyx-black"]'); await pg.waitForSelector('#pick [data-sccol="onyx-black"][aria-pressed="true"]');
    rg.sc = await pg.evaluate(RINGOF, '#pick [data-sccol="onyx-black"] .cdot'); rg.off = await pg.evaluate(RINGOF, '#pick [data-sccol="estate-gray"] .cdot');
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('pick'));
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pjob [data-cmp="pi1"]'); await pg.click('.pjob [data-cmp="pi1"]'); await pg.waitForSelector('#cmp .cmpcap'); cc.staff = await pg.evaluate(CAPOF);
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('cmp'));
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol="onyx-black"]'); await pg.click('#pick [data-pcol="onyx-black"]'); await pg.waitForSelector('#pcolChip[aria-pressed="true"]');
    rg.past = await pg.evaluate(RINGOF, '#pcolChip .cdot');
  });
  ok(!!cc.cust && !!cc.staff && cc.cust.t === 'Estate Gray' && cc.cust.span === 0 && cc.staff.t === 'Estate GrayFrom the supplier order' && cc.staff.span === 1, 'perch 13g: the customer Before and after (from Show a customer) names the colour but not where Cardinal got it ("From the supplier order" is a staff line); the staff one on the past job keeps it', cc);
  ok(!!rg.sc && !!rg.past && !!rg.off && rg.sc.ring && rg.past.ring && !rg.off.ring && rg.sc.bg === 'rgb(44, 55, 66)' && rg.past.bg === 'rgb(44, 55, 66)', 'perch 13g: a pressed colour chip (slate) gives its colour dot a light ring, so Onyx Black still shows: in Show a customer and on Past jobs; an unpressed chip keeps the plain dot', rg);
  ok(!!rg.thumb && /^50% 0(px|%)$/.test(rg.thumb.pos) && rg.thumb.fit === 'cover', 'perch 13g: Show a customer\'s thumbnails are anchored to the top, so a portrait photo shows the roof, not its middle', rg.thumb);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the phone Show a customer checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g back: ' + String(e)));
  const bk = {};
  await T('the Back check (phone)', async () => {
    /* a page before Perch in the history (as when Perch is opened from the Cardinal app), so Back has somewhere to go */
    await pg.goto(P13 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P13); await pg.waitForSelector('#home .pcard');
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    const u0 = await pg.evaluate(() => location.href);
    await pg.evaluate(() => history.back()); await pg.waitForTimeout(800); await pg.waitForSelector('#app', { state: 'attached' });
    bk.back = await pg.evaluate(() => { const a = document.getElementById('app'); return { url: location.href, pick: !!document.querySelector('#pick.scs'), app: a ? getComputedStyle(a).visibility : '' }; });
    bk.back.same = bk.back.url === u0; delete bk.back.url;
    if (bk.back.pick) { await pg.click('#scX'); await pg.waitForTimeout(500); bk.after = await pg.evaluate(() => ({ pick: !!document.getElementById('pick'), guard: !!(history.state && history.state.perchShow), app: getComputedStyle(document.getElementById('app')).visibility })); }
  });
  ok(!!bk.back && bk.back.same && bk.back.pick && bk.back.app === 'hidden' && !!bk.after && !bk.after.pick && !bk.after.guard && bk.after.app === 'visible', 'perch 13g: the browser\'s Back (the Android back gesture) while Show a customer is open keeps it open over the hidden staff page instead of leaving for the page before Perch; its X then closes it and takes its history entry off', bk);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the Back check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g street: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const sw = {};
  await T('the long-street and header check (phone)', async () => {
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('pick'));
    await pg.evaluate(() => { window.Perch.state.past.find(r => r.id === 'pi1').street = '12345 Sample Meadow Ridge Boulevard North'; }); await pg.evaluate(MANY);
    await pg.click('#showBtn'); await pg.waitForSelector('#pick [data-cmp="pi1"]');
    sw.row = await pg.evaluate(() => { const c = document.querySelector('#pick [data-cmp="pi1"]'), b = c.closest('.scrow').querySelector('.scmid b'), cs = getComputedStyle(b), lh = parseFloat(cs.lineHeight) || 19, r = b.getBoundingClientRect();
      return { t: b.textContent, ws: cs.whiteSpace, tov: cs.textOverflow, cutX: b.scrollWidth > b.clientWidth + 1, cutY: b.scrollHeight > b.clientHeight + 1, lines: Math.round(r.height / lh), w: Math.round(r.width), vw: innerWidth }; });
    sw.n = await pg.evaluate(() => document.querySelectorAll('#pick .scrow').length);
    await pg.evaluate(() => { document.getElementById('pick').scrollTop = 1e6; }); await pg.waitForTimeout(200);
    sw.end = await pg.evaluate(XEND);
    await pg.click('#scX'); await pg.waitForTimeout(200); sw.closed = await pg.evaluate(SCOPEN);
  });
  ok(!!sw.row && sw.row.vw === 390 && sw.row.t === '12345 Sample Meadow Ridge Boulevard North' && sw.row.ws !== 'nowrap' && !sw.row.cutX && !sw.row.cutY && sw.row.lines >= 2, 'perch 13g: on a phone a long street in a Show a customer row with Compare wraps onto a second line and is not cut short (no ellipsis)', sw.row);
  ok(!!sw.end && sw.n === 12 && sw.end.room > 100 && sw.end.scrolled > 100 && sw.end.inPick && sw.end.inView && sw.end.onTop && sw.end.title && sw.end.band === 'header' && !!sw.closed && !sw.closed.pick, 'perch 13g: on a phone Show a customer\'s title and X stay in view (not covered, no row showing above them) with the list scrolled to its end, and that X closes it', { n: sw.n, end: sw.end, closed: sw.closed });
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the long-street and header checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g desk: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#side .drow');
  const dk = { taps: [] };
  await T('the tap-outside check (computer)', async () => {
    await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat #showBtn'); await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow');
    for (const pt of [[700, 30], [150, 450], [1300, 450], [700, 885]]) {
      const hit = await pg.evaluate(HIT, pt); await pg.mouse.click(pt[0], pt[1]); await pg.waitForTimeout(150);
      const o = await pg.evaluate(SCOPEN); dk.taps.push(Object.assign({ at: pt.join(','), hit }, o));
      if (!o.pick) { await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow'); }
    }
    dk.chat = await pg.evaluate(() => { const c = document.getElementById('chat'); return c ? getComputedStyle(c).visibility : 'none'; });
    await pg.click('#scX'); await pg.waitForTimeout(150); dk.x = await pg.evaluate(SCOPEN);
    await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); dk.esc = await pg.evaluate(SCOPEN);
  });
  ok(dk.taps.length === 4 && dk.taps.every(t => t.hit === 'scrim' && t.pick && t.on && t.app === 'hidden') && dk.chat === 'hidden' && !!dk.x && !dk.x.pick && dk.x.app === 'visible' && !!dk.esc && !dk.esc.pick && dk.esc.app === 'visible', 'perch 13g: at a computer a click anywhere outside Show a customer (four points round the box) leaves it open and the page and the Team-only chat hidden; its X closes it, and so does Esc', dk);
  await T('the header check (computer)', async () => {
    await pg.evaluate(MANY); await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow');
    await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow').length === 12);
    await pg.evaluate(() => { document.getElementById('pick').scrollTop = 1e6; }); await pg.waitForTimeout(200);
    dk.end = await pg.evaluate(XEND); dk.w = await pg.evaluate(() => Math.round(document.getElementById('pick').getBoundingClientRect().width));
    await pg.click('#scX'); await pg.waitForTimeout(200); dk.closed = await pg.evaluate(SCOPEN);
  });
  ok(!!dk.end && dk.end.room > 100 && dk.end.scrolled > 100 && dk.end.inPick && dk.end.inView && dk.end.onTop && dk.end.title && dk.end.band === 'header' && dk.w <= 480 && !!dk.closed && !dk.closed.pick, 'perch 13g: at a computer Show a customer (still the 480 px box) keeps its title and X in view (no row showing above them) with the list scrolled to its end, and that X closes it', { end: dk.end, w: dk.w, closed: dk.closed });
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the computer Show a customer checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const c3 = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true });
  await c3.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await c3.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g ipad: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const ip = {};
  await T('the wide touch screen check', async () => {
    ip.desk = await pg.evaluate(() => document.querySelectorAll('#side, .dtop').length);
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    ip.sheet = await pg.evaluate(() => { const p = document.getElementById('pick').getBoundingClientRect(), row = document.querySelector('#pick .scrow'), b = row.querySelector('.scmid b').getBoundingClientRect(), d = row.querySelector('.scdir').getBoundingClientRect();
      return { vw: innerWidth, w: Math.round(p.width), mid: Math.round(p.left + p.width / 2 - innerWidth / 2), bottom: Math.round(innerHeight - p.bottom), gap: Math.round(d.right - b.left) }; });
    await pg.keyboard.press('Escape');
  });
  ok(!!ip.sheet && ip.desk === 0 && ip.sheet.vw === 1194 && ip.sheet.w >= 560 && ip.sheet.w <= 660 && Math.abs(ip.sheet.mid) <= 2 && Math.abs(ip.sheet.bottom) <= 1 && ip.sheet.gap <= 620, 'perch 13g: on an iPad (touch, 1194 wide, the phone layout) the bottom sheet is about 640 px wide and centred, so a roof\'s Directions sits beside its street, not ~1000 px from it', ip);
  await c3.close(); } catch (e) { ok(false, 'perch 13g: the wide touch screen check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(() => { window.__thumbs = true; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g hero: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#side .drow');
  const hz = {};
  const STRIP = () => [...document.querySelectorAll('#pjstrip figure')].map(f => { const i = f.querySelector('img'); return i ? ((i.getAttribute('src') || '').split('#')[1] || '') + '>' + ((i.getAttribute('data-full') || '').split('#')[1] || '') : '(none)'; });
  await T('the first-photo check (computer)', async () => {
    await pg.hover('#side .mrow[data-go="past"]'); await pg.waitForTimeout(200); await pg.click('#side .mrow[data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
    hz.desk = await pg.evaluate(STRIP);
    hz.span = await pg.evaluate(() => { const st = document.getElementById('pjstrip'), f = st.querySelector('figure'); return Math.abs(f.getBoundingClientRect().width - st.getBoundingClientRect().width) < 2; });
  });
  await pg.close();
  const pp = await ctx.newPage(); pp.setDefaultTimeout(5000); await pp.addInitScript(() => { window.__thumbs = true; }); await pp.addInitScript(FAKE); pp.on('pageerror', e => errs.push('p13g hero phone: ' + String(e)));
  await T('the first-photo check (phone)', async () => {
    await pp.goto(P13); await pp.waitForSelector('#home .pcard');
    await pp.click('#menuBtn'); await pp.click('#drawer [data-go="past"]'); await pp.waitForSelector('#plist .prow[data-past="pi1"]');
    await pp.click('#plist .prow[data-past="pi1"]'); await pp.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
    hz.phone = await pp.evaluate(STRIP); hz.grid = await pp.evaluate(() => !!document.querySelector('.pjgrid'));
  });
  await pp.close();
  ok(!!hz.desk && !!hz.phone && hz.desk.join('|') === 'past-installs/pi1/after.jpg>past-installs/pi1/after-t.jpg|past-installs/pi1/before-t.jpg>past-installs/pi1/before.jpg|past-installs/pi1/during-t.jpg>past-installs/pi1/during.jpg' && hz.span && !hz.grid && hz.phone.join('|') === 'past-installs/pi1/after-t.jpg>past-installs/pi1/after.jpg|past-installs/pi1/before-t.jpg>past-installs/pi1/before.jpg|past-installs/pi1/during-t.jpg>past-installs/pi1/during.jpg', 'perch 13g: at a computer a past job\'s first photo, across the photo column, is the full photo with its tile behind it (the rest stay tiles, each with the full photo behind it); on a phone every photo, the first too, is the tile', hz);
  } catch (e) { ok(false, 'perch 13g: the first-photo check could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13g, after the review: the full first photo had no fallback, so a full photo that failed left an empty box */
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(() => { window.__thumbs = true; window.__badFull = 'past-installs/pi1/after.jpg'; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g hero fallback: ' + String(e)));
  const hb = {};
  await T('the first-photo fallback check (computer)', async () => {
    await pg.goto(P13); await pg.waitForSelector('#side .drow');
    await pg.hover('#side .mrow[data-go="past"]'); await pg.waitForTimeout(200); await pg.click('#side .mrow[data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
    await pg.waitForFunction(() => { const i = document.querySelector('#pjstrip figure img'); return !!i && i.complete && (i.naturalWidth > 0 || /after\.jpg$/.test(i.getAttribute('src') || '')); });
    await pg.waitForTimeout(400);
    hb.imgs = await pg.evaluate(() => [...document.querySelectorAll('#pjstrip figure img')].map(i => ({ src: (i.getAttribute('src') || '').split('#')[1] || '', w: i.naturalWidth, done: i.complete })));
  });
  ok(!!hb.imgs && hb.imgs.length === 3 && hb.imgs[0].src === 'past-installs/pi1/after-t.jpg' && hb.imgs.every(x => x.done && x.w > 0), 'perch 13g: at a computer, when a past job\'s first photo (the full photo) fails to load, it falls back to its tile and still shows a picture, not an empty box', hb);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the first-photo fallback check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g search: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const sq = {};
  await T('the search-burst check', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForFunction(() => document.querySelectorAll('#plist .prow img').length === 7); await pg.waitForTimeout(300);
    await pg.evaluate(() => { window.__pl = 0; new MutationObserver(ms => { window.__pl += ms.filter(m => m.target.id === 'plist').length; }).observe(document.getElementById('plist'), { childList: true }); });
    await pg.focus('#pq'); await pg.keyboard.type('sample', { delay: 20 });
    sq.during = await pg.evaluate(() => ({ paints: window.__pl, count: document.getElementById('pcount').textContent }));
    await pg.waitForTimeout(600);
    sq.after = await pg.evaluate(() => { const q = document.getElementById('pq'); return { paints: window.__pl, rows: document.querySelectorAll('#plist .prow').length, count: document.getElementById('pcount').textContent, focus: document.activeElement === q, caret: q.selectionStart, len: q.value.length }; });
  });
  ok(!!sq.during && !!sq.after && sq.during.paints === 0 && sq.after.rows > 0 && sq.after.rows < 10 && sq.during.count === sq.after.rows + ' of 10' && sq.after.count === sq.during.count && sq.after.paints === 1 && sq.after.focus && sq.after.caret === 6 && sq.after.len === 6, 'perch 13g: typing six letters fast in the Past jobs search redraws the list once, after the typing stops (the count changes at once), and the box keeps its focus and caret', sq);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the search-burst check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g menu: ' + String(e)));
  const MENUG = (sel) => { const d = document.querySelector(sel); if (!d) return null; const out = {}; let cur = '';
    d.querySelectorAll('.lab, .mrow').forEach(e => { if (e.closest('.bot')) return; if (e.classList.contains('lab')) { cur = e.textContent.trim(); out[cur] = out[cur] || []; return; } (out[cur] = out[cur] || []).push([...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()); });
    return out; };
  const mg = {};
  await T('the menu check', async () => {
    await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await pg.waitForSelector('#drawer'); mg.phone = await pg.evaluate(MENUG, '#drawer');
    await pg.setViewportSize({ width: 1400, height: 900 }); await pg.goto(P13); await pg.waitForSelector('#side .mrow'); mg.desk = await pg.evaluate(MENUG, '#side');
  });
  const good = m => !!m && !!m.Work && !!m['Show off'] && m.Work.slice(-2).join('|') === 'To OK|Past jobs' && m['Show off'].join('|') === 'Showcase' && Object.values(m).flat().filter(x => x === 'Past jobs').length === 1;
  ok(good(mg.phone) && good(mg.desk), 'perch 13g: the menu files Past jobs (a staff screen with every photo) under Work right after To OK, and Show off holds only Showcase: on a phone and at a computer', mg);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the menu check could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13g, after the review: a reload while Show a customer is open (the browser's pull-to-refresh, or a phone
   reloading the tab when the customer comes back from Maps) had opened on the staff Home. WATCH reads the page's
   visible text on every frame from the first and keeps the first client name or Home greeting it sees; it also slows
   a1's photos to 1.5 s, so the page is only covered for a while before the sheet is back */
const WATCH = () => { try { if (!sessionStorage.getItem('p13gwatch')) return; if (sessionStorage.getItem('p13gslow')) { window.__slow = 'a1'; window.__slowMs = 1500; } } catch (e) { return; }   /* (a page Back left Perch for has no storage) */
  const NM = /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)|Welcome,/; window.__seen = { frames: 0, names: '' }; window.addEventListener('popstate', e => { window.__popped = JSON.stringify(e.state); });
  const tick = () => { const b = document.body; if (b) { window.__seen.frames++; const m = NM.exec(b.innerText || ''); if (m && !window.__seen.names) window.__seen.names = m[0] + ' (frame ' + window.__seen.frames + ')'; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick); };
/* read the page's state after a Back, which on a build without the guard leaves Perch (for the blank page a test tab
   starts on): never throws, so such a build reports red instead of crashing */
const AFTERBACK = async (pg) => { for (let i = 0; i < 4; i++) { try { await pg.waitForTimeout(i ? 300 : 800); return await pg.evaluate(RLST); } catch (e) {} } return { pick: false, url: '(unreadable)' }; };
const RLST = () => { const vis = (id) => { const e = document.getElementById(id); return e ? getComputedStyle(e).visibility : 'none'; }, p = document.getElementById('pick');
  return { pick: !!document.querySelector('#pick.scs'), scrim: !!document.getElementById('scrim'), on: document.body.classList.contains('scs-on'), app: vis('app'), side: vis('side'), chat: vis('chat'), rows: document.querySelectorAll('#pick .scrow').length,
    text: p ? p.textContent.replace(/\s+/g, ' ').slice(0, 200) : '', st: JSON.stringify(history.state), view: window.Perch ? window.Perch.state.view : '', pid: window.Perch ? window.Perch.state.pid : '', seen: window.__seen ? Object.assign({}, window.__seen) : null, url: location.href }; };
const OVSB = () => { const p = document.getElementById('pick'); return { html: getComputedStyle(document.documentElement).overscrollBehaviorY, body: getComputedStyle(document.body).overscrollBehaviorY, pick: p ? getComputedStyle(p).overscrollBehaviorY : '(closed)' }; };
const CLEAN = s => !!s && !!s.seen && s.seen.frames > 0 && !s.seen.names;
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload: ' + String(e)));
  const rl = {};
  await T('the reload check (phone)', async () => {
    await pg.goto(P13); await pg.waitForSelector('#home .pcard');
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    rl.ov = await pg.evaluate(OVSB); rl.u0 = await pg.evaluate(() => location.href);
    await pg.evaluate(() => { sessionStorage.setItem('p13gwatch', '1'); sessionStorage.setItem('p13gslow', '1'); });
    await pg.reload({ waitUntil: 'domcontentloaded' });
    /* while a1's photos load the page is only covered: a tap on the cover and Back must leave it covered */
    rl.early = await pg.waitForFunction(() => !!document.getElementById('scrim') && !document.getElementById('pick') && document.body.classList.contains('scs-on'), null, { timeout: 3000 }).then(() => true, () => false);
    if (rl.early) {
      await pg.mouse.click(195, 420); await pg.waitForTimeout(100); rl.tapEarly = await pg.evaluate(RLST);
      rl.backAt = await pg.evaluate(() => { const c = !document.getElementById('pick') && !!document.getElementById('scrim'); history.back(); return c; }); await pg.waitForTimeout(300); rl.backEarly = await pg.evaluate(RLST).catch(() => ({ url: '(unreadable)' }));
    }
    await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || document.querySelector('#home .pcard'));
    await pg.waitForTimeout(400); rl.after = await pg.evaluate(RLST);
    await pg.evaluate(() => sessionStorage.removeItem('p13gslow'));
    await pg.evaluate(() => history.back()); rl.back = await AFTERBACK(pg);
    if (rl.back.pick) {
      /* Chrome's Back button skips an entry a page added without a tap (as after a reload), so Back can land on the
         entry under the sheet's own: it must keep the sheet, and it carries the client too (a browser that loads that
         entry again then comes back to the sheet, as after a reload) */
      await pg.evaluate(() => { window.__popped = ''; history.go(-2); }); await pg.waitForTimeout(800);
      await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || document.querySelector('#home .pcard')).catch(() => null);
      await pg.waitForTimeout(300); rl.skip = await pg.evaluate(RLST); rl.skip.popped = await pg.evaluate(() => window.__popped || '');
      if (rl.skip.pick) { await pg.click('#scX'); await pg.waitForTimeout(500); rl.x = await pg.evaluate(RLST); rl.x.alder = await pg.evaluate(() => /Test Alder/.test(document.body.innerText)); rl.ov2 = await pg.evaluate(OVSB); }
    }
  });
  ok(!!rl.after && rl.after.pick && rl.after.on && rl.after.app === 'hidden' && rl.after.rows > 0 && /Finished roofs near 1 Alder Way/.test(rl.after.text) && rl.after.url === rl.u0 && /"perchShow":1,"pid":"a1"/.test(rl.after.st) && rl.after.view === 'profile' && rl.after.pid === 'a1' && CLEAN(rl.after)
    && rl.early && !!rl.tapEarly && rl.tapEarly.scrim && rl.tapEarly.on && rl.tapEarly.app === 'hidden' && rl.backAt && !!rl.backEarly && rl.backEarly.url === rl.u0 && rl.backEarly.on && rl.backEarly.app === 'hidden',
    'perch 13g: a reload while Show a customer is open on a phone (pull-to-refresh, or the phone reloading the tab) comes back to it over the client\'s page; the page is covered from the first frame (no client name or Home greeting in any frame), and while it loads a tap on the cover and Back leave it covered', rl);
  ok(!!rl.back && rl.back.pick && rl.back.url === rl.u0 && rl.back.app === 'hidden' && CLEAN(rl.back) && !!rl.skip && /^\{"perchShow":1,"pid":"a1"\}$/.test(rl.skip.popped) && rl.skip.pick && rl.skip.url === rl.u0 && rl.skip.app === 'hidden' && rl.skip.pid === 'a1' && rl.skip.rows > 0 && CLEAN(rl.skip)
    && !!rl.x && !rl.x.pick && !rl.x.on && rl.x.app === 'visible' && rl.x.view === 'profile' && rl.x.pid === 'a1' && rl.x.alder && !/perchShow/.test(rl.x.st),
    'perch 13g: after that reload Back still stays on Show a customer (no client name in any frame), also when the browser skips the entry the page added and lands on the one under it, which carries the client too; its X then closes it onto the client\'s page and takes its history entry off', rl);
  ok(!!rl.ov && !!rl.ov2 && rl.ov.html === 'none' && rl.ov.body === 'none' && rl.ov.pick === 'contain' && rl.ov2.html === 'auto' && rl.ov2.body === 'auto', 'perch 13g: while Show a customer is open the browser\'s pull-to-refresh is off (overscroll-behavior-y none on the page) and the sheet keeps its scrolling to itself; once it closes the page is as before', { ov: rl.ov, ov2: rl.ov2 });
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the phone reload checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload gone: ' + String(e)));
  const gn = {};
  await T('the reload check, client no longer in the list (phone)', async () => {
    await pg.goto(P13); await pg.waitForSelector('#home .pcard');
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); gn.u0 = await pg.evaluate(() => location.href);
    /* the sheet's entry names a client this person no longer sees */
    await pg.evaluate(() => { history.replaceState({ perchShow: 1, pid: 'zz-not-in-list' }, ''); sessionStorage.setItem('p13gwatch', '1'); });
    await pg.reload(); await pg.waitForFunction(() => document.querySelector('#pick.scs') || (document.querySelector('#home .pcard') && !document.body.classList.contains('scs-on')));
    await pg.waitForTimeout(400); gn.after = await pg.evaluate(RLST); gn.home = await pg.evaluate(() => !!document.querySelector('#home .pcard'));
    await pg.evaluate(() => history.back()); gn.back = await AFTERBACK(pg);
    if (gn.back.pick) { await pg.click('#scX'); await pg.waitForTimeout(500); gn.x = await pg.evaluate(RLST); gn.x.home = await pg.evaluate(() => !!document.querySelector('#home .pcard') && /Welcome,/.test(document.body.innerText)); }
  });
  ok(!!gn.after && gn.after.pick && gn.after.on && gn.after.app === 'hidden' && gn.after.rows === 0 && /The page reloaded and this list could not open again/.test(gn.after.text) && !/Finished roofs near/.test(gn.after.text) && gn.after.view === 'home' && gn.home && /perchShow/.test(gn.after.st) && CLEAN(gn.after)
    && !!gn.back && gn.back.pick && gn.back.url === gn.u0 && CLEAN(gn.back) && !!gn.x && !gn.x.pick && gn.x.app === 'visible' && gn.x.home && !/perchShow/.test(gn.x.st),
    'perch 13g: a reload with Show a customer open for a client no longer in the list shows the same sheet, neutral (no client, no rows), over a hidden Home, never Home itself; Back stays on it and its X then shows Home', gn);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the reload check for a client no longer in the list could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload desk: ' + String(e)));
  const rd = {};
  await T('the reload check (computer, admin)', async () => {
    await pg.goto(P13 + '?wide=1'); await pg.waitForSelector('#side .drow');
    await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat #showBtn'); await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow'); rd.u0 = await pg.evaluate(() => location.href);
    await pg.evaluate(() => sessionStorage.setItem('p13gwatch', '1'));
    await pg.reload(); await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || (document.querySelector('#side .drow') && !document.body.classList.contains('scs-on')));
    await pg.waitForTimeout(400); rd.after = await pg.evaluate(RLST); rd.admin = await pg.evaluate(() => window.Perch.state.padmin === true);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(500); rd.esc = await pg.evaluate(RLST);
  });
  ok(!!rd.after && rd.admin && rd.after.pick && rd.after.on && rd.after.app === 'hidden' && rd.after.side === 'hidden' && rd.after.chat === 'hidden' && rd.after.rows > 0 && rd.after.url === rd.u0 && rd.after.pid === 'a1' && CLEAN(rd.after) && !!rd.esc && !rd.esc.pick && rd.esc.app === 'visible' && rd.esc.side === 'visible' && rd.esc.chat === 'visible' && !/perchShow/.test(rd.esc.st),
    'perch 13g: at a computer (an admin) a reload while Show a customer is open comes back to it with the page, the side menu and the Team-only chat hidden from the first frame; Esc then closes it', rd);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the computer reload check could not run on this build: ' + String(e).slice(0, 200)); }
ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
await browser.close();
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
