import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# perch 12 (Theo, 4 Dec 2026: "Mobile should be different than desktop", then "Build with all 4").
# From 1100px wide the app gets its own layout, borrowed from four Mobbin references (layout only):
#   Midjourney - side menu, one search bar across the top, photos grouped by day
#   Shopify customer page - client page: photos left, status + job details + chat right, a facts strip
#   Attio record page - tabs on the client page (Photos, By shot)
#   Air viewer - a big photo with a details panel (proof, place, who, the notes on that photo)
# plus: Home in columns, Clients as a sortable table, sheets as centred boxes, drag-and-drop upload,
# hover details on tiles, arrow keys and Esc in the viewer. The phone layout is unchanged.

sub("var PERCH_BUILD = 'perch 11 \u00b7 2026-12-04';", "var PERCH_BUILD = 'perch 12 \u00b7 2026-12-04';")

# ---- CSS: drop the bottom-bar rules the computer no longer uses; the new rules go at the end ----
sub("""  body.has-side .wrap{max-width:none;padding-left:32px;padding-right:32px}
  .drawer.side{width:340px;z-index:5;box-shadow:none;border-right:1px solid var(--line)}
  body.has-side .tabbar{left:340px;justify-content:center;gap:28px}
  body.has-side #menuBtn{display:none}
  body.has-side .grid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px}
  body.has-side .reel{margin:0;padding:2px 0 8px;overflow-x:auto}
  body.has-side .pslot{width:300px}
  body.has-side .marking{left:340px}
  body.has-side [data-menu]{display:none}
  body.has-side .acts{justify-content:flex-start;gap:44px}
  body.has-side .quick{max-width:720px}
  body.has-side .search{max-width:720px}
  body.has-side .rec .grid{grid-template-columns:repeat(auto-fill,180px)}
  body.has-side .tabbar .tab{flex:none;min-width:120px}
}""", """  body.has-side .wrap{max-width:none;padding:64px 32px 48px}
  .drawer.side{width:340px;z-index:5;box-shadow:none;border-right:1px solid var(--line)}
  body.has-side .grid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px}
  body.has-side .ph{border-radius:8px}
  body.has-side .reel{margin:0;padding:2px 0 8px;overflow-x:auto}
  body.has-side .pslot{width:300px}
  body.has-side [data-menu]{display:none}
  body.has-side .search{max-width:720px}
  body.has-side .rec .grid{grid-template-columns:repeat(4,minmax(0,1fr))}
}""")
sub("  body.has-chat .tabbar{right:400px}\n", "")
sub("@media (min-width:1100px){ #pmap{height:calc(100vh - 290px)} }", "@media (min-width:1100px){ #pmap{height:calc(100vh - 330px)} }")

