// jsdom gate for build 1494: Crews > Jobs is built from the crew's bills, so Jobs, Invoices and Payments agree.
// Boots the REAL file and drives the real CardinalCrews. Made-up names only.
// Usage: NODE_PATH=<jsdom> node gate_1494.js <index.html>   (point it at 1492 for the negative control)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || '../index_v1494.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const T = {
  crews: [{ id: 'cA', name: 'Sam Sample', trade: 'Roofing', archived: false },
          { id: 'cB', name: 'Zed Other', trade: 'Gutters', archived: false }],
  crew_docs: [], crew_notes: [], pricing_items: [], crew_rates: [], punch_items: [], collections: [], commissions: [], draws: [], job_costs: [],
  crew_work_orders: [
    { id: 'w1', crew_id: 'cA', project_id: 'pA', wo_number: 'WO-1', amount: 1400, status: 'sent', sent_at: '2026-09-20T12:00:00Z', created_at: '2026-09-20T12:00:00Z' },
    { id: 'w2', crew_id: 'cA', project_id: 'pC', wo_number: 'WO-2', amount: 1371, status: 'sent', sent_at: '2026-11-19T12:00:00Z', created_at: '2026-11-19T12:00:00Z' },
    { id: 'w3', crew_id: 'cA', project_id: 'pD', wo_number: 'WO-3', amount: 800, status: 'superseded', created_at: '2026-08-01T12:00:00Z' }],
  crew_invoices: [
    { id: 'i1', crew_id: 'cA', project_id: 'pA', invoice_number: '101', invoice_date: '2026-10-01', total: 1000, pay_status: 'auto' },
    { id: 'i2', crew_id: 'cA', project_id: 'pA', invoice_number: '102', invoice_date: '2026-10-15', total: 500, pay_status: 'auto' },
    { id: 'i3', crew_id: 'cA', project_id: 'pB', invoice_number: '201', invoice_date: '2026-09-01', total: 2000, pay_status: 'unknown' },
    { id: 'i4', crew_id: 'cA', project_id: null, job_address: '12 Oak St, Testville', invoice_number: '301', invoice_date: '2025-06-01', total: 300, pay_status: 'unknown' },
    { id: 'i5', crew_id: 'cA', project_id: null, job_address: '12 oak st  testville', invoice_number: '302', invoice_date: '2025-07-01', total: 700, pay_status: 'auto' },
    { id: 'i6', crew_id: 'cA', project_id: null, job_address: null, invoice_number: '401', invoice_date: '2024-01-01', total: 250, pay_status: 'unknown' },
    { id: 'i9', crew_id: 'cB', project_id: 'pA', invoice_number: '901', invoice_date: '2026-10-02', total: 999, pay_status: 'auto' }],
  crew_payments: [
    { id: 'pay1', crew_id: 'cA', amount: 1000, method: 'check', paid_on: '2026-10-05' },
    { id: 'pay2', crew_id: 'cA', amount: 600, method: 'check', paid_on: '2026-10-20' },
    { id: 'pay3', crew_id: 'cA', amount: 5000, method: 'check', paid_on: '2026-03-01' },
    { id: 'pay4', crew_id: 'cA', amount: 400, method: 'check', paid_on: '2026-11-21', work_order_id: 'w2' },
    { id: 'pay5', crew_id: 'cB', amount: 999, method: 'check', paid_on: '2026-10-06' }],
  crew_payment_invoices: [
    { payment_id: 'pay1', invoice_id: 'i1', amount: 1000 },
    { payment_id: 'pay2', invoice_id: 'i2', amount: 300 },
    { payment_id: 'pay5', invoice_id: 'i9', amount: 999 }]
};
function builder(name) {
  const q = { name, f: [], op: 'select' };
  const b = {
    select() { return b; }, order() { return b; }, not() { return b; }, single() { return b; },
    eq(k, v) { q.f.push(['eq', k, v]); return b; }, in(k, v) { q.f.push(['in', k, v]); return b; },
    insert(row) { q.op = 'insert'; q.row = row; return b; }, update(row) { q.op = 'update'; return b; }, delete() { q.op = 'delete'; return b; },
    then(res, rej) {
      let payload;
      if (q.op !== 'select') payload = { data: [], error: null };
      else { let rows = (T[name] || []).slice(); q.f.forEach(([o, k, v]) => { rows = rows.filter(r => o === 'eq' ? r[k] === v : v.indexOf(r[k]) !== -1); }); payload = { data: rows, error: null }; }
      return Promise.resolve(payload).then(res, rej);
    }
  };
  return b;
}
const storage = { from: () => ({
  createSignedUrl: async p => ({ data: { signedUrl: 'https://signed/' + p }, error: null }),
  createSignedUrls: async ps => ({ data: ps.map(p => ({ path: p, signedUrl: 'https://signed/' + p })), error: null }) }) };
