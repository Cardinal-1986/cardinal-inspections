# patch_perch32.py - perch 32: Checklists, live (deck page 2 "Checklists 2 of 3 done", yellow until done; page 8's
# header "Your own checklists."). Exact-match edits on perch/index.html, each asserted once; LF kept.
# Usage: python patch_perch32.py [perch/index.html]
import sys, io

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
sub('var PERCH_BUILD = "perch 30 · CompanyCam jobs, and CompanyCam photos on Past jobs · 2026-12-07";',
    'var PERCH_BUILD = "perch 32 · Checklists · 2026-12-08";')

# 2. CSS: the big bar (yellow until done), the hub's sections, the missing-shots line, the focused shot
sub('.sdone span{color:var(--muted);font-weight:600;font-size:13px}\n',
    '.sdone span{color:var(--muted);font-weight:600;font-size:13px}\n'
    '/* perch 32: Checklists. The big bar is yellow until every checklist is done (deck page 2), then a plain card */\n'
    '.clbar.ckbar{background:var(--yellow);border-color:#C9A400;color:var(--ink)}\n'
    '.clbar.ckbar .pill{background:#fff;color:var(--ink)}\n'
    '.clbar.ckbar.done{background:var(--card);border-color:var(--line)}\n'
    '.clbar.ckbar.done .pill{background:#DDEFE2;color:#14502A}\n'
    '.smiss{display:flex;align-items:center;gap:6px;width:100%;min-height:44px;margin:8px 0 0;padding:0 12px;border:0;border-radius:8px;background:var(--amber-bg);color:var(--amber-ink);font:700 14px var(--body);text-align:left}\n'
    '.smiss svg{width:16px;height:16px;margin-left:auto}\n'
    '.cksum{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:12px 0 4px;padding:12px 14px;border-radius:8px;background:var(--yellow);color:var(--ink)}\n'
    '.cksum.done{background:#DDEFE2;color:#14502A}\n'
    '.cksum b{font:800 16px var(--head)}\n'
    '.cksum span{font-weight:600;font-size:14px}\n'
    '.cksec{margin:20px 0 4px;font:800 20px var(--head)}\n'
    '.trade .ckof{margin-left:4px;color:var(--muted);font:600 13px var(--body)}\n'
    '.srow.focus{box-shadow:0 0 0 3px var(--yellow);border-color:#C9A400}\n'
    'a.lrow.ckcrm{text-decoration:none}\n'
    '.lrow.ckcrm small,.lrow.ckrow small{display:block;color:var(--muted);font-weight:600;font-size:13px}\n'
    '.lrow.ckcrm svg:last-child,.lrow.ckrow > svg:last-child{flex:none;width:18px;height:18px}\n'
    '.lrow.ckrow{min-height:60px}\n'
    '.lrow.ckrow .pill{margin:0;flex:none}\n'
    '.lrow.ckrow .pill.all{background:#DDEFE2;color:#14502A}\n'
    '.cknote{margin:4px 0 10px;color:var(--muted);font-size:14px}\n')

# 2b. a toast is words only: it never takes a tap meant for what is under it (the menu's lower rows, now one row longer)
sub('.toast{position:fixed;left:50%;bottom:calc(104px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 16px;border-radius:8px;font-weight:600;z-index:30;max-width:92vw;text-align:center}',
    '.toast{position:fixed;left:50%;bottom:calc(104px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 16px;border-radius:8px;font-weight:600;z-index:30;max-width:92vw;text-align:center;pointer-events:none}')

# 3. history: the hub is the client's gallery page with its own mode (gm 'ck'); the all-jobs page is a screen of its own
sub("if(v === 'profile' || v === 'gallery' || v === 'chat'){ d.pid = S.pid; d.from = S.from; if(v === 'gallery') d.gm = S.gmode; }",
    "if(v === 'profile' || v === 'gallery' || v === 'chat'){ d.pid = S.pid; d.from = S.from; if(v === 'gallery') d.gm = S.ckHub && S.gmode === 'shot' ? 'ck' : S.gmode; }")
sub("if(S.pid === d.pid){ if(v === 'gallery'){ S.gmode = d.gm === 'shot' ? 'shot' : 'day'; if(S.gmode === 'shot') S.filt = 'all'; return renderGallery(); }",
    "if(S.pid === d.pid){ if(v === 'gallery'){ S.gmode = d.gm === 'shot' || d.gm === 'ck' ? 'shot' : 'day'; S.ckHub = d.gm === 'ck'; if(S.gmode === 'shot') S.filt = 'all'; return renderGallery(); }")
