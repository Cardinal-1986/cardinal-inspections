"""perch 40 - adding photos never loses one quietly.

Theo, 31 Dec 2026: "Perch uploaded 5 out of 50 of Jacob's photos just now" (on a Mac), "there's no bar", "Build it
and check the upload code". The database had 5 rows, 5 originals, nothing else, and no queue on the computer: 45
photos never reached the queue, and nothing said so, and nothing was logged. So:

1. While photos are being added, the strip says so: "Adding photos 12 of 50 · keep Perch open". A computer asks
   before the page is closed or reloaded while they are being added.
2. When some are not added, a row that stays until OK says how many and why (could not be read; not a photo; over
   100). Every file is tried even when one fails (each one in its own try).
3. Each pick writes one line to audit_events (type perch_pick): picked, added, could not read, not photos, over the
   cap, kept in memory only, the browser. A photo the sender gives up on writes one (type perch_send_fail).
4. Dropping photos on the page (a computer) takes up to 100 (PICK_MAX) like the picker; perch 39 missed it.
5. The sender makes the display copy BEFORE it uploads the original, so a photo this browser cannot open (an iPhone
   HEIC photo in Chrome) puts nothing in storage; and the strip says what to do about it.

  python patch_perch40.py          run from the repo root; writes perch/index.html in place (atomic, then LF)
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import patch_lib as pl

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
PATH = os.path.join(ROOT, 'perch', 'index.html')
src = pl.load(PATH)

# 0. the build label
src = pl.sub(src, 'var PERCH_BUILD = "perch 39 · The camera stays open for many photos; 100 from the phone at once · 2026-12-30";',
                  'var PERCH_BUILD = "perch 40 · Adding photos shows its progress and never drops one quietly · 2026-12-31";')

# 1. addPhotos: progress, every file in its own try, the log
OLD = """  var cam = source === 'camera', fix = cam ? geoFresh() : null, wait = cam && !fix && !!navigator.geolocation;
  var bad = 0, made = 0, mem = 0;
  for(var i = 0; i < files.length; i++){
    var f = files[i], blob;
    try{ blob = new Blob([await f.arrayBuffer()], { type: f.type || 'image/jpeg' }); }catch(e){ bad++; continue; }"""
NEW = """  var cam = source === 'camera', fix = cam ? geoFresh() : null, wait = cam && !fix && !!navigator.geolocation;
  var bad = 0, made = 0, mem = 0, why = '';
  /* perch 40: a pick of more than one shows "Adding photos 3 of 50" until every file is in the queue */
  var ad = files.length > 1 || (extra && (extra.skipped || extra.over)) ? qAddStart(files.length, pid) : null;
  for(var i = 0; i < files.length; i++){
    if(ad){ ad.at = i; qPaint(); }
    try{
    var f = files[i], blob;
    try{ blob = new Blob([await f.arrayBuffer()], { type: f.type || 'image/jpeg' }); }catch(e){ bad++; why = why || qErrText(e); continue; }"""
src = pl.sub(src, OLD, NEW)

OLD = """    QURL[qSpath(m)] = URL.createObjectURL((await qBlobSafe(m.id)) || blob); made++;
    if(i === 0 || i === files.length - 1){ qRepaint(pid); qPaint(); }
  }
  if(bad) toast(bad === 1 ? 'Couldn’t read that photo from the phone.' : 'Couldn’t read ' + bad + ' photos from the phone.');"""
NEW = """    QURL[qSpath(m)] = URL.createObjectURL((await qBlobSafe(m.id)) || blob); made++;
    if(i === 0 || i === files.length - 1){ qRepaint(pid); qPaint(); }
    }catch(e9){ bad++; why = why || qErrText(e9); }   /* perch 40: one file that fails never stops the rest */
  }
  qAddEnd(ad, { picked: files.length + ((extra && extra.over) || 0) + ((extra && extra.skipped) || 0), added: made, bad: bad, skipped: (extra && extra.skipped) || 0, over: (extra && extra.over) || 0 });
  if(source !== 'camera' || bad) qLog('perch_pick', pid, {   /* a camera photo is logged only when it fails (the quick camera adds one a tap) */ src: source, picked: files.length + ((extra && extra.over) || 0) + ((extra && extra.skipped) || 0), added: made, unread: bad, notPhotos: (extra && extra.skipped) || 0, over: (extra && extra.over) || 0, memOnly: mem, why: why.slice(0, 120) });
  if(bad && !ad) toast(bad === 1 ? 'Couldn’t read that photo from the phone.' : 'Couldn’t read ' + bad + ' photos from the phone.');"""
src = pl.sub(src, OLD, NEW)

OLD = "async function addPhotos(files, source, pk){"
NEW = "async function addPhotos(files, source, pk, extra){"
src = pl.sub(src, OLD, NEW)

# 2. the add state, the log, leaving the page
OLD = "/* the place: asked for when a client page opens and on the camera press; a photo never waits for it."
NEW = r"""/* ---- perch 40: adding photos, seen. QADD is the pick being added (at, n) and, once it is done, what was not added
   (kept until OK). qLog writes one line to audit_events; it never stops anything ---- */
