// gate_sw_perch.mjs (build 1528): the CRM's /sw.js, on activate, keeps its own two caches and Perch's
// 'perch-*' caches, and still deletes every other old cache. CacheStorage is shared by the whole site,
// so before 1528 every new /sw.js wiped Perch's no-signal copy.
// Usage: node gate_sw_perch.mjs [path/to/sw.js]   (exit 1 on failure; run it on the pre-1528 sw.js to see it fail)
import fs from 'node:fs'; import vm from 'node:vm';
const src = fs.readFileSync(process.argv[2] || new URL('../../../../sw.js', import.meta.url), 'utf8');
const keys = ['cardinal-shell-v1', 'cardinal-data-v1', 'perch-shell-v2', 'perch-shell-v1', 'cardinal-shell-v0', 'workbox-old'];
const deleted = [], handlers = {};
const self = { addEventListener: (t, f) => { handlers[t] = f; }, clients: { claim: () => Promise.resolve() }, skipWaiting: () => Promise.resolve(), registration: { scope: '/' }, location: { origin: 'https://x' } };
const caches = { keys: () => Promise.resolve(keys.slice()), delete: (k) => { deleted.push(k); return Promise.resolve(true); } };
vm.runInNewContext(src, { self, caches, clients: self.clients, console, URL, Response: class {}, fetch: () => Promise.reject(new Error('offline')) });
let wait; handlers.activate({ waitUntil: (p) => { wait = p; } }); await wait;
const want = 'cardinal-shell-v0,workbox-old', got = deleted.sort().join(',');
const ok = got === want;
console.log(ok ? 'PASS' : 'FAIL', `sw.js activate deletes only old non-Perch caches: wanted ${want}, got ${got}`);
process.exit(ok ? 0 : 1);
