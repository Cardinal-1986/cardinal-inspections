"""perch 39 - the quick camera stays open; up to 100 photos from the phone at once.

Theo, 30 Dec 2026: "On the phone, for Perch. It only allows one photo at a time to upload." / "Can you also do a quick
snap also. Everytime one photo is taken you have to confirm. Should be able to take multiple." / "100 photos at one
time, can you do that".

1. The camera opens INSIDE Perch (getUserMedia) and stays open. Each tap of the shutter is a photo: no confirm, saved
   and stamped exactly like a phone-camera photo (addPhotos(..., 'camera', pk): the time, the place). A counter on the
   last-photo tile, Done (or the X, Back, Esc) closes it. The place is asked for again every 15 s while it is open,
   so every shot gets one. Where the phone will not give Perch the camera (permission refused, an old browser), the
   camera screen says so and offers the phone's own camera, as before. The chat camera keeps the phone's camera (one
   photo for one message).
2. "From phone" takes up to 100 photos a pick (was 50, the gallery page size).

  python patch_perch39.py          run from the repo root; writes perch/index.html in place (atomic)
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import patch_lib as pl

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
PATH = os.path.join(ROOT, 'perch', 'index.html')
src = pl.load(PATH)

# 0. the build label
OLD = 'var PERCH_BUILD = "perch 38 · Report opens the job\'s inspection reports in the Cardinal app · 2026-12-28";'
NEW = 'var PERCH_BUILD = "perch 39 · The camera stays open for many photos; 100 from the phone at once · 2026-12-30";'
src = pl.sub(src, OLD, NEW)

# 1. CSS
CSS = """/* perch 39: the quick camera */
.qcam{position:fixed;inset:0;z-index:25;background:#000;color:#fff;display:flex;flex-direction:column;touch-action:manipulation;-webkit-user-select:none;user-select:none;overflow:hidden}
.qcam video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
.qcflash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s ease-out}
.qcflash.on{opacity:.75;transition:none}
.qctop{position:relative;display:flex;align-items:center;gap:12px;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 18px;background:linear-gradient(rgba(0,0,0,.6),rgba(0,0,0,0))}
.qcx{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:rgba(0,0,0,.45);color:#fff;display:grid;place-items:center;padding:0}
.qcwho{min-width:0;font-size:14px;line-height:1.3;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.qcwho b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qcmsg{position:relative;margin:auto 24px;text-align:center;font-size:16px;line-height:1.45}
.qcmsg[hidden]{display:none}
.qcmsg button{display:block;margin:16px auto 0;min-height:48px;padding:0 22px;border:0;border-radius:8px;background:#fff;color:var(--ink);font-weight:700;font-size:16px}
.qcbar{position:absolute;left:0;right:0;bottom:0;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:24px 22px calc(20px + env(safe-area-inset-bottom,0px));background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.65))}
.qcthumb{justify-self:start;width:58px;height:58px;border-radius:8px;background:#222 center/cover no-repeat;box-shadow:0 0 0 2px #fff;position:relative;visibility:hidden}
.qcthumb.on{visibility:visible}
.qcthumb b{position:absolute;right:-10px;top:-10px;min-width:26px;height:26px;padding:0 7px;border-radius:13px;background:var(--now);color:var(--ink);font-size:14px;font-weight:800;display:grid;place-items:center}
.qcshut{width:78px;height:78px;border-radius:50%;border:0;padding:0;background:#fff;box-shadow:0 0 0 4px rgba(0,0,0,.4),0 0 0 8px #fff}
.qcshut:active{transform:scale(.9)}
.qcshut:disabled{opacity:.35}
.qcdone{justify-self:end;min-height:48px;min-width:88px;padding:0 20px;border:0;border-radius:999px;background:var(--now);color:var(--ink);font-weight:800;font-size:17px}
</style>"""
assert src.count('</style>') == 1, src.count('</style>')
src = src.replace('</style>', CSS, 1)

# 2. camOpen: the quick camera first, the phone's camera where Perch cannot have it
OLD = "function camOpen(){ qPick(); var c = document.getElementById('camIn'); if(c) c.click(); geoWarm(); }"
NEW = r"""/* ---- perch 39 (30 Dec 2026): the quick camera. Theo: "Everytime one photo is taken you have to confirm. Should be
   able to take multiple." The camera opens inside Perch and stays open: every tap of the shutter is a photo, with no
   confirm, saved and stamped like a photo from the phone's camera (the time and the place). Done, the X, Back or Esc
   closes it. A phone that will not give Perch its camera (permission refused, an old browser) is offered the phone's
   own camera, as before. Each photo goes into the queue the moment it is taken, so closing the camera, or the phone
   locking, loses none. ---- */
var QC = null;
function qcOk(){ return !window.PERCH_NO_QCAM && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext !== false; }
function camOpen(){
  qPick(); geoWarm();
  if(QPICK && QPICK.pid && qcOk()){ var pk = QPICK; QPICK = null; return qcOpen(pk); }
  var c = document.getElementById('camIn'); if(c) c.click();
}
function qcPhone(){ var c = document.getElementById('camIn'); if(c) c.click(); }
function qcOpen(pk){
  qcClose(true);
  var c = S.clients.find(function(x){ return x.id === pk.pid; }) || {};
  var sh = pk.shot ? winShotLabel(pk.shot) || (shotsFor(c).filter(function(x){ return x.key === pk.shot; })[0] || {}).label : '';
  var el = document.createElement('section'); el.className = 'qcam'; el.id = 'qcam'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Camera');
  el.innerHTML = '<video id="qcV" playsinline muted autoplay></video><div class="qcflash" id="qcF"></div>' +
    '<div class="qctop"><button class="qcx" id="qcX" aria-label="Close the camera">' + ICON.x + '</button><span class="qcwho"><b>' + esc(sh || c.name || place(c) || 'Photos') + '</b>' +
    esc(sh ? (c.name || place(c)) : place(c)) + (pk.mark && MARKS[pk.mark] ? ' · marking as ' + esc(String(MARKS[pk.mark]).toLowerCase()) : '') + '</span></div>' +
    '<p class="qcmsg" id="qcMsg">Opening the camera…</p>' +
    '<div class="qcbar"><span class="qcthumb" id="qcT"><b id="qcN">0</b></span><button class="qcshut" id="qcS" aria-label="Take a photo" disabled></button><button class="qcdone" id="qcD">Done</button></div>';
  document.body.appendChild(el);
  QC = { el: el, pk: pk, n: 0, stream: null, chain: Promise.resolve(), url: '', geoT: setInterval(geoWarm, 15000), ft: null };
  el.querySelector('#qcS').onclick = qcSnap;
  el.querySelector('#qcD').onclick = function(){ qcClose(); };
  el.querySelector('#qcX').onclick = function(){ qcClose(); };
  qcStart();
}
async function qcStart(){
  var q = QC; if(!q || q.stream) return;
  var m = q.el.querySelector('#qcMsg'), b = q.el.querySelector('#qcS');
  try{
    var st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 4096 }, height: { ideal: 3072 } } });
    if(QC !== q || q.stream){ st.getTracks().forEach(function(t){ t.stop(); }); return; }
    q.stream = st; var v = q.el.querySelector('#qcV'); v.srcObject = st;
    try{ await v.play(); }catch(e0){}
    if(QC !== q) return;
    m.hidden = true; b.disabled = false; try{ b.focus({ preventScroll: true }); }catch(e1){}
  }catch(e){
    if(QC !== q) return;
    m.hidden = false; b.disabled = true;
    m.innerHTML = 'Perch can’t use the camera on this phone' + (e && e.name === 'NotAllowedError' ? ' (camera permission is off for this site)' : '') + '.<button id="qcP">Use the phone’s camera</button>';
    m.querySelector('#qcP').onclick = function(){ var pk = q.pk; qcClose(true); QPICK = pk; S.shot = pk.shot || null; qcPhone(); };
  }
}
function qcSnap(){
  var q = QC; if(!q || !q.stream) return;
  var v = q.el.querySelector('#qcV'), w = v.videoWidth, h = v.videoHeight; if(!w || !h) return;
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  try{ cv.getContext('2d').drawImage(v, 0, 0, w, h); }catch(e){ return toast('That photo didn’t take. Try again.'); }
  var f = q.el.querySelector('#qcF'); f.classList.add('on'); clearTimeout(q.ft); q.ft = setTimeout(function(){ f.classList.remove('on'); }, 60);
  q.n++; qcCount(q);
  var at = Date.now();
  cv.toBlob(function(bl){
    if(!bl){ q.n--; qcCount(q); return toast('That photo didn’t take. Try again.'); }
    var file; try{ file = new File([bl], 'perch-' + at + '.jpg', { type: 'image/jpeg', lastModified: at }); }catch(e){ file = bl; file.name = 'perch-' + at + '.jpg'; }
    if(QC === q){ var t = q.el.querySelector('#qcT'); if(q.url) URL.revokeObjectURL(q.url); q.url = URL.createObjectURL(bl); t.style.backgroundImage = 'url("' + q.url + '")'; }
    /* one at a time into the queue, in the order they were taken, whether or not the camera is still open */
    q.chain = q.chain.then(function(){ return addPhotos([file], 'camera', q.pk); }).catch(function(){});
  }, 'image/jpeg', 0.92);
}
function qcCount(q){ var t = q.el.querySelector('#qcT'), n = q.el.querySelector('#qcN'); n.textContent = String(q.n); t.classList.toggle('on', q.n > 0); t.setAttribute('aria-label', q.n === 1 ? '1 photo taken' : q.n + ' photos taken'); }
function qcStop(q){ if(q && q.stream){ q.stream.getTracks().forEach(function(t){ try{ t.stop(); }catch(e){} }); q.stream = null; var v = q.el.querySelector('#qcV'); if(v) v.srcObject = null; } }
function qcClose(quiet){
  var q = QC; if(!q) return false; QC = null;
  clearInterval(q.geoT); clearTimeout(q.ft); qcStop(q); q.el.remove();
  var u = q.url; if(u) setTimeout(function(){ URL.revokeObjectURL(u); }, 1000);
  if(!quiet && q.n) toast(q.n === 1 ? '1 photo saved. It sends in the background.' : q.n + ' photos saved. They send in the background.');
  return true;
}
/* the phone locked or Perch went to the background: the camera is let go, and taken again on the way back */
document.addEventListener('visibilitychange', function(){
  var q = QC; if(!q) return;
  if(document.visibilityState === 'hidden'){ qcStop(q); var b = q.el.querySelector('#qcS'); if(b) b.disabled = true; }
  else qcStart();
});"""
src = pl.sub(src, OLD, NEW)

# 3. Back closes it (it is the top-most layer)
OLD = "  if(c && !c.hasAttribute('data-cust')) o.push('cmp');\n  return o;\n}"
NEW = "  if(c && !c.hasAttribute('data-cust')) o.push('cmp');\n  if(document.getElementById('qcam')) o.push('qcam');   /* perch 39 */\n  return o;\n}"
src = pl.sub(src, OLD, NEW)
OLD = "function hClose(k){\n  if(k === 'viewer') return closeViewer();"
NEW = "function hClose(k){\n  if(k === 'qcam') return qcClose();   /* perch 39 */\n  if(k === 'viewer') return closeViewer();"
src = pl.sub(src, OLD, NEW)

# 4. Esc closes it
OLD = "document.addEventListener('keydown', function(e){\n  if(e.key === 'Escape'){\n    var top = topLayer();"
NEW = "document.addEventListener('keydown', function(e){\n  if(e.key === 'Escape' && QC){ e.preventDefault(); qcClose(); return; }   /* perch 39 */\n  if(e.key === 'Escape'){\n    var top = topLayer();"
src = pl.sub(src, OLD, NEW)

# 5. the pick sheet's button says photos
OLD = """'<button class="big solid" id="pCam">' + ICON.cam + 'Take a photo</button>'"""
NEW = """'<button class="big solid" id="pCam">' + ICON.cam + 'Take photos</button>'"""
src = pl.sub(src, OLD, NEW)

# 6. up to 100 from the phone at once
OLD = ("document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; "
       "if(f.length > PAGE) toast('Added ' + PAGE + ' photos. ' + (f.length - PAGE) + (f.length - PAGE === 1 ? ' was not added - pick it' : ' were not added - pick them') + ' in a second go.'); "
       "addPhotos(f.slice(0, PAGE), 'library', pk);   /* perch 24: at most 50 a pick */ });")
NEW = ("var PICK_MAX = 100;   /* perch 39: Theo, \"100 photos at one time\" (was PAGE, 50) */\n"
       "document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; "
       "if(f.length > PICK_MAX) toast('Added ' + PICK_MAX + ' photos. ' + (f.length - PICK_MAX) + (f.length - PICK_MAX === 1 ? ' was not added - pick it' : ' were not added - pick them') + ' in a second go.'); "
       "addPhotos(f.slice(0, PICK_MAX), 'library', pk);   /* perch 24: at most so many a pick */ });")
src = pl.sub(src, OLD, NEW)

pl.write_atomic(PATH, src)
for m in ['function qcOpen(pk)', "o.push('qcam')", 'var PICK_MAX = 100;', 'perch 39 ·']:
    pl.assert_in(PATH, m)
print('perch 39 written')
