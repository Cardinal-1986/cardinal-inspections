import io
# perch 13f: the review of perch 13e (5 Dec 2026). Sample values only: the repo is public.
#  - Admin details stays off a past job reached back through its client page: Open client ends the Past jobs list's
#    reach, so the client's Back arrow (also after Show a customer) returns to the job with no button. 13e only covered
#    the client's "See the finished job" return.
#  - Photo dates on a past job (the strip captions and the Before and after labels, also in Show a customer) are the
#    month and year, windows the year only, like the Installed line. Plan piece 3: "Before · month".
#  - Before and after on the real shape of the past jobs: the load marks same_view on the Before or During photo only,
#    never on the After, so no real job could open it. The pair is now the same-spot Before (or During) and the job's
#    finished photo.
#  - "Not confirmed" also in the Colour sheets, the Colour chips and the map legend.
#  - Back never loops between a client and a second finished job of theirs.
#  - The admin card shows the admin row's note: the original date and where it came from (plan fix 3), the old
#    Installs-app key, and the rest of the note a line each. Dates inside order lists and an invoice reference read as
#    dates.
#  - The map never animates a redraw (a zoom still animating when the map was redrawn threw inside Leaflet).
#  - A near-white colour tile gets a hairline and a dark tick; no Directions when only the street and state are known;
#    the map card wraps a long street or town instead of cutting it short.
# Run from the worktree root: python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch13f.py
NBSP, CR, MID = chr(0xA0), chr(13), chr(0xB7)
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)

IDX = 'perch/index.html'
s = load(IDX)
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:110]); s = s.replace(a, b)

# the build label
sub("var PERCH_BUILD = 'perch 13e " + MID + " past jobs " + MID + " 2026-12-05';",
    "var PERCH_BUILD = 'perch 13f " + MID + " past jobs " + MID + " 2026-12-05';")

# ---- styles
# the map card wraps a long street or town on a phone instead of cutting it short
sub(".mapcard .mi b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n"
    ".mapcard .mi span{display:block;font-size:13.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n",
    "/* perch 13f: a long street or town wraps rather than being cut short (a phone cut 26 of 220 real streets) */\n"
    ".mapcard .mi b{display:block;font-weight:700;overflow-wrap:anywhere}\n"
    ".mapcard .mi span{display:block;font-size:13.5px;color:var(--muted);overflow-wrap:anywhere}\n")
# a colour tile always has an edge, so a white one is not a blank gap on the white card
sub(".pth{flex:none;position:relative;width:76px;height:60px;border-radius:10px;overflow:hidden;display:grid;place-items:center;color:rgba(255,255,255,.85)}",
    ".pth{flex:none;position:relative;width:76px;height:60px;border-radius:10px;overflow:hidden;display:grid;place-items:center;color:rgba(255,255,255,.85);box-shadow:inset 0 0 0 1px rgba(30,35,40,.12)}")
sub(""".pcl.guess{white-space:normal}
</style>""", """.pcl.guess{white-space:normal}
/* perch 13f: a near-white colour on the white card: a hairline and a dark tick, never a blank gap */
.pth.lite,.pnone.lite{color:#3D444B;box-shadow:inset 0 0 0 1px rgba(30,35,40,.3)}
.pth.lite svg{filter:none}
.pnone.lite span{color:#fff}
</style>""")

# ---- 1. the admin card: Open client ends the Past jobs list's reach
sub("""  if(t.dataset.pclient){ var cid = t.dataset.pclient;""",
    """  /* perch 13f: leaving a past job for its client ends the Past jobs list's reach: back through the client's Back arrow
     (perhaps after Show a customer, in front of a prospect) the job shows no Admin details */
  if(t.dataset.pclient){ S.plist = false; var cid = t.dataset.pclient;""")

# ---- 5. Back never loops between a client and a second finished job of theirs
sub("""    var again = (S.view === 'profile' || S.view === 'gallery') && S.from === 'pastjob' && String(S.ppid) === t.dataset.past;
""", """    var again = (S.view === 'profile' || S.view === 'gallery') && S.from === 'pastjob' && String(S.ppid) === t.dataset.past;
    /* perch 13f: another of this client's finished jobs (the client was opened from a different one): the client's Back
       now goes where that first job came from, so the client and this job never send Back to each other forever */
    if(!again && (S.view === 'profile' || S.view === 'gallery') && S.from === 'pastjob') S.from = S.pfrom && S.pfrom !== 'profile' ? S.pfrom : 'list';
""")

# ---- 2. dates: photos say the month and year too (windows: the year)
sub("""/* perch 13e: when a past job was installed. The staff table saves a month-only date as the 1st and a windows date as
   1 January, so Perch cannot tell an exact day from a month-only one: every install date a person sees on a past job
   is the month and year (long on the job page), and windows the year only. Photo dates and the admin card's dates
   are not install dates and keep their day. */""",
    """/* perch 13e: when a past job was installed: the month and year (long on the job page), and windows the year only.
   perch 13f: the staff table saves a month-only date as the 1st (windows: 1 January); an exact day can fall on the 1st
   too, so a day on the 1st cannot be told from a month-only date, while a later day is exact. Plan fix 3 kept the
   exact day for 136 roofs; whether a screen shows it waits on Theo, so no screen shows a day. The original date and
   where it came from are on the admin card (the admin row's note). Photo dates follow the same rule (photoWhen). */""")
