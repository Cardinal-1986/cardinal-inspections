import io, os

# perch 10a: Theo's iPhone, 5 Dec 2026 - "Menu opens too wide and there shouldn't be a list of clients on the
# menu bar", with Home sitting shifted left and right. Measured from his screenshots, every frame is the page at
# 1.10x zoom = 16 / 14.5: the sign-in boxes were 14.5px, and iOS zooms the page in when a control under 16px gets
# focus and leaves it zoomed. The drawer's stage picker was a second one (its font shorthand was invalid, so it fell
# back to the browser's small default). Run from the repo root, on the perch 10 files:
#   python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch10a.py
ROOT = os.getcwd()
def load(p): return io.open(os.path.join(ROOT, p), encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s):
    full = os.path.join(ROOT, p); tmp = full + '.tmp10a'
    assert '\r' not in s, p
    with io.open(tmp, 'w', encoding='utf-8', newline='') as f: f.write(s)
    os.replace(tmp, full)
def sub(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:90]); return s.replace(a, b)

# ---- perch/index.html ------------------------------------------------------------------------------------
P = 'perch/index.html'
s = load(P); s0 = s
assert 'perch 10a' not in s, 'already patched - restore the perch 10 files first'
s = sub(s, "button,input,textarea{font:inherit;color:inherit}\n",
  "button,input,textarea{font:inherit;color:inherit}\n"
  "/* perch 10a (Theo's iPhone, 5 Dec): iOS zooms the page in when a form control under 16px is tapped and leaves it\n"
  "   zoomed, so every screen after it was too big and slid sideways. Every control is 16px; double-tap zoom is off\n"
  "   (pinch zoom still works); html and body clip sideways overflow, so nothing in the page can slide it sideways\n"
  "   (clip, not hidden, so sticky still works). */\n"
  "input,select,textarea{font-size:16px}\n"
  "html,body{overflow-x:clip}\n"
  "/* touch-action on everything: WebKit starts it afresh inside each scroller (the card reel, the chips, the menu, the sheets) */\n"
  "*{touch-action:manipulation}\n")
# a long one-word name made the client page wider than the phone; titles wrap instead
s = sub(s, "h1{font:800 26px/1.15 var(--head);margin:0;letter-spacing:-.01em}", "h1{font:800 26px/1.15 var(--head);margin:0;letter-spacing:-.01em;overflow-wrap:anywhere}")
s = sub(s, ".pick h3{font:800 19px var(--head);margin:0 0 4px}", ".pick h3{font:800 19px var(--head);margin:0 0 4px;overflow-wrap:anywhere}")
# ...and so do the address, the crew name in Updates and Recents, and the Job details values (that sheet scrolled
# sideways inside itself: its value column was `1fr`, which never shrinks below its longest word)
s = sub(s, ".addr{display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-4px 0 0 32px;color:var(--ink);font-weight:500;font-size:14.5px;text-decoration:none}\n",
  "/* perch 10a: a long address, crew name or detail with no spaces wraps inside its box instead of running off the screen */\n"
  ".addr{display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-4px 0 0 32px;color:var(--ink);font-weight:500;font-size:14.5px;text-decoration:none;overflow-wrap:anywhere}\n")
s = sub(s, ".rec .l1 b{display:block;font-weight:700;font-size:15px}", ".rec .l1 b{display:block;font-weight:700;font-size:15px;overflow-wrap:anywhere}")
s = sub(s, ".pick dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:8px 14px;font-size:15px}", ".pick dl{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 14px;font-size:15px}")
s = sub(s, ".pick dd{margin:0;font-weight:600}", ".pick dd{margin:0;font-weight:600;overflow-wrap:anywhere}")
# the Home card reel: its snap point was the screen edge, so on load the first card jumped 16px left of the heading
s = sub(s, ".reel{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:2px 16px 8px;scrollbar-width:none}\n",
  "/* perch 10a: the snap point is 16px in, where the cards start, so on load the first card lines up with the heading\n"
  "   (it snapped to the screen edge, 16px left of everything else on Home) */\n"
  ".reel{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:2px 16px 8px;scrollbar-width:none;scroll-padding:0 16px}\n")
