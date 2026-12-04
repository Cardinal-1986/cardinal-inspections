#!/usr/bin/env python3
"""Build 1515: the Andersen and ProVia window agreements under + New contract.

Both bodies are transcribed from the faces (pages 1-2) of the shipped print masters,
docs/Cardinal_Window_Contract.pdf and docs/Cardinal_ProVia_Window_Contract.pdf. The Terms and
Conditions and both Notice of Cancellation copies are NOT retyped: the agreement points at the
master, and api/share.js, api/clientsign.js and api/senddoc.js hand the buyer the master's own pages.

    python patch_1515.py            (run from the repo root)
"""
import io, sys

def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
def sub(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:80])
    return s.replace(a, b)

def cb(label, group=None):
    box = '<span class="cbx"' + (' data-group="%s"' % group if group else '') + '>&#9744;</span> ' + label
    # a box never parts from a short label at a line end
    return '<span style="white-space:nowrap;">' + box + '</span>' if len(label) < 44 else box
def cbs(labels, group=None, sep=' &nbsp; '):
    return sep.join(cb(l, group) for l in labels)
# one table per group, so a tall row can move to the next page without dragging the rest with it
def trow(k, v): return '<table class="meta">\n' + row(k, v) + '\n</table>\n'
def ph(x): return '<span class="ph">[' + x + ']</span>'
def row(k, v): return '<tr><td class="k">' + k + '</td><td>' + v + '</td></tr>'
def small(t): return '<span style="font-size:9pt;color:#666;">' + t + '</span>'
def styles(names):
    return ('<table class="items">\n  <thead><tr><th>Style</th><th class="price">Qty</th><th>Style</th><th class="price">Qty</th></tr></thead>\n  <tbody>\n' +
            '\n'.join('    <tr><td>%s</td><td class="price">%s</td><td>%s</td><td class="price">%s</td></tr>' % (names[i], ph('qty'), names[i + 1], ph('qty'))
                      for i in range(0, len(names), 2)) + '\n  </tbody>\n</table>\n<!--wcount-->')

CUSTOMER = '''
<h2 class="sec">Customer Information</h2>
<table class="meta">
<tr><td class="k">Date</td><td><span class="ph">[Date]</span></td></tr>
<tr><td class="k">Buyer</td><td><span class="ph">[BUYER]</span></td></tr>
<tr><td class="k">Co-buyer</td><td><span class="ph">[CO-BUYER]</span></td></tr>
<tr><td class="k">Email</td><td><span class="ph">[EMAIL]</span></td></tr>
<tr><td class="k">Phone</td><td><span class="ph">[PHONE NUMBER]</span></td></tr>
<tr><td class="k">Street</td><td><span class="ph">[STREET]</span></td></tr>
<tr><td class="k">City / State / ZIP</td><td><span class="ph">[CITY]</span> &nbsp; <span class="ph">[STATE]</span> &nbsp; <span class="ph">[ZIP]</span></td></tr>
</table>
'''

