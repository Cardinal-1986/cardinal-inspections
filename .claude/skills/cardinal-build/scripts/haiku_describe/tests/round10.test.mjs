// round10.test.mjs - the round-10 review fix (the sixth review), against the stand-in world (PGlite + the real setup
// SQL, the real @anthropic-ai/sdk talking to the in-process fake Anthropic, a fake CDN and storage). Fake data only.
//   V1  a resume after undo_descriptions sends a NEW pilot before any run batch. The pilot from before the undo is
//       never judged again: had it passed, judging it again would start the full run on a build no pilot has tried;
//       had it failed, it would pause again with the old reason and the fix would never be tried. undo_descriptions
//       sets photo_ai_state.pilot_after_id (the ledger's last id at the undo); photo_ai_state's 'pilot' is the newest
//       pilot row above it, so after an undo there is no pilot until a new one is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, startIn } from './lib/harness.mjs';
import * as F from './lib/fakes.mjs';
import * as D from './lib/db.mjs';

const say = (...a) => console.log('   ', ...a);
const run = (w, f) => D.execNotices(w.db, D.sqlFile(f));
const key = id => 'cc-' + id;
// every CompanyCam photo in its own project, so the pilot spread (one photo per project) fills
const spread = w => w.sql(`update public.companycam_photos set project_id = 'q' || id`);
const lastId = async w => Number((await w.sql(`select coalesce(max(id), 0)::int m from public.photo_ai_batches`))[0].m);
const batchesAfter = async (w, mark) => w.sql(
  `select id::int as id, kind from public.photo_ai_batches where id > $1 and kind <> 'probe' order by id`, [mark]);
const OLD_FAILURE = /12 of 12 answers could not tell what the photo is/;

// A pilot of 12 that passes (and the run starts) or fails (paused for a new pilot), then RUNBOOK H: pause, the passes
// collect and delete, undo_descriptions. Returns the old pilot's ledger id and the ledger's last id at the undo.
async function pilotThenUndo(w, { fail }) {
  await spread(w);
  await startIn(w, 'pilot', { pilot_n: 12, batch_n: 10, probe_ok: true });
  if (fail) {
    const ids = (await D.rpcAs(w.db, 'service_role', 'photo_ai_claim', { n: 12, pilot: true, peek: true })).items.map(x => x.id);
    assert.equal(ids.length, 12);
    w.anthropic.opts.script = Object.fromEntries(ids.map(id => [key(id), [F.ok(F.UNSURE_ANSWER), F.ok(F.UNSURE_ANSWER)]]));
  }
  await w.tick();                                   // the pilot is sent
  await w.tick();                                   // collected and judged
  let S = await w.state();
  const oldPilot = Number(S.pilot.ledger_id);
  if (fail) {
    assert.deepEqual([S.mode, S.resume_mode], ['paused', 'pilot']);
    assert.match(String(S.reason), OLD_FAILURE);
  } else {
    assert.equal(S.mode, 'run', String(S.reason));
    await w.tick(); await w.tick();                 // run batches sent and collected
    assert.ok((await batchesAfter(w, oldPilot)).some(b => b.kind === 'run'), 'the run started after the pilot passed');
    await run(w, 'photo_describe_pause.sql');
  }
  await w.tick(); await w.tick();                   // a paused job collects and deletes what is left
  await run(w, 'photo_describe_undo_descriptions.sql');
  S = await w.state();
  const mark = await lastId(w);
  say('after undo:', S.mode, S.resume_mode, '| old pilot ledger', oldPilot, '| the job\'s pilot now', S.pilot ? 'ledger ' + S.pilot.ledger_id : 'none',
      '| pilot_after_id', S.pilot_after_id, '| ledger last id', mark);
  assert.deepEqual([S.mode, S.resume_mode, S.pilot_report, S.probe_ok], ['paused', 'dry_run', null, false]);
  return { oldPilot, mark, after: S };
}
// what status.sql and the admin summary show right after the undo: no pilot (none yet), not the one from before
function noPilotAfterUndo({ mark, after }) {
  assert.equal(after.pilot, null, 'after an undo the job has no pilot, not the one from before');
  assert.equal(Number(after.pilot_after_id), mark);
}