sub("return go(['list', 'map', 'recents', 'past', 'took', 'home', 'messages', 'bin', 'ccjobs'].indexOf(v) !== -1 ? v : 'home');",
    "return go(['list', 'map', 'recents', 'past', 'took', 'home', 'messages', 'bin', 'ccjobs', 'checklists'].indexOf(v) !== -1 ? v : 'home');")

# 4. the menu row and Home's quick button: live, for everyone (the Coming-soon tag goes for Checklists only)
sub("    (pv() ? row(ICON.list, 'Checklists', 'data-soon=\"Checklists\" aria-disabled=\"true\"') : '') +   /* perch 19 (6) */\n",
    "    row(ICON.list, 'Checklists', 'data-go=\"checklists\"', null, v === 'checklists') +   /* perch 32: live */\n")
sub("+ (pv() ? '<button class=\"soon\" data-soon=\"Checklists\" aria-disabled=\"true\">' + ICON.list + 'Checklists</button>' : '') + '</div>' +",
    "+ '<button data-go=\"checklists\">' + ICON.list + 'Checklists</button></div>' +   /* perch 32 */")
sub("'<div class=\"bot\"><a class=\"mrow\" id=\"toCrm\" href=\"' + esc(window.PERCH_CRM_URL || (location.hostname === 'perch.cardinalroster.com' ? 'https://app.cardinalroster.com/' : '/')) + '\"",
    "'<div class=\"bot\"><a class=\"mrow\" id=\"toCrm\" href=\"' + esc(crmBase()) + '\"")
sub("function menuHtml(){ return menuWhoHtml() + menuRowsHtml(); }",
    "function crmBase(){ return window.PERCH_CRM_URL || (location.hostname === 'perch.cardinalroster.com' ? 'https://app.cardinalroster.com/' : '/'); }\n"
    "function menuHtml(){ return menuWhoHtml() + menuRowsHtml(); }")

# 5. the client page: "N shots missing" in the status card (opens the hub on that shot), the big Checklists bar
sub("'<section class=\"card status\"><div class=\"row\"><b>' + esc(offWord(p) || STEPS[stepOf(p, ev)]) + '</b><span>' + esc(tradeOf(p)) + '</span></div>' + barHtml(p, ev) +\n      '<div class=\"trio\">",
    "'<section class=\"card status\"><div class=\"row\"><b>' + esc(offWord(p) || STEPS[stepOf(p, ev)]) + '</b><span>' + esc(tradeOf(p)) + '</span></div>' + barHtml(p, ev) + missHtml(p) +\n      '<div class=\"trio\">")
sub("    shotBar(p) +\n", "    ckBar(p) +\n")
old_bar = ("function shotBar(p){\n"
    "  var c = shotCount(p); if(!c.need) return '';\n"
    "  return '<button class=\"card clbar\" data-go=\"shots\" aria-label=\"Shot list, ' + c.got + ' of ' + c.need + ' done\">' + ICON.list + 'Shot list<span class=\"pill' + (c.got === c.need ? ' all' : '') + '\">' + c.got + ' of ' + c.need + ' done</span>' + ICON.chev + '</button>';\n"
    "}\n")
new_bar = open(__file__.replace('patch_perch32.py', 'perch32_block.js'), encoding='utf-8').read()
sub(old_bar, new_bar)

# 6. the computer's client page: the bar in the status card, a Checklists tab, the hub in place of the photos
sub("(pv() ? '<div class=\"trio\"><button class=\"soon\" data-soon=\"Inspection reports\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"soon\" data-soon=\"Estimates\" aria-disabled=\"true\">' + ICON.brief + 'Estimate</button></div>' : '') + showBtnHtml(p, ev) + pastColourHtml(p) + '</section>' +\n    '<section class=\"ddet\"",
    "(pv() ? '<div class=\"trio\"><button class=\"soon\" data-soon=\"Inspection reports\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"soon\" data-soon=\"Estimates\" aria-disabled=\"true\">' + ICON.brief + 'Estimate</button></div>' : '') + showBtnHtml(p, ev) + pastColourHtml(p) + ckBar(p) + '</section>' +\n    '<section class=\"ddet\"")
