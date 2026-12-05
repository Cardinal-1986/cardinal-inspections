import io
# perch 13, fourth part: the three reviews (4 Dec 2026). Sample values only: the repo is public.
#  - Show a customer: nothing else on the screen can be read while it is open (at a computer the side menu's client
#    names and the team chat had stayed readable behind a 45% grey layer). An opaque cover; the page, the side menu
#    and the chat are hidden until it closes. Its colour chips are one scrolling row, the colour picked kept in view.
#  - Past-job photo links: signed for an hour, so a link is used for 50 minutes and then signed again; a failed
#    request is tried again (after 30 seconds) instead of leaving the photo blank for the session; a path being
#    signed is waited on, so Before and after never opens with an empty photo, and it does not open at all once the
#    person has left the page.
#  - Admin details: a late reply after sign-out is dropped; on a phone the opened card is scrolled into view above the
#    bottom bar; the card no longer repeats its heading.
#  - Back from a client to the finished job it was opened from goes back to that job's own Back (no loop).
#  - To OK dates a job by when it was marked Completed (an invoiced or closed time is when the office moved it, not
#    when the roof was done; the import stamp is not a date). Rows are a line shorter; Ask crew carries the camera.
#  - The map: a tap goes to the roof nearest the finger; the tapped roof is ringed; pins sit on a white ring; the
#    card gives the colour its own line; the legend follows the colour filter.
#  - The Colour sheet marks the colour picked (tick and tint) and has a Close button.
#  - A past job leads with the finished photo (across the photo column at a computer).
#  - Compare on a phone shows a visible caption; the compare sheet is titled in words (the arrow was an emoji-class
#    character).
# Run from the worktree root: python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch13d.py
NBSP, CR = chr(0xA0), chr(13)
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

assert s.count("var PERCH_BUILD = 'perch 13 " + chr(0xB7) + " past jobs " + chr(0xB7) + " 2026-12-04';") == 1

# a tick for the colour picked
sub("""  cmp: svg('<path d="M12 4v16"/><path d="M8 8.5 4.5 12 8 15.5M16 8.5l3.5 3.5-3.5 3.5"/>')\n};""",
    """  cmp: svg('<path d="M12 4v16"/><path d="M8 8.5 4.5 12 8 15.5M16 8.5l3.5 3.5-3.5 3.5"/>'),\n  tick: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>')\n};""")

# closing any sheet takes the Show a customer cover off
sub("""['scrim', 'pick', 'drawer'].forEach(function(id){ var e = document.getElementById(id); if(e) e.remove(); }); }""",
    """['scrim', 'pick', 'drawer'].forEach(function(id){ var e = document.getElementById(id); if(e) e.remove(); }); document.body.classList.remove('scs-on'); }""")

# sign-out forgets the admin request in flight, the signing in flight and the ringed pin
sub("    PASTGEN++; PASTP = null; S.past = null;", "    PASTGEN++; PASTP = null; PADING = ''; PSIGN = {}; PSEL = null; S.past = null;")
sub("  if(PMAP){ try{ PMAP.remove(); }catch(e){} PMAP = null; } PMARK = {};", "  if(PMAP){ try{ PMAP.remove(); }catch(e){} PMAP = null; } PMARK = {}; PSEL = null;")

# the map card: the colour on its own line, never cut short
sub("""'</b><span>' + esc([r.city, monYr(r.install_date), colourName(r) || 'Colour not on record'].filter(Boolean).join(' · ')) + '</span></div>' +""",
    """'</b><span>' + esc([r.city, monYr(r.install_date)].filter(Boolean).join(' · ')) + '</span><span class="mcol">' + esc(colourName(r) || 'Colour not on record') + '</span></div>' +""")

# signed links: kept 50 minutes, failures retried, a path being signed waited on
cut("async function signPast(paths){", "function pastPhotos(r){", """/* the photos are private, so each link is signed for an hour: one is used for 50 minutes, then signed again. A photo
   that is not there (no thumbnail yet) is not asked for again for 50 minutes; a request that failed is tried again
   after 30 seconds, on the next paint. A path already being signed is waited on, never asked for twice. */
var SIGN_TTL = 3000000, SIGN_RETRY = 30000, PSIGN = {};
function urlFresh(p){ var x = p ? S.pastUrl[p] : null; if(!x || typeof x !== 'object') return false; var age = Date.now() - x.at; return age >= 0 && age < (x.u || x.miss ? SIGN_TTL : SIGN_RETRY); }
function signNeed(p){ return !!p && (!!PSIGN[p] || !urlFresh(p)); }
async function signPast(paths){
  var need = [], wait = [], gen = PASTGEN;
  (paths || []).forEach(function(p){ [p, thumbOf(p)].forEach(function(q){
    if(!q || need.indexOf(q) !== -1) return;
    if(PSIGN[q]){ if(wait.indexOf(PSIGN[q]) === -1) wait.push(PSIGN[q]); return; }
    if(!urlFresh(q)) need.push(q); }); });
  if(need.length){
    var run = (async function(){
      for(var i = 0; i < need.length; i += 400){
        var part = need.slice(i, i + 400), res = null;
        try{ res = await sb.storage.from('photos').createSignedUrls(part, 3600); }catch(e){ res = null; }
        if(gen !== PASTGEN) return;   /* signed out meanwhile: keep nothing */
        var at = Date.now(), got = {};
        if(res && !res.error && Array.isArray(res.data)) res.data.forEach(function(d, k){ var q = (d && d.path) || part[k]; if(!q) return; got[q] = 1;
          S.pastUrl[q] = d && d.signedUrl && !d.error ? { u: d.signedUrl, at: at } : { u: '', at: at, miss: true }; });
        part.forEach(function(q){ if(!got[q]) S.pastUrl[q] = { u: '', at: at }; });   /* the request failed: try again later */
      }
    })().catch(function(){});
    need.forEach(function(q){ PSIGN[q] = run; });
    run.then(function(){ need.forEach(function(q){ if(PSIGN[q] === run) delete PSIGN[q]; }); });
    wait.push(run);
  }
  if(wait.length) await Promise.all(wait);
}
function signThen(paths, then){ var ps = (paths || []).filter(Boolean); if(ps.some(function(p){ return signNeed(p) || signNeed(thumbOf(p)); })) signPast(ps).then(function(){ if(then) then(); }); }
function pastSrc(p){ var x = p ? S.pastUrl[p] : null; return x && x.u && urlFresh(p) ? x.u : ''; }
function pastThumb(p){ return p ? (pastSrc(thumbOf(p)) || pastSrc(p)) : ''; }
""")

