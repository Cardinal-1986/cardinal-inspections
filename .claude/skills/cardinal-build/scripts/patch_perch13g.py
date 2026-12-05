import io
# perch 13g: the real-data check of perch 13f (5 Dec 2026). Sample values only: the repo is public.
#  1. Show a customer: a tap outside the sheet does nothing (the cover looks like empty page, and one stray tap had
#     closed it and shown the staff page behind it, at a computer the Team-only chat). Only its X or Esc closes it.
#     The browser's Back (the Android back gesture, a swipe back) stays on it: one history entry while it is open.
#  2. The customer Before and after (opened from Show a customer) leaves out where Cardinal got the colour ("From the
#     supplier order" is a staff line); the staff one keeps it.
#  3. Show a customer: the street wraps (two lines on a phone beside Compare and Directions), never cut short.
#  4. Show a customer: the title and the X stay in view while the list scrolls.
#  5. A pressed colour chip is slate: a dark colour's dot (Onyx Black) gets a light ring.
#  6. Show a customer's thumbnails show the top of a portrait photo (the roof), not its middle.
#  7. On a touch screen wider than a phone (an iPad keeps the phone layout) a bottom sheet stays 640 px wide, centred.
#  8. At a computer a past job's first photo (across the photo column) is the full photo, not the 512 px tile.
#  9. Past jobs search: the count at once, the list redrawn 150 ms after the last key (not up to 200 cards a key).
# 10. The menu files Past jobs (a staff screen with every photo) under Work after To OK; Show off keeps Showcase.
# And two found by the review of this build on the real rows:
# 11. A reload while Show a customer is open (the browser's pull-to-refresh, or a phone reloading the tab when the
#     customer comes back from Maps) had opened on the staff Home. Pull-to-refresh is off while it is open, and a
#     reload now comes back to it (its history entry carries the client), the page covered from the first frame; a
#     client no longer in the list gets a neutral sheet, never Home.
# 12. Item 8's full first photo at a computer had no fallback: if the full photo fails, it now falls back to its tile.
# Run from the worktree root: python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch13g.py
NBSP, CR, MID = chr(0xA0), chr(13), chr(0xB7)
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')
def save(p, s):
    import os
    t = p + '.tmp13g'
    with io.open(t, 'w', encoding='utf-8', newline='') as f: f.write(s)
    os.replace(t, p)

IDX = 'perch/index.html'
s = load(IDX)
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:110]); s = s.replace(a, b)

# the build label
sub("var PERCH_BUILD = 'perch 13f " + MID + " past jobs " + MID + " 2026-12-05';",
    "var PERCH_BUILD = 'perch 13g " + MID + " past jobs " + MID + " 2026-12-05';")

# ---- styles
# 6 and 3. Show a customer's thumbnails and streets
sub(""".scth img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.scmid{flex:1;min-width:0}
.scmid b{display:block;font-weight:700;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
""", """/* perch 13g: a portrait photo shows its top (the roof), not its middle */
.scth img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0}
.scmid{flex:1;min-width:0}
/* perch 13g: the street wraps (two lines on a phone beside Compare and Directions) and is never cut short */
.scmid b{display:block;font-weight:700;font-size:15.5px;line-height:1.25;overflow-wrap:anywhere}
""")
# 7. a bottom sheet on a touch screen wider than a phone
sub("""@media (min-width:1100px) and (hover:hover) and (pointer:fine){
  .pick{left:50%;right:auto;bottom:auto;top:10vh;""", """/* perch 13g: on a touch screen wider than a phone (an iPad keeps the phone layout) a bottom sheet stays about phone
   width, centred, so Directions sits beside its street. The computer's centred box just below overrides it */
@media (min-width:700px){
  .pick{left:50%;right:auto;width:640px;transform:translateX(-50%)}
}
@media (min-width:1100px) and (hover:hover) and (pointer:fine){
  .pick{left:50%;right:auto;bottom:auto;top:10vh;""")
# 5 and 4. the pressed chip's dot; Show a customer's header
sub(""".pnone.lite span{color:#fff}
</style>""", """.pnone.lite span{color:#fff}
/* perch 13g: a pressed chip is slate, so a dark colour's dot (Onyx Black) gets a light ring to stand out on it */
.chip[aria-pressed="true"] .cdot{box-shadow:inset 0 0 0 1px rgba(30,35,40,.28),0 0 0 1.5px rgba(255,255,255,.92)}
/* perch 13g: Show a customer keeps its header (the title and the X) in view while the list scrolls. It sticks over
   the sheet's 10px top padding too (top and margin -10px, padding 12px), so no row shows above it */
.pick .schead{position:sticky;top:-10px;z-index:2;display:flex;align-items:center;gap:8px;min-height:48px;margin:-10px -16px 6px;padding:12px 6px 2px 16px;background:var(--card)}
.pick .schead h3{flex:1;min-width:0;margin:0;padding-right:0}
.pick .schead .xbtn{position:static;flex:none}
/* perch 13g: while Show a customer is open the browser's pull-to-refresh is off (a reload comes back to the sheet,
   but should not happen while a customer holds the phone), and no sheet hands its scrolling on to the page behind */
.pick{overscroll-behavior:contain}
body.scs-on{overscroll-behavior-y:none}
html:has(body.scs-on){overscroll-behavior-y:none}
</style>""")

