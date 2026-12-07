"""1530 (Theo 7 Dec, "Go"): the crew link's life. api/crew-wo.js (edited by hand, same build): photos and Complete
from the scheduled day, the link ends 7 days after Complete. Here, the CRM side: a work order whose crew link is
live gets "Turn off crew link" on its document row; it clears crew_token (and the document's read-only share
token), so the texted link stops opening. Texting the crew again makes a new link. Exact-match edits."""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
I = os.path.join(base, 'index.html')

def sub(s, old, new):
    c = s.count(old); assert c == 1, (old[:90], c); return s.replace(old, new)

s = open(I, encoding='utf8', newline='').read()
s = sub(s, ".select('report_id,status,sent_at,sent_via,sent_to,completed_on')\n                .neq('status', 'superseded')",
           ".select('report_id,status,sent_at,sent_via,sent_to,completed_on,crew_token')   /* 1530: crew_token = the crew link is live */\n                .neq('status', 'superseded')")
s = sub(s, """      (isWO ? '<button class="chipbtn" data-act="wodone" data-id="'+r.id+'">' +
        (wo && wo.completed_on ? 'Reopen' : 'Mark completed') + '</button>' : '') +""",
"""      (isWO ? '<button class="chipbtn" data-act="wodone" data-id="'+r.id+'">' +
        (wo && wo.completed_on ? 'Reopen' : 'Mark completed') + '</button>' : '') +
      /* 1530 (Theo: "Yes on both"): the texted crew link can be switched off; Text to crew again makes a new one */
      (isWO && wo && wo.crew_token ? '<button class="chipbtn" data-act="wooff" data-id="'+r.id+'" title="The crew\\u2019s texted link stops opening. Text to crew again to send a new one.">Turn off crew link</button>' : '') +""")
s = sub(s, """    if(act === 'download'){
      var full = await db.get(id);""",
"""    if(act === 'wooff'){   /* 1530: the crew's link stops opening (api/crew-wo.js finds no row for the old token) */
      var ro = await sb.from('crew_work_orders').update({ crew_token: null }).eq('report_id', id).select('report_id');
      if(ro && ro.error){ showError('Could not turn off the crew link: ' + ro.error.message); return; }
      try{ await db.update(id, { share_token: null }); }catch(_s){}   /* the read-only copy texted beside it */
      await reload(); return;
    }
    if(act === 'download'){
      var full = await db.get(id);""")
s = sub(s, ">v2026-12-07 build 1529<", ">v2026-12-07 build 1530<")
s = sub(s, "var CHANGELOG = [\n  { b: 1529,",
"var CHANGELOG = [\n  { b: 1530, d:'2026-12-07', t:'Crew links: job day, an end date, and Turn off', s:'The link a crew gets from <b>Text to crew</b> still opens as soon as it is sent, so they can read the job ahead. Photos and <b>Complete</b> now open on the scheduled day. The link stops opening 7 days after the job is completed. A work order with a live crew link has <b>Turn off crew link</b> in its row; texting the crew again sends a new link. Giving the job to another crew already ends the old crew\\u2019s link.' },\n  { b: 1529,")
open(I, 'w', encoding='utf8', newline='').write(s)
print('1530 patched')
