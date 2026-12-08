// jsdom gate for build 1537 (flat roofs flagged) on top of 1534: the full house page (round 10) on a regular lead: rep screen + roof sheet on one page,
// its own link (#house/<id>), no door score, no knock buttons. Supersedes gate_1533 (1533 had four questions).
// Boots the REAL file and drives CardinalCitations.openHouse against a recording mock. Made-up addresses only.
// Usage: NODE_PATH=<jsdom> node gate_1534.js <index.html>   (point it at 1533 for the negative control: it must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const ME = 'jwamsley@cardinalrenovations.net';
const SHEET = { squares: 32.3, predominant_pitch: '6/12', facets: 6, ridge_ft: 55, hip_ft: 128, valley_ft: 20, eave_ft: 256, rake_ft: 0, gutter_ft: 256, downspouts: 2,
  eave_height_ft: 9.1, stories: 1, chimneys: [{ above_roof_ft: 6.5 }], trees_along_edge_pct: 35, facing_sq: { N: 7.9, E: 9.4, S: 7.8, W: 9.2 },
  outline_plan_sqft: 3073, lidar: 'OH_StatewideP3_1_B21', as_of: '2026-12-07',
  svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" id="testdraw"><rect width="10" height="10"/></svg>',
  photo: { jpg: 'AAAA', flight: ['Montgomery', 2022, 3] } };
const FACTS = {
  county: { yrblt: 1986, stories: '1', sqft: 2037, last_sale: '2026-06-03', company_owner: false, roof_permit_year: null },
  storm: { event: { day: '2026-08-10', grade: 'possible', radar_in: 1.25, radar_in_1mi: 0, radar_mi: 1.6, spotter_in: null, spotter_mi: null },
           recent: [{ day: '2026-08-10', grade: 'possible', radar_in: 1.25, radar_mi: 1.6, spotter_in: null, spotter_mi: null },
                    { day: '2025-04-04', grade: 'confirmed nearby', radar_in: null, radar_mi: null, spotter_in: 1.0, spotter_mi: 1.0 }] },
  tornado: [{ day: '2025-04-02', mi: 2.5, note: '' }],
  roof: { kind: 'estimated', age: null }, owner: { kind: 'new owner' },
  jobs: { summary: { within_quarter_mi: 1, within_half_mi: 2, within_1_mi: 4, within_2_mi: 6, roofs_within_1_mi: 3 },
          nearest: [{ street: '9 Made Up Trl', city: 'Dayton', mi: 0.14, dir: 'NW', work: [{ trade: 'windows', month: '2026-01', colour: '' }] },
                    { street: '11 Example Ln', city: 'Dayton', mi: 1.0, dir: 'NE', work: [{ trade: 'roof', month: '2026-07', colour: 'Black Sable' }] }] },
  money: { sale: { date: '2026-06-03', price: 300000, deed: 'general warranty deed', market: true, seller: 'person', buyer: 'person', county_value: 289400, ratio: 1.04 },
           ppsf: 147, grade: 'B-', cond: 'A', basement: false, comps_n: 9, comps_median_ppsf: 225,
           comps: [{ month: '2026-05', yrblt: 1984, sqft: 2364, basement: true, price: 460000, ppsf: 195, ratio: 1.23 },
                   { month: '2026-07', yrblt: 1979, sqft: 2341, basement: true, price: 545000, ppsf: 233, ratio: 1.47 }] },
  occupancy: { owner_occupied: false, homestead: false, rental: false },
  flood: { zone: 'X', subtype: 'AREA OF MINIMAL FLOOD HAZARD', sfha: false, panel: '39113C0000F', panel_date: '2022-10-27' },
  as_of: '2026-12-07' };
