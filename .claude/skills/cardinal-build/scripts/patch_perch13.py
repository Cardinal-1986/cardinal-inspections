import io
# perch 13 (4 Dec 2026): Theo's seven "Installs" pieces from the deck, pages 16-17 ("yes to all").
#  1. Past jobs, read on first need and kept as their own list (never added to the clients).
#  2. Names and pay: an Admin details card for Theo and Joan only, fetched only when tapped.
#  3. Show a customer: finished roofs in a colour, nearest the client's house, street and photos only.
#  4. Before and after: a dark compare sheet with a slider.
#  5. Colour on the map: a Finished roofs chip, pins filled with the roof colour, a Colour filter.
#  6. To OK opens: jobs finished with no After photo (Ask crew, Add from library), past jobs without one.
#  7. Colour on a client: the roof colour and where it came from, with a link to the finished job.
# Run from the worktree root: python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch13.py
NBSP, CR = chr(0xA0), chr(13)
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)

IDX = 'perch/index.html'
s = load(IDX)
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)

sub("var PERCH_BUILD = 'perch 12 · 2026-12-04';", "var PERCH_BUILD = 'perch 13 · past jobs · 2026-12-04';")

sub("S.sdir = 0;   /* perch 12: the Clients table's sort direction; 0 = the column's natural way */\n",
    "S.sdir = 0;   /* perch 12: the Clients table's sort direction; 0 = the column's natural way */\n"
    "/* perch 13: the past jobs are read on first need, never at start-up, and kept here. S.padmin only decides whether\n"
    "   the Admin details button is drawn; the database decides who receives those rows. */\n"
    "S.past = null; S.pastErr = ''; S.oc = []; S.pastUrl = {}; S.padmin = false; S.ppriv = {}; S.ptrade = 'all'; S.pq = ''; S.pcol = '';\n"
    "S.ppid = null; S.pfrom = 'past'; S.mapCol = ''; S.okOpen = false; S.asked = {}; S.scCol = ''; S.scHome = null; S.scCols = [];\n")

sub("""  home: svg('<path d="M4 11.500 12 4l8 7.500V20h-5.500v-5.500h-5V20H4z"/>')\n};""",
    """  home: svg('<path d="M4 11.500 12 4l8 7.500V20h-5.500v-5.500h-5V20H4z"/>'),\n"""
    """  done: svg('<path d="M3.5 11.5 12 4.5l8.5 7"/><path d="M6 9.8V20h12V9.8"/><path d="m9.2 14.6 2 2 3.8-3.9"/>'),\n"""
    """  cmp: svg('<path d="M12 4v16"/><path d="M8 8.5 4.5 12 8 15.5M16 8.5l3.5 3.5-3.5 3.5"/>')\n};""")

# To OK needs to know which jobs already have a finished photo
sub("select('project_id,created_at,created_by,taken_by,source,shot_key,storage_path')",
    "select('project_id,created_at,created_by,taken_by,source,shot_key,stage_mark,storage_path')")
sub("      if(x.shot_key) m.shots[x.shot_key] = 1;\n",
    "      if(x.shot_key) m.shots[x.shot_key] = 1;\n"
    r"      if(x.stage_mark === 'after' || /\.finished/.test(x.shot_key || '')) m.after = true;   /* perch 13: a finished photo, for To OK */" "\n")
sub("  var m = S.meta[pid] || (S.meta[pid] = { n: 0, today: 0, shots: {} }); m.n = S.total;\n}",
    "  var m = S.meta[pid] || (S.meta[pid] = { n: 0, today: 0, shots: {} }); m.n = S.total;\n"
    r"  if(S.photos.some(function(x){ return x.stage_mark === 'after' || /\.finished/.test(x.shot_key || ''); })) m.after = true;" "\n}")

# 6. To OK opens: the bottom bar, the menu row and Home's button lose their Soon tag
sub("""    '<button class="tab soon" data-go="soon" data-what="To OK"' + (S.view === 'soon' && S.soon === 'To OK' ? ' aria-current="page"' : '') + '>' + ICON.ok + 'To OK</button>' +""",
    """    '<button class="tab" data-go="took"' + (S.view === 'took' ? ' aria-current="page"' : '') + '>' + ICON.ok + 'To OK</button>' +""")
sub("""    row(ICON.people, 'Clients', 'data-go="list"', S.clients.length, S.view !== 'recents' && S.view !== 'soon' && S.view !== 'map' && !(isDesk() && S.view === 'home')) +""",
    """    row(ICON.people, 'Clients', 'data-go="list"', S.clients.length, S.view !== 'recents' && S.view !== 'soon' && S.view !== 'map' && S.view !== 'past' && S.view !== 'pastjob' && S.view !== 'took' && !(isDesk() && S.view === 'home')) +""")
sub("""    row(ICON.ok, 'To OK', 'data-soon="1" aria-disabled="true"') +""",
    """    row(ICON.ok, 'To OK', 'data-go="took"', okCount() || null, S.view === 'took') +""")
# 1. Past jobs, under Show off
sub("""    '<div class="lab">Show off</div>' + row(ICON.star, 'Showcase', 'data-soon="1" aria-disabled="true"') +""",
    """    '<div class="lab">Show off</div>' + row(ICON.done, 'Past jobs', 'data-go="past"', S.past ? S.past.length : null, S.view === 'past' || S.view === 'pastjob') +\n"""
    """    row(ICON.star, 'Showcase', 'data-soon="1" aria-disabled="true"') +""")
sub("  if(!d){ d = document.createElement('aside'); d.className = 'drawer side'; d.id = 'side'; d.setAttribute('aria-label', 'Menu'); document.body.appendChild(d); wireMenu(d); }",
    "  if(!d){ d = document.createElement('aside'); d.className = 'drawer side'; d.id = 'side'; d.setAttribute('aria-label', 'Menu'); document.body.appendChild(d); wireMenu(d);\n"
    "    d.addEventListener('pointerenter', sidePast); d.addEventListener('focusin', sidePast); }   /* perch 13: the past-jobs count is read when the menu is first used */")
sub("  wireMenu(d);\n  (d.querySelector('.drow') || d.querySelector('.mrow')).focus();",
    "  wireMenu(d);\n  if(S.past == null && !S.pastErr) pastSoon();   /* perch 13: the Past jobs count, read when the menu opens */\n"
    "  (d.querySelector('.drow') || d.querySelector('.mrow')).focus();")
sub("""<button class="soon" data-soon="To OK" aria-disabled="true">' + ICON.ok + 'To OK</button>""",
    """<button data-go="took">' + ICON.ok + 'To OK</button>""")

# 3 + 7. Show a customer and the client's colour, in the status card (phone and computer)
sub("""'Job details</button></div></section>' +""",
    """'Job details</button></div>' + showBtnHtml(p, ev) + pastColourHtml(p) + '</section>' +""")
sub("""ICON.brief + 'Estimate</button></div></section>' +""",
    """ICON.brief + 'Estimate</button></div>' + showBtnHtml(p, ev) + pastColourHtml(p) + '</section>' +""")

# 6. an After photo added here takes the job off To OK
sub("  S.recents = null;\n  if(S.pid === pid){ await loadPhotos(pid);",
    r"  if(ok && (mark === 'after' || (shot && /\.finished/.test(shot)))){ var mm = S.meta[pid] || (S.meta[pid] = { n: 0, today: 0, shots: {} }); mm.after = true; }" "\n"
    "  S.recents = null;\n  if(S.pid === pid){ await loadPhotos(pid);")

# openClient can open with a filter on (To OK's Add from library opens with After on), and reads the past jobs for the colour line
sub("async function openClient(pid, thenCamera){\n  S.pid = pid; S.photos = []; S.total = 0; S.filt = 'all';",
    "async function openClient(pid, thenCamera, filt){\n  S.pid = pid; S.photos = []; S.total = 0; S.filt = MARKS[filt] ? filt : 'all';")
sub("  if(pid !== S.pid) return;\n  renderProfile(); window.scrollTo(0, 0);\n  if(thenCamera) openPick();\n}",
    "  if(pid !== S.pid) return;\n  renderProfile(); window.scrollTo(0, 0);\n  if(thenCamera) openPick();\n  pastLinkSoon(pid);\n}")

sub("  else if(where === 'signout'){ await sb.auth.signOut(); S.user = null; renderSignIn(); }",
    "  else if(where === 'past'){ if(!S.past) S.pastErr = ''; renderPast(); window.scrollTo(0, 0); }\n"
    "  else if(where === 'pastjob'){ renderPastJob(); window.scrollTo(0, 0); }\n"
    "  else if(where === 'took'){ S.pid = null; if(!S.past) S.pastErr = ''; renderToOk(); window.scrollTo(0, 0); }\n"
    "  else if(where === 'signout'){ await sb.auth.signOut(); S.user = null;\n"
    "    PASTGEN++; PASTP = null; S.past = null; S.pastErr = ''; S.padmin = false; S.ppriv = {}; S.pastUrl = {}; S.asked = {};   /* perch 13 */\n"
    "    renderSignIn(); }")

# 5. the map: a pin card for a finished roof
sub("  var el = document.getElementById('mapcard'); if(!el) return;\n  var p = S.clients.find(function(x){ return x.id === S.mapPick; });",
    "  var el = document.getElementById('mapcard'); if(!el) return;\n"
    "  if(String(S.mapPick || '').indexOf('past:') === 0){   /* perch 13: a finished roof. Street, town, month, colour; never a name */\n"
    "    var r = pastById(String(S.mapPick).slice(5)); if(!r){ el.innerHTML = ''; return; }\n"
    "    el.innerHTML = '<div class=\"card mapcard\"><i class=\"cd\" style=\"background:' + (pastHex(r) || NOHEX) + '\" aria-hidden=\"true\"></i><div class=\"mi\"><b>' + esc(r.street || 'Address not on record') + '</b><span>' + esc([r.city, monYr(r.install_date), colourName(r) || 'Colour not on record'].filter(Boolean).join(' · ')) + '</span></div>' +\n"
    "      '<a href=\"' + esc(pastDir(r)) + '\" target=\"_blank\" rel=\"noopener\" aria-label=\"Directions to ' + esc(r.street || 'this roof') + '\">' + ICON.nav + '</a><button class=\"go\" data-past=\"' + esc(r.id) + '\">Open</button></div>';\n"
    "    return;\n  }\n"
    "  var p = S.clients.find(function(x){ return x.id === S.mapPick; });")

sub("""function renderMap(){
  S.view = 'map'; var seq = ++MAPSEQ;
  if(PMAP){ try{ PMAP.remove(); }catch(e){} PMAP = null; } PMARK = {};
  var chip = function(k, label){ return '<button class="chip" data-mshow="' + k + '" aria-pressed="' + (S.mapShow === k) + '">' + label + '</button>'; };
  var leg = STEPS.map(function(n, i){ return '<span><i style="background:' + stageDot(i) + '"></i>' + n + '</span>'; }).join('');
  app.innerHTML = '<main class="wrap"><div class="top"><h1>Map</h1><span class="count" id="mapcount"></span></div>' +
    '<div class="chips">' + chip('active', 'Active jobs') + chip('sched', 'Scheduled and in progress') + chip('all', 'Everyone') + '</div>' +
    '<div id="pmap" aria-label="Map of clients"></div><div id="mapcard"></div><div class="mapleg">' + leg + '</div><p class="mapnote" id="mapnote" aria-live="polite"></p></main>' + tabbar();
  mapCard(); drawMap(seq);
}""",
"""function renderMap(){
  S.view = 'map'; var seq = ++MAPSEQ;
  if(PMAP){ try{ PMAP.remove(); }catch(e){} PMAP = null; } PMARK = {};
  var chip = function(k, label){ return '<button class="chip" data-mshow="' + k + '" aria-pressed="' + (S.mapShow === k) + '">' + label + '</button>'; };
  var done = S.mapShow === 'done';   /* perch 13: finished roofs, coloured by their roof */
  var leg = done ? mapLegHtml() : STEPS.map(function(n, i){ return '<span><i style="background:' + stageDot(i) + '"></i>' + n + '</span>'; }).join('');
  app.innerHTML = '<main class="wrap"><div class="top"><h1>Map</h1><span class="count" id="mapcount"></span></div>' +
    '<div class="chips">' + chip('active', 'Active jobs') + chip('sched', 'Scheduled and in progress') + chip('all', 'Everyone') + chip('done', 'Finished roofs') +
      (done ? '<button class="chip" id="mapColChip" aria-haspopup="dialog" aria-pressed="' + (!!S.mapCol) + '">' + (S.mapCol ? '<i class="cdot" style="background:' + colourHexOf(S.mapCol) + '"></i>' + esc(colourLabel(S.mapCol)) : 'Colour') + ICON.down + '</button>' : '') + '</div>' +
    '<div id="pmap" aria-label="' + (done ? 'Map of finished roofs' : 'Map of clients') + '"></div><div id="mapcard"></div><div class="mapleg" id="mapleg">' + leg + '</div><p class="mapnote" id="mapnote" aria-live="polite"></p></main>' + tabbar();
  var cb = app.querySelector('.chips'), on = cb && cb.querySelector('[aria-pressed="true"]');
  if(on && on.offsetLeft + on.offsetWidth > cb.clientWidth) cb.scrollLeft = on.offsetLeft - 16;
  mapCard(); drawMap(seq);
}""")
sub("  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(PMAP);\n  var list = mapClients(), pts = [], miss = [];",
    "  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(PMAP);\n"
    "  if(S.mapShow === 'done') return drawPast(seq, note);\n"
    "  var list = mapClients(), pts = [], miss = [];")

