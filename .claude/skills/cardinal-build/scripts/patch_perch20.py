# patch_perch20.py: perch 20, "handling photos".
#   1  select several photos, on a client's photos and on Recents: Select, a long press on a touch screen, or a shift /
#      ctrl / cmd click at a computer. A bar shows the count and: Share clean (the phone's share sheet, a download at a
#      computer; every photo redrawn, no stamp, no location in the file), Share stamped (each photo redrawn with a band
#      under it: when it was taken, the place as street and town or "no location", who took it, the facing if saved,
#      and "Original fingerprint" with the first 12 characters of the original's SHA-256; a photo with no Perch stamp
#      says "No proof stamp"), Save originals (only the office, production and the person who took each photo: the
#      originals and a text file with each file's SHA-256), Move to bin, Cancel. Show a customer is unchanged
#   2  fix a photo from the viewer's menu: its caption, its client (only project_photos.project_id changes; the files
#      stay where they are; confirmed with both names), its shot or Before / Build / After. Each change shows at once and
#      is saved; a failure says so and keeps the old value
#   3  a missing shot offers "Can't take it?": Rain or roof too slick, Not reachable safely, Not part of this job, or
#      Other (typed). The reason goes into the team chat as "Can't take <shot>: <reason>", and the shot then counts as
#      explained (not missing) for everyone, read from those notes; a photo taken later still counts as taken
#   4  a client's CompanyCam history, read-only, only when "Show CompanyCam photos" is tapped: the new route
#      api/perch-cc.js (the caller's own read of the client decides; ten-minute signed links to the cc/ copies), and
#      the old companycam-job route only for photos whose copy is missing and only before 5 Jan 2027. No location, no
#      stamp, a small CompanyCam label; a failure says it quietly with Retry; the CompanyCam token is never in Perch
#   5  Google's map (Theo, 6 Dec) in place of the open one, loaded only when the Map or an address box is first used;
#      Map | Satellite; every pin as before. The New job address box suggests addresses as one types (Google Places,
#      as the Cardinal app does); "New job here" offers the three nearest addresses to pick from, the phone's own fix
#      stays the pin. Google's points stay on this device ("pgeo:", 30 days); none is written to the database
#   6  Move to bin (the person who took the photo, or Theo and Joan): gone at once from every view; a Bin page lists
#      them for 30 days with who binned each and Restore. Two SQL files (not run here) add the two columns and the
#      rule; until they run, Perch sees the columns are missing and shows no bin
#   7  gate checks for each item at 390x844, an iPad (1194x834, touch), 1720x1000 and 3440x1440, on the gate's own
#      made-up data only
# Usage (from the repo root): python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch20.py [base-dir]
#   base-dir (optional) holds the perch 19 originals (index.html, gate_perch1.mjs, cardinal_build_log.md); run against
#   it again, it writes the same bytes. It also writes api/perch-cc.js. Writes are atomic and LF only.
import io, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else None
NBSP, CR = chr(0xA0), chr(13)
U = chr(92) + 'u'   # a JS unicode escape, built so this file never holds one

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(REPO, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')
T_API = os.path.join(REPO, 'api', 'perch-cc.js')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s
    tmp = p + '.tmp20'
    with io.open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        f.write(s)
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:160])
    assert U not in b
    return s.replace(a, b)


def cut(s, a, z, b):
    assert s.count(a) == 1, ('start', a[:80])
    i = s.index(a)
    j = s.index(z, i)
    assert s.count(z) == 1, ('end', z[:80])
    assert U not in b
    return s[:i] + b + s[j:]


# ------------------------------------------------------------------------------------------------ perch/index.html
h = load(src(T_HTML, 'index.html'))
assert 'perch 19' in h and 'perch 20' not in h
H_U0 = h.count(U)

h = sub(h, "var PERCH_BUILD = 'perch 19 · chat and today · 2026-12-05';", "var PERCH_BUILD = 'perch 20 · handling photos · 2026-12-06';")

# ---- CSS
h = sub(h, '/* perch 14: the map\'s zoom buttons are 44px */\n#pmap .leaflet-bar a{display:block;width:44px;height:44px;line-height:44px;font-size:20px;text-align:center}\n',
        '/* perch 20: the map is Google\'s; its own buttons are 44px (controlSize) and its logo stays */\n#pmap .gmap{position:absolute;inset:0}\n')
CSS20 = r'''/* perch 20: handling photos */
.ph{-webkit-touch-callout:none}
.ph.picked{outline:3px solid var(--primary);outline-offset:-3px}
.ph.picked img{opacity:.8}
.ph .pk{position:absolute;right:5px;top:5px;width:26px;height:26px;border-radius:50%;background:rgba(255,255,255,.92);box-shadow:inset 0 0 0 2px #4D5A68;display:grid;place-items:center;color:#fff;pointer-events:none}
.ph.picked .pk{background:var(--primary);box-shadow:inset 0 0 0 2px #fff}
.ph .pk svg{width:15px;height:15px;stroke-width:3}
.srow .sth .ph .pk{width:20px;height:20px;right:3px;top:3px}
body.sel-on .ph{user-select:none;-webkit-user-select:none}
#selbar{position:fixed;left:0;right:0;bottom:0;z-index:12;background:var(--navy);color:#fff;padding:8px max(12px,env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px));box-shadow:0 -6px 24px rgba(20,35,52,.25)}
#selbar .selrow{display:flex;align-items:center;gap:12px;margin:0 0 6px}
#selbar #selN{font:700 16px var(--body)}
#selbar button{min-height:44px;min-width:44px;padding:0 12px;border:1px solid rgba(255,255,255,.6);border-radius:8px;background:transparent;color:#fff;font:600 14px var(--body);display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
#selbar button svg{width:17px;height:17px;flex:none}
#selbar button.solid{background:#fff;color:var(--navy);border-color:#fff}
#selbar button:disabled{opacity:.5}
#selbar .selacts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px}
body.sel-on .tabbar{display:none}
body.sel-on main.wrap{padding-bottom:190px}
@media (min-width:1100px) and (hover:hover) and (pointer:fine){
  #selbar{display:flex;align-items:center;gap:14px;padding:10px 32px}
  body.has-side #selbar{left:340px}
  #selbar .selrow{margin:0}
  #selbar .selacts{display:flex;flex:1;justify-content:flex-end;flex-wrap:wrap}
  body.sel-on main.wrap{padding-bottom:96px}
}
.top #selBtn{margin-left:auto;align-self:center;min-height:44px;min-width:44px;padding:0 2px 0 12px;border:0;background:transparent;color:var(--primary);font:600 14px var(--body)}
.gbar .gright{display:flex;align-items:center;gap:4px}
.gbar #selBtn{min-height:44px;min-width:44px;padding:0 2px 0 10px;border:0;background:transparent;color:var(--primary);font:600 14px var(--body)}
#viewer .vdim{position:absolute;inset:0;z-index:4;background:rgba(13,27,42,.55)}
#viewer .vpanel{position:absolute;left:0;right:0;bottom:0;z-index:5;max-height:84%;overflow-y:auto;overscroll-behavior:contain;background:var(--card);color:var(--ink);border-radius:12px 12px 0 0;padding:8px max(16px,env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));box-shadow:0 -8px 30px rgba(0,0,0,.3)}
#viewer.dview .vpanel{left:auto;right:0;top:0;bottom:0;width:380px;max-height:none;border-radius:0;padding:12px 20px 24px;box-shadow:-8px 0 30px rgba(0,0,0,.3)}
.vpanel .fxhead{display:flex;align-items:center;gap:6px;min-height:48px;margin:0 0 4px}
.vpanel .fxhead h3{flex:1;min-width:0;margin:0;font:800 20px var(--head);overflow-wrap:anywhere}
#viewer .vpanel .iconbtn{color:var(--ink);margin:0}
.vpanel .opt{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:6px 4px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:600 16px var(--body);text-align:left}
.vpanel .opt > svg{flex:none;width:20px;height:20px;color:var(--slate)}
.vpanel .opt span{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.vpanel .opt small{font:500 13px var(--body);color:var(--muted);overflow-wrap:anywhere}
.vpanel .opt[aria-pressed="true"]{background:var(--bg);box-shadow:inset 3px 0 0 var(--primary)}
.vpanel .fxlab{margin:14px 0 2px;font:700 12px var(--body);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.vpanel .fxnote{margin:0 0 10px;color:var(--muted);font-size:14px}
.vpanel .fxnote b{color:var(--ink)}
.vpanel .big{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;margin:10px 0 0;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:700 16px var(--body)}
.vpanel .big.solid{background:var(--primary);border-color:var(--primary);color:#fff}
.vpanel .field{color:var(--ink)}
.vpanel .field input{font-size:16px;color:var(--ink)}
.vpanel .search{margin:0 0 6px}
.vpanel .search input{font-size:16px;color:var(--ink)}
.vpanel .msg{color:var(--red-ink);margin:8px 0 0;font-size:14px;min-height:0}
.cant{flex:none;display:inline-flex;align-items:center;gap:2px;min-height:44px;min-width:44px;padding:0;border:0;background:transparent;color:var(--amber-ink);font:inherit}
.cant svg{width:14px;height:14px;stroke-width:2.5}
.cant .cantt{display:inline;margin-left:8px;color:var(--primary);font:600 13px var(--body);text-decoration:underline;white-space:nowrap}
@media (max-width:600px){.srow:has(> .cant){flex-wrap:wrap;row-gap:0;padding-top:8px;padding-bottom:4px}.srow:has(> .cant) > .stx{flex:1 1 calc(100% - 32px)}.srow > .cant{order:5;margin-left:32px}.srow:has(> .cant) > .takeit{order:6;margin-left:auto}}
.tick.ex{background:var(--bg);box-shadow:inset 0 0 0 2px var(--muted);color:var(--muted)}
.lrow .cwhy{display:block;margin-top:2px;font:500 12px var(--body);color:var(--muted)}
#ccsec{margin:18px 0 0}
#ccsec .ccshow{width:100%;justify-content:flex-start}
#ccsec .ccnote{margin:4px 0 8px;color:var(--muted);font-size:13px}
.binnote{margin:0 0 12px;color:var(--muted);font-size:14px}
.binrow{display:flex;align-items:center;gap:12px;padding:8px 10px;margin:0 0 8px}
.binrow img{flex:none;width:72px;height:56px;object-fit:cover;border-radius:4px;background:var(--wait)}
.binrow .bi{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.binrow .bi b{font:700 16px var(--head);overflow-wrap:anywhere}
.binrow .bi span{font-size:13px;color:var(--muted);overflow-wrap:anywhere}
.top .mtype{margin-left:auto;align-self:center}
#mapleg .apxleg{display:inline-flex;align-items:center;gap:6px;font-style:normal}
#mapleg .apxleg i{width:14px;height:14px;border-radius:50%;background:rgba(9,103,210,.2);box-shadow:inset 0 0 0 2px #0967D2,0 0 0 1px #fff}
body.scs-on #selbar{display:none}
body.scs-on #toast{display:none !important}
#njAc{position:fixed;z-index:17;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:8px;box-shadow:0 8px 24px rgba(20,35,52,.18);overflow-y:auto;overscroll-behavior:contain}
#njAc .acrow{display:flex;flex-direction:column;justify-content:center;width:100%;min-height:44px;padding:6px 12px;border:0;border-bottom:1px solid var(--line);background:transparent;text-align:left;color:var(--ink);font:600 16px var(--body)}
#njAc .acrow small{font:500 13px var(--body);color:var(--muted)}
#njAc .acrow[aria-selected="true"]{background:var(--bg)}
#njAc .acby{padding:6px 12px;font:500 12px var(--body);color:var(--muted);text-align:right}
.njpicks{margin:0 0 12px}
.njpicks b{display:block;font:700 14px var(--body);margin:0 0 2px}
.pick .njpicks .opt[aria-pressed="true"]{background:var(--bg);box-shadow:inset 3px 0 0 var(--primary)}
'''
h = sub(h, '.msgrow .mm b,.tdhead h2{font-family:var(--head)!important}\n</style>', '.msgrow .mm b,.tdhead h2{font-family:var(--head)!important}\n' + CSS20 + '</style>')

# ---- icons
h = sub(h, "  plus: svg('<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 8.5v7M8.5 12h7\"/>')\n};",
        "  plus: svg('<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 8.5v7M8.5 12h7\"/>'),\n"
        "  bin: svg('<path d=\"M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6\"/>'),\n"
        "  tag: svg('<path d=\"M3.5 12.5v-8h8l9 9-8 8z\"/><circle cx=\"8\" cy=\"9\" r=\"1.4\"/>'),\n"
        "  edit: svg('<path d=\"M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4\"/>'),\n"
        "  move: svg('<path d=\"M4 12h14M13 7l5 5-5 5\"/>'),\n"
        "  dash: svg('<path d=\"M7.5 12h9\"/>')\n};")

# ---- 6. the bin: every read of the photos leaves out binned ones (once the columns are there); 3. the "Can't take" notes
h = sub(h, "async function loadClients(){\n  var g0 = QG;\n",
        "async function loadClients(){\n  var g0 = QG, bp = binProbe();   /* perch 20 (6): is the bin there? (one light read, alongside) */\n")
h = sub(h, "    var c2 = await sb.from('project_photos').select('project_id,created_at,created_by,taken_by,source,shot_key,stage_mark,storage_path').order('created_at', { ascending: false }).limit(5000);",
        "    await bp; cantSoon();   /* perch 20 (3): the notes that explain a shot that can't be taken, read alongside */\n"
        "    var c2 = await binF(sb.from('project_photos').select('project_id,created_at,created_by,taken_by,source,shot_key,stage_mark,storage_path')).order('created_at', { ascending: false }).limit(5000);")
h = sub(h, "      if(x.shot_key) m.shots[x.shot_key] = 1;\n", "      if(x.shot_key) m.shots[x.shot_key] = (m.shots[x.shot_key] || 0) + 1;   /* perch 20: how many, so a photo binned or moved takes one off */\n")
h = sub(h, "var PCOLS = 'id,project_id,data,storage_path,created_by,created_at,section,caption,taken_at,received_at,lat,lng,place_accuracy_m,heading_deg,taken_by,source,stage_mark,shot_key,original_path';",
        "var PCOLS = 'id,project_id,data,storage_path,created_by,created_at,section,caption,taken_at,received_at,lat,lng,place_accuracy_m,heading_deg,taken_by,source,stage_mark,shot_key,original_path,original_sha256';")
h = sub(h, "  var q = sb.from('project_photos').select(PCOLS, { count: 'exact' }).eq('project_id', pid);\n",
        "  var q = binF(sb.from('project_photos').select(PCOLS, { count: 'exact' }).eq('project_id', pid));\n", 2)
h = sub(h, "  var r = await sb.from('project_photos').select(PCOLS).eq('project_id', pid).not('shot_key', 'is', null).order('created_at', { ascending: false }).limit(500);",
        "  var r = await binF(sb.from('project_photos').select(PCOLS).eq('project_id', pid)).not('shot_key', 'is', null).order('created_at', { ascending: false }).limit(500);")
h = sub(h, "  S.shotRows.forEach(function(x){ m.shots[x.shot_key] = 1; });",
        "  S.shotRows.forEach(function(x){ m.shots[x.shot_key] = (m.shots[x.shot_key] || 0) + 1; });")
h = sub(h, "function shotCount(p){ if(!shotsOn(p)) return { need: 0, got: 0, off: true }; var need = shotsFor(p), have = shotHave(p); return { need: need.length, got: need.filter(function(x){ return have[x.key]; }).length }; }",
        "/* perch 20 (3): a shot explained in the team chat (\"Can't take ...\") counts as done; a photo of it counts as taken */\n"
        "function shotCount(p){ if(!shotsOn(p)) return { need: 0, got: 0, off: true }; var need = shotsFor(p), have = shotHave(p), ex = cantOf(p), t = 0, e = 0;\n"
        "  need.forEach(function(x){ if(have[x.key]) t++; else if(ex[x.key] != null) e++; }); return { need: need.length, got: t + e, taken: t, expl: e }; }")
h = sub(h, "  var r = await sb.from('project_photos').select(PCOLS).order('created_at', { ascending: false }).limit(160);",
        "  var r = await binF(sb.from('project_photos').select(PCOLS)).order('created_at', { ascending: false }).limit(160);")
h = sub(h, "sb.from('project_photos').select('project_id,created_at,created_by,taken_by,source,shot_key').gte(",
        "binF(sb.from('project_photos').select('project_id,created_at,created_by,taken_by,source,shot_key')).gte(")
h = sub(h, "    var q = sb.from('project_photos').select('id', { count: 'exact', head: true }).eq('project_id', pid);",
        "    var q = binF(sb.from('project_photos').select('id', { count: 'exact', head: true }).eq('project_id', pid));")

# ---- 1. tiles that can be picked
h = sub(h, "  return '<button class=\"ph\" data-ph=\"' + esc(ph.id) + '\" aria-label=\"' + esc('Photo' + (sh ? ': ' + sh : '')",
        "  return '<button class=\"ph' + selCls(ph.id) + '\" data-ph=\"' + esc(ph.id) + '\"' + selAttr(ph.id) + ' aria-label=\"' + esc('Photo' + (sh ? ': ' + sh : '')")
h = sub(h, "qBadge(ph) + (isDesk() ? '<span class=\"hov\">'", "qBadge(ph) + selPk() + (isDesk() ? '<span class=\"hov\">'")
h = sub(h, "        '<div class=\"grid\">' + g.rows.slice(0, 4).map(function(ph){ return '<button class=\"ph\" data-rec=\"' + esc(ph.id) + '\" aria-label=\"' + esc('Photo for ' + (p.name || 'client') + qAria(ph)) + '\"><img src=\"' + esc(ph._thumb || ph._src) + '\" alt=\"\" loading=\"lazy\">' + qBadge(ph) + '</button>'; }).join('') + '</div></section>'; }).join('') + tail;",
        "        '<div class=\"grid\">' + g.rows.slice(0, 4).map(function(ph){ return '<button class=\"ph' + selCls(ph.id) + '\" data-rec=\"' + esc(ph.id) + '\"' + selAttr(ph.id) + ' aria-label=\"' + esc('Photo for ' + (p.name || 'client') + qAria(ph)) + '\"><img src=\"' + esc(ph._thumb || ph._src) + '\" alt=\"\" loading=\"lazy\">' + qBadge(ph) + selPk() + '</button>'; }).join('') + '</div></section>'; }).join('') + tail;")
h = sub(h, "  app.innerHTML = '<main class=\"wrap\"><div class=\"top\"><h1>Recents</h1></div><div id=\"rec\">' + body + '</div></main>' + tabbar();",
        "  app.innerHTML = '<main class=\"wrap\"><div class=\"top\"><h1>Recents</h1>' + (rec && rec.length ? selBtnHtml() : '') + '</div><div id=\"rec\">' + body + '</div></main>' + tabbar();")
# the phone's client page: Select by the photos' buttons; CompanyCam under the photos
h = sub(h, "<div class=\"gbtns\">' + (noCam() ? '<button id=\"upBtn\">Upload</button>' : '<button id=\"libBtn\">From phone</button>') + '<button data-go=\"gallery\">Gallery ' + '›</button></div></div>' +\n    filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div></main>' + tabbar();",
        "<div class=\"gbtns\">' + (S.photos.length ? selBtnHtml() : '') + (noCam() ? '<button id=\"upBtn\">Upload</button>' : '<button id=\"libBtn\">From phone</button>') + '<button data-go=\"gallery\">Gallery ' + '›</button></div></div>' +\n    filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div>' + ccSecHtml(p) + '</main>' + tabbar();")
# the computer's client page and the phone's gallery
h = sub(h, "      '<button class=\"dbtn\" id=\"upBtn\">' + ICON.img + 'Upload</button><span class=\"dhint\">or drop photos on this page</span></div>' +\n    (S.gmode === 'shot' ? '<div id=\"gal\">' + byShotHtml(p) + '</div>' : filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div>') + '</main>' + tabbar();",
        "      (S.photos.length ? selBtnHtml('dbtn') : '') + '<button class=\"dbtn\" id=\"upBtn\">' + ICON.img + 'Upload</button><span class=\"dhint\">or drop photos on this page</span></div>' +\n    (S.gmode === 'shot' ? '<div id=\"gal\">' + byShotHtml(p) + '</div>' : filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div>' + ccSecHtml(p)) + '</main>' + tabbar();")
h = sub(h, "    '<span class=\"count\" style=\"color:var(--muted);font-weight:600;font-size:14px\">' + galCount() + '</span></div>' +\n    (S.gmode === 'shot' ? '<div id=\"gal\">' + byShotHtml(p) + '</div>' : filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div>') + '</main>' + tabbar();",
        "    '<span class=\"gright\"><span class=\"count\" style=\"color:var(--muted);font-weight:600;font-size:14px\">' + galCount() + '</span>' + (S.photos.length ? selBtnHtml() : '') + '</span></div>' +\n    (S.gmode === 'shot' ? '<div id=\"gal\">' + byShotHtml(p) + '</div>' : filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div>' + ccSecHtml(p)) + '</main>' + tabbar();")

# ---- 3. explained shots in Job details and By shot
h = sub(h, "  need.forEach(function(x){ many[x.trade] = 1; if(have[x.key]) got++; });\n",
        "  var ex = cantOf(p); need.forEach(function(x){ many[x.trade] = 1; if(have[x.key] || ex[x.key] != null) got++; });\n")
h = sub(h, "      var on = !!have[x.key];\n      html += '<div class=\"lrow jrow\">' + tickHtml(on) + '<span class=\"stx\">' + esc(x.label) + '</span>' + (on ? '' : '<span class=\"miss\">Missing</span>') + '</div>'; });",
        "      var on = !!have[x.key], why = on ? null : ex[x.key] != null ? ex[x.key] : null;\n"
        "      html += '<div class=\"lrow jrow\">' + (why != null ? cantTick() : tickHtml(on)) + '<span class=\"stx\">' + esc(x.label) + (why != null ? '<small class=\"cwhy\">Can’t take: ' + esc(why) + '</small>' : '') + '</span>' + (on || why != null ? '' : '<span class=\"miss\">Missing</span>') + '</div>'; });")
h = sub(h, "  need.forEach(function(x){ many[x.trade] = 1; if((by[x.key] || []).length || have[x.key]) got++; });\n  html = '<div class=\"sdone\"><b>' + got + ' of ' + need.length + ' done</b><span>' + (got < need.length ? (need.length - got) + ' missing' : 'Every shot taken') + '</span></div>';",
        "  var ex = cantOf(p), expl = 0;\n"
        "  need.forEach(function(x){ many[x.trade] = 1; if((by[x.key] || []).length || have[x.key]) got++; else if(ex[x.key] != null){ got++; expl++; } });\n"
        "  html = '<div class=\"sdone\"><b>' + got + ' of ' + need.length + ' done</b><span>' + (got < need.length ? (need.length - got) + ' missing' : expl ? 'None missing' : 'Every shot taken') + (expl ? ' · ' + expl + ' can’t be taken' : '') + '</span></div>';")
h = sub(h, "    var rows = by[x.key] || [], on = rows.length > 0 || !!have[x.key];\n    html += '<div class=\"lrow srow\">' + tickHtml(on) + '<span class=\"stx\"><span class=\"sname\">' + esc(x.label) + '</span>' + (rows.length ? '<span class=\"sn\"> · ' + rows.length + '</span>' : '') + '</span>' +",
        "    var rows = by[x.key] || [], on = rows.length > 0 || !!have[x.key], why = on ? null : ex[x.key] != null ? ex[x.key] : null;\n"
        "    html += '<div class=\"lrow srow\">' + (why != null ? cantTick() : tickHtml(on)) + '<span class=\"stx\"><span class=\"sname\">' + esc(x.label) + '</span>' + (rows.length ? '<span class=\"sn\"> · ' + rows.length + '</span>' : '') + (why != null ? '<small class=\"cwhy\">Can’t take: ' + esc(why) + '</small>' : '') + '</span>' +")
h = sub(h, "      (on ? '' : '<span class=\"miss\">Missing</span><button class=\"takeit\" data-shot=\"' + esc(x.key) + '\"",
        "      (on ? '' : (why != null ? '' : cantBtn(x)) + '<button class=\"takeit\" data-shot=\"' + esc(x.key) + '\"")

# ---- 2. the viewer's menu (fix a photo); 4. a CompanyCam photo in the viewer
h = sub(h, "  if(VSET.kind === 'past') return vPast(id, focusId);   /* perch 17: a past job's photos */",
        "  if(VSET.kind === 'past') return vPast(id, focusId);   /* perch 17: a past job's photos */\n  if(VSET.kind === 'cc') return vCC(id, focusId);   /* perch 20 (4): a CompanyCam photo, read-only */")
h = sub(h, "  el.dataset.ph = String(ph.id);\n", "  el.dataset.ph = String(ph.id); VCUR = ph;   /* perch 20 (2): the photo the menu fixes */\n")
h = sub(h, "vHead(ph, shotLabel) + '<span style=\"width:44px\"></span></div>' +", "vHead(ph, shotLabel) + vMoreHtml(ph) + '</div>' +")
h = sub(h, "<span class=\"vkeys\">Arrow keys move · Click to zoom · Esc closes</span></div>' +\n    '<div class=\"pic\"><img src=\"' + esc(ph._src) + '\" alt=\"' + esc(ph.caption || 'Job photo') + '\">' +",
        "<span class=\"vkeys\">Arrow keys move · Click to zoom · Esc closes</span>' + (fixOk(ph) ? vMoreHtml(ph) : '') + '</div>' +\n    '<div class=\"pic\"><img src=\"' + esc(ph._src) + '\" alt=\"' + esc(ph.caption || 'Job photo') + '\">' +")
h = sub(h, "  var t = e.target && e.target.closest ? e.target.closest('[data-rec],[data-pjph]') : null; if(!t || !S.user) return;\n  if(t.hasAttribute('data-rec')) return vOpenRec(t);\n",
        "  var t = e.target && e.target.closest ? e.target.closest('[data-rec],[data-pjph],[data-ccph]') : null; if(!t || !S.user) return;\n  if(t.hasAttribute('data-rec')) return vOpenRec(t);\n  if(t.hasAttribute('data-ccph')) return vOpenCC(t);   /* perch 20 (4) */\n")
h = sub(h, "  var id = v.dataset.ph, vs = VSET; v.remove(); VSET = null;\n",
        "  var id = v.dataset.ph, vs = VSET; v.remove(); VSET = null; VCUR = null;\n  if(FIXDIRTY){ FIXDIRTY = false; fixRepaint(); }   /* perch 20 (2, 6): a photo fixed, moved or binned: the page behind shows it */\n")
# Share clean is the same clean copy for one photo or many (perch 20 (1))
h = cut(h, "async function shareClean(ph, dl){\n", "/* ---- the camera: keep the original, stamp it, make the copies the album already reads ------- */",
        "function shareClean(ph, dl){ return shareMany([ph], 'clean', dl); }\n\n")

# ---- 6. the Bin in the menu and the side panel; its page
h = sub(h, "    row(ICON.done, 'Past jobs', 'data-go=\"past\"', S.past ? S.past.length : null, v === 'past' || v === 'pastjob') +\n",
        "    row(ICON.done, 'Past jobs', 'data-go=\"past\"', S.past ? S.past.length : null, v === 'past' || v === 'pastjob') +\n"
        "    (BIN.has ? row(ICON.bin, 'Bin', 'data-go=\"bin\"', null, v === 'bin') : '') +   /* perch 20 (6): only once the bin is there */\n")
h = sub(h, "  return go(['list', 'map', 'recents', 'past', 'took', 'home', 'messages'].indexOf(v) !== -1 ? v : 'home');",
        "  return go(['list', 'map', 'recents', 'past', 'took', 'home', 'messages', 'bin'].indexOf(v) !== -1 ? v : 'home');")
h = sub(h, "  else if(where === 'messages'){ S.pid = null; renderMessages(); window.scrollTo(0, 0); }   /* perch 19 (4) */\n",
        "  else if(where === 'messages'){ S.pid = null; renderMessages(); window.scrollTo(0, 0); }   /* perch 19 (4) */\n"
        "  else if(where === 'bin'){ S.pid = null; BINROWS = null; renderBin(); window.scrollTo(0, 0); }   /* perch 20 (6) */\n")
h = sub(h, "  else if(v === 'past') renderPast(); else if(v === 'pastjob') renderPastJob(); else if(v === 'took') renderToOk();\n",
        "  else if(v === 'past') renderPast(); else if(v === 'pastjob') renderPastJob(); else if(v === 'took') renderToOk(); else if(v === 'bin') renderBin();\n")
h = sub(h, "  if(k === 'appts'){ TDAY.at = 0; todaySoon(); todayPaint(); return; }   /* perch 19 (5, after the review) */\n",
        "  if(k === 'appts'){ TDAY.at = 0; todaySoon(); todayPaint(); return; }   /* perch 19 (5, after the review) */\n"
        "  if(k === 'cc') return ccLoad(S.pid);   /* perch 20 (4) */\n"
        "  if(k === 'bin'){ BINROWS = null; return renderBin(); }   /* perch 20 (6) */\n")
h = sub(h, "S.chatDraft = {}; S.pv = false; chatReset();", "S.chatDraft = {}; S.pv = false; chatReset(); selEnd(); ccReset(); BINROWS = null; SHHOLD = null; pgeoSweep(true);")
# perch 20 (5), after the review: Google's points go with the lists kept for offline use
h = sub(h, "function forgetLast(){ try{ Object.keys(localStorage).filter(function(k){ return k.indexOf('perch.last.') === 0; })",
        "function forgetLast(){ pgeoSweep(true); try{ Object.keys(localStorage).filter(function(k){ return k.indexOf('perch.last.') === 0; })")
# perch 20 (3), after the review: a Can't take note removed from the chat stops explaining its shot at once
h = sub(h, "  if(FEED.rows) FEED.rows = FEED.rows.filter(function(m){ return String(m.id) !== String(id); });\n",
        "  if(FEED.rows) FEED.rows = FEED.rows.filter(function(m){ return String(m.id) !== String(id); });\n"
        "  if(S.cantRaw && S.cantRaw.some(function(m){ return String(m.id) === String(id); })){ S.cantRaw = S.cantRaw.filter(function(m){ return String(m.id) !== String(id); }); if(S.view === 'profile' || S.view === 'gallery') profilePaint(); }   /* perch 20 (3) */\n")
# perch 20, after the review: Show a customer closes only on its own X or Esc. Anything finishing in the background (a
# note posted, photos got ready to share) never closes it: closeOver leaves it open unless its X or Esc asks (SCX)
h = sub(h, "  closeOver(); scrim(); document.body.classList.add('scs-on');   /* a prospect", "  closeOver(SCX); scrim(); document.body.classList.add('scs-on');   /* a prospect")
h = sub(h, "if(t.id === 'scX') return closeOver();", "if(t.id === 'scX') return closeOver(SCX);")
h = sub(h, "    return closeOver();\n  }\n  var v = document.getElementById('viewer'); if(!v || topLayer() !== v) return;",
        "    return closeOver(top.id === 'pick' && top.classList.contains('scs') ? SCX : undefined);\n  }\n  var v = document.getElementById('viewer'); if(!v || topLayer() !== v) return;")
h = sub(h, "  S.chat = []; S.chatErr = ''; S.chatPhoto = null; CHATOPEN = ''; chatRetryStop();\n",
        "  S.chat = []; S.chatErr = ''; S.chatPhoto = null; CHATOPEN = ''; chatRetryStop(); ccReset();\n")
h = sub(h, "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); cbarSync(); chatRetryKick(); chatDockSync(); }).observe(app, { childList: true }); }catch(_o){}",
        "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); cbarSync(); chatRetryKick(); chatDockSync(); selSync(); binKick(); }).observe(app, { childList: true }); }catch(_o){}")
h = sub(h, "function closeOver(keepShot){ if(!keepShot) S.shot = null; var sc = !!document.querySelector('#pick.scs'); ['scrim', 'pick', 'drawer'].forEach(function(id){ var e = document.getElementById(id); if(e) e.remove(); }); document.body.classList.remove('scs-on'); if(sc) scUnguard(); }",
        "var SCX = { scx: 1 };   /* perch 20: only Show a customer's own X and Esc pass this */\n"
        "function closeOver(keepShot){ acHide(); var sc = !!document.querySelector('#pick.scs'); if(sc && keepShot !== SCX) return false;   /* perch 20: nothing else closes Show a customer */\n"
        "  if(!keepShot || keepShot === SCX) S.shot = null; ['scrim', 'pick', 'drawer'].forEach(function(id){ var e = document.getElementById(id); if(e) e.remove(); }); document.body.classList.remove('scs-on');\n"
        "  if(sc){ scUnguard(); if(SHHOLD) setTimeout(shareHeld, 0); }   /* perch 20: photos got ready while it was open are offered now */\n  return true; }")

