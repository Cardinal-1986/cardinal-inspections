import io, os, subprocess

# perch 10b: Theo, 5 Dec 2026, on his ultrawide, with a screenshot of a plain left-hand navigation: "If we could have
# the left side menu like this. No list of clients and addresses." perch 10a took the client list out of the phone and
# iPad menus but kept it in a computer's side panel (wider than 1100px with a mouse): Nearby / Recent / A-Z, a stage
# picker and up to 60 client rows with their addresses. 10b takes it out there too, so the panel is the menu on every
# screen. The full list, its sorting and its stage filter stay on the Clients page, one tap away on the Clients row.
# Nothing changes on a phone or an iPad. Run from the repo root, on origin/main's own files, after a fresh fetch:
#   git fetch origin; git checkout -B claude/perch-10b origin/main
#   python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch10b.py
ROOT = os.getcwd()
FILES = ['perch/index.html', '.claude/skills/cardinal-build/scripts/gate_perch1.mjs', '.claude/skills/cardinal-build/docs/cardinal_build_log.md']
def git(*a):
    r = subprocess.run(['git', '-C', ROOT] + list(a), capture_output=True)
    assert r.returncode == 0, (a, r.stderr[:300]); return r.stdout.decode('utf-8')
# The base check. The first cut of this branch (from 9679507 at 11:04) fell one commit behind when Build 1518 (a95e573)
# reached main at 11:12, and both builds add their build-log entry right after perch 10a, so the PR would have been
# 'dirty'. So: refuse a branch that is behind origin/main, and refuse any target file that is not origin/main's own
# blob (that also refuses a second run on files this script already patched).
top = git('rev-parse', '--show-toplevel').strip()
assert os.path.normcase(os.path.abspath(top)) == os.path.normcase(os.path.abspath(ROOT)), ('run this from the repo root', top, ROOT)
behind = int(git('rev-list', '--count', 'HEAD..origin/main').strip())
assert behind == 0, ('the branch is %d commit(s) behind origin/main - restore the three files from git, then '
                     'git checkout -B claude/perch-10b origin/main (never stash), then run this again' % behind)
for p in FILES:
    disk, mainb = git('hash-object', '--no-filters', p).strip(), git('rev-parse', 'origin/main:' + p).strip()
    assert disk == mainb, ('%s is not origin/main\'s own file (already patched, or patched on an older base) - '
                           'restore it with git checkout -- %s first' % (p, p))
def load(p): return io.open(os.path.join(ROOT, p), encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s):
    full = os.path.join(ROOT, p); tmp = full + '.tmp10b'
    assert '\r' not in s, p
    with io.open(tmp, 'w', encoding='utf-8', newline='') as f: f.write(s)
    os.replace(tmp, full)
def sub(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:90]); return s.replace(a, b)
def cut(s, start, stop, must, lines):
    """remove s[start:stop) after checking it is exactly the block we mean"""
    assert s.count(start) == 1 and s.count(stop) == 1, (s.count(start), s.count(stop), start[:60])
    a = s.index(start); b = s.index(stop); assert a < b
    seg = s[a:b]
    for m in must: assert seg.count(m) == 1, (m, seg.count(m))
    assert seg.count('\n') == lines, (seg.count('\n'), lines, seg[:200])
    return s[:a], seg, s[b:]

# ---- perch/index.html ------------------------------------------------------------------------------------
P = 'perch/index.html'
s = load(P); s0 = s
assert 'perch 10b' not in s, 'already patched - restore the perch 10a files first'
assert "var PERCH_BUILD = 'perch 10a · iPhone menu fix · 2026-12-05';" in s, 'this is not the perch 10a file'
GONE = ['drawerClients', 'drawerRepaint', 'drawerNearby', 'listInMenu', 'MOUSE_MQ', 'DRAWER_MAX', 'DESK_MAX',
        'dsort', 'dpid', 'dStage', 'dclients', 'dlist', 'dchips', 'drow', 'dnone']
before = dict((k, s.count(k)) for k in GONE)
assert all(before.values()), before

