import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:80]); s = s.replace(a, b)

# perch 11: the Map. Theo, 4 Dec: "keep working on completing the app". Map was the next "Soon" row in the
# build order. One pin per client, coloured by the same six-step bar; a tap shows the client under the map.
# Coordinates: the job's own (checklist.geo), else the Cardinal app's shared 'geo:<address>' cache on this
# device, else Google through the Cardinal app's own key (/api/config), remembered in that same cache.
# Nothing is written to a client record.
CSS = r"""
#pmap{position:relative;z-index:0;isolation:isolate;height:calc(100vh - 330px);min-height:320px;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--bg)}
#pmap:focus-visible{outline-offset:-3px}
.mapcard{display:flex;align-items:center;gap:10px;margin:10px 0 0;padding:10px 12px}
.mapcard i{flex:none;width:12px;height:12px;border-radius:50%}
.mapcard .mi{flex:1;min-width:0}
.mapcard .mi b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mapcard .mi span{display:block;font-size:13.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mapcard button{flex:none;min-width:48px;min-height:48px;border:1px solid var(--line);border-radius:14px;background:var(--card);font-weight:700;padding:0 14px;display:grid;place-items:center}
.mapcard button svg{width:20px;height:20px}
.mapcard button.go{background:var(--slate);color:#fff;border-color:var(--slate)}
.mapleg{display:flex;flex-wrap:wrap;gap:6px 14px;margin:10px 2px 0;font-size:12.5px;color:var(--muted)}
.mapleg span{display:inline-flex;align-items:center;gap:6px}
.mapleg i{width:10px;height:10px;border-radius:50%}
.mapnote{margin:8px 2px 0;font-size:13.5px;color:var(--muted);min-height:20px}
@media (min-width:1100px){ #pmap{height:calc(100vh - 290px)} }
"""
sub(".chatrow{display:flex", CSS.lstrip("\n") + ".chatrow{display:flex")

