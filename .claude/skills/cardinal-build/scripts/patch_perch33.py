# patch_perch33.py - perch 33: the window checklist (deck page 8 "one card per window", page 21 "Shoot each window. AI
# reads it."; Theo's rules 8 Dec 2026). Exact-match edits on perch/index.html, each asserted once; LF kept.
# The block itself is perch33_block.js beside this file. Usage: python patch_perch33.py [perch/index.html]
import sys, io, os

path = sys.argv[1] if len(sys.argv) > 1 else 'perch/index.html'
with io.open(path, 'r', encoding='utf-8', newline='') as f:
    src = f.read()
assert '\r\n' not in src, 'expected LF'

def sub(old, new):
    global src
    n = src.count(old)
    assert n == 1, (n, old[:120])
    src = src.replace(old, new)

# 1. the stamp
sub('var PERCH_BUILD = "perch 32b · Checklists · 2026-12-08";',
    'var PERCH_BUILD = "perch 33 · Window checklist · 2026-12-08";')

# 2. CSS: the window cards, the size line (amber = AI estimate, green = measured), the confirm sheet
sub('.cknote{margin:4px 0 10px;color:var(--muted);font-size:14px}\n',
    '.cknote{margin:4px 0 10px;color:var(--muted);font-size:14px}\n'
    '/* perch 33: the window checklist. One card per window; an AI size is amber and says "AI estimate, verify" until a measured one replaces it */\n'
    '.wsum{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:8px 0;padding:12px 14px;border-radius:8px;background:var(--slate);color:#fff}\n'
    '.wsum b{font:800 18px var(--head)}\n'
    '.wsum span{font-weight:600;font-size:14px}\n'
    '.wcard{margin:0 0 10px;padding:12px 14px;border:1px solid var(--line);border-radius:8px;background:var(--card)}\n'
    '.wcard .whead{display:flex;align-items:center;gap:8px}\n'
    '.wcard .whead b{font:800 17px var(--head)}\n'
    '.wcard .wwhere{flex:1;min-width:0;color:var(--muted);font-weight:600;font-size:14px;overflow-wrap:anywhere}\n'
    '.wcard .wrm{min-height:44px;padding:0 10px;border:0;background:none;color:var(--red-ink);font:700 14px var(--body)}\n'
    '.wcard .wphoto{display:flex;align-items:stretch;gap:8px;margin:8px 0 0}\n'
    '.wcard .wphoto .ph{flex:none;width:96px;height:72px;padding:0;border:0;border-radius:8px;overflow:hidden;position:relative}\n'
    '.wcard .wphoto .ph img{width:100%;height:100%;object-fit:cover}\n'
    '.wcard .wphoto .takeit{flex:1;flex-direction:row;aspect-ratio:auto;min-height:48px;gap:6px;border:0;border-radius:8px;background:var(--primary);color:#fff;font:700 14px var(--body)}\n'
    '.wcard .wphoto .takeit svg{width:18px;height:18px}\n'
    '.wcard .wl{margin:12px 0 6px;color:var(--muted);font:700 12px var(--body);letter-spacing:.06em;text-transform:uppercase}\n'
    '.wcard .wchips{display:flex;flex-wrap:wrap;gap:6px}\n'
    '.wcard .wroom{width:100%;box-sizing:border-box;min-height:44px;margin:8px 0 0;padding:0 12px;border:1px solid var(--line);border-radius:8px;font:600 16px var(--body);color:var(--ink);background:var(--card)}\n'
    '.wsize{margin:12px 0 0;padding:10px 12px;border-radius:8px;background:var(--bg);color:var(--muted);font-weight:600;font-size:15px}\n'
    '.wsize.est{background:var(--amber-bg);color:var(--amber-ink)}\n'
    '.wsize.meas{background:#DDEFE2;color:#14502A}\n'
    '.wsize b{margin-right:4px;font-weight:800}\n'
    '.wcard .wai{display:block;width:100%;min-height:44px;margin:8px 0 0;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:700 14px var(--body)}\n'
    '.wcard .wai[disabled]{opacity:.7}\n'
    '.werr{margin:8px 0 0;color:var(--red-ink);font-weight:600;font-size:14px}\n'
    '.wmeas{display:flex;gap:10px}\n'
    '.wmeas label{flex:1;min-width:0;color:var(--muted);font-weight:600;font-size:13px}\n'
    '.wmeas label span{display:flex;gap:6px;margin-top:4px}\n'
    '.wmeas input{flex:1;min-width:0;min-height:44px;padding:0 10px;border:1px solid var(--line);border-radius:8px;font:600 16px var(--body);color:var(--ink);background:var(--card)}\n'
    '.wmeas select{flex:none;min-height:44px;border:1px solid var(--line);border-radius:8px;font:600 15px var(--body);color:var(--ink);background:var(--card)}\n'
    '.wadd,.wsend{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;margin:0 0 10px;border-radius:8px;font:700 16px var(--body)}\n'
    '.wadd{border:1px dashed var(--muted);background:var(--card);color:var(--ink)}\n'
    '.wsend{border:0;background:var(--slate);color:#fff}\n'
    '.wsend[disabled]{opacity:.5}\n'
    '.wsheet .wline{margin:0 0 10px;color:var(--ink);font:800 17px var(--head)}\n'
    '.wsheet .wfacts{margin:0 0 12px;padding-left:20px;color:var(--ink);font-size:14px}\n'
    '.wsheet .wcf{margin:0 0 12px;padding:10px 12px;border-radius:8px;background:var(--amber-bg);color:var(--amber-ink)}\n'
    '.wsheet .wcf p{margin:0 0 8px;font-size:14px}\n'
    '.wsheet .wcf .wchips{display:flex;flex-wrap:wrap;gap:6px}\n'
    '.wsheet .big[disabled]{opacity:.55}\n')

