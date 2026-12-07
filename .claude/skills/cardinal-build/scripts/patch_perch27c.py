"""perch 27c, on top of perch 27b (89d2af9): who took it, on every photo. Theo, 6 Dec, with a CompanyCam Photos screenshot
(each tile carries a small round chip, bottom left, of the person who took it): "Can you add the circle for salesperson
like company cam". Each photo tile on a staff screen (tile(): a client's photo grid at phone and computer widths, its
shot rows and the waiting-to-send grid) gets a ~30px circle, 8px from the bottom-left corner: the taker's team photo
(picUrl, perch 27b) or their initials; a photo with no known taker has none. aria-hidden; the tile's own label says
"taken by <name>". pointer-events:none, so taps and selection reach the tile. Never on Show a customer, client links or
anything shared: those do not use tile(), and nothing is drawn into a photo.
Exact-match edits. Usage: python patch_perch27c.py [base_dir]"""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
P = os.path.join(base, 'perch', 'index.html')
G = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'scripts', 'gate_perch1.mjs')
L = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')
GATE_N = '810/810'

def sub(s, old, new, n=1):
    c = s.count(old)
    assert c == n, (old[:80], c)
    return s.replace(old, new)

s = open(P, encoding='utf8', newline='').read()
s = sub(s, """@media (hover:hover){ .ph:hover .hov{opacity:1} .ph:hover em{opacity:0} }
""", """@media (hover:hover){ .ph:hover .hov{opacity:1} .ph:hover em{opacity:0} }
/* perch 27c: who took the photo, a small circle at the tile's bottom left (as CompanyCam does); taps go to the tile */
.ph .tby{position:absolute;left:8px;bottom:8px;width:30px;height:30px;border-radius:50%;overflow:hidden;background:rgba(255,255,255,.95);color:#14202C;font:700 12px/30px var(--body);text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.4);pointer-events:none}
.ph .tby + em{left:44px}
.srow .sth .ph .tby{display:none}
@media (hover:hover){ .ph:hover .tby{opacity:0} }
""")
s = sub(s, """function whoOf(x){ var em = String(x.created_by || '').trim().toLowerCase(), lp = em.split('@')[0], tb = String(x.taken_by || '').trim();
  if(em && STAFF[em] && (!tb || tb.toLowerCase() === lp)) return String(STAFF[em]);
  var w = tb || lp || 'Someone'; return w.charAt(0).toUpperCase() + w.slice(1); }
""", """function whoOf(x){ var em = String(x.created_by || '').trim().toLowerCase(), lp = em.split('@')[0], tb = String(x.taken_by || '').trim();
  if(em && STAFF[em] && (!tb || tb.toLowerCase() === lp)) return String(STAFF[em]);
  var w = tb || lp || 'Someone'; return w.charAt(0).toUpperCase() + w.slice(1); }
/* perch 27c (Theo 6 Dec, with a CompanyCam screenshot: "Can you add the circle for salesperson like company cam"): a
   staff photo tile shows who took it - their team photo when the name is theirs, else the name's initials; no known
   taker, no circle. Show a customer and anything a customer sees never use tile() */
function takerOf(ph){ return String(ph.created_by || '').trim() || String(ph.taken_by || '').trim() ? whoOf(ph) : ''; }
function takerAv(ph, n){ var em = String(ph.created_by || '').trim().toLowerCase(), pic = n && em && n === staffName(em) ? picUrl(em) : '';
  return n ? '<span class="tby" aria-hidden="true">' + (pic ? '<img src="' + esc(pic) + '" alt="">' : esc(initials(n))) + '</span>' : ''; }
""")
s = sub(s, """function tile(ph){ var sh = ph.shot_key ? shotName(ph.shot_key) : '';
  return '<button class="ph' + selCls(ph.id) + '" data-ph="' + esc(ph.id) + '"' + selAttr(ph.id) + ' aria-label="' + esc('Photo' + (sh ? ': ' + sh : '') + ', ' + whoOf(ph) + ', ' + fmtTime(ph.taken_at || ph.created_at) + qAria(ph)) + '"><img src="' + esc(ph._thumb || ph._src) + '" data-full="' + esc(ph._src) + '" onerror="if(this.dataset.full&&this.src!==this.dataset.full){this.src=this.dataset.full}" alt="" loading="lazy">' + (ph.source""",
"""function tile(ph){ var sh = ph.shot_key ? shotName(ph.shot_key) : '', tb = takerOf(ph);
  return '<button class="ph' + selCls(ph.id) + '" data-ph="' + esc(ph.id) + '"' + selAttr(ph.id) + ' aria-label="' + esc('Photo' + (sh ? ': ' + sh : '') + ', ' + (tb ? 'taken by ' + tb : whoOf(ph)) + ', ' + fmtTime(ph.taken_at || ph.created_at) + qAria(ph)) + '"><img src="' + esc(ph._thumb || ph._src) + '" data-full="' + esc(ph._src) + '" onerror="if(this.dataset.full&&this.src!==this.dataset.full){this.src=this.dataset.full}" alt="" loading="lazy">' + takerAv(ph, tb) + (ph.source""")