JS = r"""/* perch 11: the Map. */
S.mapShow = 'active'; S.mapPick = null;
var PMAP = null, PMARK = {}, MAPSEQ = 0, GKEY = null;
function loadLeaflet(){
  return new Promise(function(res, rej){
    if(window.L) return res();
    var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(c);
    var sc = document.createElement('script'); sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    sc.onload = function(){ if(window.L) res(); else rej(new Error('no map')); }; sc.onerror = function(){ rej(new Error('no map')); };
    document.head.appendChild(sc);
  });
}
function geoAddr(p){ return String(p.address || '').trim(); }
function geoOk(la, lo){ return la != null && lo != null && la !== '' && lo !== '' && !isNaN(+la) && !isNaN(+lo) && Math.abs(+la) <= 90 && Math.abs(+lo) <= 180; }
function geoCached(p){
  var g = ck(p).geo; if(g && geoOk(g.lat, g.lon)) return { lat: +g.lat, lon: +g.lon };
  var a = geoAddr(p); if(!a) return null;
  try{ var h = JSON.parse(localStorage.getItem('geo:' + a) || 'null'); if(h && geoOk(h.lat, h.lon)) return { lat: +h.lat, lon: +h.lon }; }catch(e){}
  return null;
}
async function mapKey(){
  if(GKEY != null) return GKEY;
  try{ var r = await fetch('/api/config'); var j = await r.json(); GKEY = (j && j.googleMapsKey) || ''; }catch(e){ GKEY = ''; }
  return GKEY;
}
async function geoFind(p){
  var a = geoAddr(p); if(!a) return null;
  var key = await mapKey(); if(!key) return null;
  try{
    var r = await fetch('https://maps.googleapis.com/maps/api/geocode/json?address=' + encodeURIComponent(a) + '&components=country:US&key=' + encodeURIComponent(key));
    if(!r.ok) return null;
    var j = await r.json(), loc = j && j.status === 'OK' && j.results && j.results[0] && j.results[0].geometry && j.results[0].geometry.location;
    if(!loc || !geoOk(loc.lat, loc.lng)) return null;
    var pt = { lat: +loc.lat, lon: +loc.lng };
    try{ localStorage.setItem('geo:' + a, JSON.stringify(pt)); }catch(e){}
    return pt;
  }catch(e){ return null; }
}
function mapClients(){
  return S.clients.filter(function(p){
    var off = offWord(p), i = stepOf(p, S.evidence[p.id]);
    if(S.mapShow === 'all') return off !== 'Lost';
    if(off) return false;
    return S.mapShow === 'sched' ? (i === 3 || i === 4) : i < 5;
  });
}
function dotHex(i){ var v = stageDot(i), m = /var\((--[\w-]+)\)/.exec(v); return m ? (getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || '#2C3742') : v; }
function mapCard(){
  var el = document.getElementById('mapcard'); if(!el) return;
  var p = S.clients.find(function(x){ return x.id === S.mapPick; });
  if(!p){ el.innerHTML = ''; return; }
  el.innerHTML = '<div class="card mapcard"><i style="background:' + stageDot(stepOf(p, S.evidence[p.id])) + '" aria-hidden="true"></i><div class="mi"><b>' + esc(p.name || 'No name') + '</b><span>' + esc([place(p), stepName(p)].filter(Boolean).join(' · ')) + '</span></div>' +
    '<button data-cam="' + esc(p.id) + '" aria-label="Take photos for ' + esc(p.name || 'this client') + '">' + ICON.cam + '</button><button class="go" data-pid="' + esc(p.id) + '">Open</button></div>';
}
function renderMap(){
  S.view = 'map'; var seq = ++MAPSEQ;
  if(PMAP){ try{ PMAP.remove(); }catch(e){} PMAP = null; } PMARK = {};
  var chip = function(k, label){ return '<button class="chip" data-mshow="' + k + '" aria-pressed="' + (S.mapShow === k) + '">' + label + '</button>'; };
  var leg = STEPS.map(function(n, i){ return '<span><i style="background:' + stageDot(i) + '"></i>' + n + '</span>'; }).join('');
  app.innerHTML = '<main class="wrap"><div class="top"><h1>Map</h1><span class="count" id="mapcount"></span></div>' +
    '<div class="chips">' + chip('active', 'Active jobs') + chip('sched', 'Scheduled and in progress') + chip('all', 'Everyone') + '</div>' +
    '<div id="pmap" aria-label="Map of clients"></div><div id="mapcard"></div><div class="mapleg">' + leg + '</div><p class="mapnote" id="mapnote" aria-live="polite"></p></main>' + tabbar();
  mapCard(); drawMap(seq);
}
async function drawMap(seq){
  var note = function(t){ var n = document.getElementById('mapnote'); if(n && seq === MAPSEQ) n.textContent = t; };
  try{ await loadLeaflet(); }catch(e){ note('The map could not load. Check the connection and open Map again.'); return; }
  if(seq !== MAPSEQ || S.view !== 'map' || !document.getElementById('pmap')) return;
  var L = window.L;
  PMAP = L.map('pmap', { zoomControl: true }).setView([39.7589, -84.1916], 10);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(PMAP);
  var list = mapClients(), pts = [], miss = [];
  var put = function(p, pt){
    var m = L.circleMarker([pt.lat, pt.lon], { radius: 9, color: '#1E2328', weight: 1.5, fillColor: dotHex(stepOf(p, S.evidence[p.id])), fillOpacity: 1 }).addTo(PMAP);
    m.on('click', function(){ S.mapPick = p.id; mapCard(); });
    PMARK[p.id] = m; pts.push([pt.lat, pt.lon]);
  };
  var fit = function(){
    if(!pts.length) return;
    if(pts.length === 1) return PMAP.setView(pts[0], 14);
    var la = pts.map(function(a){ return a[0]; }), lo = pts.map(function(a){ return a[1]; });
    PMAP.fitBounds([[Math.min.apply(null, la), Math.min.apply(null, lo)], [Math.max.apply(null, la), Math.max.apply(null, lo)]], { padding: [30, 30] });
  };
  var say = function(left){
    var c = document.getElementById('mapcount'); if(c && seq === MAPSEQ) c.textContent = pts.length + ' of ' + list.length;
    var lost = list.length - pts.length - left;
    note(left ? 'Finding ' + left + ' more…' : lost ? lost + (lost === 1 ? ' client is' : ' clients are') + ' not on the map: no address, or the address could not be found.' : '');
  };
  list.forEach(function(p){ var pt = geoCached(p); if(pt) put(p, pt); else miss.push(p); });
  if(S.here && geoOk(S.here.lat, S.here.lng)) L.circleMarker([S.here.lat, S.here.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#2F6FB3', fillOpacity: 1 }).addTo(PMAP);
  fit(); say(miss.length);
  for(var k = 0; k < miss.length; k++){
    var pt = await geoFind(miss[k]);
    if(seq !== MAPSEQ || S.view !== 'map') return;
    if(pt) put(miss[k], pt);
    say(miss.length - k - 1);
  }
  if(miss.length) fit();
}
"""
sub("/* perch 10: the job chat. Team notes per client (job_messages).", JS + "/* perch 10: the job chat. Team notes per client (job_messages).")

