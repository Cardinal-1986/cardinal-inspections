# patch_perch26b.py - perch 26b: the Team chat is a pop-up on a computer (6 Dec 2026).
#
# Theo, 6 Dec, after seeing perch 26, verbatim: "Team chat should just open a pop up ?"
#   A computer (1100px+ with a mouse, every width): the Team chat no longer docks as a right-hand column (perch 18's
#   CHAT_MQ / chatDock at 1600px, has-chat, has-askcol, the fill-to-chat layout). Its existing button opens the existing
#   chat box as a pop-up over the right of the page (the panel the dock used, now over the page instead of beside it);
#   Close, Esc or a click outside shut it. Opening it closes the Ask drawer, and opening Ask closes it (the click outside).
#   The status and the job details always sit above the photos (dinfo2); the chat box no longer carries them (dinfo).
#   An ultrawide (2200px+ with a mouse): Ask alone owns the right-hand column, so the Ask | Team chat switch goes
#   (askSideGet/askSideSet, askSwitchHtml, askChatSwitch, askRelayout, the switch's click). Phones and tablets unchanged.
# Theo's rule: the simplest change, remove code where possible.
#
# Usage: python -X utf8 -I patch_perch26b.py [base_dir]
#   base_dir holds index.html, gate_perch1.mjs and cardinal_build_log.md as they were at perch 26 (97a4b20); without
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
    tmp = p + '.tmp26b'
    with open(tmp, 'wb') as f:
        f.write(s.encode('utf-8'))
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b and CR not in b, b[:120]
    return s.replace(a, b)


# ============================================================================================ the gate's new checks
G26B = """
/* ==== perch 26b (6 Dec 2026): the Team chat is a pop-up on a computer (Theo: "Team chat should just open a pop up ?") ==== */
const SHOT26B = async (pg, nm) => { if (process.env.PERCH_SHOTS) await pg.screenshot({ path: path.join(process.env.PERCH_SHOTS, nm) }).catch(() => {}); };
const POP26B = () => { const c = document.getElementById('chat'), b = document.body, r = c ? c.getBoundingClientRect() : null, e = r ? document.elementFromPoint(r.left + r.width / 2, r.top + 80) : null;
  return { chat: !!c, l: r ? Math.round(r.left) : null, w: r ? Math.round(r.width) : null, h: r ? Math.round(r.height) : null, vw: innerWidth, vh: innerHeight, pos: c ? getComputedStyle(c).position : '', top: !!e && !!e.closest('#chat'),
    focus: document.activeElement ? document.activeElement.id : '', v: (document.getElementById('chatmsg') || {}).value, exp: (document.getElementById('chatBtn') || {}).getAttribute ? document.getElementById('chatBtn').getAttribute('aria-expanded') : null,
    hasChat: b.classList.contains('has-chat') || b.classList.contains('has-askcol'), pr: getComputedStyle(b).paddingRight, sw: !!document.querySelector('.aswitch, [data-askside]'), close: !!document.querySelector('#chat #chatClose'),
    ask: (document.getElementById('ask') || {}).className || '', info: !!document.querySelector('#app #dinfo2 .ddet'), n: document.querySelectorAll('#chat .cmsg').length,
    badge: ((document.querySelector('#chatBtn .chatn') || {}).className || '') }; };
await RUN21('perch 26b 3440', F21, [ASKF21], async (pg, o) => {
  await OPEN19(pg, 'a1', 'wide'); await WAITF(pg, () => !!document.getElementById('askq'), null, 4000); await pg.waitForTimeout(400);
  o.cli = await EV15(pg, POP26B); await SHOT26B(pg, 'p26b-3440-client.png');
  o.open = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat .cmsg'), null, 4000); await pg.waitForTimeout(250);
  o.pop = await EV15(pg, POP26B);
  await pg.keyboard.type('Sample draft 26b', { delay: 10 }); await SHOT26B(pg, 'p26b-3440-chat-open.png');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.esc = await EV15(pg, POP26B);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chatmsg'), null, 3000); o.again = await EV15(pg, POP26B);
  await pg.press('#chatmsg', 'Enter').catch(() => {});
  o.sent = await WAITF(pg, () => window.__calls.inserts.some(x => x.table === 'job_messages' && /Sample draft 26b/.test(JSON.stringify(x.row))), null, 4000);
  await CLK15(pg, '.dname h1'); await pg.waitForTimeout(250); o.out = await EV15(pg, POP26B);
}, { vp: WIDE });
{ const o = LD['perch 26b 3440'] || {}, cl = o.cli || {}, p = o.pop || {}, e = o.esc || {}, a = o.again || {}, ou = o.out || {};
  ok(cl.ask === 'acol' && !cl.chat && !cl.hasChat && !cl.sw && cl.info,
    'perch 26b: at 3440x1440 with a mouse Ask alone owns the right-hand column on a client page: no docked Team chat, no Ask | Team chat switch, the job details in the middle', cl);
  ok(o.open && p.chat && p.pos === 'fixed' && p.w === 400 && p.l + p.w === p.vw && p.h === p.vh && p.top && p.close && p.focus === 'chatmsg' && p.exp === 'true' && p.n > 0 && p.ask === 'acol' && !p.hasChat,
    'perch 26b: at 3440 the Team chat button opens the chat as a pop-up over the right of the page (on top of Ask, a Close button, the box in focus)', p);
  ok(!e.chat && e.focus === 'chatBtn' && e.exp === 'false' && a.chat && a.v === 'Sample draft 26b' && o.sent && !ou.chat,
    'perch 26b: at 3440 Esc closes the pop-up (focus back on the button), the typed draft is kept when it opens again, Enter sends, and a click outside closes it', { esc: e, again: a, sent: o.sent, out: ou }); }
await RUN21('perch 26b 1920', F21, [ASKF21], async (pg, o) => {
  await OPEN19(pg, 'a1', 'wide'); await pg.waitForTimeout(400);
  o.cli = await EV15(pg, POP26B); o.top = await EV15(pg, () => !!document.getElementById('askTop')); await SHOT26B(pg, 'p26b-1920-client.png');
  await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.ask1 = await EV15(pg, POP26B);
  o.open = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat .cmsg'), null, 4000); await pg.waitForTimeout(250);
  o.pop = await EV15(pg, POP26B);
  await pg.keyboard.type('Draft at 1920', { delay: 10 }); await SHOT26B(pg, 'p26b-1920-chat-open.png');
  await CLK15(pg, '#chat #chatClose'); await pg.waitForTimeout(200); o.x = await EV15(pg, POP26B);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chatmsg'), null, 3000); o.again = await EV15(pg, POP26B);
  await CLK15(pg, '.dname h1'); await pg.waitForTimeout(150); await CLK15(pg, '#askTop'); await pg.waitForTimeout(250); o.ask2 = await EV15(pg, POP26B); await SHOT26B(pg, 'p26b-1920-ask-open.png');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chatmsg'), null, 3000); await pg.waitForTimeout(150);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); o.esc = await EV15(pg, POP26B);
}, { vp: { width: 1920, height: 1080 } });
{ const o = LD['perch 26b 1920'] || {}, cl = o.cli || {}, p = o.pop || {}, x = o.x || {}, a = o.again || {}, a2 = o.ask2 || {}, e = o.esc || {};
  ok(!cl.chat && !cl.hasChat && cl.pr === '0px' && !cl.sw && cl.info && o.top === true && cl.ask === '',
    'perch 26b: at 1920x1080 with a mouse a client page has no docked Team chat (the page keeps its full width, the job details in the middle) and the Ask button at the top', cl);
  ok((o.ask1 || {}).ask === 'adrawer' && o.open && p.chat && p.w === 400 && p.l + p.w === p.vw && p.top && p.focus === 'chatmsg' && p.ask === '' && p.n > 0,
    'perch 26b: at 1920 the Team chat button opens the pop-up, and closes the Ask drawer that was open (never both at once)', { ask1: o.ask1 && o.ask1.ask, pop: p });
  ok(!x.chat && x.focus === 'chatBtn' && a.chat && a.v === 'Draft at 1920' && a2.ask === 'adrawer' && !a2.chat && !e.chat && e.focus === 'chatBtn',
    'perch 26b: at 1920 Close shuts the pop-up, the draft is kept when it opens again, a click outside shuts it so Ask opens alone, and Esc shuts it', { x, again: a, ask2: a2, esc: e }); }
"""