def tail(brand, pre):
    return '''
<h2 class="sec">Project Terms</h2>
<p style="font-size:10pt;">Buyer(s) acknowledges that the contractor is due all monies received from any
insurance company pursuant to an insurance claim &#8212; including overhead and profit, approved cost
increases, and approved supplement claims. &nbsp;&nbsp; Initials <span class="ph">[__]</span></p>
<p style="font-size:10.5pt;">HOA Approval Required: <span class="cbx" data-group="''' + pre + '''hoa">&#9744;</span> <b>Yes</b> &nbsp;&nbsp; <span class="cbx" data-group="''' + pre + '''hoa">&#9744;</span> <b>No</b><br>
Buyer is required to obtain authorization from the HOA and local authorities. Contractor shall not be
held liable for style and colors chosen if HOA authorization is not received. &nbsp;&nbsp;
Initials <span class="ph">[__]</span></p>
<table class="meta">
<tr><td class="k">Anticipated start date</td><td><span class="ph">[start date]</span></td></tr>
<tr><td class="k">Anticipated completion date</td><td><span class="ph">[completion date]</span></td></tr>
</table>
<p style="font-size:10.5pt;">The anticipated start date is <span class="ph">[n]</span> weeks from the date all HOA
permissions, permits, and other necessary contingencies are received. The anticipated completion date is
<span class="ph">[n]</span> weeks from the actual start date. Weather and other unforeseen factors may affect the
actual start date. &nbsp;&nbsp; Initials <span class="ph">[__]</span></p>

<h2 class="sec">Notes</h2>
<div class="descbox"><span class="ph">[notes]</span></div>

<h2 class="sec">Contract Price</h2>
<table class="items">
  <thead><tr><th>Payment</th><th>Due</th><th class="price">Amount</th></tr></thead>
  <tbody>
    <tr><td>Down payment</td><td>Upon signing this Agreement</td>
        <td class="price"><span class="ph">[0.00]</span></td></tr>
    <tr><td>Balance due on completion</td><td>Upon substantial completion</td>
        <td class="price"><span class="ph">[0.00]</span></td></tr>
  </tbody>
  <tfoot><tr><td colspan="2" style="text-align:right;font-weight:800;">CONTRACT PRICE</td>
    <td class="price" style="font-weight:800;" id="estTotal">
      <span class="ph" data-cprice="1">[0.00]</span></td></tr></tfoot>
</table>

<div class="avoid-break" style="break-inside:avoid;page-break-inside:avoid;">
<h2 class="sec">Right to Cancel</h2>
<p style="font-size:10pt;"><b>You, the buyer, may cancel this transaction at any time prior to
midnight of the third business day after the date of this transaction.</b> See the two attached
<i>Notice of Cancellation</i> copies for an explanation of that right. &nbsp;&nbsp; Initials <span class="ph">[__]</span></p>
<p style="font-size:9.5pt;color:#666;">The Terms and Conditions and both Notice of Cancellation
copies are the printed master &#8212; <b>&#9776; Menu &#8594; Company Documents &#8594; Windows
&#8594; ''' + brand + ''' Window Construction Agreement (Master)</b>. They are reproduced there verbatim and are not
retyped here.</p>

<table class="meta" style="margin-top:14px;">
<tr><td class="k">Buyer signature</td><td><span class="sigslot" data-sig="buyer"><span class="ph">[sign]</span></span> &nbsp;&nbsp; Date <span class="sigdate" data-sigdate="buyer"><span class="ph">[date]</span></span></td></tr>
<tr><td class="k">Co-buyer signature</td><td><span class="sigslot" data-sig="cobuyer"><span class="ph">[sign]</span></span> &nbsp;&nbsp; Date <span class="sigdate" data-sigdate="cobuyer"><span class="ph">[date]</span></span></td></tr>
<tr><td class="k">Contractor representative</td><td><span class="ph">[Rep name &amp; title]</span></td></tr>
<tr><td class="k">Contractor signature</td><td><span class="sigslot" data-sig="contractor"><span class="ph">[sign]</span></span> &nbsp;&nbsp; Date <span class="sigdate" data-sigdate="contractor"><span class="ph">[date]</span></span></td></tr>
</table>
</div>
'''

def head(title, pre):
    return ('\n<h2 class="sec">' + title + '</h2>\n<p class="items-hint no-print">Tap a box to check it &#8212; it prints checked.</p>\n<table class="meta">\n' +
            row('Replacement', cb('<b>Yes</b>', pre + 'rep') + ' &nbsp;&nbsp; ' + cb('<b>No</b>', pre + 'rep')) + '\n' +
            row('New construction', cb('<b>Yes</b>', pre + 'new') + ' &nbsp;&nbsp; ' + cb('<b>No</b>', pre + 'new')) + '\n</table>\n')

