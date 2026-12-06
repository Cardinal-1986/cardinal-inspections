// api/assistant.js — build 1327. The owner's assistant (Theo, 12 Oct 2026: "a personal
// assistant ai for owner only as a tab app wide ... that knows everything about this crm";
// picks 1A floating Ask button, 2C "anything you could change by hand", 3B Owner Review is
// Theo's only; and "Create one for Joan, only read and write").
//
//   POST { history: [{ role:'user'|'ai', text }], question }
//     → { reply, proposals: null | { summary, changes:[{ table, action, id, values, label }] } }
//
// WHO: Theo (two logins), Joan, and since build 1484 one sales rep, checked here, server-side.
// Everyone else gets a 403. A sales rep is fenced twice: only the tables in SALES_TABLES, each of
// which RLS already limits to the jobs that rep created or is assigned; and changes may be proposed
// only to SALES_WRITE (money and the reference lists stay read-only for a rep).
//
// HOW IT READS: one tool, db_select, run through PostgREST WITH THE CALLER'S OWN JWT. Row level
// security therefore decides what it can see — exactly what that person can see by hand. Owner
// tables (owner_*, Owner Review) are refused for anyone but Theo (pick 3B), here, before the
// query is built, so RLS is not the only fence.
//
// HOW IT WRITES: it does NOT. The model can only PROPOSE (propose_changes); the loop stops and
// the proposals go back to the browser, which shows them as a card. Nothing changes until the
// person taps Approve, and then the browser applies them with the person's own session — the
// same RLS, the same refusals, the same audit trail as doing it by hand.
//
// HOW IT READS A FILE (build 1483, Theo: "Can you have this ai read measurements"): read_file opens one
// PDF filed on a job (an inspection_reports row titled "File: …") and hands the PDF itself to the
// model, which reads it natively. The row is fetched and the bytes downloaded WITH THE CALLER'S OWN
// TOKEN, so RLS and the job-files storage policy decide, as with db_select. PDFs only: a customer
// photo is not sent to the model from here. 12 MB a file, 20 MB a question.
//
// PERCH MODE (perch 21, 6 Dec 2026): Perch, the job-photo app, asks here too, with body.context.app === 'perch'. That
// is ONE branch (perchHandler, below): its own rules, two read-only tools, every read with the caller's own token.
// A request without it runs exactly as before.
//
// Model: claude-opus-5-5 with the server-side refusal fallback (as inspect-assist). Needs
// ANTHROPIC_API_KEY. 60s maxDuration in vercel.json.

import Anthropic from '@anthropic-ai/sdk';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://yipslubcptjoarblzbpl.supabase.co').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || 'sb_publishable_aGsug3EBJjHX90BLKd5bLQ_zryUMqNZ').trim();
const MODEL = 'claude-opus-5-5';
const DEADLINE_MS = 54000;     // whole request; Vercel stops us at 60s
const CALL_MAX_MS = 45000;     // one model call, at most
const MIN_CALL_MS = 8000;      // less than this left: answer with what we have instead of starting a call
const MAX_STEPS = 8;           // tool rounds per question
const FILE_MAX_BYTES = 12 * 1024 * 1024;    // one PDF handed to the model (1483)
const FILES_MAX_BYTES = 20 * 1024 * 1024;   // all PDFs in one question; the request itself is capped at 32 MB
const FILE_BUCKETS = new Set(['job-files']); // where job files live (1359)

/* the people this route serves, and what kind */
export const PEOPLE = {
  'theo@cardinalrenovations.net':  { name: 'Theo', owner: true },
  'theodorion1986@gmail.com':      { name: 'Theo', owner: true },
  'joan@cardinalrenovations.net':  { name: 'Joan', owner: false },
  /* 1484 (Theo, 21 Nov 2026): a sales rep, who sees only their own clients */
  'jwamsley@cardinalrenovations.net': { name: 'Jerry', owner: false, sales: true },   /* 1487: his work email */
};

/* What the assistant may read and propose changes to, and the columns it can name. Measured
   against the live schema 12 Oct 2026. Left out on purpose: backups, audit/session logs, push
   keys, the CompanyCam mirror (60k rows of metadata), Studio and its private photo tables (GPS),
   the Visualizer, and library/manual content. */
export const SCHEMA = {
  projects: 'id,name,address,phone,email,notes,created_by,created_at,updated_at,checklist,stage,sales_rep,street,city,state,zip,reminders_muted',
  appointments: 'id,title,appt_date,appt_time,project_id,notes,created_by,created_at,kind',
  estimates: 'id,project_id,estimate_number,title,status,line_items,subtotal,discount,total,deposit_pct,deposit_amount,valid_days,valid_through,notes,archived,created_at,updated_at,created_by',
  inspection_reports: 'id,title,status,sent_at,created_at,updated_at,created_by,project_id,total,signed_at',
  document_versions: 'id,document_id,version,reason,title,status,total,sent_at,signed_at,created_by,created_at',
  contracts: 'id,created_at,updated_at,created_by,project_id,template,contract_number,total,status,sent_at,contractor_signed_at,homeowner_signed_at,voided_at,void_reason',
  collections: 'id,project_id,collected_at,amount,type,source,notes,created_by,created_at,finance_company,method,external_ref',
  commissions: 'id,project_id,rep_email,amount,basis,status,paid_on,method,reference,memo,created_at,created_by,collection_id,rate_pct,paid_by,project_name',
  draws: 'id,rep_email,project_id,project_name,amount,status,paid_at,paid_by,repaid_at,notes,created_at,created_by',
  insurance_claims: 'id,created_at,updated_at,created_by,project_id,homeowner_name,property_address,carrier,claim_number,policy_number,date_of_loss,cause_of_loss,adjuster_name,adjuster_phone,adjuster_email,adjuster_company,approved_rcv,approved_acv,approved_depreciation,approved_at,deductible,deductible_waived,our_estimate_total,status,filed_at,closed_at,notes,supplement_status,supplement_filed,supplement_approved,first_scope_rcv,cost_incurred,coverage_type',
  insurance_payments: 'id,created_at,created_by,claim_id,kind,amount,received_date,deposited_date,check_number,payer,notes',
  insurance_supplements: 'id,created_at,updated_at,created_by,claim_id,filed_at,reason,items,amount_requested,status,responded_at,amount_approved,notes',
  claim_notes: 'id,claim_id,body,internal,created_at,created_by',
  claim_upgrades: 'id,claim_id,name,detail,amount,sort_order,created_at,created_by',
  carrier_adjusters: 'id,carrier,name,phone,email,kind,difficulty,notes',
  punch_items: 'id,project_id,title,detail,kind,priority,status,assigned_to,created_by,created_at,done_at,done_by,scheduled_at,comments,steps,template,scheduled_time,hold_reason,hold_until,hold_note,callback_cause,orig_crew_name,truck',
  crews: 'id,name,legal_name,trade,contact_name,contact_phone,contact_email,address,notes,archived',
  crew_notes: 'id,crew_id,body,at,by',
  crew_work_orders: 'id,wo_number,crew_id,project_id,status,sent_at,sent_to,scope,amount,scheduled_on,completed_on,created_at,created_by',
  crew_payments: 'id,crew_id,work_order_id,project_id,amount,method,reference,paid_on,memo,created_at,created_by',
  crew_rates: 'id,crew_id,pricing_item_id,custom_name,custom_unit,rate',
  crew_docs: 'id,crew_id,kind,file_name,issued_on,expires_on,policy_number,carrier',
  community_partners: 'id,name,partner_type,contact_name,contact_email,contact_phone,address,notes,archived,confidential,prospective',
  community_contacts: 'id,project_id,kind,name,phone,email,notes',
  community_properties: 'id,partner_id,address,unit,owner_name,owner_phone,owner_email,notes,archived',
  payment_reminders: 'id,project_id,report_id,sent_at,channel,sent_to,ok,detail',
  pricing_items: 'id,template,sku,category,name,description,unit,rate,sort_order,enabled',
  team_profiles: 'email,name,title,phone,role',
  materials: 'id,category,manufacturer,product_line,color_name,status',
  oc_colors: 'id,name,family,product_line,status,hidden',
  project_photos: 'id,project_id,created_by,created_at,section,caption',
  audit_events: 'id,at,email,type,detail,project_id',
  /* Theo only (pick 3B, and the Owner Console's own fence) */
  owner_reviews: 'id,project_id,client_name,rep_email,source,rule,reason,notes,trail,status,created_by,created_at,updated_at,resolved_at,resolved_by',
  owner_review_rules: 'rule,enabled,updated_at,updated_by',
  owner_tasks: 'id,title,note,done,done_at,position,created_by,created_at',
  owner_items: 'id,kind,title,note,due_date,recur,remind,remind_days,done_at,created_by,created_at',
  owner_reminders: 'id,text,remind_on,repeat,notify,done_at,created_by,created_at',
  owner_ledger: 'id,kind,party,party_type,note,opened_on,settled_at,created_by,created_at',
  owner_ledger_txns: 'id,ledger_id,direction,amount,txn_date,note,created_by,created_at',
};
const OWNER_ONLY = /^owner_/;
/* 1484: what a sales rep's assistant may read. Each job table is limited by RLS to the jobs that rep
   created or is assigned (measured 21 Nov 2026 signed in as the rep: 6 jobs of 331, and 0 rows on
   any table that belong to a job outside those 6). The last four are the shared lists every rep
   already sees by hand. Left out on purpose: crews and everything crew (rates, pay, work orders;
   Theo: "Crew rates is not needed by productions, I write the checks"), community partners and
   properties (every staff login can read the raw partner table, confidential ones included; the app
   masks them and this route would not), community contacts, carrier adjusters, payment reminders,
   and the audit history. */