var QADD = null;
function qAddStart(n, pid){ QADD = { n: n, at: 0, pid: pid, on: true }; return QADD; }
function qAddEnd(ad, r){
  if(!ad || QADD !== ad) return;
  var miss = r.bad + r.skipped + r.over;
  if(!miss){ QADD = null; qPaint(); return; }
  QADD = { on: false, pid: ad.pid, r: r }; qPaint();
}
function qAddHtml(){
  var a = QADD; if(!a) return '';
  if(a.on) return '<div class="qrow"><span class="qtx">Adding photos ' + Math.min(a.at + 1, a.n) + ' of ' + a.n + ' · keep Perch open</span></div>';
  var r = a.r, parts = [];
  if(r.bad) parts.push(r.bad + ' could not be read' + (isDesk() ? ' from this computer' : ' from the phone'));
  if(r.skipped) parts.push(r.skipped + (r.skipped === 1 ? ' is not a photo' : ' are not photos'));
  if(r.over) parts.push(r.over + ' over the ' + PICK_MAX + ' a time (add ' + (r.over === 1 ? 'it' : 'them') + ' in a second go)');
  return '<div class="qrow bad"><span class="qtx">Added ' + r.added + ' of ' + r.picked + ' photos. ' + parts.join('; ') + '.</span><button class="qbtn" data-qaddok="1">OK</button></div>';
}
function qLog(type, pid, d){
  try{ var ua = navigator.userAgent || '', br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'other',
    os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'other';
    d = Object.assign({ on: os + ' ' + br, build: String(PERCH_BUILD).split(' · ')[0] }, d || {});
    sb.from('audit_events').insert({ email: myEmail() || null, type: type, project_id: pid || null, detail: JSON.stringify(d).slice(0, 600) }).then(function(){}, function(){});
  }catch(e){}
}
window.addEventListener('beforeunload', function(e){ if(QADD && QADD.on){ e.preventDefault(); e.returnValue = ''; } });

