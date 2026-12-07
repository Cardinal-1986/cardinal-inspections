// jsdom gate for build 1529: City citations (public code citations as door-knock leads, kept out of Leads itself).
// Boots the REAL file and drives the real CardinalCitations against a recording mock. Made-up addresses only.
// Usage: NODE_PATH=<jsdom> node gate_1529.js <index.html>   (point it at 1528 for the negative control: it must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const ME = 'theo@cardinalrenovations.net';
const T = {
  city_citations: [
    { id: 'c1', city: 'Huber Heights', case_no: null, address: '100 Sample Ln', zip: '45424', problem: 'ROOF/SOFFIT REPAIRS', kind: 'roof', case_date: '2026-10-14', status: 'Open', list_date: '2026-10-31', dismissed_at: null },
    { id: 'c2', city: 'Dayton', case_no: 'CE-0001', address: '200 N Example Ave', zip: '45405', problem: 'HOUSE STRUCTURE DETERIORATED', kind: 'exterior', case_date: '2026-06-02', status: 'ACTIVE', list_date: '2026-07-01', dismissed_at: null },
    { id: 'c3', city: 'Huber Heights', case_no: null, address: '300 Test Dr', zip: '45424', problem: 'GUTTERS/DOWNSPOUTS', kind: 'gutters', case_date: '2026-09-01', status: 'Pending', list_date: '2026-09-30', dismissed_at: null },
    { id: 'c4', city: 'Dayton', case_no: 'CE-0002', address: '<img src=x onerror=window.__pwned=1>', zip: null, problem: 'EXTERIOR INSPECTION', kind: 'exterior', case_date: null, status: 'OPEN', list_date: null, dismissed_at: null }]
};
const OPS = [];
let MODE = 'ok';           // 'ok' | 'missing' | 'refuse'
function builder(name) {
  const q = { name, f: [], op: 'select', isnull: [] };
  const b = {
    select() { return b; }, order() { return b; }, limit() { return b; }, not() { return b; },
    single() { return b; }, maybeSingle() { return b; }, in() { return b; },
    is(k, v) { q.isnull.push(k); return b; },
    eq(k, v) { q.f.push([k, v]); return b; },
    insert(row) { q.op = 'insert'; q.row = row; return b; }, update(row) { q.op = 'update'; q.row = row; return b; },
    delete() { q.op = 'delete'; return b; }, upsert(row) { q.op = 'upsert'; q.row = row; return b; },
    then(res, rej) {
      let payload;
      if (name === 'city_citations' && MODE === 'missing') {
        payload = { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.city_citations' in the schema cache" } };
      } else if (name === 'city_citations' && q.op === 'select') {
        let rows = T.city_citations.filter(r => q.isnull.every(k => r[k] == null));
        payload = { data: rows.map(r => Object.assign({}, r)), error: null };
      } else if (name === 'city_citations' && q.op === 'update') {
        OPS.push({ op: 'update', row: q.row, f: q.f.slice() });
        if (MODE === 'refuse') payload = { data: [], error: null };
        else {
          const r = T.city_citations.find(x => q.f.every(([k, v]) => x[k] === v));
          if (r) Object.assign(r, q.row);
          payload = { data: r ? [{ id: r.id }] : [], error: null };
        }
      } else if (q.op === 'select') payload = { data: [], error: null };
      else { OPS.push({ op: q.op, table: name }); payload = { data: [], error: null }; }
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
setTimeout(async () => {
  try {
    w.currentUser = { email: ME };
    w.my_email = () => ME;
    const doc = w.document;
    // C1 the door on the Leads screen, the lead source, the registrations
    const door = doc.getElementById('ljCiteBtn');
    check('C1 #leadsView .ljhead has a City citations button', door && door.closest('#leadsView .ljhead') && txt(door) === 'City citations', door && door.outerHTML);
    const srcOpt = [...doc.querySelectorAll('#ldSource option')].map(o => o.value || txt(o));
    check('C1 the New lead source list offers "City citation", before Other', srcOpt.indexOf('City citation') >= 0 && srcOpt.indexOf('City citation') < srcOpt.indexOf('Other'), srcOpt.join('|'));
    check('C1 hideAllViews() registers cr-cite and navRestore() has a citations case',
      /\{ id:'cr-cite', api:window\.CardinalCitations \}/.test(html) &&
      /case 'citations':\s+if\(window\.CardinalCitations\) window\.CardinalCitations\.open\(\); break;/.test(html));
    // C2 tapping the door opens it and lists open rows
    w.cacheProjects = [{ id: 'p1', street: '100 Sample Lane', city: 'Huber Heights' }];
    click(door); await tick(150);
    const host = doc.getElementById('cr-cite');
    check('C2 tapping the button opens #cr-cite', host && host.classList.contains('open'));
    const cards = () => [...host.querySelectorAll('.ctcard')];
    check('C2 all four open citations list', cards().length === 4, cards().length);
    const c1 = host.querySelector('.ctcard[data-id="c1"]');
    check('C2 a card shows address, city + zip, problem, cited date', c1 && txt(c1.querySelector('.ctaddr')) === '100 Sample Ln' && txt(c1.querySelector('.ctcity')) === 'Huber Heights 45424' && /ROOF\/SOFFIT REPAIRS · cited Oct 14, 2026/.test(txt(c1.querySelector('.ctprob'))), c1 && txt(c1));
    check('C2 status says "as of" the list month', /Open as of Oct 2026/.test(txt(c1)), txt(c1));
    check('C2 a house already in Leads is marked (Ln vs Lane, same number and street word)', c1 && c1.querySelector('.cttag.lead'), txt(c1));
    check('C2 ...and one that is not, is not', !host.querySelector('.ctcard[data-id="c3"] .cttag.lead'));
    check('C2 Map opens Google Maps for the address', c1 && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=100%20Sample%20Ln%2C%20Huber%20Heights%2C%20OH%2045424$/.test(c1.querySelector('a.ctbtn').getAttribute('href')), c1 && c1.querySelector('a.ctbtn').getAttribute('href'));
    check('C2 a hostile address is escaped, never markup', !host.querySelector('.ctcard img') && w.__pwned !== 1 && cards().some(c => txt(c.querySelector('.ctaddr')).indexOf('<img src=x') === 0));
    check('C2 a city chip row appears because there are two cities', host.querySelector('[data-act="city"][data-k="Dayton"]') && host.querySelector('[data-act="city"][data-k="Huber Heights"]'));
    // C3 filters
    click(host.querySelector('[data-act="kind"][data-k="roof"]')); await tick(20);
    check('C3 the Roof chip shows only the roof citation', cards().length === 1 && cards()[0].getAttribute('data-id') === 'c1', cards().map(c => c.getAttribute('data-id')).join(','));
    click(host.querySelector('[data-act="kind"][data-k="all"]')); await tick(20);
    click(host.querySelector('[data-act="city"][data-k="Dayton"]')); await tick(20);
    check('C3 the Dayton chip shows only Dayton', cards().length === 2 && cards().every(c => /Dayton/.test(txt(c.querySelector('.ctcity')))));
    click(host.querySelector('[data-act="city"][data-k="Dayton"]')); await tick(20);
    check('C3 tapping Dayton again shows every city', cards().length === 4, cards().length);
    // C4 Not a fit
    const before = OPS.length;
    click(host.querySelector('[data-act="hide"][data-id="c3"]')); await tick(60);
    const up = OPS[OPS.length - 1];
    check('C4 Not a fit writes only dismissed_at / dismissed_by / updated_at on that id',
      OPS.length === before + 1 && up.op === 'update' && Object.keys(up.row).sort().join(',') === 'dismissed_at,dismissed_by,updated_at' &&
      up.row.dismissed_by === ME && up.f.length === 1 && up.f[0][0] === 'id' && up.f[0][1] === 'c3', JSON.stringify(up));
    check('C4 ...and the card leaves the list', !host.querySelector('.ctcard[data-id="c3"]') && cards().length === 3);
    MODE = 'refuse';
    let told = '';
    w.crTell = m => { told = m; };
    click(host.querySelector('[data-act="hide"][data-id="c2"]')); await tick(60);
    check('C4 a refused hide (no row came back) says so and keeps the card', /Could not hide it/.test(told) && host.querySelector('.ctcard[data-id="c2"]'), told);
    MODE = 'ok';
    // C5 Make lead opens the real New lead form, prefilled, and writes nothing itself
    const opsBefore = OPS.length;
    click(host.querySelector('[data-act="lead"][data-id="c2"]')); await tick(150);
    const v = id => (doc.getElementById(id) || {}).value;
    check('C5 Make lead closes the list', !host.classList.contains('open'));
    const modal = doc.getElementById('leadFormModal');
    check('C5 ...and opens the New lead form', modal && modal.style.display !== 'none' && modal.style.display !== '', modal && modal.style.display);
    check('C5 the form is filled: street, city, zip, OH, source City citation',
      v('ldStreet') === '200 N Example Ave' && v('ldCity') === 'Dayton' && v('ldZip') === '45405' && v('ldState') === 'OH' && v('ldSource') === 'City citation',
      [v('ldStreet'), v('ldCity'), v('ldZip'), v('ldState'), v('ldSource')].join(' | '));
    check('C5 the note carries the problem, date, case and list month',
      v('ldNotes') === 'City citation: HOUSE STRUCTURE DETERIORATED, cited Jun 2, 2026 (case CE-0001). Status ACTIVE as of the Jul 2026 list.', v('ldNotes'));
    check('C5 Make lead wrote nothing on its own (the rep saves the lead)', OPS.length === opsBefore, JSON.stringify(OPS.slice(opsBefore)));
    // C6 hideAllViews closes it; a missing table says so
    w.CardinalCitations.open(); await tick(150);
    check('C6 reopens', host.classList.contains('open'));
    w.hideAllViews(); await tick(20);
    check('C6 hideAllViews() puts it away', !host.classList.contains('open'));
    MODE = 'missing';
    w.CardinalCitations.open(); await tick(150);
    check('C6 a missing table says the list is not set up yet', /not set up yet/.test(txt(host.querySelector('.ctempty'))), txt(host).slice(0, 200));
    MODE = 'ok';
    click(host.querySelector('[data-act="back"]')); await tick(60);
    check('C6 Back closes the list', !host.classList.contains('open'));
    // C7 the module adds no scroll lock and no body observer; colours carry fallbacks; no names selected
    const blk = html.slice(html.indexOf('<script id="cr-cite-script">'), html.indexOf('</script>', html.indexOf('<script id="cr-cite-script">')));
    check('C7 no document.body.style.overflow writer and no MutationObserver in the module', blk.length > 1000 && !/body\.style\.overflow/.test(blk) && !/MutationObserver/.test(blk));
    check('C7 the select names no owner, name, phone or email column', /\.select\('id,(?:ukey,)?city,case_no,address,zip,problem,kind,case_date,status,list_date,dismissed_at'\)/.test(blk) && !/owner|phone|email/i.test((blk.match(/\.select\('[^']*'\)/) || [''])[0]));
    const css = html.slice(html.indexOf('<style id="cr-cite-styles">'), html.indexOf('</style>', html.indexOf('<style id="cr-cite-styles">')));
    const refs = css.match(/var\(--ct-[a-z0-9]+[^)]*\)/g) || [];
    check('C7 every --ct- colour reference carries a literal fallback', refs.length > 25 && refs.every(r => /,\s*(#|rgba?\()/.test(r)), refs.filter(r => !/,\s*(#|rgba?\()/.test(r)).join(' '));
  } catch (e) { check('harness ran without throwing: ' + (e && e.stack || e), false); }
  console.log(`\ngate_1529: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}`);
  process.exit(fails ? 1 : 0);
}, 4000);
