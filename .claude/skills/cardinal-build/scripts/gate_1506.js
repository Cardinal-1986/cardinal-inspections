// jsdom gate for build 1506: the home screen's Activity Count tiles are buttons. Each job count opens
// Leads & Jobs on exactly the jobs it counted (filter group "Last 30 Days"); Money Collected is unchanged.
// Boots the REAL file. Made-up names only. Usage: NODE_PATH=<jsdom> node gate_1506.js <index.html>  (1503 must go RED)
'use strict';
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
function builder() {
  const b = { select() { return b; }, order() { return b; }, limit() { return b; }, eq() { return b; }, single() { return b; },
    insert() { return b; }, update() { return b; }, in() { return b; }, maybeSingle() { return b; },
    then(res, rej) { return Promise.resolve({ data: [], error: null }).then(res, rej); } };
  return b;
}
const supa = { from: builder, storage: { from: () => ({}) }, auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } };
const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://app.cardinalroster.com/', virtualConsole: new VirtualConsole(), pretendToBeVisual: true,
  beforeParse(w) {
    Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { return this.parentNode; } });
    Object.defineProperty(w, 'supa', { value: supa, writable: false });
    Object.defineProperty(w, 'sb', { value: supa, writable: false });
    w.scrollTo = () => {};
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    w.fetch = async () => ({ ok: false, json: async () => ({}) });
    w.alert = () => {};
  }
});
const w = dom.window;
let fails = 0, passes = 0;
const check = (l, ok, d) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 400) : '')); ok ? passes++ : fails++; };
const tryv = (f, dflt) => { try { return f(); } catch (e) { return dflt === undefined ? 'threw ' + e.message : dflt; } };   // a control must report red, never crash

const DAY = 86400000, now = Date.now();
const iso = (daysAgo) => new Date(now - daysAgo * DAY).toISOString();
const imp = new Date(now - 5 * DAY).toISOString().slice(0, 10);          // a migration day inside the window
const P = [
  { id: 'a1', name: 'Alder Sample',  stage: 'Lead',      created_at: iso(5),   checklist: '{}' },
  { id: 'b2', name: 'Birch Sample',  stage: 'Approved',  created_at: iso(100), checklist: JSON.stringify({ t_Approved: iso(3) }) },
  { id: 'c3', name: 'Cedar Sample',  stage: 'Completed', created_at: iso(10),  checklist: JSON.stringify({ t_Approved: iso(8), t_Completed: iso(2) }) },
  { id: 'd4', name: 'Dogwood Sample', stage: 'Closed',   created_at: iso(200), checklist: JSON.stringify({ t_Invoiced: iso(20), t_Closed: iso(1) }) },
  { id: 'e5', name: 'Elm Sample',    stage: 'Scheduled', created_at: iso(200), checklist: JSON.stringify({ t_Approved: iso(90) }) },
  // moved over from the old system: its "completed" stamp is the import day at noon, which is not this month's work (1370)
  { id: 'f6', name: 'Fir Sample',    stage: 'Completed', created_at: iso(300), checklist: JSON.stringify({ acculynx_import: imp, t_Completed: imp + 'T12:00:00.000Z' }) }
];
const EXPECT = { 'New': ['a1', 'c3'], 'Approved': ['b2', 'c3'], 'Completed': ['c3'], 'Invoiced': ['d4'], 'Closed': ['d4'] };
const TILE = { 'New': 'New Leads', 'Approved': 'Jobs Approved', 'Completed': 'Jobs Completed', 'Invoiced': 'Jobs Invoiced', 'Closed': 'Jobs Closed' };

const strip = () => w.document.getElementById('actStrip');
const tiles = () => [...strip().children];
const tileFor = (word) => tiles().find((t) => t.querySelector('span') && t.querySelector('span').textContent.replace(/\s+/g, ' ').trim() === TILE[word].replace(' ', ''))
  || tiles().find((t) => t.textContent.replace(/\s+/g, '').indexOf(TILE[word].replace(/\s+/g, '')) === 0);
