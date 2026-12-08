"""1546: the Wincore window agreement under + New contract, its master in Company Documents, and the measure-sheet
counts for Wincore. Exact-match edits, each asserted once. LF kept.
The face is transcribed from pages 1-2 of docs/Cardinal_Wincore_Window_Contract.pdf (built by
build_wincore_master.py from the ProVia master); its Terms and both notices are NOT retyped here."""
import io, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..', '..', 'index.html')
s = io.open(P, encoding='utf-8', newline='').read()
assert '\r\n' not in s


def sub(t, a, b):
    assert t.count(a) == 1, (t.count(a), a[:100])
    return t.replace(a, b)


def nw(x):
    return '<span style="white-space:nowrap;"><span class="cbx">&#9744;</span> ' + x + '</span>'


def row(items, sep=' &nbsp; '):
    return sep.join(nw(i) for i in items)


NOTE = lambda t: '<span style="font-size:9pt;color:#666;">' + t + '</span>'

# 1. the menu
s = sub(s, '            <button class="estopt" data-ctpl="provia">ProVia window agreement</button>\n',
        '            <button class="estopt" data-ctpl="provia">ProVia window agreement</button>\n'
        '            <button class="estopt" data-ctpl="wincore">Wincore window agreement</button>\n')

# 2. the comment and the counts
s = sub(s, "/* 1515: the two window agreements. Both bodies are transcribed",
        "/* 1546: a third, Wincore, from docs/Cardinal_Wincore_Window_Contract.pdf, made the same way (pages 3-6 there).\n"
        "   1515: the two window agreements. Both bodies are transcribed")
s = sub(s, "    'Slider (3-lite)':'Slider (3-Lite)', 'Picture':'Picture / Fixed', 'Bay':'Bay', 'Bow':'Bow', 'Hopper':'Hopper', 'Garden':'Garden', 'Shape':'Specialty / Shapes' }\n};",
        "    'Slider (3-lite)':'Slider (3-Lite)', 'Picture':'Picture / Fixed', 'Bay':'Bay', 'Bow':'Bow', 'Hopper':'Hopper', 'Garden':'Garden', 'Shape':'Specialty / Shapes' },\n"
        "  /* 1546: the 5400 Series rows. Wincore lists no 3-lite slider, hopper or garden window in the 5400 Series,\n"
        "     so those stay off the form and are listed for staff to add by hand */\n"
        "  wincore: { 'Double-hung':'Double-Hung', 'Single-hung':'Single-Hung', 'Casement':'Casement', 'Awning':'Awning', 'Slider (2-lite)':'Double Slider',\n"
        "    'Picture':'Picture', 'Bay':'Bay', 'Bow':'Bow', 'Shape':'Geometric / Shapes' }\n};")

# 3. the agreement itself, transcribed from the master's pages 1-2
PV_END = "var WINDOW_PROVIA_AGREEMENT = buildEstimate('PROVIA WINDOW CONSTRUCTION <span>AGREEMENT</span>', WINDOW_PROVIA_AGREEMENT_BODY, WINDOW_PROVIA_AGREEMENT_TERMS);\n"
i0 = s.index('var WINDOW_PROVIA_AGREEMENT_BODY = `')
i1 = s.index(PV_END)
pv = s[i0:i1]
# the generic half of the face (Project Terms to the signatures) is the ProVia face's own, word for word
g0 = pv.index('<h2 class="sec">Project Terms</h2>')
generic = pv[g0:]
for a, b in [('data-group="wphoa"', 'data-group="wwhoa"'),
             ('&#8594; ProVia Window Construction Agreement (Master)', '&#8594; Wincore Window Construction Agreement (Master)')]:
    assert generic.count(a) >= 1, a
    generic = generic.replace(a, b)
assert 'ProVia' not in generic and 'wp' not in generic.replace('wwhoa', ''), 'a ProVia leftover in the generic half'
cust = pv[pv.index('<h2 class="sec">Customer Information</h2>'):pv.index('<h2 class="sec">Options &amp; Upgrades')]

