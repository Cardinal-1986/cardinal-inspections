# patch_perch18.py: perch 18, "desk and look pass".
#   1  Theo's direction (5 Dec), which overrides the audit where they differ: a plain menu on the left with no list of
#      clients or addresses; the middle laid out like CompanyCam's (the layout only: no CompanyCam name, logo, icons or
#      exact look; Perch keeps its own name and its perch 14 colours); on a wide monitor a right-hand column is kept
#      ready for the AI box (perch 21): body.has-ai, about 380px from 1600px with a mouse, not drawn and not set yet
#   2  Home at a computer: "Good morning / afternoon / evening, <first name>", Jump back in (the clients this person
#      opened last on this device, cover photo, name, "Opened 5 min ago", scroll arrows), Newest photos (across every
#      client this person can see, the uploader's initials and how long ago; a tap opens the viewer, View all opens
#      Recents), then Clients (thumbnail, name, address, when it last changed, View all) beside To do (only real data:
#      finished jobs waiting for an After photo, missing shots on jobs in progress, and the person's own tasks,
#      reminders due and open punch items from the CRM, read only; the database decides what each person may read;
#      nothing real, and the column says so). The phone's Home is unchanged
#   3  the computer layout: the middle column at most 1400px wide and centred (photo tiles grow with the screen); sheets
#      are centred boxes (as before); the Team chat docks on the right only from 1600px wide with a mouse, and is its own
#      page on a narrower computer; an iPad keeps the phone layout
#   4  the side panel: the person's avatar and name, the search box ("Name, address or phone", results in the middle),
#      then Home, Clients, Photos (Recents), Map, Checklists, To OK, Past jobs (a dot or a count where something is
#      new), Showcase; "Back to the Cardinal app" and Sign out at the bottom. The phone's menu has the same rows in the
#      same order. No client list, no addresses. There is no cross-client Messages page yet, so no Messages row
#   5  the client page (audit 3.5): a slim bar that stays at the top (Back, the client's name, Call, Team chat) with the
#      photo filters pinned under it; Job details is the shot list with ticks (deck page 8) instead of the facts again
#   6  type and shape (audit 3.6): Archivo for every heading and card title, Figtree for the rest; six text sizes (12,
#      13, 14, 16, 20, 26px), none under 12; five corner shapes (8px the main one, 4px, 12px, round, pill); one row style
#      for Team chat, the Shot list, By shot and Job details; select uses the app font (there is no select today); Lost
#      is a hollow ring, so it differs from Lead's grey
#   7  By shot as compact rows (deck page 8): a tick or an open circle, the shot's name, "Missing", Take on the right
#      (Upload at a computer); "N of M done" on top
#   8  people by name: staff are shown by the name in the CRM's team list (team_profiles, which every staff sign-in may
#      read), kept on this device for when a read fails; two-letter initials; with no name, the email's first part.
#      In Updates and Recents, the chat, who took a photo, Today and the photo queue
#   9  gate checks for all of it (the gate's own made-up data only)
#   after the review (the verifiers' confirmed problems, each with a gate check that fails on a build that has it):
#      To do never says "Nothing to do" after a failed read (it says so, with Retry, and reads again on the next Home and
#      when the signal comes back); the names never hold Home back (drawn with the names it has, the team list's names
#      arrive in place); Job details opens at its top; on a phone and an iPad one Call and one Team chat at a time (the
#      bar's show once the page's own have gone up under it); a message being typed in the Team chat survives the window
#      crossing 1600px; Newest photos names the person on hover and gives two people with the same initials different
#      badge colours; Jump back in's arrows show where the row is; the panel's search box is emptied when Clients is left;
#      a damaged "opened" time is left out; the gate checks Show a customer at 1400px again (the chat a page there)
# Usage (from the repo root): python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch18.py [base-dir]
#   base-dir (optional) holds the perch 17 originals (index.html, gate_perch1.mjs, cardinal_build_log.md); run against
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
    assert CR not in s, p
    tmp = p + '.tmp18'
    with io.open(tmp, 'w', encoding='utf-8', newline='') as f:
        f.write(s)
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b, b[:140]
    return s.replace(a, b)


def cut(s, a, z, b):
    """replaces from the start of a (found once) up to, not including, z (found once, after a) with b"""
    assert s.count(a) == 1, (s.count(a), a[:140])
    assert s.count(z) == 1, (s.count(z), z[:140])
    i = s.index(a)
    j = s.index(z, i)
    assert U not in b, b[:140]
    return s[:i] + b + s[j:]


# ------------------------------------------------------------------------------------------------ index.html
h = load(src(T_HTML, 'index.html'))
assert 'perch 17' in h and 'perch 18' not in h
U0 = h.count(U)

h = sub(h, "var PERCH_BUILD = 'perch 17 · back button and photo viewer · 2026-12-05';",
        "var PERCH_BUILD = 'perch 18 · desk and look pass · 2026-12-05';")

# ---- CSS: exact edits first, then the type and corner maps over the whole style block
h = sub(h, "button,input,textarea{font:inherit;color:inherit}\n", "button,input,select,textarea{font:inherit;color:inherit}\n")
h = sub(h, "  body.has-side .wrap{max-width:none;padding:64px 32px 48px}\n",
        "  /* perch 18: the middle column is at most 1400px wide (plus its 32px sides) and centred */\n"
        "  body.has-side .wrap{max-width:1464px;padding:28px 32px 48px}\n")
h = sub(h, "@media (min-width:1100px){\n  body.has-chat{padding-right:400px}\n",
        "/* perch 18: the chat docks only from 1600px wide with a mouse */\n"
        "@media (min-width:1600px) and (hover:hover) and (pointer:fine){\n  body.has-chat{padding-right:400px}\n")
h = sub(h, ".dtop{position:fixed;top:0;left:340px;right:0;height:64px;display:flex;align-items:center;gap:16px;padding:0 32px;background:rgba(245,247,250,.94);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);z-index:4}\n"
           "body.has-chat .dtop{right:400px}\n"
           ".dtop .dsearch{flex:1;max-width:560px;min-height:46px}\n"
           ".dtop .dsearch input{min-height:44px}\n"
           ".dtop .marking{position:static;transform:none;box-shadow:none;padding:6px 14px;font-size:13.5px;white-space:nowrap}\n"
           ".dday{margin-left:auto;color:var(--muted);font-weight:600;font-size:14px;white-space:nowrap}\n",
        "/* perch 18: the top search bar moved into the side panel; Marking as sits with the client's buttons */\n"
        ".dacts .marking{position:static;transform:none;box-shadow:none;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;font-size:13px;white-space:nowrap}\n")
h = sub(h, ".dhead{display:flex;align-items:flex-start;flex-wrap:wrap;gap:4px 20px;position:sticky;top:64px;z-index:3;",
        ".dhead{display:flex;align-items:flex-start;flex-wrap:wrap;gap:4px 20px;position:sticky;top:0;z-index:3;")

CSS18 = r"""/* ---- perch 18 (5 Dec 2026): the desk and look pass. Theo's direction (5 Dec): a menu on the left with no list of
   clients or addresses, the middle laid out like CompanyCam's (the layout only: Perch's own name and colours), room on
   the right of a wide monitor for the AI box (perch 21). Type: Archivo for headings and card titles, Figtree for the
   rest, six sizes (12, 13, 14, 16, 20, 26px); corners: 8px, with 4px, 12px, round and pill ---- */
h1,h2,h3,.client b,.pcard .pcap b,.rec .l1 b,.trow b,.prow b,.scmid b,.okrow b,.ctable .tname > span:nth-child(2),.mapcard .mi b,.status .row b,.chathead b,.crow b,.trade,.jtrade,.sdone b,.drawer .who b{font-family:var(--head)!important}
/* the side panel: the person, the search, the rows; Back to the Cardinal app and Sign out at the bottom */
.drawer.side .who{display:flex;align-items:center;gap:12px;padding:0 20px 14px}
.drawer.side .who .av{margin:0}
.drawer .whot{min-width:0}
.drawer .who b{overflow-wrap:anywhere}
.drawer .psearch{margin:0 16px 8px;min-height:46px;background:var(--card);border-color:var(--card);color:var(--ink)}
.drawer .psearch input{min-height:44px;color:var(--ink)}
#sideRows{flex:1 0 auto;display:flex;flex-direction:column}
.mrow .ndot{margin-left:auto;width:10px;height:10px;border-radius:50%;background:#0CE8D6}
/* room on the right of a wide monitor for the AI box (perch 21; body.has-ai is not set yet) */
@media (min-width:1600px) and (hover:hover) and (pointer:fine){ body.has-side.has-ai{padding-right:380px} }
/* Home at a computer: Jump back in, Newest photos, then Clients beside To do */
.dhome .hello{padding-top:4px}
.dhome .dsub{margin:4px 0 16px}
.dhome .hsec{margin:0 0 8px;min-height:44px}
.dhome .hsec h2{font-size:20px}
.hblock{margin:0 0 18px}
.jarr{display:flex;gap:8px}
.jbtn{width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--line);background:var(--card);color:var(--ink);display:grid;place-items:center}
.jbtn svg{width:20px;height:20px}
@media (hover:hover){ .jbtn:hover{border-color:var(--muted2)} }
.jarr[hidden]{display:none}
.jbtn[aria-disabled="true"]{opacity:.4;cursor:default}
.jump{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 48px) / 4);gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:2px 0 6px}
.jump::-webkit-scrollbar{display:none}
.jump .pcard{scroll-snap-align:start}
@media (max-width:1499px){ .jump{grid-auto-columns:calc((100% - 32px) / 3)} }
.nstrip{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(150px,calc((100% - 56px) / 8));gap:8px;overflow-x:auto;scrollbar-width:thin;padding:2px 0 6px}
.nstrip .ph{border-radius:8px}
.nini{position:absolute;left:6px;bottom:6px;width:28px;height:28px;border-radius:50%;background:var(--navy);color:#fff;font:700 12px/28px var(--body);text-align:center;box-shadow:0 0 0 2px #fff}
.nago{position:absolute;right:6px;bottom:6px;border-radius:4px;background:rgba(20,35,52,.85);color:#fff;font:600 12px/1.4 var(--body);padding:1px 6px}
.dgrid2{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:24px;align-items:start}
.hbox{padding:8px 16px 10px;margin:0}
.crow{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;padding:8px 2px;border:0;border-bottom:1px solid var(--line);background:transparent;text-align:left;color:var(--ink)}
.crow:last-child{border-bottom:0}
.cth{flex:none;width:58px;height:44px;border-radius:4px;overflow:hidden;background:var(--bg);display:grid;place-items:center;font:700 13px var(--body);color:var(--slate)}
.cth img{width:100%;height:100%;object-fit:cover;display:block}
.crow .cm{flex:1;min-width:0}
.crow b{display:block;font-weight:700;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crow small{display:block;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crow time{flex:none;color:var(--muted);font-size:13px;font-weight:600;white-space:nowrap}
@media (hover:hover){ .crow:hover b{text-decoration:underline} }
.trow.tnote{cursor:default}
/* the client page (audit 3.5): a slim bar that stays at the top, the photo filters pinned under it */
.top.back.cbar{position:sticky;top:0;z-index:4;background:var(--page);margin-left:-16px;margin-right:-16px;padding-left:16px;padding-right:12px}
.cbar h1{flex:1;min-width:0}
.cbtns{flex:none;display:flex;gap:8px;margin-left:8px}
.top.back.cbar:not(.cbon) .cbtns{visibility:hidden}
.cbtn{position:relative;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--line);background:var(--card);color:var(--ink);display:grid;place-items:center}
.cbtn svg{width:20px;height:20px}
#callBar{background:var(--navy);border-color:var(--navy);color:#fff}
.chatn{position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--red-ink);color:#fff;font:700 12px/20px var(--body);text-align:center}
.chatn.z,.chatn.u{display:none}
.dbtn .chatn{position:static;margin-left:2px}
body.cscroll .top.back.cbar{padding-top:calc(6px + env(safe-area-inset-top,0px));border-bottom:1px solid var(--line)}
body.cscroll .cbar h1{font-size:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main.wrap > #filts{position:sticky;top:var(--cbh,0px);z-index:3;background:var(--page);margin-left:-16px;margin-right:-16px;padding-left:16px;padding-right:16px}
body.cscroll .dhead .pmeta,body.cscroll .dhead .addr{display:none}
body.cscroll .dhead{padding-top:8px;padding-bottom:8px;border-bottom-color:var(--line)}
body.cscroll .dname h1{font-size:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (min-width:1100px){ body.has-side main.wrap > #filts{margin-left:-32px;margin-right:-32px;padding-left:32px;padding-right:32px} body.has-side .chatfoot{bottom:0;margin:0 -32px} body.has-side.has-q .chatfoot{bottom:var(--qh)} }
body.cscroll .dhead{align-items:center}
.dprof .facts{max-width:none}
.dinfo2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start;margin:12px 0 4px}
.dinfo2 .status{margin:0}
.dinfo2 .ddet{max-height:360px;overflow-y:auto;padding:12px 14px;background:var(--card);border:1px solid var(--line);border-radius:8px}
/* one row style (audit 3.6) for Team chat, the Shot list, By shot and Job details */
.lrow,.chatrow,.clbar{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:0 14px;border:1px solid var(--line);border-radius:8px;background:var(--card);box-shadow:none;color:var(--ink);font-weight:600;font-size:16px;line-height:1.25;text-align:left}
.lrow{margin:0 0 6px}
.tick{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;box-shadow:inset 0 0 0 2px var(--muted)}
.tick.on{background:var(--done);box-shadow:none;color:#fff}
.tick svg{width:14px;height:14px;stroke-width:3}
.lrow .stx{flex:1;min-width:0;font-size:14px;overflow-wrap:anywhere}
.lrow .sn{color:var(--muted)}
.miss{flex:none;border-radius:999px;background:var(--amber-bg);color:var(--amber-ink);font:700 12px/1.3 var(--body);padding:3px 9px}
.srow .sth{flex:none;display:flex;gap:4px}
.srow .sth .ph{width:58px;height:44px;aspect-ratio:auto;border-radius:4px}
.srow .takeit{flex:none;flex-direction:row;aspect-ratio:auto;min-width:44px;min-height:44px;padding:0 12px;gap:6px;border:0;border-radius:8px;background:var(--primary);color:#fff;font:700 14px var(--body)}
.srow .takeit svg{width:18px;height:18px}
.sdone{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:12px 0 8px}
.sdone b{font-weight:700;font-size:16px}
.sdone span{color:var(--muted);font-weight:600;font-size:13px}
.jtrade{margin:12px 0 6px;font-weight:800;font-size:16px}
.jnone{margin:4px 0 10px;color:var(--muted)}
.jdates{margin:10px 0 0;color:var(--muted);font-size:13px}
</style>"""
h = sub(h, "button.pimg{width:100%;border:0;padding:0;margin:0;font:inherit;color:inherit;cursor:zoom-in}\n</style>",
        "button.pimg{width:100%;border:0;padding:0;margin:0;font:inherit;color:inherit;cursor:zoom-in}\n" + CSS18)

# the six text sizes and five corner shapes, over the whole style block (every size and corner in it is mapped)
SIZE = {'11': '12', '11.5': '12', '12': '12', '12.5': '12', '13': '13', '13.5': '13', '14': '14', '14.5': '14', '15': '16', '15.5': '16',
        '16': '16', '16.5': '16', '17': '16', '19': '20', '20': '20', '21': '20', '22': '20', '24': '26', '26': '26', '28': '26', '34': '26', '36': '26'}
RAD = {'22px': '999px', '6px': '4px', '20px': '999px', '2px': '999px', '7px': '4px', '10px': '999px'}
i0, j0 = h.index('<style>'), h.index('</style>')
css = h[i0:j0]
n_fs, n_f, n_r = [0], [0], [0]


def fs_(m):
    n_fs[0] += 1
    return 'font-size:' + SIZE[m.group(1)] + 'px'


def f_(m):
    n_f[0] += 1
    return m.group(1) + SIZE[m.group(2)] + 'px'


def r_(m):
    v = m.group(1)
    if v in RAD:
        n_r[0] += 1
        return 'border-radius:' + RAD[v]
    return m.group(0)


css = re.sub(r'font-size:([\d.]+)px', fs_, css)
css = re.sub(r'(font:(?:\d{3} )?)([\d.]+)px', f_, css)
css = re.sub(r'border-radius:([^;}]+)', r_, css)
assert (n_fs[0], n_f[0], n_r[0]) == (129, 41, 12), (n_fs[0], n_f[0], n_r[0])
assert set(re.findall(r'font-size:([\d.]+)px', css)) | set(m.group(2) for m in re.finditer(r'(font:(?:\d{3} )?)([\d.]+)px', css)) <= {'12', '13', '14', '16', '20', '26'}
assert set(re.findall(r'border-radius:([^;}]+)', css)) <= {'8px', '50%', '999px', '4px', '12px', '12px 12px 0 0', '0', 'var(--r)'}, set(re.findall(r'border-radius:([^;}]+)', css))
h = h[:i0] + css + h[j0:]

# ---- 8. people by name, two-letter initials
h = sub(h, "function initials(n){ var w = String(n || '?').trim().split(/\\s+/); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); }\n",
        "/* perch 18: two-letter initials (a single name gives its first two letters) */\n"
        "function initials(n){ var w = String(n || '').trim().split(/\\s+/).filter(Boolean); if(!w.length) return '?'; return (w.length > 1 ? w[0].charAt(0) + w[w.length - 1].charAt(0) : w[0].slice(0, 2)).toUpperCase(); }\n")
