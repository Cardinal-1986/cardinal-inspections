"""Build 1521 - Book & brief: the crew booking sheet and the one-page crew work order.

Theo, 6 Dec: "1 yes but need to change up work order / 2 yes", then "Yes" to the work order using
each crew's own invoice lines, "1-6" (one page, what the crew needs on top, plain scope, materials,
photos, Spanish), "Go mockup, but add aerial photos and mark components", and photo checkpoints
at the crucial points (each before the next step covers it).

- openWorkOrderPicker's modal becomes the booking sheet (same ids, same one write path).
- woBody becomes the one-page crew copy; the 889-892 paper-form builders it replaces are deleted.
- the row's amount is the real qty x rate total. It was the SUM OF ONE OF EACH RATE, far below
  what a real job pays.
- "Text to crew" sends the document through the existing share link and opens Messages.
The crew's phone link with Complete is build 1522 (it needs SQL and a new /api route).
"""
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)
def cut(start, end, new):
    """replace [start, end) - both markers unique"""
    global s
    assert s.count(start) == 1, ('start', s.count(start), start[:80])
    i = s.index(start); j = s.index(end, i)
    assert s.count(end) == 1, ('end', s.count(end), end[:80])
    s = s[:i] + new + s[j:]

BODY = load(os.path.join(HERE, 'b1521_body.js'))
PICK = load(os.path.join(HERE, 'b1521_picker.js'))

# 1. the paper-form builders (889-892) go; woBody's new layout replaces them
cut("/* 889: the roof facts a crew needs, as an \"Existing roof\" mini-table.",
    "/* 890: the post-job closeout from the paper form", "")
cut("/* 891: a plain document dropdown.", "function woBody(pr, crew, rates, catalog, opts){", "")
cut("function woBody(pr, crew, rates, catalog, opts){", "var WO_TERMS = ", BODY)

# 2. woLaborRows no longer pretends a sum of rates is a total
sub("  var total = 0, rows = rates.map(function(r){", "  var rows = rates.map(function(r){")
sub("    if(isFinite(rate)) total += rate;\n", "")
sub("""  return {
    total: total,
    html: '<table class="meta"><thead><tr><th>Labor line</th>""", """  return {
    total: null,
    html: '<table class="meta"><thead><tr><th>Labor line</th>""")

# 3. the picker becomes the booking sheet
cut("async function openWorkOrderPicker(project, preset){", "async function createWorkOrder(pr, crew, opts){", PICK)

# 4. createWorkOrder: real total, the whole booking into the document, and Text to crew
sub("    var lab = woLaborRows(rates, catalog);\n    var tpl = buildEstimate(",
    "    var lab = woPayLines(rates ? opts.lines : null);   /* 1521: qty x rate, admin only */\n    var tpl = buildEstimate(")
sub("""             { wo_number:num, issued:issued, scheduled_on:opts.scheduled_on, scope:opts.scope,
               shingle:opts.shingle, drip:opts.drip, closeout:opts.closeout }),""",
    """             Object.assign({}, opts, { wo_number:num, issued:issued })),""")
sub("        amount: (lab.total != null && lab.total > 0) ? lab.total : null,",
    "        amount: lab.total > 0 ? lab.total : null,")
sub("""    document.getElementById('tskModal').style.display = 'none';
    await reload();
    await openEditor(id);
  }catch(e){
    if(err) err.textContent = 'Could not create the work order: ' + (e.message || e);""",
"""    document.getElementById('tskModal').style.display = 'none';
    await reload();
    await openEditor(id);
    if(opts.text) await woTextCrew(id, crew, num);   /* 1521 */
  }catch(e){
    if(err) err.textContent = 'Could not create the work order: ' + (e.message || e);""")

# 5. stamp + changelog
sub("v2026-12-06 build 1520<button", "v2026-12-06 build 1521<button")
sub("  { b: 1520, d:'2026-12-06',", "  { b: 1521, d:'2026-12-06', t:'Book & brief: booking a crew makes a one-page work order', s:'Booking a crew now opens a short sheet that asks only what the crew needs: squares, layers to tear off, shingle and drip edge color (from the signed contract), debris, and the job in plain words. For admins it lists that crew&#8217;s own rates with a quantity box each and a live total, and that total is what the work order records (it used to add up one of each rate). Add an aerial or diagram photo and tap tags onto it (Ridge, Valley, Steep, Chimney, Remove, Leave it, Note); the marks print on the crew&#8217;s copy. The photos the crew must take are listed and editable per job, and Spanish can sit beside the English. The crew&#8217;s copy is one page: when and where, squares, color and layers big, the job, the pay lines, materials, the roof map, the photos to take and the closeout. <b>Text to crew</b> stays off until squares, the shingle color and the crew&#8217;s phone are filled in, then texts them the link.' },\n  { b: 1520, d:'2026-12-06',")
s = s.replace('\r\n', '\n')
save('index.html', s)
print('patched 1521')