const supa = { from: builder, storage, auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } };
let isAdmin = true;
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
let fails = 0;
const check = (l, ok) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l); if (!ok) fails++; };
const tick = ms => new Promise(r => setTimeout(r, ms));
const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null);
setTimeout(async () => {
  try {
    w.cacheProjects = [{ id: 'pA', name: 'Lee Example', stage: 'Completed' }, { id: 'pB', name: 'Pat Sample', stage: 'Approved' },
      { id: 'pC', name: 'Kim Test', stage: 'Scheduled' }, { id: 'pD', name: 'Old Job', stage: 'Approved' }];
    w.currentUser = { email: 'theo@cardinalrenovations.net' };
    w.isAdminUser = () => isAdmin; w.isProductionUser = () => !isAdmin; w.isFieldUser = () => false;
    w.commFullAccess = () => true; w.commAdmin = () => isAdmin;
    w.crAsk = async () => true; w.crTell = () => {};
    await w.CardinalCrews.open(); await tick(150);
    const v = w.document.getElementById('crewsView');
    // Invoices tab first: the figures Jobs must agree with
    click(v.querySelector('[data-tab="invoices"]')); await tick(80);
    const stat = lbl => { const s = [...v.querySelectorAll('.crw-istat')].find(x => txt(x.querySelector('small')) === lbl); return s ? txt(s.querySelector('b')) : null; };
    const inv = { invoiced: stat('Invoiced'), paid: stat('Paid'), open: stat('Open'), unk: stat('Not linked') };
    check('Invoices tab (unchanged): Invoiced $4,750.00 · Paid $1,300.00 · Open $900.00 · Not linked $2,550.00',
      inv.invoiced === '$4,750.00' && inv.paid === '$1,300.00' && inv.open === '$900.00' && inv.unk === '$2,550.00');
    click(v.querySelector('[data-tab="payments"]')); await tick(80);
    const paidToDate = (/Paid to date\s*(\$[\d,]+\.\d\d)/.exec(txt(v)) || [])[1];
    check('Payments tab: Paid to date $7,000.00 (this crew only)', paidToDate === '$7,000.00');
    // Jobs
    click(v.querySelector('[data-tab="jobs"]')); await tick(80);
    const rows = [...v.querySelectorAll('tr[data-job]')];
    const C = (r, c) => (r ? txt(r.querySelector('[data-c="' + c + '"]')) : null);
    check('6 job rows: 4 projects, one address group, one bill with no job', rows.length === 6);
    check('newest first: Kim Test, Lee Example, Pat Sample, Old Job, 12 Oak St, no job',
      rows.map(r => C(r, 'name')).join(' | ') === 'Kim Test | Lee Example · 2 bills | Pat Sample | Old Job | 12 Oak St, Testville · 2 bills | —');
    const row = n => rows.find(r => (C(r, 'name') || '').indexOf(n) === 0);
    const head = [...v.querySelectorAll('table.crw-rt thead th')].map(txt).slice(0, 3).join(',');
    check('admin header fits a phone: Job, Status, Billed / Paid (table not forced to 540px)',
      head === 'Job,Status,Billed / Paid' && /min-width:\s*0/.test(v.querySelector('table.crw-rt').getAttribute('style') || ''));
    const a = row('Lee Example');
    check('Lee Example: two bills merged with WO-1, Billed $1,500.00, Paid $1,300.00, Part paid',
      C(a, 'sub') === 'Oct 15, 2026 · WO-1' && C(a, 'status') === 'Part paid' && C(a, 'billed') === '$1,500.00' && C(a, 'paid') === 'Paid $1,300.00' && a.querySelector('.crw-ist.part'));
    const b = row('Pat Sample');
    check('Pat Sample: Not linked, $2,000.00 billed, nothing paid', C(b, 'status') === 'Not linked' && C(b, 'billed') === '$2,000.00' && C(b, 'paid') === 'Paid —');
    const g = row('12 Oak St');
    check('two bills whose addresses differ only in case and commas are one job, Open', C(g, 'status') === 'Open' && C(g, 'billed') === '$1,000.00');
    const k = row('Kim Test');
    check('work order with no bill: amount grey "WO", not billed; the check on it shows as Paid',
      C(k, 'billed') === '$1,371.00 WO' && k.querySelector('[data-c="billed"] .crw-mut') && C(k, 'paid') === 'Paid $400.00' && /Dispatched/.test(C(k, 'status')) && C(k, 'sub') === 'Nov 19, 2026 · WO-2');
    const d = row('Old Job');
    check('a superseded work order with no bill reads dim and adds nothing', d && /opacity:\s*\.55/.test(d.getAttribute('style') || '') && C(d, 'billed') === '—');
    const jt = k2 => txt(v.querySelector('[data-jt="' + k2 + '"] b'));
    check('footer Billed / Open / Not linked match the Invoices tab to the cent',
      jt('billed') === inv.invoiced && jt('open') === inv.open && jt('unk') === inv.unk);
    check('footer Paid = Invoices Paid + the check recorded straight on a work order ($1,700.00)', jt('paid') === '$1,700.00');
    check('footer Paid to crew = the Payments tab total, other crews excluded', jt('all') === paidToDate);
    check('Not tied to a job yet = every check minus what is linked or on a work order ($5,300.00)', jt('loose') === '$5,300.00');
    check('Work orders with no bill $1,371.00 shown apart from Billed', jt('wo') === '$1,371.00');
    const sum = s => { const n = Number(String(s || '').replace(/[$,]/g, '')); return isFinite(n) ? n : 0; };
    check('the numbers reconcile: Paid + Not tied = Paid to crew', jt('all') && jt('paid') && Math.abs(sum(jt('paid')) + sum(jt('loose')) - sum(jt('all'))) < 0.005);
    check('row Billed column adds up to the footer', rows.length === 6 && jt('billed') && Math.abs(rows.reduce((t, r) => t + (r.querySelector('[data-c="billed"] .crw-mut') ? 0 : sum(C(r, 'billed'))), 0) - sum(jt('billed'))) < 0.005);
    check('callbacks line counts the job rows', /on 6 jobs/.test(txt(v.querySelector('[data-cr-1296]'))));
    // production: no money tables, the old work-order list
    isAdmin = false; await w.CardinalCrews.reload(); await tick(80);
    click(v.querySelector('[data-tab="jobs"]')); await tick(80);
    const ph = [...v.querySelectorAll('table.crw-rt thead th')].map(txt).slice(0, 5).join(',');
    check('production keeps the work-order list with no money', ph === 'Created,Client,WO #,Status,Scheduled / done' && !v.querySelector('[data-jt]') && !/Billed/.test(txt(v.querySelector('table.crw-rt'))));
  } catch (e) { check('harness ran without throwing: ' + e.message, false); }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
}, 4000);
