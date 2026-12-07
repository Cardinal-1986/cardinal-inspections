"""perch 27d, on top of perch 27c (f396aae): (1) Theo 6 Dec "It should still have who took the photos even if they
aren't here": the CompanyCam grid gets the same who-took-it circle from CompanyCam's photographer name (their team
photo when the name matches someone on the team list, else initials - people no longer on the team keep their initials);
(2) Theo "Yes" to making Text work now: Text opens the phone's Messages with the client's number when there is one;
(3) the 27c verifier's minors: team photos only jpeg/png/webp (no SVG blob on Perch's origin), and the base64 check
before decoding. Exact-match edits. Usage: python patch_perch27d.py [base_dir]"""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
P = os.path.join(base, 'perch', 'index.html')
G = os.path.join(base, '.claude', 'skills', 'cardinal-build', 'scripts', 'gate_perch1.mjs')

def sub(s, old, new, n=1):
    c = s.count(old)
    assert c == n, (old[:90], c)
    return s.replace(old, new)

s = open(P, encoding='utf8', newline='').read()
# (3) safe image types, check before decode
s = sub(s, "function picUrl(em){ var d = String(STAFFPIC[em] || ''), c = PICURL[em]; if(d.indexOf('data:image/') !== 0) return ''; if(c && c.d === d) return c.u;\n  try{ var i = d.indexOf(';base64,'), b = atob(d.slice(i + 8)), a = new Uint8Array(b.length); if(i < 0) return ''; for",
       "function picUrl(em){ var d = String(STAFFPIC[em] || ''), c = PICURL[em]; if(!/^data:image\\/(jpeg|png|webp|gif);base64,/.test(d)) return ''; if(c && c.d === d) return c.u;\n  try{ var i = d.indexOf(';base64,'), b = atob(d.slice(i + 8)), a = new Uint8Array(b.length); for")
# (1) a CompanyCam photographer's circle
s = sub(s, "/* says whether the names changed; never throws */",
"""/* perch 27d (Theo 6 Dec: "It should still have who took the photos even if they aren't here"): a CompanyCam photo's
   circle comes from CompanyCam's photographer name - their team photo when that name is on the team list, else the
   name's initials, so people no longer on the team still show */
function ccAv(x){ var n = String(x.by || '').trim(); if(!n) return ''; var em = Object.keys(STAFF).filter(function(k){ return String(STAFF[k]).toLowerCase() === n.toLowerCase(); })[0], pic = em ? picUrl(em) : '';
  return '<span class="tby" aria-hidden="true">' + (pic ? '<img src="' + esc(pic) + '" alt="">' : esc(initials(n))) + '</span>'; }
/* says whether the names changed; never throws */""")
s = sub(s, """'<button type="button" class="ph" data-ccph="' + esc(x.id) + '" aria-label="' + esc('CompanyCam photo' + (x.at ? ', ' + fmtTime(x.at) : '')) + '"><img src="' + esc(x._thumb) + '" data-full="' + esc(x._src) + '" onerror="ccImgErr(this)" alt="" loading="lazy"><em>CompanyCam</em></button>'""",
       """'<button type="button" class="ph" data-ccph="' + esc(x.id) + '" aria-label="' + esc('CompanyCam photo' + (x.by ? ', taken by ' + x.by : '') + (x.at ? ', ' + fmtTime(x.at) : '')) + '"><img src="' + esc(x._thumb) + '" data-full="' + esc(x._src) + '" onerror="ccImgErr(this)" alt="" loading="lazy">' + ccAv(x) + '<em>CompanyCam</em></button>'""")
# (2) Text works now
s = sub(s, """      (pv() ? '<button class="act4 solid soon" data-soon="Texting from the company number" aria-disabled="true"><span class="o">' + ICON.text + '</span>Text</button>' +
      '<button class="act4 soon" data-soon="Sending to the homeowner" aria-disabled="true"><span class="o">' + ICON.send + '</span>Send</button>' : '') +""",
"""      /* perch 27d (Theo 6 Dec, "Yes"): Text opens the phone's own Messages with the client's number; texting from the
         company number, with replies in the job's chat, is a later build */
      (smsHref(p) ? '<a class="act4 solid" id="textBtn" href="' + esc(smsHref(p)) + '"><span class="o">' + ICON.text + '</span><span class="lbl">Text</span></a>' : '') +
      (pv() ? '<button class="act4 soon" data-soon="Sending to the homeowner" aria-disabled="true"><span class="o">' + ICON.send + '</span>Send</button>' : '') +""")
s = sub(s, """      (pv() ? '<button class="dbtn soon" data-soon="Texting from the company number" aria-disabled="true">' + ICON.text + 'Text</button>' +
      '<button class="dbtn soon" data-soon="Sending to the homeowner" aria-disabled="true">' + ICON.send + 'Send</button>' : '') +""",
"""      (smsHref(p) ? '<a class="dbtn" id="dtextBtn" href="' + esc(smsHref(p)) + '">' + ICON.text + 'Text</a>' : '') +   /* perch 27d */
      (pv() ? '<button class="dbtn soon" data-soon="Sending to the homeowner" aria-disabled="true">' + ICON.send + 'Send</button>' : '') +""")
