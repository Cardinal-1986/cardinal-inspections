import io
# perch 13e: three gaps against Theo's approved plan, and the admin card's supplier order (5 Dec 2026). Sample values
# only: the repo is public.
#  - Admin details is drawn only on a past job opened from the Past jobs list (and still only for Theo and Joan).
#    Opened from the map pin card, To OK, a client page ("See the finished job") or back through Open client: no
#    button, and the tap handler refuses too. Plan: "Nothing reached from Show a customer asks for the admin table.
#    The admin card opens only from the Past jobs list in the menu, folded shut."
#  - Dates: a month-only date is saved as the 1st and a windows date as 1 January, so Perch cannot tell an exact day.
#    Every install date a person sees on a past job goes through pastWhen(): month and year; windows the year only.
#    Photo dates and the dates on the admin card are unchanged.
#  - Colours judged by eye from the photos (colour_source 'visual'): never in Show a customer (not the roofs, not their
#    colour chip); everywhere else the colour says "not confirmed".
#  - The admin card's supplier order reads every saved shape as plain words (it showed only a date and bundles, so a
#    windows or siding order showed no line at all).
# Run from the worktree root: python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch13e.py
NBSP, CR, MID = chr(0xA0), chr(13), chr(0xB7)
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)

IDX = 'perch/index.html'
s = load(IDX)
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:110]); s = s.replace(a, b)
def cut(a, z, b):
    """replace from the start of anchor a up to (not including) anchor z"""
    global s
    assert s.count(a) == 1 and s.count(z) == 1, (s.count(a), s.count(z), a[:60], z[:60])
    i = s.index(a); j = s.index(z); assert i < j; s = s[:i] + b + s[j:]

# the build label
sub("var PERCH_BUILD = 'perch 13 " + MID + " past jobs " + MID + " 2026-12-04';",
    "var PERCH_BUILD = 'perch 13e " + MID + " past jobs " + MID + " 2026-12-05';")

# 1. the admin card: only from the Past jobs list
sub("""/* perch 13: the past jobs are read on first need, never at start-up, and kept here. S.padmin only decides whether
   the Admin details button is drawn; the database decides who receives those rows. */""",
    """/* perch 13: the past jobs are read on first need, never at start-up, and kept here. S.padmin and S.plist (the job was
   opened from the Past jobs list) only decide whether the Admin details button is drawn; the database decides who
   receives those rows. */""")
sub("S.ppid = null; S.pfrom = 'past'; S.mapCol = '';", "S.ppid = null; S.pfrom = 'past'; S.plist = false; S.mapCol = '';")
sub("S.padmin = false; S.ppriv = {}; S.pastUrl = {}; S.asked = {};   /* perch 13 */",
    "S.padmin = false; S.plist = false; S.ppriv = {}; S.pastUrl = {}; S.asked = {};   /* perch 13 */")
sub("""   an admin taps Admin details. Show a customer reads street, town, date, colour and the photos marked for
   customers, and nothing else. */""",
    """   an admin taps Admin details on a job opened from the Past jobs list. Show a customer reads street, town, month,
   colour and the photos marked for customers, and nothing else (and no colour judged by eye). */""")
sub("""    S.ppid = t.dataset.past; closeOver(); return go('pastjob'); }""",
    """    /* perch 13e: the admin card is reached only from the Past jobs list. A job opened from the map, To OK, a client
       page (also back through Open client) shows no Admin details, even to Theo and Joan */
    S.plist = S.view === 'past' && !!t.closest('#plist');
    S.ppid = t.dataset.past; closeOver(); return go('pastjob'); }""")
sub("""   Open client when its address matched a client, and for an admin a closed Admin details card */""",
    """   Open client when its address matched a client, and for an admin who opened it from the Past jobs list a closed
   Admin details card */""")
sub("""(S.padmin ? '<button class="padm" id="padBtn\"""", """(padHere() ? '<button class="padm" id="padBtn\"""")
sub("""/* 2. Admin details: asked for only when an admin taps, never before, and never opened by itself */
async function togglePad(btn){
  var box = document.getElementById('padBox'), id = S.ppid; if(!box || !S.padmin || !id) return;""",
    """/* 2. Admin details: asked for only when an admin taps, never before, and never opened by itself; and only on a job
   opened from the Past jobs list (plan, privacy fix 2: nothing reached from Show a customer asks for the admin table) */
function padHere(){ return !!S.padmin && S.pfrom === 'past' && S.plist === true; }
async function togglePad(btn){
  var box = document.getElementById('padBox'), id = S.ppid; if(!box || !padHere() || !id) return;""")