# ---- 1. a tap outside Show a customer does nothing; Back stays on it
sub("""function closeOver(keepShot){ if(!keepShot) S.shot = null; ['scrim', 'pick', 'drawer'].forEach(function(id){ var e = document.getElementById(id); if(e) e.remove(); }); document.body.classList.remove('scs-on'); }
function scrim(){ var s = document.createElement('div'); s.className = 'scrim'; s.id = 'scrim'; s.onclick = closeOver; document.body.appendChild(s); }
""", """function closeOver(keepShot){ if(!keepShot) S.shot = null; var sc = !!document.querySelector('#pick.scs'); ['scrim', 'pick', 'drawer'].forEach(function(id){ var e = document.getElementById(id); if(e) e.remove(); }); document.body.classList.remove('scs-on'); if(sc) scUnguard(); }
/* perch 13g: while Show a customer is open (a prospect may be holding the phone) a tap outside the sheet does nothing.
   The cover looks like empty page, so nobody knows it closes the sheet, and closing it showed the staff page behind it
   (at a computer the Team-only chat). Only the sheet's X and Esc close it. Every other sheet still closes on a tap
   outside, as before. body.scs-on also covers the page while a reload brings the sheet back (boot) */
function scrim(){ var s = document.createElement('div'); s.className = 'scrim'; s.id = 'scrim'; s.onclick = function(e){ if(document.body.classList.contains('scs-on') || document.querySelector('#pick.scs')) return; closeOver(e); }; document.body.appendChild(s); }
/* perch 13g: and the browser's Back (the Android back gesture, a swipe back) stays on Show a customer instead of
   leaving Perch for the page before it: one history entry is added when the sheet opens, Back while it is open (or
   while a reload is bringing it back) adds it again, and the X or Esc takes it off. Both that entry and the one under
   it carry the client, so a reload (pull-to-refresh in a browser tab, or a phone reloading the tab when the customer
   comes back from Maps) opens the sheet again (see boot()), and so does a Back after a reload that the browser makes
   by loading the page again; once the sheet is closed, the entry under it is a plain one again */
var SCGUARD = false, SCPID = '';
function scGuard(pid){ if(SCGUARD) return; SCPID = pid || ''; try{ var st = { perchShow: 1, pid: SCPID }; history.replaceState(st, ''); history.pushState(st, ''); SCGUARD = true; }catch(e){} }
function scUnguard(){ if(!SCGUARD) return; SCGUARD = false; try{ if(history.state && history.state.perchShow) history.back(); }catch(e){} }
function scBack(){ try{ var st = history.state; return st && st.perchShow ? String(st.pid || '') : null; }catch(e){ return null; } }
window.addEventListener('popstate', function(){
  var open = !!document.querySelector('#pick.scs') || document.body.classList.contains('scs-on');
  if(SCGUARD && open){ try{ history.pushState({ perchShow: 1, pid: SCPID }, ''); }catch(e){} return; }
  SCGUARD = false; try{ if(!open && history.state && history.state.perchShow) history.replaceState(null, ''); }catch(e){} });
""")
sub("""  document.body.appendChild(el);
  el.addEventListener('click', function(e){ var t = e.target.closest('[data-sccol],#scX');""",
    """  document.body.appendChild(el); scGuard(p ? p.id : '');   /* perch 13g: Back stays on the sheet; a reload comes back to it */
  el.addEventListener('click', function(e){ var t = e.target.closest('[data-sccol],#scX');""")

# ---- 11. a reload brings the sheet back; a client no longer in the list gets the same sheet, neutral
sub("""async function openShowSheet(){
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p) return;
""", """/* perch 13g: gone (only after a reload, when that client is not in the list any more): the same sheet, saying only
   that it could not open again, over a hidden Home, so the reload never lands on a staff page */
async function openShowSheet(gone){
  var p = gone ? null : S.clients.find(function(x){ return x.id === S.pid; }); if(!p && !gone) return;
""")
sub("""  document.getElementById('scX').focus();
  if(S.past == null) await pastSoon();""", """  document.getElementById('scX').focus();
  if(!p) return;
  if(S.past == null) await pastSoon();""")
sub("""async function boot(){
  var s = await sb.auth.getSession();""", """async function boot(){
  /* perch 13g: the page was reloaded while Show a customer was open (pull-to-refresh, or the phone reloading the tab):
     the page is covered before anything renders (a tap on the cover does nothing, Back stays), then the sheet opens
     again over that client's page, or the neutral one over Home; never the staff page itself */
  var back = scBack(); if(back != null){ closeOver(); scrim(); document.body.classList.add('scs-on'); scGuard(back); }
  var s = await sb.auth.getSession();""")
sub("""  if(want && S.clients.some(function(x){ return x.id === want; })){ S.from = 'list'; return openClient(want); }
  renderHome();
""", """  if(back != null && S.clients.some(function(x){ return x.id === back; })){ S.from = 'home'; await openClient(back); return openShowSheet(); }
  if(back == null && want && S.clients.some(function(x){ return x.id === want; })){ S.from = 'list'; return openClient(want); }
  renderHome();
  if(back != null) openShowSheet(true);   /* perch 13g: that client is not in the list any more */
""")

# ---- 4. the sheet's header (the title and the X) stays in view
sub("""  el.innerHTML = '<button class="xbtn" id="scX" aria-label="Close">' + ICON.x + '</button><h3>Show a customer</h3><p>Finished roofs near ' + esc(street(p) || 'this house') + ', closest first, to drive by.</p>' +
    '<div id="scbody"><div class="empty">Finding the finished roofs""",
    """  el.innerHTML = '<div class="schead"><h3>Show a customer</h3><button class="xbtn" id="scX" aria-label="Close">' + ICON.x + '</button></div>' +
    (p ? '<p>Finished roofs near ' + esc(street(p) || 'this house') + ', closest first, to drive by.</p>' : '') +
    '<div id="scbody"><div class="empty">' + (p ? 'Finding the finished roofs""")
sub("""roofs…</div></div><p class="scfoot">Street and photos only.""",
    """roofs…' : 'The page reloaded and this list could not open again. Close it, then open Show a customer from the client again.') + '</div></div><p class="scfoot">Street and photos only.""")

# ---- 2. the customer Before and after: no staff line about where the colour came from
sub("""/* 4. Before and after: two photos from the same spot, the top one clipped by a slider (arrow keys work), Esc closes */
function openCompare(b, a, opener, r){""",
    """/* 4. Before and after: two photos from the same spot, the top one clipped by a slider (arrow keys work), Esc closes.
   perch 13g: cust (opened from Show a customer) leaves out where Cardinal got the colour, a staff line */
function openCompare(b, a, opener, r, cust){""")
sub("""(srcWord(r.colour_source) ? '<span>' + esc(capFirst(srcWord(r.colour_source))) + '</span>' : '')""",
    """(!cust && srcWord(r.colour_source) ? '<span>' + esc(capFirst(srcWord(r.colour_source))) + '</span>' : '')""")
sub("""      openCompare(pr.b, pr.a, t, r); });""", """      openCompare(pr.b, pr.a, t, r, t.dataset.cust === '1'); });""")

# ---- 8. at a computer the first photo of a past job is the full photo
sub("""  return ps.map(function(x){ var th = pastThumb(x.path), full = pastSrc(x.path);""",
    """  /* perch 13g: at a computer the first photo spans the photo column, so it is the full photo, not the 512 px tile
     blown up, and if the full photo fails it falls back to its tile (for it data-full, what IMGERR falls back to, is
     the tile; with no tile that is the full photo itself, so it stops); with no full link yet it is the tile. The rest,
     and every photo on a phone, stay tiles that fall back to the full photo */
  return ps.map(function(x, i){ var full = pastSrc(x.path), tile = pastThumb(x.path), hero = i === 0 && isDesk() && !!full, th = hero ? full : tile, back = hero ? tile : full;""")
sub("""    return '<figure><span class="pimg">' + (th ? '<img src="' + esc(th) + '" data-full="' + esc(full) + '" onerror="' + IMGERR + '" """,
    """    return '<figure><span class="pimg">' + (th ? '<img src="' + esc(th) + '" data-full="' + esc(back) + '" onerror="' + IMGERR + '" """)

# ---- 9. Past jobs search: the list redrawn once the typing stops
sub("""var NOHEX = '#9AA0A6', OK_FROM = '2026-12-04', PASTP = null, PASTGEN = 0, CMPFROM = null, SCSEQ = 0, PADING = '';""",
    """var NOHEX = '#9AA0A6', OK_FROM = '2026-12-04', PASTP = null, PASTGEN = 0, CMPFROM = null, SCSEQ = 0, PADING = '', PQT = null;""")