/* the place: asked for when a client page opens and on the camera press; a photo never waits for it."""
src = pl.sub(src, OLD, NEW)

# 3. the strip shows it
OLD = """  var html = '';
  if(on){
    var off = S.offline || navigator.onLine === false;"""
NEW = """  var html = '';
  if(on) html += qAddHtml();   /* perch 40 */
  if(on){
    var off = S.offline || navigator.onLine === false;"""
src = pl.sub(src, OLD, NEW)

OLD = """      if(QAUTH) html += '<p class="qnote">Sign in again to send them.</p>';"""
NEW = """      if(QAUTH) html += '<p class="qnote">Sign in again to send them.</p>';
      /* perch 40: a photo this browser cannot open (an iPhone HEIC photo in Chrome) says what to do */
      var heic = mine.filter(function(m){ return qState(m) === 'bad' && /could not open the photo/i.test(m.err || ''); }).length;
      if(heic) html += '<p class="qnote">' + (heic === 1 ? '1 photo' : heic + ' photos') + ' can’t be opened by this browser (often iPhone HEIC photos). ' + (isDesk() ? 'Add ' + (heic === 1 ? 'it' : 'them') + ' in Safari, or export as JPEG first.' : 'Add ' + (heic === 1 ? 'it' : 'them') + ' from the phone’s camera roll instead.') + '</p>';"""
src = pl.sub(src, OLD, NEW)

OLD = """  var b = e.target && e.target.closest ? e.target.closest('[data-qretry],[data-qsave]') : null; if(!b) return;
  e.preventDefault(); e.stopPropagation();"""
NEW = """  var b = e.target && e.target.closest ? e.target.closest('[data-qretry],[data-qsave],[data-qaddok]') : null; if(!b) return;
  e.preventDefault(); e.stopPropagation();
  if(b.hasAttribute('data-qaddok')){ if(QADD && !QADD.on) QADD = null; return qPaint(); }   /* perch 40 */"""
src = pl.sub(src, OLD, NEW)

# 4. the sender: the copy first, so nothing goes up for a photo this browser cannot open; a give-up is logged
OLD = """  if(!done.orig){ still(); await qUp(op, blob, it.type || blob.type || 'image/jpeg', blob.size); await mark('orig'); }
  if(!done.disp){ var dc = await scale(blob, DISP.max, DISP.q); still(); await qUp(sp, dc, 'image/jpeg'); await mark('disp'); }"""
NEW = """  /* perch 40: the display copy is made first: a photo this browser cannot open stops here, with nothing in storage */
  var dc = done.disp ? null : await scale(blob, DISP.max, DISP.q);
  if(!done.orig){ still(); await qUp(op, blob, it.type || blob.type || 'image/jpeg', blob.size); await mark('orig'); }
  if(!done.disp){ still(); await qUp(sp, dc, 'image/jpeg'); await mark('disp'); }"""
src = pl.sub(src, OLD, NEW)

OLD = """      if(perm) t = Math.max(t, QFAIL);
      var wait = (t <= QBACK.length ? QBACK[t - 1] : QEVERY) * qScale();"""
NEW = """      if(perm) t = Math.max(t, QFAIL);
      if(perm && !pick.hold) qLog('perch_send_fail', pick.pid, { kind: pick.kind, src: pick.source, type: pick.type, err: txt.slice(0, 160) });   /* perch 40 */
      var wait = (t <= QBACK.length ? QBACK[t - 1] : QEVERY) * qScale();"""
src = pl.sub(src, OLD, NEW)

# 5. dropping on the page: 100, and what was left out is said
OLD = """  var f = [].slice.call(e.dataTransfer.files || []).filter(function(x){ return /^image\\//.test(x.type); });
  if(!f.length) return toast('Only photos can be added here.');
  if(f.length > PAGE){ toast('Adding the first ' + PAGE + ' photos. Drop the rest after.'); f = f.slice(0, PAGE); }
  S.shot = null; addPhotos(f, 'library');"""
NEW = """  var all = [].slice.call(e.dataTransfer.files || []), f = all.filter(function(x){ return /^image\\//.test(x.type) || (!x.type && /\\.(jpe?g|png|heic|heif|webp)$/i.test(x.name || '')); });
  if(!f.length) return toast('Only photos can be added here.');
  var over = Math.max(0, f.length - PICK_MAX); if(over) f = f.slice(0, PICK_MAX);   /* perch 40: 100, as the picker */
  S.shot = null; addPhotos(f, 'library', null, { skipped: all.length - f.length - over, over: over });"""
src = pl.sub(src, OLD, NEW)

# 6. the picker: over the cap is said in the strip too
OLD = ("if(f.length > PICK_MAX) toast('Added ' + PICK_MAX + ' photos. ' + (f.length - PICK_MAX) + (f.length - PICK_MAX === 1 ? ' was not added - pick it' : ' were not added - pick them') + ' in a second go.'); "
       "addPhotos(f.slice(0, PICK_MAX), 'library', pk);")
NEW = ("addPhotos(f.slice(0, PICK_MAX), 'library', pk, { over: Math.max(0, f.length - PICK_MAX) });   /* perch 40: the strip says what was over */")
src = pl.sub(src, OLD, NEW)

pl.write_atomic(PATH, src)
b = open(PATH, 'rb').read()
open(PATH, 'wb').write(b.replace(b'\r\n', b'\n'))
for m in ['function qAddHtml()', "qLog('perch_pick'", "qLog('perch_send_fail'", 'perch 40 ·', 'var dc = done.disp ? null']:
    pl.assert_in(PATH, m)
print('perch 40 written')