# (old, new, count): the checks written for the docked chat. The job details and Show a customer are in the middle
# (#dinfo2) at every computer width now; a check that needs the chat opens the pop-up from its button first
GATE_EDITS = [
    ("'#chat #showBtn'", "'#dinfo2 #showBtn'", 13),
    ("'#chat .status'", "'#dinfo2 .status'", 4),
    ("#chat .ddet", "#dinfo2 .ddet", 4),
    ("'#chat .soon >> nth=0'", "'#dinfo2 .soon >> nth=0'", 1),
    ("dk.chat === 'hidden'", "dk.chat !== 'visible'", 1),
    ("await pg.waitForSelector('#chat .cmsg'); await pg.waitForSelector('#gal .ph'); await S_('a client', '#app, #side, #chat');",
     "await pg.waitForSelector('#gal .ph'); await pg.click('#chatBtn'); await pg.waitForSelector('#chat .cmsg'); await S_('a client', '#app, #side, #chat'); await pg.keyboard.press('Escape');   /* perch 26b: the chat is a pop-up */", 2),
    ("laid out in the right column (no pop-up)', p);", "laid out above the photos (perch 26b; the right column before)', p);", 1),
    # perch 9's desk chat: a pop-up now
    ("  await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#chat .cmsg');\n"
     "  const d1 = await pg.evaluate(() => { const c = document.getElementById('chat').getBoundingClientRect(), w = document.querySelector('.wrap').getBoundingClientRect(), t = document.querySelector('.dhead').getBoundingClientRect(); return { cw: Math.round(c.width), right: Math.round(innerWidth - c.right), wrapClear: w.right <= c.left + 1, tabClear: t.right <= c.left + 1,",
     "  await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#chatBtn'); const d0b = await pg.locator('#chat').count(); await pg.click('#chatBtn'); await pg.waitForSelector('#chat .cmsg');   /* perch 26b: the button opens the pop-up */\n"
     "  const d1 = await pg.evaluate(() => { const c = document.getElementById('chat').getBoundingClientRect(); return { cw: Math.round(c.width), right: Math.round(innerWidth - c.right), wrapClear: true, tabClear: true,", 1),
    ("  ok(d0 === 0 && d1.cw === 400 && d1.right === 0 && d1.wrapClear && d1.tabClear && d1.row === 0 && d1.n === 2 && d1.wide, 'at a desk a client page has the chat as a panel on the right, and the page and top bar stop short of it', { d0, d1 });",
     "  ok(d0 === 0 && d0b === 0 && d1.cw === 400 && d1.right === 0 && d1.row === 0 && d1.n === 2 && d1.wide, 'at a desk a client page has no chat until its button opens it as a pop-up on the right (perch 26b; a docked panel before)', { d0, d0b, d1 });", 1),
    ("  await DESKOPEN16(pg, 'c3'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);",
     "  await DESKOPEN16(pg, 'c3'); await pg.waitForSelector('#chatBtn'); await pg.click('#chatBtn'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);", 1),
    ("'Enter sends at a desk, and opening another client swaps the panel to that client\\'s notes');",
     "'Enter sends at a desk, and on another client the pop-up shows that client\\'s notes');", 1),
    # perch 18 (3): the chat never docks
    ("  ok(!ch[0].dock && ch[0].info && ch[1].dock && !ch[1].info && ch[2].dock && ch[3].dock, 'perch 18 (3): the Team chat docks on the right only from 1600px wide with a mouse; at 1440 the status and the job details sit above the photos and the chat is a page', ch); }",
     "  ok(ch.every(x => !x.dock && x.info), 'perch 18 (3) / perch 26b: at 1440, 1720, 2560 and 3440 the Team chat never docks on the right; the status and the job details sit above the photos', ch); }", 1),
    ("  o.go = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => window.Perch.state.view === 'chat', null, 3000); await pg.waitForTimeout(300);\n"
     "  o.a = await EV15(pg, () => ({ view: window.Perch.state.view, foot: !!document.querySelector('.chatfoot #chatmsg'),",
     "  o.go = await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.getElementById('chat'), null, 3000); await pg.waitForTimeout(300);\n"
     "  o.a = await EV15(pg, () => ({ view: window.Perch.state.view, foot: !!document.querySelector('#chat .chatfoot #chatmsg'),", 1),
    ("  ok(o.go && a.view === 'chat' && a.foot && !a.dock && a.side, 'perch 18 (3): at 1440 Team chat opens the chat as its own page, with its message box, beside the menu', o); }",
     "  ok(o.go && a.view === 'profile' && a.foot && !a.dock && a.side, 'perch 18 (3) / perch 26b: at 1440 Team chat opens the chat as a pop-up over the client page (a page of its own before), with its message box', o); }", 1),
    # perch 18 (3, after the review): the draft, in the pop-up
    ("  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#chat #chatmsg'), null, 6000);\n"
     "  await CLK15(pg, '#chat #chatmsg'); await pg.keyboard.type('First draft', { delay: 15 });\n",
     "  await pg.goto(P18); await HOME18(pg); await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.getElementById('chatBtn'), null, 6000);\n"
     "  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat #chatmsg'), null, 4000); await pg.keyboard.type('First draft', { delay: 15 });\n", 1),
    ("  await DESKOPEN16(pg, 'c3').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'c3', null, 4000); await pg.waitForTimeout(200); o.other = await EV15(pg, V);\n"
     "  await DESKOPEN16(pg, 'a1').catch(() => {}); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'a1', null, 4000); await pg.waitForTimeout(200); o.again = await EV15(pg, V);\n"
     "  await pg.setViewportSize({ width: 1500, height: 1000 }); await pg.waitForTimeout(500);\n"
     "  await CLK15(pg, '#chatBtn'); await WAITF(pg, () => window.Perch.state.view === 'chat', null, 3000); await pg.waitForTimeout(200);\n"
     "  await CLK15(pg, '#chatmsg'); await pg.keyboard.press('End'); await pg.keyboard.type(' plus more', { delay: 15 }); o.page = await EV15(pg, V);\n"
     "  await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.waitForTimeout(600); o.wide = await EV15(pg, V);\n",
     "  await DESKOPEN16(pg, 'c3').catch(() => {}); await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'c3', null, 4000); await pg.waitForTimeout(200); o.other = await EV15(pg, V);\n"
     "  await DESKOPEN16(pg, 'a1').catch(() => {}); await CLK15(pg, '#chatBtn'); await WAITF(pg, () => !!document.querySelector('#chat') && document.querySelector('#chat').dataset.pid === 'a1', null, 4000); await pg.waitForTimeout(200); o.again = await EV15(pg, V);\n", 1),
    ("  ok(m.dock === false && b.v === 'First draft' && b.dock && t.v === '' && g.v === 'First draft', 'perch 18 (3, after the review): a message typed in the docked Team chat survives the window going under 1600px and back, and leaving the client and coming back', { mid: m, back: b, other: t, again: g });\n"
     "  ok(p.view === 'chat' && p.v === 'First draft plus more' && w.v === 'First draft plus more' && w.dock && w.n === 1 && w.focus, 'perch 18 (3, after the review): the chat page at 1500 widened past 1600: one message box, docked, the text kept and still in focus', { page: p, wide: w }); }",
     "  ok(m.v === 'First draft' && m.dock && m.focus && b.v === 'First draft' && b.dock && b.n === 1 && t.v === '' && g.v === 'First draft', 'perch 18 (3, after the review) / perch 26b: a message typed in the Team chat pop-up survives the window going to 1500 and back (still in focus), and leaving the client and coming back', { mid: m, back: b, other: t, again: g }); }", 1),
    ("const o = LD['p18 chat draft'] || {}, m = o.mid || {}, b = o.back || {}, t = o.other || {}, g = o.again || {}, p = o.page || {}, w = o.wide || {};",
     "const o = LD['p18 chat draft'] || {}, m = o.mid || {}, b = o.back || {}, t = o.other || {}, g = o.again || {};", 1),
    # perch 19 (4): the unread count at 1440, the pop-up's Close instead of the chat page's Back
    ("    o.back = await CLK15(pg, '.top [data-go=\"profile\"]'); await WAITF(pg, HAS, null, 4000); await pg.waitForTimeout(300);",
     "    o.back = await CLK15(pg, touch ? '.top [data-go=\"profile\"]' : '#chat #chatClose'); await WAITF(pg, HAS, null, 4000); await pg.waitForTimeout(300);   /* perch 26b */", 1),
    # perch 21: the switch is gone
    ("  await OPEN19(pg, 'a1', 'wide'); await CLK15(pg, '#chat [data-askside=\"ask\"]'); o.on = await WAITF(pg, () => !!document.getElementById('askq'), null, 4000);",
     "  await OPEN19(pg, 'a1', 'wide'); o.on = await WAITF(pg, () => !!document.getElementById('askq'), null, 4000);", 1),
    ("    await EV15(pg, () => localStorage.setItem('perch-ask-side', 'ask'));\n", "", 1),
    ("  await EV15(pg, () => localStorage.setItem('perch-ask-side', 'ask'));\n", "", 2),
    ("  await EV15(pg, () => localStorage.setItem('perch-ask-side', 'ask')); await DESKOPEN16(pg, 'a1');", "  await DESKOPEN16(pg, 'a1');", 1),
    # the chat helpers: at a computer the chat opens from its button (a phone still taps the row)
    ("const CHATOPEN19 = async (pg) => { if ((await EV15(pg, () => !document.getElementById('chatlist') && !!document.querySelector('.chatrow'))) === true) await CLK15(pg, '.chatrow');\n",
     "const CHATOPEN19 = async (pg) => { if ((await EV15(pg, () => !document.getElementById('chatlist') && !!document.querySelector('.chatrow'))) === true) await CLK15(pg, '.chatrow');\n"
     "  else if ((await EV15(pg, () => !document.getElementById('chatlist') && !!document.getElementById('chatBtn'))) === true) await CLK15(pg, '#chatBtn');   /* perch 26b: the pop-up */\n", 1),
    ("    o.open = await OPEN19(pg, 'a1'); if (touch) await CLK15(pg, '.chatrow');\n", "    o.open = await OPEN19(pg, 'a1'); await CLK15(pg, touch ? '.chatrow' : '#chatBtn');   /* perch 26b */\n", 2),
    ("      else { await CLK15(pg, '#side [data-go=\"list\"]'); await WAITF(pg, (i) => !!document.querySelector('.ctable button[data-pid=\"' + i + '\"]'), id, 3000); await CLK15(pg, '.ctable button[data-pid=\"' + id + '\"]'); }\n",
     "      else { await CLK15(pg, '#side [data-go=\"list\"]'); await WAITF(pg, (i) => !!document.querySelector('.ctable button[data-pid=\"' + i + '\"]'), id, 3000); await CLK15(pg, '.ctable button[data-pid=\"' + id + '\"]');\n"
     "        await WAITF(pg, (i) => !!window.Perch && window.Perch.state.pid === i && !!document.getElementById('chatBtn'), id, 4000); await CLK15(pg, '#chatBtn'); }   /* perch 26b: the pop-up */\n", 1),
    ("rd.after.chat === 'hidden' &&", "rd.after.chat !== 'visible' &&", 1),
    ("rd.esc.chat === 'visible' &&", "rd.esc.chat !== 'hidden' &&", 1),
    ("await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#dinfo2 .status'); await pg.waitForSelector('#gal .ph');\n  Object.assign(k, await pg.evaluate(",
     "await DESKOPEN16(pg, 'a1'); await pg.waitForSelector('#dinfo2 .status'); await pg.waitForSelector('#gal .ph'); await pg.click('#chatBtn'); await pg.waitForSelector('#chat .chathead');   /* perch 26b */\n  Object.assign(k, await pg.evaluate(", 1),
    ("two.left === 340 && two.right === two.vw - 400 :", "two.left === 340 && two.right === two.vw :", 1),
    ("(desk ? 'at the foot of the page between the side menu and the chat' :", "(desk ? 'at the foot of the page from the side menu to the right edge (perch 26b: no docked chat)' :", 1),
]
# whole checks retired with the docked chat and the switch: (first line, last line), each found once
GATE_CUTS = [
    ("const CHAT26 = () => {", "'perch 21 (11, review): at 3440 and 2560 with the Team chat in the shared column (picked), the middle fills between the menu and the chat (gutters under 120px) and the photos add columns, never smaller than at 1440', o);\n}, { vp: WIDE });\n"),
    ("await RUN21('one right column, 3440', F21, [ASKF21, CHAT26], async (pg, o) => {", "'perch 21 (2): on a client page one right-hand column: the Ask | Team chat switch moves it both ways (kept on the device), and the chat still sends', o);\n}, { vp: WIDE });\n"),
    ("/* 7: the selection bar and the docked Team chat at 1600+ */", "the selection bar ends where the chat begins and none of its buttons is under the chat', r); }\n"),
]

