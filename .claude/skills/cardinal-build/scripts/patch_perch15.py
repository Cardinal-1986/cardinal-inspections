# patch_perch15.py: perch 15, "never lose a photo".
#   1  every photo goes into a queue on the phone first (IndexedDB "perch-queue"): the original file, who took it (the
#      signed-in email), the source, the time taken, the place, the mark, the shot, a caption and an id made on the
#      phone. It is sent from there: the original to projects/<client>/orig/<id>.<ext>, then the display copy and the
#      tile, then the project_photos row with today's columns. Exactly once: the paths come from the id; a file already
#      there counts once it is checked by name and size; before the row is written the album is asked for one with the
#      same path or the same fingerprint; the item leaves the queue only when its row is there; never under someone
#      else's sign-in (the item stays and the strip says so)
#   2  waiting photos show at once (the client's photos, Updates, Recents) from the copy on the phone, tagged Waiting,
#      in order; the saved one replaces it in one step (no flash, no double); the counts stay right
#   3  tries again after 2 s, 5 s, 15 s, 60 s, then every 2 minutes; at once on 'online', when the tab is shown again
#      and on start; one item at a time per phone, also across tabs (navigator.locks, or a lease kept in the queue)
#   4  a strip on every screen while anything waits: "1 photo waiting", "2 photos waiting · Retry all", "Sending…";
#      after 5 failures "Couldn't send" with Retry and Save to phone (the original); the failure toast is gone
#   5  perch/sw.js (new, scope /perch/): the page network-first with the kept copy when there is no signal, Perch's
#      icons and manifest, the database library and the fonts; never the database, sign-in, storage, live updates or
#      /api. The Cardinal app's /sw.js is not touched. The last client list and Home are kept per person and cleared
#      on sign-out; with no signal Perch opens on them, signed in, with "No signal. You're still signed in. Photos will
#      send when it's back."; a sign-in whose refresh fails with no signal stays signed in; sign-out works offline
#   6  on a phone or an iPad the client page's camera, a client card's camera and the chooser open the camera straight
#      away (no sheet; a From phone button sits by Gallery); the place starts loading when the client page opens and
#      again on the press; a photo never waits for it (it is filled in if it comes within about 20 s)
#   7  gate checks for all of it, among them a field test (no signal, 5 photos through the camera input, closed and
#      opened again, back online: 5 rows, 15 files), a failed insert, two tabs, and a second person signing in
# After the review (same day), each with a gate check that is red without it:
#   A  a send under way when its person signs out stops before its next step (QEPOCH; sign-out waits up to 3 s for it);
#      the sign-in is checked again right before the row is written
#   B  a read of the queue that fails is never taken for an empty queue (no item is taken for sent); the sender tries
#      again by itself
#   C  storage full: the photo kept only in memory is said in the strip (with Save to phone), a toast, and a warning
#      before Perch is closed
#   D  the database library arriving late keeps the page (a client page, an open camera); a camera's or the phone's
#      photos go to the client they were opened for even when the page moved meanwhile
#   E  a photo the database or storage refuses (row rule, 403), or one the phone cannot open, says Couldn't send at once
#      and waits for Retry; the reason is said in plain words
#   F  online but the server not answering: Perch opens on the kept list (and takes up the live one when it answers)
#   G  sw.js: the network gets 3.5 s, and a 5xx answer gives the kept copy
#   look: on a phone the strip is one row with no signal; the open waiting photo keeps up with it (Sending…, Couldn't
#      send yet and why, Saved); queue messages wait until Show a customer is closed; the lists kept for offline use go
#      when the session ended elsewhere; after a row write that timed out the next look waits a minute
# Usage (from the repo root): python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch15.py [base-dir]
#   base-dir (optional) holds the perch 14 originals (index.html, gate_perch1.mjs, cardinal_build_log.md); run against
#   it again, it writes the same bytes. Writes are atomic and LF only. It also writes perch/sw.js (new).
import io, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else None
NBSP, CR = chr(0xA0), chr(13)
U = chr(92) + 'u'   # a JS unicode escape, built so this file never holds one

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_SW = os.path.join(REPO, 'perch', 'sw.js')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(REPO, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp15'
    with io.open(tmp, 'w', encoding='utf-8', newline='') as f:
        f.write(s)
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    return s.replace(a, b)


# ------------------------------------------------------------------------------------------------ index.html
h = load(src(T_HTML, 'index.html'))
nb0 = h.count(NBSP)
assert 'perch 14' in h and 'perch 15' not in h

h = sub(h, "var PERCH_BUILD = 'perch 14 · colours and fixes · 2026-12-05';", "var PERCH_BUILD = 'perch 15 · never lose a photo · 2026-12-05';")
h = sub(h, "var sb = window.PERCH_TEST_CLIENT || window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' } });",
        "/* perch 15: when the database library could not load (no signal and not kept yet) a stand-in answers \"no signal\" to\n"
        "   every read until it loads (sbLoad), so Perch still opens on the list kept from last time */\n"
        "var sb = window.PERCH_TEST_CLIENT || (window.supabase && window.supabase.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' } }) : sbOff());")
h = sub(h, "S.lerr = {}; S.fc = {}; S.fp = null; S.ftotal = 0; S.pbusy = false; S.chatBusy = false;\n",
        "S.lerr = {}; S.fc = {}; S.fp = null; S.ftotal = 0; S.pbusy = false; S.chatBusy = false;\n"
        "/* perch 15: QG when each list was read from the database (a photo that landed after that is still shown from the\n"
        "   queue), and whether Perch opened with no signal on the list kept from last time */\n"
        "S.fcg = {}; S.pgen = null; S.fgen = null; S.sgen = null; S.rgen = null; S.cgen = null; S.offline = false;\n")

# the reads record when they began (QG), so a photo that landed after a read began is still shown from the queue
h = sub(h, "async function loadClients(){\n  var r = await sb.from('projects')", "async function loadClients(){\n  var g0 = QG;\n  var r = await sb.from('projects')")
h = sub(h, "  }catch(e){}\n  try{\n    var a = await sb.from('appointments')", "  }catch(e){}\n  S.cgen = g0;\n  try{\n    var a = await sb.from('appointments')")
h = sub(h, "  rows.forEach(function(r){ r._src = (by && by[r.storage_path]) || r.data || ''; r._thumb = (by && by[thumbOf(r.storage_path)]) || r._src; });\n",
        "  rows.forEach(function(r){ r._src = (by && by[r.storage_path]) || r.data || ''; r._thumb = (by && by[thumbOf(r.storage_path)]) || r._src; });\n"
        "  /* perch 15: a photo just sent from this phone keeps its copy on the phone as its tile for a minute, so it is never\n"
        "     drawn empty while its tile comes down */\n"
        "  rows.forEach(function(r){ if(r.storage_path && QURL[r.storage_path]) r._thumb = QURL[r.storage_path]; });\n")
h = sub(h, ",taken_by,source,stage_mark,shot_key';\n", ",taken_by,source,stage_mark,shot_key,original_path';\n")
h = sub(h, "async function loadPhotos(pid, before){\n  var q = sb.from('project_photos')", "async function loadPhotos(pid, before){\n  var g0 = QG;\n  var q = sb.from('project_photos')")
h = sub(h, "  if(!before){ S.photos = rows; S.total = typeof r.count === 'number' ? r.count : rows.length; }\n",
        "  if(!before){ S.photos = rows; S.total = typeof r.count === 'number' ? r.count : rows.length; S.pgen = g0; }\n")
h = sub(h, "  var m = S.meta[pid] || (S.meta[pid] = { n: 0, today: 0, shots: {} }); m.n = S.total;\n",
        "  var m = S.meta[pid] || (S.meta[pid] = { n: 0, today: 0, shots: {} }); m.n = S.total; if(!before) m.g = g0;\n")
h = sub(h, "async function loadShots(pid){\n  var r = await", "async function loadShots(pid){\n  var g0 = QG;\n  var r = await")
h = sub(h, "  S.shotRows = srows;\n", "  S.shotRows = srows; S.sgen = g0;\n")
h = sub(h, "function shotCount(p){ var need = shotsFor(p), have = (S.meta[p.id] || {}).shots || {}; return { need: need.length, got: need.filter(function(x){ return have[x.key]; }).length }; }",
        "function shotCount(p){ var need = shotsFor(p), have = Object.assign({}, (S.meta[p.id] || {}).shots || {});\n"
        "  qItems(p.id).forEach(function(m){ if(m.shot && !m.gone) have[m.shot] = 1; });   /* perch 15: a shot waiting to send counts */\n"
        "  return { need: need.length, got: need.filter(function(x){ return have[x.key]; }).length }; }")
h = sub(h, "async function loadRecents(){\n  var r = await", "async function loadRecents(){\n  var g0 = QG;\n  var r = await")
h = sub(h, "  S.recents = groups;\n}", "  S.recents = groups; S.rgen = g0;\n}")

h = sub(h, "  tick: svg('<path d=\"m5 12.5 4.5 4.5L19 7.5\"/>')\n};",
        "  tick: svg('<path d=\"m5 12.5 4.5 4.5L19 7.5\"/>'),\n"
        "  retry: svg('<path d=\"M20 11a8 8 0 1 0-2.3 5.7\"/><path d=\"M20 4v7h-7\"/>'),\n"
        "  save: svg('<path d=\"M12 4v11M8 11l4 4 4-4M5 20h14\"/>')\n};")
h = sub(h, "    if(r.error){ m.textContent = 'That email and password did not sign in. Check them and try again.'; return; }",
        "    if(r.error){ m.textContent = sb.off || navigator.onLine === false ? 'No signal. Sign in when the phone is back online.' : 'That email and password did not sign in. Check them and try again.'; return; }")

# counts: a photo waiting to send is counted where the album's own count does not have it yet
h = sub(h, "  bits.push(ICON.img + m.n);", "  bits.push(ICON.img + mN(p.id));")
h = sub(h, "<td class=\"num\">' + (m.n || 0) + '</td>'", "<td class=\"num\">' + mN(p.id) + '</td>'")
h = sub(h, "  if(S.recents == null) return S.lerr.recents ? failHtml('recents', 'Couldn’t load the updates.') : '<div class=\"empty\" style=\"padding:22px 8px\">Loading…</div>';\n"
           "  if(!S.recents.length) return '<div class=\"empty\" style=\"padding:22px 8px\">No photos yet.</div>';\n"
           "  return S.recents.slice(0, n).map(function(g){ var p = byId[g.pid] || {};\n",
        "  /* perch 15: photos waiting to send are among the updates at once */\n"
        "  var rec = recAll(), tail = S.recents != null ? '' : S.lerr.recents ? failHtml('recents', 'Couldn’t load the updates.') : '<div class=\"empty\" style=\"padding:22px 8px\">Loading…</div>';\n"
        "  if(!rec || !rec.length) return tail || '<div class=\"empty\" style=\"padding:22px 8px\">No photos yet.</div>';\n"
        "  return rec.slice(0, n).map(function(g){ var p = byId[g.pid] || {};\n")
h = sub(h, "}).join('') + '</div></section>'; }).join('');\n}\nasync function ensureCovers(){",
        "}).join('') + '</div></section>'; }).join('') + tail;\n}\nasync function ensureCovers(){")
h = sub(h, "'<button class=\"ph\" data-pid=\"' + esc(g.pid) + '\" aria-label=\"Open ' + esc(p.name || 'client') + '\"><img src=\"' + esc(ph._thumb || ph._src) + '\" alt=\"\" loading=\"lazy\"></button>'",
        "'<button class=\"ph\" data-pid=\"' + esc(g.pid) + '\" aria-label=\"Open ' + esc((p.name || 'client') + qAria(ph)) + '\"><img src=\"' + esc(ph._thumb || ph._src) + '\" alt=\"\" loading=\"lazy\">' + qBadge(ph) + '</button>'", 2)
h = sub(h, "function ptot(){ return S.pbusy || S.lerr.photos ? null : S.total; }",
        "function ptot(){ return S.pbusy || S.lerr.photos ? null : S.total + qCount(S.pid, 'all', S.pgen, S.photos); }")
h = sub(h, "var n = k === 'all' ? ptot() : S.fc[k];", "var n = k === 'all' ? ptot() : S.fc[k] == null ? null : S.fc[k] + qCount(S.pid, k, S.fcg[k]);")
h = sub(h, "async function loadCounts(pid){\n  var ids = inspIds()", "async function loadCounts(pid){\n  var g0 = QG, ids = inspIds()")
h = sub(h, "  ks.forEach(function(k, i){ S.fc[k] = out[i]; });", "  ks.forEach(function(k, i){ S.fc[k] = out[i]; S.fcg[k] = g0; });")
h = sub(h, "  var seq = FSEQ, ids = k === 'insp'", "  var g0 = QG, seq = FSEQ, ids = k === 'insp'")
h = sub(h, "  if(!before){ S.fp = rows; S.ftotal = typeof r.count === 'number' ? r.count : rows.length; S.fc[k] = S.ftotal; return; }",
        "  if(!before){ S.fp = rows; S.ftotal = typeof r.count === 'number' ? r.count : rows.length; S.fc[k] = S.ftotal; S.fgen = g0; S.fcg[k] = g0; return; }")
h = sub(h, "  FSEQ++; S.fp = null; S.ftotal = 0; delete S.lerr.filt;", "  FSEQ++; S.fp = null; S.ftotal = 0; S.fgen = null; delete S.lerr.filt;")
h = sub(h, "  if(S.lerr.photos && !S.photos.length) return failHtml('photos', 'Couldn’t load the photos.');\n"
           "  if(S.pbusy && !S.photos.length) return '<div class=\"empty\">Loading the photos…</div>';\n"
           "  if(S.filt !== 'all' && S.fp == null) return S.lerr.filt ? failHtml('filt', 'Couldn’t load the ' + filtWord() + ' photos.') : '<div class=\"empty\">Loading the ' + filtWord() + ' photos…</div>';\n"
           "  var rows = filtered();\n",
        "  /* perch 15: photos waiting to send show even when the album could not be read (no signal) */\n"
        "  if(S.lerr.photos && !S.photos.length) return qWaitHtml() + failHtml('photos', 'Couldn’t load the photos.');\n"
        "  if(S.pbusy && !S.photos.length) return qWaitHtml() + '<div class=\"empty\">Loading the photos…</div>';\n"
        "  if(S.filt !== 'all' && S.fp == null) return qWaitHtml() + (S.lerr.filt ? failHtml('filt', 'Couldn’t load the ' + filtWord() + ' photos.') : '<div class=\"empty\">Loading the ' + filtWord() + ' photos…</div>');\n"
        "  var rows = shownRows();\n")
h = sub(h, "  var left = S.filt === 'all' ? Math.max(0, S.total - S.photos.length) : Math.max(0, S.ftotal - rows.length);",
        "  var left = S.filt === 'all' ? Math.max(0, S.total - S.photos.length) : Math.max(0, S.ftotal - (S.fp || []).length);")
h = sub(h, "esc('Photo' + (sh ? ': ' + sh : '') + ', ' + whoOf(ph) + ', ' + fmtTime(ph.taken_at || ph.created_at))",
        "esc('Photo' + (sh ? ': ' + sh : '') + ', ' + whoOf(ph) + ', ' + fmtTime(ph.taken_at || ph.created_at) + qAria(ph))")
h = sub(h, "(ph.source === 'library' ? '<em>From phone</em>' : '') + (isDesk() ? '<span class=\"hov\">'",
        "(ph.source === 'library' ? '<em>From phone</em>' : '') + qBadge(ph) + (isDesk() ? '<span class=\"hov\">'")
h = sub(h, "'<div class=\"ghead\"><h2>Photos' + (ptot() == null ? '' : ' <span>' + S.total + '</span>') + '</h2><div class=\"gbtns\">' + (noCam() ? '<button id=\"upBtn\">Upload</button>' : '') + '<button data-go=\"gallery\">Gallery ' + '›</button></div></div>'",
        "'<div class=\"ghead\"><h2>Photos' + (ptot() == null ? '' : ' <span>' + ptot() + '</span>') + '</h2><div class=\"gbtns\">' + (noCam() ? '<button id=\"upBtn\">Upload</button>' : '<button id=\"libBtn\">From phone</button>') + '<button data-go=\"gallery\">Gallery ' + '›</button></div></div>'")
h = sub(h, "fact('Photos', S.lerr.photos ? 'Not loaded yet' : S.pbusy ? 'Loading…' : String(S.total))",
        "fact('Photos', S.lerr.photos ? 'Not loaded yet' : S.pbusy ? 'Loading…' : String(ptot()))")
h = sub(h, "S.shotRows.forEach(function(x){ (by[x.shot_key] = by[x.shot_key] || []).push(x); });",
        "shotAll().forEach(function(x){ (by[x.shot_key] = by[x.shot_key] || []).push(x); });", 2)
h = sub(h, "(ptot() == null ? '' : S.total > S.photos.length ? S.photos.length + ' of ' + S.total : S.total + (S.total === 1 ? ' photo' : ' photos'))",
        "galCount()")
h = sub(h, "  var last = S.photos.length ? (S.photos[0].taken_at || S.photos[0].created_at) : '';\n"
           "  var today = S.photos.filter(function(x){ return new Date(x.created_at).toDateString() === td; }).length;\n",
        "  var qd = qShown(S.pid, S.photos, 'all', S.pgen).concat(S.photos);   /* perch 15: photos waiting to send count too */\n"
        "  var last = qd.length ? (qd[0].taken_at || qd[0].created_at) : '';\n"
        "  var today = qd.filter(function(x){ return new Date(x.created_at).toDateString() === td; }).length;\n")
h = sub(h, "  var body = S.recents == null ? (S.lerr.recents ? failHtml('recents', 'Couldn’t load Recents.') : '<div class=\"empty\">Loading…</div>') : !S.recents.length ? '<div class=\"empty\">No photos yet.</div>' :\n"
           "    S.recents.map(function(g){ var p = byId[g.pid] || {};\n",
        "  var rec = recAll(), tail = S.recents != null ? '' : (S.lerr.recents ? failHtml('recents', 'Couldn’t load Recents.') : '<div class=\"empty\">Loading…</div>');\n"
        "  var body = !rec || !rec.length ? (tail || '<div class=\"empty\">No photos yet.</div>') :\n"
        "    rec.map(function(g){ var p = byId[g.pid] || {};\n")
h = sub(h, "'</div></section>'; }).join('');\n  app.innerHTML = '<main class=\"wrap\"><div class=\"top\"><h1>Recents</h1>",
        "'</div></section>'; }).join('') + tail;\n  app.innerHTML = '<main class=\"wrap\"><div class=\"top\"><h1>Recents</h1>")
h = sub(h, "row('Photos', String(S.total))", "row('Photos', String(ptot() != null ? ptot() : S.total))")
h = sub(h, "function renderViewer(id, focusId){\n  var fx = ", "function renderViewer(id, focusId){\n  if(String(id).indexOf('q:') === 0) return qViewer(String(id).slice(2));   /* perch 15: a photo waiting to send */\n  var fx = ")
h = sub(h, "function vPos(ph){ var on = S.filt !== 'all', l = on ? (S.fp || []) : S.photos, i = l.indexOf(ph); return i === -1 ? '' : (i + 1) + ' of ' + (on ? S.ftotal : S.total); }",
        "function vPos(ph){ var on = S.filt !== 'all', l = shownRows(), i = l.indexOf(ph); return i === -1 ? '' : (i + 1) + ' of ' + ((on ? S.ftotal : S.total) + qCount(S.pid, S.filt, on ? S.fgen : S.pgen, on ? S.fp : S.photos)); }")
h = sub(h, "  if(S.gmode !== 'shot') return filtered();", "  if(S.gmode !== 'shot') return shownRows();")
h = sub(h, "  var n = S.gmode === 'shot' ? list.length : S.filt === 'all' ? S.total : S.ftotal;",
        "  var n = S.gmode === 'shot' ? list.length : (S.filt === 'all' ? S.total : S.ftotal) + qCount(S.pid, S.filt, S.filt === 'all' ? S.pgen : S.fgen, S.filt === 'all' ? S.photos : S.fp);")

# ---- the camera block: sha256 stays; whereAmI and the old addPhotos give way to the queue
QMOD = r"""async function sha256(file){
  var buf = await file.arrayBuffer(), h = await crypto.subtle.digest('SHA-256', buf);
  return Array.prototype.map.call(new Uint8Array(h), function(b){ return ('0' + b.toString(16)).slice(-2); }).join('');
}
/* ---- perch 15: never lose a photo -----------------------------------------------------------------------------------
   Every photo goes into a queue on this phone (IndexedDB) before anything is sent: the original file, who took it (the
   signed-in email), the source, when, where, the mark, the shot and an id made here. One item at a time per phone, also
   across tabs (navigator.locks, or a lease kept in the queue), sends the original to projects/<client>/orig/<id>.<ext>,
   then the display copy and the tile, then the project_photos row. The paths come from the id, so a second try writes
   the same files; a file already there counts once it is checked by name and size; before the row is written the album
   is asked for one with the same path or the same fingerprint; an item leaves the queue only when its row is in, and is
   never sent under anyone else's sign-in. Items carry kind 'photo' and needs [] (ids of items that must go first).
   Waiting photos show at once from the copy on the phone, tagged Waiting. QG counts the photos that landed: a list read
   from the database after one landed hides its waiting copy (S.pgen and the others keep QG from when each read began),
   and a copy whose file is in the list read is hidden too */
var QDB = window.PERCH_QUEUE_DB || 'perch-queue';
var QBACK = [2000, 5000, 15000, 60000], QEVERY = 120000, QFAIL = 5;
var QM = {}, QURL = {}, QR = {}, QG = 0, QAS = 0, QBUSY = '', QRUN = null, QAGAIN = false, QT = null, QTAT = 0, QSEQ = 0, QDBP = null, QMEM = null, QCH = null, QSYNC = {}, QAUTH = false, QSIG = '', QONL = false, SBLOADING = false;
/* after the review: QEPOCH moves on at every sign-out (a send under way stops before its next step) and QOUT is set
   while one runs; QPICK is the client (with its mark and shot) a camera or the phone's photos were opened for */
var QEPOCH = 0, QOUT = false, QPICK = null, QTOASTS = [], QTOASTT = null;
var QNET = /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout/i;
/* errors that do not go away by trying again: the database or storage refusing the photo, a file the phone cannot open
   or that is gone. Such a photo says Couldn't send at once and is tried again only when Retry is pressed */
var QPERM = /row-level security|42501|could not open the photo|missing on this phone/i;
function qScale(){ return +window.PERCH_Q_SCALE || 1; }
function qId(){
  try{ if(window.crypto && crypto.randomUUID) return crypto.randomUUID(); }catch(e){}
  var b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  var x = Array.prototype.map.call(b, function(v){ return ('0' + v.toString(16)).slice(-2); }).join('');
  return x.slice(0, 8) + '-' + x.slice(8, 12) + '-' + x.slice(12, 16) + '-' + x.slice(16, 20) + '-' + x.slice(20);
}
var QTAB = qId();
function myEmail(){ return String((S.user && S.user.email) || '').toLowerCase(); }
function qErrText(e){ return String((e && (e.message || e.error_description || e.error)) || e || 'unknown'); }
async function qSha(blob){ try{ return await sha256(blob); }catch(e){ return null; } }

/* the queue's own database: items (what to send), blobs (the original files), meta (the lease). With no IndexedDB the
   queue lives in memory for this tab only. A database that is there but would not open is a failure (false), not
   "no database" (null), so a read of it never comes back empty */
function qMem(){ return QMEM || (QMEM = { items: {}, blobs: {} }); }
function qOpen(){
  if(QDBP) return QDBP;
  var p = QDBP = new Promise(function(res){
    if(!window.indexedDB) return res(null);
    var go = function(v){
      try{
        var rq = v ? indexedDB.open(QDB, v) : indexedDB.open(QDB);
        rq.onupgradeneeded = function(){ var d = rq.result;
          ['items', 'blobs'].forEach(function(n){ if(!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); });
          if(!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'k' }); };
        rq.onsuccess = function(){ var d = rq.result;
          if(!d.objectStoreNames.contains('items') || !d.objectStoreNames.contains('blobs') || !d.objectStoreNames.contains('meta')){ var nv = d.version + 1; d.close(); return v ? res(false) : go(nv); }
          d.onversionchange = function(){ try{ d.close(); }catch(e){} QDBP = null; };
          res(d); };
        rq.onerror = function(){ res(false); };
      }catch(e){ res(false); }
    };
    go(0);
  });
  p.then(function(d){ if(!d && QDBP === p) QDBP = null; });
  return p;
}
function qTx(names, mode, fn){
  return qOpen().then(function(d){
    if(d === false) throw new Error('The queue on this phone could not be opened.');
    if(!d){ var o = {}; fn(null, o); return o.v; }
    return new Promise(function(res, rej){
      var out = {}, t;
      try{ t = d.transaction(names, mode); }catch(e){ QDBP = null; return rej(e); }
      t.oncomplete = function(){ res(out.v); }; t.onerror = function(){ rej(t.error); }; t.onabort = function(){ rej(t.error || new Error('aborted')); };
      try{ fn(t, out); }catch(e){ try{ t.abort(); }catch(e2){} rej(e); }
    });
  });
}
function qClean(it){ var o = {}; Object.keys(it).forEach(function(k){ if(k.charAt(0) !== '_' && k !== 'lg' && k !== 'gone') o[k] = it[k]; }); return o; }
/* after the review: a read that fails is marked (a.failed, holding only what is kept in memory), never taken for an
   empty queue, so nothing waiting is ever taken for sent */
function qsAll(){
  return qTx(['items'], 'readonly', function(t, out){ if(!t) return; var r = t.objectStore('items').getAll(); r.onsuccess = function(){ out.v = r.result || []; }; })
    .then(function(v){ return v || []; }, function(){ var f = []; f.failed = true; return f; })
    .then(function(a){ var m = qMem().items; Object.keys(m).forEach(function(k){ if(!a.some(function(x){ return x.id === k; })) a.push(m[k]); }); return a; });
}
async function qPut(it, blob){
  var rec = qClean(it);
  try{ await qTx(['items', 'blobs'], 'readwrite', function(t){ if(!t) throw new Error('no db'); t.objectStore('items').put(rec); t.objectStore('blobs').put({ id: it.id, orig: blob }); }); return 'db'; }catch(e){}
  try{ var buf = await blob.arrayBuffer(); await qTx(['items', 'blobs'], 'readwrite', function(t){ if(!t) throw new Error('no db'); t.objectStore('items').put(rec); t.objectStore('blobs').put({ id: it.id, buf: buf, type: blob.type }); }); return 'db'; }catch(e2){}
  var m = qMem(); m.items[it.id] = rec; m.blobs[it.id] = blob; return 'mem';
}
/* the original file: null when it is not there; a read that fails throws (it is tried again later) */
async function qBlob(id){
  var m = qMem(); if(m.blobs[id]) return m.blobs[id];
  var v = await qTx(['blobs'], 'readonly', function(t, out){ if(!t) return; var r = t.objectStore('blobs').get(id); r.onsuccess = function(){ out.v = r.result; }; });
  if(v && v.orig) return v.orig;
  if(v && v.buf) return new Blob([v.buf], { type: v.type || 'image/jpeg' });
  return null;
}
async function qBlobSafe(id){ try{ return await qBlob(id); }catch(e){ return null; } }
async function qPatch(id, patch){
  if(QM[id]) Object.assign(QM[id], patch);
  var m = qMem(); if(m.items[id]){ Object.assign(m.items[id], patch); return; }
  try{ await qTx(['items'], 'readwrite', function(t){ if(!t) return; var s = t.objectStore('items'), r = s.get(id); r.onsuccess = function(){ if(r.result) s.put(Object.assign(r.result, patch)); }; }); }catch(e){}
}
async function qDel(id){
  var m = qMem(); delete m.items[id]; delete m.blobs[id];
  try{ await qTx(['items', 'blobs'], 'readwrite', function(t){ if(!t) return; t.objectStore('items').delete(id); t.objectStore('blobs').delete(id); }); }catch(e){}
}
/* one sender per phone: navigator.locks where the browser has it, else a lease in the queue that a sending tab renews */
async function qLease(){
  try{ return await qTx(['meta'], 'readwrite', function(t, out){ if(!t){ out.v = true; return; } var s = t.objectStore('meta'), r = s.get('lease');
    r.onsuccess = function(){ var l = r.result, now = Date.now(); if(l && l.tab !== QTAB && l.until > now){ out.v = false; return; } s.put({ k: 'lease', tab: QTAB, until: now + 30000 }); out.v = true; }; }); }catch(e){ return true; }
}
async function qLeaseEnd(){ try{ await qTx(['meta'], 'readwrite', function(t){ if(!t) return; var s = t.objectStore('meta'), r = s.get('lease'); r.onsuccess = function(){ if(r.result && r.result.tab === QTAB) s.delete('lease'); }; }); }catch(e){} }
async function qWithLock(fn){
  if(navigator.locks && navigator.locks.request) return navigator.locks.request(QDB, { ifAvailable: true }, function(l){ return l ? fn() : 'busy'; });
  if(!(await qLease())) return 'busy';
  var iv = setInterval(qLease, 10000);
  try{ return await fn(); }finally{ clearInterval(iv); qLeaseEnd(); }
}

/* QM mirrors the queue in memory (with _add, the order this tab first saw each item, and lg once it landed) */
function qMirror(v){ var m = QM[v.id]; if(!m) m = QM[v.id] = { _add: ++QAS }; Object.keys(v).forEach(function(k){ m[k] = v[k]; }); return m; }
function qMine(m){ var me = myEmail(); return !!m && !!me && m.kind === 'photo' && String(m.email || '').toLowerCase() === me; }
function qSpath(m){ return 'projects/' + m.pid + '/' + m.id + '.jpg'; }
function qOpath(m){ return 'projects/' + m.pid + '/orig/' + m.id + '.' + (m.ext || 'jpg'); }
async function qLoad(){
  var t0 = QAS, all = await qsAll(), ids = {}, pids = {}, any = false;
  all.forEach(function(v){ ids[v.id] = 1; var nw = !QM[v.id], m = qMirror(v);
    /* after the review: taken for sent by another tab, yet the queue still holds it: it waits again */
    if(m._lgx){ delete m.lg; delete m._lgx; nw = true; }
    if(nw && qMine(m)){ pids[m.pid] = 1; any = true; } });
  /* gone from the queue and not sent here: another tab of this phone sent it. Only after a read that worked: a read that
     failed changes nothing on the screen and is tried again */
  if(all.failed) qLater(10000 * qScale());
  else Object.keys(QM).forEach(function(k){ var m = QM[k]; if(ids[k] || m.lg || m.gone || m._add > t0) return;
    m.lg = ++QG; m._lgx = 1; if(qMine(m)){ pids[m.pid] = 1; any = true; qSync(m.pid); } });
  var ks = Object.keys(QM);
  for(var i = 0; i < ks.length; i++){ var m = QM[ks[i]]; if(qMine(m) && !m.lg && !m.gone && !QURL[qSpath(m)]){ var b = await qBlobSafe(m.id); if(b){ QURL[qSpath(m)] = URL.createObjectURL(b); any = true; pids[m.pid] = 1; } } }
  if(any) qRepaint(S.pid && pids[S.pid] ? S.pid : null);
  qPaint(); qBadges();
}

/* a photo from the camera or the phone's library: into the queue first, shown at once, then sent */
async function addPhotos(files, source, pk){
  /* after the review: the client (with its mark and shot) is the one the camera or the phone's photos were opened for,
     even when the page changed while they were open */
  pk = pk && pk.pid ? pk : { pid: S.pid, mark: MARKS[S.filt] ? S.filt : null, shot: S.shot };
  var pid = pk.pid; if(!pid || !files.length || !S.user) return;
  var email = myEmail(), by = (S.user && S.user.email) || null, name = by ? by.split('@')[0] : null;
  var mark = pk.mark || null, shot = pk.shot || null; S.shot = null;
  var cam = source === 'camera', fix = cam ? geoFresh() : null, wait = cam && !fix && !!navigator.geolocation;
  var bad = 0, made = 0, mem = 0;
  for(var i = 0; i < files.length; i++){
    var f = files[i], blob;
    try{ blob = new Blob([await f.arrayBuffer()], { type: f.type || 'image/jpeg' }); }catch(e){ bad++; continue; }
    var now = Date.now(), at = new Date(now).toISOString();
    var ext = (String(f.name || '').match(/\.([a-z0-9]{2,5})$/i) || [0, 'jpg'])[1].toLowerCase();
    var it = { id: qId(), kind: 'photo', needs: [], seq: now * 100 + (QSEQ++ % 100), at: at, email: email, by: by, name: name, pid: pid, source: source,
      taken_at: cam ? at : null, place: fix, placeBy: wait ? now + placeMs() : 0, mark: mark, shot: shot, caption: null, type: blob.type, ext: ext,
      sha: await qSha(blob), tries: 0, err: '', next: 0, done: {} };
    var where = await qPut(it, blob);
    /* after the review: the phone's storage is full and the photo is only in memory: the strip says so until it is sent */
    var m = qMirror(it); if(where === 'mem'){ m._mem = 1; mem++; }
    QURL[qSpath(m)] = URL.createObjectURL((await qBlobSafe(m.id)) || blob); made++;
    if(i === 0 || i === files.length - 1){ qRepaint(pid); qPaint(); }
  }
  if(bad) toast(bad === 1 ? 'Couldn’t read that photo from the phone.' : 'Couldn’t read ' + bad + ' photos from the phone.');
  else if(mem) toast('This phone’s storage is full. Keep Perch open until ' + (mem === 1 ? 'the photo sends' : 'the photos send') + ', or save ' + (mem === 1 ? 'it' : 'them') + ' to the phone.');
  if(!made) return;
  if(wait) geoWarm();
  try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){}); }catch(e){}
  qPost(); qRepaint(pid); qPaint(); qBadges(); qKick();
}

/* the place: asked for when a client page opens and on the camera press; a photo never waits for it. A photo taken
   without one gets it if it comes within about 20 s (PERCH_PLACE_MS), and goes without it after that */
var GEO = { fix: null, at: 0 };
function placeMs(){ return +window.PERCH_PLACE_MS || 20000; }
function geoFresh(){ return GEO.fix && Date.now() - GEO.at <= 30000 ? GEO.fix : null; }
function geoWarm(){
  if(!navigator.geolocation) return;
  var t0 = QAS;
  try{ navigator.geolocation.getCurrentPosition(function(g){ GEO.fix = { lat: g.coords.latitude, lng: g.coords.longitude, acc: g.coords.accuracy }; GEO.at = Math.min(Date.now(), g.timestamp || Date.now()); geoFill(GEO.fix, t0); },
    function(){ geoFill(null, t0); }, { enableHighAccuracy: true, timeout: placeMs(), maximumAge: 30000 }); }catch(e){}
}
function geoFill(fix, t0){
  var now = Date.now(), ps = [];
  Object.keys(QM).forEach(function(k){ var m = QM[k]; if(!qMine(m) || m.lg || m.gone || !m.placeBy) return;
    if(fix && !m.place && now <= m.placeBy) ps.push(qPatch(k, { place: fix, placeBy: 0 }));
    else if(!fix && m._add <= t0) ps.push(qPatch(k, { placeBy: 0 })); });
  if(ps.length) Promise.all(ps).then(function(){ qPost(); qKick(); });
}

/* the sender */
function qLater(ms){
  ms = Math.max(0, ms); var at = Date.now() + ms;
  if(QT && QTAT <= at) return;
  clearTimeout(QT); QTAT = at; QT = setTimeout(function(){ QT = null; QTAT = 0; qDrain(); }, ms);
}
function qKick(){ qLater(0); }
function qDrain(){
  if(!S.user || QOUT || sb.off || navigator.onLine === false) return Promise.resolve();
  if(QRUN){ QAGAIN = true; return QRUN; }
  var p = QRUN = (async function(){
    do{ QAGAIN = false; var r = await qWithLock(qLoop).catch(function(){ return 'err'; }); if(r === 'busy'){ QAGAIN = false; qLater(4000 * qScale()); } }while(QAGAIN);
  })();
  p.then(function(){ if(QRUN === p) QRUN = null; }, function(){ if(QRUN === p) QRUN = null; });
  return p;
}
function qWhen(m){ if(m.hold) return Infinity; return Math.max(m.next || 0, m.source === 'camera' && !m.place && m.placeBy ? m.placeBy : 0); }
async function qWho(){
  try{ var s = await withTimeout(sb.auth.getSession(), 4000);
    if(!s || s.error) return null;
    var u = s.data && s.data.session && s.data.session.user;
    return u ? String(u.email || '').toLowerCase() : '';
  }catch(e){ return null; }
}
async function qLoop(){
  var me = myEmail(), ep = QEPOCH, landed = 0;
  for(;;){
    if(!S.user || QOUT || ep !== QEPOCH || myEmail() !== me || navigator.onLine === false) break;
    var all = await qsAll(), ids = {};
    all.forEach(function(v){ ids[v.id] = 1; var m = qMirror(v); if(m._lgx){ delete m.lg; delete m._lgx; } });
    var mine = all.filter(function(v){ return v.kind === 'photo' && String(v.email || '').toLowerCase() === me; }).sort(function(a, b){ return a.seq - b.seq; });
    var now = Date.now(), pick = null, soon = Infinity;
    mine.forEach(function(v){ if(pick) return; var m = QM[v.id]; if(m.lg || m.gone) return;
      /* an item that waits on another goes after it (after a failed read nobody can say, so it waits) */
      if((v.needs || []).length && (all.failed || v.needs.some(function(n){ return ids[n]; }))) return;
      var w = qWhen(m); if(w <= now) pick = m; else soon = Math.min(soon, w); });
    /* after the review: a read of the queue that failed is tried again soon, so nothing stalls until the next event */
    if(!pick){ if(all.failed) soon = Math.min(soon, now + 10000 * qScale()); if(soon < Infinity) qLater(soon - now); break; }
    var who = await qWho();
    if(who === null){ qLater(5000 * qScale()); break; }
    if(who !== me){ QAUTH = true; qPaint(); break; }   /* signed in as someone else: the photo stays, the strip says so */
    QAUTH = false;
    QBUSY = pick.id; qBadges(); qPaint();
    try{
      var how = await qSend(pick, ep);
      QBUSY = '';
      await qDone(pick, how);
      if(how !== 'dupe') landed++;
    }catch(e){
      QBUSY = '';
      /* after the review: signed out (or someone else signed in) while it was being sent: not a failed try; it waits for
         the person who took it */
      if(e && e.qpause){ qBadges(); qPaint(); break; }
      var t = (pick.tries || 0) + 1, txt = qErrText(e), net = QNET.test(txt) || navigator.onLine === false, perm = !net && QPERM.test(txt);
      if(perm) t = Math.max(t, QFAIL);
      var wait = (t <= QBACK.length ? QBACK[t - 1] : QEVERY) * qScale();
      /* a row write that was still going when Perch stopped waiting may yet land: the next look is a minute later */
      if(e && e.qslow) wait = Math.max(wait, 60000 * qScale());
      await qPatch(pick.id, { tries: t, err: txt.slice(0, 200), next: Date.now() + wait, hold: perm ? 1 : 0 });
      qPost(); qBadges(); qPaint();
      if(net){ qLater(wait); break; }
    }
  }
  QBUSY = ''; qBadges(); qPaint();
  if(landed && !scOpen()) toast(landed === 1 ? 'Saved 1 photo.' : 'Saved ' + landed + ' photos.');
  return 'ok';
}
/* one photo: 'done' (its row is there), 'dupe' (the same photo is already saved for this client) or 'new' */
async function qSend(it, ep){
  var st = sb.storage.from('photos'), pid = it.pid, sp = qSpath(it), op = qOpath(it), tp = thumbOf(sp), me = String(it.email || '').toLowerCase();
  /* after the review: before every step the sender checks that the person who took the photo is still the one signed in
     here. A sign-out (QEPOCH moves on) or another person stops it before its next step, so no file and no row ever goes
     up under anyone else's sign-in, or under none */
  var still = function(){ if(QOUT || ep !== QEPOCH || !S.user || myEmail() !== me){ var x = new Error('signed out while sending'); x.qpause = true; throw x; } };
  var chk = async function(){
    if(await qHas(pid, 'storage_path', sp)) return 'done';
    if(!it.sha) return (await qHas(pid, 'original_path', op)) ? 'done' : '';
    if(!(await qHas(pid, 'original_sha256', it.sha))) return '';
    return (await qHas(pid, 'original_path', op)) ? 'done' : 'dupe';
  };
  still();
  var c = await chk(); if(c) return c;
  var blob = await qBlob(it.id); if(!blob) throw new Error('The photo file is missing on this phone.');
  var done = Object.assign({}, it.done || {});
  var mark = async function(k){ done[k] = 1; await qPatch(it.id, { done: Object.assign({}, done) }); };
  if(!done.orig){ still(); await qUp(op, blob, it.type || blob.type || 'image/jpeg', blob.size); await mark('orig'); }
  if(!done.disp){ var dc = await scale(blob, DISP.max, DISP.q); still(); await qUp(sp, dc, 'image/jpeg'); await mark('disp'); }
  if(!done.tile){ try{ var tc = await scale(blob, TILE.max, TILE.q); still(); await qUp(tp, tc, 'image/jpeg'); }catch(e){ if((e && e.qpause) || QNET.test(qErrText(e))) throw e; } await mark('tile'); }
  still();
  c = await chk(); if(c) return c;
  var who = await qWho(); still();
  if(who === null) throw new Error('timeout: the sign-in could not be checked');
  if(who !== me){ var x2 = new Error('someone else is signed in'); x2.qpause = true; throw x2; }
  var row = { project_id: pid, data: st.getPublicUrl(sp).data.publicUrl, storage_path: sp, created_by: it.by, taken_at: it.taken_at, taken_by: it.name, source: it.source,
    original_path: op, original_sha256: it.sha, lat: it.place ? it.place.lat : null, lng: it.place ? it.place.lng : null, place_accuracy_m: it.place ? it.place.acc : null };
  if(it.mark) row.stage_mark = it.mark;
  if(it.shot) row.shot_key = it.shot;
  var ins;
  try{ ins = await withTimeout(sb.from('project_photos').insert(row), 30000 * qScale()); }catch(e){ ins = { error: e }; }
  if(ins && ins.error){
    /* the answer may have been lost after the row was written: look before trying again */
    try{ if((await qHas(pid, 'storage_path', sp)) || (await qHas(pid, 'original_path', op))) return 'done'; }catch(e2){}
    /* still going when Perch stopped waiting: it may yet be written, so the next try waits (qLoop) */
    if(qErrText(ins.error) === 'timeout'){ try{ ins.error.qslow = true; }catch(e3){} }
    throw ins.error;
  }
  return 'new';
}
async function qHas(pid, col, val){
  var r = await withTimeout(sb.from('project_photos').select('id', { count: 'exact', head: true }).eq('project_id', pid).eq(col, val), 20000);
  if(r && r.error) throw r.error;
  return !!(r && r.count);
}
async function qUp(path, blob, type, size){
  var r;
  try{ r = await withTimeout(sb.storage.from('photos').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false }), 180000); }catch(e){ r = { error: e }; }
  if(!r || !r.error) return;
  var e = r.error, txt = qErrText(e) + ' ' + String(e.statusCode || e.status || '');
  if(/409|already exists|duplicate/i.test(txt) && await qListed(path, size)) return;   /* sent before, its answer lost */
  throw e;
}
async function qListed(path, size){
  var i = path.lastIndexOf('/'), dir = path.slice(0, i), name = path.slice(i + 1);
  try{ var r = await withTimeout(sb.storage.from('photos').list(dir, { search: name, limit: 10 }), 20000);
    if(!r || r.error || !Array.isArray(r.data)) return false;
    return r.data.some(function(o){ return o && o.name === name && (size == null || !o.metadata || o.metadata.size == null || +o.metadata.size === size); });
  }catch(e){ return false; }
}
async function qDone(m, how){
  m.lg = ++QG;
  if(how === 'dupe') m.gone = true;
  else if(m.mark === 'after' || (m.shot && /\.finished/.test(m.shot))){ var mm = S.meta[m.pid] || (S.meta[m.pid] = { n: 0, today: 0, shots: {} }); mm.after = true; }
  qBadges(); qPaint();
  var sp = qSpath(m);
  if(how === 'dupe'){
    qRepaint(m.pid);
    if(m.done && (m.done.orig || m.done.disp || m.done.tile)){ try{ sb.storage.from('photos').remove([qOpath(m), sp, thumbOf(sp)]); }catch(e){} }
    qToast('That photo was already saved for this client.');
  }
  /* the copy on the phone stays the tile for a minute, then is let go */
  setTimeout(function(){ var u = QURL[sp]; if(!u) return; delete QURL[sp];
    [S.photos, S.fp || [], S.shotRows].concat((S.recents || []).map(function(g){ return g.rows; })).forEach(function(l){ l.forEach(function(x){ if(x._thumb === u) x._thumb = x._src; }); });
    try{ URL.revokeObjectURL(u); }catch(e){} }, 60000);
  await qDel(m.id); qPost(); qSync(m.pid);
}
/* after a photo lands its client's lists are read again, and its waiting copy gives way in the same paint */
function qSync(pid){ clearTimeout(QSYNC[pid]); QSYNC[pid] = setTimeout(function(){ delete QSYNC[pid]; qSyncNow(pid); }, 250); }
async function qSyncNow(pid){
  if(S.pid === pid){
    try{ await withTimeout(loadPhotos(pid)); if(S.pid === pid){ LSEQ.photos = (LSEQ.photos || 0) + 1; delete S.lerr.photos; S.pbusy = false; } }catch(e){}
    try{ await loadShots(pid); }catch(e){}
    try{ await loadCounts(pid); }catch(e){}
    if(S.pid === pid && S.filt !== 'all'){ FSEQ++; try{ await withTimeout(loadFilt(pid, S.filt)); }catch(e){} }
    if(S.pid === pid) qRepaint(pid);
  }
  try{ await withTimeout(loadRecents()); delete S.lerr.recents; LSEQ.recents = (LSEQ.recents || 0) + 1;
    var u = document.getElementById('hupd'); if(u && S.view === 'home') u.innerHTML = updatesHtml(5);
    if(S.view === 'recents' && document.getElementById('rec')){ var y = window.scrollY; renderRecents(); window.scrollTo(0, y); } }catch(e){}
}

/* what is shown: the album's rows and, before them, this person's photos waiting to send (or landed after the list was
   read), each once */
function qHidden(m, gen){ return !!m.gone || (!!m.lg && gen != null && gen >= m.lg); }
function qItems(pid){ return Object.keys(QM).map(function(k){ return QM[k]; }).filter(function(m){ return qMine(m) && m.pid === pid; }); }
function qHave(base){ var h = {}; (base || []).forEach(function(x){ if(x.storage_path) h[x.storage_path] = 1; if(x.original_path) h[x.original_path] = 1; }); return h; }
function qMatch(m, k){ return !k || k === 'all' || (k !== 'insp' && m.mark === k); }
function qShown(pid, base, k, gen){
  if(!pid) return [];
  var have = qHave(base);
  return qItems(pid).filter(function(m){ return qMatch(m, k) && !qHidden(m, gen) && !have[qSpath(m)] && !have[qOpath(m)]; })
    .sort(function(a, b){ return b.seq - a.seq; }).map(qRow);
}
function qCount(pid, k, gen, base){ return qShown(pid, base, k, gen).length; }
function mN(id){ var m = S.meta[id] || {}; return (m.n || 0) + qCount(id, 'all', m.g != null ? m.g : S.cgen); }
function shownRows(){
  var base = filtered();
  if(S.filt === 'insp') return base;
  var on = S.filt !== 'all', q = qShown(S.pid, base, S.filt, on ? S.fgen : S.pgen);
  if(!q.length) return base;
  return q.concat(base).map(function(x, i){ return [x, i]; }).sort(function(a, b){ var x = a[0].created_at, y = b[0].created_at; return x === y ? a[1] - b[1] : (x < y ? 1 : -1); }).map(function(p){ return p[0]; });
}
function shotAll(){ var q = qShown(S.pid, S.shotRows, 'all', S.sgen).filter(function(r){ return !!r.shot_key; }); return q.length ? q.concat(S.shotRows) : S.shotRows; }
function galCount(){ var t = ptot(); if(t == null) return ''; var shown = S.photos.length + (t - S.total); return t > shown ? shown + ' of ' + t : t + (t === 1 ? ' photo' : ' photos'); }
function qWaitHtml(){
  var rows = qShown(S.pid, null, S.filt, null).filter(function(r){ var m = QM[r._q]; return m && !m.lg; });
  if(!rows.length) return '';
  return '<p class="day">Waiting to send · ' + rows.length + (rows.length === 1 ? ' photo' : ' photos') + '</p><div class="grid">' + rows.map(tile).join('') + '</div>';
}
function recAll(){
  var base = S.recents || [], have = {}, q = [];
  base.forEach(function(g){ g.rows.forEach(function(x){ if(x.storage_path) have[x.storage_path] = 1; if(x.original_path) have[x.original_path] = 1; }); });
  Object.keys(QM).forEach(function(k){ var m = QM[k]; if(!qMine(m) || !S.evidence[m.pid] || qHidden(m, S.rgen) || have[qSpath(m)] || have[qOpath(m)]) return; q.push(qRow(m)); });
  if(!q.length) return S.recents;
  var rows = []; base.forEach(function(g){ rows = rows.concat(g.rows); });
  rows = q.concat(rows).sort(function(a, b){ return a.created_at === b.created_at ? 0 : (a.created_at < b.created_at ? 1 : -1); });
  var groups = [], by = {};
  rows.forEach(function(x){ var k = x.project_id + '|' + whoOf(x) + '|' + new Date(x.created_at).toDateString();
    if(!by[k]){ by[k] = { pid: x.project_id, who: whoOf(x), at: x.created_at, rows: [] }; groups.push(by[k]); } by[k].rows.push(x); });
  return groups;
}
function qRow(m){
  var sp = qSpath(m), r = QR[m.id] || (QR[m.id] = {});
  r.id = 'q:' + m.id; r._q = m.id; r.project_id = m.pid; r.storage_path = sp; r.original_path = qOpath(m); r.created_by = m.by; r.created_at = m.at;
  r.taken_at = m.taken_at; r.taken_by = m.name; r.source = m.source; r.stage_mark = m.mark || null; r.shot_key = m.shot || null; r.caption = null;
  r.lat = m.place ? m.place.lat : null; r.lng = m.place ? m.place.lng : null; r.place_accuracy_m = m.place ? m.place.acc : null;
  r._src = r._thumb = QURL[sp] || '';
  return r;
}
function qState(m){ return QBUSY === m.id ? 'busy' : (m.tries || 0) >= QFAIL ? 'bad' : 'wait'; }
function qWord(m){ var s = qState(m); return s === 'busy' ? 'Sending…' : s === 'bad' ? 'Couldn’t send' : 'Waiting'; }
function qBadge(ph){ var m = ph && ph._q ? QM[ph._q] : null; if(!m || m.lg || m.gone) return ''; return '<span class="qb' + (qState(m) === 'bad' ? ' bad' : '') + '" data-q="' + esc(m.id) + '">' + qWord(m) + '</span>'; }
function qAria(ph){ var m = ph && ph._q ? QM[ph._q] : null; return !m || m.lg || m.gone ? '' : ', ' + qWord(m).toLowerCase(); }
var QARIA = /, (waiting|sending…|couldn’t send)$/;
function qBadges(){
  [].forEach.call(document.querySelectorAll('.qb[data-q]'), function(b){
    var m = QM[b.getAttribute('data-q')], ph = b.parentNode, al = ph && ph.getAttribute ? String(ph.getAttribute('aria-label') || '').replace(QARIA, '') : null;
    if(!m || m.lg || m.gone){ b.remove(); if(al != null) ph.setAttribute('aria-label', al); return; }
    var w = qWord(m); if(b.textContent !== w) b.textContent = w; b.classList.toggle('bad', qState(m) === 'bad');
    if(al != null && ph.getAttribute('aria-label') !== al + ', ' + w.toLowerCase()) ph.setAttribute('aria-label', al + ', ' + w.toLowerCase()); });
  qViewerSync();
}
/* after the review: a waiting photo opened full screen keeps up with it (Sending…, Couldn't send yet and why, Saved),
   written only when it changed. The reason is said in plain words, never the server's own text */
function qWhy(e){
  e = String(e || '');
  if(QNET.test(e)) return 'no signal';
  if(/row-level security|42501|permission|not allowed|unauthori[sz]ed|forbidden|403/i.test(e)) return 'Cardinal refused this photo. Tell the office';
  if(/could not open the photo|could not make the copy|missing on this phone/i.test(e)) return 'this phone could not open the photo';
  return 'Cardinal’s server had a problem';
}
function qVText(m){
  var st = m.gone ? 'dupe' : m.lg ? 'done' : qState(m);
  return { st: st, label: st === 'done' || st === 'dupe' ? 'Photo saved' : 'Photo waiting to send',
    head: st === 'busy' ? 'Sending…' : st === 'bad' ? 'Couldn’t send yet' : st === 'done' ? 'Saved' : st === 'dupe' ? 'Already saved' : 'Waiting to send',
    cap: st === 'done' ? 'It reached Cardinal.' : st === 'dupe' ? 'That photo was already saved for this client.' : 'Kept on this phone until it reaches Cardinal.' + (st === 'bad' && m.err ? ' Last try: ' + qWhy(m.err) + '.' : '') };
}
function qVActs(id, st){ if(st === 'dupe') return ''; return (st === 'done' ? '' :'<button class="vact" data-qretry="' + esc(id) + '">' + ICON.retry + 'Retry</button>') + '<button class="vact" data-qsave="' + esc(id) + '">' + ICON.save + 'Save to phone</button>'; }
function qViewerSync(){
  var v = document.getElementById('viewer'), ph = v ? String(v.dataset.ph || '') : '';
  if(ph.indexOf('q:') !== 0) return;
  var m = QM[ph.slice(2)]; if(!m) return;
  var t = qVText(m), h = v.querySelector('.shead b'), c = v.querySelector('.cap'), a = v.querySelector('.vacts');
  if(v.getAttribute('aria-label') !== t.label) v.setAttribute('aria-label', t.label);
  if(h && h.textContent !== t.head) h.textContent = t.head;
  if(c && c.textContent !== t.cap) c.textContent = t.cap;
  if(a && a.getAttribute('data-st') !== t.st){ var f = a.contains(document.activeElement); a.setAttribute('data-st', t.st); a.innerHTML = qVActs(m.id, t.st);
    if(f){ var b = a.querySelector('button') || document.getElementById('vClose'); if(b) try{ b.focus(); }catch(e){} } }
}
/* the page under the strip is drawn again where a waiting photo shows (never while Show a customer is open) */
function qRepaint(pid){
  if(!S.user || !S.clients.length || scOpen() || document.querySelector('#app .signin')) return;
  var v = S.view;
  if((v === 'profile' || v === 'gallery') && S.pid && (pid == null || pid === S.pid) && document.getElementById('gal')){
    var ae = document.activeElement && document.activeElement.id; profilePaint();
    if(ae){ var n = document.getElementById(ae); if(n && n !== document.activeElement) try{ n.focus(); }catch(e){} } return; }
  if(v === 'home'){ var u = document.getElementById('hupd'); if(u) u.innerHTML = updatesHtml(5); return; }
  if(v === 'recents' && document.getElementById('rec')){ var y = window.scrollY; renderRecents(); window.scrollTo(0, y); return; }
  if(v === 'list'){ var r = document.getElementById('rows'); if(r) r.innerHTML = rowsHtml(); }
}

/* 4. the strip, on every screen while anything waits: "1 photo waiting", "2 photos waiting · Retry all", "Sending…",
   and after 5 failed tries "Couldn't send" with Retry and Save to phone. With no signal a line says so */
function qPaint(){
  var el = document.getElementById('qstrip'), on = !!S.user && !document.querySelector('#app .signin');
  var me = myEmail(), mine = [], others = {};
  if(on) Object.keys(QM).forEach(function(k){ var m = QM[k]; if(m.kind !== 'photo' || m.lg || m.gone) return; var e = String(m.email || '').toLowerCase(); if(e === me) mine.push(m); else others[e] = (others[e] || 0) + 1; });
  var html = '';
  if(on){
    var off = S.offline || navigator.onLine === false;
    var n = mine.length, bad = mine.filter(function(m){ return qState(m) === 'bad'; }).length, busy = mine.some(function(m){ return QBUSY === m.id; }), rest = n - bad;
    var mem = mine.filter(function(m){ return m._mem; }).length, plain = n && !bad && !busy;
    /* after the review: on a phone the strip is one row. With no signal and photos waiting the waiting row says it
       itself ("No signal · 2 photos waiting"); with nothing waiting the line is short. Wider screens keep the whole line */
    if(off) html += '<p class="qnet' + (plain ? ' qn-row' : '') + '"><span class="qn-long">No signal. You’re still signed in. Photos will send when it’s back.</span><span class="qn-short">No signal. You’re still signed in.</span></p>';
    if(n){
      if(bad) html += '<div class="qrow bad"><span class="qtx">Couldn’t send ' + bad + (bad === 1 ? ' photo' : ' photos') + (rest ? ' · ' + rest + ' waiting' : '') + '</span><button class="qbtn" data-qretry="bad">Retry</button><button class="qbtn" data-qsave="bad">Save to phone</button></div>';
      else if(busy) html += '<div class="qrow"><span class="qtx">Sending…' + (n > 1 ? ' · ' + (n - 1) + ' more waiting' : '') + '</span></div>';
      else html += '<div class="qrow"><span class="qtx">' + (off ? '<span class="qoff">No signal · </span>' : '') + (n === 1 ? '1 photo waiting' : n + ' photos waiting') + '</span>' + (n >= 2 && !QAUTH ? '<span class="qdot" aria-hidden="true">·</span><button class="qbtn" data-qretry="all">Retry all</button>' : '') + '</div>';
      /* after the review: the phone's storage is full and a photo is only in memory: said until it is sent */
      if(mem) html += '<div class="qrow bad"><span class="qtx">Phone storage is full: ' + (mem === 1 ? '1 photo is' : mem + ' photos are') + ' kept only while Perch is open.</span><button class="qbtn" data-qsave="mem">Save to phone</button></div>';
      if(QAUTH) html += '<p class="qnote">Sign in again to send them.</p>';
    }
    Object.keys(others).forEach(function(e){ var c = others[e], nm = e.split('@')[0]; nm = nm.charAt(0).toUpperCase() + nm.slice(1);
      html += '<p class="qnote">' + c + (c === 1 ? ' photo waits for ' : ' photos wait for ') + esc(nm || 'someone') + ' to sign in.</p>'; });
  }
  if(!html){ if(el) el.remove(); document.body.classList.remove('has-q'); document.body.style.removeProperty('--qh'); QSIG = ''; return; }
  if(!el){ el = document.createElement('div'); el.id = 'qstrip'; el.className = 'qstrip'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); QSIG = ''; }
  if(QSIG !== html){ QSIG = html; el.innerHTML = html; }
  qPlace(el);
}
/* above the bottom bar where there is one, else at the foot; --qh gives the page room under it. Written only when it
   changed, since every page change asks */
function qPlace(el){
  var tb = document.querySelector('.tabbar'), hh = tb && tb.offsetHeight ? tb.offsetHeight : 0, b = hh + 'px', bs = document.body.style;
  if(el.style.bottom !== b) el.style.bottom = b;
  if(el.classList.contains('low') === !!hh) el.classList.toggle('low', !hh);
  var qh = el.offsetHeight + 'px'; if(bs.getPropertyValue('--qh') !== qh) bs.setProperty('--qh', qh);
  if(!document.body.classList.contains('has-q')) document.body.classList.add('has-q');
}
document.addEventListener('click', function(e){
  var b = e.target && e.target.closest ? e.target.closest('[data-qretry],[data-qsave]') : null; if(!b) return;
  e.preventDefault(); e.stopPropagation();
  if(b.hasAttribute('data-qsave')) return qSave(b.getAttribute('data-qsave'));
  if(b.closest('#viewer')) closeViewer();
  qRetry(b.getAttribute('data-qretry'));
}, true);
function qRetry(which, quiet){
  var ps = [];
  Object.keys(QM).forEach(function(k){ var m = QM[k]; if(!qMine(m) || m.lg || m.gone) return;
    if(which !== 'all' && which !== 'bad' && which !== k) return;
    if(which === 'bad' && qState(m) !== 'bad') return;
    /* a press of Retry also lifts the hold on a photo that was refused (a quiet retry, on coming back, does not) */
    var p = { next: 0 }; if(!quiet){ if((m.tries || 0) >= QFAIL) p.tries = QFAIL - 1; p.hold = 0; }
    ps.push(qPatch(k, p)); });
  QAUTH = false;
  if(!quiet && (S.offline || navigator.onLine === false)) toast('No signal yet. They’ll send when it’s back.');
  return Promise.all(ps).then(function(){ qPost(); qPaint(); qBadges(); qKick(); });
}
/* Save to phone: the original file, as it was taken */
async function qSave(which){
  var list = Object.keys(QM).map(function(k){ return QM[k]; }).filter(function(m){ return qMine(m) && !m.gone && (which === 'bad' ? !m.lg && qState(m) === 'bad' : which === 'mem' ? !m.lg && !!m._mem : which === 'all' ? !m.lg : m.id === which); });
  var files = [];
  for(var i = 0; i < list.length; i++){ var m = list[i], b = await qBlobSafe(m.id);
    if(!b && QURL[qSpath(m)]){ try{ b = await (await fetch(QURL[qSpath(m)])).blob(); }catch(e){} }
    if(b) files.push(new File([b], 'perch-photo-' + String(m.at || '').slice(0, 10) + '-' + String(m.id).slice(0, 8) + '.' + (m.ext || 'jpg'), { type: b.type || m.type || 'image/jpeg' })); }
  if(!files.length) return toast('Nothing to save.');
  var coarse = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  if(coarse && navigator.canShare && navigator.share){ try{ if(navigator.canShare({ files: files })){ await navigator.share({ files: files }); return; } }catch(e){ if(e && e.name === 'AbortError') return; } }
  files.forEach(function(f){ var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function(){ try{ URL.revokeObjectURL(a.href); }catch(e){} a.remove(); }, 60000); });
  toast(files.length === 1 ? 'Saved to this phone.' : 'Saved ' + files.length + ' photos to this phone.');
}
/* the tabs of this phone tell each other when the queue changed */
try{ QCH = new BroadcastChannel(QDB); QCH.onmessage = function(){ qLoad().then(qKick, function(){}); }; }catch(e){}
function qPost(){ try{ if(QCH) QCH.postMessage('changed'); }catch(e){} }
/* after the review: a queue message never shows over Show a customer (a customer may be looking); it waits until the
   sheet is closed */
function qToast(t){
  if(!scOpen()) return toast(t);
  QTOASTS.push(t); if(QTOASTT) return;
  QTOASTT = setInterval(function(){ if(scOpen()) return; clearInterval(QTOASTT); QTOASTT = null; var a = QTOASTS.splice(0); if(a.length) toast(a[a.length - 1]); }, 400);
}
/* a photo kept only in memory (the phone's storage is full): the browser asks before Perch is closed */
window.addEventListener('beforeunload', function(e){ if(Object.keys(QM).some(function(k){ var m = QM[k]; return m._mem && !m.lg && !m.gone; })){ e.preventDefault(); e.returnValue = ''; } });
/* 3. sent at once when the signal comes back, when Perch is shown again and on start */
window.addEventListener('online', function(){ qOnline(); });
window.addEventListener('offline', function(){ qPaint(); });
document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'visible' && S.user) qLoad().then(function(){ return qRetry('all', true); }, function(){}); });
window.addEventListener('resize', function(){ var el = document.getElementById('qstrip'); if(el) qPlace(el); });
setInterval(function(){ if(S.offline && S.user && navigator.onLine !== false && document.visibilityState === 'visible') qOnline(); }, 20000 * qScale());
async function qOnline(){
  qPaint();
  if(QONL) return; QONL = true;
  try{
    if(sb.off){ sbLoad(); return; }
    if(S.offline && S.user){
      try{ await withTimeout(loadClients()); S.offline = false; saveLast(); askAdmin();
        Object.keys(S.covers).forEach(function(c){ if(!S.covers[c]) delete S.covers[c]; });
        if(S.recents == null){ delete S.lerr.recents; RECP = null; }
        if(S.pid && S.lerr.photos) retry('photos');
        if(S.view !== 'chat') rerender();
      }catch(e){}
    }
    qPaint(); await qRetry('all', true);
  }finally{ QONL = false; }
}
function qStart(){ return qLoad().then(qKick, function(){}); }
/* a photo waiting to send, opened: Retry and Save to phone */
function qViewer(id){
  var m = QM[id]; if(!m) return;
  var ph = qRow(m), t = qVText(m);
  var el = document.createElement('section'); el.className = 'sheet'; el.id = 'viewer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', t.label);
  el.dataset.ph = 'q:' + id;
  el.innerHTML = '<div class="shead"><button class="iconbtn" id="vClose" aria-label="Close photo">' + ICON.back + '</button><b>' + esc(t.head) + '</b><span style="width:44px"></span></div>' +
    '<div class="pic"><img src="' + esc(ph._src) + '" alt="Job photo waiting to send"></div>' +
    '<div class="cap">' + esc(t.cap) + '</div>' +
    '<div class="vacts" data-st="' + t.st + '">' + qVActs(id, t.st) + '</div>';
  document.body.appendChild(el);
  document.getElementById('vClose').onclick = closeViewer;
  document.getElementById('vClose').focus();
}

/* 5. no signal: the saved sign-in, the list kept from last time, and the database library loaded again later */
function sbOff(){
  var res = { data: null, error: { message: 'TypeError: Failed to fetch' }, count: null };
  var chain = new Proxy(function(){}, { get: function(t, k){ if(k === 'then') return function(a, b){ return Promise.resolve(res).then(a, b); }; return function(){ return chain; }; }, apply: function(){ return chain; } });
  return { off: true, from: function(){ return chain; }, rpc: function(){ return chain; }, storage: { from: function(){ return chain; } },
    auth: { getSession: function(){ var u = storedUser(); return Promise.resolve({ data: { session: u ? { user: u } : null }, error: null }); },
      signInWithPassword: function(){ return Promise.resolve({ error: { message: 'No signal. Try again when the phone is back online.' } }); },
      signOut: function(){ return Promise.resolve({ error: { message: 'offline' } }); },
      onAuthStateChange: function(){ return { data: { subscription: { unsubscribe: function(){} } } }; } } };
}
function sbLoad(){
  if(SBLOADING || !sb.off) return; SBLOADING = true;
  var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  /* after the review: when it comes, the page stays where it is (a client page, a camera that is open) and the data
     comes back the way it does when the signal returns; only a sign-in page or a list that never loaded starts over */
  s.onload = function(){ SBLOADING = false; if(window.supabase && window.supabase.createClient && sb.off){ sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' } });
    if(S.user && S.offline && !S.lerr.clients) qOnline(); else boot(); } };
  s.onerror = function(){ SBLOADING = false; s.remove(); };
  document.head.appendChild(s);
}
function storedUser(){
  try{ var v = JSON.parse(localStorage.getItem('cr-perch-auth') || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user));
    return u && u.email ? u : null; }catch(e){ return null; }
}
function netDown(em){ return navigator.onLine === false || /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(String(em || '')); }
/* after the review: bars showing but nothing answering (one bar, or the database not reachable) reads like no signal:
   a wait that ran out, or supabase-js's retryable errors. A real sign-in error (401, 403, a bad token) does not */
function netSoft(em){ em = String(em || ''); return netDown(em) || em === 'timeout' || /retryable|gateway|unavailable|\b50[234]\b/i.test(em); }
function hasLast(){ try{ return !!localStorage.getItem(lastKey()); }catch(e){ return false; } }
/* the lists kept for offline use go when no one is signed in on this phone any more (the session ended elsewhere) */
function forgetLast(){ try{ Object.keys(localStorage).filter(function(k){ return k.indexOf('perch.last.') === 0; }).forEach(function(k){ localStorage.removeItem(k); }); }catch(e){} }
/* supabase-js keeps the session when a refresh fails for want of a signal (getSession then answers with no session and
   a retryable error): Perch stays signed in on the one it kept */
var SKEPT = false;   /* the sign-in came from the one kept on the phone (it could not be checked) */
async function sessionUser(){
  var s = null, err = ''; SKEPT = false;
  try{ s = await withTimeout(sb.auth.getSession(), navigator.onLine === false ? 1500 : loadMs()); }catch(e){ err = String((e && e.message) || e); }
  var u = s && s.data && s.data.session ? s.data.session.user : null;
  if(u) return u;
  if(s && s.error) err = String(s.error.message || '') + ' ' + String(s.error.name || '');
  if(sb.off || navigator.onLine === false || netDown(err) || /timeout|retryable/i.test(err)){ var k = storedUser(); SKEPT = !!k; return k; }
  return null;
}
function lastKey(){ return 'perch.last.' + myEmail(); }
/* the client list and Home as they were last read, kept per person on this phone (cleared on sign-out) */
function saveLast(){
  if(!myEmail()) return;
  try{
    var cl = S.clients.map(function(p){ var c = ck(p), o = {};
      ['trades', 'geo', 'stage_since', 'acculynx_import'].forEach(function(k){ if(c[k] != null) o[k] = c[k]; });
      Object.keys(c).forEach(function(k){ if(/^t_/.test(k)) o[k] = c[k]; });
      if(Array.isArray(c.insp_photos) && c.insp_photos.length) o.insp_photos = [1];
      return { id: p.id, name: p.name, address: p.address, street: p.street, city: p.city, phone: p.phone, stage: p.stage, updated_at: p.updated_at, created_at: p.created_at, checklist: JSON.stringify(o) }; });
    var meta = {}; Object.keys(S.meta).forEach(function(k){ var m = S.meta[k]; meta[k] = { n: m.n, last: m.last, who: m.who, today: m.today, shots: m.shots, cover: m.cover, after: m.after }; });
    localStorage.setItem(lastKey(), JSON.stringify({ at: Date.now(), day: new Date().toDateString(), clients: cl, evidence: S.evidence, meta: meta, appts: S.appts }));
  }catch(e){}
}
function lastLoad(){
  try{
    var v = JSON.parse(localStorage.getItem(lastKey()) || 'null'); if(!v || !Array.isArray(v.clients)) return false;
    S.clients = v.clients; S.evidence = v.evidence || {}; S.meta = v.meta || {};
    var same = v.day === new Date().toDateString();
    S.appts = same ? (v.appts || []) : [];
    if(!same) Object.keys(S.meta).forEach(function(k){ S.meta[k].today = 0; });
    S.cgen = 0; return true;
  }catch(e){ return false; }
}
/* 6. the camera opens straight away; the place starts loading on the same press. After the review: the client (with
   its mark and shot) is noted at the press, so a photo that comes back after the page changed still goes to it */
function qPick(){ QPICK = { pid: S.pid || null, mark: MARKS[S.filt] ? S.filt : null, shot: S.shot || null }; }
function camOpen(){ qPick(); var c = document.getElementById('camIn'); if(c) c.click(); geoWarm(); }
function libOpen(){ qPick(); var c = document.getElementById('libIn'); if(c) c.click(); }
"""
i0 = h.index('async function sha256(file){')
i1 = h.index('/* The middle camera, pressed away from a client')
assert i0 < i1 and h.count('async function sha256(file){') == 1 and h.count('/* The middle camera, pressed away from a client') == 1
old = h[i0:i1]
assert 'function whereAmI(){' in old and 'async function addPhotos(files, source){' in old and old.count('function ') == 3
h = h[:i0] + QMOD + h[i1:]

h = sub(h, "closeOver(); openClient(t.dataset.choose, true); });", "closeOver(); openClient(t.dataset.choose); if(!noCam()) camOpen(); });")
h = sub(h, "document.getElementById('pCam').onclick = function(){ closeOver(true); document.getElementById('camIn').click(); };",
        "document.getElementById('pCam').onclick = function(){ closeOver(true); camOpen(); };")
# after the review: every way the phone's photos open notes the client first (libOpen), the sheet notes it as it opens,
# and the camera's and the phone's photos hand that client to addPhotos
h = sub(h, "  if(noCam()){ closeOver(true); return document.getElementById('libIn').click(); }\n  closeOver(true); scrim();\n",
        "  if(noCam()){ closeOver(true); return libOpen(); }\n  closeOver(true); scrim(); qPick();\n")
h = sub(h, "document.getElementById('pLib').onclick = function(){ closeOver(true); document.getElementById('libIn').click(); };",
        "document.getElementById('pLib').onclick = function(){ closeOver(true); libOpen(); };")
h = sub(h, "var li = document.getElementById('libIn'); if(li) li.click(); return; }", "libOpen(); return; }")
h = sub(h, "document.getElementById('camIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []); e.target.value = ''; addPhotos(f, 'camera'); });\n"
           "document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []).slice(0, PAGE); e.target.value = ''; addPhotos(f, 'library'); });\n",
        "/* the client noted at the press counts only when the page has moved off it meanwhile (otherwise the page is the same) */\n"
        "function qPicked(){ var pk = QPICK; QPICK = null; return pk && pk.pid && pk.pid !== S.pid ? pk : null; }\n"
        "document.getElementById('camIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; addPhotos(f, 'camera', pk); });\n"
        "document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []).slice(0, PAGE), pk = qPicked(); e.target.value = ''; addPhotos(f, 'library', pk); });\n"
        "['camIn', 'libIn'].forEach(function(k){ document.getElementById(k).addEventListener('cancel', function(){ QPICK = null; }); });\n")
h = sub(h, "  S.pid = pid; S.photos = []; S.total = 0; S.filt = MARKS[filt] ? filt : 'all'; S.gmode = 'day'; S.shot = null; S.shotRows = [];\n",
        "  if(QPICK && QPICK.pid !== pid) QPICK = null;   /* a camera or the phone's photos opened for another client earlier, and closed */\n"
        "  S.pid = pid; S.photos = []; S.total = 0; S.filt = MARKS[filt] ? filt : 'all'; S.gmode = 'day'; S.shot = null; S.shotRows = []; S.pgen = null; S.fgen = null; S.fcg = {}; S.sgen = null;\n")
h = sub(h, "  S.fc = {}; S.fp = null; S.ftotal = 0; delete S.lerr.photos; delete S.lerr.filt; delete S.lerr.chat;\n",
        "  S.fc = {}; S.fp = null; S.ftotal = 0; delete S.lerr.photos; delete S.lerr.filt; delete S.lerr.chat;\n"
        "  if(!noCam()) setTimeout(geoWarm, 0);   /* perch 15: the place starts loading as the client page opens */\n")
h = sub(h, "  renderProfile(); window.scrollTo(0, 0);\n  if(thenCamera) openPick();\n", "  renderProfile(); window.scrollTo(0, 0);\n")
h = sub(h, "  else if(where === 'signout'){ await sb.auth.signOut(); S.user = null;\n",
        "  else if(where === 'signout'){\n"
        "    /* perch 15: with no signal the sign-out still happens on this phone, and the list kept for offline goes with it.\n"
        "       After the review: a photo being sent stops before its next step (QEPOCH), and the sign-out waits for it a moment,\n"
        "       so nothing goes up under the next person's sign-in or under none */\n"
        "    var lk = lastKey(), so = null; QOUT = true; QEPOCH++;\n"
        "    try{ if(QRUN) await withTimeout(QRUN, 3000); }catch(e0){}\n"
        "    try{ so = navigator.onLine === false || sb.off ? null : await withTimeout(sb.auth.signOut(), 4000); }catch(e){}\n"
        "    if(!so || so.error){ try{ await withTimeout(sb.auth.signOut({ scope: 'local' }), 2000); }catch(e2){} try{ localStorage.removeItem('cr-perch-auth'); }catch(e3){} }\n"
        "    try{ localStorage.removeItem(lk); }catch(e4){}\n"
        "    S.user = null; S.offline = false; QOUT = false;\n")
h = sub(h, "    renderSignIn(); }\n}\nfunction nearby(){", "    renderSignIn(); qPaint(); }\n}\nfunction nearby(){")
h = sub(h, "[data-mshow],#shoot,#upBtn,#earlier,", "[data-mshow],#shoot,#upBtn,#libBtn,#earlier,")
h = sub(h, "  if(t.id === 'shoot' || t.id === 'upBtn'){ S.shot = null; return openPick(); }\n",
        "  /* perch 15: on a client page the camera opens straight away; From phone opens the phone's photos */\n"
        "  if(t.id === 'shoot' && S.pid && (S.view === 'profile' || S.view === 'gallery') && !noCam()){ S.shot = null; return camOpen(); }\n"
        "  if(t.id === 'libBtn'){ S.shot = null; return libOpen(); }\n"
        "  if(t.id === 'shoot' || t.id === 'upBtn'){ S.shot = null; return openPick(); }\n")
h = sub(h, "  if(t.dataset.cam) return openClient(t.dataset.cam, true);\n",
        "  if(t.dataset.cam){ var cp = openClient(t.dataset.cam); if(!noCam()) camOpen(); return cp; }   /* perch 15: the camera at once */\n")
h = sub(h, "try{ new MutationObserver(function(){ paintSide(); paintChat(); }).observe(app, { childList: true }); }catch(_o){}",
        "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); }).observe(app, { childList: true }); }catch(_o){}")
h = sub(h, "async function boot(){\n", "async function boot(){\n  if(sb.off && navigator.onLine !== false) sbLoad();   /* perch 15: the database library did not load at start */\n")
h = sub(h, "  var s = await sb.auth.getSession();\n  S.user = s && s.data && s.data.session ? s.data.session.user : null;\n  if(!S.user) return renderSignIn();\n",
        "  /* perch 15: with no signal the saved sign-in still counts; the queue starts sending */\n"
        "  S.offline = false; S.user = await sessionUser();\n"
        "  /* after the review: no one is signed in and the phone is online: the session ended (here or elsewhere), so the\n"
        "     lists kept for offline use go too */\n"
        "  if(!S.user){ if(navigator.onLine !== false && !sb.off) forgetLast(); qPaint(); return renderSignIn(); }\n"
        "  qStart();\n")
h = sub(h, "    var em = String((e && e.message) || e);\n"
           "    if(em !== 'timeout'){ if(/jwt|token|401|403|auth|session/i.test(em)) return renderSignIn('Could not load clients: ' + em); return bootFail(); }\n"
           "    bootFail(); try{ await lc; }catch(e2){ return; } if(bseq !== BOOTSEQ) return;\n"
           "  }\n"
           "  delete S.lerr.clients;\n",
        "    var em = String((e && e.message) || e);\n"
        "    /* perch 15: no signal, and a list kept from last time: Perch opens on it, still signed in. After the review: also\n"
        "       when there are bars but nothing answers (the database unreachable or failing, or a wait that ran out after the\n"
        "       sign-in itself could not be checked), and the list is taken up as soon as it does come. A list that is only\n"
        "       slow, with the sign-in checked, still says so with Retry (perch 14) */\n"
        "    if((em === 'timeout' ? SKEPT : netSoft(em)) && !/jwt|401|403/i.test(em) && lastLoad()){ S.offline = true; lc.then(function(){ if(bseq === BOOTSEQ && S.offline) qOnline(); }, function(){}); }\n"
        "    else {\n"
        "      if(em !== 'timeout'){ if(/jwt|token|401|403|auth|session/i.test(em)) return renderSignIn('Could not load clients: ' + em); return bootFail(); }\n"
        "      bootFail(); try{ await lc; }catch(e2){ return; } if(bseq !== BOOTSEQ) return;\n"
        "    }\n"
        "  }\n"
        "  delete S.lerr.clients;\n"
        "  if(!S.offline) saveLast();\n"
        "  qPaint();\n")
h = sub(h, "  var bseq = ++BOOTSEQ, lc = loadClients();\n  try{ await withTimeout(lc); }catch(e){\n",
        "  var bseq = ++BOOTSEQ, lc = loadClients();\n"
        "  /* after the review: a sign-in that could not be checked (the server not answering) and a list kept on the phone: a\n"
        "     shorter wait before Perch opens on that list */\n"
        "  try{ await withTimeout(lc, SKEPT && hasLast() ? Math.min(loadMs(), 4000) : 0); }catch(e){\n")
h = sub(h, "window.Perch = { boot: boot, state: S, stepOf: stepOf, build: PERCH_BUILD };\nboot();",
        "window.Perch = { boot: boot, state: S, stepOf: stepOf, build: PERCH_BUILD, queue: { db: QDB, items: function(){ return Object.keys(QM).map(function(k){ return Object.assign({}, QM[k]); }); } } };\n"
        "/* perch 15: Perch's own service worker (scope /perch/ only), so it opens with no signal */\n"
        "if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && location.pathname.indexOf('/perch/') === 0){ try{ navigator.serviceWorker.register('/perch/sw.js', { scope: '/perch/' }).catch(function(){}); }catch(e){} }\n"
        "boot();")

CSS15 = r"""/* ---- perch 15 (5 Dec 2026): never lose a photo. The strip above the bottom bar while photos wait (navy, the brand
   yellow when there is no signal, red-ink after 5 failed tries), the Waiting tag on a photo, and room under the page
   so the strip never covers it */
body{--qh:0px}
.qstrip{position:fixed;left:0;right:0;bottom:0;z-index:6;background:var(--navy);color:#fff;font:600 14px/1.3 var(--body);box-shadow:0 -4px 14px rgba(20,35,52,.18)}
.qstrip.low{padding-bottom:env(safe-area-inset-bottom,0px)}
.qnet{margin:0;padding:10px 16px;background:var(--yellow);color:var(--ink);font-weight:600}
.qnote{margin:0;padding:4px 16px 10px;font-size:13px;color:#fff}
.qnote:first-child{padding-top:10px}
.qrow{display:flex;align-items:center;gap:8px;min-height:52px;padding:4px max(12px,env(safe-area-inset-right,0px)) 4px max(16px,env(safe-area-inset-left,0px))}
.qtx{flex:0 1 auto;min-width:0;color:#fff}
.qrow.bad .qtx{flex:1 1 auto}
.qdot{flex:none;color:#fff}
.qbtn{flex:none;min-height:44px;min-width:44px;padding:0 14px;border:0;border-radius:var(--r);background:#fff;color:var(--navy);font:700 14px var(--body)}
.qrow.bad{background:var(--red-ink)}
.qrow.bad .qbtn{color:var(--red-ink)}
.ph .qb{position:absolute;left:5px;top:5px;font:600 11px var(--body);background:rgba(20,35,52,.88);color:#fff;border-radius:6px;padding:2px 6px;pointer-events:none}
.ph .qb.bad{background:var(--red-ink)}
body.has-q .wrap{padding-bottom:calc(118px + var(--qh))}
body.has-q .marking{bottom:calc(96px + var(--qh) + env(safe-area-inset-bottom,0px))}
body.has-q .toast{bottom:calc(104px + var(--qh) + env(safe-area-inset-bottom,0px))}
body.has-q .chatfoot{bottom:calc(74px + var(--qh) + env(safe-area-inset-bottom,0px))}
body.scs-on #qstrip{display:none}
/* after the review: on a phone the strip is one row with no signal (the waiting row says "No signal ·" itself in the
   brand yellow) and the no-signal line alone is short */
.qn-short,.qoff{display:none}
.qoff{color:var(--yellow)}
@media (max-width:599px){ .qn-long,.qnet.qn-row{display:none} .qn-short,.qoff{display:inline} }
@media (min-width:1100px){ body.has-side #qstrip{left:340px} body.has-side.has-q .wrap{padding-bottom:calc(48px + var(--qh))} body.has-chat #qstrip{right:400px} }
@media (min-width:1100px) and (hover:hover) and (pointer:fine){ body.has-q .toast{bottom:calc(28px + var(--qh))} }
"""
h = sub(h, "#chatcount.u{display:none}\n</style>", "#chatcount.u{display:none}\n" + CSS15 + "</style>")

assert U not in QMOD and U not in CSS15
assert h.count(NBSP) == nb0, 'no new no-break spaces'
assert h.count('perch 15') >= 10 and 'whereAmI' not in h and 'thenCamera) openPick' not in h
save(T_HTML, h)

# ------------------------------------------------------------------------------------------------ perch/sw.js (new)
SW = r"""/* Perch's own service worker (perch 15), scope /perch/ only. The Cardinal app's /sw.js is a different file and is not
   touched by Perch. With no signal Perch still opens: a page load goes to the network first and falls back to the
   last copy of Perch kept here (also when the network takes over 3.5 s or answers with a server error); Perch's icons and manifest, the database library and the fonts are kept here too.
   Nothing from the database, sign-in, photo storage, live updates, the map tiles, the address lookup or /api is ever
   kept: those requests are not touched at all. */
'use strict';
var CACHE = 'perch-shell-v1';
var SHELL = ['/perch/', '/perch/manifest.json', '/perch/icon-192.png', '/perch/icon-512.png', '/perch/apple-touch-icon.png'];
var LIBS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
var FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
var WAIT = 3500;
var OFFLINE = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Perch</title>' +
  '<body style="font:16px system-ui,sans-serif;background:#F5F7FA;color:#142334;margin:0;padding:48px 24px;text-align:center">' +
  '<h1 style="font-size:22px">No signal</h1><p>Perch has not been opened on this phone with a signal yet, so it cannot open now. Try again when the phone is back online.</p></body></html>';

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    var shell = SHELL.map(function(u){ return c.add(new Request(u, { cache: 'reload' })).catch(function(){}); });
    var libs = LIBS.map(function(u){ return fetch(u, { mode: 'no-cors' }).then(function(r){ if(r && (r.ok || r.type === 'opaque')) return c.put(u, r); }).catch(function(){}); });
    return Promise.all(shell.concat(libs));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return /^perch-/.test(k) && k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
/* never kept, never answered from here: the database, sign-in, storage and live updates (supabase), the map tiles, the
   address lookup and Cardinal's /api */
function never(u){
  return /(^|\.)supabase\.(co|in)$/.test(u.hostname) || /(^|\.)tile\.openstreetmap\.org$/.test(u.hostname) || u.hostname === 'maps.googleapis.com' ||
    (u.origin === self.location.origin && u.pathname.indexOf('/api/') === 0);
}
self.addEventListener('fetch', function(e){
  var req = e.request; if(req.method !== 'GET') return;
  var u; try{ u = new URL(req.url); }catch(x){ return; }
  if(never(u)) return;
  var same = u.origin === self.location.origin;
  if(req.mode === 'navigate'){
    if(!same || u.pathname.indexOf('/perch/') !== 0) return;
    /* the network first, for WAIT ms at most (one bar can leave a page load hanging): then the kept copy. A server error
       (5xx) also gives the kept copy; a good answer is kept for next time, finishing even after the kept copy was shown */
    var net = fetch(req).then(function(r){
      if(r && r.ok && (u.pathname === '/perch/' || u.pathname === '/perch/index.html')){ var copy = r.clone(); return caches.open(CACHE).then(function(c){ return c.put('/perch/', copy); }).catch(function(){}).then(function(){ return r; }); }
      return r;
    });
    e.waitUntil(net.catch(function(){}));
    var offline = function(){ return new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); };
    e.respondWith(new Promise(function(res){
      var sent = false, give = function(r){ if(!sent && r){ sent = true; res(r); } };
      var t = setTimeout(function(){ caches.match('/perch/').then(give, function(){}); }, WAIT);
      net.then(function(r){
        if(r && r.status >= 500) return caches.match('/perch/').then(function(hit){ clearTimeout(t); give(hit || r); }, function(){ give(r); });
        clearTimeout(t); give(r);
      }, function(){
        clearTimeout(t); caches.match('/perch/').then(function(hit){ give(hit || offline()); }, function(){ give(offline()); });
      });
    }));
    return;
  }
  /* Perch's own icons and manifest, the database library and the fonts: the kept copy at once, refreshed behind it */
  var own = same && u.pathname.indexOf('/perch/') === 0 && /\.(png|json|svg|ico|webmanifest)$/.test(u.pathname);
  if(own || LIBS.indexOf(req.url) !== -1 || FONT_HOSTS.indexOf(u.hostname) !== -1){
    e.respondWith(caches.open(CACHE).then(function(c){
      return c.match(req).then(function(hit){
        var net = fetch(req).then(function(r){ if(r && (r.ok || (!own && r.type === 'opaque'))) c.put(req, r.clone()); return r; });
        if(hit){ net.catch(function(){}); return hit; }
        return net;
      });
    }));
  }
});
"""
assert U not in SW and CR not in SW
save(T_SW, SW)

# ------------------------------------------------------------------------------------------------ the gate
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'perch 14' in g and 'perch 15' not in g


def gsub(a, b, n=1):
    global g
    g = sub(g, a, b, n)


gsub("import fs from 'fs';\n",
     "import fs from 'fs';\nimport http from 'http';\nimport { execFileSync } from 'child_process';\n"
     "process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';   /* perch 15: the service-worker check routes the worker's own requests */\n")

# the fake: a queue per tab, the place slow or never, no signal, a shared fake server, sign-in that is kept
gsub("  const iso = (d) => new Date(now - d * 864e5).toISOString();\n",
     "  const iso = (d) => new Date(now - d * 864e5).toISOString();\n"
     "  /* perch 15: each tab its own photo queue (a reload keeps it) unless a check shares one (__qdbName); the place slow\n"
     "     (__geoDelay) or never (__geoHang), with the asks counted; with no signal every read fails the way supabase-js\n"
     "     does; __srvMode sends the photo rows and files to one fake server shared by the tabs of a check */\n"
     "  if (!window.PERCH_QUEUE_DB) { let k = window.__qdbName; if (!k) { try { k = sessionStorage.getItem('__qdb'); } catch (e) {} } if (!k) { k = 'perch-queue-t' + Math.random().toString(36).slice(2); try { sessionStorage.setItem('__qdb', k); } catch (e) {} } window.PERCH_QUEUE_DB = k; }\n"
     "  window.__geoCalls = 0;\n"
     "  try { const G = Geolocation.prototype, g0 = G.getCurrentPosition; G.getCurrentPosition = function (ok, no, o) { window.__geoCalls++; if (window.__geoHang) return; if (window.__geoDelay) { const self = this; setTimeout(() => g0.call(self, ok, no, o), window.__geoDelay); return; } return g0.call(this, ok, no, o); }; } catch (e) {}\n"
     "  const SRV = { rows: [] };\n"
     "  const NOSIG = { data: null, error: { message: 'TypeError: Failed to fetch' }, count: null };\n")
gsub("  const who = () => location.search.indexOf('prod') !== -1 ?",
     "  const who = () => window.__auth ? ((() => { try { return ((JSON.parse(localStorage.getItem('cr-perch-auth') || 'null') || {}).user || {}).email; } catch (e) { return ''; } })() || 'nobody@cardinal.test') : location.search.indexOf('prod') !== -1 ?")
gsub("      insert(row) { calls.inserts.push({ table: name, row }); if (name === 'job_messages')",
     "      insert(row) { if (!navigator.onLine) return Promise.resolve({ error: NOSIG.error }); if (window.__unreach) return new Promise(() => {}); calls.inserts.push({ table: name, row, ups: calls.uploads.length, as: window.__auth ? who() : undefined }); if (window.__srvMode && name === 'project_photos') return window.__srv('insert', row); if (name === 'job_messages')")
gsub("      then(res) {\n        if (name === 'job_messages' && window.__noChat)",
     "      then(res) {\n"
     "        if (!navigator.onLine) return Promise.resolve(NOSIG).then(res);\n"
     "        if (window.__unreach) return new Promise(() => {});   /* bars showing, the database not answering */\n"
     "        if (window.__srvMode && name === 'project_photos' && !st.srvDone) { st.srvDone = 1; return window.__srv('rows').then(ext => { SRV.rows = ext || []; return q.then(res); }); }\n"
     "        if (name === 'job_messages' && window.__noChat)")
gsub("name === 'project_photos' ? photos.slice() :", "name === 'project_photos' ? photos.concat(SRV.rows) :")
gsub("""    auth: {
      getSession: () => Promise.resolve({ data: { session: window.__signedOut ? null : { user: { email: who() } } } }),
      signInWithPassword: () => Promise.resolve({ error: { message: 'no' } }),
      signOut: () => { window.__signedOut = true; return Promise.resolve({}); }
    },
""", """    /* perch 15: with __auth the sign-in is kept in localStorage like supabase-js keeps it; __expired: a refresh that
       fails with no signal (no session, a retryable error, the kept sign-in left alone), or never answers when the
       server does not (__unreach) */
    auth: {
      getSession: () => { if (!window.__auth) return Promise.resolve({ data: { session: window.__signedOut ? null : { user: { email: who() } } } });
        if (window.__expired && navigator.onLine && window.__unreach) return new Promise(() => {});
        if (window.__expired && !navigator.onLine) return Promise.resolve({ data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } });
        let v = null; try { v = JSON.parse(localStorage.getItem('cr-perch-auth') || 'null'); } catch (e) {} return Promise.resolve({ data: { session: v && v.user ? { user: v.user } : null }, error: null }); },
      signInWithPassword: (a) => { if (!window.__auth) return Promise.resolve({ error: { message: 'no' } }); if (!navigator.onLine) return Promise.resolve({ data: {}, error: { message: 'Failed to fetch' } });
        localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: String((a && a.email) || '').toLowerCase() } })); return Promise.resolve({ data: {}, error: null }); },
      signOut: (o) => { if (!window.__auth) { window.__signedOut = true; return Promise.resolve({}); } if (!navigator.onLine && !(o && o.scope === 'local')) return Promise.resolve({ error: { message: 'Failed to fetch' } });
        localStorage.removeItem('cr-perch-auth'); return Promise.resolve({ error: null }); }
    },
""")
gsub("    rpc: (fn) => { calls.rpcs.push(fn);", "    rpc: (fn) => { if (!navigator.onLine) return Promise.resolve({ data: null, error: NOSIG.error }); if (window.__unreach) return new Promise(() => {}); calls.rpcs.push(fn);")
gsub("      createSignedUrls: (paths) => { const ps =", "      createSignedUrls: (paths) => { if (!navigator.onLine) return Promise.resolve({ data: null, error: NOSIG.error }); const ps =")
gsub("""      upload: (p, f) => { calls.uploads.push({ path: p, size: f.size, type: f.type }); return Promise.resolve({ error: null }); },
      remove: (a) => { calls.removed.push(a); return Promise.resolve({}); },
""", """      upload: (p, f) => { if (!navigator.onLine) return Promise.resolve({ error: NOSIG.error }); calls.uploads.push({ path: p, size: f.size, type: f.type, t: Date.now(), as: window.__auth ? who() : undefined });
        if (window.__upFailN > 0) { window.__upFailN--; return Promise.resolve({ error: { message: 'Internal error', statusCode: '500' } }); }
        if (window.__upFail) return Promise.resolve({ error: { message: 'Internal error', statusCode: '500' } });
        const go = () => window.__srvMode ? window.__srv('upload', { path: p, size: f.size, type: f.type }) : Promise.resolve({ error: null });
        return window.__upDelay ? new Promise(r => setTimeout(r, window.__upDelay)).then(go) : go(); },
      list: (dir, o) => { if (!navigator.onLine) return Promise.resolve({ data: null, error: NOSIG.error }); return window.__srvMode ? window.__srv('list', { dir, name: (o && o.search) || '' }) : Promise.resolve({ data: [], error: null }); },
      remove: (a) => { calls.removed.push(a); return window.__srvMode ? window.__srv('remove', a) : Promise.resolve({}); },
""")

# the main walk-through: the camera on a client page, a card's camera and the chooser now open the camera straight away;
# its photos are four different pictures (the same picture twice is now kept once)
gsub("""await page.click('#pick [data-choose="b2"]'); await page.waitForSelector('#pick #pCam');
ok(/Test Birch/.test(await page.locator('#pick h3').innerText()), 'picking one opens that client with the photo sheet up');
await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim'));
""", """{ const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), page.click('#pick [data-choose="b2"]')]);
  await page.waitForFunction(() => /Test Birch/.test((document.querySelector('.top h1') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => null); await page.waitForTimeout(200);
  const o = await page.evaluate(() => ({ h1: (document.querySelector('.top h1') || {}).textContent || '', sheet: !!document.getElementById('pick'), pid: window.Perch.state.pid }));
  ok(!!fc && o.h1 === 'Test Birch' && !o.sheet && o.pid === 'b2', 'picking one opens that client and, perch 15, the camera straight away (no photo sheet)', Object.assign({ camera: !!fc }, o));
  if (await page.locator('#scrim').count()) { await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim')).catch(() => null); } }
""")
gsub("""await page.click('[data-cam="f6"]'); await page.waitForSelector('#pick #pCam');
ok(/Test Fir/.test(await page.locator('#pick h3').innerText()), 'a card camera opens that client with the photo sheet up');
await page.click('#scrim'); await page.click('.top [data-go="list"]');
""", """{ const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), page.click('[data-cam="f6"]')]);
  await page.waitForFunction(() => /Test Fir/.test((document.querySelector('.top h1') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => null); await page.waitForTimeout(200);
  const o = await page.evaluate(() => ({ h1: (document.querySelector('.top h1') || {}).textContent || '', sheet: !!document.getElementById('pick'), pid: window.Perch.state.pid }));
  ok(!!fc && o.h1 === 'Test Fir' && !o.sheet && o.pid === 'f6', 'a card camera opens that client and, perch 15, the camera straight away (no photo sheet)', Object.assign({ camera: !!fc }, o));
  if (await page.locator('#scrim').count()) { await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim')).catch(() => null); } }
await page.click('.top [data-go="list"]');
""")
gsub("""const jpg = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; c.getContext('2d').fillRect(0, 0, 2400, 1800); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
""", """const jpg = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; c.getContext('2d').fillRect(0, 0, 2400, 1800); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
/* perch 15: the same picture added twice to one client is kept once, so the walk-through's photos are different pictures */
const jpgK = (k) => page.evaluate((k) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d'); x.fillStyle = ['#2a6', '#a52', '#25a', '#aa3'][k % 4]; x.fillRect(0, 0, 1200, 900); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; }, k);
const jpg2 = await jpgK(1), jpg3 = await jpgK(2), jpg4 = await jpgK(3);
""")
gsub("await page.setInputFiles('#libIn', { name: 'old.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });",
     "await page.setInputFiles('#libIn', { name: 'old.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg2, 'base64') });")
gsub("await page.setInputFiles('#camIn', { name: 'b.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });",
     "await page.setInputFiles('#camIn', { name: 'b.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg3, 'base64') });")
gsub("await page.setInputFiles('#camIn', { name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });",
     "await page.setInputFiles('#camIn', { name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg4, 'base64') });")
gsub("""await page.click('#shoot'); await page.waitForSelector('#pick #pCam');
ok(/Photos for Test Cedar/.test(await page.locator('#pick h3').innerText()), 'the plain camera afterwards is not tied to a shot');
await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim'));
""", """{ const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), page.click('#shoot')]); await page.waitForTimeout(200);
  const o = await page.evaluate(() => ({ shot: window.Perch.state.shot, sheet: !!document.getElementById('pick') }));
  ok(!!fc && o.shot === null && !o.sheet, 'the plain camera afterwards is not tied to a shot, and, perch 15, on a client page it opens the camera straight away', Object.assign({ camera: !!fc }, o));
  if (await page.locator('#scrim').count()) { await page.mouse.click(195, 60); await page.waitForFunction(() => !document.getElementById('scrim')).catch(() => null); } }
""")
gsub("b0.build === 'perch 14 · colours and fixes · 2026-12-05'", "b0.build === 'perch 15 · never lose a photo · 2026-12-05'")

GATE15 = r"""/* ---- perch 15 (5 Dec 2026): never lose a photo. The gate's own sample clients and made-up pictures only ---- */
const P15 = pathToFileURL(file).href;
let JP15 = [];
{ const jp = await ctx.newPage(); await jp.goto('about:blank');
  JP15 = await jp.evaluate(() => { const out = []; for (let i = 0; i < 14; i++) { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + (i * 25) + ',55%,45%)'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#fff'; x.font = 'bold 140px sans-serif'; x.fillText('S' + i, 120, 300); out.push(c.toDataURL('image/jpeg', 0.85).split(',')[1]); } return out; }).catch(() => []);
  await jp.close(); }
const JPF = (i, name) => ({ name: name || ('sample' + i + '.jpg'), mimeType: 'image/jpeg', buffer: Buffer.from(JP15[i] || '', 'base64') });
/* one fake server for the photo rows and files, shared by the tabs of a check: it can lose an answer, fail an insert
   once, and counts how many sends run at the same time */
const SRV15 = {};
const SRVRESET15 = (o) => { Object.assign(SRV15, { rows: [], objs: {}, inflight: 0, maxIn: 0, ups: [], ins: 0, insT: [], insertFail: 0, insertLost: 0, uploadLost: 0, insertRefused: 0, insertSlow: 0, delay: 0, n: 0, removed: [] }, o || {}); };
SRVRESET15();
const SRVFN15 = async (op, a) => {
  const busy = op === 'upload' || op === 'insert';
  if (busy) { SRV15.inflight++; SRV15.maxIn = Math.max(SRV15.maxIn, SRV15.inflight); }
  try {
    if (busy && SRV15.delay) await new Promise(r => setTimeout(r, SRV15.delay));
    if (op === 'rows') return SRV15.rows;
    if (op === 'upload') { SRV15.ups.push({ path: a.path, t: Date.now() }); if (SRV15.objs[a.path]) return { error: { message: 'The resource already exists', statusCode: '409' } };
      SRV15.objs[a.path] = { size: a.size, type: a.type }; if (SRV15.uploadLost > 0) { SRV15.uploadLost--; return { error: { message: 'TypeError: Failed to fetch' } }; } return { data: { path: a.path }, error: null }; }
    if (op === 'list') { const pre = a.dir ? a.dir + '/' : ''; return { data: Object.keys(SRV15.objs).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/') && k.slice(pre.length).startsWith(a.name || '')).map(k => ({ name: k.slice(pre.length), metadata: { size: SRV15.objs[k].size } })), error: null }; }
    if (op === 'remove') { (a || []).forEach(p => { SRV15.removed.push(p); delete SRV15.objs[p]; }); return { data: [], error: null }; }
    /* after the review: insertRefused, the database refusing the row every time (its row rule); insertSlow, a row that
       is written only after that many ms (and answered then) */
    if (op === 'insert') { SRV15.ins++; SRV15.insT.push(Date.now()); if (SRV15.insertFail > 0) { SRV15.insertFail--; return { error: { message: 'Internal error' } }; }
      if (SRV15.insertRefused) return { error: { message: 'new row violates row-level security policy for table "project_photos"', code: '42501' } };
      if (SRV15.insertSlow) await new Promise(r => setTimeout(r, SRV15.insertSlow));
      SRV15.rows.push(Object.assign({ id: 's' + (++SRV15.n), created_at: new Date().toISOString(), received_at: new Date().toISOString() }, a));
      if (SRV15.insertLost > 0) { SRV15.insertLost--; return { error: { message: 'TypeError: Failed to fetch' } }; } return { error: null }; }
    return { error: { message: 'unknown' } };
  } finally { if (busy) SRV15.inflight--; }
};
const CTX15 = async (o) => { o = o || {}; const c = await browser.newContext({ viewport: o.vp || { width: 390, height: 844 }, hasTouch: !!o.touch, isMobile: !!o.touch, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await c.route('**/*', ROUTE14); if (o.srv) { SRVRESET15(o.srv === true ? {} : o.srv); await c.exposeFunction('__srv', SRVFN15); } return c; };
const RUN15 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p15 ' + key); await T('perch 15: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 15: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const CLK15 = (pg, sel) => pg.click(sel, { timeout: 2500 }).then(() => true, () => false);
const EV15 = (pg, fn, arg) => pg.evaluate(fn, arg).catch(e => ({ evalError: String(e).slice(0, 160) }));
const UNSHEET15 = (pg) => pg.evaluate(() => { const s = document.getElementById('scrim'); if (s) s.click(); }).catch(() => {});
const STRIPTXT15 = () => ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim();
const STRIP15 = (pg) => EV15(pg, () => { const s = document.getElementById('qstrip'); if (!s) return null; const r = s.getBoundingClientRect(), tb = document.querySelector('.tabbar'), tr = tb ? tb.getBoundingClientRect() : null;
  return { text: s.innerText.replace(/\s+/g, ' ').trim(), net: ((s.querySelector('.qnet') || {}).textContent || ''), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth, vh: innerHeight, tbTop: tr ? Math.round(tr.top) : null, btns: [...s.querySelectorAll('button')].map(b => b.textContent.trim()) }; });
/* the queue's own database as the page holds it (never opened here unless it exists, so the check cannot create it) */
const QREAD15 = (pg) => EV15(pg, async () => { const name = window.PERCH_QUEUE_DB; const list = indexedDB.databases ? await indexedDB.databases() : []; if (!list.some(d => d.name === name)) return { none: true, name };
  return await new Promise(res => { const rq = indexedDB.open(name); rq.onerror = () => res({ err: 'open' }); rq.onsuccess = () => { const d = rq.result; if (!d.objectStoreNames.contains('items') || !d.objectStoreNames.contains('blobs')) { d.close(); return res({ nostores: true }); }
    const t = d.transaction(['items', 'blobs']), out = {}; t.objectStore('items').getAll().onsuccess = e => { out.items = e.target.result; }; t.objectStore('blobs').getAll().onsuccess = e => { out.blobs = e.target.result.map(b => ({ id: b.id, size: b.orig ? b.orig.size : b.buf ? b.buf.byteLength : -1 })); };
    t.oncomplete = () => { d.close(); res(out); }; t.onerror = () => { d.close(); res({ err: 'tx' }); }; }; }); });
const OPEN15 = async (pg, pid, desk) => { await CLK15(pg, desk ? '#side .drow[data-dpid="' + pid + '"]' : '.pcard[data-pid="' + pid + '"]'); return WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 0, null, 8000); };
const PHOTOINS15 = () => window.__calls.inserts.filter(i => i.table === 'project_photos').length;

/* 1, 2, 4: a photo goes into the queue first, shows at once, then goes up in order and leaves the queue */
await RUN15('queue first', { __upDelay: 400 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(0));
  o.strip0 = await WAITF(pg, () => !!document.getElementById('qstrip'), null, 1500);
  o.db = await QREAD15(pg);
  o.view = await EV15(pg, () => { const f = document.querySelector('#gal .ph'); return { first: f ? f.getAttribute('data-ph') : '', badge: f && f.querySelector('.qb') ? f.querySelector('.qb').textContent : '', label: f ? f.getAttribute('aria-label') : '', all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim(), strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), inserts: window.__calls.inserts.length }; });
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000);
  o.calls = await EV15(pg, () => ({ ups: window.__calls.uploads.map(u => u.path), ins: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => ({ sp: i.row.storage_path, op: i.row.original_path, ups: i.ups })) }));
  o.gone = await WAITF(pg, () => !document.getElementById('qstrip'), null, 4000);
  o.toast = await EV15(pg, () => (document.getElementById('toast') || {}).textContent || '');
  o.db2 = await QREAD15(pg);
});
{ const o = LD['queue first'] || {}, it = o.db && o.db.items && o.db.items[0], id = it ? it.id : '?', c = o.calls || {};
  ok(!!it && o.db.items.length === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(it.id) && it.kind === 'photo' && Array.isArray(it.needs) && it.needs.length === 0 && it.email === 'rep@cardinal.test' && it.pid === 'a1' && it.source === 'library' && /^[0-9a-f]{64}$/.test(it.sha || '') && !!it.at && !!o.db.blobs && o.db.blobs.length === 1 && o.db.blobs[0].size === JPF(0).buffer.length,
    'perch 15 (1): a photo goes into the phone\'s own queue (IndexedDB) before anything is sent: the original file byte for byte, an id made on the phone, who took it, the client, the source, the time and its fingerprint', o.db && o.db.items ? { items: o.db.items.map(x => Object.assign({}, x, { sha: x.sha ? x.sha.slice(0, 8) : x.sha })), blobs: o.db.blobs } : o.db);
  ok(!!o.view && o.view.first === 'q:' + id && /^(Waiting|Sending…)$/.test(o.view.badge) && /, (waiting|sending…)$/.test(o.view.label || '') && o.view.all === 'All 131' && /^(Sending…|1 photo waiting)/.test(o.view.strip) && o.view.inserts === 0,
    'perch 15 (2): it shows at once, first among the client\'s photos, from the copy on the phone, tagged Waiting or Sending…, counted ("All 131"), with the strip at the bottom, before anything reached the database', o.view);
  ok(o.sent && Array.isArray(c.ups) && c.ups.join('|') === ['projects/a1/orig/' + id + '.jpg', 'projects/a1/' + id + '.jpg', 'projects/a1/' + id + '-t.jpg'].join('|') && c.ins.length === 1 && c.ins[0].sp === 'projects/a1/' + id + '.jpg' && c.ins[0].op === 'projects/a1/orig/' + id + '.jpg' && c.ins[0].ups === 3,
    'perch 15 (1): it goes up in order: the original at projects/<client>/orig/<id>, then the display copy and the tile at paths made from the same id, and only then the photo row', c);
  ok(o.gone && o.toast === 'Saved 1 photo.' && !!o.db2 && Array.isArray(o.db2.items) && o.db2.items.length === 0 && Array.isArray(o.db2.blobs) && o.db2.blobs.length === 0,
    'perch 15 (1, 4): once its row is in it leaves the queue (file and all), the strip goes and a short "Saved 1 photo." shows', { gone: o.gone, toast: o.toast, db2: o.db2 }); }

/* 2: replaced in one step, frame by frame */
await RUN15('no flicker', { __srvMode: true }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.evaluate(() => { window.__fr = []; const tick = () => { const g = document.getElementById('gal'); if (g) window.__fr.push([g.querySelectorAll('.ph[data-ph^="q:"]').length, [...g.querySelectorAll('.ph:not([data-ph^="q:"]) img')].filter(i => /^blob:|^https:\/\/example\.test\/projects\/a1\//.test(i.getAttribute('src') || '')).length]); if (window.__fr.length < 3000) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }).catch(() => {});
  await pg.setInputFiles('#libIn', JPF(1));
  o.sent = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.inserts.length === 1, null, 10000);
  await pg.waitForTimeout(900);
  o.fr = await EV15(pg, () => window.__fr.slice());
  o.realSrc = await EV15(pg, () => { const t = document.querySelector('#gal .ph:not([data-ph^="q:"]) img'); return t ? (t.getAttribute('src') || '').slice(0, 12) : null; });
  o.rows = SRV15.rows.length;
}, { srv: { delay: 300 } });
{ const o = LD['no flicker'] || {}, fr = Array.isArray(o.fr) ? o.fr : [], i0 = fr.findIndex(f => f[0] + f[1] > 0), tail = i0 === -1 ? [] : fr.slice(i0), bad = tail.filter(f => f[0] + f[1] !== 1).length, last = fr[fr.length - 1] || [];
  ok(o.sent && o.rows === 1 && i0 !== -1 && fr[i0][0] === 1 && bad === 0 && last[0] === 0 && last[1] === 1 && tail.filter(f => f[0] === 1).length >= 3 && /^blob:/.test(o.realSrc || ''),
    'perch 15 (2): the waiting photo is replaced by the saved one in one step, frame by frame: never a frame with neither (a flash) or both (a double), and the saved one keeps the phone\'s copy as its tile', { sent: o.sent, rows: o.rows, frames: fr.length, firstShown: i0 === -1 ? null : fr[i0], badFrames: bad, last, waitingFrames: tail.filter(f => f[0] === 1).length, realSrc: o.realSrc }); }

/* 2: the counts while a photo waits and after it lands */
await RUN15('counts while waiting', { __marks: true, __upDelay: 700 }, [], async (pg, o) => {
  const NUMS = () => EV15(pg, () => ({ chips: [...document.querySelectorAll('[data-filt]')].map(b => b.textContent.trim()).join('|'), head: ((document.querySelector('.ghead h2') || {}).textContent || '').replace(/\s+/g, ' ').trim(), tiles: document.querySelectorAll('#gal .ph').length, q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length }));
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await CLK15(pg, '[data-filt="before"]'); o.f = await WAITF(pg, () => /^Before 60$/.test(((document.querySelector('[data-filt="before"]') || {}).textContent || '').trim()) && document.querySelectorAll('#gal .ph').length === 50, null, 5000);
  await pg.setInputFiles('#libIn', JPF(2));
  await WAITF(pg, () => !!document.getElementById('qstrip'), null, 1500); o.during = await NUMS();
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000); await pg.waitForTimeout(800);
  o.after = await NUMS();
  await CLK15(pg, '.tabbar [data-go="home"]'); await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('[data-card="a1"]'), null, 4000);
  o.card = await EV15(pg, () => ((document.querySelector('[data-card="a1"] .meta') || {}).textContent || '').trim());
});
{ const o = LD['counts while waiting'] || {}, d = o.during || {}, a = o.after || {};
  ok(o.f && /^All 131\|Before 61\|/.test(d.chips || '') && d.head === 'Photos 131' && d.q === 1 && d.tiles === 51 && /^All 131\|Before 61\|/.test(a.chips || '') && a.head === 'Photos 131' && a.q === 0 && a.tiles === 50 && /(^|\D)131(\D|$)/.test(o.card || ''),
    'perch 15 (2): the counts are right while a photo waits (All 131, Before 61, Photos 131, shown among the Before photos) and after it lands (still 131 and 61, never counted twice); the client card says 131', o); }

/* 3, 4: tried again after 2 s, 5 s, 15 s, 60 s (here at 1/50 speed); after 5 failures "Couldn't send" with Retry and
   Save to phone */
await RUN15('backoff', { PERCH_Q_SCALE: 0.02, __upFail: true }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(3, 'keep.jpg'));
  o.bad = await WAITF(pg, () => /Couldn’t send/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 6000);
  o.state = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), btns: [...document.querySelectorAll('#qstrip button')].map(b => b.textContent.trim()), badge: ((document.querySelector('#gal .ph[data-ph^="q:"] .qb') || {}).textContent || ''), ts: window.__calls.uploads.map(u => u.t), toast: (document.getElementById('toast') || {}).textContent || '' }));
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 4000 }).catch(() => null), CLK15(pg, '#qstrip [data-qsave]')]);
  if (dl) { try { const p = await dl.path(); o.saved = { name: dl.suggestedFilename(), same: fs.readFileSync(p).equals(JPF(3).buffer) }; } catch (e) { o.saved = { err: String(e).slice(0, 80) }; } }
  await pg.evaluate(() => { window.__upFail = false; }).catch(() => {});
  o.retry = await CLK15(pg, '#qstrip [data-qretry]');
  o.landed = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 6000);
});
{ const o = LD['backoff'] || {}, s = o.state || {}, ts = Array.isArray(s.ts) ? s.ts : [], gaps = ts.slice(1, 5).map((t, i) => t - ts[i]), want = [40, 100, 300, 1200];
  ok(ts.length >= 5 && gaps.length === 4 && gaps.every((x, i) => x >= want[i] - 5 && x <= want[i] + 600), 'perch 15 (3): a send that fails is tried again after 2 s, 5 s, 15 s and 60 s (then every 2 minutes), here at 1/50 speed', { gaps, tries: ts.length });
  ok(o.bad && /^Couldn’t send 1 photo/.test(s.strip || '') && (s.btns || []).join('|') === 'Retry|Save to phone' && s.badge === 'Couldn’t send' && !/Not saved|Saved 0/.test(s.toast || ''), 'perch 15 (4): after 5 failed tries the strip says "Couldn’t send" with Retry and Save to phone, the photo carries the same tag, and no toast stands in for it', s);
  ok(!!o.saved && o.saved.same === true && /^perch-photo-.*\.jpg$/.test(o.saved.name || ''), 'perch 15 (4): Save to phone downloads the original file, byte for byte', o.saved || null);
  ok(o.retry && o.landed, 'perch 15 (4): Retry sends it once the trouble is gone, and the strip goes', { retry: o.retry, landed: o.landed }); }

/* 4: the strip on a phone, an iPad, a computer and a 3440 monitor, with no signal: above the bottom bar (or at the
   foot beside the side menu and the chat), its words, 44px buttons, 11px text, 4.5:1, never over the page's end */
const STRIPRUN15 = (key, o2, desk, viewer) => RUN15(key, {}, [], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector(desk ? '#side .drow' : '#home .pcard'); o.open = await OPEN15(pg, 'a1', desk);
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.net0 = await STRIP15(pg);
  const FACTS = () => EV15(pg, () => [...document.querySelectorAll('.fact')].map(f => f.textContent.replace(/\s+/g, ' ').trim()));
  if (desk) o.facts0 = await FACTS();
  await pg.setInputFiles('#libIn', JPF(4)); await WAITF(pg, () => /1 photo waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000); o.one = await STRIP15(pg);
  await pg.setInputFiles('#libIn', JPF(5)); await WAITF(pg, () => /2 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000); o.two = await STRIP15(pg);
  if (desk) o.facts = await FACTS();
  o.floor = await EV15(pg, FLOOR, '#qstrip'); o.contrast = await EV15(pg, CONTRAST, '#qstrip');
  await pg.evaluate(() => window.scrollTo(0, 1e7)).catch(() => {}); await pg.waitForTimeout(300);
  o.cover = await EV15(pg, () => { const s = document.getElementById('qstrip'), e = document.getElementById('earlier'); if (!s || !e) return { missing: [s ? '' : '#qstrip', e ? '' : '#earlier'].filter(Boolean).join() }; return { earlierBottom: Math.round(e.getBoundingClientRect().bottom), stripTop: Math.round(s.getBoundingClientRect().top) }; });
  await pg.evaluate(() => window.scrollTo(0, 0)).catch(() => {}); await pg.waitForTimeout(150);
  if (viewer) {
    o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]');
    o.viewer = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { head: (v.querySelector('.shead b') || {}).textContent || '', cap: (v.querySelector('.cap') || {}).textContent || '', img: ((v.querySelector('.pic img') || {}).src || '').slice(0, 5), btns: [...v.querySelectorAll('.vacts button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) }; }) } : null; });
    await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(150); o.vclosed = await EV15(pg, () => !document.getElementById('viewer'));
  }
  if (!desk) { await CLK15(pg, '.tabbar [data-go="took"]'); await pg.waitForTimeout(300); o.took = await STRIP15(pg); }
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.inserts.filter(i => i.table === 'project_photos').length === 2, null, 10000);
}, o2);
await STRIPRUN15('the strip on a phone', {}, false, true);
await STRIPRUN15('the strip on an iPad', { vp: { width: 1194, height: 834 }, touch: true }, false, false);
await STRIPRUN15('the strip at a computer', { vp: DESK }, true, false);
await STRIPRUN15('the strip on a 3440 monitor', { vp: WIDE }, true, false);
for (const [k, desk] of [['the strip on a phone', false], ['the strip on an iPad', false], ['the strip at a computer', true], ['the strip on a 3440 monitor', true]]) {
  const o = LD[k] || {}, one = o.one || {}, two = o.two || {}, f = o.floor || {}, ct = o.contrast || {}, cv = o.cover || {}, tk = o.took || {};
  const NET = /^No signal\. You’re still signed in\. Photos will send when it’s back\./;
  const at = desk ? Math.abs(two.bottom - two.vh) <= 1 && two.left === 340 && two.right === two.vw - 400 : Math.abs(two.bottom - two.tbTop) <= 1 && two.left === 0 && two.right === two.vw;
  /* after the review: on a phone the strip is one row (56px at most): the short no-signal line alone, then "No signal ·
     1 photo waiting" and "No signal · 2 photos waiting · Retry all"; wider screens keep the whole line above the row */
  const words = k === 'the strip on a phone'
    ? !!o.net0 && o.net0.text === 'No signal. You’re still signed in.' && o.net0.h <= 56 && one.text === 'No signal · 1 photo waiting' && one.h <= 56 && two.text === 'No signal · 2 photos waiting · Retry all' && two.h <= 56 && tk.text === two.text && tk.h <= 56
    : !!o.net0 && NET.test(o.net0.text || '') && NET.test(one.text || '') && /1 photo waiting$/.test(one.text || '') && NET.test(two.text || '') && /2 photos waiting\s*·\s*Retry all$/.test(two.text || '') && (desk || /2 photos waiting/.test(tk.text || ''));
  ok(words && (two.btns || []).join('|') === 'Retry all' && at && (desk || Math.abs(tk.bottom - tk.tbTop) <= 1) && o.sent,
    'perch 15 (4): ' + k.replace('the strip ', '') + ', with no signal the strip says so, then "1 photo waiting", then "2 photos waiting · Retry all", ' + (desk ? 'at the foot of the page between the side menu and the chat' : 'just above the bottom bar, on To OK too') + (k === 'the strip on a phone' ? '; after the review, on a phone in one row of 56px at most ("No signal · 2 photos waiting · Retry all")' : '') + '; back online both send and it goes', { net0: o.net0, one, two, took: desk ? undefined : tk, sent: o.sent });
  ok(Array.isArray(f.bad) && f.bad.length === 0 && Array.isArray(f.tiny) && f.tiny.length === 0 && Array.isArray(ct.low) && ct.low.length === 0 && ct.n >= 2 && cv.earlierBottom != null && cv.earlierBottom <= cv.stripTop + 1,
    'perch 15 (4): ' + k.replace('the strip ', '') + ', the strip\'s buttons are 44px, its text 11px or more and 4.5:1 or more, and the end of the page (Show earlier) scrolls clear of it', { floor: f, contrast: ct.low ? { n: ct.n, low: ct.low } : ct, cover: cv });
}
{ const num = (a, w) => { const s = (Array.isArray(a) ? a : []).find(x => x.startsWith(w)); return s == null ? null : parseInt(s.slice(w.length), 10); };
  const fs2 = ['the strip at a computer', 'the strip on a 3440 monitor'].map(k => ({ k, f0: (LD[k] || {}).facts0, f1: (LD[k] || {}).facts }));
  ok(fs2.every(x => num(x.f0, 'Photos') === 130 && num(x.f1, 'Photos') === 132 && num(x.f1, 'Added today') === num(x.f0, 'Added today') + 2 && (x.f1 || []).some(s => /^Last photo\s*just now$/.test(s))),
    'perch 15 (2): at a computer the facts above the photos count the waiting photos too (Photos 130 to 132, Added today up by 2, Last photo just now), on 1720 and 3440', fs2); }
{ const o = LD['the strip on a phone'] || {}, v = o.viewer || {};
  ok(o.vopen && v.head === 'Waiting to send' && /^Kept on this phone until it reaches Cardinal\./.test(v.cap || '') && v.img === 'blob:' && (v.btns || []).map(b => b.t).join('|') === 'Retry|Save to phone' && (v.btns || []).every(b => b.w >= 44 && b.h >= 44) && o.vclosed === true,
    'perch 15 (2, 4): a waiting photo opens from the phone\'s copy, says "Waiting to send" and "Kept on this phone until it reaches Cardinal.", with Retry and Save to phone (44px); Esc closes it', { vopen: o.vopen, viewer: v, closed: o.vclosed }); }

/* 5: Perch's own service worker, over http: opens with no signal, signed in, on the last list */
LD['service worker'] = {};
try { const o = LD['service worker']; const dir = path.dirname(file);
  /* after the review: the page can be answered with a server error (503) or not at all (hang), and /api/x answers */
  let SWMODE = 'ok'; const HUNG = [];
  const srv = http.createServer((q, s) => { const u = decodeURIComponent((q.url || '').split('?')[0]); let p = null;
    if ((u === '/perch/' || u === '/perch/index.html') && SWMODE === '503') { s.writeHead(503, { 'content-type': 'text/html', 'cache-control': 'no-store' }); return s.end('<!doctype html><title>down</title><p id="down">Service Unavailable</p>'); }
    if ((u === '/perch/' || u === '/perch/index.html') && SWMODE === 'hang') { HUNG.push(s); return; }
    if (u === '/api/x') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end('{"api":1}'); }
    if (u === '/perch/' || u === '/perch/index.html') p = file; else if (/^\/perch\/[a-z0-9._-]+$/i.test(u)) p = path.join(dir, u.slice(7));
    if (!p || !fs.existsSync(p) || !fs.statSync(p).isFile()) { s.writeHead(404, { 'cache-control': 'no-store' }); return s.end('no'); }
    const ext = path.extname(p).toLowerCase(); s.writeHead(200, { 'content-type': ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'application/javascript' : ext === '.json' ? 'application/json' : ext === '.png' ? 'image/png' : 'application/octet-stream', 'cache-control': 'no-store' }); s.end(fs.readFileSync(p)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const BASE = 'http://127.0.0.1:' + srv.address().port;
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.route('**/*', r => { const u = r.request().url(); return u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: /supabase-js|\.js(\?|$)/.test(u) ? 'application/javascript' : 'text/css', body: '' }); });
  await T('perch 15: the service worker', async () => {
    const pg = await PG14(c, {}, [], 'p15 sw');
    await pg.goto(BASE + '/perch/'); o.home = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 8000);
    o.reg = await EV15(pg, () => navigator.serviceWorker ? Promise.race([navigator.serviceWorker.ready.then(r => r.scope), new Promise(r => setTimeout(() => r(null), 5000))]) : null);
    await pg.reload().catch(() => {}); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 8000);
    o.ctl = await EV15(pg, () => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
    await c.setOffline(true);
    try { await pg.reload({ timeout: 8000 }); o.off = 'ok'; } catch (e) { o.off = String(e).slice(0, 100); }
    o.offHome = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal\. You’re still signed in\./.test(((document.getElementById('qstrip') || {}).innerText || '')) && !document.getElementById('si'), null, 8000);
    await c.setOffline(false); await pg.waitForTimeout(200);
    /* after the review: the page itself asks for Cardinal's /api and the database (a supabase address); neither may be
       kept. Then the server answers the page with a 503, then not at all: Perch opens from the kept copy both times */
    o.asked = await EV15(pg, async () => { const a = await fetch('/api/x').then(r => r.status, e => 'err'); const b = await fetch('https://abcdefgh.supabase.co/rest/v1/projects?select=id', { mode: 'no-cors' }).then(r => r.type, e => 'err'); return [a, b]; });
    await pg.waitForTimeout(400);
    o.caches = await EV15(pg, async () => { const out = []; for (const k of await caches.keys()) { const cc = await caches.open(k); for (const r of await cc.keys()) out.push(k + ' ' + r.url); } return out; });
    SWMODE = '503';
    try { await pg.reload({ timeout: 8000 }); o.r503 = 'ok'; } catch (e) { o.r503 = String(e).slice(0, 100); }
    o.home503 = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && !document.getElementById('down'), null, 6000);
    SWMODE = 'hang'; const th = Date.now();
    try { await pg.reload({ timeout: 9000 }); o.rHang = 'ok'; } catch (e) { o.rHang = String(e).slice(0, 100); }
    o.homeHang = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6, null, 4000); o.hangMs = Date.now() - th;
    SWMODE = 'ok';
  });
  HUNG.forEach(s => { try { s.destroy(); } catch (e) {} });
  try { execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'sw.js'], { cwd: process.cwd(), stdio: 'ignore' }); o.rootSw = true; } catch (e) { o.rootSw = false; }
  await c.close().catch(() => {}); srv.close(); } catch (e) { ok(false, 'perch 15: the service-worker check could not run on this build: ' + String(e).slice(0, 160)); }
{ const o = LD['service worker'] || {}, cs = Array.isArray(o.caches) ? o.caches : [];
  ok(o.home && typeof o.reg === 'string' && /\/perch\/$/.test(o.reg) && o.ctl === true && o.off === 'ok' && o.offHome && cs.some(u => / http:\/\/127\.0\.0\.1:\d+\/perch\/$/.test(u)) && Array.isArray(o.asked) && o.asked[0] === 200 && o.asked[1] === 'opaque' &&!cs.some(u => /supabase\.(co|in)\/|\/api\/|\/rest\/v1|\/storage\/v1|\/auth\/v1|realtime/.test(u)) && o.rootSw === true,
    'perch 15 (5): Perch registers its own service worker (scope /perch/); reloaded with no signal it opens from the kept copy, signed in, on the last client list with "No signal. You’re still signed in."; after the page itself asked for /api/x and a supabase address, neither is kept (nothing from the database, sign-in, storage or /api); the Cardinal app\'s /sw.js is unchanged', Object.assign({}, o, { caches: cs.slice(0, 12) }));
  ok(o.r503 === 'ok' && o.home503 && o.rHang === 'ok' && o.homeHang && o.hangMs < 8000,
    'perch 15 (5, after the review): when the server answers the page with an error (503) Perch opens from its kept copy, not the error page; when it does not answer at all Perch opens from the kept copy after about 3.5 s, not a blank wait', { r503: o.r503, home503: o.home503, rHang: o.rHang, homeHang: o.homeHang, hangMs: o.hangMs }); }

/* 7: the field test. No signal, 5 photos through the real camera input, Perch closed and opened again with no signal,
   then the signal back */
await RUN15('field test', { __qdbName: 'perch-queue-field15' }, [], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(200);
  o.n = [];
  for (let k = 0; k < 5; k++) { await pg.setInputFiles('#camIn', JPF(6 + k, 'cam' + k + '.jpg')); o.n.push(await WAITF(pg, (n) => new RegExp('^(No signal · )?' + n + ' photos? waiting').test(((((document.getElementById('qstrip') || {}).querySelector || (() => null)).call(document.getElementById('qstrip') || document, '.qrow') || {}).textContent || '').trim()), k + 1, 3000)); }
  o.ins0 = await EV15(pg, () => window.__calls.inserts.length);
  await pg.close();
  const p2 = await PG14(c, { __qdbName: 'perch-queue-field15' }, [], 'p15 field test (2)');
  await p2.goto(P15).catch(e => { o.gotoErr = String(e).slice(0, 100); });
  o.home = await WAITF(p2, () => document.querySelectorAll('#home .pcard').length === 6, null, 8000);
  /* after the review: on a phone the strip is one row with no signal */
  o.strip = await WAITF(p2, () => { const s = document.getElementById('qstrip'), t = s ? s.innerText.replace(/\s+/g, ' ').trim() : ''; return t === 'No signal · 5 photos waiting · Retry all' && s.getBoundingClientRect().height <= 56; }, null, 6000);
  o.stripText = await EV15(p2, () => { const s = document.getElementById('qstrip'); return s ? { t: s.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(s.getBoundingClientRect().height) } : null; });
  o.upd = await EV15(p2, () => ({ hupdQ: document.querySelectorAll('#hupd .qb').length, signin: !!document.getElementById('si') }));
  await CLK15(p2, '.hsec [data-go="recents"]');
  o.rec = await WAITF(p2, () => document.querySelectorAll('#rec .ph .qb').length === 4 && /added 5 photos/.test((document.getElementById('rec') || {}).textContent || ''), null, 4000);
  await CLK15(p2, '.tabbar [data-go="home"]'); await WAITF(p2, () => !!document.querySelector('#home .pcard'), null, 4000);
  o.open2 = await OPEN15(p2, 'a1');
  o.gal = await EV15(p2, () => ({ q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, badges: [...document.querySelectorAll('#gal .ph[data-ph^="q:"] .qb')].map(b => b.textContent).join('|'), imgs: [...document.querySelectorAll('#gal .ph[data-ph^="q:"] img')].filter(i => /^blob:/.test(i.src)).length }));
  await c.setOffline(false);
  o.sent = await WAITF(p2, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 5 && !document.getElementById('qstrip'), null, 20000);
  await p2.waitForTimeout(700);
  o.calls = await EV15(p2, () => { const ins = window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.row); return { ins: ins.length, ups: window.__calls.uploads.length, upPaths: new Set(window.__calls.uploads.map(u => u.path)).size, shas: new Set(ins.map(r => r.original_sha256)).size, paths: new Set(ins.map(r => r.storage_path)).size, lat: ins.filter(r => Math.abs(r.lat - 39.8876) < 1e-6).length, cam: ins.filter(r => r.source === 'camera' && !!r.taken_at).length, by: [...new Set(ins.map(r => r.created_by))].join() }; });
  o.gal2 = await EV15(p2, () => ({ q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim() }));
});
{ const o = LD['field test'] || {}, k = o.calls || {}, gl = o.gal || {};
  ok(Array.isArray(o.n) && o.n.length === 5 && o.n.every(Boolean) && o.ins0 === 0, 'perch 15 (7, field test): with no signal, 5 photos through the real camera input each join the queue at once (the strip counts 1 to 5) and nothing is sent', { n: o.n, ins: o.ins0 });
  ok(o.home && o.strip && !(o.upd || {}).signin && (o.upd || {}).hupdQ >= 1 && o.rec && gl.q === 5 && gl.imgs === 5 && /^(Waiting\|){4}Waiting$/.test(gl.badges || ''), 'perch 15 (7, field test): closed and opened again with no signal, Perch opens signed in on the last client list with "No signal · 5 photos waiting · Retry all" (one row on the phone), and the 5 photos show tagged Waiting in the client\'s photos, in Updates and in Recents ("added 5 photos"), from the copies on the phone', { home: o.home, strip: o.strip, stripText: o.stripText, upd: o.upd, rec: o.rec, gal: gl, gotoErr: o.gotoErr });
  ok(o.sent && k.ins === 5 && k.ups === 15 && k.upPaths === 15 && k.shas === 5 && k.paths === 5 && k.lat === 5 && k.cam === 5 && k.by === 'rep@cardinal.test' && (o.gal2 || {}).q === 0 && (o.gal2 || {}).all === 'All 135', 'perch 15 (7, field test): back online all 5 land exactly once (5 rows, 15 files, each with its place and time), the strip goes and the client counts 135', { sent: o.sent, calls: k, gal2: o.gal2 }); }

/* 1, 7: exactly once against a server that fails an insert once, loses an insert's answer, or loses an upload's answer */
const H15 = (key, set) => RUN15(key, { __srvMode: true, PERCH_Q_SCALE: 0.05 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(11));
  o.done = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.uploads.length >= 3, null, 10000); await pg.waitForTimeout(500);
  o.srv = { rows: SRV15.rows.length, objs: Object.keys(SRV15.objs).length, ups: SRV15.ups.length, ins: SRV15.ins, removed: SRV15.removed.length };
}, { srv: set });
await H15('an insert that fails once', { insertFail: 1 });
await H15('an insert whose answer is lost', { insertLost: 1 });
await H15('an upload whose answer is lost', { uploadLost: 1 });
{ const a = LD['an insert that fails once'] || {}, b = LD['an insert whose answer is lost'] || {}, u = LD['an upload whose answer is lost'] || {};
  ok(a.done && !!a.srv && a.srv.rows === 1 && a.srv.ins === 2 && a.srv.objs === 3 && a.srv.ups === 3 && a.srv.removed === 0, 'perch 15 (1, 7): an insert that fails once after the uploads is tried again without sending the files again, and gives exactly 1 row', a.srv || a);
  ok(b.done && !!b.srv && b.srv.rows === 1 && b.srv.ins === 1 && b.srv.objs === 3 && b.srv.removed === 0, 'perch 15 (1): an insert that reached the database but whose answer was lost is found by its path and not written twice', b.srv || b);
  ok(u.done && !!u.srv && u.srv.rows === 1 && u.srv.objs === 3 && u.srv.ups === 4 && u.srv.removed === 0, 'perch 15 (1): an upload that reached storage but whose answer was lost: the next try finds the file there ("already exists", checked by name and size) and goes on: one copy of each file, 1 row', u.srv || u); }

/* 3, 7: two tabs on one phone send one photo at a time between them, each photo once (with navigator.locks, and with
   the lease kept in the queue when a browser has no locks) */
const I15 = async (key, dbName, extra) => { LD[key] = {}; const o = LD[key]; let c = null;
  try { c = await CTX15({ srv: { delay: 150 } }); const flags = { __srvMode: true, __qdbName: dbName, PERCH_Q_SCALE: 0.05 };
    const p1 = await PG14(c, flags, extra, 'p15 ' + key), p2 = await PG14(c, flags, extra, 'p15 ' + key + ' (2)');
    await T('perch 15: ' + key, async () => {
      await Promise.all([p1.goto(P15), p2.goto(P15)]); await p1.waitForSelector('#home .pcard'); await p2.waitForSelector('#home .pcard');
      o.open = [await OPEN15(p1, 'a1'), await OPEN15(p2, 'a1')];
      o.locks = await EV15(p1, () => !!navigator.locks);
      await Promise.all([p1.setInputFiles('#libIn', [JPF(12, 'two-a.jpg'), JPF(13, 'two-b.jpg')]), p2.setInputFiles('#libIn', [JPF(0, 'two-c.jpg'), JPF(1, 'two-d.jpg')])]);
      const t0 = Date.now(); while (SRV15.rows.length < 4 && Date.now() - t0 < 20000) await new Promise(r => setTimeout(r, 100));
      await WAITF(p1, () => !document.getElementById('qstrip'), null, 4000); await WAITF(p2, () => !document.getElementById('qstrip'), null, 4000); await p1.waitForTimeout(300);
      o.srv = { rows: SRV15.rows.length, paths: new Set(SRV15.rows.map(r => r.storage_path)).size, objs: Object.keys(SRV15.objs).length, ups: SRV15.ups.length, ins: SRV15.ins, maxIn: SRV15.maxIn };
      o.strips = [await EV15(p1, () => !!document.getElementById('qstrip')), await EV15(p2, () => !!document.getElementById('qstrip'))];
    }); } catch (e) { ok(false, 'perch 15: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); }
  if (c) await c.close().catch(() => {}); };
const NOLOCKS15 = () => { try { Object.defineProperty(Navigator.prototype, 'locks', { get() { return undefined; }, configurable: true }); } catch (e) {} };
await I15('two tabs', 'perch-queue-two15');
await I15('two tabs, no navigator.locks', 'perch-queue-two15b', [NOLOCKS15]);
for (const k of ['two tabs', 'two tabs, no navigator.locks']) { const o = LD[k] || {}, s = o.srv || {};
  ok(s.rows === 4 && s.paths === 4 && s.objs === 12 && s.ups === 12 && s.ins === 4 && s.maxIn === 1 && (o.strips || []).join() === 'false,false' && o.locks === (k === 'two tabs'),
    'perch 15 (3, 7): ' + (k === 'two tabs' ? 'two tabs on one phone' : 'two tabs on a browser with no navigator.locks (a lease kept in the queue instead)') + ' send one photo at a time between them, each once: 4 photos added in both tabs at once give 4 rows and 12 files, and both strips go', o); }

/* 1, 5: a photo queued by one person is never sent after someone else signs in; sign-out works with no signal */
await RUN15('another person signs in', { __auth: 1 }, [], async (pg, o, c) => {
  const SIGNIN = async (email) => { await WAITF(pg, () => !!document.getElementById('si'), null, 5000); await pg.fill('#siEmail', email).catch(() => {}); await pg.fill('#siPass', 'x').catch(() => {}); await CLK15(pg, '#si .primary'); return WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000); };
  const OUT = async () => { await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="signout"]'); return WAITF(pg, () => !!document.getElementById('si'), null, 6000); };
  await pg.goto(P15); o.inA = await SIGNIN('rep@cardinal.test');
  o.open = await OPEN15(pg, 'a1'); await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', JPF(2, 'a.jpg')); o.q = await WAITF(pg, () => /1 photo waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  o.outA = await OUT();
  o.store = await EV15(pg, () => ({ auth: localStorage.getItem('cr-perch-auth'), last: localStorage.getItem('perch.last.rep@cardinal.test'), strip: !!document.getElementById('qstrip') }));
  await c.setOffline(false); await pg.waitForTimeout(200);
  o.inB = await SIGNIN('crew@cardinal.test'); await pg.waitForTimeout(1500);
  o.asB = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'project_photos').length, ups: window.__calls.uploads.length, note: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim() }));
  o.outB = await OUT(); o.inA2 = await SIGNIN('rep@cardinal.test');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000);
  o.row = await EV15(pg, () => { const r = (window.__calls.inserts.find(i => i.table === 'project_photos') || {}).row || {}; return { by: r.created_by, who: r.taken_by, n: window.__calls.inserts.filter(i => i.table === 'project_photos').length }; });
});
{ const o = LD['another person signs in'] || {}, s = o.store || {}, b = o.asB || {};
  ok(o.inA && o.q && o.outA && s.auth === null && s.last === null && !s.strip, 'perch 15 (5): signing out with no signal still signs out: the kept sign-in and the kept client list leave the phone (the waiting photo stays in the queue)', { q: o.q, out: o.outA, store: s });
  ok(o.inB && b.ins === 0 && b.ups === 0 && /1 photo waits for Rep to sign in\./.test(b.note || ''), 'perch 15 (1): a photo queued by one person is never sent after someone else signs in on that phone; the strip says whose sign-in it waits for', b);
  ok(o.inA2 && o.sent && !!o.row && o.row.by === 'rep@cardinal.test' && o.row.who === 'rep' && o.row.n === 1, 'perch 15 (1): when the person who took it signs in again it is sent as theirs, once', o.row); }

/* 5: a sign-in whose refresh fails with no signal stays signed in, on the kept list; sign-out still clears it */
await RUN15('a sign-in that cannot refresh', { __auth: 1, __expired: 1 }, [() => { try { if (!sessionStorage.getItem('k15')) { sessionStorage.setItem('k15', '1'); localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: 'rep@cardinal.test' } })); } } catch (e) {} }], async (pg, o, c) => {
  await pg.goto(P15); o.home = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000);
  await c.setOffline(true); await pg.reload().catch(() => {});
  o.off = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal\. You’re still signed in\./.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 6000);
  o.state = await EV15(pg, () => ({ signin: !!document.getElementById('si'), user: !!window.Perch.state.user, auth: !!localStorage.getItem('cr-perch-auth') }));
  await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="signout"]'); o.out = await WAITF(pg, () => !!document.getElementById('si'), null, 5000);
  o.after = await EV15(pg, () => ({ auth: localStorage.getItem('cr-perch-auth'), last: localStorage.getItem('perch.last.rep@cardinal.test') }));
  await c.setOffline(false);
});
{ const o = LD['a sign-in that cannot refresh'] || {}, s = o.state || {}, a = o.after || {};
  ok(o.home && o.off && !s.signin && s.user && s.auth && o.out && a.auth === null && a.last === null, 'perch 15 (5): when the sign-in cannot be refreshed for want of a signal Perch stays signed in on the kept client list (not the sign-in screen); signing out then clears both', o); }

/* 6: on a phone and an iPad the camera opens straight away; the place starts loading with the client page and on the press */
const CAMRUN15 = (key, o2) => RUN15(key, {}, [CLICKS], async (pg, o) => {
  const CL = () => EV15(pg, () => { const c = (window.__clicked || []).slice(); if (window.__clicked) window.__clicked.length = 0; return { clicked: c.join(), sheet: !!document.getElementById('pick'), pid: window.Perch.state.pid, geo: window.__geoCalls }; });
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); await pg.waitForTimeout(300); await CL();
  const g0 = await EV15(pg, () => window.__geoCalls);
  o.open = await OPEN15(pg, 'a1'); await pg.waitForTimeout(200);
  o.onOpen = (await EV15(pg, () => window.__geoCalls)) - g0;
  await CLK15(pg, '#shoot'); await pg.waitForTimeout(250); o.shoot = await CL(); o.shootGeo = (o.shoot.geo || 0) - g0 - o.onOpen; await UNSHEET15(pg);
  o.lib = await EV15(pg, () => { const b = document.getElementById('libBtn'); return b ? { t: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height) } : null; });
  await CLK15(pg, '#libBtn'); await pg.waitForTimeout(150); o.libc = await CL();
  await CLK15(pg, '.tabbar [data-go="home"]'); await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('[data-cam="f6"]'), null, 4000); await CL();
  await CLK15(pg, '[data-cam="f6"]'); await WAITF(pg, () => /Test Fir/.test((document.querySelector('.top h1') || {}).textContent || ''), null, 5000); await pg.waitForTimeout(250); o.card = await CL(); await UNSHEET15(pg);
  await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 4000);
  await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.querySelector('#pick [data-choose="b2"]'), null, 3000); await CL();
  await CLK15(pg, '#pick [data-choose="b2"]'); await WAITF(pg, () => /Test Birch/.test((document.querySelector('.top h1') || {}).textContent || ''), null, 5000); await pg.waitForTimeout(250); o.choose = await CL(); await UNSHEET15(pg);
}, o2);
await CAMRUN15('the camera on a phone');
await CAMRUN15('the camera on an iPad', { vp: { width: 1194, height: 834 }, touch: true });
for (const k of ['the camera on a phone', 'the camera on an iPad']) { const o = LD[k] || {}, s = o.shoot || {}, cd = o.card || {}, ch = o.choose || {}, w = k === 'the camera on a phone' ? 'on a phone' : 'on an iPad (phone layout)';
  ok(o.open && o.onOpen >= 1 && s.clicked === 'camIn' && !s.sheet && o.shootGeo >= 1 && cd.clicked === 'camIn' && !cd.sheet && cd.pid === 'f6' && ch.clicked === 'camIn' && !ch.sheet && ch.pid === 'b2',
    'perch 15 (6): ' + w + ' the client page\'s camera, a client card\'s camera and the chooser open the camera straight away with no sheet; the place starts loading when the client page opens and again on the press', o);
  ok(!!o.lib && o.lib.t === 'From phone' && o.lib.h >= 44 && (o.libc || {}).clicked === 'libIn', 'perch 15 (6): ' + w + ' a From phone button (44px) by Gallery opens the phone\'s photos straight away', { lib: o.lib, libc: o.libc }); }

/* 6: a photo never waits for the place: a slow one is filled in, one that never comes is left out after the limit */
const PLACE15 = (key, flags, ms) => RUN15(key, flags, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#camIn', JPF(3, 'place.jpg'));
  o.q = await WAITF(pg, () => /1 photo waiting|Sending…/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 900);
  o.early = await EV15(pg, () => window.__calls.inserts.length);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, ms);
  o.row = await EV15(pg, () => { const r = (window.__calls.inserts.find(i => i.table === 'project_photos') || {}).row || {}; return { lat: r.lat, acc: r.place_accuracy_m, taken: !!r.taken_at }; });
});
await PLACE15('a slow place', { __geoDelay: 1500 }, 8000);
await PLACE15('a place that never comes', { __geoHang: true, PERCH_PLACE_MS: 1500 }, 6000);
{ const a = LD['a slow place'] || {}, b = LD['a place that never comes'] || {};
  ok(a.q && a.early === 0 && a.sent && !!a.row && Math.abs(a.row.lat - 39.8876) < 1e-6 && a.row.acc === 7 && a.row.taken, 'perch 15 (6): a camera photo joins the queue at once while the place is still coming, and is sent with the place when it comes', a);
  ok(b.q && b.early === 0 && b.sent && !!b.row && b.row.lat === null && b.row.taken, 'perch 15 (6): when the place never comes the photo is not held: after the limit (about 20 s, 1.5 s here) it is sent without one', b); }

/* 1: the same picture added twice to one client is kept once */
await RUN15('the same photo twice', {}, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(4, 'one.jpg')); o.first = await WAITF(pg, () => window.__calls.inserts.length === 1 && !document.getElementById('qstrip'), null, 8000);
  await pg.waitForTimeout(400);
  await pg.setInputFiles('#libIn', JPF(4, 'again.jpg')); o.second = await WAITF(pg, () => /already saved/.test((document.getElementById('toast') || {}).textContent || '') && !document.getElementById('qstrip'), null, 8000);
  await pg.waitForTimeout(400);
  o.k = await EV15(pg, () => ({ ins: window.__calls.inserts.filter(i => i.table === 'project_photos').length, ups: window.__calls.uploads.length, toast: (document.getElementById('toast') || {}).textContent || '', q: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim() }));
});
{ const o = LD['the same photo twice'] || {}, k = o.k || {};
  ok(o.first && o.second && k.ins === 1 && k.ups === 3 && k.toast === 'That photo was already saved for this client.' && k.q === 0 && k.all === 'All 131', 'perch 15 (1): the same picture added again to the same client is found by its fingerprint before anything is sent: one row, three files, and "That photo was already saved for this client."', k); }

/* 3: coming back to Perch tries a waiting photo at once */
await RUN15('coming back to Perch', { __upFailN: 1 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(5, 'back.jpg'));
  o.failed = await WAITF(pg, () => window.__upFailN === 0 && window.__calls.uploads.length === 1, null, 4000); await pg.waitForTimeout(250);
  o.before = await EV15(pg, () => window.__calls.inserts.length);
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))).catch(() => {});
  o.fast = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 1200);
});
{ const o = LD['coming back to Perch'] || {};
  ok(o.failed && o.before === 0 && o.fast, 'perch 15 (3): when Perch is shown again a waiting photo is tried at once, not after its 2 s pause', o); }

/* ---- after the review (5 Dec): the problems the verifiers confirmed, each with a check that is red without its fix ---- */
const STRIPOF15 = () => ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim();
const SIGNIN15 = async (pg, email) => { await WAITF(pg, () => !!document.getElementById('si'), null, 5000); await pg.fill('#siEmail', email).catch(() => {}); await pg.fill('#siPass', 'x').catch(() => {}); await CLK15(pg, '#si .primary'); return WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000); };
const SIGNOUT15 = async (pg) => { await CLK15(pg, '#menuBtn'); await CLK15(pg, '#drawer [data-go="signout"]'); return WAITF(pg, () => !!document.getElementById('si'), null, 8000); };
/* the phone's own database failing: a read of the queue (__idbReadFail), or storage full when a file is written (__quota) */
const IDBFAULT15 = () => { try { const T0 = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (names, mode) { const ns = [].concat(names); if (window.__idbReadFail && (mode || 'readonly') === 'readonly' && ns.includes('items')) throw new DOMException('The read failed.', 'UnknownError'); return T0.apply(this, arguments); };
  const P0 = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { if (window.__quota && this.name === 'blobs') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); return P0.apply(this, arguments); }; } catch (e) {} };
const KEEP15 = () => { try { if (!localStorage.getItem('cr-perch-auth')) localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: 'rep@cardinal.test' } })); } catch (e) {} };

/* A: signing out while a photo is being sent */
await RUN15('signing out while a photo is sending', { __auth: 1, __srvMode: true, PERCH_Q_SCALE: 0.05 }, [], async (pg, o) => {
  await pg.goto(P15); o.inA = await SIGNIN15(pg, 'rep@cardinal.test'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(7, 'mid.jpg'));
  o.started = await WAITF(pg, () => window.__calls.uploads.length >= 1, null, 4000);
  o.outA = await SIGNOUT15(pg);
  o.inB = await SIGNIN15(pg, 'crew@cardinal.test'); await pg.waitForTimeout(1500);
  o.asB = await EV15(pg, () => ({ ups: window.__calls.uploads.map(u => u.as), ins: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.as) }));
  o.outB = await SIGNOUT15(pg); o.inA2 = await SIGNIN15(pg, 'rep@cardinal.test');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000); await pg.waitForTimeout(400);
  o.all = await EV15(pg, () => ({ ups: window.__calls.uploads.map(u => u.as), ins: window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.as) }));
  o.srv = { rows: SRV15.rows.length, objs: Object.keys(SRV15.objs).length };
}, { srv: { delay: 700 } });
{ const o = LD['signing out while a photo is sending'] || {}, a = o.all || {}, b = o.asB || {};
  ok(o.started && o.outA && o.inB && Array.isArray(b.ups) && b.ups.length >= 1 && b.ups.every(x => x === 'rep@cardinal.test') && Array.isArray(b.ins) && b.ins.length === 0 && o.inA2 && o.sent && Array.isArray(a.ups) && a.ups.every(x => x === 'rep@cardinal.test') && (a.ins || []).join() === 'rep@cardinal.test' && !!o.srv && o.srv.rows === 1 && o.srv.objs === 3,
    'perch 15 (1, after the review): a photo being sent when its person signs out stops before its next step: no file and no row goes up under the next person\'s sign-in or under none; when they sign in again it is sent as theirs, once (1 row, 3 files)', { started: o.started, whileOthers: b, all: a, srv: o.srv }); }

/* B: a read of the queue that fails is never taken for an empty queue */
await RUN15('a queue read that fails', { PERCH_Q_SCALE: 0.05 }, [IDBFAULT15], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(150);
  await pg.setInputFiles('#libIn', [JPF(8, 'r1.jpg'), JPF(9, 'r2.jpg')]);
  o.q = await WAITF(pg, () => /2 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  await pg.evaluate(() => { window.__idbReadFail = true; document.dispatchEvent(new Event('visibilitychange')); }).catch(() => {});
  await pg.waitForTimeout(700);
  o.during = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), tiles: document.querySelectorAll('#gal .ph[data-ph^="q:"]').length, landed: window.Perch.queue.items().filter(m => m.lg).length }));
  await c.setOffline(false); await pg.waitForTimeout(800);
  o.ins0 = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length);
  await pg.evaluate(() => { window.__idbReadFail = false; }).catch(() => {});
  o.sent = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 2 && !document.getElementById('qstrip'), null, 6000);
});
{ const o = LD['a queue read that fails'] || {}, d = o.during || {};
  ok(o.q && /2 photos waiting/.test(d.strip || '') && d.tiles === 2 && d.landed === 0 && o.ins0 === 0 && o.sent,
    'perch 15 (1, after the review): when a read of the phone\'s queue fails nothing waiting is taken for sent (the strip still says "2 photos waiting", both stay tagged); while reads keep failing the sender tries again by itself, and both land once they work', { q: o.q, during: d, ins0: o.ins0, sent: o.sent }); }

/* C: storage full: the photo is only in memory, and Perch says so */
await RUN15('the phone storage is full', { __quota: true }, [IDBFAULT15], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(150);
  await pg.setInputFiles('#libIn', JPF(10, 'full.jpg'));
  o.warn = await WAITF(pg, () => /Phone storage is full: 1 photo is kept only while Perch is open\./.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  o.s = await EV15(pg, () => ({ strip: ((document.getElementById('qstrip') || {}).innerText || '').replace(/\s+/g, ' ').trim(), save: !!document.querySelector('#qstrip [data-qsave="mem"]'), toast: (document.getElementById('toast') || {}).textContent || '' }));
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 4000 }).catch(() => null), CLK15(pg, '#qstrip [data-qsave="mem"]')]);
  if (dl) { try { const p = await dl.path(); o.saved = fs.readFileSync(p).equals(JPF(10).buffer); } catch (e) { o.saved = String(e).slice(0, 80); } }
  o.floor = await EV15(pg, FLOOR, '#qstrip'); o.contrast = await EV15(pg, CONTRAST, '#qstrip');
  await c.setOffline(false);
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos') && !document.getElementById('qstrip'), null, 8000);
});
{ const o = LD['the phone storage is full'] || {}, s = o.s || {}, f = o.floor || {}, ct = o.contrast || {};
  ok(o.warn && s.save && /storage is full/.test(s.toast || '') && o.saved === true && Array.isArray(f.bad) && f.bad.length === 0 && Array.isArray(ct.low) && ct.low.length === 0 && o.sent,
    'perch 15 (1, after the review): when the phone\'s storage is full the photo kept only in memory is not silent: a toast and a strip row "Phone storage is full: 1 photo is kept only while Perch is open." with Save to phone (the file byte for byte, 44px, 4.5:1); back online it still sends', { s, saved: o.saved, floor: f, contrast: ct.low ? { n: ct.n, low: ct.low } : ct, sent: o.sent }); }

/* D: the database library comes late: the page stays where it is, and a camera's photo goes to the client it was opened for */
const MOVE15 = () => { window.__FAKECLIENT = window.PERCH_TEST_CLIENT; delete window.PERCH_TEST_CLIENT; };
await RUN15('the database library comes late', { __auth: 1 }, [KEEP15, CLICKS], async (pg, o, c) => {
  let phase = 0;
  await c.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'cache-control': 'no-store' }, body: phase === 0 ? '/* the library did not come */' : 'window.supabase = { createClient: function(){ return window.__FAKECLIENT; } };' }));
  await pg.goto(P15); o.home0 = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000);
  const p2 = await PG14(c, { __auth: 1 }, [KEEP15, CLICKS, MOVE15], 'p15 library late'); p2.setDefaultTimeout(8000);
  await pg.close();
  await p2.goto(P15);
  o.off = await WAITF(p2, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 8000);
  await CLK15(p2, '.pcard[data-pid="a1"]'); o.open = await WAITF(p2, () => ((document.querySelector('.top h1') || {}).textContent || '').trim() === 'Test Alder' && window.Perch.state.pid === 'a1', null, 5000);
  await CLK15(p2, '#shoot'); o.cam = await EV15(p2, () => (window.__clicked || []).join());
  phase = 1; await p2.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {});
  o.back = await WAITF(p2, () => !document.getElementById('qstrip') && window.Perch.state.offline === false, null, 6000); await p2.waitForTimeout(300);
  o.view = await EV15(p2, () => ({ view: window.Perch.state.view, pid: window.Perch.state.pid, h1: ((document.querySelector('.top h1') || {}).textContent || '').trim() }));
  await p2.setInputFiles('#camIn', JPF(11, 'late.jpg'));
  o.sent = await WAITF(p2, () => window.__calls.inserts.some(i => i.table === 'project_photos' && i.row.project_id === 'a1'), null, 8000);
  /* the page moves off the client while the camera is open: the photo still goes to a1 */
  await CLK15(p2, '#shoot'); await CLK15(p2, '.tabbar [data-go="home"]'); await WAITF(p2, () => !!document.querySelector('#home .pcard') && window.Perch.state.pid == null, null, 4000);
  await p2.setInputFiles('#camIn', JPF(12, 'moved.jpg'));
  o.moved = await WAITF(p2, () => window.__calls.inserts.filter(i => i.table === 'project_photos' && i.row.project_id === 'a1').length === 2, null, 8000);
  o.pids = await EV15(p2, () => window.__calls.inserts.filter(i => i.table === 'project_photos').map(i => i.row.project_id));
});
{ const o = LD['the database library comes late'] || {}, v = o.view || {};
  ok(o.home0 && o.off && o.open && /camIn/.test(o.cam || '') && o.back && v.view === 'profile' && v.pid === 'a1' && v.h1 === 'Test Alder' && o.sent,
    'perch 15 (5, after the review): when the database library arrives late (Perch opened on its stand-in and the kept list) the client page stays where it is, the live data comes in behind it, and the photo from the camera that was open goes to that client', { home0: o.home0, off: o.off, open: o.open, cam: o.cam, back: o.back, view: v, sent: o.sent });
  ok(o.moved && (o.pids || []).join() === 'a1,a1', 'perch 15 (6, after the review): a photo from a camera opened on a client page goes to that client even when the page moved meanwhile (here to Home)', { moved: o.moved, pids: o.pids }); }

/* F: bars showing but the server not answering (a sign-in that cannot be refreshed, the database not answering) */
const UNREACH15 = () => { try { if (sessionStorage.getItem('unreach15')) window.__unreach = true; } catch (e) {} };
await RUN15('bars but no answer', { __auth: 1, __expired: 1, PERCH_LOAD_MS: 1500, PERCH_Q_SCALE: 0.05 }, [KEEP15, UNREACH15], async (pg, o) => {
  await pg.goto(P15); o.home = await WAITF(pg, () => !!document.querySelector('#home .pcard'), null, 6000);
  o.kept = await EV15(pg, () => !!localStorage.getItem('perch.last.rep@cardinal.test'));
  await pg.evaluate(() => sessionStorage.setItem('unreach15', '1')).catch(() => {});
  const t0 = Date.now(); await pg.reload().catch(() => {});
  o.opened = await WAITF(pg, () => document.querySelectorAll('#home .pcard').length === 6 && /No signal/.test(((document.getElementById('qstrip') || {}).innerText || '')) && !document.getElementById('si'), null, 9000); o.ms = Date.now() - t0;
  o.fail = await EV15(pg, () => /Couldn’t load the clients/.test(document.body.innerText));
  await pg.evaluate(() => { window.__unreach = false; sessionStorage.removeItem('unreach15'); }).catch(() => {});
  o.live = await WAITF(pg, () => !document.getElementById('qstrip') && window.Perch.state.offline === false, null, 6000);
});
{ const o = LD['bars but no answer'] || {};
  ok(o.home && o.kept && o.opened && o.fail === false && o.ms < 7000 && o.live,
    'perch 15 (5, after the review): online but the server not answering (a sign-in that cannot be refreshed, the database silent) Perch opens on the kept client list, still signed in, in a few seconds (not "Couldn’t load the clients"), and takes up the live list by itself once the server answers', o); }

/* E and the viewer: a photo the database refuses is not tried every 2 minutes, says why in plain words, and the open
   photo keeps up with it */
await RUN15('a photo the database refuses', { __srvMode: true, PERCH_Q_SCALE: 0.02 }, [], async (pg, o) => {
  const V = () => EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { label: v.getAttribute('aria-label'), head: (v.querySelector('.shead b') || {}).textContent || '', cap: (v.querySelector('.cap') || {}).textContent || '', btns: [...v.querySelectorAll('.vacts button')].map(b => b.textContent.trim()).join('|') } : null; });
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(13, 'refused.jpg'));
  await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 3000);
  o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]'); o.v0 = await V();
  o.bad = await WAITF(pg, () => /Couldn’t send 1 photo/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 4000);
  await pg.waitForTimeout(1600);
  o.ins1 = SRV15.ins; o.v1 = await V();
  SRV15.insertRefused = 0;
  o.retry = await CLK15(pg, '#viewer [data-qretry]');
  o.landed = await WAITF(pg, () => !document.getElementById('qstrip'), null, 5000); await pg.waitForTimeout(400);
  o.ins2 = SRV15.ins; o.rows = SRV15.rows.length;
}, { srv: { insertRefused: 1 } });
/* the open waiting photo while it is sent and lands */
await RUN15('the open waiting photo keeps up', { __upDelay: 500 }, [], async (pg, o) => {
  const V = () => EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { label: v.getAttribute('aria-label'), head: (v.querySelector('.shead b') || {}).textContent || '', cap: (v.querySelector('.cap') || {}).textContent || '', btns: [...v.querySelectorAll('.vacts button')].map(b => b.textContent.trim()).join('|') } : null; });
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(1, 'keepup.jpg'));
  await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph^="q:"]'), null, 3000);
  o.vopen = await CLK15(pg, '#gal .ph[data-ph^="q:"]'); o.v0 = await V();
  o.busy = await WAITF(pg, () => ((document.querySelector('#viewer .shead b') || {}).textContent || '') === 'Sending…', null, 3000);
  o.landed = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000); await pg.waitForTimeout(500);
  o.v2 = await V();
});
{ const o = LD['the open waiting photo keeps up'] || {}, v2 = o.v2 || {};
  ok(o.vopen && o.busy && o.landed && v2.head === 'Saved' && v2.cap === 'It reached Cardinal.' && v2.btns === 'Save to phone' && v2.label === 'Photo saved',
    'perch 15 (2, after the review): a waiting photo opened full screen says "Sending…" while it goes up and, once it lands, "Saved" and "It reached Cardinal." without being opened again', { v0: o.v0, busy: o.busy, landed: o.landed, v2: o.v2 }); }
{ const o = LD['a photo the database refuses'] || {}, v1 = o.v1 || {};
  ok(o.bad && o.ins1 === 1 && o.retry && o.ins2 === 2 && o.rows === 1 && o.landed,
    'perch 15 (4, after the review): a photo the database refuses (its row rule) says "Couldn’t send" at once and is not tried again by itself (1 try in 1.6 s at 1/50 speed, where 2 s, 5 s, 15 s and 60 s would have made 5); Retry tries it once more', { bad: o.bad, ins1: o.ins1, ins2: o.ins2, rows: o.rows, landed: o.landed });
  ok(o.vopen && v1.head === 'Couldn’t send yet' && v1.cap === 'Kept on this phone until it reaches Cardinal. Last try: Cardinal refused this photo. Tell the office.' && v1.btns === 'Retry|Save to phone' && !/row-level|42501|policy|violates/i.test(JSON.stringify(v1)),
    'perch 15 (4, after the review): the waiting photo, opened full screen, keeps up with it: "Couldn’t send yet" and "Last try: Cardinal refused this photo. Tell the office." in plain words (never the server\'s own text), without being opened again', { v0: o.v0, v1 }); }

/* H: a queue message never shows over Show a customer; it waits until the sheet is closed */
await RUN15('a queue message while Show a customer is open', {}, [], async (pg, o, c) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await c.setOffline(true); await pg.waitForTimeout(150);
  await pg.setInputFiles('#libIn', JPF(6, 'one.jpg')); await pg.waitForTimeout(300); await pg.setInputFiles('#libIn', JPF(6, 'again.jpg'));
  o.q = await WAITF(pg, () => /2 photos waiting/.test(((document.getElementById('qstrip') || {}).innerText || '')), null, 3000);
  o.sc = await CLK15(pg, '#showBtn'); o.scOpen = await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 3000);
  await c.setOffline(false);
  o.found = await WAITF(pg, () => window.Perch.queue.items().some(m => m.gone), null, 8000);
  const seen = [];
  for (let i = 0; i < 10; i++) { await pg.waitForTimeout(200); const t = await EV15(pg, () => { const e = document.getElementById('toast'); return { text: e && !e.hidden ? e.textContent.trim() : '', sheet: !!document.querySelector('#pick.scs') }; }); if (t && t.text && t.sheet) seen.push(t.text); }
  o.over = [...new Set(seen)];
  await pg.keyboard.press('Escape').catch(() => {}); o.closed = await WAITF(pg, () => !document.querySelector('#pick.scs') && !document.body.classList.contains('scs-on'), null, 3000);
  o.after = await WAITF(pg, () => { const e = document.getElementById('toast'); return !!e && !e.hidden && e.textContent === 'That photo was already saved for this client.'; }, null, 3000);
});
{ const o = LD['a queue message while Show a customer is open'] || {};
  ok(o.q && o.scOpen && o.found && Array.isArray(o.over) && o.over.length === 0 && o.closed && o.after,
    'perch 15 (customer safety, after the review): "That photo was already saved for this client." never shows over Show a customer; it shows once the sheet is closed', o); }

/* the kept lists go when the session ended elsewhere (no one signed in, the phone online) */
await RUN15('the kept lists after the session ended', { __auth: 1 }, [() => { try { if (!sessionStorage.getItem('kl15')) { sessionStorage.setItem('kl15', '1'); localStorage.removeItem('cr-perch-auth'); localStorage.setItem('perch.last.rep@cardinal.test', JSON.stringify({ at: 1, clients: [] })); localStorage.setItem('perch.last.crew@cardinal.test', JSON.stringify({ at: 1, clients: [] })); } } catch (e) {} }], async (pg, o) => {
  await pg.goto(P15); o.si = await WAITF(pg, () => !!document.getElementById('si'), null, 6000); await pg.waitForTimeout(200);
  o.keys = await EV15(pg, () => Object.keys(localStorage).filter(k => k.indexOf('perch.last.') === 0));
});
{ const o = LD['the kept lists after the session ended'] || {};
  ok(o.si && Array.isArray(o.keys) && o.keys.length === 0, 'perch 15 (5, after the review): when the session ended some other way (no one signed in, the phone online) the client lists kept for offline use leave the phone too', o); }

/* a row write slower than Perch waits: the next look waits a minute (scaled), so the row is not written twice */
await RUN15('a row write slower than Perch waits', { __srvMode: true, PERCH_Q_SCALE: 0.02 }, [], async (pg, o) => {
  await pg.goto(P15); await pg.waitForSelector('#home .pcard'); o.open = await OPEN15(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(2, 'slow.jpg'));
  o.done = await WAITF(pg, () => !document.getElementById('qstrip') && window.__calls.inserts.length >= 1, null, 8000); await pg.waitForTimeout(1500);
  o.srv = { rows: SRV15.rows.length, ins: SRV15.ins };
}, { srv: { insertSlow: 1500 } });
{ const o = LD['a row write slower than Perch waits'] || {};
  ok(o.done && !!o.srv && o.srv.rows === 1 && o.srv.ins === 1, 'perch 15 (1, after the review): a row write still going when Perch stops waiting (30 s, 0.6 s here) is not sent again before it could land: the next look is a minute later (1.2 s here), finds the row, and there is 1 row', o); }
"""
assert U not in GATE15
gsub("ok(errs.length === 0, 'no page errors'", GATE15 + "ok(errs.length === 0, 'no page errors'")
assert g.count('perch 15') > 40
save(T_GATE, g)

# ------------------------------------------------------------------------------------------------ the build log
LOG15 = ("**perch 15: never lose a photo (5 Dec 2026).** Every photo goes into a queue on the phone (IndexedDB) before anything is sent: "
         "the original file, who took it (the signed-in email), when and where, the mark and the shot, under an id made on the phone that the "
         "paths come from. One item at a time per phone, also across tabs (navigator.locks, or a lease kept in the queue): the original to "
         "projects/<client>/orig/<id>, then the display copy and the tile, then the row; a file already there counts once checked by name and "
         "size, a row already there (same path or fingerprint) is never written twice, the item leaves the queue only when its row is in, and "
         "never under another person's sign-in (the strip says whose it waits for). Waiting photos show at once from the copy on the phone, "
         "tagged Waiting, in the client's photos, Updates and Recents, with the counts right, and the saved one replaces each in one step. "
         "Tried again after 2 s, 5 s, 15 s and 60 s, then every 2 minutes, and at once when the signal or the tab comes back. A strip on every "
         "screen while photos wait (\"2 photos waiting · Retry all\", \"Sending…\", after 5 failures \"Couldn't send\" with Retry and Save to "
         "phone); the failure toast is gone. Perch opens with no signal: its own service worker (perch/sw.js, scope /perch/; the Cardinal "
         "app's /sw.js untouched) keeps the page, icons, the database library and the fonts, never the database, sign-in, storage or /api; "
         "the last client list and Home are kept per person and cleared on sign-out (which now works offline); a sign-in that cannot refresh "
         "offline stays signed in. On a phone or an iPad the client page's camera, a card's camera and the chooser open the camera straight "
         "away (a From phone button sits by Gallery); the place starts loading with the client page and never holds a photo up. After the "
         "review, the same day: a send under way stops at a sign-out before its next step (nothing goes up under the next sign-in or none); "
         "a failed read of the queue is never taken for an empty one; a full phone storage is said (strip row, Save to phone); the database "
         "library arriving late keeps the page, and a camera's photo goes to the client it was opened for; a photo the database refuses "
         "waits for Retry and says why in plain words; online with the server not answering Perch opens on the kept list; sw.js gives the "
         "kept copy after 3.5 s or on a 5xx; on a phone the no-signal strip is one row; the open waiting photo keeps up (Sending, Couldn't "
         "send yet, Saved); queue messages wait for Show a customer to close; the kept lists go when the session ended elsewhere; a row "
         "write that timed out is looked for again only a minute later. Not run: a real phone or iPad, the real database. gate_perch1.mjs "
         "311 -> 365 checks, all green on perch 15 (phone 390, iPad 1194 touch, computer 1720, monitor 3440), among them a field test (no "
         "signal, 5 photos through the camera input, closed and opened again, back online: 5 rows, 15 files), a failed insert, two tabs, a "
         "second person signing in and a sign-out mid-send; on perch 14 the new and changed checks go red without crashing (all but the "
         "slow row write, which only a build that stops waiting can get wrong). Script: patch_perch15.py.")
assert U not in LOG15 and NBSP not in LOG15
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch14.py.\n") and 'perch 15' not in d
d += '\n' + LOG15 + '\n'
save(T_LOG, d)
print('perch 15 written: index.html', len(h), 'chars; sw.js', len(SW), '; gate', len(g))
