// gate_1526: (a) the crew link refuses Complete when the work order has no photo checklist;
// (b) Book & brief's woInsLine reads liability + workers' comp from crew_docs (missing / expired / current / unreadable).
// Run: node gate_1526.mjs [path-to-crew-wo.js] [path-to-index.html]   (1525 files are the negative control)
import fs from 'node:fs';
const B = String.fromCharCode(92);
const API = process.argv[2] || new URL('../../../../api/crew-wo.js', import.meta.url).href;
const IDX = process.argv[3] || new URL('../../../../index.html', import.meta.url);
let fails = 0; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };

// (a) crew link, mocked Supabase
process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
const T = '11111111-2222-3333-4444-555555555555';
let html = '<html><body><p>no checklist here</p></body></html>';
const wo = { id:'wo1', wo_number:'WO-9', status:'sent', report_id:'r1', checkpoint_photos:[], project_id:'p1', crew_id:'c1' };
globalThis.fetch = async (url, o = {}) => {
  const u = String(url), J = (b, s=200) => ({ ok: s<300, status: s, json: async () => b });
  if (u.includes('/crew_work_orders?crew_token')) return J([JSON.parse(JSON.stringify(wo))]);
  if (u.includes('/crew_work_orders?id=eq.')) { Object.assign(wo, JSON.parse(o.body)); return J({}); }
  if (u.includes('/inspection_reports')) return J([{ html, title: 'Work Order — Roofing — Test' }]);
  if (u.includes('/crews?')) return J([{ name: 'Test' }]);
  throw new Error('unexpected ' + u);
};
const { default: handler } = await import(API.startsWith('file:') ? API : 'file:///' + API.split(B).join('/'));
async function call(body) { const out = {}; const res = { status(s){ out.s=s; return this; }, json(j){ out.j=j; return this; }, send(x){ out.b=x; return this; }, setHeader(){} };
  await handler({ method:'POST', query:{ t:T }, body }, res); return out; }
let r = await call({ action:'complete', counts:'x' });
ok(r.s === 409 && wo.status === 'sent', 'no checklist: Complete refused (' + r.s + ' ' + JSON.stringify(r.j) + ')');
html = '<html><body><ol data-wo-photos="' + JSON.stringify([{en:'One',es:''}]).replace(/"/g,'&quot;') + '"></ol></body></html>';
r = await call({ action:'complete', counts:'x' });
ok(r.s === 409 && /missing/.test(r.j.error), 'with a checklist and no photo: still refused as missing');
wo.checkpoint_photos = [{ i:0, path:'p', at:'t' }];
r = await call({ action:'complete', counts:'53' });
ok(r.s === 200 && wo.status === 'completed', 'with the photo in: Complete accepted');

// (b) woInsLine, pulled from index.html and run as the page runs it
const src = fs.readFileSync(IDX, 'utf8');
const a = src.indexOf('function woInsLine(c, docs){');
ok(a > 0, 'woInsLine present in index.html');
if (a > 0) {
  const e = src.indexOf('\n}\n', a) + 2;
  const esc = src.slice(src.indexOf('function woEsc(s){'), src.indexOf('\n}\n', src.indexOf('function woEsc(s){')) + 2);
  const f = new Function(esc + '\n' + src.slice(a, e) + '\nreturn woInsLine;')();
  // LOCAL dates: a UTC date is already tomorrow here every evening
  const c = { id:'k1' }, iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  ok(f(c, null) === '', 'unreadable docs: says nothing');
  ok(/no liability on file, no workers/.test(f(c, [])), 'nothing on file: both named');
  ok(/liability expired/.test(f(c, [{crew_id:'k1',kind:'gl',expires_on:iso(-3),uploaded_at:'1'},{crew_id:'k1',kind:'wc',expires_on:iso(90),uploaded_at:'1'}])), 'expired liability flagged');
  ok(/Liability and workers/.test(f(c, [{crew_id:'k1',kind:'gl',expires_on:iso(0),uploaded_at:'1'},{crew_id:'k1',kind:'wc',expires_on:null,uploaded_at:'1'}])), 'current through today: on file');
  ok(/expired/.test(f(c, [{crew_id:'k1',kind:'gl',expires_on:iso(90),uploaded_at:'1'},{crew_id:'k1',kind:'gl',expires_on:iso(-1),uploaded_at:'2'},{crew_id:'k1',kind:'wc',expires_on:iso(90),uploaded_at:'1'}])), 'newest upload wins');
  ok(/no liability/.test(f(c, [{crew_id:'other',kind:'gl',expires_on:iso(90),uploaded_at:'1'}])), "another crew's certificate does not count");
}
console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