OLD_LABEL = "perch 27b · the client's circle shows their salesperson; To OK shows a job once · 2026-12-06"
NEW_LABEL = "perch 27c · who took it, a circle on every photo · 2026-12-06"
s = sub(s, OLD_LABEL, NEW_LABEL)
open(P, 'w', encoding='utf8', newline='').write(s)

g = open(G, encoding='utf8', newline='').read()
g = sub(g, 'b0.build === "' + OLD_LABEL + '"', 'b0.build === "' + NEW_LABEL + '"')
g = sub(g, """  const reports = [{ project_id: 'f6'""", """  /* perch 27c: one of a1's photos taken by a crew member with no team photo, one with no known taker */
  if (window.__who27c) { Object.assign(photos.find(x => x.id === 'p1'), { created_by: 'crew@cardinal.test', taken_by: null }); Object.assign(photos.find(x => x.id === 'p2'), { created_by: null, taken_by: null }); }
  const reports = [{ project_id: 'f6'""")
g = sub(g, """
ok(errs.length === 0, 'no page errors'""", """
/* ==== perch 27c (6 Dec 2026): who took it, a circle on every photo (Theo: "Can you add the circle for salesperson like company cam") ==== */
const TB27C = () => { const r = {}; ['p0', 'p1', 'p2'].forEach(id => { const t = document.querySelector('#gal .ph[data-ph="' + id + '"]'); if (!t) { r[id] = null; return; }
  const c = t.querySelector('.tby'), im = c ? c.querySelector('img') : null, cs = c ? getComputedStyle(c) : null, a = c ? c.getBoundingClientRect() : null, b = t.getBoundingClientRect(), e = t.querySelector('em');
  r[id] = { chip: !!c, img: !!im, src: im ? (im.getAttribute('src') || '').slice(0, 5) : '', txt: c ? c.textContent.trim() : '', hid: c ? c.getAttribute('aria-hidden') : null, pe: cs ? cs.pointerEvents : '',
    w: a ? Math.round(a.width) : 0, l: a ? Math.round(a.left - b.left) : -1, bt: a ? Math.round(b.bottom - a.bottom) : -1, fs: cs ? parseFloat(cs.fontSize) : 0, label: t.getAttribute('aria-label') || '', emGap: e && a ? Math.round(e.getBoundingClientRect().left - a.right) : null }; });
  const p1 = document.querySelector('#gal .ph[data-ph="p1"]'); if (p1) { p1.scrollIntoView({ block: 'center' }); const b = p1.getBoundingClientRect(), at = document.elementFromPoint(b.left + 20, b.bottom - 20); r.tap = !!at && !!at.closest('.ph[data-ph="p1"]') && !at.closest('.tby'); }
  return r; };
const SC27C = () => { const p = document.getElementById('pick'); return p ? { chips: p.querySelectorAll('.tby').length, imgs: p.querySelectorAll('img').length } : null; };
const CHK27C = (o, where) => { const r = o.t || {}, a = r.p0 || {}, b = r.p1 || {}, c = r.p2 || {}, sc = o.sc || {};
  ok(a.chip && a.img && a.src === 'blob:' && a.txt === '' && /, taken by Robin Sample, /.test(a.label) && a.emGap !== null && a.emGap >= 0, 'perch 27c: ' + where + ' a photo taken by a team member with a team photo carries that photo in a circle at its bottom left (the tile says "taken by Robin Sample"; "From phone" sits beside it, not under it)', a);
  ok(b.chip && !b.img && b.txt === 'CT' && /, taken by Casey Testcrew, /.test(b.label), 'perch 27c: ' + where + ' a photo taken by a team member with no team photo carries their initials (CT)', b);
  ok(r.p2 && !c.chip && !/taken by/.test(c.label), 'perch 27c: ' + where + ' a photo with no known taker carries no circle', c);
  ok([a, b].every(x => x.hid === 'true' && x.pe === 'none' && x.w >= 28 && x.w <= 32 && x.l >= 6 && x.l <= 10 && x.bt >= 6 && x.bt <= 10 && x.fs >= 11) && r.tap === true, 'perch 27c: ' + where + ' the circle is about 30px, 8px from the bottom-left corner, hidden from screen readers (the tile says it), text 11px or more, and a tap on it reaches the photo (pointer-events none)', { p0: a, p1: b, tap: r.tap });
  ok(sc.imgs > 0 && sc.chips === 0, 'perch 27c: ' + where + ' Show a customer carries no taker circles (photos only)', sc); };
await RUN21('perch 27c 390', { __rep27: 1, __who27c: 1 }, [SEED13], async (pg, o) => {
  await OPEN19(pg, 'a1'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p0"] .tby img'), null, 4000); await pg.waitForTimeout(250);
  o.t = await EV15(pg, TB27C); await EV15(pg, () => { const t = document.querySelector('#gal .ph[data-ph="p0"]'); if (t) t.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); }); await pg.waitForTimeout(150); await SHOT27(pg, 'p27c-390-photos.png');
  await EV15(pg, () => window.scrollTo(0, 0)); await pg.click('#showBtn'); await WAITF(pg, () => document.querySelectorAll('#pick .scrow img').length > 0, null, 5000); o.sc = await EV15(pg, SC27C);
}, PHONE19);
CHK27C(LD['perch 27c 390'] || {}, 'on a phone (390), a client\\'s photos:');
await RUN21('perch 27c 1920', { __rep27: 1, __who27c: 1 }, [SEED13], async (pg, o) => {
  await pg.goto(P19 + '?wide'); await READY19(pg); await DESKOPEN16(pg, 'a1'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p0"] .tby img'), null, 4000); await pg.waitForTimeout(250);
  o.t = await EV15(pg, TB27C); await EV15(pg, () => { const t = document.querySelector('#gal .ph[data-ph="p0"]'); if (t) t.scrollIntoView({ block: 'center' }); }); await pg.waitForTimeout(150); await SHOT27(pg, 'p27c-1920-photos.png');
  await pg.click('#dinfo2 #showBtn'); await WAITF(pg, () => document.querySelectorAll('#pick .scrow img').length > 0, null, 5000); o.sc = await EV15(pg, SC27C);
}, { vp: { width: 1920, height: 1080 } });
CHK27C(LD['perch 27c 1920'] || {}, 'at a computer (1920), a client\\'s photos:');

ok(errs.length === 0, 'no page errors'""")
open(G, 'w', encoding='utf8', newline='').write(g)