sub(".pick dd{margin:0;font-weight:600}\n</style>", r""".pick dd{margin:0;font-weight:600}
/* ---- perch 12: the computer layout (Theo, 4 Dec 2026: "Mobile should be different than desktop") ----
   From 1100px wide: no bottom bar. The menu is the side panel, one search bar runs across the top, Home
   is columns, Clients is a table, a client page is photos on the left with the status, job details and
   chat on the right, and the photo viewer has a details panel. The phone layout is unchanged. */
.dtop{position:fixed;top:0;left:340px;right:0;height:64px;display:flex;align-items:center;gap:16px;padding:0 32px;background:rgba(250,249,245,.94);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);z-index:4}
body.has-chat .dtop{right:400px}
.dtop .dsearch{flex:1;max-width:560px;min-height:44px}
.dtop .dsearch input{min-height:42px}
.dtop .marking{position:static;transform:none;box-shadow:none;padding:6px 14px;font-size:13.5px;white-space:nowrap}
.dday{margin-left:auto;color:var(--muted);font-weight:600;font-size:14px;white-space:nowrap}
.dshoot{flex:none;min-height:44px;border:0;border-radius:12px;background:var(--slate);color:#fff;font-weight:700;padding:0 16px;display:inline-flex;align-items:center;gap:8px}
.dshoot svg{width:18px;height:18px}
.dbtn{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-weight:600;font-size:14px;display:inline-flex;align-items:center;justify-content:center;gap:7px;text-decoration:none;position:relative;white-space:nowrap}
.dbtn svg{width:17px;height:17px}
.dbtn.solid{background:var(--slate);border-color:var(--slate);color:#fff}
@media (hover:hover){ .dbtn:not(.soon):hover{border-color:#C4BDB1} .dbtn.solid:not(.soon):hover{background:#3A4754} }
/* Home */
.dsub{margin:2px 0 18px;color:var(--muted);font-size:15px}
.dgrid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:28px;align-items:start}
.dmain .hsec{margin:0 0 6px;gap:12px}
.dmain .hsec .chips{padding:0;margin:0 auto 0 4px}
body.has-side .dhome .reel{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px;overflow:visible;margin:0;padding:4px 0 8px;scroll-snap-type:none}
body.has-side .dhome .pslot{width:auto;max-width:none}
.dpanel{padding:6px 16px 10px;margin:0 0 16px}
.dpanel .hsec{margin:4px 0 2px}
.dpanel .rec{border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none;padding:12px 0;margin:0}
.dpanel .rec:last-child{border-bottom:0}
.tlab{margin:8px 0 0;font-weight:600;font-size:13px;color:var(--muted)}
.tnone{margin:6px 0 10px;color:var(--muted);font-size:14px}
.trow{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:6px 2px;border:0;border-bottom:1px solid var(--line);background:transparent;text-align:left;color:var(--ink)}
.trow:last-child{border-bottom:0}
.trow i{flex:none;width:10px;height:10px;border-radius:50%}
.trow > span{flex:1;min-width:0}
.trow b{display:block;font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.trow small{display:block;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.trow svg{width:16px;height:16px;color:var(--muted)}
@media (hover:hover){ .trow:hover b{text-decoration:underline} }
@media (max-width:1399px){ .dgrid{grid-template-columns:minmax(0,1fr) 320px} }
/* Clients as a table */
.ctable{width:100%;max-width:1680px;border-collapse:separate;border-spacing:0;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;font-size:14.5px}
.ctable th{background:#F6F4EF;text-align:left;font-weight:600;font-size:13px;color:var(--muted);border-bottom:1px solid var(--line);padding:2px 8px;white-space:nowrap}
.ctable th.num{text-align:right}
.ctable .ths{min-height:40px;border:0;background:transparent;color:inherit;font:inherit;padding:0 6px;border-radius:8px}
.ctable th[aria-sort] .ths{color:var(--ink);font-weight:700}
@media (hover:hover){ .ctable .ths:hover{color:var(--ink);background:rgba(30,35,40,.06)} .ctable tbody tr:hover td{background:#F8F6F1} }
.ctable td{padding:6px 14px;border-bottom:1px solid var(--line);vertical-align:middle;white-space:nowrap;max-width:340px;overflow:hidden;text-overflow:ellipsis}
.ctable tbody tr:last-child td{border-bottom:0}
.ctable tbody tr{cursor:pointer}
.ctable td.num{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
.ctable .mut{color:var(--muted)}
.ctable .tname{display:flex;align-items:center;gap:10px;min-height:44px;border:0;background:transparent;padding:0;text-align:left;font-weight:700;font-size:15px;color:var(--ink)}
.ctable .tname .av{width:34px;height:34px;font-size:12.5px}
.ctable .tname .pill{margin:0 0 0 4px}
.dcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:0 14px;max-width:1680px}
.dcards .sec,.dcards .empty{grid-column:1/-1}
/* a client */
.dhead{display:flex;align-items:flex-start;gap:4px;padding:20px 0 4px}
.dhead > .iconbtn{margin:-4px 0 0 -12px}
.dname{flex:1;min-width:0}
.dname h1{font-size:28px}
.dname .addr{margin:2px 0 0;min-height:32px}
.dacts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;padding-top:2px}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:14px 0 4px;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.fact{padding:12px 16px;border-left:1px solid var(--line)}
.fact:first-child{border-left:0}
.fact span{display:block;font-size:13px;color:var(--muted);font-weight:600}
.fact b{display:block;font:700 19px/1.25 var(--body);margin-top:2px}
.dtabs{display:flex;align-items:center;gap:4px;border-bottom:1px solid var(--line);margin:18px 0 2px}
.dtab{min-height:48px;padding:0 14px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;font-weight:600;font-size:15px;color:var(--muted);display:inline-flex;align-items:center;gap:8px}
.dtab span{font:600 12.5px var(--body);background:var(--bg);border-radius:10px;padding:2px 8px;color:var(--muted)}
.dtab[aria-selected="true"]{color:var(--ink);border-bottom-color:var(--ink)}
.dtabs .sp{flex:1}
.dhint{color:var(--muted);font-size:13px;margin-right:4px}
.dtabs .dbtn{margin-bottom:6px}
.dinfo{flex:none;max-height:54vh;overflow-y:auto;padding:14px 14px 6px;border-bottom:1px solid var(--line)}
.dinfo .status{margin:0 0 14px}
.ddet h2{font:700 15px var(--body);margin:0 2px 8px}
.ddet dl{margin:0 2px 10px;display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:14px}
.ddet dt{color:var(--muted)}
.ddet dd{margin:0;font-weight:600;overflow-wrap:anywhere}
#chat .chatlist{min-height:120px}
/* pointing at a photo shows who took it and when */
.ph .hov{position:absolute;left:0;right:0;bottom:0;padding:18px 8px 6px;background:linear-gradient(rgba(11,13,15,0),rgba(11,13,15,.8));color:#fff;font:600 12px var(--body);text-align:left;opacity:0;transition:opacity .12s;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (hover:hover){ .ph:hover .hov{opacity:1} .ph:hover em{opacity:0} }
.ph:focus-visible .hov{opacity:1}
/* the photo viewer with a details panel */
.sheet.dview{flex-direction:row}
.dview .vmain{flex:1;min-width:0;display:flex;flex-direction:column}
.dview .shead{justify-content:flex-start;gap:10px;padding:8px 14px}
.dview .vkeys{margin-left:auto;color:#AEB6BE;font-size:13px}
.dview .pic img{inset:12px 84px;width:calc(100% - 168px);height:calc(100% - 24px)}
.vnav{position:absolute;top:50%;transform:translateY(-50%);width:52px;height:52px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;display:grid;place-items:center}
.vnav svg{width:24px;height:24px}
.vnav.prev{left:16px}
.vnav.next{right:16px}
.vnav:disabled{opacity:.25;cursor:default}
@media (hover:hover){ .vnav:not(:disabled):hover{background:rgba(255,255,255,.24)} }
.vside{flex:none;width:380px;overflow-y:auto;background:var(--page);color:var(--ink);padding:22px 20px 28px}
.vside h2{font:800 20px/1.2 var(--head);margin:0}
.vside .vsub{margin:4px 0 14px;color:var(--muted);font-size:14px}
.vproof{display:flex;align-items:center;gap:8px;margin:0 0 14px;padding:10px 12px;border-radius:12px;background:#E3F0E7;color:#14502A;font-weight:600;font-size:14px}
.vproof svg{width:16px;height:16px}
.vproof.loose{background:var(--amber-bg);color:var(--amber-ink)}
.vproof.old{background:var(--bg);color:var(--ink)}
.vside dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:7px 14px;font-size:14px}
.vside dt{color:var(--muted)}
.vside dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.vcap{margin:12px 0 0;font-weight:600}
.vbtns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:18px 0 6px}
.vside h3{font:700 15px var(--body);margin:18px 0 8px}
.vside .cmsg{max-width:100%;margin:0 0 8px}
/* drop photos on a client page */
.dropz{position:fixed;inset:0;z-index:25;display:grid;place-items:center;background:rgba(44,55,66,.2);pointer-events:none}
.dropz div{background:var(--card);border:2px dashed var(--slate);border-radius:20px;padding:28px 36px;text-align:center;box-shadow:0 20px 60px rgba(30,35,40,.25)}
.dropz b{display:block;font:800 20px var(--head)}
.dropz span{display:block;margin-top:6px;color:var(--muted)}
@media (min-width:1100px){
  .pick{left:50%;right:auto;bottom:auto;top:10vh;transform:translateX(-50%);width:min(480px,92vw);max-height:80vh;border-radius:20px;border:1px solid var(--line);box-shadow:0 20px 60px rgba(30,35,40,.25)}
  .pick:before{display:none}
  .toast{bottom:28px}
}
</style>""")

# ---- JS ----
sub("""  dots: svg('<circle cx="6" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="18" cy="12" r="1.200"/>')
};""", """  dots: svg('<circle cx="6" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="18" cy="12" r="1.200"/>'),
  home: svg('<path d="M4 11.500 12 4l8 7.500V20h-5.500v-5.500h-5V20H4z"/>')
};""")
sub("var app = document.getElementById('app');\n", "S.sdir = 0;   /* perch 12: the Clients table's sort direction; 0 = the column's natural way */\nvar app = document.getElementById('app');\n")

sub("function tabbar(){\n  var on = function(v){", "function tabbar(){\n  if(isDesk()) return deskTop();\n  var on = function(v){")
sub("function markWord(){ return (S.view === 'profile' || (S.view === 'gallery' && S.gmode === 'day')) && MARKS[S.filt] ? MARKS[S.filt] : ''; }\n",
    "function markWord(){ return (S.view === 'profile' || (S.view === 'gallery' && S.gmode === 'day')) && MARKS[S.filt] ? MARKS[S.filt] : ''; }\n" + r"""/* perch 12: at a computer the bottom bar becomes one search bar across the top. A touch screen this wide
   (an iPad on its side) keeps a Take photos button there. */
function deskTop(){
  var mw = markWord();
  return '<header class="dtop"><label class="search dsearch">' + ICON.search + '<input id="dq" type="search" placeholder="Search clients: name, address or phone" aria-label="Search clients" autocomplete="off" value="' + esc(S.view === 'list' ? S.q : '') + '"></label>' +
    (mw ? '<span class="marking" id="marking">Marking as ' + mw + '</span>' : '') +
    '<span class="dday">' + esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })) + '</span>' +
    (noCam() ? '' : '<button class="dshoot" id="shoot" aria-label="Take photos">' + ICON.cam + '<span>Take photos</span></button>') + '</header>';
}
""")

