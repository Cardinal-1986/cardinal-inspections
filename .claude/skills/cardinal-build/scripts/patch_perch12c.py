import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# perch 12, third part: found while taking the screenshots.
# 1. At a computer an admin's Clients row opened the Today cards (an admin's list starts on Today) instead of
#    the client table. At a computer Today already has its own column on Home, so Clients opens the table; the
#    Today chip on that page still shows the cards.
sub("  else if(where === 'list'){ S.pid = null; renderList(); window.scrollTo(0, 0); }",
    "  else if(where === 'list'){ S.pid = null; if(isDesk() && S.sort === 'today') S.sort = 'recent'; renderList(); window.scrollTo(0, 0); }")
# 2. The desk viewer: "within 6 m" no longer breaks before the m.
sub("(ph.place_accuracy_m ? ', within ' + Math.round(ph.place_accuracy_m) + ' m' : '') : '';", r"(ph.place_accuracy_m ? ', within\u00a0' + Math.round(ph.place_accuracy_m) + '\u00a0m' : '') : '';")
# 3. The computer Home's Nearby / Recent / Today chips sit in the section header, where ".hsec button" took
#    their padding and border away: the selected chip's text touched its right edge.
sub(".dmain .hsec .chips{padding:0;margin:0 auto 0 4px}\n",
    ".dmain .hsec .chips{padding:0;margin:0 auto 0 4px}\n"
    ".dmain .hsec .chips .chip{padding:0 14px;border:1px solid var(--line);background:var(--card)}\n"
    ".dmain .hsec .chips .chip[aria-pressed=\"true\"]{background:var(--slate);border-color:var(--slate)}\n")
save('perch/index.html', s)

g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:90]); g = g.replace(a, b)
# the shot-column check from the second part counted reads on a page that only makes two; it now asks for a
# full photo read and names any read that leaves the column out
gsub("  ok(sel.length > 2 && sel.every(c => /shot_key/.test(c)), 'every photo read asks which shot a photo answers, so the shot list can count', sel.length); }",
     "  const bad = sel.filter(c => !/shot_key/.test(String(c)));\n"
     "  const full = sel.some(c => /stage_mark/.test(String(c)));\n"
     "  ok(sel.length >= 2 && full && bad.length === 0, 'every photo read asks which shot a photo answers, so the shot list can count' + (bad.length || !full ? ' [' + sel.length + ' reads; missing: ' + [...new Set(bad.map(String))].join(' | ').slice(0, 200) + ']' : '')); }")
# the wide-monitor check from the second part crashed on a build without the computer layout (a negative
# control must report red, not die): it now reports what is missing
gsub("  const wv = await pg.evaluate(() => { const n = document.querySelector('.dname').getBoundingClientRect(), b = document.querySelector('.dacts').getBoundingClientRect(), t = document.querySelector('#gal .ph').getBoundingClientRect(); return { gap: Math.round(b.left - n.right), tile: Math.round(t.width) }; });",
     "  const wv = await pg.evaluate(() => { const q = s => document.querySelector(s), n = q('.dname'), b = q('.dacts'), t = q('#gal .ph'); if (!n || !b || !t) return { missing: [n ? '' : '.dname', b ? '' : '.dacts', t ? '' : '#gal .ph'].filter(Boolean).join() }; const nr = n.getBoundingClientRect(), br = b.getBoundingClientRect(); return { gap: Math.round(br.left - nr.right), tile: Math.round(t.getBoundingClientRect().width) }; });")
a = "ok(errs.length === 0, 'no page errors'"
gsub(a, r"""try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('admin list: ' + String(e)));
  await pg.goto(pathToFileURL(file).href + '?wide'); await pg.waitForSelector('#side .drow');
  const cp = await pg.evaluate(() => [...document.querySelectorAll('.dmain .hsec .chip')].map(b => parseFloat(getComputedStyle(b).paddingRight)));
  ok(cp.length === 3 && cp.every(p => p >= 12), 'at a computer the Home chips keep their padding (the selected one does not touch its edge)', cp);
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable', { timeout: 5000 });
  ok(await pg.locator('.ctable tbody tr').count() >= 5, 'at a computer an admin\'s Clients row opens the client table, not the Today cards');
  await pg.close(); } catch (e) { ok(false, 'at a computer an admin\'s Clients row opens the client table (could not: ' + String(e).slice(0, 120) + ')'); }
""" + a)
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)

b = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
s2 = load(b).rstrip('\n')
assert s2.count('## perch 12 (4 Dec 2026)') == 1
save(b, s2 + "\n- Third part, found while taking the screenshots: at a computer an admin's Clients row opened the Today cards (an admin's list starts on Today) and now opens the client table, since Today has its own column on the computer Home; the computer Home's sort chips had lost their padding to a header-button rule (the selected one's text touched its edge); \"within 6 m\" no longer wraps before the m in the photo viewer. gate_perch1.mjs +2 checks, and the shot-column check now names any read that leaves the column out.\n")
print('ok')
