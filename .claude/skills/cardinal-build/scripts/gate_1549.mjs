import * as GENV from './gate_env.mjs';
/* gate_1549.mjs - the Pre-Install Guide is no longer emailed when a build day is booked.
   usage: node gate_1549.mjs [index.html]      GREEN on 1549, RED (named, no crash) on 1548.
   Drives the SHIPPED app in Chromium (gate_1403_lib boot, the recording mock), as Theo:
     A  adb.create of a build day (kind 'job') for a roofing client WITH an email posts nothing to
        /api/senddoc and writes no client_guide_sends row
     B  adb.update attaching that client to an existing build day: the same
     C  a plain appointment: the same (it never sent; kept so the gate covers every booking path)
     D  the hand path still works: CardinalGuide.send / sendFor exist, and sendFor posts ONE
        /api/senddoc to the client's address and records the send
   Every name and address is made up. */
import path from 'path';
const REPO = GENV.REPO.slice(0, -1);
const INDEX = path.resolve(process.argv[2] || path.join(REPO, 'index.html'));
process.env.APPFILE = INDEX;
const { boot, log } = await import(GENV.url(REPO + '/.claude/skills/cardinal-build/scripts/gate_1403_lib.mjs'));
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(3); }, 240000).unref();
let pass = 0; const fails = [];
const ok = (c, name, d) => { if (c) { pass++; console.log('  PASS  ' + name); } else { fails.push(name); console.log('  FAIL  ' + name + (d !== undefined ? '  -> ' + JSON.stringify(d).slice(0, 400) : '')); } };
const T = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ' (could not run on this build)', String(e.message || e).split('\n')[0]); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const SEED = `(function(){ var S=window.__SEED__; var r=S.projects.find(function(p){return p.id==='R1';});
  S.projects.push(Object.assign({}, r, { id:'G1', name:'Sample Larch', stage:'Approved', address:'7 Larch Ct', email:'larch@example.test' }));
  S.projects.push(Object.assign({}, r, { id:'G2', name:'Sample Alder', stage:'Approved', address:'9 Alder Ct', email:'alder@example.test' }));
  S.appointments = S.appointments || [];
  S.appointments.push({ id:'AP9', title:'Build day', appt_date:'2027-01-12', appt_time:null, project_id:null, notes:null, kind:'job', created_by:'theo@cardinalrenovations.net' });
})();`;

const { browser, page } = await boot('theo', { instr: false, seed: SEED });
const sends = () => log.filter(l => /^API POST \/api\/senddoc/.test(l));
const guideWrites = () => page.evaluate(() => (window.__WRITES__.splice(0) || []).filter(w => w.table === 'client_guide_sends' && w.op !== 'select').length);
await page.evaluate(() => { ['landingView', 'loginView'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
  window.notifyTeam = async function () { return { ok: true }; }; window.__WRITES__ = []; });

await T('A  booking a build day', async () => {
  const before = sends().length;
  const has = await page.evaluate(() => !!(window.cacheProjects || []).find(p => p.id === 'G1'));
  await page.evaluate(async () => { await adb.create({ title: 'Build day', appt_date: '2027-01-14', appt_time: null, project_id: 'G1', notes: null, kind: 'job' }); });
  await sleep(2500);
  ok(has, 'A  the seeded roofing client is in cacheProjects (else A/B prove nothing)');
  ok(sends().length === before, 'A  booking a build day emails the client nothing', sends().slice(before));
  ok(await guideWrites() === 0, 'A  …and records no guide send');
});
await T('B  attaching a job to an existing build day', async () => {
  const before = sends().length;
  await page.evaluate(async () => { cacheAppts = await adb.list(); await adb.update('AP9', { project_id: 'G2' }); });
  await sleep(2500);
  ok(sends().length === before, 'B  attaching the job emails the client nothing', sends().slice(before));
  ok(await guideWrites() === 0, 'B  …and records no guide send');
});
await T('C  a plain appointment', async () => {
  const before = sends().length;
  await page.evaluate(async () => { await adb.create({ title: 'Call', appt_date: '2027-01-15', appt_time: '10:00', project_id: 'G1', notes: null, kind: 'appt' }); });
  await sleep(1500);
  ok(sends().length === before, 'C  a plain appointment emails nothing');
});
await T('D  the hand path', async () => {
  const api = await page.evaluate(() => ({ send: typeof (window.CardinalGuide || {}).send, sendFor: typeof (window.CardinalGuide || {}).sendFor }));
  ok(api.send === 'function' && api.sendFor === 'function', 'D  CardinalGuide.send and .sendFor are still exported', api);
  const before = sends().length;
  const r = await page.evaluate(async () => { const pr = cacheProjects.find(p => p.id === 'G1'); try { return await window.CardinalGuide.sendFor(pr, {}, { force: true }); } catch (e) { return { err: String(e && e.message || e) }; } });
  await sleep(800);
  const s = sends().slice(before);
  ok(s.length === 1 && /larch@example\.test/.test(s[0]), 'D  sending by hand posts ONE email to the client', { r, s });
  ok(await guideWrites() === 1, 'D  …and records the send');
});

const errs = log.filter(l => /^PAGEERROR/.test(l));
ok(errs.length === 0, 'no page errors', errs.slice(0, 3));
await browser.close();
console.log((fails.length ? 'RED' : 'GREEN') + '  ' + pass + ' passed, ' + fails.length + ' failed');
process.exit(fails.length ? 1 : 0);
