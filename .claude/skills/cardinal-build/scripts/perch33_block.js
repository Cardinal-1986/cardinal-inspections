/* perch 33: THE WINDOW CHECKLIST (deck page 8 "one card per window"; page 21 "Shoot each window. AI reads it."; Theo's
   rules, 8 Dec 2026). One card per window: a photo (the camera, stamped like every Perch shot, saved on the job with
   shot_key "win.<id>"), the floor, the room and a size. A size the AI reads from the photo (through /api/analyze, the
   Cardinal app's own photo AI: no new key, no new provider) is rough, and says "AI estimate, verify" until a measured
   size is typed; a measured size replaces it.
   The cards are kept on the job in checklist.perch_windows (the existing checklist column, merged onto a fresh copy).
   SEND TO ESTIMATE fills the Cardinal app's window measure sheet, checklist.win_measure (index.html build 1513), in that
   sheet's own shape (winBlank mirrors its wmsBlank): only windows the sheet does not have yet (matched by floor and
   room), or has with no size. A size the sheet already has is never changed unless the person picks Perch's on the
   confirm screen. An AI size is NEVER written into the sheet's size fields: it goes into that window's notes as
   "Perch AI estimate ... NOT measured", so the sheet still says the window needs a size and its printed copy says
   NOT MEASURED. Nothing can mistake it for a measurement. */
