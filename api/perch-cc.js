// /api/perch-cc.js
// Perch 20 (6 Dec 2026): one client's CompanyCam history for Perch, read-only.
//
// WHO. The same gate as companycam-job: a signed-in Cardinal staff member, and the client row read with the CALLER's
// own token, so the database's projects policy (full access, the rep's own clients) decides. This route never
// re-implements it. A non-admin may only see a CompanyCam job at the client's own street (the same rail).
//
// WHAT. The client's linked CompanyCam job (checklist.cc_project_id, as companycam-job maps it), its photos from the
// mirror (read with the service key, as companycam-job does), and for each one four-hour signed links to the copies
// kept in Cardinal's own storage: cc/<id>-t.jpg (the tile) and cc/<id>.jpg. A photo whose copy is missing is listed
// under `missing` (no link), so Perch can ask the old route for it while CompanyCam still answers.
//
// NOT LINKED. Few clients carry cc_project_id, so for one that does not, the CompanyCam job at the same street (the
// same reduction companycam-job uses) AND the same town (the zip when both addresses have one, else the town name) is
// used, but only when there is exactly one; none or several answer linked: false (several: how many), and the office
// links the right one. Nothing is written. The rail above holds: it is the client's own street.
//
// NEVER. No key, token or service URL is printed, logged or returned; the links end in four hours; no location.
//
// PERCH 30 (7 Dec 2026, Theo: "Perch list, no CRM"). Three more questions, same gate (signed-in staff):
//   { list: true, q, offset }  the CompanyCam jobs, newest first, searchable by name or address, only jobs with
//                              photos, with how many each has. The job NAME goes to Theo and Joan only (it is often a
//                              client's name); everyone else gets the address, the date and the count, as Past jobs.
//   { cc_id }                  one CompanyCam job's photos. Every staff member may open one, as every staff member
//                              may open every Past job.
//   { install_id }             a Past job's photos: the past_installs row read with the CALLER's token, then the one
//                              CompanyCam job at the same street and town (none or several: linked: false).
// Nothing is written and nothing is created in the CRM.
//
// PERCH 36 (16 Dec 2026, Theo: "How come perch doesnt have the photos from company cam?"). { counts: true } answers,
// for every client the CALLER can read (their own token, so the projects policy decides), how many CompanyCam photos
// its job has and when the newest was taken. The job is found exactly as for one client below: the linked job, else
// the one job at the same street and town; a non-admin's linked job must be at the client's street. Counts come from
// perch_cc_stats() (perch/04_cc_stats.sql), readable by the service key only. Nothing is written.
//
// PERCH 37 (16 Dec 2026, Theo: "Can you merge jobs? If duplicates?" ... "yes"). CompanyCam often holds one house two or
// more times (an empty duplicate, or the photos split between them). A client, a Past job and the counts now take EVERY
// CompanyCam job at the same street and town (plus the linked job), and their photos are read together, newest first.
// Nothing in CompanyCam is changed. Street spellings (Avenue/Ave ...) match through streetKey in companycam-job.js.
import { isStaff } from './_staff.js';
// perch 22: the street and town rules live in companycam-job.js, so this route, that one and Ask use the same two
import { sameStreet, sameTown } from './companycam-job.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://yipslubcptjoarblzbpl.supabase.co').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || 'sb_publishable_aGsug3EBJjHX90BLKd5bLQ_zryUMqNZ').trim();
const FALLBACK_ADMINS = ['theo@cardinalrenovations.net', 'joan@cardinalrenovations.net'];
const TTL = 14400;
const MAX_PHOTOS = 300;
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const PAGE = 40;
// perch 22's rule, also on a job's name: the two words never reach a Perch screen
const clean = t => String(t || '').replace(/\b(insurance|retail)\b/gi, '').replace(/\s{2,}/g, ' ').replace(/^[\s\-–,·]+|[\s\-–,·]+$/g, '').trim();

function rest(path, key, bearer, extra) {
  return fetch(SUPABASE_URL + '/rest/v1/' + path, { headers: Object.assign({ apikey: key, Authorization: 'Bearer ' + bearer }, extra || {}) });
}

function parseCk(raw) {
  if (raw && typeof raw === 'object') return raw;
  try { return JSON.parse(raw || '{}') || {}; } catch (e) { return {}; }
}

