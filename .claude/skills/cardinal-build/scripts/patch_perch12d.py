import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# perch 12, fourth part: the Mac's review of 9743a4c (4 Dec).
# 1. By shot at a computer: every missing shot was its own heading and its own one-tile row, so a new job's
#    14 shots made a long column of mostly empty space. At a computer, missing shots that sit next to each
#    other now share one grid, each tile carrying its shot's name. The phone keeps the deck's look.
sub("function tradesWaiting(p){",
    "function shotName(k){ var hit = ''; Object.keys(SHOTS).some(function(tr){ return SHOTS[tr].some(function(l){ if(slug(tr) + '.' + slug(l) === k){ hit = l; return true; } return false; }); }); return hit; }\n"
    "function tradesWaiting(p){")
sub("  var html = '', last = '', many = {}; need.forEach(function(x){ many[x.trade] = 1; });\n",
    "  var html = '', last = '', many = {}; need.forEach(function(x){ many[x.trade] = 1; });\n"
    "  var desk = isDesk(), run = [];\n"
    "  var flush = function(){ if(!run.length) return; html += '<p class=\"day\">' + (run.length === 1 ? '1 shot' : run.length + ' shots') + ' not taken yet</p><div class=\"grid\">' + run.join('') + '</div>'; run = []; };\n")
sub("    if(Object.keys(many).length > 1 && x.trade !== last){ html += '<p class=\"trade\">'",
    "    if(Object.keys(many).length > 1 && x.trade !== last){ flush(); html += '<p class=\"trade\">'")
sub("    var rows = by[x.key] || [];\n    html += '<p class=\"day\">'",
    "    var rows = by[x.key] || [];\n"
    "    if(desk && !rows.length){ run.push('<button class=\"takeit\" data-shot=\"' + esc(x.key) + '\" aria-label=\"Upload: ' + esc(x.label) + '\">' + ICON.img + 'Upload<small>' + esc(x.label) + '</small></button>'); return; }\n"
    "    flush();\n"
    "    html += '<p class=\"day\">'")
sub("  if(wait.length) html += '<div class=\"empty\">The '",
    "  flush();\n  if(wait.length) html += '<div class=\"empty\">The '")
sub(".takeit svg{width:20px;height:20px}\n",
    ".takeit svg{width:20px;height:20px}\n"
    ".takeit small{display:block;max-width:100%;padding:0 12px;font-weight:600;font-size:13px;line-height:1.3;color:var(--ink);text-align:center}\n")

# 2. A 3440-wide monitor: Home stopped at 2,372 px and left ~1,070 px blank while the search bar and date ran
#    the full width. The client cards now take the width (they grow a little on very wide screens so they do
#    not shrink to stamps), and Today/Updates widens past 2,200 px. Left-aligned, like every other page.
sub(".dgrid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:28px;align-items:start;max-width:2000px}",
    ".dgrid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:28px;align-items:start}")
sub("body.has-side .dhome .reel{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));",
    "body.has-side .dhome .reel{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(250px,13vw,340px),1fr));")
sub("@media (max-width:1399px){ .dgrid{grid-template-columns:minmax(0,1fr) 320px} }\n",
    "@media (max-width:1399px){ .dgrid{grid-template-columns:minmax(0,1fr) 320px} }\n"
    "@media (min-width:2200px){ .dgrid{grid-template-columns:minmax(0,1fr) 440px} }\n")

# 3. Phone: the bottom bar's To OK looked live while Home's To OK button said Soon. It now carries the same
#    tag; it still opens the page that says what is coming, so it is not dimmed like a dead button.
sub("'<button class=\"tab\" data-go=\"soon\" data-what=\"To OK\"'",
    "'<button class=\"tab soon\" data-go=\"soon\" data-what=\"To OK\"'")
sub(".mrow.soon:after{top:14px;right:12px}\n",
    ".mrow.soon:after{top:14px;right:12px}\n"
    ".tab.soon{opacity:1;position:relative}\n"
    ".tab.soon:after{top:0;right:auto;left:calc(50% + 2px)}\n")

# 4. Every photo tile was named "Open photo" to a screen reader. It now says the shot (when the photo answers
#    one), who took it and when.
sub("function tile(ph){ return '<button class=\"ph\" data-ph=\"' + esc(ph.id) + '\" aria-label=\"Open photo\">",
    "function tile(ph){ var sh = ph.shot_key ? shotName(ph.shot_key) : '';\n"
    "  return '<button class=\"ph\" data-ph=\"' + esc(ph.id) + '\" aria-label=\"' + esc('Photo' + (sh ? ': ' + sh : '') + ', ' + whoOf(ph) + ', ' + fmtTime(ph.taken_at || ph.created_at)) + '\">")
save('perch/index.html', s)

