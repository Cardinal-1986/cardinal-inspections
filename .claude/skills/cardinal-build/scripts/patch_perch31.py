"""perch 31 (Theo 7 Dec, "go perch"): the crew link camera, deck page 4 "CREW SIDE - One link. Every photo stamped."
api/crew-wo.js only. The crew's no-login link (1522/1524/1530) gains, at the top of the page: the address, the job type
and the client's first name; a "Your name" box; big Take photos / Choose from my phone buttons; the shot list
("Shot list - 0 of 7", NEXT SHOT) from the work order's own checkpoints; a proof stamp on every camera photo (time,
GPS, accuracy, compass heading) written to perch 2's project_photos columns (received_at stays the database
trigger's); phone-picked photos saved as source 'library' with no stamp ("added from phone, not stamped"); and an
offline queue on the phone (IndexedDB, like perch 15) with a waiting count and Retry. Photos after the list is done
are extra job photos. Complete, the counts, the job-day opening, the 7-day end and every 409 stay as they were.
Exact-match edits, each asserted once; LF kept."""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
P = os.path.join(base, 'api', 'crew-wo.js')
NEW = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'perch31_panel.js')

def sub(s, old, new):
    c = s.count(old); assert c == 1, (old[:90], c); return s.replace(old, new)

s = open(P, encoding='utf8', newline='').read()
assert '\r' not in s
panel_new = open(NEW, encoding='utf8', newline='').read().replace('\r\n', '\n')

# 1. the header note
s = sub(s, "// for Complete. A retake replaces the earlier row.\n",
"// for Complete. A retake replaces the earlier row.\n"
"// perch 31: the crew camera (deck page 4). The top of the page: address, job type, the client's first name, Your name,\n"
"// Take photos / Choose from my phone, the shot list with NEXT SHOT. A camera photo carries its proof stamp (taken_at,\n"
"// lat/lng/accuracy, heading_deg - perch 2's columns; received_at is the database trigger's); a phone-picked photo is\n"
"// source 'library' with no stamp. The phone keeps every photo in a queue (IndexedDB) until it is in, so a retry sends\n"
"// the same qid: a photo already saved under it is not saved twice. Photos after the list is done are extra job photos.\n")

# 2. the panel: replaced wholesale (the old one was a string-built script; the new one is a real function, serialised)
a = s.index('function panel(t, wo, steps, wait) {'); assert s.count('function panel(t, wo, steps, wait) {') == 1
b = s.index('async function rowFor(H, t) {'); assert s.count('async function rowFor(H, t) {') == 1
s = s[:a] + panel_new + s[b:]

# 3. the job's address and the client's first name (the crew's header)
s = sub(s, "async function crewName(H, crewId) {",
"""async function jobOf(H, projectId) {   /* perch 31: never fatal - the page opens without its header */
  if (!projectId) return { addr: '', first: '' };
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?id=eq.${projectId}&select=name,address,street,city&limit=1`, { headers: H });
    if (!r.ok) return { addr: '', first: '' };
    const p = (await r.json())[0] || {};
    const addr = String(p.address || [p.street, p.city].filter(Boolean).join(', ') || '').trim();
    return { addr: addr.slice(0, 120), first: firstName(p.name) };
  } catch (_) { return { addr: '', first: '' }; }
}
async function crewName(H, crewId) {""")

# 4. GET: the camera at the top of the page, the checkpoints + Complete where they were
s = sub(s, """      const add = panel(t, wo, steps, opensOn(wo));
      page = /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, m => m + viewport + fix) : viewport + fix + page;
      const at = page.toLowerCase().lastIndexOf('</body>');
      page = at === -1 ? page + add : page.slice(0, at) + add + page.slice(at);""",
"""      const job = Object.assign(await jobOf(H, wo.project_id), { type: jobType(doc.title) });
      const pn = panel(t, wo, steps, opensOn(wo), job);   /* perch 31: { top, add } */
      const add = pn.add;
      page = /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, m => m + viewport + fix) : viewport + fix + page;
      page = /<body[^>]*>/i.test(page) ? page.replace(/<body[^>]*>/i, m => m + pn.top) : pn.top + page;
      const at = page.toLowerCase().lastIndexOf('</body>');
      page = at === -1 ? page + add : page.slice(0, at) + add + page.slice(at);""")

