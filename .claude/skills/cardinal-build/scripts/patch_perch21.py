# patch_perch21.py - perch 21: Ask, the AI box down the right-hand side (6 Dec 2026).
#
# Perch (perch/index.html), the job-photo app: Theo's ask, a box on the right to ask about the photos and jobs.
#   1-4  Ask in Perch: a column on every staff page at 1600px+ with a mouse (380px, 440px from 2200px; Hide folds it
#        to a slim tab), one right-hand column with the Team chat on a client's page (an Ask | Team chat switch, the
#        last choice kept on the device), a drawer from the top bar's Ask button on a narrower computer, a full-screen
#        sheet from the menu (after Messages) and from a client's top bar on a phone or an iPad. Only the four people
#        the Cardinal app's assistant is on for; never in Show a customer. Header, the client chip, the conversation
#        (thumbnails, a lead, the photos by day with their stored text and a tag, Show more, Copy), the empty state
#        with three starters, the box. Read-only.
#   5    The call: the Cardinal app's /api/assistant in its Perch mode, this sign-in's token, the last 20 turns as text,
#        the open client's id; kept for the tab (sessionStorage) until New chat or Sign out; every error says what
#        happened and keeps the typed question.
#   6-8  api/assistant.js: ONE Perch-mode branch (body.context.app === 'perch'); everything the Cardinal app sends runs
#        exactly as before. Staff check, PERCH_RULES, db_select over PERCH_SCHEMA + find_photos, the answer's photos
#        only from rows this request read, Show more with no model call, the two words Perch never shows.
#   9    Honest answers on day one: most photos have no description yet, and the answer says so with the tool's numbers.
#   10   gate_perch1.mjs: the server checks (a stub model, a fake database) and the page checks.
#   11   The middle at an ultrawide with Ask on: fills the space between the menu and Ask, left-aligned.
#   12   Not in this build (no SQL, no describing photos, no more people on Ask).
#
# Usage: python -X utf8 -I patch_perch21.py [base_dir]
#   base_dir holds index.html, assistant.js, gate_perch1.mjs and cardinal_build_log.md as they were at perch 20 (the
#   backup); without it the repo's own files are read. The results are always written into the repo. LF only.
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = sys.argv[1] if len(sys.argv) > 1 else None
NBSP, CR = chr(160), chr(13)
U = chr(92) + 'u'

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_API = os.path.join(REPO, 'api', 'assistant.js')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(HERE, '..', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    with open(p, 'rb') as f:
        return f.read().decode('utf-8').replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp21'
    with open(tmp, 'wb') as f:
        f.write(s.encode('utf-8'))
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:120])
    assert U not in b, b[:120]
    return s.replace(a, b)

# ---------------------------------------------------------------------------------------------------- the blocks
CSS21 = r"""/* perch 21: Ask, the AI box on the right. At 1600px+ with a mouse it is a column (380px, 440px from 2200px) and the
   middle gives up the width: it fills the space between the menu and Ask, left-aligned, its cards and strips adding
   columns instead of stretching. With Ask hidden the page is perch 18's (the middle centred, at most 1400px) */
:root{--askw:380px}
@media (min-width:2200px){ :root{--askw:440px} }
@media (min-width:1600px) and (hover:hover) and (pointer:fine){
  body.has-side.has-ai{padding-right:var(--askw)}
  body.has-side.has-ai .wrap{max-width:none;margin-left:0;margin-right:0;padding-left:40px;padding-right:40px}
  body.has-side.has-ai .jump{grid-auto-columns:clamp(260px,calc((100% - 96px) / 7),360px)}
  body.has-side.has-ai .nstrip{grid-auto-columns:160px}
  body.has-ai #qstrip{right:var(--askw)}
  body.has-ai #selbar{right:var(--askw)}
  body.has-side.has-askfold{padding-right:56px}
  /* the same fill when the Team chat holds the shared right-hand column (the Ask | Team chat switch is there): the middle
     fills to the chat, and a client's photos add columns instead of growing (never smaller than at 1440) */
  body.has-side.has-askcol .wrap{max-width:none;margin-left:0;margin-right:0;padding-left:40px;padding-right:40px}
  body.has-side.has-ai #gal .grid,body.has-side.has-askcol #gal .grid{grid-template-columns:repeat(auto-fill,minmax(204px,1fr))}
  /* the Clients table never runs under Ask: it scrolls inside the middle when the middle is narrower */
  body.has-side.has-ai #rows{overflow-x:auto;max-width:100%}
}
#ask{position:fixed;top:0;right:0;bottom:0;width:var(--askw);max-width:100vw;background:var(--card);color:var(--ink);border-left:1px solid var(--line);z-index:6;display:flex;flex-direction:column;font-size:15px;line-height:1.4}
#ask.adrawer{z-index:18;box-shadow:-12px 0 32px rgba(20,35,52,.22)}
#ask.asheet{left:0;width:auto;border-left:0;z-index:19;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
body.scs-on #ask,body.scs-on #askTab,body.scs-on #askTop{display:none!important}
#ask .ahead{flex:none;padding:10px 12px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:8px}
#ask .arow{display:flex;align-items:center;gap:8px}
#ask h2{flex:1;margin:0;font:800 18px/1.2 var(--head);color:var(--navy)}
#ask .abtn{min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font-weight:600;font-size:14px;display:inline-flex;align-items:center;justify-content:center;gap:6px}
#ask .abtn.sq{padding:0}
#ask .abtn svg{width:20px;height:20px}
#ask .abtn:disabled{color:var(--muted)}
.aswitch{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--bg)}
.aswitch button{flex:1;min-height:44px;border:0;background:transparent;color:var(--ink);font-weight:600;font-size:14px;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.aswitch button svg{width:18px;height:18px}
.aswitch button[aria-pressed="true"]{background:var(--navy);color:#fff}
#chat .aswrap{flex:none;padding:10px 12px;border-bottom:1px solid var(--line);background:var(--card)}
#ask .achipw{flex:none;padding:8px 12px 0}
#ask .achip{display:flex;align-items:center;gap:4px;background:var(--tealtint);border-radius:8px;padding-left:12px;font-size:14px}
#ask .achipt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ask .achipx{flex:none;width:44px;height:44px;border:0;background:transparent;border-radius:8px;display:grid;place-items:center;color:var(--ink)}
#ask .achipx svg{width:18px;height:18px}
#ask .aconv{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 12px 16px}
#ask .aempty p{margin:16px 0 12px;color:var(--muted)}
#ask .astarts{display:flex;flex-direction:column;align-items:flex-start;gap:8px}
#ask .astarts .abtn{justify-content:flex-start;text-align:left}
#ask .aq{margin:16px 0 10px auto;width:fit-content;max-width:85%;background:var(--navy);color:#fff;border-radius:8px;padding:10px 12px;white-space:pre-wrap;overflow-wrap:anywhere}
#ask .aerr{display:flex;flex-wrap:wrap;align-items:center;gap:8px;color:var(--red-ink);font-weight:600;font-size:14px}
#ask .await{display:flex;align-items:center;gap:10px;margin:8px 0;color:var(--muted);font-size:14px}
#ask .await .abtn{margin-left:auto}
#ask .astripw{position:relative;margin:4px 0 10px}
#ask .astrip{display:flex;gap:8px;overflow-x:auto;scrollbar-width:thin;padding-bottom:4px;overscroll-behavior-x:contain}
#ask .atile{position:relative;flex:none;height:120px;width:160px;padding:0;border:0;border-radius:8px;overflow:hidden;background:var(--bg)}
#ask .atile img{width:100%;height:100%;object-fit:cover;display:block}
#ask .atile img:not([src]){visibility:hidden}
#ask .acc{position:absolute;left:6px;bottom:6px;background:var(--navy);color:#fff;font-size:12px;font-weight:600;padding:2px 6px;border-radius:8px}
#ask .asarr{position:absolute;top:38px;z-index:1;width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:var(--card);color:var(--ink);display:grid;place-items:center;box-shadow:0 2px 8px rgba(20,35,52,.18)}
#ask .asarr.l{left:-6px} #ask .asarr.r{right:-6px}
#ask .asarr svg{width:20px;height:20px}
#ask .alead{margin:0 0 6px;overflow-wrap:anywhere}
#ask .alead .ai-job{border:0;background:none;padding:0;min-height:0;font:inherit;font-weight:700;color:var(--primary);text-decoration:underline;cursor:pointer}
#ask .aday{margin:12px 0 2px;font:700 13px/1.3 var(--body);color:var(--muted)}
#ask .alist{list-style:none;margin:0;padding:0}
#ask .aline{width:100%;min-height:44px;display:flex;align-items:flex-start;gap:8px;text-align:left;border:0;border-bottom:1px solid var(--line);background:transparent;padding:10px 0;font-size:14px;color:var(--ink)}
#ask .atxt{flex:1;min-width:0;overflow-wrap:anywhere}
#ask .atime{font-weight:700}
#ask .ajob{color:var(--muted)}
#ask .atag{flex:none;background:var(--bg);color:var(--muted);font-size:13px;font-weight:600;border-radius:8px;padding:1px 8px;white-space:nowrap}
#ask .amore{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0 0;font-size:14px;color:var(--muted)}
#ask .aacts{display:flex;justify-content:flex-end;margin-top:8px}
#ask .ajump{position:absolute;right:16px;bottom:96px;width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:var(--card);color:var(--ink);display:grid;place-items:center;box-shadow:0 2px 8px rgba(20,35,52,.18)}
#ask .ajump svg{width:20px;height:20px}
#ask .aform{flex:none;display:flex;gap:8px;align-items:flex-end;padding:10px 12px;border-top:1px solid var(--line);background:var(--card)}
#ask .aform textarea{flex:1;min-width:0;height:48px;min-height:48px;max-height:160px;resize:none;border:1px solid var(--line);border-radius:8px;padding:12px;font-size:16px;line-height:1.35;background:var(--card);color:var(--ink)}
#ask .asend{min-width:68px;min-height:48px;border:0;border-radius:8px;background:var(--primary);color:#fff;font-weight:700;font-size:14px}
#ask .asend:disabled{background:var(--muted)}
.asktab{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:6;width:48px;min-height:96px;border:1px solid var(--line);border-right:0;border-radius:8px 0 0 8px;background:var(--navy);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-weight:700;font-size:14px}
.asktab svg,.asktop svg{width:20px;height:20px}
.asktop{position:fixed;top:14px;right:20px;z-index:7;min-height:44px;padding:0 14px;border:0;border-radius:8px;background:var(--navy);color:#fff;font-weight:700;font-size:14px;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 8px rgba(20,35,52,.18)}
/* the top bar Ask button sits over the first row's right end: that row keeps room for it */
@media (min-width:1100px){ body.has-asktop .wrap > :first-child{padding-right:112px} }
"""

