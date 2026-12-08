// /api/companycam-sync.js
// Fills the local mirror of CompanyCam photo metadata, a few pages at a time.
//
// WHY IT IS RESUMABLE RATHER THAN ONE LONG JOB.
// The account holds 61,649 photos — 617 pages of 100. At the ~700ms per page
// this project measured, that is roughly seven minutes of wall clock, which no
// serverless function may hold. So each call does a handful of pages, returns
// the cursor, and the caller loops. That also means a timeout, a redeploy or a
// closed tab costs one batch, not the whole run.
//
// WHAT IT WRITES. Caption, dates, project id, creator, and the two URLs needed
// to show a thumbnail. NOT coordinates — a searchable index does not need the
// customer's latitude and longitude — and never a photo flagged `internal`,
// matching what api/companycam.js already refuses to return.
//
// Admin-only, same gate as api/invite.js and api/companycam.js.

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://yipslubcptjoarblzbpl.supabase.co').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || 'sb_publishable_aGsug3EBJjHX90BLKd5bLQ_zryUMqNZ').trim();
const FALLBACK_ADMINS = ['theo@cardinalrenovations.net', 'joan@cardinalrenovations.net'];
const CC_BASE = 'https://app.companycam.com/public_api/v1';

/* Six pages ≈ 4-5s at the measured 707ms. Comfortably inside a 10s function
   limit, so this works on any Vercel plan rather than only the paid one. */
const DEFAULT_PAGES = 6;
const MAX_PAGES = 12;
const PAGE_SIZE = 100;

function scrub(text, key) {
  let s = String(text == null ? '' : text);
  if (key) s = s.split(key).join('[redacted]');
  return s.slice(0, 400);
}

async function cc(path, key, params) {
  const url = new URL(CC_BASE + path);
  for (const [k, v] of Object.entries(params || {})) {
    if (v == null || v === '') continue;
    url.searchParams.set(k, v);
  }
  const r = await fetch(url.toString(), {
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' }
  });
  const raw = await r.text();
  let body = null;
  try { body = JSON.parse(raw); } catch (e) { /* keep raw for the error path */ }
  return { ok: r.ok, status: r.status, body, raw };
}

function pickUri(photo, order) {
  const uris = Array.isArray(photo && photo.uris) ? photo.uris : [];
  for (const want of order) {
    const hit = uris.find(u => u && u.type === want && (u.url || u.uri));
    if (hit) return { type: want, url: hit.url || hit.uri };
  }
  return null;
}

/* Same refusal as api/companycam.js. An internal photo must not reach the
   mirror either — otherwise the index becomes a way around the flag. */
function usable(p) {
  if (!p || p.internal === true) return false;
  if (p.status && p.status !== 'active') return false;
  if (p.processing_status && p.processing_status !== 'processed') return false;
  return true;
}

function iso(v) {
  if (!v) return null;
  if (typeof v === 'number') return new Date(v * 1000).toISOString();   // v2 sends unix
  const t = Date.parse(v);
  return isNaN(t) ? null : new Date(t).toISOString();
}

function row(p) {
  const web = pickUri(p, ['web_annotation', 'web', 'original']);
  const thumb = pickUri(p, ['thumbnail_annotation', 'thumbnail', 'web']);
  return {
    id: String(p.id),
    description: p.description || null,
    captured_at: iso(p.captured_at),
    cc_created_at: iso(p.created_at),
    project_id: p.project_id ? String(p.project_id) : null,
    creator_name: p.creator_name || null,
    annotated: !!(web && web.type === 'web_annotation'),
    thumb_url: thumb ? thumb.url : null,
    preview_url: web ? web.url : null,
    synced_at: new Date().toISOString()
  };
}

/* 485: one caller for every Postgres function this route invokes. Three of them
   now - the name backfill, the caption sample and the job count - and three
   hand-rolled fetches would drift on headers the way they always do. */
async function rpc(service, name, body) {
  return fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
}

/* 484: the ONE place the backfill RPC is called. Two callers - the projects
   pass, which runs it after writing names, and the `stamp` action, which runs it
   alone for photos a later sync added. A copy in each would drift. */
