"""1525b, on top of 1525 (7de5085), after the verify: (1) the Perch link adds ?p= only while a client's page is showing
(currentProject outlives the profile on every screen except Home); (2) build 1339's light/dark switch stays in the bar
on every phone - in a phone browser tab (430px and under, not installed) the Perch button steps out of the bar instead
(the menu's Perch row is there); the installed app and computers keep both. Exact-match edits."""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
I = os.path.join(base, 'index.html')
G = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'scripts', 'gate_1525.mjs')
L = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')
F = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'docs', 'FEATURES.md')

def sub(s, old, new):
    c = s.count(old); assert c == 1, (old[:90], c); return s.replace(old, new)

s = open(I, encoding='utf8', newline='').read()
s = sub(s, "    _perch.href = (window.CR_PERCH_URL || '/perch/') + (currentProject && currentProject.id ? '?p=' + encodeURIComponent(currentProject.id) : '');",
           "    var _pv = document.getElementById('projectView');   /* 1525b: the client only while its page is showing */\n    _perch.href = (window.CR_PERCH_URL || '/perch/') + (_pv && _pv.style.display !== 'none' && currentProject && currentProject.id ? '?p=' + encodeURIComponent(currentProject.id) : '');")
s = sub(s, """/* 1525: a phone in a browser tab keeps the menu and + in the bar, so with Perch added the
   portal name had 76px and was cut ("Commu"). There the light/dark switch steps out of the
   bar; Menu > Appearance is the switch on a phone. The installed app (+ and menu in the
   bottom bar) and every computer keep it in the bar. */
@media (max-width:430px){ body:not(.standalone) #cr-hd2-bar #cr-dark-toggle{ display:none; } }""",
"""/* 1525b: a phone in a browser tab keeps the menu and + in the bar, so with Perch added the
   portal name had 76px and was cut ("Commu"). There Perch steps out of the bar (the menu's
   Perch row is one tap away) and build 1339's light/dark switch stays. The installed app
   (+ and menu in the bottom bar) and every computer show both. */
@media (max-width:430px){ body:not(.standalone) #cr-hd2-bar #cr-hd2-perch{ display:none; } }""")
s = sub(s, "anywhere else it opens Perch\\u2019s home. The menu\\u2019s Perch row and the Photo Album\\u2019s Open in Perch still work.' }",
           "anywhere else it opens Perch\\u2019s home. On a phone it is in the installed app\\u2019s bar; in a phone\\u2019s web browser use the menu\\u2019s Perch row. The menu\\u2019s Perch row and the Photo Album\\u2019s Open in Perch still work.' }")
open(I, 'w', encoding='utf8', newline='').write(s)

g = open(G, encoding='utf8', newline='').read()
g = sub(g, "      const { page, errs } = ctx;\n", "      const { page, errs } = ctx;\n      if (w === 390) await page.evaluate(() => document.body.classList.add('standalone'));   /* 1525b: phones use the installed app */\n")
g = sub(g, """        ok(await page.evaluate(DT) === false, `G  390 ${tn} browser tab: the light/dark switch is out of the bar (Menu > Appearance)`);
        await page.evaluate(() => document.body.classList.add('standalone')); await wait(page, 600);
        for (const c of ['retail', 'insurance', 'community']) {
          await showCrm(page, c); await wait(page, 1500);
          const g = await page.evaluate(STATE); const dt = await page.evaluate(DT);
          ok(dt && g.shown && g.onTop && g.clip <= 0, `G  390 ${tn} installed app ${c}: switch and Perch both in the bar, "${g.h1}" not clipped`, { dt, g });
        }
        await page.evaluate(() => document.body.classList.remove('standalone')); await showCrm(page, 'retail'); await wait(page, 1200);""",
"""        for (const c of ['retail', 'insurance', 'community']) {
          await showCrm(page, c); await wait(page, 1500);
          const g = await page.evaluate(STATE); const dt = await page.evaluate(DT);
          ok(dt && g.shown && g.onTop && g.clip <= 0, `G  390 ${tn} installed app ${c}: switch and Perch both in the bar, "${g.h1}" not clipped`, { dt, g });
        }
        await page.evaluate(() => document.body.classList.remove('standalone')); await wait(page, 600);
        for (const c of ['retail', 'insurance', 'community']) {
          await showCrm(page, c); await wait(page, 1500);
          const g = await page.evaluate(STATE); const dt = await page.evaluate(DT);
          ok(dt && !g.shown && g.clip <= 0, `G  390 ${tn} browser tab ${c}: build 1339's light/dark switch stays in the bar, Perch steps out (the menu row), "${g.h1}" not clipped`, { dt, g });
        }
        await page.evaluate(() => document.body.classList.add('standalone')); await showCrm(page, 'retail'); await wait(page, 1200);""")
g = sub(g, """      await page.evaluate(() => window.showHome()); await wait(page, 1200);
      ok(await CLICK(page) === '/perch/', `C  ${w} ${tn} back on Home the link is Perch's home again`);""",
"""      /* 1525b: another screen after a client (currentProject outlives the profile) - the link is Perch's home */
      await page.evaluate(() => window.showCardinalTruth()); await wait(page, 1500);
      ok(await CLICK(page) === '/perch/', `C  ${w} ${tn} on the Insurance hub after a client, the link is Perch's home (not the last client)`);
      await page.evaluate(() => window.showHome()); await wait(page, 1200);
      ok(await CLICK(page) === '/perch/', `C  ${w} ${tn} back on Home the link is Perch's home again`);""")
open(G, 'w', encoding='utf8', newline='').write(g)

l = open(L, encoding='utf8', newline='').read()
l = l.rstrip('\n') + "\n- 2026-12-06 · build 1525b · after the verify, two fixes to 1525 (same build number, not shipped yet): (1) the Perch link adds ?p= only while #projectView is showing - currentProject outlives the profile on every screen except Home, so from the Insurance hub, Production, the calendar etc. it opened the last client; (2) build 1339's light/dark switch is no longer moved: in a phone browser tab (430px and under, not installed) the Perch button steps out of the bar instead (the menu's Perch row is one tap away); the installed app and computers show both. gate_1525 runs 390 as the installed app, checks both phone modes, and checks the Insurance hub after a client. gate_1339 back to its 1524 result. Script: patch_1525b.py.\n"
open(L, 'w', encoding='utf8', newline='').write(l)
print('1525b patched')