sub("  var cur = S.sort === 'nearby' && S.here ? 'nearby' : S.sort === 'az' ? 'az' : 'recent';",
    "  var cur = S.sort === 'nearby' && S.here ? 'nearby' : S.sort === 'az' ? 'az' : (S.sort === 'recent' || S.sort === 'today') ? 'recent' : '';")
sub("    row(ICON.people, 'Clients', 'data-go=\"list\"', S.clients.length, S.view !== 'recents' && S.view !== 'soon' && S.view !== 'map') +",
    "    (isDesk() ? row(ICON.home, 'Home', 'data-go=\"home\"', null, S.view === 'home') : '') +\n"
    "    row(ICON.people, 'Clients', 'data-go=\"list\"', S.clients.length, S.view !== 'recents' && S.view !== 'soon' && S.view !== 'map' && !(isDesk() && S.view === 'home')) +")
sub("if(c && c.dataset.dsort){ if(c.dataset.dsort === 'nearby') return drawerNearby(); S.sort = c.dataset.dsort; return drawerRepaint(); }",
    "if(c && c.dataset.dsort){ if(c.dataset.dsort === 'nearby') return drawerNearby(); S.sort = c.dataset.dsort; S.sdir = 0; return drawerRepaint(); }")

sub("""  if(S.sort === 'nearby' && S.here) r = r.slice().sort(function(a, b){ var x = milesTo(a), y = milesTo(b); return (x == null ? 1e9 : x) - (y == null ? 1e9 : y); });
  return r;
}""", r"""  if(S.sort === 'nearby' && S.here) r = r.slice().sort(function(a, b){ var x = milesTo(a), y = milesTo(b); return (x == null ? 1e9 : x) - (y == null ? 1e9 : y); });
  /* perch 12: the computer's Clients table sorts by any column heading; S.sdir turns it round */
  var cmp = S.sort === 'stage' ? function(a, b){ return stepOf(a, S.evidence[a.id]) - stepOf(b, S.evidence[b.id]); }
    : S.sort === 'photos' ? function(a, b){ return ((S.meta[a.id] || {}).n || 0) - ((S.meta[b.id] || {}).n || 0); }
    : S.sort === 'last' ? function(a, b){ var x = (S.meta[a.id] || {}).last || '', y = (S.meta[b.id] || {}).last || ''; return x === y ? 0 : (x < y ? -1 : 1); } : null;
  if(cmp){ var dir = S.sdir || NAT[S.sort]; r = r.slice().sort(function(a, b){ return dir * cmp(a, b); }); }
  else if((S.sort === 'az' && S.sdir === -1) || (S.sort === 'recent' && S.sdir === 1)) r = r.slice().reverse();
  return r;
}
var NAT = { az: 1, stage: 1, photos: -1, last: -1, recent: -1 };""")

# Today: one reading of who is on site, used by the phone list and the computer's Home column
sub("""function todayHtml(){
  var byId = {}; S.clients.forEach(function(p){ byId[p.id] = p; });
  var site = S.clients.filter(function(p){ var m = S.meta[p.id]; return !offWord(p) && ((m && m.today) || stepOf(p, S.evidence[p.id]) === 4); });
  var html = '';""", """function todayData(){
  var byId = {}; S.clients.forEach(function(p){ byId[p.id] = p; });
  var site = S.clients.filter(function(p){ var m = S.meta[p.id]; return !offWord(p) && ((m && m.today) || stepOf(p, S.evidence[p.id]) === 4); });
  var seen = {}, ap = S.appts.filter(function(a){ if(seen[a.project_id]) return false; seen[a.project_id] = 1; return true; });
  return { byId: byId, site: site, ap: ap };
}
function todayHtml(){
  var t = todayData(), byId = t.byId, site = t.site, ap = t.ap;
  var html = '';""")
sub("""  var seen = {}, ap = S.appts.filter(function(a){ if(seen[a.project_id]) return false; seen[a.project_id] = 1; return true; });
  if(ap.length)""", "  if(ap.length)")
sub("""function rowsHtml(){
  if(S.sort === 'today' && !S.q.trim() && !S.stage) return todayHtml();
  var r = shownClients();""", r"""function todayDeskHtml(){
  var t = todayData();
  var row = function(p, line){ return '<button class="trow" data-pid="' + esc(p.id) + '"><i style="background:' + stageDot(stepOf(p, S.evidence[p.id])) + '" aria-hidden="true"></i><span><b>' + esc(p.name || 'No name') + '</b><small>' + esc(line) + '</small></span>' + ICON.chev + '</button>'; };
  var html = '';
  if(t.site.length) html += '<p class="tlab">Crew on site \u00b7 ' + t.site.length + '</p>' + t.site.map(function(p){ var m = S.meta[p.id];
    return row(p, m && m.today ? m.who + ' \u00b7 ' + m.today + (m.today === 1 ? ' photo' : ' photos') + ' today' : 'In progress \u00b7 no photos yet today'); }).join('');
  if(t.ap.length) html += '<p class="tlab">Appointments \u00b7 ' + t.ap.length + '</p>' + t.ap.map(function(a){
    var w = String(a.created_by || '').split('@')[0]; w = w ? w.charAt(0).toUpperCase() + w.slice(1) : '';
    return row(t.byId[a.project_id], [a.appt_time, a.kind, w].filter(Boolean).join(' \u00b7 ') || 'Today'); }).join('');
  return html || '<p class="tnone">Nothing on site yet today. Crew photos and today\u2019s appointments show up here.</p>';
}
/* perch 12: at a computer Clients is a table. Any heading sorts; a second click turns the order round. */
function tableHtml(){
  var r = shownClients();
  if(!r.length) return '<div class="empty">No clients match. Clear the search or the filter.</div>';
  var th = function(k, label, cls){ var on = S.sort === k, dir = on ? (S.sdir || NAT[k]) : 0;
    return '<th scope="col"' + (cls ? ' class="' + cls + '"' : '') + (on ? ' aria-sort="' + (dir > 0 ? 'ascending' : 'descending') + '"' : '') + '><button class="ths" data-tsort="' + k + '">' + label + (on ? '<span aria-hidden="true">' + (dir > 0 ? ' \u2191' : ' \u2193') + '</span>' : '') + '</button></th>'; };
  return '<table class="ctable"><thead><tr>' + th('az', 'Client') + '<th scope="col">Address</th>' + th('stage', 'Stage') + '<th scope="col">Work</th>' + th('photos', 'Photos', 'num') + th('last', 'Last photo') + th('recent', 'Last change') + '</tr></thead><tbody>' +
    r.slice(0, 500).map(function(p){
      var off = offWord(p), i = stepOf(p, S.evidence[p.id]), m = S.meta[p.id] || {}, mi = milesTo(p);
      return '<tr data-pid="' + esc(p.id) + '"><td><button class="tname" data-pid="' + esc(p.id) + '"><span class="av" aria-hidden="true">' + esc(initials(p.name)) + '</span><span>' + esc(p.name || 'No name') + '</span>' + needPill(p, i, off) + '</button></td>' +
        '<td>' + esc(place(p) || 'No address yet') + (mi != null ? '<span class="mut"> \u00b7 ' + (mi < 10 ? mi.toFixed(1) : Math.round(mi)) + ' mi</span>' : '') + '</td>' +
        '<td><span class="stage"><i style="background:' + (off ? 'var(--wait)' : stageDot(i)) + '"></i>' + esc(off || STEPS[i]) + '</span></td>' +
        '<td>' + esc(tradeOf(p) || '\u2014') + '</td><td class="num">' + (m.n || 0) + '</td>' +
        '<td' + (m.last ? '' : ' class="mut"') + '>' + esc(m.last ? ago(m.last) : 'None yet') + '</td><td class="mut">' + esc(p.updated_at ? fmtDay(p.updated_at) : '') + '</td></tr>'; }).join('') +
    '</tbody></table>' + (r.length > 500 ? '<div class="empty">Showing the first 500. Search to narrow it down.</div>' : '');
}
function listCount(){ if(S.sort === 'today' && !S.q.trim() && !S.stage) return ''; var n = shownClients().length; return n === S.clients.length ? String(n) : n + ' of ' + S.clients.length; }
function rowsHtml(){
  if(S.sort === 'today' && !S.q.trim() && !S.stage) return isDesk() ? '<div class="dcards">' + todayHtml() + '</div>' : todayHtml();
  if(isDesk()) return tableHtml();
  var r = shownClients();""")

