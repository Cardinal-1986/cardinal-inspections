// api/_ideas.js — build 1508. The morning follow-up for Ideas (index.html's
// cr-idea-script, table ideas — ideas.sql). Theo, 3 Dec 2026: "Do both" — the
// idea inbox and the board by stage. Once an idea has an OWNER and a DUE date,
// the app follows up with that owner, not with Theo.
//
//   · an owner's own morning email lists their open ideas that are due within
//     SOON_DAYS or already past due. An idea with no date is never nagged about.
//   · the admin email lists ideas owned by someone else that are LATE_DAYS or
//     more past due: the owner has had a week of reminders and it is still open.
//   · an owner no longer on staff (isStaff) gets nothing; their dated ideas go
//     to the admin list as soon as they are past due.
// Pure functions; api/digest.js does the fetching. No money in any of it.

import { isStaff } from './_staff.js';

export const SOON_DAYS = 2;
export const LATE_DAYS = 7;
const OPEN = ['wonder', 'invention', 'discernment', 'galvanizing', 'enablement', 'tenacity'];
const LABEL = { wonder: 'Inbox', invention: 'Solution', discernment: 'Gut-check', galvanizing: 'Rally',
  enablement: 'Help', tenacity: 'Finish' };

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
// whole days from `today` (YYYY-MM-DD) to `due` (YYYY-MM-DD); negative = past due
function daysTo(due, today) {
  const a = Date.parse(String(today) + 'T12:00:00Z'), b = Date.parse(String(due) + 'T12:00:00Z');
  return isFinite(a) && isFinite(b) ? Math.round((b - a) / 86400000) : null;
}
function niceDue(n) {
  if (n === 0) return 'due today';
  if (n === 1) return 'due tomorrow';
  if (n > 1) return `due in ${n} days`;
  return n === -1 ? '1 day late' : `${-n} days late`;
}

/* ideaFollowups — rows from ideas (owner not null, stage open, due_on set).
   Returns { byOwner: { email: [item] }, late: [item] }. */
export function ideaFollowups(rows, today, admins) {
  const adm = new Set((admins || []).map(a => String(a).toLowerCase()));
  const byOwner = {}, late = [];
  for (const r of rows || []) {
    if (!r || !r.owner || !r.due_on || OPEN.indexOf(r.stage) === -1) continue;
    const n = daysTo(r.due_on, today);
    if (n == null) continue;
    const owner = String(r.owner).toLowerCase();
    const item = { id: r.id, body: String(r.body || ''), stage: r.stage, owner, days: n };
    const staff = isStaff(owner);
    if (staff && n <= SOON_DAYS) (byOwner[owner] = byOwner[owner] || []).push(item);
    if (!adm.has(owner) && ((staff && n <= -LATE_DAYS) || (!staff && n < 0))) late.push(item);
  }
  const soonest = (a, b) => a.days - b.days;
  Object.values(byOwner).forEach(l => l.sort(soonest));
  late.sort(soonest);
  return { byOwner, late };
}

function rows(list, withOwner) {
  return list.map(x => {
    const lateish = x.days < 0;
    const who = withOwner ? `Owner: ${esc(x.owner.split('@')[0].replace(/^./, c => c.toUpperCase()))} &middot; ` : '';
    return `<tr><td style="padding:6px 10px;">
        <b>${esc(x.body.length > 140 ? x.body.slice(0, 140) + '…' : x.body)}</b>
        <br><span style="color:#666;">${who}${esc(LABEL[x.stage] || x.stage)} &middot;
        <span style="${lateish ? 'color:#9c1822;font-weight:700;' : ''}">${esc(niceDue(x.days))}</span></span>
      </td></tr>`;
  }).join('');
}

/* the owner's section */
export function ownerIdeasHtml(list) {
  if (!list || !list.length) return '';
  return `<p style="font-size:15px;margin:22px 0 6px;"><b>Your ideas</b>
      <span style="color:#666;font-size:13px;">&mdash; ${list.length} due soon or late. Move it along or add a note in Ideas.</span></p>
    <table style="border-collapse:collapse;width:100%;font-size:14px;border:1px solid #ddd;">${rows(list, false)}</table>`;
}
/* the admin section: ideas still open a week past their due date */
export function lateIdeasHtml(list) {
  if (!list || !list.length) return '';
  return `<p style="font-size:15px;margin:22px 0 6px;"><b>Ideas stuck past their date</b>
      <span style="color:#666;font-size:13px;">&mdash; ${list.length} still open after a week of reminders to the owner</span></p>
    <table style="border-collapse:collapse;width:100%;font-size:14px;border:1px solid #ddd;">${rows(list, true)}</table>`;
}