// signed links for many paths at once (100 a request); a path with no file comes back with an error and no link
async function signAll(paths, service) {
  const out = {};
  for (let i = 0; i < paths.length; i += 100) {
    const part = paths.slice(i, i + 100);
    const r = await fetch(SUPABASE_URL + '/storage/v1/object/sign/photos', {
      method: 'POST',
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: TTL, paths: part })
    });
    if (!r.ok) continue;
    const rows = await r.json();
    (Array.isArray(rows) ? rows : []).forEach((x, k) => {
      const p = (x && x.path) || part[k];
      if (x && x.signedURL && !x.error) out[p] = SUPABASE_URL + '/storage/v1' + x.signedURL;
    });
  }
  return out;
}

// perch 30: one job's photos and their links, shared by the client, the Past job and the CompanyCam jobs list
// perch 22: with how many the job has, so Perch can say when only the newest MAX_PHOTOS were read
async function photosOf(ccIds, service) {
  const ids = [].concat(ccIds).map(String).filter(x => ID.test(x));   /* perch 37: one job or several, read together */
  if (!ids.length) return { total: 0, photos: [], missing: [] };
  const ph = await rest('companycam_photos?project_id=in.(' + ids.map(encodeURIComponent).join(',') + ')&select=id,captured_at,description,creator_name&order=captured_at.desc&limit=' + MAX_PHOTOS, service, service, { Prefer: 'count=exact' });
  if (!ph.ok) return null;
  const cr = (ph.headers && typeof ph.headers.get === 'function' ? ph.headers.get('content-range') : '') || '';
  const rows = (await ph.json()).filter(p => p && ID.test(String(p.id)));
  const paths = [];
  rows.forEach(p => { paths.push('cc/' + p.id + '-t.jpg', 'cc/' + p.id + '.jpg'); });
  const signed = paths.length ? await signAll(paths, service) : {};
  const photos = [], missing = [];
  rows.forEach(p => {
    const full = signed['cc/' + p.id + '.jpg'], thumb = signed['cc/' + p.id + '-t.jpg'];
    const cap = String(p.description || ''), base = { id: String(p.id), at: p.captured_at || null, caption: /insurance|retail/i.test(cap) ? '' : cap, by: p.creator_name || '' };   // perch 22: never the two words
    if (full) photos.push(Object.assign(base, { thumb: thumb || full, full }));
    else missing.push(base);
  });
  return { total: Number(cr.split('/')[1]) || rows.length, photos, missing };
}

// perch 30: how many photos one job has (a HEAD count; the two tables have no foreign key to embed a count through)
async function countOf(ccId, service) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/companycam_photos?project_id=eq.' + encodeURIComponent(ccId) + '&select=id', { method: 'HEAD', headers: { apikey: service, Authorization: 'Bearer ' + service, Prefer: 'count=exact' } });
  const cr = (r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-range') : '') || '';
  return r.ok ? (Number(cr.split('/')[1]) || 0) : 0;
}