# Home and Clients at a computer
sub("""  var chip = function(k, label){ return '<button class="chip" data-hsort="' + k + '" aria-pressed="' + (S.hsort === k) + '">' + label + '</button>'; };
  app.innerHTML = '<main class="wrap" id="home">""", """  var chip = function(k, label){ return '<button class="chip" data-hsort="' + k + '" aria-pressed="' + (S.hsort === k) + '">' + label + '</button>'; };
  if(isDesk()) return renderHomeDesk(name, chip);
  app.innerHTML = '<main class="wrap" id="home">""")
sub("function hnearby(){", r"""/* perch 12: Home at a computer is columns: the client cards, and beside them Today and Updates */
function renderHomeDesk(name, chip){
  var active = S.clients.filter(function(p){ return !offWord(p) && stepOf(p, S.evidence[p.id]) < 5; }).length, today = 0;
  Object.keys(S.meta).forEach(function(k){ today += (S.meta[k] && S.meta[k].today) || 0; });
  app.innerHTML = '<main class="wrap dhome" id="home"><div class="hello"><h1>Welcome' + (name ? ', ' + esc(name) : '') + '</h1></div>' +
    '<p class="dsub">' + active + (active === 1 ? ' active job' : ' active jobs') + ' \u00b7 ' + today + (today === 1 ? ' photo' : ' photos') + ' added today</p>' +
    '<div class="dgrid"><section class="dmain" aria-label="Clients"><div class="hsec"><h2>Clients</h2><div class="chips" role="group" aria-label="Which clients">' + chip('nearby', 'Nearby') + chip('recent', 'Recent') + chip('today', 'Today') + '</div>' +
      '<button id="seeAll" data-go="list">See all ' + S.clients.length + ' \u203a</button></div><div id="reelbox">' + reelHtml() + '</div></section>' +
    '<div class="dcol"><section class="card dpanel" aria-label="Today"><div class="hsec"><h2>Today</h2></div><div id="dtoday">' + todayDeskHtml() + '</div></section>' +
      '<section class="card dpanel" aria-label="Updates"><div class="hsec"><h2>Updates</h2><button data-go="recents">All \u203a</button></div><div id="hupd">' + updatesHtml(5) + '</div></section></div></div></main>' + tabbar();
  ensureCovers();
}
function renderListDesk(){
  var chip = function(k, label, on){ return '<button class="chip" data-sort="' + k + '" aria-pressed="' + on + '">' + label + '</button>'; };
  app.innerHTML = '<main class="wrap dlist"><div class="top"><h1>Clients</h1><span class="count" id="lcount">' + esc(listCount()) + '</span></div>' +
    '<div class="chips" role="group" aria-label="Show">' + (isWide() ? chip('today', 'Today', S.sort === 'today') : '') + chip('recent', 'All clients', S.sort !== 'today' && S.sort !== 'nearby') + chip('nearby', 'Nearby', S.sort === 'nearby') +
      '<button class="chip" id="stageChip" aria-pressed="' + (!!S.stage) + '" aria-haspopup="dialog">' + esc(S.stage || 'Stage') + ICON.down + '</button></div>' +
    '<div id="rows">' + rowsHtml() + '</div></main>' + tabbar();
}
function hnearby(){""")
sub("""  var chip = function(k, label){ return '<button class="chip" data-sort="' + k + '" aria-pressed="' + (S.sort === k) + '">' + label + '</button>'; };
  app.innerHTML = '<main class="wrap"><div class="top"><h1>Clients</h1>""", """  var chip = function(k, label){ return '<button class="chip" data-sort="' + k + '" aria-pressed="' + (S.sort === k) + '">' + label + '</button>'; };
  if(isDesk()) return renderListDesk();
  app.innerHTML = '<main class="wrap"><div class="top"><h1>Clients</h1>""")

# a client at a computer
sub("  if(!S.photos.length) return '<div class=\"empty\">No photos yet. Tap the camera to take the first one.</div>';",
    "  if(!S.photos.length) return '<div class=\"empty\">' + (noCam() ? 'No photos yet. Upload them, or drop them on this page.' : 'No photos yet. Tap the camera to take the first one.') + '</div>';")
sub("(ph.source === 'library' ? '<em>From phone</em>' : '') + '</button>'; }",
    "(ph.source === 'library' ? '<em>From phone</em>' : '') + (isDesk() ? '<span class=\"hov\">' + esc(whoOf(ph) + ' \\u00b7 ' + fmtTime(ph.taken_at || ph.created_at)) + '</span>' : '') + '</button>'; }")
sub("  if(!p) return renderList();\n  var ev = S.evidence[p.id] || {}, has = !!place(p);",
    "  if(!p) return renderList();\n  if(isDesk()) return renderProfileDesk(p);\n  var ev = S.evidence[p.id] || {}, has = !!place(p);")
