// api/_finish.js — the Finish List (Theo, 3 Dec 2026: "Yes, start with 1").
//
// WHY THIS EXISTS. Theo's working genius is Wonder + Enablement; finishing
// (Tenacity) and rallying people (Galvanizing) drain him. So the app should
// carry the finishing: every morning, a short list of work that STARTED and
// never FINISHED, each line naming who owns it. It rides on the admin copy of
// the daily digest (api/digest.js), so it adds no cron, no email and no table.
//
// WHAT IT LISTS — three groups, each measured on production before writing:
//   built      — stage 'Completed' for DONE_DAYS or more. The job is built and
//                nobody has billed it or closed it. (3 Dec: 15 jobs, none with
//                an invoice document; several already paid in part or full.)
//   billed     — stage 'Invoiced' for BILLED_DAYS or more and not insurance
//                (insurance already has the digest's "Carriers to chase" with
//                its own policy). (3 Dec: 27 Invoiced jobs; only 5 carry a sent
//                invoice document, and some are visibly paid in full.)
//   crew       — crew invoices dated in the last CREW_DAYS days with no payment
//                matched to them. Admin only: crew money is is_cardinal_admin()
//                in RLS, and this list goes only to the admin email.
//
// WHAT IT DOES NOT DO, on purpose:
//   · It computes NO balance. The app's money model (jobFinance in index.html,
//     mirrored once already in api/remind.js) reads contracts, change orders,
//     accepted estimates and invoice extras. A third copy is the drift this
//     project keeps paying for. The list shows "paid so far" and, when an
//     invoice document exists, its total — facts, not a computed balance — and
//     points at Invoices & AR in the app for the number.
//   · Estimates waiting on an answer and overdue carrier chases are already in
//     the digest; punch items are already in the 7am punch report
//     (api/punch-buzz.js). Not repeated here.
//   · It never writes anything. Pure functions; digest.js does the fetching.
//
// Every group is capped at MAX_ROWS lines, oldest first, with a count of the
// rest — a list nobody can finish over coffee gets ignored by the third day.
//
// OWNER REMINDERS (build 1506, Theo 3 Dec: idea 2, "Yes build it"). The app
// does the chasing so the owner does not have to (Galvanizing drains him):
//   · every job line goes to its OWNER's own morning email first — the person
//     in projects.sales_rep, else created_by — when that person is current
//     staff (isStaff) and is not an admin (admins already get the full list).
//   · the admin list then holds a rep's line back for ESCALATE_DAYS: Theo and
//     Joan see it only once the owner has had a week of reminders and it is
//     still there. Lines owned by an admin, by nobody, or by someone no longer
//     on staff are not held back — there is nobody else to remind.
//   · the owner's copy carries NO money. Production is settled as "no money
//     anywhere" and crew money is admin-only; a rep needs the job and what is
//     missing, not the ledger. Crew bills never go to a rep.
// The clock is the job's own age, so no table records who was reminded: a rep
// line is on the owner's list from day DONE_DAYS/BILLED_DAYS and reaches the
// admin list ESCALATE_DAYS later.

export const DONE_DAYS = 3;
export const BILLED_DAYS = 7;
export const CREW_DAYS = 60;
export const MAX_ROWS = 8;
export const ESCALATE_DAYS = 7;

