# patch_perch17.py: perch 17, "Back button and photo viewer".
#   1  Back: Android's Back, iOS's swipe back and the browser's Back close the top-most open thing first (the photo
#      viewer, Before and after, a sheet, the New job form inside the chooser, the menu), then go screen by screen
#      (a photo, its gallery, the client, where the client was opened from), then Home; only from Home can Back leave
#      Perch. One history entry per screen and per layer (a small state object, the address never changes); a layer
#      closed with its X, Esc, a tap outside or a button takes its entry off again, so Back never needs two presses;
#      going to a screen already in the history steps back to it. ?p=<client> gets a Home entry under it. Show a
#      customer (perch 13g) keeps its own entries and guard. The computer layout follows the same rules. Perch 16's
#      New job history code is folded into this
#   2  the viewer moves through the photos it was opened from, in their order: the job's photos as shown (By day with
#      a filter, By shot, the photos waiting to send among them), Recents and Home's Updates (their photos now open
#      the viewer; the group's heading opens the client), the job chat's photos, a past job's photos (its strip opens
#      the viewer). A swipe sideways on a touch screen, the arrow keys at a computer. A counter: "3 of 12 · Before"
#   3  a double tap (a click at a computer) zooms in on the display copy, never the original, at that spot; a second
#      one zooms out; two fingers pinch; zoomed in, a drag moves the photo. The next and previous photos are loaded
#      ahead. A swipe starts 24px or more from the screen's edges; only the photo takes the gestures
#   4  on a phone nothing lies over the photo (the stamp sits just under it); the counter and the close button are
#      44px on a soft dark backing
#   5  gate checks for all of it (the fake database and made-up photos only)
#   after the review (5 Dec):
#   a  Sign out ends the person's history: the lists in memory go, the entries of their screens are emptied and Back goes
#      down to Perch's first entry, so Back and Forward keep to the sign-in (it had brought the signed-in Home back)
#   b  a phone held sideways (a short screen): the stamp, the caption and the buttons stand beside the photo, so the
#      photo keeps the height under the head; an empty caption takes no room
#   c  at a computer the arrows over the photo have the close button's dark plate and step aside while zoomed in
#   d  a waiting photo that lands while open keeps its place in the set (the arrows and swipes go on from it); at the
#      last photo loaded the viewer reads the next page (what Earlier does) and moves on; at a computer a waiting photo
#      opens in the computer's viewer (arrows, side panel, Download); the search box and the client's address link at a
#      computer are 44px tall
# Usage (from the repo root): python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch17.py [base-dir]
#   base-dir (optional) holds the perch 16 originals (index.html, gate_perch1.mjs, cardinal_build_log.md); run against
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
    tmp = p + '.tmp17'
    with io.open(tmp, 'w', encoding='utf-8', newline='') as f:
        f.write(s)
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b, b[:140]
    return s.replace(a, b)


# ------------------------------------------------------------------------------------------------ index.html
h = load(src(T_HTML, 'index.html'))
assert 'perch 16' in h and 'perch 17' not in h
U0 = h.count(U)

h = sub(h, "var PERCH_BUILD = 'perch 16 · new job from the camera · 2026-12-05';",
        "var PERCH_BUILD = 'perch 17 · back button and photo viewer · 2026-12-05';")

CSS17 = r""".top .njdesk{margin-left:auto;align-self:center}
/* perch 17: the photo viewer. On a phone nothing lies over the photo (the stamp sits just under it); the counter ("3 of
   12 · Before") and the close button are 44px on a soft dark backing, readable on any photo; the photo itself takes
   the swipes, double taps and pinches (touch-action none on it alone: the page and its scrollers keep manipulation) */
#viewer .pic{touch-action:none;-webkit-user-select:none;user-select:none}
#viewer .pic img{transform-origin:0 0;cursor:zoom-in}
#viewer.zoomed .pic img{cursor:grab}
#viewer .stamp{position:static;align-self:flex-start;flex:none;margin:8px 12px 0;max-width:calc(100% - 24px)}
#viewer.vpast .cap{padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}
/* perch 17, after the review: the stamp, the caption and the buttons are one group (.vfoot): under the photo on a phone
   held upright, beside it on one held sideways (a short screen), so the photo keeps the height under the head there.
   A caption with nothing in it takes no room */
#viewer .vfoot{display:contents}
#viewer .cap:empty{display:none}
@media (orientation:landscape) and (max-height:500px){
  #viewer:not(.dview){display:grid;grid-template-columns:minmax(0,1fr) clamp(184px,30vw,300px);grid-template-rows:auto minmax(0,1fr)}
  #viewer:not(.dview) > .shead{grid-column:1;grid-row:1;padding-left:max(8px,env(safe-area-inset-left,0px))}
  #viewer:not(.dview) > .pic{grid-column:1;grid-row:2;margin-left:env(safe-area-inset-left,0px)}
  #viewer:not(.dview) > .vfoot{grid-column:2;grid-row:1 / 3;display:flex;flex-direction:column;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 0}
  #viewer .vfoot > .stamp{margin:10px 10px 0 0;max-width:none}
  #viewer .vfoot > .cap{padding:10px 10px 0 0}
  #viewer .vfoot > .vacts{display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));row-gap:6px;margin-top:auto;padding:10px 0 calc(6px + env(safe-area-inset-bottom,0px))}
}
/* perch 17, after the review: a photo waiting to send, at a computer: the computer's viewer, its status and buttons in
   the side panel */
.vside .vacts{display:grid;justify-content:normal;padding:0}
.vside .cap{padding:0;min-height:0}
/* perch 17, after the review: at a computer the arrows step aside while the photo is zoomed in (the keys still move) */
#viewer.zoomed .vnav{opacity:0;pointer-events:none}
#viewer .shead .iconbtn{width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.62);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}
#viewer .vcount{display:inline-block;box-sizing:border-box;min-width:44px;min-height:44px;max-width:calc(100% - 112px);padding:12px 16px;border-radius:22px;background:rgba(0,0,0,.62);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);color:#fff;font:600 15px/20px var(--body);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#viewer .vcount b{font:700 15.5px/20px var(--body)}
#viewer .vcount.two{padding:4px 16px}
#viewer .vcount.two b,#viewer .vcount.two small{display:block;overflow:hidden;text-overflow:ellipsis}
#viewer .vcount.two small{font:600 12.5px/16px var(--body);color:#E3E7EB}
.dview .shead .vcount{max-width:none}
/* perch 17: a Recents or Updates group's heading opens the client; its photos open the viewer */
.rec button.l1{width:100%;min-height:44px;border:0;background:transparent;padding:0;font:inherit;color:inherit;text-align:left;cursor:pointer;border-radius:8px}
.rec .l1 .l1t{display:block;flex:1;min-width:0}
.rec .l1 > svg{flex:none;width:18px;height:18px;color:var(--muted)}
/* perch 17: a past job's photos open the viewer */
button.pimg{width:100%;border:0;padding:0;margin:0;font:inherit;color:inherit;cursor:zoom-in}
</style>"""
h = sub(h, ".top .njdesk{margin-left:auto;align-self:center}\n</style>", CSS17)
# after the review: the computer viewer's arrows get the close button's dark plate (over a white or sky-bright photo they
# had all but vanished); the search box and the client's address link at a computer are 44px tall like every tap
h = sub(h, ".vnav{position:absolute;top:50%;transform:translateY(-50%);width:52px;height:52px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;display:grid;place-items:center}",
        ".vnav{position:absolute;top:50%;transform:translateY(-50%);width:52px;height:52px;border-radius:50%;border:0;background:rgba(20,35,52,.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);color:#fff;display:grid;place-items:center}")
h = sub(h, "@media (hover:hover){ .vnav:not(:disabled):hover{background:rgba(255,255,255,.24)} }",
        "@media (hover:hover){ .vnav:not(:disabled):hover{background:rgba(20,35,52,.86)} }")
h = sub(h, ".dtop .dsearch{flex:1;max-width:560px;min-height:44px}\n.dtop .dsearch input{min-height:42px}",
        ".dtop .dsearch{flex:1;max-width:560px;min-height:46px}\n.dtop .dsearch input{min-height:44px}")
h = sub(h, ".dname .addr{margin:2px 0 0;min-height:32px}", ".dname .addr{margin:-4px 0 -4px;min-height:44px}")

# ---- 1. the history: one entry per screen and per layer (perch 16's New job entries folded in)
h = sub(h, "function closeOver(keepShot){ njHistOff(); if(!keepShot) S.shot = null;", "function closeOver(keepShot){ if(!keepShot) S.shot = null;")
h = sub(h, "function scGuard(pid){ if(SCGUARD) return; SCPID = pid || ''; try{ var st = { perchShow: 1, pid: SCPID };",
        "function scGuard(pid){ if(SCGUARD) return; SCPID = pid || ''; hShowAt(); try{ var st = { perchShow: 1, pid: SCPID };")
h = sub(h, "function scUnguard(){ if(!SCGUARD) return; SCGUARD = false; try{ if(history.state && history.state.perchShow) history.back(); }catch(e){} }",
        "function scUnguard(){ if(!SCGUARD) return; SCGUARD = false; try{ if(history.state && history.state.perchShow){ hSelfBack(); history.back(); } }catch(e){} }")