# 1. the styles that only the menu's client list used: its chips and picker (.dchips), its rows (.drow), its empty line (.dnone)
head, seg, tail = cut(s, '.drawer .dchips{', '.drawer .who .av{',
  ['.drawer .dchips{', '.drawer .dchips .chip{', '.drawer .dchips select{', '.drow{', '.drow i{', '.drow b{', '.drow small{', '.drow > span{', '.drow[aria-current="true"]{', '.drawer .dnone{'], 10)
assert all(l.startswith('.drawer .dchips') or l.startswith('.drow') or l.startswith('.drawer .dnone') for l in seg.split('\n')[:-1]), seg
s = head + "/* perch 10b: the menu has no client list on any screen, so the styles for its rows, sort chips and stage picker went with it */\n" + tail

# 2. the functions that built and repainted that list (perch 8 drawer, perch 9 desk panel)
head, seg, tail = cut(s, "/* perch 8: the drawer's client rows use the list's own sorter and stage filter", "/* perch 9: one menu, two homes",
  ['var DRAWER_MAX = 8, DESK_MAX = 60;\n', 'function drawerClientsHtml(){\n', 'function drawerClientsBlock(){\n', 'function drawerRepaint(){', 'function drawerNearby(){\n'], 27)
assert seg.count('function ') == 4, seg.count('function ')
s = head + tail

# 3. the menu: no Clients block, on a computer either
s = sub(s, "/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk.\n"
  "   perch 10a (Theo, 5 Dec: \"there shouldn't be a list of clients on the menu bar\"): the client list, its chips and\n"
  "   its stage picker are a computer's side panel only (listInMenu); on a phone or an iPad the menu is the menu itself. */\n",
  "/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk.\n"
  "   perch 10a (Theo, 5 Dec: \"there shouldn't be a list of clients on the menu bar\"): no client list on a phone or an iPad.\n"
  "   perch 10b (Theo, 5 Dec, at his computer, with a screenshot of a plain left-hand navigation: \"No list of clients and\n"
  "   addresses\"): none on a computer either. The menu is the menu on every screen; the full list, its sorting and its\n"
  "   stage filter live on the Clients page, one tap away on the Clients row. */\n")
s = sub(s, "    (listInMenu() ? '<div class=\"lab\">Clients</div><div id=\"dclients\">' + drawerClientsBlock() + '</div>' : '') +\n", "")

# 4. the menu's handlers for the list (a sort chip, a client row, the stage picker) - only the menu rows are left
s = sub(s, "    var c = e.target.closest('[data-dsort],[data-dpid]');\n"
  "    if(c && c.dataset.dsort){ if(c.dataset.dsort === 'nearby') return drawerNearby(); S.sort = c.dataset.dsort; return drawerRepaint(); }\n"
  "    if(c && c.dataset.dpid){ var id = c.dataset.dpid; S.from = S.view === 'home' ? 'home' : S.view === 'recents' ? 'recents' : 'list'; closeOver(); return openClient(id); }\n", "")
s = sub(s, "  d.addEventListener('change', function(e){ if(e.target && e.target.id === 'dStage'){ S.stage = e.target.value; if(S.stage && S.sort === 'today') S.sort = 'recent'; drawerRepaint(); var n = document.getElementById('dStage'); if(n) n.focus(); } });\n", "")

# 5. 10a's mouse test only decided whether the list showed; with no list anywhere it has nothing left to decide
s = sub(s, "/* perch 10a: a computer is a wide screen with a mouse. A touch iPad held sideways (Theo's is 1194px) is wide enough\n"
  "   for the side panel, and there the panel is the menu only, as on a phone. */\n"
  "var MOUSE_MQ = window.matchMedia ? window.matchMedia('(hover:hover) and (pointer:fine)') : null;\n"
  "function listInMenu(){ return isDesk() && !!(MOUSE_MQ && MOUSE_MQ.matches); }\n",
  "/* perch 10b: a touch iPad held sideways (Theo's is 1194px) gets the side panel too; it is the same menu with a mouse or a\n"
  "   finger, so 10a's mouse test (which only decided whether the client list showed) is gone. */\n")

