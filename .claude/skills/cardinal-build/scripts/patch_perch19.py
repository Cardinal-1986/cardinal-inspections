# patch_perch19.py: perch 19, "chat and today": chat that reaches people, and a Today that tells the truth.
#   1  the chat on a weak signal: "Chat is not switched on yet" only when the table is truly not there (PGRST205, 42P01,
#      "relation ... does not exist"); any other failure says "Can't reach chat. Retrying..." and reads again by itself
#      (1.5 s, then twice as long each time, at most every 30 s, only while that client's chat is on screen and Perch is
#      in view). What is typed stays in the box across repaints, retries and screens, kept per client on this device
#      until it is sent and cleared at sign-out. A send that fails keeps the words and shows Retry; each message carries
#      its own id, so a send whose answer was lost and is tried again is never saved twice
#   2  the chat on a phone: the typing box sits at the bottom just above the bottom bar; times read "2:41 PM",
#      "Yesterday 2:41 PM", "Tue 9:05 AM", then the date, with a line for each day. The grey Remove line is gone: a tap on
#      a note shows Copy and Remove (Remove only on one's own notes), and Remove can be undone for 5 seconds. A "tap
#      again" state (Call, the bar's Call) goes back after 4 seconds
#   3  the camera on a client's chat page shoots into that client and posts the photo into the chat (photo_id) with no
#      chooser, through the perch 15 queue (the note goes up once the photo is saved, under an id given when it was taken)
#   4  unread, with no new table: when each client's chat was last read is kept on this device per person; a red
#      "N new" on client cards, list rows and the computer's Home rows for newer notes from other people; Messages in
#      the menu (phone and side panel) lists the clients with notes, unread first, with the last note's first line, who
#      and when; one light read of the newest notes, every 30 s while Perch is on screen
#   5  Today tells the truth: a rep sees only the appointments they booked; Crew on site is only jobs at Scheduled with a
#      camera photo today; its photo counts are today's. Reads only what was read before
#   6  controls for features not built yet are shown only to Theo and Joan (the database's admin check), marked Preview
#   7  Home: a phone opens on Today (appointments, crew on site, today's photos) with a Today | Nearby switch (Nearby is the
#      Home it had); the choice is kept on this device once switched. At a computer Home starts with a Today block (this
#      person's appointments, or "Nothing booked today") above Jump back in
#   8  the shot list counts from Scheduled on: a lead, an estimate, a job sold and not scheduled or a lost job never shows
#      missing shots anywhere (the CRM's own stage names)
#   9  names: the first tab is Home; the photo feed is Recents everywhere (tab bar, menu, side panel, Home, empty and
#      failure lines)
#  10  gate checks for each item at 390x844, an iPad (1194x834, touch), 1720x1000 and 3440x1440, on the gate's own
#      made-up data only
#  after the review (each with a gate check that is red before it): a chat photo's note is let go only when the
#      database truly refuses it, and that is said once, in the end-of-sending message; Today is read again when the day
#      turns or it is five minutes old (and when Perch comes back into view), a photo landed from this phone counts at
#      once, and a failed read of the appointments says so with Retry; a message shows above the phone chat's typing
#      box; the chat count is red only for notes from others not read yet; a Messages row gives its last line the full
#      width; Nearby's chips are Closest | Recent; To OK's "Coming soon" line is a Preview for Theo and Joan; the chat
#      read has a time limit, and the chat and the notes are read at once when the signal comes back; two people's
#      bookings at the same time both show for Theo; an unread count that may be higher says "N+"
# Usage (from the repo root): python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch19.py [base-dir]
#   base-dir (optional) holds the perch 18 originals (index.html, gate_perch1.mjs, cardinal_build_log.md); run against
#   it again, it writes the same bytes. Writes are atomic and LF only.
import io, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else None
NBSP, CR = chr(0xA0), chr(13)
U = chr(92) + 'u'   # a JS unicode escape, built so this file never holds one

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(REPO, '.claude', 'skills', 'cardinal-build', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s
    tmp = p + '.tmp19'
    with io.open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        f.write(s)
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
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
assert 'perch 18' in h and 'perch 19' not in h
H_U0 = h.count(U)

h = sub(h, '  A control whose feature is not built yet carries a "Soon" tag and, tapped, only says "Coming soon: ...".\n',
        '  A control whose feature is not built yet is shown only to Theo and Joan, with a "Preview" tag, and, tapped, only says\n'
        '  "Coming soon: ...". Nobody else sees it (perch 19).\n')
h = sub(h, "var PERCH_BUILD = 'perch 18 · desk and look pass · 2026-12-05';", "var PERCH_BUILD = 'perch 19 · chat and today · 2026-12-05';")

# ---- CSS
h = sub(h, '.soon:after{content:"Soon";position:absolute;', '.soon:after{content:"Preview";position:absolute;')
CSS19 = r'''/* perch 19: chat that reaches people, and a Today that tells the truth */
.cday{display:flex;align-items:center;gap:10px;margin:6px 0 0;color:var(--muted);font-size:12px;font-weight:600}
.cday:before,.cday:after{content:"";flex:1;height:1px;background:var(--line)}
#chatlist .cmsg{cursor:pointer}
#chatlist .cmsg.open{box-shadow:0 0 0 2px var(--primary)}
.cmsg .mh span{white-space:nowrap}
.cmsg .mph{position:relative}
.cmsg .mph .qb{position:absolute;left:5px;top:5px;font:600 12px var(--body);background:rgba(20,35,52,.88);color:#fff;border-radius:4px;padding:2px 6px}
.cmsg .mph .qb.bad{background:var(--red-ink)}
.cacts{display:flex;justify-content:flex-end;gap:8px;margin:8px 0 0}
.cacts button{min-width:76px;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font-weight:700;font-size:14px}
.cacts button[data-crm]{color:var(--red-ink);border-color:var(--red-ink)}
.cgone{align-self:stretch;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:52px;padding:4px 4px 4px 14px;border-radius:8px;background:var(--navy);color:#fff;font-weight:600;font-size:14px}
.cgone button{min-width:76px;min-height:44px;border:0;border-radius:8px;background:transparent;color:#fff;font-weight:700;font-size:14px;text-decoration:underline}
.cwarn{align-self:stretch;justify-content:space-between;padding:6px 6px 6px 14px;border-radius:8px;background:var(--amber-bg);color:var(--amber-ink);font-weight:600;font-size:14px;text-align:left}
.cnot{margin:0;padding:0 12px 8px;color:var(--red-ink);font-weight:600;font-size:13px}
body:not(.has-side) #chatpage .chatfoot{position:fixed;left:0;right:0;bottom:calc(66px + var(--qh,0px));margin:0 auto;max-width:640px;z-index:4}
body:not(.has-side) #chatpage .chatlist{min-height:calc(100vh - 310px);min-height:calc(100svh - 310px);justify-content:flex-end}
.nnew{display:inline-block;margin:5px 6px 0 0;padding:0 8px;border-radius:999px;background:var(--red-ink);color:#fff;font:700 12px/20px var(--body);white-space:nowrap;vertical-align:middle}
.pcap .nnew{margin:4px 0 0}
.ctable .tname .nnew,.trow .nnew,.crow .nnew{flex:none;margin:0 0 0 6px}
.client .meta.ml{display:block;white-space:normal;overflow:visible}
.hseg{display:flex;margin:6px 0 12px}
.hseg button{flex:1}
#home .tnone{margin:4px 0 12px}
.msub{margin:-4px 0 12px;color:var(--muted);font-size:14px}
.msgrow{display:flex;align-items:center;gap:12px;width:100%;min-height:72px;margin:0 0 10px;padding:12px 10px 12px 14px;text-align:left;color:var(--ink)}
.msgrow .mm{flex:1;min-width:0}
.msgrow .mt{display:flex;align-items:baseline;gap:8px}
.msgrow .mm b{flex:1;min-width:0;font-weight:700;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.msgrow time{flex:none;color:var(--muted);font-size:13px;font-weight:600;white-space:nowrap}
.msgrow .mm small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:2px 0 0;color:var(--muted);font-size:14px;line-height:1.35;white-space:normal;overflow-wrap:anywhere}
.msgrow.unread .mm small{color:var(--ink)}
.msgrow .mm .nnew{margin:6px 0 0}
.msgrow svg{flex:none;width:16px;height:16px;color:var(--muted)}
#chatcount.r{background:var(--bg);color:var(--muted)}
.chatn.r{background:var(--bg);color:var(--muted);box-shadow:0 0 0 1px var(--line)}
body.chat-docked .toast{bottom:calc(var(--cft,150px) + 10px)}
.oklater.soon{position:relative}
.htoday{margin:0 0 18px}
.tdhead{display:flex;align-items:baseline;gap:10px;min-height:44px}
.tdhead h2{margin:0;font-size:20px}
.tdhead span{color:var(--muted);font-size:14px}
.msgrow .mm b,.tdhead h2{font-family:var(--head)!important}
'''
h = sub(h, '.jdates{margin:10px 0 0;color:var(--muted);font-size:13px}\n</style>',
        '.jdates{margin:10px 0 0;color:var(--muted);font-size:13px}\n' + CSS19 + '</style>')

# ---- 2: chat times like a phone's
h = sub(h, "function tradeOf(p){ var t = ck(p).trades;", r'''/* perch 19 (2): chat times read like a phone's: "2:41 PM" today, "Yesterday 2:41 PM", "Tue 9:05 AM" within the week,
   then the date; a line for each day says Today, Yesterday, the weekday or the date. dayDiff counts the midnights
   between a time and now on this device's clock */
var CLKSP = new RegExp('[' + String.fromCharCode(8239, 160) + ']', 'g');
function clockHM(d){ return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(CLKSP, ' '); }
function dayDiff(iso){ var d = new Date(iso), t = new Date(); if(isNaN(d)) return NaN;
  return Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); }
function shortDate(d){ return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); }
function clockOf(iso){ var d = new Date(iso), n = dayDiff(iso); if(isNaN(n)) return '';
  if(n <= 0) return clockHM(d); if(n === 1) return 'Yesterday ' + clockHM(d);
  if(n < 7) return d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + clockHM(d);
  return shortDate(d); }
function dayOf(iso){ var d = new Date(iso), n = dayDiff(iso); if(isNaN(n)) return '';
  if(n <= 0) return 'Today'; if(n === 1) return 'Yesterday'; if(n < 7) return d.toLocaleDateString('en-US', { weekday: 'long' }); return shortDate(d); }
function tradeOf(p){ var t = ck(p).trades;''')

# ---- 8: the shot list from Scheduled on
h = sub(h, "function tradesWaiting(p){ var t = p ? ck(p).trades : null; return (Array.isArray(t) ? t : []).filter(function(tr){ return !SHOTS[tr]; }); }\n",
        "function tradesWaiting(p){ var t = p ? ck(p).trades : null; return (Array.isArray(t) ? t : []).filter(function(tr){ return !SHOTS[tr]; }); }\n" + r'''/* perch 19 (8): the shot list counts from Scheduled on. A lead, an estimate, a job sold and not scheduled yet, or a lost
   job never shows missing shots. The CRM's own stage names (an older name as the CRM reads it); a job on hold counts
   only when it had been scheduled */
var CRM_OLD = { Inspected: 'Prospect', 'Estimate Sent': 'Prospect', Signed: 'Approved', Complete: 'Completed' };
function crmStage(p){ var s = String((p && p.stage) || 'Lead'); return CRM_OLD[s] || s; }
var SHOTS_ON = { Scheduled: 1, Completed: 1, Invoiced: 1, Closed: 1 };
function shotsOn(p){ if(!p) return false; var s = crmStage(p); if(SHOTS_ON[s]) return true;
  if(s === 'OnHold'){ var c = ck(p); return !!(c.t_Scheduled || c.t_Completed || c.t_Invoiced || c.t_Closed); }
  return false; }
''')
h = sub(h, "function shotCount(p){ var need = shotsFor(p), have = shotHave(p);",
        "function shotCount(p){ if(!shotsOn(p)) return { need: 0, got: 0, off: true }; var need = shotsFor(p), have = shotHave(p);")

# ---- 5: today's camera photos, per client
h = sub(h, "      var m = S.meta[x.project_id] || (S.meta[x.project_id] = { n: 0, last: x.created_at, who: whoOf(x), cb: x.created_by, tb: x.taken_by, today: 0, shots: {} });\n",
        "      var m = S.meta[x.project_id] || (S.meta[x.project_id] = { n: 0, last: x.created_at, who: whoOf(x), cb: x.created_by, tb: x.taken_by, today: 0, cam: 0, shots: {} });\n")
h = sub(h, "      if(new Date(x.created_at).toDateString() === today) m.today++;\n",
        "      if(new Date(x.created_at).toDateString() === today){ m.today++;\n"
        "        /* perch 19 (5): a camera photo today means the crew is on site (rows come newest first: the first is the last) */\n"
        "        if(x.source === 'camera'){ if(!m.cam){ m.camLast = x.created_at; m.camCb = x.created_by; m.camTb = x.taken_by; } m.cam = (m.cam || 0) + 1; } }\n")
h = sub(h, "    var meta = {}; Object.keys(S.meta).forEach(function(k){ var m = S.meta[k]; meta[k] = { n: m.n, last: m.last, who: m.who, today: m.today, shots: m.shots, cover: m.cover, after: m.after }; });\n",
        "    var meta = {}; Object.keys(S.meta).forEach(function(k){ var m = S.meta[k]; meta[k] = { n: m.n, last: m.last, who: m.who, today: m.today, shots: m.shots, cover: m.cover, after: m.after, cam: m.cam, camLast: m.camLast, camCb: m.camCb, camTb: m.camTb }; });\n")
h = sub(h, "    S.appts = same ? (v.appts || []) : [];\n    if(!same) Object.keys(S.meta).forEach(function(k){ S.meta[k].today = 0; });\n",
        "    /* perch 19 (5, after the review): the appointments kept are shown only when they were read today; else Today\n"
        "       says it could not load them, with Retry */\n"
        "    S.apptsDay = same && v.apptsDay === localDay() ? v.apptsDay : '';\n"
        "    S.appts = S.apptsDay ? (v.appts || []) : [];\n"
        "    if(S.apptsDay) delete S.lerr.appts; else S.lerr.appts = 'fail';\n"
        "    if(!same) todayZero();\n"
        "    TDAY.day = localDay(); TDAY.at = same ? (+v.at || 0) : 0;\n")
h = sub(h, "evidence: S.evidence, meta: meta, appts: S.appts }));\n",
        "evidence: S.evidence, meta: meta, appts: S.appts, apptsDay: S.apptsDay || '' }));\n")
# ---- 5, after the review: the appointments read at start: a failure is a failure (Retry), never "Nothing booked"
h = sub(h, "  S.cgen = g0;\n  try{\n    var a = await sb.from('appointments').select('project_id,appt_date,appt_time,kind,title,created_by').eq('appt_date', localDay()).limit(200);\n"
           "    if(!a.error) S.appts = (a.data || []).filter(function(x){ return x.project_id && S.evidence[x.project_id]; });\n  }catch(e){}\n}\n",
        "  S.cgen = g0;\n"
        "  /* perch 19 (5, after the review): a failed read of the appointments is a failure (Retry), never \"Nothing booked\" */\n"
        "  var day = localDay();\n"
        "  try{ S.appts = await readAppts(day); S.apptsDay = day; delete S.lerr.appts; }catch(e){ S.appts = []; S.apptsDay = ''; S.lerr.appts = 'fail'; }\n"
        "  TDAY.day = day; TDAY.at = Date.now();\n}\n")
h = sub(h, "  var active = S.clients.filter(function(p){ return !offWord(p) && stepOf(p, S.evidence[p.id]) < 5; }).length, today = 0, fn = firstName();\n"
           "  Object.keys(S.meta).forEach(function(k){ today += (S.meta[k] && S.meta[k].today) || 0; });\n",
        "  var fn = firstName();\n")
h = sub(h, "    '<p class=\"dsub\">' + esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })) + ' · ' + active + (active === 1 ? ' active job' : ' active jobs') + ' · ' + today + (today === 1 ? ' photo' : ' photos') + ' added today</p>' +\n",
        "    '<p class=\"dsub\">' + esc(deskSub()) + '</p>' +   /* perch 19 (5, after the review): drawn again when Today is read again */\n")
# ---- 8, after the review: To OK's "Coming soon" line is a Preview for Theo and Joan only
h = sub(h, "  var later = '<p class=\"oklater\">' + esc(soonSay('Spoken notes and AI guesses to OK')) + '</p>';\n",
        "  var later = pv() ? '<p class=\"oklater soon\">' + esc(soonSay('Spoken notes and AI guesses to OK')) + '</p>' : '';   /* perch 19 (6, after the review) */\n")
# ---- 7, after the review: the chip is Closest
h = sub(h, "toast('No client has a map location saved yet, so Nearby has nothing to show.');",
        "toast('No client has a map location saved yet, so Closest has nothing to show.');")
# ---- 2, after the review: a message (toast) shows above the phone chat's typing box
h = sub(h, "  el.textContent = t; el.hidden = false; clearTimeout(toastT);",
        "  chatFootSync();   /* perch 19 (2, after the review): above the phone chat's typing box */\n  el.textContent = t; el.hidden = false; clearTimeout(toastT);")
# ---- 4, after the review: the bar's count is a number (red only for notes not read yet)
h = sub(h, "<span class=\"chatn ' + chatCls() + '\">' + chatNum() + '</span>", "<span class=\"chatn ' + chatCls() + '\">' + chatNum(true) + '</span>", 2)

# ---- 9: the first tab is Home
h = sub(h, "  var on = function(v){ return S.view === v || (v === 'list' && (S.view === 'home' || S.view === 'profile' || S.view === 'gallery')) ? ' aria-current=\"page\"' : ''; };\n",
        "  var on = function(v){ return S.view === v || (v === 'home' && ['list', 'profile', 'gallery', 'chat'].indexOf(S.view) !== -1) ? ' aria-current=\"page\"' : ''; };\n")
h = sub(h, "    '<button class=\"tab\" data-go=\"home\"' + on('list') + '>' + ICON.people + 'Clients</button>' +\n",
        "    '<button class=\"tab\" data-go=\"home\"' + on('home') + '>' + ICON.home + 'Home</button>' +   /* perch 19 (9) */\n")
h = sub(h, "  return go(['list', 'map', 'recents', 'past', 'took', 'home'].indexOf(v) !== -1 ? v : 'home');",
        "  return go(['list', 'map', 'recents', 'past', 'took', 'home', 'messages'].indexOf(v) !== -1 ? v : 'home');")

# ---- the menu: Messages, Recents, no Soon rows but for Theo and Joan
h = sub(h, "(n != null ? '<span class=\"n' + (attrs.indexOf('data-go=\"took\"') !== -1 ? ' alert' : '') + '\">' + n + '</span>' : '')",
        "(n != null ? '<span class=\"n' + (attrs.indexOf('data-go=\"took\"') !== -1 || attrs.indexOf('data-go=\"messages\"') !== -1 ? ' alert' : '') + '\">' + n + '</span>' : '')")
h = sub(h, "    row(ICON.img, 'Photos', 'data-go=\"recents\"', null, v === 'recents',",
        "    row(ICON.chat, 'Messages', 'data-go=\"messages\"', unreadTotalText() || null, v === 'messages') +   /* perch 19 (4) */\n"
        "    row(ICON.img, 'Recents', 'data-go=\"recents\"', null, v === 'recents',")
h = sub(h, "    row(ICON.list, 'Checklists', 'data-soon=\"Checklists\" aria-disabled=\"true\"') +\n",
        "    (pv() ? row(ICON.list, 'Checklists', 'data-soon=\"Checklists\" aria-disabled=\"true\"') : '') +   /* perch 19 (6) */\n")
h = sub(h, "    '<div class=\"lab\">Show off</div>' + row(ICON.star, 'Showcase', 'data-soon=\"Showcase\" aria-disabled=\"true\"') +\n",
        "    (pv() ? '<div class=\"lab\">Show off</div>' + row(ICON.star, 'Showcase', 'data-soon=\"Showcase\" aria-disabled=\"true\"') : '') +\n")

# ---- 4: "N new" on the cards and rows
h = sub(h, "    '<span class=\"meta\">' + (line ? esc(line) : bits.join('<span aria-hidden=\"true\">·</span>')) + '</span>' + needPill(p, i, off) + jw(p) + '</span>' +\n",
        "    '<span class=\"meta' + (line ? ' ml' : '') + '\">' + (line ? esc(line) : bits.join('<span aria-hidden=\"true\">·</span>')) + '</span>' + nnewHtml(p.id) + needPill(p, i, off) + jw(p) + '</span>' +\n")
h = sub(h, "<span>' + esc(p.name || 'No name') + '</span>' + needPill(p, i, off) + jw(p) + '</button></td>' +\n",
        "<span>' + esc(p.name || 'No name') + '</span>' + needPill(p, i, off) + nnewHtml(p.id) + jw(p) + '</button></td>' +\n")
h = sub(h, "      '<span class=\"pcap\"><b>' + esc(p.name || 'No name') + '</b><small>' + esc(place(p) || 'No address yet') + '</small>' + jw(p) + '</span></button></div>'; }).join('') + '</div>';\n",
        "      '<span class=\"pcap\"><b>' + esc(p.name || 'No name') + '</b><small>' + esc(place(p) || 'No address yet') + '</small>' + nnewHtml(p.id) + jw(p) + '</span></button></div>'; }).join('') + '</div>';\n")
h = sub(h, "'<span class=\"pcap\"><b>' + esc(titleOf(p)) + '</b><small>' + esc(x.opened && x.at ? 'Opened ' + agoLow(x.at) : lastWord(p) || place(p) || 'No address yet') + '</small></span></button>'; }).join('') + '</div>';\n",
        "'<span class=\"pcap\"><b>' + esc(titleOf(p)) + '</b><small>' + esc(x.opened && x.at ? 'Opened ' + agoLow(x.at) : lastWord(p) || place(p) || 'No address yet') + '</small>' + nnewHtml(p.id) + '</span></button>'; }).join('') + '</div>';\n")
h = sub(h, "'<span class=\"cm\"><b>' + esc(titleOf(p)) + '</b><small>' + esc(place(p) || 'No address yet') + '</small></span><time>' + esc(lastWord(p)) + '</time></button>'; }).join('');\n",
        "'<span class=\"cm\"><b>' + esc(titleOf(p)) + '</b><small>' + esc(place(p) || 'No address yet') + '</small></span>' + nnewHtml(p.id) + '<time>' + esc(lastWord(p)) + '</time></button>'; }).join('');\n")

# ---- 5: Today (Clients' Today, the phone's Today, the computer's Today block)
h = cut(h, "function todayData(){\n", "/* perch 12: at a computer Clients is a table.", r'''/* perch 19 (5): Today tells the truth. Appointments: a rep sees only the ones they booked (the appointments table keeps
   who booked each, created_by, and no other person); Theo, Joan, Curtis and Scottie see the whole day's. Crew on site:
   only jobs at Scheduled with a camera photo taken today; the counts are today's photos */
function apptMin(a){ var t = String((a && a.appt_time) || '').trim(), m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/.exec(t); if(!m) return 1e4;
  var hr = +m[1] % (m[3] ? 12 : 24); if(m[3] && /p/i.test(m[3])) hr += 12; return hr * 60 + (+m[2]); }
function apptTime(a){ var n = apptMin(a); if(n >= 1e4) return ''; var hr = Math.floor(n / 60), mi = n % 60; return ((hr % 12) || 12) + ':' + ('0' + mi).slice(-2) + (hr < 12 ? ' AM' : ' PM'); }
function kindWord(k){ var w = { appt: 'Appointment', job: 'Job day', team: 'Team' }[String(k || '').toLowerCase()]; return w || String(k || ''); }
/* the same booking read twice shows once; for Theo and the office (all) two people's bookings at the same time both show */
function myAppts(all){ var me = myEmail(), seen = {};
  return (S.appts || []).filter(function(a){ if(!a || !a.project_id || !S.evidence[a.project_id]) return false; if(!all && String(a.created_by || '').toLowerCase() !== me) return false;
    var k = a.project_id + '|' + apptMin(a) + '|' + kindWord(a.kind) + (all ? '|' + String(a.created_by || '').toLowerCase() : ''); if(seen[k]) return false; seen[k] = 1; return true; })
    .sort(function(a, b){ return apptMin(a) - apptMin(b); }); }
function onSite(p){ var m = S.meta[p.id]; return crmStage(p) === 'Scheduled' && !!(m && m.cam); }
function siteLine(p){ var m = S.meta[p.id] || {}, n = m.today || 0;
  return [whoOf({ created_by: m.camCb, taken_by: m.camTb }), n + (n === 1 ? ' photo today' : ' photos today'), m.camLast ? 'last ' + ago(m.camLast) : ''].filter(Boolean).join(' · '); }
function apptLine(a, who){ return [apptTime(a), kindWord(a.kind), who ? staffName(a.created_by) : ''].filter(Boolean).join(' · ') || 'Today'; }
function todayData(){
  todayCheck();
  var byId = {}; S.clients.forEach(function(p){ byId[p.id] = p; });
  return { byId: byId, site: S.clients.filter(onSite), ap: myAppts(isWide()).filter(function(a){ return byId[a.project_id]; }) };
}
function todayHtml(){
  var t = todayData(), html = '', an = apptsNote();
  if(an) html += '<p class="sec">Appointments today</p>' + an;
  else if(t.ap.length) html += '<p class="sec">Appointments today · ' + t.ap.length + '</p>' + t.ap.map(function(a){ return cardHtml(t.byId[a.project_id], apptLine(a, isWide())); }).join('');
  if(t.site.length) html += '<p class="sec">Crew on site · ' + t.site.length + '</p>' + t.site.map(function(p){ return cardHtml(p, siteLine(p)); }).join('');
  if(!html) html = '<div class="empty">Nothing booked and no crew on site yet today. Today’s appointments and jobs with a crew photo today show up here.</div>';
  return html;
}
/* the computer's Home: this person's own appointments today, or "Nothing booked today." (only when the read answered) */
function htodayHtml(){
  todayCheck();
  var an = apptsNote(); if(an) return an;
  var byId = {}; S.clients.forEach(function(p){ byId[p.id] = p; });
  var ap = myAppts(false).filter(function(a){ return byId[a.project_id]; });
  if(!ap.length) return '<p class="tnone">Nothing booked today.</p>';
  return ap.map(function(a){ var p = byId[a.project_id];
    return '<button class="trow" data-pid="' + esc(p.id) + '"><i style="' + dotStyle(p, stepOf(p, S.evidence[p.id])) + '" aria-hidden="true"></i><span><b>' + esc(titleOf(p)) + '</b><small>' + esc(apptLine(a, false)) + '</small></span>' + nnewHtml(p.id) + ICON.chev + '</button>'; }).join('');
}
/* perch 19 (5), after the review: Today is never a picture of the morning Perch was opened. It is read again (the
   appointments, and today's photos: who is on site, today's counts) when it is shown and the day has turned or it is
   more than five minutes old, when Perch comes back into view, and each minute that the day has turned. A day that
   turned drops yesterday's at once. A photo that lands from this phone counts at once. A failed read of the
   appointments says so with Retry (also tried again when the signal comes back), never "Nothing booked today." */
var TDAY = { day: '', at: 0, p: null };
S.apptsDay = '';
function todayMs(){ return +window.PERCH_TODAY_MS || 300000; }
function todayStale(){ return !!TDAY.day && (TDAY.day !== localDay() || Date.now() - TDAY.at > todayMs()); }
function todayCheck(){ if(S.user && todayStale()) todaySoon(); }
function apptsState(){ return S.apptsDay === localDay() ? 'ok' : S.lerr.appts === 'fail' ? 'fail' : 'wait'; }
function apptsNote(){ var st = apptsState(); return st === 'fail' ? failHtml('appts', 'Couldn’t load today’s appointments.') : st === 'wait' ? '<p class="tnone">Checking today’s appointments…</p>' : ''; }
async function readAppts(day){
  var a = await withTimeout(sb.from('appointments').select('project_id,appt_date,appt_time,kind,title,created_by').eq('appt_date', day).limit(200));
  if(!a || a.error) throw (a && a.error) || new Error('no answer');
  return (a.data || []).filter(function(x){ return x.project_id && S.evidence[x.project_id]; });
}
async function readTodayPhotos(){
  var t0 = new Date(); t0.setHours(0, 0, 0, 0);
  var r = await withTimeout(sb.from('project_photos').select('project_id,created_at,created_by,taken_by,source,shot_key').gte('created_at', t0.toISOString()).order('created_at', { ascending: false }).limit(2000));
  if(!r || r.error) throw (r && r.error) || new Error('no answer');
  return r.data || [];
}
function todayZero(){ Object.keys(S.meta).forEach(function(k){ var m = S.meta[k]; m.today = 0; m.cam = 0; m.camLast = m.camCb = m.camTb = null; }); }
function todayMeta(rows){
  var t0 = new Date().toDateString(); todayZero();
  rows.slice().sort(function(a, b){ return (Date.parse(b && b.created_at) || 0) - (Date.parse(a && a.created_at) || 0); }).forEach(function(x){
    if(!x || !S.evidence[x.project_id] || new Date(x.created_at).toDateString() !== t0) return;
    var m = S.meta[x.project_id] || (S.meta[x.project_id] = { n: 0, last: x.created_at, who: whoOf(x), cb: x.created_by, tb: x.taken_by, today: 0, cam: 0, shots: {} });
    m.today++; if(x.source === 'camera'){ if(!m.cam){ m.camLast = x.created_at; m.camCb = x.created_by; m.camTb = x.taken_by; } m.cam++; } });
}
function todaySoon(paint){
  var me = myEmail(); if(!me || !TDAY.day) return null; if(TDAY.p) return TDAY.p;
  var day = localDay(), turned = TDAY.day !== day;
  TDAY.day = day; TDAY.at = Date.now();
  if(turned){ S.appts = []; S.apptsDay = ''; todayZero(); if(paint) todayPaint(); }
  var p = TDAY.p = Promise.all([readAppts(day).catch(function(){ return null; }), readTodayPhotos().catch(function(){ return null; })]).then(function(res){
    if(TDAY.p !== p) return; TDAY.p = null;
    if(myEmail() !== me || localDay() !== day) return;   /* signed out, or the day turned again meanwhile */
    if(res[0]){ S.appts = res[0]; S.apptsDay = day; delete S.lerr.appts; }
    else if(S.apptsDay !== day){ S.appts = []; S.lerr.appts = 'fail'; }
    if(res[1]) todayMeta(res[1]);
    if(!S.offline) saveLast();
    todayPaint(); });
  return p;
}
/* a photo that lands from this phone counts in Today at once; a camera photo puts the crew on site */
function todayLanded(m){ if(!m || !m.pid || TDAY.day !== localDay()) return;
  var t = S.meta[m.pid] || (S.meta[m.pid] = { n: 0, today: 0, cam: 0, shots: {} }); t.today = (t.today || 0) + 1;
  if(m.source === 'camera'){ t.cam = (t.cam || 0) + 1; t.camLast = new Date().toISOString(); t.camCb = m.by; t.camTb = m.name; }
  todayPaint(); }
/* Today drawn again where it shows, never under a sheet, the menu or a search being typed */
function todayPaint(){
  if(!S.user || document.querySelector('#app .signin') || document.getElementById('pick') || document.getElementById('viewer') || document.getElementById('drawer') || scOpen()) return;
  var ae = document.activeElement, typing = !!ae && (ae.id === 'hq' || ae.id === 'q');
  if(S.view === 'home' && document.getElementById('home')){
    var ht = document.getElementById('htoday');
    if(ht){ ht.innerHTML = htodayHtml(); var ds = document.querySelector('#home .dsub'); if(ds){ var dt = deskSub(); if(ds.textContent !== dt) ds.textContent = dt; } return; }
    if(!typing && !isDesk() && homeView() === 'today'){ var y = window.scrollY; renderHome(); window.scrollTo(0, y); }
    return; }
  if(S.view === 'list' && S.sort === 'today' && !typing){ var y2 = window.scrollY; renderList(); window.scrollTo(0, y2); }
}
function deskSub(){ var active = S.clients.filter(function(p){ return !offWord(p) && stepOf(p, S.evidence[p.id]) < 5; }).length, today = 0;
  Object.keys(S.meta).forEach(function(k){ today += (S.meta[k] && S.meta[k].today) || 0; });
  return new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + ' · ' + active + (active === 1 ? ' active job' : ' active jobs') + ' · ' + today + (today === 1 ? ' photo' : ' photos') + ' added today'; }
document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'visible' && S.user && todayStale()) todaySoon(true); });
setInterval(function(){ if(document.visibilityState === 'visible' && S.user && TDAY.day && TDAY.day !== localDay()) todaySoon(true); }, 60000);
window.addEventListener('online', function(){ if(S.user && S.lerr.appts === 'fail' && TDAY.day){ TDAY.at = 0; todaySoon(true); } });
''')
h = sub(h, "  if(k === 'today') r = r.filter(function(p){ var m = S.meta[p.id]; return (m && m.today) || stepOf(p, S.evidence[p.id]) === 4; });\n",
        "  if(k === 'today') r = r.filter(function(p){ var m = S.meta[p.id]; return !!(m && m.today); });   /* perch 19 (5): photos today */\n")

# ---- 9: Recents, and today's photos
h = sub(h, "function updatesHtml(n){\n", "function updatesHtml(n, td){\n")
h = sub(h, "  var rec = recAll(), tail = S.recents != null ? '' : S.lerr.recents ? failHtml('recents', 'Couldn’t load the updates.') : '<div class=\"empty\" style=\"padding:22px 8px\">Loading…</div>';\n"
           "  if(!rec || !rec.length) return tail || '<div class=\"empty\" style=\"padding:22px 8px\">No photos yet.</div>';\n",
        "  var rec = recAll(), tail = S.recents != null ? '' : S.lerr.recents ? failHtml('recents', 'Couldn’t load Recents.') : '<div class=\"empty\" style=\"padding:22px 8px\">Loading…</div>';\n"
        "  if(rec && td){ var t0 = new Date().toDateString(); rec = rec.filter(function(g){ return new Date(g.at).toDateString() === t0; }); }   /* perch 19 (7) */\n"
        "  if(!rec || !rec.length) return tail || '<div class=\"empty\" style=\"padding:22px 8px\">' + (td ? 'No photos yet today.' : 'No photos yet.') + '</div>';\n")

# ---- 7: the phone's Home opens on Today
h = cut(h, "function renderHome(){\n", "/* perch 18 (Theo, 5 Dec: \"In the middle I like their setup\")", r'''function renderHome(){
  S.view = 'home'; S.filt = 'all'; S.pid = null;
  var name = (S.user && S.user.email ? S.user.email.split('@')[0] : ''); name = name.charAt(0).toUpperCase() + name.slice(1);
  var chip = function(k, label){ return '<button class="chip" data-hsort="' + k + '" aria-pressed="' + (S.hsort === k) + '">' + label + '</button>'; };
  if(isDesk()) return renderHomeDesk(name, chip);
  /* perch 19 (7): a phone opens on Today (the appointments, the crew on site, today's photos); Nearby is the Home it had
     (the client cards and Recents). The choice is kept on this device only once it is switched */
  var hv = homeView(), sw = function(k, label){ return '<button data-hview="' + k + '" aria-pressed="' + (hv === k) + '">' + label + '</button>'; };
  var head = '<main class="wrap" id="home"><div class="hello"><button class="iconbtn" data-menu="1" aria-label="Menu" aria-haspopup="dialog">' + ICON.menu + '</button><h1>Welcome' + (name ? ', ' + esc(name) : '') + '</h1></div>' +
    '<p class="hdate">' + esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })) + '</p>' +
    '<div class="seg hseg" role="group" aria-label="Home view">' + sw('today', 'Today') + sw('nearby', 'Nearby') + '</div>' +
    '<label class="search">' + ICON.search + '<input id="hq" type="search" placeholder="Name, address or phone" aria-label="Search clients"></label>';
  if(hv === 'today'){ app.innerHTML = head + homeTodayHtml() + '</main>' + tabbar(); recentsSoon(); return; }
  /* after the review: Today is the switch above, so the cards' chips are Closest | Recent (no second Today) */
  if(S.hsort === 'today') S.hsort = 'recent';
  app.innerHTML = head +
    '<div class="quick"><button data-go="map">' + ICON.map + 'Map</button><button data-go="took">' + ICON.ok + 'To OK</button>' + (pv() ? '<button class="soon" data-soon="Checklists" aria-disabled="true">' + ICON.list + 'Checklists</button>' : '') + '</div>' +
    '<div class="hsec"><h2>Clients</h2><button id="seeAll" data-go="list">See all ' + S.clients.length + ' ›</button></div>' +
    '<div class="chips" role="group" aria-label="Which clients">' + chip('nearby', 'Closest') + chip('recent', 'Recent') + '</div>' +
    '<div id="reelbox">' + reelHtml() + '</div>' +
    '<div class="hsec"><h2>Recents</h2><button data-go="recents">All ›</button></div><div id="hupd">' + updatesHtml(5) + '</div></main>' + tabbar();
  ensureCovers(); recentsSoon();
}
function homeView(){ var v = ''; try{ v = localStorage.getItem('perch.homeview') || ''; }catch(e){} return v === 'nearby' ? 'nearby' : 'today'; }
function homeViewSet(v){ try{ localStorage.setItem('perch.homeview', v === 'nearby' ? 'nearby' : 'today'); }catch(e){} }
function homeTodayHtml(){
  var t = todayData(), an = apptsNote(), sec = function(h2, tail){ return '<div class="hsec"><h2>' + h2 + '</h2>' + (tail || '') + '</div>'; };
  return sec('Appointments today') + (an || (t.ap.length ? t.ap.map(function(a){ return cardHtml(t.byId[a.project_id], apptLine(a, isWide())); }).join('') : '<p class="tnone">Nothing booked today.</p>')) +
    sec('Crew on site') + (t.site.length ? t.site.map(function(p){ return cardHtml(p, siteLine(p)); }).join('') : '<p class="tnone">No crew on site yet today.</p>') +
    sec('Today’s photos', '<button data-go="recents">Recents ›</button>') + '<div id="tphotos">' + updatesHtml(5, true) + '</div>';
}
''')
h = sub(h, "function homePhotosPaint(){ if(S.view !== 'home') return; var u = document.getElementById('hupd'); if(u) u.innerHTML = updatesHtml(5);",
        "function homePhotosPaint(){ if(S.view !== 'home') return; var u = document.getElementById('hupd'); if(u) u.innerHTML = updatesHtml(5); var tp = document.getElementById('tphotos'); if(tp) tp.innerHTML = updatesHtml(5, true);")
h = sub(h, "    '<section class=\"hblock\" aria-label=\"Jump back in\"><div class=\"hsec\"><h2>Jump back in</h2>",
        "    '<section class=\"card hbox htoday\" aria-label=\"Today\"><div class=\"tdhead\"><h2>Today</h2><span>Your appointments</span></div><div id=\"htoday\">' + htodayHtml() + '</div></section>' +   /* perch 19 (7) */\n"
        "    '<section class=\"hblock\" aria-label=\"Jump back in\"><div class=\"hsec\"><h2>Jump back in</h2>")

# ---- 6: Preview controls only for Theo and Joan
h = sub(h, "      '<button class=\"act4 solid soon\" data-soon=\"Texting from the company number\" aria-disabled=\"true\"><span class=\"o\">' + ICON.text + '</span>Text</button>' +\n"
           "      '<button class=\"act4 soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\"><span class=\"o\">' + ICON.send + '</span>Send</button>' +\n",
        "      (pv() ? '<button class=\"act4 solid soon\" data-soon=\"Texting from the company number\" aria-disabled=\"true\"><span class=\"o\">' + ICON.text + '</span>Text</button>' +\n"
        "      '<button class=\"act4 soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\"><span class=\"o\">' + ICON.send + '</span>Send</button>' : '') +\n")
h = sub(h, "      '<div class=\"trio\"><button class=\"soon\" data-soon=\"Inspection reports\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"soon\" data-soon=\"Estimates\" aria-disabled=\"true\">' + ICON.brief + 'Estimate</button><button id=\"jobBtn\">'",
        "      '<div class=\"trio\">' + (pv() ? '<button class=\"soon\" data-soon=\"Inspection reports\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"soon\" data-soon=\"Estimates\" aria-disabled=\"true\">' + ICON.brief + 'Estimate</button>' : '') + '<button id=\"jobBtn\">'")
h = sub(h, "      '<button class=\"dbtn soon\" data-soon=\"Texting from the company number\" aria-disabled=\"true\">' + ICON.text + 'Text</button>' +\n"
           "      '<button class=\"dbtn soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\">' + ICON.send + 'Send</button>' +\n",
        "      (pv() ? '<button class=\"dbtn soon\" data-soon=\"Texting from the company number\" aria-disabled=\"true\">' + ICON.text + 'Text</button>' +\n"
        "      '<button class=\"dbtn soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\">' + ICON.send + 'Send</button>' : '') +\n")
h = sub(h, "    '<div class=\"trio\"><button class=\"soon\" data-soon=\"Inspection reports\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"soon\" data-soon=\"Estimates\" aria-disabled=\"true\">' + ICON.brief + 'Estimate</button></div>' + showBtnHtml(p, ev)",
        "    (pv() ? '<div class=\"trio\"><button class=\"soon\" data-soon=\"Inspection reports\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"soon\" data-soon=\"Estimates\" aria-disabled=\"true\">' + ICON.brief + 'Estimate</button></div>' : '') + showBtnHtml(p, ev)")
h = sub(h, "    '<div class=\"vacts\"><button class=\"vact\" id=\"vShare\">' + ICON.share + 'Share clean</button><button class=\"vact\" id=\"vChat\">' + ICON.chat + 'Chat</button><button class=\"vact soon\" data-soon=\"Adding to a report\" aria-disabled=\"true\">' + ICON.doc + 'Report</button>' +\n"
           "    '<button class=\"vact soon\" data-soon=\"Showcase\" aria-disabled=\"true\">' + ICON.star + 'Showcase</button><button class=\"vact soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\">' + ICON.send + 'Send</button></div></div>';\n",
        "    '<div class=\"vacts\"><button class=\"vact\" id=\"vShare\">' + ICON.share + 'Share clean</button><button class=\"vact\" id=\"vChat\">' + ICON.chat + 'Chat</button>' + (pv() ? '<button class=\"vact soon\" data-soon=\"Adding to a report\" aria-disabled=\"true\">' + ICON.doc + 'Report</button>' +\n"
        "    '<button class=\"vact soon\" data-soon=\"Showcase\" aria-disabled=\"true\">' + ICON.star + 'Showcase</button><button class=\"vact soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\">' + ICON.send + 'Send</button>' : '') + '</div></div>';\n")
h = sub(h, "      '<button class=\"dbtn soon\" data-soon=\"Adding to a report\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"dbtn soon\" data-soon=\"Showcase\" aria-disabled=\"true\">' + ICON.star + 'Showcase</button>' +\n"
           "      '<button class=\"dbtn soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\">' + ICON.send + 'Send</button></div>' +\n",
        "      (pv() ? '<button class=\"dbtn soon\" data-soon=\"Adding to a report\" aria-disabled=\"true\">' + ICON.doc + 'Report</button><button class=\"dbtn soon\" data-soon=\"Showcase\" aria-disabled=\"true\">' + ICON.star + 'Showcase</button>' +\n"
        "      '<button class=\"dbtn soon\" data-soon=\"Sending to the homeowner\" aria-disabled=\"true\">' + ICON.send + 'Send</button>' : '') + '</div>' +\n")
h = sub(h, "notes.map(function(m){ return '<div class=\"cmsg' + (chatMine(m) ? ' me' : '') + '\"><div class=\"mh\"><b>' + esc(whoOf(m)) + '</b><span>' + esc(ago(m.created_at)) + '</span></div>",
        "notes.map(function(m){ return '<div class=\"cmsg' + (chatMine(m) ? ' me' : '') + '\"><div class=\"mh\"><b>' + esc(whoOf(m)) + '</b><span>' + esc(clockOf(m.created_at)) + '</span></div>")

# ---- 8: no missing shots before Scheduled
h = sub(h, "  var has = !!place(p), c = shotCount(p), wait = tradesWaiting(p), td = new Date().toDateString(), mw = markWord();\n",
        "  var has = !!place(p), c = shotCount(p), wait = shotsOn(p) ? tradesWaiting(p) : [], td = new Date().toDateString(), mw = markWord();\n")
h = sub(h, "  var need = shotsFor(p), wait = tradesWaiting(p), have = shotHave(p), many = {}, last = '', got = 0, html = '';\n"
           "  need.forEach(function(x){ many[x.trade] = 1; if(have[x.key]) got++; });\n"
           "  var multi = Object.keys(many).length > 1;\n"
           "  if(!need.length) html = '<div class=\"jnone\">' + noListHtml(wait) + '</div>';\n",
        "  var son = shotsOn(p), need = son ? shotsFor(p) : [], wait = son ? tradesWaiting(p) : [], have = shotHave(p), many = {}, last = '', got = 0, html = '';\n"
        "  need.forEach(function(x){ many[x.trade] = 1; if(have[x.key]) got++; });\n"
        "  var multi = Object.keys(many).length > 1;\n"
        "  if(!son) html = '<div class=\"jnone\">' + SHOTS_LATER + '</div>';   /* perch 19 (8) */\n"
        "  else if(!need.length) html = '<div class=\"jnone\">' + noListHtml(wait) + '</div>';\n")
h = sub(h, "  var need = shotsFor(p), wait = tradesWaiting(p);\n  if(!need.length) return '<div class=\"empty\">' + noListHtml(wait) + '</div>';\n",
        "  if(!shotsOn(p)) return '<div class=\"empty\">' + SHOTS_LATER + '</div>';   /* perch 19 (8) */\n"
        "  var need = shotsFor(p), wait = tradesWaiting(p);\n  if(!need.length) return '<div class=\"empty\">' + noListHtml(wait) + '</div>';\n")
h = sub(h, "function tickHtml(on){", "var SHOTS_LATER = 'The shot list starts when the job is scheduled.';\nfunction tickHtml(on){")

# ---- 9: the viewer's set names
h = sub(h, "  var box = t.closest('#rec,#hupd,#newbox') || document, by = {};",
        "  var box = t.closest('#rec,#hupd,#tphotos,#newbox') || document, by = {};")
h = sub(h, "label: box.id === 'hupd' ? 'Updates' : box.id === 'newbox' ? 'Newest photos' : 'Recents', from: t };",
        "label: box.id === 'tphotos' ? 'Today’s photos' : box.id === 'newbox' ? 'Newest photos' : 'Recents', from: t };")

# ---- 3: the chat page's camera, through the queue
h = sub(h, "      sha: await qSha(blob), tries: 0, err: '', next: 0, done: {} };\n",
        "      sha: await qSha(blob), tries: 0, err: '', next: 0, done: {}, chat: pk.chat ? 1 : 0, cid: pk.chat ? qId() : null };   /* perch 19 (3) */\n")
h = sub(h, "      var job = pick.kind === 'project', how = job ? await qSendJob(pick, ep) : await qSend(pick, ep);\n      QBUSY = '';\n",
        "      var job = pick.kind === 'project', how = job ? await qSendJob(pick, ep) : await qSend(pick, ep);\n"
        "      if(!job && pick.chat && !pick.chatDone && (await qChatPost(pick, how, ep)) === 'lost') lost++;   /* perch 19 (3) */\n"
        "      QBUSY = '';\n")
h = sub(h, "async function qLoop(){\n  var me = myEmail(), ep = QEPOCH, landed = 0;\n",
        "async function qLoop(){\n  var me = myEmail(), ep = QEPOCH, landed = 0, lost = 0;\n")
h = sub(h, "  if(landed && !scOpen()) toast(landed === 1 ? 'Saved 1 photo.' : 'Saved ' + landed + ' photos.');\n",
        "  /* perch 19 (3, after the review): one message at the end; a chat note let go is said in it, once (it waits for Show\n"
        "     a customer to close, never dropped) */\n"
        "  if(landed || lost){ var say = qSavedSay(landed, lost); if(lost) qToast(say); else if(!scOpen()) toast(say); }\n")
h = sub(h, "/* one photo: 'done' (its row is there), 'dupe' (the same photo is already saved for this client) or 'new' */\n", r'''/* perch 19 (3): a photo taken from a client's Team chat goes into that chat once it is saved: one note with the photo,
   under the id it was given when it was taken, so a note that went up and lost its answer is never posted twice.
   After the review: only a real refusal lets the note go (the table is not there, the row rule says no, the photo or
   the client is not there), and the photo stays saved; anything else (no signal, a 503, the server busy, a sign-in to
   renew) is tried again with the photo by the queue. A note let go is said once, in the end-of-sending message */
function chatRefused(e){ var c = String((e && e.code) || ''); return chatMissing(e) || c === '42501' || c === '23503' || /row-level security/i.test(qErrText(e)); }
function qSavedSay(n, lost){
  var s = n === 1 ? 'Saved 1 photo.' : n > 1 ? 'Saved ' + n + ' photos.' : 'The photo is saved.';
  if(!lost) return s;
  return s + (lost >= Math.max(n, 1) ? (n > 1 ? ' They' : ' It') : lost === 1 ? ' One' : ' ' + lost) + ' could not be added to the chat.';
}
async function qChatPost(m, how, ep){
  if(QOUT || ep !== QEPOCH || !S.user || myEmail() !== String(m.email || '').toLowerCase()){ var x = new Error('signed out while sending'); x.qpause = true; throw x; }
  var sp = qSpath(m), look = async function(col, val){ if(!val) return null; var r = await withTimeout(sb.from('project_photos').select('id').eq('project_id', m.pid).eq(col, val).limit(1), 20000); if(r && r.error) throw r.error; return r && r.data && r.data[0] ? r.data[0].id : null; };
  var id = (await look('storage_path', sp)) || (await look('original_path', qOpath(m))) || (await look('original_sha256', m.sha));
  var give = async function(){ await qPatch(m.id, { chatDone: 1 }); m.chatDone = 1; if(S.pid === m.pid) chatRepaint(); return 'lost'; };
  if(id == null) return give();
  var r; try{ r = await withTimeout(sb.from('job_messages').insert({ id: m.cid, project_id: m.pid, body: 'Photo', photo_id: String(id) }), 20000); }catch(e){ r = { error: e }; }
  if(r && r.error && !chatDup(r.error)){ if(chatRefused(r.error)) return give(); throw r.error; }
  await qPatch(m.id, { chatDone: 1 });
  CPHOTO[String(id)] = { sp: sp };
  if(S.pid === m.pid && !S.chat.some(function(c){ return String(c.id) === String(m.cid); })) S.chat.push({ id: m.cid, project_id: m.pid, body: 'Photo', photo_id: String(id), created_by: myEmail(), created_at: m.at });
  if(S.pid === m.pid){ S.chatSig = ''; chatRepaint(); }
  feedSoon(true);
  return 'posted';
}
/* one photo: 'done' (its row is there), 'dupe' (the same photo is already saved for this client) or 'new' */
''')
h = sub(h, "  else if(m.mark === 'after' || (m.shot && /\\.finished/.test(m.shot))){ var mm = S.meta[m.pid] || (S.meta[m.pid] = { n: 0, today: 0, shots: {} }); mm.after = true; }\n  qBadges(); qPaint();\n",
        "  else if(m.mark === 'after' || (m.shot && /\\.finished/.test(m.shot))){ var mm = S.meta[m.pid] || (S.meta[m.pid] = { n: 0, today: 0, shots: {} }); mm.after = true; }\n"
        "  if(how !== 'dupe') todayLanded(m);   /* perch 19 (5, after the review): Today counts it at once */\n"
        "  qBadges(); qPaint();\n")
h = sub(h, "function qBadges(){\n  jwSync();\n", "function qBadges(){\n  jwSync(); if(document.getElementById('chatlist')) chatRepaint();   /* perch 19 (3): a chat photo's badge */\n")
h = sub(h, "  if(!S.user || !S.clients.length || scOpen() || document.querySelector('#app .signin')) return;\n  var v = S.view;\n",
        "  if(!S.user || !S.clients.length || scOpen() || document.querySelector('#app .signin')) return;\n  var v = S.view;\n"
        "  if(v === 'chat' && S.pid && (pid == null || pid === S.pid)){ chatRepaint(); return; }   /* perch 19 (3) */\n")
h = sub(h, "function qPicked(){ var pk = QPICK; QPICK = null; return pk && pk.pid && pk.pid !== S.pid ? pk : null; }",
        "function qPicked(){ var pk = QPICK; QPICK = null; return pk && pk.pid && (pk.pid !== S.pid || pk.chat) ? pk : null; }")

# ---- the client page, the chat's loading and its retries
h = sub(h, "  S.chat = []; S.chatErr = ''; S.chatPhoto = null;\n  S.fc = {};",
        "  S.chat = []; S.chatErr = ''; S.chatPhoto = null; CHATOPEN = ''; chatRetryStop();\n  S.fc = {};")
h = sub(h, "  return track('chat', loadChat(pid), function(){ if(pid !== S.pid) return; S.chatBusy = false; S.chatSig = ''; chatRepaint(); }).then(",
        "  return track('chat', loadChat(pid), function(){ if(pid !== S.pid) return; S.chatBusy = false; S.chatSig = ''; chatRepaint(); if(S.lerr.chat === 'fail') chatRetryLater(pid); }).then(")
h = sub(h, "  if(document.getElementById('chatlist')){ S.chatSig = ''; chatRepaint(); }\n",
        "  if(document.getElementById('chatlist')){ S.chatSig = ''; chatRepaint(); }\n  if(S.view === 'messages') msgsPaint();   /* perch 19 */\n")

# ---- go(): Messages; sign-out forgets the drafts and the unsent messages
h = sub(h, "  else if(where === 'recents'){", "  else if(where === 'messages'){ S.pid = null; renderMessages(); window.scrollTo(0, 0); }   /* perch 19 (4) */\n  else if(where === 'recents'){")
h = sub(h, "    var lk = lastKey(), so = null; QOUT = true; QEPOCH++;\n", "    var lk = lastKey(), dk = draftKey(), sk = csendKey(), so = null; QOUT = true; QEPOCH++;\n")
h = sub(h, "    try{ localStorage.removeItem(lk); }catch(e4){}\n", "    try{ localStorage.removeItem(lk); }catch(e4){}\n    try{ localStorage.removeItem(dk); localStorage.removeItem(sk); }catch(e5){}   /* perch 19 (1) */\n")
h = sub(h, " TODOP = null; delete S.lerr.todo; S.chatDraft = {};\n", " TODOP = null; delete S.lerr.todo; S.chatDraft = {}; S.pv = false; chatReset(); TDAY = { day: '', at: 0, p: null }; S.apptsDay = ''; delete S.lerr.appts;   /* perch 19 */\n")
h = sub(h, "S.padmin = !!(r && !r.error && r.data === true); if(S.padmin && S.view === 'pastjob') renderPastJob();",
        "S.padmin = !!(r && !r.error && r.data === true); pvSet(S.padmin); if(S.padmin && S.view === 'pastjob') renderPastJob();")

# ---- 1-4: the chat module
CHAT19 = r'''/* perch 10: the job chat. Team notes per client (job_messages). Staff only: nothing here is ever shown
   or sent to a homeowner. The database decides who may read a client's chat (the same people who can
   see the client).
   perch 19 (1): a weak signal is not "not switched on". Only a table that is truly not there says so (PGRST205, 42P01,
   "relation ... does not exist"); any other failure says Can't reach chat. Retrying... and the chat reads again by itself,
   sooner at first and then less often, while it is on screen. What is typed stays in the box across repaints, retries
   and screens, kept per client on this device until it is sent and cleared at sign-out. A message carries its own id,
   so one whose answer was lost and is tried again is never saved twice */
S.chat = []; S.chatErr = ''; S.chatPhoto = null; S.chatSig = ''; S.chatIds = null;
function chatMissing(e){ var c = String((e && e.code) || ''), m = String((e && (e.message || e.details)) || '');
  return c === 'PGRST205' || c === '42P01' || /relation\b.*\bdoes not exist/i.test(m) || /could not find the table/i.test(m); }
function chatDup(e){ return !!e && (String(e.code || '') === '23505' || /duplicate key/i.test(String(e.message || ''))); }
async function loadChat(pid){
  /* after the review: a read that does not answer is a failure after the usual wait (then read again), not a hang */
  var r = await withTimeout(sb.from('job_messages').select('id,project_id,body,photo_id,created_by,created_at').eq('project_id', pid).eq('deleted', false).order('created_at', { ascending: true }).limit(300), loadMs());
  if(pid !== S.pid) return;
  /* perch 14, after the review: a read that fails keeps the messages already shown (a missed poll must not empty them) */
  if(r.error){ if(chatMissing(r.error)){ S.chat = []; S.chatErr = 'Chat is not switched on yet.'; return; } throw r.error; }
  S.chat = (r.data || []).slice().sort(function(a, b){ return (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0); }); S.chatErr = '';
  CHATRT.n = 0;
}
/* the chat reads again by itself after a failure: in 1.5 s, then twice as long each time, at most every 30 s, while that
   client's page or chat is on screen; with Perch out of view it waits until it is back */
var CHATRT = { t: null, n: 0, wait: null };
function chatOnPage(pid){ return !!S.user && pid === S.pid && ['profile', 'gallery', 'chat'].indexOf(S.view) !== -1; }
function chatRetryStop(){ clearTimeout(CHATRT.t); CHATRT.t = null; CHATRT.n = 0; CHATRT.wait = null; }
function chatRetryLater(pid){
  clearTimeout(CHATRT.t); CHATRT.t = null;
  if(!chatOnPage(pid) || S.lerr.chat !== 'fail' || S.chatErr) return;
  var ms = Math.min(30000, 1500 * Math.pow(2, CHATRT.n)) * (+window.PERCH_CHAT_RT || 1); CHATRT.n++;
  CHATRT.t = setTimeout(function(){ CHATRT.t = null;
    if(!chatOnPage(pid) || S.lerr.chat !== 'fail') return;
    if(document.visibilityState === 'hidden'){ CHATRT.wait = pid; return; }
    chatSoon(pid); }, ms);
}
function chatRetryKick(){ if(S.pid && S.lerr.chat === 'fail' && !CHATRT.t && !S.chatBusy && chatOnPage(S.pid)) chatRetryLater(S.pid); }
function chatMine(m){ return !!(S.user && String(m.created_by || '').toLowerCase() === String(S.user.email || '').toLowerCase()); }
/* a photo just posted from the chat camera shows from the copy on the phone until the client's photos are read again */
var CPHOTO = {};
function chatPhotoOf(id){ var f = function(x){ return String(x.id) === String(id); }, hit = S.photos.find(f) || (S.fp || []).find(f) || S.shotRows.find(f); if(hit) return hit;
  var c = CPHOTO[String(id)], u = c && QURL[c.sp]; return u ? { id: String(id), _thumb: u, _src: u } : null; }
/* perch 19 (2): a tap on a note shows Copy and Remove (Remove on one's own notes only); Remove can be undone for 5 s */
var CGONE = {}, CHATOPEN = '';
/* perch 19 (3): photos taken from this chat, still on their way */
function chatPending(){ var pid = S.pid, have = {}; S.chat.forEach(function(m){ have[String(m.id)] = 1; });
  return Object.keys(QM).map(function(k){ return QM[k]; }).filter(function(m){ return qMine(m) && m.pid === pid && m.chat && m.cid && !m.gone && !m.chatDone && !have[String(m.cid)]; })
    .sort(function(a, b){ return a.seq - b.seq; }); }
function chatNoteHtml(m){
  if(CGONE[m.id]) return '<div class="cgone" role="status"><span>Note removed</span><button type="button" data-cundo="' + esc(m.id) + '">Undo</button></div>';
  var mine = chatMine(m), ph = m.photo_id ? chatPhotoOf(m.photo_id) : null, open = CHATOPEN === String(m.id);
  return '<div class="cmsg' + (mine ? ' me' : '') + (open ? ' open' : '') + '" data-mid="' + esc(m.id) + '" tabindex="0"><div class="mh"><b>' + esc(whoOf(m)) + '</b><span>' + esc(clockOf(m.created_at)) + '</span></div>' +
    (m.photo_id ? (ph ? '<button class="mph" data-ph="' + esc(ph.id) + '" aria-label="Open the photo"><img src="' + esc(ph._thumb || ph._src) + '" alt=""></button>' : '<div class="mold">An earlier photo. Open the gallery to find it.</div>') : '') +
    '<div class="mtx">' + esc(m.body) + '</div>' +
    (open ? '<div class="cacts"><button type="button" data-ccopy="' + esc(m.id) + '">Copy</button>' + (mine ? '<button type="button" data-crm="' + esc(m.id) + '">Remove</button>' : '') + '</div>' : '') + '</div>';
}
function chatPendHtml(q){ var u = QURL[qSpath(q)] || '', bad = qState(q) === 'bad';
  return '<div class="cmsg me cq"><div class="mh"><b>' + esc(meName()) + '</b><span>' + esc(clockOf(q.at)) + '</span></div>' +
    '<span class="mph" role="img" aria-label="Photo for the chat">' + (u ? '<img src="' + esc(u) + '" alt="">' : '') + '<span class="qb' + (bad ? ' bad' : '') + '">' + (q.lg ? 'Adding…' : qWord(q)) + '</span></span><div class="mtx">Photo</div></div>'; }
function chatListHtml(){
  if(S.chatErr) return '<div class="empty">' + esc(S.chatErr) + '</div>';
  var warn = S.lerr.chat ? '<div class="cwarn lfail" role="status"><span>Can’t reach chat. Retrying…</span><button class="retry" data-retry="chat">Try now</button></div>' : '';
  var pend = chatPending();
  if(S.chatBusy && !S.chat.length && !pend.length && !warn) return '<div class="empty">Loading the chat…</div>';
  if(!S.chat.length && !pend.length) return warn || '<div class="empty">No messages yet. Notes here stay with the team. The homeowner never sees them.</div>';
  var all = S.chat.map(function(m){ return { m: m, at: m.created_at }; }).concat(pend.map(function(q){ return { q: q, at: q.at }; }));
  all.sort(function(a, b){ return (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0); });
  var html = '', day = '';
  all.forEach(function(x){ var d = dayOf(x.at); if(d && d !== day){ day = d; html += '<div class="cday"><span>' + esc(d) + '</span></div>'; } html += x.q ? chatPendHtml(x.q) : chatNoteHtml(x.m); });
  return html + warn;
}
function chatPhotoHtml(){
  var ph = S.chatPhoto ? chatPhotoOf(S.chatPhoto) : null; if(!ph) return '';
  return '<img src="' + esc(ph._thumb || ph._src) + '" alt=""><span>Photo attached</span><button type="button" data-chatx="1" aria-label="Take the photo off">' + ICON.x + '</button>';
}
/* what is typed, per client, kept on this device (perch.drafts.<email>) until it is sent; the message being sent, with
   its id (perch.chatsend.<email>), so trying again sends the same message, never a second one. Both go at sign-out */
S.chatDraft = {};
function draftKey(){ return 'perch.drafts.' + myEmail(); }
function csendKey(){ return 'perch.chatsend.' + myEmail(); }
function lsObj(k){ try{ var o = JSON.parse(localStorage.getItem(k) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }catch(e){ return {}; } }
function draftOf(pid){ if(!pid) return ''; if(S.chatDraft[pid] != null) return S.chatDraft[pid]; return String(lsObj(draftKey())[pid] || ''); }
function draftSet(pid, v){ if(!pid || !myEmail()) return; v = String(v || ''); S.chatDraft[pid] = v; var o = lsObj(draftKey()); if(v) o[pid] = v; else delete o[pid]; try{ localStorage.setItem(draftKey(), JSON.stringify(o)); }catch(e){} }
function chatDraftOf(){ return draftOf(S.pid); }
function csend(){ return lsObj(csendKey()); }
function csendSet(pid, r){ var o = csend(); if(r) o[pid] = r; else delete o[pid]; try{ localStorage.setItem(csendKey(), JSON.stringify(o)); }catch(e){} }
function chatBodyOf(v){ return String(v || '').trim().slice(0, 4000); }
function chatBoxHtml(){
  return '<div class="chathead"><b>' + ICON.chat + 'Team chat</b><small class="staffonly">Staff only</small></div><div class="chatlist" id="chatlist" aria-live="polite"></div>' +
    '<div class="chatfoot" id="chatfoot"><div class="chatphoto" id="chatphoto" hidden></div><p class="cnot" id="chatnot" role="status" hidden>Not sent. Check the signal, then tap Retry.</p>' +
    '<form class="chatsend" id="chatsend"><textarea id="chatmsg" rows="1" maxlength="4000" placeholder="Message the team" aria-label="Message the team">' + esc(chatDraftOf()) + '</textarea><button type="submit" id="chatgo">Send</button></form></div>';
}
/* perch 14, after the review: the chat count on the client page is left out while the chat is loading or could not load
   (never a 0 that is not known), and is filled in when the chat arrives, also on the client page */
/* perch 19 (4), after the review: the count is red only while there are notes from others this device has not read
   ("1 new"; the bar's round badge the number); with every note read it is the number of notes, in grey */
function chatKnown(){ return !S.chatBusy && !S.lerr.chat && !S.chatErr; }
function chatUnr(){ var pid = S.pid, me = myEmail(); if(!pid || !me || !chatKnown()) return 0; var s = seenAt(cseen(), pid), n = 0;
  S.chat.forEach(function(m){ if(String(m.created_by || '').toLowerCase() !== me && !CGONE[m.id] && (Date.parse(m.created_at) || 0) > s) n++; }); return n; }
function chatNum(bar){ if(!chatKnown()) return ''; var u = chatUnr(); return u ? (bar ? String(u) : u + ' new') : String(S.chat.length); }
function chatCls(){ return !chatKnown() ? 'u' : !S.chat.length ? 'z' : chatUnr() ? 'new' : 'r'; }
function chatCountPaint(){
  var n = document.getElementById('chatcount'); if(n){ var t = chatNum(), c = chatCls(); if(n.textContent !== t) n.textContent = t; if(n.className !== c) n.className = c; }
  [].forEach.call(document.querySelectorAll('.chatn'), function(x){ var t = chatNum(true), c = 'chatn ' + chatCls(); if(x.textContent !== t) x.textContent = t; if(x.className !== c) x.className = c; });   /* perch 18: the bar's count */
}
function chatShown(){ return !!S.pid && !!S.user && (S.view === 'chat' || chatWanted()); }
function chatRepaint(){
  chatCountPaint();
  var l = document.getElementById('chatlist'); if(!l) return;
  var pend = chatPending(), ids = S.chat.map(function(m){ return m.id; }).join(',') + '|' + pend.map(function(q){ return q.id; }).join(',');
  var sig = String(S.pid) + '|' + S.chatErr + '|' + ids + '|' + S.photos.length + '|' + (S.lerr.chat || '') + (S.chatBusy ? 'b' : '') + '|' + CHATOPEN + '|' + Object.keys(CGONE).join(',') + '|' +
    pend.map(function(q){ return qState(q) + (q.lg ? 'L' : '') + (QURL[qSpath(q)] ? 'u' : ''); }).join(',') + '|' + new Date().toDateString();
  if(sig !== S.chatSig || !l.firstChild){ var grew = S.chatIds !== ids; S.chatSig = sig; S.chatIds = ids; l.innerHTML = chatListHtml();
    if(grew){ if(l.closest('#chat')) l.scrollTop = l.scrollHeight; else if(S.view === 'chat') window.scrollTo(0, document.documentElement.scrollHeight); } }
  var f = document.getElementById('chatfoot'); if(f) f.hidden = !!S.chatErr;
  var c = document.getElementById('chatphoto'); if(c){ var hh = chatPhotoHtml(); if(c.innerHTML !== hh && (hh || c.firstChild)) c.innerHTML = hh; c.hidden = !hh; }
  chatGoSync(); chatFootSync();
  if(chatKnown() && chatShown()) chatSeen(S.pid);
}
/* Send says Retry while the words in the box are the ones that did not go */
function chatGoSync(){ var b = document.getElementById('chatgo'), ta = document.getElementById('chatmsg'), nt = document.getElementById('chatnot'); if(!b || !ta) return;
  var r = S.pid ? csend()[S.pid] : null, typed = chatBodyOf(ta.value), photo = S.chatPhoto ? String(S.chatPhoto) : '';
  var fail = !!(r && r.fail && (typed || (photo ? 'Photo' : '')) === r.body && String(r.photo || '') === photo);
  var w = fail ? 'Retry' : 'Send'; if(b.textContent !== w) b.textContent = w;
  if(nt && nt.hidden !== !fail) nt.hidden = !fail; }
/* perch 19 (2): on a phone the box sits at the bottom, just above the bottom bar (and the photo strip when it shows).
   After the review: a message (a toast) shows above the box, never over it (body.chat-docked; --cft is the box's top) */
function chatDockSync(){ var on = S.view === 'chat' && !!document.getElementById('chatpage') && !document.body.classList.contains('has-side'); document.body.classList.toggle('chat-docked', on); return on; }
function chatFootSync(){
  var on = chatDockSync(), pg = document.getElementById('chatpage'), f = document.getElementById('chatfoot'); if(!pg || !f) return;
  if(document.body.classList.contains('has-side')){ if(pg.style.paddingBottom) pg.style.paddingBottom = ''; if(f.style.bottom) f.style.bottom = ''; return; }
  var tb = document.querySelector('.tabbar'), b = 'calc(' + (tb && tb.offsetHeight ? tb.offsetHeight : 0) + 'px + var(--qh, 0px))';
  if(f.dataset.b !== b){ f.dataset.b = b; f.style.bottom = b; }
  var ph = (f.hidden ? 0 : f.offsetHeight) + 'px'; if(pg.style.paddingBottom !== ph) pg.style.paddingBottom = ph;
  if(on){ var top = Math.round((parseFloat(getComputedStyle(f).bottom) || 0) + (f.hidden ? 0 : f.offsetHeight)) + 'px'; if(document.body.style.getPropertyValue('--cft') !== top) document.body.style.setProperty('--cft', top); }
}
window.addEventListener('resize', chatFootSync);
async function sendChat(){
  var ta = document.getElementById('chatmsg'), pid = S.pid; if(!pid || CSENDING[pid]) return;
  var typed = chatBodyOf(ta ? ta.value : ''), photo = S.chatPhoto ? String(S.chatPhoto) : '', body = typed || (photo ? 'Photo' : '');
  if(!body) return;
  var prev = csend()[pid], id = prev && prev.body === body && String(prev.photo || '') === photo ? prev.id : qId();
  csendSet(pid, { id: id, body: body, photo: photo, fail: 0 });
  var row = { id: id, project_id: pid, body: body }; if(photo) row.photo_id = photo;
  var btn = document.getElementById('chatgo'); if(btn) btn.disabled = true; CSENDING[pid] = 1;
  var r; try{ r = await withTimeout(sb.from('job_messages').insert(row), 20000); }catch(e){ r = { error: e }; }
  delete CSENDING[pid];
  var b2 = document.getElementById('chatgo'); if(b2) b2.disabled = false;
  if(!myEmail()) return;
  if(r && r.error && !chatDup(r.error)){ var c0 = csend()[pid]; if(c0 && c0.id === id){ c0.fail = 1; csendSet(pid, c0); } chatGoSync(); if(pid === S.pid && !document.getElementById('chatnot')) toast('Not sent. Your message is still in the box.'); return; }   /* the line above the box says it; a toast there would cover the box */
  csendSet(pid, null);
  var t2 = pid === S.pid ? document.getElementById('chatmsg') : null;
  if(t2 ? chatBodyOf(t2.value) === typed : chatBodyOf(draftOf(pid)) === typed){ if(t2) t2.value = ''; draftSet(pid, ''); }
  if(pid === S.pid && String(S.chatPhoto || '') === photo) S.chatPhoto = null;
  if(pid === S.pid && !S.chat.some(function(m){ return String(m.id) === String(id); })) S.chat.push({ id: id, project_id: pid, body: body, photo_id: photo || null, created_by: myEmail(), created_at: new Date().toISOString() });
  if(pid === S.pid) chatRepaint();
  try{ await withTimeout(loadChat(pid), 15000); }catch(e){ if(pid === S.pid) toast('Sent. The chat will catch up when the connection is back.'); }
  if(pid === S.pid){ S.chatSig = ''; chatRepaint(); }
  feedSoon(true);
}
var CSENDING = {};
function removeAsk(id){ var pid = S.pid; CHATOPEN = '';
  CGONE[id] = { pid: pid, t: setTimeout(function(){ removeNow(id); }, +window.PERCH_UNDO_MS || 5000) };
  UNR = null; chatRepaint(); unreadPaint();
  var u = document.querySelector('#chatlist [data-cundo]'); if(u) try{ u.focus({ preventScroll: true }); }catch(e){} }
function removeUndo(id){ var g = CGONE[id]; if(!g) return; clearTimeout(g.t); delete CGONE[id]; UNR = null; chatRepaint(); unreadPaint();
  var n = document.querySelector('#chatlist .cmsg[data-mid="' + cssq(id) + '"]'); if(n) try{ n.focus({ preventScroll: true }); }catch(e){} }
async function removeNow(id){
  var g = CGONE[id]; if(!g || g.busy) return; g.busy = true;
  var r; try{ r = await withTimeout(sb.from('job_messages').update({ deleted: true, edited_at: new Date().toISOString() }).eq('id', id), 20000); }catch(e){ r = { error: e }; }
  if(CGONE[id] !== g) return;   /* signed out meanwhile */
  delete CGONE[id]; UNR = null;
  if(r && r.error){ if(g.pid === S.pid){ S.chatSig = ''; chatRepaint(); } toast('Could not remove that message. It is back in the chat.'); return; }
  if(g.pid === S.pid) S.chat = S.chat.filter(function(m){ return String(m.id) !== String(id); });
  if(FEED.rows) FEED.rows = FEED.rows.filter(function(m){ return String(m.id) !== String(id); });
  if(g.pid === S.pid){ chatRepaint(); try{ await loadChat(g.pid); }catch(e){} chatRepaint(); }
  unreadPaint(); feedSoon(true);
}
function cssq(s){ s = String(s); return window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/["\\]/g, ''); }
function chatCopy(id){ var m = S.chat.find(function(x){ return String(x.id) === String(id); }); if(!m) return;
  var txt = String(m.body || ''), done = function(){ CHATOPEN = ''; chatRepaint(); toast('Copied.'); };
  var fall = function(){ var okc = false; try{ var t = document.createElement('textarea'); t.value = txt; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '0'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); okc = document.execCommand('copy'); t.remove(); }catch(e){}
    if(okc) done(); else toast('This device would not copy it.'); };
  try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(done, fall); return; } }catch(e){}
  fall(); }
function chatToggle(id){ CHATOPEN = CHATOPEN === String(id) ? '' : String(id); chatRepaint();
  var n = document.querySelector('#chatlist .cmsg[data-mid="' + cssq(id) + '"]'); if(n) try{ n.focus({ preventScroll: true }); }catch(e){} }
function wireChat(root){
  root.addEventListener('submit', function(e){ e.preventDefault(); sendChat(); });
  root.addEventListener('input', function(e){ if(e.target.id === 'chatmsg' && S.pid){ draftSet(S.pid, e.target.value); chatGoSync(); chatFootSync(); } });   /* perch 18, perch 19 */
  root.addEventListener('keydown', function(e){
    if(e.target.id === 'chatmsg' && e.key === 'Enter' && !e.shiftKey && isDesk()){ e.preventDefault(); sendChat(); return; }
    var n = e.target.closest ? e.target.closest('.cmsg[data-mid]') : null; if(n && e.target === n && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); chatToggle(n.getAttribute('data-mid')); }
  });
  root.addEventListener('click', function(e){
    var t = e.target.closest('[data-chatx],[data-ph],[data-ccopy],[data-crm],[data-cundo],.cmsg[data-mid]'); if(!t) return;
    if(t.dataset.chatx){ S.chatPhoto = null; return chatRepaint(); }
    if(t.dataset.ph){ if(root.id === 'chat'){ vFrom(t); renderViewer(t.dataset.ph); } return; }   /* on a phone the page opens it */
    if(t.dataset.ccopy) return chatCopy(t.dataset.ccopy);
    if(t.dataset.crm) return removeAsk(t.dataset.crm);
    if(t.dataset.cundo) return removeUndo(t.dataset.cundo);
    chatToggle(t.getAttribute('data-mid'));
  });
}
function chatWanted(){ return chatDock() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery'); }
function paintChat(){
  var want = chatWanted(), d = document.getElementById('chat');
  document.body.classList.toggle('has-chat', want);
  if(!want){ if(d) d.remove(); return; }
  if(!d){ d = document.createElement('aside'); d.id = 'chat'; d.className = 'chatp'; d.setAttribute('aria-label', 'Job and team chat'); document.body.appendChild(d); wireChat(d);
    d.addEventListener('click', function(e){ var s = e.target.closest('#dinfo [data-soon]'); if(s) toast(soonSay(s.dataset.soon)); }); }
  if(d.dataset.pid !== String(S.pid)){ d.dataset.pid = String(S.pid); d.innerHTML = '<div class="dinfo" id="dinfo"></div>' + chatBoxHtml(); S.chatSig = ''; S.chatIds = null; CHATOPEN = ''; }
  var inf = document.getElementById('dinfo'), cp = S.clients.find(function(x){ return x.id === S.pid; });
  if(inf && cp){ var ih = deskInfoHtml(cp); if(inf.dataset.h !== ih){ inf.dataset.h = ih; inf.innerHTML = ih; } }
  chatRepaint();
}
function renderChat(){
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p) return renderList();
  if(chatDock()) return renderProfile();
  S.view = 'chat'; S.chatSig = ''; S.chatIds = null; CHATOPEN = '';
  app.innerHTML = '<main class="wrap"><div class="top back"><button class="iconbtn" data-go="profile" aria-label="Back">' + ICON.back + '</button><h1>' + esc(p.name || 'No name') + '</h1></div>' +
    '<div class="chatp" id="chatpage">' + chatBoxHtml() + '</div></main>' + tabbar();
  wireChat(document.getElementById('chatpage')); chatRepaint();
}
function chatAbout(id){
  S.chatPhoto = id;
  if(chatDock()){ chatRepaint(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); return; }
  renderChat(); window.scrollTo(0, document.documentElement.scrollHeight);
}
/* perch 19 (3): the camera on the chat page: straight to the camera, for this client, and into this chat */
function chatCamOpen(){ QPICK = { pid: S.pid, mark: null, shot: null, chat: 1 }; var c = document.getElementById('camIn'); if(c) c.click(); geoWarm(); }
/* new notes from the rest of the team show up without a reload; nothing is fetched while the tab is hidden */
setInterval(function(){
  if(document.visibilityState !== 'visible' || !S.pid || S.chatErr || !(chatWanted() || S.view === 'chat')) return;
  var pid = S.pid; loadChat(pid).then(function(){ if(pid === S.pid){ delete S.lerr.chat; chatRepaint(); } }, function(){});
}, 30000);
/* ---- perch 19 (4): who wrote what since this person last read it. No new table: when each client's chat was last read
   is kept on this device per person (perch.chatseen.<email>: the newest note read, per client, and when this device
   started keeping track); one light read of the newest 200 notes across the clients this person can see, every 30 s
   while Perch is on screen, gives the "N new" pills and Messages ---- */
var FEED = { rows: null, off: false, p: null, at: 0, full: false, oldest: 0 }, CSEEN = null, UNR = null;
function cseenKey(){ return 'perch.chatseen.' + myEmail(); }
function cseen(){ var k = cseenKey(); if(CSEEN && CSEEN.k === k) return CSEEN.o; var o = null;
  try{ o = JSON.parse(localStorage.getItem(k) || 'null'); }catch(e){}
  if(!o || typeof o !== 'object' || Array.isArray(o) || !o._base){ o = { _base: Date.now() }; try{ localStorage.setItem(k, JSON.stringify(o)); }catch(e){} }
  CSEEN = { k: k, o: o }; return o; }
function seenAt(o, pid){ var f = function(v){ return typeof v === 'number' ? v : (Date.parse(v) || 0); }; return Math.max(f(o._base), f(o[pid])); }
function chatSeen(pid){ if(!pid || !myEmail() || !S.chat.length) return; var t = 0;
  S.chat.forEach(function(m){ var x = Date.parse(m.created_at) || 0; if(x > t) t = x; });
  var o = cseen(); if(t <= seenAt(o, pid)) return;
  o[pid] = t; try{ localStorage.setItem(cseenKey(), JSON.stringify(o)); }catch(e){} UNR = null; unreadPaint(); }
/* after the review: the read holds the newest 200 notes; when it comes back full, a client whose last read is older
   than the oldest of them may have more new notes than it can count, so the count says "N+" */
function feedN(){ return +window.PERCH_FEED_N || 200; }
function unreadMap(){ var me = myEmail(); if(!me || !FEED.rows) return {}; if(UNR && UNR.me === me) return UNR.m;
  var m = {}, more = {}, o = cseen();
  FEED.rows.forEach(function(x){ if(String(x.created_by || '').toLowerCase() === me || CGONE[x.id]) return; var s = seenAt(o, x.project_id);
    if((Date.parse(x.created_at) || 0) > s){ m[x.project_id] = (m[x.project_id] || 0) + 1; if(FEED.full && s < FEED.oldest) more[x.project_id] = 1; } });
  UNR = { me: me, m: m, more: more }; return m; }
function unreadOf(pid){ if(!pid || (chatShown() && String(S.pid) === String(pid))) return 0; return unreadMap()[pid] || 0; }
function unreadMore(pid){ unreadMap(); return !!(UNR && UNR.more && UNR.more[pid]); }
function unreadWord(pid){ var n = unreadOf(pid); return n ? n + (unreadMore(pid) ? '+' : '') + ' new' : ''; }
function unreadTotal(){ var m = unreadMap(), t = 0; Object.keys(m).forEach(function(k){ if(!(chatShown() && String(S.pid) === k)) t += m[k]; }); return t; }
function unreadTotalText(){ var t = unreadTotal(); if(!t) return ''; var more = (UNR && UNR.more) || {};
  return t + (Object.keys(more).some(function(k){ return !(chatShown() && String(S.pid) === k); }) ? '+' : ''); }
function nnewHtml(pid){ var w = unreadWord(pid); return '<span class="nnew" data-nnew="' + esc(pid) + '"' + (w ? '' : ' hidden') + '>' + w + '</span>'; }
function unreadPaint(){
  if(!S.user) return;
  [].forEach.call(document.querySelectorAll('[data-nnew]'), function(e){ var t = unreadWord(e.getAttribute('data-nnew')); if(e.textContent !== t) e.textContent = t; if(e.hidden !== !t) e.hidden = !t; });
  paintSide(); chatCountPaint();
  var mr = document.querySelector('#drawer .mrow[data-go="messages"]');
  if(mr){ var c = unreadTotalText(), ne = mr.querySelector('.n'); if(!c){ if(ne) ne.remove(); } else { if(!ne){ ne = document.createElement('span'); ne.className = 'n alert'; mr.appendChild(ne); } if(ne.textContent !== c) ne.textContent = c; } }
  msgsPaint();
}
async function loadFeed(){
  var F = FEED, me = myEmail();
  var r = await withTimeout(sb.from('job_messages').select('id,project_id,body,photo_id,created_by,created_at').eq('deleted', false).order('created_at', { ascending: false }).limit(feedN()), 15000);
  if(F !== FEED || myEmail() !== me) return;
  if(r && r.error){ if(chatMissing(r.error)){ F.off = true; F.rows = []; UNR = null; return; } throw r.error; }
  F.off = false; UNR = null;
  var raw = (r && r.data) || [];
  F.full = raw.length >= feedN(); F.oldest = 0;
  raw.forEach(function(m){ var x = Date.parse(m && m.created_at) || 0; if(x && (!F.oldest || x < F.oldest)) F.oldest = x; });
  F.rows = raw.filter(function(m){ return m && S.evidence[m.project_id]; }).sort(function(a, b){ return (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0); });
}
function feedSoon(force){
  var me = myEmail(), F = FEED; if(!me || F.p || (!force && F.at && Date.now() - F.at < 25000)) return F.p;
  var p = F.p = track('feed', loadFeed(), function(){ if(myEmail() === me && F === FEED) unreadPaint(); }).then(function(){ if(F.p === p) F.p = null; F.at = Date.now(); });
  return p;
}
setInterval(function(){ if(document.visibilityState === 'visible' && S.user && !scOpen()) feedSoon(true); }, +window.PERCH_FEED_MS || 30000);
document.addEventListener('visibilitychange', function(){
  if(document.visibilityState !== 'visible' || !S.user) return;
  feedSoon();
  if(CHATRT.wait && CHATRT.wait === S.pid && S.lerr.chat){ CHATRT.wait = null; chatSoon(S.pid); }
});
/* after the review: when the signal comes back, a chat that could not be read is read at once (not at its next try),
   and so are the team notes */
window.addEventListener('online', function(){
  if(!S.user) return;
  if(S.pid && S.lerr.chat && !S.chatErr && chatOnPage(S.pid)){ chatRetryStop(); chatSoon(S.pid); }
  feedSoon(true);
});
function chatReset(){ Object.keys(CGONE).forEach(function(k){ clearTimeout(CGONE[k].t); }); CGONE = {}; CHATOPEN = ''; chatRetryStop(); CSENDING = {}; CPHOTO = {};
  FEED = { rows: null, off: false, p: null, at: 0, full: false, oldest: 0 }; CSEEN = null; UNR = null; delete S.lerr.feed; delete S.lerr.chat; }
/* Messages: the clients with team notes, unread first, then the newest; each with its last note's first line, who and when */
function msgThreads(){
  var byId = {}, last = {}, out = []; S.clients.forEach(function(p){ byId[p.id] = p; });
  (FEED.rows || []).forEach(function(m){ if(!byId[m.project_id] || CGONE[m.id]) return; var x = last[m.project_id]; if(!x || (Date.parse(m.created_at) || 0) > (Date.parse(x.created_at) || 0)) last[m.project_id] = m; });
  Object.keys(last).forEach(function(pid){ out.push({ p: byId[pid], m: last[pid], n: unreadOf(pid) }); });
  out.sort(function(a, b){ if(!a.n !== !b.n) return a.n ? -1 : 1; return (Date.parse(b.m.created_at) || 0) - (Date.parse(a.m.created_at) || 0); });
  return out;
}
function msgsHtml(){
  if(FEED.off) return '<div class="empty">Chat is not switched on yet.</div>';
  var th = msgThreads(), tail = FEED.rows != null ? '' : S.lerr.feed ? failHtml('feed', 'Couldn’t load the messages.') : '<div class="empty">Loading…</div>';
  if(!th.length) return tail || '<div class="empty">No team notes yet. Notes from a client’s Team chat show up here.</div>';
  return th.map(function(x){ var p = x.p, m = x.m, line = String(m.body || (m.photo_id ? 'Photo' : '')).split('\n')[0];
    return '<button class="card msgrow' + (x.n ? ' unread' : '') + '" data-chatpid="' + esc(p.id) + '"><span class="av" aria-hidden="true">' + esc(initials(p.name)) + '</span>' +
      /* after the review: the time sits on the name line, so the last line has the full width (two lines at most) */
      '<span class="mm"><span class="mt"><b>' + esc(titleOf(p)) + '</b><time>' + esc(clockOf(m.created_at)) + '</time></span><small>' + esc(whoOf(m) + ': ' + line) + '</small>' + nnewHtml(p.id) + '</span>' +
      ICON.chev + '</button>'; }).join('') + tail;
}
function msgsPaint(){ var b = document.getElementById('msgs'); if(!b || S.view !== 'messages') return; var hh = msgsHtml(); if(b.dataset.h !== hh){ b.dataset.h = hh; b.innerHTML = hh; } }
function renderMessages(){
  S.view = 'messages'; S.pid = null;
  app.innerHTML = '<main class="wrap msgs"><div class="top"><h1>Messages</h1></div><p class="msub">Team notes from every client’s Team chat. Staff only: the homeowner never sees them.</p><div id="msgs"></div></main>' + tabbar();
  msgsPaint(); feedSoon(true);
}
/* perch 19 (2): a "tap again" state (Call, the bar's Call) goes back after 4 seconds, so a later tap never dials by surprise */
function armFor(t, undo){ t.dataset.armed = '1'; clearTimeout(t._arm); t._arm = setTimeout(function(){ delete t.dataset.armed; if(undo && document.body.contains(t)) undo(); }, +window.PERCH_ARM_MS || 4000); }
/* perch 19 (6): controls for features not built yet are shown only to Theo and Joan (the database's admin check, the
   same one as Admin details), marked Preview; nobody else sees them */
function pv(){ return !!S.pv; }
function pvSet(on){ on = !!on; if(on === !!S.pv) return; S.pv = on; pvRepaint(); }
function pvRepaint(){
  if(!S.user || document.querySelector('#app .signin')) return;
  paintSide();
  if(document.getElementById('pick') || document.getElementById('viewer') || document.getElementById('drawer') || scOpen() || document.querySelector('#app > main[data-opening]')) return;
  var ae = document.activeElement; if(ae && (ae.id === 'chatmsg' || ae.id === 'hq' || ae.id === 'q' || ae.id === 'dq')) return paintChat();
  rerender(); paintChat();
}
'''
h = cut(h, "/* perch 10: the job chat. Team notes per client (job_messages).", "app.addEventListener('click', async function(e){", CHAT19)

# ---- the page's taps
h = sub(h, "  var t = e.target.closest('[data-tsort],[data-star],[data-hsort],",
        "  var t = e.target.closest('[data-hview],[data-chatpid],[data-tsort],[data-star],[data-hsort],")
h = sub(h, "  if(t.dataset.star){ if(toggleFav(t.dataset.star)){",
        "  if(t.dataset.hview){ homeViewSet(t.dataset.hview); return renderHome(); }   /* perch 19 (7) */\n"
        "  if(t.dataset.chatpid){ var cpid = t.dataset.chatpid; S.from = 'messages'; await openClient(cpid); if(S.pid === cpid && S.view === 'profile') go('chat'); return; }   /* perch 19 (4) */\n"
        "  if(t.dataset.star){ if(toggleFav(t.dataset.star)){")
h = sub(h, "  if(t.id === 'shoot' && S.pid && (S.view === 'profile' || S.view === 'gallery') && !noCam()){ S.shot = null; return camOpen(); }\n",
        "  if(t.id === 'shoot' && S.pid && S.view === 'chat' && !noCam()){ S.shot = null; return chatCamOpen(); }   /* perch 19 (3) */\n"
        "  if(t.id === 'shoot' && S.pid && (S.view === 'profile' || S.view === 'gallery') && !noCam()){ S.shot = null; return camOpen(); }\n")
h = sub(h, "    t.dataset.armed = '1'; return toast('Tap the phone again to call ' + pb.phone); }\n",
        "    armFor(t); return toast('Tap the phone again to call ' + pb.phone); }\n")
h = sub(h, "    t.dataset.armed = '1'; t.querySelector('.lbl').textContent = p.phone; return; }\n",
        "    armFor(t, function(){ var l = t.querySelector('.lbl'); if(l) l.textContent = 'Call'; }); t.querySelector('.lbl').textContent = p.phone; return; }\n")
h = sub(h, "  if(k === 'chat'){ if(!S.pid) return; var r3 = chatSoon(S.pid);",
        "  if(k === 'chat'){ if(!S.pid) return; CHATRT.n = 0; var r3 = chatSoon(S.pid);")
h = sub(h, "  if(k === 'pad'){", "  if(k === 'feed'){ feedSoon(true); msgsPaint(); return; }   /* perch 19 (4) */\n"
        "  if(k === 'appts'){ TDAY.at = 0; todaySoon(); todayPaint(); return; }   /* perch 19 (5, after the review) */\n  if(k === 'pad'){")
h = sub(h, "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); cbarSync(); }).observe(app, { childList: true }); }catch(_o){}",
        "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); cbarSync(); chatRetryKick(); chatDockSync(); }).observe(app, { childList: true }); }catch(_o){}")
h = sub(h, "  else if(v === 'recents') renderRecents(); else if(v === 'map') renderMap();",
        "  else if(v === 'recents') renderRecents(); else if(v === 'messages') renderMessages(); else if(v === 'map') renderMap();")
h = sub(h, "  askAdmin();\n  S.sort = isWide() ? 'today' : 'recent';\n",
        "  askAdmin(); feedSoon(true);   /* perch 19 (4): the newest team notes, for the \"N new\" pills and Messages */\n  S.sort = isWide() ? 'today' : 'recent';\n")
h = sub(h, "    if(S.hsort === 'recent' && S.clients.some(function(c){ return milesTo(c) != null; })){ S.hsort = 'nearby'; if(S.view === 'home') renderHome(); }\n",
        "    if(S.hsort === 'recent' && S.clients.some(function(c){ return milesTo(c) != null; })){ S.hsort = 'nearby'; if(S.view === 'home' && (isDesk() || homeView() === 'nearby')) renderHome(); }\n")

assert h.count(U) <= H_U0
assert NBSP not in h
assert not re.search(r'insurance|retail', CSS19 + CHAT19, re.I)
assert "'''" not in h
save(T_HTML, h)

# ------------------------------------------------------------------------------------------------ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'P19' not in g and 'perch 19' not in g
G_U0 = g.count(U)

# the fake database: what perch 19's checks need (made-up data only)
g = sub(g, "  photos.push({ id: 'c0', project_id: 'c3', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(0.1), source: 'camera', taken_at: iso(0.1) });\n",
        "  /* perch 19: c3's crew photo is always from today (2.4 hours ago, or half way since midnight early in the day) */\n"
        "  const T0 = new Date(now).setHours(0, 0, 0, 0), iso0 = (d) => new Date(Math.max(now - d * 864e5, T0 + (now - T0) / 2)).toISOString();\n"
        "  photos.push({ id: 'c0', project_id: 'c3', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'crew@cardinal.test', created_at: iso0(0.1), source: 'camera', taken_at: iso0(0.1) });\n"
        "  /* perch 19 (5): who is really on site today: c3 (a camera photo today, one older), d4 finished with a camera photo today,\n"
        "     f6 approved with a library photo today, s9 scheduled with a camera photo three days ago */\n"
        "  if (window.__site19) { const GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';\n"
        "    photos.push({ id: 'c1', project_id: 'c3', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(2), source: 'camera', taken_at: iso(2) },\n"
        "      { id: 'd0', project_id: 'd4', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso0(0.05), source: 'camera', taken_at: iso0(0.05) },\n"
        "      { id: 'f0', project_id: 'f6', data: GIF, storage_path: null, created_by: 'rep@cardinal.test', created_at: iso0(0.06), source: 'library', taken_at: null },\n"
        "      { id: 's0', project_id: 's9', data: GIF, storage_path: null, created_by: 'crew@cardinal.test', created_at: iso(3), source: 'camera', taken_at: iso(3) });\n"
        "    projects.push({ id: 's9', name: 'Test Spruce', address: '9 Spruce St, Dayton, OH', street: '9 Spruce St', city: 'Dayton', phone: '', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Roofing'] }), updated_at: iso(9) }); }\n"
        "  /* perch 19 (8): a1 at Scheduled, for the checks of its shot list (a Prospect has none any more) */\n"
        "  if (window.__a1s19) projects.find(p => p.id === 'a1').stage = 'Scheduled';\n"
        "  /* perch 19 (8): a lead (b2), a job sold and not scheduled (f6) and a lost job (e5), each with a trade */\n"
        "  if (window.__trades19) ['b2', 'f6', 'e5'].forEach(id => { const p = projects.find(x => x.id === id); let c = {}; try { c = JSON.parse(p.checklist || '{}') || {}; } catch (e) {} c.trades = ['Roofing']; p.checklist = JSON.stringify(c); });\n"
        "  /* perch 19 (7): Home opens on Today; the older checks keep the Home they were written for (Nearby) unless one asks */\n"
        "  if (!window.__fresh19) { try { if (localStorage.getItem('perch.homeview') == null) localStorage.setItem('perch.homeview', 'nearby'); } catch (e) {} }\n")
g = sub(g, "  const who = () => window.__auth ? ((() => { try { return ((JSON.parse(localStorage.getItem('cr-perch-auth') || 'null') || {}).user || {}).email; } catch (e) { return ''; } })() || 'nobody@cardinal.test') : location.search.indexOf('prod') !== -1 ? 'curtis@cardinalrenovations.net' : location.search.indexOf('wide') !== -1 ? 'theo@cardinalrenovations.net' : 'rep@cardinal.test';\n",
        "  const who = () => window.__auth ? ((() => { try { return ((JSON.parse(localStorage.getItem('cr-perch-auth') || 'null') || {}).user || {}).email; } catch (e) { return ''; } })() || 'nobody@cardinal.test') : location.search.indexOf('prod') !== -1 ? 'curtis@cardinalrenovations.net' : location.search.indexOf('crew') !== -1 ? 'crew@cardinal.test' : location.search.indexOf('wide') !== -1 ? 'theo@cardinalrenovations.net' : 'rep@cardinal.test';\n")
g = sub(g, "  const now = Date.now();\n",
        "  /* perch 19 (5), after the review: a check that sets this device's clock first dates the sample photos from that time */\n"
        "  const now = window.__now19 || Date.now();\n")
g = sub(g, "    { id: 'm6', project_id: 'a1', body: 'And the valley', photo_id: 'p5', created_by: 'crew@cardinal.test', created_at: iso(0.04), deleted: false });\n",
        "    { id: 'm6', project_id: 'a1', body: 'And the valley', photo_id: 'p5', created_by: 'crew@cardinal.test', created_at: iso(0.04), deleted: false });\n"
        "  /* perch 19 (2): a1's notes at set local times (a check fixes the clock at Thu 10 Dec 2026, 4 PM) */\n"
        "  if (window.__msgs19) { for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].project_id === 'a1') msgs.splice(i, 1);\n"
        "    const L = (mo, d, hh, mi) => new Date(2026, mo, d, hh, mi).toISOString();\n"
        "    msgs.push({ id: 'k1', project_id: 'a1', body: 'Old note from the crew', photo_id: null, created_by: 'crew@cardinal.test', created_at: L(10, 20, 10, 15), deleted: false },\n"
        "      { id: 'k2', project_id: 'a1', body: 'Tuesday note', photo_id: null, created_by: 'rep@cardinal.test', created_at: L(11, 8, 9, 5), deleted: false },\n"
        "      { id: 'k3', project_id: 'a1', body: 'Yesterday note', photo_id: null, created_by: 'crew@cardinal.test', created_at: L(11, 9, 14, 41), deleted: false },\n"
        "      { id: 'k4', project_id: 'a1', body: 'Today note', photo_id: null, created_by: 'rep@cardinal.test', created_at: L(11, 10, 14, 41), deleted: false }); }\n"
        "  /* perch 19 (4): a newer note from someone else on c3 */\n"
        "  if (window.__chatC3) msgs.push({ id: 'm9', project_id: 'c3', body: 'Gutter guards are in\\nSecond line', photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(0.01), deleted: false });\n"
        "  /* perch 19 (4), after the review: three newer notes from the crew on a1 (with PERCH_FEED_N = 3 they fill the read) */\n"
        "  if (window.__manyNotes19) [0.05, 0.04, 0.03].forEach((d, i) => msgs.push({ id: 'mn' + i, project_id: 'a1', body: 'Crew note ' + (i + 1), photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(d), deleted: false }));\n"
        "  window.__msgs = msgs;\n")
g = sub(g, "if (name === 'job_messages') { if (window.__noSend) return Promise.resolve({ error: { message: 'no' } }); msgs.push(Object.assign({ id: 'm' + (msgs.length + 1), created_by: 'rep@cardinal.test', created_at: new Date().toISOString(), deleted: false, photo_id: null }, row)); }",
        "if (name === 'job_messages') { if (window.__noSend) return Promise.resolve({ error: { message: 'no' } }); "
        "if (row.photo_id && window.__chat503 > 0) { window.__chat503--; return Promise.resolve({ data: null, error: { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.', details: null, hint: null }, status: 503, statusText: 'Service Unavailable' }); } "
        "if (row.photo_id && window.__chatRefuse) return Promise.resolve({ data: null, error: { code: '42501', message: 'new row violates row-level security policy for table \"job_messages\"', details: null, hint: null }, status: 403, statusText: 'Forbidden' }); "
        "if (row.id && msgs.some(m => m.id === row.id)) return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint \"job_messages_pkey\"', details: null, hint: null }, status: 409 }); msgs.push(Object.assign({ id: 'm' + (msgs.length + 1), created_by: who(), created_at: new Date().toISOString(), deleted: false, photo_id: null }, row)); if (window.__sendLost > 0) { window.__sendLost--; return Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch' } }); } }")
g = sub(g, "        if (name === 'job_messages' && window.__noChat) return Promise.resolve({ data: null, error: { message: 'relation does not exist' } }).then(res);\n",
        "        if (name === 'job_messages' && window.__noChat) return Promise.resolve({ data: null, error: { code: '42P01', message: 'relation \"public.job_messages\" does not exist' } }).then(res);\n"
        "        /* perch 19 (1), after the review: the table not there, as the API says it (PGRST205) */\n"
        "        if (name === 'job_messages' && window.__noChat205) return Promise.resolve({ data: null, error: { code: 'PGRST205', message: \"Could not find the table 'public.job_messages' in the schema cache\", details: null, hint: null }, status: 404 }).then(res);\n"
        "        /* perch 19 (1): the server busy reloading its schema (a weak moment, not a missing table) */\n"
        "        if (name === 'job_messages' && !st.patch && window.__pg002 > 0 && st.filters.some(f => f[0] === 'project_id')) { window.__pg002--; return Promise.resolve({ data: null, error: { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.', details: null, hint: null } }).then(res); }\n")
g = sub(g, "name === 'appointments' ? [{ project_id: 'b2', appt_date: st.filters.length ? st.filters[0][1] : '', appt_time: '2:00 PM', kind: 'Inspection', created_by: 'rep@cardinal.test' }] : [];",
        "name === 'appointments' ? (window.__appts19 ? [['b2', '09:00', 'rep@cardinal.test'], ['f6', '13:30', 'rep@cardinal.test'], ['a1', '10:00', 'other@cardinal.test']].concat(window.__apptsTwo19 ? [['b2', '09:00', 'crew@cardinal.test']] : []).map(([p, t, c]) => ({ project_id: p, appt_date: st.filters.length ? st.filters[0][1] : '', appt_time: t, kind: 'appt', title: null, created_by: c })) : [{ project_id: 'b2', appt_date: st.filters.length ? st.filters[0][1] : '', appt_time: '2:00 PM', kind: 'Inspection', created_by: 'rep@cardinal.test' }]) : [];\n"
        "        /* perch 19 (5), after the review: __apptDay19 holds the appointments to one day (the next day has none);\n"
        "           the team notes across clients come newest first, as the database gives them */\n"
        "        if (name === 'appointments' && window.__apptDay19) rows = rows.filter(r => r.appt_date === window.__apptDay19);\n"
        "        if (name === 'job_messages' && !st.filters.some(f => f[0] === 'project_id')) rows.sort((a, b) => a.created_at < b.created_at ? 1 : -1);")
g = sub(g, "const kind = name === 'projects' ? 'clients' : name === 'job_messages' ? 'chat' :",
        "const kind = name === 'projects' ? 'clients' : name === 'appointments' ? 'appts' : name === 'job_messages' ? (st.filters.some(f => f[0] === 'project_id') ? 'chat' : 'feed') :")

# the build label
g = sub(g, "b0.build === 'perch 18 · desk and look pass · 2026-12-05'", "b0.build === 'perch 19 · chat and today · 2026-12-05'")

# ---- the older checks, changed on purpose by perch 19 (each says why)
g = sub(g, "ok((await page.locator('.quick button').allInnerTexts()).map(t => t.trim()).join('|') === 'Map|To OK|Checklists', 'Home has the quick buttons Map, To OK, Checklists');",
        "ok((await page.locator('.quick button').allInnerTexts()).map(t => t.trim()).join('|') === 'Map|To OK', 'Home (Nearby) has the quick buttons Map and To OK (perch 19 (6): Checklists, not built yet, is shown only to Theo and Joan)');")
g = sub(g, "ok((await page.locator('.tabbar .tab').allInnerTexts()).join('|') === 'Clients|Map|To OK|Menu' && await page.locator('.tabbar #shoot').count() === 1, 'the bar is Clients, Map, camera, To OK, Menu');",
        "ok((await page.locator('.tabbar .tab').allInnerTexts()).join('|') === 'Home|Map|To OK|Menu' && await page.locator('.tabbar #shoot').count() === 1, 'the bar is Home, Map, camera, To OK, Menu (perch 19 (9): the first tab is Home)');")
g = sub(g, "ok((await page.locator('#drawer .mrow').allInnerTexts()).map(t => t.replace(/\\d+$/, '').trim()).join('|') === 'Home|Clients|Photos|Map|Checklists|To OK|Past jobs|Showcase|Back to the Cardinal app|Sign out', 'the menu lists Home, Clients, Photos, Map, Checklists, To OK, Past jobs, Showcase, Back to the Cardinal app, Sign out (perch 18: the rows of the computer side panel)');",
        "ok((await page.locator('#drawer .mrow').allInnerTexts()).map(t => t.replace(/\\d+$/, '').trim()).join('|') === 'Home|Clients|Messages|Recents|Map|To OK|Past jobs|Back to the Cardinal app|Sign out', 'the menu lists Home, Clients, Messages, Recents, Map, To OK, Past jobs, Back to the Cardinal app, Sign out (perch 19: Messages; the photo feed is Recents; Checklists and Showcase only for Theo and Joan)');")
g = sub(g, "ok((await page.locator('.acts .act4').allInnerTexts()).map(t => t.trim()).join('|') === 'Call|Text|Send|Directions', 'under the name: Call, Text, Send, Directions');\n"
           "ok((await page.locator('.trio button').allInnerTexts()).map(t => t.trim()).join('|') === 'Report|Estimate|Job details', 'the status card has Report, Estimate, Job details');\n",
        "ok((await page.locator('.acts .act4').allInnerTexts()).map(t => t.trim()).join('|') === 'Call|Directions', 'under the name: Call and Directions (perch 19 (6): Text and Send, not built yet, only for Theo and Joan)');\n"
        "ok((await page.locator('.trio button').allInnerTexts()).map(t => t.trim()).join('|') === 'Job details', 'the status card has Job details (perch 19 (6): Report and Estimate only for Theo and Joan)');\n")
g = sub(g, "await page.click('.trio .soon >> nth=0', { force: true });\n"
           "{ const t = await page.locator('#toast').innerText(); ok(t === 'Coming soon: inspection reports.', 'a not-yet-built button says so and does nothing else (perch 14: \"Coming soon: inspection reports.\")', t); }\n"
           "await page.click('#jobBtn'); ok(/Job details/.test(await page.locator('#pick h3').innerText()) && /Shot list\\s*\\d+ of 14 done/.test(await page.locator('#pick').innerText()), 'Job details opens a sheet with the shot list and its ticks (perch 18)'); await page.click('#jobClose');\n",
        "ok(await page.locator('#app [data-soon], #app .soon').count() === 0, 'perch 19 (6): a rep sees no control for a feature not built yet on a client page');\n"
        "await page.click('#jobBtn'); ok(/Job details/.test(await page.locator('#pick h3').innerText()) && /The shot list starts when the job is scheduled\\./.test(await page.locator('#pick').innerText()) && !/Shot list\\s*\\d+ of/.test(await page.locator('#pick').innerText()), 'Job details opens a sheet; a job before Scheduled (a1 is a Prospect) says the shot list starts when it is scheduled (perch 19 (8))'); await page.click('#jobClose');\n")
g = sub(g, "ok((await page.locator('#viewer .vact').allInnerTexts()).map(t => t.trim()).join('|') === 'Share clean|Chat|Report|Showcase|Send', 'the viewer has Share clean, Chat, Report, Showcase, Send');",
        "ok((await page.locator('#viewer .vact').allInnerTexts()).map(t => t.trim()).join('|') === 'Share clean|Chat', 'the viewer has Share clean and Chat (perch 19 (6): Report, Showcase and Send only for Theo and Joan)');")
# the phone sweep's toast: the bar's Call (no Soon control for a rep)
g = sub(g, "  await pg.click('.trio .soon >> nth=0', { force: true }); await pg.waitForSelector('#toast:not([hidden])'); await S_('a toast', '#toast', false);\n",
        "  await pg.evaluate(() => document.getElementById('callBar').click()); await pg.waitForSelector('#toast:not([hidden])'); await S_('a toast', '#toast', false);\n")
# Soon: now Preview, and only for Theo and Joan (?wide is Theo)
g = sub(g, "await RUN('Soon (phone)', {}, [], async (pg, o) => { const SAY = SAYF(pg, o);\n  await pg.goto(P14); await pg.waitForSelector('#home .pcard');\n",
        "await RUN('Soon (phone)', {}, [], async (pg, o) => { const SAY = SAYF(pg, o);\n  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!document.querySelector('#app .soon'));\n")
g = sub(g, "  await pg.goto(P14); await pg.waitForSelector('#side .mrow'); await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#gal .ph'); await pg.waitForSelector('#chat .status'); o.over = { client: await pg.evaluate(TAGOVER) };\n",
        "  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#side .mrow'); await WAITF(pg, () => !!window.Perch.state.pv); await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#gal .ph'); await pg.waitForSelector('#chat .status'); o.over = { client: await pg.evaluate(TAGOVER) };\n")
# the phone chat: no grey Remove line; a tap on a note shows Copy and Remove, and Remove waits 5 s for Undo
g = sub(g, "  ok(c1.n === 2 && c1.me === 1 && c1.rm === 1 && c1.photo === 1 && !c1.other, 'the chat shows this client\\'s notes only, mine marked, with Remove on mine and the tagged photo', c1);\n",
        "  ok(c1.n === 2 && c1.me === 1 && c1.rm === 0 && c1.photo === 1 && !c1.other, 'the chat shows this client\\'s notes only, mine marked, and the tagged photo; no grey Remove line (perch 19 (2): a tap on a note shows Copy and Remove)', c1);\n")
g = sub(g, "  await pg.locator('#chatlist .mrm').last().click(); await pg.waitForTimeout(80);\n"
           "  ok(await pg.locator('#chatlist .cmsg').count() === 3 && (await pg.locator('#chatlist .mrm').last().textContent()) === 'Tap again to remove', 'the first tap on Remove only asks');\n"
           "  await pg.locator('#chatlist .mrm').last().click(); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 2);\n"
           "  const c3 = await pg.evaluate(() => window.__calls.updates);\n"
           "  ok(c3.length === 1 && c3[0].patch.deleted === true && c3[0].filters[0][0] === 'id', 'the second tap marks that one note removed (nothing is hard-deleted)', c3);\n",
        "  await pg.locator('#chatlist .cmsg.me').last().click(); await pg.waitForTimeout(80);\n"
        "  const r0 = await pg.evaluate(() => ({ acts: [...document.querySelectorAll('#chatlist .cmsg.open .cacts button')].map(b => b.textContent).join('|'), n: document.querySelectorAll('#chatlist .cmsg').length }));\n"
        "  await pg.click('#chatlist .cmsg.open [data-crm]', { timeout: 3000 }).catch(() => {}); await pg.waitForSelector('#chatlist .cgone [data-cundo]', { timeout: 3000 }).catch(() => {});   /* red, not a crash, where there is no Copy/Remove */\n"
        "  const r1 = await pg.evaluate(() => ({ up: window.__calls.updates.length, gone: ((document.querySelector('#chatlist .cgone') || {}).innerText || '').replace(/\\s+/g, ' ').trim() }));\n"
        "  ok(r0.acts === 'Copy|Remove' && r0.n === 3 && r1.up === 0 && r1.gone === 'Note removed Undo', 'perch 19 (2): a tap on my note shows Copy and Remove; Remove shows \"Note removed\" with Undo and saves nothing yet', { r0, r1 });\n"
        "  await pg.waitForFunction(() => window.__calls.updates.length === 1 && document.querySelectorAll('#chatlist .cmsg').length === 2, null, { timeout: 8000 }).catch(() => {});\n"
        "  const c3 = await pg.evaluate(() => window.__calls.updates);\n"
        "  ok(c3.length === 1 && c3[0].patch.deleted === true && c3[0].filters[0][0] === 'id', 'with no Undo, after 5 seconds that one note is marked removed (nothing is hard-deleted)', c3);\n")
# the photo note that follows: wait for one more note (not a fixed 3), so on a build without Undo it fails as a check rather than a crash
g = sub(g, "  await pg.fill('#chatmsg', 'Look at this'); await pg.click('#chatgo'); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 3);\n",
        "  { const nb = await pg.locator('#chatlist .cmsg').count(); await pg.fill('#chatmsg', 'Look at this'); await pg.click('#chatgo'); await pg.waitForFunction(n => document.querySelectorAll('#chatlist .cmsg').length === n + 1, nb); }\n")
# the computer checks that open a1's shot list: a1 at Scheduled (a Prospect has no shot list any more)
A1S = "await pg.addInitScript(() => { window.__a1s19 = true; }); "
g = sub(g, "try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); await pg.addInitScript(CLICKS); pg.on('pageerror', e => errs.push('nocam: ' + String(e)));",
        "try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); " + A1S + "await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); await pg.addInitScript(CLICKS); pg.on('pageerror', e => errs.push('nocam: ' + String(e)));")
g = sub(g, "try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk12: ' + String(e)));",
        "try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); " + A1S + "await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('desk12: ' + String(e)));")
for k0, f0, f1 in [("'p17 by shot'", "{ __shots17: true }", "{ __shots17: true, __a1s19: true }"),
                   ("'p18 phone bar'", "{}", "{ __a1s19: true }"),
                   ("'p18 ipad bar'", "{}", "{ __a1s19: true }"),
                   ("'p18 desk bar'", "{}", "{ __a1s19: true }"),
                   ("'p18 look phone'", "{ __staff: true, __shots17: true }", "{ __staff: true, __shots17: true, __a1s19: true }"),
                   ("'p18 look desk'", "{ __staff: true, __img17: true }", "{ __staff: true, __img17: true, __a1s19: true }"),
                   ("'p18 by shot rows'", "{ __shots17: true }", "{ __shots17: true, __a1s19: true }")]:
    g = sub(g, "await RUN15(" + k0 + ", " + f0 + ", ", "await RUN15(" + k0 + ", " + f1 + ", ")
# the menu rows (perch 19: Messages, Recents; the Preview rows only for Theo and Joan)
ROWS19 = 'Home|Clients|Messages|Recents|Map|To OK|Past jobs|Back to the Cardinal app|Sign out'
g = sub(g, "p.firstLab === 'Work' && p.gap <= 130 && p.mrows === 'Home|Clients|Photos|Map|Checklists|To OK|Past jobs|Showcase|Back to the Cardinal app|Sign out'),",
        "p.firstLab === 'Work' && p.gap <= 130 && p.mrows === '" + ROWS19 + "'),")
g = sub(g, "  ok(order.first === 'Home|Clients|Photos|Map' && order.list === 0 && order.out, 'the side panel puts Home, Clients, Photos and Map first, lists no clients (perch 16, as perch 10b), and Sign out stays on screen', order);",
        "  ok(order.first === 'Home|Clients|Messages|Recents' && order.list === 0 && order.out, 'the side panel puts Home, Clients, Messages and Recents first (perch 19), lists no clients (perch 16, as perch 10b), and Sign out stays on screen', order);")
g = sub(g, "const ROWS18 = 'Home|Clients|Photos|Map|Checklists|To OK|Past jobs|Showcase|Back to the Cardinal app|Sign out';",
        "const ROWS18 = '" + ROWS19 + "';   /* perch 19: Messages; Photos is Recents; Checklists and Showcase only for Theo and Joan */")
g = sub(g, "  const good = m => !!m && !!m.Work && !!m['Show off'] && m.Work.slice(-2).join('|') === 'To OK|Past jobs' && m['Show off'].join('|') === 'Showcase' && Object.values(m).flat().filter(x => x === 'Past jobs').length === 1;\n"
           "  ok(good(mg.phone) && good(mg.desk), 'perch 13g: the menu files Past jobs (a staff screen with every photo) under Work right after To OK, and Show off holds only Showcase: on a phone and at a computer', mg);\n",
        "  const good = m => !!m && !!m.Work && !m['Show off'] && m.Work.slice(-2).join('|') === 'To OK|Past jobs' && Object.values(m).flat().filter(x => x === 'Past jobs').length === 1;\n"
        "  ok(good(mg.phone) && good(mg.desk), 'perch 13g: the menu files Past jobs (a staff screen with every photo) under Work right after To OK; perch 19 (6): a rep has no Show off (Showcase is a Preview for Theo and Joan): on a phone and at a computer', mg);\n")
g = sub(g, "  ok(q0.trio === 'Report|Estimate|Job details' && q0.inCard && q0.h >= 44, 'perch 13: a client not yet complete has Show a customer in the status card (the trio is unchanged)', q0);",
        "  ok(q0.trio === 'Job details' && q0.inCard && q0.h >= 44, 'perch 13: a client not yet complete has Show a customer in the status card (perch 19 (6): a rep\\'s trio is Job details only)', q0);")
# the sweeps and colours: a rep sees no Preview control
g = sub(g, "ok(CLEANC(sw.phone) && sw.phone.n >= 19 && sw.phone.soonN > 0, 'perch 14 (1, 6): on a phone every text on every screen (' + PHONE_SCREENS + ') is 4.5:1 or more on its background, and every Soon tag is 4.5:1 or more, 11.5px or more and not faded', SWD(sw.phone));",
        "ok(CLEANC(sw.phone) && sw.phone.n >= 19 && sw.phone.soonN === 0, 'perch 14 (1, 6): on a phone every text on every screen (' + PHONE_SCREENS + ') is 4.5:1 or more on its background (perch 19 (6): a rep sees no Preview tag at all)', SWD(sw.phone));")
g = sub(g, "ok(K1.acts === 'Call: rgb(25, 45, 67)|Text: rgb(25, 45, 67)|Send: rgb(255, 255, 255)|Directions: rgb(255, 255, 255)' && !!K1.badge && K1.badge.bg === 'rgb(207, 17, 36)' && K1.badge.fg === 'rgb(255, 255, 255)' && K1.badge.t === '2', 'perch 14 (1): Call and Text are dark navy (never red); the chat count is a red badge with white text', { acts: K1.acts, badge: K1.badge });",
        "ok(K1.acts === 'Call: rgb(25, 45, 67)|Directions: rgb(255, 255, 255)' && !!K1.badge && K1.badge.bg === 'rgb(235, 239, 245)' && K1.badge.fg === 'rgb(77, 90, 104)' && K1.badge.t === '2', 'perch 14 (1): Call is dark navy (never red; perch 19: Text is a Preview for Theo and Joan only); the chat count with every note read is the number in grey (perch 19 (4), after the review: red only for notes from others not read yet)', { acts: K1.acts, badge: K1.badge });")
# perch 19 (7), after the review: Nearby's chips are Closest | Recent (Today is the switch above)
g = sub(g, "ok((await page.locator('#home [data-hsort]').allInnerTexts()).join('|') === 'Nearby|Recent|Today' && await page.locator('#home [data-hsort=\"recent\"][aria-pressed=\"true\"]').count() === 1, 'Home chips are Nearby, Recent, Today; Recent when no client is on the map');",
        "ok((await page.locator('#home [data-hsort]').allInnerTexts()).join('|') === 'Closest|Recent' && await page.locator('#home [data-hsort=\"recent\"][aria-pressed=\"true\"]').count() === 1, 'Home (Nearby) chips are Closest and Recent (perch 19 (7), after the review: Today is the switch above, not a chip); Recent when no client is on the map');")
g = sub(g, "await page.click('#home [data-hsort=\"today\"]');\n"
           "ok(await page.locator('.pcard').count() === 2 && /Test Cedar/.test(await page.locator('#reel').innerText()), 'Today narrows the cards to jobs with photos today or in progress');\n",
        "ok(await page.locator('#home [data-hsort=\"today\"]').count() === 0 && await page.locator('#home [data-hview=\"today\"]').count() === 1, 'perch 19 (7), after the review: Nearby has no Today chip; Today is the Home switch above the search');\n")
# perch 19 (6), after the review: To OK's "Coming soon" line is a Preview for Theo and Joan only
g = sub(g, "&& o0.listed === 0 && o0.later, 'the past jobs without a finished photo are counted in a closed section, and a line says spoken notes and AI guesses come later', o0);",
        "&& o0.listed === 0 && !o0.later, 'the past jobs without a finished photo are counted in a closed section (perch 19 (6), after the review: the line saying spoken notes and AI guesses come later is a Preview for Theo and Joan, not shown to a rep)', o0);")
# labels that still named perch 18's words (the checks are unchanged)
g = sub(g, "every text is 4.5:1 or more and every Soon tag reads (Home, a client,", "every text is 4.5:1 or more (perch 19 (6): a rep sees no Preview tag) (Home, a client,")
g = sub(g, "every text is 4.5:1 or more, the Soon tags read, and no text is under 11px (Home,", "every text is 4.5:1 or more (perch 19 (6): a rep sees no Preview tag), and no text is under 11px (Home,")
g = sub(g, "'perch 14 (3): when the newest photos cannot load, Home\\'s Updates and Recents say so with Retry (not \"No photos yet\"), and Retry brings them'",
        "'perch 14 (3): when the newest photos cannot load, Recents on Home and the Recents page say so with Retry (not \"No photos yet\"), and Retry brings them (perch 19 (9): Home\\'s Updates is Recents)'")
g = sub(g, "'perch 14 (3): when the Updates take longer than the limit the line says so", "'perch 14 (3): when Recents on Home take longer than the limit the line says so")
g = sub(g, "then Home, Clients, Photos, Map, Checklists, To OK, Past jobs, Showcase, Back to the Cardinal app and Sign out; no client list, no addresses'",
        "then Home, Clients, Messages, Recents, Map, To OK, Past jobs, Back to the Cardinal app and Sign out (perch 19: Messages; Photos is Recents; Checklists and Showcase only for Theo and Joan); no client list, no addresses'")
g = sub(g, "'perch 18 (4): Photos carries a dot while a photo is newer than the last visit, and opening Photos clears it'",
        "'perch 18 (4): Recents (Photos before perch 19) carries a dot while a photo is newer than the last visit, and opening Recents clears it'")
g = sub(g, "and (on a first visit) no dot on Photos'", "and (on a first visit) no dot on Recents'")
g = sub(g, "'perch 18 (8): Updates and Recents name people from the team list", "'perch 18 (8): Recents on Home and the Recents page name people from the team list")
g = sub(g, "  ok(L('Updates fail').line && /^Couldn’t load the updates\\.\\s*Retry$/.test(L('Updates fail').text || '')",
        "  ok(L('Updates fail').line && /^Couldn’t load Recents\\.\\s*Retry$/.test(L('Updates fail').text || '')")
g = sub(g, "  if (o.line) { await pg.click('#chatlist [data-retry]'); o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.getElementById('chatfoot').hidden); }\n",
        "  if (o.line) { o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .lfail') && !document.getElementById('chatfoot').hidden, null, 6000); }   /* perch 19 (1): by itself */\n")
g = sub(g, "  ok(L('chat fail').line && /^Couldn’t load the chat\\./.test(L('chat fail').text || '') && L('chat fail').foot === true && L('chat fail').back, 'perch 14 (3): a Team chat that fails to load says so with Retry (not \"not switched on\"), with no box to type in until it loads', L('chat fail'));",
        "  ok(L('chat fail').line && /^Can’t reach chat\\. Retrying…/.test(L('chat fail').text || '') && L('chat fail').foot === false && L('chat fail').back, 'perch 14 (3), perch 19 (1): a Team chat that fails to load says \"Can’t reach chat. Retrying…\" (not \"not switched on\"), keeps the box to type in, and reads again by itself with no tap', L('chat fail'));")
g = sub(g, "  ok(o.sent && !!o.list && o.list.n === 2 && !o.list.empty && /^Sent\\./.test(o.list.toast) && o.count === '2', 'perch 14 (3, after the review): when the chat cannot be read again just after a message was sent, the messages already shown stay (not \"No messages yet\", not a count of 0) and a line says it was sent', o); }",
        "  ok(o.sent && !!o.list && o.list.n === 3 && !o.list.empty && /^Sent\\./.test(o.list.toast) && o.count === '3', 'perch 14 (3, after the review): when the chat cannot be read again just after a message was sent, the messages already shown stay with the one just sent (perch 19: it shows at once; not \"No messages yet\", not a count of 0) and a line says it was sent', o); }")
# Theo's view for the checks of the photo viewer's five actions and the icons of Text and Send (Preview)
g = sub(g, "  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid=\"a1\"]'); await pg.waitForSelector('#gal .ph'); await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vact');\n  o.vw = ",
        "  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.pv); await pg.click('.pcard[data-pid=\"a1\"]'); await pg.waitForSelector('#gal .ph'); await pg.click('#gal .ph >> nth=0'); await pg.waitForSelector('#viewer .vact');\n  o.vw = ")
g = sub(g, "  await pg.goto(P14); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid=\"a1\"]'); await pg.waitForSelector('.chatrow');\n  const PATHS = ",
        "  await pg.goto(P14 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.pv); await pg.click('.pcard[data-pid=\"a1\"]'); await pg.waitForSelector('.chatrow');\n  const PATHS = ")
g = sub(g, "  await RUN15('p17 sideways ' + k, { __img17: true }, [], async (pg, o, c) => {\n    await c.route('https://img17.test/**', IMG17);\n    await pg.goto(P17); await pg.waitForSelector('#home .pcard');",
        "  await RUN15('p17 sideways ' + k, { __img17: true }, [], async (pg, o, c) => {\n    await c.route('https://img17.test/**', IMG17);\n    await pg.goto(P17 + '?wide=1'); await pg.waitForSelector('#home .pcard'); await WAITF(pg, () => !!window.Perch.state.pv, null, 4000);   /* perch 19: Theo, who sees all five actions */\n   ")
g = sub(g, "o.look[0] === '1 \"Soon\" 12px 1', 'perch 14 (6): no Soon control is hidden (Checklists on Home, Checklists and Showcase in the menu, Text, Send, Report and Estimate on a client); none is faded and the tag reads \"Soon\" at 12px (perch 18: the six-size type scale)'",
        "o.look[0] === '1 \"Preview\" 12px 1', 'perch 14 (6), perch 19 (6): for Theo and Joan no Preview control is hidden (Checklists on Home, Checklists and Showcase in the menu, Text, Send, Report and Estimate on a client); none is faded and the tag reads \"Preview\" at 12px'")

GATE19 = r"""
/* ==================================================================================================================
   perch 19: chat that reaches people, and a Today that tells the truth. Made-up data only. Each check below is new and
   is red on perch 18 for the reason its line names; each runs at a phone (390x844), an iPad (1194x834, touch), a
   computer (1720x1000) and an ultrawide (3440x1440) unless the item is about one kind of screen only */
const P19 = pathToFileURL(file).href;
const RUN19 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p19 ' + key); await T('perch 19: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 19: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const PHONE19 = { vp: { width: 390, height: 844 }, touch: true };
const SIZES19 = [['390x844', PHONE19], ['iPad 1194x834', IPAD17], ['1720x1000', { vp: DESK }], ['3440x1440', { vp: WIDE }]];
const ROWS19 = 'Home|Clients|Messages|Recents|Map|To OK|Past jobs|Back to the Cardinal app|Sign out';
const REP19 = 'rep@cardinal.test';
/* this device read c3's notes last (in 2100) and nothing else (it keeps track since 2000): a1's note from the crew is new */
const SEEN19 = () => { try { const k = 'perch.chatseen.rep@cardinal.test'; if (localStorage.getItem(k) == null) localStorage.setItem(k, JSON.stringify({ _base: 946684800000, c3: 4102444800000 })); } catch (e) {} };
const TXT19 = (pg, sel) => EV15(pg, s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const LS19 = (pg, k) => EV15(pg, k => { try { return localStorage.getItem(k); } catch (e) { return 'unreadable'; } }, k);
const VAL19 = (pg) => EV15(pg, () => { const t = document.getElementById('chatmsg'); return t ? t.value : null; });
const READY19 = (pg) => WAITF(pg, () => !!window.Perch && !!window.Perch.state && window.Perch.state.clients.length > 0 && !!document.querySelector('#app main'), null, 8000);
const NAV19 = async (pg, where) => {
  if ((await EV15(pg, () => document.body.classList.contains('has-side'))) === true) return CLK15(pg, '#side [data-go="' + where + '"]');
  if (!(await CLK15(pg, '#menuBtn'))) await CLK15(pg, '[data-menu]');
  await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
  const k = await CLK15(pg, '#drawer [data-go="' + where + '"]'); if (!k) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); } return k; };
const OPEN19 = async (pg, pid, q) => { await pg.goto(P19 + '?' + (q ? q + '&' : '') + 'p=' + pid); await READY19(pg); return WAITF(pg, (id) => window.Perch.state.pid === id && !!document.querySelector('#cbar, .dhead'), pid, 6000); };
const CHATOPEN19 = async (pg) => { if ((await EV15(pg, () => !document.getElementById('chatlist') && !!document.querySelector('.chatrow'))) === true) await CLK15(pg, '.chatrow');
  return WAITF(pg, () => { const l = document.getElementById('chatlist'); return !!l && (l.querySelectorAll('.cmsg').length > 0 || !!l.querySelector('.cwarn, .lfail') || /not switched on/.test(l.innerText)); }, null, 5000); };
/* the floors on a screen: every text 4.5:1 on its background (and every Preview tag), every tap 44px, no text under 11px */
/* need: a selector that is only there when the screen being swept is the perch 19 one (else the sweep proves nothing) */
const SW19 = async (pg, o, name, scope, taps, need) => { const c = await EV15(pg, CONTRAST, scope), f = await EV15(pg, FLOOR, scope), t = taps ? await EV15(pg, FLOOR, taps) : f;
  const there = need ? (await EV15(pg, s => !!document.querySelector(s), need)) === true : true;
  (o.sw = o.sw || []).push({ name, there, n: (c && c.n) || 0, low: c && c.low ? c.low.slice(0, 4) : ['not read'], soonBad: c && c.soonBad ? c.soonBad.slice(0, 4) : ['not read'], soon: c && c.soon ? c.soon.length : 0, bad: t && t.bad ? t.bad.slice(0, 6) : ['not read'], tiny: f && f.tiny ? f.tiny.slice(0, 6) : ['not read'] }); };
const SWOK19 = (o) => !!o.sw && o.sw.length > 0 && o.sw.every(s => s.there && s.n > 0 && !s.low.length && !s.soonBad.length && !s.bad.length && !s.tiny.length);
const IDS19 = (a) => (a || []).map(s => String(s).split(' | ')[0]).join('|');
/* the phone's Home: the switch, each section's cards ("id | line"), what is kept on the device */
const TODAY19 = () => { const h = document.getElementById('home'); if (!h) return null; const sec = {}; let cur = '';
  [...h.children].forEach(e => { if (e.classList.contains('hsec')) { cur = ((e.querySelector('h2') || {}).textContent || '').trim(); sec[cur] = []; return; } if (!cur) return;
    if (e.matches('.card.client')) sec[cur].push(e.getAttribute('data-card') + ' | ' + ((e.querySelector('.meta') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    else if (e.matches('.tnone')) sec[cur].push('none: ' + e.textContent.trim());
    else if (e.matches('.lfail')) sec[cur].push('fail: ' + e.innerText.replace(/\s+/g, ' ').trim());
    else if (e.id === 'tphotos') sec[cur].push('photos: ' + e.innerText.replace(/\s+/g, ' ').trim().slice(0, 300)); });
  let hv = null; try { hv = localStorage.getItem('perch.homeview'); } catch (e) {}
  return { seg: [...h.querySelectorAll('[data-hview]')].map(b => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|'), keys: Object.keys(sec).join('|'), sec, hv, reel: !!document.getElementById('reelbox') }; };
/* the computer's Home: the Today block, where it sits, its rows */
const HTODAY19 = () => { const t = document.querySelector('#home .htoday'), j = [...document.querySelectorAll('#home .hblock')].find(s => s.getAttribute('aria-label') === 'Jump back in');
  return { has: !!t, head: t ? ((t.querySelector('h2') || {}).textContent || '').trim() : '', rows: t ? [...t.querySelectorAll('.trow')].map(r => r.getAttribute('data-pid') + ' | ' + ((r.querySelector('small') || {}).textContent || '').trim()) : [],
    none: t ? ((t.querySelector('.tnone') || {}).textContent || '').trim() : '', fail: t ? ((t.querySelector('.lfail') || {}).innerText || '').replace(/\s+/g, ' ').trim() : '', first: !!(t && t.previousElementSibling && t.previousElementSibling.classList.contains('dsub')),
    above: !!(t && j && t.getBoundingClientRect().bottom <= j.getBoundingClientRect().top + 1), mid: !!(t && t.closest('main.wrap')) }; };
/* Clients' Today at a computer: each section's cards */
const CTODAY19 = () => { const box = document.querySelector('#rows .dcards') || document.getElementById('rows'); if (!box) return null; const out = {}; let cur = '';
  [...box.children].forEach(e => { if (e.matches('p.sec')) { cur = e.textContent.trim(); out[cur] = []; return; } if (cur && e.matches('.card.client')) out[cur].push(e.getAttribute('data-card') + ' | ' + ((e.querySelector('.meta') || {}).textContent || '').replace(/\s+/g, ' ').trim()); });
  return out; };
const CARDS19 = (sel) => [...document.querySelectorAll(sel)].map(c => ({ id: c.getAttribute('data-card') || c.getAttribute('data-pid') || '', nnew: [...c.querySelectorAll('.nnew:not([hidden])')].map(x => x.textContent.trim()).join(','), pill: [...c.querySelectorAll('.pill')].map(x => x.textContent.trim()).filter(t => /missing/.test(t)).join(',') }));
const MSGS19 = () => ({ h1: ((document.querySelector('#app h1') || {}).textContent || '').trim(), rows: [...document.querySelectorAll('#msgs .msgrow')].map(r => ({ pid: r.getAttribute('data-chatpid'), t: r.innerText.replace(/\s+/g, ' ').trim(), n: [...r.querySelectorAll('.nnew:not([hidden])')].map(x => x.textContent.trim()).join(',') })) });
/* unread first (a1, older), then the newest (c3); each with the last note's first line and who wrote it */
const MSGOK19 = (m) => !!m && m.h1 === 'Messages' && m.rows.length === 2 && m.rows[0].pid === 'a1' && m.rows[0].n === '1 new' && /Robin Sample: See this one/.test(m.rows[0].t) && m.rows[1].pid === 'c3' && m.rows[1].n === '' && /Casey Testcrew: Gutter guards are in/.test(m.rows[1].t) && !/Second line/.test(m.rows[1].t);
const PVTAGS19 = (scope) => { const r = document.querySelector(scope); if (!r) return null; return [...r.querySelectorAll('.soon')].map(e => e.textContent.trim() + ' ' + getComputedStyle(e, '::after').content); };
/* Call (and on a phone the bar's Call): a tap shows the number; is it still armed at 2 s, and back to Call after 4.3 s? */
const CALL19 = async () => { const g = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  const lbl = () => { const b = g('call'), l = b && b.querySelector('.lbl'); return l ? l.textContent.trim() : null; }, arm = id => !!(g(id) && g(id).dataset.armed);
  if (!g('call')) return null; g('call').click(); const cb = !!g('callBar'); if (cb) g('callBar').click();
  const r = { t0: lbl(), a0: arm('call'), b0: cb ? arm('callBar') : null }; await wait(2000); r.t2 = lbl(); r.a2 = arm('call'); await wait(2300); r.t4 = lbl(); r.a4 = arm('call'); r.b4 = cb ? arm('callBar') : null; return r; };
const ACTS19 = () => ({ open: [...document.querySelectorAll('#chatlist .cmsg.open')].map(e => e.getAttribute('data-mid')).join(','), b: [...document.querySelectorAll('#chatlist .cmsg.open .cacts button')].map(b => b.textContent.trim()).join('|') });
const FOOT19 = () => { const f = document.getElementById('chatfoot'), t = document.querySelector('.tabbar'); if (!f || !t) return null; const a = f.getBoundingClientRect(), b = t.getBoundingClientRect(); return { fb: Math.round(a.bottom), tt: Math.round(b.top), ft: Math.round(a.top), ih: innerHeight }; };

/* ---- (4, 5, 6, 7, 8, 9, 10) a rep's tour: Today, Nearby, the menu, Messages, Clients, a chat, Recents, three client pages */
for (const [sz, o19] of SIZES19) {
  const touch = !!o19.touch, key = 'p19 tour ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true, __trades19: true, __staff: true, __chatC3: true }, [SEEN19], async (pg, o) => {
    await pg.goto(P19); o.ready = await READY19(pg);
    await WAITF(pg, () => !!document.querySelector('.nnew:not([hidden]), #side .mrow[data-go="messages"] .n'), null, 2500);   /* the first read of the team notes */
    if (touch) {
      o.today = await EV15(pg, TODAY19);
      await SW19(pg, o, 'Today', '#home', null, '#home [data-hview]');
      o.tabs = await EV15(pg, () => [...document.querySelectorAll('.tabbar .tab')].map(t => t.textContent.trim() + (t.getAttribute('aria-current') === 'page' ? '*' : '')).join('|'));
      o.nearClick = await CLK15(pg, '[data-hview="nearby"]'); await WAITF(pg, () => !!document.getElementById('reelbox'), null, 2500);
      o.hv1 = await LS19(pg, 'perch.homeview');
      await pg.reload(); await READY19(pg); await WAITF(pg, () => !!document.getElementById('reelbox'), null, 3000);
      o.near = await EV15(pg, TODAY19);
      o.chips = await EV15(pg, () => [...document.querySelectorAll('#home [data-hsort]')].map(b => b.textContent.trim()).join('|'));
      o.pills =await WAITF(pg, () => /^1 new$/.test(((document.querySelector('.pcard[data-pid="a1"] .nnew:not([hidden])') || {}).textContent || '')), null, 4000);
      await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
      o.menu = await EV15(pg, () => ({ rows: [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'), n: ((document.querySelector('#drawer .mrow[data-go="messages"] .n') || {}).textContent || ''), soon: document.querySelectorAll('#drawer .soon, #drawer [data-soon]').length }));
      o.toMsgs = await CLK15(pg, '#drawer [data-go="messages"]'); if (!o.toMsgs) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    } else {
      o.dt = await EV15(pg, HTODAY19);
      await SW19(pg, o, 'the Today block', '#home .htoday', null, '#home .htoday');
      const sideN = await WAITF(pg, () => ((document.querySelector('#side .mrow[data-go="messages"] .n') || {}).textContent || '') === '1', null, 3000);
      o.menu = await EV15(pg, () => ({ rows: [...document.querySelectorAll('#side .mrow')].map(r => r.textContent.replace(/\d+$/, '').trim()).join('|'), n: ((document.querySelector('#side .mrow[data-go="messages"] .n') || {}).textContent || ''), soon: document.querySelectorAll('#side .soon, #side [data-soon]').length }));
      o.homePills = await EV15(pg, () => [...document.querySelectorAll('#home .nnew:not([hidden])')].map(e => e.getAttribute('data-nnew') + ':' + e.textContent.trim()));
      o.pills = sideN && Array.isArray(o.homePills) && o.homePills.length > 0 && o.homePills.every(x => x === 'a1:1 new');   /* a1 can sit in Jump back in and in Clients */
      o.toMsgs = await CLK15(pg, '#side [data-go="messages"]');
    }
    await WAITF(pg, () => document.querySelectorAll('#msgs .msgrow').length > 1, null, 4000);
    o.msgs = await EV15(pg, MSGS19);
    o.mrow = await EV15(pg, () => [...document.querySelectorAll('#msgs .msgrow')].map(r => { const s = r.querySelector('.mm small'); return s ? { w: Math.round(s.getBoundingClientRect().width), cut: s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1, t: s.textContent } : null; }));
    await SW19(pg, o, 'Messages', '#app main', null, '#msgs .msgrow');
    const LSEL = touch ? '#app .card.client' : '.ctable tr[data-pid]';
    o.toList = await NAV19(pg, 'list'); await WAITF(pg, (s) => document.querySelectorAll(s).length > 5, LSEL, 4000);
    o.list = await EV15(pg, CARDS19, LSEL);
    await NAV19(pg, 'messages'); await WAITF(pg, () => !!document.querySelector('#msgs [data-chatpid="a1"]'), null, 4000);
    o.toChat = await CLK15(pg, '#msgs [data-chatpid="a1"]');
    o.chatOpen = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length > 0, null, 5000); await pg.waitForTimeout(400);
    await NAV19(pg, 'messages'); await WAITF(pg, () => document.querySelectorAll('#msgs .msgrow').length > 1, null, 4000); await pg.waitForTimeout(200);
    o.msgs2 = await EV15(pg, MSGS19);
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.n2 = await EV15(pg, () => { const r = document.querySelector('#drawer .mrow[data-go="messages"], #side .mrow[data-go="messages"]'); return r ? ((r.querySelector('.n') || {}).textContent || '') : null; });
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.toRec = await NAV19(pg, 'recents'); await WAITF(pg, () => !!document.querySelector('#rec .ph'), null, 4000);
    o.rec = await EV15(pg, () => ((document.querySelector('#app h1') || {}).textContent || '').trim());
    await CLK15(pg, '#rec .ph'); await WAITF(pg, () => !!document.querySelector('#viewer'), null, 3000);
    o.vword = await TXT19(pg, '#viewer .vword'); await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250);
    const SHOT19 = () => ({ clbar: !!document.querySelector('.clbar'), facts: ((document.querySelector('.facts') || {}).innerText || '').replace(/\s+/g, ' '), tabs: ((document.querySelector('.dtabs') || {}).innerText || '').replace(/\s+/g, ' '), shot: !!document.querySelector('[data-gmode="shot"], [data-go="shots"]') });
    o.b2open = await OPEN19(pg, 'b2'); await pg.waitForTimeout(300); o.b2 = await EV15(pg, SHOT19);
    if (touch) { o.jb = await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 2500); o.b2job = await TXT19(pg, '#pick'); if (!(await CLK15(pg, '#jobClose'))) await pg.keyboard.press('Escape').catch(() => {}); }
    o.c3open = await OPEN19(pg, 'c3'); await pg.waitForTimeout(300); o.c3 = await EV15(pg, SHOT19);
    o.a1open = await OPEN19(pg, 'a1'); await pg.waitForTimeout(1000);
    o.soonA1 = await EV15(pg, () => document.querySelectorAll('.soon, [data-soon]').length);
    o.call = await EV15(pg, CALL19);
    await CLK15(pg, '#gal .ph'); await WAITF(pg, () => !!document.querySelector('#viewer .vact'), null, 3000);
    o.soonV = await EV15(pg, () => ({ n: document.querySelectorAll('#viewer .soon, #viewer [data-soon]').length, acts: [...document.querySelectorAll('#viewer .vact')].map(b => b.textContent.trim()).join('|') }));
  }, o19);
  { const o = LD[key] || {}, t = o.today || {}, s = t.sec || {}, ap = s['Appointments today'] || [], cr = s['Crew on site'] || [], ph = (s['Today’s photos'] || []).join(' '), L = Array.isArray(o.list) ? o.list : [], P = id => L.find(x => x.id === id) || {};
    if (touch) {
      ok(t.seg === 'Today*|Nearby' && t.hv === null && t.keys === 'Appointments today|Crew on site|Today’s photos' && IDS19(ap) === 'b2|f6' && /9:00 AM/.test(ap[0] || '') && /1:30 PM/.test(ap[1] || '') && IDS19(cr) === 'c3' && /1 photo today/.test(cr[0] || '') && /Test Cedar/.test(ph) && !/Test Spruce/.test(ph),
        'perch 19 (5, 7) at ' + sz + ": Home opens on Today (Today | Nearby; nothing kept on the device until a switch): the rep's own appointments by time (not another person's on a1); Crew on site only c3 (a camera photo today on a Scheduled job; not s9 whose last is 3 days old, not d4 Invoiced, not f6 with a library photo) with today's count; Today's photos only today's", t);
      ok(o.nearClick && o.hv1 === 'nearby' && !!o.near && o.near.seg === 'Today|Nearby*' && o.near.reel, 'perch 19 (7) at ' + sz + ': Nearby is the Home with the client cards, and once switched this device keeps it (a reload opens on Nearby)', { click: o.nearClick, kept: o.hv1, after: o.near && o.near.seg, reel: o.near && o.near.reel });
      ok(o.chips === 'Closest|Recent', 'perch 19 (7, after the review) at ' + sz + ': on Nearby the cards\' chips are Closest and Recent; no second Today (Today is the switch above)', o.chips);
      ok(o.tabs === 'Home*|Map|To OK|Menu' && !!o.near && o.near.keys === 'Clients|Recents' && (o.menu || {}).rows === ROWS19 && o.rec === 'Recents' && o.vword === '· Recents', 'perch 19 (9) at ' + sz + ': the first tab is Home; the photo feed is Recents on Home, in the menu, on its own page and in the viewer (no Clients tab, no Photos or Updates)', { tabs: o.tabs, near: o.near && o.near.keys, menu: o.menu && o.menu.rows, rec: o.rec, vword: o.vword });
    } else {
      const d = o.dt || {};
      ok(d.has && d.head === 'Today' && (d.rows || []).join(' / ') === 'b2 | 9:00 AM · Appointment / f6 | 1:30 PM · Appointment' && d.first && d.above && d.mid, 'perch 19 (5, 7) at ' + sz + ": the computer's Home has a Today block at the top of the middle column, above Jump back in, with this rep's own appointments by time (not another person's)", d);
      ok((o.menu || {}).rows === ROWS19 && o.rec === 'Recents' && o.vword === '· Recents', 'perch 19 (9) at ' + sz + ": the side panel's photo feed row is Recents (not Photos); its page and the viewer say Recents", { side: o.menu && o.menu.rows, rec: o.rec, vword: o.vword });
    }
    ok(o.pills && (o.menu || {}).n === '1' && MSGOK19(o.msgs) && P('a1').nnew === '1 new' && L.length > 5 && L.filter(x => x.id !== 'a1').every(x => !x.nnew) && o.chatOpen && !!o.msgs2 && Array.isArray(o.msgs2.rows) && o.msgs2.rows.length === 2 && o.msgs2.rows.every(r => !r.n) && o.n2 === '',
      'perch 19 (4) at ' + sz + ': a note from someone else that this device has not read shows "1 new" on that client (' + (touch ? 'its card on Home and in Clients' : 'its row on Home and in the Clients table') + ') and a 1 on Messages; Messages lists the clients with notes, unread first, each with its last note\'s first line and who; opening that chat clears it', { pills: o.pills, homePills: o.homePills, menuN: o.menu && o.menu.n, msgs: o.msgs, list: L.filter(x => x.nnew).map(x => x.id + ' ' + x.nnew), after: o.msgs2, n2: o.n2 });
    ok(Array.isArray(o.mrow) && o.mrow.length === 2 && o.mrow.every(x => !!x && x.w >= 200 && !x.cut), 'perch 19 (4, after the review) at ' + sz + ': on Messages each row\'s last line ("who: first line") has the width of the row under the name (the time sits on the name line) and shows in full', o.mrow);
    const b2 = o.b2 || {}, c3 = o.c3 || {};
    ok(L.length > 5 && ['a1', 'b2', 'f6', 'e5'].every(id => !P(id).pill) && !!P('c3').pill && o.b2open && !b2.clbar && !/Shot list/.test(b2.facts || '') && !/By shot/.test(b2.tabs || '') && !b2.shot && (touch ? /The shot list starts when the job is scheduled\./.test(o.b2job || '') && !/Shot list\s*\d+ of/.test(o.b2job || '') && !!c3.clbar : /Shot list/.test(c3.facts || '')),
      'perch 19 (8) at ' + sz + ': a lead, an estimate, a job sold and not scheduled and a lost job (each with a trade) never show missing shots: no pill, no shot bar or By shot' + (touch ? ', and Job details says the list starts when the job is scheduled' : '') + '; a scheduled job keeps its shot list', { pills: L.map(x => x.id + ':' + (x.pill || '-')), b2, job: o.b2job, c3 });
    ok(o.a1open && (o.menu || {}).soon === 0 && o.soonA1 === 0 && !!o.soonV && o.soonV.n === 0, 'perch 19 (6) at ' + sz + ': a rep sees no control for a feature not built yet (menu, client page, photo viewer)', { menu: o.menu && o.menu.soon, client: o.soonA1, viewer: o.soonV });
    const k = o.call || {};
    ok(k.t0 === '(937) 555-0101' && k.a0 && k.t2 === k.t0 && k.a2 && k.t4 === 'Call' && !k.a4 && (k.b0 === null || (k.b0 === true && k.b4 === false)), 'perch 19 (2) at ' + sz + ': Call\'s "tap again" state (the number shown) still holds at 2 s and goes back to Call after 4 s, so a later tap never dials by surprise' + (touch ? " (the bar's Call too)" : ''), k);
    ok(SWOK19(o), 'perch 19 (10) at ' + sz + ': ' + (touch ? 'Today' : 'the Today block') + ' and Messages: every text 4.5:1 or more on its background, every tap 44px or more, no text under 11px', o.sw);
  }
}

/* ---- (5, 6, 10) Theo: everyone's appointments, the crew truly on site; the controls not built yet, marked Preview */
for (const [sz, o19] of SIZES19) {
  const touch = !!o19.touch, key = 'p19 theo ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true }, [], async (pg, o) => {
    await pg.goto(P19 + '?wide=1'); o.ready = await READY19(pg); o.pv = await WAITF(pg, () => !!window.Perch.state.pv, null, 4000); await pg.waitForTimeout(300);
    if (touch) o.today = await EV15(pg, TODAY19);
    else { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('[data-sort="today"]'), null, 4000); await CLK15(pg, '[data-sort="today"]'); await WAITF(pg, () => /Crew on site/.test(((document.getElementById('rows') || {}).innerText || '')), null, 4000); o.today = { sec: await EV15(pg, CTODAY19) }; }
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.menu = await EV15(pg, PVTAGS19, touch ? '#drawer' : '#side');
    await SW19(pg, o, 'the menu with Preview rows', touch ? '#drawer' : '#side', touch ? '#drawer .soon' : '#side .soon');
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.a1open = await OPEN19(pg, 'a1', 'wide=1'); await WAITF(pg, () => !!window.Perch.state.pv, null, 4000); await pg.waitForTimeout(500);
    o.client = await EV15(pg, PVTAGS19, '#app');
    await SW19(pg, o, 'a client page with Preview controls', '#app', '#app .soon');
  }, o19);
  { const o = LD[key] || {}, s = (o.today || {}).sec || {}, ap = s[touch ? 'Appointments today' : 'Appointments today · 3'] || [], cr = s[touch ? 'Crew on site' : 'Crew on site · 1'] || [], m = o.menu || [], c = o.client || [], pvAll = a => Array.isArray(a) && a.length > 0 && a.every(x => / "Preview"$/.test(x));
    ok(IDS19(ap) === 'b2|a1|f6' && IDS19(cr) === 'c3' && /1 photo today/.test(cr[0] || ''), 'perch 19 (5) at ' + sz + ': for Theo, ' + (touch ? "Home's Today" : "Clients' Today") + " lists everyone's appointments by time, and Crew on site only c3 (a camera photo today on a Scheduled job; not s9, not d4, not f6) with today's photo count", s);
    ok(o.pv && pvAll(m) && m.some(x => /^Checklists/.test(x)) && m.some(x => /^Showcase/.test(x)) && pvAll(c) && c.length >= 2 && SWOK19(o) && o.sw.every(x => x.soon > 0), 'perch 19 (6, 10) at ' + sz + ': Theo (the database\'s admin check) sees the controls not built yet, each tagged "Preview" (4.5:1 or more, taps 44px or more): Checklists and Showcase in the menu, and on a client page', { pv: o.pv, menu: m, client: c, sw: o.sw });
  }
}

/* ---- (5, 6, 7) the crew: no appointment of their own, no Preview control */
for (const [sz, o19] of [SIZES19[0], SIZES19[3]]) {
  const touch = !!o19.touch, key = 'p19 crew ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true }, [], async (pg, o) => {
    await pg.goto(P19 + '?crew=1'); o.ready = await READY19(pg); await pg.waitForTimeout(1200);
    o.today = await EV15(pg, touch ? TODAY19 : HTODAY19);
    o.soonHome = await EV15(pg, () => document.querySelectorAll('.soon, [data-soon]').length);
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.menuOpen = await EV15(pg, () => !!document.querySelector('#drawer .mrow, #side .mrow'));
    o.soonMenu = await EV15(pg, () => document.querySelectorAll('#drawer .soon, #drawer [data-soon], #side .soon, #side [data-soon]').length);
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.a1open = await OPEN19(pg, 'a1', 'crew=1'); await pg.waitForTimeout(1000);
    o.soonClient = await EV15(pg, () => document.querySelectorAll('.soon, [data-soon]').length);
  }, o19);
  { const o = LD[key] || {}, t = o.today || {};
    ok(touch ? ((t.sec || {})['Appointments today'] || []).join(' / ') === 'none: Nothing booked today.' : (t.has && !(t.rows || []).length && t.none === 'Nothing booked today.'), 'perch 19 (5, 7) at ' + sz + ': someone with no appointment of their own today (the crew) sees "Nothing booked today." on Home (never another person\'s)', t);
    ok(o.menuOpen && o.a1open && o.soonHome === 0 && o.soonMenu === 0 && o.soonClient === 0, 'perch 19 (6) at ' + sz + ': the crew sees no control for a feature not built yet (Home, menu, client page)', { home: o.soonHome, menu: o.soonMenu, client: o.soonClient });
  }
}

/* ---- (1, 2, 10) the chat: times like a phone's, the box at the bottom, Copy and Remove with Undo, the draft kept */
for (const [sz, o19] of SIZES19) {
  const touch = !!o19.touch, phone = sz === '390x844', key = 'p19 chat ' + sz;
  await RUN19(key, Object.assign({ __msgs19: true, __staff: true, PERCH_CHAT_RT: 1 }, phone ? {} : { PERCH_UNDO_MS: 1200 }), [], async (pg, o, c) => {
    try { await c.grantPermissions(['clipboard-read', 'clipboard-write']); } catch (e) {}
    await pg.clock.setFixedTime(new Date(2026, 11, 10, 16, 0));   /* Thursday 10 Dec 2026, 4 PM, this device's time */
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg);
    await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 4, null, 3000);
    o.times = await EV15(pg, () => ({ t: [...document.querySelectorAll('#chatlist .cmsg .mh span')].map(e => e.textContent.trim()), d: [...document.querySelectorAll('#chatlist .cday')].map(e => e.textContent.trim()) }));
    if (touch) { await EV15(pg, () => window.scrollTo(0, 0)); await pg.waitForTimeout(150); o.foot = await EV15(pg, FOOT19); }
    await CLK15(pg, '#chatlist .cmsg[data-mid="k3"]'); o.acts3 = await EV15(pg, ACTS19);
    await CLK15(pg, '#chatlist .cmsg[data-mid="k4"]'); o.acts4 = await EV15(pg, ACTS19);
    await SW19(pg, o, 'the chat with a note open', '#chatlist', '#chatlist .cacts', '#chatlist .cmsg.open .cacts');
    o.copy = await CLK15(pg, '#chatlist [data-ccopy="k4"]'); o.toast = await WAITF(pg, () => ((document.getElementById('toast') || {}).textContent || '') === 'Copied.', null, 2500);
    o.clip = await EV15(pg, () => Promise.race([navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText().catch(() => null) : null, new Promise(r => setTimeout(() => r('no answer'), 800))]));
    await CLK15(pg, '#chatlist .cmsg[data-mid="k4"]'); o.rm1 = await CLK15(pg, '#chatlist [data-crm="k4"]');
    o.gone = await TXT19(pg, '#chatlist .cgone');
    await SW19(pg, o, 'a note removed, with Undo', '#chatlist .cgone', null, '#chatlist .cgone [data-cundo]');
    o.undo = await CLK15(pg, '#chatlist [data-cundo]');
    o.back = await WAITF(pg, () => !!document.querySelector('#chatlist .cmsg[data-mid="k4"]'), null, 2000);
    await pg.waitForTimeout(phone ? 5500 : 1700); o.up0 = await EV15(pg, () => window.__calls.updates.length);
    await CLK15(pg, '#chatlist .cmsg[data-mid="k4"]'); o.rm2 = await CLK15(pg, '#chatlist [data-crm="k4"]');
    if (phone) { await pg.waitForTimeout(4300); o.upA = await EV15(pg, () => window.__calls.updates.length); }
    o.upB = await WAITF(pg, () => window.__calls.updates.length === 1, null, phone ? 2500 : 3000);
    o.ups = await EV15(pg, () => window.__calls.updates.map(u => ({ t: u.table, del: u.patch.deleted, f: u.filters })));
    /* the draft: another client, a failed read and its retry, a reload; then sign out */
    const toClient = async (id) => {
      if (touch) { await CLK15(pg, '.top [data-go="profile"]'); await WAITF(pg, () => !!document.querySelector('.chatrow'), null, 3000); await CLK15(pg, '[data-back]');
        await WAITF(pg, (i) => !!document.querySelector('#app .card.client[data-card="' + i + '"]'), id, 3000); await CLK15(pg, '#app .card.client[data-card="' + id + '"] .open');
        await WAITF(pg, () => !!document.querySelector('.chatrow'), null, 4000); await CLK15(pg, '.chatrow'); }
      else { await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, (i) => !!document.querySelector('.ctable button[data-pid="' + i + '"]'), id, 3000); await CLK15(pg, '.ctable button[data-pid="' + id + '"]'); }
      return WAITF(pg, (i) => !!window.Perch && window.Perch.state.pid === i && !!document.getElementById('chatmsg'), id, 4000); };
    o.typed = await pg.fill('#chatmsg', 'Draft for Alder').then(() => true, () => false);
    o.toC3 = await toClient('c3'); o.c3box = await VAL19(pg);
    await EV15(pg, () => { window.__fail = { chat: 1 }; });
    o.toA1 = await toClient('a1');
    o.warn = await WAITF(pg, () => !!document.querySelector('#chatlist .cwarn'), null, 2500); o.boxWarn = await VAL19(pg);
    o.healed = await WAITF(pg, () => !document.querySelector('#chatlist .cwarn') && document.querySelectorAll('#chatlist .cmsg').length >= 3, null, 5000); o.boxHealed = await VAL19(pg);
    o.stored = await LS19(pg, 'perch.drafts.' + REP19);
    await pg.reload(); await READY19(pg); await WAITF(pg, () => !!document.querySelector('#chatlist, .chatrow'), null, 6000); await CHATOPEN19(pg);
    o.boxReload = await VAL19(pg);
    o.out = await NAV19(pg, 'signout'); o.signin = await WAITF(pg, () => !!document.querySelector('#app .signin'), null, 6000);
    o.left = { d: await LS19(pg, 'perch.drafts.' + REP19), s: await LS19(pg, 'perch.chatsend.' + REP19) };
  }, o19);
  { const o = LD[key] || {}, tm = o.times || {}, a3 = o.acts3 || {}, a4 = o.acts4 || {}, ups = Array.isArray(o.ups) ? o.ups : [];
    ok((tm.t || []).join(' / ') === 'Nov 20 / Tue 9:05 AM / Yesterday 2:41 PM / 2:41 PM' && (tm.d || []).join(' / ') === 'Nov 20 / Tuesday / Yesterday / Today', 'perch 19 (2) at ' + sz + ': on Thu 10 Dec at 4 PM the chat says 2:41 PM, Yesterday 2:41 PM, Tue 9:05 AM, and Nov 20 for an older note, with a line for each day (Nov 20, Tuesday, Yesterday, Today)', tm);
    if (touch) { const f = o.foot || {}; ok(!!o.foot && Math.abs(f.fb - f.tt) <= 2 && f.ft > f.ih / 2, 'perch 19 (2) at ' + sz + ': the typing box sits at the bottom, just above the bottom bar, even when the chat is short', o.foot); }
    ok(a3.open === 'k3' && a3.b === 'Copy' && a4.open === 'k4' && a4.b === 'Copy|Remove' && o.toast && o.gone === 'Note removed Undo' && o.undo && o.back && o.up0 === 0 && (phone ? o.upA === 0 : true) && o.upB && ups.length === 1 && ups[0].del === true && JSON.stringify(ups[0].f) === '[["id","k4"]]',
      'perch 19 (2) at ' + sz + ": a tap on a note shows Copy (and Remove only on one's own); Copy copies; Remove shows \"Note removed\" with Undo; Undo keeps the note with nothing saved; with no Undo it is marked removed " + (phone ? 'after 5 seconds (not yet at 4.3)' : 'when the wait is over') + ', once', { acts3: a3, acts4: a4, toast: o.toast, clip: o.clip, gone: o.gone, undo: o.undo, back: o.back, up0: o.up0, upA: o.upA, ups });
    ok(o.typed && o.toC3 && o.c3box === '' && o.toA1 && o.warn && o.boxWarn === 'Draft for Alder' && o.healed && o.boxHealed === 'Draft for Alder' && /"a1":"Draft for Alder"/.test(o.stored || '') && o.boxReload === 'Draft for Alder' && o.signin && !!o.left && o.left.d === null && o.left.s === null,
      'perch 19 (1) at ' + sz + ': what is typed stays in the box, per client and on this device: across another client (whose box is empty), a failed read and its retry, and a reload; it goes at sign-out', { c3: o.c3box, warn: o.warn, boxWarn: o.boxWarn, healed: o.healed, boxHealed: o.boxHealed, stored: o.stored, reload: o.boxReload, signin: o.signin, left: o.left });
    ok(SWOK19(o), 'perch 19 (10) at ' + sz + ': the chat with a note open (Copy, Remove) and the Undo bar: every text 4.5:1 or more on its background, every tap 44px or more, no text under 11px', o.sw);
  }
}

/* ---- (1) a weak moment is not a missing table; a lost answer is never a second message */
for (const [sz, o19] of SIZES19) {
  const key = 'p19 weak ' + sz;
  await RUN19(key, { __pg002: 2, PERCH_CHAT_RT: 1 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg);
    o.first = await TXT19(pg, '#chatlist');
    o.box = await EV15(pg, () => { const f = document.getElementById('chatfoot'); return !!f && !f.hidden && !!document.getElementById('chatmsg'); });
    o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .cwarn, #chatlist .lfail'), null, 9000);
    await pg.addInitScript(() => { window.__noChat = true; });
    o.open2 = await OPEN19(pg, 'c3'); await CHATOPEN19(pg); await pg.waitForTimeout(2000);
    o.miss = await EV15(pg, () => { const l = document.getElementById('chatlist'), f = document.getElementById('chatfoot'); return { t: l ? l.innerText.replace(/\s+/g, ' ').trim() : null, warn: !!document.querySelector('#chatlist .cwarn, #chatlist .lfail'), foot: f ? f.hidden : null }; });
  }, o19);
  { const o = LD[key] || {}, m = o.miss || {};
    ok(/^Can’t reach chat\. Retrying…/.test(o.first || '') && !/not switched on/i.test(o.first || '') && o.box && o.back && m.t === 'Chat is not switched on yet.' && !m.warn && m.foot === true,
      'perch 19 (1) at ' + sz + ': the server busy for a moment (PGRST002, twice) is not "not switched on": the chat says "Can’t reach chat. Retrying…", keeps the box, and reads again by itself (sooner, then later) until it loads; only a table that is not there (42P01) says "Chat is not switched on yet." and is not retried', { first: o.first, box: o.box, back: o.back, missing: m });
  }
}
for (const [sz, o19] of SIZES19) {
  const key = 'p19 lost send ' + sz;
  await RUN19(key, { __sendLost: 1 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg);
    o.typed = await pg.fill('#chatmsg', 'Only once please').then(() => true, () => false);
    o.s1 = await CLK15(pg, '#chatgo');
    o.retry = await WAITF(pg, () => ((document.getElementById('chatgo') || {}).textContent || '') === 'Retry', null, 4000);
    o.f1 = await EV15(pg, () => ({ box: (document.getElementById('chatmsg') || {}).value, note: !!document.getElementById('chatnot') && !document.getElementById('chatnot').hidden }));
    o.s2 = await CLK15(pg, '#chatgo');
    o.sent = await WAITF(pg, () => (document.getElementById('chatmsg') || {}).value === '', null, 5000); await pg.waitForTimeout(600);
    o.f2 = await EV15(pg, () => ({ rows: window.__msgs.filter(m => m.body === 'Only once please').length, ids: window.__calls.inserts.filter(i => i.table === 'job_messages' && i.row.body === 'Only once please').map(i => i.row.id || ''), shown: [...document.querySelectorAll('#chatlist .cmsg .mtx')].filter(e => e.textContent === 'Only once please').length, go: (document.getElementById('chatgo') || {}).textContent }));
    /* one more lost answer, then sign out: the message waiting to be tried again and the draft go with the person */
    await EV15(pg, () => { window.__sendLost = 1; });
    await pg.fill('#chatmsg', 'Second message').catch(() => {}); await CLK15(pg, '#chatgo');
    await WAITF(pg, () => ((document.getElementById('chatgo') || {}).textContent || '') === 'Retry', null, 4000);
    o.cs = await LS19(pg, 'perch.chatsend.' + REP19);
    o.out = await NAV19(pg, 'signout'); o.signin = await WAITF(pg, () => !!document.querySelector('#app .signin'), null, 6000);
    o.left = { d: await LS19(pg, 'perch.drafts.' + REP19), s: await LS19(pg, 'perch.chatsend.' + REP19) };
  }, o19);
  { const o = LD[key] || {}, f1 = o.f1 || {}, f2 = o.f2 || {}, ids = Array.isArray(f2.ids) ? f2.ids : [];
    ok(o.retry && f1.box === 'Only once please' && f1.note && o.sent && f2.rows === 1 && ids.length === 2 && !!ids[0] && ids[0] === ids[1] && f2.shown === 1 && f2.go === 'Send' && /"a1"/.test(o.cs || '') && o.signin && !!o.left && o.left.d === null && o.left.s === null,
      'perch 19 (1) at ' + sz + ': a send whose answer is lost keeps the words in the box and says Retry; Retry sends the same message (its own id), so the chat holds it once; a message waiting to be tried again and the drafts go at sign-out', { f1, sent: o.sent, f2, waiting: o.cs, left: o.left });
  }
}

/* ---- (3) the chat page's camera: straight to the camera, into this client, posted into the chat (a phone and an iPad;
   a computer has no camera, settled) */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) {
  const key = 'p19 chat camera ' + sz;
  await RUN19(key, {}, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(300);
    const fcP = pg.waitForEvent('filechooser', { timeout: 2500 }).catch(() => null);
    o.shoot = await EV15(pg, () => { const b = document.getElementById('shoot'); if (!b) return false; b.click(); return true; });
    const fc = await fcP; o.chooser = fc ? await Promise.resolve(fc.element()).then(e => e.getAttribute('id'), () => '?') : null;
    await pg.waitForTimeout(300); o.pick = await EV15(pg, () => !!document.getElementById('pick'));
    o.set = fc ? await fc.setFiles(JPF(3, 'chat19.jpg')).then(() => true, () => false) : await pg.setInputFiles('#camIn', JPF(3, 'chat19.jpg')).then(() => true, () => false);
    o.posted = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'job_messages' && i.row.photo_id), null, 12000);
    o.rows = await EV15(pg, () => window.__calls.inserts.filter(i => i.table === 'job_messages' || i.table === 'project_photos').map(i => ({ t: i.table, pid: i.row.project_id, body: i.row.body || '', ph: i.row.photo_id || '' })));
    o.shown = await WAITF(pg, () => !!document.querySelector('#chatlist .cmsg .mph img'), null, 4000);
    o.view = await EV15(pg, () => window.Perch.state.view);
  }, o19);
  { const o = LD[key] || {}, r = Array.isArray(o.rows) ? o.rows : [], jm = r.filter(x => x.t === 'job_messages'), pp = r.filter(x => x.t === 'project_photos');
    ok(o.shoot && o.chooser === 'camIn' && o.pick === false && o.set && o.posted && pp.length === 1 && pp[0].pid === 'a1' && jm.length === 1 && jm[0].pid === 'a1' && jm[0].body === 'Photo' && /^n\d+$/.test(jm[0].ph) && o.shown && o.view === 'chat',
      'perch 19 (3) at ' + sz + ": the camera on a client's chat page opens the camera at once (no chooser), saves the photo to that client through the photo queue and posts it into the chat with the saved photo's id", o);
  }
}

/* ---- (4) one light read of the team notes on a timer, none while Perch is hidden */
for (const [sz, o19] of SIZES19) {
const key = 'p19 feed poll ' + sz;
await RUN19(key, { PERCH_FEED_MS: 400 }, [], async (pg, o) => {
  await pg.goto(P19); o.ready = await READY19(pg); await pg.waitForTimeout(1200);
  const N = () => EV15(pg, () => window.__calls.selects.filter(s => s.table === 'job_messages').length);
  o.c0 = await N(); await pg.waitForTimeout(2000); o.c1 = await N();
  await EV15(pg, () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForTimeout(500); o.c2a = await N(); await pg.waitForTimeout(2000); o.c2 = await N();
  await EV15(pg, () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForTimeout(2000); o.c3 = await N();
}, o19);
{ const o = LD[key] || {};
  ok(o.ready && o.c1 - o.c0 >= 3 && o.c2 === o.c2a && o.c3 - o.c2 >= 2, 'perch 19 (4) at ' + sz + ': the team notes are read by one light query on a timer (every 30 s; 0.4 s here) only while Perch is on screen: none while it is hidden, again once it is back', o); }
}

/* ==================================================================================================================
   perch 19, after the review: each check below is red on the build the review read (and on perch 18) for the reason
   its line names. Made-up data only */
const TOASTLOG19 = () => { window.__toastLog = []; const rec = () => { const t = document.getElementById('toast'); if (t && !t.hidden) { const s = t.textContent, L = window.__toastLog; if (L[L.length - 1] !== s) L.push(s); } };
  new MutationObserver(rec).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] }); };
const DESK1440 = { vp: { width: 1440, height: 900 } };

/* ---- (3) a chat photo's note that meets a 503 is sent again (one note); one the database refuses is said once */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) for (const how of ['503', 'refused']) {
  const key = 'p19 chat camera ' + how + ' ' + sz;
  await RUN19(key, how === '503' ? { __chat503: 1, PERCH_Q_SCALE: 0.25 } : { __chatRefuse: true }, [TOASTLOG19], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(300);
    const fcP = pg.waitForEvent('filechooser', { timeout: 2500 }).catch(() => null);
    o.shoot = await EV15(pg, () => { const b = document.getElementById('shoot'); if (!b) return false; b.click(); return true; });
    const fc = await fcP; o.set = fc ? await fc.setFiles(JPF(3, 'chat19b.jpg')).then(() => true, () => false) : false;
    o.saved = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos' && i.row.project_id === 'a1'), null, 12000);
    o.done = how === '503' ? await WAITF(pg, () => window.__msgs.some(m => m.project_id === 'a1' && /^n\d+$/.test(String(m.photo_id || ''))), null, 12000)
      : await WAITF(pg, () => (window.__toastLog || []).some(t => /could not be added to the chat/.test(t)), null, 12000);
    await pg.waitForTimeout(1500);
    o.r = await EV15(pg, () => { const nm = window.__msgs.find(m => m.project_id === 'a1' && /^n\d+$/.test(String(m.photo_id || ''))), t = document.getElementById('toast');
      return { tries: window.__calls.inserts.filter(i => i.table === 'job_messages' && i.row.photo_id).length, notes: window.__msgs.filter(m => m.project_id === 'a1' && /^n\d+$/.test(String(m.photo_id || ''))).length,
        shown: nm ? !!document.querySelector('#chatlist .cmsg[data-mid="' + nm.id + '"] .mph img') : false, pend: document.querySelectorAll('#chatlist .cq').length, log: (window.__toastLog || []).slice(), now: t && !t.hidden ? t.textContent : '' }; });
  }, o19);
  { const o = LD[key] || {}, r = o.r || {}, log = Array.isArray(r.log) ? r.log : [];
    if (how === '503') ok(o.set && o.saved && o.done && r.tries >= 2 && r.notes === 1 && r.shown && r.pend === 0 && !log.some(t => /could not be added/.test(t)) && log.includes('Saved 1 photo.'),
      'perch 19 (3, after the review) at ' + sz + ': a chat photo whose note meets a 503 (the server busy) is not let go: the queue sends the note again and the chat holds it once ("Saved 1 photo.", never "could not be added")', { set: o.set, saved: o.saved, done: o.done, r });
    else ok(o.set && o.saved && o.done && r.tries === 1 && r.notes === 0 && r.pend === 0 && r.now === 'Saved 1 photo. It could not be added to the chat.' && log[log.length - 1] === r.now && !log.includes('Saved 1 photo.'),
      'perch 19 (3, after the review) at ' + sz + ': a chat note the database refuses (its row rule) is let go once, and the end-of-sending message says so ("Saved 1 photo. It could not be added to the chat."), not replaced a moment later by "Saved 1 photo."', { set: o.set, saved: o.saved, done: o.done, r });
  }
}

/* ---- (2) a message shows above the phone chat's typing box, never over it */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) {
  const key = 'p19 toast over box ' + sz;
  await RUN19(key, {}, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(300);
    o.tap = await CLK15(pg, '#chatlist .cmsg[data-mid]'); o.copy = await CLK15(pg, '#chatlist [data-ccopy]');
    o.shown = await WAITF(pg, () => { const t = document.getElementById('toast'); return !!t && !t.hidden; }, null, 2500);
    o.r = await EV15(pg, () => { const t = document.getElementById('toast'), f = document.getElementById('chatfoot'); if (!t || !f) return null; const a = t.getBoundingClientRect(), b = f.getBoundingClientRect();
      return { txt: t.textContent, tt: Math.round(a.top), tb: Math.round(a.bottom), ft: Math.round(b.top), fb: Math.round(b.bottom), ih: innerHeight }; });
  }, o19);
  { const o = LD[key] || {}, r = o.r || {};
    ok(o.copy && o.shown && !!o.r && r.tb <= r.ft && r.tt >= 0, 'perch 19 (2, after the review) at ' + sz + ': on a phone a message (here after Copy) shows above the chat\'s typing box, never over it', o); }
}

/* ---- (4) the Team chat count: red "1 new" while a note from someone else is not read; the number in grey once read */
for (const [sz, o19] of [SIZES19[0], SIZES19[1], ['1440x900', DESK1440]]) {
  const touch = !!o19.touch, key = 'p19 count ' + sz;
  await RUN19(key, { __staff: true }, [SEEN19], async (pg, o) => {
    const B = () => [...document.querySelectorAll('#chatcount, #app .chatn')].filter(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0; })
      .map(e => { const s = getComputedStyle(e); return (e.id ? '#' + e.id : '.chatn') + ' ' + e.textContent.trim() + ' ' + s.backgroundColor + ' ' + s.color; });
    const HAS = () => [...document.querySelectorAll('#chatcount, #app .chatn')].some(e => /\d/.test(e.textContent));
    o.open = await OPEN19(pg, 'a1'); await WAITF(pg, HAS, null, 5000); await pg.waitForTimeout(300);
    o.before = await EV15(pg, B);
    o.toChat = await CLK15(pg, touch ? '.chatrow' : '#chatBtn'); await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length > 0, null, 4000); await pg.waitForTimeout(300);
    o.back = await CLK15(pg, '.top [data-go="profile"]'); await WAITF(pg, HAS, null, 4000); await pg.waitForTimeout(300);
    o.after = await EV15(pg, B);
  }, o19);
  { const o = LD[key] || {}, b = Array.isArray(o.before) ? o.before : [], a = Array.isArray(o.after) ? o.after : [], RED = / rgb\(207, 17, 36\) rgb\(255, 255, 255\)$/, GREY = / rgb\(235, 239, 245\) rgb\(77, 90, 104\)$/;
    ok(b.length > 0 && b.every(x => RED.test(x)) && b.some(x => /^(#chatcount 1 new|\.chatn 1) /.test(x)) && o.toChat && o.back && a.length > 0 && a.every(x => GREY.test(x)) && a.some(x => /^(#chatcount|\.chatn) 2 /.test(x)),
      'perch 19 (4, after the review) at ' + sz + ': the Team chat count is red only while a note from someone else is not read ("1 new"); once the chat has been opened it is the number of notes (2) in grey', { before: b, after: a }); }
}

/* ---- (5) left open overnight: the next morning Today drops yesterday's at once and reads the new day */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 midnight ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __site19: true, __apptDay19: '2026-12-10', __now19: +new Date(2026, 11, 10, 23, 40) }, [], async (pg, o) => {
    /* the clock keeps running (a fixed clock would hold every "since" at 0) */
    await pg.clock.install({ time: new Date(2026, 11, 10, 23, 40) }); await pg.clock.resume();   /* Thursday 10 Dec 2026, 11:40 PM, this device's time */
    await pg.goto(P19); o.ready = await READY19(pg); await pg.waitForTimeout(1200);
    o.before = await EV15(pg, touch ? TODAY19 : HTODAY19);
    await pg.clock.setSystemTime(new Date(2026, 11, 11, 7, 40));   /* the next morning, and Perch comes back into view */
    await EV15(pg, () => { document.dispatchEvent(new Event('visibilitychange')); });
    await pg.waitForTimeout(1500);
    o.after = await EV15(pg, touch ? TODAY19 : HTODAY19);
  }, o19);
  { const o = LD[key] || {}, b = o.before || {}, a = o.after || {}, ids = rs => (rs || []).map(r => String(r).split(' | ')[0]).join('|');
    const okB = touch ? IDS19((b.sec || {})['Appointments today']) === 'b2|f6' && IDS19((b.sec || {})['Crew on site']) === 'c3' : ids(b.rows) === 'b2|f6';
    const okA = touch ? ((a.sec || {})['Appointments today'] || []).join(' / ') === 'none: Nothing booked today.' && ((a.sec || {})['Crew on site'] || []).join(' / ') === 'none: No crew on site yet today.' : !(a.rows || []).length && a.none === 'Nothing booked today.';
    ok(okB && okA, 'perch 19 (5, after the review) at ' + sz + ': Perch left open overnight and looked at the next morning: Today reads the new day (no appointments, no crew yet), never yesterday\'s', { before: touch ? b.sec : b.rows, after: touch ? a.sec : { rows: a.rows, none: a.none } }); }
}

/* ---- (5) a failed read of the appointments says so with Retry (never "Nothing booked today."); Retry, or the signal
   coming back, brings them */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 appts fail ' + sz;
  await RUN19(key, { __fresh19: true, __appts19: true, __fail: { appts: 1 } }, [], async (pg, o) => {
    await pg.goto(P19); o.ready = await READY19(pg); await pg.waitForTimeout(600);
    o.fail = await EV15(pg, touch ? TODAY19 : HTODAY19);
    if (touch) o.again = await CLK15(pg, '#home [data-retry="appts"]');
    else o.again = await EV15(pg, () => { window.dispatchEvent(new Event('online')); return true; });
    await pg.waitForTimeout(1000);
    o.back = await EV15(pg, touch ? TODAY19 : HTODAY19);
  }, o19);
  { const o = LD[key] || {}, f = o.fail || {}, b = o.back || {}, ids = rs => (rs || []).map(r => String(r).split(' | ')[0]).join('|'), FL = /^Couldn’t load today’s appointments\.\s*Retry$/;
    const fa = ((f.sec || {})['Appointments today'] || []);
    const okF = touch ? fa.length === 1 && FL.test(String(fa[0]).replace(/^fail: /, '')) && /^fail: /.test(fa[0]) : FL.test(f.fail || '') && !(f.rows || []).length && !f.none;
    const okB = touch ? IDS19((b.sec || {})['Appointments today']) === 'b2|f6' : ids(b.rows) === 'b2|f6';
    ok(okF && o.again === true && okB, 'perch 19 (5, after the review) at ' + sz + ': when the appointments cannot be read Today says "Couldn’t load today’s appointments." with Retry (never "Nothing booked today."); ' + (touch ? 'Retry' : 'the signal coming back') + ' brings them', { fail: touch ? f.sec : { fail: f.fail, none: f.none, rows: f.rows }, again: o.again, back: touch ? b.sec : b.rows }); }
}

/* ---- (5) a camera photo taken now on a Scheduled job (s9: its last camera photo is 3 days old) puts the crew on site */
for (const [sz, o19] of [SIZES19[0], SIZES19[1]]) {
  const key = 'p19 crew photo ' + sz;
  await RUN19(key, { __fresh19: true, __site19: true }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 's9'); await pg.waitForTimeout(300);
    const fcP = pg.waitForEvent('filechooser', { timeout: 2500 }).catch(() => null);
    o.shoot = await EV15(pg, () => { const b = document.getElementById('shoot'); if (!b) return false; b.click(); return true; });
    const fc = await fcP; o.set = fc ? await fc.setFiles(JPF(3, 'site19.jpg')).then(() => true, () => false) : false;
    o.saved = await WAITF(pg, () => window.__calls.inserts.some(i => i.table === 'project_photos' && i.row.project_id === 's9'), null, 12000);
    o.src = await EV15(pg, () => ((window.__calls.inserts.find(i => i.table === 'project_photos' && i.row.project_id === 's9') || {}).row || {}).source || '');
    await pg.waitForTimeout(1500);
    o.home = await CLK15(pg, '.tabbar [data-go="home"]'); await WAITF(pg, () => !!document.querySelector('#home [data-hview]'), null, 3000); await pg.waitForTimeout(400);
    o.today = await EV15(pg, TODAY19);
  }, o19);
  { const o = LD[key] || {}, cr = ((o.today || {}).sec || {})['Crew on site'] || [], s9 = cr.find(x => /^s9 /.test(x)) || '';
    ok(o.set && o.saved && o.src === 'camera' && o.home && /1 photo today/.test(s9) && cr.some(x => /^c3 /.test(x)), 'perch 19 (5, after the review) at ' + sz + ': a camera photo taken now on a Scheduled job puts it under Crew on site at once, with "1 photo today" (not only after a reload)', { src: o.src, crew: cr }); }
}

/* ---- (1) the chat read has a time limit (a read that hangs is tried again soon); the signal coming back reads at once */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 chat hang ' + sz, key2 = 'p19 chat online ' + sz;
  await RUN19(key, { __hang: { chat: 60000 }, PERCH_LOAD_MS: 1500, PERCH_CHAT_RT: 1 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); if (touch) await CLK15(pg, '.chatrow');
    const t0 = Date.now(); o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .cwarn'), null, 9000); o.ms = Date.now() - t0;
  }, o19);
  await RUN19(key2, { __fail: { chat: 9 }, PERCH_CHAT_RT: 20 }, [], async (pg, o) => {
    o.open = await OPEN19(pg, 'a1'); if (touch) await CLK15(pg, '.chatrow');
    o.warn = await WAITF(pg, () => !!document.querySelector('#chatlist .cwarn'), null, 5000); await pg.waitForTimeout(500);
    await EV15(pg, () => { window.__fail.chat = 0; window.dispatchEvent(new Event('online')); });
    const t0 = Date.now(); o.back = await WAITF(pg, () => document.querySelectorAll('#chatlist .cmsg').length === 2 && !document.querySelector('#chatlist .cwarn'), null, 4000); o.ms = Date.now() - t0;
  }, o19);
  { const o = LD[key] || {}, o2 = LD[key2] || {};
    ok(o.open && o.back, 'perch 19 (1, after the review) at ' + sz + ': a chat read that never answers counts as failed after the usual wait and is read again by itself, so the notes come in seconds (not at the next 30 s poll)', o);
    ok(o2.open && o2.warn && o2.back, 'perch 19 (1, after the review) at ' + sz + ': with the chat failing and its next try far off, the signal coming back reads it at once', o2); }
}

/* ---- (5) for Theo, two people's bookings on the same client at the same time both show */
await RUN19('p19 two bookings', { __fresh19: true, __appts19: true, __apptsTwo19: true, __staff: true }, [], async (pg, o) => {
  await pg.goto(P19 + '?wide=1'); o.ready = await READY19(pg); await pg.waitForTimeout(600); o.today = await EV15(pg, TODAY19);
}, PHONE19);
{ const o = LD['p19 two bookings'] || {}, ap = ((o.today || {}).sec || {})['Appointments today'] || [];
  ok(IDS19(ap) === 'b2|b2|a1|f6' && /Robin Sample/.test(ap[0] + ap[1]) && /Casey Testcrew/.test(ap[0] + ap[1]), 'perch 19 (5, after the review): for Theo, two people\'s bookings on the same client at the same time both show, each naming who booked it', ap); }

/* ---- (4) a read of the newest team notes that comes back full: a count that may be higher says "N+" */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const touch = !!o19.touch, key = 'p19 many notes ' + sz;
  await RUN19(key, { __manyNotes19: true, PERCH_FEED_N: 3, __staff: true }, [SEEN19], async (pg, o) => {
    await pg.goto(P19); o.ready = await READY19(pg);
    await WAITF(pg, () => !!document.querySelector('.nnew:not([hidden]), #side .mrow[data-go="messages"] .n'), null, 4000);
    if (touch) { await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500); }
    o.n = await EV15(pg, () => ((document.querySelector('#drawer .mrow[data-go="messages"] .n, #side .mrow[data-go="messages"] .n') || {}).textContent || ''));
    if (touch) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
    o.toList = await NAV19(pg, 'list'); await WAITF(pg, () => !!document.querySelector('[data-nnew="a1"]:not([hidden])'), null, 4000);
    o.a1 = await EV15(pg, () => [...document.querySelectorAll('[data-nnew="a1"]:not([hidden])')].map(e => e.textContent.trim()).join(','));
  }, o19);
  { const o = LD[key] || {};
    ok(o.n === '3+' && /^3\+ new(,3\+ new)*$/.test(o.a1 || ''), 'perch 19 (4, after the review) at ' + sz + ': when the read of the newest team notes comes back full, a client with more unread notes than it holds says "3+ new", and Messages "3+"', o); }
}

/* ---- (1) the table not there, as the API says it (PGRST205): "Chat is not switched on yet." and no retrying */
await RUN19('p19 no table 205', { __noChat205: true }, [], async (pg, o) => {
  o.open = await OPEN19(pg, 'a1'); o.chat = await CHATOPEN19(pg); await pg.waitForTimeout(1500);
  o.t = await TXT19(pg, '#chatlist'); o.warn = await EV15(pg, () => !!document.querySelector('#chatlist .cwarn, #chatlist .lfail'));
}, PHONE19);
{ const o = LD['p19 no table 205'] || {};
  ok(o.t === 'Chat is not switched on yet.' && o.warn === false, 'perch 19 (1, after the review): a chat table the API cannot find (PGRST205) says "Chat is not switched on yet." and is not retried', o); }

/* ---- (6) To OK: the "Coming soon" line is a Preview for Theo and Joan only */
for (const [sz, o19] of [SIZES19[0], SIZES19[2]]) {
  const key = 'p19 to ok ' + sz;
  await RUN19(key, {}, [], async (pg, o) => {
    await pg.goto(P19); await READY19(pg); o.rep1 = await NAV19(pg, 'took'); await WAITF(pg, () => !!document.querySelector('.took'), null, 4000); await pg.waitForTimeout(300);
    o.rep = await EV15(pg, () => ({ later: document.querySelectorAll('.oklater').length, cs: /Coming soon/.test((document.getElementById('app') || {}).innerText || '') }));
    await pg.goto(P19 + '?wide=1'); await READY19(pg); o.pv = await WAITF(pg, () => !!window.Perch.state.pv, null, 4000);
    o.theo1 = await NAV19(pg, 'took'); await WAITF(pg, () => !!document.querySelector('.took .oklater'), null, 4000);
    o.theo = await EV15(pg, () => [...document.querySelectorAll('.oklater')].map(e => e.textContent.trim() + ' ' + getComputedStyle(e, '::after').content));
  }, o19);
  { const o = LD[key] || {}, r = o.rep || {}, t = Array.isArray(o.theo) ? o.theo : [];
    ok(o.rep1 && r.later === 0 && r.cs === false && o.pv && t.length === 1 && /^Coming soon: spoken notes and AI guesses to OK\. "Preview"$/.test(t[0]), 'perch 19 (6, after the review) at ' + sz + ': To OK\'s "Coming soon: spoken notes and AI guesses" line is not shown to a rep; Theo sees it tagged "Preview"', o); }
}
"""
assert U not in GATE19
if GATE19:
    g = sub(g, "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n",
            GATE19 + "\nok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n")
assert g.count(U) == G_U0
assert NBSP not in g
assert not re.search(r'insurance|retail', GATE19, re.I)
save(T_GATE, g)

# ------------------------------------------------------------------------------------------------ build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch18.py.\n") and '· perch 19 ·' not in d
LOG19 = ("- 2026-12-05 · perch 19 · Chat that reaches people, and a Today that tells the truth (branch claude/perch-pastjobs, not published). "
         "Team chat: 'Chat is not switched on yet' only when the table is truly not there (42P01, PGRST205, relation does not exist); any other failed read says "
         "\"Can’t reach chat. Retrying…\" with Try now, keeps the box, and reads again by itself (1.5 s, doubling to 30 s). What is typed is kept per client on the device "
         "(across repaints, retries, other screens and a reload) until it is sent, and goes at sign-out; a send whose answer is lost keeps the words and says Retry, and Retry sends "
         "the same message with its own id (a duplicate answer counts as sent), so a message is never there twice. On a phone the typing box sits at the bottom above the tab bar; "
         "times read like a phone's (2:41 PM, Yesterday 2:41 PM, Tue 9:05 AM, Nov 20) with a line for each day; the grey Remove line went: a tap on a note shows Copy and Remove "
         "(Remove only on one's own), and Remove waits 5 s for Undo before the note is marked removed; every tap-again state goes back after 4 s. The camera on a chat page shoots "
         "straight into that client through the perch 15 queue and posts the photo into the chat (photo_id), with no chooser. Unread with no new table: the device keeps when each "
         "client's chat was last opened (per person); a red 'N new' on client cards, list rows and the computer's rows counts newer notes from other people; Messages (phone menu "
         "and side panel) lists the clients with notes, unread first, with the last note's first line, who and when; one light read of the notes every 30 s, none while Perch is "
         "hidden. Today: a rep's appointments are only the ones they booked (the appointments table has no assignee, so 'own' is created_by); Crew on site is only a Scheduled job "
         "with a camera photo today, with today's count. Controls for features not built yet are hidden from everyone but Theo and Joan (the database's admin check), who see them "
         "tagged Preview. Home: on a phone and an iPad it opens on Today (appointments, crew on site, today's photos) with a Today | Nearby switch, kept on the device only after a "
         "switch; at a computer a Today block (this person's appointments, or Nothing booked today) heads the middle column above Jump back in. Shot list: a job before Scheduled "
         "(Lead, Prospect, Approved, Lost; On hold only if it had never been scheduled) never shows missing shots; from Scheduled on (Scheduled, Completed, Invoiced, Closed) it counts. Names: the first tab is Home and the photo feed is Recents everywhere "
         "(at a computer Home's photo strip keeps its perch 18 name, Newest photos, for now: renaming it is left for Theo to decide). "
         "After the review: a chat photo's note is let go only when the database truly refuses it (no table, its row rule, a missing photo or client) and that is said once in the "
         "end-of-sending message ('Saved 1 photo. It could not be added to the chat.'); a 503 or a busy server is tried again with the photo (one note). Today is read again when it is "
         "shown and the day has turned or it is five minutes old, and when Perch comes back into view; a day that turned drops yesterday's at once; a photo landed from the phone counts "
         "at once (a camera photo puts the crew on site); a failed appointments read says 'Couldn't load today's appointments.' with Retry, tried again when the signal comes back. A "
         "message shows above the phone chat's typing box. The chat count is red only for notes from others not read yet ('1 new'), else the number in grey. Messages rows put the "
         "time on the name line so the last line has the width. Nearby's chips are Closest | Recent. To OK's 'Coming soon' line is a Preview for Theo and Joan. The chat read has a "
         "time limit, and the chat and the notes are read at once when the signal comes back. Two people's bookings at the same time both show for Theo. A full read of the notes says "
         "'N+ new'. "
         "Changed on purpose in the gate: the menu and side panel rows, the tab bar, Home's quick buttons and chips (Closest | Recent, no Today chip), a client's Call/Text/Send and status-card buttons and the viewer's actions "
         "for a rep (Preview checks now run as Theo), the Soon tag (now Preview), the chat's Remove (now Copy/Remove with Undo), the chat's failed read (now retries by itself), "
         "Job details on a Prospect (the list starts when scheduled), the computer shot-list checks (a1 moved to Scheduled), the chat count's colour when all is read (grey) and To OK's "
         "Coming soon line for a rep (gone). No database change. "
         "gate_perch1.mjs 528 -> 633 checks. Script: patch_perch19.py.")
assert U not in LOG19 and not re.search(r'insurance|retail', LOG19, re.I)
d += '\n' + LOG19 + '\n'
save(T_LOG, d)
print('ok', len(h), len(g), len(d))
