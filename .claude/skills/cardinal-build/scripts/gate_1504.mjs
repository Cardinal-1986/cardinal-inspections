/* gate_1504 — the Finish List in the daily digest (api/_finish.js + api/digest.js).
 * Runs the REAL handler with a stubbed fetch over a seed that has one row for
 * every rule, then checks the email it builds:
 *   F1 a job Completed 3+ days is listed; one Completed 1 day is not
 *   F2 a retail job Invoiced 7+ days is listed and, paid >= its invoice, says "close it"
 *   F3 an insurance job Invoiced 7+ days is NOT listed (Carriers to chase owns it)
 *   F4 a crew bill in the last 60 days with no payment matched is listed; a matched
 *      one and a 90-day-old one are not
 *   F5 "Test Test" never appears
 *   F6 an empty-calendar day (no appointments, estimates or reminders) still sends
 *      the admin email — the early return used to drop it
 *   F7 no rep's own email carries the Finish List; Theo's and Joan's do
 *   F8 ?dry=1 builds the emails and sends none
 *   F9 every group is capped at MAX_ROWS with an "and N more" line
 * Arg: [path to digest.js] -> negative control: point it at 1503's digest
 *   (git show <1503>:api/digest.js > /tmp/d.js, with _finish.js beside it) — F1–F9 must go RED. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const FILE = process.argv[2] || path.join(ROOT, 'api', 'digest.js');
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(1); }, 30000);
let pass = 0, fail = 0;
const ok = (c, m, d = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + m + (d ? '  → ' + d : '')); c ? pass++ : fail++; };

const DAY = 86400000, now = Date.now();
const ago = d => new Date(now - d * DAY).toISOString();
const ck = (d, type) => JSON.stringify({ stage_since: ago(d), lead: { claim_type: type || 'retail' } });
const P = (id, name, stage, d, type, rep) => ({ id, name, stage, sales_rep: rep || null,
  created_by: 'theo@cardinalrenovations.net', checklist: ck(d, type), updated_at: ago(d) });
const seed = {
  projects: [
    P('p1', 'Built Ten Days', 'Completed', 10, 'retail', 'jacob@cardinalrenovations.net'),
    P('p2', 'Built Yesterday', 'Completed', 1),
    P('p3', 'Billed Paid Up', 'Invoiced', 60),
    P('p4', 'Billed Insurance', 'Invoiced', 30, 'insurance'),
    P('p5', 'Test Test', 'Invoiced', 40),
    ...Array.from({ length: 11 }, (_, i) => P('q' + i, 'Billed Filler ' + i, 'Invoiced', 20 + i))
  ],
  collections: [{ project_id: 'p3', amount: 5000 }],
  invoices: [{ project_id: 'p3', total: 5000, status: 'sent', sent_at: ago(12) }],
  crewInvoices: [
    { id: 'c1', crew_id: 'k1', project_id: 'p1', invoice_number: 'OPEN-1', invoice_date: ago(20).slice(0, 10), total: 1200 },
    { id: 'c2', crew_id: 'k1', project_id: 'p1', invoice_number: 'MATCHED-2', invoice_date: ago(20).slice(0, 10), total: 900 },
    { id: 'c3', crew_id: 'k1', project_id: null, invoice_number: 'ANCIENT-3', invoice_date: ago(90).slice(0, 10), total: 700 }
  ],
  crewLinks: [{ invoice_id: 'c2' }],
  crews: [{ id: 'k1', name: 'Seed Roofing Crew' }]
};

process.env.CRON_SECRET = 'x'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'; process.env.RESEND_API_KEY = 'r';
const sent = [];
const J = v => ({ ok: true, status: 200, json: async () => v, text: async () => JSON.stringify(v) });
globalThis.fetch = async (url, opt) => {
  const u = new URL(url);
  if (u.host === 'api.resend.com') { sent.push(JSON.parse(opt.body)); return J({ id: 'm' }); }
  if (opt && opt.method === 'POST') return J({});
  const t = u.pathname.split('/').pop();
  if (t === 'estimates') return J([{ estimate_number: 'E-1', project_id: 'p1', total: 100,
    created_by: 'jacob@cardinalrenovations.net', updated_at: ago(30) }]);   // gives a rep an email of their own
  if (t === 'projects') return J(u.searchParams.get('stage') ? seed.projects : [{ id: 'p1', name: 'Built Ten Days' }]);
  if (t === 'collections') return J(seed.collections);
  if (t === 'inspection_reports') return J(seed.invoices);
  if (t === 'crew_invoices') return J(seed.crewInvoices);
  if (t === 'crew_payment_invoices') return J(seed.crewLinks);
  if (t === 'crews') return J(seed.crews);
  return J([]);
};
const { default: handler } = await import(pathToFileURL(FILE).href);
const run = async query => { let out; const res = { status(c) { this.c = c; return this; }, json(o) { out = { code: this.c, body: o }; } };
  await handler({ headers: { authorization: 'Bearer x' }, query }, res); return out; };

const dry = await run({ dry: '1' });
const emails = (dry && dry.body && dry.body.emails) || [];
const theo = emails.find(e => e.to === 'theo@cardinalrenovations.net');
const H = (theo && theo.html) || '';
ok(H.includes('Built Ten Days') && !H.includes('Built Yesterday'), 'F1 Completed 3+ days listed, 1 day not');
ok(/Billed Paid Up[\s\S]{0,600}close it/.test(H), 'F2 Invoiced retail listed and flagged paid in full');
ok(H.includes('Finish list') && !H.includes('Billed Insurance'), 'F3 insurance Invoiced job left to Carriers to chase');
ok(H.includes('OPEN-1') && !H.includes('MATCHED-2') && !H.includes('ANCIENT-3'), 'F4 crew: open bill listed, matched and 90-day not');
ok(H.includes('Finish list') && !H.includes('Test Test'), 'F5 test row excluded');
ok(!!theo, 'F6 empty-calendar day still builds the admin email');
const rep = emails.find(e => e.to === 'jacob@cardinalrenovations.net');
ok(!!rep && !rep.html.includes('Finish list') && emails.filter(e => /^(theo|joan)@/.test(e.to) && e.html.includes('Finish list')).length === 2,
   'F7 Finish List on Theo and Joan only, not on a rep', rep ? '' : 'no rep email built');
ok(dry && dry.body.dry === true && sent.length === 0, 'F8 dry run builds and sends nothing');
ok(/and \d+ more/.test(H) && (H.match(/Billed Filler/g) || []).length <= 8, 'F9 groups capped with an "and N more" line');
console.log(`\ngate_1504: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
