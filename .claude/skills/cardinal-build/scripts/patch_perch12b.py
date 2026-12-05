import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# perch 12, second part: what the 20-judge audit (4 Dec, verified against the code) found that touches this build.

# 1. SAFETY. Clicking clients quickly could put one family's photos under another family's name (a slow
#    load for the first client landed after the second was opened). A load now only lands if its client
#    is still the one open.
sub("  var rows = await sign(r.data || []);\n  if(!before){ S.photos = rows;",
    "  var rows = await sign(r.data || []);\n  if(pid !== S.pid) return;   /* perch 12: another client was opened meanwhile; never show these under its name */\n  if(!before){ S.photos = rows;")
sub("  S.shotRows = await sign(r.data || []);\n", "  var srows = await sign(r.data || []); if(pid !== S.pid) return;\n  S.shotRows = srows;\n")
sub("""  try{ await loadShots(pid); }catch(e){}
  try{ await loadChat(pid); }catch(e){ S.chatErr = 'Chat is not switched on yet.'; }
  renderProfile(); window.scrollTo(0, 0);""", """  try{ await loadShots(pid); }catch(e){}
  try{ await loadChat(pid); }catch(e){ if(pid === S.pid) S.chatErr = 'Chat is not switched on yet.'; }
  if(pid !== S.pid) return;
  renderProfile(); window.scrollTo(0, 0);""")
sub("  try{ await loadPhotos(pid); }catch(e){ toast('Could not load this client: ' + (e.message || e)); }",
    "  try{ await loadPhotos(pid); }catch(e){ if(pid === S.pid) toast('Could not load this client: ' + (e.message || e)); }")

# 2. The shot list never counted: the photo reads did not ask for shot_key (the column exists; checked 4 Dec).
sub("taken_by,source,stage_mark';", "taken_by,source,stage_mark,shot_key';")

# 3. The proof lock only on photos Perch's camera stamped (old Cardinal-app photos have no stamp).
sub("    : '<b>' + ICON.lock + esc(new Date(when).toLocaleString(", "    : '<b>' + (ph.taken_at ? ICON.lock : '') + esc(new Date(when).toLocaleString(")

# 4. The status bar: the next line was painted over the current dot (it read as a "C").
sub(".step:after{content:\"\";position:absolute;top:1px;left:50%;margin-left:-7px;width:14px;height:14px;border-radius:50%;background:var(--wait);box-shadow:0 0 0 2px var(--card)}",
    ".step:after{content:\"\";position:absolute;top:1px;left:50%;margin-left:-7px;width:14px;height:14px;border-radius:50%;background:var(--wait);box-shadow:0 0 0 2px var(--card);z-index:1}")
# 5. Share clean wore the sign-out icon: a box with an arrow up.
sub("  share: svg('<path d=\"M10 5H5v14h5M14 8l4 4-4 4M18 12H9\"/>'),", "  share: svg('<path d=\"M12 15V4M8 8l4-4 4 4M7 11H5v9h14v-9h-2\"/>'),")
# 6. The 11px text floor: the Soon badge was 10.5px.
sub(".soon:after{content:\"Soon\";position:absolute;top:-4px;right:-2px;font:700 10.5px var(--body);", ".soon:after{content:\"Soon\";position:absolute;top:-4px;right:-2px;font:700 11.5px var(--body);")

# 7. An iPad keeps the phone layout. It is the device a rep shows a homeowner, so it must never show the
#    whole client list or the team chat. The computer layout needs a mouse (the same test as "no camera").
sub("var DESK_MQ = window.matchMedia ? window.matchMedia('(min-width:1100px)') : null;",
    "var DESK_MQ = window.matchMedia ? window.matchMedia('(min-width:1100px) and (hover:hover) and (pointer:fine)') : null;   /* perch 12: a computer; an iPad keeps the phone layout */")
sub("@media (min-width:1100px){\n  .pick{left:50%;", "@media (min-width:1100px) and (hover:hover) and (pointer:fine){\n  .pick{left:50%;")
sub("    (noCam() ? '' : '<button class=\"dshoot\" id=\"shoot\" aria-label=\"Take photos\">' + ICON.cam + '<span>Take photos</span></button>') + '</header>';", "    '</header>';")
sub("/* perch 12: at a computer the bottom bar becomes one search bar across the top. A touch screen this wide\n   (an iPad on its side) keeps a Take photos button there. */",
    "/* perch 12: at a computer the bottom bar becomes one search bar across the top */")
sub("      (noCam() ? '<span class=\"dhint\">or drop photos on this page</span><button class=\"dbtn\" id=\"upBtn\">' + ICON.img + 'Upload</button>' : '') + '</div>' +",
    "      '<button class=\"dbtn\" id=\"upBtn\">' + ICON.img + 'Upload</button><span class=\"dhint\">or drop photos on this page</span></div>' +")
