// gate_1535.mjs — sw.js keeps a forever copy of CDN libraries only.
// Runs the REAL sw.js in a vm with stubbed self/caches/fetch and fires fetch events.
// Usage: node gate_1535.mjs [path/to/sw.js]   (point at main's sw.js for the negative control: must go RED)
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const swPath = process.argv[2] || path.resolve(here, '../../../../sw.js');
const src = fs.readFileSync(swPath, 'utf8');

const handlers = {};
const puts = [];
const cache = { put: (req) => { puts.push(String(req.url || req)); return Promise.resolve(); }, match: () => Promise.resolve(undefined), addAll: () => Promise.resolve() };
const ctx = {
  self: { addEventListener: (t, f) => { handlers[t] = f; }, location: { origin: 'https://app.cardinalroster.com' }, skipWaiting() {}, clients: { claim() {} }, registration: {} },
  caches: { open: () => Promise.resolve(cache), match: () => Promise.resolve(undefined), keys: () => Promise.resolve([]), delete: () => Promise.resolve(true) },
  fetch: () => Promise.resolve({ ok: true, type: 'cors', clone() { return this; }, headers: { get() { return null; } } }),
  URL, Response: class { constructor(b, o) { this.b = b; this.o = o; } }, Promise, console,
};
ctx.self.caches = ctx.caches;
vm.createContext(ctx);
vm.runInContext(src, ctx);

async function fire(url) {
  let responded = false, p = null;
  const ev = { request: { method: 'GET', url, mode: 'cors' }, respondWith(x) { responded = true; p = x; }, waitUntil() {} };
  handlers.fetch(ev);
  if (p) await p;
  await new Promise(r => setTimeout(r, 5));
  return responded;
}

let fail = 0;
function check(name, ok) { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fail++; }

const cases = [
  ['CompanyCam picture is not handled or kept', 'https://img.companycam.com/abc/photo.jpg', false],
  ['Supabase storage signed picture is not kept', 'https://yipslubcptjoarblzbpl.supabase.co/storage/v1/object/sign/photos/x.jpg', false],
  ['rainviewer weather tile is not handled or kept', 'https://tilecache.rainviewer.com/v2/radar/1/256/5/1/1/2/1_1.png', false],
  ['Google tile still never handled', 'https://tile.googleapis.com/v1/2dtiles/1/1/1', false],
  ['jsdelivr library is handled (frozen copy)', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', true],
  ['unpkg library is handled', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', true],
  ['cdnjs library is handled', 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', true],
  ['same-origin asset is handled', 'https://app.cardinalroster.com/icon-192.png', true],
];
for (const [name, url, want] of cases) {
  puts.length = 0;
  const got = await fire(url);
  const kept = puts.some(u => u === url);
  check(name, got === want && (want || !kept));
}
check('activate still spares perch-* caches', /\^perch-/.test(src));
check('marker present', src.includes('1535: the forever copy below is for the CDN libraries only'));

console.log(fail ? `RED: ${fail} failed` : 'GREEN: all passed');
process.exit(fail ? 1 : 0);