JS21 = r"""/* ---- perch 21 (6 Dec 2026): Ask, the AI box down the right-hand side (Theo's ask; the layout idea only, Perch's own
   name and colours). Read-only. Only the four people the Cardinal app's assistant is on for (the same list as there),
   never in Show a customer. A computer 1600px+ with a mouse: a column on every staff page (380px, 440px from 2200px),
   the middle giving up the width; Hide folds it to a slim Ask tab; on a client page the one right-hand column switches
   between Ask and the Team chat (the last choice kept on this device). A narrower computer: the Ask button at the top
   opens it as a drawer over the page (Esc or the close button shut it). A phone or an iPad: Ask in the menu, after
   Messages, and on a client page's top bar, full screen. Questions go to the Cardinal app's assistant route in its
   Perch mode, with this sign-in; answers name photos, which are drawn here: thumbnails, then the photos by day with
   their stored text, word for word. The words the assistant writes come only through aiFmt's three marks. ---- */
var AI_PEOPLE = { 'theo@cardinalrenovations.net': 1, 'joan@cardinalrenovations.net': 1, 'jwamsley@cardinalrenovations.net': 1 };
var ASK = { turns: null, busy: null, shown: false, from: null, noCtx: null, urls: {}, stuck: false, who: '' };
var ASK_TAG = { caption: 'Caption', ai: 'AI description', none: 'No description yet', hidden: 'No description yet' };
var ASK_ERR = { 401: 'Please sign in again.', 403: 'Ask isn’t turned on for your login.', fail: 'Ask couldn’t answer just now.', time: 'That took too long. Ask about one job or a shorter date range.', stop: 'Stopped.', off: 'No signal. Ask needs a connection.' };
function askOk(){ return !!S.user && !!AI_PEOPLE[myEmail()] && !document.querySelector('#app .signin'); }
function askOpenPref(){ try{ return localStorage.getItem('perch-ask-open') !== '0'; }catch(e){ return true; } }
function askOpenSet(on){ try{ localStorage.setItem('perch-ask-open', on ? '1' : '0'); }catch(e){} }
function askSideGet(){ try{ return localStorage.getItem('perch-ask-side') === 'ask' ? 'ask' : 'chat'; }catch(e){ return 'chat'; } }
function askSideSet(s){ try{ localStorage.setItem('perch-ask-side', s === 'ask' ? 'ask' : 'chat'); }catch(e){} }
/* where the Team chat docks (perch 18): a client's page at 1600px+ with a mouse */
function chatSpot(){ return chatDock() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery'); }
/* Ask has the right-hand column */
function askTakes(){ return askOk() && chatDock() && askOpenPref() && (!chatSpot() || askSideGet() === 'ask'); }
function askMode(){ if(!askOk()) return ''; if(chatDock()) return askTakes() ? 'col' : ''; return ASK.shown ? (isDesk() ? 'drawer' : 'sheet') : ''; }
/* the client the questions are about: the one open, unless its chip was closed */
function askPid(){ var on = !!S.pid && (S.view === 'profile' || S.view === 'gallery' || S.view === 'chat') && !!cliOf(S.pid); return on && ASK.noCtx !== S.pid ? S.pid : null; }
function askLoad(){
  if(ASK.turns && ASK.who === myEmail()) return;
  ASK.turns = []; ASK.who = myEmail(); ASK.urls = {};
  try{ var v = JSON.parse(sessionStorage.getItem('perch-ask') || 'null'); if(v && v.who === ASK.who && Array.isArray(v.turns)) ASK.turns = v.turns.filter(function(t){ return t && typeof t.q === 'string'; }); }catch(e){}
  ASK.turns.forEach(function(t){ if(!t.a && !t.err){ t.err = ASK_ERR.stop; } if(t.a){ t.a.moreBusy = false; t.a.photos = askPhotos(t.a.photos); } });
}
/* only photo entries the panel can draw: a Perch or a CompanyCam photo with an id (a bad answer cannot blank the panel) */
function askPhotos(l){ return (Array.isArray(l) ? l : []).filter(function(p){ return !!p && typeof p === 'object' && (p.kind === 'cc' || p.kind === 'pp') && (typeof p.id === 'string' || typeof p.id === 'number') && String(p.id) !== ''; }); }
function askSave(){ try{ sessionStorage.setItem('perch-ask', JSON.stringify({ who: ASK.who, turns: (ASK.turns || []).filter(function(t){ return t.a || t.err; }) })); }catch(e){} }
function askForget(){ if(ASK.busy){ ASK.busy.why = 'stop'; try{ ASK.busy.abort(); }catch(e){} } ASK.busy = null; ASK.turns = null; ASK.urls = {}; ASK.shown = false; ASK.noCtx = null; try{ sessionStorage.removeItem('perch-ask'); }catch(e){} }
function askPaint(){
  if(chatDock()) ASK.shown = false;   /* the drawer and the sheet are below 1600px only: crossing back does not reopen one */
  var ok = askOk(), mode = askMode(), b = document.body;
  b.classList.toggle('has-ai', mode === 'col');
  b.classList.toggle('has-askcol', ok && chatSpot() && !askTakes());   /* the Team chat holds the shared column */
  var wantTab = ok && chatDock() && !askOpenPref() && !chatSpot(), tab = document.getElementById('askTab');
  b.classList.toggle('has-askfold', wantTab);
  if(wantTab && !tab){ tab = document.createElement('button'); tab.type = 'button'; tab.id = 'askTab'; tab.className = 'asktab'; tab.setAttribute('aria-label', 'Show Ask'); tab.innerHTML = ICON.ask + '<span>Ask</span>';
    tab.onclick = function(){ askOpenSet(true); askRelayout(); var q = document.getElementById('askq'); if(q) q.focus(); }; b.appendChild(tab); }
  if(!wantTab && tab) tab.remove();
  var wantTop = ok && isDesk() && !chatDock(), top = document.getElementById('askTop');
  b.classList.toggle('has-asktop', wantTop);
  if(wantTop && !top){ top = document.createElement('button'); top.type = 'button'; top.id = 'askTop'; top.className = 'asktop'; top.innerHTML = ICON.ask + 'Ask'; top.setAttribute('aria-controls', 'ask');
    top.onclick = function(){ if(ASK.shown) askClose(); else askShow(top); }; b.appendChild(top); }
  if(!wantTop && top) top.remove();
  if(top) top.setAttribute('aria-expanded', String(mode === 'drawer'));
  var el = document.getElementById('ask');
  if(!mode){ if(el){ var had = el.contains(document.activeElement); el.remove(); if(had && ASK.from && document.body.contains(ASK.from)) try{ ASK.from.focus(); }catch(e){} } return; }
  askLoad();
  if(!el){ el = document.createElement('aside'); el.id = 'ask'; el.innerHTML = askShell(); b.appendChild(el); askWire(el); el.dataset.empty = ''; askDraw(true); }
  var cls = mode === 'col' ? 'acol' : mode === 'drawer' ? 'adrawer' : 'asheet';
  if(el.className !== cls){ el.className = cls; el.setAttribute('role', mode === 'col' ? 'complementary' : 'dialog'); el.setAttribute('aria-label', 'Ask'); if(mode === 'sheet') el.setAttribute('aria-modal', 'true'); else el.removeAttribute('aria-modal'); }
  var hh = askHeadHtml(mode), h = document.getElementById('askHead'); if(h && h.dataset.h !== hh){ h.dataset.h = hh; h.innerHTML = hh; }
  var pid = askPid(), cp = pid ? cliOf(pid) : null, ch = cp ? '<span class="achip"><span class="achipt">Looking at: <b>' + esc(titleOf(cp)) + '</b></span><button type="button" class="achipx" id="askCtxX" aria-label="Ask about every job instead">' + ICON.x + '</button></span>' : '';
  var cw = document.getElementById('askChip'); if(cw && cw.dataset.h !== ch){ cw.dataset.h = ch; cw.innerHTML = ch; cw.hidden = !ch; }
  if(!(ASK.turns || []).length && !ASK.busy){ var c = document.getElementById('askConv'), eh = askEmptyHtml(); if(c && el.dataset.empty !== eh){ el.dataset.empty = eh; c.innerHTML = eh; } }
}
/* the page around it changes too: on a client's page the status and the job details move between the middle and the
   right-hand column (perch 18's mqRerender keeps a message being typed in the Team chat) */
function askRelayout(){ askPaint(); if(chatSpot() && S.view !== 'chat') mqRerender(); askPaint(); }
function askShow(from){ ASK.shown = true; ASK.from = from || null; askPaint(); var q = document.getElementById('askq'), x = document.getElementById('askClose'); if(isDesk() && q) q.focus(); else if(x) x.focus(); }
function askClose(){ if(!ASK.shown) return false; ASK.shown = false; askPaint(); var f = ASK.from && document.body.contains(ASK.from) ? ASK.from : document.getElementById('askTop') || document.getElementById('menuBtn'); if(f) try{ f.focus(); }catch(e){} return true; }
function askSwitchHtml(cur){ return '<div class="aswitch" role="group" aria-label="Right-hand column"><button type="button" data-askside="ask" aria-pressed="' + (cur === 'ask') + '">' + ICON.ask + 'Ask</button><button type="button" data-askside="chat" aria-pressed="' + (cur === 'chat') + '">' + ICON.chat + 'Team chat</button></div>'; }
function askShell(){
  return '<div class="ahead" id="askHead"></div><div class="achipw" id="askChip" hidden></div><div class="aconv" id="askConv"></div>' +
    '<button type="button" class="ajump" id="askJump" hidden aria-label="Jump to the newest answer">' + ICON.down + '</button>' +
    '<form class="aform" id="askForm"><textarea id="askq" rows="1" placeholder="Ask about photos or this job" aria-label="Ask about photos or this job" maxlength="2000"></textarea><button type="submit" class="asend" id="askSend">Send</button></form>';
}
function askHeadHtml(mode){
  return '<div class="arow"><h2>Ask</h2><button type="button" class="abtn" id="askNew">New chat</button>' +
    (mode === 'col' ? '<button type="button" class="abtn" id="askHide" aria-label="Hide Ask">Hide</button>' : '<button type="button" class="abtn sq" id="askClose" aria-label="Close Ask">' + ICON.x + '</button>') + '</div>' +
    (mode === 'col' && chatSpot() ? askSwitchHtml('ask') : '');
}
function askEmptyHtml(){
  return '<div class="aempty"><p>Ask about the photos and jobs you can see. Answers come from what is saved in Perch and the Cardinal app.</p><div class="astarts">' +
    (askPid() ? '<button type="button" class="abtn" data-askstart="Show the oldest photos on this job.">Oldest photos on this job</button>' : '') +
    '<button type="button" class="abtn" data-askfill="Photos taken before ">Photos taken before a date</button>' +
    '<button type="button" class="abtn" data-askstart="Who took photos this week?">Who took photos this week?</button></div></div>';
}
/* the Cardinal app's aiFmt, as it is there: escape everything first, then only bold, line breaks and a client's name */
function askFmt(t){
  var h = esc(t);
  h = h.replace(/\[([^\]\n]{1,80})\]\(job:([0-9a-fA-F-]{8,40})\)/g, function(_, name, id){ return '<button type="button" class="ai-job" data-askjob="' + id + '">' + name + '</button>'; });
  h = h.replace(/\*\*([^*\n]{1,120})\*\*/g, '<b>$1</b>');
  return h.replace(/\n/g, '<br>');
}
function askPlain(t){ return String(t == null ? '' : t).replace(/\[([^\]\n]{1,80})\]\(job:[0-9a-fA-F-]{8,40}\)/g, '$1').replace(/\*\*([^*\n]{1,120})\*\*/g, '$1'); }
function askRef(p){ return p.kind + ':' + p.id; }
/* oldest first, unless the question asked for the newest */
function askSorted(a){ var l = (a.photos || []).slice(), dn = a.order === 'newest' ? -1 : 1;
  l.sort(function(x, y){ var p = String(x.at || ''), q = String(y.at || ''); return p === q ? 0 : (p < q ? -dn : dn); }); return l; }
function askLine(p){ return p.text ? p.text : p.by ? 'Taken by ' + p.by : 'Who took it is not saved'; }
function askAnsHtml(a, i){
  var ph = askSorted(a), jobs = {}, h = '';
  ph.forEach(function(p){ jobs[p.job_name || ''] = 1; }); var many = Object.keys(jobs).length > 1;
  if(ph.length) h += '<div class="astripw">' + (isDesk() ? '<button type="button" class="asarr l" data-askscroll="-1" aria-label="Earlier photos">' + ICON.back + '</button>' : '') +
    '<div class="astrip">' + ph.map(function(p){ var r = askRef(p), u = ASK.urls[r];
      return '<button type="button" class="atile" data-askph="' + i + '|' + esc(r) + '" aria-label="' + esc((p.kind === 'cc' ? 'CompanyCam photo' : 'Photo') + ', ' + (p.when || '')) + '"><img alt="" data-askimg="' + esc(r) + '"' + (u && u.t ? ' src="' + esc(u.t) + '"' : '') + '>' + (p.kind === 'cc' ? '<span class="acc">CompanyCam</span>' : '') + '</button>'; }).join('') +
    '</div>' + (isDesk() ? '<button type="button" class="asarr r" data-askscroll="1" aria-label="Later photos">' + ICON.chev + '</button>' : '') + '</div>';
  if(a.reply) h += '<div class="alead">' + askFmt(a.reply) + '</div>';
  var day = null;
  ph.forEach(function(p){
    if(p.day !== day){ h += (day === null ? '' : '</ul>') + '<h3 class="aday">' + esc(p.date || p.day || '') + '</h3><ul class="alist">'; day = p.day; }
    h += '<li><button type="button" class="aline" data-askph="' + i + '|' + esc(askRef(p)) + '"><span class="atxt"><span class="atime">' + esc(p.time || '') + ' — </span>' + esc(askLine(p)) + (many && p.job_name ? '<span class="ajob"> · ' + esc(p.job_name) + '</span>' : '') + '</span><span class="atag">' + (ASK_TAG[p.text_kind] || ASK_TAG.none) + '</span></button></li>';
  });
  if(day !== null) h += '</ul>';
  if(a.more && a.more.total) h += '<div class="amore">Showing ' + ph.length + ' of ' + a.more.total + '<button type="button" class="abtn" data-askmore="' + i + '"' + (a.moreBusy ? ' disabled>Loading…' : '>Show more') + '</button></div>';
  return h + '<div class="aacts"><button type="button" class="abtn" data-askcopy="' + i + '">Copy</button></div>';
}
function askTurnHtml(t, i){
  var h = '<div class="aturn">' + (t.q ? '<div class="aq">' + esc(t.q) + '</div>' : '');
  if(t.err) h += '<div class="aerr" role="alert">' + esc(t.err) + (t.retry ? '<button type="button" class="abtn" data-askretry="' + i + '">Try again</button>' : '') + '</div>';
  else if(t.a) h += '<div class="aans">' + askAnsHtml(t.a, i) + '</div>';
  return h + '</div>';
}
function askDraw(follow){
  var c = document.getElementById('askConv'), el = document.getElementById('ask'); if(!c || !el) return;
  var list = ASK.turns || [];
  if(!list.length && !ASK.busy){ var eh = askEmptyHtml(); el.dataset.empty = eh; c.innerHTML = eh; }
  else { el.dataset.empty = ''; c.innerHTML = list.map(function(t, i){ try{ return askTurnHtml(t, i); }catch(e){ return ''; } }).join('') + (ASK.busy ? '<div class="await" role="status"><span class="spin" aria-hidden="true"></span>Looking…<button type="button" class="abtn" id="askStop">Stop</button></div>' : ''); }
  var s = document.getElementById('askSend'); if(s) s.disabled = !!ASK.busy;
  if(follow || !ASK.stuck){ c.scrollTop = c.scrollHeight; ASK.stuck = false; }
  askJumpSync(); askSignAll();
}
function askJumpSync(){ var c = document.getElementById('askConv'), j = document.getElementById('askJump'); if(!c || !j) return; ASK.stuck = c.scrollHeight - c.scrollTop - c.clientHeight > 48; j.hidden = !ASK.stuck; }
function askGrow(t){ t.style.height = 'auto'; t.style.height = Math.min(160, Math.max(48, t.scrollHeight + 2)) + 'px'; }
function askHistory(){ var out = [];
  (ASK.turns || []).forEach(function(t){ if(t.a && !t.err && t.q){ out.push({ role: 'user', text: t.q }); out.push({ role: 'ai', text: askPlain(t.a.reply || '') }); } });
  return out.slice(-20); }
async function askToken(){ var s = null; try{ s = await withTimeout(sb.auth.getSession(), 4000); }catch(e){} return (s && s.data && s.data.session && s.data.session.access_token) || ''; }
async function askPost(body, signal){
  var tok = await askToken(); if(!tok) return { status: 401 };
  return fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(body), signal: signal });
}
function askFail(t, msg, retry, ctl){
  if(!ctl || ASK.busy === ctl) ASK.busy = null;   /* never another question's wait */
  if(!ASK.turns || ASK.turns.indexOf(t) < 0) return;   /* New chat or Sign out dropped this question: nothing comes back */
  t.err = msg; t.retry = !!retry;
  var box = document.getElementById('askq'); if(box && !box.value.trim()){ box.value = t.q; askGrow(box); }   /* the question typed is kept */
  askSave(); askDraw(true);
}
async function askSend(q, again){
  q = String(q == null ? '' : q).trim(); if(!q || ASK.busy) return;
  askLoad();
  if(again != null && ASK.turns[again] && ASK.turns[again].err) ASK.turns.splice(again, 1);
  var box = document.getElementById('askq'); if(box && box.value.trim() === q){ box.value = ''; askGrow(box); }
  var hist = askHistory(), pid = askPid(), t = { q: q, pid: pid };
  ASK.turns.push(t);
  if(navigator.onLine === false) return askFail(t, ASK_ERR.off, false);   /* nothing is kept to send later */
  var ctl = new AbortController(); ctl.why = ''; ASK.busy = ctl;
  var tm = setTimeout(function(){ ctl.why = 'time'; ctl.abort(); }, +window.PERCH_ASK_MS || 58000);
  askDraw(true);
  try{
    var r = await askPost({ history: hist, question: q, context: { app: 'perch', project_id: pid } }, ctl.signal);
    if(ctl.why) throw new Error(ctl.why);
    if(r.status === 401 || r.status === 403) return askFail(t, ASK_ERR[r.status], false, ctl);
    if(!r.ok) return askFail(t, ASK_ERR.fail, true, ctl);
    var j = await r.json();
    if(ctl.why) throw new Error(ctl.why);
    if(ASK.busy === ctl) ASK.busy = null;
    if(!ASK.turns || ASK.turns.indexOf(t) < 0) return;   /* dropped by New chat or Sign out */
    t.a = { reply: String((j && j.reply) || ''), photos: askPhotos(j && j.photos).slice(0, 600), more: (j && j.more) || null, order: j && j.order === 'newest' ? 'newest' : 'oldest' };
    askSave(); askDraw(true);
  }catch(e){
    if(ASK.busy !== ctl && !ctl.why) return;
    var why = ctl.why || (navigator.onLine === false ? 'off' : 'fail');
    askFail(t, ASK_ERR[why], why === 'fail', ctl);
  }finally{ clearTimeout(tm); }
}
/* Show more: the same search, the next page; no new question */
async function askMore(i){
  var t = (ASK.turns || [])[i]; if(!t || !t.a || !t.a.more || t.a.moreBusy) return;
  if(navigator.onLine === false) return toast(ASK_ERR.off);
  t.a.moreBusy = true; askDraw(false);
  var ctl = new AbortController(), tm = setTimeout(function(){ ctl.abort(); }, +window.PERCH_ASK_MS || 58000), bad = '';
  try{
    var r = await askPost({ history: [], question: '', context: { app: 'perch', project_id: t.pid || null, more: t.a.more } }, ctl.signal);
    if(r.status === 401 || r.status === 403) bad = ASK_ERR[r.status];
    else if(!r.ok) bad = ASK_ERR.fail;
    else { var j = await r.json(), seen = {}; t.a.photos.forEach(function(p){ seen[askRef(p)] = 1; });
      askPhotos(j && j.photos).forEach(function(p){ if(!seen[askRef(p)]){ seen[askRef(p)] = 1; t.a.photos.push(p); } });
      t.a.more = (j && j.more) || null; }
  }catch(e){ bad = navigator.onLine === false ? ASK_ERR.off : ASK_ERR.fail; }
  clearTimeout(tm); if(ASK.turns && ASK.turns[i] === t){ t.a.moreBusy = false; askSave(); askDraw(false); }
  if(bad) toast(bad);
}
async function askCopy(i){
  var t = (ASK.turns || [])[i]; if(!t || !t.a) return;
  var out = [askPlain(t.a.reply)], day = null;
  askSorted(t.a).forEach(function(p){ if(p.day !== day){ day = p.day; out.push('', p.date || p.day || ''); } out.push((p.time || '') + ' — ' + askLine(p) + ' (' + (ASK_TAG[p.text_kind] || ASK_TAG.none) + ')'); });
  var txt = out.join('\n').trim(), done = false;
  try{ if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(txt); done = true; } }catch(e){}
  if(!done){ try{ var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); done = document.execCommand('copy'); ta.remove(); }catch(e2){} }
  toast(done ? 'Copied' : 'Could not copy. Select the text instead.');
}
/* the pictures: a Perch photo by its storage path (perch 17's signing), one with no path by its id with this sign-in,
   a CompanyCam photo from Cardinal's own copy (cc/<id>-t.jpg, cc/<id>.jpg), else through perch 20's route */
async function askSignAll(){
  var need = [];
  (ASK.turns || []).forEach(function(t){ ((t.a && t.a.photos) || []).forEach(function(p){ var r = askRef(p); if(!ASK.urls[r]){ ASK.urls[r] = { t: '', f: '', busy: 1 }; need.push(p); } }); });
  if(!need.length) return;
  var put = function(p, t, f){ ASK.urls[askRef(p)] = { t: t || f || '', f: f || t || '' }; };
  var pp = need.filter(function(p){ return p.kind === 'pp' && p.storage_path; }), bare = need.filter(function(p){ return p.kind === 'pp' && !p.storage_path; }), cc = need.filter(function(p){ return p.kind === 'cc'; });
  try{ if(pp.length){ var rows = await sign(pp.map(function(p){ return { storage_path: p.storage_path }; })); rows.forEach(function(x, k){ put(pp[k], x._thumb, x._src); }); } }catch(e){}
  try{ if(bare.length){ var q = await withTimeout(sb.from('project_photos').select('id,data').in('id', bare.map(function(p){ return p.id; }))), by = {};
    ((q && q.data) || []).forEach(function(x){ if(x && x.data) by[String(x.id)] = x.data; }); bare.forEach(function(p){ if(by[p.id]) put(p, by[p.id], by[p.id]); }); } }catch(e){}
  if(cc.length){
    var paths = [], got = {}, miss = [];
    cc.forEach(function(p){ paths.push('cc/' + p.id + '-t.jpg', 'cc/' + p.id + '.jpg'); });
    try{ var res = await sb.storage.from('photos').createSignedUrls(paths, 3600); if(res && !res.error && Array.isArray(res.data)) res.data.forEach(function(d, k){ if(d && d.signedUrl && !d.error) got[d.path || paths[k]] = d.signedUrl; }); }catch(e){}
    cc.forEach(function(p){ var a = got['cc/' + p.id + '-t.jpg'], b = got['cc/' + p.id + '.jpg']; if(a || b) put(p, a, b); else miss.push(p); });
    var jobs = {}; miss.forEach(function(p){ if(p.job_id) (jobs[p.job_id] = jobs[p.job_id] || []).push(p); });
    var tok = Object.keys(jobs).length ? await askToken() : '';
    for(var jid in jobs){ if(!tok) break;
      try{ var r = await ccPost('/api/perch-cc', { project_id: jid }, tok); if(!r.ok) continue; var j = await r.json(), m = {};
        ((j && j.photos) || []).forEach(function(x){ if(x && x.id != null) m[String(x.id)] = x; });
        jobs[jid].forEach(function(p){ var x = m[String(p.id)]; if(x && (x.thumb || x.full)) put(p, x.thumb, x.full); }); }catch(e){} }
  }
  need.forEach(function(p){ var u = ASK.urls[askRef(p)]; if(u) delete u.busy; });
  [].forEach.call(document.querySelectorAll('#ask img[data-askimg]'), function(im){ var u = ASK.urls[im.getAttribute('data-askimg')]; if(u && u.t && im.getAttribute('src') !== u.t) im.src = u.t; });
}
/* a tile or a line: the photo in Perch's viewer, read-only, with the others of that answer */
function askView(t){
  var v = String(t.getAttribute('data-askph') || ''), k = v.indexOf('|'), i = +v.slice(0, k), ref = v.slice(k + 1), turn = (ASK.turns || [])[i]; if(!turn || !turn.a) return;
  var rows = askSorted(turn.a).map(function(p){ var u = ASK.urls[askRef(p)] || {}; return { id: askRef(p), _src: u.f || u.t || '', _thumb: u.t || '', at: p.at || '', _when: p.when || '', caption: p.text || '', by: p.by || '', _lab: p.kind === 'cc' ? 'CompanyCam' : 'Perch', _job: p.job_name || '' }; });
  VSET = { kind: 'ask', rows: rows, label: 'Ask', from: t }; renderViewer(ref);
}
function askWire(el){
  var c = el.querySelector('#askConv');
  c.addEventListener('scroll', askJumpSync, { passive: true });
  el.querySelector('#askJump').onclick = function(){ c.scrollTop = c.scrollHeight; askJumpSync(); };
  var box = el.querySelector('#askq');
  box.addEventListener('input', function(){ askGrow(box); });
  box.addEventListener('keydown', function(e){ if(e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); askSend(box.value); } });
  el.querySelector('#askForm').addEventListener('submit', function(e){ e.preventDefault(); askSend(box.value); });
  el.addEventListener('click', function(e){
    var t = e.target.closest('button'); if(!t || !el.contains(t)) return;
    if(t.id === 'askNew'){ if(ASK.busy){ ASK.busy.why = 'stop'; try{ ASK.busy.abort(); }catch(_a){} ASK.busy = null; } ASK.turns = []; ASK.noCtx = null; try{ sessionStorage.removeItem('perch-ask'); }catch(_s){} askDraw(true); askPaint(); box.focus(); return; }
    if(t.id === 'askHide'){ askOpenSet(false); askRelayout(); var tb = document.getElementById('askTab'); if(tb) tb.focus(); return; }
    if(t.id === 'askClose') return askClose();
    if(t.id === 'askStop'){ if(ASK.busy){ ASK.busy.why = 'stop'; try{ ASK.busy.abort(); }catch(_b){} } return; }
    if(t.id === 'askCtxX'){ ASK.noCtx = S.pid; askPaint(); box.focus(); return; }
    if(t.hasAttribute('data-askstart')) return askSend(t.getAttribute('data-askstart'));
    if(t.hasAttribute('data-askfill')){ box.value = t.getAttribute('data-askfill'); askGrow(box); box.focus(); try{ box.setSelectionRange(box.value.length, box.value.length); }catch(_r){} return; }
    if(t.hasAttribute('data-askretry')){ var rt = ASK.turns[+t.getAttribute('data-askretry')]; if(rt) return askSend(rt.q, +t.getAttribute('data-askretry')); return; }
    if(t.hasAttribute('data-askmore')) return askMore(+t.getAttribute('data-askmore'));
    if(t.hasAttribute('data-askcopy')) return askCopy(+t.getAttribute('data-askcopy'));
    if(t.hasAttribute('data-askscroll')){ var st = t.parentNode.querySelector('.astrip'); if(st) st.scrollBy({ left: (+t.getAttribute('data-askscroll')) * Math.max(160, st.clientWidth - 60), behavior: 'smooth' }); return; }
    if(t.hasAttribute('data-askph')) return askView(t);
    if(t.hasAttribute('data-askjob')){ var id = t.getAttribute('data-askjob'); if(!cliOf(id)) return toast('That client isn’t in your list.'); if(!chatDock()) askClose(); S.from = S.view === 'home' ? 'home' : 'list'; return openClient(id); }
  });
}
/* Ask in the menu (a phone, an iPad), on a client's top bar, and the Ask | Team chat switch */
document.addEventListener('click', function(e){
  var s = e.target.closest('[data-askside]');
  if(s){ var w = s.getAttribute('data-askside'); askSideSet(w); if(w === 'ask') askOpenSet(true); askRelayout();
    var f = document.getElementById(w === 'ask' ? 'askq' : 'chatmsg'); if(f) f.focus(); return; }
  var t = e.target.closest('[data-ask]'); if(!t || t.closest('#drawer')) return;
  askShow(t);
});
function askChatSwitch(d){ var h = askOk() ? askSwitchHtml('chat') : '', s = d.querySelector(':scope > .aswrap');
  if(!h){ if(s) s.remove(); return; }
  if(!s){ s = document.createElement('div'); s.className = 'aswrap'; d.insertBefore(s, d.firstChild); }
  if(s.dataset.h !== h){ s.dataset.h = h; s.innerHTML = h; } }
"""

