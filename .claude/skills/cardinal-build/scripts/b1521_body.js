/* 1521 (Book & brief): the crew's copy is one page in the order a crew reads it — when and
   where, the three facts that cost a tear-off if wrong (squares, colour, layers), the job in
   plain words, the pay as invoice lines (quantity x their rate), materials, the marked roof
   map, the photos to take, and the closeout. It replaces the 889-892 paper-form sections
   (measurement board, tear-off, decking, components, colour dropdowns), which a crew had to
   read like a take-off sheet. Spanish labels ride beside the English when the booking asks. */
var WO_PHOTO_STEPS = [
  'Before you start: front, back and each side of the roof | Antes de empezar: frente, atras y cada lado del techo',
  'Tear-off: the edge showing all the layers, before they come off | Al quitar: la orilla mostrando todas las capas, antes de quitarlas',
  'Bare boards: whole roof, plus close-ups of any rot or broken boards | Tablas descubiertas: todo el techo y de cerca cualquier tabla podrida o rota',
  'New decking down: a sheet showing the nailing | Madera nueva puesta: una hoja mostrando los clavos',
  'Ice & water: every eave and every valley, BEFORE shingles cover it | Ice & water: cada alero y cada valle, ANTES de cubrirlo con tejas',
  'Underlayment, drip edge and gutter apron at an eave corner | Membrana, goteron y apron en una esquina del alero',
  'Ridge vent slot and intake cut, before they are covered | Corte de la ventila de cumbrera y de la entrada de aire, antes de cubrirlos',
  'Anything removed (antenna, dish, old vents) | Lo que se quito (antena, plato, ventilas viejas)',
  'Chimney and wall flashing in | Tapajuntas de chimenea y pared puestos',
  'Valleys finished | Valles terminados',
  'Finished: front, back, chimney, ridge | Terminado: frente, atras, chimenea, cumbrera',
  'Clean-up: yard, driveway, magnet sweep done | Limpieza: patio, entrada, iman pasado'
];
function woPhotoSteps(list){
  return (list || WO_PHOTO_STEPS).map(function(s){
    var p = String(s || '').split('|');
    return { en: (p[0] || '').trim(), es: (p[1] || '').trim() };
  }).filter(function(s){ return s.en; });
}
/* the pay lines a booking carries: [{name, unit, rate, qty}] -> rows + the real total */
function woPayLines(lines){
  var total = 0, rows = [];
  (lines || []).forEach(function(l){
    var q = Number(l.qty), r = Number(l.rate);
    if(!(q > 0) || !isFinite(r)) return;
    var amt = Math.round(q * r * 100) / 100;
    total += amt;
    rows.push({ name: l.name, unit: l.unit, rate: r, qty: q, amount: amt });
  });
  return { rows: rows, total: Math.round(total * 100) / 100 };
}
function woMoney(n){
  return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: (Math.round(n) === n ? 0 : 2), maximumFractionDigits: 2 });
}
function woNum(v){ var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; }
function woMaterials(ms, sq){
  var eave = woNum(ms.eave), rake = woNum(ms.rake), valley = woNum(ms.valley), ridge = woNum(ms.ridge), hip = woNum(ms.hip);
  var out = [];
  if(sq > 0){
    out.push(['Shingles', Math.ceil(sq * 3) + ' bundles (' + sq + ' sq)']);
    out.push(['Synthetic underlayment', Math.ceil(sq) + ' sq']);
  }
  if(eave || valley) out.push(['Ice &amp; water (eaves + valleys)', '~' + Math.ceil(eave + valley) + ' ft']);
  if(eave || rake) out.push(['Starter', '~' + Math.ceil(eave + rake) + ' ft']);
  if(rake) out.push(['Drip edge (rakes)', '~' + Math.ceil(rake) + ' ft']);
  if(eave) out.push(['Gutter apron (eaves)', '~' + Math.ceil(eave) + ' ft']);
  if(ridge || hip) out.push(['Hip &amp; ridge cap', '~' + Math.ceil(ridge + hip) + ' ft']);
  if(ridge) out.push(['Ridge vent', '~' + Math.ceil(ridge) + ' ft']);
  return out;
}
/* the marked roof map, printed exactly where the marks were tapped */
function woMapHtml(map){
  if(!map || !map.src) return '';
  var marks = (map.marks || []).map(function(m){
    return '<span style="position:absolute;left:' + Number(m.x).toFixed(1) + '%;top:' + Number(m.y).toFixed(1) +
      '%;transform:translate(-50%,-50%);background:' + (m.c || '#C8202E') + ';color:#fff;font:800 9pt Arial,sans-serif;' +
      'padding:2px 6px;border-radius:5px;white-space:nowrap;border:1.5px solid #fff;">' + woEsc(m.t) + '</span>';
  }).join('');
  return '<div class="wo-map" contenteditable="false" style="position:relative;display:inline-block;width:100%;max-width:640px;">' +
    '<img src="' + woEsc(map.src) + '" alt="Roof map" style="width:100%;display:block;border-radius:6px;">' + marks + '</div>';
}