# the Colour sheet: a Close button, and the colour picked carries a tick and a tint
sub("""  el.innerHTML = '<h3>Colour</h3><p>' + (map ?""", """  el.innerHTML = '<button class="xbtn" id="pcolX" aria-label="Close">' + ICON.x + '</button><h3>Colour</h3><p>' + (map ?""")
sub("""'>All colours<span>' + rows.length + '</span></button>' +""", """'>All colours<span>' + rows.length + '</span>' + (cur ? '' : ICON.tick) + '</button>' +""")
sub("""colourCounts(rows).map(function(c){ return '<button class="opt" data-pcol="' + esc(c.key) + '"' + (cur === c.key ? ' aria-current="true"' : '') + '><i class="cdot" style="background:' + c.hex + '"></i>' + esc(c.name) + '<span>' + c.n + '</span></button>'; }).join('');""",
    """colourCounts(rows).map(function(c){ var on = cur === c.key; return '<button class="opt" data-pcol="' + esc(c.key) + '"' + (on ? ' aria-current="true"' : '') + '><i class="cdot" style="background:' + c.hex + '"></i>' + esc(c.name) + '<span>' + c.n + '</span>' + (on ? ICON.tick : '') + '</button>'; }).join('');""")
sub("""  el.addEventListener('click', function(e){ var t = e.target.closest('[data-pcol]'); if(!t) return; closeOver();""",
    """  el.addEventListener('click', function(e){ if(e.target.closest('#pcolX')) return closeOver(); var t = e.target.closest('[data-pcol]'); if(!t) return; closeOver();""")

# a past job leads with the finished photo
sub("""  var ps = pastPhotos(r).filter(function(x){ return x.path; });\n  if(!ps.length) return '<div class="pnone\"""",
    """  var ps = pastPhotos(r).filter(function(x){ return x.path; });\n  ps = ps.filter(isAfterP).concat(ps.filter(function(x){ return !isAfterP(x); }));   /* the finished roof leads */\n  if(!ps.length) return '<div class="pnone\"""")

# Admin details: scrolled into view; a reply that lands after sign-out is dropped; no repeated heading
sub("  if(id in S.ppriv){ box.innerHTML = padHtml(S.ppriv[id]); return; }", "  if(id in S.ppriv){ box.innerHTML = padHtml(S.ppriv[id]); padShow(box); return; }")
sub("';\n  if(PADING === id) return;", "'; padShow(box);\n  if(PADING === id) return;")
sub("  PADING = id;\n  var r; try{ r = await sb.from('past_installs_private')", "  PADING = id;\n  var gen = PASTGEN;\n  var r; try{ r = await sb.from('past_installs_private')")
sub("  PADING = '';\n  if(r && !r.error) S.ppriv[id]", "  if(gen !== PASTGEN) return;   /* signed out while it loaded: the reply is dropped and nothing is kept */\n  PADING = '';\n  if(r && !r.error) S.ppriv[id]")
sub("""  bx.innerHTML = (r && !r.error) ? padHtml(S.ppriv[id]) : '<p>Could not load the admin details. Try again.</p>';\n}\n""",
    """  bx.innerHTML = (r && !r.error) ? padHtml(S.ppriv[id]) : '<p>Could not load the admin details. Try again.</p>';\n  padShow(bx);\n}\n"""
    """/* on a phone the card opens next to the bottom bar: bring it into view, so the tap visibly opened it */\nfunction padShow(box){ try{ box.scrollIntoView({ block: 'nearest' }); }catch(e){} }\n""")
sub("""  var head = '<h3>' + ICON.lock + 'Admin only<span class="tag">Theo, Joan</span></h3>';\n  if(!x) return head + '<p>No admin details on record for this job.</p>';""",
    """  if(!x) return '<p>No admin details on record for this job.</p>';   /* the Admin details button above is its heading */""")
sub("  return head + '<dl>' + row('Client', x.client_name)", "  return '<dl>' + row('Client', x.client_name)")

# the compare sheet's title in words (the arrow character has the emoji property)
sub("<b>Before " + chr(0x2194) + " After</b>", "<b>Before and after</b>")
assert chr(0x2194) not in s

# the legend follows the colour filter
cut("function mapLegHtml(){", "async function drawPast(seq, note){", """function mapLegHtml(){
  if(S.past == null) return '<span>' + (S.pastErr ? esc(S.pastErr) : 'Loading the finished roofs…') + '</span>';
  var cs = colourCounts(S.past.filter(function(r){ return pastTrade(r) === 'roof' && geoOk(r.lat, r.lng); })).filter(function(c){ return !S.mapCol || c.key === S.mapCol; });
  return cs.filter(function(c){ return c.key !== '__none'; }).map(function(c){ return '<span><i class="cd" style="background:' + c.hex + '"></i>' + esc(c.name) + '</span>'; }).join('') +
    (!S.mapCol || S.mapCol === '__none' ? '<span><i class="cd none" style="background:' + NOHEX + '"></i>Colour not on record</span>' : '');
}
""")

# the map's finished roofs: a white ring under each pin, a tap goes to the nearest roof, the tapped roof is ringed
cut("  var list = mapRoofs(), pts = [];\n", "  if(S.here && geoOk(S.here.lat, S.here.lng)) L.circleMarker([S.here.lat, S.here.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#2F6FB3', fillOpacity: 1 }).addTo(map);\n",
"""  var list = mapRoofs(), pts = [], shown = list.filter(function(r){ return geoOk(r.lat, r.lng); });
  /* the 44px tap circles of nearby roofs overlap: a tap goes to the roof nearest the finger, not the last one drawn */
  var nearest = function(e, r){
    try{
      if(!e || !e.latlng || typeof map.latLngToContainerPoint !== 'function') return r;
      var p0 = map.latLngToContainerPoint(e.latlng), best = r, bd = Infinity;
      shown.forEach(function(x){ var q = map.latLngToContainerPoint([+x.lat, +x.lng]), dx = q.x - p0.x, dy = q.y - p0.y, d = Math.sqrt(dx * dx + dy * dy); if(d < bd){ bd = d; best = x; } });
      return bd <= 22 ? best : r;
    }catch(_e){ return r; }
  };
  shown.forEach(function(r){
    var ll = [+r.lat, +r.lng];
    /* a white ring under the dark outline, so a dark shingle colour still stands out on the map */
    L.circleMarker(ll, { radius: 11, stroke: false, fill: true, fillColor: '#ffffff', fillOpacity: 1, interactive: false }).addTo(map);
    L.circleMarker(ll, { radius: 9, color: '#1E2328', weight: 1.5, dashArray: pastHex(r) ? null : '3 2', fillColor: pastHex(r) || NOHEX, fillOpacity: 1, interactive: false }).addTo(map);
    /* a clear 44px circle over the 18px pin takes the tap */
    L.circleMarker(ll, { radius: 22, stroke: false, fill: true, fillColor: '#000000', fillOpacity: 0, interactive: true }).addTo(map).on('click', function(e){ var x = nearest(e, r); S.mapPick = 'past:' + x.id; markPast(x); mapCard(); });
    pts.push(ll);
  });
  var sel = String(S.mapPick || '').indexOf('past:') === 0 ? pastById(String(S.mapPick).slice(5)) : null;
  if(sel && shown.indexOf(sel) !== -1) markPast(sel);
""")
sub("/* 7. the colour of a client's finished job, from its past-jobs row; 3. Show a customer */\n",
    """/* the tapped finished roof gets a dark ring around its pin */
var PSEL = null;
function markPast(r){
  if(PSEL){ try{ PSEL.remove(); }catch(e){} PSEL = null; }
  var L = window.L; if(!L || !PMAP || !r || !geoOk(r.lat, r.lng)) return;
  try{ PSEL = L.circleMarker([+r.lat, +r.lng], { radius: 14, color: '#1E2328', weight: 3, fill: false, interactive: false }).addTo(PMAP); }catch(e){ PSEL = null; }
}

/* 7. the colour of a client's finished job, from its past-jobs row; 3. Show a customer */
""")