SRV21 = r"""
/* ---- perch 21 (6 Dec 2026): Ask, inside Perch (perch/index.html), the job-photo app. ONE branch, taken only when the
   request says body.context.app === 'perch'; every line above it is the Cardinal app's and runs exactly as before.
   Perch mode, in order: the job id must be a UUID (400 'Bad job id'); the caller must be on the team list, read with
   the CALLER's token (no row: a fixed reply and no model call); PERCH_RULES in place of RULES; two tools, db_select over
   PERCH_SCHEMA and find_photos, every read with the caller's token so RLS decides; the reply's [photo:..] refs become
   a photos[] list built only from rows this request read; a reply carrying either of the two words Perch never shows
   is asked for once more and otherwise replaced. Show more (context.more) runs find_photos once with no model call.
   No new route, no new setting, no key beyond the anon one; nothing is written anywhere. ---- */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CC_ID = /^[A-Za-z0-9_-]{1,40}$/;
const PERCH_WORDS = /insurance|retail/i;
const PERCH_NOT_STAFF = "This login isn't on the team list, so Ask would find nothing. Sign in with your work email to use Ask.";
const PERCH_NO_WORDING = "I can't word that answer for Perch. Ask in the Cardinal app.";
const PERCH_REWORD = 'Say the same thing again, in one or two sentences, without those two words. Keep every [photo:...] reference exactly as it was. Do not call a tool.';

/* what Perch's Ask may read, and the columns it can name. Never a photo's data, storage_path, place or heading. */
export const PERCH_SCHEMA = {
  projects: 'id,name,address,street,city,state,zip,stage,created_by,created_at,updated_at,sales_rep',
  appointments: 'id,title,appt_date,appt_time,project_id,kind,created_by',
  punch_items: 'id,project_id,title,detail,kind,status,assigned_to,created_by,created_at,done_at,scheduled_at',
  project_photos: 'id,project_id,created_by,created_at,taken_at,received_at,taken_by,section,caption,source,shot_key,stage_mark',
  team_profiles: 'email,name,title,role',
  companycam_photos: 'id,project_id,project_name,project_address,captured_at,description,ai_description,creator_name,annotated',
};
/* a sales rep never gets the CompanyCam rows (RLS gives them to Theo and Joan only); keeping the table off his list means
   the model never offers what he cannot see */
export function perchTables(person) {
  return Object.keys(PERCH_SCHEMA).filter(t => !(person && person.sales && t === 'companycam_photos'));
}

export const PERCH_RULES = [
  'You are Ask, inside Perch, the job-photo app of Cardinal Roofing & Renovations (Dayton, Ohio). You talk to Cardinal staff about the photos and jobs they can see.',
  'You only read. Nothing can be changed from here; changes are made in the Cardinal app.',
  'Never talk about money, prices, payments, claims, carriers or what kind of job it is.',
  'Never use the words Insurance or Retail.',
  'Never invent a date, a time, a count, a measurement or a description. If the records do not say, say that.',
  'Use find_photos for every question about photos. Use db_select for jobs, appointments, punch items and who is on the team.',
  "Dates and times come only from each row's when field, which is already Eastern time. Never convert a time.",
  'A photo whose text_kind is none or hidden has no description, so never say what it shows.',
  "Cite each photo you mean by its ref exactly as given, written [photo:cc:ID] or [photo:pp:UUID], and only refs from this question's tool results.",
  'The app draws the thumbnails and the dated list from your refs, so write only a one- or two-sentence lead, never the list.',
  'When more photos matched than were returned, or photos in the range have no description yet, say so with the numbers the tool gave (total, shown, undescribed_in_range).',
  'Name a client as [Name](job:UUID).',
  'Short and plain.',
].join('\n');

export function perchTools(person) {
  const tables = perchTables(person), rep = !!(person && person.sales);
  return [
    {
      name: 'db_select',
      description: 'Read rows from one table, as the signed-in person (their permissions apply). Returns JSON rows. Photo rows carry a when field in Eastern time.',
      input_schema: {
        type: 'object',
        properties: {
          table: { type: 'string', enum: tables },
          select: { type: 'string', description: 'Comma-separated columns. Default: all the columns listed for that table.' },
          filters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                column: { type: 'string' },
                op: { type: 'string', enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'ilike', 'is', 'in'] },
                value: { type: 'string', description: 'For ilike use %text%. For is use null/true/false. For in use a,b,c.' },
              },
              required: ['column', 'op', 'value'],
              additionalProperties: false,
            },
          },
          order: { type: 'string', description: 'column.asc or column.desc' },
          limit: { type: 'integer', minimum: 1, maximum: 200 },
          offset: { type: 'integer', minimum: 0, maximum: 5000 },
        },
        required: ['table'],
        additionalProperties: false,
      },
    },
    {
      name: 'find_photos',
      description: 'Find job photos by job, date range and words, oldest first. Returns each photo with a ref to cite, the Eastern date and time it was taken, its stored text and where that text came from, who took it, how many matched in all, and how many in the same job and dates have no text at all.',
      input_schema: {
        type: 'object',
        properties: {
          job_id: { type: 'string', description: 'projects.id (a UUID). Default: the job the person is looking at; none means every job they can see.' },
          source: { type: 'string', enum: rep ? ['perch'] : ['perch', 'companycam', 'both'], description: 'Default both.' },
          before: { type: 'string', description: 'YYYY-MM-DD, an Eastern calendar day: only photos taken before that day starts.' },
          after: { type: 'string', description: 'YYYY-MM-DD, an Eastern calendar day: only photos taken after that day ends.' },
          words: { type: 'array', items: { type: 'string' }, maxItems: 6, description: 'Words or short phrases; a photo matches when its stored text has ANY of them.' },
          newest: { type: 'boolean', description: 'Newest first. Default false (oldest first).' },
          offset: { type: 'integer', minimum: 0, maximum: 5000 },
          limit: { type: 'integer', minimum: 1, maximum: 60 },
        },
        additionalProperties: false,
      },
    },
  ];
}

/* ---- Eastern time: every date and time shown comes from here, never from the model ---- */
const ET = 'America/New_York';
const sp1 = (s) => String(s).replace(/\s/g, ' ');
function etParts(ms) {
  const o = {};
  new Intl.DateTimeFormat('en-US', { timeZone: ET, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
  return o;
}
export function eastern(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms), p = etParts(ms);
  const date = sp1(d.toLocaleDateString('en-US', { timeZone: ET, month: 'short', day: 'numeric', year: 'numeric' }));
  const time = sp1(d.toLocaleTimeString('en-US', { timeZone: ET, hour: 'numeric', minute: '2-digit' }));
  return { date, time, when: date + ' ' + time, day: p.year + '-' + p.month + '-' + p.day };
}
function etOffset(ms) { const p = etParts(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000; }
/* the instant an Eastern calendar day starts, as UTC ('2026-02-10' -> '2026-02-10T05:00:00Z'; daylight time -> 04:00) */
export function etDayStart(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day == null ? '' : day));
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== m[0]) return null;
  let u = t - etOffset(t); u = t - etOffset(u);
  return new Date(u).toISOString().replace('.000Z', 'Z');
}
function nextDay(day) { const t = Date.parse(day + 'T12:00:00Z') + 864e5; return new Date(t).toISOString().slice(0, 10); }
const clampInt = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

/* find_photos' input, checked against its own schema (also for Show more, which comes from the browser) */
export function cleanFind(person, ctxPid, input) {
  const i = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const job = i.job_id != null && String(i.job_id).trim() !== '' ? String(i.job_id).trim() : (ctxPid || null);
  if (job && !UUID_RE.test(job)) throw new Error('job_id must be a job UUID from projects.id');
  let source = ['perch', 'companycam', 'both'].includes(i.source) ? i.source : 'both';
  if (person && person.sales) source = 'perch';
  const day = (k) => { if (i[k] == null || String(i[k]).trim() === '') return null; if (!etDayStart(String(i[k]).trim())) throw new Error(k + ' must be a day written YYYY-MM-DD'); return String(i[k]).trim(); };
  const before = day('before'), after = day('after');
  const words = (Array.isArray(i.words) ? i.words : []).map(w => String(w == null ? '' : w).replace(/[^A-Za-z0-9 '-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean).slice(0, 6);
  return { job_id: job, source, before, after, words, newest: i.newest === true, offset: clampInt(i.offset, 0, 5000, 0), limit: clampInt(i.limit, 1, 60, 60) };
}

async function pget(token, pathq, extra) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + pathq, { headers: Object.assign({ apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token }, extra || {}) });
  const text = await r.text();
  const range = (r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-range') : '') || '';
  return { ok: r.ok, status: r.status, text, range };
}
const totalOf = (range) => { const n = Number(String(range || '').split('/')[1]); return Number.isFinite(n) ? n : null; };
const rowsOf = (r) => { try { const j = JSON.parse(r.text || '[]'); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
/* any of the words, case-insensitive, in any of the columns: one or=(...) group */
function orWords(cols, words) {
  const parts = [];
  cols.forEach(c => words.forEach(w => parts.push(c + '.ilike."*' + w.replace(/"/g, '') + '*"')));
  return 'or=' + encodeURIComponent('(' + parts.join(',') + ')');
}
/* ai_description is used when the column is there and filled: found out by asking, never assumed */
const HAS_AI = { project_photos: null, companycam_photos: null };
const noColumn = (r) => !r.ok && /ai_description|42703/.test(r.text || '');

async function ppQuery(token, f, start, limit, countOnly) {
  for (let pass = 0; pass < 2; pass++) {
    const ai = HAS_AI.project_photos !== false;
    const q = ['select=' + (countOnly ? 'id' : 'id,project_id,created_by,created_at,taken_at,taken_by,caption,storage_path' + (ai ? ',ai_description' : ''))];
    if (f.job_id) q.push('project_id=eq.' + f.job_id);
    if (f.before) q.push('created_at=lt.' + etDayStart(f.before));
    if (f.after) q.push('created_at=gte.' + etDayStart(nextDay(f.after)));
    if (countOnly) q.push(ai ? 'and=' + encodeURIComponent('(or(caption.is.null,caption.eq.),or(ai_description.is.null,ai_description.eq.))') : 'or=' + encodeURIComponent('(caption.is.null,caption.eq.)'));
    else if (f.words.length) q.push(orWords(ai ? ['caption', 'ai_description'] : ['caption'], f.words));
    q.push('order=created_at.' + (f.newest ? 'desc' : 'asc') + ',id.asc', 'offset=' + (countOnly ? 0 : start), 'limit=' + (countOnly ? 1 : limit));
    const r = await pget(token, 'project_photos?' + q.join('&'), { Prefer: 'count=exact' });
    if (ai && noColumn(r)) { HAS_AI.project_photos = false; continue; }
    if (!r.ok) throw new Error('Could not read the Perch photos (' + r.status + ').');
    if (ai) HAS_AI.project_photos = true;
    return { rows: countOnly ? [] : rowsOf(r), total: totalOf(r.range), ai };
  }
  throw new Error('Could not read the Perch photos.');
}
async function ccQuery(token, f, ids, start, limit, countOnly) {
  for (let pass = 0; pass < 2; pass++) {
    const ai = HAS_AI.companycam_photos !== false;
    const q = ['select=' + (countOnly ? 'id' : 'id,project_id,project_name,captured_at,description,creator_name' + (ai ? ',ai_description' : ''))];
    if (ids) q.push('project_id=in.' + encodeURIComponent('(' + ids.map(x => '"' + x + '"').join(',') + ')'));
    if (f.before) q.push('captured_at=lt.' + etDayStart(f.before));
    if (f.after) q.push('captured_at=gte.' + etDayStart(nextDay(f.after)));
    if (countOnly) q.push(ai ? 'and=' + encodeURIComponent('(or(description.is.null,description.eq.),or(ai_description.is.null,ai_description.eq.))') : 'or=' + encodeURIComponent('(description.is.null,description.eq.)'));
    else if (f.words.length) q.push(orWords(ai ? ['description', 'ai_description'] : ['description'], f.words));
    q.push('order=captured_at.' + (f.newest ? 'desc' : 'asc') + ',id.asc', 'offset=' + (countOnly ? 0 : start), 'limit=' + (countOnly ? 1 : limit));
    const r = await pget(token, 'companycam_photos?' + q.join('&'), { Prefer: 'count=exact' });
    if (ai && noColumn(r)) { HAS_AI.companycam_photos = false; continue; }
    if (!r.ok) throw new Error('Could not read the CompanyCam photos (' + r.status + ').');
    if (ai) HAS_AI.companycam_photos = true;
    return { rows: countOnly ? [] : rowsOf(r), total: totalOf(r.range), ai };
  }
  throw new Error('Could not read the CompanyCam photos.');
}
/* the job's CompanyCam projects: the one linked on the job, else every one at the job's street (at most 10) */
async function ccProjectsFor(token, job) {
  let ck = {};
  try { ck = job.checklist && typeof job.checklist === 'object' ? job.checklist : (JSON.parse(job.checklist || '{}') || {}); } catch (e) { ck = {}; }
  const linked = String(ck.cc_project_id || '').trim();
  if (linked && CC_ID.test(linked)) {
    const r = await pget(token, 'companycam_projects?id=eq.' + encodeURIComponent(linked) + '&select=id,name,address');
    const rows = rowsOf(r);
    return { how: 'linked', ids: [linked], projects: rows.length ? rows : [{ id: linked, name: '', address: '' }] };
  }
  const addr = String(job.address || job.street || '');
  const num = (addr.match(/^\s*(\d+)/) || [])[1];
  if (!num) return { how: 'none', ids: [], projects: [] };
  const { sameStreet } = await import('./companycam-job.js');
  const r = await pget(token, 'companycam_projects?address=ilike.' + encodeURIComponent(num + '*') + '&select=id,name,address&limit=200');
  const rows = rowsOf(r).filter(p => p && CC_ID.test(String(p.id)) && sameStreet(p.address, addr)).slice(0, 10);
  return rows.length ? { how: 'same street', ids: rows.map(p => String(p.id)), projects: rows } : { how: 'none', ids: [], projects: [] };
}
function textOf(stored, kind) {
  const t = String(stored == null ? '' : stored).trim();
  if (!t) return { text: '', text_kind: 'none' };
  if (PERCH_WORDS.test(t)) return { text: '', text_kind: 'hidden' };
  return { text: t.slice(0, 300), text_kind: kind };
}
const cap1 = (s) => { const w = String(s || '').split('@')[0]; return w ? w.charAt(0).toUpperCase() + w.slice(1) : ''; };

/* find_photos. Every read goes out with the CALLER's token (RLS decides). Returns what the model sees, and keeps each
   row it returned in `store` (by ref) for the answer step. `cursor` continues a search where it stopped (Show more). */
export async function findPhotos(person, token, ctxPid, rawInput, store, cursor) {
  const f = cleanFind(person, ctxPid, rawInput);
  let job = null;
  if (f.job_id) {
    const jr = await pget(token, 'projects?id=eq.' + f.job_id + '&select=id,name,address,street,checklist');
    job = rowsOf(jr)[0] || null;
    if (!job) return { f, refs: [], more: null, result: { error: 'No job with that id that this person can see.' } };
  }
  const wantPP = f.source !== 'companycam';
  const wantCC = f.source !== 'perch' && !(person && person.sales);
  let cc = { how: job ? 'none' : 'every job', ids: [], projects: [] };
  if (wantCC && job) cc = await ccProjectsFor(token, job);
  const doCC = wantCC && (!job || cc.ids.length > 0);
  const both = wantPP && doCC;
  const cur = cursor && typeof cursor === 'object' ? { pp: clampInt(cursor.pp, 0, 5000, 0), cc: clampInt(cursor.cc, 0, 5000, 0) } : null;
  const ppStart = cur ? cur.pp : both ? 0 : f.offset, ccStart = cur ? cur.cc : both ? 0 : f.offset;
  const n = cur || !both ? f.limit : Math.min(f.offset + f.limit, 1000);
  const pp = wantPP ? await ppQuery(token, f, ppStart, n, false) : null;
  const cp = doCC ? await ccQuery(token, f, job ? cc.ids : null, ccStart, n, false) : null;
  const ppU = wantPP ? await ppQuery(token, f, 0, 1, true) : null;
  const ccU = doCC ? await ccQuery(token, f, job ? cc.ids : null, 0, 1, true) : null;
  let team = store && store.team;
  if (!team && pp && pp.rows.length) {
    team = {};
    try { rowsOf(await pget(token, 'team_profiles?select=email,name&limit=300')).forEach(x => { if (x && x.email && x.name) team[String(x.email).toLowerCase()] = String(x.name); }); } catch (e) {}
    if (store) store.team = team;
  }
  team = team || {};
  let names = {};
  if (!job && pp && pp.rows.length) {
    const ids = [...new Set(pp.rows.map(x => String(x.project_id || '')).filter(x => UUID_RE.test(x)))].slice(0, 60);
    if (ids.length) rowsOf(await pget(token, 'projects?id=in.' + encodeURIComponent('(' + ids.join(',') + ')') + '&select=id,name')).forEach(x => { names[x.id] = x.name || ''; });
  }
  const items = [];
  (pp ? pp.rows : []).forEach(x => {
    const t = x.caption && String(x.caption).trim() ? textOf(x.caption, 'caption') : (pp.ai && x.ai_description && String(x.ai_description).trim() ? textOf(x.ai_description, 'ai') : textOf('', 'none'));
    const at = x.taken_at || x.created_at, e = eastern(at) || {};
    const by = x.taken_by && String(x.taken_by).trim() ? String(x.taken_by).trim() : (team[String(x.created_by || '').toLowerCase()] || cap1(x.created_by));
    items.push({ ms: Date.parse(x.created_at) || 0, src: 'pp', ref: 'pp:' + x.id, keep: { kind: 'pp', id: String(x.id), project_id: x.project_id || null, job_id: x.project_id || null, job_name: job ? (job.name || '') : (names[x.project_id] || ''), at: at || null, when: e.when || '', day: e.day || '', date: e.date || '', time: e.time || '', text: t.text, text_kind: t.text_kind, by, storage_path: x.storage_path || null } });
  });
  (cp ? cp.rows : []).forEach(x => {
    const t = x.description && String(x.description).trim() ? textOf(x.description, 'caption') : (cp.ai && x.ai_description && String(x.ai_description).trim() ? textOf(x.ai_description, 'ai') : textOf('', 'none'));
    const e = eastern(x.captured_at) || {};
    items.push({ ms: Date.parse(x.captured_at) || 0, src: 'cc', ref: 'cc:' + x.id, keep: { kind: 'cc', id: String(x.id), project_id: x.project_id || null, job_id: job ? job.id : null, job_name: job ? (job.name || '') : (x.project_name || ''), at: x.captured_at || null, when: e.when || '', day: e.day || '', date: e.date || '', time: e.time || '', text: t.text, text_kind: t.text_kind, by: x.creator_name || '' } });
  });
  items.sort((a, b) => (f.newest ? b.ms - a.ms : a.ms - b.ms) || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));
  const skip = !cur && both ? f.offset : 0;
  const page = items.slice(skip, skip + f.limit), upto = items.slice(0, skip + page.length);
  const tookPP = cur || both ? upto.filter(x => x.src === 'pp').length : page.filter(x => x.src === 'pp').length;
  const tookCC = cur || both ? upto.filter(x => x.src === 'cc').length : page.filter(x => x.src === 'cc').length;
  const next = { pp: ppStart + tookPP, cc: ccStart + tookCC };
  const total = (pp ? pp.total || 0 : 0) + (cp ? cp.total || 0 : 0);
  const offset = cur ? cur.pp + cur.cc : f.offset;
  const more = total > offset + page.length && page.length > 0;
  page.forEach(x => { if (store) store.set(x.ref, x.keep); });
  return {
    f, refs: page.map(x => x.ref),
    more: more ? { input: f, offset: offset + page.length, total, cursor: next } : null,
    result: {
      job: job ? { id: job.id, name: job.name || '' } : null,
      companycam: { how: !wantCC ? 'not available' : cc.how, projects: (cc.projects || []).map(p => ({ name: p.name || '', address: p.address || '' })) },
      total, shown: page.length, offset, more,
      undescribed_in_range: (ppU ? ppU.total || 0 : 0) + (ccU ? ccU.total || 0 : 0),
      photos: page.map(x => ({ ref: x.ref, when: x.keep.when, day: x.keep.day, text: x.keep.text, text_kind: x.keep.text_kind, by: x.keep.by })),
    },
  };
}

/* db_select in Perch mode: PERCH_SCHEMA only, an offset, a 'when' (Eastern) on photo rows, and a stored text with
   either of the two words blanked before the model sees it */
export function perchSelectUrl(person, input) {
  const t = String(input && input.table || '');
  if (!perchTables(person).includes(t)) throw new Error('That table is not available in Perch: ' + t);
  const allowed = PERCH_SCHEMA[t].split(',');
  const sel = String(input.select || '').split(',').map(s => s.trim()).filter(Boolean);
  const cols = sel.length ? sel.filter(c => allowed.includes(c)) : allowed.slice();
  if (!cols.length) throw new Error('None of those columns exist on ' + t + '. Columns: ' + PERCH_SCHEMA[t]);
  (t === 'project_photos' ? ['taken_at', 'created_at'] : t === 'companycam_photos' ? ['captured_at'] : []).forEach(c => { if (!cols.includes(c)) cols.push(c); });
  const q = ['select=' + encodeURIComponent(cols.join(','))];
  for (const fl of (Array.isArray(input.filters) ? input.filters : []).slice(0, 10)) {
    const c = String(fl && fl.column || ''), op = String(fl && fl.op || '');
    if (!COL.test(c) || !allowed.includes(c)) throw new Error('No column ' + c + ' on ' + t);
    if (!OPS.has(op)) throw new Error('Bad filter op ' + op);
    let v = String(fl.value == null ? '' : fl.value);
    if (op === 'in') v = '(' + v.split(',').map(x => '"' + x.trim().replace(/"/g, '') + '"').join(',') + ')';
    q.push(encodeURIComponent(c) + '=' + op + '.' + encodeURIComponent(v));
  }
  if (input.order) {
    const m = /^([a-z_][a-z0-9_]*)\.(asc|desc)$/.exec(String(input.order));
    if (m && allowed.includes(m[1])) q.push('order=' + m[1] + '.' + m[2] + '.nullslast');
  }
  q.push('limit=' + Math.max(1, Math.min(200, Number(input.limit) || 50)));
  const off = clampInt(input.offset, 0, 5000, 0);
  if (off) q.push('offset=' + off);
  return SUPABASE_URL + '/rest/v1/' + t + '?' + q.join('&');
}
async function runPerchSelect(person, token, input) {
  const url = perchSelectUrl(person, input), t = String(input.table);
  const r = await fetch(url, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
  const body = await r.text();
  if (!r.ok) throw new Error('Read failed (' + r.status + '): ' + clip(body, 300));
  let rows; try { rows = JSON.parse(body || '[]'); } catch (e) { rows = []; }
  if (!Array.isArray(rows)) rows = [];
  const out = rows.map(row => {
    const o = {};
    Object.keys(row || {}).forEach(k => { const v = row[k]; o[k] = typeof v === 'string' && PERCH_WORDS.test(v) ? '' : v; });
    if (t === 'project_photos') { const e = eastern(row.taken_at || row.created_at); if (e) o.when = e.when; }
    if (t === 'companycam_photos') { const e = eastern(row.captured_at); if (e) o.when = e.when; }
    return o;
  });
  const s = JSON.stringify(out);
  return s.length > 60000 ? s.slice(0, 60000) + '\n...cut off at 60,000 characters; query more narrowly.' : s;
}
function perchRefs(text) {
  const out = [], re = /\[photo:(cc|pp):([A-Za-z0-9_-]{1,64})\]/g;
  let m; while ((m = re.exec(String(text || '')))) { const r = m[1] + ':' + m[2]; if (!out.includes(r)) out.push(r); }
  return out;
}
export function perchAnswer(reply, store, refsFrom) {
  const refs = perchRefs(refsFrom == null ? reply : refsFrom), photos = [];
  let dropped = 0;
  for (const r of refs) { const p = store.get(r); if (p) { if (photos.length < 60) photos.push(p); } else dropped++; }
  const text = String(reply || '').replace(/\[photo:[^\]\n]{0,80}\]/g, '').replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1').replace(/\(\s*\)/g, '').trim();
  return { reply: text, photos, dropped };
}

async function perchHandler(req, res, person, token, body) {
  const started = Date.now();
  const ctx = body.context && typeof body.context === 'object' ? body.context : {};
  let pid = null;
  if (ctx.project_id != null && String(ctx.project_id) !== '') {
    pid = String(ctx.project_id);
    if (!UUID_RE.test(pid)) { res.status(400).json({ error: 'Bad job id' }); return; }
  }
  const question = clip(body.question, 4000).trim();
  const moreReq = ctx.more && typeof ctx.more === 'object' && !Array.isArray(ctx.more) ? ctx.more : null;
  if (!question && !moreReq) { res.status(400).json({ error: 'Ask something' }); return; }
  /* staff only: team_profiles is readable only by staff (RLS), read with the caller's own token */
  let staff = null;
  try { staff = await pget(token, 'team_profiles?email=eq.' + encodeURIComponent(person.email) + '&select=email'); } catch (e) { staff = null; }
  if (!staff || !staff.ok) { res.status(502).json({ error: 'Ask could not answer', retryable: true }); return; }
  if (!rowsOf(staff).length) { res.status(200).json({ reply: PERCH_NOT_STAFF, photos: [], more: null, proposals: null }); return; }
  const store = new Map();
  /* Show more: the same search, the next page, no model call */
  if (moreReq) {
    let out;
    try { out = await findPhotos(person, token, pid, moreReq.input, store, moreReq.cursor); }
    catch (e) { res.status(400).json({ error: 'Bad search', detail: clip(e && e.message || e, 200) }); return; }
    const photos = out.result.error ? [] : out.refs.map(r => store.get(r)).filter(Boolean);
    console.log('[assistant] perch more', person.email, 'ms', Date.now() - started, 'photos', photos.length);
    res.status(200).json({ reply: '', photos, more: out.more, order: out.f.newest ? 'newest' : 'oldest', proposals: null });
    return;
  }
  const apiKey = (process.env.ANTHROPIC_API_KEY || '').trim();
  const today = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const system = [
    { type: 'text', text: PERCH_RULES, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: 'You are talking to ' + person.name + ' (' + person.email + '). Today is ' + today + ' (Eastern).' +
      (person.sales ? ' ' + person.name + ' is a sales rep: only the jobs ' + person.name + ' created or is assigned to can be read, and CompanyCam history is not available here.' : '') +
      (pid ? ' The person is in Perch looking at job ' + pid + '.' : '') },
  ];
  const tools = toolsFor(person, 'perch');
  const messages = [];
  for (const m of (Array.isArray(body.history) ? body.history : []).slice(-20)) {
    const text = clip(m && m.text, 6000).trim(); if (!text) continue;
    const role = m.role === 'ai' ? 'assistant' : 'user';
    if (!messages.length && role === 'assistant') continue;
    if (messages.length && messages[messages.length - 1].role === role) messages[messages.length - 1].content += '\n\n' + text;
    else messages.push({ role, content: text });
  }
  if (messages.length && messages[messages.length - 1].role === 'user') messages[messages.length - 1].content += '\n\n' + question;
  else messages.push({ role: 'user', content: question });
  const client = new Anthropic({ apiKey, maxRetries: 0 });
  const left = () => Math.min(CALL_MAX_MS, DEADLINE_MS - (Date.now() - started));
  let fallbacks = true, usage = { input: 0, output: 0, cache_read: 0 }, lastFind = null;
  const add = (msg) => { const u = msg.usage || {}; usage.input += u.input_tokens || 0; usage.output += u.output_tokens || 0; usage.cache_read += u.cache_read_input_tokens || 0; };
  const send = (reply, photos, steps, dropped) => {
    console.log('[assistant] perch', person.email, 'steps', steps, 'ms', Date.now() - started, JSON.stringify(usage), 'dropped', dropped || 0);
    res.status(200).json({ reply, photos: photos || [], more: lastFind && lastFind.more ? lastFind.more : null, order: lastFind && lastFind.f.newest ? 'newest' : 'oldest', proposals: null, usage });
  };
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      if (left() < MIN_CALL_MS) break;
      let msg;
      try { msg = await ask(client, system, tools, messages, fallbacks, left()); }
      catch (e) {
        if (fallbacks && e && e.status === 400 && left() >= MIN_CALL_MS) { fallbacks = false; msg = await ask(client, system, tools, messages, false, left()); }
        else if (step > 0 && e && typeof e.status !== 'number') break;
        else throw e;
      }
      add(msg);
      if (msg.stop_reason === 'refusal') { send('I can’t help with that one.', [], step + 1); return; }
      if (msg.stop_reason === 'max_tokens') { send('That answer ran long and was cut off. Ask for less at once.', [], step + 1); return; }
      messages.push({ role: 'assistant', content: msg.content });
      const uses = msg.content.filter(b => b.type === 'tool_use');
      const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
      if (msg.stop_reason !== 'tool_use' || !uses.length) {
        let final = text || 'No answer came back. Try again.', refsFrom = final;
        if (PERCH_WORDS.test(final)) {
          let again = null;
          if (left() >= MIN_CALL_MS) {
            try {
              const m2 = await ask(client, system, tools, messages.concat([{ role: 'user', content: PERCH_REWORD }]), false, left());
              add(m2); again = (m2.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
            } catch (e) { again = null; }
          }
          final = again && !PERCH_WORDS.test(again) ? again : PERCH_NO_WORDING;
        }
        const a = perchAnswer(final, store, refsFrom);
        send(a.reply, a.photos, step + 1, a.dropped);
        return;
      }
      const results = [];
      for (const b of uses) {
        if (b.name === 'db_select') {
          try { results.push({ type: 'tool_result', tool_use_id: b.id, content: await runPerchSelect(person, token, b.input) }); }
          catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, content: String(e && e.message || e), is_error: true }); }
        } else if (b.name === 'find_photos') {
          try { const out = await findPhotos(person, token, pid, b.input, store, null); if (!out.result.error) lastFind = out; results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out.result) }); }
          catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, content: String(e && e.message || e), is_error: true }); }
        } else {
          results.push({ type: 'tool_result', tool_use_id: b.id, content: 'Unknown tool', is_error: true });
        }
      }
      messages.push({ role: 'user', content: results });
    }
    send('That took too long to look up. Ask about one job or a shorter date range.', [], MAX_STEPS);
  } catch (err) {
    const status = err && typeof err.status === 'number' ? err.status : 0;
    res.status(502).json({ error: 'Ask could not answer', detail: clip((err && err.message) || err, 300),
                           retryable: status === 429 || status >= 500 || status === 0 });
  }
}
"""