sub("function shotBar(p){", r"""/* perch 12: a client at a computer. Name and buttons on top, a strip of facts, then the photos with tabs
   (Photos, By shot). The status bar, the job details and the chat sit in the right-hand column. */
function renderProfileDesk(p){
  var has = !!place(p), c = shotCount(p), wait = tradesWaiting(p), td = new Date().toDateString();
  var last = S.photos.length ? (S.photos[0].taken_at || S.photos[0].created_at) : '';
  var today = S.photos.filter(function(x){ return new Date(x.created_at).toDateString() === td; }).length;
  if(S.gmode === 'shot' && !c.need && !wait.length) S.gmode = 'day';
  var fact = function(k, v){ return '<div class="fact"><span>' + k + '</span><b>' + esc(v) + '</b></div>'; };
  var tab = function(k, label, n){ return '<button class="dtab" role="tab" data-go="' + (k === 'shot' ? 'shots' : 'gallery') + '" aria-selected="' + (S.gmode === k) + '">' + label + (n != null ? ' <span>' + n + '</span>' : '') + '</button>'; };
  app.innerHTML = '<main class="wrap dprof"><div class="dhead"><button class="iconbtn" data-go="list" data-back="1" aria-label="Back">' + ICON.back + '</button>' +
    '<div class="dname"><h1>' + esc(p.name || 'No name') + '</h1>' + (has ? '<a class="addr" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + esc(place(p)) + ICON.chev + '</a>' : '<span class="addr">No address yet</span>') + '</div>' +
    '<div class="dacts">' + (p.phone ? '<button class="dbtn solid" id="call">' + ICON.phone + '<span class="lbl">Call</span></button>' : '') +
      '<button class="dbtn soon" data-soon="Text from the company number" aria-disabled="true">' + ICON.text + 'Text</button>' +
      '<button class="dbtn soon" data-soon="Send to the homeowner" aria-disabled="true">' + ICON.send + 'Send</button>' +
      (has ? '<a class="dbtn" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + ICON.nav + 'Directions</a>' : '') + '</div></div>' +
    '<div class="facts">' + fact('Photos', String(S.total)) + (c.need ? fact('Shot list', c.got + ' of ' + c.need + ' done') : '') + fact('Last photo', last ? ago(last) : 'None yet') + fact('Added today', String(today)) + '</div>' +
    '<div class="dtabs" role="tablist" aria-label="Photos">' + tab('day', 'Photos', S.total) + (c.need || wait.length ? tab('shot', 'By shot', c.got + ' of ' + c.need) : '') + '<span class="sp"></span>' +
      (noCam() ? '<span class="dhint">or drop photos on this page</span><button class="dbtn" id="upBtn">' + ICON.img + 'Upload</button>' : '') + '</div>' +
    (S.gmode === 'shot' ? '<div id="gal">' + byShotHtml(p) + '</div>' : filtChips() + '<div id="gal">' + galleryHtml() + '</div>') + '</main>' + tabbar();
}
/* the right-hand column's top half: the one status bar, then the job details laid out (no pop-up) */
function deskInfoHtml(p){
  var ev = S.evidence[p.id] || {};
  var row = function(k, v){ return v ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; };
  return '<section class="card status"><div class="row"><b>' + esc(offWord(p) || STEPS[stepOf(p, ev)]) + '</b><span>' + esc(tradeOf(p)) + '</span></div>' + barHtml(p, ev) +
    '<div class="trio"><button class="soon" data-soon="Inspection reports" aria-disabled="true">' + ICON.doc + 'Report</button><button class="soon" data-soon="Estimates" aria-disabled="true">' + ICON.brief + 'Estimate</button></div></section>' +
    '<section class="ddet" aria-label="Job details"><h2>Job details</h2><dl>' + row('Work', tradeOf(p) || 'Not set in the Cardinal app') + row('Address', p.address || place(p)) + row('Phone', p.phone) +
    row('Added', p.created_at ? fmtDay(p.created_at) : '') + row('Last change', p.updated_at ? fmtDay(p.updated_at) : '') + '</dl></section>';
}
function shotBar(p){""")
sub("function renderGallery(){\n  S.view = 'gallery';", "function renderGallery(){\n  if(isDesk()) return renderProfile();   /* perch 12: at a computer the gallery is the client page's Photos tab */\n  S.view = 'gallery';")

# the photo viewer
sub("function renderViewer(id){", "function renderViewer(id, focusId){")
sub("  var lib = ph.source === 'library', when = ph.taken_at || ph.created_at;\n",
    "  var lib = ph.source === 'library', when = ph.taken_at || ph.created_at;\n  el.dataset.ph = String(ph.id);\n  if(isDesk()) return viewerDesk(el, ph, shotLabel, lib, focusId);\n")