# ---- 5. Google's map in place of the open one
NEWMAP = r'''/* perch 11: the Map. perch 20 (Theo, 6 Dec): Google's map in place of the open one. It loads (with the key /api/config
   gives) only when the Map or an address box is first used, and once; Google's logo stays; Map | Satellite (with the
   names over it); plain pins, no clustering. Every pin as before: the clients in their stage colours, the finished
   roofs, the blue "you are here" dot, a tap on a pin's 44px circle shows its card */
S.mapShow = 'active'; S.mapPick = null; S.mapType = 'map'; try{ if(localStorage.getItem('perch.maptype') === 'sat') S.mapType = 'sat'; }catch(_m){}
var PMAP = null, PMARK = {}, MAPSEQ = 0, GKEY = null, GKEYT = 0, GKEYP = null, GDIV = null, GPINS = [], GDRAW = 0, GLOADP = null, GGAP = 0;
function gReady(){ var g = window.google; return !!(g && g.maps && typeof g.maps.Map === 'function' && typeof g.maps.Marker === 'function'); }
function gLoad(){
  if(gReady()) return Promise.resolve(window.google.maps);
  if(GLOADP) return GLOADP;
  var p = GLOADP = new Promise(function(res, rej){
    mapKey(true).then(function(key){
      if(!key) return rej(new Error('no key'));
      if(gReady()) return res(window.google.maps);
      var done = false, t = null;
      var fin = function(err){ if(done) return; done = true; clearTimeout(t);
        if(err) return rej(err);
        var g = window.google && window.google.maps, libs = g && typeof g.importLibrary === 'function' ? Promise.all(['maps', 'marker', 'places'].map(function(n){ return g.importLibrary(n).catch(function(){}); })) : Promise.resolve();
        libs.then(function(){ if(gReady()) res(window.google.maps); else rej(new Error('no map')); }); };
      t = setTimeout(function(){ fin(new Error('slow')); }, 15000);
      window.__perchG = function(){ fin(null); };
      window.gm_authFailure = function(){ fin(new Error('refused')); var nn = document.getElementById('mapnote'); if(nn && S.view === 'map') nn.innerHTML = failHtml('map', 'Google refused the map. Tell the office.', 'span'); };
      var sc = document.createElement('script'); sc.async = true; sc.id = 'gmapsjs';
      sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=weekly&libraries=places&loading=async&callback=__perchG';
      sc.onerror = function(){ fin(new Error('no map')); };
      sc.onload = function(){ if(!(window.google && window.google.maps)) fin(new Error('no map')); };
      document.head.appendChild(sc);
    }, rej);
  });
  p.catch(function(){ if(GLOADP !== p) return; GLOADP = null; var old = document.getElementById('gmapsjs'); if(old && !gReady()) old.remove(); });
  return p;
}
function geoAddr(p){ return String(p.address || '').trim(); }
function geoOk(la, lo){ return la != null && lo != null && la !== '' && lo !== '' && !isNaN(+la) && !isNaN(+lo) && Math.abs(+la) <= 90 && Math.abs(+lo) <= 180; }
/* Google's point for an address is kept on this device only ("pgeo:" and the address: lat, lng, place_id and when),
   for 30 days at most: an older one counts as missing, is looked up again and goes. It is never written to the
   database, and the Cardinal app's own "geo:" points are never read */
var PGEO_MS = 30 * 864e5;
function nowMs(){ var t = +window.PERCH_NOW; return t > 0 ? t : Date.now(); }
function pgeoGet(a){
  a = njNorm(a); if(!a) return null;
  var k = 'pgeo:' + a, x = null; try{ x = JSON.parse(localStorage.getItem(k) || 'null'); }catch(e){ x = null; }
  if(!x) return null;
  if(!geoOk(x.lat, x.lng) || !(+x.at > 0) || nowMs() - +x.at > PGEO_MS){ try{ localStorage.removeItem(k); }catch(e){} return null; }
  return { lat: +x.lat, lon: +x.lng, place_id: String(x.place_id || '') };
}
function pgeoSet(a, lat, lng, pid){ a = njNorm(a); if(!a || !geoOk(lat, lng)) return; try{ localStorage.setItem('pgeo:' + a, JSON.stringify({ lat: +lat, lng: +lng, place_id: String(pid || ''), at: nowMs() })); }catch(e){} }
function geoCached(p){
  var g = ck(p).geo; if(g && geoOk(g.lat, g.lon)) return { lat: +g.lat, lon: +g.lon };   /* the phone's own fix, saved with the job */
  var x = pgeoGet(geoAddr(p)); return x ? { lat: x.lat, lon: x.lon } : null;
}
async function mapKey(fresh){
  if(GKEY != null) return GKEY;
  /* perch 16: a key that could not be read is not kept (GKEY stays null); the Map's lookups wait GKEYT out, a press
     of the new job form (fresh) asks again at once. Only a 200 answer without a key means there is none.
     perch 20: asked once at a time (the map, the address box and the lookup share one answer) */
  if(!fresh && Date.now() < GKEYT) return '';
  if(GKEYP) return GKEYP;
  var p = GKEYP = (async function(){
    try{ var r = await withTimeout(fetch('/api/config')); if(!r || !r.ok) throw new Error('config ' + (r && r.status)); var j = await withTimeout(r.json()); GKEY = (j && j.googleMapsKey) || ''; }catch(e){ GKEY = null; GKEYT = Date.now() + (navigator.onLine === false ? 0 : 30000); return ''; }
    return GKEY;
  })();
  p.then(function(){ if(GKEYP === p) GKEYP = null; });
  return p;
}
/* Google's point for an address: a few a second at most, kept on this device (above) */
async function geoLook(a){
  a = njNorm(a); if(!a) return null;
  var key = await mapKey(); if(!key) return null;
  var t0 = Date.now(), at = Math.max(t0, GGAP); GGAP = at + 350; if(at > t0) await sleep(at - t0);
  try{
    var r = await fetch('https://maps.googleapis.com/maps/api/geocode/json?address=' + encodeURIComponent(a) + '&components=country:US&key=' + encodeURIComponent(key));
    if(!r.ok) return null;
    var j = await r.json(), x = j && j.status === 'OK' && j.results && j.results[0], loc = x && x.geometry && x.geometry.location;
    if(!loc || !geoOk(loc.lat, loc.lng)) return null;
    pgeoSet(a, loc.lat, loc.lng, x.place_id);
    return { lat: +loc.lat, lon: +loc.lng };
  }catch(e){ return null; }
}
async function geoFind(p){ return geoLook(geoAddr(p)); }
function mapClients(){
  return S.clients.filter(function(p){
    var off = offWord(p), i = stepOf(p, S.evidence[p.id]);
    if(S.mapShow === 'all') return off !== 'Lost';
    if(off) return false;
    return S.mapShow === 'sched' ? (i === 3 || i === 4) : i < 5;
  });
}
function dotHex(i){ var v = stageDot(i), m = /var\((--[\w-]+)\)/.exec(v); return m ? (getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || '#192D43') : v; }
function mapCard(){
  var el = document.getElementById('mapcard'); if(!el) return;
  if(String(S.mapPick || '').indexOf('past:') === 0){   /* perch 13: a finished roof. Street, town, month, colour; never a name */
    var r = pastById(String(S.mapPick).slice(5)); if(!r){ el.innerHTML = ''; return; }
    el.innerHTML = '<div class="card mapcard"><i class="cd" style="background:' + (pastHex(r) || NOHEX) + '" aria-hidden="true"></i><div class="mi"><b>' + esc(r.street || 'Address not on record') + '</b><span>' + esc([r.city, pastWhen(r)].filter(Boolean).join(' · ')) + '</span><span class="mcol">' + esc(colourLine(r) || 'Colour not on record') + '</span></div>' +
      '<a href="' + esc(pastDir(r)) + '" target="_blank" rel="noopener" aria-label="Directions to ' + esc(r.street || 'this roof') + '">' + ICON.nav + '</a><button class="go" data-past="' + esc(r.id) + '">Open</button></div>';
    return;
  }
  var p = S.clients.find(function(x){ return x.id === S.mapPick; });
  if(!p){ el.innerHTML = ''; return; }
  el.innerHTML = '<div class="card mapcard"><i style="background:' + stageDot(stepOf(p, S.evidence[p.id])) + '" aria-hidden="true"></i><div class="mi"><b>' + esc(p.name || 'No name') + '</b><span>' + esc([place(p), stepName(p)].filter(Boolean).join(' · ')) + '</span></div>' +
    (noCam() ? '' : '<button data-cam="' + esc(p.id) + '" aria-label="Take photos for ' + esc(p.name || 'this client') + '">' + ICON.cam + '</button>') + '<button class="go" data-pid="' + esc(p.id) + '">Open</button></div>';
}
function mapTypeHtml(){ var b = function(k, l){ return '<button type="button" data-mtype="' + k + '" aria-pressed="' + (S.mapType === k) + '">' + l + '</button>'; };
  return '<div class="seg mtype" role="group" aria-label="Map or satellite">' + b('map', 'Map') + b('sat', 'Satellite') + '</div>'; }
function renderMap(){
  S.view = 'map'; var seq = ++MAPSEQ;
  gClear(); PMARK = {};
  var chip = function(k, label){ return '<button class="chip" data-mshow="' + k + '" aria-pressed="' + (S.mapShow === k) + '">' + label + '</button>'; };
  var done = S.mapShow === 'done';   /* perch 13: finished roofs, coloured by their roof */
  var leg = done ? mapLegHtml() : STEPS.map(function(n, i){ return '<span><i style="background:' + stageDot(i) + '"></i>' + n + '</span>'; }).join('');
  app.innerHTML = '<main class="wrap"><div class="top"><h1>Map</h1><span class="count" id="mapcount"></span>' + mapTypeHtml() + '</div>' +
    '<div class="chips">' + chip('active', 'Active jobs') + chip('sched', 'Scheduled and in progress') + chip('all', 'Everyone') + chip('done', 'Finished roofs') +
      (done ? '<button class="chip" id="mapColChip" aria-haspopup="dialog" aria-pressed="' + (!!S.mapCol) + '">' + (S.mapCol ? '<i class="cdot" style="background:' + colourHexOf(S.mapCol) + '"></i>' + esc(colourChipLabel(S.mapCol, mapGeoRoofs())) : 'Colour') + ICON.down + '</button>' : '') + '</div>' +
    '<div id="pmap" aria-label="' + (done ? 'Map of finished roofs' : 'Map of clients') + '"></div><div id="mapcard"></div><div class="mapleg" id="mapleg">' + leg + '</div><p class="mapnote" id="mapnote" aria-live="polite"></p></main>' + tabbar();
  var cb = app.querySelector('.chips'), on = cb && cb.querySelector('[aria-pressed="true"]');
  if(on && on.offsetLeft + on.offsetWidth > cb.clientWidth) cb.scrollLeft = on.offsetLeft - 16;
  mapCard(); drawMap(seq);
}
/* the pins of the last drawing go; a drawing still finding points stops (its token is old) */
function gClear(){ GDRAW++; GPINS.forEach(function(m){ try{ m.setMap(null); }catch(e){} }); GPINS = []; PSEL = null; }
/* one Google map for the whole visit, moved into each new #pmap (each new map costs a map load) */
function gMount(gm){
  var box = document.getElementById('pmap'); if(!box) return null;
  if(!GDIV){ GDIV = document.createElement('div'); GDIV.className = 'gmap'; }
  box.appendChild(GDIV);
  var type = S.mapType === 'sat' ? 'hybrid' : 'roadmap', c = { lat: 39.7589, lng: -84.1916 };
  if(!PMAP) PMAP = new gm.Map(GDIV, { center: c, zoom: 10, controlSize: 44, mapTypeId: type, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, rotateControl: false, clickableIcons: false, gestureHandling: 'greedy' });
  else { try{ PMAP.setMapTypeId(type); }catch(e){} }
  PMAP.setCenter(c); PMAP.setZoom(10);   /* never animated (perch 13f) */
  return PMAP;
}
/* a pin as a plain marker: a circle (Google's own symbol) or, dashed, a small drawing */
function gIcon(gm, o){
  var r = o.radius, sw = o.stroke === false ? 0 : (o.weight == null ? 1 : o.weight), none = o.fill === false, fill = none ? '#000000' : (o.fillColor || '#000000');
  var fo = none ? 0 : (o.fillOpacity == null ? 1 : o.fillOpacity); if(o.interactive && fo === 0) fo = 0.01;   /* clear, and still takes the tap */
  if(o.dashArray){ var s = Math.ceil(r * 2 + sw + 2), c = s / 2;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '"><circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="' + fill + '" fill-opacity="' + fo + '" stroke="' + (o.color || '#142334') + '" stroke-width="' + sw + '" stroke-dasharray="' + o.dashArray + '"/></svg>';
    return { url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg), scaledSize: new gm.Size(s, s), anchor: new gm.Point(c, c) }; }
  return { path: gm.SymbolPath.CIRCLE, scale: r, fillColor: fill, fillOpacity: fo, strokeColor: o.color || '#000000', strokeWeight: sw, strokeOpacity: sw ? 1 : 0 };
}
function gPin(ll, o, tap){
  var gm = window.google.maps, m = new gm.Marker({ position: { lat: +ll[0], lng: +ll[1] }, map: PMAP, icon: gIcon(gm, o), clickable: !!o.interactive, zIndex: o.z || 1, title: o.title || '' });
  if(tap) m.addListener('click', tap);
  GPINS.push(m); return m;
}
/* the item nearest the finger within 22px (two 44px circles overlap), else the one tapped */
function gNear(e, items, pt, dflt){
  try{
    var gm = window.google.maps, pr = PMAP.getProjection(), ll = e && e.latLng; if(!pr || !ll) return dflt;
    var k = Math.pow(2, PMAP.getZoom() || 0), px = function(a){ var w = pr.fromLatLngToPoint(new gm.LatLng(a[0], a[1])); return { x: w.x * k, y: w.y * k }; };
    var p0 = px([ll.lat(), ll.lng()]), best = dflt, bd = Infinity;
    items.forEach(function(x){ var q = px(pt(x)), dx = q.x - p0.x, dy = q.y - p0.y, d = Math.sqrt(dx * dx + dy * dy); if(d < bd){ bd = d; best = x; } });
    return bd <= 22 ? best : dflt;
  }catch(_e){ return dflt; }
}
function gFit(pts){
  if(!pts.length || !PMAP) return;
  if(pts.length === 1){ PMAP.setCenter({ lat: pts[0][0], lng: pts[0][1] }); PMAP.setZoom(14); return; }
  var b = new window.google.maps.LatLngBounds(); pts.forEach(function(a){ b.extend({ lat: a[0], lng: a[1] }); }); PMAP.fitBounds(b, 30);
}
function gHere(){ if(S.here && geoOk(S.here.lat, S.here.lng)) gPin([S.here.lat, S.here.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#0967D2', fillOpacity: 1, interactive: false, z: 30, title: 'You are here' }); }
async function drawMap(seq){
  var note = function(t){ var n = document.getElementById('mapnote'); if(n && seq === MAPSEQ) n.textContent = t; };
  var gm = null; try{ gm = await withTimeout(gLoad()); }catch(e){ var nn = document.getElementById('mapnote'); if(nn && seq === MAPSEQ) nn.innerHTML = failHtml('map', 'The map could not load. Check the connection.', 'span'); return; }
  if(seq !== MAPSEQ || S.view !== 'map' || !document.getElementById('pmap')) return;
  gMount(gm); var tok = GDRAW;
  if(S.mapShow === 'done') return drawPast(seq, note, tok);
  var list = mapClients(), pts = [], miss = [], placed = [];
  /* perch 14: a clear 44px circle under each client's dot takes the tap (the dot lets taps through), and where two
     circles overlap the tap goes to the client nearest the finger */
  var put = function(p, pt){
    var me = { p: p, pt: pt }; placed.push(me);
    gPin([pt.lat, pt.lon], { radius: 22, stroke: false, fillColor: '#000000', fillOpacity: 0, interactive: true, z: 10 }, function(e){ S.mapPick = gNear(e, placed, function(x){ return [x.pt.lat, x.pt.lon]; }, me).p.id; mapCard(); });
    PMARK[p.id] = gPin([pt.lat, pt.lon], { radius: 9, color: '#142334', weight: 1.5, fillColor: dotHex(stepOf(p, S.evidence[p.id])), fillOpacity: 1, interactive: false, z: 5 });
    pts.push([pt.lat, pt.lon]);
  };
  var say = function(left){
    var c = document.getElementById('mapcount'); if(c && seq === MAPSEQ) c.textContent = pts.length + ' of ' + list.length;
    var lost = list.length - pts.length - left;
    note(left ? 'Finding ' + left + ' more…' : lost ? lost + (lost === 1 ? ' client is' : ' clients are') + ' not on the map: no address, or the address could not be found.' : '');
  };
  list.forEach(function(p){ var pt = geoCached(p); if(pt) put(p, pt); else miss.push(p); });
  gHere(); gFit(pts); say(miss.length);
  for(var k = 0; k < miss.length; k++){
    var pt = null; try{ pt = await withTimeout(geoFind(miss[k])); }catch(e){}
    if(seq !== MAPSEQ || S.view !== 'map' || tok !== GDRAW) return;
    if(pt) put(miss[k], pt);
    say(miss.length - k - 1);
  }
  if(miss.length) gFit(pts);
}
'''
h = cut(h, "/* perch 11: the Map. */\nS.mapShow = 'active'; S.mapPick = null;\n", "/* ---- perch 13 (4 Dec 2026): past jobs, names and pay", NEWMAP)

NEWPAST = r'''/* perch 20: a finished roof's point: Google's for its address when this device has one, else the Census point the
   installs list carries, drawn as approximate */
function pastAddr(r){ if(!r || !r.street || !(r.city || r.zip)) return ''; return [r.street, r.city, [r.state, r.zip].filter(Boolean).join(' ')].filter(Boolean).join(', '); }
function pastPt(r){ var x = pgeoGet(pastAddr(r)); if(x) return { lat: x.lat, lng: x.lon, approx: false }; return r && geoOk(r.lat, r.lng) ? { lat: +r.lat, lng: +r.lng, approx: true } : null; }
async function drawPast(seq, note, tok){
  var late = false;
  if(S.past == null){ note('Loading the finished roofs…'); await pastSoon(function(){ if(S.past && late && seq === MAPSEQ && S.view === 'map') renderMap(); }); late = true; }
  if(seq !== MAPSEQ || S.view !== 'map' || tok !== GDRAW) return;
  var lg = document.getElementById('mapleg'); if(lg) lg.innerHTML = mapLegHtml();
  if(S.past == null){ var nn = document.getElementById('mapnote'); if(nn) nn.innerHTML = failHtml('past', 'The finished roofs could not load. Check the connection.', 'span'); return; }
  var list = mapRoofs(), pts = [], shown = list.filter(function(r){ return !!pastPt(r); }), at = {}, apx = 0;
  shown.forEach(function(r){
    var q = pastPt(r), ll = [q.lat, q.lng], ms = [];
    /* a blue halo: the place is approximate (the Census point for the address). Its 2px blue edge and a white ring
       outside it keep it 3:1 or better on the map and on the satellite (after the review: a fill alone was 1.3:1) */
    if(q.approx){ apx++; ms.push(gPin(ll, { radius: 18, color: '#ffffff', weight: 2, fill: false, interactive: false, z: 1 }));
      ms.push(gPin(ll, { radius: 16, color: '#0967D2', weight: 2, fillColor: '#0967D2', fillOpacity: 0.2, interactive: false, z: 2, title: 'Approximate place' })); }
    /* a white ring under the dark outline, so a dark shingle colour still stands out on the map */
    ms.push(gPin(ll, { radius: 11, stroke: false, fillColor: '#ffffff', fillOpacity: 1, interactive: false, z: 3 }));
    ms.push(gPin(ll, { radius: 9, color: '#142334', weight: 1.5, dashArray: pastHex(r) ? null : '3 2', fillColor: pastHex(r) || NOHEX, fillOpacity: 1, interactive: false, z: 4 }));
    /* a clear 44px circle over the 18px pin takes the tap; the roof nearest the finger wins */
    ms.push(gPin(ll, { radius: 22, stroke: false, fillColor: '#000000', fillOpacity: 0, interactive: true, z: 10 }, function(e){ var x = gNear(e, shown, function(y){ var a = pastPt(y); return [a.lat, a.lng]; }, r); S.mapPick = 'past:' + x.id; markPast(x); mapCard(); }));
    at[r.id] = { ms: ms, approx: q.approx, nap: q.approx ? 2 : 0 }; pts.push(ll);
  });
  if(apx && lg) lg.insertAdjacentHTML('beforeend', '<em class="apxleg"><i aria-hidden="true"></i>Blue halo: place is approximate</em>');
  var sel = String(S.mapPick || '').indexOf('past:') === 0 ? pastById(String(S.mapPick).slice(5)) : null;
  if(sel && shown.indexOf(sel) !== -1) markPast(sel);
  gHere(); gFit(pts);
  var c = document.getElementById('mapcount'); if(c) c.textContent = pts.length + ' of ' + list.length;
  var miss = list.length - pts.length;
  note(!list.length ? (S.mapCol ? 'No finished roof in this colour yet.' : 'No finished roofs loaded yet.') : miss ? miss + (miss === 1 ? ' finished roof has' : ' finished roofs have') + ' no map location yet.' : '');
  pastRefine(seq, tok, shown.filter(function(r){ return at[r.id] && at[r.id].approx; }), at);
}
/* the approximate roofs get Google's point, those in view first, a few a second, 40 at most each time */
async function pastRefine(seq, tok, list, at){
  if(!list.length || !PMAP) return;
  var b = null; try{ b = PMAP.getBounds(); }catch(e){}
  var vis = function(r){ try{ return !!b && b.contains({ lat: +r.lat, lng: +r.lng }); }catch(e){ return false; } };
  list = list.filter(vis).concat(list.filter(function(r){ return !vis(r); })).slice(0, 40);
  for(var k = 0; k < list.length; k++){
    var r = list[k], a = pastAddr(r); if(!a) continue;
    var pt = await geoLook(a);
    if(seq !== MAPSEQ || S.view !== 'map' || tok !== GDRAW) return;
    if(!pt){ if(!GKEY) return; continue; }
    var m = at[r.id]; if(!m) continue;
    m.ms.forEach(function(x, i){ if(i < m.nap){ try{ x.setMap(null); }catch(e){} return; } try{ x.setPosition({ lat: pt.lat, lng: pt.lon }); }catch(e){} });
    m.ms = m.ms.slice(m.nap); m.nap = 0; m.approx = false;
    if(String(S.mapPick) === 'past:' + r.id) markPast(r);
  }
}
'''
h = cut(h, "async function drawPast(seq, note){\n", "/* the tapped finished roof gets a dark ring around its pin */", NEWPAST + '\n')
h = sub(h, "function markPast(r){\n  if(PSEL){ try{ PSEL.remove(); }catch(e){} PSEL = null; }\n  var L = window.L; if(!L || !PMAP || !r || !geoOk(r.lat, r.lng)) return;\n  try{ PSEL = L.circleMarker([+r.lat, +r.lng], { radius: 14, color: '#142334', weight: 3, fill: false, interactive: false }).addTo(PMAP); }catch(e){ PSEL = null; }\n}",
        "function markPast(r){\n  if(PSEL){ try{ PSEL.setMap(null); }catch(e){} PSEL = null; }\n  var q = r ? pastPt(r) : null; if(!q || !PMAP || !gReady()) return;\n  try{ PSEL = gPin([q.lat, q.lng], { radius: 14, color: '#142334', weight: 3, fill: false, interactive: false, z: 20 }); }catch(e){ PSEL = null; }\n}")

# ---- 5. the New job address: Google's suggestions as one types; the three nearest addresses to pick from
h = sub(h, "  NJ = { only: !!only, seq: 0, fix: null, at: null, fill: '', parts: null, src: njLast(), seen: '', t: null, busy: false };",
        "  NJ = { only: !!only, seq: 0, fix: null, at: null, fill: '', parts: null, src: njLast(), seen: '', t: null, busy: false, tok: null, picks: [] };")
h = sub(h, "    '<label class=\"field\">Address<input id=\"njAddr\" type=\"text\" autocomplete=\"street-address\" placeholder=\"Street, city, state zip\" enterkeyhint=\"next\"></label>' +\n    '<div class=\"njwhere\"><span id=\"njWhere\" aria-live=\"polite\"></span><button type=\"button\" class=\"dbtn\" id=\"njLoc\">' + ICON.pin + 'Use my location</button></div>' +\n    '<div id=\"njDup\"></div>' +",
        "    '<label class=\"field\">Address<input id=\"njAddr\" type=\"text\" autocomplete=\"off\" autocorrect=\"off\" spellcheck=\"false\" autocapitalize=\"words\" role=\"combobox\" aria-autocomplete=\"list\" aria-expanded=\"false\" aria-controls=\"njAc\" placeholder=\"Street, city, state zip\" enterkeyhint=\"next\"></label>' +\n    '<div class=\"njwhere\"><span id=\"njWhere\" aria-live=\"polite\"></span><button type=\"button\" class=\"dbtn\" id=\"njLoc\">' + ICON.pin + 'Use my location</button></div>' +\n    '<div id=\"njPicks\"></div><div id=\"njDup\"></div>' +")
h = sub(h, "  njLocate(false);\n  hSync();   /* perch 17: opened from the chooser, the form is one more layer, so Back returns to the chooser */",
        "  njLocate(false);\n  gLoad().catch(function(){});   /* perch 20 (5): Google starts loading as the form opens, for the suggestions */\n  hSync();   /* perch 17: opened from the chooser, the form is one more layer, so Back returns to the chooser */")
h = sub(h, "        revGeo(pt.lat, pt.lon).then(function(r){\n          if(!NJ || seq !== NJ.seq) return;\n          var a = document.getElementById('njAddr'); if(!a) return;\n          if(!r){ njSay(a.value.trim() ? '' : navigator.onLine === false ? 'No signal to look up the address. Type it.' : 'Couldn’t find the address here. Type it.'); return; }\n          if(force || !a.value.trim() || njNorm(a.value) === NJ.fill) a.value = r.line;\n          NJ.fill = r.line; NJ.parts = r.parts; NJ.at = pt;\n          njSay(njNorm(a.value) === r.line ? 'Address from where you are.' : ''); njDupPaint();\n        });",
        "        revGeo(pt.lat, pt.lon).then(function(r){\n          if(!NJ || seq !== NJ.seq) return;\n          var a = document.getElementById('njAddr'); if(!a) return;\n          if(!r || !r.length){ njPicksPaint([]); njSay(a.value.trim() ? '' : navigator.onLine === false ? 'No signal to look up the address. Type it.' : 'Couldn’t find the address here. Type it.'); return; }\n"
        "          /* perch 20 (5): the nearest addresses to pick from, nothing filled in by itself; the phone's fix stays the pin */\n"
        "          njPicksPaint(r); njSay(njIsFill(a.value) ? 'Address from where you are.' : a.value.trim() ? '' : 'Pick the address you are at, or type it.'); njDupPaint();\n        });")
h = sub(h, "async function revGeo(lat, lon){\n", "async function revGeo(lat, lon){   /* perch 20: up to three street addresses, nearest first */\n")
h = sub(h, "    var best = us.filter(function(x){ return (x.types || []).some(function(t){ return t === 'street_address' || t === 'premise' || t === 'subpremise'; }); })[0] || us[0];\n    if(!best) return null;\n    var line = njNorm(best.formatted_address); if(!line) return null;\n    var cs = best.address_components || [], g = function(t, sh){ var c = cs.filter(function(x){ return (x.types || []).indexOf(t) !== -1; })[0]; return c ? String(sh ? c.short_name : c.long_name) : ''; };\n    return { line: line, parts: { street: [g('street_number'), g('route')].filter(Boolean).join(' '), city: g('locality') || g('sublocality') || g('postal_town'), state: g('administrative_area_level_1', true), zip: g('postal_code') } };",
        "    var st = us.filter(function(x){ return (x.types || []).some(function(t){ return t === 'street_address' || t === 'premise' || t === 'subpremise'; }); });\n    if(!st.length && us[0]) st = [us[0]];\n"
        "    var d = function(x){ var l = x.geometry && x.geometry.location; return l && geoOk(l.lat, l.lng) ? distMi({ lat: lat, lon: lon }, { lat: +l.lat, lon: +l.lng }) : 99; }, seen = {}, out = [];\n"
        "    st.map(function(x, i){ return { x: x, d: d(x), i: i }; }).sort(function(a, b){ return a.d - b.d || a.i - b.i; }).forEach(function(o){\n"
        "      var line = njNorm(o.x.formatted_address); if(!line || seen[line] || out.length >= 3) return; seen[line] = 1;\n"
        "      out.push({ line: line, parts: njParts(o.x.address_components) }); });\n"
        "    return out.length ? out : null;")
h = sub(h, "function njInput(e){ if(!NJ || !e.target || e.target.id !== 'njAddr') return; njErr('');\n",
        "function njInput(e){ if(!NJ || !e.target || e.target.id !== 'njAddr') return; njErr(''); acInput(e.target);   /* perch 20 (5) */\n")
h = sub(h, "  var t = e.target.closest('#njOpen,#njBack,#njLoc,#njGo,#njMake,[data-src],[data-trade],[data-dup]'), sh = document.getElementById('pick'); if(!t || !sh) return;\n",
        "  var t = e.target.closest('#njOpen,#njBack,#njLoc,#njGo,#njMake,[data-src],[data-trade],[data-dup],[data-njpick]'), sh = document.getElementById('pick'); if(!t || !sh) return;\n")
h = sub(h, "  if(t.id === 'njLoc') return njLocate(true);\n",
        "  if(t.id === 'njLoc') return njLocate(true);\n  if(t.hasAttribute('data-njpick')) return njPick(+t.getAttribute('data-njpick'));   /* perch 20 (5) */\n")