h = sub(h, "function whoOf(x){ var w = x.taken_by || String(x.created_by || '').split('@')[0] || 'Someone'; return w.charAt(0).toUpperCase() + w.slice(1); }\n",
        r"""/* perch 18: staff by name. STAFF maps a sign-in email to the name in the CRM's team list (team_profiles, which every
   staff sign-in may read); it is kept on this device, so a later failed read still shows names. A photo's taken_by is
   kept when it is a real name rather than the email's first part. With no name: the email's first part, capitalised */
var STAFF = (function(){ try{ var o = JSON.parse(localStorage.getItem('perch.staff') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }catch(e){ return {}; } })();
function staffName(em){ var k = String(em || '').trim().toLowerCase(); if(!k) return ''; if(STAFF[k]) return String(STAFF[k]); var w = k.split('@')[0]; return w.charAt(0).toUpperCase() + w.slice(1); }
function whoOf(x){ var em = String(x.created_by || '').trim().toLowerCase(), lp = em.split('@')[0], tb = String(x.taken_by || '').trim();
  if(em && STAFF[em] && (!tb || tb.toLowerCase() === lp)) return String(STAFF[em]);
  var w = tb || lp || 'Someone'; return w.charAt(0).toUpperCase() + w.slice(1); }
/* says whether the names changed; never throws */
function staffSig(o){ return Object.keys(o).sort().map(function(k){ return k + '=' + o[k]; }).join('|'); }
async function loadStaff(){
  try{
    var r = await withTimeout(sb.from('team_profiles').select('email,name').limit(300), Math.min(4000, loadMs()));
    if(!r || r.error || !Array.isArray(r.data)) return false;
    var o = {}; r.data.forEach(function(x){ var e = x ? String(x.email || '').trim().toLowerCase() : '', n = x ? String(x.name || '').trim() : ''; if(e && n) o[e] = n; });
    if(!Object.keys(o).length) return false;
    var changed = staffSig(o) !== staffSig(STAFF);
    STAFF = o; try{ localStorage.setItem('perch.staff', JSON.stringify(o)); }catch(e){}
    return changed;
  }catch(e){ return false; }
}
/* perch 18, after the review: the names never hold the page back. Perch draws with the names it has (kept on this device,
   or the email's first part) and, when the team list answers with different names, draws again in place only what
   shows a name: the menu, Home's greeting and photos, Today, Recents, a client's photo days, the open chat and an open
   photo */
function recGroups(rows){ var groups = [], by = {};
  rows.forEach(function(x){ var w = whoOf(x), k = x.project_id + '|' + w + '|' + new Date(x.created_at).toDateString();
    if(!by[k]){ by[k] = { pid: x.project_id, who: w, at: x.created_at, rows: [] }; groups.push(by[k]); } by[k].rows.push(x); });
  return groups; }
function staffRepaint(){
  Object.keys(S.meta).forEach(function(k){ var m = S.meta[k]; if(m && m.cb !== undefined) m.who = whoOf({ created_by: m.cb, taken_by: m.tb }); });
  if(S.recents){ var all = []; S.recents.forEach(function(g){ all = all.concat(g.rows); }); S.recents = recGroups(all); }
  if(!S.user || document.querySelector('#app .signin')) return;
  paintSide();
  var dw = document.querySelector('#drawer .who'); if(dw) dw.outerHTML = menuWhoHtml();
  if(S.view === 'home'){ var hh = document.querySelector('#home.dhome .hello h1'), fn = firstName(); if(hh) hh.textContent = greet() + (fn ? ', ' + fn : ''); homePhotosPaint(); }
  else if(S.view === 'list'){ var rw = document.getElementById('rows'); if(rw) rw.innerHTML = rowsHtml(); }
  else if(S.view === 'recents' && !document.getElementById('viewer') && !document.getElementById('pick')){ var y = window.scrollY; renderRecents(); window.scrollTo(0, y); }
  else if(S.view === 'profile' || S.view === 'gallery'){ var gl = document.getElementById('gal'); if(gl && ((S.view === 'profile' && !isDesk()) || S.gmode !== 'shot')) gl.innerHTML = galleryHtml(); }
  if(document.getElementById('chatlist')){ S.chatSig = ''; chatRepaint(); }
  /* an open photo: the name in its stamp (phone) or its By line (computer), in place */
  var vw = document.getElementById('viewer');
  if(vw && vw.dataset.ph){ var vid = vw.dataset.ph, fx = function(x){ return !!x && String(x.id) === String(vid); };
    var vp = (VSET && VSET.rows ? VSET.rows.find(fx) : null) || (S.fp ? S.fp.find(fx) : null) || S.photos.find(fx) || S.shotRows.find(fx);
    if(vp){ var nm = whoOf(vp); [].forEach.call(vw.querySelectorAll('.vwho'), function(e){ e.textContent = nm; });
      [].forEach.call(vw.querySelectorAll('.vside dt'), function(d){ if(d.textContent === 'By' && d.nextElementSibling) d.nextElementSibling.textContent = nm; }); } }
}
""")
# the name in the phone viewer's stamp gets a span of its own, so new names can be put in place (its text is unchanged)
h = sub(h, "' · ' : '') + esc(whoOf(ph));\n", "' · ' : '') + '<span class=\"vwho\">' + esc(whoOf(ph)) + '</span>';\n")
h = sub(h, "async function loadClients(){\n  var g0 = QG;\n",
        "async function loadClients(){\n  var g0 = QG;\n  loadStaff().then(function(ch){ if(ch) staffRepaint(); });   /* perch 18: the staff names, read alongside; never waited for */\n")
h = sub(h, "      var m = S.meta[x.project_id] || (S.meta[x.project_id] = { n: 0, last: x.created_at, who: whoOf(x), today: 0, shots: {} });\n",
        "      var m = S.meta[x.project_id] || (S.meta[x.project_id] = { n: 0, last: x.created_at, who: whoOf(x), cb: x.created_by, tb: x.taken_by, today: 0, shots: {} });\n")
h = sub(h, "  var groups = [], by = {};\n  rows.forEach(function(x){\n    var k = x.project_id + '|' + whoOf(x) + '|' + new Date(x.created_at).toDateString();\n"
           "    if(!by[k]){ by[k] = { pid: x.project_id, who: whoOf(x), at: x.created_at, rows: [] }; groups.push(by[k]); }\n    by[k].rows.push(x);\n  });\n  S.recents = groups; S.rgen = g0;\n",
        "  S.recents = recGroups(rows); S.rgen = g0;   /* perch 18: grouped in one place, so new names can regroup them */\n")
h = sub(h, "    var w = String(a.created_by || '').split('@')[0]; w = w ? w.charAt(0).toUpperCase() + w.slice(1) : '';\n",
        "    var w = staffName(a.created_by);\n", 2)
h = sub(h, "var c = others[e], nm = e.split('@')[0]; nm = nm.charAt(0).toUpperCase() + nm.slice(1);", "var c = others[e], nm = staffName(e);")

# Home's photos (the phone's Updates, the computer's Newest photos) are drawn again in one place
h = sub(h, "var u = document.getElementById('hupd'); if(u && S.view === 'home') u.innerHTML = updatesHtml(5);", "homePhotosPaint();", 2)
h = sub(h, "  if(v === 'home'){ var u = document.getElementById('hupd'); if(u) u.innerHTML = updatesHtml(5); return; }\n", "  if(v === 'home'){ homePhotosPaint(); return; }\n")

# ---- 4. the menu: the same rows on a phone and at a computer; the computer's search moves into the side panel
h = cut(h, "/* perch 12: at a computer the bottom bar becomes one search bar across the top */\nfunction deskTop(){\n", "function closeOver(keepShot){",
        "/* perch 12: at a computer there is no bottom bar. perch 18: the search is in the side panel and Marking as sits with\n"
        "   the client's buttons, so nothing is drawn here */\nfunction deskTop(){ return ''; }\n")
h = cut(h, "function menuHtml(){\n", "function wireMenu(d){", r"""function meName(){ return S.user && S.user.email ? staffName(S.user.email) : 'You'; }
function firstName(){ return S.user && S.user.email ? meName().split(/\s+/)[0] : ''; }
function menuWhoHtml(){ var name = meName();
  return '<div class="who"><div class="av" aria-hidden="true">' + esc(initials(name)) + '</div><div class="whot"><b>' + esc(name) + '</b><small>Cardinal Roofing and Renovations</small></div></div>'; }
/* perch 18 (Theo, 5 Dec): the same rows in the same order on a phone and at a computer: Home, Clients, Photos (the
   newest photos: Recents), Map, Checklists, To OK, Past jobs, with a dot or a count where something is new; Showcase;
   Back to the Cardinal app and Sign out at the bottom. No client list */
function menuRowsHtml(){
  var v = S.view, row = function(icon, label, attrs, n, cur, tail){ return '<button class="mrow' + (attrs.indexOf('data-soon') !== -1 ? ' soon' : '') + '" ' + attrs + (cur ? ' aria-current="page"' : '') + '>' + icon + label + (n != null ? '<span class="n' + (attrs.indexOf('data-go="took"') !== -1 ? ' alert' : '') + '">' + n + '</span>' : '') + (tail || '') + '</button>'; };
  return '<div class="lab">Work</div>' +
    row(ICON.home, 'Home', 'data-go="home"', null, v === 'home') +
    row(ICON.people, 'Clients', 'data-go="list"', S.clients.length, v === 'list' || v === 'profile' || v === 'gallery' || v === 'chat') +
    row(ICON.img, 'Photos', 'data-go="recents"', null, v === 'recents', photosNew() ? '<span class="ndot" role="img" aria-label="New photos"></span>' : '') +
    row(ICON.map, 'Map', 'data-go="map"', null, v === 'map') +
    row(ICON.list, 'Checklists', 'data-soon="Checklists" aria-disabled="true"') +
    row(ICON.ok, 'To OK', 'data-go="took"', okCount() || null, v === 'took') +
    /* perch 13g: Past jobs is a staff screen (every photo, also those not cleared for customers): under Work */
    row(ICON.done, 'Past jobs', 'data-go="past"', S.past ? S.past.length : null, v === 'past' || v === 'pastjob') +
    '<div class="lab">Show off</div>' + row(ICON.star, 'Showcase', 'data-soon="Showcase" aria-disabled="true"') +
    '<div class="bot"><a class="mrow" id="toCrm" href="' + esc(window.PERCH_CRM_URL || '/') + '" style="text-decoration:none;color:inherit">' + ICON.back + 'Back to the Cardinal app</a>' +
      row(ICON.out, 'Sign out', 'data-go="signout"') + '<div class="lab" style="padding-top:8px">' + esc(PERCH_BUILD) + '</div></div>';
}
function menuHtml(){ return menuWhoHtml() + menuRowsHtml(); }
/* the Photos row's dot: a photo newer than the newest one there was when Photos was last opened on this device */
function seenKey(){ return 'perch.seen.' + String((S.user && S.user.email) || 'anon').toLowerCase(); }
function newestAt(){ var t = ''; Object.keys(S.meta).forEach(function(k){ var l = S.meta[k] && S.meta[k].last; if(l && String(l) > t) t = String(l); }); return t; }
function photosNew(){ var t = newestAt(), s = ''; if(!t) return false; try{ s = localStorage.getItem(seenKey()) || ''; if(!s){ localStorage.setItem(seenKey(), t); return false; } }catch(e){ return false; } return t > s; }
function markSeen(){ var t = newestAt(); if(t) try{ localStorage.setItem(seenKey(), t); }catch(e){} }
""")
h = sub(h, "function noCam(){ return !!(NOCAM_MQ && NOCAM_MQ.matches); }\n",
        "function noCam(){ return !!(NOCAM_MQ && NOCAM_MQ.matches); }\n"
        "/* perch 18 (Theo, 5 Dec): the Team chat docks on the right only on a screen 1600px wide or more with a mouse; on a\n"
        "   narrower computer it is its own page, as on a phone */\n"
        "var CHAT_MQ = window.matchMedia ? window.matchMedia('(min-width:1600px) and (hover:hover) and (pointer:fine)') : null;\n"
        "function chatDock(){ return !!(CHAT_MQ && CHAT_MQ.matches); }\n")
h = cut(h, "function paintSide(){\n", "function openMenu(){", r"""/* perch 18: the side panel is built once (the search box keeps its focus and caret while the page changes); the name
   and the rows are drawn again only when they change */
function paintSide(){
  var want = isDesk() && !!S.user && !document.querySelector('#app .signin'), d = document.getElementById('side');
  document.body.classList.toggle('has-side', want);
  if(!want){ if(d) d.remove(); return; }
  if(document.getElementById('drawer')) closeOver(true);
  if(!d){ d = document.createElement('aside'); d.className = 'drawer side'; d.id = 'side'; d.setAttribute('aria-label', 'Menu');
    d.innerHTML = '<div id="sideWho"></div><label class="search psearch">' + ICON.search + '<input id="dq" type="search" placeholder="Name, address or phone" aria-label="Search clients" autocomplete="off"></label><nav class="srows" id="sideRows" aria-label="Perch"></nav>';
    document.body.appendChild(d); wireMenu(d);
    d.addEventListener('input', function(e){ if(e.target.id === 'dq') dqInput(e.target); });
    d.addEventListener('pointerenter', sidePast); d.addEventListener('focusin', sidePast); }   /* perch 13: the past-jobs count is read when the menu is first used */
  var w = document.getElementById('sideWho'), r = document.getElementById('sideRows'), q = document.getElementById('dq'), wh = menuWhoHtml(), rh = menuRowsHtml();
  if(w && w.dataset.h !== wh){ w.dataset.h = wh; w.innerHTML = wh; }
  if(r && r.dataset.h !== rh){
    var y = d.scrollTop, f = document.activeElement && r.contains(document.activeElement) ? document.activeElement : null;
    var fk = !f ? '' : f.id ? '#' + f.id : f.dataset.go ? '[data-go="' + f.dataset.go + '"]' : f.dataset.soon ? '[data-soon="' + f.dataset.soon + '"]' : '';
    r.dataset.h = rh; r.innerHTML = rh; d.scrollTop = y;
    if(fk){ var n = r.querySelector(fk); if(n) n.focus(); } }
  /* the box shows the Clients search only on Clients: leaving Clients (Back included) empties it even while it has the
     focus; on Clients it is left alone while it has the focus, so typing is never interrupted */
  if(q){ var qv = S.view === 'list' ? S.q : ''; if(q.value !== qv && (S.view !== 'list' || document.activeElement !== q)) q.value = qv; }
}
/* perch 12, perch 18: the panel's search. From any page it opens Clients filtered, and the typing carries on */
function dqInput(el){
  S.q = el.value;
  if(S.view !== 'list'){ S.stage = ''; if(S.sort === 'today') S.sort = 'recent'; S.pid = null; renderList(); window.scrollTo(0, 0); return; }
  var rw = document.getElementById('rows'); if(rw) rw.innerHTML = rowsHtml();
  var lc = document.getElementById('lcount'); if(lc) lc.textContent = listCount();
}
/* perch 18 (audit 3.5): the client page's bar stays at the top while the page scrolls (slimmer once scrolled), and the
   photo filters stick just under it (--cbh is the bar's height) */
var CBY = false;
function cbarSync(){
  var b = document.getElementById('cbar');
  if(!b){ if(CBY){ CBY = false; document.body.classList.remove('cscroll'); } if(document.body.style.getPropertyValue('--cbh')) document.body.style.removeProperty('--cbh'); return; }
  var y = window.scrollY || 0, on = CBY ? y > 60 : y > 140;
  if(on !== CBY){ CBY = on; document.body.classList.toggle('cscroll', on); }
  var br = b.getBoundingClientRect(), hh = Math.round(br.height) + 'px';
  if(document.body.style.getPropertyValue('--cbh') !== hh) document.body.style.setProperty('--cbh', hh);
  /* perch 18, after the review: on a phone the bar's Call and Team chat show only once the page's own Call and Team chat
     row have gone up under the bar, so one of each is on the screen at a time */
  var tr = b.classList.contains('top') ? document.querySelector('#app main.wrap > .chatrow') : null;
  var on2 = !tr || tr.getBoundingClientRect().bottom <= br.bottom + 1;
  if(b.classList.contains('cbon') !== on2) b.classList.toggle('cbon', on2);
}
window.addEventListener('scroll', cbarSync, { passive: true }); window.addEventListener('resize', cbarSync);
""")

# ---- 6. Lost is a hollow ring
h = sub(h, "<i style=\"background:' + (off ? 'var(--wait)' : stageDot(i)) + '\"></i>'", "<i style=\"' + dotStyle(p, i) + '\"></i>'", 2)
h = sub(h, "function stepName(p){", "/* perch 18 (audit 3.6): Lost is a hollow ring, so it never reads as Lead's grey */\n"
        "function dotStyle(p, i){ var off = offWord(p); return off === 'Lost' ? 'background:transparent;box-shadow:inset 0 0 0 2px var(--muted)' : 'background:' + (off ? 'var(--wait)' : stageDot(i)); }\nfunction stepName(p){")
h = sub(h, "<i style=\"background:' + cols[s] + '\"></i>'", "<i style=\"' + (s === 'Lost' ? 'background:transparent;box-shadow:inset 0 0 0 2px var(--muted)' : 'background:' + cols[s]) + '\"></i>'")

# ---- 2. Home at a computer
h = sub(h, "  var need = []; homeClients().forEach(function(p){", "  var need = []; coverClients().forEach(function(p){")
h = sub(h, "    var box = document.getElementById('reelbox'); if(box && S.view === 'home') box.innerHTML = reelHtml();\n",
        "    var box = document.getElementById('reelbox'); if(box && S.view === 'home') box.innerHTML = reelHtml();\n"
        "    var jb = document.getElementById('jumpbox'); if(jb && S.view === 'home'){ var jo = jb.querySelector('.jump'), sl = jo ? jo.scrollLeft : 0; jb.innerHTML = jumpHtml(); jo = jb.querySelector('.jump'); if(jo) jo.scrollLeft = sl; jumpArrows(); }\n"
        "    var hc = document.getElementById('hclients'); if(hc && S.view === 'home') hc.innerHTML = hClientsHtml();\n")