MAIN = r"""/* ---- perch 13 (4 Dec 2026): past jobs, names and pay for admins only, Show a customer, Before and after,
   colour on the map, To OK. Theo's "Installs" pieces (deck pages 16-17).
   Past jobs are the installs list (past_installs). They are read on first need, never at start-up, and stay their
   own list: nothing is added to the clients. The client name, crew, crew pay, invoice and supplier order live in a
   second table that the database sends only to Theo and Joan (past_installs_private); Perch asks for it only when
   an admin taps Admin details. Show a customer reads street, town, date, colour and the photos marked for
   customers, and nothing else. */
var PAST_COLS = 'id,source_key,trade,street,city,state,zip,lat,lng,install_date,product,colour,colour_hex,colour_source,units,gutter_ft,downspout_ft,photos,project_id';
var PRIV_COLS = 'client_name,crew,crew_pay,invoice_ref,invoice_date,squares,supplier_order';
var NOHEX = '#9AA0A6', OK_FROM = '2026-12-04', PASTP = null, PASTGEN = 0, CMPFROM = null, SCSEQ = 0, PADING = '';
var IMGERR = 'if(this.dataset.full&&this.src!==this.dataset.full){this.src=this.dataset.full}';
var PTRADES = { roof: 'Roof', siding: 'Siding', gutters: 'Gutters', windows: 'Windows' };
function loadPast(){
  if(S.past) return Promise.resolve(S.past);
  if(PASTP) return PASTP;
  var gen = PASTGEN;
  var pp = PASTP = (async function(){
    var r = await sb.from('past_installs').select(PAST_COLS).order('install_date', { ascending: false }).limit(2000);
    if(r.error) throw r.error;
    var oc = [];
    try{ var o = await sb.from('oc_colors').select('slug,name,hex').limit(1000); if(o && !o.error && Array.isArray(o.data)) oc = o.data; }catch(e){}
    if(gen !== PASTGEN) throw new Error('signed out');
    S.oc = oc;
    S.past = (r.data || []).slice().sort(function(a, b){ var x = a.install_date || '', y = b.install_date || ''; return x === y ? 0 : !x ? 1 : !y ? -1 : (x < y ? 1 : -1); });
    return S.past;
  })();
  pp.then(function(){ if(PASTP === pp) PASTP = null; }, function(){ if(PASTP === pp) PASTP = null; });
  return pp;
}
/* never rejects: on a failure S.pastErr says what happened, and the caller's then() runs either way */
function pastSoon(then){
  var gen = PASTGEN;
  return loadPast().then(function(){ if(gen !== PASTGEN) return; S.pastErr = ''; pastCountPaint(); if(then) then(); },
    function(e){ if(gen !== PASTGEN) return; S.pastErr = 'Could not load the past jobs' + (e && e.message ? ': ' + e.message : '.'); if(then) then(); });
}
function sidePast(){ if(S.past == null && !S.pastErr && !PASTP) pastSoon(); }
function pastCountPaint(){
  if(!S.past) return;
  [].forEach.call(document.querySelectorAll('.mrow[data-go="past"]'), function(b){ var n = b.querySelector('.n'); if(!n){ n = document.createElement('span'); n.className = 'n'; b.appendChild(n); } n.textContent = String(S.past.length); });
}
/* asked once after sign-in. A hint for drawing the Admin details button only: the database is what refuses the rows */
function askAdmin(){
  S.padmin = false;
  var gen = PASTGEN;
  try{
    var q = typeof sb.rpc === 'function' ? sb.rpc('is_perch_admin') : null;
    if(q && typeof q.then === 'function') q.then(function(r){ if(gen !== PASTGEN) return; S.padmin = !!(r && !r.error && r.data === true); if(S.padmin && S.view === 'pastjob') renderPastJob(); }, function(){});
  }catch(e){}
}
async function signPast(paths){
  var need = [];
  (paths || []).forEach(function(p){ if(!p || p in S.pastUrl) return; S.pastUrl[p] = ''; need.push(p); var t = thumbOf(p); if(t && !(t in S.pastUrl)){ S.pastUrl[t] = ''; need.push(t); } });
  for(var i = 0; i < need.length; i += 400){
    var part = need.slice(i, i + 400);
    try{
      var res = await sb.storage.from('photos').createSignedUrls(part, 3600);
      if(res && !res.error && Array.isArray(res.data)) res.data.forEach(function(d, k){ if(d && d.signedUrl && !d.error) S.pastUrl[d.path || part[k]] = d.signedUrl; });
    }catch(e){}
  }
}
function signThen(paths, then){ var need = (paths || []).filter(function(p){ return p && !(p in S.pastUrl); }); if(need.length) signPast(need).then(function(){ if(then) then(); }); }
function pastSrc(p){ return p ? (S.pastUrl[p] || '') : ''; }
function pastThumb(p){ return p ? (S.pastUrl[thumbOf(p)] || S.pastUrl[p] || '') : ''; }
function pastPhotos(r){
  if(!r) return [];
  if(r._ph) return r._ph;
  var a = r.photos; if(typeof a === 'string'){ try{ a = JSON.parse(a); }catch(e){ a = []; } }
  r._ph = (Array.isArray(a) ? a : []).map(function(x){ x = x || {}; return { label: String(x.label || x.kind || ''), path: String(x.path || x.storage_path || ''), taken_on: String(x.taken_on || x.date || ''), same_view: x.same_view === true, cust: x.cust === true }; });
  return r._ph;
}
function isAfterP(x){ return /^after$/i.test(x.label); }
function isBeforeP(x){ return /^before$/i.test(x.label); }
/* the finished photo: one marked for customers when there is one */
function pastAfter(r, custOnly){ var xs = pastPhotos(r).filter(function(x){ return isAfterP(x) && x.path && (!custOnly || x.cust); }); return xs.filter(function(x){ return x.cust; })[0] || xs[0] || null; }
/* a Before and an After shot from the same spot */
function pastPair(r, custOnly){ var xs = pastPhotos(r).filter(function(x){ return x.path && x.same_view && (!custOnly || x.cust); }); var b = xs.filter(isBeforeP)[0], a = xs.filter(isAfterP)[0]; return b && a ? { b: b, a: a } : null; }
function pastTrade(r){ var t = String(r.trade || '').toLowerCase(); return /roof/.test(t) ? 'roof' : /sid/.test(t) ? 'siding' : /gutter/.test(t) ? 'gutters' : /window/.test(t) ? 'windows' : t; }
function pastById(id){ return (S.past || []).filter(function(r){ return String(r.id) === String(id); })[0] || null; }
function pastForClient(pid){ return (S.past || []).filter(function(r){ return r.project_id != null && String(r.project_id) === String(pid); }).sort(function(a, b){ return (pastTrade(a) === 'roof' ? 0 : 1) - (pastTrade(b) === 'roof' ? 0 : 1); }); }
function ocOf(r){ var c = String(r.colour || '').trim(); if(!c) return null; var k = slug(c);
  return (S.oc || []).filter(function(o){ return o && (o.slug === c || slug(o.slug || '') === k || slug(o.name || '') === k); })[0] || null; }
function colourKey(r){ var o = ocOf(r); if(o) return o.slug ? slug(o.slug) : slug(o.name); var c = String(r.colour || '').trim(); return c ? slug(c) : '__none'; }
function colourName(r){ var o = ocOf(r); if(o && o.name) return String(o.name); var c = String(r.colour || '').trim(); if(!c) return '';
  return /[A-Z ]/.test(c) ? c : c.split(/[-_]+/).map(capFirst).join(' '); }
function pastHex(r){ var h = String(r.colour_hex || ((ocOf(r) || {}).hex) || '').trim(); return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h) ? h : ''; }
function capFirst(x){ x = String(x || ''); return x.charAt(0).toUpperCase() + x.slice(1); }
function srcWord(x){ return ({ 'supplier order': 'from the supplier order', supplier: 'from the supplier order', abc: 'from the supplier order', wrapper: 'read off the shingle wrapper', owner: 'from the office', office: 'from the office', visual: 'by eye from the photos' })[String(x || '').trim().toLowerCase()] || ''; }
function pday(x){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
function monYr(x){ var d = pday(x); return d ? d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : ''; }
function fmtLong(x){ var d = pday(x); return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''; }
function shortDay(x){ var d = pday(x); return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''; }
/* miles between two points ({lat, lon}); Show a customer measures from the client's house, not from the phone */
function distMi(a, b){ if(!a || !b) return null; var k = Math.PI / 180, la1 = +a.lat * k, la2 = +b.lat * k, dla = la2 - la1, dlo = (+b.lon - +a.lon) * k;
  var h = Math.sin(dla / 2) * Math.sin(dla / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dlo / 2) * Math.sin(dlo / 2); return 2 * 3958.8 * Math.asin(Math.min(1, Math.sqrt(h))); }
function pastDir(r){ return 'https://www.google.com/maps/dir/?api=1&destination=' + (geoOk(r.lat, r.lng) ? (+r.lat) + ',' + (+r.lng) : encodeURIComponent([r.street, r.city, [r.state, r.zip].filter(Boolean).join(' ')].filter(Boolean).join(', '))); }
function colourCounts(rows){
  var by = {}, out = [];
  rows.forEach(function(r){ var k = colourKey(r); if(!by[k]){ by[k] = { key: k, name: k === '__none' ? 'Colour not on record' : colourName(r), hex: k === '__none' ? NOHEX : (pastHex(r) || NOHEX), n: 0 }; out.push(by[k]); } by[k].n++; });
  return out.sort(function(a, b){ if((a.key === '__none') !== (b.key === '__none')) return a.key === '__none' ? 1 : -1; return b.n - a.n || String(a.name).localeCompare(String(b.name)); });
}
function colourLabel(k){ if(k === '__none') return 'Colour not on record'; var r = (S.past || []).filter(function(x){ return colourKey(x) === k; })[0]; return r ? colourName(r) : k; }
function colourHexOf(k){ if(k === '__none') return NOHEX; var r = (S.past || []).filter(function(x){ return colourKey(x) === k && pastHex(x); })[0]; return r ? pastHex(r) : NOHEX; }

/* 1. Past jobs: search by street or town, a trade chip, a colour sheet */
function pastRows(noColour){
  var q = String(S.pq || '').trim().toLowerCase();
  return (S.past || []).filter(function(r){
    if(S.ptrade !== 'all' && pastTrade(r) !== S.ptrade) return false;
    if(!noColour && S.pcol && colourKey(r) !== S.pcol) return false;
    return !q || [r.street, r.city, r.zip].join(' ').toLowerCase().indexOf(q) !== -1;
  });
}
function pastCount(){ if(!S.past) return ''; var n = pastRows().length; return n === S.past.length ? String(n) : n + ' of ' + S.past.length; }
function pastRowHtml(r){
  var a = pastAfter(r), th = a ? pastThumb(a.path) : '', full = a ? pastSrc(a.path) : '', hx = pastHex(r) || NOHEX, cn = colourName(r), tr = PTRADES[pastTrade(r)] || capFirst(r.trade || '');
  return '<button class="card prow" data-past="' + esc(r.id) + '"><span class="pth" style="background:' + hx + '">' + (th ? '<img src="' + esc(th) + '" data-full="' + esc(full) + '" onerror="' + IMGERR + '" alt="" loading="lazy">' : ICON.done) + '</span>' +
    '<span class="pmid"><b>' + esc(r.street || 'Address not on record') + '</b><small>' + esc([r.city, monYr(r.install_date)].filter(Boolean).join(' · ')) + '</small>' +
    '<span class="pcl">' + (cn ? '<i class="cdot" style="background:' + hx + '"></i>' + esc(cn) + ' · ' : '') + esc(tr) + '</span></span>' + ICON.chev + '</button>';
}
function pastListHtml(){
  if(S.past == null) return '<div class="empty">' + (S.pastErr ? esc(S.pastErr) : 'Loading past jobs…') + '</div>';
  if(!S.past.length) return '<div class="empty">No past jobs loaded yet.</div>';
  var r = pastRows(); if(!r.length) return '<div class="empty">No past jobs match. Clear the search or the filters.</div>';
  var desk = isDesk(), max = 200;
  return (desk ? '<div class="pgrid">' : '') + r.slice(0, max).map(pastRowHtml).join('') + (desk ? '</div>' : '') + (r.length > max ? '<div class="empty">Showing the first ' + max + '. Search to narrow it down.</div>' : '');
}
function pastListPaint(){
  var l = document.getElementById('plist'); if(!l) return;
  l.innerHTML = pastListHtml();
  var c = document.getElementById('pcount'); if(c) c.textContent = pastCount();
  if(S.past) signThen(pastRows().slice(0, 200).map(function(r){ var a = pastAfter(r); return a ? a.path : ''; }), function(){ if(S.view === 'past') pastListPaint(); });
}
function renderPast(){
  S.view = 'past';
  if(S.past == null && !S.pastErr) pastSoon(function(){ if(S.view === 'past') pastListPaint(); });
  var chip = function(k, label){ return '<button class="chip" data-ptrade="' + k + '" aria-pressed="' + (S.ptrade === k) + '">' + label + '</button>'; };
  app.innerHTML = '<main class="wrap past"><div class="top"><h1>Past jobs</h1><span class="count" id="pcount"></span></div>' +
    '<label class="search">' + ICON.search + '<input id="pq" type="search" placeholder="Street or town" aria-label="Search past jobs by street or town" autocomplete="off" value="' + esc(S.pq) + '"></label>' +
    '<div class="chips" role="group" aria-label="Which past jobs">' + chip('all', 'All') + chip('roof', 'Roof') + chip('siding', 'Siding') + chip('gutters', 'Gutters') + chip('windows', 'Windows') +
      '<button class="chip" id="pcolChip" aria-haspopup="dialog" aria-pressed="' + (!!S.pcol) + '">' + (S.pcol ? '<i class="cdot" style="background:' + colourHexOf(S.pcol) + '"></i>' + esc(colourLabel(S.pcol)) : 'Colour') + ICON.down + '</button></div>' +
    '<div id="plist"></div></main>' + tabbar();
  pastListPaint();
}
function openColourSheet(where){
  if(!S.past){ toast('Still loading the past jobs.'); return; }
  closeOver(); scrim();
  var map = where === 'map', cur = map ? S.mapCol : S.pcol;
  var rows = map ? S.past.filter(function(r){ return pastTrade(r) === 'roof' && geoOk(r.lat, r.lng); }) : pastRows(true);
  var el = document.createElement('section'); el.className = 'pick'; el.id = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Filter by colour');
  el.innerHTML = '<h3>Colour</h3><p>' + (map ? 'Show the finished roofs in one colour.' : 'Show the past jobs in one colour.') + '</p>' +
    '<button class="opt" data-pcol=""' + (cur ? '' : ' aria-current="true"') + '>All colours<span>' + rows.length + '</span></button>' +
    colourCounts(rows).map(function(c){ return '<button class="opt" data-pcol="' + esc(c.key) + '"' + (cur === c.key ? ' aria-current="true"' : '') + '><i class="cdot" style="background:' + c.hex + '"></i>' + esc(c.name) + '<span>' + c.n + '</span></button>'; }).join('');
  document.body.appendChild(el);
  el.addEventListener('click', function(e){ var t = e.target.closest('[data-pcol]'); if(!t) return; closeOver();
    if(map){ S.mapCol = t.dataset.pcol; S.mapPick = null; renderMap(); } else { S.pcol = t.dataset.pcol; renderPast(); } });
  (el.querySelector('[aria-current="true"]') || el.querySelector('.opt')).focus();
}

/* a past job (deck p17): the photos, Installed, the colour and where it came from, the trade's facts, Directions,
   Open client when its address matched a client, and for an admin a closed Admin details card */
function stripInner(r){
  var ps = pastPhotos(r).filter(function(x){ return x.path; });
  if(!ps.length) return '<div class="pnone" style="background:' + (pastHex(r) || NOHEX) + '">' + ICON.done + '<span>No photos for this job yet</span></div>';
  return ps.map(function(x){ var th = pastThumb(x.path), full = pastSrc(x.path);
    return '<figure><span class="pimg">' + (th ? '<img src="' + esc(th) + '" data-full="' + esc(full) + '" onerror="' + IMGERR + '" alt="' + esc((x.label || 'Job') + ' photo') + '" loading="lazy">' : '') + '</span>' +
      '<figcaption>' + esc([x.label || 'Photo', shortDay(x.taken_on)].filter(Boolean).join(' · ')) + '</figcaption></figure>'; }).join('');
}
function renderPastJob(){
  var r = pastById(S.ppid);
  S.view = 'pastjob';
  if(!r){
    if(S.past == null && !S.pastErr){ app.innerHTML = '<main class="wrap"><div class="empty">Loading…</div></main>' + tabbar(); pastSoon(function(){ if(S.view === 'pastjob') renderPastJob(); }); return; }
    return renderPast();
  }
  var tr = pastTrade(r), cn = colourName(r), hx = pastHex(r) || NOHEX, sw = srcWord(r.colour_source), back = S.pfrom || 'past';
  var row = function(k, v){ return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
  var addr = [r.street, r.city, [r.state, r.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  var facts = row('Installed', esc(r.install_date ? fmtLong(r.install_date) : 'Date not on record')) +
    row('Colour', cn ? '<span class="pcn"><i class="cdot" style="background:' + hx + '"></i>' + esc(cn) + '</span>' + (sw ? '<small>' + esc(capFirst(sw)) + '</small>' : '') : (tr === 'roof' ? 'Not on record' : '')) +
    row('Work', esc(PTRADES[tr] || capFirst(r.trade || ''))) + row('Product', esc(r.product || '')) +
    row('Gutters', r.gutter_ft ? esc(r.gutter_ft + ' ft') : '') + row('Downspouts', r.downspout_ft ? esc(r.downspout_ft + ' ft') : '') +
    row(tr === 'windows' ? 'Windows' : 'Units', r.units ? esc(String(r.units)) : '') + row('Address', esc(addr));
  var linked = r.project_id != null && S.clients.some(function(c){ return String(c.id) === String(r.project_id); });
  var pr = pastPair(r, false);
  var strip = '<div class="pstrip" id="pjstrip">' + stripInner(r) + '</div>' + (pr ? '<button class="dbtn pcmp" data-cmp="' + esc(r.id) + '">' + ICON.cmp + 'Before and after</button>' : '');
  var card = '<section class="card pfact" aria-label="Finished job"><h2>Finished job</h2><dl>' + facts + '</dl>' +
    '<div class="pbtns"><a class="dbtn solid" href="' + esc(pastDir(r)) + '" target="_blank" rel="noopener">' + ICON.nav + 'Directions</a>' +
      (linked ? '<button class="dbtn" data-pclient="' + esc(r.project_id) + '">' + ICON.people + 'Open client</button>' : '') + '</div></section>' +
    (S.padmin ? '<button class="padm" id="padBtn" aria-expanded="false" aria-controls="padBox">' + ICON.lock + 'Admin details<small>Theo and Joan only</small></button><div class="padbox" id="padBox" hidden></div>' : '');
  app.innerHTML = '<main class="wrap pjob"><div class="top back"><button class="iconbtn" data-go="' + esc(back) + '" aria-label="Back">' + ICON.back + '</button><h1>' + esc(r.street || 'Address not on record') + '</h1></div>' +
    '<p class="pjsub">' + esc([r.city, PTRADES[tr] || capFirst(r.trade || ''), monYr(r.install_date)].filter(Boolean).join(' · ')) + '</p>' +
    (isDesk() ? '<div class="pjgrid"><div>' + strip + '</div><div>' + card + '</div></div>' : strip + card) + '</main>' + tabbar();
  signThen(pastPhotos(r).map(function(x){ return x.path; }), function(){ if(S.view === 'pastjob' && S.ppid === r.id){ var st = document.getElementById('pjstrip'); if(st) st.innerHTML = stripInner(r); } });
}
/* 2. Admin details: asked for only when an admin taps, never before, and never opened by itself */
async function togglePad(btn){
  var box = document.getElementById('padBox'), id = S.ppid; if(!box || !S.padmin || !id) return;
  if(btn.getAttribute('aria-expanded') === 'true'){ btn.setAttribute('aria-expanded', 'false'); box.hidden = true; return; }
  btn.setAttribute('aria-expanded', 'true'); box.hidden = false;
  if(id in S.ppriv){ box.innerHTML = padHtml(S.ppriv[id]); return; }
  box.innerHTML = '<p>Loading…</p>';
  if(PADING === id) return;
  PADING = id;
  var r; try{ r = await sb.from('past_installs_private').select(PRIV_COLS).eq('install_id', id).limit(1); }catch(e){ r = { error: e }; }
  PADING = '';
  if(r && !r.error) S.ppriv[id] = (r.data || [])[0] || null;
  var bx = document.getElementById('padBox'), bt = document.getElementById('padBtn');
  if(S.ppid !== id || !bx || !bt || bt.getAttribute('aria-expanded') !== 'true') return;
  bx.innerHTML = (r && !r.error) ? padHtml(S.ppriv[id]) : '<p>Could not load the admin details. Try again.</p>';
}
function money2(v){ var n = Number(v); return isNaN(n) ? String(v) : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function padHtml(x){
  var head = '<h3>' + ICON.lock + 'Admin only<span class="tag">Theo, Joan</span></h3>';
  if(!x) return head + '<p>No admin details on record for this job.</p>';
  var row = function(k, v){ return v != null && v !== '' ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; };
  var so = x.supplier_order; if(typeof so === 'string'){ try{ so = JSON.parse(so); }catch(e){ so = { text: so }; } } if(Array.isArray(so)) so = so[0]; so = so || {};
  var sot = [so.date ? (fmtLong(so.date) || String(so.date)) : '', so.bundles != null ? so.bundles + ' bundles' : '', so.text ? String(so.text) : ''].filter(Boolean).join(' · ');
  return head + '<dl>' + row('Client', x.client_name) + row('Crew', x.crew) + row('Crew paid', x.crew_pay != null && x.crew_pay !== '' ? money2(x.crew_pay) : '') +
    row('Invoice', [x.invoice_ref, x.invoice_date ? fmtLong(x.invoice_date) : ''].filter(Boolean).join(' · ')) + row('Squares', x.squares != null ? String(x.squares) : '') + row('Supplier order', sot) + '</dl>' +
    '<p>Reps, crews and customers never see this card. The database sends it only to Theo and Joan.</p>';
}

/* 4. Before and after: two photos from the same spot, the top one clipped by a slider (arrow keys work), Esc closes */
function openCompare(b, a, opener){
  closeCompare(); CMPFROM = opener || document.activeElement;
  var el = document.createElement('section'); el.className = 'sheet cmp'; el.id = 'cmp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Before and after');
  var lb = 'Before' + (shortDay(b.taken_on) ? ' · ' + shortDay(b.taken_on) : ''), la = 'After' + (shortDay(a.taken_on) ? ' · ' + shortDay(a.taken_on) : '');
  el.innerHTML = '<div class="shead"><button class="iconbtn" id="cmpX" aria-label="Close">' + ICON.x + '</button><b>Before ↔ After</b><span style="width:44px"></span></div>' +
    '<div class="cmpwrap"><div class="cmpbox" id="cmpBox"><img class="cmpa" src="' + esc(pastSrc(a.path)) + '" alt="After"><img class="cmpb" id="cmpB" src="' + esc(pastSrc(b.path)) + '" alt="Before" style="clip-path:inset(0 50% 0 0)">' +
      '<span class="cmpline" id="cmpLine" style="left:50%"></span><span class="cmpl l">' + esc(lb) + '</span><span class="cmpl r">' + esc(la) + '</span></div></div>' +
    '<div class="cmpctl"><input type="range" id="cmpR" min="0" max="100" step="1" value="50" aria-label="Before and after: drag or use the arrow keys"></div>';
  document.body.appendChild(el);
  var rg = document.getElementById('cmpR'), box = document.getElementById('cmpBox'), drag = false;
  var set = function(){ var v = Math.max(0, Math.min(100, +rg.value || 0)); document.getElementById('cmpB').style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)'; document.getElementById('cmpLine').style.left = v + '%'; rg.setAttribute('aria-valuetext', v + '% before'); };
  var at = function(e){ var r = box.getBoundingClientRect(); if(!r.width) return; rg.value = String(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 100)); set(); };
  rg.addEventListener('input', set);
  box.addEventListener('pointerdown', function(e){ drag = true; try{ box.setPointerCapture(e.pointerId); }catch(_e){} at(e); });
  box.addEventListener('pointermove', function(e){ if(drag) at(e); });
  box.addEventListener('pointerup', function(){ drag = false; }); box.addEventListener('pointercancel', function(){ drag = false; });
  document.getElementById('cmpX').onclick = closeCompare;
  set(); rg.focus();
}
function closeCompare(){
  var c = document.getElementById('cmp'); if(!c) return;
  var f = CMPFROM; CMPFROM = null; c.remove();
  if(f && document.body.contains(f)) try{ f.focus(); }catch(e){}
}

/* 5. the map's finished roofs: every past roof with a location, filled with its colour; grey when it is not on record */
function mapRoofs(){ return (S.past || []).filter(function(r){ return pastTrade(r) === 'roof' && (!S.mapCol || colourKey(r) === S.mapCol); }); }
function mapLegHtml(){
  if(S.past == null) return '<span>' + (S.pastErr ? esc(S.pastErr) : 'Loading the finished roofs…') + '</span>';
  return colourCounts(S.past.filter(function(r){ return pastTrade(r) === 'roof' && geoOk(r.lat, r.lng); })).filter(function(c){ return c.key !== '__none'; })
    .map(function(c){ return '<span><i class="cd" style="background:' + c.hex + '"></i>' + esc(c.name) + '</span>'; }).join('') +
    '<span><i class="cd" style="background:' + NOHEX + '"></i>Colour not on record</span>';
}
async function drawPast(seq, note){
  var L = window.L, map = PMAP;
  if(S.past == null){ note('Loading the finished roofs…'); await pastSoon(); }
  if(seq !== MAPSEQ || S.view !== 'map' || PMAP !== map) return;
  var lg = document.getElementById('mapleg'); if(lg) lg.innerHTML = mapLegHtml();
  if(S.past == null){ note('The finished roofs could not load. Check the connection and open Map again.'); return; }
  var list = mapRoofs(), pts = [];
  list.forEach(function(r){
    if(!geoOk(r.lat, r.lng)) return;
    var ll = [+r.lat, +r.lng];
    L.circleMarker(ll, { radius: 9, color: '#1E2328', weight: 1.5, fillColor: pastHex(r) || NOHEX, fillOpacity: 1, interactive: false }).addTo(map);
    /* a clear 44px circle over the 18px pin takes the tap */
    L.circleMarker(ll, { radius: 22, stroke: false, fill: true, fillColor: '#000000', fillOpacity: 0, interactive: true }).addTo(map).on('click', function(){ S.mapPick = 'past:' + r.id; mapCard(); });
    pts.push(ll);
  });
  if(S.here && geoOk(S.here.lat, S.here.lng)) L.circleMarker([S.here.lat, S.here.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#2F6FB3', fillOpacity: 1 }).addTo(map);
  if(pts.length === 1) map.setView(pts[0], 14);
  else if(pts.length){ var la = pts.map(function(a){ return a[0]; }), lo = pts.map(function(a){ return a[1]; }); map.fitBounds([[Math.min.apply(null, la), Math.min.apply(null, lo)], [Math.max.apply(null, la), Math.max.apply(null, lo)]], { padding: [30, 30] }); }
  var c = document.getElementById('mapcount'); if(c) c.textContent = pts.length + ' of ' + list.length;
  var miss = list.length - pts.length;
  note(!list.length ? (S.mapCol ? 'No finished roof in this colour yet.' : 'No finished roofs loaded yet.') : miss ? miss + (miss === 1 ? ' finished roof has' : ' finished roofs have') + ' no map location yet.' : '');
}

/* 7. the colour of a client's finished job, from its past-jobs row; 3. Show a customer */
function showBtnHtml(p, ev){ return stepOf(p, ev) < 5 ? '<button class="showc" id="showBtn" aria-haspopup="dialog">' + ICON.pin + 'Show a customer</button>' : ''; }
function pastColourHtml(p){
  var r = pastForClient(p.id).filter(function(x){ return colourName(x); })[0];
  if(!r) return '<div id="pcolour"></div>';
  var sw = srcWord(r.colour_source), lab = pastTrade(r) === 'roof' ? 'Roof colour' : (PTRADES[pastTrade(r)] || 'Job') + ' colour';
  return '<div id="pcolour"><button class="pcolr" data-past="' + esc(r.id) + '"><i class="cdot" style="background:' + (pastHex(r) || NOHEX) + '"></i><span>' + lab + ': <b>' + esc(colourName(r)) + '</b>' + (sw ? ' · ' + esc(sw) : '') + '<small>See the finished job</small></span>' + ICON.chev + '</button></div>';
}
function pastLinkSoon(pid){
  if(S.past != null || S.pastErr) return;
  pastSoon(function(){
    if(pid !== S.pid || (S.view !== 'profile' && S.view !== 'gallery')) return;
    var p = S.clients.find(function(x){ return x.id === pid; }), el = document.getElementById('pcolour');
    if(p && el) el.outerHTML = pastColourHtml(p);
    paintChat();
  });
}
/* only roofs with a location and a finished photo marked for customers */
function scRoofs(){ return (S.past || []).filter(function(r){ return pastTrade(r) === 'roof' && geoOk(r.lat, r.lng) && pastAfter(r, true); }); }
function scColours(p){
  var c = colourCounts(scRoofs()).filter(function(x){ return x.key !== '__none'; });
  var mine = pastForClient(p.id).filter(function(r){ return colourName(r); })[0], mk = mine ? colourKey(mine) : '', at = -1;
  c.forEach(function(x, k){ if(x.key === mk) at = k; }); if(at > 0) c.unshift(c.splice(at, 1)[0]);
  return c;
}
async function openShowSheet(){
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p) return;
  closeOver(); scrim();
  var seq = ++SCSEQ; S.scCol = ''; S.scHome = null; S.scCols = [];
  var el = document.createElement('section'); el.className = 'pick scs'; el.id = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Show a customer');
  el.innerHTML = '<button class="xbtn" id="scX" aria-label="Close">' + ICON.x + '</button><h3>Show a customer</h3><p>Finished roofs near ' + esc(street(p) || 'this house') + ', closest first, to drive by.</p>' +
    '<div id="scbody"><div class="empty">Finding the finished roofs…</div></div><p class="scfoot">Street and photos only. No names, no prices.</p>';
  document.body.appendChild(el);
  el.addEventListener('click', function(e){ var t = e.target.closest('[data-sccol],#scX'); if(!t) return; if(t.id === 'scX') return closeOver();
    S.scCol = t.dataset.sccol; scPaint(); var n = el.querySelector('[data-sccol="' + S.scCol + '"]'); if(n) n.focus(); });
  document.getElementById('scX').focus();
  if(S.past == null) await pastSoon();
  var home = null; if(S.past){ home = geoCached(p); if(!home) home = await geoFind(p); }
  if(seq !== SCSEQ || document.getElementById('pick') !== el) return;
  if(!S.past){ document.getElementById('scbody').innerHTML = '<div class="empty">The finished roofs could not load. Check the connection and try again.</div>'; return; }
  S.scHome = home; S.scCols = scColours(p); S.scCol = S.scCols.length ? S.scCols[0].key : '';
  scPaint();
}
function scPaint(){
  var body = document.getElementById('scbody'); if(!body || !document.querySelector('#pick.scs')) return;
  if(!S.scHome){ body.innerHTML = '<div class="empty">This client’s house is not on the map yet (no address, or the address could not be found), so Perch cannot tell which finished roofs are closest.</div>'; return; }
  var cols = S.scCols || [];
  if(!cols.length){ body.innerHTML = '<div class="empty">No finished roof has a photo cleared for customers yet.</div>'; return; }
  var cur = cols.filter(function(c){ return c.key === S.scCol; })[0] || cols[0];
  var rows = scRoofs().filter(function(r){ return colourKey(r) === cur.key; }).map(function(r){ return { r: r, d: distMi(S.scHome, { lat: +r.lat, lon: +r.lng }) }; })
    .sort(function(a, b){ return a.d - b.d; }).slice(0, 12);
  body.innerHTML = '<div class="scchips" role="group" aria-label="Colour">' + cols.map(function(c){ return '<button class="chip" data-sccol="' + esc(c.key) + '" aria-pressed="' + (c.key === cur.key) + '"><i class="cdot" style="background:' + c.hex + '"></i>' + esc(c.name) + '</button>'; }).join('') + '</div>' +
    '<p class="sclab">' + esc(cur.name) + ' roofs, closest first</p>' + rows.map(scRowHtml).join('');
  signThen(rows.map(function(x){ var a = pastAfter(x.r, true); return a ? a.path : ''; }), function(){
    var f = document.activeElement, k = f && f.dataset ? f.dataset.sccol : null; scPaint();
    if(k != null){ var n = document.querySelector('[data-sccol="' + k + '"]'); if(n) n.focus(); } });
}
/* street, town, distance and month, the customer-cleared finished photo, Directions; never a name, never a price,
   and no way into the past-job page */
function scRowHtml(x){
  var r = x.r, a = pastAfter(r, true), th = a ? pastThumb(a.path) : '', full = a ? pastSrc(a.path) : '', pr = pastPair(r, true), mi = x.d < 10 ? x.d.toFixed(1) : String(Math.round(x.d));
  return '<div class="scrow"><span class="scth" style="background:' + (pastHex(r) || NOHEX) + '">' + (th ? '<img src="' + esc(th) + '" data-full="' + esc(full) + '" onerror="' + IMGERR + '" alt="">' : '') + '</span>' +
    '<span class="scmid"><b>' + esc(r.street || 'Street not on record') + '</b><small>' + esc(r.city || '') + '</small><small>' + esc([mi + ' mi', monYr(r.install_date)].filter(Boolean).join(' · ')) + '</small></span>' +
    (pr ? '<button class="sccmp" data-cmp="' + esc(r.id) + '" data-cust="1" aria-label="Compare before and after, ' + esc(r.street || 'this roof') + '">' + ICON.cmp + 'Compare</button>' : '') +
    '<a class="scdir" href="' + esc(pastDir(r)) + '" target="_blank" rel="noopener" aria-label="Directions to ' + esc(r.street || 'this roof') + '">' + ICON.nav + '</a></div>';
}

/* 6. To OK: jobs finished on or after the day it opened with no After photo, then the past jobs without one */
function doneIso(p){ var c = ck(p), xs = [c.t_Completed, c.t_Invoiced, c.t_Closed, c.stage_since];
  for(var i = 0; i < xs.length; i++){ if(xs[i] && !isNaN(new Date(xs[i]).getTime())) return String(xs[i]); } return ''; }
function okNeeds(){
  return S.clients.filter(function(p){
    if(offWord(p) || stepOf(p, S.evidence[p.id]) !== 5) return false;
    var d = doneIso(p); if(!d || localDay(new Date(d)) < OK_FROM) return false;
    return !(S.meta[p.id] && S.meta[p.id].after);
  });
}
function okCount(){ return okNeeds().length; }
function okRowHtml(p){
  var asked = !!S.asked[p.id], d = doneIso(p), w = d ? fmtDay(d) : '';
  if(w === 'Today' || w === 'Yesterday') w = w.toLowerCase();
  return '<div class="card okrow"><b>' + esc(p.name || 'No name') + '</b><small>' + esc(place(p) || 'No address yet') + '</small>' + (w ? '<small>Done ' + esc(w) + '</small>' : '') +
    '<div class="okbtns"><button class="okask" data-ask="' + esc(p.id) + '"' + (asked ? ' disabled' : '') + '>' + ICON.text + (asked ? 'Asked' : 'Ask crew') + '</button>' +
    '<button class="okadd" data-addlib="' + esc(p.id) + '">' + ICON.img + 'Add from library</button></div></div>';
}
function okPastRows(){ return (S.past || []).filter(function(r){ return !pastAfter(r); }); }
function okPastHtml(){
  if(S.past == null) return S.pastErr ? '<p class="oksub">' + esc(S.pastErr) + '</p>' : '<div class="card okmore" aria-busy="true">Past jobs without a finished photo · loading…</div>';
  var r = okPastRows();
  if(!r.length) return '<div class="card oknone">Every past job has a finished photo.</div>';
  return '<button class="card okmore" id="okPast" aria-expanded="' + S.okOpen + '" aria-controls="okplist">Past jobs without a finished photo · ' + r.length + ICON.down + '</button>' +
    (S.okOpen ? '<div id="okplist">' + r.slice(0, 200).map(pastRowHtml).join('') + (r.length > 200 ? '<div class="empty">Showing the first 200.</div>' : '') + '</div>' : '');
}
function okPastPaint(){ var x = document.getElementById('okpastsec'); if(x) x.innerHTML = okPastHtml(); }
function renderToOk(){
  S.view = 'took';
  if(S.past == null && !S.pastErr) pastSoon(function(){ if(S.view === 'took') okPastPaint(); });
  var need = okNeeds();
  var s1 = '<section aria-label="Needs a finished photo"><h2 class="okh">Needs a finished photo <span>' + need.length + '</span></h2>' +
    '<p class="oksub">Jobs finished since 4 Dec with no After photo. Ask the crew, or add one from your library.</p>' +
    (need.length ? need.map(okRowHtml).join('') : '<div class="card oknone">Every job finished since 4 Dec has an After photo.</div>') + '</section>';
  var s2 = '<section aria-label="Past jobs without a finished photo" id="okpastsec">' + okPastHtml() + '</section>';
  var later = '<p class="oklater">Spoken notes and AI guesses will land here later, for the office or the rep to OK before anyone else sees them.</p>';
  app.innerHTML = '<main class="wrap took"><div class="top"><h1>To OK</h1></div>' + (isDesk() ? '<div class="okgrid"><div>' + s1 + '</div><div>' + s2 + later + '</div></div>' : s1 + s2 + later) + '</main>' + tabbar();
}
/* Ask crew: one note in the job's chat, through the same insert as Send (the database stamps who) */
async function askCrew(pid, btn){
  if(S.asked[pid]) return;
  if(btn) btn.disabled = true;
  var r; try{ r = await sb.from('job_messages').insert({ project_id: pid, body: 'Needs a finished photo' }); }catch(e){ r = { error: e }; }
  if(r && r.error){ if(btn) btn.disabled = false; toast('Could not post to the job chat. Try again.'); return; }
  S.asked[pid] = 1; toast('Asked in the job chat: Needs a finished photo.');
  if(S.view === 'took'){ var y = window.scrollY; renderToOk(); window.scrollTo(0, y); }
}
/* perch 13's taps, wherever they are: the page, a sheet, or the computer's right-hand panel */
document.addEventListener('click', function(e){
  var t = e.target && e.target.closest ? e.target.closest('[data-past],[data-pclient],[data-cmp],[data-ask],[data-addlib],[data-ptrade],#pcolChip,#mapColChip,#showBtn,#padBtn,#okPast') : null;
  if(!t || !S.user) return;
  if(t.dataset.past){ S.pfrom = S.view === 'map' ? 'map' : S.view === 'took' ? 'took' : (S.view === 'profile' || S.view === 'gallery') ? 'profile' : 'past'; S.ppid = t.dataset.past; closeOver(); return go('pastjob'); }
  if(t.dataset.pclient){ var cid = t.dataset.pclient; if(S.pfrom === 'profile' && String(S.pid) === cid) return go('profile'); S.from = 'pastjob'; return openClient(cid); }
  if(t.dataset.cmp){ var r = pastById(t.dataset.cmp), pr = r ? pastPair(r, t.dataset.cust === '1') : null; if(!pr) return; signPast([pr.b.path, pr.a.path]).then(function(){ openCompare(pr.b, pr.a, t); }); return; }
  if(t.dataset.ask) return askCrew(t.dataset.ask, t);
  /* the file picker opens inside the tap (a phone refuses it later); the client opens beneath it with After on */
  if(t.dataset.addlib){ S.from = 'took'; openClient(t.dataset.addlib, false, 'after'); var li = document.getElementById('libIn'); if(li) li.click(); return; }
  if(t.dataset.ptrade){ S.ptrade = t.dataset.ptrade; return renderPast(); }
  if(t.id === 'pcolChip') return openColourSheet('past');
  if(t.id === 'mapColChip') return openColourSheet('map');
  if(t.id === 'showBtn') return openShowSheet();
  if(t.id === 'padBtn') return togglePad(t);
  if(t.id === 'okPast'){ S.okOpen = !S.okOpen; okPastPaint(); var b = document.getElementById('okPast'); if(b) b.focus(); return; }
});
"""
sub("/* perch 10: the job chat. Team notes per client (job_messages). Staff only: nothing here is ever shown",
    MAIN + "/* perch 10: the job chat. Team notes per client (job_messages). Staff only: nothing here is ever shown")