var WIN_FLOORS = [['1', '1st'], ['2', '2nd'], ['B', 'Basement']];
var WIN_FLOORN = { '1': '1st floor', '2': '2nd floor', 'B': 'Basement' };
var WIN_ROOMS = ['Kitchen', 'Living room', 'Bedroom', 'Bath'];
var WIN_FRACS = ['', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8'];   /* the sheet's own fractions */
var WIN_NOTE = 'Perch AI estimate';
var WIN_Q = 'This photo shows one window of a house. Estimate the rough opening of that window, width and height in inches, using things of known size in the photo (siding courses, bricks, doors, trim) for scale. Reply with JSON only, like {"w":36,"h":60}. If you cannot tell, reply {"w":null,"h":null}.';
var WIN = {}, WINT = {}, WINAI = {};   /* pid -> the cards on this phone; pid -> save timer; window id -> 'busy' or what went wrong */
function winOn(p){ if(!p) return false; var c = ck(p), t = c.trades;
  return (Array.isArray(t) && t.indexOf('Windows') !== -1) || !!(c.perch_windows && Array.isArray(c.perch_windows.list) && c.perch_windows.list.length) || !!(c.win_measure && typeof c.win_measure === 'object'); }
function winKey(pid){ return 'perch.win.' + pid; }
function winData(p){
  if(WIN[p.id]) return WIN[p.id];
  var d = null; try{ d = JSON.parse(localStorage.getItem(winKey(p.id)) || 'null'); }catch(e){}   /* not saved yet: this phone's copy */
  if(!d){ var c = ck(p).perch_windows; d = c && typeof c === 'object' ? JSON.parse(JSON.stringify(c)) : null; }
  if(!d || !Array.isArray(d.list)) d = { list: [] };
  return (WIN[p.id] = d);
}
function winId(){ return 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function winSz(v, f){ v = String(v == null ? '' : v).trim(); return v ? v + (f ? ' ' + f : '') : ''; }
function winMeasured(x){ return !!(x && x.m && winSz(x.m.w) && winSz(x.m.h)); }
function winSizeText(x){ return winMeasured(x) ? winSz(x.m.w, x.m.wf) + ' × ' + winSz(x.m.h, x.m.hf) + ' in.' : x && x.ai ? 'about ' + x.ai.w + ' × ' + x.ai.h + ' in.' : ''; }
function winSizeLine(x){ return winMeasured(x) ? '<b>Measured</b> ' + esc(winSizeText(x)) : x.ai ? '<b>AI estimate, verify</b> ' + esc(winSizeText(x)) : 'No size yet'; }
function winPhotos(id){ return shotAll().filter(function(r){ return r.shot_key === 'win.' + id; }); }
function winShotLabel(k){ var m = /^win\.(.+)$/.exec(k || ''), d = m && S.pid ? WIN[S.pid] : null; if(!d) return '';
  var i = d.list.map(function(x){ return x.id; }).indexOf(m[1]); return i < 0 ? '' : 'Window ' + (i + 1); }
function winCountText(p){ var n = winData(p).list.length; return n ? n + (n === 1 ? ' window' : ' windows') : 'Windows'; }

function winCardHtml(p, x, i){
  var id = esc(x.id), ph = winPhotos(x.id), cam = !noCam(), meas = winMeasured(x), m = x.m || {};
  var busy = WINAI[x.id] === 'busy', err = WINAI[x.id] && !busy ? WINAI[x.id] : '';
  var fr = function(k){ return '<select data-wm="' + k + '" aria-label="' + (k === 'wf' ? 'Width' : 'Height') + ', fraction of an inch">' + WIN_FRACS.map(function(f){ return '<option value="' + f + '"' + (f === (m[k] || '') ? ' selected' : '') + '>' + (f || '0') + '</option>'; }).join('') + '</select>'; };
  var chip = function(a, v, t, on){ return '<button type="button" class="chip" data-wact="' + a + '" data-v="' + esc(v) + '" aria-pressed="' + !!on + '">' + esc(t) + '</button>'; };
  return '<div class="wcard" data-wid="' + id + '"><div class="whead"><b>Window ' + (i + 1) + '</b><span class="wwhere">' + esc([WIN_FLOORN[x.floor], x.room].filter(Boolean).join(' · ')) + '</span>' +
      '<button type="button" class="wrm" data-wact="rm">' + (S.winRm === x.id ? 'Tap again to remove' : 'Remove') + '</button></div>' +
    '<div class="wphoto">' + (ph.length ? tile(ph[0]) : '') + '<button class="takeit" data-shot="win.' + id + '" aria-label="' + (cam ? 'Take' : 'Upload') + ' the photo of window ' + (i + 1) + '">' + (cam ? ICON.cam : ICON.img) + (ph.length ? (cam ? 'Retake' : 'Upload again') : (cam ? 'Take it' : 'Upload')) + '</button></div>' +
    '<p class="wl">Floor</p><div class="wchips" role="group" aria-label="Floor">' + WIN_FLOORS.map(function(f){ return chip('fl', f[0], f[1], x.floor === f[0]); }).join('') + '</div>' +
    '<p class="wl"><label for="wroom-' + id + '">Room</label></p><div class="wchips" role="group" aria-label="Room">' + WIN_ROOMS.map(function(r){ return chip('room', r, r, x.room === r); }).join('') + '</div>' +
    '<input type="text" class="wroom" id="wroom-' + id + '" data-wroom="1" value="' + esc(x.room || '') + '" placeholder="Front bedroom, left…" autocomplete="off">' +
    '<div class="wsize' + (meas ? ' meas' : x.ai ? ' est' : '') + '" id="wsz-' + id + '">' + winSizeLine(x) + '</div>' +
    (meas || !ph.length ? '' : '<button type="button" class="wai" data-wact="ai"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Reading the photo…' : x.ai ? 'Read the size again' : 'Read the rough size from the photo') + '</button>') +
    (err ? '<p class="werr" role="alert">' + esc(err) + '</p>' : '') +
    '<p class="wl">Measured, inches</p><div class="wmeas"><label>Width<span><input type="text" inputmode="numeric" pattern="[0-9]*" data-wm="w" value="' + esc(m.w || '') + '" autocomplete="off" aria-label="Measured width, inches">' + fr('wf') + '</span></label>' +
      '<label>Height<span><input type="text" inputmode="numeric" pattern="[0-9]*" data-wm="h" value="' + esc(m.h || '') + '" autocomplete="off" aria-label="Measured height, inches">' + fr('hf') + '</span></label></div></div>';
}
function winHubHtml(p){
  if(!winOn(p)) return '';
  var html = '<h2 class="cksec" id="winsec">Windows</h2>';
  if(p._q) return html + '<div class="empty">This job is still sending. Add its windows once it has.</div>';
  var d = winData(p), L = d.list, by = {}, wait = false;
  L.forEach(function(x){ by[x.floor] = (by[x.floor] || 0) + 1; });
  try{ wait = !!localStorage.getItem(winKey(p.id)); }catch(e){}
  html += '<div class="wsum"><b>' + esc(winCountText(p)) + '</b><span>' + esc(WIN_FLOORS.filter(function(f){ return by[f[0]]; }).map(function(f){ return WIN_FLOORN[f[0]] + ' ' + by[f[0]]; }).join(' · ') || 'One card per window') + '</span></div>';
  html += L.map(function(x, i){ return winCardHtml(p, x, i); }).join('');
  html += '<button type="button" class="wadd" data-wact="add">+ Add a window</button>' +
    '<button type="button" class="wsend" data-wact="send"' + (L.length ? '' : ' disabled') + '>Send to estimate</button>' +
    '<p class="cknote">AI sizes are rough, for the estimate. The installer measures exact after the contract.' + (wait ? ' <b>Saved on this phone; it sends when there is signal.</b>' : '') + '</p>';
  return html;
}
function winPaint(focusId){
  if(S.view !== 'gallery' && S.view !== 'profile') return;
  profilePaint();
  if(focusId){ var e = document.getElementById('wroom-' + focusId); if(e){ try{ e.closest('.wcard').scrollIntoView({ block: 'center' }); }catch(_s){} try{ e.focus({ preventScroll: true }); }catch(_f){} } }
}
function winQueue(p){
  var pid = p.id, d = WIN[pid]; if(!d) return;
  d.at = new Date().toISOString(); d.by = myEmail() || null;
  try{ localStorage.setItem(winKey(pid), JSON.stringify(d)); }catch(e){}
  clearTimeout(WINT[pid]); WINT[pid] = setTimeout(function(){ winSave(pid); }, 800);
}
async function winCk(pid){
  var r = await withTimeout(sb.from('projects').select('checklist').eq('id', pid).limit(1), 15000); if(r && r.error) throw r.error;
  if(!r || !Array.isArray(r.data) || !r.data.length) throw new Error('not found');
  var c = {}; try{ c = JSON.parse(r.data[0].checklist || '{}') || {}; }catch(e){ throw new Error('unreadable checklist'); }
  return c;
}
async function winWrite(p, c){
  var cl = JSON.stringify(c);
  var u = await withTimeout(sb.from('projects').update({ checklist: cl }).eq('id', p.id).select('id'), 15000); if(u && u.error) throw u.error;
  if(!u || !Array.isArray(u.data) || !u.data.length) throw new Error('not saved');   /* a change the row rules let through to nothing is not called saved */
  p.checklist = cl; if(typeof saveLast === 'function') try{ saveLast(); }catch(e){}
}
async function winSave(pid){
  clearTimeout(WINT[pid]); WINT[pid] = null;
  var p = S.clients.find(function(x){ return x.id === pid; }), d = WIN[pid];
  if(!p || !d || p._q || navigator.onLine === false) return false;
  try{
    var c = await winCk(pid); c.perch_windows = JSON.parse(JSON.stringify(d));
    await winWrite(p, c);
    if(!WINT[pid]) try{ localStorage.removeItem(winKey(pid)); }catch(e){}
    return true;
  }catch(e){ return false; }
}
window.addEventListener('online', function(){ Object.keys(WIN).forEach(function(pid){ try{ if(localStorage.getItem(winKey(pid))) winSave(pid); }catch(e){} }); });

/* the AI's rough opening, read from the window's own photo */
async function winRead(p, x){
  var ph = winPhotos(x.id)[0]; if(!ph) return;
  var say = function(t){ var e = new Error(t); e.wsay = 1; return e; };
  WINAI[x.id] = 'busy'; winPaint();
  try{
    if(navigator.onLine === false) throw say('Reading the size needs signal.');
    var f = await withTimeout(fetch(ph._src || ph.data), 30000), b = await scale(await f.blob(), 1280, 0.85);
    var b64 = await new Promise(function(res, rej){ var fr = new FileReader(); fr.onload = function(){ res(String(fr.result).split(',')[1] || ''); }; fr.onerror = function(){ rej(new Error('read')); }; fr.readAsDataURL(b); });
    var tok = await askToken(); if(!tok) throw say('Sign in again to read the size.');
    var r = await withTimeout(fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ image: b64, mime: 'image/jpeg', label: 'window', question: WIN_Q }) }), 45000);
    var j = null; try{ j = await r.json(); }catch(e0){}
    if(!r.ok) throw new Error('status ' + r.status);
    var mm = /\{[^{}]*\}/.exec(String((j && j.text) || '')), o = null; try{ o = mm ? JSON.parse(mm[0]) : null; }catch(e1){}
    var w = o && o.w != null ? Math.round(+o.w) : NaN, h = o && o.h != null ? Math.round(+o.h) : NaN;
    if(!(w >= 8 && w <= 240 && h >= 8 && h <= 240)) throw say('The AI couldn’t tell the size from this photo. Measure it, or take the photo straight on.');
    x.ai = { w: w, h: h, at: new Date().toISOString() }; delete WINAI[x.id]; winQueue(p);
  }catch(e){ WINAI[x.id] = e && e.wsay ? e.message : 'Couldn’t read the size. Try again.'; }
  winPaint();
}