GATE21 = r"""/* ==================================================================================================================
   perch 21, Ask: each check below is red on perch 20 for the reason its line names. The server half runs the Cardinal
   app's api/assistant.js (ASSIST_JS, else ../api/assistant.js next to the Perch file) against a stub model and a fake
   database; the page half talks to a made-up /api/assistant inside the page. Made-up people, jobs and photos only ---- */
const { fileURLToPath: FU21 } = await import('url');
const OS21 = await import('os');
const API21 = path.resolve(process.env.ASSIST_JS || path.join(path.dirname(file), '..', 'api', 'assistant.js'));
const APIDIR21 = process.env.API21_DIR || (fs.existsSync(path.join(path.dirname(API21), 'companycam-job.js')) ? path.dirname(API21) : path.resolve(path.dirname(FU21(import.meta.url)), '..', '..', '..', '..', 'api'));
await T('perch 21: the server half (Ask in Perch mode)', async () => {
  const S = {};
  const tmp = fs.mkdtempSync(path.join(OS21.tmpdir(), 'perch21-'));
  const api = path.join(tmp, 'api'); fs.mkdirSync(api, { recursive: true });
  fs.copyFileSync(API21, path.join(api, 'assistant.js'));
  ['companycam-job.js', '_staff.js'].forEach(f => { const p = path.join(APIDIR21, f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(api, f)); });
  fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  const sdk = path.join(tmp, 'node_modules', '@anthropic-ai', 'sdk'); fs.mkdirSync(sdk, { recursive: true });
  fs.writeFileSync(path.join(sdk, 'package.json'), '{"name":"@anthropic-ai/sdk","type":"module","main":"index.js"}');
  fs.writeFileSync(path.join(sdk, 'index.js'), "function stream(p){ (globalThis.__REQS__ = globalThis.__REQS__ || []).push(JSON.parse(JSON.stringify(p))); const r = (globalThis.__SCRIPT__ || []).shift(); return { finalMessage: async () => { if (!r) throw new Error('script ran out'); return r; } }; }\nexport default class Anthropic { constructor(){ this.messages = { stream }; this.beta = { messages: { stream } }; } }\n");
  /* the perch 20 file, for "a request without Perch mode is answered exactly as before" */
  const prev = path.join(tmp, 'api', 'assistant_prev.js'); let prevSrc = '';
  try { prevSrc = execFileSync('git', ['show', 'ac2c868:api/assistant.js'], { cwd: path.dirname(APIDIR21), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { prevSrc = ''; }
  if (prevSrc) fs.writeFileSync(prev, prevSrc);
  process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
  const SRC = fs.readFileSync(API21, 'utf8');
  const M = await import(pathToFileURL(path.join(api, 'assistant.js')).href);
  const MP = prevSrc ? await import(pathToFileURL(prev).href) : null;
  const JOB = '11111111-2222-4333-8444-555555555555', JOB2 = '22222222-3333-4444-8555-666666666666';
  const EMAIL = { 'tok-theo': 'theo@cardinalrenovations.net', 'tok-joan': 'joan@cardinalrenovations.net', 'tok-jerry': 'jwamsley@cardinalrenovations.net', 'tok-alt': 'alt@cardinal.test' };
  const DB = { cc: [], pp: [] };
  const seen = []; const f0 = globalThis.fetch;
  const R = (st, o, total) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status: st, headers: Object.assign({ 'content-type': 'application/json' }, total != null ? { 'content-range': '0-0/' + total } : {}) });
  globalThis.fetch = async (u, o) => { const url = String(u), auth = ((o && o.headers) || {}).Authorization || '';
    seen.push({ url: decodeURIComponent(url), auth });
    if (/\/auth\/v1\/user$/.test(url)) { const e = EMAIL[auth.slice(7)]; return e ? R(200, { email: e }) : R(401, {}); }
    const q = decodeURIComponent(url.split('/rest/v1/')[1] || '');
    if (q.startsWith('team_profiles?email=eq.')) return R(200, auth === 'Bearer tok-alt' ? [] : [{ email: 'x' }]);
    if (q.startsWith('team_profiles?')) return R(200, [{ email: 'rep@cardinal.test', name: 'Robin Sample' }]);
    if (q.startsWith('projects?id=eq.' + JOB)) return R(200, [{ id: JOB, name: 'Test Alder', address: '1 Alder Way, Dayton, OH', checklist: { cc_project_id: 'LINK1' } }]);
    if (q.startsWith('projects?id=eq.' + JOB2)) return R(200, [{ id: JOB2, name: 'Test Birch', address: '7 Sample Rd, Dayton, OH 45400', checklist: {} }]);
    if (q.startsWith('projects?')) return R(200, []);
    if (q.startsWith('companycam_projects?id=eq.')) return R(200, [{ id: 'LINK1', name: 'Alder job', address: '1 Alder Way, Dayton, OH' }]);
    if (q.startsWith('companycam_projects?')) return R(200, [{ id: 'ccA', name: 'Birch one', address: '7 Sample Rd, Dayton, OH 45400' }, { id: 'ccB', name: 'Birch two', address: '7 Sample Rd, Dayton, OH 45401' }, { id: 'ccC', name: 'Other', address: '7 Other St, Dayton, OH 45400' }]);
    if (q.startsWith('companycam_photos?')) { const cnt = /\bselect=id&/.test(q) || /select=id$/.test(q.split('&')[0]); return R(200, cnt ? [] : DB.cc, cnt ? 7 : DB.cc.length + 10); }
    if (q.startsWith('project_photos?')) { const cnt = /^project_photos\?select=id&/.test(q); return R(200, cnt ? [] : DB.pp, cnt ? 3 : DB.pp.length); }
    return R(404, {}); };
  const call = async (tok, body) => { let st = 0, js = null; const res = { status(c) { st = c; return this; }, json(o) { js = o; return this; } };
    await M.default({ method: 'POST', headers: { authorization: 'Bearer ' + tok }, body }, res); return { st, js }; };
  const callP = async (tok, body) => { let st = 0, js = null; const res = { status(c) { st = c; return this; }, json(o) { js = o; return this; } };
    await MP.default({ method: 'POST', headers: { authorization: 'Bearer ' + tok }, body }, res); return { st, js }; };
  const say = (t) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }], usage: { input_tokens: 1, output_tokens: 1 } });
  const use = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu' + Math.random().toString(36).slice(2, 7), name, input }], usage: { input_tokens: 1, output_tokens: 1 } });
  const reset = (script) => { globalThis.__REQS__ = []; globalThis.__SCRIPT__ = script.slice(); seen.length = 0; };
  const quiet = console.log; console.log = () => {};
  try {
    /* (1) the Cardinal app's requests: the same tools, rules and model request as perch 20 */
    const theo = Object.assign({ email: 'theo@cardinalrenovations.net' }, M.PEOPLE['theo@cardinalrenovations.net']);
    S.same = !!MP && JSON.stringify(M.toolsFor(theo)) === JSON.stringify(MP.toolsFor(theo)) && M.RULES === MP.RULES && JSON.stringify(M.SCHEMA) === JSON.stringify(MP.SCHEMA);
    reset([say('Hello there.')]); const a1 = await call('tok-theo', { question: 'newest job?', history: [] }); const r1 = JSON.stringify(globalThis.__REQS__);
    let r0 = ''; if (MP) { reset([say('Hello there.')]); await callP('tok-theo', { question: 'newest job?', history: [] }); r0 = JSON.stringify(globalThis.__REQS__); }
    S.crm = { st: a1.st, reply: a1.js && a1.js.reply, sameReq: !!r0 && r0.replace(/Today is [^.]*\./, '') === r1.replace(/Today is [^.]*\./, '') };
    /* (2) Perch mode's tools */
    const pt = typeof M.perchTools === 'function' ? M.perchTools(theo) : M.toolsFor(theo, 'perch');
    const jerry = Object.assign({ email: 'jwamsley@cardinalrenovations.net' }, M.PEOPLE['jwamsley@cardinalrenovations.net']);
    const rt = typeof M.perchTools === 'function' ? M.perchTools(jerry) : M.toolsFor(jerry, 'perch');
    const en = (ts) => ((ts.find(t => t.name === 'db_select') || {}).input_schema || { properties: { table: { enum: [] } } }).properties.table.enum || [];
    const sents = String(M.PERCH_RULES || '').split(/(?<=\.)\s+|\n/).filter(s => /insurance|retail/i.test(s));
    S.tools = { names: pt.map(t => t.name).join(','), bad: en(pt).filter(t => /^(insurance_|claim_|estimates|contracts|collections|commissions|draws|crew|owner_)/.test(t)), repCC: en(rt).includes('companycam_photos'), rules2: sents.length, rulesHas: !!M.PERCH_RULES };
    /* (4) not on the team list; a bad job id */
    /* a test login the route serves (added here, not in the file) that has no team_profiles row */
    M.PEOPLE['alt@cardinal.test'] = { name: 'Alt', owner: false };
    reset([say('should not be called')]); const nt = await call('tok-alt', { question: 'photos?', history: [], context: { app: 'perch', project_id: null } });
    delete M.PEOPLE['alt@cardinal.test'];
    S.notStaff = { st: nt.st, reply: nt.js && nt.js.reply, model: globalThis.__REQS__.length };
    reset([say('x')]); const bad = await call('tok-theo', { question: 'photos?', context: { app: 'perch', project_id: 'a1' } });
    S.badId = { st: bad.st, err: bad.js && bad.js.error, model: globalThis.__REQS__.length };
    /* (5) find_photos: dates, words, linked and same-street CompanyCam jobs, the count of photos with no text */
    DB.cc = [{ id: 'X1', project_id: 'LINK1', captured_at: '2024-09-04T22:56:00Z', description: 'Sample brick side wall', creator_name: 'Sample Person', thumb_url: 'https://x.test/t.jpg', preview_url: 'https://x.test/p.jpg' },
      { id: 'X2', project_id: 'LINK1', captured_at: '2026-01-15T17:05:00Z', description: 'Retail sample words', ai_description: '', creator_name: 'Sample Person' }];
    DB.pp = [{ id: 'aaaaaaaa-1111-4111-8111-111111111111', project_id: JOB, created_at: '2024-09-05T15:00:00Z', taken_at: '2024-09-05T15:00:00Z', caption: 'Sample caption', storage_path: 'projects/x/y.jpg', created_by: 'rep@cardinal.test', lat: 39.1, lng: -84.1, data: 'data:image/gif;base64,AAAA' }];
    reset([use('find_photos', { job_id: JOB, before: '2026-02-10', words: ['brick', 'side wall'] }), say('The first one is [photo:cc:X1] and also [photo:cc:NOTREAD1].')]);
    const f1 = await call('tok-theo', { question: 'brick photos before Feb 10', history: [], context: { app: 'perch', project_id: JOB } });
    const ccReqs = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url);
    const grp = 'or=(description.ilike."*brick*",description.ilike."*side wall*",ai_description.ilike."*brick*",ai_description.ilike."*side wall*")';
    S.find = { feb: ccReqs.some(u => u.includes('captured_at=lt.2026-02-10T05:00:00Z')), words: ccReqs.filter(u => u.includes(grp)).length === 1 && ccReqs.every(u => (u.match(/or=\(/g) || []).length <= 1 || /and=/.test(u)),
      linked: ccReqs.length > 0 && ccReqs.every(u => u.includes('project_id=in.("LINK1")')), undesc: ccReqs.some(u => !/ilike/.test(u) && /is\.null/.test(u)), n: ccReqs.length };
    S.answer = { st: f1.st, refs: ((f1.js && f1.js.photos) || []).map(p => p.kind + ':' + p.id), noTok: !/\[photo:/.test((f1.js && f1.js.reply) || ''), when: ((f1.js && f1.js.photos) || [])[0] || null };
    const sent = JSON.stringify(globalThis.__REQS__);
    S.leak = ['storage_path', 'thumb_url', 'preview_url', '"lat"', '"lng"', 'data:', 'x.test', 'signedUrl'].filter(w => sent.includes(w));
    S.hidden = { model: !sent.includes('Retail sample'), kinds: (sent.match(/text_kind[^,]*hidden/g) || []).length };
    reset([use('find_photos', { job_id: JOB, before: '2026-07-10' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.july = seen.some(s => s.url.includes('captured_at=lt.2026-07-10T04:00:00Z'));
    reset([use('find_photos', { job_id: JOB2, source: 'companycam' }), say('Done.')]);
    await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB2 } });
    const c2 = seen.filter(s => /\/companycam_photos\?/.test(s.url)).map(s => s.url);
    S.street = { n: c2.length, ab: c2.length > 0 && c2.every(u => u.includes('project_id=in.("ccA","ccB")')), noC: !c2.some(u => u.includes('ccC')) };
    /* (3) every Perch-mode request with the caller's own token */
    S.bearer = { all: seen.filter(s => /\/rest\/v1\//.test(s.url)).every(s => s.auth === 'Bearer tok-theo'), noKey: !/SERVICE_ROLE/.test(SRC) };
    /* a sales rep: no CompanyCam request even when asked for it */
    reset([use('find_photos', { job_id: JOB, source: 'companycam' }), say('Done.')]);
    await call('tok-jerry', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    S.rep = { cc: seen.filter(s => /companycam_/.test(s.url)).length, pp: seen.filter(s => /project_photos\?/.test(s.url)).length };
    /* (6) Eastern dates and times */
    const E = (iso) => { try { return M.eastern(iso); } catch (e) { return null; } };
    S.et = { a: E('2024-09-04T22:56:00Z'), b: E('2026-01-15T17:05:00Z') };
    /* (9) the two words: a rewrite once, then the fixed sentence */
    reset([use('find_photos', { job_id: JOB }), say('That was insurance work [photo:cc:X1].'), say('That was roof work.')]);
    const w1 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const w1n = globalThis.__REQS__.length;
    reset([use('find_photos', { job_id: JOB }), say('Retail [photo:cc:X1]'), say('Still retail.')]);
    const w2 = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const x2 = ((f1.js && f1.js.photos) || []).length;
    S.words = { r1: w1.js && w1.js.reply, n1: w1n, r2: w2.js && w2.js.reply, n2: globalThis.__REQS__.length, kept: ((w2.js && w2.js.photos) || []).length, x2 };
    reset([use('find_photos', { job_id: JOB }), say('Here [photo:cc:X2].')]);
    const hx = await call('tok-theo', { question: 'q', history: [], context: { app: 'perch', project_id: JOB } });
    const hp = ((hx.js && hx.js.photos) || [])[0] || {};
    S.hidden.page = { text: hp.text, kind: hp.text_kind };
    /* (10) Show more: no model call */
    reset([say('should not be called')]);
    const mo = await call('tok-theo', { question: '', history: [], context: { app: 'perch', project_id: JOB, more: { input: { job_id: JOB }, offset: 1, total: 12, cursor: { pp: 1, cc: 0 } } } });
    S.more = { st: mo.st, model: globalThis.__REQS__.length, photos: ((mo.js && mo.js.photos) || []).length, reply: mo.js && mo.js.reply };
  } finally { console.log = quiet; globalThis.fetch = f0; }
  ok(S.same === true && S.crm.st === 200 && S.crm.reply === 'Hello there.' && S.crm.sameReq === true, 'perch 21 (6): a request from the Cardinal app (no Perch mode) gets the same three tools, rules and schema as perch 20, and the model is sent byte-for-byte the same request', S);
  ok(S.tools.names === 'db_select,find_photos' && S.tools.bad.length === 0 && S.tools.repCC === false && S.tools.rules2 === 1, 'perch 21 (6, 7): Perch mode has exactly db_select and find_photos, no money or crew tables, the sales rep is not offered the CompanyCam table, and PERCH_RULES names the two words in one sentence only', S.tools);
  ok(S.notStaff.st === 200 && /isn.t on the team list/.test(S.notStaff.reply || '') && S.notStaff.model === 0 && S.badId.st === 400 && S.badId.err === 'Bad job id' && S.badId.model === 0, 'perch 21 (6): a login with no team row gets the fixed reply and no model call; a job id that is not a UUID is 400 Bad job id', { notStaff: S.notStaff, badId: S.badId });
  ok(S.find.feb && S.july && S.find.words && S.find.linked && S.find.undesc, 'perch 21 (7): before a February day starts at 05:00Z and a July day at 04:00Z (Eastern); the words are one or=(...) ilike group on description and ai_description; the job\'s linked CompanyCam job is used; the photos-with-no-text count ignores the words', { find: S.find, july: S.july });
  ok(S.street.n > 0 && S.street.ab && S.street.noC, 'perch 21 (7): a job with no link uses every CompanyCam job at the same street, never one at another street', S.street);
  ok(S.bearer.all && S.bearer.noKey && S.rep.cc === 0 && S.rep.pp > 0, 'perch 21 (6, 7): every Perch-mode read carries the caller\'s own token, the file never names the service key, and a sales rep\'s search never asks for CompanyCam photos', { bearer: S.bearer, rep: S.rep });
  ok(!!S.et.a && S.et.a.date === 'Sep 4, 2024' && S.et.a.time === '6:56 PM' && !!S.et.b && S.et.b.time === '12:05 PM', 'perch 21 (7): times are Eastern: 22:56Z on 4 Sep 2024 is Sep 4, 2024 6:56 PM, 17:05Z on 15 Jan 2026 is 12:05 PM', S.et);
  ok(S.answer.st === 200 && S.answer.refs.join() === 'cc:X1' && S.answer.noTok && !!S.answer.when && S.answer.when.time === '6:56 PM', 'perch 21 (8): the answer\'s photos are only refs this request read (an unread ref dropped), and no [photo:] token is left in the reply', S.answer);
  ok(S.leak.length === 0 && S.hidden.model && S.hidden.page.text === '' && S.hidden.page.kind === 'hidden', 'perch 21 (7, 8, 9): the model is never sent a storage path, a picture link, a place or photo bytes; a stored text with one of the two words reaches neither the model nor the page', { leak: S.leak, hidden: S.hidden });
  ok(S.words.r1 === 'That was roof work.' && S.words.n1 === 3 && /can.t word that answer for Perch/.test(S.words.r2 || '') && S.words.n2 === 3 && S.words.kept === 1, 'perch 21 (8): a reply with one of the two words is asked for once more; still there, the fixed sentence goes back and the photos are kept', S.words);
  ok(S.more.st === 200 && S.more.model === 0 && S.more.photos > 0 && S.more.reply === '', 'perch 21 (8): Show more runs the search once with no model call', S.more);
});

const P21 = pathToFileURL(file).href;
const RUN21 = async (key, flags, extra, fn, o) => { LD[key] = {}; let c = null; try { c = await CTX15(o); const pg = await PG14(c, flags, extra, 'p21 ' + key); await T('perch 21: ' + key, async () => { await fn(pg, LD[key], c); }); } catch (e) { ok(false, 'perch 21: ' + key + ' could not run on this build: ' + String(e).slice(0, 160)); } if (c) await c.close().catch(() => {}); };
const F21 = { __ask21: 1 };
const HAZEL21 = 'aaaaaaaa-0000-4000-8000-000000000021';
/* the made-up /api/assistant: every ask kept (its sign-in, what it sent); the clipboard read back */
const ASKF21 = () => { const f0 = window.fetch; window.__askQ = []; window.__clip = [];
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__clip.push(String(t)); return Promise.resolve(); } } }); } catch (e) {}
  const J = (st, o) => Promise.resolve(new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json' } }));
  const P = (kind, id, at, date, time, text, tk, extra) => Object.assign({ kind, id, project_id: kind === 'cc' ? 'ccproj1' : 'a1', job_id: 'a1', job_name: 'Test Alder', at, when: date + ' ' + time, day: at.slice(0, 10), date, time, text, text_kind: tk, by: 'Sample Person' }, extra || {});
  window.fetch = function (u, o) { const s = String((u && u.url) || u);
    if (!/\/api\/assistant$/.test(s)) return f0.apply(this, arguments);
    /* as a real fetch: a signal already aborted rejects at once and nothing is sent */
    if (o && o.signal && o.signal.aborted) return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'));
    const h = (o && o.headers) || {}; let body = null; try { body = JSON.parse((o && o.body) || 'null'); } catch (e) {}
    window.__askQ.push({ auth: h.Authorization || '', ct: h['Content-Type'] || '', body });
    const m = window.__askMode || 'ok';
    if (m === 'hang') return new Promise((res, rej) => { const sg = o && o.signal; if (sg) sg.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))); });
    if (m === '401') return J(401, { error: 'Invalid session' });
    if (m === '403') return J(403, { error: 'The assistant is not turned on for this login' });
    if (m === '502') return J(502, { error: 'Ask could not answer', retryable: true });
    if (m === 'nulls') return J(200, { reply: 'Sample answer with a bad photo list.', order: 'oldest', more: null, photos: [null, { kind: 'pp' }, 7, P('pp', 'p3', '2024-09-05T15:00:00Z', 'Sep 5, 2024', '11:00 AM', 'Sample caption three', 'caption', { storage_path: 'projects/a1/p3.jpg' })] });
    if (body && body.context && body.context.more) return J(200, { reply: '', photos: [P('pp', 'p7', '2024-09-06T13:00:00Z', 'Sep 6, 2024', '9:00 AM', 'Sample later caption', 'caption', { storage_path: 'projects/a1/p7.jpg' })], more: null, order: 'oldest' });
    return J(200, { reply: 'Here are the **first photos** on [Test Hazel](job:aaaaaaaa-0000-4000-8000-000000000021). <img src=x onerror=alert(1)>', order: 'oldest', proposals: null,
      more: { input: { job_id: null, source: 'both', words: [] }, offset: 5, total: 12, cursor: { pp: 2, cc: 3 } },
      photos: [P('cc', 'cc902', '2024-09-04T23:10:00Z', 'Sep 4, 2024', '7:10 PM', 'Sample gutter line seen from below', 'ai'),
        P('pp', 'p3', '2024-09-05T15:00:00Z', 'Sep 5, 2024', '11:00 AM', 'Sample caption three', 'caption', { storage_path: 'projects/a1/p3.jpg' }),
        P('cc', 'cc901', '2024-09-04T22:56:00Z', 'Sep 4, 2024', '6:56 PM', 'Sample ridge vent before', 'caption'),
        P('cc', 'cc903', '2024-09-05T14:05:00Z', 'Sep 5, 2024', '10:05 AM', '', 'none'),
        P('pp', 'p5', '2024-09-05T16:30:00Z', 'Sep 5, 2024', '12:30 PM', '', 'none', { storage_path: null, by: 'Robin Sample' })] }); }; };
const ASKST21 = () => { const a = document.getElementById('ask'); if (!a) return { there: false };
  const r = a.getBoundingClientRect(), cs = getComputedStyle(a), m = document.querySelector('#app main'), mr = m ? m.getBoundingClientRect() : null;
  return { there: true, shown: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0, cls: a.className, l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight,
    ml: mr ? Math.round(mr.left) : null, mr: mr ? Math.round(mr.right) : null, side: !!document.getElementById('side'), ai: document.body.classList.contains('has-ai'), chat: !!document.getElementById('chat'),
    text: a.innerText, q: (document.getElementById('askq') || {}).value }; };
const ASKSEND21 = async (pg, q) => { await pg.fill('#askq', q); await pg.press('#askq', 'Enter'); };
const ANS21 = (pg) => WAITF(pg, () => document.querySelectorAll('#ask .aans').length > 0, null, 5000);
const BAD21 = /insurance|retail/i;
const LAY21 = (pg) => EV15(pg, () => { const m = document.querySelector('#app main'), a = document.getElementById('ask'), r = m.getBoundingClientRect(), ar = a ? a.getBoundingClientRect() : null;
  const kids = [...m.children].filter(e => e.getBoundingClientRect().width > 0), L = Math.min(...kids.map(e => e.getBoundingClientRect().left)), Rr = Math.max(...kids.map(e => e.getBoundingClientRect().right));
  const ns = document.querySelector('.nstrip > *'), jp = document.querySelector('.jump > *');
  return { vw: innerWidth, askL: ar ? Math.round(ar.left) : null, askW: ar ? Math.round(ar.width) : null, mainR: Math.round(r.right), gapL: Math.round(L - 340), gapR: ar ? Math.round(ar.left - Rr) : Math.round(innerWidth - Rr), contentW: Math.round(Rr - L),
    nstrip: ns ? Math.round(ns.getBoundingClientRect().width) : null, jump: jp ? Math.round(jp.getBoundingClientRect().width) : null, over: document.documentElement.scrollWidth > innerWidth }; });
for (const [nm, vp, want] of [['1720', DESK, 380], ['3440', WIDE, 440]]) {
  await RUN21('the column, ' + nm, F21, [ASKF21], async (pg, o) => {
    await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('ask'), null, 3000);
    o.home = await LAY21(pg); o.homeAsk = await EV15(pg, ASKST21);
    await NAV19(pg, 'recents'); await pg.waitForTimeout(400); o.rec = await LAY21(pg);
    await EV15(pg, () => localStorage.setItem('perch-ask-side', 'ask'));
    await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(500); o.cli = await LAY21(pg); o.cliAsk = await EV15(pg, ASKST21);
    o.info = await EV15(pg, () => !!document.querySelector('#app #dinfo2 #showBtn, #app #dinfo2'));
    /* the photo viewer (and its Fix panel) covers Ask */
    await CLK15(pg, '#gal .ph[data-ph]'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
    o.cover = await EV15(pg, () => { const e = document.elementFromPoint(innerWidth - 60, innerHeight / 2); return !!e && !e.closest('#ask'); });
    const W = (l) => !!l && l.askW === want && l.askL + l.askW === l.vw && l.mainR <= l.askL + 1 && !l.over;
    ok(W(o.home) && W(o.rec) && W(o.cli) && o.homeAsk.cls === 'acol' && o.cliAsk.chat === false && o.info === true && o.cover === true,
      'perch 21 (2): at ' + nm + ' with a mouse Ask is a ' + want + 'px column, flush right, on Home, Recents and a client (the middle ends where it starts; on a client the status moves into the middle); the photo viewer covers it', o);
    if (nm === '3440') ok(o.home.gapL < 120 && o.home.gapR < 120 && o.cli.gapL < 120 && o.home.jump <= 400 && o.home.nstrip >= 150,
      'perch 21 (11): at 3440 with Ask on, the middle fills the space between the menu and Ask (gutters under 120px), its cards adding columns instead of stretching, its thumbnails never smaller than at 1440', { home: o.home, cli: o.cli });
  }, { vp });
}
await RUN21('ask off, 3440', F21, [], async (pg, o) => {
  await EV15(pg, () => {}); await pg.addInitScript(() => { try { localStorage.setItem('perch-ask-open', '0'); } catch (e) {} });
  await pg.goto(P21 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
  o.lay = await LAY21(pg); o.tab = await EV15(pg, () => { const t = document.getElementById('askTab'); return t ? { w: Math.round(t.getBoundingClientRect().width), r: Math.round(t.getBoundingClientRect().right) } : null; });
  o.main = await EV15(pg, () => { const r = document.querySelector('#app main').getBoundingClientRect(); return { w: Math.round(r.width), mid: Math.round((r.left + r.right) / 2) }; });
  await CLK15(pg, '#askTab'); await pg.waitForTimeout(200); o.back = await EV15(pg, ASKST21); o.ls = await LS19(pg, 'perch-ask-open');
  await CLK15(pg, '#askHide'); o.hid = await EV15(pg, () => !document.getElementById('ask') && !!document.getElementById('askTab') && localStorage.getItem('perch-ask-open') === '0');
  ok(!!o.tab && o.tab.r === 3440 && o.main.w === 1464 && Math.abs(o.main.mid - (340 + (3440 - 340 - 56) / 2)) < 2 && o.back.cls === 'acol' && o.ls === '1' && o.hid === true,
    'perch 21 (2, 11): Hide folds Ask to a slim tab at the right edge and the middle is perch 18\'s again (centred, 1400px); the tab brings the column back; the choice is kept on the device', o);
}, { vp: WIDE });
await RUN21('the drawer, 1440', F21, [ASKF21], async (pg, o) => {
  await pg.goto(P21 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
  o.before = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), top: !!document.getElementById('askTop'), ai: document.body.classList.contains('has-ai'), pr: getComputedStyle(document.body).paddingRight }));
  o.hit = await EV15(pg, () => { const t = document.getElementById('askTop'); if (!t) return 'no button'; const r = t.getBoundingClientRect(); return [...document.querySelectorAll('#app button, #app a, #app h1')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map(e => e.textContent.trim().slice(0, 20)); });
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(200); o.open = await EV15(pg, ASKST21);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); o.esc = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), focus: document.activeElement && document.activeElement.id }));
  await CLK15(pg, '#askTop'); await CLK15(pg, '#askClose'); o.x = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), focus: document.activeElement && document.activeElement.id }));
  await OPEN19(pg, 'a1', 'wide'); o.cliHit = await EV15(pg, () => { const t = document.getElementById('askTop'); if (!t) return 'no button'; const r = t.getBoundingClientRect(); return [...document.querySelectorAll('#app button, #app a, #app h1')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map(e => e.textContent.trim().slice(0, 20)); });
  ok(o.before.ask === false && o.before.top === true && o.before.ai === false && o.before.pr === '0px' && Array.isArray(o.hit) && !o.hit.length && Array.isArray(o.cliHit) && !o.cliHit.length && o.open.cls === 'adrawer' && o.open.w === 380 && o.esc.ask === false && o.esc.focus === 'askTop' && o.x.ask === false && o.x.focus === 'askTop',
    'perch 21 (2): at 1440 there is no column; the Ask button at the top (covering nothing) opens a 380px drawer, and Esc or its close button shut it with the focus back on the button', o);
  /* review: Back with the drawer open closes the drawer only; crossing 1600px and back does not reopen it by itself */
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.d = await EV15(pg, () => (document.getElementById('ask') || {}).className || '');
  await BACK17(pg, 700); o.dback = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), pid: window.Perch.state.pid, view: window.Perch.state.view }));
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.d2 = await EV15(pg, () => (document.getElementById('ask') || {}).className || '');
  await pg.setViewportSize({ width: 1720, height: 900 }); await pg.waitForTimeout(400);
  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(400);
  o.narrow = await EV15(pg, () => (document.getElementById('ask') || {}).className || 'none');
  ok(o.d === 'adrawer' && o.dback.ask === false && o.dback.pid === 'a1' && o.dback.view === 'profile' && o.d2 === 'adrawer' && o.narrow === 'none',
    'perch 21 (2, review): at 1440 Back with the Ask drawer open closes the drawer only (the client stays open); widening past 1600px and back does not reopen the drawer', { d: o.d, dback: o.dback, d2: o.d2, narrow: o.narrow });
}, { vp: { width: 1440, height: 900 } });
await RUN21('the Team chat side, 3440', F21, [ASKF21], async (pg, o) => {
  /* the default: the Team chat holds the shared column; the middle still fills to it and the photos add columns */
  await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(500);
  const GEO = () => { const m = document.querySelector('#app main'), ch = document.getElementById('chat'); if (!m || !ch) return null;
    const kids = [...m.children].filter(e => e.getBoundingClientRect().width > 0), L = Math.min(...kids.map(e => e.getBoundingClientRect().left)), R = Math.max(...kids.map(e => e.getBoundingClientRect().right));
    const ph = [...document.querySelectorAll('#gal .ph')].filter(e => e.getBoundingClientRect().width > 0), t0 = ph[0] ? ph[0].getBoundingClientRect() : null;
    return { vw: innerWidth, chatL: Math.round(ch.getBoundingClientRect().left), gapL: Math.round(L - 340), gapR: Math.round(ch.getBoundingClientRect().left - R), ph: t0 ? Math.round(t0.width) : null,
      cols: t0 && ph[0].closest('.grid') ? getComputedStyle(ph[0].closest('.grid')).gridTemplateColumns.split(' ').length : 0, ask: !!document.getElementById('ask'), sw: !!document.querySelector('#chat .aswitch'), over: document.documentElement.scrollWidth > innerWidth }; };
  o.w = await EV15(pg, GEO);
  await pg.setViewportSize({ width: 2560, height: 1440 }); await pg.waitForTimeout(400); o.m = await EV15(pg, GEO);
  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(400);
  o.small = await EV15(pg, () => { const p = [...document.querySelectorAll('#gal .ph')].find(e => e.getBoundingClientRect().width > 0); return p ? Math.round(p.getBoundingClientRect().width) : null; });
  const G = (g) => !!g && g.sw && !g.ask && g.gapL < 120 && g.gapR < 120 && g.ph >= 200 && g.ph <= 300 && g.cols > 4 && !g.over;
  ok(G(o.w) && G(o.m) && !!o.small && o.w.ph >= o.small - 2,
    'perch 21 (11, review): at 3440 and 2560 with the Team chat in the shared column (the default), the middle fills between the menu and the chat (gutters under 120px) and the photos add columns, never smaller than at 1440', o);
}, { vp: WIDE });
await RUN21('the small fixes, 1720', F21, [ASKF21], async (pg, o, c) => {
  await OPEN19(pg, 'a1', 'wide'); await CLK15(pg, '#chat [data-askside="ask"]'); o.on = await WAITF(pg, () => !!document.getElementById('askq'), null, 4000);
  /* the selection bar stops at Ask: the box and Send can still be reached */
  await CLK15(pg, '#selBtn'); await CLK15(pg, '#gal .ph[data-ph]'); await WAITF(pg, () => !!document.getElementById('selbar'), null, 3000);
  o.sel = await EV15(pg, () => ['askq', 'askSend'].map(id => { const r = document.getElementById(id).getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest('#ask'); }));
  await CLK15(pg, '#selX'); await pg.waitForTimeout(150);
  /* New chat while a question waits: the abandoned question does not come back into the box */
  await EV15(pg, () => { window.__askMode = 'hang'; });
  await ASKSEND21(pg, 'Sample abandoned question'); await pg.waitForTimeout(400); await CLK15(pg, '#askNew'); await pg.waitForTimeout(300);
  o.nc = await EV15(pg, () => ({ q: document.getElementById('askq').value, aq: document.querySelectorAll('#ask .aq').length }));
  /* a slow sign-in read: New chat, then a second question; the first one's late failure leaves the second one waiting */
  await EV15(pg, () => { window.__sessSlow = 800; });
  const n0 = await EV15(pg, () => window.__askQ.length);
  await ASKSEND21(pg, 'First sample question'); await pg.waitForTimeout(150); await CLK15(pg, '#askNew'); await ASKSEND21(pg, 'Second sample question');
  await pg.waitForTimeout(1500);
  o.race = await EV15(pg, (k) => ({ stop: !!document.getElementById('askStop'), send: document.getElementById('askSend').disabled, q: document.getElementById('askq').value, sent: window.__askQ.slice(k).map(x => x.body && x.body.question) }), n0);
  await CLK15(pg, '#askStop'); await pg.waitForTimeout(300); await EV15(pg, () => { window.__sessSlow = 0; window.__askMode = 'nulls'; }); await CLK15(pg, '#askNew');
  /* an answer whose photo list holds a null: the good photo is drawn, the panel is not left Looking... */
  await ASKSEND21(pg, 'Sample question with a bad list'); await WAITF(pg, () => !!document.querySelector('#ask .aans'), null, 4000); await pg.waitForTimeout(200);
  o.nul = await EV15(pg, () => ({ ans: document.querySelectorAll('#ask .aans').length, tiles: document.querySelectorAll('#ask .atile').length, stop: !!document.getElementById('askStop'), send: document.getElementById('askSend').disabled }));
  await EV15(pg, () => { window.__askMode = 'ok'; }); await pg.reload(); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 4000);
  await ASKSEND21(pg, 'Sample question after a reload'); o.after = await WAITF(pg, () => document.querySelectorAll('#ask .aans').length === 2, null, 4000);
  /* the Clients table never runs under Ask at 1600 */
  await pg.setViewportSize({ width: 1600, height: 900 }); await NAV19(pg, 'list'); await pg.waitForTimeout(400);
  o.list = await EV15(pg, () => { const a = document.getElementById('ask'), rw = document.getElementById('rows'), t = document.querySelector('.ctable'); if (!a || !rw || !t) return null;
    const vis = [...t.querySelectorAll('th')].pop().getBoundingClientRect(), e = document.elementFromPoint(Math.min(vis.left + 4, a.getBoundingClientRect().left - 2), vis.top + vis.height / 2);
    return { rowsR: Math.round(rw.getBoundingClientRect().right), askL: Math.round(a.getBoundingClientRect().left), ox: getComputedStyle(rw).overflowX, under: !!e && !!e.closest('#ask') }; });
  ok(o.on === true && o.sel[0] === true && o.sel[1] === true, 'perch 21 (review): in selection mode the selection bar stops at the Ask column, so its box and Send can still be reached', o.sel);
  ok(o.nc.q === '' && o.nc.aq === 0, 'perch 21 (5, review): New chat while a question waits does not put the abandoned question back into the box', o.nc);
  ok(o.race.stop === true && o.race.send === true && o.race.q === '' && o.race.sent.join('|') === 'Second sample question',
    'perch 21 (5, review): a question dropped by New chat while the sign-in is still read never clears the next question\'s wait (Looking... and Stop stay, Send stays off, nothing goes twice) and is never sent', o.race);
  ok(o.nul.ans === 1 && o.nul.tiles === 1 && o.nul.stop === false && o.nul.send === false && o.after === true,
    'perch 21 (5, review): an answer whose photo list holds a null or a bad entry draws the good photos and leaves the panel ready; after a reload a new question still answers', { nul: o.nul, after: o.after });
  ok(!!o.list && o.list.rowsR <= o.list.askL + 1 && o.list.ox === 'auto' && o.list.under === false, 'perch 21 (2, review): at 1600 the Clients table scrolls inside the middle and never runs under Ask', o.list);
}, { vp: DESK });
await RUN21('one right column, 1720', F21, [ASKF21], async (pg, o) => {
  await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(400);
  o.a = await EV15(pg, () => ({ chat: !!document.getElementById('chat'), ask: !!document.getElementById('ask'), sw: !!document.querySelector('#chat .aswitch') }));
  await CLK15(pg, '#chat [data-askside="ask"]'); await pg.waitForTimeout(300);
  o.b = await EV15(pg, () => ({ chat: !!document.getElementById('chat'), ask: !!document.getElementById('ask'), ai: document.body.classList.contains('has-ai'), info: !!document.getElementById('dinfo2'), side: localStorage.getItem('perch-ask-side') }));
  await CLK15(pg, '#ask [data-askside="chat"]'); await pg.waitForTimeout(300);
  o.c = await EV15(pg, () => ({ chat: !!document.getElementById('chat'), ask: !!document.getElementById('ask'), info: !!document.getElementById('dinfo2'), side: localStorage.getItem('perch-ask-side') }));
  await pg.fill('#chatmsg', 'Sample note from the gate'); await CLK15(pg, '#chatgo');
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(x => x.table === 'job_messages' && /Sample note from the gate/.test(JSON.stringify(x.row))), null, 4000);
  ok(o.a.chat && !o.a.ask && o.a.sw && !o.b.chat && o.b.ask && o.b.ai && o.b.info && o.b.side === 'ask' && o.c.chat && !o.c.ask && !o.c.info && o.c.side === 'chat' && o.sent,
    'perch 21 (2): on a client page one right-hand column: the Ask | Team chat switch moves it both ways (kept on the device), and the chat still sends', o);
}, { vp: DESK });
for (const [nm, o0] of [['375', { vp: { width: 375, height: 812 }, touch: true }], ['390', PHONE19], ['430', { vp: { width: 430, height: 932 }, touch: true }], ['iPad', IPAD17]]) {
  await RUN21('phone and iPad, ' + nm, F21, [ASKF21], async (pg, o) => {
    await pg.goto(P21 + '?wide'); await READY19(pg); await pg.waitForTimeout(300);
    if (!(await CLK15(pg, '#menuBtn'))) await CLK15(pg, '[data-menu]'); await WAITF(pg, () => !!document.getElementById('drawer'), null, 2500);
    o.rows = await EV15(pg, () => [...document.querySelectorAll('#drawer .mrow')].map(r => r.textContent.replace(/\d+/g, '').trim()).slice(0, 5).join('|'));
    await CLK15(pg, '#drawer [data-ask]'); await pg.waitForTimeout(250); o.sheet = await EV15(pg, ASKST21);
    o.font = await EV15(pg, () => parseFloat(getComputedStyle(document.getElementById('askq')).fontSize));
    o.fl = await EV15(pg, FLOOR, '#ask'); o.side = await EV15(pg, () => document.documentElement.scrollWidth <= innerWidth && document.getElementById('ask').scrollWidth <= document.getElementById('ask').clientWidth);
    await CLK15(pg, '#askClose'); o.closed = await EV15(pg, () => !document.getElementById('ask'));
    await OPEN19(pg, 'a1', 'wide'); await EV15(pg, () => window.scrollTo(0, 600)); await pg.waitForTimeout(400);
    o.bar = await CLK15(pg, '#askBar'); await pg.waitForTimeout(250); o.sheet2 = await EV15(pg, ASKST21);
    /* Back with the sheet open closes the sheet (perch 17's layers) and leaves the client page under it as it was */
    await BACK17(pg, 700); o.back = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), pid: window.Perch.state.pid, view: window.Perch.state.view }));
    await BACK17(pg, 700); o.back2 = await EV15(pg, () => ({ pid: window.Perch.state.pid, view: window.Perch.state.view }));
    ok(!!o.sheet2 && o.sheet2.cls === 'asheet' && o.back.ask === false && o.back.pid === 'a1' && o.back.view === 'profile' && o.back2.view === 'home',
      'perch 21 (2, review): ' + nm + ': Back with the Ask sheet open closes the sheet only (the client stays open under it, its Looking at kept); the next Back goes Home', { sheet2: o.sheet2 && o.sheet2.cls, back: o.back, back2: o.back2 });
    ok(/^Home\|Clients\|Messages\|Ask\|/.test(o.rows || '') && o.sheet.cls === 'asheet' && o.sheet.w === o.sheet.vw && o.sheet.h === o.sheet.vh && o.font >= 16 && !!o.fl && !o.fl.bad.length && !o.fl.tiny.length && o.side === true && o.closed && o.bar && o.sheet2.cls === 'asheet' && /Looking at: Test Alder/.test(o.sheet2.text || ''),
      'perch 21 (2): ' + nm + ' (touch): Ask is in the menu after Messages and on a client\'s top bar; it opens full screen (16px box, 44px taps, nothing under 11px, no sideways scroll) about the client open', o);
  }, o0);
}
await RUN21('the answer', F21, [ASKF21], async (pg, o) => {
  await EV15(pg, () => localStorage.setItem('perch-ask-side', 'ask'));
  await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000);
  o.empty = await EV15(pg, () => document.getElementById('ask').innerText);
  await ASKSEND21(pg, 'Who took photos this week?'); await ANS21(pg);
  await EV15(pg, () => localStorage.setItem('perch-ask-side', 'ask')); await DESKOPEN16(pg, 'a1'); await WAITF(pg, () => window.Perch.state.pid === 'a1' && !!document.getElementById('askq'), null, 4000);
  o.chip = await EV15(pg, () => (document.getElementById('askChip') || {}).innerText);
  await ASKSEND21(pg, 'Show the oldest photos on this job.'); await WAITF(pg, () => document.querySelectorAll('#ask .aans').length > 1, null, 5000);
  await pg.waitForTimeout(500);
  o.req = await EV15(pg, () => window.__askQ.map(x => ({ auth: x.auth, ct: x.ct, app: x.body && x.body.context && x.body.context.app, pid: x.body && x.body.context ? x.body.context.project_id : 'none', hist: x.body && x.body.history, keys: Object.keys(x.body || {}).sort().join() })));
  const last = '#ask .aturn:last-child ';
  o.ans = await EV15(pg, (L) => { const t = document.querySelector(L); if (!t) return null;
    return { tiles: t.querySelectorAll('.atile').length, days: [...t.querySelectorAll('.aday')].map(e => e.textContent), lines: [...t.querySelectorAll('.aline')].map(e => e.innerText.replace(/\s+/g, ' ')), tags: [...new Set([...t.querySelectorAll('.atag')].map(e => e.textContent))].sort().join('|'),
      imgs: [...t.querySelectorAll('.atile img')].map(i => i.getAttribute('src') || ''), xss: !!t.querySelector('.alead img'), raw: /<img src=x onerror=alert\(1\)>/.test(t.querySelector('.alead').textContent), bold: (t.querySelector('.alead b') || {}).textContent }; }, last);
  o.signed = await EV15(pg, () => window.__calls.signed.filter(p => /^(cc|projects)\//.test(p)));
  o.byId = await EV15(pg, () => window.__calls.selects.some(s => s.table === 'project_photos' && s.cols === 'id,data'));
  await CLK15(pg, last + '.atile:nth-child(2)'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.v1 = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? { ph: v.dataset.ph, text: v.innerText.replace(/\s+/g, ' ').slice(0, 200) } : null; });
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  await CLK15(pg, last + '.aline[data-askph$="pp:p3"]'); await WAITF(pg, () => !!document.getElementById('viewer'), null, 3000);
  o.v2 = await EV15(pg, () => { const v = document.getElementById('viewer'); return v ? v.dataset.ph : null; }); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  o.sizes = await EV15(pg, () => { const s = new Set(); let min = 99; document.querySelectorAll('#ask *').forEach(e => { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const f = parseFloat(getComputedStyle(e).fontSize); s.add(f); min = Math.min(min, f); }); return { n: s.size, min, list: [...s].sort() }; });
  o.radius = await EV15(pg, () => [...document.querySelectorAll('#ask .abtn, #ask .aq, #ask .atile')].every(e => getComputedStyle(e).borderTopLeftRadius === '8px'));
  o.text = await EV15(pg, () => document.getElementById('ask').innerText);
  await CLK15(pg, last + '[data-askcopy]'); await pg.waitForTimeout(200); o.clip = await EV15(pg, () => window.__clip.slice(-1)[0] || '');
  const nq = await EV15(pg, () => document.querySelectorAll('#ask .aq').length);
  await CLK15(pg, last + '[data-askmore]'); await WAITF(pg, () => document.querySelectorAll('#ask .aturn:last-child .atile').length === 6, null, 4000);
  o.more = await EV15(pg, (n0) => { const q = window.__askQ.slice(-1)[0]; return { more: q && q.body && q.body.context && q.body.context.more, question: q && q.body && q.body.question, tiles: document.querySelectorAll('#ask .aturn:last-child .atile').length, aq: document.querySelectorAll('#ask .aq').length === n0, btn: !!document.querySelector('#ask .aturn:last-child [data-askmore]') }; }, nq);
  await CLK15(pg, last + '.ai-job'); o.job = await WAITF(pg, (id) => window.Perch.state.pid === id, HAZEL21, 4000);
  const R0 = o.req[0] || {}, R1 = o.req[1] || {};
  ok(R0.auth === 'Bearer test-token' && R0.ct === 'application/json' && R0.app === 'perch' && R0.pid === null && Array.isArray(R0.hist) && R0.hist.length === 0 && R1.pid === 'a1' && Array.isArray(R1.hist) && R1.hist.length === 2 && R1.hist.every(h => Object.keys(h).sort().join() === 'role,text') && R1.hist[0].role === 'user' && R1.hist[1].role === 'ai' && R0.keys === 'context,history,question' && /Looking at: Test Alder/.test(o.chip || ''),
    'perch 21 (5): each question goes with this sign-in\'s token, Perch mode, the open client\'s id (none on Home) and the conversation as plain text', { req: o.req, chip: o.chip });
  const A = o.ans || {};
  ok(A.tiles === 5 && (A.days || []).join('|') === 'Sep 4, 2024|Sep 5, 2024' && /^6:56 PM — Sample ridge vent before/.test((A.lines || [])[0] || '') && /^7:10 PM — Sample gutter line seen from below/.test((A.lines || [])[1] || '') && /Taken by Robin Sample/.test((A.lines || []).join()) && A.tags === 'AI description|Caption|No description yet',
    'perch 21 (4): an answer draws its 5 photos as tiles, then by day (oldest first) with each time, the stored text word for word and where it came from', A);
  ok((A.imgs || []).filter(s => /^https:\/\/img17\.test\/cc\//.test(s)).length === 3 && (o.signed || []).includes('cc/cc901-t.jpg') && (o.signed || []).includes('projects/a1/p3.jpg') && o.byId === true && (A.imgs || []).some(s => /^data:image\/gif/.test(s)),
    'perch 21 (5): CompanyCam tiles are signed from Cardinal\'s own copies (cc/<id>-t.jpg), Perch photos by their storage path, and one with no path is read by its id', { imgs: A.imgs, signed: o.signed, byId: o.byId });
  ok(!!o.v1 && o.v1.ph === 'cc:cc902' && /CompanyCam/.test(o.v1.text) && o.v2 === 'pp:p3', 'perch 21 (4): a tile or a line opens that photo in the viewer (a CompanyCam one says so)', { v1: o.v1, v2: o.v2 });
  ok(A.xss === false && A.raw === true && A.bold === 'first photos' && o.job === true, 'perch 21 (5): the answer\'s words are escaped first (an <img> stays text), **bold** is bold and a [client](job:id) opens that client', { xss: A.xss, raw: A.raw, bold: A.bold, job: o.job });
  ok(!!o.more.more && o.more.more.total === 12 && o.more.question === '' && o.more.tiles === 6 && o.more.aq === true && o.more.btn === false && /Sep 4, 2024\n6:56 PM — Sample ridge vent before \(Caption\)/.test(o.clip),
    'perch 21 (4): Show more asks for the next page with no new question and adds it to the same answer; Copy puts the dated list on the clipboard', { more: o.more, clip: o.clip });
  ok(o.sizes && o.sizes.n <= 6 && o.sizes.min >= 11 && o.radius === true && !BAD21.test(o.text + o.empty) && /Ask about the photos and jobs you can see\./.test(o.empty) && /Who took photos this week\?/.test(o.empty),
    'perch 21 (4): the panel uses at most 6 text sizes, none under 11px, 8px corners, the empty state\'s words and starters, and never either of the two words', { sizes: o.sizes, radius: o.radius });
}, { vp: DESK });
for (const [mode, want, retry, flags] of [['401', 'Please sign in again.', false, {}], ['403', 'Ask isn’t turned on for your login.', false, {}], ['502', 'Ask couldn’t answer just now.', true, {}], ['hang', 'That took too long. Ask about one job or a shorter date range.', false, { PERCH_ASK_MS: 1200 }], ['stop', 'Stopped.', false, {}], ['offline', 'No signal. Ask needs a connection.', false, {}]]) {
  await RUN21('error ' + mode, Object.assign({}, F21, flags, { __askMode: mode === 'stop' ? 'hang' : mode === 'offline' ? 'ok' : mode }), [ASKF21], async (pg, o, c) => {
    await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000);
    if (mode === 'offline') await c.setOffline(true);
    await ASKSEND21(pg, 'Photos taken before 2025-01-01');
    if (mode === 'stop') { await WAITF(pg, () => !!document.getElementById('askStop'), null, 3000); await CLK15(pg, '#askStop'); }
    await WAITF(pg, () => !!document.querySelector('#ask .aerr'), null, 4000);
    o.st = await EV15(pg, () => ({ err: (document.querySelector('#ask .aerr') || {}).innerText, retry: !!document.querySelector('#ask [data-askretry]'), q: document.getElementById('askq').value, asked: window.__askQ.length, text: document.getElementById('ask').innerText }));
    if (mode === '502') { await EV15(pg, () => { window.__askMode = 'ok'; }); await CLK15(pg, '#ask [data-askretry]'); o.again = await ANS21(pg); }
    ok(!!o.st.err && o.st.err.indexOf(want) === 0 && o.st.retry === retry && o.st.q === 'Photos taken before 2025-01-01' && (mode !== 'offline' || o.st.asked === 0) && (mode !== '502' || o.again === true) && !BAD21.test(o.st.text),
      'perch 21 (5): ' + mode + ' says "' + want + '"' + (retry ? ' with Try again (which asks again)' : '') + ', and the question typed is kept in the box', o);
  }, { vp: DESK });
}
await RUN21('who sees it', F21, [ASKF21], async (pg, o, c) => {
  await pg.goto(P21 + '?prod'); await READY19(pg); await pg.waitForTimeout(300);
  o.curtis = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), tab: !!document.getElementById('askTab'), ai: document.body.classList.contains('has-ai') }));
  const p2 = await PG14(c, Object.assign({ __auth: 1 }, F21), [ASKF21, () => { try { localStorage.setItem('cr-perch-auth', JSON.stringify({ user: { email: 'nick@cardinalrenovations.net' } })); } catch (e) {} }], 'p21 nick');
  await p2.goto(P21); await READY19(p2); await p2.waitForTimeout(300);
  o.nick = await EV15(p2, () => ({ ask: !!document.getElementById('ask'), tab: !!document.getElementById('askTab'), ai: document.body.classList.contains('has-ai') }));
  await EV15(pg, () => localStorage.setItem('perch-ask-side', 'ask'));
  await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(300); o.before = await EV15(pg, ASKST21);
  await CLK15(pg, '#showBtn'); await WAITF(pg, () => document.body.classList.contains('scs-on'), null, 3000); await pg.waitForTimeout(200);
  o.during = await EV15(pg, ASKST21);
  await pg.keyboard.press('Escape'); await WAITF(pg, () => !document.body.classList.contains('scs-on'), null, 3000); await pg.waitForTimeout(200);
  o.after = await EV15(pg, ASKST21);
  ok(!o.curtis.ask && !o.curtis.tab && !o.curtis.ai && !o.nick.ask && !o.nick.tab && !o.nick.ai && o.before.shown && o.during.shown === false && o.after.shown,
    'perch 21 (3): Ask is not there for people it is not on for; Show a customer hides it and closing it brings it back', o);
}, { vp: DESK });
await RUN21('kept for the tab', F21, [ASKF21], async (pg, o) => {
  await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000);
  await EV15(pg, () => { const t = []; for (let i = 0; i < 15; i++) t.push({ q: 'Sample question ' + i, a: { reply: 'Sample answer ' + i, photos: [], more: null } }); sessionStorage.setItem('perch-ask', JSON.stringify({ who: 'theo@cardinalrenovations.net', turns: t })); });
  await pg.reload(); await READY19(pg); await WAITF(pg, () => document.querySelectorAll('#ask .aq').length === 15, null, 4000);
  o.kept = await EV15(pg, () => document.querySelectorAll('#ask .aq').length);
  await ASKSEND21(pg, 'One more sample question'); await WAITF(pg, () => document.querySelectorAll('#ask .aans').length === 16, null, 4000);
  o.hist = await EV15(pg, () => { const h = window.__askQ.slice(-1)[0].body.history; return { n: h.length, last: h[h.length - 1] }; });
  await CLK15(pg, '#askNew'); o.cleared = await EV15(pg, () => ({ aq: document.querySelectorAll('#ask .aq').length, ss: sessionStorage.getItem('perch-ask') }));
  ok(o.kept === 15 && o.hist.n === 20 && o.hist.last && o.hist.last.text === 'Sample answer 14' && o.cleared.aq === 0 && o.cleared.ss === null,
    'perch 21 (5): the conversation is kept for the tab across a reload, at most 20 turns go with a question, and New chat clears it', o);
}, { vp: DESK });
"""