# 2. dates: month and year; windows the year only
sub("monYr(r.install_date)", "pastWhen(r)", 4)
sub("""function monYr(x){ var d = pday(x); return d ? d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : ''; }
""", "")
sub("""function shortDay(x){ var d = pday(x); return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''; }
""", """function shortDay(x){ var d = pday(x); return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''; }
/* perch 13e: when a past job was installed. The staff table saves a month-only date as the 1st and a windows date as
   1 January, so Perch cannot tell an exact day from a month-only one: every install date a person sees on a past job
   is the month and year (long on the job page), and windows the year only. Photo dates and the admin card's dates
   are not install dates and keep their day. */
function pastWhen(r, long){ var d = pday(r && r.install_date); if(!d) return ''; if(pastTrade(r) === 'windows') return String(d.getFullYear());
  return d.toLocaleDateString(undefined, { month: long ? 'long' : 'short', year: 'numeric' }); }
""")
sub("row('Installed', esc(r.install_date ? fmtLong(r.install_date) : 'Date not on record'))", "row('Installed', esc(pastWhen(r, true) || 'Date not on record'))")
assert 'monYr' not in s

# 3. colours judged by eye from the photos
sub("visual: 'by eye from the photos' })", "visual: 'not confirmed (judged by eye from the photos)' })")
sub("""function pday(x){""", """/* perch 13e: a colour judged by eye from the photos is not confirmed: it is never shown to a customer, and everywhere
   else it says so */
function colourGuess(r){ return String((r && r.colour_source) || '').trim().toLowerCase() === 'visual'; }
function colourLine(r){ var c = colourName(r); return c ? c + (colourGuess(r) ? ' (not confirmed)' : '') : ''; }
function pday(x){""")
sub("""'</span><span class="mcol">' + esc(colourName(r) || 'Colour not on record') + '</span></div>' +""",
    """'</span><span class="mcol">' + esc(colourLine(r) || 'Colour not on record') + '</span></div>' +""")
sub("""    '<span class="pcl">' + (cn ? '<i class="cdot" style="background:' + hx + '"></i>' + esc(cn) + ' """ + MID + """ ' : '') + esc(tr) + '</span></span>' + ICON.chev + '</button>';""",
    """    '<span class="pcl' + (cn && colourGuess(r) ? ' guess' : '') + '">' + (cn ? '<i class="cdot" style="background:' + hx + '"></i>' + esc(colourLine(r)) + ' """ + MID + """ ' : '') + esc(tr) + '</span></span>' + ICON.chev + '</button>';""")
sub("""/* only roofs with a location and a finished photo marked for customers */
function scRoofs(){ return (S.past || []).filter(function(r){ return pastTrade(r) === 'roof' && geoOk(r.lat, r.lng) && pastAfter(r, true); }); }""",
    """/* only roofs with a location, a finished photo marked for customers and a confirmed colour: a colour judged by eye
   from the photos is never shown to a customer (perch 13e), so neither is its roof nor its chip */
function scRoofs(){ return (S.past || []).filter(function(r){ return pastTrade(r) === 'roof' && geoOk(r.lat, r.lng) && pastAfter(r, true) && !colourGuess(r); }); }""")
sub("var mine = pastForClient(p.id).filter(function(r){ return colourName(r); })[0]",
    "var mine = pastForClient(p.id).filter(function(r){ return colourName(r) && !colourGuess(r); })[0]")