sub("app.addEventListener('input', function(e){\n  /* perch 12: the computer's top search bar.",
    "app.addEventListener('input', function(e){\n  if(e.target.id === 'pq'){ S.pq = e.target.value; pastListPaint(); return; }   /* perch 13: Past jobs search */\n"
    "  /* perch 12: the computer's top search bar.")
sub("  if(e.key === 'Escape' && document.getElementById('pick')){ e.preventDefault(); return closeOver(); }",
    "  if(e.key === 'Escape' && document.getElementById('cmp')){ e.preventDefault(); return closeCompare(); }   /* perch 13: Before and after first */\n"
    "  if(e.key === 'Escape' && document.getElementById('pick')){ e.preventDefault(); return closeOver(); }")
sub("  else if(v === 'recents') renderRecents(); else if(v === 'map') renderMap(); else if(v === 'soon') renderSoon();",
    "  else if(v === 'recents') renderRecents(); else if(v === 'map') renderMap(); else if(v === 'soon') renderSoon();\n"
    "  else if(v === 'past') renderPast(); else if(v === 'pastjob') renderPastJob(); else if(v === 'took') renderToOk();")
sub("  try{ await loadClients(); }catch(e){ return renderSignIn('Could not load clients: ' + (e.message || e)); }",
    "  try{ await loadClients(); }catch(e){ return renderSignIn('Could not load clients: ' + (e.message || e)); }\n  askAdmin();")