// after the undo: "the fix" (every answer good), resume, five passes. The first batch after the undo must be a new
// pilot; every pilot judged must be one sent after the undo; run batches only once that new pilot passed.
async function resumeAndCheck(w, { oldPilot, mark }) {
  w.anthropic.opts.script = {};
  await run(w, 'photo_describe_resume.sql');
  const outs = [];
  for (let i = 0; i < 5; i++) outs.push(await w.tick());
  const sent = await batchesAfter(w, mark);
  const gates = outs.map(o => o.pilot && o.pilot.gate).filter(Boolean);
  const S = await w.state();
  say('passes after the resume:', JSON.stringify(outs.map(o => ({ mode: o.mode, dry: !!o.dry_run,
    pilot: o.pilot && (o.pilot.gate ? 'gate ledger ' + o.pilot.gate.ledger_id + (o.pilot.gate.passed ? ' passed' : ' failed') : Object.keys(o.pilot)),
    run: o.run && (o.run.submitted || o.run.stopped || o.run.idle || Object.keys(o.run)) }))));
  say('batches after the undo, in order:', JSON.stringify(sent), '| old pilot ledger', oldPilot, '| mode now', S.mode, '|', S.reason);
  assert.equal(outs[0].mode, 'dry_run', 'a resume after an undo starts at the dry run');
  assert.equal(sent[0] && sent[0].kind, 'pilot', 'the first batch after an undo and a resume must be a NEW pilot');
  assert.ok(!gates.some(g => Number(g.ledger_id) <= mark), 'a pilot from before the undo was judged again (ledger ' + oldPilot + ')');
  assert.equal(gates.length, 1, 'one new pilot, judged once');
  assert.equal(Number(gates[0].ledger_id), sent[0].id);
  assert.equal(gates[0].passed, true);
  const firstRun = sent.findIndex(b => b.kind === 'run');
  assert.ok(firstRun > 0, 'run batches only after the new pilot');
  assert.equal(S.mode, 'run');
  assert.ok(!OLD_FAILURE.test(String(S.reason)), 'the old pilot failure came back: ' + S.reason);
  assert.equal(Number(S.pilot.ledger_id), sent[0].id, 'the job\'s pilot is the new one');
  return { sent, gates };
}

test('V1a. an old pilot that PASSED: after undo + resume a new pilot goes out before any run batch (never straight into the run)', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
  const r = await pilotThenUndo(w, { fail: false });
  await resumeAndCheck(w, r);
  noPilotAfterUndo(r);
});

test('V1b. an old pilot that FAILED: after undo + resume the fix is tried on a new pilot, never paused again on the old reason', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
  const r = await pilotThenUndo(w, { fail: true });
  await resumeAndCheck(w, r);
  noPilotAfterUndo(r);
});

test('V1c. stop after checks: after undo + resume the job waits after the dry run, then after the NEW pilot', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
  const r = await pilotThenUndo(w, { fail: false });
  await run(w, 'photo_describe_stop_after_checks.sql');
  await run(w, 'photo_describe_resume.sql');
  await w.tick();                                   // the dry run, then a wait for go
  let S = await w.state();
  assert.deepEqual([S.mode, S.resume_mode, S.reason], ['paused', 'pilot', 'dry run done; waiting for go']);
  await run(w, 'photo_describe_resume.sql');
  const t1 = await w.tick();                        // a new pilot is sent (not the old one judged)
  assert.ok(t1.pilot && !t1.pilot.gate, 'the old pilot was judged: ' + JSON.stringify(t1.pilot));
  const t2 = await w.tick();                        // the new pilot, collected and judged
  S = await w.state();
  const sent = await batchesAfter(w, r.mark);
  say('pilot passes:', JSON.stringify(t1.pilot && Object.keys(t1.pilot)), JSON.stringify(t2.pilot && t2.pilot.gate && { ledger: t2.pilot.gate.ledger_id, passed: t2.pilot.gate.passed }), '|', S.mode, S.reason);
  assert.deepEqual(sent.map(b => b.kind), ['pilot']);
  assert.equal(Number(t2.pilot.gate.ledger_id), sent[0].id);
  assert.deepEqual([S.mode, S.resume_mode, S.reason], ['paused', 'run', 'pilot passed; waiting for go']);
});

test('V1d. a setup run again after an undo keeps the mark: the old pilot stays history', async () => {
  const w = await world({ seed: { cc: 40, pp: 0, gemini: 0 } });
  const r = await pilotThenUndo(w, { fail: true });
  await run(w, 'photo_describe_setup.sql');
  const S = await w.state();
  assert.equal(S.pilot, null);
  assert.equal(Number(S.pilot_after_id), r.mark);
});
