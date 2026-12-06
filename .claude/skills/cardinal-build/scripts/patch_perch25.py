# patch_perch25.py - perch 25: pictures come back after 4 hours (6 Dec 2026).
#
# perch 24's verifier found the Home covers and the Recents tiles break once their four-hour links end, with no way
# back but a reload. Theo's rule (6 Dec) holds: no timers, sweepers, wrappers or caches; the existing image-error
# pattern (ccImgErr / askImgErr / IMGERR) is reused.
#   1  A cover (Nearby reel, Jump back in, the Clients rows at a computer) or a Recents tile (Home's updates, Newest
#      photos, Recents) whose picture does not load drops that one link and is signed again, at most once a minute a
#      picture: covErr deletes the S.covers entry and calls ensureCovers (the time on the client's S.meta entry);
#      recErr signs that one row again with sign() and sets the new src (the time on the row).
#   2  When the CompanyCam section is read again (ccLoad) an open CompanyCam viewer takes the fresh rows and redraws
#      on the same photo; if that photo is gone the viewer closes.
#   3  Ask tiles: the 20 s gate is per picture (on its ASK.urls entry), so several that fail together each ask again.
#      askSignAll keeps the entry object (busy/old on it) instead of replacing it, so the time survives.
#   4  Leftovers: api/perch-cc.js no longer returns expires_in (nothing read it) and the gate stops checking it; the
#      stale "perch 23: a failure is remembered" comment is fixed; the 50-photo toast says how many were left out.
#   The four-hour link life and the CompanyCam fallback are not touched.
#
# Usage: python -X utf8 -I patch_perch25.py [base_dir]
#   base_dir holds index.html, perch-cc.js, gate_perch1.mjs and cardinal_build_log.md as they were at perch 24
#   (0d24c2e); without it the repo's own files are read. The results are always written into the repo. LF only.
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = sys.argv[1] if len(sys.argv) > 1 else None
NBSP, CR = chr(160), chr(13)
U = chr(92) + 'u'

T_HTML = os.path.join(REPO, 'perch', 'index.html')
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
    tmp = p + '.tmp25'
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
assert "var PERCH_BUILD = 'perch 24 · simpler · 2026-12-06';" in h and 'perch 25' not in h
h = sub(h, "var PERCH_BUILD = 'perch 24 · simpler · 2026-12-06';", "var PERCH_BUILD = 'perch 25 · pictures come back · 2026-12-06';")

# ---- 1: a cover or a Recents tile that does not load is signed again, once a minute at most
h = sub(h, """<img src="' + esc(url) + '" alt="" loading="lazy">""", """<img src="' + esc(url) + '" alt="" loading="lazy" onerror="covErr(this)">""", 3)
h = sub(h, """<img src="' + esc(ph._thumb || ph._src) + '" alt="" loading="lazy">' + qBadge(ph)""",
           """<img src="' + esc(ph._thumb || ph._src) + '" alt="" loading="lazy" onerror="recErr(this)">' + qBadge(ph)""", 3)
h = sub(h, """    var hc = document.getElementById('hclients'); if(hc && S.view === 'home') hc.innerHTML = hClientsHtml();
  }catch(e){}
}
""", """    var hc = document.getElementById('hclients'); if(hc && S.view === 'home') hc.innerHTML = hClientsHtml();
  }catch(e){}
}
/* perch 25: a cover or a Recents tile whose four-hour link has ended drops that one link and is signed again, at most
   once a minute a picture (the time is kept on the client's meta entry or on the photo row) */
function covErr(im){ var b = im.closest('[data-pid]'), m = b && S.meta[b.getAttribute('data-pid')], now = Date.now();
  if(m && m.cover && now - (m.crn || 0) > 60000){ m.crn = now; delete S.covers[m.cover]; ensureCovers(); } }
function recErr(im){ var b = im.closest('[data-rec]'), id = b && b.getAttribute('data-rec'), x = recFlat().filter(function(r){ return String(r.id) === id; })[0], now = Date.now();
  if(x && x.storage_path && now - (x._rn || 0) > 60000){ x._rn = now; sign([x]).then(function(){ im.src = x._thumb || x._src; }, function(){}); } }
""")

