// gate_1528: Google's map picture under the CRM's four Leaflet maps (Quick Inspection, Crew Dispatch, Punch, Route).
// Runs the real cr-gtiles block from index.html in Chromium with Leaflet 1.9.4, Google's endpoints faked by routes.
// Run: node gate_1528.mjs [index.html]   Env: PW_HOME (holds node_modules/playwright-core), PW_CHROME (chromium).
// The 1527 index.html is the negative control (no cr-gtiles block, the four maps still on the free tiles).
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const require = createRequire(path.join(process.env.PW_HOME || process.cwd(), 'x.js'));
const { chromium } = require('playwright-core');
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  got: ' + JSON.stringify(x))); if (!c) fails++; };

// static: the four maps call crGTiles and no longer load the free tiles themselves
const OSM = "'https://tile.openstreetmap.org/{z}/{x}/{y}.png'";
ok(/crGTiles\(qiMap\)/.test(src) && /crGTiles\(dmap\)/.test(src) && (src.match(/crGTiles\(map\);/g) || []).length === 2, 'the four maps (qiMap, dmap, Punch map, Route map) call crGTiles');
const osmUses = src.split(OSM).length - 1;
ok(osmUses === 1, 'the free tiles are loaded in one place only - crGTiles\'s fallback (the storm map uses its own {s}. URL)', osmUses);
const m = /<script id="cr-gtiles">([\s\S]*?)<\/script>/.exec(src);
ok(!!m, 'cr-gtiles block present');
if (!m) { console.log('RED ' + fails); process.exit(1); }

const page0 = `<!doctype html><html><head><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script></head><body>
<div id="a" style="width:600px;height:400px"></div><div id="b" style="width:600px;height:400px"></div>
<script>window.CardinalMaps = { loadConfig: function(){ return Promise.resolve(window.__KEY); } };</script>
<script>${m[1]}</script></body></html>`;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME });
async function run(mode){
  const ctx = await browser.newContext(); const pg = await ctx.newPage(); const seen = { sess: [], tiles: [], view: 0, osm: 0 };
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.route('https://tile.googleapis.com/**', async r => { const u = new URL(r.request().url());
    if (u.pathname === '/v1/createSession') { const b = JSON.parse(r.request().postData() || '{}'); seen.sess.push(b.mapType + '|' + u.searchParams.get('key'));
      if (mode === 'off') return r.fulfill({ status: 403, body: '{"error":{"message":"Map Tiles API has not been used"}}', contentType: 'application/json' });
      return r.fulfill({ json: { session: b.mapType === 'satellite' ? 'SAT1' : 'ROAD1', expiry: '9999999999', tileWidth: 512, tileHeight: 512, imageFormat: 'png' } }); }
    if (u.pathname.startsWith('/v1/2dtiles/')) { seen.tiles.push(u.searchParams.get('session') + '|' + u.searchParams.get('key')); return r.fulfill({ body: PNG, contentType: 'image/png' }); }
    if (u.pathname === '/tile/v1/viewport') { seen.view++; return r.fulfill({ json: { copyright: 'Map data ©2026 Google', maxZoomRects: [] } }); }
    return r.fulfill({ status: 404, body: '' }); });
  await pg.route('https://tile.openstreetmap.org/**', r => { seen.osm++; return r.fulfill({ body: PNG, contentType: 'image/png' }); });
  await pg.setContent(page0, { waitUntil: 'load' });
  await pg.evaluate((k) => { window.__KEY = k; }, mode === 'nokey' ? '' : 'TESTKEY');
  const out = await pg.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const A = L.map('a').setView([39.7589, -84.1916], 12);                                  // Quick Inspection / Route style: attribution control on
    const B = L.map('b', { attributionControl: false }).setView([39.7589, -84.1916], 11);   // Dispatch / Punch style: off
    crGTiles(A); crGTiles(B); await wait(1500);
    const attr = el => (el.querySelector('.leaflet-control-attribution') || {}).textContent || '';
    const layers = el => [...el.querySelectorAll('.leaflet-control-layers-base label')].map(l => l.textContent.trim()).join('|');
    const r = { aAttr: attr(document.getElementById('a')), bAttr: attr(document.getElementById('b')), aLayers: layers(document.getElementById('a')),
      aImg: (document.querySelector('#a .leaflet-tile') || {}).src || '' };
    const sat = [...document.querySelectorAll('#a .leaflet-control-layers-base input')][1];
    if (sat) { sat.click(); await wait(1200); r.satImg = [...document.querySelectorAll('#a .leaflet-tile')].map(i => i.src).find(s => /session=SAT1/.test(s)) || ''; }
    A.remove(); await wait(600);   // a map closed before its session lands must not throw
    return r; });
  await ctx.close(); return { out, seen, errs };
}

const on = await run('on');
ok(on.seen.sess.length === 2 && on.seen.sess.includes('roadmap|TESTKEY') && on.seen.sess.includes('satellite|TESTKEY'), 'one Map session and one Satellite session for the page, shared by both maps', on.seen.sess);
ok(/2dtiles\/\d+\/\d+\/\d+\?session=ROAD1&key=TESTKEY$/.test(on.out.aImg), 'the map picture is Google\'s 2D tiles with the session', on.out.aImg);
ok(on.seen.osm === 0, 'no free-map tiles when Google answers', on.seen.osm);
ok(/Google Maps/.test(on.out.aAttr) && /Map data ©2026 Google/.test(on.out.aAttr) && !/OpenStreetMap|Leaflet/.test(on.out.aAttr), 'attribution: "Google Maps" and Google\'s copyright line (no OSM, no Leaflet prefix)', on.out.aAttr);
ok(/Google Maps/.test(on.out.bAttr) && /©2026 Google/.test(on.out.bAttr), 'a map built with attributionControl:false (Dispatch, Punch) still shows Google\'s credit', on.out.bAttr);
ok(on.out.aLayers === 'Map|Satellite', 'Map and Satellite to pick from', on.out.aLayers);
ok(/session=SAT1&key=TESTKEY/.test(on.out.satImg || ''), 'picking Satellite loads the satellite session\'s tiles', on.out.satImg);
ok(on.seen.view >= 2, 'the copyright line comes from Google\'s viewport lookup', on.seen.view);
ok(on.errs.length === 0, 'no page errors (incl. a map removed mid-session)', on.errs);

const off = await run('off');
ok(off.seen.tiles.length === 0 && off.seen.osm > 0 && /OpenStreetMap/.test(off.out.aAttr) && /OpenStreetMap/.test(off.out.bAttr), 'Map Tiles API off (403): the free map shows with its credit, so pins still have a map', { osm: off.seen.osm, a: off.out.aAttr });
ok(off.errs.length === 0, 'no page errors when Google refuses', off.errs);
const nk = await run('nokey');
ok(nk.seen.sess.length === 0 && nk.seen.osm > 0, 'no key: no Google call, the free map shows', nk.seen);

await browser.close();
console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
