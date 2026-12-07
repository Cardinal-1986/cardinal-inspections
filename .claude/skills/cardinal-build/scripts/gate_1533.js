// SUPERSEDED by gate_1534.js (build 1534 replaced the four-question screen). Run this one against 1533 only.
// jsdom gate for build 1533: the house report on a regular lead (no door score, no knock buttons).
// Boots the REAL file and drives CardinalCitations.openHouse against a recording mock. Made-up addresses only.
// Usage: NODE_PATH=<jsdom> node gate_1533.js <index.html>   (point it at 1532 for the negative control: it must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const ME = 'jwamsley@cardinalrenovations.net';
const T = {
  house_facts: [
    { project_id: 'p1', status: 'ok', computed_at: '2026-12-07T12:00:00Z',
      facts: { county: { yrblt: 1955, stories: '1', sqft: 1200, last_sale: null, company_owner: false, roof_permit_year: null },
        storm: { event: { day: '2026-08-10', grade: 'possible', radar_in: 1.25, radar_in_1mi: 0, radar_mi: 1.6, spotter_in: null, spotter_mi: null },
                 recent: [{ day: '2026-08-10', grade: 'possible', radar_in: 1.25, radar_mi: 1.6, spotter_in: null, spotter_mi: null }] },
        roof: { kind: 'estimated', age: null }, owner: { kind: 'no sale on file' },
        jobs: { summary: { within_quarter_mi: 1, within_half_mi: 2, within_1_mi: 4, within_2_mi: 9, roofs_within_1_mi: 3 },
                nearest: [{ street: '9 Made Up Trl', city: 'Dayton', mi: 0.2, dir: 'NE', work: [{ trade: 'roof', month: '2026-07', colour: '' }] }] },
        as_of: '2026-12-07' } },
    { project_id: 'p3', status: 'no_address', computed_at: '2026-12-07T12:00:00Z', facts: null }]
};
let MODE = 'ok';           // 'ok' | 'missing'
const SEL = [];
function builder(name) {
  const q = { name, f: [], op: 'select' };
  const b = {
    select() { return b; }, order() { return b; }, limit() { return b; }, not() { return b; }, is() { return b; },
    single() { return b; }, maybeSingle() { return b; }, in() { return b; },
    eq(k, v) { q.f.push([k, v]); return b; },
    insert() { q.op = 'insert'; return b; }, update() { q.op = 'update'; return b; }, delete() { q.op = 'delete'; return b; }, upsert() { q.op = 'upsert'; return b; },
    then(res, rej) {
      let payload = { data: [], error: null };
      if (name === 'house_facts') {
        SEL.push({ op: q.op, f: q.f.slice() });
        if (MODE === 'missing') payload = { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.house_facts'" } };
        else payload = { data: T.house_facts.filter(r => q.f.every(([k, v]) => r[k] === v)).map(r => JSON.parse(JSON.stringify(r))), error: null };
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
const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const P1 = { id: 'p1', name: 'Test Client', address: '100 Sample Ln, Dayton, OH 45405', stage: 'Lead', checklist: JSON.stringify({ lead_source: 'Referral' }) };
const P2 = { id: 'p2', name: 'Test Two', address: '200 Example Ave, Dayton, OH 45405', stage: 'Prospect', checklist: '{}' };
const P3 = { id: 'p3', name: 'Test Three', address: '', stage: 'Lead', checklist: '{}' };
setTimeout(async () => {
  try {
    w.currentUser = { email: ME };
    w.my_email = () => ME;
    w.cacheProjects = [];
    const doc = w.document;
    const api = w.CardinalCitations || {};
    check('E0 CardinalCitations.openHouse exists', typeof api.openHouse === 'function');
    if (typeof api.openHouse !== 'function') throw new Error('no openHouse');
    // E1 a lead with facts
    api.openHouse(P1); await tick(60);
    const host = doc.getElementById('cr-cite');
    const t = txt(host);
    check('E1 the screen is open over the client page', host && host.classList.contains('open'));
    check('E1 the street is the title and the lead source and stage show', txt(host.querySelector('h1')) === '100 Sample Ln' && /Referral · Lead/.test(t), t.slice(0, 200));
    check('E1 it asked house_facts for this lead only', SEL.length === 1 && SEL[0].f.length === 1 && SEL[0].f[0][0] === 'project_id' && SEL[0].f[0][1] === 'p1', JSON.stringify(SEL));
    const qs = [...host.querySelectorAll('.dsq')].map(txt);
    check('E1 four questions, in order, and no new-owner question', qs.join('|') === 'Did a storm hit it?|Is the roof old?|Have we worked nearby?|How big is the job?', qs.join('|'));
    check('E1 no door score, no band, no score parts', !host.querySelector('.dsscore') && !host.querySelector('.dsnum') && !/Score part|Not scored|Door score/.test(t), t);
    check('E1 no knock buttons and no Make lead', !host.querySelector('[data-act="knock"]') && !host.querySelector('[data-act="lead"]') && !/At the door/.test(t));
    check('E1 storm: possible, radar, distance, date, and "a reason to look, not proof"', /POSSIBLE/.test(t) && /Possible: 1\.25″ hail on radar, 1\.6 mi away, Aug 10, 2026/.test(t) && /A reason to look, not proof\./.test(t), t);
    check('E1 roof age is a GUESS from the build year', /GUESS/.test(t) && /Built 1955; no roof permit on file/.test(t));
    check('E1 our jobs: 9 within 2 mi, 1 within a quarter mile, nearest roof', /9 jobs within 2 mi, 1 within a quarter mile/.test(t) && /Nearest: Roof, Jul 2026, 0\.2 mi NE/.test(t), t);
    check('E1 size: about 14 sq, rough', /About 14 sq, rough/.test(t), t);
    const more = host.querySelector('details.dsmore');
    check('E1 More detail: county card, hail, our jobs, roof sheet, no "how the score works"', more && /County card/.test(txt(more)) && /9 Made Up Trl/.test(txt(more)) && /Roof sheet/.test(txt(more)) && !/How the score works/.test(txt(more)));
    check('E1 a Map link to Google Maps for the address', /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=100%20Sample%20Ln/.test((host.querySelector('a.ctbtn') || {}).getAttribute ? host.querySelector('a.ctbtn').getAttribute('href') : ''));
    check('E1 no dollar sign and no client name', !/\$/.test(t) && !/Test Client/.test(t));
    // E2 Back returns to the client: the overlay closes and the next citations open is the list
    click(host.querySelector('[data-act="back"]')); await tick(20);
    check('E2 Back closes the house report', !host.classList.contains('open'));
    // E3 no row yet
    api.openHouse(P2); await tick(60);
    check('E3 a lead with no row says so in words', /No house report for this lead yet/.test(txt(host)), txt(host));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    // E4 no address
    api.openHouse(P3); await tick(60);
    check('E4 a lead with no street address says so', /has no street address/.test(txt(host)), txt(host));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    // E5 table missing
    MODE = 'missing'; api.openHouse(P1); await tick(60);
    check('E5 with no house_facts table: "not set up yet", nothing thrown', /House reports are not set up yet/.test(txt(host)), txt(host));
    click(host.querySelector('[data-act="back"]')); await tick(20); MODE = 'ok';
    // E6 the citations list still opens as the list after a house report
    api.open(); await tick(150);
    check('E6 City citations still opens its own list after a house report', /City citations/.test(txt(host.querySelector('h1'))), txt(host).slice(0, 120));
    // E7 the job menu door and its router branch
    check('E7 a House report tile in the job menu', /jt\(dbIc\('house'\), 'House report', '', 'house'\)/.test(html));
    check('E7 the router sends "house" to openHouse, not to showTab', /else if\(act === 'house'\)\{ if\(window\.CardinalCitations && window\.CardinalCitations\.openHouse\) window\.CardinalCitations\.openHouse\(pr\); \}/.test(html));
    check('E7 the house icon exists', /\bhouse:'M12 2\.5L2\.6 10\.1/.test(html));
  } catch (e) { check('harness ran without throwing: ' + (e && e.stack || e), false); }
  console.log(`\ngate_1533: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}`);
  process.exit(fails ? 1 : 0);
}, 4000);