H17_JS = r"""  SCGUARD = false; try{ if(!open && history.state && history.state.perchShow) hShown(); }catch(e){} });
/* ---- perch 17 (5 Dec 2026): Back steps through Perch. Every screen has a history entry, and every layer opened over it
   (the menu, a sheet, the New job form inside the chooser, the photo viewer, Before and after) one more above it, so
   Android's Back, iOS's swipe back and the browser's Back close the top-most layer first, then go screen by screen (a
   photo, its gallery, the client, where the client was opened from), then Home; only from Home can Back leave Perch.
   A layer closed any other way (its X, Esc, a tap outside, a button) takes its own entry off again, so Back never
   needs two presses, and going to a screen already in the history steps back to it instead of piling entries up. The
   page's address never changes; ?p= gets a Home entry under the client it opens. Show a customer keeps its own entries
   (perch 13g): while it is open, and while its X takes its entry off, this waits. History moves are asynchronous, so
   Perch waits for one of its own (HEXP) before making the next. Each entry holds { perch: 17, n: its depth, s: the
   screen, o: the layer or '' } ---- */
var HB = 0, HOV = [], HS = [], HKEY = '', HINIT = false, HEXP = -1, HEXPT = null, HSC = false, HSCT = null, HPIN = false, PSN = -1, HLAST = '';
function hDesc(){
  if(S.pid && document.querySelector('#app > main[data-opening]')) return { v: 'profile', pid: S.pid, from: S.from };   /* a client opening */
  var v = S.view || 'home', d = { v: v };
  if(v === 'profile' || v === 'gallery' || v === 'chat'){ d.pid = S.pid; d.from = S.from; if(v === 'gallery') d.gm = S.gmode; }
  else if(v === 'pastjob'){ d.ppid = S.ppid; d.pfrom = S.pfrom; d.from = S.from; }
  else if(v === 'soon') d.soon = S.soon;
  return d;
}
function hKeyOf(d){ return d ? [d.v, d.pid || '', d.ppid || '', d.soon || ''].join(':') : ''; }
function hHold(){ return SCGUARD || HSC || scOpen(); }
function hLive(){
  if(!S.user || !app.firstChild || document.querySelector('#app .signin') || document.querySelector('#app [data-retry="clients"]')) return false;
  var e = document.querySelector('#app > main > .empty:only-child'); return !(e && /^Loading clients/.test(e.textContent || ''));
}
/* the layers open, bottom to top; Show a customer and a Before and after opened from it keep to themselves */
function hOv(){
  var o = [], p = document.getElementById('pick'), c = document.getElementById('cmp');
  if(document.getElementById('drawer')) o.push('drawer');
  if(p && !p.classList.contains('scs')){ o.push('pick'); if(NJ && !NJ.only && document.getElementById('njAddr')) o.push('form'); }
  if(document.getElementById('viewer')) o.push('viewer');
  if(c && !c.hasAttribute('data-cust')) o.push('cmp');
  return o;
}
function hRep(){ if(HOV.length) return; var s = { perch: 17, n: HB, s: HS[HB] || { v: 'home' }, o: '' }, j = JSON.stringify(s); if(j === HLAST) return; HLAST = j; try{ history.replaceState(s, ''); }catch(e){} }
function hPush(o){ var s = { perch: 17, n: HB + HOV.length, s: HS[HB] || { v: 'home' }, o: o || '' }; HLAST = JSON.stringify(s); try{ history.pushState(s, ''); }catch(e){} }
function hInit(d, k){
  var st = null; try{ st = history.state; }catch(e){}
  HINIT = true; HB = st && st.perch ? Math.max(0, +st.n || 0) : 0; HOV = []; HS = []; HS[HB] = d; HKEY = k; HLAST = ''; hRep();
}
function hGo(t){
  var c = HB + HOV.length; if(t >= c) return;
  HEXP = t; clearTimeout(HEXPT);
  /* a move that never lands is given up after 1.5 s, and the history is read again from where it is */
  HEXPT = setTimeout(function(){ if(HEXP !== t) return; HEXP = -1; HINIT = false; HOV = []; hSync(); }, 1500);
  try{ history.go(t - c); }catch(e){ HEXP = -1; clearTimeout(HEXPT); }
}
function hLand(st){
  var t = HEXP; HEXP = -1; clearTimeout(HEXPT);
  if(t <= HB){ HB = t; HOV = []; HS.length = t + 1; var d = HS[t] || st.s || { v: 'home' }; HS[t] = d; HKEY = hKeyOf(d); }
  else HOV = HOV.slice(0, t - HB);
  HLAST = JSON.stringify(st); hSync();
}
function hSync(){
  if(HEXP >= 0 || hHold() || !hLive()) return;   /* hLand, the X of Show a customer or the next screen calls again */
  var d = hDesc(), k = hKeyOf(d), opening = !!document.querySelector('#app > main[data-opening]');
  if(!HINIT) hInit(d, k);
  if(k !== HKEY && !HPIN){
    var j = -1; for(var i = HB - 1; i >= 0; i--) if(HS[i] && hKeyOf(HS[i]) === k){ j = i; break; }
    if(j >= 0){ HS[j] = d; return hGo(j); }   /* back to it */
    var c = HB + HOV.length;
    if(c > HB + 1) return hGo(HB + 1);
    if(c === HB + 1){ HB++; HOV = []; HS.length = HB; HS[HB] = d; HKEY = k; HLAST = ''; hRep(); }   /* the layer that closed with the move hands its entry on */
    else { HB++; HS.length = HB; HS[HB] = d; HKEY = k; hPush(''); }
  } else { HS[HB] = d; HKEY = k; if(!opening) HPIN = false; hRep(); }
  hOvSync();
}
function hOvSync(){
  var D = hOv(), p = 0; while(p < D.length && p < HOV.length && D[p] === HOV[p]) p++;
  if(HOV.length > p) return hGo(HB + p);
  while(HOV.length < D.length){ HOV.push(D[HOV.length]); hPush(HOV[HOV.length - 1]); }
}
function hClose(k){
  if(k === 'viewer') return closeViewer();
  if(k === 'cmp') return closeCompare();
  var sh = document.getElementById('pick');
  if(k === 'form'){ if(sh && NJ && !NJ.only) njList(sh, true); return; }
  if(k === 'pick'){ if(sh && sh.classList.contains('scs')) return; if(NJ){ NJ.seq++; NJ = null; } return closeOver(); }
  if(k === 'drawer'){ closeOver(); var mb = document.getElementById('menuBtn'); if(mb) try{ mb.focus(); }catch(e){} }
}
/* a screen brought back by Back or Forward: its own entry is kept while it opens (HPIN) */
function hShow(d){
  if(!S.user) return;   /* after the review: never a signed-in screen with nobody signed in */
  var v = d.v, has = function(id){ return S.clients.some(function(x){ return x.id === id; }); };
  if(v === 'profile' || v === 'gallery' || v === 'chat'){
    if(!d.pid || !has(d.pid)) return go('home');
    if(d.from) S.from = d.from;
    if(S.pid === d.pid){ if(v === 'gallery'){ S.gmode = d.gm === 'shot' ? 'shot' : 'day'; if(S.gmode === 'shot') S.filt = 'all'; return renderGallery(); } return v === 'chat' ? renderChat() : renderProfile(); }
    return openClient(d.pid);
  }
  /* a past job comes back without its Admin details (those open only from the Past jobs list, perch 13e/13f) */
  if(v === 'pastjob'){ if(d.ppid == null) return go('past'); S.ppid = d.ppid; S.pfrom = d.pfrom || 'past'; S.plist = false; if(d.from) S.from = d.from; return go('pastjob'); }
  if(v === 'soon') return go('soon', d.soon);
  return go(['list', 'map', 'recents', 'past', 'took', 'home'].indexOf(v) !== -1 ? v : 'home');
}
function hUser(st){
  if(HEXP >= 0){ HEXP = -1; clearTimeout(HEXPT); }
  if(!HINIT) return;
  var ours = !!(st && st.perch), t = ours ? Math.max(0, +st.n || 0) : 0, c = HB + HOV.length, d;
  HLAST = st ? JSON.stringify(st) : '';
  if(t > c){   /* Forward to an entry left above: that screen again (a layer's entry brings back its screen only) */
    while(HOV.length) hClose(HOV.pop());
    HB = t; d = (ours && st.s) || { v: 'home' }; HS[t] = d; HKEY = hKeyOf(d); HPIN = true;
    if(ours && st.o){ HLAST = ''; hRep(); }
    return hShow(d);
  }
  while(HOV.length && HB + HOV.length > t) hClose(HOV.pop());   /* the top-most layer first */
  if(t < HB){
    d = (ours && st.s) || HS[t] || { v: 'home' };
    /* an entry for the screen already showing (left over from a reload) is passed over, so one Back always changes something */
    if(t > 0 && hKeyOf(d) === HKEY){ HB = t; HOV = []; HS.length = t + 1; HS[t] = d; try{ history.back(); }catch(e){} return; }
    HB = t; HOV = []; HS.length = t + 1; HS[t] = d; HKEY = hKeyOf(d); HPIN = true; hShow(d);
  }
}
/* the deep link (?p=): Home goes under the client it opens (after a reload, the entry it reloaded on stays) */
function hRoot(){
  var st = null; try{ st = history.state; }catch(e){} var mine = !!(st && st.perch);
  HINIT = true; HB = mine ? Math.max(0, +st.n || 0) : 0; HOV = []; HS = []; HS[HB] = (mine && st.s) || { v: 'home' }; HKEY = hKeyOf(HS[HB]); HLAST = ''; hRep();
}
/* Show a customer: where its entries sit, kept for a reload; when its X takes its entry off, the entry under it is a
   plain screen entry again */
function hShowAt(){ if(!HINIT) return; PSN = HB + HOV.length; try{ sessionStorage.setItem('perch.psn', String(PSN)); }catch(e){} }
function hShown(){
  if(!S.user) return;
  var n = PSN; if(n < 0){ try{ n = parseInt(sessionStorage.getItem('perch.psn') || '', 10); }catch(e){} }
  if(!(n >= 0)) n = S.view === 'home' ? 0 : 1;
  HINIT = true; HB = n; HOV = []; HS.length = n + 1; HS[n] = hDesc(); HKEY = hKeyOf(HS[n]); HLAST = ''; hRep();
}
function hSelfBack(){ HSC = true; clearTimeout(HSCT); HSCT = setTimeout(function(){ if(!HSC) return; HSC = false; hSync(); }, 1500); }
/* after the review: Sign out ends the person's history. The entries of their screens are emptied as they are reached
   and Back goes on down to Perch's first entry, so the next Back leaves Perch and neither Back nor Forward brings a
   signed-in screen back. A move already on its way lands in the popstate below, which goes on down from there */
function hOut(){
  var st = null; try{ st = history.state; }catch(e){}
  var pend = HEXP >= 0;
  HINIT = false; HB = 0; HOV = []; HS = []; HKEY = ''; HEXP = -1; clearTimeout(HEXPT); HSC = false; clearTimeout(HSCT); HPIN = false; PSN = -1; HLAST = '';
  try{ sessionStorage.removeItem('perch.psn'); }catch(e){}
  try{ history.replaceState(null, ''); }catch(e){}
  if(!pend && st && st.perch && +st.n > 0) try{ history.go(-(+st.n)); }catch(e){}
}
window.addEventListener('popstate', function(e){
  var st = e.state;
  /* after the review: nobody signed in, or the sign-in on screen: no screen is drawn; an entry of a screen is emptied
     and Back goes on down to Perch's first entry */
  if(!S.user || document.querySelector('#app .signin')){
    if(document.querySelector('#app .signin')){ try{ history.replaceState(null, ''); }catch(_r){} if(st && st.perch && +st.n > 0) try{ history.go(-(+st.n)); }catch(_g){} }
    return;
  }
  if(HSC){ HSC = false; clearTimeout(HSCT); return hSync(); }
  /* Show a customer's own entries (perch 13g). One left behind by a reload, reached with Back once the sheet is closed,
     is a plain entry again (hShown) for the screen already showing, so Back goes on past it */
  if(st && st.perchShow){ if(HINIT && !SCGUARD && !scOpen() && HB > 0) try{ history.back(); }catch(e){} return; }
  if(SCGUARD || scOpen()) return;
  if(HEXP >= 0 && st && st.perch && +st.n === HEXP) return hLand(st);
  hUser(st);
});
['click', 'keydown', 'input'].forEach(function(t){ document.addEventListener(t, function(){ HPIN = false; }, true); });
try{ var HMO = new MutationObserver(function(){ hSync(); }); HMO.observe(app, { childList: true }); HMO.observe(document.body, { childList: true }); }catch(_h){}
"""
h = sub(h, "  SCGUARD = false; try{ if(!open && history.state && history.state.perchShow) history.replaceState(null, ''); }catch(e){} });\n", H17_JS)

# perch 16's own New job history goes: the chooser and the form are layers like any other
h = sub(h, "  njPush();   /* perch 16, after the review: Back closes the chooser instead of leaving Perch */\n", "")
_n0 = h.index("/* after the review: the browser's Back (Android's back gesture, a swipe back) with the chooser or the form open steps\n")
_n1 = h.index("/* after the review: a quick second tap (a double tap) on Start job lands on whatever took the sheet's place", _n0)
assert h[_n0:_n1].count('var NJH = 0, NJSELF = 0;') == 1 and h[_n0:_n1].count("window.addEventListener('popstate'") == 1
h = h[:_n0] + ("/* after the review: the browser's Back with the chooser or the form open steps back inside Perch - the form to the\n"
               "   chooser, the chooser closed. perch 17: both are layers of the one history (hSync), the form one above the chooser */\n") + h[_n1:]
h = sub(h, "function njList(sh, popped){\n  /* the form's own Back takes its history entry off (a Back of the browser's took it already) */\n"
           "  if(!popped && NJH > 1){ NJH--; NJSELF = Date.now() + 1500; try{ history.back(); }catch(e){ NJSELF = 0; } }\n"
           "  if(NJ) NJ.seq++; NJ = null; sh.setAttribute('aria-label', 'Photos for which client'); sh.innerHTML = chooserHtml(); sh.scrollTop = 0; var b = document.getElementById('njOpen'); if(b) b.focus(); }",
        "function njList(sh, popped){\n  /* perch 17: the form's history entry is taken off by hSync, however the form was left */\n"
        "  if(NJ) NJ.seq++; NJ = null; sh.setAttribute('aria-label', 'Photos for which client'); sh.innerHTML = chooserHtml(); sh.scrollTop = 0; var b = document.getElementById('njOpen'); if(b) b.focus(); hSync(); }")
h = sub(h, "  if(!only) njPush();   /* opened from the chooser: one more history entry, so Back returns to the chooser */\n", "")
h = sub(h, "  var f = document.getElementById(cam ? 'njBack' : 'njAddr'); if(f) f.focus();\n  njLocate(false);\n}\n",
        "  var f = document.getElementById(cam ? 'njBack' : 'njAddr'); if(f) f.focus();\n  njLocate(false);\n  hSync();   /* perch 17: opened from the chooser, the form is one more layer, so Back returns to the chooser */\n}\n")
assert 'njPush' not in h and 'njHistOff' not in h and 'NJSELF' not in h and 'NJH' not in h

# a client opening is its own screen from its first frame (so Back during the wait already comes back)
h = sub(h, "  app.innerHTML = '<main class=\"wrap\"><div class=\"empty\">Loading…</div></main>';\n  /* perch 14: the photos are waited on for about ten seconds at most",
        "  app.innerHTML = '<main class=\"wrap\" data-opening=\"1\"><div class=\"empty\">Loading…</div></main>';\n  /* perch 14: the photos are waited on for about ten seconds at most")
h = sub(h, "if(back == null && want && S.clients.some(function(x){ return x.id === want; })){ S.from = 'list'; return openClient(want); }",
        "if(back == null && want && S.clients.some(function(x){ return x.id === want; })){ S.from = 'list'; hRoot(); return openClient(want); }")
# after the review: Sign out leaves nothing of the person in memory and ends their history (hOut)
h = sub(h, "    PASTGEN++; PASTP = null; PADING = ''; PSIGN = {}; PSEL = null; S.past = null; S.pastErr = ''; S.padmin = false; S.plist = false; S.ppriv = {}; S.pastUrl = {}; S.asked = {};   /* perch 13 */\n"
           "    renderSignIn(); qPaint(); }\n}\n",
        "    PASTGEN++; PASTP = null; PADING = ''; PSIGN = {}; PSEL = null; S.past = null; S.pastErr = ''; S.padmin = false; S.plist = false; S.ppriv = {}; S.pastUrl = {}; S.asked = {};   /* perch 13 */\n"
        "    /* perch 17, after the review: the clients, their photos, Recents and the chat go too (a client page still opening\n"
        "       stops), and the person's screens leave the history, so Back never draws them again with nobody signed in */\n"
        "    OPENSEQ++; NAVSEQ++; LSEQ.recents = (LSEQ.recents || 0) + 1; RECP = null; VSET = null;\n"
        "    S.clients = []; S.evidence = {}; S.meta = {}; S.appts = []; S.covers = {}; S.recents = null; S.pid = null; S.photos = []; S.total = 0; S.fp = null; S.shotRows = []; S.chat = []; S.q = ''; S.stage = '';\n"
        "    renderSignIn(); qPaint(); hOut(); }\n}\n")
# Before and after opened from Show a customer keeps to Show a customer's own history
h = sub(h, "el.className = 'sheet cmp'; el.id = 'cmp'; el.setAttribute('role', 'dialog');",
        "el.className = 'sheet cmp'; el.id = 'cmp'; if(cust) el.setAttribute('data-cust', '1'); el.setAttribute('role', 'dialog');")

# ---- 2-4. the viewer
h = sub(h, "  if(String(id).indexOf('q:') === 0) return qViewer(String(id).slice(2));   /* perch 15: a photo waiting to send */\n"
           "  var fx = function(x){ return String(x.id) === String(id); }, ph = (S.filt !== 'all' && S.fp ? S.fp.find(fx) : null) || S.photos.find(fx) || S.shotRows.find(fx); if(!ph) return;\n",
        "  if(String(id).indexOf('q:') === 0) return qViewer(String(id).slice(2));   /* perch 15: a photo waiting to send */\n"
        "  if(!VSET) VSET = { kind: 'job' };\n"
        "  if(VSET.kind === 'past') return vPast(id, focusId);   /* perch 17: a past job's photos */\n"
        "  var fx = function(x){ return String(x.id) === String(id); }, ph = (VSET.rows ? VSET.rows.find(fx) : null) || (S.filt !== 'all' && S.fp ? S.fp.find(fx) : null) || S.photos.find(fx) || S.shotRows.find(fx); if(!ph) return;\n")
h = sub(h, "var cl = S.clients.find(function(x){ return x.id === S.pid; }); (shotsFor(cl)",
        "var cl = S.clients.find(function(x){ return x.id === (ph.project_id || S.pid); }); (shotsFor(cl)")
h = sub(h, "</button><b>' + (vPos(ph) || esc(shotLabel || 'Photo')) + '</b><span style=\"width:44px\"></span></div>' +",
        "</button>' + vHead(ph, shotLabel) + '<span style=\"width:44px\"></span></div>' +")
h = sub(h, "'\"><div class=\"stamp' + (lib ? ' loose' : '') + '\">' + lines + '</div></div>' +",
        "'\"></div><div class=\"vfoot\"><div class=\"stamp' + (lib ? ' loose' : '') + '\">' + lines + '</div>' +")
