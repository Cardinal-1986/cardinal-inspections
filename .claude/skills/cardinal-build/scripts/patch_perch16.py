# patch_perch16.py: perch 16, "a new job from the camera".
#   1  the live perch 10a + 10b iPhone and menu fixes, ported: no client list in any menu (phone, iPad, the computer's
#      side panel); the Clients row opens the full Clients page; the phone menu at most 300px and 78% of the screen;
#      every input, select and textarea 16px (iOS zooms in on smaller ones); touch-action manipulation; html and body
#      clip sideways overflow; long names and addresses wrap; the first Home card lines up with its heading. The newer
#      CompanyCam-style computer layout is not part of this
#   2  the chooser ("Photos for which client?") gets a main "New job here" button (a plus in a circle) at its top. It
#      opens a short form in the same sheet: the address (filled in from where the phone is, editable, Use my
#      location), Name (optional, "Add later"), Phone (optional), "Where did this lead come from?" (the Cardinal app's
#      lead sources as chips, one required, this device's last pick chosen), "What work?" (optional), then "Start job
#      and take photos" and a quiet "Start job". At a computer: "New job" in the chooser and the Clients header, no
#      camera, a typed address, filled in only when the browser already gives a location
#   3  the job is made the way the Cardinal app makes one: a projects row (an id made on the phone, the address split,
#      stage Lead, created_by the person signed in, a checklist with stage_since, t_Lead, lead_source, trades, geo,
#      created_in perch, name_later), then an audit_events line; no sales_rep or PO (the database fills them). With no
#      name the street is the name and the page offers Add name, which saves projects.name
#   4  the reverse lookup: /api/config's key, Google's geocode latlng, the first US answer, ", USA" dropped; a failure
#      leaves the field empty; it never holds the form up
#   5  before it is made: a client within about 60 m or on the same street line (St/Street, Rd/Road and the like taken as
#      one) shows "Already a client here?" with Use this one; a second press of Start job still makes a new one
#   6  with no signal: the job goes into the perch 15 queue first; it shows at once (client list, Home, "Waiting to
#      send"), opens, the camera works and its photos wait for it; the queue sends the job before its photos; "already
#      exists" counts as sent; a refused job stays as "Couldn't send" with Retry and its photos are kept
#   7  after it is made the new client's page opens: the status bar at Lead, the address, the lead source small under
#      the name; "Start job and take photos" opens the camera at once
#   8  gate checks for all of it (the fake database only)
# Usage (from the repo root): python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch16.py [base-dir]
#   base-dir (optional) holds the perch 15 originals (index.html, gate_perch1.mjs, cardinal_build_log.md); run against
#   it again, it writes the same bytes. Writes are atomic and LF only.
import io, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else None
NBSP, CR = chr(0xA0), chr(13)
U = chr(92) + 'u'   # a JS unicode escape, built so this file never holds one

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(REPO, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp16'
    with io.open(tmp, 'w', encoding='utf-8', newline='') as f:
        f.write(s)
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b, b[:140]
    return s.replace(a, b)


def cut(s, start, end, new):
    """replace the text from the start marker up to (not including) the end marker"""
    i0 = s.index(start)
    i1 = s.index(end, i0)
    assert s.count(start) == 1, start[:80]
    assert U not in new
    return s[:i0] + new + s[i1:]


# ------------------------------------------------------------------------------------------------ index.html
h = load(src(T_HTML, 'index.html'))
assert 'perch 15' in h and 'perch 16' not in h
U0 = h.count(U)
_d0 = h.index("/* perch 8: the drawer's client rows use the list's own sorter and stage filter (S.sort, S.stage), never\n")
U_CUT = h[_d0:h.index("/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk. */\n", _d0)].count(U)
h = sub(h, "var PERCH_BUILD = 'perch 15 · never lose a photo · 2026-12-05';", "var PERCH_BUILD = 'perch 16 · new job from the camera · 2026-12-05';")

# ---- 1. the perch 10a + 10b fixes: CSS
h = sub(h, "button,input,textarea{font:inherit;color:inherit}\n", """button,input,textarea{font:inherit;color:inherit}
/* perch 16, from perch 10a (Theo's iPhone, 5 Dec): iOS zooms the page in when a form control under 16px is tapped and
   leaves it zoomed, so every screen after it was too big and slid sideways. Every control is 16px; double-tap zoom is
   off (pinch zoom still works); html and body clip sideways overflow (clip, not hidden, so sticky still works) */
input,select,textarea{font-size:16px}
html,body{overflow-x:clip}
/* touch-action on everything: WebKit starts it afresh inside each scroller (the card reel, the chips, the menu, the sheets) */
*{touch-action:manipulation}
""")
h = sub(h, "h1{font:800 26px/1.15 var(--head);margin:0;letter-spacing:-.01em}", "h1{font:800 26px/1.15 var(--head);margin:0;letter-spacing:-.01em;overflow-wrap:anywhere}")
h = sub(h, ".reel{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:2px 16px 8px;scrollbar-width:none}",
        "/* perch 16, from perch 10a: the snap point is 16px in, where the cards start, so on load the first card lines up with\n"
        "   the heading (it snapped to the screen edge, 16px left of everything else on Home) */\n"
        ".reel{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:2px 16px 8px;scrollbar-width:none;scroll-padding:0 16px}")
h = sub(h, ".addr{display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-4px 0 0 32px;color:var(--ink);font-weight:500;font-size:14.5px;text-decoration:none}",
        "/* perch 16, from perch 10a: a long address, crew name or detail with no spaces wraps inside its box instead of running\n"
        "   off the screen */\n"
        ".addr{display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-4px 0 0 32px;color:var(--ink);font-weight:500;font-size:14.5px;text-decoration:none;overflow-wrap:anywhere}")
h = sub(h, ".rec .l1 b{display:block;font-weight:700;font-size:15px}", ".rec .l1 b{display:block;font-weight:700;font-size:15px;overflow-wrap:anywhere}")
h = sub(h, ".drawer{position:fixed;top:0;bottom:0;left:0;width:min(82vw,330px);background:var(--page);", ".drawer{position:fixed;top:0;bottom:0;left:0;background:var(--page);")
h = sub(h, ".drawer{overflow-y:auto;overscroll-behavior:contain;width:min(88vw,360px)}",
        "/* perch 16, from perch 10a: at most 300px and 78% of the screen, so a strip of the page shows to tap and close it */\n"
        ".drawer{overflow-y:auto;overscroll-behavior:contain;width:min(78vw,calc(300px + env(safe-area-inset-left,0px)));padding-left:env(safe-area-inset-left,0px)}")
h = sub(h, "  body.has-side .reel{margin:0;padding:2px 0 8px;overflow-x:auto}", "  body.has-side .reel{margin:0;padding:2px 0 8px;overflow-x:auto;scroll-padding:0}")
h = cut(h, ".drawer .dchips{display:flex;gap:6px;padding:2px 14px 8px;flex-wrap:wrap}\n", ".drawer .dnone{padding:8px 20px 10px;color:var(--muted);font-size:13.5px}\n",
        "/* perch 16, from perch 10b: the menu has no client list on any screen, so the styles for its rows, sort chips and stage\n"
        "   picker went with it */\n")
h = sub(h, ".drawer .dnone{padding:8px 20px 10px;color:var(--muted);font-size:13.5px}\n", "")
h = sub(h, ".pick h3{font:800 19px var(--head);margin:0 0 4px}", ".pick h3{font:800 19px var(--head);margin:0 0 4px;overflow-wrap:anywhere}")
h = sub(h, ".pick dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:8px 14px;font-size:15px}", ".pick dl{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 14px;font-size:15px}")
h = sub(h, ".pick dd{margin:0;font-weight:600}", ".pick dd{margin:0;font-weight:600;overflow-wrap:anywhere}")
h = sub(h, ".drawer.side{overflow:hidden}\n.drawer.side #dclients{flex:1 1 auto;min-height:120px;overflow-y:auto;overscroll-behavior:contain}\n", ".drawer.side{overflow-y:auto}\n")
h = sub(h, ".drawer .who small,.drawer .lab,.drawer .dnone,.drawer .drow small,.drawer .mrow .n,.drawer .soon{color:#B4C0CD}", ".drawer .who small,.drawer .lab,.drawer .mrow .n,.drawer .soon{color:#B4C0CD}")
h = sub(h, ".drawer .drow[aria-current=\"true\"],.drawer .mrow[aria-current=\"page\"]{background:var(--tealtint);box-shadow:inset 3px 0 0 #0CE8D6}", ".drawer .mrow[aria-current=\"page\"]{background:var(--tealtint);box-shadow:inset 3px 0 0 #0CE8D6}")
h = sub(h, "@media (hover:hover){ .drawer .drow:not([aria-current]):hover,.drawer .mrow:not([aria-current]):hover{background:rgba(255,255,255,.07)} }", "@media (hover:hover){ .drawer .mrow:not([aria-current]):hover{background:rgba(255,255,255,.07)} }")
h = sub(h, ".drawer .chip{background:transparent;color:#fff;border-color:rgba(255,255,255,.3)}\n"
           ".drawer .chip[aria-pressed=\"true\"]{background:var(--bg);color:var(--navy);border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}\n"
           ".drawer .dchips select{background:transparent;color:#fff;border-color:rgba(255,255,255,.3)}\n"
           ".drawer .dchips select option{background:#fff;color:#142334}\n", "")

CSS16 = """/* ---- perch 16 (5 Dec 2026): a new job from the camera. The form sits in the chooser's sheet ---- */
.pick .njhead{display:flex;align-items:center;gap:4px;margin:0 0 2px}
.pick .njhead h3{flex:1;min-width:0;margin:0}
.pick .njhead .iconbtn{flex:none;margin-left:-10px}
.pick .njopt{font-weight:500;font-size:13px;color:var(--muted);margin-left:4px}
.njwhere{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;margin:-4px 0 12px}
.njwhere > span{flex:1 1 150px;min-width:0;color:var(--muted);font-size:13.5px;font-weight:600;overflow-wrap:anywhere}
.njwhere .dbtn{flex:none}
.njset{border:0;margin:0 0 14px;padding:0;min-width:0}
.njset legend{padding:0;margin:0 0 8px;font-weight:600;font-size:14.5px}
.njchips{display:flex;flex-wrap:wrap;gap:8px}
.njchips .chip{flex:0 1 auto;max-width:100%;white-space:normal;text-align:left}
.njdup{margin:0 0 14px;padding:10px 12px;border-radius:8px;background:var(--amber-bg);color:var(--ink)}
.njdup.on{box-shadow:0 0 0 2px var(--ink)}
.njdup > b{display:block;margin:0 0 4px;font-size:15px}
.njdup small{display:block;margin-top:4px;font-size:13px;color:var(--muted)}
.njdrow{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;padding:4px 0}
.njdrow > span{flex:1 1 160px;min-width:0;font-size:14.5px;overflow-wrap:anywhere}
.njdrow .dbtn{flex:none}
/* after the review: the form's errors are red, as .msg is everywhere else (.pick p, muted, outranked it); the line under
   the address is red only while it holds the "type the address" error */
.pick #njErr,.pick #nmErr{min-height:0;margin:0 0 10px;color:var(--red-ink)}
.njwhere > span.bad{color:var(--red-ink)}
/* a job made on this phone and not sent yet: "Waiting to send", "Sending…", "Couldn't send" */
.jtag{display:inline-block;margin-top:5px;background:var(--amber-bg);color:var(--amber-ink);font-weight:700;font-size:12px;border-radius:8px;padding:2px 8px;white-space:nowrap}
.jtag.bad{background:#FDE8E8;color:var(--red-ink)}
.jw{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:100%}
.pcard .pcap .jw{margin-top:4px}
.pcard .pcap .jtag,.pmeta .jtag,.ctable .tname .jtag{margin:0}
.ctable .tname .jw{margin:0 0 0 4px}
/* the new client's page: the lead source small under the name, and Add name while it has none */
.pmeta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:-4px 0 2px 32px}
.pmeta .lsrc{font-size:13.5px;font-weight:600;color:var(--muted)}
.dname .pmeta{margin:4px 0 2px}
.addname{min-height:44px;padding:0 12px;border:1px solid var(--primary);border-radius:8px;background:var(--card);color:var(--primary);font-weight:700;font-size:14px;display:inline-flex;align-items:center;gap:6px}
.addname svg{width:17px;height:17px}
.top .njdesk{margin-left:auto;align-self:center}
"""
assert U not in CSS16
h = sub(h, "@media (min-width:1100px) and (hover:hover) and (pointer:fine){ body.has-q .toast{bottom:calc(28px + var(--qh))} }\n</style>",
        "@media (min-width:1100px) and (hover:hover) and (pointer:fine){ body.has-q .toast{bottom:calc(28px + var(--qh))} }\n" + CSS16 + "</style>")

# ---- 1. the menu: no client list anywhere (JS). The old block holds JS escapes, so it is cut out between its markers
h = cut(h, "/* perch 8: the drawer's client rows use the list's own sorter and stage filter (S.sort, S.stage), never\n",
        "/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk. */\n", "")
h = sub(h, "/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk. */\n",
        "/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk.\n"
        "   perch 16, from perch 10a and 10b (Theo, 5 Dec: \"there shouldn't be a list of clients on the menu bar\", and at his\n"
        "   computer \"No list of clients and addresses\"): the menu is the menu on every screen; the full list, its sorting and\n"
        "   its stage filter live on the Clients page, one tap away on the Clients row. */\n")
h = sub(h, "    (isDesk() ? '' : '<div class=\"lab\">Clients</div><div id=\"dclients\">' + drawerClientsBlock() + '</div>') +\n", "")
h = sub(h, "    (isDesk() ? '<div class=\"lab\">Clients</div><div id=\"dclients\">' + drawerClientsBlock() + '</div>' : '') +\n", "")
h = sub(h, """function wireMenu(d){
  d.addEventListener('click', function(e){
    var c = e.target.closest('[data-dsort],[data-dpid]');
    if(c && c.dataset.dsort){ if(c.dataset.dsort === 'nearby') return drawerNearby(); S.sort = c.dataset.dsort; S.sdir = 0; return drawerRepaint(); }
    if(c && c.dataset.dpid){ var id = c.dataset.dpid; S.from = S.view === 'home' ? 'home' : S.view === 'recents' ? 'recents' : 'list'; closeOver(); return openClient(id); }
    var sn = e.target.closest('[data-soon]'); if(sn) return toast(soonSay(sn.dataset.soon));
    var t = e.target.closest('[data-go]'); if(!t) return; closeOver(); go(t.dataset.go, t.dataset.what); });
  d.addEventListener('change', function(e){ if(e.target && e.target.id === 'dStage'){ S.stage = e.target.value; if(S.stage && S.sort === 'today') S.sort = 'recent'; drawerRepaint(); var n = document.getElementById('dStage'); if(n) n.focus(); } });
}""", """function wireMenu(d){
  d.addEventListener('click', function(e){
    var sn = e.target.closest('[data-soon]'); if(sn) return toast(soonSay(sn.dataset.soon));
    var t = e.target.closest('[data-go]'); if(!t) return; closeOver(); go(t.dataset.go, t.dataset.what); });
}""")
h = sub(h, "  var cur = d.querySelector('.drow[data-dpid=\"' + String(S.pid || '').replace(/\"/g, '') + '\"]'); if(cur && (S.view === 'profile' || S.view === 'gallery')) cur.setAttribute('aria-current', 'true');\n", "")
h = sub(h, "  (d.querySelector('.drow') || d.querySelector('.mrow')).focus();", "  d.querySelector('.mrow').focus();")
for k in ('drawerClients', 'drawerRepaint', 'drawerNearby', 'DRAWER_MAX', 'dclients', 'dStage', 'data-dsort', 'data-dpid', '.drow'):
    assert k not in h, k

# ---- 2-7. icons, the client list, Home and the client page
h = sub(h, "  save: svg('<path d=\"M12 4v11M8 11l4 4 4-4M5 20h14\"/>')\n};",
        "  save: svg('<path d=\"M12 4v11M8 11l4 4 4-4M5 20h14\"/>'),\n  plus: svg('<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 8.5v7M8.5 12h7\"/>')\n};")
h = sub(h, "select('id,name,address,street,city,phone,stage,checklist,updated_at,created_at')", "select('id,name,address,street,city,state,zip,phone,stage,checklist,updated_at,created_at')")
h = sub(h, "  S.clients = r.data || [];\n  /* evidence for the bar", "  S.clients = r.data || [];\n  qJobsMerge();   /* perch 16: new jobs made on this phone and still waiting to send */\n  /* evidence for the bar")
h = sub(h, "'<span class=\"meta\">' + (line ? esc(line) : bits.join('<span aria-hidden=\"true\">·</span>')) + '</span>' + needPill(p, i, off) + '</span>' +",
        "'<span class=\"meta\">' + (line ? esc(line) : bits.join('<span aria-hidden=\"true\">·</span>')) + '</span>' + needPill(p, i, off) + jw(p) + '</span>' +")
h = sub(h, "<span>' + esc(p.name || 'No name') + '</span>' + needPill(p, i, off) + '</button></td>' +", "<span>' + esc(p.name || 'No name') + '</span>' + needPill(p, i, off) + jw(p) + '</button></td>' +")
h = sub(h, "  var last = function(p){ var m = S.meta[p.id]; return (m && m.last) || ''; };\n",
        "  /* perch 16: a job made in Perch with no photos yet sorts by when it was made, so a new one is among the cards */\n"
        "  var lastOf = {}; r.forEach(function(p){ var m = S.meta[p.id]; lastOf[p.id] = (m && m.last) || (p._q || ck(p).created_in === 'perch' ? p.created_at || '' : ''); });\n"
        "  var last = function(p){ return lastOf[p.id] || ''; };\n")
h = sub(h, "'<span class=\"pcap\"><b>' + esc(p.name || 'No name') + '</b><small>' + esc(place(p) || 'No address yet') + '</small></span></button></div>'",
        "'<span class=\"pcap\"><b>' + esc(p.name || 'No name') + '</b><small>' + esc(place(p) || 'No address yet') + '</small>' + jw(p) + '</span></button></div>'")
h = sub(h, "  app.innerHTML = '<main class=\"wrap dlist\"><div class=\"top\"><h1>Clients</h1><span class=\"count\" id=\"lcount\">' + esc(listCount()) + '</span></div>' +",
        "  app.innerHTML = '<main class=\"wrap dlist\"><div class=\"top\"><h1>Clients</h1><span class=\"count\" id=\"lcount\">' + esc(listCount()) + '</span>' +\n"
        "    '<button class=\"dbtn solid njdesk\" id=\"njDesk\">' + ICON.plus + 'New job</button></div>' +   /* perch 16 */")
h = sub(h, """  var ev = S.evidence[p.id] || {}, has = !!place(p);
  app.innerHTML = '<main class="wrap"><div class="top back"><button class="iconbtn" data-go="list" data-back="1" aria-label="Back">' + ICON.back + '</button><h1>' + esc(p.name || 'No name') + '</h1></div>' +
    (has ? '<a class="addr" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + esc(street(p) || place(p)) + ICON.chev + '</a>' : '<span class="addr">No address yet</span>') +""",
        """  var ev = S.evidence[p.id] || {}, has = !!place(p), later = laterOf(p);
  app.innerHTML = '<main class="wrap"><div class="top back"><button class="iconbtn" data-go="list" data-back="1" aria-label="Back">' + ICON.back + '</button><h1>' + esc(titleOf(p)) + '</h1></div>' + pmetaHtml(p) +
    (has ? '<a class="addr" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + esc(later ? cityLine(p) : (street(p) || place(p))) + ICON.chev + '</a>' : '<span class="addr">No address yet</span>') +""")
h = sub(h, """    '<div class="dname"><h1>' + esc(p.name || 'No name') + '</h1>' + (has ? '<a class="addr" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + esc(place(p)) + ICON.chev + '</a>' : '<span class="addr">No address yet</span>') + '</div>' +""",
        """    '<div class="dname"><h1>' + esc(titleOf(p)) + '</h1>' + pmetaHtml(p) + (has ? '<a class="addr" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + esc(laterOf(p) ? cityLine(p) : place(p)) + ICON.chev + '</a>' : '<span class="addr">No address yet</span>') + '</div>' +""")

# ---- 6. the queue: a new job goes in it, before its photos
h = sub(h, "  else Object.keys(QM).forEach(function(k){ var m = QM[k]; if(ids[k] || m.lg || m.gone || m._add > t0) return;",
        "  else Object.keys(QM).forEach(function(k){ var m = QM[k]; if(ids[k] || m.lg || m.gone || m._add > t0 || m._put) return;")
h = sub(h, "  if(any) qRepaint(S.pid && pids[S.pid] ? S.pid : null);\n  qPaint(); qBadges();\n}",
        "  if(any) qRepaint(S.pid && pids[S.pid] ? S.pid : null);\n"
        "  /* perch 16: new jobs waiting in the queue are in the client list (also after a reload, or made in another tab) */\n"
        "  if(S.clients.length && qJobsMerge() && S.user && !scOpen() && ((S.view === 'home' && document.getElementById('home')) || (S.view === 'list' && document.getElementById('rows')))) rerender();\n"
        "  qPaint(); qBadges();\n}")
h = sub(h, "  var pid = pk.pid; if(!pid || !files.length || !S.user) return;\n",
        "  var pid = pk.pid; if(!pid || !files.length || !S.user) return;\n"
        "  if(QJOBP[pid]){ try{ await QJOBP[pid]; }catch(e0){} }   /* perch 16: a new job is in the queue before its photos */\n")
h = sub(h, "    var it = { id: qId(), kind: 'photo', needs: [], seq:", "    var it = { id: qId(), kind: 'photo', needs: qJobNeeds(pid), seq:")
h = sub(h, "    var mine = all.filter(function(v){ return v.kind === 'photo' && String(v.email || '').toLowerCase() === me; }).sort(function(a, b){ return a.seq - b.seq; });",
        "    /* perch 16: a new job made on this phone is sent before the photos that wait for it */\n"
        "    var mine = all.filter(function(v){ return (v.kind === 'photo' || v.kind === 'project') && String(v.email || '').toLowerCase() === me; }).sort(function(a, b){ return a.seq - b.seq; });")
h = sub(h, "      var how = await qSend(pick, ep);\n      QBUSY = '';\n      await qDone(pick, how);\n      if(how !== 'dupe') landed++;\n",
        "      var job = pick.kind === 'project', how = job ? await qSendJob(pick, ep) : await qSend(pick, ep);\n"
        "      QBUSY = '';\n"
        "      if(job) await qJobDone(pick);\n"
        "      else { await qDone(pick, how); if(how !== 'dupe') landed++; }\n")
h = sub(h, "      if(perm) t = Math.max(t, QFAIL);\n",
        "      /* perch 16: a new job the database refuses (its row rule, a value it will not take) waits for Retry at once. After\n"
        "         the review: only a real refusal; a server or gateway error that passes (a 500, a 502 page) is tried again by\n"
        "         itself, the way a photo is */\n"
        "      if(pick.kind === 'project' && !net && !(e && e.qslow) && qJobRefused(e)) perm = true;\n"
        "      if(perm) t = Math.max(t, QFAIL);\n")
# after the review: a job that landed counts as sent for the photos waiting on it, even when the phone could not take it
# off its queue; a landed job found in the queue (after a reload) is not sent again
h = sub(h, "    all.forEach(function(v){ ids[v.id] = 1; var m = qMirror(v); if(m._lgx){ delete m.lg; delete m._lgx; } });\n",
        "    all.forEach(function(v){ ids[v.id] = 1; var m = qMirror(v); if(m._lgx){ delete m.lg; delete m._lgx; } qJobSeen(m); });\n")
h = sub(h, "      if((v.needs || []).length && (all.failed || v.needs.some(function(n){ return ids[n]; }))) return;\n",
        "      /* perch 16, after the review: a job that landed is met even while the phone still holds it */\n"
        "      if((v.needs || []).length && (all.failed || v.needs.some(function(n){ return ids[n] && !(QM[n] && QM[n].lg); }))) return;\n")
h = sub(h, "    if(nw && qMine(m)){ pids[m.pid] = 1; any = true; } });\n",
        "    if(nw && qMine(m)){ pids[m.pid] = 1; any = true; }\n    qJobSeen(m); });   /* perch 16, after the review */\n")
h = sub(h, "function qBadges(){\n  [].forEach.call(document.querySelectorAll('.qb[data-q]'),", "function qBadges(){\n  jwSync();\n  [].forEach.call(document.querySelectorAll('.qb[data-q]'),")
h = sub(h, "  var me = myEmail(), mine = [], others = {};\n  if(on) Object.keys(QM).forEach(function(k){ var m = QM[k]; if(m.kind !== 'photo' || m.lg || m.gone) return;",
        "  var me = myEmail(), mine = [], others = {}, jobs = [];\n  if(on) Object.keys(QM).forEach(function(k){ var m = QM[k]; if(qJobMine(m) && !m.lg && !m.gone) jobs.push(m); if(m.kind !== 'photo' || m.lg || m.gone) return;")
h = sub(h, "    if(n){\n      if(bad) html += '<div class=\"qrow bad\">",
        "    /* perch 16: a new job made on this phone waits here too (its photos go after it) */\n"
        "    if(jobs.length){ var jb = jobs.filter(function(m){ return qState(m) === 'bad'; }).length, jn = jobs.length;\n"
        "      html += jb ? '<div class=\"qrow bad\"><span class=\"qtx\">Couldn’t send ' + (jb === 1 ? 'the new job' : jb + ' new jobs') + '</span><button class=\"qbtn\" data-qretry=\"bad\">Retry</button></div>'\n"
        "        : '<div class=\"qrow\"><span class=\"qtx\">' + (jobs.some(function(m){ return QBUSY === m.id; }) ? 'Sending the new job…' : jn === 1 ? '1 new job waiting' : jn + ' new jobs waiting') + '</span></div>'; }\n"
        "    if(n){\n      if(bad) html += '<div class=\"qrow bad\">")
h = sub(h, "  Object.keys(QM).forEach(function(k){ var m = QM[k]; if(!qMine(m) || m.lg || m.gone) return;\n    if(which !== 'all' && which !== 'bad' && which !== k) return;",
        "  Object.keys(QM).forEach(function(k){ var m = QM[k]; if(!(qMine(m) || qJobMine(m)) || m.lg || m.gone) return;\n    if(which !== 'all' && which !== 'bad' && which !== k) return;")
h = sub(h, "      ['trades', 'geo', 'stage_since', 'acculynx_import'].forEach(function(k){ if(c[k] != null) o[k] = c[k]; });",
        "      ['trades', 'geo', 'stage_since', 'acculynx_import', 'lead_source', 'name_later', 'created_in'].forEach(function(k){ if(c[k] != null) o[k] = c[k]; });")
h = sub(h, "      return { id: p.id, name: p.name, address: p.address, street: p.street, city: p.city, phone: p.phone, stage: p.stage,",
        "      return { id: p.id, name: p.name, address: p.address, street: p.street, city: p.city, state: p.state, zip: p.zip, phone: p.phone, stage: p.stage,")
h = sub(h, "    S.cgen = 0; return true;", "    S.cgen = 0; qJobsMerge(); return true;")

# ---- 4. the map key is not taken for missing when it could not be read. After the review: not only with no signal - a
#      read that failed (bars but no data, a timeout, a server error) is never kept; the Map's own lookups wait 30 s
#      before asking again, and the new job form (a person's press) asks at once. Only a 200 answer with no key is ''
h = sub(h, "var PMAP = null, PMARK = {}, MAPSEQ = 0, GKEY = null;", "var PMAP = null, PMARK = {}, MAPSEQ = 0, GKEY = null, GKEYT = 0;")
h = sub(h, "async function mapKey(){\n  if(GKEY != null) return GKEY;\n"
           "  try{ var r = await withTimeout(fetch('/api/config')); var j = await withTimeout(r.json()); GKEY = (j && j.googleMapsKey) || ''; }catch(e){ GKEY = ''; }",
        "async function mapKey(fresh){\n  if(GKEY != null) return GKEY;\n"
        "  /* perch 16: a key that could not be read is not kept (GKEY stays null); the Map's lookups wait GKEYT out, a press\n"
        "     of the new job form (fresh) asks again at once. Only a 200 answer without a key means there is none */\n"
        "  if(!fresh && Date.now() < GKEYT) return '';\n"
        "  try{ var r = await withTimeout(fetch('/api/config')); if(!r || !r.ok) throw new Error('config ' + (r && r.status)); var j = await withTimeout(r.json()); GKEY = (j && j.googleMapsKey) || ''; }"
        "catch(e){ GKEY = null; GKEYT = Date.now() + (navigator.onLine === false ? 0 : 30000); return ''; }")

# ---- 7. a job not sent yet opens at once (nothing on the server to wait for)
h = sub(h, "  var seq = ++OPENSEQ, nav = NAVSEQ, first = true, mine = function(){ return seq === OPENSEQ && pid === S.pid; };\n",
        "  var seq = ++OPENSEQ, nav = NAVSEQ, first = true, mine = function(){ return seq === OPENSEQ && pid === S.pid; };\n"
        "  /* perch 16: a job made on this phone and not sent yet has nothing on the server to wait for: its page opens at once */\n"
        "  var pj = S.clients.find(function(x){ return x.id === pid; });\n"
        "  if(pj && pj._q && QM[pj._q] && !QM[pj._q].lg){ S.pbusy = false; S.chatBusy = false; S.pgen = QG; S.sgen = QG;\n"
        "    ['before', 'build', 'after', 'insp'].forEach(function(k){ S.fc[k] = 0; S.fcg[k] = QG; }); renderProfile(); window.scrollTo(0, 0); return; }\n")

# ---- the app's clicks: Add name, and New job in the computer's Clients header
h = sub(h, "#shoot,#upBtn,#libBtn,#earlier,#call,#menuBtn,#stageChip,#jobBtn');", "#shoot,#upBtn,#libBtn,#earlier,#call,#menuBtn,#stageChip,#jobBtn,#addName,#njDesk');")
h = sub(h, "  if(t.id === 'jobBtn') return openJobSheet();\n",
        "  if(t.id === 'jobBtn') return openJobSheet();\n  if(t.id === 'addName') return openNameSheet();   /* perch 16 */\n  if(t.id === 'njDesk') return openChooser(true);\n")

# ---- 2. the chooser: New job here at its top, and the form in the same sheet
h = sub(h, "function openChooser(){\n  closeOver(); scrim();", "function openChooser(form){\n  closeOver(); scrim();")
# after the review: the chooser and the form each add one history entry, so the browser's Back steps back inside Perch;
# closing them another way takes the entries off again
h = sub(h, "function closeOver(keepShot){ if(!keepShot) S.shot = null;", "function closeOver(keepShot){ njHistOff(); if(!keepShot) S.shot = null;")
h = sub(h, "  p.innerHTML = '<h3>Photos for which client?</h3><p id=\"chnote\">' + esc(chooserNote('')) + '</p>' +\n"
           "    '<label class=\"search\" style=\"margin-bottom:6px\">' + ICON.search + '<input id=\"chq\" type=\"search\" placeholder=\"Name, address or phone\" aria-label=\"Search clients\"></label><div id=\"chrows\">' + chooserRows('') + '</div>';\n",
        "  p.innerHTML = chooserHtml();\n")
h = sub(h, "document.getElementById('chnote').textContent = chooserNote(e.target.value); } });",
        "document.getElementById('chnote').textContent = chooserNote(e.target.value); return; } njInput(e); });")
h = sub(h, "  p.addEventListener('click', function(e){ var t = e.target.closest('[data-choose]'); if(!t) return; S.from",
        "  p.addEventListener('click', function(e){ var t = e.target.closest('[data-choose]'); if(!t) return njClick(e); S.from")
h = sub(h, "  if(!S.here && navigator.geolocation) navigator.geolocation.getCurrentPosition(function(g){\n    S.here = { lat: g.coords.latitude, lng: g.coords.longitude };\n    var box = document.getElementById('chrows')",
        "  if(!form && !S.here && navigator.geolocation) navigator.geolocation.getCurrentPosition(function(g){\n    S.here = { lat: g.coords.latitude, lng: g.coords.longitude };\n    var box = document.getElementById('chrows')")

NJ_JS = r"""  njPush();   /* perch 16, after the review: Back closes the chooser instead of leaving Perch */
  if(form) njShow(p, true);
}
/* ---- perch 16 (5 Dec 2026): a new job from the camera. "New job here" at the top of the chooser opens a short form in
   the same sheet: the address (filled in from where the phone is, editable), an optional name and phone, where the lead
   came from (required; this device's last pick is chosen) and the work (optional). The job is made the way the Cardinal
   app makes one (a projects row at Lead, then a line in audit_events); the sales rep and the PO are filled in by the
   database. It goes into the photo queue first, so it works with no signal: it shows at once, its page and the camera
   work, and its photos wait for it and go after it. At a computer the same form is "New job", with no camera ---- */
var NJ = null, QJOBP = {};
/* the Cardinal app's lead sources (CR_LEAD_SOURCES), in its order */
var NJSRC = ['Door knock', 'Referral', 'Google / website', 'Yard sign', 'Repeat customer', 'Storm canvass', 'Facebook / social',
  'Commercial', 'Direct Mailings', 'Door hanger', 'Habitat - Dayton', 'Non Profit', 'Real-estate', 'Real-estate: Kitty Hawk',
  'Roofle', 'Telemarketing', 'Truck', 'Other'];
var NJWORK = ['Roofing', 'Siding', 'Gutters', 'Windows'];
function chooserHtml(){
  return '<h3>Photos for which client?</h3><p id="chnote">' + esc(chooserNote('')) + '</p>' +
    '<button class="big solid" id="njOpen">' + ICON.plus + (noCam() ? 'New job' : 'New job here') + '</button>' +
    '<label class="search" style="margin-bottom:6px">' + ICON.search + '<input id="chq" type="search" placeholder="Name, address or phone" aria-label="Search clients"></label><div id="chrows">' + chooserRows('') + '</div>';
}
/* after the review: the browser's Back (Android's back gesture, a swipe back) with the chooser or the form open steps
   back inside Perch - the form to the chooser, the chooser closed - instead of leaving Perch with what was typed. Each
   adds one history entry; a sheet closed any other way takes its entries off again (NJSELF: that Back is Perch's own) */
var NJH = 0, NJSELF = 0;
function njPush(){ try{ history.pushState({ perchPick: 1 }, ''); NJH++; }catch(e){} }
function njHistOff(){ if(!NJH) return; var n = NJH; NJH = 0; NJSELF = Date.now() + 1500; try{ history.go(-n); }catch(e){ NJSELF = 0; } }
window.addEventListener('popstate', function(){
  if(NJSELF){ var s = NJSELF; NJSELF = 0; if(Date.now() < s) return; }
  if(!NJH) return;
  NJH--;
  var sh = document.getElementById('pick');
  if(NJH && sh && NJ && !NJ.only) return njList(sh, true);
  NJH = 0; if(NJ){ NJ.seq++; NJ = null; } closeOver();
});
/* after the review: a quick second tap (a double tap) on Start job lands on whatever took the sheet's place - the camera
   button, From phone. For a moment after the sheet closes, a tap at the same spot does nothing */
var NJTAP = null;
function njGuard(e){ NJTAP = { until: Date.now() + 400, x: e ? e.clientX || 0 : 0, y: e ? e.clientY || 0 : 0 }; }
window.addEventListener('click', function(e){
  if(!NJTAP || !e.isTrusted) return;
  if(Date.now() > NJTAP.until){ NJTAP = null; return; }
  if(Math.abs((e.clientX || 0) - NJTAP.x) <= 40 && Math.abs((e.clientY || 0) - NJTAP.y) <= 40){ e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
function njList(sh, popped){
  /* the form's own Back takes its history entry off (a Back of the browser's took it already) */
  if(!popped && NJH > 1){ NJH--; NJSELF = Date.now() + 1500; try{ history.back(); }catch(e){ NJSELF = 0; } }
  if(NJ) NJ.seq++; NJ = null; sh.setAttribute('aria-label', 'Photos for which client'); sh.innerHTML = chooserHtml(); sh.scrollTop = 0; var b = document.getElementById('njOpen'); if(b) b.focus(); }
function njLast(){ try{ var v = localStorage.getItem('perch.lsrc') || ''; return NJSRC.indexOf(v) !== -1 ? v : ''; }catch(e){ return ''; } }
function njShow(sh, only){
  if(NJ) NJ.seq++;
  if(!only) njPush();   /* opened from the chooser: one more history entry, so Back returns to the chooser */
  NJ = { only: !!only, seq: 0, fix: null, at: null, fill: '', parts: null, src: njLast(), seen: '', t: null, busy: false };
  var cam = !noCam(), chip = function(attr, v, on){ return '<button type="button" class="chip" ' + attr + '="' + esc(v) + '" aria-pressed="' + on + '">' + esc(v) + '</button>'; };
  sh.setAttribute('aria-label', 'New job');
  sh.innerHTML = '<div class="njhead"><button type="button" class="iconbtn" id="njBack" aria-label="' + (only ? 'Close' : 'Back to the clients') + '">' + (only ? ICON.x : ICON.back) + '</button><h3>' + (cam ? 'New job here' : 'New job') + '</h3></div>' +
    '<p>It goes into the Cardinal app as a Lead.</p>' +
    '<label class="field">Address<input id="njAddr" type="text" autocomplete="street-address" placeholder="Street, city, state zip" enterkeyhint="next"></label>' +
    '<div class="njwhere"><span id="njWhere" aria-live="polite"></span><button type="button" class="dbtn" id="njLoc">' + ICON.pin + 'Use my location</button></div>' +
    '<div id="njDup"></div>' +
    '<label class="field">Name<span class="njopt">optional</span><input id="njName" type="text" autocomplete="off" placeholder="Add later" enterkeyhint="next"></label>' +
    '<label class="field">Phone<span class="njopt">optional</span><input id="njPhone" type="tel" inputmode="tel" autocomplete="off" enterkeyhint="done"></label>' +
    '<fieldset class="njset"><legend>Where did this lead come from?</legend><div class="njchips" id="njSrc">' + NJSRC.map(function(s){ return chip('data-src', s, NJ.src === s); }).join('') + '</div></fieldset>' +
    '<fieldset class="njset"><legend>What work?<span class="njopt">optional</span></legend><div class="njchips" id="njWork">' + NJWORK.map(function(s){ return chip('data-trade', s, false); }).join('') + '</div></fieldset>' +
    '<p class="msg" id="njErr" role="alert"></p>' +
    (cam ? '<button class="big solid" id="njGo">' + ICON.cam + 'Start job and take photos</button><button class="big" id="njMake">Start job</button>'
      : '<button class="big solid" id="njMake">' + ICON.plus + 'Start job</button>');
  sh.scrollTop = 0;
  /* on a phone the keyboard stays down (the address fills itself in); at a computer the typing starts in the address */
  var f = document.getElementById(cam ? 'njBack' : 'njAddr'); if(f) f.focus();
  njLocate(false);
}
function njSay(t, bad){ var w = document.getElementById('njWhere'); if(w){ w.textContent = t || ''; w.classList.toggle('bad', !!(t && bad)); } }
function njErr(t){ var e = document.getElementById('njErr'); if(e) e.textContent = t || ''; }
function njNorm(a){ return String(a || '').replace(/\s+/g, ' ').trim().replace(/,?\s*(USA|United States)$/i, ''); }
/* where the phone is, then the address there. At a computer only when the browser already gives the place (no
   question pops up) or when Use my location is pressed */
function njLocate(force){
  if(!NJ) return;
  var seq = ++NJ.seq, desk = noCam();
  if(!navigator.geolocation){ njSay(desk && !force ? '' : 'Location is off. Type the address.'); return; }
  var ask = function(){
    if(!NJ || seq !== NJ.seq) return;
    njSay('Finding the address…');
    try{ navigator.geolocation.getCurrentPosition(function(g){
        if(!NJ || seq !== NJ.seq) return;
        var pt = { lat: +(+g.coords.latitude).toFixed(6), lon: +(+g.coords.longitude).toFixed(6) };
        NJ.fix = pt; njDupPaint();
        revGeo(pt.lat, pt.lon).then(function(r){
          if(!NJ || seq !== NJ.seq) return;
          var a = document.getElementById('njAddr'); if(!a) return;
          if(!r){ njSay(a.value.trim() ? '' : navigator.onLine === false ? 'No signal to look up the address. Type it.' : 'Couldn’t find the address here. Type it.'); return; }
          if(force || !a.value.trim() || njNorm(a.value) === NJ.fill) a.value = r.line;
          NJ.fill = r.line; NJ.parts = r.parts; NJ.at = pt;
          njSay(njNorm(a.value) === r.line ? 'Address from where you are.' : ''); njDupPaint();
        });
      }, function(){ if(NJ && seq === NJ.seq) njSay('Location is off. Type the address.'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: force ? 0 : 30000 });
    }catch(e){ njSay(''); }
  };
  if(desk && !force){
    try{ if(navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(function(s){ if(s && s.state === 'granted') ask(); }, function(){}); }catch(e){}
    return;
  }
  ask();
}
/* 4. the address at a point: Google's reverse lookup through the key the map already uses. The first answer in the
   US, ", USA" dropped, split the way the Cardinal app splits a Google address (crAddrParts: the number and the route's
   long name, the town, the state's short name, the zip). Any failure gives null and the field stays as it is. The form
   is a person's press, so a key that could not be read a moment ago is asked for again (mapKey's fresh) */
async function revGeo(lat, lon){
  try{
    var key = await mapKey(true); if(!key) return null;
    var r = await withTimeout(fetch('https://maps.googleapis.com/maps/api/geocode/json?latlng=' + (+lat).toFixed(6) + ',' + (+lon).toFixed(6) + '&key=' + encodeURIComponent(key)), 8000);
    if(!r || !r.ok) return null;
    var j = await withTimeout(r.json(), 8000);
    if(!j || j.status !== 'OK' || !Array.isArray(j.results)) return null;
    var us = j.results.filter(function(x){ return (x.address_components || []).some(function(c){ return (c.types || []).indexOf('country') !== -1 && c.short_name === 'US'; }); });
    var best = us.filter(function(x){ return (x.types || []).some(function(t){ return t === 'street_address' || t === 'premise' || t === 'subpremise'; }); })[0] || us[0];
    if(!best) return null;
    var line = njNorm(best.formatted_address); if(!line) return null;
    var cs = best.address_components || [], g = function(t, sh){ var c = cs.filter(function(x){ return (x.types || []).indexOf(t) !== -1; })[0]; return c ? String(sh ? c.short_name : c.long_name) : ''; };
    return { line: line, parts: { street: [g('street_number'), g('route')].filter(Boolean).join(' '), city: g('locality') || g('sublocality') || g('postal_town'), state: g('administrative_area_level_1', true), zip: g('postal_code') } };
  }catch(e){ return null; }
}
/* a typed "street, city, ST zip" (a comma or a space before the state) */
function njSplit(a){
  var p = njNorm(a).split(',').map(function(x){ return x.trim(); }).filter(Boolean), o = { street: p.shift() || '', city: '', state: '', zip: '' };
  var rest = p.join(', '), m = /^(?:(.*?)[,\s]+)?([A-Za-z]{2})(?:\s+(\d{5}(?:-\d{4})?))?$/.exec(rest), z = /^(.*?)[,\s]*(\d{5}(?:-\d{4})?)$/.exec(rest);
  if(m){ o.city = (m[1] || '').replace(/,\s*$/, '').trim(); o.state = m[2].toUpperCase(); o.zip = m[3] || ''; }
  else if(z){ o.city = z[1].replace(/,\s*$/, '').trim(); o.zip = z[2]; }
  else o.city = rest;
  return o;
}
function njIsFill(a){ return !!NJ && !!NJ.fill && njNorm(a) === NJ.fill; }
function njPartsOf(a){ return njIsFill(a) && NJ.parts ? NJ.parts : njSplit(a); }
/* 5. the same street line: house number and street name, lower case, St/Street, Rd/Road, Dr/Drive, Ave/Avenue,
   Ct/Court and Ln/Lane taken as one. After the review also the directions (N/North ... SW/Southwest) and the other
   common endings (Blvd, Pl, Cir, Pkwy, Ter, Trl, Hwy, Sq, Wy) */
var NJABBR = { st: 'street', rd: 'road', dr: 'drive', ave: 'avenue', av: 'avenue', ct: 'court', ln: 'lane', blvd: 'boulevard', pl: 'place', cir: 'circle',
  pkwy: 'parkway', pky: 'parkway', ter: 'terrace', trl: 'trail', hwy: 'highway', sq: 'square', wy: 'way',
  n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest', se: 'southeast', sw: 'southwest' };
function njKey(s){
  var w = String(s || '').toLowerCase().replace(/[.,#]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if(w.length < 2 || !/^\d/.test(w[0])) return '';
  return w.map(function(x){ return NJABBR[x] || x; }).join(' ');
}
/* the point to compare: where the phone is, while the address is the one found there (or still empty) */
function njPoint(a){ if(!NJ) return null; if(njIsFill(a)) return NJ.at || NJ.fix; return njNorm(a) ? null : NJ.fix; }
function njDups(a){
  if(!NJ) return [];
  /* the street line both as split (for a found address, Google's long names) and as the field shows it (short names) */
  var pt = njPoint(a), pr = njNorm(a) ? njPartsOf(a) : null, k = pr ? njKey(pr.street || njNorm(a).split(',')[0]) : '', k2 = njKey(njNorm(a).split(',')[0]), out = [];
  S.clients.forEach(function(p){ var d = null, pk = njKey(street(p));
    if(pt){ var g = geoCached(p); if(g) d = distMi(pt, g); }
    if((d != null && d <= 0.0373) || (!!pk && (pk === k || pk === k2))) out.push({ p: p, d: d == null ? 1 : d }); });   /* about 60 m */
  return out.sort(function(x, y){ return x.d - y.d; }).slice(0, 3).map(function(x){ return x.p; });
}
function njDupPaint(){
  var box = document.getElementById('njDup'), a = document.getElementById('njAddr'); if(!box || !a || !NJ) return [];
  var d = njDups(a.value), sig = d.map(function(p){ return p.id; }).join();
  if(box.getAttribute('data-sig') !== sig){ box.setAttribute('data-sig', sig);
    box.innerHTML = d.length ? '<div class="njdup" role="status"><b>Already a client here?</b>' + d.map(function(p){ return '<div class="njdrow"><span>' + esc(p.name || 'No name') + ' · ' + esc(street(p) || place(p) || 'No address yet') + '</span><button type="button" class="dbtn" data-dup="' + esc(p.id) + '">Use this one</button></div>'; }).join('') + '<small>Or start a new job below.</small></div>' : ''; }
  return d;
}
function njInput(e){ if(!NJ || !e.target || e.target.id !== 'njAddr') return; njErr('');
  /* the line under the address says where it came from only while it is still the one found there */
  var w = document.getElementById('njWhere'); if(w && /^Address from where you are|^Type the address/.test(w.textContent)) njSay(njIsFill(e.target.value) ? 'Address from where you are.' : '');
  clearTimeout(NJ.t); NJ.t = setTimeout(njDupPaint, 250); }
function njClick(e){
  var t = e.target.closest('#njOpen,#njBack,#njLoc,#njGo,#njMake,[data-src],[data-trade],[data-dup]'), sh = document.getElementById('pick'); if(!t || !sh) return;
  if(t.id === 'njOpen') return njShow(sh, false);
  if(!NJ) return;
  if(t.id === 'njBack'){ if(NJ.only){ NJ.seq++; NJ = null; return closeOver(); } return njList(sh); }
  if(t.id === 'njLoc') return njLocate(true);
  if(t.hasAttribute('data-src')){ NJ.src = t.getAttribute('data-src'); [].forEach.call(sh.querySelectorAll('[data-src]'), function(b){ b.setAttribute('aria-pressed', String(b === t)); }); njErr(''); return; }
  if(t.hasAttribute('data-trade')){ t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true')); return; }
  if(t.hasAttribute('data-dup')){ var id = t.getAttribute('data-dup'); S.from = S.view === 'home' ? 'home' : S.view === 'recents' ? 'recents' : 'list'; NJ.seq++; NJ = null; closeOver(); njGuard(e); openClient(id); if(!noCam()) camOpen(); return; }
  if(t.id === 'njGo' || t.id === 'njMake') return njCreate(t.id === 'njGo', e);
}
function njRead(){
  var A = document.getElementById('njAddr'), addr = njNorm(A && A.value);
  /* said under the address too, where the focus goes (the line at the buttons may be out of view by then), in red.
     After the review: a street line with no letter or number in it (", ,") is no address */
  if(!addr || !/[A-Za-z0-9]/.test(addr.split(',')[0])){ njErr('Type the address, or tap Use my location.'); njSay('Type the address, or tap Use my location.', true); if(A) A.focus(); return null; }
  if(!NJ.src){ njErr('Pick where this lead came from.'); var c = document.querySelector('#njSrc .chip'); if(c) c.focus(); return null; }
  var fill = njIsFill(addr), pr = njPartsOf(addr);
  return { address: addr, name: String((document.getElementById('njName') || {}).value || '').replace(/\s+/g, ' ').trim(), phone: String((document.getElementById('njPhone') || {}).value || '').trim(),
    street: pr.street || addr.split(',')[0].trim(), city: pr.city || '', state: pr.state || '', zip: pr.zip || '', src: NJ.src,
    trades: [].map.call(document.querySelectorAll('#njWork [aria-pressed="true"]'), function(b){ return b.getAttribute('data-trade'); }),
    geo: fill && NJ.at ? { lat: NJ.at.lat, lon: NJ.at.lon } : null };
}
/* 3, 6, 7. made on the phone at once (all in the press, so the camera may open), then sent by the queue */
function njCreate(cam, ev){
  if(!NJ || NJ.busy || !S.user) return;
  var f = njRead(); if(!f) return;
  var d = njDups(f.address), sig = d.map(function(p){ return p.id; }).join();
  if(d.length && NJ.seen !== sig){
    NJ.seen = sig; njDupPaint(); var bx = document.querySelector('#njDup .njdup'); if(bx) bx.classList.add('on'); njErr('Already a client here? Tap Use this one, or Start job again to make a new one.');
    var u = document.querySelector('#njDup [data-dup]'); if(u){ try{ u.scrollIntoView({ block: 'center' }); }catch(e){} u.focus(); } return;
  }
  NJ.busy = true;
  var pid = qId(), now = Date.now(), at = new Date(now).toISOString(), nm = f.name || f.street;
  var c = { stage_since: at, t_Lead: at, lead_source: f.src };
  if(f.trades.length) c.trades = f.trades;
  if(f.geo) c.geo = f.geo;
  c.created_in = 'perch';
  if(!f.name) c.name_later = true;
  var row = { id: pid, name: nm, address: f.address, street: f.street || null, city: f.city || null, state: f.state || null, zip: f.zip || null, phone: f.phone, email: '', notes: '', stage: 'Lead', created_by: S.user.email, checklist: JSON.stringify(c) };
  var it = { id: qId(), kind: 'project', needs: [], seq: now * 100 + (QSEQ++ % 100), at: at, email: myEmail(), by: S.user.email, pid: pid, row: row, audit: 'Lead created in Perch — ' + nm, tries: 0, err: '', next: 0, hold: 0 };
  try{ localStorage.setItem('perch.lsrc', f.src); }catch(e){}
  var m = qMirror(it); m._put = 1;
  QJOBP[pid] = qPutJob(it).then(function(w){ delete m._put; if(w === 'mem') m._mem = 1; qPost(); qPaint(); qBadges(); qKick(); return w; });
  qJobsMerge(); saveLast();
  S.from = S.view === 'home' ? 'home' : S.view === 'recents' ? 'recents' : 'list';
  NJ.seq++; NJ = null; closeOver(); njGuard(ev);
  openClient(pid);
  if(cam && !noCam()) camOpen();
  qPaint();
}
function qPutJob(it){
  var rec = qClean(it);
  return qTx(['items'], 'readwrite', function(t){ if(!t) throw new Error('no db'); t.objectStore('items').put(rec); }).then(function(){ return 'db'; }, function(){ qMem().items[it.id] = rec; return 'mem'; });
}
function qJobMine(m){ var me = myEmail(); return !!m && !!me && m.kind === 'project' && String(m.email || '').toLowerCase() === me; }
function qJobNeeds(pid){ return Object.keys(QM).filter(function(k){ var m = QM[k]; return m.kind === 'project' && m.pid === pid && !m.lg && !m.gone; }); }
/* the jobs waiting in the queue are in the client list, first, tagged; one that landed loses its tag */
function qJobsMerge(){
  var me = myEmail(), add = [], ch = false; if(!me) return false;
  Object.keys(QM).forEach(function(k){ var m = QM[k]; if(!qJobMine(m) || m.lg || m.gone || !m.row) return;
    var p = S.clients.find(function(x){ return x.id === m.pid; });
    if(p){ if(p._q !== m.id){ p._q = m.id; ch = true; } return; }
    var r = m.row; p = { id: m.pid, name: r.name, address: r.address, street: r.street, city: r.city, state: r.state, zip: r.zip, phone: r.phone, stage: 'Lead', checklist: r.checklist, updated_at: m.at, created_at: m.at, _q: m.id };
    add.push(p); if(!S.evidence[p.id]) S.evidence[p.id] = { inspected: false, crewStarted: false }; });
  S.clients.forEach(function(p){ if(p._q && (!QM[p._q] || QM[p._q].lg)){ delete p._q; ch = true; } });
  if(add.length){ S.clients = add.sort(function(a, b){ return a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0; }).concat(S.clients); ch = true; }
  return ch;
}
/* one job: 'done' once its row is there. An "id already exists" answer means it went before and the answer was lost */
async function qSendJob(it, ep){
  var me = String(it.email || '').toLowerCase();
  var still = function(){ if(QOUT || ep !== QEPOCH || !S.user || myEmail() !== me){ var x = new Error('signed out while sending'); x.qpause = true; throw x; } };
  still();
  var who = await qWho(); still();
  if(who === null) throw new Error('timeout: the sign-in could not be checked');
  if(who !== me){ var x2 = new Error('someone else is signed in'); x2.qpause = true; throw x2; }
  /* after the review: the row as the phone holds it now (an Add name while the queue was reading it is not lost) */
  var cur = await qGet(it.id); still();
  if(cur && cur.row){ it.row = cur.row; if(cur.audit) it.audit = cur.audit; }
  var ins;
  try{ ins = await withTimeout(sb.from('projects').insert(it.row), 30000 * qScale()); }catch(e){ ins = { error: e }; }
  if(!ins || !ins.error) return 'done';
  var e1 = ins.error, txt = qErrText(e1) + ' ' + String(e1.code || '');
  if(ins.status){ try{ e1.qstatus = ins.status; }catch(e4){} }
  if(/23505|duplicate key|already exists/i.test(txt) && /pkey|\(id\)|already exists/i.test(txt)) return 'done';
  try{ var r = await withTimeout(sb.from('projects').select('id').eq('id', it.pid).limit(1), 20000); if(r && !r.error && Array.isArray(r.data) && r.data.length) return 'done'; }catch(e2){}
  if(qErrText(e1) === 'timeout'){ try{ e1.qslow = true; }catch(e3){} }
  throw e1;
}
/* after the review: what the database said no to (its row rule, a value or a field it will not take, a bad request)
   waits for Retry; a server or gateway error (5xx, an HTML page), a sign-in token to renew (401) or anything unknown
   is tried again by itself, the way a photo is */
function qJobRefused(e){
  var c = String((e && e.code) || ''), s = +(e && e.qstatus) || 0, t = qErrText(e);
  if(s >= 500 || /internal server error|bad gateway|service unavailable|gateway time-?out|<html/i.test(t)) return false;
  return /^(42501|23502|23503|23505|23514|22P02|22001|22003|22007|22008|PGRST1\d\d|PGRST2\d\d)$/.test(c) || /row-level security|violates|invalid input/i.test(t) || s === 400 || s === 403;
}
/* the item as the phone's queue holds it (null when it is not there or the read failed) */
function qGet(id){
  var mm = qMem().items[id]; if(mm) return Promise.resolve(mm);
  return qTx(['items'], 'readonly', function(t, out){ if(!t) return; var r = t.objectStore('items').get(id); r.onsuccess = function(){ out.v = r.result; }; }).then(function(v){ return v || null; }, function(){ return null; });
}
/* a job marked landed that the phone could not take off its queue: it counts as sent, is never sent again, and is
   taken off once more (once per tab) */
function qJobSeen(m){ if(!m || m.kind !== 'project' || !m.landed) return; if(!m.lg) m.lg = ++QG; if(!m._dt){ m._dt = 1; qDel(m.id); } }
/* the job is in: the audit line (a failure there changes nothing), the tag goes, its photos may go now. After the
   review: marked landed in the queue first, so a phone that cannot take it off never sends it or its audit line twice;
   the line is cut at 300 characters, as the Cardinal app's auditLog() cuts it */
async function qJobDone(m){
  m.lg = ++QG;
  var p = S.clients.find(function(x){ return x.id === m.pid; }); if(p) delete p._q;
  await qPatch(m.id, { landed: 1 });
  try{ sb.from('audit_events').insert({ email: m.by, type: 'lead', detail: String(m.audit || '').slice(0, 300), project_id: m.pid }).then(function(){}, function(){}); }catch(e){}
  qBadges(); qPaint();
  await qDel(m.id); m._dt = 1; qPost(); saveLast();
}
function jwState(p){ var m = p && p._q ? QM[p._q] : null; return !m || m.lg || m.gone ? '' : qState(m); }
function jwHtml(p, rt){ var s = jwState(p); if(!s) return '';
  return '<span class="jtag' + (s === 'bad' ? ' bad' : '') + '">' + (s === 'busy' ? 'Sending…' : s === 'bad' ? 'Couldn’t send' : 'Waiting to send') + '</span>' + (rt && s === 'bad' ? '<button class="retry" data-qretry="' + esc(p._q) + '">Retry</button>' : ''); }
function jw(p, rt){ var x = jwHtml(p, rt); return x ? '<span class="jw" data-jw="' + esc(p.id) + '" data-s="' + jwState(p) + '"' + (rt ? ' data-rt="1"' : '') + '>' + x + '</span>' : ''; }
function jwSync(){
  [].forEach.call(document.querySelectorAll('.jw[data-jw]'), function(w){ var id = w.getAttribute('data-jw'), p = S.clients.find(function(x){ return x.id === id; }), s = jwState(p);
    if(w.getAttribute('data-s') !== s){ w.setAttribute('data-s', s); w.innerHTML = jwHtml(p, w.hasAttribute('data-rt')); } });
}
/* a job made with no name: the street is its title until a name is added (and only while the name is still the street) */
function laterOf(p){ var c = ck(p); return !!c.name_later && (!p.name || p.name === street(p) || p.name === p.street); }
function titleOf(p){ return laterOf(p) ? (street(p) || p.name || 'No name') : (p.name || 'No name'); }
function cityLine(p){ var t = [p.state, p.zip].filter(Boolean).join(' '); return [p.city, t].filter(Boolean).join(', ') || place(p); }
function pmetaHtml(p){
  var c = ck(p), src = c.created_in === 'perch' && c.lead_source ? String(c.lead_source) : '', later = laterOf(p), j = jw(p, true);
  if(!src && !later && !j) return '';
  return '<div class="pmeta">' + (src ? '<span class="lsrc">' + esc(src) + '</span>' : '') + j + (later ? '<button class="addname" id="addName">' + ICON.plus + 'Add name</button>' : '') + '</div>';
}
function openNameSheet(){
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p) return;
  closeOver(); scrim();
  var el = document.createElement('section'); el.className = 'pick'; el.id = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Add the client’s name');
  el.innerHTML = '<h3>Add the client’s name</h3><p>' + esc(street(p) || place(p)) + '</p><label class="field">Name<input id="nmIn" type="text" autocomplete="off" enterkeyhint="done"></label><p class="msg" id="nmErr" role="alert"></p>' +
    '<button class="big solid" id="nmSave">Save name</button><button class="big" id="nmClose">Cancel</button>';
  document.body.appendChild(el);
  var save = function(){ nameSave(p.id); };
  document.getElementById('nmSave').onclick = save; document.getElementById('nmClose').onclick = function(){ closeOver(); };
  document.getElementById('nmIn').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); save(); } });
  document.getElementById('nmIn').focus();
}
/* Add name: projects.name, and name_later off. A job still waiting to send gets it in the queued row instead */
async function nameSave(pid){
  var inp = document.getElementById('nmIn'), er = document.getElementById('nmErr'), b = document.getElementById('nmSave');
  var nm = String((inp && inp.value) || '').replace(/\s+/g, ' ').trim();
  if(!nm){ if(er) er.textContent = 'Type the name first.'; if(inp) inp.focus(); return; }
  var p = S.clients.find(function(x){ return x.id === pid; }); if(!p) return closeOver();
  if(b){ b.disabled = true; b.textContent = 'Saving…'; }
  try{
    var m = p._q ? QM[p._q] : null;
    if(m && !m.lg && QBUSY === m.id){ try{ await withTimeout(QRUN, 35000); }catch(e0){} m = p._q ? QM[p._q] : null; }
    var c = ck(p); delete c.name_later; var cl = JSON.stringify(c);
    if(m && !m.lg){ await qPatch(m.id, { row: Object.assign({}, m.row, { name: nm, checklist: cl }), audit: 'Lead created in Perch — ' + nm }); qPost(); }
    else {
      var r = await withTimeout(sb.from('projects').select('checklist').eq('id', pid).limit(1), 15000); if(r && r.error) throw r.error;
      var c2 = {}; try{ c2 = JSON.parse((r && r.data && r.data[0] && r.data[0].checklist) || p.checklist || '{}') || {}; }catch(e1){}
      delete c2.name_later; cl = JSON.stringify(c2);
      /* after the review: the row comes back, so a change the row rules let through to nothing (0 rows) is not called saved */
      var u = await withTimeout(sb.from('projects').update({ name: nm, checklist: cl }).eq('id', pid).select('id'), 15000); if(u && u.error) throw u.error;
      if(!u || !Array.isArray(u.data) || !u.data.length){ var x0 = new Error('not saved'); x0.nmRefused = true; throw x0; }
    }
    p.name = nm; p.checklist = cl; saveLast(); closeOver(); toast('Name saved.');
    if(S.pid === pid && (S.view === 'profile' || S.view === 'gallery')) profilePaint();
  }catch(e){
    if(b){ b.disabled = false; b.textContent = 'Save name'; }
    if(er) er.textContent = e && e.nmRefused ? 'Couldn’t save the name. Add it in the Cardinal app.' : navigator.onLine === false ? 'No signal. Try again when it’s back.' : 'Couldn’t save the name. Try again.';
  }
}
function openPick(){"""
assert U not in NJ_JS
h = sub(h, "  }, function(){}, { timeout: 8000, maximumAge: 60000 });\n}\nfunction openPick(){", "  }, function(){}, { timeout: 8000, maximumAge: 60000 });\n" + NJ_JS)
assert NBSP not in h
assert h.count(U) == U0 - U_CUT, (h.count(U), U0, U_CUT)   # the only escapes that went are the ones in the old drawer block
assert not re.search(r'insurance|retail', h, re.I)
save(T_HTML, h)


# ------------------------------------------------------------------------------------------------ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'DESKOPEN16' not in g
G_U0 = g.count(U)

# the fake database: the made-up long names (?long, from main's perch 10a gate); a projects insert that can be refused
# (__projRefuse) and answers "already exists" for an id it has; an update of a projects row
g = sub(g, "  projects.push({ id: 'g7', name: 'Test Gum', address: '7 Gum St, Dayton, OH', street: '7 Gum St', city: 'Dayton', phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(7) });\n",
        "  projects.push({ id: 'g7', name: 'Test Gum', address: '7 Gum St, Dayton, OH', street: '7 Gum St', city: 'Dayton', phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(7) });\n"
        "  /* perch 16, from perch 10a: made-up clients with very long names and addresses, one with no spaces at all, and a crew\n"
        "     name with none, only where a check asks for them (?long) */\n"
        "  if (location.search.indexOf('long') !== -1) {\n"
        "    projects.push({ id: 'l8', name: 'Test Longfellow-Featherstonehaugh/Wolfeschlegelsteinhausen and the Abernathy-Kowalczyk Family Trust', address: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876, Testville Heights, OH 45999', street: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876', city: 'Testville Heights', phone: '(937) 555-0199', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Roofing', 'Siding', 'Gutters', 'Windows'] }), updated_at: iso(0.5) });\n"
        "    projects.push({ id: 'l9', name: 'Testnamewithnospacesatallsoitcannotwrapanywhereonthephonescreen', address: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline, Testville, OH', street: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline', city: 'Testville', phone: '(937) 555-0198', stage: 'Approved', checklist: JSON.stringify({ trades: ['Roofing'] }), updated_at: iso(0.4) });\n"
        "    photos.push({ id: 'q0', project_id: 'l9', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'testcrewmemberwithaverylongnameandnospacesatall@cardinal.test', created_at: iso(0.05), source: 'camera', taken_at: iso(0.05) });\n"
        "  }\n")
g = sub(g, "calls.inserts.push({ table: name, row, ups: calls.uploads.length, as: window.__auth ? who() : undefined }); if (window.__srvMode && name === 'project_photos') return window.__srv('insert', row);",
        "calls.inserts.push({ table: name, row, ups: calls.uploads.length, as: window.__auth ? who() : undefined }); if (window.__srvMode && name === 'project_photos') return window.__srv('insert', row);"
        " if (name === 'projects') { if (window.__projRefuse) return Promise.resolve({ data: null, error: { code: '42501', message: 'new row violates row-level security policy for table \"projects\"', details: null, hint: null }, status: 403, statusText: 'Forbidden' });"
        " if (window.__proj5xx > 0) { window.__proj5xx--; return Promise.resolve({ data: null, error: { message: 'Internal Server Error', code: '', details: null, hint: null }, status: 500, statusText: 'Internal Server Error' }); }"
        " if (window.__proj502 > 0) { window.__proj502--; return Promise.resolve({ data: null, error: { message: '<html><head><title>502 Bad Gateway</title></head><body>502 Bad Gateway</body></html>', code: '', details: null, hint: null }, status: 502, statusText: 'Bad Gateway' }); }"
        " if (projects.some(p => p.id === row.id)) return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint \"projects_pkey\"', details: null, hint: null }, status: 409, statusText: 'Conflict' }); projects.push(Object.assign({ created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, row)); return Promise.resolve({ data: null, error: null, status: 201, statusText: 'Created' }); }")
# the perch 16 review's cases: a server error that passes (__proj5xx, __proj502, above, the shapes supabase-js gives for a
# 500 and a proxy's HTML page); an update that asks for its rows back gets them, and one the row rules let through to
# nothing (__projNoUpd) gets none, as PostgREST answers; a check's own made-up clients (__projAdd)
g = sub(g, "      select(_c, o) { st.count = !!(o && o.count); st.head = !!(o && o.head);", "      select(_c, o) { st.sel = _c; st.count = !!(o && o.count); st.head = !!(o && o.head);")
g = sub(g, "        if (name === 'job_messages' && st.patch) {",
        "        if (name === 'projects' && st.patch) { calls.updates.push({ table: name, patch: st.patch, filters: st.filters }); const hit = window.__projNoUpd ? [] : projects.filter(p => st.filters.every(([k, v]) => p[k] === v)); hit.forEach(p => Object.assign(p, st.patch)); return Promise.resolve(st.sel != null ? { data: hit.map(p => ({ id: p.id })), error: null, status: 200 } : { data: null, error: null, status: 204 }).then(res); }   /* perch 16: Add name */\n"
        "        if (name === 'job_messages' && st.patch) {")
g = sub(g, "  const reports = [{ project_id: 'f6', title: 'Estimate - roof' },",
        "  if (window.__projAdd) window.__projAdd.forEach(p => projects.push(Object.assign({ phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(8) }, p)));   /* perch 16 */\n"
        "  const reports = [{ project_id: 'f6', title: 'Estimate - roof' },")

# a client opens at a computer from the Clients page (perch 16, as perch 10b: the side panel lists no clients)
g = sub(g, "const ok = (c, what, detail) => {", "/* perch 16 (as perch 10b): at a computer a client opens from the Clients page, through the side panel's Clients row */\n"
        "const DESKOPEN16 = async (pg, id) => { await pg.click('#side [data-go=\"list\"]'); await pg.waitForSelector('.ctable button.tname[data-pid=\"' + id + '\"]'); await pg.click('.ctable button.tname[data-pid=\"' + id + '\"]'); };\n"
        "const ok = (c, what, detail) => {")
n_wait = g.count("waitForSelector('#side .drow')")
assert n_wait == 23, n_wait
g = g.replace("waitForSelector('#side .drow')", "waitForSelector('#side .mrow')")
g, n_click = re.subn(r"pg\.click\('#side \.drow\[data-dpid=\"(\w+)\"\]'\)", r"DESKOPEN16(pg, '\1')", g)
assert n_click == 19, n_click
g = sub(g, "    await pg.reload(); await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || (document.querySelector('#side .drow') && !document.body.classList.contains('scs-on')));",
        "    await pg.reload(); await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || (document.querySelector('#side .mrow') && !document.body.classList.contains('scs-on')));")
g = sub(g, "cur = cs('#side .drow[aria-current=\"true\"]'), sm = cs('#side .drow small')", "cur = cs('#side .mrow[aria-current=\"page\"]'), sm = cs('#side .who small')")
g = sub(g, "'perch 14 (1): at a computer the side panel is navy with light text, the client open is marked with a teal tint,", "'perch 14 (1): at a computer the side panel is navy with light text, the page open (Clients, with a client open; perch 16) is marked with a teal tint,")
g = sub(g, "const OPEN15 = async (pg, pid, desk) => { await CLK15(pg, desk ? '#side .drow[data-dpid=\"' + pid + '\"]' : '.pcard[data-pid=\"' + pid + '\"]');",
        "const OPEN15 = async (pg, pid, desk) => { if (desk) { await CLK15(pg, '#side [data-go=\"list\"]'); await WAITF(pg, (id) => !!document.querySelector('.ctable button.tname[data-pid=\"' + id + '\"]'), pid, 4000); } await CLK15(pg, desk ? '.ctable button.tname[data-pid=\"' + pid + '\"]' : '.pcard[data-pid=\"' + pid + '\"]');")
g = sub(g, "await pg.waitForSelector(desk ? '#side .drow' : '#home .pcard');", "await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard');")
g = sub(g, "b0.build === 'perch 15 · never lose a photo · 2026-12-05'", "b0.build === 'perch 16 · new job from the camera · 2026-12-05'")

# the phone menu: no client list (perch 16, as perch 10a). The old checks hold JS escapes, so they are cut by marker
PHONE_MENU16 = r"""/* perch 16, from perch 10a (Theo, 5 Dec: "Menu opens too wide and there shouldn't be a list of clients on the menu
   bar"): on a phone the menu is the menu - no client list - at most 300px and 78% of the screen, so a strip of the page
   shows to tap and close it; its Clients row opens the full Clients page. The computer side panel has no client list
   either (checked at a desk below). */
{ const m = await page.evaluate(() => { const d = document.getElementById('drawer'); return { rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('[data-dsort],.chip').length, sel: d.querySelectorAll('select,input').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients'), names: /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)/.test(d.innerText) }; });
  ok(m.rows === 0 && m.chips === 0 && m.sel === 0 && !m.lab && !m.names, 'perch 16 (1): the phone menu has no client list: no Clients heading, no Nearby/Recent/A–Z, no stage picker, no client names (as perch 10a)', m);
  const fit = [];
  for (const w of [375, 390, 430]) { await page.setViewportSize({ width: w, height: 844 }); await page.waitForTimeout(60);
    fit.push(await page.evaluate(() => { const d = document.getElementById('drawer'), r = d.getBoundingClientRect(), cut = [];
      d.querySelectorAll('*').forEach(e => { if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) || !e.getClientRects().length) return; const q = e.getBoundingClientRect(); if (q.left < Math.max(0, r.left) - 0.5 || q.right > Math.min(innerWidth, r.right) + 0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')) cut.push(e.textContent.trim().slice(0, 24)); });
      return { w: innerWidth, left: r.left, width: Math.round(r.width * 10) / 10, cut }; })); }
  ok(fit.every(f => Math.abs(f.left) < 0.5 && f.width <= 300 && f.width <= f.w * 0.78 + 0.05 && !f.cut.length), 'perch 16 (1): the phone menu is at most 300px and 78% of the screen at 375, 390 and 430, starts at the left edge and cuts no text off (as perch 10a)', fit);
  ok(/\.drawer\{[^}]*env\(safe-area-inset-left[^}]*\}/.test(src), 'perch 16 (1): the phone menu makes room for the safe area on the left (as perch 10a)');
  await page.setViewportSize({ width: 375, height: 844 }); await page.mouse.click(375 - 40, 420);
  let shut = true; try { await page.waitForFunction(() => !document.getElementById('drawer'), null, { timeout: 2000 }); } catch (e) { shut = false; }
  ok(shut, 'perch 16 (1): on the narrowest phone a tap on the strip of page beside the menu closes it (as perch 10a)');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForFunction(() => !document.getElementById('drawer')).catch(() => {});
  await page.click('#menuBtn'); await page.waitForSelector('#drawer'); await page.click('#drawer [data-go="list"]');
  let cl = null; try { await page.waitForSelector('#rows .client', { timeout: 3000 }); cl = await page.evaluate(() => ({ h1: (document.querySelector('.top h1') || {}).textContent, n: document.querySelectorAll('#rows .client').length, drawer: !!document.getElementById('drawer'), view: window.Perch.state.view })); } catch (e) { cl = { err: String(e).slice(0, 80) }; }
  ok(!!cl && cl.h1 === 'Clients' && cl.n === 7 && !cl.drawer && cl.view === 'list', 'perch 16 (1): the menu\'s Clients row opens the full Clients page, with all 7 clients (as perch 10a)', cl);
  await page.click('#menuBtn'); await page.waitForSelector('#drawer'); }
"""
assert U not in PHONE_MENU16
_gd0 = g.index("/* perch 8: the drawer lists the clients */\n")
GATE_U_CUT = g[_gd0:g.index("{ const l = page.locator('#drawer a#toCrm');", _gd0)].count(U)
g = cut(g, "/* perch 8: the drawer lists the clients */\n", "{ const l = page.locator('#drawer a#toCrm');", PHONE_MENU16)

# the desk layout: the side panel is the menu only (perch 16, as perch 10b)
g = sub(g, "scrim: !!document.getElementById('scrim'), rows: document.querySelectorAll('#side .drow[data-dpid]').length }; });",
        "scrim: !!document.getElementById('scrim'), rows: document.querySelectorAll('#side .drow,#side [data-dpid]').length }; });")
g = sub(g, "  ok(m.menu === 'none' && m.rows === 7, 'the side panel lists every client and the Menu button is not needed', m);",
        "  ok(m.menu === 'none' && m.rows === 0, 'perch 16 (1): the side panel is the menu only, with no client list (as perch 10b), and the Menu button is not needed', m);")
g = sub(g, "  ok(await pg.locator('#side').count() === 1 && await pg.locator('#side .drow[data-dpid=\"c3\"][aria-current=\"true\"]').count() === 1, 'opening a client keeps the panel, with that client marked');",
        "  ok(await pg.locator('#side').count() === 1 && await pg.locator('#side [data-go=\"list\"][aria-current=\"page\"]').count() === 1 && await pg.locator('#side .drow,#side [data-dpid]').count() === 0, 'perch 16 (1): opening a client keeps the panel, with Clients marked and no client rows (as perch 10b)');")
DESK10B = r"""/* perch 16, from perch 10b (Theo, 5 Dec, at his computer: "If we could have the left side menu like this. No list of
   clients and addresses."): on a computer too the side panel is the menu only; the list, its sorting and its stage
   filter are on the Clients page, one tap away on the Clients row in the panel */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk 10b: ' + String(e)));
  const PANEL = () => { const d = document.getElementById('side'); if (!d) return null; const t = d.innerText, labs = [...d.querySelectorAll('.lab')].map(l => l.textContent.trim()), first = d.querySelector('.mrow'), who = d.querySelector('.who');
    return { w: innerWidth, mouse: matchMedia('(hover:hover) and (pointer:fine)').matches, menuBtn: document.getElementById('menuBtn') ? getComputedStyle(document.getElementById('menuBtn')).display : 'none', rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('.chip,[data-dsort]').length, sel: d.querySelectorAll('select,input').length,
      lab: labs.includes('Clients'), firstLab: labs[0], names: /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)/.test(t), addr: /Alder Way|Birch Rd|Cedar Ct|Dayton|Kettering|Vandalia|Troy/.test(t),
      mrows: [...d.querySelectorAll('.mrow')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), gap: first && who ? Math.round(first.getBoundingClientRect().top - who.getBoundingClientRect().bottom) : null }; };
  const panels = [];
  for (const [w, h] of [[1194, 834], [1440, 900], [1720, 1000], [3440, 1440]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); panels.push(await pg.evaluate(PANEL)); }
  ok(panels.length === 4 && panels.every(p => p && p.mouse && p.menuBtn === 'none' && p.rows === 0 && p.chips === 0 && p.sel === 0 && !p.lab && !p.names && !p.addr && p.firstLab === 'Work' && p.gap <= 60 && p.mrows === 'Home|Clients|Recents|Map|Checklists|To OK|Past jobs|Showcase|Cardinal app|Sign out'), 'perch 16 (1): on a computer with a mouse, at 1194, 1440, 1720 and 3440, the side panel is the menu only: no Clients heading, no sort chips, no stage picker, no client names or addresses, the Work rows right under the name (as perch 10b)', panels);
  const SIGNOUT = () => { const d = document.getElementById('side'), b = d.querySelector('[data-go="signout"]').getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { w: innerWidth, h: innerHeight, top: Math.round(b.top), bottom: Math.round(b.bottom), scrolled: d.scrollTop, hit: !!(at && at.closest('[data-go="signout"]')) }; };
  const outs = [];
  for (const [w, h] of [[3440, 1440], [1720, 1000]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); outs.push(await pg.evaluate(SIGNOUT)); }
  ok(outs.length === 2 && outs.every(o => o.scrolled === 0 && o.top >= 0 && o.bottom <= o.h && o.hit), 'perch 16 (1): Sign out is on the screen without scrolling the panel at 3440x1440 and 1720x1000, and nothing covers it (as perch 10b)', outs);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable');
  const NAMES = () => [...document.querySelectorAll('.ctable tbody .tname')].map(b => (b.children[1] || {}).textContent || '');
  const lst = await pg.evaluate(() => ({ h1: document.querySelector('.top h1').textContent, page: document.querySelectorAll('.ctable tbody tr').length, panel: document.querySelectorAll('#side .drow,#side [data-dpid]').length, cur: !!document.querySelector('#side [data-go="list"][aria-current="page"]'), n: (document.querySelector('#side [data-go="list"] .n') || {}).textContent }));
  ok(lst.h1 === 'Clients' && lst.page === 7 && lst.panel === 0 && lst.cur && lst.n === '7', 'perch 16 (1): at 1720x1000 the Clients row in the panel (with its count, 7) opens the Clients page with all 7 clients, listed once: in the page, not again in the panel (as perch 10b)', lst);
  await pg.click('[data-tsort="az"]'); await pg.waitForSelector('th[aria-sort] [data-tsort="az"]'); const az = await pg.evaluate(NAMES);
  await pg.click('#stageChip'); await pg.click('#pick [data-stage="Lost"]'); const lost = await pg.evaluate(NAMES);
  await pg.click('#stageChip'); await pg.click('#pick [data-stage=""]'); const back = await pg.locator('.ctable tbody tr').count();
  const panel2 = await pg.evaluate(() => document.querySelectorAll('#side .drow,#side [data-dpid],#side [data-dsort],#side select').length);
  ok(az.length === 7 && (az.join('|') === az.slice().sort((x, y) => x.localeCompare(y)).join('|') || az.join('|') === az.slice().sort((x, y) => y.localeCompare(x)).join('|')) && lost.join('|') === 'Test Elm' && back === 7 && panel2 === 0, 'perch 16 (1): at a computer the Clients page sorts by name and its Stage sheet narrows it to Lost and back to all 7, while the panel stays the menu only (as perch 10b)', { az, lost, back, panel2 });
  await DESKOPEN16(pg, 'c3'); await pg.waitForSelector('.status');
  const prof = await pg.evaluate(() => ({ side: document.querySelectorAll('#side').length, cur: [...document.querySelectorAll('#side [aria-current]')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), rows: document.querySelectorAll('#side .drow,#side [data-dpid]').length }));
  ok(prof.side === 1 && prof.cur === 'Clients' && prof.rows === 0, 'perch 16 (1): opening a client keeps the panel as the menu, with Clients marked and no client rows (as perch 10b)', prof);
  await pg.close(); } catch (e) { ok(false, 'perch 16 (1): the desk menu checks could not run on this build: ' + String(e).slice(0, 160)); }
/* perch 11: no take-photo buttons at a computer (wide + mouse); a phone and an iPad keep them */
"""
assert U not in DESK10B
g = sub(g, "/* perch 11: no take-photo buttons at a computer (wide + mouse); a phone and an iPad keep them */\n", DESK10B)

# the iPad keeps the phone layout: its slide-out menu has no client list either (perch 16, as perch 10a)
g = sub(g, "  ok(ip.side === 0 && ip.top === 0 && ip.bar === 1, 'an iPad keeps the phone layout: it is shown to homeowners, so no list of every client and no team chat', ip);\n",
        "  ok(ip.side === 0 && ip.top === 0 && ip.bar === 1, 'an iPad keeps the phone layout: it is shown to homeowners, so no list of every client and no team chat', ip);\n"
        "  /* perch 16 (as perch 10a): its menu is the slide-out one, at most 300px, with no client list, held sideways and upright */\n"
        "  const LIST16 = () => { const d = document.getElementById('drawer'); return d && { rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('[data-dsort],.chip').length, sel: d.querySelectorAll('select,input').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients'), mrows: d.querySelectorAll('.mrow').length, width: Math.round(d.getBoundingClientRect().width), side: document.body.classList.contains('has-side') }; };\n"
        "  await pg.tap('#menuBtn'); await pg.waitForSelector('#drawer'); const across = await pg.evaluate(LIST16);\n"
        "  ok(!!across && !across.side && across.rows === 0 && across.chips === 0 && across.sel === 0 && !across.lab && across.mrows >= 6 && across.width <= 300, 'perch 16 (1): a touch iPad held sideways (1194px) opens the slide-out menu, at most 300px, with no client list: no Clients heading, no chips, no stage picker, no client rows (as perch 10a)', across);\n"
        "  await pg.evaluate(() => { const s = document.getElementById('scrim'); if (s) s.click(); }); await pg.setViewportSize({ width: 834, height: 1194 }); await pg.waitForTimeout(250); await pg.tap('#menuBtn'); await pg.waitForSelector('#drawer'); const upright = await pg.evaluate(LIST16);\n"
        "  ok(!!upright && upright.rows === 0 && upright.chips === 0 && upright.sel === 0 && !upright.lab && upright.mrows >= 6 && upright.width <= 300, 'perch 16 (1): turned upright (834px) the iPad gets the same menu, at most 300px, with no client list (as perch 10a)', upright);\n")

# the side panel order (perch 12's audit), with no client list now
g = sub(g, "  const order = await pg.evaluate(() => { const m = document.querySelector('#side .mrow[data-go=\"map\"]'), d = document.querySelector('#side .drow[data-dpid]'), o = [...document.querySelectorAll('#side .mrow')].find(x => /Sign out/.test(x.textContent)); return { mapFirst: !!m && !!d && m.getBoundingClientRect().top < d.getBoundingClientRect().top, out: !!o && o.getBoundingClientRect().bottom <= innerHeight }; });\n"
           "  ok(order.mapFirst && order.out, 'the side panel puts Home, Clients, Recents and Map above the client list, and Sign out stays on screen', order);\n",
        "  const order = await pg.evaluate(() => { const rows = [...document.querySelectorAll('#side .mrow')], o = rows.find(x => /Sign out/.test(x.textContent)); return { first: rows.slice(0, 4).map(x => x.textContent.replace(/\\d+$/, '').trim()).join('|'), list: document.querySelectorAll('#side .drow,#side [data-dpid]').length, out: !!o && o.getBoundingClientRect().bottom <= innerHeight }; });\n"
        "  ok(order.first === 'Home|Clients|Recents|Map' && order.list === 0 && order.out, 'the side panel puts Home, Clients, Recents and Map first, lists no clients (perch 16, as perch 10b), and Sign out stays on screen', order);\n")
for k in ("#side .drow'", '#side .drow[data-dpid', '#drawer .drow[data-dpid', 'data-dsort="az"]', "#drawer #dStage"):
    assert k not in g, k

GATE16 = r"""/* ---- perch 16 (5 Dec 2026): a new job from the camera, and the perch 10a/10b menu and iPhone fixes. The gate's own
   made-up clients, streets and Google answers only; every insert goes to the fake database ---- */
/* /api/config gives a made-up key; Google's reverse lookup answers a made-up street (the shape Google answers in), and
   fails with no signal or when a check says so (__revFail). Every lookup asked for is kept (__geoAsk), every read of
   the key counted (__cfgAsk); a check may give its own made-up answer (__revAns) */
const FETCH16 = () => { const f0 = window.fetch; window.__geoAsk = []; window.__cfgAsk = 0;
  const J = (o) => Promise.resolve(new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } }));
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (/\/api\/config$/.test(s)) { window.__cfgAsk++; if (!navigator.onLine || window.__revFail) return Promise.reject(new TypeError('Failed to fetch')); return J({ googleMapsKey: 'test-key' }); }
    if (/^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?/.test(s) && !/[?&]latlng=/.test(s)) { if (!navigator.onLine) return Promise.reject(new TypeError('Failed to fetch')); return J({ status: 'ZERO_RESULTS', results: [] }); }
    if (/^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?latlng=/.test(s)) { window.__geoAsk.push(s); if (!navigator.onLine || window.__revFail) return Promise.reject(new TypeError('Failed to fetch'));
      if (window.__revAns) return J({ status: 'OK', results: window.__revAns });
      return J({ status: 'OK', results: [
        { types: ['route'], formatted_address: 'Sample St, Testville, OH 45999, USA', address_components: [{ long_name: 'Sample Street', short_name: 'Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }] },
        { types: ['street_address'], formatted_address: '21 Sample St, Testville, OH 45999, USA', address_components: [{ long_name: '21', short_name: '21', types: ['street_number'] }, { long_name: 'Sample Street', short_name: 'Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Sample County', short_name: 'Sample County', types: ['administrative_area_level_2', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }, { long_name: '45999', short_name: '45999', types: ['postal_code'] }] }] }); }
    return f0.apply(this, arguments); }; };
const ADDR16 = '21 Sample St, Testville, OH 45999';
const NJF16 = () => { const p = document.getElementById('pick'); if (!p) return null; const t = s => ((p.querySelector(s) || {}).textContent || '').replace(/\s+/g, ' ').trim(), first = e => (e.firstChild ? e.firstChild.textContent : '').trim();
  return { h3: t('h3'), labels: [...p.querySelectorAll('label.field')].map(first), legends: [...p.querySelectorAll('legend')].map(first), addr: (document.getElementById('njAddr') || {}).value, name: (document.getElementById('njName') || {}).placeholder, phone: (document.getElementById('njPhone') || {}).type,
    src: [...p.querySelectorAll('#njSrc .chip')].map(b => b.textContent.trim()), on: [...p.querySelectorAll('#njSrc .chip[aria-pressed="true"]')].map(b => b.textContent.trim()), work: [...p.querySelectorAll('#njWork .chip')].map(b => b.textContent.trim()),
    go: t('#njGo'), make: t('#njMake'), where: t('#njWhere'), loc: t('#njLoc'), dup: t('#njDup'), err: t('#njErr'), text: p.innerText }; };
const PROJINS16 = () => window.__calls.inserts.filter(i => i.table === 'projects').map(i => i.row);
const PAGE16 = () => { const h = document.querySelector('.top h1, .dname h1'); return { view: window.Perch.state.view, pid: window.Perch.state.pid, h1: h ? h.textContent : '', src: ((document.querySelector('.pmeta .lsrc') || {}).textContent || ''), add: !!document.getElementById('addName'), now: ((document.querySelector('.bar .step.now') || {}).textContent || ''), addr: ((document.querySelector('.addr') || {}).textContent || '').trim(), tag: ((document.querySelector('.pmeta .jtag') || {}).textContent || ''), sheet: !!document.getElementById('pick') }; };
const NJOPEN16 = async (pg, desk) => { if (desk) { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.getElementById('njDesk'), null, 4000); await CLK15(pg, '#njDesk'); }
  else { await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.getElementById('njOpen'), null, 3000); await CLK15(pg, '#njOpen'); }
  return WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000); };
const NJFILL16 = (pg) => WAITF(pg, (a) => ((document.getElementById('njAddr') || {}).value || '') === a, ADDR16, 5000);
const CLEARCL16 = (pg) => EV15(pg, () => { if (window.__clicked) window.__clicked.length = 0; });

/* 2, 3, 4, 7: a rep with a location makes a job with no name; Add name; the last pick; a typed name */
await RUN15('new job, no name', {}, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  await CLK15(pg, '#shoot'); o.ch = await WAITF(pg, () => !!document.querySelector('#pick #chq'), null, 3000);
  o.chooser = await EV15(pg, () => { const p = document.getElementById('pick'), b = document.getElementById('njOpen'), q = document.getElementById('chq'); if (!p || !b) return { none: true, h3: p ? (p.querySelector('h3') || {}).textContent : '' }; const r = b.getBoundingClientRect();
    return { t: b.textContent.trim(), solid: b.classList.contains('solid'), icon: !!b.querySelector('svg circle') && b.querySelectorAll('svg path').length === 1, above: !!q && r.bottom <= q.getBoundingClientRect().top, h: Math.round(r.height), first: [...p.querySelectorAll('button')].indexOf(b) === 0, h3: (p.querySelector('h3') || {}).textContent }; });
  await CLK15(pg, '#njOpen'); o.form0 = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000);
  o.filled = await NJFILL16(pg); o.f = await EV15(pg, NJF16); o.ask = await EV15(pg, () => (window.__geoAsk || []).slice());
  await CLK15(pg, '#njMake'); await pg.waitForTimeout(300);
  o.noSrc = await EV15(pg, () => ({ err: ((document.getElementById('njErr') || {}).textContent || ''), ins: window.__calls.inserts.filter(i => i.table === 'projects').length, sheet: !!document.getElementById('pick') }));
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njWork [data-trade="Roofing"]'); await CLK15(pg, '#njWork [data-trade="Gutters"]');
  await CLK15(pg, '#njMake');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects') && window.__calls.inserts.some(i => i.table === 'audit_events'), null, 8000);
  await WAITF(pg, () => !!document.querySelector('.bar .step.now'), null, 3000); await pg.waitForTimeout(200);
  o.rows = await EV15(pg, PROJINS16); o.audit = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').map(i => i.row)); o.page = await EV15(pg, PAGE16);
  o.order = await EV15(pg, () => window.__calls.inserts.map(i => i.table));
  await CLK15(pg, '#addName'); o.nsheet = await WAITF(pg, () => !!document.getElementById('nmIn'), null, 3000);
  await pg.fill('#nmIn', 'Test Newname').catch(() => {}); await CLK15(pg, '#nmSave');
  o.named = await WAITF(pg, () => window.__calls.updates.some(u => u.table === 'projects'), null, 5000); await pg.waitForTimeout(300);
  o.upd = await EV15(pg, () => window.__calls.updates.filter(u => u.table === 'projects')); o.page2 = await EV15(pg, PAGE16);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.card = await EV15(pg, (pid) => !!pid && !!document.querySelector('.pcard[data-pid="' + pid + '"]'), (o.page || {}).pid || '');
  o.f2ok = await NJOPEN16(pg); await NJFILL16(pg); o.f2 = await EV15(pg, NJF16);
  await pg.fill('#njAddr', '').catch(() => {}); await pg.waitForTimeout(100); await CLK15(pg, '#njMake'); await pg.waitForTimeout(200);
  o.noAddr = await EV15(pg, () => ({ where: ((document.getElementById('njWhere') || {}).textContent || ''), err: ((document.getElementById('njErr') || {}).textContent || ''), focus: (document.activeElement || {}).id, ins: window.__calls.inserts.filter(i => i.table === 'projects').length }));
  await pg.fill('#njAddr', '9 Typed Ave, Sampletown, OH 45998').catch(() => {}); await pg.fill('#njName', 'Test Typed').catch(() => {}); await pg.fill('#njPhone', '(937) 555-0142').catch(() => {});
  await pg.waitForTimeout(350); o.where2 = await EV15(pg, () => ((document.getElementById('njWhere') || {}).textContent || '')); await CLK15(pg, '#njMake');
  o.typed = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'projects').length === 2, null, 6000); await pg.waitForTimeout(300);
  o.rows2 = await EV15(pg, PROJINS16); o.page3 = await EV15(pg, PAGE16);
});
{ const o = LD['new job, no name'] || {}, c = o.chooser || {}, f = o.f || {}, rows = Array.isArray(o.rows) ? o.rows : [], r = rows[0] || {}, aud = Array.isArray(o.audit) ? o.audit : [], a = aud[0] || {}, p = o.page || {}, ord = Array.isArray(o.order) ? o.order : [];
  let ck = {}; try { ck = JSON.parse(r.checklist || '{}') || {}; } catch (e) { ck = { unreadable: String(r.checklist).slice(0, 60) }; }
  ok(o.ch && c.t === 'New job here' && c.solid && c.icon && c.above && c.first && c.h >= 44 && /which client/.test(c.h3 || ''), 'perch 16 (2): the camera\'s chooser ("Photos for which client?") has a main New job here button, a plus in a circle, first and above the search', c);
  ok(o.form0 && o.filled && f.h3 === 'New job here' && (f.labels || []).join('|') === 'Address|Name|Phone' && f.name === 'Add later' && f.phone === 'tel' && (f.legends || []).join('|') === 'Where did this lead come from?|What work?' && (f.src || []).length === 18 && f.src[0] === 'Door knock' && f.src.includes('Referral') && f.src[17] === 'Other' && (f.on || []).length === 0 && (f.work || []).join('|') === 'Roofing|Siding|Gutters|Windows' && f.go === 'Start job and take photos' && f.make === 'Start job' && f.loc === 'Use my location',
    'perch 16 (2): it opens a short form in the same sheet: the address filled in from where the phone is (Use my location beside it), Name (Add later), Phone, the Cardinal app\'s 18 lead sources as chips, What work, then Start job and take photos and a quiet Start job', f);
  ok(Array.isArray(o.ask) && o.ask.length === 1 && /^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?latlng=39\.887600,-84\.199400&key=test-key$/.test(o.ask[0]) && f.addr === ADDR16, 'perch 16 (4): the address is Google\'s reverse lookup at the phone\'s point, with the key the map already uses (/api/config): the first US street answer, ", USA" dropped', { ask: o.ask, addr: f.addr });
  ok(!!o.noSrc && /Pick where this lead came from/.test(o.noSrc.err) && o.noSrc.ins === 0 && o.noSrc.sheet, 'perch 16 (2): a lead source is required: Start job with none picked says so and makes nothing', o.noSrc);
  ok(o.sent && rows.length === 1 && Object.keys(r).sort().join(',') === 'address,checklist,city,created_by,email,id,name,notes,phone,stage,state,street,zip' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r.id || '') && r.name === '21 Sample Street' && r.street === '21 Sample Street' && r.address === ADDR16 && r.city === 'Testville' && r.state === 'OH' && r.zip === '45999' && r.phone === '' && r.email === '' && r.notes === '' && r.stage === 'Lead' && r.created_by === 'rep@cardinal.test' && typeof r.checklist === 'string',
    'perch 16 (3): Start job makes exactly one projects row the way the Cardinal app does: an id made on the phone, the address split into street, town, state and zip, stage Lead, created_by the person signed in, no sales rep and no PO (the database fills them), and with no name the street is the name', rows);
  ok(Object.keys(ck).sort().join(',') === 'created_in,geo,lead_source,name_later,stage_since,t_Lead,trades' && ck.created_in === 'perch' && ck.lead_source === 'Door knock' && ck.name_later === true && Array.isArray(ck.trades) && ck.trades.join() === 'Roofing,Gutters' && !!ck.geo && ck.geo.lat === 39.8876 && ck.geo.lon === -84.1994 && ck.stage_since === ck.t_Lead && !isNaN(Date.parse(ck.t_Lead)),
    'perch 16 (3): its checklist (saved as text) holds stage_since and t_Lead (now), the lead source, the work picked, where the phone was (geo), created_in perch and name_later', ck);
  ok(aud.length === 1 && a.email === 'rep@cardinal.test' && a.type === 'lead' && a.project_id === r.id && a.detail === 'Lead created in Perch — 21 Sample Street' && ord.indexOf('audit_events') > ord.indexOf('projects') && ord.indexOf('projects') !== -1, 'perch 16 (3): then one audit_events line: who, type lead, "Lead created in Perch — <street>", the new job', { audit: aud, order: ord });
  ok(p.view === 'profile' && !!r.id && p.pid === r.id && p.h1 === '21 Sample Street' && p.now === 'Lead' && p.src === 'Door knock' && p.add && /^Testville, OH 45999/.test(p.addr) && !p.sheet, 'perch 16 (7): after Start job the new client\'s page opens: the address as its title with Add name, the status bar at Lead, the lead source small under it', p);
  const upd = Array.isArray(o.upd) ? o.upd : [], u = upd[0] || {}; let uc = {}; try { uc = JSON.parse((u.patch || {}).checklist || '{}') || {}; } catch (e) {}
  ok(o.nsheet && o.named && upd.length === 1 && (u.patch || {}).name === 'Test Newname' && JSON.stringify(u.filters) === JSON.stringify([['id', r.id]]) && !('name_later' in uc) && uc.lead_source === 'Door knock' && uc.created_in === 'perch' && (o.page2 || {}).h1 === 'Test Newname' && !(o.page2 || {}).add, 'perch 16 (3): Add name saves projects.name for that job (and takes name_later off its checklist, keeping the rest); the page then shows the name', { upd, page: o.page2 });
  ok(o.card === true && !!o.f2 && JSON.stringify(o.f2.on) === '["Door knock"]', 'perch 16 (2): the new job is among Home\'s cards, and the form opened again has this phone\'s last lead source chosen', { card: o.card, on: (o.f2 || {}).on });
  const rows2 = Array.isArray(o.rows2) ? o.rows2 : [], r2 = rows2[1] || {}; let c2 = {}; try { c2 = JSON.parse(r2.checklist || '{}') || {}; } catch (e) {}
  ok(o.typed && r2.name === 'Test Typed' && r2.street === '9 Typed Ave' && r2.city === 'Sampletown' && r2.state === 'OH' && r2.zip === '45998' && r2.address === '9 Typed Ave, Sampletown, OH 45998' && r2.phone === '(937) 555-0142' && !('name_later' in c2) && !('geo' in c2) && !('trades' in c2) && c2.lead_source === 'Door knock' && (o.page3 || {}).h1 === 'Test Typed' && !(o.page3 || {}).add, 'perch 16 (3): a typed name is the name (no Add name), a typed "street, town, ST zip" is split, and a typed address carries no geo point', { row: r2, ck: c2, page: o.page3 });
  const nA = o.noAddr || {};
  ok(nA.where === 'Type the address, or tap Use my location.' && /Type the address/.test(nA.err || '') && nA.focus === 'njAddr' && nA.ins === 1 && o.where2 === '', 'perch 16 (2): Start job with the address cleared says so under the field, where the focus goes, and makes nothing; an address typed over the one found is no longer called "from where you are"', { noAddr: nA, where2: o.where2 });
  ok(!!f.text && (f.src || []).length === 18 && !/insurance|retail/i.test(f.text) && !/insurance|retail/i.test(src), 'perch 16 (2): no "Insurance" or "Retail" anywhere: not in the form, its lead sources, or the file', { src: f.src }); }

/* 5: a client at the same point, and one on the same street line */
await RUN15('new job, already a client here', { __geo: { c3: { lat: 39.8876, lon: -84.1994 } } }, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  o.box = await WAITF(pg, () => /Already a client here\?/.test(((document.getElementById('njDup') || {}).textContent || '')), null, 3000);
  o.f = await EV15(pg, () => { const d = document.getElementById('njDup'); return d ? { t: d.innerText.replace(/\s+/g, ' ').trim(), use: [...d.querySelectorAll('[data-dup]')].map(b => b.getAttribute('data-dup') + ':' + b.textContent.trim()) } : null; });
  await CLK15(pg, '#njSrc [data-src="Referral"]');
  await CLK15(pg, '#njMake'); await pg.waitForTimeout(400);
  o.first = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'projects').length, sheet: !!document.getElementById('pick'), err: ((document.getElementById('njErr') || {}).textContent || ''), focus: document.activeElement ? document.activeElement.getAttribute('data-dup') : null, on: !!document.querySelector('#njDup .njdup.on') }));
  /* a person's next tap, not the second tap of a double tap: after the review, a tap within 0.4 s at the spot of
     Start job is taken as the double tap's second (the camera button sits under Start job) and does nothing */
  await CLK15(pg, '#njMake'); o.made = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'projects').length === 1, null, 6000); await pg.waitForTimeout(500);
  o.page = await EV15(pg, PAGE16);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg); await WAITF(pg, () => !!document.querySelector('#njDup [data-dup="c3"]'), null, 3000);
  await CLEARCL16(pg); await CLK15(pg, '#njDup [data-dup="c3"]');
  await WAITF(pg, () => /Test Cedar/.test((document.querySelector('.top h1') || {}).textContent || ''), null, 5000); await pg.waitForTimeout(250);
  o.use = await EV15(pg, () => ({ pid: window.Perch.state.pid, h1: (document.querySelector('.top h1') || {}).textContent, clicked: (window.__clicked || []).join(), sheet: !!document.getElementById('pick'), ins: window.__calls.inserts.filter(i => i.table === 'projects').length }));
  /* the same street line, typed another way (Road for Rd, any case), with no point to compare */
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open3 = await NJOPEN16(pg); await NJFILL16(pg);
  await pg.fill('#njAddr', '2 BIRCH ROAD, Kettering, OH').catch(() => {}); await pg.waitForTimeout(500);
  o.street = await EV15(pg, () => { const d = document.getElementById('njDup'); return d ? { t: d.innerText.replace(/\s+/g, ' ').trim(), use: [...d.querySelectorAll('[data-dup]')].map(b => b.getAttribute('data-dup')) } : null; });
  await pg.fill('#njAddr', '2 Birch Lane, Kettering, OH').catch(() => {}); await pg.waitForTimeout(500);
  o.other = await EV15(pg, () => ((document.getElementById('njDup') || {}).textContent || '').trim());
}, {});
{ const o = LD['new job, already a client here'] || {}, f = o.f || {}, a = o.first || {}, u = o.use || {}, st = o.street || {};
  ok(o.box && /^Already a client here\? Test Cedar · 3 Cedar Ct Use this one/.test(f.t || '') && (f.use || [])[0] === 'c3:Use this one', 'perch 16 (5): a client within about 60 m of where the phone is shows "Already a client here? <name> · <street>" with Use this one, before anything is made', { open: o.open, filled: o.filled, box: o.box, dup: o.f });
  ok(a.ins === 0 && a.sheet && /Already a client here/.test(a.err || '') && a.focus === 'c3' && a.on && o.made && (o.page || {}).view === 'profile' && !!(o.page || {}).pid && (o.page || {}).pid !== 'c3', 'perch 16 (5): the first Start job press with that showing makes nothing and points at it (the box outlined, Use this one focused); a second press still makes the new job', { first: a, made: o.made, page: o.page });
  ok(u.pid === 'c3' && u.h1 === 'Test Cedar' && u.clicked === 'camIn' && !u.sheet && u.ins === 1, 'perch 16 (5): Use this one opens that client and the camera, and makes nothing', u);
  ok(/^Already a client here\? Test Birch · 2 Birch Rd/.test(st.t || '') && JSON.stringify(st.use) === '["b2"]' && o.other === '', 'perch 16 (5): the same street line typed another way ("2 BIRCH ROAD" for 2 Birch Rd) is a match too; another street (Lane) is not', { street: st, other: o.other }); }

/* 6: with no signal: the job and 3 photos wait on the phone, then go in order */
await RUN15('new job with no signal', { PERCH_Q_SCALE: 0.05 }, [FETCH16, CLICKS], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(300);
  await c.setOffline(true); await pg.waitForTimeout(250);
  o.open = await NJOPEN16(pg); await pg.waitForTimeout(700);
  o.f = await EV15(pg, NJF16);
  await pg.fill('#njAddr', '5 Offline Way, Testville, OH 45999').catch(() => {});
  await CLK15(pg, '#njSrc [data-src="Yard sign"]'); await CLEARCL16(pg);
  await CLK15(pg, '#njGo'); await pg.waitForTimeout(300);
  o.page = await EV15(pg, PAGE16); o.cam = await EV15(pg, () => (window.__clicked || []).join());
  for (const i of [4, 5, 6]) { await pg.setInputFiles('#camIn', JPF(i)).catch(() => {}); await pg.waitForTimeout(150); }
  o.three = await WAITF(pg, () => /3 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 4000);
  o.strip = await EV15(pg, STRIPTXT15); o.db = await QREAD15(pg);
  o.before = await EV15(pg, () => ({ ins: window.__calls.inserts.length, ups: window.__calls.uploads.length }));
  const pid = (o.page || {}).pid || 'none';
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.home = await EV15(pg, (id) => { const k = document.querySelector('.pcard[data-pid="' + id + '"]'); return k ? { tag: ((k.querySelector('.jtag') || {}).textContent || ''), name: ((k.querySelector('.pcap b') || {}).textContent || '') } : null; }, pid);
  await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('#rows .client'), null, 4000);
  o.list = await EV15(pg, (id) => { const k = document.querySelector('[data-card="' + id + '"]'); return k ? ((k.querySelector('.jtag') || {}).textContent || '') : null; }, pid);
  await CLK15(pg, '#rows [data-pid="' + pid + '"]');
  o.reopen = await WAITF(pg, (id) => window.Perch.state.view === 'profile' && window.Perch.state.pid === id && !!document.querySelector('.bar .step.now') && document.querySelectorAll('#gal .ph[data-ph^="q:"]').length === 3, pid, 4000);
  await c.setOffline(false);
  o.done = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 3 && !document.getElementById('qstrip'), null, 15000);
  await pg.waitForTimeout(500);
  o.calls = await EV15(pg, () => ({ order: window.__calls.inserts.map(i => i.table + ':' + i.ups), photos: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.row.project_id + '|' + i.row.storage_path), ups: window.__calls.uploads.length, tags: document.querySelectorAll('.jtag').length }));
  o.db2 = await QREAD15(pg);
}, {});
{ const o = LD['new job with no signal'] || {}, f = o.f || {}, p = o.page || {}, items = Array.isArray((o.db || {}).items) ? o.db.items : [], job = items.filter(x => x.kind === 'project'), ph = items.filter(x => x.kind === 'photo'), k = o.calls || {}, ord = Array.isArray(k.order) ? k.order : [];
  ok(o.open && f.addr === '' && /^No signal to look up the address\. Type it\.$/.test(f.where || ''), 'perch 16 (4): with no signal the reverse lookup fails and the address stays empty, saying there is no signal and to type it; the form still opens at once', { addr: f.addr, where: f.where });
  ok(p.view === 'profile' && p.h1 === '5 Offline Way' && p.tag === 'Waiting to send' && p.now === 'Lead' && o.cam === 'camIn', 'perch 16 (6, 7): with no signal Start job and take photos makes the job on the phone at once: its page opens (Waiting to send, at Lead) and the camera opens', { page: p, cam: o.cam });
  ok(o.three && /1 new job waiting/.test(o.strip || '') && job.length === 1 && ph.length === 3 && !!job[0].row && job[0].row.id === p.pid && job[0].pid === p.pid && ph.every(x => x.pid === p.pid && Array.isArray(x.needs) && x.needs.length === 1 && x.needs[0] === job[0].id) && (o.before || {}).ins === 0 && (o.before || {}).ups === 0,
    'perch 16 (6): the job and its 3 photos wait in the phone\'s queue, each photo waiting for the job; the strip says so and nothing was sent', { strip: o.strip, items: items.map(x => ({ kind: x.kind, here: x.pid === p.pid, needs: x.needs })), before: o.before });
  ok(!!o.home && o.home.tag === 'Waiting to send' && o.home.name === '5 Offline Way' && o.list === 'Waiting to send' && o.reopen, 'perch 16 (6): it shows at once on Home and in the client list tagged Waiting to send, and it opens with its 3 waiting photos', { home: o.home, list: o.list, reopen: o.reopen });
  ok(o.done && ord[0] === 'projects:0' && ord.filter(x => /^projects:/.test(x)).length === 1 && ord.filter(x => /^project_photos:/.test(x)).length === 3 && ord.filter(x => /^audit_events:/.test(x)).length === 1 && Array.isArray(k.photos) && new Set(k.photos).size === 3 && k.photos.every(x => x.indexOf(p.pid + '|') === 0) && k.tags === 0 && Array.isArray((o.db2 || {}).items) && o.db2.items.length === 0,
    'perch 16 (6): when the signal is back the job goes first (before any file), then its 3 photos, each once; the queue empties and the tag goes', { calls: k, left: (o.db2 || {}).items }); }

/* 6: a job the database refuses stays as Couldn't send with Retry; its photos are kept (also over a reload) */
await RUN15('new job refused', { __projRefuse: true, PERCH_Q_SCALE: 0.02 }, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njGo'); await pg.waitForTimeout(200);
  o.pid = await EV15(pg, () => window.Perch.state.pid);
  for (const i of [7, 8]) { await pg.setInputFiles('#camIn', JPF(i)).catch(() => {}); await pg.waitForTimeout(150); }
  o.bad = await WAITF(pg, () => /Couldn’t send the new job/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 8000); await pg.waitForTimeout(300);
  o.s1 = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), btns: [...document.querySelectorAll('#qstrip .qrow.bad button')].map(b => b.textContent.trim()), tag: ((document.querySelector('.pmeta .jtag') || {}).textContent || ''), retry: !!document.querySelector('.pmeta [data-qretry]'), tries: window.__calls.inserts.filter(i => i.table === 'projects').length, ph: window.__calls.inserts.filter(i => i.table === 'project_photos').length, ups: window.__calls.uploads.length, shown: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length }));
  o.db = await QREAD15(pg);
  await pg.reload(); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(900);
  o.s2 = await EV15(pg, (pid) => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), card: ((document.querySelector('.pcard[data-pid="' + pid + '"] .jtag') || {}).textContent || '') }), o.pid || 'none');
  o.db2 = await QREAD15(pg);
  await pg.evaluate(() => { window.__projRefuse = false; }).catch(() => {});
  await CLK15(pg, '#qstrip [data-qretry="bad"]');
  o.sent = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 2 && !document.getElementById('qstrip'), null, 10000);
  o.calls = await EV15(pg, () => window.__calls.inserts.map(i => i.table + (i.row && i.row.project_id ? ':' + i.row.project_id : i.row && i.row.id ? ':' + i.row.id : '')));
}, {});
{ const o = LD['new job refused'] || {}, s = o.s1 || {}, s2 = o.s2 || {}, items = Array.isArray((o.db || {}).items) ? o.db.items : [], items2 = Array.isArray((o.db2 || {}).items) ? o.db2.items : [], job = items.find(x => x.kind === 'project') || {}, cl = Array.isArray(o.calls) ? o.calls : [];
  ok(o.bad && /^Couldn’t send the new job Retry/.test(s.strip || '') && (s.btns || [])[0] === 'Retry' && s.tag === 'Couldn’t send' && s.retry && s.tries === 1 && s.ph === 0 && s.ups === 0 && s.shown === 2 && items.length === 3 && job.hold === 1 && items.filter(x => x.kind === 'photo').length === 2,
    'perch 16 (6): a job the database refuses is not tried over and over: it stays as "Couldn’t send the new job" with Retry (on the strip and the page), and its 2 photos are kept on the phone, not sent', { s, items: items.map(x => ({ kind: x.kind, tries: x.tries, hold: x.hold, needs: x.needs })) });
  ok(/Couldn’t send the new job/.test(s2.strip || '') && s2.card === 'Couldn’t send' && items2.length === 3, 'perch 16 (6): after a reload it is all still there: the job on Home tagged Couldn’t send, the strip, the job and both photos in the queue', { s2, n: items2.length });
  ok(o.sent && cl[0] === 'projects:' + o.pid && cl.filter(x => x === 'project_photos:' + o.pid).length === 2 && cl.filter(x => /^projects:/.test(x)).length === 1, 'perch 16 (6): Retry sends the job, then its 2 photos, each once', cl); }

/* 8: the form at 390x844 on a touch phone */
await RUN15('the new job form at 390', {}, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg); await pg.waitForTimeout(250);
  o.fit = await EV15(pg, () => { const p = document.getElementById('pick'), de = document.documentElement; if (!p || !document.getElementById('njSrc')) return null; const r = p.getBoundingClientRect(), chips = [...p.querySelectorAll('#njSrc .chip')], tops = new Set(chips.map(b => Math.round(b.getBoundingClientRect().top)));
    const out = [...p.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.left < r.left - 0.5 || q.right > r.right + 0.5); }).map(e => e.id || String(e.className) || e.tagName);
    return { vw: de.clientWidth, sw: de.scrollWidth, pw: p.clientWidth, psw: p.scrollWidth, rows: tops.size, out: out.slice(0, 6), inputs: [...p.querySelectorAll('input')].map(i => parseFloat(getComputedStyle(i).fontSize)) }; });
  o.floor = await EV15(pg, FLOOR, '#pick'); o.con = await EV15(pg, CONTRAST, '#pick');
}, { vp: { width: 390, height: 844 }, touch: true });
{ const o = LD['the new job form at 390'] || {}, f = o.fit || {}, fl = o.floor || {}, k = o.con || {};
  ok(o.open && o.filled && !!o.fit && f.sw === f.vw && f.psw <= f.pw && f.rows >= 3 && !(f.out || []).length && (f.inputs || []).length === 3 && f.inputs.every(x => x >= 16), 'perch 16 (8): at 390x844 the form has no sideways scroll: the 18 lead-source chips wrap onto rows inside the sheet, and its 3 fields are 16px', { open: o.open, filled: o.filled, fit: o.fit });
  ok(o.open && Array.isArray(fl.bad) && fl.bad.length === 0 && Array.isArray(fl.tiny) && fl.tiny.length === 0 && Array.isArray(k.low) && k.low.length === 0 && k.n > 20, 'perch 16 (8): every button, chip and field in the form is a 44px target, no text is under 11px, and all of it reads at 4.5:1 or better', { open: o.open, floor: fl, low: k.low, n: k.n }); }

/* 2, 8: at a computer: New job on the Clients page, the same form with no camera */
await RUN15('new job at a computer', {}, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#side .mrow'); await pg.waitForTimeout(300);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.ctable'), null, 4000);
  o.btn = await EV15(pg, () => { const b = document.getElementById('njDesk'), h = document.querySelector('.top h1'); if (!b || !h) return null; const r = b.getBoundingClientRect(), q = h.getBoundingClientRect(); return { t: b.textContent.trim(), icon: !!b.querySelector('svg circle'), h: Math.round(r.height), row: Math.abs((r.top + r.height / 2) - (q.top + q.height / 2)) < 20 }; });
  await CLK15(pg, '#njDesk'); o.form = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000); o.filled = await NJFILL16(pg);
  o.f = await EV15(pg, () => { const p = document.getElementById('pick'), r = p ? p.getBoundingClientRect() : null; return { h3: ((document.querySelector('#pick h3') || {}).textContent || ''), go: document.querySelectorAll('#njGo').length, make: ((document.getElementById('njMake') || {}).textContent || '').trim(), focus: document.activeElement ? document.activeElement.id : '', cams: document.querySelectorAll('#shoot,[data-cam],#njGo').length, box: r ? { w: Math.round(r.width), mid: Math.round(r.left + r.width / 2 - innerWidth / 2) } : null }; });
  await CLK15(pg, '#njSrc [data-src="Referral"]'); await CLEARCL16(pg);
  await CLK15(pg, '#njMake'); o.made = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); await pg.waitForTimeout(300);
  o.after = await EV15(pg, () => ({ clicked: (window.__clicked || []).join(), view: window.Perch.state.view, h1: ((document.querySelector('.dname h1') || {}).textContent || ''), src: ((document.querySelector('.dname .pmeta .lsrc') || {}).textContent || ''), add: !!document.querySelector('.dname #addName'), stage: ((window.__calls.inserts.find(i => i.table === 'projects') || {}).row || {}).stage }));
}, { vp: DESK });
await RUN15('new job at a computer, location not shared', {}, [FETCH16], async (pg, o, c) => {
  await c.clearPermissions(); await pg.goto(P15); await pg.waitForSelector('#side .mrow'); await pg.waitForTimeout(300);
  const g0 = await EV15(pg, () => window.__geoCalls);
  o.form = await NJOPEN16(pg, true); await pg.waitForTimeout(800);
  o.f = await EV15(pg, (g) => ({ addr: (document.getElementById('njAddr') || {}).value, geo: window.__geoCalls - g, ask: (window.__geoAsk || []).length, focus: document.activeElement ? document.activeElement.id : '' }), g0);
}, { vp: DESK });
{ const o = LD['new job at a computer'] || {}, b = o.btn || {}, f = o.f || {}, a = o.after || {}, n = LD['new job at a computer, location not shared'] || {}, nf = n.f || {};
  ok(b.t === 'New job' && b.icon && b.h >= 44 && b.row, 'perch 16 (2): at a computer the Clients page has a New job button beside its heading', { btn: o.btn });
  ok(o.form && f.h3 === 'New job' && f.go === 0 && f.cams === 0 && f.make === 'Start job' && f.focus === 'njAddr' && !!f.box && Math.abs(f.box.mid) <= 2 && f.box.w <= 480, 'perch 16 (2, 8): it opens the same form, labelled New job, as a centred box, with no camera anywhere: one Start job, the typing starting in the address', f);
  ok(o.filled && o.made && a.clicked === '' && a.view === 'profile' && a.h1 === '21 Sample Street' && a.src === 'Referral' && a.add && a.stage === 'Lead', 'perch 16 (2, 7): with the browser already sharing its location the address is filled in; Start job makes the job and opens its page, with no camera', a);
  ok(n.form && nf.addr === '' && nf.geo === 0 && nf.ask === 0 && nf.focus === 'njAddr', 'perch 16 (2, 4): at a computer that has not shared its location the form asks for nothing (no location prompt, no lookup) and the address is typed', nf); }

/* ---- perch 16, after the review (the verifiers' cases, made-up data only) ---- */
/* 6: a server error that passes (a 500, then a proxy's 502 page) is tried again by itself; only a refusal waits */
await RUN15('new job, a server error passes', { __proj5xx: 1, PERCH_Q_SCALE: 0.02 }, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njGo'); await pg.waitForTimeout(200);
  await pg.setInputFiles('#camIn', JPF(3)).catch(() => {});
  o.landed = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 1 && !document.getElementById('qstrip'), null, 8000);
  o.s1 = await EV15(pg, () => ({ order: window.__calls.inserts.map(i => i.table), tags: document.querySelectorAll('.jtag').length }));
  await pg.evaluate(() => { window.__proj502 = 1; });
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000); await pg.waitForTimeout(400);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg);
  await pg.fill('#njAddr', '7 Second Way, Testville, OH 45999').catch(() => {}); await CLK15(pg, '#njMake');
  o.landed2 = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').length === 2 && !document.getElementById('qstrip'), null, 8000);
  o.s2 = await EV15(pg, () => ({ tries: window.__calls.inserts.filter(i => i.table === 'projects').map(i => i.row.street), tags: document.querySelectorAll('.jtag').length }));
}, {});
{ const o = LD['new job, a server error passes'] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, ord = Array.isArray(s1.order) ? s1.order : [];
  ok(o.landed && ord.join() === 'projects,projects,audit_events,project_photos' && s1.tags === 0, 'perch 16 (6), after the review: a 500 on the new job\'s insert is tried again by itself: the job, then its photo, land with no Retry pressed (only a refusal waits for Retry)', { landed: o.landed, s1 });
  ok(o.landed2 && Array.isArray(s2.tries) && s2.tries.join('|') === '21 Sample Street|21 Sample Street|7 Second Way|7 Second Way' && s2.tags === 0, 'perch 16 (6), after the review: so is a proxy\'s 502 page (an HTML answer)', { landed2: o.landed2, s2 }); }

/* 5: the street line written another way: a direction (N / North), another ending (Blvd / Boulevard), and the address
   found where the phone is, which Google writes short in the line and long in its parts */
const REVN16 = [{ types: ['street_address'], formatted_address: '15 N Sample St, Testville, OH 45999, USA', address_components: [{ long_name: '15', short_name: '15', types: ['street_number'] }, { long_name: 'North Sample Street', short_name: 'N Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }, { long_name: '45999', short_name: '45999', types: ['postal_code'] }] }];
const ADD16 = [{ id: 'n1', name: 'Test North', address: '15 N Sample St, Testville, OH', street: '15 N Sample St', city: 'Testville' }, { id: 'n2', name: 'Test Boulevard', address: '20 Sample Blvd, Testville, OH', street: '20 Sample Blvd', city: 'Testville' }];
await RUN15('new job, street forms', { __projAdd: ADD16, __revAns: REVN16 }, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '15 N Sample St, Testville, OH 45999', null, 5000); await pg.waitForTimeout(300);
  const DUP = () => { const d = document.getElementById('njDup'); return d ? [...d.querySelectorAll('[data-dup]')].map(b => b.getAttribute('data-dup')).join() : null; };
  o.found = await EV15(pg, DUP);
  for (const [k, a] of [['blvd', '20 Sample Boulevard, Testville, OH'], ['north', '15 North Sample Street, Testville, OH'], ['south', '15 S Sample St, Testville, OH']]) { await pg.fill('#njAddr', a).catch(() => {}); await pg.waitForTimeout(450); o[k] = await EV15(pg, DUP); }
}, {});
{ const o = LD['new job, street forms'] || {};
  ok(o.open && o.filled && o.found === 'n1', 'perch 16 (5), after the review: standing at a client\'s house saved as "15 N Sample St" (no map point), the address found there (Google: "15 N Sample St" in the line, "North Sample Street" in its parts) shows Already a client here?', o);
  ok(o.blvd === 'n2' && o.north === 'n1' && o.south === '', 'perch 16 (5), after the review: "20 Sample Boulevard" matches 20 Sample Blvd and "15 North Sample Street" matches 15 N Sample St; South is another street', o); }

/* 4: one failed read of the map key, with bars showing, is not kept for the rest of the session */
await RUN15('new job, the key read fails once', { __revFail: true }, [FETCH16], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); await WAITF(pg, () => /Type it/.test(((document.getElementById('njWhere') || {}).textContent || '')), null, 4000);
  o.first = await EV15(pg, () => ({ addr: document.getElementById('njAddr').value, where: document.getElementById('njWhere').textContent, cfg: window.__cfgAsk, ask: window.__geoAsk.length }));
  await pg.evaluate(() => { window.__revFail = false; });
  await CLK15(pg, '#njLoc'); o.second = await NJFILL16(pg);
  o.s2 = await EV15(pg, () => ({ cfg: window.__cfgAsk, ask: window.__geoAsk.length }));
}, {});
{ const o = LD['new job, the key read fails once'] || {}, f = o.first || {}, s = o.s2 || {};
  ok(o.open && f.addr === '' && /Couldn’t find the address here/.test(f.where || '') && o.second && s.cfg > f.cfg && s.ask === 1, 'perch 16 (4), after the review: when the key could not be read (bars, no answer), Use my location asks for it again once the server answers and fills the address in (it was kept as missing until Perch was reloaded)', { first: f, second: o.second, s }); }

/* 2, 3, the look: the form's errors are red; a street line of only commas is no address; Add name with nothing typed;
   an Add name the row rules let through to nothing is not called saved; the audit line is cut at 300 characters */
await RUN15('new job, errors and odd input', {}, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard');
  o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg);
  const COL = (sel) => { const e = document.querySelector(sel); return e ? { t: e.textContent, c: getComputedStyle(e).color, bad: e.classList.contains('bad') } : null; };
  await CLK15(pg, '#njMake'); await pg.waitForTimeout(150); o.nosrc = await EV15(pg, COL, '#njErr');
  await CLK15(pg, '#njSrc [data-src="Other"]');
  await pg.fill('#njAddr', ' , , ').catch(() => {}); await CLK15(pg, '#njMake'); await pg.waitForTimeout(200);
  o.punct = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'projects').length, focus: (document.activeElement || {}).id }));
  o.where = await EV15(pg, COL, '#njWhere'); o.err = await EV15(pg, COL, '#njErr');
  await pg.fill('#njAddr', '9 Typed Ave, Sampletown, OH 45998').catch(() => {}); await pg.waitForTimeout(150); o.where2 = await EV15(pg, COL, '#njWhere');
  await CLK15(pg, '#njMake'); o.made = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'audit_events'), null, 6000); await pg.waitForTimeout(500);
  await CLK15(pg, '#addName'); await WAITF(pg, () => !!document.getElementById('nmIn'), null, 3000);
  await CLK15(pg, '#nmSave'); await pg.waitForTimeout(150); o.nm = await EV15(pg, COL, '#nmErr');
  await pg.evaluate(() => { window.__projNoUpd = true; });
  await pg.fill('#nmIn', 'Test Refused').catch(() => {}); await CLK15(pg, '#nmSave'); await WAITF(pg, () => /Couldn’t save/.test(((document.getElementById('nmErr') || {}).textContent || '')), null, 4000);
  o.ref = await EV15(pg, () => ({ err: (document.getElementById('nmErr') || {}).textContent, sheet: !!document.getElementById('nmIn'), upd: window.__calls.updates.filter(u => u.table === 'projects').length, toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'), h1: ((document.querySelector('.top h1') || {}).textContent || '') }));
  await pg.evaluate(() => { window.__projNoUpd = false; }); await CLK15(pg, '#nmClose');
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg);
  await pg.fill('#njName', 'Test ' + 'Verylongname'.repeat(40)).catch(() => {}); await CLK15(pg, '#njMake');
  o.long = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').length === 2, null, 6000);
  o.aud = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'audit_events').map(i => i.row.detail));
}, {});
{ const o = LD['new job, errors and odd input'] || {}, RED = 'rgb(207, 17, 36)', nsrc = o.nosrc || {}, w = o.where || {}, er = o.err || {}, w2 = o.where2 || {}, nm = o.nm || {}, rf = o.ref || {}, aud = Array.isArray(o.aud) ? o.aud : [];
  ok(o.open && /Pick where this lead came from/.test(nsrc.t || '') && nsrc.c === RED && (o.punct || {}).ins === 0 && /Type the address/.test(er.t || '') && er.c === RED && w.t === 'Type the address, or tap Use my location.' && w.c === RED && w.bad && w2.t === '' && !w2.bad && w2.c !== RED, 'perch 16 (2), after the review: the form\'s errors are in red (no lead source; no address), so is the line under the address while it says to type one, and it goes back to grey once an address is typed', { nosrc: nsrc, err: er, where: w, where2: w2 });
  ok((o.punct || {}).ins === 0 && (o.punct || {}).focus === 'njAddr' && o.made, 'perch 16 (3), after the review: an address of only commas and spaces is no address: nothing is made and the focus goes to the field (a typed one then works)', { punct: o.punct, made: o.made });
  ok(nm.t === 'Type the name first.' && nm.c === RED, 'perch 16 (3), after the review: Add name with nothing typed says so in red', nm);
  ok(rf.err === 'Couldn’t save the name. Add it in the Cardinal app.' && rf.sheet && rf.upd === 1 && !/Name saved/.test(rf.toast || '') && rf.h1 === '9 Typed Ave', 'perch 16 (3), after the review: an Add name the database lets through to no row (its row rules) is not called saved: the sheet stays with the reason, the title stays the street', rf);
  ok(o.long && aud.length === 2 && aud[0] === 'Lead created in Perch — 9 Typed Ave' && aud[1].length === 300 && aud[1].indexOf('Lead created in Perch — Test Verylongname') === 0, 'perch 16 (3), after the review: the audit line is cut at 300 characters, as the Cardinal app\'s auditLog() cuts it', { long: o.long, lens: aud.map(a => String(a).length), first: aud[0] }); }

/* 2: a double tap on Start job: the second tap lands on what took the sheet's place (the camera button at 390, From
   phone at 375) and must do nothing */
for (const [w, h, sel] of [[390, 844, '#njMake'], [375, 667, '#njGo']]) {
  await RUN15('new job, double tap ' + w, {}, [FETCH16, CLICKS], async (pg, o) => {
    await pg.goto(P15); await pg.waitForSelector('#home .pcard');
    o.open = await NJOPEN16(pg); o.filled = await NJFILL16(pg); await CLK15(pg, '#njSrc [data-src="Truck"]');
    const bb = await pg.locator(sel).boundingBox().catch(() => null); await CLEARCL16(pg);
    await pg.tap(sel).catch(() => {}); await pg.waitForTimeout(120);
    o.first = await EV15(pg, () => (window.__clicked || []).join());
    /* what is under the finger now (a touch also reaches a button just beside the point) */
    o.under = bb ? await EV15(pg, (p) => { const e = document.elementFromPoint(p[0], p[1]); if (!e) return 'nothing'; const b = e.closest('button,a,[data-go],[data-ph],input'); return b ? (b.id || b.getAttribute('data-go') || b.tagName.toLowerCase()) : (e.className || e.tagName.toLowerCase()); }, [bb.x + bb.width / 2, bb.y + bb.height / 2]) : 'no box';
    if (bb) await pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2).catch(() => {});
    await pg.waitForTimeout(500);
    o.after = await EV15(pg, () => ({ clicked: (window.__clicked || []).join(), rows: window.__calls.inserts.filter(i => i.table === 'projects').length, view: window.Perch.state.view, sheet: !!document.getElementById('pick'), viewer: !!document.getElementById('viewer') }));
  }, { vp: { width: w, height: h }, touch: true });
  { const o = LD['new job, double tap ' + w] || {}, a = o.after || {};
    ok(o.open && o.filled && o.under !== 'no box' && a.clicked === o.first && o.first === (sel === '#njGo' ? 'camIn' : '') && a.rows === 1 && a.view === 'profile' && !a.sheet && !a.viewer, 'perch 16 (2), after the review: at ' + w + ' a double tap on ' + (sel === '#njGo' ? 'Start job and take photos' : 'Start job') + ' makes one job, and the second tap does nothing on what is under it (' + (o.under || '?') + ')', o); } }

/* 2: the browser's Back (Android's back gesture) with the form open steps back inside Perch: the form to the chooser,
   the chooser closed; closed any other way, the sheet leaves no history entry behind */
await RUN15('new job, Back', {}, [FETCH16, CLICKS], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  const AT = () => ({ url: location.href, chooser: !!document.getElementById('chq'), form: !!document.getElementById('njAddr'), sheet: !!document.getElementById('pick'), view: window.Perch ? window.Perch.state.view : '', st: JSON.stringify(history.state) });
  o.open = await NJOPEN16(pg); await NJFILL16(pg); await pg.fill('#njName', 'Test Keep').catch(() => {});
  await pg.goBack({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(400); o.b1 = await EV15(pg, AT);
  await pg.goBack({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(400); o.b2 = await EV15(pg, AT);
  o.open2 = await NJOPEN16(pg); await NJFILL16(pg); await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njMake'); await pg.waitForTimeout(600); o.b3 = await EV15(pg, AT);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000); await pg.waitForTimeout(300);
  await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.querySelector('#pick [data-choose]'), null, 3000); await CLK15(pg, '#pick [data-choose]'); await pg.waitForTimeout(600); o.b4 = await EV15(pg, AT);
}, {});
{ const o = LD['new job, Back'] || {}, b1 = o.b1 || {}, b2 = o.b2 || {}, b3 = o.b3 || {}, b4 = o.b4 || {};
  ok(o.open && b1.url === P15 && b1.chooser && !b1.form && b1.view === 'home' && b2.url === P15 && !b2.sheet && b2.view === 'home', 'perch 16 (2), after the review: Back with the New job form open goes back to the chooser, and Back again closes it, Perch still open (it left Perch, and what was typed)', { b1, b2 });
  ok(b3.view === 'profile' && !b3.sheet && !/perchPick/.test(b3.st || '') && b4.view === 'profile' && !b4.sheet && !/perchPick/.test(b4.st || ''), 'perch 16 (2), after the review: after Start job, or picking a client in the chooser, no history entry of the sheet is left behind', { b3, b4 }); }

/* 6: the phone could not take the landed job off its queue (a write to its storage refused): the photo still goes, and
   after a reload the job is not sent again and no second "Lead created" line is written */
const DELFAIL16 = () => { try { const D = IDBObjectStore.prototype.delete; IDBObjectStore.prototype.delete = function () { if (window.__delFail && this.name === 'items') throw new DOMException('The write failed.', 'UnknownError'); return D.apply(this, arguments); }; } catch (e) {} };
await RUN15('new job, the queue cannot let go', { PERCH_Q_SCALE: 0.05 }, [FETCH16, CLICKS, DELFAIL16], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); await pg.waitForTimeout(300); await pg.fill('#njAddr', '9 Stuck St, Testville, OH 45999').catch(() => {}); await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njGo'); await pg.waitForTimeout(300);
  await pg.setInputFiles('#camIn', JPF(1)).catch(() => {}); await pg.waitForTimeout(400);
  await pg.evaluate(() => { window.__delFail = true; });
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000); await pg.waitForTimeout(300);
  o.s1 = await EV15(pg, () => window.__calls.inserts.map(i => i.table)); o.db1 = await QREAD15(pg);
  await pg.reload(); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(2500);
  o.s2 = await EV15(pg, () => window.__calls.inserts.map(i => i.table)); o.db2 = await QREAD15(pg);
}, {});
{ const o = LD['new job, the queue cannot let go'] || {}, s1 = Array.isArray(o.s1) ? o.s1 : [], s2 = Array.isArray(o.s2) ? o.s2 : [], i1 = Array.isArray((o.db1 || {}).items) ? o.db1.items : [], i2 = Array.isArray((o.db2 || {}).items) ? o.db2.items : null, j1 = i1.find(x => x.kind === 'project') || {};
  ok(o.sent && s1.filter(x => x === 'projects').length === 1 && s1.filter(x => x === 'audit_events').length === 1 && s1.filter(x => x === 'project_photos').length === 1 && j1.landed === 1, 'perch 16 (6), after the review: when the phone cannot take the landed job off its queue, its photo still goes (it waits on the job having landed), and the job is marked landed on the phone', { s1, job: { landed: j1.landed, kind: j1.kind } });
  ok(!!i2 && s1.filter(x => x === 'projects').length === 1 && !s2.includes('projects') && !s2.includes('audit_events') && !i2.some(x => x.kind === 'project'), 'perch 16 (6), after the review: after a reload that job is not sent again, no second "Lead created" line is written, and it is taken off the queue', { s2, left: (i2 || []).map(x => x.kind) }); }

/* 3, 6: Add name while the queue is reading what it holds: the job goes with the name, not the read from before it.
   The read is held back the way a slow phone holds it (the queue's list read gives what it held before the name) */
const STALE16 = () => { try { const G = IDBObjectStore.prototype.getAll; IDBObjectStore.prototype.getAll = function () { const r = G.apply(this, arguments); if (window.__stale && this.name === 'items') { const old = window.__stale; Object.defineProperty(r, 'result', { configurable: true, get() { return old; } }); } return r; }; } catch (e) {} };
await RUN15('new job, a name added while the queue reads', { PERCH_Q_SCALE: 0.05 }, [FETCH16, CLICKS, STALE16], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(200);
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.open = await NJOPEN16(pg); await pg.waitForTimeout(300); await pg.fill('#njAddr', '6 Later Ln, Testville, OH 45999').catch(() => {}); await CLK15(pg, '#njSrc [data-src="Truck"]'); await CLK15(pg, '#njMake'); await pg.waitForTimeout(500);
  o.before = await QREAD15(pg);
  await pg.evaluate((items) => { window.__staleSnap = items; }, (o.before || {}).items || []);
  await CLK15(pg, '#addName'); await WAITF(pg, () => !!document.getElementById('nmIn'), null, 3000); await pg.fill('#nmIn', 'Test Later').catch(() => {}); await CLK15(pg, '#nmSave'); await pg.waitForTimeout(300);
  await pg.evaluate(() => { window.__stale = window.__staleSnap; });
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 8000); await pg.waitForTimeout(300);
  await pg.evaluate(() => { window.__stale = null; });
  o.row = await EV15(pg, () => { const r = (window.__calls.inserts.find(i => i.table === 'projects') || {}).row || {}; let k = {}; try { k = JSON.parse(r.checklist || '{}') || {}; } catch (e) {} return { name: r.name, later: !!k.name_later, aud: ((window.__calls.inserts.find(i => i.table === 'audit_events') || {}).row || {}).detail }; });
}, {});
{ const o = LD['new job, a name added while the queue reads'] || {}, r = o.row || {}, bi = Array.isArray((o.before || {}).items) ? o.before.items : [];
  ok(o.open && bi.some(x => x.kind === 'project' && x.row && x.row.name === '6 Later Ln') && o.sent && r.name === 'Test Later' && !r.later && r.aud === 'Lead created in Perch — Test Later', 'perch 16 (3, 6), after the review: a name added while the queue was reading the job is the name it sends (with name_later off), not the street from the read before it', { row: r, before: bi.map(x => x.kind + ':' + ((x.row || {}).name || '')) }); }

/* 1 (as perch 10a): Theo's iPhone sat zoomed in and slid sideways. iOS zooms in when a form control under 16px gets
   focus and leaves it zoomed. Checked on a 375px touch phone with made-up clients with very long names (?long), the
   new job form among the screens */
const SIDEWAYS = () => {
  /* the screen is the layout viewport (clientWidth): a mobile browser zooms OUT to fit a too-wide page, and then
     innerWidth grows to match it and a too-wide page would measure as fitting */
  const de = document.documentElement, iw = de.clientWidth, off = [];
  const free = (e) => { for (let p = e.parentElement; p && p !== document.body && p !== de; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible') return false; if (s.position === 'fixed') return true; } return true; };
  document.querySelectorAll('body *').forEach(e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || !e.getClientRects().length) return; const r = e.getBoundingClientRect(); if (r.width && (r.right > iw + 0.5 || r.left < -0.5) && free(e)) off.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']'); });
  return { iw, sw: de.scrollWidth, scale: window.visualViewport ? visualViewport.scale : 1, off, ctl: [...document.querySelectorAll('input,select,textarea')].map(c => [c.id || c.tagName.toLowerCase(), parseFloat(getComputedStyle(c).fontSize)]) };
};
/* text that runs past the screen or out of the box that clips it, and any scroller other than the sideways rows (the
   card reel, the chips) that can scroll sideways. An ellipsis is a cut on purpose and is skipped, and so is the client
   row's one-line meta strip, which clips by design */
const TEXTPAST = () => {
  const iw = document.documentElement.clientWidth, out = [], wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = wk.nextNode(); t; t = wk.nextNode()) {
    const el = t.parentElement; if (!t.textContent.trim() || !el || !el.getClientRects().length) continue;
    let lo = 0, hi = iw, skip = false;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || s.textOverflow === 'ellipsis' || p.matches('.reel,.chips,.client .meta')) { skip = true; break; }
      if (s.overflowX !== 'visible') { const b = p.getBoundingClientRect(); lo = Math.max(lo, b.left); hi = Math.min(hi, b.right); }
      if (s.position === 'fixed') break;
    }
    if (skip) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect();
    if (b.width && (b.right > hi + 0.5 || b.left < lo - 0.5)) out.push(t.textContent.trim().slice(0, 24) + ' [' + Math.round(b.left) + ',' + Math.round(b.right) + ' in ' + Math.round(lo) + ',' + Math.round(hi) + ']');
  }
  const side = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return (s.overflowX === 'auto' || s.overflowX === 'scroll') && !e.matches('.reel,.chips') && e.getClientRects().length && e.scrollWidth > e.clientWidth + 1; }).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' ' + e.scrollWidth + '/' + e.clientWidth);
  return { out, side };
};
try { const mctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await mctx.route('**/*', ROUTE14);
  const pg = await mctx.newPage(); await pg.addInitScript(FAKE); await pg.addInitScript(FETCH16); pg.on('pageerror', e => errs.push('phone 375: ' + String(e)));
  const wide = [], cut = [], sizes = {}; let seen = 0, reelTA = '', reel = null;
  const look = async (name) => { await pg.evaluate(() => scrollTo(0, 0)); const r = await pg.evaluate(SIDEWAYS); seen++; if (r.sw !== r.iw || r.scale !== 1 || r.off.length) wide.push(name + ': ' + r.sw + '/' + r.iw + ' at ' + r.scale + 'x ' + r.off.join(' ')); r.ctl.forEach(([k, px]) => { sizes[k] = px; });
    const t = await pg.evaluate(TEXTPAST); if (t.out.length || t.side.length) cut.push(name + ': ' + t.out.concat(t.side).join(' | ')); };
  /* taps go through the page itself, so a page wider than the screen still reports red instead of stalling */
  const tap = (sel) => pg.evaluate((q) => document.querySelector(q).click(), sel);
  const step = async (name, fn) => { try { await fn(); await look(name); } catch (e) { wide.push(name + ': could not run - ' + String(e).split('\n')[0].slice(0, 90)); } };
  await pg.goto(pathToFileURL(file).href + '?long=1');
  await step('home', async () => { await pg.waitForSelector('#home .pcard'); await pg.waitForFunction(() => /added/.test(document.getElementById('hupd').innerText)); await pg.waitForTimeout(300); reelTA = await pg.$eval('#reel', e => getComputedStyle(e).touchAction);
    reel = await pg.evaluate(() => ({ head: Math.round(document.querySelector('#home .hsec h2').getBoundingClientRect().left), card: Math.round(document.querySelector('#reel .pslot').getBoundingClientRect().left), x: document.getElementById('reel').scrollLeft })); });
  await step('menu open', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); });
  await step('home after the menu', async () => { await tap('#scrim'); await pg.waitForFunction(() => !document.getElementById('drawer')); });
  await step('clients list', async () => { await tap('#seeAll'); await pg.waitForSelector('#rows .client'); });
  await step('camera chooser', async () => { await tap('#shoot'); await pg.waitForSelector('#pick #chq'); });
  await step('new job form', async () => { await tap('#njOpen'); await pg.waitForSelector('#njAddr'); await pg.waitForFunction(() => document.getElementById('njAddr').value !== ''); });
  await step('long client page', async () => { await tap('#scrim'); await tap('[data-pid="l8"]'); await pg.waitForSelector('.status'); });
  await step('job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick'); });
  await step('chat page', async () => { await tap('#jobClose'); await tap('.chatrow'); await pg.waitForSelector('#chatpage'); });
  await step('shot list', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('[data-go="shots"]'); await pg.waitForSelector('.seg'); });
  await step('no-space client page', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('.top [data-back]'); await pg.waitForSelector('#rows .client'); await tap('[data-pid="l9"]'); await pg.waitForSelector('.status'); await pg.waitForSelector('.addr'); });
  await step('no-space job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick dl'); });
  await step('no-space gallery', async () => { await tap('#jobClose'); await tap('[data-go="gallery"]'); await pg.waitForSelector('.seg'); });
  await step('recents', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="recents"]'); await pg.waitForSelector('#rec .rec'); });
  await step('sign in', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="signout"]'); await pg.waitForSelector('#si'); });
  ok(seen === 15 && wide.length === 0, 'perch 16 (1): on a 375px phone, with very long made-up names and addresses, no page is wider than the screen and nothing runs past its edges, menu open or closed, the new job form among them (as perch 10a)', wide);
  ok(seen === 15 && cut.length === 0, 'perch 16 (1): and no text is cut off at the screen edge or inside its box, and no sheet or menu scrolls sideways, with a name, address and crew name that have no spaces (as perch 10a)', cut);
  ok(Object.keys(sizes).length >= 6 && Object.values(sizes).every(px => px >= 16), 'perch 16 (1): every input, select and textarea is at least 16px, so iOS never zooms the page in when one is tapped (as perch 10a)', sizes);
  const pc = await pg.evaluate(() => { const h = getComputedStyle(document.documentElement), b = getComputedStyle(document.body); return { ta: [h.touchAction, b.touchAction].join(), ox: [h.overflowX, b.overflowX].join(), vp: document.querySelector('meta[name=viewport]').content }; });
  ok(pc.ta === 'manipulation,manipulation' && reelTA === 'manipulation' && !/maximum-scale|user-scalable/i.test(pc.vp), 'perch 16 (1): double-tap zoom is off (touch-action: manipulation) and pinch zoom still works (no maximum-scale, no user-scalable) (as perch 10a)', Object.assign({ reel: reelTA }, pc));
  ok(pc.ox === 'clip,clip', 'perch 16 (1): html and body clip sideways overflow with clip, not hidden, so sticky still works (as perch 10a)', pc.ox);
  ok(!!reel && Math.abs(reel.card - reel.head) <= 1, 'perch 16 (1): on Home the first client card lines up with the Clients heading instead of snapping to the screen edge (as perch 10a)', reel);
  await mctx.close(); } catch (e) { ok(false, 'perch 16 (1): the 375px phone checks could not run on this build: ' + String(e).slice(0, 160)); }
"""
assert U not in GATE16 and NBSP not in GATE16
g = sub(g, "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n",
        GATE16 + "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n")
assert g.count(U) == G_U0 - GATE_U_CUT, (g.count(U), G_U0, GATE_U_CUT)
save(T_GATE, g)


# ------------------------------------------------------------------------------------------------ the build log
LOG16 = ("**perch 16: a new job from the camera (5 Dec 2026).** The camera's \"Photos for which client?\" sheet now leads with New job here "
         "(a plus in a circle), a short form in the same sheet: the address found where the phone is (Google's reverse lookup through the "
         "key the map already uses, US answers only, \", USA\" dropped, split the way the Cardinal app splits a Google address; a failure or "
         "no signal leaves it empty to type and never holds the form up), Use my location, Name (optional, \"Add later\"), Phone (optional), "
         "where the lead came from (the Cardinal app's 18 lead sources as chips, one required, this phone's last pick chosen) and What work "
         "(optional), then Start job and take photos or a quiet Start job. A computer gets New job beside the Clients heading: the same form, "
         "no camera, typed, its location used only when the browser already shares it. Start job makes the job on the phone at once (an id "
         "made there) and queues it ahead of its photos in the perch 15 queue: one projects row the way the Cardinal app writes one (name, "
         "address, street, city, state, zip, phone, email and notes empty, stage Lead, created_by the person signed in, a text checklist with "
         "stage_since, t_Lead, lead_source, the work picked, the phone's point when the address came from it, created_in perch, name_later; "
         "no sales rep or PO, the database fills them), then one audit_events line (a failure there is ignored). With no name the street is "
         "the name and the page offers Add name (projects.name, name_later off). A client within about 60 m, or on the same street line "
         "(St/Street, Rd/Road, Dr/Drive, Ave/Avenue, Ct/Court, Ln/Lane, Blvd, Pl, Cir, Pkwy, Ter, Trl, Hwy, Sq, Wy and N/North to SW/Southwest "
         "taken as one; the line as split and as the field shows it), shows \"Already a client here?\" with Use this one "
         "(that client and the camera); the first Start job press with it showing makes nothing. With no signal the job opens at once, "
         "tagged Waiting to send on its page, Home and the list; its photos wait for it and go after it; an \"already exists\" answer counts "
         "as sent; a job the database refuses (its row rule, a value or field it will not take, a 400 or 403) stays as Couldn't send with "
         "Retry and keeps its photos, also over a reload, while a server error (5xx, a gateway's HTML page) is tried again by itself. "
         "After the review, also: the form's error lines are red (.pick p had made them grey), and the line under the address while it "
         "says to type one; an address with no letter or number in its street line is refused; a key the map could not read is not kept "
         "for the session (the form asks again; the Map waits 30 s); the job is marked landed on the phone before its audit line, so one "
         "the phone cannot take off its queue is never sent or logged twice and does not hold its photos; the audit line is cut at 300 "
         "characters; the job is sent as the queue holds it at that moment (an Add name meanwhile is kept); Add name asks for the row back "
         "and says it could not save when none came; a tap within 0.4 s at the spot of Start job (the second of a double tap) does nothing; "
         "the browser's Back steps from the form to the chooser and closes it, inside Perch. Ported from perch "
         "10a/10b on main: no client list in any menu (phone, iPad, the computer's side panel; the Clients row opens the Clients page), the "
         "phone menu at most 300px and 78% of the screen, every field 16px, touch-action manipulation, html and body overflow-x clip, long "
         "names and addresses wrap; not the computer layout of perch 18/21. No database change. gate_perch1.mjs 365 -> 425 checks (66 new, "
         "17 of them from the review; the 6 perch 8 drawer-list checks retired, 4 changed for the menu without clients and the build label), "
         "425/425 on perch 16; the same gate with only the file path changed gives 358/425 on perch 15: 63 of the new checks red with what "
         "they saw, plus the 3 changed menu checks and the build label; the other 3 new ones (a tap beside the menu closes it, the Clients "
         "row opens the Clients page, Sign out on screen unscrolled) guard what perch 15 already did. On the perch 16 build from before the "
         "review it gives 405/425: all 17 review checks red with what they saw, and 3 perch 14/15 checks that need the files beside "
         "perch/index.html (the manifest, the service worker), which a copy outside the repo has not. A WebKit run from the session "
         "scratchpad (iPhone 375/390/430, iPad 1194 and 834 by touch, a mouse computer at 1194/1720/3440): 63/63, and 5/5 on the review's "
         "Back, double tap and red errors (iPhone 13 and SE; before the review Back left Perch). The real-data check (the 342 real past "
         "jobs through the gate's fake, scratch only): 0 page errors and its 19 checks pass, the customer-only ones among them. Not run: "
         "a real phone, Google's real answer, the real database (no job was made in it). Script: patch_perch16.py.")
assert U not in LOG16 and NBSP not in LOG16
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Not run: Theo's monitor and a real computer browser.\n") and 'perch 16' not in d
d += '\n' + LOG16 + '\n'
save(T_LOG, d)
print('perch 16 written: index.html, gate_perch1.mjs, cardinal_build_log.md')