# Show a customer: an opaque cover over everything else; one scrolling row of colour chips
sub("  closeOver(); scrim();\n  var seq = ++SCSEQ;",
    "  closeOver(); scrim(); document.body.classList.add('scs-on');   /* a prospect may be looking: nothing else on the screen shows */\n  var seq = ++SCSEQ;")
sub("""    '<p class="sclab">' + esc(cur.name) + ' roofs, closest first</p>' + rows.map(scRowHtml).join('');\n""",
    """    '<p class="sclab">' + esc(cur.name) + ' roofs, closest first</p>' + rows.map(scRowHtml).join('');\n"""
    """  var on = body.querySelector('[data-sccol][aria-pressed="true"]'), cb = on && on.parentNode;   /* the chips are one scrolling row: keep the one picked in view */\n"""
    """  if(cb){ var over = on.getBoundingClientRect().right - cb.getBoundingClientRect().right; if(over > 0) cb.scrollLeft += over + 16; }\n""")

# To OK: finished = marked Completed
cut("function doneIso(p){", "function okNeeds(){", """/* when the work was finished: the time the job was marked Completed. An invoiced or closed time says when the office
   moved it, not when the roof was done, so a job that went past Completed without that time has no finish date on
   record and is left out; the CRM's import stamp (the import day at noon) is not a date either. A job sitting at
   Completed with no completed time falls back to when it reached that stage. */
function doneIso(p){
  var c = ck(p), imp = typeof c.acculynx_import === 'string' && c.acculynx_import ? c.acculynx_import + 'T12:00:00' : '';
  var real = function(v){ return v && !(imp && String(v).indexOf(imp) === 0) && !isNaN(new Date(v).getTime()) ? String(v) : ''; };
  return real(c.t_Completed) || (p.stage === 'Completed' ? real(c.stage_since) : '');
}
""")
sub("""'</b><small>' + esc(place(p) || 'No address yet') + '</small>' + (w ? '<small>Done ' + esc(w) + '</small>' : '') +""",
    """'</b><small>' + esc([place(p) || 'No address yet', w ? 'Done ' + w : ''].filter(Boolean).join(' · ')) + '</small>' +""")
sub("""(asked ? ' disabled' : '') + '>' + ICON.text + (asked ? 'Asked' : 'Ask crew') + '</button>' +""",
    """(asked ? ' disabled' : '') + '>' + ICON.cam + (asked ? 'Asked' : 'Ask crew') + '</button>' +""")

# the taps: no Back loop between a client and its finished job; Before and after waits for its photos
sub("""  if(t.dataset.past){ S.pfrom = S.view === 'map' ? 'map' : S.view === 'took' ? 'took' : (S.view === 'profile' || S.view === 'gallery') ? 'profile' : 'past'; S.ppid = t.dataset.past; closeOver(); return go('pastjob'); }""",
    """  if(t.dataset.past){
    /* back to the job this client was opened from: that job keeps its own Back, so the two never loop */
    var again = (S.view === 'profile' || S.view === 'gallery') && S.from === 'pastjob' && String(S.ppid) === t.dataset.past;
    if(!again) S.pfrom = S.view === 'map' ? 'map' : S.view === 'took' ? 'took' : (S.view === 'profile' || S.view === 'gallery') ? 'profile' : 'past';
    S.ppid = t.dataset.past; closeOver(); return go('pastjob'); }""")
sub("""  if(t.dataset.cmp){ var r = pastById(t.dataset.cmp), pr = r ? pastPair(r, t.dataset.cust === '1') : null; if(!pr) return; signPast([pr.b.path, pr.a.path]).then(function(){ openCompare(pr.b, pr.a, t, r); }); return; }""",
    """  if(t.dataset.cmp){ var r = pastById(t.dataset.cmp), pr = r ? pastPair(r, t.dataset.cust === '1') : null, cv = S.view; if(!pr) return;
    /* waits for the two photo links (also any already being signed), and opens only if the person is still there */
    signPast([pr.b.path, pr.a.path]).then(function(){
      if(!document.body.contains(t) || S.view !== cv) return;
      if(!pastSrc(pr.b.path) || !pastSrc(pr.a.path)) return toast('Could not load these photos. Check the connection and try again.');
      openCompare(pr.b, pr.a, t, r); });
    return; }""")

# the styles
sub(""".padbox h3{display:flex;align-items:center;gap:8px;font:700 15px var(--body);margin:0 0 10px}
.padbox h3 svg{width:16px;height:16px}
.padbox .tag{margin-left:auto;font:700 12px var(--body);background:var(--amber-bg);color:var(--amber-ink);border-radius:8px;padding:2px 8px}
""", "")
sub("""@media (max-width:599px){
  .sccmp{width:48px;padding:0;justify-content:center;border-radius:50%}
  .sccmp .sclabel{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
}
</style>""", """@media (max-width:599px){
  /* Compare on a phone: the icon with a short caption under it, so it never reads as a second Directions button */
  .sccmp{width:58px;min-height:52px;padding:4px 0 3px;flex-direction:column;justify-content:center;gap:1px;border-radius:14px}
  .sccmp .sclabel{font-size:11px;line-height:1.15}
}
/* perch 13, the reviews (4 Dec 2026) */
body.scs-on #app,body.scs-on #side,body.scs-on #chat{visibility:hidden}
body.scs-on .scrim{background:var(--page)}
.scchips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -16px 4px;padding:2px 16px 6px}
.scchips::-webkit-scrollbar{display:none}
.scchips .chip{flex:none}
.padbox{scroll-margin:12px 0 96px}
.padbox > p:first-child{margin-top:0}
.pick .xbtn + h3{padding-right:48px}
.pick .opt[aria-current="true"]{background:var(--bg);font-weight:800}
.pick .opt > svg{flex:none;width:20px;height:20px;color:var(--slate)}
.pjgrid .pstrip figure:first-child{grid-column:1/-1}
.pjgrid .pcmp{width:auto;min-width:240px;padding:0 22px}
.mapcard .mi .mcol{color:var(--ink);font-weight:600}
</style>""")

assert NBSP not in s and CR not in s
save(IDX, s)

# ---------------------------------------------------------------------------------------------------------------
GATE = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(GATE)
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:110]); g = g.replace(a, b)

# FAKE: slow or failing link signing, a slow private table, a failing past-jobs read, more To OK cases, a linked client
gsub("calls.signed.push(...ps); return Promise.resolve({ data: ps.map(p =>",
     "calls.signed.push(...ps); if (window.__signFail) return Promise.resolve({ data: null, error: { message: 'offline' } }); return (window.__slowSign ? new Promise(r => setTimeout(r, window.__slowSign)) : Promise.resolve()).then(() => ({ data: ps.map(p =>")
