// jsdom gate for build 1503: a scope uploaded on the Scope of Loss card is FILED in the client's
// insurance Documents (scope_of_loss slot, job-files bucket) and then read, as before.
// Boots the REAL file. Made-up names only. Usage: NODE_PATH=<jsdom> node gate_1503.js <index.html>  (1502 must go RED)
'use strict';
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');

const uploads = [];          // storage.from(bucket).upload(...) calls
let failUpload = false;
function builder() {
  const b = { select() { return b; }, order() { return b; }, limit() { return b; }, eq() { return b; }, single() { return b; },
    insert() { return b; }, update() { return b; }, in() { return b; }, maybeSingle() { return b; },
    then(res, rej) { return Promise.resolve({ data: [], error: null }).then(res, rej); } };
  return b;
}
const supa = {
  from: builder,
  storage: { from: (bucket) => ({
    upload: async (key, f, opts) => { uploads.push({ bucket, key, name: f && f.name, opts });
      return failUpload ? { data: null, error: { message: 'bucket refused (test)' } } : { data: { path: key }, error: null }; },
    download: async () => ({ data: null, error: { message: 'n/a' } }) }) },
  auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) }
};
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

// The boundaries, recorded in one ordered log: storage upload, the document row, the reader.
function arm() {
  w.__log = []; w.__created = []; w.__told = [];
  uploads.length = 0;
  w.eval(
    "TEAM = true;" +
    "reload = async function(){ window.__log.push('reload'); };" +
    "db.create = async function(t, p, n, id){ window.__log.push('create'); window.__created.push({ t: t, p: p, n: n, id: id }); return 'row-' + window.__created.length; };" +
    "routeScopeToReader = async function(f, b){ window.__log.push('read:' + (f && f.name)); };" +
    "window.crTell = function(m){ window.__told.push(String(m)); };"
  );
}
const mkFile = (name) => new w.File(['%PDF-1.4 test scope'], name, { type: 'application/pdf' });

setTimeout(async () => {
  try {
    // T1: the card files a copy on the open client, in the scope_of_loss slot, in the job-files bucket, BEFORE it reads
    arm();
    w.eval("currentProject = { id: 'p-test-1', name: 'Test Client' }; insDocsCtx.pid = null;");
    await w.eval("readScopeOfLoss")(mkFile('Scope Update.pdf'));
    const c = w.__created[0] || {};
    let pay = {}; try { pay = JSON.parse(c.p || '{}'); } catch (_) {}
    check('T1a one upload to the job-files bucket, under the client', uploads.length === 1 && uploads[0].bucket === 'job-files' &&
      uploads[0].key.indexOf('p-test-1/') === 0 && /-Scope_Update\.pdf$/.test(uploads[0].key), JSON.stringify(uploads));
    check('T1b one document row: title is the Scope of Loss slot, on that client', w.__created.length === 1 &&
      c.t === 'Insurance Doc [scope_of_loss]: Scope Update.pdf' && c.id === 'p-test-1' && c.n === 'Test Client', JSON.stringify(w.__created));
    check('T1c the row points at the stored bytes', pay.file === 1 && pay.bucket === 'job-files' && pay.path === (uploads[0] || {}).key &&
      pay.name === 'Scope Update.pdf' && pay.mime === 'application/pdf', c.p);
    const iC = w.__log.indexOf('create'), iR = w.__log.indexOf('read:Scope Update.pdf');
    check('T1d filed first, then read, and read exactly once', iC !== -1 && iR > iC && w.__log.filter(x => x.indexOf('read:') === 0).length === 1, JSON.stringify(w.__log));
    check('T1e the button is given back', (() => { const b = w.document.getElementById('solBtn'); return !b || !b.disabled; })());

    // T2: a stale claim-screen context must not steer the copy onto another client
    arm();
    w.eval("currentProject = { id: 'p-test-2', name: 'Second Client' }; insDocsCtx.pid = 'p-OTHER';");
    await w.eval("readScopeOfLoss")(mkFile('Revised.pdf'));
    check('T2 with insDocsCtx.pid stale, the copy is filed on the open client', w.__created.length === 1 && w.__created[0].id === 'p-test-2' &&
      uploads.length === 1 && uploads[0].key.indexOf('p-test-2/') === 0, JSON.stringify({ c: w.__created, u: uploads }));
    w.eval("insDocsCtx.pid = null;");

    // T3: storage refuses: say so, and still read
    arm(); failUpload = true;
    w.eval("currentProject = { id: 'p-test-3', name: 'Third Client' };");
    await w.eval("readScopeOfLoss")(mkFile('Refused.pdf'));
    failUpload = false;
    check('T3a a refused upload is told, not swallowed', w.__told.some(m => /not saved to Documents/.test(m) && /bucket refused/.test(m)), JSON.stringify(w.__told));
    check('T3b and the scope is still read', w.__log.indexOf('read:Refused.pdf') !== -1 && w.__created.length === 0, JSON.stringify(w.__log));

    // T4: the same name twice is filed twice (a revised scope often keeps its name)
    arm();
    w.eval("currentProject = { id: 'p-test-4', name: 'Fourth Client' };");
    await w.eval("readScopeOfLoss")(mkFile('Scope.pdf'));
    await w.eval("readScopeOfLoss")(mkFile('Scope.pdf'));
    check('T4 a second upload with the same name is kept too', w.__created.length === 2 && uploads.length === 2, w.__created.length + ' rows');

    // T5: no open client: nothing filed, nothing read (the early return stands)
    arm();
    w.eval("currentProject = null;");
    await w.eval("readScopeOfLoss")(mkFile('Nobody.pdf'));
    check('T5 with no client open, nothing is filed or read', w.__created.length === 0 && uploads.length === 0 && w.__log.length === 0, JSON.stringify(w.__log));

    // T6: the slot writer without a client argument still uses the claim-screen context (slot buttons unchanged)
    arm();
    w.eval("currentProject = null; insDocsCtx.pid = 'p-ctx'; cacheProjects = [{ id: 'p-ctx', name: 'Ctx Client' }];");
    await w.eval("uploadInsuranceDoc")('estimate', mkFile('Est.pdf'));
    check('T6 slot uploads still file on the insDocsCtx client', w.__created.length === 1 && w.__created[0].id === 'p-ctx' &&
      w.__created[0].t === 'Insurance Doc [estimate]: Est.pdf', JSON.stringify(w.__created));
    w.eval("insDocsCtx.pid = null;");

    // T7: the slot's "Read it now" goes straight to the reader, so a slot-filed scope is never filed twice
    const pk = html.slice(html.indexOf('function pickAndUploadInsDoc(typeKey){'), html.indexOf('async function uploadInsuranceDoc('));
    check('T7 pickAndUploadInsDoc reads via routeScopeToReader, never readScopeOfLoss', pk.length > 200 &&
      pk.indexOf('await routeScopeToReader(f, null);') !== -1 && pk.indexOf('readScopeOfLoss') === -1);

    // T8: stamp and What's New
    check('T8 stamp is build 1503 and What’s New leads with it', html.indexOf('>v2026-12-02 build 1503<') !== -1 && /var CHANGELOG = \[\n  \{ b: 1503,/.test(html));
  } catch (e) { check('harness ran without throwing', false, e && e.stack); }
  console.log((fails === 0 ? 'GREEN' : 'RED') + ' gate_1503: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails === 0 ? 0 : 1);
}, 900);
