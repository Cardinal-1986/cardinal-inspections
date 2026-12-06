// api/photo-describe.js - describes every job photo with Claude Haiku for Perch 'Ask' (haiku describe, 5 Dec 2026;
// since round 7 the model only picks closed choices and the sentence is built from them by code).
//
// GET  = the Vercel cron (every 5 minutes, vercel.json). Bearer CRON_SECRET; refused when it is not set.
//        Each run: collect finished batches and store what passes, then do what photo_ai_state.mode says:
//          dry_run -> build the requests for the pilot photos in memory, send nothing, report counts + cost
//          pilot   -> one batch of 200 photos (pilot_n), then the gate (answers stored, 'could not tell' share,
//                     errors, cost per photo and the projection)
//          run     -> one batch of up to 150 photos per run until none are waiting; then new photos as they come
//          paused / off -> nothing new is sent (paused still collects batches already sent)
// POST = admins only (Theo, Joan, or role admin), JSON {action}: 'status' | 'pause' | 'resume'.
// Off switch without a deploy: PHOTO_DESCRIBE_OFF=1 in Vercel, or photo_describe_off.sql.
//
// This route holds the Supabase service-role key, which can write any column of any table; only this code keeps
// it to the photo_ai_* database functions. What guards the photo description columns (ai_description, ai_choices,
// ai_model, ai_captioned_at / ai_described_at) is the database: a CHECK on each photo table, which holds for every
// writer (every stored choice from its list, the sentence exactly the one built from them), and one writer function,
// photo_ai_batch_collect(), which builds the sentence again itself. A bug here could still write other columns with
// the service key.
// Anthropic is called through the official SDK (@anthropic-ai/sdk, api/package.json) in _describe.js; a pass runs
// only on the production deployment (VERCEL_ENV=production) - anywhere else the engine refuses it.
// Replies and logs carry counts and batch ids only: never a key, an image URL, a path or a description. Errors are
// cut to a code and a short message with quoted values and digits removed (safeError / redact in _describe.js).
import { tick, summarize, rpc, setupCtx, safeError } from './_describe.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://yipslubcptjoarblzbpl.supabase.co').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || 'sb_publishable_aGsug3EBJjHX90BLKd5bLQ_zryUMqNZ').trim();
const FALLBACK_ADMINS = ['theo@cardinalrenovations.net', 'joan@cardinalrenovations.net'];

function cronAuthorised(req) {
  const secret = (process.env.CRON_SECRET || '').trim();
  if (!secret) return { ok: false, why: 'CRON_SECRET is not configured in Vercel, so the scheduled door is closed.' };
  const auth = req.headers.authorization || '';
  if (auth !== 'Bearer ' + secret) return { ok: false, why: 'Bad cron secret' };
  return { ok: true };
}

async function isAdmin(req, service) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return { ok: false, code: 401, error: 'Sign in required' };
  const who = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
  if (!who.ok) return { ok: false, code: 401, error: 'Invalid session' };
  const caller = await who.json();
  const email = ((caller && caller.email) || '').toLowerCase();
  if (!email) return { ok: false, code: 401, error: 'Invalid session' };
  if (FALLBACK_ADMINS.includes(email)) return { ok: true, email };
  const pr = await fetch(SUPABASE_URL + '/rest/v1/team_profiles?email=eq.' + encodeURIComponent(email) + '&select=role',
    { headers: { apikey: service, Authorization: 'Bearer ' + service } });
  if (pr.ok) {
    const rows = await pr.json();
    if (Array.isArray(rows) && rows[0] && String(rows[0].role).toLowerCase() === 'admin') return { ok: true, email };
  }
  return { ok: false, code: 403, error: 'Admins only' };
}

export default async function handler(req, res) {
  const isCron = req.method === 'GET';
  if (!isCron && req.method !== 'POST') { res.status(405).json({ error: 'GET (cron) or POST only' }); return; }
  const service = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!service) { res.status(500).json({ error: 'SUPABASE_SERVICE_ROLE_KEY not configured in Vercel' }); return; }

  try {
    if (isCron) {
      const c = cronAuthorised(req);
      if (!c.ok) { res.status(401).json({ error: 'Unauthorized', detail: c.why }); return; }
      const out = await tick({ fetch: globalThis.fetch, env: process.env });
      console.log('photo-describe', JSON.stringify({ mode: out.mode, busy: out.busy || undefined, error: out.error || undefined,
        collected: (out.collected || []).length, run: out.run || undefined, pilot: out.pilot ? Object.keys(out.pilot) : undefined,
        spent_usd: out.spent_usd }));
      res.status(out.error ? 500 : 200).json(out);
      return;
    }

    const who = await isAdmin(req, service);
    if (!who.ok) { res.status(who.code).json({ error: who.error }); return; }
    const ctx = setupCtx({ fetch: globalThis.fetch, env: process.env });
    const b = req.body || {};
    const by = who.email.split('@')[0].slice(0, 30);
    if (b.action === 'status') {
      // fresh (round 13): the described and given-up counts counted now; the passes count them at most hourly
      res.status(200).json(summarize(await rpc(ctx, 'photo_ai_state', { fresh: true })));
      return;
    }
    if (b.action === 'pause' || b.action === 'resume') {
      const S = await rpc(ctx, 'photo_ai_state', {});
      let patch;
      if (b.action === 'pause') {
        // already paused (or off): nothing to change - the job's own pause reason (what Theo has to read) stays
        patch = ['off', 'paused'].includes(S.mode) ? null : { mode: 'paused', reason: 'paused by ' + by,
          resume_mode: ['dry_run', 'pilot', 'run'].includes(S.mode) ? S.mode : S.resume_mode };
      } else {
        // a resume also ends a run of "too many requests" answers and its hold, and (round 13) the counts of failed
        // result downloads (as photo_describe_resume.sql does)
        patch = ['paused', 'off'].includes(S.mode) ? { mode: S.resume_mode || 'dry_run', reason: null, clear_hold: true } : null;
      }
      // only from the mode just read: if the job moved on in between, nothing is changed and the reply says so
      let after = patch ? await rpc(ctx, 'photo_ai_state_set', Object.assign({ updated_by: by, expect_mode: S.mode }, patch)) : S;
      let note = null;
      if (!after || after.ok === false) {
        after = await rpc(ctx, 'photo_ai_state', {});
        note = 'the job changed mode meanwhile; nothing was changed - look at the mode and ask again';
      }
      res.status(200).json(note ? Object.assign(summarize(after), { note }) : summarize(after));
      return;
    }
    res.status(400).json({ error: 'Unknown action (status, pause or resume)' });
  } catch (e) {
    const msg = safeError(e, [service, process.env.ANTHROPIC_API_KEY, process.env.ANTHROPIC_PHOTO_KEY]);
    console.log('photo-describe', JSON.stringify({ error: msg }));
    res.status(500).json({ error: msg });
  }
}