export const SALES_TABLES = ['projects', 'appointments', 'estimates', 'inspection_reports', 'document_versions', 'contracts',
  'collections', 'commissions', 'draws', 'insurance_claims', 'insurance_payments', 'insurance_supplements', 'claim_notes',
  'claim_upgrades', 'punch_items', 'project_photos', 'pricing_items', 'materials', 'oc_colors', 'team_profiles'];
/* 1484: what a sales rep may PROPOSE changes to (still only on Approve, with their own session). No deletes. */
export const SALES_WRITE = new Set(['projects', 'appointments', 'punch_items', 'claim_notes']);
/* never written by the assistant: audit history, and the JSON blob that holds a job's whole
   lead sheet (one wrong merge would wipe it — those edits stay by hand) */
const NO_WRITE_TABLES = new Set(['audit_events', 'document_versions', 'payment_reminders', 'team_profiles']);
const NO_WRITE_COLUMNS = { projects: ['checklist', 'id', 'created_at', 'created_by'] };

export function tablesFor(person) {
  if (person && person.sales) return SALES_TABLES.filter(t => SCHEMA[t] && !OWNER_ONLY.test(t));
  return Object.keys(SCHEMA).filter(t => person.owner || !OWNER_ONLY.test(t));
}

const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

export const RULES = [
  'You are the assistant inside the Cardinal Roofing & Renovations app (Dayton, Ohio). You work for the person you are talking to: the owner, Theo, the office manager, Joan, or a sales rep.',
  'You can look up anything in the app with db_select, and you can propose changes with propose_changes. You never change anything yourself: a proposal is shown to the person as a card and only happens if they tap Approve.',
  '',
  'The business:',
  '- Three lines of work, by projects.checklist.lead.claim_type: retail (homeowner pays), insurance (a carrier claim; the homeowner pays the deductible and any upgrades), community (a partner such as Habitat for Humanity of Greater Dayton pays for work on someone else\'s house).',
  '- Job stages, in order: Lead, Prospect, OnHold, Approved, Scheduled, Completed, Invoiced, Closed; Lost is a dead job. projects.stage holds it; checklist.stage_since says since when.',
  '- Owens Corning shingles throughout. Crews are subcontractors (crews, crew_work_orders, crew_payments).',
  '- People and their roles are in team_profiles (admin, production, field, sales). Theo owns the company; Joan runs the office.',
  '',
  'Money, the way the app counts it:',
  '- A job\'s value is its SIGNED contracts (inspection_reports whose title starts "Contract", with signed_at set and total > 0) plus checklist.manual_value, plus SIGNED change orders (title starts "Change Order"). With no signed contract it falls back to the best estimate.',
  '- Paid is the collections table for that job (amount). If a job has no collections rows, older jobs may carry payments inside checklist.payments.',
  '- Balance = value − paid. Insurance money detail: insurance_claims (approved_rcv, deductible, deductible_waived) and insurance_payments (kind, amount).',
  '- Invoices are inspection_reports titled "Invoice …". Estimates live in the estimates table (status, total).',
  '',
  'How to answer:',
  '- Short and plain. Lead with the answer and the number. Money as $12,345.67.',
  '- Name every job you mention as a link the app can open: [Client Name](job:PROJECT_UUID).',
  '- Look before you answer. Never guess a number, a name or a date; if the records do not say, say that.',
  '- Query narrowly (select only the columns you need, filter, limit). Large text columns cost time.',
  '- When asked to change something, read the current row first, then call propose_changes with exactly the change, and a one-line plain-English label per change. Say in your reply what you proposed and that it needs their Approve. Never say it is done.',
  '- To move a job to a new stage, update projects.stage only; the app writes the stage date itself. projects.checklist cannot be changed from here; say so and point them to the job page.',
  '- If a request is unclear or would change many records, ask one short question first.',
  '',
  'Files and measurements:',
  '- Files on a job (PDFs the team uploaded: Roofr, Hover or EagleView measurement reports, insurance scopes, signed paperwork) are inspection_reports rows whose title starts "File: ". To see what is inside one, call read_file with that row\'s id; the PDF itself comes back for you to read. Only PDFs open this way.',
  '- Measurements already entered on a job are in projects.checklist under meas (sq, pitch, ridge, hip, valley, eave, rake, stepflash, wall, source); select checklist on that one project to see them. If they are empty and a measurement report is filed on the job, read the report with read_file instead of asking the person to type the numbers.',
  '- Quote measurements exactly as the report states them and say which report they came from. Never round, estimate or fill in a number the report does not give; say it is not in the report.',
].join('\n');

export function toolsFor(person, mode) {
  if (mode === 'perch') return perchTools(person);   // perch 21
  const tables = tablesFor(person);
  return [
    {
      name: 'db_select',
      description: 'Read rows from one table of the Cardinal app, as the signed-in person (their permissions apply). Returns JSON rows.',
      input_schema: {
        type: 'object',
        properties: {
          table: { type: 'string', enum: tables },
          select: { type: 'string', description: 'Comma-separated columns. Default: the useful columns.' },
          filters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                column: { type: 'string' },
                op: { type: 'string', enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'ilike', 'is', 'in'] },
                value: { type: 'string', description: 'For ilike use %text%. For is use null/true/false. For in use a,b,c.' },
              },
              required: ['column', 'op', 'value'],
              additionalProperties: false,
            },
          },
          order: { type: 'string', description: 'column.asc or column.desc' },
          limit: { type: 'integer', minimum: 1, maximum: 200 },
        },
        required: ['table'],
        additionalProperties: false,
      },
    },
    {
      name: 'read_file',
      description: 'Open one PDF filed on a job and read what is inside it: a Roofr, Hover or EagleView measurement report, an insurance scope, signed paperwork. Pass the id of the inspection_reports row whose title starts "File: ". Returns the PDF itself. PDFs only.',
      input_schema: {
        type: 'object',
        properties: {
          file_id: { type: 'string', description: 'inspection_reports.id of the file row (title starts "File: ").' },
        },
        required: ['file_id'],
        additionalProperties: false,
      },
    },
    {
      name: 'propose_changes',
      description: 'Propose changes for the person to approve. Nothing is changed until they tap Approve. Use only after reading the current rows.',
      input_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'One line: what these changes do.' },
          changes: {
            type: 'array',
            minItems: 1,
            maxItems: 25,
            items: {
              type: 'object',
              properties: {
                table: { type: 'string', enum: person && person.sales ? tables.filter(t => SALES_WRITE.has(t)) : tables },   /* 1484 */
                action: { type: 'string', enum: person && person.sales ? ['insert', 'update'] : ['insert', 'update', 'delete'] },
                id: { type: 'string', description: 'Row id, for update and delete.' },
                values: { type: 'object', description: 'Columns to set, for insert and update.' },
                label: { type: 'string', description: 'Plain English, e.g. "Record a $2,000 deposit for Susan Townsend".' },
              },
              required: ['table', 'action', 'label'],
              additionalProperties: false,
            },
          },
        },
        required: ['summary', 'changes'],
        additionalProperties: false,
      },
    },
  ];
}

