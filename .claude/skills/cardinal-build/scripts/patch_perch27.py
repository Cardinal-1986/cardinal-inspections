# patch_perch27.py - perch 27: the client's circle shows their salesperson (6 Dec 2026).
#
# Theo, 6 Dec, with a phone screenshot of the Clients list (circles reading the CLIENT's initials), verbatim:
#   "Make these sales person initials or their photo"
# The salesperson is checklist.lead.assigned[0] (an email), the same as the CRM's SQL project_assigned_rep(checklist).
# One helper, repAv(p): the rep's photo from team_profiles (only a data:image/ source) as a round img filling the circle,
# else the rep's initials from staffName(email); no rep: a dash. The circle says "Salesperson: <name>" (or
# "No salesperson"). Used by the client card (cardHtml: Clients on a phone, Today) and the computer's Clients table.
# Recents rows, the menu's 'who' and chat rows keep their own circles. loadStaff also reads 'photo' into STAFFPIC, kept
# on this device like STAFF (a new photo redraws); the list kept on this device keeps lead.assigned[0].
# Theo's rule: the simplest change; reuse what is there.
#
# Usage: python -X utf8 -I patch_perch27.py [base_dir]
#   base_dir holds index.html, gate_perch1.mjs and cardinal_build_log.md as they were at perch 26b (5752204); without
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
    tmp = p + '.tmp27'
    with open(tmp, 'wb') as f:
        f.write(s.encode('utf-8'))
    os.replace(tmp, p)


