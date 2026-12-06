// route.test.mjs - api/photo-describe.js: the cron door (CRON_SECRET) and the admin-only POST actions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import { ENV, KEYS } from './lib/fakes.mjs';
import { WT } from './lib/paths.mjs';
import { SUPABASE_URL } from './lib/db.mjs';

function res() {
  const r = { code: 0, body: null };
  r.status = c => { r.code = c; return r; };
  r.json = b => { r.body = b; return r; };
  return r;
}

test('route: cron needs CRON_SECRET; POST needs an admin session; replies never hold keys or links', async () => {
  const w = await world({ seed: { cc: 4, pp: 0 } });
  await startIn(w, 'run', { batch_n: 4, probe_ok: true });
  const saved = { fetch: globalThis.fetch, env: Object.assign({}, process.env) };
  const sessions = { 'tok-theo': 'theo@cardinalrenovations.net', 'tok-rep': 'rep@cardinalrenovations.net' };
  let raceOff = false;   // when set: the job is switched off between the route reading the state and changing it
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    if (raceOff && u.pathname === '/rest/v1/rpc/photo_ai_state_set') {
      raceOff = false;
      await w.sql(`update public.photo_ai_state set mode = 'off', reason = 'switched off by hand' where id = 1`);
    }
    if (u.origin === SUPABASE_URL && u.pathname === '/auth/v1/user') {
      const t = String((init.headers || {}).Authorization || '').replace('Bearer ', '');
      return sessions[t] ? new Response(JSON.stringify({ email: sessions[t] }), { status: 200 }) : new Response('{}', { status: 401 });
    }
    if (u.origin === SUPABASE_URL && u.pathname === '/rest/v1/team_profiles') return new Response('[{"role":"sales"}]', { status: 200 });
    return w.fetch(url, init);
  };
  Object.assign(process.env, ENV);
  delete process.env.CRON_SECRET;
  try {
    const { default: handler } = await import(WT + '/api/photo-describe.js');
    let r = res();
    await handler({ method: 'GET', headers: {} }, r);
    assert.equal(r.code, 401); assert.match(r.body.detail, /CRON_SECRET is not configured/);
    process.env.CRON_SECRET = 'cron-secret-test';
    r = res(); await handler({ method: 'GET', headers: { authorization: 'Bearer wrong' } }, r);
    assert.equal(r.code, 401);
    assert.equal(w.anthropic.calls.length, 0);
    r = res(); await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret-test' } }, r);
    assert.equal(r.code, 200); assert.equal(r.body.run.submitted, 4);
    r = res(); await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret-test' } }, r);
    assert.equal(r.code, 200); assert.equal(r.body.collected[0].written, 4);

    r = res(); await handler({ method: 'POST', headers: {}, body: { action: 'pause' } }, r);
    assert.equal(r.code, 401);
    r = res(); await handler({ method: 'POST', headers: { authorization: 'Bearer tok-rep' }, body: { action: 'pause' } }, r);
    assert.equal(r.code, 403);
    r = res(); await handler({ method: 'POST', headers: { authorization: 'Bearer tok-theo' }, body: { action: 'pause' } }, r);
    assert.equal(r.code, 200); assert.equal(r.body.mode, 'paused'); assert.equal(r.body.reason, 'paused by theo');
    r = res(); await handler({ method: 'POST', headers: { authorization: 'Bearer tok-theo' }, body: { action: 'status' } }, r);
    assert.equal(r.body.described.companycam, 4);
    r = res(); await handler({ method: 'POST', headers: { authorization: 'Bearer tok-theo' }, body: { action: 'resume' } }, r);
    assert.equal(r.body.mode, 'run');
    // a pause that loses a race with "off": off stays, and the reply says nothing was changed
    raceOff = true;
    r = res(); await handler({ method: 'POST', headers: { authorization: 'Bearer tok-theo' }, body: { action: 'pause' } }, r);
    assert.equal(r.code, 200);
    assert.equal(r.body.mode, 'off');
    assert.equal(r.body.reason, 'switched off by hand');
    assert.match(r.body.note, /changed mode meanwhile; nothing was changed/);
    r = res(); await handler({ method: 'PUT', headers: {} }, r);
    assert.equal(r.code, 405);
    const said = JSON.stringify(w.outputs) + JSON.stringify(r.body);
    for (const s of [KEYS.service, KEYS.anthropic, 'static.companycam', 'cron-secret-test']) assert.ok(!said.includes(s));
  } finally {
    globalThis.fetch = saved.fetch;
    for (const k of Object.keys(process.env)) if (!(k in saved.env)) delete process.env[k];
    Object.assign(process.env, saved.env);
  }
});
