// gate for cc-collab (8 Dec 2026): the project_photos action and the cron's added pass, against a mocked CompanyCam
// and a mocked Supabase REST. Run: node scripts/gate_cc_collab.mjs
process.env.COMPANYCAM_API_KEY = 'cc-test-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-test-key';
process.env.CRON_SECRET = 'cron-test';
const { default: handler } = await import('../api/companycam-sync.js');

let fails = 0, n = 0;
function ok(cond, label) { n++; if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label); }

const mk = (id, extra) => Object.assign({ id, captured_at: 1757900000 + id, created_at: 1757900000 + id, creator_name: 'Collaborator', status: 'active', processing_status: 'processed',
  uris: [{ type: 'web', url: 'https://img/' + id + '-w' }, { type: 'thumbnail', url: 'https://img/' + id + '-t' }] }, extra || {});
// project A: 134 photos over 2 cursor pages, 83 already mirrored (ids 1..83), one internal
const A = Array.from({ length: 134 }, (_, i) => mk(i + 1, i === 100 ? { internal: true } : {}));
// project B: 150 photos over 2 cursor pages
const B = Array.from({ length: 150 }, (_, i) => mk(1000 + i));
// project C: ignores every paging parameter, always the same 100
const C = Array.from({ length: 100 }, (_, i) => mk(2000 + i));
const mirror = new Map(); for (let i = 1; i <= 83; i++) mirror.set(String(i), { id: String(i), project_id: 'A' });
const projects = ['A', 'B', 'C'];
let ccCalls = 0;

globalThis.fetch = async (url, init) => {
  const u = new URL(String(url)); init = init || {};
  const J = (body, status, headers) => new Response(JSON.stringify(body), { status: status || 200, headers: Object.assign({ 'content-type': 'application/json' }, headers || {}) });
  if (u.host === 'app.companycam.com') {
    ccCalls++;
    if ((init.headers || {}).Authorization !== 'Bearer cc-test-key') return J({ error: 'auth' }, 401);
    const m = u.pathname.match(/\/projects\/([^/]+)\/photos$/);
    if (m) {
      // 1546: the real API answers 400 to any parameter outside this list (seen live 8 Dec 2026)
      const OK = ['after', 'before', 'end_date', 'group_ids', 'include_total', 'limit', 'start_date', 'tag_ids', 'user_ids'];
      const bad = [...u.searchParams.keys()].filter(k => !OK.includes(k));
      if (bad.length) return J({ data: {}, errors: [{ code: '400', message: 'Unknown query parameter(s): ' + bad.join(', ') }], meta: {} }, 400);
      const pid = decodeURIComponent(m[1]);
      if (pid === 'A') { const after = u.searchParams.get('after'); const start = after ? +after : 0; const data = A.slice(start, start + 100);
        return J({ data, meta: start + 100 < A.length ? { has_next: true, next_cursor: String(start + 100) } : { has_next: false } }); }
      if (pid === 'B') { const after = u.searchParams.get('after'); const start = after ? +after : 0;
        return J({ data: B.slice(start, start + 100), meta: start + 100 < B.length ? { has_next: true, next_cursor: String(start + 100) } : { has_next: false } }); }
      if (pid === 'C') return J(C);
      return J([]);
    }
    if (u.pathname.endsWith('/photos')) return J({ data: [], meta: { total: 0 } });
    if (u.pathname.endsWith('/projects')) return J({ data: [], meta: {} });
    return J({}, 404);
  }
  // Supabase
  if (u.pathname === '/auth/v1/user') return J({ email: 'theo@cardinalrenovations.net' });
  if (u.pathname.startsWith('/rest/v1/rpc/')) return J(0);
  const path = u.pathname.replace('/rest/v1/', '');
  if (path === 'companycam_projects') {
    const off = +(u.searchParams.get('offset') || 0), lim = +(u.searchParams.get('limit') || 100);
    return J(projects.slice(off, off + lim).map(id => ({ id })), 200, { 'content-range': off + '-' + (off + lim - 1) + '/' + projects.length });
  }
  if (path === 'companycam_photos' && (init.method || 'GET') === 'POST') {
    for (const r of JSON.parse(init.body)) mirror.set(r.id, r);
    return new Response('', { status: 201 });
  }
  if (path === 'companycam_photos') {
    const inq = u.searchParams.get('id');
    if (inq) { const ids = inq.replace(/^in\.\(|\)$/g, '').split(','); return J(ids.filter(i => mirror.has(i)).map(id => ({ id }))); }
    // recent projects for the cron
    return J([{ project_id: 'A' }, { project_id: 'A' }, { project_id: 'C' }]);
  }
  return J([]);
};