ANDERSEN = (CUSTOMER + head('Options &amp; Upgrades &#8212; Andersen Windows &amp; Doors', 'wa') +
    trow('Andersen series', '<br>'.join([
        cb('<b>100 Series</b> &#8212; Fibrex&#174; composite'), cb('<b>200 Series</b> &#8212; Wood / vinyl-clad'),
        cb('<b>400 Series</b> &#8212; Wood / vinyl-clad, most popular'), cb('<b>A-Series</b> &#8212; Architectural, Fibrex exterior'),
        cb('<b>E-Series</b> &#8212; Aluminum-clad wood, custom')])) +
    trow('Exterior color', cbs(['White', 'Sandtone', 'Canvas', 'Terratone', 'Cocoa Bean', 'Dark Bronze', 'Black', 'Forest Green', 'Red Rock', 'Prairie Grass']) +
        '<br>' + small('Availability varies by series. Specialty exterior colors may add 3&#8211;6 week lead time.')) +
    trow('Interior finish', cbs(['White', 'Sandtone', 'Canvas', 'Terratone', 'Dark Bronze', 'Black']) + '<br>' +
        cbs(['Pine (unfinished)', 'Primed (paint-ready)', 'Maple', 'Oak']) + '<br>' +
        small('Vinyl interiors (top row) available on 100/200/400 Series. Wood interiors (bottom row) on 400/A/E-Series. White Oak available on Tan or Clay exterior vinyl and all factory-applied colors.')) +
    '\n<h2 class="sec">Window Styles &amp; Quantities</h2>\n' +
    styles(['Double-Hung', 'Single-Hung', 'Casement', 'Awning', 'Gliding (2-Lite)', 'Gliding (3-Lite)', 'Picture / Fixed', 'Picture-Casement', 'Bay', 'Bow', 'Specialty / Architectural', 'Hopper']) +
    '\n\n<h2 class="sec">Andersen High-Performance Low-E4&#174; Glass Packages</h2>\n<table class="meta">\n' +
    row('Glass package', '<br>'.join([
        cb('<b>Low-E4&#174;</b> &#8212; Standard. Energy-efficient, blocks 84% UV.'),
        cb('<b>Low-E4&#174; SmartSun&#8482;</b> &#8212; Best year-round, blocks 95% UV.'),
        cb('<b>Low-E4&#174; Sun</b> &#8212; Tinted, reduces solar heat gain.'),
        cb('<b>Low-E4&#174; PassiveSun&#174;</b> &#8212; Maximizes solar heat gain in winter.'),
        cb('<b>HeatLock&#174; Coating</b> &#8212; Reflects heat back into the room.'),
        cb('<b>Triple-Pane Glass</b> &#8212; Maximum thermal &amp; sound performance.')]) +
        '<br>' + small('Argon-filled insulating glass standard on all packages.')) + '\n' +
    row('Specialty glass', 'Obscure / Patterned: ' + cbs(['Cascade', 'Reed', 'Fern', 'Glue Chip']) + '<br>Safety Glass: ' +
        cbs(['Tempered', 'Laminated', 'Impact-Resistant (Stormwatch&#174;)'])) + '\n' +
    '</table>\n\n<h2 class="sec">Grille Patterns &amp; Construction</h2>\n<table class="meta">\n' +
    row('Pattern', cbs(['Colonial', 'Prairie', 'Modified Prairie', 'Specified Equal Light', 'Tall Fractional', 'Short Fractional', 'Diamond', 'Top Row Only']) +
        '<br>' + cb('Custom:') + ' ' + ph('custom')) + '\n' +
    row('Grille type', cbs(['Full Divided Light (FDL)', 'Simulated Divided Light (SDL)', 'Grilles-Between-the-Glass (GBG)', 'Removable Interior'], 'wagt')) + '\n' +
    row('Grille bar width', cbs(['5/8&quot;', '7/8&quot;', '1-1/8&quot;'], 'wagw')) + '\n' +
    row('Grille color', 'Matches interior/exterior finish unless noted: ' + ph('color')) + '\n</table>\n' +
    tail('Andersen', 'wa'))