# 5. POST photo: extra photos, the stamp, the source, the name, the qid
s = sub(s, """    if (b.action === 'photo') {
      const i = Number(b.i);
      if (!Number.isInteger(i) || i < 0 || i >= steps.length) { res.status(400).json({ error: 'Unknown checkpoint' }); return; }""",
"""    if (b.action === 'photo') {
      const extra = b.extra === true;   /* perch 31: a photo after (or beside) the shot list - on the job, no checkpoint */
      const i = extra ? null : Number(b.i);
      if (!extra && (!Number.isInteger(i) || i < 0 || i >= steps.length)) { res.status(400).json({ error: 'Unknown checkpoint' }); return; }""")
s = sub(s, """      const path = `projects/${wo.project_id}/crew-${wo.id}-${i}-${Date.now()}.jpg`;
      const up = await fetch(""",
"""      const qid = QID_RX.test(String(b.qid || '')) ? String(b.qid).toLowerCase() : '';
      const path = `projects/${wo.project_id}/crew-${wo.id}-${extra ? 'x' : i}-${qid || Date.now()}.jpg`;
      if (qid) {   /* perch 31: the phone tries again after a lost reply - the photo is not saved twice */
        const seen = await fetch(`${SUPABASE_URL}/rest/v1/project_photos?project_id=eq.${wo.project_id}&storage_path=eq.${encodeURIComponent(path)}&select=id,received_at&limit=1`, { headers: H });
        const got = seen.ok ? await seen.json().catch(() => []) : [];
        if (Array.isArray(got) && got.length) {
          let photos = wo.checkpoint_photos || [];
          if (!extra && !photos.some(p => p.path === path)) {
            photos = photos.filter(p => Number(p.i) !== i); photos.push({ i, path, at: new Date().toISOString() });
            await patch(H, wo.id, { checkpoint_photos: photos });
          }
          res.status(200).json({ ok: true, again: true, left: missing(steps, photos).length, received_at: got[0].received_at || null });
          return;
        }
      }
      const up = await fetch(""")
s = sub(s, """      const old = (wo.checkpoint_photos || []).filter(p => Number(p.i) === i);
      const at = new Date().toISOString();
      const shot = shotFor(doc.title, steps[i].en);
      const ins = await fetch(`${SUPABASE_URL}/rest/v1/project_photos`, {
        method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, H),
        body: JSON.stringify({ project_id: wo.project_id, storage_path: path,
          data: `${SUPABASE_URL}/storage/v1/object/public/photos/${path}`,
          source: 'camera', taken_at: at, taken_by: (await crewName(H, wo.crew_id)) || 'Crew',
          caption: 'Crew checkpoint: ' + steps[i].en, section: 'Crew ' + (wo.wo_number || ''),
          shot_key: shot.shot_key, stage_mark: shot.stage_mark }) });
      if (!ins.ok) throw new Error('photo row failed');""",
"""      const old = extra ? [] : (wo.checkpoint_photos || []).filter(p => Number(p.i) === i);
      const at = new Date().toISOString();
      const shot = extra ? { shot_key: null, stage_mark: null } : shotFor(doc.title, steps[i].en);
      const st = stampOf(b);   /* perch 31: the proof stamp (camera) or none (from the phone) */
      const crew = (await crewName(H, wo.crew_id)) || 'Crew', who = cleanWho(b.who);
      const ins = await fetch(`${SUPABASE_URL}/rest/v1/project_photos?select=received_at`, {
        method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=representation' }, H),
        body: JSON.stringify({ project_id: wo.project_id, storage_path: path,
          data: `${SUPABASE_URL}/storage/v1/object/public/photos/${path}`,
          source: st.source, taken_at: st.taken_at, lat: st.lat, lng: st.lng, place_accuracy_m: st.place_accuracy_m, heading_deg: st.heading_deg,
          taken_by: who ? who + ' (' + crew + ')' : crew,
          caption: extra ? 'Crew photo' : 'Crew checkpoint: ' + steps[i].en, section: 'Crew ' + (wo.wo_number || ''),
          shot_key: shot.shot_key, stage_mark: shot.stage_mark }) });
      if (!ins.ok) throw new Error('photo row failed');
      let received = null;   /* the trigger's received_at, read back */
      try { const j = await ins.json(); received = (Array.isArray(j) ? j[0] : j || {}).received_at || null; } catch (_) {}
      if (extra) {
        if (wo.status === 'sent') await patch(H, wo.id, { status: 'in_progress' });
        res.status(200).json({ ok: true, extra: true, left: missing(steps, wo.checkpoint_photos).length, received_at: received });
        return;
      }""")
