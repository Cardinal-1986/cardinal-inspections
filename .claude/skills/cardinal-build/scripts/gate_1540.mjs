// gate_1540: ONE claims list (Theo's insurance cleanup, step 2, pick A).
// Static wiring + the SHIPPED isMine()/quickHit() executed against real data shapes.
// Run: node gate_1540.mjs [path-to-index.html]   (the 1539 file is the negative control)
import fs from 'node:fs';
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const grab = (name, from = 0) => { const i = src.indexOf('function ' + name + '(', from); if (i < 0) return '';
  let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  return src.slice(i, j + 1); };

// 1. menu: three rows in the Insurance section, in order
const m = src.indexOf('<div class="navsec">Insurance</div>');
const sec = m < 0 ? '' : src.slice(m, src.indexOf('<div class="navsec">', m + 10));
const navs = [...sec.matchAll(/data-nav="([a-z]+)"/g)].map(x => x[1]);
ok(JSON.stringify(navs) === '["claimstracker","desk","insresources"]', 'menu Insurance section is Claims, Supplement Desk, Insurance Resources (' + navs.join(',') + ')');
ok(/data-nav="claimstracker" data-cri="flag lg">Claims</.test(sec), 'the row reads "Claims"');

// 2. every door lands on the one list
const nav = src.indexOf("else if(nav === 'claimstracker'){");
ok(nav > 0 && /showInsuranceClients\(\)/.test(src.slice(nav, nav + 250)), 'menu Claims opens Insurance Clients');
ok(/window\.CardinalClaims = \{\s*open:\s*toClaimsList,/.test(src), 'CardinalClaims.open (banner pill, palette, hub) is the one list');
ok((src.match(/\[data-act="back"\]'\)\.onclick = toClaimsList;/g) || []).length === 2, "a claim's Back returns to the one list");
ok(/function toClaimsList\(\) \{\s*close\(\);/.test(src), 'leaving the claims module closes its mount first');

// 3. the list: quick chips, run for real
const ic = src.indexOf('<script id="cr-ic-script">');
const body = grab('isMine', ic) + grab('quickHit', ic);
let quickHit = null;
try {
  quickHit = new Function('window', 'ck', 'claimOf', 'normStage', body + 'return quickHit;')(
    { currentUser: { email: 'Theo@x.com' } },
    (pr) => pr.checklist,
    (pr) => pr.claim || {},
    (s) => s);
} catch (e) { console.log('  extract: ' + e.message); }
ok(typeof quickHit === 'function', 'isMine/quickHit extract and compile');
if (quickHit) {
  const P = (stage, assigned, created_by, sup) => ({ stage, created_by, checklist: { lead: { assigned } }, claim: { supplement_status: sup } });
  ok(quickHit(P('Lead', [], 'x'), '__active__') && !quickHit(P('Closed', [], 'x'), '__active__') && !quickHit(P('Lost', [], 'x'), '__active__'), 'Active = everything but Closed and Denied');
  ok(quickHit(P('Lead', [], 'x', 'filed'), '__supplements__') && !quickHit(P('Lead', [], 'x', 'none'), '__supplements__'), 'Supplements = a filed supplement');
  ok(quickHit(P('Lead', ['theo@x.com'], 'joan@x.com'), '__mine__'), 'Mine: assigned to me (case-insensitive)');
  ok(!quickHit(P('Lead', ['joan@x.com'], 'theo@x.com'), '__mine__'), 'Mine: someone else assigned wins over who created it');
  ok(quickHit(P('Lead', [], 'THEO@x.com'), '__mine__'), 'Mine: unassigned falls back to who created it');
}
ok(/var QUICK = \[\['__active__','Active'\],\['__supplements__','Supplements'\],\['__mine__','Mine'\]\];/.test(src), 'quick chips come first: Active, Supplements, Mine');
ok(/if\(stage\.indexOf\('__'\) === 0\)\{\s*if\(!quickHit\(pr, stage\)\) return false;/.test(src), 'the filter uses the same predicate as the chip counts');

// 4. the two ways to start a claim, and the adjuster link
ok(/data-act="newclaim" class="pri">\+ New claim</.test(src) && /getElementById\('icAddBtn'\); if\(a\) a\.click\(\);/.test(src), '+ New claim reuses the existing Add-insurance-client button');
ok(/data-act="scope">From a scope</.test(src) && /CardinalSolIntake\.open\(\);\s*\};/.test(src), 'From a scope opens the Scope of Loss intake');
ok(/class="cr-cth-adjlink" data-go="adjusters">Adjuster directory/.test(src), 'Adjuster directory link under the hub Carriers heading');
ok((src.match(/^claims:'/gm) || []).length === 2, 'desktop rail has an icon for the renamed "Claims" row in both icon sets');
ok(/#cr-ic-bar \.cr-ic-new button\{min-height:44px/.test(src), 'the new buttons clear the 44px tap floor');

console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