# ============================================================================================ perch/index.html
h = load(src(T_HTML, 'index.html'))
assert "var PERCH_BUILD = 'perch 26 · Ask on an ultrawide · 2026-12-06';" in h and 'perch 26b' not in h
h = sub(h, "var PERCH_BUILD = 'perch 26 · Ask on an ultrawide · 2026-12-06';", "var PERCH_BUILD = 'perch 26b · the Team chat is a pop-up · 2026-12-06';")

# ---- CSS: the docked chat becomes the pop-up; the column rules that made room for it go
h = sub(h, "/* perch 18: the chat docks only from 1600px wide with a mouse */\n"
           "@media (min-width:1600px) and (hover:hover) and (pointer:fine){\n"
           "  body.has-chat{padding-right:400px}\n"
           "  #chat{position:fixed;top:0;right:0;bottom:0;width:400px;background:var(--page);border-left:1px solid var(--line);z-index:5}\n"
           "  #chat .chatlist{flex:1;overflow-y:auto;overscroll-behavior:contain}\n"
           "  #chat .chatfoot{position:static;margin:0}\n"
           "  body.has-chat .asktop{right:420px}   /* perch 26: the Ask button never over the docked Team chat */\n"
           "}\n",
        "/* perch 26b: at a computer the Team chat is a pop-up over the right of the page (Close, Esc or a click outside) */\n"
        "#chat{position:fixed;top:0;right:0;bottom:0;width:400px;max-width:100vw;background:var(--page);border-left:1px solid var(--line);z-index:18;box-shadow:-12px 0 32px rgba(20,35,52,.22)}\n"
        "#chat .chatlist{flex:1;overflow-y:auto;overscroll-behavior:contain}\n"
        "#chat .chatfoot{position:static;margin:0}\n"
        "#chat .chathead .staffonly{margin-left:auto}\n")