CSS = r"""/* ---- perch 13 (4 Dec 2026): past jobs, Show a customer, Before and after, colour on the map, To OK ---- */
.cdot{flex:none;display:inline-block;width:12px;height:12px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(30,35,40,.28);vertical-align:-1px}
.chip .cdot{width:13px;height:13px}
.prow{display:flex;align-items:center;gap:12px;width:100%;min-height:78px;margin:0 0 8px;padding:8px 12px 8px 8px;text-align:left;color:var(--ink)}
.pth{flex:none;position:relative;width:76px;height:60px;border-radius:10px;overflow:hidden;display:grid;place-items:center;color:rgba(255,255,255,.85)}
.pth img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.pth svg{width:26px;height:26px;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}
.pmid{flex:1;min-width:0}
.prow b{display:block;font-weight:700;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.prow small{display:block;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pcl{display:flex;align-items:center;gap:6px;margin-top:3px;font-size:13px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden}
.prow > svg{flex:none;width:16px;height:16px;color:var(--muted)}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;max-width:1680px}
.pgrid .prow{flex-direction:column;align-items:stretch;gap:0;margin:0;padding:0;overflow:hidden;min-height:0}
.pgrid .pth{width:100%;height:auto;aspect-ratio:1.45;border-radius:0}
.pgrid .pth svg{width:34px;height:34px}
.pgrid .pmid{padding:10px 14px 12px}
.pgrid .prow > svg{display:none}
@media (hover:hover){ .pgrid .prow:hover b{text-decoration:underline} }
.pjsub{margin:-4px 0 12px 32px;color:var(--muted);font-size:14.5px}
.pstrip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:2px 16px 8px;scrollbar-width:none}
.pstrip::-webkit-scrollbar{display:none}
.pstrip figure{flex:none;width:78%;max-width:340px;margin:0;scroll-snap-align:start}
.pimg{display:block;position:relative;aspect-ratio:1.33;border-radius:12px;overflow:hidden;background:var(--wait)}
.pimg img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pstrip figcaption{margin:6px 2px 0;font-weight:600;font-size:13.5px;color:var(--ink)}
.pnone{flex:1;display:grid;place-items:center;gap:8px;min-height:150px;border-radius:12px;color:#fff;text-align:center;padding:16px}
.pnone svg{width:34px;height:34px;opacity:.85}
.pnone span{background:rgba(17,20,23,.78);border-radius:10px;padding:6px 12px;font-weight:600;font-size:14px}
.pcmp{width:100%;min-height:48px;margin:8px 0 0}
.pfact{padding:14px 16px 16px;margin:12px 0 0}
.pfact h2{font:700 16px var(--body);margin:0 0 10px}
.pfact dl,.padbox dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:14.5px}
.pfact dt,.padbox dt{color:var(--muted)}
.pfact dd,.padbox dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.pfact dd small{display:block;margin-top:1px;font-weight:500;font-size:13px;color:var(--muted)}
.pcn{display:inline-flex;align-items:center;gap:7px}
.pbtns{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}
.pbtns .dbtn{flex:1 1 150px;min-height:48px}
.padm{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;margin:12px 0 0;padding:0 14px;border:1px dashed #B5AD9F;border-radius:14px;background:var(--bg);color:var(--ink);font-weight:700;font-size:15px;text-align:left}
.padm svg{width:18px;height:18px}
.padm small{margin-left:auto;font-weight:600;font-size:13px;color:var(--muted)}
.padm[aria-expanded="true"]{border-style:solid}
.padbox{margin:8px 0 0;padding:14px 16px;border:1px solid var(--line);border-radius:14px;background:var(--card)}
.padbox h3{display:flex;align-items:center;gap:8px;font:700 15px var(--body);margin:0 0 10px}
.padbox h3 svg{width:16px;height:16px}
.padbox .tag{margin-left:auto;font:700 12px var(--body);background:var(--amber-bg);color:var(--amber-ink);border-radius:8px;padding:2px 8px}
.padbox p{margin:12px 0 0;color:var(--muted);font-size:13.5px}
.pjgrid{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:28px;align-items:start;max-width:1680px}
.pjgrid .pstrip{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;overflow:visible;margin:0;padding:0;scroll-snap-type:none}
.pjgrid .pstrip figure{width:auto;max-width:none}
.pjgrid .pnone{grid-column:1/-1}
.pjgrid .pfact{margin-top:0}
.pcolr{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;margin:12px 0 0;padding:6px 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg);text-align:left;color:var(--ink);font-size:14px}
.pcolr > span{flex:1;min-width:0}
.pcolr small{display:block;margin-top:1px;color:var(--muted);font-weight:600;font-size:13px}
.pcolr > svg{flex:none;width:16px;height:16px;color:var(--muted)}
.showc{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin:10px 0 0;border:0;border-radius:12px;background:var(--slate);color:#fff;font-weight:700;font-size:15px}
.showc svg{width:18px;height:18px}
.pick .xbtn{position:absolute;right:10px;top:10px;width:44px;height:44px;border:0;border-radius:12px;background:transparent;display:grid;place-items:center;color:var(--ink)}
.pick .xbtn svg{width:20px;height:20px}
.scs h3{padding-right:48px}
.scchips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 4px}
.pick .sclab{margin:12px 0 2px;font-weight:700;font-size:12.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.scrow{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.scth{flex:none;position:relative;width:76px;height:60px;border-radius:10px;overflow:hidden}
.scth img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.scmid{flex:1;min-width:0}
.scmid b{display:block;font-weight:700;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.scmid small{display:block;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sccmp{flex:none;display:inline-flex;align-items:center;gap:5px;min-width:48px;min-height:48px;padding:0 10px;border:1px solid var(--line);border-radius:14px;background:var(--card);font-weight:700;font-size:13px;color:var(--ink)}
.sccmp svg{width:18px;height:18px}
.scdir{flex:none;width:48px;height:48px;border-radius:50%;background:var(--slate);color:#fff;display:grid;place-items:center}
.scdir svg{width:20px;height:20px}
.pick .scfoot{margin:14px 0 0;font-weight:600;font-size:13.5px;color:var(--ink)}
.cmpwrap{flex:1;min-height:0;display:grid;place-items:center;padding:4px 10px}
.cmpbox{position:relative;width:min(100%,calc((100vh - 190px) * 4 / 3));aspect-ratio:4/3;max-height:100%;border-radius:10px;overflow:hidden;background:#1A1E22;touch-action:none;cursor:ew-resize}
.cmpbox img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;user-select:none;-webkit-user-drag:none;pointer-events:none}
.cmpline{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;box-shadow:0 0 6px rgba(0,0,0,.55);pointer-events:none}
.cmpl{position:absolute;bottom:12px;background:rgba(17,20,23,.84);color:#fff;border-radius:10px;padding:5px 10px;font-weight:600;font-size:13px;pointer-events:none}
.cmpl.l{left:12px}
.cmpl.r{right:12px}
.cmpctl{padding:10px 18px calc(16px + env(safe-area-inset-bottom,0px))}
.cmpctl input{display:block;width:100%;max-width:720px;height:44px;margin:0 auto;background:transparent;-webkit-appearance:none;appearance:none}
.cmpctl input::-webkit-slider-runnable-track{height:44px;border-radius:22px;background:rgba(255,255,255,.18)}
.cmpctl input::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:44px;height:44px;border-radius:50%;background:#fff;border:0;box-shadow:0 2px 8px rgba(0,0,0,.5)}
.cmpctl input::-moz-range-track{height:44px;border-radius:22px;background:rgba(255,255,255,.18)}
.cmpctl input::-moz-range-thumb{width:44px;height:44px;border-radius:50%;background:#fff;border:0}
.cmpctl input:focus-visible{outline:3px solid #8FB8E8;outline-offset:3px}
.okh{display:flex;align-items:center;gap:8px;font:700 17px var(--body);margin:8px 0 2px}
.okh span{font:700 13px var(--body);background:var(--amber-bg);color:var(--amber-ink);border-radius:10px;padding:2px 9px}
.oksub{margin:0 0 12px;color:var(--muted);font-size:14px}
.okrow{padding:12px 12px 12px 14px;margin:0 0 10px}
.okrow b{display:block;font-weight:700;font-size:16px}
.okrow small{display:block;color:var(--muted);font-size:13.5px}
.okbtns{display:flex;gap:8px;margin-top:10px}
.okbtns button{flex:1;min-height:46px;padding:0 10px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-weight:700;font-size:14px;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.okbtns svg{width:17px;height:17px}
.okbtns .okask{background:var(--slate);border-color:var(--slate);color:#fff}
.okbtns .okask:disabled{background:var(--bg);border-color:var(--line);color:var(--muted);cursor:default}
.oknone{padding:14px;color:var(--muted)}
.okmore{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;margin:18px 0 10px;padding:0 14px;font-weight:700;font-size:15px;text-align:left;color:var(--ink)}
.okmore svg{flex:none;width:18px;height:18px;margin-left:auto}
.okmore[aria-expanded="true"] svg{transform:rotate(180deg)}
.oklater{margin:18px 0 0;padding:14px 16px;border-radius:14px;background:var(--bg);color:var(--muted);font-size:14px}
.okgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:start;max-width:1500px}
.okgrid .okmore{margin-top:8px}
.mapcard a{flex:none;min-width:48px;min-height:48px;border:1px solid var(--line);border-radius:14px;background:var(--card);display:grid;place-items:center;color:var(--ink)}
.mapcard a svg{width:20px;height:20px}
.mapcard i.cd,.mapleg i.cd{box-shadow:inset 0 0 0 1px rgba(30,35,40,.28)}
"""
sub("  .toast{bottom:28px}\n}\n</style>", "  .toast{bottom:28px}\n}\n" + CSS + "</style>")

