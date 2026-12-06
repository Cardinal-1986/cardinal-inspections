# patch_perch23.py - perch 23: the verifiers' fixes to perch 22, and Theo's "Request photo" (6 Dec 2026).
#
# The two verifiers of perch 22 (a34cdf6) found three important regressions and several minors. This build:
#   1  A sign-in that ends elsewhere (SIGNED_OUT, sbWatch) wipes exactly what Sign out wipes, through one shared
#      function (sessionWipe): clients, evidence, meta, covers, Recents, the past jobs, the CompanyCam state, the chat
#      and its drafts (memory and this phone), Ask, the selection, the bin rows, every open sheet (Show a customer
#      included, by its own SCX) and the viewer. The next person never sees the last person's data.
#   2  CompanyCam links are renewed only while that client's CompanyCam photos are on screen (the section, or one open
#      in the viewer) and the tab is in view. Leaving the client page stops it; coming back to the tab starts it again
#      (visibilitychange). A renewal that fails waits two minutes before the next try.
#   3  Ask's CompanyCam match (api/assistant.js) takes the town and zip from the job's own city / state / zip columns
#      when its address line has none; only a job with no town anywhere is matched on the street alone. Never another
#      town the job is known to be in.
#   Minors: a failed Ask picture is remembered (no new signing on every redraw; an image error asks again, at most every
#   20 s); the Ask tiles are signed again after an hour by the one sweeper; an upload's abort signal is bound to its own
#   request when qUp starts (the storage call's fetch, not a shared variable read when the fetch starts); Ask asks again
#   for binned_at 10 minutes after finding it missing; a pick of more than 50 photos is read and stored 50 at a time and
#   stops (saying how many) when the phone's storage has no room; Esc typed in the Ask or Team chat box no longer ends
#   the selection; a sheet's focus return is skipped when another sheet opened; a gate message no longer says the page
#   runs on CompanyCam's colours; 'void next;' and its dead counts are gone.
#   Theo, 6 Dec: To OK's "Ask crew" is "Request photo" (data-reqphoto); after a tap it reads "Requested" and the toast
#   says "Requested in the Team chat: Needs a finished photo."
#
# Usage: python -X utf8 -I patch_perch23.py [base_dir]
#   base_dir holds index.html, assistant.js, gate_perch1.mjs and cardinal_build_log.md as they were at perch 22
#   (a34cdf6); without it the repo's own files are read. The results are always written into the repo. LF only, atomic.
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = sys.argv[1] if len(sys.argv) > 1 else None
NBSP, CR = chr(160), chr(13)
U = chr(92) + 'u'

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_API = os.path.join(REPO, 'api', 'assistant.js')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(HERE, '..', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    with open(p, 'rb') as f:
        return f.read().decode('utf-8').replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp23'
    with open(tmp, 'wb') as f:
        f.write(s.encode('utf-8'))
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b and CR not in b, b[:120]
    return s.replace(a, b)


# ============================================================================================ perch/index.html
h = load(src(T_HTML, 'index.html'))
h0 = h
assert "var PERCH_BUILD = 'perch 22 · panel fixes · 2026-12-06';" in h and 'perch 23' not in h
h = sub(h, "var PERCH_BUILD = 'perch 22 · panel fixes · 2026-12-06';", "var PERCH_BUILD = 'perch 23 · session fixes · 2026-12-06';")

# ---- minor: the upload's abort signal is bound to its own request (no shared QUPCTL read when the fetch starts)
h = sub(h, """/* perch 22: the photo being sent can be cut off. The upload in progress carries QUPCTL's signal, so when Perch stops
   waiting for it the request itself ends before the next try starts: two uploads of one file never run at once */
var QUPCTL = null;
function perchFetch(u, o){ var c = QUPCTL, s = String((u && u.url) || u || '');
  if(c && /\\/storage\\/v1\\/object\\/photos\\//.test(s) && !(o && o.signal)) o = Object.assign({}, o || {}, { signal: c.signal });
  return fetch(u, o); }
var sb = window.PERCH_TEST_CLIENT || (window.supabase && window.supabase.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' }, global: { fetch: perchFetch } }) : sbOff());""",
"""var sb = window.PERCH_TEST_CLIENT || (window.supabase && window.supabase.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' } }) : sbOff());""")
h = sub(h, "sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' }, global: { fetch: perchFetch } }); sbWatch();",
           "sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: 'cr-perch-auth' } }); sbWatch();")
h = sub(h, """  QUPCTL = ctl;
  try{ r = await withTimeout(sb.storage.from('photos').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false, signal: ctl ? ctl.signal : undefined }), ms); }catch(e){ r = { error: e }; }
  finally{ if(QUPCTL === ctl) QUPCTL = null; if(ctl) try{ ctl.abort(); }catch(e0){} }""",
"""  /* perch 23: this upload's own signal, bound here to the one request it makes (the storage call's own fetch, for this
     call only), never read from a shared variable when the request starts: a late start after the time ran out goes out
     already aborted, and never carries the next try's signal */
  var api = sb.storage.from('photos');
  if(ctl && api && typeof api.fetch === 'function'){ var f0 = api.fetch; api.fetch = function(u, o){ return f0.call(api, u, Object.assign({}, o || {}, { signal: ctl.signal })); }; }
  try{ r = await withTimeout(api.upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false, signal: ctl ? ctl.signal : undefined }), ms); }catch(e){ r = { error: e }; }
  finally{ if(ctl) try{ ctl.abort(); }catch(e0){} }""")
assert 'QUPCTL' not in h and 'perchFetch' not in h

# ---- minor: a sheet's focus return is skipped when another sheet opened meanwhile
h = sub(h, "  if(fr) setTimeout(function(){ var a = document.activeElement; if((!a || a === document.body) && document.body.contains(fr)) try{",
           "  if(fr) setTimeout(function(){ var a = document.activeElement; if((!a || a === document.body) && !document.querySelector('#scrim,#pick,#drawer,#viewer') && document.body.contains(fr)) try{")

# ---- minor: a big library pick is read and stored 50 at a time
h = sub(h, "document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; if(f.length > PAGE) toast('Adding all ' + f.length + ' photos. They send one at a time.'); addPhotos(f, 'library', pk);   /* perch 22: none left out */ });\n",
"""document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; if(f.length > PAGE){ toast('Adding all ' + f.length + ' photos, ' + PAGE + ' at a time. They send one at a time.'); libChunks(f, pk); } else addPhotos(f, 'library', pk);   /* perch 22: none left out */ });
/* perch 23: a big pick is read and stored 50 at a time, so the phone never holds hundreds of originals in memory at
   once; when the phone's storage has no room for the next 50, the rest are left out and the toast says how many */
async function libChunks(f, pk){
  pk = pk && pk.pid ? pk : { pid: S.pid, mark: MARKS[S.filt] ? S.filt : null, shot: S.shot };
  for(var i = 0; i < f.length; i += PAGE){
    var part = f.slice(i, i + PAGE), need = part.reduce(function(n, x){ return n + (x.size || 0); }, 0), est = null;
    if(i > 0 && navigator.storage && navigator.storage.estimate) try{ est = await navigator.storage.estimate(); }catch(e){}
    if(est && est.quota && est.quota - (est.usage || 0) < need * 1.2){ toast((f.length - i) + ' of the ' + f.length + ' photos were not added: the phone’s storage is full. Add them again once these have sent.'); return; }
    await addPhotos(part, 'library', pk);
  }
}
""")

# ---- 1: Sign out and an ended sign-in share one wipe
h = sub(h, "    var lk = lastKey(), dk = draftKey(), sk = csendKey(), so = null; QOUT = true; QEPOCH++;\n",
           "    var lk = lastKey(), so = null; QOUT = true; QEPOCH++;\n")
A1 = "    try{ localStorage.removeItem(dk); localStorage.removeItem(sk); }catch(e5){}   /* perch 19 (1) */\n"
B1 = "    renderSignIn(); qPaint(); hOut(); }\n}\nfunction nearby(){"
assert h.count(A1) == 1 and h.count(B1) == 1
i1, j1 = h.index(A1), h.index(B1)
mid = h[i1 + len(A1):j1]
HEAD1 = "    S.user = null; S.offline = false; QOUT = false;\n"
assert mid.startswith(HEAD1), mid[:120]
rest = mid[len(HEAD1):]
assert rest.startswith("    askForget();") and rest.endswith("delete S.lerr.appts;   /* perch 19 */\n"), rest[-120:]
assert 'ccReset();' in rest and 'S.recents = null;' in rest and 'S.chatDraft = {};' in rest and 'PASTGEN++;' in rest
body = ''.join(('  ' + ln[4:] if ln.startswith('    ') else ln) for ln in rest.splitlines(True))
h = h[:i1] + "    sessionWipe(); QOUT = false;   /* perch 23: the same wipe as a sign-in that ended elsewhere */\n" + h[j1:]
WIPE = ("/* perch 23: everything of the person's that goes when a sign-in ends: Perch's Sign out, and a sign-in that ended\n"
        "   elsewhere (sbWatch). One list for both, so whoever signs in next never sees the last person's clients, photos,\n"
        "   Recents, covers, CompanyCam, chat drafts, Ask, or a sheet left open (Show a customer included) */\n"
        "function sessionWipe(){\n"
        "  try{ localStorage.removeItem(draftKey()); localStorage.removeItem(csendKey()); }catch(e5){}   /* perch 19 (1) */\n"
        "  closeOver(SCX); var vw = document.getElementById('viewer'); if(vw) vw.remove(); VCUR = null; FIXDIRTY = false;\n"
        "  S.user = null; S.offline = false;\n"
        + body +
        "  S.rat = 0; S.covAt = 0;\n"
        "}\n")
assert U not in WIPE and CR not in WIPE
h = sub(h, "/* perch 22: the sign-in ended while Perch was open (signed out on another device, or it could not be renewed): the\n",
           WIPE + "/* perch 22: the sign-in ended while Perch was open (signed out on another device, or it could not be renewed): the\n")
h = sub(h, "      S.user = null; QEPOCH++; askForget(); forgetLast(); renderSignIn('Your sign-in ended. Please sign in again.'); qPaint(); }, 0); }); }catch(e){}\n",
           "      QEPOCH++; sessionWipe(); forgetLast(); renderSignIn('Your sign-in ended. Please sign in again.'); qPaint(); hOut(); }, 0); }); }catch(e){}   /* perch 23: Sign out's own wipe */\n")

# ---- 2: CompanyCam renewal only on the client page, in view; a failure backs off
h = sub(h, "CC.nocopy = 0; CC.at = 0; CC.seq++; }", "CC.nocopy = 0; CC.at = 0; CC.fb = 0; CC.seq++; }")
h = sub(h, "function ccDue(){ return CC.st === 'ok' && CC.at > 0 && Date.now() - CC.at > (+window.PERCH_CC_RENEW_MS || Math.max(60, (CC.ttl || 600) - 90) * 1000); }\n",
"""/* perch 23: renewed only while this client's CompanyCam photos are on screen (the section, or one open in the viewer)
   and the tab is in view: leaving the client page stops it, and coming back to the tab starts it again (the
   visibilitychange sweep). A renewal that fails waits two minutes before the next try */
function ccOnPage(){ return !document.hidden && !!CC.pid && CC.pid === S.pid && (!!document.getElementById('ccsec') || (!!VSET && VSET.kind === 'cc' && !!document.getElementById('viewer'))); }
function ccDue(){ return CC.st === 'ok' && CC.at > 0 && ccOnPage() && Date.now() - (CC.fb || 0) > (+window.PERCH_CC_BACKOFF_MS || 120000) && Date.now() - CC.at > (+window.PERCH_CC_RENEW_MS || Math.max(60, (CC.ttl || 600) - 90) * 1000); }
""")
h = sub(h, "    if(seq !== CC.seq || CC.pid !== pid || !a || !a.linked) return;\n    var by = {}; a.rows.forEach(function(x){ by[x.id] = x; });\n",
           "    if(seq !== CC.seq || CC.pid !== pid) return;\n    if(!a || !a.linked){ CC.fb = Date.now(); return; } CC.fb = 0;   /* perch 23 */\n    var by = {}; a.rows.forEach(function(x){ by[x.id] = x; });\n")
h = sub(h, "  }, function(){}).then(function(){ if(CC.rp === p) CC.rp = null; });\n",
           "  }, function(){ if(seq === CC.seq) CC.fb = Date.now(); }).then(function(){ if(CC.rp === p) CC.rp = null; });   /* perch 23: a failure backs off */\n")
h = sub(h, "  if(ccDue()) ccRenew();\n", "  if(ccDue()) ccRenew();\n  askSweep(now);   /* perch 23: the Ask tiles too */\n")

# ---- minors: Esc typed in the Ask or Team chat box keeps the selection
h = sub(h, "  if(e.key === 'Escape' && SEL.on && !topLayer() && !(ASK.shown && /^(drawer|sheet)$/.test(askMode() || ''))){",
           "  if(e.key === 'Escape' && SEL.on && !topLayer() && !(ASK.shown && /^(drawer|sheet)$/.test(askMode() || '')) && !(e.target && e.target.closest && e.target.closest('#askq,#chatmsg'))){")

# ---- minors: Ask's pictures: a failure is remembered, an image error asks again (throttled), an hour old is renewed
h = sub(h, """<img alt="" data-askimg="' + esc(r) + '"' + (u && u.t ?""", """<img alt="" data-askimg="' + esc(r) + '" onerror="askImgErr(this)"' + (u && u.t ?""")
h = sub(h, "(ASK.turns || []).forEach(function(t){ ((t.a && t.a.photos) || []).forEach(function(p){ var r = askRef(p); if(!ASK.urls[r]){ ASK.urls[r] = { t: '', f: '', busy: 1 }; need.push(p); } }); });\n",
           "(ASK.turns || []).forEach(function(t){ ((t.a && t.a.photos) || []).forEach(function(p){ var r = askRef(p), u = ASK.urls[r]; if(!u || (u.old && !u.busy)){ ASK.urls[r] = { t: u ? u.t : '', f: u ? u.f : '', busy: 1 }; need.push(p); } }); });   /* perch 23: new, or due again */\n")
h = sub(h, "  var put = function(p, t, f){ ASK.urls[askRef(p)] = { t: t || f || '', f: f || t || '' }; };\n",
           "  var put = function(p, t, f){ ASK.urls[askRef(p)] = { t: t || f || '', f: f || t || '', at: Date.now() }; };\n")
h = sub(h, "  need.forEach(function(p){ var r = askRef(p), u = ASK.urls[r]; if(u){ delete u.busy; if(!u.t && !u.f) delete ASK.urls[r]; } });   /* perch 22: one that failed is asked for again */\n",
           "  need.forEach(function(p){ var u = ASK.urls[askRef(p)]; if(u && (u.busy || (!u.t && !u.f))){ delete u.busy; delete u.at; u.fail = Date.now(); } });   /* perch 23: a failure is remembered (a redraw does not ask again) */\n")
h = sub(h, "/* a tile or a line: the photo in Perch's viewer, read-only, with the others of that answer */\nfunction askView(t){",
"""/* perch 23: a picture that does not load asks again for the ones due (it, and any that failed), at most every 20 s;
   the sweep (linkSweep) asks again for links an hour old, and for failures an hour on, while the tab is in view */
function askImgErr(im){ var now = Date.now(); if(now - (ASK.rn || 0) < (+window.PERCH_ASK_RETRY_MS || 20000)) return; ASK.rn = now;
  var r = im.getAttribute('data-askimg'), n = 0; Object.keys(ASK.urls || {}).forEach(function(k){ var u = ASK.urls[k]; if(u && !u.busy && (k === r || u.fail)){ u.old = 1; n++; } }); if(n) askSignAll(); }
function askSweep(now){ if(!ASK.turns) return; var n = 0;
  Object.keys(ASK.urls || {}).forEach(function(k){ var u = ASK.urls[k]; if(!u || u.busy) return; if(!u.old && now - (u.at || u.fail || now) > linkMs()) u.old = 1; if(u.old) n++; });
  if(n && !document.hidden) askSignAll(); }
/* a tile or a line: the photo in Perch's viewer, read-only, with the others of that answer */
function askView(t){""")

# ---- Theo, 6 Dec: To OK's Ask crew is Request photo
h = sub(h, """'<div class="okbtns"><button class="okask" data-askcrew="' + esc(p.id) + '"' + (asked ? ' disabled' : '') + '>' + ICON.cam + (asked ? 'Asked' : 'Ask crew') + '</button>'""",
           """'<div class="okbtns"><button class="okask" data-reqphoto="' + esc(p.id) + '"' + (asked ? ' disabled' : '') + '>' + ICON.cam + (asked ? 'Requested' : 'Request photo') + '</button>'""")
h = sub(h, "/* Ask crew: one note in the job's chat, through the same insert as Send (the database stamps who) */\nasync function askCrew(pid, btn){",
           "/* Request photo (Ask crew before perch 23, Theo 6 Dec): one note in the job's chat, through the same insert as Send\n   (the database stamps who) */\nasync function reqPhoto(pid, btn){")
h = sub(h, "  S.asked[pid] = 1; toast('Asked in the Team chat: Needs a finished photo.');", "  S.asked[pid] = 1; toast('Requested in the Team chat: Needs a finished photo.');")
h = sub(h, "e.target.closest('[data-past],[data-pclient],[data-cmp],[data-askcrew],[data-addlib],", "e.target.closest('[data-past],[data-pclient],[data-cmp],[data-reqphoto],[data-addlib],")
h = sub(h, "  if(t.dataset.askcrew) return askCrew(t.dataset.askcrew, t);", "  if(t.dataset.reqphoto) return reqPhoto(t.dataset.reqphoto, t);")
assert 'askcrew' not in h.lower() and 'Ask crew' not in h.replace('Ask crew before perch 23', '')
assert h.count(U) == h0.count(U) and h.count(NBSP) == h0.count(NBSP) and CR not in h
save(T_HTML, h)

# ============================================================================================ api/assistant.js
a = load(src(T_API, 'assistant.js'))
a0 = a
assert 'perch 23' not in a
a = sub(a, "const HAS_BIN = { project_photos: null };\nconst noBin = (r) => !r.ok && /binned_at/.test(r.text || '');\n",
           "const HAS_BIN = { project_photos: null, at: 0 };\nconst noBin = (r) => !r.ok && /binned_at/.test(r.text || '');\n"
           "/* perch 23: \"no binned_at\" is asked again 10 minutes on, so a warm server starts leaving binned photos out soon after\n"
           "   the bin's SQL runs, without a restart */\n"
           "const BIN_RECHECK_MS = 10 * 60000;\n"
           "const binOn = () => HAS_BIN.project_photos !== false || Date.now() - HAS_BIN.at > BIN_RECHECK_MS;\n")
a = sub(a, "const ai = HAS_AI.project_photos !== false, bin = HAS_BIN.project_photos !== false;", "const ai = HAS_AI.project_photos !== false, bin = binOn();")
a = sub(a, "    if (bin && noBin(r)) { HAS_BIN.project_photos = false; continue; }", "    if (bin && noBin(r)) { HAS_BIN.project_photos = false; HAS_BIN.at = Date.now(); continue; }")
a = sub(a, "{ noBin: HAS_BIN.project_photos === false }", "{ noBin: !binOn() }")
a = sub(a, "    HAS_BIN.project_photos = false;\n    r = await fetch(perchSelectUrl(person, input, { noBin: true }), { headers: h });",
           "    HAS_BIN.project_photos = false; HAS_BIN.at = Date.now();\n    r = await fetch(perchSelectUrl(person, input, { noBin: true }), { headers: h });")
a = sub(a, """  const addr = String(job.address || job.street || '');
  const num = (addr.match(/^\\s*(\\d+)/) || [])[1];
  if (!num) return { how: 'none', ids: [], projects: [] };
  const { sameStreet, sameTown } = await import('./companycam-job.js');
""", """  const { sameStreet, sameTown } = await import('./companycam-job.js');
  /* perch 23: the town comes from the job's own city / state / zip columns when its address line has none; only a job
     with no town anywhere is matched on the street alone (never the same street in a town the job is known not to be in) */
  let addr = String(job.address || job.street || '');
  if (!sameTown(addr, addr)) {
    const town = [String(job.city || '').trim(), [job.state, job.zip].map(x => String(x || '').trim()).filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (town) addr = (addr.split(',')[0].trim() || String(job.street || '').trim()) + ', ' + town;
  }
  const known = sameTown(addr, addr);
  const num = (addr.match(/^\\s*(\\d+)/) || [])[1];
  if (!num) return { how: 'none', ids: [], projects: [] };
""")
a = sub(a, "sameStreet(p.address, addr) && sameTown(p.address, addr)).slice(0, 10);", "sameStreet(p.address, addr) && (!known || sameTown(p.address, addr))).slice(0, 10);")
a = sub(a, "    const jr = await pget(token, 'projects?id=eq.' + f.job_id + '&select=id,name,address,street,checklist');",
           "    const jr = await pget(token, 'projects?id=eq.' + f.job_id + '&select=id,name,address,street,city,state,zip,checklist');")
a = sub(a, """  const page = items.slice(skip, skip + f.limit), upto = items.slice(0, skip + page.length);
  const tookPP = cur || both ? upto.filter(x => x.src === 'pp').length : page.filter(x => x.src === 'pp').length;
  const tookCC = cur || both ? upto.filter(x => x.src === 'cc').length : page.filter(x => x.src === 'cc').length;
  const next = { pp: ppStart + tookPP, cc: ccStart + tookCC };
""", "  const page = items.slice(skip, skip + f.limit);\n")
a = sub(a, "  void next;\n", "")
assert a.count(U) == a0.count(U)
assert CR not in a
save(T_API, a)

# ============================================================================================ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'perch 23' not in g
g = sub(g, "b0.build === 'perch 22 · panel fixes · 2026-12-06'", "b0.build === 'perch 23 · session fixes · 2026-12-06'")
# the fake sign-in can say the session ended (supabase-js's onAuthStateChange)
g = sub(g, "      signOut: (o) => { if (!window.__auth) { window.__signedOut = true;",
           "      onAuthStateChange: (cb) => { (window.__authCbs = window.__authCbs || []).push(cb); return { data: { subscription: { unsubscribe() {} } } }; },   /* perch 23: a test fires SIGNED_OUT */\n"
           "      signOut: (o) => { if (!window.__auth) { window.__signedOut = true;")
# Theo, 6 Dec: Request photo
g = sub(g, "o0.btns === 'Ask crew|Add from library'", "o0.btns === 'Request photo|Add from library'")
g = sub(g, "each with Ask crew and Add from library'", "each with Request photo (perch 23) and Add from library'")
g = sub(g, """  await pg.click('[data-askcrew="h8"]'); await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'job_messages')); await pg.waitForSelector('[data-askcrew="h8"][disabled]');""",
           """  await pg.click('[data-reqphoto="h8"]'); await pg.waitForFunction(() => window.__calls.inserts.some(i => i.table === 'job_messages')); await pg.waitForSelector('[data-reqphoto="h8"][disabled]');""")
g = sub(g, """btn: document.querySelector('[data-askcrew="h8"]').textContent.trim() }));""", """btn: document.querySelector('[data-reqphoto="h8"]').textContent.trim() }));""")
g = sub(g, r"""/Asked/.test(o3.btn), 'Ask crew posts "Needs a finished photo" to that job\'s chat once""", r"""/Requested/.test(o3.btn), 'Request photo (Ask crew before perch 23) posts "Needs a finished photo" to that job\'s chat once""")
# the palette message (Theo's pick, not CompanyCam's)
g = sub(g, r"""'perch 14 (1): the page runs on CompanyCam\'s palette (navy, ink text, a light page and fill, blue, muted grey, the brand yellow and red), with 8px corners and the same fonts'""",
           r"""'perch 14 (1): the page runs on Perch\'s palette, Theo\'s pick (navy, ink text, a light page and fill, blue, muted grey, a yellow and red), with 8px corners and the Figtree font'""")
# 3 and the bin recheck, in the server half
g = sub(g, "    if (q.startsWith('projects?')) return R(200, []);\n",
r"""    if (q.startsWith('projects?id=eq.33333333-4444-4555-8666-777777777777')) return R(200, [{ id: '33333333-4444-4555-8666-777777777777', name: 'Test Birch town', address: '7 Sample Rd', street: '7 Sample Rd', city: 'Dayton', state: 'OH', zip: '45400', checklist: {} }]);   /* perch 23 */
    if (q.startsWith('projects?id=eq.44444444-5555-4666-8777-888888888888')) return R(200, [{ id: '44444444-5555-4666-8777-888888888888', name: 'Test Birch no town', address: '7 Sample Rd', street: '7 Sample Rd', city: null, state: null, zip: null, checklist: {} }]);
    if (q.startsWith('projects?')) return R(200, []);
""")
g = sub(g, "    DB.noBin = false;\n  } finally { console.log = quiet; globalThis.fetch = f0; }\n",
r"""    DB.noBin = false;
    /* perch 23 (3): a job whose address line has no town takes it from its own city / zip columns; with none at all, the street alone */
    const J3 = '33333333-4444-4555-8666-777777777777', J4 = '44444444-5555-4666-8777-888888888888';
    reset([use('find_photos', { job_id: J3, source: 'companycam' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: J3 } });
    const c3 = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url), j3 = seen.find(s => s.url.includes('projects?id=eq.' + J3));
    reset([use('find_photos', { job_id: J4, source: 'companycam' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: J4 } });
    const c4 = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url);
    S.p23town = { cols: !!j3 && /select=[^&]*city/.test(j3.url) && /select=[^&]*zip/.test(j3.url), n3: c3.length, a3: c3.length > 0 && c3.every(u => u.includes('project_id=in.("ccA")')), n4: c4.length, a4: c4.length > 0 && c4.every(u => u.includes('project_id=in.("ccA","ccB")')), noC: !c3.concat(c4).some(u => u.includes('ccC')) };
    /* perch 23: "no binned_at" is asked again 10 minutes on */
    const DN23 = Date.now;
    try { Date.now = () => DN23() + 11 * 60000; reset([use('find_photos', { job_id: JOB, source: 'perch' }), say('Done.')]); await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } }); } finally { Date.now = DN23; }
    S.p23bin = seen.filter(s => /\/project_photos\?/.test(s.url)).some(s => s.url.includes('binned_at=is.null'));
  } finally { console.log = quiet; globalThis.fetch = f0; }
""")
g = sub(g, "  ok(S.bearer.all && S.bearer.noKey && S.rep.cc === 0 && S.rep.pp > 0,",
r"""  ok(!!S.p23town && S.p23town.cols && S.p23town.a3 && S.p23town.a4 && S.p23town.noC, 'perch 23 (3): Ask\'s CompanyCam match reads the town and zip from the job\'s own city and zip columns when its address line has none (the same street in another zip is not matched); a job with no town anywhere is matched on the street alone, never another street', S.p23town);
  ok(S.p23bin === true, 'perch 23: 10 minutes after finding no binned_at column, Ask asks for it again, so binned photos are left out soon after the bin\'s SQL runs, without a restart', { bin: S.p23bin });
  ok(S.bearer.all && S.bearer.noKey && S.rep.cc === 0 && S.rep.pp > 0,""")
GATE23 = r"""/* ---- perch 23 (6 Dec 2026): the verifiers' three regressions in perch 22, and Theo's Request photo */
const P23 = pathToFileURL(file).href;
const RUN23 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p23 ' + key); await T('perch 23: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 23: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
/* 1: a sign-in that ends elsewhere wipes what Sign out wipes, and closes Show a customer */
await RUN23('sign-in ended elsewhere', { __auth: 1 }, [], async (pg, o) => {
  await pg.goto(P23); o.inA = await SIGNIN17(pg, 'rep@cardinal.test');
  await EV15(pg, () => go('recents')); o.rec = await WAITF(pg, () => window.Perch.state.recents != null, null, 6000);
  await EV15(pg, () => go('home')); await pg.waitForTimeout(300);
  o.cl = await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 5000);
  await EV15(pg, () => draftSet('a1', 'A note being typed'));
  o.sc = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 5000);
  o.pre = await EV15(pg, () => ({ rec: window.Perch.state.recents != null, cli: window.Perch.state.clients.length, draft: localStorage.getItem('perch.drafts.rep@cardinal.test'), pick: !!document.querySelector('#pick.scs'), subs: (window.__authCbs || []).length }));
  await EV15(pg, () => { localStorage.removeItem('cr-perch-auth'); (window.__authCbs || []).forEach(f => f('SIGNED_OUT', null)); });
  await WAITF(pg, () => !!document.getElementById('si'), null, 4000); await pg.waitForTimeout(400);
  o.post = await EV15(pg, () => { const S = window.Perch.state; return { si: !!document.getElementById('si'), msg: ((document.getElementById('siMsg') || {}).textContent || ''), pick: !!document.getElementById('pick'), scs: document.body.classList.contains('scs-on'), user: S.user, rec: S.recents, cli: S.clients.length, ev: Object.keys(S.evidence || {}).length, cov: Object.keys(S.covers || {}).length, meta: Object.keys(S.meta || {}).length, chat: (S.chat || []).length, cd: Object.keys(S.chatDraft || {}).length, draft: localStorage.getItem('perch.drafts.rep@cardinal.test'), cc: typeof CC === 'object' ? CC.pid + '|' + CC.st : 'none', ask: typeof ASK === 'object' ? ASK.turns : 'none', past: S.past }; });
  o.inB = await SIGNIN17(pg, 'crew@cardinal.test');
});
{ const o = LD['sign-in ended elsewhere'] || {}, a = o.pre || {}, b = o.post || {};
  ok(o.inA && o.rec && a.rec && a.cli > 0 && !!a.draft && a.pick && a.subs > 0 && b.si && /Your sign-in ended/.test(b.msg || '') && !b.pick && !b.scs && b.user === null && b.rec === null && b.cli === 0 && b.ev === 0 && b.cov === 0 && b.meta === 0 && b.chat === 0 && b.cd === 0 && b.draft === null && b.cc === '|' && b.ask === null && b.past === null && o.inB,
    'perch 23 (1): a sign-in that ends elsewhere (SIGNED_OUT) wipes everything Sign out wipes (clients, Recents, covers, the CompanyCam state, the chat and its drafts, Ask, the past jobs) and closes every sheet, Show a customer included, so the next person signs in to nothing of the last one\'s', { pre: a, post: b, inB: o.inB }); }
/* 2: CompanyCam links are renewed only on the client page, with the tab in view */
await RUN23('CompanyCam renewal off the page', { __cc20: true, PERCH_CC_RENEW_MS: 1500, PERCH_SWEEP_MS: 400 }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg);
  o.on = await WAITF(pg, () => window.__ccAsk.filter(x => x.url === '/api/perch-cc').length >= 3, null, 9000);
  await EV15(pg, () => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForTimeout(600); o.h0 = await EV15(pg, CCN22); await pg.waitForTimeout(3200); o.h1 = await EV15(pg, CCN22);
  await EV15(pg, () => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
  o.back = await WAITF(pg, (k) => window.__ccAsk.filter(x => x.url === '/api/perch-cc').length > k, o.h1, 5000);
  await EV15(pg, () => go('home')); await WAITF(pg, () => !document.getElementById('ccsec'), null, 3000);
  await pg.waitForTimeout(600); o.f0 = await EV15(pg, CCN22); await pg.waitForTimeout(3200); o.f1 = await EV15(pg, CCN22);
}, PHONE19);
{ const o = LD['CompanyCam renewal off the page'] || {};
  ok(o.open && o.on && typeof o.h0 === 'number' && o.h0 === o.h1 && o.back && typeof o.f0 === 'number' && o.f0 === o.f1,
    'perch 23 (2): the CompanyCam links are renewed only while that client\'s CompanyCam photos are on screen: never while the tab is hidden (it starts again when the tab comes back) and never after leaving the client page', { on: o.on, hidden: [o.h0, o.h1], back: o.back, off: [o.f0, o.f1] }); }
/* Theo, 6 Dec: To OK's Request photo, on a phone and on a 3440 monitor (screenshots when SHOTS23 names a folder) */
for (const [k, o2, q] of [['390', PHONE19, ''], ['3440', { vp: WIDE }, '?wide']]) {
  await RUN23('Request photo ' + k, { __more: true }, [], async (pg, o) => {
    await pg.goto(P23 + q); await READY19(pg); await pg.waitForTimeout(300);
    await EV15(pg, () => go('took'));
    o.ready = await WAITF(pg, () => !!document.querySelector('[data-reqphoto="h8"]'), null, 5000); await pg.waitForTimeout(300);
    o.b0 = await EV15(pg, () => { const b = document.querySelector('.okask'); return b ? { t: b.textContent.trim(), a: b.getAttribute('data-reqphoto'), old: document.querySelectorAll('[data-askcrew]').length } : null; });
    if (process.env.SHOTS23) await pg.screenshot({ path: path.join(process.env.SHOTS23, 'took_' + k + '.png') }).catch(() => {});
    await CLK15(pg, '[data-reqphoto="h8"]');
    o.done = await WAITF(pg, () => { const b = document.querySelector('[data-reqphoto="h8"]'); return !!b && b.disabled && /Requested/.test(b.textContent); }, null, 4000);
    o.b1 = await EV15(pg, () => ({ t: ((document.querySelector('[data-reqphoto="h8"]') || {}).textContent || '').trim(), toast: ((document.getElementById('toast') || {}).textContent || ''), ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row) }));
    if (process.env.SHOTS23) await pg.screenshot({ path: path.join(process.env.SHOTS23, 'took_' + k + '_requested.png') }).catch(() => {});
  }, o2);
  const o = LD['Request photo ' + k] || {}, b0 = o.b0 || {}, b1 = o.b1 || {};
  ok(o.ready && b0.t === 'Request photo' && b0.a === 'h8' && b0.old === 0 && o.done && b1.t === 'Requested' && b1.toast === 'Requested in the Team chat: Needs a finished photo.' && (b1.ins || []).length === 1 && b1.ins[0].body === 'Needs a finished photo',
    'perch 23 (Theo, 6 Dec), ' + k + ': To OK\'s button reads Request photo (data-reqphoto); a tap posts the one note, the button then reads Requested, and the toast says Requested in the Team chat', { b0, done: o.done, b1 });
}
"""
assert U not in GATE23 and NBSP not in GATE23 and CR not in GATE23
g = sub(g, "\nok(errs.length === 0, 'no page errors'", "\n" + GATE23 + "\nok(errs.length === 0, 'no page errors'")
save(T_GATE, g)

# ============================================================================================ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch22.py.\n") and '· perch 23 ·' not in d
LOG23 = r"""- 2026-12-06 · perch 23 · the verifiers' fixes to perch 22, and Request photo (branch claude/perch-pastjobs, not published; api/assistant.js is a live Cardinal app route too: the CRM's requests are answered as before). Important, all three fixed, each with a gate check that fails on a34cdf6: (1) a sign-in that ended elsewhere (SIGNED_OUT) only cleared Ask and the kept lists, so the next person to sign in on that page saw the last person's Recents (signed links), covers, clients and chat drafts: Sign out and the ended sign-in now share one wipe (sessionWipe: clients, evidence, meta, covers, Recents, the past jobs, the CompanyCam state, the chat and its drafts on the phone, Ask, the selection, the bin rows, the viewer and every sheet, Show a customer included by its own SCX). (2) CompanyCam links were renewed every 8.5 minutes for the last client opened, off its page and with the tab hidden, and every 30 s while that failed: now only while that client's CompanyCam photos are on screen and the tab is in view (coming back to the tab sweeps again), and a failed renewal waits two minutes. (3) Ask's CompanyCam match needed a town that it read only from projects.address: it now reads the job's own city / state / zip columns when the address line has none; a job with no town anywhere is matched on the street alone, never a town the job is known not to be in. Minors taken: a failed Ask picture is remembered instead of signed again on every redraw (an image error asks again, at most every 20 s); the Ask tiles are signed again after an hour by the one sweep; the upload abort signal is bound to the storage call's own fetch when qUp starts (perch 22's shared QUPCTL and the Perch fetch are gone); Ask asks again for binned_at 10 minutes after finding none; a pick of more than 50 photos is read and stored 50 at a time and stops, saying how many were left out, when the phone's storage has no room for the next 50; Esc typed in the Ask or Team chat box keeps the selection; a sheet's focus return is skipped when another sheet opened; a gate message no longer says the page runs on CompanyCam's colours; findPhotos' dead next / tookPP / tookCC and 'void next;' are gone. Theo, 6 Dec: To OK's "Ask crew" is "Request photo" (data-reqphoto), "Requested" after a tap, toast "Requested in the Team chat: Needs a finished photo." Changed on purpose in the gate: the fake sign-in has onAuthStateChange (a test fires SIGNED_OUT); the To OK checks use data-reqphoto and the new words; the build string. Left: Ask still sorts and pages by upload time (taken_at ordering needs an index decision and changes Show more's cursor); typed Perch captions with either word are not blanked (a settled-rule decision for Theo: blank on display or refuse on save); signing out still drops the kept map points (Theo to decide if they may outlive a sign-in); no page check sends either word through a CompanyCam caption; the abort check still runs on the fake storage's signal option. Script: patch_perch23.py."""
d += LOG23 + '\n'
save(T_LOG, d)

print('ok perch 23:', T_HTML, T_API, T_GATE, T_LOG)
