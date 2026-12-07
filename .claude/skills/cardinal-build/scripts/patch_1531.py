"""1531 + perch 28 (Theo 7 Dec, "Own address"; audit decision 11): Perch's own address, perch.cardinalroster.com
(added to the Vercel project 7 Dec; DNS is Vercel's). Same deployment, same files: perch.cardinalroster.com/ sends
to /perch/ (vercel.json), so Perch's paths, worker scope and manifest are unchanged. The live CRM
(app.cardinalroster.com) points its three Perch doors there; any other host (tests, previews) keeps '/perch/'.
Perch on its own address points "Back to the Cardinal app" at app.cardinalroster.com. The old
app.cardinalroster.com/perch/ keeps working for phones that installed it. Exact-match edits."""
import sys, os, json
base = sys.argv[1] if len(sys.argv) > 1 else '.'
I = os.path.join(base, 'index.html'); P = os.path.join(base, 'perch', 'index.html'); V = os.path.join(base, 'vercel.json')

def sub(s, old, new):
    c = s.count(old); assert c == 1, (old[:90], c); return s.replace(old, new)

s = open(I, encoding='utf8', newline='').read()
s = sub(s, "<script>/* resolve theme before first paint: stored choice wins, else follow the OS */\n",
"""<script>/* 1531 (Theo 7 Dec, "Own address"): the live CRM's Perch doors (header, menu, album) open Perch on its own
   address, so it installs as its own app; every other host keeps the same-site /perch/ */
if(!window.CR_PERCH_URL && location.hostname === 'app.cardinalroster.com') window.CR_PERCH_URL = 'https://perch.cardinalroster.com/perch/';
</script>
<script>/* resolve theme before first paint: stored choice wins, else follow the OS */
""")
s = sub(s, ">v2026-12-07 build 1530<", ">v2026-12-07 build 1531<")
s = sub(s, "var CHANGELOG = [\n  { b: 1530,",
"var CHANGELOG = [\n  { b: 1531, d:'2026-12-07', t:'Perch has its own address', s:'The gold Perch button, the menu\\u2019s Perch row and the album\\u2019s Open in Perch now open <b>perch.cardinalroster.com</b>. Sign in to Perch once there. On a phone, open it in the browser and Add to Home Screen to get Perch as its own app. The old address still works.' },\n  { b: 1530,")
open(I, 'w', encoding='utf8', newline='').write(s)

p = open(P, encoding='utf8', newline='').read()
p = sub(p, "href=\"' + esc(window.PERCH_CRM_URL || '/') + '\"",
        "href=\"' + esc(window.PERCH_CRM_URL || (location.hostname === 'perch.cardinalroster.com' ? 'https://app.cardinalroster.com/' : '/')) + '\"")
p = sub(p, 'var PERCH_BUILD = "perch 27d · who took it on every photo; Text works · 2026-12-06";',
           'var PERCH_BUILD = "perch 28 · its own address, perch.cardinalroster.com · 2026-12-07";')
open(P, 'w', encoding='utf8', newline='').write(p)

v = open(V, encoding='utf8', newline='').read()
v = sub(v, """  "redirects": [
    {""", """  "redirects": [
    {
      "source": "/",
      "has": [
        {
          "type": "host",
          "value": "perch.cardinalroster.com"
        }
      ],
      "destination": "/perch/",
      "permanent": false
    },
    {""")
json.loads(v)
open(V, 'w', encoding='utf8', newline='').write(v)
print('1531 + perch 28 patched')
