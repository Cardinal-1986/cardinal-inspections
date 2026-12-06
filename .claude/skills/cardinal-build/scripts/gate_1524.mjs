// gate_1524: the crew link saves each checkpoint photo as a project_photos row (Perch), retake replaces, Complete stays locked.
// Run: node gate_1524.mjs [path-to-crew-wo.js]  (the 1522 file is the negative control: it fails "retake replaces")
const P = process.argv[2] || new URL('../../../../api/crew-wo.js', import.meta.url).href;
process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
const T = '11111111-2222-3333-4444-555555555555';
const steps = [{en:'Before you start: every side', es:''},{en:'OSB down: nailing', es:''},{en:'Antenna down', es:''}];
const html = '<html><head></head><body><ol data-wo-photos="' + JSON.stringify(steps).replace(/"/g,'&quot;') + '"></ol></body></html>';
const db = { wo: { id:'wo1', wo_number:'WO-9', status:'sent', report_id:'r1', checkpoint_photos:[], project_id:'p1', crew_id:'c1' }, photos: [], deletes: [], uploads: [] };
globalThis.fetch = async (url, o = {}) => {
  const m = o.method || 'GET', u = String(url);
  const J = (b, s=200) => ({ ok: s<300, status: s, json: async () => b });
  if (u.includes('/storage/v1/object/photos/')) { db.uploads.push(u.split('/photos/')[1]); return J({}); }
  if (u.includes('/crew_work_orders?crew_token')) return J([JSON.parse(JSON.stringify(db.wo))]);
  if (u.includes('/crew_work_orders?id=eq.')) { Object.assign(db.wo, JSON.parse(o.body)); return J({}); }
  if (u.includes('/inspection_reports')) return J([{ html, title: 'Work Order — Roofing — Test crew' }]);
  if (u.includes('/crews?')) return J([{ name: 'Test crew' }]);
  if (u.includes('/project_photos') && m === 'POST') { db.photos.push(JSON.parse(o.body)); return J({}, 201); }
  if (u.includes('/project_photos') && m === 'DELETE') { const sp = decodeURIComponent(u.split('storage_path=eq.')[1]); db.deletes.push(sp); db.photos = db.photos.filter(x => x.storage_path !== sp); return J({}); }
  throw new Error('unexpected ' + m + ' ' + u);
};
const { default: handler } = await import(P.startsWith('file:') ? P : 'file:///' + P.split(String.fromCharCode(92)).join('/'));
async function call(method, body) { let out = {}; const res = { status(s){ out.s=s; return this; }, json(j){ out.j=j; return this; }, send(x){ out.b=x; return this; }, setHeader(){} };
  await handler({ method, query: { t: T }, body }, res); return out; }
const img = 'data:image/jpeg;base64,' + Buffer.from('fakejpeg').toString('base64');
let fails = 0; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
let r = await call('POST', { action:'photo', i:0, data: img });
ok(r.s === 200, 'photo 0 saved (' + r.s + ' ' + JSON.stringify(r.j) + ')');
const p0 = db.photos[0] || {};
ok(p0.project_id === 'p1' && /^projects\/p1\//.test(p0.storage_path || ''), 'row on the job, path under projects/<job>/');
ok(p0.source === 'camera' && p0.taken_by === 'Test crew' && /Before you start/.test(p0.caption || ''), 'camera source, crew as taker, checkpoint caption');
ok(p0.shot_key === 'roofing.old-roof-all-slopes' && p0.stage_mark === 'before', 'roofing shot key + before mark');
r = await call('POST', { action:'complete', counts:'x' });
ok(r.s === 409, 'Complete refused with 2 checkpoints missing');
const first = p0.storage_path;
await new Promise(z => setTimeout(z, 5));
r = await call('POST', { action:'photo', i:0, data: img });
ok(db.photos.length === 1 && db.photos[0].storage_path !== first && db.deletes.includes(first), 'retake replaces the earlier row');
await call('POST', { action:'photo', i:1, data: img }); await call('POST', { action:'photo', i:2, data: img });
ok(db.photos.find(x => /Antenna/.test(x.caption)).shot_key === null, 'unmatched checkpoint gets no shot key');
r = await call('POST', { action:'complete', counts:'53 sheets' });
ok(r.s === 200 && db.wo.status === 'completed', 'Complete accepted once all photos are in');
console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
