import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# perch 11, second part. Theo, 4 Dec: "The desktop version needs no take photo button."
# A computer = a wide screen with a mouse (hover + fine pointer). An iPad is touch, so it keeps the camera.
# At a computer: no centre camera button, no camera on the Home cards or the map card; the shot list's
# empty tiles and a small "Upload" button by Gallery open the file picker instead (marked not stamped).
sub("var DESK_MQ = window.matchMedia ? window.matchMedia('(min-width:1100px)') : null;\nfunction isDesk(){ return !!(DESK_MQ && DESK_MQ.matches); }\n",
    "var DESK_MQ = window.matchMedia ? window.matchMedia('(min-width:1100px)') : null;\nfunction isDesk(){ return !!(DESK_MQ && DESK_MQ.matches); }\n"
    "/* perch 11 (Theo, 4 Dec): no take-photo buttons at a computer. A wide screen with a mouse; an iPad is touch and keeps them. */\n"
    "var NOCAM_MQ = window.matchMedia ? window.matchMedia('(min-width:1100px) and (hover:hover) and (pointer:fine)') : null;\n"
    "function noCam(){ return !!(NOCAM_MQ && NOCAM_MQ.matches); }\n")
sub("    '<button class=\"shoot\" id=\"shoot\" aria-label=\"Take photos\">' + ICON.cam + '</button>' +\n",
    "    (noCam() ? '' : '<button class=\"shoot\" id=\"shoot\" aria-label=\"Take photos\">' + ICON.cam + '</button>') +\n")
sub("    '<button class=\"cardcam\" data-cam=\"' + esc(p.id) + '\" aria-label=\"Take photos for ' + esc(p.name || 'this client') + '\">' + ICON.cam + '</button></div>';",
    "    (noCam() ? '' : '<button class=\"cardcam\" data-cam=\"' + esc(p.id) + '\" aria-label=\"Take photos for ' + esc(p.name || 'this client') + '\">' + ICON.cam + '</button>') + '</div>';")
sub("    '<button data-cam=\"' + esc(p.id) + '\" aria-label=\"Take photos for ' + esc(p.name || 'this client') + '\">' + ICON.cam + '</button><button class=\"go\" data-pid=\"' + esc(p.id) + '\">Open</button></div>';",
    "    (noCam() ? '' : '<button data-cam=\"' + esc(p.id) + '\" aria-label=\"Take photos for ' + esc(p.name || 'this client') + '\">' + ICON.cam + '</button>') + '<button class=\"go\" data-pid=\"' + esc(p.id) + '\">Open</button></div>';")
sub("(rows.length ? rows.map(tile).join('') : '<button class=\"takeit\" data-shot=\"' + esc(x.key) + '\" aria-label=\"Take it: ' + esc(x.label) + '\">' + ICON.cam + 'Take it</button>')",
    "(rows.length ? rows.map(tile).join('') : noCam() ? '<button class=\"takeit\" data-shot=\"' + esc(x.key) + '\" aria-label=\"Upload: ' + esc(x.label) + '\">' + ICON.img + 'Upload</button>' : '<button class=\"takeit\" data-shot=\"' + esc(x.key) + '\" aria-label=\"Take it: ' + esc(x.label) + '\">' + ICON.cam + 'Take it</button>')")
sub("    '<div class=\"ghead\"><h2>Photos <span>' + S.total + '</span></h2><button data-go=\"gallery\">Gallery ' + '›</button></div>' +",
    "    '<div class=\"ghead\"><h2>Photos <span>' + S.total + '</span></h2><div class=\"gbtns\">' + (noCam() ? '<button id=\"upBtn\">Upload</button>' : '') + '<button data-go=\"gallery\">Gallery ' + '›</button></div></div>' +")
sub(".ghead button{min-height:44px;border:0;background:transparent;font-weight:600;font-size:14px;padding:0 0 0 12px}",
    ".ghead button{min-height:44px;border:0;background:transparent;font-weight:600;font-size:14px;padding:0 0 0 12px}\n.ghead .gbtns{display:flex;align-items:center;gap:10px}\n"
    "@media (min-width:1100px) and (hover:hover) and (pointer:fine){ .shoot,.cardcam,.mapcard [data-cam]{display:none} }")