s = sub(s, "  body.has-side .reel{margin:0;padding:2px 0 8px;overflow-x:auto}", "  body.has-side .reel{margin:0;padding:2px 0 8px;overflow-x:auto;scroll-padding:0}")
# the phone menu: at most 300px (plus the left safe area) and never more than 78% of the screen, so a strip of the
# page shows to tap and close it. The first rule's width was dead (the second rule always won); it goes.
s = sub(s, "left:0;width:min(82vw,330px);background:var(--page);z-index:15;", "left:0;background:var(--page);z-index:15;")
s = sub(s, ".drawer{overflow-y:auto;overscroll-behavior:contain;width:min(88vw,360px)}",
  ".drawer{overflow-y:auto;overscroll-behavior:contain;width:min(78vw,calc(300px + env(safe-area-inset-left,0px)));padding-left:env(safe-area-inset-left,0px)}")
# `font:600 13.5px inherit` is not valid CSS (inherit cannot sit inside the shorthand), so the whole declaration was dropped
s = sub(s, "color:inherit;font:600 13.5px inherit;padding:0 10px;max-width:132px}", "color:inherit;font:600 16px var(--body);padding:0 10px;max-width:132px}")
# no client list in the phone or iPad menu - and not in the iPad's side panel either (a touch iPad held sideways is
# wider than 1100px, so it gets the side panel). The list stays only on a computer: a wide screen with a mouse.
s = sub(s, "/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk. */\n",
  "/* perch 9: one menu, two homes - the slide-out drawer on a phone, a fixed side panel at a desk.\n"
  "   perch 10a (Theo, 5 Dec: \"there shouldn't be a list of clients on the menu bar\"): the client list, its chips and\n"
  "   its stage picker are a computer's side panel only (listInMenu); on a phone or an iPad the menu is the menu itself. */\n")
s = sub(s, "    '<div class=\"lab\">Clients</div><div id=\"dclients\">' + drawerClientsBlock() + '</div>' +\n",
  "    (listInMenu() ? '<div class=\"lab\">Clients</div><div id=\"dclients\">' + drawerClientsBlock() + '</div>' : '') +\n")
s = sub(s, "function isDesk(){ return !!(DESK_MQ && DESK_MQ.matches); }\n",
  "function isDesk(){ return !!(DESK_MQ && DESK_MQ.matches); }\n"
  "/* perch 10a: a computer is a wide screen with a mouse. A touch iPad held sideways (Theo's is 1194px) is wide enough\n"
  "   for the side panel, and there the panel is the menu only, as on a phone. */\n"
  "var MOUSE_MQ = window.matchMedia ? window.matchMedia('(hover:hover) and (pointer:fine)') : null;\n"
  "function listInMenu(){ return isDesk() && !!(MOUSE_MQ && MOUSE_MQ.matches); }\n")
s = sub(s, "var PERCH_BUILD = 'perch 10 · 2026-12-04';", "var PERCH_BUILD = 'perch 10a · iPhone menu fix · 2026-12-05';")
# the CSS note, the wrap note, the reel note, the menu note, the mouse note, the label
assert s != s0 and s.count('perch 10a') == 6, s.count('perch 10a')
assert s.count('listInMenu()') == 2 and s.count('function listInMenu') == 1 and s.count('drawerClientsBlock()') == 3   # its definition, the menu, drawerRepaint
save(P, s)