h = sub(h, "ICON.send + 'Send</button></div>';\n  document.body.appendChild(el);\n  document.getElementById('vClose').onclick = closeViewer;\n  document.getElementById('vShare').onclick = function(){ shareClean(ph); };",
        "ICON.send + 'Send</button></div></div>';\n  document.body.appendChild(el);\n  document.getElementById('vClose').onclick = closeViewer;\n  document.getElementById('vShare').onclick = function(){ shareClean(ph); };")
h = sub(h, "document.getElementById('vChat').onclick = function(){ el.remove(); chatAbout(ph.id); };",
        "document.getElementById('vChat').onclick = function(){ vChatAbout(el, ph); };", 2)
h = sub(h, "  el.addEventListener('click', function(e){ var t = e.target.closest('[data-soon]'); if(t) toast(soonSay(t.dataset.soon)); });\n  document.getElementById('vClose').focus();\n}\n/* perch 14: where a photo sits",
        "  el.addEventListener('click', function(e){ var t = e.target.closest('[data-soon]'); if(t) toast(soonSay(t.dataset.soon)); });\n  document.getElementById('vClose').focus();\n  vDone(el);\n}\n/* perch 14: where a photo sits")

V17_JS = r"""/* ---- perch 17 (5 Dec 2026): the viewer moves through the photos it was opened from (VSET): the job's photos as the page
   shows them (By day with its filter, By shot, the photos waiting to send among them), Recents or Home's Updates, the
   job chat's photos, or a past job's. A counter says where ("3 of 12 · Before"); a swipe sideways on a touch screen or
   the arrow keys at a computer move; a double tap (a click at a computer) zooms in on the display copy (never the
   original) at that spot, a second one zooms out, two fingers pinch; the next and previous photos are loaded ahead ---- */
var VSET = null, VPRE = [];
function vList(){ return VSET && VSET.rows ? VSET.rows : viewerList(); }
function vIndex(id, l){
  l = l || vList(); var s = String(id), k;
  for(k = 0; k < l.length; k++) if(String(l[k].id) === s) return k;
  /* after the review: a waiting photo that landed while it was open has its place where its saved row now is (the row's
     files are named after the waiting photo's id) */
  if(s.indexOf('q:') === 0 && s.length > 2){ var tag = '/' + s.slice(2) + '.';
    for(k = 0; k < l.length; k++) if(String(l[k].storage_path || '').indexOf(tag) !== -1 || String(l[k].original_path || '').indexOf(tag) !== -1) return k; }
  return -1;
}
/* after the review: at the last photo loaded, the job's set (By day, with or without a filter) has more to read */
function vHasMore(){
  if(!VSET || VSET.kind !== 'job' || VSET.rows || S.gmode === 'shot' || !S.pid) return false;
  var on = S.filt !== 'all', fl = on ? (S.fp || []) : S.photos;
  return !!fl.length && (on ? S.ftotal : S.total) > fl.length;
}
/* ... and the viewer reads the next page itself (what the gallery's Earlier button does), then moves on to it */
var VMORE = null;
function vMore(v){
  if(VMORE || !vHasMore()) return;
  var fk = S.filt, on = fk !== 'all', fl = on ? S.fp : S.photos, pid = S.pid, set = VSET, id = v.dataset.ph;
  toast('Loading earlier photos…');
  VMORE = withTimeout(on ? loadFilt(pid, fk, fl[fl.length - 1].created_at) : loadPhotos(pid, fl[fl.length - 1].created_at))
    .then(function(){ return true; }, function(){ toast('Could not load earlier photos. Try again.'); return false; })
    .then(function(got){
      VMORE = null;
      if(S.pid !== pid || S.filt !== fk) return;
      if(S.view === 'gallery') renderGallery(); else galPaint();
      var w = document.getElementById('viewer'); if(!got || !w || VSET !== set || w.dataset.ph !== id) return;   /* a failed read waits for the next swipe */
      viewerMove(1);
    });
}
function vWord(ph, shotLabel){
  if(VSET && VSET.kind === 'past') return ph.label || '';
  if(VSET && VSET.kind !== 'job') return VSET.label || '';
  if(S.gmode === 'shot') return shotLabel || 'By shot';
  return S.filt === 'insp' ? 'Inspection' : MARKS[S.filt] || '';
}
function vNum(ph){
  if(VSET && VSET.kind !== 'job'){ var i = vIndex(ph.id); return i === -1 ? '' : (i + 1) + ' of ' + VSET.rows.length; }
  if(S.gmode === 'shot'){ var l = viewerList(), j = vIndex(ph.id, l); return j === -1 ? '' : (j + 1) + ' of ' + l.length; }
  return vPos(ph);
}
function vLab(ph, shotLabel){ var w = vWord(ph, shotLabel); return w ? '<span class="vword"> · ' + esc(w) + '</span>' : ''; }
function vHead(ph, shotLabel){ var num = vNum(ph); return '<span class="vcount" id="vCount"><b>' + (num || esc(shotLabel || 'Photo')) + '</b>' + (num ? vLab(ph, shotLabel) : '') + '</span>'; }
function vQHead(ph, head){ var num = vNum(ph), w = num ? vWord(ph, '') : ''; return '<span class="vcount two" id="vCount"><b>' + esc(head) + '</b>' + (num ? '<small>' + esc(num + (w ? ' · ' + w : '')) + '</small>' : '') + '</span>'; }
/* the set a tapped photo belongs to */
function vFrom(t){
  if(t && t.closest && t.closest('.mph')){
    var seen = {}, rows = [];
    S.chat.forEach(function(m){ if(m.photo_id == null || seen[String(m.photo_id)]) return; var ph = chatPhotoOf(m.photo_id); if(!ph) return; seen[String(m.photo_id)] = 1; rows.push(ph); });
    VSET = { kind: 'chat', rows: rows, label: 'Chat', from: t };
  } else VSET = { kind: 'job', from: t };
}
function vOpenRec(t){
  var box = t.closest('#rec,#hupd') || document, by = {};
  (recAll() || []).forEach(function(g){ g.rows.forEach(function(x){ by[String(x.id)] = x; }); });
  var rows = [].map.call(box.querySelectorAll('[data-rec]'), function(b){ return by[b.getAttribute('data-rec')]; }).filter(Boolean);
  VSET = { kind: 'rec', rows: rows, label: box.id === 'hupd' ? 'Updates' : 'Recents', from: t };
  renderViewer(t.getAttribute('data-rec'));
}
function vOpenPast(t){
  var r = pastById(S.ppid); if(!r) return;
  var rows = stripPhotos(r).map(function(x, k){ return { id: 'pj:' + k, _src: pastSrc(x.path) || pastThumb(x.path), _alt: pastThumb(x.path), label: x.label || 'Photo', when: photoWhen(r, x) }; }).filter(function(x){ return !!x._src; });
  VSET = { kind: 'past', rows: rows, label: '', from: t };
  renderViewer('pj:' + t.getAttribute('data-pjph'));
}
document.addEventListener('click', function(e){
  var t = e.target && e.target.closest ? e.target.closest('[data-rec],[data-pjph]') : null; if(!t || !S.user) return;
  if(t.hasAttribute('data-rec')) return vOpenRec(t);
  vOpenPast(t);
});
/* Chat about a photo of another client (from Recents): that client opens first */
function vChatAbout(el, ph){
  el.remove(); VSET = null;
  var pid = ph.project_id;
  if(pid && pid !== S.pid && S.clients.some(function(x){ return x.id === pid; })){
    S.from = S.view === 'home' ? 'home' : S.view === 'recents' ? 'recents' : 'list';
    return Promise.resolve(openClient(pid)).then(function(){ if(S.pid === pid) chatAbout(ph.id); });
  }
  chatAbout(ph.id);
}
/* a past job's photo, large: its label and when it was taken; at a computer with the arrows and a side panel */
function vPast(id, focusId){
  var l = VSET.rows, ph = l.filter(function(x){ return x.id === String(id); })[0]; if(!ph) return;
  var i = l.indexOf(ph), desk = isDesk(), r = pastById(S.ppid) || {};
  var el = document.createElement('section'); el.className = 'sheet ' + (desk ? 'dview' : 'vpast'); el.id = 'viewer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Photo'); el.dataset.ph = ph.id;
  var head = '<span class="vcount" id="vCount"><b>' + (i + 1) + ' of ' + l.length + '</b>' + vLab(ph, '') + '</span>';
  var img = '<img src="' + esc(ph._src) + '"' + (ph._alt && ph._alt !== ph._src ? ' data-full="' + esc(ph._alt) + '" onerror="' + IMGERR + '"' : '') + ' alt="' + esc(ph.label + ' photo') + '">';
  if(desk) el.innerHTML = '<div class="vmain"><div class="shead"><button class="iconbtn" id="vClose" aria-label="Close photo">' + ICON.x + '</button>' + head + '<span class="vkeys">Arrow keys move · Click to zoom · Esc closes</span></div>' +
      '<div class="pic">' + img + '<button class="vnav prev" id="vPrev" aria-label="Previous photo"' + (i > 0 ? '' : ' disabled') + '>' + ICON.back + '</button>' +
      '<button class="vnav next" id="vNext" aria-label="Next photo"' + (i < l.length - 1 ? '' : ' disabled') + '>' + ICON.chev + '</button></div></div>' +
    '<aside class="vside" aria-label="Photo details"><h2>' + esc(ph.label) + '</h2><p class="vsub">' + esc([r.street, r.city].filter(Boolean).join(' · ')) + '</p>' +
      '<dl>' + (ph.when ? '<dt>Taken</dt><dd>' + esc(ph.when) + '</dd>' : '') + '</dl></aside>';
  else el.innerHTML = '<div class="shead"><button class="iconbtn" id="vClose" aria-label="Close photo">' + ICON.back + '</button>' + head + '<span style="width:44px"></span></div>' +
    '<div class="pic">' + img + '</div><div class="vfoot"><div class="cap">' + esc([ph.label, ph.when].filter(Boolean).join(' · ')) + '</div></div>';
  document.body.appendChild(el);
  document.getElementById('vClose').onclick = closeViewer;
  if(desk){ document.getElementById('vPrev').onclick = function(){ viewerMove(-1); }; document.getElementById('vNext').onclick = function(){ viewerMove(1); }; }
  var f = focusId && document.getElementById(focusId); (f && !f.disabled ? f : document.getElementById('vClose')).focus();
  vDone(el);
}
/* every viewer, once drawn: its gestures, and the photos either side of it loaded ahead (their display copies) */
function vDone(el){
  vWire(el);
  var l = vList(), i = vIndex(el.dataset.ph, l); if(i === -1) return;
  [l[i + 1], l[i - 1]].forEach(function(x){
    var u = x && x._src; if(!u || VPRE.some(function(p){ return p.u === u; })) return;
    var im = new Image(); im.decoding = 'async'; im.src = u; VPRE.push({ u: u, im: im }); if(VPRE.length > 16) VPRE.shift(); });
}
function vWire(el){
  var pic = el.querySelector('.pic'), img = pic && pic.querySelector('img'); if(!img) return;
  img.draggable = false;
  var z = { s: 1, x: 0, y: 0 }, pts = {}, st = null, pinch = null, last = null;
  var paint = function(anim){ img.style.transition = anim ? 'transform .18s ease-out' : 'none';
    img.style.transform = z.s > 1.001 || z.x || z.y ? 'translate(' + z.x.toFixed(1) + 'px,' + z.y.toFixed(1) + 'px) scale(' + z.s.toFixed(3) + ')' : ''; el.classList.toggle('zoomed', z.s > 1.01); };
  /* the photo's own rectangle in the img box (object-fit: contain); the zoom keeps it covering the box or centred */
  var fit = function(){ var W = img.offsetWidth, H = img.offsetHeight, nw = img.naturalWidth || W, nh = img.naturalHeight || H, k = Math.min(W / nw, H / nh) || 1, w = nw * k, h = nh * k; return { W: W, H: H, w: w, h: h, ox: (W - w) / 2, oy: (H - h) / 2 }; };
  var clamp = function(){ var f = fit(), s = z.s;
    z.x = s * f.w <= f.W ? (f.W - s * f.w) / 2 - s * f.ox : Math.min(-s * f.ox, Math.max(f.W - s * (f.ox + f.w), z.x));
    z.y = s * f.h <= f.H ? (f.H - s * f.h) / 2 - s * f.oy : Math.min(-s * f.oy, Math.max(f.H - s * (f.oy + f.h), z.y)); };
  var origin = function(){ var r = pic.getBoundingClientRect(); return { x: r.left + img.offsetLeft, y: r.top + img.offsetTop }; };
  var zoomAt = function(cx, cy, s2){ var o = origin(), lx = (cx - o.x - z.x) / z.s, ly = (cy - o.y - z.y) / z.s; z.s = s2; z.x = cx - o.x - s2 * lx; z.y = cy - o.y - s2 * ly; clamp(); };
  var toggle = function(cx, cy){ if(z.s > 1.01){ z.s = 1; z.x = 0; z.y = 0; } else { var f = fit(), nat = img.naturalWidth && f.w ? img.naturalWidth / f.w : 2; zoomAt(cx, cy, Math.max(2, Math.min(4, nat))); } paint(true); };
  pic.addEventListener('pointerdown', function(e){
    if(e.target && e.target.closest && e.target.closest('button')) return;
    if(e.pointerType === 'mouse'){ if(e.button) return; e.preventDefault(); }
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    try{ pic.setPointerCapture(e.pointerId); }catch(_e){}
    var ids = Object.keys(pts);
    if(ids.length === 2){ var a = pts[ids[0]], b = pts[ids[1]], o = origin(), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: z.s, lx: (mx - o.x - z.x) / z.s, ly: (my - o.y - z.y) / z.s }; st = null; last = null; return; }
    if(ids.length > 2) return;
    /* a swipe that starts at the screen's edge is the phone's own (iOS's swipe back) */
    st = { x: e.clientX, y: e.clientY, zx: z.x, zy: z.y, moved: false, mouse: e.pointerType === 'mouse', edge: e.clientX < 24 || e.clientX > window.innerWidth - 24 };
  });
  pic.addEventListener('pointermove', function(e){
    if(!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts);
    if(pinch && ids.length >= 2){ var a = pts[ids[0]], b = pts[ids[1]], o = origin(), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, s2 = Math.max(1, Math.min(5, pinch.s * (Math.hypot(a.x - b.x, a.y - b.y) || 1) / pinch.d));
      z.s = s2; z.x = mx - o.x - s2 * pinch.lx; z.y = my - o.y - s2 * pinch.ly; clamp(); paint(false); return; }
    if(!st) return;
    var dx = e.clientX - st.x, dy = e.clientY - st.y;
    if(!st.moved && Math.abs(dx) + Math.abs(dy) > 8) st.moved = true;
    if(z.s > 1.01){ z.x = st.zx + dx; z.y = st.zy + dy; clamp(); paint(false); return; }
    if(!st.mouse && !st.edge && Math.abs(dx) > Math.abs(dy)){ img.style.transition = 'none'; img.style.transform = 'translateX(' + Math.round(dx * 0.6) + 'px)'; }
  });
  var up = function(e){
    if(!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    if(pinch){ if(Object.keys(pts).length < 2){ pinch = null; st = null; if(z.s < 1.05){ z.s = 1; z.x = 0; z.y = 0; } paint(true); } return; }
    var s0 = st; st = null; if(!s0) return;
    var dx = e.clientX - s0.x, dy = e.clientY - s0.y, flat = z.s <= 1.01;
    if(e.type === 'pointercancel'){ if(flat) paint(true); return; }
    if(flat && !s0.mouse && !s0.edge && Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.2 && viewerMove(dx < 0 ? 1 : -1)) return;
    if(flat && s0.moved){ paint(true); return; }
    if(s0.moved) return;
    if(s0.mouse) return toggle(e.clientX, e.clientY);
    var now = Date.now();
    if(last && now - last.t < 320 && Math.abs(e.clientX - last.x) < 40 && Math.abs(e.clientY - last.y) < 40){ last = null; toggle(e.clientX, e.clientY); }
    else last = { t: now, x: e.clientX, y: e.clientY };
  };
  pic.addEventListener('pointerup', up); pic.addEventListener('pointercancel', up);
}
/* "Share clean": the display copy, which was re-drawn on a canvas and so carries no location"""
h = sub(h, '/* "Share clean": the display copy, which was re-drawn on a canvas and so carries no location', V17_JS)

