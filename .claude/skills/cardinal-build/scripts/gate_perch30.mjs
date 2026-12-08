// gate_perch30.mjs — perch 30: api/perch-cc.js's three new questions (list, cc_id, install_id), against a faked
// Supabase (fetch is replaced; nothing leaves this machine). Usage: node gate_perch30.mjs [path-to-perch-cc.js]
// Every fixture below is made up: no real client, address or job.
import path from 'path';
import { pathToFileURL } from 'url';

const file = path.resolve(process.argv[2] || 'api/perch-cc.js');
process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-test';
let fails = 0, n = 0;
const ok = (c, what, d) => { n++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + what + (!c && d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 400) : '')); };

const JOBS = [
  { id: '9001', name: 'Testcase Insurance Roof', address: '12 Example Ln, Faketown, OH 45000', cc_created_at: '2025-06-01T00:00:00Z' },
  { id: '9002', name: 'Empty job', address: '40 Nowhere Rd, Faketown, OH 45000', cc_created_at: '2025-05-01T00:00:00Z' },
  { id: '9003', name: 'Sample Siding', address: '77 Sample St, Othertown, OH 45999', cc_created_at: '2024-01-01T00:00:00Z' },
  { id: '9004', name: 'Twin A', address: '5 Double Ct, Faketown, OH 45000', cc_created_at: '2024-01-01T00:00:00Z' },
  { id: '9005', name: 'Twin B', address: '5 Double Ct, Faketown, OH 45000', cc_created_at: '2024-01-01T00:00:00Z' }
];
const PHOTOS = { '9001': [{ id: '111', captured_at: '2025-06-02T00:00:00Z', description: 'Retail roof done', creator_name: 'Tester' }, { id: '112', captured_at: '2025-06-01T00:00:00Z', description: 'ridge', creator_name: 'Tester' }], '9002': [], '9003': [{ id: '131', captured_at: '2024-01-02T00:00:00Z', description: '', creator_name: 'T' }], '9004': [], '9005': [] };
const INSTALLS = { 'pi-1': { street: '12 Example Ln', city: 'Faketown', state: 'OH', zip: '45000' }, 'pi-2': { street: '5 Double Ct', city: 'Faketown', state: 'OH', zip: '45000' }, 'pi-3': { street: '1 Lonely Way', city: 'Faketown', state: 'OH', zip: '45000' } };
let ADMIN = false, CALLS = [];
const json = (body, status = 200, headers = {}) => ({ ok: status < 400, status, headers: { get: k => headers[k.toLowerCase()] || null }, json: async () => body });