s = sub(s, "function tile(ph){", "function smsHref(p){ var d = String(p && p.phone || '').replace(/[^0-9]/g, ''); if(d.length === 11 && d.charAt(0) === '1') d = d.slice(1); return d.length === 10 ? 'sms:+1' + d : ''; }\nfunction tile(ph){")
s = sub(s, "perch 27c · who took it, a circle on every photo · 2026-12-06", "perch 27d · who took it on every photo; Text works · 2026-12-06")
open(P, 'w', encoding='utf8', newline='').write(s)

g = open(G, encoding='utf8', newline='').read()
g = sub(g, "perch 27c · who took it, a circle on every photo · 2026-12-06", "perch 27d · who took it on every photo; Text works · 2026-12-06")
g = sub(g, "await SAY('.acts .soon >> nth=0', 'text'); await SAY('.acts .soon >> nth=1', 'send');", "await SAY('.acts .soon >> nth=0', 'send');")
g = sub(g, "await SAY('.dacts .soon >> nth=0', 'dtext'); await SAY('.dacts .soon >> nth=1', 'dsend');", "await SAY('.dacts .soon >> nth=0', 'dsend');")
g = sub(g, "text: 'Coming soon: texting from the company number.', send:", "send:")
g = sub(g, "const WD = { dtext: 'Coming soon: texting from the company number.', dsend:", "const WD = { dsend:")
g = sub(g, "=== 'Call|Directions', 'under the name: Call and Directions (perch 19 (6): Text and Send, not built yet, only for Theo and Joan)'", "=== 'Call|Text|Directions', 'under the name: Call, Text and Directions (perch 27d: Text opens Messages; Send, not built yet, only for Theo and Joan)'")
g = sub(g, "K1.acts === 'Call: rgb(25, 45, 67)|Directions: rgb(255, 255, 255)'", "K1.acts === 'Call: rgb(25, 45, 67)|Text: rgb(25, 45, 67)|Directions: rgb(255, 255, 255)'")
g = sub(g, "o.clientSoon === 'Text|Send|Report|Estimate'", "o.clientSoon === 'Send|Report|Estimate'")
g = sub(g, "(Checklists on Home, Checklists and Showcase in the menu, Text, Send, Report and Estimate on a client)", "(Checklists on Home, Checklists and Showcase in the menu, Send, Report and Estimate on a client; Text works since perch 27d)")
g = sub(g, "\nok(errs.length === 0, 'no page errors'", """

/* ==== perch 27d (6 Dec 2026): CompanyCam photos show who took them; Text works; only jpeg/png/webp team photos ==== */
{ const o = {}; await RUN21('perch 27d', {}, [], async (pg, q) => {
    await pg.goto(P19); await READY19(pg);
    q.r = await EV15(pg, () => { const out = {};
      try { out.sms = [smsHref({ phone: '(937) 555-0100' }), smsHref({ phone: '1-937-555-0100' }), smsHref({ phone: '555' }), smsHref({ phone: '' })].join('|'); } catch (e) { out.sms = 'ERR ' + e; }
      try { const k = Object.keys(STAFF)[0] || ''; const nm = k ? STAFF[k] : '';
        out.ccStaff = k ? ccAv({ by: nm }) : 'no-staff'; out.ccGone = ccAv({ by: 'Former Person' }); out.ccNone = ccAv({ by: '' }); out.ccXss = ccAv({ by: '<img src=x onerror=alert(1)>' }); } catch (e) { out.cc = 'ERR ' + e; }
      try { STAFFPIC['svg@cardinal.test'] = 'data:image/svg+xml;base64,PHN2Zy8+'; out.svg = picUrl('svg@cardinal.test'); delete STAFFPIC['svg@cardinal.test']; } catch (e) { out.svg = 'ERR ' + e; }
      return out; });
  }, PHONE19);
  const r = (LD['perch 27d'] || {}).r || {};
  ok(r.sms === 'sms:+19375550100|sms:+19375550100||', 'perch 27d: Text opens Messages with the client\\'s number (10 or 11 digits); a short or missing number gives no Text button', r.sms);
  ok(/class="tby"/.test(r.ccGone || '') && />FP</.test(r.ccGone || '') && r.ccNone === '' && !/<img src=x/.test(r.ccXss || '') && (r.ccStaff === 'no-staff' || /class="tby"/.test(r.ccStaff || '')),'perch 27d: a CompanyCam photo shows who took it - someone no longer on the team keeps their initials (FP); no name, no circle; the name is escaped', { gone: r.ccGone, none: r.ccNone, xss: r.ccXss, staff: r.ccStaff });
  ok(r.svg === '', 'perch 27d: a team photo that is an SVG is not turned into a link on Perch\\'s own address (only jpeg, png, webp)', r.svg);
}

ok(errs.length === 0, 'no page errors'""")
open(G, 'w', encoding='utf8', newline='').write(g)
print('perch 27d patched')
