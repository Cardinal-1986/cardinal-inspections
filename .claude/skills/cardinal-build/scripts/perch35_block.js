/* perch 33/35: THE WINDOW CHECKLIST (deck page 8 "one card per window"; page 21 "Shoot each window. AI reads it."; Theo's
   rules, 8 Dec 2026; perch 35 = card design "A+C" and the gaps closed).
   ONE LINE PER WINDOW (a 56px photo, the room, the floor, a size pill: green measured, amber "verify" when only the AI
   has read it, grey none). A tap opens it in place (one open at a time, blue outline): floor, room, the size (W and H
   boxes with the AI's guess as grey placeholders, typed over with the measured size), WHAT'S THERE (type, colour,
   grids, glass, tempered: the AI prefills what it can, each marked "AI guess" until touched), GOING IN (set once for
   the job, any window can differ), Back / Next window, Retake photo, Remove.
   The photo is a normal Perch shot (camera, stamped) on shot_key "win.<id>". The AI is /api/analyze, the Cardinal
   app's own photo AI: no new key, no new provider.
   Kept on the job in checklist.perch_windows. SEND TO ESTIMATE fills the Cardinal app's window measure sheet,
   checklist.win_measure (index.html build 1513), in that sheet's own shape (winBlank = its wmsBlank): only windows the
   sheet does not have yet (matched by floor and room), and on a window it has only the fields it left blank. A size
   it already has is never changed unless the person picks Perch's on the confirm screen. An AI size is NEVER written
   into the size fields: it goes into notes as "Perch AI estimate ... NOT measured" (the sheet's reader drops keys it
   does not know, so a flag key would not survive a save there). What has no key on the sheet (the colour and grids
   there now, the AI's unchecked guesses, a 3rd floor) goes into the room or the notes, so nothing is dropped.
   3RD FLOOR: the sheet knows 1, 2 and B only (wmsRead turns anything else into '1', and order() lists only those
   three), so a 3rd-floor window is written as floor '2' with the room "3rd floor · <room>". */