sub("""function shortDay(x){ var d = pday(x); return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''; }
""", """/* perch 13f: when a past job's photo was taken, said the way its install date is: the month and year, and windows the
   year only (plan piece 3: "Before · month"). On the job page and in Show a customer's Before and after */
function photoWhen(r, x){ var d = pday(x && x.taken_on); if(!d) return ''; if(r && pastTrade(r) === 'windows') return String(d.getFullYear());
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }); }
""")
sub("""'<figcaption>' + esc([x.label || 'Photo', shortDay(x.taken_on)].filter(Boolean).join(' """ + MID + """ ')) + '</figcaption></figure>'""",
    """'<figcaption>' + esc([x.label || 'Photo', photoWhen(r, x)].filter(Boolean).join(' """ + MID + """ ')) + '</figcaption></figure>'""")
sub("""  var lb = 'Before' + (shortDay(b.taken_on) ? ' """ + MID + """ ' + shortDay(b.taken_on) : ''), la = 'After' + (shortDay(a.taken_on) ? ' """ + MID + """ ' + shortDay(a.taken_on) : '');""",
    """  var bw = photoWhen(r, b), aw = photoWhen(r, a), lb = capFirst(String(b.label || 'Before').toLowerCase()) + (bw ? ' """ + MID + """ ' + bw : ''), la = 'After' + (aw ? ' """ + MID + """ ' + aw : '');""")
assert 'shortDay' not in s

# ---- 3. Before and after on the real shape: same_view is on the Before or During photo only
sub("""function isBeforeP(x){ return /^before$/i.test(x.label); }
""", """function isBeforeP(x){ return /^before$/i.test(x.label); }
function isDuringP(x){ return /^during$/i.test(x.label); }
""")
sub("""/* a Before and an After shot from the same spot */
function pastPair(r, custOnly){ var xs = pastPhotos(r).filter(function(x){ return x.path && x.same_view && (!custOnly || x.cust); }); var b = xs.filter(isBeforeP)[0], a = xs.filter(isAfterP)[0]; return b && a ? { b: b, a: a } : null; }""",
    """/* a Before (or, with none, a During) photo shot from the same spot as the finished one, and that finished photo.
   perch 13f: the load marks same_view on the Before or During photo only, never on the After (each such job has one
   After), so the After is the job's finished photo: a same-spot After when one is marked, else pastAfter(). For Show a
   customer (custOnly) both photos must be cleared for customers */
function pastPair(r, custOnly){ var xs = pastPhotos(r).filter(function(x){ return x.path && (!custOnly || x.cust); }), sv = xs.filter(function(x){ return x.same_view; });
  var b = sv.filter(isBeforeP)[0] || sv.filter(isDuringP)[0], a = sv.filter(isAfterP)[0] || pastAfter(r, custOnly); return b && a ? { b: b, a: a } : null; }""")

# ---- 4. "not confirmed" in the colour lists, the chips and the map legend
sub("""n: 0 }; out.push(by[k]); } by[k].n++; });""",
    """n: 0, g: 0 }; out.push(by[k]); } by[k].n++; if(k !== '__none' && colourGuess(r)) by[k].g++; });""")
sub("""function colourHexOf(k){ if(k === '__none') return NOHEX; var r = (S.past || []).filter(function(x){ return colourKey(x) === k && pastHex(x); })[0]; return r ? pastHex(r) : NOHEX; }
""", """function colourHexOf(k){ if(k === '__none') return NOHEX; var r = (S.past || []).filter(function(x){ return colourKey(x) === k && pastHex(x); })[0]; return r ? pastHex(r) : NOHEX; }
/* perch 13f: how many of the roofs behind a colour were judged by eye: "(not confirmed)" when all of them, "(1 not
   confirmed)" when some. In the Colour sheets, the Colour chips and the map legend */
function guessNote(c){ return !c || !c.g ? '' : c.g === c.n ? ' (not confirmed)' : ' (' + c.g + ' not confirmed)'; }
function colourChipLabel(k, rows){ var c = colourCounts(rows || []).filter(function(x){ return x.key === k; })[0]; return colourLabel(k) + guessNote(c); }
function mapGeoRoofs(){ return (S.past || []).filter(function(r){ return pastTrade(r) === 'roof' && geoOk(r.lat, r.lng); }); }
""")
sub("esc(colourLabel(S.pcol))", "esc(colourChipLabel(S.pcol, pastRows(true)))")
sub("esc(colourLabel(S.mapCol))", "esc(colourChipLabel(S.mapCol, mapGeoRoofs()))")
sub("""esc(c.name) + '<span>' + c.n""", """esc(c.name + guessNote(c)) + '<span>' + c.n""")
sub("""esc(c.name) + '</span>'; }).join('') +""", """esc(c.name + guessNote(c)) + '</span>'; }).join('') +""")

# ---- 8 and 14. the admin card: the admin row's note, and dates inside order lists
sub("var PRIV_COLS = 'client_name,crew,crew_pay,invoice_ref,invoice_date,squares,supplier_order';",
    "var PRIV_COLS = 'client_name,crew,crew_pay,invoice_ref,invoice_date,squares,supplier_order,note';")
