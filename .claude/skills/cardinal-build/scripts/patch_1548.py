"""Build 1548 - a Board (kanban) view of Leads & Jobs.

Theo, 28 Dec 2026: "Can you add a Canban view for the cardinal app". Asked what it shows and whether a
drag saves: JOBS BY STAGE, and YES WITH A CONFIRM. Looks picked from Mobbin: Attio on the phone (one column
fills the screen, swipe to the next), Pipedrive on a desk (a strip for the off-board stages while dragging).

It is a second VIEW of the one Leads & Jobs screen, not a new screen:
  - the same list (ljSorted(cacheProjects.filter(ljMatches))), so search, sort and every filter apply;
  - a drop goes through setStage(), the one stage writer, so the Approved email to Curtis, the
    install-photo guard on Completed and the Lost reason all still happen;
  - no new full-screen view, no body observer, no scroll-lock writer, no money on a card.
Closed and Lost are not columns; they are two drop zones shown only while a card is being dragged.

  python patch_1548.py      run from the repo root; writes index.html in place
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import patch_lib as pl
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
PATH = os.path.join(ROOT, 'index.html')
src = pl.load(PATH).replace('\r\n', '\n')
orig = src
assert 'ljBoard' not in src, 'already applied'

# 1. the switch and the board's mount
OLD = '    <div class="ljsub">All CRMs &middot; <span id="ljShown">&mdash;</span></div>\n'
NEW = OLD + ('    <!-- 1548: List or Board. One screen, two views of the same filtered jobs. -->\n'
             '    <div class="ljvw" id="ljVw" role="group" aria-label="View">'
             '<button type="button" data-ljvw="list" aria-pressed="true">List</button>'
             '<button type="button" data-ljvw="board" aria-pressed="false">Board</button></div>\n')
src = pl.sub(src, OLD, NEW)
OLD = '        <div id="ljList"></div>\n'
src = pl.sub(src, OLD, OLD + '        <div id="ljBoard" hidden></div>\n')

# 2. state, and the render hook
OLD = "var ljState = { sel:null, sort:'newest', dir:1, tab:'map', open:{}, sets:{} };"
src = pl.sub(src, OLD, "var ljState = { sel:null, sort:'newest', dir:1, tab:'map', open:{}, sets:{}, view:'list' };   /* 1548: view = list | board */")
OLD = ("    : '<div class=\"ljempty\">Nothing here with these filters.</div>';\n\n  /* mobile sheets */\n")
NEW = ("    : '<div class=\"ljempty\">Nothing here with these filters.</div>';\n"
       "  ljBoardRender(list);   /* 1548 */\n\n  /* mobile sheets */\n")
src = pl.sub(src, OLD, NEW)

# 3. the board itself
JS = r"""/* ---- 1548: the Board view (kanban). The same filtered, sorted list as the cards above, grouped by stage.
   A drop calls setStage(), the one stage writer. Closed and Lost are drop zones, not columns. ---- */
