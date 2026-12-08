/* perch 32: CHECKLISTS (deck page 2: "Checklists 2 of 3 done", a big bar, yellow until done; "1 shot missing" opens the
   checklist on that shot with a Take it button). A job's checklists are what is already there, never a copy:
     - one shot list per trade (SHOTS, from Scheduled on), done when every shot has a photo or a "Can't take" note;
     - the Cardinal app's own inspection checklists, read from the job's checklist column as the app saves them (the
       Roofing Inspection Checklist's fields at the top level, the General one under .general), shown and linked to the
       job's Checklists tab in the Cardinal app, never edited here. Saved there means done.
   The window measure sheet (checklist.win_measure) is shown as a link only; the window checklist is a later build. */
function ckLists(p){
  var out = [], c = p ? ck(p) : {};
  if(p && shotsOn(p)){ var have = shotHave(p), ex = cantOf(p), by = {};
    shotsFor(p).forEach(function(x){ var b = by[x.trade];
      if(!b){ b = by[x.trade] = { kind: 'shots', trade: x.trade, label: x.trade + ' shot list', n: 0, got: 0, miss: [] }; out.push(b); }
      b.n++; if(have[x.key] || ex[x.key] != null) b.got++; else b.miss.push(x); });
    out.forEach(function(b){ b.done = b.got === b.n; }); }
  if(c.structure) out.push({ kind: 'crm', key: 'roof', label: 'Roofing inspection checklist', done: true, at: c.completed_at || '' });
  if(c.general && c.general.roof) out.push({ kind: 'crm', key: 'general', label: 'General inspection checklist', done: true, at: c.general.completed_at || '' });
  return out;
}
function ckCount(p){ var L = ckLists(p), miss = []; L.forEach(function(l){ if(l.miss) miss = miss.concat(l.miss); });
  return { m: L.length, n: L.filter(function(l){ return l.done; }).length, miss: miss }; }
function ckBar(p){
  var c = ckCount(p); if(!c.m) return ''; var done = c.n === c.m;
  return '<button class="card clbar ckbar' + (done ? ' done' : '') + '" data-go="checks" aria-label="Checklists, ' + c.n + ' of ' + c.m + ' done">' + ICON.list + 'Checklists<span class="pill' + (done ? ' all' : '') + '">' + c.n + ' of ' + c.m + ' done</span>' + ICON.chev + '</button>';
}
function missHtml(p){
  var m = ckCount(p).miss; if(!m.length) return '';
  return '<button type="button" class="smiss" data-ckshot="' + esc(m[0].key) + '">' + m.length + (m.length === 1 ? ' shot missing' : ' shots missing') + ICON.chev + '</button>';
}
function crmJobUrl(p){ return crmBase() + '#p/' + encodeURIComponent(p.id) + '/checklists'; }
function ckHubHtml(p){
  var L = ckLists(p), n = L.filter(function(l){ return l.done; }).length, miss = 0, c = ck(p), html = '';
  L.forEach(function(l){ if(l.miss) miss += l.miss.length; });
  html += '<div class="cksum' + (L.length && n === L.length ? ' done' : '') + '"><b>' + (L.length ? n + ' of ' + L.length + ' done' : 'No checklists yet') + '</b><span>' + (miss ? miss + (miss === 1 ? ' shot missing' : ' shots missing') : L.length && n === L.length ? 'All done' : '') + '</span></div>';
  html += '<h2 class="cksec">Shot lists</h2>' + byShotHtml(p, true);
  html += '<h2 class="cksec">From the Cardinal app</h2>';
  var crm = L.filter(function(l){ return l.kind === 'crm'; }), url = p._q ? '' : crmJobUrl(p);
  var link = function(inner, cls){ return url ? '<a class="lrow ckcrm' + (cls || '') + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + inner + ICON.chev + '</a>' : '<div class="lrow ckcrm' + (cls || '') + '">' + inner + '</div>'; };
  crm.forEach(function(l){ html += link(tickHtml(true) + '<span class="stx">' + esc(l.label) + '<small>' + esc(l.at ? 'Done ' + agoDay(l.at) : 'Done') + '</small></span>'); });
  var wm = c.win_measure, wn = wm && typeof wm === 'object' && Array.isArray(wm.windows) ? wm.windows.length : 0;
  if(wn) html += link('<span class="stx">Window measure sheet<small>' + wn + (wn === 1 ? ' window' : ' windows') + '</small></span>');
  if(!crm.length) html += '<div class="empty">No inspection checklist saved for this job yet.</div>';
  if(url) html += link('<span class="stx">Open this job’s checklists in the Cardinal app</span>');
  return html;
}
/* the shot "N shots missing" pointed at: in view once, marked while the page is open */
function ckFocusSoon(){
  if(!S.ckFocus || S.ckScrolled === S.ckFocus) return;
  var el = document.querySelector('#gal .srow[data-skey="' + String(S.ckFocus).replace(/["\\]/g, '') + '"]'); if(!el) return;
  S.ckScrolled = S.ckFocus;
  try{ el.scrollIntoView({ block: 'center' }); }catch(e){}
  var b = el.querySelector('.takeit'); if(b) try{ b.focus({ preventScroll: true }); }catch(e){}
}
/* the menu's and Home's Checklists: every job the signed-in person can see that has a checklist, the ones not done
   first (most shots missing on top); the done ones behind a button */
function renderCkAll(){
  S.view = 'checklists';
  var rows = S.clients.map(function(p){ return { p: p, c: ckCount(p) }; }).filter(function(r){ return r.c.m; });
  var open = rows.filter(function(r){ return r.c.n < r.c.m; }).sort(function(a, b){ return (b.c.miss.length - a.c.miss.length) || (lastOfP(a.p) < lastOfP(b.p) ? 1 : -1); });
  var done = rows.filter(function(r){ return r.c.n === r.c.m; });
  var item = function(r){ var p = r.p, mi = r.c.miss.length, all = r.c.n === r.c.m;
    return '<button type="button" class="lrow ckrow" data-ckpid="' + esc(p.id) + '"><span class="stx"><b>' + esc(titleOf(p)) + '</b><small>' + esc([street(p), mi ? mi + (mi === 1 ? ' shot missing' : ' shots missing') : ''].filter(Boolean).join(' · ')) + '</small></span><span class="pill' + (all ? ' all' : '') + '">' + r.c.n + ' of ' + r.c.m + ' done</span>' + ICON.chev + '</button>'; };
  var body = !S.clients.length ? '<div class="empty">No clients yet.</div>' :
    (open.length ? open.map(item).join('') : '<div class="empty">Every checklist is done.</div>') +
    (done.length ? '<button type="button" class="more" id="ckDone" aria-expanded="' + !!S.ckAllDone + '">' + (S.ckAllDone ? 'Hide' : 'Show') + ' ' + done.length + ' done</button>' + (S.ckAllDone ? done.map(item).join('') : '') : '');
  app.innerHTML = '<main class="wrap" id="cklist"><div class="top"><h1>Checklists</h1></div>' +
    '<p class="cknote">Shot lists start when a job is scheduled. Inspection checklists come from the Cardinal app.</p>' + body + '</main>' + tabbar();
}