body = ("var WINDOW_WINCORE_AGREEMENT_TERMS = `<li><b>The Terms and Conditions and both Notice of Cancellation copies are the printed master.</b> They are reproduced verbatim in <b>&#9776; Menu &#8594; Company Documents &#8594; Windows &#8594; Wincore Window Construction Agreement (Master)</b> and are deliberately not retyped here &#8212; the cancellation notice is statutory text under ORC 1345.23.</li>\\n<li>This Agreement, the accompanying Terms and Conditions, and any specification sheet(s) together form the entire agreement between Buyer and Contractor.</li>`;\n"
        "var WINDOW_WINCORE_AGREEMENT_BODY = `\n" + cust +
        '<h2 class="sec">Options &amp; Upgrades &#8212; Wincore&#174; Windows</h2>\n'
        '<p class="items-hint no-print">Tap a box to check it &#8212; it prints checked.</p>\n'
        '<table class="meta">\n'
        '<tr><td class="k">Replacement</td><td><span style="white-space:nowrap;"><span class="cbx" data-group="wwrep">&#9744;</span> <b>Yes</b></span> &nbsp;&nbsp; <span style="white-space:nowrap;"><span class="cbx" data-group="wwrep">&#9744;</span> <b>No</b></span></td></tr>\n'
        '<tr><td class="k">New construction</td><td><span style="white-space:nowrap;"><span class="cbx" data-group="wwnew">&#9744;</span> <b>Yes</b></span> &nbsp;&nbsp; <span style="white-space:nowrap;"><span class="cbx" data-group="wwnew">&#9744;</span> <b>No</b></span></td></tr>\n'
        '</table>\n'
        '<table class="meta">\n'
        '<tr><td class="k">Wincore window series</td><td><span class="cbx">&#9744;</span> <b>5400 Series</b> &#8212; Designed for remodeling applications. Replacement frame (no nailing fin), contoured exterior frame; frame and sash welded at the corners; chambered vinyl profiles; 3-1/4&quot; jamb.</td></tr>\n'
        '</table>\n'
        '<table class="meta">\n'
        '<tr><td class="k">Vinyl color (interior / exterior)</td><td>' + row(['White', 'Tan', 'Clay']) + '<br>' + NOTE('White vinyl is standard; Tan and Clay vinyl are options.') + '</td></tr>\n'
        '<tr><td class="k">Exterior laminate colors (optional)</td><td>' + row(['Brown', 'Bronze', 'Black']) + '<br>' + NOTE('Chips are approximate. Confirm on Wincore samples. Not all interior finishes are available with all exterior finishes; Wincore&#39;s limitations apply.') + '</td></tr>\n'
        '</table>\n'
        '\n'
        '<h2 class="sec">Window Styles &amp; Quantities</h2>\n'
        '<table class="items">\n'
        '  <thead><tr><th>Style</th><th class="price">Qty</th><th>Style</th><th class="price">Qty</th></tr></thead>\n'
        '  <tbody>\n'
        '    <tr><td>Double-Hung</td><td class="price"><span class="ph">[qty]</span></td><td>Single-Hung</td><td class="price"><span class="ph">[qty]</span></td></tr>\n'
        '    <tr><td>Casement</td><td class="price"><span class="ph">[qty]</span></td><td>Awning</td><td class="price"><span class="ph">[qty]</span></td></tr>\n'
        '    <tr><td>Double Slider</td><td class="price"><span class="ph">[qty]</span></td><td>Picture</td><td class="price"><span class="ph">[qty]</span></td></tr>\n'
        '    <tr><td>Bay</td><td class="price"><span class="ph">[qty]</span></td><td>Bow</td><td class="price"><span class="ph">[qty]</span></td></tr>\n'
        '    <tr><td>Geometric / Shapes</td><td class="price"><span class="ph">[qty]</span></td><td></td><td></td></tr>\n'
        '  </tbody>\n'
        '</table>\n'
        '<p class="items-hint">Bay: 3-lite. Bow: 3, 4 or 5 lites. Geometric shapes are custom-sized.</p>\n'
        '<!--wcount-->\n'
        '\n'
        '<h2 class="sec">Wincore Glass (3/4&quot; dual-pane insulating glass unit)</h2>\n'
        '<table class="meta">\n'
        '<tr><td class="k">Glass</td><td><span class="cbx">&#9744;</span> <b>Low E / Argon</b> &#8212; Listed as standard on Wincore&#39;s 5400 spec tables.<br>'
        '<span class="cbx">&#9744;</span> <b>Double Strength</b> &#8212; Optional (geometric and casement units list it as standard).<br>'
        '<span class="cbx">&#9744;</span> <b>Tempered</b> &#8212; Optional safety glass.<br>'
        'Casement / Awning only: ' + row(['Double Low E', 'Triple Glazed', 'Laminated']) + '</td></tr>\n'
        '<tr><td class="k">Privacy glass</td><td>' + row(['Obscure', 'Rain Glass', 'Tinted Bronze', 'Tinted Grey']) + '<br>' + NOTE('Options vary by window style. Confirm every selection on Wincore&#39;s current order sheet.') + '</td></tr>\n'
        '</table>\n'
        '\n'
        '<h2 class="sec">Grid Patterns &amp; Construction</h2>\n'
        '<table class="meta">\n'
        '<tr><td class="k">Pattern</td><td>' + row(['Colonial', 'Prairie', 'Perimeter']) + '<br>Geometric (half round / eyebrow): ' + row(['Starburst', 'Sunburst', 'Sunray', 'Sun Starburst']) + '</td></tr>\n'
        '<tr><td class="k">Grid type</td><td><span style="white-space:nowrap;"><span class="cbx" data-group="wwgt">&#9744;</span> Internal (between the glass, contoured)</span> &nbsp; <span style="white-space:nowrap;"><span class="cbx" data-group="wwgt">&#9744;</span> Simulated Divided Lite (SDL), Casement / Awning only</span></td></tr>\n'
        '<tr><td class="k">Grid color</td><td>' + row(['White', 'Tan', 'Clay', 'Brass']) + '</td></tr>\n'
        '</table>\n'
        '\n'
        '<h2 class="sec">Screens &amp; Hardware</h2>\n'
        '<table class="meta">\n'
        '<tr><td class="k">Screen</td><td>' + row(['Half fiberglass', 'Full fiberglass', 'Full aluminum', 'Half aluminum']) + '</td></tr>\n'
        '<tr><td class="k">Lock / handle color</td><td>' + row(['White', 'Tan', 'Clay']) + '<br>' + NOTE('Screens and options vary by window style.') + '</td></tr>\n'
        '</table>\n'
        '\n' + generic +
        "var WINDOW_WINCORE_AGREEMENT = buildEstimate('WINCORE WINDOW CONSTRUCTION <span>AGREEMENT</span>', WINDOW_WINCORE_AGREEMENT_BODY, WINDOW_WINCORE_AGREEMENT_TERMS);\n")