gsub("'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + p }), error: null }); },",
     "'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + p }), error: null })); },")
gsub("        if (name === 'past_installs') rows = past.map(r => Object.assign({}, r));\n",
     "        if (name === 'past_installs' && window.__pastErr) return Promise.resolve({ data: null, error: { message: 'offline' } }).then(res);\n"
     "        if (name === 'past_installs') rows = past.map(r => Object.assign({}, r));\n")
gsub("        const slow = name === 'project_photos' && window.__slow && st.filters.some(([k, v]) => k === 'project_id' && v === window.__slow);\n"
     "        return (slow ? new Promise(r => setTimeout(r, 500)) : Promise.resolve())",
     "        const slow = (name === 'project_photos' && window.__slow && st.filters.some(([k, v]) => k === 'project_id' && v === window.__slow)) || (name === 'past_installs_private' && window.__slowPriv);\n"
     "        return (slow ? new Promise(r => setTimeout(r, name === 'past_installs_private' ? window.__slowPriv : 500)) : Promise.resolve())")
gsub("stage_mark: 'after' });\n  }\n",
     "stage_mark: 'after' });\n  }\n"
     "  /* perch 13 review: when a job counts as finished. k11 was closed today and m13 invoiced today, neither ever marked\n"
     "     Completed (no finish date on record); l12 has sat at Completed since today. */\n"
     "  if (window.__more2) {\n"
     "    projects.push({ id: 'k11', name: 'Test Kauri', address: '11 Kauri Ct, Dayton, OH', street: '11 Kauri Ct', city: 'Dayton', phone: '', stage: 'Closed', checklist: JSON.stringify({ t_Closed: new Date(now).toISOString() }), updated_at: iso(0.2) });\n"
     "    projects.push({ id: 'l12', name: 'Test Laurel', address: '12 Laurel Ln, Dayton, OH', street: '12 Laurel Ln', city: 'Dayton', phone: '', stage: 'Completed', checklist: JSON.stringify({ stage_since: new Date(now).toISOString() }), updated_at: iso(0.2) });\n"
     "    projects.push({ id: 'm13', name: 'Test Maple', address: '13 Maple St, Dayton, OH', street: '13 Maple St', city: 'Dayton', phone: '', stage: 'Invoiced', checklist: JSON.stringify({ t_Invoiced: new Date(now).toISOString() }), updated_at: iso(0.2) });\n"
     "  }\n"
     "  if (window.__mine) past.find(r => r.id === 'pi4').project_id = 'c3';   /* a client whose house was roofed before */\n")
# FAKE_L: screen points for the nearest-roof tap, and fire() passes the event on
gsub("remove() { rec.removed = (rec.removed || 0) + 1; }, on() { return m; } };",
     "remove() { rec.removed = (rec.removed || 0) + 1; }, on() { return m; }, latLngToContainerPoint(ll) { const a = Array.isArray(ll) ? ll : [ll.lat, ll.lng]; return { x: a[1] * 1000, y: -a[0] * 1000 }; } };")
gsub("fire(e) { mk.h[e] && mk.h[e](); } };", "fire(e, a) { mk.h[e] && mk.h[e](a); } };")

# helpers: is anything behind Show a customer readable; a wrapper that records a failure instead of throwing
gsub("  return { bad, tiny }; };\nconst P13 = pathToFileURL(file).href;\n",
     "  return { bad, tiny }; };\n"
     "const COVER = () => { const s = document.getElementById('scrim'), bg = s ? getComputedStyle(s).backgroundColor : '', nums = bg.replace(/[^0-9.,]/g, '').split(',').map(Number), alpha = !s ? 0 : nums.length === 4 ? nums[3] : 1;\n"
     "  const seen = [...document.body.querySelectorAll('*')].filter(e => !e.closest('#pick, #scrim, #cmp, #toast') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => e.textContent.trim().slice(0, 32));\n"
     "  return { alpha, bg, n: seen.length, seen: seen.slice(0, 8) }; };\n"
     "const T = async (what, fn) => { try { await fn(); } catch (e) { ok(false, what + ' (could not run on this build: ' + String(e).slice(0, 140) + ')'); } };\n"
     "const P13 = pathToFileURL(file).href;\n")

# phone: the Colour sheet marks the colour picked and has a Close
gsub("  await pg.click('#pcolChip'); await pg.click('#pick [data-pcol=\"\"]'); await pg.click('[data-ptrade=\"all\"]');",
     "  await T('the Colour sheet check', async () => {\n"
     "    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol]');\n"
     "    const cs0 = await pg.evaluate(() => { const cur = document.querySelector('#pick .opt[aria-current=\"true\"]'), other = document.querySelector('#pick .opt:not([aria-current=\"true\"])'), x = document.querySelector('#pick .xbtn'), xr = x ? x.getBoundingClientRect() : null;\n"
     "      return { cur: cur ? cur.dataset.pcol : null, tick: !!(cur && cur.querySelector('svg')), otherTick: !!(other && other.querySelector('svg')), differs: !!(cur && other) && (getComputedStyle(cur).backgroundColor !== getComputedStyle(other).backgroundColor), x: xr ? [Math.round(xr.width), Math.round(xr.height)] : null, xname: x ? x.getAttribute('aria-label') : '' }; });\n"
     "    const csf = await pg.evaluate(FLOOR, '#pick');\n"
     "    await pg.evaluate(() => { const x = document.querySelector('#pick .xbtn'); if (x) x.click(); });\n"
     "    const cs1 = await pg.evaluate(() => ({ pick: !!document.getElementById('pick'), col: window.Perch.state.pcol }));\n"
     "    if (cs1.pick) await pg.keyboard.press('Escape');\n"
     "    ok(cs0.cur === 'estate-gray' && cs0.tick && !cs0.otherTick && cs0.differs && cs0.x && cs0.x[0] >= 44 && cs0.x[1] >= 44 && cs0.xname === 'Close' && !cs1.pick && cs1.col === 'estate-gray' && csf.bad.length === 0 && csf.tiny.length === 0, 'perch 13 review: the Colour sheet marks the colour picked (a tick and a tint) and has a 44px Close that keeps the filter', { cs0, cs1, csf });\n"
     "  });\n"
     "  await pg.click('#pcolChip'); await pg.click('#pick [data-pcol=\"\"]'); await pg.click('[data-ptrade=\"all\"]');")
# phone: the finished photo leads
gsub("j0.cap === 'Before · May 25|During · May 26|After · May 28', 'perch 13: a past job shows its photos, when it was installed, the colour and where the colour came from', j0);",
     "j0.cap === 'After · May 28|Before · May 25|During · May 26', 'perch 13: a past job shows its photos (the finished one first), when it was installed, the colour and where the colour came from', j0);")
# phone: the compare title
gsub("knob: !!document.querySelector('#cmp #cmpKnob') }));",
     "knob: !!document.querySelector('#cmp #cmpKnob'), title: ((document.querySelector('#cmp .shead b') || {}).textContent || '') }));")