s = sub(s, """      photos.push({ i, path, at });
      await patch(H, wo.id, Object.assign({ checkpoint_photos: photos }, wo.status === 'sent' ? { status: 'in_progress' } : {}));
      res.status(200).json({ ok: true, left: missing(steps, photos).length });""",
"""      photos.push(st.source === 'library' ? { i, path, at, source: 'library' } : { i, path, at });
      await patch(H, wo.id, Object.assign({ checkpoint_photos: photos }, wo.status === 'sent' ? { status: 'in_progress' } : {}));
      res.status(200).json({ ok: true, left: missing(steps, photos).length, received_at: received });""")

# 6. the helpers (beside missing())
s = sub(s, """export function missing(steps, photos) {""",
"""/* perch 31: the proof stamp. A camera photo keeps the phone's time (a queued photo is sent later; the time it was TAKEN
   is the stamp) when it is sane - not over 10 minutes ahead, not over 14 days old - else the time it arrived. A place
   needs both lat and lng; the heading is 0-360 (360 is north). A photo from the phone's library carries no stamp at
   all, whatever the phone sent. received_at is never taken from the phone: the database's trigger sets it. */
export function stampOf(b, now) {
  now = now || new Date();
  if (b && b.source === 'library') return { source: 'library', taken_at: null, lat: null, lng: null, place_accuracy_m: null, heading_deg: null };
  const s = (b && b.stamp && typeof b.stamp === 'object') ? b.stamp : {};
  const num = (v, lo, hi) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
  const t = Date.parse(String(s.taken_at || '')), n = now.getTime();
  const sane = !isNaN(t) && t <= n + 10 * 6e4 && t >= n - 14 * 864e5;
  let lat = num(s.lat, -90, 90), lng = num(s.lng, -180, 180);
  if (lat === null || lng === null) { lat = null; lng = null; }
  const h = num(s.heading, 0, 360);
  return { source: 'camera', taken_at: new Date(sane ? t : n).toISOString(), lat, lng,
    place_accuracy_m: lat === null ? null : num(s.acc, 0, 100000), heading_deg: h === null ? null : (Math.round(h * 10) / 10) % 360 };
}
export function cleanWho(v) { return String(v || '').replace(/[\\u0000-\\u001f<>]/g, '').replace(/\\s+/g, ' ').trim().slice(0, 40); }
export function firstName(name) {
  let n = String(name || '').trim();
  if (n.indexOf(',') !== -1) n = n.split(',')[1].trim();
  return (n.split(/[\\s&\\/]+/)[0] || '').replace(/[^A-Za-z\\u00C0-\\u024F'-]/g, '').slice(0, 30);
}
export function jobType(title) {   /* 'Work Order — Roofing — <name>' -> 'Roofing' */
  const p = String(title || '').split(/\\s+[\\u2014\\u2013-]\\s+/);
  return p.length > 1 && /work order/i.test(p[0]) ? p[1].trim().slice(0, 40) : '';
}
const QID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function missing(steps, photos) {""")

tmp = P + '.tmp'
open(tmp, 'w', encoding='utf8', newline='').write(s)
os.replace(tmp, P)
print('perch 31 patched', len(s))
