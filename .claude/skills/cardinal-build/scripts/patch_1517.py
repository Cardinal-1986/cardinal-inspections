"""Build 1517 - the client drawer on an ultrawide screen.

Theo, 4 Dec: "make a view for ultrawide monitors" -> "1" (the client drawer). On a screen 2200px or
wider, a client opened while the Clients list is on screen slides in over the right half and the list
stays put, so clicking down the list swaps the drawer. Same line as 1471's side panel (2200px).
No new view: #projectView itself is the drawer, under body.cr-cdrawer. hideAllViews() clears it, so
every navigation ends it. No new scroll-lock writer, no new observer.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)

sub("""/* 1471: the ultrawide side panel (crSplitTab) */
@media (min-width:2200px){
""", """/* 1517: the client drawer. The Clients list keeps the left half; the client page is the right half. */
#crCdrBar{display:none;}
@media (min-width:2200px){
  body.cr-cdrawer #clientsView{display:block !important;margin-right:50vw;}
  body.cr-cdrawer #projectView{position:fixed;top:var(--cr-cdr-top,84px);right:0;bottom:0;width:50vw;overflow-y:auto;overflow-x:hidden;z-index:60;
    background:var(--bg,#09090C);border-left:1px solid var(--rbe-line,#2e3136);box-shadow:-22px 0 48px rgba(0,0,0,.5);animation:crCdrIn .2s ease-out;overscroll-behavior:contain;}
  body.cr-cdrawer #projectView > .wrap{max-width:none !important;width:auto !important;margin:0 !important;padding-left:22px;padding-right:22px;}
  body.cr-cdrawer #crCdrBar{display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:5;padding:8px 22px;
    background:var(--bg,#09090C);border-bottom:1px solid var(--rbe-line,#2e3136);}
  #crCdrBar button{min-height:44px;padding:0 16px;border-radius:10px;border:1px solid var(--rbe-line,#2e3136);background:transparent;
    color:var(--rbe-head,#ffffff);font:700 13px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;cursor:pointer;}
  #crCdrBar button:hover{background:rgba(127,127,127,.16);}
  #crCdrBar .sp{flex:1;}
  body.cr-cdrawer .cd-card.cdr-on{outline:2px solid #c8202e;outline-offset:-2px;}
}
@keyframes crCdrIn{from{transform:translateX(40px);opacity:.4;}to{transform:none;opacity:1;}}
@media (prefers-reduced-motion:reduce){ body.cr-cdrawer #projectView{animation:none;} }
/* 1471: the ultrawide side panel (crSplitTab) */
@media (min-width:2200px){
""")
sub("""<div id="projectView" style="display:none;">
  <div class="clientbanner" id="clientBanner"><span id="cbCtx"></span></div>""",
"""<div id="projectView" style="display:none;">
  <div id="crCdrBar"><button type="button" id="crCdrClose" aria-label="Close this client and keep the list">&#10005; Close</button><span class="sp"></span><button type="button" id="crCdrFull">Open full page</button></div>
  <div class="clientbanner" id="clientBanner"><span id="cbCtx"></span></div>""")
sub("""  showTab('overview');
  hideAllViews();
  /* Re-apply the insurance theme class""", """  showTab('overview');
  var _cdr = crCdrWanted(_projCT);   /* 1517: asked BEFORE hideAllViews() takes the list away */
  hideAllViews();
  /* Re-apply the insurance theme class""")
sub("""  projectView.style.display = 'block';
  setHeaderJobMenu(true);
  window.scrollTo(0,0);
}""", """  projectView.style.display = 'block';
  setHeaderJobMenu(true);
  if(_cdr) crCdrOpen(pr.id); else window.scrollTo(0,0);
}
/* 1517: the client drawer (2200px and wider). A client opened while the Clients list is on screen slides in
   over the right half; the list stays where it was scrolled. hideAllViews() ends it on any navigation. */
function crCdrWanted(ct){
  try{
    if(!(CR_SPLIT_MQ && CR_SPLIT_MQ.matches) || ct === 'community') return false;
    var cv = document.getElementById('clientsView');
    return !!cv && (document.body.classList.contains('cr-cdrawer') || cv.style.display === 'block');
  }catch(_e){ return false; }
}
function crCdrOpen(id){
  var hd = document.querySelector('header.site'), top = 84;
  try{ var nb = document.querySelector('#clientsView'); top = Math.max(0, Math.round((hd ? hd.getBoundingClientRect().bottom : 84))); if(nb){} }catch(_e){}
  document.body.style.setProperty('--cr-cdr-top', top + 'px');
  document.body.classList.add('cr-cdrawer');
  projectView.scrollTop = 0;
  /* restart the slide for the next client */
  projectView.style.animation = 'none'; void projectView.offsetWidth; projectView.style.animation = '';
  var cards = document.querySelectorAll('#clientsView .cd-card');
  for(var i = 0; i < cards.length; i++) cards[i].classList.toggle('cdr-on', cards[i].getAttribute('data-proj') === String(id));
}
function crCdrEnd(){
  document.body.classList.remove('cr-cdrawer');
  var on = document.querySelectorAll('#clientsView .cd-card.cdr-on');
  for(var i = 0; i < on.length; i++) on[i].classList.remove('cdr-on');
}
/* the client becomes the ordinary full page */
function crCdrFull(){
  if(!document.body.classList.contains('cr-cdrawer')) return;
  crCdrEnd(); window.scrollTo(0,0);
}
document.getElementById('crCdrFull').addEventListener('click', crCdrFull);
document.getElementById('crCdrClose').addEventListener('click', function(){
  /* back to the list as it was: the same search and the same place down the page */
  var y = window.scrollY, fi = document.getElementById('cliFilter'), f = fi ? fi.value : '';
  openClientsDirectory(true);
  if(f && fi){ fi.value = f; renderClientDirectory(); }
  window.scrollTo(0, y);
});""")
sub("""function crSplitTab(name){
  var pv = document.getElementById('projectView');
  if(!pv) return;""", """function crSplitTab(name){
  var pv = document.getElementById('projectView');
  if(!pv) return;
  /* 1517: a section opened from the drawer needs the room - the client becomes the full page first */
  if(name && name !== 'overview' && typeof crCdrFull === 'function') crCdrFull();""")
sub("""  var _crSplitResync = function(){
    var pv = document.getElementById('projectView');""", """  var _crSplitResync = function(){
    if(!CR_SPLIT_MQ.matches && typeof crCdrFull === 'function') crCdrFull();   /* 1517: too narrow for a drawer */
    var pv = document.getElementById('projectView');""")
sub("""function hideAllViews(){
""", """function hideAllViews(){
  try{ if(typeof crCdrEnd === 'function') crCdrEnd(); }catch(_cd){}   /* 1517: any navigation ends the client drawer */
""")
sub("v2026-12-04 build 1516<button", "v2026-12-04 build 1517<button")
sub("  { b: 1516, d:'2026-12-04',", "  { b: 1517, d:'2026-12-04', t:'Wide screens: clients open in a side drawer', s:'On a very wide monitor, tapping a client in the <b>Clients</b> list now slides their page in over the right half and the list stays on screen, so you can click down the list. <b>Close</b> returns to the list; <b>Open full page</b> gives the client the whole screen, and so does opening a section such as Estimates. Phones, tablets and ordinary screens are unchanged.' },\n  { b: 1516, d:'2026-12-04',")
save('index.html', s)
print('patched 1517')
