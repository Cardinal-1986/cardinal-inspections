# patch_perch26.py - perch 26: Ask open on an ultrawide, a button on a normal computer (6 Dec 2026).
#
# Theo, 6 Dec, verbatim: "On pc ultra wide open on normal a button" (the Ask box in perch/index.html).
#   Ultrawide = 2200px and up with a mouse (the existing 2200px breakpoint; Theo's screen is 3440): Ask is the open
#   right-hand column by default on every screen, a client's page included, where Ask is now the default side of the
#   shared column (the Team chat one tap away on the existing switch). Hide / picking the Team chat still stick.
#   A normal computer (1600-2199px with a mouse): Ask is the existing Ask button at the top, opening the existing
#   drawer (as below 1600px); no Ask column, no Ask | Team chat switch. The Team chat docking at 1600px+ is unchanged.
#   Phones and tablets unchanged.
# Theo's rule: the simplest change. This is thresholds only: one more media query (ASK_MQ, 2200px with a mouse) that
# the Ask column's conditions read instead of CHAT_MQ, the switch shown only there, the side's default flipped, and
# the Ask button kept clear of the docked Team chat.
#
# Usage: python -X utf8 -I patch_perch26.py [base_dir]
#   base_dir holds index.html, gate_perch1.mjs and cardinal_build_log.md as they were at perch 25 (3745050); without
#   it the repo's own files are read. The results are always written into the repo. LF only.
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
BASE = sys.argv[1] if len(sys.argv) > 1 else None
CR = chr(13)
U = chr(92) + 'u'

T_HTML = os.path.join(REPO, 'perch', 'index.html')
T_GATE = os.path.join(HERE, 'gate_perch1.mjs')
T_LOG = os.path.join(HERE, '..', 'docs', 'cardinal_build_log.md')


def src(target, name):
    return os.path.join(BASE, name) if BASE else target


def load(p):
    with open(p, 'rb') as f:
        return f.read().decode('utf-8').replace(CR + '\n', '\n')


def save(p, s):
    assert CR not in s, p
    tmp = p + '.tmp26'
    with open(tmp, 'wb') as f:
        f.write(s.encode('utf-8'))
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b and CR not in b, b[:120]
    return s.replace(a, b)


# ============================================================================================ perch/index.html
h = load(src(T_HTML, 'index.html'))
assert "var PERCH_BUILD = 'perch 25 · pictures come back · 2026-12-06';" in h and 'perch 26' not in h
h = sub(h, "var PERCH_BUILD = 'perch 25 · pictures come back · 2026-12-06';", "var PERCH_BUILD = 'perch 26 · Ask on an ultrawide · 2026-12-06';")

# the ultrawide test, beside the Team chat's
h = sub(h, "function chatDock(){ return !!(CHAT_MQ && CHAT_MQ.matches); }\n",
        "function chatDock(){ return !!(CHAT_MQ && CHAT_MQ.matches); }\n"
        "/* perch 26: Ask is a column only on an ultrawide (2200px+ with a mouse); a normal computer has the Ask button */\n"
        "var ASK_MQ = window.matchMedia ? window.matchMedia('(min-width:2200px) and (hover:hover) and (pointer:fine)') : null;\n"
        "function askDock(){ return !!(ASK_MQ && ASK_MQ.matches); }\n")
h = sub(h, "if(CHAT_MQ){ try{ CHAT_MQ.addEventListener('change', mqRerender); }catch(_c3){ try{ CHAT_MQ.addListener(mqRerender); }catch(_c4){} } }   /* perch 18 */\n",
        "if(CHAT_MQ){ try{ CHAT_MQ.addEventListener('change', mqRerender); }catch(_c3){ try{ CHAT_MQ.addListener(mqRerender); }catch(_c4){} } }   /* perch 18 */\n"
        "if(ASK_MQ){ try{ ASK_MQ.addEventListener('change', mqRerender); }catch(_c5){ try{ ASK_MQ.addListener(mqRerender); }catch(_c6){} } }   /* perch 26 */\n")

# the Ask button clears the docked Team chat
h = sub(h, "  #chat .chatfoot{position:static;margin:0}\n}\n",
        "  #chat .chatfoot{position:static;margin:0}\n"
        "  body.has-chat .asktop{right:420px}   /* perch 26: the Ask button never over the docked Team chat */\n}\n")

# comments
h = sub(h, "/* perch 21: Ask, the AI box on the right. At 1600px+ with a mouse it is a column (380px, 440px from 2200px) and the\n",
        "/* perch 21: Ask, the AI box on the right. At 2200px+ with a mouse (perch 26; 1600px before) it is a 440px column and the\n")