# ---- the rest of perch 20, in one place before boot
P20 = r'''/* ---- perch 20 (6 Dec 2026): handling photos ------------------------------------------------------------------------
   1 select several (a client's photos, Recents): Select, a long press on a touch screen, a shift / ctrl / cmd click at a
     computer; a bar with the count, Share clean, Share stamped, Save originals, Move to bin and Cancel
   2 fix a photo from the viewer's menu: caption, client, shot or Before / Build / After
   3 "Can't take it?" on a missing shot: a note in the team chat, and the shot counts as explained
   4 a client's CompanyCam history, read-only, on a tap
   5 the New job address: Google's suggestions as one types, the nearest addresses to pick from (the map is above)
   6 the bin: the taker or Theo / Joan; Restore for 30 days ---- */
var ADMIN2 = ['theo@cardinalrenovations.net', 'joan@cardinalrenovations.net'];
function isAdmin2(){ return ADMIN2.indexOf(myEmail()) !== -1; }
function cliOf(pid){ return S.clients.find(function(x){ return x.id === pid; }) || null; }
function realPhoto(ph){ return !!ph && !ph.cc && !/^(q|pj|cc):/.test(String(ph.id)); }
function photoLists(){ var l = [S.photos, S.fp, S.shotRows, VSET && VSET.rows, VCUR ? [VCUR] : null]; (S.recents || []).forEach(function(g){ l.push(g.rows); }); return l; }
function photoById(id){ var s = String(id), hit = null; photoLists().some(function(l){ hit = (l || []).filter(function(x){ return x && String(x.id) === s; })[0] || null; return !!hit; }); return hit; }
function photoEach(id, f){ var s = String(id), seen = []; photoLists().forEach(function(l){ (l || []).forEach(function(x){ if(x && String(x.id) === s && seen.indexOf(x) === -1){ seen.push(x); f(x); } }); }); }
function recFlat(){ var out = []; (S.recents || []).forEach(function(g){ out = out.concat(g.rows); }); return out; }
/* after a fix, a move or the bin: the page behind shows it */
function fixRepaint(){
  if(S.view === 'profile' || S.view === 'gallery'){ if(S.filt !== 'all') filtSoon(); profilePaint(); }
  else if(S.view === 'recents') renderRecents();
  else if(S.view === 'home') homePhotosPaint();
}

/* ---- 1. select several ---- */
var SEL = { on: false, ids: [], at: '', key: '', lp: null, skip: 0 }, SHARING = false;
function selKey(){ return S.view + ':' + (S.pid || ''); }
function selOk(){ return !!S.user && (S.view === 'profile' || S.view === 'gallery' || S.view === 'recents') && !document.body.classList.contains('scs-on'); }
function selTile(el){ var t = el && el.closest ? el.closest('.ph[data-ph],.ph[data-rec]') : null; return t && app.contains(t) && !t.closest('.mph') ? t : null; }
function selIdOf(t){ return t.getAttribute('data-ph') || t.getAttribute('data-rec') || ''; }
function selCls(id){ return SEL.on && SEL.ids.indexOf(String(id)) !== -1 ? ' picked' : ''; }
function selAttr(id){ return SEL.on ? ' aria-pressed="' + (SEL.ids.indexOf(String(id)) !== -1) + '"' : ''; }
function selPk(){ return SEL.on ? '<span class="pk" aria-hidden="true">' + ICON.tick + '</span>' : ''; }
function selBtnHtml(cls){ return '<button type="button" id="selBtn"' + (cls ? ' class="' + cls + '"' : '') + ' aria-pressed="' + SEL.on + '">' + (SEL.on ? 'Done' : 'Select') + '</button>'; }
function selTiles(){ return [].filter.call(app.querySelectorAll('.ph[data-ph],.ph[data-rec]'), function(t){ return !t.closest('.mph'); }); }
function selRows(){ return SEL.ids.map(photoById).filter(realPhoto); }
function selStart(t){ if(!selOk()) return; SEL.on = true; SEL.ids = []; SEL.at = ''; SEL.key = selKey(); document.body.classList.add('sel-on'); if(t) selToggle(t, false); else selPaint(); }
function selEnd(){ if(!SEL.on && !document.getElementById('selbar')) return; SEL.on = false; SEL.ids = []; SEL.at = ''; document.body.classList.remove('sel-on'); var b = document.getElementById('selbar'); if(b) b.remove(); selPaint(); }
function selSync(){ if(!SEL.on) return; if(!selOk() || SEL.key !== selKey()) return selEnd(); selPaint(); }
function selToggle(t, range){
  var id = selIdOf(t); if(!id) return;
  if(/^q:/.test(id)){ toast('This photo is still sending. Pick it once it is saved.'); return; }
  if(range && SEL.at && SEL.at !== id){
    var all = selTiles().map(selIdOf), a = all.indexOf(SEL.at), b = all.indexOf(id);
    if(a !== -1 && b !== -1){ all.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(function(x){ if(!/^q:/.test(x) && SEL.ids.indexOf(x) === -1) SEL.ids.push(x); }); SEL.at = id; return selPaint(); }
  }
  var i = SEL.ids.indexOf(id); if(i === -1) SEL.ids.push(id); else SEL.ids.splice(i, 1); SEL.at = id; selPaint();
}
function selBarHtml(){
  var rows = selRows(), n = SEL.ids.length, dl = noCam(), dis = n ? '' : ' disabled';
  return '<div class="selrow"><button type="button" id="selX">Cancel</button><b id="selN" aria-live="polite">' + (n ? n + ' selected' : 'Tap photos to pick them') + '</b></div><div class="selacts">' +
    '<button type="button" class="solid" id="selShare"' + dis + '>' + ICON.share + (dl ? 'Download clean' : 'Share clean') + '</button>' +
    '<button type="button" id="selStamp"' + dis + '>' + ICON.lock + (dl ? 'Download stamped' : 'Share stamped') + '</button>' +
    (rows.some(origOk) ? '<button type="button" id="selOrig">' + ICON.save + 'Save originals</button>' : '') +
    (rows.some(binOk) ? '<button type="button" id="selBin">' + ICON.bin + 'Move to bin</button>' : '') + '</div>';
}
function selPaint(){
  selTiles().forEach(function(t){ var on = SEL.on && SEL.ids.indexOf(selIdOf(t)) !== -1, pk = t.querySelector('.pk');
    t.classList.toggle('picked', on);
    if(SEL.on){ t.setAttribute('aria-pressed', String(on)); if(!pk) t.insertAdjacentHTML('beforeend', '<span class="pk" aria-hidden="true">' + ICON.tick + '</span>'); }
    else { t.removeAttribute('aria-pressed'); if(pk) pk.remove(); } });
  [].forEach.call(document.querySelectorAll('#selBtn'), function(b){ b.textContent = SEL.on ? 'Done' : 'Select'; b.setAttribute('aria-pressed', String(SEL.on)); });
  var bar = document.getElementById('selbar');
  if(!SEL.on){ if(bar) bar.remove(); return; }
  if(!bar){ bar = document.createElement('div'); bar.id = 'selbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Selected photos'); document.body.appendChild(bar); }
  var sig = SEL.ids.join() + '|' + noCam() + '|' + BIN.has;
  if(bar.getAttribute('data-sig') !== sig){ var f = document.activeElement && bar.contains(document.activeElement) ? document.activeElement.id : ''; bar.setAttribute('data-sig', sig); bar.innerHTML = selBarHtml(); var g = f && document.getElementById(f); if(g && !g.disabled) g.focus(); }
}
/* a long press (a finger, half a second, not moving) starts it or picks one more; the click the finger leaves behind
   when it lifts does nothing, wherever it lands (after the review: the new bar may be under the finger by then) */
function lpStop(){ if(SEL.lp){ clearTimeout(SEL.lp.t); SEL.lp = null; } }
function lpFire(){ var l = SEL.lp; if(!l) return; SEL.lp = null; clearTimeout(l.t); if(!document.body.contains(l.el)) return; SEL.skip = Date.now() + 30000; if(!SEL.on) selStart(l.el); else selToggle(l.el, false); try{ if(navigator.vibrate) navigator.vibrate(12); }catch(_v){} }
document.addEventListener('pointerdown', function(e){
  SEL.skip = 0;   /* a new touch: no click is left over from a long press any more */
  if(e.pointerType === 'mouse' || !selOk()) return; var t = selTile(e.target); lpStop(); if(!t) return;
  SEL.lp = { x: e.clientX, y: e.clientY, el: t, t: setTimeout(lpFire, 480) };
}, true);
document.addEventListener('pointermove', function(e){ if(SEL.lp && Math.abs(e.clientX - SEL.lp.x) + Math.abs(e.clientY - SEL.lp.y) > 10) lpStop(); }, true);
document.addEventListener('pointerup', function(){ lpStop(); if(SEL.skip > Date.now()) SEL.skip = Date.now() + 600; }, true);   /* the finger's own click comes right after it lifts */
document.addEventListener('pointercancel', lpStop, true);
document.addEventListener('contextmenu', function(e){ var t = selTile(e.target); if(!t) return; if(SEL.lp && SEL.lp.el === t){ e.preventDefault(); lpFire(); } else if(SEL.skip > Date.now()) e.preventDefault(); }, true);
document.addEventListener('click', function(e){
  if(SEL.skip > Date.now()){ SEL.skip = 0; e.preventDefault(); e.stopImmediatePropagation(); return; }
  var t = selTile(e.target); if(!t || !S.user) return;
  if(SEL.on){ e.preventDefault(); e.stopImmediatePropagation(); selToggle(t, !!e.shiftKey); return; }
  if((e.shiftKey || e.ctrlKey || e.metaKey) && selOk()){ e.preventDefault(); e.stopImmediatePropagation(); selStart(t); }
}, true);

/* Share clean: each photo redrawn (no location or camera details in the file, no stamp). Share stamped: redrawn with a
   band under the photo. On a phone the share sheet; at a computer, or when the phone cannot share files, downloads */
function cleanFile(ph, name){ return fetch(ph._src).then(function(r){ return r.blob(); }).then(function(b){ return scale(b, 4096, 0.92); }).then(function(b){ return new File([b], name, { type: 'image/jpeg' }); }); }
function compass(d){ var n = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']; return n[Math.round(((+d % 360) + 360) % 360 / 45) % 8]; }
/* the place on the band (after the review): the point the phone measured and how close it was; the client's street only
   when that point is at the client's house (150 m from its map point), else how far from it; no fix, "no location" */
function stampPlace(ph, p){
  if(!(ph.lat != null && ph.lng != null && geoOk(ph.lat, ph.lng))) return 'no location';
  var la = +ph.lat, lo = +ph.lng, xy = Math.abs(la).toFixed(4) + (la >= 0 ? ' N, ' : ' S, ') + Math.abs(lo).toFixed(4) + (lo >= 0 ? ' E' : ' W');
  if(+ph.place_accuracy_m > 0) xy += ', within ' + Math.round(+ph.place_accuracy_m) + ' m';
  var town = p ? [street(p), p.city].filter(Boolean).join(', ') : '', at = p ? geoCached(p) : null, d = at ? distMi({ lat: la, lon: lo }, at) : null;
  if(!town || d == null || isNaN(d)) return xy;
  if(d <= 150 / 1609.344) return town + ' (' + xy + ')';
  return xy + ' · ' + (d < 10 ? d.toFixed(1) : String(Math.round(d))) + ' mi from ' + town;
}
function stampLines(ph){
  var p = cliOf(ph.project_id), lib = ph.source === 'library', st = !!ph.taken_at && !lib, out = [];
  out.push(st ? 'Taken ' + fmtTime(ph.taken_at) : 'No proof stamp · added ' + fmtTime(ph.received_at || ph.created_at));
  out.push('Place: ' + stampPlace(ph, p));
  out.push('By ' + whoOf(ph));
  if(ph.heading_deg != null && ph.heading_deg !== '' && !isNaN(+ph.heading_deg)) out.push('Facing ' + compass(ph.heading_deg) + ' (' + Math.round(((+ph.heading_deg % 360) + 360) % 360) + '°)');
  out.push(ph.original_sha256 ? 'Original fingerprint ' + String(ph.original_sha256).slice(0, 12) : 'Original fingerprint not saved');
  return out;
}
function stampFile(ph, name){
  return fetch(ph._src).then(function(r){ return r.blob(); }).then(function(b){ return new Promise(function(res, rej){
    var url = URL.createObjectURL(b), img = new Image();
    img.onload = function(){
      try{
        var nw = img.naturalWidth || 1, nh = img.naturalHeight || 1, W = Math.max(640, Math.min(4096, nw)), H = Math.round(nh * W / nw);
        var fs = Math.max(14, Math.round(W / 42)), pad = Math.round(fs * 0.8), lh = Math.round(fs * 1.35), font = '600 ' + fs + 'px Figtree, Arial, sans-serif';
        var c = document.createElement('canvas'), x = c.getContext('2d'), lines = []; x.font = font;
        stampLines(ph).forEach(function(t){ var w = t.split(' '), cur = '';
          w.forEach(function(word){ var nx = cur ? cur + ' ' + word : word; if(cur && x.measureText(nx).width > W - pad * 2){ lines.push(cur); cur = word; } else cur = nx; }); if(cur) lines.push(cur); });
        var band = pad * 2 + lines.length * lh; c.width = W; c.height = H + band;
        x = c.getContext('2d'); x.drawImage(img, 0, 0, W, H); x.fillStyle = '#142334'; x.fillRect(0, H, W, band);
        x.fillStyle = '#ffffff'; x.font = font; x.textBaseline = 'top';
        lines.forEach(function(t, i){ x.fillText(t, pad, H + pad + i * lh); });
        URL.revokeObjectURL(url);
        c.toBlob(function(o){ o ? res(new File([o], name, { type: 'image/jpeg' })) : rej(new Error('stamp')); }, 'image/jpeg', 0.9);
      }catch(e){ URL.revokeObjectURL(url); rej(e); }
    };
    img.onerror = function(){ URL.revokeObjectURL(url); rej(new Error('this photo could not be opened')); };
    img.src = url; }); });
}
async function shareMany(rows, kind, dl){
  rows = (rows || []).filter(function(r){ return r && r._src; }); if(!rows.length){ toast('No photo to share.'); return; }
  if(SHARING) return; SHARING = true;
  var one = rows.length === 1, files = [], bad = 0, tag = kind === 'stamp' ? '-stamped' : '';
  if(!one) toast((kind === 'stamp' ? 'Stamping ' : 'Getting ') + rows.length + ' photos ready…');
  for(var k = 0; k < rows.length; k++){
    var name = 'cardinal-photo' + (one ? '' : '-' + (k + 1)) + tag + '.jpg';
    try{ files.push(await (kind === 'stamp' ? stampFile(rows[k], name) : cleanFile(rows[k], name))); }catch(e){ bad++; }
  }
  SHARING = false;
  if(!files.length){ toast(one ? 'Could not share this photo.' : 'Could not get the photos ready. Try again.'); return; }
  return shareFiles(files, dl, bad ? ' ' + bad + (bad === 1 ? ' photo' : ' photos') + ' could not be read.' : '', kind);
}
async function shareFiles(files, dl, note, kind){
  if(scOpen()){ SHHOLD = { files: files, dl: dl, note: note }; return false; }   /* after the review: Show a customer opened meanwhile */
  if(!dl && navigator.share && navigator.canShare){
    var can = false; try{ can = navigator.canShare({ files: files }); }catch(e){}
    if(can){ try{ await navigator.share({ files: files }); if(note) toast(note.trim()); return true; }
      catch(e){ if(e && e.name === 'AbortError') return false; if(e && e.name === 'NotAllowedError') return shareReady(files, note); } }
  }
  saveFiles(files);
  toast((files.length === 1 ? 'Saved to this device' : 'Saved ' + files.length + ' photos to this device') + (kind === 'stamp' ? ', each with its stamp band.' : ', with no location in the file' + (files.length === 1 ? '.' : 's.')) + (note || ''));
  return true;
}
/* after the review: photos (or originals) that got ready while Show a customer was open are not shared, saved or offered
   over it; they wait, and are offered with one tap once its X or Esc has closed it */
var SHHOLD = null;
function toastOff(){ var t = document.getElementById('toast'); if(t) t.hidden = true; clearTimeout(toastT); }
function shareHeld(){ var x = SHHOLD; SHHOLD = null; if(x && S.user) shareReady(x.files, x.note, x.dl); }
/* a phone allows the share sheet only right after a tap: when getting the photos ready took too long, one more tap */
function shareReady(files, note, dl){
  if(scOpen()){ SHHOLD = { files: files, dl: dl, note: note }; return false; }
  closeOver(); scrim(); toastOff();   /* the "getting ready" words are done: they do not sit over this sheet's buttons */
  var orig = files.some(function(f){ return f.name === 'fingerprints.txt'; }), n = orig ? files.length - 1 : files.length, can = !dl && !orig && !!navigator.share;
  var el = document.createElement('section'); el.className = 'pick'; el.id = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', orig ? 'Originals ready' : 'Photos ready');
  el.innerHTML = '<h3>' + (orig ? (n === 1 ? 'The original is ready' : n + ' originals are ready') : n === 1 ? 'The photo is ready' : n + ' photos are ready') + '</h3><p>' + esc((can ? 'Tap Share to send ' : 'Tap Save to keep ') + (n === 1 ? 'it.' : 'them.') + (note || '')) + '</p>' +
    (can ? '<button class="big solid" id="srGo">' + ICON.share + 'Share</button>' : '') + '<button class="big' + (can ? '' : ' solid') + '" id="srSave">' + ICON.save + 'Save to this device</button><button class="big" id="srX">Close</button>';
  document.body.appendChild(el);
  if(can) document.getElementById('srGo').onclick = function(){ closeOver(); navigator.share({ files: files }).catch(function(e){ if(!e || e.name !== 'AbortError') saveFiles(files); }); };
  document.getElementById('srSave').onclick = function(){ closeOver(); saveFiles(files); toast('Saved to this device.'); };
  document.getElementById('srX').onclick = closeOver;
  document.getElementById(can ? 'srGo' : 'srSave').focus();
  return true;
}
function saveFiles(files){
  files.forEach(function(f, i){ setTimeout(function(){ var a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 60000); }, i * 250); });
}
/* Save originals: the office (Theo, Joan), production (Curtis, Scottie) and the person who took each photo. The files as
   they were kept, and a text file with each one's SHA-256 and whether it matches the fingerprint saved when taken.
   After the review: a photo with no original kept is saved as its stored copy, named copy-N, and the text file says so */
function origOk(ph){ return realPhoto(ph) && (isWide() || String(ph.created_by || '').toLowerCase() === myEmail()); }
async function saveOriginals(rows){
  var ok = (rows || []).filter(origOk), skip = (rows || []).length - ok.length;
  if(!ok.length){ toast('Only the person who took a photo, or the office, can save its original.'); return; }
  toast('Getting ' + ok.length + (ok.length === 1 ? ' original' : ' originals') + ' ready…');
  var paths = ok.map(function(r){ return r.original_path || r.storage_path || ''; }), need = paths.filter(Boolean), urls = {};
  if(need.length){ try{ var res = await withTimeout(sb.storage.from('photos').createSignedUrls(need, 600)); if(res && !res.error && Array.isArray(res.data)) res.data.forEach(function(d, i){ if(d && d.signedUrl && !d.error) urls[d.path || need[i]] = d.signedUrl; }); }catch(e){} }
  var files = [], lines = ['Cardinal Roofing originals, saved ' + new Date().toLocaleString(), 'SHA-256 of each file, and whether it matches the fingerprint saved when the photo was taken.', ''], miss = 0, copies = 0;
  for(var k = 0; k < ok.length; k++){
    var r = ok[k], orig = !!r.original_path, u = paths[k] ? urls[paths[k]] : '';
    if(!u && orig) miss++;   /* an original that could not be read is never stood in for by the copy */
    if(!u && orig) continue;
    if(!u && r.data) u = r.data;
    if(!u){ miss++; continue; }
    try{
      var b = await (await fetch(u)).blob(), ext = /png/.test(b.type) ? 'png' : /heic|heif/.test(b.type) ? 'heic' : /svg/.test(b.type) ? 'svg' : 'jpg', name = (orig ? 'original-' : 'copy-') + (k + 1) + '.' + ext, hx = await sha256(b);
      files.push(new File([b], name, { type: b.type || 'image/jpeg' }));
      if(!orig) copies++;
      lines.push(name + '  ' + hx + '  ' + (!orig ? 'no original kept: this is the stored copy' : r.original_sha256 ? (hx === String(r.original_sha256).toLowerCase() ? 'matches the saved fingerprint' : 'DIFFERS from the saved fingerprint ' + r.original_sha256) : 'no fingerprint saved'));
    }catch(e){ miss++; }
  }
  if(!files.length){ toast('Could not get the originals. Check the connection.'); return; }
  files.push(new File([lines.join('\n') + '\n'], 'fingerprints.txt', { type: 'text/plain' }));
  var said = (copies ? ' ' + copies + ' had no original kept: saved as the stored ' + (copies === 1 ? 'copy (copy-N).' : 'copies (copy-N).') : '') + (skip ? ' ' + skip + ' skipped: not yours to save.' : '') + (miss ? ' ' + miss + ' could not be read.' : '');
  if(scOpen()){ SHHOLD = { files: files, dl: true, note: said }; return; }   /* after the review: not over Show a customer */
  saveFiles(files);
  toast('Saved ' + (files.length - 1) + (files.length === 2 ? ' file' : ' files') + ' and fingerprints.txt.' + said);
}

/* ---- 6. the bin ---- */
var BIN = { has: false, asked: false, p: null, t: null, tries: 0, last: 0 }, BINROWS = null, BINP = null, BINNING = false;
function binMissing(e){ var c = e && e.code, m = String((e && (e.message || e.details)) || ''); return c === '42703' || c === 'PGRST204' || /binned_(at|by)/i.test(m); }
function binSeen(){ try{ return localStorage.getItem('perch.bin') === '1'; }catch(e){ return false; } }
/* is the bin there? One light read: the column there or missing is an answer (kept on this device), and a failed or slow
   read is not. After the review: a read that fails keeps what this device last saw (so binned photos stay out once the
   bin has been seen), and is asked again (in 30 s and longer each time, on a new screen, on coming back to Perch, on the
   signal coming back); when the answer changes, the counts, Recents and the open client are read again */
function binProbe(){
  if(BIN.asked) return Promise.resolve(false);
  if(BIN.p) return BIN.p;
  var p = BIN.p = (async function(){
    var was = BIN.has, yes = false, miss = false; BIN.last = Date.now();
    try{ var r = await withTimeout(sb.from('project_photos').select('id,shot_key,binned_at').limit(1), Math.min(loadMs(), 4000));
      if(r && r.error){ if(binMissing(r.error)) miss = true; } else if(r) yes = true;
    }catch(e){}
    if(yes || miss){ BIN.asked = true; BIN.has = yes; clearTimeout(BIN.t); try{ if(yes) localStorage.setItem('perch.bin', '1'); else localStorage.removeItem('perch.bin'); }catch(e2){} }
    else { if(binSeen()) BIN.has = true; binLater(); }
    return BIN.has !== was;
  })();
  p.then(function(){ if(BIN.p === p) BIN.p = null; }, function(){ if(BIN.p === p) BIN.p = null; });
  return p;
}
function binLater(){ clearTimeout(BIN.t); if(BIN.asked) return; var t = +window.PERCH_BIN_RETRY_MS, ms = t > 0 ? t : Math.min(300000, 30000 * Math.pow(2, BIN.tries)); BIN.tries = Math.min(BIN.tries + 1, 4); BIN.t = setTimeout(binRetry, ms); }
async function binRetry(){ if(BIN.asked || BIN.p || !S.user) return; if(await binProbe()) binFlip(); }
function binKick(){ if(!BIN.asked && !BIN.p && S.user && BIN.last && Date.now() - BIN.last > 10000) binRetry(); }
document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'visible') binKick(); });
window.addEventListener('online', function(){ binKick(); });
/* the bin's answer changed after the lists were read: read them again, binned photos left out (or back) */
function binFlip(){
  BINROWS = null; if(!S.user) return;
  var pid = S.pid;
  loadClients().then(function(){
    if(!S.user) return;
    retry('recents');
    if(pid && pid === S.pid){ retry('photos'); loadShots(pid).then(function(){ if(pid === S.pid && (S.view === 'profile' || S.view === 'gallery')) profilePaint(); }, function(){}); }
    if(S.view !== 'chat') rerender();
  }, function(){});
}
function binF(q){ return BIN.has && q && typeof q.is === 'function' ? q.is('binned_at', null) : q; }
function binOk(ph){ return BIN.has && realPhoto(ph) && (isAdmin2() || String(ph.created_by || '').toLowerCase() === myEmail()); }
/* a binned photo goes from every list at once: the client's photos, its filter, By shot, Recents, the counts, Home */
function photoGone(ph){
  var s = String(ph.id), has = function(l){ return (l || []).some(function(x){ return String(x.id) === s; }); }, drop = function(l){ return (l || []).filter(function(x){ return String(x.id) !== s; }); };
  if(!photoLists().some(has)) return;   /* after the review: already gone (a second tap): the counts change once */
  if(has(S.photos)){ S.photos = drop(S.photos); S.total = Math.max(0, S.total - 1); }
  if(S.fp && has(S.fp)){ S.fp = drop(S.fp); S.ftotal = Math.max(0, S.ftotal - 1); }
  if(ph.project_id === S.pid && ph.stage_mark && S.fc[ph.stage_mark] != null) S.fc[ph.stage_mark] = Math.max(0, S.fc[ph.stage_mark] - 1);
  S.shotRows = drop(S.shotRows);
  if(S.recents) S.recents = recGroups(recFlat().filter(function(x){ return String(x.id) !== s; }));
  if(VSET && VSET.rows) VSET.rows = drop(VSET.rows);
  var m = S.meta[ph.project_id];
  if(m){ m.n = Math.max(0, (m.n || 1) - 1);
    if(ph.shot_key && m.shots && m.shots[ph.shot_key]){ m.shots[ph.shot_key]--; if(m.shots[ph.shot_key] <= 0) delete m.shots[ph.shot_key]; }
    if(new Date(ph.created_at).toDateString() === new Date().toDateString()){ m.today = Math.max(0, (m.today || 1) - 1); if(ph.source === 'camera' && m.cam) m.cam--; }
    if(m.cover && m.cover === ph.storage_path){ var nx = S.pid === ph.project_id ? S.photos.filter(function(x){ return !!x.storage_path; })[0] : null; m.cover = nx ? nx.storage_path : null; } }
  FIXDIRTY = true;
}
async function binSet(rows, on){
  var n = 0, bad = 0, me = myEmail();
  for(var k = 0; k < rows.length && BIN.has; k++){
    var ph = rows[k];
    try{
      var r = await withTimeout(sb.from('project_photos').update(on ? { binned_at: new Date().toISOString(), binned_by: me } : { binned_at: null, binned_by: null }).eq('id', ph.id).select('id'));
      if(r && r.error){ if(binMissing(r.error)){ BIN.has = false; BIN.asked = true; try{ localStorage.removeItem('perch.bin'); }catch(e2){} } throw r.error; }
      if(!r || !Array.isArray(r.data) || !r.data.length) throw new Error('not saved');
      n++; if(on) photoGone(ph);
    }catch(e){ bad++; }
  }
  return { n: n, bad: bad };
}
async function binMove(rows){
  if(BINNING) return null;   /* after the review: a second tap while the first is saving does nothing */
  rows = (rows || []).filter(binOk);
  if(!rows.length){ toast('Only the person who took a photo, or Theo or Joan, can move it to the bin.'); return null; }
  BINNING = true; var bs = [].slice.call(document.querySelectorAll('#selBin, #vPanel [data-fx="bin"]')); bs.forEach(function(b){ b.disabled = true; });
  var r = null; try{ r = await binSet(rows, true); }finally{ BINNING = false; bs.forEach(function(b){ if(b.isConnected) b.disabled = false; }); }
  var say = function(t){ if(!scOpen()) toast(t); };   /* after the review: no staff words over Show a customer */
  if(!BIN.has){ say('The bin is not switched on yet.'); return r; }
  if(r.n){ BINROWS = null; say((r.n === 1 ? 'Moved to the bin.' : 'Moved ' + r.n + ' photos to the bin.') + ' Bin in the menu restores ' + (r.n === 1 ? 'it' : 'them') + ' for 30 days.' + (r.bad ? ' ' + r.bad + ' could not be moved.' : '')); }
  else say('Could not move ' + (rows.length === 1 ? 'the photo' : 'the photos') + ' to the bin. Check the connection and try again.');
  return r;
}
function binRowHtml(ph){
  var p = cliOf(ph.project_id), who = ph.binned_by ? whoOf({ created_by: ph.binned_by }) : 'someone';
  return '<div class="card binrow" data-binph="' + esc(ph.id) + '"><img src="' + esc(ph._thumb || ph._src || '') + '" alt="" loading="lazy"><div class="bi"><b>' + esc(p ? titleOf(p) : 'A client') + '</b><span>' + esc('Binned by ' + who + ' · ' + agoShort(ph.binned_at)) + '</span><span>' + esc('Taken by ' + whoOf(ph) + ' · ' + fmtTime(ph.taken_at || ph.created_at)) + '</span></div><button type="button" class="dbtn" data-restore="' + esc(ph.id) + '">Restore</button></div>';
}
function renderBin(){
  S.view = 'bin';
  var body = BINROWS == null ? (S.lerr.bin ? failHtml('bin', 'Couldn’t load the bin.') : '<div class="empty">Loading…</div>') : !BINROWS.length ? '<div class="empty">' + (isAdmin2() ? 'The bin is empty.' : 'None of your photos is in the bin.') + '</div>' : BINROWS.map(binRowHtml).join('');
  app.innerHTML = '<main class="wrap"><div class="top"><h1>Bin</h1></div><p class="binnote">' + (isAdmin2() ? 'Photos anyone moved to the bin' : 'Your photos in the bin') + ', for 30 days after they were binned. Restore puts a photo back with its client.</p><div id="binlist">' + body + '</div></main>' + tabbar();
  if(BINROWS == null && !BINP && !S.lerr.bin) binLoad();
}
function binLoad(){
  var since = new Date(nowMs() - 30 * 864e5).toISOString(), me = myEmail(), adm = isAdmin2();
  var p = BINP = (async function(){
    var r = await withTimeout(sb.from('project_photos').select(PCOLS + ',binned_at,binned_by').not('binned_at', 'is', null).gte('binned_at', since).order('binned_at', { ascending: false }).limit(300));
    if(r.error) throw r.error;
    var rows = (r.data || []).filter(function(x){ return x.binned_at && nowMs() - new Date(x.binned_at) <= 30 * 864e5 && (adm || String(x.created_by || '').toLowerCase() === me); });
    return sign(rows);
  })();
  p.then(function(rows){ if(BINP !== p) return; BINP = null; BINROWS = rows; delete S.lerr.bin; if(S.view === 'bin') renderBin(); },
    function(){ if(BINP !== p) return; BINP = null; S.lerr.bin = 'fail'; if(S.view === 'bin') renderBin(); });
}
async function binRestore(id){
  var ph = (BINROWS || []).filter(function(x){ return String(x.id) === String(id); })[0]; if(!ph) return;
  var b = document.querySelector('[data-restore="' + String(id).replace(/["\\]/g, '') + '"]'); if(b){ b.disabled = true; b.textContent = 'Restoring…'; }
  var r = await binSet([ph], false), p = cliOf(ph.project_id);
  if(r.n){
    BINROWS = (BINROWS || []).filter(function(x){ return x !== ph; });
    var m = S.meta[ph.project_id]; if(m){ m.n = (m.n || 0) + 1; if(ph.shot_key){ m.shots = m.shots || {}; m.shots[ph.shot_key] = (m.shots[ph.shot_key] || 0) + 1; } }
    S.recents = null; RECP = null;
    toast('Restored. It is back with ' + (p ? titleOf(p) : 'its client') + '.');
  } else toast('Couldn’t restore it. Check the connection and try again.');
  if(S.view === 'bin') renderBin();
}

/* ---- 2. fix a photo: the viewer's menu ---- */
var VCUR = null, FIXDIRTY = false, FXSAVE = false;
function fixOk(ph){ return realPhoto(ph) && !!S.user; }
/* after the review: a photo's files stay in its first client's folder, and the photo store lets only Theo, Joan and
   Curtis open any folder; so until the files move with it, only they are offered Move to another client (a rep who can
   see the new client and not the old one could not open the photo) */
var FULL20 = ['theo@cardinalrenovations.net', 'joan@cardinalrenovations.net', 'curtis@cardinalrenovations.net'];
function moveOk(){ return FULL20.indexOf(myEmail()) !== -1; }
function vMoreHtml(ph){ return fixOk(ph) ? '<button class="iconbtn" id="vMore" aria-label="Fix this photo" aria-haspopup="dialog">' + ICON.dots + '</button>' : '<span style="width:44px"></span>'; }
function fxRow(k, icon, label, small, extra){ return '<button type="button" class="opt" data-fx="' + k + '"' + (extra || '') + '>' + icon + '<span>' + esc(label) + (small ? '<small>' + esc(small) + '</small>' : '') + '</span>' + ICON.chev + '</button>'; }
function fxHead(title, back){ return '<div class="fxhead">' + (back ? '<button type="button" class="iconbtn" data-fx="menu" aria-label="Back">' + ICON.back + '</button>' : '') + '<h3>' + esc(title) + '</h3><button type="button" class="iconbtn" data-fx="close" aria-label="Close">' + ICON.x + '</button></div>'; }
function mvRows(q){
  var ph = VCUR, k = String(q || '').toLowerCase().trim(), n = 0;
  var l = S.clients.filter(function(p){ if(!ph || p.id === ph.project_id || p._q) return false; if(!k) return true; return [p.name, p.address, p.street, p.city].filter(Boolean).join(' ').toLowerCase().indexOf(k) !== -1; });
  return l.slice(0, 60).map(function(p){ n++; return '<button type="button" class="opt" data-mv="' + esc(p.id) + '"><span>' + esc(titleOf(p)) + '<small>' + esc(place(p) || 'No address yet') + '</small></span>' + ICON.chev + '</button>'; }).join('') || '<p class="fxnote">No other client matches.</p>';
}
function vFixHtml(ph, mode, arg){
  var p = cliOf(ph.project_id), pn = p ? titleOf(p) : 'this client';
  if(mode === 'cap') return fxHead('Caption', true) + '<label class="field">Caption<input id="fxCap" type="text" maxlength="300" autocomplete="off" enterkeyhint="done" value="' + esc(ph.caption || '') + '"></label><p class="msg" id="fxErr" role="alert"></p><button type="button" class="big solid" data-fx="capgo">Save caption</button>';
  if((mode === 'move' || mode === 'mvok') && !moveOk()) mode = 'menu';
  if(mode === 'move') return fxHead('Move to another client', true) + '<p class="fxnote">Only the client changes. The photo and its files stay as they are, so the files stay in this client’s folder.</p><label class="search">' + ICON.search + '<input id="fxQ" type="search" placeholder="Name or address" aria-label="Find a client" autocomplete="off"></label><div id="fxList">' + mvRows('') + '</div>';
  if(mode === 'mvok'){ var p2 = cliOf(arg); if(!p2) return vFixHtml(ph, 'move');
    return fxHead('Move this photo?', true) + '<p class="fxnote">Move this photo from <b>' + esc(pn) + '</b> to <b>' + esc(titleOf(p2)) + '</b>?</p><p class="msg" id="fxErr" role="alert"></p><button type="button" class="big solid" data-fx="mvgo" data-to="' + esc(p2.id) + '">Move photo</button><button type="button" class="big" data-fx="move">Pick another client</button>'; }
  if(mode === 'tag'){
    var sh = p ? shotsFor(p) : [], cur = ph.shot_key || '', mk = ph.stage_mark || '';
    var b = function(kind, k, label){ var on = kind === 'shot' ? cur === k : mk === k; return '<button type="button" class="opt" data-fx="' + kind + '" data-k="' + esc(k) + '" aria-pressed="' + on + '">' + (on ? ICON.tick : ICON.tag) + '<span>' + esc(label) + '</span></button>'; };
    return fxHead('Tag this photo', true) + '<p class="fxlab">Before, Build, After</p>' + b('mark', 'before', 'Before') + b('mark', 'build', 'Build') + b('mark', 'after', 'After') + b('mark', '', 'No mark') +
      '<p class="fxlab">Shot</p>' + (sh.length ? sh.map(function(x){ return b('shot', x.key, x.label); }).join('') + b('shot', '', 'Not a shot') : '<p class="fxnote">This job has no shot list.</p>') + '<p class="msg" id="fxErr" role="alert"></p>';
  }
  var tg = [ph.shot_key ? shotName(ph.shot_key) || 'A shot' : '', MARKS[ph.stage_mark] || ''].filter(Boolean).join(' · ');
  return fxHead('Fix this photo', false) + fxRow('cap', ICON.edit, 'Edit caption', ph.caption || 'No caption yet') + (moveOk() ? fxRow('move', ICON.move, 'Move to another client', 'Now with ' + pn) : '') +
    fxRow('tag', ICON.tag, 'Tag a shot, or Before, Build, After', tg || 'Not tagged') + (binOk(ph) ? fxRow('bin', ICON.bin, 'Move to bin', 'Restore it from Bin for 30 days') : '');
}
function vFix(mode, arg){
  var v = document.getElementById('viewer'), ph = VCUR, pn = document.getElementById('vPanel');
  if(mode === 'close'){ if(pn) pn.remove(); var d = document.getElementById('vDim'); if(d) d.remove(); var mb = document.getElementById('vMore'); if(mb) mb.focus(); return; }
  if(!v || !ph || String(v.dataset.ph) !== String(ph.id)) return;
  if(!pn){ var dim = document.createElement('div'); dim.className = 'vdim'; dim.id = 'vDim'; v.appendChild(dim); pn = document.createElement('section'); pn.className = 'vpanel'; pn.id = 'vPanel'; pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-label', 'Fix this photo'); v.appendChild(pn); }
  pn.setAttribute('data-mode', mode); pn.innerHTML = vFixHtml(ph, mode, arg); pn.scrollTop = 0;
  var f = pn.querySelector('#fxCap, #fxQ') || pn.querySelector('.opt, .big') || pn.querySelector('button'); if(f) try{ f.focus({ preventScroll: true }); }catch(e){ f.focus(); }
}
/* one column at a time, read back (no row back means it was not saved); every copy of the photo on screen changes */
async function photoSet(ph, col, val){
  var patch = {}; patch[col] = val;
  try{ var r = await withTimeout(sb.from('project_photos').update(patch).eq('id', ph.id).select('id'));
    if(!r || r.error || !Array.isArray(r.data) || !r.data.length) return false;
  }catch(e){ return false; }
  photoEach(ph.id, function(x){ x[col] = val; });
  return true;
}
function vRedraw(){ var v = document.getElementById('viewer'); if(!v) return; var id = v.dataset.ph; v.remove(); renderViewer(id, 'vMore'); FIXDIRTY = true; var nb = document.getElementById('vMore'); if(nb) nb.focus(); }
function fxBusy(sel, t){ var b = document.querySelector(sel); if(b){ if(t){ b.setAttribute('data-was', b.textContent); b.textContent = t; b.disabled = true; } else { b.textContent = b.getAttribute('data-was') || b.textContent; b.disabled = false; } } }
async function fixCaption(){
  var ph = VCUR, inp = document.getElementById('fxCap'); if(!ph || !inp || FXSAVE) return;   /* after the review: Enter again while saving does nothing */
  var val = inp.value.replace(/\s+/g, ' ').trim(), old = String(ph.caption || '').trim();
  if(val === old) return vFix('close');
  fxBusy('[data-fx="capgo"]', 'Saving…'); FXSAVE = true; var okc = false;
  try{ okc = await photoSet(ph, 'caption', val || null); }finally{ FXSAVE = false; }
  if(!okc){ fxBusy('[data-fx="capgo"]'); var er = document.getElementById('fxErr'); if(er) er.textContent = 'Couldn’t save the caption, so it is still the old one. Check the connection and try again.'; return; }
  vRedraw(); toast('Caption saved.');
}
async function fixTag(col, val){
  var ph = VCUR; if(!ph) return; val = val || null; var old = ph[col] || null; if(old === val) return vFix('close');
  [].forEach.call(document.querySelectorAll('#vPanel [data-k]'), function(b){ b.disabled = true; });
  if(!(await photoSet(ph, col, val))){ vFix('tag'); var er = document.getElementById('fxErr'); if(er) er.textContent = 'Couldn’t save the tag, so it is as it was. Check the connection and try again.'; return; }
  var m = S.meta[ph.project_id];
  if(col === 'shot_key'){
    if(m){ m.shots = m.shots || {}; if(old && m.shots[old]){ m.shots[old]--; if(m.shots[old] <= 0) delete m.shots[old]; } if(val) m.shots[val] = (m.shots[val] || 0) + 1; }
    if(ph.project_id === S.pid){ S.shotRows = S.shotRows.filter(function(x){ return String(x.id) !== String(ph.id); }); if(val) S.shotRows.unshift(ph); }
  } else if(ph.project_id === S.pid){ if(old && S.fc[old] != null) S.fc[old] = Math.max(0, S.fc[old] - 1); if(val && S.fc[val] != null) S.fc[val]++; if(val === 'after' && m) m.after = true; }
  vRedraw(); toast(col === 'shot_key' ? (val ? 'Tagged ' + (shotName(val) || 'as a shot') + '.' : 'Shot tag taken off.') : (val ? 'Marked ' + MARKS[val] + '.' : 'Mark taken off.'));
}
async function fixMove(to){
  var ph = VCUR, from = ph && ph.project_id, p1 = cliOf(from), p2 = cliOf(to); if(!ph || !p2 || !moveOk() || FXSAVE) return;
  fxBusy('[data-fx="mvgo"]', 'Moving…'); FXSAVE = true; var okm = false;
  try{ okm = await photoSet(ph, 'project_id', to); }finally{ FXSAVE = false; }
  if(!okm){ fxBusy('[data-fx="mvgo"]'); var er = document.getElementById('fxErr'); if(er) er.textContent = 'Couldn’t move the photo, so it is still with ' + (p1 ? titleOf(p1) : 'its client') + '. Check the connection and try again.'; return; }
  var s = String(ph.id), drop = function(l){ return (l || []).filter(function(x){ return String(x.id) !== s; }); };
  if(S.pid === from){ var a = S.photos.length; S.photos = drop(S.photos); if(S.photos.length < a) S.total = Math.max(0, S.total - 1);
    if(S.fp){ var b = S.fp.length; S.fp = drop(S.fp); if(S.fp.length < b) S.ftotal = Math.max(0, S.ftotal - 1); }
    S.shotRows = drop(S.shotRows); if(ph.stage_mark && S.fc[ph.stage_mark] != null) S.fc[ph.stage_mark] = Math.max(0, S.fc[ph.stage_mark] - 1); }
  var m0 = S.meta[from], m1 = S.meta[to] || (S.meta[to] = { n: 0, today: 0, shots: {} });
  if(m0){ m0.n = Math.max(0, (m0.n || 1) - 1); if(ph.shot_key && m0.shots && m0.shots[ph.shot_key]){ m0.shots[ph.shot_key]--; if(m0.shots[ph.shot_key] <= 0) delete m0.shots[ph.shot_key]; } if(m0.cover && m0.cover === ph.storage_path) m0.cover = null; }
  m1.n = (m1.n || 0) + 1; if(ph.shot_key){ m1.shots = m1.shots || {}; m1.shots[ph.shot_key] = (m1.shots[ph.shot_key] || 0) + 1; }
  if(S.recents) S.recents = recGroups(recFlat());
  FIXDIRTY = true; closeViewer(); toast('Moved to ' + titleOf(p2) + '.');
}
document.addEventListener('click', function(e){
  var t = e.target && e.target.closest ? e.target.closest('#vMore,#vDim,[data-fx],[data-mv]') : null; if(!t || !document.getElementById('viewer')) return;
  if(t.id === 'vMore') return vFix('menu');
  if(t.id === 'vDim') return vFix('close');
  if(t.hasAttribute('data-mv')) return vFix('mvok', t.getAttribute('data-mv'));
  var k = t.getAttribute('data-fx');
  if(k === 'close' || k === 'menu' || k === 'cap' || k === 'move' || k === 'tag') return vFix(k);
  if(k === 'capgo') return fixCaption();
  if(k === 'mvgo') return fixMove(t.getAttribute('data-to'));
  if(k === 'shot') return fixTag('shot_key', t.getAttribute('data-k'));
  if(k === 'mark') return fixTag('stage_mark', t.getAttribute('data-k'));
  if(k === 'bin') return binMove([VCUR]).then(function(r){ if(r && r.n) closeViewer(); });
});
document.addEventListener('input', function(e){ if(e.target && e.target.id === 'fxQ'){ var l = document.getElementById('fxList'); if(l) l.innerHTML = mvRows(e.target.value); } });

/* ---- 3. a shot that can't be taken ---- */
var CANTWHY = ['Rain or roof too slick', 'Not reachable safely', 'Not part of this job'];
function cantTick(){ return '<span class="tick ex" role="img" aria-label="Can’t be taken">' + ICON.dash + '</span>'; }
function cantBtn(x){ return '<button type="button" class="cant" data-cant="' + esc(x.key) + '" aria-haspopup="dialog" aria-label="' + esc('Missing. Can’t take ' + x.label + '?') + '"><span class="miss">Missing</span>' + ICON.down + '<span class="cantt">Can’t take it?</span></button>'; }
/* the notes, read once with the clients (a failed read leaves the shots as they were); the open chat counts too.
   After the review: the newest 2000 (not the oldest), with their ids, so a note removed from the chat stops counting */
function cantSoon(){
  try{ withTimeout(Promise.resolve(sb.from('job_messages').select('id,project_id,body,created_at').eq('deleted', false).like('body', "Can't take %").order('created_at', { ascending: false }).limit(2000)), Math.min(loadMs(), 6000))
    .then(function(r){ if(r && !r.error && Array.isArray(r.data)){ S.cantRaw = r.data.concat((S.cantRaw || []).filter(function(m){ return m._mine; })); if(S.view === 'profile' || S.view === 'gallery') profilePaint(); } }, function(){}); }catch(e){}
}
function cantOf(p){
  var out = {}; if(!p) return out; var need = shotsFor(p); if(!need.length) return out;
  var notes = (S.cantRaw || []).filter(function(m){ return m.project_id === p.id; });
  if(S.pid === p.id) (S.chat || []).forEach(function(m){ if(!m.deleted && m.body) notes.push(m); });
  notes.sort(function(a, b){ return String(a.created_at || '') < String(b.created_at || '') ? -1 : 1; });
  notes.forEach(function(m){ var bd = String(m.body || ''); need.forEach(function(x){ ["Can't take ", 'Can’t take '].forEach(function(h0){ var hd = h0 + x.label + ': '; if(bd.indexOf(hd) === 0) out[x.key] = bd.slice(hd.length).trim(); }); }); });
  return out;
}
function cantOpen(key){
  var p = cliOf(S.pid), x = p ? shotsFor(p).filter(function(s){ return s.key === key; })[0] : null; if(!x) return;
  closeOver(); scrim();
  var el = document.createElement('section'); el.className = 'pick'; el.id = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Can’t take this shot');
  el.innerHTML = '<h3>Can’t take “' + esc(x.label) + '”?</h3><p>Pick why. It goes into the team chat, and the shot stops counting as missing. A photo taken later still counts.</p>' +
    CANTWHY.map(function(w, i){ return '<button type="button" class="opt" data-why="' + i + '">' + esc(w) + '</button>'; }).join('') + '<button type="button" class="opt" data-why="other">Other…</button>' +
    '<div id="cantOther" hidden><label class="field">Why<input id="cantTxt" type="text" maxlength="200" autocomplete="off" enterkeyhint="send"></label><button type="button" class="big solid" id="cantSend">Post to the chat</button></div>' +
    '<p class="msg" id="cantErr" role="alert" style="color:var(--red-ink)"></p><button type="button" class="big" id="cantX">Cancel</button>';
  document.body.appendChild(el);
  var send = async function(why){
    why = String(why || '').replace(/\s+/g, ' ').trim(); var er = document.getElementById('cantErr');
    if(!why){ if(er) er.textContent = 'Type why, or pick a reason.'; var ti = document.getElementById('cantTxt'); if(ti) ti.focus(); return; }
    [].forEach.call(el.querySelectorAll('button'), function(b){ b.disabled = true; }); if(er) er.textContent = '';
    var body = "Can't take " + x.label + ': ' + why, row = { id: qId(), project_id: p.id, body: body }, r = null;
    try{ r = await withTimeout(sb.from('job_messages').insert(row), 20000); }catch(e2){ r = { error: e2 }; }
    if(r && r.error){ [].forEach.call(el.querySelectorAll('button'), function(b){ b.disabled = false; }); if(er) er.textContent = 'Couldn’t post it to the chat. Check the connection and try again.';
      if(!el.isConnected && !scOpen()) toast('Couldn’t post the note for “' + x.label + '”. Check the connection and try again.'); return; }
    (S.cantRaw = S.cantRaw || []).push({ id: row.id, project_id: p.id, body: body, created_at: new Date().toISOString(), _mine: true });
    /* after the review: only this sheet closes, and only if it is still open; Show a customer opened meanwhile stays, with
       no staff words over it */
    if(el.isConnected) closeOver();
    if(!scOpen()) toast('Posted to the team chat. The shot no longer counts as missing.');
    if(S.view === 'profile' || S.view === 'gallery') profilePaint();
  };
  el.addEventListener('click', function(e){ var t = e.target.closest('[data-why],#cantSend,#cantX'); if(!t) return;
    if(t.id === 'cantX') return closeOver();
    if(t.id === 'cantSend') return send((document.getElementById('cantTxt') || {}).value);
    var w = t.getAttribute('data-why'); if(w === 'other'){ var o = document.getElementById('cantOther'); o.hidden = false; var ti = document.getElementById('cantTxt'); if(ti) ti.focus(); return; }
    send(CANTWHY[+w]); });
  el.addEventListener('keydown', function(e){ if(e.key === 'Enter' && e.target && e.target.id === 'cantTxt'){ e.preventDefault(); send(e.target.value); } });
  var f = el.querySelector('.opt'); if(f) f.focus();
}

/* ---- 4. CompanyCam history, read-only, on a tap. The source is one function: Perch's own route first (Cardinal's own copies,
   ten-minute links), the old route only for photos with no copy and only before 5 Jan 2027 ---- */
var CC_END = Date.parse('2027-01-05T00:00:00-05:00'), CC = { pid: '', st: '', rows: [], seq: 0, several: 0 };
function ccReset(){ CC.pid = ''; CC.st = ''; CC.rows = []; CC.several = 0; CC.seq++; }
function ccLinked(p){ return !!p && /^[A-Za-z0-9_-]{1,40}$/.test(String(ck(p).cc_project_id || '').trim()); }
/* after the review: few clients are linked to their CompanyCam job, so a client with a house number is offered it too;
   the route then looks for the one CompanyCam job at the same street and town (never more than one, never elsewhere) */
function ccOk(p){ return !!p && (ccLinked(p) || /^\s*\d+\s+\S/.test(String(p.address || p.street || ''))); }
function ccRow(x){ return { id: 'cc:' + x.id, cc: true, _src: x.full || x.thumb || '', _thumb: x.thumb || x.full || '', at: x.at || '', caption: x.caption || '', by: x.by || '' }; }
async function ccPost(url, body, tok){ return withTimeout(fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(body) }), 20000); }
async function ccSource(pid){
  var s = null; try{ s = await withTimeout(sb.auth.getSession(), 4000); }catch(e){}
  var tok = s && s.data && s.data.session && s.data.session.access_token; if(!tok) throw new Error('no session');
  var r = await ccPost('/api/perch-cc', { project_id: pid }, tok);
  if(r.status === 403 || r.status === 404) return null;   /* not this person's to see: nothing shows */
  if(!r.ok) throw new Error('cc ' + r.status);   /* after the review: a sign-in not accepted (401) is a failure, with Retry */
  var j = await r.json(); if(!j || !j.ok) throw new Error('cc');
  if(j.linked === false) return { linked: false, several: +j.several || 0, rows: [] };
  var rows = (j.photos || []).filter(function(x){ return x && (x.full || x.thumb); }).map(ccRow), miss = Array.isArray(j.missing) ? j.missing : [];
  if(miss.length && nowMs() < CC_END){
    try{ var f = await ccPost('/api/companycam-job', { action: 'photos', client_id: pid }, tok);
      if(f.ok){ var fj = await f.json(), by = {}; ((fj && fj.photos) || []).forEach(function(x){ if(x && x.id != null) by[String(x.id)] = x; });
        miss.forEach(function(m){ var x = by[String(m.id)]; if(x && (x.full || x.thumb)) rows.push(ccRow({ id: m.id, thumb: x.thumb, full: x.full || x.thumb, at: m.at || x.at, caption: m.caption || x.caption, by: m.by || x.by })); }); } }catch(e){}
    rows.sort(function(a, b){ return String(a.at) < String(b.at) ? 1 : -1; });
  }
  return { linked: true, rows: rows };
}
function ccSecHtml(p){
  if(!ccOk(p)) return '';
  var st = CC.pid === p.id ? CC.st : '';
  if(st === 'none') return '';
  if(!st) return '<div id="ccsec"><button type="button" class="dbtn ccshow" id="ccShow">' + ICON.img + 'Show CompanyCam photos</button></div>';
  var head = '<div class="ghead"><h2>From CompanyCam' + (st === 'ok' ? ' <span>' + CC.rows.length + '</span>' : '') + '</h2></div>';
  if(st === 'busy') return '<div id="ccsec">' + head + '<div class="empty">Loading the CompanyCam photos…</div></div>';
  if(st === 'fail') return '<div id="ccsec">' + failHtml('cc', 'CompanyCam photos could not load.') + '</div>';
  if(st === 'nojob') return '<div id="ccsec">' + head + '<div class="empty">' + (CC.several ? 'More than one CompanyCam job is at this address. The office can link the right one.' : 'No CompanyCam job found for this address.') + '</div></div>';
  if(!CC.rows.length) return '<div id="ccsec">' + head + '<div class="empty">No CompanyCam photos for this job.</div></div>';
  return '<div id="ccsec">' + head + '<p class="ccnote">Read-only history from CompanyCam: no location and no proof stamp.</p><div class="grid">' + CC.rows.map(function(x){ return '<button type="button" class="ph" data-ccph="' + esc(x.id) + '" aria-label="' + esc('CompanyCam photo' + (x.at ? ', ' + fmtTime(x.at) : '')) + '"><img src="' + esc(x._thumb) + '" data-full="' + esc(x._src) + '" onerror="' + IMGERR + '" alt="" loading="lazy"><em>CompanyCam</em></button>'; }).join('') + '</div></div>';
}
function ccPaint(){ var el = document.getElementById('ccsec'), p = cliOf(S.pid); if(el && p) el.outerHTML = ccSecHtml(p); }
async function ccLoad(pid){
  if(!pid) return; var seq = ++CC.seq; CC.pid = pid; CC.st = 'busy'; CC.rows = []; CC.several = 0; ccPaint();
  var a = null, st = 'ok';
  try{ a = await withTimeout(ccSource(pid), 30000); if(a === null) st = 'none'; else if(!a.linked) st = 'nojob'; }catch(e){ st = 'fail'; }
  if(seq !== CC.seq || CC.pid !== pid) return;
  CC.st = st; CC.rows = (a && a.rows) || []; CC.several = (a && a.several) || 0; ccPaint();
}
function vOpenCC(t){ VSET = { kind: 'cc', rows: CC.rows.slice(), label: 'CompanyCam', from: t }; renderViewer(t.getAttribute('data-ccph')); }
function vCC(id, focusId){
  var l = VSET.rows, ph = l.filter(function(x){ return String(x.id) === String(id); })[0]; if(!ph) return;
  var i = l.indexOf(ph), desk = isDesk(), p = cliOf(S.pid);
  var el = document.createElement('section'); el.className = 'sheet ' + (desk ? 'dview' : 'vpast'); el.id = 'viewer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'CompanyCam photo'); el.dataset.ph = ph.id;
  var head = '<span class="vcount" id="vCount"><b>' + (i + 1) + ' of ' + l.length + '</b><span class="vword"> · CompanyCam</span></span>';
  var img = '<img src="' + esc(ph._src) + '"' + (ph._thumb && ph._thumb !== ph._src ? ' data-full="' + esc(ph._thumb) + '" onerror="' + IMGERR + '"' : '') + ' alt="CompanyCam photo">';
  if(desk) el.innerHTML = '<div class="vmain"><div class="shead"><button class="iconbtn" id="vClose" aria-label="Close photo">' + ICON.x + '</button>' + head + '<span class="vkeys">Arrow keys move · Click to zoom · Esc closes</span></div>' +
      '<div class="pic">' + img + '<button class="vnav prev" id="vPrev" aria-label="Previous photo"' + (i > 0 ? '' : ' disabled') + '>' + ICON.back + '</button>' +
      '<button class="vnav next" id="vNext" aria-label="Next photo"' + (i < l.length - 1 ? '' : ' disabled') + '>' + ICON.chev + '</button></div></div>' +
    '<aside class="vside" aria-label="Photo details"><h2>' + esc(ph.caption || 'CompanyCam photo') + '</h2><p class="vsub">' + esc(p ? titleOf(p) : '') + '</p><p class="vproof old">' + ICON.info + 'From CompanyCam: no location, no proof stamp</p>' +
      '<dl>' + (ph.at ? '<dt>Date</dt><dd>' + esc(fmtTime(ph.at)) + '</dd>' : '') + (ph.by ? '<dt>By</dt><dd>' + esc(ph.by) + '</dd>' : '') + '</dl></aside>';
  else el.innerHTML = '<div class="shead"><button class="iconbtn" id="vClose" aria-label="Close photo">' + ICON.back + '</button>' + head + '<span style="width:44px"></span></div>' +
    '<div class="pic">' + img + '</div><div class="vfoot"><div class="cap">' + esc(['CompanyCam', ph.at ? fmtTime(ph.at) : '', ph.by, ph.caption].filter(Boolean).join(' · ')) + '</div></div>';
  document.body.appendChild(el);
  document.getElementById('vClose').onclick = closeViewer;
  if(desk){ document.getElementById('vPrev').onclick = function(){ viewerMove(-1); }; document.getElementById('vNext').onclick = function(){ viewerMove(1); }; }
  var f = focusId && document.getElementById(focusId); (f && !f.disabled ? f : document.getElementById('vClose')).focus();
  vDone(el);
}

/* after the review: Google's points kept on this device go when nobody is signed in on it any more (Sign out, or a
   session ended elsewhere), and any older than 30 days go when Perch starts */
function pgeoSweep(all){ try{ Object.keys(localStorage).forEach(function(k){ if(k.indexOf('pgeo:') !== 0) return; var x = null; if(!all){ try{ x = JSON.parse(localStorage.getItem(k) || 'null'); }catch(e){ x = null; } } if(all || !x || !(+x.at > 0) || nowMs() - +x.at > PGEO_MS) localStorage.removeItem(k); }); }catch(e){} }
pgeoSweep(false);

/* ---- 5. the New job address: Google's suggestions as one types (addresses only, near the phone or around Dayton; one
   session per form, ended by a pick, a close or Back); the person checks the address. No signal, no key or a refusal:
   plain typing. No name, phone or email goes to Google ---- */
var AC = { seq: 0, t: null, list: [], idx: -1, types: true }, ACTYPES = ['street_address', 'premise', 'subpremise', 'route'];
function njParts(cs){
  var o = { street: '', city: '', state: '', zip: '' }, num = '', route = '';
  (cs || []).forEach(function(c){ var t = c.types || [], lg = c.long_name != null ? c.long_name : c.longText, sh = c.short_name != null ? c.short_name : c.shortText;
    if(t.indexOf('street_number') !== -1) num = lg || ''; else if(t.indexOf('route') !== -1) route = lg || '';
    else if(t.indexOf('locality') !== -1) o.city = lg || ''; else if(!o.city && t.indexOf('sublocality') !== -1) o.city = lg || ''; else if(!o.city && t.indexOf('postal_town') !== -1) o.city = lg || '';
    else if(t.indexOf('administrative_area_level_1') !== -1) o.state = sh || ''; else if(t.indexOf('postal_code') !== -1) o.zip = lg || ''; });
  o.street = [num, route].filter(Boolean).join(' ');
  return o;
}
function acOk(){ var g = window.google; return !!(g && g.maps && g.maps.places && g.maps.places.AutocompleteSuggestion && g.maps.places.AutocompleteSessionToken); }
function acHide(){ if(typeof AC !== 'object' || !AC) return; clearTimeout(AC.t); AC.seq++; AC.list = []; AC.idx = -1; var b = document.getElementById('njAc'); if(b) b.remove(); var a = document.getElementById('njAddr'); if(a){ a.setAttribute('aria-expanded', 'false'); a.removeAttribute('aria-activedescendant'); } }
function acInput(a){
  clearTimeout(AC.t); var q = String(a.value || '').trim(), nj = NJ;
  if(!nj || q.length < 3 || njIsFill(a.value) || !acOk()){ acHide(); return; }
  AC.t = setTimeout(function(){ if(NJ === nj) acFetch(q, nj); }, 220);
}
async function acFetch(q, nj){
  var P = window.google.maps.places, seq = ++AC.seq;
  if(!nj.tok) nj.tok = new P.AutocompleteSessionToken();
  var fx = nj.fix, req = { input: q, includedRegionCodes: ['us'], sessionToken: nj.tok, locationBias: fx ? { center: { lat: fx.lat, lng: fx.lon }, radius: 10000 } : { center: { lat: 39.7589, lng: -84.1916 }, radius: 50000 } };
  if(AC.types) req.includedPrimaryTypes = ACTYPES;
  var r = null;
  try{ r = await withTimeout(P.AutocompleteSuggestion.fetchAutocompleteSuggestions(req), 8000); }
  catch(e){ if(AC.types && !/timeout/.test(String(e && e.message))){ AC.types = false; if(seq === AC.seq && NJ === nj) return acFetch(q, nj); } if(seq === AC.seq) acHide(); return; }
  if(seq !== AC.seq || NJ !== nj) return;
  var a = document.getElementById('njAddr'); if(!a || String(a.value || '').trim() !== q) return;
  AC.list = ((r && r.suggestions) || []).map(function(x){ return x && x.placePrediction; }).filter(function(p){ return !!p && (AC.types || !p.types || p.types.some(function(t){ return ACTYPES.indexOf(t) !== -1; })); }).slice(0, 5);
  AC.idx = -1; acPaint();
}
function acPaint(){
  var a = document.getElementById('njAddr'); if(!a || !AC.list.length){ acHide(); return; }
  var b = document.getElementById('njAc');
  if(!b){ b = document.createElement('div'); b.id = 'njAc'; b.setAttribute('role', 'listbox'); b.setAttribute('aria-label', 'Addresses'); document.body.appendChild(b);
    b.addEventListener('pointerdown', function(e){ e.preventDefault(); });   /* the field keeps the focus, the keyboard stays up */
    b.addEventListener('click', function(e){ var t = e.target.closest('[data-aci]'); if(t) acPick(+t.getAttribute('data-aci')); }); }
  b.innerHTML = AC.list.map(function(p, i){ var m = (p.mainText && p.mainText.text) || (p.text && p.text.text) || '', s = (p.secondaryText && p.secondaryText.text) || '';
    return '<button type="button" class="acrow" role="option" id="njAc' + i + '" data-aci="' + i + '" aria-selected="' + (i === AC.idx) + '">' + esc(m) + (s ? '<small>' + esc(s) + '</small>' : '') + '</button>'; }).join('') + '<div class="acby">Google Maps</div>';
  a.setAttribute('aria-expanded', 'true'); acPlace();
}
/* under the field, or above it when the keyboard leaves no room: measured on the visible part of the screen */
function acPlace(){
  var b = document.getElementById('njAc'), a = document.getElementById('njAddr'); if(!b || !a) return;
  var r = a.getBoundingClientRect(), vv = window.visualViewport, top = vv ? vv.offsetTop : 0, hh = vv ? vv.height : window.innerHeight;
  var below = top + hh - r.bottom - 8, above = r.top - top - 8, up = below < 150 && above > below, room = Math.max(96, Math.min(300, up ? above : below));
  b.style.left = Math.round(r.left) + 'px'; b.style.width = Math.round(r.width) + 'px'; b.style.maxHeight = Math.round(room) + 'px';
  if(up){ b.style.top = ''; b.style.bottom = Math.round(window.innerHeight - r.top + 4) + 'px'; } else { b.style.bottom = ''; b.style.top = Math.round(r.bottom + 4) + 'px'; }
}
if(window.visualViewport){ try{ window.visualViewport.addEventListener('resize', acPlace); window.visualViewport.addEventListener('scroll', acPlace); }catch(_v){} }
document.addEventListener('scroll', function(){ if(document.getElementById('njAc')) acPlace(); }, true);
document.addEventListener('focusout', function(e){ if(e.target && e.target.id === 'njAddr') setTimeout(function(){ var a = document.getElementById('njAddr'); if(!a || document.activeElement !== a) acHide(); }, 150); });
async function acPick(i){
  var p = AC.list[i], nj = NJ, a = document.getElementById('njAddr'); if(!p || !nj || !a) return; acHide();
  try{
    var place = p.toPlace(); await withTimeout(place.fetchFields({ fields: ['formattedAddress', 'addressComponents', 'location'] }), 8000);
    if(NJ !== nj) return;
    nj.tok = null;   /* the session ends with the pick */
    var line = njNorm(place.formattedAddress || (p.text && p.text.text) || a.value), loc = place.location;
    var lat = loc ? (typeof loc.lat === 'function' ? loc.lat() : loc.lat) : null, lng = loc ? (typeof loc.lng === 'function' ? loc.lng() : loc.lng) : null;
    a.value = line; nj.fill = line; nj.parts = njParts(place.addressComponents);
    if(geoOk(lat, lng)) pgeoSet(line, lat, lng, place.id);   /* on this device only */
    /* the pin is the phone's own fix, and only when the phone is at this address; Google's point is never saved with the job */
    nj.at = nj.fix && geoOk(lat, lng) && distMi(nj.fix, { lat: +lat, lon: +lng }) <= 0.1 ? nj.fix : null;
    njPicksPaint(nj.picks); njSay('Check the address, then start the job.'); njDupPaint();
  }catch(e){ if(NJ === nj){ nj.tok = null; njSay('Couldn’t get that address. Check it, or type it.'); } }
}
document.addEventListener('keydown', function(e){
  var pn = document.getElementById('vPanel');
  if(pn && (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')){ if(e.key === 'Escape'){ e.preventDefault(); vFix('close'); } e.stopImmediatePropagation(); return; }
  if(pn && e.key === 'Enter' && e.target && e.target.id === 'fxCap'){ e.preventDefault(); var cg = document.querySelector('[data-fx="capgo"]'); if(!FXSAVE && !(cg && cg.disabled)) fixCaption(); return; }
  if(e.target && e.target.id === 'njAddr' && document.getElementById('njAc')){
    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); AC.idx = (AC.idx + (e.key === 'ArrowDown' ? 1 : -1) + AC.list.length + 1) % (AC.list.length + 1); if(AC.idx === AC.list.length) AC.idx = -1;
      [].forEach.call(document.querySelectorAll('#njAc [data-aci]'), function(b, k){ b.setAttribute('aria-selected', String(k === AC.idx)); }); if(AC.idx >= 0) e.target.setAttribute('aria-activedescendant', 'njAc' + AC.idx); else e.target.removeAttribute('aria-activedescendant'); return; }
    if(e.key === 'Enter' && AC.idx >= 0){ e.preventDefault(); acPick(AC.idx); return; }
    if(e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); acHide(); return; }
  }
  if(e.key === 'Escape' && SEL.on && !topLayer()){ e.preventDefault(); selEnd(); }
}, true);
/* "New job here": the nearest addresses to pick from; a pick fills the field, and the phone's fix stays the pin */
function njPicksPaint(l){
  var box = document.getElementById('njPicks'); if(!NJ) return; NJ.picks = l || [];
  if(!box) return;
  if(!NJ.picks.length){ box.innerHTML = ''; return; }
  var a = document.getElementById('njAddr'), cur = a ? njNorm(a.value) : '';
  box.innerHTML = '<div class="njpicks" role="group" aria-label="Addresses near you"><b>Addresses near you</b>' + NJ.picks.map(function(x, i){ return '<button type="button" class="opt" data-njpick="' + i + '" aria-pressed="' + (cur === x.line && NJ.fill === x.line) + '">' + ICON.pin + esc(x.line) + '</button>'; }).join('') + '</div>';
}
function njPick(i){
  var x = NJ && NJ.picks[i], a = document.getElementById('njAddr'); if(!x || !a) return;
  var ae = document.activeElement, had = !!(ae && ae.closest && ae.closest('#njPicks'));
  acHide(); NJ.tok = null; a.value = x.line; NJ.fill = x.line; NJ.parts = x.parts; NJ.at = NJ.fix;
  njErr(''); njSay('Address from where you are.'); njPicksPaint(NJ.picks); njDupPaint();
  if(had){ var nb = document.querySelector('#njPicks [data-njpick="' + i + '"]'); if(nb) nb.focus(); }   /* the redrawn button keeps the focus */
}

/* the bar's buttons, Can't take it, Restore, Show CompanyCam photos, Map | Satellite */
document.addEventListener('click', function(e){
  var t = e.target && e.target.closest ? e.target.closest('#selBtn,#selX,#selShare,#selStamp,#selOrig,#selBin,[data-cant],[data-restore],#ccShow,[data-mtype]') : null; if(!t || !S.user) return;
  if(t.id === 'selBtn') return SEL.on ? selEnd() : selStart(null);
  if(t.id === 'selX') return selEnd();
  if(t.id === 'selShare' || t.id === 'selStamp'){ var rows = selRows(); if(!rows.length) return toast('Tap photos to pick them first.'); return shareMany(rows, t.id === 'selStamp' ? 'stamp' : 'clean', noCam()); }
  if(t.id === 'selOrig') return saveOriginals(selRows());
  if(t.id === 'selBin') return binMove(selRows()).then(function(r){ if(r && r.n){ selEnd(); FIXDIRTY = false; fixRepaint(); } });
  if(t.hasAttribute('data-cant')) return cantOpen(t.getAttribute('data-cant'));
  if(t.hasAttribute('data-restore')) return binRestore(t.getAttribute('data-restore'));
  if(t.id === 'ccShow') return ccLoad(S.pid);
  if(t.hasAttribute('data-mtype')){ S.mapType = t.getAttribute('data-mtype') === 'sat' ? 'sat' : 'map'; try{ localStorage.setItem('perch.maptype', S.mapType); }catch(_l){}
    [].forEach.call(document.querySelectorAll('[data-mtype]'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-mtype') === S.mapType)); });
    if(PMAP) try{ PMAP.setMapTypeId(S.mapType === 'sat' ? 'hybrid' : 'roadmap'); }catch(_t){} }
});
'''
h = sub(h, "async function boot(){\n", P20 + "async function boot(){\n")

