// jsdom gate for build 1518: Inventory. Boots the REAL file and drives the real CardinalInventory
// against a recording mock whose inventory_moves insert does what the SQL trigger does (locks
// nothing, but computes delta and both counts after, per condition full/opened, and takes an
// ARRAY as one insert), so the screen is proved against the database's real contract: the app
// sends moves, never a count.
// The sticker QR is decoded back with jsQR, so the gate proves the printed code IS the link.
// Usage: NODE_PATH=<node_modules with jsdom, jsqr, qrcode-generator> node gate_1518.js <index.html>
//        (point it at main 1517 for the negative control: RED, not a crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const jsQR = require('jsqr');
const QRGEN = fs.readFileSync(require.resolve('qrcode-generator/qrcode.js'), 'utf8');
const vc = new VirtualConsole();
const ME = 'theo@cardinalrenovations.net', REP = 'rep@cardinalrenovations.net';
const ID = { shing: '11111111-1111-4111-8111-111111111111', ice: '22222222-2222-4222-8222-222222222222',
             nails: '33333333-3333-4333-8333-333333333333', xss: '44444444-4444-4444-8444-444444444444',
             gone: '55555555-5555-4555-8555-555555555555', drip: '66666666-6666-4666-8666-666666666666' };
const JOB = { smith: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', jones: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' };
const T = {
  inventory_items: [
    { id: ID.shing, name: 'Shingles', category: 'roofing', unit: 'bundle', on_hand: 34, opened: 2, reorder_at: 10, location: 'B2', sku: null, unit_cost: 32.5, notes: null, archived: false },
    { id: ID.ice, name: 'Ice & water shield', category: 'roofing', unit: 'roll', on_hand: 3, opened: 0, reorder_at: 4, location: 'A1', archived: false },
    { id: ID.nails, name: 'Coil nails', category: 'tools', unit: 'box', on_hand: -2, opened: 0, reorder_at: null, location: 'C3', archived: false },
    { id: ID.xss, name: '<img src=x onerror=window.__pwned=1>Gutter coil', category: 'gutters', unit: 'coil', on_hand: 8, opened: 0, reorder_at: 2, archived: false },
    { id: ID.drip, name: 'Drip edge', category: 'roofing', unit: 'piece', on_hand: 40, opened: 0, reorder_at: 10, archived: false },
    { id: ID.gone, name: 'Old siding', category: 'siding', unit: 'box', on_hand: 1, archived: true }],
  inventory_moves: [
    { id: 'm1', item_id: ID.shing, kind: 'count', cond: 'full', qty: 40, delta: 40, on_hand_after: 40, opened_after: 0, created_by: ME, created_at: '2026-12-01T14:00:00Z' },
    { id: 'm2', item_id: ID.shing, kind: 'out', cond: 'full', qty: 6, delta: -6, on_hand_after: 34, opened_after: 0, job_label: 'Jones \u2013 4 Oak', created_by: REP, created_at: '2026-12-02T14:00:00Z' },
    { id: 'm3', item_id: ID.shing, kind: 'return', cond: 'opened', qty: 2, delta: 2, on_hand_after: 34, opened_after: 2, job_label: 'Jones \u2013 4 Oak', created_by: REP, created_at: '2026-12-02T18:00:00Z' }],
  projects: [
    { id: JOB.jones, name: 'Jones', street: '4 Oak', stage: 'Lead', updated_at: '2026-12-02T00:00:00Z' },
    { id: JOB.smith, name: 'Smith', street: '12 Elm', stage: 'Scheduled', updated_at: '2026-11-01T00:00:00Z' }]
};
const OPS = [];
let MODE = 'ok';           // 'ok' | 'missing'
let seq = 0;
function builder(name) {
  const q = { name, f: [], op: 'select', single: false, order: null, limit: null, sel: '' };
  const b = {
    select(s) { if (typeof s === 'string') q.sel = s; return b; }, limit(n) { q.limit = n; return b; }, not() { return b; }, in() { return b; }, gt() { return b; },
    order(k, o) { q.order = [k, !(o && o.ascending === false)]; return b; },
    single() { q.single = true; return b; }, maybeSingle() { q.single = true; return b; },
    eq(k, v) { q.f.push([k, v]); return b; },
    insert(row) { q.op = 'insert'; q.row = row; return b; }, update(row) { q.op = 'update'; q.row = row; return b; },
    delete() { q.op = 'delete'; return b; }, upsert(row) { q.op = 'upsert'; q.row = row; return b; },
    then(res, rej) {
      let payload;
      const inv = name === 'inventory_items' || name === 'inventory_moves';
      if (inv) OPS.push({ t: name, op: q.op, f: q.f.slice(), row: q.row && JSON.parse(JSON.stringify(q.row)), rows: [].concat(q.row || []).map(r => JSON.parse(JSON.stringify(r))), sel: q.sel, order: q.order });
      if (inv && MODE === 'missing') {
        payload = { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public." + name + "' in the schema cache" } };
      } else if (q.op === 'select') {
        let rows = (T[name] || []).map(r => Object.assign({}, r));
        q.f.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
        if (q.order) rows.sort((a, c) => (a[q.order[0]] < c[q.order[0]] ? -1 : 1) * (q.order[1] ? 1 : -1));
        if (q.limit) rows = rows.slice(0, q.limit);
        if (name === 'inventory_moves' && /inventory_items\(/.test(q.sel)) rows.forEach(r => { const it = T.inventory_items.find(i => i.id === r.item_id); r.inventory_items = it ? { name: it.name, unit: it.unit } : null; });
        payload = { data: q.single ? rows[0] || null : rows, error: null };
      } else if (name === 'inventory_moves' && q.op === 'insert') {
        /* what inventory_apply_move() does, row by row, in ONE statement: any failure inserts nothing */
        const list = [].concat(q.row), out = [], snap = JSON.parse(JSON.stringify(T.inventory_items));
        let err = null;
        for (const r of list) {
          const it = T.inventory_items.find(i => i.id === r.item_id);
          if (!it || it.archived) { err = { message: 'that item is archived' }; break; }
          const cond = r.cond || 'full', key = cond === 'opened' ? 'opened' : 'on_hand';
          if (r.kind !== 'count' && !(r.qty > 0)) { err = { message: 'the quantity must be more than zero' }; break; }
          const cur = Number(it[key]) || 0;
          const delta = r.kind === 'out' ? -r.qty : r.kind === 'count' ? r.qty - cur : r.qty;
          it[key] = cur + delta;
          out.push(Object.assign({ id: 'new' + (++seq), created_by: ME, created_at: new Date().toISOString() }, r, { cond, delta, on_hand_after: it.on_hand, opened_after: Number(it.opened) || 0 }));
        }
        if (err) { T.inventory_items = snap; payload = { data: null, error: err }; }
        else { out.forEach(m => T.inventory_moves.unshift(m)); payload = { data: q.single ? out[0] : out, error: null }; }
      } else if (name === 'inventory_items' && q.op === 'insert') {
        const row = Object.assign({ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccc0' + (++seq % 10), on_hand: 0, opened: 0, archived: false, created_by: ME }, q.row);
        T.inventory_items.push(row); payload = { data: Object.assign({}, row), error: null };
      } else if (name === 'inventory_items' && q.op === 'update') {
        const r = T.inventory_items.find(x => q.f.every(([k, v]) => x[k] === v));
        if (r) Object.assign(r, q.row);
        payload = { data: r ? Object.assign({}, r) : null, error: r ? null : { code: 'PGRST116' } };
      } else payload = { data: q.single ? null : [], error: null };
      return Promise.resolve(payload).then(res, rej);
    }
  };
  return b;
}
const supa = { from: builder, storage: { from: () => ({}) }, auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } };
const DOCS = [], TRACKS = [];
let DETECT = '';
const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://app.cardinalroster.com/', virtualConsole: vc, pretendToBeVisual: true,
  beforeParse(w) {
    Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { return this.parentNode; } });
    Object.defineProperty(w.HTMLMediaElement.prototype, 'readyState', { get() { return 4; } });
    w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    Object.defineProperty(w, 'supa', { value: supa, writable: false });
    Object.defineProperty(w, 'sb', { value: supa, writable: false });
    w.scrollTo = () => {};
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    w.fetch = async () => ({ ok: false, json: async () => ({}) });
    Object.defineProperty(w.navigator, 'mediaDevices', { value: { getUserMedia: async () => {
      const tr = { stopped: false, stop() { this.stopped = true; } }; TRACKS.push(tr); return { getTracks: () => [tr] };
    } } });
    w.BarcodeDetector = class { static async getSupportedFormats() { return ['qr_code']; } async detect() { return DETECT ? [{ rawValue: DETECT }] : []; } };
  }
});
const w = dom.window;
let fails = 0, passes = 0;
const check = (l, ok, d) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d !== undefined ? '  -> ' + String(d).slice(0, 300) : '')); ok ? passes++ : fails++; };
const tick = ms => new Promise(r => setTimeout(r, ms));
const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const typeInto = (el, v) => { if (!el) return; el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const last = (t, op) => OPS.filter(o => o.t === t && o.op === op).slice(-1)[0];
/* decode the sticker's own <svg> path back to text with jsQR */
function decodeSvg(svg) {
  const vb = /viewBox="-4 -4 (\d+) \1"/.exec(svg); if (!vb) return null;
  const n = +vb[1] - 8, S = 6, Q = 4, W = (n + 2 * Q) * S;
  const px = new Uint8ClampedArray(W * W * 4).fill(255);
  const re = /M(\d+) (\d+)h1v1h-1z/g; let m;
  while ((m = re.exec(svg))) {
    const c = +m[1], r = +m[2];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (((r + Q) * S + y) * W + (c + Q) * S + x) * 4; px[i] = px[i + 1] = px[i + 2] = 0; }
  }
  const hit = jsQR(px, W, W); return hit ? hit.data : null;
}
setTimeout(async () => {
  try {
    w.currentUser = { email: ME };
    const doc = w.document;
    // M: the door
    const row = doc.querySelector('#navMenu .navopt[data-nav="inventory"]');
    check('M1 menu row "Inventory" exists', row && txt(row) === 'Inventory', row && row.outerHTML);
    check('M2 it sits right after Team Chat', row && row.previousElementSibling && row.previousElementSibling.getAttribute('data-nav') === 'teamchat');
    check('M3 the module exports CardinalInventory', w.CardinalInventory && typeof w.CardinalInventory.open === 'function' && typeof w.CardinalInventory.close === 'function');
    check('M4 the inventory glyph is drawn (CardinalIcons) and the row carries it', /<svg/.test(w.CardinalIcons.get('inventory')) &&
      (/^inventory\b/.test((row && row.getAttribute('data-cri')) || '') || /<svg/.test((row && row.innerHTML) || '')), row && row.outerHTML);
    const field = Array.from(doc.querySelectorAll('style')).map(s => s.textContent).join('\n');
    const stk = (doc.getElementById('cr-stk-styles') || {}).textContent || '';
    check('M6 the screen wears the Production header\'s amber: gradient on the action, red kept for LOW', /#cr-stk \.skbtn\.pri\{background:linear-gradient\(100deg,var\(--sk-fill,#f5a623\),var\(--sk-fill2,#ffd27a\)\)/.test(stk) &&
      /--sk-fill:#f5a623; --sk-fill2:#ffd27a; --sk-fillink:#14171b;/.test(stk) && /#cr-stk \.sktag\{[^}]*color:var\(--sk-low,#e35c63\)/.test(stk));
    check('M5 the 1317 field rule keeps the row for Scottie', /:not\(\[data-nav="teamchat"\]\):not\(\[data-nav="inventory"\]\)\{\s*--cr-stack:"1317 field user/.test(field));
    // O: open through the menu row (the nav dispatcher)
    click(row); await tick(150);
    const host = doc.getElementById('cr-stk');
    check('O1 tapping the row opens the screen', host && host.classList.contains('open'));
    const rd = OPS.find(o => o.t === 'inventory_items' && o.op === 'select');
    check('O2 it reads only items that are not archived', rd && rd.f.some(([k, v]) => k === 'archived' && v === false), JSON.stringify(rd));
    const rows = host ? Array.from(host.querySelectorAll('.skrow')) : [];
    check('O3 five items listed (the archived one is not)', rows.length === 5, rows.length);
    const shing = host && host.querySelector('.skrow[data-open="' + ID.shing + '"]');
    check('O4 a row shows the full count, the unit word and the opened ones', shing && txt(shing.querySelector('.skqty')) === '34bundles+2 opened', shing && txt(shing.querySelector('.skqty')));
    check('O4b a row with nothing opened says nothing about opened', !host.querySelector('.skrow[data-open="' + ID.ice + '"] .skop'));
    check('O5 at or below reorder reads LOW; below zero reads CHECK COUNT', txt(host.querySelector('.skrow[data-open="' + ID.ice + '"] .sktag')) === 'LOW' &&
      txt(host.querySelector('.skrow[data-open="' + ID.nails + '"] .sktag')) === 'CHECK COUNT' && !host.querySelector('.skrow[data-open="' + ID.shing + '"] .sktag'));
    check('O6 a name is text, never markup (no <img> made, nothing ran)', !host.querySelector('.skrow img') && !w.__pwned && txt(host).indexOf('<img src=x') !== -1);
    check('O7 grouped under category rules', Array.from(host.querySelectorAll('.skrule')).map(txt).join('|') === 'Roofing · 3|Gutters · 1|Tools & supplies · 1', Array.from(host.querySelectorAll('.skrule')).map(txt).join('|'));
    check('O8 the low bar counts 2 and the Scan button is there', /^2 items at or below/.test(txt(host.querySelector('.sklowbar'))) && !!host.querySelector('[data-act="scan"]'), txt(host.querySelector('.sklowbar')));
    click(host.querySelector('.sklowbar')); await tick(20);
    check('O9 the low filter shows just the 2', host.querySelectorAll('.skrow').length === 2, host.querySelectorAll('.skrow').length);
    click(host.querySelector('[data-chip="all"]')); await tick(20);
    typeInto(host.querySelector('[data-q]'), 'c3'); await tick(10);
    check('O11 search "c3" finds Coil nails by its shelf', host.querySelectorAll('.skrow').length === 1 && !!host.querySelector('.skrow[data-open="' + ID.nails + '"]'), host.querySelectorAll('.skrow').length);
    typeInto(host.querySelector('[data-q]'), ''); await tick(10);
    // I: the item
    click(host.querySelector('.skrow[data-open="' + ID.shing + '"]')); await tick(60);
    check('I1 the item shows its full count big, and the opened ones', txt(host.querySelector('.skbig .n')) === '34' && txt(host.querySelector('.skbig .skopn')) === '2 opened bundles', txt(host.querySelector('.skbig')));
    const hs = OPS.filter(o => o.t === 'inventory_moves' && o.op === 'select').slice(-1)[0];
    check('I2 its history is read for that item only, newest first', hs && hs.f.some(([k, v]) => k === 'item_id' && v === ID.shing) && hs.order && hs.order[0] === 'created_at' && hs.order[1] === false, JSON.stringify(hs));
    check('I3 the history lists its 3 moves, an opened return said as such', host.querySelectorAll('.skmv').length === 3 && /2 opened bundles returned from Jones/.test(txt(host.querySelector('.skmv'))), txt(host.querySelector('.skmv')));
    const acts = Array.from(host.querySelectorAll('[data-move]')).map(b => b.getAttribute('data-move')).join(',');
    check('I4 full access sees Take out, Return, Received, Recount + Edit + Archive', acts === 'out,return,in,count' && !!host.querySelector('[data-act="edit"]') && !!host.querySelector('[data-act="archive"]'), acts);
    // T: take out
    click(host.querySelector('[data-move="out"]')); await tick(60);
    check('T1 Take out opens with the job list, the scheduled job first', host.querySelector('[data-act="savemove"]') && host.querySelector('.skjob[data-job]') && host.querySelector('.skjob[data-job]').getAttribute('data-job') === JOB.smith,
      host.querySelector('.skjob[data-job]') && host.querySelector('.skjob[data-job]').outerHTML);
    click(host.querySelector('[data-act="savemove"]')); await tick(20);
    check('T2 no quantity: told, nothing saved', /Enter how many/.test(txt(host.querySelector('.skerr'))) && !last('inventory_moves', 'insert'));
    check('T1b a bundle asks for full AND opened', !!host.querySelector('[data-qty="full"]') && !!host.querySelector('[data-qty="opened"]'));
    typeInto(host.querySelector('[data-qty="full"]'), '6'); click(host.querySelector('[data-act="savemove"]')); await tick(20);
    check('T3 no job picked: told to pick one or shop use, nothing saved', /Pick the job/.test(txt(host.querySelector('.skerr'))) && !last('inventory_moves', 'insert'), txt(host.querySelector('.skerr')));
    typeInto(host.querySelector('[data-qty="full"]'), '50'); await tick(10);
    check('T4 taking more than the count warns, and does not block', /leaves \u221216/.test(txt(host.querySelector('[data-warn]'))) && !host.querySelector('[data-act="savemove"]').disabled, txt(host.querySelector('[data-warn]')));
    click(host.querySelector('[data-step="full:-1"]')); await tick(10);
    check('T5 the minus key steps its own box (49), not the other', host.querySelector('[data-qty="full"]').value === '49' && host.querySelector('[data-qty="opened"]').value === '');
    typeInto(host.querySelector('[data-qty="full"]'), '6'); await tick(10);
    check('T6 the button says what it will do', txt(host.querySelector('[data-act="savemove"]')) === 'Take 6 bundles', txt(host.querySelector('[data-act="savemove"]')));
    click(host.querySelector('.skjob[data-job="' + JOB.smith + '"]')); await tick(10);
    check('T7 the picked job is marked', host.querySelector('.skjob[data-job="' + JOB.smith + '"]').classList.contains('on'));
    click(host.querySelector('[data-act="savemove"]')); await tick(60);
    const mv = last('inventory_moves', 'insert');
    const r0 = mv && mv.rows[0];
    check('T8 one move row: out, full, 6, the job id and a readable label', mv && mv.rows.length === 1 && r0.kind === 'out' && r0.cond === 'full' && r0.qty === 6 && r0.item_id === ID.shing && r0.project_id === JOB.smith && r0.job_label === 'Smith \u2013 12 Elm', JSON.stringify(mv && mv.rows));
    check('T9 the app never sends a count, a delta or an author (the trigger and the policy own them)', mv && mv.rows.every(r => !('on_hand' in r) && !('opened' in r) && !('delta' in r) && !('on_hand_after' in r) && !('opened_after' in r) && !('created_by' in r)), JSON.stringify(mv && mv.rows));
    check('T10 nothing ever writes on_hand or opened directly', !OPS.some(o => o.t === 'inventory_items' && (o.op === 'update' || o.op === 'insert') && o.row && ('on_hand' in o.row || 'opened' in o.row)));
    check('T11 back on the item, the count is what the database returned (28)', txt(host.querySelector('.skbig .n')) === '28', txt(host.querySelector('.skbig')));
    check('T12 it says what happened, with Undo', /^Took 6 bundles for Smith \u2013 12 Elm\. 28 full, 2 opened left\./.test(txt(host.querySelector('.skdone'))) && !!host.querySelector('[data-act="undo"]'), txt(host.querySelector('.skdone')));
    click(host.querySelector('[data-act="undo"]')); await tick(60);
    const un = last('inventory_moves', 'insert');
    check('T13 Undo writes the opposite move (return 6 full, note Undo), never an edit', un && un.rows.length === 1 && un.rows[0].kind === 'return' && un.rows[0].cond === 'full' && un.rows[0].qty === 6 && un.rows[0].note === 'Undo' && !OPS.some(o => o.t === 'inventory_moves' && o.op === 'update'), JSON.stringify(un && un.rows));
    check('T14 the count is back to 34', txt(host.querySelector('.skbig .n')) === '34', txt(host.querySelector('.skbig')));
    click(host.querySelector('[data-move="out"]')); await tick(40);
    check('T15 the next take starts on the job just used, shown first and marked', host.querySelector('.skjob.on') && host.querySelector('.skjob.on').getAttribute('data-job') === JOB.smith && host.querySelector('.skjob[data-job]') === host.querySelector('.skjob.on'));
    click(host.querySelector('.skjob[data-job="shop"]')); typeInto(host.querySelector('[data-qty="opened"]'), '1'); click(host.querySelector('[data-act="savemove"]')); await tick(60);
    const shop = last('inventory_moves', 'insert');
    check('T16 an opened one for the shop: cond opened, no job id, Shop use', shop && shop.rows.length === 1 && shop.rows[0].cond === 'opened' && shop.rows[0].project_id === null && shop.rows[0].job_label === 'Shop use', JSON.stringify(shop && shop.rows));
    check('T16b it came off the opened count only (34 full, 1 opened)', txt(host.querySelector('.skbig .n')) === '34' && txt(host.querySelector('.skbig .skopn')) === '1 opened bundle', txt(host.querySelector('.skbig')));
    // R: a return of 2 full + 1 opened is ONE insert of two rows
    click(host.querySelector('[data-move="return"]')); await tick(40);
    typeInto(host.querySelector('[data-qty="full"]'), '2'); typeInto(host.querySelector('[data-qty="opened"]'), '1'); await tick(10);
    check('R1 the button says both', txt(host.querySelector('[data-act="savemove"]')) === 'Return 2 full + 1 opened bundles', txt(host.querySelector('[data-act="savemove"]')));
    const nIns = OPS.filter(o => o.t === 'inventory_moves' && o.op === 'insert').length;
    click(host.querySelector('[data-act="savemove"]')); await tick(60);
    const ret = last('inventory_moves', 'insert');
    check('R2 one insert, two rows: return full 2 and return opened 1', OPS.filter(o => o.t === 'inventory_moves' && o.op === 'insert').length === nIns + 1 && ret.rows.length === 2 &&
      ret.rows[0].kind === 'return' && ret.rows[0].cond === 'full' && ret.rows[0].qty === 2 && ret.rows[1].kind === 'return' && ret.rows[1].cond === 'opened' && ret.rows[1].qty === 1, JSON.stringify(ret && ret.rows));
    check('R3 both counts are what the database returned (36 full, 2 opened)', txt(host.querySelector('.skbig .n')) === '36' && txt(host.querySelector('.skbig .skopn')) === '2 opened bundles', txt(host.querySelector('.skbig')));
    click(host.querySelector('[data-act="undo"]')); await tick(60);
    const ur = last('inventory_moves', 'insert');
    check('R4 Undo takes both back out, in one insert (34 full, 1 opened)', ur.rows.length === 2 && ur.rows.every(r => r.kind === 'out' && r.note === 'Undo') && ur.rows[1].cond === 'opened' && txt(host.querySelector('.skbig .n')) === '34' && txt(host.querySelector('.skbig .skopn')) === '1 opened bundle', JSON.stringify(ur && ur.rows));
    click(host.querySelector('[data-move="count"]')); await tick(30);
    check('T17a Recount starts on today\'s numbers (34 full, 1 opened)', host.querySelector('[data-qty="full"]').value === '34' && host.querySelector('[data-qty="opened"]').value === '1');
    typeInto(host.querySelector('[data-qty="full"]'), '40'); typeInto(host.querySelector('[data-qty="opened"]'), '0'); click(host.querySelector('[data-act="savemove"]')); await tick(60);
    const rc = last('inventory_moves', 'insert');
    check('T17 Recount writes both counts in one insert, and the item shows 40 full, 0 opened', rc && rc.rows.length === 2 && rc.rows[0].kind === 'count' && rc.rows[0].cond === 'full' && rc.rows[0].qty === 40 &&
      rc.rows[1].cond === 'opened' && rc.rows[1].qty === 0 && txt(host.querySelector('.skbig .n')) === '40' && txt(host.querySelector('.skbig .skopn')) === '0 opened bundles', JSON.stringify(rc && rc.rows));
    // a unit that is never opened (a piece) asks for one number
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('.skrow[data-open="' + ID.drip + '"]')); await tick(50);
    check('U1 a piece shows no opened count', !host.querySelector('.skbig .skopn'));
    click(host.querySelector('[data-move="out"]')); await tick(40);
    check('U2 and Take out asks for one number', !!host.querySelector('[data-qty="full"]') && !host.querySelector('[data-qty="opened"]'));
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('.skrow[data-open="' + ID.shing + '"]')); await tick(50);
    // S: stickers - the printed QR decodes to the item's link
    w.eval(QRGEN);
    const dv = w.CardinalDocView; const realOpen = dv.open;
    dv.open = o => { DOCS.push(o); };
    click(host.querySelector('[data-act="sticker"]')); await tick(60);
    const one = DOCS[0];
    check('S1 Print sticker hands one label to the document viewer', one && /<div class="lab">/.test(one.html) && (one.html.match(/<div class="lab">/g) || []).length === 1, one && one.title);
    const svg1 = one && one.html.slice(one.html.indexOf('<svg'), one.html.indexOf('</svg>') + 6);
    const dec = svg1 && decodeSvg(svg1);
    check('S2 the printed QR decodes to app.cardinalroster.com/#stock/<id>', dec === 'https://app.cardinalroster.com/#stock/' + ID.shing, dec);
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('[data-act="labels"]')); await tick(30);
    check('S3 Print stickers lists every item, all ticked', host.querySelectorAll('.skpick').length === 5 && host.querySelectorAll('.skpick.on').length === 5);
    click(host.querySelector('.skpick[data-pick="' + ID.nails + '"]')); await tick(10);
    click(host.querySelector('.skpick[data-pick="' + ID.drip + '"]')); await tick(10);
    check('S4 the button counts the picks (3)', txt(host.querySelector('[data-act="printlabels"]')) === 'Make 3 stickers', txt(host.querySelector('[data-act="printlabels"]')));
    click(host.querySelector('[data-act="printlabels"]')); await tick(60);
    const sheet = DOCS[1];
    const n3 = sheet ? (sheet.html.match(/<div class="lab">/g) || []).length : 0;
    check('S5 the sheet has 3 labels on Avery 5163 geometry, and every code decodes', n3 === 3 && /@page\{size:letter;margin:0\.5in 0\.156in\}/.test(sheet.html) &&
      (sheet.html.match(/<svg[\s\S]*?<\/svg>/g) || []).every(sv => /#stock\/[0-9a-f-]{36}$/.test(decodeSvg(sv) || '')), n3);
    check('S6 a name on a sticker is escaped too', sheet && sheet.html.indexOf('<img src=x') === -1 && sheet.html.indexOf('&lt;img src=x') !== -1);
    dv.open = realOpen;
    // K: scanning
    click(host.querySelector('[data-act="back"]')); await tick(30);
    DETECT = '';   /* nothing in view yet: the mock answers in microseconds, so the view must be seen before a code is */
    click(host.querySelector('[data-act="scan"]')); await tick(60);
    check('K1 Scan shows the camera view and keeps looking', !!host.querySelector('video[data-scan]') && TRACKS.length === 1 && !TRACKS[0].stopped);
    DETECT = 'https://app.cardinalroster.com/#stock/' + ID.ice;
    await tick(400);
    check('K2 a scanned sticker opens that item\'s Take out', host.querySelector('[data-act="savemove"]') && txt(host.querySelector('.sksub')) === 'Ice & water shield' && txt(host.querySelector('.skseg .on')) === 'Take out', txt(host.querySelector('.skw')).slice(0, 120));
    check('K3 the camera is stopped once it read the sticker', TRACKS.length === 1 && TRACKS[0].stopped, JSON.stringify(TRACKS));
    DETECT = 'https://example.com/not-ours';
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('[data-act="scan"]')); await tick(450);
    check('K4 a QR that is not ours says so and keeps scanning', /not a Cardinal inventory sticker/.test(txt(host.querySelector('[data-scanmsg]'))) && TRACKS.length === 2 && !TRACKS[1].stopped, txt(host.querySelector('[data-scanmsg]')));
    w.hideAllViews(); await tick(30);
    check('K5 hideAllViews closes the screen AND stops the camera', !host.classList.contains('open') && TRACKS[1].stopped);
    // D: a sticker scanned with the phone's own camera (#stock/<id>)
    w.location.hash = '#stock/' + ID.nails; await tick(700);
    check('D1 #stock/<id> opens that item\'s Take out', host.classList.contains('open') && txt(host.querySelector('.sksub')) === 'Coil nails' && !!host.querySelector('[data-act="savemove"]'), txt(host.querySelector('.skw')).slice(0, 100));
    check('D2 the link is cleared from the address bar', w.location.hash === '#h', w.location.hash);
    // A: add an item, with a starting count
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('[data-act="back"]')); await tick(30);
    click(host.querySelector('[data-act="add"]')); await tick(30);
    check('A1 + Add opens the form with the name suggestions', !!host.querySelector('[data-f="name"][list="sk-suggest"]') && host.querySelectorAll('#sk-suggest option').length > 10);
    const f = k => host.querySelector('[data-f="' + k + '"]');
    f('name').value = 'Shingles'; f('start').value = '12'; f('location').value = 'D4'; f('reorder_at').value = 'x';
    click(host.querySelector('[data-act="saveitem"]')); await tick(20);
    check('A2 a reorder number that is not a number is refused', /needs a number/.test(txt(host.querySelector('.skerr'))) && !last('inventory_items', 'insert'));
    f('reorder_at').value = '5';
    click(host.querySelector('[data-act="saveitem"]')); await tick(20);
    check('A3 a duplicate name warns once', /already in the inventory/.test(txt(host.querySelector('.skerr'))) && !last('inventory_items', 'insert'), txt(host.querySelector('.skerr')));
    f('name').value = 'Shingles'; f('start').value = '12'; f('startopen').value = '3'; f('location').value = 'D4'; f('reorder_at').value = '5';
    click(host.querySelector('[data-act="saveitem"]')); await tick(80);
    const ai = last('inventory_items', 'insert');
    check('A4 the item row carries no count', ai && ai.row.name === 'Shingles' && ai.row.reorder_at === 5 && ai.row.location === 'D4' && !('on_hand' in ai.row) && !('created_by' in ai.row), JSON.stringify(ai && ai.row));
    const sc = last('inventory_moves', 'insert');
    const newId = T.inventory_items[T.inventory_items.length - 1].id;
    check('A5 the starting counts are the new item\'s first moves, one insert (12 full, 3 opened, "Starting count")', sc && sc.rows.length === 2 && sc.rows[0].kind === 'count' && sc.rows[0].cond === 'full' && sc.rows[0].qty === 12 &&
      sc.rows[1].cond === 'opened' && sc.rows[1].qty === 3 && sc.rows.every(r => r.note === 'Starting count' && r.item_id === newId), JSON.stringify(sc && sc.rows));
    check('A6 the new item opens showing 12 full and 3 opened', txt(host.querySelector('.skbig .n')) === '12' && txt(host.querySelector('.skbig .skopn')) === '3 opened bundles', txt(host.querySelector('.skbig')));
    // E: edit, X: archive
    click(host.querySelector('[data-act="edit"]')); await tick(30);
    host.querySelector('[data-f="location"]').value = 'D5';
    click(host.querySelector('[data-act="saveitem"]')); await tick(60);
    const eu = last('inventory_items', 'update');
    check('E1 Edit updates the fields, never the count', eu && eu.row.location === 'D5' && !('on_hand' in eu.row), JSON.stringify(eu && eu.row));
    click(host.querySelector('[data-act="archive"]')); await tick(20);
    check('X1 Archive asks for a second tap', txt(host.querySelector('[data-act="archive"]')) === 'Tap again to archive' && !(last('inventory_items', 'update').row.archived));
    click(host.querySelector('[data-act="archive"]')); await tick(60);
    check('X2 the second tap archives and returns to the list', last('inventory_items', 'update').row.archived === true && !!host.querySelector('[data-q]'));
    // G: activity
    click(host.querySelector('[data-act="log"]')); await tick(60);
    const lg = OPS.filter(o => o.t === 'inventory_moves' && o.op === 'select').slice(-1)[0];
    check('G1 Activity reads every move with the item name embedded', lg && /inventory_items\(name,unit\)/.test(lg.sel) && host.querySelectorAll('.skmv').length >= 12, host.querySelectorAll('.skmv').length);
    click(host.querySelector('[data-lk="count"]')); await tick(20);
    check('G2 the Recounts filter shows only recounts', Array.from(host.querySelectorAll('.skmv')).every(m => /Recount/.test(txt(m))) && host.querySelectorAll('.skmv').length >= 2);
    // P: a sales rep - takes and returns, nothing more
    w.currentUser = { email: REP };
    w.CardinalInventory.close(false); w.CardinalInventory.open(); await tick(80);
    check('P1 a rep has no + Add', !host.querySelector('[data-act="add"]'));
    click(host.querySelector('.skrow[data-open="' + ID.shing + '"]')); await tick(60);
    const racts = Array.from(host.querySelectorAll('[data-move]')).map(b => b.getAttribute('data-move')).join(',');
    check('P2 a rep can take, return and receive, but not recount, edit or archive', racts === 'out,return,in' && !host.querySelector('[data-act="edit"]') && !host.querySelector('[data-act="archive"]'), racts);
    // N: navigation
    w.CardinalInventory.close(false);
    check('N1 close(false) closes without going home', !host.classList.contains('open'));
    // MISS: the SQL has not run
    MODE = 'missing'; w.currentUser = { email: ME };
    w.CardinalInventory.open(); await tick(80);
    check('MISS1 without its tables the screen says it is not switched on, and offers no Add', !!host.querySelector('[data-sk-missing]') && !host.querySelector('[data-act="add"]'), txt(host.querySelector('.skw')).slice(0, 160));
    w.CardinalInventory.close(false);
  } catch (e) {
    check('harness ran to the end', false, e && e.stack);
  }
  console.log('\n' + passes + '/' + (passes + fails) + ' ' + (fails ? 'RED' : 'GREEN'));
  process.exit(fails ? 1 : 0);
}, 2500);