const OPS = new Set(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'ilike', 'is', 'in']);
const COL = /^[a-z_][a-z0-9_]*$/;

/* Build the PostgREST query for db_select. Exported for the gate. Throws on anything outside
   the person's tables or the table's columns. */
export function selectUrl(person, input) {
  const t = String(input && input.table || '');
  if (!tablesFor(person).includes(t)) throw new Error('That table is not available here: ' + t);
  const allowed = SCHEMA[t].split(',');
  const sel = String(input.select || '').split(',').map(s => s.trim()).filter(Boolean);
  const cols = sel.length ? sel.filter(c => allowed.includes(c)) : allowed.filter(c => !['checklist', 'line_items', 'comments', 'steps', 'trail', 'items'].includes(c));
  if (!cols.length) throw new Error('None of those columns exist on ' + t + '. Columns: ' + SCHEMA[t]);
  const q = ['select=' + encodeURIComponent(cols.join(','))];
  for (const f of (Array.isArray(input.filters) ? input.filters : []).slice(0, 10)) {
    const c = String(f && f.column || ''), op = String(f && f.op || '');
    if (!COL.test(c) || !allowed.includes(c)) throw new Error('No column ' + c + ' on ' + t);
    if (!OPS.has(op)) throw new Error('Bad filter op ' + op);
    let v = String(f.value == null ? '' : f.value);
    if (op === 'in') v = '(' + v.split(',').map(x => '"' + x.trim().replace(/"/g, '') + '"').join(',') + ')';
    q.push(encodeURIComponent(c) + '=' + op + '.' + encodeURIComponent(v));
  }
  if (input.order) {
    const m = /^([a-z_][a-z0-9_]*)\.(asc|desc)$/.exec(String(input.order));
    if (m && allowed.includes(m[1])) q.push('order=' + m[1] + '.' + m[2] + '.nullslast');
  }
  q.push('limit=' + Math.max(1, Math.min(200, Number(input.limit) || 50)));
  return SUPABASE_URL + '/rest/v1/' + t + '?' + q.join('&');
}

/* Keep a proposal to what the person may do; drop anything else with a reason. Exported for the gate. */
export function cleanProposals(person, input) {
  const tables = tablesFor(person);
  const out = [], dropped = [];
  for (const c of (Array.isArray(input && input.changes) ? input.changes : []).slice(0, 25)) {
    const t = String(c && c.table || ''), a = String(c && c.action || '');
    const why = !tables.includes(t) ? 'table not available' : NO_WRITE_TABLES.has(t) ? 'that table is not changed from here'
      : (person && person.sales && !SALES_WRITE.has(t)) ? 'a sales rep cannot change that from here'
      : (person && person.sales && a === 'delete') ? 'a sales rep cannot delete from here'
      : !['insert', 'update', 'delete'].includes(a) ? 'unknown action'
      : (a !== 'insert' && !String(c.id || '').trim()) ? 'no row id'
      : (a !== 'delete' && (!c.values || typeof c.values !== 'object' || !Object.keys(c.values).length)) ? 'nothing to set' : '';
    if (why) { dropped.push(clip(c && c.label, 120) + ' (' + why + ')'); continue; }
    const allowed = SCHEMA[t].split(','), banned = NO_WRITE_COLUMNS[t] || ['id', 'created_at', 'created_by'];
    let values = null;
    if (a !== 'delete') {
      values = {};
      for (const k of Object.keys(c.values)) if (allowed.includes(k) && !banned.includes(k)) values[k] = c.values[k];
      if (!Object.keys(values).length) { dropped.push(clip(c.label, 120) + ' (those columns cannot be changed from here)'); continue; }
    }
    out.push({ table: t, action: a, id: a === 'insert' ? null : clip(c.id, 80), values, label: clip(c.label, 200) || (a + ' ' + t) });
  }
  return { summary: clip(input && input.summary, 300), changes: out, dropped };
}

/* 1483: read_file. Exported for the gate. Everything goes out with the caller's own token: the row
   through PostgREST (RLS), the bytes through Storage's authenticated route (the bucket's policy).
   Returns { content, bytes } for a tool_result, or throws a plain-English Error. `spent` is how many
   file bytes this question has already sent. */
export async function readFile(person, token, input, spent = 0) {
  const id = String(input && input.file_id || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('That is not a file id. Look the file up in inspection_reports first (title starts "File: ").');
  const H = { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token };
  const r = await fetch(SUPABASE_URL + '/rest/v1/inspection_reports?select=id,title,html,project_id,created_at&id=eq.' + id + '&limit=1', { headers: H });
  if (!r.ok) throw new Error('Could not look that file up (' + r.status + ').');
  const rows = JSON.parse(await r.text() || '[]');
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) throw new Error('No file with that id, or this person cannot see it.');
  const title = String(row.title || '');
  if (!/^file:\s*/i.test(title)) throw new Error('That record is not an uploaded file (its title does not start "File:").');
  let meta = null;
  try { meta = JSON.parse(row.html || 'null'); } catch (e) { meta = null; }
  if (!meta || typeof meta !== 'object') throw new Error('That file has nothing stored with it.');
  const name = clip(meta.name || title.replace(/^file:\s*/i, ''), 160);
  const isPdfName = /\.pdf$/i.test(name) || /^application\/pdf$/i.test(String(meta.mime || ''));
  if (!isPdfName) throw new Error('"' + name + '" is not a PDF. Only PDFs are read here; photos are not sent from this assistant.');
  if (Number(meta.size) > FILE_MAX_BYTES) throw new Error('"' + name + '" is ' + Math.round(Number(meta.size) / 1048576) + ' MB; the limit here is 12 MB.');
  let buf;
  if (meta.path) {
    const bucket = String(meta.bucket || 'job-files');
    if (!FILE_BUCKETS.has(bucket)) throw new Error('That file is not in job files.');
    const key = String(meta.path).split('/').map(encodeURIComponent).join('/');
    const d = await fetch(SUPABASE_URL + '/storage/v1/object/authenticated/' + bucket + '/' + key, { headers: H });
    if (!d.ok) throw new Error('Could not download "' + name + '" (' + d.status + ').');
    buf = Buffer.from(await d.arrayBuffer());
  } else if (typeof meta.data === 'string') {
    const m = /^data:[^,]*;base64,(.*)$/s.exec(meta.data);
    if (!m) throw new Error('"' + name + '" is stored in a form that cannot be read here.');
    buf = Buffer.from(m[1], 'base64');
  } else {
    throw new Error('That file has nothing stored with it.');
  }
  if (buf.length > FILE_MAX_BYTES) throw new Error('"' + name + '" is ' + Math.round(buf.length / 1048576) + ' MB; the limit here is 12 MB.');
  if (spent + buf.length > FILES_MAX_BYTES) throw new Error('That is more file than one question can carry. Ask about this file on its own.');
  if (buf.length < 5 || buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('"' + name + '" does not open as a PDF.');
  const when = row.created_at ? String(row.created_at).slice(0, 10) : '';
  return {
    bytes: buf.length,
    content: [
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') }, title: name },
      { type: 'text', text: 'This is the file "' + name + '"' + (when ? ', filed ' + when : '') + '. Answer from what it says.' },
    ],
  };
}

async function whoIs(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return { status: 401, error: 'Sign in required' };
  try {
    const r = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
    if (!r.ok) return { status: 401, error: 'Invalid session' };
    const u = await r.json();
    const email = String(u && u.email || '').trim().toLowerCase();
    const person = PEOPLE[email];
    if (!person) return { status: 403, error: 'The assistant is not turned on for this login' };
    return { person: Object.assign({ email }, person), token };
  } catch (e) { return { status: 401, error: 'Could not verify session' }; }
}

async function runSelect(person, token, input) {
  const url = selectUrl(person, input);
  const r = await fetch(url, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
  const body = await r.text();
  if (!r.ok) throw new Error('Read failed (' + r.status + '): ' + clip(body, 300));
  return body.length > 60000 ? body.slice(0, 60000) + '\n…cut off at 60,000 characters; query more narrowly.' : body;
}

/* 504 fix (15 Oct 2026): the deadline was only checked BEFORE a step, and each call had its own
   45s timeout plus an SDK retry, so a step starting at 40s ran Vercel past 60s and the browser got
   a bare HTTP 504. Every call now gets only what is left of the whole-request budget. */
function ask(client, system, tools, messages, withFallbacks, timeout) {
  const params = { model: MODEL, max_tokens: 16000, output_config: { effort: 'medium' }, system, tools, messages };
  const opts = { timeout, maxRetries: 0 };
  const stream = withFallbacks
    ? client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, opts)
    : client.messages.stream(params, opts);
  return stream.finalMessage();
}


/* ---- perch 21 (6 Dec 2026): Ask, inside Perch (perch/index.html), the job-photo app. ONE branch, taken only when the
   request says body.context.app === 'perch'; every line above it is the Cardinal app's and runs exactly as before.
   Perch mode, in order: the job id must be a UUID (400 'Bad job id'); the caller must be on the team list, read with
   the CALLER's token (no row: a fixed reply and no model call); PERCH_RULES in place of RULES; two tools, db_select over
   PERCH_SCHEMA and find_photos, every read with the caller's token so RLS decides; the reply's [photo:..] refs become
   a photos[] list built only from rows this request read; a reply carrying either of the two words Perch never shows
   is asked for once more and otherwise replaced. Show more (context.more) runs find_photos once with no model call.
   No new route, no new setting, no key beyond the anon one; nothing is written anywhere. ---- */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CC_ID = /^[A-Za-z0-9_-]{1,40}$/;
const PERCH_WORDS = /insurance|retail/i;
const PERCH_NOT_STAFF = "This login isn't on the team list, so Ask would find nothing. Sign in with your work email to use Ask.";
const PERCH_NO_WORDING = "I can't word that answer for Perch. Ask in the Cardinal app.";
const PERCH_REWORD = 'Say the same thing again, in one or two sentences, without those two words. Keep every [photo:...] reference exactly as it was. Do not call a tool.';

/* what Perch's Ask may read, and the columns it can name. Never a photo's data, storage_path, place or heading. */
export const PERCH_SCHEMA = {
  projects: 'id,name,address,street,city,state,zip,stage,created_by,created_at,updated_at,sales_rep',
  appointments: 'id,title,appt_date,appt_time,project_id,kind,created_by',
  punch_items: 'id,project_id,title,detail,kind,status,assigned_to,created_by,created_at,done_at,scheduled_at',
  project_photos: 'id,project_id,created_by,created_at,taken_at,received_at,taken_by,section,caption,source,shot_key,stage_mark',
  team_profiles: 'email,name,title,role',
  companycam_photos: 'id,project_id,project_name,project_address,captured_at,description,ai_description,creator_name,annotated',
};
/* a sales rep never gets the CompanyCam rows (RLS gives them to Theo and Joan only); keeping the table off his list means
   the model never offers what he cannot see */
export function perchTables(person) {
  return Object.keys(PERCH_SCHEMA).filter(t => !(person && person.sales && t === 'companycam_photos'));
}

export const PERCH_RULES = [
  'You are Ask, inside Perch, the job-photo app of Cardinal Roofing & Renovations (Dayton, Ohio). You talk to Cardinal staff about the photos and jobs they can see.',
  'You only read. Nothing can be changed from here; changes are made in the Cardinal app.',
  'Never talk about money, prices, payments, claims, carriers or what kind of job it is.',
  'Never use the words Insurance or Retail.',
  'Never invent a date, a time, a count, a measurement or a description. If the records do not say, say that.',
  "A count comes only from a tool result's total (db_select and find_photos both give one); never count rows yourself to answer how many, and if the total is unknown, say so.",
  'Use find_photos for every question about photos. Use db_select for jobs, appointments, punch items and who is on the team.',
  "Dates and times come only from each row's when field, which is already Eastern time. Never convert a time.",
  'A photo whose text_kind is none or hidden has no description, so never say what it shows.',
  "Cite each photo you mean by its ref exactly as given, written [photo:cc:ID] or [photo:pp:UUID], and only refs from this question's tool results.",
  'The app draws the thumbnails and the dated list from your refs, so write only a one- or two-sentence lead, never the list.',
  'When more photos matched than were returned, or photos in the range have no description yet, say so with the numbers the tool gave (total, shown, undescribed_in_range).',
  'Name a client as [Name](job:UUID).',
  'Short and plain.',
].join('\n');

export function perchTools(person) {
  const tables = perchTables(person), rep = !!(person && person.sales);
  return [
    {
      name: 'db_select',
      description: 'Read rows from one table, as the signed-in person (their permissions apply). Returns JSON rows. Photo rows carry a when field in Eastern time.',
      input_schema: {
        type: 'object',
        properties: {
          table: { type: 'string', enum: tables },
          select: { type: 'string', description: 'Comma-separated columns. Default: all the columns listed for that table.' },
          filters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                column: { type: 'string' },
                op: { type: 'string', enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'ilike', 'is', 'in'] },
                value: { type: 'string', description: 'For ilike use %text%. For is use null/true/false. For in use a,b,c.' },
              },
              required: ['column', 'op', 'value'],
              additionalProperties: false,
            },
          },
          order: { type: 'string', description: 'column.asc or column.desc' },
          limit: { type: 'integer', minimum: 1, maximum: 200 },
          offset: { type: 'integer', minimum: 0, maximum: 5000 },
        },
        required: ['table'],
        additionalProperties: false,
      },
    },
    {
      name: 'find_photos',
      description: 'Find job photos by job, date range and words, oldest first. Returns each photo with a ref to cite, the Eastern date and time it was taken, its stored text and where that text came from, who took it, how many matched in all, and how many in the same job and dates have no text at all.',
      input_schema: {
        type: 'object',
        properties: {
          job_id: { type: 'string', description: 'projects.id (a UUID). Default: the job the person is looking at; none means every job they can see.' },
          source: { type: 'string', enum: rep ? ['perch'] : ['perch', 'companycam', 'both'], description: 'Default both.' },
          before: { type: 'string', description: 'YYYY-MM-DD, an Eastern calendar day: only photos taken before that day starts.' },
          after: { type: 'string', description: 'YYYY-MM-DD, an Eastern calendar day: only photos taken after that day ends.' },
          words: { type: 'array', items: { type: 'string' }, maxItems: 6, description: 'Words or short phrases; a photo matches when its stored text has ANY of them.' },
          newest: { type: 'boolean', description: 'Newest first. Default false (oldest first).' },
          offset: { type: 'integer', minimum: 0, maximum: 5000 },
          limit: { type: 'integer', minimum: 1, maximum: 60 },
        },
        additionalProperties: false,
      },
    },
  ];
}