sub("  document.getElementById('vClose').onclick = function(){ el.remove(); };", "  document.getElementById('vClose').onclick = closeViewer;")
sub("async function shareClean(ph){", r"""/* perch 12: the order the photos are shown in, so the viewer's arrows follow the page */
function viewerList(){
  if(S.gmode !== 'shot') return filtered();
  var p = S.clients.find(function(x){ return x.id === S.pid; }), by = {}, out = [];
  S.shotRows.forEach(function(x){ (by[x.shot_key] = by[x.shot_key] || []).push(x); });
  shotsFor(p).forEach(function(s){ (by[s.key] || []).forEach(function(x){ out.push(x); }); });
  return out;
}
function viewerMove(d){
  var v = document.getElementById('viewer'); if(!v) return;
  var list = viewerList(), i = -1; list.forEach(function(x, k){ if(i === -1 && String(x.id) === v.dataset.ph) i = k; });
  var nx = i === -1 ? null : list[i + d]; if(!nx) return;
  v.remove(); renderViewer(nx.id, d > 0 ? 'vNext' : 'vPrev');
}
function closeViewer(){
  var v = document.getElementById('viewer'); if(!v) return;
  var id = v.dataset.ph; v.remove();
  var t = id && document.querySelector('#gal [data-ph="' + String(id).replace(/["\\]/g, '') + '"]'); if(t) try{ t.focus(); }catch(e){}
}
/* perch 12: the viewer at a computer - the photo large, with a details panel: proof, place, who, the shot,
   and the team's notes on this photo. Arrow keys move, Esc closes. */
function viewerDesk(el, ph, shotLabel, lib, focusId){
  var list = viewerList(), i = -1; list.forEach(function(x, k){ if(i === -1 && String(x.id) === String(ph.id)) i = k; });
  var n = (S.gmode !== 'shot' && S.filt === 'all') ? S.total : list.length;
  var p = S.clients.find(function(x){ return x.id === S.pid; }) || {};
  var row = function(k, v){ return v ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; };
  var where = ph.lat != null ? Math.abs(Number(ph.lat)).toFixed(4) + (ph.lat >= 0 ? ' N, ' : ' S, ') + Math.abs(Number(ph.lng)).toFixed(4) + (ph.lng >= 0 ? ' E' : ' W') + (ph.place_accuracy_m ? ', within ' + Math.round(ph.place_accuracy_m) + ' m' : '') : '';
  var notes = S.chat.filter(function(m){ return m.photo_id != null && String(m.photo_id) === String(ph.id); });
  var proof = lib ? '<p class="vproof loose">' + ICON.img + 'Not stamped: added from a phone or computer</p>'
    : ph.taken_at ? '<p class="vproof">' + ICON.lock + 'Proof-stamped when it was taken</p>'
    : '<p class="vproof old">' + ICON.info + 'Taken in the Cardinal app, before proof stamps</p>';
  el.className = 'sheet dview';
  el.innerHTML = '<div class="vmain"><div class="shead"><button class="iconbtn" id="vClose" aria-label="Close photo">' + ICON.x + '</button><b>' + (i !== -1 ? (i + 1) + ' of ' + n : esc(shotLabel || 'Photo')) + '</b><span class="vkeys">Arrow keys move \u00b7 Esc closes</span></div>' +
    '<div class="pic"><img src="' + esc(ph._src) + '" alt="' + esc(ph.caption || 'Job photo') + '">' +
      '<button class="vnav prev" id="vPrev" aria-label="Previous photo"' + (i > 0 ? '' : ' disabled') + '>' + ICON.back + '</button>' +
      '<button class="vnav next" id="vNext" aria-label="Next photo"' + (i !== -1 && i < list.length - 1 ? '' : ' disabled') + '>' + ICON.chev + '</button></div></div>' +
    '<aside class="vside" aria-label="Photo details"><h2>' + esc(shotLabel || ph.caption || 'Photo') + '</h2><p class="vsub">' + esc([p.name, street(p)].filter(Boolean).join(' \u00b7 ')) + '</p>' + proof +
      '<dl>' + row('Taken', ph.taken_at ? fmtTime(ph.taken_at) : '') + row('Place', where) + row(lib ? 'Added' : 'Reached Cardinal', (ph.received_at || ph.created_at) ? fmtTime(ph.received_at || ph.created_at) : '') +
        row('By', whoOf(ph)) + row('Shot', shotLabel) + row('Marked', MARKS[ph.stage_mark] || '') + '</dl>' +
      (ph.caption && shotLabel ? '<p class="vcap">' + esc(ph.caption) + '</p>' : '') +
      '<div class="vbtns"><button class="dbtn solid" id="vShare">' + ICON.img + 'Download clean</button><button class="dbtn" id="vChat">' + ICON.text + 'Chat about it</button>' +
      '<button class="dbtn soon" data-soon="Add to a report" aria-disabled="true">' + ICON.doc + 'Report</button><button class="dbtn soon" data-soon="Showcase" aria-disabled="true">' + ICON.star + 'Showcase</button>' +
      '<button class="dbtn soon" data-soon="Send to the homeowner" aria-disabled="true">' + ICON.send + 'Send</button></div>' +
      '<h3>Notes on this photo' + (notes.length ? ' \u00b7 ' + notes.length : '') + '</h3>' +
      (notes.length ? notes.map(function(m){ return '<div class="cmsg' + (chatMine(m) ? ' me' : '') + '"><div class="mh"><b>' + esc(whoOf(m)) + '</b><span>' + esc(ago(m.created_at)) + '</span></div><div class="mtx">' + esc(m.body) + '</div></div>'; }).join('')
        : '<p class="vsub">No notes on this photo yet. Chat about it adds one. The team sees it; the homeowner never does.</p>') +
    '</aside>';
  document.body.appendChild(el);
  document.getElementById('vClose').onclick = closeViewer;
  document.getElementById('vPrev').onclick = function(){ viewerMove(-1); };
  document.getElementById('vNext').onclick = function(){ viewerMove(1); };
  document.getElementById('vShare').onclick = function(){ shareClean(ph, true); };
  document.getElementById('vChat').onclick = function(){ el.remove(); chatAbout(ph.id); };
  el.addEventListener('click', function(e){ var t = e.target.closest('[data-soon]'); if(t) toast(t.dataset.soon + ' comes in a later update.'); });
  var f = focusId && document.getElementById(focusId); (f && !f.disabled ? f : document.getElementById('vClose')).focus();
}
async function shareClean(ph, dl){""")
sub("    if(navigator.canShare && navigator.canShare({ files: [file] })){ await navigator.share({ files: [file] }); return; }",
    "    if(!dl && navigator.canShare && navigator.canShare({ files: [file] })){ await navigator.share({ files: [file] }); return; }")

# the right-hand column at a computer: status + job details above the chat
sub("""  if(!d){ d = document.createElement('aside'); d.id = 'chat'; d.className = 'chatp'; d.setAttribute('aria-label', 'Team chat'); document.body.appendChild(d); wireChat(d); }
  if(d.dataset.pid !== String(S.pid)){ d.dataset.pid = String(S.pid); d.innerHTML = chatBoxHtml(); S.chatSig = ''; }
  chatRepaint();""", """  if(!d){ d = document.createElement('aside'); d.id = 'chat'; d.className = 'chatp'; d.setAttribute('aria-label', 'Job and team chat'); document.body.appendChild(d); wireChat(d);
    d.addEventListener('click', function(e){ var s = e.target.closest('#dinfo [data-soon]'); if(s) toast(s.dataset.soon + ' comes in a later update.'); }); }
  if(d.dataset.pid !== String(S.pid)){ d.dataset.pid = String(S.pid); d.innerHTML = '<div class="dinfo" id="dinfo"></div>' + chatBoxHtml(); S.chatSig = ''; }
  var inf = document.getElementById('dinfo'), cp = S.clients.find(function(x){ return x.id === S.pid; });
  if(inf && cp){ var ih = deskInfoHtml(cp); if(inf.dataset.h !== ih){ inf.dataset.h = ih; inf.innerHTML = ih; } }
  chatRepaint();""")

# clicks: table headings; a chip resets the direction
sub("e.target.closest('[data-star],[data-hsort],", "e.target.closest('[data-tsort],[data-star],[data-hsort],")
sub("  if(!t) return;\n  if(t.dataset.star){", "  if(!t) return;\n  if(t.dataset.tsort){ var tk = t.dataset.tsort; if(S.sort === tk) S.sdir = -(S.sdir || NAT[tk]); else { S.sort = tk; S.sdir = 0; } return renderList(); }\n  if(t.dataset.star){")
sub("if(t.dataset.sort){ if(t.dataset.sort === 'nearby') return nearby(); S.sort = t.dataset.sort; if(",
    "if(t.dataset.sort){ if(t.dataset.sort === 'nearby') return nearby(); S.sort = t.dataset.sort; S.sdir = 0; if(")

# the top search bar
sub("app.addEventListener('input', function(e){\n  /* typing on Home carries the search into the full list */\n", r"""app.addEventListener('input', function(e){
  /* perch 12: the computer's top search bar. From any page it opens Clients filtered, and the typing carries on. */
  if(e.target.id === 'dq'){
    S.q = e.target.value;
    if(S.view !== 'list'){ S.stage = ''; if(S.sort === 'today') S.sort = 'recent'; S.pid = null; renderList(); window.scrollTo(0, 0);
      var dq = document.getElementById('dq'); if(dq){ dq.focus(); try{ dq.setSelectionRange(dq.value.length, dq.value.length); }catch(_e){} } return; }
    var rw = document.getElementById('rows'); if(rw) rw.innerHTML = rowsHtml();
    var lc = document.getElementById('lcount'); if(lc) lc.textContent = listCount(); return;
  }
  /* typing on Home carries the search into the full list */
""")