const num = (t) => t && t.querySelector('b') ? t.querySelector('b').textContent.trim() : '(no tile)';
const listIds = () => [...w.document.querySelectorAll('#ljList [data-lj]')].map((c) => c.getAttribute('data-lj')).sort();
const leadsOpen = () => w.document.getElementById('leadsView').style.display === 'block';
const setProjects = (rows) => w.eval('cacheProjects = ' + JSON.stringify(rows) + '; cacheCollections = []; collPaid = {};');
const goHome = () => tryv(() => { w.eval('hideAllViews()'); w.eval('ljState.sets = {}'); w.document.getElementById('ljSearch').value = ''; }, null);

setTimeout(() => {
  try {
    let arCalls = 0;
    w.openAR = () => { arCalls++; };
    w.is_admin = () => false;
    setProjects(P);
    tryv(() => w.eval('renderActivityCount()'));

    // A. the strip: six tiles, the five job counts are buttons carrying the right numbers
    check('A1 six tiles are drawn', tiles().length === 6, tiles().length);
    Object.keys(EXPECT).forEach((k) => {
      const t = tileFor(k);
      check('A2 ' + TILE[k] + ' shows ' + EXPECT[k].length, num(t) === String(EXPECT[k].length), num(t));
      check('A3 ' + TILE[k] + ' is a button that opens a list', t && t.tagName === 'BUTTON' && t.getAttribute('type') === 'button' && t.classList.contains('actgo') && !!t.getAttribute('data-actlist'),
        t ? t.outerHTML.slice(0, 160) : 'no tile');
    });
    const money = tiles().find((t) => /Money/.test(t.textContent));
    check('A4 Money Collected for a non-admin is still a plain box (no door to the money)', money && money.tagName === 'DIV' && !money.hasAttribute('data-actlist') && !money.hasAttribute('data-actmoney'), money && money.outerHTML.slice(0, 120));
    check('A5 a moved-over job stamped at noon on its import day is not counted as completed (1370)', num(tileFor('Completed')) === '1', num(tileFor('Completed')));

    // B. each tile opens Leads & Jobs on exactly the jobs it counted
    Object.keys(EXPECT).forEach((k) => {
      goHome();
      w.document.getElementById('ljSearch').value = 'zzz left over';      // a stale search must not hide rows
      const t = tileFor(k);
      tryv(() => t.click());
      const ids = listIds();
      check('B1 ' + TILE[k] + ' opens Leads & Jobs', leadsOpen());
      check('B2 ' + TILE[k] + ' lists exactly the jobs it counted', JSON.stringify(ids) === JSON.stringify(EXPECT[k].slice().sort()), JSON.stringify(ids));
      check('B3 ' + TILE[k] + ': the count on the list equals the tile', w.document.getElementById('ljCount').textContent === num(t), w.document.getElementById('ljCount').textContent + ' vs ' + num(t));
    });
    goHome();
    w.document.getElementById('ljSearch').value = 'zzz left over';
    tryv(() => tileFor('Approved').click());
    check('B4 the search box is cleared on the way in', w.document.getElementById('ljSearch').value === '', w.document.getElementById('ljSearch').value);
    const chips = [...w.document.querySelectorAll('#ljActive .ljactx')].map((c) => c.getAttribute('data-g') + '|' + c.getAttribute('data-v'));
    check('B5 the filter shows as one removable chip that says what it is', chips.length === 1 && chips[0] === 'recent|Approved · 30 days', JSON.stringify(chips));
    const sets = tryv(() => JSON.parse(w.eval('JSON.stringify(ljState.sets)')), {});
    check('B6 it is the only filter set', JSON.stringify(sets) === JSON.stringify({ recent: ['Approved · 30 days'] }), JSON.stringify(sets));
    const x = w.document.querySelector('#ljActive .ljactx');
    tryv(() => x.click());
    check('B7 removing the chip brings every job back', listIds().length === P.length, listIds().length);

    // C. the same choice is an ordinary filter in Leads & Jobs, in the tiles' order, with the tiles' numbers
    const grp = w.document.querySelector('#ljRailMount .ljgroup[data-g="recent"]');
    const opts = grp ? [...grp.querySelectorAll('.ljopt')].map((o) => o.querySelector('input').value + '=' + o.querySelector('.cnt').textContent) : [];
    check('C1 Leads & Jobs has a "Last 30 Days" filter group', grp && /Last 30 Days/.test(grp.querySelector('b').textContent), grp ? grp.querySelector('b').textContent : 'no group');
    check('C2 its options are the five tiles, in order, with the same numbers',
      JSON.stringify(opts) === JSON.stringify(['New · 30 days=2', 'Approved · 30 days=2', 'Completed · 30 days=1', 'Invoiced · 30 days=1', 'Closed · 30 days=1']), JSON.stringify(opts));
    const rule = tryv(() => w.eval('crRecentActs(cacheProjects[2]).join("|")'));
    check('C3 one rule answers for a job (the tiles and the filter both read it)', rule === 'New · 30 days|Approved · 30 days|Completed · 30 days', rule);

    // D. a zero tile still opens, on an honest empty list
    goHome();
    setProjects([P[4]]);
    tryv(() => w.eval('renderActivityCount()'));
    check('D1 with nothing in the window every job tile reads 0', Object.keys(EXPECT).every((k) => num(tileFor(k)) === '0'), Object.keys(EXPECT).map((k) => num(tileFor(k))).join());
    tryv(() => tileFor('Approved').click());
    check('D2 a 0 tile opens Leads & Jobs on an empty list, not on every job', leadsOpen() && listIds().length === 0 && /Nothing here/.test(w.document.getElementById('ljList').textContent), w.document.getElementById('ljList').textContent.slice(0, 80));

    // E. Money Collected is unchanged: admins get the door to Invoices & AR, and it does not open the list
    goHome();
    w.is_admin = () => true;
    setProjects(P);
    tryv(() => w.eval('renderActivityCount()'));
    const m2 = tiles().find((t) => /Money/.test(t.textContent));
    check('E1 Money Collected for an admin is the same button as before', m2 && m2.tagName === 'BUTTON' && m2.hasAttribute('data-actmoney') && !m2.hasAttribute('data-actlist'), m2 && m2.outerHTML.slice(0, 140));
    tryv(() => m2.click());
    check('E2 it opens Invoices & AR once and leaves Leads & Jobs closed', arCalls === 1 && !leadsOpen(), 'openAR calls ' + arCalls + ', leads open ' + leadsOpen());
    tryv(() => tileFor('New').click());
    check('E3 a job tile does not open Invoices & AR', arCalls === 1 && leadsOpen(), 'openAR calls ' + arCalls);
    tryv(() => { w.eval('renderActivityCount()'); w.eval('renderActivityCount()'); });
    goHome(); tryv(() => tileFor('Closed').click());
    check('E4 redrawing the strip does not stack click handlers (one open per tap)', JSON.stringify(listIds()) === JSON.stringify(['d4']) && arCalls === 1, JSON.stringify(listIds()) + ' / ' + arCalls);

    // F. the build
    const st = /data-cr-footer[^>]*>v(\d{4}-\d\d-\d\d) build (\d+)</.exec(html);
    check('F1 stamp is build 1506 or later, and What’s New has the 1506 entry', st && Number(st[2]) >= 1506 && /\{ b: 1506, d:'2026-12-03'/.test(html), st && st[0].slice(-28));
  } catch (e) { check('harness ran without throwing', false, e && e.stack); }
  console.log((fails === 0 ? 'GREEN' : 'RED') + ' gate_1506: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails === 0 ? 0 : 1);
}, 900);
