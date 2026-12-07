"""perch 27b, on top of perch 27 (24c005a): (1) each salesperson photo becomes ONE short blob: URL, so a card carries a
short reference instead of the ~40 KB photo text (the perch 27 verifier: ~7 MB of HTML per redraw with 200 cards);
(2) To OK's past list shows one card per address + trade + install month (Theo 6 Dec, "2": two crew bills for one
job stay two records; the list shows the job once). Exact-match edits. Usage: python patch_perch27b.py [base_dir]"""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
P = os.path.join(base, 'perch', 'index.html')
G = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'scripts', 'gate_perch1.mjs')

def sub(s, old, new, n=1):
    c = s.count(old)
    assert c == n, (old[:80], c)
    return s.replace(old, new)

s = open(P, encoding='utf8', newline='').read()
s = sub(s, """function repAv(p){ var em = repOf(p), n = staffName(em), pic = String(STAFFPIC[em] || ''), lab = n ? 'Salesperson: ' + n : 'No salesperson';
  return '<span class="av" role="img" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' + (!n ? '—' : pic.indexOf('data:image/') === 0 ? '<img src="' + esc(pic) + '" alt="">' : esc(initials(n))) + '</span>'; }""",
"""/* perch 27b: one short blob: URL per photo, made the first time it is drawn, so a card holds a reference rather than
   the photo's text; a photo that will not decode shows the initials */
var PICURL = {};
function picUrl(em){ var d = String(STAFFPIC[em] || ''), c = PICURL[em]; if(d.indexOf('data:image/') !== 0) return ''; if(c && c.d === d) return c.u;
  try{ var i = d.indexOf(';base64,'), b = atob(d.slice(i + 8)), a = new Uint8Array(b.length); if(i < 0) return ''; for(var k = 0; k < b.length; k++) a[k] = b.charCodeAt(k);
    var u = URL.createObjectURL(new Blob([a], { type: d.slice(5, i) })); PICURL[em] = { d: d, u: u }; return u; }catch(e){ return ''; } }
function repAv(p){ var em = repOf(p), n = staffName(em), pic = n ? picUrl(em) : '', lab = n ? 'Salesperson: ' + n : 'No salesperson';
  return '<span class="av" role="img" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' + (!n ? '—' : pic ? '<img src="' + esc(pic) + '" alt="">' : esc(initials(n))) + '</span>'; }""")
s = sub(s, """function okPastRows(){ return (S.past || []).filter(function(r){ return !pastAfter(r); }); }""",
"""/* perch 27b (Theo 6 Dec, "2"): two crew bills for one job are two past-job records (each keeps its own pay line); the
   list shows that job once - one card per address, trade and install month */
function okPastRows(){ var seen = {}; return (S.past || []).filter(function(r){ if(pastAfter(r)) return false;
  var k = [String(r.street || '').toLowerCase().replace(/[^a-z0-9]/g, ''), String(r.city || '').toLowerCase(), r.trade || '', String(r.install_date || '').slice(0, 7)].join('|');
  if(!String(r.street || '').trim()) return true; if(seen[k]) return false; seen[k] = 1; return true; }); }""")
s = sub(s, "perch 27 · the client's circle shows their salesperson · 2026-12-06", "perch 27b · the client's circle shows their salesperson; To OK shows a job once · 2026-12-06")
open(P, 'w', encoding='utf8', newline='').write(s)

g = open(G, encoding='utf8', newline='').read()
g = sub(g, "b0.build === \"perch 27 · the client's circle shows their salesperson · 2026-12-06\"", "b0.build === \"perch 27b · the client's circle shows their salesperson; To OK shows a job once · 2026-12-06\"")
g = sub(g, "ok(a.img && a.src.indexOf('data:image/gif') === 0 && a.alt === ''", "ok(a.img && a.src.indexOf('blob:') === 0 && a.alt === ''")
g = sub(g, "'perch 27: ' + where + ' a client whose salesperson has a photo in the team list shows that photo, filling the circle (\"Salesperson: Robin Sample\")'",
       "'perch 27: ' + where + ' a client whose salesperson has a photo in the team list shows that photo (one short blob: link, perch 27b), filling the circle (\"Salesperson: Robin Sample\")'")
g = sub(g, "ok(!d.img && d.txt === '—' && d.label === 'No salesperson' && e.img && !e.onerr && !r.__xss && e.label === 'Salesperson: Quinn Sample',",
       "ok(!d.img && d.txt === '—' && d.label === 'No salesperson' && !e.onerr && !r.__xss && e.label === 'Salesperson: Quinn Sample',")
g = sub(g, "CHK27((LD['perch 27 1920'] || {}).av || {}, 'at a computer (1920), the Clients table:');\n",
"""CHK27((LD['perch 27 1920'] || {}).av || {}, 'at a computer (1920), the Clients table:');
{ /* perch 27b: To OK's past list - two records for one job (same street, city, trade, month) show once; another month, trade or street still shows */
  const OK27 = (await (async () => { const o = {}; await RUN21('perch 27b took', {}, [], async (pg, q) => {
    await pg.goto(P19); await READY19(pg);
    q.r = await EV15(pg, () => { const P = window.Perch; if (!P || !P.state) return null; const S = P.state;
      const keep = S.past; S.past = [
        { id: 'x1', street: '9 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x2', street: '9 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x3', street: '9 Test Row Rd', city: 'Testville', trade: 'roof', install_date: '2026-11-01', photos: [] },
        { id: 'x4', street: '9 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-06-01', photos: [] },
        { id: 'x5', street: '11 Test Row Rd', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x6', street: '', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] },
        { id: 'x7', street: '', city: 'Testville', trade: 'gutters', install_date: '2026-11-01', photos: [] }];
      let ids = null; try { ids = (typeof okPastRows === 'function' ? okPastRows() : []).map(r => r.id).join(','); } catch (e) { ids = 'ERR ' + e; }
      S.past = keep; return ids; });
  }, PHONE19); return (LD['perch 27b took'] || {}).r; })());
  ok(OK27 === 'x1,x3,x4,x5,x6,x7', 'perch 27b: To OK shows one card per address, trade and install month (two bills for one job show once; another trade, month or address still shows; rows with no street are never merged)', OK27); }
""")
open(G, 'w', encoding='utf8', newline='').write(g)
print('perch 27b patched')
