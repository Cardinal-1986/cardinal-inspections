// jsdom gate for build 1497: Rolodex polish. Boots the REAL file and drives the real CardinalRolodex.
// Made-up names only. Usage: NODE_PATH=<jsdom> node gate_1497.js <index.html>  (1495 must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const ME = 'theo@cardinalrenovations.net';
const T = {
  rolodex_contacts: [],
  team_profiles: [
    { email: ME, name: 'Theo Test', title: 'Admin' },
    { email: 'rep@cardinalrenovations.net', name: 'Rep Person', title: 'Sales' },
    { email: 'theo+practice@cardinalrenovations.net', name: 'Practice Person', title: 'Sales' },
    { email: 'audit@cardinalrenovations.net', name: 'Audit' },
    { email: 'jerry@cardinalrenovations.net', name: 'Former Partner', title: 'Sales' }],
  crews: [
    { id: 'c1', name: 'Sam Sample', trade: 'General Repairs', contact_name: 'Sam Sample', contact_phone: '555-010-4000', archived: false },
    { id: 'c2', name: 'Lou Example', trade: 'Roofing', contact_name: 'Lou', archived: false },
    { id: 'c3', name: 'Max', trade: 'Siding', contact_name: 'Max Longname', archived: false },
    { id: 'c4', name: 'Bartholomew Maximilian Fitzgerald-Worthington Roofing and Restoration', trade: 'Roofing', archived: false }]
};
function builder(name) {
  const b = {
    select() { return b; }, order() { return b; }, limit() { return b; }, eq() { return b; }, single() { return b; },
    then(res, rej) { return Promise.resolve({ data: (T[name] || []).slice(), error: null }).then(res, rej); }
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
setTimeout(async () => {
  try {
    w.currentUser = { email: ME };
    const doc = w.document;
    check('P0 CardinalRolodex exists', w.CardinalRolodex && typeof w.CardinalRolodex.open === 'function');
    w.CardinalRolodex.open();
    await tick(60);
    const host = doc.getElementById('cr-rdx');
    const row = key => host.querySelector('.rxrow[data-key="' + key + '"]');
    const meta = key => { const r = row(key); const m = r && r.querySelector('.rxmeta'); return m ? txt(m) : null; };
    // P1 the name said once
    check('P1 crew named for its contact: subtitle is the trade only', meta('c:c1') === 'General Repairs crew', meta('c:c1'));
    check('P2 contact = first name of the title: trade only', meta('c:c2') === 'Roofing crew', meta('c:c2'));
    check('P3 a longer contact name still shows', meta('c:c3') === 'Max Longname · Siding crew', meta('c:c3'));
    // P4 detail card has no Contact line when it repeats the title
    click(row('c:c1').querySelector('.rxmain')); await tick(20);
    const labels = Array.from(host.querySelectorAll('.rxi .l')).map(txt);
    check('P4 detail: no Contact line repeating the title', labels.indexOf('Contact') === -1 && labels.indexOf('Company') !== -1, labels.join(','));
    check('P5 detail subtitle is the trade only', txt(host.querySelector('.rxsub')) === 'General Repairs crew', txt(host.querySelector('.rxsub')));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    // P6 team rows: test, system and former accounts not listed
    const teamKeys = Array.from(host.querySelectorAll('.rxrow')).map(r => r.getAttribute('data-key')).filter(k => k.indexOf('t:') === 0);
    check('P6 practice (plus-addressed) account hidden', teamKeys.indexOf('t:theo+practice@cardinalrenovations.net') === -1, teamKeys.join(','));
    check('P7 audit@ hidden', teamKeys.indexOf('t:audit@cardinalrenovations.net') === -1, teamKeys.join(','));
    check('P8 jerry@ (former teammate) hidden', teamKeys.indexOf('t:jerry@cardinalrenovations.net') === -1, teamKeys.join(','));
    check('P9 real teammates still listed', teamKeys.length === 2 && teamKeys.indexOf('t:rep@cardinalrenovations.net') !== -1, teamKeys.join(','));
    // P10 chips: empty categories carry no number, full ones do
    const chip = k => host.querySelector('.rxchip[data-chip="' + k + '"]');
    check('P10 empty Suppliers chip has no count', chip('supplier') && !chip('supplier').querySelector('b') && txt(chip('supplier')) === 'Suppliers', chip('supplier') && chip('supplier').outerHTML);
    check('P11 Trades chip still counts', chip('trade') && txt(chip('trade').querySelector('b')) === '4', chip('trade') && chip('trade').outerHTML);
    check('P12 All chip counts the shown rows (2 team + 4 crews)', chip('all') && txt(chip('all').querySelector('b')) === '6', chip('all') && chip('all').outerHTML);
    // P13-15 CSS: hover only where it hovers, names wrap to 2 lines
    const css = (doc.getElementById('cr-rdx-styles') || {}).textContent || '';
    check('P13 hover fill sits inside @media (hover:hover)', /@media \(hover:hover\)\{ #cr-rdx \.rxmain:hover\{/.test(css));
    check('P14 no bare .rxmain:hover outside the media query', (css.match(/\.rxmain:hover/g) || []).length === 1);
    check('P15 names clamp at two lines, no nowrap', /#cr-rdx \.rxname\{[^}]*-webkit-line-clamp:2/.test(css) && !/#cr-rdx \.rxname\{[^}]*nowrap/.test(css));
    // P17-19 Theo, 1 Dec: the team first; no partnership contacts
    const rules = Array.from(host.querySelectorAll('.rxrule')).map(txt);
    check('P17 the Cardinal team is the first section', /^Cardinal team/.test(rules[0] || ''), rules.join(' | '));
    const chips = Array.from(host.querySelectorAll('.rxchip')).map(c => c.getAttribute('data-chip'));
    check('P18 the team chip comes right after All', chips[0] === 'all' && chips[1] === 'staff', chips.join(','));
    click(host.querySelector('.rxchip[data-chip="nonprofit"]')); await tick(20);
    check('P19 no Community Partners door in the Rolodex', !host.querySelector('[data-door="nonprofit"]') && txt(host).indexOf('Community Partners') === -1, txt(host).slice(0, 200));
    click(host.querySelector('.rxchip[data-chip="all"]')); await tick(20);
    // P16 the long crew name is in the DOM whole (nothing cut in the markup)
    check('P16 long name kept whole in the row', txt(row('c:c4').querySelector('.rxname')).indexOf('Fitzgerald-Worthington Roofing and Restoration') !== -1);
  } catch (e) { check('harness ran without throwing', false, e && e.stack); }
  const allOk = fails === 0;
  console.log((allOk ? 'GREEN' : 'RED') + ' gate_1497: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(allOk ? 0 : 1);
}, 900);
