"""Build 1522 - the crew's phone link (Book & brief, part 4).

Theo, 6 Dec: the crew opens the work order on their phone, photographs every checkpoint before the
next step covers it, enters the actual counts and taps Complete; Complete stays locked until every
checkpoint has a photo. The route is api/crew-wo.js (token-gated, service role server-side); the
columns are crew_wo_link_1522.sql, which must run first. Until it runs the crew_token write is
refused and Text to crew keeps sending 1521's read-only share link, so the order of deploy is safe.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)

sub("""  var url = location.origin + '/api/share?t=' + tok;
  try{ await sb.from('crew_work_orders').update({ status: 'sent', sent_at: new Date().toISOString(), sent_to: tel }).eq('report_id', id); }catch(_){}
  try{ await sb.from('crew_work_orders').update({ sent_via: 'link' }).eq('report_id', id); }catch(_){}
  var body = 'Cardinal work order ' + num + ' ' + String.fromCharCode(8212) + ' everything for the job, the pay and the photos to take: ' + url;""",
"""  var url = location.origin + '/api/share?t=' + tok;
  try{ await sb.from('crew_work_orders').update({ status: 'sent', sent_at: new Date().toISOString(), sent_to: tel }).eq('report_id', id); }catch(_){}
  /* 1522: the crew's own link - photos at each checkpoint, counts, Complete (api/crew-wo.js).
     Refused until crew_wo_link_1522.sql has run; then the read-only share link above still goes. */
  var crewTok = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : window.crUuid4();
  try{
    var ct = await sb.from('crew_work_orders').update({ crew_token: crewTok, sent_via: 'text' }).eq('report_id', id);
    if(ct && !ct.error) url = location.origin + '/api/crew-wo?t=' + crewTok;
  }catch(_){}
  var body = 'Cardinal work order ' + num + ' ' + String.fromCharCode(8212) + ' the job, the pay, and a photo at each step (Complete unlocks when they are all in): ' + url;""")

sub("v2026-12-06 build 1521<button", "v2026-12-06 build 1522<button")
sub("  { b: 1521, d:'2026-12-06',", "  { b: 1522, d:'2026-12-06', t:'The crew finishes the work order from their phone', s:'<b>Text to crew</b> now sends the crew their own link. On their phone they see the work order with a <b>Take photo</b> button beside every checkpoint (before start, tear-off edge, bare boards, ice &amp; water, flashing, finished, clean-up and the rest), a box for the actual counts, and <b>Complete</b>, which stays locked until every checkpoint has a photo. Each photo is saved with the work order as it is taken, and the first one moves the job to In progress. Found damage? The page tells them to photo it and call before fixing it. English and Spanish.' },\n  { b: 1521, d:'2026-12-06',")
save('index.html', s)
print('patched 1522')