globalThis.fetch = async (url, opt = {}) => {
  const u = decodeURIComponent(String(url)); CALLS.push(u);
  if (u.includes('/auth/v1/user')) return json({ email: ADMIN ? 'theo@cardinalrenovations.net' : 'curtis@cardinalrenovations.net' });
  if (u.includes('/rest/v1/team_profiles')) return json([{ role: 'production' }]);
  if (u.includes('/storage/v1/object/sign/photos')) { const b = JSON.parse(opt.body); return json(b.paths.map(p => ({ path: p, signedURL: '/object/sign/photos/' + p + '?token=x' }))); }
  if (u.includes('/rest/v1/companycam_photos')) {
    const pid = (u.match(/project_id=eq\.([^&]+)/) || [])[1]; const l = PHOTOS[pid] || [];
    if (opt.method === 'HEAD') return json(null, 200, { 'content-range': '*/' + l.length });
    return json(l, 200, { 'content-range': '0-' + (l.length - 1) + '/' + l.length });
  }
  if (u.includes('/rest/v1/companycam_projects')) {
    let m;
    if ((m = u.match(/id=eq\.([^&]+)/))) return json(JOBS.filter(j => j.id === m[1]));
    if ((m = u.match(/address=ilike\.(\d+) \*/))) return json(JOBS.filter(j => j.address.startsWith(m[1] + ' ')));
    let l = JOBS.slice();
    if ((m = u.match(/or=\(name\.ilike\.\*([^,]+)\*,/))) { const w = m[1].replace(/\*/g, ' ').toLowerCase(); l = l.filter(j => (j.name + ' ' + j.address).toLowerCase().includes(w)); }
    const off = +(u.match(/offset=(\d+)/) || [0, 0])[1], lim = +(u.match(/limit=(\d+)/) || [0, 40])[1];
    return json(l.slice(off, off + lim));
  }
  if (u.includes('/rest/v1/past_installs')) { const id = (u.match(/id=eq\.([^&]+)/) || [])[1]; return json(INSTALLS[id] ? [INSTALLS[id]] : []); }
  if (u.includes('/rest/v1/projects')) return json([]);
  return json({ error: 'unexpected ' + u }, 500);
};

const { default: handler } = await import(pathToFileURL(file).href);
async function call(body, auth = 'Bearer tok') {
  const res = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  CALLS = []; await handler({ method: 'POST', headers: { authorization: auth }, body }, res); return res;
}

// list, as a non-admin
let r = await call({ list: true });
ok(r.code === 200 && r.body.ok, 'list answers 200', r.body);
const ids = (r.body.jobs || []).map(j => j.id);
ok(JSON.stringify(ids) === JSON.stringify(['9001', '9003']), 'list keeps only jobs with photos, newest first', ids);
ok((r.body.jobs || []).every(j => j.name === ''), 'a non-admin gets no job names', r.body.jobs);
ok((r.body.jobs || [])[0] && r.body.jobs[0].photos === 2, 'list carries the photo count', r.body.jobs);
ok(r.body.next === null, 'a short page has no next page', r.body.next);
// list, as an admin: names, cleaned of the two words
ADMIN = true; r = await call({ list: true });
const j1 = (r.body.jobs || [])[0] || {};
ok(j1.name === 'Testcase Roof', 'an admin gets the name, without "Insurance"', j1.name);
ok(!/insurance|retail/i.test(JSON.stringify(r.body)), 'the two words appear nowhere in the list answer');
ADMIN = false;
// search
r = await call({ list: true, q: 'sample' });
ok(JSON.stringify((r.body.jobs || []).map(j => j.id)) === '["9003"]', 'search by address/name finds the one job', r.body.jobs);
r = await call({ list: true, q: 'x)(,name.eq.1' });
const orq = (CALLS.find(c => c.includes('or=(')) || '').split('or=(')[1] || '';
ok(r.code === 200 && (orq.match(/,/g) || []).length === 1 && (orq.match(/\(/g) || []).length === 0, 'search text cannot add a filter: no comma or bracket of its own reaches the or= clause', orq);
// one job
r = await call({ cc_id: '9001' });
ok(r.code === 200 && r.body.linked && r.body.photos.length === 2, 'cc_id: the job\'s photos with links', r.body);
ok(r.body.photos && r.body.photos[0].full.includes('cc/111.jpg') && r.body.photos[0].thumb.includes('cc/111-t.jpg'), 'links point at Cardinal\'s own copies');
ok(r.body.photos && r.body.photos[0].caption === '', 'a caption with "Retail" is dropped', r.body.photos && r.body.photos[0]);
ok(!JSON.stringify(r.body).includes('svc-test'), 'the service key is never in an answer');
r = await call({ cc_id: '0000' }); ok(r.code === 404, 'cc_id: an unknown job is 404', r.code);
r = await call({ cc_id: '../x' }); ok(r.code === 400, 'cc_id: a bad id is 400', r.code);
// a Past job
r = await call({ install_id: 'pi-1' });
ok(r.code === 200 && r.body.linked && r.body.match === 'street' && r.body.photos.length === 2, 'install_id: the one job at the same street and town', r.body);
ok(CALLS.some(c => c.includes('/rest/v1/past_installs') ), 'install_id: the past job is read (with the caller\'s token)');
r = await call({ install_id: 'pi-2' });
ok(r.code === 200 && r.body.linked === false && r.body.several === 2, 'install_id: two jobs at the address answer linked:false, several:2', r.body);
r = await call({ install_id: 'pi-3' });
ok(r.code === 200 && r.body.linked === false && !r.body.several, 'install_id: no job answers linked:false', r.body);
r = await call({ install_id: 'nope' }); ok(r.code === 404, 'install_id: a past job the caller cannot read is 404', r.code);
// the gate
r = await call({ list: true }, ''); ok(r.code === 401, 'no sign-in is 401', r.code);
// the client path still answers as before
r = await call({ project_id: 'abc' }); ok(r.code === 404, 'project_id path unchanged: a client not found is 404', r.code);

console.log((fails ? 'RED: ' + fails + ' of ' + n + ' failed' : 'GREEN: all ' + n + ' passed'));
process.exit(fails ? 1 : 0);