def sub(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (c, n, a[:140])
    assert U not in b and CR not in b, b[:120]
    return s.replace(a, b)


OLD_LABEL = "perch 26b · the Team chat is a pop-up · 2026-12-06"
NEW_LABEL = "perch 27 · the client's circle shows their salesperson · 2026-12-06"

# ============================================================================================ the app
h = load(src(T_HTML, 'index.html'))

h = sub(h, "var PERCH_BUILD = '" + OLD_LABEL + "';", 'var PERCH_BUILD = "' + NEW_LABEL + '";')

h = sub(h, ".av{flex:none;width:44px;height:44px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font:700 14px var(--body);color:var(--slate)}\n",
        ".av{flex:none;width:44px;height:44px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font:700 14px var(--body);color:var(--slate)}\n"
        "/* perch 27: a salesperson's photo fills the circle */\n"
        ".av img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}\n")

h = sub(h, "function staffName(em){ var k = String(em || '').trim().toLowerCase(); if(!k) return ''; if(STAFF[k]) return String(STAFF[k]); var w = k.split('@')[0]; return w.charAt(0).toUpperCase() + w.slice(1); }\n",
        "function staffName(em){ var k = String(em || '').trim().toLowerCase(); if(!k) return ''; if(STAFF[k]) return String(STAFF[k]); var w = k.split('@')[0]; return w.charAt(0).toUpperCase() + w.slice(1); }\n"
        "/* perch 27 (Theo, 6 Dec: \"Make these sales person initials or their photo\"): a client's circle shows the salesperson,\n"
        "   checklist.lead.assigned[0] (as the CRM's project_assigned_rep): their photo from the team list (STAFFPIC, kept on\n"
        "   this device like STAFF; only a data:image/ source), else their initials; no salesperson: a dash */\n"
        "var STAFFPIC = (function(){ try{ var o = JSON.parse(localStorage.getItem('perch.staffpic') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }catch(e){ return {}; } })();\n"
        "function repOf(p){ var a = (ck(p).lead || {}).assigned; return Array.isArray(a) && a[0] ? String(a[0]).trim().toLowerCase() : ''; }\n"
        "function repAv(p){ var em = repOf(p), n = staffName(em), pic = String(STAFFPIC[em] || ''), lab = n ? 'Salesperson: ' + n : 'No salesperson';\n"
        "  return '<span class=\"av\" role=\"img\" aria-label=\"' + esc(lab) + '\" title=\"' + esc(lab) + '\">' + (!n ? '—' : pic.indexOf('data:image/') === 0 ? '<img src=\"' + esc(pic) + '\" alt=\"\">' : esc(initials(n))) + '</span>'; }\n")

h = sub(h, "    var r = await withTimeout(sb.from('team_profiles').select('email,name').limit(300), Math.min(4000, loadMs()));\n"
           "    if(!r || r.error || !Array.isArray(r.data)) return false;\n"
           "    var o = {}; r.data.forEach(function(x){ var e = x ? String(x.email || '').trim().toLowerCase() : '', n = x ? String(x.name || '').trim() : ''; if(e && n) o[e] = n; });\n"
           "    if(!Object.keys(o).length) return false;\n"
           "    var changed = staffSig(o) !== staffSig(STAFF);\n"
           "    STAFF = o; try{ localStorage.setItem('perch.staff', JSON.stringify(o)); }catch(e){}\n",
        "    var r = await withTimeout(sb.from('team_profiles').select('email,name,photo').limit(300), Math.min(4000, loadMs()));\n"
        "    if(!r || r.error || !Array.isArray(r.data)) return false;\n"
        "    var o = {}, ph = {}; r.data.forEach(function(x){ var e = x ? String(x.email || '').trim().toLowerCase() : '', n = x ? String(x.name || '').trim() : '', f = x ? String(x.photo || '') : ''; if(e && n) o[e] = n; if(e && f.indexOf('data:image/') === 0) ph[e] = f; });\n"
        "    if(!Object.keys(o).length) return false;\n"
        "    var changed = staffSig(o) !== staffSig(STAFF) || staffSig(ph) !== staffSig(STAFFPIC);   /* perch 27: a new photo redraws */\n"
        "    STAFF = o; try{ localStorage.setItem('perch.staff', JSON.stringify(o)); }catch(e){}\n"
        "    STAFFPIC = ph; try{ localStorage.setItem('perch.staffpic', JSON.stringify(ph)); }catch(e){}\n")

h = sub(h, "if(hh) hh.textContent = greet() + (fn ? ', ' + fn : ''); homePhotosPaint(); }\n",
        "if(hh) hh.textContent = greet() + (fn ? ', ' + fn : ''); homePhotosPaint(); todayPaint(); }   /* perch 27: Today's cards */\n")

h = sub(h, "    '<span class=\"av\" aria-hidden=\"true\">' + esc(initials(p.name)) + '</span>' +\n    '<span class=\"mid\">",
        "    repAv(p) +   /* perch 27 */\n    '<span class=\"mid\">")

h = sub(h, "<button class=\"tname\" data-pid=\"' + esc(p.id) + '\"><span class=\"av\" aria-hidden=\"true\">' + esc(initials(p.name)) + '</span><span>' + esc(p.name || 'No name')",
        "<button class=\"tname\" data-pid=\"' + esc(p.id) + '\">' + repAv(p) + '<span>' + esc(p.name || 'No name')")

h = sub(h, "      if(Array.isArray(c.insp_photos) && c.insp_photos.length) o.insp_photos = [1];\n",
        "      if(Array.isArray(c.insp_photos) && c.insp_photos.length) o.insp_photos = [1];\n"
        "      var rp = repOf(p); if(rp) o.lead = { assigned: [rp] };   /* perch 27: the salesperson's circle */\n")

save(T_HTML, h)

# ============================================================================================ the gate
g = load(src(T_GATE, 'gate_perch1.mjs'))
g = sub(g, "b0.build === '" + OLD_LABEL + "'", 'b0.build === "' + NEW_LABEL + '"')

g = sub(g, "  if (window.__projAdd) window.__projAdd.forEach(p => projects.push(Object.assign({ phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(8) }, p)));   /* perch 16 */\n",
        "  if (window.__projAdd) window.__projAdd.forEach(p => projects.push(Object.assign({ phone: '', stage: 'Lead', checklist: '{}', updated_at: iso(8) }, p)));   /* perch 16 */\n"
        "  /* perch 27: each client's salesperson (checklist.lead.assigned[0]); d4 has none */\n"
        "  if (window.__rep27) Object.entries({ a1: 'rep@cardinal.test', b2: 'crew@cardinal.test', c3: 'nobody27@cardinal.test', e5: 'q27@cardinal.test', f6: 'bad27@cardinal.test' }).forEach(([id, em]) => { const p = projects.find(x => x.id === id); let c = {}; try { c = JSON.parse(p.checklist || '{}') || {}; } catch (e) {} c.lead = { assigned: [em] }; p.checklist = JSON.stringify(c); });\n")

g = sub(g, "        if (name === 'projects' && window.__fewClients) rows = rows.slice(0, window.__fewClients);\n",
        "        /* perch 27: the team list with photos (made-up names): one photo, one without, one not an image, one carrying a quote */\n"
        "        if (name === 'team_profiles' && window.__rep27) { const GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; rows = [{ email: 'rep@cardinal.test', name: 'Robin Sample', photo: GIF }, { email: 'crew@cardinal.test', name: 'Casey Testcrew', photo: null }, { email: 'bad27@cardinal.test', name: 'Bad Sample', photo: 'javascript:alert(1)' }, { email: 'q27@cardinal.test', name: 'Quinn Sample', photo: GIF + '\" onerror=\"window.__xss27=1' }]; }\n"
        "        if (name === 'projects' && window.__fewClients) rows = rows.slice(0, window.__fewClients);\n")

G27 = """
/* ==== perch 27 (6 Dec 2026): the client's circle shows their salesperson (Theo: "Make these sales person initials or their photo") ==== */
const SHOT27 = async (pg, nm) => { if (process.env.PERCH_SHOTS) await pg.screenshot({ path: path.join(process.env.PERCH_SHOTS, nm) }).catch(() => {}); };
const AV27 = (sel) => { const r = {}; document.querySelectorAll(sel).forEach(av => { const h = av.closest('[data-card],tr[data-pid]'), id = h ? (h.getAttribute('data-card') || h.getAttribute('data-pid')) : '?', im = av.querySelector('img'), a = av.getBoundingClientRect(), b = im ? im.getBoundingClientRect() : null;
  r[id] = { img: !!im, src: im ? (im.getAttribute('src') || '').slice(0, 24) : '', alt: im ? im.getAttribute('alt') : null, onerr: !!im && im.hasAttribute('onerror'), fit: im ? getComputedStyle(im).objectFit : '', fill: !!b && a.width > 20 && Math.abs(b.width - a.width) < 1.5 && Math.abs(b.height - a.height) < 1.5,
    txt: av.textContent.trim(), label: av.getAttribute('aria-label') || '', title: av.getAttribute('title') || '' }; }); r.__xss = !!window.__xss27; return r; };
const CHK27 = (r, where) => { const a = r.a1 || {}, b = r.b2 || {}, c = r.c3 || {}, d = r.d4 || {}, e = r.e5 || {}, f = r.f6 || {};
  ok(a.img && a.src.indexOf('data:image/gif') === 0 && a.alt === '' && a.fit === 'cover' && a.fill && a.txt === '' && a.label === 'Salesperson: Robin Sample' && a.title === a.label,
    'perch 27: ' + where + ' a client whose salesperson has a photo in the team list shows that photo, filling the circle ("Salesperson: Robin Sample")', a);
  ok(!b.img && b.txt === 'CT' && b.label === 'Salesperson: Casey Testcrew' && !c.img && c.txt === 'NO' && c.label === 'Salesperson: Nobody27' && !f.img && f.txt === 'BS' && f.label === 'Salesperson: Bad Sample',
    'perch 27: ' + where + ' a salesperson with no photo shows their initials, not the client\\'s (CT, not TB); one not in the team list, the email\\'s first part (NO); a photo that is not a data:image is ignored (BS)', { b2: b, c3: c, f6: f });
  ok(!d.img && d.txt === '—' && d.label === 'No salesperson' && e.img && !e.onerr && !r.__xss && e.label === 'Salesperson: Quinn Sample',
    'perch 27: ' + where + ' a client with no salesperson shows a dash ("No salesperson"), never the client\\'s initials; a photo carrying a quote stays inside its src', { d4: d, e5: e, xss: r.__xss }); };
await RUN21('perch 27 390', { __rep27: 1 }, [], async (pg, o) => {
  await pg.goto(P19); await READY19(pg); await NAV19(pg, 'list'); await WAITF(pg, () => !!document.querySelector('[data-card="a1"]'), null, 5000);
  await WAITF(pg, () => !!document.querySelector('[data-card="a1"] > .av img'), null, 4000); await pg.waitForTimeout(250);
  o.av = await EV15(pg, AV27, '[data-card] > .av'); await SHOT27(pg, 'p27-390-clients.png');
  o.kept = await EV15(pg, () => { let k = ''; try { k = localStorage.getItem('perch.last.rep@cardinal.test') || ''; } catch (e) {} let s = {}; try { s = JSON.parse(localStorage.getItem('perch.staffpic') || '{}'); } catch (e) {} return { lead: /assigned[^,]{0,12}rep@cardinal[.]test/.test(k), pic: Object.keys(s).join('|') }; });
}, PHONE19);
CHK27((LD['perch 27 390'] || {}).av || {}, 'on a phone (390), the Clients list:');
{ const k = (LD['perch 27 390'] || {}).kept || {};
  ok(k.lead && k.pic === 'rep@cardinal.test|q27@cardinal.test', 'perch 27: the photos are kept on this device beside the names (only data:image ones), and the client list kept on this device keeps each salesperson', k); }
await RUN21('perch 27 1920', { __rep27: 1 }, [], async (pg, o) => {
  await pg.goto(P19 + '?wide'); await READY19(pg); await NAV19(pg, 'list'); await WAITF(pg, () => !!document.querySelector('.ctable tr[data-pid="a1"]'), null, 5000);
  await WAITF(pg, () => !!document.querySelector('.ctable tr[data-pid="a1"] .av img'), null, 4000); await pg.waitForTimeout(250);
  o.av = await EV15(pg, AV27, '.ctable tr[data-pid] .tname .av'); await SHOT27(pg, 'p27-1920-clients.png');
}, { vp: { width: 1920, height: 1080 } });
CHK27((LD['perch 27 1920'] || {}).av || {}, 'at a computer (1920), the Clients table:');
"""
g = sub(g, "\nok(errs.length === 0, 'no page errors'", G27 + "\nok(errs.length === 0, 'no page errors'")
save(T_GATE, g)

# ============================================================================================ the build log
L = load(src(T_LOG, 'cardinal_build_log.md'))
assert L.endswith('\n'), 'log must end with a newline'
L += ("- 2026-12-06 · perch 27 · the client's circle shows their salesperson (branch claude/perch-27, not published). Theo, verbatim, with a phone "
      "screenshot of the Clients list whose circles read the client's own initials: \"Make these sales person initials or their photo\". One helper, "
      "repAv(p): the salesperson is checklist.lead.assigned[0] (the CRM's project_assigned_rep); the circle shows their photo from team_profiles "
      "(only a data:image/ source, a round img filling the circle, alt empty, object-fit cover), else their initials from staffName (the team "
      "name, or the email's first part), else a dash; it carries \"Salesperson: <name>\" or \"No salesperson\" as its label and hover title. "
      "Used by the client card (cardHtml: Clients on a phone or tablet, Today) and the computer's Clients table; Recents rows, the menu's "
      "person and chat rows are unchanged. loadStaff reads email,name,photo; the photos are kept on this device as perch.staffpic beside "
      "perch.staff and are part of the change test, so a new photo redraws (and Today's cards now redraw with the names). The client list "
      "kept on this device keeps lead.assigned[0]. Staff screens only: Show a customer never draws these cards. Gate: seven new checks at "
      "390x844 and 1920x1080 with a made-up team list (a photo, none, a non-image source, a quoted source), each failing on 5752204. "
      "Script: patch_perch27.py.\n")
save(T_LOG, L)
print('perch 27 applied')