h = cut(h, "/* perch 12: Home at a computer is columns: the client cards, and beside them Today and Updates */\n", "function renderListDesk(){", r"""/* perch 18 (Theo, 5 Dec: "In the middle I like their setup"): Home at a computer is a greeting, Jump back in (the
   clients this person opened last on this device), Newest photos, then Clients beside To do. The layout only: Perch's
   own name and colours. The phone's Home is unchanged */
function greet(){ var hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; }
function openedKey(){ return 'perch.opened.' + String((S.user && S.user.email) || 'anon').toLowerCase(); }
/* (an entry whose time is not a date, from a damaged store, is left out, so a card never says "Opened Invalid Date") */
function openedList(){ try{ var a = JSON.parse(localStorage.getItem(openedKey()) || '[]'); return Array.isArray(a) ? a.filter(function(x){ return x && x.id && typeof x.at === 'string' && isFinite(Date.parse(x.at)); }) : []; }catch(e){ return []; } }
function noteOpened(pid){ try{ var a = openedList().filter(function(x){ return String(x.id) !== String(pid); }); a.unshift({ id: String(pid), at: new Date().toISOString() }); localStorage.setItem(openedKey(), JSON.stringify(a.slice(0, 24))); }catch(e){} }
function lastOfP(p){ var m = S.meta[p.id], a = String((m && m.last) || ''), b = String(p.updated_at || p.created_at || ''); return a > b ? a : b; }
function byLastOf(a, b){ var x = lastOfP(a), y = lastOfP(b); return x === y ? 0 : x < y ? 1 : -1; }
function agoLow(iso){ var a = ago(iso); return a === 'Today' || a === 'Yesterday' ? a.toLowerCase() : a; }
/* says which change it was, so Home never disagrees with the Clients table's Last photo and Last change columns */
function lastWord(p){ var m = S.meta[p.id], a = String((m && m.last) || ''), b = String(p.updated_at || p.created_at || '');
  return a && a > b ? 'Photo added ' + agoLow(a) : b ? 'Changed ' + agoLow(b) : ''; }
/* the clients opened last (newest first), then the ones that changed last, 12 at most */
function jumpClients(){
  var byId = {}, out = [], seen = {}; S.clients.forEach(function(p){ byId[p.id] = p; });
  openedList().forEach(function(x){ var p = byId[x.id]; if(p && !seen[p.id]){ seen[p.id] = 1; out.push({ p: p, at: x.at, opened: true }); } });
  S.clients.filter(function(p){ return !seen[p.id] && !offWord(p); }).sort(byLastOf).slice(0, Math.max(0, 12 - out.length)).forEach(function(p){ out.push({ p: p, at: lastOfP(p), opened: false }); });
  return out.slice(0, 12);
}
function jumpHtml(){
  var r = jumpClients();
  if(!r.length) return '<div class="empty" style="padding:22px 8px">No clients yet.</div>';
  return '<div class="jump" id="jump">' + r.map(function(x){
    var p = x.p, i = stepOf(p, S.evidence[p.id]), m = S.meta[p.id] || {}, url = m.cover ? S.covers[m.cover] : '';
    return '<button class="pcard" data-pid="' + esc(p.id) + '" aria-label="Open ' + esc(titleOf(p)) + '">' +
      (url ? '<img src="' + esc(url) + '" alt="" loading="lazy">' : '<span class="ini" aria-hidden="true">' + esc(initials(p.name)) + '</span>') +
      '<span class="tag"><i style="' + dotStyle(p, i) + '"></i>' + esc(offWord(p) || STEPS[i]) + '</span>' +
      '<span class="pcap"><b>' + esc(titleOf(p)) + '</b><small>' + esc(x.opened && x.at ? 'Opened ' + agoLow(x.at) : lastWord(p) || place(p) || 'No address yet') + '</small></span></button>'; }).join('') + '</div>';
}
/* perch 18, after the review: the arrows say where the row is. Scroll back is unavailable at the start and Scroll on at
   the end (dimmed, aria-disabled, a press does nothing); with nothing to scroll there are no arrows */
function jumpArrows(){
  var ar = document.querySelector('#home .jarr'); if(!ar) return;
  var j = document.getElementById('jump'), over = !!j && j.scrollWidth - j.clientWidth > 1;
  if(ar.hidden !== !over) ar.hidden = !over;
  if(!over) return;
  var at0 = j.scrollLeft <= 1, atE = j.scrollLeft + j.clientWidth >= j.scrollWidth - 1;
  [].forEach.call(ar.querySelectorAll('[data-jb]'), function(b){ var off = String(b.dataset.jb === '-1' ? at0 : atE); if(b.getAttribute('aria-disabled') !== off) b.setAttribute('aria-disabled', off); });
}
document.addEventListener('scroll', function(e){ if(e.target && e.target.id === 'jump') jumpArrows(); }, true);
window.addEventListener('resize', jumpArrows);
/* perch 18, after the review: Newest photos names the person on hover, and two people with the same initials never share
   a badge colour (navy, then blue, purple, teal, brown, plum; white text holds 4.5:1 on each) */
var NTONES = ['#192D43', '#0967D2', '#6B3FA0', '#0B6B5E', '#8A4B08', '#A3215B'];
function toneOf(names){ var all = {}, by = {}, out = {};
  Object.keys(STAFF).forEach(function(k){ all[String(STAFF[k])] = 1; }); names.forEach(function(n){ all[n] = 1; });
  Object.keys(all).sort().forEach(function(n){ var k = initials(n); (by[k] = by[k] || []).push(n); });
  Object.keys(by).forEach(function(k){ by[k].forEach(function(n, i){ out[n] = NTONES[i % NTONES.length]; }); });
  return out; }
/* the newest photos across every client this person can see (16), each with who added it and how long ago */
function newestHtml(){
  var byId = {}; S.clients.forEach(function(p){ byId[p.id] = p; });
  var rec = recAll(), tail = S.recents != null ? '' : S.lerr.recents ? failHtml('recents', 'Couldn’t load the newest photos.') : '<div class="empty" style="padding:22px 8px">Loading…</div>';
  if(!rec || !rec.length) return tail || '<div class="empty" style="padding:22px 8px">No photos yet.</div>';
  var rows = []; rec.forEach(function(g){ g.rows.forEach(function(ph){ rows.push({ ph: ph, g: g, at: String(ph.created_at || g.at || '') }); }); });
  rows.sort(function(a, b){ return a.at === b.at ? 0 : a.at < b.at ? 1 : -1; });
  var top = rows.slice(0, 16), tone = toneOf(top.map(function(x){ return x.g.who; }));
  return '<div class="nstrip">' + top.map(function(x){ var ph = x.ph, p = byId[x.g.pid] || {}, who = x.g.who;
    return '<button class="ph" data-rec="' + esc(ph.id) + '" title="' + esc(who + (x.at ? ' · ' + agoLow(x.at) : '')) + '" aria-label="' + esc('Photo for ' + (titleOf(p) || 'client') + ', ' + who + ', ' + (x.at ? agoLow(x.at) : '') + qAria(ph)) + '"><img src="' + esc(ph._thumb || ph._src) + '" alt="" loading="lazy">' + qBadge(ph) +
      '<span class="nini" aria-hidden="true" style="background:' + (tone[who] || NTONES[0]) + '">' + esc(initials(who)) + '</span>' + (x.at ? '<span class="nago" aria-hidden="true">' + esc(agoShort(x.at)) + '</span>' : '') + '</button>'; }).join('') + '</div>' + tail;
}
function homePhotosPaint(){ if(S.view !== 'home') return; var u = document.getElementById('hupd'); if(u) u.innerHTML = updatesHtml(5); var nb = document.getElementById('newbox'); if(nb) nb.innerHTML = newestHtml(); }
function hClientsList(){ return S.clients.slice().sort(byLastOf).slice(0, 6); }
function hClientsHtml(){
  var r = hClientsList();
  if(!r.length) return '<p class="tnone">No clients yet.</p>';
  return r.map(function(p){ var m = S.meta[p.id] || {}, url = m.cover ? S.covers[m.cover] : '';
    return '<button class="crow" data-pid="' + esc(p.id) + '"><span class="cth" aria-hidden="true">' + (url ? '<img src="' + esc(url) + '" alt="" loading="lazy">' : esc(initials(p.name))) + '</span>' +
      '<span class="cm"><b>' + esc(titleOf(p)) + '</b><small>' + esc(place(p) || 'No address yet') + '</small></span><time>' + esc(lastWord(p)) + '</time></button>'; }).join('');
}
function coverClients(){ var r = homeClients(); if(isDesk() && S.view === 'home') r = r.concat(jumpClients().map(function(x){ return x.p; }), hClientsList()); return r; }
/* To do: only what is real. Finished jobs waiting for an After photo (To OK), missing shots on jobs in progress, and
   this person's own tasks, reminders due and open punch items from the CRM (read only, once a session; the database
   decides what each person may read, so a rep sees none of the owner's tasks). Nothing real: the column says so */
S.todo = null; S.todoPart = null; var TODOP = null;
/* perch 18, after the review: a read that fails or does not answer is a failure, never a known "nothing": the column
   says it could not load them, with Retry, and the reads are tried again on the next Home and when the signal comes
   back. Only a full answer is kept for the session. A read the database refuses outright (permission denied) is
   nothing this person may read */
async function loadTodo(me){
  var today = localDay(), out = [], bad = 0;
  var rd = function(q){ return withTimeout(q, 6000).then(function(r){ if(r && !r.error && Array.isArray(r.data)) return r.data; if(r && r.error && String(r.error.code || '') === '42501') return []; bad++; return []; }, function(){ bad++; return []; }); };
  var res = await Promise.all([
    rd(sb.from('owner_tasks').select('id,title,done,created_by').eq('created_by', me).eq('done', false).limit(20)),
    rd(sb.from('owner_reminders').select('id,text,remind_on,done_at,created_by').eq('created_by', me).lte('remind_on', today).limit(50)),
    rd(sb.from('punch_items').select('id,project_id,title,status,assigned_to').eq('assigned_to', me).eq('status', 'open').limit(30))
  ]);
  res[0].forEach(function(x){ if(x && x.title && x.done === false) out.push({ k: 'task', t: String(x.title) }); });
  res[1].forEach(function(x){ if(x && x.text && !x.done_at && x.remind_on && String(x.remind_on) <= today) out.push({ k: 'rem', t: String(x.text), d: String(x.remind_on) }); });
  res[2].forEach(function(x){ if(x && x.title && x.status === 'open') out.push({ k: 'punch', t: String(x.title), pid: x.project_id }); });
  return { rows: out, bad: bad };
}
function todoSoon(){
  var me = String((S.user && S.user.email) || '').toLowerCase(); if(!me || S.todo || TODOP) return;
  var p = TODOP = loadTodo(me).catch(function(){ return { rows: [], bad: 1 }; }).then(function(r){
    if(TODOP !== p) return; TODOP = null;
    if(String((S.user && S.user.email) || '').toLowerCase() !== me) return;
    if(r.bad){ S.lerr.todo = 'fail'; S.todoPart = r.rows; } else { delete S.lerr.todo; S.todo = r.rows; S.todoPart = null; }
    var b = document.getElementById('htodo'); if(b && S.view === 'home') b.innerHTML = todoHtml(); });
}
window.addEventListener('online', function(){ if(S.todo == null && S.view === 'home' && isDesk() && document.getElementById('htodo')) todoSoon(); });
function todoHtml(){
  var byId = {}, html = '', ok = okNeeds(), prog = [];
  S.clients.forEach(function(p){ byId[p.id] = p;
    if(offWord(p) || stepOf(p, S.evidence[p.id]) !== 4) return; var c = shotCount(p); if(c.need > c.got) prog.push({ p: p, miss: c.need - c.got }); });
  var row = function(attrs, b, small){ return '<button class="trow" ' + attrs + '><span><b>' + esc(b) + '</b><small>' + esc(small) + '</small></span>' + ICON.chev + '</button>'; };
  if(ok.length) html += '<p class="tlab">Needs a finished photo · ' + ok.length + '</p>' + ok.slice(0, 5).map(function(p){ return row('data-go="took"', titleOf(p), 'Finished, no After photo yet'); }).join('');
  if(prog.length) html += '<p class="tlab">Missing shots · ' + prog.length + '</p>' + prog.slice(0, 5).map(function(x){ return row('data-pid="' + esc(x.p.id) + '"', titleOf(x.p), x.miss + (x.miss === 1 ? ' shot missing' : ' shots missing') + ' · in progress'); }).join('');
  var td = S.todo || S.todoPart || [];
  if(td.length) html += '<p class="tlab">Yours in the Cardinal app · ' + td.length + '</p>' + td.slice(0, 8).map(function(x){ var p = x.pid ? byId[x.pid] : null;
    if(p) return row('data-pid="' + esc(p.id) + '"', x.t, 'Punch item · ' + titleOf(p));
    return '<div class="trow tnote"><span><b>' + esc(x.t) + '</b><small>' + esc(x.k === 'rem' ? 'Reminder' + (x.d ? ' · ' + agoDay(x.d) : '') : x.k === 'punch' ? 'Punch item' : 'Task') + '</small></span></div>'; }).join('');
  /* "Nothing to do" only when every read answered; a failure says so, with Retry */
  if(S.todo == null && !TODOP && S.lerr.todo) html += failHtml('todo', td.length ? 'Couldn’t load all of your tasks from the Cardinal app.' : 'Couldn’t load your tasks from the Cardinal app.');
  else if(S.todo == null) html += '<p class="tnone">Checking for tasks…</p>';
  else if(!html) html = '<p class="tnone">Nothing to do right now. Photos waiting for an OK, missing shots and your own tasks in the Cardinal app show up here.</p>';
  return html;
}
function agoDay(d){ var w = fmtDay(String(d).slice(0, 10) + 'T12:00:00'); return w === 'Today' || w === 'Yesterday' ? w.toLowerCase() : w; }
function renderHomeDesk(){
  var active = S.clients.filter(function(p){ return !offWord(p) && stepOf(p, S.evidence[p.id]) < 5; }).length, today = 0, fn = firstName();
  Object.keys(S.meta).forEach(function(k){ today += (S.meta[k] && S.meta[k].today) || 0; });
  todoSoon();   /* first, so To do says "Checking" while it reads (also again after a failed read) */
  app.innerHTML = '<main class="wrap dhome" id="home"><div class="hello"><h1>' + esc(greet() + (fn ? ', ' + fn : '')) + '</h1></div>' +
    '<p class="dsub">' + esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })) + ' · ' + active + (active === 1 ? ' active job' : ' active jobs') + ' · ' + today + (today === 1 ? ' photo' : ' photos') + ' added today</p>' +
    '<section class="hblock" aria-label="Jump back in"><div class="hsec"><h2>Jump back in</h2><span class="jarr"><button class="jbtn" data-jb="-1" aria-label="Scroll back">' + ICON.back + '</button><button class="jbtn" data-jb="1" aria-label="Scroll on">' + ICON.chev + '</button></span></div><div id="jumpbox">' + jumpHtml() + '</div></section>' +
    '<section class="hblock" aria-label="Newest photos"><div class="hsec"><h2>Newest photos</h2><button data-go="recents">View all ›</button></div><div id="newbox">' + newestHtml() + '</div></section>' +
    '<div class="dgrid2"><section class="card hbox" aria-label="Clients"><div class="hsec"><h2>Clients</h2><button id="seeAll" data-go="list">View all ' + S.clients.length + ' ›</button></div><div id="hclients">' + hClientsHtml() + '</div></section>' +
      '<section class="card hbox" aria-label="To do"><div class="hsec"><h2>To do</h2></div><div id="htodo">' + todoHtml() + '</div></section></div></main>' + tabbar();
  ensureCovers(); recentsSoon(); jumpArrows();
}
""")
h = sub(h, "async function openClient(pid, thenCamera, filt){\n", "async function openClient(pid, thenCamera, filt){\n  noteOpened(pid);   /* perch 18: for Jump back in */\n")
h = sub(h, "S.chat = []; S.q = ''; S.stage = '';\n", "S.chat = []; S.q = ''; S.stage = ''; S.todo = null; S.todoPart = null; TODOP = null; delete S.lerr.todo; S.chatDraft = {};\n")
# (Retry on To do's failure line reads the tasks again)
h = sub(h, "  if(k === 'pad'){ var bt = document.getElementById('padBtn');",
        "  if(k === 'todo'){ todoSoon(); var tb = document.getElementById('htodo'); if(tb && S.view === 'home') tb.innerHTML = todoHtml(); return; }   /* perch 18 */\n"
        "  if(k === 'pad'){ var bt = document.getElementById('padBtn');")
h = sub(h, "  var box = t.closest('#rec,#hupd') || document, by = {};", "  var box = t.closest('#rec,#hupd,#newbox') || document, by = {};")
h = sub(h, "label: box.id === 'hupd' ? 'Updates' : 'Recents', from: t };", "label: box.id === 'hupd' ? 'Updates' : box.id === 'newbox' ? 'Newest photos' : 'Recents', from: t };")
h = sub(h, "function renderRecents(){\n  S.view = 'recents';\n", "function renderRecents(){\n  S.view = 'recents'; markSeen();   /* perch 18: the Photos row's dot goes */\n")

# ---- 5 and 7. the client page's bar, Job details as the shot list, By shot as rows
h = cut(h, "function shotCount(p){", "async function loadRecents(){", r"""function shotHave(p){ var have = Object.assign({}, (S.meta[p.id] || {}).shots || {});
  qItems(p.id).forEach(function(m){ if(m.shot && !m.gone) have[m.shot] = 1; });   /* perch 15: a shot waiting to send counts */
  return have; }
function shotCount(p){ var need = shotsFor(p), have = shotHave(p); return { need: need.length, got: need.filter(function(x){ return have[x.key]; }).length }; }
""")
h = sub(h, "  app.innerHTML = '<main class=\"wrap\"><div class=\"top back\"><button class=\"iconbtn\" data-go=\"list\" data-back=\"1\" aria-label=\"Back\">' + ICON.back + '</button><h1>' + esc(titleOf(p)) + '</h1></div>' + pmetaHtml(p) +\n",
        "  /* perch 18 (audit 3.5): a slim bar that stays at the top: Back, the name, Call, Team chat */\n"
        "  app.innerHTML = '<main class=\"wrap\"><div class=\"top back cbar\" id=\"cbar\"><button class=\"iconbtn\" data-go=\"list\" data-back=\"1\" aria-label=\"Back\">' + ICON.back + '</button><h1>' + esc(titleOf(p)) + '</h1>' +\n"
        "    '<span class=\"cbtns\">' + (p.phone ? '<button class=\"cbtn\" id=\"callBar\" aria-label=\"Call ' + esc(titleOf(p)) + '\">' + ICON.phone + '</button>' : '') +\n"
        "    '<button class=\"cbtn\" data-go=\"chat\" aria-label=\"Team chat\">' + ICON.chat + '<span class=\"chatn ' + chatCls() + '\">' + chatNum() + '</span></button></span></div>' + pmetaHtml(p) +\n")
