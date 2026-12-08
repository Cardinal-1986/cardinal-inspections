// /api/crew-wo.js - build 1522: the crew's phone link for a work order.
// GET  /api/crew-wo?t=<crew_token>  -> the crew's copy of the work order + a checkpoint panel:
//        one photo per checkpoint (the document's data-wo-photos list), the actual counts, Complete.
// POST /api/crew-wo?t=<crew_token>  JSON {action:'photo', i, data:'data:image/jpeg;base64,...'}
//                                     JSON {action:'complete', counts:'...'}
// Complete is refused (409) until every checkpoint has a photo - enforced HERE, not only by the
// disabled button. The token is the only credential: it reaches exactly one crew_work_orders row,
// and this route uses the service role server-side (no key ever reaches the phone).
// Requires SUPABASE_SERVICE_ROLE_KEY and crew_wo_link_1522.sql.
// Build 1524: every checkpoint photo is ALSO a project_photos row (source 'camera', the checkpoint as its
// caption, the crew as taken_by), saved under projects/<project>/ - so it shows on the job in Perch and the
// CRM with every other photo, and counts as 'the crew has started'. checkpoint_photos stays the lock record
// for Complete. A retake replaces the earlier row.
// perch 31: the crew camera (deck page 4). The top of the page: address, job type, the client's first name, Your name,
// Take photos / Choose from my phone, the shot list with NEXT SHOT. A camera photo carries its proof stamp (taken_at,
// lat/lng/accuracy, heading_deg - perch 2's columns; received_at is the database trigger's); a phone-picked photo is
// source 'library' with no stamp. The phone keeps every photo in a queue (IndexedDB) until it is in, so a retry sends
// the same qid: a photo already saved under it is not saved twice. Photos after the list is done are extra job photos.

const SUPABASE_URL = 'https://yipslubcptjoarblzbpl.supabase.co';
const TOKEN_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PHOTO = 3 * 1024 * 1024;   // bytes after decoding; the phone shrinks to ~1280px first
const CLOSED = ['void', 'superseded'];

function unesc(s) {
  return String(s || '').replace(/&quot;/g, '"').replace(/&#39;|&#039;|&#x27;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
/* the checkpoints the booking sheet wrote into the document (1521's data-wo-photos) */
export function checkpointsOf(html) {
  const m = /data-wo-photos="([^"]*)"/.exec(String(html || ''));
  if (!m) return [];
  try {
    const a = JSON.parse(unesc(m[1]));
    return Array.isArray(a) ? a.filter(s => s && s.en).map(s => ({ en: String(s.en), es: String(s.es || '') })) : [];
  } catch (_) { return []; }
}
/* 1524: a roofing checkpoint lands on Perch's roofing shot list (perch/index.html SHOTS.Roofing, keys
   'roofing.' + slug(label)). First match wins, so 'Ridge vent slot' is a ridge shot, not a vent. Anything
   unmatched, and every non-roofing work order, keeps its caption and no shot key - never guessed at. */
const ROOF_SHOTS = [
  [/^\s*(finished|clean)/i, 'roofing.finished-all-slopes', 'after'],
  [/before you start|old roof|every side/i, 'roofing.old-roof-all-slopes', 'before'],
  [/ridge/i, 'roofing.ridge', 'build'],
  [/chimney|flashing/i, 'roofing.flashing-chimney', 'build'],
  [/vent|boot|pipe/i, 'roofing.vents-and-boots', 'build'],
  [/ice|underlayment|felt|synthetic/i, 'roofing.underlayment', 'build'],
  [/deck|tear|rafter|board|osb|sheath|layer/i, 'roofing.decking-after-tear-off', 'build']
];
export function shotFor(trade, label) {
  if (!/roof/i.test(String(trade || ''))) return { shot_key: null, stage_mark: null };
  for (const [rx, key, mark] of ROOF_SHOTS) if (rx.test(String(label || ''))) return { shot_key: key, stage_mark: mark };
  return { shot_key: null, stage_mark: null };
}
/* perch 31: the proof stamp. A camera photo keeps the phone's time (a queued photo is sent later; the time it was TAKEN
   is the stamp) when it is sane - not over 10 minutes ahead, not over 14 days old - else the time it arrived. A place
   needs both lat and lng; the heading is 0-360 (360 is north). A photo from the phone's library carries no stamp at
   all, whatever the phone sent. received_at is never taken from the phone: the database's trigger sets it. */