PROVIA = (CUSTOMER + head('Options &amp; Upgrades &#8212; ProVia&#174; Windows &amp; Doors', 'wp') +
    trow('ProVia window line', '<br>'.join([
        cb('<b>Aspect&#8482;</b> &#8212; All-vinyl. White, Beige or Sandstone inside and out. ComforTech DLA glass standard.'),
        cb('<b>Endure&#8482;</b> &#8212; Premium vinyl. Woodgrain laminate interiors, paint exteriors. DLA-UV glass standard.'),
        cb('<b>Aeris&#8482;</b> &#8212; Wood-clad: vinyl exterior, real Oak, Cherry or Maple interior. DLA-UV glass standard.')])) +
    trow('Exterior color', cbs(['White', 'Beige', 'Sandstone', 'Classic Bronze']) + '<br>Painted exterior (Endure / Aeris): ' +
        cbs(['Snow Mist', 'Eggshell', 'Caf&#233; Cream', 'Toasted Coconut', 'Sandpiper Beige', 'Clay', 'Sandstone', 'Tudor Brown', 'Rustic Bronze', 'Sterling Gray',
             'Nightfall', 'Coal Black', 'Textured Matte Coal Black', 'Forest Green', 'Evergreen', 'Deep Waters', 'Geneva Blue', 'Enzian Blue', 'Autumn Red', 'Vallis Red',
             'Mountain Berry']) + ' &nbsp; ' + cb('Custom match:') + ' ' + ph('color') +
        '<br>' + small('Confirm on ProVia samples. Colors vary by line and window style. Paint and custom colors add lead time.')) +
    trow('Interior finish', cbs(['White', 'Beige', 'Sandstone', 'Black (all-black unit)']) + '<br>Endure woodgrain laminate: ' +
        cbs(['Classic Oak', 'Dark Oak', 'Amber Oak', 'Provincial Oak', 'White Woodgrain', 'Soft Walnut', 'Vintage Pecan']) + '<br>Aeris real wood: ' +
        cbs(['Oak', 'Cherry', 'Maple']) + ' &nbsp; Stain: ' + ph('stain') + ' &nbsp; or Paint: ' + ph('paint')) +
    '\n<h2 class="sec">Window Styles &amp; Quantities</h2>\n' +
    styles(['Double-Hung', 'Single-Hung', 'Casement', 'Awning', 'Slider (2-Lite)', 'Slider (3-Lite)', 'Picture / Fixed', 'Hopper', 'Bay', 'Bow', 'Garden', 'Specialty / Shapes']) +
    '\n\n<h2 class="sec">ComforTech&#8482; Warm Edge Glass Package</h2>\n<table class="meta">\n' +
    row('Glass package', small('Super Spacer&#174;, argon-filled') + '<br>' + '<br>'.join([
        cb('<b>DLA</b> &#8212; Double pane, Low-E, argon. Standard on Aspect.'),
        cb('<b>DLA-UV</b> &#8212; Double pane, Low-E UV, argon. Standard on Endure and Aeris.'),
        cb('<b>DLA-UV-HC</b> &#8212; Adds hardcoat Low-E on the second pane for more UV protection.'),
        cb('<b>TLA-UV</b> &#8212; Triple pane, Low-E on two panes, both chambers argon.')]) +
        '<br>' + small('Triple-pane glass can look slightly green in some light. Pick the package that meets ENERGY STAR for our climate zone.')) + '\n' +
    row('Specialty glass', 'Privacy glass: ' + cbs(['Frosted', 'Obscure Pebble', 'Gluechip', 'Waterfall', 'Taffeta', 'Chinchilla', 'Fluted']) + '<br>Tint / Safety: ' +
        cbs(['Gray', 'Bronze', 'Green', 'Blue', 'Tempered']) + ' &nbsp; ' + cb('Internal blinds (in glass), color:') + ' ' + ph('color')) + '\n' +
    '</table>\n\n<h2 class="sec">Grid Patterns &amp; Construction</h2>\n<table class="meta">\n' +
    row('Pattern', cbs(['Colonial', 'Modified Colonial', 'Prairie', 'Single Prairie', 'Cottage (top sash only)', 'Vertical']) + '<br>' + cb('Custom:') + ' ' + ph('custom')) + '\n' +
    row('Grid type', cbs(['Internal Flat', 'Internal Contoured', 'Internal V-Groove', 'Simulated Divided Lite (SDL)'], 'wpgt')) + '\n' +
    row('SDL material', cbs(['Wood (stain or paint)', 'Composite (paint)'], 'wpsd')) + '\n' +
    row('Grid color', 'Matches interior/exterior finish unless noted: ' + ph('color')) + '\n</table>\n' +
    tail('ProVia', 'wp'))

