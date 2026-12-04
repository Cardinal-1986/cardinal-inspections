/* gate_1507 — owner reminders: each Finish List job line goes to its owner's
 * own morning email first, and reaches the admin list only after a week.
 * Runs the REAL api/digest.js handler (with its real api/_finish.js) in ?dry=1
 * mode over a stubbed fetch, then reads the emails it built:
 *   O1 a rep's 5-day Completed job is in the rep's email and held off Theo's,
 *      and Theo's says how many are with their owners (2: Jacob's 5-day built
 *      job and Curtis's 9-day billed one, which escalates at 7+7 = 14)
 *   O2 a rep's 12-day Completed job is in BOTH the rep's and Theo's email
 *   O3 Theo's own 4-day job is on Theo's list at once and in no rep's email
 *   O4 an owner who is no longer staff gets no email; their job is on Theo's list at once
 *   O5 a job with no owner at all is on Theo's list at once
 *   O6 an owner with nothing booked and no estimates still gets an email (Curtis)
 *   O7 an owner's email carries no dollar figure and no crew bill
 *   O8 the dry run sends nothing and reports what it held back
 * Arg: [path to digest.js] -> negative control: point it at 1505's digest
 *   (git show 478f77b:api/digest.js and :api/_finish.js into one folder, with
 *   _staff.js beside them) — O1, O2, O6, O8 must go RED. */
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
const ck = d => JSON.stringify({ stage_since: ago(d), lead: { claim_type: 'retail' } });
const P = (id, name, stage, d, rep, by) => ({ id, name, stage, sales_rep: rep,
  created_by: by === undefined ? 'theo@cardinalrenovations.net' : by, checklist: ck(d), updated_at: ago(d) });
const JACOB = 'jacob@cardinalrenovations.net', CURTIS = 'curtis@cardinalrenovations.net';
const GONE = 'jerry@cardinalrenovations.net';   // in _staff.js FORMER
const seed = {
  projects: [
    P('a1', 'Jacob Fresh Roof', 'Completed', 5, JACOB),
    P('a2', 'Jacob Old Roof', 'Completed', 12, JACOB),
    P('a3', 'Theo Own Roof', 'Completed', 4, 'theo@cardinalrenovations.net'),
    P('a4', 'Former Rep Roof', 'Completed', 4, GONE),
    P('a5', 'Nobody Owns Roof', 'Completed', 4, null, null),
    P('a6', 'Curtis Billed Roof', 'Invoiced', 9, CURTIS)
  ],
  collections: [{ project_id: 'a6', amount: 4321 }],
  invoices: [{ project_id: 'a6', total: 9876, status: 'sent', sent_at: ago(9) }],
  crewInvoices: [{ id: 'c1', crew_id: 'k1', project_id: 'a2', invoice_number: 'CREWBILL-7',
                   invoice_date: ago(10).slice(0, 10), total: 1500 }],
  crewLinks: [], crews: [{ id: 'k1', name: 'Seed Crew' }]
};

process.env.CRON_SECRET = 'x'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'; process.env.RESEND_API_KEY = 'r';
const sent = [];
const J = v => ({ ok: true, status: 200, json: async () => v, text: async () => JSON.stringify(v) });
globalThis.fetch = async (url, opt) => {
  const u = new URL(url);
  if (u.host === 'api.resend.com') { sent.push(JSON.parse(opt.body)); return J({ id: 'm' }); }
  if (opt && opt.method === 'POST') return J({});
  const t = u.pathname.split('/').pop();
  if (t === 'estimates') return J([{ estimate_number: 'E-1', project_id: 'zz', total: 100,
    created_by: JACOB, updated_at: ago(30) }]);
  if (t === 'projects') return J(u.searchParams.get('stage') ? seed.projects : seed.projects.map(p => ({ id: p.id, name: p.name })).concat([{ id: 'zz', name: 'Estimate Only Client' }]));
  if (t === 'collections') return J(seed.collections);
  if (t === 'inspection_reports') return J(seed.invoices);
  if (t === 'crew_invoices') return J(seed.crewInvoices);
  if (t === 'crew_payment_invoices') return J(seed.crewLinks);
  if (t === 'crews') return J(seed.crews);
  return J([]);
};
const { default: handler } = await import(pathToFileURL(FILE).href);
let out;
const res = { status(c) { this.c = c; return this; }, json(o) { out = { code: this.c, body: o }; } };
await handler({ headers: { authorization: 'Bearer x' }, query: { dry: '1' } }, res);
const emails = (out && out.body && out.body.emails) || [];
const mail = to => emails.find(e => e.to === to);
const T = (mail('theo@cardinalrenovations.net') || {}).html || '';
const Jh = (mail(JACOB) || {}).html || '';
const Ch = (mail(CURTIS) || {}).html || '';
const reps = emails.filter(e => !/^(theo|joan)@/.test(e.to));
console.log('emails built for:', emails.map(e => e.to).join(', ') || '(none)');

ok(Jh.includes('Your jobs to finish') && Jh.includes('Jacob Fresh Roof') && !T.includes('Jacob Fresh Roof')
   && /2 more are with their owners/.test(T), 'O1 5-day rep job goes to the rep and is held off the admin list');
ok(Jh.includes('Jacob Old Roof') && T.includes('Jacob Old Roof'), 'O2 12-day rep job is on both lists');
ok(T.includes('Theo Own Roof') && !reps.some(e => e.html.includes('Theo Own Roof')), 'O3 admin-owned job: admin list only');
ok(!mail(GONE) && T.includes('Former Rep Roof'), 'O4 former staff get no email; their job escalates at once');
ok(T.includes('Nobody Owns Roof'), 'O5 ownerless job is on the admin list at once');
ok(!!mail(CURTIS) && Ch.includes('Curtis Billed Roof'), 'O6 owner with nothing else today still gets an email');
// the owner section only: the rep's own estimate section above it has always
// shown that estimate's total, and that is not this build's business
const section = h => { const i = h.indexOf('Your jobs to finish'); const j = h.indexOf('tell the office', i);
  return i < 0 || j < 0 ? '' : h.slice(i, j); };
console.log('owner section sample:', section(Ch).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 220));
ok(reps.length > 0 && reps.every(e => { const s = section(e.html);
     return s && !s.includes('$') && !e.html.includes('CREWBILL-7') && !e.html.includes('4,321') && !e.html.includes('9,876'); }),
   'O7 owner emails carry no money and no crew bill');
ok(out && out.body.dry === true && sent.length === 0 && out.body.finish && out.body.finish.held_for_owners === 2,
   'O8 dry run sends nothing and reports what it held', JSON.stringify(out && out.body.finish));
console.log(`\ngate_1507: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