h = sub(h, "function viewerMove(d){\n  var v = document.getElementById('viewer'); if(!v) return;\n"
           "  var list = viewerList(), i = -1; list.forEach(function(x, k){ if(i === -1 && String(x.id) === v.dataset.ph) i = k; });\n"
           "  var nx = i === -1 ? null : list[i + d]; if(!nx) return;\n  v.remove(); renderViewer(nx.id, d > 0 ? 'vNext' : 'vPrev');\n}\n",
        "function viewerMove(d){\n  var v = document.getElementById('viewer'); if(!v) return false;\n"
        "  var list = vList(), i = vIndex(v.dataset.ph, list);   /* perch 17: the set the photo was opened from */\n"
        "  var nx = i === -1 ? null : list[i + d];\n"
        "  if(!nx){ if(d > 0 && i !== -1 && i === list.length - 1) vMore(v); return false; }   /* the last one loaded: the next page */\n"
        "  v.remove(); renderViewer(nx.id, d > 0 ? 'vNext' : 'vPrev');\n"
        "  return !!document.getElementById('viewer');\n}\n")
h = sub(h, "  var id = v.dataset.ph; v.remove();\n", "  var id = v.dataset.ph, vs = VSET; v.remove(); VSET = null;\n")
h = sub(h, "}\n/* perch 12: the viewer at a computer - the photo large",
        "  if(!t && vs && vs.from && document.body.contains(vs.from)) try{ vs.from.focus(); }catch(e){}\n}\n/* perch 12: the viewer at a computer - the photo large")
h = sub(h, "  var list = viewerList(), i = -1; list.forEach(function(x, k){ if(i === -1 && String(x.id) === String(ph.id)) i = k; });\n  var n = S.gmode === 'shot' ? list.length",
        "  var list = vList(), i = vIndex(ph.id, list);\n  var n = VSET && VSET.kind !== 'job' ? list.length : S.gmode === 'shot' ? list.length")
h = sub(h, "  var p = S.clients.find(function(x){ return x.id === S.pid; }) || {};\n  var row = function(k, v){ return v ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; };\n  var where = ph.lat",
        "  var p = S.clients.find(function(x){ return x.id === (ph.project_id || S.pid); }) || {};\n  var row = function(k, v){ return v ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; };\n  var where = ph.lat")
h = sub(h, "  var notes = S.chat.filter(function(m){ return m.photo_id != null && String(m.photo_id) === String(ph.id); });",
        "  var notes = ph.project_id && S.pid && String(ph.project_id) !== String(S.pid) ? [] : S.chat.filter(function(m){ return m.photo_id != null && String(m.photo_id) === String(ph.id); });")
h = sub(h, "ICON.x + '</button><b>' + (i !== -1 ? (i + 1) + ' of ' + n : esc(shotLabel || 'Photo')) + '</b><span class=\"vkeys\">Arrow keys move " + U + "00b7 Esc closes</span></div>' +",
        "ICON.x + '</button><span class=\"vcount\" id=\"vCount\"><b>' + (i !== -1 ? (i + 1) + ' of ' + n : esc(shotLabel || 'Photo')) + '</b>' + (i !== -1 ? vLab(ph, shotLabel) : '') + '</span><span class=\"vkeys\">Arrow keys move · Click to zoom · Esc closes</span></div>' +")
h = sub(h, "'<button class=\"vnav next\" id=\"vNext\" aria-label=\"Next photo\"' + (i !== -1 && i < list.length - 1 ? '' : ' disabled') + '>'",
        "'<button class=\"vnav next\" id=\"vNext\" aria-label=\"Next photo\"' + (i !== -1 && (i < list.length - 1 || vHasMore()) ? '' : ' disabled') + '>'")
h = sub(h, "  var f = focusId && document.getElementById(focusId); (f && !f.disabled ? f : document.getElementById('vClose')).focus();\n}\nasync function shareClean(",
        "  var f = focusId && document.getElementById(focusId); (f && !f.disabled ? f : document.getElementById('vClose')).focus();\n  vDone(el);\n}\nasync function shareClean(")
# the waiting photo's viewer: the same counter and gestures; after the review, at a computer the computer's viewer (the
# arrows, the side panel with its status, Retry and Download), and words for a computer there
h = sub(h, "  el.dataset.ph = 'q:' + id;\n"
           "  el.innerHTML = '<div class=\"shead\"><button class=\"iconbtn\" id=\"vClose\" aria-label=\"Close photo\">' + ICON.back + '</button><b>' + esc(t.head) + '</b><span style=\"width:44px\"></span></div>' +\n"
           "    '<div class=\"pic\"><img src=\"' + esc(ph._src) + '\" alt=\"Job photo waiting to send\"></div>' +\n"
           "    '<div class=\"cap\">' + esc(t.cap) + '</div>' +\n"
           "    '<div class=\"vacts\" data-st=\"' + t.st + '\">' + qVActs(id, t.st) + '</div>';\n"
           "  document.body.appendChild(el);\n"
           "  document.getElementById('vClose').onclick = closeViewer;\n  document.getElementById('vClose').focus();\n}\n\n/* 5. no signal",
        "  el.dataset.ph = 'q:' + id;\n"
        "  if(isDesk()){\n"
        "    var l = vList(), i = vIndex(el.dataset.ph, l), p = S.clients.find(function(x){ return x.id === m.pid; }) || {};\n"
        "    el.className = 'sheet dview';\n"
        "    el.innerHTML = '<div class=\"vmain\"><div class=\"shead\"><button class=\"iconbtn\" id=\"vClose\" aria-label=\"Close photo\">' + ICON.x + '</button>' + vQHead(ph, t.head) + '<span class=\"vkeys\">Arrow keys move · Click to zoom · Esc closes</span></div>' +\n"
        "      '<div class=\"pic\"><img src=\"' + esc(ph._src) + '\" alt=\"Job photo waiting to send\">' +\n"
        "        '<button class=\"vnav prev\" id=\"vPrev\" aria-label=\"Previous photo\"' + (i > 0 ? '' : ' disabled') + '>' + ICON.back + '</button>' +\n"
        "        '<button class=\"vnav next\" id=\"vNext\" aria-label=\"Next photo\"' + (i !== -1 && (i < l.length - 1 || vHasMore()) ? '' : ' disabled') + '>' + ICON.chev + '</button></div></div>' +\n"
        "      '<aside class=\"vside\" aria-label=\"Photo details\"><h2>' + esc(t.label) + '</h2><p class=\"vsub\">' + esc([p.name, street(p)].filter(Boolean).join(' · ')) + '</p>' +\n"
        "        '<p class=\"vcap cap\">' + esc(t.cap) + '</p><div class=\"vbtns vacts\" data-st=\"' + t.st + '\">' + qVActs(id, t.st, true) + '</div></aside>';\n"
        "    document.body.appendChild(el);\n"
        "    document.getElementById('vPrev').onclick = function(){ viewerMove(-1); }; document.getElementById('vNext').onclick = function(){ viewerMove(1); };\n"
        "  } else {\n"
        "    el.innerHTML = '<div class=\"shead\"><button class=\"iconbtn\" id=\"vClose\" aria-label=\"Close photo\">' + ICON.back + '</button>' + vQHead(ph, t.head) + '<span style=\"width:44px\"></span></div>' +\n"
        "      '<div class=\"pic\"><img src=\"' + esc(ph._src) + '\" alt=\"Job photo waiting to send\"></div>' +\n"
        "      '<div class=\"vfoot\"><div class=\"cap\">' + esc(t.cap) + '</div>' +\n"
        "      '<div class=\"vacts\" data-st=\"' + t.st + '\">' + qVActs(id, t.st) + '</div></div>';\n"
        "    document.body.appendChild(el);\n"
        "  }\n"
        "  document.getElementById('vClose').onclick = closeViewer;\n  document.getElementById('vClose').focus();\n  vDone(el);\n}\n\n/* 5. no signal")
h = sub(h, "'Kept on this phone until it reaches Cardinal.' + (st === 'bad'", "'Kept on this ' + qDev() + ' until it reaches Cardinal.' + (st === 'bad'")
h = sub(h, "function qVActs(id, st){ if(st === 'dupe') return ''; return (st === 'done'",
        "function qDev(){ return isDesk() ? 'computer' : 'phone'; }\n"
        "function qVActs(id, st, desk){ if(st === 'dupe') return '';\n"
        "  if(desk) return (st === 'done' ? '' : '<button class=\"dbtn solid\" data-qretry=\"' + esc(id) + '\">' + ICON.retry + 'Retry</button>') + '<button class=\"dbtn\" data-qsave=\"' + esc(id) + '\">' + ICON.save + 'Download</button>';\n"
        "  return (st === 'done'")
h = sub(h, "  if(v.getAttribute('aria-label') !== t.label) v.setAttribute('aria-label', t.label);\n",
        "  if(v.getAttribute('aria-label') !== t.label) v.setAttribute('aria-label', t.label);\n"
        "  var h2 = v.querySelector('.vside h2'); if(h2 && h2.textContent !== t.label) h2.textContent = t.label;\n")
h = sub(h, "a.setAttribute('data-st', t.st); a.innerHTML = qVActs(m.id, t.st);", "a.setAttribute('data-st', t.st); a.innerHTML = qVActs(m.id, t.st, v.classList.contains('dview'));")
h = sub(h, "toast(files.length === 1 ? 'Saved to this phone.' : 'Saved ' + files.length + ' photos to this phone.');",
        "toast(files.length === 1 ? 'Saved to this ' + qDev() + '.' : 'Saved ' + files.length + ' photos to this ' + qDev() + '.');")
# the openers: a job photo or a chat photo
h = sub(h, "  if(t.dataset.ph) return renderViewer(t.dataset.ph);\n  if(t.dataset.pid) return openClient(t.dataset.pid);\n",
        "  if(t.dataset.ph){ vFrom(t); return renderViewer(t.dataset.ph); }\n  if(t.dataset.pid) return openClient(t.dataset.pid);\n")
h = sub(h, "    if(t.dataset.ph && root.id === 'chat') return renderViewer(t.dataset.ph);\n",
        "    if(t.dataset.ph && root.id === 'chat'){ vFrom(t); return renderViewer(t.dataset.ph); }\n")
# Recents and Updates: the heading opens the client, the photos open the viewer
h = sub(h, "'<section class=\"card rec\"><div class=\"l1\"><span class=\"av\" aria-hidden=\"true\">' + esc(initials(g.who)) + '</span><div><b>'",
        "'<section class=\"card rec\"><button type=\"button\" class=\"l1\" data-pid=\"' + esc(g.pid) + '\"><span class=\"av\" aria-hidden=\"true\">' + esc(initials(g.who)) + '</span><span class=\"l1t\"><b>'", 2)
h = sub(h, "'</small></div></div>' +", "'</small></span>' + ICON.chev + '</button>' +")
h = sub(h, "'</small></div><time>' + esc(agoShort(g.at)) + '</time></div>' +", "'</small></span><time>' + esc(agoShort(g.at)) + '</time>' + ICON.chev + '</button>' +")
h = sub(h, "'<button class=\"ph\" data-pid=\"' + esc(g.pid) + '\" aria-label=\"Open ' + esc((p.name || 'client') + qAria(ph)) + '\">",
        "'<button class=\"ph\" data-rec=\"' + esc(ph.id) + '\" aria-label=\"' + esc('Photo for ' + (p.name || 'client') + qAria(ph)) + '\">", 2)
# a past job's strip
h = sub(h, "function stripInner(r){\n  var ps = pastPhotos(r).filter(function(x){ return x.path; });\n"
           "  ps = ps.filter(isAfterP).concat(ps.filter(function(x){ return !isAfterP(x); }));   /* the finished roof leads */\n",
        "function stripPhotos(r){\n  var ps = pastPhotos(r).filter(function(x){ return x.path; });\n"
        "  return ps.filter(isAfterP).concat(ps.filter(function(x){ return !isAfterP(x); }));   /* the finished roof leads */\n}\n"
        "function stripInner(r){\n  var ps = stripPhotos(r);\n")
h = sub(h, "return '<figure><span class=\"pimg\">' + (th ? '<img src=\"' + esc(th)",
        "return '<figure>' + (th ? '<button type=\"button\" class=\"pimg\" data-pjph=\"' + i + '\" aria-label=\"' + esc((x.label || 'Job') + ' photo, open large') + '\"><img src=\"' + esc(th)")
