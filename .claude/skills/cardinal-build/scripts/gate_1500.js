// jsdom gate for build 1500: a former teammate's sign-in (jerry@) is off every team list.
// Boots the REAL file. Usage: NODE_PATH=<jsdom> node gate_1500.js <index.html>   (1499 must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
function builder() {
  const b = { select() { return b; }, order() { return b; }, limit() { return b; }, eq() { return b; }, single() { return b; },
    then(res, rej) { return Promise.resolve({ data: [], error: null }).then(res, rej); } };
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
const GONE = 'jerry@cardinalrenovations.net';
const STAYS = 'jwamsley@cardinalrenovations.net';
let fails = 0, passes = 0;
const check = (l, ok, d) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 300) : '')); ok ? passes++ : fails++; };
setTimeout(() => {
  try {
    const R = w.TEAM_ROSTER || [];
    check('J1 TEAM_ROSTER: his sign-in is gone', R.length > 0 && !R.some(m => String(m.email).toLowerCase() === GONE), JSON.stringify(R.map(m => m.email)));
    const wm = R.find(m => m.email === STAYS);
    check('J2 Jerry Wamsley stays, still reached by @wamsley', wm && wm.name === 'Jerry Wamsley' && wm.tag === 'wamsley', JSON.stringify(wm));
    check('J3 the rest of the team is untouched (8 people)', R.length === 8, R.length);
    check('J4 FORMER_TEAM holds exactly his sign-in', Array.isArray(w.FORMER_TEAM) && w.FORMER_TEAM.length === 1 && w.FORMER_TEAM[0] === GONE, JSON.stringify(w.FORMER_TEAM));
    // the Team page: team_profiles still has his row until the SQL runs; it must not list him either way
    let te = null;
    try { w.eval("cacheTeam = { 'jerry@cardinalrenovations.net': { name:'Former' }, 'pat@example.com': { name:'Pat Sample' } }; cacheProjects = [];"); te = w.eval('teamEmails()'); } catch (e) { te = 'threw ' + e.message; }
    check('J5 Team page: a team_profiles row for him is not listed; other profile rows still are', Array.isArray(te) && te.indexOf(GONE) === -1 && te.indexOf('pat@example.com') !== -1 && te.indexOf(STAYS) !== -1, JSON.stringify(te));
    // @tags
    const M = w.CardinalMentions;
    const to = names => (M && M.emails) ? M.emails(names, 'theo@cardinalrenovations.net') : null;
    check('J6 @vera reaches nobody', M && JSON.stringify(to(['vera'])) === '[]', JSON.stringify(to(['vera'])));
    check('J7 @wamsley reaches Jerry Wamsley', M && JSON.stringify(to(['wamsley'])) === JSON.stringify([STAYS]), JSON.stringify(to(['wamsley'])));
    check('J8 @jerry reaches nobody (no guessing between a current and a former Jerry)', M && JSON.stringify(to(['jerry'])) === '[]', JSON.stringify(to(['jerry'])));
    // the hard-coded pickers and maps (source, whole strings)
    check('J9 no option offers him (new estimate, import Assign to)', html.indexOf('<option value="' + GONE + '">') === -1);
    check('J10 no initials or rep-filter row for him', html.indexOf("'" + GONE + "':") === -1 && html.indexOf("{ email:'" + GONE + "'") === -1);
    check('J11 the Activity audit roster has no row for him', html.indexOf("{ name:'Jerry Vera'") === -1);
    const full = html.split(GONE).length - 1;
    check('J12 his full address appears exactly twice: FORMER_TEAM and the Rolodex NOT_TEAM', full === 2, full);
    check('J13 his surname is nowhere in the app (tags, notes, What’s New)', !/\bVera\b/.test(html) && !/\btag:'vera'/.test(html), (html.match(/.{40}\bVera\b.{40}/) || [''])[0]);
    check('J14 What’s New leads with 1500 and does not name him', /var CHANGELOG = \[\n  \{ b: 1500, d:'2026-12-02', t:'A former teammate is off the team lists'/.test(html));
    check('J15 stamp is build 1500', html.indexOf('>v2026-12-02 build 1500<') !== -1);
    check('J16 kept on purpose: the Bank Register tab (the record of payments to him)', html.indexOf("['jerry','Jerry',      function(r){ return r.grp === 'jerry'; }]") !== -1);
  } catch (e) { check('harness ran without throwing', false, e && e.stack); }
  const allOk = fails === 0;
  console.log((allOk ? 'GREEN' : 'RED') + ' gate_1500: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(allOk ? 0 : 1);
}, 900);