// perch 30: the CompanyCam jobs, newest first, a page at a time; jobs with no photos are left out
async function listJobs(body, isAdmin, service) {
  const q = String(body.q || '').replace(/[^A-Za-z0-9 #.'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  const offset = Math.max(0, Math.min(5000, parseInt(body.offset, 10) || 0));
  let path = 'companycam_projects?select=id,name,address,cc_created_at&order=cc_created_at.desc.nullslast&offset=' + offset + '&limit=' + PAGE;
  if (q) { const w = '*' + q.replace(/ /g, '*') + '*'; path += '&or=' + encodeURIComponent('(name.ilike.' + w + ',address.ilike.' + w + ')'); }
  const r = await rest(path, service, service);
  if (!r.ok) return null;
  const rows = (await r.json()).filter(p => p && ID.test(String(p.id)));
  const counts = await Promise.all(rows.map(p => countOf(String(p.id), service)));
  const jobs = [];
  rows.forEach((p, i) => { if (counts[i] > 0) jobs.push({ id: String(p.id), name: isAdmin ? clean(p.name) : '', address: clean(p.address), at: p.cc_created_at || null, photos: counts[i] }); });
  return { jobs, next: rows.length === PAGE ? offset + PAGE : null };
}

// perch 30: the CompanyCam jobs at an address's street and town; perch 37: all of them (duplicates are read together)
async function jobAt(address, service) {
  const num = (String(address || '').match(/^\s*(\d+)/) || [])[1];
  let found = [];
  if (num) {
    const r = await rest('companycam_projects?address=ilike.' + encodeURIComponent(num + ' *') + '&select=id,address&limit=200', service, service);
    if (r.ok) found = (await r.json()).filter(p => p && ID.test(String(p.id)) && sameStreet(p.address, address) && sameTown(p.address, address));
  }
  return { ids: found.map(p => String(p.id)) };
}

// perch 36: every row of a read, a page of 1000 at a time (the API answers at most 1000 rows a request)
async function readAll(path, key, bearer, post) {
  let out = [];
  for (let off = 0; off < 20000; off += 1000) {
    const url = SUPABASE_URL + '/rest/v1/' + path + (path.indexOf('?') === -1 ? '?' : '&') + 'offset=' + off + '&limit=1000';
    const r = post
      ? await fetch(url, { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json' }, body: '{}' })
      : await fetch(url, { headers: { apikey: key, Authorization: 'Bearer ' + bearer } });
    if (!r.ok) return null;
    const rows = await r.json();
    if (!Array.isArray(rows)) return null;
    out = out.concat(rows);
    if (rows.length < 1000) break;
  }
  return out;
}
const houseNo = a => (String(a || '').match(/^\s*(\d+)/) || [])[1] || '';

// perch 36: { client id: { n, last } } for the caller's clients that have a CompanyCam job with photos
async function countsFor(token, isAdmin, service) {
  const clients = await readAll('projects?select=id,address,checklist&order=id', SUPABASE_ANON_KEY, token);
  const jobs = await readAll('companycam_projects?select=id,address&order=id', service, service);
  const stats = await readAll('rpc/perch_cc_stats?order=project_id', service, service, true);
  if (!clients || !jobs || !stats) return null;
  const byId = {}, byNo = {}, st = {};
  jobs.forEach(j => {
    if (!j || !ID.test(String(j.id))) return;
    byId[String(j.id)] = j;
    const n = houseNo(j.address);
    if (n) (byNo[n] = byNo[n] || []).push(j);
  });
  stats.forEach(x => { if (x && x.project_id != null) st[String(x.project_id)] = x; });
  const out = {};
  clients.forEach(c => {
    if (!c || !c.id) return;
    const ids = {};
    const ccId = String(parseCk(c.checklist).cc_project_id || '').trim();
    if (ccId) { const j = byId[ccId]; if (j && (isAdmin || sameStreet(j.address, c.address))) ids[ccId] = 1; }
    const n = houseNo(c.address);
    if (n) (byNo[n] || []).forEach(j => { if (sameStreet(j.address, c.address) && sameTown(j.address, c.address)) ids[String(j.id)] = 1; });
    let tot = 0, last = '';   /* perch 37: every job at the house, added together */
    Object.keys(ids).forEach(k => { const x = st[k]; if (!x) return; tot += Number(x.n) || 0; if (x.last && String(x.last) > last) last = String(x.last); });
    if (tot > 0) out[String(c.id)] = { n: tot, last: last || null };
  });
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return; }
  const service = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!service) { res.status(500).json({ error: 'Not configured' }); return; }
  try {
    // ---- 1) signed in, and staff ----
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) { res.status(401).json({ error: 'Sign in required' }); return; }
    const who = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
    if (!who.ok) { res.status(401).json({ error: 'Invalid session' }); return; }
    const caller = await who.json();
    const email = ((caller && caller.email) || '').toLowerCase();
    if (!email) { res.status(401).json({ error: 'Invalid session' }); return; }
    if (!isStaff(email)) { res.status(403).json({ error: 'Cardinal staff only' }); return; }

    // ---- 2) admin? (only widens which job may be shown, never which client) ----
    let isAdmin = FALLBACK_ADMINS.includes(email);
    if (!isAdmin) {
      const pr = await rest('team_profiles?email=eq.' + encodeURIComponent(email) + '&select=role', service, service);
      if (pr.ok) {
        const rows = await pr.json();
        isAdmin = Array.isArray(rows) && !!rows[0] && String(rows[0].role).toLowerCase() === 'admin';
      }
    }

    const body = req.body || {};
    // ---- perch 36: CompanyCam counts for the client list ----
    if (body.counts) {
      const counts = await countsFor(token, isAdmin, service);
      if (!counts) { res.status(502).json({ error: 'Could not count the CompanyCam photos' }); return; }
      res.status(200).json({ ok: true, counts }); return;
    }
    // ---- perch 30: the CompanyCam jobs list, one job, or a Past job ----
    if (body.list) {
      const out = await listJobs(body, isAdmin, service);
      if (!out) { res.status(502).json({ error: 'Could not read the CompanyCam jobs' }); return; }
      res.status(200).json(Object.assign({ ok: true }, out)); return;
    }
    if (body.cc_id != null || body.install_id != null) {
      let ccId = '', match = 'job';
      if (body.cc_id != null) {
        ccId = String(body.cc_id).trim();
        if (!ID.test(ccId)) { res.status(400).json({ error: 'cc_id required' }); return; }
        const jr = await rest('companycam_projects?id=eq.' + encodeURIComponent(ccId) + '&select=id', service, service);
        if (!jr.ok) { res.status(502).json({ error: 'Could not read the CompanyCam job' }); return; }
        if (!(await jr.json())[0]) { res.status(404).json({ error: 'No such CompanyCam job' }); return; }
      } else {
        const iid = String(body.install_id).trim();
        if (!/^[A-Za-z0-9-]{1,64}$/.test(iid)) { res.status(400).json({ error: 'install_id required' }); return; }
        const pr = await rest('past_installs?id=eq.' + encodeURIComponent(iid) + '&select=street,city,state,zip', SUPABASE_ANON_KEY, token);
        if (!pr.ok) { res.status(502).json({ error: 'Could not read the past job' }); return; }
        const pi = (await pr.json())[0];
        if (!pi) { res.status(404).json({ error: 'Past job not found' }); return; }
        const addr = [pi.street, pi.city, [pi.state, pi.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
        const hit = await jobAt(addr, service);
        if (!hit.ids.length) { res.status(200).json({ ok: true, linked: false, several: 0, photos: [], missing: [] }); return; }
        ccId = hit.ids; match = 'street';
      }
      const out = await photosOf(ccId, service);
      if (!out) { res.status(502).json({ error: 'Could not read the CompanyCam photos' }); return; }
      res.status(200).json(Object.assign({ ok: true, linked: true, match }, out)); return;
    }

    // ---- 3) can THIS caller open THIS client? Asked of the database, as them ----
    const pid = String(body.project_id || '').trim();
    if (!pid || !/^[A-Za-z0-9-]{1,64}$/.test(pid)) { res.status(400).json({ error: 'project_id required' }); return; }
    const pj = await rest('projects?id=eq.' + encodeURIComponent(pid) + '&select=id,address,checklist', SUPABASE_ANON_KEY, token);
    if (!pj.ok) { res.status(502).json({ error: 'Could not read the client' }); return; }
    const prows = await pj.json();
    const client = Array.isArray(prows) ? prows[0] : null;
    if (!client) { res.status(404).json({ error: 'Client not found or not yours' }); return; }

    // ---- 4) its CompanyCam job, as companycam-job maps it; not linked: the one job at the same street and town ----
    // perch 37: the linked job (when it is there and allowed) and every job at the same street and town, read together
    const ccId = String(parseCk(client.checklist).cc_project_id || '').trim();
    const ids = [];
    let match = 'street';
    if (ccId) {
      if (!ID.test(ccId)) { res.status(400).json({ error: 'Bad CompanyCam job id on this client' }); return; }
      const jr = await rest('companycam_projects?id=eq.' + encodeURIComponent(ccId) + '&select=id,address', service, service);
      const job = jr.ok ? (await jr.json())[0] : null;
      if (job && !isAdmin && !sameStreet(job.address, client.address)) { res.status(403).json({ error: 'That CompanyCam job is at a different address than this client' }); return; }
      if (job) { ids.push(ccId); match = 'linked'; }
    }
    (await jobAt(client.address, service)).ids.forEach(x => { if (ids.indexOf(x) === -1) ids.push(x); });
    if (!ids.length) {
      if (ccId) { res.status(200).json({ ok: true, linked: true, photos: [], missing: [] }); return; }
      res.status(200).json({ ok: true, linked: false, several: 0, photos: [], missing: [] }); return;
    }

    // ---- 5) its photos, and four-hour links to Cardinal's own copies ----
    const out = await photosOf(ids, service);
    if (!out) { res.status(502).json({ error: 'Could not read the CompanyCam photos' }); return; }
    res.status(200).json(Object.assign({ ok: true, linked: true, match }, out));
  } catch (e) {
    res.status(500).json({ error: 'Could not load the CompanyCam photos' });
  }
}