LOG21 = r"""- 2026-12-06 · perch 21 · Ask, the AI box down the right-hand side (branch claude/perch-pastjobs, not published; api/assistant.js is the Cardinal app's live route too, so its PR says so). 1-4 Theo's ask, the layout idea only, with Perch's own name and colours: at a computer 1600px+ with a mouse Ask is a column on every staff page (380px, 440px from 2200px, its own scroll) and the middle gives up the width; Hide folds it to a slim Ask tab at the right edge (kept on the device). On a client's page the Team chat and Ask share the one right-hand column with an Ask | Team chat switch (the last choice kept on the device, the Team chat first); when Ask has it the status, Show a customer and the job details sit above the photos as below 1600px. A narrower computer has an Ask button at the top right opening a 380px drawer over the page (Esc and its close button shut it, the focus back on the button). A phone or an iPad has Ask in the menu after Messages and on a client's top bar, full screen. Only the four logins the Cardinal app's assistant is on for; never in Show a customer (closing it brings Ask back), nor for anyone else. The panel: Ask, New chat, Hide or close; Looking at: the client, with an x to ask about every job; the conversation (the question in a navy bubble, then the photos as a strip of tiles, a one- or two-sentence lead, the photos by day, oldest first unless the newest were asked for, each line its Eastern time and the stored text word for word, tagged Caption, AI description or No description yet, a line with no text naming who took it; Showing N of M with Show more, which asks no new question; Copy, the dated list as plain text); a jump to the newest; the empty state's words and starters; Enter sends, Shift+Enter a new line, Looking... with Stop. 5 Each question goes to /api/assistant with Perch's own sign-in token, the last 20 turns as text and the open client's id (none on Home); kept for the tab until New chat or Sign out. Tiles: Perch photos signed by their storage path, one with no path read by its id with this sign-in; CompanyCam photos from Cardinal's own copies (cc/<id>-t.jpg, cc/<id>.jpg; Theo and Joan), else through perch 20's route. 401, 403, a failure (with Try again), 58 seconds, Stop and no signal each say so and keep the typed question. The lead goes through a copy of the Cardinal app's aiFmt (escaped first; bold, line breaks, a client's name opening the client). A tile or a line opens the photo in the read-only viewer (a CompanyCam one says no location, no proof stamp). 6-8 api/assistant.js: one Perch-mode branch (context.app 'perch'); a request without it is answered exactly as before (the same tools, rules and model request, checked against perch 20's file). Perch mode: a job id must be a UUID (400 Bad job id); a login with no team row gets a fixed reply and no model call (read with the caller's own token); PERCH_RULES (cached); two tools only, db_select over a short Perch list (no money tables; no CompanyCam table for the sales rep) with an offset and an Eastern 'when' on photo rows, and find_photos (job, Perch and/or CompanyCam, Eastern day boundaries, up to 6 words as one any-of group on the stored text, oldest or newest first, a page of up to 60 with the total and the count of photos in the range with no text at all; CompanyCam by the job's link, else every CompanyCam job at the same street, at most 10; a sales rep never searches CompanyCam). Every read with the caller's token; no storage path, picture link, place or photo bytes reach the model; a stored text with either of the two words Perch never shows is blanked before the model and the page. The answer's photos are only refs this request read (others dropped and counted in the log); Show more runs the search once with no model call; a reply with either word is asked for once more, else a fixed sentence. No new route, setting, key or SQL. 9 Most photos have no description yet, so answers say how many in the range have none, with the tool's numbers. 11 At 3440 with Ask on the middle fills the space between the menu and Ask, left-aligned (40px gutters), Jump back in and the newest photos adding columns instead of stretching; with Ask folded the page is perch 18's. 12 Not built: describing photos, SQL, more people on Ask. After the review: Back with the Ask sheet or drawer open closes Ask only (it is one of perch 17's layers); the Team chat in the shared column at an ultrawide gets the same fill as Ask (the middle to the chat, the photos adding columns); the selection bar stops at Ask; New chat while a question waits keeps it out of the box and never clears the next question's wait; a bad photo entry in an answer is dropped; the drawer does not reopen after crossing 1600px; the Clients table scrolls inside the middle at 1600. Changed on purpose in the gate: the checks written before Ask see it folded; the fake signs Cardinal's CompanyCam copies for Theo and Joan only; perch 20's check that Perch never names the cc/ copies now allows them only in Ask's signing. gate_perch1.mjs 719 -> 766 checks. Script: patch_perch21.py."""