h = cut(h, "function renderProfileDesk(p){\n", "function shotBar(p){", r"""function renderProfileDesk(p){
  var has = !!place(p), c = shotCount(p), wait = tradesWaiting(p), td = new Date().toDateString(), mw = markWord();
  var qd = qShown(S.pid, S.photos, 'all', S.pgen).concat(S.photos);   /* perch 15: photos waiting to send count too */
  var last = qd.length ? (qd[0].taken_at || qd[0].created_at) : '';
  var today = qd.filter(function(x){ return new Date(x.created_at).toDateString() === td; }).length;
  if(S.gmode === 'shot' && !c.need && !wait.length) S.gmode = 'day';
  var fact = function(k, v){ return '<div class="fact"><span>' + k + '</span><b>' + esc(v) + '</b></div>'; };
  var tab = function(k, label, n){ return '<button class="dtab" role="tab" data-go="' + (k === 'shot' ? 'shots' : 'gallery') + '" aria-selected="' + (S.gmode === k) + '">' + label + (n != null ? ' <span>' + n + '</span>' : '') + '</button>'; };
  /* perch 18: the bar (Back, the name, Call, Team chat) stays at the top; below 1600px the status and the job details
     sit above the photos, as the chat is a page of its own there */
  app.innerHTML = '<main class="wrap dprof"><div class="dhead cbar" id="cbar"><button class="iconbtn" data-go="list" data-back="1" aria-label="Back">' + ICON.back + '</button>' +
    '<div class="dname"><h1>' + esc(titleOf(p)) + '</h1>' + pmetaHtml(p) + (has ? '<a class="addr" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + esc(laterOf(p) ? cityLine(p) : place(p)) + ICON.chev + '</a>' : '<span class="addr">No address yet</span>') + '</div>' +
    '<div class="dacts">' + (mw ? '<span class="marking" id="marking">Marking as ' + mw + '</span>' : '') + (p.phone ? '<button class="dbtn solid" id="call">' + ICON.phone + '<span class="lbl">Call</span></button>' : '') +
      '<button class="dbtn" id="chatBtn" data-go="chat">' + ICON.chat + 'Team chat<span class="chatn ' + chatCls() + '">' + chatNum() + '</span></button>' +
      '<button class="dbtn soon" data-soon="Texting from the company number" aria-disabled="true">' + ICON.text + 'Text</button>' +
      '<button class="dbtn soon" data-soon="Sending to the homeowner" aria-disabled="true">' + ICON.send + 'Send</button>' +
      (has ? '<a class="dbtn" href="' + esc(mapsUrl(p)) + '" target="_blank" rel="noopener">' + ICON.nav + 'Directions</a>' : '') + '</div></div>' +
    (chatDock() ? '' : '<div class="dinfo2" id="dinfo2">' + deskInfoHtml(p) + '</div>') +
    '<div class="facts">' + fact('Photos', S.lerr.photos ? 'Not loaded yet' : S.pbusy ? 'Loading…' : String(ptot())) + (c.need ? fact('Shot list', c.got + ' of ' + c.need + ' done') : '') + fact('Last photo', last ? ago(last) : 'None yet') + fact('Added today', String(today)) + '</div>' +
    '<div class="dtabs" role="tablist" aria-label="Photos">' + tab('day', 'Photos', ptot()) + (c.need || wait.length ? tab('shot', 'By shot', c.got + ' of ' + c.need) : '') + '<span class="sp"></span>' +
      '<button class="dbtn" id="upBtn">' + ICON.img + 'Upload</button><span class="dhint">or drop photos on this page</span></div>' +
    (S.gmode === 'shot' ? '<div id="gal">' + byShotHtml(p) + '</div>' : filtChips() + '<div id="gal">' + galleryHtml() + '</div>') + '</main>' + tabbar();
}
/* the job's status bar and its details: in the chat column on a wide screen, above the photos on a narrower computer.
   perch 18 (audit 3.5): Job details is the shot list with ticks (deck page 8), not the facts again */
function deskInfoHtml(p){
  var ev = S.evidence[p.id] || {};
  return '<section class="card status"><div class="row"><b>' + esc(offWord(p) || STEPS[stepOf(p, ev)]) + '</b><span>' + esc(tradeOf(p)) + '</span></div>' + barHtml(p, ev) +
    '<div class="trio"><button class="soon" data-soon="Inspection reports" aria-disabled="true">' + ICON.doc + 'Report</button><button class="soon" data-soon="Estimates" aria-disabled="true">' + ICON.brief + 'Estimate</button></div>' + showBtnHtml(p, ev) + pastColourHtml(p) + '</section>' +
    '<section class="ddet" aria-label="Job details"><h2>Job details</h2>' + jobShotsHtml(p) + '</section>';
}
function tickHtml(on){ return '<span class="tick' + (on ? ' on' : '') + '" role="img" aria-label="' + (on ? 'Done' : 'Not taken yet') + '">' + (on ? ICON.tick : '') + '</span>'; }
function noListHtml(wait){ return wait.length ? 'The ' + esc(wait.join(' and ').toLowerCase()) + ' shot list is not loaded yet.' : 'This job has no trade set in the Cardinal app, so it has no shot list.'; }
/* Job details: the shot list with a tick for each shot taken, "Missing" for the rest, and when the job was added */
function jobShotsHtml(p){
  var need = shotsFor(p), wait = tradesWaiting(p), have = shotHave(p), many = {}, last = '', got = 0, html = '';
  need.forEach(function(x){ many[x.trade] = 1; if(have[x.key]) got++; });
  var multi = Object.keys(many).length > 1;
  if(!need.length) html = '<div class="jnone">' + noListHtml(wait) + '</div>';
  else {
    html = '<div class="sdone"><b>Shot list</b><span>' + got + ' of ' + need.length + ' done</span></div>';
    need.forEach(function(x){
      if(multi && x.trade !== last){ html += '<div class="jtrade">' + esc(x.trade) + '</div>'; last = x.trade; }
      var on = !!have[x.key];
      html += '<div class="lrow jrow">' + tickHtml(on) + '<span class="stx">' + esc(x.label) + '</span>' + (on ? '' : '<span class="miss">Missing</span>') + '</div>'; });
    if(wait.length) html += '<div class="jnone">' + noListHtml(wait) + '</div>';
  }
  var dl = [p.created_at ? 'Added ' + agoDay(p.created_at) : '', p.updated_at ? 'last change ' + agoDay(p.updated_at) : ''].filter(Boolean).join(' · ');
  return html + (dl ? '<div class="jdates">' + esc(dl.charAt(0).toUpperCase() + dl.slice(1)) + '</div>' : '');
}
""")
h = cut(h, "function byShotHtml(p){\n", "function renderGallery(){", r"""/* perch 18 (deck page 8): By shot is one compact row per shot: a tick or an open circle, the name, the photos taken
   for it, or "Missing" and Take on the right (Upload at a computer); "N of M done" on top */
function byShotHtml(p){
  var need = shotsFor(p), wait = tradesWaiting(p);
  if(!need.length) return '<div class="empty">' + noListHtml(wait) + '</div>';
  var by = {}; shotAll().forEach(function(x){ (by[x.shot_key] = by[x.shot_key] || []).push(x); });
  var have = shotHave(p), many = {}, last = '', got = 0, cam = !noCam(), html = '';
  need.forEach(function(x){ many[x.trade] = 1; if((by[x.key] || []).length || have[x.key]) got++; });
  html = '<div class="sdone"><b>' + got + ' of ' + need.length + ' done</b><span>' + (got < need.length ? (need.length - got) + ' missing' : 'Every shot taken') + '</span></div>';
  need.forEach(function(x){
    if(Object.keys(many).length > 1 && x.trade !== last){ html += '<p class="trade">' + esc(x.trade) + '</p>'; last = x.trade; }
    var rows = by[x.key] || [], on = rows.length > 0 || !!have[x.key];
    html += '<div class="lrow srow">' + tickHtml(on) + '<span class="stx"><span class="sname">' + esc(x.label) + '</span>' + (rows.length ? '<span class="sn"> · ' + rows.length + '</span>' : '') + '</span>' +
      (rows.length ? '<span class="sth">' + rows.slice(0, cam ? 2 : 4).map(tile).join('') + '</span>' : '') +
      (on ? '' : '<span class="miss">Missing</span><button class="takeit" data-shot="' + esc(x.key) + '" aria-label="' + (cam ? 'Take: ' : 'Upload: ') + esc(x.label) + '">' + (cam ? ICON.cam + 'Take' : ICON.img + 'Upload') + '</button>') + '</div>';
  });
  if(wait.length) html += '<div class="empty">' + noListHtml(wait) + '</div>';
  return html;
}
""")
h = cut(h, "function openJobSheet(){\n", "function renderViewer(id, focusId){", r"""/* perch 18 (audit 3.5): Job details is the shot list with ticks (deck page 8), with a way to By shot while any is missing */
function openJobSheet(){
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p) return;
  closeOver(); scrim();
  var el = document.createElement('section'); el.className = 'pick'; el.id = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Job details');
  var c = shotCount(p);
  el.innerHTML = '<h3>Job details</h3>' + jobShotsHtml(p) + '<div style="height:14px"></div>' + (c.need > c.got ? '<button class="big solid" id="jobShots">' + ICON.list + 'Open By shot</button>' : '') + '<button class="big" id="jobClose">Close</button>';
  document.body.appendChild(el);
  var js = document.getElementById('jobShots'); if(js) js.onclick = function(){ closeOver(); go('shots'); };
  /* the sheet opens at its top (its title and "N of M done" in view); Close takes the focus without scrolling to it */
  var jc = document.getElementById('jobClose'); jc.onclick = closeOver;
  try{ jc.focus({ preventScroll: true }); }catch(e){ jc.focus(); }
  el.scrollTop = 0;
}
""")

# ---- 3. the chat docks only from 1600px with a mouse; below that it is a page
h = sub(h, "  var n = document.getElementById('chatcount'); if(n){ n.textContent = chatNum(); n.className = chatCls(); }\n",
        "  var n = document.getElementById('chatcount'); if(n){ n.textContent = chatNum(); n.className = chatCls(); }\n"
        "  [].forEach.call(document.querySelectorAll('.chatn'), function(x){ x.textContent = chatNum(); x.className = 'chatn ' + chatCls(); });   /* perch 18: the bar's count */\n")
h = sub(h, "function chatWanted(){ return isDesk() && !!S.user", "function chatWanted(){ return chatDock() && !!S.user")
h = sub(h, "  if(isDesk()) return renderProfile();\n  S.view = 'chat'; S.chatSig = '';\n", "  if(chatDock()) return renderProfile();\n  S.view = 'chat'; S.chatSig = '';\n")
h = sub(h, "  if(isDesk()){ chatRepaint(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); return; }\n",
        "  if(chatDock()){ chatRepaint(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); return; }\n")
h = sub(h, "[data-gmode],[data-shot],[data-mshow],#shoot,#upBtn,#libBtn,#earlier,#call,#menuBtn,#stageChip,#jobBtn,#addName,#njDesk');",
        "[data-gmode],[data-shot],[data-mshow],[data-jb],#shoot,#upBtn,#libBtn,#earlier,#call,#callBar,#menuBtn,#stageChip,#jobBtn,#addName,#njDesk');")
h = sub(h, "  if(t.id === 'njDesk') return openChooser(true);\n",
        "  if(t.id === 'njDesk') return openChooser(true);\n"
        "  /* perch 18: Jump back in's arrows; Team chat at a wide screen goes to the docked chat's box; the bar's Call shows\n"
        "     the number first and a second tap dials, as Call does */\n"
        "  if(t.dataset.jb){ if(t.getAttribute('aria-disabled') === 'true') return; var jr = document.getElementById('jump'); if(jr) jr.scrollBy({ left: (+t.dataset.jb) * Math.max(200, jr.clientWidth - 40), behavior: 'smooth' }); return; }\n"
        "  if(t.id === 'chatBtn' && chatDock()){ var cm = document.getElementById('chatmsg'); if(cm) cm.focus(); return; }\n"
        "  if(t.id === 'callBar'){ var pb = S.clients.find(function(x){ return x.id === S.pid; }); if(!pb || !pb.phone) return;\n"
        "    if(t.dataset.armed){ location.href = 'tel:' + String(pb.phone).replace(/[^\\d+]/g, ''); return; }\n"
        "    t.dataset.armed = '1'; return toast('Tap the phone again to call ' + pb.phone); }\n")
h = cut(h, "  /* perch 12: the computer's top search bar. From any page it opens Clients filtered, and the typing carries on. */\n", "  /* typing on Home carries the search into the full list */\n",
        "  /* perch 18: the computer's search is in the side panel (dqInput) */\n")
h = sub(h, "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); }).observe(app, { childList: true }); }catch(_o){}",
        "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); cbarSync(); }).observe(app, { childList: true }); }catch(_o){}")
h = sub(h, "else if(v === 'profile' || v === 'chat') renderProfile();", "else if(v === 'chat') renderChat(); else if(v === 'profile') renderProfile();")
h = sub(h, "if(DESK_MQ){ try{ DESK_MQ.addEventListener('change', rerender); }catch(_c){ try{ DESK_MQ.addListener(rerender); }catch(_c2){} } }\n",
        "/* perch 18, after the review: a message being typed in the Team chat survives the window crossing 1100 or 1600px (the\n"
        "   chat moving between the right-hand column and a page of its own), with its focus and caret */\n"
        "function mqRerender(){\n"
        "  var ta = document.getElementById('chatmsg'), had = !!ta && document.activeElement === ta, a0 = ta ? ta.selectionStart : 0, a1 = ta ? ta.selectionEnd : 0;\n"
        "  if(ta && S.pid) S.chatDraft[S.pid] = ta.value;\n"
        "  rerender(); paintChat();\n"
        "  var nt = document.getElementById('chatmsg'); if(nt && had){ nt.focus(); try{ nt.setSelectionRange(a0, a1); }catch(_s){} }\n"
        "}\n"
        "if(DESK_MQ){ try{ DESK_MQ.addEventListener('change', mqRerender); }catch(_c){ try{ DESK_MQ.addListener(mqRerender); }catch(_c2){} } }\n"
        "if(CHAT_MQ){ try{ CHAT_MQ.addEventListener('change', mqRerender); }catch(_c3){ try{ CHAT_MQ.addListener(mqRerender); }catch(_c4){} } }   /* perch 18 */\n")
# the draft is kept per client as it is typed (also across leaving the client and coming back) and goes when it is sent
h = sub(h, "function chatBoxHtml(){\n", "S.chatDraft = {};   /* perch 18: what is typed in each client's Team chat box, until it is sent */\n"
        "function chatDraftOf(){ return (S.pid && S.chatDraft[S.pid]) || ''; }\nfunction chatBoxHtml(){\n")
h = sub(h, "aria-label=\"Message the team\"></textarea>", "aria-label=\"Message the team\">' + esc(chatDraftOf()) + '</textarea>")
h = sub(h, "  root.addEventListener('submit', function(e){ e.preventDefault(); sendChat(); });\n",
        "  root.addEventListener('submit', function(e){ e.preventDefault(); sendChat(); });\n"
        "  root.addEventListener('input', function(e){ if(e.target.id === 'chatmsg' && S.pid) S.chatDraft[S.pid] = e.target.value; });   /* perch 18 */\n")
h = sub(h, "  if(ta) ta.value = ''; S.chatPhoto = null;\n", "  if(ta) ta.value = ''; delete S.chatDraft[pid]; S.chatPhoto = null;\n")

assert NBSP not in h
assert h.count(U) == U0 - 4, (h.count(U), U0)   # the escapes that went with the old desk Home (dots and arrows) and By shot's dot
assert not re.search(r'insurance|retail', h, re.I)
save(T_HTML, h)

# ------------------------------------------------------------------------------------------------ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'P18' not in g and 'perch 18' not in g
G_U0 = g.count(U)
# the fake database: the CRM's team list (made-up names) with __staff, and To do rows (made-up text) with __todo
g = sub(g, "        if (name === 'oc_colors') rows = oc.slice();\n",
        "        if (name === 'oc_colors') rows = oc.slice();\n"
        "        /* perch 18: the team list (made-up names) with __staff; a task, a reminder due, one not due, a task done and an\n"
        "           open punch item (made-up text) with __todo, for whoever is signed in */\n"
        "        if (name === 'team_profiles') rows = window.__staff ? [{ email: 'rep@cardinal.test', name: 'Robin Sample' }, { email: 'crew@cardinal.test', name: window.__staffRS ? 'Rory Sampleton' : 'Casey Testcrew' }, { email: 'theo@cardinalrenovations.net', name: 'Owner Sample' }] : [];\n"
        "        if (name === 'projects' && window.__fewClients) rows = rows.slice(0, window.__fewClients);\n"
        "        if (name === 'owner_tasks') rows = window.__todo ? [{ id: 't1', title: 'Order the sample boards', done: false, created_by: who() }, { id: 't2', title: 'A task already done', done: true, created_by: who() }, { id: 't3', title: 'Someone else task', done: false, created_by: 'other@cardinal.test' }] : [];\n"
        "        if (name === 'owner_reminders') rows = window.__todo ? [{ id: 'r1', text: 'Call the supplier back', remind_on: '2020-01-02', done_at: null, created_by: who() }, { id: 'r2', text: 'A reminder not due yet', remind_on: '2999-01-01', done_at: null, created_by: who() }] : [];\n"
        "        if (name === 'punch_items') rows = window.__todo ? [{ id: 'k1', project_id: 'a1', title: 'Touch up the drip edge', status: 'open', assigned_to: who() }, { id: 'k2', project_id: 'a1', title: 'A punch item done', status: 'done', assigned_to: who() }] : [];\n")
# (after the review) the team list and the To do reads can fail or hang like the others (__fail / __hang 'staff' and
# 'todo'), and __deny answers as PostgREST does when the database refuses a table (42501, permission denied)
g = sub(g, "name === 'past_installs_private' ? 'priv'\n          : name !== 'project_photos' ? ''",
        "name === 'past_installs_private' ? 'priv'\n          : name === 'team_profiles' ? 'staff' : /^(owner_tasks|owner_reminders|punch_items)$/.test(name) ? 'todo' : name !== 'project_photos' ? ''")
g = sub(g, "        if (kind && window.__fail && window.__fail[kind] > 0) { window.__fail[kind]--; return Promise.resolve({ data: null, error: { message: 'offline' }, count: null }).then(res); }\n",
        "        if (kind && window.__fail && window.__fail[kind] > 0) { window.__fail[kind]--; return Promise.resolve({ data: null, error: { message: 'offline' }, count: null }).then(res); }\n"
        "        if (kind && window.__deny && window.__deny[kind]) return Promise.resolve({ data: null, error: { code: '42501', message: 'permission denied for table ' + name, details: null, hint: null }, count: null, status: 403, statusText: 'Forbidden' }).then(res);\n")
g = sub(g, "b0.build === 'perch 17 · back button and photo viewer · 2026-12-05'", "b0.build === 'perch 18 · desk and look pass · 2026-12-05'")
# the checks perch 18 changes on purpose (Theo's direction and the audit), brought up to date
g = sub(g, "'Clients|Recents|Map|Checklists|To OK|Past jobs|Showcase|Cardinal app|Sign out', 'the menu lists Clients, Recents, Map, Checklists, To OK, Past jobs, Showcase, Sign out');",
        "'Home|Clients|Photos|Map|Checklists|To OK|Past jobs|Showcase|Back to the Cardinal app|Sign out', 'the menu lists Home, Clients, Photos, Map, Checklists, To OK, Past jobs, Showcase, Back to the Cardinal app, Sign out (perch 18: the rows of the computer side panel)');")
g = sub(g, r"/Roof \+ gutters/.test(await page.locator('#pick').innerText()), 'Job details opens a sheet with the work');",
        r"/Shot list\s*\d+ of 14 done/.test(await page.locator('#pick').innerText()), 'Job details opens a sheet with the shot list and its ticks (perch 18)');")
g = sub(g, "ok(/Old gutters, each run · missing/.test(", r"ok(/Old gutters, each run\s*Missing/.test(")
g = sub(g, "t = document.querySelector('.dtop').getBoundingClientRect();", "t = document.querySelector('.dhead').getBoundingClientRect();")
g = sub(g, "chips: d.querySelectorAll('.chip,[data-dsort]').length, sel: d.querySelectorAll('select,input').length", "chips: d.querySelectorAll('.chip,[data-dsort]').length, sel: d.querySelectorAll('select,input:not(#dq)').length")
g = sub(g, "p.gap <= 60 && p.mrows === 'Home|Clients|Recents|Map|Checklists|To OK|Past jobs|Showcase|Cardinal app|Sign out'), 'perch 16 (1): on a computer with a mouse, at 1194, 1440, 1720 and 3440, the side panel is the menu only: no Clients heading, no sort chips, no stage picker, no client names or addresses, the Work rows right under the name (as perch 10b)'",
        "p.gap <= 130 && p.mrows === 'Home|Clients|Photos|Map|Checklists|To OK|Past jobs|Showcase|Back to the Cardinal app|Sign out'), 'perch 16 (1): on a computer with a mouse, at 1194, 1440, 1720 and 3440, the side panel is the menu only: no Clients heading, no sort chips, no stage picker, no client names or addresses, the Work rows right under the name and the search box (perch 18)'")
g = sub(g, "top: document.querySelectorAll('.dtop #dq').length,", "top: document.querySelectorAll('#side #dq').length,")
g = sub(g, "'at a computer Home has no take-photo button: no bottom bar, a search bar on top, no camera on the client cards'",
        "'at a computer Home has no take-photo button: no bottom bar, the search in the side panel (perch 18), no camera on the client cards'")