# ---- the gate --------------------------------------------------------------------------------------------
G = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
g = load(G)
assert 'perch 10a' not in g, 'already patched - restore the perch 10 gate first'
# made-up clients only with ?long (no real data): one with a very long name and address (with spaces), and one whose
# name, address and crew name are single runs with no spaces at all, so nothing can wrap them at a space
g = sub(g, "updated_at: iso(7) });\n  const calls = {",
  "updated_at: iso(7) });\n"
  "  if (location.search.indexOf('long') !== -1) {\n"
  "    projects.push({ id: 'l8', name: 'Test Longfellow-Featherstonehaugh/Wolfeschlegelsteinhausen and the Abernathy-Kowalczyk Family Trust', address: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876, Testville Heights, OH 45999', street: '12345 Extraordinarily Long Placeholder Boulevard Northwest, Building C, Unit 9876', city: 'Testville Heights', phone: '(937) 555-0199', stage: 'Scheduled', checklist: JSON.stringify({ trades: ['Roofing', 'Siding', 'Gutters', 'Windows'] }), updated_at: iso(0.5) });\n"
  "    projects.push({ id: 'l9', name: 'Testnamewithnospacesatallsoitcannotwrapanywhereonthephonescreen', address: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline, Testville, OH', street: '98765Placeholderstreetnamewithnospacesatallanywhereonthisline', city: 'Testville', phone: '(937) 555-0198', stage: 'Approved', checklist: JSON.stringify({ trades: ['Roofing'] }), updated_at: iso(0.4) });\n"
  "    photos.push({ id: 'q0', project_id: 'l9', data: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', storage_path: null, created_by: 'testcrewmemberwithaverylongnameandnospacesatall@cardinal.test', created_at: iso(0.05), source: 'camera', taken_at: iso(0.05) });\n"
  "  }\n"
  "  const calls = {")