sub("""  if(e.target.id === 'pq'){ S.pq = e.target.value; pastListPaint(); return; }   /* perch 13: Past jobs search */""",
    """  /* perch 13: Past jobs search. perch 13g: the count changes at once and the list is redrawn 150 ms after the last
     key, not on every key (each key redrew up to 200 cards); the box keeps its focus and caret */
  if(e.target.id === 'pq'){ S.pq = e.target.value; var pc = document.getElementById('pcount'); if(pc) pc.textContent = pastCount();
    clearTimeout(PQT); PQT = setTimeout(function(){ PQT = null; if(S.view === 'past') pastListPaint(); }, 150); return; }""")

# ---- 10. the menu: Past jobs under Work
sub("""    row(ICON.ok, 'To OK', 'data-go="took"', okCount() || null, S.view === 'took') +
    '<div class="lab">Show off</div>' + row(ICON.done, 'Past jobs', 'data-go="past"', S.past ? S.past.length : null, S.view === 'past' || S.view === 'pastjob') +
    row(ICON.star, 'Showcase', 'data-soon="1" aria-disabled="true"') +""",
    """    row(ICON.ok, 'To OK', 'data-go="took"', okCount() || null, S.view === 'took') +
    /* perch 13g: Past jobs is a staff screen (every photo, also those not cleared for customers): under Work */
    row(ICON.done, 'Past jobs', 'data-go="past"', S.past ? S.past.length : null, S.view === 'past' || S.view === 'pastjob') +
    '<div class="lab">Show off</div>' + row(ICON.star, 'Showcase', 'data-soon="1" aria-disabled="true"') +""")

assert NBSP not in s and CR not in s
assert 'Insurance' not in s and 'Retail' not in s
save(IDX, s)

# ---------------------------------------------------------------------------------------------------------------
GATE = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(GATE)
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:110]); g = g.replace(a, b)

# FAKE: thumbnails that exist (signed), only where a check asks for them
gsub("""data: ps.map(p => /-t\\.jpg$/.test(p) ? { path: p, error: 'Object not found', signedUrl: null }""",
     """data: ps.map(p => /-t\\.jpg$/.test(p) && !window.__thumbs ? { path: p, error: 'Object not found', signedUrl: null }""")
# FAKE: a signed link that does not load (a picture that cannot be decoded), only for the path a check names
gsub("""signedUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + p }""",
     """signedUrl: (window.__badFull === p ? 'data:image/gif;base64,AAAA#' : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#') + p }""")
# FAKE: how long a slowed client's photos take, where a check needs longer than 500 ms
gsub("""setTimeout(r, name === 'past_installs_private' ? window.__slowPriv : 500)""",
     """setTimeout(r, name === 'past_installs_private' ? window.__slowPriv : (window.__slowMs || 500))""")

# changed checks: the build label; the menu (Past jobs under Work); the search waits for the redraw
gsub("b0.build === 'perch 13f " + MID + " past jobs " + MID + " 2026-12-05'", "b0.build === 'perch 13g " + MID + " past jobs " + MID + " 2026-12-05'")
gsub("""  const m0 = await pg.evaluate(() => { const lab = [...document.querySelectorAll('#drawer .lab')].find(x => x.textContent === 'Show off'), pj = document.querySelector('#drawer .mrow[data-go="past"]'), ok1 = [...document.querySelectorAll('#drawer .mrow')].find(b => /To OK/.test(b.textContent));
    return { n: pj.querySelector('.n').textContent, under: !!lab && !!(lab.compareDocumentPosition(pj) & Node.DOCUMENT_POSITION_FOLLOWING),""",
     """  const m0 = await pg.evaluate(() => { const lab = [...document.querySelectorAll('#drawer .lab')].find(x => x.textContent === 'Work'), pj = document.querySelector('#drawer .mrow[data-go="past"]'), ok1 = [...document.querySelectorAll('#drawer .mrow')].find(b => /To OK/.test(b.textContent));
    return { n: pj.querySelector('.n').textContent, under: !!lab && !!ok1 && ok1.nextElementSibling === pj && !!(lab.compareDocumentPosition(pj) & Node.DOCUMENT_POSITION_FOLLOWING),""")
gsub("""'perch 13: the menu has Past jobs under Show off with its count, read once when the menu opens; To OK is a real row'""",
     """'perch 13: the menu has Past jobs under Work right after To OK (perch 13g: a staff screen), with its count, read once when the menu opens; To OK is a real row'""")
gsub("""  await pg.fill('#pq', 'kettering'); const s1 = await pg.locator('#plist .prow').count();
  await pg.fill('#pq', 'sample ave'); const s2 = await pg.locator('#plist .prow').count(); const c2 = await pg.locator('#pcount').textContent();
  await pg.fill('#pq', '');
""", """  /* perch 13g: the list is redrawn 150 ms after the last key, so each search waits for it */
  await pg.fill('#pq', 'kettering'); await pg.waitForTimeout(400); const s1 = await pg.locator('#plist .prow').count();
  await pg.fill('#pq', 'sample ave'); await pg.waitForTimeout(400); const s2 = await pg.locator('#plist .prow').count(); const c2 = await pg.locator('#pcount').textContent();
  await pg.fill('#pq', ''); await pg.waitForTimeout(400);
""")