h = sub(h, "   never in Show a customer. A computer 1600px+ with a mouse: a column on every staff page (380px, 440px from 2200px),\n"
           "   the middle giving up the width; Hide folds it to a slim Ask tab; on a client page the one right-hand column switches\n"
           "   between Ask and the Team chat (the last choice kept on this device). A narrower computer: the Ask button at the top\n"
           "   opens it as a drawer over the page (Esc or the close button shut it).",
        "   never in Show a customer. An ultrawide, 2200px+ with a mouse (perch 26): a 440px column on every staff page, open\n"
           "   unless hidden, the middle giving up the width; Hide folds it to a slim Ask tab; on a client page the one right-hand\n"
           "   column switches between Ask (the default) and the Team chat (the last choice kept on this device). A normal\n"
           "   computer (below 2200px): the Ask button at the top opens it as a drawer over the page (Esc or the close button shut\n"
           "   it); the Team chat still docks from 1600px.")

# the side's default is Ask
h = sub(h, "function askSideGet(){ try{ return localStorage.getItem('perch-ask-side') === 'ask' ? 'ask' : 'chat'; }catch(e){ return 'chat'; } }",
        "function askSideGet(){ try{ return localStorage.getItem('perch-ask-side') === 'chat' ? 'chat' : 'ask'; }catch(e){ return 'ask'; } }")

# the column, the tab, the drawer and the button read the ultrawide test
h = sub(h, "function askTakes(){ return askOk() && chatDock() && askOpenPref() &&", "function askTakes(){ return askOk() && askDock() && askOpenPref() &&")
h = sub(h, "function askMode(){ if(!askOk()) return ''; if(chatDock()) return askTakes() ? 'col' : '';",
        "function askMode(){ if(!askOk()) return ''; if(askDock()) return askTakes() ? 'col' : '';")
h = sub(h, "  if(chatDock()) ASK.shown = false;   /* the drawer and the sheet are below 1600px only: crossing back does not reopen one */",
        "  if(askDock()) ASK.shown = false;   /* the drawer and the sheet are below 2200px only (perch 26): crossing back does not reopen one */")
h = sub(h, "  var wantTab = ok && chatDock() && !askOpenPref() && !chatSpot(),", "  var wantTab = ok && askDock() && !askOpenPref() && !chatSpot(),")
h = sub(h, "  var wantTop = ok && isDesk() && !chatDock(),", "  var wantTop = ok && isDesk() && !askDock(),")
h = sub(h, "if(!cliOf(id)) return toast('That client isn’t in your list.'); if(!chatDock()) askClose();",
        "if(!cliOf(id)) return toast('That client isn’t in your list.'); if(!askDock()) askClose();")
h = sub(h, "function askChatSwitch(d){ var h = askOk() ? askSwitchHtml('chat') : '',",
        "function askChatSwitch(d){ var h = askOk() && askDock() ? askSwitchHtml('chat') : '',")
save(T_HTML, h)

# ============================================================================================ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'perch 26' not in g
g = sub(g, "b0.build === 'perch 25 · pictures come back · 2026-12-06'", "b0.build === 'perch 26 · Ask on an ultrawide · 2026-12-06'")
# perch 21's checks move to where the column now is (2200px+); 1720 is a normal computer
g = sub(g, "for (const [nm, vp, want] of [['1720', DESK, 380], ['3440', WIDE, 440]]) {",
        "for (const [nm, vp, want] of [['2200', { width: 2200, height: 1200 }, 440], ['3440', WIDE, 440]]) {   /* perch 26: the column from 2200px */")
g = sub(g, "  await pg.setViewportSize({ width: 1720, height: 900 }); await pg.waitForTimeout(400);\n  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(400);\n",
        "  await pg.setViewportSize({ width: 2560, height: 900 }); await pg.waitForTimeout(400);\n  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(400);\n")
g = sub(g, "closes the drawer only (the client stays open); widening past 1600px and back does not reopen the drawer'",
        "closes the drawer only (the client stays open); widening past 2200px (perch 26) and back does not reopen the drawer'")
g = sub(g, "await RUN21('the Team chat side, 3440', F21, [ASKF21], async (pg, o) => {\n  /* the default: the Team chat holds the shared column;",
        "const CHAT26 = () => { try { if (!sessionStorage.getItem('p26chat')) { localStorage.setItem('perch-ask-side', 'chat'); sessionStorage.setItem('p26chat', '1'); } } catch (e) {} };   /* perch 26: the Team chat picked before */\n"
        "await RUN21('the Team chat side, 3440', F21, [ASKF21, CHAT26], async (pg, o) => {\n  /* the Team chat picked (Ask is the default from perch 26): it holds the shared column;")