# the perch 8 phone-drawer client-list checks retire; the side panel's versions are added at the desk below
A = "/* perch 8: the drawer lists the clients */\n"
Z = "  await page.click('.top [data-back]'); await page.waitForSelector('#menuBtn, .tab'); await page.click('#menuBtn'); await page.waitForSelector('#drawer'); }\n"
assert g.count(A) == 1 and g.count(Z) == 1 and g.index(A) < g.index(Z)
old = g[g.index(A):g.index(Z) + len(Z)]
assert "#drawer #dStage" in old and "tapping a client closes the menu and opens them" in old and old.count('ok(') == 6, old.count('ok(')
NEW8 = r"""/* perch 10a (Theo, 5 Dec: "Menu opens too wide and there shouldn't be a list of clients on the menu bar"): on a
   phone the menu is the menu - no client list - at most 300px and 78% of the screen, so a strip of the page shows
   to tap and close it. The computer side panel keeps its client list (checked at a desk below). */
{ const m = await page.evaluate(() => { const d = document.getElementById('drawer'); return { rows: d.querySelectorAll('.drow').length, chips: d.querySelectorAll('[data-dsort]').length, sel: d.querySelectorAll('select').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients') }; });
  ok(m.rows === 0 && m.chips === 0 && m.sel === 0 && !m.lab, 'the phone menu has no client list: no Clients heading, no Nearby/Recent/A–Z, no stage picker, no client rows (perch 10a)', m);
  const fit = [];
  for (const w of [375, 390, 430]) { await page.setViewportSize({ width: w, height: 844 }); await page.waitForTimeout(60);
    fit.push(await page.evaluate(() => { const d = document.getElementById('drawer'), r = d.getBoundingClientRect(), cut = [];
      d.querySelectorAll('*').forEach(e => { if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) || !e.getClientRects().length) return; const q = e.getBoundingClientRect(); if (q.left < Math.max(0, r.left) - 0.5 || q.right > Math.min(innerWidth, r.right) + 0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')) cut.push(e.textContent.trim().slice(0, 24)); });
      return { w: innerWidth, left: r.left, width: Math.round(r.width * 10) / 10, cut }; })); }
  ok(fit.every(f => Math.abs(f.left) < 0.5 && f.width <= 300 && f.width <= f.w * 0.78 + 0.05 && !f.cut.length), 'the phone menu is at most 300px and 78% of the screen at 375, 390 and 430, starts at the left edge and cuts no text off (perch 10a)', fit);
  ok(/\.drawer\{[^}]*env\(safe-area-inset-left[^}]*\}/.test(src), 'the phone menu makes room for the safe area on the left (perch 10a)');
  await page.setViewportSize({ width: 375, height: 844 }); await page.mouse.click(375 - 40, 420);
  let shut = true; try { await page.waitForFunction(() => !document.getElementById('drawer'), null, { timeout: 2000 }); } catch (e) { shut = false; }
  ok(shut, 'on the narrowest phone a tap on the strip of page beside the menu closes it');
  await page.setViewportSize({ width: 390, height: 844 }); await page.click('#menuBtn'); await page.waitForSelector('#drawer'); }
"""
g = g.replace(old, NEW8)
# the desk side panel keeps the client list, its sort chips and its stage picker - and the picker is 16px
D = "  ok(m.menu === 'none' && m.rows === 7, 'the side panel lists every client and the Menu button is not needed', m);\n"
NEWD = D + r"""  /* perch 10a: the client list left the phone and iPad menus, not the computer side panel (a wide screen with a mouse) */
  ok((await pg.locator('#side [data-dsort]').allInnerTexts()).join('|') === 'Nearby|Recent|A–Z' && await pg.locator('#side #dStage').count() === 1, 'the computer side panel keeps its client list, with Nearby, Recent, A–Z and a stage filter');
  await pg.click('#side [data-dsort="az"]'); const az = await pg.locator('#side .drow[data-dpid] b').allInnerTexts();
  ok(az.length === 7 && az.join('|') === az.slice().sort((x, y) => x.localeCompare(y)).join('|') && await pg.locator('#side [data-dsort="az"][aria-pressed="true"]').count() === 1, 'A–Z sorts the side panel by name', az);
  await pg.selectOption('#side #dStage', 'Lost'); const lost = await pg.locator('#side .drow[data-dpid] b').allInnerTexts();
  ok(lost.length >= 1 && lost.length < az.length && /Test Elm/.test(lost.join('|')), 'the stage filter narrows the side panel', lost);
  ok(parseFloat(await pg.$eval('#side #dStage', e => getComputedStyle(e).fontSize)) >= 16, 'the side panel stage picker is 16px, so a touch screen never zooms in on it (perch 10a)');
  await pg.selectOption('#side #dStage', ''); await pg.click('#side [data-dsort="recent"]');
"""
g = sub(g, D, NEWD)
# a touch iPad: held sideways it gets the side panel (it is wider than 1100px), upright the slide-out menu - and
# neither carries the client list. Then the phone: nothing wider than the screen, nothing running off it, 16px
# controls, no double-tap zoom, sideways overflow clipped, and the Home card reel lined up with its heading.
E = "ok(errs.length === 0, 'no page errors'"
NEWE = r"""/* perch 10a: "there shouldn't be a list of clients on the menu bar" holds on Theo's iPad too. Held sideways (1194px)
   a touch iPad is wide enough for the side panel; there the panel is the menu only. Upright (834px) it gets the
   slide-out menu, also without the list. */
try { const tctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await tctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await tctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('ipad: ' + String(e)));
  const LIST = (id) => { const d = document.getElementById(id); return d && { rows: d.querySelectorAll('.drow').length, chips: d.querySelectorAll('[data-dsort]').length, sel: d.querySelectorAll('select').length, lab: [...d.querySelectorAll('.lab')].some(l => l.textContent.trim() === 'Clients'), mrows: d.querySelectorAll('.mrow').length, width: Math.round(d.getBoundingClientRect().width), side: document.body.classList.contains('has-side') }; };
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .mrow');
  const across = await pg.evaluate(LIST, 'side');
  ok(!!across && across.side && across.rows === 0 && across.chips === 0 && across.sel === 0 && !across.lab && across.mrows >= 6, 'a touch iPad held sideways (1194px) gets the side panel as the menu only: no Clients heading, no chips, no stage picker, no client rows (perch 10a)');
  await pg.setViewportSize({ width: 834, height: 1194 }); await pg.waitForFunction(() => !document.getElementById('side')); await pg.tap('#menuBtn'); await pg.waitForSelector('#drawer');
  const upright = await pg.evaluate(LIST, 'drawer');
  ok(!!upright && upright.rows === 0 && upright.chips === 0 && upright.sel === 0 && !upright.lab && upright.mrows >= 6 && upright.width <= 300, 'turned upright (834px) the iPad gets the slide-out menu, at most 300px, with no client list (perch 10a)');
  await tctx.close(); } catch (e) { ok(false, 'the perch 10a iPad checks could not run on this build: ' + String(e).slice(0, 160)); }
/* perch 10a: Theo's iPhone sat zoomed in and slid sideways. iOS zooms in when a form control under 16px gets focus
   and leaves it zoomed. Checked on a 375px touch phone with made-up clients with very long names (?long). */
const SIDEWAYS = () => {
  /* the screen is the layout viewport (clientWidth): a mobile browser zooms OUT to fit a too-wide page, and then
     innerWidth grows to match it and a too-wide page would measure as fitting */
  const de = document.documentElement, iw = de.clientWidth, off = [];
  const free = (e) => { for (let p = e.parentElement; p && p !== document.body && p !== de; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible') return false; if (s.position === 'fixed') return true; } return true; };
  document.querySelectorAll('body *').forEach(e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || !e.getClientRects().length) return; const r = e.getBoundingClientRect(); if (r.width && (r.right > iw + 0.5 || r.left < -0.5) && free(e)) off.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']'); });
  return { iw, sw: de.scrollWidth, scale: window.visualViewport ? visualViewport.scale : 1, off, ctl: [...document.querySelectorAll('input,select,textarea')].map(c => [c.id || c.tagName.toLowerCase(), parseFloat(getComputedStyle(c).fontSize)]) };
};
/* text that runs past the screen or out of the box that clips it (the page's own clip hides it; it is still cut off),
   and any scroller other than the two sideways rows (the card reel, the chips) that can scroll sideways - the Job
   details sheet did. An ellipsis is a cut on purpose and is skipped, and so is the client row's one-line meta strip
   (distance, trades, photo count), which clips by design - with four trades the photo count is cut there, in perch 10
   too; that is a separate, older item, not this build's. */
const TEXTPAST = () => {
  const iw = document.documentElement.clientWidth, out = [], wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = wk.nextNode(); t; t = wk.nextNode()) {
    const el = t.parentElement; if (!t.textContent.trim() || !el || !el.getClientRects().length) continue;
    let lo = 0, hi = iw, skip = false;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || s.textOverflow === 'ellipsis' || p.matches('.reel,.chips,.client .meta')) { skip = true; break; }
      if (s.overflowX !== 'visible') { const b = p.getBoundingClientRect(); lo = Math.max(lo, b.left); hi = Math.min(hi, b.right); }
      if (s.position === 'fixed') break;
    }
    if (skip) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect();
    if (b.width && (b.right > hi + 0.5 || b.left < lo - 0.5)) out.push(t.textContent.trim().slice(0, 24) + ' [' + Math.round(b.left) + ',' + Math.round(b.right) + ' in ' + Math.round(lo) + ',' + Math.round(hi) + ']');
  }
  const side = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return (s.overflowX === 'auto' || s.overflowX === 'scroll') && !e.matches('.reel,.chips') && e.getClientRects().length && e.scrollWidth > e.clientWidth + 1; }).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' ' + e.scrollWidth + '/' + e.clientWidth);
  return { out, side };
};
try { const mctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, geolocation: { latitude: 39.8876, longitude: -84.1994, accuracy: 7 }, permissions: ['geolocation'] });
  await mctx.route('**/*', (r) => { const u = r.request().url(); return u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.fulfill({ status: 200, contentType: u.includes('supabase-js') ? 'application/javascript' : 'text/css', body: '' }); });
  const pg = await mctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('phone: ' + String(e)));
  const wide = [], cut = [], sizes = {}; let seen = 0, reelTA = '', reel = null;
  const look = async (name) => { await pg.evaluate(() => scrollTo(0, 0)); const r = await pg.evaluate(SIDEWAYS); seen++; if (r.sw !== r.iw || r.scale !== 1 || r.off.length) wide.push(name + ': ' + r.sw + '/' + r.iw + ' at ' + r.scale + 'x ' + r.off.join(' ')); r.ctl.forEach(([k, px]) => { sizes[k] = px; });
    const t = await pg.evaluate(TEXTPAST); if (t.out.length || t.side.length) cut.push(name + ': ' + t.out.concat(t.side).join(' | ')); };
  /* taps go through the page itself, so a page that is wider than the screen still reports red instead of stalling */
  const tap = (sel) => pg.evaluate((q) => document.querySelector(q).click(), sel);
  const step = async (name, fn) => { try { await fn(); await look(name); } catch (e) { wide.push(name + ': could not run - ' + String(e).split('\n')[0].slice(0, 90)); } };
  await pg.goto(pathToFileURL(file).href + '?long=1');
  await step('home', async () => { await pg.waitForSelector('#home .pcard'); await pg.waitForFunction(() => /added/.test(document.getElementById('hupd').innerText)); await pg.waitForTimeout(300); reelTA = await pg.$eval('#reel', e => getComputedStyle(e).touchAction);
    reel = await pg.evaluate(() => ({ head: Math.round(document.querySelector('#home .hsec h2').getBoundingClientRect().left), card: Math.round(document.querySelector('#reel .pslot').getBoundingClientRect().left), x: document.getElementById('reel').scrollLeft })); });
  await step('menu open', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); });
  await step('home after the menu', async () => { await tap('#scrim'); await pg.waitForFunction(() => !document.getElementById('drawer')); });
  await step('clients list', async () => { await tap('#seeAll'); await pg.waitForSelector('#rows .client'); });
  await step('camera chooser', async () => { await tap('#shoot'); await pg.waitForSelector('#pick #chq'); });
  await step('long client page', async () => { await tap('#scrim'); await tap('[data-pid="l8"]'); await pg.waitForSelector('.status'); });
  await step('job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick'); });
  await step('chat page', async () => { await tap('#jobClose'); await tap('.chatrow'); await pg.waitForSelector('#chatpage'); });
  await step('shot list', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('[data-go="shots"]'); await pg.waitForSelector('.seg'); });
  await step('no-space client page', async () => { await tap('.top [data-go="profile"]'); await pg.waitForSelector('.status'); await tap('.top [data-back]'); await pg.waitForSelector('#rows .client'); await tap('[data-pid="l9"]'); await pg.waitForSelector('.status'); await pg.waitForSelector('.addr'); });
  await step('no-space job details', async () => { await tap('#jobBtn'); await pg.waitForSelector('#pick dl'); });
  await step('no-space gallery', async () => { await tap('#jobClose'); await tap('[data-go="gallery"]'); await pg.waitForSelector('.seg'); });
  await step('recents', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="recents"]'); await pg.waitForSelector('#rec .rec'); });
  await step('sign in', async () => { await tap('#menuBtn'); await pg.waitForSelector('#drawer'); await tap('#drawer [data-go="signout"]'); await pg.waitForSelector('#si'); });
  ok(seen === 14 && wide.length === 0, 'on a 375px phone, with very long made-up names and addresses, no page is wider than the screen and nothing runs past its edges, menu open or closed (perch 10a)', wide);
  ok(seen === 14 && cut.length === 0, 'and no text is cut off at the screen edge or inside its box, and no sheet or menu scrolls sideways, with a name, address and crew name that have no spaces (perch 10a)', cut);
  ok(Object.keys(sizes).length >= 5 && Object.values(sizes).every(px => px >= 16), 'every input, select and textarea is at least 16px, so iOS never zooms the page in when one is tapped (perch 10a)', sizes);
  const pc = await pg.evaluate(() => { const h = getComputedStyle(document.documentElement), b = getComputedStyle(document.body); return { ta: [h.touchAction, b.touchAction].join(), ox: [h.overflowX, b.overflowX].join(), vp: document.querySelector('meta[name=viewport]').content }; });
  ok(pc.ta === 'manipulation,manipulation' && reelTA === 'manipulation' && !/maximum-scale|user-scalable/i.test(pc.vp), 'double-tap zoom is off (touch-action: manipulation) and pinch zoom still works (no maximum-scale, no user-scalable) (perch 10a)', pc);
  ok(pc.ox === 'clip,clip', 'html and body clip sideways overflow with clip, not hidden, so sticky still works (perch 10a)', pc.ox);
  ok(!!reel && Math.abs(reel.card - reel.head) <= 1, 'on Home the first client card lines up with the Clients heading instead of snapping to the screen edge (perch 10a)', reel);
  await mctx.close(); } catch (e) { ok(false, 'the perch 10a phone checks could not run on this build: ' + String(e).slice(0, 160)); }
"""
g = sub(g, E, NEWE + E)
assert g.count('(perch 10a)') == 12, g.count('(perch 10a)')   # 12 of the 16 new checks name the build; the 4 that guard unchanged behaviour do not
save(G, g)