sub("  if(S.view !== 'profile' && S.view !== 'gallery') return openChooser();\n  closeOver(true); scrim();",
    "  if(S.view !== 'profile' && S.view !== 'gallery') return openChooser();\n  if(noCam()){ closeOver(true); return document.getElementById('libIn').click(); }\n  closeOver(true); scrim();")
sub("[data-mshow],#shoot,", "[data-mshow],#shoot,#upBtn,")
sub("  if(t.id === 'shoot'){ S.shot = null; return openPick(); }", "  if(t.id === 'shoot' || t.id === 'upBtn'){ S.shot = null; return openPick(); }")
save('perch/index.html', s)

g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
a = "ok(errs.length === 0, 'no page errors'"
assert g.count(a) == 1
g = g.replace(a, r"""/* perch 11: no take-photo buttons at a computer (wide + mouse); a phone and an iPad keep them */
const CLICKS = () => { window.__clicked = []; const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { window.__clicked.push(this.id); if (this.type !== 'file') return c.call(this); }; };
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); await pg.addInitScript(CLICKS); pg.on('pageerror', e => errs.push('nocam: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const h = await pg.evaluate(() => ({ shoot: document.querySelectorAll('#shoot').length, cam: [...document.querySelectorAll('[data-cam]')].filter(e => e.offsetParent).length, tabs: document.querySelectorAll('.tabbar .tab').length }));
  ok(h.shoot === 0 && h.cam === 0 && h.tabs >= 3, 'at a computer Home has no take-photo button, in the bar or on the client cards', h);
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('.status');
  ok(await pg.locator('#shoot').count() === 0 && await pg.locator('#upBtn').count() === 1, 'at a computer a client page has no camera button, and a small Upload button by Gallery');
  await pg.click('#upBtn'); await pg.waitForTimeout(200);
  const u = await pg.evaluate(() => ({ clicked: window.__clicked.slice(), sheet: !!document.getElementById('pick') }));
  ok(u.clicked.join() === 'libIn' && !u.sheet, 'Upload opens the file picker straight away (not the camera, no sheet)', u);
  await pg.click('[data-go="shots"]'); await pg.waitForSelector('.takeit');
  const t = await pg.evaluate(() => [...document.querySelectorAll('.takeit')].map(b => b.textContent.trim()));
  ok(t.length > 0 && t.every(x => x === 'Upload'), 'at a computer an empty shot reads Upload, not Take it', t.slice(0, 3));
  await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L && window.__L.markers.length > 0);
  await pg.evaluate(() => window.__L.markers[0].fire('click')); await pg.waitForSelector('.mapcard');
  ok(await pg.locator('.mapcard [data-cam]').count() === 0 && await pg.locator('.mapcard .go').count() === 1, 'at a computer the map card has Open and no camera');
  await pg.close(); } catch (e) { ok(false, 'the computer camera checks could not run on this build: ' + String(e).slice(0, 140)); }
try { const c2 = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true });
  const pg = await c2.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('ipad: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  const i = await pg.evaluate(() => ({ shoot: document.querySelectorAll('#shoot').length, coarse: matchMedia('(pointer:coarse)').matches }));
  ok(i.shoot === 1 && i.coarse, 'an iPad (touch, 1194 wide) keeps the camera button', i);
  await c2.close(); } catch (e) { ok(false, 'the iPad camera check could not run on this build: ' + String(e).slice(0, 140)); }
{ const pg = await ctx.newPage(); await pg.addInitScript(FAKE); await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('#shoot').count() === 1 && await pg.locator('.pcard .cardcam').count() > 0, 'a phone keeps the camera button and the card cameras');
  await pg.close(); }
""" + a)
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)

b = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
s2 = load(b).rstrip('\n')
assert s2.count('## perch 11 (4 Dec 2026) - the Map') == 1
save(b, s2 + "\n- Second part, same build (Theo, 4 Dec: \"The desktop version needs no take photo button\"): at a computer (>=1100px with hover and a fine pointer) the centre camera button, the Home card cameras and the map card camera are gone; an iPad (touch) keeps them. Adding photos at a computer stays possible: a small Upload button by Gallery and the shot list's empty tiles open the file picker directly, marked not stamped like any photo not taken in Perch's camera. gate_perch1.mjs +6 checks (computer, iPad, phone).\n")
print('ok')