h = sub(h, ".dinfo{flex:none;max-height:54vh;overflow-y:auto;padding:14px 14px 6px;border-bottom:1px solid var(--line)}\n.dinfo .status{margin:0 0 14px}\n", "")
h = sub(h, " body.has-side.has-q .wrap{padding-bottom:calc(48px + var(--qh))} body.has-chat #qstrip{right:400px} }",
        " body.has-side.has-q .wrap{padding-bottom:calc(48px + var(--qh))} }")
h = sub(h, "  body.has-chat #selbar{right:400px}   /* perch 22: never over the docked Team chat */\n", "")
h = sub(h, "  /* the same fill when the Team chat holds the shared right-hand column (the Ask | Team chat switch is there): the middle\n"
           "     fills to the chat, and a client's photos add columns instead of growing (never smaller than at 1440) */\n"
           "  body.has-side.has-askcol .wrap{max-width:none;margin-left:0;margin-right:0;padding-left:40px;padding-right:40px}\n"
           "  body.has-side.has-ai #gal .grid,body.has-side.has-askcol #gal .grid{grid-template-columns:repeat(auto-fill,minmax(204px,1fr))}\n",
        "  /* a client's photos add columns instead of growing (never smaller than at 1440) */\n"
        "  body.has-side.has-ai #gal .grid{grid-template-columns:repeat(auto-fill,minmax(204px,1fr))}\n")