var WIN_FLOORS = [['1', '1st'], ['2', '2nd'], ['3', '3rd'], ['B', 'Basement']];
var WIN_FLOORN = { '1': '1st floor', '2': '2nd floor', '3': '3rd floor', 'B': 'Basement' };
var WIN_ROOMS = ['Kitchen', 'Living room', 'Dining room', 'Bedroom', 'Bath', 'Hall', 'Basement'];
var WIN_FRACS = ['', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8'];   /* the sheet's own fractions */
var WIN_UFRAC = { '1/8': '⅛', '1/4': '¼', '3/8': '⅜', '1/2': '½', '5/8': '⅝', '3/4': '¾', '7/8': '⅞' };
var WIN_TYPES = ['Double-hung', 'Single-hung', 'Casement', 'Awning', 'Slider (2-lite)', 'Slider (3-lite)', 'Picture', 'Bay', 'Bow', 'Hopper', 'Garden', 'Shape', 'Other'];   /* = the sheet's TYPES */
var WIN_BRANDS = ['Wincore', 'ProVia', 'Andersen'];
var WIN_MATS = ['Vinyl', 'Wood', 'Fibrex'];   /* = the sheet's MATS */
var WIN_GRIDS = ['None', 'Colonial', 'Prairie'];
var WIN_NOTE = 'Perch AI estimate';
var WIN_Q = 'This photo shows one window of a house. Reply with JSON only, no other words: {"w":36,"h":60,"type":"Double-hung","color":"white","grids":false,"glass":"clear"}. ' +
  'w and h: the rough opening of that window in inches, judged from things of known size in the photo (siding courses, bricks, doors, trim). ' +
  'type: one of ' + WIN_TYPES.join(', ') + '. color: the frame colour in one or two words. grids: true if the glass is divided by grids, else false. glass: "clear" or "obscure". ' +
  'Use null for anything you cannot tell.';
var WIN = {}, WINT = {}, WINAI = {};   /* pid -> the cards on this phone; pid -> save timer; window id -> 'busy' or what went wrong */
function winOn(p){ if(!p) return false; var c = ck(p), t = c.trades;
  return (Array.isArray(t) && t.indexOf('Windows') !== -1) || !!(c.perch_windows && Array.isArray(c.perch_windows.list) && c.perch_windows.list.length) || !!(c.win_measure && typeof c.win_measure === 'object'); }
function winKey(pid){ return 'perch.win.' + pid; }
function winData(p){ return WIN[p.id] || (WIN[p.id] = winRaw(p)); }
function winRaw(p){   /* read only: the all-jobs count reads it without holding a copy */
  var d = null; try{ d = JSON.parse(localStorage.getItem(winKey(p.id)) || 'null'); }catch(e){}   /* not saved yet: this phone's copy */
  if(!d){ var c = ck(p).perch_windows; d = c && typeof c === 'object' ? JSON.parse(JSON.stringify(c)) : null; }
  if(!d || !Array.isArray(d.list)) d = { list: [] };
  if(!d.go || typeof d.go !== 'object') d.go = {};
  d.list.forEach(function(x){ if(!x.guess || typeof x.guess !== 'object') x.guess = {}; });
  return d;
}
function winId(){ return 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function winSz(v, f){ v = String(v == null ? '' : v).trim(); return v ? v + (f ? ' ' + f : '') : ''; }
function winMeasured(x){ return !!(x && x.m && winSz(x.m.w) && winSz(x.m.h)); }
function winSizeText(x){ return winMeasured(x) ? winSz(x.m.w, x.m.wf) + ' × ' + winSz(x.m.h, x.m.hf) + ' in.' : x && x.ai && x.ai.w ? 'about ' + x.ai.w + ' × ' + x.ai.h + ' in.' : ''; }
function winU(v, f){ return String(v) + (WIN_UFRAC[f] || ''); }
function winPill(x){ return winMeasured(x) ? '<span class="wpill meas">✓ ' + esc(winU(x.m.w, x.m.wf) + ' × ' + winU(x.m.h, x.m.hf)) + '</span>'
  : x.ai && x.ai.w ? '<span class="wpill est">≈ ' + esc(x.ai.w + ' × ' + x.ai.h) + ' · verify</span>' : '<span class="wpill none">No size yet</span>'; }
function winHasPhoto(p, x){ return !!shotHave(p)['win.' + x.id] || (S.pid === p.id && winPhotos(x.id).length > 0); }
function winPhotos(id){ return S.pid ? shotAll().filter(function(r){ return r.shot_key === 'win.' + id; }) : []; }
function winDone(p, x){ return !!(winHasPhoto(p, x) && String(x.room || '').trim() && winMeasured(x)); }
function winMissing(x){ return !String(x.room || '').trim() || (!winMeasured(x) && !(x.ai && x.ai.w)); }
function winShotLabel(k){ var m = /^win\.(.+)$/.exec(k || ''), d = m && S.pid ? WIN[S.pid] : null; if(!d) return '';
  var i = d.list.map(function(x){ return x.id; }).indexOf(m[1]); return i < 0 ? '' : 'Window ' + (i + 1); }
function winCountText(p){ var n = winData(p).list.length; return n ? n + (n === 1 ? ' window' : ' windows') : 'Windows'; }
function winGo(d, x, k){ return x.go && x.go[k] != null ? x.go[k] : (d.go[k] || ''); }
/* the checklist on the hub's count (ckLists): counted once it has a window, or when it is the job's only checklist */
function winList(p, out){
  if(!winOn(p) || p._q) return null; var L = (WIN[p.id] || winRaw(p)).list; if(!L.length && out.length) return null;
  var got = L.filter(function(x){ return winDone(p, x); }).length;
  return { kind: 'win', label: 'Window checklist', n: L.length, got: got, done: L.length > 0 && got === L.length };
}

function winSel(attr, list, val, blank, label){
  return '<select ' + attr + ' aria-label="' + esc(label) + '">' + (blank != null ? '<option value="">' + esc(blank) + '</option>' : '') +
    list.map(function(v){ return '<option value="' + esc(v) + '"' + (v === val ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select>';
}
function winSeg(a, list, val, label){ return '<div class="wseg" role="group" aria-label="' + esc(label) + '">' + list.map(function(f){ var v = Array.isArray(f) ? f[0] : f, t = Array.isArray(f) ? f[1] : f;
  return '<button type="button" data-wact="' + a + '" data-v="' + esc(v) + '" aria-pressed="' + (v === val) + '">' + esc(t) + '</button>'; }).join('') + '</div>'; }
function winGuess(x, k){ return x.guess && x.guess[k] ? ' <em class="wguess">AI guess</em>' : ''; }
function winRowHtml(p, x, i){
  var ph = winPhotos(x.id), open = S.winOpen === x.id;
  return '<button type="button" class="wrow" data-wact="open" aria-expanded="' + open + '" aria-label="Window ' + (i + 1) + ', ' + esc(x.room || 'room not set') + '">' +
    '<span class="wthumb">' + (ph.length ? '<img src="' + esc(ph[0]._thumb || ph[0]._src) + '" data-full="' + esc(ph[0]._src) + '" onerror="if(this.dataset.full&&this.src!==this.dataset.full){this.src=this.dataset.full}" alt="" loading="lazy">' : ICON.cam) + '</span>' +
    '<span class="wtx"><b>' + esc(x.room || 'Window ' + (i + 1)) + '</b><small>' + esc(WIN_FLOORN[x.floor] || '') + '</small></span>' + winPill(x) + '</button>';
}
function winCardHtml(p, d, x, i){
  var id = esc(x.id), open = S.winOpen === x.id;
  if(!open) return '<div class="wcard" data-wid="' + id + '">' + winRowHtml(p, x, i) + '</div>';
  var ph = winPhotos(x.id), cam = !noCam(), meas = winMeasured(x), m = x.m || {}, ai = x.ai || {};
  var busy = WINAI[x.id] === 'busy', err = WINAI[x.id] && !busy ? WINAI[x.id] : '';
  var fr = function(k){ return winSel('data-wm="' + k + '"', WIN_FRACS.slice(1), m[k] || '', '0', (k === 'wf' ? 'Width' : 'Height') + ', fraction of an inch'); };
  var tk = function(v){ return '<button type="button" class="chip" data-wact="room" data-v="' + esc(v) + '" aria-pressed="' + (x.room === v) + '">' + esc(v) + '</button>'; };
  var over = x.go && Object.keys(x.go).length;
  var html = '<div class="wcard open" data-wid="' + id + '">' + winRowHtml(p, x, i) + '<div class="wbody">' +
    (ph.length ? '' : '<button class="takeit wtake" data-shot="win.' + id + '">' + (cam ? ICON.cam + 'Take the photo' : ICON.img + 'Upload the photo') + '</button>') +
    winSeg('fl', WIN_FLOORS, x.floor, 'Floor') +
    '<div class="wroomrow"><input type="text" class="wroom" id="wroom-' + id + '" data-wx="room" value="' + esc(x.room || '') + '" placeholder="Room, e.g. Front bedroom, left" autocomplete="off" aria-label="Room">' +
      '<button type="button" class="wlink" data-wact="rooms" aria-expanded="' + !!S.winRooms + '">Change ▾</button></div>' +
    (S.winRooms ? '<div class="wchips">' + WIN_ROOMS.map(tk).join('') + '</div>' : '') +
    '<p class="wl">Rough opening, inches</p><div class="wmeas">' +
      '<span class="wbox"><input type="text" inputmode="numeric" pattern="[0-9]*" data-wm="w" value="' + esc(m.w || '') + '" placeholder="' + esc(ai.w || '') + '" autocomplete="off" aria-label="Width, inches"><i>W in</i></span>' + fr('wf') +
      '<span class="wx">×</span><span class="wbox"><input type="text" inputmode="numeric" pattern="[0-9]*" data-wm="h" value="' + esc(m.h || '') + '" placeholder="' + esc(ai.h || '') + '" autocomplete="off" aria-label="Height, inches"><i>H in</i></span>' + fr('hf') + '</div>' +
    '<p class="wsize" id="wsz-' + id + '">' + (meas ? 'Measured.' : ai.w ? 'Grey numbers are the AI’s guess. Type the tape-measure size over them.' : ph.length ? 'Type the measured size, or let the AI read the photo.' : 'Take the photo, or type the measured size.') + '</p>' +
    (ph.length && !meas ? '<button type="button" class="wai" data-wact="ai"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Reading the photo…' : ai.w ? 'Read the photo again' : 'Read it with AI') + '</button>' : '') +
    (err ? '<p class="werr" role="alert">' + esc(err) + '</p>' : '') +
    '<p class="wl">What’s there</p><div class="wgrid">' +
      '<label><span>Type now' + winGuess(x, 'now') + '</span>' + winSel('data-wx="now"', WIN_TYPES, x.now || '', 'Pick', 'Type now') + '</label>' +
      '<label><span>Colour now' + winGuess(x, 'color_now') + '</span>' + '<input type="text" data-wx="color_now" value="' + esc(x.color_now || '') + '" placeholder="White" autocomplete="off"></label>' +
      '<label><span>Grids now' + winGuess(x, 'grids_now') + '</span>' + winSel('data-wx="grids_now"', ['Yes', 'No'], x.grids_now || '', '-', 'Grids now') + '</label>' +
      '<label><span>Glass' + winGuess(x, 'glass_now') + '</span>' + winSel('data-wx="glass_now"', ['Clear', 'Obscure'], x.glass_now || '', '-', 'Glass now') + '</label></div>' +
    '<label class="wtemp"><input type="checkbox" data-wx="tempered"' + (x.tempered ? ' checked' : '') + '> Tempered glass</label>' +
    '<p class="wl">Going in' + (over ? ' · <span class="wdiff">this window differs</span> <button type="button" class="wlink" data-wact="goreset">Same as all windows</button>' : ' · as all windows') + '</p><div class="wgrid">' +
      '<label>Type' + winSel('data-wo="type"', ['Same as now'].concat(WIN_TYPES), winGo(d, x, 'type'), '-', 'Type going in') + '</label>' +
      '<label>Material' + winSel('data-wo="material"', WIN_MATS, winGo(d, x, 'material'), '-', 'Material going in') + '</label>' +
      '<label>Colour in<input type="text" data-wo="color_in" value="' + esc(winGo(d, x, 'color_in')) + '" autocomplete="off"></label>' +
      '<label>Colour out<input type="text" data-wo="color_out" value="' + esc(winGo(d, x, 'color_out')) + '" autocomplete="off"></label>' +
      '<label>Grids' + winSel('data-wo="grids"', WIN_GRIDS, winGo(d, x, 'grids'), '-', 'Grids going in') + '</label></div>' +
    '<div class="wnav"><button type="button" class="wback" data-wact="prev"' + (i ? '' : ' disabled') + '>◂ Back</button><button type="button" class="wnext" data-wact="next">Next window ▸</button></div>' +
    '<div class="wlinks">' + (ph.length ? '<button type="button" class="wlink" data-shot="win.' + id + '">' + (cam ? 'Retake photo' : 'Upload again') + '</button>' : '<span></span>') +
      '<button type="button" class="wlink wrm" data-wact="rm">' + (S.winRm === x.id ? 'Tap again to remove' : 'Remove') + '</button></div>' +
    '</div></div>';
  return html;
}
function winGoHtml(d){
  var g = d.go;
  return '<details class="wgo"' + (S.winGoOpen ? ' open' : '') + '><summary>Going in · all windows<small>' + esc([g.brand, g.type, g.material, [g.color_in, g.color_out].filter(Boolean).join(' / '), g.grids && 'grids ' + g.grids.toLowerCase()].filter(Boolean).join(' · ') || 'Brand, type, colour, grids') + '</small></summary>' +
    '<p class="wl">Brand</p>' + winSeg('brand', WIN_BRANDS, g.brand || '', 'Brand') +
    '<div class="wgrid">' +
      '<label>Type' + winSel('data-wg="type"', ['Same as now'].concat(WIN_TYPES), g.type || '', '-', 'Type going in, all windows') + '</label>' +
      '<label>Material' + winSel('data-wg="material"', WIN_MATS, g.material || '', '-', 'Material going in, all windows') + '</label>' +
      '<label>Colour in<input type="text" data-wg="color_in" value="' + esc(g.color_in || '') + '" autocomplete="off"></label>' +
      '<label>Colour out<input type="text" data-wg="color_out" value="' + esc(g.color_out || '') + '" autocomplete="off"></label>' +
      '<label>Grids' + winSel('data-wg="grids"', WIN_GRIDS, g.grids || '', '-', 'Grids going in, all windows') + '</label></div></details>';
}
function winHubHtml(p){
  if(!winOn(p)) return '';
  var html = '<div class="whd" id="winsec"><h2 class="cksec">Windows' + (p._q ? '' : ' · ' + winData(p).list.length) + '</h2>';
  if(p._q) return html + '</div><div class="empty">This job is still sending. Add its windows once it has.</div>';
  var d = winData(p), L = d.list, todo = L.filter(function(x){ return !winMeasured(x); }).length, miss = L.filter(winMissing).length, wait = false;
  try{ wait = !!localStorage.getItem(winKey(p.id)); }catch(e){}
  html += (todo ? '<span class="wtodo">' + todo + ' to measure</span>' : '') + '</div>';
  html += winGoHtml(d) + '<div id="winck">' + L.map(function(x, i){ return winCardHtml(p, d, x, i); }).join('') + '</div>';
  html += '<button type="button" class="wadd" data-wact="add">+ Add a window</button>' +
    '<button type="button" class="wsend" data-wact="send"' + (L.length ? '' : ' disabled') + '>Send to estimate' + (miss ? ' · ' + miss + ' missing' : '') + '</button>' +
    '<p class="cknote">AI sizes are rough, for the estimate. The installer measures exact after the contract.' + (wait ? ' <b>Saved on this phone; it sends when there is signal.</b>' : '') + '</p>';
  return html;
}
function winPaint(focusId){
  if(S.view !== 'gallery' && S.view !== 'profile') return;
  profilePaint();
  var c = focusId ? document.querySelector('.wcard[data-wid="' + String(focusId).replace(/["\\]/g, '') + '"]') : null;
  if(c){ try{ c.scrollIntoView({ block: 'start' }); window.scrollBy(0, -64); }catch(_s){} var e = c.querySelector('.wroom'); if(e && !e.value) try{ e.focus({ preventScroll: true }); }catch(_f){} }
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

/* the AI's read of the window's own photo: the rough opening, and what it can tell of the type, colour, grids and glass.
   A guess only fills a field that is empty, and stays marked "AI guess" until someone touches it */
async function winRead(p, x){
  var ph = winPhotos(x.id)[0]; if(!ph) return;
  var say = function(t){ var e = new Error(t); e.wsay = 1; return e; };
  WINAI[x.id] = 'busy'; winPaint();
  try{
    if(navigator.onLine === false) throw say('Reading the photo needs signal.');
    var f = await withTimeout(fetch(ph._src || ph.data), 30000), b = await scale(await f.blob(), 1280, 0.85);
    var b64 = await new Promise(function(res, rej){ var fr = new FileReader(); fr.onload = function(){ res(String(fr.result).split(',')[1] || ''); }; fr.onerror = function(){ rej(new Error('read')); }; fr.readAsDataURL(b); });
    var tok = await askToken(); if(!tok) throw say('Sign in again to read the photo.');
    var r = await withTimeout(fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ image: b64, mime: 'image/jpeg', label: 'window', question: WIN_Q }) }), 45000);
    var j = null; try{ j = await r.json(); }catch(e0){}
    if(!r.ok) throw new Error('status ' + r.status);
    var mm = /\{[^{}]*\}/.exec(String((j && j.text) || '')), o = null; try{ o = mm ? JSON.parse(mm[0]) : null; }catch(e1){}
    if(!o) throw say('The AI couldn’t read this photo. Measure it, or take the photo straight on.');
    var w = o.w != null ? Math.round(+o.w) : NaN, h = o.h != null ? Math.round(+o.h) : NaN, got = 0;
    if(w >= 8 && w <= 240 && h >= 8 && h <= 240){ x.ai = { w: w, h: h, at: new Date().toISOString() }; got++; }
    var g = function(k, v){ if(v == null || v === '') return; got++; if(!x[k]){ x[k] = v; x.guess[k] = true; } };
    g('now', WIN_TYPES.indexOf(o.type) !== -1 ? o.type : null);
    g('color_now', typeof o.color === 'string' && /^[a-z][a-z \-]{0,24}$/i.test(o.color.trim()) ? o.color.trim().replace(/^./, function(c){ return c.toUpperCase(); }) : null);
    g('grids_now', o.grids === true ? 'Yes' : o.grids === false ? 'No' : null);
    g('glass_now', o.glass === 'clear' ? 'Clear' : o.glass === 'obscure' ? 'Obscure' : null);
    if(!x.ai && !got) throw say('The AI couldn’t tell anything from this photo. Measure it, or take the photo straight on.');
    if(!x.ai) WINAI[x.id] = 'The AI couldn’t tell the size from this photo. Measure it.'; else delete WINAI[x.id];
    winQueue(p);
  }catch(e){ WINAI[x.id] = e && e.wsay ? e.message : 'Couldn’t read the photo. Try again.'; }
  winPaint();
}

/* SEND TO ESTIMATE: the plan (pure, so the gate checks it against the sheet's own reader), the confirm screen, the write */
function winNorm(s){ return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
function winBlank(){ return { floor: '1', room: '', side: '', now: '', going: '', same: false, material: '', color_in: '', color_out: '', w: '', wf: '', h: '', hf: '', glass: [], grids: '', notes: '' }; }   /* = wmsBlank, index.html 1513 */
function winHas(w){ return !!(w && winSz(w.w) && winSz(w.h)); }
function winCrmText(w){ return winSz(w.w, w.wf) + ' × ' + winSz(w.h, w.hf) + ' in.'; }
function winFR(x){ var r = String(x.room || '').trim(); return x.floor === '3' ? { floor: '2', room: '3rd floor · ' + r } : { floor: x.floor, room: r }; }   /* the sheet has no 3rd floor */
function winAiNote(x){ return WIN_NOTE + ': rough opening about ' + x.ai.w + ' × ' + x.ai.h + ' in. NOT measured, verify before ordering.'; }
function winLines(x, aiSize, w){
  var out = [], there = [];
  if(aiSize && x.ai && x.ai.w) out.push(winAiNote(x));
  if(x.color_now) there.push(x.color_now + ' frame');
  if(x.grids_now) there.push(x.grids_now === 'Yes' ? 'grids' : 'no grids');
  if(x.glass_now) there.push(x.glass_now.toLowerCase() + ' glass');
  if(x.tempered) there.push('tempered');
  if(there.length) out.push('Perch, there now: ' + there.join(', ') + '.');
  var gs = { now: 'type now', color_now: 'colour now', grids_now: 'grids now', glass_now: 'glass now' }, gk = Object.keys(gs).filter(function(k){ return x.guess && x.guess[k] && x[k] && (k !== 'now' || !w || w.now === x.now); });
  if(gk.length) out.push('Perch AI guessed, check: ' + gk.map(function(k){ return gs[k]; }).join(', ') + '.');
  return out;
}
function winNoteSet(notes, lines){ var rest = String(notes || '').split('\n').filter(function(l){ return l.indexOf('Perch ') !== 0 && l.indexOf('Perch,') !== 0; }); return lines.concat(rest).join('\n').trim(); }
/* what Perch would put in a window's sheet fields other than the size and the notes (each one only where the sheet is blank) */
function winFields(d, x){
  var t = winGo(d, x, 'type'), o = { now: x.now || '', material: winGo(d, x, 'material'), color_in: winGo(d, x, 'color_in'), color_out: winGo(d, x, 'color_out'), grids: winGo(d, x, 'grids'), glass: [] };
  if(t === 'Same as now' || (t && t === x.now)){ o.same = true; o.going = ''; } else { o.same = false; o.going = t; }
  if(x.glass_now === 'Obscure') o.glass.push('Obscure');
  if(x.tempered) o.glass.push('Tempered');
  return o;
}
function winPlan(list, wm){
  var crm = wm && typeof wm === 'object' && Array.isArray(wm.windows) ? wm.windows : [], used = {}, rows = [], skip = 0;
  list.forEach(function(x, n){
    if(!winNorm(x.room)){ skip++; return; }
    var fr = winFR(x), at = -1;
    crm.some(function(w, i){ var fl = w && /^(1|2|B)$/.test(w.floor) ? w.floor : '1';
      if(!used[i] && w && fl === fr.floor && winNorm(w.room) === winNorm(fr.room)){ at = i; return true; } return false; });
    var meas = winMeasured(x), kind, w = at < 0 ? null : crm[at];
    if(at < 0) kind = 'new';
    else { used[at] = 1;
      if(!winHas(w)) kind = meas ? 'fill' : x.ai && x.ai.w ? 'note' : 'none';
      else if(!meas || (winSz(w.w, w.wf) === winSz(x.m.w, x.m.wf) && winSz(w.h, w.hf) === winSz(x.m.h, x.m.hf))) kind = 'have';
      else kind = 'conflict'; }
    rows.push({ id: x.id, no: n + 1, room: fr.room, kind: kind, at: at, est: !meas && !!(x.ai && x.ai.w), crm: winHas(w) ? winCrmText(w) : '', perch: winSizeText(x) });
  });
  var k = function(a){ return rows.filter(function(r){ return a.indexOf(r.kind) !== -1; }).length; };
  return { rows: rows, skip: skip, n: rows.length, x: k(['new']), y: k(['have', 'conflict']) };
}
function winApply(d, wm, plan, picks){
  var list = d.list, d0 = new Date(), today = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);
  var out = wm && typeof wm === 'object' ? JSON.parse(JSON.stringify(wm)) : { brand: '', job: '', rep: '', date: today, notes: '', windows: [] };   /* = wmsFresh */
  if(!Array.isArray(out.windows)) out.windows = [];
  if(!out.brand && d.go && d.go.brand) out.brand = d.go.brand;
  var by = {}; list.forEach(function(x){ by[x.id] = x; });
  var setM = function(w, x){ w.w = String(x.m.w).replace(/[^0-9]/g, ''); w.wf = x.m.wf || ''; w.h = String(x.m.h).replace(/[^0-9]/g, ''); w.hf = x.m.hf || ''; };
  var fill = function(w, x){ var f = winFields(d, x);   /* only what the sheet left blank */
    ['now', 'material', 'color_in', 'color_out', 'grids'].forEach(function(k){ if(!String(w[k] || '').trim() && f[k]) w[k] = f[k]; });
    if(!String(w.going || '').trim() && !w.same && (f.same ? !!(w.now || f.now) : f.going)){ w.same = !!f.same; w.going = f.same ? '' : f.going; }
    if((!Array.isArray(w.glass) || !w.glass.length) && f.glass.length) w.glass = f.glass.slice(); };
  plan.rows.forEach(function(r){ var x = by[r.id]; if(!x) return; var w;
    if(r.kind === 'new'){ w = winBlank(); var fr = winFR(x); w.floor = fr.floor; w.room = fr.room; if(winMeasured(x)) setM(w, x); out.windows.push(w); }
    else { w = out.windows[r.at]; if(r.kind === 'fill' || (r.kind === 'conflict' && picks && picks[r.id] === 'perch')) setM(w, x); }
    fill(w, x);
    w.notes = winNoteSet(w.notes, winLines(x, !winHas(w) && r.est, w));
  });
  out.updated_at = new Date().toISOString(); out.updated_by = myEmail() || null;
  return out;
}
async function winSendOpen(p){
  if(p._q) return toast('This job is still sending. Try again once it has.');
  if(navigator.onLine === false) return toast('Sending to the estimate needs signal.');
  var c; try{ c = await winCk(p.id); }catch(e){ return toast('Couldn’t reach the Cardinal app. Try again.'); }
  var wm = c.win_measure;
  S.winSend = { pid: p.id, plan: winPlan(winData(p).list, wm), brand: wm && wm.brand && winData(p).go.brand && wm.brand !== winData(p).go.brand ? wm.brand : '', picks: {}, note: '', busy: false };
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
  li.push('On windows the Cardinal app already has, only its blank fields are filled.');
  if(W.brand) li.push('Brand stays ' + W.brand + ' in the Cardinal app.');
  if(P.skip) li.push(P.skip + (P.skip === 1 ? ' window has' : ' windows have') + ' no room yet and ' + (P.skip === 1 ? 'is' : 'are') + ' not sent.');
  el.innerHTML = '<h3>Send to estimate</h3><p class="wline" id="wsendLine">' + P.n + (P.n === 1 ? ' window' : ' windows') + ' → ' + esc(street(p) || p.name || 'this job') + ', ' + P.x + ' new, ' + P.y + ' already measured</p>' +
    (W.note ? '<p class="werr" role="alert">' + esc(W.note) + '</p>' : '') +
    '<ul class="wfacts">' + li.map(function(t){ return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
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
    c.win_measure = winApply(d, c.win_measure, plan, W.picks);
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
  if(a === 'add'){ var last = d.list[d.list.length - 1], nx = { id: winId(), floor: last ? last.floor : '1', room: '', ai: null, m: null, guess: {} };
    d.list.push(nx); S.winOpen = nx.id; S.winRm = null; S.winRooms = false; winQueue(p); return winPaint(nx.id); }
  if(a === 'brand'){ d.go.brand = d.go.brand === t.dataset.v ? '' : t.dataset.v; S.winGoOpen = true; winQueue(p); return winPaint(); }
  if(!x) return;
  if(a === 'open'){ S.winOpen = S.winOpen === x.id ? null : x.id; S.winRm = null; S.winRooms = false; return winPaint(S.winOpen); }
  if(a === 'next' || a === 'prev'){ var j = -1;
    if(a === 'prev') j = i - 1;
    else { for(var k = 1; k <= d.list.length && j < 0; k++){ var y = d.list[(i + k) % d.list.length]; if(y !== x && !winDone(p, y)) j = (i + k) % d.list.length; }
      if(j < 0) j = i + 1 < d.list.length ? i + 1 : -1; }
    S.winOpen = j >= 0 ? d.list[j].id : null; S.winRm = null; S.winRooms = false; return winPaint(S.winOpen || x.id); }
  if(a === 'ai') return winRead(p, x);
  if(a === 'rooms'){ S.winRooms = !S.winRooms; return winPaint(); }
  if(a === 'goreset'){ x.go = null; winQueue(p); return winPaint(); }
  if(a === 'rm'){ if(S.winRm !== x.id){ S.winRm = x.id; return winPaint(); } d.list.splice(i, 1); S.winRm = null; S.winOpen = null; winQueue(p); return winPaint(); }
  if(a === 'fl') x.floor = t.dataset.v;
  if(a === 'room'){ x.room = t.dataset.v; S.winRooms = false; }
  S.winRm = null; winQueue(p); winPaint();
});
function winInput(e){
  var t = e.target; if(!t || !t.closest) return;
  var kx = t.getAttribute('data-wx'), km = t.getAttribute('data-wm'), ko = t.getAttribute('data-wo'), kg = t.getAttribute('data-wg'); if(!kx && !km && !ko && !kg) return;
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p) return; var d = winData(p);
  if(kg){ d.go[kg] = t.value; S.winGoOpen = true; winQueue(p); if(e.type === 'change' && t.tagName === 'SELECT') winPaint(); return; }
  var card = t.closest('[data-wid]'); if(!card) return;
  var x = d.list.filter(function(w){ return w.id === card.dataset.wid; })[0]; if(!x) return;
  if(kx){ x[kx] = t.type === 'checkbox' ? t.checked : t.value; if(x.guess) delete x.guess[kx]; var gq = t.closest('label') && t.closest('label').querySelector('.wguess'); if(gq) gq.remove(); }
  else if(ko){ x.go = x.go || {}; x.go[ko] = t.value; }
  else {
    x.m = x.m || { w: '', wf: '', h: '', hf: '' };
    x.m[km] = km === 'w' || km === 'h' ? t.value.replace(/[^0-9]/g, '') : t.value;
    if(t.value !== x.m[km]) t.value = x.m[km];
    if(!x.m.w && !x.m.h && !x.m.wf && !x.m.hf) x.m = null;
  }
  /* the line's own pill, the header's "to measure" and the Send count follow as it is typed */
  var pill = card.querySelector('.wrow .wpill'); if(pill) pill.outerHTML = winPill(x);
  var nm = card.querySelector('.wrow .wtx b'); if(nm && kx === 'room') nm.textContent = x.room || 'Window';
  var todo = d.list.filter(function(w){ return !winMeasured(w); }).length, tp = document.querySelector('#gal .wtodo'), hd = document.querySelector('#gal .whd');
  if(tp && !todo) tp.remove(); else if(tp) tp.textContent = todo + ' to measure'; else if(todo && hd) hd.insertAdjacentHTML('beforeend', '<span class="wtodo">' + todo + ' to measure</span>');
  var sb2 = document.querySelector('#gal .wsend'), miss = d.list.filter(winMissing).length; if(sb2) sb2.textContent = 'Send to estimate' + (miss ? ' · ' + miss + ' missing' : '');
  if(ko && e.type === 'change') return winQueue(p), winPaint();
  winQueue(p);
}
app.addEventListener('input', winInput);
app.addEventListener('change', function(e){ if(e.target && (e.target.tagName === 'SELECT' || e.target.type === 'checkbox')) winInput(e); });