# 3. the client page's bar: a window job with no other checklist still gets one (the way into the hub)
sub("function ckBar(p){\n  var c = ckCount(p); if(!c.m) return '';",
    "function ckBar(p){\n  var c = ckCount(p); if(!c.m) return winOn(p) ? '<button class=\"card clbar ckbar\" data-go=\"checks\" aria-label=\"Checklists, ' + esc(winCountText(p)) + '\">' + ICON.list + 'Checklists<span class=\"pill\">' + esc(winCountText(p)) + '</span>' + ICON.chev + '</button>' : '';   /* perch 33 */")

# 4. the hub: the Windows section after the shot lists
sub("(miss ? miss + (miss === 1 ? ' shot missing' : ' shots missing') : !L.length ? 'No checklists yet' :",
    "(miss ? miss + (miss === 1 ? ' shot missing' : ' shots missing') : !L.length ? (winOn(p) ? winCountText(p) : 'No checklists yet') :")
sub("  html += '<h2 class=\"cksec\">Shot lists</h2>' + byShotHtml(p, true);\n",
    "  html += '<h2 class=\"cksec\">Shot lists</h2>' + byShotHtml(p, true);\n  html += winHubHtml(p);   /* perch 33 */\n")

# 5. a computer: the Checklists tab for a window job with no other checklist
sub("(ckn.m ? tab('ck', 'Checklists', ckn.n + ' of ' + ckn.m) : '')",
    "(ckn.m ? tab('ck', 'Checklists', ckn.n + ' of ' + ckn.m) : winOn(p) ? tab('ck', 'Checklists') : '')")

# 6. the camera sheet names the window
sub("  var sh = S.shot ? (shotsFor(c).filter(function(x){ return x.key === S.shot; })[0] || {}).label : '';\n  p.innerHTML",
    "  var sh = S.shot ? winShotLabel(S.shot) || (shotsFor(c).filter(function(x){ return x.key === S.shot; })[0] || {}).label : '';   /* perch 33 */\n  p.innerHTML")

# 7. the perch 32 note that said this was a later build
sub("   The window measure sheet (checklist.win_measure) is shown as a link only; the window checklist is a later build. */",
    "   The window measure sheet (checklist.win_measure) is shown as a link only; perch 33's window checklist fills it. */")

# 8. the block
block = io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'perch33_block.js'), 'r', encoding='utf-8').read().replace('\r\n', '\n')
anchor = '/* the shot "N shots missing" pointed at: in view once, marked while the page is open */\n'
sub(anchor, block + anchor)

with io.open(path, 'w', encoding='utf-8', newline='') as f:
    f.write(src)
print('perch 33 patched', path)