sub("""  if(typeof v === 'boolean') return v ? 'yes' : 'no';
  return String(v).trim();
}
""", """  if(typeof v === 'boolean') return v ? 'yes' : 'no';
  var t = String(v).trim(); return isoDay(t) ? fmtLong(t) || t : t;   /* perch 13f: a bare date reads as a date */
}
""")
sub("""function cashWords(v){""", r"""/* perch 13f: dates in the admin card's words. A list of orders: a bare date reads "Jun 3, 2025"; an entry saved as
   [date, order, what] reads "order what (Jun 3, 2025)"; when an entry carries a comma the entries are parted by ";",
   so a date's own comma never reads as the next order */
function isoDay(y){ return typeof y === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(y.trim()); }
function dayWords(t){ return String(t).replace(/\b\d{4}-\d{2}-\d{2}\b/g, function(d){ return fmtLong(d) || d; }); }
function orderWords(od){
  var ws = (od || []).map(function(e){
    if(!Array.isArray(e)) return plainWords(e);
    var ds = e.filter(isoDay).map(function(y){ return fmtLong(y) || y; }), w = e.filter(function(y){ return !isoDay(y); }).map(plainWords).filter(Boolean).join(' ');
    return w && ds.length ? w + ' (' + ds.join(', ') + ')' : w || ds.join(', ');
  }).filter(Boolean);
  return ws.join(ws.some(function(w){ return w.indexOf(',') !== -1; }) ? '; ' : ', ');
}
/* perch 13f: the admin row's note, parted at "|": the original date and where it came from (plan fix 3: each exact
   date and its source stay on the admin card), the old Installs-app key, and the rest of the note a line each */
function noteParts(t){
  var out = { date: '', key: '', rest: [] };
  String(t == null ? '' : t).split('|').map(function(x){ return x.trim(); }).filter(Boolean).forEach(function(x){ var m;
    if(!out.date && (m = /^Date:\s*(\d{4}-\d{2}-\d{2})\s*(.*)$/.exec(x))) out.date = (fmtLong(m[1]) || m[1]) + (m[2] ? ' ' + m[2] : '');
    else if(!out.key && (m = /^Installs app key:\s*(.+)$/.exec(x))) out.key = m[1].trim();
    else out.rest.push(dayWords(x)); });
  return out;
}
function cashWords(v){""")
sub("ow = plainWords(od)", "ow = orderWords(od)", 2)
sub("row('Invoice', [plainWords(x.invoice_ref), ", "row('Invoice', [dayWords(plainWords(x.invoice_ref)), ")
sub("""  var row = function(k, v){ return v != null && v !== '' ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; };
  var so = x.supplier_order;""", """  var row = function(k, v){ return v != null && v !== '' ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; }, nt = noteParts(x.note);
  var so = x.supplier_order;""")
sub("""  return '<dl>' + row('Client', plainWords(x.client_name)) + row('Crew', plainWords(x.crew))""",
    """  return '<dl>' + row('Client', plainWords(x.client_name)) + row('Original date', nt.date) + row('Crew', plainWords(x.crew))""")
sub("""    row('Supplier order', soWords(so, one)) + row('Vents', one ? ventWords(so.vents) : '') + '</dl>' +""",
    """    row('Supplier order', soWords(so, one)) + row('Vents', one ? ventWords(so.vents) : '') +
    (nt.rest.length ? '<dt>Note</dt><dd>' + nt.rest.map(esc).join('<br>') + '</dd>' : '') + row('Installs app key', nt.key) + '</dl>' +""")

# ---- 10. the map never animates a redraw
sub("""  PMAP = L.map('pmap', { zoomControl: true }).setView([39.7589, -84.1916], 10);""",
    """  /* perch 13f: no view change is animated. A redraw (a chip or a colour tapped quickly) removes the map, and a zoom
     still animating then threw inside the map library (it read the removed map's pane) */
  PMAP = L.map('pmap', { zoomControl: true }).setView([39.7589, -84.1916], 10, { animate: false });""")
sub("if(pts.length === 1) return PMAP.setView(pts[0], 14);", "if(pts.length === 1) return PMAP.setView(pts[0], 14, { animate: false });")
sub("if(pts.length === 1) map.setView(pts[0], 14);", "if(pts.length === 1) map.setView(pts[0], 14, { animate: false });")
sub("{ padding: [30, 30] }", "{ padding: [30, 30], animate: false }", 2)

# ---- 13. a near-white colour tile
sub("""function capFirst(x){""", """/* perch 13f: a near-white colour (its tile sits on the white card): the tile gets a hairline and a dark tick */
function liteHex(h){ var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h || '').trim()); if(!m) return false; var x = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1];
  var c = [0, 2, 4].map(function(i){ var v = parseInt(x.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.45; }
function capFirst(x){""")
sub("""<span class="pth" style="background:' + hx + '">""", """<span class="pth' + (liteHex(hx) ? ' lite' : '') + '" style="background:' + hx + '">""")
sub("""'<div class="pnone" style="background:' + (pastHex(r) || NOHEX) + '">'""",
    """'<div class="pnone' + (liteHex(pastHex(r)) ? ' lite' : '') + '" style="background:' + (pastHex(r) || NOHEX) + '">'""")

# ---- 11. no Directions when only the street and the state are known
sub("""function pastDir(r){ return 'https://www.google.com/maps/dir/?api=1&destination=' + (geoOk(r.lat, r.lng) ? (+r.lat) + ',' + (+r.lng) : encodeURIComponent([r.street, r.city, [r.state, r.zip].filter(Boolean).join(' ')].filter(Boolean).join(', '))); }""",
    """/* perch 13f: with no map point, no town and no zip, the street and the state alone could send a rep to the wrong
   town: no Directions then ('' here; the town is on the data checklist) */
function pastDir(r){ if(!geoOk(r.lat, r.lng) && !String(r.city || '').trim() && !String(r.zip || '').trim()) return '';
  return 'https://www.google.com/maps/dir/?api=1&destination=' + (geoOk(r.lat, r.lng) ? (+r.lat) + ',' + (+r.lng) : encodeURIComponent([r.street, r.city, [r.state, r.zip].filter(Boolean).join(' ')].filter(Boolean).join(', '))); }""")
