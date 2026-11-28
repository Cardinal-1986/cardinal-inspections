"""Build 1494: Crews > Jobs is built from what the crew billed, so Jobs, Invoices and Payments agree.

Theo, 28 Nov 2026: "The jobs for crews and payments don't add up".
Usage: python patch_1494.py <index_v1492.html> <index_v1494.html>
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import patch_lib as pl

SRC, OUT = sys.argv[1], sys.argv[2]
src = pl.load(SRC)

# 1. keep the work-order list as it was, for production (no money tables) -----------------
src = pl.sub(src, "function jobsHtml(c){\n  var mine = woFor(c.id);\n  var admin = canSeeRates();",
                  "function jobsHtmlWO(c){   /* 1494: production's view; an admin gets jobsHtml() below */\n  var mine = woFor(c.id);\n  var admin = canSeeRates();")

# 2. the admin Jobs tab, built from the bills ------------------------------------------------
NEW = r"""/* ── 1494: the Jobs tab is built from what the crew BILLED (Theo, 28 Nov: "The jobs for crews and
   payments don't add up") ─────────────────────────────────────────────────────────────────────────
   Until 1494 the tab listed only crew_work_orders: a handful in the whole company, most with no
   amount. So it read "Billed $0" beside a six-figure "Paid to crew", while the real bills sat on the
   Invoices tab. For an admin there is now one row per JOB: the crew's bills grouped by project (or by
   the address on the bill when it names no job), merged with any work order on the same project.
   Billed / Open / Not linked are the SAME figures the Invoices tab shows (invState), so the two tabs
   agree to the cent; Paid is the Invoices tab's Paid plus any check recorded straight on a work order
   with no bill linked (none exist on 28 Nov). The second footer line is every check (= the Payments tab total) and how
   much of it is not tied to a job yet, so all three tabs reconcile: Paid + not tied = Paid to crew
   (plus any bill marked paid with no check on file). A work order with no bill shows its amount in
   grey and is not counted as billed. Production cannot read the money tables and keeps the old
   work-order list (jobsHtmlWO), unchanged. */
