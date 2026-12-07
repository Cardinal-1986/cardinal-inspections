"""1525c, on top of 1525b: Theo 6 Dec "Can you make the perch button more noticeable? Maybe color it good or yellow?"
The header Perch button is a solid gold disc (#c9a227, the app's existing badge gold) with a near-black camera
(#161616, 7.5:1), and a darker gold rim (#7a5f0e) so the disc still has an edge on the light header. Same in every
CRM and both themes; hover keeps the gold. Two ids out-rank every .cr-ib skin rule. Exact-match edits."""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
I = os.path.join(base, 'index.html')
G = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'scripts', 'gate_1525.mjs')
L = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')

def sub(s, old, new):
    c = s.count(old); assert c == 1, (old[:90], c); return s.replace(old, new)

s = open(I, encoding='utf8', newline='').read()
s = sub(s, "#cr-hd2-bar #cr-hd2-perch .cri{ width:18px; height:18px; }",
"""#cr-hd2-bar #cr-hd2-perch .cri{ width:18px; height:18px; }
/* 1525c (Theo: "make the perch button more noticeable? Maybe color it good or yellow?"): a solid gold disc, the app's badge
   gold, near-black camera 7.5:1, a darker rim so it keeps an edge on the light header. Every CRM, both themes. */
body #cr-hd2-bar #cr-hd2-perch, body #cr-hd2-bar #cr-hd2-perch:hover{ --cr-stack:"1525c: the one gold button, over the shared .cr-ib skins on purpose";
  background:#c9a227; border:1px solid #7a5f0e; color:#161616;
  box-shadow:0 2px 6px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.35); }""")
s = sub(s, "anywhere else it opens Perch\\u2019s home. On a phone",
           "anywhere else it opens Perch\\u2019s home. It is gold, so it is easy to find. On a phone")
open(I, 'w', encoding='utf8', newline='').write(s)

g = open(G, encoding='utf8', newline='').read()
g = sub(g, "svg: !!b.querySelector('svg'), ink:", "bg: cs.backgroundColor, svg: !!b.querySelector('svg'), ink:")
g = sub(g, "        ok(s.ink >= 4.5, `D  ${w} ${tn} ${c}: icon ink ${s.ink}:1 on its composited ground (>= 4.5)`, s);",
"""        ok(s.ink >= 4.5, `D  ${w} ${tn} ${c}: icon ink ${s.ink}:1 on its composited ground (>= 4.5)`, s);
        ok(s.bg === 'rgb(201, 162, 39)', `H  ${w} ${tn} ${c}: the Perch button is gold (1525c, Theo: "more noticeable")`, s.bg);""")
open(G, 'w', encoding='utf8', newline='').write(g)

l = open(L, encoding='utf8', newline='').read()
l = l.rstrip('\n') + "\n- 2026-12-06 · build 1525c · Theo: \"Can you make the perch button more noticeable? Maybe color it good or yellow?\" The header Perch button is a solid gold disc (#c9a227, the badge gold already in the app) with a #161616 camera and a #7a5f0e rim, every CRM and both themes, hover included; `body #cr-hd2-bar #cr-hd2-perch` (two ids) out-ranks the .cr-ib skins, marked --cr-stack. gate_1525 adds H (background is the gold) beside D (icon ink >= 4.5 on its composited ground). Script: patch_1525c.py.\n"
open(L, 'w', encoding='utf8', newline='').write(l)
print('1525c patched')
