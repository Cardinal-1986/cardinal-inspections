// jsdom gate for build 1532: door score + house screen on City citations (canvass houses only).
// Boots the REAL file and drives the real CardinalCitations against a recording mock. Made-up addresses only.
// Usage: NODE_PATH=<jsdom> node gate_1532.js <index.html>   (point it at 1531 for the negative control: it must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const ME = 'jwamsley@cardinalrenovations.net';
const T = {
  city_citations: [
    { id: 'c1', ukey: 'k1', city: 'Huber Heights', case_no: null, address: '100 Sample Ln', zip: '45424', problem: 'ROOF/SOFFIT REPAIRS', kind: 'roof', case_date: '2026-10-14', status: 'Open', list_date: '2026-10-31', dismissed_at: null },
    { id: 'c2', ukey: 'k2', city: 'Dayton', case_no: 'CE-0001', address: '200 N Example Ave', zip: '45405', problem: 'GUTTERS', kind: 'gutters', case_date: '2026-11-02', status: 'ACTIVE', list_date: '2026-11-30', dismissed_at: null },
    { id: 'c3', ukey: 'k3', city: 'Dayton', case_no: null, address: '300 Test Dr', zip: null, problem: 'EXTERIOR', kind: 'exterior', case_date: '2026-11-20', status: 'OPEN', list_date: null, dismissed_at: null }],
  door_scores: [
    { ukey: 'k1', score: 7.2, band: 'knock', test_house: false, parts: { storm: 6, roof: 6, jobs: 10, owner: 10 },
      facts: { county: { yrblt: 1986, stories: '1', sqft: 2037, last_sale: '2026-06-03', company_owner: false, roof_permit_year: null },
        storm: { event: { day: '2026-08-10', grade: 'possible', radar_in: 1.25, radar_in_1mi: 0, radar_mi: 1.6, spotter_in: null, spotter_mi: null },
                 recent: [{ day: '2026-08-10', grade: 'possible', radar_in: 1.25, radar_mi: 1.6, spotter_in: null, spotter_mi: null }] },
        roof: { kind: 'estimated', age: null }, owner: { kind: 'bought in the last 12 months' },
        jobs: { summary: { within_quarter_mi: 1, within_half_mi: 1, within_1_mi: 2, within_2_mi: 6, roofs_within_1_mi: 1 },
                nearest: [{ street: '9 Made Up Trl', city: 'Dayton', mi: 0.14, dir: 'NW', work: [{ trade: 'windows', month: '2026-01', colour: '' }] }] },
        as_of: '2026-12-07' } },
    { ukey: 'k2', score: 9.3, band: 'first', test_house: true, parts: { storm: 10, roof: 10, jobs: 8, owner: 7 },
      facts: { county: { yrblt: 1960, stories: '2', sqft: 1800, last_sale: '2001-05-01', company_owner: false, roof_permit_year: 2004 },
        storm: { event: { day: '2026-07-01', grade: 'likely', radar_in: 1.5, radar_in_1mi: 1.5, radar_mi: 0.3, spotter_in: 1.75, spotter_mi: 0.8 }, recent: [] },
        roof: { kind: 'known', age: 22 }, owner: { kind: 'owned 5+ years' },
        jobs: { summary: { within_quarter_mi: 1, within_2_mi: 3 }, nearest: [] }, as_of: '2026-12-07' } }],
  door_knocks: [{ id: 'kn0', citation_id: 'c1', result: 'not_home', by_email: 'nick@cardinalrenovations.net', created_at: '2026-12-05T15:00:00Z' }]
};
const OPS = [];
let MODE = 'ok';           // 'ok' | 'noscores' | 'refuse'
let seq = 1;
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
      if ((name === 'door_scores' || name === 'door_knocks') && MODE === 'noscores' && q.op === 'select') {
        payload = { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public." + name + "'" } };
      } else if (q.op === 'select' && T[name]) {
        payload = { data: T[name].filter(r => q.isnull.every(k => r[k] == null)).map(r => JSON.parse(JSON.stringify(r))), error: null };
      } else if (name === 'door_knocks' && q.op === 'insert') {
        OPS.push({ op: 'insert', table: name, row: q.row });
        if (MODE === 'refuse') payload = { data: [], error: null };
        else { const r = Object.assign({ id: 'new' + (seq++), created_at: '2026-12-07T18:00:00Z' }, q.row); T.door_knocks.unshift(r); payload = { data: [r], error: null }; }
      } else if (name === 'door_knocks' && q.op === 'delete') {
        OPS.push({ op: 'delete', table: name, f: q.f.slice() });
        payload = { data: [{ id: q.f[0][1] }], error: null };
      } else if (q.op === 'select') payload = { data: [], error: null };
      else { OPS.push({ op: q.op, table: name, row: q.row }); payload = { data: [], error: null }; }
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
    w.cacheProjects = [];
    const doc = w.document;
    if (!w.CardinalCitations) { check('CardinalCitations exists', false); throw new Error('no module'); }
    w.CardinalCitations.open(); await tick(200);
    const host = doc.getElementById('cr-cite');
    const cards = () => [...host.querySelectorAll('.ctcard')];
    // D1 list: best score first, score tag, House button only on scored houses
    check('D1 sorted by door score: 9.3, then 7.2, then the unscored house', cards().map(c => c.getAttribute('data-id')).join(',') === 'c2,c1,c3', cards().map(c => c.getAttribute('data-id')).join(','));
    const c1 = host.querySelector('.ctcard[data-id="c1"]');
    check('D1 a scored card carries "Door 7.2 · Knock"', /Door 7\.2 · Knock/.test(txt(c1)), txt(c1));
    check('D1 ...and the last knock', /Knocked: Not home, 5 Dec/.test(txt(c1)), txt(c1));
    check('D1 the test house is marked', /Test house/.test(txt(host.querySelector('.ctcard[data-id="c2"]'))));
    check('D1 House button on scored cards only', c1.querySelector('[data-act="house"]') && !host.querySelector('.ctcard[data-id="c3"] [data-act="house"]'));
    // D2 house screen
    click(c1.querySelector('[data-act="house"]')); await tick(30);
    const t = txt(host);
    check('D2 House opens the house screen (no list cards)', !cards().length && /100 Sample Ln/.test(txt(host.querySelector('h1'))), t.slice(0, 200));
    check('D2 score, band and bracket: 7.2 Knock, could be 5.8-8.6', /7\.2/.test(txt(host.querySelector('.dsnum'))) && txt(host.querySelector('.dsband')) === 'Knock' && /could be 5.8–8.6/.test(t), t.slice(0, 400));
    const qs = [...host.querySelectorAll('.dsq')].map(txt);
    check('D2 the five questions, in order', qs.join('|') === 'Did a storm hit it?|Is the roof old?|Have we worked nearby?|Is it a new owner?|How big is the job?', qs.join('|'));
    check('D2 storm wording: possible, radar, distance, date, and "a reason to look, not proof"', /Possible: 1\.25″ hail on radar, 1\.6 mi away, Aug 10, 2026/.test(t) && /A reason to look, not proof\./.test(t), t);
    check('D2 roof age is a GUESS from the build year', /GUESS/.test(t) && /Built 1986; no roof permit on file/.test(t));
    check('D2 new owner: NEW, bought Jun 2026', /NEW/.test(t) && /Bought in the last 12 months \(bought Jun 2026\)/.test(t), t);
    check('D2 job size is rough and not scored: about 24 sq', /About 24 sq, rough/.test(t) && /Not scored/.test(t), t);
    check('D2 More detail holds the county card, hail, our jobs and the roof sheet line', host.querySelector('details.dsmore') && /9 Made Up Trl/.test(txt(host.querySelector('details.dsmore'))) && /Roof sheet/.test(txt(host.querySelector('details.dsmore'))));
    check('D2 no owner name anywhere and no dollar sign', !/\$/.test(t));
    check('D2 earlier knock by another rep shows with their name', /Not home · Dec 5, 2026 · nick/.test(t), t);
    // D3 knock writes
    const before = OPS.length;
    click(host.querySelector('[data-act="knock"][data-r="talked"]')); await tick(60);
    const ins = OPS[OPS.length - 1];
    check('D3 Talked inserts one door_knocks row with the score, parts, test flag and the rep',
      OPS.length === before + 1 && ins.table === 'door_knocks' && ins.row.citation_id === 'c1' && ins.row.result === 'talked' &&
      ins.row.score === 7.2 && ins.row.parts.storm === 6 && ins.row.test_house === false && ins.row.by_email === ME, JSON.stringify(ins));
    check('D3 ...and it shows at the top with Undo', /Talked · Dec 7, 2026 Undo/.test(txt(host.querySelector('.dslist'))), txt(host.querySelector('.dslist')));
    click(host.querySelector('[data-act="unknock"]')); await tick(60);
    const del = OPS[OPS.length - 1];
    check('D3 Undo deletes exactly that knock', del.op === 'delete' && del.f.length === 1 && del.f[0][0] === 'id' && /^new/.test(del.f[0][1]), JSON.stringify(del));
    check('D3 ...and Undo is never offered on another rep\'s knock', !host.querySelector('[data-act="unknock"]'));
    MODE = 'refuse'; let told = ''; w.crTell = m => { told = m; };
    click(host.querySelector('[data-act="knock"][data-r="appointment"]')); await tick(60);
    check('D3 a refused insert says so', /Could not log it/.test(told), told);
    MODE = 'ok';
    // D4 back, reopen on list, test-house banner
    click(host.querySelector('[data-act="list"]')); await tick(30);
    check('D4 Back returns to the list', cards().length === 3);
    click(host.querySelector('.ctcard[data-id="c2"] [data-act="house"]')); await tick(30);
    check('D4 the test house says knock it whatever the score; 9.3 Knock first, no bracket', /Test house: knock it whatever the score/.test(txt(host)) && txt(host.querySelector('.dsband')) === 'Knock first' && !/could be/.test(txt(host)));
    check('D4 a spotter report wins over radar when bigger, roof permit gives a KNOWN age', /1\.75″ hail reported by a spotter, 0\.8 mi away/.test(txt(host)) && /about 22 years old/.test(txt(host)), txt(host));
    w.hideAllViews(); await tick(20); w.CardinalCitations.open(); await tick(200);
    check('D4 reopening starts on the list, not the last house', cards().length === 3);
    // D5 no score tables: the list works exactly as before
    MODE = 'noscores'; w.CardinalCitations.reload(); await tick(200);
    check('D5 with no score tables the list still shows, unscored, with no House buttons', cards().length === 3 && !host.querySelector('[data-act="house"]'));
    MODE = 'ok';
    // D6 hygiene: no scroll lock, no observer; selects name no owner/name/phone/email column; colour fallbacks
    const blk = html.slice(html.indexOf('<script id="cr-cite-script">'), html.indexOf('</script>', html.indexOf('<script id="cr-cite-script">')));
    check('D6 no document.body.style.overflow writer and no MutationObserver in the module', blk.length > 1000 && !/body\.style\.overflow/.test(blk) && !/MutationObserver/.test(blk));
    const sels = blk.match(/\.select\('[^']*'\)/g) || [];
    check('D6 no select names an owner, name or phone column', sels.length >= 5 && sels.every(x => !/owner|name|phone/i.test(x)), sels.join(' '));
    const css = html.slice(html.indexOf('<style id="cr-cite-styles">'), html.indexOf('</style>', html.indexOf('<style id="cr-cite-styles">')));
    const refs = css.match(/var\(--ct-[a-z0-9]+[^)]*\)/g) || [];
    check('D6 every --ct- colour reference carries a literal fallback', refs.length > 40 && refs.every(r => /,\s*(#|rgba?\()/.test(r)), refs.filter(r => !/,\s*(#|rgba?\()/.test(r)).join(' '));
  } catch (e) { check('harness ran without throwing: ' + (e && e.stack || e), false); }
  console.log(`\ngate_1532: ${passes} pass, ${fails} fail — ${fails ? 'RED' : 'GREEN'}`);
  process.exit(fails ? 1 : 0);
}, 4000);