/* SEND TO ESTIMATE: the plan (pure, so the gate checks it against the sheet's own reader), the confirm screen, the write */
function winNorm(s){ return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
function winBlank(){ return { floor: '1', room: '', side: '', now: '', going: '', same: false, material: '', color_in: '', color_out: '', w: '', wf: '', h: '', hf: '', glass: [], grids: '', notes: '' }; }   /* = wmsBlank, index.html 1513 */
function winHas(w){ return !!(w && winSz(w.w) && winSz(w.h)); }
function winCrmText(w){ return winSz(w.w, w.wf) + ' × ' + winSz(w.h, w.hf) + ' in.'; }
function winAiNote(x){ return WIN_NOTE + ': rough opening about ' + x.ai.w + ' × ' + x.ai.h + ' in. NOT measured, verify before ordering.'; }
function winNoteSet(notes, line){ var rest = String(notes || '').split('\n').filter(function(l){ return l.indexOf(WIN_NOTE) !== 0; }); if(line) rest.unshift(line); return rest.join('\n').trim(); }
function winPlan(list, wm){
  var crm = wm && typeof wm === 'object' && Array.isArray(wm.windows) ? wm.windows : [], used = {}, rows = [], skip = 0;
  list.forEach(function(x, n){
    if(!winNorm(x.room)){ skip++; return; }
    var at = -1;
    crm.some(function(w, i){ var fl = w && /^(1|2|B)$/.test(w.floor) ? w.floor : '1';
      if(!used[i] && w && fl === x.floor && winNorm(w.room) === winNorm(x.room)){ at = i; return true; } return false; });
    var meas = winMeasured(x), kind, w = at < 0 ? null : crm[at];
    if(at < 0) kind = 'new';
    else { used[at] = 1;
      if(!winHas(w)) kind = meas ? 'fill' : x.ai ? 'note' : 'none';
      else if(!meas || (winSz(w.w, w.wf) === winSz(x.m.w, x.m.wf) && winSz(w.h, w.hf) === winSz(x.m.h, x.m.hf))) kind = 'have';
      else kind = 'conflict'; }
    rows.push({ id: x.id, no: n + 1, room: String(x.room).trim(), kind: kind, at: at, est: !meas && !!x.ai, crm: winHas(w) ? winCrmText(w) : '', perch: winSizeText(x) });
  });
  var k = function(a){ return rows.filter(function(r){ return a.indexOf(r.kind) !== -1; }).length; };
  return { rows: rows, skip: skip, n: rows.length, x: k(['new']), y: k(['have', 'conflict']) };
}
function winApply(list, wm, plan, picks){
  var d0 = new Date(), today = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);
  var out = wm && typeof wm === 'object' ? JSON.parse(JSON.stringify(wm)) : { brand: '', job: '', rep: '', date: today, notes: '', windows: [] };   /* = wmsFresh */
  if(!Array.isArray(out.windows)) out.windows = [];
  var by = {}; list.forEach(function(x){ by[x.id] = x; });
  var setM = function(w, x){ w.w = String(x.m.w).replace(/[^0-9]/g, ''); w.wf = x.m.wf || ''; w.h = String(x.m.h).replace(/[^0-9]/g, ''); w.hf = x.m.hf || ''; w.notes = winNoteSet(w.notes, ''); };
  plan.rows.forEach(function(r){ var x = by[r.id]; if(!x) return;
    if(r.kind === 'new'){ var b = winBlank(); b.floor = x.floor; b.room = r.room; if(winMeasured(x)) setM(b, x); else if(x.ai) b.notes = winAiNote(x); out.windows.push(b); }
    else if(r.kind === 'fill') setM(out.windows[r.at], x);
    else if(r.kind === 'note') out.windows[r.at].notes = winNoteSet(out.windows[r.at].notes, winAiNote(x));
    else if(r.kind === 'conflict' && picks && picks[r.id] === 'perch') setM(out.windows[r.at], x);
  });
  out.updated_at = new Date().toISOString(); out.updated_by = myEmail() || null;
  return out;
}
async function winSendOpen(p){
  if(p._q) return toast('This job is still sending. Try again once it has.');
  if(navigator.onLine === false) return toast('Sending to the estimate needs signal.');
  var c; try{ c = await winCk(p.id); }catch(e){ return toast('Couldn’t reach the Cardinal app. Try again.'); }
  S.winSend = { pid: p.id, plan: winPlan(winData(p).list, c.win_measure), picks: {}, note: '', busy: false };
  winSendDraw(p);
}
function winSendDraw(p){
  var W = S.winSend, P = W.plan; closeOver(); scrim();
  var el = document.createElement('section'); el.className = 'pick wsheet'; el.id = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Send to estimate');
  var cf = P.rows.filter(function(r){ return r.kind === 'conflict'; }), todo = cf.filter(function(r){ return !W.picks[r.id]; }).length;
  var fill = P.rows.filter(function(r){ return r.kind === 'fill'; }).length, est = P.rows.filter(function(r){ return r.est && (r.kind === 'new' || r.kind === 'note'); }).length;
  var li = [];
  if(fill) li.push(fill + (fill === 1 ? ' measured size fills a window' : ' measured sizes fill windows') + ' the Cardinal app has with no size.');
  if(est) li.push(est + (est === 1 ? ' AI estimate goes' : ' AI estimates go') + ' in as a note marked NOT measured. The size stays blank until someone measures.');
  if(P.y) li.push('Sizes already in the Cardinal app stay as they are' + (cf.length ? ', unless you pick Perch’s below.' : '.'));
  if(P.skip) li.push(P.skip + (P.skip === 1 ? ' window has' : ' windows have') + ' no room yet and ' + (P.skip === 1 ? 'is' : 'are') + ' not sent.');
  el.innerHTML = '<h3>Send to estimate</h3><p class="wline" id="wsendLine">' + P.n + (P.n === 1 ? ' window' : ' windows') + ' → ' + esc(street(p) || p.name || 'this job') + ', ' + P.x + ' new, ' + P.y + ' already measured</p>' +
    (W.note ? '<p class="werr" role="alert">' + esc(W.note) + '</p>' : '') +
    (li.length ? '<ul class="wfacts">' + li.map(function(t){ return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
    cf.map(function(r){ var k = W.picks[r.id];
      return '<div class="wcf" data-wcf="' + esc(r.id) + '"><p><b>Window ' + r.no + ' · ' + esc(r.room) + '</b><br>CRM says ' + esc(r.crm) + ', Perch says ' + esc(r.perch) + '</p><div class="wchips">' +
        '<button type="button" class="chip" data-wpick="crm" data-wid="' + esc(r.id) + '" aria-pressed="' + (k === 'crm') + '">Keep CRM ' + esc(r.crm) + '</button>' +
        '<button type="button" class="chip" data-wpick="perch" data-wid="' + esc(r.id) + '" aria-pressed="' + (k === 'perch') + '">Use Perch ' + esc(r.perch) + '</button></div></div>'; }).join('') +
    '<button class="big solid" id="wsendGo"' + (todo || !P.n || W.busy ? ' disabled' : '') + '>' + (W.busy ? 'Sending…' : todo ? 'Pick ' + todo + (todo === 1 ? ' size' : ' sizes') + ' first' : 'Send') + '</button>' +
    '<button class="big" id="wsendNo">Cancel</button>';
  document.body.appendChild(el);
  el.onclick = function(e){ var b = e.target.closest ? e.target.closest('[data-wpick],#wsendGo,#wsendNo') : null; if(!b || W.busy) return;
    if(b.id === 'wsendNo'){ S.winSend = null; return closeOver(); }
    if(b.id === 'wsendGo') return winSendGo(p);
    W.picks[b.dataset.wid] = b.dataset.wpick; winSendDraw(p); };
  var g = document.getElementById('wsendGo'); try{ (g.disabled ? el.querySelector('button') : g).focus(); }catch(e){}
}
async function winSendGo(p){
  var W = S.winSend; if(!W || W.busy) return;
  W.busy = true; W.note = ''; winSendDraw(p);
  try{
    if(navigator.onLine === false) throw new Error('offline');
    clearTimeout(WINT[p.id]); WINT[p.id] = null;
    var c = await winCk(p.id), d = winData(p), plan = winPlan(d.list, c.win_measure);
    if(JSON.stringify(plan) !== JSON.stringify(W.plan)){   /* the sheet changed while this was open: show it again, write nothing */
      W.plan = plan; W.busy = false; W.note = 'The Cardinal app’s sheet changed while this was open. Check the numbers again.'; return winSendDraw(p); }
    c.win_measure = winApply(d.list, c.win_measure, plan, W.picks);
    d.sent_at = new Date().toISOString(); d.sent_by = myEmail() || null;
    c.perch_windows = JSON.parse(JSON.stringify(d));
    await winWrite(p, c);
    try{ localStorage.removeItem(winKey(p.id)); }catch(e){}
    S.winSend = null; closeOver(); toast('Sent to the estimate: ' + plan.n + (plan.n === 1 ? ' window.' : ' windows.')); winPaint();
  }catch(e){
    W.busy = false; W.note = 'Not sent' + (navigator.onLine === false ? ': no signal' : '') + '. Nothing was changed. Try again.'; winSendDraw(p);
  }
}
app.addEventListener('click', function(e){
  var t = e.target.closest ? e.target.closest('[data-wact]') : null; if(!t || t.disabled) return;
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p || p._q) return;
  var d = winData(p), a = t.dataset.wact, card = t.closest('[data-wid]'), i = -1;
  if(card) d.list.some(function(w, n){ if(w.id === card.dataset.wid){ i = n; return true; } return false; });
  var x = i < 0 ? null : d.list[i];
  if(a === 'send') return winSendOpen(p);
  if(a === 'add'){ var last = d.list[d.list.length - 1], nx = { id: winId(), floor: last ? last.floor : '1', room: '', ai: null, m: null };
    d.list.push(nx); S.winRm = null; winQueue(p); return winPaint(nx.id); }
  if(!x) return;
  if(a === 'ai') return winRead(p, x);
  if(a === 'rm'){ if(S.winRm !== x.id){ S.winRm = x.id; return winPaint(); } d.list.splice(i, 1); S.winRm = null; winQueue(p); return winPaint(); }
  if(a === 'fl') x.floor = t.dataset.v;
  if(a === 'room') x.room = x.room === t.dataset.v ? '' : t.dataset.v;
  S.winRm = null; winQueue(p); winPaint();
});
app.addEventListener('input', function(e){
  var t = e.target; if(!t || !t.closest || !(t.hasAttribute('data-wroom') || t.hasAttribute('data-wm'))) return;
  var p = S.clients.find(function(x){ return x.id === S.pid; }), card = t.closest('[data-wid]'); if(!p || !card) return;
  var x = winData(p).list.filter(function(w){ return w.id === card.dataset.wid; })[0]; if(!x) return;
  if(t.hasAttribute('data-wroom')) x.room = t.value;
  else {
    var k = t.dataset.wm; x.m = x.m || { w: '', wf: '', h: '', hf: '' };
    x.m[k] = k === 'w' || k === 'h' ? t.value.replace(/[^0-9]/g, '') : t.value;
    if(t.value !== x.m[k]) t.value = x.m[k];
    if(!x.m.w && !x.m.h && !x.m.wf && !x.m.hf) x.m = null;
    var sz = document.getElementById('wsz-' + x.id); if(sz){ sz.className = 'wsize' + (winMeasured(x) ? ' meas' : x.ai ? ' est' : ''); sz.innerHTML = winSizeLine(x); }
  }
  winQueue(p);
});