g = cut(g, "  const h = await pg.evaluate(() => { const r = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const m = r('#home .dmain'), c = r('#home .dcol'), t = r('.dtop');\n",
        "  await pg.fill('#dq', 'birch'); await pg.waitForSelector('.ctable');\n", r"""  const h = await pg.evaluate(() => { const r = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const m = r('#home #hclients'), c = r('#home #htodo');
    return { bar: document.querySelectorAll('.tabbar').length, top: document.querySelectorAll('#side #dq').length === 1, cols: !!m && !!c && c.left >= m.right && Math.abs(c.top - m.top) < 60, heads: [...document.querySelectorAll('#home .hsec h2')].map(e => e.textContent).join('|'), todo: (document.getElementById('htodo') || {}).innerText || '', home: document.querySelectorAll('#side .mrow[data-go="home"][aria-current="page"]').length }; });
  ok(h.bar === 0 && h.top && h.home === 1, 'at a computer there is no bottom bar: the search is in the side panel (perch 18), and Home is a row in the side menu', h);
  ok(h.cols && h.heads === 'Jump back in|Newest photos|Clients|To do' && /Test Cedar/.test(h.todo), 'Home is Jump back in, Newest photos, then Clients beside To do (perch 18; Test Cedar, in progress, has shots missing)', h);
""")
g = sub(g, "det: [...document.querySelectorAll('#chat .ddet dt')].map(e => e.textContent).join('|'),", "det: (document.querySelector('#chat .ddet') || {}).innerText || '',")
g = sub(g, r"/Work\|Address\|Phone/.test(p.det) && /130/.test(p.facts) && /Shot list/.test(p.facts) && p.wide, 'a client page: name and buttons on top, a facts strip, and the status bar and job details laid out in the right column (no pop-up)'",
        r"/Shot list\s*0 of 14 done/.test(p.det) && /130/.test(p.facts) && /Shot list/.test(p.facts) && p.wide, 'a client page: name and buttons on top, a facts strip, and the status bar and job details (the shot list, perch 18) laid out in the right column (no pop-up)'")
g = cut(g, "  const bs = await pg.evaluate(() => { const t = [...document.querySelectorAll('.takeit')]; const tops = t.map(b => Math.round(b.getBoundingClientRect().top));\n",
        "  const sh = await pg.evaluate(() => ({ view: window.Perch.state.view,", r"""  const bs = await pg.evaluate(() => { const rows = [...document.querySelectorAll('#gal .srow')]; return { n: rows.length, take: document.querySelectorAll('#gal .srow .takeit').length, up: rows.filter(r => { const b = r.querySelector('.takeit'), rr = r.getBoundingClientRect(), br = b ? b.getBoundingClientRect() : null; return !!br && b.textContent.trim() === 'Upload' && rr.right - br.right <= 20; }).length, tall: Math.max(...rows.map(r => Math.round(r.getBoundingClientRect().height))), head: (document.querySelector('#gal .sdone b') || {}).textContent || '' }; });
  ok(bs.n === 14 && bs.take === 14 && bs.up === 14 && bs.tall <= 60 && bs.head === '0 of 14 done', 'at a computer By shot is one compact row per shot with Upload on the right, under "0 of 14 done" (perch 18, deck page 8)', bs);
""")
g = sub(g, "order.first === 'Home|Clients|Recents|Map' && order.list === 0 && order.out, 'the side panel puts Home, Clients, Recents and Map first,",
        "order.first === 'Home|Clients|Photos|Map' && order.list === 0 && order.out, 'the side panel puts Home, Clients, Photos and Map first,")
g = sub(g, "  const cp = await pg.evaluate(() => [...document.querySelectorAll('.dmain .hsec .chip')].map(b => parseFloat(getComputedStyle(b).paddingRight)));\n"
           "  ok(cp.length === 3 && cp.every(p => p >= 12), 'at a computer the Home chips keep their padding (the selected one does not touch its edge)', cp);\n",
        "  await pg.click('#side [data-go=\"list\"]'); await pg.waitForSelector('.dlist .chips .chip');\n"
        "  const cp = await pg.evaluate(() => [...document.querySelectorAll('.dlist .chips .chip')].map(b => parseFloat(getComputedStyle(b).paddingRight)));\n"
        "  ok(cp.length >= 3 && cp.every(p => p >= 12), 'at a computer the Clients chips keep their padding (the selected one does not touch its edge; perch 18: Home has no chips)', cp);\n")
g = cut(g, "  const uw = await pg.evaluate(() => { const c = document.querySelector('#home .dcol'), k = document.querySelector('#home .pcard');",
        "  await pg.close(); } catch (e) { ok(false, 'the 3440-wide Home check could not run: '", r"""  const uw = await pg.evaluate(() => { const m = document.querySelector('#home'), k = document.querySelector('#home .pcard'); if (!m || !k) return { missing: true }; const r = m.getBoundingClientRect(), cs = getComputedStyle(m); return { cw: Math.round(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), off: Math.round((r.left + r.right) / 2 - (340 + innerWidth) / 2), card: Math.round(k.getBoundingClientRect().width) }; });
  ok(!uw.missing && uw.cw <= 1410 && Math.abs(uw.off) <= 2 && uw.card >= 250 && uw.card <= 420, 'on a 3440-wide monitor Home is a centred middle column of at most 1400px (perch 18) and the client cards stay a sensible size', uw);
""")
g = sub(g, "await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload desk: '",
        "await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); await pg.addInitScript(WATCH); pg.on('pageerror', e => errs.push('p13g reload desk: '")

g = sub(g, "m.wrap[0] >= 340 && m.wrap[1] > 2800 && !m.scrim, 'at a desk the menu is a fixed side panel and the page takes the rest of the width'",
        "Math.abs(m.wrap[0] + m.wrap[1] / 2 - (340 + 3440) / 2) <= 2 && m.wrap[1] <= 1464 && !m.scrim, 'at a desk the menu is a fixed side panel and the page beside it is a centred column of at most 1400px (perch 18)'")
g = sub(g, "await pg.setViewportSize({ width: 1400, height: 900 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g desk: '",
        "await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(SEED13); pg.on('pageerror', e => errs.push('p13g desk: '")
g = sub(g, "for (const pt of [[700, 30], [150, 450], [1300, 450], [700, 885]]) {", "for (const pt of [[700, 30], [150, 450], [1300, 450], [700, 985]]) {")
g = sub(g, "o.look[0] === '1 \"Soon\" 11.5px 1', 'perch 14 (6): no Soon control is hidden (Checklists on Home, Checklists and Showcase in the menu, Text, Send, Report and Estimate on a client); none is faded and the tag reads \"Soon\" at 11.5px'",
        "o.look[0] === '1 \"Soon\" 12px 1', 'perch 14 (6): no Soon control is hidden (Checklists on Home, Checklists and Showcase in the menu, Text, Send, Report and Estimate on a client); none is faded and the tag reads \"Soon\" at 12px (perch 18: the six-size type scale)'")
g = sub(g, "await step('no-space job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick dl'); });",
        "await step('no-space job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick #jobClose'); });")