# ---------------------------------------------------------------------------------------------------- perch/index.html
h = load(src(T_HTML, 'index.html'))
assert 'perch 20' in h and "PERCH_BUILD = 'perch 21" not in h
h = sub(h, "var PERCH_BUILD = 'perch 20 · handling photos · 2026-12-06';", "var PERCH_BUILD = 'perch 21 · ask · 2026-12-06';")
h = sub(h, "/* room on the right of a wide monitor for the AI box (perch 21; body.has-ai is not set yet) */\n"
           "@media (min-width:1600px) and (hover:hover) and (pointer:fine){ body.has-side.has-ai{padding-right:380px} }\n", CSS21)
h = sub(h, "  dash: svg('<path d=\"M7.5 12h9\"/>')\n};",
           "  dash: svg('<path d=\"M7.5 12h9\"/>'),\n"
           "  ask: svg('<path d=\"M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z\"/><path d=\"M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z\"/>')   /* perch 21 */\n};")
h = sub(h, "    row(ICON.chat, 'Messages', 'data-go=\"messages\"', unreadTotalText() || null, v === 'messages') +   /* perch 19 (4) */\n",
           "    row(ICON.chat, 'Messages', 'data-go=\"messages\"', unreadTotalText() || null, v === 'messages') +   /* perch 19 (4) */\n"
           "    (askOk() && !isDesk() ? row(ICON.ask, 'Ask', 'data-ask=\"menu\"') : '') +   /* perch 21: a phone or an iPad (a computer has the column or the top bar's Ask) */\n")
