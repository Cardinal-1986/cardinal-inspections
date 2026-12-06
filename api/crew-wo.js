// /api/crew-wo.js - build 1522: the crew's phone link for a work order.
// GET  /api/crew-wo?t=<crew_token>  -> the crew's copy of the work order + a checkpoint panel:
//        one photo per checkpoint (the document's data-wo-photos list), the actual counts, Complete.
// POST /api/crew-wo?t=<crew_token>  JSON {action:'photo', i, data:'data:image/jpeg;base64,...'}
//                                     JSON {action:'complete', counts:'...'}
// Complete is refused (409) until every checkpoint has a photo - enforced HERE, not only by the
// disabled button. The token is the only credential: it reaches exactly one crew_work_orders row,
// and this route uses the service role server-side (no key ever reaches the phone).
// Requires SUPABASE_SERVICE_ROLE_KEY and crew_wo_link_1522.sql.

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
export function missing(steps, photos) {
  const have = new Set((photos || []).map(p => Number(p.i)));
  return steps.map((_, i) => i).filter(i => !have.has(i));
}
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function panel(t, wo, steps) {
  const done = (wo.checkpoint_photos || []).map(p => Number(p.i));
  const state = JSON.stringify({ t, steps, done, completed: wo.status === 'completed' }).replace(/</g, '\\u003c');
  return '<div id="crWoCrew" style="max-width:720px;margin:28px auto 60px;padding:16px;border:2px solid #C8202E;border-radius:12px;' +
    'font:15px/1.45 \'Segoe UI\',-apple-system,Roboto,Arial,sans-serif;color:#1d1d1f;background:#fff;">' +
    '<h2 style="margin:0 0 4px;font-size:20px;">Photos &amp; Complete <span style="color:#777;font-weight:600;">/ Fotos y terminar</span></h2>' +
    '<p style="margin:0 0 10px;">Take each photo before the next step covers it. <b>Found damage? Photo it and call before you fix it.</b><br>' +
    '<span style="color:#666;">Tome cada foto antes de que el siguiente paso la tape. Encontro dano? Tome foto y llame antes de repararlo.</span></p>' +
    '<ol id="crWoSteps" style="padding-left:20px;margin:0;"></ol>' +
    '<label style="display:block;font-weight:700;margin:14px 0 4px;">Actual counts <span style="color:#777;font-weight:600;">/ Cantidades reales</span></label>' +
    '<textarea id="crWoCounts" rows="3" placeholder="Squares, sheets of decking replaced, extra layers..." ' +
    'style="width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid #ccc;border-radius:8px;"></textarea>' +
    '<div id="crWoWhy" style="color:#9c5a00;margin:10px 0 6px;"></div>' +
    '<button id="crWoDone" disabled style="width:100%;min-height:52px;border:0;border-radius:10px;background:#C8202E;color:#fff;font-weight:700;font-size:17px;">Complete / Terminado</button>' +
    '<div id="crWoMsg" style="margin-top:8px;font-weight:700;"></div></div>' +
    '<script>(function(){var S=' + state + ';' +
    'var L=document.getElementById("crWoSteps"),B=document.getElementById("crWoDone"),W=document.getElementById("crWoWhy"),M=document.getElementById("crWoMsg");' +
    'function has(i){return S.done.indexOf(i)!==-1;}' +
    'function draw(){L.innerHTML="";S.steps.forEach(function(s,i){var li=document.createElement("li");li.style.margin="0 0 10px";' +
    'li.innerHTML="<div>"+s.en.replace(/</g,"&lt;")+(s.es?" <span style=\\"color:#777\\">/ "+s.es.replace(/</g,"&lt;")+"</span>":"")+"</div>";' +
    'var lab=document.createElement("label");lab.setAttribute("data-step",i);lab.style.cssText="display:inline-flex;align-items:center;min-height:44px;padding:0 14px;margin-top:4px;border-radius:8px;cursor:pointer;font-weight:700;"+(has(i)?"background:#e6f4ea;color:#1e6b34;":"background:#f1ece8;color:#9c1822;");' +
    'lab.textContent=has(i)?"Photo saved / Foto guardada (retake)":"Take photo / Tomar foto";' +
    'var f=document.createElement("input");f.type="file";f.accept="image/*";f.setAttribute("capture","environment");f.style.display="none";' +
    'f.addEventListener("change",function(){if(f.files&&f.files[0])send(i,f.files[0],lab);});lab.appendChild(f);li.appendChild(lab);L.appendChild(li);});' +
    'var left=S.steps.filter(function(_,i){return !has(i);}).length;' +
    'if(S.completed){B.disabled=true;B.textContent="Completed / Terminado";W.textContent="";return;}' +
    'B.disabled=left>0;W.textContent=left?left+" photo"+(left>1?"s":"")+" still to take before Complete. / Faltan "+left+" foto"+(left>1?"s":"")+".":"";}' +
    'function shrink(file){return new Promise(function(ok,no){var r=new FileReader();r.onload=function(){var im=new Image();im.onload=function(){' +
    'var k=Math.min(1,1280/Math.max(im.naturalWidth,im.naturalHeight));var c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);' +
    'c.getContext("2d").drawImage(im,0,0,c.width,c.height);ok(c.toDataURL("image/jpeg",0.8));};im.onerror=no;im.src=r.result;};r.onerror=no;r.readAsDataURL(file);});}' +
    'function post(body){return fetch(location.pathname+"?t="+encodeURIComponent(S.t),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})' +
    '.then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||("HTTP "+r.status));return j;});});}' +
    'function send(i,file,lab){lab.textContent="Uploading... / Subiendo...";shrink(file).then(function(d){return post({action:"photo",i:i,data:d});})' +
    '.then(function(){if(!has(i))S.done.push(i);M.textContent="";draw();}).catch(function(e){M.style.color="#c8202e";M.textContent="Photo did not save: "+e.message+". Try again.";draw();});}' +
    'B.addEventListener("click",function(){if(B.disabled)return;B.disabled=true;post({action:"complete",counts:document.getElementById("crWoCounts").value})' +
    '.then(function(){S.completed=true;M.style.color="#1e6b34";M.textContent="Sent to Cardinal. Thank you! / Enviado. Gracias!";draw();})' +
    '.catch(function(e){M.style.color="#c8202e";M.textContent=e.message;draw();});});draw();})();</script>';
}

