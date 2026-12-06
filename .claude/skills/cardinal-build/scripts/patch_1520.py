"""Build 1520 - Crew Dispatch: how long each job has waited for a crew.

Theo, 6 Dec: "All" (recommendation 6 of 6: days waiting, oldest first after Habitat).
Each job in the Needs-a-crew dropdown says "sold N days ago" (or "sold today"), from the same stage
stamps Graphs & Reports uses (rptStageDate: t_Approved, else t_Scheduled, else stage_since; an
AccuLynx noon stamp is no date). Measured on live data 6 Dec: 21 of the 38 waiting jobs carry a real
date; the other 17 say "sold date unknown" rather than guess from updated_at, which moves on any edit.
Order: Habitat first (standing rule), then oldest first, then the undated, then by name.
Over 30 days the line is bold.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)

sub(r"""#cr-disp .npanel .nlist .uch[hidden]{ display:none; }
""", r"""#cr-disp .npanel .nlist .uch[hidden]{ display:none; }
#cr-disp .uch .w{ font-size:11px; color:var(--disp-dim,#9aa1ac); margin-top:2px; }
#cr-disp .uch .w.old{ font-weight:800; color:var(--disp-need,#f5c045); }
""")

sub(r"""    arr.sort(function(a,b){ var ha=/habitat/i.test(a.name||'')?0:1, hb=/habitat/i.test(b.name||'')?0:1;
      return ha - hb || String(a.name||'').localeCompare(String(b.name||'')); });
    return arr;""", r"""    /* 1520: oldest sale first after Habitat; a job with no real sold date goes last, never guessed */
    arr.forEach(function(p){ p.__soldDays = soldDays1520(p); });
    arr.sort(function(a,b){ var ha=/habitat/i.test(a.name||'')?0:1, hb=/habitat/i.test(b.name||'')?0:1;
      var da = a.__soldDays == null ? -1 : a.__soldDays, db = b.__soldDays == null ? -1 : b.__soldDays;
      return ha - hb || db - da || String(a.name||'').localeCompare(String(b.name||'')); });
    return arr;""")

sub(r"""  function needCrewList(){""", r"""  /* 1520: whole days since the job was sold (Approved, else Scheduled) - Graphs & Reports' own stamps */
  function soldDays1520(p){
    try{
      if(typeof rptStageDate !== 'function') return null;
      var d = rptStageDate(p, 'Approved') || rptStageDate(p, 'Scheduled');
      if(!d || isNaN(d.getTime())) return null;
      return Math.max(0, Math.floor((Date.now() - d.getTime()) / 864e5));
    }catch(_){ return null; }
  }
  function soldLine1520(p){
    var n = p.__soldDays;
    if(n == null) return '<div class="w">sold date unknown</div>';
    return '<div class="w' + (n > 30 ? ' old' : '') + '">' + (n === 0 ? 'sold today' : n === 1 ? 'sold 1 day ago' : 'sold ' + n + ' days ago') + '</div>';
  }
  function needCrewList(){""")

sub(r"""        '</div><div class="a">' + esc(firstLine(p.address)) + '</div></div>';
    }""", r"""        '</div><div class="a">' + esc(firstLine(p.address)) + '</div>' + soldLine1520(p) + '</div>';
    }""")

sub("v2026-12-06 build 1519<button", "v2026-12-06 build 1520<button")
sub("  { b: 1519, d:'2026-12-06',", "  { b: 1520, d:'2026-12-06', t:'Crew Dispatch: how long each job has waited', s:'Each job in <b>Needs a crew</b> now says how long ago it was sold, for example <b>sold 52 days ago</b> (bold once it passes 30 days). The list runs Habitat first, then the oldest sale first. Jobs brought over from AccuLynx with no real sold date say <b>sold date unknown</b> and sit at the bottom, rather than guessing a date.' },\n  { b: 1519, d:'2026-12-06',")
s = s.replace('\r\n', '\n')
save('index.html', s)
print('patched 1520')