assert h.count(U) <= H_U0, (h.count(U), H_U0)
assert NBSP not in h
assert not re.search(r'insurance|retail', CSS20 + NEWMAP + NEWPAST + P20, re.I)
assert "'''" not in h
assert 'cc/' not in h, 'Perch never reads the cc/ copies itself'
assert "'geo:'" not in h and '"geo:"' not in h.replace('"geo:" points', '')
save(T_HTML, h)

# ------------------------------------------------------------------------------------------------ api/perch-cc.js
API = r'''// /api/perch-cc.js
// Perch 20 (6 Dec 2026): one client's CompanyCam history for Perch, read-only.
//
// WHO. The same gate as companycam-job: a signed-in Cardinal staff member, and the client row read with the CALLER's
// own token, so the database's projects policy (full access, the rep's own clients) decides. This route never
// re-implements it. A non-admin may only see a CompanyCam job at the client's own street (the same rail).
//
// WHAT. The client's linked CompanyCam job (checklist.cc_project_id, as companycam-job maps it), its photos from the
// mirror (read with the service key, as companycam-job does), and for each one ten-minute signed links to the copies
// kept in Cardinal's own storage: cc/<id>-t.jpg (the tile) and cc/<id>.jpg. A photo whose copy is missing is listed
// under `missing` (no link), so Perch can ask the old route for it while CompanyCam still answers.
//
// NOT LINKED. Few clients carry cc_project_id, so for one that does not, the CompanyCam job at the same street (the
// same reduction companycam-job uses) AND the same town (the zip when both addresses have one, else the town name) is
// used, but only when there is exactly one; none or several answer linked: false (several: how many), and the office
// links the right one. Nothing is written. The rail above holds: it is the client's own street.
//
// NEVER. No key, token or service URL is printed, logged or returned; the links end in ten minutes; no location.
import { isStaff } from './_staff.js';
import { sameStreet } from './companycam-job.js';

// the town part of an address: its 5-digit zip when it has one, else the town name (the part after the first comma)
function zipOf(a) { const s = String(a == null ? '' : a), i = s.indexOf(','); if (i === -1) return ''; const all = s.slice(i + 1).match(/\b\d{5}(?:-\d{4})?\b/g); return all ? all[all.length - 1].slice(0, 5) : ''; }
function townOf(a) { return String(a == null ? '' : a).split(',').slice(1, 2).join('').toLowerCase().replace(/[^a-z]/g, ''); }
function sameTown(a, b) {
  const za = zipOf(a), zb = zipOf(b);
  if (za && zb) return za === zb;
  const ta = townOf(a), tb = townOf(b);
  return ta.length > 2 && ta === tb;
}

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://yipslubcptjoarblzbpl.supabase.co').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || 'sb_publishable_aGsug3EBJjHX90BLKd5bLQ_zryUMqNZ').trim();
const FALLBACK_ADMINS = ['theo@cardinalrenovations.net', 'joan@cardinalrenovations.net'];
const TTL = 600;
const MAX_PHOTOS = 300;
const ID = /^[A-Za-z0-9_-]{1,40}$/;

function rest(path, key, bearer) {
  return fetch(SUPABASE_URL + '/rest/v1/' + path, { headers: { apikey: key, Authorization: 'Bearer ' + bearer } });
}

function parseCk(raw) {
  if (raw && typeof raw === 'object') return raw;
  try { return JSON.parse(raw || '{}') || {}; } catch (e) { return {}; }
}

// signed links for many paths at once (100 a request); a path with no file comes back with an error and no link
async function signAll(paths, service) {
  const out = {};
  for (let i = 0; i < paths.length; i += 100) {
    const part = paths.slice(i, i + 100);
    const r = await fetch(SUPABASE_URL + '/storage/v1/object/sign/photos', {
      method: 'POST',
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: TTL, paths: part })
    });
    if (!r.ok) continue;
    const rows = await r.json();
    (Array.isArray(rows) ? rows : []).forEach((x, k) => {
      const p = (x && x.path) || part[k];
      if (x && x.signedURL && !x.error) out[p] = SUPABASE_URL + '/storage/v1' + x.signedURL;
    });
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return; }
  const service = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!service) { res.status(500).json({ error: 'Not configured' }); return; }
  try {
    // ---- 1) signed in, and staff ----
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) { res.status(401).json({ error: 'Sign in required' }); return; }
    const who = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
    if (!who.ok) { res.status(401).json({ error: 'Invalid session' }); return; }
    const caller = await who.json();
    const email = ((caller && caller.email) || '').toLowerCase();
    if (!email) { res.status(401).json({ error: 'Invalid session' }); return; }
    if (!isStaff(email)) { res.status(403).json({ error: 'Cardinal staff only' }); return; }

    // ---- 2) admin? (only widens which job may be shown, never which client) ----
    let isAdmin = FALLBACK_ADMINS.includes(email);
    if (!isAdmin) {
      const pr = await rest('team_profiles?email=eq.' + encodeURIComponent(email) + '&select=role', service, service);
      if (pr.ok) {
        const rows = await pr.json();
        isAdmin = Array.isArray(rows) && !!rows[0] && String(rows[0].role).toLowerCase() === 'admin';
      }
    }

    // ---- 3) can THIS caller open THIS client? Asked of the database, as them ----
    const body = req.body || {};
    const pid = String(body.project_id || '').trim();
    if (!pid || !/^[A-Za-z0-9-]{1,64}$/.test(pid)) { res.status(400).json({ error: 'project_id required' }); return; }
    const pj = await rest('projects?id=eq.' + encodeURIComponent(pid) + '&select=id,address,checklist', SUPABASE_ANON_KEY, token);
    if (!pj.ok) { res.status(502).json({ error: 'Could not read the client' }); return; }
    const prows = await pj.json();
    const client = Array.isArray(prows) ? prows[0] : null;
    if (!client) { res.status(404).json({ error: 'Client not found or not yours' }); return; }

    // ---- 4) its CompanyCam job, as companycam-job maps it; not linked: the one job at the same street and town ----
    let ccId = String(parseCk(client.checklist).cc_project_id || '').trim(), match = 'linked';
    if (!ccId) {
      const num = (String(client.address || '').match(/^\s*(\d+)/) || [])[1];
      let found = [];
      if (num) {
        const r = await rest('companycam_projects?address=ilike.' + encodeURIComponent(num + ' *') + '&select=id,address&limit=200', service, service);
        if (r.ok) found = (await r.json()).filter(p => p && ID.test(String(p.id)) && sameStreet(p.address, client.address) && sameTown(p.address, client.address));
      }
      if (found.length !== 1) { res.status(200).json({ ok: true, linked: false, several: found.length > 1 ? found.length : 0, photos: [], missing: [] }); return; }
      ccId = String(found[0].id); match = 'street';
    }
    if (!ID.test(ccId)) { res.status(400).json({ error: 'Bad CompanyCam job id on this client' }); return; }
    const jr = await rest('companycam_projects?id=eq.' + encodeURIComponent(ccId) + '&select=id,address', service, service);
    const job = jr.ok ? (await jr.json())[0] : null;
    if (!job) { res.status(200).json({ ok: true, linked: true, photos: [], missing: [] }); return; }
    if (!isAdmin && !sameStreet(job.address, client.address)) { res.status(403).json({ error: 'That CompanyCam job is at a different address than this client' }); return; }

    // ---- 5) its photos, and ten-minute links to Cardinal's own copies ----
    const ph = await rest('companycam_photos?project_id=eq.' + encodeURIComponent(ccId) + '&select=id,captured_at,description,creator_name&order=captured_at.desc&limit=' + MAX_PHOTOS, service, service);
    if (!ph.ok) { res.status(502).json({ error: 'Could not read the CompanyCam photos' }); return; }
    const rows = (await ph.json()).filter(p => p && ID.test(String(p.id)));
    const paths = [];
    rows.forEach(p => { paths.push('cc/' + p.id + '-t.jpg', 'cc/' + p.id + '.jpg'); });
    const signed = paths.length ? await signAll(paths, service) : {};
    const photos = [], missing = [];
    rows.forEach(p => {
      const full = signed['cc/' + p.id + '.jpg'], thumb = signed['cc/' + p.id + '-t.jpg'];
      const base = { id: String(p.id), at: p.captured_at || null, caption: p.description || '', by: p.creator_name || '' };
      if (full) photos.push(Object.assign(base, { thumb: thumb || full, full }));
      else missing.push(base);
    });
    res.status(200).json({ ok: true, linked: true, match, expires_in: TTL, photos, missing });
  } catch (e) {
    res.status(500).json({ error: 'Could not load the CompanyCam photos' });
  }
}
'''
assert U not in API and NBSP not in API and "'''" not in API
save(T_API, API)