var LJB_OFF = ['Closed', 'Lost'];
var LJB_LABEL = { OnHold:'On Hold' };
function ljbLabel(s){ return LJB_LABEL[s] || s; }
function ljbStages(){ return STAGES.filter(function(s){ return LJB_OFF.indexOf(s) === -1; }); }
function ljBoardRender(list){
  var root = document.getElementById('leadsView'), box = document.getElementById('ljBoard');
  var on = ljState.view === 'board';
  root.classList.toggle('ljboard', on);
  box.hidden = !on;
  Array.prototype.forEach.call(document.querySelectorAll('#ljVw button'), function(b){
    b.setAttribute('aria-pressed', String(b.getAttribute('data-ljvw') === ljState.view)); });
  if(!on){ box.innerHTML = ''; return; }
  var by = {}, off = 0;
  list.forEach(function(p){ var s = normStage(p.stage); if(LJB_OFF.indexOf(s) !== -1){ off++; return; } (by[s] = by[s] || []).push(p); });
  var old = box.querySelector('.ljbcols'), keep = old ? old.scrollLeft : 0;
  var stages = ljbStages();
  box.innerHTML =
    '<div class="ljbtabs">' + stages.map(function(s){
      return '<button type="button" class="ljbtab" data-ljbgo="' + s + '" style="--c:' + (STAGE_COLORS[s] || '#8d8d8d') + '"><i></i>' +
        esc(ljbLabel(s)) + '<b>' + (by[s] || []).length + '</b></button>'; }).join('') + '</div>' +
    '<div class="ljbcols">' + stages.map(function(s){
      var jobs = by[s] || [];
      return '<section class="ljbcol" data-ljbdrop="' + s + '" style="--c:' + (STAGE_COLORS[s] || '#8d8d8d') + '" aria-label="' + esc(ljbLabel(s)) + ', ' + jobs.length + (jobs.length === 1 ? ' job' : ' jobs') + '">' +
        '<h3 class="ljbh"><i></i>' + esc(ljbLabel(s)) + '<b>' + jobs.length + '</b></h3>' +
        (jobs.length ? jobs.map(ljbCardHtml).join('') : '<div class="ljbnone">No jobs</div>') + '</section>'; }).join('') + '</div>' +
    (off ? '<div class="ljbnote">' + off + (off === 1 ? ' closed or lost job is' : ' closed or lost jobs are') + ' in the List view.</div>' : '') +
    '<div class="ljbstrip">' + LJB_OFF.map(function(s){ return '<div data-ljbdrop="' + s + '">' + esc(s) + '</div>'; }).join('') + '</div>';
  box.querySelector('.ljbcols').scrollLeft = keep;
}
function ljbCardHtml(p){
  var ck = parseCkAll(p), tr = ljTrades(p);
  return '<button type="button" class="ljbcard" data-lj="' + p.id + '">' +
    '<span class="nm">' + esc(p.name || 'Unnamed') + '</span>' +
    (p.address ? '<span class="ad">' + esc(p.address) + '</span>' : '') +
    '<span class="rw">' + (tr.length ? '<span class="cp">' + esc(tr.join(', ')) + '</span>' : '') +
      '<span class="cp">' + esc(ljRepLabel(p)) + '</span>' +
      '<span class="ag">' + esc(ljAge(ck.stage_since || p.updated_at)) + '</span></span></button>';
}
/* the confirm. A plain overlay: it writes no scroll lock, so nothing can be left frozen. */
function ljbAsk(title, sub){
  return new Promise(function(res){
    var d = document.createElement('div'); d.className = 'ljbask'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
    d.innerHTML = '<div class="bx"><h3>' + esc(title) + '</h3><p>' + esc(sub) + '</p><div class="bt">' +
      '<button type="button" data-a="0">Cancel</button><button type="button" class="go" data-a="1">Move</button></div></div>';
    d.addEventListener('click', function(e){
      var b = /** @type {HTMLElement} */ (e.target).closest('button');
      if(!b && e.target !== d) return;
      d.remove(); res(!!b && b.getAttribute('data-a') === '1'); });
    document.getElementById('leadsView').appendChild(d);
    /** @type {HTMLElement} */ (d.querySelector('.go')).focus();
  });
}
async function ljbMove(id, stage){
  var p = cacheProjects.find(function(x){ return String(x.id) === String(id); });
  if(!p || normStage(p.stage) === stage) return;
  var ok = await ljbAsk('Move ' + (p.name || 'this job') + ' to ' + ljbLabel(stage) + '?', (p.address ? p.address + ' \u00b7 ' : '') + 'now ' + ljbLabel(normStage(p.stage)));
  if(!ok) return;
  try{ await setStage(p.id, stage); }
  catch(e){ alert('That did not save. ' + ((e && e.message) || 'Check the connection and try again.')); }
  renderLeadsView();
}
(function(){
  var box = document.getElementById('ljBoard'), root = document.getElementById('leadsView');
  try{ if(localStorage.getItem('cr-lj-view') === 'board') ljState.view = 'board'; }catch(_){}
  document.getElementById('ljVw').addEventListener('click', function(e){
    var b = /** @type {HTMLElement} */ (e.target).closest('[data-ljvw]'); if(!b) return;
    ljState.view = b.getAttribute('data-ljvw');
    try{ localStorage.setItem('cr-lj-view', ljState.view); }catch(_){}
    renderLeadsView();
  });
  /* g = the gesture in progress: a press that may become a drag */
  var g = null, justDragged = false;
  function ljbEnd(){
    if(!g) return;
    clearTimeout(g.t); cancelAnimationFrame(g.raf);
    if(g.ghost) g.ghost.remove();
    if(g.card) g.card.classList.remove('src');
    Array.prototype.forEach.call(box.querySelectorAll('.over'), function(x){ x.classList.remove('over'); });
    root.classList.remove('ljdrag');
    g = null;
  }
  function ljbBegin(){
    if(!g || g.on) return;
    g.on = true;
    var r = g.card.getBoundingClientRect();
    g.dx = g.x - r.left; g.dy = g.y - r.top;
    g.ghost = /** @type {HTMLElement} */ (g.card.cloneNode(true));
    g.ghost.classList.add('ghost'); g.ghost.style.width = r.width + 'px';
    root.appendChild(g.ghost);
    g.card.classList.add('src'); root.classList.add('ljdrag');
    ljbPlace(); ljbEdge();
  }
  function ljbPlace(){
    g.ghost.style.transform = 'translate(' + (g.x - g.dx) + 'px,' + (g.y - g.dy) + 'px) rotate(2deg)';
    var el = document.elementFromPoint(g.x, g.y), d = el && /** @type {HTMLElement} */ (el).closest('[data-ljbdrop]');
    if(!d){   /* a finger at the very edge of the screen is in the page margin, beside the columns: read the column next to it */
      var cr = box.querySelector('.ljbcols').getBoundingClientRect();
      el = document.elementFromPoint(Math.max(cr.left + 2, Math.min(cr.right - 2, g.x)), g.y);
      d = el && /** @type {HTMLElement} */ (el).closest('[data-ljbdrop]');
    }
    if(d === g.over) return;
    if(g.over) g.over.classList.remove('over');
    g.over = d; if(d) d.classList.add('over');
  }
  /* holding a card at the left or right edge slides the columns along */
  function ljbEdge(){
    if(!g || !g.on) return;
    var c = box.querySelector('.ljbcols'), r = c.getBoundingClientRect();
    var v = g.x < r.left + 44 ? -6 : (g.x > r.right - 44 ? 6 : 0);   /* about one column a second */
    if(v){ c.scrollLeft += v; ljbPlace(); }
    g.raf = requestAnimationFrame(ljbEdge);
  }
  box.addEventListener('pointerdown', function(e){
    var card = /** @type {HTMLElement} */ (e.target).closest('.ljbcard');
    if(!card || e.button) return;
    ljbEnd();
    g = { card:card, id:card.getAttribute('data-lj'), x:e.clientX, y:e.clientY, x0:e.clientX, y0:e.clientY, pid:e.pointerId, mouse:e.pointerType === 'mouse', on:false };
    /* a finger holds for a moment to pick a card up, so a swipe still scrolls the board */
    if(!g.mouse) g.t = setTimeout(ljbBegin, 350);
  });
  window.addEventListener('pointermove', function(e){
    if(!g || e.pointerId !== g.pid) return;
    g.x = e.clientX; g.y = e.clientY;
    if(!g.on){
      var far = Math.abs(g.x - g.x0) + Math.abs(g.y - g.y0) > 8;
      if(g.mouse){ if(far) ljbBegin(); }
      else if(far){ ljbEnd(); }
      return;
    }
    ljbPlace();
  });
  window.addEventListener('pointerup', function(e){
    if(!g || e.pointerId !== g.pid) return;
    var was = g.on, id = g.id, to = g.over && g.over.getAttribute('data-ljbdrop');
    ljbEnd();
    if(!was) return;
    justDragged = true; setTimeout(function(){ justDragged = false; }, 0);
    if(to) ljbMove(id, to);
  });
  window.addEventListener('pointercancel', function(e){ if(g && e.pointerId === g.pid && !g.on) ljbEnd(); });
  /* once a card is picked up, the page must not scroll under the finger */
  box.addEventListener('touchmove', function(e){ if(g && g.on) e.preventDefault(); }, { passive:false });
  box.addEventListener('contextmenu', function(e){ if(g) e.preventDefault(); });
  box.addEventListener('click', function(e){
    var t = /** @type {HTMLElement} */ (e.target);
    var go = t.closest('[data-ljbgo]');
    if(go){
      var col = box.querySelector('.ljbcol[data-ljbdrop="' + go.getAttribute('data-ljbgo') + '"]'), c = box.querySelector('.ljbcols');
      if(col) c.scrollLeft += col.getBoundingClientRect().left - c.getBoundingClientRect().left;
      return;
    }
    var card = t.closest('.ljbcard');
    if(!card || justDragged) return;
    openProject(card.getAttribute('data-lj'));
  });
})();
"""
OLD = "/* ---- sheets ---- */\nfunction ljOpenSheet(id)"
src = pl.sub(src, OLD, JS + OLD)

# 4. the styles. Every colour is a --kb-* reference with a literal, flipped once for rb-light.
CSS = r"""/* 1548: the Board view of Leads & Jobs (kanban). Dark inks at the base, light under rb-light. */
.ljvw{display:inline-flex;margin:10px 0 2px;padding:3px;border-radius:10px;background:var(--kb-card,#15161C);border:1px solid var(--kb-bd,#24242C);}
.ljvw button{min-height:44px;padding:0 18px;border:0;border-radius:8px;background:none;cursor:pointer;color:var(--kb-mute,#9aa0a8);font:700 13px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;}
.ljvw button[aria-pressed="true"]{background:var(--kb-ink,#F0F1F2);color:var(--kb-on,#09090C);}
#leadsView.ljboard .ljrail,#leadsView.ljboard #ljPane,#leadsView.ljboard #ljList,#leadsView.ljboard .ljrhead{display:none;}
#leadsView.ljboard .ljcols{grid-template-columns:minmax(0,1fr);}
#leadsView.ljboard .ljctl{display:flex;}
#ljBoard{font:14px/1.35 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;color:var(--kb-ink,#F0F1F2);}
.ljbtabs{display:flex;gap:8px;overflow-x:auto;padding:2px 0 12px;scrollbar-width:none;overscroll-behavior-x:contain;}
.ljbtab{flex:0 0 auto;display:flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;border-radius:22px;cursor:pointer;background:var(--kb-card,#15161C);border:1px solid var(--kb-bd,#24242C);color:var(--kb-ink,#F0F1F2);font:600 13px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;}
.ljbtab i,.ljbh i{width:10px;height:10px;border-radius:50%;background:var(--c,#8d8d8d);flex:0 0 auto;}
.ljbtab b,.ljbh b{font:700 12px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;background:var(--kb-chip,#1C1D24);border-radius:9px;padding:3px 7px;color:var(--kb-ink,#F0F1F2);}
/* stretch: every lane is as tall as the tallest, so a card can be dropped anywhere down a short column */
.ljbcols{display:flex;gap:12px;align-items:stretch;overflow-x:auto;padding-bottom:16px;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;}
#leadsView.ljdrag .ljbcols{scroll-snap-type:none;}
.ljbcol{flex:0 0 min(86%,264px);scroll-snap-align:start;min-height:120px;padding:10px;border-radius:14px;background:var(--kb-col,#101116);border:1px solid var(--kb-bd,#24242C);}
.ljbcol.over{outline:2px dashed var(--kb-ink,#F0F1F2);outline-offset:-4px;}
.ljbh{display:flex;align-items:center;gap:8px;margin:0;padding:2px 4px 10px;color:var(--kb-ink,#F0F1F2);font:700 14px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;}
.ljbh b{margin-left:auto;}
.ljbcard{position:relative;display:block;width:100%;text-align:left;cursor:pointer;margin:0 0 10px;padding:11px 12px 11px 16px;border-radius:12px;background:var(--kb-card,#15161C);border:1px solid var(--kb-bd,#24242C);color:var(--kb-ink,#F0F1F2);font:inherit;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}
.ljbcard::before{content:'';position:absolute;left:5px;top:10px;bottom:10px;width:3px;border-radius:3px;background:var(--c,#8d8d8d);}
.ljbcard .nm{display:block;font-weight:700;font-size:15px;line-height:1.25;}
.ljbcard .ad{display:block;margin-top:2px;font-size:13px;color:var(--kb-mute,#9aa0a8);}
.ljbcard .rw{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:9px;}
.ljbcard .cp{font-weight:600;font-size:12px;padding:4px 8px;border-radius:8px;background:var(--kb-chip,#1C1D24);border:1px solid var(--kb-bd,#24242C);}
.ljbcard .ag{margin-left:auto;font-size:12px;white-space:nowrap;color:var(--kb-mute,#9aa0a8);}
.ljbcard.src{opacity:.35;}
.ljbcard.ghost{position:fixed;left:0;top:0;z-index:9996;margin:0;pointer-events:none;border-color:var(--kb-ink,#F0F1F2);box-shadow:0 14px 30px rgba(0,0,0,.45);}
.ljbnone,.ljbnote{font-size:13px;color:var(--kb-mute,#9aa0a8);}
.ljbnone{text-align:center;padding:16px 0;}
.ljbstrip{display:none;position:fixed;left:0;right:0;bottom:0;z-index:9995;gap:12px;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));background:var(--kb-bg,#09090C);border-top:1px solid var(--kb-bd,#24242C);}
#leadsView.ljdrag .ljbstrip{display:flex;}
.ljbstrip div{flex:1;min-height:56px;display:flex;align-items:center;justify-content:center;border-radius:12px;border:2px dashed var(--kb-mute,#9aa0a8);color:var(--kb-ink,#F0F1F2);font:700 13px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;letter-spacing:.4px;text-transform:uppercase;}
.ljbstrip div.over{border-style:solid;border-color:var(--kb-ink,#F0F1F2);background:var(--kb-card,#15161C);}
.ljbask{position:fixed;inset:0;z-index:9997;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.6);}
.ljbask .bx{width:100%;max-width:360px;padding:20px;border-radius:16px;background:var(--kb-card,#15161C);border:1px solid var(--kb-bd,#24242C);color:var(--kb-ink,#F0F1F2);font:14px/1.4 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;}
.ljbask h3{margin:0 0 6px;font:700 18px/1.25 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;color:var(--kb-ink,#F0F1F2);}
.ljbask p{margin:0 0 16px;color:var(--kb-mute,#9aa0a8);}
.ljbask .bt{display:flex;gap:10px;}
.ljbask .bt button{flex:1;min-height:46px;border-radius:10px;cursor:pointer;background:none;border:1px solid var(--kb-bd,#24242C);color:var(--kb-ink,#F0F1F2);font:700 14px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;}
.ljbask .bt button.go{background:#c8202e;border-color:#c8202e;color:#ffffff;}
:root[data-theme="rb-light"] #leadsView{--kb-bg:#f7f7f7;--kb-col:#efedeb;--kb-card:#ffffff;--kb-bd:#dcd7d3;--kb-ink:#161616;--kb-mute:#5f5f5f;--kb-chip:#f3f1ef;--kb-on:#ffffff;}
"""
OLD = "\n.ljempty{"
assert src.count(OLD) == 1
src = src.replace(OLD, "\n" + CSS + ".ljempty{")

# 5. the app stamp and the changelog
assert src.count('v2026-12-28 build 1547<button') == 1
src = src.replace('v2026-12-28 build 1547<button', 'v2026-12-28 build 1548<button')
m = list(re.finditer(r"\n( *)\{ b: ?1547,", src))
assert len(m) == 1, len(m)
ENTRY = ("\n" + m[0].group(1) + "{ b: 1548, d:'2026-12-28', t:'Leads & Jobs gets a Board view', s:'Leads &amp; Jobs now has a List / Board switch. "
         "Board shows every job as a card in a column for its stage, from Lead to Invoiced, using the same search and filters as the list. "
         "On a phone one column fills the screen and you swipe to the next; press and hold a card to pick it up. Drop it on another stage and the app asks before it moves the job. "
         "Closed and Lost appear along the bottom while you are dragging. Tapping a card opens the job.' },")
src = src[:m[0].start()] + ENTRY + src[m[0].start():]

pl.write_atomic(PATH, src)
b = open(PATH, 'rb').read()
if b.count(b'\r\n'):
    open(PATH, 'wb').write(b.replace(b'\r\n', b'\n'))
print('1548 written:', len(orig), '->', len(src))