# doors: tab bar, menu, Home quick button
sub("'<button class=\"tab\" data-go=\"soon\" data-what=\"Map\"' + (S.view === 'soon' && S.soon === 'Map' ? ' aria-current=\"page\"' : '') + '>' + ICON.map + 'Map</button>'",
    "'<button class=\"tab\" data-go=\"map\"' + (S.view === 'map' ? ' aria-current=\"page\"' : '') + '>' + ICON.map + 'Map</button>'")
sub("    row(ICON.people, 'Clients', 'data-go=\"list\"', S.clients.length, S.view !== 'recents' && S.view !== 'soon') +",
    "    row(ICON.people, 'Clients', 'data-go=\"list\"', S.clients.length, S.view !== 'recents' && S.view !== 'soon' && S.view !== 'map') +")
sub("    row(ICON.map, 'Map', 'data-soon=\"1\" aria-disabled=\"true\"') +", "    row(ICON.map, 'Map', 'data-go=\"map\"', null, S.view === 'map') +")
sub("'<div class=\"quick\"><button class=\"soon\" data-soon=\"The map\" aria-disabled=\"true\">' + ICON.map + 'Map</button>", "'<div class=\"quick\"><button data-go=\"map\">' + ICON.map + 'Map</button>")
sub("  else if(where === 'chat'){ renderChat(); }", "  else if(where === 'chat'){ renderChat(); }\n  else if(where === 'map'){ S.pid = null; renderMap(); window.scrollTo(0, 0); }")
sub("[data-gmode],[data-shot],#shoot", "[data-gmode],[data-shot],[data-mshow],#shoot")
sub("  if(t.id === 'shoot'){ S.shot = null; return openPick(); }", "  if(t.dataset.mshow){ S.mapShow = t.dataset.mshow; S.mapPick = null; return renderMap(); }\n  if(t.id === 'shoot'){ S.shot = null; return openPick(); }")
sub("  if(t.dataset.cam || t.dataset.pid) S.from = S.view === 'home' ? 'home' : S.view === 'recents' ? 'recents' : 'list';",
    "  if(t.dataset.cam || t.dataset.pid) S.from = S.view === 'home' ? 'home' : S.view === 'recents' ? 'recents' : S.view === 'map' ? 'map' : 'list';")
sub("var PERCH_BUILD = 'perch 10 · 2026-12-04';", "var PERCH_BUILD = 'perch 11 · 2026-12-04';")
save('perch/index.html', s)