# ------------------------------------------------------------------------------------------------ the perch 20 checks
GATE20 = r"""
/* ==================================================================================================================
   perch 20, handling photos: each check below is red on perch 19 for the reason its line names. The gate's own made-up
   clients, photos, streets, Google answers and CompanyCam rows only; nothing leaves this machine ---- */
const P20 = pathToFileURL(file).href;
const RUN20 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p20 ' + key); await T('perch 20: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 20: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const { createHash } = await import('crypto');
/* a made-up photo as a real JPEG file with a camera block (APP1 "Exif") right after its start, as a phone writes one */
const JPG20B = (() => { const b = Buffer.from(JP15[0] || '', 'base64'); if (b.length < 4) return Buffer.alloc(0);
  const body = Buffer.concat([Buffer.from([0x45, 0x78, 0x69, 0x66, 0, 0]), Buffer.from([0x4D, 0x4D, 0, 0x2A, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0])]), n = body.length + 2;
  return Buffer.concat([b.slice(0, 2), Buffer.from([0xFF, 0xE1, n >> 8, n & 255]), body, b.slice(2)]); })();
const SHA20 = createHash('sha256').update(JPG20B).digest('hex');
const IMG20 = { __jpg20: 'data:image/jpeg;base64,' + JPG20B.toString('base64'), __sha20: SHA20 };
/* the phone's share sheet and the computer's downloads, read back: each file's name, type, size, whether it is a JPEG and
   still has a camera block, its size in pixels, a text file's words; and every line drawn on a canvas */
const SHARE20 = () => { window.__sh20 = []; window.__dl20 = []; window.__ft20 = []; window.__an20 = [];
  const look = async (f) => { const b = new Uint8Array(await f.arrayBuffer()); let app1 = false, i = 2; while (i + 4 <= b.length && b[i] === 0xFF) { const m = b[i + 1]; if (m === 0xE1) { app1 = true; break; } if (m === 0xDA) break; i += 2 + ((b[i + 2] << 8) | b[i + 3]); }
    let w = 0, h = 0; try { const bm = await createImageBitmap(f); w = bm.width; h = bm.height; } catch (e) {}
    return { name: f.name, type: f.type, size: f.size, jpeg: b[0] === 0xFF && b[1] === 0xD8, app1, w, h, text: /^text\//.test(f.type) ? await f.text() : '' }; };
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => !!(d && d.files && d.files.length) });
  Object.defineProperty(navigator, 'share', { configurable: true, value: (d) => { const p = Promise.all(((d && d.files) || []).map(look)).then(a => { window.__sh20.push(a); }); window.__an20.push(p); return p.then(() => undefined); } });
  const c0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { const name = this.download; window.__an20.push(fetch(this.href).then(r => r.blob()).then(b => look(new File([b], name, { type: b.type }))).then(x => { window.__dl20.push(x); })); return; } return c0.apply(this, arguments); };
  const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t) { window.__ft20.push(String(t)); return ft.apply(this, arguments); }; };
/* Perch's own CompanyCam route (and the old one) as made-up answers: every ask kept (where, its sign-in, what) */
const CCF20 = () => { const f0 = window.fetch; window.__ccAsk = [];
  const J = (st, o) => Promise.resolve(new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json' } }));
  const IMG = (k, w, h) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" fill="#c9d3dc"/><path d="M0 ' + Math.round(h * 0.7) + 'L' + Math.round(w / 2) + ' ' + Math.round(h * 0.3) + 'L' + w + ' ' + Math.round(h * 0.7) + 'V' + h + 'H0Z" fill="#6b7885"/><text x="20" y="60" font-size="36" font-family="sans-serif" fill="#142334">Sample CompanyCam ' + k + '</text></svg>');
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (/\/api\/perch-cc$/.test(s) || /\/api\/companycam-job$/.test(s)) { const h = (o && o.headers) || {}; let body = null; try { body = JSON.parse((o && o.body) || 'null'); } catch (e) {}
      window.__ccAsk.push({ url: s.replace(/^.*\/api\//, '/api/'), auth: h.Authorization || h.authorization || '', body });
      const m = window.__ccMode || 'ok';
      if (/companycam-job$/.test(s)) return J(200, { photos: [{ id: 'ccp3', thumb: IMG(3, 320, 240), full: IMG(3, 1200, 900), at: '2025-03-02T15:00:00Z' }] });
      if (m === 'refuse') return J(403, { error: 'Cardinal staff only' });
      if (m === 'fail') return J(502, { error: 'Could not read the CompanyCam photos' });
      if (m === 'unauth') return J(401, { error: 'Invalid session' });
      if (m === 'nojob' || m === 'several') return J(200, { ok: true, linked: false, several: m === 'several' ? 2 : 0, photos: [], missing: [] });
      const ph = [{ id: 'ccp1', at: '2025-05-02T15:00:00Z', caption: 'Sample caption', by: 'Sample Person', thumb: IMG(1, 320, 240), full: IMG(1, 1200, 900) }, { id: 'ccp2', at: '2025-04-02T15:00:00Z', caption: '', by: 'Sample Person', thumb: IMG(2, 320, 240), full: IMG(2, 1200, 900) }];
      return J(200, m === 'missing' ? { ok: true, linked: true, expires_in: 600, photos: ph.slice(0, 1), missing: [{ id: 'ccp3', at: '2025-03-02T15:00:00Z', caption: '', by: 'Sample Person' }] } : { ok: true, linked: true, expires_in: 600, photos: ph, missing: [] }); }
    return f0.apply(this, arguments); }; };
const SELST20 = () => { const b = document.getElementById('selbar'); return { bar: !!b, n: ((document.getElementById('selN') || {}).textContent || '').trim(), picked: [...document.querySelectorAll('#app .ph.picked')].map(t => t.getAttribute('data-ph') || t.getAttribute('data-rec')), pressed: document.querySelectorAll('#app .ph[aria-pressed="true"]').length, btn: ((document.getElementById('selBtn') || {}).textContent || '').trim(), viewer: !!document.getElementById('viewer'), acts: b ? [...b.querySelectorAll('.selacts button')].map(x => x.id + (x.disabled ? ':off' : '')).join('|') : '', words: b ? b.innerText.replace(/\s+/g, ' ').trim() : '' }; };
const GALN20 = (pg, n) => WAITF(pg, (k) => document.querySelectorAll('#gal .ph[data-ph]').length >= k, n || 3, 6000);
const VOPEN20 = async (pg, id) => { await CLK15(pg, '#gal .ph[data-ph="' + id + '"]'); return WAITF(pg, (i) => { const v = document.getElementById('viewer'); return !!v && v.dataset.ph === i; }, id, 4000); };
const FIX20 = () => { const p = document.getElementById('vPanel'); return p ? { mode: p.getAttribute('data-mode'), h3: ((p.querySelector('h3') || {}).textContent || ''), rows: [...p.querySelectorAll('[data-fx], [data-mv]')].filter(b => !b.matches('.iconbtn')).map(b => (b.hasAttribute('data-mv') ? 'mv:' + b.getAttribute('data-mv') : b.getAttribute('data-fx')) + (b.hasAttribute('data-k') ? ':' + b.getAttribute('data-k') + (b.getAttribute('aria-pressed') === 'true' ? '*' : '') : '')).join('|'), text: p.innerText.replace(/\s+/g, ' ').trim(), err: ((document.getElementById('fxErr') || {}).textContent || '') } : null; };
const MORE20 = async (pg) => { await CLK15(pg, '#vMore'); return WAITF(pg, () => !!document.getElementById('vPanel'), null, 2500); };
const UPD20 = () => window.__calls.updates.filter(u => u.table === 'project_photos').map(u => ({ patch: u.patch, filters: u.filters, sel: u.sel }));
const TOAST20 = (pg) => EV15(pg, () => ((document.getElementById('toast') || {}).textContent || '').trim());

/* ---- 1. select several: Select (a client's photos and Recents), a long press on a touch screen, a ctrl / shift click at
   a computer; a bar with the count; Cancel ---- */
await RUN20('select, phone', IMG20, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  o.btn = await CLK15(pg, '#selBtn'); await pg.waitForTimeout(150); o.s0 = await EV15(pg, SELST20);
  for (const i of [0, 1, 2]) await CLK15(pg, '#gal .ph[data-ph] >> nth=' + i);
  await pg.waitForTimeout(150); o.s1 = await EV15(pg, SELST20);
  await CLK15(pg, '#gal .ph[data-ph] >> nth=1'); await pg.waitForTimeout(120); o.s2 = await EV15(pg, SELST20);
  await CLK15(pg, '#selX'); await pg.waitForTimeout(150); o.s3 = await EV15(pg, SELST20);
  await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length >= 2, null, 6000);
  o.rbtn = await CLK15(pg, '#selBtn'); await CLK15(pg, '#rec .ph[data-rec] >> nth=0'); await CLK15(pg, '#rec .ph[data-rec] >> nth=1'); await pg.waitForTimeout(150); o.r1 = await EV15(pg, SELST20);
}, PHONE19);
{ const o = LD['select, phone'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {}, r1 = o.r1 || {};
  ok(o.open && o.btn && s0.bar && s0.n === 'Tap photos to pick them' && s0.btn === 'Done' && /selShare:off/.test(s0.acts || '') && s1.n === '3 selected' && (s1.picked || []).join() === 'p0,p1,p2' && s1.pressed === 3 && !s1.viewer && /^selShare\|selStamp/.test(s1.acts || '') && /Share clean/.test(s1.words || '') && /Share stamped/.test(s1.words || '') && s2.n === '2 selected' && (s2.picked || []).join() === 'p0,p2',
    'perch 20 (1): on a phone, Select by a client\'s photos starts picking: a bar counts them ("3 selected") and offers Share clean and Share stamped; a tap picks or unpicks a photo (it does not open it)', { s0, s1, s2 });
  ok(o.btn && !s3.bar && (s3.picked || ['x']).length === 0 && s3.btn === 'Select', 'perch 20 (1): Cancel leaves picking: the bar goes and no photo stays picked', s3);
  ok(o.rbtn && r1.n === '2 selected' && (r1.picked || []).length === 2 && !r1.viewer, 'perch 20 (1): Recents has Select too, and a tap there picks a photo', r1); }

const LP20 = (pg, sel, i) => EV15(pg, async ([s, k]) => { const t = document.querySelectorAll(s)[k]; if (!t) return 'none'; const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  await new Promise(z => setTimeout(z, 650));
  t.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); return 'ok'; }, [sel, i]);
for (const [sz, o20] of [['390x844', PHONE19], ['iPad 1194x834', IPAD17]]) {
  const key = 'long press ' + sz;
  await RUN20(key, IMG20, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
    o.lp1 = await LP20(pg, '#gal .ph[data-ph]', 0); await pg.waitForTimeout(150); o.s1 = await EV15(pg, SELST20);
    o.lp2 = await LP20(pg, '#gal .ph[data-ph]', 2); await pg.waitForTimeout(150); o.s2 = await EV15(pg, SELST20);
  }, o20);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {};
    ok(o.open && s1.bar && s1.n === '1 selected' && (s1.picked || []).join() === 'p0' && !s1.viewer && s2.n === '2 selected' && (s2.picked || []).join() === 'p0,p2' && !s2.viewer, 'perch 20 (1) at ' + sz + ': a long press on a photo starts picking with that photo (it does not open it), and another long press adds one', { s1, s2 }); }
}
/* after the review: the bar appears under the finger during a long press; the click the finger leaves when it lifts lands
   on the bar (Cancel or Share) and must do nothing; the next tap works as usual */
const LPBAR20 = (pg, sel, i, tgt) => EV15(pg, async ([s, k, tg]) => { const t = document.querySelectorAll(s)[k]; if (!t) return 'none'; const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  await new Promise(z => setTimeout(z, 650)); const b = document.querySelector(tg); if (!b) return 'nobar';
  b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  await new Promise(z => setTimeout(z, 40));
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); return 'ok'; }, [sel, i, tgt]);
for (const tg of ['#selX', '#selShare']) {
  const key = 'long press, lifted on the bar ' + tg;
  await RUN20(key, IMG20, [SHARE20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
    o.lp = await LPBAR20(pg, '#gal .ph[data-ph]', 0, tg); await pg.waitForTimeout(700); o.s1 = await EV15(pg, SELST20); o.t1 = await TOAST20(pg); o.sh = await EV15(pg, () => window.__sh20.length + window.__dl20.length);
    await CLK15(pg, '#gal .ph[data-ph] >> nth=1'); await pg.waitForTimeout(150); o.s2 = await EV15(pg, SELST20);
  }, PHONE19);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {};
    ok(o.open && o.lp === 'ok' && s1.bar && s1.n === '1 selected' && (s1.picked || []).join() === 'p0' && o.sh === 0 && !/share|saved/i.test(o.t1 || '') && s2.n === '2 selected' && (s2.picked || []).join() === 'p0,p1',
      'perch 20 (1), after the review: when the finger of a long press lifts on the new bar (' + (tg === '#selX' ? 'Cancel' : 'Share clean') + '), that lift does nothing (picking stays, nothing is shared); the next tap picks as usual', { s1, s2, t1: o.t1, sh: o.sh }); }
}
for (const [sz, vp] of [['1720x1000', DESK], ['3440x1440', WIDE]]) {
  const key = 'ctrl and shift click ' + sz;
  await RUN20(key, IMG20, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg, 5);
    await pg.click('#gal .ph[data-ph] >> nth=1', { modifiers: ['Control'], timeout: 2500 }).catch(() => {}); await pg.waitForTimeout(150); o.s1 = await EV15(pg, SELST20);
    await pg.click('#gal .ph[data-ph] >> nth=4', { modifiers: ['Shift'], timeout: 2500 }).catch(() => {}); await pg.waitForTimeout(150); o.s2 = await EV15(pg, SELST20);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.s3 = await EV15(pg, SELST20);
    o.btn = await EV15(pg, () => { const b = document.getElementById('selBtn'); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width) }; });
  }, { vp });
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {};
    ok(o.open && s1.bar && s1.n === '1 selected' && (s1.picked || []).join() === 'p1' && !s1.viewer && s2.n === '4 selected' && (s2.picked || []).join() === 'p1,p2,p3,p4' && !s2.viewer && /Download clean/.test(s2.words || '') && /Download stamped/.test(s2.words || '') && !s3.bar && !(s3.picked || ['x']).length && !!o.btn && o.btn.t === 'Select' && o.btn.h >= 44,
      'perch 20 (1) at ' + sz + ': at a computer a ctrl-click starts picking with that photo, a shift-click picks the run between, the bar offers Download clean and Download stamped, Esc leaves picking; Select is there too', { s1, s2, s3, btn: o.btn }); }
}

/* ---- 1. Share clean, Share stamped, Save originals ---- */
await RUN20('share, phone', IMG20, [SHARE20], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  await CLK15(pg, '#selBtn'); for (const i of [0, 1, 2]) await CLK15(pg, '#gal .ph[data-ph] >> nth=' + i);
  o.ft0 = await EV15(pg, () => window.__ft20.length);
  o.clean = await CLK15(pg, '#selShare'); await WAITF(pg, () => window.__sh20.length >= 1, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.c = await EV15(pg, () => ({ files: window.__sh20[0] || [], ft: window.__ft20.length }));
  await CLK15(pg, '#selX'); await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p0"]'); await CLK15(pg, '#gal .ph[data-ph="p1"]');
  o.stamp = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__sh20.length >= 2, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.s = await EV15(pg, () => ({ files: window.__sh20[1] || [], texts: window.__ft20.slice() }));
}, PHONE19);
{ const o = LD['share, phone'] || {}, c = o.c || {}, cf = c.files || [], sf = (o.s || {}).files || [], tx = ((o.s || {}).texts || []).join(' | ');
  ok(JPG20B.includes(Buffer.from([0xFF, 0xE1])) && o.clean && cf.length === 3 && cf.every(f => f.jpeg && f.type === 'image/jpeg' && !f.app1 && f.w === 640 && f.h === 480) && new Set(cf.map(f => f.name)).size === 3 && c.ft === o.ft0,
    'perch 20 (1): Share clean sends the picked photos to the phone\'s share sheet, each redrawn as a JPEG with no camera or location block (the originals have one) and nothing drawn on it', c);
  ok(o.stamp && sf.length === 2 && sf.every(f => f.jpeg && !f.app1 && f.w === 640 && f.h > 520) && tx.includes('Original fingerprint ' + SHA20.slice(0, 12)) && !tx.includes(SHA20.slice(0, 13)) && /No proof stamp/.test(tx) && /Taken /.test(tx) && /Place: 39\.8800 N, 84\.2000 W, within 6 m/.test(tx) && !/Place: 1 Alder Way/.test(tx) && /Place: no location/.test(tx) && /By /.test(tx) && /Facing NE/.test(tx),
    'perch 20 (1): Share stamped redraws each photo with a band under it (the photo itself is not covered): when it was taken, the place the phone measured and how close (or "no location"; after the review: no street named when the client has no map point to compare it with), who took it, the facing, and "Original fingerprint" with the first 12 characters of its SHA-256; a photo with no Perch stamp says "No proof stamp"', { files: sf, texts: tx.slice(0, 700) }); }

/* after the review: the band names the client's street only when the photo's point is at the house (150 m from the
   client's map point); farther, it says how far from it; the measured point is always there */
const ALDERPT20 = () => { try { localStorage.setItem('pgeo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.8801, lng: -84.2002, place_id: 'test', at: Date.now() })); } catch (e) {} };
await RUN20('stamp place', IMG20, [SHARE20, ALDERPT20], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]');
  o.s1 = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__sh20.length >= 1, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.near = await EV15(pg, () => window.__ft20.join(' ')); const n0 = await EV15(pg, () => window.__ft20.length);
  await EV15(pg, () => { localStorage.setItem('pgeo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.85, lng: -84.2, place_id: 'test', at: Date.now() })); });
  o.s2 = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__sh20.length >= 2, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.far = await EV15(pg, (n) => window.__ft20.slice(n).join(' '), n0);
}, PHONE19);
{ const o = LD['stamp place'] || {}, nr = String(o.near || ''), fr = String(o.far || '');
  ok(o.s1 && /Place: 1 Alder Way, Dayton \(39\.8800 N, 84\.2000 W, within 6 m\)/.test(nr) && o.s2 && /Place: 39\.8800 N, 84\.2000 W, within 6 m · 2\.1 mi from 1 Alder Way, Dayton/.test(fr) && !/Place: 1 Alder Way/.test(fr),
    'perch 20 (1), after the review: the stamp names the client\'s street only when the photo was taken at the house (within 150 m of the client\'s map point), with the measured point; a photo taken miles away gets its point and how far it was from that street, never the street as its place', { near: nr.slice(0, 300), far: fr.slice(0, 300) }); }

await RUN20('download, computer', IMG20, [SHARE20], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  await pg.click('#gal .ph[data-ph="p1"]', { modifiers: ['Control'], timeout: 2500 }).catch(() => {}); await pg.click('#gal .ph[data-ph="p2"]', { modifiers: ['Control'], timeout: 2500 }).catch(() => {}); await pg.waitForTimeout(150);
  o.go = await CLK15(pg, '#selShare'); await WAITF(pg, () => window.__dl20.length >= 2, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.d = await EV15(pg, () => ({ dl: window.__dl20.slice(), sh: window.__sh20.length }));
  o.go2 = await CLK15(pg, '#selStamp'); await WAITF(pg, () => window.__dl20.length >= 4, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1));
  o.d2 = await EV15(pg, () => window.__dl20.slice(2));
}, { vp: DESK });
{ const o = LD['download, computer'] || {}, d = (o.d || {}).dl || [], d2 = Array.isArray(o.d2) ? o.d2 : [];
  ok(o.go && d.length === 2 && d.map(f => f.name).sort().join() === 'cardinal-photo-1.jpg,cardinal-photo-2.jpg' && d.every(f => f.jpeg && !f.app1) && (o.d || {}).sh === 0 && d2.length === 2 && d2.every(f => /-stamped\.jpg$/.test(f.name) && f.jpeg && f.h > 520),
    'perch 20 (1): at a computer the same buttons download the files instead: clean ones with no camera block, stamped ones with the band (no share sheet)', { d, d2 }); }

await RUN20('save originals', Object.assign({ __orig20: true }, IMG20), [SHARE20], async (pg, o) => {
  o.open = await OPEN19(pg, 'c3'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="c0"]'); await pg.waitForTimeout(150); o.crew = await EV15(pg, SELST20);
  o.open2 = await OPEN19(pg, 'a1'); await GALN20(pg);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]'); await CLK15(pg, '#gal .ph[data-ph="p2"]'); await CLK15(pg, '#gal .ph[data-ph="p3"]'); await pg.waitForTimeout(150); o.own = await EV15(pg, SELST20);
  o.go = await CLK15(pg, '#selOrig'); await WAITF(pg, () => window.__dl20.length >= 4, null, 9000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1)); o.dl = await EV15(pg, () => window.__dl20.slice()); o.toast = await TOAST20(pg);
  o.open3 = await OPEN19(pg, 'c3', 'wide'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="c0"]'); await pg.waitForTimeout(150); o.office = await EV15(pg, SELST20);
}, PHONE19);
{ const o = LD['save originals'] || {}, dl = Array.isArray(o.dl) ? o.dl : [], fp = (dl.find(f => f.name === 'fingerprints.txt') || {}).text || '', o1 = dl.find(f => f.name === 'original-1.jpg') || {};
  ok(o.open && (o.crew || {}).n === '1 selected' && !/selOrig/.test((o.crew || {}).acts || 'selOrig') && /selOrig/.test((o.own || {}).acts || '') && /selOrig/.test((o.office || {}).acts || ''), 'perch 20 (1): Save originals is offered only for one\'s own photos and to the office and production: a rep picking a photo the crew took gets no Save originals; the rep\'s own, and the office on the crew\'s photo, get it', { crew: o.crew, own: o.own, office: o.office });
  ok(o.go && dl.map(f => f.name).sort().join() === 'copy-3.jpg,fingerprints.txt,original-1.jpg,original-2.jpg' && o1.app1 === true && fp.includes('original-1.jpg  ' + SHA20 + '  matches the saved fingerprint') && /original-2\.jpg  [0-9a-f]{64}  DIFFERS from the saved fingerprint/.test(fp) && /copy-3\.jpg  [0-9a-f]{64}  no original kept: this is the stored copy/.test(fp) && /1 had no original kept/.test(o.toast || ''),
    'perch 20 (1): Save originals saves the files as they were kept (the camera block still in) and fingerprints.txt with each file\'s SHA-256 and whether it matches the fingerprint saved when it was taken; after the review: a photo with no original kept is saved as its stored copy, named copy-N, and the text file and the message say so', { names: dl.map(f => f.name), app1: o1.app1, fp: fp.slice(0, 500), toast: o.toast }); }

/* ---- 2. fix a photo from the viewer's menu ---- */
await RUN20('fix, caption', { __keep20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  o.v = await VOPEN20(pg, 'p1'); o.more = await MORE20(pg); o.m0 = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500);
  await pg.fill('#fxCap', 'Test caption twenty').catch(() => {}); await CLK15(pg, '#vPanel [data-fx="capgo"]');
  await WAITF(pg, () => !document.getElementById('vPanel'), null, 4000); await pg.waitForTimeout(200);
  o.upd = await EV15(pg, UPD20); o.cap = await TXT19(pg, '#viewer .cap'); o.toast = await TOAST20(pg);
  await pg.reload(); await READY19(pg); await GALN20(pg); await VOPEN20(pg, 'p1'); o.cap2 = await TXT19(pg, '#viewer .cap');
}, PHONE19);
await RUN20('fix, caption fails', { __photoUpdFail: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg);
  await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500);
  await pg.fill('#fxCap', 'Test caption lost').catch(() => {}); await CLK15(pg, '#vPanel [data-fx="capgo"]'); await pg.waitForTimeout(500);
  o.f = await EV15(pg, FIX20); o.ph = await EV15(pg, () => (window.Perch.state.photos.find(x => x.id === 'p1') || {}).caption || null); o.upd = await EV15(pg, UPD20);
}, PHONE19);
{ const o = LD['fix, caption'] || {}, u = (o.upd || [])[0] || {}, m0 = o.m0 || {}, f = (LD['fix, caption fails'] || {}).f || {}, fo = LD['fix, caption fails'] || {};
  ok(o.v && o.more && m0.h3 === 'Fix this photo' && /^cap\|tag$/.test(m0.rows || ''), 'perch 20 (2): the viewer\'s menu (the "..." button) opens Fix this photo: Edit caption, Tag a shot or Before / Build / After (after the review: a rep is not offered Move to another client, see below)', m0);
  ok((o.upd || []).length === 1 && JSON.stringify(u.patch) === '{"caption":"Test caption twenty"}' && JSON.stringify(u.filters) === '[["id","p1"]]' && u.sel === 'id' && o.cap === 'Test caption twenty' && o.cap2 === 'Test caption twenty' && /Caption saved/.test(o.toast || ''), 'perch 20 (2): a new caption saves that one column of that photo (read back), shows at once and is still there after a reload', { upd: o.upd, cap: o.cap, cap2: o.cap2, toast: o.toast });
  ok(fo.open && (fo.upd || []).length === 1 && f.mode === 'cap' && /Couldn’t save the caption, so it is still the old one/.test(f.err || '') && fo.ph === null, 'perch 20 (2): a caption that could not be saved says so and keeps the old one', { f, ph: fo.ph }); }
/* after the review: Enter pressed again (or Save tapped) while the caption is saving sends nothing more */
await RUN20('fix, caption Enter twice', { __updMs: 900 }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg);
  await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500);
  await pg.fill('#fxCap', 'Test caption once').catch(() => {});
  await EV15(pg, () => { const i = document.getElementById('fxCap'); for (let k = 0; k < 2; k++) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); const b = document.querySelector('[data-fx="capgo"]'); if (b) b.click(); });
  await pg.waitForTimeout(1600); o.upd = await EV15(pg, UPD20); o.cap = await TXT19(pg, '#viewer .cap');
}, PHONE19);
{ const o = LD['fix, caption Enter twice'] || {};
  ok(o.open && (o.upd || []).length === 1 && o.cap === 'Test caption once', 'perch 20 (2), after the review: Enter pressed twice and Save tapped while a caption is saving send it once', { upd: o.upd, cap: o.cap }); }

await RUN20('fix, move', { __keep20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1', 'wide'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg); o.m0 = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="move"]'); await WAITF(pg, () => !!document.getElementById('fxQ'), null, 2500); await pg.fill('#fxQ', 'Cedar').catch(() => {}); await pg.waitForTimeout(150);
  o.list = await EV15(pg, FIX20); await CLK15(pg, '#vPanel [data-mv="c3"]'); await pg.waitForTimeout(120); o.conf = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="mvgo"]'); await WAITF(pg, () => !document.getElementById('viewer'), null, 4000); await pg.waitForTimeout(200);
  o.upd = await EV15(pg, UPD20); o.toast = await TOAST20(pg); o.gone = await EV15(pg, () => !document.querySelector('#gal .ph[data-ph="p1"]') && !window.Perch.state.photos.some(x => x.id === 'p1'));
  await OPEN19(pg, 'c3', 'wide'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000); o.inC3 = await EV15(pg, () => !!document.querySelector('#gal .ph[data-ph="p1"]'));
  await OPEN19(pg, 'a1', 'wide'); await GALN20(pg); o.inA1 = await EV15(pg, () => !!document.querySelector('#gal .ph[data-ph="p1"]'));
  /* a rep (the sales rep who can see both clients) is not offered it */
  await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p2'); await MORE20(pg); o.rep = await EV15(pg, FIX20);
}, PHONE19);
{ const o = LD['fix, move'] || {}, u = (o.upd || [])[0] || {};
  ok(o.open && /^cap\|move\|tag$/.test((o.m0 || {}).rows || '') && /^cap\|tag$/.test((o.rep || {}).rows || '') && !/Move to another client/.test((o.rep || {}).text || 'Move to another client'),
    'perch 20 (2), after the review: Move to another client is offered only to Theo, Joan and Curtis (the photo\'s files stay in the first client\'s folder, which only they can open in the photo store); a rep is not offered it', { office: o.m0, rep: o.rep });
  ok(o.open && /^mv:c3$/.test((o.list || {}).rows || '') && /Move this photo from Test Alder to Test Cedar\?/.test((o.conf || {}).text || ''), 'perch 20 (2): Move to another client finds the client by name or street, and asks with both names ("Move this photo from <one> to <other>?")', { list: o.list, conf: o.conf });
  ok((o.upd || []).length === 1 && JSON.stringify(u.patch) === '{"project_id":"c3"}' && JSON.stringify(u.filters) === '[["id","p1"]]' && o.gone === true && /Moved to Test Cedar/.test(o.toast || '') && o.inC3 === true && o.inA1 === false, 'perch 20 (2): the move changes only project_photos.project_id (the files stay where they are): the photo leaves this client at once and is with the other after a reload', { upd: o.upd, gone: o.gone, inC3: o.inC3, inA1: o.inA1, toast: o.toast }); }

await RUN20('fix, tags', { __keep20: true, __a1s19: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await VOPEN20(pg, 'p1'); await MORE20(pg);
  await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(120); o.t0 = await EV15(pg, FIX20);
  await CLK15(pg, '#vPanel [data-fx="shot"][data-k="roofing.ridge"]'); await WAITF(pg, () => !document.getElementById('vPanel'), null, 4000); await pg.waitForTimeout(150);
  o.cap = await TXT19(pg, '#viewer .cap');
  await MORE20(pg); await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(100); await CLK15(pg, '#vPanel [data-fx="mark"][data-k="after"]'); await WAITF(pg, () => !document.getElementById('vPanel'), null, 4000);
  o.upd = await EV15(pg, UPD20);
  await pg.reload(); await READY19(pg); await GALN20(pg); await pg.waitForTimeout(300);
  o.bar = await TXT19(pg, '.clbar .pill'); await VOPEN20(pg, 'p1'); await MORE20(pg); await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(100); o.t1 = await EV15(pg, FIX20);
}, PHONE19);
{ const o = LD['fix, tags'] || {}, up = o.upd || [], t0 = (o.t0 || {}).rows || '', t1 = (o.t1 || {}).rows || '';
  ok(/mark:before\|mark:build\|mark:after\|mark:\*?\|/.test(t0) && /shot:roofing\.ridge/.test(t0) && /shot:gutters\.hangers-and-spacing/.test(t0) && o.cap === 'Ridge', 'perch 20 (2): Tag lists Before, Build, After and the job\'s own shots; a shot picked shows on the photo at once', { t0, cap: o.cap });
  ok(up.length === 2 && JSON.stringify(up[0].patch) === '{"shot_key":"roofing.ridge"}' && JSON.stringify(up[1].patch) === '{"stage_mark":"after"}' && up.every(u => JSON.stringify(u.filters) === '[["id","p1"]]') && /shot:roofing\.ridge\*/.test(t1) && /mark:after\*/.test(t1) && o.bar === '1 of 14 done', 'perch 20 (2): a shot tag and a Before / Build / After mark each save one column (shot_key, stage_mark), and after a reload the photo still has them and the shot list counts it', { up, t1, bar: o.bar }); }
for (const [sz, vp] of [['1720x1000', DESK], ['3440x1440', WIDE]]) {
  const key = 'fix panel ' + sz;
  await RUN20(key, {}, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); o.v = await VOPEN20(pg, 'p1'); o.more = await MORE20(pg); await pg.waitForTimeout(200);
    o.r = await EV15(pg, () => { const p = document.getElementById('vPanel'), v = document.getElementById('viewer'); if (!p || !v) return { panel: !!p, viewer: !!v };
      const r = p.getBoundingClientRect(), q = v.getBoundingClientRect(), cs = getComputedStyle(p), R = (b) => ({ l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) });
      return { panel: R(r), viewer: R(q), radius: cs.borderTopLeftRadius, dview: v.classList.contains('dview') }; });
  }, { vp });
  { const o = LD[key] || {}, r = o.r || {}, p = r.panel || {}, v = r.viewer || {};
    ok(o.open && o.v && o.more && r.dview === true && Math.abs(p.r - v.r) <= 1 && Math.abs(p.t - v.t) <= 1 && Math.abs(p.b - v.b) <= 1 && p.w === 380 && r.radius === '0px',
      'perch 20 (2) at ' + sz + ': at a computer Fix this photo stands as a side panel at the right edge of the viewer, its full height and 380px wide (not the phone\'s bottom sheet pinned to the left)', Object.assign({ more: !!o.more }, r)); }
}

/* ---- 3. "Can't take it?" on a missing shot ---- */
const BYSHOT20 = async (pg, pid) => { await OPEN19(pg, pid); await CLK15(pg, '.clbar'); return WAITF(pg, () => !!document.querySelector('#gal .srow'), null, 6000); };
const SROWS20 = () => [...document.querySelectorAll('#gal .srow')].map(r => ({ name: ((r.querySelector('.sname') || {}).textContent || ''), ex: !!r.querySelector('.tick.ex'), on: !!r.querySelector('.tick.on'), why: ((r.querySelector('.cwhy') || {}).textContent || ''), cant: !!r.querySelector('[data-cant]'), take: !!r.querySelector('.takeit') }));
const HEAD20 = () => ((document.querySelector('#gal .sdone') || {}).innerText || '').replace(/\s+/g, ' ').trim();
await RUN20('cant take', { __keep20: true }, [], async (pg, o) => {
  o.open = await BYSHOT20(pg, 'c3'); o.h0 = await EV15(pg, HEAD20); o.r0 = await EV15(pg, SROWS20);
  o.b = await CLK15(pg, '#gal [data-cant="gutters.old-gutters-each-run"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500);
  o.sheet = await EV15(pg, () => { const p = document.getElementById('pick'); return p ? { h3: (p.querySelector('h3') || {}).textContent, why: [...p.querySelectorAll('[data-why]')].map(b => b.textContent.trim()) } : null; });
  await CLK15(pg, '#pick [data-why="0"]'); await WAITF(pg, () => !document.getElementById('pick'), null, 4000); await pg.waitForTimeout(250);
  o.ins = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row)); o.toast = await TOAST20(pg);
  o.h1 = await EV15(pg, HEAD20); o.r1 = await EV15(pg, SROWS20);
  await WAITF(pg, () => { const t = document.getElementById('toast'); return !t || t.hidden; }, null, 4500);   /* the toast covers the bottom rows for 3 s */
  await CLK15(pg, '#gal [data-cant="windows.label-on-the-new-window"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why="other"]'), null, 2500);
  await CLK15(pg, '#pick [data-why="other"]'); o.other = await WAITF(pg, () => { const x = document.getElementById('cantOther'); return !!x && !x.hidden && !!document.activeElement && document.activeElement.id === 'cantTxt'; }, null, 2500);
  await CLK15(pg, '#cantSend'); await pg.waitForTimeout(150); o.empty = await TXT19(pg, '#cantErr');
  await pg.fill('#cantTxt', 'Label already taken off').catch(() => {}); await CLK15(pg, '#cantSend'); await WAITF(pg, () => !document.getElementById('pick'), null, 4000);
  o.ins2 = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row.body));
  await pg.reload(); await READY19(pg); await CLK15(pg, '.clbar'); await WAITF(pg, () => !!document.querySelector('#gal .srow .tick.ex'), null, 6000); await pg.waitForTimeout(300);
  o.h2 = await EV15(pg, HEAD20); o.r2 = await EV15(pg, SROWS20);
}, PHONE19);
{ const o = LD['cant take'] || {}, r0 = o.r0 || [], r1 = o.r1 || [], r2 = o.r2 || [], ins = o.ins || [], i0 = ins[0] || {}, g1 = r1.find(r => r.name === 'Old gutters, each run') || {}, w2 = r2.find(r => r.name === 'Label on the new window') || {};
  ok(o.open && r0.length === 14 && r0.every(r => r.cant && r.take && !r.ex) && o.h0 === '0 of 14 done 14 missing' && !!o.sheet && o.sheet.h3 === 'Can’t take “Old gutters, each run”?' && (o.sheet.why || []).join('|') === 'Rain or roof too slick|Not reachable safely|Not part of this job|Other…',
    'perch 20 (3): each missing shot offers "Can\'t take it?" by its Missing, with four reasons: Rain or roof too slick, Not reachable safely, Not part of this job, Other', { h0: o.h0, r0: r0.slice(0, 2), sheet: o.sheet });
  ok(ins.length === 1 && i0.project_id === 'c3' && i0.body === "Can't take Old gutters, each run: Rain or roof too slick" && /Posted to the team chat/.test(o.toast || '') && g1.ex && !g1.cant && g1.take && g1.why === 'Can’t take: Rain or roof too slick' && o.h1 === '1 of 14 done 13 missing · 1 can’t be taken',
    'perch 20 (3): a reason posts one staff note to the team chat ("Can\'t take <shot>: <reason>"); the shot then counts as explained (a dash, the reason, no longer missing), and Take stays', { ins, g1, h1: o.h1, toast: o.toast });
  ok(o.other && o.empty === 'Type why, or pick a reason.' && (o.ins2 || [])[1] === "Can't take Label on the new window: Label already taken off" && w2.ex && o.h2 === '2 of 14 done 12 missing · 2 can’t be taken', 'perch 20 (3): Other asks for the reason in words (none typed says so); after a reload both shots still count as explained, read from the notes', { other: o.other, empty: o.empty, ins2: o.ins2, w2, h2: o.h2 }); }
/* which way the notes are read (after the review: the newest first, so 2000 of them are the newest 2000) */
const ORD20 = () => { const c = window.PERCH_TEST_CLIENT, f0 = c.from; window.__ord20 = [];
  c.from = (name) => { const q = f0(name); if (name !== 'job_messages') return q; let lk = false; const l0 = q.like, o0 = q.order;
    q.like = (k, p) => { lk = true; return l0(k, p); }; q.order = (k, op) => { if (lk) window.__ord20.push({ k, asc: !!(op && op.ascending) }); return o0(k, op); }; return q; }; };
await RUN20('cant take, a note from the crew', { __cant20: true }, [ORD20], async (pg, o) => { o.open = await BYSHOT20(pg, 'c3'); await WAITF(pg, () => !!document.querySelector('#gal .srow .tick.ex'), null, 5000); o.h = await EV15(pg, HEAD20); o.r = await EV15(pg, SROWS20); o.ord = await EV15(pg, () => window.__ord20.slice()); }, PHONE19);
await RUN20('cant take, then a photo', { __cant20: true, __cant20b: true }, [], async (pg, o) => { o.open = await BYSHOT20(pg, 'c3'); await pg.waitForTimeout(700); o.h = await EV15(pg, HEAD20); o.r = await EV15(pg, SROWS20); }, PHONE19);
{ const a = LD['cant take, a note from the crew'] || {}, b = LD['cant take, then a photo'] || {}, ga = (a.r || []).find(r => r.name === 'Old gutters, each run') || {}, gb = (b.r || []).find(r => r.name === 'Old gutters, each run') || {}, ord = Array.isArray(a.ord) ? a.ord : [];
  ok(a.open && ga.ex && ga.why === 'Can’t take: Not part of this job' && a.h === '1 of 14 done 13 missing · 1 can’t be taken' && ord.length >= 1 && ord.every(x => x.k === 'created_at' && x.asc === false), 'perch 20 (3): a shot someone else explained in the team chat counts as explained for everyone (read from the notes; after the review: the newest notes are read first, so the 2000 read are the newest)', { ga, h: a.h, ord });
  ok(a.open && ga.ex && b.open && gb.on && !gb.ex && !gb.why && b.h === '1 of 14 done 13 missing', 'perch 20 (3): a photo of that shot taken later counts as taken (a tick, not the dash): the same note that alone marks the shot explained gives way to the photo', { before: { ex: !!ga.ex, why: ga.why || '' }, gb, h: b.h }); }

const SHOTS20 = async (pg, pid) => { await OPEN19(pg, pid); await CLK15(pg, '[data-go="shots"]'); return WAITF(pg, () => !!document.querySelector('#gal [data-cant]'), null, 6000); };
/* after the review: on a phone and an iPad "Can't take it?" is written out by each missing shot (it was a chevron only) */
for (const [sz, o20] of [['390x844', PHONE19], ['iPad 1194x834', IPAD17]]) {
  const key = 'cant take words ' + sz;
  await RUN20(key, {}, [], async (pg, o) => {
    o.open = await SHOTS20(pg, 'c3');
    o.c = await EV15(pg, () => { const b = document.querySelector('#gal [data-cant]'), t = b && b.querySelector('.cantt'), r = t && t.getBoundingClientRect(), br = b && b.getBoundingClientRect(), row = b && b.closest('.srow'), rr = row && row.getBoundingClientRect();
      return b ? { text: b.innerText.replace(/\s+/g, ' ').trim(), w: r ? Math.round(r.width) : 0, h: br ? Math.round(br.height) : 0, inRow: !!rr && br.right <= rr.right + 1 && br.left >= rr.left - 1, n: document.querySelectorAll('#gal [data-cant] .cantt').length, shown: [...document.querySelectorAll('#gal [data-cant] .cantt')].filter(x => x.getBoundingClientRect().width > 0).length,
        names: Math.min(...[...document.querySelectorAll('#gal .srow .stx')].map(x => Math.round(x.getBoundingClientRect().width))), take: [...document.querySelectorAll('#gal .srow .takeit')].every(t => t.getBoundingClientRect().right <= t.closest('.srow').getBoundingClientRect().right + 1) } : null; });
  }, o20);
  { const o = LD[key] || {}, c = o.c || {};
    ok(o.open && /Can’t take it\?/.test(c.text || '') && c.w > 0 && c.h >= 44 && c.inRow && c.n > 0 && c.shown === c.n && c.names >= 150 && c.take, 'perch 20 (3) at ' + sz + ', after the review: by each missing shot the words "Can\'t take it?" show on a touch screen too (not a chevron alone), inside the row and 44px tall; on a phone they go on a line of their own under the name, so the shot\'s name keeps its width', c); }
}

/* after the review: a Can't take note removed from the chat stops explaining its shot at once (no reload) */
await RUN20('cant take, the note removed', { PERCH_UNDO_MS: 300, __keep20: true }, [], async (pg, o) => {
  o.open = await SHOTS20(pg, 'c3');
  await CLK15(pg, '#gal [data-cant="gutters.old-gutters-each-run"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500);
  await CLK15(pg, '#pick [data-why="1"]'); await WAITF(pg, () => !document.getElementById('pick'), null, 4000); await pg.waitForTimeout(200);
  o.h1 = await EV15(pg, HEAD20); o.id = await EV15(pg, () => ((window.__calls.inserts.filter(i => i.table === 'job_messages').pop() || {}).row || {}).id || '');
  o.again = await SHOTS20(pg, 'c3'); o.h1b = await EV15(pg, HEAD20);   /* opened again: the note is read with the others */
  await pg.goBack().catch(() => {}); await WAITF(pg, () => !!document.querySelector('.chatrow') || !!document.getElementById('chatlist'), null, 4000);
  o.chat = await CHATOPEN19(pg); await WAITF(pg, (id) => !!document.querySelector('#chatlist .cmsg[data-mid="' + id + '"]'), o.id, 5000);
  await CLK15(pg, '#chatlist .cmsg[data-mid="' + o.id + '"]'); o.rm = await CLK15(pg, '#chatlist [data-crm="' + o.id + '"]');
  await WAITF(pg, () => window.__calls.updates.some(u => u.table === 'job_messages' && u.patch && u.patch.deleted === true), null, 4000); await pg.waitForTimeout(400);
  await pg.goBack().catch(() => {}); await pg.waitForTimeout(300);
  if (!(await EV15(pg, () => !!document.querySelector('#gal .srow')))) { await CLK15(pg, '[data-go="shots"]'); }
  await WAITF(pg, () => !!document.querySelector('#gal .srow'), null, 4000); await pg.waitForTimeout(200);
  o.h2 = await EV15(pg, HEAD20); o.r2 = await EV15(pg, SROWS20); o.reloads = await EV15(pg, () => performance.getEntriesByType('navigation').length);
}, PHONE19);
{ const o = LD['cant take, the note removed'] || {}, g2 = (o.r2 || []).find(r => r.name === 'Old gutters, each run') || {};
  ok(o.open && o.h1 === '1 of 14 done 13 missing · 1 can’t be taken' && o.h1b === o.h1 && !!o.id && o.rm && o.h2 === '0 of 14 done 14 missing' && !g2.ex && g2.cant && o.reloads === 1, 'perch 20 (3), after the review: a Can\'t take note removed from the team chat stops explaining its shot at once: the shot is missing again, with Can\'t take it?', { h1: o.h1, h1b: o.h1b, id: o.id, rm: o.rm, h2: o.h2, g2 }); }

/* ---- Show a customer is never closed by something finishing in the background (after the review) ---- */
const SLOWINS20 = () => { const c = window.PERCH_TEST_CLIENT, f0 = c.from;
  c.from = (name) => { const q = f0(name); if (name !== 'job_messages') return q; const i0 = q.insert; q.insert = (row) => i0(row).then(x => new Promise(z => setTimeout(() => z(x), window.__insMs || 2500))); return q; }; };
const SLOWDATA20 = () => { const f0 = window.fetch; window.fetch = function (u, o) { const s = String((u && u.url) || u); if (/^data:image/.test(s) && window.__slowData) return new Promise(z => setTimeout(z, window.__slowData)).then(() => f0.call(this, u, o)); return f0.apply(this, arguments); };
  const sh = navigator.share; Object.defineProperty(navigator, 'share', { configurable: true, value: (d) => { window.__shareWhileScs = (window.__shareWhileScs || 0) + (document.body.classList.contains('scs-on') ? 1 : 0); if (window.__notAllowed && !window.__shareOk) { const e = new Error('Must be handling a user gesture'); e.name = 'NotAllowedError'; return Promise.reject(e); } return sh(d); } }); };
const SC20 = () => { const t = document.getElementById('toast'); return { scs: !!document.querySelector('#pick.scs'), body: document.body.classList.contains('scs-on'), picks: document.querySelectorAll('#pick').length, other: ((document.querySelector('#pick:not(.scs) h3') || {}).textContent || ''), app: getComputedStyle(document.getElementById('app')).visibility, toast: t && !t.hidden && getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().height > 0 ? t.textContent : '', whileScs: window.__shareWhileScs || 0, shared: (window.__sh20 || []).length }; };
for (const [sz, o20] of [['390x844', PHONE19], ['1720x1000', { vp: DESK }]]) {
  const key = 'show a customer, a note lands ' + sz;
  await RUN20(key, { __insMs: 2500 }, [SLOWINS20], async (pg, o) => {
    o.open = await SHOTS20(pg, 'c3');
    o.b = await CLK15(pg, '#gal [data-cant="gutters.old-gutters-each-run"]'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500);
    await CLK15(pg, '#pick [data-why="0"]'); await pg.waitForTimeout(150);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.closed = await EV15(pg, () => !document.getElementById('pick'));
    if (!(await EV15(pg, () => !!document.getElementById('showBtn')))) { await pg.goBack().catch(() => {}); await WAITF(pg, () => !!document.getElementById('showBtn'), null, 3000); }
    o.show = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 3000);
    o.s1 = await EV15(pg, SC20); await pg.waitForTimeout(3200); o.s2 = await EV15(pg, SC20);
    o.ins = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages').length);
    o.x = await CLK15(pg, '#scX'); await pg.waitForTimeout(300); o.s3 = await EV15(pg, SC20);
  }, o20);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {};
    ok(o.b && o.closed && o.show && s1.scs && s2.scs && s2.body && s2.picks === 1 && s2.app === 'hidden' && !/team chat/i.test(s2.toast) && o.ins === 1 && o.x && !s3.scs && !s3.body,
      'perch 20 (3) at ' + sz + ', after the review: a Can\'t take note still posting when its sheet is closed and Show a customer is opened lands without closing Show a customer or showing staff words over it; only its X closes it', { s1, s2, s3, ins: o.ins }); }
}
for (const [k, na] of [['share refused', true], ['share allowed', false]]) {
  const key = 'show a customer, photos get ready, ' + k;
  await RUN20(key, Object.assign({ __slowData: 700, __notAllowed: na }, IMG20), [SHARE20, SLOWDATA20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
    await CLK15(pg, '#selBtn'); for (const i of [0, 1, 2]) await CLK15(pg, '#gal .ph[data-ph] >> nth=' + i);
    o.go = await CLK15(pg, '#selShare'); await pg.waitForTimeout(150);
    o.show = await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.querySelector('#pick.scs'), null, 3000);
    o.s1 = await EV15(pg, SC20); o.held = await WAITF(pg, () => !!window.SHHOLD || (window.__sh20 || []).length > 0 || !document.querySelector('#pick.scs'), null, 9000); await pg.waitForTimeout(300); o.s2 = await EV15(pg, SC20);
    o.x = await CLK15(pg, '#scX'); await WAITF(pg, () => !!document.querySelector('#pick:not(.scs) h3'), null, 2500); o.s3 = await EV15(pg, SC20);
    await EV15(pg, () => { window.__shareOk = true; }); o.sg = await CLK15(pg, '#srGo'); await WAITF(pg, () => (window.__sh20 || []).length >= 1, null, 4000); await EV15(pg, () => Promise.all(window.__an20).then(() => 1)); o.s4 = await EV15(pg, SC20);
  }, PHONE19);
  { const o = LD[key] || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {}, s4 = o.s4 || {};
    ok(o.go && o.show && s1.scs && s2.scs && s2.body && s2.picks === 1 && !s2.other && s2.app === 'hidden' && s2.whileScs === 0 && s2.shared === 0 && !s1.toast && !s2.toast && o.x && !s3.scs && s3.other === '3 photos are ready' && !s3.toast && o.sg && s4.shared === 1 && s4.whileScs === 0,
      'perch 20 (1), after the review (' + k + '): photos still getting ready when Show a customer is opened never close it, never open the share sheet, a staff sheet or the "getting ready" words over it; once its X closes it they are offered with one tap (Share), the old words not left over the sheet', { s1, s2, s3, s4 }); }
}

/* ---- 4. CompanyCam history, read-only, only on a tap ---- */
const CCST20 = () => { const s = document.getElementById('ccsec'); return { sec: !!s, show: !!document.getElementById('ccShow'), tiles: s ? s.querySelectorAll('[data-ccph]').length : 0, labels: s ? [...s.querySelectorAll('[data-ccph] em')].map(e => e.textContent).join('|') : '', fail: s ? !!s.querySelector('.lfail [data-retry="cc"]') : false, text: s ? s.innerText.replace(/\s+/g, ' ').trim() : '', asks: (window.__ccAsk || []).map(a => a.url + ' ' + a.auth + ' ' + JSON.stringify(a.body)) }; };
await RUN20('companycam', { __cc20: true }, [CCF20], async (pg, o) => {
  const reqs = []; pg.on('request', r => { if (/companycam\.com/i.test(r.url())) reqs.push(r.url()); });
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(500); o.s0 = await EV15(pg, CCST20);
  o.tap = await CLK15(pg, '#ccShow'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length > 0, null, 5000); o.s1 = await EV15(pg, CCST20);
  await CLK15(pg, '#ccsec [data-ccph] >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.v = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { label: v.getAttribute('aria-label'), text: v.innerText.replace(/\s+/g, ' ').trim(), more: !!document.getElementById('vMore'), share: !!v.querySelector('#vShare'), stamp: !!v.querySelector('.stamp'), word: ((v.querySelector('.vword') || {}).textContent || '') } : null; });
  o.reqs = reqs;
}, PHONE19);
{ const o = LD['companycam'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, v = o.v || {};
  ok(o.open && s0.show && s0.tiles === 0 && (s0.asks || ['x']).length === 0 && o.tap && (s1.asks || []).length === 1 && s1.asks[0] === '/api/perch-cc Bearer test-token {"project_id":"a1"}' && s1.tiles === 2 && s1.labels === 'CompanyCam|CompanyCam' && /^From CompanyCam/.test(s1.text || ''),
    'perch 20 (4): a client linked to CompanyCam shows "Show CompanyCam photos" and reads nothing until it is tapped; then one ask to Perch\'s own route (the person\'s sign-in, the client), and a read-only From CompanyCam section, each tile labelled CompanyCam', { s0, s1 });
  ok(v.label === 'CompanyCam photo' && !v.more && !v.share && !v.stamp && v.word === ' · CompanyCam' && !/Taken|° | [NS], \d|within \d+ m/.test(v.text || '') && (o.reqs || ['x']).length === 0 && !/api\.companycam\.com|companycam_token|COMPANYCAM_TOKEN/i.test(src),
    'perch 20 (4): a CompanyCam photo opens in the viewer read-only: no location, no stamp or proof, nothing to fix or share; Perch never asks CompanyCam itself and holds no CompanyCam token', { v, reqs: o.reqs }); }
for (const [k, fl] of [['refused', { __ccMode: 'refuse' }], ['fails', { __ccMode: 'fail' }], ['copy missing', { __ccMode: 'missing', PERCH_NOW: Date.parse('2026-12-20T12:00:00-05:00') }], ['after 5 Jan', { __ccMode: 'missing', PERCH_NOW: Date.parse('2027-01-06T12:00:00-05:00') }]]) {
  await RUN20('companycam, ' + k, Object.assign({ __cc20: true }, fl), [CCF20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); o.tap = await CLK15(pg, '#ccShow'); await pg.waitForTimeout(900); o.s = await EV15(pg, CCST20);
    if (k === 'fails') { await EV15(pg, () => { window.__ccMode = 'ok'; }); o.retry = await CLK15(pg, '#ccsec [data-retry="cc"]'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 4000); o.s2 = await EV15(pg, CCST20); }
  }, PHONE19);
}
{ const L = k => LD['companycam, ' + k] || {}, rf = L('refused').s || {}, fa = L('fails'), fs = fa.s || {}, mi = L('copy missing').s || {}, af = L('after 5 Jan').s || {};
  ok(L('refused').tap && !rf.sec && !rf.fail && (rf.asks || []).length === 1, 'perch 20 (4): when the route refuses (not this person\'s client), nothing shows: no section, no error', rf);
  ok(fa.tap && fs.fail && /^CompanyCam photos could not load\.\s*Retry$/.test(fs.text || '') && fa.retry && (fa.s2 || {}).tiles === 2, 'perch 20 (4): a failure says it quietly ("CompanyCam photos could not load." with Retry), and Retry loads them', { s: fs, s2: fa.s2 });
  ok(L('copy missing').tap && (mi.asks || []).length === 2 && /^\/api\/perch-cc /.test(mi.asks[0]) && mi.asks[1] === '/api/companycam-job Bearer test-token {"action":"photos","client_id":"a1"}' && mi.tiles === 2, 'perch 20 (4): a photo whose copy is missing is asked of the old companycam-job route (once), before 5 Jan 2027', mi);
  ok(L('after 5 Jan').tap && (af.asks || []).length === 1 && /^\/api\/perch-cc /.test(af.asks[0]) && af.tiles === 1, 'perch 20 (4): from 5 Jan 2027 the old route is never asked: only the photos with a copy show', af); }
/* after the review: a client NOT linked to CompanyCam (most of them) is offered it too; the route finds the one job at
   the same street and town, or says there is none, or more than one; a sign-in not accepted (401) is a failure with Retry */
for (const [k, fl] of [['not linked', { __ccTok: true }], ['not linked, no job', { __ccTok: true, __ccMode: 'nojob' }], ['not linked, several', { __ccTok: true, __ccMode: 'several' }], ['sign-in refused', { __cc20: true, __ccMode: 'unauth' }]]) {
  await RUN20('companycam, ' + k, fl, [CCF20], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(300); o.s0 = await EV15(pg, CCST20);
    o.tap = await CLK15(pg, '#ccShow'); await pg.waitForTimeout(900); o.s = await EV15(pg, CCST20);
    if (k === 'sign-in refused') { await EV15(pg, () => { window.__ccMode = 'ok'; }); o.retry = await CLK15(pg, '#ccsec [data-retry="cc"]'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 4000); o.s2 = await EV15(pg, CCST20); }
  }, PHONE19);
}
{ const L = k => LD['companycam, ' + k] || {}, nl = L('not linked'), nj = L('not linked, no job').s || {}, sv = L('not linked, several').s || {}, ua = L('sign-in refused');
  ok(nl.open && (nl.s0 || {}).show && (nl.s0.asks || ['x']).length === 0 && nl.tap && ((nl.s || {}).asks || [])[0] === '/api/perch-cc Bearer test-token {"project_id":"a1"}' && (nl.s || {}).tiles === 2,
    'perch 20 (4), after the review: a client not linked to a CompanyCam job (most clients) shows Show CompanyCam photos too (nothing read until the tap); the route finds the job at its address', { s0: nl.s0, s: nl.s });
  ok(L('not linked, no job').tap && nj.sec && nj.tiles === 0 && /No CompanyCam job found for this address\./.test(nj.text || '') && L('not linked, several').tap && /More than one CompanyCam job is at this address\. The office can link the right one\./.test(sv.text || ''),
    'perch 20 (4), after the review: when no CompanyCam job is at the client\'s address, or more than one, it says so (never a guess)', { nj, sv });
  ok(ua.tap && (ua.s || {}).fail && /^CompanyCam photos could not load\.\s*Retry$/.test((ua.s || {}).text || '') && ua.retry && (ua.s2 || {}).tiles === 2,
    'perch 20 (4), after the review: a sign-in the route does not accept (401) is a failure with Retry, not hidden silently; Retry loads the photos', { s: ua.s, s2: ua.s2 }); }

/* the route itself (api/perch-cc.js next to this page), run here in node against a stand-in database and storage: made-up
   ids, emails, tokens and keys; the stand-in answers only the stand-in host */
const ROUTE20 = {};
{ const rp = path.resolve(path.dirname(file), '..', 'api', 'perch-cc.js'), rsrc = fs.existsSync(rp) ? fs.readFileSync(rp, 'utf8') : '';
  ROUTE20.src = { has: !!rsrc, esm: /export default async function handler/.test(rsrc), cjs: /module\.exports/.test(rsrc), logs: /console\./.test(rsrc), name: !/\s/.test(path.basename(rp)), lf: !rsrc.includes('\r') };
  if (rsrc) { const f0 = globalThis.fetch, e0 = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY'].map(k => [k, process.env[k]]), c0 = {}, logs = [], asks = [], SKEY = 'made-up-service-key-for-the-gate-only';
    process.env.SUPABASE_URL = 'https://db.example.test'; process.env.SUPABASE_SERVICE_ROLE_KEY = SKEY; process.env.SUPABASE_ANON_KEY = 'made-up-anon-key';
    globalThis.fetch = async (u, o) => { u = String(u); o = o || {}; const h = o.headers || {}, a = { u: u.replace('https://db.example.test', ''), auth: h.Authorization || h.authorization || '', apikey: h.apikey || '', body: null }; try { a.body = o.body ? JSON.parse(o.body) : null; } catch (e) {} asks.push(a);
      const J = (st, x) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json' } });
      if (!u.startsWith('https://db.example.test/')) return J(599, {});
      if (a.u === '/auth/v1/user') return a.auth === 'Bearer tok-rep' ? J(200, { email: 'sample.rep@cardinalrenovations.net' }) : a.auth === 'Bearer tok-out' ? J(200, { email: 'someone@example.test' }) : J(401, { msg: 'bad jwt' });
      if (a.u.startsWith('/rest/v1/team_profiles')) return J(200, [{ role: 'sales' }]);
      const CLI = { 'cl-1': { id: 'cl-1', address: '21 Sample St, Testville, OH 45999', checklist: JSON.stringify({ cc_project_id: 'ccj1' }) }, 'cl-3': { id: 'cl-3', address: '25 Sample St, Testville, OH 45999', checklist: '{}' },
        'cl-4': { id: 'cl-4', address: '27 Sample St, Testville, OH 45999', checklist: '{}' }, 'cl-5': { id: 'cl-5', address: '29 Sample St, Testville, OH 45999', checklist: '{}' } };
      const JOBS = [{ id: 'ccj1', address: '21 Sample St, Testville, OH' }, { id: 'ccj3', address: '25 Sample St, Testville, OH 45999' }, { id: 'ccj9', address: '25 Sample St, Othertown, OH 45001' }, { id: 'ccj7', address: '250 Sample St, Testville, OH 45999' },
        { id: 'ccj4a', address: '27 Sample St, Testville, OH 45999' }, { id: 'ccj4b', address: '27 Sample St., Testville, OH 45999-1234' }, { id: 'ccj5', address: '29 Sample St, Othertown, OH 45001' }];
      if (a.u.startsWith('/rest/v1/projects?')) { const m = a.u.match(/id=eq\.([^&]+)/); return J(200, a.auth === 'Bearer tok-rep' && m && CLI[m[1]] ? [CLI[m[1]]] : []); }
      if (a.u.startsWith('/rest/v1/companycam_projects')) { const mi = a.u.match(/id=eq\.([^&]+)/), ml = a.u.match(/address=ilike\.([^&]+)/);
        if (mi) return J(200, JOBS.filter(j => j.id === decodeURIComponent(mi[1])));
        if (ml) { const pre = decodeURIComponent(ml[1]).replace(/\*$/, '').toLowerCase(); return J(200, JOBS.filter(j => j.address.toLowerCase().startsWith(pre))); }
        return J(200, JOBS); }
      if (a.u.startsWith('/rest/v1/companycam_photos')) return J(200, [{ id: 'ccA', captured_at: '2025-05-02T15:00:00Z', description: 'Sample', creator_name: 'Sample Person' }, { id: 'ccB', captured_at: '2025-04-02T15:00:00Z', description: '', creator_name: 'Sample Person' }]);
      if (a.u === '/storage/v1/object/sign/photos') return J(200, ((a.body || {}).paths || []).map(p => /ccB/.test(p) ? { path: p, error: 'Object not found', signedURL: null } : { path: p, signedURL: '/object/sign/photos/' + p + '?token=sample' }));
      return J(404, {}); };
    try {
      const mod = await import(pathToFileURL(rp).href + '?gate20=' + Date.now());
      ['log', 'error', 'warn', 'info', 'debug'].forEach(k => { c0[k] = console[k]; console[k] = (...a) => { logs.push(a.map(String).join(' ')); }; });
      const run = async (method, auth, body) => { const res = { code: 0, headers: {}, body: null, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; const k0 = asks.length;
        await mod.default({ method, headers: auth ? { authorization: auth } : {}, body }, res); return { code: res.code, headers: res.headers, body: res.body, asks: asks.slice(k0) }; };
      ROUTE20.ok = await run('POST', 'Bearer tok-rep', { project_id: 'cl-1' });
      ROUTE20.notMine = await run('POST', 'Bearer tok-rep', { project_id: 'cl-2' });
      ROUTE20.noTok = await run('POST', '', { project_id: 'cl-1' });
      ROUTE20.outsider = await run('POST', 'Bearer tok-out', { project_id: 'cl-1' });
      ROUTE20.get = await run('GET', 'Bearer tok-rep', null);
      ROUTE20.st3 = await run('POST', 'Bearer tok-rep', { project_id: 'cl-3' });
      ROUTE20.st4 = await run('POST', 'Bearer tok-rep', { project_id: 'cl-4' });
      ROUTE20.st5 = await run('POST', 'Bearer tok-rep', { project_id: 'cl-5' });
    } catch (e) { ROUTE20.err = String(e).slice(0, 200); }
    finally { Object.keys(c0).forEach(k => { console[k] = c0[k]; }); globalThis.fetch = f0; e0.forEach(([k, v]) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; }); }
    ROUTE20.logs = logs; ROUTE20.leak = JSON.stringify(['ok', 'notMine', 'noTok', 'outsider', 'get'].map(k => ROUTE20[k] && { b: ROUTE20[k].body, h: ROUTE20[k].headers })).includes(SKEY); } }
{ const R = ROUTE20, s = R.src || {}, a = R.ok || {}, b = a.body || {}, ph = (b.photos || [])[0] || {}, sg = (a.asks || []).find(x => x.u === '/storage/v1/object/sign/photos') || {}, pj = (a.asks || []).find(x => x.u.startsWith('/rest/v1/projects?')) || {};
  ok(s.has && s.esm && !s.cjs && !s.logs && s.name && s.lf && src.includes("'/api/perch-cc'") && !/['"]cc\//.test(src), 'perch 20 (4): Perch reads CompanyCam history through its own route, api/perch-cc.js (an ES module with export default, no module.exports, no console output, no space in the name); Perch itself never names the cc/ copies', s);
  ok(!R.err && a.code === 200 && b.ok === true && b.linked === true && b.expires_in === 600 && (b.photos || []).length === 1 && Object.keys(ph).sort().join() === 'at,by,caption,full,id,thumb' && ph.id === 'ccA' && ph.thumb === 'https://db.example.test/storage/v1/object/sign/photos/cc/ccA-t.jpg?token=sample' && ph.full === 'https://db.example.test/storage/v1/object/sign/photos/cc/ccA.jpg?token=sample' && JSON.stringify(b.missing) === '[{"id":"ccB","at":"2025-04-02T15:00:00Z","caption":"","by":"Sample Person"}]' && a.headers['cache-control'] === 'no-store' && (sg.body || {}).expiresIn === 600 && ((sg.body || {}).paths || []).join() === 'cc/ccA-t.jpg,cc/ccA.jpg,cc/ccB-t.jpg,cc/ccB.jpg' && pj.auth === 'Bearer tok-rep' && pj.apikey === 'made-up-anon-key',
    'perch 20 (4): the route reads the client as the caller (their own sign-in, so the database decides), maps it to its CompanyCam job, and answers ten-minute signed links to cc/<id>-t.jpg and cc/<id>.jpg; a photo with no copy is listed as missing; no location; not cached', { err: R.err, code: a.code, body: b, sign: sg.body, pj: { u: pj.u, auth: pj.auth } });
  ok((R.notMine || {}).code === 404 && !(R.notMine.asks || []).some(x => /companycam_|\/sign\//.test(x.u)) && (R.noTok || {}).code === 401 && !(R.noTok.asks || []).length && (R.outsider || {}).code === 403 && !(R.outsider.asks || []).some(x => /\/rest\/v1\//.test(x.u)) && (R.get || {}).code === 405 && !(R.logs || ['x']).length && R.leak === false,
    'perch 20 (4): a client the caller cannot read gets 404 and nothing of CompanyCam is read; no sign-in 401; not staff 403; only POST; nothing printed, and no key in any answer', { notMine: R.notMine && R.notMine.code, noTok: R.noTok && R.noTok.code, outsider: R.outsider && R.outsider.code, get: R.get && R.get.code, logs: R.logs, leak: R.leak });
  { const t3 = R.st3 || {}, b3 = t3.body || {}, q3 = (t3.asks || []).find(x => /companycam_projects\?address=ilike\./.test(x.u)) || {}, p3 = (t3.asks || []).find(x => x.u.startsWith('/rest/v1/companycam_photos')) || {}, t4 = R.st4 || {}, b4 = t4.body || {}, t5 = R.st5 || {}, b5 = t5.body || {};
    ok(!R.err && t3.code === 200 && b3.linked === true && b3.match === 'street' && (b3.photos || []).length === 1 && /project_id=eq\.ccj3&/.test(p3.u || '') && /address=ilike\.25%20\*&/.test(q3.u || '') && q3.auth === 'Bearer made-up-service-key-for-the-gate-only'
      && t4.code === 200 && b4.linked === false && b4.several === 2 && (b4.photos || ['x']).length === 0 && !(t4.asks || []).some(x => /companycam_photos|\/sign\//.test(x.u))
      && t5.code === 200 && b5.linked === false && b5.several === 0 && !(t5.asks || []).some(x => /companycam_photos|\/sign\//.test(x.u)),
      'perch 20 (4), after the review: for a client with no linked job the route uses the one CompanyCam job at the same street AND town (not the same street in another town, not another house number), says linked: false with several: N when there is more than one (nothing of their photos read), and linked: false when none is in that town', { st3: { code: t3.code, linked: b3.linked, match: b3.match, n: (b3.photos || []).length, q: q3.u, p: p3.u }, st4: { code: t4.code, body: b4 }, st5: { code: t5.code, body: b5 } }); } }

/* ---- 5. Google's map, Map | Satellite, loaded on first use ---- */
await RUN20('map, Google', {}, [FAKE_L], async (pg, o) => {
  const osm = []; pg.on('request', r => { if (/openstreetmap|tile\.|leaflet/i.test(r.url())) osm.push(r.url()); });
  await pg.goto(P20); await READY19(pg); await NAV19(pg, 'map'); o.drawn = await WAITF(pg, () => !!window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 6000);
  const SEG = () => [...document.querySelectorAll('[data-mtype]')].map(b => b.textContent.trim() + ':' + b.getAttribute('aria-pressed')).join('|');
  o.m0 = await EV15(pg, (sg) => ({ opts: Object.assign({}, window.__L.mopts[0] || {}, { center: null }), seg: eval(sg)(), logo: !!document.querySelector('#pmap .gm-style a[href^="https://maps.google.com/maps"]'), tiles: window.__L.tiles.length, pins: window.__L.markers.filter(m => m.o.radius === 9).length }), '(' + SEG.toString() + ')');
  o.sat = await CLK15(pg, '[data-mtype="sat"]'); await pg.waitForTimeout(150);
  o.m1 = await EV15(pg, (sg) => ({ type: window.__L.types.slice(-1)[0], seg: eval(sg)(), kept: localStorage.getItem('perch.maptype') }), '(' + SEG.toString() + ')');
  await pg.reload(); await READY19(pg); await NAV19(pg, 'map'); await WAITF(pg, () => !!window.__L && window.__L.maps === 1, null, 6000);
  o.m2 = await EV15(pg, (sg) => ({ type: (window.__L.mopts[0] || {}).mapTypeId, seg: eval(sg)() }), '(' + SEG.toString() + ')');
  await CLK15(pg, '[data-mtype="map"]'); await pg.waitForTimeout(100); o.m3 = await EV15(pg, () => ({ type: window.__L.types.slice(-1)[0], kept: localStorage.getItem('perch.maptype') }));
  o.osm = osm;
}, PHONE19);
{ const o = LD['map, Google'] || {}, m0 = o.m0 || {}, op = m0.opts || {}, m1 = o.m1 || {}, m2 = o.m2 || {}, m3 = o.m3 || {};
  ok(o.drawn && op.controlSize === 44 && op.mapTypeId === 'roadmap' && op.mapTypeControl === false && m0.logo && m0.tiles === 0 && m0.pins === 2 && (o.osm || ['x']).length === 0 && m0.seg === 'Map:true|Satellite:false',
    'perch 20 (5): the Map is Google\'s map (its own buttons 44px, its logo kept; no open-map tiles or library asked for) with the clients\' pins as before, and Map | Satellite above it', { m0, osm: o.osm });
  ok(o.sat && m1.type === 'hybrid' && m1.seg === 'Map:false|Satellite:true' && m1.kept === 'sat' && m2.type === 'hybrid' && m2.seg === 'Map:false|Satellite:true' && m3.type === 'roadmap' && m3.kept === 'map', 'perch 20 (5): Satellite shows Google\'s satellite with the names over it (hybrid) and is kept on this device for next time; Map goes back', { m1, m2, m3 }); }

await RUN20('map, loaded on first use', {}, [FETCH16], async (pg, o) => {
  const js = []; await pg.route(/maps\.googleapis\.com\/maps\/api\/js/, r => { js.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/javascript', body: '(' + FAKE_L.toString() + ')(); window.__perchG && window.__perchG();' }); });
  await pg.goto(P20); await READY19(pg); await pg.waitForTimeout(1500);
  o.before = { js: js.length, g: await EV15(pg, () => typeof window.google) };
  await NAV19(pg, 'map'); o.drawn = await WAITF(pg, () => !!window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 8000);
  o.after = js.slice();
  await NAV19(pg, 'home'); await pg.waitForTimeout(300); await NAV19(pg, 'map'); await WAITF(pg, () => !!document.getElementById('pmap') && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 6000);
  o.again = { js: js.length, maps: await EV15(pg, () => window.__L.maps) };
  await pg.goto(P20 + '?again=1'); await READY19(pg); await pg.waitForTimeout(600); const j0 = js.length;
  o.form = await NJOPEN16(pg); for (let i = 0; i < 25 && js.length === j0; i++) await pg.waitForTimeout(100); o.byForm = js.length - j0;
}, PHONE19);
{ const o = LD['map, loaded on first use'] || {}, b = o.before || {}, a = o.after || [];
  ok(b.js === 0 && b.g === 'undefined' && o.drawn && a.length === 1 && /[?&]key=test-key/.test(a[0]) && /[?&]libraries=places/.test(a[0]) && /[?&]callback=__perchG/.test(a[0]) && /[?&]loading=async/.test(a[0]) && (o.again || {}).js === 1 && (o.again || {}).maps === 1 && o.form && o.byForm === 1,
    'perch 20 (5): Google\'s map script is not loaded at start; it loads once (the key from /api/config) when the Map is first opened, one map serves every visit to the Map, and the New job form starts it too (for the suggestions)', { before: b, after: a, again: o.again, byForm: o.byForm }); }

/* the New job address: Google's suggestions as one types */
const ACST20 = () => { const b = document.getElementById('njAc'), a = document.getElementById('njAddr'); if (!a) return null; const ar = a.getBoundingClientRect(), rows = b ? [...b.querySelectorAll('.acrow')] : [];
  return { list: !!b, rows: rows.map(r => r.innerText.replace(/\s+/g, ' ').trim()), h: rows.map(r => Math.round(r.getBoundingClientRect().height)), fs: rows.map(r => getComputedStyle(r).fontSize), below: b ? Math.round(b.getBoundingClientRect().top - ar.bottom) : null, by: b ? ((b.querySelector('.acby') || {}).textContent || '') : '',
    attrs: ['autocomplete', 'autocorrect', 'spellcheck', 'autocapitalize', 'role', 'aria-controls'].map(k => k + '=' + a.getAttribute(k)).join(' '), afs: getComputedStyle(a).fontSize, value: a.value, where: ((document.getElementById('njWhere') || {}).textContent || '') }; };
await RUN20('address suggestions', {}, [FAKE_L, FETCH16], async (pg, o) => {
  await pg.goto(P20); await READY19(pg);
  o.open = await NJOPEN16(pg); await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick]'), null, 5000); o.a0 = await EV15(pg, ACST20);
  await pg.fill('#njName', 'Test Gumdrop').catch(() => {}); await pg.fill('#njPhone', '937-555-0142').catch(() => {});
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sam', { delay: 40 }).catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#njAc .acrow').length > 0, null, 4000); await pg.waitForTimeout(150);
  o.a1 = await EV15(pg, ACST20); o.asks = await EV15(pg, () => window.__L.gasks.slice());
  await CLK15(pg, '#njAc .acrow >> nth=0'); await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '21 Sample St, Testville, OH 45999', null, 4000); await pg.waitForTimeout(150);
  o.a2 = await EV15(pg, ACST20); o.fields = await EV15(pg, () => window.__L.gfields.slice()); o.pgeo = await LS19(pg, 'pgeo:21 Sample St, Testville, OH 45999');
  /* a pick ends the session: typing again starts a new one; so does leaving the form */
  const n1 = (o.asks || []).length || 0; await pg.fill('#njAddr', '').catch(() => {}); await pg.type('#njAddr', '9 Te', { delay: 40 }).catch(() => {}); await WAITF(pg, (n) => window.__L.gasks.length > n, n1, 4000); await pg.waitForTimeout(300);
  o.k2 = await EV15(pg, (n) => window.__L.gasks.slice(n), n1); const n2 = n1 + ((Array.isArray(o.k2) ? o.k2 : []).length);
  o.back = await CLK15(pg, '#njBack'); await WAITF(pg, () => !!document.getElementById('njOpen'), null, 3000); await CLK15(pg, '#njOpen'); o.open2 = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000);
  await pg.fill('#njName', 'Test Gumdrop').catch(() => {}); await pg.fill('#njPhone', '937-555-0142').catch(() => {});
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sa', { delay: 40 }).catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#njAc .acrow').length > 0, null, 4000); await pg.waitForTimeout(150);
  o.k3 = await EV15(pg, (n) => window.__L.gasks.slice(n), n2);
  await CLK15(pg, '#njAc .acrow >> nth=0'); await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '21 Sample St, Testville, OH 45999', null, 4000);
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njMake'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); await pg.waitForTimeout(300);
  o.row = await EV15(pg, PROJINS16);
  o.google = await EV15(pg, () => JSON.stringify({ g: window.__L.gasks, fl: window.__L.gfields, f: (window.__fwdAsk || []).map(x => x.s), r: window.__geoAsk || [] }));
}, PHONE19);
{ const o = LD['address suggestions'] || {}, a0 = o.a0 || {}, a1 = o.a1 || {}, a2 = o.a2 || {}, asks = Array.isArray(o.asks) ? o.asks : [], k1 = asks[asks.length - 1] || {}, rows = Array.isArray(o.row) ? o.row : [], r = rows[0] || {}, k2 = Array.isArray(o.k2) ? o.k2 : [], k3 = Array.isArray(o.k3) ? o.k3 : [];
  let ck = {}; try { ck = JSON.parse(r.checklist || '{}') || {}; } catch (e) {}
  let pgv = null; try { pgv = JSON.parse(o.pgeo || 'null'); } catch (e) {}
  ok(o.open && a0.attrs === 'autocomplete=off autocorrect=off spellcheck=false autocapitalize=words role=combobox aria-controls=njAc' && a0.afs === '16px' && a1.list && a1.rows.length === 2 && /^21 Sample St/.test(a1.rows[0]) && a1.h.every(h => h >= 44) && a1.fs.every(f => f === '16px') && a1.below >= 0 && a1.by === 'Google Maps',
    'perch 20 (5): the New job address suggests addresses as one types (Google Places): 16px text, rows 44px or taller, under the field, marked Google Maps; the field has autocorrect and spellcheck off and capitalises words', { a0, a1 });
  ok(asks.length >= 1 && k1.input === '21 Sam' && (k1.types || []).join() === 'street_address,premise,subpremise,route' && (k1.region || []).join() === 'us' && !!k1.bias && k1.bias.radius === 10000 && Math.abs(k1.bias.center.lat - 39.8876) < 1e-6 && Math.abs(k1.bias.center.lng + 84.1994) < 1e-6 && asks.every(x => x.tok === asks[0].tok && x.tok != null),
    'perch 20 (5): the suggestions are addresses only, in the US, near the phone (10 km), one session token for the form', asks);
  ok(JSON.stringify(o.fields) === '[["formattedAddress","addressComponents","location"]]' && a2.value === '21 Sample St, Testville, OH 45999' && !a2.list && a2.where === 'Check the address, then start the job.' && !!pgv && pgv.lat === 39.95 && pgv.lng === -84.3 && pgv.place_id === 'test-place-1',
    'perch 20 (5): a pick asks Google for three fields only (formatted address, its parts, its point), fills the field and asks the person to check it; Google\'s point is kept on this device only', { fields: o.fields, a2, pgeo: pgv });
  ok(rows.length === 1 && r.street === '21 Sample Street' && r.city === 'Testville' && r.state === 'OH' && r.zip === '45999' && r.address === '21 Sample St, Testville, OH 45999' && !('geo' in ck) && !/39\.95|-84\.3\b/.test(JSON.stringify(r)), 'perch 20 (5): the job is saved with the picked address split into street, town, state and zip, and no Google point is written to the database (the phone was not at that address)', { r, ck });
  const t1 = (asks[0] || {}).tok, t2 = (k2[0] || {}).tok;
  ok(k2.length >= 1 && k2.every(x => x.tok != null && x.tok === t2 && x.tok !== t1) && o.back && o.open2 && k3.length >= 1 && k3.every(x => x.tok != null && x.tok !== t1 && x.tok !== t2) && /Gumdrop/.test(JSON.stringify(r)) && !/Gumdrop|555|%40|@/.test(o.google || 'x'),
    'perch 20 (5): a pick ends the suggestions\' session (typing again starts a new token) and so does leaving the form; the name and phone typed in the form never go to Google', { t1, k2, k3, back: o.back, open2: o.open2, google: (o.google || '').slice(0, 400) }); }
/* at a computer with no location given: the suggestions lean on Dayton (50 km), and the keyboard picks one */
await RUN20('address suggestions, computer', {}, [FAKE_L, FETCH16], async (pg, o, c) => {
  await c.clearPermissions(); await pg.goto(P20); await READY19(pg);
  o.open = await NJOPEN16(pg, true); await pg.waitForTimeout(400);
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sam', { delay: 40 }).catch(() => {}); o.list = await WAITF(pg, () => document.querySelectorAll('#njAc .acrow').length > 0, null, 4000);
  o.ask = await EV15(pg, () => window.__L.gasks.slice(-1)[0] || null);
  await pg.keyboard.press('ArrowDown'); await pg.waitForTimeout(80); o.sel = await EV15(pg, () => [...document.querySelectorAll('#njAc .acrow')].map(b => b.getAttribute('aria-selected')).join() + ' ' + document.getElementById('njAddr').getAttribute('aria-activedescendant'));
  await pg.keyboard.press('Enter'); o.filled = await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '21 Sample St, Testville, OH 45999', null, 4000);
}, { vp: DESK });
{ const o = LD['address suggestions, computer'] || {}, k = o.ask || {};
  ok(o.open && o.list && !!k.bias && k.bias.radius === 50000 && Math.abs(k.bias.center.lat - 39.7589) < 1e-6 && Math.abs(k.bias.center.lng + 84.1916) < 1e-6 && o.sel === 'true,false njAc0' && o.filled, 'perch 20 (5): with no location the suggestions lean on Dayton (50 km); at a computer the arrow keys and Enter pick one', { ask: k, sel: o.sel, filled: o.filled }); }
await RUN20('address suggestions refused', { __acFail: true }, [FAKE_L, FETCH16], async (pg, o) => {
  await pg.goto(P20); await READY19(pg); o.open = await NJOPEN16(pg); await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick]'), null, 5000);
  await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '9 Typed Ave, Sampletown, OH 45998', { delay: 15 }).catch(() => {}); await pg.waitForTimeout(800);
  o.a = await EV15(pg, ACST20); o.asks = await EV15(pg, () => window.__L.gasks.length);
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njMake'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); o.row = await EV15(pg, PROJINS16);
}, PHONE19);
{ const o = LD['address suggestions refused'] || {}, a = o.a || {}, r = (Array.isArray(o.row) ? o.row : [])[0] || {};
  ok(o.open && o.asks >= 1 && !a.list && a.value === '9 Typed Ave, Sampletown, OH 45998' && r.street === '9 Typed Ave' && r.city === 'Sampletown' && r.state === 'OH' && r.zip === '45998', 'perch 20 (5): when Google refuses the suggestions the field is plain typing: no list, and the typed address is split and saved', { a, asks: o.asks, r }); }

/* "New job here": the nearest addresses to pick, the phone's own point stays the pin */
const AC20 = (n) => [{ long_name: String(n), short_name: String(n), types: ['street_number'] }, { long_name: 'Sample Street', short_name: 'Sample St', types: ['route'] }, { long_name: 'Testville', short_name: 'Testville', types: ['locality', 'political'] }, { long_name: 'Ohio', short_name: 'OH', types: ['administrative_area_level_1', 'political'] }, { long_name: 'United States', short_name: 'US', types: ['country', 'political'] }, { long_name: '45999', short_name: '45999', types: ['postal_code'] }];
const REV20 = [[25, 39.8880, -84.1990, 'street_address'], [21, 39.8876, -84.1994, 'street_address'], [30, 39.8900, -84.1960, 'premise'], [21, 39.8876, -84.1994, 'street_address'], [40, 39.8950, -84.1900, 'street_address']].map(([n, la, lo, t]) => ({ types: [t], formatted_address: n + ' Sample St, Testville, OH 45999, USA', geometry: { location: { lat: la, lng: lo } }, address_components: AC20(n) }));
await RUN20('nearest addresses', { __revAns: REV20 }, [FETCH16], async (pg, o) => {
  await pg.goto(P20); await READY19(pg); o.open = await NJOPEN16(pg); await WAITF(pg, () => document.querySelectorAll('#njPicks [data-njpick]').length > 0, null, 5000); await pg.waitForTimeout(300);
  const PK = () => ({ picks: [...document.querySelectorAll('#njPicks [data-njpick]')].map(b => b.textContent.trim()), pressed: [...document.querySelectorAll('#njPicks [data-njpick]')].map(b => b.getAttribute('aria-pressed')).join(), value: document.getElementById('njAddr').value, where: document.getElementById('njWhere').textContent, head: ((document.querySelector('#njPicks .njpicks b') || {}).textContent || ''), h: [...document.querySelectorAll('#njPicks [data-njpick]')].map(b => Math.round(b.getBoundingClientRect().height)), focus: document.activeElement ? document.activeElement.getAttribute('data-njpick') : null });
  o.p0 = await EV15(pg, PK); await CLK15(pg, '#njPicks [data-njpick="1"]'); await pg.waitForTimeout(200); o.p1 = await EV15(pg, PK);
  await CLK15(pg, '#njSrc [data-src="Door knock"]'); await CLK15(pg, '#njMake'); await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'projects'), null, 6000); o.row = await EV15(pg, PROJINS16);
}, PHONE19);
{ const o = LD['nearest addresses'] || {}, p0 = o.p0 || {}, p1 = o.p1 || {}, r = (Array.isArray(o.row) ? o.row : [])[0] || {}; let ck = {}; try { ck = JSON.parse(r.checklist || '{}') || {}; } catch (e) {}
  ok(o.open && (p0.picks || []).join('|') === '21 Sample St, Testville, OH 45999|25 Sample St, Testville, OH 45999|30 Sample St, Testville, OH 45999' && p0.value === '' && p0.where === 'Pick the address you are at, or type it.' && p0.head === 'Addresses near you' && (p0.h || []).every(h => h >= 44),
    'perch 20 (5): New job here offers the three nearest addresses to pick (nearest first, each once), and fills nothing in by itself', p0);
  ok(p1.value === '25 Sample St, Testville, OH 45999' && p1.where === 'Address from where you are.' && p1.pressed === 'false,true,false' && p1.focus === '1' && r.street === '25 Sample Street' && !!ck.geo && ck.geo.lat === 39.8876 && ck.geo.lon === -84.1994 && !/39\.888\b|39\.89\b/.test(JSON.stringify(r)), 'perch 20 (5): a picked address fills the field (the picked button keeps the focus), and the job\'s pin is the phone\'s own point (not Google\'s point for the address)', { p1, r, geo: ck.geo }); }

/* the map's points: Google's, kept on this device for 30 days ("pgeo:"); the Cardinal app's "geo:" never read; nothing
   written to the database */
const OLDPGEO20 = () => { try { localStorage.setItem('pgeo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.6, lng: -84.1, place_id: 'old', at: Date.now() - 31 * 864e5 })); localStorage.setItem('geo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lon: -84.171 })); localStorage.setItem('geo:7 Gum St, Dayton, OH', JSON.stringify({ lat: 39.79, lon: -84.22 })); } catch (e) {} };
const GETSPY20 = () => { const gi = Storage.prototype.getItem; window.__gi20 = []; Storage.prototype.getItem = function (k) { window.__gi20.push(String(k)); return gi.call(this, k); }; };
await RUN20('map points on this device', { __geoFwd: { '1 Alder Way, Dayton, OH': [39.705, -84.175], '7 Gum St, Dayton, OH': [39.78, -84.21] } }, [FAKE_L, FETCH16, OLDPGEO20, GETSPY20], async (pg, o) => {
  await pg.goto(P20); await READY19(pg); await NAV19(pg, 'map');
  o.done = await WAITF(pg, () => (document.getElementById('mapcount') || {}).textContent === '4 of 5' && !/Finding/.test((document.getElementById('mapnote') || {}).textContent || ''), null, 9000);
  o.s = await EV15(pg, () => { const g = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return 'bad'; } }, a = g('pgeo:1 Alder Way, Dayton, OH'), b = g('pgeo:7 Gum St, Dayton, OH'), f = window.__fwdAsk || [];
    return { alder: a, gum: b, fresh: !!a && Date.now() - a.at < 60000, geoReads: window.__gi20.filter(k => /^geo:/.test(k)), fwd: f.map(x => decodeURIComponent((/[?&]address=([^&]*)/.exec(x.s) || [])[1] || '')), gaps: f.map((x, i) => i ? x.t - f[i - 1].t : 999).slice(1), dbw: window.__calls.updates.length + window.__calls.inserts.length, pins: window.__L.markers.filter(m => m.o.radius === 9).map(m => m.ll.join(',')).sort(), note: (document.getElementById('mapnote') || {}).textContent }; });
}, PHONE19);
{ const o = LD['map points on this device'] || {}, s = o.s || {}, f = s.fwd || [];
  ok(o.done && !!s.alder && s.alder.lat === 39.705 && s.alder.lng === -84.175 && s.alder.place_id === 'test-fwd' && s.fresh && !!s.gum && s.gum.lat === 39.78 && (s.pins || []).includes('39.705,-84.175') && !(s.pins || []).includes('39.6,-84.1') && f.includes('1 Alder Way, Dayton, OH') && f.includes('7 Gum St, Dayton, OH') && !f.some(x => /Birch|Cedar/.test(x)),
    'perch 20 (5): a client\'s map point is Google\'s, kept on this device ("pgeo:", with its place id and when); one older than 30 days counts as missing, is looked up again and replaced; a fresh one is not asked for again', s);
  ok(Array.isArray(s.geoReads) && s.geoReads.length === 0 && !(s.pins || []).includes('39.701,-84.171') && s.dbw === 0 && (s.gaps || []).every(x => x >= 300), 'perch 20 (5): the Cardinal app\'s own "geo:" points are never read, no Google point is written to the database, and the lookups go a few a second at most', { geoReads: s.geoReads, dbw: s.dbw, gaps: s.gaps }); }

/* finished roofs: the Census point is drawn as approximate (a soft blue halo); Google's point for the address (on this device)
   is drawn instead when there is one, and looked up a few a second */
const PASTPG20 = () => { try { localStorage.setItem('pgeo:12 Sample Ave, Dayton, OH 45400', JSON.stringify({ lat: 39.7605, lng: -84.1905, place_id: 'test', at: Date.now() })); } catch (e) {} };
const PST20 = () => { const ms = window.__L.markers, hs = ms.filter(m => m.o.radius === 16 && m.o.fillColor === '#0967D2' && m.o.interactive === false), sw = document.querySelector('#mapleg .apxleg i');
  return { edge: hs.map(m => [m.o.color, m.o.weight, m.o.strokeOpacity].join(' ')).filter((x, i, a) => a.indexOf(x) === i), rings: ms.filter(m => m.o.radius === 18 && /^#fff(fff)?$/i.test(m.o.color || '') && m.o.weight >= 2 && m.o.strokeOpacity === 1 && m.o.fillOpacity === 0 && m.o.interactive === false).map(m => m.ll.join(',')).sort(), swatch: sw ? getComputedStyle(sw).boxShadow : '',
    halos: hs.map(m => m.ll.join(',')).sort(), dots: ms.filter(m => m.o.radius === 9).map(m => m.ll.join(',')).sort(), leg: ((document.querySelector('#mapleg .apxleg') || {}).textContent || ''), count: (document.getElementById('mapcount') || {}).textContent, title: (ms.find(m => m.o.radius === 16) || { o: {} }).o.title, fwd: (window.__fwdAsk || []).map(x => x.t) }; };
for (const [k, ex, fl] of [['Census', [], {}], ['Google here', [PASTPG20], {}], ['looked up', [FETCH16], { __geoFwd: { '30 Sample Ave, Dayton, OH 45400': [39.7712, -84.1812] } }]]) {
  await RUN20('finished roofs, ' + k, fl, [FAKE_L].concat(ex), async (pg, o) => {
    await pg.goto(P20); await READY19(pg); await NAV19(pg, 'map'); await WAITF(pg, () => !!window.__L && window.__L.maps === 1, null, 6000);
    await CLK15(pg, '[data-mshow="done"]'); o.six = await WAITF(pg, () => (document.getElementById('mapcount') || {}).textContent === '6 of 7', null, 6000);
    if (k === 'looked up') await WAITF(pg, () => window.__L.markers.some(m => m.o.radius === 9 && m.ll[0] === 39.7712) && (window.__fwdAsk || []).length >= 6, null, 9000);
    await pg.waitForTimeout(300); o.s = await EV15(pg, PST20);
  }, PHONE19);
}
{ const c = LD['finished roofs, Census'] || {}, cs = c.s || {}, g = LD['finished roofs, Google here'] || {}, gs = g.s || {}, l = LD['finished roofs, looked up'] || {}, ls = l.s || {}, fw = ls.fwd || [];
  ok(c.six && (cs.halos || []).length === 6 && (cs.halos || []).join() === (cs.dots || []).join() && cs.leg === 'Blue halo: place is approximate' && cs.title === 'Approximate place', 'perch 20 (5): a finished roof placed only by its Census point is drawn as approximate: a soft blue halo under its pin, and the legend says so', cs);
  ok(g.six && (gs.halos || []).length === 5 && (gs.dots || []).includes('39.7605,-84.1905') && !(gs.dots || []).includes('39.76,-84.19') && !(gs.halos || []).includes('39.7605,-84.1905'), 'perch 20 (5): a finished roof whose address has Google\'s point on this device is drawn there, with no halo', gs);
  ok(l.six && (ls.dots || []).includes('39.7712,-84.1812') && !(ls.dots || []).includes('39.77,-84.18') && (ls.halos || []).length === 5 && fw.length >= 6 && fw.length <= 40 && fw.slice(1).every((t, i) => t - fw[i] >= 300), 'perch 20 (5): the approximate roofs are looked up with Google a few a second (40 at most at a time) and move to Google\'s point, losing their halo', { dots: ls.dots, halos: ls.halos, asks: fw.length });
  const lum = (h) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }, cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  ok(c.six && JSON.stringify(cs.edge) === '["#0967D2 2 1"]' && (cs.rings || []).join() === (cs.halos || []).join() && (gs.rings || []).join() === (gs.halos || []).join() && (ls.rings || []).join() === (ls.halos || []).join() && /rgb\(9, 103, 210\) 0px 0px 0px 2px inset/.test(cs.swatch || '') && cr('#0967D2', '#ffffff') >= 3,
    'perch 20 (5), after the review: the approximate halo has a solid 2px blue edge (#0967D2, ' + cr('#0967D2', '#ffffff').toFixed(1) + ':1 on white) with a white ring outside it, so it shows 3:1 or better on the map and the satellite; the ring goes with the halo when Google\'s point is found; the legend\'s swatch has the same 2px blue edge', { edge: cs.edge, rings: (cs.rings || []).length, halos: (cs.halos || []).length, after: [(ls.rings || []).length, (ls.halos || []).length], swatch: cs.swatch }); }

/* ---- 6. Move to bin ---- */
await RUN20('bin, before the SQL', IMG20, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(400);
  o.probe = await EV15(pg, () => window.__calls.selects.filter(s => s.table === 'project_photos' && /binned_/.test(s.cols || '')).map(s => s.cols));
  o.tiles = await EV15(pg, () => document.querySelectorAll('#gal .ph[data-ph]').length);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]'); await pg.waitForTimeout(150); o.sel = await EV15(pg, SELST20); await CLK15(pg, '#selX');
  await VOPEN20(pg, 'p1'); await MORE20(pg); o.fix = await EV15(pg, FIX20); await CLK15(pg, '#vPanel [data-fx="close"]'); await CLK15(pg, '#vClose'); await pg.waitForTimeout(200);
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
  o.menu = await EV15(pg, () => [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'));
}, PHONE19);
{ const o = LD['bin, before the SQL'] || {};
  ok(o.open && JSON.stringify(o.probe) === '["id,shot_key,binned_at"]' && o.tiles >= 3 && /selShare/.test((o.sel || {}).acts || '') && !/selBin/.test((o.sel || {}).acts || 'selBin') && /^cap\|tag$/.test((o.fix || {}).rows || '') && o.menu === ROWS19,
    'perch 20 (6): before the bin\'s SQL has run, Perch asks once whether the bin is there, sees the column is missing, and shows no bin anywhere (no Move to bin, no Bin page); the photos load as before', { probe: o.probe, tiles: o.tiles, sel: o.sel, fix: o.fix, menu: o.menu }); }

await RUN20('bin, the taker', { __bin20: true, __keep20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(300);
  o.t0 = await EV15(pg, () => ({ total: window.Perch.state.total, meta: (window.Perch.state.meta.a1 || {}).n }));
  await VOPEN20(pg, 'p1'); await MORE20(pg); o.fix = await EV15(pg, FIX20);
  o.bin = await CLK15(pg, '#vPanel [data-fx="bin"]'); await WAITF(pg, () => !document.getElementById('viewer'), null, 4000); await pg.waitForTimeout(250);
  o.upd = await EV15(pg, UPD20); o.toast = await TOAST20(pg);
  o.t1 = await EV15(pg, () => ({ total: window.Perch.state.total, meta: (window.Perch.state.meta.a1 || {}).n, gone: !document.querySelector('#gal .ph[data-ph="p1"]'), inList: window.Perch.state.photos.some(x => x.id === 'p1') }));
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p2"]'); await CLK15(pg, '#gal .ph[data-ph="p3"]'); o.bb = await CLK15(pg, '#selBin'); await WAITF(pg, () => !document.getElementById('selbar'), null, 4000); await pg.waitForTimeout(250);
  o.t2 = await EV15(pg, () => ({ total: window.Perch.state.total, left: ['p2', 'p3'].filter(id => !!document.querySelector('#gal .ph[data-ph="' + id + '"]')) }));
  await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length > 0, null, 6000);
  o.rec = await EV15(pg, () => ['p1', 'p2', 'p3'].filter(id => !!document.querySelector('#rec [data-rec="' + id + '"]')));
  o.nav = await NAV19(pg, 'bin'); await WAITF(pg, () => document.querySelectorAll('.binrow').length >= 3, null, 6000);
  o.page = await EV15(pg, () => ({ h1: ((document.querySelector('.top h1') || {}).textContent || ''), ids: [...document.querySelectorAll('.binrow')].map(r => r.getAttribute('data-binph')).sort().join(), text: ((document.querySelector('.binrow') || {}).innerText || '').replace(/\s+/g, ' '), note: ((document.querySelector('.binnote') || {}).textContent || ''), restore: [...document.querySelectorAll('.binrow [data-restore]')].map(b => Math.round(b.getBoundingClientRect().height)) }));
  await CLK15(pg, '[data-restore="p1"]'); await WAITF(pg, () => !document.querySelector('.binrow[data-binph="p1"]'), null, 4000); await pg.waitForTimeout(200);
  o.upd2 = await EV15(pg, UPD20); o.toast2 = await TOAST20(pg);
  await OPEN19(pg, 'a1'); await GALN20(pg); o.back = await EV15(pg, () => ({ p1: !!document.querySelector('#gal .ph[data-ph="p1"]'), p2: !!document.querySelector('#gal .ph[data-ph="p2"]') }));
}, PHONE19);
{ const o = LD['bin, the taker'] || {}, up = o.upd || [], u0 = up[0] || {}, p0 = u0.patch || {}, t0 = o.t0 || {}, t1 = o.t1 || {}, up2 = o.upd2 || [], last = (up2[up2.length - 1] || {}).patch || {};
  ok(o.open && /\|bin$/.test((o.fix || {}).rows || '') && o.bin && up.length === 1 && Object.keys(p0).sort().join() === 'binned_at,binned_by' && p0.binned_by === 'rep@cardinal.test' && !isNaN(Date.parse(p0.binned_at)) && JSON.stringify(u0.filters) === '[["id","p1"]]' && t1.gone && !t1.inList && t1.total === t0.total - 1 && t1.meta === t0.meta - 1 && /Moved to the bin/.test(o.toast || ''),
    'perch 20 (6): the person who took a photo can Move to bin from the viewer\'s menu: binned_at and binned_by are saved, and the photo is gone at once (the photos, the count)', { fix: o.fix, upd: up, t0, t1, toast: o.toast });
  ok(o.bb && (o.t2 || {}).left && o.t2.left.length === 0 && (o.t2 || {}).total === t0.total - 3 && Array.isArray(o.rec) && o.rec.length === 0, 'perch 20 (6): Move to bin from the selection bar bins every picked photo; binned photos are gone from Recents too', { t2: o.t2, rec: o.rec });
  ok(o.nav && (o.page || {}).h1 === 'Bin' && (o.page || {}).ids === 'p1,p2,p3' && /Binned by .+ · /.test((o.page || {}).text || '') && /Restore/.test((o.page || {}).text || '') && /^Your photos in the bin, for 30 days/.test((o.page || {}).note || '') && ((o.page || {}).restore || []).every(h => h >= 44),
    'perch 20 (6): the Bin page lists them with who binned each and when, and Restore (44px)', o.page);
  ok(last.binned_at === null && last.binned_by === null && Object.keys(last).length === 2 && /^Restored/.test(o.toast2 || '') && (o.back || {}).p1 === true && (o.back || {}).p2 === false, 'perch 20 (6): Restore clears the bin columns and the photo is back with its client (the others stay binned)', { last, toast: o.toast2, back: o.back }); }

await RUN20('bin, who may', { __bin20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'c3'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000); await pg.waitForTimeout(300);
  await VOPEN20(pg, 'c0'); await MORE20(pg); o.rep = await EV15(pg, FIX20); await CLK15(pg, '#vPanel [data-fx="close"]'); await CLK15(pg, '#vClose'); await pg.waitForTimeout(150);
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="c0"]'); await pg.waitForTimeout(150); o.repSel = await EV15(pg, SELST20); await CLK15(pg, '#selX');
  o.open2 = await OPEN19(pg, 'c3', 'wide'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="c0"]'), null, 6000); await pg.waitForTimeout(300);
  await VOPEN20(pg, 'c0'); await MORE20(pg); o.adm = await EV15(pg, FIX20);
  o.bin = await CLK15(pg, '#vPanel [data-fx="bin"]'); await WAITF(pg, () => !document.getElementById('viewer'), null, 4000); await pg.waitForTimeout(200);
  o.upd = await EV15(pg, UPD20); o.gone = await EV15(pg, () => !document.querySelector('#gal .ph[data-ph="c0"]'));
}, PHONE19);
{ const o = LD['bin, who may'] || {}, up = o.upd || [];
  ok(o.open && /^cap\|tag$/.test((o.rep || {}).rows || '') && (o.repSel || {}).n === '1 selected' && !/selBin|selOrig/.test((o.repSel || {}).acts || 'selBin') && /\|bin$/.test((o.adm || {}).rows || '') && o.bin && up.length === 1 && (up[0].patch || {}).binned_by === 'theo@cardinalrenovations.net' && o.gone,
    'perch 20 (6): only the person who took a photo, or Theo and Joan, may bin it: a rep gets no Move to bin on a photo the crew took; Theo does, and it goes', { rep: o.rep, repSel: o.repSel, adm: o.adm, upd: up }); }

for (const [who, q] of [['a rep', ''], ['the office', 'wide']]) {
  await RUN20('bin page, ' + who, { __bin20: true, __bin20old: true }, [], async (pg, o) => {
    await pg.goto(P20 + (q ? '?' + q : '')); o.ready = await READY19(pg); await pg.waitForTimeout(300); o.nav = await NAV19(pg, 'bin');
    await WAITF(pg, () => document.querySelectorAll('.binrow').length > 0, null, 6000); await pg.waitForTimeout(200);
    o.page = await EV15(pg, () => ({ ids: [...document.querySelectorAll('.binrow')].map(r => r.getAttribute('data-binph')).sort().join(), note: ((document.querySelector('.binnote') || {}).textContent || ''), rows: [...document.querySelectorAll('.binrow')].map(r => r.innerText.replace(/\s+/g, ' ').trim()) }));
  }, PHONE19);
}
{ const r = LD['bin page, a rep'] || {}, a = LD['bin page, the office'] || {};
  ok(r.nav && (r.page || {}).ids === 'bn1' && /^Your photos in the bin/.test((r.page || {}).note || '') && a.nav && (a.page || {}).ids === 'bn1,bn2' && /^Photos anyone moved to the bin/.test((a.page || {}).note || '') && ((a.page || {}).rows || []).every(t => /Binned by .+ · .+ago|Binned by .+ · /.test(t) && /Restore/.test(t)),
    'perch 20 (6): the Bin page shows a rep their own binned photos and Theo and Joan everyone\'s, each with who binned it and Restore; a photo binned more than 30 days ago is not listed', { rep: r.page, office: a.page }); }

await RUN20('bin, kept out of every view', { __bin20: true, __bin20old: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg); await pg.waitForTimeout(400);
  o.a1 = await EV15(pg, () => ({ total: window.Perch.state.total, list: window.Perch.state.photos.filter(x => /^bn/.test(x.id)).length, meta: (window.Perch.state.meta.a1 || {}).n }));
  await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length > 0, null, 6000);
  o.rec = await EV15(pg, () => [...document.querySelectorAll('[data-rec]')].map(t => t.getAttribute('data-rec')).filter(id => /^bn/.test(id)).concat((window.Perch.state.recents || []).reduce((a, g) => a.concat(g.rows), []).map(x => x.id).filter(id => /^bn/.test(id))));
}, PHONE19);
{ const o = LD['bin, kept out of every view'] || {}, a = o.a1 || {};
  ok(o.open && a.total === 130 && a.list === 0 && a.meta === 130 && Array.isArray(o.rec) && o.rec.length === 0, 'perch 20 (6): a binned photo is in no view: not in the client\'s photos or their count, not in Recents', { a1: a, rec: o.rec }); }

/* after the review: two fast taps on Move to bin (the bar, or the viewer's menu) bin the photos once: one write each,
   the count down once */
await RUN20('bin, two fast taps', { __bin20: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); await GALN20(pg);
  o.n0 = await EV15(pg, () => ({ meta: window.Perch.state.meta.a1.n, total: window.Perch.state.total }));
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p4"]'); await CLK15(pg, '#gal .ph[data-ph="p5"]');
  o.tap = await EV15(pg, () => { const b = document.getElementById('selBin'); if (!b) return false; b.click(); b.click(); return true; }); await pg.waitForTimeout(1500);
  o.n1 = await EV15(pg, () => ({ meta: window.Perch.state.meta.a1.n, total: window.Perch.state.total })); o.u1 = ((await EV15(pg, UPD20)) || []).length;
  await VOPEN20(pg, 'p6'); await MORE20(pg);
  o.vtap = await EV15(pg, () => { const b = document.querySelector('#vPanel [data-fx="bin"]'); if (!b) return false; b.click(); b.click(); return true; }); await pg.waitForTimeout(1500);
  o.n2 = await EV15(pg, () => ({ meta: window.Perch.state.meta.a1.n, total: window.Perch.state.total })); o.u2 = ((await EV15(pg, UPD20)) || []).length;
}, PHONE19);
{ const o = LD['bin, two fast taps'] || {}, n0 = o.n0 || {}, n1 = o.n1 || {}, n2 = o.n2 || {};
  ok(o.open && o.tap && n0.meta - n1.meta === 2 && n0.total - n1.total === 2 && o.u1 === 2 && o.vtap && n1.meta - n2.meta === 1 && n1.total - n2.total === 1 && o.u2 === 3,
    'perch 20 (6), after the review: two fast taps on Move to bin (on the bar, and in the viewer\'s menu) bin each photo once: one write a photo, the counts down once', { n0, n1, n2, u1: o.u1, u2: o.u2 }); }

/* after the review: one failed or slow look for the bin must not turn the bin off for the visit. The look is asked again
   (here every 1.2 s), and when it answers the counts, Recents and the open client are read again with binned photos left
   out; a device that has seen the bin keeps leaving them out while the look keeps failing */
const PROBE20 = () => { const c = window.PERCH_TEST_CLIENT, f0 = c.from; window.__probes = 0;
  c.from = (name) => { const q = f0(name); if (name !== 'project_photos') return q; const s0 = q.select;
    q.select = (cols, op) => { const r = s0(cols, op); if (cols !== 'id,shot_key,binned_at') return r; const n = ++window.__probes, t0 = q.then, m = window.__probeMode;
      if ((m === 'e503' && n === 1) || m === 'e503all') q.then = (res) => Promise.resolve({ data: null, error: { code: '', message: 'Service Unavailable', details: null, hint: null }, status: 503 }).then(res);
      else if (m === 'slow' && n === 1) q.then = (res) => new Promise(z => setTimeout(z, window.__probeMs || 5000)).then(() => t0.call(q, res));
      return r; }; return q; }; };
const BINSEEN20 = () => { try { localStorage.setItem('perch.bin', '1'); } catch (e) {} };
const BINST20 = () => ({ meta: (window.Perch.state.meta.a1 || {}).n, total: window.Perch.state.total, list: window.Perch.state.photos.filter(x => /^bn/.test(x.id)).length, probes: window.__probes, kept: localStorage.getItem('perch.bin') });
for (const [k, fl, ex] of [['a 503', { __probeMode: 'e503' }, [PROBE20]], ['slow', { __probeMode: 'slow', __probeMs: 5000 }, [PROBE20]], ['failing, seen before', { __probeMode: 'e503all' }, [PROBE20, BINSEEN20]]]) {
  await RUN20('bin, the look ' + k, Object.assign({ __bin20: true, __bin20old: true, PERCH_BIN_RETRY_MS: 1200 }, fl), ex, async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); await GALN20(pg); o.s0 = await EV15(pg, BINST20);
    o.fixed = await WAITF(pg, () => (window.Perch.state.meta.a1 || {}).n === 130 && window.Perch.state.total === 130 && window.__probes >= 2, null, 14000); await pg.waitForTimeout(500);
    o.s1 = await EV15(pg, BINST20);
    await NAV19(pg, 'recents'); await WAITF(pg, () => document.querySelectorAll('#rec .ph[data-rec]').length > 0, null, 6000);
    o.rec = await EV15(pg, () => [...document.querySelectorAll('[data-rec]')].map(t => t.getAttribute('data-rec')).filter(id => /^bn/.test(id)));
    await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
    o.menu = await EV15(pg, () => [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'));
  }, PHONE19);
  { const o = LD['bin, the look ' + k] || {}, s1 = o.s1 || {};
    ok(o.open && o.fixed && s1.meta === 130 && s1.total === 130 && s1.list === 0 && Array.isArray(o.rec) && o.rec.length === 0 && /(^|\|)Bin(\||$)/.test(o.menu || '') && s1.kept === '1',
      'perch 20 (6), after the review (the look for the bin ' + k + '): ' + (k === 'failing, seen before' ? 'a device that has seen the bin keeps leaving binned photos out while the look keeps failing, and keeps asking' : 'the bin is asked again; when it answers, the counts, Recents and the open client are read again with the binned photos left out, and the Bin page is in the menu'), { s0: o.s0, s1, rec: o.rec, menu: o.menu }); }
}

/* after the review: Google's points kept on this device go when the person signs out (and any older than 30 days go when
   Perch starts) */
const OLDPG20 = () => { try { localStorage.setItem('pgeo:9 Sample Old Rd, Dayton, OH', JSON.stringify({ lat: 39.7, lng: -84.2, place_id: 'old', at: Date.now() - 31 * 864e5 })); } catch (e) {} };
const PGK20 = () => Object.keys(localStorage).filter(k => k.indexOf('pgeo:') === 0).sort();
await RUN20('google points, signed out', {}, [OLDPG20, ALDERPT20], async (pg, o) => {
  await pg.goto(P20); o.ready = await READY19(pg); await pg.waitForTimeout(300); o.k0 = await EV15(pg, PGK20);
  o.so = await SIGNOUT15(pg); await pg.waitForTimeout(200); o.k1 = await EV15(pg, PGK20);
}, PHONE19);
{ const o = LD['google points, signed out'] || {}, k0 = o.k0 || [], k1 = o.k1 || ['x'];
  ok(o.ready && k0.length >= 1 && !k0.includes('pgeo:9 Sample Old Rd, Dayton, OH') && k0.includes('pgeo:1 Alder Way, Dayton, OH') && o.so && k1.length === 0,
    'perch 20 (5), after the review: the map points for addresses kept on this device ("pgeo:") go at Sign out, and one older than 30 days is gone when Perch starts', { k0, k1 }); }

/* ---- the floors on every new screen, at a phone, an iPad, a computer and an ultrawide ---- */
for (const [sz, o20] of SIZES19) {
  const key = 'floors ' + sz, desk = /^(1720|3440)/.test(sz);
  await RUN20(key, Object.assign({ __bin20: true, __bin20old: true, __cc20: true }, IMG20), [FAKE_L, FETCH16, CCF20], async (pg, o) => {
    const st = async (name, fn) => { try { await fn(); } catch (e) { (o.sw = o.sw || []).push({ name, there: false, err: String(e).slice(0, 120), n: 0, low: [], soonBad: [], bad: [], tiny: [] }); } };
    await st('selection bar', async () => { await OPEN19(pg, 'a1', 'wide'); await GALN20(pg);   /* Theo: Move to another client is offered to the office only */ await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph="p1"]'); await CLK15(pg, '#gal .ph[data-ph="p2"]'); await pg.waitForTimeout(150);
      await SW19(pg, o, 'selection bar', '#selbar', null, '#selbar #selBin'); await CLK15(pg, '#selX'); await pg.waitForTimeout(100); });
    await st('fix', async () => { await VOPEN20(pg, 'p1'); await MORE20(pg); await SW19(pg, o, 'fix menu', '#vPanel', null, '#vPanel [data-fx="bin"]');
      await CLK15(pg, '#vPanel [data-fx="cap"]'); await WAITF(pg, () => !!document.getElementById('fxCap'), null, 2500); await SW19(pg, o, 'caption', '#vPanel', null, '#fxCap');
      await CLK15(pg, '#vPanel [data-fx="menu"]'); await CLK15(pg, '#vPanel [data-fx="move"]'); await WAITF(pg, () => !!document.getElementById('fxQ'), null, 2500); await SW19(pg, o, 'move list', '#vPanel', null, '#vPanel [data-mv]');
      await CLK15(pg, '#vPanel [data-mv="c3"]'); await pg.waitForTimeout(100); await SW19(pg, o, 'move confirm', '#vPanel', null, '#vPanel [data-fx="mvgo"]');
      await CLK15(pg, '#vPanel [data-fx="menu"]'); await CLK15(pg, '#vPanel [data-fx="tag"]'); await pg.waitForTimeout(100); await SW19(pg, o, 'tags', '#vPanel', null, '#vPanel [data-fx="mark"]');
      await CLK15(pg, '#vPanel [data-fx="close"]'); await CLK15(pg, '#vClose'); await pg.waitForTimeout(100); });
    await st('CompanyCam', async () => { await CLK15(pg, '#ccShow'); await WAITF(pg, () => !!document.querySelector('#ccsec [data-ccph]'), null, 5000); await SW19(pg, o, 'CompanyCam', '#ccsec', null, '#ccsec [data-ccph] em');
      await CLK15(pg, '#ccsec [data-ccph] >> nth=0'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000); await SW19(pg, o, 'CompanyCam photo', '#viewer', null, '#viewer[aria-label="CompanyCam photo"]'); await CLK15(pg, '#vClose'); });
    await st('shot list', async () => { await OPEN19(pg, 'c3'); await CLK15(pg, '[data-go="shots"]'); await WAITF(pg, () => !!document.querySelector('#gal [data-cant]'), null, 6000); await SW19(pg, o, 'shot list', '#gal', null, '#gal [data-cant]');
      await CLK15(pg, '#gal [data-cant] >> nth=0'); await WAITF(pg, () => !!document.querySelector('#pick [data-why]'), null, 2500); await SW19(pg, o, 'can\'t take sheet', '#pick', null, '#pick [data-why]');
      await CLK15(pg, '#pick [data-why="other"]'); await pg.waitForTimeout(120); await SW19(pg, o, 'can\'t take, other', '#pick', null, '#cantOther:not([hidden]) #cantTxt'); await CLK15(pg, '#cantX'); await pg.waitForTimeout(100); });
    await st('bin page', async () => { await NAV19(pg, 'bin'); await WAITF(pg, () => !!document.querySelector('.binrow'), null, 6000); await SW19(pg, o, 'bin page', '#app main', null, '.binrow [data-restore]'); });
    await st('map', async () => { await NAV19(pg, 'map'); await WAITF(pg, () => !!document.querySelector('[data-mtype]'), null, 6000); await SW19(pg, o, 'map type', '#app main .top', null, '[data-mtype="sat"]'); });
    await st('new job', async () => { if (desk) { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.getElementById('njDesk'), null, 4000); await CLK15(pg, '#njDesk'); } else { await CLK15(pg, '#shoot'); await WAITF(pg, () => !!document.getElementById('njOpen'), null, 3000); await CLK15(pg, '#njOpen'); }
      await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick]'), null, 6000); await SW19(pg, o, 'nearest addresses', '#njPicks', null, '#njPicks [data-njpick]');
      await pg.click('#njAddr').catch(() => {}); await pg.type('#njAddr', '21 Sam', { delay: 40 }).catch(() => {}); await WAITF(pg, () => !!document.querySelector('#njAc .acrow'), null, 4000); await SW19(pg, o, 'address suggestions', '#njAc', null, '#njAc .acrow'); });
  }, o20);
  ok(SWOK19(LD[key] || {}), 'perch 20 at ' + sz + ': every new screen keeps the floors (text 4.5:1 on its background, every tap 44px, no text under 11px): the selection bar, the fix menu, caption, move list and confirm, tags, CompanyCam and its photo, the shot list with Can\'t take it?, its sheet and Other, the Bin page, Map | Satellite, the nearest addresses and the address suggestions', (LD[key] || {}).sw);
}
"""
assert '"""' not in GATE20

