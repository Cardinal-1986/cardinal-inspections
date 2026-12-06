// round16.test.mjs - the round-16 review fix, against the stand-in world (PGlite + the real setup SQL, the real
// @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   T1  after a refusal wave, the photos it marked come back (often one per batch once nothing fresh is waiting); one
//       the model refuses again is given up as its own outcome and is NOT a "first answer" for the run's pass check:
//       photo_ai_batch_collect leaves marked items (r: true) out of first_answered / first_stored, as pilotGate leaves
//       them out of its parse rate. Before, every ten of them paused the job ("only 0 of 10 first answers ... stored").
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';

const say = (...a) => console.log('   ', ...a);
const REFUSAL = F.ok(F.GOOD, { stop_reason: 'refusal' });
const n = async (w, q, p) => (await w.sql(q, p))[0].n;

// the clock running on: every time the job keeps (and the fake Anthropic's batch dates) moved into the past
async function age(w, secs) {
  const p = [Number(secs)];
  const i = 'make_interval(secs => $1)';
  await w.sql(`update public.photo_ai_state set updated_at = updated_at - ${i}, post_hold_until = post_hold_until - ${i},
                 tick_until = tick_until - ${i}, counts_at = counts_at - ${i},
                 dl_run_at = array(select x - $1::bigint from unnest(dl_run_at) with ordinality as u(x, o) order by o) where id = 1`, p);
  await w.sql(`update public.photo_ai_batches set created_at = created_at - ${i}, submitted_at = submitted_at - ${i},
                 lease_until = lease_until - ${i}, collected_at = collected_at - ${i}, deleted_at = deleted_at - ${i},
                 abandoned_at = abandoned_at - ${i}`, p);
  await w.sql(`update public.photo_ai_queue set lease_until = lease_until - ${i}, not_before = not_before - ${i}, updated_at = updated_at - ${i}`, p);
  for (const b of w.anthropic.batches.values()) b.created_at = new Date(Date.parse(b.created_at) - secs * 1000).toISOString();
}

// drive the job to the end, resuming every pause (as Theo would) and noting why it paused
async function drain(w, max = 200) {
  const reasons = [];
  for (let i = 0; i < max; i++) {
    await w.tick();
    const S = await w.state();
    if (S.mode === 'paused' || S.mode === 'off') {
      reasons.push(String(S.reason));
      await D.execNotices(w.db, D.sqlFile('photo_describe_resume.sql'));
    }
    const open = await n(w, `select count(*)::int n from public.photo_ai_batches
                              where status in ('pending','submitted','collecting')
                                 or (status = 'collected' and batch_id is not null and deleted_at is null)`);
    if (S.mode === 'run' && Number(S.waiting_cc) + Number(S.waiting_pp) === 0 && Number(S.backing_off) === 0 && open === 0) return reasons;
    await age(w, 7200);
  }
  throw new Error('did not settle in ' + max + ' passes; pauses: ' + JSON.stringify(reasons));
}

test('T1. marked photos refused again after a refusal wave are given up as their own outcome and pause nothing: only the wave pauses the run', async () => {
  for (const [photos, batchN, refusers] of [[40, 20, 12], [60, 30, 25]]) {
    const w = await world({ seed: { cc: photos, pp: 0 } });
    await w.sql(`update public.companycam_photos set project_id = 'q' || id`);
    await startIn(w, 'run', { batch_n: batchN, pilot_n: 10, probe_ok: true });
    // the newest photos go first (the lowest ids); the first `refusers` are declined every time they are sent
    w.anthropic.opts.script = Object.fromEntries(w.ids.cc.slice(0, refusers).map(id => ['cc-' + id, [REFUSAL]]));
    const reasons = await drain(w);
    const sizes = (await w.sql(`select n from public.photo_ai_batches where kind = 'run' order by id`)).map(r => r.n);
    const firsts = await w.sql(`select n, (counts->>'first_answered')::int fa, (counts->>'first_stored')::int fs
                                  from public.photo_ai_batches where kind = 'run' and status = 'collected' order by id`);
    say(`${photos} photos, batch_n ${batchN}, ${refusers} refusers: batches`, JSON.stringify(sizes), '| pauses', JSON.stringify(reasons.map(r => r.slice(0, 80))));
    assert.equal(reasons.length, 1, 'only the wave pauses: ' + JSON.stringify(reasons));
    assert.match(reasons[0], new RegExp(`^run batch: the model declined to describe ${refusers} of ${batchN} photos \\(refusals\\)`));
    assert.ok(sizes.filter(s => s === 1).length >= 10, 'the marked photos came back one per batch at the end');
    // a batch of marked photos alone has no first answer at all
    for (const b of firsts.filter(r => r.n === 1)) assert.deepEqual([b.fa, b.fs], [0, 0]);
    const q = await w.sql(`select status, last_rule, count(*)::int c from public.photo_ai_queue group by 1, 2 order by 1, 2`);
    assert.deepEqual(q.map(r => [r.status, r.last_rule, r.c]), [['done', null, photos - refusers], ['gave_up', 'refused', refusers]]);
    assert.equal(await n(w, `select count(*)::int n from public.companycam_photos where ai_model is not null`), photos - refusers);
  }
});