GATE18 = r"""
/* ================================ perch 18 (5 Dec 2026): the desk and look pass ================================
   Theo's direction (5 Dec): a menu on the left with no list of clients or addresses, the middle laid out like
   CompanyCam's (the layout only), room on the right of a wide monitor for the AI box; Home at a computer; the middle
   column at most 1400px and centred; the side panel's rows; the client page's slim bar; six text sizes and five corner
   shapes; By shot as rows; people by name. Only the gate's own made-up data. Interactions here never throw, so a build
   without perch 18 FAILS each check with what it found instead of stopping */
const P18 = pathToFileURL(file).href;
const SEED18 = () => { try { const t = Date.now(); localStorage.setItem('perch.opened.rep@cardinal.test', JSON.stringify([{ id: 'c3', at: new Date(t - 5 * 60e3).toISOString() }, { id: 'a1', at: new Date(t - 3 * 3600e3).toISOString() }])); } catch (e) {} };
const SEEN18 = () => { try { localStorage.setItem('perch.seen.rep@cardinal.test', '2000-01-01T00:00:00.000Z'); } catch (e) {} };
const ROWS18 = 'Home|Clients|Photos|Map|Checklists|To OK|Past jobs|Showcase|Back to the Cardinal app|Sign out';
const MROWS18 = (sel) => { const d = document.querySelector(sel); return d ? [...d.querySelectorAll('.mrow')].map(b => b.textContent.replace(/Soon|\d+/g, '').trim()).join('|') : ''; };
const HOME18 = (pg) => WAITF(pg, () => !!document.querySelector('#home .pcard') || !!document.querySelector('#home .crow'), null, 6000);
const MID18 = () => { const m = document.querySelector('main.wrap'); if (!m) return null; const r = m.getBoundingClientRect(), cs = getComputedStyle(m), right = innerWidth - (parseFloat(getComputedStyle(document.body).paddingRight) || 0);
  return { cw: Math.round(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), off: Math.round((r.left + r.right) / 2 - (340 + right) / 2), area: Math.round(right - 340) }; };
const BAR18 = () => { const b = document.getElementById('cbar'), f = document.getElementById('filts'); if (!b) return { bar: false, y: Math.round(scrollY) }; const r = b.getBoundingClientRect(), q = f ? f.getBoundingClientRect() : null;
  return { bar: true, y: Math.round(scrollY), top: Math.round(r.top), h: Math.round(r.height), back: !!b.querySelector('[data-back]'), name: (b.querySelector('h1') || {}).textContent || '', call: !!b.querySelector('#callBar,#call'), chat: !!b.querySelector('[data-go="chat"]'), ftop: q ? Math.round(q.top) : null, fgap: q ? Math.round(q.top - r.bottom) : null }; };
/* every text size on the screen (own text, input text and pseudo-element text) and every corner shape (each corner) */
const LOOK18 = () => { const sizes = {}, rad = {}, add = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const els = [...document.querySelectorAll('body *')].filter(e => !e.closest('.leaflet-container') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !/^(SCRIPT|STYLE|svg|path|circle|rect|line|polyline|polygon)$/i.test(e.tagName));
  els.forEach(e => { const cs = getComputedStyle(e), own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || (/^(INPUT|TEXTAREA)$/.test(e.tagName) && (e.value || e.placeholder));
    if (own) add(sizes, cs.fontSize);
    [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].forEach(v => { if (v && v !== '0px') add(rad, v); });
    ['::before', '::after'].forEach(ps => { const p = getComputedStyle(e, ps); if (!p.content || p.content === 'none' || p.content === 'normal') return; if (/[A-Za-z0-9]/.test(p.content.replace(/^["']|["']$/g, ''))) add(sizes, p.fontSize);
      if (p.display !== 'none') [p.borderTopLeftRadius, p.borderTopRightRadius, p.borderBottomRightRadius, p.borderBottomLeftRadius].forEach(v => { if (v && v !== '0px') add(rad, v); }); }); });
  return { sizes, rad }; };
const FAM18 = (sels) => sels.map(s => { const e = document.querySelector(s); return s + '=' + (e ? getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim() : 'none'); });
const ROWSIG18 = (sel) => { const e = document.querySelector(sel); if (!e) return sel + ':none'; const cs = getComputedStyle(e); return [cs.display, cs.alignItems, cs.borderTopLeftRadius, cs.minHeight, cs.paddingLeft, cs.borderTopWidth, cs.borderTopStyle, cs.backgroundColor, cs.fontSize].join(' '); };
const DOT18 = (sel) => { const e = document.querySelector(sel); if (!e) return null; const cs = getComputedStyle(e); return { bg: cs.backgroundColor, sh: cs.boxShadow }; };

/* 1. Theo's direction: the left panel is the menu only (navy, no client list, no addresses), no CompanyCam name
   anywhere, and a right-hand column kept ready for the AI box on a wide screen with a mouse (body.has-ai, about 380px) */
await RUN15('p18 direction', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 4000);
  o.a = await EV15(pg, () => { const d = document.getElementById('side'), bg = d ? getComputedStyle(d).backgroundColor : '', m = (bg.match(/[\d.]+/g) || []).map(Number);
    return { side: !!d, navy: m.length >= 3 && m[2] > m[0] && m[0] < 60 && m[1] < 70 && m[2] < 90, bg, list: d ? d.querySelectorAll('[data-pid],[data-dpid],.addr,.drow').length : -1, cc: /CompanyCam/i.test(document.body.innerText), title: document.title }; });
  o.ai = await EV15(pg, () => { document.body.classList.add('has-ai'); const r = parseFloat(getComputedStyle(document.body).paddingRight); document.body.classList.remove('has-ai'); return r; });
  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(250);
  o.ai1440 = await EV15(pg, () => { document.body.classList.add('has-ai'); const r = parseFloat(getComputedStyle(document.body).paddingRight); document.body.classList.remove('has-ai'); return r; });
}, { vp: DESK });
{ const o = LD['p18 direction'] || {}, a = o.a || {};
  ok(a.side && a.navy && a.list === 0 && !a.cc && !/CompanyCam/i.test(a.title || ''), 'perch 18 (1): Theo\'s direction: the left panel is a navy menu with no client list and no addresses, and the name CompanyCam appears nowhere (the layout only)', a);
  ok(o.ai === 380 && o.ai1440 === 0, 'perch 18 (1): a right-hand column is kept ready for the AI box (perch 21): body.has-ai keeps 380px on the right from 1600px wide with a mouse, and nothing below that; it is not set yet', { at1720: o.ai, at1440: o.ai1440 }); }

/* 2. Home at a computer: the greeting by first name, Jump back in (the clients opened last, with arrows), Newest photos
   (initials and how long ago; a tap opens the viewer, View all opens Recents), then Clients beside To do (only real
   rows: the made-up task, the reminder that is due and the open punch item; not the task done, the reminder not due,
   another person's task or the punch item done) */
await RUN15('p18 desk home', { __staff: true, __todo: true, __img17: true }, [SEED18], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); await HOME18(pg);
  await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length >= 8 && /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 6000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => { const q = s => document.querySelector(s), t = s => ((q(s) || {}).innerText || '').trim();
    const cards = [...document.querySelectorAll('#jumpbox .pcard')].map(b => ({ id: b.dataset.pid, small: ((b.querySelector('.pcap small') || {}).textContent || '').trim() }));
    const nb = [...document.querySelectorAll('#newbox .ph')], rows = [...document.querySelectorAll('#hclients .crow')], cl = q('#hclients'), td = q('#htodo');
    const sec = q('#newbox') && q('#newbox').closest('section');
    return { h1: t('#home h1'), heads: [...document.querySelectorAll('#home .hsec h2')].map(e => e.textContent).join('|'), cards: cards.slice(0, 3), ncards: cards.length, arrows: document.querySelectorAll('#home [data-jb]').length,
      nb: nb.length, nok: nb.filter(b => /^[A-Z]{2}$/.test(((b.querySelector('.nini') || {}).textContent || '').trim()) && !!b.querySelector('.nago')).length, ini: nb.slice(0, 3).map(b => (b.querySelector('.nini') || {}).textContent),
      viewAll: !!sec && !!sec.querySelector('[data-go="recents"]'), rows: rows.length,
      rowOk: rows.filter(r => r.querySelector('.cth') && ((r.querySelector('b') || {}).textContent || '').trim() && ((r.querySelector('small') || {}).textContent || '').trim() && ((r.querySelector('time') || {}).textContent || '').trim()).length,
      seeAll: t('#seeAll'), side: !!cl && !!td && td.getBoundingClientRect().left >= cl.getBoundingClientRect().right, todo: t('#htodo'), trows: document.querySelectorAll('#htodo .trow').length }; });
  o.s0 = await EV15(pg, () => { const j = document.getElementById('jump'); return j ? { left: j.scrollLeft, max: j.scrollWidth - j.clientWidth } : null; });
  await CLK15(pg, '#home [data-jb="1"]'); await pg.waitForTimeout(800);
  o.s1 = await EV15(pg, () => { const j = document.getElementById('jump'); return j ? j.scrollLeft : null; });
  await CLK15(pg, '#home [data-jb="-1"]'); await pg.waitForTimeout(800);
  o.s2 = await EV15(pg, () => { const j = document.getElementById('jump'); return j ? j.scrollLeft : null; });
  o.viewer = (await CLK15(pg, '#newbox .ph >> nth=0')) && await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(350);
  o.recents = (await CLK15(pg, 'section[aria-label="Newest photos"] [data-go="recents"]')) && await WAITF(pg, () => window.Perch.state.view === 'recents', null, 3000);
}, { vp: DESK });
{ const o = LD['p18 desk home'] || {}, a = o.a || {}, s0 = o.s0 || {};
  ok(/^Good (morning|afternoon|evening), Robin$/.test(a.h1 || '') && a.heads === 'Jump back in|Newest photos|Clients|To do', 'perch 18 (2a): Home at a computer greets the person by first name (from the team list) over Jump back in, Newest photos, Clients and To do', { h1: a.h1, heads: a.heads });
  ok(!!a.cards && a.cards.length >= 2 && a.cards[0].id === 'c3' && /^Opened /.test(a.cards[0].small) && a.cards[1].id === 'a1' && /^Opened /.test(a.cards[1].small) && a.ncards >= 5 && a.arrows === 2 && s0.max > 0 && o.s1 > s0.left && o.s2 < o.s1,
    'perch 18 (2b): Jump back in shows the clients this person opened last first (cover or initials, the name, "Opened 5 min ago"), and its arrows scroll the row on and back', { cards: a.cards, n: a.ncards, arrows: a.arrows, s0, s1: o.s1, s2: o.s2 });
  ok(a.nb >= 8 && a.nok === a.nb && a.viewAll && o.viewer === true && o.recents === true, 'perch 18 (2c): Newest photos is a strip with the uploader\'s initials and how long ago on each; a tap opens the viewer and View all opens Recents', { nb: a.nb, nok: a.nok, ini: a.ini, viewAll: a.viewAll, viewer: o.viewer, recents: o.recents });
  ok(a.rows >= 1 && a.rows <= 6 && a.rowOk === a.rows && /^View all 7/.test(a.seeAll || '') && a.side, 'perch 18 (2d): Clients (thumbnail, name, address, its last change; View all) sits beside To do', { rows: a.rows, rowOk: a.rowOk, seeAll: a.seeAll, side: a.side });
  const td = a.todo || '';
  ok(/Order the sample boards/.test(td) && /Call the supplier back/.test(td) && /Touch up the drip edge/.test(td) && /Test Cedar/.test(td) && !/A task already done|A reminder not due yet|Someone else task|A punch item done/.test(td) && a.trows === 4,
    'perch 18 (2d): To do holds only real rows: missing shots on a job in progress, and this person\'s own open task, due reminder and open punch item from the CRM; nothing done, not due or someone else\'s', { todo: td, rows: a.trows }); }
/* without the CRM's rows, To do has only what the photos say, and the greeting falls back to the email's first part */
await RUN15('p18 desk home plain', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => /Test Cedar/.test((document.getElementById('htodo') || {}).innerText || ''), null, 5000); await pg.waitForTimeout(400);
  o.a = await EV15(pg, () => ({ h1: ((document.querySelector('#home h1') || {}).textContent || '').trim(), trows: document.querySelectorAll('#htodo .trow').length, todo: ((document.getElementById('htodo') || {}).innerText || '').trim() }));
}, { vp: DESK });
{ const a = (LD['p18 desk home plain'] || {}).a || {};
  ok(/^Good (morning|afternoon|evening), Rep$/.test(a.h1 || '') && a.trows === 1 && /Test Cedar/.test(a.todo || '') && !/Order the sample boards/.test(a.todo || ''), 'perch 18 (2d): with nothing from the CRM, To do lists only the missing shots (no task is invented), and with no team name the greeting uses the email\'s first part', a); }
/* the phone's Home is unchanged */
await RUN15('p18 phone home', { __staff: true, __todo: true }, [SEED18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(400);
  o.a = await EV15(pg, () => ({ reel: !!document.getElementById('reel'), upd: !!document.getElementById('hupd'), bar: document.querySelectorAll('.tabbar').length, side: !!document.getElementById('side'), desk: document.querySelectorAll('#jumpbox,#newbox,#htodo,#hclients').length }));
}, { touch: true });
{ const a = (LD['p18 phone home'] || {}).a || {};
  ok(a.reel && a.upd && a.bar === 1 && !a.side && a.desk === 0, 'perch 18 (2): the phone\'s Home is as it was (the client cards, Updates, the bottom bar), with none of the computer\'s Home', a); }

/* 3. the middle column is at most about 1400px and centred at 1440, 1720, 2560 and 3440 (Home and a client), photo
   tiles at 3440 at least as big as at 1440, sheets centred, the chat docked only from 1600px with a mouse, an iPad the
   phone's layout */
for (const w of [1440, 1720, 2560, 3440]) {
  await RUN15('p18 middle ' + w, { __img17: true }, [], async (pg, o, c) => {
    await c.route('https://img17.test/**', IMG17);
    await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length > 3, null, 4000); await pg.waitForTimeout(300);
    o.home = await EV15(pg, MID18);
    o.nthumb = await EV15(pg, () => { const t = document.querySelector('#newbox .ph'); return t ? Math.round(t.getBoundingClientRect().width) : 0; });
    await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(400);
    o.client = await EV15(pg, MID18);
    o.thumb = await EV15(pg, () => { const t = document.querySelector('#gal .ph'); return t ? Math.round(t.getBoundingClientRect().width) : 0; });
    o.chat = await EV15(pg, () => ({ dock: document.body.classList.contains('has-chat') && !!document.querySelector('#chat .chatlist'), info: !!document.querySelector('#dinfo2 .ddet') }));
  }, { vp: { width: w, height: 1000 } });
}
{ const M = {}; [1440, 1720, 2560, 3440].forEach(w => { M[w] = LD['p18 middle ' + w] || {}; });
  const bad = Object.keys(M).filter(w => { const x = M[w]; return !x.home || !x.client || x.home.cw > 1410 || Math.abs(x.home.off) > 2 || x.client.cw > 1410 || Math.abs(x.client.off) > 2; });
  ok(bad.length === 0, 'perch 18 (3): at 1440, 1720, 2560 and 3440 the middle column (Home and a client) is at most about 1400px wide and centred in the space beside the menu', Object.fromEntries(Object.keys(M).map(w => [w, { home: M[w].home, client: M[w].client }])));
  ok(M[3440].thumb > 0 && M[3440].thumb >= M[1440].thumb && M[3440].nthumb > 0 && M[3440].nthumb >= M[1440].nthumb, 'perch 18 (3): photo tiles at 3440 are never smaller than at 1440 (a client\'s photos and Newest photos)', { gal: [M[1440].thumb, M[3440].thumb], newest: [M[1440].nthumb, M[3440].nthumb] });
  const ch = [1440, 1720, 2560, 3440].map(w => (M[w].chat || {}));
  ok(!ch[0].dock && ch[0].info && ch[1].dock && !ch[1].info && ch[2].dock && ch[3].dock, 'perch 18 (3): the Team chat docks on the right only from 1600px wide with a mouse; at 1440 the status and the job details sit above the photos and the chat is a page', ch); }
await RUN15('p18 chat page 1440', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000);
  o.go = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => window.Perch.state.view === 'chat', null, 3000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ view: window.Perch.state.view, foot: !!document.querySelector('.chatfoot #chatmsg'), dock: document.body.classList.contains('has-chat'), side: !!document.getElementById('side') }));
}, { vp: { width: 1440, height: 900 } });
{ const o = LD['p18 chat page 1440'] || {}, a = o.a || {};
  ok(o.go && a.view === 'chat' && a.foot && !a.dock && a.side, 'perch 18 (3): at 1440 Team chat opens the chat as its own page, with its message box, beside the menu', o); }
await RUN15('p18 sheet centred', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#showBtn'), null, 6000);
  await CLK15(pg, '#showBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(400);
  o.a = await EV15(pg, () => { const p = document.getElementById('pick'); if (!p) return null; const r = p.getBoundingClientRect(); return { off: Math.round((r.left + r.right) / 2 - innerWidth / 2), w: Math.round(r.width), gapBottom: Math.round(innerHeight - r.bottom), top: Math.round(r.top) }; });
}, { vp: DESK });
{ const a = (LD['p18 sheet centred'] || {}).a || {};
  ok(Math.abs(a.off) <= 2 && a.w <= 520 && a.top > 20 && a.gapBottom > 20, 'perch 18 (3): at a computer a sheet (Show a customer) is a centred box, not a strip along the bottom', a); }
await RUN15('p18 ipad', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(300);
  o.home = await EV15(pg, () => ({ side: !!document.getElementById('side'), menu: !!document.getElementById('menuBtn') && getComputedStyle(document.getElementById('menuBtn')).display !== 'none', bar: document.querySelectorAll('.tabbar').length, reel: !!document.getElementById('reel') }));
  await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.client = await EV15(pg, () => ({ dock: document.body.classList.contains('has-chat'), chat: !!document.querySelector('#chat .chatlist'), row: !!document.querySelector('.chatrow'), shoot: !!document.getElementById('shoot') }));
}, IPAD17);
{ const o = LD['p18 ipad'] || {}, h = o.home || {}, cl = o.client || {};
  ok(!h.side && h.menu && h.bar === 1 && h.reel && !cl.dock && !cl.chat && cl.row && cl.shoot, 'perch 18 (3): an iPad (1194x834, touch) keeps the phone\'s layout: no side panel, the bottom bar and camera, the chat a row on the client page', o); }

/* 4. the side panel: the person, the search box, then the rows in order, Back to the Cardinal app and Sign out at the
   bottom in view at 1720x1000; the search filters Clients and keeps the typing; a dot on Photos when something is new;
   the phone's menu has the same rows */
await RUN15('p18 panel', { __staff: true }, [SEEN18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 4000); await pg.waitForTimeout(500);
  o.p = await EV15(pg, () => { const d = document.getElementById('side'); if (!d) return null; const r = s => { const e = d.querySelector(s); return e ? e.getBoundingClientRect() : null; };
    const who = r('.who'), q = r('#dq'), first = r('.mrow'), so = r('[data-go="signout"]'), crm = r('#toCrm');
    return { who: ((d.querySelector('.who b') || {}).textContent || '').trim(), av: ((d.querySelector('.who .av') || {}).textContent || '').trim(), ph: (d.querySelector('#dq') || {}).placeholder || '',
      order: !!who && !!q && !!first && who.bottom <= q.top + 1 && q.bottom <= first.top + 1, sign: so ? [Math.round(so.top), Math.round(so.bottom)] : null, crm: crm ? [Math.round(crm.top), Math.round(crm.bottom)] : null, h: innerHeight, scroll: d.scrollTop,
      list: d.querySelectorAll('[data-pid],[data-dpid],.addr').length, dot: !!d.querySelector('.mrow[data-go="recents"] .ndot') }; });
  o.rows = await EV15(pg, MROWS18, '#side');
  await CLK15(pg, '#side #dq'); await pg.keyboard.type('ced', { delay: 40 }); await pg.waitForTimeout(400);
  o.q1 = await EV15(pg, () => ({ view: window.Perch.state.view, rows: document.querySelectorAll('.ctable tbody tr').length, focus: (document.activeElement || {}).id || '', val: (document.getElementById('dq') || {}).value }));
  await pg.keyboard.type('ar', { delay: 40 }); await pg.waitForTimeout(300);
  o.q2 = await EV15(pg, () => ({ view: window.Perch.state.view, rows: document.querySelectorAll('.ctable tbody tr').length, focus: (document.activeElement || {}).id || '', val: (document.getElementById('dq') || {}).value }));
  await CLK15(pg, '#side [data-go="recents"]'); await WAITF(pg, () => window.Perch.state.view === 'recents', null, 3000); await pg.waitForTimeout(400);
  o.dot2 = await EV15(pg, () => !!document.querySelector('#side .mrow[data-go="recents"] .ndot'));
}, { vp: DESK });
{ const o = LD['p18 panel'] || {}, p = o.p || {};
  ok(p.who === 'Robin Sample' && p.av === 'RS' && p.ph === 'Name, address or phone' && p.order && o.rows === ROWS18 && p.list === 0, 'perch 18 (4): the side panel is the avatar and name, the search box "Name, address or phone", then Home, Clients, Photos, Map, Checklists, To OK, Past jobs, Showcase, Back to the Cardinal app and Sign out; no client list, no addresses', { p, rows: o.rows });
  ok(!!p.sign && p.sign[0] >= 0 && p.sign[1] <= p.h && !!p.crm && p.crm[0] >= 0 && p.crm[1] <= p.h && p.scroll === 0, 'perch 18 (4): at 1720x1000 Back to the Cardinal app and Sign out are pinned at the bottom of the panel and in view without scrolling', { sign: p.sign, crm: p.crm, h: p.h, scroll: p.scroll });
  const q1 = o.q1 || {}, q2 = o.q2 || {};
  ok(q1.view === 'list' && q1.rows === 1 && q1.focus === 'dq' && q1.val === 'ced' && q2.rows === 1 && q2.focus === 'dq' && q2.val === 'cedar', 'perch 18 (4): typing in the panel\'s search opens Clients filtered and the typing carries on in the box', { q1, q2 });
  ok(p.dot === true && o.dot2 === false, 'perch 18 (4): Photos carries a dot while a photo is newer than the last visit, and opening Photos clears it', { before: p.dot, after: o.dot2 }); }
await RUN15('p18 phone menu', { __staff: true }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(500); await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await pg.waitForTimeout(300);
  o.rows = await EV15(pg, MROWS18, '#drawer');
  o.a = await EV15(pg, () => { const d = document.getElementById('drawer'); return d ? { who: ((d.querySelector('.who b') || {}).textContent || '').trim(), av: ((d.querySelector('.who .av') || {}).textContent || '').trim(), dot: !!d.querySelector('.ndot'), list: d.querySelectorAll('[data-pid],[data-dpid],.addr').length } : null; });
}, { touch: true });
{ const o = LD['p18 phone menu'] || {}, a = o.a || {};
  ok(o.rows === ROWS18 && a.who === 'Robin Sample' && a.av === 'RS' && a.dot === false && a.list === 0, 'perch 18 (4): the phone\'s menu has the same rows in the same order, the person by name, and (on a first visit) no dot on Photos', { rows: o.rows, a }); }

/* 5. the client page: a slim bar (Back, the name, Call, Team chat) that stays at the top, the photo filters pinned
   under it, after scrolling 2000px; Job details is the shot list with ticks */
/* (after the review) which Call and Team chat controls are on the screen, and whether Job details opened at its top */
const VIS18 = () => { const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight; };
  return { call: [...document.querySelectorAll('#callBar,#call')].filter(vis).map(e => e.id), chat: [...document.querySelectorAll('#app [data-go="chat"]')].filter(vis).length,
    badge: [...document.querySelectorAll('#app .chatn,#app #chatcount')].filter(vis).length, barBtns: [...document.querySelectorAll('#cbar .cbtn')].filter(vis).length }; };
const JOBTOP18 = () => { const p = document.getElementById('pick'); if (!p) return null; const pr = p.getBoundingClientRect(), bot = Math.min(pr.bottom, innerHeight);
  const inv = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= pr.top - 1 && r.top >= -1 && r.bottom <= bot + 1; };
  return { st: Math.round(p.scrollTop), h3: inv(p.querySelector('h3')), sdone: inv(p.querySelector('.sdone')), focus: (document.activeElement || {}).id || '' }; };
await RUN15('p18 phone bar', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.top = await EV15(pg, BAR18); o.vis0 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 2000)).catch(() => {}); await pg.waitForTimeout(500);
  o.down = await EV15(pg, BAR18); o.vis1 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 0)).catch(() => {}); await pg.waitForTimeout(300);
  await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(300);
  o.job = await EV15(pg, () => { const p = document.getElementById('pick'); return p ? { rows: p.querySelectorAll('.jrow').length, ticks: p.querySelectorAll('.jrow .tick').length, done: ((p.querySelector('.sdone') || {}).innerText || '').replace(/\s+/g, ' ').trim(), dl: p.querySelectorAll('dl').length, miss: p.querySelectorAll('.jrow .miss').length } : null; });
  o.jtop = await EV15(pg, JOBTOP18);
}, { touch: true });
{ const o = LD['p18 phone bar'] || {}, t = o.top || {}, d = o.down || {}, j = o.job || {}, v0 = o.vis0 || {}, v1 = o.vis1 || {}, jt = o.jtop || {};
  ok(t.bar && t.back && t.name === 'Test Alder' && t.call && t.chat && d.y >= 1500 && Math.abs(d.top) <= 1 && d.ftop != null && Math.abs(d.fgap) <= 2, 'perch 18 (5): on a phone the client page has a slim bar (Back, the name, Call, Team chat) that stays at the top after scrolling 2000px, with the photo filters pinned right under it', { top: t, down: d });
  ok((v0.call || []).join() === 'call' && v0.chat === 1 && v0.badge <= 1 && v0.barBtns === 0 && (v1.call || []).join() === 'callBar' && v1.barBtns === 2 && v1.chat === 1,
    'perch 18 (5, after the review): on a phone one Call and one Team chat are on the screen at a time: at the top the page\'s own Call and Team chat row (the bar\'s are not shown), and once they have gone up under the bar, the bar\'s', { top: v0, scrolled: v1 });
  ok(j.rows === 14 && j.ticks === 14 && j.miss === 14 && j.done === 'Shot list 0 of 14 done' && j.dl === 0, 'perch 18 (5): Job details is the shot list with a tick or an open circle per shot and "0 of 14 done", not the facts again', j);
  ok(jt.st === 0 && jt.h3 && jt.sdone && jt.focus === 'jobClose', 'perch 18 (5, after the review): on a phone Job details opens at its top, its title and "Shot list 0 of 14 done" in view (Close has the focus without scrolling to it)', jt); }
await RUN15('p18 ipad bar', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.vis0 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 2000)).catch(() => {}); await pg.waitForTimeout(500);
  o.vis1 = await EV15(pg, VIS18);
  await pg.evaluate(() => scrollTo(0, 0)).catch(() => {}); await pg.waitForTimeout(300);
  await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(300);
  o.jtop = await EV15(pg, JOBTOP18);
}, IPAD17);
{ const o = LD['p18 ipad bar'] || {}, v0 = o.vis0 || {}, v1 = o.vis1 || {}, jt = o.jtop || {};
  ok((v0.call || []).join() === 'call' && v0.chat === 1 && v0.barBtns === 0 && (v1.call || []).join() === 'callBar' && v1.barBtns === 2 && v1.chat === 1 && jt.st === 0 && jt.h3 && jt.sdone,
    'perch 18 (5, after the review): on an iPad too, one Call and one Team chat at a time, and Job details opens at its top', { top: v0, scrolled: v1, job: jt }); }
await RUN15('p18 desk bar', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.top = await EV15(pg, BAR18);
  await pg.evaluate(() => scrollTo(0, 2000)).catch(() => {}); await pg.waitForTimeout(500);
  o.down = await EV15(pg, BAR18);
  o.det = await EV15(pg, () => ({ rows: document.querySelectorAll('#chat .ddet .jrow').length, done: ((document.querySelector('#chat .ddet .sdone') || {}).innerText || '').replace(/\s+/g, ' ').trim(), dl: document.querySelectorAll('#chat .ddet dl').length }));
}, { vp: DESK });
{ const o = LD['p18 desk bar'] || {}, t = o.top || {}, d = o.down || {}, j = o.det || {};
  ok(t.bar && t.back && t.name === 'Test Alder' && t.call && t.chat && d.y >= 1500 && Math.abs(d.top) <= 1 && d.ftop != null && Math.abs(d.fgap) <= 2, 'perch 18 (5): at a computer the client\'s bar (Back, the name, Call, Team chat) stays at the top after scrolling 2000px, with the photo filters pinned right under it', { top: t, down: d });
  ok(j.rows === 14 && j.done === 'Shot list 0 of 14 done' && j.dl === 0, 'perch 18 (5): at a computer the job details beside the photos are the shot list with ticks', j); }

/* 6. type and shape: at most six text sizes, none under 11px; at most five corner shapes; Archivo for headings and card
   titles, Figtree for the rest; one row style for Team chat, the Shot list, Job details and By shot; Lost a hollow ring;
   the stage control and any select in the app's font */
await RUN15('p18 look phone', { __staff: true, __shots17: true }, [], async (pg, o) => {
  const S = {}, R = {}, take = async (k) => { const x = await EV15(pg, LOOK18); if (x && x.sizes) { Object.entries(x.sizes).forEach(([a, n]) => { S[a] = (S[a] || 0) + n; }); Object.entries(x.rad).forEach(([a, n]) => { R[a] = (R[a] || 0) + n; }); } else o.err = (o.err || []).concat(k); };
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(400); await take('home');
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await pg.waitForTimeout(300); await take('menu'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('.card.client'), null, 4000); await pg.waitForTimeout(300); await take('list');
  o.fam = await EV15(pg, FAM18, ['#app h1', '.client b', '#stageChip', '.chips .chip']);
  o.lost = await EV15(pg, DOT18, '[data-card="e5"] .stage i'); o.lead = await EV15(pg, DOT18, '[data-card="b2"] .stage i');
  await CLK15(pg, '#stageChip'); await WAITF(pg, () => !!document.querySelector('#pick .opt'), null, 3000); await pg.waitForTimeout(300); await take('stage sheet');
  o.slost = await EV15(pg, DOT18, '#pick .opt[data-stage="Lost"] i'); o.shold = await EV15(pg, DOT18, '#pick .opt[data-stage="On hold"] i');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await CLK15(pg, '.card.client .open[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300); await take('client');
  o.fam2 = await EV15(pg, FAM18, ['#app h1', 'body']);
  o.sig = {}; o.sig.chatrow = await EV15(pg, ROWSIG18, '.chatrow'); o.sig.clbar = await EV15(pg, ROWSIG18, '.clbar');
  await CLK15(pg, '#jobBtn'); await WAITF(pg, () => !!document.getElementById('pick'), null, 3000); await pg.waitForTimeout(300); await take('job details');
  o.sig.jrow = await EV15(pg, ROWSIG18, '#pick .jrow'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await CLK15(pg, '.clbar'); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300); await take('by shot');
  o.sig.srow = await EV15(pg, ROWSIG18, '#gal .srow');
  o.S = S; o.R = R;
  o.sel = await EV15(pg, () => [...document.styleSheets].some(s => { let rs = []; try { rs = [...s.cssRules]; } catch (e) {} return rs.some(r => r.selectorText && /(^|,)\s*select\s*(,|$)/.test(r.selectorText) && (r.style.fontFamily === 'inherit' || r.style.getPropertyValue('font') === 'inherit')); }));
  o.selects = await EV15(pg, () => document.querySelectorAll('select').length);
}, { touch: true });
await RUN15('p18 look desk', { __staff: true, __img17: true }, [SEED18], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  const S = {}, R = {}, take = async (k) => { const x = await EV15(pg, LOOK18); if (x && x.sizes) { Object.entries(x.sizes).forEach(([a, n]) => { S[a] = (S[a] || 0) + n; }); Object.entries(x.rad).forEach(([a, n]) => { R[a] = (R[a] || 0) + n; }); } else o.err = (o.err || []).concat(k); };
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length > 3, null, 4000); await pg.waitForTimeout(400); await take('home');
  o.fam = await EV15(pg, FAM18, ['#home h1', '#home h2', '.pcard .pcap b', '.crow b', '#home .dsub', '.crow small']);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.ctable'), null, 4000); await pg.waitForTimeout(300); await take('list');
  o.fam2 = await EV15(pg, FAM18, ['.ctable .tname > span:nth-child(2)', '.ctable td']);
  o.lost = await EV15(pg, DOT18, '.ctable tr[data-pid="e5"] .stage i'); o.lead = await EV15(pg, DOT18, '.ctable tr[data-pid="b2"] .stage i');
  await CLK15(pg, '.ctable button.tname[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(400); await take('client');
  await CLK15(pg, '.dtabs [data-go="shots"]'); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300); await take('by shot');
  await CLK15(pg, '#side [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000); await pg.waitForTimeout(300); await take('recents');
  o.fam3 = await EV15(pg, FAM18, ['.rec .l1 b', '.rec .l1 small']);
  o.S = S; o.R = R;
}, { vp: DESK });
{ const P = LD['p18 look phone'] || {}, D = LD['p18 look desk'] || {}, S = {}, R = {};
  [P, D].forEach(x => { Object.entries(x.S || {}).forEach(([a, n]) => { S[a] = (S[a] || 0) + n; }); Object.entries(x.R || {}).forEach(([a, n]) => { R[a] = (R[a] || 0) + n; }); });
  const sz = Object.keys(S).map(parseFloat).sort((a, b) => a - b), rk = Object.keys(R);
  ok(sz.length > 0 && sz.length <= 6 && sz[0] >= 11 && !P.err && !D.err, 'perch 18 (6): across Home, the menu, Clients, the stage sheet, a client, Job details, By shot and Recents (phone and computer) the text uses at most six sizes, none under 11px', { sizes: S, err: [P.err, D.err] });
  ok(rk.length > 0 && rk.length <= 5, 'perch 18 (6): and at most five corner shapes (8px the main one)', R);
  const fam = [].concat(P.fam || [], P.fam2 || [], D.fam || [], D.fam2 || [], D.fam3 || []), head = /^(#app h1|\.client b|#home h1|#home h2|\.pcard \.pcap b|\.crow b|\.ctable \.tname > span:nth-child\(2\)|\.rec \.l1 b)=/;
  const wrong = fam.filter(f => head.test(f) ? !/=Archivo$/.test(f) : !/=Figtree$/.test(f));
  ok(fam.length >= 12 && wrong.length === 0, 'perch 18 (6): headings and card titles are Archivo, everything else Figtree, the stage control included', { wrong, fam });
  const sig = P.sig || {}, vals = ['chatrow', 'clbar', 'jrow', 'srow'].map(k => sig[k]);
  ok(vals.every(v => v && !/:none$/.test(v)) && new Set(vals).size === 1, 'perch 18 (6): Team chat, the Shot list, Job details\' rows and By shot\'s rows share one row style', sig);
  const ring = (d) => !!d && /rgba\(0, 0, 0, 0\)|transparent/.test(d.bg) && /inset/.test(d.sh || ''), solid = (d) => !!d && !/rgba\(0, 0, 0, 0\)|transparent/.test(d.bg);
  ok(ring(P.lost) && ring(D.lost) && ring(P.slost) && solid(P.lead) && solid(D.lead) && solid(P.shold), 'perch 18 (6): Lost is a hollow ring (cards, the table, the stage sheet), so it never matches Lead\'s or On hold\'s grey dot', { phone: P.lost, desk: D.lost, sheet: P.slost, lead: P.lead, hold: P.shold });
  ok(P.sel === true, 'perch 18 (6): any select uses the app\'s font (the font rule covers select; there is no select today: ' + P.selects + ')', { rule: P.sel, selects: P.selects }); }

/* 7. By shot as compact rows: a tick or an open circle, the name, "Missing", Take on the right (Upload at a computer),
   "N of M done" on top, 14 shots in about 950px on a phone */
await RUN15('p18 by shot rows', { __shots17: true }, [], async (pg, o) => {
  const RD = () => { const g = document.getElementById('gal'); if (!g) return null; const rows = [...g.querySelectorAll('.srow')];
    return { n: rows.length, tall: rows.length ? Math.max(...rows.map(r => Math.round(r.getBoundingClientRect().height))) : 0, head: ((g.querySelector('.sdone b') || {}).textContent || '').trim(), on: g.querySelectorAll('.srow .tick.on').length,
      take: rows.filter(r => { const b = r.querySelector('.takeit'), rr = r.getBoundingClientRect(), br = b && b.getBoundingClientRect(); return !!br && b.textContent.trim() === 'Take' && rr.right - br.right <= 20 && !!r.querySelector('.miss') && !!r.querySelector('.tick:not(.on)'); }).length,
      gh: Math.round(g.getBoundingClientRect().height) }; };
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '#seeAll'); await WAITF(pg, () => !!document.querySelector('.card.client'), null, 4000);
  await CLK15(pg, '.card.client .open[data-pid="c3"]'); await WAITF(pg, () => !!document.querySelector('.clbar'), null, 5000); await CLK15(pg, '.clbar'); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300);
  o.c3 = await EV15(pg, RD);
  await pg.evaluate(() => history.back()).catch(() => {}); await pg.waitForTimeout(400); await pg.evaluate(() => history.back()).catch(() => {}); await pg.waitForTimeout(400);
  await CLK15(pg, '.card.client .open[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('.clbar'), null, 5000); await CLK15(pg, '.clbar'); await WAITF(pg, () => !!document.querySelector('#gal .takeit'), null, 4000); await pg.waitForTimeout(300);
  o.a1 = await EV15(pg, RD);
}, { touch: true });
{ const o = LD['p18 by shot rows'] || {}, c = o.c3 || {}, a = o.a1 || {};
  ok(c.n === 14 && c.tall <= 60 && c.head === '0 of 14 done' && c.take === 14 && c.gh >= 850 && c.gh <= 1050, 'perch 18 (7): By shot is one compact row per shot (an open circle, the name, "Missing", Take on the right) under "0 of 14 done"; 14 shots take about 950px on a phone', c);
  ok(a.n === 14 && a.on === 3 && a.head === '3 of 14 done' && a.take === 11, 'perch 18 (7): a shot that has its photo shows a tick and no Take, and the count on top says "3 of 14 done"', a); }

/* 8. people by name: the CRM's team list gives the name (made-up names here), two-letter initials, and with no name
   the email's first part, capitalised; never an email address */
await RUN15('p18 names', { __staff: true, __img17: true }, [], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => !!document.querySelector('#hupd .rec'), null, 5000); await pg.waitForTimeout(300);
  o.upd = await EV15(pg, () => ({ txt: ((document.getElementById('hupd') || {}).innerText || ''), ini: [...document.querySelectorAll('#hupd .rec .av')].map(e => e.textContent) }));
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000); await pg.waitForTimeout(300);
  o.rec = await EV15(pg, () => ({ txt: ((document.getElementById('rec') || {}).innerText || ''), ini: [...document.querySelectorAll('#rec .rec .av')].map(e => e.textContent) }));
  await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await CLK15(pg, '#drawer [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.card.client'), null, 4000);
  await CLK15(pg, '.card.client .open[data-pid="a1"]'); await WAITF(pg, () => document.querySelectorAll('#gal .ph').length > 3, null, 6000); await pg.waitForTimeout(300);
  o.tile = await EV15(pg, () => ((document.querySelector('#gal .ph') || {}).getAttribute ? document.querySelector('#gal .ph').getAttribute('aria-label') : ''));
  await CLK15(pg, '.chatrow'); await WAITF(pg, () => document.querySelectorAll('#chatlist .msg,#chatlist [data-mid],#chatlist > *').length > 0, null, 4000); await pg.waitForTimeout(400);
  o.chat = await EV15(pg, () => ((document.getElementById('chatlist') || {}).innerText || ''));
}, { touch: true });
await RUN15('p18 names today', { __staff: true }, [], async (pg, o) => {
  await pg.goto(P18 + '?wide'); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 6000); await pg.waitForTimeout(300);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('[data-sort="today"]'), null, 5000);
  await CLK15(pg, '[data-sort="today"]'); await WAITF(pg, () => /Crew on site/.test(document.body.innerText) && /Appointments today/.test(document.body.innerText), null, 5000); await pg.waitForTimeout(400);
  o.today = await EV15(pg, () => ((document.querySelector('main.wrap') || {}).innerText || ''));
}, { vp: DESK });
await RUN15('p18 names plain', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '#menuBtn'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 3000); await CLK15(pg, '#drawer [data-go="recents"]'); await WAITF(pg, () => !!document.querySelector('#rec .rec'), null, 4000); await pg.waitForTimeout(300);
  o.rec = await EV15(pg, () => ({ txt: ((document.getElementById('rec') || {}).innerText || ''), ini: [...document.querySelectorAll('#rec .rec .av')].map(e => e.textContent) }));
}, { touch: true });
{ const o = LD['p18 names'] || {}, u = o.upd || {}, r = o.rec || {}, t = (LD['p18 names today'] || {}).today || '', pl = (LD['p18 names plain'] || {}).rec || {};
  const all = [u.txt, r.txt, o.tile, o.chat, t].join(' ');
  ok(/Robin Sample added/.test(u.txt || '') && /Robin Sample added/.test(r.txt || '') && /Casey Testcrew added 1 photo/.test(r.txt || '') && (r.ini || []).includes('RS') && (r.ini || []).includes('CT'), 'perch 18 (8): Updates and Recents name people from the team list ("Robin Sample added …", "Casey Testcrew added 1 photo") with two-letter initials', { upd: (u.txt || '').slice(0, 120), rec: (r.txt || '').slice(0, 200), ini: r.ini });
  ok(/Robin Sample/.test(o.tile || '') && /Casey Testcrew/.test(o.chat || '') && /Robin Sample/.test(o.chat || '') && /Casey Testcrew/.test(t) && /Robin Sample/.test(t) && !/@/.test(all), 'perch 18 (8): who took a photo, the Team chat and Today (crew on site, appointments) use the same names, and no email address shows', { tile: o.tile, chat: (o.chat || '').slice(0, 160), today: t.slice(0, 300) });
  ok(/Rep added/.test(pl.txt || '') && (pl.ini || []).includes('RE') && !/@/.test(pl.txt || ''), 'perch 18 (8): with no team name, the email\'s first part, capitalised ("Rep"), and two-letter initials ("RE")', { rec: (pl.txt || '').slice(0, 160), ini: pl.ini }); }

/* ---- perch 18, after the review: the problems the verifiers confirmed, each checked so a build with the problem fails */
const H1_18 = () => ((document.querySelector('#home h1') || {}).textContent || '').trim();
const TODO18 = () => { const t = document.getElementById('htodo'); return t ? { txt: (t.innerText || '').trim(), retry: !!t.querySelector('[data-retry="todo"]'), trows: t.querySelectorAll('.trow').length } : null; };
const TODOTX18 = () => (document.getElementById('htodo') || {}).innerText || '';
/* the team list never holds the page back: a read that never answers, and one that answers late (the names then arrive
   in place, Newest photos and the menu included, with no reload) */
await RUN15('p18 names hang', { __staff: true, __hang: { staff: 8000 } }, [], async (pg, o) => {
  const t0 = Date.now(); await pg.goto(P18); o.drawn = await WAITF(pg, () => !!document.querySelector('#home #hclients .crow'), null, 9000); o.ms = Date.now() - t0; o.h1 = await EV15(pg, H1_18);
}, { vp: DESK });
await RUN15('p18 names late', { __staff: true, __hang: { staff: 1500 }, __img17: true }, [], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); o.drawn = await WAITF(pg, () => !!document.querySelector('#home #hclients .crow') && document.querySelectorAll('#newbox .ph').length > 3, null, 9000);
  o.h0 = await EV15(pg, H1_18);
  o.late = await WAITF(pg, () => /Robin$/.test(((document.querySelector('#home h1') || {}).textContent || '').trim()), null, 6000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ h1: ((document.querySelector('#home h1') || {}).textContent || '').trim(), side: ((document.querySelector('#side .who b') || {}).textContent || '').trim(), nb: [...document.querySelectorAll('#newbox .ph')].slice(0, 4).map(b => b.getAttribute('aria-label') || ''), view: window.Perch.state.view }));
}, { vp: DESK });
{ const h = LD['p18 names hang'] || {}, l = LD['p18 names late'] || {}, a = l.a || {};
  ok(h.drawn && h.ms < 2000 && /, Rep$/.test(h.h1 || ''), 'perch 18 (8, after the review): a team list read that never answers does not hold Home back (drawn in under 2s, with the email\'s first part)', { drawn: h.drawn, ms: h.ms, h1: h.h1 });
  ok(l.drawn && /, Rep$/.test(l.h0 || '') && l.late && /, Robin$/.test(a.h1 || '') && a.side === 'Robin Sample' && (a.nb || []).length >= 3 && a.nb.every(x => /Robin Sample|Casey Testcrew/.test(x) && !/, Rep,/.test(x)) && a.view === 'home',
    'perch 18 (8, after the review): with a slow team list Home is drawn first with the email\'s first part, and the names arrive in place (greeting, menu, Newest photos) with no reload', { h0: l.h0, late: l.late, a }); }
/* the same on a phone with a photo open: the stamp's name and the client's photo days change in place, the photo stays open */
const STAMP18 = () => { const v = document.getElementById('viewer'), g = document.getElementById('gal'); return { open: !!v, same: !!v && v.__p18 === 1, ph: v ? v.dataset.ph : '', stamp: ((v && v.querySelector('.stamp')) || {}).textContent || '', gal: ((g || {}).innerText || '').slice(0, 300) }; };
await RUN15('p18 names late phone', { __staff: true, __hang: { staff: 3000 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await CLK15(pg, '.pcard[data-pid="a1"]'); await WAITF(pg, () => !!document.querySelector('#gal .ph[data-ph="p1"]'), null, 6000);
  await CLK15(pg, '#gal .ph[data-ph="p1"]'); await WAITF(pg, () => !!document.querySelector('#viewer .stamp'), null, 3000);
  await EV15(pg, () => { const v = document.getElementById('viewer'); if (v) v.__p18 = 1; }); o.s0 = await EV15(pg, STAMP18);
  o.late = await WAITF(pg, () => /Robin Sample/.test(((document.querySelector('#viewer .stamp') || {}).textContent || '')), null, 6000); await pg.waitForTimeout(200);
  o.s1 = await EV15(pg, STAMP18);
}, { touch: true });
{ const o = LD['p18 names late phone'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {};
  ok(s0.open && s0.ph === 'p1' && /· Rep$/.test(s0.stamp) && /· Rep ·/.test(s0.gal) && o.late && s1.same && /· Robin Sample$/.test(s1.stamp) && /· Robin Sample ·/.test(s1.gal) && !/· Rep ·/.test(s1.gal),
    'perch 18 (8, after the review): on a phone with a photo open when the slow team list answers, the stamp\'s name and the client\'s photo days change in place (the photo stays open)', { s0, late: o.late, s1 }); }
/* To do: a failed read is never "Nothing to do"; it is read again on the next Home, by Retry, and when the signal comes
   back; a read the database refuses (permission denied) is nothing this person may read */
await RUN15('p18 todo fail', { __todo: true, __fail: { todo: 3 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); o.w = await WAITF(pg, () => !!document.querySelector('#htodo [data-retry="todo"]'), null, 5000); await pg.waitForTimeout(200);
  o.a = await EV15(pg, TODO18);
  await CLK15(pg, '#side [data-go="list"]'); await WAITF(pg, () => !!document.querySelector('.ctable'), null, 4000);
  await CLK15(pg, '#side [data-go="home"]'); await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 8000); await pg.waitForTimeout(200);
  o.b = await EV15(pg, TODO18);
}, { vp: DESK });
await RUN15('p18 todo retry', { __todo: true, __fail: { todo: 3 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); o.w = await WAITF(pg, () => !!document.querySelector('#htodo [data-retry="todo"]'), null, 5000);
  o.tap = await CLK15(pg, '#htodo [data-retry="todo"]'); await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 8000); await pg.waitForTimeout(200);
  o.a = await EV15(pg, TODO18);
}, { vp: DESK });
await RUN15('p18 todo online', { __todo: true }, [], async (pg, o, c) => {
  await pg.goto(P18); await HOME18(pg); o.w0 = await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 6000); await pg.waitForTimeout(800);
  await c.setOffline(true); await pg.reload().catch(() => {}); o.home = await WAITF(pg, () => !!document.querySelector('#home #htodo'), null, 12000);
  o.w = await WAITF(pg, () => !!document.querySelector('#htodo [data-retry="todo"]'), null, 9000); await pg.waitForTimeout(200);
  o.off = await EV15(pg, TODO18);
  await c.setOffline(false); await pg.waitForTimeout(200); await EV15(pg, () => window.dispatchEvent(new Event('online')));
  await WAITF(pg, () => /Order the sample boards/.test((document.getElementById('htodo') || {}).innerText || ''), null, 8000); await pg.waitForTimeout(200);
  o.on = await EV15(pg, TODO18); o.view = await EV15(pg, () => window.Perch.state.view);
}, { vp: DESK });
await RUN15('p18 todo denied', { __todo: true, __deny: { todo: 1 } }, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await WAITF(pg, () => /Test Cedar/.test((document.getElementById('htodo') || {}).innerText || '') && !/Checking for tasks/.test((document.getElementById('htodo') || {}).innerText || ''), null, 6000); await pg.waitForTimeout(400);
  o.a = await EV15(pg, TODO18);
}, { vp: DESK });
{ const f = LD['p18 todo fail'] || {}, a = f.a || {}, b = f.b || {}, r = LD['p18 todo retry'] || {}, ra = r.a || {}, n = LD['p18 todo online'] || {}, off = n.off || {}, on = n.on || {}, dn = (LD['p18 todo denied'] || {}).a || {};
  ok(f.w && /Couldn.t load your tasks/.test(a.txt || '') && a.retry && !/Nothing to do/.test(a.txt || '') && /Test Cedar/.test(a.txt || ''), 'perch 18 (2d, after the review): when the CRM\'s task reads fail, To do says it could not load them, with Retry, never "Nothing to do"; the rows from the photos stay', a);
  ok(/Order the sample boards/.test(b.txt || '') && /Call the supplier back/.test(b.txt || '') && /Touch up the drip edge/.test(b.txt || '') && !b.retry, 'perch 18 (2d, after the review): a failed task read is tried again on the next Home, and the tasks show with no reload', b);
  ok(r.w && r.tap && /Order the sample boards/.test(ra.txt || '') && !ra.retry && ra.trows === 4, 'perch 18 (2d, after the review): Retry on To do reads the tasks again', { w: r.w, tap: r.tap, a: ra });
  ok(n.w0 && n.home && n.w && /Couldn.t load your tasks/.test(off.txt || '') && !/Nothing to do/.test(off.txt || '') && /Order the sample boards/.test(on.txt || '') && !on.retry && n.view === 'home', 'perch 18 (2d, after the review): Perch started with no signal says To do could not load, and fills it when the signal comes back, with no reload', { off, on, view: n.view });
  ok(/Test Cedar/.test(dn.txt || '') && !dn.retry && !/Checking|Couldn.t|Order the sample boards/.test(dn.txt || ''), 'perch 18 (2d, after the review): a task read the database refuses (permission denied) is nothing this person may read: no failure line and no task', dn); }
/* Team chat: what is being typed survives the window crossing 1600px (both ways) and leaving the client */
await RUN15('p18 chat draft', {}, [], async (pg, o) => {
  const V = () => { const t = document.getElementById('chatmsg'); return { v: t ? t.value : null, focus: !!t && document.activeElement === t, dock: !!document.querySelector('#chat #chatmsg'), n: document.querySelectorAll('#chatmsg').length, view: window.Perch.state.view, pid: window.Perch.state.pid }; };
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#chat #chatmsg'), null, 6000);
  await CLK15(pg, '#chat #chatmsg'); await pg.keyboard.type('First draft', { delay: 15 });
  await pg.setViewportSize({ width: 1500, height: 1000 }); await pg.waitForTimeout(500); o.mid = await EV15(pg, V);
  await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.waitForTimeout(500); o.back = await EV15(pg, V);
  await DESKOPEN16(pg, 'c3').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'c3', null, 4000); await pg.waitForTimeout(200); o.other = await EV15(pg, V);
  await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'a1', null, 4000); await pg.waitForTimeout(200); o.again = await EV15(pg, V);
  await pg.setViewportSize({ width: 1500, height: 1000 }); await pg.waitForTimeout(500);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => window.Perch.state.view === 'chat', null, 3000); await pg.waitForTimeout(200);
  await CLK15(pg, '#chatmsg'); await pg.keyboard.press('End'); await pg.keyboard.type(' plus more', { delay: 15 }); o.page = await EV15(pg, V);
  await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.waitForTimeout(600); o.wide = await EV15(pg, V);
}, { vp: DESK });
{ const o = LD['p18 chat draft'] || {}, m = o.mid || {}, b = o.back || {}, t = o.other || {}, g = o.again || {}, p = o.page || {}, w = o.wide || {};
  ok(m.dock === false && b.v === 'First draft' && b.dock && t.v === '' && g.v === 'First draft', 'perch 18 (3, after the review): a message typed in the docked Team chat survives the window going under 1600px and back, and leaving the client and coming back', { mid: m, back: b, other: t, again: g });
  ok(p.view === 'chat' && p.v === 'First draft plus more' && w.v === 'First draft plus more' && w.dock && w.n === 1 && w.focus, 'perch 18 (3, after the review): the chat page at 1500 widened past 1600: one message box, docked, the text kept and still in focus', { page: p, wide: w }); }
/* Newest photos: two people with the same initials get different badge colours, each photo names its person on hover */
await RUN15('p18 same initials', { __staff: true, __staffRS: true, __img17: true }, [], async (pg, o, c) => {
  await c.route('https://img17.test/**', IMG17);
  await pg.goto(P18); await HOME18(pg);
  await WAITF(pg, () => document.querySelectorAll('#newbox .ph').length >= 8 && /Rory Sampleton/.test([...document.querySelectorAll('#newbox .ph')].map(b => b.getAttribute('aria-label') || '').join(' ')), null, 6000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => { const lum = c => { const m = (c.match(/[\d.]+/g) || []).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const by = {}; let low = 99, untitled = 0, n = 0;
    [...document.querySelectorAll('#newbox .ph')].forEach(b => { n++; const t = b.getAttribute('title') || '', lab = b.getAttribute('aria-label') || '', who = (/Robin Sample/.test(lab) ? 'Robin Sample' : /Rory Sampleton/.test(lab) ? 'Rory Sampleton' : 'other'), e = b.querySelector('.nini');
      if (!t || t.indexOf(who === 'other' ? '' : who) !== 0) untitled++; if (!e) return; const cs = getComputedStyle(e), l1 = lum(cs.color), l2 = lum(cs.backgroundColor); low = Math.min(low, (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
      const x = by[who] || (by[who] = { ini: [], bg: [] }); if (!x.ini.includes(e.textContent)) x.ini.push(e.textContent); if (!x.bg.includes(cs.backgroundColor)) x.bg.push(cs.backgroundColor); });
    return { by, n, untitled, low: Math.round(low * 100) / 100 }; });
}, { vp: DESK });
{ const a = (LD['p18 same initials'] || {}).a || {}, by = a.by || {}, r1 = by['Robin Sample'], r2 = by['Rory Sampleton'];
  ok(!!r1 && !!r2 && r1.ini.join() === 'RS' && r2.ini.join() === 'RS' && r1.bg.length === 1 && r2.bg.length === 1 && r1.bg[0] !== r2.bg[0] && a.untitled === 0 && a.low >= 4.5,
    'perch 18 (8, after the review): on Newest photos two people with the same initials ("RS") get badges of different colours, every photo names its person on hover, and the badge text holds 4.5:1', a); }
/* Jump back in: the arrows say where the row is, and are not drawn when nothing scrolls; a damaged "opened" time is
   left out rather than printed */
const JARR18 = () => { const ar = document.querySelector('#home .jarr'), j = document.getElementById('jump'); if (!ar) return null; const b = s => { const e = ar.querySelector('[data-jb="' + s + '"]'); return e ? e.getAttribute('aria-disabled') : 'none'; };
  return { shown: getComputedStyle(ar).display !== 'none', back: b('-1'), on: b('1'), left: j ? Math.round(j.scrollLeft) : null, max: j ? j.scrollWidth - j.clientWidth : null }; };
await RUN15('p18 jump arrows', {}, [SEED18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(300); o.s0 = await EV15(pg, JARR18);
  for (let i = 0; i < 6; i++) { const s = await EV15(pg, JARR18); if (!s || s.on === 'true' || s.on === 'none') break; await CLK15(pg, '#home [data-jb="1"]'); await pg.waitForTimeout(800); }
  o.s1 = await EV15(pg, JARR18);
  await pg.click('#home [data-jb="1"]', { force: true, timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(700); o.s2 = await EV15(pg, JARR18);
  await CLK15(pg, '#home [data-jb="-1"]'); await pg.waitForTimeout(800); o.s3 = await EV15(pg, JARR18);
}, { vp: DESK });
await RUN15('p18 jump few', { __fewClients: 2 }, [SEED18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(400); o.s = await EV15(pg, JARR18); o.cards = await EV15(pg, () => document.querySelectorAll('#jumpbox .pcard').length);
}, { vp: DESK });
const SEEDBAD18 = () => { try { localStorage.setItem('perch.opened.rep@cardinal.test', JSON.stringify([{ id: 'c3', at: 'not a date' }, { id: 'a1', at: new Date(Date.now() - 3600e3).toISOString() }])); } catch (e) {} };
await RUN15('p18 jump bad date', {}, [SEEDBAD18], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ first: (document.querySelector('#jumpbox .pcard') || { dataset: {} }).dataset.pid, small: [...document.querySelectorAll('#jumpbox .pcap small')].map(e => e.textContent) }));
}, { vp: DESK });
{ const o = LD['p18 jump arrows'] || {}, s0 = o.s0 || {}, s1 = o.s1 || {}, s2 = o.s2 || {}, s3 = o.s3 || {}, f = LD['p18 jump few'] || {}, bd = (LD['p18 jump bad date'] || {}).a || {};
  ok(s0.shown && s0.max > 0 && s0.back === 'true' && s0.on === 'false' && s1.on === 'true' && s1.back === 'false' && s1.left >= s1.max - 1 && s2.left === s1.left && s3.left < s1.left && s3.on === 'false',
    'perch 18 (2b, after the review): Jump back in\'s arrows say where the row is: Scroll back unavailable at the start, Scroll on unavailable at the end (a press there does nothing), both available in between', { s0, s1, s2, s3 });
  ok(!!f.s && f.s.shown === false && f.cards >= 1, 'perch 18 (2b, after the review): with nothing to scroll (two clients) Jump back in has no arrows', f);
  ok((bd.small || []).length >= 2 && !(bd.small || []).some(s => /Invalid|NaN|undefined/.test(s)) && bd.first === 'a1' && /^Opened /.test((bd.small || [])[0] || ''), 'perch 18 (2b, after the review): an opened time that is not a date is left out (never "Opened Invalid Date"); the good entry still leads', bd); }
/* the panel's search: after a search and Back the box is empty again (it showed the old search over Home) */
await RUN15('p18 search back', {}, [], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => window.Perch.state.view === 'profile', null, 4000); await pg.waitForTimeout(300);
  await CLK15(pg, '#dq'); await pg.keyboard.type('cedar', { delay: 30 }); await WAITF(pg, () => window.Perch.state.view === 'list', null, 3000); await pg.waitForTimeout(300);
  o.a = await EV15(pg, () => ({ view: window.Perch.state.view, q: (document.getElementById('dq') || {}).value, rows: document.querySelectorAll('.ctable tbody tr').length }));
  await pg.goBack({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(700);
  o.b = await EV15(pg, () => ({ view: window.Perch.state.view, q: (document.getElementById('dq') || {}).value, focus: (document.activeElement || {}).id || '' }));
}, { vp: DESK });
{ const o = LD['p18 search back'] || {}, a = o.a || {}, b = o.b || {};
  ok(a.view === 'list' && a.q === 'cedar' && a.rows === 1 && !!b.view && b.view !== 'list' && b.q === '', 'perch 18 (4, after the review): after a search in the panel and Back, the box is empty again instead of showing the old search over a page that is not Clients', o); }
/* Show a customer on a narrower computer (1400x900: the chat is a page of its own there and Show a customer opens from
   above the photos): a click outside, Back and a reload never leave it; its X and Esc close it */
const SB18 = '#dinfo2 #showBtn, #chat #showBtn';
const SCOPEN18 = async (pg) => { await CLK15(pg, SB18); return WAITF(pg, () => !!document.querySelector('#pick .scrow'), null, 4000); };
await RUN15('p18 show a customer 1400', {}, [SEED13], async (pg, o) => {
  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, s => !!document.querySelector(s), SB18, 6000);
  o.where = await EV15(pg, () => document.querySelector('#dinfo2 #showBtn') ? 'above the photos' : document.querySelector('#chat #showBtn') ? 'chat column' : 'none');
  o.taps = []; o.open = await SCOPEN18(pg);
  for (const pt of [[700, 30], [150, 450], [1300, 450], [700, 885]]) {
    const hit = await EV15(pg, HIT, pt); await pg.mouse.click(pt[0], pt[1]); await pg.waitForTimeout(150);
    const s = await EV15(pg, SCOPEN); o.taps.push(Object.assign({ at: pt.join(','), hit }, s)); if (!s.pick) await SCOPEN18(pg);
  }
  await pg.goBack({ timeout: 3000 }).catch(() => {}); o.back = await AFTERBACK(pg);
  if (!o.back.pick) await SCOPEN18(pg).catch(() => {});
  await CLK15(pg, '#scX'); await pg.waitForTimeout(200); o.x = await EV15(pg, SCOPEN);
  await SCOPEN18(pg); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.esc = await EV15(pg, SCOPEN);
  await EV15(pg, MANY); await SCOPEN18(pg); await WAITF(pg, () => document.querySelectorAll('#pick .scrow').length === 12, null, 4000);
  await EV15(pg, () => { const p = document.getElementById('pick'); if (p) p.scrollTop = 1e6; }); await pg.waitForTimeout(200);
  o.end = await EV15(pg, XEND); o.w = await EV15(pg, () => { const p = document.getElementById('pick'); return p ? Math.round(p.getBoundingClientRect().width) : 0; });
  await CLK15(pg, '#scX'); await pg.waitForTimeout(200); o.closed = await EV15(pg, SCOPEN);
}, { vp: { width: 1400, height: 900 } });
await RUN15('p18 show a customer reload 1400', {}, [SEED13, WATCH], async (pg, o) => {
  await pg.goto(P18 + '?wide=1'); await WAITF(pg, () => !!document.querySelector('#side .mrow'), null, 6000);
  await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, s => !!document.querySelector(s), SB18, 6000); o.open = await SCOPEN18(pg); o.u0 = await EV15(pg, () => location.href);
  await EV15(pg, () => sessionStorage.setItem('p13gwatch', '1'));
  await pg.reload().catch(() => {}); await WAITF(pg, () => !!document.querySelector('#pick.scs .scrow') || (!!document.querySelector('#side .mrow') && !document.body.classList.contains('scs-on')), null, 8000);
  await pg.waitForTimeout(400); o.after = await EV15(pg, RLST);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(500); o.esc = await EV15(pg, RLST);
}, { vp: { width: 1400, height: 900 } });
{ const o = LD['p18 show a customer 1400'] || {}, b = o.back || {}, e = o.end || {}, r = LD['p18 show a customer reload 1400'] || {}, ra = r.after || {}, re = r.esc || {};
  ok(o.open && (o.taps || []).length === 4 && o.taps.every(t => t.hit === 'scrim' && t.pick && t.on && t.app === 'hidden') && b.pick && b.app === 'hidden' && !!o.x && !o.x.pick && o.x.app === 'visible' && !!o.esc && !o.esc.pick && o.esc.app === 'visible',
    'perch 18 (9, after the review): at 1400x900 (Show a customer opened ' + (o.where || '?') + ') a click anywhere outside it and Back leave it open with the page hidden; its X closes it, and so does Esc', { where: o.where, taps: o.taps, back: { pick: b.pick, app: b.app }, x: o.x, esc: o.esc });
  ok(!!e && e.room > 100 && e.scrolled > 100 && e.inPick && e.inView && e.onTop && e.title && e.band === 'header' && o.w <= 480 && !!o.closed && !o.closed.pick, 'perch 18 (9, after the review): at 1400x900 Show a customer (a 480px box) keeps its title and X in view with the list scrolled to its end, and that X closes it', { end: e, w: o.w, closed: o.closed });
  ok(r.open && ra.pick && ra.on && ra.app === 'hidden' && ra.side === 'hidden' && ra.chat !== 'visible' && ra.rows > 0 && ra.url === r.u0 && ra.pid === 'a1' && CLEAN(ra) && !!re && !re.pick && re.app === 'visible' && re.side === 'visible' && !/perchShow/.test(re.st || ''),
    'perch 18 (9, after the review): at 1400x900 (an admin) a reload while Show a customer is open comes back to it with the page and the side menu hidden from the first frame; Esc then closes it', { after: ra, esc: re }); }
"""
assert U not in GATE18
g = sub(g, "ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n",
        GATE18 + "\nok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));\n")