h = sub(h, ".aswitch{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--bg)}\n"
           ".aswitch button{flex:1;min-height:44px;border:0;background:transparent;color:var(--ink);font-weight:600;font-size:14px;display:inline-flex;align-items:center;justify-content:center;gap:6px}\n"
           ".aswitch button svg{width:18px;height:18px}\n"
           ".aswitch button[aria-pressed=\"true\"]{background:var(--navy);color:#fff}\n"
           "#chat .aswrap{flex:none;padding:10px 12px;border-bottom:1px solid var(--line);background:var(--card)}\n", "")

# ---- JS: no chat media query
h = sub(h, "/* perch 18 (Theo, 5 Dec): the Team chat docks on the right only on a screen 1600px wide or more with a mouse; on a\n"
           "   narrower computer it is its own page, as on a phone */\n"
           "var CHAT_MQ = window.matchMedia ? window.matchMedia('(min-width:1600px) and (hover:hover) and (pointer:fine)') : null;\n"
           "function chatDock(){ return !!(CHAT_MQ && CHAT_MQ.matches); }\n", "")
h = sub(h, "if(CHAT_MQ){ try{ CHAT_MQ.addEventListener('change', mqRerender); }catch(_c3){ try{ CHAT_MQ.addListener(mqRerender); }catch(_c4){} } }   /* perch 18 */\n", "")

# the status and the job details always above the photos
h = sub(h, "  /* perch 18: the bar (Back, the name, Call, Team chat) stays at the top; below 1600px the status and the job details\n"
           "     sit above the photos, as the chat is a page of its own there */\n",
        "  /* perch 18: the bar (Back, the name, Call, Team chat) stays at the top; the status and the job details sit above the\n"
        "     photos (perch 26b: at every width, the Team chat is a pop-up) */\n")