h = sub(h, "'\" loading=\"lazy\">' : '') + '</span>' +\n      '<figcaption>'",
        "'\" loading=\"lazy\"></button>' : '<span class=\"pimg\"></span>') +\n      '<figcaption>'")

assert NBSP not in h
assert h.count(U) == U0 - 1, (h.count(U), U0)   # the only escape that went: the dot in the computer viewer's key hint
assert not re.search(r'insurance|retail', h, re.I)
save(T_HTML, h)


# ------------------------------------------------------------------------------------------------ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'P17' not in g
G_U0 = g.count(U)

# the fake database: a1's photos as stored photos (display copy, tile, original) signed to a made-up host (__img17);
# more chat lines about photos (__chat17)
g = sub(g, "        if (name === 'project_photos' && window.__marks) rows = rows.map(",
        "        /* perch 17: a1's photos stored like real ones: a display copy, its tile and an original, signed to a made-up host */\n"
        "        if (name === 'project_photos' && window.__img17) rows = rows.map(r => r.project_id === 'a1' ? Object.assign({}, r, { data: null, storage_path: 'projects/a1/' + r.id + '.jpg', original_path: 'projects/a1/orig/' + r.id + '.jpg' }) : r);\n"
        "        /* perch 17, after the review: four of a1's photos answer shots of its shot list (two the same shot) */\n"
        "        if (name === 'project_photos' && window.__shots17) rows = rows.map(r => { const k = { p2: 'roofing.underlayment', p3: 'roofing.ridge', p4: 'roofing.underlayment', p6: 'gutters.hangers-and-spacing' }[r.id]; return k && r.project_id === 'a1' ? Object.assign({}, r, { shot_key: k }) : r; });\n"
        "        if (name === 'project_photos' && window.__marks) rows = rows.map(")
g = sub(g, r"const ps = (paths || []).filter(p => /^past-installs\//.test(p)); calls.signed.push(...ps);",
        r"const ps = (paths || []).filter(p => /^past-installs\//.test(p) || (window.__img17 && /^projects\//.test(p))); calls.signed.push(...ps);")
g = sub(g, r"data: ps.map(p => /-t\.jpg$/.test(p) && !window.__thumbs ? ",
        r"data: ps.map(p => window.__img17 && /^projects\//.test(p) ? { path: p, signedUrl: 'https://img17.test/' + p } : /-t\.jpg$/.test(p) && !window.__thumbs ? ")
g = sub(g, "    { id: 'm3', project_id: 'c3', body: 'Other client', photo_id: null, created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false }\n  ];\n",
        "    { id: 'm3', project_id: 'c3', body: 'Other client', photo_id: null, created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false }\n  ];\n"
        "  if (window.__chat17) msgs.push({ id: 'm4', project_id: 'a1', body: 'Ridge here', photo_id: 'p3', created_by: 'crew@cardinal.test', created_at: iso(0.08), deleted: false },\n"
        "    { id: 'm5', project_id: 'a1', body: 'Same one again', photo_id: 'p0', created_by: 'rep@cardinal.test', created_at: iso(0.06), deleted: false },\n"
        "    { id: 'm6', project_id: 'a1', body: 'And the valley', photo_id: 'p5', created_by: 'crew@cardinal.test', created_at: iso(0.04), deleted: false });\n")
g = sub(g, "b0.build === 'perch 16 · new job from the camera · 2026-12-05'", "b0.build === 'perch 17 · back button and photo viewer · 2026-12-05'")
# the perch 13g menu check widens the page with the phone menu open: the menu closes and (perch 17) takes its history entry
# off, a move that could abort the check's next page load; the check waits for it first (what it checks is unchanged)
g = sub(g, "await pg.setViewportSize({ width: 1400, height: 900 }); await pg.goto(P13); await pg.waitForSelector('#side .mrow'); mg.desk",
        "await pg.setViewportSize({ width: 1400, height: 900 }); await pg.waitForTimeout(500); await pg.goto(P13); await pg.waitForSelector('#side .mrow'); mg.desk")