g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
a = "/* perch 10: the job chat */"
assert g.count(a) == 1
g = g.replace(a, r"""/* perch 11: the Map. A stand-in for the map library records what the page asks it to draw. */
const FAKE_L = () => {
  const rec = { maps: 0, markers: [], fits: [], views: [], tiles: [] };
  window.__L = rec;
  window.L = {
    map: (id) => { rec.maps++; const m = { setView(ll, z) { rec.views.push([ll, z]); return m; }, fitBounds(b) { rec.fits.push(b); return m; }, remove() { rec.removed = (rec.removed || 0) + 1; }, on() { return m; } }; document.getElementById(id).setAttribute('data-drawn', '1'); return m; },
    tileLayer: (u) => ({ addTo() { rec.tiles.push(u); return this; } }),
    circleMarker: (ll, o) => { const mk = { ll, o, h: {}, addTo() { rec.markers.push(mk); return mk; }, on(e, f) { mk.h[e] = f; return mk; }, fire(e) { mk.h[e] && mk.h[e](); } }; return mk; }
  };
  try { localStorage.setItem('geo:2 Birch Rd, Kettering, OH', JSON.stringify({ lat: 39.69, lon: -84.17 })); localStorage.setItem('geo:3 Cedar Ct, Vandalia, OH', JSON.stringify({ lat: 39.89, lon: -84.2 })); localStorage.setItem('geo:6 Fir Ln, Dayton, OH', JSON.stringify({ lat: 'x', lon: null })); } catch (e) {}
};
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); await pg.addInitScript(FAKE_L); pg.on('pageerror', e => errs.push('map: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('.quick [data-go="map"]').count() === 1 && await pg.locator('.tabbar [data-go="map"]').count() === 1 && await pg.locator('.tabbar .soon, .tabbar [data-what="Map"]').count() === 0, 'Map is a real door on Home and in the tab bar, no longer "Soon"');
  await pg.click('.tabbar [data-go="map"]'); await pg.waitForFunction(() => window.__L.maps === 1 && /not on the map/.test(document.getElementById('mapnote').textContent));
  const m1 = await pg.evaluate(() => ({ n: window.__L.markers.length, fills: window.__L.markers.map(m => m.o.fillColor), count: document.getElementById('mapcount').textContent, note: document.getElementById('mapnote').textContent, fits: window.__L.fits.length, cur: document.querySelector('.tabbar [data-go="map"]').getAttribute('aria-current'), view: window.Perch.state.view, wide: document.documentElement.scrollWidth <= innerWidth, h: Math.round(document.getElementById('pmap').getBoundingClientRect().height), words: /Insurance|Retail/.test(document.body.innerText) }));
  /* active = a1 (no coordinates), b2 + c3 (the shared cache), f6 (a broken cache entry), g7 (none); the here-dot makes a third marker */
  ok(m1.view === 'map' && m1.count === '2 of 5' && m1.n === 3 && m1.fits >= 1 && m1.cur === 'page', 'the map pins the active clients it has coordinates for and counts them', m1);
  ok(/^3 clients are not on the map/.test(m1.note) && m1.fills.every(c => /^#[0-9a-f]{6}$/i.test(c)), 'clients it cannot place are counted in plain words, a broken saved point is not drawn, and every pin has a real colour', m1);
  ok(m1.wide && m1.h >= 320 && !m1.words, 'the map fits a phone and the page does not scroll sideways', m1);
  await pg.evaluate(() => window.__L.markers[0].fire('click')); await pg.waitForSelector('.mapcard');
  const m2 = await pg.evaluate(() => { const c = document.querySelector('.mapcard'); return { name: c.querySelector('b').textContent, line: c.querySelector('.mi span').textContent, small: [...c.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length }; });
  ok(m2.name === 'Test Birch' && /Kettering/.test(m2.line) && m2.small === 0, 'a tap on a pin shows that client under the map with Open and camera buttons', m2);
  await pg.click('.mapcard .go'); await pg.waitForSelector('.status'); await pg.click('[data-back="1"]'); await pg.waitForSelector('#pmap');
  ok(await pg.evaluate(() => window.Perch.state.view) === 'map', 'Back from a client opened on the map returns to the map');
  await pg.click('[data-mshow="sched"]'); await pg.waitForFunction(() => document.getElementById('mapcount').textContent === '1 of 1');
  ok(await pg.locator('[data-mshow="sched"]').getAttribute('aria-pressed') === 'true' && await pg.locator('.mapcard').count() === 0, 'a filter redraws the map for that group and clears the picked client');
  ok((await pg.evaluate(() => window.__calls.inserts.length + (window.__calls.updates || []).length)) === 0, 'opening the map writes nothing');
  await pg.close(); } catch (e) { ok(false, 'the map checks could not run on this build: ' + String(e).slice(0, 140)); }
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('map2: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.click('.tabbar [data-go="map"]');
  await pg.waitForFunction(() => /could not load/.test((document.getElementById('mapnote') || {}).textContent || ''));
  ok(true, 'with no map library the page says the map could not load');
  await pg.close(); } catch (e) { ok(false, 'the no-library map check could not run on this build: ' + String(e).slice(0, 140)); }
""" + a)
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)
b = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
save(b, load(b).rstrip('\n') + "\n\n## perch 11 (4 Dec 2026) - the Map\n\n- Theo: \"keep working on completing the app\"; Map was the next Soon row. Leaflet + OpenStreetMap tiles, loaded on first use (the Cardinal app's own pair). One pin per client coloured by the six-step bar, filters Active jobs / Scheduled and in progress / Everyone, a tap shows the client under the map with Open and camera. Coordinates: `checklist.geo`, else the Cardinal app's shared `geo:<address>` localStorage cache (same origin), else Google through `/api/config`'s key, remembered in that cache. Nothing is written to a client record. Measured 4 Dec: 14 of 361 projects carry `checklist.geo`, so a device's first open looks up the rest (about 250 open jobs) once.\n- gate_perch1.mjs +9 checks against a stand-in map library; on perch 10 they report red. Not run: real tiles, the real Google lookup, a real phone.\n")
print('ok')