gsub("  ok(k0.cap === 'Estate GrayFrom the supplier order' && k0.knob, 'under the photos it names the colour and where the colour came from, and a round handle sits on the line', k0);\n",
     "  ok(k0.cap === 'Estate GrayFrom the supplier order' && k0.knob, 'under the photos it names the colour and where the colour came from, and a round handle sits on the line', k0);\n"
     "  ok(k0.title === 'Before and after' && !src.includes(String.fromCodePoint(0x2194)), 'perch 13 review: the compare sheet is titled \"Before and after\" in words (no arrow character, which some phones draw as an emoji)', k0.title);\n")
# phone: Compare carries a visible caption
gsub("  const q1b = await pg.evaluate(() => { const b = document.querySelector('#pick [data-cmp]'), r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), name: b.getAttribute('aria-label'), cut: [...document.querySelectorAll('#pick .scmid b')].filter(x => x.scrollWidth > x.clientWidth).map(x => x.textContent) }; });\n"
     "  ok(q1b.w >= 48 && q1b.w <= 52 && q1b.h >= 48 && /^Compare before and after/.test(q1b.name) && q1b.cut.length === 0, 'on a phone Compare is a round 48px button with a spoken name, so no street is cut short', q1b);\n",
     "  const q1b = await pg.evaluate(() => { const b = document.querySelector('#pick [data-cmp]'), r = b.getBoundingClientRect(), l = b.querySelector('.sclabel'), lr = l ? l.getBoundingClientRect() : null; return { w: Math.round(r.width), h: Math.round(r.height), name: b.getAttribute('aria-label'), cap: l && lr.width > 20 && lr.height >= 11 && parseFloat(getComputedStyle(l).fontSize) >= 11 && l.scrollWidth <= l.clientWidth + 1 ? l.textContent : '', cut: [...document.querySelectorAll('#pick .scmid b')].filter(x => x.scrollWidth > x.clientWidth).map(x => x.textContent) }; });\n"
     "  ok(q1b.w >= 48 && q1b.w <= 60 && q1b.h >= 48 && q1b.cap === 'Compare' && /^Compare before and after/.test(q1b.name) && q1b.cut.length === 0, 'on a phone Compare is a 48px button with a visible Compare caption under its icon (not a second round button beside Directions) and a spoken name, and no street is cut short', q1b);\n")
# phone: nothing readable behind Show a customer
gsub("  const fl3 = await pg.evaluate(FLOOR, '#pick');\n",
     "  const fl3 = await pg.evaluate(FLOOR, '#pick');\n"
     "  const cv0 = await pg.evaluate(COVER);\n"
     "  ok(cv0.alpha >= 0.9 && cv0.n === 0, 'perch 13 review: on a phone nothing behind Show a customer can be read (an opaque cover; the page is hidden while it is open)', cv0);\n")
# phone: many colours stay on one scrolling row
gsub("  ok(fl3.bad.length === 0 && fl3.tiny.length === 0 && !q2.cmp && q2.pick && !q3, 'Compare opens over the sheet; Esc closes the compare first, then the sheet; every control 44px or more', { fl3, q2, q3 });\n",
     "  ok(fl3.bad.length === 0 && fl3.tiny.length === 0 && !q2.cmp && q2.pick && !q3, 'Compare opens over the sheet; Esc closes the compare first, then the sheet; every control 44px or more', { fl3, q2, q3 });\n"
     "  ok(await pg.evaluate(() => !document.body.classList.contains('scs-on') && getComputedStyle(document.getElementById('app')).visibility === 'visible'), 'closing Show a customer shows the page again');\n"
     "  await T('the many-colours check', async () => {\n"
     "    await pg.evaluate(() => { const st = window.Perch.state; for (let i = 1; i <= 14; i++) st.past.push({ id: 'zz' + i, source_key: 'roof:zz' + i, trade: 'roof', street: (100 + i) + ' Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.70 + i / 1000, lng: -84.17, install_date: '2024-01-02', product: null, colour: 'sample-shade-' + i, colour_hex: '#556677', colour_source: 'owner', photos: [{ label: 'After', path: 'past-installs/zz' + i + '/after.jpg', taken_on: '2024-01-03', same_view: false, cust: true }], project_id: null }); });\n"
     "    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');\n"
     "    const mc0 = await pg.evaluate(() => { const row = document.querySelector('#pick .scchips'), ch = [...row.querySelectorAll('.chip')], r = row.getBoundingClientRect(), first = document.querySelector('#pick .scrow').getBoundingClientRect(); return { n: ch.length, h: Math.round(r.height), oneRow: ch.every(c => Math.abs(c.getBoundingClientRect().top - ch[0].getBoundingClientRect().top) < 2), scrolls: row.scrollWidth > row.clientWidth, below: Math.round(first.top - r.top) }; });\n"
     "    await pg.click('#pick [data-sccol=\"sample-shade-9\"]'); await pg.waitForTimeout(150);\n"
     "    const mc1 = await pg.evaluate(() => { const row = document.querySelector('#pick .scchips'), on = row.querySelector('[aria-pressed=\"true\"]'), a = on.getBoundingClientRect(), b = row.getBoundingClientRect(); return { on: on.dataset.sccol, inView: a.left >= b.left - 1 && a.right <= b.right + 1 }; });\n"
     "    ok(mc0.n === 17 && mc0.oneRow && mc0.scrolls && mc0.h <= 60 && mc0.below <= 130 &&mc1.on === 'sample-shade-9' && mc1.inView, 'perch 13 review: with many colours Show a customer keeps the chips on one scrolling row, so the roofs stay in view, and the colour picked scrolls into view', { mc0, mc1 });\n"
     "  });\n"
     "  await pg.evaluate(() => { const st = window.Perch.state; st.past = st.past.filter(r => !/^zz/.test(r.id)); });\n"
     "  if (await pg.locator('#pick').count()) await pg.keyboard.press('Escape');\n")
# phone: no Back loop between a client and its finished job
gsub("  ok(c1 === '12 Sample Ave' && c3 === 'Test Dogwood', 'the link opens that finished job, and Back returns to the client', { c1, c3 });\n",
     "  ok(c1 === '12 Sample Ave' && c3 === 'Test Dogwood', 'the link opens that finished job, and Back returns to the client', { c1, c3 });\n"
     "  await T('the Back-loop check', async () => {\n"
     "    await pg.click('#menuBtn'); await pg.click('#drawer [data-go=\"past\"]'); await pg.waitForSelector('#plist .prow[data-past=\"pi1\"]');\n"
     "    await pg.click('#plist .prow[data-past=\"pi1\"]'); await pg.waitForSelector('.pfact [data-pclient=\"d4\"]');\n"
     "    await pg.click('.pfact [data-pclient=\"d4\"]'); await pg.waitForSelector('#pcolour .pcolr');\n"
     "    await pg.click('#pcolour .pcolr'); await pg.waitForSelector('.pfact');\n"
     "    await pg.click('.pjob .top [data-go]'); await pg.waitForTimeout(300);\n"
     "    const bl = await pg.evaluate(() => window.Perch.state.view);\n"
     "    ok(bl === 'past', 'perch 13 review: Past jobs, a job, Open client, See the finished job, then Back goes back to Past jobs (no loop between the client and the job)', bl);\n"
     "  });\n")