# ---- 2: an open CompanyCam viewer takes the fresh rows when the section is read again
h = sub(h, """  CC.st = st; CC.rows = (a && a.rows) || []; CC.several = (a && a.several) || 0; CC.total = (a && a.total) || 0; CC.nocopy = (a && a.nocopy) || 0; ccPaint();
}
""", """  CC.st = st; CC.rows = (a && a.rows) || []; CC.several = (a && a.several) || 0; CC.total = (a && a.total) || 0; CC.nocopy = (a && a.nocopy) || 0; ccPaint();
  var vw = document.getElementById('viewer'); if(vw && VSET && VSET.kind === 'cc'){ VSET.rows = CC.rows.slice(); vw.remove(); renderViewer(vw.dataset.ph); if(!document.getElementById('viewer')) VSET = null; }   /* perch 25: an open viewer takes the fresh links */
}
""")

# ---- 3: Ask tiles, a 20 s gate per picture
h = sub(h, "var r = askRef(p), u = ASK.urls[r]; if(!u || (u.old && !u.busy)){ ASK.urls[r] = { t: u ? u.t : '', f: u ? u.f : '', busy: 1 }; need.push(p); } }); });   /* perch 23: new, or due again */",
           "var r = askRef(p), u = ASK.urls[r]; if(!u || (u.old && !u.busy)){ u = ASK.urls[r] = u || { t: '', f: '' }; delete u.old; u.busy = 1; need.push(p); } }); });   /* perch 23: new, or due again */")
h = sub(h, "  var put = function(p, t, f){ ASK.urls[askRef(p)] = { t: t || f || '', f: f || t || '' }; };",
           "  var put = function(p, t, f){ var u = ASK.urls[askRef(p)]; if(u){ u.t = t || f || ''; u.f = f || t || ''; } };")
h = sub(h, "  need.forEach(function(p){ var u = ASK.urls[askRef(p)]; if(u) delete u.busy; });   /* perch 23: a failure is remembered (a redraw does not ask again) */",
           "  need.forEach(function(p){ var u = ASK.urls[askRef(p)]; if(u) delete u.busy; });   /* perch 25: done; a picture that still fails asks again itself (askImgErr) */")
h = sub(h, """/* perch 24: the pictures are signed for four hours; one that does not load asks again for itself, at most every 20 s */
function askImgErr(im){ var now = Date.now(); if(now - (ASK.rn || 0) < 20000) return; ASK.rn = now;
  var u = ASK.urls[im.getAttribute('data-askimg')]; if(u && !u.busy){ u.old = 1; askSignAll(); } }
""", """/* perch 24: the pictures are signed for four hours; one that does not load asks again for itself, at most every 20 s
   (perch 25: the time is on its own entry, so several that fail together each ask) */
function askImgErr(im){ var u = ASK.urls[im.getAttribute('data-askimg')], now = Date.now();
  if(u && !u.busy && now - (u.rn || 0) > 20000){ u.rn = now; u.old = 1; askSignAll(); } }
""")

# ---- 4: the 50-photo toast says how many were left out
h = sub(h, "if(f.length > PAGE) toast('Added ' + PAGE + ' photos. Pick the rest in a second go.');",
           "if(f.length > PAGE) toast('Added ' + PAGE + ' photos. ' + (f.length - PAGE) + (f.length - PAGE === 1 ? ' was not added - pick it' : ' were not added - pick them') + ' in a second go.');")

for w in ('ASK.rn', 'a failure is remembered', 'Pick the rest'):
    assert w not in h, w
assert h.count('onerror="covErr(this)"') == 3 and h.count('onerror="recErr(this)"') == 3
assert h.count('createSignedUrls(') == 5 and h.count(', 14400)') == 3
save(T_HTML, h)

# ============================================================================================ api/perch-cc.js
c = load(src(T_CC, 'perch-cc.js'))
c = sub(c, "    res.status(200).json({ ok: true, linked: true, match, expires_in: TTL, total, photos, missing });",
           "    res.status(200).json({ ok: true, linked: true, match, total, photos, missing });")
assert 'expires_in' not in c and c.count('TTL') == 2
save(T_CC, c)