def terms(brand):
    return ('<li><b>The Terms and Conditions and both Notice of Cancellation copies are the printed master.</b> They are reproduced verbatim in '
            '<b>&#9776; Menu &#8594; Company Documents &#8594; Windows &#8594; ' + brand + ' Window Construction Agreement (Master)</b> and are deliberately '
            'not retyped here &#8212; the cancellation notice is statutory text under ORC 1345.23.</li>\\n<li>This Agreement, the accompanying Terms and '
            'Conditions, and any specification sheet(s) together form the entire agreement between Buyer and Contractor.</li>')

for t in (ANDERSEN, PROVIA):
    assert '`' not in t and '${' not in t and '\\' not in t

s = load('index.html')
A = "var GUTTER_AGREEMENT = buildEstimate('GUTTER CONSTRUCTION <span>AGREEMENT</span>', GUTTER_AGREEMENT_BODY, GUTTER_AGREEMENT_TERMS);\n"
s = sub(s, A, A +
    "/* 1515: the two window agreements. Both bodies are transcribed from the faces (pages 1-2) of the print\n"
    "   masters, docs/Cardinal_Window_Contract.pdf and docs/Cardinal_ProVia_Window_Contract.pdf; nothing here is\n"
    "   invented; the right-to-cancel sentence is the one the other three agreements carry (Theo, 4 Dec). Their Terms and Conditions and both\n"
    "   Notice of Cancellation copies are NOT retyped: api/share.js, api/clientsign.js and api/senddoc.js hand\n"
    "   the buyer the master's pages 3-6, found by the est-title below. Change a title, change MASTERS there. */\n"
    "/* The style counts come from the job's window measure sheet (checklist.win_measure): one per window, by what\n"
    "   is GOING IN. A type with no row on this brand's form is never guessed into another row; it is listed in\n"
    "   a staff-only line under the table to add by hand. */\n"
    "var WIN_COUNT_ROWS = {\n"
    "  andersen: { 'Double-hung':'Double-Hung', 'Single-hung':'Single-Hung', 'Casement':'Casement', 'Awning':'Awning', 'Slider (2-lite)':'Gliding (2-Lite)',\n"
    "    'Slider (3-lite)':'Gliding (3-Lite)', 'Picture':'Picture / Fixed', 'Bay':'Bay', 'Bow':'Bow', 'Hopper':'Hopper', 'Shape':'Specialty / Architectural' },\n"
    "  provia: { 'Double-hung':'Double-Hung', 'Single-hung':'Single-Hung', 'Casement':'Casement', 'Awning':'Awning', 'Slider (2-lite)':'Slider (2-Lite)',\n"
    "    'Slider (3-lite)':'Slider (3-Lite)', 'Picture':'Picture / Fixed', 'Bay':'Bay', 'Bow':'Bow', 'Hopper':'Hopper', 'Garden':'Garden', 'Shape':'Specialty / Shapes' }\n"
    "};\n"
    "function fillWindowCounts(tpl, pr, brand){\n"
    "  var note = '';\n"
    "  try{\n"
    "    var wm = pr ? (parseCkAll(pr) || {}).win_measure : null;\n"
    "    var list = wm && Array.isArray(wm.windows) ? wm.windows : [];\n"
    "    if(list.length){\n"
    "      var map = WIN_COUNT_ROWS[brand] || {}, n = {}, left = {}, counted = 0;\n"
    "      list.forEach(function(w){\n"
    "        var t = String((w && (w.same ? w.now : w.going)) || '').trim(), rowName = map[t];\n"
    "        if(rowName){ n[rowName] = (n[rowName] || 0) + 1; counted++; }\n"
    "        else{ var k = t === 'Slider' ? 'Slider (2-lite or 3-lite not picked)' : (t || 'no type picked'); left[k] = (left[k] || 0) + 1; }\n"
    "      });\n"
    "      Object.keys(n).forEach(function(rowName){\n"
    "        tpl = tpl.split('<td>' + rowName + '</td><td class=\"price\"><span class=\"ph\">[qty]</span></td>')\n"
    "                 .join('<td>' + rowName + '</td><td class=\"price\"><span class=\"fill\">' + n[rowName] + '</span></td>');\n"
    "      });\n"
    "      var lk = Object.keys(left);\n"
    "      note = '<p class=\"items-hint no-print\" data-wcount=\"1\">Counts filled from the window measure sheet: ' + counted + ' of ' + list.length + ' windows.' +\n"
    "        (lk.length ? ' Not counted, add by hand: ' + lk.map(function(k){ return left[k] + ' ' + esc(k); }).join(', ') + '.' : '') + '</p>';\n"
    "    }\n"
    "  }catch(_w){}\n"
    "  return tpl.split('<!--wcount-->').join(note);\n"
    "}\n"
    "var WINDOW_ANDERSEN_AGREEMENT_TERMS = `" + terms('Andersen') + "`;\n"
    "var WINDOW_ANDERSEN_AGREEMENT_BODY = `" + ANDERSEN + "`;\n"
    "var WINDOW_ANDERSEN_AGREEMENT = buildEstimate('ANDERSEN WINDOW CONSTRUCTION <span>AGREEMENT</span>', WINDOW_ANDERSEN_AGREEMENT_BODY, WINDOW_ANDERSEN_AGREEMENT_TERMS);\n"
    "var WINDOW_PROVIA_AGREEMENT_TERMS = `" + terms('ProVia') + "`;\n"
    "var WINDOW_PROVIA_AGREEMENT_BODY = `" + PROVIA + "`;\n"
    "var WINDOW_PROVIA_AGREEMENT = buildEstimate('PROVIA WINDOW CONSTRUCTION <span>AGREEMENT</span>', WINDOW_PROVIA_AGREEMENT_BODY, WINDOW_PROVIA_AGREEMENT_TERMS);\n")