async function stampNames(service) {
  const r = await rpc(service, 'companycam_backfill_project_names', {});
  let stamped = null;
  if (r.ok) { try { stamped = await r.json(); } catch (e) { stamped = null; } }
  return { ok: r.ok, stamped };
}

async function sb(service, path, init) {
  return fetch(SUPABASE_URL + '/rest/v1/' + path, {
    ...(init || {}),
    headers: {
      apikey: service,
      Authorization: 'Bearer ' + service,
      'Content-Type': 'application/json',
      ...((init || {}).headers || {})
    }
  });
}

/* 505's aiFallback (an OpenAI second rung for the Gemini caption sample) went with that action, retired by
   haiku describe (5 Dec 2026): see the sample_captions branch in the handler. */

/* ── 933 · the nightly top-up ───────────────────────────────────────────────
   Theo: "company cam has not been updated." It had not — the backfill FINISHED
   on 31 Jul 2026 (60,485 synced + 1,164 skipped = 61,649 = the account total,
   cursor cleared) and nothing has run since, because nothing schedules it.

   It could not be scheduled as written, either: every path here authenticates
   by resolving a signed-in ADMIN's Supabase session token, and a cron has no
   session. So this adds the second door api/digest already uses — a CRON_SECRET
   bearer — plus a GET entry point, because Vercel crons issue GET with no body.

   ⚠ ONE DELIBERATE DIFFERENCE FROM digest. Its guard is
        if (secret && req.headers.authorization !== 'Bearer ' + secret)
   which leaves the route WIDE OPEN when CRON_SECRET is unset. That is a bad
   trade here: this route holds the CompanyCam key and the service-role key. The
   secret is REQUIRED — no secret configured means the cron door is refused, not
   opened. */
function cronAuthorised(req) {
  const secret = (process.env.CRON_SECRET || '').trim();
  if (!secret) return { ok: false, why: 'CRON_SECRET is not configured in Vercel, so the ' +
    'scheduled door is closed. Set it, and give the cron the same value.' };
  const auth = req.headers.authorization || '';
  if (auth !== 'Bearer ' + secret) return { ok: false, why: 'Bad cron secret' };
  return { ok: true };
}

/* ── 933 · topUp ────────────────────────────────────────────────────────────
   Catches the mirror up on what has been shot since the last run. It is NOT the
   backfill: it never touches the companycam_sync cursor or counters, so the
   manual full-index button keeps its own state and cannot be reset by a cron
   firing at 3am. (That state is shared, and the code below it already carries a
   comment about counters going wrong — this stays out of its way entirely.)

   ⚠ WHY IT WORKS OUT THE ORDER INSTEAD OF ASSUMING IT. /photos takes no sort
   parameter — after, archived, assigned_user_ids, include, include_total, limit,
   status, and that is the whole list — and the reference never states which end
   the feed starts from. From this sandbox no CompanyCam host is reachable, so it
   cannot be checked here. A top-up that walks the front pages is only correct if
   the newest photos ARE at the front; if they are at the back it would re-read
   ancient photos nightly and never see a new one, silently. So page one decides:
   compare the first and last captured_at, and if the feed turns out to run
   oldest-first, do nothing and SAY SO rather than run a no-op forever.

   ⚠ AND IT STOPS EARLY, because the reference is explicit that CompanyCam sends
   no rate-limit headers: "be polite by construction — sequential pages, treat a
   429 as the only warning." Re-walking all 617 pages nightly is not polite. This
   walks until a page brings nothing the mirror has not already got, which on a
   quiet day is one call. */
