// jsdom gate for build 1495: the Cardinal Rolodex (business contacts, kept out of the lead and client lists).
// Boots the REAL file and drives the real CardinalRolodex against a recording mock. Made-up names only.
// Usage: NODE_PATH=<jsdom> node gate_1495.js <index.html>   (point it at 1494 for the negative control: it must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const ME = 'theo@cardinalrenovations.net', REP = 'rep@cardinalrenovations.net';
const T = {
  rolodex_contacts: [
    { id: 'r1', category: 'supplier', company: 'Sample Supply Co', name: 'Pat Rep', role: 'Outside sales', phone: '(555) 010-2000', email: 'pat@example.com', created_by: ME, created_at: '2026-11-30T12:00:00Z', archived: false },
    { id: 'r2', category: 'trade', company: null, name: 'Lee Carpenter', specialty: 'Carpenter', phone: '555-010-3000', created_by: REP, created_at: '2026-11-29T12:00:00Z', archived: false },
    { id: 'r3', category: 'realtor', company: '<img src=x onerror=window.__pwned=1>', name: 'Kim Agent', created_by: REP, archived: false },
    { id: 'r4', category: 'supplier', company: 'Gone Supply', archived: true, created_by: ME }],
  team_profiles: [{ email: ME, name: 'Theo Test', title: 'Admin', phone: '555-010-1000' }, { email: REP, name: 'Rep Person', title: 'Sales' }],
  crews: [{ id: 'c1', name: 'Testing Crew', trade: 'Roofing', contact_name: 'Sam', contact_phone: '555-010-4000', archived: false },
          { id: 'c2', name: 'Old Crew', trade: 'Gutters', archived: true }]
};
const OPS = [];
let MODE = 'ok';           // 'ok' | 'missing' (table not created) | 'refuse' (RLS refuses the update)
function builder(name) {
  const q = { name, f: [], op: 'select', single: false };
  const b = {
    select() { return b; }, order() { return b; }, limit() { return b; }, not() { return b; },
    single() { q.single = true; return b; }, maybeSingle() { q.single = true; return b; },
    eq(k, v) { q.f.push([k, v]); return b; }, in() { return b; },
    insert(row) { q.op = 'insert'; q.row = row; return b; }, update(row) { q.op = 'update'; q.row = row; return b; },
    delete() { q.op = 'delete'; return b; }, upsert(row) { q.op = 'upsert'; q.row = row; return b; },
    then(res, rej) {
      let payload;
      if (name === 'rolodex_contacts' && MODE === 'missing') {
        payload = { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.rolodex_contacts' in the schema cache" } };
      } else if (q.op === 'select') {
        let rows = (T[name] || []).slice();
        q.f.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
        payload = { data: q.single ? rows[0] || null : rows, error: null };
      } else if (name === 'rolodex_contacts' && q.op === 'insert') {
        OPS.push({ op: 'insert', row: q.row });
        const row = Object.assign({ id: 'new1', created_by: ME, created_at: '2026-11-30T15:00:00Z', archived: false }, q.row);
        T.rolodex_contacts.push(row); payload = { data: row, error: null };
      } else if (name === 'rolodex_contacts' && q.op === 'update') {
        OPS.push({ op: 'update', row: q.row, f: q.f.slice() });
        if (MODE === 'refuse') payload = { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } };
        else {
          const r = T.rolodex_contacts.find(x => q.f.every(([k, v]) => x[k] === v));
          if (r) Object.assign(r, q.row);
          payload = { data: r || null, error: r ? null : { code: 'PGRST116' } };
        }
      } else payload = { data: [], error: null };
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
const typeInto = (el, v) => { if (!el) return; el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
setTimeout(async () => {
  try {
    w.currentUser = { email: ME };
    const doc = w.document;
    // R1 the menu row, in Daily right after Suppliers, with its drawn glyph
    const row = doc.querySelector('#navMenu .navopt[data-nav="rolodex"]');
    const sup = doc.querySelector('#navMenu .navopt[data-nav="suppliers"]');
    let after = sup && sup.nextElementSibling;
    check('R1 #navMenu has a Rolodex row', row && txt(row) === 'Rolodex', row && row.outerHTML);
    check('R1 it sits right after Suppliers in the static markup', /data-nav="suppliers"[^>]*>Suppliers<\/button>\s*<!--[\s\S]{0,400}?-->\s*<button class="navopt" data-nav="rolodex"/.test(html));
    check('R1 its drawn glyph hydrated (svg in the row) and the rail has a rolodex icon', row && row.querySelector('svg') && /\nrolodex:'<rect/.test(html) && (html.match(/\nrolodex:'/g) || []).length === 2);
    check('R1 CardinalIcons has phone and rolodex', w.CardinalIcons && w.CardinalIcons.get('phone') && w.CardinalIcons.get('rolodex'));
    // R2 the menu row opens it (the real dispatcher), registered for Back
    click(row); await tick(150);
    const host = doc.getElementById('cr-rdx');
    check('R2 tapping the menu row opens #cr-rdx', host && host.classList.contains('open'));
    check('R2 navRestore() has a rolodex case and hideAllViews() registers cr-rdx',
      /case 'rolodex':\s+if\(window\.CardinalRolodex\) window\.CardinalRolodex\.open\(\); break;/.test(html) &&
      /\{ id:'cr-rdx', api:window\.CardinalRolodex \}/.test(html));
    // R3 the list: own rows + team + crews, archived rows excluded
    const names = () => [...host.querySelectorAll('.rxrow .rxname')].map(txt);
    let n = names();
    check('R3 own cards show (Sample Supply Co, Lee Carpenter)', n.includes('Sample Supply Co') && n.includes('Lee Carpenter'), n.join(' | '));
    check('R3 archived cards and archived crews do not show', !n.some(x => /Gone Supply|Old Crew/.test(x)), n.join(' | '));
    check('R3 team rows show from team_profiles, tagged TEAM', n.includes('Theo TestTEAM') && n.includes('Rep PersonTEAM'), n.join(' | '));
    check('R3 crews show from crews, tagged CREW', n.includes('Testing CrewCREW'), n.join(' | '));
    check('R3 the All chip counts every row (3 own + 2 team + 1 crew = 6)', txt(host.querySelector('[data-chip="all"]')) === 'All6', txt(host.querySelector('[data-chip="all"]')));
    check('R3 hostile company name is escaped, never markup', !host.querySelector('.rxrow img') && w.__pwned !== 1 && n.some(x => x.indexOf('<img src=x') === 0));
    const supRow = host.querySelector('.rxrow[data-key="o:r1"]');
    check('R3 call and email buttons on a row: tel digits, mailto', supRow && supRow.querySelector('a[href="tel:5550102000"]') && supRow.querySelector('a[href="mailto:pat@example.com"]'));
    /* 1497: Theo, 1 Dec: "Start with company team members first." The team leads; Suppliers is next. */
    const _rules = Array.from(host.querySelectorAll('.rxrule')).map(txt);
    check('R3 sections are titled and ordered: the team first, then Suppliers (1497)', _rules[0].indexOf('Cardinal team') === 0 && _rules[1].indexOf('Suppliers') === 0, _rules.join(' | '));
    // search + chips
    typeInto(host.querySelector('[data-q]'), 'carpenter'); await tick(30);
    n = names();
    check('R3 search narrows to Lee Carpenter only, and keeps the search box', n.length === 1 && n[0] === 'Lee Carpenter' && host.querySelector('[data-q]'), n.join(' | '));
    typeInto(host.querySelector('[data-q]'), ''); await tick(30);
    click(host.querySelector('[data-chip="staff"]')); await tick(30);
    n = names();
    check('R3 the Cardinal team chip shows only the two team rows', n.length === 2 && n.every(x => /TEAM$/.test(x)), n.join(' | '));
    click(host.querySelector('[data-chip="all"]')); await tick(30);
    // R4 detail + permission
    click(host.querySelector('[data-open="o:r1"]')); await tick(30);
    check('R4 detail: title, Call, Text, Email', txt(host.querySelector('h1')) === 'Sample Supply Co' &&
      host.querySelector('a.rxbtn[href="tel:5550102000"]') && host.querySelector('a.rxbtn[href="sms:5550102000"]') && host.querySelector('a.rxbtn[href="mailto:pat@example.com"]'));
    check('R4 detail names who added it, from the team list', /Added by Theo Test on Nov 30, 2026\./.test(txt(host)), txt(host.querySelector('.rxfoot')));
    check('R4 the person who added it sees Edit and Archive', host.querySelector('[data-act="edit"]') && host.querySelector('[data-act="archive"]'));
    w.currentUser = { email: REP };
    click(host.querySelector('[data-act="back"]')); await tick(20);
    click(host.querySelector('[data-open="o:r1"]')); await tick(30);
    check('R4 a rep sees no Edit or Archive on a card someone else added', !host.querySelector('[data-act="edit"]') && !host.querySelector('[data-act="archive"]'));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    click(host.querySelector('[data-open="o:r2"]')); await tick(30);
    check('R4 ...but does on their own card', host.querySelector('[data-act="edit"]') && host.querySelector('[data-act="archive"]'));
    w.currentUser = { email: ME };
    click(host.querySelector('[data-act="back"]')); await tick(20);
    click(host.querySelector('[data-open="t:' + ME + '"]')); await tick(30);
    check('R4 a team row is read-only and says where to change it', !host.querySelector('[data-act="edit"]') && /From the Team page\. Change it there\./.test(txt(host)));
    click(host.querySelector('[data-act="back"]')); await tick(20);
    // R5 add: validation, duplicate warning, save
    click(host.querySelector('[data-act="add"]')); await tick(30);
    check('R5 Add opens the form with category, company, person, phone, email', host.querySelector('[data-f="category"]') && host.querySelector('[data-f="company"]') && host.querySelector('[data-f="name"]') && host.querySelector('[data-f="phone"]') && host.querySelector('[data-f="email"]'));
    check('R5 the form never offers Cardinal team as a category', ![...host.querySelectorAll('[data-f="category"] option')].some(o => o.value === 'staff'));
    click(host.querySelector('[data-act="save"]')); await tick(30);
    check('R5 saving an empty card is refused with a reason', /Add a company or a person/.test(txt(host.querySelector('.rxerr'))) && OPS.length === 0);
    const f = k => host.querySelector('[data-f="' + k + '"]');
    f('category').value = 'supplier'; f('company').value = '  Sample Supply Co  '; f('name').value = 'Another Rep'; f('email').value = 'PAT@example.com'; f('phone').value = '';
    click(host.querySelector('[data-act="save"]')); await tick(30);
    check('R5 a duplicate email warns first and saves nothing', /Already in the Rolodex/.test(txt(host.querySelector('.rxerr'))) && OPS.length === 0 && /Save anyway/.test(txt(host.querySelector('[data-act="save"]'))));
    check('R5 the typed values survive the warning', f('name') && f('name').value === 'Another Rep');
    click(host.querySelector('[data-act="save"]')); await tick(60);
    const ins = OPS.find(o => o.op === 'insert');
    check('R5 Save anyway inserts one row: trimmed, email lower-cased, empty fields null, no created_by sent',
      ins && ins.row.company === 'Sample Supply Co' && ins.row.email === 'pat@example.com' && ins.row.phone === null &&
      ins.row.category === 'supplier' && !('created_by' in ins.row) && ins.row.updated_by === ME, JSON.stringify(ins && ins.row));
    check('R5 after saving, the new card opens', txt(host.querySelector('h1')) === 'Sample Supply Co' && /Another Rep/.test(txt(host)));
    // R6 a refused edit says why
    MODE = 'refuse';
    click(host.querySelector('[data-act="edit"]')); await tick(30);
    f('role').value = 'Inside sales';
    click(host.querySelector('[data-act="save"]')); await tick(60);
    check('R6 an edit the database refuses says who can change it', /Only the person who added this card, Theo, Joan or Curtis can change it/.test(txt(host.querySelector('.rxerr'))));
    MODE = 'ok';
    click(host.querySelector('[data-act="cancel"]')); await tick(30);
    // R7 archive needs two taps
    const before = OPS.length;
    click(host.querySelector('[data-act="archive"]')); await tick(30);
    check('R7 the first Archive tap only asks again', OPS.length === before && /Tap again to archive/.test(txt(host.querySelector('[data-act="archive"]'))));
    click(host.querySelector('[data-act="archive"]')); await tick(60);
    const arc = OPS[OPS.length - 1];
    check('R7 the second tap archives (update archived:true on that id) and returns to the list',
      arc && arc.op === 'update' && arc.row.archived === true && arc.f.some(([k, v]) => k === 'id' && v === 'new1') && !host.querySelector('.rxrow[data-key="o:new1"]') && host.querySelector('[data-q]'));
    // R8 hideAllViews closes it without sending home; Back from the list closes it
    w.hideAllViews(); await tick(20);
    check('R8 hideAllViews() puts the Rolodex away', !host.classList.contains('open'));
    // R9 the table not created yet: say so, keep the team list, no Add
    MODE = 'missing';
    w.CardinalRolodex.open(); await tick(150);
    check('R9 a missing table says the Rolodex is not switched on yet, with no Add button',
      host.querySelector('[data-rx-missing]') && !host.querySelector('[data-act="add"]'), txt(host).slice(0, 200));
    check('R9 the team and crews still list', names().includes('Theo TestTEAM') && names().includes('Testing CrewCREW'));
    MODE = 'ok';
    click(host.querySelector('[data-act="back"]')); await tick(30);
    check('R9 Back from the list closes the Rolodex', !host.classList.contains('open'));
    // R10 the module adds no scroll lock and no body observer
    const blk = html.slice(html.indexOf('<script id="cr-rdx-script">'), html.indexOf('</script>', html.indexOf('<script id="cr-rdx-script">')));
    check('R10 no document.body.style.overflow writer and no MutationObserver in the module', blk.length > 1000 && !/body\.style\.overflow/.test(blk) && !/MutationObserver/.test(blk));
    check('R10 every --rx- colour reference carries a literal fallback', (() => { const css = html.slice(html.indexOf('<style id="cr-rdx-styles">'), html.indexOf('</style>', html.indexOf('<style id="cr-rdx-styles">'))); const refs = css.match(/var\(--rx-[a-z0-9]+[^)]*\)/g) || []; return refs.length > 40 && refs.every(r => /,\s*(#|rgba?\()/.test(r)); })());
  } catch (e) { check('harness ran without throwing: ' + (e && e.stack || e), false); }
  console.log(`\ngate_1495: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}`);
  process.exit(fails ? 1 : 0);
}, 4000);