sub(".dshoot{flex:none;min-height:44px;border:0;border-radius:12px;background:var(--slate);color:#fff;font-weight:700;padding:0 16px;display:inline-flex;align-items:center;gap:8px}\n.dshoot svg{width:18px;height:18px}\n", "")

# 8. The wide monitor: buttons beside the name (not 2,500px away), the facts strip and tabs kept short, the
#    client's name bar stays on screen while scrolling, photos grow with the screen, Home stops at 2000px.
sub("  body.has-side .grid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px}",
    "  body.has-side .grid{grid-template-columns:repeat(auto-fill,minmax(clamp(180px,11vw,300px),1fr));gap:6px}")
sub(".dhead{display:flex;align-items:flex-start;gap:4px;padding:20px 0 4px}",
    ".dhead{display:flex;align-items:flex-start;flex-wrap:wrap;gap:4px 20px;position:sticky;top:64px;z-index:3;background:var(--page);margin:0 -32px;padding:14px 32px 10px;border-bottom:1px solid transparent}")
sub(".dname{flex:1;min-width:0}", ".dname{flex:0 1 auto;min-width:0}")
sub(".dacts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;padding-top:2px}", ".dacts{display:flex;gap:8px;flex-wrap:wrap;padding-top:2px}")
sub(".facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:14px 0 4px;", ".facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));max-width:1000px;margin:6px 0 4px;")
sub(".dtabs .sp{flex:1}", ".dtabs .sp{flex:none;width:16px}")
sub(".dgrid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:28px;align-items:start}", ".dgrid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:28px;align-items:start;max-width:2000px}")
sub(".ctable .ths{min-height:40px;", ".ctable .ths{min-height:44px;")
sub(".dhead > .iconbtn{margin:-4px 0 0 -12px}", ".dhead > .iconbtn{margin:-4px -16px 0 -12px}")

# 9. The side panel: Home, Clients, Recents and Map first; the client list scrolls inside; Sign out stays at the bottom.
sub("""    '<div class="lab">Clients</div><div id="dclients">' + drawerClientsBlock() + '</div>' +
    '<div class="lab">Work</div>' +""", """    (isDesk() ? '' : '<div class="lab">Clients</div><div id="dclients">' + drawerClientsBlock() + '</div>') +
    '<div class="lab">Work</div>' +""")
sub("""    '<div class="lab">Show off</div>' + row(ICON.star, 'Showcase', 'data-soon="1" aria-disabled="true"') +""",
    """    '<div class="lab">Show off</div>' + row(ICON.star, 'Showcase', 'data-soon="1" aria-disabled="true"') +
    (isDesk() ? '<div class="lab">Clients</div><div id="dclients">' + drawerClientsBlock() + '</div>' : '') +""")
sub("#chat .chatlist{min-height:120px}", "#chat .chatlist{min-height:120px}\n.drawer.side{overflow:hidden}\n.drawer.side #dclients{flex:1 1 auto;min-height:120px;overflow-y:auto;overscroll-behavior:contain}\n.drawer.side .bot{flex:none;border-top:1px solid var(--line);padding-top:6px}")
save('perch/index.html', s)

# ---- the gate ----
g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:90]); g = g.replace(a, b)
# the fake records what each read asked for, and can make one client's photos slow
gsub("const calls = { inserts: [], uploads: [], removed: [], updates: [] };", "const calls = { inserts: [], uploads: [], removed: [], updates: [], selects: [] };")
gsub("      select(_c, o) { st.count = !!(o && o.count); return q; },", "      select(_c, o) { st.count = !!(o && o.count); calls.selects.push({ table: name, cols: _c }); return q; },")
gsub("        return Promise.resolve({ data: rows, error: null, count: st.count ? total : null }).then(res);",
     "        const slow = name === 'project_photos' && window.__slow && st.filters.some(([k, v]) => k === 'project_id' && v === window.__slow);\n"
     "        return (slow ? new Promise(r => setTimeout(r, 500)) : Promise.resolve()).then(() => ({ data: rows, error: null, count: st.count ? total : null })).then(res);")
gsub("  ok(i.shoot === 1 && i.coarse, 'an iPad (touch, 1194 wide) keeps the camera button', i);",
     "  ok(i.shoot === 1 && i.coarse, 'an iPad (touch, 1194 wide) keeps the camera button', i);\n"
     "  const ip = await pg.evaluate(() => ({ side: document.querySelectorAll('#side').length, top: document.querySelectorAll('.dtop').length, bar: document.querySelectorAll('.tabbar').length }));\n"
     "  ok(ip.side === 0 && ip.top === 0 && ip.bar === 1, 'an iPad keeps the phone layout: it is shown to homeowners, so no list of every client and no team chat', ip);")
