// harness.mjs - one stand-in world per test: PGlite with the real setup applied, fake Anthropic / CDN / storage.
import { WT } from './paths.mjs';
import { makeDb, seed, sqlFile, execNotices, fingerprints, rpcAs } from './db.mjs';
import { FakeAnthropic, makeFetch, wireImages, ENV, KEYS } from './fakes.mjs';

const E = await import(WT + '/api/_describe.js');

// No test may reach the network: the job only ever gets the fake fetch, and anything that falls back to the
// global one (an SDK default, a stray call) fails here instead of going out.
export const globalFetchCalls = [];
if (!globalThis.__haikuNetGuard) {
  globalThis.__haikuNetGuard = true;
  globalThis.fetch = async (url) => {
    globalFetchCalls.push(String(url));
    throw new Error('network disabled in the haiku_describe tests: ' + new URL(String(url)).host);
  };
}

export async function world(opts = {}) {
  const db = await makeDb();
  const ids = await seed(db, opts.seed);
  const setupNotices = await execNotices(db, sqlFile('photo_describe_setup.sql'));
  // the CompanyCam CDN is a source until cdn_until (5 Jan 2027 by default): the tests keep it open whatever the date,
  // and the source tests close it themselves
  await db.query(`update public.photo_ai_state set cdn_until = now() + interval '30 days' where id = 1`);
  const cdn = new Map(), storage = new Map();
  await wireImages(db, cdn, storage, opts.pick);
  const anthropic = new FakeAnthropic(opts.anthropic);
  const netlog = [];
  const fetch = makeFetch({ db, anthropic, cdn, storage, rpcFaults: opts.rpcFaults || {}, rpcBodies: opts.rpcBodies || {}, log: netlog });
  const outputs = [];
  const w = {
    db, ids, cdn, storage, anthropic, fetch, outputs, netlog, setupNotices, E,
    async sql(q, p) { return (await db.query(q, p || [])).rows; },
    // fresh (round 13): the described and given-up counts counted now (a pass's own look counts them at most hourly)
    async state() { return rpcAs(db, 'service_role', 'photo_ai_state', { fresh: true }); },
    async set(patch) { return rpcAs(db, 'service_role', 'photo_ai_state_set', patch); },
    async tick(extra) {
      // passMinutes (round 17): the passes this many minutes apart, for the job's run of failed downloads (dl_run_at,
      // epoch seconds of the database clock): its entries move back by that much before each pass
      if (opts.passMinutes) {
        await db.query(`update public.photo_ai_state set dl_run_at = array(select x - $1::bigint from unnest(dl_run_at) with ordinality as u(x, o) order by o)
                         where id = 1 and cardinality(dl_run_at) > 0`, [Math.round(opts.passMinutes * 60)]);
      }
      const ctx = { fetch, env: Object.assign({}, ENV, opts.env || {}) };
      if (opts.budgetMs) ctx.budgetMs = opts.budgetMs;
      const out = await E.tick(Object.assign(ctx, extra || {}));
      outputs.push(out);
      return out;
    },
    // ticks until nothing is left to do. Photos waiting out a soft failure (not_before) are waited for by
    // moving their wait into the past - the stand-in for the clock running on - unless skipWaits is false.
    async runUntilQuiet(max = 60, { skipWaits = true } = {}) {
      let waitsSkipped = 0;
      for (let i = 1; i <= max; i++) {
        const out = await w.tick();
        const S = await w.state();
        const open = (await w.sql(`select count(*)::int n from public.photo_ai_batches
                                    where status in ('pending','submitted','collecting')
                                       or (status = 'collected' and batch_id is not null and deleted_at is null)`))[0].n;
        if (['paused', 'off'].includes(S.mode) && !open) return { ticks: i, S, out, waitsSkipped };
        if (S.mode === 'run' && Number(S.waiting_cc) + Number(S.waiting_pp) === 0 && open === 0) {
          if (skipWaits && Number(S.backing_off) > 0) {
            await w.sql(`update public.photo_ai_queue set not_before = now() - interval '1 second' where not_before > now()`);
            waitsSkipped++;
            continue;
          }
          return { ticks: i, S, out, waitsSkipped };
        }
      }
      throw new Error('did not settle in ' + max + ' ticks');
    },
    fingerprints: () => fingerprints(db),
    // keys, links, paths and job details must never appear in what the job says or stores about itself
    async leakReport() {
      const said = JSON.stringify(outputs);
      const stored = JSON.stringify(await w.sql(`select items, samples, note, counts, usage from public.photo_ai_batches`)) +
                     JSON.stringify(await w.sql(`select dry_run_report, pilot_report, reason from public.photo_ai_state`)) +
                     JSON.stringify(await w.sql(`select last_rule, soft_rule from public.photo_ai_queue`));
      const bad = [];
      for (const [where, text] of [['replies', said], ['ledger', stored]]) {
        for (const t of [KEYS.service, KEYS.anthropic, 'http', 'static.companycam', 'projects/', 'Test Job', 'Test Street', 'Crew Member',
                         'Quimby', 'Wexford', 'Rep Person', 'Testville']) {
          if (text.includes(t)) bad.push(where + ' holds ' + t);
        }
      }
      return bad.concat(anthropic.leaks);
    }
  };
  return w;
}

export async function startIn(w, mode, extra) {
  await w.sql(`update public.photo_ai_state set mode = $1, batch_n = $2, pilot_n = $3, probe_ok = $4 where id = 1`,
    [mode, (extra && extra.batch_n) || 10, (extra && extra.pilot_n) || 8, !!(extra && extra.probe_ok)]);
}