# new checks
gsub("ok(errs.length === 0, 'no page errors'", r"""/* perch 13g: the real-data check of perch 13f. Show a customer: a tap outside it, Back, the customer Before and after,
   the street, the header, the pressed chip, the thumbnails, a wide touch screen; at a computer a past job's first
   photo; the Past jobs search; the menu */
const SCOPEN = () => { const a = document.getElementById('app'); return { pick: !!document.querySelector('#pick.scs'), on: document.body.classList.contains('scs-on'), app: a ? getComputedStyle(a).visibility : '' }; };
const HIT = (pt) => { const e = document.elementFromPoint(pt[0], pt[1]); return e ? (e.id || String(e.className) || e.tagName) : ''; };
/* 14 more sample roofs in Estate Gray with a finished photo cleared for customers, 7 miles or more from the sample
   prospect a1, so the sheet's list is long (12 rows) and its own sample roofs stay in it */
const MANY = () => { const st = window.Perch.state; for (let i = 1; i <= 14; i++) st.past.push({ id: 'zy' + i, source_key: 'roof:zy' + i, trade: 'roof', street: (200 + i) + ' Sample Ave', city: 'Dayton', state: 'OH', zip: '45400', lat: 39.80 + i / 1000, lng: -84.17, install_date: '2024-01-02', product: null, colour: 'estate-gray', colour_hex: '#6B6E70', colour_source: 'owner', photos: [{ label: 'After', path: 'past-installs/zy' + i + '/after.jpg', taken_on: '2024-01-03', same_view: false, cust: true }], project_id: null }); };
/* where the sheet's X and title are (the list already scrolled): inside the sheet, on screen, and not covered; and
   no row shows in the strip above them (band: what is 4px under the sheet's top edge, at its middle) */
const XEND = () => { const p = document.getElementById('pick'), x = document.getElementById('scX'); if (!p || !x) return { none: true }; const r = x.getBoundingClientRect(), pr = p.getBoundingClientRect(), h = p.querySelector('h3'), hr = h ? h.getBoundingClientRect() : null, at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { scrolled: Math.round(p.scrollTop), room: p.scrollHeight - p.clientHeight, top: Math.round(r.top - pr.top), inPick: r.top >= pr.top - 1 && r.bottom <= pr.bottom + 1, inView: r.top >= 0 && r.bottom <= innerHeight, onTop: !!at && (at === x || x.contains(at)), title: !!hr && hr.top >= pr.top - 1 && hr.bottom <= pr.bottom + 1 && !!document.elementFromPoint(hr.left + 4, hr.top + hr.height / 2) && h.contains(document.elementFromPoint(hr.left + 4, hr.top + hr.height / 2)), band: (() => { const e = document.elementFromPoint(pr.left + pr.width / 2, pr.top + 4); return !e ? 'none' : e.closest('.scrow') ? 'a row' : e.closest('.schead') ? 'header' : (e.id || String(e.className) || e.tagName); })() }; };
/* a light ring outside a colour dot (not the inset hairline): white or nearly, mostly opaque, at least 1px */
const RINGOF = (sel) => { const e = document.querySelector(sel); if (!e) return null; const bs = getComputedStyle(e).boxShadow || '', parts = bs.split(/,(?![^(]*\))/).map(x => x.trim());
  const ring = parts.some(p => { if (/inset/.test(p)) return false; const m = /rgba?\(([^)]*)\)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(p); if (!m) return false; const c = m[1].split(',').map(Number), a = c.length > 3 ? c[3] : 1; return c[0] >= 200 && c[1] >= 200 && c[2] >= 200 && a >= 0.6 && +m[5] >= 1; });
  const ch = e.closest('.chip'); return { bs, ring, bg: ch ? getComputedStyle(ch).backgroundColor : '' }; };
const CAPOF = () => { const c = document.querySelector('#cmp .cmpcap'); return c ? { t: c.textContent, span: c.querySelectorAll('span').length } : null; };
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g phone: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const tp = { taps: [] }, cc = {}, rg = {};
  await T('the tap-outside check (phone)', async () => {
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    const top = await pg.evaluate(() => Math.round(document.getElementById('pick').getBoundingClientRect().top)); tp.top = top;   /* four points on the cover above the sheet */
    for (const pt of [[195, 12], [20, Math.round(top / 2)], [370, Math.round(top / 2)], [195, top - 8]]) {
      const hit = await pg.evaluate(HIT, pt); await pg.mouse.click(pt[0], pt[1]); await pg.waitForTimeout(150);
      const o = await pg.evaluate(SCOPEN); tp.taps.push(Object.assign({ at: pt.join(','), hit }, o));
      if (!o.pick) { await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); }   /* a build that closed it: open it again for the next point */
    }
    await pg.click('#scX'); await pg.waitForTimeout(150); tp.x = await pg.evaluate(SCOPEN);
    await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); tp.esc = await pg.evaluate(SCOPEN);
  });
  ok(tp.top > 40 && tp.taps.length === 4 && tp.taps.every(t => t.hit === 'scrim' && t.pick && t.on && t.app === 'hidden') && !!tp.x && !tp.x.pick && tp.x.app === 'visible' && !!tp.esc && !tp.esc.pick && tp.esc.app === 'visible', 'perch 13g: on a phone a tap anywhere outside Show a customer (on the cover, at four points) leaves it open and the staff page hidden; its X closes it, and so does Esc', tp);
  await T('the customer Before and after check', async () => {
    await pg.click('#showBtn'); await pg.waitForSelector('#pick [data-cmp="pi1"]'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2);
    rg.thumb = await pg.evaluate(() => { const i = document.querySelector('#pick .scth img'); return i ? { pos: getComputedStyle(i).objectPosition, fit: getComputedStyle(i).objectFit } : null; });
    await pg.click('#pick [data-cmp="pi1"]'); await pg.waitForSelector('#cmp .cmpcap'); cc.cust = await pg.evaluate(CAPOF);
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('cmp'));
    await pg.click('#pick [data-sccol="onyx-black"]'); await pg.waitForSelector('#pick [data-sccol="onyx-black"][aria-pressed="true"]');
    rg.sc = await pg.evaluate(RINGOF, '#pick [data-sccol="onyx-black"] .cdot'); rg.off = await pg.evaluate(RINGOF, '#pick [data-sccol="estate-gray"] .cdot');
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('pick'));
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('.pjob [data-cmp="pi1"]'); await pg.click('.pjob [data-cmp="pi1"]'); await pg.waitForSelector('#cmp .cmpcap'); cc.staff = await pg.evaluate(CAPOF);
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('cmp'));
    await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow');
    await pg.click('#pcolChip'); await pg.waitForSelector('#pick [data-pcol="onyx-black"]'); await pg.click('#pick [data-pcol="onyx-black"]'); await pg.waitForSelector('#pcolChip[aria-pressed="true"]');
    rg.past = await pg.evaluate(RINGOF, '#pcolChip .cdot');
  });
  ok(!!cc.cust && !!cc.staff && cc.cust.t === 'Estate Gray' && cc.cust.span === 0 && cc.staff.t === 'Estate GrayFrom the supplier order' && cc.staff.span === 1, 'perch 13g: the customer Before and after (from Show a customer) names the colour but not where Cardinal got it ("From the supplier order" is a staff line); the staff one on the past job keeps it', cc);
  ok(!!rg.sc && !!rg.past && !!rg.off && rg.sc.ring && rg.past.ring && !rg.off.ring && rg.sc.bg === 'rgb(44, 55, 66)' && rg.past.bg === 'rgb(44, 55, 66)', 'perch 13g: a pressed colour chip (slate) gives its colour dot a light ring, so Onyx Black still shows: in Show a customer and on Past jobs; an unpressed chip keeps the plain dot', rg);
  ok(!!rg.thumb && /^50% 0(px|%)$/.test(rg.thumb.pos) && rg.thumb.fit === 'cover', 'perch 13g: Show a customer\'s thumbnails are anchored to the top, so a portrait photo shows the roof, not its middle', rg.thumb);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the phone Show a customer checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g back: ' + String(e)));
  const bk = {};
  await T('the Back check (phone)', async () => {
    /* a page before Perch in the history (as when Perch is opened from the Cardinal app), so Back has somewhere to go */
    await pg.goto(P13 + '?before'); await pg.waitForSelector('#home .pcard'); await pg.goto(P13); await pg.waitForSelector('#home .pcard');
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    const u0 = await pg.evaluate(() => location.href);
    await pg.evaluate(() => history.back()); await pg.waitForTimeout(800); await pg.waitForSelector('#app', { state: 'attached' });
    bk.back = await pg.evaluate(() => { const a = document.getElementById('app'); return { url: location.href, pick: !!document.querySelector('#pick.scs'), app: a ? getComputedStyle(a).visibility : '' }; });
    bk.back.same = bk.back.url === u0; delete bk.back.url;
    if (bk.back.pick) { await pg.click('#scX'); await pg.waitForTimeout(500); bk.after = await pg.evaluate(() => ({ pick: !!document.getElementById('pick'), guard: !!(history.state && history.state.perchShow), app: getComputedStyle(document.getElementById('app')).visibility })); }
  });
  ok(!!bk.back && bk.back.same && bk.back.pick && bk.back.app === 'hidden' && !!bk.after && !bk.after.pick && !bk.after.guard && bk.after.app === 'visible', 'perch 13g: the browser\'s Back (the Android back gesture) while Show a customer is open keeps it open over the hidden staff page instead of leaving for the page before Perch; its X then closes it and takes its history entry off', bk);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the Back check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g street: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const sw = {};
  await T('the long-street and header check (phone)', async () => {
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('pick'));
    await pg.evaluate(() => { window.Perch.state.past.find(r => r.id === 'pi1').street = '12345 Sample Meadow Ridge Boulevard North'; }); await pg.evaluate(MANY);
    await pg.click('#showBtn'); await pg.waitForSelector('#pick [data-cmp="pi1"]');
    sw.row = await pg.evaluate(() => { const c = document.querySelector('#pick [data-cmp="pi1"]'), b = c.closest('.scrow').querySelector('.scmid b'), cs = getComputedStyle(b), lh = parseFloat(cs.lineHeight) || 19, r = b.getBoundingClientRect();
      return { t: b.textContent, ws: cs.whiteSpace, tov: cs.textOverflow, cutX: b.scrollWidth > b.clientWidth + 1, cutY: b.scrollHeight > b.clientHeight + 1, lines: Math.round(r.height / lh), w: Math.round(r.width), vw: innerWidth }; });
    sw.n = await pg.evaluate(() => document.querySelectorAll('#pick .scrow').length);
    await pg.evaluate(() => { document.getElementById('pick').scrollTop = 1e6; }); await pg.waitForTimeout(200);
    sw.end = await pg.evaluate(XEND);
    await pg.click('#scX'); await pg.waitForTimeout(200); sw.closed = await pg.evaluate(SCOPEN);
  });
  ok(!!sw.row && sw.row.vw === 390 && sw.row.t === '12345 Sample Meadow Ridge Boulevard North' && sw.row.ws !== 'nowrap' && !sw.row.cutX && !sw.row.cutY && sw.row.lines >= 2, 'perch 13g: on a phone a long street in a Show a customer row with Compare wraps onto a second line and is not cut short (no ellipsis)', sw.row);
  ok(!!sw.end && sw.n === 12 && sw.end.room > 100 && sw.end.scrolled > 100 && sw.end.inPick && sw.end.inView && sw.end.onTop && sw.end.title && sw.end.band === 'header' && !!sw.closed && !sw.closed.pick, 'perch 13g: on a phone Show a customer\'s title and X stay in view (not covered, no row showing above them) with the list scrolled to its end, and that X closes it', { n: sw.n, end: sw.end, closed: sw.closed });
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the long-street and header checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g desk: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#side .drow');
  const dk = { taps: [] };
  await T('the tap-outside check (computer)', async () => {
    await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat #showBtn'); await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow');
    for (const pt of [[700, 30], [150, 450], [1300, 450], [700, 885]]) {
      const hit = await pg.evaluate(HIT, pt); await pg.mouse.click(pt[0], pt[1]); await pg.waitForTimeout(150);
      const o = await pg.evaluate(SCOPEN); dk.taps.push(Object.assign({ at: pt.join(','), hit }, o));
      if (!o.pick) { await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow'); }
    }
    dk.chat = await pg.evaluate(() => { const c = document.getElementById('chat'); return c ? getComputedStyle(c).visibility : 'none'; });
    await pg.click('#scX'); await pg.waitForTimeout(150); dk.x = await pg.evaluate(SCOPEN);
    await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); dk.esc = await pg.evaluate(SCOPEN);
  });
  ok(dk.taps.length === 4 && dk.taps.every(t => t.hit === 'scrim' && t.pick && t.on && t.app === 'hidden') && dk.chat === 'hidden' && !!dk.x && !dk.x.pick && dk.x.app === 'visible' && !!dk.esc && !dk.esc.pick && dk.esc.app === 'visible', 'perch 13g: at a computer a click anywhere outside Show a customer (four points round the box) leaves it open and the page and the Team-only chat hidden; its X closes it, and so does Esc', dk);
  await T('the header check (computer)', async () => {
    await pg.evaluate(MANY); await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow');
    await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow').length === 12);
    await pg.evaluate(() => { document.getElementById('pick').scrollTop = 1e6; }); await pg.waitForTimeout(200);
    dk.end = await pg.evaluate(XEND); dk.w = await pg.evaluate(() => Math.round(document.getElementById('pick').getBoundingClientRect().width));
    await pg.click('#scX'); await pg.waitForTimeout(200); dk.closed = await pg.evaluate(SCOPEN);
  });
  ok(!!dk.end && dk.end.room > 100 && dk.end.scrolled > 100 && dk.end.inPick && dk.end.inView && dk.end.onTop && dk.end.title && dk.end.band === 'header' && dk.w <= 480 && !!dk.closed && !dk.closed.pick, 'perch 13g: at a computer Show a customer (still the 480 px box) keeps its title and X in view (no row showing above them) with the list scrolled to its end, and that X closes it', { end: dk.end, w: dk.w, closed: dk.closed });
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the computer Show a customer checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const c3 = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true });
  await c3.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await c3.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g ipad: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const ip = {};
  await T('the wide touch screen check', async () => {
    ip.desk = await pg.evaluate(() => document.querySelectorAll('#side, .dtop').length);
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    ip.sheet = await pg.evaluate(() => { const p = document.getElementById('pick').getBoundingClientRect(), row = document.querySelector('#pick .scrow'), b = row.querySelector('.scmid b').getBoundingClientRect(), d = row.querySelector('.scdir').getBoundingClientRect();
      return { vw: innerWidth, w: Math.round(p.width), mid: Math.round(p.left + p.width / 2 - innerWidth / 2), bottom: Math.round(innerHeight - p.bottom), gap: Math.round(d.right - b.left) }; });
    await pg.keyboard.press('Escape');
  });
  ok(!!ip.sheet && ip.desk === 0 && ip.sheet.vw === 1194 && ip.sheet.w >= 560 && ip.sheet.w <= 660 && Math.abs(ip.sheet.mid) <= 2 && Math.abs(ip.sheet.bottom) <= 1 && ip.sheet.gap <= 620, 'perch 13g: on an iPad (touch, 1194 wide, the phone layout) the bottom sheet is about 640 px wide and centred, so a roof\'s Directions sits beside its street, not ~1000 px from it', ip);
  await c3.close(); } catch (e) { ok(false, 'perch 13g: the wide touch screen check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(() => { window.__thumbs = true; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g hero: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#side .drow');
  const hz = {};
  const STRIP = () => [...document.querySelectorAll('#pjstrip figure')].map(f => { const i = f.querySelector('img'); return i ? ((i.getAttribute('src') || '').split('#')[1] || '') + '>' + ((i.getAttribute('data-full') || '').split('#')[1] || '') : '(none)'; });
  await T('the first-photo check (computer)', async () => {
    await pg.hover('#side .mrow[data-go="past"]'); await pg.waitForTimeout(200); await pg.click('#side .mrow[data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
    hz.desk = await pg.evaluate(STRIP);
    hz.span = await pg.evaluate(() => { const st = document.getElementById('pjstrip'), f = st.querySelector('figure'); return Math.abs(f.getBoundingClientRect().width - st.getBoundingClientRect().width) < 2; });
  });
  await pg.close();
  const pp = await ctx.newPage(); pp.setDefaultTimeout(5000); await pp.addInitScript(() => { window.__thumbs = true; }); await pp.addInitScript(FAKE); pp.on('pageerror', e => errs.push('p13g hero phone: ' + String(e)));
  await T('the first-photo check (phone)', async () => {
    await pp.goto(P13); await pp.waitForSelector('#home .pcard');
    await pp.click('#menuBtn'); await pp.click('#drawer [data-go="past"]'); await pp.waitForSelector('#plist .prow[data-past="pi1"]');
    await pp.click('#plist .prow[data-past="pi1"]'); await pp.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
    hz.phone = await pp.evaluate(STRIP); hz.grid = await pp.evaluate(() => !!document.querySelector('.pjgrid'));
  });
  await pp.close();
  ok(!!hz.desk && !!hz.phone && hz.desk.join('|') === 'past-installs/pi1/after.jpg>past-installs/pi1/after-t.jpg|past-installs/pi1/before-t.jpg>past-installs/pi1/before.jpg|past-installs/pi1/during-t.jpg>past-installs/pi1/during.jpg' && hz.span && !hz.grid && hz.phone.join('|') === 'past-installs/pi1/after-t.jpg>past-installs/pi1/after.jpg|past-installs/pi1/before-t.jpg>past-installs/pi1/before.jpg|past-installs/pi1/during-t.jpg>past-installs/pi1/during.jpg', 'perch 13g: at a computer a past job\'s first photo, across the photo column, is the full photo with its tile behind it (the rest stay tiles, each with the full photo behind it); on a phone every photo, the first too, is the tile', hz);
  } catch (e) { ok(false, 'perch 13g: the first-photo check could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13g, after the review: the full first photo had no fallback, so a full photo that failed left an empty box */
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(() => { window.__thumbs = true; window.__badFull = 'past-installs/pi1/after.jpg'; }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g hero fallback: ' + String(e)));
  const hb = {};
  await T('the first-photo fallback check (computer)', async () => {
    await pg.goto(P13); await pg.waitForSelector('#side .drow');
    await pg.hover('#side .mrow[data-go="past"]'); await pg.waitForTimeout(200); await pg.click('#side .mrow[data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]');
    await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForFunction(() => document.querySelectorAll('#pjstrip img').length === 3);
    await pg.waitForFunction(() => { const i = document.querySelector('#pjstrip figure img'); return !!i && i.complete && (i.naturalWidth > 0 || /after\.jpg$/.test(i.getAttribute('src') || '')); });
    await pg.waitForTimeout(400);
    hb.imgs = await pg.evaluate(() => [...document.querySelectorAll('#pjstrip figure img')].map(i => ({ src: (i.getAttribute('src') || '').split('#')[1] || '', w: i.naturalWidth, done: i.complete })));
  });
  ok(!!hb.imgs && hb.imgs.length === 3 && hb.imgs[0].src === 'past-installs/pi1/after-t.jpg' && hb.imgs.every(x => x.done && x.w > 0), 'perch 13g: at a computer, when a past job\'s first photo (the full photo) fails to load, it falls back to its tile and still shows a picture, not an empty box', hb);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the first-photo fallback check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g search: ' + String(e)));
  await pg.goto(P13); await pg.waitForSelector('#home .pcard');
  const sq = {};
  await T('the search-burst check', async () => {
    await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForFunction(() => document.querySelectorAll('#plist .prow img').length === 7); await pg.waitForTimeout(300);
    await pg.evaluate(() => { window.__pl = 0; new MutationObserver(ms => { window.__pl += ms.filter(m => m.target.id === 'plist').length; }).observe(document.getElementById('plist'), { childList: true }); });
    await pg.focus('#pq'); await pg.keyboard.type('sample', { delay: 20 });
    sq.during = await pg.evaluate(() => ({ paints: window.__pl, count: document.getElementById('pcount').textContent }));
    await pg.waitForTimeout(600);
    sq.after = await pg.evaluate(() => { const q = document.getElementById('pq'); return { paints: window.__pl, rows: document.querySelectorAll('#plist .prow').length, count: document.getElementById('pcount').textContent, focus: document.activeElement === q, caret: q.selectionStart, len: q.value.length }; });
  });
  ok(!!sq.during && !!sq.after && sq.during.paints === 0 && sq.after.rows > 0 && sq.after.rows < 10 && sq.during.count === sq.after.rows + ' of 10' && sq.after.count === sq.during.count && sq.after.paints === 1 && sq.after.focus && sq.after.caret === 6 && sq.after.len === 6, 'perch 13g: typing six letters fast in the Past jobs search redraws the list once, after the typing stops (the count changes at once), and the box keeps its focus and caret', sq);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the search-burst check could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('p13g menu: ' + String(e)));
  const MENUG = (sel) => { const d = document.querySelector(sel); if (!d) return null; const out = {}; let cur = '';
    d.querySelectorAll('.lab, .mrow').forEach(e => { if (e.closest('.bot')) return; if (e.classList.contains('lab')) { cur = e.textContent.trim(); out[cur] = out[cur] || []; return; } (out[cur] = out[cur] || []).push([...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()); });
    return out; };
  const mg = {};
  await T('the menu check', async () => {
    await pg.goto(P13); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await pg.waitForSelector('#drawer'); mg.phone = await pg.evaluate(MENUG, '#drawer');
    await pg.setViewportSize({ width: 1400, height: 900 }); await pg.goto(P13); await pg.waitForSelector('#side .mrow'); mg.desk = await pg.evaluate(MENUG, '#side');
  });
  const good = m => !!m && !!m.Work && !!m['Show off'] && m.Work.slice(-2).join('|') === 'To OK|Past jobs' && m['Show off'].join('|') === 'Showcase' && Object.values(m).flat().filter(x => x === 'Past jobs').length === 1;
  ok(good(mg.phone) && good(mg.desk), 'perch 13g: the menu files Past jobs (a staff screen with every photo) under Work right after To OK, and Show off holds only Showcase: on a phone and at a computer', mg);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the menu check could not run on this build: ' + String(e).slice(0, 200)); }
/* perch 13g, after the review: a reload while Show a customer is open (the browser's pull-to-refresh, or a phone
   reloading the tab when the customer comes back from Maps) had opened on the staff Home. WATCH reads the page's
   visible text on every frame from the first and keeps the first client name or Home greeting it sees; it also slows
   a1's photos to 1.5 s, so the page is only covered for a while before the sheet is back */
const WATCH = () => { try { if (!sessionStorage.getItem('p13gwatch')) return; if (sessionStorage.getItem('p13gslow')) { window.__slow = 'a1'; window.__slowMs = 1500; } } catch (e) { return; }   /* (a page Back left Perch for has no storage) */
  const NM = /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)|Welcome,/; window.__seen = { frames: 0, names: '' }; window.addEventListener('popstate', e => { window.__popped = JSON.stringify(e.state); });
  const tick = () => { const b = document.body; if (b) { window.__seen.frames++; const m = NM.exec(b.innerText || ''); if (m && !window.__seen.names) window.__seen.names = m[0] + ' (frame ' + window.__seen.frames + ')'; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick); };
/* read the page's state after a Back, which on a build without the guard leaves Perch (for the blank page a test tab
   starts on): never throws, so such a build reports red instead of crashing */
const AFTERBACK = async (pg) => { for (let i = 0; i < 4; i++) { try { await pg.waitForTimeout(i ? 300 : 800); return await pg.evaluate(RLST); } catch (e) {} } return { pick: false, url: '(unreadable)' }; };
const RLST = () => { const vis = (id) => { const e = document.getElementById(id); return e ? getComputedStyle(e).visibility : 'none'; }, p = document.getElementById('pick');
  return { pick: !!document.querySelector('#pick.scs'), scrim: !!document.getElementById('scrim'), on: document.body.classList.contains('scs-on'), app: vis('app'), side: vis('side'), chat: vis('chat'), rows: document.querySelectorAll('#pick .scrow').length,
    text: p ? p.textContent.replace(/\s+/g, ' ').slice(0, 200) : '', st: JSON.stringify(history.state), view: window.Perch ? window.Perch.state.view : '', pid: window.Perch ? window.Perch.state.pid : '', seen: window.__seen ? Object.assign({}, window.__seen) : null, url: location.href }; };
const OVSB = () => { const p = document.getElementById('pick'); return { html: getComputedStyle(document.documentElement).overscrollBehaviorY, body: getComputedStyle(document.body).overscrollBehaviorY, pick: p ? getComputedStyle(p).overscrollBehaviorY : '(closed)' }; };
const CLEAN = s => !!s && !!s.seen && s.seen.frames > 0 && !s.seen.names;
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload: ' + String(e)));
  const rl = {};
  await T('the reload check (phone)', async () => {
    await pg.goto(P13); await pg.waitForSelector('#home .pcard');
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
    rl.ov = await pg.evaluate(OVSB); rl.u0 = await pg.evaluate(() => location.href);
    await pg.evaluate(() => { sessionStorage.setItem('p13gwatch', '1'); sessionStorage.setItem('p13gslow', '1'); });
    await pg.reload({ waitUntil: 'domcontentloaded' });
    /* while a1's photos load the page is only covered: a tap on the cover and Back must leave it covered */
    rl.early = await pg.waitForFunction(() => !!document.getElementById('scrim') && !document.getElementById('pick') && document.body.classList.contains('scs-on'), null, { timeout: 3000 }).then(() => true, () => false);
    if (rl.early) {
      await pg.mouse.click(195, 420); await pg.waitForTimeout(100); rl.tapEarly = await pg.evaluate(RLST);
      rl.backAt = await pg.evaluate(() => { const c = !document.getElementById('pick') && !!document.getElementById('scrim'); history.back(); return c; }); await pg.waitForTimeout(300); rl.backEarly = await pg.evaluate(RLST).catch(() => ({ url: '(unreadable)' }));
    }
    await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || document.querySelector('#home .pcard'));
    await pg.waitForTimeout(400); rl.after = await pg.evaluate(RLST);
    await pg.evaluate(() => sessionStorage.removeItem('p13gslow'));
    await pg.evaluate(() => history.back()); rl.back = await AFTERBACK(pg);
    if (rl.back.pick) {
      /* Chrome's Back button skips an entry a page added without a tap (as after a reload), so Back can land on the
         entry under the sheet's own: it must keep the sheet, and it carries the client too (a browser that loads that
         entry again then comes back to the sheet, as after a reload) */
      await pg.evaluate(() => { window.__popped = ''; history.go(-2); }); await pg.waitForTimeout(800);
      await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || document.querySelector('#home .pcard')).catch(() => null);
      await pg.waitForTimeout(300); rl.skip = await pg.evaluate(RLST); rl.skip.popped = await pg.evaluate(() => window.__popped || '');
      if (rl.skip.pick) { await pg.click('#scX'); await pg.waitForTimeout(500); rl.x = await pg.evaluate(RLST); rl.x.alder = await pg.evaluate(() => /Test Alder/.test(document.body.innerText)); rl.ov2 = await pg.evaluate(OVSB); }
    }
  });
  ok(!!rl.after && rl.after.pick && rl.after.on && rl.after.app === 'hidden' && rl.after.rows > 0 && /Finished roofs near 1 Alder Way/.test(rl.after.text) && rl.after.url === rl.u0 && /"perchShow":1,"pid":"a1"/.test(rl.after.st) && rl.after.view === 'profile' && rl.after.pid === 'a1' && CLEAN(rl.after)
    && rl.early && !!rl.tapEarly && rl.tapEarly.scrim && rl.tapEarly.on && rl.tapEarly.app === 'hidden' && rl.backAt && !!rl.backEarly && rl.backEarly.url === rl.u0 && rl.backEarly.on && rl.backEarly.app === 'hidden',
    'perch 13g: a reload while Show a customer is open on a phone (pull-to-refresh, or the phone reloading the tab) comes back to it over the client\'s page; the page is covered from the first frame (no client name or Home greeting in any frame), and while it loads a tap on the cover and Back leave it covered', rl);
  ok(!!rl.back && rl.back.pick && rl.back.url === rl.u0 && rl.back.app === 'hidden' && CLEAN(rl.back) && !!rl.skip && /^\{"perchShow":1,"pid":"a1"\}$/.test(rl.skip.popped) && rl.skip.pick && rl.skip.url === rl.u0 && rl.skip.app === 'hidden' && rl.skip.pid === 'a1' && rl.skip.rows > 0 && CLEAN(rl.skip)
    && !!rl.x && !rl.x.pick && !rl.x.on && rl.x.app === 'visible' && rl.x.view === 'profile' && rl.x.pid === 'a1' && rl.x.alder && !/perchShow/.test(rl.x.st),
    'perch 13g: after that reload Back still stays on Show a customer (no client name in any frame), also when the browser skips the entry the page added and lands on the one under it, which carries the client too; its X then closes it onto the client\'s page and takes its history entry off', rl);
  ok(!!rl.ov && !!rl.ov2 && rl.ov.html === 'none' && rl.ov.body === 'none' && rl.ov.pick === 'contain' && rl.ov2.html === 'auto' && rl.ov2.body === 'auto', 'perch 13g: while Show a customer is open the browser\'s pull-to-refresh is off (overscroll-behavior-y none on the page) and the sheet keeps its scrolling to itself; once it closes the page is as before', { ov: rl.ov, ov2: rl.ov2 });
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the phone reload checks could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload gone: ' + String(e)));
  const gn = {};
  await T('the reload check, client no longer in the list (phone)', async () => {
    await pg.goto(P13); await pg.waitForSelector('#home .pcard');
    await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow'); gn.u0 = await pg.evaluate(() => location.href);
    /* the sheet's entry names a client this person no longer sees */
    await pg.evaluate(() => { history.replaceState({ perchShow: 1, pid: 'zz-not-in-list' }, ''); sessionStorage.setItem('p13gwatch', '1'); });
    await pg.reload(); await pg.waitForFunction(() => document.querySelector('#pick.scs') || (document.querySelector('#home .pcard') && !document.body.classList.contains('scs-on')));
    await pg.waitForTimeout(400); gn.after = await pg.evaluate(RLST); gn.home = await pg.evaluate(() => !!document.querySelector('#home .pcard'));
    await pg.evaluate(() => history.back()); gn.back = await AFTERBACK(pg);
    if (gn.back.pick) { await pg.click('#scX'); await pg.waitForTimeout(500); gn.x = await pg.evaluate(RLST); gn.x.home = await pg.evaluate(() => !!document.querySelector('#home .pcard') && /Welcome,/.test(document.body.innerText)); }
  });
  ok(!!gn.after && gn.after.pick && gn.after.on && gn.after.app === 'hidden' && gn.after.rows === 0 && /The page reloaded and this list could not open again/.test(gn.after.text) && !/Finished roofs near/.test(gn.after.text) && gn.after.view === 'home' && gn.home && /perchShow/.test(gn.after.st) && CLEAN(gn.after)
    && !!gn.back && gn.back.pick && gn.back.url === gn.u0 && CLEAN(gn.back) && !!gn.x && !gn.x.pick && gn.x.app === 'visible' && gn.x.home && !/perchShow/.test(gn.x.st),
    'perch 13g: a reload with Show a customer open for a client no longer in the list shows the same sheet, neutral (no client, no rows), over a hidden Home, never Home itself; Back stays on it and its X then shows Home', gn);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the reload check for a client no longer in the list could not run on this build: ' + String(e).slice(0, 200)); }
try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload desk: ' + String(e)));
  const rd = {};
  await T('the reload check (computer, admin)', async () => {
    await pg.goto(P13 + '?wide=1'); await pg.waitForSelector('#side .drow');
    await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat #showBtn'); await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow'); rd.u0 = await pg.evaluate(() => location.href);
    await pg.evaluate(() => sessionStorage.setItem('p13gwatch', '1'));
    await pg.reload(); await pg.waitForFunction(() => document.querySelector('#pick.scs .scrow') || (document.querySelector('#side .drow') && !document.body.classList.contains('scs-on')));
    await pg.waitForTimeout(400); rd.after = await pg.evaluate(RLST); rd.admin = await pg.evaluate(() => window.Perch.state.padmin === true);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(500); rd.esc = await pg.evaluate(RLST);
  });
  ok(!!rd.after && rd.admin && rd.after.pick && rd.after.on && rd.after.app === 'hidden' && rd.after.side === 'hidden' && rd.after.chat === 'hidden' && rd.after.rows > 0 && rd.after.url === rd.u0 && rd.after.pid === 'a1' && CLEAN(rd.after) && !!rd.esc && !rd.esc.pick && rd.esc.app === 'visible' && rd.esc.side === 'visible' && rd.esc.chat === 'visible' && !/perchShow/.test(rd.esc.st),
    'perch 13g: at a computer (an admin) a reload while Show a customer is open comes back to it with the page, the side menu and the Team-only chat hidden from the first frame; Esc then closes it', rd);
  await pg.close(); } catch (e) { ok(false, 'perch 13g: the computer reload check could not run on this build: ' + String(e).slice(0, 200)); }
ok(errs.length === 0, 'no page errors'""")

