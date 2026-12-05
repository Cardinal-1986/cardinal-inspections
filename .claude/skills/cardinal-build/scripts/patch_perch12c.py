import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# perch 12, third part. Found while taking the screenshots: at a computer, an admin's Clients row opened the
# Today cards (an admin's list starts on Today) instead of the client table. At a computer Today already has
# its own column on Home, so Clients opens the table; the Today chip on that page still shows the cards.
sub("  else if(where === 'list'){ S.pid = null; renderList(); window.scrollTo(0, 0); }",
    "  else if(where === 'list'){ S.pid = null; if(isDesk() && S.sort === 'today') S.sort = 'recent'; renderList(); window.scrollTo(0, 0); }")
# the desk viewer: "within 6 m" no longer breaks before the m
sub("(ph.place_accuracy_m ? ', within ' + Math.round(ph.place_accuracy_m) + ' m' : '') : '';", r"(ph.place_accuracy_m ? ', within\u00a0' + Math.round(ph.place_accuracy_m) + '\u00a0m' : '') : '';")
save('perch/index.html', s)

g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
a = "ok(errs.length === 0, 'no page errors'"
assert g.count(a) == 1
g = g.replace(a, r"""try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('admin list: ' + String(e)));
  await pg.goto(pathToFileURL(file).href + '?wide'); await pg.waitForSelector('#side .drow');
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable', { timeout: 5000 });
  ok(await pg.locator('.ctable tbody tr').count() >= 5, 'at a computer an admin\'s Clients row opens the client table, not the Today cards');
  await pg.close(); } catch (e) { ok(false, 'at a computer an admin\'s Clients row opens the client table (could not: ' + String(e).slice(0, 120) + ')'); }
""" + a)
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)

b = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
s2 = load(b).rstrip('\n')
assert s2.count('## perch 12 (4 Dec 2026)') == 1
save(b, s2 + "\n- Third part, found while taking the screenshots: at a computer an admin's Clients row opened the Today cards (an admin's list starts on Today); it now opens the client table, since Today has its own column on the computer Home. gate_perch1.mjs +1 check.\n")
print('ok')
