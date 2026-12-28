"""perch 38 - the Report button opens the job's inspection reports in the Cardinal app.

Theo, 28 Dec 2026: "Can we change the reports in perch to mimic this inspection report" - Perch has never had a
report of its own (the button was a "Coming soon" shown to Theo and Joan only), and he picked ONE report maker:
the Cardinal app's, which build 1547 put into the new layout. So the button becomes a plain link to a route the
app has read since 613: #p/<job id>/inspections - the job's Inspections section, where "+ New inspection report"
and the job's saved reports are. No new screen in Perch, nothing new in the app.

Everyone who can open the job sees it. A job that only exists in Perch's offline queue (p._q) has no id in the
app yet, so it gets no button. Estimate stays "Coming soon".

  python patch_perch38.py          run from the repo root; writes perch/index.html in place (atomic)
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import patch_lib as pl

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
PATH = os.path.join(ROOT, 'perch', 'index.html')
src = pl.load(PATH)
orig = src

SOON_R = """'<button class="soon" data-soon="Inspection reports" aria-disabled="true">' + ICON.doc + 'Report</button>"""
SOON_E = """<button class="soon" data-soon="Estimates" aria-disabled="true">' + ICON.brief + 'Estimate</button>"""
assert src.count(SOON_R[1:]) == 2, src.count(SOON_R[1:])

# 1. the phone profile: Report for everyone, Estimate still a preview
OLD = ("""'<div class="trio">' + (pv() ? """ + SOON_R + SOON_E + """' : '') + '<button id="jobBtn">'""")
NEW = ("""'<div class="trio">' + rptBtnHtml(p) + (pv() ? '""" + SOON_E + """' : '') + '<button id="jobBtn">'""")
src = pl.sub(src, OLD, NEW)

# 2. the desk profile
OLD = ("""(pv() ? '<div class="trio">""" + SOON_R[1:] + SOON_E + """</div>' : '') + showBtnHtml(p, ev)""")
NEW = ("""((rptBtnHtml(p) || pv()) ? '<div class="trio">' + rptBtnHtml(p) + (pv() ? '""" + SOON_E + """' : '') + '</div>' : '') + showBtnHtml(p, ev)""")
src = pl.sub(src, OLD, NEW)
assert src.count('data-soon="Inspection reports"') == 0

# 3. the link itself, beside the job link Perch already had
OLD = "function crmJobUrl(p){ return crmBase() + '#p/' + encodeURIComponent(p.id) + '/checklists'; }\n"
NEW = (OLD +
       "/* perch 38: Report = the job's Inspections section in the Cardinal app, where the report is made and kept.\n"
       "   One report maker (Theo, 28 Dec). A job still waiting in the offline queue has no page there yet. */\n"
       "function rptBtnHtml(p){ return (!p || p._q || !p.id) ? '' : '<a class=\"rpt\" id=\"rptBtn\" href=\"' + esc(crmBase() + '#p/' + encodeURIComponent(p.id) + '/inspections') + '\">' + ICON.doc + 'Report</a>'; }\n")
src = pl.sub(src, OLD, NEW)

# 4. it looks like its neighbours: the rule is widened at source, not out-specified
OLD = ".trio button{flex:1;min-height:44px;border:1px solid var(--line);background:var(--card);border-radius:8px;font-weight:600;font-size:13px;display:flex;align-items:center;justify-content:center;gap:6px;position:relative}"
NEW = ".trio button,.trio a.rpt{flex:1;min-height:44px;border:1px solid var(--line);background:var(--card);border-radius:8px;font-weight:600;font-size:13px;display:flex;align-items:center;justify-content:center;gap:6px;position:relative;color:inherit;text-decoration:none}"
src = pl.sub(src, OLD, NEW)

# 5. the stamp
OLD = 'var PERCH_BUILD = "perch 37 · one house in CompanyCam more than once: its photos together · 2026-12-16";'
NEW = 'var PERCH_BUILD = "perch 38 · Report opens the job\'s inspection reports in the Cardinal app · 2026-12-28";'
src = pl.sub(src, OLD, NEW)

assert src != orig
pl.write_atomic(PATH, src)
pl.assert_in(PATH, 'function rptBtnHtml(p)')
# this PC writes CRLF; the repo is LF
b = open(PATH, 'rb').read()
if b.count(b'\r\n'):
    open(PATH, 'wb').write(b.replace(b'\r\n', b'\n'))
print('perch 38 written:', len(orig), '->', len(src))