assert NBSP not in s and CR not in s, 'index.html: a no-break space or a CR crept in'
save(IDX, s)

# ---------------------------------------------------------------------------------------------------------------
GATE = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(GATE)
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:100]); g = g.replace(a, b)

gsub("  const calls = { inserts: [], uploads: [], removed: [], updates: [], selects: [] };\n",
     r"""  const calls = { inserts: [], uploads: [], removed: [], updates: [], selects: [], rpcs: [], signed: [] };
  /* perch 13: the past-jobs tables, sample streets only. pi1 is linked to d4; pi2 sits next to a1's house. */
  const who = () => location.search.indexOf('prod') !== -1 ? 'curtis@cardinalrenovations.net' : location.search.indexOf('wide') !== -1 ? 'theo@cardinalrenovations.net' : 'rep@cardinal.test';
  const PH = (id, label, d, sv, cust) => ({ label, path: 'past-installs/' + id + '/' + label.toLowerCase() + '.jpg', taken_on: d, same_view: sv, cust, companycam_photo_id: null });
  const past = [
    { id: 'pi1', source_key: 'roof:s1', trade: 'roof', street: '12 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.76, lng: -84.19, install_date: '2026-06-02', product: 'Owens Corning Duration', colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'supplier order', units: null, gutter_ft: null, downspout_ft: null, photos: [PH('pi1', 'Before', '2026-05-25', true, true), PH('pi1', 'During', '2026-05-26', false, false), PH('pi1', 'After', '2026-05-28', true, true)], project_id: 'd4' },
    { id: 'pi2', source_key: 'roof:s2', trade: 'roof', street: '40 Example Rd', city: 'Kettering', state: 'OH', zip: '45400', lat: 39.70, lng: -84.17, install_date: '2025-09-15', product: 'Owens Corning Duration', colour: 'Estate Gray', colour_hex: null, colour_source: 'supplier order', photos: [PH('pi2', 'After', '2025-09-16', false, true)], project_id: null },
    { id: 'pi3', source_key: 'roof:s3', trade: 'roof', street: '7 Test Ct', city: 'Troy', state: 'OH', zip: '45400', lat: 40.04, lng: -84.20, install_date: '2024-05-10', product: 'Owens Corning Oakridge', colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'owner', photos: [PH('pi3', 'After', '2024-05-11', false, false)], project_id: null },
    { id: 'pi4', source_key: 'roof:s4', trade: 'roof', street: '3 Mock Ln', city: 'Vandalia', state: 'OH', zip: '45400', lat: 39.89, lng: -84.20, install_date: '2025-07-01', product: 'Owens Corning Duration', colour: 'onyx-black', colour_hex: '#3A3E41', colour_source: 'wrapper', photos: [PH('pi4', 'After', '2025-07-02', false, true)], project_id: null },
    { id: 'pi5', source_key: 'roof:s5', trade: 'roof', street: '9 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: null, lng: null, install_date: '2025-04-01', product: 'Owens Corning Duration', colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'supplier order', photos: [PH('pi5', 'After', '2025-04-02', false, true)], project_id: null },
    { id: 'pi6', source_key: 'roof:s6', trade: 'roof', street: '15 Pattern Pl', city: 'Huber Heights', state: 'OH', zip: '45400', lat: 39.84, lng: -84.12, install_date: null, product: null, colour: null, colour_hex: null, colour_source: null, photos: [], project_id: null },
    { id: 'pi7', source_key: 'siding:s7', trade: 'siding', street: '22 Example Rd', city: 'Kettering', state: 'OH', zip: '45400', lat: 39.69, lng: -84.16, install_date: '2025-10-01', product: 'Sample siding', colour: null, colour_hex: null, colour_source: null, photos: [PH('pi7', 'After', '2025-10-02', false, false)], project_id: null },
    { id: 'pi8', source_key: 'gutters:s8', trade: 'gutters', street: '5 Demo Dr', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.75, lng: -84.20, install_date: '2025-11-01', product: 'Seamless, 6 in', colour: null, gutter_ft: 140, downspout_ft: 60, photos: [], project_id: null },
    { id: 'pi9', source_key: 'windows:s9', trade: 'windows', street: '8 Trial St', city: 'Troy', state: 'OH', zip: '45400', lat: 40.03, lng: -84.21, install_date: '2024-08-01', product: 'Sample windows', colour: null, units: 12, photos: [], project_id: null },
    { id: 'pi10', source_key: 'roof:s10', trade: 'roof', street: '30 Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.77, lng: -84.18, install_date: '2026-03-01', product: 'Owens Corning Duration', colour: 'driftwood', colour_hex: '#8A7B66', colour_source: 'visual', photos: [PH('pi10', 'Before', '2026-02-27', true, true), PH('pi10', 'After', '2026-03-02', true, true)], project_id: null }
  ];
  const oc = [{ slug: 'estate-gray', name: 'Estate Gray', hex: '#6B6E70' }, { slug: 'onyx-black', name: 'Onyx Black', hex: '#3A3E41' }, { slug: 'driftwood', name: 'Driftwood', hex: '#8A7B66' }, { slug: 'teak', name: 'Teak', hex: '#6E5A45' }];
  const priv = [{ install_id: 'pi1', client_name: 'Test Dogwood', crew: 'Sample Crew', crew_pay: 1000, invoice_ref: 'TEST-001', invoice_date: '2026-06-10', squares: 24.5, supplier_order: { date: '2026-05-27', bundles: 74 }, note: 'sample' }];
  /* three more finished jobs, only where a check asks for them: finished today with no After photo (To OK lists it),
     finished before 4 Dec (not listed), finished today with an After photo (not listed) */
  if (window.__more) {
    projects.push({ id: 'h8', name: 'Test Hazel', address: '8 Hazel Ct, Dayton, OH', street: '8 Hazel Ct', city: 'Dayton', phone: '', stage: 'Completed', checklist: JSON.stringify({ trades: ['Roofing'], t_Completed: new Date(now).toISOString() }), updated_at: iso(0.2) });
    projects.push({ id: 'i9', name: 'Test Ivy', address: '9 Ivy Pl, Dayton, OH', street: '9 Ivy Pl', city: 'Dayton', phone: '', stage: 'Completed', checklist: JSON.stringify({ t_Completed: '2026-11-20T15:00:00.000Z' }), updated_at: iso(0.3) });
    projects.push({ id: 'j10', name: 'Test Juniper', address: '10 Juniper Way, Dayton, OH', street: '10 Juniper Way', city: 'Dayton', phone: '', stage: 'Closed', checklist: JSON.stringify({ t_Closed: new Date(now).toISOString() }), updated_at: iso(0.4) });
    photos.push({ id: 'jx', project_id: 'j10', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(0.5), source: 'camera', taken_at: iso(0.5), stage_mark: 'after' });
  }
""")
gsub("        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });\n",
     "        if (name === 'past_installs') rows = past.map(r => Object.assign({}, r));\n"
     "        if (name === 'oc_colors') rows = oc.slice();\n"
     "        if (name === 'past_installs_private') rows = who() === 'theo@cardinalrenovations.net' ? priv.slice() : [];   /* the database's rule: admins only */\n"
     "        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });\n")