async function topUp(key, service, pagesWanted) {
  const cap = Math.min(Math.max(parseInt(pagesWanted, 10) || 4, 1), MAX_PAGES);
  let cursor = null, wrote = 0, skipped = 0, pagesDone = 0, total = null, hasNext = true;
  let direction = null;

  for (let i = 0; i < cap && hasNext; i++) {
    const params = { limit: PAGE_SIZE };
    if (cursor) params.after = cursor;
    if (i === 0) params.include_total = 'true';

    const r = await cc('/photos', key, params);
    if (!r.ok) {
      return { http: 502, body: { error: 'CompanyCam refused the photo list', status: r.status,
                                  detail: scrub(r.raw, key), wrote, pages: pagesDone } };
    }
    pagesDone++;
    const data = (r.body && r.body.data) || [];
    const meta = (r.body && r.body.meta) || {};
    if (typeof meta.total === 'number') total = meta.total;
    if (!data.length) break;

    /* Which end of the feed is this? Decided once, on real bytes. */
    if (i === 0 && data.length > 1) {
      const first = Date.parse(data[0].captured_at || data[0].created_at || '');
      const last  = Date.parse(data[data.length - 1].captured_at || data[data.length - 1].created_at || '');
      if (isFinite(first) && isFinite(last) && first !== last) {
        direction = first > last ? 'newest_first' : 'oldest_first';
      }
      if (direction === 'oldest_first') {
        return { http: 200, body: {
          ok: false, action: 'topup', reason: 'feed_is_oldest_first',
          detail: 'CompanyCam returned this page oldest-first, so walking the front pages ' +
                  'would never reach new photographs. Nothing was written. Run the full ' +
                  'index from the Resource Library instead, and this route needs a rethink.',
          pages: pagesDone, total } };
      }
    }

    const keep = data.filter(usable);
    skipped += data.length - keep.length;

    /* Which of these does the mirror already hold? */
    const ids = keep.map(p => String(p.id));
    let known = new Set();
    if (ids.length) {
      const q = await sb(service, 'companycam_photos?select=id&id=in.(' +
        ids.map(encodeURIComponent).join(',') + ')');
      if (q.ok) { for (const rw of await q.json()) known.add(String(rw.id)); }
    }
    const fresh = keep.filter(p => !known.has(String(p.id)));

    if (keep.length) {
      const up = await sb(service, 'companycam_photos?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(keep.map(row))
      });
      if (!up.ok) {
        const why = await up.text();
        return { http: 502, body: { error: 'Could not write to the index', status: up.status,
                                    detail: scrub(why, service), wrote, pages: pagesDone } };
      }
      wrote += fresh.length;
    }

    /* Nothing new on this page: everything from here back is older and already
       held, so stop. This is the whole reason a nightly run costs one call. */
    if (!fresh.length) { hasNext = false; break; }

    hasNext = meta.has_next === true && !!meta.next_cursor;
    cursor = hasNext ? meta.next_cursor : null;
  }

  /* Names onto any photo that arrived without one, exactly as a manual run
     ends — otherwise tonight's photos are unsearchable by job until someone
     presses the button. */
  let stamped = 0;
  try { const st = await stampNames(service); stamped = (st && st.stamped) || 0; } catch (_) {}

  return { http: 200, body: {
    ok: true, action: 'topup', new_photos: wrote, skipped, pages: pagesDone,
    stamped, total, direction, hit_page_cap: pagesDone >= cap && hasNext } };
}

/* ── cc-collab (8 Dec 2026, Theo: "build it") · one project's own photo list ───────────
   Theo reported a job where CompanyCam showed more photos than Perch (134 against 83). The 51 missing were all
   taken by a subcontractor crew member who is on the job as a COLLABORATOR. The account
   feed /photos that the backfill and the top-up walk lists only Cardinal's own users' photos, so not one
   collaborator photo was in the 66,793-row mirror. A project's own list, /projects/{id}/photos, is what the
   CompanyCam project page shows, so this pass reads it and upserts what the feed never sent.
   ⚠ The paging of this list is not documented where we can read it. It is read the way /photos is (limit + after,
   following meta.next_cursor); if a full page comes back with no cursor, it tries page/per_page instead, and it
   stops at once when a page brings nothing new to this run, so a list that ignores both can never loop.
   Same refusals as the feed (usable): no internal photo, nothing unprocessed. */
