// gate_1539: insurance details have ONE home - the claim record (insurance_claims).
// Runs the SHIPPED CardinalInsurance.save() against a recording Supabase stub, and checks
// every writer that used to write only the checklist now routes through it.
// Run: node gate_1539.mjs [path-to-index.html]   (the 1538 file is the negative control)
import fs from 'node:fs';
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const grab = (name, from = 0) => { const i = src.indexOf('function ' + name + '(', from); if (i < 0) return '';
  let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  const a = src.slice(i - 6, i) === 'async ' ? i - 6 : i;   // keep the async keyword
  return src.slice(a, j + 1); };

// 1. the Insurance card editor saves the claim record before the checklist
const ed = grab('openInsuranceEditor');
const iSave = ed.indexOf('_ci.save(pr, insObj)'), iLead = ed.indexOf('updateProjectLead(pr');
ok(iSave > 0 && iLead > iSave, 'Insurance card Edit saves the claim record, then the client copy');
ok(/did not save/.test(ed), 'a failed claim save is said out loud, not swallowed');

// 2. New Lead creates the claim record
const lf = src.indexOf("var pr = cacheProjects.find(function(x){ return x.id === pid; });");
const lfBody = lf < 0 ? '' : src.slice(lf, lf + 900);
ok(/lead\.insurance && window\.CardinalInsurance[\s\S]{0,120}await window\.CardinalInsurance\.save\(pr, lead\.insurance\)/.test(lfBody), 'New insurance lead creates its claim record');

// 3. the shipped save(): run it
const iu = src.indexOf('<script id="cr-iu-script">');
const nFn = grab('n', iu), shapeFn = grab('shape', iu), saveFn = grab('save', iu);
const calls = [];
const mk = (table) => { const q = { _t: table, _op: null, _p: null,
  update(p){ q._op = 'update'; q._p = p; return q; }, insert(p){ q._op = 'insert'; q._p = p; return q; },
  eq(){ return q; }, select(){ return q; },
  async single(){ calls.push({ t: q._t, op: q._op, p: q._p }); if (q._p && q._p.date_of_loss && !/^\d{4}-\d{2}-\d{2}$/.test(q._p.date_of_loss)) return { error: { message: 'invalid input syntax for type date' } };
    return { data: Object.assign({ id: 'c1', project_id: 'p1' }, q._p), error: null }; } }; return q; };
const win = { supa: { from: mk }, patchProjectCk: async () => {}, parseCkAll: () => ({ lead: {} }) };
let save = null;
try { save = new Function('window', 'cache', nFn + shapeFn + saveFn + 'return save;')(win, {}); } catch (e) { console.log('  extract: ' + e.message); }
ok(typeof save === 'function', 'save() extracts and compiles');
if (save) {
  let threw = null;
  try { await save({ id: 'p1', name: 'Pat Sample' }, { carrier: 'State Farm', claim_number: '12-3', date_of_loss: '3/13/26', deductible: '1000', rcv: '20000', acv: '15000', adjuster: { name: 'Al' } }); } catch (e) { threw = e; }
  const c = calls[calls.length - 1] || {};
  ok(!threw, 'a typed date like 3/13/26 does not sink the whole claim save');
  ok(c.t === 'insurance_claims' && c.op === 'insert' && c.p.carrier === 'State Farm' && c.p.approved_rcv === 20000 && c.p.approved_depreciation === 5000 && c.p.adjuster_name === 'Al', 'carrier, RCV, depreciation and adjuster land on the claim record');
  ok(c.p && !('date_of_loss' in c.p), 'non-ISO date is left off rather than sent');
  calls.length = 0;
  await save({ id: 'p1', name: 'Pat' }, { date_of_loss: '2026-03-13' });
  ok((calls[0] || {}).p && calls[0].p.date_of_loss === '2026-03-13', 'an ISO date still saves');
}

// 4. claim edit form refreshes the cache (edit + create)
const cm = src.indexOf("const { error } = await window.supa.from('insurance_claims').update(payload).eq('id', c.id);");
const cmBody = cm < 0 ? '' : src.slice(cm, cm + 1400);
ok((cmBody.match(/CardinalInsurance\.refresh\(\)/g) || []).length === 2, 'claim edit and create refresh the client-page cache');

// 5. strip Outstanding includes approved supplements
const st = src.indexOf("var rcv  = Number(claim.approved_rcv || 0);");
const stBody = st < 0 ? '' : src.slice(st - 900, st + 2400);
ok(/from\('insurance_supplements'\)/.test(stBody) && /var out  = Math\.max\(0, bill - paid\);/.test(stBody), 'client-page Outstanding counts approved supplements');
ok(/money\(paid\) \+ '<\/b> of ' \+ money\(bill\)/.test(stBody), '"Received X of Y" uses the same total');

console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