async function rowFor(H, t) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/crew_work_orders?crew_token=eq.${t}` +
    '&select=id,wo_number,status,report_id,checkpoint_photos&limit=1', { headers: H });
  if (!r.ok) throw new Error('lookup failed');
  const rows = await r.json();
  return rows[0] || null;
}
async function docHtml(H, reportId) {
  if (!reportId) return '';
  const r = await fetch(`${SUPABASE_URL}/rest/v1/inspection_reports?id=eq.${reportId}&select=html&limit=1`, { headers: H });
  if (!r.ok) throw new Error('document lookup failed');
  const rows = await r.json();
  return (rows[0] && rows[0].html) || '';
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
    if (!wo || CLOSED.indexOf(wo.status) !== -1) {
      if (req.method === 'POST') res.status(404).json({ error: 'This work order is no longer open.' });
      else res.status(404).send('This work order link is no longer available. Call Cardinal: 937.576.6753');
      return;
    }
    const html = await docHtml(H, wo.report_id);
    const steps = checkpointsOf(html);

    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex');
      const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';
      const fix = '<style>.howto,#restoreVeil,.items-hint{display:none !important}body{max-width:100%;}</style>';
      let page = String(html || '<p>Work order ' + esc(wo.wo_number) + '</p>');
      const add = panel(t, wo, steps);
      page = /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, m => m + viewport + fix) : viewport + fix + page;
      const at = page.toLowerCase().lastIndexOf('</body>');
      page = at === -1 ? page + add : page.slice(0, at) + add + page.slice(at);
      res.status(200).send(page);
      return;
    }
    if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

    const b = (req.body && typeof req.body === 'object') ? req.body : (() => { try { return JSON.parse(req.body || '{}'); } catch (_) { return {}; } })();
    if (wo.status === 'completed') { res.status(409).json({ error: 'Already completed.' }); return; }

    if (b.action === 'photo') {
      const i = Number(b.i);
      if (!Number.isInteger(i) || i < 0 || i >= steps.length) { res.status(400).json({ error: 'Unknown checkpoint' }); return; }
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
      if (!m) { res.status(400).json({ error: 'Send a JPEG photo' }); return; }
      const bytes = Buffer.from(m[1], 'base64');
      if (!bytes.length || bytes.length > MAX_PHOTO) { res.status(413).json({ error: 'Photo too large' }); return; }
      const path = `crew-wo/${wo.id}/${i}-${Date.now()}.jpg`;
      const up = await fetch(`${SUPABASE_URL}/storage/v1/object/photos/${path}`, {
        method: 'POST', headers: Object.assign({ 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, H), body: bytes });
      if (!up.ok) throw new Error('photo upload failed');
      const photos = (wo.checkpoint_photos || []).filter(p => Number(p.i) !== i);   // a retake replaces the record
      photos.push({ i, path, at: new Date().toISOString() });
      await patch(H, wo.id, Object.assign({ checkpoint_photos: photos }, wo.status === 'sent' ? { status: 'in_progress' } : {}));
      res.status(200).json({ ok: true, left: missing(steps, photos).length });
      return;
    }
    if (b.action === 'complete') {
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