const PROJECT_PAGE_CAP = 20;
async function projectPhotos(key, service, projectId) {
  const pid = String(projectId);
  let cursor = null, page = 1, pages = 0, listed = 0, wrote = 0, skipped = 0, mode = 'cursor';
  const seen = new Set();
  while (pages < PROJECT_PAGE_CAP) {
    const params = { limit: PAGE_SIZE, per_page: PAGE_SIZE };
    if (mode === 'cursor' && cursor) params.after = cursor;
    if (mode === 'page') params.page = page;
    const r = await cc('/projects/' + encodeURIComponent(pid) + '/photos', key, params);
    if (!r.ok) return { project_id: pid, error: 'CompanyCam refused the project photo list', status: r.status, detail: scrub(r.raw, key), listed, wrote, pages };
    pages++;
    const data = Array.isArray(r.body) ? r.body : ((r.body && r.body.data) || []);
    const meta = (r.body && !Array.isArray(r.body) && r.body.meta) || {};
    const fresh = data.filter(x => x && x.id != null && !seen.has(String(x.id)));
    if (!fresh.length) break;
    fresh.forEach(x => seen.add(String(x.id)));
    const keep = fresh.filter(usable);
    skipped += fresh.length - keep.length;
    listed += keep.length;
    if (keep.length) {
      const ids = keep.map(x => String(x.id));
      let known = new Set();
      const q = await sb(service, 'companycam_photos?select=id&id=in.(' + ids.map(encodeURIComponent).join(',') + ')');
      if (q.ok) { for (const rw of await q.json()) known.add(String(rw.id)); }
      const rows = keep.map(x => { const o = row(x); if (!o.project_id) o.project_id = pid; return o; });
      const up = await sb(service, 'companycam_photos?on_conflict=id', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
      if (!up.ok) return { project_id: pid, error: 'Could not write to the index', status: up.status, detail: scrub(await up.text(), service), listed, wrote, pages };
      wrote += ids.filter(id => !known.has(id)).length;
    }
    if (mode === 'cursor' && meta.has_next === true && meta.next_cursor) { cursor = meta.next_cursor; continue; }
    if (data.length < PAGE_SIZE) break;
    mode = 'page'; page++;
  }
  return { project_id: pid, listed, new_photos: wrote, skipped, pages };
}

/* cc-collab: many projects in one call, inside the 60 s function limit. Either the ids given, or the next `count`
   projects of companycam_projects by id from `offset` (the caller loops on next_offset until it is null). */
async function projectPhotosPass(key, service, body) {
  const t0 = Date.now();
  let ids = Array.isArray(body.project_ids) ? body.project_ids.map(String).filter(x => /^[A-Za-z0-9_-]{1,40}$/.test(x)).slice(0, 50) : null;
  const offset = Math.max(0, parseInt(body.offset, 10) || 0);
  const count = Math.min(Math.max(parseInt(body.count, 10) || 12, 1), 40);
  let total = null;
  if (!ids) {
    const r = await sb(service, 'companycam_projects?select=id&order=id.asc&offset=' + offset + '&limit=' + count, { headers: { Prefer: 'count=exact' } });
    if (!r.ok) return { http: 502, body: { error: 'Could not read the project list' } };
    total = parseInt(String(r.headers.get('content-range') || '').split('/')[1], 10);
    ids = (await r.json()).map(x => String(x.id));
  }
  const out = []; let done = 0, added = 0;
  for (const id of ids) {
    if (Date.now() - t0 > 45000) break;   // leave room inside the 60 s limit; the rest come back as next_offset
    const one = await projectPhotos(key, service, id);
    out.push(one); done++; added += one.new_photos || 0;
  }
  let stamped = 0;
  if (added) { try { const st = await stampNames(service); stamped = (st && st.stamped) || 0; } catch (_) {} }
  const next = body.project_ids ? null : ((offset + done) < (isNaN(total) ? offset + done : total) ? offset + done : null);
  return { http: 200, body: { ok: true, action: 'project_photos', projects_done: done, new_photos: added, stamped,
    errors: out.filter(x => x.error).length, projects: out.filter(x => x.error || x.new_photos), next_offset: next, total_projects: isNaN(total) ? null : total } };
}

/* cc-collab: the nightly run also reads the projects shot in most recently (the jobs a collaborator is likely on now) */
async function recentProjectIds(service, n) {
  const r = await sb(service, 'companycam_photos?select=project_id&project_id=not.is.null&order=captured_at.desc.nullslast&limit=1500');
  if (!r.ok) return [];
  const ids = [];
  for (const x of await r.json()) { const id = String(x.project_id); if (!ids.includes(id)) ids.push(id); if (ids.length >= n) break; }
  return ids;
}

/* 1360: the project list pass, shared by the admin button and the nightly cron. Until 1360 only the button ran
   it, so companycam_projects froze on 31 Jul and a job's CompanyCam search could not find a project made after. */
async function projectsPass(key, service) {
    let cursor = null, wrote = 0, pages = 0, hasNext = true;
    while (hasNext && pages < 40) {
      const params = { limit: 100 };
      if (cursor) params.after = cursor;
      const r = await cc('/projects', key, params);
      if (!r.ok) {
        return { http: 502, body: { error: 'CompanyCam refused the project list',
                               status: r.status, detail: scrub(r.raw, key), wrote, pages } };
      }
      pages++;
      const data = (r.body && r.body.data) || [];
      const meta = (r.body && r.body.meta) || {};
      const rows = data.filter(p => p && p.id).map(p => {
        /* Address arrives as an object on v1; flatten it to one searchable line
           and tolerate a plain string, because this shape is unverified against
           the live account. Missing pieces simply drop out. */
        const a = p.address || {};
        const addr = typeof a === 'string' ? a : [
          a.street_address_1, a.street_address_2, a.city, a.state, a.postal_code
        ].filter(Boolean).join(', ');
        return {
          id: String(p.id),
          name: p.name || null,
          address: addr || null,
          status: p.status || null,
          cc_created_at: iso(p.created_at),
          synced_at: new Date().toISOString()
        };
      });
      if (rows.length) {
        const up = await sb(service, 'companycam_projects?on_conflict=id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(rows)
        });
        if (!up.ok) {
          const why = await up.text();
          return { http: 502, body: { error: 'Could not write the project list',
                                 status: up.status, detail: scrub(why, service), wrote, pages } };
        }
        wrote += rows.length;
      }
      hasNext = meta.has_next === true && !!meta.next_cursor;
      cursor = hasNext ? meta.next_cursor : null;
      if (!data.length) hasNext = false;
    }

    /* Stamp the names onto the photos. One statement, not 60k round trips. */
    const st = await stampNames(service);

    return { http: 200, body: { projects: wrote, pages, stamped: st.stamped,
                           backfilled: st.ok, done: true } };
}