assert g.count(U) == G_U0
assert NBSP not in g
assert not re.search(r'insurance|retail', GATE18, re.I)
save(T_GATE, g)

# ------------------------------------------------------------------------------------------------ build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch17.py.\n") and '· perch 18 ·' not in d
LOG18 = ("- 2026-12-05 · perch 18 · Desk and look pass (branch claude/perch-pastjobs, not published). Theo's direction (5 Dec) over the audit: "
         "a menu on the left with no list of clients or addresses, the middle laid out like CompanyCam's (the layout only, Perch's own name and colours), "
         "and room on the right of a wide monitor for the AI box (perch 21; a body.has-ai hook of 380px from 1600px with a mouse, not drawn yet). "
         "Home at a computer: Good morning/afternoon/evening and the first name, Jump back in (the clients this person opened last on this device, with arrows), "
         "Newest photos (the uploader's initials and how long ago; a tap opens the viewer, View all opens Recents), then Clients beside To do, which lists only real rows: "
         "finished jobs waiting for an After photo, missing shots on jobs in progress, and the person's own open tasks, due reminders and open punch items, read from the CRM "
         "(read only; the owner's tasks and reminders are admin-only in the database, so a rep sees punch items only). The phone's Home is unchanged. "
         "The middle column is at most 1400px and centred; the Team chat docks on the right only from 1600px with a mouse and is a page below that; an iPad keeps the phone layout. "
         "The side panel and the phone's menu: the person, the search box (Name, address or phone; it moved out of the top bar), Home, Clients, Photos, Map, Checklists, To OK, Past jobs, Showcase, "
         "Back to the Cardinal app and Sign out pinned at the bottom; a dot on Photos when a photo is newer than the last visit. No Messages row yet: there is no page across clients. "
         "The client page: a slim bar that stays at the top (Back, the name, Call, Team chat) with the photo filters pinned under it; Job details is the shot list with ticks. "
         "Type and shape: Archivo for headings and card titles, Figtree for the rest, six text sizes (12, 13, 14, 16, 20, 26), five corner shapes (8px main, 4px, 12px, round, pill); "
         "one row style for Team chat, the Shot list, Job details and By shot; Lost a hollow ring. By shot as compact rows (tick, name, Missing, Take or Upload on the right, N of M done). "
         "People by name from the CRM's team list (team_profiles, read by any staff sign-in; kept on the device), two-letter initials, the email's first part when there is no name. "
         "Changed on purpose in the gate: the top search bar checks (now the side panel), the 3440 full-width Home check (now the centred 1400 column), the 1400px desk chat checks (now 1720, where the chat docks), "
         "Home's columns and chips, Job details' facts, By shot's grid, the Soon tag's 11.5px. "
         "After the review: a failed task read is never \"Nothing to do\" (To do says it could not load, with Retry, and reads again on the next Home and when the signal comes back; "
         "a table the database refuses is nothing to read); the team list never holds Home back (it is drawn with the names it has and the names arrive in place, an open photo's included); "
         "Job details opens at its top; on a phone and an iPad one Call and one Team chat at a time (the bar's show once the page's own have gone up under it); "
         "a message being typed in the Team chat survives the window crossing 1600px and leaving the client; Newest photos names its person on hover and two people with the same initials get different badge colours; "
         "Jump back in's arrows show where the row is and are not drawn when nothing scrolls; the panel's search box is emptied when Clients is left; a damaged opened time is left out; "
         "the gate checks Show a customer at 1400x900 again, where it opens above the photos. No database change. gate_perch1.mjs 472 -> 528 checks. Script: patch_perch18.py.")
assert U not in LOG18 and not re.search(r'insurance|retail', LOG18, re.I)
d += '\n' + LOG18 + '\n'
save(T_LOG, d)
print('ok', len(h), len(g), len(d))