GATE17 = r"""
/* ======== perch 17 (5 Dec 2026): Back steps through Perch; the photo viewer moves, counts, zooms and loads ahead.
   The fake database and made-up photos only (__img17: a1's photos as stored ones on a made-up host, drawn as SVG
   here, the even ones tall and the odd ones wide; __chat17: more chat lines about photos) ======== */
const P17 = pathToFileURL(file).href;
const SVG17 = (w, h, k) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><rect width="' + w + '" height="' + h + '" fill="#b8c7d4"/>' +
  '<polygon points="0,' + Math.round(h * 0.62) + ' ' + Math.round(w / 2) + ',' + Math.round(h * 0.3) + ' ' + w + ',' + Math.round(h * 0.62) + ' ' + w + ',' + h + ' 0,' + h + '" fill="#4d5a68"/>' +
  '<rect x="0" y="' + Math.round(h * 0.9) + '" width="' + w + '" height="' + Math.round(h * 0.1) + '" fill="#2f6f3e"/><text x="24" y="70" font-size="52" font-family="sans-serif" fill="#142334">Sample photo ' + k + '</text></svg>';
const IMG17 = (r) => { const m = /\/p(\d+)(-t)?\.jpg$/.exec(r.request().url()), k = m ? +m[1] : 0; return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: k % 2 === 0 ? SVG17(600, 1100, k) : SVG17(1200, 560, k) }); };
const REQS17 = (pg, o) => { o.reqs = []; pg.on('request', r => { const u = r.url(); if (u.startsWith('https://img17.test/')) o.reqs.push(u.slice(19)); }); };
const AT17 = () => { const v = document.getElementById('viewer'); let st = null; try { st = history.state; } catch (e) {}
  return { doc: window.__doc17 || 0, view: window.Perch ? window.Perch.state.view : '', pid: window.Perch ? window.Perch.state.pid : null, viewer: !!v, pick: !!document.getElementById('pick'), scs: !!document.querySelector('#pick.scs'),
    drawer: !!document.getElementById('drawer'), chooser: !!document.getElementById('chq'), form: !!document.getElementById('njAddr'), o: st && st.perch ? st.o : (st ? JSON.stringify(st).slice(0, 60) : 'null'), url: location.href.replace(/^.*\//, '') }; };
const EVA17 = (pg) => pg.evaluate(AT17).catch(e => ({ gone: String(e).slice(0, 80) }));
const BACK17 = async (pg, ms) => { await pg.evaluate(() => history.back()).catch(() => {}); await pg.waitForTimeout(ms || 450); };
const MARK17 = (pg) => pg.evaluate(() => { window.__doc17 = 1; }).catch(() => {});
const CNT17 = () => { const v = document.getElementById('viewer'), c = v && v.querySelector('#vCount'); return { open: !!v, ph: v ? v.dataset.ph : '', count: c ? c.textContent.replace(/\s+/g, ' ').trim() : (v ? ((v.querySelector('.shead b') || {}).textContent || '') : '') }; };
const SCALE17 = () => { const i = document.querySelector('#viewer .pic img'); if (!i) return null; const t = getComputedStyle(i).transform; if (!t || t === 'none') return 1; const m = new DOMMatrix(t); return +m.a.toFixed(3); };
const MAT17 = () => { const i = document.querySelector('#viewer .pic img'); if (!i) return null; const t = getComputedStyle(i).transform; const m = !t || t === 'none' ? new DOMMatrix() : new DOMMatrix(t); return { a: +m.a.toFixed(3), e: Math.round(m.e), f: Math.round(m.f) }; };
const MID17 = () => { const i = document.querySelector('#viewer .pic img'); if (!i) return { x: 0, y: 0 }; const r = i.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), l: r.left, t: r.top }; };
const PICBOX17 = () => { const p = document.querySelector('#viewer .pic'); if (!p) return null; const r = p.getBoundingClientRect(); return { l: r.left, r: r.right, y: Math.round(r.top + r.height / 2), w: innerWidth }; };
const IMGOK17 = () => { const i = document.querySelector('#viewer .pic img'); return !!i && i.complete && i.naturalWidth > 0; };
/* a finger's swipe and a two-finger pinch, through the browser's own touch input */
const SWIPE17 = async (pg, x0, y0, x1, y1) => { const s = await pg.context().newCDPSession(pg);
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= 8; i++) await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] });
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await s.detach(); await pg.waitForTimeout(250); };
const PINCH17 = async (pg, cx, cy) => { const s = await pg.context().newCDPSession(pg), P = (d) => [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }];
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: P(30) });
  for (let d = 40; d <= 110; d += 10) await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: P(d) });
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await s.detach(); await pg.waitForTimeout(300); };
const DTAP17 = async (pg, x, y) => { await pg.touchscreen.tap(x, y); await pg.waitForTimeout(90); await pg.touchscreen.tap(x, y); await pg.waitForTimeout(350); };
/* nothing of the viewer over the photo's top or bottom tenth; the counter and the close button 44px and readable on
   any photo (their backing laid over white, the worst case) */
const LAY17 = () => { const v = document.getElementById('viewer'), i = v && v.querySelector('.pic img'); if (!i || !i.naturalWidth) return null;
  const r = i.getBoundingClientRect(), k = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k, L = r.left + (r.width - w) / 2, T = r.top + (r.height - h) / 2;
  const bands = [[T, T + h * 0.1], [T + h * 0.9, T + h]];
  const hit = [...v.querySelectorAll('*')].filter(e => e !== i && !e.contains(i) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').filter(e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && q.right > L + 0.5 && q.left < L + w - 0.5 && bands.some(([a, b]) => q.bottom > a + 0.5 && q.top < b - 0.5); }).map(e => e.id || String(e.className) || e.tagName);
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number), lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const read = (sel) => { const e = v.querySelector(sel); if (!e) return null; const q = e.getBoundingClientRect(), cs = getComputedStyle(e), fg = rgb(cs.color), bg = rgb(cs.backgroundColor), a = bg.length > 3 ? bg[3] : (bg.length ? 1 : 0), over = [0, 1, 2].map(j => (bg[j] || 0) * a + 255 * (1 - a)), l1 = lum(fg), l2 = lum(over);
    return { w: Math.round(q.width), h: Math.round(q.height), ratio: +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2) }; };
  return { photo: [Math.round(w), Math.round(h)], hit, count: read('#vCount'), close: read('#vClose') };
};
const IPAD17 = { vp: { width: 1194, height: 834 }, touch: true };

/* 1. Back: the photo, then the gallery, the client, Home, all inside Perch, on a phone, an iPad, a computer and a 3440 monitor */
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['iPad', IPAD17, false], ['computer', { vp: DESK }, true], ['3440 monitor', { vp: WIDE }, true]]) {
  await RUN15('p17 back chain ' + k, {}, [], async (pg, o) => {
    const home = desk ? '#side .mrow' : '#home .pcard';
    await pg.goto(P17 + '?before'); await pg.waitForSelector(home); await pg.goto(P17); await pg.waitForSelector(home); await MARK17(pg);
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000);
    if (!desk) { await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery' && document.querySelectorAll('#gal .ph').length > 3, null, 4000); }
    await CLK15(pg, '#gal .ph >> nth=2'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150);
    o.s0 = await EVA17(pg); o.seq = [];
    for (let i = 0; i < 3; i++) { await BACK17(pg); o.seq.push(await EVA17(pg)); }
  }, o2);
  const o = LD['p17 back chain ' + k] || {}, s = o.seq || [], want = desk ? ['profile', 'list', 'home'] : ['gallery', 'profile', 'home'];
  ok(!!o.s0 && o.s0.viewer && o.s0.o === 'viewer' && s.length === 3 && s.every((x, i) => x.doc === 1 && x.view === want[i] && !x.viewer && x.o === '') && s[0].pid === 'a1' && (desk || s[1].pid === 'a1'),
    'perch 17 (1): ' + k + ': Back closes the photo, then goes ' + (desk ? 'from the client (at a computer its Photos tab is the gallery) to the Clients page' : 'from the gallery to the client') + ', then Home, all inside Perch (the same page; it never leaves for the page before it)', o);
}

/* 1. Back with the menu or a sheet open closes only that; closed with a tap beside it, its X or Esc, it leaves no entry */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 back layers ' + k, {}, [], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
    await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await pg.waitForTimeout(100); o.m0 = await EVA17(pg);
    await BACK17(pg); o.m1 = await EVA17(pg);
    await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('jobBtn'), null, 6000);
    await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await UNSHEET15(pg); await pg.waitForTimeout(450); o.m2 = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await pg.waitForTimeout(100); o.s0 = await EVA17(pg);
    await BACK17(pg); o.s1 = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await CLK15(pg, '#jobClose'); await pg.waitForTimeout(450); o.x = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await pg.keyboard.press('Escape'); await pg.waitForTimeout(450); o.esc = await EVA17(pg);
    await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick')); await UNSHEET15(pg); await pg.waitForTimeout(450); o.out = await EVA17(pg);
    await BACK17(pg); o.home = await EVA17(pg);
  }, o2);
  const o = LD['p17 back layers ' + k] || {}, m0 = o.m0 || {}, m1 = o.m1 || {}, m2 = o.m2 || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, hm = o.home || {};
  ok(m0.drawer && m0.o === 'drawer' && m1.doc === 1 && !m1.drawer && m1.view === 'home' && m1.o === '' && m2.doc === 1 && !m2.drawer && m2.o === '' && m2.view === 'profile',
    'perch 17 (1): ' + k + ': Back with the menu open closes only the menu (Home stays); closed with a tap beside it, the menu leaves no history entry', { m0, m1, m2 });
  ok(s0.pick && s0.o === 'pick' && s1.doc === 1 && !s1.pick && s1.view === 'profile' && s1.pid === 'a1' && [o.x, o.esc, o.out].every(e => !!e && e.doc === 1 && !e.pick && e.o === '' && e.view === 'profile') && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1): ' + k + ': Back with a sheet open (Job details) closes only the sheet; closed with its X, Esc or a tap outside it leaves no entry, so one Back then goes Home', { s0, s1, x: o.x, esc: o.esc, out: o.out, home: hm });
}
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 back layers ' + k, {}, [FETCH16], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector('#side .mrow'); await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await MARK17(pg);
    await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.getElementById('njDesk'), null, 4000);
    await CLK15(pg, '#njDesk'); await WAITF(pg, () => !!document.getElementById('njAddr')); await pg.waitForTimeout(150); o.f0 = await EVA17(pg);
    await BACK17(pg); o.f1 = await EVA17(pg);
    await CLK15(pg, '#njDesk'); await WAITF(pg, () => !!document.getElementById('njAddr')); await pg.waitForTimeout(150); await pg.keyboard.press('Escape'); await pg.waitForTimeout(450); o.esc = await EVA17(pg);
    await BACK17(pg); o.home = await EVA17(pg);
  }, { vp });
  const o = LD['p17 back layers ' + k] || {}, f0 = o.f0 || {}, f1 = o.f1 || {}, es = o.esc || {}, hm = o.home || {};
  ok(f0.form && f0.o === 'pick' && f1.doc === 1 && !f1.pick && f1.view === 'list' && f1.o === '' && es.doc === 1 && !es.pick && es.o === '' && es.view === 'list' && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1): at a computer (' + k + ') the same rules: Back with the New job form open closes only it; closed with Esc it leaves no entry, so one Back then goes from the Clients page Home (the side panel is the menu, not a layer)', o);
}

/* 1. the New job form folded in: from Recents, Back goes form, chooser, closed, then Home */
await RUN15('p17 new job back', {}, [FETCH16], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000);
  await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.getElementById('njOpen')); await CLK15(pg, '#njOpen'); await WAITF(pg, () => !!document.getElementById('njAddr')); await pg.waitForTimeout(150); o.f = await EVA17(pg);
  await BACK17(pg); o.b1 = await EVA17(pg); await BACK17(pg); o.b2 = await EVA17(pg); await BACK17(pg); o.b3 = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 new job back'] || {}, f = o.f || {}, b1 = o.b1 || {}, b2 = o.b2 || {}, b3 = o.b3 || {};
  ok(f.form && f.o === 'form' && b1.doc === 1 && b1.chooser && !b1.form && b1.o === 'pick' && b1.view === 'recents' && b2.doc === 1 && !b2.pick && b2.o === '' && b2.view === 'recents' && b3.doc === 1 && b3.view === 'home',
    'perch 17 (1): the New job form is part of the same history: opened from Recents, Back goes from the form to the chooser, closes the chooser, then goes Home', o); }

/* 1. a link with ?p= opens the client; Back goes Home, not out */
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 deep link ' + k, {}, [], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard');
    await pg.goto(P17 + '?p=c3'); o.open = await WAITF(pg, () => !!window.Perch && window.Perch.state.view === 'profile' && window.Perch.state.pid === 'c3' && !document.querySelector('#app main[data-opening]'), null, 6000); await MARK17(pg); await pg.waitForTimeout(200);
    o.s0 = await EVA17(pg); await BACK17(pg, 700); o.b1 = await EVA17(pg);
  }, o2);
  const o = LD['p17 deep link ' + k] || {}, b1 = o.b1 || {};
  ok(o.open && b1.doc === 1 && b1.view === 'home' && /p=c3/.test(b1.url || ''), 'perch 17 (1): ' + k + ': a link with ?p=<client> opens that client, and Back then goes Home inside Perch, not back out to the page before', o);
}

/* 1 + perch 13g: Show a customer keeps its guard, and fits the new history */
await RUN15('p17 show a customer', {}, [SEED13], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 6000); await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick .scrow'), null, 5000);
  await BACK17(pg, 700); o.b1 = await EVA17(pg);
  await CLK15(pg, '#scX'); await pg.waitForTimeout(600); o.x = await EVA17(pg);
  await BACK17(pg, 600); o.home = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 show a customer'] || {}, b1 = o.b1 || {}, x = o.x || {}, hm = o.home || {};
  ok(b1.doc === 1 && b1.scs && x.doc === 1 && !x.pick && x.view === 'profile' && x.pid === 'a1' && x.o === '' && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1) with perch 13g: Back while Show a customer is open still keeps it open; after its X, Back goes from the client Home inside Perch', o); }

/* 1. after a reload: Show a customer comes back (perch 13g), and after its X one Back goes Home; a ?p= link reloaded on
   Home opens its client again with Home still under it */
await RUN15('p17 reloads', {}, [SEED13], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard');
  await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 6000); await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick .scrow'), null, 5000);
  await pg.reload(); o.back = await WAITF(pg, () => !!document.querySelector('#pick.scs .scrow'), null, 8000); await MARK17(pg); await pg.waitForTimeout(300);
  await CLK15(pg, '#scX'); await pg.waitForTimeout(600); o.x = await EVA17(pg);
  await BACK17(pg, 800); o.home = await EVA17(pg);
  await pg.goto(P17 + '?p=c3'); await WAITF(pg, () => !!window.Perch && window.Perch.state.view === 'profile' && window.Perch.state.pid === 'c3' && !document.querySelector('#app main[data-opening]'), null, 6000);
  await BACK17(pg, 700); o.d1 = await EVA17(pg);
  await pg.reload(); o.again = await WAITF(pg, () => !!window.Perch && window.Perch.state.view === 'profile' && window.Perch.state.pid === 'c3' && !document.querySelector('#app main[data-opening]'), null, 6000); await MARK17(pg); await pg.waitForTimeout(200);
  await BACK17(pg, 700); o.d2 = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 reloads'] || {}, x = o.x || {}, hm = o.home || {}, d1 = o.d1 || {}, d2 = o.d2 || {};
  ok(o.back && x.doc === 1 && !x.pick && x.view === 'profile' && hm.doc === 1 && hm.view === 'home',
    'perch 17 (1) with perch 13g: a reload while Show a customer is open still brings it back; after its X a single Back goes from the client Home inside Perch (the entry the sheet left under itself is passed over)', o);
  ok(d1.view === 'home' && o.again && d2.doc === 1 && d2.view === 'home',
    'perch 17 (1): a ?p= link reloaded after Back reached Home opens its client again, and Back from it still goes Home inside Perch, not out', o); }

/* 2. swiping 3 times moves 3 photos within the Before filter; the counter follows; a swipe from the screen's edge, or
   up and down, moves nothing */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 swipe ' + k, { __marks: true }, [], async (pg, o) => {
    await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '[data-filt="before"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50, null, 4000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(200);
    const b = await EV15(pg, PICBOX17); if (!b || b.evalError) return; const L = b.l + (b.r - b.l) * 0.22, R = b.l + (b.r - b.l) * 0.78;
    o.c0 = await EV15(pg, CNT17); o.steps = [];
    for (let i = 0; i < 3; i++) { await SWIPE17(pg, R, b.y, L, b.y); o.steps.push(await EV15(pg, CNT17)); }
    await SWIPE17(pg, 8, b.y, 8 + (b.r - b.l) * 0.6, b.y); o.edge = await EV15(pg, CNT17);
    await SWIPE17(pg, (L + R) / 2, b.y + 120, (L + R) / 2 + 10, b.y - 120); o.vert = await EV15(pg, CNT17);
    await SWIPE17(pg, L, b.y, R, b.y); o.back = await EV15(pg, CNT17);
    o.flat = await EV15(pg, SCALE17);
  }, o2);
  const o = LD['p17 swipe ' + k] || {}, st = o.steps || [];
  ok(!!o.c0 && o.c0.count === '1 of 60 · Before' && st.map(s => s.count).join('|') === '2 of 60 · Before|3 of 60 · Before|4 of 60 · Before' && st.map(s => s.ph).join() === 'p41,p42,p43' && !!o.edge && o.edge.ph === 'p43' && !!o.vert && o.vert.ph === 'p43' && !!o.back && o.back.ph === 'p42' && o.back.count === '3 of 60 · Before' && o.flat === 1,
    'perch 17 (2): ' + k + ': swiping 3 times moves 3 photos within the Before filter, in its order, and the counter matches ("4 of 60 · Before"); a swipe the other way moves back; a swipe from the screen\'s edge or up and down moves nothing', o);
}

/* 2. the arrow keys at a computer, in the After filter */
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 keys ' + k, { __marks: true }, [], async (pg, o) => {
    await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '[data-filt="after"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 3, null, 4000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, () => !!document.querySelector('#viewer .vside')); o.c = [await EV15(pg, CNT17)];
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) { await pg.keyboard.press(key); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(450); o.esc = await EVA17(pg);
  }, { vp });
  const o = LD['p17 keys ' + k] || {}, c = o.c || [], es = o.esc || {};
  ok(c.map(x => x.count).join('|') === '1 of 3 · After|2 of 3 · After|3 of 3 · After|3 of 3 · After|2 of 3 · After' && c.map(x => x.ph).join() === 'p100,p101,p102,p102,p101' && !es.viewer && es.o === '' && es.view === 'profile',
    'perch 17 (2): at a computer (' + k + ') the arrow keys move through the After photos in their order with the counter ("2 of 3 · After"), stopping at the last; Esc closes and leaves no history entry', o);
}

/* 3. zoom: a double tap zooms in on that spot of the display copy and a second one zooms out; two fingers pinch; at a
   computer a click; zoomed in, a drag moves the photo; the original is never asked for */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 zoom ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17); REQS17(pg, o);
    await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=1'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(150);
    const m = await EV15(pg, MID17); o.src = await EV15(pg, () => (document.querySelector('#viewer .pic img') || {}).src || '');
    o.s0 = await EV15(pg, SCALE17); const tx = m.x - 40, ty = m.y - 30;
    await DTAP17(pg, tx, ty); o.m1 = await EV15(pg, MAT17); o.cls = await EV15(pg, () => document.getElementById('viewer').classList.contains('zoomed'));
    /* the tapped spot of the photo stays under the finger (sideways; up and down a short photo is kept centred) */
    if (o.m1 && o.m1.a > 1) o.keep = Math.round(Math.abs(((tx - m.l) - o.m1.e) / o.m1.a - (tx - m.l)));
    await DTAP17(pg, m.x, m.y); o.s2 = await EV15(pg, SCALE17);
    await PINCH17(pg, m.x, m.y); o.s3 = await EV15(pg, SCALE17);
    await DTAP17(pg, m.x, m.y); o.s4 = await EV15(pg, SCALE17);
    o.orig = o.reqs.filter(u => /\/orig\//.test(u)); o.reqs = o.reqs.length;
  }, o2);
  const o = LD['p17 zoom ' + k] || {}, m1 = o.m1 || {};
  ok(o.s0 === 1 && m1.a > 1.5 && o.cls === true && o.keep != null && o.keep <= 2 && o.s2 === 1 && o.s3 > 1.3 && o.s4 === 1 && /img17\.test\/projects\/a1\/p1\.jpg$/.test(o.src || '') && Array.isArray(o.orig) && o.orig.length === 0,
    'perch 17 (3): ' + k + ': a double tap zooms in (scale above 1) on the display copy at the tapped spot, a second one zooms back out; a pinch zooms; the original is never loaded', o);
}
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 zoom ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17); REQS17(pg, o);
    await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(150);
    const m = await EV15(pg, MID17); o.s0 = await EV15(pg, SCALE17);
    await pg.mouse.click(m.x + 30, m.y + 20); await pg.waitForTimeout(350); o.m1 = await EV15(pg, MAT17);
    await pg.mouse.move(m.x, m.y); await pg.mouse.down(); await pg.mouse.move(m.x - 120, m.y - 160, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(120); o.m2 = await EV15(pg, MAT17);
    await pg.mouse.click(m.x, m.y); await pg.waitForTimeout(350); o.s3 = await EV15(pg, SCALE17);
    o.orig = o.reqs.filter(u => /\/orig\//.test(u)); o.reqs = o.reqs.length;
  }, { vp });
  const o = LD['p17 zoom ' + k] || {}, m1 = o.m1 || {}, m2 = o.m2 || {};
  ok(o.s0 === 1 && m1.a >= 2 && m2.a === m1.a && (Math.abs(m2.f - m1.f) > 20 || Math.abs(m2.e - m1.e) > 20) && o.s3 === 1 && Array.isArray(o.orig) && o.orig.length === 0,
    'perch 17 (3): at a computer (' + k + ') a click zooms in on the display copy, a drag then moves the photo, a second click zooms out; the original is never loaded', o);
}

/* 3. the photos either side are loaded ahead (their display copies) */
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 preload ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17); REQS17(pg, o);
    await pg.goto(P17); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard');
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 8, null, 6000); await pg.waitForTimeout(300);
    const near = (re) => o.reqs.filter(u => re.test(u));
    o.before = near(/\/p[4-7]\.jpg$/);
    await CLK15(pg, '#gal .ph[data-ph="p5"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(500); o.open = near(/\/p[4-7]\.jpg$/);
    await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(500); o.next = near(/\/p7\.jpg$/);
    o.orig = o.reqs.filter(u => /\/orig\//.test(u)); o.reqs = o.reqs.length;
  }, o2);
  const o = LD['p17 preload ' + k] || {}, op = (o.open || []).join();
  ok(Array.isArray(o.before) && o.before.length === 0 && /p4\.jpg/.test(op) && /p5\.jpg/.test(op) && /p6\.jpg/.test(op) && (o.next || []).length >= 1 && Array.isArray(o.orig) && o.orig.length === 0,
    'perch 17 (3): ' + k + ': the photos before and after the one open are loaded ahead (their display copies, never the originals): opening the 6th asks for the 5th and 7th, moving on asks for the 8th', o);
}

/* 2. a photo waiting to send is one of the job's photos in the viewer: its counter, Retry and Save to phone, and Back */
await RUN15('p17 waiting photo', {}, [], async (pg, o, c) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  o.open = await OPEN15(pg, 'a1', false);
  await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(4)).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 4000);
  o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]'); await WAITF(pg, () => !!document.getElementById('viewer'));
  o.v = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { head: (v.querySelector('.shead b') || {}).textContent || '', small: ((v.querySelector('#vCount small') || {}).textContent || ''), btns: [...v.querySelectorAll('.vacts button')].map(b => b.textContent.trim()).join('|'), ph: v.dataset.ph } : null; });
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(200); o.next = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); o.prev = await EV15(pg, CNT17);
  await BACK17(pg); o.back = await EVA17(pg);
  await c.setOffline(false);
}, { touch: true });
{ const o = LD['p17 waiting photo'] || {}, v = o.v || {}, nx = o.next || {}, pv = o.prev || {}, bk = o.back || {};
  ok(o.vopen && v.head === 'Waiting to send' && v.small === '1 of 131' && v.btns === 'Retry|Save to phone' && nx.ph === 'p0' && nx.count === '2 of 131' && /^q:/.test(pv.ph || '') && bk.doc === 1 && !bk.viewer && bk.view === 'profile',
    'perch 17 (2): a photo waiting to send opens in the viewer as one of the job\'s photos ("1 of 131", Retry and Save to phone), moves on to the next with the others, and Back closes it inside Perch', o); }

/* 2. Recents, the job chat and a past job: each opens its own photos in the viewer, in their order, with a counter */
await RUN15('p17 recents set', {}, [], async (pg, o) => {
  await pg.goto(P17 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await MARK17(pg);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => document.querySelectorAll('#rec [data-rec]').length >= 3, null, 4000);
  o.ids = await EV15(pg, () => [...document.querySelectorAll('#rec [data-rec]')].map(b => b.getAttribute('data-rec')));
  o.head = await EV15(pg, () => { const b = document.querySelector('#rec .rec .l1'); if (!b) return null; const r = b.getBoundingClientRect(); return { tag: b.tagName, pid: b.getAttribute('data-pid'), h: Math.round(r.height) }; });
  await CLK15(pg, '#rec [data-rec] >> nth=1'); await WAITF(pg, () => !!document.getElementById('viewer')); o.c1 = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(150); o.c2 = await EV15(pg, CNT17);
  await BACK17(pg); o.back = await EVA17(pg);
  await CLK15(pg, '#rec .rec .l1 >> nth=0'); await WAITF(pg, () => window.Perch.state.view === 'profile' && !document.querySelector('#app main[data-opening]'), null, 6000); o.client = await EVA17(pg);
  await BACK17(pg); o.back2 = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 recents set'] || {}, ids = Array.isArray(o.ids) ? o.ids : [], c1 = o.c1 || {}, c2 = o.c2 || {}, bk = o.back || {}, hd = o.head || {}, cl = o.client || {}, b2 = o.back2 || {};
  ok(ids.length >= 3 && c1.ph === ids[1] && c1.count === '2 of ' + ids.length + ' · Recents' && c2.ph === ids[2] && c2.count === '3 of ' + ids.length + ' · Recents' && bk.doc === 1 && !bk.viewer && bk.view === 'recents' && hd.tag === 'BUTTON' && hd.h >= 44 && cl.view === 'profile' && b2.doc === 1 && b2.view === 'recents',
    'perch 17 (2): a Recents photo opens in the viewer and moves through the photos shown on Recents in their order ("2 of N · Recents"); Back closes it; the group\'s heading (44px) opens the client, and Back from there returns to Recents', o); }
await RUN15('p17 chat set', { __chat17: true }, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('.chatrow'), null, 6000);
  await CLK15(pg, '.chatrow'); await WAITF(pg, () => document.querySelectorAll('#chatpage .mph').length >= 4, null, 5000);
  o.n = await EV15(pg, () => document.querySelectorAll('#chatpage .mph').length);
  await CLK15(pg, '#chatpage .mph >> nth=1'); await WAITF(pg, () => !!document.getElementById('viewer')); o.c = [await EV15(pg, CNT17)];
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) { await pg.keyboard.press(key); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
  await BACK17(pg); o.back = await EVA17(pg);
}, { touch: true });
{ const o = LD['p17 chat set'] || {}, c = o.c || [], bk = o.back || {};
  ok(o.n === 4 && c.map(x => x.ph).join() === 'p3,p5,p5,p3,p0' && c.map(x => x.count).join('|') === '2 of 3 · Chat|3 of 3 · Chat|3 of 3 · Chat|2 of 3 · Chat|1 of 3 · Chat' && !bk.viewer && bk.view === 'chat',
    'perch 17 (2): a photo in the job chat opens in the viewer and moves through the chat\'s photos (each once, in the chat\'s order: "2 of 3 · Chat"), not the whole job; Back closes it and stays on the chat', o); }
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 past set ' + k, { __thumbs: true }, [], async (pg, o) => {
    await pg.goto(P17 + '?before'); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard'); await pg.goto(P17); await pg.waitForSelector(desk ? '#side .mrow' : '#home .pcard'); await MARK17(pg);
    if (desk) await CLK15(pg, '#side [data-go="past"]'); else { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="past"]'); }
    await WAITF(pg, () => !!document.querySelector('#plist [data-past="pi1"]'), null, 5000); await CLK15(pg, '#plist [data-past="pi1"]');
    await WAITF(pg, () => document.querySelectorAll('#pjstrip img').length === 3, null, 5000);
    o.tiles = await EV15(pg, () => [...document.querySelectorAll('#pjstrip .pimg')].map(b => b.tagName).join());
    await CLK15(pg, '#pjstrip [data-pjph="0"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150); o.c = [await EV15(pg, CNT17)];
    if (desk) { await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); await CLK15(pg, '#vNext'); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
    else { const b = await EV15(pg, PICBOX17); if (b && !b.evalError) { for (let i = 0; i < 2; i++) { await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y); o.c.push(await EV15(pg, CNT17)); } } }
    await BACK17(pg); o.back = await EVA17(pg);
  }, o2);
  const o = LD['p17 past set ' + k] || {}, c = o.c || [], bk = o.back || {};
  ok(o.tiles === 'BUTTON,BUTTON,BUTTON' && c.map(x => x.count).join('|') === '1 of 3 · After|2 of 3 · Before|3 of 3 · During' && bk.doc === 1 && !bk.viewer && bk.view === 'pastjob',
    'perch 17 (2): ' + k + ': a past job\'s photos open in the viewer from its strip and move in the strip\'s order (the finished roof first: "1 of 3 · After", then Before, During) ' + (desk ? 'with the arrow keys and the next button' : 'by swiping') + '; Back closes it and stays on the job', o);
}

/* 4. on a phone and an iPad nothing of the viewer covers the photo's top or bottom tenth, tall or wide; the counter and
   the close button are 44px and readable on any photo */
for (const [k, o2] of [['phone', { touch: true }], ['iPad', IPAD17]]) {
  await RUN15('p17 layout ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17);
    await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.tall = await EV15(pg, LAY17);
    await pg.keyboard.press('ArrowRight'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.wide = await EV15(pg, LAY17);
  }, o2);
  const o = LD['p17 layout ' + k] || {}, good = (x) => !!x && !x.evalError && Array.isArray(x.hit) && x.hit.length === 0 && !!x.count && x.count.w >= 44 && x.count.h >= 44 && x.count.ratio >= 4.5 && !!x.close && x.close.w >= 44 && x.close.h >= 44 && x.close.ratio >= 3;
  ok(good(o.tall) && good(o.wide) && o.tall.photo[1] > o.tall.photo[0] && o.wide.photo[0] > o.wide.photo[1],
    'perch 17 (4): ' + k + ': zoomed out, nothing of the viewer (stamp, counter, buttons) lies over the top or bottom tenth of a tall or a wide photo; the counter and the close button are 44px with a dark backing that keeps them readable even over a white photo', o);
}
"""
GATE17B = r"""
/* ---- perch 17, after the review (5 Dec) ---- */
/* a. Sign out ends the person's history: two Backs and then Forward keep to the sign-in, with no client card or client
   name anywhere and nothing of the person left in memory; after the next sign-in Back steps through Perch again */
const SEE17 = () => { const a = document.getElementById('app'), t = a ? a.innerText : ''; let st = null; try { st = history.state; } catch (e) {}
  return { doc: window.__doc17 || 0, si: !!document.getElementById('si'), cards: document.querySelectorAll('.pcard, .ctable .tname, #side .mrow, #gal .ph').length, name: /Test [A-Z][a-z]+/.test(t), viewer: !!document.getElementById('viewer'), drawer: !!document.getElementById('drawer'),
    clients: window.Perch ? window.Perch.state.clients.length : -1, photos: window.Perch ? window.Perch.state.photos.length : -1, st: st == null ? 'null' : st.perch ? 'perch' : 'other' }; };
const SEEN17 = (pg) => pg.evaluate(SEE17).catch(e => ({ gone: String(e).slice(0, 80) }));
const OUTOK17 = (x) => !!x && !x.gone && x.si && x.cards === 0 && !x.name && !x.viewer && !x.drawer && x.clients <= 0 && x.photos <= 0;
const SIGNIN17 = async (pg, email) => { await WAITF(pg, () => !!document.getElementById('si'), null, 5000); await pg.fill('#siEmail', email).catch(() => {}); await pg.fill('#siPass', 'x').catch(() => {}); await CLK15(pg, '#si .primary'); return WAITF(pg, () => !!document.querySelector('#home .pcard, #side .mrow'), null, 6000); };
for (const [k, o2, desk] of [['phone', { touch: true }, false], ['computer', { vp: DESK }, true]]) {
  await RUN15('p17 sign out ' + k, { __auth: 1 }, [], async (pg, o) => {
    for (const q of ['?a', '?b']) { await pg.goto(P17 + q); await WAITF(pg, () => !!document.getElementById('si'), null, 5000); }
    await pg.goto(P17); await MARK17(pg); o.inA = await SIGNIN17(pg, 'rep@cardinal.test');
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000);
    if (!desk) { await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery' && document.querySelectorAll('#gal .ph').length > 3, null, 4000); }
    await CLK15(pg, '#gal .ph >> nth=1'); await WAITF(pg, () => !!document.getElementById('viewer')); await BACK17(pg);
    o.deep = await EVA17(pg);
    if (desk) await CLK15(pg, '#side [data-go="signout"]'); else { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer')); await CLK15(pg, '#drawer [data-go="signout"]'); }
    o.out = await WAITF(pg, () => !!document.getElementById('si'), null, 6000); await pg.waitForTimeout(800);
    o.s0 = await SEEN17(pg); o.back = []; o.fwd = [];
    for (let i = 0; i < 2; i++) { await BACK17(pg, 800); o.back.push(await SEEN17(pg)); }
    for (let i = 0; i < 4; i++) { await pg.evaluate(() => history.forward()).catch(() => {}); await pg.waitForTimeout(800); o.fwd.push(await SEEN17(pg)); }
    await MARK17(pg); o.inB = await SIGNIN17(pg, 'rep@cardinal.test');
    if (desk) await DESKOPEN16(pg, 'a1').catch(() => {}); else await CLK15(pg, '.pcard[data-pid="a1"]');
    await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(200);
    await BACK17(pg, 700); o.again = await EVA17(pg);
  }, o2);
  const o = LD['p17 sign out ' + k] || {}, s0 = o.s0 || {}, bk = o.back || [], fw = o.fwd || [], dp = o.deep || {}, ag = o.again || {};
  ok(o.inA && o.out && dp.doc === 1 && (desk ? dp.view === 'profile' : dp.view === 'gallery') && OUTOK17(s0) && s0.doc === 1 && s0.st === 'null' && bk.length === 2 && bk.every(OUTOK17) && fw.length === 4 && fw.every(OUTOK17),
    'perch 17, after the review: ' + k + ': after Sign out, Back twice and then Forward four times keep to the sign-in: no client card, no client name, no photo and nothing of the person left in memory (Back had drawn the signed-in Home again)', o);
  ok(o.inB && ag.doc === 1 && ag.view === (desk ? 'list' : 'home') && !ag.viewer,
    'perch 17, after the review: ' + k + ': signed in again, Back from a client steps back inside Perch as before', { inB: o.inB, again: ag });
}

/* b. a phone held sideways (844x390, and a small one at 568x320): the stamp, the caption and the buttons stand beside the
   photo, so a tall or a wide photo keeps more than half the screen's height; nothing lies over it; the buttons are 44px
   and all can be reached */
const SIDE17 = () => { const v = document.getElementById('viewer'); if (!v) return null; const p = v.querySelector('.pic').getBoundingClientRect(), f = v.querySelector('.vfoot');
  const bx = [...v.querySelectorAll('.stamp, .vact')].map(e => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), vact: e.classList.contains('vact') }; });
  return { picR: Math.round(p.right), beside: bx.every(b => b.l >= p.right - 1), taps: bx.filter(b => b.vact).every(b => b.w >= 44 && b.h >= 44), n: bx.filter(b => b.vact).length, scroll: !f ? null : (f.scrollHeight <= f.clientHeight + 1 || getComputedStyle(f).overflowY === 'auto'), vh: innerHeight }; };
for (const [k, vp] of [['844x390', { width: 844, height: 390 }], ['568x320', { width: 568, height: 320 }]]) {
  await RUN15('p17 sideways ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17);
    await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=0'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.tall = await EV15(pg, LAY17); o.side = await EV15(pg, SIDE17);
    await pg.keyboard.press('ArrowRight'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.wide = await EV15(pg, LAY17);
  }, { vp, touch: true });
  const o = LD['p17 sideways ' + k] || {}, sd = o.side || {}, vh = vp.height, tall = o.tall || {}, wide = o.wide || {};
  const good = (x) => !!x && !x.evalError && Array.isArray(x.hit) && x.hit.length === 0 && Array.isArray(x.photo) && x.photo[1] >= 0.55 * vh && !!x.count && x.count.h >= 44 && x.count.ratio >= 4.5 && !!x.close && x.close.w >= 44 && x.close.h >= 44;
  ok(good(tall) && good(wide) && tall.photo[1] > tall.photo[0] && wide.photo[0] > wide.photo[1] && sd.beside === true && sd.taps === true && sd.n === 5 && sd.scroll === true,
    'perch 17, after the review: a phone held sideways (' + k + '): a tall and a wide photo each keep at least 55% of the screen\'s height; the stamp and the buttons stand beside the photo (44px, all reachable) and nothing lies over it', o);
}

/* c. at a computer the arrows over the photo have a dark plate that shows on a white photo, and step aside while the
   photo is zoomed in (the arrow keys still move) */
const WHITE17 = (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#ffffff"/></svg>' });
const NAV17 = () => { const b = document.getElementById('vNext'); if (!b) return null; const cs = getComputedStyle(b), rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (x, y) => { const l1 = lum(x), l2 = lum(y); return +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2); };
  const bg = rgb(cs.backgroundColor), a = bg.length > 3 ? bg[3] : (bg.length ? 1 : 0), plate = [0, 1, 2].map(j => (bg[j] || 0) * a + 255 * (1 - a));
  return { plate: ratio(plate, [255, 255, 255]), chev: ratio(rgb(cs.color), plate), op: cs.opacity, pe: cs.pointerEvents, dis: b.disabled }; };
for (const [k, vp] of [['computer', DESK], ['3440 monitor', WIDE]]) {
  await RUN15('p17 arrows ' + k, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', WHITE17);
    await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
    await CLK15(pg, '#gal .ph >> nth=1'); await WAITF(pg, IMGOK17, null, 4000); await pg.waitForTimeout(200); o.n0 = await EV15(pg, NAV17);
    const m = await EV15(pg, MID17); await pg.mouse.click(m.x, m.y); await pg.waitForTimeout(400); o.n1 = await EV15(pg, NAV17); o.z = await EV15(pg, SCALE17);
    await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(250); o.c = await EV15(pg, CNT17); o.n2 = await EV15(pg, NAV17);
  }, { vp });
  const o = LD['p17 arrows ' + k] || {}, n0 = o.n0 || {}, n1 = o.n1 || {}, n2 = o.n2 || {};
  ok(!n0.dis && n0.op === '1' && n0.plate >= 3 && n0.chev >= 3 && o.z > 1 && n1.op === '0' && n1.pe === 'none' && !!o.c && o.c.ph === 'p2' && n2.op === '1' && n2.plate >= 3,
    'perch 17, after the review: at a computer (' + k + ') the arrows over the photo keep a dark plate (3:1 or more against a white photo, the chevron 3:1 on it); zoomed in they step aside, and the arrow keys still move on', o);
}

/* d. a waiting photo that reaches Cardinal while it is open keeps its place: a swipe and the arrow keys go on from it */
await RUN15('p17 waiting photo lands', {}, [], async (pg, o, c) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard');
  o.open = await OPEN15(pg, 'a1', false);
  await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(4)).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 4000);
  await CLK15(pg, '#gal .ph[data-ph^="q:"]'); await WAITF(pg, () => !!document.getElementById('viewer')); o.v0 = await EV15(pg, CNT17);
  await c.setOffline(false);
  o.landed = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.querySelector('#gal .ph[data-ph^="q:"]') && !!document.querySelector('#gal .ph'), null, 10000); await pg.waitForTimeout(500);
  o.v1 = await EV15(pg, CNT17); o.row = await EV15(pg, () => (document.querySelector('#gal .ph') || {}).getAttribute ? document.querySelector('#gal .ph').getAttribute('data-ph') : '');
  const b = await EV15(pg, PICBOX17); if (b && !b.evalError) await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y);
  o.s1 = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(200); o.k1 = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); o.k2 = await EV15(pg, CNT17);
}, { touch: true });
{ const o = LD['p17 waiting photo lands'] || {}, v1 = o.v1 || {}, s1 = o.s1 || {}, k1 = o.k1 || {}, k2 = o.k2 || {};
  ok(o.open && /^q:/.test((o.v0 || {}).ph || '') && o.landed && /^q:/.test(v1.ph || '') && s1.ph === 'p0' && s1.count === '2 of 131' && k1.ph === 'p1' && k1.count === '3 of 131' && !!o.row && k2.ph === o.row && k2.count === '1 of 131',
    'perch 17, after the review: a waiting photo that reaches Cardinal while it is open keeps its place in the set: a swipe goes on to the next photo ("2 of 131"), the arrow keys go on and come back to it as the saved photo ("1 of 131")', o); }

/* d. at a computer a waiting photo opens in the computer's viewer: the arrows, the side panel with its status, Retry and
   Download, and words for a computer */
await RUN15('p17 waiting photo computer', {}, [], async (pg, o, c) => {
  await pg.goto(P17); await pg.waitForSelector('#side .mrow');
  o.open = await OPEN15(pg, 'a1', true);
  await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(4)).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 4000);
  await CLK15(pg, '#gal .ph[data-ph^="q:"]'); await WAITF(pg, () => !!document.getElementById('viewer'));
  o.v = await EV15(pg, () => { const v = document.getElementById('viewer'); if (!v) return null; const nx = document.getElementById('vNext'), pv = document.getElementById('vPrev');
    return { dview: v.classList.contains('dview'), side: !!v.querySelector('.vside'), small: ((v.querySelector('#vCount small') || {}).textContent || ''), btns: [...v.querySelectorAll('.vside button')].map(b => b.textContent.trim()).join('|'),
      taps: [...v.querySelectorAll('.vside button, #vClose, #vNext')].every(b => b.getBoundingClientRect().height >= 44), next: !!nx && !nx.disabled, prev: !!pv && pv.disabled, phone: /phone/i.test(v.innerText), cap: ((v.querySelector('.vside .cap') || {}).textContent || '') }; });
  await CLK15(pg, '#vNext'); await pg.waitForTimeout(200); o.next = await EV15(pg, CNT17);
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200); o.prev = await EV15(pg, CNT17);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(400); o.esc = await EVA17(pg);
  await c.setOffline(false);
}, { vp: DESK });
{ const o = LD['p17 waiting photo computer'] || {}, v = o.v || {}, nx = o.next || {}, pv = o.prev || {}, es = o.esc || {};
  ok(o.open && v.dview && v.side && v.small === '1 of 131' && v.btns === 'Retry|Download' && v.taps && v.next && v.prev && !v.phone && /computer/.test(v.cap) && nx.ph === 'p0' && /^2 of 131/.test(nx.count || '') && /^q:/.test(pv.ph || '') && !es.viewer && es.view === 'profile',
    'perch 17, after the review: at a computer a photo waiting to send opens in the computer\'s viewer (the arrows, a side panel with its status, Retry and Download, no phone words), the next button and the arrow keys move on and back, Esc closes', o); }

/* d. at the last photo loaded the viewer reads the next page itself (what Earlier does) and moves on to it: the job's
   photos on a phone, the Before photos at a computer, to the very last one */
await RUN15('p17 next page phone', {}, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
  await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery' && document.querySelectorAll('#gal .ph').length === 50, null, 4000);
  await CLK15(pg, '#gal .ph[data-ph="p48"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150); o.c = [await EV15(pg, CNT17)];
  const b = await EV15(pg, PICBOX17), SW = async () => { if (b && !b.evalError) await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y); };
  const AT = (n) => WAITF(pg, (x) => { const v = document.getElementById('viewer'); return !!v && v.dataset.ph === x; }, n, 3000);
  await SW(); await AT('p49'); o.c.push(await EV15(pg, CNT17));
  /* the next page's read fails once: the viewer says so and stays (no read again by itself); the next swipe reads it */
  await pg.evaluate(() => { window.__fail = { photos: 1 }; }).catch(() => {}); await SW(); await WAITF(pg, () => /Could not load earlier photos/.test(((document.querySelector('.toast') || {}).textContent || '')), null, 3000);
  o.toast = await EV15(pg, () => ((document.querySelector('.toast') || {}).textContent || '')); await pg.waitForTimeout(1200); o.c.push(await EV15(pg, CNT17));
  await SW(); await AT('p50'); o.c.push(await EV15(pg, CNT17));
  await SW(); await AT('p51'); o.c.push(await EV15(pg, CNT17));
  o.gal = await EV15(pg, () => document.querySelectorAll('#gal .ph').length);
}, { touch: true });
{ const o = LD['p17 next page phone'] || {}, c = o.c || [];
  ok(c.map(x => x.ph).join() === 'p48,p49,p49,p50,p51' && c.map(x => x.count).join('|') === '49 of 130|50 of 130|50 of 130|51 of 130|52 of 130' && o.gal === 100 && /Could not load earlier photos/.test(o.toast || ''),
    'perch 17, after the review: on a phone, swiping on from the 50th photo loaded reads the next 50 (as Earlier does) and goes on to the 51st ("51 of 130"), the gallery under it showing them too; a read that fails says so and waits for the next swipe', o); }
await RUN15('p17 next page computer', { __marks: true }, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
  await CLK15(pg, '[data-filt="before"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50, null, 4000);
  await CLK15(pg, '#gal .ph[data-ph="p88"]'); await WAITF(pg, () => !!document.querySelector('#viewer .vside')); o.c = [await EV15(pg, CNT17)];
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(200); o.c.push(await EV15(pg, CNT17)); o.nx = await EV15(pg, () => !!document.getElementById('vNext') && !document.getElementById('vNext').disabled);
  await CLK15(pg, '#vNext'); await WAITF(pg, () => { const v = document.getElementById('viewer'); return !!v && v.dataset.ph === 'p90'; }, null, 3000); o.c.push(await EV15(pg, CNT17));
  for (let i = 0; i < 10; i++) { await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(120); }
  o.end = await EV15(pg, CNT17); o.last = await EV15(pg, () => !!document.getElementById('vNext') && document.getElementById('vNext').disabled);
}, { vp: DESK });
{ const o = LD['p17 next page computer'] || {}, c = o.c || [], e = o.end || {};
  ok(c.map(x => x.ph).join() === 'p88,p89,p90' && c.map(x => x.count).join('|') === '49 of 60 · Before|50 of 60 · Before|51 of 60 · Before' && o.nx === true && e.ph === 'p99' && e.count === '60 of 60 · Before' && o.last === true,
    'perch 17, after the review: at a computer, in the Before filter, the next button stays on at the 50th photo loaded and goes on to the 51st ("51 of 60 · Before"), and the arrow keys go to the 60th, where it stops', o); }

/* d. By shot: the viewer steps through the photos in the shot list's order (a shot's photos together), with the shot */
await RUN15('p17 by shot', { __shots17: true }, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#home .pcard'); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph'), null, 6000);
  await CLK15(pg, '.ghead [data-go="gallery"]'); await WAITF(pg, () => window.Perch.state.view === 'gallery', null, 4000);
  await CLK15(pg, '[data-gmode="shot"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p6"]'), null, 4000);
  o.tiles = await EV15(pg, () => [...document.querySelectorAll('#gal .ph')].map(b => b.getAttribute('data-ph')).join());
  await CLK15(pg, '#gal .ph[data-ph="p2"]'); await WAITF(pg, () => !!document.getElementById('viewer')); await pg.waitForTimeout(150); o.c = [await EV15(pg, CNT17)];
  const b = await EV15(pg, PICBOX17); if (b && !b.evalError) await SWIPE17(pg, b.l + (b.r - b.l) * 0.78, b.y, b.l + (b.r - b.l) * 0.22, b.y); o.c.push(await EV15(pg, CNT17));
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) { await pg.keyboard.press(key); await pg.waitForTimeout(150); o.c.push(await EV15(pg, CNT17)); }
}, { touch: true });
{ const o = LD['p17 by shot'] || {}, c = o.c || [];
  ok(o.tiles === 'p2,p4,p3,p6' && c.map(x => x.ph).join() === 'p2,p4,p3,p6,p6,p3' && /^1 of 4 · Underlayment$/.test(c[0] && c[0].count) && /^2 of 4 · Underlayment$/.test(c[1] && c[1].count) && /^3 of 4 · Ridge$/.test(c[2] && c[2].count) && /^4 of 4 · Hangers/.test(c[3] && c[3].count),
    'perch 17, after the review: By shot, the viewer moves through the shots\' photos in the shot list\'s order (both Underlayment photos, then Ridge, then the gutters\' Hangers), swiping and with the arrow keys, the counter naming the shot ("2 of 4 · Underlayment")', o); }

/* the search box and the client's address link at a computer are 44px tall, like every other tap */
await RUN15('p17 computer taps', {}, [], async (pg, o) => {
  await pg.goto(P17); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('.dname .addr'), null, 6000);
  o.t = await EV15(pg, () => { const h = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : -1; }; return { dq: h('#dq'), addr: h('.dname .addr'), tag: (document.querySelector('.dname .addr') || {}).tagName || '' }; });
}, { vp: DESK });
{ const t = (LD['p17 computer taps'] || {}).t || {};
  ok(t.dq >= 44 && t.addr >= 44 && t.tag === 'A', 'perch 17, after the review: at a computer the search box and the client\'s address link (it opens Maps) are 44px tall', t); }
"""
g = sub(g, "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n",
        GATE17 + GATE17B + "\nok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n")