# 4. the admin card's supplier order: every saved shape in plain words
cut("function padHtml(x){", "/* 4. Before and after: two photos from the same spot", """/* perch 13e: the admin card in plain words, whatever shape a value was saved in (an ABC order, a siding order, a
   windows order, intake vents, a list of orders): never a brace, never "undefined", nothing on record left out */
function plainWords(v){
  if(v == null || v === '') return '';
  if(Array.isArray(v)) return v.map(plainWords).filter(Boolean).join(', ');
  if(typeof v === 'object') return Object.keys(v).map(function(k){ var w = plainWords(v[k]); return w ? capFirst(String(k).replace(/_/g, ' ')) + ' ' + w : ''; }).filter(Boolean).join(', ');
  if(typeof v === 'number') return isFinite(v) ? String(v) : '';
  if(typeof v === 'boolean') return v ? 'yes' : 'no';
  return String(v).trim();
}
function cashWords(v){ if(v == null || v === '') return ''; var n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(/[$,]/g, '')) : NaN; return isFinite(n) ? money2(n) : plainWords(v); }
function ventWords(v){
  if(v == null || v === '') return '';
  if(typeof v !== 'object' || Array.isArray(v)) return plainWords(v);
  var od = Array.isArray(v.orders) ? v.orders : v.orders == null || v.orders === '' ? [] : [v.orders], ow = plainWords(od), out = [plainWords(v.kind), plainWords(v.pieces) ? plainWords(v.pieces) + ' pieces' : '', ow ? (od.length === 1 ? 'order ' : 'orders ') + ow : ''];
  Object.keys(v).forEach(function(k){ if(k !== 'kind' && k !== 'pieces' && k !== 'orders') out.push(plainWords(v[k])); });
  return out.filter(Boolean).join(' """ + MID + """ ');
}
function soWords(so, skipVents){
  if(so == null || so === '') return '';
  if(typeof so === 'string'){ try{ so = JSON.parse(so); }catch(e){ return so.trim(); } }
  if(Array.isArray(so)) return so.map(function(e){ return soWords(e, false); }).filter(Boolean).join('; ');
  if(typeof so !== 'object') return plainWords(so);
  var seen = Object.create(null), out = [], put = function(k, w){ seen[k] = 1; if(w) out.push(w); };
  var od = Array.isArray(so.orders) ? so.orders : so.orders == null || so.orders === '' ? [] : [so.orders], ow = plainWords(od);
  put('supplier', plainWords(so.supplier));
  put('date', so.date ? fmtLong(so.date) || plainWords(so.date) : '');
  put('bundles', plainWords(so.bundles) ? plainWords(so.bundles) + ' bundles' : '');
  put('item', plainWords(so.item)); put('product', plainWords(so.product));
  put('po', plainWords(so.po) ? 'PO ' + plainWords(so.po) : ''); put('po_or_name', plainWords(so.po_or_name));
  put('orders', ow ? (od.length === 1 ? 'Order ' : 'Orders ') + ow : '');
  put('material', cashWords(so.material) ? 'Material ' + cashWords(so.material) : ''); put('total', cashWords(so.total) ? 'Total ' + cashWords(so.total) : '');
  put('where', plainWords(so.where)); put('note', plainWords(so.note)); put('text', plainWords(so.text));
  put('vents', !skipVents && ventWords(so.vents) ? 'Vents: ' + ventWords(so.vents) : '');
  Object.keys(so).forEach(function(k){ if(!seen[k]){ var w = plainWords(so[k]); put(k, w ? capFirst(String(k).replace(/_/g, ' ')) + ' ' + w : ''); } });
  return out.join(' """ + MID + """ ');
}
function padHtml(x){
  if(!x) return '<p>No admin details on record for this job.</p>';   /* the Admin details button above is its heading */
  var row = function(k, v){ return v != null && v !== '' ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; };
  var so = x.supplier_order; if(typeof so === 'string'){ try{ so = JSON.parse(so); }catch(e){ so = { text: so }; } }
  var one = !!so && typeof so === 'object' && !Array.isArray(so);   /* one order: its intake vents get their own line */
  return '<dl>' + row('Client', plainWords(x.client_name)) + row('Crew', plainWords(x.crew)) + row('Crew paid', cashWords(x.crew_pay)) +
    row('Invoice', [plainWords(x.invoice_ref), x.invoice_date ? fmtLong(x.invoice_date) || plainWords(x.invoice_date) : ''].filter(Boolean).join(' """ + MID + """ ')) + row('Squares', plainWords(x.squares)) +
    row('Supplier order', soWords(so, one)) + row('Vents', one ? ventWords(so.vents) : '') + '</dl>' +
    '<p>Reps, crews and customers never see this card. The database sends it only to Theo and Joan.</p>';
}

""")