# ============================================================================================ the gate
g = load(src(T_GATE, 'gate_perch1.mjs'))
g = sub(g, "b0.build === 'perch 24 · simpler · 2026-12-06'", "b0.build === 'perch 25 · pictures come back · 2026-12-06'")
# expires_in: nothing reads it; the route no longer sends it and the fakes no longer carry it
g = sub(g, "b.ok === true && b.linked === true && b.expires_in === 14400 && (b.photos || []).length === 1", "b.ok === true && b.linked === true && (b.photos || []).length === 1")
g = sub(g, "expires_in: 600, ", "", 4)
assert 'expires_in' not in g
# the 50-photo toast
g = sub(g, r"""  ok(o.open && o.n === 50 && /Added 50 photos\. Pick the rest in a second go\./.test(o.toast || ''), 'perch 24 (2): of 60 photos picked from the phone the first 50 are queued, and a plain toast says Added 50 photos. Pick the rest in a second go.', { n: o.n, toast: o.toast }); }""",
r"""  ok(o.open && o.n === 50 && /Added 50 photos\. 10 were not added - pick them in a second go\./.test(o.toast || ''), 'perch 24 (2), perch 25: of 60 photos picked from the phone the first 50 are queued, and a plain toast says Added 50 photos. 10 were not added - pick them in a second go.', { n: o.n, toast: o.toast }); }""")
GATE25 = r"""
/* ---- perch 25 (6 Dec 2026): pictures come back after 4 hours (the existing image-error pattern, no timer) */
const P25 = pathToFileURL(file).href;
const RUN25 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p25 ' + key); await T('perch 25: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 25: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
/* every signing call is counted and its https links carry ?v=<call>; while __dead25 is set they carry dead=1 too (the
   route answers those 404, as an ended link does) */
const SIG25 = () => { const cl = window.PERCH_TEST_CLIENT; if (!cl || !cl.storage) return; const f0 = cl.storage.from; window.__sig25 = [];
  cl.storage.from = function () { const b = f0.apply(this, arguments), g0 = b.createSignedUrls;
    b.createSignedUrls = function (paths, t) { window.__sig25.push((paths || []).slice()); const n = window.__sig25.length, dead = !!window.__dead25;
      return g0.call(this, paths, t).then(r => { if (r && Array.isArray(r.data)) r.data.forEach(d => { if (d && /^https:/.test(d.signedUrl || '')) d.signedUrl += '?v=' + n + (dead ? '&dead=1' : ''); }); return r; }); }; return b; }; };
/* 1: Home at a computer, every first link ended: a1's cover and a Newest photos tile are each signed again once */
await RUN25('cover and tile signed again', { __staff: true, __img17: true, __dead25: true }, [SEED18, SIG25], async (pg, o, c) => {
  let rel = null; const hold = new Promise(r => { rel = r; });
  await c.route('https://img17.test/**', r => /[?&]dead=1/.test(r.request().url()) ? hold.then(() => r.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' })) : IMG17(r));
  await pg.goto(P25); await HOME18(pg);
  o.ready = await WAITF(pg, () => { const cv = document.querySelector('#jumpbox .pcard[data-pid="a1"] img'), nb = [...document.querySelectorAll('#newbox .ph[data-rec^="p"] img')]; return !!cv && /dead=1/.test(cv.src) && nb.length >= 2 && nb.every(i => /dead=1/.test(i.src)); }, null, 8000);
  o.n0 = await EV15(pg, () => { window.__dead25 = false; return window.__sig25.length; });
  rel();
  o.ok = await WAITF(pg, () => { const L = i => !!i && i.complete && i.naturalWidth > 0 && !/dead=1/.test(i.src); return L(document.querySelector('#jumpbox .pcard[data-pid="a1"] img')) && L(document.querySelector('#newbox .ph[data-rec^="p"] img')); }, null, 8000);
  await pg.waitForTimeout(600);
  o.r = await EV15(pg, (n0) => { const cov = ((window.Perch.state.meta || {}).a1 || {}).cover || '', t = cov.replace(/\.jpg$/, '-t.jpg'), b = document.querySelector('#newbox .ph[data-rec^="p"]'), id = b ? b.getAttribute('data-rec') : '', rp = 'projects/a1/' + id + '.jpg', later = (window.__sig25 || []).slice(n0);
    return { cov, cv: (document.querySelector('#jumpbox .pcard[data-pid="a1"] img') || {}).src || '', id, tile: ((b && b.querySelector('img')) || {}).src || '', covCalls: later.filter(p => p[0] === t).length, recCalls: later.filter(p => p[0] === rp).length, later: later.length }; }, o.n0);
}, { vp: DESK });
{ const o = LD['cover and tile signed again'] || {}, r = o.r || {};
  ok(o.ready && o.ok && !!r.cov && r.covCalls === 1 && /[?&]v=\d+$/.test(r.cv || ''), 'perch 25 (1): a Home cover whose four-hour link has ended (the picture fails) drops that link and is signed again once (one fresh call for it, though two covers of that client failed), and shows the new link', { ready: o.ready, ok: o.ok, n0: o.n0, r });
  ok(o.ready && o.ok && !!r.id && r.recCalls === 1 && /[?&]v=\d+$/.test(r.tile || ''), 'perch 25 (1): a Recents tile (Newest photos) whose four-hour link has ended is signed again once (one fresh call for that photo) and takes the new link', { ready: o.ready, ok: o.ok, n0: o.n0, r }); }
/* 2: the CompanyCam viewer is open when its link ends: the section is read again and the open viewer takes the fresh rows */
await RUN25('CompanyCam viewer fresh rows', { __cc20: true }, [CCF22], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await CCOPEN22(pg);
  o.t = await WAITF(pg, () => { const im = [...document.querySelectorAll('#ccsec [data-ccph] img')]; return im.length === 2 && im.every(i => i.complete && i.naturalWidth > 0); }, null, 8000);
  o.v = (await CLK15(pg, '#ccsec [data-ccph] >> nth=0')) && await WAITF(pg, () => !!document.querySelector('#viewer .pic img'), null, 3000);
  await EV15(pg, () => { const im = document.querySelector('#viewer .pic img'), B = 'data:image/gif;base64,AAAA'; im.dataset.full = B; im.src = B; });
  o.ok = await WAITF(pg, () => { const im = document.querySelector('#viewer .pic img'); return !!im && /v2/.test(decodeURIComponent(im.src)) && im.complete && im.naturalWidth > 0; }, null, 8000);
  o.r = await EV15(pg, () => { const v = document.getElementById('viewer'); return { n: window.__ccAsk.filter(x => x.url === '/api/perch-cc').length, viewer: !!v, kind: (typeof VSET === 'object' && VSET) ? VSET.kind : null, rows: (typeof VSET === 'object' && VSET && VSET.rows) ? VSET.rows.map(x => /v2/.test(decodeURIComponent(x._src || ''))) : [] }; });
}, PHONE19);
{ const o = LD['CompanyCam viewer fresh rows'] || {}, r = o.r || {};
  ok(o.open && o.t && o.v && o.ok && r.n === 2 && r.viewer && r.kind === 'cc' && (r.rows || []).length === 2 && r.rows.every(Boolean), 'perch 25 (2): with the CompanyCam viewer open, a picture whose link ended reads the section again once and the open viewer takes the fresh rows (the same photo shows its new link; the arrows move through new links)', { open: o.open, t: o.t, v: o.v, ok: o.ok, r }); }
"""
assert U not in GATE25 and NBSP not in GATE25 and CR not in GATE25
g = sub(g, "\nok(errs.length === 0, 'no page errors'", "\n" + GATE25 + "\nok(errs.length === 0, 'no page errors'")
save(T_GATE, g)