sub("""    '<div class="pbtns"><a class="dbtn solid" href="' + esc(pastDir(r)) + '" target="_blank" rel="noopener">' + ICON.nav + 'Directions</a>' +""",
    """    '<div class="pbtns">' + (pastDir(r) ? '<a class="dbtn solid" href="' + esc(pastDir(r)) + '" target="_blank" rel="noopener">' + ICON.nav + 'Directions</a>' : '') +""")

assert NBSP not in s and CR not in s
assert 'Insurance' not in s and 'Retail' not in s
save(IDX, s)

# ---------------------------------------------------------------------------------------------------------------
GATE = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(GATE)
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:110]); g = g.replace(a, b)

# FAKE: an admin note in the shape the load writes; order lists of dates and of [date, order, what]; three flags
gsub("supplier_order: { vents: { kind: 'Sample', pieces: 6, orders: ['TEST-ORD-4', 'TEST-ORD-5'], note: null, extra: 'Sample extra' } }, note: 'sample' }];",
     "supplier_order: { vents: { kind: 'Sample', pieces: 6, orders: ['TEST-ORD-4', 'TEST-ORD-5'], note: null, extra: 'Sample extra' } }, note: 'sample' },\n"
     "    /* perch 13f: order lists saved as dates, intake-vent orders saved as [date, order, what], a date inside an invoice reference */\n"
     "    { install_id: 'pi4', client_name: null, crew: null, crew_pay: null, invoice_ref: 'Sample 2025-07-12', invoice_date: '2025-07-12', squares: null, supplier_order: { supplier: 'Sample Supply', orders: ['2025-03-14', '2025-04-15'], vents: { kind: 'Sample', pieces: 4, orders: [['2025-08-11', 'TEST-ORD-6', 'Sample 4 pieces'], ['2025-09-18', 'TEST-ORD-7', 'Sample 2 pieces']] } }, note: 'sample' }];\n"
     "  /* perch 13f: the admin note in the shape the load writes it */\n"
     "  priv[0].note = 'Sample note one | Date: 2026-06-21 from install-day photos | Installs app key: TEST-KEY-1';")
gsub("  if (window.__guess) past.find(r => r.id === 'pi10').project_id = 'f6';   /* perch 13e: a client whose roof colour was judged by eye */\n",
     "  if (window.__guess) past.find(r => r.id === 'pi10').project_id = 'f6';   /* perch 13e: a client whose roof colour was judged by eye */\n"
     "  /* perch 13f: the real shape of the photos (same_view only on the Before or During photo, never on the After), a\n"
     "     roof paired by a During photo, and a windows job with a photo */\n"
     "  if (window.__sv) { past.forEach(r => (r.photos || []).forEach(p => { if (p.label === 'After') p.same_view = false; }));\n"
     "    past.find(r => r.id === 'pi4').photos.unshift(PH('pi4', 'During', '2025-06-14', true, true)); past.find(r => r.id === 'pi9').photos = [PH('pi9', 'After', '2024-08-19', false, false)]; }\n"
     "  if (window.__two) past.find(r => r.id === 'pi8').project_id = 'd4';   /* perch 13f: a client with two finished jobs */\n"
     "  if (window.__notown) { const r = past.find(x => x.id === 'pi5'); r.city = null; r.zip = null; }   /* perch 13f: no point, no town, no zip */\n")
# FAKE_L records the options of every view change
gsub("const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [] };", "const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [], vopts: [], fopts: [] };")
gsub("setView(ll, z) { rec.views.push([ll, z]); return m; }, fitBounds(b) { rec.fits.push(b); return m; }",
     "setView(ll, z, o) { rec.views.push([ll, z]); rec.vopts.push(o || null); return m; }, fitBounds(b, o) { rec.fits.push(b); rec.fopts.push(o || null); return m; }")

# changed checks: the build label; photo dates are the month and year; Driftwood (judged by eye) says so in the sheet
gsub("b0.build === 'perch 13e " + MID + " past jobs " + MID + " 2026-12-05'", "b0.build === 'perch 13f " + MID + " past jobs " + MID + " 2026-12-05'")
gsub("j0.cap === 'After " + MID + " May 28|Before " + MID + " May 25|During " + MID + " May 26'",
     "j0.cap === 'After " + MID + " May 2026|Before " + MID + " May 2026|During " + MID + " May 2026'")
gsub("k0.labels === 'Before " + MID + " May 25|After " + MID + " May 28'", "k0.labels === 'Before " + MID + " May 2026|After " + MID + " May 2026'")
gsub("a2b.first === 'After " + MID + " May 28'", "a2b.first === 'After " + MID + " May 2026'")
gsub("sh0.join('|') === 'All colours7|Estate Gray4|Driftwood1|Onyx Black1|Colour not on record1'",
     "sh0.join('|') === 'All colours7|Estate Gray4|Driftwood (not confirmed)1|Onyx Black1|Colour not on record1'")

