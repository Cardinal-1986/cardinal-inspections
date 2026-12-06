/* 1521 (Book & brief): the booking sheet. Same modal, same one write path (createWorkOrder),
   same element ids the Dispatch gates drive (woCrew, woWhen, woScope, woShingle, woDrip,
   woCloseCk, woGo, woCancel, woErr). It asks only what the crew needs, prices the job in the
   crew's own lines (admin only - crew rates are Theo's), carries a marked roof map and the
   photo checkpoints, and "Text to crew" stays off until squares, the shingle colour and the
   crew's phone are all there. */
var WO_MAP_TAGS = [['Ridge','#1e88e5'],['Valley','#d84315'],['Steep','#c62828'],['Chimney','#2e7d32'],
  ['Remove','#6a1b9a'],['Leave it','#6d4c41'],['Note','#37474f']];
function woShrink(src, max){
  return new Promise(function(res){
    var im = new Image();
    im.onload = function(){
      try{
        var k = Math.min(1, (max || 1100) / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.78));
      }catch(_){ res(''); }
    };
    im.onerror = function(){ res(''); };
    im.src = src;
  });
}
async function woStoredMap(pr){
  /* an aerial or diagram IMAGE kept with the job (Measurements -> meas_docs). PDFs are skipped:
     nothing here fetches third-party imagery. */
  try{
    if(typeof measDb === 'undefined') return '';
    var docs = await measDb.list(pr.id);
    for(var i = 0; i < docs.length && i < 6; i++){
      var d = await measDb.get(docs[i].id);
      if(d && /^data:image\//.test(String(d.data || ''))) return await woShrink(d.data, 1100);
    }
  }catch(_){}
  return '';
}

async function openWorkOrderPicker(project, preset){
  /* 843: Crew Dispatch passes the job to crew here; the profile button passes none.
     892: it was wired as addEventListener('click', openWorkOrderPicker), so the CLICK
     EVENT arrived here as `project` — an object with no id/name/address, which then
     shadowed currentProject and printed a blank Job block on every profile-issued work
     order since 843. Require a real project (has an id); anything else falls back. */
  var pr = (project && project.id) ? project : currentProject;
  if(!pr) return;
  var m = document.getElementById('tskModal');
  var body = document.getElementById('tskModalBody');
  document.getElementById('tskModalTitle').textContent = 'Book & brief';
  body.innerHTML = '<div class="loading">Loading crews…</div>';
  m.style.display = 'flex';

  var crews = [];
  try{
    var cr = await sb.from('crews').select('*').eq('archived', false).order('name');
    if(cr.error) throw cr.error;
    crews = cr.data || [];
  }catch(e){
    body.innerHTML = '<p>Could not load crews: ' + woEsc(e.message || e) + '</p>';
    return;
  }
  if(!crews.length){
    body.innerHTML = '<p>No crews on file yet. Add one in <b>&#9776; Menu &#8594; Crews</b> first.</p>';
    return;
  }
  var admin = (typeof isAdminUser === 'function' && isAdminUser());
  var ms = (typeof parseCkAll === 'function' ? (parseCkAll(pr).meas || {}) : {});
  var cl = (typeof getChecklist === 'function') ? getChecklist(pr) : null;
  var opts = '';
  WO_TRADES.forEach(function(t){
    var inT = crews.filter(function(c){ return c.trade === t; });
    if(!inT.length) return;
    opts += '<optgroup label="' + woEsc(t) + '">' +
      inT.map(function(c){ return '<option value="' + woEsc(c.id) + '">' + woEsc(c.name) + '</option>'; }).join('') +
      '</optgroup>';
  });
  var F = 'font:600 15px \'Segoe UI\',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;';
  function inpS(x){ return 'style="width:100%;box-sizing:border-box;border:1px solid #ddd6cf;border-radius:7px;padding:9px 11px;min-height:44px;' + F + (x || '') + '"'; }
  var inp = inpS('');
  function lab(t, extra){ return '<label style="display:block;font:700 11px \'Segoe UI\',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;color:#6b5d56;margin:12px 0 3px;' + (extra || '') + '">' + t + '</label>'; }
  function woStep(t){ return '<div style="font:800 11px \'Segoe UI\',Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#9c1822;margin:18px 0 2px;border-top:1px solid #e6dfd9;padding-top:10px;">' + t + '</div>'; }
  function half(a, b){ return '<div style="display:flex;gap:10px;"><div style="flex:1;min-width:0;">' + a + '</div><div style="flex:1;min-width:0;">' + b + '</div></div>'; }
  var layersNow = cl && cl.layers ? String(cl.layers) : '';
  body.innerHTML =
    '<p class="subnote">Ask only what the crew needs. One work order per trade.</p>' +
    half(lab('Crew', 'margin-top:0;') + '<select id="woCrew" ' + inp + '>' + opts + '</select>',
         lab('Start', 'margin-top:0;') + '<input type="date" id="woWhen" ' + inp + '>') +
    woStep('1 &#183; What the crew needs') +
    half(lab('Squares') + '<input type="text" inputmode="decimal" id="woSq" ' + inp + ' value="' + woEsc(ms.sq || '') + '" placeholder="e.g. 17.8">',
         lab('Layers to tear off') + '<select id="woLayers" ' + inp + '>' + ['', '1', '2', '3', '4'].map(function(v){
           return '<option value="' + v + '"' + (v === layersNow ? ' selected' : '') + '>' + (v || '&#8212;') + '</option>'; }).join('') + '</select>') +
    half(lab('Shingle color') + '<input type="text" id="woShingle" ' + inp + ' placeholder="from the signed contract">',
         lab('Drip edge color') + '<input type="text" id="woDrip" ' + inp + ' placeholder="e.g. Black">') +
    half(lab('Debris') + '<select id="woDebris" ' + inp + '><option value="">&#8212;</option><option>Cardinal dumpster</option><option>Crew trailer</option></select>',
         lab('Crew phone') + '<div id="woPhone" style="' + F + 'padding:11px 2px;"></div>') +
    (admin ? woStep('2 &#183; Pay lines (their rates, your quantities)') + '<div id="woPay"><div class="loading">Loading rates…</div></div>' : '') +
    woStep((admin ? '3' : '2') + ' &#183; The job in plain words') +
    '<textarea id="woScope" rows="5" ' + inp + ' placeholder="Tear off to the boards, deck over spaced boards, ice &amp; water at eaves and valleys, ridge vent…"></textarea>' +
    woStep('Roof map &#183; tap to mark') +
    '<div id="woMap"><div class="loading">Looking for an aerial or diagram on this job…</div></div>' +
    woStep('Photos the crew must take') +
    '<p class="subnote" style="margin:2px 0 4px;">One per line, English | Spanish. Their Complete stays locked until each has a photo.</p>' +
    '<textarea id="woPhotos" rows="7" ' + inpS('font-size:13px;') + '>' + woEsc(WO_PHOTO_STEPS.join('\n')) + '</textarea>' +
    '<label style="display:flex;align-items:center;gap:8px;min-height:44px;margin:10px 0 0;' + F + 'font-size:13px;color:#5c534c;">' +
      '<input type="checkbox" id="woEs" style="width:18px;height:18px;"> Spanish beside the English</label>' +
    '<label style="display:flex;align-items:center;gap:8px;min-height:44px;' + F + 'font-size:13px;color:#5c534c;">' +
      '<input type="checkbox" id="woCloseCk" style="width:18px;height:18px;" checked> Post-job closeout (leftover materials)</label>' +
    '<div id="woTextWhy" style="font-size:12px;color:#9c5a00;text-align:right;margin-top:10px;min-height:16px;"></div>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap;">' +
      '<button class="chipbtn" id="woCancel">Cancel</button>' +
      '<button class="chipbtn" id="woGo">Save draft</button>' +
      '<button class="axbtn" id="woText" disabled>Text to crew</button></div>' +
    '<div id="woErr" style="color:#c8202e;font-size:13px;margin-top:8px;"></div>';
  document.getElementById('woCancel').addEventListener('click', function(){ m.style.display = 'none'; });
  /* 949: the Magnet Board's arm-and-place passes the crew and day it landed
     on; this picker stays the ONE write path (build 555). A preset naming a
     crew not in the list simply leaves the select untouched. */
  if(preset){
    if(preset.crew_id){ var pSel = document.getElementById('woCrew'); if(pSel) pSel.value = String(preset.crew_id); }
    if(preset.scheduled_on){ var pWhen = document.getElementById('woWhen'); if(pWhen) pWhen.value = preset.scheduled_on; }
  }
  function woEl(id){ return document.getElementById(id); }
  function crewNow(){ return crews.find(function(c){ return String(c.id) === woEl('woCrew').value; }) || null; }
  var lines = [];
  function payTotal(){ return woPayLines(lines).total; }
  function drawPay(){
    var host = woEl('woPay'); if(!host) return;
    if(!lines.length){ host.innerHTML = '<p class="subnote">No labor rates on file for this crew yet (Crews &#8594; Labor Rates).</p>'; return; }
    host.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:13px;">' + lines.map(function(l, i){
      return '<tr style="border-bottom:1px solid #eee6e0;"><td style="padding:4px 2px;">' + woEsc(l.name) +
        '<div style="font-size:11px;color:#8a7d76;">' + woMoney(l.rate) + ' / ' + woEsc(l.unit || 'ea') + '</div></td>' +
        '<td style="width:86px;"><input type="text" inputmode="decimal" data-woq="' + i + '" value="' + (l.qty ? woEsc(l.qty) : '') +
        '" style="width:80px;min-height:40px;box-sizing:border-box;border:1px solid #ddd6cf;border-radius:7px;text-align:right;' + F + '"></td>' +
        '<td data-woa="' + i + '" style="width:74px;text-align:right;font-weight:700;">' + (l.qty ? woMoney(Number(l.qty) * l.rate) : '') + '</td></tr>';
    }).join('') + '<tr><td colspan="2" style="padding:8px 2px;font-weight:800;">Booked total</td><td id="woTotal" style="text-align:right;font-weight:800;">' +
      woMoney(payTotal()) + '</td></tr></table>';
  }
  async function loadPay(){
    if(!admin) return;
    lines = [];
    var c = crewNow(); if(!c){ drawPay(); return; }
    try{
      var rr = await sb.from('crew_rates').select('*').eq('crew_id', c.id);
      var cat = {};
      var ids = (rr.data || []).map(function(r){ return r.pricing_item_id; }).filter(Boolean);
      if(ids.length){
        var pi = await sb.from('pricing_items').select('id,name,unit');
        ((pi && pi.data) || []).forEach(function(it){ cat[it.id] = it; });
      }
      var sqv = woNum(woEl('woSq').value);
      lines = (rr.data || []).map(function(r){
        var it = r.pricing_item_id ? cat[r.pricing_item_id] : null;
        var name = it ? it.name : (r.custom_name || 'Line item'), unit = it ? (it.unit || '') : (r.custom_unit || '');
        return { name: name, unit: unit, rate: Number(r.rate) || 0,
                 qty: (unit === 'sq' && /install/i.test(name) && sqv > 0) ? sqv : '' };
      });
    }catch(_){ lines = []; }
    drawPay();
  }
  function gate(){
    var c = crewNow(), why = [];
    var phone = c ? String(c.contact_phone || '').replace(/\D/g, '') : '';
    woEl('woPhone').innerHTML = phone.length >= 10 ? woEsc(c.contact_phone) : '<span style="color:#9c5a00;">none on file</span>';
    if(!(woNum(woEl('woSq').value) > 0)) why.push('squares');
    if(!woEl('woShingle').value.trim()) why.push('shingle color');
    if(phone.length < 10) why.push('the crew’s phone');
    woEl('woText').disabled = why.length > 0;
    woEl('woTextWhy').textContent = why.length ? 'To text the crew, add ' + why.join(', ') + '.' : '';
  }
  /* the roof map: a stored aerial/diagram, or one they attach; tags placed by tapping */
  var map = { src: '', marks: [] }, tag = WO_MAP_TAGS[0];
  function woDrawMap(){
    var host = woEl('woMap'); if(!host) return;
    var pick = '<label class="chipbtn" style="display:inline-flex;align-items:center;min-height:40px;cursor:pointer;">' +
      (map.src ? 'Replace image' : 'Attach an aerial or diagram') +
      '<input type="file" id="woMapFile" accept="image/*" style="display:none;"></label>';
    if(!map.src){
      host.innerHTML = '<p class="subnote" style="margin:4px 0 6px;">No aerial or diagram image is stored with this job.</p>' + pick;
    }else{
      host.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px;">' + WO_MAP_TAGS.map(function(t){
        return '<button type="button" data-wotag="' + woEsc(t[0]) + '" style="min-height:40px;padding:0 12px;border-radius:20px;border:2px solid ' + t[1] + ';' +
          (t === tag ? 'background:' + t[1] + ';color:#fff;' : 'background:#fff;color:' + t[1] + ';') + 'font:700 13px Segoe UI,Arial,sans-serif;">' + woEsc(t[0]) + '</button>';
      }).join('') + '</div>' +
      (tag[0] === 'Note' ? '<input type="text" id="woMapNote" ' + inpS('margin-bottom:8px;') + ' placeholder="what the note says, then tap the spot">' : '') +
      '<div id="woMapPad" style="position:relative;cursor:crosshair;">' + woMapHtml(map) + '</div>' +
      '<p class="subnote" style="margin:4px 0 6px;">Pick a tag, tap the spot. Tap a tag on the map to take it off.</p>' + pick;
    }
    var f = woEl('woMapFile');
    if(f) f.addEventListener('change', function(){
      var file = f.files && f.files[0]; if(!file) return;
      var rd = new FileReader();
      rd.onload = function(){ woShrink(String(rd.result || ''), 1100).then(function(s){ if(s){ map.src = s; map.marks = []; woDrawMap(); } }); };
      rd.readAsDataURL(file);
    });
  }
  woEl('woMap').addEventListener('click', function(e){
    var b = e.target.closest('[data-wotag]');
    if(b){ tag = WO_MAP_TAGS.find(function(t){ return t[0] === b.getAttribute('data-wotag'); }) || tag; woDrawMap(); return; }
    var pad = e.target.closest('#woMapPad'); if(!pad) return;
    var spans = Array.prototype.slice.call(pad.querySelectorAll('.wo-map > span'));
    var hit = spans.indexOf(e.target);
    if(hit !== -1){ map.marks.splice(hit, 1); woDrawMap(); return; }
    var img = pad.querySelector('img'); if(!img) return;
    var r = img.getBoundingClientRect(); if(!r.width || !r.height) return;
    var text = tag[0];
    if(tag[0] === 'Note'){ var n = woEl('woMapNote'); text = (n && n.value.trim()) || ''; if(!text){ if(n) n.focus(); return; } }
    map.marks.push({ x: Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)),
                     y: Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)), t: text, c: tag[1] });
    woDrawMap();
  });
  var payHost = woEl('woPay');
  if(payHost) payHost.addEventListener('input', function(e){
    var q = e.target.closest('[data-woq]'); if(!q) return;
    var i = Number(q.getAttribute('data-woq')); if(!lines[i]) return;
    lines[i].qty = q.value.trim();
    var a = payHost.querySelector('[data-woa="' + i + '"]');
    if(a) a.textContent = woNum(q.value) > 0 ? woMoney(woNum(q.value) * lines[i].rate) : '';
    var t = woEl('woTotal'); if(t) t.textContent = woMoney(payTotal());
  });
  woEl('woCrew').addEventListener('change', function(){ gate(); loadPay(); });
  ['woSq', 'woShingle'].forEach(function(id){ woEl(id).addEventListener('input', gate); });
  gate(); loadPay();
  woStoredMap(pr).then(function(s){ if(s) map.src = s; woDrawMap(); });
  /* 889: prefill the colour fields from the signed contract, if there is one */
  woReadContractColors(pr).then(function(c){
    var sEl = woEl('woShingle'), dEl = woEl('woDrip');
    if(sEl && !sEl.value && c.shingle) sEl.value = c.shingle;
    if(dEl && !dEl.value && c.drip) dEl.value = c.drip;
    if(sEl) gate();
  });
  function woBook(text){
    var crew = crewNow();
    if(!crew) return;
    createWorkOrder(pr, crew, {
      scheduled_on: woEl('woWhen').value || null,
      scope: woEl('woScope').value.trim() || null,
      shingle: woEl('woShingle').value.trim() || null,
      drip: woEl('woDrip').value.trim() || null,
      squares: woEl('woSq').value.trim() || null,
      layers: woEl('woLayers').value || null,
      debris: woEl('woDebris').value || null,
      lines: admin ? lines.map(function(l){ return { name: l.name, unit: l.unit, rate: l.rate, qty: woNum(l.qty) }; }) : null,
      map: map.src ? { src: map.src, marks: map.marks.slice() } : null,
      photos: woEl('woPhotos').value.split('\n'),
      spanish: !!woEl('woEs').checked,
      closeout: !!woEl('woCloseCk').checked,
      text: !!text,
    });
  }
  woEl('woGo').addEventListener('click', function(){ woBook(false); });
  woEl('woText').addEventListener('click', function(){ if(!woEl('woText').disabled) woBook(true); });
}

/* 1521: "Text to crew" — the document goes out through the share pipeline every other document
   uses (api/share serves it read-only; a work order has no signature footer, 889), and the
   phone's Messages app opens with the link. Marking it sent is what 723's toggle does. */
async function woTextCrew(id, crew, num){
  var tel = String(crew.contact_phone || '').replace(/[^+\d]/g, '');
  var tok = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : window.crUuid4();
  await db.update(id, { share_token: tok });
  var url = location.origin + '/api/share?t=' + tok;
  try{ await sb.from('crew_work_orders').update({ status: 'sent', sent_at: new Date().toISOString(), sent_to: tel }).eq('report_id', id); }catch(_){}
  try{ await sb.from('crew_work_orders').update({ sent_via: 'link' }).eq('report_id', id); }catch(_){}
  var body = 'Cardinal work order ' + num + ' ' + String.fromCharCode(8212) + ' everything for the job, the pay and the photos to take: ' + url;
  if(tel) location.href = 'sms:' + tel + '?&body=' + encodeURIComponent(body);
}