# 6. the panel no longer marks the open client (it has no client rows); the Clients row is marked instead, as before
s = sub(s, "  var cur = d.querySelector('.drow[data-dpid=\"' + String(S.pid || '').replace(/\"/g, '') + '\"]'); if(cur && (S.view === 'profile' || S.view === 'gallery')) cur.setAttribute('aria-current', 'true');\n", "")
# 7. the phone menu focuses its first row (it has had no client rows since 10a)
s = sub(s, "  (d.querySelector('.drow') || d.querySelector('.mrow')).focus();\n", "  d.querySelector('.mrow').focus();\n")
s = sub(s, "var PERCH_BUILD = 'perch 10a · iPhone menu fix · 2026-12-05';", "var PERCH_BUILD = 'perch 10b · computer menu without the client list · 2026-12-05';")

after = dict((k, s.count(k)) for k in GONE)
assert not any(after.values()), after          # nothing that served the list is left, not even in a comment
# the CSS note, the menu note (twice: its own line and the 10a line beside it is unchanged), the iPad note, the label
assert s.count('perch 10b') == 4, s.count('perch 10b')
assert s.count('function wireMenu(d){') == 1 and s.count("closeOver(); go(t.dataset.go, t.dataset.what); });\n}\n") == 1
assert s.count('function menuHtml(){') == 1 and s.count("'<div class=\"lab\">Work</div>' +") == 1
# what the Clients page uses is untouched: its sorter, its stage sheet, the Nearby finder, the list itself
for k in ['function shownClients(){', 'function openStageSheet(){', 'function nearby(){', 'function renderList(){', 'function rowsHtml(', 'function paintSide(){', 'function openMenu(){']:
    assert s.count(k) == 1 and s0.count(k) == 1, k
removed = len(s0) - len(s)
assert 4000 < removed < 6500, removed
save(P, s)

# ---- the gate --------------------------------------------------------------------------------------------
G = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(G); g0 = g
assert 'perch 10b' not in g, 'already patched - restore the perch 10a gate first'
g = sub(g, "   to tap and close it. The computer side panel keeps its client list (checked at a desk below). */\n",
  "   to tap and close it. Since perch 10b the computer side panel has no client list either (checked at a desk below). */\n")
# the desk chat: a client opened from a side-panel row; there are none now, so it opens from the Clients page
g = sub(g, "  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');\n"
  "  const d0 = await pg.locator('#chat').count();\n"
  "  await pg.click('#side .drow[data-dpid=\"a1\"]'); await pg.waitForSelector('#chat .cmsg');\n",
  "  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');\n"
  "  const d0 = await pg.locator('#chat').count();\n"
  "  /* perch 10b: the panel has no client rows; a client opens from the Clients page, through the panel's Clients row */\n"
  "  await pg.click('#side [data-go=\"list\"]'); await pg.waitForSelector('#rows .client'); await pg.click('[data-pid=\"a1\"]'); await pg.waitForSelector('#chat .cmsg');\n")
g = sub(g, "  await pg.click('#side .drow[data-dpid=\"c3\"]'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);\n",
  "  await pg.click('#side [data-go=\"list\"]'); await pg.waitForSelector('#rows .client'); await pg.click('[data-pid=\"c3\"]'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);\n")
# the desk layout: the six checks that required the side panel to carry the list retire (it lists every client; it keeps
# its list, chips and stage filter; A-Z sorts it; the stage filter narrows it; its picker is 16px; the open client is
# marked in it) and five checks of the menu-only panel replace them. Each new one is red on perch 10a.
A = "/* perch 9: the desk layout */\n"
Z = ("  ok(await pg.locator('#side').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-side'))), 'narrowed to a phone, the panel is gone');\n"
     "  await pg.close(); }\n")
assert g.count(A) == 1 and g.count(Z) == 1 and g.index(A) < g.index(Z)
old = g[g.index(A):g.index(Z) + len(Z)]
assert old.count('ok(') == 8, old.count('ok(')
for t in ["'the side panel lists every client and the Menu button is not needed'", "'the computer side panel keeps its client list, with Nearby, Recent, A–Z and a stage filter'",
          "'A–Z sorts the side panel by name'", "'the stage filter narrows the side panel'", "'the side panel stage picker is 16px, so a touch screen never zooms in on it (perch 10a)'",
          "'opening a client keeps the panel, with that client marked'"]:
    assert old.count(t) == 1, t