# the styles: a colour line that says "(not confirmed)" may wrap rather than be cut short
sub(""".mapcard .mi .mcol{color:var(--ink);font-weight:600}
</style>""", """.mapcard .mi .mcol{color:var(--ink);font-weight:600}
/* perch 13e: a colour judged by eye carries "(not confirmed)", so its line wraps rather than being cut short */
.mapcard .mi .mcol{white-space:normal}
.pcl.guess{white-space:normal}
</style>""")

assert NBSP not in s and CR not in s
assert 'Insurance' not in s and 'Retail' not in s
save(IDX, s)

# ---------------------------------------------------------------------------------------------------------------
GATE = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(GATE)
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:110]); g = g.replace(a, b)

# FAKE: the other shapes a supplier order is saved in (sample values), and a client whose roof colour was judged by eye
gsub("supplier_order: { date: '2026-05-27', bundles: 74 }, note: 'sample' }];",
     r"""supplier_order: { date: '2026-05-27', bundles: 74 }, note: 'sample' },
    /* perch 13e: the other shapes a supplier order is saved in: a siding order, a windows order, a roof with intake
       vents, a list of orders, and intake vents with no shingle order */
    { install_id: 'pi7', client_name: null, crew: 'Sample Crew B', crew_pay: 2500, invoice_ref: null, invoice_date: null, squares: null, supplier_order: { supplier: 'Sample Supply', date: '2025-09-20', po_or_name: 'TEST-PO-7', where: 'Sample Yard', total: 3210.5, product: 'Sample siding panels', note: null }, note: 'sample' },
    { install_id: 'pi9', client_name: null, crew: null, crew_pay: 900, invoice_ref: null, invoice_date: null, squares: null, supplier_order: { supplier: 'Sample Supply', po: 'TEST-PO-9', orders: ['TEST-ORD-1', 'TEST-ORD-2'], material: 1234.5 }, note: 'sample' },
    { install_id: 'pi10', client_name: 'Test Example', crew: 'Sample Crew', crew_pay: null, invoice_ref: 'TEST-010', invoice_date: '2026-03-09', squares: 30, supplier_order: { supplier: 'Sample Supply', date: '2026-02-20', bundles: 90, item: 'Sample shingle', vents: { kind: 'Sample', pieces: 12, orders: ['TEST-ORD-3'], note: null, extra: null } }, note: 'sample' },
    { install_id: 'pi8', client_name: null, crew: 'Sample Crew C', crew_pay: null, invoice_ref: null, invoice_date: null, squares: null, supplier_order: [{ supplier: 'Sample Supply', date: '2025-10-20' }, { supplier: 'Sample Supply', po: 'TEST-PO-8' }], note: 'sample' },
    { install_id: 'pi3', client_name: null, crew: null, crew_pay: null, invoice_ref: null, invoice_date: null, squares: null, supplier_order: { vents: { kind: 'Sample', pieces: 6, orders: ['TEST-ORD-4', 'TEST-ORD-5'], note: null, extra: 'Sample extra' } }, note: 'sample' }];""")
gsub("  if (window.__mine) past.find(r => r.id === 'pi4').project_id = 'c3';   /* a client whose house was roofed before */\n",
     "  if (window.__mine) past.find(r => r.id === 'pi4').project_id = 'c3';   /* a client whose house was roofed before */\n"
     "  if (window.__guess) past.find(r => r.id === 'pi10').project_id = 'f6';   /* perch 13e: a client whose roof colour was judged by eye */\n")

# changed checks: the build label; the Installed line is the month and year; a colour judged by eye is not in Show a customer
gsub("b0.build === 'perch 13 " + MID + " past jobs " + MID + " 2026-12-04'", "b0.build === 'perch 13e " + MID + " past jobs " + MID + " 2026-12-05'")
gsub(r"/Installed\s+Jun 2, 2026/.test(j0.fact)", r"/Installed\s+June 2026\s+Colour/.test(j0.fact)")
gsub("q1.chips === 'Estate Gray|Driftwood|Onyx Black' && q1.on === 'Estate Gray'", "q1.chips === 'Estate Gray|Onyx Black' && q1.on === 'Estate Gray'")
gsub("ok(mc0.n === 17 && mc0.oneRow", "ok(mc0.n === 16 && mc0.oneRow")
gsub("ok(mc.chips === 'Onyx Black|Estate Gray|Driftwood' && mc.on === 'Onyx Black'", "ok(mc.chips === 'Onyx Black|Estate Gray' && mc.on === 'Onyx Black'")