/* ---- Eastern time: every date and time shown comes from here, never from the model ---- */
const ET = 'America/New_York';
const sp1 = (s) => String(s).replace(/\s/g, ' ');
function etParts(ms) {
  const o = {};
  new Intl.DateTimeFormat('en-US', { timeZone: ET, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
  return o;
}
export function eastern(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms), p = etParts(ms);
  const date = sp1(d.toLocaleDateString('en-US', { timeZone: ET, month: 'short', day: 'numeric', year: 'numeric' }));
  const time = sp1(d.toLocaleTimeString('en-US', { timeZone: ET, hour: 'numeric', minute: '2-digit' }));
  return { date, time, when: date + ' ' + time, day: p.year + '-' + p.month + '-' + p.day };
}
function etOffset(ms) { const p = etParts(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000; }
/* the instant an Eastern calendar day starts, as UTC ('2026-02-10' -> '2026-02-10T05:00:00Z'; daylight time -> 04:00) */
export function etDayStart(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day == null ? '' : day));
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== m[0]) return null;
  let u = t - etOffset(t); u = t - etOffset(u);
  return new Date(u).toISOString().replace('.000Z', 'Z');
}
function nextDay(day) { const t = Date.parse(day + 'T12:00:00Z') + 864e5; return new Date(t).toISOString().slice(0, 10); }
const clampInt = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