LOG20 = ("- 2026-12-06 · perch 20 · Handling photos (branch claude/perch-pastjobs, not published). "
         "1 Select several on a client's photos and on Recents: Select, a long press on a touch screen, or a ctrl / shift click at a computer; a bar counts them with "
         "Share clean (the share sheet on a phone, downloads at a computer; each photo redrawn, no camera or location block, no stamp), Share stamped (each redrawn with a band "
         "under the photo: when taken, street and town or 'no location', who took it, the facing if saved, 'Original fingerprint' and the first 12 characters of the original's "
         "SHA-256; a photo with no Perch stamp says 'No proof stamp'), Save originals (only the office, production and the person who took the photo: the files as kept and "
         "fingerprints.txt with each file's SHA-256 and whether it matches), Move to bin and Cancel. Show a customer is unchanged. "
         "2 Fix a photo from the viewer's menu: caption, client (only project_photos.project_id changes; the confirm names both clients), a shot or Before / Build / After; each "
         "change is one column read back, shows at once and survives a reload; a failure says so and keeps the old value. "
         "3 'Can't take it?' on a missing shot: Rain or roof too slick, Not reachable safely, Not part of this job, Other (typed); it posts a staff note to the team chat "
         "('Can't take <shot>: <reason>') and the shot then counts as explained for everyone, read from the notes; a later photo still counts as taken. "
         "4 CompanyCam history, read-only, only after 'Show CompanyCam photos': the new route api/perch-cc.js (the caller's own read of the client decides; it maps to the "
         "CompanyCam job as companycam-job does and answers ten-minute signed links to Cardinal's own copies, signed with the service key, which is never printed or returned); the "
         "old companycam-job route only for photos with no copy and only before 5 Jan 2027; no location, no stamp, a small CompanyCam label; a failure says 'CompanyCam photos "
         "could not load.' with Retry; the CompanyCam token is never in Perch. "
         "5 Google's map in place of the open map (Theo, 6 Dec): loaded with the key from /api/config only when the Map or the New job form is first used, one map per visit, "
         "Google's logo kept, Map | Satellite (hybrid, kept on the device), plain markers, every pin, card, Back and desk layout as before. The New job address suggests addresses "
         "as one types (Places: addresses only, near the phone or around Dayton, three fields on a pick, a session per form, 16px text and 44px rows placed with visualViewport; "
         "no signal, no key or a refusal leaves plain typing); 'New job here' offers the three nearest addresses to pick and the phone's own point stays the pin. Google's points "
         "are kept on the device only ('pgeo:', 30 days; the Cardinal app's 'geo:' points are never read, nothing goes to the database); Census points for finished roofs are "
         "drawn as approximate (a blue halo) until Google's point is found, a few a second. No client name, phone or email goes to Google. "
         "6 Move to bin (the taker, or Theo and Joan): the photo leaves every view at once; a Bin page (Theo and Joan see all, others their own) with who binned each and "
         "Restore, for 30 days. Two SQL files (a dry run that always ends in DRYRUN OK or DRYRUN FAILED, and the real one) add binned_at and binned_by with the rule; they are "
         "not run. Until they are, Perch sees the column is missing (one light read) and shows no bin. "
         "Changed on purpose in the gate: the map stand-in also stands in for Google's map (the same records) and its points are kept as 'pgeo:'; the map-buttons check now reads "
         "Google's controlSize and its logo (the old zoom bar and link are gone); the New job checks pick the nearest address (nothing is filled in by itself); the floors "
         "sweeps leave Google's own map controls out. No database change. "
         "After the review (same build): Show a customer closes only on its own X or Esc; a Can't take note or photos getting ready in the background never close it "
         "and never put the share sheet, a staff sheet or a staff message over it (no short message shows while it is open); photos or originals that got ready "
         "meanwhile are offered with one tap after it closes, and a 'getting ready' message goes when the ready sheet opens. "
         "The stamp's place is the point the phone measured and how close ('39.8800 N, 84.2000 W, within 6 m'); the client's street only when that point is within 150 m "
         "of the client's map point, else how many miles from it. Save originals names a photo with no original kept copy-N ('no original kept: this is the stored copy'). "
         "A failed or slow look for the bin no longer turns it off for the visit: it is asked again (30 s and longer, a new screen, back to Perch, the signal back), and "
         "the counts, Recents and the open client are read again when it answers; a device that has seen the bin keeps leaving binned photos out meanwhile. Two fast "
         "taps on Move to bin bin once. CompanyCam is offered for a client not linked too: api/perch-cc.js uses the one CompanyCam job at the same street and town (the "
         "zip, else the town name) and says when there is none or more than one (those need the office to link them); a 401 is a failure with Retry. Move to another "
         "client is offered only to Theo, Joan and Curtis: a photo's files stay in its first client's folder and the photo store lets only them open every folder, so "
         "anyone else could lose sight of a photo they moved; files moving with the photo needs a server step, not in this build. The approximate halo has a 2px "
         "#0967D2 edge and a white ring outside it (the legend's swatch the same edge). 'Can't take it?' is written out on a phone and an iPad too; on a phone a "
         "missing shot's row is two lines (the name across the row, then Missing, Can't take it? and Take), about 80px, so 14 missing shots take about 1,300px "
         "instead of 950 (a shot with its photo keeps one line). A long press's lift on the new bar does nothing. A Can't take note removed from the chat stops explaining its shot at once, "
         "and the notes are read newest first. Map points kept on the device go at Sign out or when the session has ended, and any older than 30 days at start. Enter "
         "twice in a caption saves once. Changed on purpose in the gate: Share stamped reads the measured point (no street when the client has no map point); Save "
         "originals has a photo with no original too; a rep's fix menu reads Edit caption and Tag (no Move); the Move checks and the floors' fix step run as the office; perch 18's By shot rows on a phone "
         "are read as that two-line row. "
         "gate_perch1.mjs 633 -> 719 checks. Script: patch_perch20.py.")
