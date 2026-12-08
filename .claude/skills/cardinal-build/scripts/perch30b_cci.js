/* ---- perch 30b (Theo, 8 Dec: "Put it into PERCH" + "if the jobs were completed, invoices and crew labor"): who the
   CompanyCam job was for, their phone and email, when it was completed, its invoices and its crew labor, matched from the
   CRM, JobNimbus, AccuLynx and Invoice2go. Theo and Joan only: the two tables answer only them (is_admin), and Perch
   does not even ask for anyone else. Each figure says where it came from; nothing is worked out here ---- */
var CCI = {}, CCIQ = {};
function cciClean(t){ return String(t == null ? '' : t).replace(/[ \t]{2,}/g, ' ').trim(); }
function cciMoney(t){ return String(t).replace(/(^|[^\d.#])(\d{2,7})\.(\d{2})\b/g, function(m, a, b, c){ return a + '$' + Number(b).toLocaleString('en-US') + '.' + c; }); }
function cciMonth(s){ var m = /^(\d{4})-(\d{2})/.exec(String(s || '')); if(!m) return ''; var d = new Date(+m[1], +m[2] - 1, 1); return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }); }
function cciTel(p){ var d = String(p || '').replace(/\D/g, ''); if(d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? '+1' + d : ''; }
function cciParts(t){ return String(t || '').split('|').map(cciClean).filter(Boolean); }
async function cciLoad(ids){
  if(!isAdmin2() || !sb) return;
  ids = (ids || []).map(String).filter(function(id){ return id && !(id in CCI) && !CCIQ[id]; });
  if(!ids.length) return;
  ids.forEach(function(id){ CCIQ[id] = 1; });
  try{
    var r = await Promise.all([
      withTimeout(sb.from('cc_job_contacts').select('cc_project_id,name,phones,email,source,grade').in('cc_project_id', ids), 15000),
      withTimeout(sb.from('cc_job_records').select('cc_project_id,completed,completed_date,completed_evidence,invoices,crew_labor').in('cc_project_id', ids), 15000)]);
    if(!r[0] || r[0].error || !r[1] || r[1].error) throw new Error('cci');
    ids.forEach(function(id){ CCI[id] = { c: null, r: null }; });
    (r[0].data || []).forEach(function(x){ var e = CCI[String(x.cc_project_id)]; if(e) e.c = x; });
    (r[1].data || []).forEach(function(x){ var e = CCI[String(x.cc_project_id)]; if(e) e.r = x; });
  }catch(e){ /* nothing shown; the next time the job or the list is opened asks again */ }
  ids.forEach(function(id){ delete CCIQ[id]; });
  if(S.view === 'ccjobs') ccListPaint();
  else if(S.view === 'ccjob' && S.ccj){ var el = document.getElementById('ccinfo'); if(el) el.outerHTML = cciHtml(S.ccj.id); }
}
function cciRowLine(x){
  if(!isAdmin2()) return '';
  var e = CCI[String(x.id)]; if(!e) return '';
  var c = e.c || {}, r = e.r || {}, bits = [];
  if(c.name && cciClean(c.name) !== cciClean(x.name)) bits.push(cciClean(c.name));
  if(c.phones && c.phones[0]) bits.push(String(c.phones[0]));
  if(r.completed) bits.push('Completed' + (cciMonth(r.completed_date) ? ' ' + cciMonth(r.completed_date) : ''));
  return bits.length ? '<small class="ccsub2">' + esc(bits.join(' · ')) + '</small>' : '';
}
function cciHtml(id){
  if(!isAdmin2()) return '';
  var e = CCI[String(id)];
  if(!e || (!e.c && !e.r)) return '<div id="ccinfo"></div>';
  var c = e.c || {}, r = e.r || {}, rows = [];
  if(c.name || (c.phones && c.phones.length) || c.email){
    var ph = (c.phones || []).filter(Boolean).map(function(p){ var t = cciTel(p); return t ? '<a href="tel:' + t + '">' + esc(p) + '</a>' : esc(p); }).join(' · ');
    rows.push('<div class="ccirow"><b>Customer</b>' + (c.name ? esc(cciClean(c.name)) : '') + (ph ? '<br>' + ph : '') +
      (c.email ? '<br><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '') +
      (c.source ? '<small>Matched by address from ' + esc(cciClean(c.source)) + '</small>' : '') + '</div>');
  }
  if(r.completed) rows.push('<div class="ccirow"><b>Completed</b>' + esc(cciMonth(r.completed_date) || 'Yes') +
    (r.completed_evidence ? '<small>' + esc(cciClean(r.completed_evidence)) + '</small>' : '') + '</div>');
  var inv = cciParts(r.invoices), crew = cciParts(r.crew_labor);
  if(inv.length) rows.push('<div class="ccirow"><b>Invoices</b>' + inv.map(function(t){ return esc(cciMoney(t)); }).join('<br>') +
    (/acculynx/i.test(r.invoices) ? '<small>AccuLynx figures are from the October export, not today.</small>' : '') + '</div>');
  if(crew.length) rows.push('<div class="ccirow"><b>Crew labor</b>' + crew.map(function(t){ return esc(cciMoney(t)); }).join('<br>') + '</div>');
  return '<div id="ccinfo"><section class="card cci" aria-label="Job records"><h2>Job records</h2><p class="ccwho">Only Theo and Joan see this.</p>' + rows.join('') + '</section></div>';
}