# new checks
gsub("ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n",
     r"""/* perch 13f: the admin card stays off a job reached back through a client page; photo dates; Before and after on the
   real shape; "not confirmed" in the colour lists; Back never loops; the admin note; dates in order lists; the map
   never animates a redraw; near-white tiles; Directions with no town; long streets on the map card */
const BACKB = '#app main button[aria-label="Back"]';
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); } catch (e) {} }); await pg.addInitScript(FAKE);
  pg.on('pageerror', e => errs.push('p13f reach: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  const rb = {};
  await T('the admin-card Back check (Open client, Back)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact'); rb.list = await pg.evaluate(PJ);
    await pg.click('.pfact [data-pclient="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
    await pg.locator(BACKB).first().click(); await pg.waitForSelector('.pfact'); rb.a = await pg.evaluate(PJ);
    await pg.evaluate(STRAY); await pg.waitForTimeout(300); rb.aStray = await pg.evaluate(PRIVN);
  });
  await T('the admin-card Back check (Show a customer, Esc, Back)', async () => {
    await pg.locator(BACKB).first().click(); await pg.waitForSelector('#plist .prow[data-past="pi4"]');
    await pg.click('#plist .prow[data-past="pi4"]'); await pg.waitForSelector('.pfact [data-pclient="c3"]');
    await pg.click('.pfact [data-pclient="c3"]'); await pg.waitForSelector('#showBtn');
    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('pick'));
    await pg.locator(BACKB).first().click(); await pg.waitForSelector('.pfact'); rb.b = await pg.evaluate(PJ);
    await pg.evaluate(STRAY); await pg.waitForTimeout(300); rb.bStray = await pg.evaluate(PRIVN);
  });
  await pg.close();
  const pw = await ctx.newPage(); pw.setDefaultTimeout(5000); await pw.setViewportSize({ width: 1400, height: 900 }); await pw.addInitScript(FAKE); pw.on('pageerror', e => errs.push('p13f reach desk: ' + String(e)));
  await T('the admin-card Back check at a computer', async () => {
    await pw.goto(P13 + '?wide'); await pw.waitForSelector('#side .drow'); await pw.waitForTimeout(200);
    await pw.hover('#side .mrow[data-go="past"]'); await pw.waitForTimeout(200); await pw.click('#side .mrow[data-go="past"]'); await pw.waitForSelector('#plist .prow[data-past="pi1"]');
    await pw.click('#plist .prow[data-past="pi1"]'); await pw.waitForSelector('.pfact'); rb.dlist = await pw.evaluate(PJ);
    await pw.click('.pfact [data-pclient="d4"]'); await pw.waitForSelector('#pcolour .pcolr');
    await pw.locator(BACKB).first().click(); await pw.waitForSelector('.pfact'); rb.d = await pw.evaluate(PJ);
    await pw.evaluate(STRAY); await pw.waitForTimeout(300); rb.dStray = await pw.evaluate(PRIVN);
  });
  await pw.close();
  ok(!!(rb.list && rb.a && rb.b) && rb.list.btn === 1 && rb.a.h1 === '12 Sample Ave' && rb.a.btn === 0 && rb.aStray === 0 && rb.b.h1 === '3 Mock Ln' && rb.b.btn === 0 && rb.bStray === 0, 'perch 13f: as an admin, a past job reached back through Open client and the client\'s Back arrow (also after Show a customer) has no Admin details button, and a stray Admin details tap there asks the private table nothing', rb);
  ok(!!(rb.dlist && rb.d) && rb.dlist.btn === 1 && rb.d.h1 === '12 Sample Ave' && rb.d.btn === 0 && rb.dStray === 0, 'perch 13f: the same at a computer (1400 px): opened from Past jobs it has Admin details; back through Open client and the client\'s Back arrow it has none and asks nothing', { dlist: rb.dlist, d: rb.d, dStray: rb.dStray });
} catch (e) { ok(false, 'perch 13f: the admin-card Back checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__sv = true; }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13f pairs: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const CMPL = () => [...document.querySelectorAll('#cmp .cmpl')].map(x => x.textContent).join('|');
  const CAPS = () => [...document.querySelectorAll('#pjstrip figcaption')].map(x => x.textContent).join('|');
  const pj = {}, sc = {};
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
  for (const id of ['pi1', 'pi4', 'pi9']) {
    await T('the photo-date and pair check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('.pfact');
      pj[id] = { caps: await pg.evaluate(CAPS), cmp: await pg.locator('.pjob [data-cmp]').count() };
      if (pj[id].cmp) { await pg.click('.pjob [data-cmp]'); await pg.waitForSelector('#cmp #cmpR'); pj[id].lab = await pg.evaluate(CMPL); await pg.keyboard.press('Escape'); }
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  await T('the Show a customer Compare check', async () => {
    await pg.click('.tabbar [data-go="home"]'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn');
    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    sc.gray = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-cmp]')].map(b => b.dataset.cmp).join());
    if (sc.gray) { await pg.click('#pick [data-cmp="pi1"]'); await pg.waitForSelector('#cmp #cmpR'); sc.grayLab = await pg.evaluate(CMPL); await pg.keyboard.press('Escape'); }
    await pg.click('#pick [data-sccol="onyx-black"]'); await pg.waitForTimeout(150);
    sc.onyx = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-cmp]')].map(b => b.dataset.cmp).join());
    if (sc.onyx) { await pg.click('#pick [data-cmp="pi4"]'); await pg.waitForSelector('#cmp #cmpR'); sc.onyxLab = await pg.evaluate(CMPL); await pg.keyboard.press('Escape'); }
    await pg.keyboard.press('Escape');
  });
  ok(!!(pj.pi1 && pj.pi4) && pj.pi1.cmp === 1 && pj.pi1.lab === 'Before · May 2026|After · May 2026' && pj.pi4.cmp === 1 && pj.pi4.lab === 'During · Jun 2025|After · Jul 2025' && sc.gray === 'pi1' && sc.onyx === 'pi4', 'perch 13f: Before and after opens on the real shape of the past jobs (same_view marked on the Before or During photo only, never on the After): on the job page and in Show a customer, with a During photo when there is no Before', { pj, sc });
  const noDay = x => !/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}\b(?!\d)/.test(x || '');
  ok(!!(pj.pi1 && pj.pi9) && pj.pi1.caps === 'After · May 2026|Before · May 2026|During · May 2026' && pj.pi9.caps === 'After · 2024' && pj.pi9.cmp === 0 && sc.grayLab === 'Before · May 2026|After · May 2026' && sc.onyxLab === 'During · Jun 2025|After · Jul 2025' && [pj.pi1.caps, pj.pi4 && pj.pi4.caps, pj.pi9.caps, sc.grayLab, sc.onyxLab].every(noDay), 'perch 13f: photo captions and the Before and after labels say the month and year (windows: the year), never a day: on the job page and in Show a customer', { pj, sc });
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the photo-date and pair checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13f guess lists: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const nc = {};
  await T('the not-confirmed list check (Past jobs)', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow');
    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol="driftwood"]');
    nc.sheet = await pg.evaluate(() => document.querySelector('#pick [data-pcol="driftwood"]').textContent.trim());
    await pg.click('#pick [data-pcol="driftwood"]'); await pg.waitForSelector('#pcolChip[aria-pressed="true"]');
    nc.chip = (await pg.locator('#pcolChip').innerText()).trim();
    /* a confirmed Driftwood roof joins it: the entry then says how many of them were judged by eye */
    await pg.evaluate(() => { window.Perch.state.past.push({ id: 'zq1', source_key: 'roof:zq1', trade: 'roof', street: '44 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.78, lng: -84.17, install_date: '2025-05-18', product: null, colour: 'driftwood', colour_hex: '#8A7B66', colour_source: 'supplier order', photos: [], project_id: null }); });
    await pg.click('[data-ptrade="roof"]'); await pg.waitForSelector('#plist .prow[data-past="zq1"]');
    nc.chip2 = (await pg.locator('#pcolChip').innerText()).trim();
    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol="driftwood"]');
    nc.sheet2 = await pg.evaluate(() => document.querySelector('#pick [data-pcol="driftwood"]').textContent.trim());
    await pg.click('#pick [data-pcol=""]'); await pg.click('[data-ptrade="all"]');
    await pg.evaluate(() => { const st = window.Perch.state; st.past = st.past.filter(r => r.id !== 'zq1'); });
  });
  await T('the not-confirmed list check (map)', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    nc.leg = await pg.evaluate(() => [...document.querySelectorAll('#mapleg span')].map(x => x.textContent.trim()).join('|'));
    await pg.click('#mapColChip'); await pg.waitForSelector('#pick [data-pcol="driftwood"]');
    nc.msheet = await pg.evaluate(() => document.querySelector('#pick [data-pcol="driftwood"]').textContent.trim());
    await pg.click('#pick [data-pcol="driftwood"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '1 of 1');
    nc.mchip = (await pg.locator('#mapColChip').innerText()).trim();
  });
  ok(nc.sheet === 'Driftwood (not confirmed)1' && nc.chip === 'Driftwood (not confirmed)' && nc.sheet2 === 'Driftwood (1 not confirmed)2' && nc.chip2 === 'Driftwood (1 not confirmed)' && /(^|\|)Driftwood \(not confirmed\)(\||$)/.test(nc.leg || '') && nc.msheet === 'Driftwood (not confirmed)1' && nc.mchip === 'Driftwood (not confirmed)', 'perch 13f: a colour judged by eye says "not confirmed" in the Colour sheets, the Colour chips and the map legend too; when some of its roofs are confirmed it says how many are not', nc);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the not-confirmed list checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__two = true; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13f two jobs: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const trail = [];
  await T('the two-jobs Back check', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi8"]');
    await pg.click('#plist .prow[data-past="pi8"]'); await pg.waitForSelector('.pfact [data-pclient="d4"]');
    await pg.click('.pfact [data-pclient="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
    await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');
    const at = () => pg.evaluate(() => { const v = window.Perch.state.view, h = document.querySelector('#app h1'); return v + ':' + (v === 'pastjob' || v === 'profile' ? (h ? h.textContent : '') : ''); });
    trail.push(await at());
    for (let i = 0; i < 5; i++) { await pg.locator(BACKB).first().click(); await pg.waitForTimeout(250); trail.push(await at()); if (/^past:/.test(trail[trail.length - 1])) break; }
  });
  ok(trail.join(' > ') === 'pastjob:12 Sample Ave > profile:Test Dogwood > past:', 'perch 13f: Past jobs, a job, Open client, then the client\'s other finished job: Back goes to the client and then to Past jobs, never round and round between the two (a client with two finished jobs)', trail);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the two-jobs Back check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13f note: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
  const an = {};
  for (const id of ['pi1', 'pi4']) {
    await T('the admin note and order-date check (' + id + ')', async () => {
      await pg.click('#plist .prow[data-past="' + id + '"]'); await pg.waitForSelector('#padBtn'); await pg.click('#padBtn');
      await pg.waitForFunction(() => { const b = document.getElementById('padBox'); return !!(b && b.querySelector('dl')); });
      an[id] = await pg.evaluate(() => { const b = document.getElementById('padBox'); return { text: b.innerText, rows: Object.fromEntries([...b.querySelectorAll('dt')].map(d => [d.textContent, d.nextElementSibling ? d.nextElementSibling.textContent : ''])) }; });
      await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    });
  }
  an.cols = await pg.evaluate(() => window.__calls.selects.filter(x => x.table === 'past_installs_private').map(x => x.cols).join('|'));
  const r1 = (an.pi1 && an.pi1.rows) || {}, r4 = (an.pi4 && an.pi4.rows) || {};
  ok(r1['Original date'] === 'Jun 21, 2026 from install-day photos' && r1['Installs app key'] === 'TEST-KEY-1' && r1['Note'] === 'Sample note one' && /(^|,)note(,|$)/.test(an.cols.split('|')[0] || ''), 'perch 13f: the admin card reads the admin row\'s note: the original date and where it came from (plan fix 3), the old Installs-app key, and the rest of the note', { r1, cols: an.cols });
  ok(r4['Supplier order'] === 'Sample Supply · Orders Mar 14, 2025; Apr 15, 2025' && r4['Vents'] === 'Sample · 4 pieces · orders TEST-ORD-6 Sample 4 pieces (Aug 11, 2025); TEST-ORD-7 Sample 2 pieces (Sep 18, 2025)' && r4['Invoice'] === 'Sample Jul 12, 2025 · Jul 12, 2025' && !/\d{4}-\d{2}-\d{2}/.test((an.pi4 && an.pi4.text) || 'x'), 'perch 13f: dates inside order lists and an invoice reference read as dates, and an intake-vent order saved as [date, order, what] stays one item with its date', r4);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the admin note checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13f map views: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  let mo = null;
  await T('the map animation check', async () => {
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1 && /not on the map/.test(document.getElementById('mapnote').textContent));
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '6 of 7');
    await pg.click('#mapColChip'); await pg.waitForSelector('#pick [data-pcol="onyx-black"]'); await pg.click('#pick [data-pcol="onyx-black"]');
    await pg.waitForFunction(() => (document.getElementById('mapcount') || {}).textContent === '1 of 1');
    mo = await pg.evaluate(() => ({ f: window.__L.fopts.map(o => o ? o.animate : 'none'), v: window.__L.vopts.map(o => o ? o.animate : 'none'), fits: window.__L.fits.length, views: window.__L.views.length }));
  });
  ok(!!mo && mo.fits >= 2 && mo.views >= 4 && mo.f.every(a => a === false) && mo.v.every(a => a === false), 'perch 13f: the map never animates a redraw (every setView and fitBounds asks for no animation), so a chip or colour tapped while a zoom is still running cannot throw inside the map library', mo);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the map animation check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__notown = true; }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13f tiles: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const lt = {};
  const INK = (el) => { const c = (getComputedStyle(el).color.match(/\d+(\.\d+)?/g) || []).map(Number); return c.slice(0, 3).reduce((a, b) => a + b, 0); };
  await T('the near-white tile check', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi6"]');
    await pg.evaluate(() => { const r = window.Perch.state.past.find(x => x.id === 'pi6'); r.colour = 'Sample White'; r.colour_hex = '#F7F7F4'; r.colour_source = 'owner'; });
    await pg.click('[data-ptrade="roof"]'); await pg.waitForSelector('#plist .prow[data-past="pi6"]');
    lt.tile = await pg.evaluate((ink) => { const t = document.querySelector('#plist .prow[data-past="pi6"] .pth'), f = new Function('el', 'return (' + ink + ')(el)'); return { ring: getComputedStyle(t).boxShadow, ink: f(t.querySelector('svg')) }; }, INK.toString());
    await pg.click('#plist .prow[data-past="pi6"]'); await pg.waitForSelector('.pnone');
    lt.none = await pg.evaluate((ink) => { const t = document.querySelector('.pnone'), f = new Function('el', 'return (' + ink + ')(el)'); return { ring: getComputedStyle(t).boxShadow, ink: f(t.querySelector('svg')), span: getComputedStyle(t.querySelector('span')).color }; }, INK.toString());
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow'); await pg.click('[data-ptrade="all"]');
  });
  await T('the no-town Directions check', async () => {
    await pg.waitForSelector('#plist .prow[data-past="pi5"]'); await pg.click('#plist .prow[data-past="pi5"]'); await pg.waitForSelector('.pfact');
    lt.dir5 = await pg.evaluate(() => document.querySelectorAll('.pfact a[href*="google.com/maps"]').length);
    /* the same job once its town is known: Directions to the address */
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow[data-past="pi5"]');
    await pg.evaluate(() => { window.Perch.state.past.find(x => x.id === 'pi5').city = 'Dayton'; });
    await pg.click('#plist .prow[data-past="pi5"]'); await pg.waitForSelector('.pfact');
    lt.dir5b = await pg.evaluate(() => ((document.querySelector('.pfact a[href*="google.com/maps"]') || {}).href) || '');
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow[data-past="pi2"]'); await pg.click('#plist .prow[data-past="pi2"]'); await pg.waitForSelector('.pfact');
    lt.dir2 = await pg.evaluate(() => ((document.querySelector('.pfact a[href*="google.com/maps"]') || {}).href) || '');
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
  });
  await T('the long-street map card check', async () => {
    await pg.evaluate(() => { const r = window.Perch.state.past.find(x => x.id === 'pi1'); r.street = '12345 Sample Meadow Ridge Boulevard North'; r.city = 'Sample Heights Township'; });
    await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps >= 1);
    await pg.click('[data-mshow="done"]'); await pg.waitForFunction(() => / of 7$/.test((document.getElementById('mapcount') || {}).textContent));
    await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.waitForSelector('.mapcard .mcol');
    lt.card = await pg.evaluate(() => { const c = document.querySelector('.mapcard'), els = [c.querySelector('.mi b'), ...c.querySelectorAll('.mi span')]; return { b: c.querySelector('.mi b').textContent, line: c.querySelector('.mi span').textContent, cut: els.filter(x => x.scrollWidth > x.clientWidth + 1).length, w: innerWidth }; });
  });
  ok(!!(lt.tile && lt.none) && lt.tile.ink < 400 && lt.tile.ring !== 'none' && lt.none.ink < 400 && lt.none.ring !== 'none' && /255, 255, 255/.test(lt.none.span), 'perch 13f: a near-white colour tile (no photo) has a hairline and a dark tick, in the list and on the job page, so it is never a blank gap on the white card', { tile: lt.tile, none: lt.none });
  ok(lt.dir5 === 0 && /destination=9%20Sample%20Ave%2C%20Dayton%2C%20OH/.test(lt.dir5b || '') && /destination=39\.7,-84\.17/.test(lt.dir2 || ''), 'perch 13f: a past job with no map point, no town and no zip has no Directions (the street and the state alone could pick the wrong town); with its town it has Directions to the address, and one with a point keeps them', { dir5: lt.dir5, dir5b: lt.dir5b, dir2: lt.dir2 });
  ok(!!lt.card && lt.card.w === 390 && lt.card.b === '12345 Sample Meadow Ridge Boulevard North' && /^Sample Heights Township · Jun 2026$/.test(lt.card.line) && lt.card.cut === 0, 'perch 13f: on a phone the map card wraps a long street and town instead of cutting them short', lt.card);
  await pg.close(); } catch (e) { ok(false, 'perch 13f: the tile, Directions and map card checks could not run on this build: ' + String(e).slice(0, 200)); }
ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
""")