# map: nearest roof, ring, halo; the card's colour line; the legend follows the filter
gsub("  await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.waitForSelector('.mapcard');\n",
     "  await T('the nearest-roof check', async () => {\n"
     "    const nm = await pg.evaluate(() => { const top = window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.77 && m.ll[1] === -84.18); if (!top) return { none: true }; top.fire('click', { latlng: { lat: 39.76, lng: -84.19 } }); const c = document.querySelector('.mapcard b');\n"
     "      return { b: c ? c.textContent : '', ring: window.__L.markers.some(m => m.o.radius === 14 && m.ll[0] === 39.76 && m.ll[1] === -84.19), halos: window.__L.markers.filter(m => m.o.radius === 11 && m.o.fillColor === '#ffffff' && m.o.interactive === false).length }; });\n"
     "    ok(nm.b === '12 Sample Ave', 'perch 13 review: a tap goes to the finished roof nearest the finger, not to whichever 44px circle was drawn last (two roofs 14px apart)', nm);\n"
     "    ok(nm.ring && nm.halos === 6, 'perch 13 review: the tapped roof is ringed on the map, and every roof pin sits on a white ring so a dark shingle shows', nm);\n"
     "  });\n"
     "  await pg.evaluate(() => window.__L.markers.find(m => m.o.radius >= 22 && m.ll[0] === 39.76).fire('click')); await pg.waitForSelector('.mapcard');\n")
gsub("return { b: c.querySelector('b').textContent, line: c.querySelector('.mi span').textContent, dir:",
     "return { b: c.querySelector('b').textContent, line: c.querySelector('.mi span').textContent, col: ((c.querySelector('.mi .mcol') || {}).textContent || ''), cut: [...c.querySelectorAll('.mi span')].some(x => x.scrollWidth > x.clientWidth), dir:")
gsub("ok(d1.b === '12 Sample Ave' && d1.line === 'Dayton · Jun 2026 · Estate Gray' && /destination=39\\.76,-84\\.19/.test(d1.dir) && d1.open === 'Open' && d1.small === 0 && !/Test /.test(d1.text), 'a tap on a finished roof shows street, town, month, colour, Directions and Open, never a name', d1);",
     "ok(d1.b === '12 Sample Ave' && d1.line === 'Dayton · Jun 2026' && d1.col === 'Estate Gray' && !d1.cut && /destination=39\\.76,-84\\.19/.test(d1.dir) && d1.open === 'Open' && d1.small === 0 && !/Test /.test(d1.text), 'a tap on a finished roof shows street, town, month, colour (on its own line, never cut short), Directions and Open, never a name', d1);")
gsub("  ok(d2.vis.join() === '#3A3E41' && /Onyx Black/.test(d2.chip) && !d2.card, 'picking a colour keeps only the roofs in that colour', d2);\n",
     "  ok(d2.vis.join() === '#3A3E41' && /Onyx Black/.test(d2.chip) && !d2.card, 'picking a colour keeps only the roofs in that colour', d2);\n"
     "  const lg2 = await pg.evaluate(() => [...document.querySelectorAll('#mapleg span')].map(x => x.textContent.trim()).join('|'));\n"
     "  ok(lg2 === 'Onyx Black', 'perch 13 review: with a colour picked, the legend shows only that colour', lg2);\n")

# computer: the finished photo across the photo column; floors; the cover behind Show a customer
gsub("  await pg.click('.pgrid .prow[data-past=\"pi1\"]'); await pg.waitForSelector('#padBtn');\n  const a2 =",
     "  const df1 = await pg.evaluate(FLOOR, '#app .past');\n"
     "  await pg.click('.pgrid .prow[data-past=\"pi1\"]'); await pg.waitForSelector('#padBtn');\n  const a2 =")
gsub("&& a2.lock && a2.priv === 0, 'for an admin a past job has a closed Admin details button (lock, \"Theo and Joan only\"); nothing private is fetched until it is tapped', a2);\n",
     "&& a2.lock && a2.priv === 0, 'for an admin a past job has a closed Admin details button (lock, \"Theo and Joan only\"); nothing private is fetched until it is tapped', a2);\n"
     "  const a2b = await pg.evaluate(() => { const st = document.getElementById('pjstrip'), f = st ? st.querySelector('figure') : null, c = document.querySelector('.pjob .pcmp'); if (!f) return { none: true }; return { first: f.querySelector('figcaption').textContent, span: Math.abs(f.getBoundingClientRect().width - st.getBoundingClientRect().width) < 2, cmpW: c ? Math.round(c.getBoundingClientRect().width) : 0 }; });\n"
     "  ok(a2b.first === 'After · May 28' && a2b.span && a2b.cmpW >= 44 && a2b.cmpW < 500, 'perch 13 review: at a computer a past job leads with the finished photo across the photo column, and Before and after is a normal-size button', a2b);\n"
     "  const df2 = await pg.evaluate(FLOOR, '#app .pjob');\n")
gsub("/May 27, 2026 · 74 bundles/.test(a3.box), 'a tap fetches the private row once and shows the client name, crew, crew paid, invoice, squares and the supplier order', a3);\n",
     "/May 27, 2026 · 74 bundles/.test(a3.box), 'a tap fetches the private row once and shows the client name, crew, crew paid, invoice, squares and the supplier order', a3);\n"
     "  const df3 = await pg.evaluate(FLOOR, '#padBox');\n")
gsub("  await pg.keyboard.press('Escape');\n  ok(Math.abs(a5.mid) <= 2",
     "  const cv1 = await pg.evaluate(COVER), df4 = await pg.evaluate(FLOOR, '#pick');\n"
     "  ok(cv1.alpha >= 0.9 && cv1.n === 0, 'perch 13 review: at a computer nothing behind Show a customer can be read: not the side menu\\'s client names, not the team chat (an opaque cover; both are hidden while it is open)', cv1);\n"
     "  await pg.keyboard.press('Escape');\n  ok(Math.abs(a5.mid) <= 2")
gsub("  ok(a6.cols && a6.bar === 0, 'at a computer To OK is two columns, with no bottom bar', a6);\n",
     "  ok(a6.cols && a6.bar === 0, 'at a computer To OK is two columns, with no bottom bar', a6);\n"
     "  const df5 = await pg.evaluate(FLOOR, '#app .took'), dfs = { df1, df2, df3, df4, df5 };\n"
     "  ok(Object.values(dfs).every(f => f.bad.length === 0 && f.tiny.length === 0), 'perch 13 review: at a computer every control is 44px or more and no text is under 11px (Past jobs, a past job, Admin details, Show a customer, To OK)', dfs);\n")