g = sub(g, "'perch 21 (11, review): at 3440 and 2560 with the Team chat in the shared column (the default),",
        "'perch 21 (11, review): at 3440 and 2560 with the Team chat in the shared column (picked),")
g = sub(g, "await RUN21('the small fixes, 1720', F21, [ASKF21], async (pg, o, c) => {", "await RUN21('the small fixes, 3440', F21, [ASKF21], async (pg, o, c) => {")
g = sub(g, "  /* the Clients table never runs under Ask at 1600 */\n  await pg.setViewportSize({ width: 1600, height: 900 });",
        "  /* the Clients table never runs under Ask at 2200 (perch 26) */\n  await pg.setViewportSize({ width: 2200, height: 900 });")
g = sub(g, "'perch 21 (2, review): at 1600 the Clients table scrolls inside the middle and never runs under Ask', o.list);\n}, { vp: DESK });\nawait RUN21('one right column, 1720', F21, [ASKF21], async (pg, o) => {",
        "'perch 21 (2, review): at 2200 the Clients table scrolls inside the middle and never runs under Ask', o.list);\n}, { vp: WIDE });\nawait RUN21('one right column, 3440', F21, [ASKF21, CHAT26], async (pg, o) => {")
g = sub(g, "the Ask | Team chat switch moves it both ways (kept on the device), and the chat still sends', o);\n}, { vp: DESK });",
        "the Ask | Team chat switch moves it both ways (kept on the device), and the chat still sends', o);\n}, { vp: WIDE });")
g = sub(g, "{ sizes: o.sizes, radius: o.radius });\n}, { vp: DESK });", "{ sizes: o.sizes, radius: o.radius });\n}, { vp: WIDE });")
g = sub(g, "and the question typed is kept in the box', o);\n  }, { vp: DESK });", "and the question typed is kept in the box', o);\n  }, { vp: WIDE });")
g = sub(g, "Show a customer hides it and closing it brings it back', o);\n}, { vp: DESK });", "Show a customer hides it and closing it brings it back', o);\n}, { vp: WIDE });")
g = sub(g, "at most 20 turns go with a question, and New chat clears it', o);\n}, { vp: DESK });", "at most 20 turns go with a question, and New chat clears it', o);\n}, { vp: WIDE });")