assert U not in LOG20 and not re.search(r'insurance|retail', LOG20, re.I)

# ------------------------------------------------------------------------------------------------ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'P20' not in g and 'perch 20' not in g
G_U0 = g.count(U)

# the fake database: what perch 20's checks need (made-up data only)
FAKE20 = r"""  /* perch 20: a1 linked to a made-up CompanyCam job (__cc20); a crew note that explains one of c3's shots (__cant20) and
     a photo of that shot taken later (__cant20b); a1's newest photos as real JPEG files with a camera block, a saved
     fingerprint (p1's is its real one) and a facing (__jpg20); photos in the bin (__bin20old: the rep's from 2 days ago,
     the crew's from yesterday, the rep's from 31 days ago); the fixes and notes made in a tab kept over a reload (__keep20) */
  if (window.__cc20) { const p = projects.find(x => x.id === 'a1'); let c = {}; try { c = JSON.parse(p.checklist || '{}') || {}; } catch (e) {} c.cc_project_id = 'cc-test-1'; p.checklist = JSON.stringify(c); }
  if (window.__cant20) msgs.push({ id: 'cn1', project_id: 'c3', body: "Can't take Old gutters, each run: Not part of this job", photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(0.5), deleted: false });
  if (window.__cant20b) photos.push({ id: 'c5', project_id: 'c3', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(0.2), source: 'camera', taken_at: iso(0.2), shot_key: 'gutters.old-gutters-each-run' });
  if (window.__jpg20) photos.forEach(p => { const m = /^p(\d+)$/.exec(p.id); if (!m || p.project_id !== 'a1' || +m[1] > 7) return; p.data = window.__jpg20; p.original_sha256 = p.id === 'p1' ? window.__sha20 : p.id === 'p0' ? null : 'ab'.repeat(32); if (p.id === 'p1') p.heading_deg = 45;
    if (window.__orig20 && (p.id === 'p1' || p.id === 'p2')) p.original_path = 'projects/a1/orig/' + p.id + '.jpg'; });   /* perch 20: originals kept for p1 and p2 only */
  if (window.__bin20old) { const GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    photos.push({ id: 'bn1', project_id: 'a1', data: GIF, storage_path: null, created_by: 'rep@cardinal.test', created_at: iso(5), source: 'camera', taken_at: iso(5), binned_at: iso(2), binned_by: 'rep@cardinal.test' },
      { id: 'bn2', project_id: 'c3', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(4), source: 'camera', taken_at: iso(4), binned_at: iso(1), binned_by: 'crew@cardinal.test' },
      { id: 'bn3', project_id: 'a1', data: GIF, storage_path: null, created_by: 'rep@cardinal.test', created_at: iso(40), source: 'camera', taken_at: iso(40), binned_at: iso(31), binned_by: 'rep@cardinal.test' }); }
  window.__pp20 = {};
  if (window.__keep20) { try { window.__pp20 = JSON.parse(localStorage.getItem('__ppatch20') || '{}') || {}; JSON.parse(localStorage.getItem('__mins20') || '[]').forEach(m => { if (!msgs.some(x => x.id === m.id)) msgs.push(m); }); } catch (e) {} }
"""
g = sub(g, "  window.__msgs = msgs;\n", FAKE20 + "  window.__msgs = msgs;\n")
g = sub(g, "      not(k) { st.notnull = k; return q; },\n",
        "      not(k) { st.notnull = k; return q; },\n      is(k, v) { (st.isf = st.isf || []).push([k, v]); return q; },   /* perch 20 */\n      like(k, p) { st.like = [k, String(p)]; return q; },\n")