function woBody(pr, crew, rates, catalog, opts){
  opts = opts || {};
  var es = !!opts.spanish;
  function L(en, sp){ return en + (es && sp ? ' <span style="color:#777;font-weight:600;">/ ' + sp + '</span>' : ''); }
  var isRoof = crew.trade === 'Roofing';
  var _c = woClient(pr);
  var ms = (typeof parseCkAll === 'function' ? (parseCkAll(pr).meas || {}) : {});
  var sq = woNum(opts.squares || ms.sq);
  function tel(p){
    var d = String(p || '').replace(/[^\d+]/g, '');
    return d ? '<a href="tel:' + woEsc(d) + '">' + woEsc(p) + '</a>' : woVal('');
  }
  function woFact(k, v, sub){
    return '<td style="border:2px solid #C8202E;border-radius:8px;padding:8px 10px;text-align:center;width:33%;vertical-align:top;">' +
      '<div style="font-size:8pt;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#666;">' + k + '</div>' +
      '<div style="font-size:20pt;font-weight:800;color:#9c1822;line-height:1.15;">' + v + '</div>' +
      (sub ? '<div style="font-size:9pt;color:#555;">' + sub + '</div>' : '') + '</td>';
  }
  var maps = _c.address ? ' &nbsp;<a href="https://maps.google.com/?q=' + encodeURIComponent(_c.address) + '">' + L('Open in Maps', 'Abrir mapa') + '</a>' : '';
  var out = '' +
  '<h2 class="sec">' + L('Work Order', 'Orden de trabajo') + ' ' + woEsc(opts.wo_number || '') + '</h2>' +
  '<table class="meta">' +
    woRow(L('Start', 'Inicio'), (opts.scheduled_on ? '<b>' + woEsc(commDate(opts.scheduled_on)) + '</b>' : woVal('')) +
      ' &nbsp;<span style="font-size:9pt;color:#666;">' + L('weather permitting', 'si el clima lo permite') + '</span>') +
    woRow(L('Job', 'Trabajo'), '<b>' + woVal(_c.address) + '</b>' + maps) +
    woRow(L('Homeowner', 'Dueno'), woVal(_c.name) + ' &nbsp; ' + tel(_c.phone)) +
    woRow(L('Crew', 'Cuadrilla'), woVal(crew.legal_name || crew.name) + (crew.contact_name ? ' &#183; ' + woEsc(crew.contact_name) : '') +
      ' &nbsp; ' + tel(crew.contact_phone)) +
    woRow(L('Issued', 'Emitida'), woEsc(opts.issued || '')) +
  '</table>';

  if(isRoof){
    out += '<table style="width:100%;border-collapse:separate;border-spacing:6px;margin:8px 0;"><tr>' +
      woFact(L('Squares', 'Cuadros'), sq > 0 ? woEsc(sq) : woVal(''), ms.pitch ? woEsc(ms.pitch) : '') +
      woFact(L('Shingle', 'Teja'), woVal(opts.shingle), opts.drip ? L('drip edge', 'goteron') + ': ' + woEsc(opts.drip) : '') +
      woFact(L('Tear off', 'Quitar'), woVal(opts.layers), L('layers to the boards', 'capas hasta las tablas')) +
    '</tr></table>';
  }

  out += '<h2 class="sec">' + L('The job', 'El trabajo') + '</h2>' +
  '<div class="descbox">' + (opts.scope ? woEsc(opts.scope).replace(/\n/g, '<br>')
     : '<span class="ph">[describe exactly what this crew is to do]</span>') + '</div>';

  /* pay: the booking's lines (qty x this crew's rate). No lines -> 556's per-unit list, which
     also carries the production wording ("handled by the office") when rates were not read. */
  var pay = woPayLines(opts.lines);
  if(rates && pay.rows.length){
    out += '<h2 class="sec">' + L('Pay', 'Pago') + '</h2>' +
      '<table class="items"><thead><tr><th>' + L('Line', 'Concepto') + '</th><th class="price">' + L('Qty', 'Cant.') +
      '</th><th class="price">' + L('Rate', 'Tarifa') + '</th><th class="price">' + L('Amount', 'Total') + '</th></tr></thead><tbody>' +
      pay.rows.map(function(r){
        return '<tr><td>' + woEsc(r.name) + '</td><td class="price">' + woEsc(r.qty) + ' ' + woEsc(r.unit || '') +
          '</td><td class="price">' + woMoney(r.rate) + '</td><td class="price">' + woMoney(r.amount) + '</td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><td colspan="3" style="text-align:right;font-weight:800;">' + L('Booked total', 'Total reservado') +
      '</td><td class="price" style="font-weight:800;">' + woMoney(pay.total) + '</td></tr></tfoot></table>' +
      '<p class="mut">' + L('Anything extra: photo it and call before you do it. Cardinal OKs it, then it is added.',
        'Algo extra: tome foto y llame antes de hacerlo. Cardinal lo aprueba y se agrega.') + '</p>';
  }else{
    out += '<h2 class="sec">' + L('Pay', 'Pago') + '</h2>' + woLaborRows(rates, catalog).html;
  }

  if(isRoof){
    var mats = woMaterials(ms, sq);
    out += '<h2 class="sec">' + L('Materials &amp; delivery', 'Materiales y entrega') + '</h2>' +
      '<table class="meta">' +
      (opts.shingle ? woRow(L('Shingle color', 'Color de teja'), '<b>' + woEsc(opts.shingle) + '</b>') : '') +
      (opts.drip ? woRow(L('Drip edge / apron', 'Goteron / apron'), '<b>' + woEsc(opts.drip) + '</b>') : '') +
      mats.map(function(m){ return woRow(m[0], m[1]); }).join('') +
      woRow(L('Delivery', 'Entrega'), '<span class="ph">[day &#183; where to stage it]</span>') +
      woRow(L('Debris', 'Basura'), woVal(opts.debris)) +
      '</table>';
  }

  var map = woMapHtml(opts.map);
  if(map) out += '<h2 class="sec">' + L('Roof map', 'Mapa del techo') + '</h2>' + map;

  if(isRoof){
    var steps = woPhotoSteps(opts.photos);
    /* data-wo-photos is what the crew's phone link (1522) reads to lock Complete until every
       checkpoint has a photo. Keep it a JSON array of {en, es}. */
    out += '<h2 class="sec">' + L('Photos to take', 'Fotos que tomar') + '</h2>' +
      '<p style="font-size:9.5pt;margin:2px 0 6px;">' + L('Take each one before the next step covers it. Found damage? Photo it and call before you fix it.',
        'Tome cada una antes de que el siguiente paso la tape. Encontro dano? Tome foto y llame antes de repararlo.') + '</p>' +
      '<ol class="wo-photos" data-wo-photos="' + woEsc(JSON.stringify(steps)) + '" style="margin:0;padding-left:20px;font-size:10pt;">' +
      steps.map(function(s){ return '<li>' + woEsc(s.en) + (es && s.es ? ' <span style="color:#777;">/ ' + woEsc(s.es) + '</span>' : '') + '</li>'; }).join('') +
      '</ol>';
  }

  out += '<h2 class="sec">' + L('Notes to crew', 'Notas') + '</h2>' + woNotes(pr) +
  ((isRoof && opts.closeout) ? '<h2 class="sec">' + L('Post-job closeout', 'Al terminar') + '</h2>' + woCloseout() : '') +
  '<h2 class="sec">Sign-off</h2>' +
  '<table class="meta">' +
    woRow('Cardinal', '<span class="ph">[signature]</span> &nbsp;&nbsp; Date <span class="ph">[date]</span>') +
    woRow(woEsc(crew.contact_name || crew.name || 'Crew'), '<span class="ph">[signature]</span> &nbsp;&nbsp; Date <span class="ph">[date]</span>') +
  '</table>';
  return out;
}