sub("  if(S.gmode === 'shot' && !c.need && !wait.length) S.gmode = 'day';\n",
    "  if(S.gmode === 'shot' && !S.ckHub && !c.need && !wait.length) S.gmode = 'day';\n  var ckn = ckCount(p);\n")
sub("var tab = function(k, label, n){ return '<button class=\"dtab\" role=\"tab\" data-go=\"' + (k === 'shot' ? 'shots' : 'gallery') + '\" aria-selected=\"' + (S.gmode === k) + '\">'",
    "var tab = function(k, label, n){ return '<button class=\"dtab\" role=\"tab\" data-go=\"' + (k === 'shot' ? 'shots' : k === 'ck' ? 'checks' : 'gallery') + '\" aria-selected=\"' + (k === 'ck' ? !!S.ckHub && S.gmode === 'shot' : S.gmode === k && !(k === 'shot' && S.ckHub)) + '\">'")
sub("(c.need || wait.length ? tab('shot', 'By shot', c.got + ' of ' + c.need) : '') + '<span class=\"sp\"></span>' +",
    "(c.need || wait.length ? tab('shot', 'By shot', c.got + ' of ' + c.need) : '') + (ckn.m ? tab('ck', 'Checklists', ckn.n + ' of ' + ckn.m) : '') + '<span class=\"sp\"></span>' +")
sub("    (S.gmode === 'shot' ? '<div id=\"gal\">' + byShotHtml(p) + '</div>' : filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div>' + ccSecHtml(p)) + '</main>' + tabbar();\n}\n/* the job's status bar",
    "    (S.gmode === 'shot' ? '<div id=\"gal\">' + (S.ckHub ? ckHubHtml(p) : byShotHtml(p)) + '</div>' : filtChips() + '<div id=\"gal\">' + galleryHtml() + '</div>' + ccSecHtml(p)) + '</main>' + tabbar();\n  ckFocusSoon();\n}\n/* the job's status bar")

# 7. By shot rows carry their key; in the hub each trade is a titled list with its own count, and the button says Take it
sub("function byShotHtml(p){\n", "function byShotHtml(p, hub){\n")
sub("  html = '<div class=\"sdone\"><b>' + got + ' of ' + need.length + ' done</b>",
    "  var per = {}; if(hub) ckLists(p).forEach(function(l){ if(l.kind === 'shots') per[l.trade] = l; });\n"
    "  html = '<div class=\"sdone\"><b>' + (hub ? 'Shots: ' : '') + got + ' of ' + need.length + ' done</b>")
sub("    if(Object.keys(many).length > 1 && x.trade !== last){ html += '<p class=\"trade\">' + esc(x.trade) + '</p>'; last = x.trade; }",
    "    if((hub || Object.keys(many).length > 1) && x.trade !== last){ html += '<p class=\"trade\">' + esc(x.trade) + (hub ? ' shot list ' + (per[x.trade] ? '<span class=\"ckof\">' + per[x.trade].got + ' of ' + per[x.trade].n + ' done</span>' : '') : '') + '</p>'; last = x.trade; }")
sub("    html += '<div class=\"lrow srow\">' + (why != null ? cantTick() : tickHtml(on))",
    "    html += '<div class=\"lrow srow' + (hub && S.ckFocus === x.key ? ' focus' : '') + '\" data-skey=\"' + esc(x.key) + '\">' + (why != null ? cantTick() : tickHtml(on))")
sub("(cam ? ICON.cam + 'Take' : ICON.img + 'Upload') + '</button>') + '</div>';",
    "(cam ? ICON.cam + (hub ? 'Take it' : 'Take') : ICON.img + 'Upload') + '</button>') + '</div>';")

# 8. the phone's hub: the gallery page in its Checklists mode
sub("  app.innerHTML = '<main class=\"wrap\"><div class=\"top back\"><button class=\"iconbtn\" data-go=\"profile\" aria-label=\"Back to ' + esc(p.name || 'client') + '\">' + ICON.back + '</button><h1>Photos</h1></div>' +",
    "  if(S.ckHub && S.gmode === 'shot'){   /* perch 32 */\n"
    "    app.innerHTML = '<main class=\"wrap\"><div class=\"top back\"><button class=\"iconbtn\" data-go=\"profile\" aria-label=\"Back to ' + esc(p.name || 'client') + '\">' + ICON.back + '</button><h1>Checklists</h1></div>' +\n"
    "      '<span class=\"addr\" style=\"min-height:24px\">' + esc([p.name, street(p)].filter(Boolean).join(' · ')) + '</span><div id=\"gal\">' + ckHubHtml(p) + '</div></main>' + tabbar();\n"
    "    return ckFocusSoon();\n"
    "  }\n"
    "  app.innerHTML = '<main class=\"wrap\"><div class=\"top back\"><button class=\"iconbtn\" data-go=\"profile\" aria-label=\"Back to ' + esc(p.name || 'client') + '\">' + ICON.back + '</button><h1>Photos</h1></div>' +")