s = sub(s, "  gutters: { label:'Gutters', tpl:function(){ return GUTTER_AGREEMENT; } }\n};",
    "  gutters: { label:'Gutters', tpl:function(){ return GUTTER_AGREEMENT; } },\n"
    "  andersen: { label:'Andersen Window', tpl:function(pr){ return fillWindowCounts(WINDOW_ANDERSEN_AGREEMENT, pr, 'andersen'); } },\n"
    "  provia:  { label:'ProVia Window', tpl:function(pr){ return fillWindowCounts(WINDOW_PROVIA_AGREEMENT, pr, 'provia'); } }\n};")
s = sub(s, "    var tpl = prefillUserInfo(prefillClientInfo(kind.tpl(), pr));",
    "    /* 1515: a window agreement counts the job's measure sheet, so what was just typed there is saved first */\n"
    "    try{ var _wm = /** @type {any} */ (window).CardinalWindowMeasure; if(_wm && typeof _wm.flush === 'function') await _wm.flush(); }catch(_f){}\n"
    "    var tpl = prefillUserInfo(prefillClientInfo(kind.tpl(pr), pr));")
s = sub(s, "var tpl = window.prefillUserInfo(window.prefillClientInfo(trade ? trade.tpl() : window.CONTRACT_TEMPLATE, project));",
    "var tpl = window.prefillUserInfo(window.prefillClientInfo(trade ? trade.tpl(project) : window.CONTRACT_TEMPLATE, project));")
s = sub(s, "  var TYPES = ['Double-hung','Single-hung','Casement','Awning','Slider','Picture','Bay','Bow','Hopper','Garden','Shape','Other'];",
    "  var TYPES = ['Double-hung','Single-hung','Casement','Awning','Slider (2-lite)','Slider (3-lite)','Picture','Bay','Bow','Hopper','Garden','Shape','Other'];   /* 1515: the agreements count 2-lite and 3-lite apart */")
s = sub(s, '            <button class="estopt" data-ctpl="gutters">Gutter agreement</button>\n',
    '            <button class="estopt" data-ctpl="gutters">Gutter agreement</button>\n'
    '            <button class="estopt" data-ctpl="andersen">Andersen window agreement</button>\n'
    '            <button class="estopt" data-ctpl="provia">ProVia window agreement</button>\n')
