# patch_perch24.py - perch 24: simpler (6 Dec 2026).
#
# Theo asked whether the builds were making things more complicated, and approved this plan. His rule: fix findings by
# REMOVING or LIMITING code, not by adding timers, fallbacks, wrappers or caches. This build is shorter:
#   1  CompanyCam links from api/perch-cc.js last four hours (TTL 14400). The renewal machinery is gone (ccRenew, ccDue,
#      ccOnPage, the CC.fb back-off, the sweeper): a picture that does not load tries its other copy, then asks the route
#      again once (at most once a minute). Recents, Today, the covers and the Ask tiles are signed for four hours too and
#      their sweeper is gone (linkSweep, askSweep, S.rat, S.covAt); an Ask picture that does not load asks again for
#      itself (at most every 20 s). A page left open more than four hours may need a tap or a reload.
#   2  A library pick takes at most 50 photos again; more than 50 adds the first 50 and says "Added 50 photos. Pick the
#      rest in a second go." libChunks and its storage estimate are gone (and with them perch 23's verifier's pick race).
#   3  Ask's CompanyCam match: a job with no town anywhere (address line, city, state, zip) matches nothing, as in
#      perch 22. The street-only branch is gone.
#   4  A sign-in that ends elsewhere closes the Compare sheet (#cmp) too, in the one wipe (sessionWipe).
#   The CompanyCam photo-by-photo fallback (companycam-job, until 5 Jan 2027) is not touched.
#
# Usage: python -X utf8 -I patch_perch24.py [base_dir]
#   base_dir holds index.html, assistant.js, perch-cc.js, gate_perch1.mjs and cardinal_build_log.md as they were at
#   perch 23 (0311930); without it the repo's own files are read. The results are always written into the repo. LF only.
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = sys.argv[1] if len(sys.argv) > 1 else None
NBSP, CR = chr(160), chr(13)
U = chr(92) + 'u'

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_API = os.path.join(REPO, 'api', 'assistant.js')
T_CC = os.path.join(REPO, 'api', 'perch-cc.js')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(HERE, '..', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    with open(p, 'rb') as f:
        return f.read().decode('utf-8').replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp24'
    with open(tmp, 'wb') as f:
        f.write(s.encode('utf-8'))
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b and CR not in b, b[:120]
    return s.replace(a, b)


def cut(s, a, z, b):
    """replace everything from the unique marker a up to and including the unique marker z with b"""
    assert s.count(a) == 1 and s.count(z) == 1, (s.count(a), s.count(z), a[:80], z[:80])
    i = s.index(a)
    j = s.index(z, i) + len(z)
    assert U not in b and CR not in b
    return s[:i] + b + s[j:]


# ============================================================================================ perch/index.html
h = load(src(T_HTML, 'index.html'))
assert "var PERCH_BUILD = 'perch 23 · session fixes · 2026-12-06';" in h and 'perch 24' not in h
h = sub(h, "var PERCH_BUILD = 'perch 23 · session fixes · 2026-12-06';", "var PERCH_BUILD = 'perch 24 · simpler · 2026-12-06';")

# ---- 1: four-hour links, no sweeper
h = sub(h, "    var res = await sb.storage.from('photos').createSignedUrls(paths, 3600);\n    var by = {};",
           "    var res = await sb.storage.from('photos').createSignedUrls(paths, 14400);   /* perch 24: four hours, no renewal */\n    var by = {};")
h = sub(h, "S.recents = recGroups(rows); S.rgen = g0; S.rat = Date.now();", "S.recents = recGroups(rows); S.rgen = g0;")
h = sub(h, """async function ensureCovers(fresh){
  var need = []; coverClients().forEach(function(p){ var c = (S.meta[p.id] || {}).cover; if(c && (fresh || !(c in S.covers))){ if(!(c in S.covers)) S.covers[c] = ''; need.push(thumbOf(c) || c, c); } });""",
"""async function ensureCovers(){
  var need = []; coverClients().forEach(function(p){ var c = (S.meta[p.id] || {}).cover; if(c && !(c in S.covers)){ S.covers[c] = ''; need.push(thumbOf(c) || c, c); } });""")
h = sub(h, """    var res = await sb.storage.from('photos').createSignedUrls(need, 3600), by = {};""",
           """    var res = await sb.storage.from('photos').createSignedUrls(need, 14400), by = {};""")
h = sub(h, "Object.keys(S.covers).forEach(function(c){ var u = by[thumbOf(c)] || by[c]; if(u) S.covers[c] = u; }); S.covAt = Date.now();   /* perch 22: a renewed link replaces the old one */\n",
           "Object.keys(S.covers).forEach(function(c){ var u = by[thumbOf(c)] || by[c]; if(u) S.covers[c] = u; });\n")
h = sub(h, """/* ---- 4. CompanyCam history, read-only, on a tap. The source is one function: Perch's own route first (Cardinal's own copies,
   ten-minute links)""", """/* ---- 4. CompanyCam history, read-only, on a tap. The source is one function: Perch's own route first (Cardinal's own copies,
   four-hour links)""")
h = sub(h, "function ccReset(){ CC.pid = ''; CC.st = ''; CC.rows = []; CC.several = 0; CC.total = 0; CC.nocopy = 0; CC.at = 0; CC.fb = 0; CC.seq++; }",
           "function ccReset(){ CC.pid = ''; CC.st = ''; CC.rows = []; CC.several = 0; CC.total = 0; CC.nocopy = 0; CC.seq++; }")
h = sub(h, "nocopy: miss.filter(function(m){ return !have['cc:' + m.id]; }).length, ttl: +j.expires_in || 600, at: Date.now() };",
           "nocopy: miss.filter(function(m){ return !have['cc:' + m.id]; }).length };")
h = sub(h, "CC.pid = pid; CC.st = 'busy'; CC.rows = []; CC.several = 0; CC.total = 0; CC.nocopy = 0; CC.at = 0; ccPaint();",
           "CC.pid = pid; CC.st = 'busy'; CC.rows = []; CC.several = 0; CC.total = 0; CC.nocopy = 0; ccPaint();")
h = sub(h, "CC.nocopy = (a && a.nocopy) || 0; CC.at = (a && a.at) || 0; CC.ttl = (a && a.ttl) || 600; ccPaint();",
           "CC.nocopy = (a && a.nocopy) || 0; ccPaint();")
h = cut(h, "/* perch 22: the CompanyCam links last ten minutes. One mechanism renews them:",
        "document.addEventListener('visibilitychange', function(){ if(!document.hidden) linkSweep(); });\n",
        """/* perch 24: the CompanyCam links last four hours, and nothing renews them. A picture that does not load tries its other
   copy, then asks Perch's route again once (at most once a minute); a page left open longer may need a tap or a reload */
function ccImgErr(im){ if(im.dataset.full && im.src !== im.dataset.full){ im.src = im.dataset.full; return; }
  if(CC.st === 'ok' && CC.pid && Date.now() - (CC.rn || 0) > 60000){ CC.rn = Date.now(); ccLoad(CC.pid); } }
""")
h = sub(h, """onerror="ccImgErr(this)"') + ' alt="' + esc(lab) + ' photo">';   /* perch 22: a CompanyCam link that ended is renewed */""",
           """onerror="ccImgErr(this)"') + ' alt="' + esc(lab) + ' photo">';   /* perch 24: a CompanyCam link that ended is asked for again, once */""")
h = sub(h, "  var put = function(p, t, f){ ASK.urls[askRef(p)] = { t: t || f || '', f: f || t || '', at: Date.now() }; };",
           "  var put = function(p, t, f){ ASK.urls[askRef(p)] = { t: t || f || '', f: f || t || '' }; };")
h = sub(h, "    try{ var res = await sb.storage.from('photos').createSignedUrls(paths, 3600); if(res && !res.error && Array.isArray(res.data)) res.data.forEach(function(d, k){ if(d && d.signedUrl && !d.error) got[d.path || paths[k]] = d.signedUrl; }); }catch(e){}",
           "    try{ var res = await sb.storage.from('photos').createSignedUrls(paths, 14400); if(res && !res.error && Array.isArray(res.data)) res.data.forEach(function(d, k){ if(d && d.signedUrl && !d.error) got[d.path || paths[k]] = d.signedUrl; }); }catch(e){}")
h = sub(h, "  need.forEach(function(p){ var u = ASK.urls[askRef(p)]; if(u && (u.busy || (!u.t && !u.f))){ delete u.busy; delete u.at; u.fail = Date.now(); } });   /* perch 23: a failure is remembered (a redraw does not ask again) */",
           "  need.forEach(function(p){ var u = ASK.urls[askRef(p)]; if(u) delete u.busy; });   /* perch 23: a failure is remembered (a redraw does not ask again) */")
h = cut(h, "/* perch 23: a picture that does not load asks again for the ones due",
        "  if(n && !document.hidden) askSignAll(); }\n",
        """/* perch 24: the pictures are signed for four hours; one that does not load asks again for itself, at most every 20 s */
function askImgErr(im){ var now = Date.now(); if(now - (ASK.rn || 0) < 20000) return; ASK.rn = now;
  var u = ASK.urls[im.getAttribute('data-askimg')]; if(u && !u.busy){ u.old = 1; askSignAll(); } }
""")

# ---- 2: a library pick takes at most 50
h = cut(h, "document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; if(f.length > PAGE){",
        "    await addPhotos(part, 'library', pk);\n  }\n}\n",
        """document.getElementById('libIn').addEventListener('change', function(e){ var f = [].slice.call(e.target.files || []), pk = qPicked(); e.target.value = ''; if(f.length > PAGE) toast('Added ' + PAGE + ' photos. Pick the rest in a second go.'); addPhotos(f.slice(0, PAGE), 'library', pk);   /* perch 24: at most 50 a pick */ });
""")

# ---- 4: an ended sign-in closes Compare too, in the one wipe
h = sub(h, "  closeOver(SCX); var vw = document.getElementById('viewer'); if(vw) vw.remove(); VCUR = null; FIXDIRTY = false;\n",
           "  closeOver(SCX); closeCompare(); var vw = document.getElementById('viewer'); if(vw) vw.remove(); VCUR = null; FIXDIRTY = false;   /* perch 24: Compare too */\n")
h = sub(h, "  S.rat = 0; S.covAt = 0;\n}\n", "}\n")

for w in ('linkSweep', 'linkMs', 'ccRenew', 'ccDue', 'ccOnPage', 'askSweep', 'libChunks', 'CC.fb', 'CC.at', 'CC.ttl', 'S.rat', 'S.covAt', 'PERCH_CC_RENEW_MS', 'PERCH_SWEEP_MS', 'PERCH_LINK_MS', 'PERCH_ASK_RETRY_MS', 'PERCH_CC_BACKOFF_MS'):
    assert w not in h, w
assert h.count('createSignedUrls(') == 5 and h.count(', 14400)') == 3
save(T_HTML, h)

# ============================================================================================ api/perch-cc.js
c = load(src(T_CC, 'perch-cc.js'))
c = sub(c, "// mirror (read with the service key, as companycam-job does), and for each one ten-minute signed links to the copies",
           "// mirror (read with the service key, as companycam-job does), and for each one four-hour signed links to the copies")
c = sub(c, "// NEVER. No key, token or service URL is printed, logged or returned; the links end in ten minutes; no location.",
           "// NEVER. No key, token or service URL is printed, logged or returned; the links end in four hours; no location.")
c = sub(c, "const TTL = 600;", "const TTL = 14400;")
c = sub(c, "    // ---- 5) its photos, and ten-minute links to Cardinal's own copies ----",
           "    // ---- 5) its photos, and four-hour links to Cardinal's own copies ----")
save(T_CC, c)

# ============================================================================================ api/assistant.js
a = load(src(T_API, 'assistant.js'))
a = sub(a, """  /* perch 23: the town comes from the job's own city / state / zip columns when its address line has none; only a job
     with no town anywhere is matched on the street alone (never the same street in a town the job is known not to be in) */""",
"""  /* perch 23: the town comes from the job's own city / state / zip columns when its address line has none; perch 24: a
     job with no town anywhere matches nothing (as perch 22) */""")
a = sub(a, """  const known = sameTown(addr, addr);
  const num = (addr.match(/^\\s*(\\d+)/) || [])[1];
  if (!num) return { how: 'none', ids: [], projects: [] };""",
"""  const num = (addr.match(/^\\s*(\\d+)/) || [])[1];
  if (!num || !sameTown(addr, addr)) return { how: 'none', ids: [], projects: [] };""")
a = sub(a, "sameStreet(p.address, addr) && (!known || sameTown(p.address, addr))).slice(0, 10);",
           "sameStreet(p.address, addr) && sameTown(p.address, addr)).slice(0, 10);")
save(T_API, a)

# ============================================================================================ the gate
g = load(src(T_GATE, 'gate_perch1.mjs'))
g = sub(g, "b0.build === 'perch 23 · session fixes · 2026-12-06'", "b0.build === 'perch 24 · simpler · 2026-12-06'")
# the route's links: four hours
g = sub(g, "b.ok === true && b.linked === true && b.expires_in === 600 && (b.photos || []).length === 1", "b.ok === true && b.linked === true && b.expires_in === 14400 && (b.photos || []).length === 1")
g = sub(g, "(sg.body || {}).expiresIn === 600 &&", "(sg.body || {}).expiresIn === 14400 &&")
g = sub(g, "and answers ten-minute signed links to cc/<id>-t.jpg", "and answers four-hour signed links (perch 24) to cc/<id>-t.jpg")
# the library pick: 50
g = sub(g, """  await WAITF(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length >= 60, null, 20000);
  o.n = await EV15(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length);""",
"""  await WAITF(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length >= 50, null, 20000); await pg.waitForTimeout(1500);
  o.n = await EV15(pg, () => window.Perch.queue.items().filter(x => x.kind === 'photo').length);""")
g = sub(g, """  ok(o.open && o.n === 60, 'perch 22 (5): 60 photos picked from the phone are all queued (none dropped after the 50th); they send one at a time', { n: o.n, toast: o.toast }); }""",
"""  ok(o.open && o.n === 50 && /Added 50 photos\\. Pick the rest in a second go\\./.test(o.toast || ''), 'perch 24 (2): of 60 photos picked from the phone the first 50 are queued, and a plain toast says Added 50 photos. Pick the rest in a second go.', { n: o.n, toast: o.toast }); }""")
# CompanyCam: no renewal before the links end (removed), no off-page renewal check (removed)
g = cut(g, "await RUN22('CompanyCam link renewed before it ends',", "  o.n = await EV15(pg, CCN22);\n}, PHONE19);\nawait RUN22('CompanyCam fallback, client not linked'",
        "await RUN22('CompanyCam fallback, client not linked'")
g = sub(g, "e = L('CompanyCam link renewed when a picture fails'), t = L('CompanyCam link renewed before it ends'), f = ", "e = L('CompanyCam link renewed when a picture fails'), f = ")
g = sub(g, "  ok(e.open && e.ok && e.n === 2, 'perch 22 (2): a CompanyCam tile whose link no longer loads asks Perch\\'s route again (once) and takes the new links in place', { ok: e.ok, n: e.n });\n  ok(t.open && t.ok && t.n >= 2, 'perch 22 (2): the CompanyCam links are renewed before they end, by the same mechanism, in the tiles and in the open viewer (no redraw)', { ok: t.ok, n: t.n });\n",
           "  ok(e.open && e.ok && e.n === 2, 'perch 22 (2), perch 24: a CompanyCam tile whose link no longer loads asks Perch\\'s route again (once) and shows the new links', { ok: e.ok, n: e.n });\n")
g = cut(g, "/* 2: CompanyCam links are renewed only on the client page, with the tab in view */\n",
        "'perch 23 (2): the CompanyCam links are renewed only while that client\\'s CompanyCam photos are on screen: never while the tab is hidden (it starts again when the tab comes back) and never after leaving the client page', { on: o.on, hidden: [o.h0, o.h1], back: o.back, off: [o.f0, o.f1] }); }\n",
        "")
# Ask's no-town job: nothing
g = sub(g, "    /* perch 23 (3): a job whose address line has no town takes it from its own city / zip columns; with none at all, the street alone */",
           "    /* perch 23 (3): a job whose address line has no town takes it from its own city / zip columns; perch 24: with none at all, nothing */")
g = sub(g, "a4: c4.length > 0 && c4.every(u => u.includes('project_id=in.(\"ccA\",\"ccB\")')), noC:", "n4ok: c4.length === 0, noC:")
g = sub(g, """S.p23town.cols && S.p23town.a3 && S.p23town.a4 && S.p23town.noC, 'perch 23 (3): Ask\\'s CompanyCam match reads the town and zip from the job\\'s own city and zip columns when its address line has none (the same street in another zip is not matched); a job with no town anywhere is matched on the street alone, never another street', S.p23town);""",
"""S.p23town.cols && S.p23town.a3 && S.p23town.noC, 'perch 23 (3): Ask\\'s CompanyCam match reads the town and zip from the job\\'s own city and zip columns when its address line has none (the same street in another zip is not matched), never another street', S.p23town);
  ok(!!S.p23town && S.p23town.n4 === 0 && S.p23town.n4ok === true, 'perch 24 (3): a job with no town anywhere (address line, city, state, zip) matches no CompanyCam job, as in perch 22 (no street-only match)', S.p23town);""")
# the ended sign-in closes Compare too (SEED13 after the sign-in gives the client its map point, which the signed-out
# start forgets, so Show a customer lists a past job with Compare)
g = sub(g, "  await pg.goto(P23); o.inA = await SIGNIN17(pg, 'rep@cardinal.test');\n",
           "  await pg.goto(P23); o.inA = await SIGNIN17(pg, 'rep@cardinal.test'); await EV15(pg, SEED13);   /* perch 24 */\n")
g = sub(g, """  o.sc = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 5000);
  o.pre = await EV15(pg,""", """  o.sc = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 5000);
  o.cmpo = await WAITF(pg, () => !!document.querySelector('#pick [data-cmp]'), null, 5000); if (o.cmpo) { await CLK15(pg, '#pick [data-cmp]'); o.cmpo = await WAITF(pg, () => !!document.getElementById('cmp'), null, 4000); }   /* perch 24 */
  o.pre = await EV15(pg,""")
g = sub(g, "return { si: !!document.getElementById('si'), msg: ((document.getElementById('siMsg') || {}).textContent || ''), pick: !!document.getElementById('pick'),",
           "return { si: !!document.getElementById('si'), msg: ((document.getElementById('siMsg') || {}).textContent || ''), pick: !!document.getElementById('pick'), cmp: !!document.getElementById('cmp'),")
GATE24 = r"""
/* ---- perch 24 (6 Dec 2026): simpler. Theo: findings are fixed by removing or limiting code */
{ const o = LD['sign-in ended elsewhere'] || {}, b = o.post || {};
  ok(o.cmpo === true && b.si === true && b.cmp === false && b.pick === false, 'perch 24 (4): a sign-in that ends elsewhere also closes the Compare sheet (#cmp) opened from Show a customer, in the same wipe', { cmpo: o.cmpo, post: { si: b.si, cmp: b.cmp, pick: b.pick } }); }
{ const n14 = (src.match(/createSignedUrls\([^()]*, 14400\)/g) || []).length, gone = ['linkSweep', 'ccRenew', 'ccDue', 'ccOnPage', 'askSweep', 'libChunks', 'CC.fb', 'S.covAt', 'PERCH_CC_RENEW_MS', 'PERCH_LINK_MS'].filter(w => src.includes(w));
  ok(n14 === 3 && gone.length === 0, 'perch 24 (1): Recents/Today, the covers and the Ask tiles are signed for four hours (14400) and nothing renews any link: no sweeper, no CompanyCam renewal or back-off, no chunked picker', { n14, left: gone }); }
"""
assert U not in GATE24 and NBSP not in GATE24 and CR not in GATE24
g = sub(g, "\nok(errs.length === 0, 'no page errors'", "\n" + GATE24 + "\nok(errs.length === 0, 'no page errors'")
for w in ('PERCH_CC_RENEW_MS: 1500', "LD['CompanyCam renewal off the page']", 'renewed before it ends'):
    assert w not in g, w
save(T_GATE, g)

# ============================================================================================ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch23.py.\n") and '· perch 24 ·' not in d
LOG24 = r"""- 2026-12-06 · perch 24 · simpler (branch claude/perch-pastjobs, not published). Theo asked whether the builds were making things more complicated and approved this plan; his rule: fix by removing or limiting code, not by adding timers, fallbacks, wrappers or caches. (1) The CompanyCam links from api/perch-cc.js last four hours (TTL 14400) and Perch's renewal machinery is gone (ccRenew, ccDue, ccOnPage, the CC.fb back-off, the CompanyCam part of linkSweep): a CompanyCam picture that does not load tries its other copy, then asks the route again once (at most once a minute). Recents, Today, the covers and the Ask tiles are signed for four hours too and their sweeper is gone (linkSweep, its 30 s timer and visibilitychange listener, askSweep, S.rat, S.covAt, ensureCovers' fresh); an Ask picture that does not load asks again for itself, at most every 20 s. A page left open more than four hours may need a tap or a reload (accepted by Theo). The past jobs' own link check (urlFresh) is unchanged. (2) A library pick takes at most 50 photos again; more than 50 adds the first 50 and the toast says "Added 50 photos. Pick the rest in a second go." libChunks and its storage estimate are gone, and with them the perch 23 verifier's pick race (batches carrying on after a sign-out). (3) Ask's CompanyCam match: a job with no town anywhere (address line, city, state, zip) matches nothing, as in perch 22; the street-only branch is gone. (4) A sign-in that ends elsewhere closes the Compare sheet (#cmp) too, inside the one wipe (sessionWipe calls closeCompare). The CompanyCam photo-by-photo fallback (companycam-job, until 5 Jan 2027) is not touched. Gate: removed the checks for removed machinery (renewal before the links end, renewal only on the page and with the tab in view); new or changed checks, each failing on 0311930: the route's links are 14400 s, the 60-photo pick queues 50 with the toast, a no-town job matches nothing, #cmp is closed after SIGNED_OUT, and a source check that the three signing calls use 14400 with no sweeper left. Script: patch_perch24.py."""
d += LOG24 + '\n'
save(T_LOG, d)

print('ok perch 24:', T_HTML, T_CC, T_API, T_GATE, T_LOG)