g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:90]); g = g.replace(a, b)
# the To OK tab now carries the Soon class, so the Map check names Map itself
gsub("await pg.locator('.tabbar .soon, .tabbar [data-what=\"Map\"]').count() === 0",
     "await pg.locator('.tabbar [data-go=\"map\"].soon, .tabbar [data-what=\"Map\"]').count() === 0")
gsub("ok((await page.locator('.tabbar .tab').allInnerTexts()).join('|') === 'Clients|Map|To OK|Menu' && await page.locator('.tabbar #shoot').count() === 1, 'the bar is Clients, Map, camera, To OK, Menu');\n",
     "ok((await page.locator('.tabbar .tab').allInnerTexts()).join('|') === 'Clients|Map|To OK|Menu' && await page.locator('.tabbar #shoot').count() === 1, 'the bar is Clients, Map, camera, To OK, Menu');\n"
     "ok(await page.evaluate(() => { const b = document.querySelector('.tabbar [data-what=\"To OK\"]'); return !!b && getComputedStyle(b, '::after').content === '\"Soon\"' && getComputedStyle(b).opacity === '1'; }), 'the bottom bar marks To OK \"Soon\", the same as the Home button (and it still opens the page that says what is coming)');\n")
gsub("ok(/Hangers and spacing · 1/.test(await page.locator('#gal').innerText()), 'the shot now shows its photo and 13 are left');\n",
     "ok(/Hangers and spacing · 1/.test(await page.locator('#gal').innerText()), 'the shot now shows its photo and 13 are left');\n"
     "{ const al = await page.evaluate(() => [...document.querySelectorAll('#gal .ph')].map(b => b.getAttribute('aria-label')));\n"
     "  ok(al.length > 0 && al.every(x => /^Photo/.test(x) && /20[0-9][0-9]/.test(x)) && al.some(x => /^Photo: Hangers and spacing, /.test(x)), 'a screen reader hears each photo by its shot, who took it and when, not just \"Open photo\"', al.slice(0, 2)); }\n")
gsub("  ok(t.length > 0 && t.every(x => x === 'Upload'), 'at a computer an empty shot reads Upload, not Take it', t.slice(0, 3));",
     "  ok(t.length > 0 && t.every(x => /^Upload/.test(x) && !/Take it/.test(x)), 'at a computer an empty shot reads Upload, not Take it', t.slice(0, 3));")
gsub("  await pg.click('.dtabs [data-go=\"shots\"]'); await pg.waitForSelector('.takeit');\n  const sh = ",
     "  await pg.click('.dtabs [data-go=\"shots\"]'); await pg.waitForSelector('.takeit');\n"
     "  const bs = await pg.evaluate(() => { const t = [...document.querySelectorAll('.takeit')]; const tops = t.map(b => Math.round(b.getBoundingClientRect().top));\n"
     "    return { n: t.length, grids: new Set(t.map(b => b.parentElement)).size, row1: tops.filter(x => x === tops[0]).length, named: t.filter(b => b.querySelector('small') && b.querySelector('small').textContent.length > 3).length }; });\n"
     "  ok(bs.n === 14 && bs.grids === 2 && bs.row1 >= 3 && bs.named === 14, 'at a computer By shot puts the missing shots side by side in a grid, each tile named, not one tile per row', bs);\n"
     "  const sh = ")
a = "ok(errs.length === 0, 'no page errors'"
gsub(a, """try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('ultrawide: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const uw = await pg.evaluate(() => { const c = document.querySelector('#home .dcol'), k = document.querySelector('#home .pcard'); if (!c || !k) return { missing: [c ? '' : '.dcol', k ? '' : '.pcard'].filter(Boolean).join() }; return { gap: Math.round(innerWidth - c.getBoundingClientRect().right), card: Math.round(k.getBoundingClientRect().width) }; });
  ok(!uw.missing && uw.gap <= 40 && uw.card >= 250 && uw.card <= 420, 'on a 3440-wide monitor Home runs the full width (no blank band on the right) and the client cards stay a sensible size', uw);
  await pg.close(); } catch (e) { ok(false, 'the 3440-wide Home check could not run: ' + String(e).slice(0, 120)); }
""" + a)
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)

b = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
s2 = load(b).rstrip('\n')
assert s2.count('## perch 12 (4 Dec 2026)') == 1
save(b, s2 + "\n- Fourth part, from the Mac's review of 9743a4c: at a computer By shot put each missing shot on its own one-tile row (14 rows for a new job) and now puts neighbouring missing shots side by side in one grid, each tile named; on a 3440-wide monitor Home stopped at 2,372 px and now runs the full width, the cards growing a little past 2,200 px; the phone's bottom-bar To OK carries the same Soon tag as Home's To OK button (it still opens the page that explains); photo tiles are named by shot, who and when for screen readers instead of \"Open photo\". gate_perch1.mjs +4 checks; the Map-not-Soon check now names Map itself.\n")
print('ok')