assert g.count(U) == G_U0
assert NBSP not in g
save(T_GATE, g)


# ------------------------------------------------------------------------------------------------ build log
LOG17 = ("- 2026-12-05 · perch 17 · Back button and photo viewer (branch claude/perch-pastjobs, not published). Android's Back, "
         "iOS's swipe back and the browser's Back now step through Perch: each screen has a history entry and each layer over "
         "it (the menu, a sheet, the New job form inside the chooser, the photo viewer, Before and after) one more, so Back "
         "closes the top-most layer first, then goes photo, gallery, client, where the client was opened from, Home; only "
         "from Home can it leave Perch. A layer closed with its X, Esc, a tap outside or a button takes its entry off again "
         "(Back never needs two presses); going to a screen already in the history steps back to it; the address never "
         "changes and ?p=<client> gets a Home entry under it; the computer layout follows the same rules; perch 16's own New "
         "job history code is folded in; Show a customer keeps its perch 13g entries and guard (Back keeps it open, X and Esc "
         "close it, a reload brings it back), and after its X the entry under it is a plain screen entry again. The viewer "
         "moves through the photos it was opened from, in their order: the job's as shown (By day with a filter, By shot, the "
         "photos waiting to send among them), Recents and Home's Updates (their photos now open the viewer; the group's "
         "heading, 44px, opens the client), the job chat's photos (each once), a past job's strip (now buttons). A swipe "
         "sideways on a touch screen (starting 24px or more from the screen's edges, only on the photo, so iOS's edge swipe "
         "and the computer's side panel keep theirs), the arrow keys at a computer; a counter \"3 of 12 · Before\". A double "
         "tap (a click at a computer) zooms in on the display copy, never the original, at the tapped spot, a second one "
         "zooms out, two fingers pinch, zoomed in a drag moves it; the photos either side are loaded ahead. On a phone "
         "nothing lies over the photo (the stamp sits just under it); the counter and the close button are 44px on a dark "
         "backing readable even over a white photo. The buttons and the stamp's words are as before. After the review: Sign "
         "out ends the person's history (the lists in memory go, Back goes down to Perch's first entry, and Back or Forward "
         "never draws a signed-in screen again; it had brought the signed-in Home back); a phone held sideways puts the "
         "stamp, caption and buttons beside the photo (it had shrunk to a strip); at a computer the arrows over the photo "
         "have the close button's dark plate and step aside while zoomed in; a waiting photo that lands while open keeps "
         "its place; at the last photo loaded the viewer reads the next page itself; at a computer a waiting photo opens in "
         "the computer's viewer (Retry, Download); the search box and the client's address link at a computer are 44px. "
         "No database change. gate_perch1.mjs 425 -> 472 checks. Script: patch_perch17.py.")
assert U not in LOG17 and NBSP not in LOG17
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch16.py.\n") and 'perch 17' not in d
d += '\n' + LOG17 + '\n'
save(T_LOG, d)
print('perch 17 written: index.html, gate_perch1.mjs, cardinal_build_log.md')
