// jsdom gate for build 1502: the Team page is the roster plus team profiles, minus former sign-ins.
// Boots the REAL file. Made-up addresses only. Usage: NODE_PATH=<jsdom> node gate_1502.js <index.html>  (1501 must go RED)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
function builder() {
  const b = { select() { return b; }, order() { return b; }, limit() { return b; }, eq() { return b; }, single() { return b; },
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
  }
});
const w = dom.window;
let fails = 0, passes = 0;
const check = (l, ok, d) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 300) : '')); ok ? passes++ : fails++; };
setTimeout(() => {
  try {
    let te = null;
    try {
      w.eval("cacheTeam = { 'pat@example.com': { name:'Pat Sample' }, 'jerry@cardinalrenovations.net': { name:'Former' } };" +
             "cacheProjects = [ { created_by:'partner@example.org' }, { created_by:'not-an-email-2026' }, { created_by:'gone@example.com' }, { created_by:'theo@cardinalrenovations.net' } ];");
      te = w.eval('teamEmails()');
    } catch (e) { te = 'threw ' + e.message; }
    const R = (w.TEAM_ROSTER || []).map(m => m.email);
    check('T1 every roster member is listed', Array.isArray(te) && R.length === 8 && R.every(e => te.indexOf(e) !== -1), JSON.stringify(te));
    check('T2 a team profile that is not on the roster is still listed', Array.isArray(te) && te.indexOf('pat@example.com') !== -1, JSON.stringify(te));
    check('T3 a former sign-in with a profile row is not listed', Array.isArray(te) && te.indexOf('jerry@cardinalrenovations.net') === -1, JSON.stringify(te));
    check('T4 a project creator with no profile (partner, junk, former sign-in) is not listed', Array.isArray(te) &&
      ['partner@example.org', 'not-an-email-2026', 'gone@example.com'].every(e => te.indexOf(e) === -1), JSON.stringify(te));
    check('T5 exactly roster + the one extra profile', Array.isArray(te) && te.length === 9, Array.isArray(te) ? te.length : te);
    /* T6 compares SHA-256 fingerprints, so the address itself is never written into the repo either. */
    const crypto = require('crypto');
    const GONE_SHA = ['f9b67ab3933db5cfd59275b8a6a93b290a02d06f9a90043e4d298d5efb7abe3f'];
    const leaked = (html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])
      .filter(e => GONE_SHA.indexOf(crypto.createHash('sha256').update(e.toLowerCase()).digest('hex')) !== -1);
    check('T6 no personal address of a former sign-in is written into the public file', leaked.length === 0, leaked.length + ' hit(s)');
    check('T7 stamp is build 1502 and What’s New leads with it', html.indexOf('>v2026-12-02 build 1502<') !== -1 && /var CHANGELOG = \[\n  \{ b: 1502,/.test(html));
  } catch (e) { check('harness ran without throwing', false, e && e.stack); }
  console.log((fails === 0 ? 'GREEN' : 'RED') + ' gate_1502: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails === 0 ? 0 : 1);
}, 900);
