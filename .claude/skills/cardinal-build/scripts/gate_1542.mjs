// gate_1542: a linked claim's status follows its job stage (Theo, step 3 option 1).
// Checks the SQL mapping against the board's own stage labels and the claims CHECK list,
// and that the claim form stops offering Status for a claim with a job.
// Run: node gate_1542.mjs [path-to-index.html]   (the 1541 file is the negative control)
import fs from 'node:fs';
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
const sql = fs.readFileSync(new URL('../../../../claim_status_follows_stage_1542.sql', import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// the mapping, read out of the SQL itself
const map = {}; for (const m of sql.matchAll(/when '(\w+)'\s+then '(\w+)'/g)) map[m[1]] = m[2];
const STAGES = ['Lead', 'Prospect', 'Approved', 'OnHold', 'Scheduled', 'Completed', 'Invoiced', 'Closed', 'Lost'];
const CHECK = ['filed', 'adjuster_pending', 'adjuster_met', 'approved', 'in_progress', 'completed', 'awaiting_rcv', 'closed', 'denied'];
ok(STAGES.filter(s => s !== 'OnHold').every(s => map[s]), 'every stage but On Hold maps to a status');
ok(!('OnHold' in map), 'On Hold leaves the claim alone');
ok(Object.values(map).every(v => CHECK.includes(v)), 'every mapped status passes the insurance_claims CHECK');
const want = { Lead: 'filed', Prospect: 'adjuster_pending', Approved: 'approved', Scheduled: 'in_progress', Completed: 'completed', Invoiced: 'awaiting_rcv', Closed: 'closed', Lost: 'denied' };
ok(JSON.stringify(map) === JSON.stringify(want), 'mapping matches the board labels (Claim Filed ... Denied)');
// the board's own labels agree with the meaning of each status
const lab = src.match(/var INS_STAGE_LABEL = \{([\s\S]{0,400}?)\};/);
ok(!!lab && /'Lead':'Claim Filed'/.test(lab[1]) && /'Lost':'Denied'/.test(lab[1]) && /'Completed':'Build Complete'/.test(lab[1]), 'the insurance board labels are the ones the mapping was written against');
ok(/before insert or update on public\.insurance_claims/.test(sql) && /after update of stage on public\.projects/.test(sql), 'both triggers: claim writes and stage moves');
ok((sql.match(/security definer set search_path = public, pg_temp/g) || []).length === 2, 'trigger functions are definer with a pinned search_path');
ok(/claims_out_of_step/.test(sql), 'the SQL ends with a check that should read 0');

// the claim form
ok(/\$\{\(c\.project_id \|\| seedProjectId\)\s*\/\*[\s\S]{0,200}?\? `<div class="cr-c-status-ro">/.test(src), 'a claim with a job shows its status read-only');
ok(/status:\s+\(c\.project_id \|\| seedProjectId\) \? undefined : \(get\('status'\) \|\| 'filed'\)/.test(src), 'and does not send a status');
ok(/: `<select data-f="status">\s*\$\{STATUSES\.map/.test(src), 'a claim with no job keeps its Status dropdown');
ok(/#cr-claims-mount \.cr-c-status-ro\{min-height:44px/.test(src), 'the read-only row keeps the 44px floor');

console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