# 9. navigation: open a client resets the mode; go('checks') and go('checklists'); the gallery's own modes leave it
sub("S.pid = pid; S.photos = []; S.total = 0; S.filt = MARKS[filt] ? filt : 'all'; S.gmode = 'day'; S.shot = null;",
    "S.pid = pid; S.photos = []; S.total = 0; S.filt = MARKS[filt] ? filt : 'all'; S.gmode = 'day'; S.ckHub = false; S.ckFocus = null; S.shot = null;")
sub("  if(where !== 'profile' && where !== 'chat' && where !== 'gallery' && where !== 'shots') NAVSEQ++;",
    "  if(where !== 'profile' && where !== 'chat' && where !== 'gallery' && where !== 'shots' && where !== 'checks') NAVSEQ++;")
sub("  else if(where === 'gallery'){ S.gmode = 'day'; renderGallery(); window.scrollTo(0, 0); }\n"
    "  else if(where === 'shots'){ S.gmode = 'shot'; S.filt = 'all'; renderGallery(); window.scrollTo(0, 0); }\n",
    "  else if(where === 'gallery'){ S.gmode = 'day'; S.ckHub = false; renderGallery(); window.scrollTo(0, 0); }\n"
    "  else if(where === 'shots'){ S.gmode = 'shot'; S.ckHub = false; S.filt = 'all'; renderGallery(); window.scrollTo(0, 0); }\n"
    "  else if(where === 'checks'){ S.gmode = 'shot'; S.ckHub = true; S.ckFocus = what || null; S.ckScrolled = null; S.filt = 'all'; window.scrollTo(0, 0); renderGallery(); }   /* perch 32 */\n"
    "  else if(where === 'checklists'){ S.pid = null; renderCkAll(); window.scrollTo(0, 0); }   /* perch 32 */\n")
sub("  if(t.dataset.gmode){ S.gmode = t.dataset.gmode; if(S.gmode === 'shot') S.filt = 'all'; return renderGallery(); }",
    "  if(t.dataset.gmode){ S.gmode = t.dataset.gmode; S.ckHub = false; if(S.gmode === 'shot') S.filt = 'all'; return renderGallery(); }\n"
    "  if(t.dataset.ckshot) return go('checks', t.dataset.ckshot);   /* perch 32: \"N shots missing\" opens the hub on the first one */\n"
    "  if(t.dataset.ckpid){ var kp = t.dataset.ckpid; S.from = 'checklists'; await openClient(kp); if(S.pid === kp && S.view === 'profile') go('checks'); return; }\n"
    "  if(t.id === 'ckDone'){ S.ckAllDone = !S.ckAllDone; return renderCkAll(); }")
sub("[data-gmode],[data-shot],[data-mshow],[data-jb],#shoot,",
    "[data-gmode],[data-shot],[data-ckshot],[data-ckpid],#ckDone,[data-mshow],[data-jb],#shoot,")
sub("  else if(v === 'ccjobs') renderCcJobs(); else if(v === 'ccjob') renderCcJob();   /* perch 30 */\n  else return paintChat();",
    "  else if(v === 'ccjobs') renderCcJobs(); else if(v === 'ccjob') renderCcJob();   /* perch 30 */\n  else if(v === 'checklists') renderCkAll();   /* perch 32 */\n  else return paintChat();")
# the "Can't take" notes arrive after start-up: the all-jobs page counts them too
sub("if(S.view === 'profile' || S.view === 'gallery') profilePaint(); } }, function(){}); }catch(e){}",
    "if(S.view === 'profile' || S.view === 'gallery') profilePaint(); else if(S.view === 'checklists') rerender(); } }, function(){}); }catch(e){}")

with io.open(path + '.tmp', 'w', encoding='utf-8', newline='') as f:
    f.write(src)
import os
os.replace(path + '.tmp', path)
print('perch 32 patched:', path)
