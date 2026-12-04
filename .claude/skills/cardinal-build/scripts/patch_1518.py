"""Build 1518 - the window measure sheet, one open card per window.

Theo on the live sheet (1513-1515): "a little bit scattered, and not what I had envisioned". He was
shown the Mac's mock beside it: "Yes its much better." Layout only: checklist.win_measure, its keys,
its values and TYPES are untouched, so 1515's agreement counts read exactly what they read before.
Saving, offline, Print / PDF (sheetHtml) and flush() are not edited.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)
def cut(a, b, new):
    """replace from the unique anchor a up to (not including) the unique anchor b"""
    global s
    assert s.count(a) == 1 and s.count(b) == 1, (s.count(a), s.count(b), a[:60], b[:60])
    i, j = s.index(a), s.index(b); assert i < j; s = s[:i] + new + s[j:]

CSS = r'''<style id="cr-wms-styles">
/* 1513: the window measure sheet, filled in on the job. Inline in the Contracts section: no overlay,
   no scroll lock, no observer. Its own ground and inks in both themes, so nothing here depends on
   what the section behind it paints.
   1518: one open card per window, laid out like the paper card (Theo: "Yes its much better"). */
#cr-wms{margin:10px 0 14px;border:1px solid #3a3f4a;border-radius:12px;background:#16181d;color:#f2f0ea;padding:12px;font:500 15px/1.4 'Segoe UI',-apple-system,system-ui,sans-serif}
#cr-wms[hidden],#cr-wms [hidden]{display:none !important}
#cr-wms h4{margin:0;font:800 17px/1.2 'Segoe UI',-apple-system,system-ui,sans-serif;color:#fff}
#cr-wms .wms-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
#cr-wms .wms-state{font-size:13px;color:#a9afba}
#cr-wms .wms-state.bad{color:#ff9a9a;font-weight:700}
#cr-wms .wms-who{font-size:14px;color:#d7dae0;margin:6px 0 8px}
#cr-wms input,#cr-wms select,#cr-wms textarea{box-sizing:border-box;color:#fff;font:500 16px/1.3 'Segoe UI',-apple-system,system-ui,sans-serif}
#cr-wms .wms-hdr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px 8px;margin-bottom:8px}
#cr-wms .wms-f{display:block;border:1px solid #454b57;border-radius:8px;background:#0e1014;padding:5px 8px;min-height:46px}
#cr-wms .wms-f small,#cr-wms .wms-in small{font:700 11px/1 'Segoe UI',-apple-system,system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#a9afba}
#cr-wms .wms-f small{display:block;margin-bottom:2px}
#cr-wms .wms-f input,#cr-wms .wms-in input{width:100%;min-width:0;border:0;background:transparent;padding:0;min-height:26px;font-weight:600}
#cr-wms .wms-seg{display:flex;border:1px solid #454b57;border-radius:8px;overflow:hidden;background:#0e1014}
#cr-wms .wms-seg button{flex:1;min-width:0;min-height:44px;border:0;border-left:1px solid #454b57;background:transparent;color:#f2f0ea;font:600 13px/1 'Segoe UI',-apple-system,system-ui,sans-serif;padding:0 4px;cursor:pointer}
#cr-wms .wms-seg button:first-child{border-left:0}
#cr-wms .wms-seg button[aria-pressed="true"],#cr-wms .wms-t[aria-pressed="true"],#cr-wms .wms-same[aria-pressed="true"]{background:#c8202e;border-color:#c8202e;color:#fff}
#cr-wms .wms-rule{display:flex;gap:8px;align-items:center;font-size:13px;color:#a9afba;background:#1e2027;border:1px solid #3a3f4a;border-radius:8px;padding:7px 9px;margin:8px 0 10px}
#cr-wms .wms-rule svg{flex:none}
#cr-wms .wms-rule b{color:#f2f0ea;white-space:nowrap}
#cr-wms .wms-floor{margin:14px 0 6px;font:800 13px/1.2 'Segoe UI',-apple-system,system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#d7dae0}
#cr-wms .wms-card{border:1.5px solid #4a5468;border-radius:10px;background:#1b1e24;margin:0 0 10px;overflow:hidden}
#cr-wms .wms-ch{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center;padding:8px 10px;background:#232833;border-bottom:1px solid #4a5468}
#cr-wms .wms-ch .wms-seg{grid-column:1/-1}
#cr-wms .wms-no{min-width:54px;text-align:center;padding:9px 8px;border-radius:7px;background:#0e1014;border:1px solid #5a6478;font:800 16px/1 'Segoe UI',-apple-system,system-ui,sans-serif;color:#fff}
#cr-wms .wms-room{width:100%;min-height:44px;border:1px solid #454b57;border-radius:8px;background:#0e1014;padding:6px 9px;font-weight:600}
#cr-wms .wms-sec{padding:7px 10px 8px;border-bottom:1px solid #2c313b}
#cr-wms .wms-lab{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:20px;font:800 11px/1 'Segoe UI',-apple-system,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#c9cdd5;margin-bottom:6px}
#cr-wms .wms-lab i{font-style:normal;font-weight:500;font-size:12px;letter-spacing:0;text-transform:none;color:#a9afba}
#cr-wms .wms-labr{display:flex;align-items:center;gap:6px}
#cr-wms .wms-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
#cr-wms .wms-hdr .wms-seg{grid-column:1/-1}
@media (min-width:560px){#cr-wms .wms-hdr .wms-seg{grid-column:auto}}
#cr-wms .wms-samenote{font-size:14px;color:#d7dae0}
#cr-wms .wms-samenote b{color:#fff}
#cr-wms .wms-t{min-width:0;min-height:44px;border:1px solid #454b57;border-radius:7px;background:#0e1014;color:#f2f0ea;font:600 12.5px/1.1 'Segoe UI',-apple-system,system-ui,sans-serif;padding:2px 2px;text-align:center;cursor:pointer}
#cr-wms .wms-t.w2{grid-column:span 2}
#cr-wms .wms-same{min-height:44px;border:1px solid #454b57;border-radius:22px;background:#0e1014;color:#f2f0ea;font:600 12px/1 'Segoe UI',-apple-system,system-ui,sans-serif;letter-spacing:0;text-transform:none;padding:0 12px;cursor:pointer}
#cr-wms .wms-need{display:inline-block;font:700 12px/1 'Segoe UI',-apple-system,system-ui,sans-serif;letter-spacing:0;text-transform:none;color:#231a00;background:#f3c64b;border-radius:10px;padding:5px 8px}
#cr-wms .wms-row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;margin-top:6px}
#cr-wms .wms-in{display:flex;align-items:center;gap:6px;border:1px solid #454b57;border-radius:8px;background:#0e1014;min-height:44px;padding:0 8px}
#cr-wms .wms-size{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px}
#cr-wms .wms-sz{border:1.5px solid #6a7488;border-radius:8px;background:#0e1014;padding:5px 8px}
#cr-wms .wms-sz small{display:flex;justify-content:space-between;font:800 11px/1 'Segoe UI',-apple-system,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#c9cdd5}
#cr-wms .wms-szr{display:flex;align-items:center;gap:5px;margin-top:3px}
#cr-wms .wms-szr input{flex:1;width:100%;min-width:0;min-height:44px;border:0;background:transparent;padding:0;font:800 24px/1 'Segoe UI',-apple-system,system-ui,sans-serif;font-size:24px !important}
#cr-wms .wms-szr select{flex:none;width:auto;min-height:44px;border:1px solid #454b57;border-radius:6px;background:#232833;color:#d7dae0;padding:0 4px;font:700 14px/1 'Segoe UI',-apple-system,system-ui,sans-serif}
#cr-wms .wms-glass{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
#cr-wms .wms-glass .wms-grids{grid-column:1/-1}
@media (min-width:560px){#cr-wms .wms-glass{grid-template-columns:repeat(4,minmax(0,1fr)) minmax(0,1.3fr)}#cr-wms .wms-glass .wms-grids{grid-column:auto}}
#cr-wms .wms-grids{width:100%;min-width:0;min-height:44px;border:1px solid #454b57;border-radius:7px;background:#0e1014;padding:2px 6px;font-size:16px}
#cr-wms .wms-note,#cr-wms .wms-notes{display:block;width:100%;border:1px solid #454b57;border-radius:8px;background:#0e1014;padding:8px 9px}
#cr-wms .wms-note{min-height:44px;height:44px;margin-top:6px;resize:none;overflow:hidden;font-size:16px}
#cr-wms .wms-notes{min-height:70px;resize:vertical}
#cr-wms .wms-foot{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 10px;background:#191c22}
#cr-wms .wms-foot .wms-seg{flex:none}
#cr-wms .wms-foot .wms-seg button{min-width:44px;padding:0 8px}
#cr-wms .wms-foot .warn{margin-left:auto}
#cr-wms .wms-add{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:6px 0 10px}
#cr-wms .wms-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#cr-wms .wms-btn{min-height:46px;padding:0 12px;border:1px solid #454b57;border-radius:10px;background:#0e1014;color:#f2f0ea;font:700 14px/1 'Segoe UI',-apple-system,system-ui,sans-serif;cursor:pointer}
#cr-wms .wms-btn.pri{background:#c8202e;border-color:#c8202e;color:#fff}
#cr-wms .wms-btn.warn{color:#ffb3b3}
#cr-wms .wms-btn[disabled]{opacity:.55;cursor:default}
#cr-wms .wms-warn{margin:10px 0 0;font-size:14px;color:#f3c64b}
#cr-wms .wms-empty{padding:14px 4px;color:#a9afba;font-size:14px}
:root[data-theme="rb-light"] #cr-wms{background:#ffffff;color:#161616;border-color:#c9ccd3}
:root[data-theme="rb-light"] #cr-wms h4,:root[data-theme="rb-light"] #cr-wms .wms-rule b{color:#161616}
:root[data-theme="rb-light"] #cr-wms input,:root[data-theme="rb-light"] #cr-wms select,:root[data-theme="rb-light"] #cr-wms textarea{color:#161616}
:root[data-theme="rb-light"] #cr-wms .wms-state,:root[data-theme="rb-light"] #cr-wms .wms-rule,:root[data-theme="rb-light"] #cr-wms .wms-f small,:root[data-theme="rb-light"] #cr-wms .wms-in small,:root[data-theme="rb-light"] #cr-wms .wms-lab i,:root[data-theme="rb-light"] #cr-wms .wms-empty{color:#565d68}
:root[data-theme="rb-light"] #cr-wms .wms-state.bad{color:#a3121d}
:root[data-theme="rb-light"] #cr-wms .wms-who,:root[data-theme="rb-light"] #cr-wms .wms-floor,:root[data-theme="rb-light"] #cr-wms .wms-lab,:root[data-theme="rb-light"] #cr-wms .wms-sz small{color:#33383f}
:root[data-theme="rb-light"] #cr-wms .wms-f,:root[data-theme="rb-light"] #cr-wms .wms-in,:root[data-theme="rb-light"] #cr-wms .wms-seg,:root[data-theme="rb-light"] #cr-wms .wms-room,:root[data-theme="rb-light"] #cr-wms .wms-grids,:root[data-theme="rb-light"] #cr-wms .wms-note,:root[data-theme="rb-light"] #cr-wms .wms-notes,:root[data-theme="rb-light"] #cr-wms .wms-no{background:#fff;color:#161616;border-color:#b9bdc6}
:root[data-theme="rb-light"] #cr-wms .wms-seg button{color:#161616;border-left-color:#b9bdc6}
:root[data-theme="rb-light"] #cr-wms .wms-t,:root[data-theme="rb-light"] #cr-wms .wms-same,:root[data-theme="rb-light"] #cr-wms .wms-btn{background:#fff;color:#161616;border-color:#b9bdc6}
:root[data-theme="rb-light"] #cr-wms .wms-seg button[aria-pressed="true"],:root[data-theme="rb-light"] #cr-wms .wms-t[aria-pressed="true"],:root[data-theme="rb-light"] #cr-wms .wms-same[aria-pressed="true"],:root[data-theme="rb-light"] #cr-wms .wms-btn.pri{background:#c8202e;border-color:#c8202e;color:#fff}
:root[data-theme="rb-light"] #cr-wms .wms-btn.warn{color:#a3121d}
:root[data-theme="rb-light"] #cr-wms .wms-card{background:#f6f6f4;border-color:#b9bdc6}
:root[data-theme="rb-light"] #cr-wms .wms-ch,:root[data-theme="rb-light"] #cr-wms .wms-foot{background:#ececea;border-bottom-color:#c9ccd3}
:root[data-theme="rb-light"] #cr-wms .wms-sec{border-bottom-color:#d9dbe0}
:root[data-theme="rb-light"] #cr-wms .wms-rule{background:#f6f6f4;border-color:#c9ccd3}
:root[data-theme="rb-light"] #cr-wms .wms-sz{background:#fff;border-color:#8a909c}
:root[data-theme="rb-light"] #cr-wms .wms-szr select{background:#ececea;color:#161616;border-color:#b9bdc6}
:root[data-theme="rb-light"] #cr-wms .wms-samenote{color:#33383f}
:root[data-theme="rb-light"] #cr-wms .wms-samenote b{color:#161616}
:root[data-theme="rb-light"] #cr-wms .wms-warn{color:#7a5200}
</style>
'''
cut('<style id="cr-wms-styles">', '<script id="cr-wms-script">', CSS)

VIEW = r'''  /* 1518: every window is one open card, in the paper card's order. Short tile labels are labels
     only: the stored value is always the TYPES entry itself. */
  var TLAB = { 'Slider (2-lite)':'Slider 2', 'Slider (3-lite)':'Slider 3' };
  var WIDE = { 'Garden':1, 'Shape':1, 'Other':1 };
  var FLOOR_S = [['1','1st'],['2','2nd'],['B','Bsmt']];
  var HOUSE = '<svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true"><rect x="1" y="1" width="32" height="20" fill="none" stroke="#6a7488" stroke-dasharray="3 2"/><circle cx="3" cy="19" r="2.2" fill="#c8202e"/><path d="M3 17V4h27v12" fill="none" stroke="#c8202e" stroke-width="1.4"/></svg>';
  function wmsSeg(key, list, val, extra, label){
    return '<div class="wms-seg" role="group" aria-label="' + h(label) + '">' + list.map(function(x){ var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x;
      return '<button type="button" data-wk="' + key + '" data-wv="' + h(v) + '" aria-pressed="' + (val === v) + '"' + (extra || '') + '>' + h(t) + '</button>'; }).join('') + '</div>';
  }
  function tiles(key, val, off, label){
    return '<div class="wms-grid' + (off ? ' off' : '') + '" role="group" aria-label="' + h(label) + '">' + TYPES.map(function(v){
      return '<button type="button" class="wms-t' + (WIDE[v] ? ' w2' : '') + '" data-wk="' + key + '" data-wv="' + h(v) + '" aria-pressed="' + (val === v) + '">' + h(TLAB[v] || v) + '</button>'; }).join('') + '</div>';
  }
  function fracSel(key, val){ return '<select data-wf="' + key + '" aria-label="Fraction of an inch">' + FRACS.map(function(f){ return '<option value="' + f + '"' + (f === (val || '') ? ' selected' : '') + '>' + (f || '0') + '</option>'; }).join('') + '</select>'; }
  function noSize(w){ return !size(w.w, w.wf) || !size(w.h, w.hf); }
  function noGoing(w){ return !w.same && !w.going; }
  function sizeBox(i, k, fk, w, name){
    return '<div class="wms-sz"><small><span>' + name + '</span><span>in.</span></small><div class="wms-szr"><input type="text" inputmode="numeric" pattern="[0-9]*" id="wms-' + k + '-' + i + '" data-wt="' + k + '" value="' + h(w[k]) + '" placeholder="—" aria-label="' + name + ' in inches" autocomplete="off">' + fracSel(fk, w[fk]) + '</div></div>';
  }

  function wmsCardHtml(o, w){
    var i = o.i;
    return '<div class="wms-card" data-wi="' + i + '">' +
      '<div class="wms-ch"><span class="wms-no">' + o.no + '</span><input type="text" class="wms-room" id="wms-room-' + i + '" data-wt="room" value="' + h(w.room) + '" placeholder="Room: Kitchen, Bedroom 2…" aria-label="Room, window ' + o.no + '" autocomplete="off">' +
        wmsSeg('side', SIDES, w.side, '', 'Side of the house') + '</div>' +
      '<div class="wms-sec"><div class="wms-lab"><span>Window now</span><i>what is there today</i></div>' + tiles('now', w.now, false, 'Window now') + '</div>' +
      '<div class="wms-sec"><div class="wms-lab"><span>Going in</span><span class="wms-labr"><span class="wms-need" data-need="go"' + (noGoing(w) ? '' : ' hidden') + '>Pick one</span>' +
        '<button type="button" class="wms-same" data-wk="same" data-wv="1" aria-pressed="' + !!w.same + '">Same type as now</button></span></div>' +
        (w.same ? '<div class="wms-samenote">' + (w.now ? 'Same as now: <b>' + h(TLAB[w.now] || w.now) + '</b>' : 'Same as now. Pick the window now above.') + '</div>' : tiles('going', w.going, false, 'Going in')) + '</div>' +
      '<div class="wms-sec"><div class="wms-lab"><span>Material</span></div>' + wmsSeg('material', MATS, w.material, '', 'Material going in') +
        '<div class="wms-row2"><label class="wms-in"><small>Inside</small><input type="text" id="wms-ci-' + i + '" data-wt="color_in" value="' + h(w.color_in) + '" autocomplete="off"></label>' +
        '<label class="wms-in"><small>Outside</small><input type="text" id="wms-co-' + i + '" data-wt="color_out" value="' + h(w.color_out) + '" autocomplete="off"></label></div></div>' +
      '<div class="wms-sec"><div class="wms-lab" data-need="size"' + (noSize(w) ? '' : ' hidden') + '><span>Size</span><span class="wms-need">Needs size</span></div>' +
        '<div class="wms-size">' + sizeBox(i, 'w', 'wf', w, 'Width') + sizeBox(i, 'h', 'hf', w, 'Height') + '</div></div>' +
      '<div class="wms-sec"><div class="wms-lab"><span>Glass</span></div><div class="wms-glass" role="group" aria-label="Glass">' +
        GLASS.map(function(g){ return '<button type="button" class="wms-t" data-wk="glass" data-wv="' + g + '" aria-pressed="' + (w.glass.indexOf(g) !== -1) + '">' + g + '</button>'; }).join('') +
        '<input type="text" class="wms-grids" id="wms-g-' + i + '" data-wt="grids" value="' + h(w.grids) + '" placeholder="Grids" aria-label="Grids" autocomplete="off"></div>' +
        '<textarea class="wms-note" rows="1" id="wms-n-' + i + '" data-wt="notes" placeholder="Notes for this window" aria-label="Notes for this window">' + h(w.notes) + '</textarea></div>' +
      '<div class="wms-foot"><button type="button" class="wms-btn" data-wact="copy">Copy to next window</button>' + wmsSeg('floor', FLOOR_S, w.floor, '', 'Floor') +
        '<button type="button" class="wms-btn warn" data-wact="rm">' + (S.rm === i ? 'Tap again to remove' : 'Remove') + '</button></div></div>';
  }
  function wmsBleed(m){
    try{ var wrap = m.closest ? m.closest('.wrap') : null, pad = wrap ? parseFloat(getComputedStyle(wrap).paddingLeft) || 0 : 0;
      var out = (window.innerWidth <= 560 && pad > 14) ? (14 - pad) + 'px' : '';
      m.style.marginLeft = out; m.style.marginRight = out; }catch(e){}
  }
  function warnText(d){ var n = d.windows.filter(function(w){ return wmsMissing(w).length; }).length; return n ? n + (n === 1 ? ' window is' : ' windows are') + ' missing a size or a type.' : ''; }
  function wmsGrow(t){ if(!t || !t.style) return; t.style.height = 'auto'; t.style.height = Math.max(44, t.scrollHeight || 0) + 'px'; }

  function render(){
    var m = document.getElementById('cr-wms'); if(!m) return;
    var p = S.pr, d = S.data;
    if(!S.open || !p || !d){ m.hidden = true; m.innerHTML = ''; wmsLabel(); return; }
    m.hidden = false;
    var ord = order(d), warn = warnText(d), n = d.windows.length;
    var html = '<div class="wms-top"><h4>Window measure sheet</h4><span class="wms-state' + (S.bad ? ' bad' : '') + '" id="wms-state" role="status">' + h(S.state) + '</span></div>' +
      '<div class="wms-who">' + h(p.name || 'Client') + (addr(p) ? ' · ' + h(addr(p)) : '') + '</div>' +
      '<div class="wms-hdr"><label class="wms-f"><small>Cardinal rep</small><input type="text" id="wms-rep" data-ht="rep" value="' + h(d.rep) + '" autocomplete="off"></label>' +
      '<label class="wms-f"><small>Date</small><input type="date" id="wms-date" data-ht="date" value="' + h(d.date) + '"></label>' +
      wmsSeg('brand', ['Andersen','ProVia'], d.brand, ' data-hd="1"', 'Brand') + wmsSeg('job', [['Replacement','Replacement'],['New construction','New const.']], d.job, ' data-hd="1"', 'Job') + '</div>' +
      '<div class="wms-rule">' + HOUSE + '<span>1st floor, front-left window, clockwise. Then 2nd floor the same way. Basement last. <b>' + n + (n === 1 ? ' window' : ' windows') + '</b></span></div>';
    FLOORS.forEach(function(f){
      var mine = ord.filter(function(o){ return o.floor === f[0]; });
      if(mine.length) html += '<div class="wms-floor">' + f[1] + ' · ' + mine.length + '</div>' + mine.map(function(o){ return wmsCardHtml(o, d.windows[o.i]); }).join('');
    });
    if(!n) html += '<div class="wms-empty">No windows yet. Start at the front-left window on the 1st floor.</div>';
    html += '<div class="wms-add">' + [['1','+ 1st floor'],['2','+ 2nd floor'],['B','+ Basement']].map(function(f){ return '<button type="button" class="wms-btn' + (f[0] === '1' ? ' pri' : '') + '" data-wadd="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="wms-lab"><label for="wms-notes">Special notes for the installer</label></div><textarea class="wms-notes" id="wms-notes" data-ht="notes" placeholder="Glass, access, ladders, trim, anything else">' + h(d.notes) + '</textarea>' +
      '<p class="wms-warn" id="wms-warn"' + (warn ? '' : ' hidden') + '>' + warn + '</p>' +
      '<div class="wms-acts"><button type="button" class="wms-btn pri" data-wact="print"' + (n && !S.busy ? '' : ' disabled') + '>' + (S.busy ? 'Making the sheet…' : 'Print / PDF') + '</button>' +
      (d.doc_id ? '<button type="button" class="wms-btn" data-wact="opendoc">Open the saved copy to share</button>' : '') +
      '<button type="button" class="wms-btn" data-wact="close">Close</button></div>';
    m.innerHTML = html; wmsLabel(); wmsBleed(m);
    var ns = m.querySelectorAll('.wms-note'); for(var k = 0; k < ns.length; k++) if(ns[k].value) wmsGrow(ns[k]);
  }
'''
cut("  function chips(key, list, val, extra){", "  function wmsLabel(){", VIEW)

EVENTS = r'''  function cardEl(i){ return document.querySelector('#cr-wms .wms-card[data-wi="' + i + '"]'); }
  function focusCard(i, room){ var c = cardEl(i); if(!c) return; if(c.scrollIntoView) try{ c.scrollIntoView({ block:'nearest' }); }catch(e){} if(room){ var r = c.querySelector('.wms-room'); if(r) try{ r.focus(); }catch(e){} } }
  /* 1518: a tap redraws its own card only. The whole list is open, so a full render() per tap would
     rebuild every window on the house; add, copy, remove and a floor move renumber, and those redraw all. */
  function paintCard(i, refocus){
    var d = S.data, c = cardEl(i); if(!c || !d || !d.windows[i]) return;
    var o = order(d).filter(function(x){ return x.i === i; })[0]; if(!o) return;
    c.outerHTML = wmsCardHtml(o, d.windows[i]);
    c = cardEl(i); if(!c) return;
    var n = c.querySelector('.wms-note'); if(n && n.value) wmsGrow(n);
    if(refocus){ var b = c.querySelector(refocus); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
  }
  function refreshNeeds(i){
    var d = S.data, c = cardEl(i), w = d && d.windows[i];
    if(c && w){ var a = c.querySelector('[data-need="size"]'), b = c.querySelector('[data-need="go"]'); if(a) a.hidden = !noSize(w); if(b) b.hidden = !noGoing(w); }
    var e = document.getElementById('wms-warn'); if(e && d){ var t = warnText(d); e.textContent = t; e.hidden = !t; }
  }
  function cardIndex(t){ var c = t.closest ? t.closest('.wms-card') : null; return c ? +c.getAttribute('data-wi') : -1; }

  function wmsOnClick(e){
    var t = e.target.closest ? e.target.closest('[data-wk],[data-wadd],[data-wact]') : null; if(!t || !S.data) return;
    var d = S.data, i = cardIndex(t), w = i >= 0 ? d.windows[i] : null;
    if(t.hasAttribute('data-wadd')){
      var fl = t.getAttribute('data-wadd'), nw = wmsBlank(fl), last = null;
      d.windows.forEach(function(x){ if(x.floor === fl) last = x; }); if(!last) last = d.windows[d.windows.length - 1];
      /* the things that rarely change from one window to the next carry over; the room, side, size and type never do */
      if(last){ nw.material = last.material; nw.color_in = last.color_in; nw.color_out = last.color_out; nw.grids = last.grids; }
      d.windows.push(nw); S.cur = d.windows.length - 1; S.rm = -1; render(); focusCard(S.cur, true); queue(); return; }
    if(t.hasAttribute('data-wk')){
      var k = t.getAttribute('data-wk'), v = t.getAttribute('data-wv');
      if(t.hasAttribute('data-hd')){
        d[k] = (d[k] === v ? '' : v);
        var sib = t.parentNode.querySelectorAll('button'); for(var q = 0; q < sib.length; q++) sib[q].setAttribute('aria-pressed', String(sib[q].getAttribute('data-wv') === d[k]));
        queue(); return; }
      if(!w) return;
      var was = S.rm; S.cur = i; S.rm = -1;
      if(k === 'floor'){ if(w.floor === v) return; w.floor = v; render(); focusCard(i); queue(); return; }
      if(k === 'same'){ w.same = !w.same; if(w.same) w.going = ''; }
      else if(k === 'glass'){ var at = w.glass.indexOf(v); if(at === -1) w.glass.push(v); else w.glass.splice(at, 1); }
      else if(k === 'going'){ if(w.same){ w.same = false; w.going = v; } else w.going = (w.going === v ? '' : v); }
      else { w[k] = (w[k] === v ? '' : v); }
      paintCard(i, '[data-wk="' + k + '"][data-wv="' + String(v).replace(/"/g, '') + '"]'); if(was !== -1 && was !== i) paintCard(was);
      refreshNeeds(i); queue(); return; }
    var act = t.getAttribute('data-wact');
    if(act === 'copy' && w){ var c = JSON.parse(JSON.stringify(w)); c.room = ''; c.side = w.side; c.notes = ''; d.windows.splice(i + 1, 0, c); S.cur = i + 1; S.rm = -1; render(); focusCard(S.cur, true); queue(); return; }
    if(act === 'rm' && w){
      if(S.rm !== i){ var prev = S.rm; S.rm = i; S.cur = i; paintCard(i, '[data-wact="rm"]'); if(prev !== -1) paintCard(prev); return; }
      d.windows.splice(i, 1); S.cur = -1; S.rm = -1; render(); queue(); return; }
    if(act === 'close'){ wmsToggle(); return; }
    if(act === 'opendoc'){ if(typeof window.openEditor === 'function') window.openEditor(d.doc_id); return; }
    if(act === 'print'){ printSheet(); return; }
  }
  function wmsOnInput(e){
    var t = e.target; if(!S.data || !t || !t.getAttribute) return;
    var hk = t.getAttribute('data-ht'), wk = t.getAttribute('data-wt'), fk = t.getAttribute('data-wf'), i = cardIndex(t), w = i >= 0 ? S.data.windows[i] : null;
    if(hk){ S.data[hk] = t.value; queue(); return; }
    if(w) S.cur = i;
    if(wk && w){
      if(wk === 'w' || wk === 'h'){ var clean = t.value.replace(/[^0-9]/g, ''); if(clean !== t.value) t.value = clean; w[wk] = clean; refreshNeeds(i); }
      else { w[wk] = t.value; if(wk === 'notes') wmsGrow(t); }
      queue(); return; }
    if(fk && w){ w[fk] = t.value; refreshNeeds(i); queue(); return; }
  }

'''
cut("  function focusCard(i){", "  /* the printed sheet: a plain Letter page.", EVENTS)
sub("v2026-12-04 build 1517<button", "v2026-12-04 build 1518<button")
sub("  { b: 1517, d:'2026-12-04',", "  { b: 1518, d:'2026-12-04', t:'Window measure sheet: one card per window', s:'The <b>Window measure sheet</b> is laid out like the paper card now. Every window is its own open card: number and room on top, then <b>Front / Right / Back / Left</b>, <b>Window now</b>, <b>Going in</b> (with <b>Same type as now</b>), material and colors, big <b>Width</b> and <b>Height</b> boxes, glass and notes. A yellow tag on the card shows what is still missing. Nothing you already entered changes, and the printed sheet and the window agreements read the same numbers as before.' },\n  { b: 1517, d:'2026-12-04',")
save('index.html', s)
print('patched 1518')