assert NBSP not in g and CR not in g
save(GATE, g)

# ---------------------------------------------------------------------------------------------------------------
LOG = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
d = load(LOG)
nb0 = d.count(NBSP)
assert d.endswith("Script: patch_perch13e.py.\n")
d += """
### perch 13f: the review of perch 13e (5 Dec 2026)
- Admin details came back on a past job reached through its client page's Back arrow, including straight after Show a customer (13e had covered only the client's "See the finished job" return). Open client now ends the Past jobs list's reach: back through the client, the job has no button and the tap handler refuses, at a phone and at a computer.
- Photo dates: the strip captions and the Before and after labels (also inside Show a customer) printed the day the photo was taken, one line under a month-only Installed line. They now say the month and year, and windows the year, as plan piece 3 asks ("Before · month").
- Before and after could not open on any real past job, since perch 13: the load marks `same_view` on the Before or During photo only, never on the After, and the pairing wanted it on both. A pair is now the same-spot Before (or During) and the job's finished photo; Show a customer still needs both cleared for customers. The gate's sample rows had the shape the real file never has; a flagged fixture now carries the real one.
- "Not confirmed" also in the Colour sheets, the Colour chips and the map legend: "(not confirmed)" when every roof behind a colour was judged by eye, "(1 not confirmed)" when some were.
- Back looped for ever between a client and a second finished job of theirs (the client opened from one job, then its colour line opened the other). The client's Back now goes where the first job came from.
- The admin card shows the admin row's `note` (added to the columns read): the original date and where it came from (plan fix 3), the old Installs-app key (as saved: it is a key), and the rest of the note a line each. Dates inside order lists and inside an invoice reference read as dates; an intake-vent order saved as [date, order, what] stays one item with its date.
- The map no longer animates a view change: a chip or colour tapped while a zoom was still running had thrown inside the map library (seen with the real library in a scratch probe; the gate's stand-in library now records the options).
- A near-white colour tile gets a hairline and a dark tick; a past job with no map point, no town and no zip shows no Directions (the street and the state alone could pick the wrong town); the map card wraps a long street or town on a phone.
- Left for Theo or the data, not changed: whether the exact install day shows for the roofs that have one (plan fix 3 and question 4 say yes; the brief said no day), so no screen shows a day for now; publish the screens only after load pass 3 has written the photo paths (before it, every past job reads as having no finished photo); fill a town or zip for the rows with neither and no point; the colour hex for three gutter rows that have a colour name and none; the possible duplicate pair on Theo's short list.
- gate_perch1.mjs 231 -> 243 checks. Changed to the new behaviour: the build label, the photo captions and Before and after labels (month and year), and the Colour sheet's Driftwood line ("not confirmed"). On the build before this part the 12 new checks and those 5 report red without crashing. Script: patch_perch13f.py.
"""
assert CR not in d and d.count(NBSP) == nb0
save(LOG, d)
print('patched', IDX, len(s), 'chars;', GATE, len(g), 'chars;', LOG, len(d), 'chars')