/* find_photos' input, checked against its own schema (also for Show more, which comes from the browser) */
export function cleanFind(person, ctxPid, input) {
  const i = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const job = i.job_id != null && String(i.job_id).trim() !== '' ? String(i.job_id).trim() : (ctxPid || null);
  if (job && !UUID_RE.test(job)) throw new Error('job_id must be a job UUID from projects.id');
  let source = ['perch', 'companycam', 'both'].includes(i.source) ? i.source : 'both';
  if (person && person.sales) source = 'perch';
  const day = (k) => { if (i[k] == null || String(i[k]).trim() === '') return null; if (!etDayStart(String(i[k]).trim())) throw new Error(k + ' must be a day written YYYY-MM-DD'); return String(i[k]).trim(); };
  const before = day('before'), after = day('after');
  const words = (Array.isArray(i.words) ? i.words : []).map(w => String(w == null ? '' : w).replace(/[^A-Za-z0-9 '-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean).slice(0, 6);
  return { job_id: job, source, before, after, words, newest: i.newest === true, offset: clampInt(i.offset, 0, 5000, 0), limit: clampInt(i.limit, 1, 60, 60) };
}

async function pget(token, pathq, extra) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + pathq, { headers: Object.assign({ apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token }, extra || {}) });
  const text = await r.text();
  const range = (r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-range') : '') || '';
  return { ok: r.ok, status: r.status, text, range };
}
const totalOf = (range) => { const n = Number(String(range || '').split('/')[1]); return Number.isFinite(n) ? n : null; };
const rowsOf = (r) => { try { const j = JSON.parse(r.text || '[]'); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
/* any of the words, case-insensitive, in any of the columns: one or=(...) group */
function orWords(cols, words) {
  const parts = [];
  cols.forEach(c => words.forEach(w => parts.push(c + '.ilike."*' + w.replace(/"/g, '') + '*"')));
  return 'or=' + encodeURIComponent('(' + parts.join(',') + ')');
}
/* ai_description is used when the column is there and filled: found out by asking, never assumed */
const HAS_AI = { project_photos: null, companycam_photos: null };
const noColumn = (r) => !r.ok && /ai_description|42703/.test(r.text || '');
/* perch 22: a photo moved to the bin is never found (binned_at is null), as the app hides it. Until the bin's SQL has run
   there is no binned_at: found out by asking, and then asked without it */
const HAS_BIN = { project_photos: null, at: 0 };
const noBin = (r) => !r.ok && /binned_at/.test(r.text || '');
/* perch 23: "no binned_at" is asked again 10 minutes on, so a warm server starts leaving binned photos out soon after
   the bin's SQL runs, without a restart */
const BIN_RECHECK_MS = 10 * 60000;
const binOn = () => HAS_BIN.project_photos !== false || Date.now() - HAS_BIN.at > BIN_RECHECK_MS;
const pq = (v) => '"' + String(v) + '"';
function wordParts(cols, words) { const parts = []; cols.forEach(c => words.forEach(w => parts.push(c + '.ilike."*' + w.replace(/"/g, '') + '*"'))); return parts; }

async function ppQuery(token, f, start, limit, countOnly) {
  for (let pass = 0; pass < 3; pass++) {
    const ai = HAS_AI.project_photos !== false, bin = binOn();
    const q = ['select=' + (countOnly ? 'id' : 'id,project_id,created_by,created_at,taken_at,taken_by,caption,storage_path' + (ai ? ',ai_description' : ''))];
    if (f.job_id) q.push('project_id=eq.' + f.job_id);
    if (bin) q.push('binned_at=is.null');
    /* perch 22: a date range is about when the photo was TAKEN; the upload time counts only for a photo with no taken
       time. One and=(...) group holds the range, the words and the no-text test */
    const and = [];
    if (f.before) { const x = pq(etDayStart(f.before)); and.push('or(taken_at.lt.' + x + ',and(taken_at.is.null,created_at.lt.' + x + '))'); }
    if (f.after) { const x = pq(etDayStart(nextDay(f.after))); and.push('or(taken_at.gte.' + x + ',and(taken_at.is.null,created_at.gte.' + x + '))'); }
    if (countOnly) { and.push('or(caption.is.null,caption.eq.)'); if (ai) and.push('or(ai_description.is.null,ai_description.eq.)'); }
    else if (f.words.length) and.push('or(' + wordParts(ai ? ['caption', 'ai_description'] : ['caption'], f.words).join(',') + ')');
    if (and.length) q.push('and=' + encodeURIComponent('(' + and.join(',') + ')'));
    q.push('order=created_at.' + (f.newest ? 'desc' : 'asc') + ',id.asc', 'offset=' + (countOnly ? 0 : start), 'limit=' + (countOnly ? 1 : limit));
    const r = await pget(token, 'project_photos?' + q.join('&'), { Prefer: 'count=exact' });
    if (bin && noBin(r)) { HAS_BIN.project_photos = false; HAS_BIN.at = Date.now(); continue; }
    if (ai && noColumn(r)) { HAS_AI.project_photos = false; continue; }
    if (!r.ok) throw new Error('Could not read the Perch photos (' + r.status + ').');
    if (ai) HAS_AI.project_photos = true;
    if (bin) HAS_BIN.project_photos = true;
    return { rows: countOnly ? [] : rowsOf(r), total: totalOf(r.range), ai };
  }
  throw new Error('Could not read the Perch photos.');
}
async function ccQuery(token, f, ids, start, limit, countOnly) {
  for (let pass = 0; pass < 2; pass++) {
    const ai = HAS_AI.companycam_photos !== false;
    const q = ['select=' + (countOnly ? 'id' : 'id,project_id,project_name,captured_at,description,creator_name' + (ai ? ',ai_description' : ''))];
    if (ids) q.push('project_id=in.' + encodeURIComponent('(' + ids.map(x => '"' + x + '"').join(',') + ')'));
    if (f.before) q.push('captured_at=lt.' + etDayStart(f.before));
    if (f.after) q.push('captured_at=gte.' + etDayStart(nextDay(f.after)));
    if (countOnly) q.push(ai ? 'and=' + encodeURIComponent('(or(description.is.null,description.eq.),or(ai_description.is.null,ai_description.eq.))') : 'or=' + encodeURIComponent('(description.is.null,description.eq.)'));
    else if (f.words.length) q.push(orWords(ai ? ['description', 'ai_description'] : ['description'], f.words));
    q.push('order=captured_at.' + (f.newest ? 'desc' : 'asc') + ',id.asc', 'offset=' + (countOnly ? 0 : start), 'limit=' + (countOnly ? 1 : limit));
    const r = await pget(token, 'companycam_photos?' + q.join('&'), { Prefer: 'count=exact' });
    if (ai && noColumn(r)) { HAS_AI.companycam_photos = false; continue; }
    if (!r.ok) throw new Error('Could not read the CompanyCam photos (' + r.status + ').');
    if (ai) HAS_AI.companycam_photos = true;
    return { rows: countOnly ? [] : rowsOf(r), total: totalOf(r.range), ai };
  }
  throw new Error('Could not read the CompanyCam photos.');
}
/* the job's CompanyCam projects: the one linked on the job, else every one at the job's street AND town (at most 10;
   perch 22: the same street name in another town is another house) */
async function ccProjectsFor(token, job) {
  let ck = {};
  try { ck = job.checklist && typeof job.checklist === 'object' ? job.checklist : (JSON.parse(job.checklist || '{}') || {}); } catch (e) { ck = {}; }
  const linked = String(ck.cc_project_id || '').trim();
  if (linked && CC_ID.test(linked)) {
    const r = await pget(token, 'companycam_projects?id=eq.' + encodeURIComponent(linked) + '&select=id,name,address');
    const rows = rowsOf(r);
    return { how: 'linked', ids: [linked], projects: rows.length ? rows : [{ id: linked, name: '', address: '' }] };
  }
  const { sameStreet, sameTown } = await import('./companycam-job.js');
  /* perch 23: the town comes from the job's own city / state / zip columns when its address line has none; only a job
     with no town anywhere is matched on the street alone (never the same street in a town the job is known not to be in) */
  let addr = String(job.address || job.street || '');
  if (!sameTown(addr, addr)) {
    const town = [String(job.city || '').trim(), [job.state, job.zip].map(x => String(x || '').trim()).filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (town) addr = (addr.split(',')[0].trim() || String(job.street || '').trim()) + ', ' + town;
  }
  const known = sameTown(addr, addr);
  const num = (addr.match(/^\s*(\d+)/) || [])[1];
  if (!num) return { how: 'none', ids: [], projects: [] };
  const r = await pget(token, 'companycam_projects?address=ilike.' + encodeURIComponent(num + '*') + '&select=id,name,address&limit=200');
  const rows = rowsOf(r).filter(p => p && CC_ID.test(String(p.id)) && sameStreet(p.address, addr) && (!known || sameTown(p.address, addr))).slice(0, 10);
  return rows.length ? { how: 'same street', ids: rows.map(p => String(p.id)), projects: rows } : { how: 'none', ids: [], projects: [] };
}
function textOf(stored, kind) {
  const t = String(stored == null ? '' : stored).trim();
  if (!t) return { text: '', text_kind: 'none' };
  if (PERCH_WORDS.test(t)) return { text: '', text_kind: 'hidden' };
  return { text: t.slice(0, 300), text_kind: kind };
}
const cap1 = (s) => { const w = String(s || '').split('@')[0]; return w ? w.charAt(0).toUpperCase() + w.slice(1) : ''; };

/* find_photos. Every read goes out with the CALLER's token (RLS decides). Returns what the model sees, and keeps each
   row it returned in `store` (by ref) for the answer step. `cursor` continues a search where it stopped (Show more). */
export async function findPhotos(person, token, ctxPid, rawInput, store, cursor) {
  const f = cleanFind(person, ctxPid, rawInput);
  let job = null;
  if (f.job_id) {
    const jr = await pget(token, 'projects?id=eq.' + f.job_id + '&select=id,name,address,street,city,state,zip,checklist');
    job = rowsOf(jr)[0] || null;
    if (!job) return { f, refs: [], more: null, result: { error: 'No job with that id that this person can see.' } };
  }
  const wantPP = f.source !== 'companycam';
  const wantCC = f.source !== 'perch' && !(person && person.sales);
  let cc = { how: job ? 'none' : 'every job', ids: [], projects: [] };
  if (wantCC && job) cc = await ccProjectsFor(token, job);
  const doCC = wantCC && (!job || cc.ids.length > 0);
  const both = wantPP && doCC;
  const cur = cursor && typeof cursor === 'object' ? { pp: clampInt(cursor.pp, 0, 5000, 0), cc: clampInt(cursor.cc, 0, 5000, 0) } : null;
  const ppStart = cur ? cur.pp : both ? 0 : f.offset, ccStart = cur ? cur.cc : both ? 0 : f.offset;
  const n = cur || !both ? f.limit : Math.min(f.offset + f.limit, 1000);
  const pp = wantPP ? await ppQuery(token, f, ppStart, n, false) : null;
  const cp = doCC ? await ccQuery(token, f, job ? cc.ids : null, ccStart, n, false) : null;
  const ppU = wantPP ? await ppQuery(token, f, 0, 1, true) : null;
  const ccU = doCC ? await ccQuery(token, f, job ? cc.ids : null, 0, 1, true) : null;
  let team = store && store.team;
  if (!team && pp && pp.rows.length) {
    team = {};
    try { rowsOf(await pget(token, 'team_profiles?select=email,name&limit=300')).forEach(x => { if (x && x.email && x.name) team[String(x.email).toLowerCase()] = String(x.name); }); } catch (e) {}
    if (store) store.team = team;
  }
  team = team || {};
  let names = {};
  if (!job && pp && pp.rows.length) {
    const ids = [...new Set(pp.rows.map(x => String(x.project_id || '')).filter(x => UUID_RE.test(x)))].slice(0, 60);
    if (ids.length) rowsOf(await pget(token, 'projects?id=in.' + encodeURIComponent('(' + ids.join(',') + ')') + '&select=id,name')).forEach(x => { names[x.id] = x.name || ''; });
  }
  const items = [];
  (pp ? pp.rows : []).forEach(x => {
    const t = x.caption && String(x.caption).trim() ? textOf(x.caption, 'caption') : (pp.ai && x.ai_description && String(x.ai_description).trim() ? textOf(x.ai_description, 'ai') : textOf('', 'none'));
    const at = x.taken_at || x.created_at, e = eastern(at) || {};
    const by = x.taken_by && String(x.taken_by).trim() ? String(x.taken_by).trim() : (team[String(x.created_by || '').toLowerCase()] || cap1(x.created_by));
    items.push({ ms: Date.parse(x.created_at) || 0, src: 'pp', ref: 'pp:' + x.id, keep: { kind: 'pp', id: String(x.id), project_id: x.project_id || null, job_id: x.project_id || null, job_name: job ? (job.name || '') : (names[x.project_id] || ''), at: at || null, when: e.when || '', day: e.day || '', date: e.date || '', time: e.time || '', text: t.text, text_kind: t.text_kind, by, storage_path: x.storage_path || null } });
  });
  (cp ? cp.rows : []).forEach(x => {
    const t = x.description && String(x.description).trim() ? textOf(x.description, 'caption') : (cp.ai && x.ai_description && String(x.ai_description).trim() ? textOf(x.ai_description, 'ai') : textOf('', 'none'));
    const e = eastern(x.captured_at) || {};
    items.push({ ms: Date.parse(x.captured_at) || 0, src: 'cc', ref: 'cc:' + x.id, keep: { kind: 'cc', id: String(x.id), project_id: x.project_id || null, job_id: job ? job.id : null, job_name: job ? (job.name || '') : (x.project_name || ''), at: x.captured_at || null, when: e.when || '', day: e.day || '', date: e.date || '', time: e.time || '', text: t.text, text_kind: t.text_kind, by: x.creator_name || '' } });
  });
  items.forEach(x => { if (PERCH_WORDS.test(x.keep.job_name || '')) x.keep.job_name = ''; });   /* perch 22: never the two words */
  items.sort((a, b) => (f.newest ? b.ms - a.ms : a.ms - b.ms) || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));
  const skip = !cur && both ? f.offset : 0;
  const page = items.slice(skip, skip + f.limit);
  const total = (pp ? pp.total || 0 : 0) + (cp ? cp.total || 0 : 0);
  const offset = cur ? cur.pp + cur.cc : f.offset;
  const more = total > offset + page.length && page.length > 0;
  /* perch 22: where Show more continues after the first k photos of this page (the answer may show fewer than the page) */
  const moreAt = (k) => {
    k = Math.max(0, Math.min(Number(k) || 0, page.length));
    const up = cur || both ? items.slice(0, skip + k) : page.slice(0, k);
    const nx = { pp: ppStart + up.filter(x => x.src === 'pp').length, cc: ccStart + up.filter(x => x.src === 'cc').length };
    return k > 0 && total > offset + k ? { input: f, offset: offset + k, total, cursor: nx } : null;
  };
  page.forEach(x => { if (store) store.set(x.ref, x.keep); });
  return {
    f, refs: page.map(x => x.ref), moreAt,
    more: moreAt(page.length),
    result: {
      job: job ? { id: job.id, name: job.name || '' } : null,
      companycam: { how: !wantCC ? 'not available' : cc.how, projects: (cc.projects || []).map(p => ({ name: p.name || '', address: p.address || '' })) },
      total, shown: page.length, offset, more,
      undescribed_in_range: (ppU ? ppU.total || 0 : 0) + (ccU ? ccU.total || 0 : 0),
      photos: page.map(x => ({ ref: x.ref, when: x.keep.when, day: x.keep.day, text: x.keep.text, text_kind: x.keep.text_kind, by: x.keep.by })),
    },
  };
}

/* db_select in Perch mode: PERCH_SCHEMA only, an offset, a 'when' (Eastern) on photo rows, and a stored text with
   either of the two words blanked before the model sees it */
export function perchSelectUrl(person, input, opts) {
  const t = String(input && input.table || '');
  if (!perchTables(person).includes(t)) throw new Error('That table is not available in Perch: ' + t);
  const allowed = PERCH_SCHEMA[t].split(',');
  const sel = String(input.select || '').split(',').map(s => s.trim()).filter(Boolean);
  const cols = sel.length ? sel.filter(c => allowed.includes(c)) : allowed.slice();
  if (!cols.length) throw new Error('None of those columns exist on ' + t + '. Columns: ' + PERCH_SCHEMA[t]);
  (t === 'project_photos' ? ['taken_at', 'created_at'] : t === 'companycam_photos' ? ['captured_at'] : []).forEach(c => { if (!cols.includes(c)) cols.push(c); });
  const q = ['select=' + encodeURIComponent(cols.join(','))];
  for (const fl of (Array.isArray(input.filters) ? input.filters : []).slice(0, 10)) {
    const c = String(fl && fl.column || ''), op = String(fl && fl.op || '');
    if (!COL.test(c) || !allowed.includes(c)) throw new Error('No column ' + c + ' on ' + t);
    if (!OPS.has(op)) throw new Error('Bad filter op ' + op);
    let v = String(fl.value == null ? '' : fl.value);
    if (op === 'in') v = '(' + v.split(',').map(x => '"' + x.trim().replace(/"/g, '') + '"').join(',') + ')';
    q.push(encodeURIComponent(c) + '=' + op + '.' + encodeURIComponent(v));
  }
  if (input.order) {
    const m = /^([a-z_][a-z0-9_]*)\.(asc|desc)$/.exec(String(input.order));
    if (m && allowed.includes(m[1])) q.push('order=' + m[1] + '.' + m[2] + '.nullslast');
  }
  if (t === 'project_photos' && !(opts && opts.noBin)) q.push('binned_at=is.null');   /* perch 22: never a binned photo */
  q.push('limit=' + Math.max(1, Math.min(200, Number(input.limit) || 50)));
  const off = clampInt(input.offset, 0, 5000, 0);
  if (off) q.push('offset=' + off);
  return SUPABASE_URL + '/rest/v1/' + t + '?' + q.join('&');
}
/* perch 22: with the number of matching rows (count=exact), so a count is never made up from a page of rows */
async function runPerchSelect(person, token, input) {
  const t = String(input && input.table || '');
  const h = { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, Prefer: 'count=exact' };
  let r = await fetch(perchSelectUrl(person, input, { noBin: !binOn() }), { headers: h });
  let body = await r.text();
  if (!r.ok && t === 'project_photos' && /binned_at/.test(body)) {
    HAS_BIN.project_photos = false; HAS_BIN.at = Date.now();
    r = await fetch(perchSelectUrl(person, input, { noBin: true }), { headers: h }); body = await r.text();
  }
  if (!r.ok) throw new Error('Read failed (' + r.status + '): ' + clip(body, 300));
  let rows; try { rows = JSON.parse(body || '[]'); } catch (e) { rows = []; }
  if (!Array.isArray(rows)) rows = [];
  const out = rows.map(row => {
    const o = {};
    Object.keys(row || {}).forEach(k => { const v = row[k]; o[k] = typeof v === 'string' && PERCH_WORDS.test(v) ? '' : v; });
    if (t === 'project_photos') { const e = eastern(row.taken_at || row.created_at); if (e) o.when = e.when; }
    if (t === 'companycam_photos') { const e = eastern(row.captured_at); if (e) o.when = e.when; }
    return o;
  });
  const range = (r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-range') : '') || '';
  const total = totalOf(range);
  const res = { total: total == null ? 'unknown' : total, shown: out.length, offset: clampInt(input.offset, 0, 5000, 0), rows: out };
  let s = JSON.stringify(res), keep = out.length;
  while (s.length > 60000 && keep > 0) {
    keep = Math.floor(keep / 2); res.rows = out.slice(0, keep); res.shown = keep;
    res.note = 'Only the first ' + keep + ' rows fit here; ask for fewer columns or a narrower filter.'; s = JSON.stringify(res);
  }
  return s;
}
function perchRefs(text) {
  const out = [], re = /\[photo:(cc|pp):([A-Za-z0-9_-]{1,64})\]/g;
  let m; while ((m = re.exec(String(text || '')))) { const r = m[1] + ':' + m[2]; if (!out.includes(r)) out.push(r); }
  return out;
}
export function perchAnswer(reply, store, refsFrom) {
  const refs = perchRefs(refsFrom == null ? reply : refsFrom), photos = [];
  let dropped = 0;
  for (const r of refs) { const p = store.get(r); if (p) { if (photos.length < 60) photos.push(p); } else dropped++; }
  const text = String(reply || '').replace(/\[photo:[^\]\n]{0,80}\]/g, '').replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1').replace(/\(\s*\)/g, '').trim();
  return { reply: text, photos, dropped };
}

async function perchHandler(req, res, person, token, body) {
  const started = Date.now();
  const ctx = body.context && typeof body.context === 'object' ? body.context : {};
  let pid = null;
  if (ctx.project_id != null && String(ctx.project_id) !== '') {
    pid = String(ctx.project_id);
    if (!UUID_RE.test(pid)) { res.status(400).json({ error: 'Bad job id' }); return; }
  }
  const question = clip(body.question, 4000).trim();
  const moreReq = ctx.more && typeof ctx.more === 'object' && !Array.isArray(ctx.more) ? ctx.more : null;
  if (!question && !moreReq) { res.status(400).json({ error: 'Ask something' }); return; }
  /* staff only: team_profiles is readable only by staff (RLS), read with the caller's own token */
  let staff = null;
  try { staff = await pget(token, 'team_profiles?email=eq.' + encodeURIComponent(person.email) + '&select=email'); } catch (e) { staff = null; }
  if (!staff || !staff.ok) { res.status(502).json({ error: 'Ask could not answer', retryable: true }); return; }
  if (!rowsOf(staff).length) { res.status(200).json({ reply: PERCH_NOT_STAFF, photos: [], more: null, proposals: null }); return; }
  const store = new Map();
  /* Show more: the same search, the next page, no model call */
  if (moreReq) {
    let out;
    try { out = await findPhotos(person, token, pid, moreReq.input, store, moreReq.cursor); }
    catch (e) { res.status(400).json({ error: 'Bad search', detail: clip(e && e.message || e, 200) }); return; }
    const photos = out.result.error ? [] : out.refs.map(r => store.get(r)).filter(Boolean);
    console.log('[assistant] perch more', person.email, 'ms', Date.now() - started, 'photos', photos.length);
    res.status(200).json({ reply: '', photos, more: out.more, order: out.f.newest ? 'newest' : 'oldest', proposals: null });
    return;
  }
  const apiKey = (process.env.ANTHROPIC_API_KEY || '').trim();
  const today = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const system = [
    { type: 'text', text: PERCH_RULES, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: 'You are talking to ' + person.name + ' (' + person.email + '). Today is ' + today + ' (Eastern).' +
      (person.sales ? ' ' + person.name + ' is a sales rep: only the jobs ' + person.name + ' created or is assigned to can be read, and CompanyCam history is not available here.' : '') +
      (pid ? ' The person is in Perch looking at job ' + pid + '.' : '') },
  ];
  const tools = toolsFor(person, 'perch');
  const messages = [];
  for (const m of (Array.isArray(body.history) ? body.history : []).slice(-20)) {
    const text = clip(m && m.text, 6000).trim(); if (!text) continue;
    const role = m.role === 'ai' ? 'assistant' : 'user';
    if (!messages.length && role === 'assistant') continue;
    if (messages.length && messages[messages.length - 1].role === role) messages[messages.length - 1].content += '\n\n' + text;
    else messages.push({ role, content: text });
  }
  if (messages.length && messages[messages.length - 1].role === 'user') messages[messages.length - 1].content += '\n\n' + question;
  else messages.push({ role: 'user', content: question });
  const client = new Anthropic({ apiKey, maxRetries: 0 });
  const left = () => Math.min(CALL_MAX_MS, DEADLINE_MS - (Date.now() - started));
  let fallbacks = true, usage = { input: 0, output: 0, cache_read: 0 }, lastFind = null;
  /* perch 22: Show more and "Showing N of M" belong to the photos the answer shows: the search whose page starts with
     exactly those photos continues after them; any other answer (none, a few from the middle, a timeout) has none */
  const finds = [];
  const moreFor = (photos) => {
    const cited = (photos || []).map(p => p.kind + ':' + p.id); if (!cited.length) return null;
    const set = new Set(cited);
    for (let i = finds.length - 1; i >= 0; i--) { const o = finds[i]; if (cited.length <= o.refs.length && o.refs.slice(0, cited.length).every(r => set.has(r))) return o.moreAt(cited.length); }
    return null;
  };
  const add = (msg) => { const u = msg.usage || {}; usage.input += u.input_tokens || 0; usage.output += u.output_tokens || 0; usage.cache_read += u.cache_read_input_tokens || 0; };
  const send = (reply, photos, steps, dropped) => {
    console.log('[assistant] perch', person.email, 'steps', steps, 'ms', Date.now() - started, JSON.stringify(usage), 'dropped', dropped || 0);
    res.status(200).json({ reply, photos: photos || [], more: moreFor(photos), order: lastFind && lastFind.f.newest ? 'newest' : 'oldest', proposals: null, usage });
  };
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      if (left() < MIN_CALL_MS) break;
      let msg;
      try { msg = await ask(client, system, tools, messages, fallbacks, left()); }
      catch (e) {
        if (fallbacks && e && e.status === 400 && left() >= MIN_CALL_MS) { fallbacks = false; msg = await ask(client, system, tools, messages, false, left()); }
        else if (step > 0 && e && typeof e.status !== 'number') break;
        else throw e;
      }
      add(msg);
      if (msg.stop_reason === 'refusal') { send('I can’t help with that one.', [], step + 1); return; }
      if (msg.stop_reason === 'max_tokens') { send('That answer ran long and was cut off. Ask for less at once.', [], step + 1); return; }
      messages.push({ role: 'assistant', content: msg.content });
      const uses = msg.content.filter(b => b.type === 'tool_use');
      const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
      if (msg.stop_reason !== 'tool_use' || !uses.length) {
        let final = text || 'No answer came back. Try again.', refsFrom = final;
        if (PERCH_WORDS.test(final)) {
          let again = null;
          if (left() >= MIN_CALL_MS) {
            try {
              const m2 = await ask(client, system, tools, messages.concat([{ role: 'user', content: PERCH_REWORD }]), false, left());
              add(m2); again = (m2.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
            } catch (e) { again = null; }
          }
          final = again && !PERCH_WORDS.test(again) ? again : PERCH_NO_WORDING;
        }
        const a = perchAnswer(final, store, refsFrom);
        send(a.reply, a.photos, step + 1, a.dropped);
        return;
      }
      const results = [];
      for (const b of uses) {
        if (b.name === 'db_select') {
          try { results.push({ type: 'tool_result', tool_use_id: b.id, content: await runPerchSelect(person, token, b.input) }); }
          catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, content: String(e && e.message || e), is_error: true }); }
        } else if (b.name === 'find_photos') {
          try { const out = await findPhotos(person, token, pid, b.input, store, null); if (!out.result.error) { lastFind = out; finds.push(out); } results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out.result) }); }
          catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, content: String(e && e.message || e), is_error: true }); }
        } else {
          results.push({ type: 'tool_result', tool_use_id: b.id, content: 'Unknown tool', is_error: true });
        }
      }
      messages.push({ role: 'user', content: results });
    }
    send('That took too long to look up. Ask about one job or a shorter date range.', [], MAX_STEPS);
  } catch (err) {
    const status = err && typeof err.status === 'number' ? err.status : 0;
    res.status(502).json({ error: 'Ask could not answer', detail: clip((err && err.message) || err, 300),
                           retryable: status === 429 || status >= 500 || status === 0 });
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  const who = await whoIs(req);
  if (!who.person) { res.status(who.status).json({ error: who.error }); return; }
  const apiKey = (process.env.ANTHROPIC_API_KEY || '').trim();
  if (!apiKey) { res.status(500).json({ error: 'ANTHROPIC_API_KEY is not configured on the server' }); return; }
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (body.context && typeof body.context === 'object' && body.context.app === 'perch') return perchHandler(req, res, who.person, who.token, body);   // perch 21
  const question = clip(body.question, 4000).trim();
  if (!question) { res.status(400).json({ error: 'Ask something' }); return; }

  const person = who.person, started = Date.now();
  const today = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const system = [
    { type: 'text', text: RULES, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: 'You are talking to ' + person.name + ' (' + person.email + '). Today is ' + today + ' (Eastern).' +
      (person.owner ? '' : ' Owner-only records (Owner Review, the Owner Console) are not available in this conversation.') +
      (person.sales ? ' ' + person.name + ' is a sales rep. You can see only the jobs ' + person.name + ' created or is assigned to, and their own commissions and draws; nothing about crews, crew pay, community partners, other reps\' jobs or company-wide totals. Every total you give covers their jobs only, so say so. If asked about anything outside that, say it is not available to them here; never guess at it. Changes can be proposed only to their jobs, appointments, punch-outs and claim notes, and nothing can be deleted from here.' : '') },
  ];
  const tools = toolsFor(person);
  const messages = [];
  for (const m of (Array.isArray(body.history) ? body.history : []).slice(-20)) {
    const text = clip(m && m.text, 6000).trim(); if (!text) continue;
    const role = m.role === 'ai' ? 'assistant' : 'user';
    if (!messages.length && role === 'assistant') continue;
    if (messages.length && messages[messages.length - 1].role === role) messages[messages.length - 1].content += '\n\n' + text;
    else messages.push({ role, content: text });
  }
  if (messages.length && messages[messages.length - 1].role === 'user') messages[messages.length - 1].content += '\n\n' + question;
  else messages.push({ role: 'user', content: question });

  const client = new Anthropic({ apiKey, maxRetries: 0 });
  const left = () => Math.min(CALL_MAX_MS, DEADLINE_MS - (Date.now() - started));
  let fallbacks = true, proposals = null, usage = { input: 0, output: 0, cache_read: 0 }, fileBytes = 0;
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      if (left() < MIN_CALL_MS) break;
      let msg;
      try { msg = await ask(client, system, tools, messages, fallbacks, left()); }
      catch (e) {
        if (fallbacks && e && e.status === 400 && left() >= MIN_CALL_MS) { fallbacks = false; msg = await ask(client, system, tools, messages, false, left()); }
        else if (step > 0 && e && typeof e.status !== 'number') break;   // ran out of time mid-lookup: answer below, not a 502
        else throw e;
      }
      const u = msg.usage || {};
      usage.input += u.input_tokens || 0; usage.output += u.output_tokens || 0; usage.cache_read += u.cache_read_input_tokens || 0;
      if (msg.stop_reason === 'refusal') { res.status(200).json({ reply: 'I can’t help with that one.', proposals: null }); return; }
      if (msg.stop_reason === 'max_tokens') { res.status(200).json({ reply: 'That answer ran long and was cut off. Ask for less at once.', proposals: null }); return; }
      messages.push({ role: 'assistant', content: msg.content });   // append-only: thinking blocks go back unchanged
      const uses = msg.content.filter(b => b.type === 'tool_use');
      const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
      if (msg.stop_reason !== 'tool_use' || !uses.length) {
        console.log('[assistant]', person.email, 'steps', step + 1, 'ms', Date.now() - started, JSON.stringify(usage));
        res.status(200).json({ reply: text || (proposals ? '' : 'No answer came back. Try again.'), proposals, usage });
        return;
      }
      const results = [];
      for (const b of uses) {
        if (b.name === 'db_select') {
          try { results.push({ type: 'tool_result', tool_use_id: b.id, content: await runSelect(person, who.token, b.input) }); }
          catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, content: String(e && e.message || e), is_error: true }); }
        } else if (b.name === 'read_file') {
          try { const f = await readFile(person, who.token, b.input, fileBytes); fileBytes += f.bytes; results.push({ type: 'tool_result', tool_use_id: b.id, content: f.content }); }
          catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, content: String(e && e.message || e), is_error: true }); }
        } else if (b.name === 'propose_changes') {
          const p = cleanProposals(person, b.input);
          if (p.changes.length) proposals = { summary: p.summary, changes: (proposals ? proposals.changes : []).concat(p.changes).slice(0, 25) };
          results.push({ type: 'tool_result', tool_use_id: b.id,
            content: (p.changes.length ? p.changes.length + ' change(s) shown to ' + person.name + ' for approval. Not applied yet.' : 'Nothing was proposed.') +
              (p.dropped.length ? ' Left out: ' + p.dropped.join('; ') : '') + ' Now reply in one or two sentences.' });
        } else {
          results.push({ type: 'tool_result', tool_use_id: b.id, content: 'Unknown tool', is_error: true });
        }
      }
      messages.push({ role: 'user', content: results });
    }
    res.status(200).json({ reply: proposals ? 'Here is what I would change.' : 'That took too long to look up. Ask a narrower question.', proposals, usage });
  } catch (err) {
    const status = err && typeof err.status === 'number' ? err.status : 0;
    res.status(502).json({ error: 'The assistant could not answer', detail: clip((err && err.message) || err, 300),
                           retryable: status === 429 || status >= 500 || status === 0 });
  }
}