# keys, drag-and-drop, and redrawing when the window crosses 1100px
sub("try{ new MutationObserver(function(){ paintSide(); paintChat(); }).observe(app, { childList: true }); }catch(_o){}", r"""/* perch 12: Esc closes a sheet or the viewer; the arrow keys move through the photos */
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && document.getElementById('pick')){ e.preventDefault(); return closeOver(); }
  if(!document.getElementById('viewer')) return;
  if(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if(e.key === 'Escape'){ e.preventDefault(); closeViewer(); }
  else if(e.key === 'ArrowRight'){ e.preventDefault(); viewerMove(1); }
  else if(e.key === 'ArrowLeft'){ e.preventDefault(); viewerMove(-1); }
});
/* perch 12: at a computer, photos dragged onto a client's page are added to that client, marked not stamped
   (the same as Upload). Dropped anywhere else they are refused, so the browser never opens the file instead. */
var DROPT = null;
function dropHas(e){ var t = e.dataTransfer && e.dataTransfer.types; return !!t && [].indexOf.call(t, 'Files') !== -1; }
function dropHere(){ return isDesk() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery') && !document.getElementById('viewer'); }
function dropShow(on){
  var z = document.getElementById('dropz');
  if(!on){ clearTimeout(DROPT); if(z) z.remove(); return; }
  if(!z){ var p = S.clients.find(function(x){ return x.id === S.pid; }) || {};
    z = document.createElement('div'); z.id = 'dropz'; z.className = 'dropz'; z.setAttribute('aria-hidden', 'true');
    z.innerHTML = '<div><b>Drop to add photos to ' + esc(p.name || 'this client') + '</b><span>Photos added this way are not proof-stamped.</span></div>'; document.body.appendChild(z); }
  clearTimeout(DROPT); DROPT = setTimeout(function(){ dropShow(false); }, 400);
}
document.addEventListener('dragover', function(e){ if(!isDesk() || !dropHas(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if(dropHere()) dropShow(true); });
document.addEventListener('drop', function(e){
  if(!isDesk() || !dropHas(e)) return;
  e.preventDefault(); dropShow(false);
  if(!dropHere()) return toast('Open a client first, then drop the photos on its page.');
  var f = [].slice.call(e.dataTransfer.files || []).filter(function(x){ return /^image\//.test(x.type); });
  if(!f.length) return toast('Only photos can be added here.');
  if(f.length > PAGE){ toast('Adding the first ' + PAGE + ' photos. Drop the rest after.'); f = f.slice(0, PAGE); }
  S.shot = null; addPhotos(f, 'library');
});
try{ new MutationObserver(function(){ paintSide(); paintChat(); }).observe(app, { childList: true }); }catch(_o){}""")
sub("if(DESK_MQ){ var _chatMq = function(){ if(S.view === 'chat' || S.view === 'profile') renderProfile(); else paintChat(); }; try{ DESK_MQ.addEventListener('change', _chatMq); }catch(_c){ try{ DESK_MQ.addListener(_chatMq); }catch(_c2){} } }",
    r"""/* perch 12: the phone and the computer have different layouts, so crossing 1100px redraws the page in the other one */
function rerender(){
  if(!S.user || document.querySelector('#app .signin')) return;
  var v = S.view, y = window.scrollY;
  if(v === 'home') renderHome(); else if(v === 'list') renderList(); else if(v === 'profile' || v === 'chat') renderProfile(); else if(v === 'gallery') renderGallery();
  else if(v === 'recents') renderRecents(); else if(v === 'map') renderMap(); else if(v === 'soon') renderSoon();
  else return paintChat();
  window.scrollTo(0, y);
}
if(DESK_MQ){ try{ DESK_MQ.addEventListener('change', rerender); }catch(_c){ try{ DESK_MQ.addListener(rerender); }catch(_c2){} } }""")
save('perch/index.html', s)

# ---- the gate ----
g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:90]); g = g.replace(a, b)
gsub("t = document.querySelector('.tabbar').getBoundingClientRect();", "t = document.querySelector('.dtop').getBoundingClientRect();")
gsub("and the page and tab bar stop short of it'", "and the page and top bar stop short of it'")
gsub("menu: getComputedStyle(document.getElementById('menuBtn')).display,", "menu: document.getElementById('menuBtn') ? getComputedStyle(document.getElementById('menuBtn')).display : 'none',")
gsub("""  ok(await pg.locator('#side').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-side'))), 'narrowed to a phone, the panel is gone');
""", """  ok(await pg.locator('#side').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-side'))), 'narrowed to a phone, the panel is gone');
  ok(await pg.locator('.dtop').count() === 0 && await pg.locator('.tabbar #shoot').count() === 1 && await pg.locator('.chatrow').count() === 1, 'narrowed to a phone, the client page redraws in the phone layout: bottom bar, camera, chat row');
""")
gsub("tabs: document.querySelectorAll('.tabbar .tab').length }));\n  ok(h.shoot === 0 && h.cam === 0 && h.tabs >= 3, 'at a computer Home has no take-photo button, in the bar or on the client cards', h);",
     "top: document.querySelectorAll('.dtop #dq').length, bar: document.querySelectorAll('.tabbar').length }));\n  ok(h.shoot === 0 && h.cam === 0 && h.top === 1 && h.bar === 0, 'at a computer Home has no take-photo button: no bottom bar, a search bar on top, no camera on the client cards', h);")
gsub("await pg.click('[data-go=\"list\"]'); await pg.waitForSelector('.card.client');\n  ok(await pg.locator('#shoot').count() === 0 && await pg.locator('.card.client .cardcam').count() === 0, 'at a computer the Clients list has no camera on the client cards');",
     "await pg.click('#side [data-go=\"list\"]'); await pg.waitForSelector('.ctable');\n  ok(await pg.locator('#shoot').count() === 0 && await pg.locator('.cardcam').count() === 0, 'at a computer the Clients table has no camera buttons');")
gsub("await pg.click('.tabbar [data-go=\"map\"]'); await pg.waitForFunction(() => window.__L && window.__L.markers.length > 0);",
     "await pg.click('#side [data-go=\"map\"]'); await pg.waitForFunction(() => window.__L && window.__L.markers.length > 0);")