# new pages: Admin details on a phone, sign-out mid-request, link signing, a failed read, To OK dates, the client's colour
gsub("ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n",
     "/* perch 13, the reviews */\n"
     "try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r admin phone: ' + String(e)));\n"
     "  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);\n"
     "  await pg.click('#menuBtn'); await pg.click('#drawer [data-go=\"past\"]'); await pg.waitForSelector('#plist .prow[data-past=\"pi1\"]');\n"
     "  await pg.click('#plist .prow[data-past=\"pi1\"]'); await pg.waitForSelector('#padBtn');\n"
     "  await pg.click('#padBtn'); await pg.waitForFunction(() => /Test Dogwood/.test(document.getElementById('padBox').innerText)); await pg.waitForTimeout(250);\n"
     "  const ap = await pg.evaluate(() => { const b = document.getElementById('padBox').getBoundingClientRect(), t = document.querySelector('.tabbar').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), tab: Math.round(t.top), y: Math.round(scrollY), h3: document.querySelectorAll('#padBox h3').length }; });\n"
     "  const apf = await pg.evaluate(FLOOR, '#padBox');\n"
     "  ok(ap.top >= 0 && ap.bottom <= ap.tab + 1, 'perch 13 review: on a phone, tapping Admin details brings the opened card into view above the bottom bar', ap);\n"
     "  ok(ap.h3 === 0 && apf.bad.length === 0 && apf.tiny.length === 0, 'perch 13 review: the opened card does not repeat its heading (the button above it is the header), and its text is 11px or more', { ap, apf });\n"
     "  await pg.close(); } catch (e) { ok(false, 'perch 13 review: Admin details on a phone could not run on this build: ' + String(e).slice(0, 200)); }\n"
     "try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__slowPriv = 700; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r signout: ' + String(e)));\n"
     "  await pg.goto(P13 + '?wide'); await pg.waitForSelector('#menuBtn'); await pg.waitForTimeout(250);\n"
     "  await pg.click('#menuBtn'); await pg.click('#drawer [data-go=\"past\"]'); await pg.waitForSelector('#plist .prow[data-past=\"pi1\"]');\n"
     "  await pg.click('#plist .prow[data-past=\"pi1\"]'); await pg.waitForSelector('#padBtn');\n"
     "  await pg.click('#padBtn'); await pg.click('#menuBtn'); await pg.click('#drawer [data-go=\"signout\"]'); await pg.waitForSelector('#si'); await pg.waitForTimeout(1000);\n"
     "  const so = await pg.evaluate(() => ({ kept: Object.keys(window.Perch.state.ppriv || {}).length, asked: window.__calls.selects.filter(x => x.table === 'past_installs_private').length }));\n"
     "  ok(so.asked === 1 && so.kept === 0, 'perch 13 review: an admin who signs out while Admin details is loading keeps nothing: the late reply is dropped, not left for the next person on the device', so);\n"
     "  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the sign-out check could not run on this build: ' + String(e).slice(0, 200)); }\n"
     "try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r signing: ' + String(e)));\n"
     "  await pg.goto(P13); await pg.waitForSelector('#home .pcard');\n"
     "  const IMGS = () => document.querySelectorAll('#plist .prow img').length;\n"
     "  await T('the failed-signing check', async () => {\n"
     "    await pg.evaluate(() => { window.__signFail = 1; });\n"
     "    await pg.click('#menuBtn'); await pg.click('#drawer [data-go=\"past\"]'); await pg.waitForSelector('#plist .prow'); await pg.waitForTimeout(300);\n"
     "    const f0 = await pg.evaluate(IMGS);\n"
     "    await pg.evaluate(() => { window.__signFail = 0; const u = window.Perch.state.pastUrl; for (const k in u) { const x = u[k]; if (x && typeof x === 'object' && !x.u) x.at -= 31000; } });\n"
     "    await pg.click('[data-ptrade=\"roof\"]'); await pg.click('[data-ptrade=\"all\"]');\n"
     "    await pg.waitForFunction(() => document.querySelectorAll('#plist .prow img').length === 7, null, { timeout: 2500 }).catch(() => {});\n"
     "    const f1 = await pg.evaluate(IMGS);\n"
     "    ok(f0 === 0 && f1 === 7, 'perch 13 review: when signing the photo links fails, they are asked for again on a later paint, not left blank for the session', { f0, f1 });\n"
     "  });\n"
     "  await T('the slow-signing check', async () => {\n"
     "    await pg.evaluate(() => { window.__slowSign = 600; });\n"
     "    await pg.click('#plist .prow[data-past=\"pi10\"]'); await pg.waitForSelector('.pjob [data-cmp=\"pi10\"]'); await pg.click('.pjob [data-cmp=\"pi10\"]');\n"
     "    await pg.waitForSelector('#cmp', { timeout: 3000 });\n"
     "    const s2 = await pg.evaluate(() => [...document.querySelectorAll('#cmp img')].map(i => i.getAttribute('src') || ''));\n"
     "    await pg.keyboard.press('Escape');\n"
     "    ok(s2.length === 2 && s2.every(Boolean), 'perch 13 review: Before and after tapped while the photo links are still being signed waits for them and never opens with a blank photo', s2.map(x => x.split('#')[1] || '(empty)'));\n"
     "  });\n"
     "  await T('the leave-early check', async () => {\n"
     "    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow[data-past=\"pi1\"]');\n"
     "    await pg.click('#plist .prow[data-past=\"pi1\"]'); await pg.waitForSelector('.pjob [data-cmp=\"pi1\"]');\n"
     "    await pg.evaluate(() => { document.querySelector('.pjob [data-cmp=\"pi1\"]').click(); document.querySelector('.pjob .top [data-go]').click(); });\n"
     "    await pg.waitForTimeout(900);\n"
     "    const s3 = await pg.evaluate(() => ({ cmp: !!document.getElementById('cmp'), view: window.Perch.state.view }));\n"
     "    if (s3.cmp) await pg.keyboard.press('Escape');\n"
     "    ok(!s3.cmp && s3.view === 'past', 'perch 13 review: leaving a past job before its photos arrive does not pop Before and after open over the next page', s3);\n"
     "  });\n"
     "  await T('the expiry check', async () => {\n"
     "    await pg.evaluate(() => { window.__slowSign = 0; }); await pg.waitForTimeout(700);\n"
     "    const n0 = await pg.evaluate(() => { const u = window.Perch.state.pastUrl; for (const k in u) { const x = u[k]; if (x && typeof x === 'object') x.at -= 51 * 60000; } return window.__calls.signed.length; });\n"
     "    await pg.click('#plist .prow[data-past=\"pi1\"]'); await pg.waitForSelector('.pfact');\n"
     "    await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3, null, { timeout: 2500 }).catch(() => {});\n"
     "    const n1 = await pg.evaluate(() => ({ signed: window.__calls.signed.length, imgs: document.querySelectorAll('#pjstrip img').length }));\n"
     "    ok(n1.signed > n0 && n1.imgs === 3, 'perch 13 review: photo links are signed again after 50 minutes (they expire after an hour), so a Perch left open all day still shows the photos', { n0, n1 });\n"
     "  });\n"
     "  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the photo-link checks could not run on this build: ' + String(e).slice(0, 200)); }\n"
     "try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__pastErr = 1; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r read error: ' + String(e)));\n"
     "  await pg.goto(P13); await pg.waitForSelector('#home .pcard');\n"
     "  await pg.click('#menuBtn'); await pg.waitForTimeout(200); await pg.click('#drawer [data-go=\"past\"]');\n"
     "  await pg.waitForFunction(() => /Could not load the past jobs/.test((document.getElementById('plist') || {}).textContent || ''));\n"
     "  ok(await pg.locator('#plist .prow').count() === 0, 'perch 13 review: when the past jobs cannot be read, Past jobs says so in words and nothing throws');\n"
     "  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the failed-read check could not run on this build: ' + String(e).slice(0, 200)); }\n"
     "try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__more2 = true; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r took: ' + String(e)));\n"
     "  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go=\"took\"]'); await pg.waitForSelector('.took');\n"
     "  const m2 = await pg.evaluate(() => ({ rows: [...document.querySelectorAll('.okrow b')].map(b => b.textContent).join('|'), line: [...document.querySelectorAll('.okrow')].map(r => r.querySelectorAll('small').length + ':' + ((r.querySelector('small') || {}).textContent || '')) }));\n"
     "  ok(m2.rows === 'Test Laurel', 'perch 13 review: To OK dates a job by when it was marked Completed: one closed or invoiced today but never marked Completed is not listed as finished today; one at Completed since today is', m2);\n"
     "  ok(m2.line.length === 1 && m2.line[0] === '1:12 Laurel Ln, Dayton · Done today', 'perch 13 review: a To OK row is a line shorter: the address and Done share one line', m2.line);\n"
     "  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the To OK date check could not run on this build: ' + String(e).slice(0, 200)); }\n"
     "try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(() => { window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); } catch (e) {} }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13r mine: ' + String(e)));\n"
     "  await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid=\"c3\"]'); await pg.waitForSelector('#showBtn');\n"
     "  await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');\n"
     "  const mc = await pg.evaluate(() => ({ chips: [...document.querySelectorAll('#pick [data-sccol]')].map(b => b.textContent).join('|'), on: (document.querySelector('#pick [data-sccol][aria-pressed=\"true\"]') || {}).textContent, rows: [...document.querySelectorAll('#pick .scrow b')].map(b => b.textContent).join('|') }));\n"
     "  ok(mc.chips === 'Onyx Black|Estate Gray|Driftwood' && mc.on === 'Onyx Black' && mc.rows === '3 Mock Ln', 'perch 13 review: for a client whose house was roofed before, Show a customer leads with that roof\\'s colour (ahead of more common ones)', mc);\n"
     "  await pg.close(); } catch (e) { ok(false, 'perch 13 review: the client-colour check could not run on this build: ' + String(e).slice(0, 200)); }\n"
     "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n")