export function stampOf(b, now) {
  now = now || new Date();
  if (b && b.source === 'library') return { source: 'library', taken_at: null, lat: null, lng: null, place_accuracy_m: null, heading_deg: null };
  const s = (b && b.stamp && typeof b.stamp === 'object') ? b.stamp : {};
  const num = (v, lo, hi) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
  const t = Date.parse(String(s.taken_at || '')), n = now.getTime();
  const sane = !isNaN(t) && t <= n + 10 * 6e4 && t >= n - 14 * 864e5;
  let lat = num(s.lat, -90, 90), lng = num(s.lng, -180, 180);
  if (lat === null || lng === null) { lat = null; lng = null; }
  const h = num(s.heading, 0, 360);
  return { source: 'camera', taken_at: new Date(sane ? t : n).toISOString(), lat, lng,
    place_accuracy_m: lat === null ? null : num(s.acc, 0, 100000), heading_deg: h === null ? null : (Math.round(h * 10) / 10) % 360 };
}
export function cleanWho(v) { return String(v || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40); }
export function firstName(name) {
  let n = String(name || '').trim();
  if (n.indexOf(',') !== -1) n = n.split(',')[1].trim();
  return (n.split(/[\s&\/]+/)[0] || '').replace(/[^A-Za-z\u00C0-\u024F'-]/g, '').slice(0, 30);
}
export function jobType(title) {   /* 'Work Order — Roofing — <name>' -> 'Roofing' */
  const p = String(title || '').split(/\s+[\u2014\u2013-]\s+/);
  return p.length > 1 && /work order/i.test(p[0]) ? p[1].trim().slice(0, 40) : '';
}
const QID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function missing(steps, photos) {
  const have = new Set((photos || []).map(p => Number(p.i)));
  return steps.map((_, i) => i).filter(i => !have.has(i));
}
/* 1530 (Theo 7 Dec, "Go"): the link's life. It reads from the moment it is texted; photos and Complete open on
   the scheduled day (Dayton's date; no date set = open); it stops opening 7 days after Complete; Turn off in the
   CRM clears crew_token, and a work order given to another crew is 'superseded' - both end the link outright. */
const KEEP_DAYS = 7;
export function today(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now || new Date());
}
export function opensOn(wo, now) {
  const d = String((wo && wo.scheduled_on) || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && today(now) < d ? d : '';
}
export function linkEnded(wo, now) {
  if (!wo || wo.status !== 'completed') return false;
  const at = wo.completed_at ? Date.parse(wo.completed_at) : (wo.completed_on ? Date.parse(wo.completed_on + 'T23:59:59Z') : NaN);
  return !isNaN(at) && ((now || new Date()).getTime() - at) > KEEP_DAYS * 864e5;
}
function niceDay(d) {
  const p = d.split('-').map(Number), dt = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12));
  return { en: dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }),
           es: dt.toLocaleDateString('es-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) };
}
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* perch 31: the crew page is two blocks around the work order. TOP (#crWoCam, right after <body>): the job (address,
   job type, the client's first name), Your name, the shot list with NEXT SHOT, Take photos / Choose from my phone, the
   send queue and the last photo's stamp. BOTTOM (#crWoCrew, where 1522 put it): every checkpoint with its own button,
   the counts and Complete. One script drives both: crewPage(), a real function serialised into the page, so it can be
   read, linted and tested as code. Black ground, white ink, yellow main button, 64px+ targets - a roof at noon. */
function panel(t, wo, steps, wait, job) {
  const cps = wo.checkpoint_photos || [];
  const done = cps.map(p => Number(p.i));
  const lib = cps.filter(p => p.source === 'library').map(p => Number(p.i));
  const w = wait ? niceDay(wait) : null;
  const state = JSON.stringify({ t, steps, done, lib, completed: wo.status === 'completed', wait: w, job: job || {} }).replace(/</g, '\\u003c');
  const j = job || {};
  const btn = 'display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:72px;margin:10px 0 0;border-radius:14px;' +
    'cursor:pointer;font-weight:800;font-size:21px;line-height:1.15;text-align:center;padding:8px 12px;box-sizing:border-box;';
  const top = '<div id="crWoCam" style="max-width:720px;margin:0 auto;padding:16px 16px 18px;background:#000;color:#fff;' +
    'font:17px/1.4 \'Segoe UI\',-apple-system,Roboto,Arial,sans-serif;border-bottom:4px solid #FFD000;">' +
    '<div style="font-size:13px;font-weight:800;letter-spacing:.08em;color:#FFD000;text-transform:uppercase;">Cardinal crew link</div>' +
    '<div id="crWoAddr" style="font-size:24px;font-weight:800;line-height:1.2;margin:4px 0 2px;">' + esc(j.addr || ('Work order ' + (wo.wo_number || ''))) + '</div>' +
    '<div id="crWoJob" style="font-size:17px;color:#e6e6e6;">' + esc([j.type, j.first ? 'Client: ' + j.first : ''].filter(Boolean).join(' · ')) + '</div>' +
    '<label for="crWoName" style="display:block;font-weight:800;margin:14px 0 4px;">Your name <span style="color:#bdbdbd;font-weight:600;">/ Su nombre</span></label>' +
    '<input id="crWoName" autocomplete="name" maxlength="40" placeholder="First and last name" style="width:100%;box-sizing:border-box;min-height:56px;' +
    'font:inherit;font-size:19px;padding:10px 14px;border:3px solid #fff;border-radius:12px;background:#111;color:#fff;">' +
    '<div id="crWoShots" style="margin:16px 0 0;font-size:18px;font-weight:800;"></div>' +
    '<div id="crWoNext" style="margin:6px 0 0;padding:12px 14px;border-radius:12px;background:#FFD000;color:#000;font-size:19px;font-weight:800;line-height:1.25;"></div>' +
    '<div id="crWoBtns">' +
    '<label id="crWoTakeBtn" style="' + btn + 'background:#FFD000;color:#000;border:3px solid #FFD000;">Take photos' +
    '<span style="font-size:15px;font-weight:700;">Tomar fotos</span>' +
    '<input id="crWoTake" type="file" accept="image/*" capture="environment" style="display:none"></label>' +
    '<label id="crWoPickBtn" style="' + btn + 'background:#000;color:#fff;border:3px solid #fff;">Choose from my phone' +
    '<span style="font-size:15px;font-weight:700;">Elegir del teléfono (sin sello)</span>' +
    '<input id="crWoPick" type="file" accept="image/*" multiple style="display:none"></label></div>' +
    '<div id="crWoWarn" role="status" style="margin:10px 0 0;color:#FFD000;font-weight:700;"></div>' +
    '<div id="crWoGps" style="margin:10px 0 0;font-size:15px;color:#e6e6e6;"></div>' +
    '<div id="crWoQ" role="status" style="margin:12px 0 0;padding:12px 14px;border:2px solid #fff;border-radius:12px;font-weight:700;">' +
    'Photos save on your phone and send when you have signal. <span style="color:#bdbdbd;">/ Las fotos se guardan en su teléfono y se envían cuando haya señal.</span></div>' +
    '<button id="crWoRetry" type="button" hidden style="width:100%;min-height:60px;margin:10px 0 0;border:3px solid #fff;border-radius:12px;background:#000;color:#fff;font-weight:800;font-size:18px;">Retry now / Reintentar</button>' +
    '<div id="crWoBad"></div>' +
    '<div id="crWoStamp" style="margin:12px 0 0;font-size:15px;color:#e6e6e6;"></div></div>';
  const add = '<div id="crWoCrew" style="max-width:720px;margin:28px auto 60px;padding:16px;border:2px solid #C8202E;border-radius:12px;' +
    'font:16px/1.45 \'Segoe UI\',-apple-system,Roboto,Arial,sans-serif;color:#1d1d1f;background:#fff;">' +
    '<h2 style="margin:0 0 4px;font-size:20px;">Photos &amp; Complete <span style="color:#555;font-weight:600;">/ Fotos y terminar</span></h2>' +
    '<p style="margin:0 0 10px;">Take each photo before the next step covers it. <b>Found damage? Photo it and call before you fix it.</b><br>' +
    '<span style="color:#555;">Tome cada foto antes de que el siguiente paso la tape. Encontro dano? Tome foto y llame antes de repararlo.</span></p>' +
    '<ol id="crWoSteps" style="padding-left:22px;margin:0;"></ol>' +
    '<label for="crWoCounts" style="display:block;font-weight:700;margin:14px 0 4px;">Actual counts <span style="color:#555;font-weight:600;">/ Cantidades reales</span></label>' +
    '<textarea id="crWoCounts" rows="3" placeholder="Squares, sheets of decking replaced, extra layers..." ' +
    'style="width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid #888;border-radius:8px;"></textarea>' +
    '<div id="crWoWhy" style="color:#8a4f00;margin:10px 0 6px;font-weight:700;"></div>' +
    '<button id="crWoDone" disabled style="width:100%;min-height:60px;border:0;border-radius:10px;background:#C8202E;color:#fff;font-weight:800;font-size:18px;">Complete / Terminado</button>' +
    '<div id="crWoMsg" style="margin-top:8px;font-weight:700;"></div></div>' +
    '<script>(function(){var S=' + state + ';var L=null;(' + crewPage.toString() + ')(S);})();</script>';
  return { top, add };
}

/* runs on the crew's phone. Self-contained: it may use nothing from this module. */
function crewPage(S) {
  var d = document, $ = function (id) { return d.getElementById(id); };
  var L = $('crWoSteps'), B = $('crWoDone'), W = $('crWoWhy'), M = $('crWoMsg');
  var NAMEK = 'cardinal-crew-name', DBN = 'cardinal-crew-queue', PLACE_MS = +window.CREW_PLACE_MS || 15000;
  var BACK = [3000, 10000, 30000, 60000];
  var Q = [], busy = false, timer = null, FIX = null, HEAD = null, geoOn = false, compOn = false, LAST = null, WARN = [];
  var DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  S.lib = S.lib || [];
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function has(i) { return S.done.indexOf(i) !== -1; }
  function live() { return Q.filter(function (q) { return !q.bad; }); }
  function waiting(i) { return Q.some(function (q) { return !q.bad && !q.extra && q.i === i; }); }
  function nextShot(skip) {
    for (var i = 0; i < S.steps.length; i++) if (!has(i) && !waiting(i) && (!skip || skip.indexOf(i) === -1)) return i;
    return -1;
  }
  function dir(h) { return DIRS[Math.round((((h % 360) + 360) % 360) / 45) % 8]; }
  function when(iso) { try { return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(iso); } }
  function hm(iso) { try { return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(iso); } }
  function place(s) { return Math.abs(s.lat).toFixed(5) + (s.lat >= 0 ? ' N, ' : ' S, ') + Math.abs(s.lng).toFixed(5) + (s.lng >= 0 ? ' E' : ' W') + (s.acc ? ' (±' + Math.round(s.acc) + ' m)' : ''); }
  function qid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    var b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var x = Array.prototype.map.call(b, function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
    return x.slice(0, 8) + '-' + x.slice(8, 12) + '-' + x.slice(12, 16) + '-' + x.slice(16, 20) + '-' + x.slice(20);
  }
  function nameVal() { var n = $('crWoName'); return n ? String(n.value || '').trim().slice(0, 40) : ''; }

  /* the queue on this phone (IndexedDB; in memory if the phone has none). A photo leaves it only once Cardinal has it. */
  var DBP = null;
  function db() {
    if (DBP) return DBP;
    DBP = new Promise(function (ok) {
      try {
        if (!window.indexedDB) return ok(null);
        var r = indexedDB.open(DBN, 1);
        r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('q')) r.result.createObjectStore('q', { keyPath: 'id' }); };
        r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); }; r.onblocked = function () { ok(null); };
      } catch (e) { ok(null); }
    });
    return DBP;
  }
  function tx(mode, fn) {
    return db().then(function (x) {
      if (!x) return false;
      return new Promise(function (ok) {
        try { var t = x.transaction('q', mode), out = {}; fn(t.objectStore('q'), out);
          t.oncomplete = function () { ok(out.v === undefined ? true : out.v); }; t.onerror = t.onabort = function () { ok(false); };
        } catch (e) { ok(false); }
      });
    });
  }
  function save(q) { var c = {}; for (var k in q) if (k.charAt(0) !== '_') c[k] = q[k]; return tx('readwrite', function (s) { s.put(c); }); }
  function drop(id) { return tx('readwrite', function (s) { s.delete(id); }); }
  function loadQ() { return tx('readonly', function (s, out) { var r = s.getAll(); r.onsuccess = function () { out.v = r.result || []; }; }); }

  function readURL(file) {
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = function () { no(new Error('the phone could not read the photo')); }; r.readAsDataURL(file); });
  }
  function shrink(file) {
    var c = d.createElement('canvas'), g = null;
    try { g = c.getContext && c.getContext('2d'); } catch (e) { g = null; }
    return readURL(file).then(function (url) {
      if (!g) { if (/^data:image\/jpeg;base64,/.test(url)) return url; throw new Error('the phone could not open the photo'); }
      return new Promise(function (ok, no) {
        var im = new Image();
        im.onload = function () { var k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
          g.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.8)); };
        im.onerror = function () { no(new Error('the phone could not open the photo')); };
        im.src = url;
      });
    });
  }
  function post(body) {
    return fetch(location.pathname + '?t=' + encodeURIComponent(S.t), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j; }); });
  }

  /* the place and the heading: the place is asked for on the first tap (or at once if Location is already allowed);
     the compass listens from the start (an iPhone asks on the first tap) */
  function geoStart() {
    if (geoOn || !navigator.geolocation) return; geoOn = true;
    try {
      navigator.geolocation.watchPosition(function (g) {
        FIX = { lat: g.coords.latitude, lng: g.coords.longitude, acc: g.coords.accuracy, at: Date.now() };
        var now = Date.now(), any = false;
        Q.forEach(function (q) { if (q.placeBy && q.stamp && q.stamp.lat == null && now <= q.placeBy) { q.stamp.lat = FIX.lat; q.stamp.lng = FIX.lng; q.stamp.acc = FIX.acc; q.placeBy = 0; save(q); any = true; } });
        paint(); if (any) drain();
      }, function (e) {
        if (e && e.code === 1) geoOn = false;
        Q.forEach(function (q) { if (q.placeBy) { q.placeBy = 0; save(q); } });
        paint(); drain();
      }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 30000 });
    } catch (e) { geoOn = false; }
  }
  function onOri(e) {
    var h = null;
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) h = e.webkitCompassHeading;
    else if (e.absolute && typeof e.alpha === 'number') h = (360 - e.alpha) % 360;
    if (h != null) { var first = !HEAD; HEAD = { deg: Math.round(h) % 360, at: Date.now() }; if (first) paintGps(); }
  }
  /* listening costs nothing where nothing is allowed; an iPhone (requestPermission) starts sending after the first tap */
  var heard = false;
  function compStart(tap) {
    if (!heard) { heard = true; window.addEventListener('deviceorientationabsolute', onOri); window.addEventListener('deviceorientation', onOri); }
    var DOE = window.DeviceOrientationEvent;
    if (tap && !compOn && DOE && typeof DOE.requestPermission === 'function') { compOn = true; DOE.requestPermission().catch(function () { compOn = false; }); }
  }

  /* a photo in: the stamp is taken now (the moment it came back from the camera), then it joins the queue */
  function stampNow(src) {
    if (src === 'library') return null;
    var now = Date.now(), s = { taken_at: new Date(now).toISOString(), lat: null, lng: null, acc: null, heading: null };
    if (FIX && now - FIX.at < 60000) { s.lat = FIX.lat; s.lng = FIX.lng; s.acc = FIX.acc; }
    if (HEAD && now - HEAD.at < 60000) s.heading = HEAD.deg;
    return s;
  }
  function warn(m) { if (WARN.indexOf(m) === -1) WARN.push(m); }
  function add(files, src, i0) {
    var list = Array.prototype.slice.call(files || []); if (!list.length) return;
    var who = nameVal(), taken = [], chain = Promise.resolve(), nx = nextShot();
    WARN = [];
    if (!who) warn('Add your name above so Cardinal knows who took it. / Escriba su nombre arriba.');
    list.forEach(function (f, n) {
      var st = stampNow(src), i = (i0 != null && n === 0) ? i0 : nextShot(taken);
      /* the shot check: it warns, it never stops a photo */
      if (i0 != null && n === 0) {
        if (nx !== -1 && nx < i0 && !has(i0)) warn('Skipped: "' + S.steps[nx].en + '". Take it before it is covered. / Falta: ' + (S.steps[nx].es || S.steps[nx].en) + '.');
        if (has(i0)) warn('This replaces the earlier photo of "' + S.steps[i0].en + '". / Reemplaza la foto anterior.');
      }
      if (i === -1) warn(S.steps.length ? 'Shot list done: this is an extra photo on the job. / Foto extra.' : 'This work order has no shot list: the photo goes on the job. / La foto va al trabajo.');
      if (src === 'library') warn('Added from phone, not stamped. Cardinal will see that. / Agregada del teléfono, sin sello.');
      else if (st.lat == null) warn('No GPS yet: turn on Location. The place is added if the phone finds it in a few seconds. / Sin GPS: active la ubicación.');
      if (i !== -1) taken.push(i);
      chain = chain.then(function () { return shrink(f); }).then(function (data) {
        var q = { id: qid(), t: S.t, i: i === -1 ? null : i, extra: i === -1, source: src, stamp: st, who: who, data: data, at: Date.now(),
          tries: 0, next: 0, err: '', bad: false, placeBy: (src === 'camera' && st.lat == null && navigator.geolocation) ? Date.now() + PLACE_MS : 0 };
        Q.push(q); paint();
        return save(q).then(function (ok) { if (!ok) q._mem = true; });
      }).catch(function (e) { warn('A photo could not be read: ' + e.message + '. Take it again. / Tome la foto otra vez.'); });
    });
    paint();
    chain.then(function () { paint(); drain(); });
  }

  /* the sender: one photo at a time, oldest first; no signal = try again later; a refusal is kept with Retry */
  function due(q, now) { return !q.bad && !(q.next > now) && !(q.placeBy && q.placeBy > now); }
  function later() {
    clearTimeout(timer); timer = null;
    var t = Infinity; Q.forEach(function (x) { if (!x.bad) t = Math.min(t, Math.max(x.next || 0, x.placeBy || 0)); });
    if (t < Infinity) timer = setTimeout(drain, Math.max(500, t - Date.now()));
  }
  function drain() {
    if (busy) return;
    if (navigator.onLine === false) { paint(); return; }
    var now = Date.now(), q = null;
    Q.slice().sort(function (a, b) { return a.at - b.at; }).some(function (x) { if (due(x, now)) { q = x; return true; } return false; });
    if (!q) { later(); paint(); return; }
    busy = true; q._sending = true; paint();
    post({ action: 'photo', i: q.i, extra: q.extra, source: q.source, stamp: q.stamp, who: q.who, qid: q.id, data: q.data }).then(function (j) {
      busy = false; Q = Q.filter(function (x) { return x !== q; }); drop(q.id);
      if (!q.extra && q.i != null && !has(q.i)) S.done.push(q.i);
      if (!q.extra && q.i != null) { S.lib = S.lib.filter(function (k) { return k !== q.i; }); if (q.source === 'library') S.lib.push(q.i); }
      LAST = { stamp: q.stamp, source: q.source, received: j.received_at || new Date().toISOString(), label: q.extra ? 'Extra photo' : S.steps[q.i].en };
      M.textContent = ''; paint(); drain();
    }, function (e) {
      busy = false; q._sending = false; q.tries++;
      if (e.status && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) { q.bad = true; q.err = e.message; }
      else { q.next = Date.now() + BACK[Math.min(q.tries - 1, BACK.length - 1)]; q.err = e.status ? e.message : 'no signal'; }
      save(q); paint(); later();
    });
  }

  function paintGps() {
    var g = $('crWoGps'); if (!g) return;
    var p = FIX ? 'GPS on, within ' + Math.round(FIX.acc || 0) + ' m' : 'GPS: tap Take photos and allow Location / Permita la ubicación';
    g.textContent = p + (HEAD ? ' · facing about ' + dir(HEAD.deg) : '');
  }
  function paint() {
    var n = S.steps.length, got = S.done.filter(function (i) { return i < n; }).length, k = nextShot(), lv = live(), bad = Q.filter(function (q) { return q.bad; });
    var open = !S.wait && !S.completed;
    $('crWoShots').textContent = n ? 'Shot list · ' + got + ' of ' + n + (lv.length ? ' (' + lv.length + ' sending)' : '') : 'No shot list on this work order / Sin lista de fotos';
    var nx = $('crWoNext');
    if (S.completed) nx.textContent = 'Completed / Terminado';
    else if (S.wait) nx.textContent = 'Photos open on the job day, ' + S.wait.en + '. / Las fotos se abren el dia del trabajo, ' + S.wait.es + '.';
    else if (k !== -1) nx.innerHTML = 'NEXT SHOT: ' + esc(S.steps[k].en) + (S.steps[k].es ? '<br><span style="font-weight:700;">SIGUIENTE: ' + esc(S.steps[k].es) + '</span>' : '');
    else nx.textContent = n ? 'All shots taken. More photos go on the job as extras. / Todas las fotos tomadas.' : 'Take photos of the job as you go. / Tome fotos del trabajo.';
    $('crWoBtns').style.display = open ? '' : 'none';
    $('crWoWarn').innerHTML = WARN.map(function (w) { return '<div>' + esc(w) + '</div>'; }).join('');
    paintGps();
    var qb = $('crWoQ');
    if (lv.length) qb.innerHTML = esc(lv.length + (lv.length === 1 ? ' photo' : ' photos') + ' waiting to send') + ' · ' +
      (navigator.onLine === false ? 'no signal: they send when it comes back' : (busy ? 'sending…' : 'trying again soon')) +
      '<br><span style="color:#bdbdbd;">' + esc(lv.length + ' foto' + (lv.length === 1 ? '' : 's') + ' esperando señal') + '</span>' +
      (lv.some(function (q) { return q._mem; }) ? '<br>This phone is full: keep this page open until they send.' : '');
    else qb.innerHTML = 'Photos save on your phone and send when you have signal. <span style="color:#bdbdbd;">/ Las fotos se guardan en su teléfono y se envían cuando haya señal.</span>' + (LAST ? '<br>Every photo is in. / Todas enviadas.' : '');
    $('crWoRetry').hidden = !(lv.length || bad.length);
    $('crWoBad').innerHTML = bad.map(function (q) {
      return '<div style="margin:10px 0 0;padding:10px 12px;border:2px solid #ff6b6b;border-radius:12px;">Could not send: ' + esc(q.err) +
        '<div style="display:flex;gap:8px;margin-top:8px;"><a download="cardinal-photo.jpg" href="' + q.data + '" style="flex:1;min-height:52px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;border-radius:10px;color:#fff;font-weight:800;text-decoration:none;">Save to phone</a>' +
        '<button type="button" data-drop="' + esc(q.id) + '" style="flex:1;min-height:52px;border:2px solid #fff;border-radius:10px;background:#000;color:#fff;font-weight:800;">Remove</button></div></div>';
    }).join('');
    var st = $('crWoStamp');
    if (!LAST) st.textContent = '';
    else if (LAST.source === 'library') st.textContent = 'Last photo (' + LAST.label + '): added from phone, not stamped · received ' + hm(LAST.received);
    else { var s = LAST.stamp || {}; st.textContent = 'Last photo (' + LAST.label + '): ' + when(s.taken_at) + ' · ' + (s.lat != null ? place(s) : 'no GPS') +
      (s.heading != null ? ' · facing about ' + dir(s.heading) : '') + ' · received ' + hm(LAST.received); }
    draw();
  }
  function draw() {
    L.innerHTML = '';
    /* 1529: before the job day the checkpoints read as a list - no photo buttons, Complete shut */
    if (S.wait && !S.completed) {
      S.steps.forEach(function (s) { var li = d.createElement('li'); li.style.margin = '0 0 8px'; li.textContent = s.en + (s.es ? ' / ' + s.es : ''); L.appendChild(li); });
      B.disabled = true; W.textContent = 'Photos and Complete open on the job day, ' + S.wait.en + '. / Las fotos se abren el dia del trabajo, ' + S.wait.es + '.'; return;
    }
    S.steps.forEach(function (s, i) {
      var li = d.createElement('li'); li.style.margin = '0 0 12px';
      li.innerHTML = '<div>' + esc(s.en) + (s.es ? ' <span style="color:#555">/ ' + esc(s.es) + '</span>' : '') + '</div>';
      var lab = d.createElement('label'); lab.setAttribute('data-step', i);
      var wt = waiting(i), ok = has(i);
      lab.style.cssText = 'display:inline-flex;align-items:center;min-height:52px;padding:0 16px;margin-top:4px;border-radius:10px;cursor:pointer;font-weight:800;' +
        (wt ? 'background:#fff4cc;color:#5c4700;' : ok ? 'background:#e6f4ea;color:#1e6b34;' : 'background:#f1ece8;color:#9c1822;');
      lab.textContent = wt ? 'Waiting to send / Esperando señal' : ok ? 'Photo saved / Foto guardada (retake)' + (S.lib.indexOf(i) !== -1 ? ' · from phone, not stamped' : '') : 'Take photo / Tomar foto';
      if (!S.completed) {
        var f = d.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.setAttribute('capture', 'environment'); f.style.display = 'none';
        lab.addEventListener('click', function () { geoStart(); compStart(true); });
        f.addEventListener('change', function () { if (f.files && f.files[0]) add([f.files[0]], 'camera', i); });
        lab.appendChild(f);
      }
      li.appendChild(lab); L.appendChild(li);
    });
    var left = S.steps.filter(function (_, i) { return !has(i); }).length, pend = live().filter(function (q) { return !q.extra; }).length;
    if (S.completed) { B.disabled = true; B.textContent = 'Completed / Terminado'; W.textContent = ''; return; }
    B.disabled = left > 0 || pend > 0;
    W.textContent = left ? left + ' photo' + (left > 1 ? 's' : '') + ' still to take before Complete. / Faltan ' + left + ' foto' + (left > 1 ? 's' : '') + '.'
      : pend ? pend + ' photo' + (pend > 1 ? 's' : '') + ' still sending. Complete opens when they are in. / Fotos enviando.' : '';
  }

  /* wiring */
  var nm = $('crWoName');
  try { nm.value = localStorage.getItem(NAMEK) || ''; } catch (e) {}
  nm.addEventListener('input', function () { try { localStorage.setItem(NAMEK, nm.value.trim().slice(0, 40)); } catch (e) {} });
  [['crWoTakeBtn', 'crWoTake', 'camera'], ['crWoPickBtn', 'crWoPick', 'library']].forEach(function (x) {
    var lab = $(x[0]), inp = $(x[1]);
    lab.addEventListener('click', function () { if (x[2] === 'camera') { geoStart(); compStart(true); } });
    inp.addEventListener('change', function () { var fs = inp.files ? Array.prototype.slice.call(inp.files) : []; inp.value = ''; add(fs, x[2]); });
  });
  $('crWoRetry').addEventListener('click', function () { Q.forEach(function (q) { q.bad = false; q.next = 0; q.err = ''; q.placeBy = 0; save(q); }); drain(); });
  $('crWoBad').addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-drop]') : null; if (!b) return;
    var id = b.getAttribute('data-drop'); Q = Q.filter(function (q) { return q.id !== id; }); drop(id); paint();
  });
  B.addEventListener('click', function () {
    if (B.disabled) return; B.disabled = true;
    post({ action: 'complete', counts: $('crWoCounts').value }).then(function () { S.completed = true; M.style.color = '#1e6b34'; M.textContent = 'Sent to Cardinal. Thank you! / Enviado. Gracias!'; paint(); })
      .catch(function (e) { M.style.color = '#c8202e'; M.textContent = e.message; paint(); });
  });
  window.addEventListener('online', drain);
  window.addEventListener('offline', paint);
  d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'visible') drain(); });
  setInterval(drain, 30000);
  compStart(false);
  try { if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(function (p) { if (p.state === 'granted') geoStart(); }, function () {}); } catch (e) {}
  paint();
  loadQ().then(function (items) {
    (Array.isArray(items) ? items : []).forEach(function (q) { if (q.t === S.t && !Q.some(function (x) { return x.id === q.id; })) Q.push(q); });
    paint(); drain();
  });
}