gsub("{ user: { email: location.search.indexOf('wide') !== -1 ? 'theo@cardinalrenovations.net' : 'rep@cardinal.test' } }",
     "{ user: { email: who() } }")
gsub("    from: table,\n    storage: { from: () => ({\n      createSignedUrls: () => Promise.resolve({ data: [], error: null }),\n",
     "    from: table,\n"
     "    rpc: (fn) => { calls.rpcs.push(fn); return Promise.resolve({ data: fn === 'is_perch_admin' ? who() === 'theo@cardinalrenovations.net' : null, error: null }); },\n"
     "    storage: { from: () => ({\n"
     r"      createSignedUrls: (paths) => { const ps = (paths || []).filter(p => /^past-installs\//.test(p)); calls.signed.push(...ps); return Promise.resolve({ data: ps.map(p => /-t\.jpg$/.test(p) ? { path: p, error: 'Object not found', signedUrl: null } : { path: p, signedUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + p }), error: null }); }," "\n")
gsub("""ok(await page.evaluate(() => { const b = document.querySelector('.tabbar [data-what="To OK"]'); return !!b && getComputedStyle(b, '::after').content === '"Soon"' && getComputedStyle(b).opacity === '1'; }), 'the bottom bar marks To OK "Soon", the same as the Home button (and it still opens the page that says what is coming)');""",
     """ok(await page.evaluate(() => { const b = document.querySelector('.tabbar [data-go="took"]'); return !!b && !b.classList.contains('soon') && !b.hasAttribute('aria-disabled') && getComputedStyle(b, '::after').content === 'none' && !document.querySelector('.tabbar [data-what="To OK"]'); }), 'perch 13: the bottom bar\\'s To OK is a real button now, with no Soon tag');""")
gsub("""=== 'Clients|Recents|Map|Checklists|To OK|Showcase|Cardinal app|Sign out', 'the menu lists Clients, Recents, Map, Checklists, To OK, Showcase, Sign out');""",
     """=== 'Clients|Recents|Map|Checklists|To OK|Past jobs|Showcase|Cardinal app|Sign out', 'the menu lists Clients, Recents, Map, Checklists, To OK, Past jobs, Showcase, Sign out');""")

