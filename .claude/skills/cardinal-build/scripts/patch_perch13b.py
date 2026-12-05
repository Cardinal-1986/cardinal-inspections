import io
# perch 13, second part: what the first screenshots showed (4 Dec 2026).
#  - Past jobs on a phone: the Colour chip sat past Windows, off the right edge, so a colour filter could be on and
#    nobody could see it. It now leads the chip row.
#  - A past job's photo strip snapped its first photo hard against the screen edge (scroll-snap ignored the padding).
#  - Before and after: a round handle on the line, as in the deck, and the colour and where it came from underneath.
#  - Show a customer on a phone: the Compare button squeezed the street to "12 Sample ..."; on a phone it is now a
#    round 48px button with the same spoken name.
#  - The map: a roof with no colour on record also gets a dashed ring, so it is not read as a grey shingle.
#  - Bigger colour swatches in the colour sheets and on the client's roof-colour line; To OK drops a "0" badge.
#  - Gate: the map check no longer inherits the house location the phone checks saved, plus checks for the above.
# Run from the worktree root: python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch13b.py
NBSP, CR = chr(0xA0), chr(13)
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)

IDX = 'perch/index.html'
s = load(IDX)
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)

sub("""    '<div class="chips" role="group" aria-label="Which past jobs">' + chip('all', 'All') + chip('roof', 'Roof') + chip('siding', 'Siding') + chip('gutters', 'Gutters') + chip('windows', 'Windows') +
      '<button class="chip" id="pcolChip" aria-haspopup="dialog" aria-pressed="' + (!!S.pcol) + '">' + (S.pcol ? '<i class="cdot" style="background:' + colourHexOf(S.pcol) + '"></i>' + esc(colourLabel(S.pcol)) : 'Colour') + ICON.down + '</button></div>' +""",
"""    '<div class="chips" role="group" aria-label="Which past jobs">' +
      /* the Colour chip leads, so a phone always shows it and the colour picked */
      '<button class="chip" id="pcolChip" aria-haspopup="dialog" aria-pressed="' + (!!S.pcol) + '">' + (S.pcol ? '<i class="cdot" style="background:' + colourHexOf(S.pcol) + '"></i>' + esc(colourLabel(S.pcol)) : 'Colour') + ICON.down + '</button>' +
      chip('all', 'All') + chip('roof', 'Roof') + chip('siding', 'Siding') + chip('gutters', 'Gutters') + chip('windows', 'Windows') + '</div>' +""")

sub(".pstrip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:2px 16px 8px;scrollbar-width:none}",
    ".pstrip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 16px;margin:0 -16px;padding:2px 16px 8px;scrollbar-width:none}")

sub("function openCompare(b, a, opener){", "function openCompare(b, a, opener, r){")
sub("""'<span class="cmpline" id="cmpLine" style="left:50%"></span><span class="cmpl l">'""",
    """'<span class="cmpline" id="cmpLine" style="left:50%"></span><span class="cmpknob" id="cmpKnob" style="left:50%" aria-hidden="true">' + ICON.cmp + '</span><span class="cmpl l">'""")
sub("""    '<div class="cmpctl"><input type="range" id="cmpR\"""",
    """    (r && colourName(r) ? '<p class="cmpcap"><i class="cdot" style="background:' + (pastHex(r) || NOHEX) + '"></i><b>' + esc(colourName(r)) + '</b>' + (srcWord(r.colour_source) ? '<span>' + esc(capFirst(srcWord(r.colour_source))) + '</span>' : '') + '</p>' : '') +
    '<div class="cmpctl"><input type="range" id="cmpR\"""")
sub("document.getElementById('cmpLine').style.left = v + '%';",
    "document.getElementById('cmpLine').style.left = v + '%'; document.getElementById('cmpKnob').style.left = v + '%';")
sub("openCompare(pr.b, pr.a, t); });", "openCompare(pr.b, pr.a, t, r); });")

sub("ICON.cmp + 'Compare</button>'", "ICON.cmp + '<span class=\"sclabel\">Compare</span></button>'")

sub("L.circleMarker(ll, { radius: 9, color: '#1E2328', weight: 1.5, fillColor: pastHex(r) || NOHEX, fillOpacity: 1, interactive: false }).addTo(map);",
    "L.circleMarker(ll, { radius: 9, color: '#1E2328', weight: 1.5, dashArray: pastHex(r) ? null : '3 2', fillColor: pastHex(r) || NOHEX, fillOpacity: 1, interactive: false }).addTo(map);")
sub("""'<span><i class="cd" style="background:' + NOHEX + '"></i>Colour not on record</span>'""",
    """'<span><i class="cd none" style="background:' + NOHEX + '"></i>Colour not on record</span>'""")

sub("""'<section aria-label="Needs a finished photo"><h2 class="okh">Needs a finished photo <span>' + need.length + '</span></h2>' +""",
    """'<section aria-label="Needs a finished photo"><h2 class="okh">Needs a finished photo' + (need.length ? ' <span>' + need.length + '</span>' : '') + '</h2>' +""")