lg = open(L, encoding='utf8', newline='').read()
lg = sub(lg, "gate_perch1 800/800; patch_perch27b.py.\n", "gate_perch1 800/800; patch_perch27b.py.\n" +
  "- 2026-12-06 · perch 27c · who took it, a circle on every photo (branch claude/perch-27, not published). Theo, with a CompanyCam Photos screenshot: \"Can you add the circle for salesperson like company cam\". CompanyCam's chip is the photographer, so each staff photo tile (tile(): a client's photo grid at phone and computer widths, the waiting-to-send grid; hidden on the 58px shot-row thumbnails) carries a 30px white circle 8px from its bottom-left corner: the taker's team photo (picUrl, perch 27b) when the name is theirs (whoOf = staffName(created_by)), else the initials of whoOf; a photo with no created_by and no taken_by has none. aria-hidden; the tile's label says \"taken by <name>\". pointer-events:none, so taps and selection reach the tile; it fades on hover at a computer, where the hover line names the taker; \"From phone\" moves right of it. Show a customer, client links and shared images do not use tile(), and nothing is drawn into a photo. Recents rows are unchanged. Gate: ten new checks at 390x844 and 1920x1080 (photo chip, initials chip, no chip, size/place/pointer-events/tap, Show a customer has none). gate_perch1 " + GATE_N + "; patch_perch27c.py.\n")
open(L, 'w', encoding='utf8', newline='').write(lg)
print('perch 27c patched')