CHECKS = r"""/* perch 13: past jobs, names and pay for admins only, Show a customer, Before and after, colour on the map, To OK */
const SEED13 = () => { try { localStorage.setItem('geo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lon: -84.171 })); } catch (e) {} };
const MORE = () => { window.__more = true; };
const FLOOR = (scope) => { const bad = [], tiny = [];
  document.querySelectorAll(scope).forEach(R => {
    R.querySelectorAll('button, a, input, select, textarea').forEach(b => { const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') return; if (r.height < 44 || r.width < 44) bad.push((b.id || b.className || b.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
    R.querySelectorAll('*').forEach(e => { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 11) tiny.push(e.className || e.tagName); }); });
  return { bad, tiny }; };
const P13 = pathToFileURL(file).href;
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13 phone: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(250);
  const b0 = await pg.evaluate(() => ({ past: window.__calls.selects.filter(x => /^past_installs/.test(x.table)).length, rpc: (window.__calls.rpcs || []).join(), padmin: window.Perch.state.padmin, build: window.Perch.build }));
  ok(b0.past === 0 && b0.rpc === 'is_perch_admin' && b0.padmin === false && b0.build === 'perch 13 · past jobs · 2026-12-04', 'perch 13: nothing from the past jobs is read at start-up; the admin question is asked once after sign-in, and a rep is not an admin', b0);
  const t0 = await pg.evaluate(() => { const tab = document.querySelector('.tabbar [data-go="took"]'), q = [...document.querySelectorAll('.quick button')].find(b => /To OK/.test(b.textContent));
    return { tab: !!tab && !tab.classList.contains('soon') && !tab.hasAttribute('aria-disabled') && getComputedStyle(tab, '::after').content === 'none', quick: !!q && !q.classList.contains('soon') && !q.hasAttribute('aria-disabled') && q.getAttribute('data-go') === 'took' }; });
  ok(t0.tab && t0.quick, 'To OK opens: no Soon tag on the bottom bar or on Home\'s To OK button', t0);
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer');
  await pg.waitForFunction(() => /^\d+$/.test(((document.querySelector('#drawer .mrow[data-go="past"] .n') || {}).textContent) || ''));
  const m0 = await pg.evaluate(() => { const lab = [...document.querySelectorAll('#drawer .lab')].find(x => x.textContent === 'Show off'), pj = document.querySelector('#drawer .mrow[data-go="past"]'), ok1 = [...document.querySelectorAll('#drawer .mrow')].find(b => /To OK/.test(b.textContent));
    return { n: pj.querySelector('.n').textContent, under: !!lab && !!(lab.compareDocumentPosition(pj) & Node.DOCUMENT_POSITION_FOLLOWING), okReal: !!ok1 && !ok1.classList.contains('soon') && ok1.getAttribute('data-go') === 'took', reads: window.__calls.selects.filter(x => x.table === 'past_installs').length }; });
  ok(m0.n === '10' && m0.under && m0.okReal && m0.reads === 1, 'perch 13: the menu has Past jobs under Show off with its count, read once when the menu opens; To OK is a real row', m0);
  await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow');
  await pg.waitForFunction(() => document.querySelectorAll('#plist .prow img').length === 7);
  const l0 = await pg.evaluate(() => { const r = [...document.querySelectorAll('#plist .prow')]; return { n: r.length, first: r[0].innerText.replace(/\s+/g, ' ').trim(), last: r[r.length - 1].dataset.past, tint: r.filter(x => !x.querySelector('img')).map(x => x.querySelector('.pth').getAttribute('style')), chips: [...document.querySelectorAll('[data-ptrade]')].map(b => b.textContent).join('|'), count: document.getElementById('pcount').textContent, clients: window.Perch.state.clients.length, wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(l0.n === 10 && l0.clients === 7 && l0.chips === 'All|Roof|Siding|Gutters|Windows' && l0.count === '10' && l0.wide, 'perch 13: Past jobs is its own list of every past job (none is added to the clients), with All, Roof, Siding, Gutters, Windows', l0);
  ok(/^12 Sample Ave/.test(l0.first) && /Dayton · Jun 2026/.test(l0.first) && /Estate Gray · Roof$/.test(l0.first) && l0.last === 'pi6', 'a row shows the street, town, month and year, colour and trade; newest first, a job with no date last', l0.first);
  ok(l0.tint.length === 3 && l0.tint.every(x => /^background:#[0-9A-Fa-f]{6}$/.test(x)), 'a past job with no finished photo shows a colour-tinted tile instead of a photo', l0.tint);
  await pg.fill('#pq', 'kettering'); const s1 = await pg.locator('#plist .prow').count();
  await pg.fill('#pq', 'sample ave'); const s2 = await pg.locator('#plist .prow').count(); const c2 = await pg.locator('#pcount').textContent();
  await pg.fill('#pq', '');
  ok(s1 === 2 && s2 === 3 && c2 === '3 of 10', 'search finds past jobs by town or street', { s1, s2, c2 });
  await pg.click('[data-ptrade="roof"]'); const s3 = await pg.locator('#plist .prow').count();
  await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol]');
  const sh0 = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-pcol]')].map(b => b.textContent.trim()));
  await pg.click('#pick [data-pcol="estate-gray"]'); await pg.waitForSelector('#pcolChip[aria-pressed="true"]');
  const s4 = await pg.locator('#plist .prow').count(), cl = await pg.locator('#pcolChip').innerText();
  ok(s3 === 7 && sh0.join('|') === 'All colours7|Estate Gray4|Driftwood1|Onyx Black1|Colour not on record1' && s4 === 4 && /Estate Gray/.test(cl), 'Roof narrows to roofs; the Colour sheet lists the colours present with counts, and picking one filters', { s3, sh0, s4, cl });
  await pg.click('#pcolChip'); await pg.click('#pick [data-pcol=""]'); await pg.click('[data-ptrade="all"]'); await pg.waitForFunction(() => document.querySelectorAll('#plist .prow').length === 10);
  const fl0 = await pg.evaluate(FLOOR, '#app');
  ok(fl0.bad.length === 0 && fl0.tiny.length === 0, 'on Past jobs every control is at least 44px and no text is under 11px', fl0);
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
  await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
  const j0 = await pg.evaluate(() => ({ h1: document.querySelector('.pjob h1').textContent, fact: document.querySelector('.pfact').innerText, cap: [...document.querySelectorAll('#pjstrip figcaption')].map(x => x.textContent).join('|'), dir: ((document.querySelector('.pfact a[href*="google.com/maps"]') || {}).href) || '', open: document.querySelectorAll('.pfact [data-pclient="d4"]').length, adm: document.querySelectorAll('#padBtn, #padBox').length, cmp: document.querySelectorAll('.pjob [data-cmp="pi1"]').length, priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length, text: document.body.innerText }));
  ok(j0.h1 === '12 Sample Ave' && /Installed\s+Jun 2, 2026/.test(j0.fact) && /Colour\s+Estate Gray\s+From the supplier order/.test(j0.fact) && j0.cap === 'Before · May 25|During · May 26|After · May 28', 'perch 13: a past job shows its photos, when it was installed, the colour and where the colour came from', j0);
  ok(/destination=39\.76,-84\.19/.test(j0.dir) && j0.open === 1 && j0.cmp === 1, 'it has Directions to the roof, Open client (its address matched a client), and Before and after', j0);
  ok(j0.adm === 0 && j0.priv === 0 && !/Test Dogwood|Sample Crew|\$/.test(j0.text), 'a rep sees no Admin details button and the private table is never asked; no name or money on the page', { adm: j0.adm, priv: j0.priv });
  const fl1 = await pg.evaluate(FLOOR, '#app');
  ok(fl1.bad.length === 0 && fl1.tiny.length === 0, 'on a past job every control is at least 44px and no text is under 11px', fl1);
  await pg.click('.pjob [data-cmp="pi1"]'); await pg.waitForSelector('#cmp #cmpR');
  const k0 = await pg.evaluate(() => ({ clip: document.getElementById('cmpB').style.clipPath, labels: [...document.querySelectorAll('#cmp .cmpl')].map(x => x.textContent).join('|'), h: Math.round(document.getElementById('cmpR').getBoundingClientRect().height), focus: document.activeElement && document.activeElement.id, bg: getComputedStyle(document.getElementById('cmp')).backgroundColor, srcs: [...document.querySelectorAll('#cmp img')].map(i => i.getAttribute('src').split('#')[1]).join('|') }));
  await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight');
  const k1 = await pg.evaluate(() => document.getElementById('cmpB').style.clipPath);
  const fl2 = await pg.evaluate(FLOOR, '#cmp');
  await pg.keyboard.press('Escape');
  const k2 = await pg.evaluate(() => ({ gone: !document.getElementById('cmp'), focus: document.activeElement && document.activeElement.getAttribute('data-cmp') }));
  ok(/inset\(0(px)? 50% 0(px)? 0(px)?\)/.test(k0.clip) && k0.labels === 'Before · May 25|After · May 28' && k0.h >= 44 && k0.focus === 'cmpR' && k0.bg === 'rgb(11, 13, 15)' && k0.srcs === 'past-installs/pi1/after.jpg|past-installs/pi1/before.jpg', 'perch 13: Before and after opens dark with the two photos stacked, the top one clipped at the middle, dated labels, and a slider at least 44px', k0);
  ok(/inset\(0(px)? 48% /.test(k1) && k2.gone && k2.focus === 'pi1' && fl2.bad.length === 0 && fl2.tiny.length === 0, 'the arrow keys move the line; Esc closes it and goes back to the button', { k1, k2, fl2 });
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
  await pg.click('.tabbar [data-go="home"]'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn');
  const q0 = await pg.evaluate(() => ({ trio: [...document.querySelectorAll('.trio button')].map(b => b.textContent.trim()).join('|'), inCard: !!document.querySelector('.status #showBtn'), h: Math.round(document.getElementById('showBtn').getBoundingClientRect().height) }));
  await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2);
  const q1 = await pg.evaluate(() => { const p = document.getElementById('pick'); return { chips: [...p.querySelectorAll('[data-sccol]')].map(b => b.textContent).join('|'), on: (p.querySelector('[data-sccol][aria-pressed="true"]') || {}).textContent, rows: [...p.querySelectorAll('.scrow b')].map(b => b.textContent).join('|'), line: [...p.querySelectorAll('.scrow')].map(r => r.querySelectorAll('small')[1].textContent), dir: [...p.querySelectorAll('.scdir')].map(a => { const b = a.getBoundingClientRect(); return { href: a.getAttribute('href'), w: Math.round(b.width), h: Math.round(b.height) }; }), cmp: [...p.querySelectorAll('[data-cmp]')].map(b => b.dataset.cmp + ':' + b.dataset.cust).join(), open: p.querySelectorAll('[data-past], #padBtn').length, foot: (p.querySelector('.scfoot') || {}).textContent, text: p.innerText, imgs: [...p.querySelectorAll('.scrow img')].map(i => i.getAttribute('src').split('#')[1]).join('|') }; });
  ok(q0.trio === 'Report|Estimate|Job details' && q0.inCard && q0.h >= 44, 'perch 13: a client not yet complete has Show a customer in the status card (the trio is unchanged)', q0);
  ok(q1.chips === 'Estate Gray|Driftwood|Onyx Black' && q1.on === 'Estate Gray' && q1.rows === '40 Example Rd|12 Sample Ave' && q1.line[0] === '0.1 mi · Sep 2025', 'Show a customer lists the roofs in a colour nearest the client\'s house (not the phone), with distance and month', q1);
  ok(q1.dir.length === 2 && q1.dir.every(d => d.w >= 48 && d.h >= 48) && /destination=39\.7,-84\.17$/.test(q1.dir[0].href) && q1.cmp === 'pi1:1', 'each row has a 48px Directions button to the roof, and Compare only where a before and after are cleared for customers', q1);
  ok(q1.open === 0 && q1.foot === 'Street and photos only. No names, no prices.' && !/Test |\$|Sample Crew/.test(q1.text) && q1.imgs === 'past-installs/pi2/after.jpg|past-installs/pi1/after.jpg', 'it shows street and photos cleared for customers only: no names, no prices, no way into the past-job page or the admin card', q1);
  const fl3 = await pg.evaluate(FLOOR, '#pick');
  await pg.click('#pick [data-cmp="pi1"]'); await pg.waitForSelector('#cmp');
  await pg.keyboard.press('Escape'); const q2 = await pg.evaluate(() => ({ cmp: !!document.getElementById('cmp'), pick: !!document.getElementById('pick') }));
  await pg.keyboard.press('Escape'); const q3 = await pg.evaluate(() => !!document.getElementById('pick'));
  ok(fl3.bad.length === 0 && fl3.tiny.length === 0 && !q2.cmp && q2.pick && !q3, 'Compare opens over the sheet; Esc closes the compare first, then the sheet; every control 44px or more', { fl3, q2, q3 });
  await pg.click('.top [data-back]'); await pg.waitForSelector('#home'); await pg.click('#seeAll'); await pg.waitForSelector('[data-pid="d4"]'); await pg.click('[data-pid="d4"]'); await pg.waitForSelector('#pcolour .pcolr');
  const c0 = await pg.evaluate(() => ({ t: document.querySelector('#pcolour .pcolr').innerText, show: document.querySelectorAll('#showBtn').length, inCard: !!document.querySelector('.status #pcolour'), h: Math.round(document.querySelector('.pcolr').getBoundingClientRect().height) }));
  ok(/^Roof colour: Estate Gray · from the supplier order/.test(c0.t) && c0.show === 0 && c0.inCard && c0.h >= 44, 'perch 13: a finished client shows its roof colour and where it came from, with a link to the finished job, and no Show a customer', c0);
  await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact'); const c1 = await pg.locator('.pjob h1').textContent();
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('.status'); const c3 = await pg.locator('h1').first().textContent();
  ok(c1 === '12 Sample Ave' && c3 === 'Test Dogwood', 'the link opens that finished job, and Back returns to the client', { c1, c3 });
  await pg.close(); } catch (e) { ok(false, 'perch 13 phone checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13 map: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L.maps === 1 && /not on the map/.test(document.getElementById('mapnote').textContent));
  const chips = await pg.locator('[data-mshow]').allInnerTexts();
  await pg.evaluate(() => { window.__L.markers = []; }); await pg.click('[data-mshow="done"]');
  await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '6 of 7');
  const d0 = await pg.evaluate(() => { const ms = window.__L.markers, vis = ms.filter(m => m.o.radius === 9), hit = ms.filter(m => m.o.radius >= 22);
    return { vis: vis.map(m => m.o.fillColor), visTap: vis.filter(m => m.o.interactive !== false || m.h.click).length, hit: hit.length, hitTap: hit.filter(m => m.h.click && m.o.interactive !== false).length, leg: document.getElementById('mapleg').innerText.replace(/\s+/g, ' '), chip: !!document.getElementById('mapColChip'), note: document.getElementById('mapnote').textContent, names: /Test /.test(document.getElementById('app').innerText) }; });
  ok(chips.join('|') === 'Active jobs|Scheduled and in progress|Everyone|Finished roofs' && d0.vis.length === 6 && d0.vis.includes('#9AA0A6') && d0.vis.includes('#3A3E41') && d0.vis.every(c => /^#[0-9A-Fa-f]{6}$/.test(c)) && !d0.names, 'perch 13: Finished roofs pins every past roof that has a location, filled with its colour (grey when the colour is not on record)', { chips, d0 });
  ok(d0.hit === 6 && d0.hitTap === 6 && d0.visTap === 0 && /Colour not on record/.test(d0.leg) && /Estate Gray/.test(d0.leg) && d0.chip && /^1 finished roof has no map location/.test(d0.note), 'each pin takes taps on a clear 44px circle; the legend lists the colours and Colour not on record; a roof with no location is counted in words', d0);
  await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.waitForSelector('.mapcard');
  const d1 = await pg.evaluate(() => { const c = document.querySelector('.mapcard'); return { b: c.querySelector('b').textContent, line: c.querySelector('.mi span').textContent, dir: (c.querySelector('a') || {}).href || '', open: (c.querySelector('[data-past]') || {}).textContent, small: [...c.querySelectorAll('button, a')].filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length, text: c.innerText }; });
  ok(d1.b === '12 Sample Ave' && d1.line === 'Dayton · Jun 2026 · Estate Gray' && /destination=39\.76,-84\.19/.test(d1.dir) && d1.open === 'Open' && d1.small === 0 && !/Test /.test(d1.text), 'a tap on a finished roof shows street, town, month, colour, Directions and Open, never a name', d1);
  await pg.click('#mapColChip'); await pg.waitForSelector('#pick [data-pcol]');
  await pg.evaluate(() => { window.__L.markers = []; }); await pg.click('#pick [data-pcol="onyx-black"]');
  await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '1 of 1');
  const d2 = await pg.evaluate(() => ({ vis: window.__L.markers.filter(m => m.o.radius === 9).map(m => m.o.fillColor), chip: document.getElementById('mapColChip').innerText, card: !!document.querySelector('.mapcard') }));
  ok(d2.vis.join() === '#3A3E41' && /Onyx Black/.test(d2.chip) && !d2.card, 'picking a colour keeps only the roofs in that colour', d2);
  await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22).fire('click')); await pg.waitForSelector('.mapcard [data-past]');
  await pg.click('.mapcard [data-past]'); await pg.waitForSelector('.pfact'); const d3 = await pg.locator('.pjob h1').textContent();
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#pmap');
  const d4 = await pg.evaluate(() => ({ view: window.Perch.state.view, show: window.Perch.state.mapShow }));
  await pg.click('[data-mshow="active"]'); await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '2 of 5');
  ok(d3 === '3 Mock Ln' && d4.view === 'map' && d4.show === 'done', 'Open goes to that past job and Back returns to the map; the old chips still work', { d3, d4 });
  await pg.close(); } catch (e) { ok(false, 'perch 13 map checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(MORE); await pg.addInitScript(FAKE); await pg.addInitScript(CLICKS); pg.on('pageerror', e => errs.push('p13 took: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('.took'); await pg.waitForSelector('#okPast');
  const o0 = await pg.evaluate(() => ({ rows: [...document.querySelectorAll('.okrow b')].map(b => b.textContent).join('|'), cnt: (document.querySelector('.okh span') || {}).textContent, cur: document.querySelector('.tabbar [data-go="took"]').getAttribute('aria-current'), later: /Spoken notes and AI guesses will land here later/.test(document.body.innerText), sec2: document.getElementById('okPast').textContent, exp: document.getElementById('okPast').getAttribute('aria-expanded'), listed: document.querySelectorAll('.took .prow').length, btns: [...document.querySelectorAll('.okrow button')].map(b => b.textContent.trim()).join('|'), line: (document.querySelector('.okrow small') || {}).textContent }));
  ok(o0.rows === 'Test Hazel' && o0.cnt === '1' && o0.cur === 'page' && o0.btns === 'Ask crew|Add from library' && /8 Hazel Ct, Dayton/.test(o0.line), 'perch 13: To OK lists the jobs finished since 4 Dec with no After photo (not one finished before, not one that has one), each with Ask crew and Add from library', o0);
  ok(/Past jobs without a finished photo · 3/.test(o0.sec2) && o0.exp === 'false' && o0.listed === 0 && o0.later, 'the past jobs without a finished photo are counted in a closed section, and a line says spoken notes and AI guesses come later', o0);
  const fl4 = await pg.evaluate(FLOOR, '#app');
  ok(fl4.bad.length === 0 && fl4.tiny.length === 0, 'on To OK every control is at least 44px and no text is under 11px', fl4);
  await pg.click('#okPast'); await pg.waitForSelector('.took .prow');
  const o1 = await pg.evaluate(() => ({ ids: [...document.querySelectorAll('.took .prow')].map(b => b.dataset.past).join(), exp: document.getElementById('okPast').getAttribute('aria-expanded') }));
  await pg.click('.took .prow[data-past="pi8"]'); await pg.waitForSelector('.pfact'); const o2 = await pg.evaluate(() => ({ h1: document.querySelector('.pjob h1').textContent, fact: document.querySelector('.pfact').innerText }));
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('.took');
  ok(o1.ids === 'pi8,pi9,pi6' && o1.exp === 'true' && o2.h1 === '5 Demo Dr' && /Gutters\s+140 ft/.test(o2.fact) && /Downspouts\s+60 ft/.test(o2.fact) && await pg.evaluate(() => window.Perch.state.view) === 'took', 'opened, its rows open the past job (with the trade facts), and Back returns to To OK', { o1, o2 });
  await pg.click('[data-ask="h8"]'); await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'job_messages')); await pg.waitForSelector('[data-ask="h8"][disabled]');
  const o3 = await pg.evaluate(() => ({ ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row), btn: document.querySelector('[data-ask="h8"]').textContent.trim() }));
  ok(o3.ins.length === 1 && o3.ins[0].project_id === 'h8' && o3.ins[0].body === 'Needs a finished photo' && Object.keys(o3.ins[0]).length === 2 && /Asked/.test(o3.btn), 'Ask crew posts "Needs a finished photo" to that job\'s chat once (the database stamps who)', o3);
  await pg.click('[data-addlib="h8"]'); await pg.waitForSelector('.status');
  const o4 = await pg.evaluate(() => ({ clicked: window.__clicked.slice(), pid: window.Perch.state.pid, filt: window.Perch.state.filt, mark: (document.getElementById('marking') || {}).textContent || '', on: (document.querySelector('[data-filt][aria-pressed="true"]') || {}).textContent }));
  await pg.setInputFiles('#libIn', { name: 'done.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'project_photos'));
  const o5 = await pg.evaluate(() => window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => ({ pid: i.row.project_id, mark: i.row.stage_mark, src: i.row.source })));
  await pg.click('.top [data-back]'); await pg.waitForSelector('.took');
  const o6 = await pg.evaluate(() => ({ rows: document.querySelectorAll('.okrow').length, none: (document.querySelector('.oknone') || {}).textContent || '' }));
  ok(o4.clicked.join() === 'libIn' && o4.pid === 'h8' && o4.filt === 'after' && /Marking as After/.test(o4.mark) && o4.on === 'After', 'Add from library opens that client with After on and the photo library straight away', o4);
  ok(o5.length === 1 && o5[0].pid === 'h8' && o5[0].mark === 'after' && o5[0].src === 'library' && o6.rows === 0 && /After photo/.test(o6.none), 'the photo is saved marked After, and back on To OK the job has left the list', { o5, o6 });
  await pg.close(); } catch (e) { ok(false, 'perch 13 To OK checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13 admin: ' + String(e)));
  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#side .drow'); await pg.waitForTimeout(200);
  const a0 = await pg.evaluate(() => ({ padmin: window.Perch.state.padmin, past: window.__calls.selects.filter(x => /^past_installs/.test(x.table)).length }));
  await pg.hover('#side .mrow[data-go="past"]'); await pg.waitForFunction(() => /^\d+$/.test(((document.querySelector('#side .mrow[data-go="past"] .n') || {}).textContent) || ''));
  await pg.click('#side .mrow[data-go="past"]'); await pg.waitForSelector('.pgrid .prow');
  const a1 = await pg.evaluate(() => { const c = [...document.querySelectorAll('.pgrid .prow')].map(b => b.getBoundingClientRect()); return { n: c.length, row1: c.filter(r => Math.abs(r.top - c[0].top) < 2).length, cur: !!document.querySelector('#side .mrow[data-go="past"][aria-current="page"]'), wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(a0.padmin === true && a0.past === 0 && a1.n === 10 && a1.row1 >= 4 && a1.cur && a1.wide, 'perch 13: at a computer Past jobs is a grid of cards, read when the side menu is first used; Theo is an admin', { a0, a1 });
  await pg.click('.pgrid .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  const a2 = await pg.evaluate(() => { const l = document.querySelector('.pjgrid > :first-child').getBoundingClientRect(), r = document.querySelector('.pjgrid > :last-child').getBoundingClientRect(); return { cols: r.left >= l.right, exp: document.getElementById('padBtn').getAttribute('aria-expanded'), hidden: document.getElementById('padBox').hidden, label: document.getElementById('padBtn').innerText.replace(/\s+/g, ' '), lock: !!document.querySelector('#padBtn svg'), priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }; });
  ok(a2.cols && a2.exp === 'false' && a2.hidden && /Admin details/.test(a2.label) && /Theo and Joan only/.test(a2.label) && a2.lock && a2.priv === 0, 'for an admin a past job has a closed Admin details button (lock, "Theo and Joan only"); nothing private is fetched until it is tapped', a2);
  await pg.click('#padBtn'); await pg.waitForFunction(() => /Test Dogwood/.test(document.getElementById('padBox').innerText));
  const a3 = await pg.evaluate(() => ({ box: document.getElementById('padBox').innerText, sel: window.__calls.selects.filter(x => x.table === 'past_installs_private').map(x => x.cols) }));
  ok(a3.sel.length === 1 && /Client\s+Test Dogwood/.test(a3.box) && /Crew\s+Sample Crew/.test(a3.box) && /Crew paid\s+\$1,000\.00/.test(a3.box) && /TEST-001/.test(a3.box) && /Squares\s+24\.5/.test(a3.box) && /May 27, 2026 · 74 bundles/.test(a3.box), 'a tap fetches the private row once and shows the client name, crew, crew paid, invoice, squares and the supplier order', a3);
  await pg.click('#padBtn'); await pg.click('#side .mrow[data-go="past"]'); await pg.click('.pgrid .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  const a4 = await pg.evaluate(() => ({ exp: document.getElementById('padBtn').getAttribute('aria-expanded'), hidden: document.getElementById('padBox').hidden, sel: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }));
  ok(a4.exp === 'false' && a4.hidden && a4.sel === 1, 'opened again it starts closed (it never opens by itself)', a4);
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat #showBtn');
  await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow');
  const a5 = await pg.evaluate(() => { const r = document.getElementById('pick').getBoundingClientRect(); return { mid: Math.round(r.left + r.width / 2 - innerWidth / 2), w: Math.round(r.width), past: document.querySelectorAll('#pick [data-past], #pick #padBtn').length, text: document.getElementById('pick').innerText, sel: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }; });
  await pg.keyboard.press('Escape');
  ok(Math.abs(a5.mid) <= 2 && a5.w <= 480 && a5.past === 0 && !/Test |Sample Crew|\$/.test(a5.text) && a5.sel === 1, 'at a computer Show a customer opens as a centred box from the right-hand panel, and an admin\'s names and pay are not reachable from it', a5);
  await pg.click('#side .mrow[data-go="took"]'); await pg.waitForSelector('.took');
  const a6 = await pg.evaluate(() => { const g = document.querySelector('.okgrid'); if (!g) return { none: true }; const k = [...g.children].map(c => c.getBoundingClientRect()); return { cols: k.length === 2 && k[1].left >= k[0].right, bar: document.querySelectorAll('.tabbar').length }; });
  ok(a6.cols && a6.bar === 0, 'at a computer To OK is two columns, with no bottom bar', a6);
  await pg.close(); } catch (e) { ok(false, 'perch 13 admin and computer checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13 prod: ' + String(e)));
  await pg.goto(P13 + '?prod'); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow'); await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pfact');
  const e0 = await pg.evaluate(() => ({ who: window.Perch.state.user.email, padmin: window.Perch.state.padmin, btn: document.querySelectorAll('#padBtn').length, priv: window.__calls.selects.filter(x => x.table === 'past_installs_private').length, cols: window.__calls.selects.filter(x => x.table === 'past_installs').map(x => x.cols).join('|') }));
  ok(/^curtis@/.test(e0.who) && e0.padmin === false && e0.btn === 0 && e0.priv === 0 && !/client_name|crew|invoice|squares|supplier_order|(^|,)rep(,|$)/.test(e0.cols) && /colour_hex/.test(e0.cols), 'production (who opens on Today) is still not an admin: no Admin details, the private table is never asked, and the past-jobs read names no private column', e0);
  await pg.close(); } catch (e) { ok(false, 'perch 13 production check could not run on this build: ' + String(e).slice(0, 200)); }
"""
gsub("ok(errs.length === 0, 'no page errors'", CHECKS + "ok(errs.length === 0, 'no page errors'")

assert NBSP not in g and CR not in g, 'gate: a no-break space or a CR crept in'
save(GATE, g)
print('patched', IDX, len(s), 'chars;', GATE, len(g), 'chars')