# new checks
gsub("ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n",
     r"""/* perch 13e: the admin card only from the Past jobs list; month dates (windows: the year); colours judged by eye; the
   supplier order in every shape it is saved in */
const PRIVN = () => window.__calls.selects.filter(x => x.table === 'past_installs_private').length;
/* a stray Admin details tap on a page that must not have one: the tap handler itself must refuse */
const STRAY = () => { const m = document.querySelector('#app main') || document.body, b = document.createElement('button'), x = document.createElement('div');
  b.id = 'padBtn'; b.className = 'stray'; b.setAttribute('aria-expanded', 'false'); x.id = 'padBox'; x.className = 'stray'; x.hidden = true; m.appendChild(b); m.appendChild(x); b.click(); };
const PJ = () => ({ h1: (document.querySelector('.pjob h1') || {}).textContent || '', btn: document.querySelectorAll('#padBtn:not(.stray)').length, priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length });
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13e reach: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  const rs = {};
  await T('the admin-card reach check (map)', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.evaluate(() => { window.__L.markers = []; }); await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.click('.mapcard [data-past]'); await pg.waitForSelector('.pfact');
    rs.map = await pg.evaluate(PJ); await pg.evaluate(STRAY); await pg.waitForTimeout(300); rs.mapStray = await pg.evaluate(PRIVN);
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#pmap');
  });
  await T('the admin-card reach check (client page)', async () => {
    /* an admin's client list opens on Today: All clients first, so the sample client is listed */
    await pg.click('.tabbar [data-go="home"]'); await pg.click('#seeAll'); await pg.click('#app .chips [data-sort="recent"]'); await pg.click('[data-pid="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
    await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');
    rs.client = await pg.evaluate(PJ); await pg.evaluate(STRAY); await pg.waitForTimeout(300); rs.clientStray = await pg.evaluate(PRIVN);
  });
  await T('the admin-card reach check (To OK)', async () => {
    await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('#okPast'); await pg.click('#okPast'); await pg.click('.took .prow[data-past="pi8"]'); await pg.waitForSelector('.pfact');
    rs.took = await pg.evaluate(PJ); await pg.evaluate(STRAY); await pg.waitForTimeout(300); rs.tookStray = await pg.evaluate(PRIVN);
  });
  await T('the admin-card reach check (Past jobs list)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
    rs.list = await pg.evaluate(PJ);
    await pg.click('.pfact [data-pclient="d4"]'); await pg.waitForSelector('#pcolour .pcolr'); await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');
    rs.again = await pg.evaluate(PJ);
  });
  ok(!!(rs.map && rs.client && rs.took) && rs.map.btn === 0 && rs.client.btn === 0 && rs.took.btn === 0 && rs.map.h1 === '12 Sample Ave' && rs.client.h1 === '12 Sample Ave' && rs.took.h1 === '5 Demo Dr' && rs.tookStray === 0, 'perch 13e: as an admin, a past job opened from the map pin card, from a client page (See the finished job) or from To OK has no Admin details button, and a stray Admin details tap there asks the private table nothing (0 requests)', rs);
  ok(!!(rs.list && rs.again) && rs.list.btn === 1 && rs.list.priv === 0 && rs.again.btn === 0 && rs.again.priv === 0, 'perch 13e: opened from the Past jobs list it has the Admin details button (closed, nothing fetched); back through Open client and See the finished job it has none', rs);
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the admin-card reach checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13e dates: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi9"]');
  const dl = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#plist .prow')].map(b => [b.dataset.past, b.querySelector('small').textContent])));
  const dp = {};
  for (const id of ['pi10', 'pi9', 'pi4', 'pi1', 'pi6']) {
    await T('the date check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('.pfact');
      dp[id] = await pg.evaluate(() => { const dt = [...document.querySelectorAll('.pfact dt')].find(d => d.textContent === 'Installed'); return { inst: dt ? dt.nextElementSibling.textContent : '', sub: (document.querySelector('.pjsub') || {}).textContent || '' }; });
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  let dk = '';
  await T('the To OK date check', async () => {
    await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('#okPast'); await pg.click('#okPast'); await pg.waitForSelector('.took .prow[data-past="pi9"]');
    dk = await pg.evaluate(() => document.querySelector('.took .prow[data-past="pi9"] small').textContent);
  });
  const vals = Object.values(dp).map(x => x.inst);
  ok(!!(dp.pi10 && dp.pi4 && dp.pi1) && dp.pi10.inst === 'March 2026' && dp.pi10.sub === 'Dayton · Roof · Mar 2026' && dl.pi10 === 'Dayton · Mar 2026' && dp.pi4.inst === 'July 2025' && dp.pi1.inst === 'June 2026' && vals.length === 5 && vals.every(v => /^([A-Z][a-z]+ \d{4}|\d{4}|Date not on record)$/.test(v)), 'perch 13e: a past job dated the 1st of a month (saved that way when only the month is known) shows "March 2026", never a day; every Installed line is a month and year, a year or "Date not on record"', { dp, dl });
  ok(!!dp.pi9 && dp.pi9.inst === '2024' && dp.pi9.sub === 'Troy · Windows · 2024' && dl.pi9 === 'Troy · 2024' && dk === 'Troy · 2024', 'perch 13e: a windows job shows the year only: on its page, in Past jobs and in To OK', { pi9: dp.pi9, list: dl.pi9, took: dk });
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the date checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__guess = true; }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); await pg.addInitScript(SEED13);
  await pg.addInitScript(() => { try { localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 39.75, lon: -84.19 })); } catch (e) {} });
  pg.on('pageerror', e => errs.push('p13e guess: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const gs = {};
  await T('the eye-guess check (Past jobs)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi10"]');
    gs.row = await pg.evaluate(() => { const c = document.querySelector('#plist .prow[data-past="pi10"] .pcl'); return { t: c.textContent, cut: c.scrollWidth > c.clientWidth + 1 }; });
    await pg.click('#plist .prow[data-past="pi10"]'); await pg.waitForSelector('.pfact');
    gs.page = await pg.evaluate(() => { const dt = [...document.querySelectorAll('.pfact dt')].find(d => d.textContent === 'Colour'); return dt ? dt.nextElementSibling.innerText.replace(/\s+/g, ' ').trim() : ''; });
  });
  const SC = async () => { await pg.click('#showBtn'); await pg.waitForSelector('#pick .scchips');
    const keys = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-sccol]')].map(b => b.dataset.sccol)), out = { rows: [] };
    for (const k of keys) { await pg.click('#pick [data-sccol="' + k + '"]'); await pg.waitForTimeout(60); out.rows.push(...await pg.evaluate(() => [...document.querySelectorAll('#pick .scrow b')].map(b => b.textContent))); }
    Object.assign(out, await pg.evaluate(() => ({ chips: [...document.querySelectorAll('#pick [data-sccol]')].map(b => b.textContent), cols: (window.Perch.state.scCols || []).map(c => c.key), text: document.getElementById('pick').innerText })));
    await pg.keyboard.press('Escape'); return out; };
  await T('the eye-guess check (Show a customer)', async () => {
    await pg.click('.tabbar [data-go="home"]'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn');
    gs.a1 = await SC();
    await pg.click('.top [data-back]'); await pg.waitForSelector('#home'); await pg.click('#seeAll'); await pg.click('[data-pid="f6"]'); await pg.waitForSelector('#pcolour .pcolr');
    gs.f6line = await pg.evaluate(() => document.querySelector('#pcolour .pcolr').innerText.replace(/\s+/g, ' ').trim());
    gs.f6 = await SC();
  });
  await T('the eye-guess check (map)', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.77).fire('click')); await pg.waitForSelector('.mapcard .mcol');
    gs.map = await pg.evaluate(() => { const c = document.querySelector('.mapcard .mcol'); return { t: c.textContent, cut: c.scrollWidth > c.clientWidth + 1, b: document.querySelector('.mapcard b').textContent }; });
  });
  const noGuess = x => !!x && !x.chips.some(c => /Driftwood/.test(c)) && !x.cols.includes('driftwood') && !x.rows.includes('30 Sample Ave') && !/Driftwood|30 Sample Ave|not confirmed/i.test(x.text);
  ok(noGuess(gs.a1) && noGuess(gs.f6) && gs.a1.rows.length >= 3 && gs.f6.chips.join('|') === 'Estate Gray|Onyx Black', 'perch 13e: a roof whose colour was judged by eye from the photos never appears in Show a customer, even with a finished photo cleared for customers, and its colour is never a chip there, not even for the client whose roof it is', { a1: gs.a1 && { chips: gs.a1.chips, rows: gs.a1.rows }, f6: gs.f6 && { chips: gs.f6.chips, rows: gs.f6.rows } });
  ok(!!gs.row && gs.row.t === 'Driftwood (not confirmed) · Roof' && !gs.row.cut && gs.page === 'Driftwood Not confirmed (judged by eye from the photos)' && /^Roof colour: Driftwood · not confirmed \(judged by eye from the photos\)/.test(gs.f6line || '') && !!gs.map && gs.map.b === '30 Sample Ave' && gs.map.t === 'Driftwood (not confirmed)' && !gs.map.cut, 'perch 13e: everywhere else that colour says "not confirmed" in plain words: the Past jobs row, the past-job page, the client\'s Roof colour line and the map card, none cut short', { row: gs.row, page: gs.page, f6line: gs.f6line, map: gs.map });
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the eye-guess colour checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13e shapes: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi9"]');
  const sp = {};
  for (const id of ['pi9', 'pi7', 'pi10', 'pi8', 'pi3']) {
    await T('the supplier-order shape check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('#padBtn'); await pg.click('#padBtn');
      await pg.waitForFunction(() => { const b = document.getElementById('padBox'); return !!(b && b.querySelector('dl')); });
      sp[id] = await pg.evaluate(() => { const b = document.getElementById('padBox'); return { text: b.innerText.replace(/\s+/g, ' '), html: b.innerHTML, rows: Object.fromEntries([...b.querySelectorAll('dt')].map(d => [d.textContent, d.nextElementSibling ? d.nextElementSibling.textContent : ''])) }; });
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  const bad = Object.keys(sp).filter(k => /\bundefined\b|\bnull\b|\bNaN\b|\[object|[{}]/.test(sp[k].text) || /undefined|<dd>\s*<\/dd>|<dt>\s*<\/dt>/.test(sp[k].html));
  ok(Object.keys(sp).length === 5 && !bad.length && ['pi9', 'pi7', 'pi10', 'pi8'].every(k => !!sp[k].rows['Supplier order']) && !!sp.pi3.rows['Vents'], 'perch 13e: the admin card has a line in plain words for every shape a supplier order is saved in (an ABC order, a siding order, a windows order, intake vents with or without a shingle order, a list of orders): no "undefined", "null", "NaN", "[object" or brace, and no empty line', { bad, rows: Object.fromEntries(Object.keys(sp).map(k => [k, sp[k].rows])) });
  const so = k => (sp[k] && sp[k].rows['Supplier order']) || '';
  ok(so('pi9') === 'Sample Supply · PO TEST-PO-9 · Orders TEST-ORD-1, TEST-ORD-2 · Material $1,234.50' && so('pi7') === 'Sample Supply · Sep 20, 2025 · Sample siding panels · TEST-PO-7 · Total $3,210.50 · Sample Yard' && so('pi10') === 'Sample Supply · Feb 20, 2026 · 90 bundles · Sample shingle' && !!sp.pi10 && sp.pi10.rows['Vents'] === 'Sample · 12 pieces · order TEST-ORD-3' && so('pi8') === 'Sample Supply · Oct 20, 2025; Sample Supply · PO TEST-PO-8' && !!sp.pi3 && sp.pi3.rows['Vents'] === 'Sample · 6 pieces · orders TEST-ORD-4, TEST-ORD-5 · Sample extra' && !('Supplier order' in sp.pi3.rows), 'perch 13e: nothing on a supplier order is left off the admin card: the supplier, item, PO, order numbers, material, total, yard, intake vents (on their own line, also when there is no shingle order) and every order of a list (a windows order had shown no supplier line at all)', { pi9: so('pi9'), pi7: so('pi7'), pi10: so('pi10'), vents: sp.pi10 && sp.pi10.rows['Vents'], pi8: so('pi8'), pi3: sp.pi3 && sp.pi3.rows });
  await pg.close(); } catch (e) { ok(false, 'perch 13e: the supplier-order shape checks could not run on this build: ' + String(e).slice(0, 200)); }
ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
""")