async function rowFor(H, t) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/crew_work_orders?crew_token=eq.${t}` +
    '&select=id,wo_number,status,report_id,checkpoint_photos,project_id,crew_id,scheduled_on,completed_at,completed_on&limit=1', { headers: H });
  if (!r.ok) throw new Error('lookup failed');
  const rows = await r.json();
  return rows[0] || null;
}
async function docOf(H, reportId) {
  if (!reportId) return { html: '', title: '' };
  const r = await fetch(`${SUPABASE_URL}/rest/v1/inspection_reports?id=eq.${reportId}&select=html,title&limit=1`, { headers: H });
  if (!r.ok) throw new Error('document lookup failed');
  const rows = await r.json();
  return { html: (rows[0] && rows[0].html) || '', title: (rows[0] && rows[0].title) || '' };
}
async function jobOf(H, projectId) {   /* perch 31: never fatal - the page opens without its header */
  if (!projectId) return { addr: '', first: '' };
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?id=eq.${projectId}&select=name,address,street,city&limit=1`, { headers: H });
    if (!r.ok) return { addr: '', first: '' };
    const p = (await r.json())[0] || {};
    const addr = String(p.address || [p.street, p.city].filter(Boolean).join(', ') || '').trim();
    return { addr: addr.slice(0, 120), first: firstName(p.name) };
  } catch (_) { return { addr: '', first: '' }; }
}
async function crewName(H, crewId) {
  if (!crewId) return '';
  const r = await fetch(`${SUPABASE_URL}/rest/v1/crews?id=eq.${crewId}&select=name&limit=1`, { headers: H });
  if (!r.ok) return '';
  const rows = await r.json();
  return (rows[0] && rows[0].name) || '';
}
async function patch(H, id, body) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/crew_work_orders?id=eq.${id}`, {
    method: 'PATCH', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, H),
    body: JSON.stringify(body) });
  if (!r.ok) throw new Error('save failed');
}

export default async function handler(req, res) {
  const t = String((req.query && req.query.t) || '');
  if (!TOKEN_RX.test(t)) { res.status(400).send('Invalid link'); return; }
  const srk = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!srk) { res.status(500).send('Not configured'); return; }
  const H = { apikey: srk, Authorization: `Bearer ${srk}` };
  try {
    const wo = await rowFor(H, t);
    if (!wo || CLOSED.indexOf(wo.status) !== -1 || linkEnded(wo)) {   /* 1529: and 7 days after Complete */
      if (req.method === 'POST') res.status(404).json({ error: 'This work order is no longer open.' });
      else res.status(404).send('This work order link is no longer available. Call Cardinal: 937.576.6753');
      return;
    }
    const doc = await docOf(H, wo.report_id);
    const html = doc.html;
    const steps = checkpointsOf(html);

    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex');
      const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';
      const fix = '<style>.howto,#restoreVeil,.items-hint{display:none !important}body{max-width:100%;}</style>';
      let page = String(html || '<p>Work order ' + esc(wo.wo_number) + '</p>');
      const job = Object.assign(await jobOf(H, wo.project_id), { type: jobType(doc.title) });
      const pn = panel(t, wo, steps, opensOn(wo), job);   /* perch 31: { top, add } */
      const add = pn.add;
      page = /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, m => m + viewport + fix) : viewport + fix + page;
      page = /<body[^>]*>/i.test(page) ? page.replace(/<body[^>]*>/i, m => m + pn.top) : pn.top + page;
      const at = page.toLowerCase().lastIndexOf('</body>');
      page = at === -1 ? page + add : page.slice(0, at) + add + page.slice(at);
      res.status(200).send(page);
      return;
    }
    if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

    const b = (req.body && typeof req.body === 'object') ? req.body : (() => { try { return JSON.parse(req.body || '{}'); } catch (_) { return {}; } })();
    if (wo.status === 'completed') { res.status(409).json({ error: 'Already completed.' }); return; }
    const wait = opensOn(wo);   /* 1529: photos and Complete open on the scheduled day */
    if (wait && (b.action === 'photo' || b.action === 'complete')) {
      const d = niceDay(wait);
      res.status(409).json({ error: 'Photos and Complete open on the job day, ' + d.en + '. / Las fotos se abren el dia del trabajo, ' + d.es + '.' });
      return;
    }

    if (b.action === 'photo') {
      const extra = b.extra === true;   /* perch 31: a photo after (or beside) the shot list - on the job, no checkpoint */
      const i = extra ? null : Number(b.i);
      if (!extra && (!Number.isInteger(i) || i < 0 || i >= steps.length)) { res.status(400).json({ error: 'Unknown checkpoint' }); return; }
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
      if (!m) { res.status(400).json({ error: 'Send a JPEG photo' }); return; }
      const bytes = Buffer.from(m[1], 'base64');
      if (!bytes.length || bytes.length > MAX_PHOTO) { res.status(413).json({ error: 'Photo too large' }); return; }
      if (!wo.project_id) { res.status(409).json({ error: 'This work order is not on a job. Call Cardinal.' }); return; }
      const qid = QID_RX.test(String(b.qid || '')) ? String(b.qid).toLowerCase() : '';
      const path = `projects/${wo.project_id}/crew-${wo.id}-${extra ? 'x' : i}-${qid || Date.now()}.jpg`;
      if (qid) {   /* perch 31: the phone tries again after a lost reply - the photo is not saved twice */
        const seen = await fetch(`${SUPABASE_URL}/rest/v1/project_photos?project_id=eq.${wo.project_id}&storage_path=eq.${encodeURIComponent(path)}&select=id,received_at&limit=1`, { headers: H });
        const got = seen.ok ? await seen.json().catch(() => []) : [];
        if (Array.isArray(got) && got.length) {
          let photos = wo.checkpoint_photos || [];
          if (!extra && !photos.some(p => p.path === path)) {
            photos = photos.filter(p => Number(p.i) !== i); photos.push({ i, path, at: new Date().toISOString() });
            await patch(H, wo.id, { checkpoint_photos: photos });
          }
          res.status(200).json({ ok: true, again: true, left: missing(steps, photos).length, received_at: got[0].received_at || null });
          return;
        }
      }
      const up = await fetch(`${SUPABASE_URL}/storage/v1/object/photos/${path}`, {
        method: 'POST', headers: Object.assign({ 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, H), body: bytes });
      if (!up.ok) throw new Error('photo upload failed');
      const old = extra ? [] : (wo.checkpoint_photos || []).filter(p => Number(p.i) === i);
      const at = new Date().toISOString();
      const shot = extra ? { shot_key: null, stage_mark: null } : shotFor(doc.title, steps[i].en);
      const st = stampOf(b);   /* perch 31: the proof stamp (camera) or none (from the phone) */
      const crew = (await crewName(H, wo.crew_id)) || 'Crew', who = cleanWho(b.who);
      const ins = await fetch(`${SUPABASE_URL}/rest/v1/project_photos?select=received_at`, {
        method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=representation' }, H),
        body: JSON.stringify({ project_id: wo.project_id, storage_path: path,
          data: `${SUPABASE_URL}/storage/v1/object/public/photos/${path}`,
          source: st.source, taken_at: st.taken_at, lat: st.lat, lng: st.lng, place_accuracy_m: st.place_accuracy_m, heading_deg: st.heading_deg,
          taken_by: who ? who + ' (' + crew + ')' : crew,
          caption: extra ? 'Crew photo' : 'Crew checkpoint: ' + steps[i].en, section: 'Crew ' + (wo.wo_number || ''),
          shot_key: shot.shot_key, stage_mark: shot.stage_mark }) });
      if (!ins.ok) throw new Error('photo row failed');
      let received = null;   /* the trigger's received_at, read back */
      try { const j = await ins.json(); received = (Array.isArray(j) ? j[0] : j || {}).received_at || null; } catch (_) {}
      if (extra) {
        if (wo.status === 'sent') await patch(H, wo.id, { status: 'in_progress' });
        res.status(200).json({ ok: true, extra: true, left: missing(steps, wo.checkpoint_photos).length, received_at: received });
        return;
      }
      for (const o of old) {   // a retake replaces the earlier photo on the job
        if (o.path) await fetch(`${SUPABASE_URL}/rest/v1/project_photos?project_id=eq.${wo.project_id}&storage_path=eq.${encodeURIComponent(o.path)}`,
          { method: 'DELETE', headers: Object.assign({ Prefer: 'return=minimal' }, H) });
      }
      const photos = (wo.checkpoint_photos || []).filter(p => Number(p.i) !== i);   // a retake replaces the record
      photos.push(st.source === 'library' ? { i, path, at, source: 'library' } : { i, path, at });
      await patch(H, wo.id, Object.assign({ checkpoint_photos: photos }, wo.status === 'sent' ? { status: 'in_progress' } : {}));
      res.status(200).json({ ok: true, left: missing(steps, photos).length, received_at: received });
      return;
    }
    if (b.action === 'complete') {
      // 1526: a work order with no photo checklist must not complete with zero photos
      if (!steps.length) { res.status(409).json({ error: 'This work order has no photo checklist yet. Call Cardinal. / No tiene lista de fotos. Llame a Cardinal.' }); return; }
      const left = missing(steps, wo.checkpoint_photos);
      if (left.length) { res.status(409).json({ error: left.length + ' checkpoint photo(s) still missing.', missing: left }); return; }
      const now = new Date();
      await patch(H, wo.id, { status: 'completed', completed_at: now.toISOString(), completed_on: now.toISOString().slice(0, 10),
        actual_counts: String(b.counts || '').slice(0, 2000) || null });
      res.status(200).json({ ok: true });
      return;
    }
    res.status(400).json({ error: 'Unknown action' });
  } catch (e) {
    if (req.method === 'POST') res.status(500).json({ error: 'Could not save. Try again.' });
    else res.status(500).send('Could not open this work order. Try again.');
  }
}