export default async function handler(req, res) {
  /* GET is the cron's only shape, and it may only ever mean "top up". Every
     other action still requires POST and an admin session. */
  const isCron = req.method === 'GET';
  if (!isCron && req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return; }

  const key = (process.env.COMPANYCAM_API_KEY || '').trim();
  const service = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  try {
    if (!key) { res.status(500).json({ error: 'COMPANYCAM_API_KEY not configured in Vercel' }); return; }
    if (!service) { res.status(500).json({ error: 'SUPABASE_SERVICE_ROLE_KEY not configured in Vercel' }); return; }

    // ---- who ----
    /* 933: the cron proves itself with the shared secret instead of a session.
       It is granted the top-up and nothing else — see the dispatch below. */
    if (isCron) {
      const c = cronAuthorised(req);
      if (!c.ok) { res.status(401).json({ error: 'Unauthorized', detail: c.why }); return; }
      const out = await topUp(key, service, req.query && req.query.pages);
      /* 1360: and refresh the project list (~10 pages), so new CompanyCam projects are findable by morning.
         A failure here never hides the photo top-up's result. */
      let proj;
      try { proj = await projectsPass(key, service); } catch (e) { proj = { http: 500, body: { error: String((e && e.message) || e) } }; }
      /* cc-collab: and the collaborators' photos on the jobs shot in most recently. Never hides the rest. */
      let collab;
      try { collab = await projectPhotosPass(key, service, { project_ids: await recentProjectIds(service, 15) }); } catch (e) { collab = { http: 500, body: { error: String((e && e.message) || e) } }; }
      res.status(out.http || 200).json(Object.assign({}, out.body, { projects_pass: proj.body, project_photos_pass: collab.body }));
      return;
    }
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) { res.status(401).json({ error: 'Sign in required' }); return; }
    const who = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token }
    });
    if (!who.ok) { res.status(401).json({ error: 'Invalid session' }); return; }
    const caller = await who.json();
    const email = ((caller && caller.email) || '').toLowerCase();
    if (!email) { res.status(401).json({ error: 'Invalid session' }); return; }

    let isAdmin = FALLBACK_ADMINS.includes(email);
    if (!isAdmin) {
      const pr = await sb(service, 'team_profiles?email=eq.' + encodeURIComponent(email) + '&select=role');
      if (pr.ok) {
        const rows = await pr.json();
        isAdmin = Array.isArray(rows) && rows[0] && String(rows[0].role).toLowerCase() === 'admin';
      }
    }
    if (!isAdmin) { res.status(403).json({ error: 'Admins only' }); return; }

    const b = req.body || {};

    // ---- status only ----
    if (b.action === 'status') {
      const st = await sb(service, 'companycam_sync?id=eq.1&select=*');
      const cnt = await sb(service, 'companycam_photos?select=id', { headers: { Prefer: 'count=exact', Range: '0-0' } });
      const have = parseInt(String(cnt.headers.get('content-range') || '').split('/')[1], 10);
      const gap = await sb(service, 'companycam_photos?select=id&or=(description.is.null,description.eq.)',
        { headers: { Prefer: 'count=exact', Range: '0-0' } });
      const uncap = parseInt(String(gap.headers.get('content-range') || '').split('/')[1], 10);
      const prj = await sb(service, 'companycam_projects?select=id', { headers: { Prefer: 'count=exact', Range: '0-0' } });
      const nprj = parseInt(String(prj.headers.get('content-range') || '').split('/')[1], 10);
      const named = await sb(service, 'companycam_photos?select=id&project_name=not.is.null',
        { headers: { Prefer: 'count=exact', Range: '0-0' } });
      const nnamed = parseInt(String(named.headers.get('content-range') || '').split('/')[1], 10);
      res.status(200).json({
        state: st.ok ? (await st.json())[0] || null : null,
        rows_in_index: isNaN(have) ? null : have,
        uncaptioned: isNaN(uncap) ? null : uncap,
        projects: isNaN(nprj) ? null : nprj,
        photos_with_project_name: isNaN(nnamed) ? null : nnamed
      });
      return;
    }

    // ---- 933: the top-up, by hand. Same code the cron runs. ----
    if (b.action === 'topup') {
      const out = await topUp(key, service, b.pages);
      res.status(out.http || 200).json(out.body);
      return;
    }

    // ---- reset, so a re-sync can start clean without touching rows ----
    if (b.action === 'reset') {
      await sb(service, 'companycam_sync?id=eq.1', {
        method: 'PATCH',
        body: JSON.stringify({ cursor: null, synced: 0, skipped: 0, captioned: 0,
                               started_at: new Date().toISOString(), finished_at: null,
                               updated_at: new Date().toISOString() })
      });
      res.status(200).json({ ok: true, reset: true });
      return;
    }

    // ---- stamp: names onto photos, with no trip to CompanyCam ----
    /* 484: the names are already in companycam_projects; photos added by a later
       sync just need them applied. The sync runs this at the END of a press so a
       photo indexed thirty seconds ago is searchable by job like all the others.
       One UPDATE, and the function only touches rows whose value differs. */
    if (b.action === 'stamp') {
      const st = await stampNames(service);
      res.status(200).json({ stamped: st.stamped, backfilled: st.ok, done: true });
      return;
    }

    // ---- projects: names for the index ----
    /* The first full sync proved the caption search had nothing to search: 79 of
       60,485 photos carry a description, 0.13%, flat across every year. But every
       photo knows its project_id, across 775 jobs — the index just did not know
       what those projects are CALLED. This pass fetches the names, then stamps
       them onto the photos so a search for "Habitat" reaches all of them.

       Cheap: 775 projects is ~8 pages, not 617. Runs to completion in one call. */
    if (b.action === 'projects') {
      const out = await projectsPass(key, service);
      res.status(out.http || 200).json(out.body);
      return;
    }

    // ---- cc-collab: a project's own photo list, collaborators' photos included ----
    if (b.action === 'project_photos') {
      const out = await projectPhotosPass(key, service, b);
      res.status(out.http || 200).json(out.body);
      return;
    }

    // ---- AI caption sample: RETIRED (haiku describe, 5 Dec 2026) ----
    /* The July Gemini caption trial wrote ai_description straight onto companycam_photos with a PATCH. Claude
       Haiku now describes every photo through api/photo-describe.js, whose one writer is the database function
       photo_ai_batch_collect() behind a CHECK on the table. A second, unchecked writer of the same column would
       undo that, so this action now answers 410 and writes nothing: no image is fetched, no model is called, no
       row is touched. (The panel shows the detail below as its stop reason.) */
    if (b.action === 'sample_captions') {
      res.status(410).json({ error: 'Retired', detail: 'Retired: replaced by photo-describe (Claude Haiku now describes every photo). Nothing was written.' });
      return;
    }

    // ---- a batch ----
    const pages = Math.min(Math.max(parseInt(b.pages, 10) || DEFAULT_PAGES, 1), MAX_PAGES);
    let cursor = typeof b.cursor === 'string' && b.cursor ? b.cursor : null;

    /* No cursor supplied means "carry on from where the stored state got to".
       Passing one explicitly wins, so the caller can drive the loop itself. */
    if (!cursor && b.resume !== false) {
      const st = await sb(service, 'companycam_sync?id=eq.1&select=cursor');
      if (st.ok) { const r0 = (await st.json())[0]; cursor = (r0 && r0.cursor) || null; }
    }

    /* A run that starts with no cursor is starting from the beginning - either
       the first ever, or a re-run after the last one finished and cleared it.
       The counters must start from zero too. They did not, and the panel showed
       "87,096 of 61,649": the second run kept adding to the first run's total.
       Only the FIRST call of a run can be fresh; later calls carry a cursor. */
    const freshRun = !cursor;

    let wrote = 0, skipped = 0, captioned = 0, pagesDone = 0, total = null, hasNext = true;

    for (let i = 0; i < pages && hasNext; i++) {
      const params = { limit: PAGE_SIZE };
      if (cursor) params.after = cursor;
      if (i === 0) params.include_total = 'true';

      const r = await cc('/photos', key, params);
      if (!r.ok) {
        res.status(502).json({ error: 'CompanyCam refused the photo list', status: r.status,
                               detail: scrub(r.raw, key), wrote, pages: pagesDone, cursor });
        return;
      }
      pagesDone++;
      const data = (r.body && r.body.data) || [];
      const meta = (r.body && r.body.meta) || {};
      if (typeof meta.total === 'number') total = meta.total;

      const keep = data.filter(usable);
      skipped += data.length - keep.length;
      captioned += keep.filter(p => p.description).length;

      if (keep.length) {
        const up = await sb(service, 'companycam_photos?on_conflict=id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(keep.map(row))
        });
        if (!up.ok) {
          const why = await up.text();
          res.status(502).json({ error: 'Could not write to the index', status: up.status,
                                 detail: scrub(why, service), wrote, pages: pagesDone, cursor });
          return;
        }
        wrote += keep.length;
      }

      hasNext = meta.has_next === true && !!meta.next_cursor;
      cursor = hasNext ? meta.next_cursor : null;
      if (!data.length) hasNext = false;
    }

    // ---- record where we got to ----
    const st = await sb(service, 'companycam_sync?id=eq.1&select=synced,skipped,captioned,started_at');
    const prev = st.ok ? ((await st.json())[0] || {}) : {};
    await sb(service, 'companycam_sync?id=eq.1', {
      method: 'PATCH',
      body: JSON.stringify({
        cursor,
        synced: (freshRun ? 0 : (prev.synced || 0)) + wrote,
        skipped: (freshRun ? 0 : (prev.skipped || 0)) + skipped,
        captioned: (freshRun ? 0 : (prev.captioned || 0)) + captioned,
        total,
        started_at: freshRun ? new Date().toISOString() : (prev.started_at || new Date().toISOString()),
        finished_at: hasNext ? null : new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
    });

    res.status(200).json({
      wrote, skipped, captioned, pages: pagesDone,
      cursor, has_next: hasNext, done: !hasNext,
      total, fresh_run: freshRun,
      synced_so_far: (freshRun ? 0 : (prev.synced || 0)) + wrote
    });
  } catch (e) {
    res.status(500).json({ error: 'Sync failed', detail: scrub((e && e.message) || e, key) });
  }
}