s = sub(s, "             { id:'gutters', label:'Gutter Construction Agreement' },\n",
    "             { id:'gutters', label:'Gutter Construction Agreement' },\n"
    "             { id:'andersen', label:'Andersen Window Construction Agreement' },\n"
    "             { id:'provia', label:'ProVia Window Construction Agreement' },\n")
s = sub(s, 'v2026-12-04 build 1514', 'v2026-12-04 build 1515')
C = "  { b: 1514, d:'2026-12-04',"
s = sub(s, C, "  { b: 1515, d:'2026-12-04', t:'Window agreements under + New contract', s:'On a client\\u2019s job, <b>+ New contract</b> now offers an "
    "<b>Andersen window agreement</b> and a <b>ProVia window agreement</b>, filled in with the client\\u2019s name and address. Tap the boxes for the series or line, "
    "colors, glass and grids, and have the client sign in person or by share link. The window counts fill in from the job\\u2019s <b>Window measure sheet</b>, which now asks <b>Slider (2-lite)</b> or <b>Slider (3-lite)</b>; anything it cannot place is listed for you to add by hand. The Terms &amp; Conditions and both 3-day cancellation "
    "notices are the printed master\\u2019s own pages: a share link and the signed-copy email carry them; signing in person, hand the client the printed master.' },\n" + C)
save('index.html', s)

OLD_M = "  gutter: { href: '/docs/Cardinal_Gutter_Contract.pdf', page: 3, pages: '3\\u20135', name: 'Gutter Construction Agreement' }\n};"
NEW_M = ("  gutter: { href: '/docs/Cardinal_Gutter_Contract.pdf', page: 3, pages: '3\\u20135', name: 'Gutter Construction Agreement' },\n"
         "  andersen: { href: '/docs/Cardinal_Window_Contract.pdf', page: 3, pages: '3\\u20136', name: 'Andersen Window Construction Agreement' },\n"
         "  provia: { href: '/docs/Cardinal_ProVia_Window_Contract.pdf', page: 3, pages: '3\\u20136', name: 'ProVia Window Construction Agreement' }\n};")
OLD_F = ("  const m = /class=\"est-title\">\\s*(ROOFING|SIDING|GUTTER)\\s+CONSTRUCTION/i.exec(h) ||\n"
         "            /Company Documents\\s*(?:&#8594;|\\u2192)\\s*(Roofing|Siding|Gutter)s?\\b/i.exec(h);\n"
         "  if (!m) return null;\n"
         "  const k = m[1].toLowerCase();\n")
NEW_F = ("  const m = /class=\"est-title\">\\s*(ROOFING|SIDING|GUTTER|ANDERSEN WINDOW|PROVIA WINDOW)\\s+CONSTRUCTION/i.exec(h) ||\n"
         "            /Company Documents\\s*(?:&#8594;|\\u2192)\\s*Windows\\s*(?:&#8594;|\\u2192)\\s*(Andersen|ProVia)\\b/i.exec(h) ||\n"
         "            /Company Documents\\s*(?:&#8594;|\\u2192)\\s*(Roofing|Siding|Gutter)s?\\b/i.exec(h);\n"
         "  if (!m) return null;\n"
         "  const k = m[1].toLowerCase().replace(/ window$/, '');   /* 1515: the two window agreements */\n")
OLD_R = "(?:Roofing|Siding|Gutters)\\s*(?:&#8594;|\\u2192)\\s*([^<]*?\\(Master\\))"
NEW_R = "(?:Roofing|Siding|Gutters|Windows)\\s*(?:&#8594;|\\u2192)\\s*([^<]*?\\(Master\\))"
for f in ('api/share.js', 'api/clientsign.js', 'api/senddoc.js'):
    a = load(f)
    for o, n in ((OLD_M, NEW_M), (OLD_F, NEW_F), (OLD_R, NEW_R)): a = sub(a, o, n)
    save(f, a)
print('patched: index.html + 3 api files')
