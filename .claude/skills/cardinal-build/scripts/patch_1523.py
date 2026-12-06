"""Build 1523 - the crew's checkpoint photos, counts and completion, inside the CRM.

Theo, 6 Dec: "Build it" (the follow-up 1522 flagged: the crew's photos were saved but nothing in the
CRM showed them). A work order's row in the job's document list gains a "Crew photos n/N" button;
it opens the existing modal with each checkpoint (from the document's data-wo-photos), its photo
thumbnail or MISSING, the crew's actual counts, the status and when they tapped Complete. Tapping a
photo opens it full size in the viewer that already exists (CardinalResourceImages, 751).
No money anywhere in it, so production sees exactly what an admin sees. No SQL.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)

# 1. read the crew's side of the row with the rest of it
sub("""                .select('report_id,status,sent_at,sent_via,sent_to,completed_on')""",
    """                .select('id,report_id,status,sent_at,sent_via,sent_to,completed_on,completed_at,crew_token,checkpoint_photos,actual_counts')   /* 1523 */""")

# 2. the button on a work order's row
sub("""      (isWO ? '<button class="chipbtn" data-act="wodone" data-id="'+r.id+'">' +
        (wo && wo.completed_on ? 'Reopen' : 'Mark completed') + '</button>' : '') +""",
    """      (isWO ? '<button class="chipbtn" data-act="wodone" data-id="'+r.id+'">' +
        (wo && wo.completed_on ? 'Reopen' : 'Mark completed') + '</button>' : '') +
      (isWO && wo && (wo.crew_token || (wo.checkpoint_photos || []).length || wo.actual_counts) ?   /* 1523 */
        '<button class="chipbtn" data-act="wophotos" data-id="'+r.id+'">Crew photos ' + (wo.checkpoint_photos || []).length + '</button>' : '') +""")

# 3. the handler
sub("""    if(act === 'wodone'){
      var w = woByReport[id];""",
    """    if(act === 'wophotos'){ await woCrewPhotos(id); return; }   /* 1523 */
    if(act === 'wodone'){
      var w = woByReport[id];""")

# 4. the panel, beside the other work-order helpers
sub("""async function woTextCrew(id, crew, num){""",
"""/* 1523: what the crew sent back from their phone link (1522) - each checkpoint with its photo or
   MISSING, the counts they typed, the status and when they tapped Complete. Read-only, no money.
   The checkpoint names come from the document itself (1521's data-wo-photos), so a list edited for
   this job reads as it was booked. Photos are signed for an hour, like every in-app photo. */
async function woCrewPhotos(reportId){
  var w = woByReport[reportId];
  var m = document.getElementById('tskModal'), body = document.getElementById('tskModalBody');
  if(!w || !m || !body) return;
  document.getElementById('tskModalTitle').textContent = 'Crew photos & counts';
  body.innerHTML = '<div class="loading">Loading the crew\\u2019s photos\\u2026</div>';
  m.style.display = 'flex';
  var steps = [];
  try{
    var doc = await db.get(reportId);
    var mm = /data-wo-photos="([^"]*)"/.exec(String((doc && doc.html) || ''));
    if(mm){
      var raw = mm[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      steps = (JSON.parse(raw) || []).filter(function(x){ return x && x.en; });
    }
  }catch(_){ steps = []; }
  var shots = Array.isArray(w.checkpoint_photos) ? w.checkpoint_photos : [];
  var byI = {};
  shots.forEach(function(p){ if(p && p.path != null) byI[Number(p.i)] = p; });
  var n = Math.max(steps.length, shots.reduce(function(a, p){ return Math.max(a, Number(p.i) + 1); }, 0));
  var urls = await signedPhotoMap(shots.map(function(p){ return p.path; }), 3600);
  var have = 0, rows = '';
  for(var i = 0; i < n; i++){
    var p = byI[i], name = steps[i] ? steps[i].en : 'Checkpoint ' + (i + 1), u = p && urls[p.path];
    if(p) have++;
    rows += '<li style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #eee6e0;">' +
      (u ? '<img src="' + esc(u) + '" data-wo-full="' + esc(u) + '" data-wo-cap="' + esc(name) + '" alt="' + esc(name) +
             '" style="width:72px;height:72px;object-fit:cover;border-radius:7px;cursor:zoom-in;flex:none;">'
         : '<span style="width:72px;height:72px;flex:none;display:flex;align-items:center;justify-content:center;border-radius:7px;' +
             'border:2px dashed ' + (p ? '#9c5a00' : '#c8202e') + ';font:800 10px Segoe UI,Arial,sans-serif;color:' + (p ? '#9c5a00' : '#c8202e') + ';">' +
             (p ? 'NOT LOADED' : 'MISSING') + '</span>') +
      '<div style="min-width:0;"><div style="font-weight:700;">' + esc(name) + '</div>' +
      (p && p.at ? '<div class="subnote" style="margin:0;">' + esc(fmtDay(p.at)) + '</div>' : '') + '</div></li>';
  }
  var st = w.status === 'completed' || w.completed_on ? 'Completed' : w.status === 'in_progress' ? 'In progress' : w.status === 'sent' ? 'Sent to the crew' : (w.status || 'Draft');
  var when = w.completed_at ? fmtDay(w.completed_at) + ' ' + new Date(w.completed_at).toLocaleTimeString([], { hour:'numeric', minute:'2-digit' })
           : (w.completed_on ? fmtDay(w.completed_on) : '');
  body.innerHTML =
    '<table class="meta" style="width:100%;margin-bottom:10px;">' +
      '<tr><td class="k">Status</td><td><b>' + esc(st) + '</b>' + (when ? ' &middot; ' + esc(when) : '') + '</td></tr>' +
      '<tr><td class="k">Photos</td><td><b>' + have + ' of ' + n + '</b>' + (n && have < n ? ' &middot; <span style="color:#c8202e;font-weight:700;">' + (n - have) + ' missing</span>' : '') + '</td></tr>' +
      '<tr><td class="k">Actual counts</td><td>' + (w.actual_counts ? esc(w.actual_counts).replace(/\\n/g, '<br>') : '<span class="subnote">not entered yet</span>') + '</td></tr>' +
    '</table>' +
    (n ? '<ol id="woCrewShots" style="list-style:none;margin:0;padding:0;">' + rows + '</ol>' : '<p class="subnote">This work order has no photo checkpoints.</p>') +
    '<div style="display:flex;justify-content:flex-end;margin-top:12px;"><button class="chipbtn" id="woCrewClose">Close</button></div>';
  document.getElementById('woCrewClose').addEventListener('click', function(){ m.style.display = 'none'; });
  var list = document.getElementById('woCrewShots');
  if(list) list.addEventListener('click', function(e){
    var im = e.target.closest('[data-wo-full]');
    if(im && window.CardinalResourceImages) window.CardinalResourceImages.open(im.getAttribute('data-wo-full'), im.getAttribute('data-wo-cap'));
  });
}

async function woTextCrew(id, crew, num){""")

sub("v2026-12-06 build 1522<button", "v2026-12-06 build 1523<button")
sub("  { b: 1522, d:'2026-12-06',", "  { b: 1523, d:'2026-12-06', t:'See the crew\\u2019s photos and counts on the work order', s:'Once a work order has gone to the crew, its row in the job\\u2019s documents has a <b>Crew photos</b> button with the number they have sent. It lists every checkpoint with the crew\\u2019s photo beside it, or <b>MISSING</b> in red, the actual counts they typed, the status and the time they tapped Complete. Tap a photo to see it full screen. No money is shown, so Production sees the same as the office.' },\n  { b: 1522, d:'2026-12-06',")
save('index.html', s)
print('patched 1523')