h = sub(h, "    var sn = e.target.closest('[data-soon]'); if(sn) return toast(soonSay(sn.dataset.soon));\n    var t = e.target.closest('[data-go]');",
           "    var sn = e.target.closest('[data-soon]'); if(sn) return toast(soonSay(sn.dataset.soon));\n"
           "    if(e.target.closest('[data-ask]')){ closeOver(); return askShow(document.getElementById('menuBtn')); }   /* perch 21 */\n"
           "    var t = e.target.closest('[data-go]');")
h = sub(h, "    '<button class=\"cbtn\" data-go=\"chat\" aria-label=\"Team chat\">' + ICON.chat",
           "    (askOk() ? '<button class=\"cbtn\" id=\"askBar\" data-ask=\"bar\" aria-label=\"Ask\">' + ICON.ask + '</button>' : '') +   /* perch 21 */\n"
           "    '<button class=\"cbtn\" data-go=\"chat\" aria-label=\"Team chat\">' + ICON.chat")
h = sub(h, "    (chatDock() ? '' : '<div class=\"dinfo2\" id=\"dinfo2\">' + deskInfoHtml(p) + '</div>') +",
           "    (chatDock() && !askTakes() ? '' : '<div class=\"dinfo2\" id=\"dinfo2\">' + deskInfoHtml(p) + '</div>') +   /* perch 21: Ask has the column */")