import { isStaff } from './_staff.js';

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function money(n) {
  const v = Number(n) || 0;
  return '$' + Math.round(v).toLocaleString('en-US');
}
function days(iso, now) {
  const t = Date.parse(iso || '');
  if (!isFinite(t)) return null;
  return Math.floor((now - t) / 86400000);
}
function ckOf(p) {
  const ck = p && p.checklist;
  if (ck && typeof ck === 'object') return ck;
  try { const o = JSON.parse(ck || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
}
// MIRROR of crmOf() in index.html, the same as api/remind.js's crmTypeOf().
function crmOf(p) {
  const t = ((ckOf(p).lead) || {}).claim_type || '';
  return (t === 'insurance' || t === 'community') ? t : 'retail';
}
// "theo@cardinalrenovations.net" -> "Theo". No name invented: an empty owner
// says so, because an unowned job is itself the finding.
export function ownerName(email) {
  const e = String(email || '').trim();
  if (!e) return 'no owner';
  const local = e.split('@')[0].split(/[._]/)[0];
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : e;
}
// The address a reminder goes to, or '' when nobody on staff owns the job.
export function ownerEmail(p) {
  const e = String((p && (p.sales_rep || p.created_by)) || '').trim().toLowerCase();
  return isStaff(e) ? e : '';
}
// Test rows are not work. Exact-shape match only ("Test Test", "test"), so a
// client whose surname happens to be Test is never dropped.
function isTestRow(name) {
  return /^\s*test(\s+test)?\s*$/i.test(String(name || ''));
}

/* buildFinish — the whole rule, no I/O.
   rows = { projects, collections, invoices, crewInvoices, crewLinks, crews }
     projects      [{id,name,stage,sales_rep,created_by,checklist,updated_at}]  stage in (Completed, Invoiced)
     collections   [{project_id,amount}]
     invoices      [{project_id,total,status,sent_at}]   invoice-titled documents
     crewInvoices  [{id,crew_id,project_id,invoice_number,invoice_date,total}]
     crewLinks     [{invoice_id}]                         crew_payment_invoices
     crews         [{id,name}]
   now = epoch ms (injected so a test can pin the clock). */
export function buildFinish(rows, now) {
  now = now || Date.now();
  const r = rows || {};
  const paid = {};
  for (const c of r.collections || []) paid[c.project_id] = (paid[c.project_id] || 0) + (Number(c.amount) || 0);
  const inv = {};
  for (const d of r.invoices || []) {
    if (!d || !d.project_id) continue;
    const cur = inv[d.project_id];
    const sent = d.status === 'sent';
    // a SENT invoice outranks a draft; among equals the larger total stands
    if (!cur || (sent && !cur.sent) || (sent === cur.sent && (Number(d.total) || 0) > cur.total)) {
      inv[d.project_id] = { total: Number(d.total) || 0, sent };
    }
  }
  const names = {};
  const built = [], billed = [];
  for (const p of r.projects || []) {
    if (!p || isTestRow(p.name)) continue;
    names[p.id] = p.name || 'Unnamed';
    const ck = ckOf(p);
    const age = days(ck.stage_since || p.updated_at, now);
    if (age == null) continue;   // no clock, no claim about how long it has sat
    const item = {
      id: p.id, name: p.name || 'Unnamed', days: age,
      owner: ownerName(p.sales_rep || p.created_by),
      ownerEmail: ownerEmail(p),
      paid: paid[p.id] || 0,
      invoice: inv[p.id] || null,
      crm: crmOf(p)
    };
    // the one judgement the list makes: money in already covers the invoice
    item.looksPaid = !!(item.invoice && item.invoice.total > 0 && item.paid >= item.invoice.total);
    if (p.stage === 'Completed' && age >= DONE_DAYS) built.push(item);
    else if (p.stage === 'Invoiced' && age >= BILLED_DAYS && item.crm !== 'insurance') billed.push(item);
  }
  const linked = new Set((r.crewLinks || []).map(l => l && l.invoice_id).filter(Boolean));
  const crewName = {};
  for (const c of r.crews || []) crewName[c.id] = c.name;
  const crew = [];
  for (const ci of r.crewInvoices || []) {
    if (!ci || linked.has(ci.id)) continue;
    const age = days(ci.invoice_date, now);
    if (age == null || age > CREW_DAYS || age < 0) continue;
    crew.push({ id: ci.id, crew: crewName[ci.crew_id] || 'Crew not recorded',
                job: names[ci.project_id] || null, number: ci.invoice_number || '',
                total: Number(ci.total) || 0, days: age });
  }
  const oldest = (a, b) => b.days - a.days;
  built.sort(oldest); billed.sort(oldest); crew.sort(oldest);
  return { built, billed, crew, count: built.length + billed.length + crew.length };
}

/* finishHtml — the email section, the same inline-styled table shape as the
   digest's other sections. Empty list -> empty string (the section vanishes;
   a green "nothing to finish" every day would train the eye to skip it). */
export function finishHtml(f) {
  if (!f || (!f.count && !f.held)) return '';
  const T = 'border-collapse:collapse;width:100%;font-size:14px;border:1px solid #ddd;';
  const D = 'padding:6px 10px;white-space:nowrap;font-weight:700;color:#9c1822;vertical-align:top;';
  const C = 'padding:6px 10px;';
  const G = 'color:#666;';
  const more = (n, where) => n > 0
    ? `<tr><td></td><td style="${C}${G}font-size:13px;">and ${n} more &mdash; ${where}</td></tr>` : '';
  const group = (title, note, list, rowFn, where) => {
    if (!list.length) return '';
    const shown = list.slice(0, MAX_ROWS);
    return `<p style="font-size:14px;margin:14px 0 4px;"><b>${esc(title)}</b>
        <span style="${G}font-size:13px;">&mdash; ${esc(note)}</span></p>
      <table style="${T}">${shown.map(rowFn).join('')}${more(list.length - shown.length, where)}</table>`;
  };
  const jobRow = x => {
    const bits = [`Owner: ${esc(x.owner)}`];
    bits.push(x.paid > 0 ? `${esc(money(x.paid))} paid so far` : 'nothing paid yet');
    if (x.invoice) bits.push(`invoice ${esc(money(x.invoice.total))}${x.invoice.sent ? '' : ' (not sent)'}`);
    else bits.push('no invoice in the app');
    const hint = x.looksPaid ? '<br><span style="color:#1d6b3a;font-weight:700;">Looks paid in full &mdash; close it.</span>' : '';
    return `<tr><td style="${D}">${x.days}d</td><td style="${C}"><b>${esc(x.name)}</b>
      <br><span style="${G}">${bits.join(' &middot; ')}</span>${hint}</td></tr>`;
  };
  const crewRow = x => `<tr><td style="${D}">${x.days}d</td><td style="${C}"><b>${esc(x.crew)}</b>
      <span style="${G}"> &middot; ${esc(money(x.total))}${x.number ? ' &middot; #' + esc(x.number) : ''}</span>
      <br><span style="${G}">${x.job ? 'Job: ' + esc(x.job) + ' &middot; ' : ''}no payment matched to it</span></td></tr>`;
  const crewTotal = f.crew.reduce((s, x) => s + x.total, 0);
  return `<div style="margin:22px 0 0;padding:12px 14px;border:2px solid #C8202E;border-radius:8px;">
      <p style="font-size:16px;margin:0 0 2px;color:#C8202E;"><b>Finish list</b></p>
      <p style="${G}font-size:13px;margin:0;">Work that started and hasn&rsquo;t finished, oldest first. Each line names its owner.</p>
      ${group('Built, not billed or closed', `${f.built.length} job${f.built.length === 1 ? '' : 's'} marked Completed ${DONE_DAYS}+ days`,
              f.built, jobRow, 'see Completed on the pipeline')}
      ${group('Billed, not closed', `${f.billed.length} job${f.billed.length === 1 ? '' : 's'} marked Invoiced ${BILLED_DAYS}+ days`,
              f.billed, jobRow, 'see Invoices &amp; AR in the app')}
      ${group('Crew bills to check', `${f.crew.length} from the last ${CREW_DAYS} days with no payment matched, ${money(crewTotal)}`,
              f.crew, crewRow, 'see Crews &rarr; All Payments')}
      ${f.held ? `<p style="${G}font-size:13px;margin:10px 0 0;">${f.held} more ${f.held === 1 ? 'is' : 'are'} with ${f.held === 1 ? 'its owner' : 'their owners'}, who ${f.held === 1 ? 'is' : 'are'} reminded every morning. You see a line here once it has sat a week past their reminder.</p>` : ''}
      <p style="${G}font-size:12px;margin:10px 0 0;">A line leaves this list when the job moves stage (bill it, or close it once it&rsquo;s paid) or a crew payment is matched to the bill. Balances live in Invoices &amp; AR.</p>
    </div>`;
}

/* byOwner — the job lines each non-admin owner is reminded about, keyed by
   email. Crew bills are admin-only and never appear here. */
export function byOwner(f, admins) {
  const adm = new Set((admins || []).map(a => String(a).toLowerCase()));
  const out = {};
  const add = (key, x) => {
    const e = x.ownerEmail;
    if (!e || adm.has(e)) return;
    const o = out[e] = out[e] || { built: [], billed: [], count: 0 };
    o[key].push(x); o.count++;
  };
  ((f && f.built) || []).forEach(x => add('built', x));
  ((f && f.billed) || []).forEach(x => add('billed', x));
  return out;
}
/* forAdmin — the admin's list with lines still inside their owner's reminder
   week held back. `held` counts them, so the admin email can say they exist. */
export function forAdmin(f, admins) {
  const adm = new Set((admins || []).map(a => String(a).toLowerCase()));
  const reminded = x => !!x.ownerEmail && !adm.has(x.ownerEmail);
  let held = 0;
  const keep = start => x => {
    if (reminded(x) && x.days < start + ESCALATE_DAYS) { held++; return false; }
    return true;
  };
  const built = ((f && f.built) || []).filter(keep(DONE_DAYS));
  const billed = ((f && f.billed) || []).filter(keep(BILLED_DAYS));
  const crew = (f && f.crew) || [];
  return { built, billed, crew, held, count: built.length + billed.length + crew.length };
}
/* ownerHtml — the owner's own section. Same shape as finishHtml, no money. */
export function ownerHtml(o) {
  if (!o || !o.count) return '';
  const C = 'padding:6px 10px;';
  const G = 'color:#666;';
  const D = 'padding:6px 10px;white-space:nowrap;font-weight:700;color:#9c1822;vertical-align:top;';
  const row = (x, what) => `<tr><td style="${D}">${x.days}d</td><td style="${C}"><b>${esc(x.name)}</b>
      <br><span style="${G}">${what(x)}</span></td></tr>`;
  const group = (title, list, what) => {
    if (!list.length) return '';
    const shown = list.slice(0, MAX_ROWS);
    const more = list.length - shown.length;
    return `<p style="font-size:14px;margin:14px 0 4px;"><b>${esc(title)}</b></p>
      <table style="border-collapse:collapse;width:100%;font-size:14px;border:1px solid #ddd;">${shown.map(x => row(x, what)).join('')}${
        more > 0 ? `<tr><td></td><td style="${C}${G}font-size:13px;">and ${more} more &mdash; see your pipeline</td></tr>` : ''}</table>`;
  };
  const builtWhat = x => x.invoice ? 'Built, and the invoice is not marked sent. Send it, or move the job on.'
                                   : 'Built, with no invoice in the app. Get it billed, or move the job on.';
  const billedWhat = x => x.looksPaid ? 'Looks paid in full. Close it out.'
                                      : 'Billed and not closed. Follow up on payment, or close it if it is paid.';
  return `<div style="margin:22px 0 0;padding:12px 14px;border:2px solid #C8202E;border-radius:8px;">
      <p style="font-size:16px;margin:0 0 2px;color:#C8202E;"><b>Your jobs to finish</b></p>
      <p style="${G}font-size:13px;margin:0;">These are yours, oldest first. If one is still here in a week, it goes to the office.</p>
      ${group('Built, not billed or closed', o.built, builtWhat)}
      ${group('Billed, not closed', o.billed, billedWhat)}
      <p style="${G}font-size:12px;margin:10px 0 0;">A job leaves this list when it moves stage. If something here is wrong, tell the office.</p>
    </div>`;
}

/* finishSubject — the few words the subject line gets. */
export function finishSubject(f) {
  return f && f.count ? `${f.count} to finish` : '';
}