assert NBSP not in g and CR not in g
save(GATE, g)

# ---------------------------------------------------------------------------------------------------------------
LOG = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
d = load(LOG)
nb0 = d.count(NBSP)
def dsub(a, b):
    global d
    assert d.count(a) == 1, (d.count(a), a[:110]); d = d.replace(a, b)
dsub("the shingle wrapper, the office, or by eye)", "the shingle wrapper, the office, or by eye, which says \"not confirmed\" since perch 13e)")
dsub("the database is what refuses everyone else. Not reachable from Show a customer.",
     "the database is what refuses everyone else. Not reachable from Show a customer; since perch 13e the button is drawn only on a job opened from the Past jobs list.")
assert d.endswith("Script: patch_perch13d.py.\n")
d += """
### perch 13e: the admin card only from Past jobs, month dates, colours judged by eye (5 Dec 2026)
- Three gaps against Theo's approved plan, closed; each has a gate check that is red on the build before this part.
- Admin details is drawn only on a past job opened from the Past jobs list in the menu, and still only for Theo and Joan. Opened from the map's pin card, To OK, a client's "See the finished job", or back through Open client and See the finished job, there is no button, and the tap handler refuses as well, so none of those screens (and nothing reached from Show a customer) asks for the private table. The plan: "Nothing reached from Show a customer asks for the admin table. The admin card opens only from the Past jobs list in the menu, folded shut."
- Dates: the staff table saves a month-only date as the 1st and a windows date as 1 January, so Perch cannot tell an exact day from a month-only one. Every install date a person sees on a past job now goes through one helper, `pastWhen()`: the month and year ("June 2026" on the job page, "Jun 2026" in the lists, the map card and Show a customer), and the year alone for windows. The job page's Installed line had shown a day. Photo dates and the dates on the admin card keep their day.
- Colours judged by eye from the photos (`colour_source` 'visual'): left out of Show a customer altogether (the roof, its colour chip, and the client's own colour leading the chips). Everywhere else the colour says so in words: "Driftwood (not confirmed)" on the Past jobs row and the map card, "Not confirmed (judged by eye from the photos)" on the job page, the client's Roof colour line and Before and after. Those two lines may wrap rather than be cut short.
- The admin card's supplier order showed only a date and bundles. Run in memory (outside the repo) against the shapes the real admin rows are saved in, an order with no date or bundles (a windows order) showed no line at all, and the supplier, item, PO and order numbers, material, total, yard and intake vents never showed; nothing rendered "undefined", "null" or a brace. It now reads every shape as plain words, with its own Vents line, and a list of orders shows each one. The gate's sample admin rows gained a siding order, a windows order, a roof with intake vents, intake vents with no shingle order, and a list of orders.
- Not changed, for a decision: the admin row's `note` is not among the columns Perch reads, so the card does not show it.
- Real data, in memory only (a scratch harness outside the repo, through the gate's fake database): every past-job row, page, To OK row, map card and Show a customer sheet rendered with no "undefined", "null", "NaN" or "[object", no install date showed a day, the Colour sheet adds up to the whole list, and no roof judged by eye reached Show a customer. Not run: a real phone, Theo's eyes, the real database.
- gate_perch1.mjs 223 -> 231 checks. Changed to the new behaviour: the build label, the Installed line ("June 2026"), Show a customer's chips (Driftwood, the sample colour judged by eye, is gone), the many-colours chip count (16, not 17) and the client-colour chips. On the build before this part the 8 new checks and those 5 report red without crashing (218/231). Script: patch_perch13e.py.
"""
assert CR not in d and d.count(NBSP) == nb0
save(LOG, d)
print('patched', IDX, len(s), 'chars;', GATE, len(g), 'chars;', LOG, len(d), 'chars')
