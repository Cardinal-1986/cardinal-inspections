/* gate_1508_digest — Ideas follow-ups in the morning email (api/_ideas.js via api/digest.js).
 * Runs the REAL digest handler in ?dry=1 over a stubbed fetch:
 *   I1 an owner's idea due tomorrow is in that owner's own email, not on the admin list
 *   I2 an idea with no due date is never in any email
 *   I3 an idea 8 days late owned by a rep is in the rep's email AND on the admin "stuck" list
 *   I4 an idea 3 days late is in the rep's email but NOT on the admin list yet
 *   I5 an idea owned by Theo is in Theo's own email under "Your ideas"
 *   I6 a former staff member gets no email; their late idea is on the admin list at once
 *   I7 an owner with nothing else today still gets an email for a due idea
 *   I8 Done and Parked ideas are never followed up (the query asks for open stages only)
 * Arg: [path to digest.js] -> negative control: 1507's digest (no ideas) must go RED. */
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.argv[2] || path.join(path.resolve(HERE, '../../../..'), 'api', 'digest.js');
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(1); }, 30000);
let pass = 0, fail = 0;
const ok = (c, m, d = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + m + (d ? '  → ' + d : '')); c ? pass++ : fail++; };
const pad = n => String(n).padStart(2, '0');
// the digest computes "today" in America/New_York; derive the same way
const nyToday = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const day = n => { const t = Date.parse(nyToday + 'T12:00:00Z') + n * 864e5; return new Date(t).toISOString().slice(0, 10); };
const JACOB = 'jacob@cardinalrenovations.net', JOEY = 'joey@cardinalrenovations.net', GONE = 'jerry@cardinalrenovations.net';
const ideas = [
  { id: 'a', body: 'Tomorrow idea for Jacob', stage: 'invention', owner: JACOB, due_on: day(1) },
  { id: 'b', body: 'Undated idea for Jacob', stage: 'invention', owner: JACOB, due_on: null },
  { id: 'c', body: 'Very late idea for Joey', stage: 'galvanizing', owner: JOEY, due_on: day(-8) },
  { id: 'd', body: 'Slightly late idea for Joey', stage: 'enablement', owner: JOEY, due_on: day(-3) },
  { id: 'e', body: 'Theo own idea', stage: 'tenacity', owner: 'theo@cardinalrenovations.net', due_on: day(0) },
  { id: 'f', body: 'Former rep idea', stage: 'invention', owner: GONE, due_on: day(-1) }
];
process.env.CRON_SECRET = 'x'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'; process.env.RESEND_API_KEY = 'r';
let ideaQuery = '';
const J = v => ({ ok: true, status: 200, json: async () => v, text: async () => JSON.stringify(v) });
globalThis.fetch = async (url, opt) => {
  const u = new URL(url);
  if (u.host === 'api.resend.com') return J({ id: 'm' });
  if (opt && opt.method === 'POST') return J({});
  const t = u.pathname.split('/').pop();
  if (t === 'ideas') { ideaQuery = decodeURIComponent(u.search); return J(ideas.filter(i => i.due_on)); }
  return J([]);
};
const { default: handler } = await import(pathToFileURL(FILE).href);
let out;
const res = { status(c) { this.c = c; return this; }, json(o) { out = { code: this.c, body: o }; } };
await handler({ headers: { authorization: 'Bearer x' }, query: { dry: '1' } }, res);
const emails = (out && out.body && out.body.emails) || [];
const H = to => ((emails.find(e => e.to === to) || {}).html) || '';
const T = H('theo@cardinalrenovations.net'), Jc = H(JACOB), Jo = H(JOEY);
const admin = T.split('Ideas stuck past their date')[1] || '';
console.log('emails built for:', emails.map(e => e.to).join(', ') || '(none)');
ok(Jc.includes('Tomorrow idea for Jacob') && !admin.includes('Tomorrow idea'), 'I1 due-tomorrow idea goes to its owner only');
ok(!emails.some(e => e.html.includes('Undated idea')), 'I2 an undated idea is never in an email');
ok(Jo.includes('Very late idea') && admin.includes('Very late idea'), 'I3 8 days late: owner and admin list');
ok(Jo.includes('Slightly late idea') && !admin.includes('Slightly late idea'), 'I4 3 days late: owner only');
ok(/Your ideas[\s\S]*Theo own idea/.test(T), 'I5 Theo\'s own idea is under Your ideas in his email');
ok(!emails.some(e => e.to === GONE) && admin.includes('Former rep idea'), 'I6 former staff: no email, admin list at once');
ok(!!Jc && /idea[s]? due/.test((emails.find(e => e.to === JACOB) || {}).subject || ''), 'I7 an owner with only a due idea still gets an email, and the subject says so',
   (emails.find(e => e.to === JACOB) || {}).subject);
ok(/stage=in\.\(wonder,invention,discernment,galvanizing,enablement,tenacity\)/.test(ideaQuery) && !/done|parked/.test(ideaQuery),
   'I8 the query asks for open stages only', ideaQuery.slice(0, 160));
console.log(`\ngate_1508_digest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