function call(method, body, headers) {
  return new Promise(resolve => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { resolve({ code: this.code, body: b }); } };
    handler({ method, body, query: {}, headers: headers || { authorization: 'Bearer user-token' } }, res);
  });
}

// 1) explicit project ids
let r = await call('POST', { action: 'project_photos', project_ids: ['A'] });
ok(r.code === 200 && r.body.ok === true && r.body.errors === 0, 'project_photos answers ok with 0 errors (no refused parameter)');
ok(r.body.new_photos === 50, 'A: 50 new (134 listed, 83 held, 1 internal refused) -> got ' + r.body.new_photos);
ok(!mirror.has('101'), 'the internal photo never reaches the mirror');
ok(mirror.get('134') && mirror.get('134').project_id === 'A' && mirror.get('134').preview_url === 'https://img/134-w', 'a collaborator row carries project_id and preview_url');
ok(r.body.next_offset === null, 'explicit ids: no next_offset');
// 2) a second run writes nothing new
r = await call('POST', { action: 'project_photos', project_ids: ['A'] });
ok(r.body.new_photos === 0, 'A again: 0 new');
// 3) offset loop over all projects: B by page/per_page, C ignoring paging must stop
const before = ccCalls;
r = await call('POST', { action: 'project_photos', offset: 0, count: 2 });
ok(r.body.projects_done === 2 && r.body.next_offset === 2 && r.body.total_projects === 3, 'offset pass: 2 done, next_offset 2 of 3');
ok([...mirror.keys()].filter(k => +k >= 1000 && +k < 1150).length === 150, 'B: all 150 read through the cursor');
r = await call('POST', { action: 'project_photos', offset: 2, count: 2 });
ok(r.body.projects_done === 1 && r.body.next_offset === null, 'last batch: next_offset null');
ok([...mirror.keys()].filter(k => +k >= 2000).length === 100, 'C: 100 read');
ok(ccCalls - before < 12, 'C (ignores paging) did not loop: ' + (ccCalls - before) + ' CompanyCam calls');
// 4) admins only
const sav = globalThis.fetch;
globalThis.fetch = async (url, init) => { const u = new URL(String(url)); if (u.pathname === '/auth/v1/user') return new Response(JSON.stringify({ email: 'rep@cardinalrenovations.net' }), { status: 200 });
  if (u.pathname.includes('team_profiles')) return new Response(JSON.stringify([{ role: 'sales' }]), { status: 200 }); return sav(url, init); };
r = await call('POST', { action: 'project_photos', project_ids: ['A'] });
ok(r.code === 403, 'a non-admin is refused (403)');
globalThis.fetch = sav;
// 5) cron: still the top-up, plus the project pass on the recent projects
r = await call('GET', undefined, { authorization: 'Bearer cron-test' });
ok(r.code === 200 && r.body.project_photos_pass && r.body.project_photos_pass.ok === true, 'cron runs the project pass too');
ok(r.body.project_photos_pass.projects_done === 2, 'cron: 2 recent projects (A, C) -> ' + r.body.project_photos_pass.projects_done);
r = await call('GET', undefined, { authorization: 'Bearer wrong' });
ok(r.code === 401, 'cron with a wrong secret is refused');
// 6) the key never comes back
const all = JSON.stringify(r);
ok(!all.includes('cc-test-key') && !all.includes('svc-test-key'), 'no key in any answer');
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