h = sub(h, "    (chatDock() && !askTakes() ? '' : '<div class=\"dinfo2\" id=\"dinfo2\">' + deskInfoHtml(p) + '</div>') +   /* perch 21: Ask has the column */\n",
        "    '<div class=\"dinfo2\" id=\"dinfo2\">' + deskInfoHtml(p) + '</div>' +\n")

# the chat box: a Close button in the pop-up
h = sub(h, "function chatBoxHtml(){\n  return '<div class=\"chathead\"><b>' + ICON.chat + 'Team chat</b><small class=\"staffonly\">Staff only</small></div>",
        "function chatBoxHtml(pop){\n  return '<div class=\"chathead\"><b>' + ICON.chat + 'Team chat</b><small class=\"staffonly\">Staff only</small>' +\n"
        "    (pop ? '<button type=\"button\" class=\"iconbtn\" id=\"chatClose\" aria-label=\"Close the Team chat\">' + ICON.x + '</button>' : '') + '</div>")
h = sub(h, "    var t = e.target.closest('[data-chatx],[data-ph],[data-ccopy],[data-crm],[data-cundo],.cmsg[data-mid]'); if(!t) return;\n",
        "    var t = e.target.closest('#chatClose,[data-chatx],[data-ph],[data-ccopy],[data-crm],[data-cundo],.cmsg[data-mid]'); if(!t) return;\n"
        "    if(t.id === 'chatClose') return chatClose(true);   /* perch 26b */\n")

# the pop-up itself
h = sub(h, "function chatWanted(){ return chatSpot() && !askTakes(); }   /* perch 21: one right-hand column, Ask or the Team chat */\n"
           "function paintChat(){\n"
           "  var want = chatWanted(), d = document.getElementById('chat');\n"
           "  document.body.classList.toggle('has-chat', want);\n"
           "  if(!want){ if(d) d.remove(); return; }\n"
           "  if(!d){ d = document.createElement('aside'); d.id = 'chat'; d.className = 'chatp'; d.setAttribute('aria-label', 'Job and team chat'); document.body.appendChild(d); wireChat(d);\n"
           "    d.addEventListener('click', function(e){ var s = e.target.closest('#dinfo [data-soon]'); if(s) toast(soonSay(s.dataset.soon)); }); }\n"
           "  if(d.dataset.pid !== String(S.pid)){ d.dataset.pid = String(S.pid); d.innerHTML = '<div class=\"dinfo\" id=\"dinfo\"></div>' + chatBoxHtml(); S.chatSig = ''; S.chatIds = null; CHATOPEN = ''; }\n"
           "  askChatSwitch(d);   /* perch 21 */\n"
           "  var inf = document.getElementById('dinfo'), cp = S.clients.find(function(x){ return x.id === S.pid; });\n"
           "  if(inf && cp){ var ih = deskInfoHtml(cp); if(inf.dataset.h !== ih){ inf.dataset.h = ih; inf.innerHTML = ih; } }\n"
           "  chatRepaint();\n"
           "}\n",
        "/* perch 26b (Theo: \"Team chat should just open a pop up\"): at a computer the Team chat is a pop-up on a client's page,\n"
        "   open only when asked for (its button, a photo sent to the chat, Messages); Close, Esc or a click outside shut it */\n"
        "var CHATPOP = false;\n"
        "function chatWanted(){ return CHATPOP && chatSpot(); }\n"
        "function paintChat(){\n"
        "  if(!chatSpot()) CHATPOP = false;\n"
        "  var want = chatWanted(), d = document.getElementById('chat'), cb = document.getElementById('chatBtn');\n"
        "  if(cb) cb.setAttribute('aria-expanded', String(want));\n"
        "  if(!want){ if(d) d.remove(); return; }\n"
        "  if(!d){ d = document.createElement('aside'); d.id = 'chat'; d.className = 'chatp'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Team chat'); document.body.appendChild(d); wireChat(d); }\n"
        "  if(d.dataset.pid !== String(S.pid)){ d.dataset.pid = String(S.pid); d.innerHTML = chatBoxHtml(true); S.chatSig = ''; S.chatIds = null; CHATOPEN = ''; }\n"
        "  chatRepaint();\n"
        "}\n"
        "function chatPop(){ CHATPOP = true; askClose(); paintChat(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); }\n"
        "function chatClose(back){ CHATPOP = false; if(!document.getElementById('chat')) return false; paintChat(); var b = back && document.getElementById('chatBtn'); if(b) b.focus(); return true; }\n"
        "document.addEventListener('click', function(e){ if(CHATPOP && document.body.contains(e.target) && !e.target.closest('#chat,#chatBtn') && !topLayer()) chatClose(); });\n")
h = sub(h, "  if(chatDock()){ if(askTakes()) askSideSet('chat'); return renderProfile(); }   /* perch 21: Team chat asked for: it takes the column */\n",
        "  if(isDesk()){ CHATPOP = true; askClose(); return renderProfile(); }   /* perch 26b: at a computer the chat is the pop-up */\n")
