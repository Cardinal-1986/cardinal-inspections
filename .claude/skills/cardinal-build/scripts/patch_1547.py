"""Build 1547 - the inspection report in the layout of the reports Theo approves by hand.

Theo, 28 Dec 2026, after the 6136 Philadelphia Dr report: "Can we change the reports in perch to mimic this
inspection report" - asked which, he picked BOTH (this app's inspection report first, Perch's Report button
second) and SAME STRUCTURE: cover, summary, then every section with What we found / Why it matters / What we
recommend, each opening with one bold boxed line.

What this build does, to REPORT_TEMPLATE and EXTERIOR_TEMPLATE alike:
  1. the stylesheet is rewritten at source (no override layer): Archivo + Inter Tight, carried INSIDE the
     document as data URIs (CR_RPT_FONTS). Not files on the server: the editor wires a report from the frame's
     load event, a font request holds that event open, and on a roof with weak signal the first report opened
     could not be worked on until two downloads finished. Inside the document they also work offline, on the
     client's share link and in a saved PDF,
     ink rules instead of boxes, the big section number, pill chips, the boxed bold line (.act);
  2. the Contents page goes (it never carried a page number);
  3. sections 3-8 each gain the three labelled parts. The label is an <h3 class="lab">, because the print
     cleanup already hides an h3 whose whole run is unfilled; the boxed line is a <div>, because every
     existing writer (Re-analyze, the assistant's fill, its edit) looks for the first <p class="ph"> after
     the section heading and must keep finding the write-up there;
  4. the assistant writes the new parts (api/inspect-assist.js) and can change them later.
Reports already saved carry their own stylesheet and are not touched.

  python patch_1547.py            run from the repo root; writes index.html in place (atomic)
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import patch_lib as pl

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
PATH = os.path.join(ROOT, 'index.html')
src = pl.load(PATH)
orig = src

# ---------------------------------------------------------------------------------------------------------
# 1. the stylesheet both templates carry
# ---------------------------------------------------------------------------------------------------------
def sheet(kind):
    return r'''<style>
/* ============================================================
   CARDINAL ROOFING & RENOVATIONS — ''' + kind + r''' INSPECTION REPORT
   REUSABLE TEMPLATE  |  edit the [YELLOW] fields, swap the photos,
   duplicate the marked blocks as needed, then print to PDF.
   1547: the layout of the hand-built reports (cr-rpt-v3). White paper,
   near-black ink, cardinal red for rules only.
   ============================================================ */
${CR_RPT_FONTS}

:root{
  --red:#C8202E;        /* Cardinal red */
  --red-dk:#9c1822;
  --ink:#1c1918;
  --muted:#5f5752;
  --line:#e3dcd7;       /* hairlines */
  --panel:#f7f3f0;      /* the boxed line and the note */
  --amber:#b7791f;
  --slate:#4f6f8a;
  --watch:#7a736e;
  --hi:var(--red);
  --display:"Archivo","Helvetica Neue",Arial,Helvetica,sans-serif;
  --body:"Inter Tight","Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,Arial,Helvetica,sans-serif;
}

*{box-sizing:border-box;}
html,body{margin:0;padding:0;}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;}   /* F: no phone autosizing */
body{
  font-family:var(--body);
  color:var(--ink);
  font-size:10.5pt;
  line-height:1.5;
  -webkit-print-color-adjust:exact;print-color-adjust:exact;
}

/* ---------- screen readability (does not affect print) ---------- */
@media screen{
  body{max-width:900px;margin:0 auto;padding:26px 20px;box-sizing:border-box;}
}
@media screen and (max-width:640px){
  body{padding:14px 12px;font-size:11.5pt;line-height:1.65;}
  .figrow{flex-direction:column;}
  .fig .frame{height:auto;aspect-ratio:4/3;}
  .cover-photo{height:auto;aspect-ratio:4/3;}
  .cover-title{font-size:22pt;}
  table{font-size:10.5pt;}
  h2.sec{font-size:15pt;}
  h2.sec .num{font-size:17pt;}
}

@page{
  size:Letter;
  margin:16mm 15mm 20mm 15mm;
  @bottom-left{
    content:"Cardinal Roofing & Renovations";
    font-family:"Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif; font-size:8pt; color:#8a8a8a;
  }
  @bottom-center{
    content:"5735 Webster St, Dayton OH 45414  ·  937.576.6753  ·  Admin@cardinalrenovations.net";
    font-family:"Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif; font-size:8pt; color:#8a8a8a;
  }
  @bottom-right{
    content:"Page " counter(page) " of " counter(pages);
    font-family:"Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif; font-size:8pt; color:#8a8a8a;
  }
}

h1,h2,h3{margin:0 0 8px;line-height:1.2;}
p{margin:0 0 10px;}
.page-break{page-break-before:always;}
.avoid-break{page-break-inside:avoid;}

/* ---------- placeholder styling: YELLOW = replace me ---------- */
.ph{background:#fff6c4;padding:0 3px;border-radius:2px;}

/* ---------- non-printing help panel (delete or ignore) ---------- */
.no-print{}
.cdmissing{font:700 12px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;color:#9a5b00;background:#fff4e0;
  border:1px solid #e6c68a;border-radius:7px;padding:6px 10px;white-space:nowrap;}
@media print{ .no-print{display:none !important;} }
/* unused photo boxes never print (modern browsers) */
@media print{
  .fig:has(.frame:not(:has(img))){display:none !important;}
  .figrow:not(:has(.frame img)){display:none !important;}
  .cover-photo:not(:has(img)){display:none !important;}
}
.howto{
  display:none; /* only the Cardinal editor reveals this panel */
  border:2px dashed var(--red); background:#fff4f4; color:#7a1119;
  padding:14px 18px; margin:0 0 26px; border-radius:8px; font-size:10pt;
}
.howto h4{margin:0 0 6px;color:var(--red-dk);font-size:11pt;}
.howto code{background:#fbe3e3;padding:1px 4px;border-radius:3px;font-size:9.5pt;}
.howto ul{margin:6px 0 0 18px;padding:0;}

/* ---------- cover ---------- */
.cover{min-height:230mm;display:flex;flex-direction:column;align-items:center;text-align:center;}
.cover-logo{width:220px;height:auto;margin:4mm 0 5mm;}
.cover-band{height:2px;background:var(--ink);width:100%;margin-bottom:7mm;}
.cover-title{font:800 30pt/1 var(--display);letter-spacing:-.015em;margin:0 0 2mm;color:var(--ink);order:-1;}
.cover-title span{color:var(--ink);}
.cover-logo{order:-2;}
.cover-sub{font-size:12pt;color:var(--muted);margin-bottom:6mm;order:-1;}
.cover-photo{
  width:100%;height:110mm;border:0;border-radius:6px;
  background:#ece7e2;display:flex;align-items:center;justify-content:center;
  color:#8d847e;font-size:12pt;text-align:center;overflow:hidden;
}
.cover-photo img{width:100%;height:100%;object-fit:cover;}
.cover-meta{width:100%;text-align:left;margin-top:8mm;border-top:1px solid var(--ink);padding-top:4mm;}
.cover-meta table{border-collapse:collapse;width:100%;font-size:10.5pt;}
.cover-meta td{padding:4px 0;vertical-align:top;border-bottom:1px solid var(--line);}
.cover-meta td.k{color:var(--muted);width:42%;font:700 7.6pt/1.9 var(--display);letter-spacing:.14em;text-transform:uppercase;}

/* ---------- section headers ---------- */
h2.sec{
  display:flex;align-items:flex-end;gap:14px;font:800 19pt/1.08 var(--display);
  color:var(--ink);border-bottom:2px solid var(--ink);padding-bottom:10px;
  margin:0 0 14px;
}
h2.sec .num{
  display:inline-block;flex:none;
  font:800 22pt/.85 var(--display);color:var(--muted);letter-spacing:-.04em;
  border-bottom:3px solid var(--red);padding-bottom:4px;
}
h3{font:800 12pt/1.2 var(--display);color:var(--ink);margin:16px 0 6px;}
/* 1547: the three parts of a section - What we found, Why it matters, What we recommend */
h3.lab{font:700 7.6pt/1 var(--display);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:16px 0 6px;break-after:avoid;}

/* ---------- property facts strip ---------- */
table.facts{border-collapse:collapse;width:100%;margin:6px 0 4px;font-size:10pt;}
table.facts td{border:0;border-bottom:1px solid var(--line);padding:6px 10px 6px 0;vertical-align:top;}
table.facts td.k{font-weight:650;width:30%;color:var(--ink);}

/* ---------- areas of concern table ---------- */
table.concerns{border-collapse:collapse;width:100%;font-size:9.6pt;margin:8px 0;}
table.concerns th{text-align:left;font:700 7.4pt/1 var(--display);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);padding:0 8px 7px 0;border-bottom:1px solid var(--ink);}
table.concerns td{border:0;border-bottom:1px solid var(--line);padding:8px 8px 8px 0;vertical-align:top;}
table.concerns td.n{width:30px;font:800 13pt/1.1 var(--display);color:var(--ink);}
table.concerns td.pr{width:112px;white-space:nowrap;text-align:right;padding-right:0;}

/* ---------- priority chips ---------- */
.chip{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--ink);font:600 7.8pt/1 var(--body);letter-spacing:.04em;white-space:nowrap;}
.chip::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--watch);flex:none;}
.chip.high::before{background:var(--red);}
.chip.mod::before{background:var(--amber);}
.chip.mon::before{background:var(--slate);}
.legend{font-size:9pt;color:var(--muted);margin:6px 0 0;}
.legend .chip{margin-right:4px;}

/* ---------- figures / photos ---------- */
.figrow{display:flex;gap:12px;margin:12px 0;}
.fig{flex:1;}
.fig .frame{
  position:relative;width:100%;height:66mm;border:0;border-radius:5px;
  background:#ece7e2;display:flex;align-items:center;justify-content:center;
  color:#8d847e;font-size:10pt;text-align:center;overflow:hidden;
}
.fig .frame img{width:100%;height:100%;object-fit:cover;}
.fig .frame .tag{
  position:absolute;top:8px;left:8px;
}
.fig .cap{font-size:9pt;color:var(--muted);margin-top:5px;line-height:1.35;}
.fig .cap b{color:var(--ink);}

/* ---------- signature block ---------- */
.sign{display:flex;gap:40px;margin-top:28px;}
.sign .col{flex:1;}
.sign .line{border-bottom:1px solid #333;height:34px;}
.sign .lbl{font-size:9.5pt;color:var(--muted);margin-top:4px;}

.note{background:var(--panel);border-left:3px solid var(--red);border-radius:0 6px 6px 0;padding:10px 14px;font-size:10pt;margin:12px 0;}
/* 1547: the one bold line that opens each part. AFTER .ph on purpose: on paper a line typed by hand keeps the
   panel, and only the editor paints an unfilled one yellow. */
.act{font:650 10.4pt/1.4 var(--body);padding:9px 12px;border-left:3px solid var(--red);background:var(--panel);border-radius:0 6px 6px 0;margin:0 0 8px;break-inside:avoid;}
@media screen{ .act.ph{background:#fff6c4;} }
small.hint{color:#b06a00;font-size:8.5pt;}
/* F: on paper the cover ends its own page and fits on it (logo, photo and all seven detail rows measured
   ~266mm against a 237mm page); signature lines keep their labels; the findings header keeps its first row.
   LAST in this sheet on purpose, so it outranks the base .cover / .cover-photo rules above it. */
@media print{
  .cover{min-height:0;break-after:page;}
  .cover-logo{width:190px;margin:0 0 5mm;}
  .cover-band{margin-bottom:6mm;}
  .cover-photo{height:85mm;}
  .cover-title{margin:6mm 0 1mm;}
  .cover-sub{margin-bottom:5mm;}
  .cover-meta{padding-top:4mm;}
  .cover-meta td{padding:2px 0;}
  .sign,.sign .col{break-inside:avoid;}
  table.concerns tr:first-child{break-after:avoid;}
}
</style>'''

# ---------------------------------------------------------------------------------------------------------
# 2. the three parts of a section
# ---------------------------------------------------------------------------------------------------------
FOUND = ('<h3 class="lab">What we found</h3>\n'
         '<div class="act ph" data-cr-part="found-lead">[One bold line: what we found here.]</div>\n')
TAIL = ('<h3 class="lab">Why it matters</h3>\n'
        '<div class="act ph" data-cr-part="why-lead">[One bold line: why it matters for this home.]</div>\n'
        '<p class="ph" data-cr-part="why">[A few plain sentences on what happens if it is left as it is.]</p>\n'
        '<h3 class="lab">What we recommend</h3>\n'
        '<div class="act ph" data-cr-part="fix-lead">[One bold line: what we recommend.]</div>\n'
        '<p class="ph" data-cr-part="fix">[What that work includes. Fix the cause, not a patch over it.]</p>\n\n')
BREAK = '<div class="page-break"></div>'


def restyle(tpl, kind, title):
    # the stylesheet, whole
    a, b = tpl.index('<style>'), tpl.index('</style>') + len('</style>')
    assert tpl.count('<style>') == 1 and tpl.count('</style>') == 1
    tpl = tpl[:a] + sheet(kind) + tpl[b:]
    # the cover title, in words rather than capitals
    old = '<div class="cover-title">ROOF INSPECTION <span>REPORT</span></div>'
    assert tpl.count(old) == 1, 'cover title'
    tpl = tpl.replace(old, '<div class="cover-title">' + title + '</div>')
    # the Contents page
    a = tpl.index('<!-- =======================================================================\n     TABLE OF CONTENTS')
    b = tpl.index('<!-- =======================================================================\n     SECTION 1')
    cut = tpl[a:b]
    assert cut.count('toc-row') == 10 and cut.count('<h2 class="sec">') == 1, 'contents block'
    tpl = tpl[:a] + tpl[b:]
    assert 'toc-row' not in tpl
    # sections 3-8
    for n in range(3, 9):
        head = '<h2 class="sec"><span class="num">%d</span>' % n
        assert tpl.count(head) == 1, head
        h = tpl.index(head)
        p = tpl.index('<p class="ph">', h)
        assert tpl[h:p].count('\n') == 1, 'the write-up follows section %d heading' % n
        tpl = tpl[:p] + FOUND + tpl[p:]
        nxt = tpl.index(BREAK, p)
        nh = tpl.index('<h2 class="sec">', p)
        assert nxt < nh and tpl[nxt:nh].strip() == BREAK, 'section %d ends at a page break' % n
        seg = tpl[p:nxt]
        assert seg.count('class="figrow"') >= 1, 'section %d has photo rows' % n
        tpl = tpl[:nxt] + TAIL + tpl[nxt:]
    assert tpl.count('data-cr-part=') == 30 and tpl.count('<h3 class="lab">') == 18
    # the how-to panel names the new parts
    old = ('    <li><b>AI drafting:</b> tap a section&rsquo;s re-analyze button to draft that section&rsquo;s narrative from its photos.</li>\n')
    assert tpl.count(old) == 1, 'how-to line'
    tpl = tpl.replace(old, old +
        '    <li><b>Each section has three parts:</b> What we found, Why it matters and What we recommend. Each opens with one bold line in a box. A part you leave blank is left out of the printed / PDF copy.</li>\n')
    return tpl


def template(name, nxt):
    a = src.index('var ' + name + ' = `<!DOCTYPE html>')
    b = src.index('\n`;\n', a) + len('\n`;\n')
    assert src.count('var ' + name + ' = `') == 1
    return a, b


# the two fonts, once, ahead of both templates (scripts/fonts_1547/*.woff2 are the source files)
import base64
def _font(family, fname):
    raw = open(os.path.join(HERE, 'fonts_1547', fname), 'rb').read()
    return ('@font-face{font-family:"%s";font-style:normal;font-weight:100 900;font-display:swap;'
            'src:url(data:font/woff2;base64,%s) format("woff2");}' % (family, base64.b64encode(raw).decode('ascii')))
FONTS = ("/* 1547: the inspection report's two typefaces, inside the document. See patch_1547.py for why they are not files. */\n"
         "var CR_RPT_FONTS = '" + _font('Archivo', 'Archivo-variable.woff2') + "' +\n  '" + _font('Inter Tight', 'InterTight-variable.woff2') + "';\n")
assert "'" not in _font('Archivo', 'Archivo-variable.woff2') and '\\' not in FONTS
a0 = src.index('var REPORT_TEMPLATE = `<!DOCTYPE html>')
assert src.count('var CR_RPT_FONTS') == 0
src = src[:a0] + FONTS + src[a0:]

a, b = template('REPORT_TEMPLATE', None)
roof = restyle(src[a:b], 'ROOF', 'Roof inspection')
src = src[:a] + roof + src[b:]
a, b = template('EXTERIOR_TEMPLATE', None)
ext = restyle(src[a:b], 'EXTERIOR', 'Exterior inspection')
src = src[:a] + ext + src[b:]

# ---------------------------------------------------------------------------------------------------------
# 3. the code that reads and writes the parts
# ---------------------------------------------------------------------------------------------------------
# 3a. one finder, beside the other section helpers
OLD = ("function findEmptyFrameInSection(doc, num){\n"
       "  var els = sectionElements(doc, num);\n")
NEW = ("/* 1547: the labelled parts of a section (cr-rpt-v3) - found-lead, why-lead, why, fix-lead, fix. The\n"
       "   write-up itself stays the first <p> after the heading, where every older writer looks for it.\n"
       "   A report saved before 1547 has none and answers []. */\n"
       "function crRptParts(doc, num){\n"
       "  var out = [];\n"
       "  sectionElements(doc, num).forEach(function(el){\n"
       "    if(el.getAttribute && el.getAttribute('data-cr-part')) out.push(el);\n"
       "  });\n"
       "  return out;\n"
       "}\n" + OLD)
src = pl.sub(src, OLD, NEW)

# 3b. the print cleanup: the Re-analyze bar under a section is not content
OLD = ("      if(el.tagName === 'BUTTON' || (el.classList && el.classList.contains('page-break'))) continue;\n"
       "      if(el.getAttribute('data-emptyblock') || el.getAttribute('data-emptyrow') ||\n"
       "         el.getAttribute('data-emptyfig') || el.getAttribute('data-emptyph')) continue;\n"
       "      any = true; break;\n")
NEW = ("      if(el.tagName === 'BUTTON' || (el.classList && (el.classList.contains('page-break') || el.classList.contains('reanalyzeBar')))) continue;   /* 1547: the bar sits under What we recommend */\n"
       "      if(el.getAttribute('data-emptyblock') || el.getAttribute('data-emptyrow') ||\n"
       "         el.getAttribute('data-emptyfig') || el.getAttribute('data-emptyph')) continue;\n"
       "      any = true; break;\n")
src = pl.sub(src, OLD, NEW)

# 3c. the assistant's edit sees the parts
OLD = ("      Array.prototype.forEach.call(x.querySelectorAll('.cap .fill, .cap .ph'), function(c){ aeTake(c, 'photo caption', where); });\n"
       "    }\n"
       "  });\n"
       "  return out.slice(0, 60);\n")
NEW = ("      if(x.getAttribute('data-cr-part')) aeTake(x, AE_PART[x.getAttribute('data-cr-part')] || 'write-up', where);   /* 1547 */\n"
       "      Array.prototype.forEach.call(x.querySelectorAll('.cap .fill, .cap .ph'), function(c){ aeTake(c, 'photo caption', where); });\n"
       "    }\n"
       "  });\n"
       "  return out.slice(0, 90);   /* 1547: six sections of six parts and their captions ran past 60, and Recommendations is last */\n")
src = pl.sub(src, OLD, NEW)
OLD = "/** @param {any} doc */\nfunction aeBlocks(doc){\n"
NEW = ("/* 1547: what the assistant is told each part of a section is */\n"
       "var AE_PART = { 'found-lead': 'what we found, bold line', 'why-lead': 'why it matters, bold line', 'why': 'why it matters',\n"
       "                'fix-lead': 'what we recommend, bold line', 'fix': 'what we recommend' };\n" + OLD)
src = pl.sub(src, OLD, NEW)

# 3d. the assistant's first draft fills them
OLD = "    (j.sections || []).forEach(function(s){ if(nums.indexOf(s.num) !== -1) fillAfter(findSectionHeading(doc, s.num), s.narrative, 'data-ai-narrative'); });\n"
NEW = (OLD +
       "    /* 1547: the three parts of each section. A part the assistant left empty stays a blank, and a blank does not print. */\n"
       "    (j.sections || []).forEach(function(s){\n"
       "      if(nums.indexOf(s.num) === -1) return;\n"
       "      var say = { 'found-lead': s.found_lead, 'why-lead': s.why_lead, 'why': s.why, 'fix-lead': s.fix_lead, 'fix': s.fix };\n"
       "      crRptParts(doc, s.num).forEach(function(el){\n"
       "        var t = String(say[el.getAttribute('data-cr-part')] || '').trim();\n"
       "        if(!t || !el.classList.contains('ph')) return;\n"
       "        el.textContent = t; el.classList.remove('ph'); el.classList.add('fill'); el.setAttribute('data-ai-narrative', '1');\n"
       "      });\n"
       "    });\n")
src = pl.sub(src, OLD, NEW)

# ---------------------------------------------------------------------------------------------------------
# 4. stamp + changelog
# ---------------------------------------------------------------------------------------------------------
src = pl.sub(src, 'v2026-12-16 build 1545<button', 'v2026-12-28 build 1547<button')
OLD = "  { b: 1545, d:'2026-12-16', t:'Messages on Rolodex cards',"
NEW = ("  { b: 1547, d:'2026-12-28', t:'Inspection reports in the new layout', s:'A new inspection report, roof or exterior, now comes out in the same layout as the reports Theo builds by hand. Every section has three parts: What we found, Why it matters and What we recommend, and each part opens with one bold line in a box. The assistant writes all three when it drafts the report, and can change them when you ask. The Contents page is gone. A part left blank does not print. Reports you already saved look the way they did.' },\n" + OLD)
src = pl.sub(src, OLD, NEW)

assert src != orig
pl.write_atomic(PATH, src)
pl.assert_in(PATH, 'data-cr-part="fix-lead"')
pl.assert_in(PATH, 'v2026-12-28 build 1547')
# this PC writes CRLF; the repo is LF
b = open(PATH, 'rb').read()
if b.count(b'\r\n'):
    open(PATH, 'wb').write(b.replace(b'\r\n', b'\n'))
print('1547 written:', len(orig), '->', len(src))
