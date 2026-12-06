// /api/perch-cc.js
// Perch 20 (6 Dec 2026): one client's CompanyCam history for Perch, read-only.
//
// WHO. The same gate as companycam-job: a signed-in Cardinal staff member, and the client row read with the CALLER's
// own token, so the database's projects policy (full access, the rep's own clients) decides. This route never
// re-implements it. A non-admin may only see a CompanyCam job at the client's own street (the same rail).
//
// WHAT. The client's linked CompanyCam job (checklist.cc_project_id, as companycam-job maps it), its photos from the
// mirror (read with the service key, as companycam-job does), and for each one ten-minute signed links to the copies
// kept in Cardinal's own storage: cc/<id>-t.jpg (the tile) and cc/<id>.jpg. A photo whose copy is missing is listed
// under `missing` (no link), so Perch can ask the old route for it while CompanyCam still answers.
//
// NOT LINKED. Few clients carry cc_project_id, so for one that does not, the CompanyCam job at the same street (the
// same reduction companycam-job uses) AND the same town (the zip when both addresses have one, else the town name) is
// used, but only when there is exactly one; none or several answer linked: false (several: how many), and the office
// links the right one. Nothing is written. The rail above holds: it is the client's own street.
//
// NEVER. No key, token or service URL is printed, logged or returned; the links end in ten minutes; no location.
import { isStaff } from './_staff.js';
import { sameStreet } from './companycam-job.js';

// the town part of an address: its 5-digit zip when it has one, else the town name (the part after the first comma)
function zipOf(a) { const s = String(a == null ? '' : a), i = s.indexOf(','); if (i === -1) return ''; const all = s.slice(i + 1).match(/\b\d{5}(?:-\d{4})?\b/g); return all ? all[all.length - 1].slice(0, 5) : ''; }
function townOf(a) { return String(a == null ? '' : a).split(',').slice(1, 2).join('').toLowerCase().replace(/[^a-z]/g, ''); }
function sameTown(a, b) {
  const za = zipOf(a), zb = zipOf(b);
  if (za && zb) return za === zb;
  const ta = townOf(a), tb = townOf(b);
  return ta.length > 2 && ta === tb;
}

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://yipslubcptjoarblzbpl.supabase.co').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || 'sb_publishable_aGsug3EBJjHX90BLKd5bLQ_zryUMqNZ').trim();
const FALLBACK_ADMINS = ['theo@cardinalrenovations.net', 'joan@cardinalrenovations.net'];
const TTL = 600;
const MAX_PHOTOS = 300;
const ID = /^[A-Za-z0-9_-]{1,40}$/;

function rest(path, key, bearer) {
  return fetch(SUPABASE_URL + '/rest/v1/' + path, { headers: { apikey: key, Authorization: 'Bearer ' + bearer } });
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

    // ---- 3) can THIS caller open THIS client? Asked of the database, as them ----
    const body = req.body || {};
    const pid = String(body.project_id || '').trim();
    if (!pid || !/^[A-Za-z0-9-]{1,64}$/.test(pid)) { res.status(400).json({ error: 'project_id required' }); return; }
    const pj = await rest('projects?id=eq.' + encodeURIComponent(pid) + '&select=id,address,checklist', SUPABASE_ANON_KEY, token);
    if (!pj.ok) { res.status(502).json({ error: 'Could not read the client' }); return; }
    const prows = await pj.json();
    const client = Array.isArray(prows) ? prows[0] : null;
    if (!client) { res.status(404).json({ error: 'Client not found or not yours' }); return; }

    // ---- 4) its CompanyCam job, as companycam-job maps it; not linked: the one job at the same street and town ----
    let ccId = String(parseCk(client.checklist).cc_project_id || '').trim(), match = 'linked';
    if (!ccId) {
      const num = (String(client.address || '').match(/^\s*(\d+)/) || [])[1];
      let found = [];
      if (num) {
        const r = await rest('companycam_projects?address=ilike.' + encodeURIComponent(num + ' *') + '&select=id,address&limit=200', service, service);
        if (r.ok) found = (await r.json()).filter(p => p && ID.test(String(p.id)) && sameStreet(p.address, client.address) && sameTown(p.address, client.address));
      }
      if (found.length !== 1) { res.status(200).json({ ok: true, linked: false, several: found.length > 1 ? found.length : 0, photos: [], missing: [] }); return; }
      ccId = String(found[0].id); match = 'street';
    }
    if (!ID.test(ccId)) { res.status(400).json({ error: 'Bad CompanyCam job id on this client' }); return; }
    const jr = await rest('companycam_projects?id=eq.' + encodeURIComponent(ccId) + '&select=id,address', service, service);
    const job = jr.ok ? (await jr.json())[0] : null;
    if (!job) { res.status(200).json({ ok: true, linked: true, photos: [], missing: [] }); return; }
    if (!isAdmin && !sameStreet(job.address, client.address)) { res.status(403).json({ error: 'That CompanyCam job is at a different address than this client' }); return; }

    // ---- 5) its photos, and ten-minute links to Cardinal's own copies ----
    const ph = await rest('companycam_photos?project_id=eq.' + encodeURIComponent(ccId) + '&select=id,captured_at,description,creator_name&order=captured_at.desc&limit=' + MAX_PHOTOS, service, service);
    if (!ph.ok) { res.status(502).json({ error: 'Could not read the CompanyCam photos' }); return; }
    const rows = (await ph.json()).filter(p => p && ID.test(String(p.id)));
    const paths = [];
    rows.forEach(p => { paths.push('cc/' + p.id + '-t.jpg', 'cc/' + p.id + '.jpg'); });
    const signed = paths.length ? await signAll(paths, service) : {};
    const photos = [], missing = [];
    rows.forEach(p => {
      const full = signed['cc/' + p.id + '.jpg'], thumb = signed['cc/' + p.id + '-t.jpg'];
      const base = { id: String(p.id), at: p.captured_at || null, caption: p.description || '', by: p.creator_name || '' };
      if (full) photos.push(Object.assign(base, { thumb: thumb || full, full }));
      else missing.push(base);
    });
    res.status(200).json({ ok: true, linked: true, match, expires_in: TTL, photos, missing });
  } catch (e) {
    res.status(500).json({ error: 'Could not load the CompanyCam photos' });
  }
}
