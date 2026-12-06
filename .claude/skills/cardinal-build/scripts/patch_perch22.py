# patch_perch22.py - perch 22: the panel's fixes (6 Dec 2026).
#
# The 15-judge panel on Perch 11-21 confirmed 32 findings (13 important). This build fixes them, important first:
#   1  Ask crew and Ask AI no longer share one attribute: Ask crew is data-askcrew, the Ask buttons data-askopen, so the
#      menu row and the top bar never post "Needs a finished photo" to a job called menu or bar, and Ask crew never
#      opens the Ask sheet.
#   2  CompanyCam links (ten minutes) are renewed before they end and when a picture fails to load: one mechanism
#      (ccRenew) for the tiles and the viewer. Recents, Today and the client cover photos (one hour) are signed again
#      before their hour is up (one sweeper, every 30 s and when the page comes back).
#   3  CompanyCam photos with no Cardinal copy: until 5 Jan 2027 every client, linked or not, falls back photo by photo
#      to the companycam-job route (a new opt-in street_match for a client with no link: the one job at the same
#      street and town); a photo that still has none, and every one after 5 Jan, is counted on screen ("N CompanyCam
#      photos have no Cardinal copy"). perch-cc says how many photos the job has; when it reads only the newest 300
#      the section says so. The top-up copy needed before CompanyCam is cancelled is written up outside the repo.
#   4  api/assistant.js: db_select answers {total, shown, offset, rows} (count=exact), and the rules say a count comes
#      only from a tool's total; Ask never returns a binned photo (binned_at=is.null, and without it when the column is
#      not there yet); Show more and "Showing N of M" come from the photos the answer shows (the prefix of the page
#      the model cited), never from the last search page; CompanyCam street matching in Ask needs the town or zip too;
#      a find's date range reads the taken time (the upload time only when there is none); job names and CompanyCam
#      captions with either of the two words are blanked.
#   5  The phone's photo picker queues every photo picked (they send one at a time), and says so past 50.
#   6  An original that does not finish in time is aborted (AbortController) before it is tried again, so two uploads
#      of one file never run at once; the time allowed grows with the file (20 KB/s, 3 minutes at least).
#   7  The selection bar stops at the docked Team chat at 1600+ and at the Ask drawer below it.
#   8  The Team chat list is no longer a live region; a quiet status line reads out a new note from someone else only.
#   Minors: Esc with the Ask drawer open closes only Ask; a sheet gives focus back to what opened it; Ask's answer is
#   read out ("Answer ready."); the Map keeps an address Google could not find for a day; a new Perch arriving while the
#   kept copy was shown is offered ("A newer Perch is ready"), the service worker no longer keeps Leaflet; a sign-in
#   that ends elsewhere goes to the sign-in screen with a sentence; Home greets by the team name; Ask crew says Team
#   chat; a failed Ask picture link is asked for again; comments no longer say the colours copy CompanyCam's.
#
# Usage: python -X utf8 -I patch_perch22.py [base_dir]
#   base_dir holds index.html, sw.js, assistant.js, perch-cc.js, companycam-job.js, gate_perch1.mjs and
#   cardinal_build_log.md as they were at perch 21 (cd08a5e); without it the repo's own files are read. The results are
#   always written into the repo. LF only, atomic writes.
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = sys.argv[1] if len(sys.argv) > 1 else None
NBSP, CR = chr(160), chr(13)
U = chr(92) + 'u'

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_SW = os.path.join(REPO, 'perch', 'sw.js')
T_API = os.path.join(REPO, 'api', 'assistant.js')
T_PCC = os.path.join(REPO, 'api', 'perch-cc.js')
T_CCJ = os.path.join(REPO, 'api', 'companycam-job.js')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(HERE, '..', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    with open(p, 'rb') as f:
        return f.read().decode('utf-8').replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp22'
    with open(tmp, 'wb') as f:
        f.write(s.encode('utf-8'))
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b and CR not in b, b[:120]
    return s.replace(a, b)


def region(s, start, end, b):
    """replace from `start` (included) up to `end` (not included); each must occur once"""
    assert s.count(start) == 1, start[:80]
    assert s.count(end) == 1, end[:80]
    i, j = s.index(start), s.index(end)
    assert i < j
    assert U not in b and CR not in b
    return s[:i] + b + s[j:]


# ============================================================================================ perch/index.html
h = load(src(T_HTML, 'index.html'))
assert "var PERCH_BUILD = 'perch 21 · ask · 2026-12-06';" in h and 'perch 22' not in h

# ---- the build label
h = sub(h, "var PERCH_BUILD = 'perch 21 · ask · 2026-12-06';", "var PERCH_BUILD = 'perch 22 · panel fixes · 2026-12-06';")

# ---- comments: the colours are Perch's own (Theo's pick), not a copy of CompanyCam's
h = sub(h, "  /* perch 14: CompanyCam's palette: navy chrome, blue main buttons and links, red counts, the brand yellow */",
           "  /* perch 14: Perch's palette (Theo's pick, 5 Dec): navy chrome, blue main buttons and links, red counts, a yellow */")
h = sub(h, "/* ---- perch 14 (5 Dec 2026): CompanyCam's colours. Navy chrome (the computer's side panel, the phone's menu), a light\n"
           "   page, white cards, blue main buttons and links, a teal tint on the row picked, red count badges, the brand yellow for\n",
           "/* ---- perch 14 (5 Dec 2026): Perch's colours, Theo's pick. Navy chrome (the computer's side panel, the phone's menu), a\n"
           "   light page, white cards, blue main buttons and links, a teal tint on the row picked, red count badges, a yellow for\n")
h = sub(h, "   (the brand yellow), grey still to come.", "   (Perch's yellow), grey still to come.")
h = sub(h, "says \"No signal ·\" itself in the\n   brand yellow)", "says \"No signal ·\" itself in\n   Perch's yellow)")

# ---- 7: the selection bar stops at the docked Team chat (1600+) and at the Ask drawer (below 1600)
h = sub(h, "  body.has-ai #selbar{right:var(--askw)}\n",
           "  body.has-chat #selbar{right:400px}   /* perch 22: never over the docked Team chat */\n  body.has-ai #selbar{right:var(--askw)}\n")
h = sub(h, "#ask.adrawer{z-index:18;box-shadow:-12px 0 32px rgba(20,35,52,.22)}\n",
           "#ask.adrawer{z-index:18;box-shadow:-12px 0 32px rgba(20,35,52,.22)}\n"
           "@media (min-width:1100px){ body.has-askdrawer #selbar{right:var(--askw)} }   /* perch 22: the drawer leaves the bar's buttons in view */\n"
           "/* perch 22: read out by a screen reader, never seen */\n"
           ".vh{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}\n")
h = sub(h, "  b.classList.toggle('has-ai', mode === 'col');\n",
           "  b.classList.toggle('has-ai', mode === 'col');\n  b.classList.toggle('has-askdrawer', mode === 'drawer');   /* perch 22 */\n")

# ---- 6: uploads go through one fetch that a cut-off can abort
h = sub(h, "s.onload = function(){ SBLOADING = false; if(window.supabase && window.supabase.createClient && sb.off){ sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' } });",
           "s.onload = function(){ SBLOADING = false; if(window.supabase && window.supabase.createClient && sb.off){ sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' }, global: { fetch: perchFetch } }); sbWatch();")
h = sub(h, "var sb = window.PERCH_TEST_CLIENT || (window.supabase && window.supabase.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' } }) : sbOff());",
           "/* perch 22: the photo being sent can be cut off. The upload in progress carries QUPCTL's signal, so when Perch stops\n"
           "   waiting for it the request itself ends before the next try starts: two uploads of one file never run at once */\n"
           "var QUPCTL = null;\n"
           "function perchFetch(u, o){ var c = QUPCTL, s = String((u && u.url) || u || '');\n"
           "  if(c && /\\/storage\\/v1\\/object\\/photos\\//.test(s) && !(o && o.signal)) o = Object.assign({}, o || {}, { signal: c.signal });\n"
           "  return fetch(u, o); }\n"
           "var sb = window.PERCH_TEST_CLIENT || (window.supabase && window.supabase.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' }, global: { fetch: perchFetch } }) : sbOff());")
h = sub(h, """async function qUp(path, blob, type, size){
  var r;
  try{ r = await withTimeout(sb.storage.from('photos').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false }), 180000); }catch(e){ r = { error: e }; }
  if(!r || !r.error) return;""",
"""async function qUp(path, blob, type, size){
  /* perch 22: the time allowed grows with the file (20 KB a second, three minutes at least); when it runs out the upload
     is aborted before anything is tried again */
  var r, ctl = typeof AbortController === 'function' ? new AbortController() : null, ms = +window.PERCH_UP_MS || Math.max(180000, Math.round((blob && blob.size || 0) / 20));
  QUPCTL = ctl;
  try{ r = await withTimeout(sb.storage.from('photos').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false, signal: ctl ? ctl.signal : undefined }), ms); }catch(e){ r = { error: e }; }
  finally{ if(QUPCTL === ctl) QUPCTL = null; if(ctl) try{ ctl.abort(); }catch(e0){} }
  if(!r || !r.error) return;""")

# ---- 7: at a computer a toast sits above the selection bar, never over its buttons (beside the chat the bar is narrower)
h = sub(h, "  body.sel-on main.wrap{padding-bottom:96px}\n}\n", "  body.sel-on main.wrap{padding-bottom:96px}\n  body.sel-on .toast{bottom:96px}   /* perch 22 */\n}\n")
# on a phone the bar is two rows (162 px at 390): the toast goes above it there too
h = sub(h, "body.sel-on main.wrap{padding-bottom:190px}\n", "body.sel-on main.wrap{padding-bottom:190px}\nbody.sel-on .toast{bottom:calc(176px + env(safe-area-inset-bottom,0px))}   /* perch 22: never over the bar's buttons */\n")

# ---- 5: the phone's picker queues every photo picked
h = sub(h, "var f = [].slice.call(e.target.files || []).slice(0, PAGE), pk = qPicked(); e.target.value = ''; addPhotos(f, 'library', pk);",
           "var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; if(f.length > PAGE) toast('Adding all ' + f.length + ' photos. They send one at a time.'); addPhotos(f, 'library', pk);   /* perch 22: none left out */")

# ---- 1: Ask crew and the Ask buttons, apart
h = sub(h, "row(ICON.ask, 'Ask', 'data-ask=\"menu\"')", "row(ICON.ask, 'Ask', 'data-askopen=\"menu\"')")
h = sub(h, "if(e.target.closest('[data-ask]')){ closeOver(); return askShow(document.getElementById('menuBtn')); }",
           "if(e.target.closest('[data-askopen]')){ closeOver(); return askShow(document.getElementById('menuBtn')); }")
h = sub(h, "'<button class=\"cbtn\" id=\"askBar\" data-ask=\"bar\" aria-label=\"Ask\">'", "'<button class=\"cbtn\" id=\"askBar\" data-askopen=\"bar\" aria-label=\"Ask\">'")
h = sub(h, "'<div class=\"okbtns\"><button class=\"okask\" data-ask=\"' + esc(p.id) + '\"'", "'<div class=\"okbtns\"><button class=\"okask\" data-askcrew=\"' + esc(p.id) + '\"'")
h = sub(h, "closest('[data-past],[data-pclient],[data-cmp],[data-ask],[data-addlib],", "closest('[data-past],[data-pclient],[data-cmp],[data-askcrew],[data-addlib],")
h = sub(h, "  if(t.dataset.ask) return askCrew(t.dataset.ask, t);", "  if(t.dataset.askcrew) return askCrew(t.dataset.askcrew, t);")
h = sub(h, "var t = e.target.closest('[data-ask]'); if(!t || t.closest('#drawer')) return;", "var t = e.target.closest('[data-askopen]'); if(!t || t.closest('#drawer')) return;")
h = sub(h, "toast('Could not post to the job chat. Try again.');", "toast('Could not post to the Team chat. Try again.');")
h = sub(h, "toast('Asked in the job chat: Needs a finished photo.');", "toast('Asked in the Team chat: Needs a finished photo.');")

# ---- 8: the Team chat is not a live region; one quiet line reads out a new note from someone else
h = sub(h, "<div class=\"chatlist\" id=\"chatlist\" aria-live=\"polite\"></div>",
           "<div class=\"chatlist\" id=\"chatlist\"></div><p class=\"vh\" id=\"chatsay\" role=\"status\"></p>")
h = sub(h, "    if(grew){ if(l.closest('#chat')) l.scrollTop = l.scrollHeight; else if(S.view === 'chat') window.scrollTo(0, document.documentElement.scrollHeight); } }",
           "    if(grew){ if(l.closest('#chat')) l.scrollTop = l.scrollHeight; else if(S.view === 'chat') window.scrollTo(0, document.documentElement.scrollHeight); chatAnnounce(); } }")
h = sub(h, "/* Send says Retry while the words in the box are the ones that did not go */\n",
           """/* perch 22: the list is not read out on every redraw; only a note from someone else that was not there before is
   ("New message from ..."), never the thread again and never one's own */
var CHATSAID = { pid: '', ids: null };
function chatAnnounce(){
  var el = document.getElementById('chatsay'), pid = S.pid, me = myEmail(); if(!el || !chatKnown()) return;
  var ids = {}; S.chat.forEach(function(m){ ids[String(m.id)] = 1; });
  if(CHATSAID.pid !== pid || !CHATSAID.ids){ CHATSAID = { pid: pid, ids: ids }; return; }
  var nw = S.chat.filter(function(m){ return !CHATSAID.ids[String(m.id)] && String(m.created_by || '').toLowerCase() !== me && !CGONE[m.id]; });
  CHATSAID.ids = ids; if(!nw.length) return;
  var m = nw[nw.length - 1];
  el.textContent = nw.length === 1 ? 'New message from ' + whoOf(m) + ': ' + String(m.body || '').slice(0, 160) : nw.length + ' new messages. The last from ' + whoOf(m) + '.';
}
/* Send says Retry while the words in the box are the ones that did not go */
""")

# ---- minor: Esc with the Ask drawer or sheet open closes Ask only (it is on top of the selection bar)
h = sub(h, "  if(e.key === 'Escape' && SEL.on && !topLayer()){ e.preventDefault(); selEnd(); }\n}, true);",
           "  if(e.key === 'Escape' && SEL.on && !topLayer() && !(ASK.shown && /^(drawer|sheet)$/.test(askMode() || ''))){ e.preventDefault(); e.stopImmediatePropagation(); selEnd(); }   /* perch 22: one layer per Esc */\n}, true);")

# ---- minor: a sheet gives the focus back to what opened it
h = sub(h, "function scrim(){ var s = document.createElement('div');",
           "var SHEETFROM = null;   /* perch 22: what opened the sheet, for the focus when it closes */\n"
           "function scrim(){ var a = document.activeElement; if(a && a !== document.body && !(a.closest && a.closest('#pick,#drawer'))) SHEETFROM = a; var s = document.createElement('div');")
h = sub(h, "  if(sc){ scUnguard(); if(SHHOLD) setTimeout(shareHeld, 0); }   /* perch 20: photos got ready while it was open are offered now */\n  return true; }",
           "  if(sc){ scUnguard(); if(SHHOLD) setTimeout(shareHeld, 0); }   /* perch 20: photos got ready while it was open are offered now */\n"
           "  var fr = SHEETFROM; SHEETFROM = null;\n"
           "  if(fr) setTimeout(function(){ var a = document.activeElement; if((!a || a === document.body) && document.body.contains(fr)) try{ fr.focus({ preventScroll: true }); }catch(e){} }, 0);   /* perch 22 */\n"
           "  return true; }")

# ---- minor: Home greets by the team name
h = sub(h, "  var name = (S.user && S.user.email ? S.user.email.split('@')[0] : ''); name = name.charAt(0).toUpperCase() + name.slice(1);\n",
           "  var name = firstName();   /* perch 22: the team name, as the menu shows it */\n")

# ---- 2: Recents and the cover photos are signed again before their hour is up
h = sub(h, "  S.recents = recGroups(rows); S.rgen = g0;   /* perch 18: grouped in one place, so new names can regroup them */",
           "  S.recents = recGroups(rows); S.rgen = g0; S.rat = Date.now();   /* perch 18: grouped in one place, so new names can regroup them */")
h = sub(h, "async function ensureCovers(){\n  var need = []; coverClients().forEach(function(p){ var c = (S.meta[p.id] || {}).cover; if(c && !(c in S.covers)){ S.covers[c] = ''; need.push(thumbOf(c) || c, c); } });",
           "async function ensureCovers(fresh){\n  var need = []; coverClients().forEach(function(p){ var c = (S.meta[p.id] || {}).cover; if(c && (fresh || !(c in S.covers))){ if(!(c in S.covers)) S.covers[c] = ''; need.push(thumbOf(c) || c, c); } });")
h = sub(h, "    Object.keys(S.covers).forEach(function(c){ if(!S.covers[c]) S.covers[c] = by[thumbOf(c)] || by[c] || ''; });",
           "    Object.keys(S.covers).forEach(function(c){ var u = by[thumbOf(c)] || by[c]; if(u) S.covers[c] = u; }); S.covAt = Date.now();   /* perch 22: a renewed link replaces the old one */")

# ---- minor: the Map keeps an address Google could not find for a day (on this device, gone at sign-out)
h = sub(h, """  a = njNorm(a); if(!a) return null;
  var key = await mapKey(); if(!key) return null;""",
"""  a = njNorm(a); if(!a) return null;
  try{ var mz = JSON.parse(localStorage.getItem('pgeo:miss:' + a) || 'null'); if(mz && nowMs() - +mz.at < 864e5) return null; }catch(e0){}   /* perch 22 */
  var key = await mapKey(); if(!key) return null;""")
h = sub(h, "    var j = await r.json(), x = j && j.status === 'OK' && j.results && j.results[0], loc = x && x.geometry && x.geometry.location;\n",
           "    var j = await r.json(), x = j && j.status === 'OK' && j.results && j.results[0], loc = x && x.geometry && x.geometry.location;\n"
           "    if(j && j.status === 'ZERO_RESULTS') try{ localStorage.setItem('pgeo:miss:' + a, JSON.stringify({ at: nowMs() })); }catch(e1){}\n")

# ---- minor: Ask's answer is read out; a failed picture link is asked for again
h = sub(h, "  return '<div class=\"ahead\" id=\"askHead\"></div>", "  return '<p class=\"vh\" id=\"askSay\" role=\"status\"></p><div class=\"ahead\" id=\"askHead\"></div>")
h = sub(h, "  askSave(); askDraw(true);\n}\nasync function askSend(", "  askSave(); askDraw(true); askSayIt(msg);\n}\n"
           "function askSayIt(t){ var s = document.getElementById('askSay'); if(!s) return; s.textContent = ''; setTimeout(function(){ s.textContent = t; }, 60); }   /* perch 22 */\n"
           "async function askSend(")
h = sub(h, "    askSave(); askDraw(true);\n  }catch(e){\n    if(ASK.busy !== ctl && !ctl.why) return;",
           "    askSave(); askDraw(true); askSayIt('Answer ready.');\n  }catch(e){\n    if(ASK.busy !== ctl && !ctl.why) return;")
h = sub(h, "  need.forEach(function(p){ var u = ASK.urls[askRef(p)]; if(u) delete u.busy; });",
           "  need.forEach(function(p){ var r = askRef(p), u = ASK.urls[r]; if(u){ delete u.busy; if(!u.t && !u.f) delete ASK.urls[r]; } });   /* perch 22: one that failed is asked for again */")

# ---- 2, 3: CompanyCam: every client falls back photo by photo until 5 Jan, the rest is counted; links renewed
h = sub(h, "function ccReset(){ CC.pid = ''; CC.st = ''; CC.rows = []; CC.several = 0; CC.seq++; }",
           "function ccReset(){ CC.pid = ''; CC.st = ''; CC.rows = []; CC.several = 0; CC.total = 0; CC.nocopy = 0; CC.at = 0; CC.seq++; }")
h = sub(h, "function ccRow(x){ return { id: 'cc:' + x.id, cc: true, _src: x.full || x.thumb || '', _thumb: x.thumb || x.full || '', at: x.at || '', caption: x.caption || '', by: x.by || '' }; }",
           "function ccRow(x){ var cap = String(x.caption || ''); return { id: 'cc:' + x.id, cc: true, _src: x.full || x.thumb || '', _thumb: x.thumb || x.full || '', at: x.at || '', caption: /in[s]urance|ret[a]il/i.test(cap) ? '' : cap, by: x.by || '' }; }")   # perch 16's rule: the two words are spelled nowhere in the page
CC_NEW = r"""async function ccSource(pid){
  var s = null; try{ s = await withTimeout(sb.auth.getSession(), 4000); }catch(e){}
  var tok = s && s.data && s.data.session && s.data.session.access_token; if(!tok) throw new Error('no session');
  var r = await ccPost('/api/perch-cc', { project_id: pid }, tok);
  if(r.status === 403 || r.status === 404) return null;   /* not this person's to see: nothing shows */
  if(!r.ok) throw new Error('cc ' + r.status);   /* after the review: a sign-in not accepted (401) is a failure, with Retry */
  var j = await r.json(); if(!j || !j.ok) throw new Error('cc');
  if(j.linked === false) return { linked: false, several: +j.several || 0, rows: [] };
  var rows = (j.photos || []).filter(function(x){ return x && (x.full || x.thumb); }).map(ccRow), miss = Array.isArray(j.missing) ? j.missing : [];
  /* perch 22: until 5 Jan 2027 a photo with no Cardinal copy is asked of the old route, for every client: a client with
     no link asks for the one job at its own street and town (street_match); what is still missing is counted */
  if(miss.length && nowMs() < CC_END){
    try{ var f = await ccPost('/api/companycam-job', ccLinked(cliOf(pid)) ? { action: 'photos', client_id: pid } : { action: 'photos', client_id: pid, street_match: true }, tok);
      if(f.ok){ var fj = await f.json(), by = {}; ((fj && fj.photos) || []).forEach(function(x){ if(x && x.id != null) by[String(x.id)] = x; });
        miss.forEach(function(m){ var x = by[String(m.id)]; if(x && (x.full || x.thumb)) rows.push(ccRow({ id: m.id, thumb: x.thumb, full: x.full || x.thumb, at: m.at || x.at, caption: m.caption || x.caption, by: m.by || x.by })); }); } }catch(e){}
    rows.sort(function(a, b){ return String(a.at) < String(b.at) ? 1 : -1; });
  }
  var have = {}; rows.forEach(function(x){ have[x.id] = 1; });
  return { linked: true, rows: rows, total: +j.total || 0, nocopy: miss.filter(function(m){ return !have['cc:' + m.id]; }).length, ttl: +j.expires_in || 600, at: Date.now() };
}
function ccNoCopy(){ var n = CC.nocopy || 0; return n ? '<p class="ccnote">' + n + (n === 1 ? ' CompanyCam photo has no Cardinal copy, so it is not shown.' : ' CompanyCam photos have no Cardinal copy, so they are not shown.') + '</p>' : ''; }
function ccSecHtml(p){
  if(!ccOk(p)) return '';
  var st = CC.pid === p.id ? CC.st : '';
  if(st === 'none') return '';
  if(!st) return '<div id="ccsec"><button type="button" class="dbtn ccshow" id="ccShow">' + ICON.img + 'Show CompanyCam photos</button></div>';
  var head = '<div class="ghead"><h2>From CompanyCam' + (st === 'ok' ? ' <span>' + CC.rows.length + '</span>' : '') + '</h2></div>';
  if(st === 'busy') return '<div id="ccsec">' + head + '<div class="empty">Loading the CompanyCam photos…</div></div>';
  if(st === 'fail') return '<div id="ccsec">' + failHtml('cc', 'CompanyCam photos could not load.') + '</div>';
  if(st === 'nojob') return '<div id="ccsec">' + head + '<div class="empty">' + (CC.several ? 'More than one CompanyCam job is at this address. The office can link the right one.' : 'No CompanyCam job found for this address.') + '</div></div>';
  if(!CC.rows.length) return '<div id="ccsec">' + head + (CC.nocopy ? ccNoCopy() : '<div class="empty">No CompanyCam photos for this job.</div>') + '</div>';
  var read = CC.rows.length + (CC.nocopy || 0), more = CC.total > read ? '<p class="ccnote">Only the newest ' + read + ' of ' + CC.total + ' CompanyCam photos are read here.</p>' : '';
  return '<div id="ccsec">' + head + '<p class="ccnote">Read-only history from CompanyCam: no location and no proof stamp.</p>' + ccNoCopy() + more + '<div class="grid">' + CC.rows.map(function(x){ return '<button type="button" class="ph" data-ccph="' + esc(x.id) + '" aria-label="' + esc('CompanyCam photo' + (x.at ? ', ' + fmtTime(x.at) : '')) + '"><img src="' + esc(x._thumb) + '" data-full="' + esc(x._src) + '" onerror="ccImgErr(this)" alt="" loading="lazy"><em>CompanyCam</em></button>'; }).join('') + '</div></div>';
}
function ccPaint(){ var el = document.getElementById('ccsec'), p = cliOf(S.pid); if(el && p) el.outerHTML = ccSecHtml(p); }
async function ccLoad(pid){
  if(!pid) return; var seq = ++CC.seq; CC.pid = pid; CC.st = 'busy'; CC.rows = []; CC.several = 0; CC.total = 0; CC.nocopy = 0; CC.at = 0; ccPaint();
  var a = null, st = 'ok';
  try{ a = await withTimeout(ccSource(pid), 30000); if(a === null) st = 'none'; else if(!a.linked) st = 'nojob'; }catch(e){ st = 'fail'; }
  if(seq !== CC.seq || CC.pid !== pid) return;
  CC.st = st; CC.rows = (a && a.rows) || []; CC.several = (a && a.several) || 0; CC.total = (a && a.total) || 0; CC.nocopy = (a && a.nocopy) || 0; CC.at = (a && a.at) || 0; CC.ttl = (a && a.ttl) || 600; ccPaint();
}
/* perch 22: the CompanyCam links last ten minutes. One mechanism renews them: shortly before they end (linkSweep), or
   when a picture fails to load (at most every 20 s; after that the tile falls back to its other copy). The tiles and
   the open viewer take the new links in place, nothing is redrawn */
function ccImgErr(im){ if(Date.now() - (CC.rn || 0) > 20000 && CC.st === 'ok'){ ccRenew(); return; } if(im.dataset.full && im.src !== im.dataset.full) im.src = im.dataset.full; }
function ccDue(){ return CC.st === 'ok' && CC.at > 0 && Date.now() - CC.at > (+window.PERCH_CC_RENEW_MS || Math.max(60, (CC.ttl || 600) - 90) * 1000); }
function ccRenew(){
  if(CC.rp || CC.st !== 'ok' || !CC.pid) return CC.rp; var pid = CC.pid, seq = CC.seq; CC.rn = Date.now();
  var p = CC.rp = withTimeout(ccSource(pid), 30000).then(function(a){
    if(seq !== CC.seq || CC.pid !== pid || !a || !a.linked) return;
    var by = {}; a.rows.forEach(function(x){ by[x.id] = x; });
    CC.rows.forEach(function(x){ var n = by[x.id]; if(n){ x._src = n._src; x._thumb = n._thumb; } }); CC.at = a.at; CC.ttl = a.ttl;
    [].forEach.call(document.querySelectorAll('#ccsec [data-ccph]'), function(b){ var n = by[b.getAttribute('data-ccph')], im = b.querySelector('img'); if(n && im){ im.setAttribute('data-full', n._src); if(im.getAttribute('src') !== n._thumb) im.src = n._thumb; } });
    if(VSET && VSET.kind === 'cc' && VSET.rows.length && !VSET.rows[0]._lab){
      VSET.rows.forEach(function(x){ var n = by[x.id]; if(n){ x._src = n._src; x._thumb = n._thumb; } });
      var v = document.getElementById('viewer'), n2 = v && by[v.dataset.ph], vi = v && v.querySelector('.pic img');
      if(n2 && vi){ vi.setAttribute('data-full', n2._thumb); if(vi.getAttribute('src') !== n2._src) vi.src = n2._src; } }
  }, function(){}).then(function(){ if(CC.rp === p) CC.rp = null; });
  return p;
}
/* perch 22: Recents, Today and the cover photos are signed for an hour: they are signed again after 50 minutes (the old
   pictures stay until the new links are there). One sweep every 30 s, and when the page comes back into view */
function linkMs(){ return +window.PERCH_LINK_MS || 50 * 60000; }
function linkSweep(){
  if(!S.user) return; var now = Date.now();
  if(ccDue()) ccRenew();
  if(S.rat && now - S.rat > linkMs() && S.recents != null && !RECP){ S.rat = now; var rp = RECP = track('recents', loadRecents(), recentsPaint).then(function(){ if(RECP === rp) RECP = null; }); }
  if(S.covAt && now - S.covAt > linkMs()){ S.covAt = now; ensureCovers(true); }
}
setInterval(linkSweep, +window.PERCH_SWEEP_MS || 30000);
document.addEventListener('visibilitychange', function(){ if(!document.hidden) linkSweep(); });
"""
h = region(h, "async function ccSource(pid){\n", "function vOpenCC(t){", CC_NEW)
h = sub(h, "  var img = '<img src=\"' + esc(ph._src) + '\"' + (ph._thumb && ph._thumb !== ph._src ? ' data-full=\"' + esc(ph._thumb) + '\" onerror=\"' + IMGERR + '\"' : '') + ' alt=\"' + esc(lab) + ' photo\">';",
           "  var img = '<img src=\"' + esc(ph._src) + '\"' + (ph._lab ? (ph._thumb && ph._thumb !== ph._src ? ' data-full=\"' + esc(ph._thumb) + '\" onerror=\"' + IMGERR + '\"' : '') : ' data-full=\"' + esc(ph._thumb || ph._src) + '\" onerror=\"ccImgErr(this)\"') + ' alt=\"' + esc(lab) + ' photo\">';   /* perch 22: a CompanyCam link that ended is renewed */")

# ---- minor: a sign-in that ends elsewhere (or runs out) goes to the sign-in screen with a sentence
h = sub(h, "async function boot(){\n  if(sb.off && navigator.onLine !== false) sbLoad();",
           """/* perch 22: the sign-in ended while Perch was open (signed out on another device, or it could not be renewed): the
   sign-in screen says so, instead of empty lists and photos that "Tell the office". Perch's own Sign out is not this */
function sbWatch(){
  try{ if(!sb || sb.__watch || !sb.auth || typeof sb.auth.onAuthStateChange !== 'function') return; sb.__watch = 1;
    sb.auth.onAuthStateChange(function(ev){ if(ev !== 'SIGNED_OUT') return; setTimeout(function(){ if(QOUT || !S.user) return;
      S.user = null; QEPOCH++; askForget(); forgetLast(); renderSignIn('Your sign-in ended. Please sign in again.'); qPaint(); }, 0); }); }catch(e){}
}
async function boot(){
  sbWatch();
  if(sb.off && navigator.onLine !== false) sbLoad();""")

# ---- minor: a newer Perch that arrived while the kept copy was shown is offered
h = sub(h, "if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && location.pathname.indexOf('/perch/') === 0){ try{ navigator.serviceWorker.register('/perch/sw.js', { scope: '/perch/' }).catch(function(){}); }catch(e){} }",
           "if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && location.pathname.indexOf('/perch/') === 0){ try{ navigator.serviceWorker.register('/perch/sw.js', { scope: '/perch/' }).catch(function(){});\n"
           "  /* perch 22: the network was slow, the kept copy opened, and a different one has come since */\n"
           "  navigator.serviceWorker.addEventListener('message', function(e){ if(e.data && e.data.perch === 'newer') toast('A newer Perch is ready. Close Perch and open it again to use it.'); }); }catch(e){} }")

save(T_HTML, h)

# ============================================================================================ perch/sw.js
w = load(src(T_SW, 'sw.js'))
w = sub(w, "var CACHE = 'perch-shell-v1';", "var CACHE = 'perch-shell-v2';   /* perch 22: Leaflet is no longer kept */")
w = sub(w, "var LIBS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];",
           "var LIBS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'];")
w = sub(w, "      var t = setTimeout(function(){ caches.match('/perch/').then(give, function(){}); }, WAIT);\n      net.then(function(r){\n        if(r && r.status >= 500) return caches.match('/perch/').then(function(hit){ clearTimeout(t); give(hit || r); }, function(){ give(r); });\n        clearTimeout(t); give(r);",
           "      var old = null, t = setTimeout(function(){ caches.match('/perch/').then(function(hit){ if(hit && !sent) old = hit.clone(); give(hit); }, function(){}); }, WAIT);\n      net.then(function(r){\n        if(r && r.status >= 500) return caches.match('/perch/').then(function(hit){ clearTimeout(t); give(hit || r); }, function(){ give(r); });\n        clearTimeout(t); if(sent && old && r && r.ok) newer(old, r.clone()); give(r);")
w = sub(w, "/* never kept, never answered from here:",
           "/* perch 22: the kept copy was shown because the network was slow; when the copy that then came is a different one,\n"
           "   the open Perch is told, and offers it */\n"
           "function newer(old, fresh){\n"
           "  return Promise.all([old.text(), fresh.text()]).then(function(t){ if(t[0] === t[1]) return;\n"
           "    return self.clients.matchAll({ type: 'window' }).then(function(cs){ cs.forEach(function(c){ try{ if(new URL(c.url).pathname.indexOf('/perch/') === 0) c.postMessage({ perch: 'newer' }); }catch(x){} }); });\n"
           "  }).catch(function(){});\n"
           "}\n"
           "/* never kept, never answered from here:")
save(T_SW, w)

# ============================================================================================ api/companycam-job.js
j = load(src(T_CCJ, 'companycam-job.js'))
j = sub(j, """export function sameStreet(a, b) {
  const x = streetKey(a), y = streetKey(b);
  return x.length > 5 && x === y;
}
""", """export function sameStreet(a, b) {
  const x = streetKey(a), y = streetKey(b);
  return x.length > 5 && x === y;
}
/* Perch 22: the town part of an address, its 5-digit zip when it has one, else the town name (the part after the first
   comma). Two addresses are in the same town when both zips match, or with no zip on one side, the town names do. */
function zipOf(a) { const s = String(a == null ? '' : a), i = s.indexOf(','); if (i === -1) return ''; const all = s.slice(i + 1).match(/\\b\\d{5}(?:-\\d{4})?\\b/g); return all ? all[all.length - 1].slice(0, 5) : ''; }
function townOf(a) { return String(a == null ? '' : a).split(',').slice(1, 2).join('').toLowerCase().replace(/[^a-z]/g, ''); }
export function sameTown(a, b) {
  const za = zipOf(a), zb = zipOf(b);
  if (za && zb) return za === zb;
  const ta = townOf(a), tb = townOf(b);
  return ta.length > 2 && ta === tb;
}
""")
j = sub(j, """    if (action === 'photos') {
      const ccId = String(parseCk(client.checklist).cc_project_id || '').trim();
      if (!ccId) {""", """    if (action === 'photos') {
      let ccId = String(parseCk(client.checklist).cc_project_id || '').trim();
      // Perch 22: Perch (only it sends street_match) asks for a client with no link: the ONE job at the client's own
      // street and town, as /api/perch-cc finds it. None, or more than one, is the same answer as no link. The CRM
      // never sends it, so its answers are unchanged.
      if (!ccId && body.street_match === true) {
        const num = (clientAddr.match(/^\\s*(\\d+)/) || [])[1];
        if (num) {
          const r = await rest('companycam_projects?address=ilike.' + encodeURIComponent(num + ' *') + '&select=id,address&limit=200', service, service);
          if (r.ok) {
            const found = (await r.json()).filter(p => p && /^[A-Za-z0-9_-]{1,40}$/.test(String(p.id)) && sameStreet(p.address, clientAddr) && sameTown(p.address, clientAddr));
            if (found.length === 1) ccId = String(found[0].id);
          }
        }
      }
      if (!ccId) {""")
save(T_CCJ, j)

# ============================================================================================ api/perch-cc.js
c = load(src(T_PCC, 'perch-cc.js'))
c = sub(c, """import { sameStreet } from './companycam-job.js';

// the town part of an address: its 5-digit zip when it has one, else the town name (the part after the first comma)
function zipOf(a) { const s = String(a == null ? '' : a), i = s.indexOf(','); if (i === -1) return ''; const all = s.slice(i + 1).match(/\\b\\d{5}(?:-\\d{4})?\\b/g); return all ? all[all.length - 1].slice(0, 5) : ''; }
function townOf(a) { return String(a == null ? '' : a).split(',').slice(1, 2).join('').toLowerCase().replace(/[^a-z]/g, ''); }
function sameTown(a, b) {
  const za = zipOf(a), zb = zipOf(b);
  if (za && zb) return za === zb;
  const ta = townOf(a), tb = townOf(b);
  return ta.length > 2 && ta === tb;
}
""", """// perch 22: the street and town rules live in companycam-job.js, so this route, that one and Ask use the same two
import { sameStreet, sameTown } from './companycam-job.js';
""")
c = sub(c, """function rest(path, key, bearer) {
  return fetch(SUPABASE_URL + '/rest/v1/' + path, { headers: { apikey: key, Authorization: 'Bearer ' + bearer } });
}""", """function rest(path, key, bearer, extra) {
  return fetch(SUPABASE_URL + '/rest/v1/' + path, { headers: Object.assign({ apikey: key, Authorization: 'Bearer ' + bearer }, extra || {}) });
}""")
c = sub(c, """    const ph = await rest('companycam_photos?project_id=eq.' + encodeURIComponent(ccId) + '&select=id,captured_at,description,creator_name&order=captured_at.desc&limit=' + MAX_PHOTOS, service, service);
    if (!ph.ok) { res.status(502).json({ error: 'Could not read the CompanyCam photos' }); return; }""",
"""    // perch 22: with how many the job has, so Perch can say when only the newest MAX_PHOTOS were read
    const ph = await rest('companycam_photos?project_id=eq.' + encodeURIComponent(ccId) + '&select=id,captured_at,description,creator_name&order=captured_at.desc&limit=' + MAX_PHOTOS, service, service, { Prefer: 'count=exact' });
    if (!ph.ok) { res.status(502).json({ error: 'Could not read the CompanyCam photos' }); return; }
    const cr = (ph.headers && typeof ph.headers.get === 'function' ? ph.headers.get('content-range') : '') || '';""")
c = sub(c, "      const base = { id: String(p.id), at: p.captured_at || null, caption: p.description || '', by: p.creator_name || '' };",
           "      const cap = String(p.description || ''), base = { id: String(p.id), at: p.captured_at || null, caption: /insurance|retail/i.test(cap) ? '' : cap, by: p.creator_name || '' };   // perch 22: never the two words")
c = sub(c, "    res.status(200).json({ ok: true, linked: true, match, expires_in: TTL, photos, missing });",
           "    const total = Number(cr.split('/')[1]) || rows.length;\n    res.status(200).json({ ok: true, linked: true, match, expires_in: TTL, total, photos, missing });")
save(T_PCC, c)

# ============================================================================================ api/assistant.js
a = load(src(T_API, 'assistant.js'))
a = sub(a, "  'Never invent a date, a time, a count, a measurement or a description. If the records do not say, say that.',\n",
           "  'Never invent a date, a time, a count, a measurement or a description. If the records do not say, say that.',\n"
           "  \"A count comes only from a tool result's total (db_select and find_photos both give one); never count rows yourself to answer how many, and if the total is unknown, say so.\",\n")
a = sub(a, """const HAS_AI = { project_photos: null, companycam_photos: null };
const noColumn = (r) => !r.ok && /ai_description|42703/.test(r.text || '');
""", """const HAS_AI = { project_photos: null, companycam_photos: null };
const noColumn = (r) => !r.ok && /ai_description|42703/.test(r.text || '');
/* perch 22: a photo moved to the bin is never found (binned_at is null), as the app hides it. Until the bin's SQL has run
   there is no binned_at: found out by asking, and then asked without it */
const HAS_BIN = { project_photos: null };
const noBin = (r) => !r.ok && /binned_at/.test(r.text || '');
const pq = (v) => '"' + String(v) + '"';
function wordParts(cols, words) { const parts = []; cols.forEach(c => words.forEach(w => parts.push(c + '.ilike."*' + w.replace(/"/g, '') + '*"'))); return parts; }
""")
a = region(a, "async function ppQuery(token, f, start, limit, countOnly) {\n", "async function ccQuery(token, f, ids, start, limit, countOnly) {\n",
r"""async function ppQuery(token, f, start, limit, countOnly) {
  for (let pass = 0; pass < 3; pass++) {
    const ai = HAS_AI.project_photos !== false, bin = HAS_BIN.project_photos !== false;
    const q = ['select=' + (countOnly ? 'id' : 'id,project_id,created_by,created_at,taken_at,taken_by,caption,storage_path' + (ai ? ',ai_description' : ''))];
    if (f.job_id) q.push('project_id=eq.' + f.job_id);
    if (bin) q.push('binned_at=is.null');
    /* perch 22: a date range is about when the photo was TAKEN; the upload time counts only for a photo with no taken
       time. One and=(...) group holds the range, the words and the no-text test */
    const and = [];
    if (f.before) { const x = pq(etDayStart(f.before)); and.push('or(taken_at.lt.' + x + ',and(taken_at.is.null,created_at.lt.' + x + '))'); }
    if (f.after) { const x = pq(etDayStart(nextDay(f.after))); and.push('or(taken_at.gte.' + x + ',and(taken_at.is.null,created_at.gte.' + x + '))'); }
    if (countOnly) { and.push('or(caption.is.null,caption.eq.)'); if (ai) and.push('or(ai_description.is.null,ai_description.eq.)'); }
    else if (f.words.length) and.push('or(' + wordParts(ai ? ['caption', 'ai_description'] : ['caption'], f.words).join(',') + ')');
    if (and.length) q.push('and=' + encodeURIComponent('(' + and.join(',') + ')'));
    q.push('order=created_at.' + (f.newest ? 'desc' : 'asc') + ',id.asc', 'offset=' + (countOnly ? 0 : start), 'limit=' + (countOnly ? 1 : limit));
    const r = await pget(token, 'project_photos?' + q.join('&'), { Prefer: 'count=exact' });
    if (bin && noBin(r)) { HAS_BIN.project_photos = false; continue; }
    if (ai && noColumn(r)) { HAS_AI.project_photos = false; continue; }
    if (!r.ok) throw new Error('Could not read the Perch photos (' + r.status + ').');
    if (ai) HAS_AI.project_photos = true;
    if (bin) HAS_BIN.project_photos = true;
    return { rows: countOnly ? [] : rowsOf(r), total: totalOf(r.range), ai };
  }
  throw new Error('Could not read the Perch photos.');
}
""")
a = sub(a, "/* the job's CompanyCam projects: the one linked on the job, else every one at the job's street (at most 10) */",
           "/* the job's CompanyCam projects: the one linked on the job, else every one at the job's street AND town (at most 10;\n   perch 22: the same street name in another town is another house) */")
a = sub(a, """  const { sameStreet } = await import('./companycam-job.js');
  const r = await pget(token, 'companycam_projects?address=ilike.' + encodeURIComponent(num + '*') + '&select=id,name,address&limit=200');
  const rows = rowsOf(r).filter(p => p && CC_ID.test(String(p.id)) && sameStreet(p.address, addr)).slice(0, 10);""",
"""  const { sameStreet, sameTown } = await import('./companycam-job.js');
  const r = await pget(token, 'companycam_projects?address=ilike.' + encodeURIComponent(num + '*') + '&select=id,name,address&limit=200');
  const rows = rowsOf(r).filter(p => p && CC_ID.test(String(p.id)) && sameStreet(p.address, addr) && sameTown(p.address, addr)).slice(0, 10);""")
a = sub(a, """  items.sort((a, b) => (f.newest ? b.ms - a.ms : a.ms - b.ms) || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));""",
"""  items.forEach(x => { if (PERCH_WORDS.test(x.keep.job_name || '')) x.keep.job_name = ''; });   /* perch 22: never the two words */
  items.sort((a, b) => (f.newest ? b.ms - a.ms : a.ms - b.ms) || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));""")
a = sub(a, """  const more = total > offset + page.length && page.length > 0;
  page.forEach(x => { if (store) store.set(x.ref, x.keep); });
  return {
    f, refs: page.map(x => x.ref),
    more: more ? { input: f, offset: offset + page.length, total, cursor: next } : null,""",
"""  const more = total > offset + page.length && page.length > 0;
  /* perch 22: where Show more continues after the first k photos of this page (the answer may show fewer than the page) */
  const moreAt = (k) => {
    k = Math.max(0, Math.min(Number(k) || 0, page.length));
    const up = cur || both ? items.slice(0, skip + k) : page.slice(0, k);
    const nx = { pp: ppStart + up.filter(x => x.src === 'pp').length, cc: ccStart + up.filter(x => x.src === 'cc').length };
    return k > 0 && total > offset + k ? { input: f, offset: offset + k, total, cursor: nx } : null;
  };
  void next;
  page.forEach(x => { if (store) store.set(x.ref, x.keep); });
  return {
    f, refs: page.map(x => x.ref), moreAt,
    more: moreAt(page.length),""")
a = sub(a, """export function perchSelectUrl(person, input) {""", """export function perchSelectUrl(person, input, opts) {""")
a = sub(a, """  q.push('limit=' + Math.max(1, Math.min(200, Number(input.limit) || 50)));
  const off = clampInt(input.offset, 0, 5000, 0);""", """  if (t === 'project_photos' && !(opts && opts.noBin)) q.push('binned_at=is.null');   /* perch 22: never a binned photo */
  q.push('limit=' + Math.max(1, Math.min(200, Number(input.limit) || 50)));
  const off = clampInt(input.offset, 0, 5000, 0);""")
a = region(a, "async function runPerchSelect(person, token, input) {\n", "function perchRefs(text) {\n", r"""/* perch 22: with the number of matching rows (count=exact), so a count is never made up from a page of rows */
async function runPerchSelect(person, token, input) {
  const t = String(input && input.table || '');
  const h = { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, Prefer: 'count=exact' };
  let r = await fetch(perchSelectUrl(person, input, { noBin: HAS_BIN.project_photos === false }), { headers: h });
  let body = await r.text();
  if (!r.ok && t === 'project_photos' && /binned_at/.test(body)) {
    HAS_BIN.project_photos = false;
    r = await fetch(perchSelectUrl(person, input, { noBin: true }), { headers: h }); body = await r.text();
  }
  if (!r.ok) throw new Error('Read failed (' + r.status + '): ' + clip(body, 300));
  let rows; try { rows = JSON.parse(body || '[]'); } catch (e) { rows = []; }
  if (!Array.isArray(rows)) rows = [];
  const out = rows.map(row => {
    const o = {};
    Object.keys(row || {}).forEach(k => { const v = row[k]; o[k] = typeof v === 'string' && PERCH_WORDS.test(v) ? '' : v; });
    if (t === 'project_photos') { const e = eastern(row.taken_at || row.created_at); if (e) o.when = e.when; }
    if (t === 'companycam_photos') { const e = eastern(row.captured_at); if (e) o.when = e.when; }
    return o;
  });
  const range = (r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-range') : '') || '';
  const total = totalOf(range);
  const res = { total: total == null ? 'unknown' : total, shown: out.length, offset: clampInt(input.offset, 0, 5000, 0), rows: out };
  let s = JSON.stringify(res), keep = out.length;
  while (s.length > 60000 && keep > 0) {
    keep = Math.floor(keep / 2); res.rows = out.slice(0, keep); res.shown = keep;
    res.note = 'Only the first ' + keep + ' rows fit here; ask for fewer columns or a narrower filter.'; s = JSON.stringify(res);
  }
  return s;
}
""")
a = sub(a, "  let fallbacks = true, usage = { input: 0, output: 0, cache_read: 0 }, lastFind = null;",
           "  let fallbacks = true, usage = { input: 0, output: 0, cache_read: 0 }, lastFind = null;\n"
           "  /* perch 22: Show more and \"Showing N of M\" belong to the photos the answer shows: the search whose page starts with\n"
           "     exactly those photos continues after them; any other answer (none, a few from the middle, a timeout) has none */\n"
           "  const finds = [];\n"
           "  const moreFor = (photos) => {\n"
           "    const cited = (photos || []).map(p => p.kind + ':' + p.id); if (!cited.length) return null;\n"
           "    const set = new Set(cited);\n"
           "    for (let i = finds.length - 1; i >= 0; i--) { const o = finds[i]; if (cited.length <= o.refs.length && o.refs.slice(0, cited.length).every(r => set.has(r))) return o.moreAt(cited.length); }\n"
           "    return null;\n"
           "  };")
a = sub(a, "res.status(200).json({ reply, photos: photos || [], more: lastFind && lastFind.more ? lastFind.more : null, order:",
           "res.status(200).json({ reply, photos: photos || [], more: moreFor(photos), order:")
a = sub(a, "const out = await findPhotos(person, token, pid, b.input, store, null); if (!out.result.error) lastFind = out;",
           "const out = await findPhotos(person, token, pid, b.input, store, null); if (!out.result.error) { lastFind = out; finds.push(out); }")
save(T_API, a)

# ============================================================================================ the gate
g = load(src(T_GATE, 'gate_perch1.mjs'))
g = sub(g, "b0.build === 'perch 21 · ask · 2026-12-06'", "b0.build === 'perch 22 · panel fixes · 2026-12-06'")
g = sub(g, "/* ---- perch 14 (5 Dec 2026): CompanyCam's colours, and what was still broken.", "/* ---- perch 14 (5 Dec 2026): Perch's colours (Theo's pick), and what was still broken.")
# perch 22 (1): Ask crew is data-askcrew, the Ask buttons data-askopen
g = sub(g, "await pg.click('[data-ask=\"h8\"]'); await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'job_messages')); await pg.waitForSelector('[data-ask=\"h8\"][disabled]');",
           "await pg.click('[data-askcrew=\"h8\"]'); await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'job_messages')); await pg.waitForSelector('[data-askcrew=\"h8\"][disabled]');")
g = sub(g, "btn: document.querySelector('[data-ask=\"h8\"]').textContent.trim() }));", "btn: document.querySelector('[data-askcrew=\"h8\"]').textContent.trim() }));")
g = sub(g, "await CLK15(pg, '#drawer [data-ask]'); await pg.waitForTimeout(250); o.sheet = await EV15(pg, ASKST21);",
           "await CLK15(pg, '#drawer [data-askopen]'); await pg.waitForTimeout(250); o.sheet = await EV15(pg, ASKST21);")
# perch 22: the fake storage keeps the upload's signal, and can leave one upload hanging until it is aborted; limits kept
g = sub(g, "      upload: (p, f) => { if (!navigator.onLine) return Promise.resolve({ error: NOSIG.error }); calls.uploads.push({ path: p, size: f.size, type: f.type, t: Date.now(), as: window.__auth ? who() : undefined });\n",
           "      upload: (p, f, uo) => { if (!navigator.onLine) return Promise.resolve({ error: NOSIG.error }); calls.uploads.push({ path: p, size: f.size, type: f.type, t: Date.now(), as: window.__auth ? who() : undefined, sig: !!(uo && uo.signal) });\n"
           "        if (window.__upHang > 0) { window.__upHang--; return new Promise((res, rej) => { const sg = uo && uo.signal; if (sg) sg.addEventListener('abort', () => { (calls.aborts = calls.aborts || []).push({ p, t: Date.now() }); rej(new DOMException('The operation was aborted.', 'AbortError')); }); }); }   /* perch 22 */\n")
# perch 22: the server half: a database without binned_at yet
g = sub(g, "    if (q.startsWith('project_photos?')) { const cnt = /^project_photos\\?select=id&/.test(q);",
           "    if (q.startsWith('project_photos?') && DB.noBin && /binned_at/.test(q)) return R(400, { code: '42703', message: 'column project_photos.binned_at does not exist' });   /* perch 22 */\n"
           "    if (q.startsWith('project_photos?')) { const cnt = /^project_photos\\?select=id&/.test(q);")
# perch 22 (4): Ask's CompanyCam match needs the town too (changed on purpose: ccB is the same street in another zip)
g = sub(g, "    S.street = { n: c2.length, ab: c2.length > 0 && c2.every(u => u.includes('project_id=in.(\"ccA\",\"ccB\")')), noC: !c2.some(u => u.includes('ccC')) };",
           "    S.street = { n: c2.length, ab: c2.length > 0 && c2.every(u => u.includes('project_id=in.(\"ccA\")')), noC: !c2.some(u => u.includes('ccC')) && !c2.some(u => u.includes('ccB')) };")
g = sub(g, "'perch 21 (7): a job with no link uses every CompanyCam job at the same street, never one at another street', S.street);",
           "'perch 21 (7), perch 22: a job with no link uses every CompanyCam job at the same street and town (zip), never one at another street or the same street in another town', S.street);")
SRV22 = r"""    /* ---- perch 22 (4): db_select's total and scrub, the bin, Show more from the photos shown ---- */
    const toolRes = () => { const out = []; (globalThis.__REQS__ || []).forEach(rq => (rq.messages || []).forEach(m => { if (Array.isArray(m.content)) m.content.forEach(b => { if (b && b.type === 'tool_result') out.push(b); }); })); return out; };
    const lastRes = () => { const l = toolRes(); return l[l.length - 1] || null; };
    DB.pp = [{ id: 'aaaaaaaa-1111-4111-8111-111111111111', project_id: JOB, created_at: '2024-09-05T15:00:00Z', taken_at: '2024-09-05T15:00:00Z', caption: 'Retail sample caption', storage_path: 'projects/x/y.jpg', created_by: 'rep@cardinal.test' }];
    reset([use('db_select', { table: 'project_photos', select: 'id,caption,lat,storage_path', limit: 5 }), say('Done.')]);
    await call('tok-theo', { question: 'how many photos', history: [], context: { app: 'perch', project_id: null } });
    let dj = null; const dr = lastRes(); try { dj = JSON.parse(dr && dr.content); } catch (e) { dj = null; }
    const ds = seen.filter(s => /\/project_photos\?/.test(s.url)).map(s => s.url);
    S.p22sel = { total: dj && dj.total, shown: dj && dj.shown, rows: dj && Array.isArray(dj.rows) ? dj.rows.length : -1, cap: dj && dj.rows && dj.rows[0] ? dj.rows[0].caption : null, sel: ds.length === 1 && ds[0].includes('select=id,caption,taken_at,created_at&'), bin: ds.length === 1 && ds[0].includes('binned_at=is.null') };
    reset([use('db_select', { table: 'companycam_photos', select: 'id' }), say('Done.')]);
    await call('tok-jerry', { question: 'q', history: [], context: { app: 'perch', project_id: null } });
    const rr = lastRes(); S.p22sel.rep = { err: !!(rr && rr.is_error), text: rr ? String(rr.content).slice(0, 80) : '', cc: seen.filter(s => /companycam_/.test(s.url)).length };
    reset([use('find_photos', { job_id: JOB }), say('Here [photo:cc:X1].')]);
    const m1 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const fb = seen.filter(s => /\/project_photos\?/.test(s.url)).map(s => s.url);
    reset([use('find_photos', { job_id: JOB }), say('Here [photo:pp:aaaaaaaa-1111-4111-8111-111111111111].')]);
    const m2 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    reset([use('find_photos', { job_id: JOB }), say('Nothing to show here.')]);
    const m3 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.p22more = { a: m1.js && m1.js.more, na: ((m1.js && m1.js.photos) || []).length, b: m2.js ? m2.js.more : 'x', c: m3.js ? m3.js.more : 'x' };
    S.p22bin = { find: fb.length > 0 && fb.every(u => u.includes('binned_at=is.null')) };
    reset([use('find_photos', { job_id: JOB, before: '2026-02-10' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.p22taken = seen.filter(s => /\/project_photos\?/.test(s.url)).some(u => u.url.includes('or(taken_at.lt."2026-02-10T05:00:00Z",and(taken_at.is.null,created_at.lt."2026-02-10T05:00:00Z"))'));
    DB.noBin = true;
    reset([use('find_photos', { job_id: JOB, source: 'perch' }), say('Here [photo:pp:aaaaaaaa-1111-4111-8111-111111111111].')]);
    const nb = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const nbU = seen.filter(s => /\/project_photos\?/.test(s.url)).map(s => s.url);
    S.p22bin.old = { st: nb.st, photos: ((nb.js && nb.js.photos) || []).length, without: nbU.some(u => !u.includes('binned_at')) };
    reset([use('db_select', { table: 'project_photos', select: 'id' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: null } });
    const ob = lastRes(); S.p22bin.oldSel = !!ob && !ob.is_error && /"total":1/.test(String(ob.content));
    DB.noBin = false;
"""
g = sub(g, "    S.more = { st: mo.st, model: globalThis.__REQS__.length, photos: ((mo.js && mo.js.photos) || []).length, reply: mo.js && mo.js.reply };\n  } finally { console.log = quiet; globalThis.fetch = f0; }",
           "    S.more = { st: mo.st, model: globalThis.__REQS__.length, photos: ((mo.js && mo.js.photos) || []).length, reply: mo.js && mo.js.reply };\n" + SRV22 + "  } finally { console.log = quiet; globalThis.fetch = f0; }")
OK22 = r"""  ok(!!S.p22sel && S.p22sel.total === 1 && S.p22sel.shown === 1 && S.p22sel.rows === 1 && S.p22sel.cap === '' && S.p22sel.sel === true,
    'perch 22 (4): db_select answers the number of matching rows (total, from count=exact) with the rows shown, asks only for the allowed columns (no place, no storage path), and blanks a stored text with either of the two words', S.p22sel);
  ok(!!S.p22sel && !!S.p22sel.rep && S.p22sel.rep.err === true && /not available in Perch/.test(S.p22sel.rep.text) && S.p22sel.rep.cc === 0,
    'perch 22 (4): the sales rep\'s db_select of the CompanyCam table is refused before anything is read', S.p22sel && S.p22sel.rep);
  ok(!!S.p22bin && S.p22bin.find === true && S.p22sel.bin === true && !!S.p22bin.old && S.p22bin.old.st === 200 && S.p22bin.old.photos === 1 && S.p22bin.old.without === true && S.p22bin.oldSel === true,
    'perch 22 (4): Ask never finds a binned photo (find_photos and db_select ask for binned_at is null); before the bin\'s SQL has run (no such column) both ask again without it and still answer', { bin: S.p22bin, sel: S.p22sel && S.p22sel.bin });
  ok(!!S.p22more && !!S.p22more.a && S.p22more.na === 1 && S.p22more.a.offset === 1 && !!S.p22more.a.cursor && S.p22more.a.cursor.pp === 0 && S.p22more.a.cursor.cc === 1 && S.p22more.a.total === 13 && S.p22more.b === null && S.p22more.c === null,
    'perch 22 (4): Show more and its "Showing N of M" come from the photos the answer shows: one photo shown continues after that one photo (offset 1, the cursor past it alone); an answer showing a photo from the middle of the page, or none, offers no Show more', S.p22more);
  ok(S.p22taken === true, 'perch 22 (4): a find\'s date range reads when the photo was taken (the upload time only for a photo with no taken time)', S.p22taken);
"""
g = sub(g, "  ok(S.more.st === 200 && S.more.model === 0 && S.more.photos > 0 && S.more.reply === '', 'perch 21 (8): Show more runs the search once with no model call', S.more);\n});",
           "  ok(S.more.st === 200 && S.more.model === 0 && S.more.photos > 0 && S.more.reply === '', 'perch 21 (8): Show more runs the search once with no model call', S.more);\n" + OK22 + "});")
GATE22 = r"""
/* ==== perch 22 (6 Dec 2026): the panel's fixes, on the page ==== */
const P22 = pathToFileURL(file).href;
const RUN22 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p22 ' + key); await T('perch 22: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 22: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const ASKIN22 = () => ({ ask: !!document.getElementById('ask'), ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row.project_id) });
/* 1: the Ask buttons never post to the job chat, and Ask crew never opens Ask */
await RUN22('Ask and Ask crew', Object.assign({ __more: true }, F21), [ASKF21], async (pg, o) => {
  await pg.goto(P22 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
  o.menu = await CLK15(pg, '#drawer [data-askopen], #drawer [data-ask="menu"]'); await pg.waitForTimeout(500); o.m = await EV15(pg, ASKIN22);
  await CLK15(pg, '#askClose'); await pg.waitForTimeout(200);
  await OPEN19(pg, 'a1', 'wide'); await EV15(pg, () => window.scrollTo(0, 600)); await pg.waitForTimeout(400); o.bar = await CLK15(pg, '#askBar'); await pg.waitForTimeout(500); o.b = await EV15(pg, ASKIN22); o.b.st = await EV15(pg, ASKST21);
  await pg.goto(P22 + '?wide'); await READY19(pg); await CLK15(pg, '.tabbar [data-go="took"]'); await WAITF(pg, () => !!document.querySelector('.okask'), null, 4000);
  o.crew = await CLK15(pg, '.okask'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'job_messages'), null, 3000); await pg.waitForTimeout(500); o.c = await EV15(pg, ASKIN22);
}, PHONE19);
{ const o = LD['Ask and Ask crew'] || {}, m = o.m || {}, b = o.b || {}, c = o.c || {};
  ok(o.menu && m.ask === true && (m.ins || ['x']).length === 0 && o.bar && b.ask === true && (b.ins || ['x']).length === 0 && o.crew && c.ask === false && (c.ins || []).join() === 'h8',
    'perch 22 (1): Ask from the menu and from a client\'s top bar opens Ask and posts nothing to any job chat; Ask crew on To OK posts its one note to that job and never opens Ask (each has its own attribute)', { menu: o.menu, bar: o.bar, crew: o.crew, m, b, c }); }
/* 5: the phone's picker takes every photo picked */
await RUN22('phone picker, 60 photos', {}, [], async (pg, o, c) => {
  o.open = await OPEN19(pg, 'a1'); await c.setOffline(true); await pg.waitForTimeout(200);
  await pg.setInputFiles('#libIn', Array.from({ length: 60 }, (_, i) => JPF(i % 4, 'many' + i + '.jpg')));
  await WAITF(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length >= 60, null, 20000);
  o.n = await EV15(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length);
  o.toast = await EV15(pg, () => (window.__toastLog || []).join('|') + '|' + ((document.getElementById('toast') || {}).textContent || ''));
  await c.setOffline(false);
}, PHONE19);
{ const o = LD['phone picker, 60 photos'] || {};
  ok(o.open && o.n === 60, 'perch 22 (5): 60 photos picked from the phone are all queued (none dropped after the 50th); they send one at a time', { n: o.n, toast: o.toast }); }
/* 6: an upload that runs out of time is aborted before the next try, never overlapping it */
await RUN22('upload cut off', { __upHang: 1, PERCH_UP_MS: 700, PERCH_Q_SCALE: 0.02 }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1');
  await pg.setInputFiles('#libIn', JPF(0, 'slow.jpg'));
  o.done = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 15000);
  o.u = await EV15(pg, () => ({ up: window.__calls.uploads.map(u => ({ p: u.path, t: u.t, sig: !!u.sig })), ab: (window.__calls.aborts || []).slice() }));
});
{ const o = LD['upload cut off'] || {}, u = o.u || {}, up = u.up || [], ab = u.ab || [];
  ok(o.open && o.done && up.length >= 2 && up[0].sig === true && ab.length === 1 && ab[0].p === up[0].p && up[1].p === up[0].p && up[1].t >= ab[0].t,
    'perch 22 (6): an original that does not finish in time is aborted (its request carries a signal) before the same file is sent again, so two uploads of one file never run at once; then it lands', { done: o.done, up: up.slice(0, 4), ab }); }
/* 7: the selection bar and the docked Team chat at 1600+ */
await RUN22('select beside the Team chat', IMG20, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(300);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph] >> nth=0'); await pg.waitForTimeout(250);
  o.r = await EV15(pg, () => { const s = document.getElementById('selbar'), c = document.getElementById('chat'); if (!s || !c) return { s: !!s, c: !!c }; const a = s.getBoundingClientRect(), b = c.getBoundingClientRect(); return { s: true, c: true, dock: document.body.classList.contains('has-chat'), selR: Math.round(a.right), chatL: Math.round(b.left), btns: [...s.querySelectorAll('button')].every(x => { const r = x.getBoundingClientRect(); return r.right <= b.left + 1; }) }; });
}, { vp: DESK });
{ const o = LD['select beside the Team chat'] || {}, r = o.r || {};
  ok(o.open && r.s && r.c && r.dock && r.selR <= r.chatL + 1 && r.btns, 'perch 22 (7): at 1720 with the Team chat docked, the selection bar ends where the chat begins and none of its buttons is under the chat', r); }
/* 8: the Team chat reads out a new note from someone else, never the whole thread */
await RUN22('Team chat read out', {}, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await CHATOPEN19(pg); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => { const l = document.getElementById('chatlist'), s = document.getElementById('chatsay'); return { live: l ? l.getAttribute('aria-live') : 'none', say: s ? { role: s.getAttribute('role'), t: s.textContent } : null }; });
  await EV15(pg, () => { window.Perch.state.chat.push({ id: 'n22', project_id: 'a1', body: 'Gutter guard is on the truck', photo_id: null, created_by: 'crew@cardinal.test', created_at: new Date().toISOString(), deleted: false }); chatRepaint(); });
  await pg.waitForTimeout(200);
  o.b = await EV15(pg, () => ((document.getElementById('chatsay') || {}).textContent || ''));
}, PHONE19);
{ const o = LD['Team chat read out'] || {}, a = o.a || {};
  ok(o.open && a.live === null && !!a.say && a.say.role === 'status' && a.say.t === '' && /^New message from .+: Gutter guard is on the truck$/.test(o.b || ''),
    'perch 22 (8): the Team chat list is not a live region (a redraw is never read out); a quiet status line says nothing on opening and reads out only a new note from someone else', { a, b: o.b }); }
/* 2, 3: CompanyCam links renewed on a failed picture and before they end; the fallback for every client; the count */
const CCF22 = () => { const f0 = window.fetch; window.__ccAsk = [];
  const J = (st, x) => Promise.resolve(new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json' } }));
  const IMG = (k, n) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#c9d3dc"/><text x="20" y="60" font-size="30" fill="#142334">Sample ' + k + ' v' + n + '</text></svg>');
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (!/\/api\/(perch-cc|companycam-job)$/.test(s)) return f0.apply(this, arguments);
    let body = null; try { body = JSON.parse((o && o.body) || 'null'); } catch (e) {}
    window.__ccAsk.push({ url: s.replace(/^.*\/api\//, '/api/'), body }); const n = window.__ccAsk.filter(x => x.url === '/api/perch-cc').length;
    if (/companycam-job$/.test(s)) return J(200, { ok: true, linked: true, photos: [{ id: 'ccp3', thumb: IMG(3, n), full: IMG(3, n), at: '2025-03-02T15:00:00Z' }] });
    const bad = window.__ccBad && n === 1, B = 'data:image/gif;base64,AAAA';
    const ph = [{ id: 'ccp1', at: '2025-05-02T15:00:00Z', caption: '', by: 'Sample Person', thumb: bad ? B : IMG(1, n), full: bad ? B : IMG(1, n) }, { id: 'ccp2', at: '2025-04-02T15:00:00Z', caption: '', by: 'Sample Person', thumb: bad ? B : IMG(2, n), full: bad ? B : IMG(2, n) }];
    return J(200, window.__ccMiss ? { ok: true, linked: true, expires_in: 600, total: 3, photos: ph.slice(0, 1), missing: [{ id: 'ccp3', at: '2025-03-02T15:00:00Z', caption: '', by: 'Sample Person' }] } : { ok: true, linked: true, expires_in: 600, total: 2, photos: ph, missing: [] }); }; };
const CCN22 = () => window.__ccAsk.filter(x => x.url === '/api/perch-cc').length;
const CCOPEN22 = async (pg) => { await CLK15(pg, '#ccShow'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length > 0 || /no Cardinal copy/.test(((document.getElementById('ccsec') || {}).innerText || '')), null, 5000); await EV15(pg, () => { const s = document.getElementById('ccsec'); if (s) s.scrollIntoView(); }); };
await RUN22('CompanyCam link renewed when a picture fails', { __cc20: true, __ccBad: true }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg);
  o.ok = await WAITF(pg, () => { const im = [...document.querySelectorAll('#ccsec [data-ccph] img')]; return im.length === 2 && im.every(i => i.complete && i.naturalWidth > 0); }, null, 8000);
  o.n = await EV15(pg, CCN22);
}, PHONE19);
await RUN22('CompanyCam link renewed before it ends', { __cc20: true, PERCH_CC_RENEW_MS: 1500, PERCH_SWEEP_MS: 400 }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg);
  await CLK15(pg, '#ccsec [data-ccph] >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.ok = await WAITF(pg, () => { const v = document.querySelector('#viewer .pic img'), t = document.querySelector('#ccsec [data-ccph] img'); return !!v && !!t && /%20v[2-9]/.test(v.getAttribute('src') || '') && /%20v[2-9]/.test(t.getAttribute('src') || ''); }, null, 9000);
  o.n = await EV15(pg, CCN22);
}, PHONE19);
await RUN22('CompanyCam fallback, client not linked', { __ccTok: true, __ccMiss: true, PERCH_NOW: Date.parse('2026-12-20T12:00:00-05:00') }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg); await pg.waitForTimeout(400);
  o.s = await EV15(pg, () => ({ asks: window.__ccAsk.map(a => a.url + ' ' + JSON.stringify(a.body)), tiles: document.querySelectorAll('#ccsec [data-ccph]').length, text: ((document.getElementById('ccsec') || {}).innerText || '').replace(/\s+/g, ' ') }));
}, PHONE19);
await RUN22('CompanyCam after 5 Jan, counted', { __cc20: true, __ccMiss: true, PERCH_NOW: Date.parse('2027-01-06T12:00:00-05:00') }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg); await pg.waitForTimeout(400);
  o.s = await EV15(pg, () => ({ asks: window.__ccAsk.length, tiles: document.querySelectorAll('#ccsec [data-ccph]').length, text: ((document.getElementById('ccsec') || {}).innerText || '').replace(/\s+/g, ' ') }));
}, PHONE19);
{ const L = k => LD[k] || {}, e = L('CompanyCam link renewed when a picture fails'), t = L('CompanyCam link renewed before it ends'), f = L('CompanyCam fallback, client not linked'), af = L('CompanyCam after 5 Jan, counted'), fs = f.s || {}, as = af.s || {};
  ok(e.open && e.ok && e.n === 2, 'perch 22 (2): a CompanyCam tile whose link no longer loads asks Perch\'s route again (once) and takes the new links in place', { ok: e.ok, n: e.n });
  ok(t.open && t.ok && t.n >= 2, 'perch 22 (2): the CompanyCam links are renewed before they end, by the same mechanism, in the tiles and in the open viewer (no redraw)', { ok: t.ok, n: t.n });
  ok(f.open && (fs.asks || []).length === 2 && /^\/api\/companycam-job /.test(fs.asks[1]) && /"street_match":true/.test(fs.asks[1]) && /"client_id":"a1"/.test(fs.asks[1]) && fs.tiles === 2 && !/no Cardinal copy/.test(fs.text || ''),
    'perch 22 (3): before 5 Jan 2027 a photo with no Cardinal copy falls back to the companycam-job route for a client with no link too (the one job at its street and town), and shows', fs);
  ok(af.open && as.asks === 1 && as.tiles === 1 && /1 CompanyCam photo has no Cardinal copy, so it is not shown\./.test(as.text || '') && /Only the newest 2 of 3 CompanyCam photos are read here\./.test(as.text || ''),
    'perch 22 (3): from 5 Jan 2027 a photo with no Cardinal copy is counted on screen instead of dropped silently, and a job with more photos than were read says so', as); }
"""
g = sub(g, "ok(errs.length === 0, 'no page errors'", GATE22 + "\nok(errs.length === 0, 'no page errors'")
assert U not in GATE22 and NBSP not in GATE22 and CR not in GATE22
save(T_GATE, g)

# ============================================================================================ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch21.py.\n") and '· perch 22 ·' not in d
LOG22 = r"""- 2026-12-06 · perch 22 · the panel's fixes (branch claude/perch-pastjobs, not published; api/assistant.js and api/companycam-job.js are live Cardinal app routes too: the CRM's requests are answered as before, companycam-job only gains an opt-in street_match that the CRM never sends). The 15-judge panel on perch 11-21 confirmed 32 findings, 13 important. Important, all fixed: Ask crew (To OK) and the Ask buttons shared data-ask, so the menu's and the top bar's Ask posted "Needs a finished photo" to a job called menu or bar and Ask crew opened the Ask sheet: now data-askcrew and data-askopen. The ten-minute CompanyCam links were never renewed: ccRenew renews them shortly before they end and when a picture fails to load (at most every 20 s), for the tiles and the open viewer in place; Recents, Today and the cover photos are signed again after 50 minutes (one sweep, 30 s and on coming back to the page). CompanyCam photos taken after the 6 Dec copy have no cc/ file: until 5 Jan 2027 every client falls back photo by photo to companycam-job (a client with no link asks with street_match for the one job at its street and town), and whatever still has no copy, and everything after 5 Jan, is counted on screen; perch-cc gives the job's total and Perch says when only the newest 300 were read. db_select answers {total, shown, offset, rows} with count=exact and the rules say a count comes only from a tool's total. Ask never returns a binned photo (binned_at=is.null on find_photos and db_select, asked again without it until the bin's SQL has run). Show more and "Showing N of M" come from the photos the answer shows (the search whose page starts with exactly those photos; any other answer, a timeout included, has none). The phone's picker queues every photo (a toast past 50). An original that runs out of time is aborted before it is tried again (AbortController through a Perch fetch for storage uploads; the fake records the signal), and the time grows with the file (20 KB/s, 3 minutes at least). The selection bar stops at the docked Team chat at 1600+ (and at the Ask drawer below it), and a toast sits above the bar, at a computer and on a phone (beside the chat the bar is narrower and its buttons were under the toast: perch 20's download check caught it; on a phone the toast had always covered the bar's top row). The Team chat list is no longer aria-live; a visually hidden status reads out only a new note from someone else. Ask's CompanyCam street match needs the town or zip too (sameTown moved into companycam-job.js and shared). Minors fixed: a find's date range reads the taken time (the upload time only when there is none); job names and CompanyCam captions with either word are blanked; Esc with the Ask drawer open closes only Ask; a sheet gives focus back to what opened it; Ask's answer is read out; the Map keeps a not-found address for a day; the service worker tells the page when a newer Perch arrived after the kept copy was shown, and no longer keeps Leaflet (cache v2); a sign-in ended elsewhere goes to sign-in with a sentence; Home greets by the team name; Ask crew says Team chat; a failed Ask picture link is asked for again; comments no longer say the colours copy CompanyCam's (Theo's pick, colours unchanged). Changed on purpose in the gate: Ask crew and the menu's Ask are found by their new attributes; perch 21's same-street check now expects the same street AND town only; the fake storage keeps an upload's signal and can hang one upload until it is aborted; the fake database can lack binned_at. Not in this build: the CompanyCam top-up copy (written up for Theo outside the repo), several CompanyCam jobs at one house, dialogs making the page behind inert, fewer reloads after a photo lands. Script: patch_perch22.py."""
d += '\n' + LOG22 + '\n'
save(T_LOG, d)

print('ok perch 22:', T_HTML, T_SW, T_API, T_PCC, T_CCJ, T_GATE, T_LOG)