h = sub(h, "  if(chatDock()){ if(askTakes()){ askSideSet('chat'); askRelayout(); } chatRepaint(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); return; }\n",
        "  if(isDesk()) return chatPop();\n")
h = sub(h, "  /* perch 18: Jump back in's arrows; Team chat at a wide screen goes to the docked chat's box; the bar's Call shows\n",
        "  /* perch 18: Jump back in's arrows; Team chat at a computer opens or closes the pop-up (perch 26b); the bar's Call shows\n")
h = sub(h, "  if(t.id === 'chatBtn' && chatDock()){ if(askTakes()){ askSideSet('chat'); askRelayout(); } var cm = document.getElementById('chatmsg'); if(cm) cm.focus(); return; }\n",
        "  if(t.id === 'chatBtn' && isDesk()) return document.getElementById('chat') ? chatClose(true) : chatPop();\n")
h = sub(h, "    if(!top){ var am = askMode(); if((am === 'drawer' || am === 'sheet') && askClose()) e.preventDefault(); return; }   /* perch 21 */\n",
        "    if(!top){ var am = askMode(); if(chatClose(true) || ((am === 'drawer' || am === 'sheet') && askClose())) e.preventDefault(); return; }   /* perch 21, perch 26b */\n")
h = sub(h, "  if(e.key === 'Escape' && SEL.on && !topLayer() && !(ASK.shown && /^(drawer|sheet)$/.test(askMode() || '')) && !(e.target",
        "  if(e.key === 'Escape' && SEL.on && !topLayer() && !document.getElementById('chat') && !(ASK.shown && /^(drawer|sheet)$/.test(askMode() || '')) && !(e.target")

# ---- Ask: the column is Ask's alone; the switch goes
h = sub(h, "   never in Show a customer. An ultrawide, 2200px+ with a mouse (perch 26): a 440px column on every staff page, open\n"
           "   unless hidden, the middle giving up the width; Hide folds it to a slim Ask tab; on a client page the one right-hand\n"
           "   column switches between Ask (the default) and the Team chat (the last choice kept on this device). A normal\n"
           "   computer (below 2200px): the Ask button at the top opens it as a drawer over the page (Esc or the close button shut\n"
           "   it); the Team chat still docks from 1600px.",
        "   never in Show a customer. An ultrawide, 2200px+ with a mouse (perch 26): a 440px column on every staff page, open\n"
        "   unless hidden, the middle giving up the width; Hide folds it to a slim Ask tab (perch 26b: the column is Ask's alone,\n"
        "   the Team chat is a pop-up). A normal computer (below 2200px): the Ask button at the top opens it as a drawer over the\n"
        "   page (Esc or the close button shut it; opening the Team chat closes it).")
h = sub(h, "function askSideGet(){ try{ return localStorage.getItem('perch-ask-side') === 'chat' ? 'chat' : 'ask'; }catch(e){ return 'ask'; } }\n"
           "function askSideSet(s){ try{ localStorage.setItem('perch-ask-side', s === 'ask' ? 'ask' : 'chat'); }catch(e){} }\n"
           "/* where the Team chat docks (perch 18): a client's page at 1600px+ with a mouse */\n"
           "function chatSpot(){ return chatDock() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery'); }\n"
           "/* Ask has the right-hand column */\n"
           "function askTakes(){ return askOk() && askDock() && askOpenPref() && (!chatSpot() || askSideGet() === 'ask'); }\n",
        "/* where the Team chat pops up (perch 26b): a client's page at a computer */\n"
        "function chatSpot(){ return isDesk() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery'); }\n"
        "/* Ask has the right-hand column */\n"
        "function askTakes(){ return askOk() && askDock() && askOpenPref(); }\n")
h = sub(h, "  b.classList.toggle('has-askcol', ok && chatSpot() && !askTakes());   /* the Team chat holds the shared column */\n"
           "  var wantTab = ok && askDock() && !askOpenPref() && !chatSpot(), tab",
        "  var wantTab = ok && askDock() && !askOpenPref(), tab")
h = sub(h, "    tab.onclick = function(){ askOpenSet(true); askRelayout(); var q", "    tab.onclick = function(){ askOpenSet(true); askPaint(); var q")
h = sub(h, "/* the page around it changes too: on a client's page the status and the job details move between the middle and the\n"
           "   right-hand column (perch 18's mqRerender keeps a message being typed in the Team chat) */\n"
           "function askRelayout(){ askPaint(); if(chatSpot() && S.view !== 'chat') mqRerender(); askPaint(); }\n", "")
h = sub(h, "function askSwitchHtml(cur){ return '<div class=\"aswitch\" role=\"group\" aria-label=\"Right-hand column\"><button type=\"button\" data-askside=\"ask\" aria-pressed=\"' + (cur === 'ask') + '\">' + ICON.ask + 'Ask</button><button type=\"button\" data-askside=\"chat\" aria-pressed=\"' + (cur === 'chat') + '\">' + ICON.chat + 'Team chat</button></div>'; }\n", "")
h = sub(h, "'<button type=\"button\" class=\"abtn sq\" id=\"askClose\" aria-label=\"Close Ask\">' + ICON.x + '</button>') + '</div>' +\n"
           "    (mode === 'col' && chatSpot() ? askSwitchHtml('ask') : '');\n",
        "'<button type=\"button\" class=\"abtn sq\" id=\"askClose\" aria-label=\"Close Ask\">' + ICON.x + '</button>') + '</div>';\n")