const T = {
  house_facts: [
    { project_id: 'p1', status: 'ok', computed_at: '2026-12-07T12:00:00Z', facts: FACTS, sheet: SHEET },
    { project_id: 'p4', status: 'ok', computed_at: '2026-12-07T12:00:00Z', facts: { county: null, storm: { event: null, recent: [] }, roof: { kind: 'unknown' }, jobs: { summary: {}, nearest: [] }, as_of: '2026-12-07' }, sheet: null },
    { project_id: 'p5', status: 'ok', computed_at: '2026-12-07T12:00:00Z', facts: FACTS, sheet: Object.assign({}, SHEET, { squares: 183.9, predominant_pitch: '2/12', pitches_sq: { '2/12': 21.7, '3/12': 10.2, '4/12': 34.7 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" id="flatdraw"><path stroke="#0a66c2" d="M0 0L5 5"/><text fill="#0a66c2">18′</text><path stroke="#22282d" d="M0 0L9 0"/></svg>' }) },
    { project_id: 'p6', status: 'ok', computed_at: '2026-12-07T12:00:00Z', facts: FACTS, sheet: Object.assign({}, SHEET, { pitches_sq: { '6/12': 30.1, '2/12': 1.0 } }) },
    { project_id: 'p3', status: 'no_address', computed_at: '2026-12-07T12:00:00Z', facts: null, sheet: null }],
  city_citations: [{ address: '100 SAMPLE LN', problem: 'Roof in disrepair', status: 'Open', case_date: '2026-09-01' }],
  projects: [{ id: '7f3a0000-0000-4000-8000-000000000001', name: 'Link Client', address: '300 Link Rd, Dayton, OH 45405', stage: 'Lead', checklist: '{}' }]
};
let MODE = 'ok';           // 'ok' | 'missing' | 'nosheetcol'
const SEL = [], CITE = [];
function builder(name) {
  const q = { name, f: [], op: 'select', cols: '' };
  const b = {
    select(c) { q.cols = c || ''; return b; }, order() { return b; }, limit() { return b; }, not() { return b; }, is() { return b; },
    single() { return b; }, maybeSingle() { return b; }, in() { return b; },
    ilike(k, v) { q.f.push(['~' + k, v]); return b; },
    eq(k, v) { q.f.push([k, v]); return b; },
    insert() { q.op = 'insert'; return b; }, update() { q.op = 'update'; return b; }, delete() { q.op = 'delete'; return b; }, upsert() { q.op = 'upsert'; return b; },
    then(res, rej) {
      let payload = { data: [], error: null };
      if (name === 'house_facts') {
        SEL.push({ op: q.op, f: q.f.slice(), cols: q.cols });
        if (MODE === 'missing') payload = { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.house_facts'" } };
        else if (MODE === 'nosheetcol' && /sheet/.test(q.cols)) payload = { data: null, error: { code: '42703', message: 'column house_facts.sheet does not exist' } };
        else payload = { data: T.house_facts.filter(r => q.f.every(([k, v]) => r[k] === v)).map(r => { const o = JSON.parse(JSON.stringify(r)); if (!/sheet/.test(q.cols)) delete o.sheet; return o; }), error: null };
      } else if (name === 'city_citations' && q.f.length) {
        CITE.push(q.f.slice());
        payload = { data: T.city_citations.slice(), error: null };
      } else if (name === 'projects') {
        payload = { data: T.projects.filter(r => q.f.every(([k, v]) => r[k] === v)), error: null };
      }
      return Promise.resolve(payload).then(res, rej);
    }
  };
  return b;
}
const supa = { from: builder, storage: { from: () => ({}) }, auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } };
const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://app.cardinalroster.com/', virtualConsole: vc, pretendToBeVisual: true,
  beforeParse(w) {
    Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { return this.parentNode; } });
    Object.defineProperty(w, 'supa', { value: supa, writable: false });
    Object.defineProperty(w, 'sb', { value: supa, writable: false });
    w.scrollTo = () => {};
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    w.fetch = async () => ({ ok: false, json: async () => ({}) });
  }
});
const w = dom.window;
let fails = 0, passes = 0;
const check = (l, ok, d) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 300) : '')); ok ? passes++ : fails++; };
const tick = ms => new Promise(r => setTimeout(r, ms));
const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
// cells and blocks get a space after them, the way a reader sees them (textContent runs '32.3' and '32.7' together)
const txt = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('td,th,li,h1,h3,p,div,button,small,summary').forEach(n => n.append(' ')); return c.textContent.replace(/\s+/g, ' ').trim(); };
const P1 = { id: 'p1', name: 'Test Client', phone: '(937) 555-0100', sales_rep: ME, created_at: '2026-11-10T12:00:00Z', updated_at: '2026-12-06T12:00:00Z',
  address: '100 Sample Ln, Dayton, OH 45405', stage: 'Prospect',
  checklist: JSON.stringify({ lead_source: 'Referral', meas: { sq: '32.7', pitch: '6/12', ridge: '56', hip: '125', valley: '20', eave: '246', rake: '0', source: 'Roofr' } }) };