G26 = """
/* ==== perch 26 (6 Dec 2026): Ask open on an ultrawide, a button on a normal computer ==== */
const SHOT26 = async (pg, nm) => { if (process.env.PERCH_SHOTS) await pg.screenshot({ path: path.join(process.env.PERCH_SHOTS, nm) }).catch(() => {}); };
await RUN21('perch 26 ultrawide 3440', F21, [ASKF21], async (pg, o) => {
  await pg.goto(P21 + '?wide'); await READY19(pg); await WAITF(pg, () => !!document.getElementById('ask'), null, 3000);
  o.home = await EV15(pg, () => ({ cls: (document.getElementById('ask') || {}).className || '', top: !!document.getElementById('askTop'), side: localStorage.getItem('perch-ask-side') }));
  await OPEN19(pg, 'a1', 'wide'); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000); await pg.waitForTimeout(400);
  o.cli = await EV15(pg, () => ({ cls: (document.getElementById('ask') || {}).className || '', chat: !!document.getElementById('chat'), sw: !!document.querySelector('#ask .aswitch'), ai: document.body.classList.contains('has-ai') }));
  await SHOT26(pg, 'p26-3440-client.png');
  await CLK15(pg, '#ask [data-askside="chat"]'); await pg.waitForTimeout(300);
  o.chat = await EV15(pg, () => ({ chat: !!document.getElementById('chat'), ask: !!document.getElementById('ask'), sw: !!document.querySelector('#chat .aswitch') }));
  await pg.reload(); await READY19(pg); await WAITF(pg, () => !!document.getElementById('chat'), null, 3000); await pg.waitForTimeout(300);
  o.kept = await EV15(pg, () => ({ chat: !!document.getElementById('chat'), ask: !!document.getElementById('ask') }));
  await CLK15(pg, '#chat [data-askside="ask"]'); await WAITF(pg, () => !!document.getElementById('askq'), null, 3000);
  o.back = await EV15(pg, () => ({ cls: (document.getElementById('ask') || {}).className || '', chat: !!document.getElementById('chat') }));
}, { vp: WIDE });
{ const o = LD['perch 26 ultrawide 3440'] || {}, hm = o.home || {}, cl = o.cli || {}, ch = o.chat || {}, kp = o.kept || {}, bk = o.back || {};
  ok(hm.cls === 'acol' && !hm.top && hm.side === null && cl.cls === 'acol' && !cl.chat && cl.sw && cl.ai,
    'perch 26: at 3440x1440 with a mouse Ask is open as the right-hand column by default, on Home and on a client page (Ask is the default side there, the Ask | Team chat switch on it; no Ask button)', { home: hm, cli: cl });
  ok(cl.cls === 'acol' && ch.chat && !ch.ask && ch.sw && kp.chat && !kp.ask && bk.cls === 'acol' && !bk.chat,
    'perch 26: at 3440 on a client page the switch still moves the column from Ask to the Team chat (kept after a reload) and back to Ask', { cli: cl.cls, chat: ch, kept: kp, back: bk }); }
await RUN21('perch 26 normal computer 1920', F21, [ASKF21], async (pg, o) => {
  await pg.goto(P21 + '?wide'); await READY19(pg); await pg.waitForTimeout(400);
  o.home = await EV15(pg, () => ({ ask: !!document.getElementById('ask'), top: !!document.getElementById('askTop'), tab: !!document.getElementById('askTab'), ai: document.body.classList.contains('has-ai') }));
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.open = await EV15(pg, () => (document.getElementById('ask') || {}).className || '');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(400);
  o.cli = await EV15(pg, () => { const t = document.getElementById('askTop'), c = document.getElementById('chat'), r = t ? t.getBoundingClientRect() : null;
    return { ask: !!document.getElementById('ask'), chat: !!c, sw: !!document.querySelector('.aswitch'), top: r ? Math.round(r.right) : null, chatL: c ? Math.round(c.getBoundingClientRect().left) : null }; });
  await SHOT26(pg, 'p26-1920-client.png');
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250);
  o.copen = await EV15(pg, () => ({ cls: (document.getElementById('ask') || {}).className || '', text: (document.getElementById('askChip') || {}).innerText || '' }));
  await SHOT26(pg, 'p26-1920-client-ask-open.png');
}, { vp: { width: 1920, height: 1080 } });
{ const o = LD['perch 26 normal computer 1920'] || {}, hm = o.home || {}, cl = o.cli || {}, cp = o.copen || {};
  ok(!hm.ask && hm.top && !hm.tab && !hm.ai && o.open === 'adrawer',
    'perch 26: at 1920x1080 with a mouse there is no Ask column; the Ask button at the top opens Ask as the drawer', { home: hm, open: o.open });
  ok(!cl.ask && cl.chat && !cl.sw && cl.top !== null && cl.chatL !== null && cl.top <= cl.chatL && cp.cls === 'adrawer' && /Looking at: Test Alder/.test(cp.text),
    'perch 26: at 1920 on a client page the Team chat still docks on the right (no Ask | Team chat switch), the Ask button sits clear of it and opens Ask about that client', { cli: cl, copen: cp }); }
"""
g = sub(g, "\nok(errs.length === 0, 'no page errors'", G26 + "\nok(errs.length === 0, 'no page errors'")
save(T_GATE, g)

# ============================================================================================ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch25.py.\n") and '· perch 26 ·' not in d
d += ("- 2026-12-06 · perch 26 · Ask open on an ultrawide, a button on a normal computer (branch claude/perch-26, not published). "
      "Theo, verbatim: \"On pc ultra wide open on normal a button\". Thresholds only (Theo's rule: the simplest change). "
      "(1) An ultrawide is 2200px and up with a mouse (the existing 2200px breakpoint; Theo's screen is 3440): a new ASK_MQ / askDock() "
      "replaces CHAT_MQ in the Ask column's conditions (askTakes, askMode, the slim tab, the drawer reset, the job-link close), so Ask is "
      "the open 440px column there on every screen. (2) On a client's page Ask is now the default side of the shared column "
      "(askSideGet falls back to 'ask'); the Team chat is one tap away on the existing switch, and a person's own choice (Hide, the Team chat) "
      "still sticks. (3) A normal computer (1600-2199px with a mouse) gets the existing Ask button at the top and the existing drawer, as "
      "below 1600px; the Ask | Team chat switch shows only where the column can be (askChatSwitch), and the Ask button moves left of the "
      "docked Team chat (right:420px). The Team chat docking at 1600px+ is unchanged; phones and tablets unchanged. Crossing 2200px "
      "re-renders through perch 18's mqRerender. Gate: perch 21's column checks move from 1720 to 2200/3440 (the Team chat side and the "
      "one-right-column checks pick the Team chat first); four new checks at 3440x1440 (the column open by default on Home and a client, "
      "the switch still moves it to the Team chat, kept after a reload, and back) and 1920x1080 (no Ask column; the Ask button opens the "
      "drawer, clear of the docked Team chat); each fails on 3745050. Script: patch_perch26.py.\n")
save(T_LOG, d)
print('ok perch 26:', T_HTML, T_GATE, T_LOG)