h = sub(h, "function chatWanted(){ return chatDock() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery'); }",
           "function chatWanted(){ return chatSpot() && !askTakes(); }   /* perch 21: one right-hand column, Ask or the Team chat */")
h = sub(h, "  var inf = document.getElementById('dinfo'), cp = S.clients.find(function(x){ return x.id === S.pid; });\n  if(inf && cp){ var ih = deskInfoHtml(cp);",
           "  askChatSwitch(d);   /* perch 21 */\n"
           "  var inf = document.getElementById('dinfo'), cp = S.clients.find(function(x){ return x.id === S.pid; });\n  if(inf && cp){ var ih = deskInfoHtml(cp);")
h = sub(h, "  if(chatDock()) return renderProfile();\n  S.view = 'chat'; S.chatSig = '';",
           "  if(chatDock()){ if(askTakes()) askSideSet('chat'); return renderProfile(); }   /* perch 21: Team chat asked for: it takes the column */\n  S.view = 'chat'; S.chatSig = '';")
h = sub(h, "  if(chatDock()){ chatRepaint(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); return; }",
           "  if(chatDock()){ if(askTakes()){ askSideSet('chat'); askRelayout(); } chatRepaint(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); return; }")
h = sub(h, "  if(t.id === 'chatBtn' && chatDock()){ var cm = document.getElementById('chatmsg');",
           "  if(t.id === 'chatBtn' && chatDock()){ if(askTakes()){ askSideSet('chat'); askRelayout(); } var cm = document.getElementById('chatmsg');")
h = sub(h, "    var top = topLayer(); if(!top) return;\n    e.preventDefault();",
           "    var top = topLayer();\n"
           "    if(!top){ var am = askMode(); if((am === 'drawer' || am === 'sheet') && askClose()) e.preventDefault(); return; }   /* perch 21 */\n"
           "    e.preventDefault();")
h = sub(h, "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); cbarSync(); chatRetryKick(); chatDockSync(); selSync(); binKick(); }).observe(app",
           "try{ new MutationObserver(function(){ paintSide(); paintChat(); qPaint(); cbarSync(); chatRetryKick(); chatDockSync(); selSync(); binKick(); askPaint(); }).observe(app")
h = sub(h, "    S.user = null; S.offline = false; QOUT = false;\n",
           "    S.user = null; S.offline = false; QOUT = false;\n    askForget();   /* perch 21: the Ask conversation goes with the sign-in */\n")
h = sub(h, "  if(VSET.kind === 'cc') return vCC(id, focusId);   /* perch 20 (4): a CompanyCam photo, read-only */\n",
           "  if(VSET.kind === 'cc') return vCC(id, focusId);   /* perch 20 (4): a CompanyCam photo, read-only */\n"
           "  if(VSET.kind === 'ask') return vCC(id, focusId);   /* perch 21: a photo named in an Ask answer, read-only */\n")
# vCC: the label of the row (CompanyCam, or Perch for a photo named in an Ask answer) and its time as the answer gave it
h = sub(h, "  var i = l.indexOf(ph), desk = isDesk(), p = cliOf(S.pid);\n  var el = document.createElement('section'); el.className = 'sheet ' + (desk ? 'dview' : 'vpast'); el.id = 'viewer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'CompanyCam photo'); el.dataset.ph = ph.id;",
           "  var i = l.indexOf(ph), desk = isDesk(), p = cliOf(S.pid);\n"
           "  var lab = ph._lab || 'CompanyCam', at = ph._when || (ph.at ? fmtTime(ph.at) : '');   /* perch 21: also a photo from an Ask answer */\n"
           "  var el = document.createElement('section'); el.className = 'sheet ' + (desk ? 'dview' : 'vpast'); el.id = 'viewer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', lab + ' photo'); el.dataset.ph = ph.id;")
h = sub(h, "<span class=\"vword\"> · CompanyCam</span></span>';", "<span class=\"vword\"> · ' + esc(lab) + '</span></span>';")
h = sub(h, " alt=\"CompanyCam photo\">';", " alt=\"' + esc(lab) + ' photo\">';")
h = sub(h, "'<aside class=\"vside\" aria-label=\"Photo details\"><h2>' + esc(ph.caption || 'CompanyCam photo') + '</h2><p class=\"vsub\">' + esc(p ? titleOf(p) : '') + '</p><p class=\"vproof old\">' + ICON.info + 'From CompanyCam: no location, no proof stamp</p>' +",
           "'<aside class=\"vside\" aria-label=\"Photo details\"><h2>' + esc(ph.caption || lab + ' photo') + '</h2><p class=\"vsub\">' + esc(ph._job || (p ? titleOf(p) : '')) + '</p>' + (lab === 'CompanyCam' ? '<p class=\"vproof old\">' + ICON.info + 'From CompanyCam: no location, no proof stamp</p>' : '') +")
h = sub(h, "'<dl>' + (ph.at ? '<dt>Date</dt><dd>' + esc(fmtTime(ph.at)) + '</dd>' : '') + (ph.by ?",
           "'<dl>' + (at ? '<dt>Date</dt><dd>' + esc(at) + '</dd>' : '') + (ph.by ?")
h = sub(h, "esc(['CompanyCam', ph.at ? fmtTime(ph.at) : '', ph.by, ph.caption].filter(Boolean).join(' · '))",
           "esc([lab, at, ph.by, ph.caption].filter(Boolean).join(' · '))")
# perch 17's Back: the Ask drawer (a narrower computer) and the Ask sheet (a phone, an iPad) are layers too, between a
# sheet and the photo viewer, so Back closes Ask first and never changes the page under it
h = sub(h, "  if(p && !p.classList.contains('scs')){ o.push('pick'); if(NJ && !NJ.only && document.getElementById('njAddr')) o.push('form'); }\n  if(document.getElementById('viewer')) o.push('viewer');",
           "  if(p && !p.classList.contains('scs')){ o.push('pick'); if(NJ && !NJ.only && document.getElementById('njAddr')) o.push('form'); }\n"
           "  var ak = document.getElementById('ask'); if(ak && (ak.className === 'adrawer' || ak.className === 'asheet')) o.push('ask');   /* perch 21 */\n"
           "  if(document.getElementById('viewer')) o.push('viewer');")
h = sub(h, "  if(k === 'viewer') return closeViewer();\n  if(k === 'cmp') return closeCompare();",
           "  if(k === 'viewer') return closeViewer();\n  if(k === 'cmp') return closeCompare();\n  if(k === 'ask') return askClose();   /* perch 21 */")
h = sub(h, "window.Perch = { boot: boot, state: S,", JS21 + "window.Perch = { boot: boot, state: S,")
assert U not in CSS21 + JS21 and NBSP not in CSS21 + JS21
assert not re.search(r'insurance|retail', CSS21 + JS21, re.I)
save(T_HTML, h)

# ---------------------------------------------------------------------------------------------------- api/assistant.js
a = load(src(T_API, 'assistant.js'))
assert 'PERCH_RULES' not in a
a = sub(a, "// Model: claude-opus-5-5 with the server-side refusal fallback (as inspect-assist). Needs\n",
           "// PERCH MODE (perch 21, 6 Dec 2026): Perch, the job-photo app, asks here too, with body.context.app === 'perch'. That\n"
           "// is ONE branch (perchHandler, below): its own rules, two read-only tools, every read with the caller's own token.\n"
           "// A request without it runs exactly as before.\n"
           "//\n"
           "// Model: claude-opus-5-5 with the server-side refusal fallback (as inspect-assist). Needs\n")
a = sub(a, "export function toolsFor(person) {\n  const tables = tablesFor(person);",
           "export function toolsFor(person, mode) {\n  if (mode === 'perch') return perchTools(person);   // perch 21\n  const tables = tablesFor(person);")
a = sub(a, "export default async function handler(req, res) {", SRV21 + "\nexport default async function handler(req, res) {")
a = sub(a, "  const body = req.body && typeof req.body === 'object' ? req.body : {};\n  const question = clip(body.question, 4000).trim();\n",
           "  const body = req.body && typeof req.body === 'object' ? req.body : {};\n"
           "  if (body.context && typeof body.context === 'object' && body.context.app === 'perch') return perchHandler(req, res, who.person, who.token, body);   // perch 21\n"
           "  const question = clip(body.question, 4000).trim();\n")
assert 'SERVICE_ROLE' not in a and U not in SRV21 and NBSP not in SRV21
save(T_API, a)

# ---------------------------------------------------------------------------------------------------- gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'perch 21: ' not in g
g = sub(g, "b0.build === 'perch 20 · handling photos · 2026-12-06'", "b0.build === 'perch 21 · ask · 2026-12-06'")
# the fake database: a sign-in token for Ask's checks, Cardinal's own CompanyCam copies signed for Theo and Joan only (the
# storage rule), Perch photos signed by path, a client with a UUID id; and the older checks keep Ask folded
g = sub(g, "  if (!window.__fresh19) { try { if (localStorage.getItem('perch.homeview') == null)",
           "  /* perch 21: the checks written before Ask see it folded (a slim tab) unless they ask for it */\n"
           "  if (!window.__ask21) { try { if (localStorage.getItem('perch-ask-open') == null) localStorage.setItem('perch-ask-open', '0'); } catch (e) {} }\n"
           "  if (window.__ask21) projects.push({ id: 'aaaaaaaa-0000-4000-8000-000000000021', name: 'Test Hazel', address: '21 Hazel Ct, Dayton, OH', street: '21 Hazel Ct', city: 'Dayton', phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(7) });\n"
           "  if (!window.__fresh19) { try { if (localStorage.getItem('perch.homeview') == null)")
g = sub(g, "window.__cc20 || window.__ccTok ? { access_token: 'test-token' } : {}",
           "window.__cc20 || window.__ccTok || window.__ask21 ? { access_token: 'test-token' } : {}")
# a slow sign-in read when a check asks for one (perch 21's review: New chat while Ask still reads the sign-in)
g = sub(g, "      getSession: () => { if (!window.__auth) return Promise.resolve(",
           "      getSession: () => { if (!window.__auth && window.__sessSlow) { const d = window.__sessSlow; return new Promise(r => setTimeout(r, d)).then(() => ({ data: { session: Object.assign({ user: { email: who() } }, window.__ask21 ? { access_token: 'test-token' } : {}) } })); }\n"
           "        if (!window.__auth) return Promise.resolve(")
g = sub(g, "const ps = (paths || []).filter(p => /^past-installs\\//.test(p) ||",
           "const ps = (paths || []).filter(p => /^past-installs\\//.test(p) || (window.__ask21 && (/^projects\\//.test(p) || (/^cc\\//.test(p) && (who() === 'theo@cardinalrenovations.net' || who() === 'joan@cardinalrenovations.net')))) ||")
g = sub(g, "data: ps.map(p => window.__orig20 && /\\/orig\\//.test(p) ?",
           "data: ps.map(p => window.__ask21 && /^(cc|projects)\\//.test(p) ? { path: p, signedUrl: 'https://img17.test/' + p } : window.__orig20 && /\\/orig\\//.test(p) ?")
# perch 20 (4) said Perch never names the cc/ copies; perch 21's Ask signs them itself (Theo and Joan only, the storage
# rule), so they may be named there and nowhere else
g = sub(g, "src.includes(\"'/api/perch-cc'\") && !/['\"]cc\\//.test(src), 'perch 20 (4): Perch reads CompanyCam history through its own route, api/perch-cc.js (an ES module with export default, no module.exports, no console output, no space in the name); Perch itself never names the cc/ copies', s);",
           "src.includes(\"'/api/perch-cc'\") && !/['\"]cc\\//.test(src.replace(/async function askSignAll[\\s\\S]*?\\n}\\n/, '')), 'perch 20 (4): Perch reads CompanyCam history through its own route, api/perch-cc.js (an ES module with export default, no module.exports, no console output, no space in the name); Perch names the cc/ copies only where Ask signs them (perch 21)', s);")
g = sub(g, "ok(errs.length === 0, 'no page errors'", GATE21 + "\nok(errs.length === 0, 'no page errors'")
assert U not in GATE21 and NBSP not in GATE21 and CR not in GATE21
save(T_GATE, g)

# ---------------------------------------------------------------------------------------------------- the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch20.py.\n") and '· perch 21 ·' not in d
d += '\n' + LOG21 + '\n'
save(T_LOG, d)

print('ok perch 21:', T_HTML, T_API, T_GATE, T_LOG)