NEWD = r"""/* perch 9: the desk layout.
   perch 10b (Theo, 5 Dec, at his computer, with a screenshot of a plain left-hand navigation: "If we could have the left
   side menu like this. No list of clients and addresses."): on a computer too the side panel is the menu only. The 10a
   checks that it kept the list, its A–Z, its stage filter and its 16px picker retire; the list, its sorting and its
   stage filter are checked on the Clients page instead, one tap away on the Clients row in the panel. */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 3440, height: 1440 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const m = await pg.evaluate(() => { const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.width)]; }; return { side: r(document.getElementById('side')), wrap: r(document.querySelector('.wrap')), menu: getComputedStyle(document.getElementById('menuBtn')).display, scrim: !!document.getElementById('scrim') }; });
  ok(m.side[0] === 0 && m.side[1] === 340 && m.wrap[0] >= 340 && m.wrap[1] > 2800 && !m.scrim, 'at a desk the menu is a fixed side panel and the page takes the rest of the width', m);
  /* what the panel holds, at each width, with a mouse (the gate's default context is a mouse, and the check says so) */
  const PANEL = () => { const d = document.getElementById('side'); if (!d) return null; const t = d.innerText, labs = [...d.querySelectorAll('.lab')].map(l => l.textContent.trim()), first = d.querySelector('.mrow'), who = d.querySelector('.who');
    return { w: innerWidth, mouse: matchMedia('(hover:hover) and (pointer:fine)').matches, menuBtn: getComputedStyle(document.getElementById('menuBtn')).display, rows: d.querySelectorAll('.drow,[data-dpid]').length, chips: d.querySelectorAll('.chip,[data-dsort]').length, sel: d.querySelectorAll('select,input').length,
      lab: labs.includes('Clients'), firstLab: labs[0], names: /Test (Alder|Birch|Cedar|Dogwood|Elm|Fir|Gum)/.test(t), addr: /Alder Way|Birch Rd|Cedar Ct|Dayton|Kettering|Vandalia|Troy/.test(t),
      mrows: [...d.querySelectorAll('.mrow')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), gap: Math.round(first.getBoundingClientRect().top - who.getBoundingClientRect().bottom) }; };
  const panels = [];
  for (const [w, h] of [[1194, 834], [1440, 900], [1720, 1000], [3440, 1440]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); panels.push(await pg.evaluate(PANEL)); }
  ok(panels.length === 4 && panels.every(p => p && p.mouse && p.menuBtn === 'none' && p.rows === 0 && p.chips === 0 && p.sel === 0 && !p.lab && !p.names && !p.addr && p.firstLab === 'Work' && p.gap <= 60 && p.mrows === 'Clients|Recents|Map|Checklists|To OK|Showcase|Cardinal app|Sign out'), 'on a computer with a mouse, at 1194, 1440, 1720 and 3440, the side panel is the menu only: no Clients heading, no sort chips, no stage picker, no client names or addresses, and the Work rows sit right under the name (perch 10b)', panels);
  /* Sign out is on the screen without scrolling the panel, and nothing covers it */
  const SIGNOUT = () => { const d = document.getElementById('side'), b = d.querySelector('[data-go="signout"]').getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { w: innerWidth, h: innerHeight, top: Math.round(b.top), bottom: Math.round(b.bottom), scrolled: d.scrollTop, hit: !!(at && at.closest('[data-go="signout"]')) }; };
  const outs = [];
  for (const [w, h] of [[3440, 1440], [1720, 1000]]) { await pg.setViewportSize({ width: w, height: h }); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow'); outs.push(await pg.evaluate(SIGNOUT)); }
  ok(outs.length === 2 && outs.every(o => o.scrolled === 0 && o.top >= 0 && o.bottom <= o.h && o.hit), 'Sign out is on the screen without scrolling the panel at 3440x1440 and 1720x1000, and nothing covers it (perch 10b)', outs);
  /* the Clients row is the way to the full list: every client, once, in the page and not again in the panel */
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('#rows .client');
  const lst = await pg.evaluate(() => ({ h1: document.querySelector('.top h1').textContent, page: document.querySelectorAll('#rows .client').length, panel: document.querySelectorAll('#side .drow,#side [data-dpid]').length, cur: !!document.querySelector('#side [data-go="list"][aria-current="page"]'), n: (document.querySelector('#side [data-go="list"] .n') || {}).textContent }));
  ok(lst.h1 === 'Clients' && lst.page === 7 && lst.panel === 0 && lst.cur && lst.n === '7', 'at 1720x1000 the Clients row in the panel (with its count, 7) opens the Clients page with all 7 clients, listed once: in the page, not again in the panel (perch 10b)', lst);
  /* its sorting and stage filter work there, at a desk, and the panel stays the menu while they repaint the page */
  await pg.click('[data-sort="az"]'); const az = await pg.locator('#rows .client .l1 b').allInnerTexts(); const azOn = await pg.locator('[data-sort="az"][aria-pressed="true"]').count();
  await pg.click('#stageChip'); await pg.click('#pick [data-stage="Lost"]'); const lost = await pg.locator('#rows .client .l1 b').allInnerTexts();
  await pg.click('#stageChip'); await pg.click('#pick [data-stage=""]'); const back = await pg.locator('#rows .client').count();
  const panel2 = await pg.evaluate(() => document.querySelectorAll('#side .drow,#side [data-dpid],#side [data-dsort],#side select').length);
  ok(az.length === 7 && az.join('|') === az.slice().sort((x, y) => x.localeCompare(y)).join('|') && azOn === 1 && lost.join('|') === 'Test Elm' && back === 7 && panel2 === 0, 'at a desk A–Z sorts the Clients page by name and its Stage sheet narrows it to Lost and back to all 7, while the panel stays the menu only (perch 10b)', { az, azOn, lost, back, panel2 });
  await pg.click('[data-sort="recent"]');
  await pg.click('[data-pid="c3"]'); await pg.waitForSelector('.status');
  const prof = await pg.evaluate(() => ({ side: document.querySelectorAll('#side').length, cur: [...document.querySelectorAll('#side [aria-current]')].map(e => e.textContent.replace(/\d+$/, '').trim()).join('|'), rows: document.querySelectorAll('#side .drow,#side [data-dpid]').length }));
  ok(prof.side === 1 && prof.cur === 'Clients' && prof.rows === 0, 'opening a client keeps the panel as the menu, with Clients marked and no client rows (perch 10b)', prof);
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(250);
  ok(await pg.locator('#side').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-side'))), 'narrowed to a phone, the panel is gone');
  await pg.close(); } catch (e) { ok(false, 'the perch 10b desk checks could not run on this build: ' + String(e).slice(0, 160)); }
"""
assert chr(92) + 'u' not in NEWD   # no unicode escapes in the gate code
g = g.replace(old, NEWD)
assert g.count("(perch 10b)'") == 5, g.count("(perch 10b)'")
assert "#side .drow[" not in g and "waitForSelector('#side .drow')" not in g
# 121 checks on 10a: six retire, five arrive
assert g.count("ok(") == g0.count("ok(") - 8 + 8, (g.count("ok("), g0.count("ok("))   # 8 checks in the old block; 7 checks + the could-not-run line in the new
save(G, g)

