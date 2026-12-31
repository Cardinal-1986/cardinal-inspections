// gate_perch1.mjs — Perch slice 1 (perch/index.html), in headless Chromium against a fake client.
// Usage: node gate_perch1.mjs [path-to-perch-index.html]
// Env: PW_HOME (folder holding node_modules/playwright-core), PW_CHROME (chromium executable).
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
import http from 'http';
import { execFileSync } from 'child_process';
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';   /* perch 15: the service-worker check routes the worker's own requests */
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || 'perch/index.html');
let fails = 0, n = 0;
/* perch 16 (as perch 10b): at a computer a client opens from the Clients page, through the side panel's Clients row */
const DESKOPEN16 = async (pg, id) => { await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable button.tname[data-pid="' + id + '"]'); await pg.click('.ctable button.tname[data-pid="' + id + '"]'); };
const ok = (c, what, detail) => { n++; if (!c) fails++; let d = ''; if (!c && detail !== undefined) { try { d = ' — ' + JSON.stringify(detail).slice(0, 1600); } catch (e) { d = ' — (the detail could not be shown)'; } } console.log((c ? 'PASS ' : 'FAIL ') + what + d); };

const FAKE = () => {
  window.PERCH_NO_QCAM = true;   /* perch 39: these gates test the phone's own camera; gate_perch39 tests Perch's */
  /* perch 19 (5), after the review: a check that sets this device's clock first dates the sample photos from that time */
  const now = window.__now19 || Date.now();
  const iso = (d) => new Date(now - d * 864e5).toISOString();
  /* perch 15: each tab its own photo queue (a reload keeps it) unless a check shares one (__qdbName); the place slow
     (__geoDelay) or never (__geoHang), with the asks counted; with no signal every read fails the way supabase-js
     does; __srvMode sends the photo rows and files to one fake server shared by the tabs of a check */
  if (!window.PERCH_QUEUE_DB) { let k = window.__qdbName; if (!k) { try { k = sessionStorage.getItem('__qdb'); } catch (e) {} } if (!k) { k = 'perch-queue-t' + Math.random().toString(36).slice(2); try { sessionStorage.setItem('__qdb', k); } catch (e) {} } window.PERCH_QUEUE_DB = k; }
  window.__geoCalls = 0;
  try { const G = Geolocation.prototype, g0 = G.getCurrentPosition; G.getCurrentPosition = function (ok, no, o) { window.__geoCalls++; if (window.__geoHang) return; if (window.__geoDelay) { const self = this; setTimeout(() => g0.call(self, ok, no, o), window.__geoDelay); return; } return g0.call(this, ok, no, o); }; } catch (e) {}
  const SRV = { rows: [] };
  const NOSIG = { data: null, error: { message: 'TypeError: Failed to fetch' }, count: null };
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
  /* perch 19: c3's crew photo is always from today (2.4 hours ago, or half way since midnight early in the day) */
  const T0 = new Date(now).setHours(0, 0, 0, 0), iso0 = (d) => new Date(Math.max(now - d * 864e5, T0 + (now - T0) / 2)).toISOString();
  photos.push({ id: 'c0', project_id: 'c3', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso0(0.1), source: 'camera', taken_at: iso0(0.1) });
  /* perch 19 (5): who is really on site today: c3 (a camera photo today, one older), d4 finished with a camera photo today,
     f6 approved with a library photo today, s9 scheduled with a camera photo three days ago */
  if (window.__site19) { const GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    photos.push({ id: 'c1', project_id: 'c3', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(2), source: 'camera', taken_at: iso(2) },
      { id: 'd0', project_id: 'd4', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso0(0.05), source: 'camera', taken_at: iso0(0.05) },
      { id: 'f0', project_id: 'f6', data: GIF, storage_path: null, created_by: 'rep@cardinal.test', created_at: iso0(0.06), source: 'library', taken_at: null },
      { id: 's0', project_id: 's9', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(3), source: 'camera', taken_at: iso(3) });
    projects.push({ id: 's9', name: 'Test Spruce', address: '9 Spruce St, Dayton, OH', street: '9 Spruce St', city: 'Dayton', phone: '', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Roofing'] }), updated_at: iso(9) }); }
  /* perch 19 (8): a1 at Scheduled, for the checks of its shot list (a Prospect has none any more) */
  if (window.__a1s19) projects.find(p => p.id === 'a1').stage = 'Scheduled';
  /* perch 19 (8): a lead (b2), a job sold and not scheduled (f6) and a lost job (e5), each with a trade */
  if (window.__trades19) ['b2', 'f6', 'e5'].forEach(id => { const p = projects.find(x => x.id === id); let c = {}; try { c = JSON.parse(p.checklist || '{}') || {}; } catch (e) {} c.trades = ['Roofing']; p.checklist = JSON.stringify(c); });
  /* perch 19 (7): Home opens on Today; the older checks keep the Home they were written for (Nearby) unless one asks */
  /* perch 21: the checks written before Ask see it folded (a slim tab) unless they ask for it */
  if (!window.__ask21) { try { if (localStorage.getItem('perch-ask-open') == null) localStorage.setItem('perch-ask-open', '0'); } catch (e) {} }
  if (window.__ask21) projects.push({ id: 'aaaaaaaa-0000-4000-8000-000000000021', name: 'Test Hazel', address: '21 Hazel Ct, Dayton, OH', street: '21 Hazel Ct', city: 'Dayton', phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(7) });
  if (!window.__fresh19) { try { if (localStorage.getItem('perch.homeview') == null) localStorage.setItem('perch.homeview', 'nearby'); } catch (e) {} }
  /* perch 14, after the review: a job lost after it was scheduled, one put on hold after it was approved (the CRM keeps a
     t_<Stage> time for each stage a job enters), and N more clients with a saved map point */
  if (window.__lostLate) projects.find(p => p.id === 'e5').checklist = JSON.stringify({ t_Lead: iso(40), t_Approved: iso(30), t_Scheduled: iso(20), t_Lost: iso(5) });
  if (window.__holdLate) Object.assign(projects.find(p => p.id === 'f6'), { stage: 'OnHold', checklist: JSON.stringify({ t_Approved: iso(30), t_OnHold: iso(5) }) });
  if (window.__extra) for (let i = 0; i < window.__extra; i++) projects.push({ id: 'x' + i, name: 'Test Extra ' + i, address: (100 + i) + ' Sample Rd, Dayton, OH', street: (100 + i) + ' Sample Rd', city: 'Dayton', phone: '', stage: 'Lead', checklist: JSON.stringify({ geo: { lat: 39.80 + i * 0.001, lon: -84.19 } }), updated_at: iso(10 + i) });
  if (window.__projAdd) window.__projAdd.forEach(p => projects.push(Object.assign({ phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(8) }, p)));   /* perch 16 */
  /* perch 27: each client's salesperson (checklist.lead.assigned[0]); d4 has none */
  if (window.__rep27) Object.entries({ a1: 'rep@cardinal.test', b2: 'crew@cardinal.test', c3: 'nobody27@cardinal.test', e5: 'q27@cardinal.test', f6: 'bad27@cardinal.test' }).forEach(([id, em]) => { const p = projects.find(x => x.id === id); let c = {}; try { c = JSON.parse(p.checklist || '{}') || {}; } catch (e) {} c.lead = { assigned: [em] }; p.checklist = JSON.stringify(c); });
  /* perch 27c: one of a1's photos taken by a crew member with no team photo, one with no known taker */
  if (window.__who27c) { Object.assign(photos.find(x => x.id === 'p1'), { created_by: 'crew@cardinal.test', taken_by: null }); Object.assign(photos.find(x => x.id === 'p2'), { created_by: null, taken_by: null }); }
  const reports = [{ project_id: 'f6', title: 'Estimate - roof' }, { project_id: 'a1', title: 'Contract - roof' }, { project_id: 'g7', title: 'Roof inspection' }];
  projects.push({ id: 'g7', name: 'Test Gum', address: '7 Gum St, Dayton, OH', street: '7 Gum St', city: 'Dayton', phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(7) });
  /* perch 16, from perch 10a: made-up clients with very long names and addresses, one with no spaces at all, and a crew
     name with none, only where a check asks for them (?long) */
  if (location.search.indexOf('long') !== -1) {
    projects.push({ id: 'l8', name: 'Test Longfellow-Featherstonehaugh/Wolfeschlegelsteinhausen and the Abernathy-Kowalczyk Family Trust', address: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876, Testville Heights, OH 45999', street: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876', city: 'Testville Heights', phone: '(937) 555-0199', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Roofing', 'Siding', 'Gutters', 'Windows'] }), updated_at: iso(0.5) });
    projects.push({ id: 'l9', name: 'Testnamewithnospacesatallsoitcannotwrapanywhereonthephonescreen', address: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline, Testville, OH', street: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline', city: 'Testville', phone: '(937) 555-0198', stage: 'Approved', checklist: JSON.stringify({ trades: ['Roofing'] }), updated_at: iso(0.4) });
    photos.push({ id: 'q0', project_id: 'l9', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'testcrewmemberwithaverylongnameandnospacesatall@cardinal.test', created_at: iso(0.05), source: 'camera', taken_at: iso(0.05) });
  }
  const calls = { inserts: [], uploads: [], removed: [], updates: [], selects: [], rpcs: [], signed: [], audit: [] };   /* perch 40: audit_events lines are kept apart, so a count of inserts stays a count of real writes */
  /* perch 13: the past-jobs tables, sample streets only. pi1 is linked to d4; pi2 sits next to a1's house. */
  const who = () => window.__auth ? ((() => { try { return ((JSON.parse(localStorage.getItem('cr-perch-auth') || 'null') || {}).user || {}).email; } catch (e) { return ''; } })() || 'nobody@cardinal.test') : location.search.indexOf('prod') !== -1 ? 'curtis@cardinalrenovations.net' : location.search.indexOf('crew') !== -1 ? 'crew@cardinal.test' : location.search.indexOf('wide') !== -1 ? 'theo@cardinalrenovations.net' : 'rep@cardinal.test';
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
  if (window.__chat17) msgs.push({ id: 'm4', project_id: 'a1', body: 'Ridge here', photo_id: 'p3', created_by: 'crew@cardinal.test', created_at: iso(0.08), deleted: false },
    { id: 'm5', project_id: 'a1', body: 'Same one again', photo_id: 'p0', created_by: 'rep@cardinal.test', created_at: iso(0.06), deleted: false },
    { id: 'm6', project_id: 'a1', body: 'And the valley', photo_id: 'p5', created_by: 'crew@cardinal.test', created_at: iso(0.04), deleted: false });
  /* perch 19 (2): a1's notes at set local times (a check fixes the clock at Thu 10 Dec 2026, 4 PM) */
  if (window.__msgs19) { for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].project_id === 'a1') msgs.splice(i, 1);
    const L = (mo, d, hh, mi) => new Date(2026, mo, d, hh, mi).toISOString();
    msgs.push({ id: 'k1', project_id: 'a1', body: 'Old note from the crew', photo_id: null, created_by: 'crew@cardinal.test', created_at: L(10, 20, 10, 15), deleted: false },
      { id: 'k2', project_id: 'a1', body: 'Tuesday note', photo_id: null, created_by: 'rep@cardinal.test', created_at: L(11, 8, 9, 5), deleted: false },
      { id: 'k3', project_id: 'a1', body: 'Yesterday note', photo_id: null, created_by: 'crew@cardinal.test', created_at: L(11, 9, 14, 41), deleted: false },
      { id: 'k4', project_id: 'a1', body: 'Today note', photo_id: null, created_by: 'rep@cardinal.test', created_at: L(11, 10, 14, 41), deleted: false }); }
  /* perch 19 (4): a newer note from someone else on c3 */
  if (window.__chatC3) msgs.push({ id: 'm9', project_id: 'c3', body: 'Gutter guards are in\nSecond line', photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(0.01), deleted: false });
  /* perch 19 (4), after the review: three newer notes from the crew on a1 (with PERCH_FEED_N = 3 they fill the read) */
  if (window.__manyNotes19) [0.05, 0.04, 0.03].forEach((d, i) => msgs.push({ id: 'mn' + i, project_id: 'a1', body: 'Crew note ' + (i + 1), photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(d), deleted: false }));
  /* perch 20: a1 linked to a made-up CompanyCam job (__cc20); a crew note that explains one of c3's shots (__cant20) and
     a photo of that shot taken later (__cant20b); a1's newest photos as real JPEG files with a camera block, a saved
     fingerprint (p1's is its real one) and a facing (__jpg20); photos in the bin (__bin20old: the rep's from 2 days ago,
     the crew's from yesterday, the rep's from 31 days ago); the fixes and notes made in a tab kept over a reload (__keep20) */
  if (window.__cc20) { const p = projects.find(x => x.id === 'a1'); let c = {}; try { c = JSON.parse(p.checklist || '{}') || {}; } catch (e) {} c.cc_project_id = 'cc-test-1'; p.checklist = JSON.stringify(c); }
  if (window.__cant20) msgs.push({ id: 'cn1', project_id: 'c3', body: "Can't take Old gutters, each run: Not part of this job", photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(0.5), deleted: false });
  if (window.__cant20b) photos.push({ id: 'c5', project_id: 'c3', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(0.2), source: 'camera', taken_at: iso(0.2), shot_key: 'gutters.old-gutters-each-run' });
  if (window.__jpg20) photos.forEach(p => { const m = /^p(\d+)$/.exec(p.id); if (!m || p.project_id !== 'a1' || +m[1] > 7) return; p.data = window.__jpg20; p.original_sha256 = p.id === 'p1' ? window.__sha20 : p.id === 'p0' ? null : 'ab'.repeat(32); if (p.id === 'p1') p.heading_deg = 45;
    if (window.__orig20 && (p.id === 'p1' || p.id === 'p2')) p.original_path = 'projects/a1/orig/' + p.id + '.jpg'; });   /* perch 20: originals kept for p1 and p2 only */
  if (window.__bin20old) { const GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    photos.push({ id: 'bn1', project_id: 'a1', data: GIF, storage_path: null, created_by: 'rep@cardinal.test', created_at: iso(5), source: 'camera', taken_at: iso(5), binned_at: iso(2), binned_by: 'rep@cardinal.test' },
      { id: 'bn2', project_id: 'c3', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(4), source: 'camera', taken_at: iso(4), binned_at: iso(1), binned_by: 'crew@cardinal.test' },
      { id: 'bn3', project_id: 'a1', data: GIF, storage_path: null, created_by: 'rep@cardinal.test', created_at: iso(40), source: 'camera', taken_at: iso(40), binned_at: iso(31), binned_by: 'rep@cardinal.test' }); }
  window.__pp20 = {};
  if (window.__keep20) { try { window.__pp20 = JSON.parse(localStorage.getItem('__ppatch20') || '{}') || {}; JSON.parse(localStorage.getItem('__mins20') || '[]').forEach(m => { if (!msgs.some(x => x.id === m.id)) msgs.push(m); }); } catch (e) {} }
  window.__msgs = msgs;
  const table = (name) => {
    const st = { name, filters: [], lte: null, lim: null, count: false };
    const q = {
      select(_c, o) { st.sel = _c; st.count = !!(o && o.count); st.head = !!(o && o.head); calls.selects.push({ table: name, cols: _c, head: st.head }); return q; },
      eq(k, v) { st.filters.push([k, v]); return q; },
      in(k, v) { st.inf = [k, (v || []).map(String)]; return q; },
      lte(k, v) { st.lte = [k, v]; return q; },
      gte(k, v) { st.gte = [k, v]; return q; },
      not(k) { st.notnull = k; return q; },
      is(k, v) { (st.isf = st.isf || []).push([k, v]); return q; },   /* perch 20 */
      like(k, p) { st.like = [k, String(p)]; return q; },
      order() { return q; },
      limit(n) { st.lim = n; return q; },
      update(patch) { st.patch = patch; return q; },
      insert(row) { if (name === 'audit_events' && row && /^perch_/.test(row.type || '')) { calls.audit.push({ table: name, row }); return Promise.resolve({ data: null, error: null }); } if (!navigator.onLine) return Promise.resolve({ error: NOSIG.error }); if (window.__unreach) return new Promise(() => {}); calls.inserts.push({ table: name, row, ups: calls.uploads.length, as: window.__auth ? who() : undefined }); if (window.__srvMode && name === 'project_photos') return window.__srv('insert', row); if (name === 'projects') { if (window.__projRefuse) return Promise.resolve({ data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "projects"', details: null, hint: null }, status: 403, statusText: 'Forbidden' }); if (window.__proj5xx > 0) { window.__proj5xx--; return Promise.resolve({ data: null, error: { message: 'Internal Server Error', code: '', details: null, hint: null }, status: 500, statusText: 'Internal Server Error' }); } if (window.__proj502 > 0) { window.__proj502--; return Promise.resolve({ data: null, error: { message: '<html><head><title>502 Bad Gateway</title></head><body>502 Bad Gateway</body></html>', code: '', details: null, hint: null }, status: 502, statusText: 'Bad Gateway' }); } if (projects.some(p => p.id === row.id)) return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "projects_pkey"', details: null, hint: null }, status: 409, statusText: 'Conflict' }); projects.push(Object.assign({ created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, row)); return Promise.resolve({ data: null, error: null, status: 201, statusText: 'Created' }); } if (name === 'job_messages') { if (window.__noSend) return Promise.resolve({ error: { message: 'no' } }); if (row.photo_id && window.__chat503 > 0) { window.__chat503--; return Promise.resolve({ data: null, error: { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.', details: null, hint: null }, status: 503, statusText: 'Service Unavailable' }); } if (row.photo_id && window.__chatRefuse) return Promise.resolve({ data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "job_messages"', details: null, hint: null }, status: 403, statusText: 'Forbidden' }); if (row.id && msgs.some(m => m.id === row.id)) return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "job_messages_pkey"', details: null, hint: null }, status: 409 }); msgs.push(Object.assign({ id: 'm' + (msgs.length + 1), created_by: who(), created_at: new Date().toISOString(), deleted: false, photo_id: null }, row)); if (window.__keep20) { try { const k = JSON.parse(localStorage.getItem('__mins20') || '[]'); k.push(msgs[msgs.length - 1]); localStorage.setItem('__mins20', JSON.stringify(k)); } catch (e) {} } if (window.__sendLost > 0) { window.__sendLost--; return Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch' } }); } } if (name === 'project_photos') photos.unshift(Object.assign({ id: 'n' + photos.length, created_at: new Date().toISOString(), received_at: new Date().toISOString() }, row, { data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null })); return Promise.resolve({ error: null }); },
      then(res) {
        if (!navigator.onLine) return Promise.resolve(NOSIG).then(res);
        if (window.__unreach) return new Promise(() => {});   /* bars showing, the database not answering */
        if (window.__srvMode && name === 'project_photos' && !st.srvDone) { st.srvDone = 1; return window.__srv('rows').then(ext => { SRV.rows = ext || []; return q.then(res); }); }
        if (name === 'job_messages' && window.__noChat) return Promise.resolve({ data: null, error: { code: '42P01', message: 'relation "public.job_messages" does not exist' } }).then(res);
        /* perch 19 (1), after the review: the table not there, as the API says it (PGRST205) */
        if (name === 'job_messages' && window.__noChat205) return Promise.resolve({ data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.job_messages' in the schema cache", details: null, hint: null }, status: 404 }).then(res);
        /* perch 19 (1): the server busy reloading its schema (a weak moment, not a missing table) */
        if (name === 'job_messages' && !st.patch && window.__pg002 > 0 && st.filters.some(f => f[0] === 'project_id')) { window.__pg002--; return Promise.resolve({ data: null, error: { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.', details: null, hint: null } }).then(res); }
        if (name === 'projects' && st.patch) { calls.updates.push({ table: name, patch: st.patch, filters: st.filters }); const hit = window.__projNoUpd ? [] : projects.filter(p => st.filters.every(([k, v]) => p[k] === v)); hit.forEach(p => Object.assign(p, st.patch)); return Promise.resolve(st.sel != null ? { data: hit.map(p => ({ id: p.id })), error: null, status: 200 } : { data: null, error: null, status: 204 }).then(res); }   /* perch 16: Add name */
        if (name === 'job_messages' && st.patch) { calls.updates.push({ table: name, patch: st.patch, filters: st.filters }); msgs.forEach(m => { if (st.filters.every(([k, v]) => m[k] === v)) Object.assign(m, st.patch); }); return Promise.resolve({ error: null }).then(res); }
        /* perch 20 (6): until the bin's SQL has run there is no binned_at / binned_by: a read that names them fails as the
           API says it (42703), and so does a write (PGRST204) */
        const bin20 = name === 'project_photos' && (/binned_/.test(String(st.sel || '')) || (st.isf || []).some(f => /binned_/.test(f[0])) || /binned_/.test(String(st.notnull || '')) || Object.keys(st.patch || {}).some(k => /binned_/.test(k)));
        if (bin20 && !window.__bin20) return Promise.resolve(st.patch ? { data: null, error: { code: 'PGRST204', message: "Could not find the 'binned_at' column of 'project_photos' in the schema cache", details: null, hint: null }, status: 400 } : { data: null, error: { code: '42703', message: 'column project_photos.binned_at does not exist', details: null, hint: null }, status: 400 }).then(res);
        /* perch 20 (2, 6): a photo's caption, client, shot, mark or bin, by its id; the bin's rule (the taker, Theo or Joan) */
        if (name === 'project_photos' && st.patch) { calls.updates.push({ table: name, patch: st.patch, filters: st.filters, sel: st.sel == null ? null : st.sel });
          if (window.__photoUpdFail) return Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch' } }).then(res);
          const me = who(), adm = me === 'theo@cardinalrenovations.net' || me === 'joan@cardinalrenovations.net';
          const hit = photos.map(p => Object.assign({}, p, window.__pp20[p.id] || {})).filter(p => st.filters.every(([k, v]) => p[k] === v));
          if (Object.keys(st.patch).some(k => /binned_/.test(k)) && hit.some(p => !adm && String(p.created_by || '').toLowerCase() !== me)) return Promise.resolve({ data: null, error: { code: '42501', message: 'only the person who took a photo, Theo or Joan can bin it', details: null, hint: null }, status: 403 }).then(res);
          hit.forEach(p => { window.__pp20[p.id] = Object.assign(window.__pp20[p.id] || {}, st.patch); });
          if (window.__keep20) { try { localStorage.setItem('__ppatch20', JSON.stringify(window.__pp20)); } catch (e) {} }
          return Promise.resolve(st.sel != null ? { data: hit.map(p => ({ id: p.id })), error: null, status: 200 } : { data: null, error: null, status: 204 }).then(res); }
        let rows = name === 'job_messages' ? msgs.slice() : name === 'projects' ? projects.slice() : name === 'project_photos' ? photos.concat(SRV.rows) : name === 'inspection_reports' ? reports.slice() : name === 'appointments' ? (window.__appts19 ? [['b2', '09:00', 'rep@cardinal.test'], ['f6', '13:30', 'rep@cardinal.test'], ['a1', '10:00', 'other@cardinal.test']].concat(window.__apptsTwo19 ? [['b2', '09:00', 'crew@cardinal.test']] : []).map(([p, t, c]) => ({ project_id: p, appt_date: st.filters.length ? st.filters[0][1] : '', appt_time: t, kind: 'appt', title: null, created_by: c })) : [{ project_id: 'b2', appt_date: st.filters.length ? st.filters[0][1] : '', appt_time: '2:00 PM', kind: 'Inspection', created_by: 'rep@cardinal.test' }]) : [];
        /* perch 19 (5), after the review: __apptDay19 holds the appointments to one day (the next day has none);
           the team notes across clients come newest first, as the database gives them */
        if (name === 'appointments' && window.__apptDay19) rows = rows.filter(r => r.appt_date === window.__apptDay19);
        if (name === 'job_messages' && !st.filters.some(f => f[0] === 'project_id')) rows.sort((a, b) => a.created_at < b.created_at ? 1 : -1);
        if (name === 'past_installs' && window.__pastErr) return Promise.resolve({ data: null, error: { message: 'offline' } }).then(res);
        /* perch 14: which read this is, for window.__fail = { kind: how many fail } and window.__hang = { kind: ms, once } */
        const kind = name === 'projects' ? 'clients' : name === 'appointments' ? 'appts' : name === 'job_messages' ? (st.filters.some(f => f[0] === 'project_id') ? 'chat' : 'feed') : name === 'past_installs' ? 'past' : name === 'past_installs_private' ? 'priv'
          : name === 'team_profiles' ? 'staff' : /^(owner_tasks|owner_reminders|punch_items)$/.test(name) ? 'todo' : name !== 'project_photos' ? '' : st.head ? 'count' : !st.filters.length && !st.inf && st.lim === 160 ? 'recents' : st.inf || st.filters.some(f => f[0] === 'stage_mark') ? 'filt' : st.filters.length === 1 && st.filters[0][0] === 'project_id' && !st.notnull ? 'photos' : '';
        if (kind && window.__fail && window.__fail[kind] > 0) { window.__fail[kind]--; return Promise.resolve({ data: null, error: { message: 'offline' }, count: null }).then(res); }
        if (kind && window.__deny && window.__deny[kind]) return Promise.resolve({ data: null, error: { code: '42501', message: 'permission denied for table ' + name, details: null, hint: null }, count: null, status: 403, statusText: 'Forbidden' }).then(res);
        const hang = kind && window.__hang && window.__hang[kind]; if (hang) delete window.__hang[kind];
        if (name === 'past_installs') rows = past.map(r => Object.assign({}, r));
        if (name === 'oc_colors') rows = oc.slice();
        /* perch 18: the team list (made-up names) with __staff; a task, a reminder due, one not due, a task done and an
           open punch item (made-up text) with __todo, for whoever is signed in */
        if (name === 'team_profiles') rows = window.__staff ? [{ email: 'rep@cardinal.test', name: 'Robin Sample' }, { email: 'crew@cardinal.test', name: window.__staffRS ? 'Rory Sampleton' : 'Casey Testcrew' }, { email: 'theo@cardinalrenovations.net', name: 'Owner Sample' }] : [];
        /* perch 27: the team list with photos (made-up names): one photo, one without, one not an image, one carrying a quote */
        if (name === 'team_profiles' && window.__rep27) { const GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; rows = [{ email: 'rep@cardinal.test', name: 'Robin Sample', photo: GIF }, { email: 'crew@cardinal.test', name: 'Casey Testcrew', photo: null }, { email: 'bad27@cardinal.test', name: 'Bad Sample', photo: 'javascript:alert(1)' }, { email: 'q27@cardinal.test', name: 'Quinn Sample', photo: GIF + '" onerror="window.__xss27=1' }]; }
        if (name === 'projects' && window.__fewClients) rows = rows.slice(0, window.__fewClients);
        if (name === 'owner_tasks') rows = window.__todo ? [{ id: 't1', title: 'Order the sample boards', done: false, created_by: who() }, { id: 't2', title: 'A task already done', done: true, created_by: who() }, { id: 't3', title: 'Someone else task', done: false, created_by: 'other@cardinal.test' }] : [];
        if (name === 'owner_reminders') rows = window.__todo ? [{ id: 'r1', text: 'Call the supplier back', remind_on: '2020-01-02', done_at: null, created_by: who() }, { id: 'r2', text: 'A reminder not due yet', remind_on: '2999-01-01', done_at: null, created_by: who() }] : [];
        if (name === 'punch_items') rows = window.__todo ? [{ id: 'k1', project_id: 'a1', title: 'Touch up the drip edge', status: 'open', assigned_to: who() }, { id: 'k2', project_id: 'a1', title: 'A punch item done', status: 'done', assigned_to: who() }] : [];
        if (name === 'past_installs_private') rows = who() === 'theo@cardinalrenovations.net' ? priv.slice() : [];   /* the database's rule: admins only */
        /* perch 34: a CompanyCam job's matched records (made-up), answered only to Theo and Joan, as the database's rule does */
        { const ccAdm = /^(theo|joan)@cardinalrenovations\.net$/.test(who());
          if (name === 'cc_job_contacts') rows = ccAdm ? [{ cc_project_id: 'j1', name: 'Pat Sampleton', phones: ['(937) 555-0142', '937-555-0199'], email: 'pat@sample.test', source: 'CRM', grade: 'A' }] : [];
          if (name === 'cc_job_records') rows = ccAdm ? [{ cc_project_id: 'j1', completed: true, completed_date: '2025-06', completed_evidence: 'CRM stage Closed; Past job (roof, installed 2025-06)', invoices: 'Invoice2go #12 2025-06-23 total 12345.00 | AccuLynx job value 12345.00, paid 0.00, balance 12345.00', crew_labor: 'Sample Crew: bill 1001 2025-06-20 2500.00 (CRM crew bill, auto) | Other: pay ? (Past job roof)' }] : [];
          if (/^cc_job_/.test(name) && rows.length && st.inf) rows = rows.filter(r => st.inf[1].indexOf(String(r[st.inf[0]])) !== -1); }
        /* perch 14: a1's photos marked Before (60, from the 41st newest) and After (3, the 101st to 103rd), and saved map points */
        /* perch 17: a1's photos stored like real ones: a display copy, its tile and an original, signed to a made-up host */
        if (name === 'project_photos' && window.__img17) rows = rows.map(r => r.project_id === 'a1' ? Object.assign({}, r, { data: null, storage_path: 'projects/a1/' + r.id + '.jpg', original_path: 'projects/a1/orig/' + r.id + '.jpg' }) : r);
        /* perch 17, after the review: four of a1's photos answer shots of its shot list (two the same shot) */
        if (name === 'project_photos' && window.__shots17) rows = rows.map(r => { const k = { p2: 'roofing.underlayment', p3: 'roofing.ridge', p4: 'roofing.underlayment', p6: 'gutters.hangers-and-spacing' }[r.id]; return k && r.project_id === 'a1' ? Object.assign({}, r, { shot_key: k }) : r; });
        if (name === 'project_photos' && window.__marks) rows = rows.map(r => { const m = /^p(\d+)$/.exec(r.id), k = m ? +m[1] : -1; return k >= 40 && k < 100 ? Object.assign({}, r, { stage_mark: 'before' }) : k >= 100 && k < 103 ? Object.assign({}, r, { stage_mark: 'after' }) : r; });
        if (name === 'projects' && window.__geo) rows = rows.map(r => { const gp = window.__geo[r.id]; if (!gp) return r; let c = {}; try { c = JSON.parse(r.checklist || '{}') || {}; } catch (e) {} c.geo = gp; return Object.assign({}, r, { checklist: JSON.stringify(c) }); });
        if (name === 'project_photos') rows = rows.map(r => window.__pp20[r.id] ? Object.assign({}, r, window.__pp20[r.id]) : r);   /* perch 20: the fixes made */
        if (st.inf) rows = rows.filter(r => st.inf[1].includes(String(r[st.inf[0]])));
        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
        (st.isf || []).forEach(([k, v]) => { rows = rows.filter(r => v === null ? r[k] == null : r[k] === v); });   /* perch 20 */
        if (st.like) { const lk = st.like[0], parts = st.like[1].split('%'); rows = rows.filter(r => { const s = String(r[lk] == null ? '' : r[lk]); if (!s.startsWith(parts[0])) return false; let i = parts[0].length; for (let j = 1; j < parts.length; j++) { if (j === parts.length - 1 && parts[j] === '') return true; const at = s.indexOf(parts[j], i); if (at < 0) return false; i = at + parts[j].length; } return i === s.length; }); }
        const total = rows.length;
        if (st.lte) rows = rows.filter(r => r[st.lte[0]] <= st.lte[1]);
        if (st.gte) rows = rows.filter(r => r[st.gte[0]] >= st.gte[1]);
        if (st.notnull) rows = rows.filter(r => r[st.notnull] != null);
        if (name === 'project_photos') rows.sort((a, b) => a.created_at < b.created_at ? 1 : -1);
        if (st.lim) rows = rows.slice(0, st.lim);
        const slow = (name === 'project_photos' && window.__slow && st.filters.some(([k, v]) => k === 'project_id' && v === window.__slow)) || (name === 'past_installs_private' && window.__slowPriv);
        return (hang ? new Promise(r => setTimeout(r, hang)) : slow ? new Promise(r => setTimeout(r, name === 'past_installs_private' ? window.__slowPriv : (window.__slowMs || 500))) : Promise.resolve()).then(() => ({ data: st.head ? null : rows, error: null, count: st.count || st.head ? total : null })).then(res);
      }
    };
    return q;
  };
  window.__calls = calls;
  window.PERCH_TEST_CLIENT = {
    /* perch 15: with __auth the sign-in is kept in localStorage like supabase-js keeps it; __expired: a refresh that
       fails with no signal (no session, a retryable error, the kept sign-in left alone), or never answers when the
       server does not (__unreach) */
    auth: {
      getSession: () => { if (!window.__auth && window.__sessSlow) { const d = window.__sessSlow; return new Promise(r => setTimeout(r, d)).then(() => ({ data: { session: Object.assign({ user: { email: who() } }, window.__ask21 ? { access_token: 'test-token' } : {}) } })); }
        if (!window.__auth) return Promise.resolve({ data: { session: window.__signedOut ? null : Object.assign({ user: { email: who() } }, window.__cc20 || window.__ccTok || window.__ask21 ? { access_token: 'test-token' } : {}) } });
        if (window.__expired && navigator.onLine && window.__unreach) return new Promise(() => {});
        if (window.__expired && !navigator.onLine) return Promise.resolve({ data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } });
        let v = null; try { v = JSON.parse(localStorage.getItem('cr-perch-auth') || 'null'); } catch (e) {} return Promise.resolve({ data: { session: v && v.user ? { user: v.user } : null }, error: null }); },
      signInWithPassword: (a) => { if (!window.__auth) return Promise.resolve({ error: { message: 'no' } }); if (!navigator.onLine) return Promise.resolve({ data: {}, error: { message: 'Failed to fetch' } });
        localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: String((a && a.email) || '').toLowerCase() } })); return Promise.resolve({ data: {}, error: null }); },
      onAuthStateChange: (cb) => { (window.__authCbs = window.__authCbs || []).push(cb); return { data: { subscription: { unsubscribe() {} } } }; },   /* perch 23: a test fires SIGNED_OUT */
      signOut: (o) => { if (!window.__auth) { window.__signedOut = true; return Promise.resolve({}); } if (!navigator.onLine && !(o && o.scope === 'local')) return Promise.resolve({ error: { message: 'Failed to fetch' } });
        localStorage.removeItem('cr-perch-auth'); return Promise.resolve({ error: null }); }
    },
    from: table,
    rpc: (fn) => { if (!navigator.onLine) return Promise.resolve({ data: null, error: NOSIG.error }); if (window.__unreach) return new Promise(() => {}); calls.rpcs.push(fn); return Promise.resolve({ data: fn === 'is_perch_admin' ? who() === 'theo@cardinalrenovations.net' : null, error: null }); },
    storage: { from: () => ({
      createSignedUrls: (paths) => { if (!navigator.onLine) return Promise.resolve({ data: null, error: NOSIG.error }); const ps = (paths || []).filter(p => /^past-installs\//.test(p) || (window.__ask21 && (/^projects\//.test(p) || (/^cc\//.test(p) && (who() === 'theo@cardinalrenovations.net' || who() === 'joan@cardinalrenovations.net')))) || (window.__img17 && /^projects\//.test(p)) || (window.__orig20 && /\/orig\//.test(p))); calls.signed.push(...ps); if (window.__signFail) return Promise.resolve({ data: null, error: { message: 'offline' } }); return (window.__slowSign ? new Promise(r => setTimeout(r, window.__slowSign)) : Promise.resolve()).then(() => ({ data: ps.map(p => window.__ask21 && /^(cc|projects)\//.test(p) ? { path: p, signedUrl: 'https://img17.test/' + p } : window.__orig20 && /\/orig\//.test(p) ? { path: p, signedUrl: window.__jpg20 } : window.__img17 && /^projects\//.test(p) ? { path: p, signedUrl: 'https://img17.test/' + p } : /-t\.jpg$/.test(p) && !window.__thumbs ? { path: p, error: 'Object not found', signedUrl: null } : { path: p, signedUrl: (window.__badFull === p ? 'data:image/gif;base64,AAAA#' : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#') + p }), error: null })); },
      upload: (p, f, uo) => { if (!navigator.onLine) return Promise.resolve({ error: NOSIG.error }); calls.uploads.push({ path: p, size: f.size, type: f.type, t: Date.now(), as: window.__auth ? who() : undefined, sig: !!(uo && uo.signal) });
        if (window.__upHang > 0) { window.__upHang--; return new Promise((res, rej) => { const sg = uo && uo.signal; if (sg) sg.addEventListener('abort', () => { (calls.aborts = calls.aborts || []).push({ p, t: Date.now() }); rej(new DOMException('The operation was aborted.', 'AbortError')); }); }); }   /* perch 22 */
        if (window.__upFailN > 0) { window.__upFailN--; return Promise.resolve({ error: { message: 'Internal error', statusCode: '500' } }); }
        if (window.__upFail) return Promise.resolve({ error: { message: 'Internal error', statusCode: '500' } });
        const go = () => window.__srvMode ? window.__srv('upload', { path: p, size: f.size, type: f.type }) : Promise.resolve({ error: null });
        return window.__upDelay ? new Promise(r => setTimeout(r, window.__upDelay)).then(go) : go(); },
      list: (dir, o) => { if (!navigator.onLine) return Promise.resolve({ data: null, error: NOSIG.error }); return window.__srvMode ? window.__srv('list', { dir, name: (o && o.search) || '' }) : Promise.resolve({ data: [], error: null }); },
      remove: (a) => { calls.removed.push(a); return window.__srvMode ? window.__srv('remove', a) : Promise.resolve({}); },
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
ok((await page.locator('.quick button').allInnerTexts()).map(t => t.trim()).join('|') === 'Map|To OK|Checklists', 'Home (Nearby) has the quick buttons Map, To OK and Checklists (perch 32: Checklists is live for everyone)');
ok((await page.locator('#home [data-hsort]').allInnerTexts()).join('|') === 'Closest|Recent' && await page.locator('#home [data-hsort="recent"][aria-pressed="true"]').count() === 1, 'Home (Nearby) chips are Closest and Recent (perch 19 (7), after the review: Today is the switch above, not a chip); Recent when no client is on the map');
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
ok(await page.locator('#home [data-hsort="today"]').count() === 0 && await page.locator('#home [data-hview="today"]').count() === 1, 'perch 19 (7), after the review: Nearby has no Today chip; Today is the Home switch above the search');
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
ok((await page.locator('.tabbar .tab').allInnerTexts()).join('|') === 'Home|Map|To OK|Menu' && await page.locator('.tabbar #shoot').count() === 1, 'the bar is Home, Map, camera, To OK, Menu (perch 19 (9): the first tab is Home)');
ok(await page.evaluate(() => { const b = document.querySelector('.tabbar [data-go="took"]'); return !!b && !b.classList.contains('soon') && !b.hasAttribute('aria-disabled') && getComputedStyle(b, '::after').content === 'none' && !document.querySelector('.tabbar [data-what="To OK"]'); }), 'perch 13: the bottom bar\'s To OK is a real button now, with no Soon tag');
ok(await page.locator('[data-sort="today"]').count() === 0, 'a rep has no Today chip');
ok(await page.locator('.client .cardcam').count() === 7 && /Roof \+ gutters/.test(await page.locator('[data-card="a1"] .meta').innerText()) && /130/.test(await page.locator('[data-card="a1"] .meta').innerText()), 'each card has a camera button and a line with the trade and photo count');
await page.click('#shoot'); await page.waitForSelector('#pick #chq');
ok(/which client/.test(await page.locator('#pick h3').innerText()) && await page.locator('#pick [data-choose]').count() === 7, 'the middle camera on the list asks which client');
await page.fill('#chq', 'birch');
ok(await page.locator('#pick [data-choose]').count() === 1, 'typing narrows the choice');
{ const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), page.click('#pick [data-choose="b2"]')]);
  await page.waitForFunction(() => /Test Birch/.test((document.querySelector('.top h1') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => null); await page.waitForTimeout(200);
  const o = await page.evaluate(() => ({ h1: (document.querySelector('.top h1') || {}).textContent || '', sheet: !!document.getElementById('pick'), pid: window.Perch.state.pid }));
  ok(!!fc && o.h1 === 'Test Birch' && !o.sheet && o.pid === 'b2', 'picking one opens that client and, perch 15, the camera straight away (no photo sheet)', Object.assign({ camera: !!fc }, o));
  if (await page.locator('#scrim').count()) { await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim')).catch(() => null); } }
await page.click('.top [data-go="list"]');
ok(await page.locator('[data-sort="recent"][aria-pressed="true"]').count() === 1, 'with no client on the map yet, a rep stays on Most recent');
await page.click('#menuBtn');
ok((await page.locator('#drawer .mrow').allInnerTexts()).map(t => t.replace(/\d+$/, '').trim()).join('|') === 'Home|Clients|Messages|Recents|Map|Checklists|To OK|Past jobs|CompanyCam jobs|Back to the Cardinal app|Sign out', 'the menu lists Home, Clients, Messages, Recents, Map, To OK, Past jobs, CompanyCam jobs (perch 30), Back to the Cardinal app, Sign out (perch 19: Messages; the photo feed is Recents; Checklists and Showcase only for Theo and Joan)');
/* perch 16, from perch 10a (Theo, 5 Dec: "Menu opens too wide and there shouldn't be a list of clients on the menu
   bar"): on a phone the menu is the menu - no client list - at most 300px and 78% of the screen, so a strip of the page
   shows to tap and close it; its Clients row opens the full Clients page. The computer side panel has no client list
   either (checked at a desk below). */
{ const m = await page.evaluate(() => { const d = document.getElementById('drawer'); return { rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('[data-dsort],.chip').length, sel: d.querySelectorAll('select,input').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients'), names: /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)/.test(d.innerText) }; });
  ok(m.rows === 0 && m.chips === 0 && m.sel === 0 && !m.lab && !m.names, 'perch 16 (1): the phone menu has no client list: no Clients heading, no Nearby/Recent/A–Z, no stage picker, no client names (as perch 10a)', m);
  const fit = [];
  for (const w of [375, 390, 430]) { await page.setViewportSize({ width: w, height: 844 }); await page.waitForTimeout(60);
    fit.push(await page.evaluate(() => { const d = document.getElementById('drawer'), r = d.getBoundingClientRect(), cut = [];
      d.querySelectorAll('*').forEach(e => { if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) || !e.getClientRects().length) return; const q = e.getBoundingClientRect(); if (q.left < Math.max(0, r.left) - 0.5 || q.right > Math.min(innerWidth, r.right) + 0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')) cut.push(e.textContent.trim().slice(0, 24)); });
      return { w: innerWidth, left: r.left, width: Math.round(r.width * 10) / 10, cut }; })); }
  ok(fit.every(f => Math.abs(f.left) < 0.5 && f.width <= 300 && f.width <= f.w * 0.78 + 0.05 && !f.cut.length), 'perch 16 (1): the phone menu is at most 300px and 78% of the screen at 375, 390 and 430, starts at the left edge and cuts no text off (as perch 10a)', fit);
  ok(/\.drawer\{[^}]*env\(safe-area-inset-left[^}]*\}/.test(src), 'perch 16 (1): the phone menu makes room for the safe area on the left (as perch 10a)');
  await page.setViewportSize({ width: 375, height: 844 }); await page.mouse.click(375 - 40, 420);
  let shut = true; try { await page.waitForFunction(() => !document.getElementById('drawer'), null, { timeout: 2000 }); } catch (e) { shut = false; }
  ok(shut, 'perch 16 (1): on the narrowest phone a tap on the strip of page beside the menu closes it (as perch 10a)');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForFunction(() => !document.getElementById('drawer')).catch(() => {});
  await page.click('#menuBtn'); await page.waitForSelector('#drawer'); await page.click('#drawer [data-go="list"]');
  let cl = null; try { await page.waitForSelector('#rows .client', { timeout: 3000 }); cl = await page.evaluate(() => ({ h1: (document.querySelector('.top h1') || {}).textContent, n: document.querySelectorAll('#rows .client').length, drawer: !!document.getElementById('drawer'), view: window.Perch.state.view })); } catch (e) { cl = { err: String(e).slice(0, 80) }; }
  ok(!!cl && cl.h1 === 'Clients' && cl.n === 7 && !cl.drawer && cl.view === 'list', 'perch 16 (1): the menu\'s Clients row opens the full Clients page, with all 7 clients (as perch 10a)', cl);
  await page.click('#menuBtn'); await page.waitForSelector('#drawer'); }
{ const l = page.locator('#drawer a#toCrm'); const bb = await l.boundingBox(); ok(await l.getAttribute('href') === '/' && bb && bb.height >= 44, 'the menu has a link back to the Cardinal app, a full-size target'); }
await page.click('#drawer [data-go="recents"]'); await page.waitForSelector('.rec');
ok(/Rep added \d+ photos/.test(await page.locator('#rec').innerText()) && /Test Alder/.test(await page.locator('#rec').innerText()), 'Recents groups the newest photos by who and client');
await page.click('.tabbar [data-go="home"]'); await page.click('#seeAll'); await page.waitForSelector('.client');
{ const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), page.click('[data-cam="f6"]')]);
  await page.waitForFunction(() => /Test Fir/.test((document.querySelector('.top h1') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => null); await page.waitForTimeout(200);
  const o = await page.evaluate(() => ({ h1: (document.querySelector('.top h1') || {}).textContent || '', sheet: !!document.getElementById('pick'), pid: window.Perch.state.pid }));
  ok(!!fc && o.h1 === 'Test Fir' && !o.sheet && o.pid === 'f6', 'a card camera opens that client and, perch 15, the camera straight away (no photo sheet)', Object.assign({ camera: !!fc }, o));
  if (await page.locator('#scrim').count()) { await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim')).catch(() => null); } }
await page.click('.top [data-go="list"]');

await page.click('[data-pid="a1"]');
await page.waitForSelector('.bar');
ok(await page.locator('.step').count() === 6, 'the bar has six steps');
ok((await page.locator('.step').allInnerTexts()).join('|') === 'Lead|Inspected|Approved|Scheduled|In progress|Complete', 'the six steps are the settled ones, in order');
ok(await page.locator('.ph').count() === 50, 'the gallery opens on 50 photos');
ok(/Photos\s*130/.test(await page.locator('.ghead', { hasText: /Photos/ }).innerText()) && /Gallery/.test(await page.locator('.ghead', { hasText: /Photos/ }).innerText()), 'the Photos header shows 130 and a Gallery door');
ok((await page.locator('.acts .act4').allInnerTexts()).map(t => t.trim()).join('|') === 'Call|Text|Directions', 'under the name: Call, Text and Directions (perch 27d: Text opens Messages; Send, not built yet, only for Theo and Joan)');
ok((await page.locator('.trio button').allInnerTexts()).map(t => t.trim()).join('|') === 'Job details', 'the status card has Job details (perch 19 (6): Report and Estimate only for Theo and Joan)');
ok((await page.locator('[data-filt]').allInnerTexts()).join('|') === 'All 130|Before 0|Build 0|After 0|Insp. 0', 'the photo filters are All, Before, Build, After, Insp. (perch 14: each with its count for the whole job)', await page.locator('[data-filt]').allInnerTexts());
ok(await page.locator('#app [data-soon], #app .soon').count() === 0, 'perch 19 (6): a rep sees no control for a feature not built yet on a client page');
await page.click('#jobBtn'); ok(/Job details/.test(await page.locator('#pick h3').innerText()) && /The shot list starts when the job is scheduled\./.test(await page.locator('#pick').innerText()) && !/Shot list\s*\d+ of/.test(await page.locator('#pick').innerText()), 'Job details opens a sheet; a job before Scheduled (a1 is a Prospect) says the shot list starts when it is scheduled (perch 19 (8))'); await page.click('#jobClose');
await page.click('#earlier'); await page.waitForFunction(() => document.querySelectorAll('.ph').length === 100);
ok(true, 'Show earlier loads the next 50');
await page.click('#earlier'); await page.waitForFunction(() => document.querySelectorAll('.ph').length === 130);
ok(await page.locator('#earlier').count() === 0, 'at 130 of 130 the button is gone');
ok(await page.locator('.ph em').count() === 1, 'one photo is marked From phone');
await page.click('[data-ph="p1"]');
const st = await page.locator('#viewer .stamp').innerText();
ok(/39\.8800 N, 84\.2000 W/.test(st) && /within 6 m/.test(st) && /received/.test(st) && /Rep/.test(st), 'a camera photo shows time, place, accuracy, time received and who');
ok((await page.locator('#viewer .vact').allInnerTexts()).map(t => t.trim()).join('|') === 'Share clean|Chat', 'the viewer has Share clean and Chat (perch 19 (6): Report, Showcase and Send only for Theo and Joan)');
await page.click('#vClose');
await page.click('[data-ph="p0"]');
ok(/not stamped/.test(await page.locator('#viewer .stamp').innerText()), 'a phone-library photo says it is not stamped');
await page.click('#vClose');
await page.click('#call');
ok(/555-0101/.test(await page.locator('#call').innerText()), 'Call shows the number before it dials');

// the camera path: a real JPEG through the file input
const jpg = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; c.getContext('2d').fillRect(0, 0, 2400, 1800); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
/* perch 15: the same picture added twice to one client is kept once, so the walk-through's photos are different pictures */
const jpgK = (k) => page.evaluate((k) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d'); x.fillStyle = ['#2a6', '#a52', '#25a', '#aa3'][k % 4]; x.fillRect(0, 0, 1200, 900); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; }, k);
const jpg2 = await jpgK(1), jpg3 = await jpgK(2), jpg4 = await jpgK(3);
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
await page.setInputFiles('#libIn', { name: 'old.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg2, 'base64') });
await page.waitForFunction(() => window.__calls.inserts.length === 2);
const row2 = (await page.evaluate(() => window.__calls)).inserts[1].row;
ok(row2.source === 'library' && row2.taken_at === null && row2.lat === null, 'a phone-library photo gets no time taken and no place');

await page.click('[data-filt="before"]');
ok(/Marking as Before/.test(await page.locator('#marking').innerText()), 'with Before on, the camera says Marking as Before');
await page.setInputFiles('#camIn', { name: 'b.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg3, 'base64') });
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
ok(/Checklists\s*0 of 2 done/.test(await page.locator('.clbar').innerText()) && /14 shots missing/.test(await page.locator('.smiss').innerText()), 'a two-trade job gets both shot lists: Checklists 0 of 2 done, 14 shots missing (perch 32)');
await page.click('[data-go="gallery"]'); await page.click('[data-gmode="shot"]'); await page.waitForSelector('.takeit');   /* perch 32: By shot through the gallery (the bar opens Checklists) */
ok(await page.locator('.takeit').count() === 14 && (await page.locator('.trade').allInnerTexts()).join('|') === 'Gutters|Windows', 'By shot lists every shot under its trade, each with Take it');
ok(/Old gutters, each run\s*Missing/.test(await page.locator('#gal').innerText()) && /Label on the new window/.test(await page.locator('#gal').innerText()), 'the approved shot names are on screen');
await page.click('[data-shot="gutters.hangers-and-spacing"]'); await page.waitForSelector('#pick #pCam');
ok(/Hangers and spacing/.test(await page.locator('#pick h3').innerText()), 'Take it opens the photo sheet named for that shot');
const nIns = await page.evaluate(() => window.__calls.inserts.length);
await page.setInputFiles('#camIn', { name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg4, 'base64') });
await page.waitForFunction((n) => window.__calls.inserts.length === n + 1, nIns);
ok((await page.evaluate(() => window.__calls)).inserts[nIns].row.shot_key === 'gutters.hangers-and-spacing', 'the photo is saved against that shot');
await page.waitForFunction(() => document.querySelectorAll('.takeit').length === 13);
ok(/Hangers and spacing · 1/.test(await page.locator('#gal').innerText()), 'the shot now shows its photo and 13 are left');
{ const al = await page.evaluate(() => [...document.querySelectorAll('#gal .ph')].map(b => b.getAttribute('aria-label')));
  ok(al.length > 0 && al.every(x => /^Photo/.test(x) && /20[0-9][0-9]/.test(x)) && al.some(x => /^Photo: Hangers and spacing, /.test(x)), 'a screen reader hears each photo by its shot, who took it and when, not just "Open photo"', al.slice(0, 2)); }
await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim'));
await page.click('.top [data-go="profile"]'); await page.waitForSelector('.clbar');
ok(/13 shots missing/.test(await page.locator('.smiss').innerText()) && /0 of 2 done/.test(await page.locator('.clbar').innerText()), 'the status card reads 13 shots missing; the Checklists bar is still 0 of 2 done (perch 32)');
{ const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), page.click('#shoot')]); await page.waitForTimeout(200);
  const o = await page.evaluate(() => ({ shot: window.Perch.state.shot, sheet: !!document.getElementById('pick') }));
  ok(!!fc && o.shot === null && !o.sheet, 'the plain camera afterwards is not tied to a shot, and, perch 15, on a client page it opens the camera straight away', Object.assign({ camera: !!fc }, o));
  if (await page.locator('#scrim').count()) { await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim')).catch(() => null); } }
await page.click('.top [data-go="list"]');
ok(/13 shots missing/.test(await page.locator('[data-card="c3"]').innerText()) && !/shots? missing/.test(await page.locator('[data-card="a1"]').innerText()), 'the card says 13 shots missing on the job in progress, and nothing on a lead');
await page.click('[data-pid="e5"]'); await page.waitForSelector('.bar');
{ const o = await page.evaluate(() => ({ off: document.querySelectorAll('.bar.off').length, note: (document.querySelector('.offnote') || {}).textContent || '', aria: document.querySelector('.bar') ? document.querySelector('.bar').getAttribute('aria-label') : '' }));
  ok(o.off === 1 && o.note === 'Got as far as Lead' && o.aria === 'Lost. Got as far as Lead', 'a Lost job greys the bar and says how far it got (perch 14: "Got as far as Lead")', o); }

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
  const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [], vopts: [], fopts: [], mopts: [], types: [], gfields: [], gasks: [], gtok: 0 };
  window.__L = rec;
  window.L = {
    map: (id) => { rec.maps++; if (window.__zoomUi) { const z = document.createElement('div'); z.className = 'leaflet-bar'; z.innerHTML = '<a href="#" role="button" aria-label="Zoom in">+</a><a href="#" role="button" aria-label="Zoom out">-</a>'; document.getElementById(id).appendChild(z); } const m = { attributionControl: { setPrefix(v) { rec.prefix = v; } }, setView(ll, z, o) { rec.views.push([ll, z]); rec.vopts.push(o || null); return m; }, fitBounds(b, o) { rec.fits.push(b); rec.fopts.push(o || null); return m; }, remove() { rec.removed = (rec.removed || 0) + 1; }, on() { return m; }, latLngToContainerPoint(ll) { const a = Array.isArray(ll) ? ll : [ll.lat, ll.lng]; return { x: a[1] * 1000, y: -a[0] * 1000 }; } }; document.getElementById(id).setAttribute('data-drawn', '1'); return m; },
    tileLayer: (u) => ({ addTo() { rec.tiles.push(u); return this; } }),
    circleMarker: (ll, o) => { const mk = { ll, o, h: {}, addTo() { rec.markers.push(mk); return mk; }, on(e, f) { mk.h[e] = f; return mk; }, fire(e, a) { mk.h[e] && mk.h[e](a); } }; return mk; }
  };
  /* perch 20: the same stand-in for Google's map (window.google.maps): the map and each plain marker are recorded the
     same way (a marker's circle from its symbol or its small drawing), Google's logo is drawn in the map, and the
     address suggestions answer two made-up streets. Google's points for an address are kept on the device as "pgeo:"
     (the older "geo:" ones stay there, and perch 20 never reads them) */
  const LL20 = (a, b) => ({ lat: () => +a, lng: () => +b });
  const AT20 = (p) => p && typeof p.lat === 'function' ? [p.lat(), p.lng()] : [+p.lat, +p.lng];
  const ICON20 = (ic, mo) => { const o = { interactive: !!mo.clickable, title: mo.title || '', z: mo.zIndex };
    if (ic && ic.url) { const sv = decodeURIComponent(String(ic.url).split(',').slice(1).join(',')), at = (k) => { const m = new RegExp(' ' + k + '="([^"]*)"').exec(sv); return m ? m[1] : null; };
      Object.assign(o, { radius: +at('r'), fillColor: at('fill'), fillOpacity: +at('fill-opacity'), color: at('stroke'), weight: +at('stroke-width'), dashArray: at('stroke-dasharray') }); }
    else if (ic) Object.assign(o, { radius: ic.scale, fillColor: ic.fillColor, fillOpacity: ic.fillOpacity, color: ic.strokeColor, weight: ic.strokeWeight, strokeOpacity: ic.strokeOpacity });
    return o; };
  if (!window.google || !window.google.maps) {
    class LatLngBounds { constructor(pts) { this.pts = (pts || []).map(AT20); } extend(p) { this.pts.push(AT20(p)); return this; }
      contains(p) { const a = AT20(p), la = this.pts.map(x => x[0]), lo = this.pts.map(x => x[1]); return this.pts.length > 0 && a[0] >= Math.min(...la) && a[0] <= Math.max(...la) && a[1] >= Math.min(...lo) && a[1] <= Math.max(...lo); } }
    class GMap { constructor(div, opts) { opts = opts || {}; rec.maps++; rec.mopts.push(Object.assign({}, opts)); this.z = opts.zoom || 10; this.type = opts.mapTypeId || 'roadmap'; rec.types.push(this.type);
        const s = document.createElement('div'); s.className = 'gm-style'; s.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0';
        s.innerHTML = '<a href="https://maps.google.com/maps?ll=39.76,-84.19&z=10" target="_blank" rel="noopener" title="Open this area in Google Maps (opens a new window)" style="position:absolute;left:4px;bottom:2px;display:block;width:66px;height:26px"><img alt="Google" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" style="display:block;width:66px;height:26px"></a>';
        div.appendChild(s); div.setAttribute('data-drawn', '1'); }
      setCenter(c) { rec.views.push([AT20(c), this.z]); rec.vopts.push({ animate: false }); }
      panTo(c) { rec.views.push([AT20(c), this.z]); rec.vopts.push({ animate: true }); }
      setZoom(z) { this.z = z; } getZoom() { return this.z; }
      fitBounds(b, pad) { rec.fits.push(b && b.pts ? b.pts.slice() : b); rec.fopts.push({ animate: false, padding: pad }); }
      setMapTypeId(t) { this.type = t; rec.types.push(t); } getMapTypeId() { return this.type; }
      getBounds() { return window.__gBounds ? new LatLngBounds(window.__gBounds) : null; }
      getProjection() { const self = this; return { fromLatLngToPoint(l) { const k = Math.pow(2, self.z || 0); return { x: l.lng() * 1000 / k, y: -l.lat() * 1000 / k }; } }; }
      addListener() { return { remove() {} }; } }
    class Marker { constructor(mo) { this.ll = AT20(mo.position); this.o = ICON20(mo.icon, mo); this.h = {}; this.map = mo.map || null; if (this.map) window.__L.markers.push(this); }
      addListener(e, f) { this.h[e] = f; return { remove: () => { delete this.h[e]; } }; }
      fire(e, a) { const f = this.h[e]; if (!f) return; f(a && a.latlng ? { latLng: LL20(a.latlng.lat, a.latlng.lng) } : {}); }
      setMap(m) { const l = window.__L.markers, i = l.indexOf(this); if (!m && i !== -1) l.splice(i, 1); if (m && i === -1) l.push(this); this.map = m; }
      setPosition(p) { this.ll = AT20(p); } getPosition() { return LL20(this.ll[0], this.ll[1]); } }
    class AutocompleteSessionToken { constructor() { rec.gtok++; this.n = rec.gtok; } }
    const PLACE20 = () => ({ id: 'test-place-1', fetchFields(o) { rec.gfields.push((o && o.fields) || []); if (window.__acPickFail) return Promise.reject(new Error('refused'));
        Object.assign(this, { formattedAddress: '21 Sample St, Testville, OH 45999, USA', location: LL20(39.95, -84.3), addressComponents: [{ longText: '21', shortText: '21', types: ['street_number'] }, { longText: 'Sample Street', shortText: 'Sample St', types: ['route'] }, { longText: 'Testville', shortText: 'Testville', types: ['locality', 'political'] }, { longText: 'Ohio', shortText: 'OH', types: ['administrative_area_level_1', 'political'] }, { longText: 'United States', shortText: 'US', types: ['country', 'political'] }, { longText: '45999', shortText: '45999', types: ['postal_code'] }] });
        return Promise.resolve({ place: this }); } });
    const SUG20 = (main, k) => ({ placePrediction: { placeId: 'test-place-' + k, text: { text: main + ', Testville, OH, USA' }, mainText: { text: main }, secondaryText: { text: 'Testville, OH, USA' }, types: ['street_address', 'geocode'], toPlace: PLACE20 } });
    const AutocompleteSuggestion = { fetchAutocompleteSuggestions(q) { rec.gasks.push({ input: q.input, types: q.includedPrimaryTypes || null, region: q.includedRegionCodes || null, bias: q.locationBias ? JSON.parse(JSON.stringify(q.locationBias)) : null, tok: q.sessionToken ? q.sessionToken.n : null, keys: Object.keys(q).sort().join(',') });
        if (window.__acFail) return Promise.reject(new Error('REQUEST_DENIED'));
        return Promise.resolve({ suggestions: [SUG20('21 Sample St', 1), SUG20('21 Sample Ct', 2)] }); } };
    window.google = { maps: { Map: GMap, Marker, LatLngBounds, LatLng: function (a, b) { return LL20(a, b); }, Size: function (w, h) { this.width = w; this.height = h; }, Point: function (x, y) { this.x = x; this.y = y; }, SymbolPath: { CIRCLE: 0 },
      importLibrary: () => Promise.resolve({}), places: { AutocompleteSessionToken, AutocompleteSuggestion } } };
  }
  try { localStorage.setItem('geo:2 Birch Rd, Kettering, OH', JSON.stringify({ lat: 39.69, lon: -84.17 })); localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 'x', lon: null })); localStorage.setItem('pgeo:2 Birch Rd, Kettering, OH', JSON.stringify({ lat: 39.69, lng: -84.17, place_id: 'test', at: Date.now() })); localStorage.setItem('pgeo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lng: -84.2, place_id: 'test', at: Date.now() })); localStorage.setItem('pgeo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 'x', lng: null, place_id: 'test', at: Date.now() })); } catch (e) {}
};
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('map: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('.quick [data-go="map"]').count() === 1 && await pg.locator('.tabbar [data-go="map"]').count() === 1 && await pg.locator('.tabbar [data-go="map"].soon, .tabbar [data-what="Map"]').count() === 0, 'Map is a real door on Home and in the tab bar, no longer "Soon"');
  await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L.maps === 1 && /not on the map/.test(document.getElementById('mapnote').textContent));
  const m1 = await pg.evaluate(() => ({ n: window.__L.markers.length, dots: window.__L.markers.filter(m => m.o.radius === 9).length, hits: window.__L.markers.filter(m => m.o.radius === 22).length, fills: window.__L.markers.map(m => m.o.fillColor), count: document.getElementById('mapcount').textContent, note: document.getElementById('mapnote').textContent, fits: window.__L.fits.length, cur: document.querySelector('.tabbar [data-go="map"]').getAttribute('aria-current'), view: window.Perch.state.view, wide: document.documentElement.scrollWidth <= innerWidth, h: Math.round(document.getElementById('pmap').getBoundingClientRect().height), words: /Insurance|Retail/.test(document.body.innerText) }));
  /* active = a1 (no coordinates), b2 + c3 (the shared cache), f6 (a broken cache entry), g7 (none); the here-dot makes a third marker */
  /* perch 14: each client pin is a dot and, under it, a clear 44px circle that takes the tap */
  ok(m1.view === 'map' && m1.count === '2 of 5' && m1.dots === 2 && m1.hits === 2 && m1.n === 5 && m1.fits >= 1 && m1.cur === 'page', 'the map pins the active clients it has coordinates for and counts them', m1);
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
  ok(c1.n === 2 && c1.me === 1 && c1.rm === 0 && c1.photo === 1 && !c1.other, 'the chat shows this client\'s notes only, mine marked, and the tagged photo; no grey Remove line (perch 19 (2): a tap on a note shows Copy and Remove)', c1);
  ok(c1.tags === 0 && c1.html.includes('&lt;b&gt;'), 'a note is shown as plain text, never as markup', c1.html);
  ok(c1.clear && c1.wide, 'the message box sits above the tab bar and the page does not scroll sideways', c1);
  await pg.fill('#chatmsg', 'Drip edge is on the truck'); await pg.click('#chatgo'); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 3);
  const c2 = await pg.evaluate(() => ({ ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row), box: document.getElementById('chatmsg').value, last: [...document.querySelectorAll('#chatlist .mtx')].pop().textContent }));
  ok(c2.ins.length === 1 && c2.ins[0].project_id === 'a1' && c2.ins[0].body === 'Drip edge is on the truck' && !('created_by' in c2.ins[0]) && c2.box === '' && c2.last === 'Drip edge is on the truck', 'Send writes one note for this client (the database stamps who), clears the box and shows it', c2);
  await pg.evaluate(() => { window.__noSend = true; }); await pg.fill('#chatmsg', 'keep me'); await pg.click('#chatgo'); await pg.waitForTimeout(150);
  ok(await pg.inputValue('#chatmsg') === 'keep me' && await pg.locator('#chatlist .cmsg').count() === 3, 'a failed send keeps the words in the box');
  await pg.evaluate(() => { window.__noSend = false; }); await pg.fill('#chatmsg', '');
  await pg.locator('#chatlist .cmsg.me').last().click(); await pg.waitForTimeout(80);
  const r0 = await pg.evaluate(() => ({ acts: [...document.querySelectorAll('#chatlist .cmsg.open .cacts button')].map(b => b.textContent).join('|'), n: document.querySelectorAll('#chatlist .cmsg').length }));
  await pg.click('#chatlist .cmsg.open [data-crm]', { timeout: 3000 }).catch(() => {}); await pg.waitForSelector('#chatlist .cgone [data-cundo]', { timeout: 3000 }).catch(() => {});   /* red, not a crash, where there is no Copy/Remove */
  const r1 = await pg.evaluate(() => ({ up: window.__calls.updates.length, gone: ((document.querySelector('#chatlist .cgone') || {}).innerText || '').replace(/\s+/g, ' ').trim() }));
  ok(r0.acts === 'Copy|Remove' && r0.n === 3 && r1.up === 0 && r1.gone === 'Note removed Undo', 'perch 19 (2): a tap on my note shows Copy and Remove; Remove shows "Note removed" with Undo and saves nothing yet', { r0, r1 });
  await pg.waitForFunction(() => window.__calls.updates.length === 1 && document.querySelectorAll('#chatlist .cmsg').length === 2, null, { timeout: 8000 }).catch(() => {});
  const c3 = await pg.evaluate(() => window.__calls.updates);
  ok(c3.length === 1 && c3[0].patch.deleted === true && c3[0].filters[0][0] === 'id', 'with no Undo, after 5 seconds that one note is marked removed (nothing is hard-deleted)', c3);
  const c4 = await pg.evaluate(() => { const bad = [], tiny = []; document.querySelectorAll('#chatpage button, #chatpage textarea').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && (r.height < 44 || r.width < 44)) bad.push(b.className || b.id); });
    document.querySelectorAll('#chatpage *').forEach(e => { if (e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11) tiny.push(e.className); }); return { bad, tiny }; });
  ok(c4.bad.length === 0 && c4.tiny.length === 0, 'every chat control is at least 44px and no text is under 11px', c4);
  await pg.click('[data-go="profile"]'); await pg.waitForSelector('.ph[data-ph]'); await pg.locator('.ph[data-ph]').nth(2).click(); await pg.waitForSelector('#vChat');
  const vfit = await pg.evaluate(() => { const v = document.querySelector('.vacts'); return v.scrollWidth <= v.clientWidth + 1; });
  await pg.click('#vChat'); await pg.waitForSelector('#chatphoto:not([hidden]) img');
  { const nb = await pg.locator('#chatlist .cmsg').count(); await pg.fill('#chatmsg', 'Look at this'); await pg.click('#chatgo'); await pg.waitForFunction(n => document.querySelectorAll('#chatlist .cmsg').length === n + 1, nb); }
  const c5 = await pg.evaluate(() => ({ row: window.__calls.inserts.filter(i => i.table === 'job_messages').pop().row, chip: document.getElementById('chatphoto').hidden, pics: document.querySelectorAll('#chatlist .mph').length, view: window.Perch.state.view }));
  ok(vfit && c5.view === 'chat' && c5.row.photo_id === 'p2' && c5.chip && c5.pics === 2, 'Chat on a photo opens the chat with that photo attached, and the note carries it', { vfit, c5 });
  await pg.evaluate(() => { window.__noChat = true; }); await pg.click('[data-go="profile"]'); await pg.click('[data-go="list"]'); await pg.click('[data-pid="c3"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .empty');
  ok((await pg.locator('#chatlist').textContent()).includes('not switched on') && await pg.locator('#chatfoot').isHidden(), 'with no chat table yet the page says so and offers no box to type in');
  await pg.close(); } catch (e) { ok(false, 'the chat checks could not run on this build: ' + String(e).slice(0, 140)); }
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('chat desk: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const d0 = await pg.locator('#chat').count();
  await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#chatBtn'); const d0b = await pg.locator('#chat').count(); await pg.click('#chatBtn'); await pg.waitForSelector('#chat .cmsg');   /* perch 26b: the button opens the pop-up */
  const d1 = await pg.evaluate(() => { const c = document.getElementById('chat').getBoundingClientRect(); return { cw: Math.round(c.width), right: Math.round(innerWidth - c.right), wrapClear: true, tabClear: true, row: document.querySelectorAll('.chatrow').length, n: document.querySelectorAll('#chat .cmsg').length, wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(d0 === 0 && d0b === 0 && d1.cw === 400 && d1.right === 0 && d1.row === 0 && d1.n === 2 && d1.wide, 'at a desk a client page has no chat until its button opens it as a pop-up on the right (perch 26b; a docked panel before)', { d0, d0b, d1 });
  await pg.fill('#chatmsg', 'From the desk'); await pg.press('#chatmsg', 'Enter'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 3);
  await DESKOPEN16(pg, 'c3'); await pg.waitForSelector('#chatBtn'); await pg.click('#chatBtn'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);
  ok((await pg.locator('#chat .mtx').textContent()) === 'Other client', 'Enter sends at a desk, and on another client the pop-up shows that client\'s notes');
  await pg.click('[data-go="home"]'); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('#chat').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-chat'))), 'away from a client the panel is gone');
  await pg.close(); } catch (e) { ok(false, 'the chat checks could not run on this build: ' + String(e).slice(0, 140)); }
/* perch 9: the desk layout */
{ const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const m = await pg.evaluate(() => { const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.width)]; }; return { side: r(document.getElementById('side')), wrap: r(document.querySelector('.wrap')), menu: document.getElementById('menuBtn') ? getComputedStyle(document.getElementById('menuBtn')).display : 'none', scrim: !!document.getElementById('scrim'), rows: document.querySelectorAll('#side .drow,#side [data-dpid]').length }; });
  ok(m.side[0] === 0 && m.side[1] === 340 && Math.abs(m.wrap[0] + m.wrap[1] / 2 - (340 + 3440) / 2) <= 2 && m.wrap[1] <= 1464 && !m.scrim, 'at a desk the menu is a fixed side panel and the page beside it is a centred column of at most 1400px (perch 18)', m);
  ok(m.menu === 'none' && m.rows === 0, 'perch 16 (1): the side panel is the menu only, with no client list (as perch 10b), and the Menu button is not needed', m);
  await DESKOPEN16(pg, 'c3'); await pg.waitForSelector('.status');
  ok(await pg.locator('#side').count() === 1 && await pg.locator('#side [data-go="list"][aria-current="page"]').count() === 1 && await pg.locator('#side .drow,#side [data-dpid]').count() === 0, 'perch 16 (1): opening a client keeps the panel, with Clients marked and no client rows (as perch 10b)');
  const wv = await pg.evaluate(() => { const q = s => document.querySelector(s), n = q('.dname'), b = q('.dacts'), t = q('#gal .ph'); if (!n || !b || !t) return { missing: [n ? '' : '.dname', b ? '' : '.dacts', t ? '' : '#gal .ph'].filter(Boolean).join() }; const nr = n.getBoundingClientRect(), br = b.getBoundingClientRect(); return { gap: Math.round(br.left - nr.right), tile: Math.round(t.getBoundingClientRect().width) }; });
  ok(wv.gap >= 0 && wv.gap <= 40 && wv.tile >= 280, 'on the wide monitor the buttons sit beside the name and the photos grow with the screen', wv);
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(250);
  ok(await pg.locator('#side').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-side'))), 'narrowed to a phone, the panel is gone');
  ok(await pg.locator('.dtop').count() === 0 && await pg.locator('.tabbar #shoot').count() === 1 && await pg.locator('.chatrow').count() === 1, 'narrowed to a phone, the client page redraws in the phone layout: bottom bar, camera, chat row');
  await pg.close(); }
/* perch 16, from perch 10b (Theo, 5 Dec, at his computer: "If we could have the left side menu like this. No list of
   clients and addresses."): on a computer too the side panel is the menu only; the list, its sorting and its stage
   filter are on the Clients page, one tap away on the Clients row in the panel */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk 10b: ' + String(e)));
  const PANEL = () => { const d = document.getElementById('side'); if (!d) return null; const t = d.innerText, labs = [...d.querySelectorAll('.lab')].map(l => l.textContent.trim()), first = d.querySelector('.mrow'), who = d.querySelector('.who');
    return { w: innerWidth, mouse: matchMedia('(hover:hover) and (pointer:fine)').matches, menuBtn: document.getElementById('menuBtn') ? getComputedStyle(document.getElementById('menuBtn')).display : 'none', rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('.chip,[data-dsort]').length, sel: d.querySelectorAll('select,input:not(#dq)').length,
      lab: labs.includes('Clients'), firstLab: labs[0], names: /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)/.test(t), addr: /Alder Way|Birch Rd|Cedar Ct|Dayton|Kettering|Vandalia|Troy/.test(t),
      mrows: [...d.querySelectorAll('.mrow')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), gap: first && who ? Math.round(first.getBoundingClientRect().top - who.getBoundingClientRect().bottom) : null }; };
  const panels = [];
  for (const [w, h] of [[1194, 834], [1440, 900], [1720, 1000], [3440, 1440]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); panels.push(await pg.evaluate(PANEL)); }
  ok(panels.length === 4 && panels.every(p => p && p.mouse && p.menuBtn === 'none' && p.rows === 0 && p.chips === 0 && p.sel === 0 && !p.lab && !p.names && !p.addr && p.firstLab === 'Work' && p.gap <= 130 && p.mrows === 'Home|Clients|Messages|Recents|Map|Checklists|To OK|Past jobs|CompanyCam jobs|Back to the Cardinal app|Sign out'), 'perch 16 (1): on a computer with a mouse, at 1194, 1440, 1720 and 3440, the side panel is the menu only: no Clients heading, no sort chips, no stage picker, no client names or addresses, the Work rows right under the name and the search box (perch 18)', panels);
  const SIGNOUT = () => { const d = document.getElementById('side'), b = d.querySelector('[data-go="signout"]').getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { w: innerWidth, h: innerHeight, top: Math.round(b.top), bottom: Math.round(b.bottom), scrolled: d.scrollTop, hit: !!(at && at.closest('[data-go="signout"]')) }; };
  const outs = [];
  for (const [w, h] of [[3440, 1440], [1720, 1000]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); outs.push(await pg.evaluate(SIGNOUT)); }
  ok(outs.length === 2 && outs.every(o => o.scrolled === 0 && o.top >= 0 && o.bottom <= o.h && o.hit), 'perch 16 (1): Sign out is on the screen without scrolling the panel at 3440x1440 and 1720x1000, and nothing covers it (as perch 10b)', outs);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable');
  const NAMES = () => [...document.querySelectorAll('.ctable tbody .tname')].map(b => (b.children[1] || {}).textContent || '');
  const lst = await pg.evaluate(() => ({ h1: document.querySelector('.top h1').textContent, page: document.querySelectorAll('.ctable tbody tr').length, panel: document.querySelectorAll('#side .drow,#side [data-dpid]').length, cur: !!document.querySelector('#side [data-go="list"][aria-current="page"]'), n: (document.querySelector('#side [data-go="list"] .n') || {}).textContent }));
  ok(lst.h1 === 'Clients' && lst.page === 7 && lst.panel === 0 && lst.cur && lst.n === '7', 'perch 16 (1): at 1720x1000 the Clients row in the panel (with its count, 7) opens the Clients page with all 7 clients, listed once: in the page, not again in the panel (as perch 10b)', lst);
  await pg.click('[data-tsort="az"]'); await pg.waitForSelector('th[aria-sort] [data-tsort="az"]'); const az = await pg.evaluate(NAMES);
  await pg.click('#stageChip'); await pg.click('#pick [data-stage="Lost"]'); const lost = await pg.evaluate(NAMES);
  await pg.click('#stageChip'); await pg.click('#pick [data-stage=""]'); const back = await pg.locator('.ctable tbody tr').count();
  const panel2 = await pg.evaluate(() => document.querySelectorAll('#side .drow,#side [data-dpid],#side [data-dsort],#side select').length);
  ok(az.length === 7 && (az.join('|') === az.slice().sort((x, y) => x.localeCompare(y)).join('|') || az.join('|') === az.slice().sort((x, y) => y.localeCompare(x)).join('|')) && lost.join('|') === 'Test Elm' && back === 7 && panel2 === 0, 'perch 16 (1): at a computer the Clients page sorts by name and its Stage sheet narrows it to Lost and back to all 7, while the panel stays the menu only (as perch 10b)', { az, lost, back, panel2 });
  await DESKOPEN16(pg, 'c3'); await pg.waitForSelector('.status');
  const prof = await pg.evaluate(() => ({ side: document.querySelectorAll('#side').length, cur: [...document.querySelectorAll('#side [aria-current]')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), rows: document.querySelectorAll('#side .drow,#side [data-dpid]').length }));
  ok(prof.side === 1 && prof.cur === 'Clients' && prof.rows === 0, 'perch 16 (1): opening a client keeps the panel as the menu, with Clients marked and no client rows (as perch 10b)', prof);
  await pg.close(); } catch (e) { ok(false, 'perch 16 (1): the desk menu checks could not run on this build: ' + String(e).slice(0, 160)); }
/* perch 11: no take-photo buttons at a computer (wide + mouse); a phone and an iPad keep them */
const CLICKS = () => { window.__clicked = []; const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { window.__clicked.push(this.id); if (this.type !== 'file') return c.call(this); }; };
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(() => { window.__a1s19 = true; }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); await pg.addInitScript(CLICKS); pg.on('pageerror', e => errs.push('nocam: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const h = await pg.evaluate(() => ({ shoot: document.querySelectorAll('#shoot').length, cam: [...document.querySelectorAll('[data-cam]')].filter(e => e.offsetParent).length, top: document.querySelectorAll('#side #dq').length, bar: document.querySelectorAll('.tabbar').length }));
  ok(h.shoot === 0 && h.cam === 0 && h.top === 1 && h.bar === 0, 'at a computer Home has no take-photo button: no bottom bar, the search in the side panel (perch 18), no camera on the client cards', h);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable');
  ok(await pg.locator('#shoot').count() === 0 && await pg.locator('.cardcam').count() === 0, 'at a computer the Clients table has no camera buttons');
  await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('.status');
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
  /* perch 16 (as perch 10a): its menu is the slide-out one, at most 300px, with no client list, held sideways and upright */
  const LIST16 = () => { const d = document.getElementById('drawer'); return d && { rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('[data-dsort],.chip').length, sel: d.querySelectorAll('select,input').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients'), mrows: d.querySelectorAll('.mrow').length, width: Math.round(d.getBoundingClientRect().width), side: document.body.classList.contains('has-side') }; };
  await pg.tap('#menuBtn'); await pg.waitForSelector('#drawer'); const across = await pg.evaluate(LIST16);
  ok(!!across && !across.side && across.rows === 0 && across.chips === 0 && across.sel === 0 && !across.lab && across.mrows >= 6 && across.width <= 300, 'perch 16 (1): a touch iPad held sideways (1194px) opens the slide-out menu, at most 300px, with no client list: no Clients heading, no chips, no stage picker, no client rows (as perch 10a)', across);
  await pg.evaluate(() => { const s = document.getElementById('scrim'); if (s) s.click(); }); await pg.setViewportSize({ width: 834, height: 1194 }); await pg.waitForTimeout(250); await pg.tap('#menuBtn'); await pg.waitForSelector('#drawer'); const upright = await pg.evaluate(LIST16);
  ok(!!upright && upright.rows === 0 && upright.chips === 0 && upright.sel === 0 && !upright.lab && upright.mrows >= 6 && upright.width <= 300, 'perch 16 (1): turned upright (834px) the iPad gets the same menu, at most 300px, with no client list (as perch 10a)', upright);
  await c2.close(); } catch (e) { ok(false, 'the iPad camera check could not run on this build: ' + String(e).slice(0, 140)); }
{ const pg = await ctx.newPage(); await pg.addInitScript(FAKE); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  const s1 = await pg.locator('#shoot').count(); await pg.click('[data-go="list"]'); await pg.waitForSelector('.card.client');
  ok(s1 === 1 && await pg.locator('#shoot').count() === 1 && await pg.locator('.card.client .cardcam').count() > 0, 'a phone keeps the camera button and the camera on each client card');
  await pg.close(); }
/* perch 12: the computer layout is its own design (Theo, 4 Dec); the phone checks above are unchanged */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(() => { window.__a1s19 = true; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk12: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const h = await pg.evaluate(() => { const r = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const m = r('#home #hclients'), c = r('#home #htodo');
    return { bar: document.querySelectorAll('.tabbar').length, top: document.querySelectorAll('#side #dq').length === 1, cols: !!m && !!c && c.left >= m.right && Math.abs(c.top - m.top) < 60, heads: [...document.querySelectorAll('#home .hsec h2')].map(e => e.textContent).join('|'), todo: (document.getElementById('htodo') || {}).innerText || '', home: document.querySelectorAll('#side .mrow[data-go="home"][aria-current="page"]').length }; });
  ok(h.bar === 0 && h.top && h.home === 1, 'at a computer there is no bottom bar: the search is in the side panel (perch 18), and Home is a row in the side menu', h);
  ok(h.cols && h.heads === 'Jump back in|Newest photos|Clients|To do' && /Test Cedar/.test(h.todo), 'Home is Jump back in, Newest photos, then Clients beside To do (perch 18; Test Cedar, in progress, has shots missing)', h);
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
  await pg.click('.ctable tbody tr:has-text("Test Alder") td:nth-child(2)'); await pg.waitForSelector('#dinfo2 .status');
  const p = await pg.evaluate(() => ({ bar: document.querySelectorAll('.tabbar').length, row: document.querySelectorAll('.chatrow').length, job: document.querySelectorAll('#jobBtn').length, det: (document.querySelector('#dinfo2 .ddet') || {}).innerText || '', facts: (document.querySelector('.facts') || {}).innerText || '', tabs: [...document.querySelectorAll('.dtabs .dtab')].map(e => e.textContent.replace(/\s+/g, ' ').trim()), call: document.querySelectorAll('.dacts #call').length, wide: document.documentElement.scrollWidth <= innerWidth }));
  ok(p.bar === 0 && p.row === 0 && p.job === 0 && p.call === 1 && /Shot list\s*0 of 14 done/.test(p.det) && /130/.test(p.facts) && /Shot list/.test(p.facts) && p.wide, 'a client page: name and buttons on top, a facts strip, and the status bar and job details (the shot list, perch 18) laid out above the photos (perch 26b; the right column before)', p);
  ok(p.tabs.length === 3 && p.tabs[0] === 'Photos 130' && p.tabs[1] === 'By shot 0 of 14' && p.tabs[2] === 'Checklists 0 of 2', 'the photos have tabs: Photos, By shot and (perch 32) Checklists', p.tabs);
  await pg.click('.dtabs [data-go="shots"]'); await pg.waitForSelector('.takeit');
  const bs = await pg.evaluate(() => { const rows = [...document.querySelectorAll('#gal .srow')]; return { n: rows.length, take: document.querySelectorAll('#gal .srow .takeit').length, up: rows.filter(r => { const b = r.querySelector('.takeit'), rr = r.getBoundingClientRect(), br = b ? b.getBoundingClientRect() : null; return !!br && b.textContent.trim() === 'Upload' && rr.right - br.right <= 20; }).length, tall: Math.max(...rows.map(r => Math.round(r.getBoundingClientRect().height))), head: (document.querySelector('#gal .sdone b') || {}).textContent || '' }; });
  ok(bs.n === 14 && bs.take === 14 && bs.up === 14 && bs.tall <= 60 && bs.head === '0 of 14 done', 'at a computer By shot is one compact row per shot with Upload on the right, under "0 of 14 done" (perch 18, deck page 8)', bs);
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
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const order = await pg.evaluate(() => { const rows = [...document.querySelectorAll('#side .mrow')], o = rows.find(x => /Sign out/.test(x.textContent)); return { first: rows.slice(0, 4).map(x => x.textContent.replace(/\d+$/, '').trim()).join('|'), list: document.querySelectorAll('#side .drow,#side [data-dpid]').length, out: !!o && o.getBoundingClientRect().bottom <= innerHeight }; });
  ok(order.first === 'Home|Clients|Messages|Recents' && order.list === 0 && order.out, 'the side panel puts Home, Clients, Messages and Recents first (perch 19), lists no clients (perch 16, as perch 10b), and Sign out stays on screen', order);
  await pg.evaluate(() => { window.__slow = 'a1'; }); await DESKOPEN16(pg, 'a1'); await DESKOPEN16(pg, 'c3');
  await pg.waitForSelector('#dinfo2 .status'); await pg.waitForTimeout(900);
  const r = await pg.evaluate(() => ({ pid: window.Perch.state.pid, h1: (document.querySelector('.dname h1') || {}).textContent, photos: window.Perch.state.photos.map(x => x.project_id).filter((v, i, a) => a.indexOf(v) === i), tiles: document.querySelectorAll('#gal .ph').length }));
  ok(r.pid === 'c3' && r.h1 === 'Test Cedar' && r.photos.join() === 'c3' && r.tiles === 1, 'clicking a second client before the first has loaded never shows the first family\'s photos under the second name', r);
  await pg.close(); } catch (e) { ok(false, 'the quick-click check could not run on this build: ' + String(e).slice(0, 160)); }
{ const sel = await page.evaluate(() => window.__calls.selects.filter(x => x.table === 'project_photos' && !x.head).map(x => x.cols));   /* perch 14: a count-only read fetches no photo */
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
  await pg.goto(pathToFileURL(file).href + '?wide'); await pg.waitForSelector('#side .mrow');
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.dlist .chips .chip');
  const cp = await pg.evaluate(() => [...document.querySelectorAll('.dlist .chips .chip')].map(b => parseFloat(getComputedStyle(b).paddingRight)));
  ok(cp.length >= 3 && cp.every(p => p >= 12), 'at a computer the Clients chips keep their padding (the selected one does not touch its edge; perch 18: Home has no chips)', cp);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable', { timeout: 5000 });
  ok(await pg.locator('.ctable tbody tr').count() >= 5, 'at a computer an admin\'s Clients row opens the client table, not the Today cards');
  await pg.close(); } catch (e) { ok(false, 'at a computer an admin\'s Clients row opens the client table (could not: ' + String(e).slice(0, 120) + ')'); }
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('ultrawide: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const uw = await pg.evaluate(() => { const m = document.querySelector('#home'), k = document.querySelector('#home .pcard'); if (!m || !k) return { missing: true }; const r = m.getBoundingClientRect(), cs = getComputedStyle(m); return { cw: Math.round(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), off: Math.round((r.left + r.right) / 2 - (340 + innerWidth) / 2), card: Math.round(k.getBoundingClientRect().width) }; });
  ok(!uw.missing && uw.cw <= 1410 && Math.abs(uw.off) <= 2 && uw.card >= 250 && uw.card <= 420, 'on a 3440-wide monitor Home is a centred middle column of at most 1400px (perch 18) and the client cards stay a sensible size', uw);
  await pg.close(); } catch (e) { ok(false, 'the 3440-wide Home check could not run: ' + String(e).slice(0, 120)); }
/* perch 13: past jobs, names and pay for admins only, Show a customer, Before and after, colour on the map, To OK */
const SEED13 = () => { try { localStorage.setItem('geo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lon: -84.171 })); localStorage.setItem('pgeo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lng: -84.171, place_id: 'test', at: Date.now() })); } catch (e) {} };
const MORE = () => { window.__more = true; };
const FLOOR = (scope) => { const bad = [], tiny = [];
  document.querySelectorAll(scope).forEach(R => {
    R.querySelectorAll('button, a, input, select, textarea').forEach(b => { if (b.closest('.gm-style')) return; const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') return; if (r.height < 44 || r.width < 44) bad.push((b.id || b.className || b.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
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
  ok(b0.past === 0 && b0.rpc === 'is_perch_admin' && b0.padmin === false && /^perch \d+ · /.test(b0.build), 'perch 13: nothing from the past jobs is read at start-up; the admin question is asked once after sign-in, and a rep is not an admin', b0);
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
  ok(/inset\(0(px)? 50% 0(px)? 0(px)?\)/.test(k0.clip) && k0.labels === 'Before · May 2026|After · May 2026' && k0.h >= 44 && k0.focus === 'cmpR' && k0.bg === 'rgb(13, 27, 42)' && k0.srcs === 'past-installs/pi1/after.jpg|past-installs/pi1/before.jpg', 'perch 13: Before and after opens dark with the two photos stacked, the top one clipped at the middle, dated labels, and a slider at least 44px', k0);
  ok(/inset\(0(px)? 48% /.test(k1) && k2.gone && k2.focus === 'pi1' && fl2.bad.length === 0 && fl2.tiny.length === 0, 'the arrow keys move the line; Esc closes it and goes back to the button', { k1, k2, fl2 });
  ok(k0.cap === 'Estate GrayFrom the supplier order' && k0.knob, 'under the photos it names the colour and where the colour came from, and a round handle sits on the line', k0);
  ok(k0.title === 'Before and after' && !src.includes(String.fromCodePoint(0x2194)), 'perch 13 review: the compare sheet is titled "Before and after" in words (no arrow character, which some phones draw as an emoji)', k0.title);
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
  await pg.click('.tabbar [data-go="home"]'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn');
  const q0 = await pg.evaluate(() => ({ trio: [...document.querySelectorAll('.trio button')].map(b => b.textContent.trim()).join('|'), inCard: !!document.querySelector('.status #showBtn'), h: Math.round(document.getElementById('showBtn').getBoundingClientRect().height) }));
  await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2);
  const q1 = await pg.evaluate(() => { const p = document.getElementById('pick'); return { chips: [...p.querySelectorAll('[data-sccol]')].map(b => b.textContent).join('|'), on: (p.querySelector('[data-sccol][aria-pressed="true"]') || {}).textContent, rows: [...p.querySelectorAll('.scrow b')].map(b => b.textContent).join('|'), line: [...p.querySelectorAll('.scrow')].map(r => r.querySelectorAll('small')[1].textContent), dir: [...p.querySelectorAll('.scdir')].map(a => { const b = a.getBoundingClientRect(); return { href: a.getAttribute('href'), w: Math.round(b.width), h: Math.round(b.height) }; }), cmp: [...p.querySelectorAll('[data-cmp]')].map(b => b.dataset.cmp + ':' + b.dataset.cust).join(), open: p.querySelectorAll('[data-past], #padBtn').length, foot: (p.querySelector('.scfoot') || {}).textContent, text: p.innerText, imgs: [...p.querySelectorAll('.scrow img')].map(i => i.getAttribute('src').split('#')[1]).join('|') }; });
  ok(q0.trio === 'Job details' && q0.inCard && q0.h >= 44, 'perch 13: a client not yet complete has Show a customer in the status card (perch 19 (6): a rep\'s trio is Job details only)', q0);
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
  await pg.addInitScript(() => { try { localStorage.removeItem('geo:1 Alder Way, Dayton, OH'); localStorage.removeItem('pgeo:1 Alder Way, Dayton, OH'); } catch (e) {} });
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
  const o0 = await pg.evaluate(() => ({ rows: [...document.querySelectorAll('.okrow b')].map(b => b.textContent).join('|'), cnt: (document.querySelector('.okh span') || {}).textContent, cur: document.querySelector('.tabbar [data-go="took"]').getAttribute('aria-current'), later: /Coming soon: spoken notes and AI guesses to OK\./.test(document.body.innerText), sec2: document.getElementById('okPast').textContent, exp: document.getElementById('okPast').getAttribute('aria-expanded'), listed: document.querySelectorAll('.took .prow').length, btns: [...document.querySelectorAll('.okrow button')].map(b => b.textContent.trim()).join('|'), line: (document.querySelector('.okrow small') || {}).textContent }));
  ok(o0.rows === 'Test Hazel' && o0.cnt === '1' && o0.cur === 'page' && o0.btns === 'Request photo|Add from library' && /8 Hazel Ct, Dayton/.test(o0.line), 'perch 13: To OK lists the jobs finished since 4 Dec with no After photo (not one finished before, not one that has one), each with Request photo (perch 23) and Add from library', o0);
  ok(/Past jobs without a finished photo · 3/.test(o0.sec2) && o0.exp === 'false' && o0.listed === 0 && !o0.later, 'the past jobs without a finished photo are counted in a closed section (perch 19 (6), after the review: the line saying spoken notes and AI guesses come later is a Preview for Theo and Joan, not shown to a rep)', o0);
  const fl4 = await pg.evaluate(FLOOR, '#app');
  ok(fl4.bad.length === 0 && fl4.tiny.length === 0, 'on To OK every control is at least 44px and no text is under 11px', fl4);
  await pg.click('#okPast'); await pg.waitForSelector('.took .prow');
  const o1 = await pg.evaluate(() => ({ ids: [...document.querySelectorAll('.took .prow')].map(b => b.dataset.past).join(), exp: document.getElementById('okPast').getAttribute('aria-expanded') }));
  await pg.click('.took .prow[data-past="pi8"]'); await pg.waitForSelector('.pfact'); const o2 = await pg.evaluate(() => ({ h1: document.querySelector('.pjob h1').textContent, fact: document.querySelector('.pfact').innerText }));
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('.took');
  ok(o1.ids === 'pi8,pi9,pi6' && o1.exp === 'true' && o2.h1 === '5 Demo Dr' && /Gutters\s+140 ft/.test(o2.fact) && /Downspouts\s+60 ft/.test(o2.fact) && await pg.evaluate(() => window.Perch.state.view) === 'took', 'opened, its rows open the past job (with the trade facts), and Back returns to To OK', { o1, o2 });
  await pg.click('[data-reqphoto="h8"]'); await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'job_messages')); await pg.waitForSelector('[data-reqphoto="h8"][disabled]');
  const o3 = await pg.evaluate(() => ({ ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row), btn: document.querySelector('[data-reqphoto="h8"]').textContent.trim() }));
  ok(o3.ins.length === 1 && o3.ins[0].project_id === 'h8' && o3.ins[0].body === 'Needs a finished photo' && Object.keys(o3.ins[0]).length === 2 && /Requested/.test(o3.btn), 'Request photo (Ask crew before perch 23) posts "Needs a finished photo" to that job\'s chat once (the database stamps who)', o3);
  await pg.click('[data-addlib="h8"]'); await pg.waitForSelector('.status');
  const o4 = await pg.evaluate(() => ({ clicked: window.__clicked.slice(), pid: window.Perch.state.pid, filt: window.Perch.state.filt, mark: (document.getElementById('marking') || {}).textContent || '', on: (document.querySelector('[data-filt][aria-pressed="true"]') || {}).textContent }));
  await pg.setInputFiles('#libIn', { name: 'done.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'project_photos'));
  const o5 = await pg.evaluate(() => window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => ({ pid: i.row.project_id, mark: i.row.stage_mark, src: i.row.source })));
  await pg.click('.top [data-back]'); await pg.waitForSelector('.took');
  const o6 = await pg.evaluate(() => ({ rows: document.querySelectorAll('.okrow').length, none: (document.querySelector('.oknone') || {}).textContent || '' }));
  ok(o4.clicked.join() === 'libIn' && o4.pid === 'h8' && o4.filt === 'after' && /Marking as After/.test(o4.mark) && /^After \d+$/.test(o4.on || ''), 'Add from library opens that client with After on and the photo library straight away', o4);
  ok(o5.length === 1 && o5[0].pid === 'h8' && o5[0].mark === 'after' && o5[0].src === 'library' && o6.rows === 0 && /After photo/.test(o6.none), 'the photo is saved marked After, and back on To OK the job has left the list', { o5, o6 });
  await pg.close(); } catch (e) { ok(false, 'perch 13 To OK checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13 admin: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#side .mrow'); await pg.waitForTimeout(200);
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
  await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#dinfo2 #showBtn');
  await pg.click('#dinfo2 #showBtn'); await pg.waitForSelector('#pick .scrow');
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
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); localStorage.setItem('pgeo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lng: -84.2, place_id: 'test', at: Date.now() })); } catch (e) {} }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r mine: ' + String(e)));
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
  await pg.addInitScript(() => { try { localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 39.75, lon: -84.19 })); localStorage.setItem('pgeo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 39.75, lng: -84.19, place_id: 'test', at: Date.now() })); } catch (e) {} });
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
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); localStorage.setItem('pgeo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lng: -84.2, place_id: 'test', at: Date.now() })); } catch (e) {} }); await pg.addInitScript(FAKE);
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
    await pw.goto(P13 + '?wide'); await pw.waitForSelector('#side .mrow'); await pw.waitForTimeout(200);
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
  ok(!!rg.sc && !!rg.past && !!rg.off && rg.sc.ring && rg.past.ring && !rg.off.ring && rg.sc.bg === 'rgb(235, 239, 245)' && rg.past.bg === 'rgb(235, 239, 245)', 'perch 13g: a pressed colour chip (perch 14: a light fill with a blue edge) gives its colour dot a light ring, so Onyx Black still shows: in Show a customer and on Past jobs; an unpressed chip keeps the plain dot', rg);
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
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g desk: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#side .mrow');
  const dk = { taps: [] };
  await T('the tap-outside check (computer)', async () => {
    await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#dinfo2 #showBtn'); await pg.click('#dinfo2 #showBtn'); await pg.waitForSelector('#pick .scrow');
    for (const pt of [[700, 30], [150, 450], [1300, 450], [700, 985]]) {
      const hit = await pg.evaluate(HIT, pt); await pg.mouse.click(pt[0], pt[1]); await pg.waitForTimeout(150);
      const o = await pg.evaluate(SCOPEN); dk.taps.push(Object.assign({ at: pt.join(','), hit }, o));
      if (!o.pick) { await pg.click('#dinfo2 #showBtn'); await pg.waitForSelector('#pick .scrow'); }
    }
    dk.chat = await pg.evaluate(() => { const c = document.getElementById('chat'); return c ? getComputedStyle(c).visibility : 'none'; });
    await pg.click('#scX'); await pg.waitForTimeout(150); dk.x = await pg.evaluate(SCOPEN);
    await pg.click('#dinfo2 #showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); dk.esc = await pg.evaluate(SCOPEN);
  });
  ok(dk.taps.length === 4 && dk.taps.every(t => t.hit === 'scrim' && t.pick && t.on && t.app === 'hidden') && dk.chat !== 'visible' && !!dk.x && !dk.x.pick && dk.x.app === 'visible' && !!dk.esc && !dk.esc.pick && dk.esc.app === 'visible', 'perch 13g: at a computer a click anywhere outside Show a customer (four points round the box) leaves it open and the page and the Team-only chat hidden; its X closes it, and so does Esc', dk);
  await T('the header check (computer)', async () => {
    await pg.evaluate(MANY); await pg.click('#dinfo2 #showBtn'); await pg.waitForSelector('#pick .scrow');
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
  await pg.goto(P13); await pg.waitForSelector('#side .mrow');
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
    await pg.goto(P13); await pg.waitForSelector('#side .mrow');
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
    await pg.setViewportSize({ width: 1400, height: 900 }); await pg.waitForTimeout(500); await pg.goto(P13); await pg.waitForSelector('#side .mrow'); mg.desk = await pg.evaluate(MENUG, '#side');
  });
  const good = m => !!m && !!m.Work && !m['Show off'] && m.Work.slice(-3).join('|') === 'To OK|Past jobs|CompanyCam jobs' && Object.values(m).flat().filter(x => x === 'Past jobs').length === 1;
  ok(good(mg.phone) && good(mg.desk), 'perch 13g: the menu files Past jobs (a staff screen with every photo) under Work right after To OK; perch 19 (6): a rep has no Show off (Showcase is a Preview for Theo and Joan): on a phone and at a computer', mg);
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
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload desk: ' + String(e)));
  const rd = {};
  await T('the reload check (computer, admin)', async () => {
    await pg.goto(P13 + '?wide=1'); await pg.waitForSelector('#side .mrow');
    await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#dinfo2 #showBtn'); await pg.click('#dinfo2 #showBtn'); await pg.waitForSelector('#pick .scrow'); rd.u0 = await pg.evaluate(() => location.href);
    await pg.evaluate(() => sessionStorage.setItem('p13gwatch', '1'));
    await pg.reload(); await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || (document.querySelector('#side .mrow') && !document.body.classList.contains('scs-on')));
    await pg.waitForTimeout(400); rd.after = await pg.evaluate(RLST); rd.admin = await pg.evaluate(() => window.Perch.state.padmin === true);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(500); rd.esc = await pg.evaluate(RLST);
  });
  ok(!!rd.after && rd.admin && rd.after.pick && rd.after.on && rd.after.app === 'hidden' && rd.after.side === 'hidden' && rd.after.chat !== 'visible' && rd.after.rows > 0 && rd.after.url === rd.u0 && rd.after.pid === 'a1' && CLEAN(rd.after) && !!rd.esc && !rd.esc.pick && rd.esc.app === 'visible' && rd.esc.side === 'visible' && rd.esc.chat !== 'hidden' && !/perchShow/.test(rd.esc.st),
    'perch 13g: at a computer (an admin) a reload while Show a customer is open comes back to it with the page, the side menu and the Team-only chat hidden from the first frame; Esc then closes it', rd);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the computer reload check could not run on this build: ' + String(e).slice(0, 200)); }
/* ---- perch 14 (5 Dec 2026): Perch's colours (Theo's pick), and what was still broken. The gate's own sample clients only ---- */
const P14 = pathToFileURL(file).href;
const ROUTE14 = (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); };
const WAITF = (pg, fn, arg, ms) => pg.waitForFunction(fn, arg, { timeout: ms || 3000 }).then(() => true, () => false);
const PG14 = async (c, flags, extra, tag) => { const pg = await c.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(f => { Object.assign(window, f); }, flags || {}); await pg.addInitScript(FAKE); for (const x of extra || []) await pg.addInitScript(x); pg.on('pageerror', e => errs.push((tag || 'p14') + ': ' + String(e))); return pg; };
const LD = {};
/* one page per check: flags for the fake database, init scripts, the steps; a build that cannot do a step reports red */
const RUN = async (key, flags, extra, fn, c, size) => { LD[key] = {}; try { const pg = await PG14(c || ctx, flags, extra, 'p14 ' + key); if (size) await pg.setViewportSize(size); await T('perch 14: ' + key, async () => { await fn(pg, LD[key]); }); await pg.close(); } catch (e) { ok(false, 'perch 14: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } };
const DESK = { width: 1720, height: 1000 }, WIDE = { width: 3440, height: 1440 };
const IPAD14 = async () => { const c = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true }); await c.route('**/*', ROUTE14); return c; };
/* every text on its own background, 4.5:1 or more (WCAG's formula; a half-clear background is laid over the ones under
   it; the element's and its parents' opacity fade the text; text over a photo or a gradient is skipped), and every
   Soon tag: 4.5:1 or more, 11.5px or more, not faded */
const CONTRAST = (scope) => {
  const parse = s => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const mix = (t, b) => [0, 1, 2].map(i => t[i] * t[3] + b[i] * (1 - t[3])).concat(1);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const back = el => { const ls = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const c = parse(cs.backgroundColor); if (c && c[3] > 0) { ls.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255, 1]; for (let i = ls.length - 1; i >= 0; i--) b = mix(ls[i], b); return b; };
  const opa = el => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; };
  const rgb = c => 'rgb(' + c.slice(0, 3).map(Math.round).join(', ') + ')';
  const low = [], soon = []; let n = 0;
  document.querySelectorAll(scope).forEach(R => [R, ...R.querySelectorAll('*')].forEach(e => {
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || e.closest('[aria-hidden="true"], svg, option, .leaflet-control-attribution, .gm-style')) return;
    const o = opa(e); if (!o) return;
    if (e.classList.contains('soon')) { const a = getComputedStyle(e, '::after'); if (a.content && a.content !== 'none') { const bb = back(e), fg = parse(a.color), bg = parse(a.backgroundColor); if (bb && fg && bg) { const base = mix([bg[0], bg[1], bg[2], bg[3] * o], bb), k = ratio(mix([fg[0], fg[1], fg[2], fg[3] * o], base), base); soon.push({ t: e.textContent.trim().slice(0, 24), k: +k.toFixed(2), fs: parseFloat(a.fontSize), op: +o.toFixed(2), bg: a.backgroundColor }); } } }
    if (![...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) || e.matches(':disabled')) return;
    const bg = back(e), fg = parse(cs.color); if (!bg || !fg) return;
    const k = ratio(mix([fg[0], fg[1], fg[2], fg[3] * o], bg), bg); n++;
    if (k < 4.5) low.push({ t: e.textContent.trim().slice(0, 28), el: (e.id ? '#' + e.id : String(e.className || e.tagName)).slice(0, 28), fg: cs.color, bg: rgb(bg), op: +o.toFixed(2), k: +k.toFixed(2) });
  }));
  return { n, low, soon, soonBad: soon.filter(s => s.k < 4.5 || s.fs < 11.5 || s.op < 1) };
};
const ACC = () => ({ n: 0, empty: [], low: {}, soon: {}, soonN: 0, tap: {}, tiny: {}, err: [] });
const SWEEP = async (pg, a, name, scope, taps) => { try { await pg.waitForTimeout(120); const c = await pg.evaluate(CONTRAST, scope); a.n++; if (!c.n) a.empty.push(name); if (c.low.length) a.low[name] = c.low.slice(0, 6); if (c.soonBad.length) a.soon[name] = c.soonBad.slice(0, 4); a.soonN += c.soon.length;
  const f = await pg.evaluate(FLOOR, scope); if (taps && f.bad.length) a.tap[name] = f.bad.slice(0, 8); if (f.tiny.length) a.tiny[name] = f.tiny.slice(0, 8); } catch (e) { a.err.push(name + ': ' + String(e).slice(0, 90)); } };
const CLEANC = a => a.n > 0 && !a.empty.length && !Object.keys(a.low).length && !Object.keys(a.soon).length && !a.err.length;
const SWD = a => ({ screens: a.n, empty: a.empty, low: a.low, soon: a.soon, soonTags: a.soonN, err: a.err });
const sw = { phone: ACC(), ipad: ACC(), desk: ACC(), wide: ACC() };
const PHONE_SCREENS = 'Home, the menu, the camera chooser, Clients, a client, a toast, Job details, the photo viewer, Gallery, Team chat, Show a customer, Before and after, a lost client, Map, To OK, Past jobs, a past job, Recents, sign-in';
await RUN('the phone screens', { __more: true, __zoomUi: true }, [FAKE_L, SEED13], async (pg) => { const a = sw.phone, S_ = (nm, sc, t) => SWEEP(pg, a, nm, sc, t !== false);
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app');
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer .mrow'); await WAITF(pg, () => /^\d+$/.test(((document.querySelector('#drawer .mrow[data-go="past"] .n') || {}).textContent) || '')); await S_('menu', '#drawer');
  await pg.evaluate(() => document.getElementById('scrim').click()); await pg.waitForFunction(() => !document.getElementById('drawer'));
  await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await S_('camera chooser', '#pick'); await pg.evaluate(() => document.getElementById('scrim').click()); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#seeAll'); await pg.waitForSelector('.card.client'); await S_('Clients', '#app');
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await S_('a client', '#app');
  await pg.evaluate(() => document.getElementById('callBar').click()); await pg.waitForSelector('#toast:not([hidden])'); await S_('a toast', '#toast', false);
  await pg.click('#jobBtn'); await pg.waitForSelector('#pick'); await S_('Job details', '#pick'); await pg.click('#jobClose'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#gal .ph >> nth=1'); await pg.waitForSelector('#viewer .stamp'); await S_('the photo viewer', '#viewer'); await pg.click('#vClose');
  await pg.click('[data-go="gallery"]'); await pg.waitForSelector('.seg'); await S_('Gallery', '#app');
  await pg.click('.top [data-go="profile"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .cmsg'); await S_('Team chat', '#app');
  await pg.click('[data-go="profile"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await S_('Show a customer', '#pick');
  await pg.click('#pick [data-cmp]'); await pg.waitForSelector('#cmp .cmpcap'); await S_('Before and after', '#cmp');
  await pg.click('#cmpX'); await pg.waitForFunction(() => !document.getElementById('cmp')); await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.goto(P14 + '?p=e5'); await pg.waitForSelector('.bar.off'); await S_('a lost client', '#app');
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''));
  await pg.evaluate(() => { const m = window.__L.markers.find(x => x.h.click); if (m) m.fire('click'); }); await pg.waitForSelector('.mapcard'); await S_('Map', '#app');
  await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('#okPast'); await S_('To OK', '#app');
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#pjstrip img'); await S_('a past job', '#app');
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow'); await pg.click('.tabbar [data-go="home"]'); await pg.waitForSelector('#home .hsec [data-go="recents"]');
  await pg.click('#home .hsec [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .card')); await S_('Recents', '#app');
});
await RUN('the sign-in screen', { __signedOut: true }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#si'); await pg.fill('#siEmail', 'rep@cardinal.test'); await pg.fill('#siPass', 'x'); await pg.click('#si .primary'); await WAITF(pg, () => !!(document.getElementById('siMsg') || {}).textContent);
  await SWEEP(pg, sw.phone, 'sign-in', '#app', true);
  Object.assign(o, await pg.evaluate(() => { const b = getComputedStyle(document.querySelector('#si .primary')), m = getComputedStyle(document.getElementById('siMsg')); return { btn: b.backgroundColor + ' / ' + b.color, msg: m.color }; }));
});
{ let c2 = null; try { c2 = await IPAD14(); } catch (e) {} if (c2) { await RUN('the iPad screens', {}, [SEED13], async (pg) => { const a = sw.ipad, S_ = (nm, sc) => SWEEP(pg, a, nm, sc, true);
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app');
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await S_('a client', '#app');
  await pg.click('#gal .ph >> nth=1'); await pg.waitForSelector('#viewer .stamp'); await S_('the photo viewer', '#viewer'); await pg.click('#vClose');
  await pg.click('[data-go="gallery"]'); await pg.waitForSelector('.seg'); await S_('Gallery', '#app'); await pg.click('.top [data-go="profile"]'); await pg.waitForSelector('#showBtn');
  await pg.click('#showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await S_('Show a customer', '#pick'); await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer .mrow'); await S_('menu', '#drawer'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
}, c2); await c2.close(); } }
await RUN('the computer screens', {}, [SEED13], async (pg) => { const a = sw.desk, S_ = (nm, sc) => SWEEP(pg, a, nm, sc, false);
  await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app, #side');
  await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#gal .ph'); await pg.click('#chatBtn'); await pg.waitForSelector('#chat .cmsg'); await S_('a client', '#app, #side, #chat'); await pg.keyboard.press('Escape');   /* perch 26b: the chat is a pop-up */
  await pg.click('#gal .ph >> nth=1'); await pg.waitForSelector('#viewer .vside'); await S_('the photo viewer', '#viewer'); await pg.click('#vClose'); await pg.waitForFunction(() => !document.getElementById('viewer'));
  await pg.click('#dinfo2 #showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await S_('Show a customer', '#pick'); await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable'); await S_('Clients', '#app');
  await pg.click('#side [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#pjstrip img'); await S_('a past job', '#app');
  await pg.click('#side [data-go="took"]'); await pg.waitForSelector('.took'); await S_('To OK', '#app');
}, ctx, DESK);
await RUN('the 3440-wide screens', {}, [SEED13], async (pg) => { const a = sw.wide, S_ = (nm, sc) => SWEEP(pg, a, nm, sc, false);
  await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app, #side');
  await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#gal .ph'); await pg.click('#chatBtn'); await pg.waitForSelector('#chat .cmsg'); await S_('a client', '#app, #side, #chat'); await pg.keyboard.press('Escape');   /* perch 26b: the chat is a pop-up */
  await pg.click('#side [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
}, ctx, WIDE);
ok(CLEANC(sw.phone) && sw.phone.n >= 19 && sw.phone.soonN === 0, 'perch 14 (1, 6): on a phone every text on every screen (' + PHONE_SCREENS + ') is 4.5:1 or more on its background (perch 19 (6): a rep sees no Preview tag at all)', SWD(sw.phone));
ok(sw.phone.n >= 19 && !Object.keys(sw.phone.tap).length && !Object.keys(sw.phone.tiny).length && !sw.phone.err.length, 'perch 14 (5): on a phone every control on those screens is 44px or more both ways, and no text is under 11px', { tap: sw.phone.tap, tiny: sw.phone.tiny, err: sw.phone.err });
ok(CLEANC(sw.ipad) && sw.ipad.n >= 7, 'perch 14 (1): on an iPad (1194 wide, touch) every text is 4.5:1 or more (perch 19 (6): a rep sees no Preview tag) (Home, a client, the photo viewer, Gallery, Show a customer, the menu, Past jobs)', SWD(sw.ipad));
ok(sw.ipad.n >= 7 && !Object.keys(sw.ipad.tap).length && !Object.keys(sw.ipad.tiny).length && !sw.ipad.err.length, 'perch 14 (5): on an iPad every control on those screens is 44px or more, and no text is under 11px', { tap: sw.ipad.tap, tiny: sw.ipad.tiny, err: sw.ipad.err });
ok(CLEANC(sw.desk) && sw.desk.n >= 8 && !Object.keys(sw.desk.tiny).length, 'perch 14 (1, 5): at a computer (1720 wide) every text is 4.5:1 or more (perch 19 (6): a rep sees no Preview tag), and no text is under 11px (Home, a client with the side panel and the chat, the photo viewer, Show a customer, Clients, Past jobs, a past job, To OK)', Object.assign(SWD(sw.desk), { tiny: sw.desk.tiny }));
ok(CLEANC(sw.wide) && sw.wide.n >= 3 && !Object.keys(sw.wide.tiny).length, 'perch 14 (1, 5): on a 3440-wide monitor every text is 4.5:1 or more and no text is under 11px (Home, a client, Past jobs)', Object.assign(SWD(sw.wide), { tiny: sw.wide.tiny }));

/* 1. the palette, the theme colour and the manifest, the main buttons, the pressed chip, Call and Text, the badges */
const PRI = 'rgb(9, 103, 210) / rgb(255, 255, 255)', NAVY = 'rgb(25, 45, 67)';
await RUN('the colours (phone)', {}, [], async (pg, k) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!document.querySelector('#hupd .rec'));
  k.pal = await pg.evaluate(() => { const r = getComputedStyle(document.documentElement), g = v => r.getPropertyValue(v).trim().toUpperCase(), cs = s => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
    const chip = cs('#home [data-hsort][aria-pressed="true"]'), shoot = cs('#shoot'), all = cs('#home .hsec [data-go="recents"]'), tab = cs('.tabbar [aria-current="page"]'), card = cs('.card') || cs('.pcard');
    return { navy: g('--navy'), ink: g('--ink'), page: g('--page'), fill: g('--bg'), primary: g('--primary'), muted: g('--muted'), red: g('--red'), yellow: g('--yellow'), body: getComputedStyle(document.body).color, bodyBg: getComputedStyle(document.body).backgroundColor, meta: (document.querySelector('meta[name="theme-color"]') || {}).content, radius: card ? card.borderTopLeftRadius : '', font: getComputedStyle(document.body).fontFamily,
      chip: chip ? [chip.backgroundColor, chip.color, chip.borderTopColor].join(' / ') : '', shoot: shoot ? [shoot.backgroundColor, shoot.color].join(' / ') : '', all: all ? all.color : '', tab: tab ? tab.color : '' }; });
  await pg.click('#seeAll'); await pg.waitForSelector('.card.client .cardcam');
  k.cardcam = await pg.evaluate(() => { const s = getComputedStyle(document.querySelector('.card.client .cardcam')); return [s.backgroundColor, s.color].join(' / '); });
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  k.acts = await pg.evaluate(() => [...document.querySelectorAll('.acts .act4')].map(b => { const o = b.querySelector('.o'); return b.textContent.trim() + ': ' + (o ? getComputedStyle(o).backgroundColor : ''); }).join('|'));
  k.badge = await pg.evaluate(() => { const c = document.getElementById('chatcount'), s = c ? getComputedStyle(c) : null; return s ? { t: c.textContent, bg: s.backgroundColor, fg: s.color } : null; });
  await pg.click('.chatrow'); await pg.waitForSelector('#chatgo'); k.send = await pg.evaluate(() => { const s = getComputedStyle(document.getElementById('chatgo')); return [s.backgroundColor, s.color].join(' / '); });
});
const K1 = LD['the colours (phone)'] || {}, SI = LD['the sign-in screen'] || {};
const MAN = (() => { try { return JSON.parse(fs.readFileSync(path.join(path.dirname(file), 'manifest.json'), 'utf8')); } catch (e) { return { err: String(e).slice(0, 80) }; } })();
ok(!!K1.pal && K1.pal.navy === '#192D43' && K1.pal.ink === '#142334' && K1.pal.page === '#F5F7FA' && K1.pal.fill === '#EBEFF5' && K1.pal.primary === '#0967D2' && K1.pal.muted === '#4D5A68' && K1.pal.red === '#EF4E4E' && K1.pal.yellow === '#FFD000' && K1.pal.body === 'rgb(20, 35, 52)' && K1.pal.bodyBg === 'rgb(245, 247, 250)' && K1.pal.radius === '8px' && /Figtree/.test(K1.pal.font), 'perch 14 (1): the page runs on Perch\'s palette, Theo\'s pick (navy, ink text, a light page and fill, blue, muted grey, a yellow and red), with 8px corners and the Figtree font', K1.pal);
ok(!!K1.pal && K1.pal.meta === '#192D43' && MAN.theme_color === '#192D43' && MAN.background_color === '#F5F7FA' && Array.isArray(MAN.icons) && MAN.icons.length > 0, 'perch 14 (1): the theme colour (the phone\'s status bar) is the navy and the app manifest matches (navy theme, light background, the icons unchanged)', { meta: K1.pal && K1.pal.meta, theme: MAN.theme_color, bg: MAN.background_color, icons: (MAN.icons || []).length });
ok(!!K1.pal && K1.pal.shoot === PRI && K1.cardcam === PRI && K1.send === PRI && SI.btn === PRI && K1.pal.all === 'rgb(9, 103, 210)' && K1.pal.tab === 'rgb(9, 103, 210)' && SI.msg === 'rgb(207, 17, 36)', 'perch 14 (1): the main buttons (Take photo on the bar and on each client card, Send in the chat, Sign in) are blue with white text; links and the tab you are on are blue; an error line is the dark red', { k: K1, si: SI });
ok(!!K1.pal && K1.pal.chip === 'rgb(235, 239, 245) / rgb(25, 45, 67) / rgb(9, 103, 210)', 'perch 14 (1): a pressed chip is the light fill with navy text and a blue edge', K1.pal && K1.pal.chip);
ok(K1.acts === 'Call: rgb(25, 45, 67)|Text: rgb(25, 45, 67)|Directions: rgb(255, 255, 255)' && !!K1.badge && K1.badge.bg === 'rgb(235, 239, 245)' && K1.badge.fg === 'rgb(77, 90, 104)' && K1.badge.t === '2', 'perch 14 (1): Call is dark navy (never red; perch 19: Text is a Preview for Theo and Joan only); the chat count with every note read is the number in grey (perch 19 (4), after the review: red only for notes from others not read yet)', { acts: K1.acts, badge: K1.badge });
{ const OLD = ['#2C3742', '#F3F1EC', '#FAF9F5', '#1E2328', '#5B646E', '#E7E3DB', '#2F6FB3', '#E0A400', '#D9D5CC', '#C9A227', '#F5B301', '#8A1F1F', '#0B0D0F', '#3A4754', '#C4BDB1', '#2A2F35', '#EAF0F6', 'rgba(30,35,40', 'rgba(17,20,23', 'rgba(11,13,15', 'rgba(44,55,66'], hit = OLD.filter(h => src.toUpperCase().includes(h.toUpperCase()));
  ok(hit.length === 0, 'perch 14 (1): no colour of the old palette is left anywhere in the file (styles, inline styles, map pins, drawings)', hit); }
await RUN('the colours (computer)', { __more: true }, [], async (pg, k) => {
  await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#dinfo2 .status'); await pg.waitForSelector('#gal .ph'); await pg.click('#chatBtn'); await pg.waitForSelector('#chat .chathead');   /* perch 26b */
  Object.assign(k, await pg.evaluate(() => { const cs = s => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; }, side = cs('#side'), cur = cs('#side .mrow[aria-current="page"]'), sm = cs('#side .who small'), lab = cs('#side .lab'), up = cs('#upBtn'), call = cs('#call'), okn = cs('#side .mrow[data-go="took"] .n');
    return { side: side ? side.backgroundColor : '', cur: cur ? cur.backgroundColor : '', edge: cur ? cur.boxShadow : '', small: sm ? sm.color : '', lab: lab ? lab.color : '', up: up ? [up.backgroundColor, up.color].join(' / ') : '', call: call ? [call.backgroundColor, call.color].join(' / ') : '', okn: okn ? [okn.backgroundColor, okn.color].join(' / ') : '', head: ((document.querySelector('#chat .chathead') || {}).textContent || '').replace(/\s+/g, ' ').trim() }; }));
}, ctx, DESK);
{ const k = LD['the colours (computer)'] || {};
  ok(k.side === NAVY && /^rgba\(12, 232, 214, 0\.(1[2-9]|2)\d*\)$/.test(k.cur || '') && /rgb\(12, 232, 214\)/.test(k.edge || '') && k.small === 'rgb(180, 192, 205)' && k.lab === 'rgb(180, 192, 205)' && k.up === PRI && k.call === NAVY + ' / rgb(255, 255, 255)' && k.okn === 'rgb(207, 17, 36) / rgb(255, 255, 255)', 'perch 14 (1): at a computer the side panel is navy with light text, the page open (Clients, with a client open; perch 16) is marked with a teal tint, the To OK count is a red badge; Upload is blue and Call navy', k); }

/* 2. the filters read the whole job */
await RUN('the filters (phone)', { __marks: true }, [], async (pg, o) => {
  const chips = () => pg.evaluate(() => [...document.querySelectorAll('[data-filt]')].map(b => b.textContent.trim()).join('|'));
  const nph = () => pg.evaluate(() => ({ n: document.querySelectorAll('#gal .ph').length, more: ((document.getElementById('earlier') || {}).textContent || ''), text: ((document.getElementById('gal') || {}).innerText || '').slice(0, 120) }));
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); o.chips = await chips();
  await pg.click('[data-filt="before"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50); o.b1 = await nph();
  if (o.b1.more) { await pg.click('#earlier'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 60); } o.b2 = await nph();
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer'); o.head = await pg.evaluate(() => (document.querySelector('#viewer .shead b') || {}).textContent); await pg.click('#vClose');
  await pg.click('[data-filt="after"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 3); o.a = await nph();
  await pg.click('[data-filt="build"]'); await WAITF(pg, () => /No photos marked Build yet/.test((document.getElementById('gal') || {}).textContent || '')); o.bu = await nph();
  o.heads = await pg.evaluate(() => window.__calls.selects.filter(x => x.table === 'project_photos' && x.head).length);
});
await RUN('the filters (computer)', { __marks: true }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#gal .ph');
  o.chips = await pg.evaluate(() => [...document.querySelectorAll('[data-filt]')].map(b => b.textContent.trim()).join('|'));
  await pg.click('[data-filt="after"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 3); o.n = await pg.evaluate(() => document.querySelectorAll('#gal .ph').length);
  if (o.n) { await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vside'); o.head = await pg.evaluate(() => (document.querySelector('#viewer .shead b') || {}).textContent); }
}, ctx, DESK);
{ const f = LD['the filters (phone)'] || {}, d = LD['the filters (computer)'] || {};
  ok(f.chips === 'All 130|Before 60|Build 0|After 3|Insp. 0' && f.heads >= 3, 'perch 14 (2): each photo filter chip shows its count for the whole job (a count-only read), e.g. "Before 60"', { chips: f.chips, heads: f.heads });
  ok(!!f.b1 && f.b1.n === 50 && /^Show 10 earlier photos/.test(f.b1.more) && !!f.b2 && f.b2.n === 60 && !f.b2.more && f.head === '1 of 60', 'perch 14 (2): Before reads the whole job from the database, 50 at a time with "Show earlier", and the viewer counts within it ("1 of 60")', { b1: f.b1, b2: f.b2, head: f.head });
  ok(!!f.a && f.a.n === 3 && !/No photos marked/.test(f.a.text) && !!f.bu && f.bu.n === 0 && /No photos marked Build yet/.test(f.bu.text), 'perch 14 (2): After shows its 3 photos though none is among the newest 50 (never "No photos marked After yet" when some exist); Build, which has none, says so', { a: f.a, bu: f.bu });
  ok(d.chips === 'All 130|Before 60|Build 0|After 3|Insp. 0' && d.n === 3 && d.head === '1 of 3', 'perch 14 (2): at a computer the same: the chips carry the counts, After shows its 3 photos and the viewer reads "1 of 3"', d); }

/* 3. no screen sticks on "Loading…": a failed load, or one slower than the limit (0.6 s here, about 10 s in use), shows
   a plain line with Retry; Retry works; a load that arrives later replaces the line */
const FAST = { PERCH_LOAD_MS: 600 };
await RUN('Updates fail', { __fail: { recents: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.line = await WAITF(pg, () => !!document.querySelector('#hupd .lfail [data-retry="recents"]')); o.text = await pg.evaluate(() => ((document.getElementById('hupd') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#hupd [data-retry]'); o.back = await WAITF(pg, () => !!document.querySelector('#hupd .rec') && !document.querySelector('#hupd .lfail')); }
});
await RUN('Recents fail', { __fail: { recents: 2 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .hsec [data-go="recents"]'); await pg.waitForTimeout(300); await pg.click('#home .hsec [data-go="recents"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#rec .lfail [data-retry="recents"]')); o.text = await pg.evaluate(() => ((document.getElementById('rec') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#rec [data-retry]'); o.back = await WAITF(pg, () => !!document.querySelector('#rec .card') && !document.querySelector('#rec .lfail')); }
});
await RUN('Updates slow', Object.assign({ __hang: { recents: 1800 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.line = await WAITF(pg, () => !!document.querySelector('#hupd .lfail'), null, 1500); o.later = await WAITF(pg, () => !!document.querySelector('#hupd .rec') && !document.querySelector('#hupd .lfail'), null, 4000);
});
await RUN('clients fail', { __fail: { clients: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="clients"]')); o.text = await pg.evaluate(() => ((document.getElementById('app') || {}).innerText || '').trim().slice(0, 120));
  if (o.line) { await pg.click('#app [data-retry]'); o.back = await WAITF(pg, () => !!document.querySelector('#home .pcard')); }
});
await RUN('clients slow', Object.assign({ __hang: { clients: 1500 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="clients"]'), null, 1300); o.later = await WAITF(pg, () => !!document.querySelector('#home .pcard') && !document.querySelector('.lfail'), null, 4000);
});
await RUN('photos fail', { __fail: { photos: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#gal .lfail [data-retry="photos"]')); o.text = await pg.evaluate(() => ((document.getElementById('gal') || {}).innerText || '').trim());
  const NUMS = () => pg.evaluate(() => ({ all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim(), head: ((document.querySelector('.ghead h2') || {}).textContent || '').trim() }));
  o.nums = await NUMS();
  if (o.line) { await pg.click('#gal [data-retry]'); o.back = await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50); o.after = await NUMS(); }
});
await RUN('photos slow', Object.assign({ __hang: { photos: 1800 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]');
  o.line = await WAITF(pg, () => /Test Alder/.test((document.querySelector('h1') || {}).textContent || '') && !!document.querySelector('#gal .lfail'), null, 1500); o.later = await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50 && !document.querySelector('.lfail'), null, 4000);
});
await RUN('chat fail', { __fail: { chat: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  o.row = await pg.evaluate(() => { const c = document.getElementById('chatcount'); return c ? c.textContent + '/' + getComputedStyle(c).display : null; }); await pg.click('.chatrow');
  o.line = await WAITF(pg, () => !!document.querySelector('#chatlist .lfail [data-retry="chat"]')); o.text = await pg.evaluate(() => ((document.getElementById('chatlist') || {}).innerText || '').trim()); o.foot = await pg.evaluate(() => { const f = document.getElementById('chatfoot'); return f ? f.hidden : null; });
  if (o.line) { o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .lfail') && !document.getElementById('chatfoot').hidden, null, 6000); }   /* perch 19 (1): by itself */
});
await RUN('past jobs slow', Object.assign({ __hang: { past: 1800 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="past"]'), null, 1500); o.later = await WAITF(pg, () => document.querySelectorAll('#plist .prow').length === 10 && !document.querySelector('.lfail'), null, 4000);
});
await RUN('past jobs fail', { __fail: { past: 2 } }, [], async (pg, o) => {
  /* the menu reads the count first (it fails); opening Past jobs reads again, and that read fails too */
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await WAITF(pg, () => !!window.Perch.state.pastErr); await pg.click('#drawer [data-go="past"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="past"]')); o.text = await pg.evaluate(() => ((document.querySelector('#app .lfail') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#app [data-retry="past"]'); o.back = await WAITF(pg, () => document.querySelectorAll('#plist .prow').length === 10); }
});
await RUN('Show a customer fail', { __fail: { past: 2 } }, [SEED13], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.waitForTimeout(300); await pg.click('#showBtn');
  o.line = await WAITF(pg, () => !!document.querySelector('#pick .lfail [data-retry="show"]')); o.text = await pg.evaluate(() => ((document.querySelector('#pick .lfail') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#pick [data-retry]'); o.back = await WAITF(pg, () => document.querySelectorAll('#pick .scrow').length > 0 && !!document.querySelector('#pick.scs')); }
});
await RUN('admin card fail', {}, [], async (pg, o) => {
  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#side .mrow'); await pg.click('#side [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]'); await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  await pg.evaluate(() => { window.__fail = { priv: 1 }; }); await pg.click('#padBtn');
  o.line = await WAITF(pg, () => !!document.querySelector('#padBox .lfail [data-retry="pad"]')); o.text = await pg.evaluate(() => ((document.getElementById('padBox') || {}).innerText || '').trim().slice(0, 80));
  if (o.line) { await pg.click('#padBox [data-retry]'); o.back = await WAITF(pg, () => /Sample Crew/.test((document.getElementById('padBox') || {}).innerText || '')); }
}, ctx, DESK);
await RUN('map fails', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]');
  o.lib = await WAITF(pg, () => !!document.querySelector('#mapnote [data-retry="map"]') && /could not load/.test(document.getElementById('mapnote').textContent));
});
await RUN('finished roofs fail', {}, [FAKE_L], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1);
  await pg.evaluate(() => { window.__fail = { past: 1 }; }); await pg.click('[data-mshow="done"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#mapnote [data-retry="past"]'));
  if (o.line) { await pg.click('#mapnote [data-retry]'); o.back = await WAITF(pg, () => document.getElementById('mapcount').textContent === '6 of 7'); }
});
{ const L = k => LD[k] || {};
  ok(L('Updates fail').line && /^Couldn’t load Recents\.\s*Retry$/.test(L('Updates fail').text || '') && L('Updates fail').back && L('Recents fail').line && /^Couldn’t load Recents\./.test(L('Recents fail').text || '') && L('Recents fail').back, 'perch 14 (3): when the newest photos cannot load, Recents on Home and the Recents page say so with Retry (not "No photos yet"), and Retry brings them (perch 19 (9): Home\'s Updates is Recents)', { u: L('Updates fail'), r: L('Recents fail') });
  ok(L('Updates slow').line && L('Updates slow').later, 'perch 14 (3): when Recents on Home take longer than the limit the line says so with Retry, and the photos replace it when they come', L('Updates slow'));
  ok(L('clients fail').line && /^Couldn’t load the clients\./.test(L('clients fail').text || '') && L('clients fail').back && L('clients slow').line && L('clients slow').later, 'perch 14 (3): when the client list fails or is slow the page says so with Retry (not the sign-in screen); Retry, or the list arriving late, opens Home', { f: L('clients fail'), s: L('clients slow') });
  ok(L('photos fail').line && /^Couldn’t load the photos\./.test(L('photos fail').text || '') && !!L('photos fail').nums && L('photos fail').nums.all === 'All' && L('photos fail').nums.head === 'Photos' && L('photos fail').back && !!L('photos fail').after && L('photos fail').after.all === 'All 130' && L('photos fail').after.head === 'Photos 130' && L('photos slow').line && L('photos slow').later, 'perch 14 (3): a client\'s photos that fail, or are slow, leave the client page open with a Retry line where the photos go (and no photo count of 0 that is not known); Retry, or the photos arriving late, fills it', { f: L('photos fail'), s: L('photos slow') });
  ok(L('chat fail').line && /^Can’t reach chat\. Retrying…/.test(L('chat fail').text || '') && L('chat fail').foot === false && L('chat fail').back, 'perch 14 (3), perch 19 (1): a Team chat that fails to load says "Can’t reach chat. Retrying…" (not "not switched on"), keeps the box to type in, and reads again by itself with no tap', L('chat fail'));
  ok(L('past jobs slow').line && L('past jobs slow').later && L('past jobs fail').line && L('past jobs fail').back, 'perch 14 (3): Past jobs that fail or are slow say so with Retry; Retry, or the list arriving late, shows them', { s: L('past jobs slow'), f: L('past jobs fail') });
  ok(L('Show a customer fail').line && L('Show a customer fail').back && L('admin card fail').line && L('admin card fail').back && L('map fails').lib && L('finished roofs fail').line && L('finished roofs fail').back, 'perch 14 (3): Show a customer, the admin card and the map (its library, the finished roofs) say so with Retry when a load fails, and Retry works', { sc: L('Show a customer fail'), pad: L('admin card fail'), map: L('map fails'), roofs: L('finished roofs fail') }); }

/* 4. a phone number typed any way finds its client */
await RUN('search', {}, [], async (pg, o) => {
  const ids = () => pg.evaluate(() => [...document.querySelectorAll('#rows [data-pid]')].map(e => e.dataset.pid).filter((v, i, a) => a.indexOf(v) === i).join());
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.fill('#hq', '937.555.0101'); await pg.waitForSelector('#rows'); await pg.waitForTimeout(60); o.home = await ids();
  for (const q of ['(937) 555 0101', '937-555-0101', '9375550101', '1-937-555-0101', '+1 937 555 0101', '+1 937', '+1 (937) 555', '1 937 555', '555-0101', '555', 'alder', '2 Birch']) { await pg.fill('#q', q); await pg.waitForTimeout(60); o[q] = await ids(); }
  await pg.fill('#q', ''); await pg.click('.tabbar [data-go="home"]'); await pg.waitForSelector('#shoot'); await pg.click('#shoot'); await pg.waitForSelector('#chq'); await pg.fill('#chq', '937 555-0101'); await pg.waitForTimeout(60);
  o.chooser = await pg.evaluate(() => [...document.querySelectorAll('#chrows [data-choose]')].map(b => b.dataset.choose).join());
});
await RUN('search at a computer', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await pg.fill('#dq', '(937) 555.0101'); await WAITF(pg, () => !!document.querySelector('.ctable')); await pg.waitForTimeout(80);
  o.rows = await pg.evaluate(() => [...document.querySelectorAll('.ctable tbody tr')].map(r => /Test Alder/.test(r.innerText) ? 'Test Alder' : r.innerText.replace(/\s+/g, ' ').trim().slice(0, 24)).join('|'));
}, ctx, DESK);
{ const s = LD['search'] || {}, d = LD['search at a computer'] || {}, PH = ['(937) 555 0101', '937-555-0101', '9375550101', '1-937-555-0101', '+1 937 555 0101', '+1 937', '+1 (937) 555', '1 937 555', '555-0101', '555'];
  ok(s.home === 'a1' && PH.every(q => s[q] === 'a1') && s.alder === 'a1' && s['2 Birch'] === 'b2' && s.chooser === 'a1' && d.rows === 'Test Alder', 'perch 14 (4): a phone number typed with or without dashes, spaces, dots, brackets or a leading 1 finds the client, also one only partly typed after +1 or 1 (Home search, Clients, the camera chooser, the computer\'s top search); names and streets as before', { s, d }); }

/* 5. 44px: By day / By shot, "All", the map pins (a small dot, a 44px circle takes the tap), the map's zoom buttons */
await RUN('tap sizes', { __zoomUi: true }, [FAKE_L], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.all = await pg.evaluate(() => { const b = document.querySelector('#home .hsec [data-go="recents"]'), r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await pg.click('[data-go="gallery"]'); await pg.waitForSelector('.seg');
  o.seg = await pg.evaluate(() => [...document.querySelectorAll('.seg button')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''));
  Object.assign(o, await pg.evaluate(() => { const ms = window.__L.markers, dots = ms.filter(m => m.o.radius === 9), hits = ms.filter(m => m.o.radius === 22);
    return { dots: dots.length, dotTap: dots.filter(m => m.o.interactive !== false || m.h.click).length, hits: hits.length, hitTap: hits.filter(m => m.o.interactive !== false && m.h.click).length, under: hits.every(h => dots.some(d => d.ll[0] === h.ll[0] && d.ll[1] === h.ll[1]) && ms.indexOf(h) < ms.indexOf(dots.find(d => d.ll[0] === h.ll[0] && d.ll[1] === h.ll[1]))),
      ring: dots.map(m => m.o.color).join(), here: ms.filter(m => m.o.radius === 6).map(m => m.o.fillColor).join(), zoom: [...document.querySelectorAll('#pmap .leaflet-bar a')].map(a => { const r = a.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }), prefix: window.__L.prefix,
      csize: ((window.__L.mopts || [])[0] || {}).controlSize, logo: (() => { const a = document.querySelector('#pmap .gm-style a[href^="https://maps.google.com/maps"]'), r = a && a.getBoundingClientRect(), cs = a && getComputedStyle(a); return !!a && r.width >= 40 && r.height >= 16 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.5; })() }; }));
  await pg.evaluate(() => { const h = window.__L.markers.find(m => m.o.radius === 22 && m.h.click); if (h) h.fire('click'); }); o.card = await WAITF(pg, () => !!document.querySelector('.mapcard'));
});
{ const t = LD['tap sizes'] || {}, big = a => !!a && a[0] >= 44 && a[1] >= 44;
  ok(big(t.all) && !!t.seg && t.seg.length === 2 && t.seg.every(big), 'perch 14 (5): "All" by Updates and By day / By shot are 44px or more both ways', { all: t.all, seg: t.seg });
  ok(t.dots >= 2 && t.dotTap === 0 && t.hits === t.dots && t.hitTap === t.dots && t.under && t.card && (t.ring || '').split(',').every(c => c === '#142334') && t.here === '#0967D2', 'perch 14 (5): each client pin keeps its small dot, and a clear 44px circle under it takes the tap (the dot lets taps through); the pins are ringed in ink and the "you are here" dot is the blue', t);
  ok(t.csize >= 44 && t.logo === true, 'perch 14 (5), perch 20 (5): the map\'s own buttons are 44px (Google\'s controlSize 44) and Google\'s logo stays on the map', { csize: t.csize, logo: t.logo, zoom: t.zoom }); }

/* 6. Soon: one message everywhere, the tag readable, no Soon button hidden */
const SAYF = (pg, o) => async (sel, key) => { try { await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.textContent = ''; t.hidden = true; } }); await pg.click(sel, { force: true, timeout: 2000 }); await pg.waitForTimeout(100); o[key] = await pg.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden && t.textContent ? t.textContent : '(no message)'; }); } catch (e) { o[key] = '(could not: ' + String(e).slice(0, 50) + ')'; } };
/* where each Soon tag is drawn (from its own computed box) against the control's icon; and the icon's opacity */
const TAGOVER = () => [...document.querySelectorAll('.soon')].filter(e => e.getClientRects().length && getComputedStyle(e).position !== 'static').map(e => {
  const a = getComputedStyle(e, '::after'), s = e.querySelector('svg'); if (!s || !a.content || a.content === 'none') return null;
  const r = e.getBoundingClientRect(), q = s.getBoundingClientRect(), f = parseFloat, w = f(a.width) + f(a.paddingLeft) + f(a.paddingRight), h = f(a.height) + f(a.paddingTop) + f(a.paddingBottom);
  const x2 = r.right - f(a.right), x1 = x2 - w, y1 = r.top + f(a.top), y2 = y1 + h, ox = Math.min(x2, q.right) - Math.max(x1, q.left), oy = Math.min(y2, q.bottom) - Math.max(y1, q.top);
  const op = getComputedStyle(s).opacity;
  return ox > 0.5 && oy > 0.5 || op !== '1' ? e.textContent.trim() + (ox > 0.5 && oy > 0.5 ? ' tag over icon ' + Math.round(ox) + 'x' + Math.round(oy) : '') + (op !== '1' ? ' icon opacity ' + op : '') : null; }).filter(Boolean);
await RUN('Soon (phone)', {}, [], async (pg, o) => { const SAY = SAYF(pg, o);
  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.pv);
  o.homeSoon = await pg.evaluate(() => [...document.querySelectorAll('#app .soon')].filter(e => e.getClientRects().length).length); o.over = { home: await pg.evaluate(TAGOVER) };
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer .mrow'); o.menuSoon = await pg.evaluate(() => document.querySelectorAll('#drawer .mrow.soon').length);
  await SAY('#drawer .mrow.soon >> nth=0', 'menu1');
  await pg.evaluate(() => { const s = document.getElementById('scrim'); if (s) s.click(); });
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph');
  o.clientSoon = await pg.evaluate(() => [...document.querySelectorAll('#app .soon')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()).join('|')); o.over.client = await pg.evaluate(TAGOVER);
  o.look = await pg.evaluate(() => [...new Set([...document.querySelectorAll('#app .soon')].map(e => { const a = getComputedStyle(e, '::after'); return [getComputedStyle(e).opacity, a.content, a.fontSize, a.opacity].join(' '); }))]);
  await SAY('.acts .soon >> nth=0', 'send'); await SAY('.trio .soon >> nth=0', 'report'); await SAY('.trio .soon >> nth=1', 'estimate');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vact'); o.over.viewer = await pg.evaluate(TAGOVER);
  await SAY('#viewer .vact.soon >> nth=0', 'vreport'); await SAY('#viewer .vact.soon >> nth=1', 'vshow'); await SAY('#viewer .vact.soon >> nth=2', 'vsend');
});
await RUN('Soon (computer)', {}, [], async (pg, o) => { const SAY = SAYF(pg, o);
  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#side .mrow'); await WAITF(pg, () => !!window.Perch.state.pv); await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#gal .ph'); await pg.waitForSelector('#dinfo2 .status'); o.over = { client: await pg.evaluate(TAGOVER) };
  await SAY('.dacts .soon >> nth=0', 'dsend'); await SAY('#dinfo2 .soon >> nth=0', 'dreport');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vside'); o.over.viewer = await pg.evaluate(TAGOVER); await SAY('#viewer .soon >> nth=0', 'dvreport');
}, ctx, DESK);
{ const o = LD['Soon (phone)'] || {}, d = LD['Soon (computer)'] || {};
  const W = { menu1: 'Coming soon: showcase.', send: 'Coming soon: sending to the homeowner.', report: 'Coming soon: inspection reports.', estimate: 'Coming soon: estimates.', vreport: 'Coming soon: adding to a report.', vshow: 'Coming soon: showcase.', vsend: 'Coming soon: sending to the homeowner.' };
  const WD = { dsend: 'Coming soon: sending to the homeowner.', dreport: 'Coming soon: inspection reports.', dvreport: 'Coming soon: adding to a report.' };
  const bad = Object.keys(W).filter(k => o[k] !== W[k]).map(k => k + ': ' + o[k]).concat(Object.keys(WD).filter(k => d[k] !== WD[k]).map(k => k + ': ' + d[k]));
  ok(bad.length === 0 && !/later update|will land here later/.test(src), 'perch 14 (6): every control not built yet says one thing, "Coming soon: <feature>." (Home, the menu, the client page, the photo viewer, at a computer too); nothing says "comes in a later update"', bad);
  ok(o.homeSoon === 0 && o.menuSoon === 1 && o.clientSoon === 'Send|Report|Estimate' && !!o.look && o.look.length === 1 && o.look[0] === '1 "Preview" 12px 1', 'perch 14 (6), perch 19 (6): for Theo and Joan no Preview control is hidden (Checklists on Home, Checklists and Showcase in the menu, Send, Report and Estimate on a client; Text works since perch 27d); none is faded and the tag reads "Preview" at 12px', { homeSoon: o.homeSoon, menuSoon: o.menuSoon, clientSoon: o.clientSoon, look: o.look }); 
  const ov = [].concat(...['home', 'client', 'viewer'].map(k => ((o.over || {})[k] || ['(not measured)']).map(x => 'phone ' + k + ': ' + x)), ...['client', 'viewer'].map(k => ((d.over || {})[k] || ['(not measured)']).map(x => 'computer ' + k + ': ' + x)));
  ok(ov.length === 0, 'perch 14 (6): no Soon tag sits over its control\'s icon, and no Soon icon is faded (Home, a client, the photo viewer; on a phone and at a computer)', ov); }

/* 7. Esc at a computer closes the top-most layer, one per press */
await RUN('Esc', {}, [SEED13], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); o.mouse = await pg.evaluate(() => matchMedia('(hover:hover) and (pointer:fine)').matches && !document.getElementById('side'));
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  o.menu = await pg.evaluate(() => ({ drawer: !!document.getElementById('drawer'), scrim: !!document.getElementById('scrim'), focus: document.activeElement ? document.activeElement.id : '' }));
  if (o.menu.drawer) await pg.evaluate(() => document.getElementById('scrim').click());
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(120); o.viewer = await pg.evaluate(() => ({ open: !!document.getElementById('viewer'), view: window.Perch.state.view }));
  await pg.click('#jobBtn'); await pg.waitForSelector('#pick'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(120); o.job = await pg.evaluate(() => !!document.getElementById('pick'));
  await pg.click('#showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await pg.click('#pick [data-cmp]'); await pg.waitForSelector('#cmp');
  const LY = () => pg.evaluate(() => [document.getElementById('cmp') ? 'compare' : '', document.querySelector('#pick.scs') ? 'show' : '', window.Perch.state.view].filter(Boolean).join('+'));
  o.s0 = await LY(); for (const k of ['s1', 's2', 's3']) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(120); o[k] = await LY(); }
}, ctx, { width: 1000, height: 800 });
{ const o = LD['Esc'] || {};
  ok(o.mouse && !!o.menu && !o.menu.drawer && !o.menu.scrim && o.menu.focus === 'menuBtn' && !!o.viewer && !o.viewer.open && o.viewer.view === 'profile' && o.job === false && o.s0 === 'compare+show+profile' && o.s1 === 'show+profile' && o.s2 === 'profile' && o.s3 === 'profile', 'perch 14 (7): on a computer Esc closes the top-most layer, one per press: the menu (focus back on Menu), the photo viewer, a sheet, then Before and after before the Show a customer under it', o); }

/* 8. the status bar: six equal columns, a tick in each step done, a ring round the step now, labels that never touch */
const BAR14 = () => { const st = [...document.querySelectorAll('.bar .step')]; if (st.length !== 6) return { n: st.length };
  const tr = s => { const rg = document.createRange(); rg.selectNodeContents(s); const rs = [...rg.getClientRects()].filter(r => r.width > 0); return { l: Math.min(...rs.map(r => r.left)), r: Math.max(...rs.map(r => r.right)), t: Math.min(...rs.map(r => r.top)) }; };
  const tx = st.map(tr), w = st.map(s => Math.round(s.getBoundingClientRect().width * 10) / 10), top = st.map(s => s.getBoundingClientRect().top);
  const dot = s => { const a = getComputedStyle(s, '::after'); return { bg: a.backgroundColor, img: a.backgroundImage.slice(0, 30), sh: a.boxShadow, z: a.zIndex }; };
  const of = k => st.filter(s => k === 'wait' ? !s.classList.contains('done') && !s.classList.contains('now') : s.classList.contains(k)).map(dot);
  return { n: 6, bw: Math.round(document.querySelector('.bar').getBoundingClientRect().width), w, eq: Math.max(...w) - Math.min(...w) <= 1, gaps: tx.slice(1).map((x, i) => Math.round((x.l - tx[i].r) * 10) / 10), below: tx.every((x, i) => x.t >= top[i] + 16), done: of('done'), now: of('now'), wait: of('wait') }; };
const BAROK = b => !!b && b.n === 6 && b.eq && Math.min(...b.gaps) >= 2 && b.below && b.done.length === 4 && b.done.every(d => d.bg === 'rgb(31, 107, 58)' && /svg/.test(d.img) && d.z === '1') && b.now.length === 1 && b.now[0].bg === 'rgb(255, 208, 0)' && /rgb\(20, 35, 52\) 0px 0px 0px 4px/.test(b.now[0].sh) && b.wait.length === 1 && b.wait[0].bg === 'rgb(195, 200, 204)';
await RUN('the status bar (phone)', {}, [], async (pg, o) => { await pg.goto(P14 + '?p=c3'); await pg.waitForSelector('.bar .step'); o.b = await pg.evaluate(BAR14); });
{ let c2 = null; try { c2 = await IPAD14(); } catch (e) {} if (c2) { await RUN('the status bar (iPad)', {}, [], async (pg, o) => { await pg.goto(P14 + '?p=c3'); await pg.waitForSelector('.bar .step'); o.b = await pg.evaluate(BAR14); }, c2); await c2.close(); } }
await RUN('the status bar (computer)', {}, [], async (pg, o) => { await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'c3'); await pg.waitForSelector('.bar .step'); o.b = await pg.evaluate(BAR14); }, ctx, DESK);
{ const p = (LD['the status bar (phone)'] || {}).b, i = (LD['the status bar (iPad)'] || {}).b, d = (LD['the status bar (computer)'] || {}).b;
  ok(BAROK(p) && BAROK(i) && BAROK(d), 'perch 14 (8): the status bar is six equal columns, each dot above its label and the line; a step done is green with a white tick, the step now is the yellow with a dark ring, a step to come is grey; no two labels touch (a phone, an iPad, the computer\'s side column)', { phone: p, ipad: i, desk: d }); }

/* 9. icons: Send is a paper plane, Team chat is two bubbles with a "Staff only" tag; Text keeps one bubble; Share clean
   is a box with an up arrow (so already in perch 13g) */
await RUN('icons', {}, [], async (pg, o) => {
  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.pv); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  const PATHS = sel => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel, s = e ? e.querySelector('svg') : null; return s ? [...s.querySelectorAll('path')].map(p => p.getAttribute('d')).join(' ') + (s.querySelector('circle') ? ' +circle' : '') : ''; };
  Object.assign(o, await pg.evaluate((P) => { const f = new Function('return ' + P)(), by = t => [...document.querySelectorAll('.acts .act4')].find(b => b.textContent.trim() === t), cr = document.querySelector('.chatrow');
    return { send: f(by('Send')), text: f(by('Text')), chat: f(cr), staff: ((cr && cr.querySelector('.staffonly')) || {}).textContent || '' }; }, PATHS.toString()));
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#vChat');
  Object.assign(o, await pg.evaluate((P) => { const f = new Function('return ' + P)(), sv = [...document.querySelectorAll('#viewer .vact')].find(b => /Send/.test(b.textContent)); return { vshare: f('#vShare'), vchat: f('#vChat'), vsend: f(sv) }; }, PATHS.toString()));
  await pg.click('#vClose'); await pg.click('.chatrow'); await pg.waitForSelector('.chathead');
  o.head = await pg.evaluate(() => { const h = document.querySelector('.chathead'), s = h.querySelector('svg'); return { t: h.innerText.replace(/\s+/g, ' ').trim(), paths: s ? s.querySelectorAll('path').length : 0, tag: (h.querySelector('.staffonly') || {}).textContent || '' }; });
});
{ const o = LD['icons'] || {}, PLANE = 'M21 3 3 10.5l7.5 3 3 7.5z M21 3 10.5 13.5', BUB2 = 'M3 4.5h12v8.5H8.5L5 15.5V13H3z M17 8.5h4V17h-2v2.5L15.5 17H10v-2', K = LD['the colours (computer)'] || {};
  ok(o.send === PLANE && o.vsend === PLANE, 'perch 14 (9): Send (to the homeowner) is a paper plane, on the client page and in the photo viewer', { send: o.send, vsend: o.vsend });
  ok(o.chat === BUB2 && o.vchat === BUB2 && o.staff === 'Staff only' && !!o.head && o.head.paths === 2 && o.head.tag === 'Staff only' && /^Team chat/.test(o.head.t) && /Staff only/.test(K.head || ''), 'perch 14 (9): Team chat is two speech bubbles with a small "Staff only" tag (the client page row, the photo viewer\'s Chat, the chat page, the computer\'s chat panel)', { chat: o.chat, vchat: o.vchat, staff: o.staff, head: o.head, desk: K.head });
  ok(o.text === 'M4 5h16v11H9l-5 4z' && o.vshare === 'M12 15V4M8 8l4-4 4 4M7 11H5v9h14v-9h-2', 'perch 14 (9): the homeowner Text keeps its single bubble; Share clean is a box with an up arrow (so already in perch 13g)', { text: o.text, share: o.vshare }); }

/* 10. Nearby never hides a client; the camera chooser says "Nearest first" and "You're at" only when true */
const GEO = { __geo: { c3: { lat: 39.8876, lon: -84.1994 }, b2: { lat: 39.69, lon: -84.17 } } };
await RUN('Nearby', GEO, [() => { try { localStorage.setItem('perch.fav.rep@cardinal.test', JSON.stringify(['a1'])); } catch (e) {} }], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.auto = await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]'));
  if (!o.auto) { await pg.click('#home [data-hsort="nearby"]'); await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]')); }
  o.near = await pg.evaluate(() => [...document.querySelectorAll('#home .pcard')].map(c => c.dataset.pid).join());
  await pg.click('#home [data-hsort="recent"]'); o.recent = await pg.evaluate(() => [...document.querySelectorAll('#home .pcard')].map(c => c.dataset.pid).join());
  await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await pg.waitForTimeout(250);
  o.note = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent); o.first = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-choose]')].slice(0, 3).map(b => b.dataset.choose).join());
  await pg.fill('#chq', 'birch'); await pg.waitForTimeout(80); o.birch = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent);
});
await RUN('the chooser with no saved points', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.here); await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await pg.waitForTimeout(250);
  o.here = await pg.evaluate(() => !!window.Perch.state.here); o.note = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent);
});
{ let cx = null; try { cx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 39.8966, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] }); await cx.route('**/*', ROUTE14); } catch (e) {}
  if (cx) { await RUN('the chooser 1 km away', GEO, [], async (pg, o) => {
    await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.here); await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await pg.waitForTimeout(250);
    o.note = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent); o.first = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-choose]')].slice(0, 1).map(b => b.dataset.choose).join());
  }, cx); await cx.close(); } }
{ const nb = LD['Nearby'] || {}, ng = LD['the chooser with no saved points'] || {}, nk = LD['the chooser 1 km away'] || {}, nr = (nb.near || '').split(','), rc = (nb.recent || '').split(',');
  ok(nr.slice(0, 3).join() === 'c3,b2,a1' && nr.length === 6 && nr.slice().sort().join() === rc.slice().sort().join(), 'perch 14 (10): Nearby lists the clients with a saved map point first, nearest first, then the rest (a starred one first) with no distance: it never hides a client', nb);
  ok(nb.note === 'You’re at 3 Cedar Ct. Nearest first.' && (nb.first || '').split(',')[0] === 'c3' && nb.birch === 'Nearest first.' && ng.here && ng.note === 'Most recent first.' && nk.note === 'Nearest first.' && nk.first === 'c3', 'perch 14 (10): the camera\'s "Photos for which client?" says "Nearest first" only when the list is in distance order, and "You\'re at <street>" only within about 150 m of that client\'s saved point (not 1 km away)', { nb, ng, nk }); }

/* 11. at a computer, a file dragged over Show a customer shows nothing and a drop is ignored */
await RUN('drop while showing', {}, [SEED13], async (pg, o) => {
  const DRAG = () => { const b = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([b], 'roof.gif', { type: 'image/gif' }));
    document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); const shown = !!document.getElementById('dropz'), eff = dt.dropEffect;
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); return { shown, eff }; };
  await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#dinfo2 #showBtn'); await pg.click('#dinfo2 #showBtn'); await pg.waitForSelector('#pick .scrow');
  o.open = await pg.evaluate(DRAG); await pg.waitForTimeout(700);
  o.openIns = await pg.evaluate(() => window.__calls.inserts.filter(i => i.table === 'project_photos').length); o.still = await pg.evaluate(() => !!document.querySelector('#pick.scs'));
  await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  o.closed = await pg.evaluate(DRAG); o.closedIns = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 1, null, 8000);
}, ctx, DESK);
{ const o = LD['drop while showing'] || {};
  ok(!!o.open && !o.open.shown && o.open.eff === 'none' && o.openIns === 0 && o.still && !!o.closed && o.closed.shown && o.closedIns, 'perch 14 (11): at a computer, with Show a customer open a dragged file shows nothing and a drop is ignored (nothing is added, the sheet stays); closed, a drop adds the photo as before', o); }

/* 12. a reload that brings Show a customer back: "Opening…" with a spinner on the cover until the client is ready */
await RUN('Opening', {}, [SEED13, WATCH], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
  await pg.evaluate(() => { sessionStorage.setItem('p13gwatch', '1'); sessionStorage.setItem('p13gslow', '1'); });
  await pg.reload({ waitUntil: 'domcontentloaded' });
  o.seen = await WAITF(pg, () => !!document.querySelector('#scrim .scopen') && !document.getElementById('pick'));
  o.during = await pg.evaluate(() => { const c = document.querySelector('#scrim .scopen'), s = c && c.querySelector('.spin'), r = c ? c.getBoundingClientRect() : null, a = document.getElementById('app'); return { text: c ? c.textContent.trim() : '', spin: s ? getComputedStyle(s).animationName : '', inView: !!r && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight, role: c ? c.getAttribute('role') : '', app: a ? getComputedStyle(a).visibility : '' }; });
  o.cover = await pg.evaluate(COVER);
  await pg.waitForSelector('#pick.scs .scrow'); await pg.waitForTimeout(150);
  o.after = await pg.evaluate(() => ({ gone: !document.querySelector('.scopen'), seen: window.__seen ? Object.assign({}, window.__seen) : null }));
  await pg.evaluate(() => { sessionStorage.removeItem('p13gslow'); sessionStorage.removeItem('p13gwatch'); });
});
{ const o = LD['Opening'] || {};
  ok(o.seen && !!o.during && o.during.text === 'Opening…' && o.during.spin === 'perchspin' && o.during.inView && o.during.role === 'status' && o.during.app === 'hidden' && !!o.cover && o.cover.n === 0 && !!o.after && o.after.gone && CLEAN({ seen: o.after.seen }), 'perch 14 (12): a reload that brings Show a customer back shows a small "Opening…" with a turning spinner on the cover until the client is ready, with nothing of the staff page behind it in any frame; then the sheet replaces it', o); }
/* ---- perch 14, after the review: ten more checks, each red without its fix ---- */
/* 8. a job lost after it was scheduled, or put on hold after it was approved, got as far as that stage */
await RUN('how far a lost job got', { __lostLate: true, __holdLate: true }, [], async (pg, o) => {
  const B = () => pg.evaluate(() => { const b = document.querySelector('.bar'); return { aria: b ? b.getAttribute('aria-label') : '', note: (document.querySelector('.offnote') || {}).textContent || '', dots: [...document.querySelectorAll('.bar .step')].map(s => s.classList.contains('done') ? 'd' : s.classList.contains('now') ? 'n' : '-').join('') }; });
  await pg.goto(P14 + '?p=e5'); await pg.waitForSelector('.bar.off'); o.lost = await B();
  await pg.goto(P14 + '?p=f6'); await pg.waitForSelector('.bar.off'); o.hold = await B();
});
{ const o = LD['how far a lost job got'] || {};
  ok(!!o.lost && o.lost.aria === 'Lost. Got as far as Scheduled' && o.lost.note === 'Got as far as Scheduled' && o.lost.dots === 'dddd--' && !!o.hold && o.hold.aria === 'On hold. Got as far as Approved' && o.hold.note === 'Got as far as Approved' && o.hold.dots === 'ddd---', 'perch 14 (8, after the review): a job lost after it was scheduled reads "Got as far as Scheduled" and one put on hold after it was approved "Got as far as Approved" (the stages the CRM stamped on it), with those steps ticked', o); }

/* 8. on a 360 or 320 wide phone no two status bar labels touch (they sit on two staggered lines there) */
const BARN = () => { const st = [...document.querySelectorAll('.bar .step')];
  const tx = st.map(s => { const rg = document.createRange(); rg.selectNodeContents(s); const rs = [...rg.getClientRects()].filter(r => r.width > 0); return { l: Math.min(...rs.map(r => r.left)), r: Math.max(...rs.map(r => r.right)), t: Math.min(...rs.map(r => r.top)), b: Math.max(...rs.map(r => r.bottom)) }; });
  const touch = []; for (let i = 0; i < tx.length; i++) for (let j = i + 1; j < tx.length; j++) { const a = tx[i], b = tx[j]; if (Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0 && b.l - a.r < 2) touch.push(i + '-' + j + ' ' + Math.round((b.l - a.r) * 10) / 10); }
  return { n: st.length, touch, over: document.documentElement.scrollWidth > innerWidth, below: tx.every((x, i) => x.t >= st[i].getBoundingClientRect().top + 16) }; };
await RUN('the status bar on narrow phones', {}, [], async (pg, o) => {
  for (const w of [360, 320]) { await pg.setViewportSize({ width: w, height: 800 }); for (const id of ['b2', 'f6', 'c3', 'd4']) { await pg.goto(P14 + '?p=' + id); await pg.waitForSelector('.bar .step'); o[w + ' ' + id] = await pg.evaluate(BARN); } } });
{ const o = LD['the status bar on narrow phones'] || {}, k = Object.keys(o), bad = k.filter(x => !(o[x].n === 6 && !o[x].touch.length && !o[x].over && o[x].below));
  ok(k.length === 8 && bad.length === 0, 'perch 14 (8, after the review): on a 360 or 320 wide phone no two status bar labels touch, whichever step is current (Inspected, Approved, In progress, Complete), each still under its dot, and nothing runs off the screen', bad.map(x => x + ': ' + JSON.stringify(o[x]))); }

/* 10. Nearby with 12 clients that have a saved map point still shows the starred client and the most recent ones with none */
await RUN('Nearby with 12 saved points', { __extra: 12 }, [() => { try { localStorage.setItem('perch.fav.rep@cardinal.test', JSON.stringify(['a1'])); } catch (e) {} }], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.auto = await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]'));
  if (!o.auto) { await pg.click('#home [data-hsort="nearby"]'); await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]')); }
  o.near = await pg.evaluate(() => [...document.querySelectorAll('#home .pcard')].map(c => c.dataset.pid).join());
});
{ const o = LD['Nearby with 12 saved points'] || {}, r = (o.near || '').split(','), x = r.filter(id => /^x\d+$/.test(id));
  ok(r.length === 12 && r[0] === 'x11' && x.length >= 6 && r.slice(0, x.length).every(id => /^x\d+$/.test(id)) && r.indexOf('a1') !== -1 && r.indexOf('c3') !== -1, 'perch 14 (10, after the review): with 12 clients that have a saved map point, Nearby still shows the starred client and the most recent ones that have none (after the nearest, which come first)', o); }

/* 3. the hint text in every search and message box is the muted ink (4.5:1 or more; Safari's own grey is 2.35:1) */
const PHC = () => [...document.querySelectorAll('input[placeholder], textarea[placeholder]')].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e, '::placeholder'); return e.id + ' ' + s.color + ' ' + s.opacity; });
await RUN('placeholders (phone)', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#hq'); o.home = await pg.evaluate(PHC);
  await pg.click('#shoot'); await pg.waitForSelector('#chq'); o.chooser = await pg.evaluate(PHC); await pg.evaluate(() => document.getElementById('scrim').click()); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#seeAll'); await pg.waitForSelector('#q'); o.list = await pg.evaluate(PHC);
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatmsg'); o.chat = await pg.evaluate(PHC);
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#pq'); o.past = await pg.evaluate(PHC);
  o.rule = await pg.evaluate(() => [...document.styleSheets].some(sh => { try { return [...sh.cssRules].some(r => /input::placeholder/.test(r.selectorText || '') && /textarea::placeholder/.test(r.selectorText || '') && r.style.color === 'var(--muted)' && r.style.opacity === '1'); } catch (e) { return false; } }));
});
await RUN('placeholders (computer)', {}, [], async (pg, o) => { await pg.goto(P14); await pg.waitForSelector('#dq'); o.desk = await pg.evaluate(PHC); }, ctx, DESK);
{ const o = LD['placeholders (phone)'] || {}, d = LD['placeholders (computer)'] || {}, all = [].concat(o.home || [], o.chooser || [], o.list || [], o.chat || [], o.past || [], d.desk || []), ids = new Set(all.map(s => s.split(' ')[0]));
  ok(['hq', 'chq', 'q', 'chatmsg', 'pq', 'dq'].every(i => ids.has(i)) && all.every(s => / rgb\(77, 90, 104\) 1$/.test(s)) && o.rule === true, 'perch 14 (1, after the review): the hint text in every search and message box (Home, the camera chooser, Clients, Team chat, Past jobs, the computer\'s top search) is the muted ink at full strength, set by the page so Safari does not use its own pale grey', { all, rule: o.rule }); }

/* the Team chat count on the client page: nothing while the chat is loading or could not load, then the count */
await RUN('the chat count while the chat loads', { PERCH_LOAD_MS: 5000, __hang: { chat: 3500 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  o.busy = await pg.evaluate(() => window.Perch.state.chatBusy); o.during = await pg.evaluate(() => { const c = document.getElementById('chatcount'); return c ? c.textContent + '/' + getComputedStyle(c).display : null; });
  o.later = await WAITF(pg, () => (document.getElementById('chatcount') || {}).textContent === '2' && getComputedStyle(document.getElementById('chatcount')).display !== 'none', null, 4000);
});
{ const o = LD['the chat count while the chat loads'] || {}, f = LD['chat fail'] || {};
  ok(o.busy === true && o.during === '/none' && o.later && f.row === '/none', 'perch 14 (3, after the review): the Team chat row on a client shows no count while the chat is loading or could not load (never a 0 that is not known), and the count when the chat arrives', { slow: o, fail: f.row }); }

/* a chat read that fails just after a message was sent keeps the messages on screen */
await RUN('a chat read that fails after a send', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .cmsg');
  await pg.evaluate(() => { window.__fail = { chat: 1 }; }); await pg.fill('#chatmsg', 'Sample note'); await pg.click('#chatgo');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'job_messages') && window.__fail.chat === 0); await pg.waitForTimeout(250);
  o.list = await pg.evaluate(() => ({ n: document.querySelectorAll('#chatlist .cmsg').length, empty: /No messages yet/.test((document.getElementById('chatlist') || {}).textContent || ''), toast: (document.getElementById('toast') || {}).textContent || '' }));
  await pg.click('.top [data-go="profile"]'); await pg.waitForSelector('.chatrow'); o.count = await pg.evaluate(() => (document.getElementById('chatcount') || {}).textContent);
});
{ const o = LD['a chat read that fails after a send'] || {};
  ok(o.sent && !!o.list && o.list.n === 3 && !o.list.empty && /^Sent\./.test(o.list.toast) && o.count === '3', 'perch 14 (3, after the review): when the chat cannot be read again just after a message was sent, the messages already shown stay with the one just sent (perch 19: it shows at once; not "No messages yet", not a count of 0) and a line says it was sent', o); }

/* a photo added after the client's photos failed to load: the photos and their counts come back */
await RUN('a photo added after the photos failed', { __fail: { photos: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); o.line = await WAITF(pg, () => !!document.querySelector('#gal .lfail'));
  await pg.setInputFiles('#libIn', { name: 'add.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  o.added = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000);
  o.drawn = await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 0 && !document.querySelector('#gal .lfail'), null, 6000); await pg.waitForTimeout(150);
  o.nums = await pg.evaluate(() => ({ all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim(), head: ((document.querySelector('.ghead h2') || {}).textContent || '').trim(), lerr: !!(window.Perch.state.lerr || {}).photos }));
});
{ const o = LD['a photo added after the photos failed'] || {};
  ok(o.line && o.added && o.drawn && !!o.nums && o.nums.all === 'All 131' && o.nums.head === 'Photos 131' && !o.nums.lerr, 'perch 14 (3, after the review): a photo added after the client\'s photos failed to load brings the photos back with their counts ("All 131", "Photos 131"), not blank counts until Retry', o); }

/* 6. on a 320 wide phone the photo viewer's five actions are all on the screen */
await RUN('the photo viewer on a 320 phone', {}, [], async (pg, o) => {
  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.pv); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vact');
  o.vw = await pg.evaluate(() => innerWidth); o.over = await pg.evaluate(TAGOVER);
  o.btns = await pg.evaluate(() => [...document.querySelectorAll('#viewer .vacts .vact')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; }));
}, ctx, { width: 320, height: 700 });
{ const o = LD['the photo viewer on a 320 phone'] || {}, b = o.btns || [];
  ok(b.length === 5 && b.every(x => x.l >= 0 && x.r <= o.vw && x.w >= 44 && x.h >= 44) && !!o.over && o.over.length === 0, 'perch 14 (6, after the review): on a 320 wide phone all five of the photo viewer\'s actions are on the screen (Send was off its edge), each 44px or more, with no Soon tag over an icon', o); }

/* at a computer, leaving a client that is still loading (Recents, Past jobs in the side panel) is not undone when it loads */
await RUN('leaving a client still loading', { __slow: 'a1', __slowMs: 2500 }, [], async (pg, o) => {
  const V = () => pg.evaluate(() => window.Perch.state.view);
  await pg.goto(P14); await pg.waitForSelector('#side .mrow');
  await DESKOPEN16(pg, 'a1'); await pg.waitForTimeout(200); await pg.click('#side [data-go="recents"]'); await pg.waitForTimeout(3800); o.recents = await V();
  await DESKOPEN16(pg, 'a1'); await pg.waitForTimeout(200); await pg.click('#side [data-go="past"]'); await pg.waitForTimeout(3800); o.past = await V();
  await DESKOPEN16(pg, 'a1'); o.opens = await WAITF(pg, () => window.Perch.state.view === 'profile' && document.querySelectorAll('#gal .ph').length === 50, null, 7000);
}, ctx, DESK);
{ const o = LD['leaving a client still loading'] || {};
  ok(o.recents === 'recents' && o.past === 'past' && o.opens, 'perch 14 (3, after the review): at a computer, Recents or Past jobs picked while a client is still loading stay on screen when the client finishes loading (it no longer pulls the page back); a client opened and left alone still opens', o); }
/* ---- perch 15 (5 Dec 2026): never lose a photo. The gate's own sample clients and made-up pictures only ---- */
const P15 = pathToFileURL(file).href;
let JP15 = [];
{ const jp = await ctx.newPage(); await jp.goto('about:blank');
  JP15 = await jp.evaluate(() => { const out = []; for (let i = 0; i < 14; i++) { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + (i * 25) + ',55%,45%)'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#fff'; x.font = 'bold 140px sans-serif'; x.fillText('S' + i, 120, 300); out.push(c.toDataURL('image/jpeg', 0.85).split(',')[1]); } return out; }).catch(() => []);
  await jp.close(); }
const JPF = (i, name) => ({ name: name || ('sample' + i + '.jpg'), mimeType: 'image/jpeg', buffer: Buffer.from(JP15[i] || '', 'base64') });
/* one fake server for the photo rows and files, shared by the tabs of a check: it can lose an answer, fail an insert
   once, and counts how many sends run at the same time */
const SRV15 = {};
const SRVRESET15 = (o) => { Object.assign(SRV15, { rows: [], objs: {}, inflight: 0, maxIn: 0, ups: [], ins: 0, insT: [], insertFail: 0, insertLost: 0, uploadLost: 0, insertRefused: 0, insertSlow: 0, delay: 0, n: 0, removed: [] }, o || {}); };
SRVRESET15();
const SRVFN15 = async (op, a) => {
  const busy = op === 'upload' || op === 'insert';
  if (busy) { SRV15.inflight++; SRV15.maxIn = Math.max(SRV15.maxIn, SRV15.inflight); }
  try {
    if (busy && SRV15.delay) await new Promise(r => setTimeout(r, SRV15.delay));
    if (op === 'rows') return SRV15.rows;
    if (op === 'upload') { SRV15.ups.push({ path: a.path, t: Date.now() }); if (SRV15.objs[a.path]) return { error: { message: 'The resource already exists', statusCode: '409' } };
      SRV15.objs[a.path] = { size: a.size, type: a.type }; if (SRV15.uploadLost > 0) { SRV15.uploadLost--; return { error: { message: 'TypeError: Failed to fetch' } }; } return { data: { path: a.path }, error: null }; }
    if (op === 'list') { const pre = a.dir ? a.dir + '/' : ''; return { data: Object.keys(SRV15.objs).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/') && k.slice(pre.length).startsWith(a.name || '')).map(k => ({ name: k.slice(pre.length), metadata: { size: SRV15.objs[k].size } })), error: null }; }
    if (op === 'remove') { (a || []).forEach(p => { SRV15.removed.push(p); delete SRV15.objs[p]; }); return { data: [], error: null }; }
    /* after the review: insertRefused, the database refusing the row every time (its row rule); insertSlow, a row that
       is written only after that many ms (and answered then) */
    if (op === 'insert') { SRV15.ins++; SRV15.insT.push(Date.now()); if (SRV15.insertFail > 0) { SRV15.insertFail--; return { error: { message: 'Internal error' } }; }
      if (SRV15.insertRefused) return { error: { message: 'new row violates row-level security policy for table "project_photos"', code: '42501' } };
      if (SRV15.insertSlow) await new Promise(r => setTimeout(r, SRV15.insertSlow));
      SRV15.rows.push(Object.assign({ id: 's' + (++SRV15.n), created_at: new Date().toISOString(), received_at: new Date().toISOString() }, a));
      if (SRV15.insertLost > 0) { SRV15.insertLost--; return { error: { message: 'TypeError: Failed to fetch' } }; } return { error: null }; }
    return { error: { message: 'unknown' } };
  } finally { if (busy) SRV15.inflight--; }
};
const CTX15 = async (o) => { o = o || {}; const c = await browser.newContext({ viewport: o.vp || { width: 390, height: 844 }, hasTouch: !!o.touch, isMobile: !!o.touch, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await c.route('**/*', ROUTE14); if (o.srv) { SRVRESET15(o.srv === true ? {} : o.srv); await c.exposeFunction('__srv', SRVFN15); } return c; };
const RUN15 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p15 ' + key); await T('perch 15: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 15: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const CLK15 = (pg, sel) => pg.click(sel, { timeout: 2500 }).then(() => true, () => false);
/* perch 32: By shot, as a person reaches it now: the computer's By shot tab, or on a phone Gallery then By shot (the client
   page's bar is Checklists and opens the Checklists hub) */
const BYSHOT32 = async (pg) => { if ((await pg.evaluate(() => !!document.querySelector('.dtabs [data-go="shots"]')).catch(() => false)) === true) return CLK15(pg, '.dtabs [data-go="shots"]');
  await CLK15(pg, '.gbtns [data-go="gallery"]'); await pg.waitForSelector('[data-gmode="shot"]', { timeout: 4000 }).catch(() => null); return CLK15(pg, '[data-gmode="shot"]'); };
const EV15 = (pg, fn, arg) => pg.evaluate(fn, arg).catch(e => ({ evalError: String(e).slice(0, 160) }));
const UNSHEET15 = (pg) => pg.evaluate(() => { const s = document.getElementById('scrim'); if (s) s.click(); }).catch(() => {});
const STRIPTXT15 = () => ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim();
const STRIP15 = (pg) => EV15(pg, () => { const s = document.getElementById('qstrip'); if (!s) return null; const r = s.getBoundingClientRect(), tb = document.querySelector('.tabbar'), tr = tb ? tb.getBoundingClientRect() : null;
  return { text: s.innerText.replace(/\s+/g, ' ').trim(), net: ((s.querySelector('.qnet') || {}).textContent || ''), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth, vh: innerHeight, tbTop: tr ? Math.round(tr.top) : null, btns: [...s.querySelectorAll('button')].map(b => b.textContent.trim()) }; });
/* the queue's own database as the page holds it (never opened here unless it exists, so the check cannot create it) */
const QREAD15 = (pg) => EV15(pg, async () => { const name = window.PERCH_QUEUE_DB; const list = indexedDB.databases ? await indexedDB.databases() : []; if (!list.some(d => d.name === name)) return { none: true, name };
  return await new Promise(res => { const rq = indexedDB.open(name); rq.onerror = () => res({ err: 'open' }); rq.onsuccess = () => { const d = rq.result; if (!d.objectStoreNames.contains('items') || !d.objectStoreNames.contains('blobs')) { d.close(); return res({ nostores: true }); }
    const t = d.transaction(['items', 'blobs']), out = {}; t.objectStore('items').getAll().onsuccess = e => { out.items = e.target.result; }; t.objectStore('blobs').getAll().onsuccess = e => { out.blobs = e.target.result.map(b => ({ id: b.id, size: b.orig ? b.orig.size : b.buf ? b.buf.byteLength : -1 })); };
    t.oncomplete = () => { d.close(); res(out); }; t.onerror = () => { d.close(); res({ err: 'tx' }); }; }; }); });
const OPEN15 = async (pg, pid, desk) => { if (desk) { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, (id) => !!document.querySelector('.ctable button.tname[data-pid="' + id + '"]'), pid, 4000); } await CLK15(pg, desk ? '.ctable button.tname[data-pid="' + pid + '"]' : '.pcard[data-pid="' + pid + '"]'); return WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 0, null, 8000); };
const PHOTOINS15 = () => window.__calls.inserts.filter(i => i.table === 'project_photos').length;

/* 1, 2, 4: a photo goes into the queue first, shows at once, then goes up in order and leaves the queue */
await RUN15('queue first', { __upDelay: 400 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(0));
  o.strip0 = await WAITF(pg, () => !!document.getElementById('qstrip'), null, 1500);
  o.db = await QREAD15(pg);
  o.view = await EV15(pg, () => { const f = document.querySelector('#gal .ph'); return { first: f ? f.getAttribute('data-ph') : '', badge: f && f.querySelector('.qb') ? f.querySelector('.qb').textContent : '', label: f ? f.getAttribute('aria-label') : '', all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim(), strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), inserts: window.__calls.inserts.length }; });
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000);
  o.calls = await EV15(pg, () => ({ ups: window.__calls.uploads.map(u => u.path), ins: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => ({ sp: i.row.storage_path, op: i.row.original_path, ups: i.ups })) }));
  o.gone = await WAITF(pg, () => !document.getElementById('qstrip'), null, 4000);
  o.toast = await EV15(pg, () => (document.getElementById('toast') || {}).textContent || '');
  o.db2 = await QREAD15(pg);
});
{ const o = LD['queue first'] || {}, it = o.db && o.db.items && o.db.items[0], id = it ? it.id : '?', c = o.calls || {};
  ok(!!it && o.db.items.length === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(it.id) && it.kind === 'photo' && Array.isArray(it.needs) && it.needs.length === 0 && it.email === 'rep@cardinal.test' && it.pid === 'a1' && it.source === 'library' && /^[0-9a-f]{64}$/.test(it.sha || '') && !!it.at && !!o.db.blobs && o.db.blobs.length === 1 && o.db.blobs[0].size === JPF(0).buffer.length,
    'perch 15 (1): a photo goes into the phone\'s own queue (IndexedDB) before anything is sent: the original file byte for byte, an id made on the phone, who took it, the client, the source, the time and its fingerprint', o.db && o.db.items ? { items: o.db.items.map(x => Object.assign({}, x, { sha: x.sha ? x.sha.slice(0, 8) : x.sha })), blobs: o.db.blobs } : o.db);
  ok(!!o.view && o.view.first === 'q:' + id && /^(Waiting|Sending…)$/.test(o.view.badge) && /, (waiting|sending…)$/.test(o.view.label || '') && o.view.all === 'All 131' && /^(Sending…|1 photo waiting)/.test(o.view.strip) && o.view.inserts === 0,
    'perch 15 (2): it shows at once, first among the client\'s photos, from the copy on the phone, tagged Waiting or Sending…, counted ("All 131"), with the strip at the bottom, before anything reached the database', o.view);
  ok(o.sent && Array.isArray(c.ups) && c.ups.join('|') === ['projects/a1/orig/' + id + '.jpg', 'projects/a1/' + id + '.jpg', 'projects/a1/' + id + '-t.jpg'].join('|') && c.ins.length === 1 && c.ins[0].sp === 'projects/a1/' + id + '.jpg' && c.ins[0].op === 'projects/a1/orig/' + id + '.jpg' && c.ins[0].ups === 3,
    'perch 15 (1): it goes up in order: the original at projects/<client>/orig/<id>, then the display copy and the tile at paths made from the same id, and only then the photo row', c);
  ok(o.gone && o.toast === 'Saved 1 photo.' && !!o.db2 && Array.isArray(o.db2.items) && o.db2.items.length === 0 && Array.isArray(o.db2.blobs) && o.db2.blobs.length === 0,
    'perch 15 (1, 4): once its row is in it leaves the queue (file and all), the strip goes and a short "Saved 1 photo." shows', { gone: o.gone, toast: o.toast, db2: o.db2 }); }

/* 2: replaced in one step, frame by frame */
await RUN15('no flicker', { __srvMode: true }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.evaluate(() => { window.__fr = []; const tick = () => { const g = document.getElementById('gal'); if (g) window.__fr.push([g.querySelectorAll('.ph[data-ph^="q:"]').length, [...g.querySelectorAll('.ph:not([data-ph^="q:"]) img')].filter(i => /^blob:|^https:\/\/example\.test\/projects\/a1\//.test(i.getAttribute('src') || '')).length]); if (window.__fr.length < 3000) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }).catch(() => {});
  await pg.setInputFiles('#libIn', JPF(1));
  o.sent = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.inserts.length === 1, null, 10000);
  await pg.waitForTimeout(900);
  o.fr = await EV15(pg, () => window.__fr.slice());
  o.realSrc = await EV15(pg, () => { const t = document.querySelector('#gal .ph:not([data-ph^="q:"]) img'); return t ? (t.getAttribute('src') || '').slice(0, 12) : null; });
  o.rows = SRV15.rows.length;
}, { srv: { delay: 300 } });
{ const o = LD['no flicker'] || {}, fr = Array.isArray(o.fr) ? o.fr : [], i0 = fr.findIndex(f => f[0] + f[1] > 0), tail = i0 === -1 ? [] : fr.slice(i0), bad = tail.filter(f => f[0] + f[1] !== 1).length, last = fr[fr.length - 1] || [];
  ok(o.sent && o.rows === 1 && i0 !== -1 && fr[i0][0] === 1 && bad === 0 && last[0] === 0 && last[1] === 1 && tail.filter(f => f[0] === 1).length >= 3 && /^blob:/.test(o.realSrc || ''),
    'perch 15 (2): the waiting photo is replaced by the saved one in one step, frame by frame: never a frame with neither (a flash) or both (a double), and the saved one keeps the phone\'s copy as its tile', { sent: o.sent, rows: o.rows, frames: fr.length, firstShown: i0 === -1 ? null : fr[i0], badFrames: bad, last, waitingFrames: tail.filter(f => f[0] === 1).length, realSrc: o.realSrc }); }

/* 2: the counts while a photo waits and after it lands */
await RUN15('counts while waiting', { __marks: true, __upDelay: 700 }, [], async (pg, o) => {
  const NUMS = () => EV15(pg, () => ({ chips: [...document.querySelectorAll('[data-filt]')].map(b => b.textContent.trim()).join('|'), head: ((document.querySelector('.ghead h2') || {}).textContent || '').replace(/\s+/g, ' ').trim(), tiles: document.querySelectorAll('#gal .ph').length, q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length }));
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await CLK15(pg, '[data-filt="before"]'); o.f = await WAITF(pg, () => /^Before 60$/.test(((document.querySelector('[data-filt="before"]') || {}).textContent || '').trim()) && document.querySelectorAll('#gal .ph').length === 50, null, 5000);
  await pg.setInputFiles('#libIn', JPF(2));
  await WAITF(pg, () => !!document.getElementById('qstrip'), null, 1500); o.during = await NUMS();
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000); await pg.waitForTimeout(800);
  o.after = await NUMS();
  await CLK15(pg, '.tabbar [data-go="home"]'); await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('[data-card="a1"]'), null, 4000);
  o.card = await EV15(pg, () => ((document.querySelector('[data-card="a1"] .meta') || {}).textContent || '').trim());
});
{ const o = LD['counts while waiting'] || {}, d = o.during || {}, a = o.after || {};
  ok(o.f && /^All 131\|Before 61\|/.test(d.chips || '') && d.head === 'Photos 131' && d.q === 1 && d.tiles === 51 && /^All 131\|Before 61\|/.test(a.chips || '') && a.head === 'Photos 131' && a.q === 0 && a.tiles === 50 && /(^|\D)131(\D|$)/.test(o.card || ''),
    'perch 15 (2): the counts are right while a photo waits (All 131, Before 61, Photos 131, shown among the Before photos) and after it lands (still 131 and 61, never counted twice); the client card says 131', o); }

/* 3, 4: tried again after 2 s, 5 s, 15 s, 60 s (here at 1/50 speed); after 5 failures "Couldn't send" with Retry and
   Save to phone */
await RUN15('backoff', { PERCH_Q_SCALE: 0.02, __upFail: true }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(3, 'keep.jpg'));
  o.bad = await WAITF(pg, () => /Couldn’t send/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 6000);
  o.state = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), btns: [...document.querySelectorAll('#qstrip button')].map(b => b.textContent.trim()), badge: ((document.querySelector('#gal .ph[data-ph^="q:"] .qb') || {}).textContent || ''), ts: window.__calls.uploads.map(u => u.t), toast: (document.getElementById('toast') || {}).textContent || '' }));
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 4000 }).catch(() => null), CLK15(pg, '#qstrip [data-qsave]')]);
  if (dl) { try { const p = await dl.path(); o.saved = { name: dl.suggestedFilename(), same: fs.readFileSync(p).equals(JPF(3).buffer) }; } catch (e) { o.saved = { err: String(e).slice(0, 80) }; } }
  await pg.evaluate(() => { window.__upFail = false; }).catch(() => {});
  o.retry = await CLK15(pg, '#qstrip [data-qretry]');
  o.landed = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 6000);
});
{ const o = LD['backoff'] || {}, s = o.state || {}, ts = Array.isArray(s.ts) ? s.ts : [], gaps = ts.slice(1, 5).map((t, i) => t - ts[i]), want = [40, 100, 300, 1200];
  ok(ts.length >= 5 && gaps.length === 4 && gaps.every((x, i) => x >= want[i] - 5 && x <= want[i] + 600), 'perch 15 (3): a send that fails is tried again after 2 s, 5 s, 15 s and 60 s (then every 2 minutes), here at 1/50 speed', { gaps, tries: ts.length });
  ok(o.bad && /^Couldn’t send 1 photo/.test(s.strip || '') && (s.btns || []).join('|') === 'Retry|Save to phone' && s.badge === 'Couldn’t send' && !/Not saved|Saved 0/.test(s.toast || ''), 'perch 15 (4): after 5 failed tries the strip says "Couldn’t send" with Retry and Save to phone, the photo carries the same tag, and no toast stands in for it', s);
  ok(!!o.saved && o.saved.same === true && /^perch-photo-.*\.jpg$/.test(o.saved.name || ''), 'perch 15 (4): Save to phone downloads the original file, byte for byte', o.saved || null);
  ok(o.retry && o.landed, 'perch 15 (4): Retry sends it once the trouble is gone, and the strip goes', { retry: o.retry, landed: o.landed }); }

/* 4: the strip on a phone, an iPad, a computer and a 3440 monitor, with no signal: above the bottom bar (or at the
   foot beside the side menu and the chat), its words, 44px buttons, 11px text, 4.5:1, never over the page's end */
const STRIPRUN15 = (key, o2, desk, viewer) => RUN15(key, {}, [], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard'); o.open = await OPEN15(pg, 'a1', desk);
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.net0 = await STRIP15(pg);
  const FACTS = () => EV15(pg, () => [...document.querySelectorAll('.fact')].map(f => f.textContent.replace(/\s+/g, ' ').trim()));
  if (desk) o.facts0 = await FACTS();
  await pg.setInputFiles('#libIn', JPF(4)); await WAITF(pg, () => /1 photo waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000); o.one = await STRIP15(pg);
  await pg.setInputFiles('#libIn', JPF(5)); await WAITF(pg, () => /2 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000); o.two = await STRIP15(pg);
  if (desk) o.facts = await FACTS();
  o.floor = await EV15(pg, FLOOR, '#qstrip'); o.contrast = await EV15(pg, CONTRAST, '#qstrip');
  await pg.evaluate(() => window.scrollTo(0, 1e7)).catch(() => {}); await pg.waitForTimeout(300);
  o.cover = await EV15(pg, () => { const s = document.getElementById('qstrip'), e = document.getElementById('earlier'); if (!s || !e) return { missing: [s ? '' : '#qstrip', e ? '' : '#earlier'].filter(Boolean).join() }; return { earlierBottom: Math.round(e.getBoundingClientRect().bottom), stripTop: Math.round(s.getBoundingClientRect().top) }; });
  await pg.evaluate(() => window.scrollTo(0, 0)).catch(() => {}); await pg.waitForTimeout(150);
  if (viewer) {
    o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]');
    o.viewer = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { head: (v.querySelector('.shead b') || {}).textContent || '', cap: (v.querySelector('.cap') || {}).textContent || '', img: ((v.querySelector('.pic img') || {}).src || '').slice(0, 5), btns: [...v.querySelectorAll('.vacts button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) }; }) } : null; });
    await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(150); o.vclosed = await EV15(pg, () => !document.getElementById('viewer'));
  }
  if (!desk) { await CLK15(pg, '.tabbar [data-go="took"]'); await pg.waitForTimeout(300); o.took = await STRIP15(pg); }
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.inserts.filter(i => i.table === 'project_photos').length === 2, null, 10000);
}, o2);
await STRIPRUN15('the strip on a phone', {}, false, true);
await STRIPRUN15('the strip on an iPad', { vp: { width: 1194, height: 834 }, touch: true }, false, false);
await STRIPRUN15('the strip at a computer', { vp: DESK }, true, false);
await STRIPRUN15('the strip on a 3440 monitor', { vp: WIDE }, true, false);
for (const [k, desk] of [['the strip on a phone', false], ['the strip on an iPad', false], ['the strip at a computer', true], ['the strip on a 3440 monitor', true]]) {
  const o = LD[k] || {}, one = o.one || {}, two = o.two || {}, f = o.floor || {}, ct = o.contrast || {}, cv = o.cover || {}, tk = o.took || {};
  const NET = /^No signal\. You’re still signed in\. Photos will send when it’s back\./;
  const at = desk ? Math.abs(two.bottom - two.vh) <= 1 && two.left === 340 && two.right === two.vw : Math.abs(two.bottom - two.tbTop) <= 1 && two.left === 0 && two.right === two.vw;
  /* after the review: on a phone the strip is one row (56px at most): the short no-signal line alone, then "No signal ·
     1 photo waiting" and "No signal · 2 photos waiting · Retry all"; wider screens keep the whole line above the row */
  const words = k === 'the strip on a phone'
    ? !!o.net0 && o.net0.text === 'No signal. You’re still signed in.' && o.net0.h <= 56 && one.text === 'No signal · 1 photo waiting' && one.h <= 56 && two.text === 'No signal · 2 photos waiting · Retry all' && two.h <= 56 && tk.text === two.text && tk.h <= 56
    : !!o.net0 && NET.test(o.net0.text || '') && NET.test(one.text || '') && /1 photo waiting$/.test(one.text || '') && NET.test(two.text || '') && /2 photos waiting\s*·\s*Retry all$/.test(two.text || '') && (desk || /2 photos waiting/.test(tk.text || ''));
  ok(words && (two.btns || []).join('|') === 'Retry all' && at && (desk || Math.abs(tk.bottom - tk.tbTop) <= 1) && o.sent,
    'perch 15 (4): ' + k.replace('the strip ', '') + ', with no signal the strip says so, then "1 photo waiting", then "2 photos waiting · Retry all", ' + (desk ? 'at the foot of the page from the side menu to the right edge (perch 26b: no docked chat)' : 'just above the bottom bar, on To OK too') + (k === 'the strip on a phone' ? '; after the review, on a phone in one row of 56px at most ("No signal · 2 photos waiting · Retry all")' : '') + '; back online both send and it goes', { net0: o.net0, one, two, took: desk ? undefined : tk, sent: o.sent });
  ok(Array.isArray(f.bad) && f.bad.length === 0 && Array.isArray(f.tiny) && f.tiny.length === 0 && Array.isArray(ct.low) && ct.low.length === 0 && ct.n >= 2 && cv.earlierBottom != null && cv.earlierBottom <= cv.stripTop + 1,
    'perch 15 (4): ' + k.replace('the strip ', '') + ', the strip\'s buttons are 44px, its text 11px or more and 4.5:1 or more, and the end of the page (Show earlier) scrolls clear of it', { floor: f, contrast: ct.low ? { n: ct.n, low: ct.low } : ct, cover: cv });
}
{ const num = (a, w) => { const s = (Array.isArray(a) ? a : []).find(x => x.startsWith(w)); return s == null ? null : parseInt(s.slice(w.length), 10); };
  const fs2 = ['the strip at a computer', 'the strip on a 3440 monitor'].map(k => ({ k, f0: (LD[k] || {}).facts0, f1: (LD[k] || {}).facts }));
  ok(fs2.every(x => num(x.f0, 'Photos') === 130 && num(x.f1, 'Photos') === 132 && num(x.f1, 'Added today') === num(x.f0, 'Added today') + 2 && (x.f1 || []).some(s => /^Last photo\s*just now$/.test(s))),
    'perch 15 (2): at a computer the facts above the photos count the waiting photos too (Photos 130 to 132, Added today up by 2, Last photo just now), on 1720 and 3440', fs2); }
{ const o = LD['the strip on a phone'] || {}, v = o.viewer || {};
  ok(o.vopen && v.head === 'Waiting to send' && /^Kept on this phone until it reaches Cardinal\./.test(v.cap || '') && v.img === 'blob:' && (v.btns || []).map(b => b.t).join('|') === 'Retry|Save to phone' && (v.btns || []).every(b => b.w >= 44 && b.h >= 44) && o.vclosed === true,
    'perch 15 (2, 4): a waiting photo opens from the phone\'s copy, says "Waiting to send" and "Kept on this phone until it reaches Cardinal.", with Retry and Save to phone (44px); Esc closes it', { vopen: o.vopen, viewer: v, closed: o.vclosed }); }

/* 5: Perch's own service worker, over http: opens with no signal, signed in, on the last list */
LD['service worker'] = {};
try { const o = LD['service worker']; const dir = path.dirname(file);
  /* after the review: the page can be answered with a server error (503) or not at all (hang), and /api/x answers */
  let SWMODE = 'ok'; const HUNG = [];
  const srv = http.createServer((q, s) => { const u = decodeURIComponent((q.url || '').split('?')[0]); let p = null;
    if ((u === '/perch/' || u === '/perch/index.html') && SWMODE === '503') { s.writeHead(503, { 'content-type': 'text/html', 'cache-control': 'no-store' }); return s.end('<!doctype html><title>down</title><p id="down">Service Unavailable</p>'); }
    if ((u === '/perch/' || u === '/perch/index.html') && SWMODE === 'hang') { HUNG.push(s); return; }
    if (u === '/api/x') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end('{"api":1}'); }
    if (u === '/perch/' || u === '/perch/index.html') p = file; else if (/^\/perch\/[a-z0-9._-]+$/i.test(u)) p = path.join(dir, u.slice(7));
    if (!p || !fs.existsSync(p) || !fs.statSync(p).isFile()) { s.writeHead(404, { 'cache-control': 'no-store' }); return s.end('no'); }
    const ext = path.extname(p).toLowerCase(); s.writeHead(200, { 'content-type': ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'application/javascript' : ext === '.json' ? 'application/json' : ext === '.png' ? 'image/png' : 'application/octet-stream', 'cache-control': 'no-store' }); s.end(fs.readFileSync(p)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const BASE = 'http://127.0.0.1:' + srv.address().port;
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.route('**/*', r => { const u = r.request().url(); return u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: /supabase-js|\.js(\?|$)/.test(u) ? 'application/javascript' : 'text/css', body: '' }); });
  await T('perch 15: the service worker', async () => {
    const pg = await PG14(c, {}, [], 'p15 sw');
    await pg.goto(BASE + '/perch/'); o.home = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 8000);
    o.reg = await EV15(pg, () => navigator.serviceWorker ? Promise.race([navigator.serviceWorker.ready.then(r => r.scope), new Promise(r => setTimeout(() => r(null), 5000))]) : null);
    await pg.reload().catch(() => {}); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 8000);
    o.ctl = await EV15(pg, () => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
    await c.setOffline(true);
    try { await pg.reload({ timeout: 8000 }); o.off = 'ok'; } catch (e) { o.off = String(e).slice(0, 100); }
    o.offHome = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal\. You’re still signed in\./.test(((document.getElementById('qstrip') || {}).innerText || '')) && !document.getElementById('si'), null, 8000);
    await c.setOffline(false); await pg.waitForTimeout(200);
    /* after the review: the page itself asks for Cardinal's /api and the database (a supabase address); neither may be
       kept. Then the server answers the page with a 503, then not at all: Perch opens from the kept copy both times */
    o.asked = await EV15(pg, async () => { const a = await fetch('/api/x').then(r => r.status, e => 'err'); const b = await fetch('https://abcdefgh.supabase.co/rest/v1/projects?select=id', { mode: 'no-cors' }).then(r => r.type, e => 'err'); return [a, b]; });
    await pg.waitForTimeout(400);
    o.caches = await EV15(pg, async () => { const out = []; for (const k of await caches.keys()) { const cc = await caches.open(k); for (const r of await cc.keys()) out.push(k + ' ' + r.url); } return out; });
    SWMODE = '503';
    try { await pg.reload({ timeout: 8000 }); o.r503 = 'ok'; } catch (e) { o.r503 = String(e).slice(0, 100); }
    o.home503 = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && !document.getElementById('down'), null, 6000);
    SWMODE = 'hang'; const th = Date.now();
    try { await pg.reload({ timeout: 9000 }); o.rHang = 'ok'; } catch (e) { o.rHang = String(e).slice(0, 100); }
    o.homeHang = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6, null, 4000); o.hangMs = Date.now() - th;
    SWMODE = 'ok';
  });
  HUNG.forEach(s => { try { s.destroy(); } catch (e) {} });
  try { execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'sw.js'], { cwd: process.cwd(), stdio: 'ignore' }); o.rootSw = true; } catch (e) { o.rootSw = false; }
  await c.close().catch(() => {}); srv.close(); } catch (e) { ok(false, 'perch 15: the service-worker check could not run on this build: ' + String(e).slice(0, 160)); }
{ const o = LD['service worker'] || {}, cs = Array.isArray(o.caches) ? o.caches : [];
  ok(o.home && typeof o.reg === 'string' && /\/perch\/$/.test(o.reg) && o.ctl === true && o.off === 'ok' && o.offHome && cs.some(u => / http:\/\/127\.0\.0\.1:\d+\/perch\/$/.test(u)) && Array.isArray(o.asked) && o.asked[0] === 200 && o.asked[1] === 'opaque' &&!cs.some(u => /supabase\.(co|in)\/|\/api\/|\/rest\/v1|\/storage\/v1|\/auth\/v1|realtime/.test(u)) && o.rootSw === true,
    'perch 15 (5): Perch registers its own service worker (scope /perch/); reloaded with no signal it opens from the kept copy, signed in, on the last client list with "No signal. You’re still signed in."; after the page itself asked for /api/x and a supabase address, neither is kept (nothing from the database, sign-in, storage or /api); the Cardinal app\'s /sw.js is unchanged', Object.assign({}, o, { caches: cs.slice(0, 12) }));
  ok(o.r503 === 'ok' && o.home503 && o.rHang === 'ok' && o.homeHang && o.hangMs < 8000,
    'perch 15 (5, after the review): when the server answers the page with an error (503) Perch opens from its kept copy, not the error page; when it does not answer at all Perch opens from the kept copy after about 3.5 s, not a blank wait', { r503: o.r503, home503: o.home503, rHang: o.rHang, homeHang: o.homeHang, hangMs: o.hangMs }); }

/* 7: the field test. No signal, 5 photos through the real camera input, Perch closed and opened again with no signal,
   then the signal back */
await RUN15('field test', { __qdbName: 'perch-queue-field15' }, [], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.n = [];
  for (let k = 0; k < 5; k++) { await pg.setInputFiles('#camIn', JPF(6 + k, 'cam' + k + '.jpg')); o.n.push(await WAITF(pg, (n) => new RegExp('^(No signal · )?' + n + ' photos? waiting').test(((((document.getElementById('qstrip') || {}).querySelector || (() => null)).call(document.getElementById('qstrip') || document, '.qrow') || {}).textContent || '').trim()), k + 1, 3000)); }
  o.ins0 = await EV15(pg, () => window.__calls.inserts.length);
  await pg.close();
  const p2 = await PG14(c, { __qdbName: 'perch-queue-field15' }, [], 'p15 field test (2)');
  await p2.goto(P15).catch(e => { o.gotoErr = String(e).slice(0, 100); });
  o.home = await WAITF(p2, () => document.querySelectorAll('#home .pcard').length === 6, null, 8000);
  /* after the review: on a phone the strip is one row with no signal */
  o.strip = await WAITF(p2, () => { const s = document.getElementById('qstrip'), t = s ? s.innerText.replace(/\s+/g, ' ').trim() : ''; return t === 'No signal · 5 photos waiting · Retry all' && s.getBoundingClientRect().height <= 56; }, null, 6000);
  o.stripText = await EV15(p2, () => { const s = document.getElementById('qstrip'); return s ? { t: s.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(s.getBoundingClientRect().height) } : null; });
  o.upd = await EV15(p2, () => ({ hupdQ: document.querySelectorAll('#hupd .qb').length, signin: !!document.getElementById('si') }));
  await CLK15(p2, '.hsec [data-go="recents"]');
  o.rec = await WAITF(p2, () => document.querySelectorAll('#rec .ph .qb').length === 4 && /added 5 photos/.test((document.getElementById('rec') || {}).textContent || ''), null, 4000);
  await CLK15(p2, '.tabbar [data-go="home"]'); await WAITF(p2, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open2 = await OPEN15(p2, 'a1');
  o.gal = await EV15(p2, () => ({ q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, badges: [...document.querySelectorAll('#gal .ph[data-ph^="q:"] .qb')].map(b => b.textContent).join('|'), imgs: [...document.querySelectorAll('#gal .ph[data-ph^="q:"] img')].filter(i => /^blob:/.test(i.src)).length }));
  await c.setOffline(false);
  o.sent = await WAITF(p2, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 5 && !document.getElementById('qstrip'), null, 20000);
  await p2.waitForTimeout(700);
  o.calls = await EV15(p2, () => { const ins = window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.row); return { ins: ins.length, ups: window.__calls.uploads.length, upPaths: new Set(window.__calls.uploads.map(u => u.path)).size, shas: new Set(ins.map(r => r.original_sha256)).size, paths: new Set(ins.map(r => r.storage_path)).size, lat: ins.filter(r => Math.abs(r.lat - 39.8876) < 1e-6).length, cam: ins.filter(r => r.source === 'camera' && !!r.taken_at).length, by: [...new Set(ins.map(r => r.created_by))].join() }; });
  o.gal2 = await EV15(p2, () => ({ q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim() }));
});
{ const o = LD['field test'] || {}, k = o.calls || {}, gl = o.gal || {};
  ok(Array.isArray(o.n) && o.n.length === 5 && o.n.every(Boolean) && o.ins0 === 0, 'perch 15 (7, field test): with no signal, 5 photos through the real camera input each join the queue at once (the strip counts 1 to 5) and nothing is sent', { n: o.n, ins: o.ins0 });
  ok(o.home && o.strip && !(o.upd || {}).signin && (o.upd || {}).hupdQ >= 1 && o.rec && gl.q === 5 && gl.imgs === 5 && /^(Waiting\|){4}Waiting$/.test(gl.badges || ''), 'perch 15 (7, field test): closed and opened again with no signal, Perch opens signed in on the last client list with "No signal · 5 photos waiting · Retry all" (one row on the phone), and the 5 photos show tagged Waiting in the client\'s photos, in Updates and in Recents ("added 5 photos"), from the copies on the phone', { home: o.home, strip: o.strip, stripText: o.stripText, upd: o.upd, rec: o.rec, gal: gl, gotoErr: o.gotoErr });
  ok(o.sent && k.ins === 5 && k.ups === 15 && k.upPaths === 15 && k.shas === 5 && k.paths === 5 && k.lat === 5 && k.cam === 5 && k.by === 'rep@cardinal.test' && (o.gal2 || {}).q === 0 && (o.gal2 || {}).all === 'All 135', 'perch 15 (7, field test): back online all 5 land exactly once (5 rows, 15 files, each with its place and time), the strip goes and the client counts 135', { sent: o.sent, calls: k, gal2: o.gal2 }); }

/* 1, 7: exactly once against a server that fails an insert once, loses an insert's answer, or loses an upload's answer */
const H15 = (key, set) => RUN15(key, { __srvMode: true, PERCH_Q_SCALE: 0.05 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(11));
  o.done = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.uploads.length >= 3, null, 10000); await pg.waitForTimeout(500);
  o.srv = { rows: SRV15.rows.length, objs: Object.keys(SRV15.objs).length, ups: SRV15.ups.length, ins: SRV15.ins, removed: SRV15.removed.length };
}, { srv: set });
await H15('an insert that fails once', { insertFail: 1 });
await H15('an insert whose answer is lost', { insertLost: 1 });
await H15('an upload whose answer is lost', { uploadLost: 1 });
{ const a = LD['an insert that fails once'] || {}, b = LD['an insert whose answer is lost'] || {}, u = LD['an upload whose answer is lost'] || {};
  ok(a.done && !!a.srv && a.srv.rows === 1 && a.srv.ins === 2 && a.srv.objs === 3 && a.srv.ups === 3 && a.srv.removed === 0, 'perch 15 (1, 7): an insert that fails once after the uploads is tried again without sending the files again, and gives exactly 1 row', a.srv || a);
  ok(b.done && !!b.srv && b.srv.rows === 1 && b.srv.ins === 1 && b.srv.objs === 3 && b.srv.removed === 0, 'perch 15 (1): an insert that reached the database but whose answer was lost is found by its path and not written twice', b.srv || b);
  ok(u.done && !!u.srv && u.srv.rows === 1 && u.srv.objs === 3 && u.srv.ups === 4 && u.srv.removed === 0, 'perch 15 (1): an upload that reached storage but whose answer was lost: the next try finds the file there ("already exists", checked by name and size) and goes on: one copy of each file, 1 row', u.srv || u); }

/* 3, 7: two tabs on one phone send one photo at a time between them, each photo once (with navigator.locks, and with
   the lease kept in the queue when a browser has no locks) */
const I15 = async (key, dbName, extra) => { LD[key] = {}; const o = LD[key]; let c = null;
  try { c = await CTX15({ srv: { delay: 150 } }); const flags = { __srvMode: true, __qdbName: dbName, PERCH_Q_SCALE: 0.05 };
    const p1 = await PG14(c, flags, extra, 'p15 ' + key), p2 = await PG14(c, flags, extra, 'p15 ' + key + ' (2)');
    await T('perch 15: ' + key, async () => {
      await Promise.all([p1.goto(P15), p2.goto(P15)]); await p1.waitForSelector('#home .pcard'); await p2.waitForSelector('#home .pcard');
      o.open = [await OPEN15(p1, 'a1'), await OPEN15(p2, 'a1')];
      o.locks = await EV15(p1, () => !!navigator.locks);
      await Promise.all([p1.setInputFiles('#libIn', [JPF(12, 'two-a.jpg'), JPF(13, 'two-b.jpg')]), p2.setInputFiles('#libIn', [JPF(0, 'two-c.jpg'), JPF(1, 'two-d.jpg')])]);
      const t0 = Date.now(); while (SRV15.rows.length < 4 && Date.now() - t0 < 20000) await new Promise(r => setTimeout(r, 100));
      await WAITF(p1, () => !document.getElementById('qstrip'), null, 4000); await WAITF(p2, () => !document.getElementById('qstrip'), null, 4000); await p1.waitForTimeout(300);
      o.srv = { rows: SRV15.rows.length, paths: new Set(SRV15.rows.map(r => r.storage_path)).size, objs: Object.keys(SRV15.objs).length, ups: SRV15.ups.length, ins: SRV15.ins, maxIn: SRV15.maxIn };
      o.strips = [await EV15(p1, () => !!document.getElementById('qstrip')), await EV15(p2, () => !!document.getElementById('qstrip'))];
    }); } catch (e) { ok(false, 'perch 15: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); }
  if (c) await c.close().catch(() => {}); };
const NOLOCKS15 = () => { try { Object.defineProperty(Navigator.prototype, 'locks', { get() { return undefined; }, configurable: true }); } catch (e) {} };
await I15('two tabs', 'perch-queue-two15');
await I15('two tabs, no navigator.locks', 'perch-queue-two15b', [NOLOCKS15]);
for (const k of ['two tabs', 'two tabs, no navigator.locks']) { const o = LD[k] || {}, s = o.srv || {};
  ok(s.rows === 4 && s.paths === 4 && s.objs === 12 && s.ups === 12 && s.ins === 4 && s.maxIn === 1 && (o.strips || []).join() === 'false,false' && o.locks === (k === 'two tabs'),
    'perch 15 (3, 7): ' + (k === 'two tabs' ? 'two tabs on one phone' : 'two tabs on a browser with no navigator.locks (a lease kept in the queue instead)') + ' send one photo at a time between them, each once: 4 photos added in both tabs at once give 4 rows and 12 files, and both strips go', o); }

/* 1, 5: a photo queued by one person is never sent after someone else signs in; sign-out works with no signal */
await RUN15('another person signs in', { __auth: 1 }, [], async (pg, o, c) => {
  const SIGNIN = async (email) => { await WAITF(pg, () => !!document.getElementById('si'), null, 5000); await pg.fill('#siEmail', email).catch(() => {}); await pg.fill('#siPass', 'x').catch(() => {}); await CLK15(pg, '#si .primary'); return WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000); };
  const OUT = async () => { await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="signout"]'); return WAITF(pg, () => !!document.getElementById('si'), null, 6000); };
  await pg.goto(P15); o.inA = await SIGNIN('rep@cardinal.test');
  o.open = await OPEN15(pg, 'a1'); await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(2, 'a.jpg')); o.q = await WAITF(pg, () => /1 photo waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  o.outA = await OUT();
  o.store = await EV15(pg, () => ({ auth: localStorage.getItem('cr-perch-auth'), last: localStorage.getItem('perch.last.rep@cardinal.test'), strip: !!document.getElementById('qstrip') }));
  await c.setOffline(false); await pg.waitForTimeout(200);
  o.inB = await SIGNIN('crew@cardinal.test'); await pg.waitForTimeout(1500);
  o.asB = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'project_photos').length, ups: window.__calls.uploads.length, note: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim() }));
  o.outB = await OUT(); o.inA2 = await SIGNIN('rep@cardinal.test');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000);
  o.row = await EV15(pg, () => { const r = (window.__calls.inserts.find(i => i.table === 'project_photos') || {}).row || {}; return { by: r.created_by, who: r.taken_by, n: window.__calls.inserts.filter(i => i.table === 'project_photos').length }; });
});
{ const o = LD['another person signs in'] || {}, s = o.store || {}, b = o.asB || {};
  ok(o.inA && o.q && o.outA && s.auth === null && s.last === null && !s.strip, 'perch 15 (5): signing out with no signal still signs out: the kept sign-in and the kept client list leave the phone (the waiting photo stays in the queue)', { q: o.q, out: o.outA, store: s });
  ok(o.inB && b.ins === 0 && b.ups === 0 && /1 photo waits for Rep to sign in\./.test(b.note || ''), 'perch 15 (1): a photo queued by one person is never sent after someone else signs in on that phone; the strip says whose sign-in it waits for', b);
  ok(o.inA2 && o.sent && !!o.row && o.row.by === 'rep@cardinal.test' && o.row.who === 'rep' && o.row.n === 1, 'perch 15 (1): when the person who took it signs in again it is sent as theirs, once', o.row); }

/* 5: a sign-in whose refresh fails with no signal stays signed in, on the kept list; sign-out still clears it */
await RUN15('a sign-in that cannot refresh', { __auth: 1, __expired: 1 }, [() => { try { if (!sessionStorage.getItem('k15')) { sessionStorage.setItem('k15', '1'); localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: 'rep@cardinal.test' } })); } } catch (e) {} }], async (pg, o, c) => {
  await pg.goto(P15); o.home = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000);
  await c.setOffline(true); await pg.reload().catch(() => {});
  o.off = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal\. You’re still signed in\./.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 6000);
  o.state = await EV15(pg, () => ({ signin: !!document.getElementById('si'), user: !!window.Perch.state.user, auth: !!localStorage.getItem('cr-perch-auth') }));
  await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="signout"]'); o.out = await WAITF(pg, () => !!document.getElementById('si'), null, 5000);
  o.after = await EV15(pg, () => ({ auth: localStorage.getItem('cr-perch-auth'), last: localStorage.getItem('perch.last.rep@cardinal.test') }));
  await c.setOffline(false);
});
{ const o = LD['a sign-in that cannot refresh'] || {}, s = o.state || {}, a = o.after || {};
  ok(o.home && o.off && !s.signin && s.user && s.auth && o.out && a.auth === null && a.last === null, 'perch 15 (5): when the sign-in cannot be refreshed for want of a signal Perch stays signed in on the kept client list (not the sign-in screen); signing out then clears both', o); }

/* 6: on a phone and an iPad the camera opens straight away; the place starts loading with the client page and on the press */
const CAMRUN15 = (key, o2) => RUN15(key, {}, [CLICKS], async (pg, o) => {
  const CL = () => EV15(pg, () => { const c = (window.__clicked || []).slice(); if (window.__clicked) window.__clicked.length = 0; return { clicked: c.join(), sheet: !!document.getElementById('pick'), pid: window.Perch.state.pid, geo: window.__geoCalls }; });
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(300); await CL();
  const g0 = await EV15(pg, () => window.__geoCalls);
  o.open = await OPEN15(pg, 'a1'); await pg.waitForTimeout(200);
  o.onOpen = (await EV15(pg, () => window.__geoCalls)) - g0;
  await CLK15(pg, '#shoot'); await pg.waitForTimeout(250); o.shoot = await CL(); o.shootGeo = (o.shoot.geo || 0) - g0 - o.onOpen; await UNSHEET15(pg);
  o.lib = await EV15(pg, () => { const b = document.getElementById('libBtn'); return b ? { t: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height) } : null; });
  await CLK15(pg, '#libBtn'); await pg.waitForTimeout(150); o.libc = await CL();
  await CLK15(pg, '.tabbar [data-go="home"]'); await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('[data-cam="f6"]'), null, 4000); await CL();
  await CLK15(pg, '[data-cam="f6"]'); await WAITF(pg, () => /Test Fir/.test((document.querySelector('.top h1') || {}).textContent || ''), null, 5000); await pg.waitForTimeout(250); o.card = await CL(); await UNSHEET15(pg);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.querySelector('#pick [data-choose="b2"]'), null, 3000); await CL();
  await CLK15(pg, '#pick [data-choose="b2"]'); await WAITF(pg, () => /Test Birch/.test((document.querySelector('.top h1') || {}).textContent || ''), null, 5000); await pg.waitForTimeout(250); o.choose = await CL(); await UNSHEET15(pg);
}, o2);
await CAMRUN15('the camera on a phone');
await CAMRUN15('the camera on an iPad', { vp: { width: 1194, height: 834 }, touch: true });
for (const k of ['the camera on a phone', 'the camera on an iPad']) { const o = LD[k] || {}, s = o.shoot || {}, cd = o.card || {}, ch = o.choose || {}, w = k === 'the camera on a phone' ? 'on a phone' : 'on an iPad (phone layout)';
  ok(o.open && o.onOpen >= 1 && s.clicked === 'camIn' && !s.sheet && o.shootGeo >= 1 && cd.clicked === 'camIn' && !cd.sheet && cd.pid === 'f6' && ch.clicked === 'camIn' && !ch.sheet && ch.pid === 'b2',
    'perch 15 (6): ' + w + ' the client page\'s camera, a client card\'s camera and the chooser open the camera straight away with no sheet; the place starts loading when the client page opens and again on the press', o);
  ok(!!o.lib && o.lib.t === 'From phone' && o.lib.h >= 44 && (o.libc || {}).clicked === 'libIn', 'perch 15 (6): ' + w + ' a From phone button (44px) by Gallery opens the phone\'s photos straight away', { lib: o.lib, libc: o.libc }); }

/* 6: a photo never waits for the place: a slow one is filled in, one that never comes is left out after the limit */
const PLACE15 = (key, flags, ms) => RUN15(key, flags, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#camIn', JPF(3, 'place.jpg'));
  o.q = await WAITF(pg, () => /1 photo waiting|Sending…/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 900);
  o.early = await EV15(pg, () => window.__calls.inserts.length);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, ms);
  o.row = await EV15(pg, () => { const r = (window.__calls.inserts.find(i => i.table === 'project_photos') || {}).row || {}; return { lat: r.lat, acc: r.place_accuracy_m, taken: !!r.taken_at }; });
});
await PLACE15('a slow place', { __geoDelay: 1500 }, 8000);
await PLACE15('a place that never comes', { __geoHang: true, PERCH_PLACE_MS: 1500 }, 6000);
{ const a = LD['a slow place'] || {}, b = LD['a place that never comes'] || {};
  ok(a.q && a.early === 0 && a.sent && !!a.row && Math.abs(a.row.lat - 39.8876) < 1e-6 && a.row.acc === 7 && a.row.taken, 'perch 15 (6): a camera photo joins the queue at once while the place is still coming, and is sent with the place when it comes', a);
  ok(b.q && b.early === 0 && b.sent && !!b.row && b.row.lat === null && b.row.taken, 'perch 15 (6): when the place never comes the photo is not held: after the limit (about 20 s, 1.5 s here) it is sent without one', b); }

/* 1: the same picture added twice to one client is kept once */
await RUN15('the same photo twice', {}, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(4, 'one.jpg')); o.first = await WAITF(pg, () => window.__calls.inserts.length === 1 && !document.getElementById('qstrip'), null, 8000);
  await pg.waitForTimeout(400);
  await pg.setInputFiles('#libIn', JPF(4, 'again.jpg')); o.second = await WAITF(pg, () => /already saved/.test((document.getElementById('toast') || {}).textContent || '') && !document.getElementById('qstrip'), null, 8000);
  await pg.waitForTimeout(400);
  o.k = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'project_photos').length, ups: window.__calls.uploads.length, toast: (document.getElementById('toast') || {}).textContent || '', q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim() }));
});
{ const o = LD['the same photo twice'] || {}, k = o.k || {};
  ok(o.first && o.second && k.ins === 1 && k.ups === 3 && k.toast === 'That photo was already saved for this client.' && k.q === 0 && k.all === 'All 131', 'perch 15 (1): the same picture added again to the same client is found by its fingerprint before anything is sent: one row, three files, and "That photo was already saved for this client."', k); }

/* 3: coming back to Perch tries a waiting photo at once */
await RUN15('coming back to Perch', { __upFailN: 1 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(5, 'back.jpg'));
  o.failed = await WAITF(pg, () => window.__upFailN === 0 && window.__calls.uploads.length === 1, null, 4000); await pg.waitForTimeout(250);
  o.before = await EV15(pg, () => window.__calls.inserts.length);
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))).catch(() => {});
  o.fast = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 1200);
});
{ const o = LD['coming back to Perch'] || {};
  ok(o.failed && o.before === 0 && o.fast, 'perch 15 (3): when Perch is shown again a waiting photo is tried at once, not after its 2 s pause', o); }

/* ---- after the review (5 Dec): the problems the verifiers confirmed, each with a check that is red without its fix ---- */
const STRIPOF15 = () => ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim();
const SIGNIN15 = async (pg, email) => { await WAITF(pg, () => !!document.getElementById('si'), null, 5000); await pg.fill('#siEmail', email).catch(() => {}); await pg.fill('#siPass', 'x').catch(() => {}); await CLK15(pg, '#si .primary'); return WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000); };
const SIGNOUT15 = async (pg) => { await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="signout"]'); return WAITF(pg, () => !!document.getElementById('si'), null, 8000); };
/* the phone's own database failing: a read of the queue (__idbReadFail), or storage full when a file is written (__quota) */
const IDBFAULT15 = () => { try { const T0 = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (names, mode) { const ns = [].concat(names); if (window.__idbReadFail && (mode || 'readonly') === 'readonly' && ns.includes('items')) throw new DOMException('The read failed.', 'UnknownError'); return T0.apply(this, arguments); };
  const P0 = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { if (window.__quota && this.name === 'blobs') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); return P0.apply(this, arguments); }; } catch (e) {} };
const KEEP15 = () => { try { if (!localStorage.getItem('cr-perch-auth')) localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: 'rep@cardinal.test' } })); } catch (e) {} };

/* A: signing out while a photo is being sent */
await RUN15('signing out while a photo is sending', { __auth: 1, __srvMode: true, PERCH_Q_SCALE: 0.05 }, [], async (pg, o) => {
  await pg.goto(P15); o.inA = await SIGNIN15(pg, 'rep@cardinal.test'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(7, 'mid.jpg'));
  o.started = await WAITF(pg, () => window.__calls.uploads.length >= 1, null, 4000);
  o.outA = await SIGNOUT15(pg);
  o.inB = await SIGNIN15(pg, 'crew@cardinal.test'); await pg.waitForTimeout(1500);
  o.asB = await EV15(pg, () => ({ ups: window.__calls.uploads.map(u => u.as), ins: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.as) }));
  o.outB = await SIGNOUT15(pg); o.inA2 = await SIGNIN15(pg, 'rep@cardinal.test');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000); await pg.waitForTimeout(400);
  o.all = await EV15(pg, () => ({ ups: window.__calls.uploads.map(u => u.as), ins: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.as) }));
  o.srv = { rows: SRV15.rows.length, objs: Object.keys(SRV15.objs).length };
}, { srv: { delay: 700 } });
{ const o = LD['signing out while a photo is sending'] || {}, a = o.all || {}, b = o.asB || {};
  ok(o.started && o.outA && o.inB && Array.isArray(b.ups) && b.ups.length >= 1 && b.ups.every(x => x === 'rep@cardinal.test') && Array.isArray(b.ins) && b.ins.length === 0 && o.inA2 && o.sent && Array.isArray(a.ups) && a.ups.every(x => x === 'rep@cardinal.test') && (a.ins || []).join() === 'rep@cardinal.test' && !!o.srv && o.srv.rows === 1 && o.srv.objs === 3,
    'perch 15 (1, after the review): a photo being sent when its person signs out stops before its next step: no file and no row goes up under the next person\'s sign-in or under none; when they sign in again it is sent as theirs, once (1 row, 3 files)', { started: o.started, whileOthers: b, all: a, srv: o.srv }); }

/* B: a read of the queue that fails is never taken for an empty queue */
await RUN15('a queue read that fails', { PERCH_Q_SCALE: 0.05 }, [IDBFAULT15], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(150);
  await pg.setInputFiles('#libIn', [JPF(8, 'r1.jpg'), JPF(9, 'r2.jpg')]);
  o.q = await WAITF(pg, () => /2 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  await pg.evaluate(() => { window.__idbReadFail = true; document.dispatchEvent(new Event('visibilitychange')); }).catch(() => {});
  await pg.waitForTimeout(700);
  o.during = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), tiles: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, landed: window.Perch.queue.items().filter(m => m.lg).length }));
  await c.setOffline(false); await pg.waitForTimeout(800);
  o.ins0 = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length);
  await pg.evaluate(() => { window.__idbReadFail = false; }).catch(() => {});
  o.sent = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 2 && !document.getElementById('qstrip'), null, 6000);
});
{ const o = LD['a queue read that fails'] || {}, d = o.during || {};
  ok(o.q && /2 photos waiting/.test(d.strip || '') && d.tiles === 2 && d.landed === 0 && o.ins0 === 0 && o.sent,
    'perch 15 (1, after the review): when a read of the phone\'s queue fails nothing waiting is taken for sent (the strip still says "2 photos waiting", both stay tagged); while reads keep failing the sender tries again by itself, and both land once they work', { q: o.q, during: d, ins0: o.ins0, sent: o.sent }); }

/* C: storage full: the photo is only in memory, and Perch says so */
await RUN15('the phone storage is full', { __quota: true }, [IDBFAULT15], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(150);
  await pg.setInputFiles('#libIn', JPF(10, 'full.jpg'));
  o.warn = await WAITF(pg, () => /Phone storage is full: 1 photo is kept only while Perch is open\./.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  o.s = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), save: !!document.querySelector('#qstrip [data-qsave="mem"]'), toast: (document.getElementById('toast') || {}).textContent || '' }));
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 4000 }).catch(() => null), CLK15(pg, '#qstrip [data-qsave="mem"]')]);
  if (dl) { try { const p = await dl.path(); o.saved = fs.readFileSync(p).equals(JPF(10).buffer); } catch (e) { o.saved = String(e).slice(0, 80); } }
  o.floor = await EV15(pg, FLOOR, '#qstrip'); o.contrast = await EV15(pg, CONTRAST, '#qstrip');
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000);
});
{ const o = LD['the phone storage is full'] || {}, s = o.s || {}, f = o.floor || {}, ct = o.contrast || {};
  ok(o.warn && s.save && /storage is full/.test(s.toast || '') && o.saved === true && Array.isArray(f.bad) && f.bad.length === 0 && Array.isArray(ct.low) && ct.low.length === 0 && o.sent,
    'perch 15 (1, after the review): when the phone\'s storage is full the photo kept only in memory is not silent: a toast and a strip row "Phone storage is full: 1 photo is kept only while Perch is open." with Save to phone (the file byte for byte, 44px, 4.5:1); back online it still sends', { s, saved: o.saved, floor: f, contrast: ct.low ? { n: ct.n, low: ct.low } : ct, sent: o.sent }); }

/* D: the database library comes late: the page stays where it is, and a camera's photo goes to the client it was opened for */
const MOVE15 = () => { window.__FAKECLIENT = window.PERCH_TEST_CLIENT; delete window.PERCH_TEST_CLIENT; };
await RUN15('the database library comes late', { __auth: 1 }, [KEEP15, CLICKS], async (pg, o, c) => {
  let phase = 0;
  await c.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'cache-control': 'no-store' }, body: phase === 0 ? '/* the library did not come */' : 'window.supabase = { createClient: function(){ return window.__FAKECLIENT; } };' }));
  await pg.goto(P15); o.home0 = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000);
  const p2 = await PG14(c, { __auth: 1 }, [KEEP15, CLICKS, MOVE15], 'p15 library late'); p2.setDefaultTimeout(8000);
  await pg.close();
  await p2.goto(P15);
  o.off = await WAITF(p2, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 8000);
  await CLK15(p2, '.pcard[data-pid="a1"]'); o.open = await WAITF(p2, () => ((document.querySelector('.top h1') || {}).textContent || '').trim() === 'Test Alder' && window.Perch.state.pid === 'a1', null, 5000);
  await CLK15(p2, '#shoot'); o.cam = await EV15(p2, () => (window.__clicked || []).join());
  phase = 1; await p2.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {});
  o.back = await WAITF(p2, () => !document.getElementById('qstrip') && window.Perch.state.offline === false, null, 6000); await p2.waitForTimeout(300);
  o.view = await EV15(p2, () => ({ view: window.Perch.state.view, pid: window.Perch.state.pid, h1: ((document.querySelector('.top h1') || {}).textContent || '').trim() }));
  await p2.setInputFiles('#camIn', JPF(11, 'late.jpg'));
  o.sent = await WAITF(p2, () => window.__calls.inserts.some(i => i.table === 'project_photos' && i.row.project_id === 'a1'), null, 8000);
  /* the page moves off the client while the camera is open: the photo still goes to a1 */
  await CLK15(p2, '#shoot'); await CLK15(p2, '.tabbar [data-go="home"]'); await WAITF(p2, () => !!document.querySelector('#home .pcard') && window.Perch.state.pid == null, null, 4000);
  await p2.setInputFiles('#camIn', JPF(12, 'moved.jpg'));
  o.moved = await WAITF(p2, () => window.__calls.inserts.filter(i => i.table === 'project_photos' && i.row.project_id === 'a1').length === 2, null, 8000);
  o.pids = await EV15(p2, () => window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.row.project_id));
});
{ const o = LD['the database library comes late'] || {}, v = o.view || {};
  ok(o.home0 && o.off && o.open && /camIn/.test(o.cam || '') && o.back && v.view === 'profile' && v.pid === 'a1' && v.h1 === 'Test Alder' && o.sent,
    'perch 15 (5, after the review): when the database library arrives late (Perch opened on its stand-in and the kept list) the client page stays where it is, the live data comes in behind it, and the photo from the camera that was open goes to that client', { home0: o.home0, off: o.off, open: o.open, cam: o.cam, back: o.back, view: v, sent: o.sent });
  ok(o.moved && (o.pids || []).join() === 'a1,a1', 'perch 15 (6, after the review): a photo from a camera opened on a client page goes to that client even when the page moved meanwhile (here to Home)', { moved: o.moved, pids: o.pids }); }

/* F: bars showing but the server not answering (a sign-in that cannot be refreshed, the database not answering) */
const UNREACH15 = () => { try { if (sessionStorage.getItem('unreach15')) window.__unreach = true; } catch (e) {} };
await RUN15('bars but no answer', { __auth: 1, __expired: 1, PERCH_LOAD_MS: 1500, PERCH_Q_SCALE: 0.05 }, [KEEP15, UNREACH15], async (pg, o) => {
  await pg.goto(P15); o.home = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000);
  o.kept = await EV15(pg, () => !!localStorage.getItem('perch.last.rep@cardinal.test'));
  await pg.evaluate(() => sessionStorage.setItem('unreach15', '1')).catch(() => {});
  const t0 = Date.now(); await pg.reload().catch(() => {});
  o.opened = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal/.test(((document.getElementById('qstrip') || {}).innerText || '')) && !document.getElementById('si'), null, 9000); o.ms = Date.now() - t0;
  o.fail = await EV15(pg, () => /Couldn’t load the clients/.test(document.body.innerText));
  await pg.evaluate(() => { window.__unreach = false; sessionStorage.removeItem('unreach15'); }).catch(() => {});
  o.live = await WAITF(pg, () => !document.getElementById('qstrip') && window.Perch.state.offline === false, null, 6000);
});
{ const o = LD['bars but no answer'] || {};
  ok(o.home && o.kept && o.opened && o.fail === false && o.ms < 7000 && o.live,
    'perch 15 (5, after the review): online but the server not answering (a sign-in that cannot be refreshed, the database silent) Perch opens on the kept client list, still signed in, in a few seconds (not "Couldn’t load the clients"), and takes up the live list by itself once the server answers', o); }

/* E and the viewer: a photo the database refuses is not tried every 2 minutes, says why in plain words, and the open
   photo keeps up with it */
await RUN15('a photo the database refuses', { __srvMode: true, PERCH_Q_SCALE: 0.02 }, [], async (pg, o) => {
  const V = () => EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { label: v.getAttribute('aria-label'), head: (v.querySelector('.shead b') || {}).textContent || '', cap: (v.querySelector('.cap') || {}).textContent || '', btns: [...v.querySelectorAll('.vacts button')].map(b => b.textContent.trim()).join('|') } : null; });
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(13, 'refused.jpg'));
  await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 3000);
  o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]'); o.v0 = await V();
  o.bad = await WAITF(pg, () => /Couldn’t send 1 photo/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 4000);
  await pg.waitForTimeout(1600);
  o.ins1 = SRV15.ins; o.v1 = await V();
  SRV15.insertRefused = 0;
  o.retry = await CLK15(pg, '#viewer [data-qretry]');
  o.landed = await WAITF(pg, () => !document.getElementById('qstrip'), null, 5000); await pg.waitForTimeout(400);
  o.ins2 = SRV15.ins; o.rows = SRV15.rows.length;
}, { srv: { insertRefused: 1 } });
/* the open waiting photo while it is sent and lands */
await RUN15('the open waiting photo keeps up', { __upDelay: 500 }, [], async (pg, o) => {
  const V = () => EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { label: v.getAttribute('aria-label'), head: (v.querySelector('.shead b') || {}).textContent || '', cap: (v.querySelector('.cap') || {}).textContent || '', btns: [...v.querySelectorAll('.vacts button')].map(b => b.textContent.trim()).join('|') } : null; });
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(1, 'keepup.jpg'));
  await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 3000);
  o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]'); o.v0 = await V();
  o.busy = await WAITF(pg, () => ((document.querySelector('#viewer .shead b') || {}).textContent || '') === 'Sending…', null, 3000);
  o.landed = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000); await pg.waitForTimeout(500);
  o.v2 = await V();
});
{ const o = LD['the open waiting photo keeps up'] || {}, v2 = o.v2 || {};
  ok(o.vopen && o.busy && o.landed && v2.head === 'Saved' && v2.cap === 'It reached Cardinal.' && v2.btns === 'Save to phone' && v2.label === 'Photo saved',
    'perch 15 (2, after the review): a waiting photo opened full screen says "Sending…" while it goes up and, once it lands, "Saved" and "It reached Cardinal." without being opened again', { v0: o.v0, busy: o.busy, landed: o.landed, v2: o.v2 }); }
{ const o = LD['a photo the database refuses'] || {}, v1 = o.v1 || {};
  ok(o.bad && o.ins1 === 1 && o.retry && o.ins2 === 2 && o.rows === 1 && o.landed,
    'perch 15 (4, after the review): a photo the database refuses (its row rule) says "Couldn’t send" at once and is not tried again by itself (1 try in 1.6 s at 1/50 speed, where 2 s, 5 s, 15 s and 60 s would have made 5); Retry tries it once more', { bad: o.bad, ins1: o.ins1, ins2: o.ins2, rows: o.rows, landed: o.landed });
  ok(o.vopen && v1.head === 'Couldn’t send yet' && v1.cap === 'Kept on this phone until it reaches Cardinal. Last try: Cardinal refused this photo. Tell the office.' && v1.btns === 'Retry|Save to phone' && !/row-level|42501|policy|violates/i.test(JSON.stringify(v1)),
    'perch 15 (4, after the review): the waiting photo, opened full screen, keeps up with it: "Couldn’t send yet" and "Last try: Cardinal refused this photo. Tell the office." in plain words (never the server\'s own text), without being opened again', { v0: o.v0, v1 }); }

/* H: a queue message never shows over Show a customer; it waits until the sheet is closed */
await RUN15('a queue message while Show a customer is open', {}, [], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(150);
  await pg.setInputFiles('#libIn', JPF(6, 'one.jpg')); await pg.waitForTimeout(300); await pg.setInputFiles('#libIn', JPF(6, 'again.jpg'));
  o.q = await WAITF(pg, () => /2 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  o.sc = await CLK15(pg, '#showBtn'); o.scOpen = await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 3000);
  await c.setOffline(false);
  o.found = await WAITF(pg, () => window.Perch.queue.items().some(m => m.gone), null, 8000);
  const seen = [];
  for (let i = 0; i < 10; i++) { await pg.waitForTimeout(200); const t = await EV15(pg, () => { const e = document.getElementById('toast'); return { text: e && !e.hidden ? e.textContent.trim() : '', sheet: !!document.querySelector('#pick.scs') }; }); if (t && t.text && t.sheet) seen.push(t.text); }
  o.over = [...new Set(seen)];
  await pg.keyboard.press('Escape').catch(() => {}); o.closed = await WAITF(pg, () => !document.querySelector('#pick.scs') && !document.body.classList.contains('scs-on'), null, 3000);
  o.after = await WAITF(pg, () => { const e = document.getElementById('toast'); return !!e && !e.hidden && e.textContent === 'That photo was already saved for this client.'; }, null, 3000);
});
{ const o = LD['a queue message while Show a customer is open'] || {};
  ok(o.q && o.scOpen && o.found && Array.isArray(o.over) && o.over.length === 0 && o.closed && o.after,
    'perch 15 (customer safety, after the review): "That photo was already saved for this client." never shows over Show a customer; it shows once the sheet is closed', o); }

/* the kept lists go when the session ended elsewhere (no one signed in, the phone online) */
await RUN15('the kept lists after the session ended', { __auth: 1 }, [() => { try { if (!sessionStorage.getItem('kl15')) { sessionStorage.setItem('kl15', '1'); localStorage.removeItem('cr-perch-auth'); localStorage.setItem('perch.last.rep@cardinal.test', JSON.stringify({ at: 1, clients: [] })); localStorage.setItem('perch.last.crew@cardinal.test', JSON.stringify({ at: 1, clients: [] })); } } catch (e) {} }], async (pg, o) => {
  await pg.goto(P15); o.si = await WAITF(pg, () => !!document.getElementById('si'), null, 6000); await pg.waitForTimeout(200);
  o.keys = await EV15(pg, () => Object.keys(localStorage).filter(k => k.indexOf('perch.last.') === 0));
});
{ const o = LD['the kept lists after the session ended'] || {};
  ok(o.si && Array.isArray(o.keys) && o.keys.length === 0, 'perch 15 (5, after the review): when the session ended some other way (no one signed in, the phone online) the client lists kept for offline use leave the phone too', o); }

/* a row write slower than Perch waits: the next look waits a minute (scaled), so the row is not written twice */
await RUN15('a row write slower than Perch waits', { __srvMode: true, PERCH_Q_SCALE: 0.02 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(2, 'slow.jpg'));
  o.done = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.inserts.length >= 1, null, 8000); await pg.waitForTimeout(1500);
  o.srv = { rows: SRV15.rows.length, ins: SRV15.ins };
}, { srv: { insertSlow: 1500 } });
{ const o = LD['a row write slower than Perch waits'] || {};
  ok(o.done && !!o.srv && o.srv.rows === 1 && o.srv.ins === 1, 'perch 15 (1, after the review): a row write still going when Perch stops waiting (30 s, 0.6 s here) is not sent again before it could land: the next look is a minute later (1.2 s here), finds the row, and there is 1 row', o); }
/* ---- perch 16 (5 Dec 2026): a new job from the camera, and the perch 10a/10b menu and iPhone fixes. The gate's own
   made-up clients, streets and Google answers only; every insert goes to the fake database ---- */
/* /api/config gives a made-up key; Google's reverse lookup answers a made-up street (the shape Google answers in), and
   fails with no signal or when a check says so (__revFail). Every lookup asked for is kept (__geoAsk), every read of
   the key counted (__cfgAsk); a check may give its own made-up answer (__revAns) */
const FETCH16 = () => { const f0 = window.fetch; window.__geoAsk = []; window.__cfgAsk = 0;
  const J = (o) => Promise.resolve(new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } }));
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (/\/api\/config$/.test(s)) { window.__cfgAsk++; if (!navigator.onLine || window.__revFail) return Promise.reject(new TypeError('Failed to fetch')); return J({ googleMapsKey: 'test-key' }); }
    if (/^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?/.test(s) && !/[?&]latlng=/.test(s)) { (window.__fwdAsk = window.__fwdAsk || []).push({ s, t: Date.now() }); if (!navigator.onLine) return Promise.reject(new TypeError('Failed to fetch'));
      const fa = decodeURIComponent((/[?&]address=([^&]*)/.exec(s) || [])[1] || ''), fx = window.__geoFwd && window.__geoFwd[fa];   /* perch 20 */
      if (fx) return J({ status: 'OK', results: [{ place_id: 'test-fwd', formatted_address: fa, geometry: { location: { lat: fx[0], lng: fx[1] } } }] });
      return J({ status: 'ZERO_RESULTS', results: [] }); }
    if (/^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?latlng=/.test(s)) { window.__geoAsk.push(s); if (!navigator.onLine || window.__revFail) return Promise.reject(new TypeError('Failed to fetch'));
      if (window.__revAns) return J({ status: 'OK', results: window.__revAns });
      return J({ status: 'OK', results: [
        { types: ['route'], formatted_address: 'Sample St, Testville, OH 45999, USA', address_components: [{ long_name: 'Sample Street', short_name: 'Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }] },
        { types: ['street_address'], formatted_address: '21 Sample St, Testville, OH 45999, USA', address_components: [{ long_name: '21', short_name: '21', types: ['street_number'] }, { long_name: 'Sample Street', short_name: 'Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Sample County', short_name: 'Sample County', types: ['administrative_area_level_2', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }, { long_name: '45999', short_name: '45999', types: ['postal_code'] }] }] }); }
    return f0.apply(this, arguments); }; };
const ADDR16 = '21 Sample St, Testville, OH 45999';
const NJF16 = () => { const p = document.getElementById('pick'); if (!p) return null; const t = s => ((p.querySelector(s) || {}).textContent || '').replace(/\s+/g, ' ').trim(), first = e => (e.firstChild ? e.firstChild.textContent : '').trim();
  return { h3: t('h3'), labels: [...p.querySelectorAll('label.field')].map(first), legends: [...p.querySelectorAll('legend')].map(first), addr: (document.getElementById('njAddr') || {}).value, name: (document.getElementById('njName') || {}).placeholder, phone: (document.getElementById('njPhone') || {}).type,
    src: [...p.querySelectorAll('#njSrc .chip')].map(b => b.textContent.trim()), on: [...p.querySelectorAll('#njSrc .chip[aria-pressed="true"]')].map(b => b.textContent.trim()), work: [...p.querySelectorAll('#njWork .chip')].map(b => b.textContent.trim()),
    go: t('#njGo'), make: t('#njMake'), where: t('#njWhere'), loc: t('#njLoc'), dup: t('#njDup'), err: t('#njErr'), text: p.innerText }; };
const PROJINS16 = () => window.__calls.inserts.filter(i => i.table === 'projects').map(i => i.row);
const PAGE16 = () => { const h = document.querySelector('.top h1, .dname h1'); return { view: window.Perch.state.view, pid: window.Perch.state.pid, h1: h ? h.textContent : '', src: ((document.querySelector('.pmeta .lsrc') || {}).textContent || ''), add: !!document.getElementById('addName'), now: ((document.querySelector('.bar .step.now') || {}).textContent || ''), addr: ((document.querySelector('.addr') || {}).textContent || '').trim(), tag: ((document.querySelector('.pmeta .jtag') || {}).textContent || ''), sheet: !!document.getElementById('pick') }; };
const NJOPEN16 = async (pg, desk) => { if (desk) { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.getElementById('njDesk'), null, 4000); await CLK15(pg, '#njDesk'); }
  else { await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.getElementById('njOpen'), null, 3000); await CLK15(pg, '#njOpen'); }
  return WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000); };
/* perch 20 (5): "New job here" offers the nearest addresses to pick (nothing is filled in by itself): the first is picked */
const PICK20 = async (pg, want) => { await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick="0"]') || ((document.getElementById('njAddr') || {}).value || '') !== '', null, 5000);
  if (await pg.locator('#njPicks [data-njpick="0"]').count().catch(() => 0)) await CLK15(pg, '#njPicks [data-njpick="0"]');
  return WAITF(pg, (a) => ((document.getElementById('njAddr') || {}).value || '') === a, want, 3000); };
const NJFILL16 = (pg) => PICK20(pg, ADDR16);
const CLEARCL16 = (pg) => EV15(pg, () => { if (window.__clicked) window.__clicked.length = 0; });

/* 2, 3, 4, 7: a rep with a location makes a job with no name; Add name; the last pick; a typed name */
await RUN15('new job, no name', {}, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  await CLK15(pg, '#shoot'); o.ch = await WAITF(pg, () => !!document.querySelector('#pick #chq'), null, 3000);
  o.chooser = await EV15(pg, () => { const p = document.getElementById('pick'), b = document.getElementById('njOpen'), q = document.getElementById('chq'); if (!p || !b) return { none: true, h3: p ? (p.querySelector('h3') || {}).textContent : '' }; const r = b.getBoundingClientRect();
    return { t: b.textContent.trim(), solid: b.classList.contains('solid'), icon: !!b.querySelector('svg circle') && b.querySelectorAll('svg path').length === 1, above: !!q && r.bottom <= q.getBoundingClientRect().top, h: Math.round(r.height), first: [...p.querySelectorAll('button')].indexOf(b) === 0, h3: (p.querySelector('h3') || {}).textContent }; });
  await CLK15(pg, '#njOpen'); o.form0 = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000);
  o.filled = await NJFILL16(pg); o.f = await EV15(pg, NJF16); o.ask = await EV15(pg, () => (window.__geoAsk || []).slice());
  await CLK15(pg, '#njMake'); await pg.waitForTimeout(300);
  o.noSrc = await EV15(pg, () => ({ err: ((document.getElementById('njErr') || {}).textContent || ''), ins: window.__calls.inserts.filter(i => i.table === 'projects').length, sheet: !!document.getElementById('pick') }));
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njWork [data-trade="Roofing"]'); await CLK15(pg, '#njWork [data-trade="Gutters"]');
  await CLK15(pg, '#njMake');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects') && window.__calls.inserts.some(i => i.table === 'audit_events'), null, 8000);
  await WAITF(pg, () => !!document.querySelector('.bar .step.now'), null, 3000); await pg.waitForTimeout(200);
  o.rows = await EV15(pg, PROJINS16); o.audit = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').map(i => i.row)); o.page = await EV15(pg, PAGE16);
  o.order = await EV15(pg, () => window.__calls.inserts.map(i => i.table));
  await CLK15(pg, '#addName'); o.nsheet = await WAITF(pg, () => !!document.getElementById('nmIn'), null, 3000);
  await pg.fill('#nmIn', 'Test Newname').catch(() => {}); await CLK15(pg, '#nmSave');
  o.named = await WAITF(pg, () => window.__calls.updates.some(u => u.table === 'projects'), null, 5000); await pg.waitForTimeout(300);
  o.upd = await EV15(pg, () => window.__calls.updates.filter(u => u.table === 'projects')); o.page2 = await EV15(pg, PAGE16);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.card = await EV15(pg, (pid) => !!pid && !!document.querySelector('.pcard[data-pid="' + pid + '"]'), (o.page || {}).pid || '');
  o.f2ok = await NJOPEN16(pg); await NJFILL16(pg); o.f2 = await EV15(pg, NJF16);
  await pg.fill('#njAddr', '').catch(() => {}); await pg.waitForTimeout(100); await CLK15(pg, '#njMake'); await pg.waitForTimeout(200);
  o.noAddr = await EV15(pg, () => ({ where: ((document.getElementById('njWhere') || {}).textContent || ''), err: ((document.getElementById('njErr') || {}).textContent || ''), focus: (document.activeElement || {}).id, ins: window.__calls.inserts.filter(i => i.table === 'projects').length }));
  await pg.fill('#njAddr', '9 Typed Ave, Sampletown, OH 45998').catch(() => {}); await pg.fill('#njName', 'Test Typed').catch(() => {}); await pg.fill('#njPhone', '(937) 555-0142').catch(() => {});
  await pg.waitForTimeout(350); o.where2 = await EV15(pg, () => ((document.getElementById('njWhere') || {}).textContent || '')); await CLK15(pg, '#njMake');
  o.typed = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'projects').length === 2, null, 6000); await pg.waitForTimeout(300);
  o.rows2 = await EV15(pg, PROJINS16); o.page3 = await EV15(pg, PAGE16);
});
{ const o = LD['new job, no name'] || {}, c = o.chooser || {}, f = o.f || {}, rows = Array.isArray(o.rows) ? o.rows : [], r = rows[0] || {}, aud = Array.isArray(o.audit) ? o.audit : [], a = aud[0] || {}, p = o.page || {}, ord = Array.isArray(o.order) ? o.order : [];
  let ck = {}; try { ck = JSON.parse(r.checklist || '{}') || {}; } catch (e) { ck = { unreadable: String(r.checklist).slice(0, 60) }; }
  ok(o.ch && c.t === 'New job here' && c.solid && c.icon && c.above && c.first && c.h >= 44 && /which client/.test(c.h3 || ''), 'perch 16 (2): the camera\'s chooser ("Photos for which client?") has a main New job here button, a plus in a circle, first and above the search', c);
  ok(o.form0 && o.filled && f.h3 === 'New job here' && (f.labels || []).join('|') === 'Address|Name|Phone' && f.name === 'Add later' && f.phone === 'tel' && (f.legends || []).join('|') === 'Where did this lead come from?|What work?' && (f.src || []).length === 18 && f.src[0] === 'Door knock' && f.src.includes('Referral') && f.src[17] === 'Other' && (f.on || []).length === 0 && (f.work || []).join('|') === 'Roofing|Siding|Gutters|Windows' && f.go === 'Start job and take photos' && f.make === 'Start job' && f.loc === 'Use my location',
    'perch 16 (2): it opens a short form in the same sheet: the address filled in from where the phone is (Use my location beside it), Name (Add later), Phone, the Cardinal app\'s 18 lead sources as chips, What work, then Start job and take photos and a quiet Start job', f);
  ok(Array.isArray(o.ask) && o.ask.length === 1 && /^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?latlng=39\.887600,-84\.199400&key=test-key$/.test(o.ask[0]) && f.addr === ADDR16, 'perch 16 (4): the address is Google\'s reverse lookup at the phone\'s point, with the key the map already uses (/api/config): the first US street answer, ", USA" dropped', { ask: o.ask, addr: f.addr });
  ok(!!o.noSrc && /Pick where this lead came from/.test(o.noSrc.err) && o.noSrc.ins === 0 && o.noSrc.sheet, 'perch 16 (2): a lead source is required: Start job with none picked says so and makes nothing', o.noSrc);
  ok(o.sent && rows.length === 1 && Object.keys(r).sort().join(',') === 'address,checklist,city,created_by,email,id,name,notes,phone,stage,state,street,zip' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r.id || '') && r.name === '21 Sample Street' && r.street === '21 Sample Street' && r.address === ADDR16 && r.city === 'Testville' && r.state === 'OH' && r.zip === '45999' && r.phone === '' && r.email === '' && r.notes === '' && r.stage === 'Lead' && r.created_by === 'rep@cardinal.test' && typeof r.checklist === 'string',
    'perch 16 (3): Start job makes exactly one projects row the way the Cardinal app does: an id made on the phone, the address split into street, town, state and zip, stage Lead, created_by the person signed in, no sales rep and no PO (the database fills them), and with no name the street is the name', rows);
  ok(Object.keys(ck).sort().join(',') === 'created_in,geo,lead_source,name_later,stage_since,t_Lead,trades' && ck.created_in === 'perch' && ck.lead_source === 'Door knock' && ck.name_later === true && Array.isArray(ck.trades) && ck.trades.join() === 'Roofing,Gutters' && !!ck.geo && ck.geo.lat === 39.8876 && ck.geo.lon === -84.1994 && ck.stage_since === ck.t_Lead && !isNaN(Date.parse(ck.t_Lead)),
    'perch 16 (3): its checklist (saved as text) holds stage_since and t_Lead (now), the lead source, the work picked, where the phone was (geo), created_in perch and name_later', ck);
  ok(aud.length === 1 && a.email === 'rep@cardinal.test' && a.type === 'lead' && a.project_id === r.id && a.detail === 'Lead created in Perch — 21 Sample Street' && ord.indexOf('audit_events') > ord.indexOf('projects') && ord.indexOf('projects') !== -1, 'perch 16 (3): then one audit_events line: who, type lead, "Lead created in Perch — <street>", the new job', { audit: aud, order: ord });
  ok(p.view === 'profile' && !!r.id && p.pid === r.id && p.h1 === '21 Sample Street' && p.now === 'Lead' && p.src === 'Door knock' && p.add && /^Testville, OH 45999/.test(p.addr) && !p.sheet, 'perch 16 (7): after Start job the new client\'s page opens: the address as its title with Add name, the status bar at Lead, the lead source small under it', p);
  const upd = Array.isArray(o.upd) ? o.upd : [], u = upd[0] || {}; let uc = {}; try { uc = JSON.parse((u.patch || {}).checklist || '{}') || {}; } catch (e) {}
  ok(o.nsheet && o.named && upd.length === 1 && (u.patch || {}).name === 'Test Newname' && JSON.stringify(u.filters) === JSON.stringify([['id', r.id]]) && !('name_later' in uc) && uc.lead_source === 'Door knock' && uc.created_in === 'perch' && (o.page2 || {}).h1 === 'Test Newname' && !(o.page2 || {}).add, 'perch 16 (3): Add name saves projects.name for that job (and takes name_later off its checklist, keeping the rest); the page then shows the name', { upd, page: o.page2 });
  ok(o.card === true && !!o.f2 && JSON.stringify(o.f2.on) === '["Door knock"]', 'perch 16 (2): the new job is among Home\'s cards, and the form opened again has this phone\'s last lead source chosen', { card: o.card, on: (o.f2 || {}).on });
  const rows2 = Array.isArray(o.rows2) ? o.rows2 : [], r2 = rows2[1] || {}; let c2 = {}; try { c2 = JSON.parse(r2.checklist || '{}') || {}; } catch (e) {}
  ok(o.typed && r2.name === 'Test Typed' && r2.street === '9 Typed Ave' && r2.city === 'Sampletown' && r2.state === 'OH' && r2.zip === '45998' && r2.address === '9 Typed Ave, Sampletown, OH 45998' && r2.phone === '(937) 555-0142' && !('name_later' in c2) && !('geo' in c2) && !('trades' in c2) && c2.lead_source === 'Door knock' && (o.page3 || {}).h1 === 'Test Typed' && !(o.page3 || {}).add, 'perch 16 (3): a typed name is the name (no Add name), a typed "street, town, ST zip" is split, and a typed address carries no geo point', { row: r2, ck: c2, page: o.page3 });
  const nA = o.noAddr || {};
  ok(nA.where === 'Type the address, or tap Use my location.' && /Type the address/.test(nA.err || '') && nA.focus === 'njAddr' && nA.ins === 1 && o.where2 === '', 'perch 16 (2): Start job with the address cleared says so under the field, where the focus goes, and makes nothing; an address typed over the one found is no longer called "from where you are"', { noAddr: nA, where2: o.where2 });
  ok(!!f.text && (f.src || []).length === 18 && !/insurance|retail/i.test(f.text) && !/insurance|retail/i.test(src), 'perch 16 (2): no "Insurance" or "Retail" anywhere: not in the form, its lead sources, or the file', { src: f.src }); }

/* 5: a client at the same point, and one on the same street line */
await RUN15('new job, already a client here', { __geo: { c3: { lat: 39.8876, lon: -84.1994 } } }, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  o.box = await WAITF(pg, () => /Already a client here\?/.test(((document.getElementById('njDup') || {}).textContent || '')), null, 3000);
  o.f = await EV15(pg, () => { const d = document.getElementById('njDup'); return d ? { t: d.innerText.replace(/\s+/g, ' ').trim(), use: [...d.querySelectorAll('[data-dup]')].map(b => b.getAttribute('data-dup') + ':' + b.textContent.trim()) } : null; });
  await CLK15(pg, '#njSrc [data-src="Referral"]');
  await CLK15(pg, '#njMake'); await pg.waitForTimeout(400);
  o.first = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'projects').length, sheet: !!document.getElementById('pick'), err: ((document.getElementById('njErr') || {}).textContent || ''), focus: document.activeElement ? document.activeElement.getAttribute('data-dup') : null, on: !!document.querySelector('#njDup .njdup.on') }));
  /* a person's next tap, not the second tap of a double tap: after the review, a tap within 0.4 s at the spot of
     Start job is taken as the double tap's second (the camera button sits under Start job) and does nothing */
  await CLK15(pg, '#njMake'); o.made = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'projects').length === 1, null, 6000); await pg.waitForTimeout(500);
  o.page = await EV15(pg, PAGE16);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg); await WAITF(pg, () => !!document.querySelector('#njDup [data-dup="c3"]'), null, 3000);
  await CLEARCL16(pg); await CLK15(pg, '#njDup [data-dup="c3"]');
  await WAITF(pg, () => /Test Cedar/.test((document.querySelector('.top h1') || {}).textContent || ''), null, 5000); await pg.waitForTimeout(250);
  o.use = await EV15(pg, () => ({ pid: window.Perch.state.pid, h1: (document.querySelector('.top h1') || {}).textContent, clicked: (window.__clicked || []).join(), sheet: !!document.getElementById('pick'), ins: window.__calls.inserts.filter(i => i.table === 'projects').length }));
  /* the same street line, typed another way (Road for Rd, any case), with no point to compare */
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open3 = await NJOPEN16(pg); await NJFILL16(pg);
  await pg.fill('#njAddr', '2 BIRCH ROAD, Kettering, OH').catch(() => {}); await pg.waitForTimeout(500);
  o.street = await EV15(pg, () => { const d = document.getElementById('njDup'); return d ? { t: d.innerText.replace(/\s+/g, ' ').trim(), use: [...d.querySelectorAll('[data-dup]')].map(b => b.getAttribute('data-dup')) } : null; });
  await pg.fill('#njAddr', '2 Birch Lane, Kettering, OH').catch(() => {}); await pg.waitForTimeout(500);
  o.other = await EV15(pg, () => ((document.getElementById('njDup') || {}).textContent || '').trim());
}, {});
{ const o = LD['new job, already a client here'] || {}, f = o.f || {}, a = o.first || {}, u = o.use || {}, st = o.street || {};
  ok(o.box && /^Already a client here\? Test Cedar · 3 Cedar Ct Use this one/.test(f.t || '') && (f.use || [])[0] === 'c3:Use this one', 'perch 16 (5): a client within about 60 m of where the phone is shows "Already a client here? <name> · <street>" with Use this one, before anything is made', { open: o.open, filled: o.filled, box: o.box, dup: o.f });
  ok(a.ins === 0 && a.sheet && /Already a client here/.test(a.err || '') && a.focus === 'c3' && a.on && o.made && (o.page || {}).view === 'profile' && !!(o.page || {}).pid && (o.page || {}).pid !== 'c3', 'perch 16 (5): the first Start job press with that showing makes nothing and points at it (the box outlined, Use this one focused); a second press still makes the new job', { first: a, made: o.made, page: o.page });
  ok(u.pid === 'c3' && u.h1 === 'Test Cedar' && u.clicked === 'camIn' && !u.sheet && u.ins === 1, 'perch 16 (5): Use this one opens that client and the camera, and makes nothing', u);
  ok(/^Already a client here\? Test Birch · 2 Birch Rd/.test(st.t || '') && JSON.stringify(st.use) === '["b2"]' && o.other === '', 'perch 16 (5): the same street line typed another way ("2 BIRCH ROAD" for 2 Birch Rd) is a match too; another street (Lane) is not', { street: st, other: o.other }); }

/* 6: with no signal: the job and 3 photos wait on the phone, then go in order */
await RUN15('new job with no signal', { PERCH_Q_SCALE: 0.05 }, [FETCH16, CLICKS], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(300);
  await c.setOffline(true); await pg.waitForTimeout(250);
  o.open = await NJOPEN16(pg); await pg.waitForTimeout(700);
  o.f = await EV15(pg, NJF16);
  await pg.fill('#njAddr', '5 Offline Way, Testville, OH 45999').catch(() => {});
  await CLK15(pg, '#njSrc [data-src="Yard sign"]'); await CLEARCL16(pg);
  await CLK15(pg, '#njGo'); await pg.waitForTimeout(300);
  o.page = await EV15(pg, PAGE16); o.cam = await EV15(pg, () => (window.__clicked || []).join());
  for (const i of [4, 5, 6]) { await pg.setInputFiles('#camIn', JPF(i)).catch(() => {}); await pg.waitForTimeout(150); }
  o.three = await WAITF(pg, () => /3 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 4000);
  o.strip = await EV15(pg, STRIPTXT15); o.db = await QREAD15(pg);
  o.before = await EV15(pg, () => ({ ins: window.__calls.inserts.length, ups: window.__calls.uploads.length }));
  const pid = (o.page || {}).pid || 'none';
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.home = await EV15(pg, (id) => { const k = document.querySelector('.pcard[data-pid="' + id + '"]'); return k ? { tag: ((k.querySelector('.jtag') || {}).textContent || ''), name: ((k.querySelector('.pcap b') || {}).textContent || '') } : null; }, pid);
  await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('#rows .client'), null, 4000);
  o.list = await EV15(pg, (id) => { const k = document.querySelector('[data-card="' + id + '"]'); return k ? ((k.querySelector('.jtag') || {}).textContent || '') : null; }, pid);
  await CLK15(pg, '#rows [data-pid="' + pid + '"]');
  o.reopen = await WAITF(pg, (id) => window.Perch.state.view === 'profile' && window.Perch.state.pid === id && !!document.querySelector('.bar .step.now') && document.querySelectorAll('#gal .ph[data-ph^="q:"]').length === 3, pid, 4000);
  await c.setOffline(false);
  o.done = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 3 && !document.getElementById('qstrip'), null, 15000);
  await pg.waitForTimeout(500);
  o.calls = await EV15(pg, () => ({ order: window.__calls.inserts.map(i => i.table + ':' + i.ups), photos: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.row.project_id + '|' + i.row.storage_path), ups: window.__calls.uploads.length, tags: document.querySelectorAll('.jtag').length }));
  o.db2 = await QREAD15(pg);
}, {});
{ const o = LD['new job with no signal'] || {}, f = o.f || {}, p = o.page || {}, items = Array.isArray((o.db || {}).items) ? o.db.items : [], job = items.filter(x => x.kind === 'project'), ph = items.filter(x => x.kind === 'photo'), k = o.calls || {}, ord = Array.isArray(k.order) ? k.order : [];
  ok(o.open && f.addr === '' && /^No signal to look up the address\. Type it\.$/.test(f.where || ''), 'perch 16 (4): with no signal the reverse lookup fails and the address stays empty, saying there is no signal and to type it; the form still opens at once', { addr: f.addr, where: f.where });
  ok(p.view === 'profile' && p.h1 === '5 Offline Way' && p.tag === 'Waiting to send' && p.now === 'Lead' && o.cam === 'camIn', 'perch 16 (6, 7): with no signal Start job and take photos makes the job on the phone at once: its page opens (Waiting to send, at Lead) and the camera opens', { page: p, cam: o.cam });
  ok(o.three && /1 new job waiting/.test(o.strip || '') && job.length === 1 && ph.length === 3 && !!job[0].row && job[0].row.id === p.pid && job[0].pid === p.pid && ph.every(x => x.pid === p.pid && Array.isArray(x.needs) && x.needs.length === 1 && x.needs[0] === job[0].id) && (o.before || {}).ins === 0 && (o.before || {}).ups === 0,
    'perch 16 (6): the job and its 3 photos wait in the phone\'s queue, each photo waiting for the job; the strip says so and nothing was sent', { strip: o.strip, items: items.map(x => ({ kind: x.kind, here: x.pid === p.pid, needs: x.needs })), before: o.before });
  ok(!!o.home && o.home.tag === 'Waiting to send' && o.home.name === '5 Offline Way' && o.list === 'Waiting to send' && o.reopen, 'perch 16 (6): it shows at once on Home and in the client list tagged Waiting to send, and it opens with its 3 waiting photos', { home: o.home, list: o.list, reopen: o.reopen });
  ok(o.done && ord[0] === 'projects:0' && ord.filter(x => /^projects:/.test(x)).length === 1 && ord.filter(x => /^project_photos:/.test(x)).length === 3 && ord.filter(x => /^audit_events:/.test(x)).length === 1 && Array.isArray(k.photos) && new Set(k.photos).size === 3 && k.photos.every(x => x.indexOf(p.pid + '|') === 0) && k.tags === 0 && Array.isArray((o.db2 || {}).items) && o.db2.items.length === 0,
    'perch 16 (6): when the signal is back the job goes first (before any file), then its 3 photos, each once; the queue empties and the tag goes', { calls: k, left: (o.db2 || {}).items }); }

/* 6: a job the database refuses stays as Couldn't send with Retry; its photos are kept (also over a reload) */
await RUN15('new job refused', { __projRefuse: true, PERCH_Q_SCALE: 0.02 }, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njGo'); await pg.waitForTimeout(200);
  o.pid = await EV15(pg, () => window.Perch.state.pid);
  for (const i of [7, 8]) { await pg.setInputFiles('#camIn', JPF(i)).catch(() => {}); await pg.waitForTimeout(150); }
  o.bad = await WAITF(pg, () => /Couldn’t send the new job/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 8000); await pg.waitForTimeout(300);
  o.s1 = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), btns: [...document.querySelectorAll('#qstrip .qrow.bad button')].map(b => b.textContent.trim()), tag: ((document.querySelector('.pmeta .jtag') || {}).textContent || ''), retry: !!document.querySelector('.pmeta [data-qretry]'), tries: window.__calls.inserts.filter(i => i.table === 'projects').length, ph: window.__calls.inserts.filter(i => i.table === 'project_photos').length, ups: window.__calls.uploads.length, shown: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length }));
  o.db = await QREAD15(pg);
  await pg.reload(); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(900);
  o.s2 = await EV15(pg, (pid) => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), card: ((document.querySelector('.pcard[data-pid="' + pid + '"] .jtag') || {}).textContent || '') }), o.pid || 'none');
  o.db2 = await QREAD15(pg);
  await pg.evaluate(() => { window.__projRefuse = false; }).catch(() => {});
  await CLK15(pg, '#qstrip [data-qretry="bad"]');
  o.sent = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 2 && !document.getElementById('qstrip'), null, 10000);
  o.calls = await EV15(pg, () => window.__calls.inserts.map(i => i.table + (i.row && i.row.project_id ? ':' + i.row.project_id : i.row && i.row.id ? ':' + i.row.id : '')));
}, {});
{ const o = LD['new job refused'] || {}, s = o.s1 || {}, s2 = o.s2 || {}, items = Array.isArray((o.db || {}).items) ? o.db.items : [], items2 = Array.isArray((o.db2 || {}).items) ? o.db2.items : [], job = items.find(x => x.kind === 'project') || {}, cl = Array.isArray(o.calls) ? o.calls : [];
  ok(o.bad && /^Couldn’t send the new job Retry/.test(s.strip || '') && (s.btns || [])[0] === 'Retry' && s.tag === 'Couldn’t send' && s.retry && s.tries === 1 && s.ph === 0 && s.ups === 0 && s.shown === 2 && items.length === 3 && job.hold === 1 && items.filter(x => x.kind === 'photo').length === 2,
    'perch 16 (6): a job the database refuses is not tried over and over: it stays as "Couldn’t send the new job" with Retry (on the strip and the page), and its 2 photos are kept on the phone, not sent', { s, items: items.map(x => ({ kind: x.kind, tries: x.tries, hold: x.hold, needs: x.needs })) });
  ok(/Couldn’t send the new job/.test(s2.strip || '') && s2.card === 'Couldn’t send' && items2.length === 3, 'perch 16 (6): after a reload it is all still there: the job on Home tagged Couldn’t send, the strip, the job and both photos in the queue', { s2, n: items2.length });
  ok(o.sent && cl[0] === 'projects:' + o.pid && cl.filter(x => x === 'project_photos:' + o.pid).length === 2 && cl.filter(x => /^projects:/.test(x)).length === 1, 'perch 16 (6): Retry sends the job, then its 2 photos, each once', cl); }

/* 8: the form at 390x844 on a touch phone */
await RUN15('the new job form at 390', {}, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg); await pg.waitForTimeout(250);
  o.fit = await EV15(pg, () => { const p = document.getElementById('pick'), de = document.documentElement; if (!p || !document.getElementById('njSrc')) return null; const r = p.getBoundingClientRect(), chips = [...p.querySelectorAll('#njSrc .chip')], tops = new Set(chips.map(b => Math.round(b.getBoundingClientRect().top)));
    const out = [...p.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.left < r.left - 0.5 || q.right > r.right + 0.5); }).map(e => e.id || String(e.className) || e.tagName);
    return { vw: de.clientWidth, sw: de.scrollWidth, pw: p.clientWidth, psw: p.scrollWidth, rows: tops.size, out: out.slice(0, 6), inputs: [...p.querySelectorAll('input')].map(i => parseFloat(getComputedStyle(i).fontSize)) }; });
  o.floor = await EV15(pg, FLOOR, '#pick'); o.con = await EV15(pg, CONTRAST, '#pick');
}, { vp: { width: 390, height: 844 }, touch: true });
{ const o = LD['the new job form at 390'] || {}, f = o.fit || {}, fl = o.floor || {}, k = o.con || {};
  ok(o.open && o.filled && !!o.fit && f.sw === f.vw && f.psw <= f.pw && f.rows >= 3 && !(f.out || []).length && (f.inputs || []).length === 3 && f.inputs.every(x => x >= 16), 'perch 16 (8): at 390x844 the form has no sideways scroll: the 18 lead-source chips wrap onto rows inside the sheet, and its 3 fields are 16px', { open: o.open, filled: o.filled, fit: o.fit });
  ok(o.open && Array.isArray(fl.bad) && fl.bad.length === 0 && Array.isArray(fl.tiny) && fl.tiny.length === 0 && Array.isArray(k.low) && k.low.length === 0 && k.n > 20, 'perch 16 (8): every button, chip and field in the form is a 44px target, no text is under 11px, and all of it reads at 4.5:1 or better', { open: o.open, floor: fl, low: k.low, n: k.n }); }

/* 2, 8: at a computer: New job on the Clients page, the same form with no camera */
await RUN15('new job at a computer', {}, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#side .mrow'); await pg.waitForTimeout(300);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.ctable'), null, 4000);
  o.btn = await EV15(pg, () => { const b = document.getElementById('njDesk'), h = document.querySelector('.top h1'); if (!b || !h) return null; const r = b.getBoundingClientRect(), q = h.getBoundingClientRect(); return { t: b.textContent.trim(), icon: !!b.querySelector('svg circle'), h: Math.round(r.height), row: Math.abs((r.top + r.height / 2) - (q.top + q.height / 2)) < 20 }; });
  await CLK15(pg, '#njDesk'); o.form = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000); o.focus0 = await EV15(pg, () => document.activeElement ? document.activeElement.id : ''); o.filled = await NJFILL16(pg);
  o.f = await EV15(pg, () => { const p = document.getElementById('pick'), r = p ? p.getBoundingClientRect() : null; return { h3: ((document.querySelector('#pick h3') || {}).textContent || ''), go: document.querySelectorAll('#njGo').length, make: ((document.getElementById('njMake') || {}).textContent || '').trim(), focus: document.activeElement ? document.activeElement.id : '', cams: document.querySelectorAll('#shoot,[data-cam],#njGo').length, box: r ? { w: Math.round(r.width), mid: Math.round(r.left + r.width / 2 - innerWidth / 2) } : null }; });
  await CLK15(pg, '#njSrc [data-src="Referral"]'); await CLEARCL16(pg);
  await CLK15(pg, '#njMake'); o.made = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); await pg.waitForTimeout(300);
  o.after = await EV15(pg, () => ({ clicked: (window.__clicked || []).join(), view: window.Perch.state.view, h1: ((document.querySelector('.dname h1') || {}).textContent || ''), src: ((document.querySelector('.dname .pmeta .lsrc') || {}).textContent || ''), add: !!document.querySelector('.dname #addName'), stage: ((window.__calls.inserts.find(i => i.table === 'projects') || {}).row || {}).stage }));
}, { vp: DESK });
await RUN15('new job at a computer, location not shared', {}, [FETCH16], async (pg, o, c) => {
  await c.clearPermissions(); await pg.goto(P15); await pg.waitForSelector('#side .mrow'); await pg.waitForTimeout(300);
  const g0 = await EV15(pg, () => window.__geoCalls);
  o.form = await NJOPEN16(pg, true); await pg.waitForTimeout(800);
  o.f = await EV15(pg, (g) => ({ addr: (document.getElementById('njAddr') || {}).value, geo: window.__geoCalls - g, ask: (window.__geoAsk || []).length, focus: document.activeElement ? document.activeElement.id : '' }), g0);
}, { vp: DESK });
{ const o = LD['new job at a computer'] || {}, b = o.btn || {}, f = o.f || {}, a = o.after || {}, n = LD['new job at a computer, location not shared'] || {}, nf = n.f || {};
  ok(b.t === 'New job' && b.icon && b.h >= 44 && b.row, 'perch 16 (2): at a computer the Clients page has a New job button beside its heading', { btn: o.btn });
  ok(o.form && f.h3 === 'New job' && f.go === 0 && f.cams === 0 && f.make === 'Start job' && o.focus0 === 'njAddr' && !!f.box && Math.abs(f.box.mid) <= 2 && f.box.w <= 480, 'perch 16 (2, 8): it opens the same form, labelled New job, as a centred box, with no camera anywhere: one Start job, the typing starting in the address', Object.assign({ focus0: o.focus0 }, f));
  ok(o.filled && o.made && a.clicked === '' && a.view === 'profile' && a.h1 === '21 Sample Street' && a.src === 'Referral' && a.add && a.stage === 'Lead', 'perch 16 (2, 7): with the browser already sharing its location the address is filled in; Start job makes the job and opens its page, with no camera', a);
  ok(n.form && nf.addr === '' && nf.geo === 0 && nf.ask === 0 && nf.focus === 'njAddr', 'perch 16 (2, 4): at a computer that has not shared its location the form asks for nothing (no location prompt, no lookup) and the address is typed', nf); }

/* ---- perch 16, after the review (the verifiers' cases, made-up data only) ---- */
/* 6: a server error that passes (a 500, then a proxy's 502 page) is tried again by itself; only a refusal waits */
await RUN15('new job, a server error passes', { __proj5xx: 1, PERCH_Q_SCALE: 0.02 }, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njGo'); await pg.waitForTimeout(200);
  await pg.setInputFiles('#camIn', JPF(3)).catch(() => {});
  o.landed = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 1 && !document.getElementById('qstrip'), null, 8000);
  o.s1 = await EV15(pg, () => ({ order: window.__calls.inserts.map(i => i.table), tags: document.querySelectorAll('.jtag').length }));
  await pg.evaluate(() => { window.__proj502 = 1; });
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000); await pg.waitForTimeout(400);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg);
  await pg.fill('#njAddr', '7 Second Way, Testville, OH 45999').catch(() => {}); await CLK15(pg, '#njMake');
  o.landed2 = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').length === 2 && !document.getElementById('qstrip'), null, 8000);
  o.s2 = await EV15(pg, () => ({ tries: window.__calls.inserts.filter(i => i.table === 'projects').map(i => i.row.street), tags: document.querySelectorAll('.jtag').length }));
}, {});
{ const o = LD['new job, a server error passes'] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, ord = Array.isArray(s1.order) ? s1.order : [];
  ok(o.landed && ord.join() === 'projects,projects,audit_events,project_photos' && s1.tags === 0, 'perch 16 (6), after the review: a 500 on the new job\'s insert is tried again by itself: the job, then its photo, land with no Retry pressed (only a refusal waits for Retry)', { landed: o.landed, s1 });
  ok(o.landed2 && Array.isArray(s2.tries) && s2.tries.join('|') === '21 Sample Street|21 Sample Street|7 Second Way|7 Second Way' && s2.tags === 0, 'perch 16 (6), after the review: so is a proxy\'s 502 page (an HTML answer)', { landed2: o.landed2, s2 }); }

/* 5: the street line written another way: a direction (N / North), another ending (Blvd / Boulevard), and the address
   found where the phone is, which Google writes short in the line and long in its parts */
const REVN16 = [{ types: ['street_address'], formatted_address: '15 N Sample St, Testville, OH 45999, USA', address_components: [{ long_name: '15', short_name: '15', types: ['street_number'] }, { long_name: 'North Sample Street', short_name: 'N Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }, { long_name: '45999', short_name: '45999', types: ['postal_code'] }] }];
const ADD16 = [{ id: 'n1', name: 'Test North', address: '15 N Sample St, Testville, OH', street: '15 N Sample St', city: 'Testville' }, { id: 'n2', name: 'Test Boulevard', address: '20 Sample Blvd, Testville, OH', street: '20 Sample Blvd', city: 'Testville' }];
await RUN15('new job, street forms', { __projAdd: ADD16, __revAns: REVN16 }, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await PICK20(pg, '15 N Sample St, Testville, OH 45999'); await pg.waitForTimeout(300);
  const DUP = () => { const d = document.getElementById('njDup'); return d ? [...d.querySelectorAll('[data-dup]')].map(b => b.getAttribute('data-dup')).join() : null; };
  o.found = await EV15(pg, DUP);
  for (const [k, a] of [['blvd', '20 Sample Boulevard, Testville, OH'], ['north', '15 North Sample Street, Testville, OH'], ['south', '15 S Sample St, Testville, OH']]) { await pg.fill('#njAddr', a).catch(() => {}); await pg.waitForTimeout(450); o[k] = await EV15(pg, DUP); }
}, {});
{ const o = LD['new job, street forms'] || {};
  ok(o.open && o.filled && o.found === 'n1', 'perch 16 (5), after the review: standing at a client\'s house saved as "15 N Sample St" (no map point), the address found there (Google: "15 N Sample St" in the line, "North Sample Street" in its parts) shows Already a client here?', o);
  ok(o.blvd === 'n2' && o.north === 'n1' && o.south === '', 'perch 16 (5), after the review: "20 Sample Boulevard" matches 20 Sample Blvd and "15 North Sample Street" matches 15 N Sample St; South is another street', o); }

/* 4: one failed read of the map key, with bars showing, is not kept for the rest of the session */
await RUN15('new job, the key read fails once', { __revFail: true }, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); await WAITF(pg, () => /Type it/.test(((document.getElementById('njWhere') || {}).textContent || '')), null, 4000);
  o.first = await EV15(pg, () => ({ addr: document.getElementById('njAddr').value, where: document.getElementById('njWhere').textContent, cfg: window.__cfgAsk, ask: window.__geoAsk.length }));
  await pg.evaluate(() => { window.__revFail = false; });
  await CLK15(pg, '#njLoc'); o.second = await NJFILL16(pg);
  o.s2 = await EV15(pg, () => ({ cfg: window.__cfgAsk, ask: window.__geoAsk.length }));
}, {});
{ const o = LD['new job, the key read fails once'] || {}, f = o.first || {}, s = o.s2 || {};
  ok(o.open && f.addr === '' && /Couldn’t find the address here/.test(f.where || '') && o.second && s.cfg > f.cfg && s.ask === 1, 'perch 16 (4), after the review: when the key could not be read (bars, no answer), Use my location asks for it again once the server answers and fills the address in (it was kept as missing until Perch was reloaded)', { first: f, second: o.second, s }); }

/* 2, 3, the look: the form's errors are red; a street line of only commas is no address; Add name with nothing typed;
   an Add name the row rules let through to nothing is not called saved; the audit line is cut at 300 characters */
await RUN15('new job, errors and odd input', {}, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  const COL = (sel) => { const e = document.querySelector(sel); return e ? { t: e.textContent, c: getComputedStyle(e).color, bad: e.classList.contains('bad') } : null; };
  await CLK15(pg, '#njMake'); await pg.waitForTimeout(150); o.nosrc = await EV15(pg, COL, '#njErr');
  await CLK15(pg, '#njSrc [data-src="Other"]');
  await pg.fill('#njAddr', ' , , ').catch(() => {}); await CLK15(pg, '#njMake'); await pg.waitForTimeout(200);
  o.punct = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'projects').length, focus: (document.activeElement || {}).id }));
  o.where = await EV15(pg, COL, '#njWhere'); o.err = await EV15(pg, COL, '#njErr');
  await pg.fill('#njAddr', '9 Typed Ave, Sampletown, OH 45998').catch(() => {}); await pg.waitForTimeout(150); o.where2 = await EV15(pg, COL, '#njWhere');
  await CLK15(pg, '#njMake'); o.made = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'audit_events'), null, 6000); await pg.waitForTimeout(500);
  await CLK15(pg, '#addName'); await WAITF(pg, () => !!document.getElementById('nmIn'), null, 3000);
  await CLK15(pg, '#nmSave'); await pg.waitForTimeout(150); o.nm = await EV15(pg, COL, '#nmErr');
  await pg.evaluate(() => { window.__projNoUpd = true; });
  await pg.fill('#nmIn', 'Test Refused').catch(() => {}); await CLK15(pg, '#nmSave'); await WAITF(pg, () => /Couldn’t save/.test(((document.getElementById('nmErr') || {}).textContent || '')), null, 4000);
  o.ref = await EV15(pg, () => ({ err: (document.getElementById('nmErr') || {}).textContent, sheet: !!document.getElementById('nmIn'), upd: window.__calls.updates.filter(u => u.table === 'projects').length, toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'), h1: ((document.querySelector('.top h1') || {}).textContent || '') }));
  await pg.evaluate(() => { window.__projNoUpd = false; }); await CLK15(pg, '#nmClose');
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg);
  await pg.fill('#njName', 'Test ' + 'Verylongname'.repeat(40)).catch(() => {}); await CLK15(pg, '#njMake');
  o.long = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').length === 2, null, 6000);
  o.aud = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').map(i => i.row.detail));
}, {});
{ const o = LD['new job, errors and odd input'] || {}, RED = 'rgb(207, 17, 36)', nsrc = o.nosrc || {}, w = o.where || {}, er = o.err || {}, w2 = o.where2 || {}, nm = o.nm || {}, rf = o.ref || {}, aud = Array.isArray(o.aud) ? o.aud : [];
  ok(o.open && /Pick where this lead came from/.test(nsrc.t || '') && nsrc.c === RED && (o.punct || {}).ins === 0 && /Type the address/.test(er.t || '') && er.c === RED && w.t === 'Type the address, or tap Use my location.' && w.c === RED && w.bad && w2.t === '' && !w2.bad && w2.c !== RED, 'perch 16 (2), after the review: the form\'s errors are in red (no lead source; no address), so is the line under the address while it says to type one, and it goes back to grey once an address is typed', { nosrc: nsrc, err: er, where: w, where2: w2 });
  ok((o.punct || {}).ins === 0 && (o.punct || {}).focus === 'njAddr' && o.made, 'perch 16 (3), after the review: an address of only commas and spaces is no address: nothing is made and the focus goes to the field (a typed one then works)', { punct: o.punct, made: o.made });
  ok(nm.t === 'Type the name first.' && nm.c === RED, 'perch 16 (3), after the review: Add name with nothing typed says so in red', nm);
  ok(rf.err === 'Couldn’t save the name. Add it in the Cardinal app.' && rf.sheet && rf.upd === 1 && !/Name saved/.test(rf.toast || '') && rf.h1 === '9 Typed Ave', 'perch 16 (3), after the review: an Add name the database lets through to no row (its row rules) is not called saved: the sheet stays with the reason, the title stays the street', rf);
  ok(o.long && aud.length === 2 && aud[0] === 'Lead created in Perch — 9 Typed Ave' && aud[1].length === 300 && aud[1].indexOf('Lead created in Perch — Test Verylongname') === 0, 'perch 16 (3), after the review: the audit line is cut at 300 characters, as the Cardinal app\'s auditLog() cuts it', { long: o.long, lens: aud.map(a => String(a).length), first: aud[0] }); }

/* 2: a double tap on Start job: the second tap lands on what took the sheet's place (the camera button at 390, From
   phone at 375) and must do nothing */
for (const [w, h, sel] of [[390, 844, '#njMake'], [375, 667, '#njGo']]) {
  await RUN15('new job, double tap ' + w, {}, [FETCH16, CLICKS], async (pg, o) => {
    await pg.goto(P15); await pg.waitForSelector('#home .pcard');
    o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg); await CLK15(pg, '#njSrc [data-src="Truck"]');
    const bb = await pg.locator(sel).boundingBox().catch(() => null); await CLEARCL16(pg);
    await pg.tap(sel).catch(() => {}); await pg.waitForTimeout(120);
    o.first = await EV15(pg, () => (window.__clicked || []).join());
    /* what is under the finger now (a touch also reaches a button just beside the point) */
    o.under = bb ? await EV15(pg, (p) => { const e = document.elementFromPoint(p[0], p[1]); if (!e) return 'nothing'; const b = e.closest('button,a,[data-go],[data-ph],input'); return b ? (b.id || b.getAttribute('data-go') || b.tagName.toLowerCase()) : (e.className || e.tagName.toLowerCase()); }, [bb.x + bb.width / 2, bb.y + bb.height / 2]) : 'no box';
    if (bb) await pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2).catch(() => {});
    await pg.waitForTimeout(500);
    o.after = await EV15(pg, () => ({ clicked: (window.__clicked || []).join(), rows: window.__calls.inserts.filter(i => i.table === 'projects').length, view: window.Perch.state.view, sheet: !!document.getElementById('pick'), viewer: !!document.getElementById('viewer') }));
  }, { vp: { width: w, height: h }, touch: true });
  { const o = LD['new job, double tap ' + w] || {}, a = o.after || {};
    ok(o.open && o.filled && o.under !== 'no box' && a.clicked === o.first && o.first === (sel === '#njGo' ? 'camIn' : '') && a.rows === 1 && a.view === 'profile' && !a.sheet && !a.viewer, 'perch 16 (2), after the review: at ' + w + ' a double tap on ' + (sel === '#njGo' ? 'Start job and take photos' : 'Start job') + ' makes one job, and the second tap does nothing on what is under it (' + (o.under || '?') + ')', o); } }

/* 2: the browser's Back (Android's back gesture) with the form open steps back inside Perch: the form to the chooser,
   the chooser closed; closed any other way, the sheet leaves no history entry behind */
await RUN15('new job, Back', {}, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  const AT = () => ({ url: location.href, chooser: !!document.getElementById('chq'), form: !!document.getElementById('njAddr'), sheet: !!document.getElementById('pick'), view: window.Perch ? window.Perch.state.view : '', st: JSON.stringify(history.state) });
  o.open = await NJOPEN16(pg); await NJFILL16(pg); await pg.fill('#njName', 'Test Keep').catch(() => {});
  await pg.goBack({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(400); o.b1 = await EV15(pg, AT);
  await pg.goBack({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(400); o.b2 = await EV15(pg, AT);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg); await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njMake'); await pg.waitForTimeout(600); o.b3 = await EV15(pg, AT);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000); await pg.waitForTimeout(300);
  await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.querySelector('#pick [data-choose]'), null, 3000); await CLK15(pg, '#pick [data-choose]'); await pg.waitForTimeout(600); o.b4 = await EV15(pg, AT);
}, {});
{ const o = LD['new job, Back'] || {}, b1 = o.b1 || {}, b2 = o.b2 || {}, b3 = o.b3 || {}, b4 = o.b4 || {};
  ok(o.open && b1.url === P15 && b1.chooser && !b1.form && b1.view === 'home' && b2.url === P15 && !b2.sheet && b2.view === 'home', 'perch 16 (2), after the review: Back with the New job form open goes back to the chooser, and Back again closes it, Perch still open (it left Perch, and what was typed)', { b1, b2 });
  ok(b3.view === 'profile' && !b3.sheet && !/perchPick/.test(b3.st || '') && b4.view === 'profile' && !b4.sheet && !/perchPick/.test(b4.st || ''), 'perch 16 (2), after the review: after Start job, or picking a client in the chooser, no history entry of the sheet is left behind', { b3, b4 }); }

/* 6: the phone could not take the landed job off its queue (a write to its storage refused): the photo still goes, and
   after a reload the job is not sent again and no second "Lead created" line is written */
const DELFAIL16 = () => { try { const D = IDBObjectStore.prototype.delete; IDBObjectStore.prototype.delete = function () { if (window.__delFail && this.name === 'items') throw new DOMException('The write failed.', 'UnknownError'); return D.apply(this, arguments); }; } catch (e) {} };
await RUN15('new job, the queue cannot let go', { PERCH_Q_SCALE: 0.05 }, [FETCH16, CLICKS, DELFAIL16], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); await pg.waitForTimeout(300); await pg.fill('#njAddr', '9 Stuck St, Testville, OH 45999').catch(() => {}); await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njGo'); await pg.waitForTimeout(300);
  await pg.setInputFiles('#camIn', JPF(1)).catch(() => {}); await pg.waitForTimeout(400);
  await pg.evaluate(() => { window.__delFail = true; });
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000); await pg.waitForTimeout(300);
  o.s1 = await EV15(pg, () => window.__calls.inserts.map(i => i.table)); o.db1 = await QREAD15(pg);
  await pg.reload(); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(2500);
  o.s2 = await EV15(pg, () => window.__calls.inserts.map(i => i.table)); o.db2 = await QREAD15(pg);
}, {});
{ const o = LD['new job, the queue cannot let go'] || {}, s1 = Array.isArray(o.s1) ? o.s1 : [], s2 = Array.isArray(o.s2) ? o.s2 : [], i1 = Array.isArray((o.db1 || {}).items) ? o.db1.items : [], i2 = Array.isArray((o.db2 || {}).items) ? o.db2.items : null, j1 = i1.find(x => x.kind === 'project') || {};
  ok(o.sent && s1.filter(x => x === 'projects').length === 1 && s1.filter(x => x === 'audit_events').length === 1 && s1.filter(x => x === 'project_photos').length === 1 && j1.landed === 1, 'perch 16 (6), after the review: when the phone cannot take the landed job off its queue, its photo still goes (it waits on the job having landed), and the job is marked landed on the phone', { s1, job: { landed: j1.landed, kind: j1.kind } });
  ok(!!i2 && s1.filter(x => x === 'projects').length === 1 && !s2.includes('projects') && !s2.includes('audit_events') && !i2.some(x => x.kind === 'project'), 'perch 16 (6), after the review: after a reload that job is not sent again, no second "Lead created" line is written, and it is taken off the queue', { s2, left: (i2 || []).map(x => x.kind) }); }

/* 3, 6: Add name while the queue is reading what it holds: the job goes with the name, not the read from before it.
   The read is held back the way a slow phone holds it (the queue's list read gives what it held before the name) */
const STALE16 = () => { try { const G = IDBObjectStore.prototype.getAll; IDBObjectStore.prototype.getAll = function () { const r = G.apply(this, arguments); if (window.__stale && this.name === 'items') { const old = window.__stale; Object.defineProperty(r, 'result', { configurable: true, get() { return old; } }); } return r; }; } catch (e) {} };
await RUN15('new job, a name added while the queue reads', { PERCH_Q_SCALE: 0.05 }, [FETCH16, CLICKS, STALE16], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); await pg.waitForTimeout(300); await pg.fill('#njAddr', '6 Later Ln, Testville, OH 45999').catch(() => {}); await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njMake'); await pg.waitForTimeout(500);
  o.before = await QREAD15(pg);
  await pg.evaluate((items) => { window.__staleSnap = items; }, (o.before || {}).items || []);
  await CLK15(pg, '#addName'); await WAITF(pg, () => !!document.getElementById('nmIn'), null, 3000); await pg.fill('#nmIn', 'Test Later').catch(() => {}); await CLK15(pg, '#nmSave'); await pg.waitForTimeout(300);
  await pg.evaluate(() => { window.__stale = window.__staleSnap; });
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 8000); await pg.waitForTimeout(300);
  await pg.evaluate(() => { window.__stale = null; });
  o.row = await EV15(pg, () => { const r = (window.__calls.inserts.find(i => i.table === 'projects') || {}).row || {}; let k = {}; try { k = JSON.parse(r.checklist || '{}') || {}; } catch (e) {} return { name: r.name, later: !!k.name_later, aud: ((window.__calls.inserts.find(i => i.table === 'audit_events') || {}).row || {}).detail }; });
}, {});
{ const o = LD['new job, a name added while the queue reads'] || {}, r = o.row || {}, bi = Array.isArray((o.before || {}).items) ? o.before.items : [];
  ok(o.open && bi.some(x => x.kind === 'project' && x.row && x.row.name === '6 Later Ln') && o.sent && r.name === 'Test Later' && !r.later && r.aud === 'Lead created in Perch — Test Later', 'perch 16 (3, 6), after the review: a name added while the queue was reading the job is the name it sends (with name_later off), not the street from the read before it', { row: r, before: bi.map(x => x.kind + ':' + ((x.row || {}).name || '')) }); }

/* 1 (as perch 10a): Theo's iPhone sat zoomed in and slid sideways. iOS zooms in when a form control under 16px gets
   focus and leaves it zoomed. Checked on a 375px touch phone with made-up clients with very long names (?long), the
   new job form among the screens */
const SIDEWAYS = () => {
  /* the screen is the layout viewport (clientWidth): a mobile browser zooms OUT to fit a too-wide page, and then
     innerWidth grows to match it and a too-wide page would measure as fitting */
  const de = document.documentElement, iw = de.clientWidth, off = [];
  const free = (e) => { for (let p = e.parentElement; p && p !== document.body && p !== de; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible') return false; if (s.position === 'fixed') return true; } return true; };
  document.querySelectorAll('body *').forEach(e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || !e.getClientRects().length) return; const r = e.getBoundingClientRect(); if (r.width && (r.right > iw + 0.5 || r.left < -0.5) && free(e)) off.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']'); });
  return { iw, sw: de.scrollWidth, scale: window.visualViewport ? visualViewport.scale : 1, off, ctl: [...document.querySelectorAll('input,select,textarea')].map(c => [c.id || c.tagName.toLowerCase(), parseFloat(getComputedStyle(c).fontSize)]) };
};
/* text that runs past the screen or out of the box that clips it, and any scroller other than the sideways rows (the
   card reel, the chips) that can scroll sideways. An ellipsis is a cut on purpose and is skipped, and so is the client
   row's one-line meta strip, which clips by design */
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
  await mctx.route('**/*', ROUTE14);
  const pg = await mctx.newPage(); await pg.addInitScript(FAKE); await pg.addInitScript(FETCH16); pg.on('pageerror', e => errs.push('phone 375: ' + String(e)));
  const wide = [], cut = [], sizes = {}; let seen = 0, reelTA = '', reel = null;
  const look = async (name) => { await pg.evaluate(() => scrollTo(0, 0)); const r = await pg.evaluate(SIDEWAYS); seen++; if (r.sw !== r.iw || r.scale !== 1 || r.off.length) wide.push(name + ': ' + r.sw + '/' + r.iw + ' at ' + r.scale + 'x ' + r.off.join(' ')); r.ctl.forEach(([k, px]) => { sizes[k] = px; });
    const t = await pg.evaluate(TEXTPAST); if (t.out.length || t.side.length) cut.push(name + ': ' + t.out.concat(t.side).join(' | ')); };
  /* taps go through the page itself, so a page wider than the screen still reports red instead of stalling */
  const tap = (sel) => pg.evaluate((q) => document.querySelector(q).click(), sel);
  const step = async (name, fn) => { try { await fn(); await look(name); } catch (e) { wide.push(name + ': could not run - ' + String(e).split('\n')[0].slice(0, 90)); } };
  await pg.goto(pathToFileURL(file).href + '?long=1');
  await step('home', async () => { await pg.waitForSelector('#home .pcard'); await pg.waitForFunction(() => /added/.test(document.getElementById('hupd').innerText)); await pg.waitForTimeout(300); reelTA = await pg.$eval('#reel', e => getComputedStyle(e).touchAction);
    reel = await pg.evaluate(() => ({ head: Math.round(document.querySelector('#home .hsec h2').getBoundingClientRect().left), card: Math.round(document.querySelector('#reel .pslot').getBoundingClientRect().left), x: document.getElementById('reel').scrollLeft })); });
  await step('menu open', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); });
  await step('home after the menu', async () => { await tap('#scrim'); await pg.waitForFunction(() => !document.getElementById('drawer')); });
  await step('clients list', async () => { await tap('#seeAll'); await pg.waitForSelector('#rows .client'); });
  await step('camera chooser', async () => { await tap('#shoot'); await pg.waitForSelector('#pick #chq'); });
  await step('new job form', async () => { await tap('#njOpen'); await pg.waitForSelector('#njAddr'); await pg.waitForFunction(() => document.getElementById('njAddr').value !== '' || !!document.querySelector('#njPicks [data-njpick]')); });
  await step('long client page', async () => { await tap('#scrim'); await tap('[data-pid="l8"]'); await pg.waitForSelector('.status'); });
  await step('job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick'); });
  await step('chat page', async () => { await tap('#jobClose'); await tap('.chatrow'); await pg.waitForSelector('#chatpage'); });
  await step('shot list', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('.gbtns [data-go="gallery"]'); await pg.waitForSelector('.seg'); await tap('[data-gmode="shot"]'); });
  await step('no-space client page', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('.top [data-back]'); await pg.waitForSelector('#rows .client'); await tap('[data-pid="l9"]'); await pg.waitForSelector('.status'); await pg.waitForSelector('.addr'); });
  await step('no-space job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick #jobClose'); });
  await step('no-space gallery', async () => { await tap('#jobClose'); await tap('[data-go="gallery"]'); await pg.waitForSelector('.seg'); });
  await step('recents', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="recents"]'); await pg.waitForSelector('#rec .rec'); });
  await step('sign in', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="signout"]'); await pg.waitForSelector('#si'); });
  ok(seen === 15 && wide.length === 0, 'perch 16 (1): on a 375px phone, with very long made-up names and addresses, no page is wider than the screen and nothing runs past its edges, menu open or closed, the new job form among them (as perch 10a)', wide);
  ok(seen === 15 && cut.length === 0, 'perch 16 (1): and no text is cut off at the screen edge or inside its box, and no sheet or menu scrolls sideways, with a name, address and crew name that have no spaces (as perch 10a)', cut);
  ok(Object.keys(sizes).length >= 6 && Object.values(sizes).every(px => px >= 16), 'perch 16 (1): every input, select and textarea is at least 16px, so iOS never zooms the page in when one is tapped (as perch 10a)', sizes);
  const pc = await pg.evaluate(() => { const h = getComputedStyle(document.documentElement), b = getComputedStyle(document.body); return { ta: [h.touchAction, b.touchAction].join(), ox: [h.overflowX, b.overflowX].join(), vp: document.querySelector('meta[name=viewport]').content }; });
  ok(pc.ta === 'manipulation,manipulation' && reelTA === 'manipulation' && !/maximum-scale|user-scalable/i.test(pc.vp), 'perch 16 (1): double-tap zoom is off (touch-action: manipulation) and pinch zoom still works (no maximum-scale, no user-scalable) (as perch 10a)', Object.assign({ reel: reelTA }, pc));
  ok(pc.ox === 'clip,clip', 'perch 16 (1): html and body clip sideways overflow with clip, not hidden, so sticky still works (as perch 10a)', pc.ox);
  ok(!!reel && Math.abs(reel.card - reel.head) <= 1, 'perch 16 (1): on Home the first client card lines up with the Clients heading instead of snapping to the screen edge (as perch 10a)', reel);
  await mctx.close(); } catch (e) { ok(false, 'perch 16 (1): the 375px phone checks could not run on this build: ' + String(e).slice(0, 160)); }

/* ======== perch 17 (5 Dec 2026): Back steps through Perch; the photo viewer moves, counts, zooms and loads ahead.
   The fake database and made-up photos only (__img17: a1's photos as stored ones on a made-up host, drawn as SVG
   here, the even ones tall and the odd ones wide; __chat17: more chat lines about photos) ======== */
const P17 = pathToFileURL(file).href;
const SVG17 = (w, h, k) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><rect width="' + w + '" height="' + h + '" fill="#b8c7d4"/>' +
  '<polygon points="0,' + Math.round(h * 0.62) + ' ' + Math.round(w / 2) + ',' + Math.round(h * 0.3) + ' ' + w + ',' + Math.round(h * 0.62) + ' ' + w + ',' + h + ' 0,' + h + '" fill="#4d5a68"/>' +
  '<rect x="0" y="' + Math.round(h * 0.9) + '" width="' + w + '" height="' + Math.round(h * 0.1) + '" fill="#2f6f3e"/><text x="24" y="70" font-size="52" font-family="sans-serif" fill="#142334">Sample photo ' + k + '</text></svg>';
const IMG17 = (r) => { const m = /\/p(\d+)(-t)?\.jpg$/.exec(r.request().url()), k = m ? +m[1] : 0; return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: k % 2 === 0 ? SVG17(600, 1100, k) : SVG17(1200, 560, k) }); };
const REQS17 = (pg, o) => { o.reqs = []; pg.on('request', r => { const u = r.url(); if (u.startsWith('https://img17.test/')) o.reqs.push(u.slice(19)); }); };
const AT17 = () => { const v = document.getElementById('viewer'); let st = null; try { st = history.state; } catch (e) {}
  return { doc: window.__doc17 || 0, view: window.Perch ? window.Perch.state.view : '', pid: window.Perch ? window.Perch.state.pid : null, viewer: !!v, pick: !!document.getElementById('pick'), scs: !!document.querySelector('#pick.scs'),
    drawer: !!document.getElementById('drawer'), chooser: !!document.getElementById('chq'), form: !!document.getElementById('njAddr'), o: st && st.perch ? st.o : (st ? JSON.stringify(st).slice(0, 60) : 'null'), url: location.href.replace(/^.*\//, '') }; };
const EVA17 = (pg) => pg.evaluate(AT17).catch(e => ({ gone: String(e).slice(0, 80) }));
const BACK17 = async (pg, ms) => { await pg.evaluate(() => history.back()).catch(() => {}); await pg.waitForTimeout(ms || 450); };
const MARK17 = (pg) => pg.evaluate(() => { window.__doc17 = 1; }).catch(() => {});
const CNT17 = () => { const v = document.getElementById('viewer'), c = v && v.querySelector('#vCount'); return { open: !!v, ph: v ? v.dataset.ph : '', count: c ? c.textContent.replace(/\s+/g, ' ').trim() : (v ? ((v.querySelector('.shead b') || {}).textContent || '') : '') }; };
const SCALE17 = () => { const i = document.querySelector('#viewer .pic img'); if (!i) return null; const t = getComputedStyle(i).transform; if (!t || t === 'none') return 1; const m = new DOMMatrix(t); return +m.a.toFixed(3); };
const MAT17 = () => { const i = document.querySelector('#viewer .pic img'); if (!i) return null; const t = getComputedStyle(i).transform; const m = !t || t === 'none' ? new DOMMatrix() : new DOMMatrix(t); return { a: +m.a.toFixed(3), e: Math.round(m.e), f: Math.round(m.f) }; };
const MID17 = () => { const i = document.querySelector('#viewer .pic img'); if (!i) return { x: 0, y: 0 }; const r = i.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), l: r.left, t: r.top }; };
const PICBOX17 = () => { const p = document.querySelector('#viewer .pic'); if (!p) return null; const r = p.getBoundingClientRect(); return { l: r.left, r: r.right, y: Math.round(r.top + r.height / 2), w: innerWidth }; };
const IMGOK17 = () => { const i = document.querySelector('#viewer .pic img'); return !!i && i.complete && i.naturalWidth > 0; };
/* a finger's swipe and a two-finger pinch, through the browser's own touch input */
const SWIPE17 = async (pg, x0, y0, x1, y1) => { const s = await pg.context().newCDPSession(pg);
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= 8; i++) await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] });
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await s.detach(); await pg.waitForTimeout(250); };
const PINCH17 = async (pg, cx, cy) => { const s = await pg.context().newCDPSession(pg), P = (d) => [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }];
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: P(30) });
  for (let d = 40; d <= 110; d += 10) await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: P(d) });
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await s.detach(); await pg.waitForTimeout(300); };
const DTAP17 = async (pg, x, y) => { await pg.touchscreen.tap(x, y); await pg.waitForTimeout(90); await pg.touchscreen.tap(x, y); await pg.waitForTimeout(350); };
/* nothing of the viewer over the photo's top or bottom tenth; the counter and the close button 44px and readable on
   any photo (their backing laid over white, the worst case) */
const LAY17 = () => { const v = document.getElementById('viewer'), i = v && v.querySelector('.pic img'); if (!i || !i.naturalWidth) return null;
  const r = i.getBoundingClientRect(), k = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k, L = r.left + (r.width - w) / 2, T = r.top + (r.height - h) / 2;
  const bands = [[T, T + h * 0.1], [T + h * 0.9, T + h]];
  const hit = [...v.querySelectorAll('*')].filter(e => e !== i && !e.contains(i) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').filter(e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && q.right > L + 0.5 && q.left < L + w - 0.5 && bands.some(([a, b]) => q.bottom > a + 0.5 && q.top < b - 0.5); }).map(e => e.id || String(e.className) || e.tagName);
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number), lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const read = (sel) => { const e = v.querySelector(sel); if (!e) return null; const q = e.getBoundingClientRect(), cs = getComputedStyle(e), fg = rgb(cs.color), bg = rgb(cs.backgroundColor), a = bg.length > 3 ? bg[3] : (bg.length ? 1 : 0), over = [0, 1, 2].map(j => (bg[j] || 0) * a + 255 * (1 - a)), l1 = lum(fg), l2 = lum(over);
    return { w: Math.round(q.width), h: Math.round(q.height), ratio: +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2) }; };
  return { photo: [Math.round(w), Math.round(h)], hit, count: read('#vCount'), close: read('#vClose') };
};
const IPAD17 = { vp: { width: 1194, height: 834 }, touch: true };

/* 1. Back: the photo, then the gallery, the client, Home, all inside Perch, on a phone, an iPad, a computer and a 3440 monitor */
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['iPad', IPAD17, false], ['computer', { vp: DESK }, true], ['3440 monitor', { vp: WIDE }, true]]) {
  await RUN15('p17 back chain ' + k, {}, [], async (pg, o) => {
    const home = desk ? '#side .mrow' : '#home .pcard';
    await pg.goto(P17 + '?before'); await pg.waitForSelector(home); await pg.goto(P17); await pg.waitForSelector(home); await MARK17(pg);
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000);
    if (!desk) { await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery' && document.querySelectorAll('#gal .ph').length > 3, null, 4000); }
    await CLK15(pg, '#gal .ph >> nth=2'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150);
    o.s0 = await EVA17(pg); o.seq = [];
    for (let i = 0; i < 3; i++) { await BACK17(pg); o.seq.push(await EVA17(pg)); }
  }, o2);
  const o = LD['p17 back chain ' + k] || {}, s = o.seq || [], want = desk ? ['profile', 'list', 'home'] : ['gallery', 'profile', 'home'];
  ok(!!o.s0 && o.s0.viewer && o.s0.o === 'viewer' && s.length === 3 && s.every((x, i) => x.doc === 1 && x.view === want[i] && !x.viewer && x.o === '') && s[0].pid === 'a1' && (desk || s[1].pid === 'a1'),
    'perch 17 (1): ' + k + ': Back closes the photo, then goes ' + (desk ? 'from the client (at a computer its Photos tab is the gallery) to the Clients page' : 'from the gallery to the client') + ', then Home, all inside Perch (the same page; it never leaves for the page before it)', o);
}

/* 1. Back with the menu or a sheet open closes only that; closed with a tap beside it, its X or Esc, it leaves no entry */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 back layers ' + k, {}, [], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
    await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await pg.waitForTimeout(100); o.m0 = await EVA17(pg);
    await BACK17(pg); o.m1 = await EVA17(pg);
    await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('jobBtn'), null, 6000);
    await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await UNSHEET15(pg); await pg.waitForTimeout(450); o.m2 = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await pg.waitForTimeout(100); o.s0 = await EVA17(pg);
    await BACK17(pg); o.s1 = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await CLK15(pg, '#jobClose'); await pg.waitForTimeout(450); o.x = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await pg.keyboard.press('Escape'); await pg.waitForTimeout(450); o.esc = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await UNSHEET15(pg); await pg.waitForTimeout(450); o.out = await EVA17(pg);
    await BACK17(pg); o.home = await EVA17(pg);
  }, o2);
  const o = LD['p17 back layers ' + k] || {}, m0 = o.m0 || {}, m1 = o.m1 || {}, m2 = o.m2 || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, hm = o.home || {};
  ok(m0.drawer && m0.o === 'drawer' && m1.doc === 1 && !m1.drawer && m1.view === 'home' && m1.o === '' && m2.doc === 1 && !m2.drawer && m2.o === '' && m2.view === 'profile',
    'perch 17 (1): ' + k + ': Back with the menu open closes only the menu (Home stays); closed with a tap beside it, the menu leaves no history entry', { m0, m1, m2 });
  ok(s0.pick && s0.o === 'pick' && s1.doc === 1 && !s1.pick && s1.view === 'profile' && s1.pid === 'a1' && [o.x, o.esc, o.out].every(e => !!e && e.doc === 1 && !e.pick && e.o === '' && e.view === 'profile') && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1): ' + k + ': Back with a sheet open (Job details) closes only the sheet; closed with its X, Esc or a tap outside it leaves no entry, so one Back then goes Home', { s0, s1, x: o.x, esc: o.esc, out: o.out, home: hm });
}
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 back layers ' + k, {}, [FETCH16], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector('#side .mrow'); await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await MARK17(pg);
    await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.getElementById('njDesk'), null, 4000);
    await CLK15(pg, '#njDesk'); await WAITF(pg, () => !!document.getElementById('njAddr')); await pg.waitForTimeout(150); o.f0 = await EVA17(pg);
    await BACK17(pg); o.f1 = await EVA17(pg);
    await CLK15(pg, '#njDesk'); await WAITF(pg, () => !!document.getElementById('njAddr')); await pg.waitForTimeout(150); await pg.keyboard.press('Escape'); await pg.waitForTimeout(450); o.esc = await EVA17(pg);
    await BACK17(pg); o.home = await EVA17(pg);
  }, { vp });
  const o = LD['p17 back layers ' + k] || {}, f0 = o.f0 || {}, f1 = o.f1 || {}, es = o.esc || {}, hm = o.home || {};
  ok(f0.form && f0.o === 'pick' && f1.doc === 1 && !f1.pick && f1.view === 'list' && f1.o === '' && es.doc === 1 && !es.pick && es.o === '' && es.view === 'list' && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1): at a computer (' + k + ') the same rules: Back with the New job form open closes only it; closed with Esc it leaves no entry, so one Back then goes from the Clients page Home (the side panel is the menu, not a layer)', o);
}

/* 1. the New job form folded in: from Recents, Back goes form, chooser, closed, then Home */
await RUN15('p17 new job back', {}, [FETCH16], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000);
  await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.getElementById('njOpen')); await CLK15(pg, '#njOpen'); await WAITF(pg, () => !!document.getElementById('njAddr')); await pg.waitForTimeout(150); o.f = await EVA17(pg);
  await BACK17(pg); o.b1 = await EVA17(pg); await BACK17(pg); o.b2 = await EVA17(pg); await BACK17(pg); o.b3 = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 new job back'] || {}, f = o.f || {}, b1 = o.b1 || {}, b2 = o.b2 || {}, b3 = o.b3 || {};
  ok(f.form && f.o === 'form' && b1.doc === 1 && b1.chooser && !b1.form && b1.o === 'pick' && b1.view === 'recents' && b2.doc === 1 && !b2.pick && b2.o === '' && b2.view === 'recents' && b3.doc === 1 && b3.view === 'home',
    'perch 17 (1): the New job form is part of the same history: opened from Recents, Back goes from the form to the chooser, closes the chooser, then goes Home', o); }

/* 1. a link with ?p= opens the client; Back goes Home, not out */
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 deep link ' + k, {}, [], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard');
    await pg.goto(P17 + '?p=c3'); o.open = await WAITF(pg, () => !!window.Perch && window.Perch.state.view === 'profile' && window.Perch.state.pid === 'c3' && !document.querySelector('#app main[data-opening]'), null, 6000); await MARK17(pg); await pg.waitForTimeout(200);
    o.s0 = await EVA17(pg); await BACK17(pg, 700); o.b1 = await EVA17(pg);
  }, o2);
  const o = LD['p17 deep link ' + k] || {}, b1 = o.b1 || {};
  ok(o.open && b1.doc === 1 && b1.view === 'home' && /p=c3/.test(b1.url || ''), 'perch 17 (1): ' + k + ': a link with ?p=<client> opens that client, and Back then goes Home inside Perch, not back out to the page before', o);
}

/* 1 + perch 13g: Show a customer keeps its guard, and fits the new history */
await RUN15('p17 show a customer', {}, [SEED13], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 6000); await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick .scrow'), null, 5000);
  await BACK17(pg, 700); o.b1 = await EVA17(pg);
  await CLK15(pg, '#scX'); await pg.waitForTimeout(600); o.x = await EVA17(pg);
  await BACK17(pg, 600); o.home = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 show a customer'] || {}, b1 = o.b1 || {}, x = o.x || {}, hm = o.home || {};
  ok(b1.doc === 1 && b1.scs && x.doc === 1 && !x.pick && x.view === 'profile' && x.pid === 'a1' && x.o === '' && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1) with perch 13g: Back while Show a customer is open still keeps it open; after its X, Back goes from the client Home inside Perch', o); }

/* 1. after a reload: Show a customer comes back (perch 13g), and after its X one Back goes Home; a ?p= link reloaded on
   Home opens its client again with Home still under it */
await RUN15('p17 reloads', {}, [SEED13], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard');
  await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 6000); await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick .scrow'), null, 5000);
  await pg.reload(); o.back = await WAITF(pg, () => !!document.querySelector('#pick.scs .scrow'), null, 8000); await MARK17(pg); await pg.waitForTimeout(300);
  await CLK15(pg, '#scX'); await pg.waitForTimeout(600); o.x = await EVA17(pg);
  await BACK17(pg, 800); o.home = await EVA17(pg);
  await pg.goto(P17 + '?p=c3'); await WAITF(pg, () => !!window.Perch && window.Perch.state.view === 'profile' && window.Perch.state.pid === 'c3' && !document.querySelector('#app main[data-opening]'), null, 6000);
  await BACK17(pg, 700); o.d1 = await EVA17(pg);
  await pg.reload(); o.again = await WAITF(pg, () => !!window.Perch && window.Perch.state.view === 'profile' && window.Perch.state.pid === 'c3' && !document.querySelector('#app main[data-opening]'), null, 6000); await MARK17(pg); await pg.waitForTimeout(200);
  await BACK17(pg, 700); o.d2 = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 reloads'] || {}, x = o.x || {}, hm = o.home || {}, d1 = o.d1 || {}, d2 = o.d2 || {};
  ok(o.back && x.doc === 1 && !x.pick && x.view === 'profile' && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1) with perch 13g: a reload while Show a customer is open still brings it back; after its X a single Back goes from the client Home inside Perch (the entry the sheet left under itself is passed over)', o);
  ok(d1.view === 'home' && o.again && d2.doc === 1 && d2.view === 'home',
    'perch 17 (1): a ?p= link reloaded after Back reached Home opens its client again, and Back from it still goes Home inside Perch, not out', o); }

/* 2. swiping 3 times moves 3 photos within the Before filter; the counter follows; a swipe from the screen's edge, or
   up and down, moves nothing */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 swipe ' + k, { __marks: true }, [], async (pg, o) => {
    await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '[data-filt="before"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50, null, 4000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(200);
    const b = await EV15(pg, PICBOX17); if (!b || b.evalError) return; const L = b.l + (b.r - b.l) * 0.22, R = b.l + (b.r - b.l) * 0.78;
    o.c0 = await EV15(pg, CNT17); o.steps = [];
    for (let i = 0; i < 3; i++) { await SWIPE17(pg, R, b.y, L, b.y); o.steps.push(await EV15(pg, CNT17)); }
    await SWIPE17(pg, 8, b.y, 8 + (b.r - b.l) * 0.6, b.y); o.edge = await EV15(pg, CNT17);
    await SWIPE17(pg, (L + R) / 2, b.y + 120, (L + R) / 2 + 10, b.y - 120); o.vert = await EV15(pg, CNT17);
    await SWIPE17(pg, L, b.y, R, b.y); o.back = await EV15(pg, CNT17);
    o.flat = await EV15(pg, SCALE17);
  }, o2);
  const o = LD['p17 swipe ' + k] || {}, st = o.steps || [];
  ok(!!o.c0 && o.c0.count === '1 of 60 · Before' && st.map(s => s.count).join('|') === '2 of 60 · Before|3 of 60 · Before|4 of 60 · Before' && st.map(s => s.ph).join() === 'p41,p42,p43' && !!o.edge && o.edge.ph === 'p43' && !!o.vert && o.vert.ph === 'p43' && !!o.back && o.back.ph === 'p42' && o.back.count === '3 of 60 · Before' && o.flat === 1,
    'perch 17 (2): ' + k + ': swiping 3 times moves 3 photos within the Before filter, in its order, and the counter matches ("4 of 60 · Before"); a swipe the other way moves back; a swipe from the screen\'s edge or up and down moves nothing', o);
}

/* 2. the arrow keys at a computer, in the After filter */
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 keys ' + k, { __marks: true }, [], async (pg, o) => {
    await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '[data-filt="after"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 3, null, 4000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, () => !!document.querySelector('#viewer .vside')); o.c = [await EV15(pg, CNT17)];
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) { await pg.keyboard.press(key); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(450); o.esc = await EVA17(pg);
  }, { vp });
  const o = LD['p17 keys ' + k] || {}, c = o.c || [], es = o.esc || {};
  ok(c.map(x => x.count).join('|') === '1 of 3 · After|2 of 3 · After|3 of 3 · After|3 of 3 · After|2 of 3 · After' && c.map(x => x.ph).join() === 'p100,p101,p102,p102,p101' && !es.viewer && es.o === '' && es.view === 'profile',
    'perch 17 (2): at a computer (' + k + ') the arrow keys move through the After photos in their order with the counter ("2 of 3 · After"), stopping at the last; Esc closes and leaves no history entry', o);
}

/* 3. zoom: a double tap zooms in on that spot of the display copy and a second one zooms out; two fingers pinch; at a
   computer a click; zoomed in, a drag moves the photo; the original is never asked for */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 zoom ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17); REQS17(pg, o);
    await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=1'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(150);
    const m = await EV15(pg, MID17); o.src = await EV15(pg, () => (document.querySelector('#viewer .pic img') || {}).src || '');
    o.s0 = await EV15(pg, SCALE17); const tx = m.x - 40, ty = m.y - 30;
    await DTAP17(pg, tx, ty); o.m1 = await EV15(pg, MAT17); o.cls = await EV15(pg, () => document.getElementById('viewer').classList.contains('zoomed'));
    /* the tapped spot of the photo stays under the finger (sideways; up and down a short photo is kept centred) */
    if (o.m1 && o.m1.a > 1) o.keep = Math.round(Math.abs(((tx - m.l) - o.m1.e) / o.m1.a - (tx - m.l)));
    await DTAP17(pg, m.x, m.y); o.s2 = await EV15(pg, SCALE17);
    await PINCH17(pg, m.x, m.y); o.s3 = await EV15(pg, SCALE17);
    await DTAP17(pg, m.x, m.y); o.s4 = await EV15(pg, SCALE17);
    o.orig = o.reqs.filter(u => /\/orig\//.test(u)); o.reqs = o.reqs.length;
  }, o2);
  const o = LD['p17 zoom ' + k] || {}, m1 = o.m1 || {};
  ok(o.s0 === 1 && m1.a > 1.5 && o.cls === true && o.keep != null && o.keep <= 2 && o.s2 === 1 && o.s3 > 1.3 && o.s4 === 1 && /img17\.test\/projects\/a1\/p1\.jpg$/.test(o.src || '') && Array.isArray(o.orig) && o.orig.length === 0,
    'perch 17 (3): ' + k + ': a double tap zooms in (scale above 1) on the display copy at the tapped spot, a second one zooms back out; a pinch zooms; the original is never loaded', o);
}
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 zoom ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17); REQS17(pg, o);
    await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(150);
    const m = await EV15(pg, MID17); o.s0 = await EV15(pg, SCALE17);
    await pg.mouse.click(m.x + 30, m.y + 20); await pg.waitForTimeout(350); o.m1 = await EV15(pg, MAT17);
    await pg.mouse.move(m.x, m.y); await pg.mouse.down(); await pg.mouse.move(m.x - 120, m.y - 160, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(120); o.m2 = await EV15(pg, MAT17);
    await pg.mouse.click(m.x, m.y); await pg.waitForTimeout(350); o.s3 = await EV15(pg, SCALE17);
    o.orig = o.reqs.filter(u => /\/orig\//.test(u)); o.reqs = o.reqs.length;
  }, { vp });
  const o = LD['p17 zoom ' + k] || {}, m1 = o.m1 || {}, m2 = o.m2 || {};
  ok(o.s0 === 1 && m1.a >= 2 && m2.a === m1.a && (Math.abs(m2.f - m1.f) > 20 || Math.abs(m2.e - m1.e) > 20) && o.s3 === 1 && Array.isArray(o.orig) && o.orig.length === 0,
    'perch 17 (3): at a computer (' + k + ') a click zooms in on the display copy, a drag then moves the photo, a second click zooms out; the original is never loaded', o);
}

/* 3. the photos either side are loaded ahead (their display copies) */
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 preload ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17); REQS17(pg, o);
    await pg.goto(P17); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard');
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 8, null, 6000); await pg.waitForTimeout(300);
    const near = (re) => o.reqs.filter(u => re.test(u));
    o.before = near(/\/p[4-7]\.jpg$/);
    await CLK15(pg, '#gal .ph[data-ph="p5"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(500); o.open = near(/\/p[4-7]\.jpg$/);
    await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(500); o.next = near(/\/p7\.jpg$/);
    o.orig = o.reqs.filter(u => /\/orig\//.test(u)); o.reqs = o.reqs.length;
  }, o2);
  const o = LD['p17 preload ' + k] || {}, op = (o.open || []).join();
  ok(Array.isArray(o.before) && o.before.length === 0 && /p4\.jpg/.test(op) && /p5\.jpg/.test(op) && /p6\.jpg/.test(op) && (o.next || []).length >= 1 && Array.isArray(o.orig) && o.orig.length === 0,
    'perch 17 (3): ' + k + ': the photos before and after the one open are loaded ahead (their display copies, never the originals): opening the 6th asks for the 5th and 7th, moving on asks for the 8th', o);
}

/* 2. a photo waiting to send is one of the job's photos in the viewer: its counter, Retry and Save to phone, and Back */
await RUN15('p17 waiting photo', {}, [], async (pg, o, c) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  o.open = await OPEN15(pg, 'a1', false);
  await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(4)).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 4000);
  o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]'); await WAITF(pg, () => !!document.getElementById('viewer'));
  o.v = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { head: (v.querySelector('.shead b') || {}).textContent || '', small: ((v.querySelector('#vCount small') || {}).textContent || ''), btns: [...v.querySelectorAll('.vacts button')].map(b => b.textContent.trim()).join('|'), ph: v.dataset.ph } : null; });
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(200); o.next = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); o.prev = await EV15(pg, CNT17);
  await BACK17(pg); o.back = await EVA17(pg);
  await c.setOffline(false);
}, { touch: true });
{ const o = LD['p17 waiting photo'] || {}, v = o.v || {}, nx = o.next || {}, pv = o.prev || {}, bk = o.back || {};
  ok(o.vopen && v.head === 'Waiting to send' && v.small === '1 of 131' && v.btns === 'Retry|Save to phone' && nx.ph === 'p0' && nx.count === '2 of 131' && /^q:/.test(pv.ph || '') && bk.doc === 1 && !bk.viewer && bk.view === 'profile',
    'perch 17 (2): a photo waiting to send opens in the viewer as one of the job\'s photos ("1 of 131", Retry and Save to phone), moves on to the next with the others, and Back closes it inside Perch', o); }

/* 2. Recents, the job chat and a past job: each opens its own photos in the viewer, in their order, with a counter */
await RUN15('p17 recents set', {}, [], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => document.querySelectorAll('#rec [data-rec]').length >= 3, null, 4000);
  o.ids = await EV15(pg, () => [...document.querySelectorAll('#rec [data-rec]')].map(b => b.getAttribute('data-rec')));
  o.head = await EV15(pg, () => { const b = document.querySelector('#rec .rec .l1'); if (!b) return null; const r = b.getBoundingClientRect(); return { tag: b.tagName, pid: b.getAttribute('data-pid'), h: Math.round(r.height) }; });
  await CLK15(pg, '#rec [data-rec] >> nth=1'); await WAITF(pg, () => !!document.getElementById('viewer')); o.c1 = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(150); o.c2 = await EV15(pg, CNT17);
  await BACK17(pg); o.back = await EVA17(pg);
  await CLK15(pg, '#rec .rec .l1 >> nth=0'); await WAITF(pg, () => window.Perch.state.view === 'profile' && !document.querySelector('#app main[data-opening]'), null, 6000); o.client = await EVA17(pg);
  await BACK17(pg); o.back2 = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 recents set'] || {}, ids = Array.isArray(o.ids) ? o.ids : [], c1 = o.c1 || {}, c2 = o.c2 || {}, bk = o.back || {}, hd = o.head || {}, cl = o.client || {}, b2 = o.back2 || {};
  ok(ids.length >= 3 && c1.ph === ids[1] && c1.count === '2 of ' + ids.length + ' · Recents' && c2.ph === ids[2] && c2.count === '3 of ' + ids.length + ' · Recents' && bk.doc === 1 && !bk.viewer && bk.view === 'recents' && hd.tag === 'BUTTON' && hd.h >= 44 && cl.view === 'profile' && b2.doc === 1 && b2.view === 'recents',
    'perch 17 (2): a Recents photo opens in the viewer and moves through the photos shown on Recents in their order ("2 of N · Recents"); Back closes it; the group\'s heading (44px) opens the client, and Back from there returns to Recents', o); }
await RUN15('p17 chat set', { __chat17: true }, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('.chatrow'), null, 6000);
  await CLK15(pg, '.chatrow'); await WAITF(pg, () => document.querySelectorAll('#chatpage .mph').length >= 4, null, 5000);
  o.n = await EV15(pg, () => document.querySelectorAll('#chatpage .mph').length);
  await CLK15(pg, '#chatpage .mph >> nth=1'); await WAITF(pg, () => !!document.getElementById('viewer')); o.c = [await EV15(pg, CNT17)];
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) { await pg.keyboard.press(key); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
  await BACK17(pg); o.back = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 chat set'] || {}, c = o.c || [], bk = o.back || {};
  ok(o.n === 4 && c.map(x => x.ph).join() === 'p3,p5,p5,p3,p0' && c.map(x => x.count).join('|') === '2 of 3 · Chat|3 of 3 · Chat|3 of 3 · Chat|2 of 3 · Chat|1 of 3 · Chat' && !bk.viewer && bk.view === 'chat',
    'perch 17 (2): a photo in the job chat opens in the viewer and moves through the chat\'s photos (each once, in the chat\'s order: "2 of 3 · Chat"), not the whole job; Back closes it and stays on the chat', o); }
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 past set ' + k, { __thumbs: true }, [], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard'); await pg.goto(P17); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard'); await MARK17(pg);
    if (desk) await CLK15(pg, '#side [data-go="past"]'); else { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="past"]'); }
    await WAITF(pg, () => !!document.querySelector('#plist [data-past="pi1"]'), null, 5000); await CLK15(pg, '#plist [data-past="pi1"]');
    await WAITF(pg, () => document.querySelectorAll('#pjstrip img').length === 3, null, 5000);
    o.tiles = await EV15(pg, () => [...document.querySelectorAll('#pjstrip .pimg')].map(b => b.tagName).join());
    await CLK15(pg, '#pjstrip [data-pjph="0"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150); o.c = [await EV15(pg, CNT17)];
    if (desk) { await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); await CLK15(pg, '#vNext'); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
    else { const b = await EV15(pg, PICBOX17); if (b && !b.evalError) { for (let i = 0; i < 2; i++) { await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y); o.c.push(await EV15(pg, CNT17)); } } }
    await BACK17(pg); o.back = await EVA17(pg);
  }, o2);
  const o = LD['p17 past set ' + k] || {}, c = o.c || [], bk = o.back || {};
  ok(o.tiles === 'BUTTON,BUTTON,BUTTON' && c.map(x => x.count).join('|') === '1 of 3 · After|2 of 3 · Before|3 of 3 · During' && bk.doc === 1 && !bk.viewer && bk.view === 'pastjob',
    'perch 17 (2): ' + k + ': a past job\'s photos open in the viewer from its strip and move in the strip\'s order (the finished roof first: "1 of 3 · After", then Before, During) ' + (desk ? 'with the arrow keys and the next button' : 'by swiping') + '; Back closes it and stays on the job', o);
}

/* 4. on a phone and an iPad nothing of the viewer covers the photo's top or bottom tenth, tall or wide; the counter and
   the close button are 44px and readable on any photo */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 layout ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17);
    await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.tall = await EV15(pg, LAY17);
    await pg.keyboard.press('ArrowRight'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.wide = await EV15(pg, LAY17);
  }, o2);
  const o = LD['p17 layout ' + k] || {}, good = (x) => !!x && !x.evalError && Array.isArray(x.hit) && x.hit.length === 0 && !!x.count && x.count.w >= 44 && x.count.h >= 44 && x.count.ratio >= 4.5 && !!x.close && x.close.w >= 44 && x.close.h >= 44 && x.close.ratio >= 3;
  ok(good(o.tall) && good(o.wide) && o.tall.photo[1] > o.tall.photo[0] && o.wide.photo[0] > o.wide.photo[1],
    'perch 17 (4): ' + k + ': zoomed out, nothing of the viewer (stamp, counter, buttons) lies over the top or bottom tenth of a tall or a wide photo; the counter and the close button are 44px with a dark backing that keeps them readable even over a white photo', o);
}

/* ---- perch 17, after the review (5 Dec) ---- */
/* a. Sign out ends the person's history: two Backs and then Forward keep to the sign-in, with no client card or client
   name anywhere and nothing of the person left in memory; after the next sign-in Back steps through Perch again */
const SEE17 = () => { const a = document.getElementById('app'), t = a ? a.innerText : ''; let st = null; try { st = history.state; } catch (e) {}
  return { doc: window.__doc17 || 0, si: !!document.getElementById('si'), cards: document.querySelectorAll('.pcard, .ctable .tname, #side .mrow, #gal .ph').length, name: /Test [A-Z][a-z]+/.test(t), viewer: !!document.getElementById('viewer'), drawer: !!document.getElementById('drawer'),
    clients: window.Perch ? window.Perch.state.clients.length : -1, photos: window.Perch ? window.Perch.state.photos.length : -1, st: st == null ? 'null' : st.perch ? 'perch' : 'other' }; };
const SEEN17 = (pg) => pg.evaluate(SEE17).catch(e => ({ gone: String(e).slice(0, 80) }));
const OUTOK17 = (x) => !!x && !x.gone && x.si && x.cards === 0 && !x.name && !x.viewer && !x.drawer && x.clients <= 0 && x.photos <= 0;
const SIGNIN17 = async (pg, email) => { await WAITF(pg, () => !!document.getElementById('si'), null, 5000); await pg.fill('#siEmail', email).catch(() => {}); await pg.fill('#siPass', 'x').catch(() => {}); await CLK15(pg, '#si .primary'); return WAITF(pg, () => !!document.querySelector('#home .pcard, #side .mrow'), null, 6000); };
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 sign out ' + k, { __auth: 1 }, [], async (pg, o) => {
    for (const q of ['?a', '?b']) { await pg.goto(P17 + q); await WAITF(pg, () => !!document.getElementById('si'), null, 5000); }
    await pg.goto(P17); await MARK17(pg); o.inA = await SIGNIN17(pg, 'rep@cardinal.test');
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000);
    if (!desk) { await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery' && document.querySelectorAll('#gal .ph').length > 3, null, 4000); }
    await CLK15(pg, '#gal .ph >> nth=1'); await WAITF(pg, () => !!document.getElementById('viewer')); await BACK17(pg);
    o.deep = await EVA17(pg);
    if (desk) await CLK15(pg, '#side [data-go="signout"]'); else { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="signout"]'); }
    o.out = await WAITF(pg, () => !!document.getElementById('si'), null, 6000); await pg.waitForTimeout(800);
    o.s0 = await SEEN17(pg); o.back = []; o.fwd = [];
    for (let i = 0; i < 2; i++) { await BACK17(pg, 800); o.back.push(await SEEN17(pg)); }
    for (let i = 0; i < 4; i++) { await pg.evaluate(() => history.forward()).catch(() => {}); await pg.waitForTimeout(800); o.fwd.push(await SEEN17(pg)); }
    await MARK17(pg); o.inB = await SIGNIN17(pg, 'rep@cardinal.test');
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(200);
    await BACK17(pg, 700); o.again = await EVA17(pg);
  }, o2);
  const o = LD['p17 sign out ' + k] || {}, s0 = o.s0 || {}, bk = o.back || [], fw = o.fwd || [], dp = o.deep || {}, ag = o.again || {};
  ok(o.inA && o.out && dp.doc === 1 && (desk ? dp.view === 'profile' : dp.view === 'gallery') && OUTOK17(s0) && s0.doc === 1 && s0.st === 'null' && bk.length === 2 && bk.every(OUTOK17) && fw.length === 4 && fw.every(OUTOK17),
    'perch 17, after the review: ' + k + ': after Sign out, Back twice and then Forward four times keep to the sign-in: no client card, no client name, no photo and nothing of the person left in memory (Back had drawn the signed-in Home again)', o);
  ok(o.inB && ag.doc === 1 && ag.view === (desk ? 'list' : 'home') && !ag.viewer,
    'perch 17, after the review: ' + k + ': signed in again, Back from a client steps back inside Perch as before', { inB: o.inB, again: ag });
}

/* b. a phone held sideways (844x390, and a small one at 568x320): the stamp, the caption and the buttons stand beside the
   photo, so a tall or a wide photo keeps more than half the screen's height; nothing lies over it; the buttons are 44px
   and all can be reached */
const SIDE17 = () => { const v = document.getElementById('viewer'); if (!v) return null; const p = v.querySelector('.pic').getBoundingClientRect(), f = v.querySelector('.vfoot');
  const bx = [...v.querySelectorAll('.stamp, .vact')].map(e => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), vact: e.classList.contains('vact') }; });
  return { picR: Math.round(p.right), beside: bx.every(b => b.l >= p.right - 1), taps: bx.filter(b => b.vact).every(b => b.w >= 44 && b.h >= 44), n: bx.filter(b => b.vact).length, scroll: !f ? null : (f.scrollHeight <= f.clientHeight + 1 || getComputedStyle(f).overflowY === 'auto'), vh: innerHeight }; };
for (const [k, vp] of [['844x390', { width: 844, height: 390 }], ['568x320', { width: 568, height: 320 }]]) {
  await RUN15('p17 sideways ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17);
    await pg.goto(P17 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.pv, null, 4000);   /* perch 19: Theo, who sees all five actions */
    await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.tall = await EV15(pg, LAY17); o.side = await EV15(pg, SIDE17);
    await pg.keyboard.press('ArrowRight'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.wide = await EV15(pg, LAY17);
  }, { vp, touch: true });
  const o = LD['p17 sideways ' + k] || {}, sd = o.side || {}, vh = vp.height, tall = o.tall || {}, wide = o.wide || {};
  const good = (x) => !!x && !x.evalError && Array.isArray(x.hit) && x.hit.length === 0 && Array.isArray(x.photo) && x.photo[1] >= 0.55 * vh && !!x.count && x.count.h >= 44 && x.count.ratio >= 4.5 && !!x.close && x.close.w >= 44 && x.close.h >= 44;
  ok(good(tall) && good(wide) && tall.photo[1] > tall.photo[0] && wide.photo[0] > wide.photo[1] && sd.beside === true && sd.taps === true && sd.n === 5 && sd.scroll === true,
    'perch 17, after the review: a phone held sideways (' + k + '): a tall and a wide photo each keep at least 55% of the screen\'s height; the stamp and the buttons stand beside the photo (44px, all reachable) and nothing lies over it', o);
}

/* c. at a computer the arrows over the photo have a dark plate that shows on a white photo, and step aside while the
   photo is zoomed in (the arrow keys still move) */
const WHITE17 = (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#ffffff"/></svg>' });
const NAV17 = () => { const b = document.getElementById('vNext'); if (!b) return null; const cs = getComputedStyle(b), rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (x, y) => { const l1 = lum(x), l2 = lum(y); return +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2); };
  const bg = rgb(cs.backgroundColor), a = bg.length > 3 ? bg[3] : (bg.length ? 1 : 0), plate = [0, 1, 2].map(j => (bg[j] || 0) * a + 255 * (1 - a));
  return { plate: ratio(plate, [255, 255, 255]), chev: ratio(rgb(cs.color), plate), op: cs.opacity, pe: cs.pointerEvents, dis: b.disabled }; };
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 arrows ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', WHITE17);
    await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=1'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.n0 = await EV15(pg, NAV17);
    const m = await EV15(pg, MID17); await pg.mouse.click(m.x, m.y); await pg.waitForTimeout(400); o.n1 = await EV15(pg, NAV17); o.z = await EV15(pg, SCALE17);
    await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(250); o.c = await EV15(pg, CNT17); o.n2 = await EV15(pg, NAV17);
  }, { vp });
  const o = LD['p17 arrows ' + k] || {}, n0 = o.n0 || {}, n1 = o.n1 || {}, n2 = o.n2 || {};
  ok(!n0.dis && n0.op === '1' && n0.plate >= 3 && n0.chev >= 3 && o.z > 1 && n1.op === '0' && n1.pe === 'none' && !!o.c && o.c.ph === 'p2' && n2.op === '1' && n2.plate >= 3,
    'perch 17, after the review: at a computer (' + k + ') the arrows over the photo keep a dark plate (3:1 or more against a white photo, the chevron 3:1 on it); zoomed in they step aside, and the arrow keys still move on', o);
}

/* d. a waiting photo that reaches Cardinal while it is open keeps its place: a swipe and the arrow keys go on from it */
await RUN15('p17 waiting photo lands', {}, [], async (pg, o, c) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard');
  o.open = await OPEN15(pg, 'a1', false);
  await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(4)).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 4000);
  await CLK15(pg, '#gal .ph[data-ph^="q:"]'); await WAITF(pg, () => !!document.getElementById('viewer')); o.v0 = await EV15(pg, CNT17);
  await c.setOffline(false);
  o.landed = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.querySelector('#gal .ph[data-ph^="q:"]') && !!document.querySelector('#gal .ph'), null, 10000); await pg.waitForTimeout(500);
  o.v1 = await EV15(pg, CNT17); o.row = await EV15(pg, () => (document.querySelector('#gal .ph') || {}).getAttribute ? document.querySelector('#gal .ph').getAttribute('data-ph') : '');
  const b = await EV15(pg, PICBOX17); if (b && !b.evalError) await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y);
  o.s1 = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(200); o.k1 = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); o.k2 = await EV15(pg, CNT17);
}, { touch: true });
{ const o = LD['p17 waiting photo lands'] || {}, v1 = o.v1 || {}, s1 = o.s1 || {}, k1 = o.k1 || {}, k2 = o.k2 || {};
  ok(o.open && /^q:/.test((o.v0 || {}).ph || '') && o.landed && /^q:/.test(v1.ph || '') && s1.ph === 'p0' && s1.count === '2 of 131' && k1.ph === 'p1' && k1.count === '3 of 131' && !!o.row && k2.ph === o.row && k2.count === '1 of 131',
    'perch 17, after the review: a waiting photo that reaches Cardinal while it is open keeps its place in the set: a swipe goes on to the next photo ("2 of 131"), the arrow keys go on and come back to it as the saved photo ("1 of 131")', o); }

/* d. at a computer a waiting photo opens in the computer's viewer: the arrows, the side panel with its status, Retry and
   Download, and words for a computer */
await RUN15('p17 waiting photo computer', {}, [], async (pg, o, c) => {
  await pg.goto(P17); await pg.waitForSelector('#side .mrow');
  o.open = await OPEN15(pg, 'a1', true);
  await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(4)).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 4000);
  await CLK15(pg, '#gal .ph[data-ph^="q:"]'); await WAITF(pg, () => !!document.getElementById('viewer'));
  o.v = await EV15(pg, () => { const v = document.getElementById('viewer'); if (!v) return null; const nx = document.getElementById('vNext'), pv = document.getElementById('vPrev');
    return { dview: v.classList.contains('dview'), side: !!v.querySelector('.vside'), small: ((v.querySelector('#vCount small') || {}).textContent || ''), btns: [...v.querySelectorAll('.vside button')].map(b => b.textContent.trim()).join('|'),
      taps: [...v.querySelectorAll('.vside button, #vClose, #vNext')].every(b => b.getBoundingClientRect().height >= 44), next: !!nx && !nx.disabled, prev: !!pv && pv.disabled, phone: /phone/i.test(v.innerText), cap: ((v.querySelector('.vside .cap') || {}).textContent || '') }; });
  await CLK15(pg, '#vNext'); await pg.waitForTimeout(200); o.next = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); o.prev = await EV15(pg, CNT17);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(400); o.esc = await EVA17(pg);
  await c.setOffline(false);
}, { vp: DESK });
{ const o = LD['p17 waiting photo computer'] || {}, v = o.v || {}, nx = o.next || {}, pv = o.prev || {}, es = o.esc || {};
  ok(o.open && v.dview && v.side && v.small === '1 of 131' && v.btns === 'Retry|Download' && v.taps && v.next && v.prev && !v.phone && /computer/.test(v.cap) && nx.ph === 'p0' && /^2 of 131/.test(nx.count || '') && /^q:/.test(pv.ph || '') && !es.viewer && es.view === 'profile',
    'perch 17, after the review: at a computer a photo waiting to send opens in the computer\'s viewer (the arrows, a side panel with its status, Retry and Download, no phone words), the next button and the arrow keys move on and back, Esc closes', o); }

/* d. at the last photo loaded the viewer reads the next page itself (what Earlier does) and moves on to it: the job's
   photos on a phone, the Before photos at a computer, to the very last one */
await RUN15('p17 next page phone', {}, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
  await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery' && document.querySelectorAll('#gal .ph').length === 50, null, 4000);
  await CLK15(pg, '#gal .ph[data-ph="p48"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150); o.c = [await EV15(pg, CNT17)];
  const b = await EV15(pg, PICBOX17), SW = async () => { if (b && !b.evalError) await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y); };
  const AT = (n) => WAITF(pg, (x) => { const v = document.getElementById('viewer'); return !!v && v.dataset.ph === x; }, n, 3000);
  await SW(); await AT('p49'); o.c.push(await EV15(pg, CNT17));
  /* the next page's read fails once: the viewer says so and stays (no read again by itself); the next swipe reads it */
  await pg.evaluate(() => { window.__fail = { photos: 1 }; }).catch(() => {}); await SW(); await WAITF(pg, () => /Could not load earlier photos/.test(((document.querySelector('.toast') || {}).textContent || '')), null, 3000);
  o.toast = await EV15(pg, () => ((document.querySelector('.toast') || {}).textContent || '')); await pg.waitForTimeout(1200); o.c.push(await EV15(pg, CNT17));
  await SW(); await AT('p50'); o.c.push(await EV15(pg, CNT17));
  await SW(); await AT('p51'); o.c.push(await EV15(pg, CNT17));
  o.gal = await EV15(pg, () => document.querySelectorAll('#gal .ph').length);
}, { touch: true });
{ const o = LD['p17 next page phone'] || {}, c = o.c || [];
  ok(c.map(x => x.ph).join() === 'p48,p49,p49,p50,p51' && c.map(x => x.count).join('|') === '49 of 130|50 of 130|50 of 130|51 of 130|52 of 130' && o.gal === 100 && /Could not load earlier photos/.test(o.toast || ''),
    'perch 17, after the review: on a phone, swiping on from the 50th photo loaded reads the next 50 (as Earlier does) and goes on to the 51st ("51 of 130"), the gallery under it showing them too; a read that fails says so and waits for the next swipe', o); }
await RUN15('p17 next page computer', { __marks: true }, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
  await CLK15(pg, '[data-filt="before"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50, null, 4000);
  await CLK15(pg, '#gal .ph[data-ph="p88"]'); await WAITF(pg, () => !!document.querySelector('#viewer .vside')); o.c = [await EV15(pg, CNT17)];
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(200); o.c.push(await EV15(pg, CNT17)); o.nx = await EV15(pg, () => !!document.getElementById('vNext') && !document.getElementById('vNext').disabled);
  await CLK15(pg, '#vNext'); await WAITF(pg, () => { const v = document.getElementById('viewer'); return !!v && v.dataset.ph === 'p90'; }, null, 3000); o.c.push(await EV15(pg, CNT17));
  for (let i = 0; i < 10; i++) { await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(120); }
  o.end = await EV15(pg, CNT17); o.last = await EV15(pg, () => !!document.getElementById('vNext') && document.getElementById('vNext').disabled);
}, { vp: DESK });
{ const o = LD['p17 next page computer'] || {}, c = o.c || [], e = o.end || {};
  ok(c.map(x => x.ph).join() === 'p88,p89,p90' && c.map(x => x.count).join('|') === '49 of 60 · Before|50 of 60 · Before|51 of 60 · Before' && o.nx === true && e.ph === 'p99' && e.count === '60 of 60 · Before' && o.last === true,
    'perch 17, after the review: at a computer, in the Before filter, the next button stays on at the 50th photo loaded and goes on to the 51st ("51 of 60 · Before"), and the arrow keys go to the 60th, where it stops', o); }

/* d. By shot: the viewer steps through the photos in the shot list's order (a shot's photos together), with the shot */
await RUN15('p17 by shot', { __shots17: true, __a1s19: true }, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
  await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery', null, 4000);
  await CLK15(pg, '[data-gmode="shot"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p6"]'), null, 4000);
  o.tiles = await EV15(pg, () => [...document.querySelectorAll('#gal .ph')].map(b => b.getAttribute('data-ph')).join());
  await CLK15(pg, '#gal .ph[data-ph="p2"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150); o.c = [await EV15(pg, CNT17)];
  const b = await EV15(pg, PICBOX17); if (b && !b.evalError) await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y); o.c.push(await EV15(pg, CNT17));
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) { await pg.keyboard.press(key); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
}, { touch: true });
{ const o = LD['p17 by shot'] || {}, c = o.c || [];
  ok(o.tiles === 'p2,p4,p3,p6' && c.map(x => x.ph).join() === 'p2,p4,p3,p6,p6,p3' && /^1 of 4 · Underlayment$/.test(c[0] && c[0].count) && /^2 of 4 · Underlayment$/.test(c[1] && c[1].count) && /^3 of 4 · Ridge$/.test(c[2] && c[2].count) && /^4 of 4 · Hangers/.test(c[3] && c[3].count),
    'perch 17, after the review: By shot, the viewer moves through the shots\' photos in the shot list\'s order (both Underlayment photos, then Ridge, then the gutters\' Hangers), swiping and with the arrow keys, the counter naming the shot ("2 of 4 · Underlayment")', o); }

/* the search box and the client's address link at a computer are 44px tall, like every other tap */
await RUN15('p17 computer taps', {}, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('.dname .addr'), null, 6000);
  o.t = await EV15(pg, () => { const h = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : -1; }; return { dq: h('#dq'), addr: h('.dname .addr'), tag: (document.querySelector('.dname .addr') || {}).tagName || '' }; });
}, { vp: DESK });
{ const t = (LD['p17 computer taps'] || {}).t || {};
  ok(t.dq >= 44 && t.addr >= 44 && t.tag === 'A', 'perch 17, after the review: at a computer the search box and the client\'s address link (it opens Maps) are 44px tall', t); }


/* ================================ perch 18 (5 Dec 2026): the desk and look pass ================================
   Theo's direction (5 Dec): a menu on the left with no list of clients or addresses, the middle laid out like
   CompanyCam's (the layout only), room on the right of a wide monitor for the AI box; Home at a computer; the middle
   column at most 1400px and centred; the side panel's rows; the client page's slim bar; six text sizes and five corner
   shapes; By shot as rows; people by name. Only the gate's own made-up data. Interactions here never throw, so a build
   without perch 18 FAILS each check with what it found instead of stopping */
const P18 = pathToFileURL(file).href;
const SEED18 = () => { try { const t = Date.now(); localStorage.setItem('perch.opened.rep@cardinal.test', JSON.stringify([{ id: 'c3', at: new Date(t - 5 * 60e3).toISOString() }, { id: 'a1', at: new Date(t - 3 * 3600e3).toISOString() }])); } catch (e) {} };
const SEEN18 = () => { try { localStorage.setItem('perch.seen.rep@cardinal.test', '2000-01-01T00:00:00.000Z'); } catch (e) {} };
const ROWS18 = 'Home|Clients|Messages|Recents|Map|Checklists|To OK|Past jobs|CompanyCam jobs|Back to the Cardinal app|Sign out';   /* perch 19: Messages; Photos is Recents; Checklists and Showcase only for Theo and Joan */
const MROWS18 = (sel) => { const d = document.querySelector(sel); return d ? [...d.querySelectorAll('.mrow')].map(b => b.textContent.replace(/Soon|\d+/g, '').trim()).join('|') : ''; };
const HOME18 = (pg) => WAITF(pg, () => !!document.querySelector('#home .pcard') || !!document.querySelector('#home .crow'), null, 6000);
const MID18 = () => { const m = document.querySelector('main.wrap'); if (!m) return null; const r = m.getBoundingClientRect(), cs = getComputedStyle(m), right = innerWidth - (parseFloat(getComputedStyle(document.body).paddingRight) || 0);
  return { cw: Math.round(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), off: Math.round((r.left + r.right) / 2 - (340 + right) / 2), area: Math.round(right - 340) }; };
const BAR18 = () => { const b = document.getElementById('cbar'), f = document.getElementById('filts'); if (!b) return { bar: false, y: Math.round(scrollY) }; const r = b.getBoundingClientRect(), q = f ? f.getBoundingClientRect() : null;
  return { bar: true, y: Math.round(scrollY), top: Math.round(r.top), h: Math.round(r.height), back: !!b.querySelector('[data-back]'), name: (b.querySelector('h1') || {}).textContent || '', call: !!b.querySelector('#callBar,#call'), chat: !!b.querySelector('[data-go="chat"]'), ftop: q ? Math.round(q.top) : null, fgap: q ? Math.round(q.top - r.bottom) : null }; };
/* every text size on the screen (own text, input text and pseudo-element text) and every corner shape (each corner) */
const LOOK18 = () => { const sizes = {}, rad = {}, add = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const els = [...document.querySelectorAll('body *')].filter(e => !e.closest('.leaflet-container, .gm-style') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !/^(SCRIPT|STYLE|svg|path|circle|rect|line|polyline|polygon)$/i.test(e.tagName));
  els.forEach(e => { const cs = getComputedStyle(e), own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || (/^(INPUT|TEXTAREA)$/.test(e.tagName) && (e.value || e.placeholder));
    if (own) add(sizes, cs.fontSize);
    [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].forEach(v => { if (v && v !== '0px') add(rad, v); });
    ['::before', '::after'].forEach(ps => { const p = getComputedStyle(e, ps); if (!p.content || p.content === 'none' || p.content === 'normal') return; if (/[A-Za-z0-9]/.test(p.content.replace(/^["']|["']$/g, ''))) add(sizes, p.fontSize);
      if (p.display !== 'none') [p.borderTopLeftRadius, p.borderTopRightRadius, p.borderBottomRightRadius, p.borderBottomLeftRadius].forEach(v => { if (v && v !== '0px') add(rad, v); }); }); });
  return { sizes, rad }; };
const FAM18 = (sels) => sels.map(s => { const e = document.querySelector(s); return s + '=' + (e ? getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim() : 'none'); });
const ROWSIG18 = (sel) => { const e = document.querySelector(sel); if (!e) return sel + ':none'; const cs = getComputedStyle(e); return [cs.display, cs.alignItems, cs.borderTopLeftRadius, cs.minHeight, cs.paddingLeft, cs.borderTopWidth, cs.borderTopStyle, cs.backgroundColor, cs.fontSize].join(' '); };
const DOT18 = (sel) => { const e = document.querySelector(sel); if (!e) return null; const cs = getComputedStyle(e); return { bg: cs.backgroundColor, sh: cs.boxShadow }; };

/* 1. Theo's direction: the left panel is the menu only (navy, no client list, no addresses), no CompanyCam name
   anywhere, and a right-hand column kept ready for the AI box on a wide screen with a mouse (body.has-ai, about 380px) */
await RUN15('p18 direction', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 4000);
  o.a = await EV15(pg, () => { const d = document.getElementById('side'), bg = d ? getComputedStyle(d).backgroundColor : '', m = (bg.match(/[\d.]+/g) || []).map(Number);
    return { side: !!d, navy: m.length >= 3 && m[2] > m[0] && m[0] < 60 && m[1] < 70 && m[2] < 90, bg, list: d ? d.querySelectorAll('[data-pid],[data-dpid],.addr,.drow').length : -1, cc: /CompanyCam/i.test(document.body.innerText), title: document.title }; });
  o.ai = await EV15(pg, () => { document.body.classList.add('has-ai'); const r = parseFloat(getComputedStyle(document.body).paddingRight); document.body.classList.remove('has-ai'); return r; });
  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(250);
  o.ai1440 = await EV15(pg, () => { document.body.classList.add('has-ai'); const r = parseFloat(getComputedStyle(document.body).paddingRight); document.body.classList.remove('has-ai'); return r; });
}, { vp: DESK });
{ const o = LD['p18 direction'] || {}, a = o.a || {};
  ok(a.side && a.navy && a.list === 0 && !a.cc && !/CompanyCam/i.test(a.title || ''), 'perch 18 (1): Theo\'s direction: the left panel is a navy menu with no client list and no addresses, and the name CompanyCam appears nowhere (the layout only)', a);
  ok(o.ai === 380 && o.ai1440 === 0, 'perch 18 (1): a right-hand column is kept ready for the AI box (perch 21): body.has-ai keeps 380px on the right from 1600px wide with a mouse, and nothing below that; it is not set yet', { at1720: o.ai, at1440: o.ai1440 }); }

/* 2. Home at a computer: the greeting by first name, Jump back in (the clients opened last, with arrows), Newest photos
   (initials and how long ago; a tap opens the viewer, View all opens Recents), then Clients beside To do (only real
   rows: the made-up task, the reminder that is due and the open punch item; not the task done, the reminder not due,
   another person's task or the punch item done) */
await RUN15('p18 desk home', { __staff: true, __todo: true, __img17: true }, [SEED18], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); await HOME18(pg);
  await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length >= 8 && /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 6000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => { const q = s => document.querySelector(s), t = s => ((q(s) || {}).innerText || '').trim();
    const cards = [...document.querySelectorAll('#jumpbox .pcard')].map(b => ({ id: b.dataset.pid, small: ((b.querySelector('.pcap small') || {}).textContent || '').trim() }));
    const nb = [...document.querySelectorAll('#newbox .ph')], rows = [...document.querySelectorAll('#hclients .crow')], cl = q('#hclients'), td = q('#htodo');
    const sec = q('#newbox') && q('#newbox').closest('section');
    return { h1: t('#home h1'), heads: [...document.querySelectorAll('#home .hsec h2')].map(e => e.textContent).join('|'), cards: cards.slice(0, 3), ncards: cards.length, arrows: document.querySelectorAll('#home [data-jb]').length,
      nb: nb.length, nok: nb.filter(b => /^[A-Z]{2}$/.test(((b.querySelector('.nini') || {}).textContent || '').trim()) && !!b.querySelector('.nago')).length, ini: nb.slice(0, 3).map(b => (b.querySelector('.nini') || {}).textContent),
      viewAll: !!sec && !!sec.querySelector('[data-go="recents"]'), rows: rows.length,
      rowOk: rows.filter(r => r.querySelector('.cth') && ((r.querySelector('b') || {}).textContent || '').trim() && ((r.querySelector('small') || {}).textContent || '').trim() && ((r.querySelector('time') || {}).textContent || '').trim()).length,
      seeAll: t('#seeAll'), side: !!cl && !!td && td.getBoundingClientRect().left >= cl.getBoundingClientRect().right, todo: t('#htodo'), trows: document.querySelectorAll('#htodo .trow').length }; });
  o.s0 = await EV15(pg, () => { const j = document.getElementById('jump'); return j ? { left: j.scrollLeft, max: j.scrollWidth - j.clientWidth } : null; });
  await CLK15(pg, '#home [data-jb="1"]'); await pg.waitForTimeout(800);
  o.s1 = await EV15(pg, () => { const j = document.getElementById('jump'); return j ? j.scrollLeft : null; });
  await CLK15(pg, '#home [data-jb="-1"]'); await pg.waitForTimeout(800);
  o.s2 = await EV15(pg, () => { const j = document.getElementById('jump'); return j ? j.scrollLeft : null; });
  o.viewer = (await CLK15(pg, '#newbox .ph >> nth=0')) && await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(350);
  o.recents = (await CLK15(pg, 'section[aria-label="Newest photos"] [data-go="recents"]')) && await WAITF(pg, () => window.Perch.state.view === 'recents', null, 3000);
}, { vp: DESK });
{ const o = LD['p18 desk home'] || {}, a = o.a || {}, s0 = o.s0 || {};
  ok(/^Good (morning|afternoon|evening), Robin$/.test(a.h1 || '') && a.heads === 'Jump back in|Newest photos|Clients|To do', 'perch 18 (2a): Home at a computer greets the person by first name (from the team list) over Jump back in, Newest photos, Clients and To do', { h1: a.h1, heads: a.heads });
  ok(!!a.cards && a.cards.length >= 2 && a.cards[0].id === 'c3' && /^Opened /.test(a.cards[0].small) && a.cards[1].id === 'a1' && /^Opened /.test(a.cards[1].small) && a.ncards >= 5 && a.arrows === 2 && s0.max > 0 && o.s1 > s0.left && o.s2 < o.s1,
    'perch 18 (2b): Jump back in shows the clients this person opened last first (cover or initials, the name, "Opened 5 min ago"), and its arrows scroll the row on and back', { cards: a.cards, n: a.ncards, arrows: a.arrows, s0, s1: o.s1, s2: o.s2 });
  ok(a.nb >= 8 && a.nok === a.nb && a.viewAll && o.viewer === true && o.recents === true, 'perch 18 (2c): Newest photos is a strip with the uploader\'s initials and how long ago on each; a tap opens the viewer and View all opens Recents', { nb: a.nb, nok: a.nok, ini: a.ini, viewAll: a.viewAll, viewer: o.viewer, recents: o.recents });
  ok(a.rows >= 1 && a.rows <= 6 && a.rowOk === a.rows && /^View all 7/.test(a.seeAll || '') && a.side, 'perch 18 (2d): Clients (thumbnail, name, address, its last change; View all) sits beside To do', { rows: a.rows, rowOk: a.rowOk, seeAll: a.seeAll, side: a.side });
  const td = a.todo || '';
  ok(/Order the sample boards/.test(td) && /Call the supplier back/.test(td) && /Touch up the drip edge/.test(td) && /Test Cedar/.test(td) && !/A task already done|A reminder not due yet|Someone else task|A punch item done/.test(td) && a.trows === 4,
    'perch 18 (2d): To do holds only real rows: missing shots on a job in progress, and this person\'s own open task, due reminder and open punch item from the CRM; nothing done, not due or someone else\'s', { todo: td, rows: a.trows }); }
/* without the CRM's rows, To do has only what the photos say, and the greeting falls back to the email's first part */
await RUN15('p18 desk home plain', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => /Test Cedar/.test((document.getElementById('htodo') || {}).innerText || ''), null, 5000); await pg.waitForTimeout(400);
  o.a = await EV15(pg, () => ({ h1: ((document.querySelector('#home h1') || {}).textContent || '').trim(), trows: document.querySelectorAll('#htodo .trow').length, todo: ((document.getElementById('htodo') || {}).innerText || '').trim() }));
}, { vp: DESK });
{ const a = (LD['p18 desk home plain'] || {}).a || {};
  ok(/^Good (morning|afternoon|evening), Rep$/.test(a.h1 || '') && a.trows === 1 && /Test Cedar/.test(a.todo || '') && !/Order the sample boards/.test(a.todo || ''), 'perch 18 (2d): with nothing from the CRM, To do lists only the missing shots (no task is invented), and with no team name the greeting uses the email\'s first part', a); }
/* the phone's Home is unchanged */
await RUN15('p18 phone home', { __staff: true, __todo: true }, [SEED18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(400);
  o.a = await EV15(pg, () => ({ reel: !!document.getElementById('reel'), upd: !!document.getElementById('hupd'), bar: document.querySelectorAll('.tabbar').length, side: !!document.getElementById('side'), desk: document.querySelectorAll('#jumpbox,#newbox,#htodo,#hclients').length }));
}, { touch: true });
{ const a = (LD['p18 phone home'] || {}).a || {};
  ok(a.reel && a.upd && a.bar === 1 && !a.side && a.desk === 0, 'perch 18 (2): the phone\'s Home is as it was (the client cards, Updates, the bottom bar), with none of the computer\'s Home', a); }

/* 3. the middle column is at most about 1400px and centred at 1440, 1720, 2560 and 3440 (Home and a client), photo
   tiles at 3440 at least as big as at 1440, sheets centred, the chat docked only from 1600px with a mouse, an iPad the
   phone's layout */
for (const w of [1440, 1720, 2560, 3440]) {
  await RUN15('p18 middle ' + w, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17);
    await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length > 3, null, 4000); await pg.waitForTimeout(300);
    o.home = await EV15(pg, MID18);
    o.nthumb = await EV15(pg, () => { const t = document.querySelector('#newbox .ph'); return t ? Math.round(t.getBoundingClientRect().width) : 0; });
    await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(400);
    o.client = await EV15(pg, MID18);
    o.thumb = await EV15(pg, () => { const t = document.querySelector('#gal .ph'); return t ? Math.round(t.getBoundingClientRect().width) : 0; });
    o.chat = await EV15(pg, () => ({ dock: document.body.classList.contains('has-chat') && !!document.querySelector('#chat .chatlist'), info: !!document.querySelector('#dinfo2 .ddet') }));
  }, { vp: { width: w, height: 1000 } });
}
{ const M = {}; [1440, 1720, 2560, 3440].forEach(w => { M[w] = LD['p18 middle ' + w] || {}; });
  const bad = Object.keys(M).filter(w => { const x = M[w]; return !x.home || !x.client || x.home.cw > 1410 || Math.abs(x.home.off) > 2 || x.client.cw > 1410 || Math.abs(x.client.off) > 2; });
  ok(bad.length === 0, 'perch 18 (3): at 1440, 1720, 2560 and 3440 the middle column (Home and a client) is at most about 1400px wide and centred in the space beside the menu', Object.fromEntries(Object.keys(M).map(w => [w, { home: M[w].home, client: M[w].client }])));
  ok(M[3440].thumb > 0 && M[3440].thumb >= M[1440].thumb && M[3440].nthumb > 0 && M[3440].nthumb >= M[1440].nthumb, 'perch 18 (3): photo tiles at 3440 are never smaller than at 1440 (a client\'s photos and Newest photos)', { gal: [M[1440].thumb, M[3440].thumb], newest: [M[1440].nthumb, M[3440].nthumb] });
  const ch = [1440, 1720, 2560, 3440].map(w => (M[w].chat || {}));
  ok(ch.every(x => !x.dock && x.info), 'perch 18 (3) / perch 26b: at 1440, 1720, 2560 and 3440 the Team chat never docks on the right; the status and the job details sit above the photos', ch); }
await RUN15('p18 chat page 1440', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000);
  o.go = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chat'), null, 3000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ view: window.Perch.state.view, foot: !!document.querySelector('#chat .chatfoot #chatmsg'), dock: document.body.classList.contains('has-chat'), side: !!document.getElementById('side') }));
}, { vp: { width: 1440, height: 900 } });
{ const o = LD['p18 chat page 1440'] || {}, a = o.a || {};
  ok(o.go && a.view === 'profile' && a.foot && !a.dock && a.side, 'perch 18 (3) / perch 26b: at 1440 Team chat opens the chat as a pop-up over the client page (a page of its own before), with its message box', o); }
await RUN15('p18 sheet centred', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#showBtn'), null, 6000);
  await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(400);
  o.a = await EV15(pg, () => { const p = document.getElementById('pick'); if (!p) return null; const r = p.getBoundingClientRect(); return { off: Math.round((r.left + r.right) / 2 - innerWidth / 2), w: Math.round(r.width), gapBottom: Math.round(innerHeight - r.bottom), top: Math.round(r.top) }; });
}, { vp: DESK });
{ const a = (LD['p18 sheet centred'] || {}).a || {};
  ok(Math.abs(a.off) <= 2 && a.w <= 520 && a.top > 20 && a.gapBottom > 20, 'perch 18 (3): at a computer a sheet (Show a customer) is a centred box, not a strip along the bottom', a); }
await RUN15('p18 ipad', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(300);
  o.home = await EV15(pg, () => ({ side: !!document.getElementById('side'), menu: !!document.getElementById('menuBtn') && getComputedStyle(document.getElementById('menuBtn')).display !== 'none', bar: document.querySelectorAll('.tabbar').length, reel: !!document.getElementById('reel') }));
  await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.client = await EV15(pg, () => ({ dock: document.body.classList.contains('has-chat'), chat: !!document.querySelector('#chat .chatlist'), row: !!document.querySelector('.chatrow'), shoot: !!document.getElementById('shoot') }));
}, IPAD17);
{ const o = LD['p18 ipad'] || {}, h = o.home || {}, cl = o.client || {};
  ok(!h.side && h.menu && h.bar === 1 && h.reel && !cl.dock && !cl.chat && cl.row && cl.shoot, 'perch 18 (3): an iPad (1194x834, touch) keeps the phone\'s layout: no side panel, the bottom bar and camera, the chat a row on the client page', o); }

/* 4. the side panel: the person, the search box, then the rows in order, Back to the Cardinal app and Sign out at the
   bottom in view at 1720x1000; the search filters Clients and keeps the typing; a dot on Photos when something is new;
   the phone's menu has the same rows */
await RUN15('p18 panel', { __staff: true }, [SEEN18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 4000); await pg.waitForTimeout(500);
  o.p = await EV15(pg, () => { const d = document.getElementById('side'); if (!d) return null; const r = s => { const e = d.querySelector(s); return e ? e.getBoundingClientRect() : null; };
    const who = r('.who'), q = r('#dq'), first = r('.mrow'), so = r('[data-go="signout"]'), crm = r('#toCrm');
    return { who: ((d.querySelector('.who b') || {}).textContent || '').trim(), av: ((d.querySelector('.who .av') || {}).textContent || '').trim(), ph: (d.querySelector('#dq') || {}).placeholder || '',
      order: !!who && !!q && !!first && who.bottom <= q.top + 1 && q.bottom <= first.top + 1, sign: so ? [Math.round(so.top), Math.round(so.bottom)] : null, crm: crm ? [Math.round(crm.top), Math.round(crm.bottom)] : null, h: innerHeight, scroll: d.scrollTop,
      list: d.querySelectorAll('[data-pid],[data-dpid],.addr').length, dot: !!d.querySelector('.mrow[data-go="recents"] .ndot') }; });
  o.rows = await EV15(pg, MROWS18, '#side');
  await CLK15(pg, '#side #dq'); await pg.keyboard.type('ced', { delay: 40 }); await pg.waitForTimeout(400);
  o.q1 = await EV15(pg, () => ({ view: window.Perch.state.view, rows: document.querySelectorAll('.ctable tbody tr').length, focus: (document.activeElement || {}).id || '', val: (document.getElementById('dq') || {}).value }));
  await pg.keyboard.type('ar', { delay: 40 }); await pg.waitForTimeout(300);
  o.q2 = await EV15(pg, () => ({ view: window.Perch.state.view, rows: document.querySelectorAll('.ctable tbody tr').length, focus: (document.activeElement || {}).id || '', val: (document.getElementById('dq') || {}).value }));
  await CLK15(pg, '#side [data-go="recents"]'); await WAITF(pg, () => window.Perch.state.view === 'recents', null, 3000); await pg.waitForTimeout(400);
  o.dot2 = await EV15(pg, () => !!document.querySelector('#side .mrow[data-go="recents"] .ndot'));
}, { vp: DESK });
{ const o = LD['p18 panel'] || {}, p = o.p || {};
  ok(p.who === 'Robin Sample' && p.av === 'RS' && p.ph === 'Name, address or phone' && p.order && o.rows === ROWS18 && p.list === 0, 'perch 18 (4): the side panel is the avatar and name, the search box "Name, address or phone", then Home, Clients, Messages, Recents, Map, To OK, Past jobs, Back to the Cardinal app and Sign out (perch 19: Messages; Photos is Recents; Checklists and Showcase only for Theo and Joan); no client list, no addresses', { p, rows: o.rows });
  ok(!!p.sign && p.sign[0] >= 0 && p.sign[1] <= p.h && !!p.crm && p.crm[0] >= 0 && p.crm[1] <= p.h && p.scroll === 0, 'perch 18 (4): at 1720x1000 Back to the Cardinal app and Sign out are pinned at the bottom of the panel and in view without scrolling', { sign: p.sign, crm: p.crm, h: p.h, scroll: p.scroll });
  const q1 = o.q1 || {}, q2 = o.q2 || {};
  ok(q1.view === 'list' && q1.rows === 1 && q1.focus === 'dq' && q1.val === 'ced' && q2.rows === 1 && q2.focus === 'dq' && q2.val === 'cedar', 'perch 18 (4): typing in the panel\'s search opens Clients filtered and the typing carries on in the box', { q1, q2 });
  ok(p.dot === true && o.dot2 === false, 'perch 18 (4): Recents (Photos before perch 19) carries a dot while a photo is newer than the last visit, and opening Recents clears it', { before: p.dot, after: o.dot2 }); }
await RUN15('p18 phone menu', { __staff: true }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(500); await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await pg.waitForTimeout(300);
  o.rows = await EV15(pg, MROWS18, '#drawer');
  o.a = await EV15(pg, () => { const d = document.getElementById('drawer'); return d ? { who: ((d.querySelector('.who b') || {}).textContent || '').trim(), av: ((d.querySelector('.who .av') || {}).textContent || '').trim(), dot: !!d.querySelector('.ndot'), list: d.querySelectorAll('[data-pid],[data-dpid],.addr').length } : null; });
}, { touch: true });
{ const o = LD['p18 phone menu'] || {}, a = o.a || {};
  ok(o.rows === ROWS18 && a.who === 'Robin Sample' && a.av === 'RS' && a.dot === false && a.list === 0, 'perch 18 (4): the phone\'s menu has the same rows in the same order, the person by name, and (on a first visit) no dot on Recents', { rows: o.rows, a }); }

/* 5. the client page: a slim bar (Back, the name, Call, Team chat) that stays at the top, the photo filters pinned
   under it, after scrolling 2000px; Job details is the shot list with ticks */
/* (after the review) which Call and Team chat controls are on the screen, and whether Job details opened at its top */
const VIS18 = () => { const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight; };
  return { call: [...document.querySelectorAll('#callBar,#call')].filter(vis).map(e => e.id), chat: [...document.querySelectorAll('#app [data-go="chat"]')].filter(vis).length,
    badge: [...document.querySelectorAll('#app .chatn,#app #chatcount')].filter(vis).length, barBtns: [...document.querySelectorAll('#cbar .cbtn')].filter(vis).length }; };
const JOBTOP18 = () => { const p = document.getElementById('pick'); if (!p) return null; const pr = p.getBoundingClientRect(), bot = Math.min(pr.bottom, innerHeight);
  const inv = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= pr.top - 1 && r.top >= -1 && r.bottom <= bot + 1; };
  return { st: Math.round(p.scrollTop), h3: inv(p.querySelector('h3')), sdone: inv(p.querySelector('.sdone')), focus: (document.activeElement || {}).id || '' }; };
await RUN15('p18 phone bar', { __a1s19: true }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.top = await EV15(pg, BAR18); o.vis0 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 2000)).catch(() => {}); await pg.waitForTimeout(500);
  o.down = await EV15(pg, BAR18); o.vis1 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 0)).catch(() => {}); await pg.waitForTimeout(300);
  await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(300);
  o.job = await EV15(pg, () => { const p = document.getElementById('pick'); return p ? { rows: p.querySelectorAll('.jrow').length, ticks: p.querySelectorAll('.jrow .tick').length, done: ((p.querySelector('.sdone') || {}).innerText || '').replace(/\s+/g, ' ').trim(), dl: p.querySelectorAll('dl').length, miss: p.querySelectorAll('.jrow .miss').length } : null; });
  o.jtop = await EV15(pg, JOBTOP18);
}, { touch: true });
{ const o = LD['p18 phone bar'] || {}, t = o.top || {}, d = o.down || {}, j = o.job || {}, v0 = o.vis0 || {}, v1 = o.vis1 || {}, jt = o.jtop || {};
  ok(t.bar && t.back && t.name === 'Test Alder' && t.call && t.chat && d.y >= 1500 && Math.abs(d.top) <= 1 && d.ftop != null && Math.abs(d.fgap) <= 2, 'perch 18 (5): on a phone the client page has a slim bar (Back, the name, Call, Team chat) that stays at the top after scrolling 2000px, with the photo filters pinned right under it', { top: t, down: d });
  ok((v0.call || []).join() === 'call' && v0.chat === 1 && v0.badge <= 1 && v0.barBtns === 0 && (v1.call || []).join() === 'callBar' && v1.barBtns === 2 && v1.chat === 1,
    'perch 18 (5, after the review): on a phone one Call and one Team chat are on the screen at a time: at the top the page\'s own Call and Team chat row (the bar\'s are not shown), and once they have gone up under the bar, the bar\'s', { top: v0, scrolled: v1 });
  ok(j.rows === 14 && j.ticks === 14 && j.miss === 14 && j.done === 'Shot list 0 of 14 done' && j.dl === 0, 'perch 18 (5): Job details is the shot list with a tick or an open circle per shot and "0 of 14 done", not the facts again', j);
  ok(jt.st === 0 && jt.h3 && jt.sdone && jt.focus === 'jobClose', 'perch 18 (5, after the review): on a phone Job details opens at its top, its title and "Shot list 0 of 14 done" in view (Close has the focus without scrolling to it)', jt); }
await RUN15('p18 ipad bar', { __a1s19: true }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.vis0 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 2000)).catch(() => {}); await pg.waitForTimeout(500);
  o.vis1 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 0)).catch(() => {}); await pg.waitForTimeout(300);
  await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(300);
  o.jtop = await EV15(pg, JOBTOP18);
}, IPAD17);
{ const o = LD['p18 ipad bar'] || {}, v0 = o.vis0 || {}, v1 = o.vis1 || {}, jt = o.jtop || {};
  ok((v0.call || []).join() === 'call' && v0.chat === 1 && v0.barBtns === 0 && (v1.call || []).join() === 'callBar' && v1.barBtns === 2 && v1.chat === 1 && jt.st === 0 && jt.h3 && jt.sdone,
    'perch 18 (5, after the review): on an iPad too, one Call and one Team chat at a time, and Job details opens at its top', { top: v0, scrolled: v1, job: jt }); }
await RUN15('p18 desk bar', { __a1s19: true }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.top = await EV15(pg, BAR18);
  await pg.evaluate(() => scrollTo(0, 2000)).catch(() => {}); await pg.waitForTimeout(500);
  o.down = await EV15(pg, BAR18);
  o.det = await EV15(pg, () => ({ rows: document.querySelectorAll('#dinfo2 .ddet .jrow').length, done: ((document.querySelector('#dinfo2 .ddet .sdone') || {}).innerText || '').replace(/\s+/g, ' ').trim(), dl: document.querySelectorAll('#dinfo2 .ddet dl').length }));
}, { vp: DESK });
{ const o = LD['p18 desk bar'] || {}, t = o.top || {}, d = o.down || {}, j = o.det || {};
  ok(t.bar && t.back && t.name === 'Test Alder' && t.call && t.chat && d.y >= 1500 && Math.abs(d.top) <= 1 && d.ftop != null && Math.abs(d.fgap) <= 2, 'perch 18 (5): at a computer the client\'s bar (Back, the name, Call, Team chat) stays at the top after scrolling 2000px, with the photo filters pinned right under it', { top: t, down: d });
  ok(j.rows === 14 && j.done === 'Shot list 0 of 14 done' && j.dl === 0, 'perch 18 (5): at a computer the job details beside the photos are the shot list with ticks', j); }

/* 6. type and shape: at most six text sizes, none under 11px; at most five corner shapes; Archivo for headings and card
   titles, Figtree for the rest; one row style for Team chat, the Shot list, Job details and By shot; Lost a hollow ring;
   the stage control and any select in the app's font */
await RUN15('p18 look phone', { __staff: true, __shots17: true, __a1s19: true }, [], async (pg, o) => {
  const S = {}, R = {}, take = async (k) => { const x = await EV15(pg, LOOK18); if (x && x.sizes) { Object.entries(x.sizes).forEach(([a, n]) => { S[a] = (S[a] || 0) + n; }); Object.entries(x.rad).forEach(([a, n]) => { R[a] = (R[a] || 0) + n; }); } else o.err = (o.err || []).concat(k); };
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(400); await take('home');
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await pg.waitForTimeout(300); await take('menu'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('.card.client'), null, 4000); await pg.waitForTimeout(300); await take('list');
  o.fam = await EV15(pg, FAM18, ['#app h1', '.client b', '#stageChip', '.chips .chip']);
  o.lost = await EV15(pg, DOT18, '[data-card="e5"] .stage i'); o.lead = await EV15(pg, DOT18, '[data-card="b2"] .stage i');
  await CLK15(pg, '#stageChip'); await WAITF(pg, () => !!document.querySelector('#pick .opt'), null, 3000); await pg.waitForTimeout(300); await take('stage sheet');
  o.slost = await EV15(pg, DOT18, '#pick .opt[data-stage="Lost"] i'); o.shold = await EV15(pg, DOT18, '#pick .opt[data-stage="On hold"] i');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await CLK15(pg, '.card.client .open[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300); await take('client');
  o.fam2 = await EV15(pg, FAM18, ['#app h1', 'body']);
  o.sig = {}; o.sig.chatrow = await EV15(pg, ROWSIG18, '.chatrow'); o.sig.clbar = await EV15(pg, ROWSIG18, '.clbar');
  await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(300); await take('job details');
  o.sig.jrow = await EV15(pg, ROWSIG18, '#pick .jrow'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await BYSHOT32(pg); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300); await take('by shot');
  o.sig.srow = await EV15(pg, ROWSIG18, '#gal .srow');
  o.S = S; o.R = R;
  o.sel = await EV15(pg, () => [...document.styleSheets].some(s => { let rs = []; try { rs = [...s.cssRules]; } catch (e) {} return rs.some(r => r.selectorText && /(^|,)\s*select\s*(,|$)/.test(r.selectorText) && (r.style.fontFamily === 'inherit' || r.style.getPropertyValue('font') === 'inherit')); }));
  o.selects = await EV15(pg, () => document.querySelectorAll('select').length);
}, { touch: true });
await RUN15('p18 look desk', { __staff: true, __img17: true, __a1s19: true }, [SEED18], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  const S = {}, R = {}, take = async (k) => { const x = await EV15(pg, LOOK18); if (x && x.sizes) { Object.entries(x.sizes).forEach(([a, n]) => { S[a] = (S[a] || 0) + n; }); Object.entries(x.rad).forEach(([a, n]) => { R[a] = (R[a] || 0) + n; }); } else o.err = (o.err || []).concat(k); };
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length > 3, null, 4000); await pg.waitForTimeout(400); await take('home');
  o.fam = await EV15(pg, FAM18, ['#home h1', '#home h2', '.pcard .pcap b', '.crow b', '#home .dsub', '.crow small']);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.ctable'), null, 4000); await pg.waitForTimeout(300); await take('list');
  o.fam2 = await EV15(pg, FAM18, ['.ctable .tname > span:nth-child(2)', '.ctable td']);
  o.lost = await EV15(pg, DOT18, '.ctable tr[data-pid="e5"] .stage i'); o.lead = await EV15(pg, DOT18, '.ctable tr[data-pid="b2"] .stage i');
  await CLK15(pg, '.ctable button.tname[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(400); await take('client');
  await CLK15(pg, '.dtabs [data-go="shots"]'); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300); await take('by shot');
  await CLK15(pg, '#side [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000); await pg.waitForTimeout(300); await take('recents');
  o.fam3 = await EV15(pg, FAM18, ['.rec .l1 b', '.rec .l1 small']);
  o.S = S; o.R = R;
}, { vp: DESK });
{ const P = LD['p18 look phone'] || {}, D = LD['p18 look desk'] || {}, S = {}, R = {};
  [P, D].forEach(x => { Object.entries(x.S || {}).forEach(([a, n]) => { S[a] = (S[a] || 0) + n; }); Object.entries(x.R || {}).forEach(([a, n]) => { R[a] = (R[a] || 0) + n; }); });
  const sz = Object.keys(S).map(parseFloat).sort((a, b) => a - b), rk = Object.keys(R);
  ok(sz.length > 0 && sz.length <= 6 && sz[0] >= 11 && !P.err && !D.err, 'perch 18 (6): across Home, the menu, Clients, the stage sheet, a client, Job details, By shot and Recents (phone and computer) the text uses at most six sizes, none under 11px', { sizes: S, err: [P.err, D.err] });
  ok(rk.length > 0 && rk.length <= 5, 'perch 18 (6): and at most five corner shapes (8px the main one)', R);
  const fam = [].concat(P.fam || [], P.fam2 || [], D.fam || [], D.fam2 || [], D.fam3 || []), head = /^(#app h1|\.client b|#home h1|#home h2|\.pcard \.pcap b|\.crow b|\.ctable \.tname > span:nth-child\(2\)|\.rec \.l1 b)=/;
  const wrong = fam.filter(f => head.test(f) ? !/=Archivo$/.test(f) : !/=Figtree$/.test(f));
  ok(fam.length >= 12 && wrong.length === 0, 'perch 18 (6): headings and card titles are Archivo, everything else Figtree, the stage control included', { wrong, fam });
  const sig = P.sig || {}, vals = ['chatrow', 'clbar', 'jrow', 'srow'].map(k => k === 'clbar' && sig[k] ? sig[k].replace('rgb(255, 208, 0)', 'rgb(255, 255, 255)') : sig[k]);
  ok(vals.every(v => v && !/:none$/.test(v)) && new Set(vals).size === 1, 'perch 18 (6): Team chat, the Shot list, Job details\' rows and By shot\'s rows share one row style', sig);
  const ring = (d) => !!d && /rgba\(0, 0, 0, 0\)|transparent/.test(d.bg) && /inset/.test(d.sh || ''), solid = (d) => !!d && !/rgba\(0, 0, 0, 0\)|transparent/.test(d.bg);
  ok(ring(P.lost) && ring(D.lost) && ring(P.slost) && solid(P.lead) && solid(D.lead) && solid(P.shold), 'perch 18 (6): Lost is a hollow ring (cards, the table, the stage sheet), so it never matches Lead\'s or On hold\'s grey dot', { phone: P.lost, desk: D.lost, sheet: P.slost, lead: P.lead, hold: P.shold });
  ok(P.sel === true, 'perch 18 (6): any select uses the app\'s font (the font rule covers select; there is no select today: ' + P.selects + ')', { rule: P.sel, selects: P.selects }); }

/* 7. By shot as compact rows: a tick or an open circle, the name, "Missing", Take on the right (Upload at a computer),
   "N of M done" on top, 14 shots in about 950px on a phone */
const GH20 = [1200, 1400];
await RUN15('p18 by shot rows', { __shots17: true, __a1s19: true }, [], async (pg, o) => {
  const RD = () => { const g = document.getElementById('gal'); if (!g) return null; const rows = [...g.querySelectorAll('.srow')];
    return { n: rows.length, tall: rows.length ? Math.max(...rows.map(r => Math.round(r.getBoundingClientRect().height))) : 0, head: ((g.querySelector('.sdone b') || {}).textContent || '').trim(), on: g.querySelectorAll('.srow .tick.on').length,
      take: rows.filter(r => { const b = r.querySelector('.takeit'), rr = r.getBoundingClientRect(), br = b && b.getBoundingClientRect(); return !!br && b.textContent.trim() === 'Take' && rr.right - br.right <= 20 && !!r.querySelector('.miss') && !!r.querySelector('.tick:not(.on)'); }).length,
      gh: Math.round(g.getBoundingClientRect().height),
      two: rows.filter(r => { const s = r.querySelector('.stx'), k = r.querySelector('.cant'), t = r.querySelector('.takeit'); if (!s || !k || !t) return false; const sr = s.getBoundingClientRect(), kr = k.getBoundingClientRect(), tr = t.getBoundingClientRect();
        return kr.top >= sr.bottom - 2 && tr.top >= sr.bottom - 2 && Math.abs(kr.top - tr.top) <= 2 && sr.width >= 250 && kr.height >= 44 && tr.height >= 44; }).length,
      doneTall: Math.max(0, ...rows.filter(r => !r.querySelector('.cant')).map(r => Math.round(r.getBoundingClientRect().height))) }; };
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('.card.client'), null, 4000);
  await CLK15(pg, '.card.client .open[data-pid="c3"]'); await WAITF(pg, () => !!document.querySelector('.clbar'), null, 5000); await BYSHOT32(pg); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300);
  o.c3 = await EV15(pg, RD);
  await pg.evaluate(() => history.back()).catch(() => {}); await pg.waitForTimeout(400); await pg.evaluate(() => history.back()).catch(() => {}); await pg.waitForTimeout(400);
  await CLK15(pg, '.card.client .open[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('.clbar'), null, 5000); await BYSHOT32(pg); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300);
  o.a1 = await EV15(pg, RD);
}, { touch: true });
{ const o = LD['p18 by shot rows'] || {}, c = o.c3 || {}, a = o.a1 || {};
  ok(c.n === 14 && c.tall <= 84 && c.two === 14 && c.head === '0 of 14 done' && c.take === 14 && c.gh >= GH20[0] && c.gh <= GH20[1], 'perch 18 (7), changed on purpose at perch 20 after the review: By shot is one row per shot (an open circle, the name, "Missing", Take on the right) under "0 of 14 done"; on a phone a missing shot\'s row is two lines, the name across the row beside its circle, then "Missing", "Can\'t take it?" and Take on the right, each 44px tall (a row 84px at most; 14 missing shots about ' + GH20.join(' to ') + 'px)', c);
  ok(a.n === 14 && a.on === 3 && a.head === '3 of 14 done' && a.take === 11 && a.doneTall > 0 && a.doneTall <= 60, 'perch 18 (7): a shot that has its photo shows a tick and no Take, and the count on top says "3 of 14 done"; perch 20: its row stays one compact line (60px at most) on a phone', a); }

/* 8. people by name: the CRM's team list gives the name (made-up names here), two-letter initials, and with no name
   the email's first part, capitalised; never an email address */
await RUN15('p18 names', { __staff: true, __img17: true }, [], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => !!document.querySelector('#hupd .rec'), null, 5000); await pg.waitForTimeout(300);
  o.upd = await EV15(pg, () => ({ txt: ((document.getElementById('hupd') || {}).innerText || ''), ini: [...document.querySelectorAll('#hupd .rec .av')].map(e => e.textContent) }));
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000); await pg.waitForTimeout(300);
  o.rec = await EV15(pg, () => ({ txt: ((document.getElementById('rec') || {}).innerText || ''), ini: [...document.querySelectorAll('#rec .rec .av')].map(e => e.textContent) }));
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await CLK15(pg, '#drawer [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.card.client'), null, 4000);
  await CLK15(pg, '.card.client .open[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.tile = await EV15(pg, () => ((document.querySelector('#gal .ph') || {}).getAttribute ? document.querySelector('#gal .ph').getAttribute('aria-label') : ''));
  await CLK15(pg, '.chatrow'); await WAITF(pg, () => document.querySelectorAll('#chatlist .msg,#chatlist [data-mid],#chatlist > *').length > 0, null, 4000); await pg.waitForTimeout(400);
  o.chat = await EV15(pg, () => ((document.getElementById('chatlist') || {}).innerText || ''));
}, { touch: true });
await RUN15('p18 names today', { __staff: true }, [], async (pg, o) => {
  await pg.goto(P18 + '?wide'); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 6000); await pg.waitForTimeout(300);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('[data-sort="today"]'), null, 5000);
  await CLK15(pg, '[data-sort="today"]'); await WAITF(pg, () => /Crew on site/.test(document.body.innerText) && /Appointments today/.test(document.body.innerText), null, 5000); await pg.waitForTimeout(400);
  o.today = await EV15(pg, () => ((document.querySelector('main.wrap') || {}).innerText || ''));
}, { vp: DESK });
await RUN15('p18 names plain', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000); await pg.waitForTimeout(300);
  o.rec = await EV15(pg, () => ({ txt: ((document.getElementById('rec') || {}).innerText || ''), ini: [...document.querySelectorAll('#rec .rec .av')].map(e => e.textContent) }));
}, { touch: true });
{ const o = LD['p18 names'] || {}, u = o.upd || {}, r = o.rec || {}, t = (LD['p18 names today'] || {}).today || '', pl = (LD['p18 names plain'] || {}).rec || {};
  const all = [u.txt, r.txt, o.tile, o.chat, t].join(' ');
  ok(/Robin Sample added/.test(u.txt || '') && /Robin Sample added/.test(r.txt || '') && /Casey Testcrew added 1 photo/.test(r.txt || '') && (r.ini || []).includes('RS') && (r.ini || []).includes('CT'), 'perch 18 (8): Recents on Home and the Recents page name people from the team list ("Robin Sample added …", "Casey Testcrew added 1 photo") with two-letter initials', { upd: (u.txt || '').slice(0, 120), rec: (r.txt || '').slice(0, 200), ini: r.ini });
  ok(/Robin Sample/.test(o.tile || '') && /Casey Testcrew/.test(o.chat || '') && /Robin Sample/.test(o.chat || '') && /Casey Testcrew/.test(t) && /Robin Sample/.test(t) && !/@/.test(all), 'perch 18 (8): who took a photo, the Team chat and Today (crew on site, appointments) use the same names, and no email address shows', { tile: o.tile, chat: (o.chat || '').slice(0, 160), today: t.slice(0, 300) });
  ok(/Rep added/.test(pl.txt || '') && (pl.ini || []).includes('RE') && !/@/.test(pl.txt || ''), 'perch 18 (8): with no team name, the email\'s first part, capitalised ("Rep"), and two-letter initials ("RE")', { rec: (pl.txt || '').slice(0, 160), ini: pl.ini }); }

/* ---- perch 18, after the review: the problems the verifiers confirmed, each checked so a build with the problem fails */
const H1_18 = () => ((document.querySelector('#home h1') || {}).textContent || '').trim();
const TODO18 = () => { const t = document.getElementById('htodo'); return t ? { txt: (t.innerText || '').trim(), retry: !!t.querySelector('[data-retry="todo"]'), trows: t.querySelectorAll('.trow').length } : null; };
const TODOTX18 = () => (document.getElementById('htodo') || {}).innerText || '';
/* the team list never holds the page back: a read that never answers, and one that answers late (the names then arrive
   in place, Newest photos and the menu included, with no reload) */
await RUN15('p18 names hang', { __staff: true, __hang: { staff: 8000 } }, [], async (pg, o) => {
  const t0 = Date.now(); await pg.goto(P18); o.drawn = await WAITF(pg, () => !!document.querySelector('#home #hclients .crow'), null, 9000); o.ms = Date.now() - t0; o.h1 = await EV15(pg, H1_18);
}, { vp: DESK });
await RUN15('p18 names late', { __staff: true, __hang: { staff: 1500 }, __img17: true }, [], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); o.drawn = await WAITF(pg, () => !!document.querySelector('#home #hclients .crow') && document.querySelectorAll('#newbox .ph').length > 3, null, 9000);
  o.h0 = await EV15(pg, H1_18);
  o.late = await WAITF(pg, () => /Robin$/.test(((document.querySelector('#home h1') || {}).textContent || '').trim()), null, 6000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ h1: ((document.querySelector('#home h1') || {}).textContent || '').trim(), side: ((document.querySelector('#side .who b') || {}).textContent || '').trim(), nb: [...document.querySelectorAll('#newbox .ph')].slice(0, 4).map(b => b.getAttribute('aria-label') || ''), view: window.Perch.state.view }));
}, { vp: DESK });
{ const h = LD['p18 names hang'] || {}, l = LD['p18 names late'] || {}, a = l.a || {};
  ok(h.drawn && h.ms < 2000 && /, Rep$/.test(h.h1 || ''), 'perch 18 (8, after the review): a team list read that never answers does not hold Home back (drawn in under 2s, with the email\'s first part)', { drawn: h.drawn, ms: h.ms, h1: h.h1 });
  ok(l.drawn && /, Rep$/.test(l.h0 || '') && l.late && /, Robin$/.test(a.h1 || '') && a.side === 'Robin Sample' && (a.nb || []).length >= 3 && a.nb.every(x => /Robin Sample|Casey Testcrew/.test(x) && !/, Rep,/.test(x)) && a.view === 'home',
    'perch 18 (8, after the review): with a slow team list Home is drawn first with the email\'s first part, and the names arrive in place (greeting, menu, Newest photos) with no reload', { h0: l.h0, late: l.late, a }); }
/* the same on a phone with a photo open: the stamp's name and the client's photo days change in place, the photo stays open */
const STAMP18 = () => { const v = document.getElementById('viewer'), g = document.getElementById('gal'); return { open: !!v, same: !!v && v.__p18 === 1, ph: v ? v.dataset.ph : '', stamp: ((v && v.querySelector('.stamp')) || {}).textContent || '', gal: ((g || {}).innerText || '').slice(0, 300) }; };
await RUN15('p18 names late phone', { __staff: true, __hang: { staff: 3000 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p1"]'), null, 6000);
  await CLK15(pg, '#gal .ph[data-ph="p1"]'); await WAITF(pg, () => !!document.querySelector('#viewer .stamp'), null, 3000);
  await EV15(pg, () => { const v = document.getElementById('viewer'); if (v) v.__p18 = 1; }); o.s0 = await EV15(pg, STAMP18);
  o.late = await WAITF(pg, () => /Robin Sample/.test(((document.querySelector('#viewer .stamp') || {}).textContent || '')), null, 6000); await pg.waitForTimeout(200);
  o.s1 = await EV15(pg, STAMP18);
}, { touch: true });
{ const o = LD['p18 names late phone'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {};
  ok(s0.open && s0.ph === 'p1' && /· Rep$/.test(s0.stamp) && /· Rep ·/.test(s0.gal) && o.late && s1.same && /· Robin Sample$/.test(s1.stamp) && /· Robin Sample ·/.test(s1.gal) && !/· Rep ·/.test(s1.gal),
    'perch 18 (8, after the review): on a phone with a photo open when the slow team list answers, the stamp\'s name and the client\'s photo days change in place (the photo stays open)', { s0, late: o.late, s1 }); }
/* To do: a failed read is never "Nothing to do"; it is read again on the next Home, by Retry, and when the signal comes
   back; a read the database refuses (permission denied) is nothing this person may read */
await RUN15('p18 todo fail', { __todo: true, __fail: { todo: 3 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); o.w = await WAITF(pg, () => !!document.querySelector('#htodo [data-retry="todo"]'), null, 5000); await pg.waitForTimeout(200);
  o.a = await EV15(pg, TODO18);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.ctable'), null, 4000);
  await CLK15(pg, '#side [data-go="home"]'); await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 8000); await pg.waitForTimeout(200);
  o.b = await EV15(pg, TODO18);
}, { vp: DESK });
await RUN15('p18 todo retry', { __todo: true, __fail: { todo: 3 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); o.w = await WAITF(pg, () => !!document.querySelector('#htodo [data-retry="todo"]'), null, 5000);
  o.tap = await CLK15(pg, '#htodo [data-retry="todo"]'); await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 8000); await pg.waitForTimeout(200);
  o.a = await EV15(pg, TODO18);
}, { vp: DESK });
await RUN15('p18 todo online', { __todo: true }, [], async (pg, o, c) => {
  await pg.goto(P18); await HOME18(pg); o.w0 = await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 6000); await pg.waitForTimeout(800);
  await c.setOffline(true); await pg.reload().catch(() => {}); o.home = await WAITF(pg, () => !!document.querySelector('#home #htodo'), null, 12000);
  o.w = await WAITF(pg, () => !!document.querySelector('#htodo [data-retry="todo"]'), null, 9000); await pg.waitForTimeout(200);
  o.off = await EV15(pg, TODO18);
  await c.setOffline(false); await pg.waitForTimeout(200); await EV15(pg, () => window.dispatchEvent(new Event('online')));
  await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 8000); await pg.waitForTimeout(200);
  o.on = await EV15(pg, TODO18); o.view = await EV15(pg, () => window.Perch.state.view);
}, { vp: DESK });
await RUN15('p18 todo denied', { __todo: true, __deny: { todo: 1 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => /Test Cedar/.test((document.getElementById('htodo') || {}).innerText || '') && !/Checking for tasks/.test((document.getElementById('htodo') || {}).innerText || ''), null, 6000); await pg.waitForTimeout(400);
  o.a = await EV15(pg, TODO18);
}, { vp: DESK });
{ const f = LD['p18 todo fail'] || {}, a = f.a || {}, b = f.b || {}, r = LD['p18 todo retry'] || {}, ra = r.a || {}, n = LD['p18 todo online'] || {}, off = n.off || {}, on = n.on || {}, dn = (LD['p18 todo denied'] || {}).a || {};
  ok(f.w && /Couldn.t load your tasks/.test(a.txt || '') && a.retry && !/Nothing to do/.test(a.txt || '') && /Test Cedar/.test(a.txt || ''), 'perch 18 (2d, after the review): when the CRM\'s task reads fail, To do says it could not load them, with Retry, never "Nothing to do"; the rows from the photos stay', a);
  ok(/Order the sample boards/.test(b.txt || '') && /Call the supplier back/.test(b.txt || '') && /Touch up the drip edge/.test(b.txt || '') && !b.retry, 'perch 18 (2d, after the review): a failed task read is tried again on the next Home, and the tasks show with no reload', b);
  ok(r.w && r.tap && /Order the sample boards/.test(ra.txt || '') && !ra.retry && ra.trows === 4, 'perch 18 (2d, after the review): Retry on To do reads the tasks again', { w: r.w, tap: r.tap, a: ra });
  ok(n.w0 && n.home && n.w && /Couldn.t load your tasks/.test(off.txt || '') && !/Nothing to do/.test(off.txt || '') && /Order the sample boards/.test(on.txt || '') && !on.retry && n.view === 'home', 'perch 18 (2d, after the review): Perch started with no signal says To do could not load, and fills it when the signal comes back, with no reload', { off, on, view: n.view });
  ok(/Test Cedar/.test(dn.txt || '') && !dn.retry && !/Checking|Couldn.t|Order the sample boards/.test(dn.txt || ''), 'perch 18 (2d, after the review): a task read the database refuses (permission denied) is nothing this person may read: no failure line and no task', dn); }
/* Team chat: what is being typed survives the window crossing 1600px (both ways) and leaving the client */
await RUN15('p18 chat draft', {}, [], async (pg, o) => {
  const V = () => { const t = document.getElementById('chatmsg'); return { v: t ? t.value : null, focus: !!t && document.activeElement === t, dock: !!document.querySelector('#chat #chatmsg'), n: document.querySelectorAll('#chatmsg').length, view: window.Perch.state.view, pid: window.Perch.state.pid }; };
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.getElementById('chatBtn'), null, 6000);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat #chatmsg'), null, 4000); await pg.keyboard.type('First draft', { delay: 15 });
  await pg.setViewportSize({ width: 1500, height: 1000 }); await pg.waitForTimeout(500); o.mid = await EV15(pg, V);
  await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.waitForTimeout(500); o.back = await EV15(pg, V);
  await DESKOPEN16(pg, 'c3').catch(() => {}); await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'c3', null, 4000); await pg.waitForTimeout(200); o.other = await EV15(pg, V);
  await DESKOPEN16(pg, 'a1').catch(() => {}); await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'a1', null, 4000); await pg.waitForTimeout(200); o.again = await EV15(pg, V);
}, { vp: DESK });
{ const o = LD['p18 chat draft'] || {}, m = o.mid || {}, b = o.back || {}, t = o.other || {}, g = o.again || {};
  ok(m.v === 'First draft' && m.dock && m.focus && b.v === 'First draft' && b.dock && b.n === 1 && t.v === '' && g.v === 'First draft', 'perch 18 (3, after the review) / perch 26b: a message typed in the Team chat pop-up survives the window going to 1500 and back (still in focus), and leaving the client and coming back', { mid: m, back: b, other: t, again: g }); }
/* Newest photos: two people with the same initials get different badge colours, each photo names its person on hover */
await RUN15('p18 same initials', { __staff: true, __staffRS: true, __img17: true }, [], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); await HOME18(pg);
  await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length >= 8 && /Rory Sampleton/.test([...document.querySelectorAll('#newbox .ph')].map(b => b.getAttribute('aria-label') || '').join(' ')), null, 6000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => { const lum = c => { const m = (c.match(/[\d.]+/g) || []).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const by = {}; let low = 99, untitled = 0, n = 0;
    [...document.querySelectorAll('#newbox .ph')].forEach(b => { n++; const t = b.getAttribute('title') || '', lab = b.getAttribute('aria-label') || '', who = (/Robin Sample/.test(lab) ? 'Robin Sample' : /Rory Sampleton/.test(lab) ? 'Rory Sampleton' : 'other'), e = b.querySelector('.nini');
      if (!t || t.indexOf(who === 'other' ? '' : who) !== 0) untitled++; if (!e) return; const cs = getComputedStyle(e), l1 = lum(cs.color), l2 = lum(cs.backgroundColor); low = Math.min(low, (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
      const x = by[who] || (by[who] = { ini: [], bg: [] }); if (!x.ini.includes(e.textContent)) x.ini.push(e.textContent); if (!x.bg.includes(cs.backgroundColor)) x.bg.push(cs.backgroundColor); });
    return { by, n, untitled, low: Math.round(low * 100) / 100 }; });
}, { vp: DESK });
{ const a = (LD['p18 same initials'] || {}).a || {}, by = a.by || {}, r1 = by['Robin Sample'], r2 = by['Rory Sampleton'];
  ok(!!r1 && !!r2 && r1.ini.join() === 'RS' && r2.ini.join() === 'RS' && r1.bg.length === 1 && r2.bg.length === 1 && r1.bg[0] !== r2.bg[0] && a.untitled === 0 && a.low >= 4.5,
    'perch 18 (8, after the review): on Newest photos two people with the same initials ("RS") get badges of different colours, every photo names its person on hover, and the badge text holds 4.5:1', a); }
/* Jump back in: the arrows say where the row is, and are not drawn when nothing scrolls; a damaged "opened" time is
   left out rather than printed */
const JARR18 = () => { const ar = document.querySelector('#home .jarr'), j = document.getElementById('jump'); if (!ar) return null; const b = s => { const e = ar.querySelector('[data-jb="' + s + '"]'); return e ? e.getAttribute('aria-disabled') : 'none'; };
  return { shown: getComputedStyle(ar).display !== 'none', back: b('-1'), on: b('1'), left: j ? Math.round(j.scrollLeft) : null, max: j ? j.scrollWidth - j.clientWidth : null }; };
await RUN15('p18 jump arrows', {}, [SEED18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(300); o.s0 = await EV15(pg, JARR18);
  for (let i = 0; i < 6; i++) { const s = await EV15(pg, JARR18); if (!s || s.on === 'true' || s.on === 'none') break; await CLK15(pg, '#home [data-jb="1"]'); await pg.waitForTimeout(800); }
  o.s1 = await EV15(pg, JARR18);
  await pg.click('#home [data-jb="1"]', { force: true, timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(700); o.s2 = await EV15(pg, JARR18);
  await CLK15(pg, '#home [data-jb="-1"]'); await pg.waitForTimeout(800); o.s3 = await EV15(pg, JARR18);
}, { vp: DESK });
await RUN15('p18 jump few', { __fewClients: 2 }, [SEED18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(400); o.s = await EV15(pg, JARR18); o.cards = await EV15(pg, () => document.querySelectorAll('#jumpbox .pcard').length);
}, { vp: DESK });
const SEEDBAD18 = () => { try { localStorage.setItem('perch.opened.rep@cardinal.test', JSON.stringify([{ id: 'c3', at: 'not a date' }, { id: 'a1', at: new Date(Date.now() - 3600e3).toISOString() }])); } catch (e) {} };
await RUN15('p18 jump bad date', {}, [SEEDBAD18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ first: (document.querySelector('#jumpbox .pcard') || { dataset: {} }).dataset.pid, small: [...document.querySelectorAll('#jumpbox .pcap small')].map(e => e.textContent) }));
}, { vp: DESK });
{ const o = LD['p18 jump arrows'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {}, f = LD['p18 jump few'] || {}, bd = (LD['p18 jump bad date'] || {}).a || {};
  ok(s0.shown && s0.max > 0 && s0.back === 'true' && s0.on === 'false' && s1.on === 'true' && s1.back === 'false' && s1.left >= s1.max - 1 && s2.left === s1.left && s3.left < s1.left && s3.on === 'false',
    'perch 18 (2b, after the review): Jump back in\'s arrows say where the row is: Scroll back unavailable at the start, Scroll on unavailable at the end (a press there does nothing), both available in between', { s0, s1, s2, s3 });
  ok(!!f.s && f.s.shown === false && f.cards >= 1, 'perch 18 (2b, after the review): with nothing to scroll (two clients) Jump back in has no arrows', f);
  ok((bd.small || []).length >= 2 && !(bd.small || []).some(s => /Invalid|NaN|undefined/.test(s)) && bd.first === 'a1' && /^Opened /.test((bd.small || [])[0] || ''), 'perch 18 (2b, after the review): an opened time that is not a date is left out (never "Opened Invalid Date"); the good entry still leads', bd); }
/* the panel's search: after a search and Back the box is empty again (it showed the old search over Home) */
await RUN15('p18 search back', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => window.Perch.state.view === 'profile', null, 4000); await pg.waitForTimeout(300);
  await CLK15(pg, '#dq'); await pg.keyboard.type('cedar', { delay: 30 }); await WAITF(pg, () => window.Perch.state.view === 'list', null, 3000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ view: window.Perch.state.view, q: (document.getElementById('dq') || {}).value, rows: document.querySelectorAll('.ctable tbody tr').length }));
  await pg.goBack({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(700);
  o.b = await EV15(pg, () => ({ view: window.Perch.state.view, q: (document.getElementById('dq') || {}).value, focus: (document.activeElement || {}).id || '' }));
}, { vp: DESK });
{ const o = LD['p18 search back'] || {}, a = o.a || {}, b = o.b || {};
  ok(a.view === 'list' && a.q === 'cedar' && a.rows === 1 && !!b.view && b.view !== 'list' && b.q === '', 'perch 18 (4, after the review): after a search in the panel and Back, the box is empty again instead of showing the old search over a page that is not Clients', o); }
/* Show a customer on a narrower computer (1400x900: the chat is a page of its own there and Show a customer opens from
   above the photos): a click outside, Back and a reload never leave it; its X and Esc close it */
const SB18 = '#dinfo2 #showBtn, #chat #showBtn';
const SCOPEN18 = async (pg) => { await CLK15(pg, SB18); return WAITF(pg, () => !!document.querySelector('#pick .scrow'), null, 4000); };
await RUN15('p18 show a customer 1400', {}, [SEED13], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, s => !!document.querySelector(s), SB18, 6000);
  o.where = await EV15(pg, () => document.querySelector('#dinfo2 #showBtn') ? 'above the photos' : document.querySelector('#dinfo2 #showBtn') ? 'chat column' : 'none');
  o.taps = []; o.open = await SCOPEN18(pg);
  for (const pt of [[700, 30], [150, 450], [1300, 450], [700, 885]]) {
    const hit = await EV15(pg, HIT, pt); await pg.mouse.click(pt[0], pt[1]); await pg.waitForTimeout(150);
    const s = await EV15(pg, SCOPEN); o.taps.push(Object.assign({ at: pt.join(','), hit }, s)); if (!s.pick) await SCOPEN18(pg);
  }
  await pg.goBack({ timeout: 3000 }).catch(() => {}); o.back = await AFTERBACK(pg);
  if (!o.back.pick) await SCOPEN18(pg).catch(() => {});
  await CLK15(pg, '#scX'); await pg.waitForTimeout(200); o.x = await EV15(pg, SCOPEN);
  await SCOPEN18(pg); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.esc = await EV15(pg, SCOPEN);
  await EV15(pg, MANY); await SCOPEN18(pg); await WAITF(pg, () => document.querySelectorAll('#pick .scrow').length === 12, null, 4000);
  await EV15(pg, () => { const p = document.getElementById('pick'); if (p) p.scrollTop = 1e6; }); await pg.waitForTimeout(200);
  o.end = await EV15(pg, XEND); o.w = await EV15(pg, () => { const p = document.getElementById('pick'); return p ? Math.round(p.getBoundingClientRect().width) : 0; });
  await CLK15(pg, '#scX'); await pg.waitForTimeout(200); o.closed = await EV15(pg, SCOPEN);
}, { vp: { width: 1400, height: 900 } });
await RUN15('p18 show a customer reload 1400', {}, [SEED13, WATCH], async (pg, o) => {
  await pg.goto(P18 + '?wide=1'); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 6000);
  await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, s => !!document.querySelector(s), SB18, 6000); o.open = await SCOPEN18(pg); o.u0 = await EV15(pg, () => location.href);
  await EV15(pg, () => sessionStorage.setItem('p13gwatch', '1'));
  await pg.reload().catch(() => {}); await WAITF(pg, () => !!document.querySelector('#pick.scs .scrow') || (!!document.querySelector('#side .mrow') && !document.body.classList.contains('scs-on')), null, 8000);
  await pg.waitForTimeout(400); o.after = await EV15(pg, RLST);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(500); o.esc = await EV15(pg, RLST);
}, { vp: { width: 1400, height: 900 } });
{ const o = LD['p18 show a customer 1400'] || {}, b = o.back || {}, e = o.end || {}, r = LD['p18 show a customer reload 1400'] || {}, ra = r.after || {}, re = r.esc || {};
  ok(o.open && (o.taps || []).length === 4 && o.taps.every(t => t.hit === 'scrim' && t.pick && t.on && t.app === 'hidden') && b.pick && b.app === 'hidden' && !!o.x && !o.x.pick && o.x.app === 'visible' && !!o.esc && !o.esc.pick && o.esc.app === 'visible',
    'perch 18 (9, after the review): at 1400x900 (Show a customer opened ' + (o.where || '?') + ') a click anywhere outside it and Back leave it open with the page hidden; its X closes it, and so does Esc', { where: o.where, taps: o.taps, back: { pick: b.pick, app: b.app }, x: o.x, esc: o.esc });
  ok(!!e && e.room > 100 && e.scrolled > 100 && e.inPick && e.inView && e.onTop && e.title && e.band === 'header' && o.w <= 480 && !!o.closed && !o.closed.pick, 'perch 18 (9, after the review): at 1400x900 Show a customer (a 480px box) keeps its title and X in view with the list scrolled to its end, and that X closes it', { end: e, w: o.w, closed: o.closed });
  ok(r.open && ra.pick && ra.on && ra.app === 'hidden' && ra.side === 'hidden' && ra.chat !== 'visible' && ra.rows > 0 && ra.url === r.u0 && ra.pid === 'a1' && CLEAN(ra) && !!re && !re.pick && re.app === 'visible' && re.side === 'visible' && !/perchShow/.test(re.st || ''),
    'perch 18 (9, after the review): at 1400x900 (an admin) a reload while Show a customer is open comes back to it with the page and the side menu hidden from the first frame; Esc then closes it', { after: ra, esc: re }); }


/* ==================================================================================================================
   perch 19: chat that reaches people, and a Today that tells the truth. Made-up data only. Each check below is new and
   is red on perch 18 for the reason its line names; each runs at a phone (390x844), an iPad (1194x834, touch), a
   computer (1720x1000) and an ultrawide (3440x1440) unless the item is about one kind of screen only */
const P19 = pathToFileURL(file).href;
const RUN19 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p19 ' + key); await T('perch 19: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 19: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const PHONE19 = { vp: { width: 390, height: 844 }, touch: true };
const SIZES19 = [['390x844', PHONE19], ['iPad 1194x834', IPAD17], ['1720x1000', { vp: DESK }], ['3440x1440', { vp: WIDE }]];
const ROWS19 = 'Home|Clients|Messages|Recents|Map|Checklists|To OK|Past jobs|CompanyCam jobs|Back to the Cardinal app|Sign out';
const REP19 = 'rep@cardinal.test';
/* this device read c3's notes last (in 2100) and nothing else (it keeps track since 2000): a1's note from the crew is new */
const SEEN19 = () => { try { const k = 'perch.chatseen.rep@cardinal.test'; if (localStorage.getItem(k) == null) localStorage.setItem(k, JSON.stringify({ _base: 946684800000, c3: 4102444800000 })); } catch (e) {} };
const TXT19 = (pg, sel) => EV15(pg, s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const LS19 = (pg, k) => EV15(pg, k => { try { return localStorage.getItem(k); } catch (e) { return 'unreadable'; } }, k);
const VAL19 = (pg) => EV15(pg, () => { const t = document.getElementById('chatmsg'); return t ? t.value : null; });
const READY19 = (pg) => WAITF(pg, () => !!window.Perch && !!window.Perch.state && window.Perch.state.clients.length > 0 && !!document.querySelector('#app main'), null, 8000);
const NAV19 = async (pg, where) => {
  if ((await EV15(pg, () => document.body.classList.contains('has-side'))) === true) return CLK15(pg, '#side [data-go="' + where + '"]');
  if (!(await CLK15(pg, '#menuBtn'))) await CLK15(pg, '[data-menu]');
  await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
  const k = await CLK15(pg, '#drawer [data-go="' + where + '"]'); if (!k) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); } return k; };
const OPEN19 = async (pg, pid, q) => { await pg.goto(P19 + '?' + (q ? q + '&' : '') + 'p=' + pid); await READY19(pg); return WAITF(pg, (id) => window.Perch.state.pid === id && !!document.querySelector('#cbar, .dhead'), pid, 6000); };
const CHATOPEN19 = async (pg) => { if ((await EV15(pg, () => !document.getElementById('chatlist') && !!document.querySelector('.chatrow'))) === true) await CLK15(pg, '.chatrow');
  else if ((await EV15(pg, () => !document.getElementById('chatlist') && !!document.getElementById('chatBtn'))) === true) await CLK15(pg, '#chatBtn');   /* perch 26b: the pop-up */
  return WAITF(pg, () => { const l = document.getElementById('chatlist'); return !!l && (l.querySelectorAll('.cmsg').length > 0 || !!l.querySelector('.cwarn, .lfail') || /not switched on/.test(l.innerText)); }, null, 5000); };
/* the floors on a screen: every text 4.5:1 on its background (and every Preview tag), every tap 44px, no text under 11px */
/* need: a selector that is only there when the screen being swept is the perch 19 one (else the sweep proves nothing) */
const SW19 = async (pg, o, name, scope, taps, need) => { const c = await EV15(pg, CONTRAST, scope), f = await EV15(pg, FLOOR, scope), t = taps ? await EV15(pg, FLOOR, taps) : f;
  const there = need ? (await EV15(pg, s => !!document.querySelector(s), need)) === true : true;
  (o.sw = o.sw || []).push({ name, there, n: (c && c.n) || 0, low: c && c.low ? c.low.slice(0, 4) : ['not read'], soonBad: c && c.soonBad ? c.soonBad.slice(0, 4) : ['not read'], soon: c && c.soon ? c.soon.length : 0, bad: t && t.bad ? t.bad.slice(0, 6) : ['not read'], tiny: f && f.tiny ? f.tiny.slice(0, 6) : ['not read'] }); };
const SWOK19 = (o) => !!o.sw && o.sw.length > 0 && o.sw.every(s => s.there && s.n > 0 && !s.low.length && !s.soonBad.length && !s.bad.length && !s.tiny.length);
const IDS19 = (a) => (a || []).map(s => String(s).split(' | ')[0]).join('|');
/* the phone's Home: the switch, each section's cards ("id | line"), what is kept on the device */
const TODAY19 = () => { const h = document.getElementById('home'); if (!h) return null; const sec = {}; let cur = '';
  [...h.children].forEach(e => { if (e.classList.contains('hsec')) { cur = ((e.querySelector('h2') || {}).textContent || '').trim(); sec[cur] = []; return; } if (!cur) return;
    if (e.matches('.card.client')) sec[cur].push(e.getAttribute('data-card') + ' | ' + ((e.querySelector('.meta') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    else if (e.matches('.tnone')) sec[cur].push('none: ' + e.textContent.trim());
    else if (e.matches('.lfail')) sec[cur].push('fail: ' + e.innerText.replace(/\s+/g, ' ').trim());
    else if (e.id === 'tphotos') sec[cur].push('photos: ' + e.innerText.replace(/\s+/g, ' ').trim().slice(0, 300)); });
  let hv = null; try { hv = localStorage.getItem('perch.homeview'); } catch (e) {}
  return { seg: [...h.querySelectorAll('[data-hview]')].map(b => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|'), keys: Object.keys(sec).join('|'), sec, hv, reel: !!document.getElementById('reelbox') }; };
/* the computer's Home: the Today block, where it sits, its rows */
const HTODAY19 = () => { const t = document.querySelector('#home .htoday'), j = [...document.querySelectorAll('#home .hblock')].find(s => s.getAttribute('aria-label') === 'Jump back in');
  return { has: !!t, head: t ? ((t.querySelector('h2') || {}).textContent || '').trim() : '', rows: t ? [...t.querySelectorAll('.trow')].map(r => r.getAttribute('data-pid') + ' | ' + ((r.querySelector('small') || {}).textContent || '').trim()) : [],
    none: t ? ((t.querySelector('.tnone') || {}).textContent || '').trim() : '', fail: t ? ((t.querySelector('.lfail') || {}).innerText || '').replace(/\s+/g, ' ').trim() : '', first: !!(t && t.previousElementSibling && t.previousElementSibling.classList.contains('dsub')),
    above: !!(t && j && t.getBoundingClientRect().bottom <= j.getBoundingClientRect().top + 1), mid: !!(t && t.closest('main.wrap')) }; };
/* Clients' Today at a computer: each section's cards */
const CTODAY19 = () => { const box = document.querySelector('#rows .dcards') || document.getElementById('rows'); if (!box) return null; const out = {}; let cur = '';
  [...box.children].forEach(e => { if (e.matches('p.sec')) { cur = e.textContent.trim(); out[cur] = []; return; } if (cur && e.matches('.card.client')) out[cur].push(e.getAttribute('data-card') + ' | ' + ((e.querySelector('.meta') || {}).textContent || '').replace(/\s+/g, ' ').trim()); });
  return out; };
const CARDS19 = (sel) => [...document.querySelectorAll(sel)].map(c => ({ id: c.getAttribute('data-card') || c.getAttribute('data-pid') || '', nnew: [...c.querySelectorAll('.nnew:not([hidden])')].map(x => x.textContent.trim()).join(','), pill: [...c.querySelectorAll('.pill')].map(x => x.textContent.trim()).filter(t => /missing/.test(t)).join(',') }));
const MSGS19 = () => ({ h1: ((document.querySelector('#app h1') || {}).textContent || '').trim(), rows: [...document.querySelectorAll('#msgs .msgrow')].map(r => ({ pid: r.getAttribute('data-chatpid'), t: r.innerText.replace(/\s+/g, ' ').trim(), n: [...r.querySelectorAll('.nnew:not([hidden])')].map(x => x.textContent.trim()).join(',') })) });
/* unread first (a1, older), then the newest (c3); each with the last note's first line and who wrote it */
const MSGOK19 = (m) => !!m && m.h1 === 'Messages' && m.rows.length === 2 && m.rows[0].pid === 'a1' && m.rows[0].n === '1 new' && /Robin Sample: See this one/.test(m.rows[0].t) && m.rows[1].pid === 'c3' && m.rows[1].n === '' && /Casey Testcrew: Gutter guards are in/.test(m.rows[1].t) && !/Second line/.test(m.rows[1].t);
const PVTAGS19 = (scope) => { const r = document.querySelector(scope); if (!r) return null; return [...r.querySelectorAll('.soon')].map(e => e.textContent.trim() + ' ' + getComputedStyle(e, '::after').content); };
/* Call (and on a phone the bar's Call): a tap shows the number; is it still armed at 2 s, and back to Call after 4.3 s? */
const CALL19 = async () => { const g = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  const lbl = () => { const b = g('call'), l = b && b.querySelector('.lbl'); return l ? l.textContent.trim() : null; }, arm = id => !!(g(id) && g(id).dataset.armed);
  if (!g('call')) return null; g('call').click(); const cb = !!g('callBar'); if (cb) g('callBar').click();
  const r = { t0: lbl(), a0: arm('call'), b0: cb ? arm('callBar') : null }; await wait(2000); r.t2 = lbl(); r.a2 = arm('call'); await wait(2300); r.t4 = lbl(); r.a4 = arm('call'); r.b4 = cb ? arm('callBar') : null; return r; };
const ACTS19 = () => ({ open: [...document.querySelectorAll('#chatlist .cmsg.open')].map(e => e.getAttribute('data-mid')).join(','), b: [...document.querySelectorAll('#chatlist .cmsg.open .cacts button')].map(b => b.textContent.trim()).join('|') });
const FOOT19 = () => { const f = document.getElementById('chatfoot'), t = document.querySelector('.tabbar'); if (!f || !t) return null; const a = f.getBoundingClientRect(), b = t.getBoundingClientRect(); return { fb: Math.round(a.bottom), tt: Math.round(b.top), ft: Math.round(a.top), ih: innerHeight }; };

/* ---- (4, 5, 6, 7, 8, 9, 10) a rep's tour: Today, Nearby, the menu, Messages, Clients, a chat, Recents, three client pages */
for (const [sz, o19] of SIZES19) {
  const touch = !!o19.touch, key = 'p19 tour ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true, __trades19: true, __staff: true, __chatC3: true }, [SEEN19], async (pg, o) => {
    await pg.goto(P19); o.ready = await READY19(pg);
    await WAITF(pg, () => !!document.querySelector('.nnew:not([hidden]), #side .mrow[data-go="messages"] .n'), null, 2500);   /* the first read of the team notes */
    if (touch) {
      o.today = await EV15(pg, TODAY19);
      await SW19(pg, o, 'Today', '#home', null, '#home [data-hview]');
      o.tabs = await EV15(pg, () => [...document.querySelectorAll('.tabbar .tab')].map(t => t.textContent.trim() + (t.getAttribute('aria-current') === 'page' ? '*' : '')).join('|'));
      o.nearClick = await CLK15(pg, '[data-hview="nearby"]'); await WAITF(pg, () => !!document.getElementById('reelbox'), null, 2500);
      o.hv1 = await LS19(pg, 'perch.homeview');
      await pg.reload(); await READY19(pg); await WAITF(pg, () => !!document.getElementById('reelbox'), null, 3000);
      o.near = await EV15(pg, TODAY19);
      o.chips = await EV15(pg, () => [...document.querySelectorAll('#home [data-hsort]')].map(b => b.textContent.trim()).join('|'));
      o.pills =await WAITF(pg, () => /^1 new$/.test(((document.querySelector('.pcard[data-pid="a1"] .nnew:not([hidden])') || {}).textContent || '')), null, 4000);
      await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
      o.menu = await EV15(pg, () => ({ rows: [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'), n: ((document.querySelector('#drawer .mrow[data-go="messages"] .n') || {}).textContent || ''), soon: document.querySelectorAll('#drawer .soon, #drawer [data-soon]').length }));
      o.toMsgs = await CLK15(pg, '#drawer [data-go="messages"]'); if (!o.toMsgs) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    } else {
      o.dt = await EV15(pg, HTODAY19);
      await SW19(pg, o, 'the Today block', '#home .htoday', null, '#home .htoday');
      const sideN = await WAITF(pg, () => ((document.querySelector('#side .mrow[data-go="messages"] .n') || {}).textContent || '') === '1', null, 3000);
      o.menu = await EV15(pg, () => ({ rows: [...document.querySelectorAll('#side .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'), n: ((document.querySelector('#side .mrow[data-go="messages"] .n') || {}).textContent || ''), soon: document.querySelectorAll('#side .soon, #side [data-soon]').length }));
      o.homePills = await EV15(pg, () => [...document.querySelectorAll('#home .nnew:not([hidden])')].map(e => e.getAttribute('data-nnew') + ':' + e.textContent.trim()));
      o.pills = sideN && Array.isArray(o.homePills) && o.homePills.length > 0 && o.homePills.every(x => x === 'a1:1 new');   /* a1 can sit in Jump back in and in Clients */
      o.toMsgs = await CLK15(pg, '#side [data-go="messages"]');
    }
    await WAITF(pg, () => document.querySelectorAll('#msgs .msgrow').length > 1, null, 4000);
    o.msgs = await EV15(pg, MSGS19);
    o.mrow = await EV15(pg, () => [...document.querySelectorAll('#msgs .msgrow')].map(r => { const s = r.querySelector('.mm small'); return s ? { w: Math.round(s.getBoundingClientRect().width), cut: s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1, t: s.textContent } : null; }));
    await SW19(pg, o, 'Messages', '#app main', null, '#msgs .msgrow');
    const LSEL = touch ? '#app .card.client' : '.ctable tr[data-pid]';
    o.toList = await NAV19(pg, 'list'); await WAITF(pg, (s) => document.querySelectorAll(s).length > 5, LSEL, 4000);
    o.list = await EV15(pg, CARDS19, LSEL);
    await NAV19(pg, 'messages'); await WAITF(pg, () => !!document.querySelector('#msgs [data-chatpid="a1"]'), null, 4000);
    o.toChat = await CLK15(pg, '#msgs [data-chatpid="a1"]');
    o.chatOpen = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length > 0, null, 5000); await pg.waitForTimeout(400);
    await NAV19(pg, 'messages'); await WAITF(pg, () => document.querySelectorAll('#msgs .msgrow').length > 1, null, 4000); await pg.waitForTimeout(200);
    o.msgs2 = await EV15(pg, MSGS19);
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.n2 = await EV15(pg, () => { const r = document.querySelector('#drawer .mrow[data-go="messages"], #side .mrow[data-go="messages"]'); return r ? ((r.querySelector('.n') || {}).textContent || '') : null; });
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.toRec = await NAV19(pg, 'recents'); await WAITF(pg, () => !!document.querySelector('#rec .ph'), null, 4000);
    o.rec = await EV15(pg, () => ((document.querySelector('#app h1') || {}).textContent || '').trim());
    await CLK15(pg, '#rec .ph'); await WAITF(pg, () => !!document.querySelector('#viewer'), null, 3000);
    o.vword = await TXT19(pg, '#viewer .vword'); await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250);
    const SHOT19 = () => ({ clbar: !!document.querySelector('.clbar'), facts: ((document.querySelector('.facts') || {}).innerText || '').replace(/\s+/g, ' '), tabs: ((document.querySelector('.dtabs') || {}).innerText || '').replace(/\s+/g, ' '), shot: !!document.querySelector('[data-gmode="shot"], [data-go="shots"]') });
    o.b2open = await OPEN19(pg, 'b2'); await pg.waitForTimeout(300); o.b2 = await EV15(pg, SHOT19);
    if (touch) { o.jb = await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 2500); o.b2job = await TXT19(pg, '#pick'); if (!(await CLK15(pg, '#jobClose'))) await pg.keyboard.press('Escape').catch(() => {}); }
    o.c3open = await OPEN19(pg, 'c3'); await pg.waitForTimeout(300); o.c3 = await EV15(pg, SHOT19);
    o.a1open = await OPEN19(pg, 'a1'); await pg.waitForTimeout(1000);
    o.soonA1 = await EV15(pg, () => document.querySelectorAll('.soon, [data-soon]').length);
    o.call = await EV15(pg, CALL19);
    await CLK15(pg, '#gal .ph'); await WAITF(pg, () => !!document.querySelector('#viewer .vact'), null, 3000);
    o.soonV = await EV15(pg, () => ({ n: document.querySelectorAll('#viewer .soon, #viewer [data-soon]').length, acts: [...document.querySelectorAll('#viewer .vact')].map(b => b.textContent.trim()).join('|') }));
  }, o19);
  { const o = LD[key] || {}, t = o.today || {}, s = t.sec || {}, ap = s['Appointments today'] || [], cr = s['Crew on site'] || [], ph = (s['Today’s photos'] || []).join(' '), L = Array.isArray(o.list) ? o.list : [], P = id => L.find(x => x.id === id) || {};
    if (touch) {
      ok(t.seg === 'Today*|Nearby' && t.hv === null && t.keys === 'Appointments today|Crew on site|Today’s photos' && IDS19(ap) === 'b2|f6' && /9:00 AM/.test(ap[0] || '') && /1:30 PM/.test(ap[1] || '') && IDS19(cr) === 'c3' && /1 photo today/.test(cr[0] || '') && /Test Cedar/.test(ph) && !/Test Spruce/.test(ph),
        'perch 19 (5, 7) at ' + sz + ": Home opens on Today (Today | Nearby; nothing kept on the device until a switch): the rep's own appointments by time (not another person's on a1); Crew on site only c3 (a camera photo today on a Scheduled job; not s9 whose last is 3 days old, not d4 Invoiced, not f6 with a library photo) with today's count; Today's photos only today's", t);
      ok(o.nearClick && o.hv1 === 'nearby' && !!o.near && o.near.seg === 'Today|Nearby*' && o.near.reel, 'perch 19 (7) at ' + sz + ': Nearby is the Home with the client cards, and once switched this device keeps it (a reload opens on Nearby)', { click: o.nearClick, kept: o.hv1, after: o.near && o.near.seg, reel: o.near && o.near.reel });
      ok(o.chips === 'Closest|Recent', 'perch 19 (7, after the review) at ' + sz + ': on Nearby the cards\' chips are Closest and Recent; no second Today (Today is the switch above)', o.chips);
      ok(o.tabs === 'Home*|Map|To OK|Menu' && !!o.near && o.near.keys === 'Clients|Recents' && (o.menu || {}).rows === ROWS19 && o.rec === 'Recents' && o.vword === '· Recents', 'perch 19 (9) at ' + sz + ': the first tab is Home; the photo feed is Recents on Home, in the menu, on its own page and in the viewer (no Clients tab, no Photos or Updates)', { tabs: o.tabs, near: o.near && o.near.keys, menu: o.menu && o.menu.rows, rec: o.rec, vword: o.vword });
    } else {
      const d = o.dt || {};
      ok(d.has && d.head === 'Today' && (d.rows || []).join(' / ') === 'b2 | 9:00 AM · Appointment / f6 | 1:30 PM · Appointment' && d.first && d.above && d.mid, 'perch 19 (5, 7) at ' + sz + ": the computer's Home has a Today block at the top of the middle column, above Jump back in, with this rep's own appointments by time (not another person's)", d);
      ok((o.menu || {}).rows === ROWS19 && o.rec === 'Recents' && o.vword === '· Recents', 'perch 19 (9) at ' + sz + ": the side panel's photo feed row is Recents (not Photos); its page and the viewer say Recents", { side: o.menu && o.menu.rows, rec: o.rec, vword: o.vword });
    }
    ok(o.pills && (o.menu || {}).n === '1' && MSGOK19(o.msgs) && P('a1').nnew === '1 new' && L.length > 5 && L.filter(x => x.id !== 'a1').every(x => !x.nnew) && o.chatOpen && !!o.msgs2 && Array.isArray(o.msgs2.rows) && o.msgs2.rows.length === 2 && o.msgs2.rows.every(r => !r.n) && o.n2 === '',
      'perch 19 (4) at ' + sz + ': a note from someone else that this device has not read shows "1 new" on that client (' + (touch ? 'its card on Home and in Clients' : 'its row on Home and in the Clients table') + ') and a 1 on Messages; Messages lists the clients with notes, unread first, each with its last note\'s first line and who; opening that chat clears it', { pills: o.pills, homePills: o.homePills, menuN: o.menu && o.menu.n, msgs: o.msgs, list: L.filter(x => x.nnew).map(x => x.id + ' ' + x.nnew), after: o.msgs2, n2: o.n2 });
    ok(Array.isArray(o.mrow) && o.mrow.length === 2 && o.mrow.every(x => !!x && x.w >= 200 && !x.cut), 'perch 19 (4, after the review) at ' + sz + ': on Messages each row\'s last line ("who: first line") has the width of the row under the name (the time sits on the name line) and shows in full', o.mrow);
    const b2 = o.b2 || {}, c3 = o.c3 || {};
    ok(L.length > 5 && ['a1', 'b2', 'f6', 'e5'].every(id => !P(id).pill) && !!P('c3').pill && o.b2open && !b2.clbar && !/Shot list/.test(b2.facts || '') && !/By shot/.test(b2.tabs || '') && !b2.shot && (touch ? /The shot list starts when the job is scheduled\./.test(o.b2job || '') && !/Shot list\s*\d+ of/.test(o.b2job || '') && !!c3.clbar : /Shot list/.test(c3.facts || '')),
      'perch 19 (8) at ' + sz + ': a lead, an estimate, a job sold and not scheduled and a lost job (each with a trade) never show missing shots: no pill, no shot bar or By shot' + (touch ? ', and Job details says the list starts when the job is scheduled' : '') + '; a scheduled job keeps its shot list', { pills: L.map(x => x.id + ':' + (x.pill || '-')), b2, job: o.b2job, c3 });
    ok(o.a1open && (o.menu || {}).soon === 0 && o.soonA1 === 0 && !!o.soonV && o.soonV.n === 0, 'perch 19 (6) at ' + sz + ': a rep sees no control for a feature not built yet (menu, client page, photo viewer)', { menu: o.menu && o.menu.soon, client: o.soonA1, viewer: o.soonV });
    const k = o.call || {};
    ok(k.t0 === '(937) 555-0101' && k.a0 && k.t2 === k.t0 && k.a2 && k.t4 === 'Call' && !k.a4 && (k.b0 === null || (k.b0 === true && k.b4 === false)), 'perch 19 (2) at ' + sz + ': Call\'s "tap again" state (the number shown) still holds at 2 s and goes back to Call after 4 s, so a later tap never dials by surprise' + (touch ? " (the bar's Call too)" : ''), k);
    ok(SWOK19(o), 'perch 19 (10) at ' + sz + ': ' + (touch ? 'Today' : 'the Today block') + ' and Messages: every text 4.5:1 or more on its background, every tap 44px or more, no text under 11px', o.sw);
  }
}

/* ---- (5, 6, 10) Theo: everyone's appointments, the crew truly on site; the controls not built yet, marked Preview */
for (const [sz, o19] of SIZES19) {
  const touch = !!o19.touch, key = 'p19 theo ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true }, [], async (pg, o) => {
    await pg.goto(P19 + '?wide=1'); o.ready = await READY19(pg); o.pv = await WAITF(pg, () => !!window.Perch.state.pv, null, 4000); await pg.waitForTimeout(300);
    if (touch) o.today = await EV15(pg, TODAY19);
    else { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('[data-sort="today"]'), null, 4000); await CLK15(pg, '[data-sort="today"]'); await WAITF(pg, () => /Crew on site/.test(((document.getElementById('rows') || {}).innerText || '')), null, 4000); o.today = { sec: await EV15(pg, CTODAY19) }; }
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.menu = await EV15(pg, PVTAGS19, touch ? '#drawer' : '#side');
    await SW19(pg, o, 'the menu with Preview rows', touch ? '#drawer' : '#side', touch ? '#drawer .soon' : '#side .soon');
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.a1open = await OPEN19(pg, 'a1', 'wide=1'); await WAITF(pg, () => !!window.Perch.state.pv, null, 4000); await pg.waitForTimeout(500);
    o.client = await EV15(pg, PVTAGS19, '#app');
    await SW19(pg, o, 'a client page with Preview controls', '#app', '#app .soon');
  }, o19);
  { const o = LD[key] || {}, s = (o.today || {}).sec || {}, ap = s[touch ? 'Appointments today' : 'Appointments today · 3'] || [], cr = s[touch ? 'Crew on site' : 'Crew on site · 1'] || [], m = o.menu || [], c = o.client || [], pvAll = a => Array.isArray(a) && a.length > 0 && a.every(x => / "Preview"$/.test(x));
    ok(IDS19(ap) === 'b2|a1|f6' && IDS19(cr) === 'c3' && /1 photo today/.test(cr[0] || ''), 'perch 19 (5) at ' + sz + ': for Theo, ' + (touch ? "Home's Today" : "Clients' Today") + " lists everyone's appointments by time, and Crew on site only c3 (a camera photo today on a Scheduled job; not s9, not d4, not f6) with today's photo count", s);
    ok(o.pv && pvAll(m) && !m.some(x => /^Checklists/.test(x)) && m.some(x => /^Showcase/.test(x)) && pvAll(c) && c.length >= 2 && SWOK19(o) && o.sw.every(x => x.soon > 0), 'perch 19 (6, 10) at ' + sz + ': Theo (the database\'s admin check) sees the controls not built yet, each tagged "Preview" (4.5:1 or more, taps 44px or more): Showcase in the menu (perch 32: Checklists is live), and on a client page', { pv: o.pv, menu: m, client: c, sw: o.sw });
  }
}

/* ---- (5, 6, 7) the crew: no appointment of their own, no Preview control */
for (const [sz, o19] of [SIZES19[0], SIZES19[3]]) {
  const touch = !!o19.touch, key = 'p19 crew ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true }, [], async (pg, o) => {
    await pg.goto(P19 + '?crew=1'); o.ready = await READY19(pg); await pg.waitForTimeout(1200);
    o.today = await EV15(pg, touch ? TODAY19 : HTODAY19);
    o.soonHome = await EV15(pg, () => document.querySelectorAll('.soon, [data-soon]').length);
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.menuOpen = await EV15(pg, () => !!document.querySelector('#drawer .mrow, #side .mrow'));
    o.soonMenu = await EV15(pg, () => document.querySelectorAll('#drawer .soon, #drawer [data-soon], #side .soon, #side [data-soon]').length);
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.a1open = await OPEN19(pg, 'a1', 'crew=1'); await pg.waitForTimeout(1000);
    o.soonClient = await EV15(pg, () => document.querySelectorAll('.soon, [data-soon]').length);
  }, o19);
  { const o = LD[key] || {}, t = o.today || {};
    ok(touch ? ((t.sec || {})['Appointments today'] || []).join(' / ') === 'none: Nothing booked today.' : (t.has && !(t.rows || []).length && t.none === 'Nothing booked today.'), 'perch 19 (5, 7) at ' + sz + ': someone with no appointment of their own today (the crew) sees "Nothing booked today." on Home (never another person\'s)', t);
    ok(o.menuOpen && o.a1open && o.soonHome === 0 && o.soonMenu === 0 && o.soonClient === 0, 'perch 19 (6) at ' + sz + ': the crew sees no control for a feature not built yet (Home, menu, client page)', { home: o.soonHome, menu: o.soonMenu, client: o.soonClient });
  }
}

/* ---- (1, 2, 10) the chat: times like a phone's, the box at the bottom, Copy and Remove with Undo, the draft kept */
for (const [sz, o19] of SIZES19) {
  const touch = !!o19.touch, phone = sz === '390x844', key = 'p19 chat ' + sz;
  await RUN19(key, Object.assign({ __msgs19: true, __staff: true, PERCH_CHAT_RT: 1 }, phone ? {} : { PERCH_UNDO_MS: 1200 }), [], async (pg, o, c) => {
    try { await c.grantPermissions(['clipboard-read', 'clipboard-write']); } catch (e) {}
    await pg.clock.setFixedTime(new Date(2026, 11, 10, 16, 0));   /* Thursday 10 Dec 2026, 4 PM, this device's time */
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg);
    await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 4, null, 3000);
    o.times = await EV15(pg, () => ({ t: [...document.querySelectorAll('#chatlist .cmsg .mh span')].map(e => e.textContent.trim()), d: [...document.querySelectorAll('#chatlist .cday')].map(e => e.textContent.trim()) }));
    if (touch) { await EV15(pg, () => window.scrollTo(0, 0)); await pg.waitForTimeout(150); o.foot = await EV15(pg, FOOT19); }
    await CLK15(pg, '#chatlist .cmsg[data-mid="k3"]'); o.acts3 = await EV15(pg, ACTS19);
    await CLK15(pg, '#chatlist .cmsg[data-mid="k4"]'); o.acts4 = await EV15(pg, ACTS19);
    await SW19(pg, o, 'the chat with a note open', '#chatlist', '#chatlist .cacts', '#chatlist .cmsg.open .cacts');
    o.copy = await CLK15(pg, '#chatlist [data-ccopy="k4"]'); o.toast = await WAITF(pg, () => ((document.getElementById('toast') || {}).textContent || '') === 'Copied.', null, 2500);
    o.clip = await EV15(pg, () => Promise.race([navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText().catch(() => null) : null, new Promise(r => setTimeout(() => r('no answer'), 800))]));
    await CLK15(pg, '#chatlist .cmsg[data-mid="k4"]'); o.rm1 = await CLK15(pg, '#chatlist [data-crm="k4"]');
    o.gone = await TXT19(pg, '#chatlist .cgone');
    await SW19(pg, o, 'a note removed, with Undo', '#chatlist .cgone', null, '#chatlist .cgone [data-cundo]');
    o.undo = await CLK15(pg, '#chatlist [data-cundo]');
    o.back = await WAITF(pg, () => !!document.querySelector('#chatlist .cmsg[data-mid="k4"]'), null, 2000);
    await pg.waitForTimeout(phone ? 5500 : 1700); o.up0 = await EV15(pg, () => window.__calls.updates.length);
    await CLK15(pg, '#chatlist .cmsg[data-mid="k4"]'); o.rm2 = await CLK15(pg, '#chatlist [data-crm="k4"]');
    if (phone) { await pg.waitForTimeout(4300); o.upA = await EV15(pg, () => window.__calls.updates.length); }
    o.upB = await WAITF(pg, () => window.__calls.updates.length === 1, null, phone ? 2500 : 3000);
    o.ups = await EV15(pg, () => window.__calls.updates.map(u => ({ t: u.table, del: u.patch.deleted, f: u.filters })));
    /* the draft: another client, a failed read and its retry, a reload; then sign out */
    const toClient = async (id) => {
      if (touch) { await CLK15(pg, '.top [data-go="profile"]'); await WAITF(pg, () => !!document.querySelector('.chatrow'), null, 3000); await CLK15(pg, '[data-back]');
        await WAITF(pg, (i) => !!document.querySelector('#app .card.client[data-card="' + i + '"]'), id, 3000); await CLK15(pg, '#app .card.client[data-card="' + id + '"] .open');
        await WAITF(pg, () => !!document.querySelector('.chatrow'), null, 4000); await CLK15(pg, '.chatrow'); }
      else { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, (i) => !!document.querySelector('.ctable button[data-pid="' + i + '"]'), id, 3000); await CLK15(pg, '.ctable button[data-pid="' + id + '"]');
        await WAITF(pg, (i) => !!window.Perch && window.Perch.state.pid === i && !!document.getElementById('chatBtn'), id, 4000); await CLK15(pg, '#chatBtn'); }   /* perch 26b: the pop-up */
      return WAITF(pg, (i) => !!window.Perch && window.Perch.state.pid === i && !!document.getElementById('chatmsg'), id, 4000); };
    o.typed = await pg.fill('#chatmsg', 'Draft for Alder').then(() => true, () => false);
    o.toC3 = await toClient('c3'); o.c3box = await VAL19(pg);
    await EV15(pg, () => { window.__fail = { chat: 1 }; });
    o.toA1 = await toClient('a1');
    o.warn = await WAITF(pg, () => !!document.querySelector('#chatlist .cwarn'), null, 2500); o.boxWarn = await VAL19(pg);
    o.healed = await WAITF(pg, () => !document.querySelector('#chatlist .cwarn') && document.querySelectorAll('#chatlist .cmsg').length >= 3, null, 5000); o.boxHealed = await VAL19(pg);
    o.stored = await LS19(pg, 'perch.drafts.' + REP19);
    await pg.reload(); await READY19(pg); await WAITF(pg, () => !!document.querySelector('#chatlist, .chatrow'), null, 6000); await CHATOPEN19(pg);
    o.boxReload = await VAL19(pg);
    o.out = await NAV19(pg, 'signout'); o.signin = await WAITF(pg, () => !!document.querySelector('#app .signin'), null, 6000);
    o.left = { d: await LS19(pg, 'perch.drafts.' + REP19), s: await LS19(pg, 'perch.chatsend.' + REP19) };
  }, o19);
  { const o = LD[key] || {}, tm = o.times || {}, a3 = o.acts3 || {}, a4 = o.acts4 || {}, ups = Array.isArray(o.ups) ? o.ups : [];
    ok((tm.t || []).join(' / ') === 'Nov 20 / Tue 9:05 AM / Yesterday 2:41 PM / 2:41 PM' && (tm.d || []).join(' / ') === 'Nov 20 / Tuesday / Yesterday / Today', 'perch 19 (2) at ' + sz + ': on Thu 10 Dec at 4 PM the chat says 2:41 PM, Yesterday 2:41 PM, Tue 9:05 AM, and Nov 20 for an older note, with a line for each day (Nov 20, Tuesday, Yesterday, Today)', tm);
    if (touch) { const f = o.foot || {}; ok(!!o.foot && Math.abs(f.fb - f.tt) <= 2 && f.ft > f.ih / 2, 'perch 19 (2) at ' + sz + ': the typing box sits at the bottom, just above the bottom bar, even when the chat is short', o.foot); }
    ok(a3.open === 'k3' && a3.b === 'Copy' && a4.open === 'k4' && a4.b === 'Copy|Remove' && o.toast && o.gone === 'Note removed Undo' && o.undo && o.back && o.up0 === 0 && (phone ? o.upA === 0 : true) && o.upB && ups.length === 1 && ups[0].del === true && JSON.stringify(ups[0].f) === '[["id","k4"]]',
      'perch 19 (2) at ' + sz + ": a tap on a note shows Copy (and Remove only on one's own); Copy copies; Remove shows \"Note removed\" with Undo; Undo keeps the note with nothing saved; with no Undo it is marked removed " + (phone ? 'after 5 seconds (not yet at 4.3)' : 'when the wait is over') + ', once', { acts3: a3, acts4: a4, toast: o.toast, clip: o.clip, gone: o.gone, undo: o.undo, back: o.back, up0: o.up0, upA: o.upA, ups });
    ok(o.typed && o.toC3 && o.c3box === '' && o.toA1 && o.warn && o.boxWarn === 'Draft for Alder' && o.healed && o.boxHealed === 'Draft for Alder' && /"a1":"Draft for Alder"/.test(o.stored || '') && o.boxReload === 'Draft for Alder' && o.signin && !!o.left && o.left.d === null && o.left.s === null,
      'perch 19 (1) at ' + sz + ': what is typed stays in the box, per client and on this device: across another client (whose box is empty), a failed read and its retry, and a reload; it goes at sign-out', { c3: o.c3box, warn: o.warn, boxWarn: o.boxWarn, healed: o.healed, boxHealed: o.boxHealed, stored: o.stored, reload: o.boxReload, signin: o.signin, left: o.left });
    ok(SWOK19(o), 'perch 19 (10) at ' + sz + ': the chat with a note open (Copy, Remove) and the Undo bar: every text 4.5:1 or more on its background, every tap 44px or more, no text under 11px', o.sw);
  }
}

/* ---- (1) a weak moment is not a missing table; a lost answer is never a second message */
for (const [sz, o19] of SIZES19) {
  const key = 'p19 weak ' + sz;
  await RUN19(key, { __pg002: 2, PERCH_CHAT_RT: 1 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg);
    o.first = await TXT19(pg, '#chatlist');
    o.box = await EV15(pg, () => { const f = document.getElementById('chatfoot'); return !!f && !f.hidden && !!document.getElementById('chatmsg'); });
    o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .cwarn, #chatlist .lfail'), null, 9000);
    await pg.addInitScript(() => { window.__noChat = true; });
    o.open2 = await OPEN19(pg, 'c3'); await CHATOPEN19(pg); await pg.waitForTimeout(2000);
    o.miss = await EV15(pg, () => { const l = document.getElementById('chatlist'), f = document.getElementById('chatfoot'); return { t: l ? l.innerText.replace(/\s+/g, ' ').trim() : null, warn: !!document.querySelector('#chatlist .cwarn, #chatlist .lfail'), foot: f ? f.hidden : null }; });
  }, o19);
  { const o = LD[key] || {}, m = o.miss || {};
    ok(/^Can’t reach chat\. Retrying…/.test(o.first || '') && !/not switched on/i.test(o.first || '') && o.box && o.back && m.t === 'Chat is not switched on yet.' && !m.warn && m.foot === true,
      'perch 19 (1) at ' + sz + ': the server busy for a moment (PGRST002, twice) is not "not switched on": the chat says "Can’t reach chat. Retrying…", keeps the box, and reads again by itself (sooner, then later) until it loads; only a table that is not there (42P01) says "Chat is not switched on yet." and is not retried', { first: o.first, box: o.box, back: o.back, missing: m });
  }
}
for (const [sz, o19] of SIZES19) {
  const key = 'p19 lost send ' + sz;
  await RUN19(key, { __sendLost: 1 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg);
    o.typed = await pg.fill('#chatmsg', 'Only once please').then(() => true, () => false);
    o.s1 = await CLK15(pg, '#chatgo');
    o.retry = await WAITF(pg, () => ((document.getElementById('chatgo') || {}).textContent || '') === 'Retry', null, 4000);
    o.f1 = await EV15(pg, () => ({ box: (document.getElementById('chatmsg') || {}).value, note: !!document.getElementById('chatnot') && !document.getElementById('chatnot').hidden }));
    o.s2 = await CLK15(pg, '#chatgo');
    o.sent = await WAITF(pg, () => (document.getElementById('chatmsg') || {}).value === '', null, 5000); await pg.waitForTimeout(600);
    o.f2 = await EV15(pg, () => ({ rows: window.__msgs.filter(m => m.body === 'Only once please').length, ids: window.__calls.inserts.filter(i => i.table === 'job_messages' && i.row.body === 'Only once please').map(i => i.row.id || ''), shown: [...document.querySelectorAll('#chatlist .cmsg .mtx')].filter(e => e.textContent === 'Only once please').length, go: (document.getElementById('chatgo') || {}).textContent }));
    /* one more lost answer, then sign out: the message waiting to be tried again and the draft go with the person */
    await EV15(pg, () => { window.__sendLost = 1; });
    await pg.fill('#chatmsg', 'Second message').catch(() => {}); await CLK15(pg, '#chatgo');
    await WAITF(pg, () => ((document.getElementById('chatgo') || {}).textContent || '') === 'Retry', null, 4000);
    o.cs = await LS19(pg, 'perch.chatsend.' + REP19);
    o.out = await NAV19(pg, 'signout'); o.signin = await WAITF(pg, () => !!document.querySelector('#app .signin'), null, 6000);
    o.left = { d: await LS19(pg, 'perch.drafts.' + REP19), s: await LS19(pg, 'perch.chatsend.' + REP19) };
  }, o19);
  { const o = LD[key] || {}, f1 = o.f1 || {}, f2 = o.f2 || {}, ids = Array.isArray(f2.ids) ? f2.ids : [];
    ok(o.retry && f1.box === 'Only once please' && f1.note && o.sent && f2.rows === 1 && ids.length === 2 && !!ids[0] && ids[0] === ids[1] && f2.shown === 1 && f2.go === 'Send' && /"a1"/.test(o.cs || '') && o.signin && !!o.left && o.left.d === null && o.left.s === null,
      'perch 19 (1) at ' + sz + ': a send whose answer is lost keeps the words in the box and says Retry; Retry sends the same message (its own id), so the chat holds it once; a message waiting to be tried again and the drafts go at sign-out', { f1, sent: o.sent, f2, waiting: o.cs, left: o.left });
  }
}

/* ---- (3) the chat page's camera: straight to the camera, into this client, posted into the chat (a phone and an iPad;
   a computer has no camera, settled) */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) {
  const key = 'p19 chat camera ' + sz;
  await RUN19(key, {}, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(300);
    const fcP = pg.waitForEvent('filechooser', { timeout: 2500 }).catch(() => null);
    o.shoot = await EV15(pg, () => { const b = document.getElementById('shoot'); if (!b) return false; b.click(); return true; });
    const fc = await fcP; o.chooser = fc ? await Promise.resolve(fc.element()).then(e => e.getAttribute('id'), () => '?') : null;
    await pg.waitForTimeout(300); o.pick = await EV15(pg, () => !!document.getElementById('pick'));
    o.set = fc ? await fc.setFiles(JPF(3, 'chat19.jpg')).then(() => true, () => false) : await pg.setInputFiles('#camIn', JPF(3, 'chat19.jpg')).then(() => true, () => false);
    o.posted = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'job_messages' && i.row.photo_id), null, 12000);
    o.rows = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages' || i.table === 'project_photos').map(i => ({ t: i.table, pid: i.row.project_id, body: i.row.body || '', ph: i.row.photo_id || '' })));
    o.shown = await WAITF(pg, () => !!document.querySelector('#chatlist .cmsg .mph img'), null, 4000);
    o.view = await EV15(pg, () => window.Perch.state.view);
  }, o19);
  { const o = LD[key] || {}, r = Array.isArray(o.rows) ? o.rows : [], jm = r.filter(x => x.t === 'job_messages'), pp = r.filter(x => x.t === 'project_photos');
    ok(o.shoot && o.chooser === 'camIn' && o.pick === false && o.set && o.posted && pp.length === 1 && pp[0].pid === 'a1' && jm.length === 1 && jm[0].pid === 'a1' && jm[0].body === 'Photo' && /^n\d+$/.test(jm[0].ph) && o.shown && o.view === 'chat',
      'perch 19 (3) at ' + sz + ": the camera on a client's chat page opens the camera at once (no chooser), saves the photo to that client through the photo queue and posts it into the chat with the saved photo's id", o);
  }
}

/* ---- (4) one light read of the team notes on a timer, none while Perch is hidden */
for (const [sz, o19] of SIZES19) {
const key = 'p19 feed poll ' + sz;
await RUN19(key, { PERCH_FEED_MS: 400 }, [], async (pg, o) => {
  await pg.goto(P19); o.ready = await READY19(pg); await pg.waitForTimeout(1200);
  const N = () => EV15(pg, () => window.__calls.selects.filter(s => s.table === 'job_messages').length);
  o.c0 = await N(); await pg.waitForTimeout(2000); o.c1 = await N();
  await EV15(pg, () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForTimeout(500); o.c2a = await N(); await pg.waitForTimeout(2000); o.c2 = await N();
  await EV15(pg, () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForTimeout(2000); o.c3 = await N();
}, o19);
{ const o = LD[key] || {};
  ok(o.ready && o.c1 - o.c0 >= 3 && o.c2 === o.c2a && o.c3 - o.c2 >= 2, 'perch 19 (4) at ' + sz + ': the team notes are read by one light query on a timer (every 30 s; 0.4 s here) only while Perch is on screen: none while it is hidden, again once it is back', o); }
}

/* ==================================================================================================================
   perch 19, after the review: each check below is red on the build the review read (and on perch 18) for the reason
   its line names. Made-up data only */
const TOASTLOG19 = () => { window.__toastLog = []; const rec = () => { const t = document.getElementById('toast'); if (t && !t.hidden) { const s = t.textContent, L = window.__toastLog; if (L[L.length - 1] !== s) L.push(s); } };
  new MutationObserver(rec).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] }); };
const DESK1440 = { vp: { width: 1440, height: 900 } };

/* ---- (3) a chat photo's note that meets a 503 is sent again (one note); one the database refuses is said once */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) for (const how of ['503', 'refused']) {
  const key = 'p19 chat camera ' + how + ' ' + sz;
  await RUN19(key, how === '503' ? { __chat503: 1, PERCH_Q_SCALE: 0.25 } : { __chatRefuse: true }, [TOASTLOG19], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(300);
    const fcP = pg.waitForEvent('filechooser', { timeout: 2500 }).catch(() => null);
    o.shoot = await EV15(pg, () => { const b = document.getElementById('shoot'); if (!b) return false; b.click(); return true; });
    const fc = await fcP; o.set = fc ? await fc.setFiles(JPF(3, 'chat19b.jpg')).then(() => true, () => false) : false;
    o.saved = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos' && i.row.project_id === 'a1'), null, 12000);
    o.done = how === '503' ? await WAITF(pg, () => window.__msgs.some(m => m.project_id === 'a1' && /^n\d+$/.test(String(m.photo_id || ''))), null, 12000)
      : await WAITF(pg, () => (window.__toastLog || []).some(t => /could not be added to the chat/.test(t)), null, 12000);
    await pg.waitForTimeout(1500);
    o.r = await EV15(pg, () => { const nm = window.__msgs.find(m => m.project_id === 'a1' && /^n\d+$/.test(String(m.photo_id || ''))), t = document.getElementById('toast');
      return { tries: window.__calls.inserts.filter(i => i.table === 'job_messages' && i.row.photo_id).length, notes: window.__msgs.filter(m => m.project_id === 'a1' && /^n\d+$/.test(String(m.photo_id || ''))).length,
        shown: nm ? !!document.querySelector('#chatlist .cmsg[data-mid="' + nm.id + '"] .mph img') : false, pend: document.querySelectorAll('#chatlist .cq').length, log: (window.__toastLog || []).slice(), now: t && !t.hidden ? t.textContent : '' }; });
  }, o19);
  { const o = LD[key] || {}, r = o.r || {}, log = Array.isArray(r.log) ? r.log : [];
    if (how === '503') ok(o.set && o.saved && o.done && r.tries >= 2 && r.notes === 1 && r.shown && r.pend === 0 && !log.some(t => /could not be added/.test(t)) && log.includes('Saved 1 photo.'),
      'perch 19 (3, after the review) at ' + sz + ': a chat photo whose note meets a 503 (the server busy) is not let go: the queue sends the note again and the chat holds it once ("Saved 1 photo.", never "could not be added")', { set: o.set, saved: o.saved, done: o.done, r });
    else ok(o.set && o.saved && o.done && r.tries === 1 && r.notes === 0 && r.pend === 0 && r.now === 'Saved 1 photo. It could not be added to the chat.' && log[log.length - 1] === r.now && !log.includes('Saved 1 photo.'),
      'perch 19 (3, after the review) at ' + sz + ': a chat note the database refuses (its row rule) is let go once, and the end-of-sending message says so ("Saved 1 photo. It could not be added to the chat."), not replaced a moment later by "Saved 1 photo."', { set: o.set, saved: o.saved, done: o.done, r });
  }
}

/* ---- (2) a message shows above the phone chat's typing box, never over it */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) {
  const key = 'p19 toast over box ' + sz;
  await RUN19(key, {}, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(300);
    o.tap = await CLK15(pg, '#chatlist .cmsg[data-mid]'); o.copy = await CLK15(pg, '#chatlist [data-ccopy]');
    o.shown = await WAITF(pg, () => { const t = document.getElementById('toast'); return !!t && !t.hidden; }, null, 2500);
    o.r = await EV15(pg, () => { const t = document.getElementById('toast'), f = document.getElementById('chatfoot'); if (!t || !f) return null; const a = t.getBoundingClientRect(), b = f.getBoundingClientRect();
      return { txt: t.textContent, tt: Math.round(a.top), tb: Math.round(a.bottom), ft: Math.round(b.top), fb: Math.round(b.bottom), ih: innerHeight }; });
  }, o19);
  { const o = LD[key] || {}, r = o.r || {};
    ok(o.copy && o.shown && !!o.r && r.tb <= r.ft && r.tt >= 0, 'perch 19 (2, after the review) at ' + sz + ': on a phone a message (here after Copy) shows above the chat\'s typing box, never over it', o); }
}

/* ---- (4) the Team chat count: red "1 new" while a note from someone else is not read; the number in grey once read */
for (const [sz, o19] of [SIZES19[0], SIZES19[1], ['1440x900', DESK1440]]) {
  const touch = !!o19.touch, key = 'p19 count ' + sz;
  await RUN19(key, { __staff: true }, [SEEN19], async (pg, o) => {
    const B = () => [...document.querySelectorAll('#chatcount, #app .chatn')].filter(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0; })
      .map(e => { const s = getComputedStyle(e); return (e.id ? '#' + e.id : '.chatn') + ' ' + e.textContent.trim() + ' ' + s.backgroundColor + ' ' + s.color; });
    const HAS = () => [...document.querySelectorAll('#chatcount, #app .chatn')].some(e => /\d/.test(e.textContent));
    o.open = await OPEN19(pg, 'a1'); await WAITF(pg, HAS, null, 5000); await pg.waitForTimeout(300);
    o.before = await EV15(pg, B);
    o.toChat = await CLK15(pg, touch ? '.chatrow' : '#chatBtn'); await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length > 0, null, 4000); await pg.waitForTimeout(300);
    o.back = await CLK15(pg, touch ? '.top [data-go="profile"]' : '#chat #chatClose'); await WAITF(pg, HAS, null, 4000); await pg.waitForTimeout(300);   /* perch 26b */
    o.after = await EV15(pg, B);
  }, o19);
  { const o = LD[key] || {}, b = Array.isArray(o.before) ? o.before : [], a = Array.isArray(o.after) ? o.after : [], RED = / rgb\(207, 17, 36\) rgb\(255, 255, 255\)$/, GREY = / rgb\(235, 239, 245\) rgb\(77, 90, 104\)$/;
    ok(b.length > 0 && b.every(x => RED.test(x)) && b.some(x => /^(#chatcount 1 new|\.chatn 1) /.test(x)) && o.toChat && o.back && a.length > 0 && a.every(x => GREY.test(x)) && a.some(x => /^(#chatcount|\.chatn) 2 /.test(x)),
      'perch 19 (4, after the review) at ' + sz + ': the Team chat count is red only while a note from someone else is not read ("1 new"); once the chat has been opened it is the number of notes (2) in grey', { before: b, after: a }); }
}

/* ---- (5) left open overnight: the next morning Today drops yesterday's at once and reads the new day */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 midnight ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true, __apptDay19: '2026-12-10', __now19: +new Date(2026, 11, 10, 23, 40) }, [], async (pg, o) => {
    /* the clock keeps running (a fixed clock would hold every "since" at 0) */
    await pg.clock.install({ time: new Date(2026, 11, 10, 23, 40) }); await pg.clock.resume();   /* Thursday 10 Dec 2026, 11:40 PM, this device's time */
    await pg.goto(P19); o.ready = await READY19(pg); await pg.waitForTimeout(1200);
    o.before = await EV15(pg, touch ? TODAY19 : HTODAY19);
    await pg.clock.setSystemTime(new Date(2026, 11, 11, 7, 40));   /* the next morning, and Perch comes back into view */
    await EV15(pg, () => { document.dispatchEvent(new Event('visibilitychange')); });
    await pg.waitForTimeout(1500);
    o.after = await EV15(pg, touch ? TODAY19 : HTODAY19);
  }, o19);
  { const o = LD[key] || {}, b = o.before || {}, a = o.after || {}, ids = rs => (rs || []).map(r => String(r).split(' | ')[0]).join('|');
    const okB = touch ? IDS19((b.sec || {})['Appointments today']) === 'b2|f6' && IDS19((b.sec || {})['Crew on site']) === 'c3' : ids(b.rows) === 'b2|f6';
    const okA = touch ? ((a.sec || {})['Appointments today'] || []).join(' / ') === 'none: Nothing booked today.' && ((a.sec || {})['Crew on site'] || []).join(' / ') === 'none: No crew on site yet today.' : !(a.rows || []).length && a.none === 'Nothing booked today.';
    ok(okB && okA, 'perch 19 (5, after the review) at ' + sz + ': Perch left open overnight and looked at the next morning: Today reads the new day (no appointments, no crew yet), never yesterday\'s', { before: touch ? b.sec : b.rows, after: touch ? a.sec : { rows: a.rows, none: a.none } }); }
}

/* ---- (5) a failed read of the appointments says so with Retry (never "Nothing booked today."); Retry, or the signal
   coming back, brings them */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 appts fail ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __fail: { appts: 1 } }, [], async (pg, o) => {
    await pg.goto(P19); o.ready = await READY19(pg); await pg.waitForTimeout(600);
    o.fail = await EV15(pg, touch ? TODAY19 : HTODAY19);
    if (touch) o.again = await CLK15(pg, '#home [data-retry="appts"]');
    else o.again = await EV15(pg, () => { window.dispatchEvent(new Event('online')); return true; });
    await pg.waitForTimeout(1000);
    o.back = await EV15(pg, touch ? TODAY19 : HTODAY19);
  }, o19);
  { const o = LD[key] || {}, f = o.fail || {}, b = o.back || {}, ids = rs => (rs || []).map(r => String(r).split(' | ')[0]).join('|'), FL = /^Couldn’t load today’s appointments\.\s*Retry$/;
    const fa = ((f.sec || {})['Appointments today'] || []);
    const okF = touch ? fa.length === 1 && FL.test(String(fa[0]).replace(/^fail: /, '')) && /^fail: /.test(fa[0]) : FL.test(f.fail || '') && !(f.rows || []).length && !f.none;
    const okB = touch ? IDS19((b.sec || {})['Appointments today']) === 'b2|f6' : ids(b.rows) === 'b2|f6';
    ok(okF && o.again === true && okB, 'perch 19 (5, after the review) at ' + sz + ': when the appointments cannot be read Today says "Couldn’t load today’s appointments." with Retry (never "Nothing booked today."); ' + (touch ? 'Retry' : 'the signal coming back') + ' brings them', { fail: touch ? f.sec : { fail: f.fail, none: f.none, rows: f.rows }, again: o.again, back: touch ? b.sec : b.rows }); }
}

/* ---- (5) a camera photo taken now on a Scheduled job (s9: its last camera photo is 3 days old) puts the crew on site */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) {
  const key = 'p19 crew photo ' + sz;
  await RUN19(key, { __fresh19: true, __site19: true }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 's9'); await pg.waitForTimeout(300);
    const fcP = pg.waitForEvent('filechooser', { timeout: 2500 }).catch(() => null);
    o.shoot = await EV15(pg, () => { const b = document.getElementById('shoot'); if (!b) return false; b.click(); return true; });
    const fc = await fcP; o.set = fc ? await fc.setFiles(JPF(3, 'site19.jpg')).then(() => true, () => false) : false;
    o.saved = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos' && i.row.project_id === 's9'), null, 12000);
    o.src = await EV15(pg, () => ((window.__calls.inserts.find(i => i.table === 'project_photos' && i.row.project_id === 's9') || {}).row || {}).source || '');
    await pg.waitForTimeout(1500);
    o.home = await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home [data-hview]'), null, 3000); await pg.waitForTimeout(400);
    o.today = await EV15(pg, TODAY19);
  }, o19);
  { const o = LD[key] || {}, cr = ((o.today || {}).sec || {})['Crew on site'] || [], s9 = cr.find(x => /^s9 /.test(x)) || '';
    ok(o.set && o.saved && o.src === 'camera' && o.home && /1 photo today/.test(s9) && cr.some(x => /^c3 /.test(x)), 'perch 19 (5, after the review) at ' + sz + ': a camera photo taken now on a Scheduled job puts it under Crew on site at once, with "1 photo today" (not only after a reload)', { src: o.src, crew: cr }); }
}

/* ---- (1) the chat read has a time limit (a read that hangs is tried again soon); the signal coming back reads at once */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 chat hang ' + sz, key2 = 'p19 chat online ' + sz;
  await RUN19(key, { __hang: { chat: 60000 }, PERCH_LOAD_MS: 1500, PERCH_CHAT_RT: 1 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await CLK15(pg, touch ? '.chatrow' : '#chatBtn');   /* perch 26b */
    const t0 = Date.now(); o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .cwarn'), null, 9000); o.ms = Date.now() - t0;
  }, o19);
  await RUN19(key2, { __fail: { chat: 9 }, PERCH_CHAT_RT: 20 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await CLK15(pg, touch ? '.chatrow' : '#chatBtn');   /* perch 26b */
    o.warn = await WAITF(pg, () => !!document.querySelector('#chatlist .cwarn'), null, 5000); await pg.waitForTimeout(500);
    await EV15(pg, () => { window.__fail.chat = 0; window.dispatchEvent(new Event('online')); });
    const t0 = Date.now(); o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .cwarn'), null, 4000); o.ms = Date.now() - t0;
  }, o19);
  { const o = LD[key] || {}, o2 = LD[key2] || {};
    ok(o.open && o.back, 'perch 19 (1, after the review) at ' + sz + ': a chat read that never answers counts as failed after the usual wait and is read again by itself, so the notes come in seconds (not at the next 30 s poll)', o);
    ok(o2.open && o2.warn && o2.back, 'perch 19 (1, after the review) at ' + sz + ': with the chat failing and its next try far off, the signal coming back reads it at once', o2); }
}

/* ---- (5) for Theo, two people's bookings on the same client at the same time both show */
await RUN19('p19 two bookings', { __fresh19: true, __appts19: true, __apptsTwo19: true, __staff: true }, [], async (pg, o) => {
  await pg.goto(P19 + '?wide=1'); o.ready = await READY19(pg); await pg.waitForTimeout(600); o.today = await EV15(pg, TODAY19);
}, PHONE19);
{ const o = LD['p19 two bookings'] || {}, ap = ((o.today || {}).sec || {})['Appointments today'] || [];
  ok(IDS19(ap) === 'b2|b2|a1|f6' && /Robin Sample/.test(ap[0] + ap[1]) && /Casey Testcrew/.test(ap[0] + ap[1]), 'perch 19 (5, after the review): for Theo, two people\'s bookings on the same client at the same time both show, each naming who booked it', ap); }

/* ---- (4) a read of the newest team notes that comes back full: a count that may be higher says "N+" */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 many notes ' + sz;
  await RUN19(key, { __manyNotes19: true, PERCH_FEED_N: 3, __staff: true }, [SEEN19], async (pg, o) => {
    await pg.goto(P19); o.ready = await READY19(pg);
    await WAITF(pg, () => !!document.querySelector('.nnew:not([hidden]), #side .mrow[data-go="messages"] .n'), null, 4000);
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.n = await EV15(pg, () => ((document.querySelector('#drawer .mrow[data-go="messages"] .n, #side .mrow[data-go="messages"] .n') || {}).textContent || ''));
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.toList = await NAV19(pg, 'list'); await WAITF(pg, () => !!document.querySelector('[data-nnew="a1"]:not([hidden])'), null, 4000);
    o.a1 = await EV15(pg, () => [...document.querySelectorAll('[data-nnew="a1"]:not([hidden])')].map(e => e.textContent.trim()).join(','));
  }, o19);
  { const o = LD[key] || {};
    ok(o.n === '3+' && /^3\+ new(,3\+ new)*$/.test(o.a1 || ''), 'perch 19 (4, after the review) at ' + sz + ': when the read of the newest team notes comes back full, a client with more unread notes than it holds says "3+ new", and Messages "3+"', o); }
}

/* ---- (1) the table not there, as the API says it (PGRST205): "Chat is not switched on yet." and no retrying */
await RUN19('p19 no table 205', { __noChat205: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(1500);
  o.t = await TXT19(pg, '#chatlist'); o.warn = await EV15(pg, () => !!document.querySelector('#chatlist .cwarn, #chatlist .lfail'));
}, PHONE19);
{ const o = LD['p19 no table 205'] || {};
  ok(o.t === 'Chat is not switched on yet.' && o.warn === false, 'perch 19 (1, after the review): a chat table the API cannot find (PGRST205) says "Chat is not switched on yet." and is not retried', o); }

/* ---- (6) To OK: the "Coming soon" line is a Preview for Theo and Joan only */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const key = 'p19 to ok ' + sz;
  await RUN19(key, {}, [], async (pg, o) => {
    await pg.goto(P19); await READY19(pg); o.rep1 = await NAV19(pg, 'took'); await WAITF(pg, () => !!document.querySelector('.took'), null, 4000); await pg.waitForTimeout(300);
    o.rep = await EV15(pg, () => ({ later: document.querySelectorAll('.oklater').length, cs: /Coming soon/.test((document.getElementById('app') || {}).innerText || '') }));
    await pg.goto(P19 + '?wide=1'); await READY19(pg); o.pv = await WAITF(pg, () => !!window.Perch.state.pv, null, 4000);
    o.theo1 = await NAV19(pg, 'took'); await WAITF(pg, () => !!document.querySelector('.took .oklater'), null, 4000);
    o.theo = await EV15(pg, () => [...document.querySelectorAll('.oklater')].map(e => e.textContent.trim() + ' ' + getComputedStyle(e, '::after').content));
  }, o19);
  { const o = LD[key] || {}, r = o.rep || {}, t = Array.isArray(o.theo) ? o.theo : [];
    ok(o.rep1 && r.later === 0 && r.cs === false && o.pv && t.length === 1 && /^Coming soon: spoken notes and AI guesses to OK\. "Preview"$/.test(t[0]), 'perch 19 (6, after the review) at ' + sz + ': To OK\'s "Coming soon: spoken notes and AI guesses" line is not shown to a rep; Theo sees it tagged "Preview"', o); }
}


/* ==================================================================================================================
   perch 20, handling photos: each check below is red on perch 19 for the reason its line names. The gate's own made-up
   clients, photos, streets, Google answers and CompanyCam rows only; nothing leaves this machine ---- */
const P20 = pathToFileURL(file).href;
const RUN20 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p20 ' + key); await T('perch 20: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 20: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const { createHash } = await import('crypto');
/* a made-up photo as a real JPEG file with a camera block (APP1 "Exif") right after its start, as a phone writes one */
const JPG20B = (() => { const b = Buffer.from(JP15[0] || '', 'base64'); if (b.length < 4) return Buffer.alloc(0);
  const body = Buffer.concat([Buffer.from([0x45, 0x78, 0x69, 0x66, 0, 0]), Buffer.from([0x4D, 0x4D, 0, 0x2A, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0])]), n = body.length + 2;
  return Buffer.concat([b.slice(0, 2), Buffer.from([0xFF, 0xE1, n >> 8, n & 255]), body, b.slice(2)]); })();
const SHA20 = createHash('sha256').update(JPG20B).digest('hex');
const IMG20 = { __jpg20: 'data:image/jpeg;base64,' + JPG20B.toString('base64'), __sha20: SHA20 };
/* the phone's share sheet and the computer's downloads, read back: each file's name, type, size, whether it is a JPEG and
   still has a camera block, its size in pixels, a text file's words; and every line drawn on a canvas */
const SHARE20 = () => { window.__sh20 = []; window.__dl20 = []; window.__ft20 = []; window.__an20 = [];
  const look = async (f) => { const b = new Uint8Array(await f.arrayBuffer()); let app1 = false, i = 2; while (i + 4 <= b.length && b[i] === 0xFF) { const m = b[i + 1]; if (m === 0xE1) { app1 = true; break; } if (m === 0xDA) break; i += 2 + ((b[i + 2] << 8) | b[i + 3]); }
    let w = 0, h = 0; try { const bm = await createImageBitmap(f); w = bm.width; h = bm.height; } catch (e) {}
    return { name: f.name, type: f.type, size: f.size, jpeg: b[0] === 0xFF && b[1] === 0xD8, app1, w, h, text: /^text\//.test(f.type) ? await f.text() : '' }; };
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => !!(d && d.files && d.files.length) });
  Object.defineProperty(navigator, 'share', { configurable: true, value: (d) => { const p = Promise.all(((d && d.files) || []).map(look)).then(a => { window.__sh20.push(a); }); window.__an20.push(p); return p.then(() => undefined); } });
  const c0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { const name = this.download; window.__an20.push(fetch(this.href).then(r => r.blob()).then(b => look(new File([b], name, { type: b.type }))).then(x => { window.__dl20.push(x); })); return; } return c0.apply(this, arguments); };
  const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t) { window.__ft20.push(String(t)); return ft.apply(this, arguments); }; };
/* Perch's own CompanyCam route (and the old one) as made-up answers: every ask kept (where, its sign-in, what) */
const CCF20 = () => { const f0 = window.fetch; window.__ccAsk = [];
  const J = (st, o) => Promise.resolve(new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json' } }));
  const IMG = (k, w, h) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" fill="#c9d3dc"/><path d="M0 ' + Math.round(h * 0.7) + 'L' + Math.round(w / 2) + ' ' + Math.round(h * 0.3) + 'L' + w + ' ' + Math.round(h * 0.7) + 'V' + h + 'H0Z" fill="#6b7885"/><text x="20" y="60" font-size="36" font-family="sans-serif" fill="#142334">Sample CompanyCam ' + k + '</text></svg>');
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (/\/api\/perch-cc$/.test(s) || /\/api\/companycam-job$/.test(s)) { const h = (o && o.headers) || {}; let body = null; try { body = JSON.parse((o && o.body) || 'null'); } catch (e) {}
      if (body && body.counts) return J(200, { ok: true, counts: {} });   /* perch 36: the list's count ask is not one of the job's asks */
      window.__ccAsk.push({ url: s.replace(/^.*\/api\//, '/api/'), auth: h.Authorization || h.authorization || '', body });
      const m = window.__ccMode || 'ok';
      if (/companycam-job$/.test(s)) return J(200, { photos: [{ id: 'ccp3', thumb: IMG(3, 320, 240), full: IMG(3, 1200, 900), at: '2025-03-02T15:00:00Z' }] });
      if (m === 'refuse') return J(403, { error: 'Cardinal staff only' });
      if (m === 'fail') return J(502, { error: 'Could not read the CompanyCam photos' });
      if (m === 'unauth') return J(401, { error: 'Invalid session' });
      if (body && body.list) return J(200, { ok: true, next: null, jobs: (body.q && !/sample/i.test(body.q)) ? [] : [{ id: 'j1', name: '', address: '12 Sample St, Testville, OH 45000', at: '2025-05-01T12:00:00Z', photos: 2 }, { id: 'j2', name: '', address: '40 Sample Rd, Testville, OH 45000', at: '2024-03-01T12:00:00Z', photos: 1 }] });   /* perch 30 */
      if (m === 'pinnone' && body && body.install_id != null) return J(200, { ok: true, linked: false, several: 0, photos: [], missing: [] });
      if (m === 'nojob' || m === 'several') return J(200, { ok: true, linked: false, several: m === 'several' ? 2 : 0, photos: [], missing: [] });
      const ph = [{ id: 'ccp1', at: '2025-05-02T15:00:00Z', caption: 'Sample caption', by: 'Sample Person', thumb: IMG(1, 320, 240), full: IMG(1, 1200, 900) }, { id: 'ccp2', at: '2025-04-02T15:00:00Z', caption: '', by: 'Sample Person', thumb: IMG(2, 320, 240), full: IMG(2, 1200, 900) }];
      return J(200, m === 'missing' ? { ok: true, linked: true, photos: ph.slice(0, 1), missing: [{ id: 'ccp3', at: '2025-03-02T15:00:00Z', caption: '', by: 'Sample Person' }] } : { ok: true, linked: true, photos: ph, missing: [] }); }
    return f0.apply(this, arguments); }; };
const SELST20 = () => { const b = document.getElementById('selbar'); return { bar: !!b, n: ((document.getElementById('selN') || {}).textContent || '').trim(), picked: [...document.querySelectorAll('#app .ph.picked')].map(t => t.getAttribute('data-ph') || t.getAttribute('data-rec')), pressed: document.querySelectorAll('#app .ph[aria-pressed="true"]').length, btn: ((document.getElementById('selBtn') || {}).textContent || '').trim(), viewer: !!document.getElementById('viewer'), acts: b ? [...b.querySelectorAll('.selacts button')].map(x => x.id + (x.disabled ? ':off' : '')).join('|') : '', words: b ? b.innerText.replace(/\s+/g, ' ').trim() : '' }; };
const GALN20 = (pg, n) => WAITF(pg, (k) => document.querySelectorAll('#gal .ph[data-ph]').length >= k, n || 3, 6000);
const VOPEN20 = async (pg, id) => { await CLK15(pg, '#gal .ph[data-ph="' + id + '"]'); return WAITF(pg, (i) => { const v = document.getElementById('viewer'); return !!v && v.dataset.ph === i; }, id, 4000); };
const FIX20 = () => { const p = document.getElementById('vPanel'); return p ? { mode: p.getAttribute('data-mode'), h3: ((p.querySelector('h3') || {}).textContent || ''), rows: [...p.querySelectorAll('[data-fx], [data-mv]')].filter(b => !b.matches('.iconbtn')).map(b => (b.hasAttribute('data-mv') ? 'mv:' + b.getAttribute('data-mv') : b.getAttribute('data-fx')) + (b.hasAttribute('data-k') ? ':' + b.getAttribute('data-k') + (b.getAttribute('aria-pressed') === 'true' ? '*' : '') : '')).join('|'), text: p.innerText.replace(/\s+/g, ' ').trim(), err: ((document.getElementById('fxErr') || {}).textContent || '') } : null; };
const MORE20 = async (pg) => { await CLK15(pg, '#vMore'); return WAITF(pg, () => !!document.getElementById('vPanel'), null, 2500); };
const UPD20 = () => window.__calls.updates.filter(u => u.table === 'project_photos').map(u => ({ patch: u.patch, filters: u.filters, sel: u.sel }));
const TOAST20 = (pg) => EV15(pg, () => ((document.getElementById('toast') || {}).textContent || '').trim());

/* ---- 1. select several: Select (a client's photos and Recents), a long press on a touch screen, a ctrl / shift click at
   a computer; a bar with the count; Cancel ---- */
await RUN20('select, phone', IMG20, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  o.btn = await CLK15(pg, '#selBtn'); await pg.waitForTimeout(150); o.s0 = await EV15(pg, SELST20);
  for (const i of [0, 1, 2]) await CLK15(pg, '#gal .ph[data-ph] >> nth=' + i);
  await pg.waitForTimeout(150); o.s1 = await EV15(pg, SELST20);
  await CLK15(pg, '#gal .ph[data-ph] >> nth=1'); await pg.waitForTimeout(120); o.s2 = await EV15(pg, SELST20);
  await CLK15(pg, '#selX'); await pg.waitForTimeout(150); o.s3 = await EV15(pg, SELST20);
  await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length >= 2, null, 6000);
  o.rbtn = await CLK15(pg, '#selBtn'); await CLK15(pg, '#rec .ph[data-rec] >> nth=0'); await CLK15(pg, '#rec .ph[data-rec] >> nth=1'); await pg.waitForTimeout(150); o.r1 = await EV15(pg, SELST20);
}, PHONE19);
{ const o = LD['select, phone'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {}, r1 = o.r1 || {};
  ok(o.open && o.btn && s0.bar && s0.n === 'Tap photos to pick them' && s0.btn === 'Done' && /selShare:off/.test(s0.acts || '') && s1.n === '3 selected' && (s1.picked || []).join() === 'p0,p1,p2' && s1.pressed === 3 && !s1.viewer && /^selShare\|selStamp/.test(s1.acts || '') && /Share clean/.test(s1.words || '') && /Share stamped/.test(s1.words || '') && s2.n === '2 selected' && (s2.picked || []).join() === 'p0,p2',
    'perch 20 (1): on a phone, Select by a client\'s photos starts picking: a bar counts them ("3 selected") and offers Share clean and Share stamped; a tap picks or unpicks a photo (it does not open it)', { s0, s1, s2 });
  ok(o.btn && !s3.bar && (s3.picked || ['x']).length === 0 && s3.btn === 'Select', 'perch 20 (1): Cancel leaves picking: the bar goes and no photo stays picked', s3);
  ok(o.rbtn && r1.n === '2 selected' && (r1.picked || []).length === 2 && !r1.viewer, 'perch 20 (1): Recents has Select too, and a tap there picks a photo', r1); }

const LP20 = (pg, sel, i) => EV15(pg, async ([s, k]) => { const t = document.querySelectorAll(s)[k]; if (!t) return 'none'; const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  await new Promise(z => setTimeout(z, 650));
  t.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); return 'ok'; }, [sel, i]);
for (const [sz, o20] of [['390x844', PHONE19], ['iPad 1194x834', IPAD17]]) {
  const key = 'long press ' + sz;
  await RUN20(key, IMG20, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
    o.lp1 = await LP20(pg, '#gal .ph[data-ph]', 0); await pg.waitForTimeout(150); o.s1 = await EV15(pg, SELST20);
    o.lp2 = await LP20(pg, '#gal .ph[data-ph]', 2); await pg.waitForTimeout(150); o.s2 = await EV15(pg, SELST20);
  }, o20);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {};
    ok(o.open && s1.bar && s1.n === '1 selected' && (s1.picked || []).join() === 'p0' && !s1.viewer && s2.n === '2 selected' && (s2.picked || []).join() === 'p0,p2' && !s2.viewer, 'perch 20 (1) at ' + sz + ': a long press on a photo starts picking with that photo (it does not open it), and another long press adds one', { s1, s2 }); }
}
/* after the review: the bar appears under the finger during a long press; the click the finger leaves when it lifts lands
   on the bar (Cancel or Share) and must do nothing; the next tap works as usual */
const LPBAR20 = (pg, sel, i, tgt) => EV15(pg, async ([s, k, tg]) => { const t = document.querySelectorAll(s)[k]; if (!t) return 'none'; const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  await new Promise(z => setTimeout(z, 650)); const b = document.querySelector(tg); if (!b) return 'nobar';
  b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  await new Promise(z => setTimeout(z, 40));
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); return 'ok'; }, [sel, i, tgt]);
for (const tg of ['#selX', '#selShare']) {
  const key = 'long press, lifted on the bar ' + tg;
  await RUN20(key, IMG20, [SHARE20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
    o.lp = await LPBAR20(pg, '#gal .ph[data-ph]', 0, tg); await pg.waitForTimeout(700); o.s1 = await EV15(pg, SELST20); o.t1 = await TOAST20(pg); o.sh = await EV15(pg, () => window.__sh20.length + window.__dl20.length);
    await CLK15(pg, '#gal .ph[data-ph] >> nth=1'); await pg.waitForTimeout(150); o.s2 = await EV15(pg, SELST20);
  }, PHONE19);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {};
    ok(o.open && o.lp === 'ok' && s1.bar && s1.n === '1 selected' && (s1.picked || []).join() === 'p0' && o.sh === 0 && !/share|saved/i.test(o.t1 || '') && s2.n === '2 selected' && (s2.picked || []).join() === 'p0,p1',
      'perch 20 (1), after the review: when the finger of a long press lifts on the new bar (' + (tg === '#selX' ? 'Cancel' : 'Share clean') + '), that lift does nothing (picking stays, nothing is shared); the next tap picks as usual', { s1, s2, t1: o.t1, sh: o.sh }); }
}
for (const [sz, vp] of [['1720x1000', DESK], ['3440x1440', WIDE]]) {
  const key = 'ctrl and shift click ' + sz;
  await RUN20(key, IMG20, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg, 5);
    await pg.click('#gal .ph[data-ph] >> nth=1', { modifiers: ['Control'], timeout: 2500 }).catch(() => {}); await pg.waitForTimeout(150); o.s1 = await EV15(pg, SELST20);
    await pg.click('#gal .ph[data-ph] >> nth=4', { modifiers: ['Shift'], timeout: 2500 }).catch(() => {}); await pg.waitForTimeout(150); o.s2 = await EV15(pg, SELST20);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.s3 = await EV15(pg, SELST20);
    o.btn = await EV15(pg, () => { const b = document.getElementById('selBtn'); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width) }; });
  }, { vp });
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {};
    ok(o.open && s1.bar && s1.n === '1 selected' && (s1.picked || []).join() === 'p1' && !s1.viewer && s2.n === '4 selected' && (s2.picked || []).join() === 'p1,p2,p3,p4' && !s2.viewer && /Download clean/.test(s2.words || '') && /Download stamped/.test(s2.words || '') && !s3.bar && !(s3.picked || ['x']).length && !!o.btn && o.btn.t === 'Select' && o.btn.h >= 44,
      'perch 20 (1) at ' + sz + ': at a computer a ctrl-click starts picking with that photo, a shift-click picks the run between, the bar offers Download clean and Download stamped, Esc leaves picking; Select is there too', { s1, s2, s3, btn: o.btn }); }
}

/* ---- 1. Share clean, Share stamped, Save originals ---- */
await RUN20('share, phone', IMG20, [SHARE20], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  await CLK15(pg, '#selBtn'); for (const i of [0, 1, 2]) await CLK15(pg, '#gal .ph[data-ph] >> nth=' + i);
  o.ft0 = await EV15(pg, () => window.__ft20.length);
  o.clean = await CLK15(pg, '#selShare'); await WAITF(pg, () => window.__sh20.length >= 1, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.c = await EV15(pg, () => ({ files: window.__sh20[0] || [], ft: window.__ft20.length }));
  await CLK15(pg, '#selX'); await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p0"]'); await CLK15(pg, '#gal .ph[data-ph="p1"]');
  o.stamp = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__sh20.length >= 2, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.s = await EV15(pg, () => ({ files: window.__sh20[1] || [], texts: window.__ft20.slice() }));
}, PHONE19);
{ const o = LD['share, phone'] || {}, c = o.c || {}, cf = c.files || [], sf = (o.s || {}).files || [], tx = ((o.s || {}).texts || []).join(' | ');
  ok(JPG20B.includes(Buffer.from([0xFF, 0xE1])) && o.clean && cf.length === 3 && cf.every(f => f.jpeg && f.type === 'image/jpeg' && !f.app1 && f.w === 640 && f.h === 480) && new Set(cf.map(f => f.name)).size === 3 && c.ft === o.ft0,
    'perch 20 (1): Share clean sends the picked photos to the phone\'s share sheet, each redrawn as a JPEG with no camera or location block (the originals have one) and nothing drawn on it', c);
  ok(o.stamp && sf.length === 2 && sf.every(f => f.jpeg && !f.app1 && f.w === 640 && f.h > 520) && tx.includes('Original fingerprint ' + SHA20.slice(0, 12)) && !tx.includes(SHA20.slice(0, 13)) && /No proof stamp/.test(tx) && /Taken /.test(tx) && /Place: 39\.8800 N, 84\.2000 W, within 6 m/.test(tx) && !/Place: 1 Alder Way/.test(tx) && /Place: no location/.test(tx) && /By /.test(tx) && /Facing NE/.test(tx),
    'perch 20 (1): Share stamped redraws each photo with a band under it (the photo itself is not covered): when it was taken, the place the phone measured and how close (or "no location"; after the review: no street named when the client has no map point to compare it with), who took it, the facing, and "Original fingerprint" with the first 12 characters of its SHA-256; a photo with no Perch stamp says "No proof stamp"', { files: sf, texts: tx.slice(0, 700) }); }

/* after the review: the band names the client's street only when the photo's point is at the house (150 m from the
   client's map point); farther, it says how far from it; the measured point is always there */
const ALDERPT20 = () => { try { localStorage.setItem('pgeo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.8801, lng: -84.2002, place_id: 'test', at: Date.now() })); } catch (e) {} };
await RUN20('stamp place', IMG20, [SHARE20, ALDERPT20], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]');
  o.s1 = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__sh20.length >= 1, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.near = await EV15(pg, () => window.__ft20.join(' ')); const n0 = await EV15(pg, () => window.__ft20.length);
  await EV15(pg, () => { localStorage.setItem('pgeo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.85, lng: -84.2, place_id: 'test', at: Date.now() })); });
  o.s2 = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__sh20.length >= 2, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.far = await EV15(pg, (n) => window.__ft20.slice(n).join(' '), n0);
}, PHONE19);
{ const o = LD['stamp place'] || {}, nr = String(o.near || ''), fr = String(o.far || '');
  ok(o.s1 && /Place: 1 Alder Way, Dayton \(39\.8800 N, 84\.2000 W, within 6 m\)/.test(nr) && o.s2 && /Place: 39\.8800 N, 84\.2000 W, within 6 m · 2\.1 mi from 1 Alder Way, Dayton/.test(fr) && !/Place: 1 Alder Way/.test(fr),
    'perch 20 (1), after the review: the stamp names the client\'s street only when the photo was taken at the house (within 150 m of the client\'s map point), with the measured point; a photo taken miles away gets its point and how far it was from that street, never the street as its place', { near: nr.slice(0, 300), far: fr.slice(0, 300) }); }

await RUN20('download, computer', IMG20, [SHARE20], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  await pg.click('#gal .ph[data-ph="p1"]', { modifiers: ['Control'], timeout: 2500 }).catch(() => {}); await pg.click('#gal .ph[data-ph="p2"]', { modifiers: ['Control'], timeout: 2500 }).catch(() => {}); await pg.waitForTimeout(150);
  o.go = await CLK15(pg, '#selShare'); await WAITF(pg, () => window.__dl20.length >= 2, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.d = await EV15(pg, () => ({ dl: window.__dl20.slice(), sh: window.__sh20.length }));
  o.go2 = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__dl20.length >= 4, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.d2 = await EV15(pg, () => window.__dl20.slice(2));
}, { vp: DESK });
{ const o = LD['download, computer'] || {}, d = (o.d || {}).dl || [], d2 = Array.isArray(o.d2) ? o.d2 : [];
  ok(o.go && d.length === 2 && d.map(f => f.name).sort().join() === 'cardinal-photo-1.jpg,cardinal-photo-2.jpg' && d.every(f => f.jpeg && !f.app1) && (o.d || {}).sh === 0 && d2.length === 2 && d2.every(f => /-stamped\.jpg$/.test(f.name) && f.jpeg && f.h > 520),
    'perch 20 (1): at a computer the same buttons download the files instead: clean ones with no camera block, stamped ones with the band (no share sheet)', { d, d2 }); }

await RUN20('save originals', Object.assign({ __orig20: true }, IMG20), [SHARE20], async (pg, o) => {
  o.open = await OPEN19(pg, 'c3'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="c0"]'); await pg.waitForTimeout(150); o.crew = await EV15(pg, SELST20);
  o.open2 = await OPEN19(pg, 'a1'); await GALN20(pg);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]'); await CLK15(pg, '#gal .ph[data-ph="p2"]'); await CLK15(pg, '#gal .ph[data-ph="p3"]'); await pg.waitForTimeout(150); o.own = await EV15(pg, SELST20);
  o.go = await CLK15(pg, '#selOrig'); await WAITF(pg, () => window.__dl20.length >= 4, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1)); o.dl = await EV15(pg, () => window.__dl20.slice()); o.toast = await TOAST20(pg);
  o.open3 = await OPEN19(pg, 'c3', 'wide'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="c0"]'); await pg.waitForTimeout(150); o.office = await EV15(pg, SELST20);
}, PHONE19);
{ const o = LD['save originals'] || {}, dl = Array.isArray(o.dl) ? o.dl : [], fp = (dl.find(f => f.name === 'fingerprints.txt') || {}).text || '', o1 = dl.find(f => f.name === 'original-1.jpg') || {};
  ok(o.open && (o.crew || {}).n === '1 selected' && !/selOrig/.test((o.crew || {}).acts || 'selOrig') && /selOrig/.test((o.own || {}).acts || '') && /selOrig/.test((o.office || {}).acts || ''), 'perch 20 (1): Save originals is offered only for one\'s own photos and to the office and production: a rep picking a photo the crew took gets no Save originals; the rep\'s own, and the office on the crew\'s photo, get it', { crew: o.crew, own: o.own, office: o.office });
  ok(o.go && dl.map(f => f.name).sort().join() === 'copy-3.jpg,fingerprints.txt,original-1.jpg,original-2.jpg' && o1.app1 === true && fp.includes('original-1.jpg  ' + SHA20 + '  matches the saved fingerprint') && /original-2\.jpg  [0-9a-f]{64}  DIFFERS from the saved fingerprint/.test(fp) && /copy-3\.jpg  [0-9a-f]{64}  no original kept: this is the stored copy/.test(fp) && /1 had no original kept/.test(o.toast || ''),
    'perch 20 (1): Save originals saves the files as they were kept (the camera block still in) and fingerprints.txt with each file\'s SHA-256 and whether it matches the fingerprint saved when it was taken; after the review: a photo with no original kept is saved as its stored copy, named copy-N, and the text file and the message say so', { names: dl.map(f => f.name), app1: o1.app1, fp: fp.slice(0, 500), toast: o.toast }); }

/* ---- 2. fix a photo from the viewer's menu ---- */
await RUN20('fix, caption', { __keep20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  o.v = await VOPEN20(pg, 'p1'); o.more = await MORE20(pg); o.m0 = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500);
  await pg.fill('#fxCap', 'Test caption twenty').catch(() => {}); await CLK15(pg, '#vPanel [data-fx="capgo"]');
  await WAITF(pg, () => !document.getElementById('vPanel'), null, 4000); await pg.waitForTimeout(200);
  o.upd = await EV15(pg, UPD20); o.cap = await TXT19(pg, '#viewer .cap'); o.toast = await TOAST20(pg);
  await pg.reload(); await READY19(pg); await GALN20(pg); await VOPEN20(pg, 'p1'); o.cap2 = await TXT19(pg, '#viewer .cap');
}, PHONE19);
await RUN20('fix, caption fails', { __photoUpdFail: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg);
  await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500);
  await pg.fill('#fxCap', 'Test caption lost').catch(() => {}); await CLK15(pg, '#vPanel [data-fx="capgo"]'); await pg.waitForTimeout(500);
  o.f = await EV15(pg, FIX20); o.ph = await EV15(pg, () => (window.Perch.state.photos.find(x => x.id === 'p1') || {}).caption || null); o.upd = await EV15(pg, UPD20);
}, PHONE19);
{ const o = LD['fix, caption'] || {}, u = (o.upd || [])[0] || {}, m0 = o.m0 || {}, f = (LD['fix, caption fails'] || {}).f || {}, fo = LD['fix, caption fails'] || {};
  ok(o.v && o.more && m0.h3 === 'Fix this photo' && /^cap\|tag$/.test(m0.rows || ''), 'perch 20 (2): the viewer\'s menu (the "..." button) opens Fix this photo: Edit caption, Tag a shot or Before / Build / After (after the review: a rep is not offered Move to another client, see below)', m0);
  ok((o.upd || []).length === 1 && JSON.stringify(u.patch) === '{"caption":"Test caption twenty"}' && JSON.stringify(u.filters) === '[["id","p1"]]' && u.sel === 'id' && o.cap === 'Test caption twenty' && o.cap2 === 'Test caption twenty' && /Caption saved/.test(o.toast || ''), 'perch 20 (2): a new caption saves that one column of that photo (read back), shows at once and is still there after a reload', { upd: o.upd, cap: o.cap, cap2: o.cap2, toast: o.toast });
  ok(fo.open && (fo.upd || []).length === 1 && f.mode === 'cap' && /Couldn’t save the caption, so it is still the old one/.test(f.err || '') && fo.ph === null, 'perch 20 (2): a caption that could not be saved says so and keeps the old one', { f, ph: fo.ph }); }
/* after the review: Enter pressed again (or Save tapped) while the caption is saving sends nothing more */
await RUN20('fix, caption Enter twice', { __updMs: 900 }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg);
  await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500);
  await pg.fill('#fxCap', 'Test caption once').catch(() => {});
  await EV15(pg, () => { const i = document.getElementById('fxCap'); for (let k = 0; k < 2; k++) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); const b = document.querySelector('[data-fx="capgo"]'); if (b) b.click(); });
  await pg.waitForTimeout(1600); o.upd = await EV15(pg, UPD20); o.cap = await TXT19(pg, '#viewer .cap');
}, PHONE19);
{ const o = LD['fix, caption Enter twice'] || {};
  ok(o.open && (o.upd || []).length === 1 && o.cap === 'Test caption once', 'perch 20 (2), after the review: Enter pressed twice and Save tapped while a caption is saving send it once', { upd: o.upd, cap: o.cap }); }

await RUN20('fix, move', { __keep20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1', 'wide'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg); o.m0 = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="move"]'); await WAITF(pg, () => !!document.getElementById('fxQ'), null, 2500); await pg.fill('#fxQ', 'Cedar').catch(() => {}); await pg.waitForTimeout(150);
  o.list = await EV15(pg, FIX20); await CLK15(pg, '#vPanel [data-mv="c3"]'); await pg.waitForTimeout(120); o.conf = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="mvgo"]'); await WAITF(pg, () => !document.getElementById('viewer'), null, 4000); await pg.waitForTimeout(200);
  o.upd = await EV15(pg, UPD20); o.toast = await TOAST20(pg); o.gone = await EV15(pg, () => !document.querySelector('#gal .ph[data-ph="p1"]') && !window.Perch.state.photos.some(x => x.id === 'p1'));
  await OPEN19(pg, 'c3', 'wide'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000); o.inC3 = await EV15(pg, () => !!document.querySelector('#gal .ph[data-ph="p1"]'));
  await OPEN19(pg, 'a1', 'wide'); await GALN20(pg); o.inA1 = await EV15(pg, () => !!document.querySelector('#gal .ph[data-ph="p1"]'));
  /* a rep (the sales rep who can see both clients) is not offered it */
  await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p2'); await MORE20(pg); o.rep = await EV15(pg, FIX20);
}, PHONE19);
{ const o = LD['fix, move'] || {}, u = (o.upd || [])[0] || {};
  ok(o.open && /^cap\|move\|tag$/.test((o.m0 || {}).rows || '') && /^cap\|tag$/.test((o.rep || {}).rows || '') && !/Move to another client/.test((o.rep || {}).text || 'Move to another client'),
    'perch 20 (2), after the review: Move to another client is offered only to Theo, Joan and Curtis (the photo\'s files stay in the first client\'s folder, which only they can open in the photo store); a rep is not offered it', { office: o.m0, rep: o.rep });
  ok(o.open && /^mv:c3$/.test((o.list || {}).rows || '') && /Move this photo from Test Alder to Test Cedar\?/.test((o.conf || {}).text || ''), 'perch 20 (2): Move to another client finds the client by name or street, and asks with both names ("Move this photo from <one> to <other>?")', { list: o.list, conf: o.conf });
  ok((o.upd || []).length === 1 && JSON.stringify(u.patch) === '{"project_id":"c3"}' && JSON.stringify(u.filters) === '[["id","p1"]]' && o.gone === true && /Moved to Test Cedar/.test(o.toast || '') && o.inC3 === true && o.inA1 === false, 'perch 20 (2): the move changes only project_photos.project_id (the files stay where they are): the photo leaves this client at once and is with the other after a reload', { upd: o.upd, gone: o.gone, inC3: o.inC3, inA1: o.inA1, toast: o.toast }); }

await RUN20('fix, tags', { __keep20: true, __a1s19: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg);
  await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(120); o.t0 = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="shot"][data-k="roofing.ridge"]'); await WAITF(pg, () => !document.getElementById('vPanel'), null, 4000); await pg.waitForTimeout(150);
  o.cap = await TXT19(pg, '#viewer .cap');
  await MORE20(pg); await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(100); await CLK15(pg, '#vPanel [data-fx="mark"][data-k="after"]'); await WAITF(pg, () => !document.getElementById('vPanel'), null, 4000);
  o.upd = await EV15(pg, UPD20);
  await pg.reload(); await READY19(pg); await GALN20(pg); await pg.waitForTimeout(300);
  o.bar = await TXT19(pg, '.smiss'); await VOPEN20(pg, 'p1'); await MORE20(pg); await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(100); o.t1 = await EV15(pg, FIX20);
}, PHONE19);
{ const o = LD['fix, tags'] || {}, up = o.upd || [], t0 = (o.t0 || {}).rows || '', t1 = (o.t1 || {}).rows || '';
  ok(/mark:before\|mark:build\|mark:after\|mark:\*?\|/.test(t0) && /shot:roofing\.ridge/.test(t0) && /shot:gutters\.hangers-and-spacing/.test(t0) && o.cap === 'Ridge', 'perch 20 (2): Tag lists Before, Build, After and the job\'s own shots; a shot picked shows on the photo at once', { t0, cap: o.cap });
  ok(up.length === 2 && JSON.stringify(up[0].patch) === '{"shot_key":"roofing.ridge"}' && JSON.stringify(up[1].patch) === '{"stage_mark":"after"}' && up.every(u => JSON.stringify(u.filters) === '[["id","p1"]]') && /shot:roofing\.ridge\*/.test(t1) && /mark:after\*/.test(t1) && /^13 shots missing/.test(o.bar || ''), 'perch 20 (2): a shot tag and a Before / Build / After mark each save one column (shot_key, stage_mark), and after a reload the photo still has them and the shot list counts it', { up, t1, bar: o.bar }); }
for (const [sz, vp] of [['1720x1000', DESK], ['3440x1440', WIDE]]) {
  const key = 'fix panel ' + sz;
  await RUN20(key, {}, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); o.v = await VOPEN20(pg, 'p1'); o.more = await MORE20(pg); await pg.waitForTimeout(200);
    o.r = await EV15(pg, () => { const p = document.getElementById('vPanel'), v = document.getElementById('viewer'); if (!p || !v) return { panel: !!p, viewer: !!v };
      const r = p.getBoundingClientRect(), q = v.getBoundingClientRect(), cs = getComputedStyle(p), R = (b) => ({ l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) });
      return { panel: R(r), viewer: R(q), radius: cs.borderTopLeftRadius, dview: v.classList.contains('dview') }; });
  }, { vp });
  { const o = LD[key] || {}, r = o.r || {}, p = r.panel || {}, v = r.viewer || {};
    ok(o.open && o.v && o.more && r.dview === true && Math.abs(p.r - v.r) <= 1 && Math.abs(p.t - v.t) <= 1 && Math.abs(p.b - v.b) <= 1 && p.w === 380 && r.radius === '0px',
      'perch 20 (2) at ' + sz + ': at a computer Fix this photo stands as a side panel at the right edge of the viewer, its full height and 380px wide (not the phone\'s bottom sheet pinned to the left)', Object.assign({ more: !!o.more }, r)); }
}

/* ---- 3. "Can't take it?" on a missing shot ---- */
const BYSHOT20 = async (pg, pid) => { await OPEN19(pg, pid); await BYSHOT32(pg); return WAITF(pg, () => !!document.querySelector('#gal .srow'), null, 6000); };
const SROWS20 = () => [...document.querySelectorAll('#gal .srow')].map(r => ({ name: ((r.querySelector('.sname') || {}).textContent || ''), ex: !!r.querySelector('.tick.ex'), on: !!r.querySelector('.tick.on'), why: ((r.querySelector('.cwhy') || {}).textContent || ''), cant: !!r.querySelector('[data-cant]'), take: !!r.querySelector('.takeit') }));
const HEAD20 = () => ((document.querySelector('#gal .sdone') || {}).innerText || '').replace(/\s+/g, ' ').trim();
await RUN20('cant take', { __keep20: true }, [], async (pg, o) => {
  o.open = await BYSHOT20(pg, 'c3'); o.h0 = await EV15(pg, HEAD20); o.r0 = await EV15(pg, SROWS20);
  o.b = await CLK15(pg, '#gal [data-cant="gutters.old-gutters-each-run"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500);
  o.sheet = await EV15(pg, () => { const p = document.getElementById('pick'); return p ? { h3: (p.querySelector('h3') || {}).textContent, why: [...p.querySelectorAll('[data-why]')].map(b => b.textContent.trim()) } : null; });
  await CLK15(pg, '#pick [data-why="0"]'); await WAITF(pg, () => !document.getElementById('pick'), null, 4000); await pg.waitForTimeout(250);
  o.ins = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row)); o.toast = await TOAST20(pg);
  o.h1 = await EV15(pg, HEAD20); o.r1 = await EV15(pg, SROWS20);
  await WAITF(pg, () => { const t = document.getElementById('toast'); return !t || t.hidden; }, null, 4500);   /* the toast covers the bottom rows for 3 s */
  await CLK15(pg, '#gal [data-cant="windows.label-on-the-new-window"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why="other"]'), null, 2500);
  await CLK15(pg, '#pick [data-why="other"]'); o.other = await WAITF(pg, () => { const x = document.getElementById('cantOther'); return !!x && !x.hidden && !!document.activeElement && document.activeElement.id === 'cantTxt'; }, null, 2500);
  await CLK15(pg, '#cantSend'); await pg.waitForTimeout(150); o.empty = await TXT19(pg, '#cantErr');
  await pg.fill('#cantTxt', 'Label already taken off').catch(() => {}); await CLK15(pg, '#cantSend'); await WAITF(pg, () => !document.getElementById('pick'), null, 4000);
  o.ins2 = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row.body));
  await pg.reload(); await READY19(pg); await BYSHOT32(pg); await WAITF(pg, () => !!document.querySelector('#gal .srow .tick.ex'), null, 6000); await pg.waitForTimeout(300);
  o.h2 = await EV15(pg, HEAD20); o.r2 = await EV15(pg, SROWS20);
}, PHONE19);
{ const o = LD['cant take'] || {}, r0 = o.r0 || [], r1 = o.r1 || [], r2 = o.r2 || [], ins = o.ins || [], i0 = ins[0] || {}, g1 = r1.find(r => r.name === 'Old gutters, each run') || {}, w2 = r2.find(r => r.name === 'Label on the new window') || {};
  ok(o.open && r0.length === 14 && r0.every(r => r.cant && r.take && !r.ex) && o.h0 === '0 of 14 done 14 missing' && !!o.sheet && o.sheet.h3 === 'Can’t take “Old gutters, each run”?' && (o.sheet.why || []).join('|') === 'Rain or roof too slick|Not reachable safely|Not part of this job|Other…',
    'perch 20 (3): each missing shot offers "Can\'t take it?" by its Missing, with four reasons: Rain or roof too slick, Not reachable safely, Not part of this job, Other', { h0: o.h0, r0: r0.slice(0, 2), sheet: o.sheet });
  ok(ins.length === 1 && i0.project_id === 'c3' && i0.body === "Can't take Old gutters, each run: Rain or roof too slick" && /Posted to the team chat/.test(o.toast || '') && g1.ex && !g1.cant && g1.take && g1.why === 'Can’t take: Rain or roof too slick' && o.h1 === '1 of 14 done 13 missing · 1 can’t be taken',
    'perch 20 (3): a reason posts one staff note to the team chat ("Can\'t take <shot>: <reason>"); the shot then counts as explained (a dash, the reason, no longer missing), and Take stays', { ins, g1, h1: o.h1, toast: o.toast });
  ok(o.other && o.empty === 'Type why, or pick a reason.' && (o.ins2 || [])[1] === "Can't take Label on the new window: Label already taken off" && w2.ex && o.h2 === '2 of 14 done 12 missing · 2 can’t be taken', 'perch 20 (3): Other asks for the reason in words (none typed says so); after a reload both shots still count as explained, read from the notes', { other: o.other, empty: o.empty, ins2: o.ins2, w2, h2: o.h2 }); }
/* which way the notes are read (after the review: the newest first, so 2000 of them are the newest 2000) */
const ORD20 = () => { const c = window.PERCH_TEST_CLIENT, f0 = c.from; window.__ord20 = [];
  c.from = (name) => { const q = f0(name); if (name !== 'job_messages') return q; let lk = false; const l0 = q.like, o0 = q.order;
    q.like = (k, p) => { lk = true; return l0(k, p); }; q.order = (k, op) => { if (lk) window.__ord20.push({ k, asc: !!(op && op.ascending) }); return o0(k, op); }; return q; }; };
await RUN20('cant take, a note from the crew', { __cant20: true }, [ORD20], async (pg, o) => { o.open = await BYSHOT20(pg, 'c3'); await WAITF(pg, () => !!document.querySelector('#gal .srow .tick.ex'), null, 5000); o.h = await EV15(pg, HEAD20); o.r = await EV15(pg, SROWS20); o.ord = await EV15(pg, () => window.__ord20.slice()); }, PHONE19);
await RUN20('cant take, then a photo', { __cant20: true, __cant20b: true }, [], async (pg, o) => { o.open = await BYSHOT20(pg, 'c3'); await pg.waitForTimeout(700); o.h = await EV15(pg, HEAD20); o.r = await EV15(pg, SROWS20); }, PHONE19);
{ const a = LD['cant take, a note from the crew'] || {}, b = LD['cant take, then a photo'] || {}, ga = (a.r || []).find(r => r.name === 'Old gutters, each run') || {}, gb = (b.r || []).find(r => r.name === 'Old gutters, each run') || {}, ord = Array.isArray(a.ord) ? a.ord : [];
  ok(a.open && ga.ex && ga.why === 'Can’t take: Not part of this job' && a.h === '1 of 14 done 13 missing · 1 can’t be taken' && ord.length >= 1 && ord.every(x => x.k === 'created_at' && x.asc === false), 'perch 20 (3): a shot someone else explained in the team chat counts as explained for everyone (read from the notes; after the review: the newest notes are read first, so the 2000 read are the newest)', { ga, h: a.h, ord });
  ok(a.open && ga.ex && b.open && gb.on && !gb.ex && !gb.why && b.h === '1 of 14 done 13 missing', 'perch 20 (3): a photo of that shot taken later counts as taken (a tick, not the dash): the same note that alone marks the shot explained gives way to the photo', { before: { ex: !!ga.ex, why: ga.why || '' }, gb, h: b.h }); }

const SHOTS20 = async (pg, pid) => { await OPEN19(pg, pid); await BYSHOT32(pg); return WAITF(pg, () => !!document.querySelector('#gal [data-cant]'), null, 6000); };
/* after the review: on a phone and an iPad "Can't take it?" is written out by each missing shot (it was a chevron only) */
for (const [sz, o20] of [['390x844', PHONE19], ['iPad 1194x834', IPAD17]]) {
  const key = 'cant take words ' + sz;
  await RUN20(key, {}, [], async (pg, o) => {
    o.open = await SHOTS20(pg, 'c3');
    o.c = await EV15(pg, () => { const b = document.querySelector('#gal [data-cant]'), t = b && b.querySelector('.cantt'), r = t && t.getBoundingClientRect(), br = b && b.getBoundingClientRect(), row = b && b.closest('.srow'), rr = row && row.getBoundingClientRect();
      return b ? { text: b.innerText.replace(/\s+/g, ' ').trim(), w: r ? Math.round(r.width) : 0, h: br ? Math.round(br.height) : 0, inRow: !!rr && br.right <= rr.right + 1 && br.left >= rr.left - 1, n: document.querySelectorAll('#gal [data-cant] .cantt').length, shown: [...document.querySelectorAll('#gal [data-cant] .cantt')].filter(x => x.getBoundingClientRect().width > 0).length,
        names: Math.min(...[...document.querySelectorAll('#gal .srow .stx')].map(x => Math.round(x.getBoundingClientRect().width))), take: [...document.querySelectorAll('#gal .srow .takeit')].every(t => t.getBoundingClientRect().right <= t.closest('.srow').getBoundingClientRect().right + 1) } : null; });
  }, o20);
  { const o = LD[key] || {}, c = o.c || {};
    ok(o.open && /Can’t take it\?/.test(c.text || '') && c.w > 0 && c.h >= 44 && c.inRow && c.n > 0 && c.shown === c.n && c.names >= 150 && c.take, 'perch 20 (3) at ' + sz + ', after the review: by each missing shot the words "Can\'t take it?" show on a touch screen too (not a chevron alone), inside the row and 44px tall; on a phone they go on a line of their own under the name, so the shot\'s name keeps its width', c); }
}

/* after the review: a Can't take note removed from the chat stops explaining its shot at once (no reload) */
await RUN20('cant take, the note removed', { PERCH_UNDO_MS: 300, __keep20: true }, [], async (pg, o) => {
  o.open = await SHOTS20(pg, 'c3');
  await CLK15(pg, '#gal [data-cant="gutters.old-gutters-each-run"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500);
  await CLK15(pg, '#pick [data-why="1"]'); await WAITF(pg, () => !document.getElementById('pick'), null, 4000); await pg.waitForTimeout(200);
  o.h1 = await EV15(pg, HEAD20); o.id = await EV15(pg, () => ((window.__calls.inserts.filter(i => i.table === 'job_messages').pop() || {}).row || {}).id || '');
  o.again = await SHOTS20(pg, 'c3'); o.h1b = await EV15(pg, HEAD20);   /* opened again: the note is read with the others */
  await pg.goBack().catch(() => {}); await WAITF(pg, () => !!document.querySelector('.chatrow') || !!document.getElementById('chatlist'), null, 4000);
  o.chat = await CHATOPEN19(pg); await WAITF(pg, (id) => !!document.querySelector('#chatlist .cmsg[data-mid="' + id + '"]'), o.id, 5000);
  await CLK15(pg, '#chatlist .cmsg[data-mid="' + o.id + '"]'); o.rm = await CLK15(pg, '#chatlist [data-crm="' + o.id + '"]');
  await WAITF(pg, () => window.__calls.updates.some(u => u.table === 'job_messages' && u.patch && u.patch.deleted === true), null, 4000); await pg.waitForTimeout(400);
  await pg.goBack().catch(() => {}); await pg.waitForTimeout(300);
  if (!(await EV15(pg, () => !!document.querySelector('#gal .srow')))) { await BYSHOT32(pg); }
  await WAITF(pg, () => !!document.querySelector('#gal .srow'), null, 4000); await pg.waitForTimeout(200);
  o.h2 = await EV15(pg, HEAD20); o.r2 = await EV15(pg, SROWS20); o.reloads = await EV15(pg, () => performance.getEntriesByType('navigation').length);
}, PHONE19);
{ const o = LD['cant take, the note removed'] || {}, g2 = (o.r2 || []).find(r => r.name === 'Old gutters, each run') || {};
  ok(o.open && o.h1 === '1 of 14 done 13 missing · 1 can’t be taken' && o.h1b === o.h1 && !!o.id && o.rm && o.h2 === '0 of 14 done 14 missing' && !g2.ex && g2.cant && o.reloads === 1, 'perch 20 (3), after the review: a Can\'t take note removed from the team chat stops explaining its shot at once: the shot is missing again, with Can\'t take it?', { h1: o.h1, h1b: o.h1b, id: o.id, rm: o.rm, h2: o.h2, g2 }); }

/* ---- Show a customer is never closed by something finishing in the background (after the review) ---- */
const SLOWINS20 = () => { const c = window.PERCH_TEST_CLIENT, f0 = c.from;
  c.from = (name) => { const q = f0(name); if (name !== 'job_messages') return q; const i0 = q.insert; q.insert = (row) => i0(row).then(x => new Promise(z => setTimeout(() => z(x), window.__insMs || 2500))); return q; }; };
const SLOWDATA20 = () => { const f0 = window.fetch; window.fetch = function (u, o) { const s = String((u && u.url) || u); if (/^data:image/.test(s) && window.__slowData) return new Promise(z => setTimeout(z, window.__slowData)).then(() => f0.call(this, u, o)); return f0.apply(this, arguments); };
  const sh = navigator.share; Object.defineProperty(navigator, 'share', { configurable: true, value: (d) => { window.__shareWhileScs = (window.__shareWhileScs || 0) + (document.body.classList.contains('scs-on') ? 1 : 0); if (window.__notAllowed && !window.__shareOk) { const e = new Error('Must be handling a user gesture'); e.name = 'NotAllowedError'; return Promise.reject(e); } return sh(d); } }); };
const SC20 = () => { const t = document.getElementById('toast'); return { scs: !!document.querySelector('#pick.scs'), body: document.body.classList.contains('scs-on'), picks: document.querySelectorAll('#pick').length, other: ((document.querySelector('#pick:not(.scs) h3') || {}).textContent || ''), app: getComputedStyle(document.getElementById('app')).visibility, toast: t && !t.hidden && getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().height > 0 ? t.textContent : '', whileScs: window.__shareWhileScs || 0, shared: (window.__sh20 || []).length }; };
for (const [sz, o20] of [['390x844', PHONE19], ['1720x1000', { vp: DESK }]]) {
  const key = 'show a customer, a note lands ' + sz;
  await RUN20(key, { __insMs: 2500 }, [SLOWINS20], async (pg, o) => {
    o.open = await SHOTS20(pg, 'c3');
    o.b = await CLK15(pg, '#gal [data-cant="gutters.old-gutters-each-run"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500);
    await CLK15(pg, '#pick [data-why="0"]'); await pg.waitForTimeout(150);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.closed = await EV15(pg, () => !document.getElementById('pick'));
    if (!(await EV15(pg, () => !!document.getElementById('showBtn')))) { await pg.goBack().catch(() => {}); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 3000); }
    o.show = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 3000);
    o.s1 = await EV15(pg, SC20); await pg.waitForTimeout(3200); o.s2 = await EV15(pg, SC20);
    o.ins = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages').length);
    o.x = await CLK15(pg, '#scX'); await pg.waitForTimeout(300); o.s3 = await EV15(pg, SC20);
  }, o20);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {};
    ok(o.b && o.closed && o.show && s1.scs && s2.scs && s2.body && s2.picks === 1 && s2.app === 'hidden' && !/team chat/i.test(s2.toast) && o.ins === 1 && o.x && !s3.scs && !s3.body,
      'perch 20 (3) at ' + sz + ', after the review: a Can\'t take note still posting when its sheet is closed and Show a customer is opened lands without closing Show a customer or showing staff words over it; only its X closes it', { s1, s2, s3, ins: o.ins }); }
}
for (const [k, na] of [['share refused', true], ['share allowed', false]]) {
  const key = 'show a customer, photos get ready, ' + k;
  await RUN20(key, Object.assign({ __slowData: 700, __notAllowed: na }, IMG20), [SHARE20, SLOWDATA20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
    await CLK15(pg, '#selBtn'); for (const i of [0, 1, 2]) await CLK15(pg, '#gal .ph[data-ph] >> nth=' + i);
    o.go = await CLK15(pg, '#selShare'); await pg.waitForTimeout(150);
    o.show = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 3000);
    o.s1 = await EV15(pg, SC20); o.held = await WAITF(pg, () => !!window.SHHOLD || (window.__sh20 || []).length > 0 || !document.querySelector('#pick.scs'), null, 9000); await pg.waitForTimeout(300); o.s2 = await EV15(pg, SC20);
    o.x = await CLK15(pg, '#scX'); await WAITF(pg, () => !!document.querySelector('#pick:not(.scs) h3'), null, 2500); o.s3 = await EV15(pg, SC20);
    await EV15(pg, () => { window.__shareOk = true; }); o.sg = await CLK15(pg, '#srGo'); await WAITF(pg, () => (window.__sh20 || []).length >= 1, null, 4000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1)); o.s4 = await EV15(pg, SC20);
  }, PHONE19);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {}, s4 = o.s4 || {};
    ok(o.go && o.show && s1.scs && s2.scs && s2.body && s2.picks === 1 && !s2.other && s2.app === 'hidden' && s2.whileScs === 0 && s2.shared === 0 && !s1.toast && !s2.toast && o.x && !s3.scs && s3.other === '3 photos are ready' && !s3.toast && o.sg && s4.shared === 1 && s4.whileScs === 0,
      'perch 20 (1), after the review (' + k + '): photos still getting ready when Show a customer is opened never close it, never open the share sheet, a staff sheet or the "getting ready" words over it; once its X closes it they are offered with one tap (Share), the old words not left over the sheet', { s1, s2, s3, s4 }); }
}

/* ---- 4. CompanyCam history, read-only, only on a tap ---- */
const CCST20 = () => { const s = document.getElementById('ccsec'); return { sec: !!s, show: !!document.getElementById('ccShow'), tiles: s ? s.querySelectorAll('[data-ccph]').length : 0, labels: s ? [...s.querySelectorAll('[data-ccph] em')].map(e => e.textContent).join('|') : '', fail: s ? !!s.querySelector('.lfail [data-retry="cc"]') : false, text: s ? s.innerText.replace(/\s+/g, ' ').trim() : '', asks: (window.__ccAsk || []).map(a => a.url + ' ' + a.auth + ' ' + JSON.stringify(a.body)) }; };
await RUN20('companycam', { __cc20: true }, [CCF20], async (pg, o) => {
  const reqs = []; pg.on('request', r => { if (/companycam\.com/i.test(r.url())) reqs.push(r.url()); });
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(500); o.s0 = await EV15(pg, CCST20);
  o.tap = await CLK15(pg, '#ccShow'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length > 0, null, 5000); o.s1 = await EV15(pg, CCST20);
  await CLK15(pg, '#ccsec [data-ccph] >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.v = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { label: v.getAttribute('aria-label'), text: v.innerText.replace(/\s+/g, ' ').trim(), more: !!document.getElementById('vMore'), share: !!v.querySelector('#vShare'), stamp: !!v.querySelector('.stamp'), word: ((v.querySelector('.vword') || {}).textContent || '') } : null; });
  o.reqs = reqs;
}, PHONE19);
{ const o = LD['companycam'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, v = o.v || {};
  ok(o.open && s0.show && s0.tiles === 0 && (s0.asks || ['x']).length === 0 && o.tap && (s1.asks || []).length === 1 && s1.asks[0] === '/api/perch-cc Bearer test-token {"project_id":"a1"}' && s1.tiles === 2 && s1.labels === 'CompanyCam|CompanyCam' && /^From CompanyCam/.test(s1.text || ''),
    'perch 20 (4): a client linked to CompanyCam shows "Show CompanyCam photos" and reads nothing until it is tapped; then one ask to Perch\'s own route (the person\'s sign-in, the client), and a read-only From CompanyCam section, each tile labelled CompanyCam', { s0, s1 });
  ok(v.label === 'CompanyCam photo' && !v.more && !v.share && !v.stamp && v.word === ' · CompanyCam' && !/Taken|° | [NS], \d|within \d+ m/.test(v.text || '') && (o.reqs || ['x']).length === 0 && !/api\.companycam\.com|companycam_token|COMPANYCAM_TOKEN/i.test(src),
    'perch 20 (4): a CompanyCam photo opens in the viewer read-only: no location, no stamp or proof, nothing to fix or share; Perch never asks CompanyCam itself and holds no CompanyCam token', { v, reqs: o.reqs }); }
for (const [k, fl] of [['refused', { __ccMode: 'refuse' }], ['fails', { __ccMode: 'fail' }], ['copy missing', { __ccMode: 'missing', PERCH_NOW: Date.parse('2026-12-20T12:00:00-05:00') }], ['after 5 Jan', { __ccMode: 'missing', PERCH_NOW: Date.parse('2027-01-06T12:00:00-05:00') }]]) {
  await RUN20('companycam, ' + k, Object.assign({ __cc20: true }, fl), [CCF20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); o.tap = await CLK15(pg, '#ccShow'); await pg.waitForTimeout(900); o.s = await EV15(pg, CCST20);
    if (k === 'fails') { await EV15(pg, () => { window.__ccMode = 'ok'; }); o.retry = await CLK15(pg, '#ccsec [data-retry="cc"]'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 4000); o.s2 = await EV15(pg, CCST20); }
  }, PHONE19);
}
{ const L = k => LD['companycam, ' + k] || {}, rf = L('refused').s || {}, fa = L('fails'), fs = fa.s || {}, mi = L('copy missing').s || {}, af = L('after 5 Jan').s || {};
  ok(L('refused').tap && !rf.sec && !rf.fail && (rf.asks || []).length === 1, 'perch 20 (4): when the route refuses (not this person\'s client), nothing shows: no section, no error', rf);
  ok(fa.tap && fs.fail && /^CompanyCam photos could not load\.\s*Retry$/.test(fs.text || '') && fa.retry && (fa.s2 || {}).tiles === 2, 'perch 20 (4): a failure says it quietly ("CompanyCam photos could not load." with Retry), and Retry loads them', { s: fs, s2: fa.s2 });
  ok(L('copy missing').tap && (mi.asks || []).length === 2 && /^\/api\/perch-cc /.test(mi.asks[0]) && mi.asks[1] === '/api/companycam-job Bearer test-token {"action":"photos","client_id":"a1"}' && mi.tiles === 2, 'perch 20 (4): a photo whose copy is missing is asked of the old companycam-job route (once), before 5 Jan 2027', mi);
  ok(L('after 5 Jan').tap && (af.asks || []).length === 1 && /^\/api\/perch-cc /.test(af.asks[0]) && af.tiles === 1, 'perch 20 (4): from 5 Jan 2027 the old route is never asked: only the photos with a copy show', af); }
/* after the review: a client NOT linked to CompanyCam (most of them) is offered it too; the route finds the one job at
   the same street and town, or says there is none, or more than one; a sign-in not accepted (401) is a failure with Retry */
for (const [k, fl] of [['not linked', { __ccTok: true }], ['not linked, no job', { __ccTok: true, __ccMode: 'nojob' }], ['not linked, several', { __ccTok: true, __ccMode: 'several' }], ['sign-in refused', { __cc20: true, __ccMode: 'unauth' }]]) {
  await RUN20('companycam, ' + k, fl, [CCF20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(300); o.s0 = await EV15(pg, CCST20);
    o.tap = await CLK15(pg, '#ccShow'); await pg.waitForTimeout(900); o.s = await EV15(pg, CCST20);
    if (k === 'sign-in refused') { await EV15(pg, () => { window.__ccMode = 'ok'; }); o.retry = await CLK15(pg, '#ccsec [data-retry="cc"]'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 4000); o.s2 = await EV15(pg, CCST20); }
  }, PHONE19);
}
{ const L = k => LD['companycam, ' + k] || {}, nl = L('not linked'), nj = L('not linked, no job').s || {}, sv = L('not linked, several').s || {}, ua = L('sign-in refused');
  ok(nl.open && (nl.s0 || {}).show && (nl.s0.asks || ['x']).length === 0 && nl.tap && ((nl.s || {}).asks || [])[0] === '/api/perch-cc Bearer test-token {"project_id":"a1"}' && (nl.s || {}).tiles === 2,
    'perch 20 (4), after the review: a client not linked to a CompanyCam job (most clients) shows Show CompanyCam photos too (nothing read until the tap); the route finds the job at its address', { s0: nl.s0, s: nl.s });
  ok(L('not linked, no job').tap && nj.sec && nj.tiles === 0 && /No CompanyCam job found for this address\./.test(nj.text || '') && L('not linked, several').tap && /More than one CompanyCam job is at this address\. The office can link the right one\./.test(sv.text || ''),
    'perch 20 (4), after the review: when no CompanyCam job is at the client\'s address, or more than one, it says so (never a guess)', { nj, sv });
  ok(ua.tap && (ua.s || {}).fail && /^CompanyCam photos could not load\.\s*Retry$/.test((ua.s || {}).text || '') && ua.retry && (ua.s2 || {}).tiles === 2,
    'perch 20 (4), after the review: a sign-in the route does not accept (401) is a failure with Retry, not hidden silently; Retry loads the photos', { s: ua.s, s2: ua.s2 }); }

/* ---- perch 30: CompanyCam jobs (a list in the menu, no CRM clients) and a Past job's CompanyCam photos ---- */
await RUN20('perch 30 cc jobs', { __ccTok: true }, [CCF20], async (pg, o) => {
  await pg.goto(P19); await READY19(pg);
  await CLK15(pg, '#menuBtn'); await pg.waitForSelector('#drawer [data-go="ccjobs"]'); await CLK15(pg, '#drawer [data-go="ccjobs"]');
  await WAITF(pg, () => document.querySelectorAll('#cclist .prow[data-ccjob]').length === 2, null, 5000);
  o.l = await EV15(pg, () => ({ h1: (document.querySelector('.wrap h1') || {}).textContent, rows: [...document.querySelectorAll('#cclist .prow')].map(b => b.innerText.replace(/\s+/g, ' ').trim()), asks: window.__ccAsk.map(a => a.url + ' ' + JSON.stringify(a.body)), app: document.getElementById('app').innerText }));
  await pg.fill('#ccq', 'nothing here'); await WAITF(pg, () => /No CompanyCam jobs match/.test((document.getElementById('cclist') || {}).textContent || ''), null, 4000);
  o.q = await EV15(pg, () => ({ text: document.getElementById('cclist').innerText, last: JSON.stringify(window.__ccAsk[window.__ccAsk.length - 1].body) }));
  await pg.fill('#ccq', ''); await WAITF(pg, () => document.querySelectorAll('#cclist .prow[data-ccjob]').length === 2, null, 4000);
  await CLK15(pg, '#cclist .prow[data-ccjob="j1"]'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 5000);
  o.j = await EV15(pg, () => ({ view: window.Perch.state.view, h1: (document.querySelector('.pjob h1') || {}).textContent, tiles: document.querySelectorAll('#ccsec [data-ccph]').length, last: JSON.stringify(window.__ccAsk[window.__ccAsk.length - 1].body), back: !!document.querySelector('.pjob [data-go="ccjobs"]') }));
  await CLK15(pg, '#ccsec [data-ccph] >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.v = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { label: v.getAttribute('aria-label'), text: v.innerText.replace(/\s+/g, ' ') } : null; });
}, PHONE19);
await RUN20('perch 30 past job', { __ccTok: true }, [CCF20], async (pg, o) => {
  await pg.goto(P19); await READY19(pg);
  await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]'); await CLK15(pg, '#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
  await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 5000);
  o.p = await EV15(pg, () => ({ tiles: document.querySelectorAll('#ccsec [data-ccph]').length, asks: window.__ccAsk.map(a => a.url + ' ' + JSON.stringify(a.body)), strip: !!document.getElementById('pjstrip') }));
}, PHONE19);
await RUN20('perch 30 past job, no job', { __ccTok: true, __ccMode: 'pinnone' }, [CCF20], async (pg, o) => {
  await pg.goto(P19); await READY19(pg);
  await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]'); await CLK15(pg, '#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
  await WAITF(pg, () => window.__ccAsk.length >= 1, null, 4000); await pg.waitForTimeout(600);
  o.p = await EV15(pg, () => ({ sec: !!document.getElementById('ccsec'), asks: window.__ccAsk.length }));
}, PHONE19);
{ const a = LD['perch 30 cc jobs'] || {}, l = a.l || {}, j = a.j || {}, v = a.v || {}, q = a.q || {};
  ok(l.h1 === 'CompanyCam jobs' && (l.rows || []).length === 2 && /12 Sample St/.test(l.rows[0]) && /May 2025/.test(l.rows[0]) && /2 photos/.test(l.rows[0]) && /1 photo\b/.test(l.rows[1]) && (l.asks || [])[0] === '/api/perch-cc {"list":true,"q":"","offset":0}' && !/\b(insurance|retail)\b/i.test(l.app || ''),
    'perch 30: the menu opens CompanyCam jobs: one ask to Perch\'s route for the list, each row the address, the month and how many photos; never the two words', l);
  ok(/No CompanyCam jobs match/.test(q.text || '') && q.last === '{"list":true,"q":"nothing here","offset":0}', 'perch 30: the search asks the route again with the words typed, and says when nothing matches', q);
  ok(j.view === 'ccjob' && j.h1 === '12 Sample St, Testville, OH 45000' && j.tiles === 2 && j.last === '{"cc_id":"j1"}' && j.back, 'perch 30: tapping a job shows its photos in the From CompanyCam grid (one ask, by the job\'s id), with a Back to the list', j);
  ok(v.label === 'CompanyCam photo' && /· CompanyCam/.test(v.text || '') && !/Taken|° | [NS], \d|within \d+ m/.test(v.text || ''), 'perch 30: a job photo opens in the same read-only CompanyCam viewer (no location, no stamp)', v); }
{ const p = (LD['perch 30 past job'] || {}).p || {}, n = (LD['perch 30 past job, no job'] || {}).p || {};
  ok(p.strip && p.tiles === 2 && (p.asks || []).length === 1 && p.asks[0] === '/api/perch-cc {"install_id":"pi1"}', 'perch 30: a Past job shows the CompanyCam photos of the one job at its street and town (asked by the past job\'s id)', p);
  ok(!n.sec && n.asks === 1, 'perch 30: a Past job with no CompanyCam job at its address shows no CompanyCam section at all', n); }

/* perch 34: names, phones, completed, invoices and crew labor on a CompanyCam job, Theo and Joan only */
for (const [key, url] of [['perch 34 admin', P19 + '?wide'], ['perch 34 rep', P19]]) {
  await RUN20(key, { __ccTok: true }, [CCF20], async (pg, o) => {
    await pg.goto(url); await READY19(pg);
    await CLK15(pg, '#menuBtn'); await pg.waitForSelector('#drawer [data-go="ccjobs"]'); await CLK15(pg, '#drawer [data-go="ccjobs"]');
    await WAITF(pg, () => document.querySelectorAll('#cclist .prow[data-ccjob]').length === 2, null, 5000); await pg.waitForTimeout(500);
    o.l = await EV15(pg, () => ({ rows: [...document.querySelectorAll('#cclist .prow')].map(b => b.innerText.replace(/\s+/g, ' ').trim()) }));
    await CLK15(pg, '#cclist .prow[data-ccjob="j1"]'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 5000); await pg.waitForTimeout(500);
    o.j = await EV15(pg, () => { const c = document.querySelector('#ccinfo .cci'); return { card: !!c, text: c ? c.innerText.replace(/\s+/g, ' ') : '', tel: [...document.querySelectorAll('#ccinfo a[href^="tel:"]')].map(a => a.getAttribute('href')), mail: [...document.querySelectorAll('#ccinfo a[href^="mailto:"]')].length, app: document.getElementById('app').innerText, asks: window.__calls.selects.filter(x => /^cc_job_/.test(x.table)).map(x => x.table) }; });
  }, PHONE19);
}
{ const a = LD['perch 34 admin'] || {}, r = LD['perch 34 rep'] || {}, al = a.l || {}, aj = a.j || {}, rl = r.l || {}, rj = r.j || {};
  ok(/Pat Sampleton · \(937\) 555-0142 · Completed Jun 2025/.test((al.rows || [])[0] || '') && !/Sampleton|Completed/.test((al.rows || [])[1] || ''), 'perch 34: on the CompanyCam jobs list Theo sees the matched name, the first phone and the completed month under the job that has them, and nothing under the one that has none', al);
  ok(aj.card && /Pat Sampleton/.test(aj.text) && /pat@sample\.test/.test(aj.text) && aj.mail === 1 && (aj.tel || []).join() === 'tel:+19375550142,tel:+19375550199', 'perch 34: the job page shows the customer, both phones as tap-to-call links and the email', aj);
  ok(/Completed Jun 2025/i.test(aj.text) && /CRM stage Closed/.test(aj.text) && /\$12,345\.00/.test(aj.text) && /Invoice2go #12/.test(aj.text) && /October export/.test(aj.text) && /\$2,500\.00/.test(aj.text) && /Sample Crew: bill 1001/.test(aj.text) && /CRM crew bill/.test(aj.text), 'perch 34: Completed with its evidence, each invoice line with its source and money written as dollars, the AccuLynx note, and the crew labor lines with their source', aj.text);
  ok((aj.asks || []).filter(t => t === 'cc_job_contacts').length >= 1 && (aj.asks || []).filter(t => t === 'cc_job_records').length >= 1, 'perch 34: for Theo, Perch reads the two tables straight with his own sign-in', aj.asks);
  ok(rl.rows && rl.rows.length === 2 && !/Sampleton|Completed|555-/.test(rl.rows.join(' ')) && rj.card === false && !/Sampleton|555-|\$|Crew labor|Invoices|Job records/.test(rj.app || '') && (rj.asks || []).length === 0, 'perch 34: a rep sees none of it, and Perch never asks the two tables for anyone but Theo and Joan', { rows: rl.rows, card: rj.card, asks: rj.asks }); }

/* the route itself (api/perch-cc.js next to this page), run here in node against a stand-in database and storage: made-up
   ids, emails, tokens and keys; the stand-in answers only the stand-in host */
const ROUTE20 = {};
{ const rp = path.resolve(path.dirname(file), '..', 'api', 'perch-cc.js'), rsrc = fs.existsSync(rp) ? fs.readFileSync(rp, 'utf8') : '';
  ROUTE20.src = { has: !!rsrc, esm: /export default async function handler/.test(rsrc), cjs: /module\.exports/.test(rsrc), logs: /console\./.test(rsrc), name: !/\s/.test(path.basename(rp)), lf: !rsrc.includes('\r') };
  if (rsrc) { const f0 = globalThis.fetch, e0 = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY'].map(k => [k, process.env[k]]), c0 = {}, logs = [], asks = [], SKEY = 'made-up-service-key-for-the-gate-only';
    process.env.SUPABASE_URL = 'https://db.example.test'; process.env.SUPABASE_SERVICE_ROLE_KEY = SKEY; process.env.SUPABASE_ANON_KEY = 'made-up-anon-key';
    globalThis.fetch = async (u, o) => { u = String(u); o = o || {}; const h = o.headers || {}, a = { u: u.replace('https://db.example.test', ''), auth: h.Authorization || h.authorization || '', apikey: h.apikey || '', body: null }; try { a.body = o.body ? JSON.parse(o.body) : null; } catch (e) {} asks.push(a);
      const J = (st, x) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json' } });
      if (!u.startsWith('https://db.example.test/')) return J(599, {});
      if (a.u === '/auth/v1/user') return a.auth === 'Bearer tok-rep' ? J(200, { email: 'sample.rep@cardinalrenovations.net' }) : a.auth === 'Bearer tok-out' ? J(200, { email: 'someone@example.test' }) : J(401, { msg: 'bad jwt' });
      if (a.u.startsWith('/rest/v1/team_profiles')) return J(200, [{ role: 'sales' }]);
      const CLI = { 'cl-1': { id: 'cl-1', address: '21 Sample St, Testville, OH 45999', checklist: JSON.stringify({ cc_project_id: 'ccj1' }) }, 'cl-3': { id: 'cl-3', address: '25 Sample St, Testville, OH 45999', checklist: '{}' },
        'cl-4': { id: 'cl-4', address: '27 Sample St, Testville, OH 45999', checklist: '{}' }, 'cl-5': { id: 'cl-5', address: '29 Sample St, Testville, OH 45999', checklist: '{}' } };
      const JOBS = [{ id: 'ccj1', address: '21 Sample St, Testville, OH' }, { id: 'ccj3', address: '25 Sample St, Testville, OH 45999' }, { id: 'ccj9', address: '25 Sample St, Othertown, OH 45001' }, { id: 'ccj7', address: '250 Sample St, Testville, OH 45999' },
        { id: 'ccj4a', address: '27 Sample St, Testville, OH 45999' }, { id: 'ccj4b', address: '27 Sample St., Testville, OH 45999-1234' }, { id: 'ccj5', address: '29 Sample St, Othertown, OH 45001' }];
      if (a.u.startsWith('/rest/v1/projects?')) { const m = a.u.match(/id=eq\.([^&]+)/); return J(200, a.auth === 'Bearer tok-rep' && m && CLI[m[1]] ? [CLI[m[1]]] : []); }
      if (a.u.startsWith('/rest/v1/companycam_projects')) { const mi = a.u.match(/id=eq\.([^&]+)/), ml = a.u.match(/address=ilike\.([^&]+)/);
        if (mi) return J(200, JOBS.filter(j => j.id === decodeURIComponent(mi[1])));
        if (ml) { const pre = decodeURIComponent(ml[1]).replace(/\*$/, '').toLowerCase(); return J(200, JOBS.filter(j => j.address.toLowerCase().startsWith(pre))); }
        return J(200, JOBS); }
      if (a.u.startsWith('/rest/v1/companycam_photos')) return J(200, [{ id: 'ccA', captured_at: '2025-05-02T15:00:00Z', description: 'Sample', creator_name: 'Sample Person' }, { id: 'ccB', captured_at: '2025-04-02T15:00:00Z', description: '', creator_name: 'Sample Person' }]);
      if (a.u === '/storage/v1/object/sign/photos') return J(200, ((a.body || {}).paths || []).map(p => /ccB/.test(p) ? { path: p, error: 'Object not found', signedURL: null } : { path: p, signedURL: '/object/sign/photos/' + p + '?token=sample' }));
      return J(404, {}); };
    try {
      const mod = await import(pathToFileURL(rp).href + '?gate20=' + Date.now());
      ['log', 'error', 'warn', 'info', 'debug'].forEach(k => { c0[k] = console[k]; console[k] = (...a) => { logs.push(a.map(String).join(' ')); }; });
      const run = async (method, auth, body) => { const res = { code: 0, headers: {}, body: null, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; const k0 = asks.length;
        await mod.default({ method, headers: auth ? { authorization: auth } : {}, body }, res); return { code: res.code, headers: res.headers, body: res.body, asks: asks.slice(k0) }; };
      ROUTE20.ok = await run('POST', 'Bearer tok-rep', { project_id: 'cl-1' });
      ROUTE20.notMine = await run('POST', 'Bearer tok-rep', { project_id: 'cl-2' });
      ROUTE20.noTok = await run('POST', '', { project_id: 'cl-1' });
      ROUTE20.outsider = await run('POST', 'Bearer tok-out', { project_id: 'cl-1' });
      ROUTE20.get = await run('GET', 'Bearer tok-rep', null);
      ROUTE20.st3 = await run('POST', 'Bearer tok-rep', { project_id: 'cl-3' });
      ROUTE20.st4 = await run('POST', 'Bearer tok-rep', { project_id: 'cl-4' });
      ROUTE20.st5 = await run('POST', 'Bearer tok-rep', { project_id: 'cl-5' });
    } catch (e) { ROUTE20.err = String(e).slice(0, 200); }
    finally { Object.keys(c0).forEach(k => { console[k] = c0[k]; }); globalThis.fetch = f0; e0.forEach(([k, v]) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; }); }
    ROUTE20.logs = logs; ROUTE20.leak = JSON.stringify(['ok', 'notMine', 'noTok', 'outsider', 'get'].map(k => ROUTE20[k] && { b: ROUTE20[k].body, h: ROUTE20[k].headers })).includes(SKEY); } }
{ const R = ROUTE20, s = R.src || {}, a = R.ok || {}, b = a.body || {}, ph = (b.photos || [])[0] || {}, sg = (a.asks || []).find(x => x.u === '/storage/v1/object/sign/photos') || {}, pj = (a.asks || []).find(x => x.u.startsWith('/rest/v1/projects?')) || {};
  ok(s.has && s.esm && !s.cjs && !s.logs && s.name && s.lf && src.includes("'/api/perch-cc'") && !/['"]cc\//.test(src.replace(/async function askSignAll[\s\S]*?\n}\n/, '')), 'perch 20 (4): Perch reads CompanyCam history through its own route, api/perch-cc.js (an ES module with export default, no module.exports, no console output, no space in the name); Perch names the cc/ copies only where Ask signs them (perch 21)', s);
  ok(!R.err && a.code === 200 && b.ok === true && b.linked === true && (b.photos || []).length === 1 && Object.keys(ph).sort().join() === 'at,by,caption,full,id,thumb' && ph.id === 'ccA' && ph.thumb === 'https://db.example.test/storage/v1/object/sign/photos/cc/ccA-t.jpg?token=sample' && ph.full === 'https://db.example.test/storage/v1/object/sign/photos/cc/ccA.jpg?token=sample' && JSON.stringify(b.missing) === '[{"id":"ccB","at":"2025-04-02T15:00:00Z","caption":"","by":"Sample Person"}]' && a.headers['cache-control'] === 'no-store' && (sg.body || {}).expiresIn === 14400 && ((sg.body || {}).paths || []).join() === 'cc/ccA-t.jpg,cc/ccA.jpg,cc/ccB-t.jpg,cc/ccB.jpg' && pj.auth === 'Bearer tok-rep' && pj.apikey === 'made-up-anon-key',
    'perch 20 (4): the route reads the client as the caller (their own sign-in, so the database decides), maps it to its CompanyCam job, and answers four-hour signed links (perch 24) to cc/<id>-t.jpg and cc/<id>.jpg; a photo with no copy is listed as missing; no location; not cached', { err: R.err, code: a.code, body: b, sign: sg.body, pj: { u: pj.u, auth: pj.auth } });
  ok((R.notMine || {}).code === 404 && !(R.notMine.asks || []).some(x => /companycam_|\/sign\//.test(x.u)) && (R.noTok || {}).code === 401 && !(R.noTok.asks || []).length && (R.outsider || {}).code === 403 && !(R.outsider.asks || []).some(x => /\/rest\/v1\//.test(x.u)) && (R.get || {}).code === 405 && !(R.logs || ['x']).length && R.leak === false,
    'perch 20 (4): a client the caller cannot read gets 404 and nothing of CompanyCam is read; no sign-in 401; not staff 403; only POST; nothing printed, and no key in any answer', { notMine: R.notMine && R.notMine.code, noTok: R.noTok && R.noTok.code, outsider: R.outsider && R.outsider.code, get: R.get && R.get.code, logs: R.logs, leak: R.leak });
  { const t3 = R.st3 || {}, b3 = t3.body || {}, q3 = (t3.asks || []).find(x => /companycam_projects\?address=ilike\./.test(x.u)) || {}, p3 = (t3.asks || []).find(x => x.u.startsWith('/rest/v1/companycam_photos')) || {}, t4 = R.st4 || {}, b4 = t4.body || {}, t5 = R.st5 || {}, b5 = t5.body || {};
    ok(!R.err && t3.code === 200 && b3.linked === true && b3.match === 'street' && (b3.photos || []).length === 1 && /project_id=in\.\(ccj3\)&/.test(p3.u || '') && /address=ilike\.25%20\*&/.test(q3.u || '') && q3.auth === 'Bearer made-up-service-key-for-the-gate-only'
      /* perch 37 (Theo, 16 Dec 2026): two CompanyCam jobs at the house are read together, in one ask */
      && t4.code === 200 && b4.linked === true && b4.match === 'street' && (t4.asks || []).some(x => /companycam_photos\?project_id=in\.\((ccj4a,ccj4b|ccj4b,ccj4a)\)&/.test(x.u))
      && t5.code === 200 && b5.linked === false && b5.several === 0 && !(t5.asks || []).some(x => /companycam_photos|\/sign\//.test(x.u)),
      'perch 20 (4), after the review: for a client with no linked job the route uses the one CompanyCam job at the same street AND town (not the same street in another town, not another house number), reads every job at that street and town together when there is more than one (perch 37), and linked: false when none is in that town', { st3: { code: t3.code, linked: b3.linked, match: b3.match, n: (b3.photos || []).length, q: q3.u, p: p3.u }, st4: { code: t4.code, body: b4 }, st5: { code: t5.code, body: b5 } }); } }

/* ---- 5. Google's map, Map | Satellite, loaded on first use ---- */
await RUN20('map, Google', {}, [FAKE_L], async (pg, o) => {
  const osm = []; pg.on('request', r => { if (/openstreetmap|tile\.|leaflet/i.test(r.url())) osm.push(r.url()); });
  await pg.goto(P20); await READY19(pg); await NAV19(pg, 'map'); o.drawn = await WAITF(pg, () => !!window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 6000);
  const SEG = () => [...document.querySelectorAll('[data-mtype]')].map(b => b.textContent.trim() + ':' + b.getAttribute('aria-pressed')).join('|');
  o.m0 = await EV15(pg, (sg) => ({ opts: Object.assign({}, window.__L.mopts[0] || {}, { center: null }), seg: eval(sg)(), logo: !!document.querySelector('#pmap .gm-style a[href^="https://maps.google.com/maps"]'), tiles: window.__L.tiles.length, pins: window.__L.markers.filter(m => m.o.radius === 9).length }), '(' + SEG.toString() + ')');
  o.sat = await CLK15(pg, '[data-mtype="sat"]'); await pg.waitForTimeout(150);
  o.m1 = await EV15(pg, (sg) => ({ type: window.__L.types.slice(-1)[0], seg: eval(sg)(), kept: localStorage.getItem('perch.maptype') }), '(' + SEG.toString() + ')');
  await pg.reload(); await READY19(pg); await NAV19(pg, 'map'); await WAITF(pg, () => !!window.__L && window.__L.maps === 1, null, 6000);
  o.m2 = await EV15(pg, (sg) => ({ type: (window.__L.mopts[0] || {}).mapTypeId, seg: eval(sg)() }), '(' + SEG.toString() + ')');
  await CLK15(pg, '[data-mtype="map"]'); await pg.waitForTimeout(100); o.m3 = await EV15(pg, () => ({ type: window.__L.types.slice(-1)[0], kept: localStorage.getItem('perch.maptype') }));
  o.osm = osm;
}, PHONE19);
{ const o = LD['map, Google'] || {}, m0 = o.m0 || {}, op = m0.opts || {}, m1 = o.m1 || {}, m2 = o.m2 || {}, m3 = o.m3 || {};
  ok(o.drawn && op.controlSize === 44 && op.mapTypeId === 'roadmap' && op.mapTypeControl === false && m0.logo && m0.tiles === 0 && m0.pins === 2 && (o.osm || ['x']).length === 0 && m0.seg === 'Map:true|Satellite:false',
    'perch 20 (5): the Map is Google\'s map (its own buttons 44px, its logo kept; no open-map tiles or library asked for) with the clients\' pins as before, and Map | Satellite above it', { m0, osm: o.osm });
  ok(o.sat && m1.type === 'hybrid' && m1.seg === 'Map:false|Satellite:true' && m1.kept === 'sat' && m2.type === 'hybrid' && m2.seg === 'Map:false|Satellite:true' && m3.type === 'roadmap' && m3.kept === 'map', 'perch 20 (5): Satellite shows Google\'s satellite with the names over it (hybrid) and is kept on this device for next time; Map goes back', { m1, m2, m3 }); }

await RUN20('map, loaded on first use', {}, [FETCH16], async (pg, o) => {
  const js = []; await pg.route(/maps\.googleapis\.com\/maps\/api\/js/, r => { js.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/javascript', body: '(' + FAKE_L.toString() + ')(); window.__perchG && window.__perchG();' }); });
  await pg.goto(P20); await READY19(pg); await pg.waitForTimeout(1500);
  o.before = { js: js.length, g: await EV15(pg, () => typeof window.google) };
  await NAV19(pg, 'map'); o.drawn = await WAITF(pg, () => !!window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 8000);
  o.after = js.slice();
  await NAV19(pg, 'home'); await pg.waitForTimeout(300); await NAV19(pg, 'map'); await WAITF(pg, () => !!document.getElementById('pmap') && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 6000);
  o.again = { js: js.length, maps: await EV15(pg, () => window.__L.maps) };
  await pg.goto(P20 + '?again=1'); await READY19(pg); await pg.waitForTimeout(600); const j0 = js.length;
  o.form = await NJOPEN16(pg); for (let i = 0; i < 25 && js.length === j0; i++) await pg.waitForTimeout(100); o.byForm = js.length - j0;
}, PHONE19);
{ const o = LD['map, loaded on first use'] || {}, b = o.before || {}, a = o.after || [];
  ok(b.js === 0 && b.g === 'undefined' && o.drawn && a.length === 1 && /[?&]key=test-key/.test(a[0]) && /[?&]libraries=places/.test(a[0]) && /[?&]callback=__perchG/.test(a[0]) && /[?&]loading=async/.test(a[0]) && (o.again || {}).js === 1 && (o.again || {}).maps === 1 && o.form && o.byForm === 1,
    'perch 20 (5): Google\'s map script is not loaded at start; it loads once (the key from /api/config) when the Map is first opened, one map serves every visit to the Map, and the New job form starts it too (for the suggestions)', { before: b, after: a, again: o.again, byForm: o.byForm }); }

/* the New job address: Google's suggestions as one types */
const ACST20 = () => { const b = document.getElementById('njAc'), a = document.getElementById('njAddr'); if (!a) return null; const ar = a.getBoundingClientRect(), rows = b ? [...b.querySelectorAll('.acrow')] : [];
  return { list: !!b, rows: rows.map(r => r.innerText.replace(/\s+/g, ' ').trim()), h: rows.map(r => Math.round(r.getBoundingClientRect().height)), fs: rows.map(r => getComputedStyle(r).fontSize), below: b ? Math.round(b.getBoundingClientRect().top - ar.bottom) : null, by: b ? ((b.querySelector('.acby') || {}).textContent || '') : '',
    attrs: ['autocomplete', 'autocorrect', 'spellcheck', 'autocapitalize', 'role', 'aria-controls'].map(k => k + '=' + a.getAttribute(k)).join(' '), afs: getComputedStyle(a).fontSize, value: a.value, where: ((document.getElementById('njWhere') || {}).textContent || '') }; };
await RUN20('address suggestions', {}, [FAKE_L, FETCH16], async (pg, o) => {
  await pg.goto(P20); await READY19(pg);
  o.open = await NJOPEN16(pg); await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick]'), null, 5000); o.a0 = await EV15(pg, ACST20);
  await pg.fill('#njName', 'Test Gumdrop').catch(() => {}); await pg.fill('#njPhone', '937-555-0142').catch(() => {});
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sam', { delay: 40 }).catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#njAc .acrow').length > 0, null, 4000); await pg.waitForTimeout(150);
  o.a1 = await EV15(pg, ACST20); o.asks = await EV15(pg, () => window.__L.gasks.slice());
  await CLK15(pg, '#njAc .acrow >> nth=0'); await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '21 Sample St, Testville, OH 45999', null, 4000); await pg.waitForTimeout(150);
  o.a2 = await EV15(pg, ACST20); o.fields = await EV15(pg, () => window.__L.gfields.slice()); o.pgeo = await LS19(pg, 'pgeo:21 Sample St, Testville, OH 45999');
  /* a pick ends the session: typing again starts a new one; so does leaving the form */
  const n1 = (o.asks || []).length || 0; await pg.fill('#njAddr', '').catch(() => {}); await pg.type('#njAddr', '9 Te', { delay: 40 }).catch(() => {}); await WAITF(pg, (n) => window.__L.gasks.length > n, n1, 4000); await pg.waitForTimeout(300);
  o.k2 = await EV15(pg, (n) => window.__L.gasks.slice(n), n1); const n2 = n1 + ((Array.isArray(o.k2) ? o.k2 : []).length);
  o.back = await CLK15(pg, '#njBack'); await WAITF(pg, () => !!document.getElementById('njOpen'), null, 3000); await CLK15(pg, '#njOpen'); o.open2 = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000);
  await pg.fill('#njName', 'Test Gumdrop').catch(() => {}); await pg.fill('#njPhone', '937-555-0142').catch(() => {});
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sa', { delay: 40 }).catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#njAc .acrow').length > 0, null, 4000); await pg.waitForTimeout(150);
  o.k3 = await EV15(pg, (n) => window.__L.gasks.slice(n), n2);
  await CLK15(pg, '#njAc .acrow >> nth=0'); await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '21 Sample St, Testville, OH 45999', null, 4000);
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njMake'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); await pg.waitForTimeout(300);
  o.row = await EV15(pg, PROJINS16);
  o.google = await EV15(pg, () => JSON.stringify({ g: window.__L.gasks, fl: window.__L.gfields, f: (window.__fwdAsk || []).map(x => x.s), r: window.__geoAsk || [] }));
}, PHONE19);
{ const o = LD['address suggestions'] || {}, a0 = o.a0 || {}, a1 = o.a1 || {}, a2 = o.a2 || {}, asks = Array.isArray(o.asks) ? o.asks : [], k1 = asks[asks.length - 1] || {}, rows = Array.isArray(o.row) ? o.row : [], r = rows[0] || {}, k2 = Array.isArray(o.k2) ? o.k2 : [], k3 = Array.isArray(o.k3) ? o.k3 : [];
  let ck = {}; try { ck = JSON.parse(r.checklist || '{}') || {}; } catch (e) {}
  let pgv = null; try { pgv = JSON.parse(o.pgeo || 'null'); } catch (e) {}
  ok(o.open && a0.attrs === 'autocomplete=off autocorrect=off spellcheck=false autocapitalize=words role=combobox aria-controls=njAc' && a0.afs === '16px' && a1.list && a1.rows.length === 2 && /^21 Sample St/.test(a1.rows[0]) && a1.h.every(h => h >= 44) && a1.fs.every(f => f === '16px') && a1.below >= 0 && a1.by === 'Google Maps',
    'perch 20 (5): the New job address suggests addresses as one types (Google Places): 16px text, rows 44px or taller, under the field, marked Google Maps; the field has autocorrect and spellcheck off and capitalises words', { a0, a1 });
  ok(asks.length >= 1 && k1.input === '21 Sam' && (k1.types || []).join() === 'street_address,premise,subpremise,route' && (k1.region || []).join() === 'us' && !!k1.bias && k1.bias.radius === 10000 && Math.abs(k1.bias.center.lat - 39.8876) < 1e-6 && Math.abs(k1.bias.center.lng + 84.1994) < 1e-6 && asks.every(x => x.tok === asks[0].tok && x.tok != null),
    'perch 20 (5): the suggestions are addresses only, in the US, near the phone (10 km), one session token for the form', asks);
  ok(JSON.stringify(o.fields) === '[["formattedAddress","addressComponents","location"]]' && a2.value === '21 Sample St, Testville, OH 45999' && !a2.list && a2.where === 'Check the address, then start the job.' && !!pgv && pgv.lat === 39.95 && pgv.lng === -84.3 && pgv.place_id === 'test-place-1',
    'perch 20 (5): a pick asks Google for three fields only (formatted address, its parts, its point), fills the field and asks the person to check it; Google\'s point is kept on this device only', { fields: o.fields, a2, pgeo: pgv });
  ok(rows.length === 1 && r.street === '21 Sample Street' && r.city === 'Testville' && r.state === 'OH' && r.zip === '45999' && r.address === '21 Sample St, Testville, OH 45999' && !('geo' in ck) && !/39\.95|-84\.3\b/.test(JSON.stringify(r)), 'perch 20 (5): the job is saved with the picked address split into street, town, state and zip, and no Google point is written to the database (the phone was not at that address)', { r, ck });
  const t1 = (asks[0] || {}).tok, t2 = (k2[0] || {}).tok;
  ok(k2.length >= 1 && k2.every(x => x.tok != null && x.tok === t2 && x.tok !== t1) && o.back && o.open2 && k3.length >= 1 && k3.every(x => x.tok != null && x.tok !== t1 && x.tok !== t2) && /Gumdrop/.test(JSON.stringify(r)) && !/Gumdrop|555|%40|@/.test(o.google || 'x'),
    'perch 20 (5): a pick ends the suggestions\' session (typing again starts a new token) and so does leaving the form; the name and phone typed in the form never go to Google', { t1, k2, k3, back: o.back, open2: o.open2, google: (o.google || '').slice(0, 400) }); }
/* at a computer with no location given: the suggestions lean on Dayton (50 km), and the keyboard picks one */
await RUN20('address suggestions, computer', {}, [FAKE_L, FETCH16], async (pg, o, c) => {
  await c.clearPermissions(); await pg.goto(P20); await READY19(pg);
  o.open = await NJOPEN16(pg, true); await pg.waitForTimeout(400);
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sam', { delay: 40 }).catch(() => {}); o.list = await WAITF(pg, () => document.querySelectorAll('#njAc .acrow').length > 0, null, 4000);
  o.ask = await EV15(pg, () => window.__L.gasks.slice(-1)[0] || null);
  await pg.keyboard.press('ArrowDown'); await pg.waitForTimeout(80); o.sel = await EV15(pg, () => [...document.querySelectorAll('#njAc .acrow')].map(b => b.getAttribute('aria-selected')).join() + ' ' + document.getElementById('njAddr').getAttribute('aria-activedescendant'));
  await pg.keyboard.press('Enter'); o.filled = await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '21 Sample St, Testville, OH 45999', null, 4000);
}, { vp: DESK });
{ const o = LD['address suggestions, computer'] || {}, k = o.ask || {};
  ok(o.open && o.list && !!k.bias && k.bias.radius === 50000 && Math.abs(k.bias.center.lat - 39.7589) < 1e-6 && Math.abs(k.bias.center.lng + 84.1916) < 1e-6 && o.sel === 'true,false njAc0' && o.filled, 'perch 20 (5): with no location the suggestions lean on Dayton (50 km); at a computer the arrow keys and Enter pick one', { ask: k, sel: o.sel, filled: o.filled }); }
await RUN20('address suggestions refused', { __acFail: true }, [FAKE_L, FETCH16], async (pg, o) => {
  await pg.goto(P20); await READY19(pg); o.open = await NJOPEN16(pg); await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick]'), null, 5000);
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '9 Typed Ave, Sampletown, OH 45998', { delay: 15 }).catch(() => {}); await pg.waitForTimeout(800);
  o.a = await EV15(pg, ACST20); o.asks = await EV15(pg, () => window.__L.gasks.length);
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njMake'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); o.row = await EV15(pg, PROJINS16);
}, PHONE19);
{ const o = LD['address suggestions refused'] || {}, a = o.a || {}, r = (Array.isArray(o.row) ? o.row : [])[0] || {};
  ok(o.open && o.asks >= 1 && !a.list && a.value === '9 Typed Ave, Sampletown, OH 45998' && r.street === '9 Typed Ave' && r.city === 'Sampletown' && r.state === 'OH' && r.zip === '45998', 'perch 20 (5): when Google refuses the suggestions the field is plain typing: no list, and the typed address is split and saved', { a, asks: o.asks, r }); }

/* "New job here": the nearest addresses to pick, the phone's own point stays the pin */
const AC20 = (n) => [{ long_name: String(n), short_name: String(n), types: ['street_number'] }, { long_name: 'Sample Street', short_name: 'Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }, { long_name: '45999', short_name: '45999', types: ['postal_code'] }];
const REV20 = [[25, 39.8880, -84.1990, 'street_address'], [21, 39.8876, -84.1994, 'street_address'], [30, 39.8900, -84.1960, 'premise'], [21, 39.8876, -84.1994, 'street_address'], [40, 39.8950, -84.1900, 'street_address']].map(([n, la, lo, t]) => ({ types: [t], formatted_address: n + ' Sample St, Testville, OH 45999, USA', geometry: { location: { lat: la, lng: lo } }, address_components: AC20(n) }));
await RUN20('nearest addresses', { __revAns: REV20 }, [FETCH16], async (pg, o) => {
  await pg.goto(P20); await READY19(pg); o.open = await NJOPEN16(pg); await WAITF(pg, () => document.querySelectorAll('#njPicks [data-njpick]').length > 0, null, 5000); await pg.waitForTimeout(300);
  const PK = () => ({ picks: [...document.querySelectorAll('#njPicks [data-njpick]')].map(b => b.textContent.trim()), pressed: [...document.querySelectorAll('#njPicks [data-njpick]')].map(b => b.getAttribute('aria-pressed')).join(), value: document.getElementById('njAddr').value, where: document.getElementById('njWhere').textContent, head: ((document.querySelector('#njPicks .njpicks b') || {}).textContent || ''), h: [...document.querySelectorAll('#njPicks [data-njpick]')].map(b => Math.round(b.getBoundingClientRect().height)), focus: document.activeElement ? document.activeElement.getAttribute('data-njpick') : null });
  o.p0 = await EV15(pg, PK); await CLK15(pg, '#njPicks [data-njpick="1"]'); await pg.waitForTimeout(200); o.p1 = await EV15(pg, PK);
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njMake'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); o.row = await EV15(pg, PROJINS16);
}, PHONE19);
{ const o = LD['nearest addresses'] || {}, p0 = o.p0 || {}, p1 = o.p1 || {}, r = (Array.isArray(o.row) ? o.row : [])[0] || {}; let ck = {}; try { ck = JSON.parse(r.checklist || '{}') || {}; } catch (e) {}
  ok(o.open && (p0.picks || []).join('|') === '21 Sample St, Testville, OH 45999|25 Sample St, Testville, OH 45999|30 Sample St, Testville, OH 45999' && p0.value === '' && p0.where === 'Pick the address you are at, or type it.' && p0.head === 'Addresses near you' && (p0.h || []).every(h => h >= 44),
    'perch 20 (5): New job here offers the three nearest addresses to pick (nearest first, each once), and fills nothing in by itself', p0);
  ok(p1.value === '25 Sample St, Testville, OH 45999' && p1.where === 'Address from where you are.' && p1.pressed === 'false,true,false' && p1.focus === '1' && r.street === '25 Sample Street' && !!ck.geo && ck.geo.lat === 39.8876 && ck.geo.lon === -84.1994 && !/39\.888\b|39\.89\b/.test(JSON.stringify(r)), 'perch 20 (5): a picked address fills the field (the picked button keeps the focus), and the job\'s pin is the phone\'s own point (not Google\'s point for the address)', { p1, r, geo: ck.geo }); }

/* the map's points: Google's, kept on this device for 30 days ("pgeo:"); the Cardinal app's "geo:" never read; nothing
   written to the database */
const OLDPGEO20 = () => { try { localStorage.setItem('pgeo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.6, lng: -84.1, place_id: 'old', at: Date.now() - 31 * 864e5 })); localStorage.setItem('geo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lon: -84.171 })); localStorage.setItem('geo:7 Gum St, Dayton, OH', JSON.stringify({ lat: 39.79, lon: -84.22 })); } catch (e) {} };
const GETSPY20 = () => { const gi = Storage.prototype.getItem; window.__gi20 = []; Storage.prototype.getItem = function (k) { window.__gi20.push(String(k)); return gi.call(this, k); }; };
await RUN20('map points on this device', { __geoFwd: { '1 Alder Way, Dayton, OH': [39.705, -84.175], '7 Gum St, Dayton, OH': [39.78, -84.21] } }, [FAKE_L, FETCH16, OLDPGEO20, GETSPY20], async (pg, o) => {
  await pg.goto(P20); await READY19(pg); await NAV19(pg, 'map');
  o.done = await WAITF(pg, () => (document.getElementById('mapcount') || {}).textContent === '4 of 5' && !/Finding/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 9000);
  o.s = await EV15(pg, () => { const g = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return 'bad'; } }, a = g('pgeo:1 Alder Way, Dayton, OH'), b = g('pgeo:7 Gum St, Dayton, OH'), f = window.__fwdAsk || [];
    return { alder: a, gum: b, fresh: !!a && Date.now() - a.at < 60000, geoReads: window.__gi20.filter(k => /^geo:/.test(k)), fwd: f.map(x => decodeURIComponent((/[?&]address=([^&]*)/.exec(x.s) || [])[1] || '')), gaps: f.map((x, i) => i ? x.t - f[i - 1].t : 999).slice(1), dbw: window.__calls.updates.length + window.__calls.inserts.length, pins: window.__L.markers.filter(m => m.o.radius === 9).map(m => m.ll.join(',')).sort(), note: (document.getElementById('mapnote') || {}).textContent }; });
}, PHONE19);
{ const o = LD['map points on this device'] || {}, s = o.s || {}, f = s.fwd || [];
  ok(o.done && !!s.alder && s.alder.lat === 39.705 && s.alder.lng === -84.175 && s.alder.place_id === 'test-fwd' && s.fresh && !!s.gum && s.gum.lat === 39.78 && (s.pins || []).includes('39.705,-84.175') && !(s.pins || []).includes('39.6,-84.1') && f.includes('1 Alder Way, Dayton, OH') && f.includes('7 Gum St, Dayton, OH') && !f.some(x => /Birch|Cedar/.test(x)),
    'perch 20 (5): a client\'s map point is Google\'s, kept on this device ("pgeo:", with its place id and when); one older than 30 days counts as missing, is looked up again and replaced; a fresh one is not asked for again', s);
  ok(Array.isArray(s.geoReads) && s.geoReads.length === 0 && !(s.pins || []).includes('39.701,-84.171') && s.dbw === 0 && (s.gaps || []).every(x => x >= 300), 'perch 20 (5): the Cardinal app\'s own "geo:" points are never read, no Google point is written to the database, and the lookups go a few a second at most', { geoReads: s.geoReads, dbw: s.dbw, gaps: s.gaps }); }

/* finished roofs: the Census point is drawn as approximate (a soft blue halo); Google's point for the address (on this device)
   is drawn instead when there is one, and looked up a few a second */
const PASTPG20 = () => { try { localStorage.setItem('pgeo:12 Sample Ave, Dayton, OH 45400', JSON.stringify({ lat: 39.7605, lng: -84.1905, place_id: 'test', at: Date.now() })); } catch (e) {} };
const PST20 = () => { const ms = window.__L.markers, hs = ms.filter(m => m.o.radius === 16 && m.o.fillColor === '#0967D2' && m.o.interactive === false), sw = document.querySelector('#mapleg .apxleg i');
  return { edge: hs.map(m => [m.o.color, m.o.weight, m.o.strokeOpacity].join(' ')).filter((x, i, a) => a.indexOf(x) === i), rings: ms.filter(m => m.o.radius === 18 && /^#fff(fff)?$/i.test(m.o.color || '') && m.o.weight >= 2 && m.o.strokeOpacity === 1 && m.o.fillOpacity === 0 && m.o.interactive === false).map(m => m.ll.join(',')).sort(), swatch: sw ? getComputedStyle(sw).boxShadow : '',
    halos: hs.map(m => m.ll.join(',')).sort(), dots: ms.filter(m => m.o.radius === 9).map(m => m.ll.join(',')).sort(), leg: ((document.querySelector('#mapleg .apxleg') || {}).textContent || ''), count: (document.getElementById('mapcount') || {}).textContent, title: (ms.find(m => m.o.radius === 16) || { o: {} }).o.title, fwd: (window.__fwdAsk || []).map(x => x.t) }; };
for (const [k, ex, fl] of [['Census', [], {}], ['Google here', [PASTPG20], {}], ['looked up', [FETCH16], { __geoFwd: { '30 Sample Ave, Dayton, OH 45400': [39.7712, -84.1812] } }]]) {
  await RUN20('finished roofs, ' + k, fl, [FAKE_L].concat(ex), async (pg, o) => {
    await pg.goto(P20); await READY19(pg); await NAV19(pg, 'map'); await WAITF(pg, () => !!window.__L && window.__L.maps === 1, null, 6000);
    await CLK15(pg, '[data-mshow="done"]'); o.six = await WAITF(pg, () => (document.getElementById('mapcount') || {}).textContent === '6 of 7', null, 6000);
    if (k === 'looked up') await WAITF(pg, () => window.__L.markers.some(m => m.o.radius === 9 && m.ll[0] === 39.7712) && (window.__fwdAsk || []).length >= 6, null, 9000);
    await pg.waitForTimeout(300); o.s = await EV15(pg, PST20);
  }, PHONE19);
}
{ const c = LD['finished roofs, Census'] || {}, cs = c.s || {}, g = LD['finished roofs, Google here'] || {}, gs = g.s || {}, l = LD['finished roofs, looked up'] || {}, ls = l.s || {}, fw = ls.fwd || [];
  ok(c.six && (cs.halos || []).length === 6 && (cs.halos || []).join() === (cs.dots || []).join() && cs.leg === 'Blue halo: place is approximate' && cs.title === 'Approximate place', 'perch 20 (5): a finished roof placed only by its Census point is drawn as approximate: a soft blue halo under its pin, and the legend says so', cs);
  ok(g.six && (gs.halos || []).length === 5 && (gs.dots || []).includes('39.7605,-84.1905') && !(gs.dots || []).includes('39.76,-84.19') && !(gs.halos || []).includes('39.7605,-84.1905'), 'perch 20 (5): a finished roof whose address has Google\'s point on this device is drawn there, with no halo', gs);
  ok(l.six && (ls.dots || []).includes('39.7712,-84.1812') && !(ls.dots || []).includes('39.77,-84.18') && (ls.halos || []).length === 5 && fw.length >= 6 && fw.length <= 40 && fw.slice(1).every((t, i) => t - fw[i] >= 300), 'perch 20 (5): the approximate roofs are looked up with Google a few a second (40 at most at a time) and move to Google\'s point, losing their halo', { dots: ls.dots, halos: ls.halos, asks: fw.length });
  const lum = (h) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }, cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  ok(c.six && JSON.stringify(cs.edge) === '["#0967D2 2 1"]' && (cs.rings || []).join() === (cs.halos || []).join() && (gs.rings || []).join() === (gs.halos || []).join() && (ls.rings || []).join() === (ls.halos || []).join() && /rgb\(9, 103, 210\) 0px 0px 0px 2px inset/.test(cs.swatch || '') && cr('#0967D2', '#ffffff') >= 3,
    'perch 20 (5), after the review: the approximate halo has a solid 2px blue edge (#0967D2, ' + cr('#0967D2', '#ffffff').toFixed(1) + ':1 on white) with a white ring outside it, so it shows 3:1 or better on the map and the satellite; the ring goes with the halo when Google\'s point is found; the legend\'s swatch has the same 2px blue edge', { edge: cs.edge, rings: (cs.rings || []).length, halos: (cs.halos || []).length, after: [(ls.rings || []).length, (ls.halos || []).length], swatch: cs.swatch }); }

/* ---- 6. Move to bin ---- */
await RUN20('bin, before the SQL', IMG20, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(400);
  o.probe = await EV15(pg, () => window.__calls.selects.filter(s => s.table === 'project_photos' && /binned_/.test(s.cols || '')).map(s => s.cols));
  o.tiles = await EV15(pg, () => document.querySelectorAll('#gal .ph[data-ph]').length);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]'); await pg.waitForTimeout(150); o.sel = await EV15(pg, SELST20); await CLK15(pg, '#selX');
  await VOPEN20(pg, 'p1'); await MORE20(pg); o.fix = await EV15(pg, FIX20); await CLK15(pg, '#vPanel [data-fx="close"]'); await CLK15(pg, '#vClose'); await pg.waitForTimeout(200);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
  o.menu = await EV15(pg, () => [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'));
}, PHONE19);
{ const o = LD['bin, before the SQL'] || {};
  ok(o.open && JSON.stringify(o.probe) === '["id,shot_key,binned_at"]' && o.tiles >= 3 && /selShare/.test((o.sel || {}).acts || '') && !/selBin/.test((o.sel || {}).acts || 'selBin') && /^cap\|tag$/.test((o.fix || {}).rows || '') && o.menu === ROWS19,
    'perch 20 (6): before the bin\'s SQL has run, Perch asks once whether the bin is there, sees the column is missing, and shows no bin anywhere (no Move to bin, no Bin page); the photos load as before', { probe: o.probe, tiles: o.tiles, sel: o.sel, fix: o.fix, menu: o.menu }); }

await RUN20('bin, the taker', { __bin20: true, __keep20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(300);
  o.t0 = await EV15(pg, () => ({ total: window.Perch.state.total, meta: (window.Perch.state.meta.a1 || {}).n }));
  await VOPEN20(pg, 'p1'); await MORE20(pg); o.fix = await EV15(pg, FIX20);
  o.bin = await CLK15(pg, '#vPanel [data-fx="bin"]'); await WAITF(pg, () => !document.getElementById('viewer'), null, 4000); await pg.waitForTimeout(250);
  o.upd = await EV15(pg, UPD20); o.toast = await TOAST20(pg);
  o.t1 = await EV15(pg, () => ({ total: window.Perch.state.total, meta: (window.Perch.state.meta.a1 || {}).n, gone: !document.querySelector('#gal .ph[data-ph="p1"]'), inList: window.Perch.state.photos.some(x => x.id === 'p1') }));
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p2"]'); await CLK15(pg, '#gal .ph[data-ph="p3"]'); o.bb = await CLK15(pg, '#selBin'); await WAITF(pg, () => !document.getElementById('selbar'), null, 4000); await pg.waitForTimeout(250);
  o.t2 = await EV15(pg, () => ({ total: window.Perch.state.total, left: ['p2', 'p3'].filter(id => !!document.querySelector('#gal .ph[data-ph="' + id + '"]')) }));
  await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length > 0, null, 6000);
  o.rec = await EV15(pg, () => ['p1', 'p2', 'p3'].filter(id => !!document.querySelector('#rec [data-rec="' + id + '"]')));
  o.nav = await NAV19(pg, 'bin'); await WAITF(pg, () => document.querySelectorAll('.binrow').length >= 3, null, 6000);
  o.page = await EV15(pg, () => ({ h1: ((document.querySelector('.top h1') || {}).textContent || ''), ids: [...document.querySelectorAll('.binrow')].map(r => r.getAttribute('data-binph')).sort().join(), text: ((document.querySelector('.binrow') || {}).innerText || '').replace(/\s+/g, ' '), note: ((document.querySelector('.binnote') || {}).textContent || ''), restore: [...document.querySelectorAll('.binrow [data-restore]')].map(b => Math.round(b.getBoundingClientRect().height)) }));
  await CLK15(pg, '[data-restore="p1"]'); await WAITF(pg, () => !document.querySelector('.binrow[data-binph="p1"]'), null, 4000); await pg.waitForTimeout(200);
  o.upd2 = await EV15(pg, UPD20); o.toast2 = await TOAST20(pg);
  await OPEN19(pg, 'a1'); await GALN20(pg); o.back = await EV15(pg, () => ({ p1: !!document.querySelector('#gal .ph[data-ph="p1"]'), p2: !!document.querySelector('#gal .ph[data-ph="p2"]') }));
}, PHONE19);
{ const o = LD['bin, the taker'] || {}, up = o.upd || [], u0 = up[0] || {}, p0 = u0.patch || {}, t0 = o.t0 || {}, t1 = o.t1 || {}, up2 = o.upd2 || [], last = (up2[up2.length - 1] || {}).patch || {};
  ok(o.open && /\|bin$/.test((o.fix || {}).rows || '') && o.bin && up.length === 1 && Object.keys(p0).sort().join() === 'binned_at,binned_by' && p0.binned_by === 'rep@cardinal.test' && !isNaN(Date.parse(p0.binned_at)) && JSON.stringify(u0.filters) === '[["id","p1"]]' && t1.gone && !t1.inList && t1.total === t0.total - 1 && t1.meta === t0.meta - 1 && /Moved to the bin/.test(o.toast || ''),
    'perch 20 (6): the person who took a photo can Move to bin from the viewer\'s menu: binned_at and binned_by are saved, and the photo is gone at once (the photos, the count)', { fix: o.fix, upd: up, t0, t1, toast: o.toast });
  ok(o.bb && (o.t2 || {}).left && o.t2.left.length === 0 && (o.t2 || {}).total === t0.total - 3 && Array.isArray(o.rec) && o.rec.length === 0, 'perch 20 (6): Move to bin from the selection bar bins every picked photo; binned photos are gone from Recents too', { t2: o.t2, rec: o.rec });
  ok(o.nav && (o.page || {}).h1 === 'Bin' && (o.page || {}).ids === 'p1,p2,p3' && /Binned by .+ · /.test((o.page || {}).text || '') && /Restore/.test((o.page || {}).text || '') && /^Your photos in the bin, for 30 days/.test((o.page || {}).note || '') && ((o.page || {}).restore || []).every(h => h >= 44),
    'perch 20 (6): the Bin page lists them with who binned each and when, and Restore (44px)', o.page);
  ok(last.binned_at === null && last.binned_by === null && Object.keys(last).length === 2 && /^Restored/.test(o.toast2 || '') && (o.back || {}).p1 === true && (o.back || {}).p2 === false, 'perch 20 (6): Restore clears the bin columns and the photo is back with its client (the others stay binned)', { last, toast: o.toast2, back: o.back }); }

await RUN20('bin, who may', { __bin20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'c3'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000); await pg.waitForTimeout(300);
  await VOPEN20(pg, 'c0'); await MORE20(pg); o.rep = await EV15(pg, FIX20); await CLK15(pg, '#vPanel [data-fx="close"]'); await CLK15(pg, '#vClose'); await pg.waitForTimeout(150);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="c0"]'); await pg.waitForTimeout(150); o.repSel = await EV15(pg, SELST20); await CLK15(pg, '#selX');
  o.open2 = await OPEN19(pg, 'c3', 'wide'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000); await pg.waitForTimeout(300);
  await VOPEN20(pg, 'c0'); await MORE20(pg); o.adm = await EV15(pg, FIX20);
  o.bin = await CLK15(pg, '#vPanel [data-fx="bin"]'); await WAITF(pg, () => !document.getElementById('viewer'), null, 4000); await pg.waitForTimeout(200);
  o.upd = await EV15(pg, UPD20); o.gone = await EV15(pg, () => !document.querySelector('#gal .ph[data-ph="c0"]'));
}, PHONE19);
{ const o = LD['bin, who may'] || {}, up = o.upd || [];
  ok(o.open && /^cap\|tag$/.test((o.rep || {}).rows || '') && (o.repSel || {}).n === '1 selected' && !/selBin|selOrig/.test((o.repSel || {}).acts || 'selBin') && /\|bin$/.test((o.adm || {}).rows || '') && o.bin && up.length === 1 && (up[0].patch || {}).binned_by === 'theo@cardinalrenovations.net' && o.gone,
    'perch 20 (6): only the person who took a photo, or Theo and Joan, may bin it: a rep gets no Move to bin on a photo the crew took; Theo does, and it goes', { rep: o.rep, repSel: o.repSel, adm: o.adm, upd: up }); }

for (const [who, q] of [['a rep', ''], ['the office', 'wide']]) {
  await RUN20('bin page, ' + who, { __bin20: true, __bin20old: true }, [], async (pg, o) => {
    await pg.goto(P20 + (q ? '?' + q : '')); o.ready = await READY19(pg); await pg.waitForTimeout(300); o.nav = await NAV19(pg, 'bin');
    await WAITF(pg, () => document.querySelectorAll('.binrow').length > 0, null, 6000); await pg.waitForTimeout(200);
    o.page = await EV15(pg, () => ({ ids: [...document.querySelectorAll('.binrow')].map(r => r.getAttribute('data-binph')).sort().join(), note: ((document.querySelector('.binnote') || {}).textContent || ''), rows: [...document.querySelectorAll('.binrow')].map(r => r.innerText.replace(/\s+/g, ' ').trim()) }));
  }, PHONE19);
}
{ const r = LD['bin page, a rep'] || {}, a = LD['bin page, the office'] || {};
  ok(r.nav && (r.page || {}).ids === 'bn1' && /^Your photos in the bin/.test((r.page || {}).note || '') && a.nav && (a.page || {}).ids === 'bn1,bn2' && /^Photos anyone moved to the bin/.test((a.page || {}).note || '') && ((a.page || {}).rows || []).every(t => /Binned by .+ · .+ago|Binned by .+ · /.test(t) && /Restore/.test(t)),
    'perch 20 (6): the Bin page shows a rep their own binned photos and Theo and Joan everyone\'s, each with who binned it and Restore; a photo binned more than 30 days ago is not listed', { rep: r.page, office: a.page }); }

await RUN20('bin, kept out of every view', { __bin20: true, __bin20old: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(400);
  o.a1 = await EV15(pg, () => ({ total: window.Perch.state.total, list: window.Perch.state.photos.filter(x => /^bn/.test(x.id)).length, meta: (window.Perch.state.meta.a1 || {}).n }));
  await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length > 0, null, 6000);
  o.rec = await EV15(pg, () => [...document.querySelectorAll('[data-rec]')].map(t => t.getAttribute('data-rec')).filter(id => /^bn/.test(id)).concat((window.Perch.state.recents || []).reduce((a, g) => a.concat(g.rows), []).map(x => x.id).filter(id => /^bn/.test(id))));
}, PHONE19);
{ const o = LD['bin, kept out of every view'] || {}, a = o.a1 || {};
  ok(o.open && a.total === 130 && a.list === 0 && a.meta === 130 && Array.isArray(o.rec) && o.rec.length === 0, 'perch 20 (6): a binned photo is in no view: not in the client\'s photos or their count, not in Recents', { a1: a, rec: o.rec }); }

/* after the review: two fast taps on Move to bin (the bar, or the viewer's menu) bin the photos once: one write each,
   the count down once */
await RUN20('bin, two fast taps', { __bin20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  o.n0 = await EV15(pg, () => ({ meta: window.Perch.state.meta.a1.n, total: window.Perch.state.total }));
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p4"]'); await CLK15(pg, '#gal .ph[data-ph="p5"]');
  o.tap = await EV15(pg, () => { const b = document.getElementById('selBin'); if (!b) return false; b.click(); b.click(); return true; }); await pg.waitForTimeout(1500);
  o.n1 = await EV15(pg, () => ({ meta: window.Perch.state.meta.a1.n, total: window.Perch.state.total })); o.u1 = ((await EV15(pg, UPD20)) || []).length;
  await VOPEN20(pg, 'p6'); await MORE20(pg);
  o.vtap = await EV15(pg, () => { const b = document.querySelector('#vPanel [data-fx="bin"]'); if (!b) return false; b.click(); b.click(); return true; }); await pg.waitForTimeout(1500);
  o.n2 = await EV15(pg, () => ({ meta: window.Perch.state.meta.a1.n, total: window.Perch.state.total })); o.u2 = ((await EV15(pg, UPD20)) || []).length;
}, PHONE19);
{ const o = LD['bin, two fast taps'] || {}, n0 = o.n0 || {}, n1 = o.n1 || {}, n2 = o.n2 || {};
  ok(o.open && o.tap && n0.meta - n1.meta === 2 && n0.total - n1.total === 2 && o.u1 === 2 && o.vtap && n1.meta - n2.meta === 1 && n1.total - n2.total === 1 && o.u2 === 3,
    'perch 20 (6), after the review: two fast taps on Move to bin (on the bar, and in the viewer\'s menu) bin each photo once: one write a photo, the counts down once', { n0, n1, n2, u1: o.u1, u2: o.u2 }); }

/* after the review: one failed or slow look for the bin must not turn the bin off for the visit. The look is asked again
   (here every 1.2 s), and when it answers the counts, Recents and the open client are read again with binned photos left
   out; a device that has seen the bin keeps leaving them out while the look keeps failing */
const PROBE20 = () => { const c = window.PERCH_TEST_CLIENT, f0 = c.from; window.__probes = 0;
  c.from = (name) => { const q = f0(name); if (name !== 'project_photos') return q; const s0 = q.select;
    q.select = (cols, op) => { const r = s0(cols, op); if (cols !== 'id,shot_key,binned_at') return r; const n = ++window.__probes, t0 = q.then, m = window.__probeMode;
      if ((m === 'e503' && n === 1) || m === 'e503all') q.then = (res) => Promise.resolve({ data: null, error: { code: '', message: 'Service Unavailable', details: null, hint: null }, status: 503 }).then(res);
      else if (m === 'slow' && n === 1) q.then = (res) => new Promise(z => setTimeout(z, window.__probeMs || 5000)).then(() => t0.call(q, res));
      return r; }; return q; }; };
const BINSEEN20 = () => { try { localStorage.setItem('perch.bin', '1'); } catch (e) {} };
const BINST20 = () => ({ meta: (window.Perch.state.meta.a1 || {}).n, total: window.Perch.state.total, list: window.Perch.state.photos.filter(x => /^bn/.test(x.id)).length, probes: window.__probes, kept: localStorage.getItem('perch.bin') });
for (const [k, fl, ex] of [['a 503', { __probeMode: 'e503' }, [PROBE20]], ['slow', { __probeMode: 'slow', __probeMs: 5000 }, [PROBE20]], ['failing, seen before', { __probeMode: 'e503all' }, [PROBE20, BINSEEN20]]]) {
  await RUN20('bin, the look ' + k, Object.assign({ __bin20: true, __bin20old: true, PERCH_BIN_RETRY_MS: 1200 }, fl), ex, async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); o.s0 = await EV15(pg, BINST20);
    o.fixed = await WAITF(pg, () => (window.Perch.state.meta.a1 || {}).n === 130 && window.Perch.state.total === 130 && window.__probes >= 2, null, 14000); await pg.waitForTimeout(500);
    o.s1 = await EV15(pg, BINST20);
    await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length > 0, null, 6000);
    o.rec = await EV15(pg, () => [...document.querySelectorAll('[data-rec]')].map(t => t.getAttribute('data-rec')).filter(id => /^bn/.test(id)));
    await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
    o.menu = await EV15(pg, () => [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'));
  }, PHONE19);
  { const o = LD['bin, the look ' + k] || {}, s1 = o.s1 || {};
    ok(o.open && o.fixed && s1.meta === 130 && s1.total === 130 && s1.list === 0 && Array.isArray(o.rec) && o.rec.length === 0 && /(^|\|)Bin(\||$)/.test(o.menu || '') && s1.kept === '1',
      'perch 20 (6), after the review (the look for the bin ' + k + '): ' + (k === 'failing, seen before' ? 'a device that has seen the bin keeps leaving binned photos out while the look keeps failing, and keeps asking' : 'the bin is asked again; when it answers, the counts, Recents and the open client are read again with the binned photos left out, and the Bin page is in the menu'), { s0: o.s0, s1, rec: o.rec, menu: o.menu }); }
}

/* after the review: Google's points kept on this device go when the person signs out (and any older than 30 days go when
   Perch starts) */
const OLDPG20 = () => { try { localStorage.setItem('pgeo:9 Sample Old Rd, Dayton, OH', JSON.stringify({ lat: 39.7, lng: -84.2, place_id: 'old', at: Date.now() - 31 * 864e5 })); } catch (e) {} };
const PGK20 = () => Object.keys(localStorage).filter(k => k.indexOf('pgeo:') === 0).sort();
await RUN20('google points, signed out', {}, [OLDPG20, ALDERPT20], async (pg, o) => {
  await pg.goto(P20); o.ready = await READY19(pg); await pg.waitForTimeout(300); o.k0 = await EV15(pg, PGK20);
  o.so = await SIGNOUT15(pg); await pg.waitForTimeout(200); o.k1 = await EV15(pg, PGK20);
}, PHONE19);
{ const o = LD['google points, signed out'] || {}, k0 = o.k0 || [], k1 = o.k1 || ['x'];
  ok(o.ready && k0.length >= 1 && !k0.includes('pgeo:9 Sample Old Rd, Dayton, OH') && k0.includes('pgeo:1 Alder Way, Dayton, OH') && o.so && k1.length === 0,
    'perch 20 (5), after the review: the map points for addresses kept on this device ("pgeo:") go at Sign out, and one older than 30 days is gone when Perch starts', { k0, k1 }); }

/* ---- the floors on every new screen, at a phone, an iPad, a computer and an ultrawide ---- */
for (const [sz, o20] of SIZES19) {
  const key = 'floors ' + sz, desk = /^(1720|3440)/.test(sz);
  await RUN20(key, Object.assign({ __bin20: true, __bin20old: true, __cc20: true }, IMG20), [FAKE_L, FETCH16, CCF20], async (pg, o) => {
    const st = async (name, fn) => { try { await fn(); } catch (e) { (o.sw = o.sw || []).push({ name, there: false, err: String(e).slice(0, 120), n: 0, low: [], soonBad: [], bad: [], tiny: [] }); } };
    await st('selection bar', async () => { await OPEN19(pg, 'a1', 'wide'); await GALN20(pg);   /* Theo: Move to another client is offered to the office only */ await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]'); await CLK15(pg, '#gal .ph[data-ph="p2"]'); await pg.waitForTimeout(150);
      await SW19(pg, o, 'selection bar', '#selbar', null, '#selbar #selBin'); await CLK15(pg, '#selX'); await pg.waitForTimeout(100); });
    await st('fix', async () => { await VOPEN20(pg, 'p1'); await MORE20(pg); await SW19(pg, o, 'fix menu', '#vPanel', null, '#vPanel [data-fx="bin"]');
      await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500); await SW19(pg, o, 'caption', '#vPanel', null, '#fxCap');
      await CLK15(pg, '#vPanel [data-fx="menu"]'); await CLK15(pg, '#vPanel [data-fx="move"]'); await WAITF(pg, () => !!document.getElementById('fxQ'), null, 2500); await SW19(pg, o, 'move list', '#vPanel', null, '#vPanel [data-mv]');
      await CLK15(pg, '#vPanel [data-mv="c3"]'); await pg.waitForTimeout(100); await SW19(pg, o, 'move confirm', '#vPanel', null, '#vPanel [data-fx="mvgo"]');
      await CLK15(pg, '#vPanel [data-fx="menu"]'); await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(100); await SW19(pg, o, 'tags', '#vPanel', null, '#vPanel [data-fx="mark"]');
      await CLK15(pg, '#vPanel [data-fx="close"]'); await CLK15(pg, '#vClose'); await pg.waitForTimeout(100); });
    await st('CompanyCam', async () => { await CLK15(pg, '#ccShow'); await WAITF(pg, () => !!document.querySelector('#ccsec [data-ccph]'), null, 5000); await SW19(pg, o, 'CompanyCam', '#ccsec', null, '#ccsec [data-ccph] em');
      await CLK15(pg, '#ccsec [data-ccph] >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000); await SW19(pg, o, 'CompanyCam photo', '#viewer', null, '#viewer[aria-label="CompanyCam photo"]'); await CLK15(pg, '#vClose'); });
    await st('shot list', async () => { await OPEN19(pg, 'c3'); await BYSHOT32(pg); await WAITF(pg, () => !!document.querySelector('#gal [data-cant]'), null, 6000); await SW19(pg, o, 'shot list', '#gal', null, '#gal [data-cant]');
      await CLK15(pg, '#gal [data-cant] >> nth=0'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500); await SW19(pg, o, 'can\'t take sheet', '#pick', null, '#pick [data-why]');
      await CLK15(pg, '#pick [data-why="other"]'); await pg.waitForTimeout(120); await SW19(pg, o, 'can\'t take, other', '#pick', null, '#cantOther:not([hidden]) #cantTxt'); await CLK15(pg, '#cantX'); await pg.waitForTimeout(100); });
    await st('bin page', async () => { await NAV19(pg, 'bin'); await WAITF(pg, () => !!document.querySelector('.binrow'), null, 6000); await SW19(pg, o, 'bin page', '#app main', null, '.binrow [data-restore]'); });
    await st('map', async () => { await NAV19(pg, 'map'); await WAITF(pg, () => !!document.querySelector('[data-mtype]'), null, 6000); await SW19(pg, o, 'map type', '#app main .top', null, '[data-mtype="sat"]'); });
    await st('new job', async () => { if (desk) { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.getElementById('njDesk'), null, 4000); await CLK15(pg, '#njDesk'); } else { await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.getElementById('njOpen'), null, 3000); await CLK15(pg, '#njOpen'); }
      await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick]'), null, 6000); await SW19(pg, o, 'nearest addresses', '#njPicks', null, '#njPicks [data-njpick]');
      await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sam', { delay: 40 }).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#njAc .acrow'), null, 4000); await SW19(pg, o, 'address suggestions', '#njAc', null, '#njAc .acrow'); });
  }, o20);
  ok(SWOK19(LD[key] || {}), 'perch 20 at ' + sz + ': every new screen keeps the floors (text 4.5:1 on its background, every tap 44px, no text under 11px): the selection bar, the fix menu, caption, move list and confirm, tags, CompanyCam and its photo, the shot list with Can\'t take it?, its sheet and Other, the Bin page, Map | Satellite, the nearest addresses and the address suggestions', (LD[key] || {}).sw);
}
/* ==================================================================================================================
   perch 21, Ask: each check below is red on perch 20 for the reason its line names. The server half runs the Cardinal
   app's api/assistant.js (ASSIST_JS, else ../api/assistant.js next to the Perch file) against a stub model and a fake
   database; the page half talks to a made-up /api/assistant inside the page. Made-up people, jobs and photos only ---- */
const { fileURLToPath: FU21 } = await import('url');
const OS21 = await import('os');
const API21 = path.resolve(process.env.ASSIST_JS || path.join(path.dirname(file), '..', 'api', 'assistant.js'));
const APIDIR21 = process.env.API21_DIR || (fs.existsSync(path.join(path.dirname(API21), 'companycam-job.js')) ? path.dirname(API21) : path.resolve(path.dirname(FU21(import.meta.url)), '..', '..', '..', '..', 'api'));
await T('perch 21: the server half (Ask in Perch mode)', async () => {
  const S = {};
  const tmp = fs.mkdtempSync(path.join(OS21.tmpdir(), 'perch21-'));
  const api = path.join(tmp, 'api'); fs.mkdirSync(api, { recursive: true });
  fs.copyFileSync(API21, path.join(api, 'assistant.js'));
  ['companycam-job.js', '_staff.js'].forEach(f => { const p = path.join(APIDIR21, f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(api, f)); });
  fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  const sdk = path.join(tmp, 'node_modules', '@anthropic-ai', 'sdk'); fs.mkdirSync(sdk, { recursive: true });
  fs.writeFileSync(path.join(sdk, 'package.json'), '{"name":"@anthropic-ai/sdk","type":"module","main":"index.js"}');
  fs.writeFileSync(path.join(sdk, 'index.js'), "function stream(p){ (globalThis.__REQS__ = globalThis.__REQS__ || []).push(JSON.parse(JSON.stringify(p))); const r = (globalThis.__SCRIPT__ || []).shift(); return { finalMessage: async () => { if (!r) throw new Error('script ran out'); return r; } }; }\nexport default class Anthropic { constructor(){ this.messages = { stream }; this.beta = { messages: { stream } }; } }\n");
  /* the perch 20 file, for "a request without Perch mode is answered exactly as before" */
  const prev = path.join(tmp, 'api', 'assistant_prev.js'); let prevSrc = '';
  try { prevSrc = execFileSync('git', ['show', 'ac2c868:api/assistant.js'], { cwd: path.dirname(APIDIR21), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { prevSrc = ''; }
  if (prevSrc) fs.writeFileSync(prev, prevSrc);
  process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
  const SRC = fs.readFileSync(API21, 'utf8');
  const M = await import(pathToFileURL(path.join(api, 'assistant.js')).href);
  const MP = prevSrc ? await import(pathToFileURL(prev).href) : null;
  const JOB = '11111111-2222-4333-8444-555555555555', JOB2 = '22222222-3333-4444-8555-666666666666';
  const EMAIL = { 'tok-theo': 'theo@cardinalrenovations.net', 'tok-joan': 'joan@cardinalrenovations.net', 'tok-jerry': 'jwamsley@cardinalrenovations.net', 'tok-alt': 'alt@cardinal.test' };
  const DB = { cc: [], pp: [] };
  const seen = []; const f0 = globalThis.fetch;
  const R = (st, o, total) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status: st, headers: Object.assign({ 'content-type': 'application/json' }, total != null ? { 'content-range': '0-0/' + total } : {}) });
  globalThis.fetch = async (u, o) => { const url = String(u), auth = ((o && o.headers) || {}).Authorization || '';
    seen.push({ url: decodeURIComponent(url), auth });
    if (/\/auth\/v1\/user$/.test(url)) { const e = EMAIL[auth.slice(7)]; return e ? R(200, { email: e }) : R(401, {}); }
    const q = decodeURIComponent(url.split('/rest/v1/')[1] || '');
    if (q.startsWith('team_profiles?email=eq.')) return R(200, auth === 'Bearer tok-alt' ? [] : [{ email: 'x' }]);
    if (q.startsWith('team_profiles?')) return R(200, [{ email: 'rep@cardinal.test', name: 'Robin Sample' }]);
    if (q.startsWith('projects?id=eq.' + JOB)) return R(200, [{ id: JOB, name: 'Test Alder', address: '1 Alder Way, Dayton, OH', checklist: { cc_project_id: 'LINK1' } }]);
    if (q.startsWith('projects?id=eq.' + JOB2)) return R(200, [{ id: JOB2, name: 'Test Birch', address: '7 Sample Rd, Dayton, OH 45400', checklist: {} }]);
    if (q.startsWith('projects?id=eq.33333333-4444-4555-8666-777777777777')) return R(200, [{ id: '33333333-4444-4555-8666-777777777777', name: 'Test Birch town', address: '7 Sample Rd', street: '7 Sample Rd', city: 'Dayton', state: 'OH', zip: '45400', checklist: {} }]);   /* perch 23 */
    if (q.startsWith('projects?id=eq.44444444-5555-4666-8777-888888888888')) return R(200, [{ id: '44444444-5555-4666-8777-888888888888', name: 'Test Birch no town', address: '7 Sample Rd', street: '7 Sample Rd', city: null, state: null, zip: null, checklist: {} }]);
    if (q.startsWith('projects?')) return R(200, []);
    if (q.startsWith('companycam_projects?id=eq.')) return R(200, [{ id: 'LINK1', name: 'Alder job', address: '1 Alder Way, Dayton, OH' }]);
    if (q.startsWith('companycam_projects?')) return R(200, [{ id: 'ccA', name: 'Birch one', address: '7 Sample Rd, Dayton, OH 45400' }, { id: 'ccB', name: 'Birch two', address: '7 Sample Rd, Dayton, OH 45401' }, { id: 'ccC', name: 'Other', address: '7 Other St, Dayton, OH 45400' }]);
    if (q.startsWith('companycam_photos?')) { const cnt = /\bselect=id&/.test(q) || /select=id$/.test(q.split('&')[0]); return R(200, cnt ? [] : DB.cc, cnt ? 7 : DB.cc.length + 10); }
    if (q.startsWith('project_photos?') && DB.noBin && /binned_at/.test(q)) return R(400, { code: '42703', message: 'column project_photos.binned_at does not exist' });   /* perch 22 */
    if (q.startsWith('project_photos?')) { const cnt = /^project_photos\?select=id&/.test(q); return R(200, cnt ? [] : DB.pp, cnt ? 3 : DB.pp.length); }
    return R(404, {}); };
  const call = async (tok, body) => { let st = 0, js = null; const res = { status(c) { st = c; return this; }, json(o) { js = o; return this; } };
    await M.default({ method: 'POST', headers: { authorization: 'Bearer ' + tok }, body }, res); return { st, js }; };
  const callP = async (tok, body) => { let st = 0, js = null; const res = { status(c) { st = c; return this; }, json(o) { js = o; return this; } };
    await MP.default({ method: 'POST', headers: { authorization: 'Bearer ' + tok }, body }, res); return { st, js }; };
  const say = (t) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }], usage: { input_tokens: 1, output_tokens: 1 } });
  const use = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu' + Math.random().toString(36).slice(2, 7), name, input }], usage: { input_tokens: 1, output_tokens: 1 } });
  const reset = (script) => { globalThis.__REQS__ = []; globalThis.__SCRIPT__ = script.slice(); seen.length = 0; };
  const quiet = console.log; console.log = () => {};
  try {
    /* (1) the Cardinal app's requests: the same tools, rules and model request as perch 20 */
    const theo = Object.assign({ email: 'theo@cardinalrenovations.net' }, M.PEOPLE['theo@cardinalrenovations.net']);
    S.same = !!MP && JSON.stringify(M.toolsFor(theo)) === JSON.stringify(MP.toolsFor(theo)) && M.RULES === MP.RULES && JSON.stringify(M.SCHEMA) === JSON.stringify(MP.SCHEMA);
    reset([say('Hello there.')]); const a1 = await call('tok-theo', { question: 'newest job?', history: [] }); const r1 = JSON.stringify(globalThis.__REQS__);
    let r0 = ''; if (MP) { reset([say('Hello there.')]); await callP('tok-theo', { question: 'newest job?', history: [] }); r0 = JSON.stringify(globalThis.__REQS__); }
    S.crm = { st: a1.st, reply: a1.js && a1.js.reply, sameReq: !!r0 && r0.replace(/Today is [^.]*\./, '') === r1.replace(/Today is [^.]*\./, '') };
    /* (2) Perch mode's tools */
    const pt = typeof M.perchTools === 'function' ? M.perchTools(theo) : M.toolsFor(theo, 'perch');
    const jerry = Object.assign({ email: 'jwamsley@cardinalrenovations.net' }, M.PEOPLE['jwamsley@cardinalrenovations.net']);
    const rt = typeof M.perchTools === 'function' ? M.perchTools(jerry) : M.toolsFor(jerry, 'perch');
    const en = (ts) => ((ts.find(t => t.name === 'db_select') || {}).input_schema || { properties: { table: { enum: [] } } }).properties.table.enum || [];
    const sents = String(M.PERCH_RULES || '').split(/(?<=\.)\s+|\n/).filter(s => /insurance|retail/i.test(s));
    S.tools = { names: pt.map(t => t.name).join(','), bad: en(pt).filter(t => /^(insurance_|claim_|estimates|contracts|collections|commissions|draws|crew|owner_)/.test(t)), repCC: en(rt).includes('companycam_photos'), rules2: sents.length, rulesHas: !!M.PERCH_RULES };
    /* (4) not on the team list; a bad job id */
    /* a test login the route serves (added here, not in the file) that has no team_profiles row */
    M.PEOPLE['alt@cardinal.test'] = { name: 'Alt', owner: false };
    reset([say('should not be called')]); const nt = await call('tok-alt', { question: 'photos?', history: [], context: { app: 'perch', project_id: null } });
    delete M.PEOPLE['alt@cardinal.test'];
    S.notStaff = { st: nt.st, reply: nt.js && nt.js.reply, model: globalThis.__REQS__.length };
    reset([say('x')]); const bad = await call('tok-theo', { question: 'photos?', context: { app: 'perch', project_id: 'a1' } });
    S.badId = { st: bad.st, err: bad.js && bad.js.error, model: globalThis.__REQS__.length };
    /* (5) find_photos: dates, words, linked and same-street CompanyCam jobs, the count of photos with no text */
    DB.cc = [{ id: 'X1', project_id: 'LINK1', captured_at: '2024-09-04T22:56:00Z', description: 'Sample brick side wall', creator_name: 'Sample Person', thumb_url: 'https://x.test/t.jpg', preview_url: 'https://x.test/p.jpg' },
      { id: 'X2', project_id: 'LINK1', captured_at: '2026-01-15T17:05:00Z', description: 'Retail sample words', ai_description: '', creator_name: 'Sample Person' }];
    DB.pp = [{ id: 'aaaaaaaa-1111-4111-8111-111111111111', project_id: JOB, created_at: '2024-09-05T15:00:00Z', taken_at: '2024-09-05T15:00:00Z', caption: 'Sample caption', storage_path: 'projects/x/y.jpg', created_by: 'rep@cardinal.test', lat: 39.1, lng: -84.1, data: 'data:image/gif;base64,AAAA' }];
    reset([use('find_photos', { job_id: JOB, before: '2026-02-10', words: ['brick', 'side wall'] }), say('The first one is [photo:cc:X1] and also [photo:cc:NOTREAD1].')]);
    const f1 = await call('tok-theo', { question: 'brick photos before Feb 10', history: [], context: { app: 'perch', project_id: JOB } });
    const ccReqs = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url);
    const grp = 'or=(description.ilike."*brick*",description.ilike."*side wall*",ai_description.ilike."*brick*",ai_description.ilike."*side wall*")';
    S.find = { feb: ccReqs.some(u => u.includes('captured_at=lt.2026-02-10T05:00:00Z')), words: ccReqs.filter(u => u.includes(grp)).length === 1 && ccReqs.every(u => (u.match(/or=\(/g) || []).length <= 1 || /and=/.test(u)),
      linked: ccReqs.length > 0 && ccReqs.every(u => u.includes('project_id=in.("LINK1")')), undesc: ccReqs.some(u => !/ilike/.test(u) && /is\.null/.test(u)), n: ccReqs.length };
    S.answer = { st: f1.st, refs: ((f1.js && f1.js.photos) || []).map(p => p.kind + ':' + p.id), noTok: !/\[photo:/.test((f1.js && f1.js.reply) || ''), when: ((f1.js && f1.js.photos) || [])[0] || null };
    const sent = JSON.stringify(globalThis.__REQS__);
    S.leak = ['storage_path', 'thumb_url', 'preview_url', '"lat"', '"lng"', 'data:', 'x.test', 'signedUrl'].filter(w => sent.includes(w));
    S.hidden = { model: !sent.includes('Retail sample'), kinds: (sent.match(/text_kind[^,]*hidden/g) || []).length };
    reset([use('find_photos', { job_id: JOB, before: '2026-07-10' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.july = seen.some(s => s.url.includes('captured_at=lt.2026-07-10T04:00:00Z'));
    reset([use('find_photos', { job_id: JOB2, source: 'companycam' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB2 } });
    const c2 = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url);
    S.street = { n: c2.length, ab: c2.length > 0 && c2.every(u => u.includes('project_id=in.("ccA")')), noC: !c2.some(u => u.includes('ccC')) && !c2.some(u => u.includes('ccB')) };
    /* (3) every Perch-mode request with the caller's own token */
    S.bearer = { all: seen.filter(s => /\/rest\/v1\//.test(s.url)).every(s => s.auth === 'Bearer tok-theo'), noKey: !/SERVICE_ROLE/.test(SRC) };
    /* a sales rep: no CompanyCam request even when asked for it */
    reset([use('find_photos', { job_id: JOB, source: 'companycam' }), say('Done.')]);
    await call('tok-jerry', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.rep = { cc: seen.filter(s => /companycam_/.test(s.url)).length, pp: seen.filter(s => /project_photos\?/.test(s.url)).length };
    /* (6) Eastern dates and times */
    const E = (iso) => { try { return M.eastern(iso); } catch (e) { return null; } };
    S.et = { a: E('2024-09-04T22:56:00Z'), b: E('2026-01-15T17:05:00Z') };
    /* (9) the two words: a rewrite once, then the fixed sentence */
    reset([use('find_photos', { job_id: JOB }), say('That was insurance work [photo:cc:X1].'), say('That was roof work.')]);
    const w1 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const w1n = globalThis.__REQS__.length;
    reset([use('find_photos', { job_id: JOB }), say('Retail [photo:cc:X1]'), say('Still retail.')]);
    const w2 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const x2 = ((f1.js && f1.js.photos) || []).length;
    S.words = { r1: w1.js && w1.js.reply, n1: w1n, r2: w2.js && w2.js.reply, n2: globalThis.__REQS__.length, kept: ((w2.js && w2.js.photos) || []).length, x2 };
    reset([use('find_photos', { job_id: JOB }), say('Here [photo:cc:X2].')]);
    const hx = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const hp = ((hx.js && hx.js.photos) || [])[0] || {};
    S.hidden.page = { text: hp.text, kind: hp.text_kind };
    /* (10) Show more: no model call */
    reset([say('should not be called')]);
    const mo = await call('tok-theo', { question: '', history: [], context: { app: 'perch', project_id: JOB, more: { input: { job_id: JOB }, offset: 1, total: 12, cursor: { pp: 1, cc: 0 } } } });
    S.more = { st: mo.st, model: globalThis.__REQS__.length, photos: ((mo.js && mo.js.photos) || []).length, reply: mo.js && mo.js.reply };
    /* ---- perch 22 (4): db_select's total and scrub, the bin, Show more from the photos shown ---- */
    const toolRes = () => { const out = []; (globalThis.__REQS__ || []).forEach(rq => (rq.messages || []).forEach(m => { if (Array.isArray(m.content)) m.content.forEach(b => { if (b && b.type === 'tool_result') out.push(b); }); })); return out; };
    const lastRes = () => { const l = toolRes(); return l[l.length - 1] || null; };
    DB.pp = [{ id: 'aaaaaaaa-1111-4111-8111-111111111111', project_id: JOB, created_at: '2024-09-05T15:00:00Z', taken_at: '2024-09-05T15:00:00Z', caption: 'Retail sample caption', storage_path: 'projects/x/y.jpg', created_by: 'rep@cardinal.test' }];
    reset([use('db_select', { table: 'project_photos', select: 'id,caption,lat,storage_path', limit: 5 }), say('Done.')]);
    await call('tok-theo', { question: 'how many photos', history: [], context: { app: 'perch', project_id: null } });
    let dj = null; const dr = lastRes(); try { dj = JSON.parse(dr && dr.content); } catch (e) { dj = null; }
    const ds = seen.filter(s => /\/project_photos\?/.test(s.url)).map(s => s.url);
    S.p22sel = { total: dj && dj.total, shown: dj && dj.shown, rows: dj && Array.isArray(dj.rows) ? dj.rows.length : -1, cap: dj && dj.rows && dj.rows[0] ? dj.rows[0].caption : null, sel: ds.length === 1 && ds[0].includes('select=id,caption,taken_at,created_at&'), bin: ds.length === 1 && ds[0].includes('binned_at=is.null') };
    reset([use('db_select', { table: 'companycam_photos', select: 'id' }), say('Done.')]);
    await call('tok-jerry', { question: 'q', history: [], context: { app: 'perch', project_id: null } });
    const rr = lastRes(); S.p22sel.rep = { err: !!(rr && rr.is_error), text: rr ? String(rr.content).slice(0, 80) : '', cc: seen.filter(s => /companycam_/.test(s.url)).length };
    reset([use('find_photos', { job_id: JOB }), say('Here [photo:cc:X1].')]);
    const m1 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const fb = seen.filter(s => /\/project_photos\?/.test(s.url)).map(s => s.url);
    reset([use('find_photos', { job_id: JOB }), say('Here [photo:pp:aaaaaaaa-1111-4111-8111-111111111111].')]);
    const m2 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    reset([use('find_photos', { job_id: JOB }), say('Nothing to show here.')]);
    const m3 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.p22more = { a: m1.js && m1.js.more, na: ((m1.js && m1.js.photos) || []).length, b: m2.js ? m2.js.more : 'x', c: m3.js ? m3.js.more : 'x' };
    S.p22bin = { find: fb.length > 0 && fb.every(u => u.includes('binned_at=is.null')) };
    reset([use('find_photos', { job_id: JOB, before: '2026-02-10' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.p22taken = seen.filter(s => /\/project_photos\?/.test(s.url)).some(u => u.url.includes('or(taken_at.lt."2026-02-10T05:00:00Z",and(taken_at.is.null,created_at.lt."2026-02-10T05:00:00Z"))'));
    DB.noBin = true;
    reset([use('find_photos', { job_id: JOB, source: 'perch' }), say('Here [photo:pp:aaaaaaaa-1111-4111-8111-111111111111].')]);
    const nb = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const nbU = seen.filter(s => /\/project_photos\?/.test(s.url)).map(s => s.url);
    S.p22bin.old = { st: nb.st, photos: ((nb.js && nb.js.photos) || []).length, without: nbU.some(u => !u.includes('binned_at')) };
    reset([use('db_select', { table: 'project_photos', select: 'id' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: null } });
    const ob = lastRes(); S.p22bin.oldSel = !!ob && !ob.is_error && /"total":1/.test(String(ob.content));
    DB.noBin = false;
    /* perch 23 (3): a job whose address line has no town takes it from its own city / zip columns; perch 24: with none at all, nothing */
    const J3 = '33333333-4444-4555-8666-777777777777', J4 = '44444444-5555-4666-8777-888888888888';
    reset([use('find_photos', { job_id: J3, source: 'companycam' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: J3 } });
    const c3 = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url), j3 = seen.find(s => s.url.includes('projects?id=eq.' + J3));
    reset([use('find_photos', { job_id: J4, source: 'companycam' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: J4 } });
    const c4 = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url);
    S.p23town = { cols: !!j3 && /select=[^&]*city/.test(j3.url) && /select=[^&]*zip/.test(j3.url), n3: c3.length, a3: c3.length > 0 && c3.every(u => u.includes('project_id=in.("ccA")')), n4: c4.length, n4ok: c4.length === 0, noC: !c3.concat(c4).some(u => u.includes('ccC')) };
    /* perch 23: "no binned_at" is asked again 10 minutes on */
    const DN23 = Date.now;
    try { Date.now = () => DN23() + 11 * 60000; reset([use('find_photos', { job_id: JOB, source: 'perch' }), say('Done.')]); await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } }); } finally { Date.now = DN23; }
    S.p23bin = seen.filter(s => /\/project_photos\?/.test(s.url)).some(s => s.url.includes('binned_at=is.null'));
  } finally { console.log = quiet; globalThis.fetch = f0; }
  ok(S.same === true && S.crm.st === 200 && S.crm.reply === 'Hello there.' && S.crm.sameReq === true, 'perch 21 (6): a request from the Cardinal app (no Perch mode) gets the same three tools, rules and schema as perch 20, and the model is sent byte-for-byte the same request', S);
  ok(S.tools.names === 'db_select,find_photos' && S.tools.bad.length === 0 && S.tools.repCC === false && S.tools.rules2 === 1, 'perch 21 (6, 7): Perch mode has exactly db_select and find_photos, no money or crew tables, the sales rep is not offered the CompanyCam table, and PERCH_RULES names the two words in one sentence only', S.tools);
  ok(S.notStaff.st === 200 && /isn.t on the team list/.test(S.notStaff.reply || '') && S.notStaff.model === 0 && S.badId.st === 400 && S.badId.err === 'Bad job id' && S.badId.model === 0, 'perch 21 (6): a login with no team row gets the fixed reply and no model call; a job id that is not a UUID is 400 Bad job id', { notStaff: S.notStaff, badId: S.badId });
  ok(S.find.feb && S.july && S.find.words && S.find.linked && S.find.undesc, 'perch 21 (7): before a February day starts at 05:00Z and a July day at 04:00Z (Eastern); the words are one or=(...) ilike group on description and ai_description; the job\'s linked CompanyCam job is used; the photos-with-no-text count ignores the words', { find: S.find, july: S.july });
  ok(S.street.n > 0 && S.street.ab && S.street.noC, 'perch 21 (7), perch 22: a job with no link uses every CompanyCam job at the same street and town (zip), never one at another street or the same street in another town', S.street);
  ok(!!S.p23town && S.p23town.cols && S.p23town.a3 && S.p23town.noC, 'perch 23 (3): Ask\'s CompanyCam match reads the town and zip from the job\'s own city and zip columns when its address line has none (the same street in another zip is not matched), never another street', S.p23town);
  ok(!!S.p23town && S.p23town.n4 === 0 && S.p23town.n4ok === true, 'perch 24 (3): a job with no town anywhere (address line, city, state, zip) matches no CompanyCam job, as in perch 22 (no street-only match)', S.p23town);
  ok(S.p23bin === true, 'perch 23: 10 minutes after finding no binned_at column, Ask asks for it again, so binned photos are left out soon after the bin\'s SQL runs, without a restart', { bin: S.p23bin });
  ok(S.bearer.all && S.bearer.noKey && S.rep.cc === 0 && S.rep.pp > 0, 'perch 21 (6, 7): every Perch-mode read carries the caller\'s own token, the file never names the service key, and a sales rep\'s search never asks for CompanyCam photos', { bearer: S.bearer, rep: S.rep });
  ok(!!S.et.a && S.et.a.date === 'Sep 4, 2024' && S.et.a.time === '6:56 PM' && !!S.et.b && S.et.b.time === '12:05 PM', 'perch 21 (7): times are Eastern: 22:56Z on 4 Sep 2024 is Sep 4, 2024 6:56 PM, 17:05Z on 15 Jan 2026 is 12:05 PM', S.et);
  ok(S.answer.st === 200 && S.answer.refs.join() === 'cc:X1' && S.answer.noTok && !!S.answer.when && S.answer.when.time === '6:56 PM', 'perch 21 (8): the answer\'s photos are only refs this request read (an unread ref dropped), and no [photo:] token is left in the reply', S.answer);
  ok(S.leak.length === 0 && S.hidden.model && S.hidden.page.text === '' && S.hidden.page.kind === 'hidden', 'perch 21 (7, 8, 9): the model is never sent a storage path, a picture link, a place or photo bytes; a stored text with one of the two words reaches neither the model nor the page', { leak: S.leak, hidden: S.hidden });
  ok(S.words.r1 === 'That was roof work.' && S.words.n1 === 3 && /can.t word that answer for Perch/.test(S.words.r2 || '') && S.words.n2 === 3 && S.words.kept === 1, 'perch 21 (8): a reply with one of the two words is asked for once more; still there, the fixed sentence goes back and the photos are kept', S.words);
  ok(S.more.st === 200 && S.more.model === 0 && S.more.photos > 0 && S.more.reply === '', 'perch 21 (8): Show more runs the search once with no model call', S.more);
  ok(!!S.p22sel && S.p22sel.total === 1 && S.p22sel.shown === 1 && S.p22sel.rows === 1 && S.p22sel.cap === '' && S.p22sel.sel === true,
    'perch 22 (4): db_select answers the number of matching rows (total, from count=exact) with the rows shown, asks only for the allowed columns (no place, no storage path), and blanks a stored text with either of the two words', S.p22sel);
  ok(!!S.p22sel && !!S.p22sel.rep && S.p22sel.rep.err === true && /not available in Perch/.test(S.p22sel.rep.text) && S.p22sel.rep.cc === 0,
    'perch 22 (4): the sales rep\'s db_select of the CompanyCam table is refused before anything is read', S.p22sel && S.p22sel.rep);
  ok(!!S.p22bin && S.p22bin.find === true && S.p22sel.bin === true && !!S.p22bin.old && S.p22bin.old.st === 200 && S.p22bin.old.photos === 1 && S.p22bin.old.without === true && S.p22bin.oldSel === true,
    'perch 22 (4): Ask never finds a binned photo (find_photos and db_select ask for binned_at is null); before the bin\'s SQL has run (no such column) both ask again without it and still answer', { bin: S.p22bin, sel: S.p22sel && S.p22sel.bin });
  ok(!!S.p22more && !!S.p22more.a && S.p22more.na === 1 && S.p22more.a.offset === 1 && !!S.p22more.a.cursor && S.p22more.a.cursor.pp === 0 && S.p22more.a.cursor.cc === 1 && S.p22more.a.total === 13 && S.p22more.b === null && S.p22more.c === null,
    'perch 22 (4): Show more and its "Showing N of M" come from the photos the answer shows: one photo shown continues after that one photo (offset 1, the cursor past it alone); an answer showing a photo from the middle of the page, or none, offers no Show more', S.p22more);
  ok(S.p22taken === true, 'perch 22 (4): a find\'s date range reads when the photo was taken (the upload time only for a photo with no taken time)', S.p22taken);
});

const P21 = pathToFileURL(file).href;
const RUN21 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p21 ' + key); await T('perch 21: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 21: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const F21 = { __ask21: 1 };
const HAZEL21 = 'aaaaaaaa-0000-4000-8000-000000000021';
/* the made-up /api/assistant: every ask kept (its sign-in, what it sent); the clipboard read back */
const ASKF21 = () => { const f0 = window.fetch; window.__askQ = []; window.__clip = [];
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__clip.push(String(t)); return Promise.resolve(); } } }); } catch (e) {}
  const J = (st, o) => Promise.resolve(new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json' } }));
  const P = (kind, id, at, date, time, text, tk, extra) => Object.assign({ kind, id, project_id: kind === 'cc' ? 'ccproj1' : 'a1', job_id: 'a1', job_name: 'Test Alder', at, when: date + ' ' + time, day: at.slice(0, 10), date, time, text, text_kind: tk, by: 'Sample Person' }, extra || {});
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (!/\/api\/assistant$/.test(s)) return f0.apply(this, arguments);
    /* as a real fetch: a signal already aborted rejects at once and nothing is sent */
    if (o && o.signal && o.signal.aborted) return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'));
    const h = (o && o.headers) || {}; let body = null; try { body = JSON.parse((o && o.body) || 'null'); } catch (e) {}
    window.__askQ.push({ auth: h.Authorization || '', ct: h['Content-Type'] || '', body });
    const m = window.__askMode || 'ok';
    if (m === 'hang') return new Promise((res, rej) => { const sg = o && o.signal; if (sg) sg.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))); });
    if (m === '401') return J(401, { error: 'Invalid session' });
    if (m === '403') return J(403, { error: 'The assistant is not turned on for this login' });
    if (m === '502') return J(502, { error: 'Ask could not answer', retryable: true });
    if (m === 'nulls') return J(200, { reply: 'Sample answer with a bad photo list.', order: 'oldest', more: null, photos: [null, { kind: 'pp' }, 7, P('pp', 'p3', '2024-09-05T15:00:00Z', 'Sep 5, 2024', '11:00 AM', 'Sample caption three', 'caption', { storage_path: 'projects/a1/p3.jpg' })] });
    if (body && body.context && body.context.more) return J(200, { reply: '', photos: [P('pp', 'p7', '2024-09-06T13:00:00Z', 'Sep 6, 2024', '9:00 AM', 'Sample later caption', 'caption', { storage_path: 'projects/a1/p7.jpg' })], more: null, order: 'oldest' });
    return J(200, { reply: 'Here are the **first photos** on [Test Hazel](job:aaaaaaaa-0000-4000-8000-000000000021). <img src=x onerror=alert(1)>', order: 'oldest', proposals: null,
      more: { input: { job_id: null, source: 'both', words: [] }, offset: 5, total: 12, cursor: { pp: 2, cc: 3 } },
      photos: [P('cc', 'cc902', '2024-09-04T23:10:00Z', 'Sep 4, 2024', '7:10 PM', 'Sample gutter line seen from below', 'ai'),
        P('pp', 'p3', '2024-09-05T15:00:00Z', 'Sep 5, 2024', '11:00 AM', 'Sample caption three', 'caption', { storage_path: 'projects/a1/p3.jpg' }),
        P('cc', 'cc901', '2024-09-04T22:56:00Z', 'Sep 4, 2024', '6:56 PM', 'Sample ridge vent before', 'caption'),
        P('cc', 'cc903', '2024-09-05T14:05:00Z', 'Sep 5, 2024', '10:05 AM', '', 'none'),
        P('pp', 'p5', '2024-09-05T16:30:00Z', 'Sep 5, 2024', '12:30 PM', '', 'none', { storage_path: null, by: 'Robin Sample' })] }); }; };
const ASKST21 = () => { const a = document.getElementById('ask'); if (!a) return { there: false };
  const r = a.getBoundingClientRect(), cs = getComputedStyle(a), m = document.querySelector('#app main'), mr = m ? m.getBoundingClientRect() : null;
  return { there: true, shown: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0, cls: a.className, l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight,
    ml: mr ? Math.round(mr.left) : null, mr: mr ? Math.round(mr.right) : null, side: !!document.getElementById('side'), ai: document.body.classList.contains('has-ai'), chat: !!document.getElementById('chat'),
    text: a.innerText, q: (document.getElementById('askq') || {}).value }; };
const ASKSEND21 = async (pg, q) => { await pg.fill('#askq', q); await pg.press('#askq', 'Enter'); };
const ANS21 = (pg) => WAITF(pg, () => document.querySelectorAll('#ask .aans').length > 0, null, 5000);
const BAD21 = /insurance|retail/i;
const LAY21 = (pg) => EV15(pg, () => { const m = document.querySelector('#app main'), a = document.getElementById('ask'), r = m.getBoundingClientRect(), ar = a ? a.getBoundingClientRect() : null;
  const kids = [...m.children].filter(e => e.getBoundingClientRect().width > 0), L = Math.min(...kids.map(e => e.getBoundingClientRect().left)), Rr = Math.max(...kids.map(e => e.getBoundingClientRect().right));
  const ns = document.querySelector('.nstrip > *'), jp = document.querySelector('.jump > *');
  return { vw: innerWidth, askL: ar ? Math.round(ar.left) : null, askW: ar ? Math.round(ar.width) : null, mainR: Math.round(r.right), gapL: Math.round(L - 340), gapR: ar ? Math.round(ar.left - Rr) : Math.round(innerWidth - Rr), contentW: Math.round(Rr - L),
    nstrip: ns ? Math.round(ns.getBoundingClientRect().width) : null, jump: jp ? Math.round(jp.getBoundingClientRect().width) : null, over: document.documentElement.scrollWidth > innerWidth }; });
for (const [nm, vp, want] of [['2200', { width: 2200, height: 1200 }, 440], ['3440', WIDE, 440]]) {   /* perch 26: the column from 2200px */
  await RUN21('the column, ' + nm, F21, [ASKF21], async (pg, o) => {
    await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('ask'), null, 3000);
    o.home = await LAY21(pg); o.homeAsk = await EV15(pg, ASKST21);
    await NAV19(pg, 'recents'); await pg.waitForTimeout(400); o.rec = await LAY21(pg);
    await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(500); o.cli = await LAY21(pg); o.cliAsk = await EV15(pg, ASKST21);
    o.info = await EV15(pg, () => !!document.querySelector('#app #dinfo2 #showBtn, #app #dinfo2'));
    /* the photo viewer (and its Fix panel) covers Ask */
    await CLK15(pg, '#gal .ph[data-ph]'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
    o.cover = await EV15(pg, () => { const e = document.elementFromPoint(innerWidth - 60, innerHeight / 2); return !!e && !e.closest('#ask'); });
    const W = (l) => !!l && l.askW === want && l.askL + l.askW === l.vw && l.mainR <= l.askL + 1 && !l.over;
    ok(W(o.home) && W(o.rec) && W(o.cli) && o.homeAsk.cls === 'acol' && o.cliAsk.chat === false && o.info === true && o.cover === true,
      'perch 21 (2): at ' + nm + ' with a mouse Ask is a ' + want + 'px column, flush right, on Home, Recents and a client (the middle ends where it starts; on a client the status moves into the middle); the photo viewer covers it', o);
    if (nm === '3440') ok(o.home.gapL < 120 && o.home.gapR < 120 && o.cli.gapL < 120 && o.home.jump <= 400 && o.home.nstrip >= 150,
      'perch 21 (11): at 3440 with Ask on, the middle fills the space between the menu and Ask (gutters under 120px), its cards adding columns instead of stretching, its thumbnails never smaller than at 1440', { home: o.home, cli: o.cli });
  }, { vp });
}
await RUN21('ask off, 3440', F21, [], async (pg, o) => {
  await EV15(pg, () => {}); await pg.addInitScript(() => { try { localStorage.setItem('perch-ask-open', '0'); } catch (e) {} });
  await pg.goto(P21 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
  o.lay = await LAY21(pg); o.tab = await EV15(pg, () => { const t = document.getElementById('askTab'); return t ? { w: Math.round(t.getBoundingClientRect().width), r: Math.round(t.getBoundingClientRect().right) } : null; });
  o.main = await EV15(pg, () => { const r = document.querySelector('#app main').getBoundingClientRect(); return { w: Math.round(r.width), mid: Math.round((r.left + r.right) / 2) }; });
  await CLK15(pg, '#askTab'); await pg.waitForTimeout(200); o.back = await EV15(pg, ASKST21); o.ls = await LS19(pg, 'perch-ask-open');
  await CLK15(pg, '#askHide'); o.hid = await EV15(pg, () => !document.getElementById('ask') && !!document.getElementById('askTab') && localStorage.getItem('perch-ask-open') === '0');
  ok(!!o.tab && o.tab.r === 3440 && o.main.w === 1464 && Math.abs(o.main.mid - (340 + (3440 - 340 - 56) / 2)) < 2 && o.back.cls === 'acol' && o.ls === '1' && o.hid === true,
    'perch 21 (2, 11): Hide folds Ask to a slim tab at the right edge and the middle is perch 18\'s again (centred, 1400px); the tab brings the column back; the choice is kept on the device', o);
}, { vp: WIDE });
await RUN21('the drawer, 1440', F21, [ASKF21], async (pg, o) => {
  await pg.goto(P21 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
  o.before = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), top: !!document.getElementById('askTop'), ai: document.body.classList.contains('has-ai'), pr: getComputedStyle(document.body).paddingRight }));
  o.hit = await EV15(pg, () => { const t = document.getElementById('askTop'); if (!t) return 'no button'; const r = t.getBoundingClientRect(); return [...document.querySelectorAll('#app button, #app a, #app h1')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map(e => e.textContent.trim().slice(0, 20)); });
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(200); o.open = await EV15(pg, ASKST21);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); o.esc = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), focus: document.activeElement && document.activeElement.id }));
  await CLK15(pg, '#askTop'); await CLK15(pg, '#askClose'); o.x = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), focus: document.activeElement && document.activeElement.id }));
  await OPEN19(pg, 'a1', 'wide'); o.cliHit = await EV15(pg, () => { const t = document.getElementById('askTop'); if (!t) return 'no button'; const r = t.getBoundingClientRect(); return [...document.querySelectorAll('#app button, #app a, #app h1')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map(e => e.textContent.trim().slice(0, 20)); });
  ok(o.before.ask === false && o.before.top === true && o.before.ai === false && o.before.pr === '0px' && Array.isArray(o.hit) && !o.hit.length && Array.isArray(o.cliHit) && !o.cliHit.length && o.open.cls === 'adrawer' && o.open.w === 380 && o.esc.ask === false && o.esc.focus === 'askTop' && o.x.ask === false && o.x.focus === 'askTop',
    'perch 21 (2): at 1440 there is no column; the Ask button at the top (covering nothing) opens a 380px drawer, and Esc or its close button shut it with the focus back on the button', o);
  /* review: Back with the drawer open closes the drawer only; crossing 1600px and back does not reopen it by itself */
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.d = await EV15(pg, () => (document.getElementById('ask') || {}).className || '');
  await BACK17(pg, 700); o.dback = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), pid: window.Perch.state.pid, view: window.Perch.state.view }));
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.d2 = await EV15(pg, () => (document.getElementById('ask') || {}).className || '');
  await pg.setViewportSize({ width: 2560, height: 900 }); await pg.waitForTimeout(400);
  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(400);
  o.narrow = await EV15(pg, () => (document.getElementById('ask') || {}).className || 'none');
  ok(o.d === 'adrawer' && o.dback.ask === false && o.dback.pid === 'a1' && o.dback.view === 'profile' && o.d2 === 'adrawer' && o.narrow === 'none',
    'perch 21 (2, review): at 1440 Back with the Ask drawer open closes the drawer only (the client stays open); widening past 2200px (perch 26) and back does not reopen the drawer', { d: o.d, dback: o.dback, d2: o.d2, narrow: o.narrow });
}, { vp: { width: 1440, height: 900 } });
await RUN21('the small fixes, 3440', F21, [ASKF21], async (pg, o, c) => {
  await OPEN19(pg, 'a1', 'wide'); o.on = await WAITF(pg, () => !!document.getElementById('askq'), null, 4000);
  /* the selection bar stops at Ask: the box and Send can still be reached */
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph]'); await WAITF(pg, () => !!document.getElementById('selbar'), null, 3000);
  o.sel = await EV15(pg, () => ['askq', 'askSend'].map(id => { const r = document.getElementById(id).getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest('#ask'); }));
  await CLK15(pg, '#selX'); await pg.waitForTimeout(150);
  /* New chat while a question waits: the abandoned question does not come back into the box */
  await EV15(pg, () => { window.__askMode = 'hang'; });
  await ASKSEND21(pg, 'Sample abandoned question'); await pg.waitForTimeout(400); await CLK15(pg, '#askNew'); await pg.waitForTimeout(300);
  o.nc = await EV15(pg, () => ({ q: document.getElementById('askq').value, aq: document.querySelectorAll('#ask .aq').length }));
  /* a slow sign-in read: New chat, then a second question; the first one's late failure leaves the second one waiting */
  await EV15(pg, () => { window.__sessSlow = 800; });
  const n0 = await EV15(pg, () => window.__askQ.length);
  await ASKSEND21(pg, 'First sample question'); await pg.waitForTimeout(150); await CLK15(pg, '#askNew'); await ASKSEND21(pg, 'Second sample question');
  await pg.waitForTimeout(1500);
  o.race = await EV15(pg, (k) => ({ stop: !!document.getElementById('askStop'), send: document.getElementById('askSend').disabled, q: document.getElementById('askq').value, sent: window.__askQ.slice(k).map(x => x.body && x.body.question) }), n0);
  await CLK15(pg, '#askStop'); await pg.waitForTimeout(300); await EV15(pg, () => { window.__sessSlow = 0; window.__askMode = 'nulls'; }); await CLK15(pg, '#askNew');
  /* an answer whose photo list holds a null: the good photo is drawn, the panel is not left Looking... */
  await ASKSEND21(pg, 'Sample question with a bad list'); await WAITF(pg, () => !!document.querySelector('#ask .aans'), null, 4000); await pg.waitForTimeout(200);
  o.nul = await EV15(pg, () => ({ ans: document.querySelectorAll('#ask .aans').length, tiles: document.querySelectorAll('#ask .atile').length, stop: !!document.getElementById('askStop'), send: document.getElementById('askSend').disabled }));
  await EV15(pg, () => { window.__askMode = 'ok'; }); await pg.reload(); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 4000);
  await ASKSEND21(pg, 'Sample question after a reload'); o.after = await WAITF(pg, () => document.querySelectorAll('#ask .aans').length === 2, null, 4000);
  /* the Clients table never runs under Ask at 2200 (perch 26) */
  await pg.setViewportSize({ width: 2200, height: 900 }); await NAV19(pg, 'list'); await pg.waitForTimeout(400);
  o.list = await EV15(pg, () => { const a = document.getElementById('ask'), rw = document.getElementById('rows'), t = document.querySelector('.ctable'); if (!a || !rw || !t) return null;
    const vis = [...t.querySelectorAll('th')].pop().getBoundingClientRect(), e = document.elementFromPoint(Math.min(vis.left + 4, a.getBoundingClientRect().left - 2), vis.top + vis.height / 2);
    return { rowsR: Math.round(rw.getBoundingClientRect().right), askL: Math.round(a.getBoundingClientRect().left), ox: getComputedStyle(rw).overflowX, under: !!e && !!e.closest('#ask') }; });
  ok(o.on === true && o.sel[0] === true && o.sel[1] === true, 'perch 21 (review): in selection mode the selection bar stops at the Ask column, so its box and Send can still be reached', o.sel);
  ok(o.nc.q === '' && o.nc.aq === 0, 'perch 21 (5, review): New chat while a question waits does not put the abandoned question back into the box', o.nc);
  ok(o.race.stop === true && o.race.send === true && o.race.q === '' && o.race.sent.join('|') === 'Second sample question',
    'perch 21 (5, review): a question dropped by New chat while the sign-in is still read never clears the next question\'s wait (Looking... and Stop stay, Send stays off, nothing goes twice) and is never sent', o.race);
  ok(o.nul.ans === 1 && o.nul.tiles === 1 && o.nul.stop === false && o.nul.send === false && o.after === true,
    'perch 21 (5, review): an answer whose photo list holds a null or a bad entry draws the good photos and leaves the panel ready; after a reload a new question still answers', { nul: o.nul, after: o.after });
  ok(!!o.list && o.list.rowsR <= o.list.askL + 1 && o.list.ox === 'auto' && o.list.under === false, 'perch 21 (2, review): at 2200 the Clients table scrolls inside the middle and never runs under Ask', o.list);
}, { vp: WIDE });
for (const [nm, o0] of [['375', { vp: { width: 375, height: 812 }, touch: true }], ['390', PHONE19], ['430', { vp: { width: 430, height: 932 }, touch: true }], ['iPad', IPAD17]]) {
  await RUN21('phone and iPad, ' + nm, F21, [ASKF21], async (pg, o) => {
    await pg.goto(P21 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
    if (!(await CLK15(pg, '#menuBtn'))) await CLK15(pg, '[data-menu]'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
    o.rows = await EV15(pg, () => [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+/g, '').trim()).slice(0, 5).join('|'));
    await CLK15(pg, '#drawer [data-askopen]'); await pg.waitForTimeout(250); o.sheet = await EV15(pg, ASKST21);
    o.font = await EV15(pg, () => parseFloat(getComputedStyle(document.getElementById('askq')).fontSize));
    o.fl = await EV15(pg, FLOOR, '#ask'); o.side = await EV15(pg, () => document.documentElement.scrollWidth <= innerWidth && document.getElementById('ask').scrollWidth <= document.getElementById('ask').clientWidth);
    await CLK15(pg, '#askClose'); o.closed = await EV15(pg, () => !document.getElementById('ask'));
    await OPEN19(pg, 'a1', 'wide'); await EV15(pg, () => window.scrollTo(0, 600)); await pg.waitForTimeout(400);
    o.bar = await CLK15(pg, '#askBar'); await pg.waitForTimeout(250); o.sheet2 = await EV15(pg, ASKST21);
    /* Back with the sheet open closes the sheet (perch 17's layers) and leaves the client page under it as it was */
    await BACK17(pg, 700); o.back = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), pid: window.Perch.state.pid, view: window.Perch.state.view }));
    await BACK17(pg, 700); o.back2 = await EV15(pg, () => ({ pid: window.Perch.state.pid, view: window.Perch.state.view }));
    ok(!!o.sheet2 && o.sheet2.cls === 'asheet' && o.back.ask === false && o.back.pid === 'a1' && o.back.view === 'profile' && o.back2.view === 'home',
      'perch 21 (2, review): ' + nm + ': Back with the Ask sheet open closes the sheet only (the client stays open under it, its Looking at kept); the next Back goes Home', { sheet2: o.sheet2 && o.sheet2.cls, back: o.back, back2: o.back2 });
    ok(/^Home\|Clients\|Messages\|Ask\|/.test(o.rows || '') && o.sheet.cls === 'asheet' && o.sheet.w === o.sheet.vw && o.sheet.h === o.sheet.vh && o.font >= 16 && !!o.fl && !o.fl.bad.length && !o.fl.tiny.length && o.side === true && o.closed && o.bar && o.sheet2.cls === 'asheet' && /Looking at: Test Alder/.test(o.sheet2.text || ''),
      'perch 21 (2): ' + nm + ' (touch): Ask is in the menu after Messages and on a client\'s top bar; it opens full screen (16px box, 44px taps, nothing under 11px, no sideways scroll) about the client open', o);
  }, o0);
}
await RUN21('the answer', F21, [ASKF21], async (pg, o) => {
  await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000);
  o.empty = await EV15(pg, () => document.getElementById('ask').innerText);
  await ASKSEND21(pg, 'Who took photos this week?'); await ANS21(pg);
  await DESKOPEN16(pg, 'a1'); await WAITF(pg, () => window.Perch.state.pid === 'a1' && !!document.getElementById('askq'), null, 4000);
  o.chip = await EV15(pg, () => (document.getElementById('askChip') || {}).innerText);
  await ASKSEND21(pg, 'Show the oldest photos on this job.'); await WAITF(pg, () => document.querySelectorAll('#ask .aans').length > 1, null, 5000);
  await pg.waitForTimeout(500);
  o.req = await EV15(pg, () => window.__askQ.map(x => ({ auth: x.auth, ct: x.ct, app: x.body && x.body.context && x.body.context.app, pid: x.body && x.body.context ? x.body.context.project_id : 'none', hist: x.body && x.body.history, keys: Object.keys(x.body || {}).sort().join() })));
  const last = '#ask .aturn:last-child ';
  o.ans = await EV15(pg, (L) => { const t = document.querySelector(L); if (!t) return null;
    return { tiles: t.querySelectorAll('.atile').length, days: [...t.querySelectorAll('.aday')].map(e => e.textContent), lines: [...t.querySelectorAll('.aline')].map(e => e.innerText.replace(/\s+/g, ' ')), tags: [...new Set([...t.querySelectorAll('.atag')].map(e => e.textContent))].sort().join('|'),
      imgs: [...t.querySelectorAll('.atile img')].map(i => i.getAttribute('src') || ''), xss: !!t.querySelector('.alead img'), raw: /<img src=x onerror=alert\(1\)>/.test(t.querySelector('.alead').textContent), bold: (t.querySelector('.alead b') || {}).textContent }; }, last);
  o.signed = await EV15(pg, () => window.__calls.signed.filter(p => /^(cc|projects)\//.test(p)));
  o.byId = await EV15(pg, () => window.__calls.selects.some(s => s.table === 'project_photos' && s.cols === 'id,data'));
  await CLK15(pg, last + '.atile:nth-child(2)'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.v1 = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { ph: v.dataset.ph, text: v.innerText.replace(/\s+/g, ' ').slice(0, 200) } : null; });
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  await CLK15(pg, last + '.aline[data-askph$="pp:p3"]'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.v2 = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? v.dataset.ph : null; }); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  o.sizes = await EV15(pg, () => { const s = new Set(); let min = 99; document.querySelectorAll('#ask *').forEach(e => { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const f = parseFloat(getComputedStyle(e).fontSize); s.add(f); min = Math.min(min, f); }); return { n: s.size, min, list: [...s].sort() }; });
  o.radius = await EV15(pg, () => [...document.querySelectorAll('#ask .abtn, #ask .aq, #ask .atile')].every(e => getComputedStyle(e).borderTopLeftRadius === '8px'));
  o.text = await EV15(pg, () => document.getElementById('ask').innerText);
  await CLK15(pg, last + '[data-askcopy]'); await pg.waitForTimeout(200); o.clip = await EV15(pg, () => window.__clip.slice(-1)[0] || '');
  const nq = await EV15(pg, () => document.querySelectorAll('#ask .aq').length);
  await CLK15(pg, last + '[data-askmore]'); await WAITF(pg, () => document.querySelectorAll('#ask .aturn:last-child .atile').length === 6, null, 4000);
  o.more = await EV15(pg, (n0) => { const q = window.__askQ.slice(-1)[0]; return { more: q && q.body && q.body.context && q.body.context.more, question: q && q.body && q.body.question, tiles: document.querySelectorAll('#ask .aturn:last-child .atile').length, aq: document.querySelectorAll('#ask .aq').length === n0, btn: !!document.querySelector('#ask .aturn:last-child [data-askmore]') }; }, nq);
  await CLK15(pg, last + '.ai-job'); o.job = await WAITF(pg, (id) => window.Perch.state.pid === id, HAZEL21, 4000);
  const R0 = o.req[0] || {}, R1 = o.req[1] || {};
  ok(R0.auth === 'Bearer test-token' && R0.ct === 'application/json' && R0.app === 'perch' && R0.pid === null && Array.isArray(R0.hist) && R0.hist.length === 0 && R1.pid === 'a1' && Array.isArray(R1.hist) && R1.hist.length === 2 && R1.hist.every(h => Object.keys(h).sort().join() === 'role,text') && R1.hist[0].role === 'user' && R1.hist[1].role === 'ai' && R0.keys === 'context,history,question' && /Looking at: Test Alder/.test(o.chip || ''),
    'perch 21 (5): each question goes with this sign-in\'s token, Perch mode, the open client\'s id (none on Home) and the conversation as plain text', { req: o.req, chip: o.chip });
  const A = o.ans || {};
  ok(A.tiles === 5 && (A.days || []).join('|') === 'Sep 4, 2024|Sep 5, 2024' && /^6:56 PM — Sample ridge vent before/.test((A.lines || [])[0] || '') && /^7:10 PM — Sample gutter line seen from below/.test((A.lines || [])[1] || '') && /Taken by Robin Sample/.test((A.lines || []).join()) && A.tags === 'AI description|Caption|No description yet',
    'perch 21 (4): an answer draws its 5 photos as tiles, then by day (oldest first) with each time, the stored text word for word and where it came from', A);
  ok((A.imgs || []).filter(s => /^https:\/\/img17\.test\/cc\//.test(s)).length === 3 && (o.signed || []).includes('cc/cc901-t.jpg') && (o.signed || []).includes('projects/a1/p3.jpg') && o.byId === true && (A.imgs || []).some(s => /^data:image\/gif/.test(s)),
    'perch 21 (5): CompanyCam tiles are signed from Cardinal\'s own copies (cc/<id>-t.jpg), Perch photos by their storage path, and one with no path is read by its id', { imgs: A.imgs, signed: o.signed, byId: o.byId });
  ok(!!o.v1 && o.v1.ph === 'cc:cc902' && /CompanyCam/.test(o.v1.text) && o.v2 === 'pp:p3', 'perch 21 (4): a tile or a line opens that photo in the viewer (a CompanyCam one says so)', { v1: o.v1, v2: o.v2 });
  ok(A.xss === false && A.raw === true && A.bold === 'first photos' && o.job === true, 'perch 21 (5): the answer\'s words are escaped first (an <img> stays text), **bold** is bold and a [client](job:id) opens that client', { xss: A.xss, raw: A.raw, bold: A.bold, job: o.job });
  ok(!!o.more.more && o.more.more.total === 12 && o.more.question === '' && o.more.tiles === 6 && o.more.aq === true && o.more.btn === false && /Sep 4, 2024\n6:56 PM — Sample ridge vent before \(Caption\)/.test(o.clip),
    'perch 21 (4): Show more asks for the next page with no new question and adds it to the same answer; Copy puts the dated list on the clipboard', { more: o.more, clip: o.clip });
  ok(o.sizes && o.sizes.n <= 6 && o.sizes.min >= 11 && o.radius === true && !BAD21.test(o.text + o.empty) && /Ask about the photos and jobs you can see\./.test(o.empty) && /Who took photos this week\?/.test(o.empty),
    'perch 21 (4): the panel uses at most 6 text sizes, none under 11px, 8px corners, the empty state\'s words and starters, and never either of the two words', { sizes: o.sizes, radius: o.radius });
}, { vp: WIDE });
for (const [mode, want, retry, flags] of [['401', 'Please sign in again.', false, {}], ['403', 'Ask isn’t turned on for your login.', false, {}], ['502', 'Ask couldn’t answer just now.', true, {}], ['hang', 'That took too long. Ask about one job or a shorter date range.', false, { PERCH_ASK_MS: 1200 }], ['stop', 'Stopped.', false, {}], ['offline', 'No signal. Ask needs a connection.', false, {}]]) {
  await RUN21('error ' + mode, Object.assign({}, F21, flags, { __askMode: mode === 'stop' ? 'hang' : mode === 'offline' ? 'ok' : mode }), [ASKF21], async (pg, o, c) => {
    await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000);
    if (mode === 'offline') await c.setOffline(true);
    await ASKSEND21(pg, 'Photos taken before 2025-01-01');
    if (mode === 'stop') { await WAITF(pg, () => !!document.getElementById('askStop'), null, 3000); await CLK15(pg, '#askStop'); }
    await WAITF(pg, () => !!document.querySelector('#ask .aerr'), null, 4000);
    o.st = await EV15(pg, () => ({ err: (document.querySelector('#ask .aerr') || {}).innerText, retry: !!document.querySelector('#ask [data-askretry]'), q: document.getElementById('askq').value, asked: window.__askQ.length, text: document.getElementById('ask').innerText }));
    if (mode === '502') { await EV15(pg, () => { window.__askMode = 'ok'; }); await CLK15(pg, '#ask [data-askretry]'); o.again = await ANS21(pg); }
    ok(!!o.st.err && o.st.err.indexOf(want) === 0 && o.st.retry === retry && o.st.q === 'Photos taken before 2025-01-01' && (mode !== 'offline' || o.st.asked === 0) && (mode !== '502' || o.again === true) && !BAD21.test(o.st.text),
      'perch 21 (5): ' + mode + ' says "' + want + '"' + (retry ? ' with Try again (which asks again)' : '') + ', and the question typed is kept in the box', o);
  }, { vp: WIDE });
}
await RUN21('who sees it', F21, [ASKF21], async (pg, o, c) => {
  await pg.goto(P21 + '?prod'); await READY19(pg); await pg.waitForTimeout(300);
  o.curtis = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), tab: !!document.getElementById('askTab'), ai: document.body.classList.contains('has-ai') }));
  const p2 = await PG14(c, Object.assign({ __auth: 1 }, F21), [ASKF21, () => { try { localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: 'nick@cardinalrenovations.net' } })); } catch (e) {} }], 'p21 nick');
  await p2.goto(P21); await READY19(p2); await p2.waitForTimeout(300);
  o.nick = await EV15(p2, () => ({ ask: !!document.getElementById('ask'), tab: !!document.getElementById('askTab'), ai: document.body.classList.contains('has-ai') }));
  await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(300); o.before = await EV15(pg, ASKST21);
  await CLK15(pg, '#showBtn'); await WAITF(pg, () => document.body.classList.contains('scs-on'), null, 3000); await pg.waitForTimeout(200);
  o.during = await EV15(pg, ASKST21);
  await pg.keyboard.press('Escape'); await WAITF(pg, () => !document.body.classList.contains('scs-on'), null, 3000); await pg.waitForTimeout(200);
  o.after = await EV15(pg, ASKST21);
  ok(!o.curtis.ask && !o.curtis.tab && !o.curtis.ai && !o.nick.ask && !o.nick.tab && !o.nick.ai && o.before.shown && o.during.shown === false && o.after.shown,
    'perch 21 (3): Ask is not there for people it is not on for; Show a customer hides it and closing it brings it back', o);
}, { vp: WIDE });
await RUN21('kept for the tab', F21, [ASKF21], async (pg, o) => {
  await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000);
  await EV15(pg, () => { const t = []; for (let i = 0; i < 15; i++) t.push({ q: 'Sample question ' + i, a: { reply: 'Sample answer ' + i, photos: [], more: null } }); sessionStorage.setItem('perch-ask', JSON.stringify({ who: 'theo@cardinalrenovations.net', turns: t })); });
  await pg.reload(); await READY19(pg); await WAITF(pg, () => document.querySelectorAll('#ask .aq').length === 15, null, 4000);
  o.kept = await EV15(pg, () => document.querySelectorAll('#ask .aq').length);
  await ASKSEND21(pg, 'One more sample question'); await WAITF(pg, () => document.querySelectorAll('#ask .aans').length === 16, null, 4000);
  o.hist = await EV15(pg, () => { const h = window.__askQ.slice(-1)[0].body.history; return { n: h.length, last: h[h.length - 1] }; });
  await CLK15(pg, '#askNew'); o.cleared = await EV15(pg, () => ({ aq: document.querySelectorAll('#ask .aq').length, ss: sessionStorage.getItem('perch-ask') }));
  ok(o.kept === 15 && o.hist.n === 20 && o.hist.last && o.hist.last.text === 'Sample answer 14' && o.cleared.aq === 0 && o.cleared.ss === null,
    'perch 21 (5): the conversation is kept for the tab across a reload, at most 20 turns go with a question, and New chat clears it', o);
}, { vp: WIDE });


/* ==== perch 22 (6 Dec 2026): the panel's fixes, on the page ==== */
const P22 = pathToFileURL(file).href;
const RUN22 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p22 ' + key); await T('perch 22: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 22: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const ASKIN22 = () => ({ ask: !!document.getElementById('ask'), ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row.project_id) });
/* 1: the Ask buttons never post to the job chat, and Ask crew never opens Ask */
await RUN22('Ask and Ask crew', Object.assign({ __more: true }, F21), [ASKF21], async (pg, o) => {
  await pg.goto(P22 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
  o.menu = await CLK15(pg, '#drawer [data-askopen], #drawer [data-ask="menu"]'); await pg.waitForTimeout(500); o.m = await EV15(pg, ASKIN22);
  await CLK15(pg, '#askClose'); await pg.waitForTimeout(200);
  await OPEN19(pg, 'a1', 'wide'); await EV15(pg, () => window.scrollTo(0, 600)); await pg.waitForTimeout(400); o.bar = await CLK15(pg, '#askBar'); await pg.waitForTimeout(500); o.b = await EV15(pg, ASKIN22); o.b.st = await EV15(pg, ASKST21);
  await pg.goto(P22 + '?wide'); await READY19(pg); await CLK15(pg, '.tabbar [data-go="took"]'); await WAITF(pg, () => !!document.querySelector('.okask'), null, 4000);
  o.crew = await CLK15(pg, '.okask'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'job_messages'), null, 3000); await pg.waitForTimeout(500); o.c = await EV15(pg, ASKIN22);
}, PHONE19);
{ const o = LD['Ask and Ask crew'] || {}, m = o.m || {}, b = o.b || {}, c = o.c || {};
  ok(o.menu && m.ask === true && (m.ins || ['x']).length === 0 && o.bar && b.ask === true && (b.ins || ['x']).length === 0 && o.crew && c.ask === false && (c.ins || []).join() === 'h8',
    'perch 22 (1): Ask from the menu and from a client\'s top bar opens Ask and posts nothing to any job chat; Ask crew on To OK posts its one note to that job and never opens Ask (each has its own attribute)', { menu: o.menu, bar: o.bar, crew: o.crew, m, b, c }); }
/* 5: the phone's picker takes every photo picked */
await RUN22('phone picker, 110 photos', {}, [], async (pg, o, c) => {
  o.open = await OPEN19(pg, 'a1'); await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', Array.from({ length: 110 }, (_, i) => JPF(i % 4, 'many' + i + '.jpg')));
  await WAITF(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length >= 100, null, 30000); await pg.waitForTimeout(1500);
  o.n = await EV15(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length);
  o.toast = await EV15(pg, () => (window.__toastLog || []).join('|') + '|' + ((document.getElementById('toast') || {}).textContent || '') + '|' + ((document.getElementById('qstrip') || {}).textContent || '').replace(/\s+/g, ' '));
  await c.setOffline(false);
}, PHONE19);
{ const o = LD['phone picker, 110 photos'] || {};
  ok(o.open && o.n === 100 && (/Added 100 photos\. 10 were not added - pick them in a second go\./.test(o.toast || '') || /Added 100 of 110 photos\. 10 over the 100 a time \(add them in a second go\)\./.test(o.toast || '')), 'perch 24 (2), perch 25, perch 39: of 110 photos picked from the phone the first 100 are queued, and a plain toast says Added 100 photos. 10 were not added - pick them in a second go.', { n: o.n, toast: o.toast }); }
/* 6: an upload that runs out of time is aborted before the next try, never overlapping it */
await RUN22('upload cut off', { __upHang: 1, PERCH_UP_MS: 700, PERCH_Q_SCALE: 0.02 }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(0, 'slow.jpg'));
  o.done = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 15000);
  o.u = await EV15(pg, () => ({ up: window.__calls.uploads.map(u => ({ p: u.path, t: u.t, sig: !!u.sig })), ab: (window.__calls.aborts || []).slice() }));
});
{ const o = LD['upload cut off'] || {}, u = o.u || {}, up = u.up || [], ab = u.ab || [];
  ok(o.open && o.done && up.length >= 2 && up[0].sig === true && ab.length === 1 && ab[0].p === up[0].p && up[1].p === up[0].p && up[1].t >= ab[0].t,
    'perch 22 (6): an original that does not finish in time is aborted (its request carries a signal) before the same file is sent again, so two uploads of one file never run at once; then it lands', { done: o.done, up: up.slice(0, 4), ab }); }
/* 8: the Team chat reads out a new note from someone else, never the whole thread */
await RUN22('Team chat read out', {}, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await CHATOPEN19(pg); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => { const l = document.getElementById('chatlist'), s = document.getElementById('chatsay'); return { live: l ? l.getAttribute('aria-live') : 'none', say: s ? { role: s.getAttribute('role'), t: s.textContent } : null }; });
  await EV15(pg, () => { window.Perch.state.chat.push({ id: 'n22', project_id: 'a1', body: 'Gutter guard is on the truck', photo_id: null, created_by: 'crew@cardinal.test', created_at: new Date().toISOString(), deleted: false }); chatRepaint(); });
  await pg.waitForTimeout(200);
  o.b = await EV15(pg, () => ((document.getElementById('chatsay') || {}).textContent || ''));
}, PHONE19);
{ const o = LD['Team chat read out'] || {}, a = o.a || {};
  ok(o.open && a.live === null && !!a.say && a.say.role === 'status' && a.say.t === '' && /^New message from .+: Gutter guard is on the truck$/.test(o.b || ''),
    'perch 22 (8): the Team chat list is not a live region (a redraw is never read out); a quiet status line says nothing on opening and reads out only a new note from someone else', { a, b: o.b }); }
/* 2, 3: CompanyCam links renewed on a failed picture and before they end; the fallback for every client; the count */
const CCF22 = () => { const f0 = window.fetch; window.__ccAsk = [];
  const J = (st, x) => Promise.resolve(new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json' } }));
  const IMG = (k, n) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#c9d3dc"/><text x="20" y="60" font-size="30" fill="#142334">Sample ' + k + ' v' + n + '</text></svg>');
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (!/\/api\/(perch-cc|companycam-job)$/.test(s)) return f0.apply(this, arguments);
    let body = null; try { body = JSON.parse((o && o.body) || 'null'); } catch (e) {}
    if (body && body.counts) return J(200, { ok: true, counts: {} });   /* perch 36 */
    window.__ccAsk.push({ url: s.replace(/^.*\/api\//, '/api/'), body }); const n = window.__ccAsk.filter(x => x.url === '/api/perch-cc').length;
    if (/companycam-job$/.test(s)) return J(200, { ok: true, linked: true, photos: [{ id: 'ccp3', thumb: IMG(3, n), full: IMG(3, n), at: '2025-03-02T15:00:00Z' }] });
    const bad = window.__ccBad && n === 1, B = 'data:image/gif;base64,AAAA';
    const ph = [{ id: 'ccp1', at: '2025-05-02T15:00:00Z', caption: '', by: 'Sample Person', thumb: bad ? B : IMG(1, n), full: bad ? B : IMG(1, n) }, { id: 'ccp2', at: '2025-04-02T15:00:00Z', caption: '', by: 'Sample Person', thumb: bad ? B : IMG(2, n), full: bad ? B : IMG(2, n) }];
    return J(200, window.__ccMiss ? { ok: true, linked: true, total: 3, photos: ph.slice(0, 1), missing: [{ id: 'ccp3', at: '2025-03-02T15:00:00Z', caption: '', by: 'Sample Person' }] } : { ok: true, linked: true, total: 2, photos: ph, missing: [] }); }; };
const CCN22 = () => window.__ccAsk.filter(x => x.url === '/api/perch-cc').length;
const CCOPEN22 = async (pg) => { await CLK15(pg, '#ccShow'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length > 0 || /no Cardinal copy/.test(((document.getElementById('ccsec') || {}).innerText || '')), null, 5000); await EV15(pg, () => { const s = document.getElementById('ccsec'); if (s) s.scrollIntoView(); }); };
await RUN22('CompanyCam link renewed when a picture fails', { __cc20: true, __ccBad: true }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg);
  o.ok = await WAITF(pg, () => { const im = [...document.querySelectorAll('#ccsec [data-ccph] img')]; return im.length === 2 && im.every(i => i.complete && i.naturalWidth > 0); }, null, 8000);
  o.n = await EV15(pg, CCN22);
}, PHONE19);
await RUN22('CompanyCam fallback, client not linked', { __ccTok: true, __ccMiss: true, PERCH_NOW: Date.parse('2026-12-20T12:00:00-05:00') }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg); await pg.waitForTimeout(400);
  o.s = await EV15(pg, () => ({ asks: window.__ccAsk.map(a => a.url + ' ' + JSON.stringify(a.body)), tiles: document.querySelectorAll('#ccsec [data-ccph]').length, text: ((document.getElementById('ccsec') || {}).innerText || '').replace(/\s+/g, ' ') }));
}, PHONE19);
await RUN22('CompanyCam after 5 Jan, counted', { __cc20: true, __ccMiss: true, PERCH_NOW: Date.parse('2027-01-06T12:00:00-05:00') }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg); await pg.waitForTimeout(400);
  o.s = await EV15(pg, () => ({ asks: window.__ccAsk.length, tiles: document.querySelectorAll('#ccsec [data-ccph]').length, text: ((document.getElementById('ccsec') || {}).innerText || '').replace(/\s+/g, ' ') }));
}, PHONE19);
{ const L = k => LD[k] || {}, e = L('CompanyCam link renewed when a picture fails'), f = L('CompanyCam fallback, client not linked'), af = L('CompanyCam after 5 Jan, counted'), fs = f.s || {}, as = af.s || {};
  ok(e.open && e.ok && e.n === 2, 'perch 22 (2), perch 24: a CompanyCam tile whose link no longer loads asks Perch\'s route again (once) and shows the new links', { ok: e.ok, n: e.n });
  ok(f.open && (fs.asks || []).length === 2 && /^\/api\/companycam-job /.test(fs.asks[1]) && /"street_match":true/.test(fs.asks[1]) && /"client_id":"a1"/.test(fs.asks[1]) && fs.tiles === 2 && !/no Cardinal copy/.test(fs.text || ''),
    'perch 22 (3): before 5 Jan 2027 a photo with no Cardinal copy falls back to the companycam-job route for a client with no link too (the one job at its street and town), and shows', fs);
  ok(af.open && as.asks === 1 && as.tiles === 1 && /1 CompanyCam photo has no Cardinal copy, so it is not shown\./.test(as.text || '') && /Only the newest 2 of 3 CompanyCam photos are read here\./.test(as.text || ''),
    'perch 22 (3): from 5 Jan 2027 a photo with no Cardinal copy is counted on screen instead of dropped silently, and a job with more photos than were read says so', as); }

/* ---- perch 23 (6 Dec 2026): the verifiers' three regressions in perch 22, and Theo's Request photo */
const P23 = pathToFileURL(file).href;
const RUN23 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p23 ' + key); await T('perch 23: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 23: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
/* 1: a sign-in that ends elsewhere wipes what Sign out wipes, and closes Show a customer */
await RUN23('sign-in ended elsewhere', { __auth: 1 }, [], async (pg, o) => {
  await pg.goto(P23); o.inA = await SIGNIN17(pg, 'rep@cardinal.test'); await EV15(pg, SEED13);   /* perch 24 */
  await EV15(pg, () => go('recents')); o.rec = await WAITF(pg, () => window.Perch.state.recents != null, null, 6000);
  await EV15(pg, () => go('home')); await pg.waitForTimeout(300);
  o.cl = await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 5000);
  await EV15(pg, () => draftSet('a1', 'A note being typed'));
  o.sc = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 5000);
  o.cmpo = await WAITF(pg, () => !!document.querySelector('#pick [data-cmp]'), null, 5000); if (o.cmpo) { await CLK15(pg, '#pick [data-cmp]'); o.cmpo = await WAITF(pg, () => !!document.getElementById('cmp'), null, 4000); }   /* perch 24 */
  o.pre = await EV15(pg, () => ({ rec: window.Perch.state.recents != null, cli: window.Perch.state.clients.length, draft: localStorage.getItem('perch.drafts.rep@cardinal.test'), pick: !!document.querySelector('#pick.scs'), subs: (window.__authCbs || []).length }));
  await EV15(pg, () => { localStorage.removeItem('cr-perch-auth'); (window.__authCbs || []).forEach(f => f('SIGNED_OUT', null)); });
  await WAITF(pg, () => !!document.getElementById('si'), null, 4000); await pg.waitForTimeout(400);
  o.post = await EV15(pg, () => { const S = window.Perch.state; return { si: !!document.getElementById('si'), msg: ((document.getElementById('siMsg') || {}).textContent || ''), pick: !!document.getElementById('pick'), cmp: !!document.getElementById('cmp'), scs: document.body.classList.contains('scs-on'), user: S.user, rec: S.recents, cli: S.clients.length, ev: Object.keys(S.evidence || {}).length, cov: Object.keys(S.covers || {}).length, meta: Object.keys(S.meta || {}).length, chat: (S.chat || []).length, cd: Object.keys(S.chatDraft || {}).length, draft: localStorage.getItem('perch.drafts.rep@cardinal.test'), cc: typeof CC === 'object' ? CC.pid + '|' + CC.st : 'none', ask: typeof ASK === 'object' ? ASK.turns : 'none', past: S.past }; });
  o.inB = await SIGNIN17(pg, 'crew@cardinal.test');
});
{ const o = LD['sign-in ended elsewhere'] || {}, a = o.pre || {}, b = o.post || {};
  ok(o.inA && o.rec && a.rec && a.cli > 0 && !!a.draft && a.pick && a.subs > 0 && b.si && /Your sign-in ended/.test(b.msg || '') && !b.pick && !b.scs && b.user === null && b.rec === null && b.cli === 0 && b.ev === 0 && b.cov === 0 && b.meta === 0 && b.chat === 0 && b.cd === 0 && b.draft === null && b.cc === '|' && b.ask === null && b.past === null && o.inB,
    'perch 23 (1): a sign-in that ends elsewhere (SIGNED_OUT) wipes everything Sign out wipes (clients, Recents, covers, the CompanyCam state, the chat and its drafts, Ask, the past jobs) and closes every sheet, Show a customer included, so the next person signs in to nothing of the last one\'s', { pre: a, post: b, inB: o.inB }); }
/* Theo, 6 Dec: To OK's Request photo, on a phone and on a 3440 monitor (screenshots when SHOTS23 names a folder) */
for (const [k, o2, q] of [['390', PHONE19, ''], ['3440', { vp: WIDE }, '?wide']]) {
  await RUN23('Request photo ' + k, { __more: true }, [], async (pg, o) => {
    await pg.goto(P23 + q); await READY19(pg); await pg.waitForTimeout(300);
    await EV15(pg, () => go('took'));
    o.ready = await WAITF(pg, () => !!document.querySelector('[data-reqphoto="h8"]'), null, 5000); await pg.waitForTimeout(300);
    o.b0 = await EV15(pg, () => { const b = document.querySelector('.okask'); return b ? { t: b.textContent.trim(), a: b.getAttribute('data-reqphoto'), old: document.querySelectorAll('[data-askcrew]').length } : null; });
    if (process.env.SHOTS23) await pg.screenshot({ path: path.join(process.env.SHOTS23, 'took_' + k + '.png') }).catch(() => {});
    await CLK15(pg, '[data-reqphoto="h8"]');
    o.done = await WAITF(pg, () => { const b = document.querySelector('[data-reqphoto="h8"]'); return !!b && b.disabled && /Requested/.test(b.textContent); }, null, 4000);
    o.b1 = await EV15(pg, () => ({ t: ((document.querySelector('[data-reqphoto="h8"]') || {}).textContent || '').trim(), toast: ((document.getElementById('toast') || {}).textContent || ''), ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row) }));
    if (process.env.SHOTS23) await pg.screenshot({ path: path.join(process.env.SHOTS23, 'took_' + k + '_requested.png') }).catch(() => {});
  }, o2);
  const o = LD['Request photo ' + k] || {}, b0 = o.b0 || {}, b1 = o.b1 || {};
  ok(o.ready && b0.t === 'Request photo' && b0.a === 'h8' && b0.old === 0 && o.done && b1.t === 'Requested' && b1.toast === 'Requested in the Team chat: Needs a finished photo.' && (b1.ins || []).length === 1 && b1.ins[0].body === 'Needs a finished photo',
    'perch 23 (Theo, 6 Dec), ' + k + ': To OK\'s button reads Request photo (data-reqphoto); a tap posts the one note, the button then reads Requested, and the toast says Requested in the Team chat', { b0, done: o.done, b1 });
}


/* ---- perch 24 (6 Dec 2026): simpler. Theo: findings are fixed by removing or limiting code */
{ const o = LD['sign-in ended elsewhere'] || {}, b = o.post || {};
  ok(o.cmpo === true && b.si === true && b.cmp === false && b.pick === false, 'perch 24 (4): a sign-in that ends elsewhere also closes the Compare sheet (#cmp) opened from Show a customer, in the same wipe', { cmpo: o.cmpo, post: { si: b.si, cmp: b.cmp, pick: b.pick } }); }
{ const n14 = (src.match(/createSignedUrls\([^()]*, 14400\)/g) || []).length, gone = ['linkSweep', 'ccRenew', 'ccDue', 'ccOnPage', 'askSweep', 'libChunks', 'CC.fb', 'S.covAt', 'PERCH_CC_RENEW_MS', 'PERCH_LINK_MS'].filter(w => src.includes(w));
  ok(n14 === 3 && gone.length === 0, 'perch 24 (1): Recents/Today, the covers and the Ask tiles are signed for four hours (14400) and nothing renews any link: no sweeper, no CompanyCam renewal or back-off, no chunked picker', { n14, left: gone }); }


/* ---- perch 25 (6 Dec 2026): pictures come back after 4 hours (the existing image-error pattern, no timer) */
const P25 = pathToFileURL(file).href;
const RUN25 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p25 ' + key); await T('perch 25: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 25: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
/* every signing call is counted and its https links carry ?v=<call>; while __dead25 is set they carry dead=1 too (the
   route answers those 404, as an ended link does) */
const SIG25 = () => { const cl = window.PERCH_TEST_CLIENT; if (!cl || !cl.storage) return; const f0 = cl.storage.from; window.__sig25 = [];
  cl.storage.from = function () { const b = f0.apply(this, arguments), g0 = b.createSignedUrls;
    b.createSignedUrls = function (paths, t) { window.__sig25.push((paths || []).slice()); const n = window.__sig25.length, dead = !!window.__dead25;
      return g0.call(this, paths, t).then(r => { if (r && Array.isArray(r.data)) r.data.forEach(d => { if (d && /^https:/.test(d.signedUrl || '')) d.signedUrl += '?v=' + n + (dead ? '&dead=1' : ''); }); return r; }); }; return b; }; };
/* 1: Home at a computer, every first link ended: a1's cover and a Newest photos tile are each signed again once */
await RUN25('cover and tile signed again', { __staff: true, __img17: true, __dead25: true }, [SEED18, SIG25], async (pg, o, c) => {
  let rel = null; const hold = new Promise(r => { rel = r; });
  await c.route('https://img17.test/**', r => /[?&]dead=1/.test(r.request().url()) ? hold.then(() => r.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' })) : IMG17(r));
  await pg.goto(P25); await HOME18(pg);
  o.ready = await WAITF(pg, () => { const cv = document.querySelector('#jumpbox .pcard[data-pid="a1"] img'), nb = [...document.querySelectorAll('#newbox .ph[data-rec^="p"] img')]; return !!cv && /dead=1/.test(cv.src) && nb.length >= 2 && nb.every(i => /dead=1/.test(i.src)); }, null, 8000);
  o.n0 = await EV15(pg, () => { window.__dead25 = false; return window.__sig25.length; });
  rel();
  o.ok = await WAITF(pg, () => { const L = i => !!i && i.complete && i.naturalWidth > 0 && !/dead=1/.test(i.src); return L(document.querySelector('#jumpbox .pcard[data-pid="a1"] img')) && L(document.querySelector('#newbox .ph[data-rec^="p"] img')); }, null, 8000);
  await pg.waitForTimeout(600);
  o.r = await EV15(pg, (n0) => { const cov = ((window.Perch.state.meta || {}).a1 || {}).cover || '', t = cov.replace(/\.jpg$/, '-t.jpg'), b = document.querySelector('#newbox .ph[data-rec^="p"]'), id = b ? b.getAttribute('data-rec') : '', rp = 'projects/a1/' + id + '.jpg', later = (window.__sig25 || []).slice(n0);
    return { cov, cv: (document.querySelector('#jumpbox .pcard[data-pid="a1"] img') || {}).src || '', id, tile: ((b && b.querySelector('img')) || {}).src || '', covCalls: later.filter(p => p[0] === t).length, recCalls: later.filter(p => p[0] === rp).length, later: later.length }; }, o.n0);
}, { vp: DESK });
{ const o = LD['cover and tile signed again'] || {}, r = o.r || {};
  ok(o.ready && o.ok && !!r.cov && r.covCalls === 1 && /[?&]v=\d+$/.test(r.cv || ''), 'perch 25 (1): a Home cover whose four-hour link has ended (the picture fails) drops that link and is signed again once (one fresh call for it, though two covers of that client failed), and shows the new link', { ready: o.ready, ok: o.ok, n0: o.n0, r });
  ok(o.ready && o.ok && !!r.id && r.recCalls === 1 && /[?&]v=\d+$/.test(r.tile || ''), 'perch 25 (1): a Recents tile (Newest photos) whose four-hour link has ended is signed again once (one fresh call for that photo) and takes the new link', { ready: o.ready, ok: o.ok, n0: o.n0, r }); }
/* 2: the CompanyCam viewer is open when its link ends: the section is read again and the open viewer takes the fresh rows */
await RUN25('CompanyCam viewer fresh rows', { __cc20: true }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg);
  o.t = await WAITF(pg, () => { const im = [...document.querySelectorAll('#ccsec [data-ccph] img')]; return im.length === 2 && im.every(i => i.complete && i.naturalWidth > 0); }, null, 8000);
  o.v = (await CLK15(pg, '#ccsec [data-ccph] >> nth=0')) && await WAITF(pg, () => !!document.querySelector('#viewer .pic img'), null, 3000);
  await EV15(pg, () => { const im = document.querySelector('#viewer .pic img'), B = 'data:image/gif;base64,AAAA'; im.dataset.full = B; im.src = B; });
  o.ok = await WAITF(pg, () => { const im = document.querySelector('#viewer .pic img'); return !!im && /v2/.test(decodeURIComponent(im.src)) && im.complete && im.naturalWidth > 0; }, null, 8000);
  o.r = await EV15(pg, () => { const v = document.getElementById('viewer'); return { n: window.__ccAsk.filter(x => x.url === '/api/perch-cc').length, viewer: !!v, kind: (typeof VSET === 'object' && VSET) ? VSET.kind : null, rows: (typeof VSET === 'object' && VSET && VSET.rows) ? VSET.rows.map(x => /v2/.test(decodeURIComponent(x._src || ''))) : [] }; });
}, PHONE19);
{ const o = LD['CompanyCam viewer fresh rows'] || {}, r = o.r || {};
  ok(o.open && o.t && o.v && o.ok && r.n === 2 && r.viewer && r.kind === 'cc' && (r.rows || []).length === 2 && r.rows.every(Boolean), 'perch 25 (2): with the CompanyCam viewer open, a picture whose link ended reads the section again once and the open viewer takes the fresh rows (the same photo shows its new link; the arrows move through new links)', { open: o.open, t: o.t, v: o.v, ok: o.ok, r }); }

/* ==== perch 26b (6 Dec 2026): the Team chat is a pop-up on a computer (Theo: "Team chat should just open a pop up ?") ==== */
const SHOT26B = async (pg, nm) => { if (process.env.PERCH_SHOTS) await pg.screenshot({ path: path.join(process.env.PERCH_SHOTS, nm) }).catch(() => {}); };
const POP26B = () => { const c = document.getElementById('chat'), b = document.body, r = c ? c.getBoundingClientRect() : null, e = r ? document.elementFromPoint(r.left + r.width / 2, r.top + 80) : null;
  return { chat: !!c, l: r ? Math.round(r.left) : null, w: r ? Math.round(r.width) : null, h: r ? Math.round(r.height) : null, vw: innerWidth, vh: innerHeight, pos: c ? getComputedStyle(c).position : '', top: !!e && !!e.closest('#chat'),
    focus: document.activeElement ? document.activeElement.id : '', v: (document.getElementById('chatmsg') || {}).value, exp: (document.getElementById('chatBtn') || {}).getAttribute ? document.getElementById('chatBtn').getAttribute('aria-expanded') : null,
    hasChat: b.classList.contains('has-chat') || b.classList.contains('has-askcol'), pr: getComputedStyle(b).paddingRight, sw: !!document.querySelector('.aswitch, [data-askside]'), close: !!document.querySelector('#chat #chatClose'),
    ask: (document.getElementById('ask') || {}).className || '', info: !!document.querySelector('#app #dinfo2 .ddet'), n: document.querySelectorAll('#chat .cmsg').length,
    badge: ((document.querySelector('#chatBtn .chatn') || {}).className || '') }; };
await RUN21('perch 26b 3440', F21, [ASKF21], async (pg, o) => {
  await OPEN19(pg, 'a1', 'wide'); await WAITF(pg, () => !!document.getElementById('askq'), null, 4000); await pg.waitForTimeout(400);
  o.cli = await EV15(pg, POP26B); await SHOT26B(pg, 'p26b-3440-client.png');
  o.open = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat .cmsg'), null, 4000); await pg.waitForTimeout(250);
  o.pop = await EV15(pg, POP26B);
  await pg.keyboard.type('Sample draft 26b', { delay: 10 }); await SHOT26B(pg, 'p26b-3440-chat-open.png');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.esc = await EV15(pg, POP26B);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chatmsg'), null, 3000); o.again = await EV15(pg, POP26B);
  await pg.press('#chatmsg', 'Enter').catch(() => {});
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(x => x.table === 'job_messages' && /Sample draft 26b/.test(JSON.stringify(x.row))), null, 4000);
  await CLK15(pg, '.dname h1'); await pg.waitForTimeout(250); o.out = await EV15(pg, POP26B);
}, { vp: WIDE });
{ const o = LD['perch 26b 3440'] || {}, cl = o.cli || {}, p = o.pop || {}, e = o.esc || {}, a = o.again || {}, ou = o.out || {};
  ok(cl.ask === 'acol' && !cl.chat && !cl.hasChat && !cl.sw && cl.info,
    'perch 26b: at 3440x1440 with a mouse Ask alone owns the right-hand column on a client page: no docked Team chat, no Ask | Team chat switch, the job details in the middle', cl);
  ok(o.open && p.chat && p.pos === 'fixed' && p.w === 400 && p.l + p.w === p.vw && p.h === p.vh && p.top && p.close && p.focus === 'chatmsg' && p.exp === 'true' && p.n > 0 && p.ask === 'acol' && !p.hasChat,
    'perch 26b: at 3440 the Team chat button opens the chat as a pop-up over the right of the page (on top of Ask, a Close button, the box in focus)', p);
  ok(!e.chat && e.focus === 'chatBtn' && e.exp === 'false' && a.chat && a.v === 'Sample draft 26b' && o.sent && !ou.chat,
    'perch 26b: at 3440 Esc closes the pop-up (focus back on the button), the typed draft is kept when it opens again, Enter sends, and a click outside closes it', { esc: e, again: a, sent: o.sent, out: ou }); }
await RUN21('perch 26b 1920', F21, [ASKF21], async (pg, o) => {
  await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(400);
  o.cli = await EV15(pg, POP26B); o.top = await EV15(pg, () => !!document.getElementById('askTop')); await SHOT26B(pg, 'p26b-1920-client.png');
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.ask1 = await EV15(pg, POP26B);
  o.open = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat .cmsg'), null, 4000); await pg.waitForTimeout(250);
  o.pop = await EV15(pg, POP26B);
  await pg.keyboard.type('Draft at 1920', { delay: 10 }); await SHOT26B(pg, 'p26b-1920-chat-open.png');
  await CLK15(pg, '#chat #chatClose'); await pg.waitForTimeout(200); o.x = await EV15(pg, POP26B);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chatmsg'), null, 3000); o.again = await EV15(pg, POP26B);
  await CLK15(pg, '.dname h1'); await pg.waitForTimeout(150); await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.ask2 = await EV15(pg, POP26B); await SHOT26B(pg, 'p26b-1920-ask-open.png');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chatmsg'), null, 3000); await pg.waitForTimeout(150);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.esc = await EV15(pg, POP26B);
}, { vp: { width: 1920, height: 1080 } });
{ const o = LD['perch 26b 1920'] || {}, cl = o.cli || {}, p = o.pop || {}, x = o.x || {}, a = o.again || {}, a2 = o.ask2 || {}, e = o.esc || {};
  ok(!cl.chat && !cl.hasChat && cl.pr === '0px' && !cl.sw && cl.info && o.top === true && cl.ask === '',
    'perch 26b: at 1920x1080 with a mouse a client page has no docked Team chat (the page keeps its full width, the job details in the middle) and the Ask button at the top', cl);
  ok((o.ask1 || {}).ask === 'adrawer' && o.open && p.chat && p.w === 400 && p.l + p.w === p.vw && p.top && p.focus === 'chatmsg' && p.ask === '' && p.n > 0,
    'perch 26b: at 1920 the Team chat button opens the pop-up, and closes the Ask drawer that was open (never both at once)', { ask1: o.ask1 && o.ask1.ask, pop: p });
  ok(!x.chat && x.focus === 'chatBtn' && a.chat && a.v === 'Draft at 1920' && a2.ask === 'adrawer' && !a2.chat && !e.chat && e.focus === 'chatBtn',
    'perch 26b: at 1920 Close shuts the pop-up, the draft is kept when it opens again, a click outside shuts it so Ask opens alone, and Esc shuts it', { x, again: a, ask2: a2, esc: e }); }

/* ==== perch 27 (6 Dec 2026): the client's circle shows their salesperson (Theo: "Make these sales person initials or their photo") ==== */
const SHOT27 = async (pg, nm) => { if (process.env.PERCH_SHOTS) await pg.screenshot({ path: path.join(process.env.PERCH_SHOTS, nm) }).catch(() => {}); };
const AV27 = (sel) => { const r = {}; document.querySelectorAll(sel).forEach(av => { const h = av.closest('[data-card],tr[data-pid]'), id = h ? (h.getAttribute('data-card') || h.getAttribute('data-pid')) : '?', im = av.querySelector('img'), a = av.getBoundingClientRect(), b = im ? im.getBoundingClientRect() : null;
  r[id] = { img: !!im, src: im ? (im.getAttribute('src') || '').slice(0, 24) : '', alt: im ? im.getAttribute('alt') : null, onerr: !!im && im.hasAttribute('onerror'), fit: im ? getComputedStyle(im).objectFit : '', fill: !!b && a.width > 20 && Math.abs(b.width - a.width) < 1.5 && Math.abs(b.height - a.height) < 1.5,
    txt: av.textContent.trim(), label: av.getAttribute('aria-label') || '', title: av.getAttribute('title') || '' }; }); r.__xss = !!window.__xss27; return r; };
const CHK27 = (r, where) => { const a = r.a1 || {}, b = r.b2 || {}, c = r.c3 || {}, d = r.d4 || {}, e = r.e5 || {}, f = r.f6 || {};
  ok(a.img && a.src.indexOf('blob:') === 0 && a.alt === '' && a.fit === 'cover' && a.fill && a.txt === '' && a.label === 'Salesperson: Robin Sample' && a.title === a.label,
    'perch 27: ' + where + ' a client whose salesperson has a photo in the team list shows that photo (one short blob: link, perch 27b), filling the circle ("Salesperson: Robin Sample")', a);
  ok(!b.img && b.txt === 'CT' && b.label === 'Salesperson: Casey Testcrew' && !c.img && c.txt === 'NO' && c.label === 'Salesperson: Nobody27' && !f.img && f.txt === 'BS' && f.label === 'Salesperson: Bad Sample',
    'perch 27: ' + where + ' a salesperson with no photo shows their initials, not the client\'s (CT, not TB); one not in the team list, the email\'s first part (NO); a photo that is not a data:image is ignored (BS)', { b2: b, c3: c, f6: f });
  ok(!d.img && d.txt === '—' && d.label === 'No salesperson' && !e.onerr && !r.__xss && e.label === 'Salesperson: Quinn Sample',
    'perch 27: ' + where + ' a client with no salesperson shows a dash ("No salesperson"), never the client\'s initials; a photo carrying a quote stays inside its src', { d4: d, e5: e, xss: r.__xss }); };
await RUN21('perch 27 390', { __rep27: 1 }, [], async (pg, o) => {
  await pg.goto(P19); await READY19(pg); await NAV19(pg, 'list'); await WAITF(pg, () => !!document.querySelector('[data-card="a1"]'), null, 5000);
  await WAITF(pg, () => !!document.querySelector('[data-card="a1"] > .av img'), null, 4000); await pg.waitForTimeout(250);
  o.av = await EV15(pg, AV27, '[data-card] > .av'); await SHOT27(pg, 'p27-390-clients.png');
  o.kept = await EV15(pg, () => { let k = ''; try { k = localStorage.getItem('perch.last.rep@cardinal.test') || ''; } catch (e) {} let s = {}; try { s = JSON.parse(localStorage.getItem('perch.staffpic') || '{}'); } catch (e) {} return { lead: /assigned[^,]{0,12}rep@cardinal[.]test/.test(k), pic: Object.keys(s).join('|') }; });
}, PHONE19);
CHK27((LD['perch 27 390'] || {}).av || {}, 'on a phone (390), the Clients list:');
{ const k = (LD['perch 27 390'] || {}).kept || {};
  ok(k.lead && k.pic === 'rep@cardinal.test|q27@cardinal.test', 'perch 27: the photos are kept on this device beside the names (only data:image ones), and the client list kept on this device keeps each salesperson', k); }
await RUN21('perch 27 1920', { __rep27: 1 }, [], async (pg, o) => {
  await pg.goto(P19 + '?wide'); await READY19(pg); await NAV19(pg, 'list'); await WAITF(pg, () => !!document.querySelector('.ctable tr[data-pid="a1"]'), null, 5000);
  await WAITF(pg, () => !!document.querySelector('.ctable tr[data-pid="a1"] .av img'), null, 4000); await pg.waitForTimeout(250);
  o.av = await EV15(pg, AV27, '.ctable tr[data-pid] .tname .av'); await SHOT27(pg, 'p27-1920-clients.png');
}, { vp: { width: 1920, height: 1080 } });
CHK27((LD['perch 27 1920'] || {}).av || {}, 'at a computer (1920), the Clients table:');
/* perch 36 (Theo, 16 Dec 2026): the Clients table's Photos and Last photo count CompanyCam photos too, from one counts ask */
const CCN36 = () => { const f0 = window.fetch; window.__cn36 = 0;
  window.fetch = function (u, o) { const s = String((u && u.url) || u); if (!/\/api\/perch-cc$/.test(s)) return f0.apply(this, arguments);
    let b = null; try { b = JSON.parse((o && o.body) || 'null'); } catch (e) {}
    if (b && b.counts) { window.__cn36++; return Promise.resolve(new Response(JSON.stringify({ ok: true, counts: { b2: { n: 412, last: new Date(Date.now() - 2 * 3600e3).toISOString() } } }), { status: 200, headers: { 'content-type': 'application/json' } })); }
    return f0.apply(this, arguments); }; };
await RUN21('perch 36 1920', F21, [CCN36], async (pg, o) => {
  await pg.goto(P19 + '?wide'); await READY19(pg); await NAV19(pg, 'list');
  await WAITF(pg, () => { const r = document.querySelector('.ctable tr[data-pid="b2"] td.num'); return !!r && /412/.test(r.textContent); }, null, 6000);
  o.r = await EV15(pg, () => { const row = (id) => { const r = document.querySelector('.ctable tr[data-pid="' + id + '"]'); if (!r) return null; const td = r.querySelectorAll('td'); return { n: td[4] ? td[4].textContent : '', last: td[5] ? td[5].textContent : '' }; };
    return { b2: row('b2'), d4: row('d4'), asks: window.__cn36 }; });
}, { vp: { width: 1920, height: 1080 } });
{ const r = (LD['perch 36 1920'] || {}).r || {};
  ok(r.b2 && r.b2.n === '412' && !/None yet/.test(r.b2.last) && r.b2.last !== '' && r.d4 && r.d4.n === '0' && r.d4.last === 'None yet' && r.asks === 1,
    'perch 36: at a computer the Clients table adds each client\'s CompanyCam photos to Photos and Last photo (one counts ask); a client with none still reads 0 and None yet', r); }
{ /* perch 27b: To OK's past list - two records for one job (same street, city, trade, month) show once; another month, trade or street still shows */
  const OK27 = (await (async () => { const o = {}; await RUN21('perch 27b took', {}, [], async (pg, q) => {
    await pg.goto(P19); await READY19(pg);
    q.r = await EV15(pg, () => { const P = window.Perch; if (!P || !P.state) return null; const S = P.state;
      const keep = S.past; S.past = [
        { id: 'x1', street: '9 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x2', street: '9 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x3', street: '9 Test Row Rd', city: 'Testville', trade: 'roof', install_date: '2026-11-01', photos: [] },
        { id: 'x4', street: '9 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-06-01', photos: [] },
        { id: 'x5', street: '11 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x6', street: '', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x7', street: '', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] }];
      let ids = null; try { ids = (typeof okPastRows === 'function' ? okPastRows() : []).map(r => r.id).join(','); } catch (e) { ids = 'ERR ' + e; }
      S.past = keep; return ids; });
  }, PHONE19); return (LD['perch 27b took'] || {}).r; })());
  ok(OK27 === 'x1,x3,x4,x5,x6,x7', 'perch 27b: To OK shows one card per address, trade and install month (two bills for one job show once; another trade, month or address still shows; rows with no street are never merged)', OK27); }

/* ==== perch 27c (6 Dec 2026): who took it, a circle on every photo (Theo: "Can you add the circle for salesperson like company cam") ==== */
const TB27C = () => { const r = {}; ['p0', 'p1', 'p2'].forEach(id => { const t = document.querySelector('#gal .ph[data-ph="' + id + '"]'); if (!t) { r[id] = null; return; }
  const c = t.querySelector('.tby'), im = c ? c.querySelector('img') : null, cs = c ? getComputedStyle(c) : null, a = c ? c.getBoundingClientRect() : null, b = t.getBoundingClientRect(), e = t.querySelector('em');
  r[id] = { chip: !!c, img: !!im, src: im ? (im.getAttribute('src') || '').slice(0, 5) : '', txt: c ? c.textContent.trim() : '', hid: c ? c.getAttribute('aria-hidden') : null, pe: cs ? cs.pointerEvents : '',
    w: a ? Math.round(a.width) : 0, l: a ? Math.round(a.left - b.left) : -1, bt: a ? Math.round(b.bottom - a.bottom) : -1, fs: cs ? parseFloat(cs.fontSize) : 0, label: t.getAttribute('aria-label') || '', emGap: e && a ? Math.round(e.getBoundingClientRect().left - a.right) : null }; });
  const p1 = document.querySelector('#gal .ph[data-ph="p1"]'); if (p1) { p1.scrollIntoView({ block: 'center' }); const b = p1.getBoundingClientRect(), at = document.elementFromPoint(b.left + 20, b.bottom - 20); r.tap = !!at && !!at.closest('.ph[data-ph="p1"]') && !at.closest('.tby'); }
  return r; };
const SC27C = () => { const p = document.getElementById('pick'); return p ? { chips: p.querySelectorAll('.tby').length, imgs: p.querySelectorAll('img').length } : null; };
const CHK27C = (o, where) => { const r = o.t || {}, a = r.p0 || {}, b = r.p1 || {}, c = r.p2 || {}, sc = o.sc || {};
  ok(a.chip && a.img && a.src === 'blob:' && a.txt === '' && /, taken by Robin Sample, /.test(a.label) && a.emGap !== null && a.emGap >= 0, 'perch 27c: ' + where + ' a photo taken by a team member with a team photo carries that photo in a circle at its bottom left (the tile says "taken by Robin Sample"; "From phone" sits beside it, not under it)', a);
  ok(b.chip && !b.img && b.txt === 'CT' && /, taken by Casey Testcrew, /.test(b.label), 'perch 27c: ' + where + ' a photo taken by a team member with no team photo carries their initials (CT)', b);
  ok(r.p2 && !c.chip && !/taken by/.test(c.label), 'perch 27c: ' + where + ' a photo with no known taker carries no circle', c);
  ok([a, b].every(x => x.hid === 'true' && x.pe === 'none' && x.w >= 28 && x.w <= 32 && x.l >= 6 && x.l <= 10 && x.bt >= 6 && x.bt <= 10 && x.fs >= 11) && r.tap === true, 'perch 27c: ' + where + ' the circle is about 30px, 8px from the bottom-left corner, hidden from screen readers (the tile says it), text 11px or more, and a tap on it reaches the photo (pointer-events none)', { p0: a, p1: b, tap: r.tap });
  ok(sc.imgs > 0 && sc.chips === 0, 'perch 27c: ' + where + ' Show a customer carries no taker circles (photos only)', sc); };
await RUN21('perch 27c 390', { __rep27: 1, __who27c: 1 }, [SEED13], async (pg, o) => {
  await OPEN19(pg, 'a1'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p0"] .tby img'), null, 4000); await pg.waitForTimeout(250);
  o.t = await EV15(pg, TB27C); await EV15(pg, () => { const t = document.querySelector('#gal .ph[data-ph="p0"]'); if (t) t.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); }); await pg.waitForTimeout(150); await SHOT27(pg, 'p27c-390-photos.png');
  await EV15(pg, () => window.scrollTo(0, 0)); await pg.click('#showBtn'); await WAITF(pg, () => document.querySelectorAll('#pick .scrow img').length > 0, null, 5000); o.sc = await EV15(pg, SC27C);
}, PHONE19);
CHK27C(LD['perch 27c 390'] || {}, 'on a phone (390), a client\'s photos:');
await RUN21('perch 27c 1920', { __rep27: 1, __who27c: 1 }, [SEED13], async (pg, o) => {
  await pg.goto(P19 + '?wide'); await READY19(pg); await DESKOPEN16(pg, 'a1'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p0"] .tby img'), null, 4000); await pg.waitForTimeout(250);
  o.t = await EV15(pg, TB27C); await EV15(pg, () => { const t = document.querySelector('#gal .ph[data-ph="p0"]'); if (t) t.scrollIntoView({ block: 'center' }); }); await pg.waitForTimeout(150); await SHOT27(pg, 'p27c-1920-photos.png');
  await pg.click('#dinfo2 #showBtn'); await WAITF(pg, () => document.querySelectorAll('#pick .scrow img').length > 0, null, 5000); o.sc = await EV15(pg, SC27C);
}, { vp: { width: 1920, height: 1080 } });
CHK27C(LD['perch 27c 1920'] || {}, 'at a computer (1920), a client\'s photos:');


/* ==== perch 27d (6 Dec 2026): CompanyCam photos show who took them; Text works; only jpeg/png/webp team photos ==== */
{ const o = {}; await RUN21('perch 27d', {}, [], async (pg, q) => {
    await pg.goto(P19); await READY19(pg);
    q.r = await EV15(pg, () => { const out = {};
      try { out.sms = [smsHref({ phone: '(937) 555-0100' }), smsHref({ phone: '1-937-555-0100' }), smsHref({ phone: '555' }), smsHref({ phone: '' })].join('|'); } catch (e) { out.sms = 'ERR ' + e; }
      try { const k = Object.keys(STAFF)[0] || ''; const nm = k ? STAFF[k] : '';
        out.ccStaff = k ? ccAv({ by: nm }) : 'no-staff'; out.ccGone = ccAv({ by: 'Former Person' }); out.ccNone = ccAv({ by: '' }); out.ccXss = ccAv({ by: '<img src=x onerror=alert(1)>' }); } catch (e) { out.cc = 'ERR ' + e; }
      try { STAFFPIC['svg@cardinal.test'] = 'data:image/svg+xml;base64,PHN2Zy8+'; out.svg = picUrl('svg@cardinal.test'); delete STAFFPIC['svg@cardinal.test']; } catch (e) { out.svg = 'ERR ' + e; }
      return out; });
  }, PHONE19);
  const r = (LD['perch 27d'] || {}).r || {};
  ok(r.sms === 'sms:+19375550100|sms:+19375550100||', 'perch 27d: Text opens Messages with the client\'s number (10 or 11 digits); a short or missing number gives no Text button', r.sms);
  ok(/class="tby"/.test(r.ccGone || '') && />FP</.test(r.ccGone || '') && r.ccNone === '' && !/<img src=x/.test(r.ccXss || '') && (r.ccStaff === 'no-staff' || /class="tby"/.test(r.ccStaff || '')),'perch 27d: a CompanyCam photo shows who took it - someone no longer on the team keeps their initials (FP); no name, no circle; the name is escaped', { gone: r.ccGone, none: r.ccNone, xss: r.ccXss, staff: r.ccStaff });
  ok(r.svg === '', 'perch 27d: a team photo that is an SVG is not turned into a link on Perch\'s own address (only jpeg, png, webp)', r.svg);
}

ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
await browser.close();
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
