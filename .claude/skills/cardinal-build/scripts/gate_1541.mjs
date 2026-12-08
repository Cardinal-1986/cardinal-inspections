// gate_1541: the claim page leads with the money (Theo's pick C), and the client page
// stops repeating the claim. Runs the SHIPPED moneyFirst() against real claim shapes.
// Run: node gate_1541.mjs [path-to-index.html]   (the 1540 file is the negative control)
import fs from 'node:fs';
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// 1. moneyFirst, extracted and executed
let mf = null;
const i = src.indexOf('  function moneyFirst(c, m) {'), j = src.indexOf('\n  function renderDetail() {', i);
try {
  const fmt = v => Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = v => (v == null || v === '') ? '—' : '$' + fmt(v);
  if (i > 0 && j > i) mf = new Function('money', src.slice(i, j) + '; return moneyFirst;')(money);
} catch (e) { console.log('  extract: ' + e.message); }
ok(typeof mf === 'function', 'moneyFirst extracts and compiles');
const W = (h, cls) => { const m = h.match(new RegExp('<i class="' + cls + '" style="width:([\\d.]+)%')); return m ? Number(m[1]) : null; };
if (mf) {
  const M = (o) => Object.assign({ rcv: 20000, acv: 15000, depreciation: 5000, deductible: 1000, received: 0, approvedSupp: 0, billable: 20000, outstanding: 20000, pendingCount: 0, pendingReq: 0 }, o);
  let h = mf({}, M({}));
  ok(/cr-c-money-big">\$20,000\.00</.test(h), 'the big number is the approved total');
  ok(W(h, 'rec') === 0 && W(h, 'ded') === 5 && W(h, 'owe') === 95, 'nothing paid: deductible 5%, still owed 95%');
  h = mf({}, M({ received: 15000, outstanding: 5000 }));
  ok(W(h, 'rec') === 75 && W(h, 'ded') === 5 && W(h, 'owe') === 20, 'carrier paid 15k: 75 / 5 / 20');
  h = mf({}, M({ received: 19500, outstanding: 500 }));
  ok(W(h, 'ded') === 2.5 && W(h, 'owe') === 0, 'last $500 owed is drawn as deductible, not carrier');
  h = mf({ deductible_waived: true }, M({ received: 15000, outstanding: 5000 }));
  ok(W(h, 'ded') === 0 && W(h, 'owe') === 25 && /WAIVED/.test(h), 'waived deductible: no deductible slice, WAIVED shown');
  h = mf({}, M({ rcv: 20000, approvedSupp: 4000, billable: 24000, outstanding: 24000 }));
  ok(/cr-c-money-big">\$24,000\.00</.test(h) && /Approved supplements/.test(h), 'supplements join the total and get a row');
  h = mf({}, M({ received: 25000, outstanding: 0 }));
  ok(W(h, 'rec') === 100, 'overpaid never draws past 100%');
  h = mf({}, M({ rcv: 0, acv: 0, depreciation: 0, billable: 0, outstanding: 0 }));
  ok(!/cr-c-split/.test(h) && /No approved amount yet/.test(h), 'no approved amount: no bar, says so');
  h = mf({}, M({ pendingCount: 2, pendingReq: 3000 }));
  ok(/2 supplements awaiting a decision/.test(h), 'pending supplements are named, not counted');
}
ok(/\$\{moneyFirst\(c, _cm\)\}\s*<div class="cr-c-facts">/.test(src), 'the money sits above the facts');
ok(!/<!-- Financial summary card -->/.test(src), 'the old four-cell Financials card is gone');

// 2. client page: one place for the claim
ok(!/_insHtml = '<div class="projInsBlock">'/.test(src), 'client page: carrier/claim rows under the address are gone');
ok(!/function renderInsurancePanel\(\)/.test(src) && !/^\s*renderInsurancePanel\(\);/m.test(src), 'client page: Insurance Information card is retired');
ok(/<div id="insCard" style="display:none;"><\/div>/.test(src), '#insCard stays in markup (allow-list + cr-pp anchor)');
ok(/host\.className = 'cr-claimstrip';/.test(src), 'the claim strip with Open full claim stays');
ok(/<button class="cr-c-h-btn" data-act="edit">&#9998; Edit<\/button>/.test(src), 'claim details are still editable on the claim (Claim Info > Edit)');
ok(/:root\[data-theme="rb-light"\] #cr-claims-mount \.cr-c-money\{/.test(src), 'the money header has a light twin');

console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