sub(".mapcard i.cd,.mapleg i.cd{box-shadow:inset 0 0 0 1px rgba(30,35,40,.28)}\n",
    ".mapcard i.cd,.mapleg i.cd{box-shadow:inset 0 0 0 1px rgba(30,35,40,.28)}\n"
    ".mapleg i.cd.none{box-sizing:border-box;box-shadow:none;border:1.5px dashed #1E2328}\n"
    ".pick .opt .cdot{width:16px;height:16px}\n"
    ".pcolr .cdot{width:22px;height:22px;border-radius:7px}\n"
    ".cmpknob{position:absolute;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:#fff;color:#111417;display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.5);pointer-events:none}\n"
    ".cmpknob svg{width:20px;height:20px}\n"
    ".cmpcap{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 10px;margin:0;padding:10px 18px 0;color:#fff;font-size:14.5px}\n"
    ".cmpcap .cdot{width:16px;height:16px;box-shadow:0 0 0 1.5px rgba(255,255,255,.6)}\n"
    ".cmpcap span{color:#B8BEC4;font-size:13.5px}\n"
    "@media (max-width:599px){\n"
    "  .sccmp{width:48px;padding:0;justify-content:center;border-radius:50%}\n"
    "  .sccmp .sclabel{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}\n"
    "}\n")

assert NBSP not in s and CR not in s
save(IDX, s)

GATE = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(GATE)
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:100]); g = g.replace(a, b)

gsub("'a past job with no finished photo shows a colour-tinted tile instead of a photo', l0.tint);\n",
     "'a past job with no finished photo shows a colour-tinted tile instead of a photo', l0.tint);\n"
     "  ok(await pg.evaluate(() => { const c = document.getElementById('pcolChip'), r = c.getBoundingClientRect(); return c.parentElement.firstElementChild === c && r.left >= 0 && r.right <= innerWidth; }), 'the Colour chip leads the row, so a phone always shows it (and the colour picked)');\n")
gsub("srcs: [...document.querySelectorAll('#cmp img')].map(i => i.getAttribute('src').split('#')[1]).join('|') }));",
     "srcs: [...document.querySelectorAll('#cmp img')].map(i => i.getAttribute('src').split('#')[1]).join('|'), cap: ((document.querySelector('#cmp .cmpcap') || {}).textContent || ''), knob: !!document.querySelector('#cmp #cmpKnob') }));")
gsub("'the arrow keys move the line; Esc closes it and goes back to the button', { k1, k2, fl2 });\n",
     "'the arrow keys move the line; Esc closes it and goes back to the button', { k1, k2, fl2 });\n"
     "  ok(k0.cap === 'Estate GrayFrom the supplier order' && k0.knob, 'under the photos it names the colour and where the colour came from, and a round handle sits on the line', k0);\n")
gsub("'each row has a 48px Directions button to the roof, and Compare only where a before and after are cleared for customers', q1);\n",
     "'each row has a 48px Directions button to the roof, and Compare only where a before and after are cleared for customers', q1);\n"
     "  const q1b = await pg.evaluate(() => { const b = document.querySelector('#pick [data-cmp]'), r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), name: b.getAttribute('aria-label'), cut: [...document.querySelectorAll('#pick .scmid b')].filter(x => x.scrollWidth > x.clientWidth).map(x => x.textContent) }; });\n"
     "  ok(q1b.w >= 48 && q1b.w <= 52 && q1b.h >= 48 && /^Compare before and after/.test(q1b.name) && q1b.cut.length === 0, 'on a phone Compare is a round 48px button with a spoken name, so no street is cut short', q1b);\n")
gsub("try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13 map: ' + String(e)));",
     "try { const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('p13 map: ' + String(e)));\n"
     "  /* the phone checks saved a1's house location in this browser; the map counts below assume the map test's own points */\n"
     "  await pg.addInitScript(() => { try { localStorage.removeItem('geo:1 Alder Way, Dayton, OH'); } catch (e) {} });")
gsub("'each pin takes taps on a clear 44px circle; the legend lists the colours and Colour not on record; a roof with no location is counted in words', d0);\n",
     "'each pin takes taps on a clear 44px circle; the legend lists the colours and Colour not on record; a roof with no location is counted in words', d0);\n"
     "  ok(await pg.evaluate(() => { const v = window.__L.markers.filter(m => m.o.radius === 9); return v.length === 6 && v.every(m => (m.o.fillColor === '#9AA0A6') === !!m.o.dashArray) && !!document.querySelector('#mapleg i.cd.none'); }), 'a roof with no colour on record also gets a dashed ring (on the map and in the legend), so it is not read as a grey shingle');\n")

assert NBSP not in g and CR not in g
save(GATE, g)
print('patched', IDX, len(s), 'chars;', GATE, len(g), 'chars')