# ---- the build log ---------------------------------------------------------------------------------------
L = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
lg = load(L); assert lg.endswith('.\n') and not lg.endswith('\n\n') and lg.count('## perch 10b') == 0 and lg.count('## perch 10a') == 1
main_lg = git('show', 'origin/main:' + L).replace('\r\n', '\n')
assert lg == main_lg, 'the build log is not origin/main\'s - the 10b entry must go after main\'s newest entry, not after perch 10a'
HEADS = [l for l in lg.split('\n') if l.startswith('## ')]
H10A = '## perch 10a (5 Dec 2026) - iPhone menu fix'
assert HEADS.count(H10A) == 1, H10A
LINE = ("## perch 10b (5 Dec 2026) - computer menu without the client list\n\n"
  "- Theo, 5 Dec, at his ultrawide, with a screenshot of CompanyCam's plain left-hand navigation: \"If we could have the left side menu like this. No list of clients and addresses.\" "
  "perch 10a had taken the client list out of the phone and iPad menus but kept it in a computer's side panel (wider than 1100px with a mouse): Nearby/Recent/A-Z chips, a stage picker and up to 60 client rows with addresses, above the menu. "
  "10b takes it out there too, so the side panel is the menu on every screen - name, Work (Clients with its count, Recents, Map, Checklists, To OK), Show off (Showcase), Cardinal app, Sign out - with the Work rows right under the name and Sign out on screen without scrolling at 1720x1000. "
  "The full list, its sort chips and its Stage sheet stay on the Clients page, one tap away on the Clients row. Removed with the list because nothing else used them: listInMenu() and its mouse media query, drawerClientsHtml/drawerClientsBlock/drawerRepaint/drawerNearby, the menu's chip/row/stage handlers, the panel's open-client marker and the .dchips/.drow/.dnone styles (4,364 characters out). "
  "Unchanged: phones and iPads (no list since 10a), the panel's 340px width, the colours. Not in this build: a CompanyCam-style Home in the middle and an assistant panel on the right (Theo likes their middle; planned as later branch builds). "
  "gate_perch1.mjs: the 6 desk checks that needed the list in the panel retire (it lists every client; keeps its chips and stage filter; A-Z sorts it; the stage filter narrows it; its picker is 16px; the open client is marked in it), 5 added (menu only at 1194/1440/1720/3440 with a mouse, Work rows under the name; Sign out on screen unscrolled at 1720x1000 and 3440x1440; the Clients row opens all 7 clients once; A-Z and the Stage sheet work on the Clients page at a desk; an open client keeps the panel with Clients marked), and the desk chat check opens its clients from the Clients page: "
  "120/120 on 10b; on 10a (origin/main's perch/index.html, the same file at 9679507 and a95e573) 115/120, exactly the 5 new checks red - on 10a the Clients page itself already worked (all 7 clients, A-Z, Stage), so those checks are red there because the panel still carried the list, not because of the page (10a's own gate on 10a: 121/121). "
  "A WebKit run from the session scratchpad (10a's webkit_check2 with its 2 computer checks replaced by 9: menu only, Sign out unscrolled, the Clients row opens every client, at 1194x834, 1720x1000 and 3440x1440 with a mouse): 59/59 on 10b, 51/59 on 10a (Sign out already fitted at 3440x1440 on 10a with 9 made-up clients). "
  "Re-cut on a95e573 (Build 1518, which reached main 8 minutes after this branch was first cut from 9679507), so this entry follows 1518's instead of conflicting with it; "
  "patch_perch10b.py now refuses a branch behind origin/main or any file that is not main's own. "
  "Not run: Theo's monitor and a real computer browser.")
assert '\r' not in LINE
# --measure: patch the app and the gate only, to measure them; the build log line is written on the real run
import sys
if '--measure' in sys.argv:
    print('perch 10b measured run: index.html (-%d chars), gate_perch1.mjs; build log NOT written' % removed); sys.exit(0)
assert 'GATE_RESULT' not in LINE and 'WEBKIT_RESULT' not in LINE, 'put the measured gate and WebKit results in the build log line first'
new = lg + '\n' + LINE + '\n'
# the log check: the entry is a pure append after main's newest entry, so the PR cannot conflict with main as it stands
NH = [l for l in new.split('\n') if l.startswith('## ')]
assert new.startswith(main_lg) and NH[:-1] == HEADS and NH[-1] == LINE.split('\n')[0], NH[-3:]   # main's entries, 1518 included, all stay above 10b
save(L, new)
num = git('diff', '--numstat', 'origin/main', '--', L).split()
assert num[:2] == ['4', '0'], num   # four lines added (blank, heading, blank, the entry), none removed
print('perch 10b patched: index.html (-%d chars), gate_perch1.mjs, build log (entry after "%s")' % (removed, HEADS[-1]))