h = sub(h, "    if(t.id === 'askHide'){ askOpenSet(false); askRelayout(); var tb", "    if(t.id === 'askHide'){ askOpenSet(false); askPaint(); var tb")
h = sub(h, "/* Ask in the menu (a phone, an iPad), on a client's top bar, and the Ask | Team chat switch */\n"
           "document.addEventListener('click', function(e){\n"
           "  var s = e.target.closest('[data-askside]');\n"
           "  if(s){ var w = s.getAttribute('data-askside'); askSideSet(w); if(w === 'ask') askOpenSet(true); askRelayout();\n"
           "    var f = document.getElementById(w === 'ask' ? 'askq' : 'chatmsg'); if(f) f.focus(); return; }\n"
           "  var t = e.target.closest('[data-askopen]');",
        "/* Ask in the menu (a phone, an iPad) and on a client's top bar */\n"
        "document.addEventListener('click', function(e){\n"
        "  var t = e.target.closest('[data-askopen]');")
h = sub(h, "function askChatSwitch(d){ var h = askOk() && askDock() ? askSwitchHtml('chat') : '', s = d.querySelector(':scope > .aswrap');\n"
           "  if(!h){ if(s) s.remove(); return; }\n"
           "  if(!s){ s = document.createElement('div'); s.className = 'aswrap'; d.insertBefore(s, d.firstChild); }\n"
           "  if(s.dataset.h !== h){ s.dataset.h = h; s.innerHTML = h; } }\n", "")
for gone in ('chatDock()', 'CHAT_MQ', 'has-chat', 'has-askcol', 'askSide', 'aswitch', 'askChatSwitch', 'askRelayout', 'askSwitchHtml', 'id="dinfo"', '#dinfo '):
    assert gone not in h, gone
save(T_HTML, h)
print('ok perch 26b html:', T_HTML)

# ============================================================================================ gate_perch1.mjs
g = load(src(T_GATE, 'gate_perch1.mjs'))
assert 'perch 26b' not in g
g = sub(g, "b0.build === 'perch 26 · Ask on an ultrawide · 2026-12-06'", "b0.build === 'perch 26b · the Team chat is a pop-up · 2026-12-06'")
for a, b, n in GATE_EDITS:
    g = sub(g, a, b, n)
for a, b in GATE_CUTS:
    assert g.count(a) == 1, a
    i = g.index(a)
    j = g.index(b, i) + len(b)
    assert j - i < 6000, (a, j - i)
    g = g[:i] + g[j:]
# perch 26's own checks (the switch at 3440, the docked chat at 1920) are retired with the docked chat
i0 = g.index("\n/* ==== perch 26 (6 Dec 2026): Ask open on an ultrawide, a button on a normal computer ==== */")
i1 = g.index("\nok(errs.length === 0, 'no page errors'")
assert g.count("/* ==== perch 26 (6 Dec 2026)") == 1 and i0 < i1
g = g[:i0] + G26B + g[i1:]
save(T_GATE, g)
print('ok perch 26b gate:', T_GATE)

# ============================================================================================ the build log
d = load(src(T_LOG, 'cardinal_build_log.md'))
assert d.endswith("Script: patch_perch26.py.\n") and '· perch 26b ·' not in d
d += ("- 2026-12-06 · perch 26b · the Team chat is a pop-up on a computer (branch claude/perch-26, not published). "
      "Theo, verbatim, after seeing perch 26: \"Team chat should just open a pop up ?\". Removal first (Theo's rule: the simplest change). "
      "(1) At a computer (1100px+ with a mouse, every width) the Team chat no longer docks as a right-hand column: perch 18's CHAT_MQ / chatDock() "
      "(1600px), body.has-chat and its padding, the qstrip and selbar 400px offsets, perch 26's 420px Ask-button offset and the docked box's "
      "job details (#dinfo) are gone; the status and the job details always sit above the photos (#dinfo2). The chat's existing button opens the "
      "existing chat box as a pop-up over the right of the page (the panel the dock used, 400px, now over the page, with a Close button); Close, "
      "Esc or a click outside shut it, and the focus goes back to the button. A photo sent to the chat and Messages open it the same way. "
      "(2) On an ultrawide (2200px+ with a mouse) Ask alone owns the right-hand column: the Ask | Team chat switch is gone (askSideGet/askSideSet, "
      "askSwitchHtml, askChatSwitch, askRelayout, has-askcol and its fill rules, the switch's CSS and click). (3) 1600-2199px: opening the chat "
      "closes the Ask drawer, and opening Ask closes the chat (the click outside), so they are never open together. Phones and tablets unchanged. "
      "The draft (draftSet on every key), the unread count (read only while the pop-up is open) and the focus keep working. Gate: the docked-chat "
      "checks are retired or moved (the job details and Show a customer read #dinfo2; the checks that need the chat open the pop-up first; perch 21's "
      "Team chat side and one-right-column checks and perch 22's select-beside-the-chat check go with the switch and the dock; perch 26's own checks "
      "are replaced); six new checks at 3440x1440 and 1920x1080, each failing on 97a4b20. Script: patch_perch26b.py.\n")
save(T_LOG, d)
print('ok perch 26b log:', T_LOG)
