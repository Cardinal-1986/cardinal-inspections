# patch_perch14.py: perch 14, "fix what is still broken + CompanyCam colours".
#   1  the whole app on CompanyCam's palette (navy chrome, light page, blue main buttons and links, teal tint on the row
#      picked, red count badges, the brand yellow); theme-color and the manifest follow; every text pair 4.5:1 or more
#   2  the gallery filters read the whole job from the database (50 at a time, "Show earlier"), each chip with its count
#   3  no screen sticks on "Loading...": a failed or slow load (about 10 s) shows a plain line with Retry
#   4  a phone number finds its client, typed with or without dashes, spaces, dots or brackets
#   5  44px tap targets (By day / By shot, "All", map pins, map zoom) and an 11px text floor
#   6  "Soon" reads plainly; one message everywhere: "Coming soon: <feature>."
#   7  Esc at a computer closes the top-most sheet, drawer, viewer or dialog, one per press
#   8  the status bar: six equal columns, dots above the line, a tick when done, a ring round the step now,
#      "Got as far as <step>" when lost or on hold
#   9  icons: Send is a paper plane, Team chat two bubbles with a "Staff only" tag
#  10  Nearby never hides a starred or recent client with no map point; the camera's chooser says "Nearest first" and
#      "You're at <street>" only when true
#  11  at a computer a file dragged over Show a customer is refused quietly
#  12  a reload that brings Show a customer back shows "Opening..." on the cover until the client is ready
# And ten found by the review of this build: a job lost or on hold after Approved or Scheduled reads that stage; Nearby
#   with 12 or more saved points still shows the starred and most recent clients with none; the hint text in search and
#   message boxes is the muted ink (Safari's own grey was 2.35:1); the status bar's labels never meet under 370px; a
#   number partly typed after +1 finds its client; no chat count of 0 while the chat loads; the viewer's five actions fit
#   a 320px phone; at a computer a page picked while a client loads stays; a failed chat read keeps the messages shown;
#   a photo added after the photos failed to load brings the counts back
# Usage (from the repo root): python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch14.py [base-dir]
#   base-dir (optional) holds the perch 13g originals (index.html, manifest.json, gate_perch1.mjs,
#   cardinal_build_log.md); run against it again, it writes the same bytes. Writes are atomic and LF only.
import io, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else None
NBSP, CR = chr(0xA0), chr(13)
U = chr(92) + 'u'   # a JS unicode escape, built so this file never holds one

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_MAN = os.path.join(REPO, 'perch', 'manifest.json')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(REPO, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp14'
    with io.open(tmp, 'w', encoding='utf-8', newline='') as f:
        f.write(s)
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    return s.replace(a, b)


# ------------------------------------------------------------------------------------------------ index.html
h = load(src(T_HTML, 'index.html'))
nb0 = h.count(NBSP)
assert 'perch 13g' in h and 'perch 14' not in h

h = sub(h, '<meta name="theme-color" content="#FAF9F5">', '<meta name="theme-color" content="#192D43">')
h = sub(h, '  A control whose feature is not built yet is drawn dimmed with "Soon" and does nothing else.',
        '  A control whose feature is not built yet carries a "Soon" tag and, tapped, only says "Coming soon: ...".')

# the style block: palette, global swaps, then the specific rules
i0, i1 = h.index('<style>'), h.index('</style>')
css, rest_a, rest_b = h[i0:i1], h[:i0], h[i1:]

css = sub(css, '  --slate:#2C3742; --bg:#F3F1EC; --page:#FAF9F5; --card:#ffffff; --line:#E7E3DB; --ink:#1E2328; --muted:#5B646E;\n'
               '  --done:#1F6B3A; --now:#E0A400; --wait:#D9D5CC; --blue:#2F6FB3; --teal:#1E8A8A; --amber-bg:#FFF0B8; --amber-ink:#5C4700;\n',
          '  --slate:#192D43; --bg:#EBEFF5; --page:#F5F7FA; --card:#ffffff; --line:#DCE1E7; --ink:#142334; --muted:#4D5A68;\n'
          '  --done:#1F6B3A; --now:#FFD000; --wait:#C3C8CC; --blue:#0967D2; --teal:#1E8A8A; --amber-bg:#FFF0B8; --amber-ink:#5C4700;\n'
          '  /* perch 14: CompanyCam\'s palette: navy chrome, blue main buttons and links, red counts, the brand yellow */\n'
          '  --navy:#192D43; --primary:#0967D2; --primary-dk:#0552B5; --muted2:#8191A2; --red:#EF4E4E; --red-ink:#CF1124; --yellow:#FFD000; --tealtint:rgba(12,232,214,.16); --r:8px;\n')
css = sub(css, 'rgba(30,35,40,', 'rgba(20,35,52,', 15)
css = sub(css, 'rgba(17,20,23,', 'rgba(13,27,42,', 3)
css = sub(css, 'rgba(11,13,15,', 'rgba(13,27,42,', 3)
css = sub(css, '#0B0D0F', '#0D1B2A', 2)
css = sub(css, '#1A1E22', '#14273A', 1)
css, nr = re.subn(r'border-radius:(?:10|12|14|16)px', 'border-radius:8px', css)
assert nr == 50, nr
css = sub(css, 'border-radius:20px 20px 0 0', 'border-radius:12px 12px 0 0')
css = sub(css, 'max-height:80vh;border-radius:20px;', 'max-height:80vh;border-radius:12px;')
css = sub(css, 'border:2px dashed var(--slate);border-radius:20px;', 'border:2px dashed var(--slate);border-radius:12px;')
css = sub(css, 'border:2px dashed #C9A227;background:#FFF8DC', 'border:2px dashed #9C7C00;background:#FFF8DC')
css = sub(css, '.pstar[aria-pressed="true"] svg{fill:#F5B301;stroke:#fff}', '.pstar[aria-pressed="true"] svg{fill:#FFD000;stroke:#fff}')
css = sub(css, '.hsec button{min-height:44px;border:0;', '.hsec button{min-height:44px;min-width:44px;border:0;')
css = sub(css, '.soon{opacity:.45}\n'
               '.soon:after{content:"Soon";position:absolute;top:-4px;right:-2px;font:700 11.5px var(--body);background:var(--bg);border:1px solid var(--line);color:var(--ink);padding:1px 5px;border-radius:8px;opacity:1}\n',
          '/* perch 14: a Soon control is not faded: its label reads at full strength and a yellow tag says Soon */\n'
          '.soon{opacity:1;color:var(--muted)}\n'
          '.soon:after{content:"Soon";position:absolute;top:-6px;right:-4px;font:700 11.5px/1.3 var(--body);background:var(--yellow);border:0;color:var(--ink);padding:1px 6px;border-radius:6px;opacity:1;pointer-events:none}\n')
TICK = ("url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='m5 12.5 4.5 4.5L19 7.5' "
        "fill='none' stroke='%23fff' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")")
css = sub(css, '.bar{display:flex;margin:12px -4px 2px}\n'
               '.step{flex:1;text-align:center;position:relative;font-size:11px;line-height:1.2;color:var(--muted);padding-top:22px}\n'
               '.step:before{content:"";position:absolute;top:7px;left:-50%;right:50%;height:2px;background:var(--wait)}\n'
               '.step:first-child:before{display:none}\n'
               '.step:after{content:"";position:absolute;top:1px;left:50%;margin-left:-7px;width:14px;height:14px;border-radius:50%;background:var(--wait);box-shadow:0 0 0 2px var(--card);z-index:1}\n'
               '.step.done:after{background:var(--done);box-shadow:0 0 0 2px var(--card),0 0 0 3.5px var(--done)}\n'
               '.step.done:before,.step.now:before{background:var(--done)}\n'
               '.step.now:after{background:var(--now);box-shadow:0 0 0 2px var(--card),0 0 0 3.5px var(--now)}\n'
               '.step.now{color:var(--ink);font-weight:700}\n'
               '.bar.off .step:after,.bar.off .step:before{background:var(--wait)!important;box-shadow:0 0 0 2px var(--card)!important}\n',
          '/* perch 14: six equal columns. Each dot sits above the line: a tick in a step done, a dark ring round the step now\n'
          '   (the brand yellow), grey still to come. A label wraps inside its own column, so it never meets the next one */\n'
          '.bar{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));margin:12px -8px 2px}\n'
          '.step{min-width:0;text-align:center;position:relative;font-size:11px;line-height:1.2;color:var(--muted);padding:24px 1px 0}\n'
          '.step:before{content:"";position:absolute;top:7px;left:-50%;right:50%;height:2px;background:var(--wait)}\n'
          '.step:first-child:before{display:none}\n'
          '.step:after{content:"";position:absolute;top:0;left:50%;margin-left:-8px;width:16px;height:16px;border-radius:50%;background:var(--wait);box-shadow:0 0 0 2px var(--card);z-index:1}\n'
          '.step.done:after{background:var(--done) ' + TICK + ' center/11px 11px no-repeat}\n'
          '.step.done:before,.step.now:before{background:var(--done)}\n'
          '.step.now:after{background:var(--now);box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--ink)}\n'
          '.step.now{color:var(--ink);font-weight:700}\n'
          '/* lost or on hold: the steps it reached are ticked in grey */\n'
          '.bar.off .step:before{background:var(--wait)}\n'
          '.bar.off .step.done:before{background:var(--muted2)}\n'
          '.bar.off .step.done:after{background-color:var(--muted2)}\n')
css = sub(css, '.seg button{min-height:38px;', '.seg button{min-height:44px;')
css = sub(css, '.seg button[aria-pressed="true"]{background:var(--slate);color:#fff}',
          '.seg button[aria-pressed="true"]{background:var(--card);color:var(--navy);box-shadow:inset 0 0 0 1px var(--primary)}')
css = sub(css, 'background:var(--now);color:#2B2100;', 'background:var(--now);color:var(--ink);')
css = sub(css, '.cmsg.me{align-self:flex-end;background:#EAF0F6;border-color:#D5DFEA}', '.cmsg.me{align-self:flex-end;background:#E6F0FC;border-color:#B9D6F7}')
css = sub(css, '.msg{margin:12px 0 0;min-height:22px;color:#8A1F1F;', '.msg{margin:12px 0 0;min-height:22px;color:var(--red-ink);')
css = sub(css, '.vact.soon:after{background:#2A2F35;border-color:#3A4047;color:#fff;top:0;right:4px}',
          '.vact.soon:after{top:-10px;right:0}\n.vact.soon{color:#C3C8CC}')
css = sub(css, 'background:rgba(250,249,245,.94);', 'background:rgba(245,247,250,.94);')
css = sub(css, '@media (hover:hover){ .dbtn:not(.soon):hover{border-color:#C4BDB1} .dbtn.solid:not(.soon):hover{background:#3A4754} }',
          '@media (hover:hover){ .dbtn:not(.soon):hover{border-color:#8191A2} .dbtn.solid:not(.soon):hover{background:var(--primary-dk)} #call.dbtn.solid:not(.soon):hover{background:#243D57} }')
css = sub(css, '.ctable th{background:#F6F4EF;', '.ctable th{background:#F5F7FA;')
css = sub(css, '.ctable tbody tr:hover td{background:#F8F6F1}', '.ctable tbody tr:hover td{background:#F5F7FA}')
css = sub(css, '.dview .vkeys{margin-left:auto;color:#AEB6BE;', '.dview .vkeys{margin-left:auto;color:#C3C8CC;')
css = sub(css, 'background:rgba(44,55,66,.2);pointer-events:none}', 'background:rgba(25,45,67,.2);pointer-events:none}')
css = sub(css, 'border:1px dashed #B5AD9F;', 'border:1px dashed #8191A2;')
css = sub(css, 'outline:3px solid #8FB8E8;', 'outline:3px solid #7FB3F0;')
css = sub(css, 'border:1.5px dashed #1E2328}', 'border:1.5px dashed #142334}')
css = sub(css, 'background:#fff;color:#111417;', 'background:#fff;color:#142334;')
css = sub(css, '.cmpcap span{color:#B8BEC4;', '.cmpcap span{color:#C3C8CC;')
css = sub(css, '.pth.lite,.pnone.lite{color:#3D444B;', '.pth.lite,.pnone.lite{color:#4D5A68;')

CSS14 = r'''/* ---- perch 14 (5 Dec 2026): CompanyCam's colours. Navy chrome (the computer's side panel, the phone's menu), a light
   page, white cards, blue main buttons and links, a teal tint on the row picked, red count badges, the brand yellow for
   Soon and the step now. Every text on its background is 4.5:1 or more ---- */
.primary,.chatsend button,.pick .big.solid,.showc,.okbtns .okask,.shoot,.cardcam,.mapcard button.go,.scdir,.dbtn.solid,.dtabs #upBtn{background:var(--primary);border-color:var(--primary);color:#fff}
#call.dbtn.solid,.act4.solid span.o{background:var(--navy);border-color:var(--navy);color:#fff}
a.addr,.hsec button,.ghead .gbtns button{color:var(--primary)}
.tab[aria-current="page"]{color:var(--primary)}
.chip[aria-pressed="true"],.dmain .hsec .chips .chip[aria-pressed="true"]{background:var(--bg);color:var(--navy);border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.act4.nophone{color:var(--muted)}
.act4.nophone span.o{background:var(--bg);color:var(--muted)}
#chatcount{background:var(--red-ink);color:#fff;font-weight:700}
#chatcount.z{background:var(--bg);color:var(--muted)}
.okh span{background:var(--red-ink);color:#fff}
.mrow .n.alert{background:var(--red-ink);color:#fff;border-radius:10px;padding:1px 8px;font-weight:700}
.staffonly{flex:none;display:inline-block;font:700 11.5px/1.3 var(--body);color:var(--muted);background:var(--card);border:1px solid var(--line);border-radius:6px;padding:1px 6px}
.chathead{align-items:center}
.chathead b{display:inline-flex;align-items:center;gap:8px}
.chathead b svg{width:20px;height:20px}
.drawer{background:var(--navy);color:#fff}
.drawer.side{border-right-color:var(--navy)}
.drawer .who small,.drawer .lab,.drawer .dnone,.drawer .drow small,.drawer .mrow .n,.drawer .soon{color:#B4C0CD}
.drawer .who .av{background:rgba(255,255,255,.14);color:#fff}
.drawer .drow[aria-current="true"],.drawer .mrow[aria-current="page"]{background:var(--tealtint);box-shadow:inset 3px 0 0 #0CE8D6}
@media (hover:hover){ .drawer .drow:not([aria-current]):hover,.drawer .mrow:not([aria-current]):hover{background:rgba(255,255,255,.07)} }
.drawer .chip{background:transparent;color:#fff;border-color:rgba(255,255,255,.3)}
.drawer .chip[aria-pressed="true"]{background:var(--bg);color:var(--navy);border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.drawer .dchips select{background:transparent;color:#fff;border-color:rgba(255,255,255,.3)}
.drawer .dchips select option{background:#fff;color:#142334}
.drawer.side .bot{border-top-color:rgba(255,255,255,.14)}
.drawer :focus-visible{outline-color:#0CE8D6}
.signin .msg{color:var(--red-ink)}
.drawer .mrow .n.alert{background:var(--red-ink);color:#fff}
/* perch 14: the map's zoom buttons are 44px */
#pmap .leaflet-bar a{display:block;width:44px;height:44px;line-height:44px;font-size:22px;text-align:center}
/* perch 14: a load that failed or is taking too long: a plain line with Retry */
.lfail{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 12px;color:var(--ink)}
.retry{min-height:44px;min-width:88px;padding:0 16px;border:1px solid var(--primary);border-radius:8px;background:var(--card);color:var(--primary);font-weight:700}
.mapnote .lfail{justify-content:flex-start;padding:4px 0}
/* perch 14: a reload bringing Show a customer back: "Opening..." on the cover until the client is ready */
.scopen{position:fixed;left:0;right:0;top:40%;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 20px;color:var(--muted);font-weight:600;font-size:15px}
.scopen .lfail{padding:0}
.spin{flex:none;width:18px;height:18px;border-radius:50%;border:2.5px solid var(--line);border-top-color:var(--primary);animation:perchspin .8s linear infinite}
@keyframes perchspin{to{transform:rotate(360deg)}}
'''
css = sub(css, 'html:has(body.scs-on){overscroll-behavior-y:none}\n', 'html:has(body.scs-on){overscroll-behavior-y:none}\n' + CSS14)
h = rest_a + css + rest_b

# ------------------------------------------------------------------------------------------------ the script
h = sub(h, "var PERCH_BUILD = 'perch 13g · past jobs · 2026-12-05';", "var PERCH_BUILD = 'perch 14 · colours and fixes · 2026-12-05';")

# 9. icons: Send is a paper plane; Team chat is two bubbles (the homeowner Text keeps its one bubble)
h = sub(h, """  send: svg('<circle cx="6" cy="12" r="2.500"/><circle cx="17" cy="6" r="2.500"/><circle cx="17" cy="18" r="2.500"/><path d="m8.200 10.900 6.600-3.700M8.200 13.100l6.600 3.700"/>'),""",
        """  send: svg('<path d="M21 3 3 10.5l7.5 3 3 7.5z"/><path d="M21 3 10.5 13.5"/>'),
  chat: svg('<path d="M3 4.5h12v8.5H8.5L5 15.5V13H3z"/><path d="M17 8.5h4V17h-2v2.5L15.5 17H10v-2"/>'),""")

# 3. the loaders: failHtml / track, before the data section
LOADERS = r'''/* ---- perch 14: no screen sticks on "Loading…". A load that fails, or takes longer than about ten seconds, shows a
   plain line with Retry (failHtml); a later success replaces the line. S.lerr says which loads show that line */
S.lerr = {}; S.fc = {}; S.fp = null; S.ftotal = 0; S.pbusy = false; S.chatBusy = false;
var LSEQ = {}, RECP = null, BOOTSEQ = 0, OPENSEQ = 0, FSEQ = 0;
function loadMs(){ return +window.PERCH_LOAD_MS || 10000; }
function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
function withTimeout(p, ms){ return new Promise(function(res, rej){ var t = setTimeout(function(){ rej(new Error('timeout')); }, ms || loadMs());
  Promise.resolve(p).then(function(v){ clearTimeout(t); res(v); }, function(e){ clearTimeout(t); rej(e); }); }); }
/* runs p; on an error, or when it is still going after loadMs(), S.lerr[key] is set and paint() runs; a success (also a
   late one) clears it and paint() runs again. Never rejects. A newer track() of the same key replaces an older one */
function track(key, p, paint){
  var my = LSEQ[key] = (LSEQ[key] || 0) + 1, run = function(){ try{ paint(); }catch(e){} };
  var t = setTimeout(function(){ if(LSEQ[key] !== my) return; S.lerr[key] = 'slow'; run(); }, loadMs());
  return Promise.resolve(p).then(function(v){ clearTimeout(t); if(LSEQ[key] === my){ delete S.lerr[key]; run(); } return v; },
    function(){ clearTimeout(t); if(LSEQ[key] === my){ S.lerr[key] = 'fail'; run(); } });
}
function failHtml(key, text, tag){ tag = tag || 'div'; return '<' + tag + ' class="empty lfail" role="alert"><span>' + esc(text) + '</span><button class="retry" data-retry="' + key + '">Retry</button></' + tag + '>'; }
/* 6. one message for every control that is not built yet */
function soonSay(x){ x = String(x || '').trim(); return 'Coming soon: ' + x.charAt(0).toLowerCase() + x.slice(1) + '.'; }

/* ---- data --------------------------------------------------------------------------------- */
async function loadClients(){'''
h = sub(h, '/* ---- data --------------------------------------------------------------------------------- */\nasync function loadClients(){', LOADERS)

# recents: read through track(); a failure no longer reads as "No photos yet"
h = sub(h, '''  S.recents = groups;
}
''', '''  S.recents = groups;
}
function recentsPaint(){ var u = document.getElementById('hupd'); if(u && S.view === 'home') u.innerHTML = updatesHtml(5); if(S.view === 'recents') renderRecents(); }
/* perch 14: Home and Recents ask for the newest photos when they have none; after a failure only Retry (or opening
   Recents) asks again */
function recentsSoon(force){
  if(S.recents != null || RECP || (S.lerr.recents === 'fail' && !force)) return RECP;
  var p = RECP = track('recents', loadRecents(), recentsPaint).then(function(){ if(RECP === p) RECP = null; });
  return p;
}
''')

# the menu: a Soon row says so; the To OK count is a red badge
h = sub(h, """(n != null ? '<span class="n">' + n + '</span>' : '')""",
        """(n != null ? '<span class="n' + (attrs.indexOf('data-go="took"') !== -1 ? ' alert' : '') + '">' + n + '</span>' : '')""")
h = sub(h, """row(ICON.list, 'Checklists', 'data-soon="1" aria-disabled="true"')""", """row(ICON.list, 'Checklists', 'data-soon="Checklists" aria-disabled="true"')""")
h = sub(h, """row(ICON.star, 'Showcase', 'data-soon="1" aria-disabled="true"')""", """row(ICON.star, 'Showcase', 'data-soon="Showcase" aria-disabled="true"')""")
h = sub(h, """    var t = e.target.closest('[data-go]'); if(!t) return; closeOver(); go(t.dataset.go, t.dataset.what); });""",
        """    var sn = e.target.closest('[data-soon]'); if(sn) return toast(soonSay(sn.dataset.soon));
    var t = e.target.closest('[data-go]'); if(!t) return; closeOver(); go(t.dataset.go, t.dataset.what); });""")

# 4. search: a phone number typed any way finds its client
h = sub(h, """function shownClients(){
  var q = S.q.trim().toLowerCase();
  var r = S.clients.filter(function(p){
    if(S.stage && stepName(p) !== S.stage) return false;
    return !q || [p.name, p.address, p.street, p.city, p.phone].join(' ').toLowerCase().indexOf(q) !== -1;
  });""", r"""/* perch 14: a search matches the name, address, town or phone as typed; and when it is only digits and phone marks
   (dashes, spaces, dots, brackets, a plus) with 3 digits or more, the digits are compared with the phone's digits */
function qHit(p, q){
  if(!q) return true;
  if([p.name, p.address, p.street, p.city, p.phone].join(' ').toLowerCase().indexOf(q) !== -1) return true;
  if(!/^[\d\s().+\-]+$/.test(q)) return false;
  var d = q.replace(/\D/g, ''), ph = String(p.phone || '').replace(/\D/g, '');
  if(d.length < 3 || !ph) return false;
  if(ph.length === 11 && ph.charAt(0) === '1') ph = ph.slice(1);
  if(d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
  return ph.indexOf(d) !== -1;
}
function shownClients(){
  var q = S.q.trim().toLowerCase();
  var r = S.clients.filter(function(p){
    if(S.stage && stepName(p) !== S.stage) return false;
    return qHit(p, q);
  });""")

# 10. Nearby never hides a client
h = sub(h, """  if(k === 'nearby' && S.here) r = r.filter(function(p){ return milesTo(p) != null; }).sort(function(a, b){ return milesTo(a) - milesTo(b); });
  else r = r.slice().sort(function(a, b){ var x = last(a), y = last(b); return x === y ? 0 : (x < y ? 1 : -1); });
  var f = favs(); if(f.length){ var on = [], off = []; r.forEach(function(p){ (f.indexOf(String(p.id)) !== -1 ? on : off).push(p); }); r = on.concat(off); }
""", """  var byLast = function(a, b){ var x = last(a), y = last(b); return x === y ? 0 : (x < y ? 1 : -1); };
  var f = favs(), favFirst = function(a){ if(!f.length) return a; var on = [], off = []; a.forEach(function(p){ (f.indexOf(String(p.id)) !== -1 ? on : off).push(p); }); return on.concat(off); };
  /* perch 14: Nearby never hides a client. Those with a saved map point come first, nearest first; then the rest (no
     distance), most recent first. A starred client leads its group */
  if(k === 'nearby' && S.here){
    var at = r.filter(function(p){ return milesTo(p) != null; }).sort(function(a, b){ return milesTo(a) - milesTo(b); });
    var no = r.filter(function(p){ return milesTo(p) == null; }).sort(byLast);
    r = favFirst(at).concat(favFirst(no));
  } else r = favFirst(r.slice().sort(byLast));
""")

# Home asks for the Updates itself (also after a photo was added, which clears them)
h = sub(h, "  if(S.recents == null) return '<div class=\"empty\" style=\"padding:22px 8px\">Loading" + U + "2026</div>';",
        "  if(S.recents == null) return S.lerr.recents ? failHtml('recents', 'Couldn’t load the updates.') : '<div class=\"empty\" style=\"padding:22px 8px\">Loading…</div>';")
h = sub(h, '  ensureCovers();\n}\n', '  ensureCovers(); recentsSoon();\n}\n', 2)

# 8. the status bar
h = sub(h, """function barHtml(p, ev){
  var i = stepOf(p, ev), off = offWord(p);
  return '<div class="bar' + (off ? ' off' : '') + '" role="img" aria-label="' + esc(off ? off + '. Reached ' + STEPS[i] : 'Step ' + (i + 1) + ' of 6: ' + STEPS[i]) + '">' +
    STEPS.map(function(s, k){ return '<span class="step' + (k < i ? ' done' : k === i ? ' now' : '') + '">' + s + '</span>'; }).join('') + '</div>' +
    (off ? '<p class="offnote">' + off + '</p>' : '');
}""", """/* perch 14: lost or on hold, the steps it reached are ticked in grey and the line under the bar says how far it got */
function barHtml(p, ev){
  var i = stepOf(p, ev), off = offWord(p);
  return '<div class="bar' + (off ? ' off' : '') + '" role="img" aria-label="' + esc(off ? off + '. Got as far as ' + STEPS[i] : 'Step ' + (i + 1) + ' of 6: ' + STEPS[i]) + '">' +
    STEPS.map(function(s, k){ return '<span class="step' + (off ? (k <= i ? ' done' : '') : k < i ? ' done' : k === i ? ' now' : '') + '">' + s + '</span>'; }).join('') + '</div>' +
    (off ? '<p class="offnote">Got as far as ' + esc(STEPS[i]) + '</p>' : '');
}""")

# 2. the filters read the whole job
h = sub(h, """function filtered(){
  if(S.filt === 'all') return S.photos;
  if(S.filt === 'insp'){ var ids = inspIds(); return S.photos.filter(function(x){ return ids.indexOf(String(x.id)) !== -1; }); }
  return S.photos.filter(function(x){ return x.stage_mark === S.filt; });
}
function filtChips(){
  var c = function(k, label){ return '<button class="chip" data-filt="' + k + '" aria-pressed="' + (S.filt === k) + '">' + label + '</button>'; };
  return '<div class="chips" role="group" aria-label="Show">' + c('all', 'All ' + S.total) + c('before', 'Before') + c('build', 'Build') + c('after', 'After') + c('insp', 'Insp.') + '</div>';
}
function galleryHtml(limitDays){
  var rows = filtered();
  if(!S.photos.length) return""", """/* perch 14: a filter (Before, Build, After, Insp.) reads the whole job from the database, 50 at a time with "Show
   earlier", into S.fp (S.ftotal in all); each chip carries its count, read with the job (S.fc) */
function filtered(){
  if(S.filt === 'all') return S.photos;
  return S.fp || [];
}
function filtWord(){ return S.filt === 'insp' ? 'inspection' : MARKS[S.filt] || ''; }
/* the whole-job total, or nothing while the photos are loading or failed (never a 0 that is not known) */
function ptot(){ return S.pbusy || S.lerr.photos ? null : S.total; }
function filtChips(){
  var c = function(k, label){ var n = k === 'all' ? ptot() : S.fc[k]; return '<button class="chip" data-filt="' + k + '" aria-pressed="' + (S.filt === k) + '">' + label + (n != null ? ' ' + n : '') + '</button>'; };
  return '<div class="chips" id="filts" role="group" aria-label="Show">' + c('all', 'All') + c('before', 'Before') + c('build', 'Build') + c('after', 'After') + c('insp', 'Insp.') + '</div>';
}
/* photo ids are uuids; an inspection-photo id that is not one is never sent to the database */
function uuidish(x){ return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x)); }
async function loadCounts(pid){
  var ids = inspIds().filter(uuidish), ks = ['before', 'build', 'after', 'insp'];
  var one = async function(k){
    if(k === 'insp' && !ids.length) return 0;
    var q = sb.from('project_photos').select('id', { count: 'exact', head: true }).eq('project_id', pid);
    var r = await (k === 'insp' ? q.in('id', ids) : q.eq('stage_mark', k));
    if(r.error) throw r.error;
    return typeof r.count === 'number' ? r.count : null;
  };
  var out = await Promise.all(ks.map(function(k){ return one(k).catch(function(){ return null; }); }));
  if(pid !== S.pid) return;
  ks.forEach(function(k, i){ S.fc[k] = out[i]; });
}
async function loadFilt(pid, k, before){
  var seq = FSEQ, ids = k === 'insp' ? inspIds().filter(uuidish) : null;
  if(k === 'insp' && !ids.length){ if(!before && pid === S.pid && S.filt === k && seq === FSEQ){ S.fp = []; S.ftotal = 0; S.fc.insp = 0; } return; }
  var q = sb.from('project_photos').select(PCOLS, { count: 'exact' }).eq('project_id', pid);
  q = k === 'insp' ? q.in('id', ids) : q.eq('stage_mark', k);
  if(before) q = q.lte('created_at', before);
  var r = await q.order('created_at', { ascending: false }).limit(before ? PAGE + 5 : PAGE);
  if(r.error) throw r.error;
  var rows = await sign(r.data || []);
  if(pid !== S.pid || S.filt !== k || seq !== FSEQ) return;
  if(!before){ S.fp = rows; S.ftotal = typeof r.count === 'number' ? r.count : rows.length; S.fc[k] = S.ftotal; return; }
  var have = {}; (S.fp || []).forEach(function(x){ have[x.id] = 1; });
  var older = rows.filter(function(x){ return !have[x.id]; }).slice(0, PAGE);
  if(!older.length) S.ftotal = (S.fp || []).length;
  S.fp = (S.fp || []).concat(older);
}
function filtSoon(){
  var pid = S.pid, k = S.filt; if(!pid || k === 'all') return Promise.resolve();
  FSEQ++; S.fp = null; S.ftotal = 0; delete S.lerr.filt;
  return track('filt', loadFilt(pid, k), function(){ if(pid === S.pid && S.filt === k) galPaint(); });
}
/* the photo grid and its chips, drawn again where they are (the phone's client page and gallery, the computer's Photos tab) */
function galPaint(){
  var g = document.getElementById('gal'); if(g && ((S.view === 'profile' && !isDesk()) || S.gmode !== 'shot')) g.innerHTML = galleryHtml();
  var f = document.getElementById('filts'); if(f) f.outerHTML = filtChips();
}
function galleryHtml(limitDays){
  if(S.lerr.photos && !S.photos.length) return failHtml('photos', 'Couldn’t load the photos.');
  if(S.pbusy && !S.photos.length) return '<div class="empty">Loading the photos…</div>';
  if(S.filt !== 'all' && S.fp == null) return S.lerr.filt ? failHtml('filt', 'Couldn’t load the ' + filtWord() + ' photos.') : '<div class="empty">Loading the ' + filtWord() + ' photos…</div>';
  var rows = filtered();
  if(!S.photos.length && !rows.length) return""")
h = sub(h, "  var left = Math.max(0, S.total - S.photos.length);\n",
        "  var left = S.filt === 'all' ? Math.max(0, S.total - S.photos.length) : Math.max(0, S.ftotal - rows.length);\n")

# the client page: Call and Text navy, No phone plain, the Soon wording, Team chat with its own icon and tag
h = sub(h, """'<span class="act4 solid" style="opacity:.35"><span class="o">' + ICON.phone + '</span>No phone</span>'""",
        """'<span class="act4 nophone"><span class="o">' + ICON.phone + '</span>No phone</span>'""")
h = sub(h, 'data-soon="Text from the company number"', 'data-soon="Texting from the company number"', 2)
h = sub(h, 'data-soon="Send to the homeowner"', 'data-soon="Sending to the homeowner"', 4)
h = sub(h, 'data-soon="Add to a report"', 'data-soon="Adding to a report"', 2)
h = sub(h, """(isDesk() ? '' : '<button class="chatrow" data-go="chat">' + ICON.text + '<b>Team chat</b><span id="chatcount">' + S.chat.length + '</span>' + ICON.chev + '</button>') +""",
        """(isDesk() ? '' : '<button class="chatrow" data-go="chat">' + ICON.chat + '<b>Team chat</b><small class="staffonly">Staff only</small><span id="chatcount"' + (S.chat.length ? '' : ' class="z"') + '>' + S.chat.length + '</span>' + ICON.chev + '</button>') +""")

# Recents: a failure says so with Retry
h = sub(h, """  var body = S.recents == null ? '<div class="empty">Loading…</div>' :""",
        """  var body = S.recents == null ? (S.lerr.recents ? failHtml('recents', 'Couldn’t load Recents.') : '<div class="empty">Loading…</div>') :""")
h = sub(h, """<b style="font-weight:700">Coming in a later update.</b>""", """<b style="font-weight:700">' + esc(soonSay(S.soon)) + '</b>""")

# the viewer: a filtered photo is found among the filter's rows and numbered within them; Soon wording; chat icon
h = sub(h, "  var ph = S.photos.find(function(x){ return String(x.id) === String(id); }) || S.shotRows.find(function(x){ return String(x.id) === String(id); }); if(!ph) return;",
        "  var fx = function(x){ return String(x.id) === String(id); }, ph = (S.filt !== 'all' && S.fp ? S.fp.find(fx) : null) || S.photos.find(fx) || S.shotRows.find(fx); if(!ph) return;")
h = sub(h, "(S.photos.indexOf(ph) !== -1 ? (S.photos.indexOf(ph) + 1) + ' of ' + S.total : esc(shotLabel || 'Photo'))",
        "(vPos(ph) || esc(shotLabel || 'Photo'))")
h = sub(h, """<button class="vact" id="vChat">' + ICON.text + 'Chat</button>""", """<button class="vact" id="vChat">' + ICON.chat + 'Chat</button>""")
h = sub(h, """<button class="dbtn" id="vChat">' + ICON.text + 'Chat about it</button>""", """<button class="dbtn" id="vChat">' + ICON.chat + 'Chat about it</button>""")
h = sub(h, "t.dataset.soon + ' comes in a later update.'", "soonSay(t.dataset.soon)", 3)
h = sub(h, "s.dataset.soon + ' comes in a later update.'", "soonSay(s.dataset.soon)", 1)
h = sub(h, """/* "Share clean": the display copy, which was re-drawn on a canvas and so carries no location""",
        """/* perch 14: where a photo sits in what is shown: the filter's photos when one is on, else the whole job */
function vPos(ph){ var on = S.filt !== 'all', l = on ? (S.fp || []) : S.photos, i = l.indexOf(ph); return i === -1 ? '' : (i + 1) + ' of ' + (on ? S.ftotal : S.total); }
/* "Share clean": the display copy, which was re-drawn on a canvas and so carries no location""")
h = sub(h, "  var n = (S.gmode !== 'shot' && S.filt === 'all') ? S.total : list.length;",
        "  var n = S.gmode === 'shot' ? list.length : S.filt === 'all' ? S.total : S.ftotal;")

# a photo added: the counts and the filter's rows are read again too
h = sub(h, "  if(S.pid === pid){ await loadPhotos(pid); try{ await loadShots(pid); }catch(e3){} if(S.view === 'gallery') renderGallery(); else renderProfile(); }\n",
        """  if(S.pid === pid){ try{ await withTimeout(loadPhotos(pid)); }catch(e4){} try{ await loadShots(pid); }catch(e3){} try{ await loadCounts(pid); }catch(e5){}
    if(S.filt !== 'all'){ FSEQ++; try{ await withTimeout(loadFilt(pid, S.filt)); }catch(e6){} }
    if(S.pid === pid){ if(S.view === 'gallery') renderGallery(); else renderProfile(); } }
""")

# 10. the camera's chooser says Nearest first / You're at only when true
h = sub(h, """function chooserRows(q){
  q = String(q || '').trim().toLowerCase();
  var r = S.clients.filter(function(p){ return !q || [p.name, p.address, p.street, p.city, p.phone].join(' ').toLowerCase().indexOf(q) !== -1; });
  if(S.here) r = r.slice().sort(function(a, b){ var x = milesTo(a), y = milesTo(b); return (x == null ? 1e9 : x) - (y == null ? 1e9 : y); });
  if(!r.length)""", """function chooserList(q){
  q = String(q || '').trim().toLowerCase();
  var r = S.clients.filter(function(p){ return qHit(p, q); });
  if(S.here) r = r.slice().sort(function(a, b){ var x = milesTo(a), y = milesTo(b); return (x == null ? 1e9 : x) - (y == null ? 1e9 : y); });
  return r;
}
/* perch 14: "Nearest first" only when the list really is in distance order (the phone shared where it is and a client
   shown has a saved map point); "You're at <street>" only within about 150 m of the nearest one's point */
function chooserNote(q){
  var r = chooserList(q);
  if(!S.here || !r.some(function(p){ return milesTo(p) != null; })) return 'Most recent first.';
  var d = milesTo(r[0]);
  return (d != null && d <= 0.0932 ? 'You’re at ' + (street(r[0]) || place(r[0]) || 'this client') + '. ' : '') + 'Nearest first.';
}
function chooserRows(q){
  var r = chooserList(q);
  if(!r.length)""")
h = sub(h, """  p.innerHTML = '<h3>Photos for which client?</h3><p>' + (S.here ? 'Nearest first.' : 'Most recent first.') + '</p>' +""",
        """  p.innerHTML = '<h3>Photos for which client?</h3><p id="chnote">' + esc(chooserNote('')) + '</p>' +""")
h = sub(h, """  p.addEventListener('input', function(e){ if(e.target.id === 'chq') document.getElementById('chrows').innerHTML = chooserRows(e.target.value); });""",
        """  p.addEventListener('input', function(e){ if(e.target.id === 'chq'){ document.getElementById('chrows').innerHTML = chooserRows(e.target.value); document.getElementById('chnote').textContent = chooserNote(e.target.value); } });""")
h = sub(h, """    if(box && q && S.clients.some(function(c){ return milesTo(c) != null; })){ box.innerHTML = chooserRows(q.value); p.querySelector('p').textContent = 'Nearest first.'; }""",
        """    if(box && q){ box.innerHTML = chooserRows(q.value); var nt = document.getElementById('chnote'); if(nt) nt.textContent = chooserNote(q.value); }""")

# 3. opening a client: the photos for about ten seconds at most, then the page with Retry; the rest capped shorter
h = sub(h, """async function openClient(pid, thenCamera, filt){
  S.pid = pid; S.photos = []; S.total = 0; S.filt = MARKS[filt] ? filt : 'all'; S.gmode = 'day'; S.shot = null; S.shotRows = [];
  S.chat = []; S.chatErr = ''; S.chatPhoto = null;
  app.innerHTML = '<main class="wrap"><div class="empty">Loading…</div></main>';
  try{ await loadPhotos(pid); }catch(e){ if(pid === S.pid) toast('Could not load this client: ' + (e.message || e)); }
  try{ await loadShots(pid); }catch(e){}
  try{ await loadChat(pid); }catch(e){ if(pid === S.pid) S.chatErr = 'Chat is not switched on yet.'; }
  if(pid !== S.pid) return;
  renderProfile(); window.scrollTo(0, 0);""", """async function openClient(pid, thenCamera, filt){
  S.pid = pid; S.photos = []; S.total = 0; S.filt = MARKS[filt] ? filt : 'all'; S.gmode = 'day'; S.shot = null; S.shotRows = [];
  S.chat = []; S.chatErr = ''; S.chatPhoto = null;
  S.fc = {}; S.fp = null; S.ftotal = 0; delete S.lerr.photos; delete S.lerr.filt; delete S.lerr.chat;
  var seq = ++OPENSEQ, first = true, mine = function(){ return seq === OPENSEQ && pid === S.pid; };
  app.innerHTML = '<main class="wrap"><div class="empty">Loading…</div></main>';
  /* perch 14: the photos are waited on for about ten seconds at most: then the page opens with a Retry line where they
     go, and if they arrive later the page is drawn again with them. The shot list, the counts, a filter and the chat
     are waited on for 2.5 seconds at most; each fills in when it comes */
  var tp = photosSoon(pid, function(){ if(!first && mine() && (S.view === 'profile' || S.view === 'gallery')) profilePaint(); });
  var side = Promise.all([loadShots(pid).catch(function(){}), chatSoon(pid), loadCounts(pid).catch(function(){}), S.filt !== 'all' ? filtSoon() : null]);
  await Promise.race([tp, sleep(loadMs())]);
  await Promise.race([side, sleep(Math.min(2500, loadMs()))]);
  if(!mine()) return;
  if(S.pbusy && !S.lerr.photos) S.lerr.photos = 'slow';
  first = false;
  renderProfile(); window.scrollTo(0, 0);""")
h = sub(h, """async function go(where, what){""", """function profilePaint(){ var y = window.scrollY; if(S.view === 'gallery') renderGallery(); else renderProfile(); window.scrollTo(0, y); }
function photosSoon(pid, paint){
  S.pbusy = true;
  return track('photos', loadPhotos(pid).then(function(){ if(pid === S.pid) S.pbusy = false; }, function(e){ if(pid === S.pid) S.pbusy = false; throw e; }), paint);
}
function chatSoon(pid){
  S.chatBusy = true;
  return track('chat', loadChat(pid), function(){ if(pid !== S.pid) return; S.chatBusy = false; S.chatSig = ''; chatRepaint(); }).then(function(){ if(pid === S.pid) S.chatBusy = false; });
}
async function go(where, what){""")
h = sub(h, "<h2>Photos <span>' + S.total + '</span></h2>", "<h2>Photos' + (ptot() == null ? '' : ' <span>' + S.total + '</span>') + '</h2>")
h = sub(h, "tab('day', 'Photos', S.total)", "tab('day', 'Photos', ptot())")
h = sub(h, "fact('Photos', String(S.total))", "fact('Photos', S.lerr.photos ? 'Not loaded yet' : S.pbusy ? 'Loading…' : String(S.total))")
h = sub(h, "(S.total > S.photos.length ? S.photos.length + ' of ' + S.total : S.total + (S.total === 1 ? ' photo' : ' photos'))",
        "(ptot() == null ? '' : S.total > S.photos.length ? S.photos.length + ' of ' + S.total : S.total + (S.total === 1 ? ' photo' : ' photos'))")
h = sub(h, """  else if(where === 'recents'){ renderRecents(); window.scrollTo(0, 0);
    if(S.recents == null){ try{ await loadRecents(); }catch(e){ S.recents = []; toast('Could not load Recents.'); } if(S.view === 'recents') renderRecents(); } }""",
        """  else if(where === 'recents'){ if(S.recents == null && !RECP) delete S.lerr.recents; renderRecents(); window.scrollTo(0, 0); recentsSoon(true); }""")

# the map: 44px pin targets (the dot lets taps through to a clear circle), the nearest pin wins, the zoom buttons,
# a load that fails or hangs says so with Retry
h = sub(h, """  try{ var r = await fetch('/api/config'); var j = await r.json(); GKEY = (j && j.googleMapsKey) || ''; }catch(e){ GKEY = ''; }""",
        """  try{ var r = await withTimeout(fetch('/api/config')); var j = await withTimeout(r.json()); GKEY = (j && j.googleMapsKey) || ''; }catch(e){ GKEY = ''; }""")
h = sub(h, """function dotHex(i){ var v = stageDot(i), m = /var\\((--[\\w-]+)\\)/.exec(v); return m ? (getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || '#2C3742') : v; }""",
        """function dotHex(i){ var v = stageDot(i), m = /var\\((--[\\w-]+)\\)/.exec(v); return m ? (getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || '#192D43') : v; }""")
h = sub(h, """  try{ await loadLeaflet(); }catch(e){ note('The map could not load. Check the connection and open Map again.'); return; }""",
        """  try{ await withTimeout(loadLeaflet()); }catch(e){ var nn = document.getElementById('mapnote'); if(nn && seq === MAPSEQ) nn.innerHTML = failHtml('map', 'The map could not load. Check the connection.', 'span'); return; }""")
h = sub(h, """  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(PMAP);""",
        """  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(PMAP);
  try{ if(PMAP.attributionControl && PMAP.attributionControl.setPrefix) PMAP.attributionControl.setPrefix(false); }catch(e){}   /* perch 14: no small link in the corner */""")
h = sub(h, """  var put = function(p, pt){
    var m = L.circleMarker([pt.lat, pt.lon], { radius: 9, color: '#1E2328', weight: 1.5, fillColor: dotHex(stepOf(p, S.evidence[p.id])), fillOpacity: 1 }).addTo(PMAP);
    m.on('click', function(){ S.mapPick = p.id; mapCard(); });
    PMARK[p.id] = m; pts.push([pt.lat, pt.lon]);
  };""", """  /* perch 14: a clear 44px circle under each client's dot takes the tap (the dot lets taps through), and where two
     circles overlap the tap goes to the client nearest the finger */
  var placed = [];
  var nearest = function(e, p){
    try{
      if(!e || !e.latlng || typeof PMAP.latLngToContainerPoint !== 'function') return p;
      var p0 = PMAP.latLngToContainerPoint(e.latlng), best = p, bd = Infinity;
      placed.forEach(function(x){ var q = PMAP.latLngToContainerPoint([x.pt.lat, x.pt.lon]), dx = q.x - p0.x, dy = q.y - p0.y, d = Math.sqrt(dx * dx + dy * dy); if(d < bd){ bd = d; best = x.p; } });
      return bd <= 22 ? best : p;
    }catch(_e){ return p; }
  };
  var put = function(p, pt){
    placed.push({ p: p, pt: pt });
    L.circleMarker([pt.lat, pt.lon], { radius: 22, stroke: false, fill: true, fillColor: '#000000', fillOpacity: 0, interactive: true }).addTo(PMAP).on('click', function(e){ S.mapPick = nearest(e, p).id; mapCard(); });
    var m = L.circleMarker([pt.lat, pt.lon], { radius: 9, color: '#142334', weight: 1.5, fillColor: dotHex(stepOf(p, S.evidence[p.id])), fillOpacity: 1, interactive: false }).addTo(PMAP);
    PMARK[p.id] = m; pts.push([pt.lat, pt.lon]);
  };""")
h = sub(h, "{ radius: 6, color: '#ffffff', weight: 2, fillColor: '#2F6FB3', fillOpacity: 1 }", "{ radius: 6, color: '#ffffff', weight: 2, fillColor: '#0967D2', fillOpacity: 1, interactive: false }", 2)
h = sub(h, """    var pt = await geoFind(miss[k]);
    if(seq !== MAPSEQ || S.view !== 'map') return;""", """    var pt = null; try{ pt = await withTimeout(geoFind(miss[k])); }catch(e){}
    if(seq !== MAPSEQ || S.view !== 'map') return;""")

# 3. the past jobs: a read that fails or hangs says so; then() runs on the timeout and again on a later success
h = sub(h, """function pastSoon(then){
  var gen = PASTGEN;
  return loadPast().then(function(){ if(gen !== PASTGEN) return; S.pastErr = ''; pastCountPaint(); if(then) then(); },
    function(e){ if(gen !== PASTGEN) return; S.pastErr = 'Could not load the past jobs' + (e && e.message ? ': ' + e.message : '.'); if(then) then(); });
}""", """/* perch 14: and after about ten seconds it says so too (then() runs), and runs then() again if the read arrives later */
function pastSoon(then){
  var gen = PASTGEN;
  return new Promise(function(resolve){
    var t = setTimeout(function(){ if(gen !== PASTGEN || S.past) return resolve(); S.pastErr = 'Could not load the past jobs: it is taking too long.'; if(then) then(); resolve(); }, loadMs());
    loadPast().then(function(){ clearTimeout(t); if(gen === PASTGEN){ S.pastErr = ''; pastCountPaint(); if(then) then(); } resolve(); },
      function(e){ clearTimeout(t); if(gen === PASTGEN){ S.pastErr = 'Could not load the past jobs' + (e && e.message ? ': ' + e.message : '.'); if(then) then(); } resolve(); });
  });
}""")
h = sub(h, """  if(S.past == null) return '<div class="empty">' + (S.pastErr ? esc(S.pastErr) : 'Loading past jobs…') + '</div>';""",
        """  if(S.past == null) return S.pastErr ? failHtml('past', S.pastErr) : '<div class="empty">Loading past jobs…</div>';""")
h = sub(h, """    if(S.past == null && !S.pastErr){ app.innerHTML = '<main class="wrap"><div class="empty">Loading…</div></main>' + tabbar(); pastSoon(function(){ if(S.view === 'pastjob') renderPastJob(); }); return; }
    return renderPast();""", """    if(S.past == null && !S.pastErr){ app.innerHTML = '<main class="wrap"><div class="empty">Loading…</div></main>' + tabbar(); pastSoon(function(){ if(S.view === 'pastjob') renderPastJob(); }); return; }
    if(S.past == null){ app.innerHTML = '<main class="wrap">' + failHtml('past', S.pastErr) + '</main>' + tabbar(); return; }
    return renderPast();""")
h = sub(h, """  box.innerHTML = '<p>Loading…</p>'; padShow(box);
  if(PADING === id) return;
  PADING = id;
  var gen = PASTGEN;
  var r; try{ r = await sb.from('past_installs_private').select(PRIV_COLS).eq('install_id', id).limit(1); }catch(e){ r = { error: e }; }
  if(gen !== PASTGEN) return;   /* signed out while it loaded: the reply is dropped and nothing is kept */
  PADING = '';
  if(r && !r.error) S.ppriv[id] = (r.data || [])[0] || null;
  var bx = document.getElementById('padBox'), bt = document.getElementById('padBtn');
  if(S.ppid !== id || !bx || !bt || bt.getAttribute('aria-expanded') !== 'true') return;
  bx.innerHTML = (r && !r.error) ? padHtml(S.ppriv[id]) : '<p>Could not load the admin details. Try again.</p>';
  padShow(bx);
}""", """  box.innerHTML = '<p>Loading…</p>'; padShow(box);
  if(PADING === id) return;
  PADING = id;
  var gen = PASTGEN;
  var show = function(r){
    if(gen !== PASTGEN) return;   /* signed out while it loaded: the reply is dropped and nothing is kept */
    if(r && !r.error) S.ppriv[id] = (r.data || [])[0] || null;
    var bx = document.getElementById('padBox'), bt = document.getElementById('padBtn');
    if(S.ppid !== id || !bx || !bt || bt.getAttribute('aria-expanded') !== 'true') return;
    bx.innerHTML = (r && !r.error) ? padHtml(S.ppriv[id]) : failHtml('pad', 'Could not load the admin details.');
    padShow(bx);
  };
  /* perch 14: about ten seconds at most, then a Retry line; a reply that arrives later still fills the card */
  var qp; try{ qp = Promise.resolve(sb.from('past_installs_private').select(PRIV_COLS).eq('install_id', id).limit(1)); }catch(e){ qp = Promise.reject(e); }
  var r; try{ r = await withTimeout(qp); }catch(e){ r = { error: e }; if(e && e.message === 'timeout') qp.then(function(r2){ if(r2 && !r2.error) show(r2); }, function(){}); }
  if(gen === PASTGEN && PADING === id) PADING = '';
  show(r);
}""")
h = sub(h, """  if(S.past == null){ note('Loading the finished roofs…'); await pastSoon(); }
  if(seq !== MAPSEQ || S.view !== 'map' || PMAP !== map) return;
  var lg = document.getElementById('mapleg'); if(lg) lg.innerHTML = mapLegHtml();
  if(S.past == null){ note('The finished roofs could not load. Check the connection and open Map again.'); return; }""",
        """  var late = false;
  if(S.past == null){ note('Loading the finished roofs…'); await pastSoon(function(){ if(S.past && late && seq === MAPSEQ && S.view === 'map') renderMap(); }); late = true; }
  if(seq !== MAPSEQ || S.view !== 'map' || PMAP !== map) return;
  var lg = document.getElementById('mapleg'); if(lg) lg.innerHTML = mapLegHtml();
  if(S.past == null){ var nn = document.getElementById('mapnote'); if(nn) nn.innerHTML = failHtml('past', 'The finished roofs could not load. Check the connection.', 'span'); return; }""")
h = sub(h, "{ radius: 9, color: '#1E2328', weight: 1.5, dashArray:", "{ radius: 9, color: '#142334', weight: 1.5, dashArray:")
h = sub(h, "{ radius: 14, color: '#1E2328', weight: 3, fill: false, interactive: false }", "{ radius: 14, color: '#142334', weight: 3, fill: false, interactive: false }")

# Show a customer: the finished roofs read through scFill (Retry, and a later success fills the sheet)
h = sub(h, """  document.getElementById('scX').focus();
  if(!p) return;
  if(S.past == null) await pastSoon();
  var home = null; if(S.past){ home = geoCached(p); if(!home) home = await geoFind(p); }
  if(seq !== SCSEQ || document.getElementById('pick') !== el) return;
  if(!S.past){ document.getElementById('scbody').innerHTML = '<div class="empty">The finished roofs could not load. Check the connection and try again.</div>'; return; }
  S.scHome = home; S.scCols = scColours(p); S.scCol = S.scCols.length ? S.scCols[0].key : '';
  scPaint();
}""", """  document.getElementById('scX').focus();
  if(!p) return;
  scFill(p, el, seq);
}
/* perch 14: the finished roofs and the house's map point, each waited on for about ten seconds at most; a failure says
   so with Retry, and a read that arrives later fills the sheet */
async function scFill(p, el, seq){
  var body = function(){ return seq === SCSEQ && document.getElementById('pick') === el ? document.getElementById('scbody') : null; };
  if(S.past == null){ var b0 = body(); if(b0) b0.innerHTML = '<div class="empty">Finding the finished roofs…</div>'; await pastSoon(); }
  if(!body()) return;
  if(!S.past){ body().innerHTML = failHtml('show', 'The finished roofs could not load. Check the connection.');
    if(PASTP) PASTP.then(function(){ if(body() && S.past) scFill(p, el, seq); }, function(){});
    return; }
  var home = geoCached(p); if(!home){ try{ home = await withTimeout(geoFind(p)); }catch(e){ home = null; } }
  if(!body()) return;
  S.scHome = home; S.scCols = scColours(p); S.scCol = S.scCols.length ? S.scCols[0].key : '';
  scPaint();
}""")

# To OK: the same Soon wording; a failed past-jobs read with Retry
h = sub(h, """  if(S.past == null) return S.pastErr ? '<p class="oksub">' + esc(S.pastErr) + '</p>' :""", """  if(S.past == null) return S.pastErr ? failHtml('past', S.pastErr) :""")
h = sub(h, """  var later = '<p class="oklater">Spoken notes and AI guesses will land here later, for the office or the rep to OK before anyone else sees them.</p>';""",
        """  var later = '<p class="oklater">' + esc(soonSay('Spoken notes and AI guesses to OK')) + '</p>';""")

# the chat: a missing table says "not switched on"; any other failure (or ten seconds) says so with Retry
h = sub(h, """  if(r.error){ S.chat = []; S.chatErr = 'Chat is not switched on yet.'; return; }
  S.chat = r.data || []; S.chatErr = '';""", """  if(r.error){ S.chat = []; if(/does not exist|schema cache/i.test(String(r.error.message || ''))){ S.chatErr = 'Chat is not switched on yet.'; return; } throw r.error; }
  S.chat = r.data || []; S.chatErr = '';""")
h = sub(h, "function chatPhotoOf(id){ var f = function(x){ return String(x.id) === String(id); }; return S.photos.find(f) || S.shotRows.find(f) || null; }",
        "function chatPhotoOf(id){ var f = function(x){ return String(x.id) === String(id); }; return S.photos.find(f) || (S.fp || []).find(f) || S.shotRows.find(f) || null; }")
h = sub(h, """  if(S.chatErr) return '<div class="empty">' + esc(S.chatErr) + '</div>';
""", """  if(S.chatErr) return '<div class="empty">' + esc(S.chatErr) + '</div>';
  if(S.lerr.chat) return failHtml('chat', 'Couldn’t load the chat.');
  if(S.chatBusy && !S.chat.length) return '<div class="empty">Loading the chat…</div>';
""")
h = sub(h, """  return '<div class="chathead"><b>Chat</b><span>Team only</span></div>""", """  return '<div class="chathead"><b>' + ICON.chat + 'Team chat</b><small class="staffonly">Staff only</small></div>""")
h = sub(h, """  var sig = String(S.pid) + '|' + S.chatErr + '|' + S.chat.map(function(m){ return m.id; }).join(',') + '|' + S.photos.length;""",
        """  var sig = String(S.pid) + '|' + S.chatErr + '|' + S.chat.map(function(m){ return m.id; }).join(',') + '|' + S.photos.length + '|' + (S.lerr.chat || '') + (S.chatBusy ? 'b' : '');""")
h = sub(h, """  var f = document.getElementById('chatfoot'); if(f) f.hidden = !!S.chatErr;""", """  var f = document.getElementById('chatfoot'); if(f) f.hidden = !!S.chatErr || !!S.lerr.chat;""")
h = sub(h, """  var n = document.getElementById('chatcount'); if(n) n.textContent = String(S.chat.length);""",
        """  var n = document.getElementById('chatcount'); if(n){ n.textContent = String(S.chat.length); n.className = S.chat.length ? '' : 'z'; }""")
h = sub(h, """  var pid = S.pid; loadChat(pid).then(function(){ if(pid === S.pid) chatRepaint(); }, function(){});""",
        """  var pid = S.pid; loadChat(pid).then(function(){ if(pid === S.pid){ delete S.lerr.chat; chatRepaint(); } }, function(){});""")

# the app's taps: a filter chip reads that filter; Show earlier pages the filter too
h = sub(h, """  if(t.id === 'earlier'){ t.disabled = true; t.textContent = 'Loading earlier photos…';
    try{ await loadPhotos(S.pid, S.photos[S.photos.length - 1].created_at); }catch(err){ toast('Could not load earlier photos.'); }
    if(S.view === 'gallery') renderGallery(); else document.getElementById('gal').innerHTML = galleryHtml(); return; }""",
        """  if(t.id === 'earlier'){ t.disabled = true; t.textContent = 'Loading earlier photos…';
    var fk = S.filt, fl = fk !== 'all' ? (S.fp || []) : S.photos;
    try{ await withTimeout(fk !== 'all' ? loadFilt(S.pid, fk, fl[fl.length - 1].created_at) : loadPhotos(S.pid, fl[fl.length - 1].created_at)); }catch(err){ toast('Could not load earlier photos. Try again.'); }
    if(S.view === 'gallery') renderGallery(); else galPaint(); return; }""")
h = sub(h, """  if(t.dataset.filt){ S.filt = t.dataset.filt; var y = window.scrollY; if(S.view === 'gallery') renderGallery(); else renderProfile(); window.scrollTo(0, y); return; }""",
        """  if(t.dataset.filt){ S.filt = t.dataset.filt; var y = window.scrollY; filtSoon(); if(S.view === 'gallery') renderGallery(); else renderProfile(); window.scrollTo(0, y); return; }""")

# Retry, wherever its line is
h = sub(h, """app.addEventListener('input', function(e){""", """/* perch 14: Retry on a line that says a load failed or is taking too long */
function retry(k){
  delete S.lerr[k];
  if(k === 'clients') return boot();
  if(k === 'recents'){ LSEQ.recents = (LSEQ.recents || 0) + 1; RECP = null; S.recents = null; recentsPaint(); return recentsSoon(true); }
  if(k === 'photos'){ var pid = S.pid; if(!pid) return; var r1 = photosSoon(pid, function(){ if(pid === S.pid && (S.view === 'profile' || S.view === 'gallery')) profilePaint(); }); galPaint(); return r1; }
  if(k === 'filt'){ var r2 = filtSoon(); galPaint(); return r2; }
  if(k === 'chat'){ if(!S.pid) return; var r3 = chatSoon(S.pid); S.chatSig = ''; chatRepaint(); return r3; }
  if(k === 'pad'){ var bt = document.getElementById('padBtn'); if(bt){ PADING = ''; bt.setAttribute('aria-expanded', 'false'); togglePad(bt); } return; }
  S.pastErr = ''; PASTP = null;
  if(k === 'show'){ var el = document.querySelector('#pick.scs'), p = S.clients.find(function(x){ return x.id === S.pid; }); if(el && p) scFill(p, el, SCSEQ); return; }
  if(k === 'map' || S.view === 'map') return renderMap();
  if(S.view === 'past') return renderPast();
  if(S.view === 'pastjob') return renderPastJob();
  if(S.view === 'took') return renderToOk();
  pastSoon();
}
document.addEventListener('click', function(e){ var b = e.target && e.target.closest ? e.target.closest('[data-retry]') : null; if(!b) return; e.preventDefault(); e.stopPropagation(); retry(b.dataset.retry); }, true);
app.addEventListener('input', function(e){""")

# 7. Esc closes the top-most layer, one per press
h = sub(h, """/* perch 12: Esc closes a sheet or the viewer; the arrow keys move through the photos */
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && document.getElementById('cmp')){ e.preventDefault(); return closeCompare(); }   /* perch 13: Before and after first */
  if(e.key === 'Escape' && document.getElementById('pick')){ e.preventDefault(); return closeOver(); }
  if(!document.getElementById('viewer')) return;
  if(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if(e.key === 'Escape'){ e.preventDefault(); closeViewer(); }
  else if(e.key === 'ArrowRight'){ e.preventDefault(); viewerMove(1); }
  else if(e.key === 'ArrowLeft'){ e.preventDefault(); viewerMove(-1); }
});""", """/* perch 12: Esc closes a sheet or the viewer; the arrow keys move through the photos.
   perch 14: Esc closes the top-most open layer (Before and after, the photo viewer, a sheet, the menu), one per press;
   Show a customer still closes only on its X or Esc */
function topLayer(){
  var z = function(e){ var v = parseInt(getComputedStyle(e).zIndex, 10); return isNaN(v) ? 0 : v; };
  return ['cmp', 'viewer', 'pick', 'drawer'].map(function(id){ return document.getElementById(id); }).filter(Boolean).reduce(function(a, b){
    if(!a) return b; var za = z(a), zb = z(b); return zb > za || (zb === za && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)) ? b : a; }, null);
}
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape'){
    var top = topLayer(); if(!top) return;
    e.preventDefault();
    if(top.id === 'cmp') return closeCompare();
    if(top.id === 'viewer') return closeViewer();
    if(top.id === 'drawer'){ closeOver(); var mb = document.getElementById('menuBtn'); if(mb) mb.focus(); return; }
    return closeOver();
  }
  var v = document.getElementById('viewer'); if(!v || topLayer() !== v) return;
  if(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if(e.key === 'ArrowRight'){ e.preventDefault(); viewerMove(1); }
  else if(e.key === 'ArrowLeft'){ e.preventDefault(); viewerMove(-1); }
});""")

# 11. at a computer, nothing can be dropped while Show a customer is open
h = sub(h, """function dropHere(){ return isDesk() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery') && !document.getElementById('viewer'); }""",
        """/* perch 14: while Show a customer is open (a customer may be looking) a dragged file shows nothing and a drop is ignored */
function scOpen(){ return !!document.querySelector('#pick.scs') || document.body.classList.contains('scs-on'); }
function dropHere(){ return isDesk() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery') && !document.getElementById('viewer') && !scOpen(); }""")
h = sub(h, """document.addEventListener('dragover', function(e){ if(!isDesk() || !dropHas(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if(dropHere()) dropShow(true); });
document.addEventListener('drop', function(e){
  if(!isDesk() || !dropHas(e)) return;
  e.preventDefault(); dropShow(false);
  if(!dropHere()) return""", """document.addEventListener('dragover', function(e){ if(!isDesk() || !dropHas(e)) return; e.preventDefault();
  if(scOpen()){ e.dataTransfer.dropEffect = 'none'; dropShow(false); return; }
  e.dataTransfer.dropEffect = 'copy'; if(dropHere()) dropShow(true); });
document.addEventListener('drop', function(e){
  if(!isDesk() || !dropHas(e)) return;
  e.preventDefault(); dropShow(false);
  if(scOpen()) return;
  if(!dropHere()) return""")

# boot: 12. "Opening..." on the cover; 3. the clients read with a Retry line (a sign-in problem still asks to sign in)
h = sub(h, """  var back = scBack(); if(back != null){ closeOver(); scrim(); document.body.classList.add('scs-on'); scGuard(back); }""",
        """  var back = scBack(); if(back != null){ closeOver(); scrim(); document.body.classList.add('scs-on'); scGuard(back);
    /* perch 14: a small "Opening..." on the cover, so the wait reads as one */
    var sc = document.getElementById('scrim'); if(sc) sc.innerHTML = '<div class="scopen" role="status"><span class="spin" aria-hidden="true"></span>Opening…</div>'; }""")
h = sub(h, """  app.innerHTML = '<main class="wrap"><div class="empty">Loading clients…</div></main>';
  try{ await loadClients(); }catch(e){ return renderSignIn('Could not load clients: ' + (e.message || e)); }""",
        """  app.innerHTML = '<main class="wrap"><div class="empty">Loading clients…</div></main>';
  /* perch 14: about ten seconds at most, then a Retry line; if the list arrives later, Perch carries on with it */
  var bseq = ++BOOTSEQ, lc = loadClients();
  try{ await withTimeout(lc); }catch(e){
    if(bseq !== BOOTSEQ) return;
    var em = String((e && e.message) || e);
    if(em !== 'timeout'){ if(/jwt|token|401|403|auth|session/i.test(em)) return renderSignIn('Could not load clients: ' + em); return bootFail(); }
    bootFail(); try{ await lc; }catch(e2){ return; } if(bseq !== BOOTSEQ) return;
  }
  delete S.lerr.clients;""")
h = sub(h, """  renderHome();
  if(back != null) openShowSheet(true);   /* perch 13g: that client is not in the list any more */
  try{ await loadRecents(); }catch(e){ S.recents = []; }
  var u = document.getElementById('hupd'); if(u && S.view === 'home') u.innerHTML = updatesHtml(5);
}""", """  renderHome();   /* it asks for the Updates itself */
  if(back != null) openShowSheet(true);   /* perch 13g: that client is not in the list any more */
}
function bootFail(){
  S.lerr.clients = 'fail';
  app.innerHTML = '<main class="wrap">' + failHtml('clients', 'Couldn’t load the clients. Check the connection.') + '</main>';
  var o = document.querySelector('#scrim .scopen'); if(o) o.innerHTML = failHtml('clients', 'Couldn’t open the list again. Check the connection.');
}""")

# ---- found by the review of this build (5 Dec): ten fixes, each with a gate check that is red without it
# 8. a job lost or put on hold got as far as the furthest stage the CRM stamped on it (a t_<Stage> time in the checklist)
h = sub(h, """  if(st === 'Approved') return 2;
  /* Lead, Prospect, OnHold, Lost: Inspected when there is evidence of an inspection */""", """  if(st === 'Approved') return 2;
  /* perch 14, after the review: a job lost or put on hold got as far as the furthest stage it entered (the CRM keeps a
     t_<Stage> time in the checklist for each stage a job enters), so one lost after it was scheduled reads Scheduled */
  if(st === 'Lost' || st === 'OnHold'){ var c = ck(p);
    if(c.t_Completed || c.t_Invoiced || c.t_Closed) return 5;
    if(c.t_Scheduled) return (ev && ev.crewStarted) ? 4 : 3;
    if(c.t_Approved) return 2; }
  /* Lead, Prospect, OnHold, Lost: Inspected when there is evidence of an inspection */""")
# 10. the Home reel holds 12: the nearest no longer crowd out the starred and the most recent clients with no map point
h = sub(h, "    r = favFirst(at).concat(favFirst(no));\n", """    /* perch 14, after the review: the reel holds 12, so the nearest may not crowd out the rest. Every starred client
       stays; of the room left about two thirds go to the nearest and the rest to the most recent with no map point
       (either side takes what the other leaves) */
    var isF = function(p){ return f.indexOf(String(p.id)) !== -1; }, keep = r.filter(isF), room = Math.max(0, 12 - keep.length);
    var oa = at.filter(function(p){ return !isF(p); }), on = no.filter(function(p){ return !isF(p); });
    var tn = on.slice(0, room - oa.slice(0, Math.ceil(room * 2 / 3)).length), ta = oa.slice(0, room - tn.length);
    keep = keep.concat(ta, tn);
    var kept = function(p){ return keep.indexOf(p) !== -1; };
    r = favFirst(at.filter(kept)).concat(favFirst(no.filter(kept)));
""")
# 4. a number typed with its country code, also only partly ("+1 937"), finds its client
h = sub(h, """  var d = q.replace(/\\D/g, ''), ph = String(p.phone || '').replace(/\\D/g, '');
  if(d.length < 3 || !ph) return false;
  if(ph.length === 11 && ph.charAt(0) === '1') ph = ph.slice(1);
  if(d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
""", r"""  var d = q.replace(/\D/g, ''), ph = String(p.phone || '').replace(/\D/g, '');
  if(ph.length === 11 && ph.charAt(0) === '1') ph = ph.slice(1);
  /* perch 14, after the review: the country code is dropped from a full number of 11 digits, and also from one typed
     with "+1" or "1 " in front and only partly finished ("+1 937", "1 937 555") */
  if((d.length === 11 && d.charAt(0) === '1') || /^\s*(\+\s*1|1[\s.(\-])/.test(q)) d = d.slice(1);
  if(d.length < 3 || !ph) return false;
""")
# 3, 8, 6: placeholders, the status bar under 370px, the viewer's actions under 380px, the chat count not known yet
h = sub(h, "@keyframes perchspin{to{transform:rotate(360deg)}}\n", """@keyframes perchspin{to{transform:rotate(360deg)}}
/* perch 14, after the review: the hint in a search or message box reads 4.5:1 or more on every phone (Safari's own grey
   is 2.35:1 on white); under 370px the status bar's labels sit on two staggered lines, so long ones never meet; under
   380px the photo viewer's five actions share the row instead of running off its edge; a chat count not known yet is
   not shown */
input::placeholder,textarea::placeholder{color:var(--muted);opacity:1}
@media (max-width:369px){ .step{white-space:nowrap} .step:nth-child(even){padding-top:40px} }
@media (max-width:379px){ .sheet .vacts .vact{flex:1 1 0;min-width:0} }
#chatcount.u{display:none}
""")
# the Team chat count: left out while the chat is loading or could not load (never a 0 that is not known); a late
# answer fills it in on the client page too
h = sub(h, """<span id="chatcount"' + (S.chat.length ? '' : ' class="z"') + '>' + S.chat.length + '</span>""",
        """<span id="chatcount" class="' + chatCls() + '">' + chatNum() + '</span>""")
h = sub(h, """function chatRepaint(){
  var l = document.getElementById('chatlist'); if(!l) return;""", """/* perch 14, after the review: the chat count on the client page is left out while the chat is loading or could not load
   (never a 0 that is not known), and is filled in when the chat arrives, also on the client page */
function chatKnown(){ return !S.chatBusy && !S.lerr.chat && !S.chatErr; }
function chatNum(){ return chatKnown() ? String(S.chat.length) : ''; }
function chatCls(){ return !chatKnown() ? 'u' : S.chat.length ? '' : 'z'; }
function chatRepaint(){
  var n = document.getElementById('chatcount'); if(n){ n.textContent = chatNum(); n.className = chatCls(); }
  var l = document.getElementById('chatlist'); if(!l) return;""")
h = sub(h, "  var n = document.getElementById('chatcount'); if(n){ n.textContent = String(S.chat.length); n.className = S.chat.length ? '' : 'z'; }\n", '')
# a chat read that fails keeps the messages already shown; a send whose reload fails says it was sent
h = sub(h, "  if(r.error){ S.chat = []; if(/does not exist|schema cache/i.test(String(r.error.message || ''))){ S.chatErr = 'Chat is not switched on yet.'; return; } throw r.error; }",
        "  /* perch 14, after the review: a read that fails keeps the messages already shown (a missed poll must not empty them) */\n"
        "  if(r.error){ if(/does not exist|schema cache/i.test(String(r.error.message || ''))){ S.chat = []; S.chatErr = 'Chat is not switched on yet.'; return; } throw r.error; }")
h = sub(h, "  if(ta) ta.value = ''; S.chatPhoto = null;\n  try{ await loadChat(pid); }catch(e){}\n",
        "  if(ta) ta.value = ''; S.chatPhoto = null;\n  try{ await loadChat(pid); }catch(e){ toast('Sent. The chat will show it once the connection is back.'); }\n")
# a photo added after the photos failed to load: the photos read again clear the failed load, so the counts come back
h = sub(h, "  if(S.pid === pid){ try{ await withTimeout(loadPhotos(pid)); }catch(e4){} try{ await loadShots(pid); }",
        "  /* perch 14, after the review: photos read again here clear an earlier failed or slow load, so the counts come back */\n"
        "  if(S.pid === pid){ try{ await withTimeout(loadPhotos(pid)); if(S.pid === pid){ LSEQ.photos = (LSEQ.photos || 0) + 1; delete S.lerr.photos; S.pbusy = false; } }catch(e4){} try{ await loadShots(pid); }")
# leaving a client that is still loading (Recents, Past jobs, the map... from the computer's side panel) stays left
h = sub(h, "var LSEQ = {}, RECP = null, BOOTSEQ = 0, OPENSEQ = 0, FSEQ = 0;", "var LSEQ = {}, RECP = null, BOOTSEQ = 0, OPENSEQ = 0, FSEQ = 0, NAVSEQ = 0;")
h = sub(h, "  var seq = ++OPENSEQ, first = true, mine = function(){ return seq === OPENSEQ && pid === S.pid; };",
        "  var seq = ++OPENSEQ, nav = NAVSEQ, first = true, mine = function(){ return seq === OPENSEQ && pid === S.pid; };")
h = sub(h, "  if(!mine()) return;\n  if(S.pbusy && !S.lerr.photos) S.lerr.photos = 'slow';",
        "  /* perch 14, after the review: and not when the user went to another page (Recents, Past jobs...) while it loaded */\n"
        "  if(!mine() || nav !== NAVSEQ) return;\n  if(S.pbusy && !S.lerr.photos) S.lerr.photos = 'slow';")
h = sub(h, "async function go(where, what){\n",
        "async function go(where, what){\n  if(where !== 'profile' && where !== 'chat' && where !== 'gallery' && where !== 'shots') NAVSEQ++;   /* perch 14, after the review */\n")

assert 'Insurance' not in h and 'Retail' not in h
assert 'later update' not in h and 'will land here later' not in h
assert U not in h.replace(U + '2026', '').replace(U + '00b7', '').replace(U + '2019', '').replace(U + '2014', '').replace(U + '203a', '').replace(U + '2013', '').replace(U + '00a0', '').replace(U + '2191', '').replace(U + '2193', '')
assert h.count(NBSP) == nb0
save(T_HTML, h)

# ------------------------------------------------------------------------------------------------ manifest.json
m = load(src(T_MAN, 'manifest.json'))
m = sub(m, '"background_color": "#F3F1EC"', '"background_color": "#F5F7FA"')
m = sub(m, '"theme_color": "#2C3742"', '"theme_color": "#192D43"')
save(T_MAN, m)

# ------------------------------------------------------------------------------------------------ the gate
GATE14 = r'''/* ---- perch 14 (5 Dec 2026): CompanyCam's colours, and what was still broken. The gate's own sample clients only ---- */
const P14 = pathToFileURL(file).href;
const ROUTE14 = (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); };
const WAITF = (pg, fn, arg, ms) => pg.waitForFunction(fn, arg, { timeout: ms || 3000 }).then(() => true, () => false);
const PG14 = async (c, flags, extra, tag) => { const pg = await c.newPage(); pg.setDefaultTimeout(5000); await pg.addInitScript(f => { Object.assign(window, f); }, flags || {}); await pg.addInitScript(FAKE); for (const x of extra || []) await pg.addInitScript(x); pg.on('pageerror', e => errs.push((tag || 'p14') + ': ' + String(e))); return pg; };
const LD = {};
/* one page per check: flags for the fake database, init scripts, the steps; a build that cannot do a step reports red */
const RUN = async (key, flags, extra, fn, c, size) => { LD[key] = {}; try { const pg = await PG14(c || ctx, flags, extra, 'p14 ' + key); if (size) await pg.setViewportSize(size); await T('perch 14: ' + key, async () => { await fn(pg, LD[key]); }); await pg.close(); } catch (e) { ok(false, 'perch 14: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } };
const DESK = { width: 1720, height: 1000 }, WIDE = { width: 3440, height: 1440 };
const IPAD14 = async () => { const c = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true }); await c.route('**/*', ROUTE14); return c; };
/* every text on its own background, 4.5:1 or more (WCAG's formula; a half-clear background is laid over the ones under
   it; the element's and its parents' opacity fade the text; text over a photo or a gradient is skipped), and every
   Soon tag: 4.5:1 or more, 11.5px or more, not faded */
const CONTRAST = (scope) => {
  const parse = s => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const mix = (t, b) => [0, 1, 2].map(i => t[i] * t[3] + b[i] * (1 - t[3])).concat(1);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const back = el => { const ls = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const c = parse(cs.backgroundColor); if (c && c[3] > 0) { ls.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255, 1]; for (let i = ls.length - 1; i >= 0; i--) b = mix(ls[i], b); return b; };
  const opa = el => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; };
  const rgb = c => 'rgb(' + c.slice(0, 3).map(Math.round).join(', ') + ')';
  const low = [], soon = []; let n = 0;
  document.querySelectorAll(scope).forEach(R => [R, ...R.querySelectorAll('*')].forEach(e => {
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || e.closest('[aria-hidden="true"], svg, option, .leaflet-control-attribution')) return;
    const o = opa(e); if (!o) return;
    if (e.classList.contains('soon')) { const a = getComputedStyle(e, '::after'); if (a.content && a.content !== 'none') { const bb = back(e), fg = parse(a.color), bg = parse(a.backgroundColor); if (bb && fg && bg) { const base = mix([bg[0], bg[1], bg[2], bg[3] * o], bb), k = ratio(mix([fg[0], fg[1], fg[2], fg[3] * o], base), base); soon.push({ t: e.textContent.trim().slice(0, 24), k: +k.toFixed(2), fs: parseFloat(a.fontSize), op: +o.toFixed(2), bg: a.backgroundColor }); } } }
    if (![...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) || e.matches(':disabled')) return;
    const bg = back(e), fg = parse(cs.color); if (!bg || !fg) return;
    const k = ratio(mix([fg[0], fg[1], fg[2], fg[3] * o], bg), bg); n++;
    if (k < 4.5) low.push({ t: e.textContent.trim().slice(0, 28), el: (e.id ? '#' + e.id : String(e.className || e.tagName)).slice(0, 28), fg: cs.color, bg: rgb(bg), op: +o.toFixed(2), k: +k.toFixed(2) });
  }));
  return { n, low, soon, soonBad: soon.filter(s => s.k < 4.5 || s.fs < 11.5 || s.op < 1) };
};
const ACC = () => ({ n: 0, empty: [], low: {}, soon: {}, soonN: 0, tap: {}, tiny: {}, err: [] });
const SWEEP = async (pg, a, name, scope, taps) => { try { await pg.waitForTimeout(120); const c = await pg.evaluate(CONTRAST, scope); a.n++; if (!c.n) a.empty.push(name); if (c.low.length) a.low[name] = c.low.slice(0, 6); if (c.soonBad.length) a.soon[name] = c.soonBad.slice(0, 4); a.soonN += c.soon.length;
  const f = await pg.evaluate(FLOOR, scope); if (taps && f.bad.length) a.tap[name] = f.bad.slice(0, 8); if (f.tiny.length) a.tiny[name] = f.tiny.slice(0, 8); } catch (e) { a.err.push(name + ': ' + String(e).slice(0, 90)); } };
const CLEANC = a => a.n > 0 && !a.empty.length && !Object.keys(a.low).length && !Object.keys(a.soon).length && !a.err.length;
const SWD = a => ({ screens: a.n, empty: a.empty, low: a.low, soon: a.soon, soonTags: a.soonN, err: a.err });
const sw = { phone: ACC(), ipad: ACC(), desk: ACC(), wide: ACC() };
const PHONE_SCREENS = 'Home, the menu, the camera chooser, Clients, a client, a toast, Job details, the photo viewer, Gallery, Team chat, Show a customer, Before and after, a lost client, Map, To OK, Past jobs, a past job, Recents, sign-in';
await RUN('the phone screens', { __more: true, __zoomUi: true }, [FAKE_L, SEED13], async (pg) => { const a = sw.phone, S_ = (nm, sc, t) => SWEEP(pg, a, nm, sc, t !== false);
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app');
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer .mrow'); await WAITF(pg, () => /^\d+$/.test(((document.querySelector('#drawer .mrow[data-go="past"] .n') || {}).textContent) || '')); await S_('menu', '#drawer');
  await pg.evaluate(() => document.getElementById('scrim').click()); await pg.waitForFunction(() => !document.getElementById('drawer'));
  await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await S_('camera chooser', '#pick'); await pg.evaluate(() => document.getElementById('scrim').click()); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#seeAll'); await pg.waitForSelector('.card.client'); await S_('Clients', '#app');
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await S_('a client', '#app');
  await pg.click('.trio .soon >> nth=0', { force: true }); await pg.waitForSelector('#toast:not([hidden])'); await S_('a toast', '#toast', false);
  await pg.click('#jobBtn'); await pg.waitForSelector('#pick'); await S_('Job details', '#pick'); await pg.click('#jobClose'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#gal .ph >> nth=1'); await pg.waitForSelector('#viewer .stamp'); await S_('the photo viewer', '#viewer'); await pg.click('#vClose');
  await pg.click('[data-go="gallery"]'); await pg.waitForSelector('.seg'); await S_('Gallery', '#app');
  await pg.click('.top [data-go="profile"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .cmsg'); await S_('Team chat', '#app');
  await pg.click('[data-go="profile"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await S_('Show a customer', '#pick');
  await pg.click('#pick [data-cmp]'); await pg.waitForSelector('#cmp .cmpcap'); await S_('Before and after', '#cmp');
  await pg.click('#cmpX'); await pg.waitForFunction(() => !document.getElementById('cmp')); await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.goto(P14 + '?p=e5'); await pg.waitForSelector('.bar.off'); await S_('a lost client', '#app');
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''));
  await pg.evaluate(() => { const m = window.__L.markers.find(x => x.h.click); if (m) m.fire('click'); }); await pg.waitForSelector('.mapcard'); await S_('Map', '#app');
  await pg.click('.tabbar [data-go="took"]'); await pg.waitForSelector('#okPast'); await S_('To OK', '#app');
  await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#pjstrip img'); await S_('a past job', '#app');
  await pg.click('.pjob .top [data-go]'); await pg.waitForSelector('#plist .prow'); await pg.click('.tabbar [data-go="home"]'); await pg.waitForSelector('#home .hsec [data-go="recents"]');
  await pg.click('#home .hsec [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .card')); await S_('Recents', '#app');
});
await RUN('the sign-in screen', { __signedOut: true }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#si'); await pg.fill('#siEmail', 'rep@cardinal.test'); await pg.fill('#siPass', 'x'); await pg.click('#si .primary'); await WAITF(pg, () => !!(document.getElementById('siMsg') || {}).textContent);
  await SWEEP(pg, sw.phone, 'sign-in', '#app', true);
  Object.assign(o, await pg.evaluate(() => { const b = getComputedStyle(document.querySelector('#si .primary')), m = getComputedStyle(document.getElementById('siMsg')); return { btn: b.backgroundColor + ' / ' + b.color, msg: m.color }; }));
});
{ let c2 = null; try { c2 = await IPAD14(); } catch (e) {} if (c2) { await RUN('the iPad screens', {}, [SEED13], async (pg) => { const a = sw.ipad, S_ = (nm, sc) => SWEEP(pg, a, nm, sc, true);
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app');
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await S_('a client', '#app');
  await pg.click('#gal .ph >> nth=1'); await pg.waitForSelector('#viewer .stamp'); await S_('the photo viewer', '#viewer'); await pg.click('#vClose');
  await pg.click('[data-go="gallery"]'); await pg.waitForSelector('.seg'); await S_('Gallery', '#app'); await pg.click('.top [data-go="profile"]'); await pg.waitForSelector('#showBtn');
  await pg.click('#showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await S_('Show a customer', '#pick'); await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer .mrow'); await S_('menu', '#drawer'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
}, c2); await c2.close(); } }
await RUN('the computer screens', {}, [SEED13], async (pg) => { const a = sw.desk, S_ = (nm, sc) => SWEEP(pg, a, nm, sc, false);
  await pg.goto(P14); await pg.waitForSelector('#side .drow'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app, #side');
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat .cmsg'); await pg.waitForSelector('#gal .ph'); await S_('a client', '#app, #side, #chat');
  await pg.click('#gal .ph >> nth=1'); await pg.waitForSelector('#viewer .vside'); await S_('the photo viewer', '#viewer'); await pg.click('#vClose'); await pg.waitForFunction(() => !document.getElementById('viewer'));
  await pg.click('#chat #showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await S_('Show a customer', '#pick'); await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#side [data-go="list"]'); await pg.waitForSelector('.ctable'); await S_('Clients', '#app');
  await pg.click('#side [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
  await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#pjstrip img'); await S_('a past job', '#app');
  await pg.click('#side [data-go="took"]'); await pg.waitForSelector('.took'); await S_('To OK', '#app');
}, ctx, DESK);
await RUN('the 3440-wide screens', {}, [SEED13], async (pg) => { const a = sw.wide, S_ = (nm, sc) => SWEEP(pg, a, nm, sc, false);
  await pg.goto(P14); await pg.waitForSelector('#side .drow'); await WAITF(pg, () => !!document.querySelector('#hupd .rec')); await S_('Home', '#app, #side');
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat .cmsg'); await pg.waitForSelector('#gal .ph'); await S_('a client', '#app, #side, #chat');
  await pg.click('#side [data-go="past"]'); await pg.waitForSelector('#plist .prow img'); await S_('Past jobs', '#app');
}, ctx, WIDE);
ok(CLEANC(sw.phone) && sw.phone.n >= 19 && sw.phone.soonN > 0, 'perch 14 (1, 6): on a phone every text on every screen (' + PHONE_SCREENS + ') is 4.5:1 or more on its background, and every Soon tag is 4.5:1 or more, 11.5px or more and not faded', SWD(sw.phone));
ok(sw.phone.n >= 19 && !Object.keys(sw.phone.tap).length && !Object.keys(sw.phone.tiny).length && !sw.phone.err.length, 'perch 14 (5): on a phone every control on those screens is 44px or more both ways, and no text is under 11px', { tap: sw.phone.tap, tiny: sw.phone.tiny, err: sw.phone.err });
ok(CLEANC(sw.ipad) && sw.ipad.n >= 7, 'perch 14 (1): on an iPad (1194 wide, touch) every text is 4.5:1 or more and every Soon tag reads (Home, a client, the photo viewer, Gallery, Show a customer, the menu, Past jobs)', SWD(sw.ipad));
ok(sw.ipad.n >= 7 && !Object.keys(sw.ipad.tap).length && !Object.keys(sw.ipad.tiny).length && !sw.ipad.err.length, 'perch 14 (5): on an iPad every control on those screens is 44px or more, and no text is under 11px', { tap: sw.ipad.tap, tiny: sw.ipad.tiny, err: sw.ipad.err });
ok(CLEANC(sw.desk) && sw.desk.n >= 8 && !Object.keys(sw.desk.tiny).length, 'perch 14 (1, 5): at a computer (1720 wide) every text is 4.5:1 or more, the Soon tags read, and no text is under 11px (Home, a client with the side panel and the chat, the photo viewer, Show a customer, Clients, Past jobs, a past job, To OK)', Object.assign(SWD(sw.desk), { tiny: sw.desk.tiny }));
ok(CLEANC(sw.wide) && sw.wide.n >= 3 && !Object.keys(sw.wide.tiny).length, 'perch 14 (1, 5): on a 3440-wide monitor every text is 4.5:1 or more and no text is under 11px (Home, a client, Past jobs)', Object.assign(SWD(sw.wide), { tiny: sw.wide.tiny }));

/* 1. the palette, the theme colour and the manifest, the main buttons, the pressed chip, Call and Text, the badges */
const PRI = 'rgb(9, 103, 210) / rgb(255, 255, 255)', NAVY = 'rgb(25, 45, 67)';
await RUN('the colours (phone)', {}, [], async (pg, k) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!document.querySelector('#hupd .rec'));
  k.pal = await pg.evaluate(() => { const r = getComputedStyle(document.documentElement), g = v => r.getPropertyValue(v).trim().toUpperCase(), cs = s => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
    const chip = cs('#home [data-hsort][aria-pressed="true"]'), shoot = cs('#shoot'), all = cs('#home .hsec [data-go="recents"]'), tab = cs('.tabbar [aria-current="page"]'), card = cs('.card') || cs('.pcard');
    return { navy: g('--navy'), ink: g('--ink'), page: g('--page'), fill: g('--bg'), primary: g('--primary'), muted: g('--muted'), red: g('--red'), yellow: g('--yellow'), body: getComputedStyle(document.body).color, bodyBg: getComputedStyle(document.body).backgroundColor, meta: (document.querySelector('meta[name="theme-color"]') || {}).content, radius: card ? card.borderTopLeftRadius : '', font: getComputedStyle(document.body).fontFamily,
      chip: chip ? [chip.backgroundColor, chip.color, chip.borderTopColor].join(' / ') : '', shoot: shoot ? [shoot.backgroundColor, shoot.color].join(' / ') : '', all: all ? all.color : '', tab: tab ? tab.color : '' }; });
  await pg.click('#seeAll'); await pg.waitForSelector('.card.client .cardcam');
  k.cardcam = await pg.evaluate(() => { const s = getComputedStyle(document.querySelector('.card.client .cardcam')); return [s.backgroundColor, s.color].join(' / '); });
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  k.acts = await pg.evaluate(() => [...document.querySelectorAll('.acts .act4')].map(b => { const o = b.querySelector('.o'); return b.textContent.trim() + ': ' + (o ? getComputedStyle(o).backgroundColor : ''); }).join('|'));
  k.badge = await pg.evaluate(() => { const c = document.getElementById('chatcount'), s = c ? getComputedStyle(c) : null; return s ? { t: c.textContent, bg: s.backgroundColor, fg: s.color } : null; });
  await pg.click('.chatrow'); await pg.waitForSelector('#chatgo'); k.send = await pg.evaluate(() => { const s = getComputedStyle(document.getElementById('chatgo')); return [s.backgroundColor, s.color].join(' / '); });
});
const K1 = LD['the colours (phone)'] || {}, SI = LD['the sign-in screen'] || {};
const MAN = (() => { try { return JSON.parse(fs.readFileSync(path.join(path.dirname(file), 'manifest.json'), 'utf8')); } catch (e) { return { err: String(e).slice(0, 80) }; } })();
ok(!!K1.pal && K1.pal.navy === '#192D43' && K1.pal.ink === '#142334' && K1.pal.page === '#F5F7FA' && K1.pal.fill === '#EBEFF5' && K1.pal.primary === '#0967D2' && K1.pal.muted === '#4D5A68' && K1.pal.red === '#EF4E4E' && K1.pal.yellow === '#FFD000' && K1.pal.body === 'rgb(20, 35, 52)' && K1.pal.bodyBg === 'rgb(245, 247, 250)' && K1.pal.radius === '8px' && /Figtree/.test(K1.pal.font), 'perch 14 (1): the page runs on CompanyCam\'s palette (navy, ink text, a light page and fill, blue, muted grey, the brand yellow and red), with 8px corners and the same fonts', K1.pal);
ok(!!K1.pal && K1.pal.meta === '#192D43' && MAN.theme_color === '#192D43' && MAN.background_color === '#F5F7FA' && Array.isArray(MAN.icons) && MAN.icons.length > 0, 'perch 14 (1): the theme colour (the phone\'s status bar) is the navy and the app manifest matches (navy theme, light background, the icons unchanged)', { meta: K1.pal && K1.pal.meta, theme: MAN.theme_color, bg: MAN.background_color, icons: (MAN.icons || []).length });
ok(!!K1.pal && K1.pal.shoot === PRI && K1.cardcam === PRI && K1.send === PRI && SI.btn === PRI && K1.pal.all === 'rgb(9, 103, 210)' && K1.pal.tab === 'rgb(9, 103, 210)' && SI.msg === 'rgb(207, 17, 36)', 'perch 14 (1): the main buttons (Take photo on the bar and on each client card, Send in the chat, Sign in) are blue with white text; links and the tab you are on are blue; an error line is the dark red', { k: K1, si: SI });
ok(!!K1.pal && K1.pal.chip === 'rgb(235, 239, 245) / rgb(25, 45, 67) / rgb(9, 103, 210)', 'perch 14 (1): a pressed chip is the light fill with navy text and a blue edge', K1.pal && K1.pal.chip);
ok(K1.acts === 'Call: rgb(25, 45, 67)|Text: rgb(25, 45, 67)|Send: rgb(255, 255, 255)|Directions: rgb(255, 255, 255)' && !!K1.badge && K1.badge.bg === 'rgb(207, 17, 36)' && K1.badge.fg === 'rgb(255, 255, 255)' && K1.badge.t === '2', 'perch 14 (1): Call and Text are dark navy (never red); the chat count is a red badge with white text', { acts: K1.acts, badge: K1.badge });
{ const OLD = ['#2C3742', '#F3F1EC', '#FAF9F5', '#1E2328', '#5B646E', '#E7E3DB', '#2F6FB3', '#E0A400', '#D9D5CC', '#C9A227', '#F5B301', '#8A1F1F', '#0B0D0F', '#3A4754', '#C4BDB1', '#2A2F35', '#EAF0F6', 'rgba(30,35,40', 'rgba(17,20,23', 'rgba(11,13,15', 'rgba(44,55,66'], hit = OLD.filter(h => src.toUpperCase().includes(h.toUpperCase()));
  ok(hit.length === 0, 'perch 14 (1): no colour of the old palette is left anywhere in the file (styles, inline styles, map pins, drawings)', hit); }
await RUN('the colours (computer)', { __more: true }, [], async (pg, k) => {
  await pg.goto(P14); await pg.waitForSelector('#side .drow'); await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat .status'); await pg.waitForSelector('#gal .ph');
  Object.assign(k, await pg.evaluate(() => { const cs = s => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; }, side = cs('#side'), cur = cs('#side .drow[aria-current="true"]'), sm = cs('#side .drow small'), lab = cs('#side .lab'), up = cs('#upBtn'), call = cs('#call'), okn = cs('#side .mrow[data-go="took"] .n');
    return { side: side ? side.backgroundColor : '', cur: cur ? cur.backgroundColor : '', edge: cur ? cur.boxShadow : '', small: sm ? sm.color : '', lab: lab ? lab.color : '', up: up ? [up.backgroundColor, up.color].join(' / ') : '', call: call ? [call.backgroundColor, call.color].join(' / ') : '', okn: okn ? [okn.backgroundColor, okn.color].join(' / ') : '', head: ((document.querySelector('#chat .chathead') || {}).textContent || '').replace(/\s+/g, ' ').trim() }; }));
}, ctx, DESK);
{ const k = LD['the colours (computer)'] || {};
  ok(k.side === NAVY && /^rgba\(12, 232, 214, 0\.(1[2-9]|2)\d*\)$/.test(k.cur || '') && /rgb\(12, 232, 214\)/.test(k.edge || '') && k.small === 'rgb(180, 192, 205)' && k.lab === 'rgb(180, 192, 205)' && k.up === PRI && k.call === NAVY + ' / rgb(255, 255, 255)' && k.okn === 'rgb(207, 17, 36) / rgb(255, 255, 255)', 'perch 14 (1): at a computer the side panel is navy with light text, the client open is marked with a teal tint, the To OK count is a red badge; Upload is blue and Call navy', k); }

/* 2. the filters read the whole job */
await RUN('the filters (phone)', { __marks: true }, [], async (pg, o) => {
  const chips = () => pg.evaluate(() => [...document.querySelectorAll('[data-filt]')].map(b => b.textContent.trim()).join('|'));
  const nph = () => pg.evaluate(() => ({ n: document.querySelectorAll('#gal .ph').length, more: ((document.getElementById('earlier') || {}).textContent || ''), text: ((document.getElementById('gal') || {}).innerText || '').slice(0, 120) }));
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); o.chips = await chips();
  await pg.click('[data-filt="before"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50); o.b1 = await nph();
  if (o.b1.more) { await pg.click('#earlier'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 60); } o.b2 = await nph();
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer'); o.head = await pg.evaluate(() => (document.querySelector('#viewer .shead b') || {}).textContent); await pg.click('#vClose');
  await pg.click('[data-filt="after"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 3); o.a = await nph();
  await pg.click('[data-filt="build"]'); await WAITF(pg, () => /No photos marked Build yet/.test((document.getElementById('gal') || {}).textContent || '')); o.bu = await nph();
  o.heads = await pg.evaluate(() => window.__calls.selects.filter(x => x.table === 'project_photos' && x.head).length);
});
await RUN('the filters (computer)', { __marks: true }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#side .drow'); await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#gal .ph');
  o.chips = await pg.evaluate(() => [...document.querySelectorAll('[data-filt]')].map(b => b.textContent.trim()).join('|'));
  await pg.click('[data-filt="after"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 3); o.n = await pg.evaluate(() => document.querySelectorAll('#gal .ph').length);
  if (o.n) { await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vside'); o.head = await pg.evaluate(() => (document.querySelector('#viewer .shead b') || {}).textContent); }
}, ctx, DESK);
{ const f = LD['the filters (phone)'] || {}, d = LD['the filters (computer)'] || {};
  ok(f.chips === 'All 130|Before 60|Build 0|After 3|Insp. 0' && f.heads >= 3, 'perch 14 (2): each photo filter chip shows its count for the whole job (a count-only read), e.g. "Before 60"', { chips: f.chips, heads: f.heads });
  ok(!!f.b1 && f.b1.n === 50 && /^Show 10 earlier photos/.test(f.b1.more) && !!f.b2 && f.b2.n === 60 && !f.b2.more && f.head === '1 of 60', 'perch 14 (2): Before reads the whole job from the database, 50 at a time with "Show earlier", and the viewer counts within it ("1 of 60")', { b1: f.b1, b2: f.b2, head: f.head });
  ok(!!f.a && f.a.n === 3 && !/No photos marked/.test(f.a.text) && !!f.bu && f.bu.n === 0 && /No photos marked Build yet/.test(f.bu.text), 'perch 14 (2): After shows its 3 photos though none is among the newest 50 (never "No photos marked After yet" when some exist); Build, which has none, says so', { a: f.a, bu: f.bu });
  ok(d.chips === 'All 130|Before 60|Build 0|After 3|Insp. 0' && d.n === 3 && d.head === '1 of 3', 'perch 14 (2): at a computer the same: the chips carry the counts, After shows its 3 photos and the viewer reads "1 of 3"', d); }

/* 3. no screen sticks on "Loading…": a failed load, or one slower than the limit (0.6 s here, about 10 s in use), shows
   a plain line with Retry; Retry works; a load that arrives later replaces the line */
const FAST = { PERCH_LOAD_MS: 600 };
await RUN('Updates fail', { __fail: { recents: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.line = await WAITF(pg, () => !!document.querySelector('#hupd .lfail [data-retry="recents"]')); o.text = await pg.evaluate(() => ((document.getElementById('hupd') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#hupd [data-retry]'); o.back = await WAITF(pg, () => !!document.querySelector('#hupd .rec') && !document.querySelector('#hupd .lfail')); }
});
await RUN('Recents fail', { __fail: { recents: 2 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .hsec [data-go="recents"]'); await pg.waitForTimeout(300); await pg.click('#home .hsec [data-go="recents"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#rec .lfail [data-retry="recents"]')); o.text = await pg.evaluate(() => ((document.getElementById('rec') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#rec [data-retry]'); o.back = await WAITF(pg, () => !!document.querySelector('#rec .card') && !document.querySelector('#rec .lfail')); }
});
await RUN('Updates slow', Object.assign({ __hang: { recents: 1800 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.line = await WAITF(pg, () => !!document.querySelector('#hupd .lfail'), null, 1500); o.later = await WAITF(pg, () => !!document.querySelector('#hupd .rec') && !document.querySelector('#hupd .lfail'), null, 4000);
});
await RUN('clients fail', { __fail: { clients: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="clients"]')); o.text = await pg.evaluate(() => ((document.getElementById('app') || {}).innerText || '').trim().slice(0, 120));
  if (o.line) { await pg.click('#app [data-retry]'); o.back = await WAITF(pg, () => !!document.querySelector('#home .pcard')); }
});
await RUN('clients slow', Object.assign({ __hang: { clients: 1500 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="clients"]'), null, 1300); o.later = await WAITF(pg, () => !!document.querySelector('#home .pcard') && !document.querySelector('.lfail'), null, 4000);
});
await RUN('photos fail', { __fail: { photos: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#gal .lfail [data-retry="photos"]')); o.text = await pg.evaluate(() => ((document.getElementById('gal') || {}).innerText || '').trim());
  const NUMS = () => pg.evaluate(() => ({ all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim(), head: ((document.querySelector('.ghead h2') || {}).textContent || '').trim() }));
  o.nums = await NUMS();
  if (o.line) { await pg.click('#gal [data-retry]'); o.back = await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50); o.after = await NUMS(); }
});
await RUN('photos slow', Object.assign({ __hang: { photos: 1800 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]');
  o.line = await WAITF(pg, () => /Test Alder/.test((document.querySelector('h1') || {}).textContent || '') && !!document.querySelector('#gal .lfail'), null, 1500); o.later = await WAITF(pg, () => document.querySelectorAll('#gal .ph').length === 50 && !document.querySelector('.lfail'), null, 4000);
});
await RUN('chat fail', { __fail: { chat: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  o.row = await pg.evaluate(() => { const c = document.getElementById('chatcount'); return c ? c.textContent + '/' + getComputedStyle(c).display : null; }); await pg.click('.chatrow');
  o.line = await WAITF(pg, () => !!document.querySelector('#chatlist .lfail [data-retry="chat"]')); o.text = await pg.evaluate(() => ((document.getElementById('chatlist') || {}).innerText || '').trim()); o.foot = await pg.evaluate(() => { const f = document.getElementById('chatfoot'); return f ? f.hidden : null; });
  if (o.line) { await pg.click('#chatlist [data-retry]'); o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.getElementById('chatfoot').hidden); }
});
await RUN('past jobs slow', Object.assign({ __hang: { past: 1800 } }, FAST), [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="past"]'), null, 1500); o.later = await WAITF(pg, () => document.querySelectorAll('#plist .prow').length === 10 && !document.querySelector('.lfail'), null, 4000);
});
await RUN('past jobs fail', { __fail: { past: 2 } }, [], async (pg, o) => {
  /* the menu reads the count first (it fails); opening Past jobs reads again, and that read fails too */
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await WAITF(pg, () => !!window.Perch.state.pastErr); await pg.click('#drawer [data-go="past"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#app .lfail [data-retry="past"]')); o.text = await pg.evaluate(() => ((document.querySelector('#app .lfail') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#app [data-retry="past"]'); o.back = await WAITF(pg, () => document.querySelectorAll('#plist .prow').length === 10); }
});
await RUN('Show a customer fail', { __fail: { past: 2 } }, [SEED13], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.waitForTimeout(300); await pg.click('#showBtn');
  o.line = await WAITF(pg, () => !!document.querySelector('#pick .lfail [data-retry="show"]')); o.text = await pg.evaluate(() => ((document.querySelector('#pick .lfail') || {}).innerText || '').trim());
  if (o.line) { await pg.click('#pick [data-retry]'); o.back = await WAITF(pg, () => document.querySelectorAll('#pick .scrow').length > 0 && !!document.querySelector('#pick.scs')); }
});
await RUN('admin card fail', {}, [], async (pg, o) => {
  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#side .drow'); await pg.click('#side [data-go="past"]'); await pg.waitForSelector('#plist .prow[data-past="pi1"]'); await pg.click('#plist .prow[data-past="pi1"]'); await pg.waitForSelector('#padBtn');
  await pg.evaluate(() => { window.__fail = { priv: 1 }; }); await pg.click('#padBtn');
  o.line = await WAITF(pg, () => !!document.querySelector('#padBox .lfail [data-retry="pad"]')); o.text = await pg.evaluate(() => ((document.getElementById('padBox') || {}).innerText || '').trim().slice(0, 80));
  if (o.line) { await pg.click('#padBox [data-retry]'); o.back = await WAITF(pg, () => /Sample Crew/.test((document.getElementById('padBox') || {}).innerText || '')); }
}, ctx, DESK);
await RUN('map fails', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]');
  o.lib = await WAITF(pg, () => !!document.querySelector('#mapnote [data-retry="map"]') && /could not load/.test(document.getElementById('mapnote').textContent));
});
await RUN('finished roofs fail', {}, [FAKE_L], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1);
  await pg.evaluate(() => { window.__fail = { past: 1 }; }); await pg.click('[data-mshow="done"]');
  o.line = await WAITF(pg, () => !!document.querySelector('#mapnote [data-retry="past"]'));
  if (o.line) { await pg.click('#mapnote [data-retry]'); o.back = await WAITF(pg, () => document.getElementById('mapcount').textContent === '6 of 7'); }
});
{ const L = k => LD[k] || {};
  ok(L('Updates fail').line && /^Couldn’t load the updates\.\s*Retry$/.test(L('Updates fail').text || '') && L('Updates fail').back && L('Recents fail').line && /^Couldn’t load Recents\./.test(L('Recents fail').text || '') && L('Recents fail').back, 'perch 14 (3): when the newest photos cannot load, Home\'s Updates and Recents say so with Retry (not "No photos yet"), and Retry brings them', { u: L('Updates fail'), r: L('Recents fail') });
  ok(L('Updates slow').line && L('Updates slow').later, 'perch 14 (3): when the Updates take longer than the limit the line says so with Retry, and the photos replace it when they come', L('Updates slow'));
  ok(L('clients fail').line && /^Couldn’t load the clients\./.test(L('clients fail').text || '') && L('clients fail').back && L('clients slow').line && L('clients slow').later, 'perch 14 (3): when the client list fails or is slow the page says so with Retry (not the sign-in screen); Retry, or the list arriving late, opens Home', { f: L('clients fail'), s: L('clients slow') });
  ok(L('photos fail').line && /^Couldn’t load the photos\./.test(L('photos fail').text || '') && !!L('photos fail').nums && L('photos fail').nums.all === 'All' && L('photos fail').nums.head === 'Photos' && L('photos fail').back && !!L('photos fail').after && L('photos fail').after.all === 'All 130' && L('photos fail').after.head === 'Photos 130' && L('photos slow').line && L('photos slow').later, 'perch 14 (3): a client\'s photos that fail, or are slow, leave the client page open with a Retry line where the photos go (and no photo count of 0 that is not known); Retry, or the photos arriving late, fills it', { f: L('photos fail'), s: L('photos slow') });
  ok(L('chat fail').line && /^Couldn’t load the chat\./.test(L('chat fail').text || '') && L('chat fail').foot === true && L('chat fail').back, 'perch 14 (3): a Team chat that fails to load says so with Retry (not "not switched on"), with no box to type in until it loads', L('chat fail'));
  ok(L('past jobs slow').line && L('past jobs slow').later && L('past jobs fail').line && L('past jobs fail').back, 'perch 14 (3): Past jobs that fail or are slow say so with Retry; Retry, or the list arriving late, shows them', { s: L('past jobs slow'), f: L('past jobs fail') });
  ok(L('Show a customer fail').line && L('Show a customer fail').back && L('admin card fail').line && L('admin card fail').back && L('map fails').lib && L('finished roofs fail').line && L('finished roofs fail').back, 'perch 14 (3): Show a customer, the admin card and the map (its library, the finished roofs) say so with Retry when a load fails, and Retry works', { sc: L('Show a customer fail'), pad: L('admin card fail'), map: L('map fails'), roofs: L('finished roofs fail') }); }

/* 4. a phone number typed any way finds its client */
await RUN('search', {}, [], async (pg, o) => {
  const ids = () => pg.evaluate(() => [...document.querySelectorAll('#rows [data-pid]')].map(e => e.dataset.pid).filter((v, i, a) => a.indexOf(v) === i).join());
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.fill('#hq', '937.555.0101'); await pg.waitForSelector('#rows'); await pg.waitForTimeout(60); o.home = await ids();
  for (const q of ['(937) 555 0101', '937-555-0101', '9375550101', '1-937-555-0101', '+1 937 555 0101', '+1 937', '+1 (937) 555', '1 937 555', '555-0101', '555', 'alder', '2 Birch']) { await pg.fill('#q', q); await pg.waitForTimeout(60); o[q] = await ids(); }
  await pg.fill('#q', ''); await pg.click('.tabbar [data-go="home"]'); await pg.waitForSelector('#shoot'); await pg.click('#shoot'); await pg.waitForSelector('#chq'); await pg.fill('#chq', '937 555-0101'); await pg.waitForTimeout(60);
  o.chooser = await pg.evaluate(() => [...document.querySelectorAll('#chrows [data-choose]')].map(b => b.dataset.choose).join());
});
await RUN('search at a computer', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#side .drow'); await pg.fill('#dq', '(937) 555.0101'); await WAITF(pg, () => !!document.querySelector('.ctable')); await pg.waitForTimeout(80);
  o.rows = await pg.evaluate(() => [...document.querySelectorAll('.ctable tbody tr')].map(r => /Test Alder/.test(r.innerText) ? 'Test Alder' : r.innerText.replace(/\s+/g, ' ').trim().slice(0, 24)).join('|'));
}, ctx, DESK);
{ const s = LD['search'] || {}, d = LD['search at a computer'] || {}, PH = ['(937) 555 0101', '937-555-0101', '9375550101', '1-937-555-0101', '+1 937 555 0101', '+1 937', '+1 (937) 555', '1 937 555', '555-0101', '555'];
  ok(s.home === 'a1' && PH.every(q => s[q] === 'a1') && s.alder === 'a1' && s['2 Birch'] === 'b2' && s.chooser === 'a1' && d.rows === 'Test Alder', 'perch 14 (4): a phone number typed with or without dashes, spaces, dots, brackets or a leading 1 finds the client, also one only partly typed after +1 or 1 (Home search, Clients, the camera chooser, the computer\'s top search); names and streets as before', { s, d }); }

/* 5. 44px: By day / By shot, "All", the map pins (a small dot, a 44px circle takes the tap), the map's zoom buttons */
await RUN('tap sizes', { __zoomUi: true }, [FAKE_L], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.all = await pg.evaluate(() => { const b = document.querySelector('#home .hsec [data-go="recents"]'), r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await pg.click('[data-go="gallery"]'); await pg.waitForSelector('.seg');
  o.seg = await pg.evaluate(() => [...document.querySelectorAll('.seg button')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.maps === 1 && /not on the map/.test((document.getElementById('mapnote') || {}).textContent || ''));
  Object.assign(o, await pg.evaluate(() => { const ms = window.__L.markers, dots = ms.filter(m => m.o.radius === 9), hits = ms.filter(m => m.o.radius === 22);
    return { dots: dots.length, dotTap: dots.filter(m => m.o.interactive !== false || m.h.click).length, hits: hits.length, hitTap: hits.filter(m => m.o.interactive !== false && m.h.click).length, under: hits.every(h => dots.some(d => d.ll[0] === h.ll[0] && d.ll[1] === h.ll[1]) && ms.indexOf(h) < ms.indexOf(dots.find(d => d.ll[0] === h.ll[0] && d.ll[1] === h.ll[1]))),
      ring: dots.map(m => m.o.color).join(), here: ms.filter(m => m.o.radius === 6).map(m => m.o.fillColor).join(), zoom: [...document.querySelectorAll('#pmap .leaflet-bar a')].map(a => { const r = a.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }), prefix: window.__L.prefix }; }));
  await pg.evaluate(() => { const h = window.__L.markers.find(m => m.o.radius === 22 && m.h.click); if (h) h.fire('click'); }); o.card = await WAITF(pg, () => !!document.querySelector('.mapcard'));
});
{ const t = LD['tap sizes'] || {}, big = a => !!a && a[0] >= 44 && a[1] >= 44;
  ok(big(t.all) && !!t.seg && t.seg.length === 2 && t.seg.every(big), 'perch 14 (5): "All" by Updates and By day / By shot are 44px or more both ways', { all: t.all, seg: t.seg });
  ok(t.dots >= 2 && t.dotTap === 0 && t.hits === t.dots && t.hitTap === t.dots && t.under && t.card && (t.ring || '').split(',').every(c => c === '#142334') && t.here === '#0967D2', 'perch 14 (5): each client pin keeps its small dot, and a clear 44px circle under it takes the tap (the dot lets taps through); the pins are ringed in ink and the "you are here" dot is the blue', t);
  ok(!!t.zoom && t.zoom.length === 2 && t.zoom.every(big) && t.prefix === false, 'perch 14 (5): the map\'s zoom buttons are 44px, and the map library\'s small link in the corner is gone (the map credit stays)', { zoom: t.zoom, prefix: t.prefix }); }

/* 6. Soon: one message everywhere, the tag readable, no Soon button hidden */
const SAYF = (pg, o) => async (sel, key) => { try { await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.textContent = ''; t.hidden = true; } }); await pg.click(sel, { force: true, timeout: 2000 }); await pg.waitForTimeout(100); o[key] = await pg.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden && t.textContent ? t.textContent : '(no message)'; }); } catch (e) { o[key] = '(could not: ' + String(e).slice(0, 50) + ')'; } };
/* where each Soon tag is drawn (from its own computed box) against the control's icon; and the icon's opacity */
const TAGOVER = () => [...document.querySelectorAll('.soon')].filter(e => e.getClientRects().length && getComputedStyle(e).position !== 'static').map(e => {
  const a = getComputedStyle(e, '::after'), s = e.querySelector('svg'); if (!s || !a.content || a.content === 'none') return null;
  const r = e.getBoundingClientRect(), q = s.getBoundingClientRect(), f = parseFloat, w = f(a.width) + f(a.paddingLeft) + f(a.paddingRight), h = f(a.height) + f(a.paddingTop) + f(a.paddingBottom);
  const x2 = r.right - f(a.right), x1 = x2 - w, y1 = r.top + f(a.top), y2 = y1 + h, ox = Math.min(x2, q.right) - Math.max(x1, q.left), oy = Math.min(y2, q.bottom) - Math.max(y1, q.top);
  const op = getComputedStyle(s).opacity;
  return ox > 0.5 && oy > 0.5 || op !== '1' ? e.textContent.trim() + (ox > 0.5 && oy > 0.5 ? ' tag over icon ' + Math.round(ox) + 'x' + Math.round(oy) : '') + (op !== '1' ? ' icon opacity ' + op : '') : null; }).filter(Boolean);
await RUN('Soon (phone)', {}, [], async (pg, o) => { const SAY = SAYF(pg, o);
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.homeSoon = await pg.evaluate(() => [...document.querySelectorAll('#app .soon')].filter(e => e.getClientRects().length).length); o.over = { home: await pg.evaluate(TAGOVER) };
  await SAY('.quick .soon', 'home');
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer .mrow'); o.menuSoon = await pg.evaluate(() => document.querySelectorAll('#drawer .mrow.soon').length);
  await SAY('#drawer .mrow.soon >> nth=0', 'menu1'); await SAY('#drawer .mrow.soon >> nth=1', 'menu2');
  await pg.evaluate(() => { const s = document.getElementById('scrim'); if (s) s.click(); });
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph');
  o.clientSoon = await pg.evaluate(() => [...document.querySelectorAll('#app .soon')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()).join('|')); o.over.client = await pg.evaluate(TAGOVER);
  o.look = await pg.evaluate(() => [...new Set([...document.querySelectorAll('#app .soon')].map(e => { const a = getComputedStyle(e, '::after'); return [getComputedStyle(e).opacity, a.content, a.fontSize, a.opacity].join(' '); }))]);
  await SAY('.acts .soon >> nth=0', 'text'); await SAY('.acts .soon >> nth=1', 'send'); await SAY('.trio .soon >> nth=0', 'report'); await SAY('.trio .soon >> nth=1', 'estimate');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vact'); o.over.viewer = await pg.evaluate(TAGOVER);
  await SAY('#viewer .vact.soon >> nth=0', 'vreport'); await SAY('#viewer .vact.soon >> nth=1', 'vshow'); await SAY('#viewer .vact.soon >> nth=2', 'vsend');
});
await RUN('Soon (computer)', {}, [], async (pg, o) => { const SAY = SAYF(pg, o);
  await pg.goto(P14); await pg.waitForSelector('#side .drow'); await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#gal .ph'); await pg.waitForSelector('#chat .status'); o.over = { client: await pg.evaluate(TAGOVER) };
  await SAY('.dacts .soon >> nth=0', 'dtext'); await SAY('.dacts .soon >> nth=1', 'dsend'); await SAY('#chat .soon >> nth=0', 'dreport');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vside'); o.over.viewer = await pg.evaluate(TAGOVER); await SAY('#viewer .soon >> nth=0', 'dvreport');
}, ctx, DESK);
{ const o = LD['Soon (phone)'] || {}, d = LD['Soon (computer)'] || {};
  const W = { home: 'Coming soon: checklists.', menu1: 'Coming soon: checklists.', menu2: 'Coming soon: showcase.', text: 'Coming soon: texting from the company number.', send: 'Coming soon: sending to the homeowner.', report: 'Coming soon: inspection reports.', estimate: 'Coming soon: estimates.', vreport: 'Coming soon: adding to a report.', vshow: 'Coming soon: showcase.', vsend: 'Coming soon: sending to the homeowner.' };
  const WD = { dtext: 'Coming soon: texting from the company number.', dsend: 'Coming soon: sending to the homeowner.', dreport: 'Coming soon: inspection reports.', dvreport: 'Coming soon: adding to a report.' };
  const bad = Object.keys(W).filter(k => o[k] !== W[k]).map(k => k + ': ' + o[k]).concat(Object.keys(WD).filter(k => d[k] !== WD[k]).map(k => k + ': ' + d[k]));
  ok(bad.length === 0 && !/later update|will land here later/.test(src), 'perch 14 (6): every control not built yet says one thing, "Coming soon: <feature>." (Home, the menu, the client page, the photo viewer, at a computer too); nothing says "comes in a later update"', bad);
  ok(o.homeSoon === 1 && o.menuSoon === 2 && o.clientSoon === 'Text|Send|Report|Estimate' && !!o.look && o.look.length === 1 && o.look[0] === '1 "Soon" 11.5px 1', 'perch 14 (6): no Soon control is hidden (Checklists on Home, Checklists and Showcase in the menu, Text, Send, Report and Estimate on a client); none is faded and the tag reads "Soon" at 11.5px', { homeSoon: o.homeSoon, menuSoon: o.menuSoon, clientSoon: o.clientSoon, look: o.look }); 
  const ov = [].concat(...['home', 'client', 'viewer'].map(k => ((o.over || {})[k] || ['(not measured)']).map(x => 'phone ' + k + ': ' + x)), ...['client', 'viewer'].map(k => ((d.over || {})[k] || ['(not measured)']).map(x => 'computer ' + k + ': ' + x)));
  ok(ov.length === 0, 'perch 14 (6): no Soon tag sits over its control\'s icon, and no Soon icon is faded (Home, a client, the photo viewer; on a phone and at a computer)', ov); }

/* 7. Esc at a computer closes the top-most layer, one per press */
await RUN('Esc', {}, [SEED13], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); o.mouse = await pg.evaluate(() => matchMedia('(hover:hover) and (pointer:fine)').matches && !document.getElementById('side'));
  await pg.click('#menuBtn'); await pg.waitForSelector('#drawer'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  o.menu = await pg.evaluate(() => ({ drawer: !!document.getElementById('drawer'), scrim: !!document.getElementById('scrim'), focus: document.activeElement ? document.activeElement.id : '' }));
  if (o.menu.drawer) await pg.evaluate(() => document.getElementById('scrim').click());
  await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph');
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(120); o.viewer = await pg.evaluate(() => ({ open: !!document.getElementById('viewer'), view: window.Perch.state.view }));
  await pg.click('#jobBtn'); await pg.waitForSelector('#pick'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(120); o.job = await pg.evaluate(() => !!document.getElementById('pick'));
  await pg.click('#showBtn'); await pg.waitForFunction(() => document.querySelectorAll('#pick .scrow img').length === 2); await pg.click('#pick [data-cmp]'); await pg.waitForSelector('#cmp');
  const LY = () => pg.evaluate(() => [document.getElementById('cmp') ? 'compare' : '', document.querySelector('#pick.scs') ? 'show' : '', window.Perch.state.view].filter(Boolean).join('+'));
  o.s0 = await LY(); for (const k of ['s1', 's2', 's3']) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(120); o[k] = await LY(); }
}, ctx, { width: 1000, height: 800 });
{ const o = LD['Esc'] || {};
  ok(o.mouse && !!o.menu && !o.menu.drawer && !o.menu.scrim && o.menu.focus === 'menuBtn' && !!o.viewer && !o.viewer.open && o.viewer.view === 'profile' && o.job === false && o.s0 === 'compare+show+profile' && o.s1 === 'show+profile' && o.s2 === 'profile' && o.s3 === 'profile', 'perch 14 (7): on a computer Esc closes the top-most layer, one per press: the menu (focus back on Menu), the photo viewer, a sheet, then Before and after before the Show a customer under it', o); }

/* 8. the status bar: six equal columns, a tick in each step done, a ring round the step now, labels that never touch */
const BAR14 = () => { const st = [...document.querySelectorAll('.bar .step')]; if (st.length !== 6) return { n: st.length };
  const tr = s => { const rg = document.createRange(); rg.selectNodeContents(s); const rs = [...rg.getClientRects()].filter(r => r.width > 0); return { l: Math.min(...rs.map(r => r.left)), r: Math.max(...rs.map(r => r.right)), t: Math.min(...rs.map(r => r.top)) }; };
  const tx = st.map(tr), w = st.map(s => Math.round(s.getBoundingClientRect().width * 10) / 10), top = st.map(s => s.getBoundingClientRect().top);
  const dot = s => { const a = getComputedStyle(s, '::after'); return { bg: a.backgroundColor, img: a.backgroundImage.slice(0, 30), sh: a.boxShadow, z: a.zIndex }; };
  const of = k => st.filter(s => k === 'wait' ? !s.classList.contains('done') && !s.classList.contains('now') : s.classList.contains(k)).map(dot);
  return { n: 6, bw: Math.round(document.querySelector('.bar').getBoundingClientRect().width), w, eq: Math.max(...w) - Math.min(...w) <= 1, gaps: tx.slice(1).map((x, i) => Math.round((x.l - tx[i].r) * 10) / 10), below: tx.every((x, i) => x.t >= top[i] + 16), done: of('done'), now: of('now'), wait: of('wait') }; };
const BAROK = b => !!b && b.n === 6 && b.eq && Math.min(...b.gaps) >= 2 && b.below && b.done.length === 4 && b.done.every(d => d.bg === 'rgb(31, 107, 58)' && /svg/.test(d.img) && d.z === '1') && b.now.length === 1 && b.now[0].bg === 'rgb(255, 208, 0)' && /rgb\(20, 35, 52\) 0px 0px 0px 4px/.test(b.now[0].sh) && b.wait.length === 1 && b.wait[0].bg === 'rgb(195, 200, 204)';
await RUN('the status bar (phone)', {}, [], async (pg, o) => { await pg.goto(P14 + '?p=c3'); await pg.waitForSelector('.bar .step'); o.b = await pg.evaluate(BAR14); });
{ let c2 = null; try { c2 = await IPAD14(); } catch (e) {} if (c2) { await RUN('the status bar (iPad)', {}, [], async (pg, o) => { await pg.goto(P14 + '?p=c3'); await pg.waitForSelector('.bar .step'); o.b = await pg.evaluate(BAR14); }, c2); await c2.close(); } }
await RUN('the status bar (computer)', {}, [], async (pg, o) => { await pg.goto(P14); await pg.waitForSelector('#side .drow'); await pg.click('#side .drow[data-dpid="c3"]'); await pg.waitForSelector('.bar .step'); o.b = await pg.evaluate(BAR14); }, ctx, DESK);
{ const p = (LD['the status bar (phone)'] || {}).b, i = (LD['the status bar (iPad)'] || {}).b, d = (LD['the status bar (computer)'] || {}).b;
  ok(BAROK(p) && BAROK(i) && BAROK(d), 'perch 14 (8): the status bar is six equal columns, each dot above its label and the line; a step done is green with a white tick, the step now is the yellow with a dark ring, a step to come is grey; no two labels touch (a phone, an iPad, the computer\'s side column)', { phone: p, ipad: i, desk: d }); }

/* 9. icons: Send is a paper plane, Team chat is two bubbles with a "Staff only" tag; Text keeps one bubble; Share clean
   is a box with an up arrow (so already in perch 13g) */
await RUN('icons', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  const PATHS = sel => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel, s = e ? e.querySelector('svg') : null; return s ? [...s.querySelectorAll('path')].map(p => p.getAttribute('d')).join(' ') + (s.querySelector('circle') ? ' +circle' : '') : ''; };
  Object.assign(o, await pg.evaluate((P) => { const f = new Function('return ' + P)(), by = t => [...document.querySelectorAll('.acts .act4')].find(b => b.textContent.trim() === t), cr = document.querySelector('.chatrow');
    return { send: f(by('Send')), text: f(by('Text')), chat: f(cr), staff: ((cr && cr.querySelector('.staffonly')) || {}).textContent || '' }; }, PATHS.toString()));
  await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#vChat');
  Object.assign(o, await pg.evaluate((P) => { const f = new Function('return ' + P)(), sv = [...document.querySelectorAll('#viewer .vact')].find(b => /Send/.test(b.textContent)); return { vshare: f('#vShare'), vchat: f('#vChat'), vsend: f(sv) }; }, PATHS.toString()));
  await pg.click('#vClose'); await pg.click('.chatrow'); await pg.waitForSelector('.chathead');
  o.head = await pg.evaluate(() => { const h = document.querySelector('.chathead'), s = h.querySelector('svg'); return { t: h.innerText.replace(/\s+/g, ' ').trim(), paths: s ? s.querySelectorAll('path').length : 0, tag: (h.querySelector('.staffonly') || {}).textContent || '' }; });
});
{ const o = LD['icons'] || {}, PLANE = 'M21 3 3 10.5l7.5 3 3 7.5z M21 3 10.5 13.5', BUB2 = 'M3 4.5h12v8.5H8.5L5 15.5V13H3z M17 8.5h4V17h-2v2.5L15.5 17H10v-2', K = LD['the colours (computer)'] || {};
  ok(o.send === PLANE && o.vsend === PLANE, 'perch 14 (9): Send (to the homeowner) is a paper plane, on the client page and in the photo viewer', { send: o.send, vsend: o.vsend });
  ok(o.chat === BUB2 && o.vchat === BUB2 && o.staff === 'Staff only' && !!o.head && o.head.paths === 2 && o.head.tag === 'Staff only' && /^Team chat/.test(o.head.t) && /Staff only/.test(K.head || ''), 'perch 14 (9): Team chat is two speech bubbles with a small "Staff only" tag (the client page row, the photo viewer\'s Chat, the chat page, the computer\'s chat panel)', { chat: o.chat, vchat: o.vchat, staff: o.staff, head: o.head, desk: K.head });
  ok(o.text === 'M4 5h16v11H9l-5 4z' && o.vshare === 'M12 15V4M8 8l4-4 4 4M7 11H5v9h14v-9h-2', 'perch 14 (9): the homeowner Text keeps its single bubble; Share clean is a box with an up arrow (so already in perch 13g)', { text: o.text, share: o.vshare }); }

/* 10. Nearby never hides a client; the camera chooser says "Nearest first" and "You're at" only when true */
const GEO = { __geo: { c3: { lat: 39.8876, lon: -84.1994 }, b2: { lat: 39.69, lon: -84.17 } } };
await RUN('Nearby', GEO, [() => { try { localStorage.setItem('perch.fav.rep@cardinal.test', JSON.stringify(['a1'])); } catch (e) {} }], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.auto = await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]'));
  if (!o.auto) { await pg.click('#home [data-hsort="nearby"]'); await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]')); }
  o.near = await pg.evaluate(() => [...document.querySelectorAll('#home .pcard')].map(c => c.dataset.pid).join());
  await pg.click('#home [data-hsort="recent"]'); o.recent = await pg.evaluate(() => [...document.querySelectorAll('#home .pcard')].map(c => c.dataset.pid).join());
  await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await pg.waitForTimeout(250);
  o.note = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent); o.first = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-choose]')].slice(0, 3).map(b => b.dataset.choose).join());
  await pg.fill('#chq', 'birch'); await pg.waitForTimeout(80); o.birch = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent);
});
await RUN('the chooser with no saved points', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.here); await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await pg.waitForTimeout(250);
  o.here = await pg.evaluate(() => !!window.Perch.state.here); o.note = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent);
});
{ let cx = null; try { cx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 39.8966, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] }); await cx.route('**/*', ROUTE14); } catch (e) {}
  if (cx) { await RUN('the chooser 1 km away', GEO, [], async (pg, o) => {
    await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.here); await pg.click('#shoot'); await pg.waitForSelector('#pick [data-choose]'); await pg.waitForTimeout(250);
    o.note = await pg.evaluate(() => (document.querySelector('#pick h3 + p') || {}).textContent); o.first = await pg.evaluate(() => [...document.querySelectorAll('#pick [data-choose]')].slice(0, 1).map(b => b.dataset.choose).join());
  }, cx); await cx.close(); } }
{ const nb = LD['Nearby'] || {}, ng = LD['the chooser with no saved points'] || {}, nk = LD['the chooser 1 km away'] || {}, nr = (nb.near || '').split(','), rc = (nb.recent || '').split(',');
  ok(nr.slice(0, 3).join() === 'c3,b2,a1' && nr.length === 6 && nr.slice().sort().join() === rc.slice().sort().join(), 'perch 14 (10): Nearby lists the clients with a saved map point first, nearest first, then the rest (a starred one first) with no distance: it never hides a client', nb);
  ok(nb.note === 'You’re at 3 Cedar Ct. Nearest first.' && (nb.first || '').split(',')[0] === 'c3' && nb.birch === 'Nearest first.' && ng.here && ng.note === 'Most recent first.' && nk.note === 'Nearest first.' && nk.first === 'c3', 'perch 14 (10): the camera\'s "Photos for which client?" says "Nearest first" only when the list is in distance order, and "You\'re at <street>" only within about 150 m of that client\'s saved point (not 1 km away)', { nb, ng, nk }); }

/* 11. at a computer, a file dragged over Show a customer shows nothing and a drop is ignored */
await RUN('drop while showing', {}, [SEED13], async (pg, o) => {
  const DRAG = () => { const b = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([b], 'roof.gif', { type: 'image/gif' }));
    document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); const shown = !!document.getElementById('dropz'), eff = dt.dropEffect;
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); return { shown, eff }; };
  await pg.goto(P14); await pg.waitForSelector('#side .drow'); await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat #showBtn'); await pg.click('#chat #showBtn'); await pg.waitForSelector('#pick .scrow');
  o.open = await pg.evaluate(DRAG); await pg.waitForTimeout(700);
  o.openIns = await pg.evaluate(() => window.__calls.inserts.filter(i => i.table === 'project_photos').length); o.still = await pg.evaluate(() => !!document.querySelector('#pick.scs'));
  await pg.click('#scX'); await pg.waitForFunction(() => !document.getElementById('pick'));
  o.closed = await pg.evaluate(DRAG); o.closedIns = await WAITF(pg, () => window.__calls.inserts.filter(i => i.table === 'project_photos').length === 1, null, 8000);
}, ctx, DESK);
{ const o = LD['drop while showing'] || {};
  ok(!!o.open && !o.open.shown && o.open.eff === 'none' && o.openIns === 0 && o.still && !!o.closed && o.closed.shown && o.closedIns, 'perch 14 (11): at a computer, with Show a customer open a dragged file shows nothing and a drop is ignored (nothing is added, the sheet stays); closed, a drop adds the photo as before', o); }

/* 12. a reload that brings Show a customer back: "Opening…" with a spinner on the cover until the client is ready */
await RUN('Opening', {}, [SEED13, WATCH], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#showBtn'); await pg.click('#showBtn'); await pg.waitForSelector('#pick .scrow');
  await pg.evaluate(() => { sessionStorage.setItem('p13gwatch', '1'); sessionStorage.setItem('p13gslow', '1'); });
  await pg.reload({ waitUntil: 'domcontentloaded' });
  o.seen = await WAITF(pg, () => !!document.querySelector('#scrim .scopen') && !document.getElementById('pick'));
  o.during = await pg.evaluate(() => { const c = document.querySelector('#scrim .scopen'), s = c && c.querySelector('.spin'), r = c ? c.getBoundingClientRect() : null, a = document.getElementById('app'); return { text: c ? c.textContent.trim() : '', spin: s ? getComputedStyle(s).animationName : '', inView: !!r && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight, role: c ? c.getAttribute('role') : '', app: a ? getComputedStyle(a).visibility : '' }; });
  o.cover = await pg.evaluate(COVER);
  await pg.waitForSelector('#pick.scs .scrow'); await pg.waitForTimeout(150);
  o.after = await pg.evaluate(() => ({ gone: !document.querySelector('.scopen'), seen: window.__seen ? Object.assign({}, window.__seen) : null }));
  await pg.evaluate(() => { sessionStorage.removeItem('p13gslow'); sessionStorage.removeItem('p13gwatch'); });
});
{ const o = LD['Opening'] || {};
  ok(o.seen && !!o.during && o.during.text === 'Opening…' && o.during.spin === 'perchspin' && o.during.inView && o.during.role === 'status' && o.during.app === 'hidden' && !!o.cover && o.cover.n === 0 && !!o.after && o.after.gone && CLEAN({ seen: o.after.seen }), 'perch 14 (12): a reload that brings Show a customer back shows a small "Opening…" with a turning spinner on the cover until the client is ready, with nothing of the staff page behind it in any frame; then the sheet replaces it', o); }
'''

GATE14R = r'''/* ---- perch 14, after the review: ten more checks, each red without its fix ---- */
/* 8. a job lost after it was scheduled, or put on hold after it was approved, got as far as that stage */
await RUN('how far a lost job got', { __lostLate: true, __holdLate: true }, [], async (pg, o) => {
  const B = () => pg.evaluate(() => { const b = document.querySelector('.bar'); return { aria: b ? b.getAttribute('aria-label') : '', note: (document.querySelector('.offnote') || {}).textContent || '', dots: [...document.querySelectorAll('.bar .step')].map(s => s.classList.contains('done') ? 'd' : s.classList.contains('now') ? 'n' : '-').join('') }; });
  await pg.goto(P14 + '?p=e5'); await pg.waitForSelector('.bar.off'); o.lost = await B();
  await pg.goto(P14 + '?p=f6'); await pg.waitForSelector('.bar.off'); o.hold = await B();
});
{ const o = LD['how far a lost job got'] || {};
  ok(!!o.lost && o.lost.aria === 'Lost. Got as far as Scheduled' && o.lost.note === 'Got as far as Scheduled' && o.lost.dots === 'dddd--' && !!o.hold && o.hold.aria === 'On hold. Got as far as Approved' && o.hold.note === 'Got as far as Approved' && o.hold.dots === 'ddd---', 'perch 14 (8, after the review): a job lost after it was scheduled reads "Got as far as Scheduled" and one put on hold after it was approved "Got as far as Approved" (the stages the CRM stamped on it), with those steps ticked', o); }

/* 8. on a 360 or 320 wide phone no two status bar labels touch (they sit on two staggered lines there) */
const BARN = () => { const st = [...document.querySelectorAll('.bar .step')];
  const tx = st.map(s => { const rg = document.createRange(); rg.selectNodeContents(s); const rs = [...rg.getClientRects()].filter(r => r.width > 0); return { l: Math.min(...rs.map(r => r.left)), r: Math.max(...rs.map(r => r.right)), t: Math.min(...rs.map(r => r.top)), b: Math.max(...rs.map(r => r.bottom)) }; });
  const touch = []; for (let i = 0; i < tx.length; i++) for (let j = i + 1; j < tx.length; j++) { const a = tx[i], b = tx[j]; if (Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0 && b.l - a.r < 2) touch.push(i + '-' + j + ' ' + Math.round((b.l - a.r) * 10) / 10); }
  return { n: st.length, touch, over: document.documentElement.scrollWidth > innerWidth, below: tx.every((x, i) => x.t >= st[i].getBoundingClientRect().top + 16) }; };
await RUN('the status bar on narrow phones', {}, [], async (pg, o) => {
  for (const w of [360, 320]) { await pg.setViewportSize({ width: w, height: 800 }); for (const id of ['b2', 'f6', 'c3', 'd4']) { await pg.goto(P14 + '?p=' + id); await pg.waitForSelector('.bar .step'); o[w + ' ' + id] = await pg.evaluate(BARN); } } });
{ const o = LD['the status bar on narrow phones'] || {}, k = Object.keys(o), bad = k.filter(x => !(o[x].n === 6 && !o[x].touch.length && !o[x].over && o[x].below));
  ok(k.length === 8 && bad.length === 0, 'perch 14 (8, after the review): on a 360 or 320 wide phone no two status bar labels touch, whichever step is current (Inspected, Approved, In progress, Complete), each still under its dot, and nothing runs off the screen', bad.map(x => x + ': ' + JSON.stringify(o[x]))); }

/* 10. Nearby with 12 clients that have a saved map point still shows the starred client and the most recent ones with none */
await RUN('Nearby with 12 saved points', { __extra: 12 }, [() => { try { localStorage.setItem('perch.fav.rep@cardinal.test', JSON.stringify(['a1'])); } catch (e) {} }], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard');
  o.auto = await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]'));
  if (!o.auto) { await pg.click('#home [data-hsort="nearby"]'); await WAITF(pg, () => !!document.querySelector('#home [data-hsort="nearby"][aria-pressed="true"]')); }
  o.near = await pg.evaluate(() => [...document.querySelectorAll('#home .pcard')].map(c => c.dataset.pid).join());
});
{ const o = LD['Nearby with 12 saved points'] || {}, r = (o.near || '').split(','), x = r.filter(id => /^x\d+$/.test(id));
  ok(r.length === 12 && r[0] === 'x11' && x.length >= 6 && r.slice(0, x.length).every(id => /^x\d+$/.test(id)) && r.indexOf('a1') !== -1 && r.indexOf('c3') !== -1, 'perch 14 (10, after the review): with 12 clients that have a saved map point, Nearby still shows the starred client and the most recent ones that have none (after the nearest, which come first)', o); }

/* 3. the hint text in every search and message box is the muted ink (4.5:1 or more; Safari's own grey is 2.35:1) */
const PHC = () => [...document.querySelectorAll('input[placeholder], textarea[placeholder]')].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e, '::placeholder'); return e.id + ' ' + s.color + ' ' + s.opacity; });
await RUN('placeholders (phone)', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#hq'); o.home = await pg.evaluate(PHC);
  await pg.click('#shoot'); await pg.waitForSelector('#chq'); o.chooser = await pg.evaluate(PHC); await pg.evaluate(() => document.getElementById('scrim').click()); await pg.waitForFunction(() => !document.getElementById('pick'));
  await pg.click('#seeAll'); await pg.waitForSelector('#q'); o.list = await pg.evaluate(PHC);
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatmsg'); o.chat = await pg.evaluate(PHC);
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('#menuBtn'); await pg.click('#drawer [data-go="past"]'); await pg.waitForSelector('#pq'); o.past = await pg.evaluate(PHC);
  o.rule = await pg.evaluate(() => [...document.styleSheets].some(sh => { try { return [...sh.cssRules].some(r => /input::placeholder/.test(r.selectorText || '') && /textarea::placeholder/.test(r.selectorText || '') && r.style.color === 'var(--muted)' && r.style.opacity === '1'); } catch (e) { return false; } }));
});
await RUN('placeholders (computer)', {}, [], async (pg, o) => { await pg.goto(P14); await pg.waitForSelector('#dq'); o.desk = await pg.evaluate(PHC); }, ctx, DESK);
{ const o = LD['placeholders (phone)'] || {}, d = LD['placeholders (computer)'] || {}, all = [].concat(o.home || [], o.chooser || [], o.list || [], o.chat || [], o.past || [], d.desk || []), ids = new Set(all.map(s => s.split(' ')[0]));
  ok(['hq', 'chq', 'q', 'chatmsg', 'pq', 'dq'].every(i => ids.has(i)) && all.every(s => / rgb\(77, 90, 104\) 1$/.test(s)) && o.rule === true, 'perch 14 (1, after the review): the hint text in every search and message box (Home, the camera chooser, Clients, Team chat, Past jobs, the computer\'s top search) is the muted ink at full strength, set by the page so Safari does not use its own pale grey', { all, rule: o.rule }); }

/* the Team chat count on the client page: nothing while the chat is loading or could not load, then the count */
await RUN('the chat count while the chat loads', { PERCH_LOAD_MS: 5000, __hang: { chat: 3500 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  o.busy = await pg.evaluate(() => window.Perch.state.chatBusy); o.during = await pg.evaluate(() => { const c = document.getElementById('chatcount'); return c ? c.textContent + '/' + getComputedStyle(c).display : null; });
  o.later = await WAITF(pg, () => (document.getElementById('chatcount') || {}).textContent === '2' && getComputedStyle(document.getElementById('chatcount')).display !== 'none', null, 4000);
});
{ const o = LD['the chat count while the chat loads'] || {}, f = LD['chat fail'] || {};
  ok(o.busy === true && o.during === '/none' && o.later && f.row === '/none', 'perch 14 (3, after the review): the Team chat row on a client shows no count while the chat is loading or could not load (never a 0 that is not known), and the count when the chat arrives', { slow: o, fail: f.row }); }

/* a chat read that fails just after a message was sent keeps the messages on screen */
await RUN('a chat read that fails after a send', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .cmsg');
  await pg.evaluate(() => { window.__fail = { chat: 1 }; }); await pg.fill('#chatmsg', 'Sample note'); await pg.click('#chatgo');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'job_messages') && window.__fail.chat === 0); await pg.waitForTimeout(250);
  o.list = await pg.evaluate(() => ({ n: document.querySelectorAll('#chatlist .cmsg').length, empty: /No messages yet/.test((document.getElementById('chatlist') || {}).textContent || ''), toast: (document.getElementById('toast') || {}).textContent || '' }));
  await pg.click('.top [data-go="profile"]'); await pg.waitForSelector('.chatrow'); o.count = await pg.evaluate(() => (document.getElementById('chatcount') || {}).textContent);
});
{ const o = LD['a chat read that fails after a send'] || {};
  ok(o.sent && !!o.list && o.list.n === 2 && !o.list.empty && /^Sent\./.test(o.list.toast) && o.count === '2', 'perch 14 (3, after the review): when the chat cannot be read again just after a message was sent, the messages already shown stay (not "No messages yet", not a count of 0) and a line says it was sent', o); }

/* a photo added after the client's photos failed to load: the photos and their counts come back */
await RUN('a photo added after the photos failed', { __fail: { photos: 1 } }, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); o.line = await WAITF(pg, () => !!document.querySelector('#gal .lfail'));
  await pg.setInputFiles('#libIn', { name: 'add.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  o.added = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos'), null, 8000);
  o.drawn = await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 0 && !document.querySelector('#gal .lfail'), null, 6000); await pg.waitForTimeout(150);
  o.nums = await pg.evaluate(() => ({ all: ((document.querySelector('[data-filt="all"]') || {}).textContent || '').trim(), head: ((document.querySelector('.ghead h2') || {}).textContent || '').trim(), lerr: !!(window.Perch.state.lerr || {}).photos }));
});
{ const o = LD['a photo added after the photos failed'] || {};
  ok(o.line && o.added && o.drawn && !!o.nums && o.nums.all === 'All 131' && o.nums.head === 'Photos 131' && !o.nums.lerr, 'perch 14 (3, after the review): a photo added after the client\'s photos failed to load brings the photos back with their counts ("All 131", "Photos 131"), not blank counts until Retry', o); }

/* 6. on a 320 wide phone the photo viewer's five actions are all on the screen */
await RUN('the photo viewer on a 320 phone', {}, [], async (pg, o) => {
  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph'); await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vact');
  o.vw = await pg.evaluate(() => innerWidth); o.over = await pg.evaluate(TAGOVER);
  o.btns = await pg.evaluate(() => [...document.querySelectorAll('#viewer .vacts .vact')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; }));
}, ctx, { width: 320, height: 700 });
{ const o = LD['the photo viewer on a 320 phone'] || {}, b = o.btns || [];
  ok(b.length === 5 && b.every(x => x.l >= 0 && x.r <= o.vw && x.w >= 44 && x.h >= 44) && !!o.over && o.over.length === 0, 'perch 14 (6, after the review): on a 320 wide phone all five of the photo viewer\'s actions are on the screen (Send was off its edge), each 44px or more, with no Soon tag over an icon', o); }

/* at a computer, leaving a client that is still loading (Recents, Past jobs in the side panel) is not undone when it loads */
await RUN('leaving a client still loading', { __slow: 'a1', __slowMs: 2500 }, [], async (pg, o) => {
  const V = () => pg.evaluate(() => window.Perch.state.view);
  await pg.goto(P14); await pg.waitForSelector('#side .drow');
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForTimeout(200); await pg.click('#side [data-go="recents"]'); await pg.waitForTimeout(3800); o.recents = await V();
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForTimeout(200); await pg.click('#side [data-go="past"]'); await pg.waitForTimeout(3800); o.past = await V();
  await pg.click('#side .drow[data-dpid="a1"]'); o.opens = await WAITF(pg, () => window.Perch.state.view === 'profile' && document.querySelectorAll('#gal .ph').length === 50, null, 7000);
}, ctx, DESK);
{ const o = LD['leaving a client still loading'] || {};
  ok(o.recents === 'recents' && o.past === 'past' && o.opens, 'perch 14 (3, after the review): at a computer, Recents or Past jobs picked while a client is still loading stay on screen when the client finishes loading (it no longer pulls the page back); a client opened and left alone still opens', o); }
'''

LOG14 = ("**perch 14: CompanyCam colours and what was still broken (5 Dec 2026).** The whole app moves to CompanyCam's palette: a navy side panel and menu "
         "with light text and a teal tint on the row open, ink text on a light page, white cards with 8px corners, blue main buttons (Take photo, Upload, "
         "Send, Sign in) and links, a light fill with a blue edge for a pressed chip, Call and Text in navy, red count badges with white text, the brand "
         "yellow for the step now and the Soon tag; the theme colour and the manifest follow (icons unchanged); every text on its background is 4.5:1 or "
         "more. The gallery filters read the whole job from the database, 50 at a time with Show earlier, and each chip carries its count (a count-only "
         "read). No screen sticks on Loading: Updates, Recents, the client list, a client's photos, the chat, Past jobs, Show a customer, the admin card "
         "and the map show a plain line with Retry when a load fails or takes about 10 s, and a late answer replaces the line; a client's photo count is left blank, not 0, until its photos load. A phone number typed with "
         "or without dashes, spaces, dots, brackets or a leading 1 finds its client (past jobs carry no phone). By day / By shot, All, the map pins (a "
         "clear 44px circle under each dot) and the map's zoom buttons are 44px. Soon controls are no longer faded, the tag no longer sits on the photo viewer's icons, and all say Coming soon: <feature>. "
         "Esc closes the top-most layer, one per press (the menu too). The status bar is six equal columns with a tick in each step done and a ring "
         "round the step now; lost or on hold reads Got as far as <step>. Send is a paper plane, Team chat two bubbles with a Staff only tag. Nearby "
         "lists clients with no map point after the others instead of hiding them; the camera's chooser says Nearest first, and You're at <street> "
         "within about 150 m, only when true. At a computer a file dragged over Show a customer is ignored. A reload that brings Show a customer back "
         "shows Opening with a spinner on the cover. After the review of this build, ten more: a job lost or on hold after Approved or Scheduled reads that "
         "stage (the CRM's t_<Stage> times in the checklist); Nearby with 12 or more saved points keeps the starred client and the most recent ones with no "
         "point; the hint text in search and message boxes is the muted ink (Safari's own grey was 2.35:1); under 370px the status bar's labels sit on two "
         "staggered lines; a number partly typed after +1 finds its client; the Team chat row shows no count until the chat has loaded; the photo viewer's "
         "five actions fit a 320px phone; at a computer Recents or Past jobs picked while a client loads stay put; a chat read that fails keeps the "
         "messages shown (and a send says it was sent); a photo added after the photos failed to load brings the counts back. "
         "Not run: a real phone or iPad, Theo's eyes, the real database. gate_perch1.mjs 262 -> 311 checks, all green on perch 14 (phone 390, iPad "
         "1194 touch, computer 1720, monitor 3440, and 360/320 phones for the bar and the viewer); a FAIL line now prints its detail. On perch 13g 57 go "
         "red without crashing (254/311): 48 of the 49 new checks (the 49th records that Text and Share clean were already right) and the 9 older checks "
         "whose words or numbers this build changes; on perch 14 before the review's fixes the 10 checks for them go red (301/311). "
         "Script: patch_perch14.py.")

g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'perch 14' not in g


def gsub(a, b, n=1):
    global g
    g = sub(g, a, b, n)


# a FAIL line prints its detail
gsub("const ok = (c, what) => { n++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + what); };",
     "const ok = (c, what, detail) => { n++; if (!c) fails++; let d = ''; if (!c && detail !== undefined) { try { d = ' — ' + JSON.stringify(detail).slice(0, 1600); } catch (e) { d = ' — (the detail could not be shown)'; } } console.log((c ? 'PASS ' : 'FAIL ') + what + d); };")

# the fake database: a count-only read (head), an "in" filter, and the perch 14 flags, read when a query runs
gsub("      select(_c, o) { st.count = !!(o && o.count); calls.selects.push({ table: name, cols: _c }); return q; },\n      eq(k, v) { st.filters.push([k, v]); return q; },\n",
     "      select(_c, o) { st.count = !!(o && o.count); st.head = !!(o && o.head); calls.selects.push({ table: name, cols: _c, head: st.head }); return q; },\n      eq(k, v) { st.filters.push([k, v]); return q; },\n      in(k, v) { st.inf = [k, (v || []).map(String)]; return q; },\n")
gsub("        if (name === 'past_installs' && window.__pastErr) return Promise.resolve({ data: null, error: { message: 'offline' } }).then(res);\n",
     r"""        if (name === 'past_installs' && window.__pastErr) return Promise.resolve({ data: null, error: { message: 'offline' } }).then(res);
        /* perch 14: which read this is, for window.__fail = { kind: how many fail } and window.__hang = { kind: ms, once } */
        const kind = name === 'projects' ? 'clients' : name === 'job_messages' ? 'chat' : name === 'past_installs' ? 'past' : name === 'past_installs_private' ? 'priv'
          : name !== 'project_photos' ? '' : st.head ? 'count' : !st.filters.length && !st.inf && st.lim === 160 ? 'recents' : st.inf || st.filters.some(f => f[0] === 'stage_mark') ? 'filt' : st.filters.length === 1 && st.filters[0][0] === 'project_id' && !st.notnull ? 'photos' : '';
        if (kind && window.__fail && window.__fail[kind] > 0) { window.__fail[kind]--; return Promise.resolve({ data: null, error: { message: 'offline' }, count: null }).then(res); }
        const hang = kind && window.__hang && window.__hang[kind]; if (hang) delete window.__hang[kind];
""")
gsub("        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });\n",
     r"""        /* perch 14: a1's photos marked Before (60, from the 41st newest) and After (3, the 101st to 103rd), and saved map points */
        if (name === 'project_photos' && window.__marks) rows = rows.map(r => { const m = /^p(\d+)$/.exec(r.id), k = m ? +m[1] : -1; return k >= 40 && k < 100 ? Object.assign({}, r, { stage_mark: 'before' }) : k >= 100 && k < 103 ? Object.assign({}, r, { stage_mark: 'after' }) : r; });
        if (name === 'projects' && window.__geo) rows = rows.map(r => { const gp = window.__geo[r.id]; if (!gp) return r; let c = {}; try { c = JSON.parse(r.checklist || '{}') || {}; } catch (e) {} c.geo = gp; return Object.assign({}, r, { checklist: JSON.stringify(c) }); });
        if (st.inf) rows = rows.filter(r => st.inf[1].includes(String(r[st.inf[0]])));
        st.filters.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
""")
gsub("        return (slow ? new Promise(r => setTimeout(r, name === 'past_installs_private' ? window.__slowPriv : (window.__slowMs || 500))) : Promise.resolve()).then(() => ({ data: rows, error: null, count: st.count ? total : null })).then(res);\n",
     "        return (hang ? new Promise(r => setTimeout(r, hang)) : slow ? new Promise(r => setTimeout(r, name === 'past_installs_private' ? window.__slowPriv : (window.__slowMs || 500))) : Promise.resolve()).then(() => ({ data: st.head ? null : rows, error: null, count: st.count || st.head ? total : null })).then(res);\n")
# the stand-in map library: zoom buttons where a check asks for them, and the attribution prefix
gsub("    map: (id) => { rec.maps++; const m = { setView(ll, z, o) {",
     "    map: (id) => { rec.maps++; if (window.__zoomUi) { const z = document.createElement('div'); z.className = 'leaflet-bar'; z.innerHTML = '<a href=\"#\" role=\"button\" aria-label=\"Zoom in\">+</a><a href=\"#\" role=\"button\" aria-label=\"Zoom out\">-</a>'; document.getElementById(id).appendChild(z); } const m = { attributionControl: { setPrefix(v) { rec.prefix = v; } }, setView(ll, z, o) {")

# checks whose wording or numbers perch 14 changes
gsub("ok((await page.locator('[data-filt]').allInnerTexts()).join('|') === 'All 130|Before|Build|After|Insp.', 'the photo filters are All, Before, Build, After, Insp.');",
     "ok((await page.locator('[data-filt]').allInnerTexts()).join('|') === 'All 130|Before 0|Build 0|After 0|Insp. 0', 'the photo filters are All, Before, Build, After, Insp. (perch 14: each with its count for the whole job)', await page.locator('[data-filt]').allInnerTexts());")
gsub("ok(/later update/.test(await page.locator('#toast').innerText()), 'a not-yet-built button says so and does nothing else');",
     "{ const t = await page.locator('#toast').innerText(); ok(t === 'Coming soon: inspection reports.', 'a not-yet-built button says so and does nothing else (perch 14: \"Coming soon: inspection reports.\")', t); }")
gsub("ok(await page.locator('.bar.off').count() === 1 && /Lost/.test(await page.locator('.offnote').innerText()), 'a Lost job greys the bar and says Lost');",
     "{ const o = await page.evaluate(() => ({ off: document.querySelectorAll('.bar.off').length, note: (document.querySelector('.offnote') || {}).textContent || '', aria: document.querySelector('.bar') ? document.querySelector('.bar').getAttribute('aria-label') : '' }));\n  ok(o.off === 1 && o.note === 'Got as far as Lead' && o.aria === 'Lost. Got as far as Lead', 'a Lost job greys the bar and says how far it got (perch 14: \"Got as far as Lead\")', o); }")
gsub("const m1 = await pg.evaluate(() => ({ n: window.__L.markers.length, fills:",
     "const m1 = await pg.evaluate(() => ({ n: window.__L.markers.length, dots: window.__L.markers.filter(m => m.o.radius === 9).length, hits: window.__L.markers.filter(m => m.o.radius === 22).length, fills:")
gsub("  ok(m1.view === 'map' && m1.count === '2 of 5' && m1.n === 3 && m1.fits >= 1",
     "  /* perch 14: each client pin is a dot and, under it, a clear 44px circle that takes the tap */\n  ok(m1.view === 'map' && m1.count === '2 of 5' && m1.dots === 2 && m1.hits === 2 && m1.n === 5 && m1.fits >= 1")
gsub("{ const sel = await page.evaluate(() => window.__calls.selects.filter(x => x.table === 'project_photos').map(x => x.cols));",
     "{ const sel = await page.evaluate(() => window.__calls.selects.filter(x => x.table === 'project_photos' && !x.head).map(x => x.cols));   /* perch 14: a count-only read fetches no photo */")
gsub("b0.build === 'perch 13g · past jobs · 2026-12-05'", "b0.build === 'perch 14 · colours and fixes · 2026-12-05'")
gsub("k0.bg === 'rgb(11, 13, 15)'", "k0.bg === 'rgb(13, 27, 42)'")
gsub("later: /Spoken notes and AI guesses will land here later/.test(document.body.innerText)", "later: /Coming soon: spoken notes and AI guesses to OK\\./.test(document.body.innerText)")
gsub("o4.filt === 'after' && /Marking as After/.test(o4.mark) && o4.on === 'After'", "o4.filt === 'after' && /Marking as After/.test(o4.mark) && /^After \\d+$/.test(o4.on || '')")
gsub("rg.sc.bg === 'rgb(44, 55, 66)' && rg.past.bg === 'rgb(44, 55, 66)', 'perch 13g: a pressed colour chip (slate) gives",
     "rg.sc.bg === 'rgb(235, 239, 245)' && rg.past.bg === 'rgb(235, 239, 245)', 'perch 13g: a pressed colour chip (perch 14: a light fill with a blue edge) gives")

# perch 14, after the review: a job lost after it was scheduled, one put on hold after it was approved (the CRM keeps a
# t_<Stage> time for each stage a job enters), and N more clients with a saved map point (made-up sample streets)
gsub("  const reports = [{ project_id: 'f6', title: 'Estimate - roof' }",
     """  /* perch 14, after the review: a job lost after it was scheduled, one put on hold after it was approved (the CRM keeps a
     t_<Stage> time for each stage a job enters), and N more clients with a saved map point */
  if (window.__lostLate) projects.find(p => p.id === 'e5').checklist = JSON.stringify({ t_Lead: iso(40), t_Approved: iso(30), t_Scheduled: iso(20), t_Lost: iso(5) });
  if (window.__holdLate) Object.assign(projects.find(p => p.id === 'f6'), { stage: 'OnHold', checklist: JSON.stringify({ t_Approved: iso(30), t_OnHold: iso(5) }) });
  if (window.__extra) for (let i = 0; i < window.__extra; i++) projects.push({ id: 'x' + i, name: 'Test Extra ' + i, address: (100 + i) + ' Sample Rd, Dayton, OH', street: (100 + i) + ' Sample Rd', city: 'Dayton', phone: '', stage: 'Lead', checklist: JSON.stringify({ geo: { lat: 39.80 + i * 0.001, lon: -84.19 } }), updated_at: iso(10 + i) });
  const reports = [{ project_id: 'f6', title: 'Estimate - roof' }""")
gsub("ok(errs.length === 0, 'no page errors'", GATE14 + GATE14R + "ok(errs.length === 0, 'no page errors'")
assert 'perch 13g' in g and g.count('perch 14') > 40
save(T_GATE, g)

# ------------------------------------------------------------------------------------------------ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch13g.py.\n") and 'perch 14' not in d
d += '\n' + LOG14 + '\n'
save(T_LOG, d)
print('perch 14 written: index.html', len(h), 'chars; manifest.json')