MSGPUSH = "msgs.push(Object.assign({ id: 'm' + (msgs.length + 1), created_by: who(), created_at: new Date().toISOString(), deleted: false, photo_id: null }, row));"
g = sub(g, MSGPUSH, MSGPUSH + " if (window.__keep20) { try { const k = JSON.parse(localStorage.getItem('__mins20') || '[]'); k.push(msgs[msgs.length - 1]); localStorage.setItem('__mins20', JSON.stringify(k)); } catch (e) {} }")
UPD20 = r"""        /* perch 20 (6): until the bin's SQL has run there is no binned_at / binned_by: a read that names them fails as the
           API says it (42703), and so does a write (PGRST204) */
        const bin20 = name === 'project_photos' && (/binned_/.test(String(st.sel || '')) || (st.isf || []).some(f => /binned_/.test(f[0])) || /binned_/.test(String(st.notnull || '')) || Object.keys(st.patch || {}).some(k => /binned_/.test(k)));
        if (bin20 && !window.__bin20) return Promise.resolve(st.patch ? { data: null, error: { code: 'PGRST204', message: "Could not find the 'binned_at' column of 'project_photos' in the schema cache", details: null, hint: null }, status: 400 } : { data: null, error: { code: '42703', message: 'column project_photos.binned_at does not exist', details: null, hint: null }, status: 400 }).then(res);
        /* perch 20 (2, 6): a photo's caption, client, shot, mark or bin, by its id; the bin's rule (the taker, Theo or Joan) */
        if (name === 'project_photos' && st.patch) { calls.updates.push({ table: name, patch: st.patch, filters: st.filters, sel: st.sel == null ? null : st.sel });
          if (window.__photoUpdFail) return Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch' } }).then(res);
          const me = who(), adm = me === 'theo@cardinalrenovations.net' || me === 'joan@cardinalrenovations.net';
          const hit = photos.map(p => Object.assign({}, p, window.__pp20[p.id] || {})).filter(p => st.filters.every(([k, v]) => p[k] === v));
          if (Object.keys(st.patch).some(k => /binned_/.test(k)) && hit.some(p => !adm && String(p.created_by || '').toLowerCase() !== me)) return Promise.resolve({ data: null, error: { code: '42501', message: 'only the person who took a photo, Theo or Joan can bin it', details: null, hint: null }, status: 403 }).then(res);
          hit.forEach(p => { window.__pp20[p.id] = Object.assign(window.__pp20[p.id] || {}, st.patch); });
          if (window.__keep20) { try { localStorage.setItem('__ppatch20', JSON.stringify(window.__pp20)); } catch (e) {} }
          return Promise.resolve(st.sel != null ? { data: hit.map(p => ({ id: p.id })), error: null, status: 200 } : { data: null, error: null, status: 204 }).then(res); }
"""
g = sub(g, "        let rows = name === 'job_messages' ? msgs.slice() :", UPD20 + "        let rows = name === 'job_messages' ? msgs.slice() :")
g = sub(g, "        if (st.inf) rows = rows.filter(r => st.inf[1].includes(String(r[st.inf[0]])));\n",
        "        if (name === 'project_photos') rows = rows.map(r => window.__pp20[r.id] ? Object.assign({}, r, window.__pp20[r.id]) : r);   /* perch 20: the fixes made */\n"
        "        if (st.inf) rows = rows.filter(r => st.inf[1].includes(String(r[st.inf[0]])));\n")
ISLIKE20 = r"""        (st.isf || []).forEach(([k, v]) => { rows = rows.filter(r => v === null ? r[k] == null : r[k] === v); });   /* perch 20 */
        if (st.like) { const lk = st.like[0], parts = st.like[1].split('%'); rows = rows.filter(r => { const s = String(r[lk] == null ? '' : r[lk]); if (!s.startsWith(parts[0])) return false; let i = parts[0].length; for (let j = 1; j < parts.length; j++) { if (j === parts.length - 1 && parts[j] === '') return true; const at = s.indexOf(parts[j], i); if (at < 0) return false; i = at + parts[j].length; } return i === s.length; }); }
"""
g = sub(g, "        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });\n        const total = rows.length;\n",
        "        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });\n" + ISLIKE20 + "        const total = rows.length;\n")
# perch 20 (1): the originals kept for p1 and p2 (__orig20) are signed to their own file
g = sub(g, r"""const ps = (paths || []).filter(p => /^past-installs\//.test(p) || (window.__img17 && /^projects\//.test(p)));""",
        r"""const ps = (paths || []).filter(p => /^past-installs\//.test(p) || (window.__img17 && /^projects\//.test(p)) || (window.__orig20 && /\/orig\//.test(p)));""")
g = sub(g, r"""data: ps.map(p => window.__img17 && /^projects\//.test(p) ? { path: p, signedUrl: 'https://img17.test/' + p }""",
        r"""data: ps.map(p => window.__orig20 && /\/orig\//.test(p) ? { path: p, signedUrl: window.__jpg20 } : window.__img17 && /^projects\//.test(p) ? { path: p, signedUrl: 'https://img17.test/' + p }""")
g = sub(g, "session: window.__signedOut ? null : { user: { email: who() } } } });",
        "session: window.__signedOut ? null : Object.assign({ user: { email: who() } }, window.__cc20 || window.__ccTok ? { access_token: 'test-token' } : {}) } });")

# the map stand-in: Google's map beside the old one (the same records), and the points kept as "pgeo:"
g = sub(g, "const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [], vopts: [], fopts: [] };",
        "const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [], vopts: [], fopts: [], mopts: [], types: [], gfields: [], gasks: [], gtok: 0 };")
GOOGLE20 = r"""  /* perch 20: the same stand-in for Google's map (window.google.maps): the map and each plain marker are recorded the
     same way (a marker's circle from its symbol or its small drawing), Google's logo is drawn in the map, and the
     address suggestions answer two made-up streets. Google's points for an address are kept on the device as "pgeo:"
     (the older "geo:" ones stay there, and perch 20 never reads them) */
  const LL20 = (a, b) => ({ lat: () => +a, lng: () => +b });
  const AT20 = (p) => p && typeof p.lat === 'function' ? [p.lat(), p.lng()] : [+p.lat, +p.lng];
  const ICON20 = (ic, mo) => { const o = { interactive: !!mo.clickable, title: mo.title || '', z: mo.zIndex };
    if (ic && ic.url) { const sv = decodeURIComponent(String(ic.url).split(',').slice(1).join(',')), at = (k) => { const m = new RegExp(' ' + k + '="([^"]*)"').exec(sv); return m ? m[1] : null; };
      Object.assign(o, { radius: +at('r'), fillColor: at('fill'), fillOpacity: +at('fill-opacity'), color: at('stroke'), weight: +at('stroke-width'), dashArray: at('stroke-dasharray') }); }
    else if (ic) Object.assign(o, { radius: ic.scale, fillColor: ic.fillColor, fillOpacity: ic.fillOpacity, color: ic.strokeColor, weight: ic.strokeWeight, strokeOpacity: ic.strokeOpacity });
    return o; };
  if (!window.google || !window.google.maps) {
    class LatLngBounds { constructor(pts) { this.pts = (pts || []).map(AT20); } extend(p) { this.pts.push(AT20(p)); return this; }
      contains(p) { const a = AT20(p), la = this.pts.map(x => x[0]), lo = this.pts.map(x => x[1]); return this.pts.length > 0 && a[0] >= Math.min(...la) && a[0] <= Math.max(...la) && a[1] >= Math.min(...lo) && a[1] <= Math.max(...lo); } }
    class GMap { constructor(div, opts) { opts = opts || {}; rec.maps++; rec.mopts.push(Object.assign({}, opts)); this.z = opts.zoom || 10; this.type = opts.mapTypeId || 'roadmap'; rec.types.push(this.type);
        const s = document.createElement('div'); s.className = 'gm-style'; s.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0';
        s.innerHTML = '<a href="https://maps.google.com/maps?ll=39.76,-84.19&z=10" target="_blank" rel="noopener" title="Open this area in Google Maps (opens a new window)" style="position:absolute;left:4px;bottom:2px;display:block;width:66px;height:26px"><img alt="Google" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" style="display:block;width:66px;height:26px"></a>';
        div.appendChild(s); div.setAttribute('data-drawn', '1'); }
      setCenter(c) { rec.views.push([AT20(c), this.z]); rec.vopts.push({ animate: false }); }
      panTo(c) { rec.views.push([AT20(c), this.z]); rec.vopts.push({ animate: true }); }
      setZoom(z) { this.z = z; } getZoom() { return this.z; }
      fitBounds(b, pad) { rec.fits.push(b && b.pts ? b.pts.slice() : b); rec.fopts.push({ animate: false, padding: pad }); }
      setMapTypeId(t) { this.type = t; rec.types.push(t); } getMapTypeId() { return this.type; }
      getBounds() { return window.__gBounds ? new LatLngBounds(window.__gBounds) : null; }
      getProjection() { const self = this; return { fromLatLngToPoint(l) { const k = Math.pow(2, self.z || 0); return { x: l.lng() * 1000 / k, y: -l.lat() * 1000 / k }; } }; }
      addListener() { return { remove() {} }; } }
    class Marker { constructor(mo) { this.ll = AT20(mo.position); this.o = ICON20(mo.icon, mo); this.h = {}; this.map = mo.map || null; if (this.map) window.__L.markers.push(this); }
      addListener(e, f) { this.h[e] = f; return { remove: () => { delete this.h[e]; } }; }
      fire(e, a) { const f = this.h[e]; if (!f) return; f(a && a.latlng ? { latLng: LL20(a.latlng.lat, a.latlng.lng) } : {}); }
      setMap(m) { const l = window.__L.markers, i = l.indexOf(this); if (!m && i !== -1) l.splice(i, 1); if (m && i === -1) l.push(this); this.map = m; }
      setPosition(p) { this.ll = AT20(p); } getPosition() { return LL20(this.ll[0], this.ll[1]); } }
    class AutocompleteSessionToken { constructor() { rec.gtok++; this.n = rec.gtok; } }
    const PLACE20 = () => ({ id: 'test-place-1', fetchFields(o) { rec.gfields.push((o && o.fields) || []); if (window.__acPickFail) return Promise.reject(new Error('refused'));
        Object.assign(this, { formattedAddress: '21 Sample St, Testville, OH 45999, USA', location: LL20(39.95, -84.3), addressComponents: [{ longText: '21', shortText: '21', types: ['street_number'] }, { longText: 'Sample Street', shortText: 'Sample St', types: ['route'] }, { longText: 'Testville', shortText: 'Testville', types: ['locality', 'political'] }, { longText: 'Ohio', shortText: 'OH', types: ['administrative_area_level_1', 'political'] }, { longText: 'United States', shortText: 'US', types: ['country', 'political'] }, { longText: '45999', shortText: '45999', types: ['postal_code'] }] });
        return Promise.resolve({ place: this }); } });
    const SUG20 = (main, k) => ({ placePrediction: { placeId: 'test-place-' + k, text: { text: main + ', Testville, OH, USA' }, mainText: { text: main }, secondaryText: { text: 'Testville, OH, USA' }, types: ['street_address', 'geocode'], toPlace: PLACE20 } });
    const AutocompleteSuggestion = { fetchAutocompleteSuggestions(q) { rec.gasks.push({ input: q.input, types: q.includedPrimaryTypes || null, region: q.includedRegionCodes || null, bias: q.locationBias ? JSON.parse(JSON.stringify(q.locationBias)) : null, tok: q.sessionToken ? q.sessionToken.n : null, keys: Object.keys(q).sort().join(',') });
        if (window.__acFail) return Promise.reject(new Error('REQUEST_DENIED'));
        return Promise.resolve({ suggestions: [SUG20('21 Sample St', 1), SUG20('21 Sample Ct', 2)] }); } };
    window.google = { maps: { Map: GMap, Marker, LatLngBounds, LatLng: function (a, b) { return LL20(a, b); }, Size: function (w, h) { this.width = w; this.height = h; }, Point: function (x, y) { this.x = x; this.y = y; }, SymbolPath: { CIRCLE: 0 },
      importLibrary: () => Promise.resolve({}), places: { AutocompleteSessionToken, AutocompleteSuggestion } } };
  }
"""
g = sub(g, "  try { localStorage.setItem('geo:2 Birch Rd, Kettering, OH'", GOOGLE20 + "  try { localStorage.setItem('geo:2 Birch Rd, Kettering, OH'")
PG20 = lambda a, la, lo: "localStorage.setItem('pgeo:" + a + "', JSON.stringify({ lat: " + la + ", lng: " + lo + ", place_id: 'test', at: Date.now() }));"
g = sub(g, "localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 'x', lon: null })); } catch (e) {}\n};",
        "localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 'x', lon: null })); "
        + PG20('2 Birch Rd, Kettering, OH', '39.69', '-84.17') + ' ' + PG20('3 Cedar Ct, Vandalia, OH', '39.89', '-84.2') + ' ' + PG20('6 Fir Ln, Dayton, OH', "'x'", 'null')
        + " } catch (e) {}\n};")
g = sub(g, "const SEED13 = () => { try { localStorage.setItem('geo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lon: -84.171 })); } catch (e) {} };",
        "const SEED13 = () => { try { localStorage.setItem('geo:1 Alder Way, Dayton, OH', JSON.stringify({ lat: 39.701, lon: -84.171 })); " + PG20('1 Alder Way, Dayton, OH', '39.701', '-84.171') + " } catch (e) {} };")
g = sub(g, "localStorage.removeItem('geo:1 Alder Way, Dayton, OH');", "localStorage.removeItem('geo:1 Alder Way, Dayton, OH'); localStorage.removeItem('pgeo:1 Alder Way, Dayton, OH');")
g = sub(g, "window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); } catch (e) {} });",
        "window.__mine = true; try { localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); " + PG20('3 Cedar Ct, Vandalia, OH', '39.89', '-84.2') + " } catch (e) {} });", 2)
g = sub(g, "localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 39.75, lon: -84.19 }));",
        "localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 39.75, lon: -84.19 })); " + PG20('6 Fir Ln, Dayton, OH', '39.75', '-84.19'))
# Google's forward lookup: a check may give its own made-up answers (__geoFwd), every ask is kept with its time
g = sub(g, r"""if (/^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?/.test(s) && !/[?&]latlng=/.test(s)) { if (!navigator.onLine) return Promise.reject(new TypeError('Failed to fetch')); return J({ status: 'ZERO_RESULTS', results: [] }); }""",
        r"""if (/^https:\/\/maps\.googleapis\.com\/maps\/api\/geocode\/json\?/.test(s) && !/[?&]latlng=/.test(s)) { (window.__fwdAsk = window.__fwdAsk || []).push({ s, t: Date.now() }); if (!navigator.onLine) return Promise.reject(new TypeError('Failed to fetch'));
      const fa = decodeURIComponent((/[?&]address=([^&]*)/.exec(s) || [])[1] || ''), fx = window.__geoFwd && window.__geoFwd[fa];   /* perch 20 */
      if (fx) return J({ status: 'OK', results: [{ place_id: 'test-fwd', formatted_address: fa, geometry: { location: { lat: fx[0], lng: fx[1] } } }] });
      return J({ status: 'ZERO_RESULTS', results: [] }); }""")
# perch 20 (5): "New job here" offers the nearest addresses (nothing filled in by itself): the checks pick the first
g = sub(g, "const NJFILL16 = (pg) => WAITF(pg, (a) => ((document.getElementById('njAddr') || {}).value || '') === a, ADDR16, 5000);",
        "/* perch 20 (5): \"New job here\" offers the nearest addresses to pick (nothing is filled in by itself): the first is picked */\n"
        "const PICK20 = async (pg, want) => { await WAITF(pg, () => !!document.querySelector('#njPicks [data-njpick=\"0\"]') || ((document.getElementById('njAddr') || {}).value || '') !== '', null, 5000);\n"
        "  if (await pg.locator('#njPicks [data-njpick=\"0\"]').count().catch(() => 0)) await CLK15(pg, '#njPicks [data-njpick=\"0\"]');\n"
        "  return WAITF(pg, (a) => ((document.getElementById('njAddr') || {}).value || '') === a, want, 3000); };\n"
        "const NJFILL16 = (pg) => PICK20(pg, ADDR16);")
g = sub(g, "o.filled = await WAITF(pg, () => ((document.getElementById('njAddr') || {}).value || '') === '15 N Sample St, Testville, OH 45999', null, 5000);",
        "o.filled = await PICK20(pg, '15 N Sample St, Testville, OH 45999');")
g = sub(g, "await pg.waitForFunction(() => document.getElementById('njAddr').value !== ''); });",
        "await pg.waitForFunction(() => document.getElementById('njAddr').value !== '' || !!document.querySelector('#njPicks [data-njpick]')); });")
# the New job form at a computer: where the typing starts is read as the form opens (a pick of a nearest address,
# which perch 20 asks for instead of filling one in, then keeps the focus on the picked button)
g = sub(g, "await CLK15(pg, '#njDesk'); o.form = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000); o.filled = await NJFILL16(pg);",
        "await CLK15(pg, '#njDesk'); o.form = await WAITF(pg, () => !!document.getElementById('njAddr'), null, 3000); o.focus0 = await EV15(pg, () => document.activeElement ? document.activeElement.id : ''); o.filled = await NJFILL16(pg);")
g = sub(g, "f.make === 'Start job' && f.focus === 'njAddr' && !!f.box && Math.abs(f.box.mid) <= 2 && f.box.w <= 480, 'perch 16 (2, 8): it opens the same form, labelled New job, as a centred box, with no camera anywhere: one Start job, the typing starting in the address', f);",
        "f.make === 'Start job' && o.focus0 === 'njAddr' && !!f.box && Math.abs(f.box.mid) <= 2 && f.box.w <= 480, 'perch 16 (2, 8): it opens the same form, labelled New job, as a centred box, with no camera anywhere: one Start job, the typing starting in the address', Object.assign({ focus0: o.focus0 }, f));")
# the map's own buttons: Google's controlSize, and its logo stays (changed on purpose: no zoom bar of the old library)
g = sub(g, "zoom: [...document.querySelectorAll('#pmap .leaflet-bar a')].map(a => { const r = a.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }), prefix: window.__L.prefix }; }));",
        "zoom: [...document.querySelectorAll('#pmap .leaflet-bar a')].map(a => { const r = a.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }), prefix: window.__L.prefix,\n"
        "      csize: ((window.__L.mopts || [])[0] || {}).controlSize, logo: (() => { const a = document.querySelector('#pmap .gm-style a[href^=\"https://maps.google.com/maps\"]'), r = a && a.getBoundingClientRect(), cs = a && getComputedStyle(a); return !!a && r.width >= 40 && r.height >= 16 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.5; })() }; }));")
g = sub(g, r"""  ok(!!t.zoom && t.zoom.length === 2 && t.zoom.every(big) && t.prefix === false, 'perch 14 (5): the map\'s zoom buttons are 44px, and the map library\'s small link in the corner is gone (the map credit stays)', { zoom: t.zoom, prefix: t.prefix }); }""",
        r"""  ok(t.csize >= 44 && t.logo === true, 'perch 14 (5), perch 20 (5): the map\'s own buttons are 44px (Google\'s controlSize 44) and Google\'s logo stays on the map', { csize: t.csize, logo: t.logo, zoom: t.zoom }); }""")
# Google's own map controls are Google's: the floors sweep Perch's own
g = sub(g, "e.closest('[aria-hidden=\"true\"], svg, option, .leaflet-control-attribution')", "e.closest('[aria-hidden=\"true\"], svg, option, .leaflet-control-attribution, .gm-style')")
g = sub(g, "    R.querySelectorAll('button, a, input, select, textarea').forEach(b => { const r = b.getBoundingClientRect(); if (!r.width",
        "    R.querySelectorAll('button, a, input, select, textarea').forEach(b => { if (b.closest('.gm-style')) return; const r = b.getBoundingClientRect(); if (!r.width")
g = sub(g, "!e.closest('.leaflet-container') && e.getClientRects()", "!e.closest('.leaflet-container, .gm-style') && e.getClientRects()")
g = sub(g, "b0.build === 'perch 19 · chat and today · 2026-12-05'", "b0.build === 'perch 20 · handling photos · 2026-12-06'")
# perch 20 (3), after the review: "Can't take it?" is written out on a phone too, so a missing shot's row on a phone is two
# lines (the name across the row beside its circle, then Missing, Can't take it? and Take); perch 18 (7)'s phone check is
# changed on purpose to that shape, and a shot that has its photo still keeps one compact line
g = sub(g, r"""      gh: Math.round(g.getBoundingClientRect().height) }; };
  await pg.goto(P18); await HOME18(pg);""",
        r"""      gh: Math.round(g.getBoundingClientRect().height),
      two: rows.filter(r => { const s = r.querySelector('.stx'), k = r.querySelector('.cant'), t = r.querySelector('.takeit'); if (!s || !k || !t) return false; const sr = s.getBoundingClientRect(), kr = k.getBoundingClientRect(), tr = t.getBoundingClientRect();
        return kr.top >= sr.bottom - 2 && tr.top >= sr.bottom - 2 && Math.abs(kr.top - tr.top) <= 2 && sr.width >= 250 && kr.height >= 44 && tr.height >= 44; }).length,
      doneTall: Math.max(0, ...rows.filter(r => !r.querySelector('.cant')).map(r => Math.round(r.getBoundingClientRect().height))) }; };
  await pg.goto(P18); await HOME18(pg);""")
g = sub(g, r"""  ok(c.n === 14 && c.tall <= 60 && c.head === '0 of 14 done' && c.take === 14 && c.gh >= 850 && c.gh <= 1050, 'perch 18 (7): By shot is one compact row per shot (an open circle, the name, "Missing", Take on the right) under "0 of 14 done"; 14 shots take about 950px on a phone', c);""",
        r"""  ok(c.n === 14 && c.tall <= 84 && c.two === 14 && c.head === '0 of 14 done' && c.take === 14 && c.gh >= GH20[0] && c.gh <= GH20[1], 'perch 18 (7), changed on purpose at perch 20 after the review: By shot is one row per shot (an open circle, the name, "Missing", Take on the right) under "0 of 14 done"; on a phone a missing shot\'s row is two lines, the name across the row beside its circle, then "Missing", "Can\'t take it?" and Take on the right, each 44px tall (a row 84px at most; 14 missing shots about ' + GH20.join(' to ') + 'px)', c);""")
g = sub(g, r"""  ok(a.n === 14 && a.on === 3 && a.head === '3 of 14 done' && a.take === 11, 'perch 18 (7): a shot that has its photo shows a tick and no Take, and the count on top says "3 of 14 done"', a); }""",
        r"""  ok(a.n === 14 && a.on === 3 && a.head === '3 of 14 done' && a.take === 11 && a.doneTall > 0 && a.doneTall <= 60, 'perch 18 (7): a shot that has its photo shows a tick and no Take, and the count on top says "3 of 14 done"; perch 20: its row stays one compact line (60px at most) on a phone', a); }""")
g = sub(g, "await RUN15('p18 by shot rows', { __shots17: true, __a1s19: true }, [], async (pg, o) => {",
        "const GH20 = [1200, 1400];\nawait RUN15('p18 by shot rows', { __shots17: true, __a1s19: true }, [], async (pg, o) => {")

assert U not in GATE20 and not re.search(r'insurance|retail', GATE20, re.I) and NBSP not in GATE20
g = sub(g, "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n", GATE20 + "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n")
assert g.count(U) == G_U0
assert NBSP not in g
save(T_GATE, g)

# ------------------------------------------------------------------------------------------------ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch19.py.\n") and '· perch 20 ·' not in d
d += '\n' + LOG20 + '\n'
save(T_LOG, d)
print('ok html', len(h), 'api', len(API), 'gate', len(g), 'log', len(d))