assert NBSP not in g and CR not in g
save(GATE, g)

# ---------------------------------------------------------------------------------------------------------------
LOG = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
d = load(LOG)
nb0 = d.count(NBSP)
def dsub(a, b):
    global d
    assert d.count(a) == 1, (d.count(a), a[:110]); d = d.replace(a, b)
dsub("The read names no private column, and not `rep` (it can carry a former partner's name).", "The read names no private column and does not read `rep`.")
dsub("roofs that have a finished photo cleared for customers, the client's own colour first;", "roofs that have a finished photo cleared for customers, the client's own colour first when the client is linked to a past job;")
dsub("reached Complete on or after 4 Dec (from their completed, invoiced or closed time)", "reached Complete on or after 4 Dec (from the time they were marked Completed; see the third part)")
dsub("Not run: real rows, real photos (no `past-installs/` files yet), a real phone, Theo's monitor.", "Not run: real rows, real photos (they are in the photos bucket under `past/`; see the third part), a real phone, Theo's monitor.")
assert d.endswith("Theo's monitor.\n")
d += """
### perch 13, third part: the three reviews (4 Dec 2026)
- Theo: "yes to all". Three reviews (two of the code, one of the design) checked one by one. Each real fault below has a gate check that is red on the build before this part.
- Show a customer hides everything else while it is open. At a computer the side menu's client names and the team chat had stayed readable behind the 45% grey layer. Now an opaque cover in the page colour, and the page, the side menu and the chat are hidden until it closes. Its colour chips are one scrolling row (they had wrapped onto as many lines as there were colours, pushing the roofs down), and the colour picked is scrolled into view.
- Photo links are signed for an hour but had been kept for the whole session, so a Perch left open lost its photos after an hour, and one failed request left them blank until sign-out. Now a link is used for 50 minutes and then signed again; a failed request is tried again after 30 seconds, on the next paint; a photo that is not there (a missing thumbnail) is not asked for again for 50 minutes. A path already being signed is waited on: Before and after no longer opens with a blank photo when tapped early, and it does not open at all once the person has left the page.
- Admin details: a reply that lands after sign-out is dropped (it had been kept for the next person on the device). On a phone the opened card is scrolled into view above the bottom bar (it had opened under it, so the tap looked like it did nothing). The card no longer repeats the button's heading.
- Back: Past jobs, a job, Open client, See the finished job, then Back had looped between the client and the job. The job now keeps its own Back.
- To OK dates a job by when it was marked Completed. An invoiced or closed time says when the office moved the job, so a job that skipped Completed, or carries only the import's stamp, no longer shows as finished on that day. Rows are a line shorter (the address and Done share a line); Ask crew carries the camera icon.
- Map: a tap goes to the roof nearest the finger (the 44px tap circles of roofs close together overlap, and the last one drawn had won); the tapped roof is ringed; every pin sits on a white ring so a dark shingle shows on the map; the card gives the colour its own line (it was cut short on a phone); the legend follows the colour filter.
- The Colour sheet marks the colour picked (a tick and a tint) and has a Close button. A past job leads with the finished photo (across the photo column at a computer, where Before and after is now a normal-size button). On a phone Compare shows a "Compare" caption under its icon. The compare sheet is titled "Before and after" in words (the arrow character can draw as an emoji).
- Correction to the first part: the past-job photos are in the photos bucket under `past/`. The gate's `past-installs/` paths are samples; Perch reads whatever path the row gives.
- Left for a decision: a map in Show a customer (a pin would lead to the past-job page and its Admin details, which Show a customer must never reach, so it needs a design); the To OK row as one compact card (an icon-only library button or an overflow menu, Theo's pick); a token for the dashed admin outline; the side menu's Past jobs count appearing on first hover (nothing is read at start-up, by design). One database item is with Theo; it is not in this build.
- gate_perch1.mjs 200 -> 223 checks. The FAKE gained slow or failing link signing, a slow private table, a failing past-jobs read, jobs closed or invoiced without a Completed time and a client linked to a past job; FAKE_L gained screen points for taps. On the build before this part 201/223 (22 red: 19 new checks and 3 changed ones); on perch 12 (29190a5) 153/171, red without crashing. Four new checks pass on both and add cover only: closing Show a customer shows the page again; the 44px and 11px floors on the computer pages; a failed past-jobs read; and the client's own colour leading Show a customer (that applies only to a client linked to a past job, so the first part's wording is narrowed). Script: patch_perch13d.py.
"""
assert CR not in d and d.count(NBSP) == nb0
save(LOG, d)
print('patched', IDX, len(s), 'chars;', GATE, len(g), 'chars;', LOG, len(d), 'chars')