# ---- the build log ---------------------------------------------------------------------------------------
L = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
lg = load(L); assert lg.endswith('\n\n') and lg.count('## perch 10a') == 0
LINE = ("## perch 10a (5 Dec 2026) - iPhone menu fix\n\n"
  "- Theo, 5 Dec, three iPhone screenshots: \"Menu opens too wide and there shouldn't be a list of clients on the menu bar\"; Home also sat shifted left, then right. "
  "Measured from the screenshots, every frame is the page at 1.10x zoom, which is 16/14.5: the sign-in boxes were 14.5px, iOS zooms in on a control under 16px and leaves it zoomed, "
  "so every screen after it was 10% too big and could be panned sideways (the drawer's stage picker was a second one: `font:600 13.5px inherit` is invalid, so it fell back to the browser's small default). "
  "Fixed: every input/select/textarea is 16px; `touch-action:manipulation` on every element, because WebKit starts touch-action afresh inside each scroller (pinch zoom kept, no maximum-scale); html and body `overflow-x:clip` (clip, not hidden, so sticky keeps working), so nothing in the page can slide it sideways; "
  "titles, the address, the crew name in Updates/Recents and the Job details values wrap anywhere, and the Job details value column is `minmax(0,1fr)` (a made-up one-word name made a client page 631px wide on a 375px phone, and that sheet scrolled sideways); "
  "the Home card reel snaps 16px in (`scroll-padding`), so the first card no longer jumps to the screen edge, 16px left of the heading; "
  "the phone and iPad drawer is min(78vw, 300px + the left safe area), padded for it, and has no client list; the list stays only on a computer's side panel (`listInMenu()` = wider than 1100px AND `(hover:hover) and (pointer:fine)`), so a touch iPad held sideways (1194px) gets the side panel as the menu only. "
  "gate_perch1.mjs: the 6 phone-drawer list checks retire, 16 added, with made-up ?long clients (one long name with spaces, one name/address/crew name with none): 121/121 on 10a; on perch 10 109/121, exactly the 12 checks of a fix red, the 4 that keep the computer side panel's list, A-Z, stage filter and close-by-strip green on both. "
  "A WebKit run (iPhone SE/13/14 Pro Max, iPad Pro 11 sideways and upright, a mouse computer at 1194 and 1720) from the session scratchpad: 52/52 on 10a, 17/52 on perch 10. "
  "Not run: a real iPhone or iPad, and iOS's zoom-on-focus itself (Playwright's WebKit does not do it). Theo's open Safari tab may still be zoomed after the deploy: pinch out, or close the tab and reopen Perch.")
assert '\r' not in LINE
save(L, lg + LINE + '\n')
print('perch 10a patched: index.html, gate_perch1.mjs, build log')