a = "ok(errs.length === 0, 'no page errors'"
gsub(a, r"""/* perch 12, second part: what the 20-judge audit found */
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('race: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const order = await pg.evaluate(() => { const m = document.querySelector('#side .mrow[data-go="map"]'), d = document.querySelector('#side .drow[data-dpid]'), o = [...document.querySelectorAll('#side .mrow')].find(x => /Sign out/.test(x.textContent)); return { mapFirst: !!m && !!d && m.getBoundingClientRect().top < d.getBoundingClientRect().top, out: !!o && o.getBoundingClientRect().bottom <= innerHeight }; });
  ok(order.mapFirst && order.out, 'the side panel puts Home, Clients, Recents and Map above the client list, and Sign out stays on screen', order);
  await pg.evaluate(() => { window.__slow = 'a1'; }); await pg.click('#side .drow[data-dpid="a1"]'); await pg.click('#side .drow[data-dpid="c3"]');
  await pg.waitForSelector('#chat .status'); await pg.waitForTimeout(900);
  const r = await pg.evaluate(() => ({ pid: window.Perch.state.pid, h1: (document.querySelector('.dname h1') || {}).textContent, photos: window.Perch.state.photos.map(x => x.project_id).filter((v, i, a) => a.indexOf(v) === i), tiles: document.querySelectorAll('#gal .ph').length }));
  ok(r.pid === 'c3' && r.h1 === 'Test Cedar' && r.photos.join() === 'c3' && r.tiles === 1, 'clicking a second client before the first has loaded never shows the first family\'s photos under the second name', r);
  await pg.close(); } catch (e) { ok(false, 'the quick-click check could not run on this build: ' + String(e).slice(0, 160)); }
{ const sel = await page.evaluate(() => window.__calls.selects.filter(x => x.table === 'project_photos').map(x => x.cols));
  ok(sel.length > 2 && sel.every(c => /shot_key/.test(c)), 'every photo read asks which shot a photo answers, so the shot list can count', sel.length); }
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('lock: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.click('.pcard[data-pid="a1"]'); await pg.waitForSelector('#gal .ph');
  await pg.click('#gal .ph[data-ph="p2"]'); await pg.waitForSelector('#viewer .stamp'); const old = await pg.locator('#viewer .stamp b svg').count(); await pg.click('#vClose');
  await pg.click('#gal .ph[data-ph="p1"]'); await pg.waitForSelector('#viewer .stamp'); const cam = await pg.locator('#viewer .stamp b svg').count(); await pg.click('#vClose');
  const dot = await pg.evaluate(() => getComputedStyle(document.querySelector('.step'), '::after').zIndex);
  ok(old === 0 && cam === 1, 'the proof lock shows only on a photo Perch\'s camera stamped, not on an old Cardinal-app photo', { old, cam });
  ok(dot === '1', 'the status bar draws each dot above the line', dot);
  await pg.close(); } catch (e) { ok(false, 'the lock checks could not run on this build: ' + String(e).slice(0, 160)); }
""" + a)
gsub("""  ok(await pg.locator('#side').count() === 1 && await pg.locator('#side .drow[data-dpid="c3"][aria-current="true"]').count() === 1, 'opening a client keeps the panel, with that client marked');
""", """  ok(await pg.locator('#side').count() === 1 && await pg.locator('#side .drow[data-dpid="c3"][aria-current="true"]').count() === 1, 'opening a client keeps the panel, with that client marked');
  const wv = await pg.evaluate(() => { const n = document.querySelector('.dname').getBoundingClientRect(), b = document.querySelector('.dacts').getBoundingClientRect(), t = document.querySelector('#gal .ph').getBoundingClientRect(); return { gap: Math.round(b.left - n.right), tile: Math.round(t.width) }; });
  ok(wv.gap >= 0 && wv.gap <= 40 && wv.tile >= 280, 'on the wide monitor the buttons sit beside the name and the photos grow with the screen', wv);
""")
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)

b = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
s2 = load(b).rstrip('\n')
assert s2.count('## perch 12 (4 Dec 2026)') == 1
save(b, s2 + "\n- Second part, same build, from the 20-judge audit (4 Dec, every finding checked against the code): clicking clients quickly could show one family's photos under another family's name (a slow load landed late; now dropped if another client is open - also in the live perch 10); the shot list never counted because the photo reads left out shot_key (column confirmed in the database); the proof lock only on Perch-stamped photos; the status-bar dot drawn above its line; Share clean gets its own icon; the Soon badge at 11.5px; an iPad keeps the phone layout (it is shown to homeowners); the computer layout needs a mouse; wide-monitor fixes (buttons beside the name, sticky name bar, photos grow, Home capped at 2000px); side panel puts Home/Clients/Recents/Map first with Sign out pinned. gate_perch1.mjs +8 checks.\n")
print('ok')