# ============================================================================================ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch24.py.\n") and '· perch 25 ·' not in d
LOG25 = r"""- 2026-12-06 · perch 25 · pictures come back after 4 hours (branch claude/perch-pastjobs, not published). perch 24's verifier: the Home covers and the Recents tiles broke once their four-hour links ended, with no way back but a reload. Fixed with the existing image-error pattern (Theo's rule: no timers, sweepers, wrappers or caches). (1) A cover (Nearby reel, Jump back in, the Clients rows at a computer) or a Recents tile (Home's updates, Newest photos, Recents) whose picture does not load drops that one link and is signed again, at most once a minute a picture: covErr deletes the S.covers entry and calls ensureCovers (the time on the client's S.meta entry), recErr signs that one row again with sign() and sets the new src (the time on the row). (2) When the CompanyCam section is read again (ccLoad), an open CompanyCam viewer takes the fresh rows and redraws on the same photo (it closes if that photo is gone). (3) Ask tiles: the 20 s gate is per picture, on its ASK.urls entry (askSignAll now keeps the entry object), so several that fail together each ask again. (4) api/perch-cc.js no longer returns expires_in (nothing read it; the gate check and the fakes' field went with it); the stale "a failure is remembered" comment fixed; the 50-photo toast says how many were left out ("Added 50 photos. 10 were not added - pick them in a second go."). The four-hour link life (Theo decides separately) and the CompanyCam fallback are not touched. Gate: new checks for a Home cover and a Newest photos tile whose first link ends (each gets exactly one fresh signing call and a new src) and for the open CompanyCam viewer taking the fresh rows; each fails on 0d24c2e. Script: patch_perch25.py."""
assert U not in LOG25 and CR not in LOG25
d += LOG25 + '\n'
save(T_LOG, d)

print('ok perch 25:', T_HTML, T_CC, T_GATE, T_LOG)