assert NBSP not in g and CR not in g
save(GATE, g)

# ---------------------------------------------------------------------------------------------------------------
LOG = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
d = load(LOG)
nb0 = d.count(NBSP)
assert d.endswith("Script: patch_perch13f.py.\n")
d += """
**perch 13g: the real-data check of perch 13f (5 Dec 2026).** Show a customer no longer closes on a tap outside it (the cover looks like empty page and one stray tap showed the staff page, at a computer the Team-only chat): only its X or Esc closes it, and the browser's Back (the Android back gesture) stays on it through one history entry; its title and X stay in view while the list scrolls; a street wraps instead of being cut short beside Compare; thumbnails show the top of a portrait photo; its Before and after leaves out where the colour came from (a staff line; the staff one keeps it). A pressed colour chip rings a dark dot in white. On a touch screen wider than a phone (an iPad) a bottom sheet stays 640 px wide and centred. At a computer a past job's first photo is the full photo, not the 512 px tile, with the tile behind it if the full photo fails to load (the first draft put the full photo behind itself, so a failed load was an empty box). A reload while Show a customer is open (pull-to-refresh, or a phone reloading the tab after Directions) comes back to the sheet over the client's page, covered from the first frame, and both history entries it uses carry the client, so a Back that skips one still lands on the sheet; if that client is no longer in the list it shows a neutral sheet, never Home; pull-to-refresh is off while it is open. The Past jobs search shows the count at once and redraws the list 150 ms after the last key. The menu files Past jobs under Work after To OK (Show off keeps Showcase). Not run: a real phone or iPad (iOS swipe-back and iOS pull-to-refresh are untested; Chrome skipping an entry added without a tap is simulated with history.go), a cold start from the home-screen icon (no history entry survives it, so it opens Home), Theo's eyes, the real database. gate_perch1.mjs 243 -> 262 checks (the build label, the menu check, the search waits and the first-photo check changed); on perch 13f the new checks and the two changed perch 13 checks report red without crashing (242/262; the first-photo fallback check passes there, as 13f showed only tiles), and on the first 13g draft the 7 new or changed reload and first-photo checks report red (255/262). Script: patch_perch13g.py.
"""
assert CR not in d and d.count(NBSP) == nb0
save(LOG, d)
print('patched', IDX, len(s), 'chars;', GATE, len(g), 'chars;', LOG, len(d), 'chars')
