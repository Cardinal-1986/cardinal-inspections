// gate_1530: the crew link's life. (a) api/crew-wo.js: reading opens at once; photos and Complete open on the
// scheduled day (Dayton's date); no date = open; the link ends 7 days after Complete; superseded and turned-off
// links never open. (b) index.html: a work order with a live link gets "Turn off crew link", which clears crew_token
// and the document's share token.
// Run: node gate_1530.mjs [path-to-crew-wo.js] [path-to-index.html]   (the 1529 files are the negative control)
import fs from 'node:fs';
const B = String.fromCharCode(92);
const API = process.argv[2] || new URL('../../../../api/crew-wo.js', import.meta.url).href;
const IDX = process.argv[3] || new URL('../../../../index.html', import.meta.url);
let fails = 0; const ok = (c, msg, x) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (c || x === undefined ? '' : '  got: ' + JSON.stringify(x))); if (!c) fails++; };

process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
const T = '11111111-2222-3333-4444-555555555555';
const html = '<html><body><ol data-wo-photos="' + JSON.stringify([{ en: 'One', es: 'Uno' }]).replace(/"/g, '&quot;') + '"></ol></body></html>';
const dayISO = n => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() + n * 864e5));
let wo = null;
const fresh = o => Object.assign({ id: 'wo1', wo_number: 'WO-9', status: 'sent', report_id: 'r1', checkpoint_photos: [], project_id: 'p1', crew_id: 'c1', scheduled_on: null, completed_at: null, completed_on: null }, o);
globalThis.fetch = async (url, o = {}) => {
  const u = String(url), J = (b, s = 200) => ({ ok: s < 300, status: s, json: async () => b });
  if (u.includes('/crew_work_orders?crew_token')) return J(wo ? [JSON.parse(JSON.stringify(wo))] : []);
  if (u.includes('/crew_work_orders?id=eq.')) { Object.assign(wo, JSON.parse(o.body)); return J({}); }
  if (u.includes('/inspection_reports')) return J([{ html, title: 'Work Order — Roofing — Test' }]);
  if (u.includes('/crews?')) return J([{ name: 'Test' }]);
  if (u.includes('/storage/v1/object/')) return J({});
  if (u.includes('/project_photos')) return J({});
  throw new Error('unexpected ' + u);
};
const mod = await import(API.startsWith('file:') ? API : 'file:///' + API.split(B).join('/'));
const handler = mod.default;
async function call(method, body) { const out = {}; const res = { status(s){ out.s = s; return this; }, json(j){ out.j = j; return this; }, send(x){ out.b = x; return this; }, setHeader(){} };
  await handler({ method, query: { t: T }, body }, res); return out; }
const JPEG = 'data:image/jpeg;base64,' + Buffer.from('jpegbytes').toString('base64');

ok(typeof mod.opensOn === 'function' && typeof mod.linkEnded === 'function', 'opensOn and linkEnded are exported');

wo = fresh({ scheduled_on: dayISO(2) });
let r = await call('GET');
ok(r.s === 200 && /open on the job day/.test(r.b || '') && /"wait":\{/.test(r.b || ''), 'two days before the job: the work order reads, with "Photos and Complete open on the job day"', r.s);
r = await call('POST', { action: 'photo', i: 0, data: JPEG });
ok(r.s === 409 && /job day/.test((r.j || {}).error || '') && wo.checkpoint_photos.length === 0, 'before the job day: a photo is refused and nothing is saved', r);
r = await call('POST', { action: 'complete', counts: 'x' });
ok(r.s === 409 && wo.status === 'sent', 'before the job day: Complete is refused', r);

wo = fresh({ scheduled_on: dayISO(0) });
r = await call('GET');
ok(r.s === 200 && /"wait":null/.test(r.b || ''), 'on the job day: no wait, the photo buttons are there');
r = await call('POST', { action: 'photo', i: 0, data: JPEG });
ok(r.s === 200 && wo.checkpoint_photos.length === 1, 'on the job day: a photo saves', r);

wo = fresh({ scheduled_on: null });
r = await call('POST', { action: 'photo', i: 0, data: JPEG });
ok(r.s === 200, 'no scheduled date: photos are open (an unscheduled job can still be finished)', r);

wo = fresh({ status: 'completed', completed_at: new Date(Date.now() - 6 * 864e5).toISOString() });
r = await call('GET');
ok(r.s === 200, '6 days after Complete: the link still opens (read only)', r.s);
wo = fresh({ status: 'completed', completed_at: new Date(Date.now() - 8 * 864e5).toISOString() });
r = await call('GET');
ok(r.s === 404 && /no longer available/.test(r.b || ''), '8 days after Complete: the link has ended', r.s);
wo = fresh({ status: 'completed', completed_at: null, completed_on: dayISO(-10) });
r = await call('GET');
ok(r.s === 404, 'marked completed in the CRM 10 days ago (completed_on only): ended too', r.s);

wo = fresh({ status: 'superseded' });
r = await call('GET');
ok(r.s === 404, 'given to another crew (superseded): the old link does not open', r.s);
wo = null;   // Turn off cleared crew_token: no row answers the old token
r = await call('GET');
ok(r.s === 404, 'turned off (no row for the token): the link does not open', r.s);

// (b) the CRM
const src = fs.readFileSync(IDX, 'utf8');
ok(/\.select\('report_id,status,sent_at,sent_via,sent_to,completed_on,crew_token'\)/.test(src), 'the client page reads crew_token with the work orders');
ok(/isWO && wo && wo\.crew_token \? '<button class="chipbtn" data-act="wooff"/.test(src) && />Turn off crew link<\/button>/.test(src), 'a work order with a live link shows "Turn off crew link" (and only then)');
const h = src.indexOf("if(act === 'wooff'){");
const hb = h > 0 ? src.slice(h, h + 600) : '';
ok(/update\(\{ crew_token: null \}\)\.eq\('report_id', id\)/.test(hb) && /db\.update\(id, \{ share_token: null \}\)/.test(hb) && /await reload\(\)/.test(hb), 'Turn off clears crew_token and the document share token, then redraws', hb.slice(0, 120));
ok(/\{ b: 1530, d:'2026-12-07'/.test(src) && /build 1530</.test(src), "What's New and the build stamp say 1530");

console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