assert body.count('`') == 4, body.count('`')
s = sub(s, PV_END, PV_END + body)

# 4. Company Documents
s = sub(s, "    note:'ProVia line, color, glass and grid selectors, T&amp;C, and both 3-Day Notice copies &#8212; Dec 2026' },\n",
        "    note:'ProVia line, color, glass and grid selectors, T&amp;C, and both 3-Day Notice copies &#8212; Dec 2026' },\n"
        "  /* 1546: the Wincore twin. Pages 4-6 are the ProVia master's own pages, unchanged; page 3 differs only in the\n"
        "     lines that named ProVia (scope, manufacturer warranty, order-with, lead time left blank for Theo) */\n"
        "  { trade:'Windows', name:'Wincore Window Construction Agreement (Master)', file:'docs/Cardinal_Wincore_Window_Contract.pdf',\n"
        "    note:'Wincore 5400 Series color, glass, grid and screen selectors, T&amp;C, and both 3-Day Notice copies &#8212; Dec 2026' },\n")

# 5. + New contract and the estimate-to-agreement picker
s = sub(s, "  provia:  { label:'ProVia Window', tpl:function(pr){ return fillWindowCounts(WINDOW_PROVIA_AGREEMENT, pr, 'provia'); } }\n};",
        "  provia:  { label:'ProVia Window', tpl:function(pr){ return fillWindowCounts(WINDOW_PROVIA_AGREEMENT, pr, 'provia'); } },\n"
        "  wincore: { label:'Wincore Window', tpl:function(pr){ return fillWindowCounts(WINDOW_WINCORE_AGREEMENT, pr, 'wincore'); } }   /* 1546 */\n};")
s = sub(s, "             { id:'provia', label:'ProVia Window Construction Agreement' },\n",
        "             { id:'provia', label:'ProVia Window Construction Agreement' },\n"
        "             { id:'wincore', label:'Wincore Window Construction Agreement' },\n")

# 6. stamp and what's new
s = sub(s, 'v2026-12-08 build 1544<', 'v2026-12-08 build 1546<')
s = sub(s, "  { b: 1544, d:'2026-12-08', t:'The window measure sheet: Wincore, a 3rd floor, and what is there now',",
        "  { b: 1546, d:'2026-12-08', t:'Wincore window agreement', s:'On a client\\u2019s job, <b>+ New contract</b> now offers a <b>Wincore window agreement</b> beside the Andersen and ProVia ones, for the Wincore 5400 Series: vinyl and laminate colors, glass, grids, screens and hardware, filled in with the client\\u2019s name and address. When the job\\u2019s window measure sheet is filled in, the style counts fill from it the same way as the other two. The printed master is under <b>Company Documents \\u2192 Windows \\u2192 Wincore Window Construction Agreement</b>, and the buyer\\u2019s copy links to its Terms and both cancellation notices.' },\n"
        "  { b: 1544, d:'2026-12-08', t:'The window measure sheet: Wincore, a 3rd floor, and what is there now',")
io.open(P, 'w', encoding='utf-8', newline='\n').write(s)
print('ok', P)