a = "ok(errs.length === 0, 'no page errors'"
gsub(a, r"""/* perch 12: the computer layout is its own design (Theo, 4 Dec); the phone checks above are unchanged */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk12: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const h = await pg.evaluate(() => { const r = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const m = r('#home .dmain'), c = r('#home .dcol'), t = r('.dtop');
    return { bar: document.querySelectorAll('.tabbar').length, top: !!t && Math.round(t.top) === 0 && Math.round(t.left) === 340, cols: !!m && !!c && c.left >= m.right && Math.abs(c.top - m.top) < 40, today: (document.getElementById('dtoday') || {}).innerText || '', upd: !!document.querySelector('.dcol #hupd'), home: document.querySelectorAll('#side .mrow[data-go="home"][aria-current="page"]').length }; });
  ok(h.bar === 0 && h.top && h.home === 1, 'at a computer there is no bottom bar: a search bar runs across the top, and Home is a row in the side menu', h);
  ok(h.cols && h.upd && /Test Cedar/.test(h.today) && /Test Birch/.test(h.today), 'Home is columns: client cards on the left, Today (crew on site, appointments) and Updates on the right', h);
  await pg.fill('#dq', 'birch'); await pg.waitForSelector('.ctable');
  const s = await pg.evaluate(() => ({ rows: document.querySelectorAll('.ctable tbody tr').length, name: (document.querySelector('.ctable tbody tr') || {}).innerText || '', focus: document.activeElement && document.activeElement.id, view: window.Perch.state.view }));
  ok(s.rows === 1 && /Test Birch/.test(s.name) && s.focus === 'dq' && s.view === 'list', 'typing in the top search opens Clients filtered, and the typing carries on', s);
  await pg.fill('#dq', ''); await pg.waitForFunction(() => document.querySelectorAll('.ctable tbody tr').length === 7);
  const heads = await pg.locator('.ctable thead th').allInnerTexts();
  ok(heads.map(x => x.replace(/[\u2191\u2193]/g, '').trim()).join('|') === 'Client|Address|Stage|Work|Photos|Last photo|Last change', 'Clients is a table: Client, Address, Stage, Work, Photos, Last photo, Last change', heads);
  await pg.click('[data-tsort="photos"]'); await pg.waitForSelector('th[aria-sort="descending"] [data-tsort="photos"]');
  const first = await pg.locator('.ctable tbody tr >> nth=0').innerText();
  await pg.click('[data-tsort="photos"]'); await pg.waitForSelector('th[aria-sort="ascending"] [data-tsort="photos"]');
  const last = await pg.locator('.ctable tbody tr >> nth=-1').innerText();
  ok(/Test Alder/.test(first) && /Test Alder/.test(last), 'clicking a column heading sorts by it; clicking again turns the order round', { first: first.slice(0, 30), last: last.slice(0, 30) });
  await pg.click('#stageChip'); await pg.waitForSelector('#pick');
  const pk = await pg.evaluate(() => { const r = document.getElementById('pick').getBoundingClientRect(); return { mid: Math.round(r.left + r.width / 2 - innerWidth / 2), top: Math.round(r.top), w: Math.round(r.width) }; });
  await pg.keyboard.press('Escape');
  ok(Math.abs(pk.mid) <= 2 && pk.top < 300 && pk.w <= 480 && await pg.locator('#pick').count() === 0, 'at a computer a sheet opens as a centred box, and Esc closes it', pk);
  await pg.click('.ctable tbody tr:has-text("Test Alder") td:nth-child(2)'); await pg.waitForSelector('#chat .status');
  const p = await pg.evaluate(() => ({ bar: document.querySelectorAll('.tabbar').length, row: document.querySelectorAll('.chatrow').length, job: document.querySelectorAll('#jobBtn').length, det: [...document.querySelectorAll('#chat .ddet dt')].map(e => e.textContent).join('|'), facts: (document.querySelector('.facts') || {}).innerText || '', tabs: [...document.querySelectorAll('.dtabs .dtab')].map(e => e.textContent.replace(/\s+/g, ' ').trim()), call: document.querySelectorAll('.dacts #call').length, wide: document.documentElement.scrollWidth <= innerWidth }));
  ok(p.bar === 0 && p.row === 0 && p.job === 0 && p.call === 1 && /Work\|Address\|Phone/.test(p.det) && /130/.test(p.facts) && /Shot list/.test(p.facts) && p.wide, 'a client page: name and buttons on top, a facts strip, and the status bar and job details laid out in the right column (no pop-up)', p);
  ok(p.tabs.length === 2 && p.tabs[0] === 'Photos 130' && p.tabs[1] === 'By shot 0 of 14', 'the photos have tabs: Photos and By shot', p.tabs);
  await pg.click('.dtabs [data-go="shots"]'); await pg.waitForSelector('.takeit');
  const sh = await pg.evaluate(() => ({ view: window.Perch.state.view, sel: (document.querySelector('.dtab[aria-selected="true"]') || {}).textContent || '' }));
  await pg.click('.dtabs [data-go="gallery"]'); await pg.waitForSelector('#gal .ph');
  ok(sh.view === 'profile' && /By shot/.test(sh.sel), 'By shot opens in place, on the same page', sh);
  ok(await pg.locator('#gal .ph .hov').count() > 0 && /^Rep \u00b7 /.test(await pg.locator('#gal .ph .hov >> nth=1').textContent()), 'pointing at a photo shows who took it and when');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vside');
  const v1 = await pg.evaluate(() => ({ head: document.querySelector('#viewer .shead b').textContent, side: document.querySelector('#viewer .vside').innerText, stamp: document.querySelectorAll('#viewer .stamp').length }));
  await pg.keyboard.press('ArrowRight'); await pg.waitForFunction(() => /^2 of/.test((document.querySelector('#viewer .shead b') || {}).textContent || ''));
  const v2 = await pg.evaluate(() => document.querySelector('#viewer .vside').innerText);
  await pg.keyboard.press('Escape');
  ok(v1.head === '1 of 130' && /Not stamped/.test(v1.side) && /See this one/.test(v1.side) && v1.stamp === 0, 'a photo opens large with a details panel: proof, who, and the team notes on that photo', v1);
  ok(/Proof-stamped/.test(v2) && /39\.88/.test(v2) && await pg.locator('#viewer').count() === 0, 'the arrow keys move to the next photo (with its place); Esc closes', v2.slice(0, 140));
  const dz = await pg.evaluate(() => {
    const b = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([b], 'roof.gif', { type: 'image/gif' }));
    document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    const shown = !!document.getElementById('dropz');
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    return { shown, gone: !document.getElementById('dropz') }; });
  await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'project_photos'), null, { timeout: 8000 });
  const ins = await pg.evaluate(() => window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => ({ pid: i.row.project_id, src: i.row.source, taken: i.row.taken_at })));
  ok(dz.shown && dz.gone && ins.length === 1 && ins[0].pid === 'a1' && ins[0].src === 'library' && ins[0].taken === null, 'dropping a photo on a client page adds it to that client, marked not stamped', { dz, ins });
  await pg.close(); } catch (e) { ok(false, 'the perch 12 computer-layout checks could not run on this build: ' + String(e).slice(0, 160)); }
""" + a)
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)

b = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
s2 = load(b).rstrip('\n')
assert s2.count('## perch 12') == 0
save(b, s2 + "\n\n## perch 12 (4 Dec 2026) - the computer gets its own layout\n"
  "- Theo, 4 Dec: \"Mobile should be different than desktop\", then \"Build with all 4\" (Mobbin references, layout only: Midjourney, Shopify customer page, Attio record page, Air viewer; saved to the Mobbin collection \"Cardinal\").\n"
  "- From 1100px wide: no bottom bar (side panel + one search bar across the top; Home is a row in the side menu); Home in columns (client cards | Today + Updates); Clients as a table sorted by any heading; a client page with a facts strip and Photos / By shot tabs, the status bar and job details laid out in the right column above the chat; the viewer with a details panel (proof, place, who, shot, the notes on that photo), arrows and Esc; sheets as centred boxes; drag-and-drop upload (not stamped); who-and-when on hover. Crossing 1100px redraws the page in the other layout. The phone layout is unchanged.\n"
  "- Not built: shift-click to pick several photos (nothing yet acts on several; Report, Send and Showcase are still Soon).\n"
  "- gate_perch1.mjs: the desk checks moved off the bottom bar; +14 checks (computer layout, narrowing back to a phone).\n")
print('ok')