function jobKey(pid, addr, id){
  if(pid) return 'p:' + pid;
  var a = String(addr || '').toLowerCase().replace(/[.,#]/g, ' ').replace(/\s+/g, ' ').trim();
  return a ? 'a:' + a : 'x:' + id;
}
function jobsFor(c){
  var map = {}, list = [];
  function row(k){
    if(!map[k]){ map[k] = { key:k, pid:null, addr:'', bills:[], wos:[], date:'' }; list.push(map[k]); }
    return map[k];
  }
  invoices.forEach(function(inv){
    if(inv.crew_id !== c.id) return;
    var r = row(jobKey(inv.project_id, inv.job_address, inv.id));
    if(inv.project_id) r.pid = inv.project_id;
    if(!r.addr && inv.job_address) r.addr = inv.job_address;
    r.bills.push(inv);
    var d = String(inv.invoice_date || '').slice(0, 10);
    if(d > r.date) r.date = d;
  });
  woFor(c.id).forEach(function(w){
    var r = row(w.project_id ? 'p:' + w.project_id : 'w:' + w.id);
    if(w.project_id) r.pid = w.project_id;
    r.wos.push(w);
    if(!r.bills.length){ var d = String(w.created_at || '').slice(0, 10); if(d > r.date) r.date = d; }
  });
  list.sort(function(a, b){ return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return list;
}
function linkedOf(payId){
  var t = 0;
  plinks.forEach(function(l){ if(l.payment_id === payId){ var v = Number(l.amount); if(isFinite(v)) t += v; } });
  return t;
}
function jobsHtml(c){
  if(!canSeeRates()) return jobsHtmlWO(c);
  var jobs = jobsFor(c);
  var tb = 0, tp = 0, topen = 0, tunk = 0, twoOnly = 0, twoPaid = 0;
  var rows = jobs.map(function(r){
    var billed = 0, paid = 0, open = 0, unk = 0, allUnk = r.bills.length > 0;
    r.bills.forEach(function(inv){
      var tot = Number(inv.total) || 0, st = invState(inv);
      billed += tot; paid += Math.min(st.paid, tot);
      if(st.k === 'unk') unk += tot; else { allUnk = false; if(st.k !== 'paid') open += tot - st.paid; }
    });
    /* a check recorded straight on the work order, not linked to a bill */
    var woPaid = 0;
    r.wos.forEach(function(w){
      payments.forEach(function(p){
        if(p.work_order_id === w.id && !linkedOf(p.id)){ var v = Number(p.amount); if(isFinite(v)) woPaid += v; }
      });
    });
    paid += woPaid; twoPaid += woPaid;
    var live = r.wos.filter(function(w){ return w.status !== 'superseded'; });
    var woShow = live.length ? live : r.wos;
    var woAmt = 0;
    live.forEach(function(w){ var v = Number(w.amount); if(w.amount != null && isFinite(v)) woAmt += v; });
    tb += billed; tp += paid; topen += open; tunk += unk;
    var st;
    if(r.bills.length){
      st = (billed > 0 && paid >= billed - 0.005) ? ['paid', 'Paid'] : paid > 0 ? ['part', 'Part paid']
         : allUnk ? ['unk', 'Not linked'] : ['open', 'Open'];
    }
    /* a job with no bill shows its work order's state in the same small chip (woChip's uppercase pill
       is too wide for this column on a phone) */
    if(!st && woShow.length){
      var w0 = woShow[0];
      st = w0.status === 'superseded' ? ['unk', 'Superseded'] : w0.completed_on ? ['paid', 'Completed']
         : (w0.status === 'sent' || w0.sent_at) ? ['open', 'Dispatched'] : ['unk', 'Draft'];
    }
    var chip = st ? '<span class="crw-ist ' + st[0] + '">' + st[1] + '</span>' : '';
    var billedCell;
    if(r.bills.length) billedCell = money(billed, true);
    else if(woAmt){ twoOnly += woAmt; billedCell = '<span class="crw-mut" title="Work order amount, no bill yet">' + money(woAmt, true) + ' <small>WO</small></span>'; }
    else billedCell = '—';
    var p = projOf(r.pid);
    var name = (p && p.name) || projName(r.pid) || r.addr || '—';
    var nb = r.bills.length > 1 ? ' <span class="crw-mut">· ' + r.bills.length + ' bills</span>' : '';
    var dim = !r.bills.length && !live.length;
    var wos = woShow.map(function(w){ return w.wo_number || ''; }).filter(Boolean).join(', ');
    var sub = [r.date ? dstr(r.date) : '', wos].filter(Boolean).join(' · ');
    /* three columns, so Billed and Paid are on screen at phone width; the old seven-column table
       (min-width 540px) put every dollar figure past the right edge of a phone. */
    return '<tr data-job="' + esc(r.key) + '"' + (dim ? ' style="opacity:.55"' : '') + '>' +
      '<td><div data-c="name">' + esc(name) + nb + '</div>' +
        (sub ? '<div class="crw-mut" data-c="sub" style="font-size:11.5px;margin-top:2px">' + esc(sub) + '</div>' : '') + '</td>' +
      '<td data-c="status" style="white-space:nowrap">' + chip + '</td>' +
      '<td style="text-align:right"><div data-c="billed" style="font-weight:700;white-space:nowrap">' + billedCell + '</div>' +
        '<div class="crw-mut" data-c="paid" style="font-size:11.5px;margin-top:2px">Paid ' + (paid ? money(paid, true) : '—') + '</div></td>' +
    '</tr>';
  }).join('');
  var out = '<div class="crw-rtwrap"><table class="crw-rt" style="min-width:0">' +
    '<colgroup><col style="width:45%"><col style="width:25%"><col style="width:30%"></colgroup>' +
    '<thead><tr><th>Job</th><th>Status</th><th style="text-align:right">Billed / Paid</th></tr></thead>' +
    '<tbody>' + (rows || '<tr><td colspan="3" class="crw-mut">No jobs on record for this crew yet.</td></tr>') +
    '</tbody></table></div>';
  /* every check to this crew, and how much of it is tied to a bill or a work order */
  var all = 0, applied = 0;
  payments.forEach(function(p){
    if(p.crew_id !== c.id) return;
    var v = Number(p.amount); if(!isFinite(v)) return;
    all += v; applied += Math.min(linkedOf(p.id), v);
  });
  applied += twoPaid;
  var loose = Math.max(0, all - applied);
  var it = function(lbl, v, k){ return '<span class="crw-mut" style="margin-left:14px"' + (k ? ' data-jt="' + k + '"' : '') + '>' + lbl + ' <b>' + money(v, true) + '</b></span>'; };
  var line1 = '<span class="crw-mut" data-jt="n">' + jobs.length + (jobs.length === 1 ? ' job' : ' jobs') + '</span>' +
    it('Billed', tb, 'billed') + it('Paid', tp, 'paid') + it('Open', topen, 'open') +
    (tunk ? it('Not linked', tunk, 'unk') : '') + (twoOnly ? it('Work orders with no bill', twoOnly, 'wo') : '');
  var line2 = it('Paid to crew (every check)', all, 'all') +
    (loose > 0.005 ? it('Not tied to a job yet', loose, 'loose') +
      '<span class="crw-mut" style="margin-left:6px;font-size:11.5px">link them on the Payments tab</span>' : '');
  var row = function(h){ return '<div style="display:flex;justify-content:flex-end;align-items:baseline;flex-wrap:wrap;gap:2px;margin:6px 2px 2px">' + h + '</div>'; };
  out += row(line1) + row(line2);
  return out + callbacksHtml(c, jobs.length);
}
"""
ANCHOR = "/* 1296: this crew's callbacks, last 12 months, with the cause. */"
src = pl.sub(src, ANCHOR, NEW + ANCHOR)

# 2b. the Callbacks heading under the Jobs table was white on white in light mode (since 1296):
#     --crw-ink is declared nowhere, so its dark fallback painted in both themes. Same ink as .crw-h.
CBH = "#crewsView .crw-cbh{margin:18px 2px 8px;font:700 15px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;color:var(--crw-ink,#eceef0);}"
src = pl.sub(src, CBH, CBH + '\n:root[data-theme="rb-light"] #crewsView .crw-cbh{color:var(--crw-head,#161616);}   /* 1494 */')

# 3. build label + What's New ----------------------------------------------------------------
src = pl.sub(src, "v2026-11-27 build 1492", "v2026-11-28 build 1494")
src = pl.sub(src, "var CHANGELOG = [\n  { b: 1487,",
  "var CHANGELOG = [\n"
  "  { b: 1494, d:'2026-11-28', t:'A crew\\u2019s Jobs, Invoices and Payments add up', s:'Crews \\u203a Jobs now lists every job the crew billed, with what was billed and paid on each, using the same numbers as the Invoices tab. Underneath, Paid to crew is every check, and Not tied to a job yet is the money in checks still to link to a bill on the Payments tab.' },\n"
  "  { b: 1487,")

pl.write_atomic(OUT, src)
# patch_lib writes in text mode, which is CRLF on Windows; the repo's index.html is LF.
raw = open(OUT, 'rb').read()
if b'\r\n' in raw:
    open(OUT, 'wb').write(raw.replace(b'\r\n', b'\n'))
pl.assert_in(OUT, "function jobsFor(c){")
pl.assert_in(OUT, "Not tied to a job yet")
print('wrote', OUT)