const P2 = { id: 'p2', name: 'Test Two', address: '200 Example Ave, Dayton, OH 45405', stage: 'Prospect', checklist: '{}' };
const P3 = { id: 'p3', name: 'Test Three', address: '', stage: 'Lead', checklist: '{}' };
const P5 = { id: 'p5', name: 'Flat Bldg', address: '500 Sample St, Dayton, OH 45402', stage: 'Lead', checklist: '{}' };
const P6 = { id: 'p6', name: 'Pitched House', address: '600 Sample St, Dayton, OH 45402', stage: 'Lead', checklist: '{}' };
const P4 = { id: 'p4', name: 'Test Four', address: '400 Nowhere Rd, Xenia, OH 45385', stage: 'Lead', checklist: '{}' };
setTimeout(async () => {
  try {
    w.currentUser = { email: ME };
    w.my_email = () => ME;
    w.cacheProjects = [];
    let opened = null; w.openProject = id => { opened = id; };
    const doc = w.document;
    const api = w.CardinalCitations || {};
    check('E0 CardinalCitations.openHouse exists', typeof api.openHouse === 'function');
    if (typeof api.openHouse !== 'function') throw new Error('no openHouse');
    // E1 a lead with facts, a roof sheet and a Roofr report
    api.openHouse(P1); await tick(80);
    const host = doc.getElementById('cr-cite');
    const t = txt(host);
    const rep = host.querySelector('#hpreport'), sheet = host.querySelector('#hpsheet');
    check('E1 one page: the report and the roof sheet are both on it, report first', rep && sheet && (rep.compareDocumentPosition(sheet) & 4));
    check('E1 it asked for this lead only, with the sheet column', SEL.length === 1 && SEL[0].f.length === 1 && SEL[0].f[0][1] === 'p1' && /sheet/.test(SEL[0].cols), JSON.stringify(SEL));
    check('E1 the street is the title, the CRM name shows, the aerial photo is there', txt(rep.querySelector('h1')) === '100 Sample Ln' && /Test Client/.test(txt(rep)) && rep.querySelector('img.hpimg'));
    check('E1 the CRM band: Your lead, stage, source, Call and Text', /Your lead/.test(txt(rep)) && /Prospect \(Referral\)/.test(txt(rep)) &&
      rep.querySelector('a[href="tel:9375550100"]') && rep.querySelector('a[href="sms:9375550100"]'));
    check('E1 talking points with the storm and the inspection question', /Talking points/.test(t) && /after you bought/.test(t) && /Did the inspection before you bought/.test(t), t.slice(0, 400));
    const qs = [...rep.querySelectorAll('.hpq .dsq')].map(txt);
    check('E1 five questions in order, the new-owner one included', qs.join('|') === 'Did a storm hit it?|Is the roof old?|Have we worked nearby?|Is it a new owner?|How big is the job?', qs.join('|'));
    check('E1 storm: since they bought vs the seller\'s time, the tornado, time limits, which storm, the don\'ts', /Since they bought:.*1\.25″ hail on radar, 1\.6 mi away, Aug 10, 2026/.test(t) &&
      /Before they bought \(seller’s\):.*Tornado \(NWS survey\), 2\.5 mi, Apr 2, 2025/.test(t) && /Time limits:/.test(t) && /Which storm\?/.test(t) && /A reason to look, not proof\./.test(t), t);
    check('E1 roof age: a guess from 1986, could be newer, and the sale against nearby sales', /GUESS/.test(t) && /built 1986/.test(t) && /Could be newer/.test(t) &&
      /sold for 1\.04× its county value; the 2 one-story sales nearby sold for 1\.23–1\.47× theirs\. So it sold low/.test(t), t);
    check('E1 jobs nearby: 6 within 2 mi and the nearest two', /confirmed: 6 jobs within 2 mi/.test(t) && /Windows, 9 Made Up Trl, 0\.14 mi, Jan 2026/.test(t) && /Roof \(Black Sable\), 11 Example Ln/.test(t), t);
    check('E1 new owner: YES, bought Jun 3, 2026, person, general warranty deed, not a rental, lives-there caveat',
      /bought Jun 3, 2026 · new owners often re-roof/.test(t) && /Bought by a person, on a general warranty deed\. Not a registered rental\./.test(t) && /Lives there\? Not known yet/.test(t), t);
    check('E1 size: Roofr 32.7 vs lidar 32.3, hip roof orders 37 sq, the 7.6% warning', /33 SQ/.test(t) && /Roofr 32\.7 sq, lidar 32\.3: about 1% apart\. A hip roof orders about 37 sq/.test(t) && /typical miss is 7\.6%/.test(t), t);
    const more = rep.querySelector('details.dsmore');
    const mt = txt(more);
    check('E1 More detail: owner, CRM, jobs, money with comps, risk', /Name in the CRM/.test(mt) && /Rep/.test(mt) && /Our jobs nearby \(6 within 2 mi\)/.test(mt) &&
      /\$300,000/.test(mt) && /\$147/.test(mt) && /\$460,000 · \$195\/sq ft · 1\.23×/.test(mt) && /\$289,400/.test(mt) && /FEMA zone X: low/.test(mt), mt);
    await tick(60);
    check('E1 city citations line: one read by number + street word, and it shows the citation', CITE.length === 1 && CITE[0][0][0] === '~address' && CITE[0][0][1] === '100 %sample%' &&
      /Roof in disrepair, Sep 1, 2026 \(Open\)/.test(txt(host.querySelector('[data-hpcite]'))), JSON.stringify(CITE) + ' ' + txt(host.querySelector('[data-hpcite]')));
    const st = txt(sheet);
    check('E1 roof sheet: title, the drawing, lidar vs Roofr table', /Roof & House Sheet/.test(st) && sheet.querySelector('svg#testdraw') && /Roof: lidar vs Roofr/.test(st) && /Squares 32\.3 32\.7 −1%/.test(st), st.slice(0, 500));
    check('E1 order estimate from Roofr: 37 sq at 12%, 111 bundles, cap 181 ft 6 bdl, ice & water 512 ft 9 rolls', /ORDER FROM ROOFR: 32\.7 sq → 37 sq at 12% · 111 bundles/.test(st) &&
      /181 ft · 6 bdl/.test(st) && /512 ft · 9 rolls with laps/.test(st), st);
    check('E1 ventilation from the county area and the ridge vent', /attic about 2,037 sq ft/.test(st) && /Ridge vent, OC VentSure \(18 sq in\/ft\) 28 ft needed · 7 pcs of 4 ft/.test(st), st);
    check('E1 check on site, house & site, storms on record, footer', /Check on site/.test(st) && /Chimney: height reads 6\.5 ft/.test(st) && /Roof facing N \/ E \/ S \/ W 23 \/ 27 \/ 23 \/ 27%/.test(st) &&
      /about 9 ft, ladder only/.test(st) && /Storms on record/.test(st) && /seller’s time/.test(st) && /internal, not for the homeowner/.test(st), st);
    check('E1 no door score, no knock buttons, no county owner or seller name', !host.querySelector('.dsscore') && !host.querySelector('[data-act="knock"]') && !/Door score|Score part/.test(t) && !/Seller [A-Z]/.test(t));
    // E2 the switch and Copy link
    check('E2 the pinned switch: House report, Roof sheet, Copy link', txt(host.querySelector('.hptabs')) === 'House report Roof sheet Copy link');
    let copied = null; Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async u => { copied = u; } }, configurable: true });
    click(host.querySelector('[data-act="hplink"]')); await tick(20);
    check('E2 Copy link copies the page\'s own link', copied === 'https://app.cardinalroster.com/#house/p1', copied);
    // E3 Open job closes the page and opens the job
    click(host.querySelector('[data-act="hpjob"]')); await tick(20);
    check('E3 Open job closes the page and opens that job', !host.classList.contains('open') && opened === 'p1', opened);
    // E4 a lead outside Montgomery with no sheet and no Roofr
    api.openHouse(P4); await tick(80);
    const t4 = txt(host);
    check('E4 no county card, no sheet, no Roofr: each says so in words', /no county card for this address/.test(t4) && /not measured yet/.test(t4) && /No roof sheet for this house yet/.test(t4), t4);
    click(host.querySelector('[data-act="back"]')); await tick(20);
    // E5 the empty states still work
    api.openHouse(P2); await tick(60);
    check('E5 a lead with no row says so', /No house report for this lead yet/.test(txt(host)), txt(host));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    api.openHouse(P3); await tick(60);
    check('E5 a lead with no street address says so', /has no street address/.test(txt(host)), txt(host));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    MODE = 'missing'; api.openHouse(P1); await tick(60);
    check('E5 no house_facts table: "not set up yet", nothing thrown', /House reports are not set up yet/.test(txt(host)), txt(host));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    // E6 before the 1534 SQL: no sheet column -> the report still shows, the sheet says it is not made yet
    MODE = 'nosheetcol'; SEL.length = 0; api.openHouse(P1); await tick(80);
    check('E6 no sheet column yet: it retries without it and still shows the five questions', SEL.length === 2 && !/sheet/.test(SEL[1].cols) && host.querySelectorAll('.hpq').length === 5 && /No roof sheet for this house yet/.test(txt(host)), JSON.stringify(SEL));
    click(host.querySelector('[data-act="back"]')); await tick(20); MODE = 'ok';
    // E7 the page's own link opens the lead (fetched from projects when it is not loaded)
    w.location.hash = '#house/7f3a0000-0000-4000-8000-000000000001'; await tick(1200);
    check('E7 #house/<id> opens that lead\'s page', host.classList.contains('open') && /300 Link Rd/.test(txt(host.querySelector('h1'))), txt(host).slice(0, 200));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    check('E7 the boot keeps a #house/ link before it resets the hash', /window\.__crHouseLink = location\.hash/.test(html));
    // E8 citations list still opens as the list; the job menu door is unchanged
    api.open(); await tick(150);
    check('E8 City citations still opens its own list after a house page', /City citations/.test(txt(host.querySelector('h1'))), txt(host).slice(0, 120));
    check('E8 the House report tile and its router branch are unchanged', /jt\(dbIc\('house'\), 'House report', '', 'house'\)/.test(html) &&
      /else if\(act === 'house'\)\{ if\(window\.CardinalCitations && window\.CardinalCitations\.openHouse\) window\.CardinalCitations\.openHouse\(pr\); \}/.test(html));
    // E9 (1537) a roof that is 64% flat, no Roofr: flagged, lines hidden, no shingle order
    api.openHouse(P5); await tick(80);
    const t9 = txt(host), fig = host.querySelector('figure.hpdraw');
    check('E9 size question says FLAT ROOF with the share, no walkable gable', /FLAT ROOF/.test(t9) && /mostly flat \(64%\): commercial or flat roof/.test(t9) && !/walkable/.test(t9) && !/184 SQ/.test(t9), t9.slice(0, 900));
    check('E9 sheet: drawing flagged hpflat, warning shown, legend is the outline only', fig && fig.classList.contains('hpflat') && /Flat or commercial roof\. About 64% of this roof is flat/.test(t9) && /Outline 256 ft/.test(txt(fig)) && !/Valley/.test(txt(fig)), fig && txt(fig));
    check('E9 the CSS hides valley lines and labels inside .hpflat', /#cr-cite \.hpflat svg \[stroke="#0a66c2"\]/.test(html) && /\.hpflat svg text\[fill="#0a66c2"\]/.test(html));
    check('E9 no lidar table and no shingle order on a flat roof', !/Roof from lidar/.test(t9) && host.querySelector('#hpsheet') && !/Squares/.test(txt(host.querySelector('#hpsheet'))), txt(host.querySelector('#hpsheet')).slice(0, 600));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    // E10 a pitched house (3% flat) is unchanged
    api.openHouse(P6); await tick(80);
    const t10 = txt(host);
    check('E10 pitched house: normal size answer, lidar table, no flat flag', /6\/12 hip, 1 story, walkable/.test(t10) && /32 SQ/.test(t10) && /Roof from lidar/.test(t10) && !host.querySelector('.hpflat') && !/FLAT ROOF/.test(t10), t10.slice(0, 900));
    click(host.querySelector('[data-act="back"]')); await tick(20);
  } catch (e) { check('harness ran without throwing: ' + (e && e.stack || e), false); }
  console.log(`\ngate_1537: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}`);
  process.exit(fails ? 1 : 0);
}, 4000);
