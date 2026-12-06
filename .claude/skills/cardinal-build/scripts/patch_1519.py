"""Build 1519 - Crew Dispatch: "Needs a crew" is a dropdown, not a wall of chips.

Theo, 6 Dec: "The needs a crew should probably be a drop down? It looks way too cluttered" -> "Yes".
The 36 job chips were three rows tall and pushed the crew grid off the first screen. Now the tray is one
line: "Needs a crew (36)" with a chevron. Tap it and a panel opens with a search box and the jobs one per line.
Tap a job and the panel closes; the job rides beside the bar as "Booking: <job>" with a clear button, and the
crew grid is what is left to tap. Tapping that tag again opens the full picker, exactly as the armed chip did.
Same .uch[data-pid] markup and the same delegated click, so arming, the second-tap picker and the
read-only (field user) guard are untouched. No new observer, no new scroll lock, no new window export.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)

# 1. CSS, right after the tray's own rules
sub(r"""#cr-disp .runrow .none{ font:600 11px var(--disp-mono,monospace); color:var(--disp-dim,#9aa1ac); font-style:italic; }
""", r"""#cr-disp .runrow .none{ font:600 11px var(--disp-mono,monospace); color:var(--disp-dim,#9aa1ac); font-style:italic; }
/* 1519: the tray is one line; the jobs live in a dropdown panel with a search box */
#cr-disp .drail .rl[data-needtog]{ cursor:pointer; min-height:44px; display:flex; flex-direction:column; justify-content:center; }
#cr-disp .drail .rl .t .chev{ margin-left:auto; font-size:15px; line-height:1; }
#cr-disp .drail.open .rl .t .chev{ transform:rotate(180deg); }
#cr-disp .nbk{ display:flex; align-items:center; gap:8px; padding-top:7px; }
#cr-disp .nbk .lab{ font:700 11px var(--disp-mono,monospace); letter-spacing:.08em; text-transform:uppercase; color:var(--disp-dim,#9aa1ac); }
#cr-disp .nbk .uch{ flex:1 1 auto; min-width:0; }
#cr-disp .nbk .nclr{ min-height:44px; min-width:44px; border-radius:8px; border:1px solid var(--disp-line,#282c34); background:transparent;
  color:var(--disp-dim,#9aa1ac); font:700 15px 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif; cursor:pointer; }
#cr-disp .npanel{ padding-top:7px; }
#cr-disp .npanel .nq{ width:100%; box-sizing:border-box; min-height:44px; padding:0 12px; border-radius:8px; font-size:16px;
  border:1px solid var(--disp-line,#282c34); background:var(--disp-panel,#101216); color:inherit; }
#cr-disp .npanel .ncount{ font:600 11px var(--disp-mono,monospace); color:var(--disp-dim,#9aa1ac); padding:6px 2px 0; }
#cr-disp .npanel .nlist{ max-height:min(46vh,380px); overflow-y:auto; overscroll-behavior:contain; display:flex; flex-direction:column; gap:6px; margin-top:6px; }
#cr-disp .npanel .nlist .uch{ flex:0 0 auto; }
#cr-disp .npanel .nlist .uch[hidden]{ display:none; }
""")

# 2. state
sub(r"""  var armedMove = null;   /* 958: the booked work order currently picked up */
""", r"""  var armedMove = null;   /* 958: the booked work order currently picked up */
  var needOpen = false, needQ = '';   /* 1519: the Needs-a-crew dropdown: open or shut, and what is typed in its search */
""")

# 3. the tray markup
OLD_RAIL = r"""    var railInner = needCrew.length
      ? needCrew.map(function(p){
          return '<div class="uch' + (String(p.id) === String(armed) ? ' armed' : '') + (ro() ? ' ro' : '') + '" role="button" tabindex="0" aria-pressed="' + (String(p.id) === String(armed) ? 'true' : 'false') + '" data-pid="' + esc(p.id) + '"><div class="c">' + esc(p.name||'Job') +
            '</div><div class="a">' + esc(firstLine(p.address)) + '</div></div>';
        }).join('')
      : '<span class="none">every scheduled job has a crew</span>';
    var railH = '<div class="drow drail"><div class="rl"><div class="t">' +
      '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>' +
      'Needs a crew (' + needCrew.length + ')</div>' +
      '<div class="s">' + (armed ? 'now tap a day on a crew\u2019s row to book it \u2014 tap the job again for the full picker'
        : mvWo ? 'holding a job \u2014 tap any outlined day to move it (page the week to move it further out), or tap the grip again to put it down'
        : ro() ? 'Booking is Curtis\u2019s \u2014 he puts a crew on each of these'
        : 'tap to assign') + '</div></div><div class="runrow">' + railInner + '</div></div>';
"""
NEW_RAIL = r"""    /* 1519: one line, a dropdown for the jobs. Each job keeps the .uch[data-pid] markup the click handler already knows. */
    function uchHtml(p, extra){
      var on = String(p.id) === String(armed);
      return '<div class="uch' + (on ? ' armed' : '') + (ro() ? ' ro' : '') + '"' + (extra || '') + ' role="button" tabindex="0" aria-pressed="' + (on ? 'true' : 'false') + '" data-pid="' + esc(p.id) + '"><div class="c">' + esc(p.name||'Job') +
        '</div><div class="a">' + esc(firstLine(p.address)) + '</div></div>';
    }
    var armedP = armed ? needCrew.filter(function(p){ return String(p.id) === String(armed); })[0] : null;
    var nbkH = armedP ? '<div class="nbk"><span class="lab">Booking</span>' + uchHtml(armedP) +
      '<button type="button" class="nclr" data-needclr aria-label="Put this job back">&#10005;</button></div>' : '';
    var nq0 = String(needQ || '').toLowerCase().trim();
    var nShown = 0;
    var nRows = needCrew.map(function(p){
      var hay = (String(p.name||'') + ' ' + String(p.address||'')).toLowerCase();
      var hide = !!nq0 && hay.indexOf(nq0) < 0;
      if(!hide) nShown++;
      return uchHtml(p, ' data-q="' + esc(hay) + '"' + (hide ? ' hidden' : ''));
    }).join('');
    var panelH = (needOpen && needCrew.length)
      ? '<div class="npanel"><input class="nq" type="search" autocomplete="off" placeholder="Search name or address" aria-label="Search the jobs that need a crew" value="' + esc(needQ || '') + '">' +
        '<div class="ncount">' + nShown + ' of ' + needCrew.length + ' jobs</div><div class="nlist">' + nRows + '</div></div>'
      : '';
    var railH = '<div class="drow drail' + (needOpen ? ' open' : '') + '"><div class="rl"' + (needCrew.length ? ' role="button" tabindex="0" data-needtog aria-expanded="' + (needOpen ? 'true' : 'false') + '"' : '') + '><div class="t">' +
      '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>' +
      'Needs a crew (' + needCrew.length + ')' + (needCrew.length ? '<span class="chev" aria-hidden="true">&#9662;</span>' : '') + '</div>' +
      '<div class="s">' + (armed ? 'now tap a day on a crew\u2019s row to book it \u2014 tap the job again for the full picker'
        : mvWo ? 'holding a job \u2014 tap any outlined day to move it (page the week to move it further out), or tap the grip again to put it down'
        : ro() ? 'Booking is Curtis\u2019s \u2014 he puts a crew on each of these'
        : !needCrew.length ? 'every scheduled job has a crew'
        : needOpen ? 'tap a job, then a day on a crew\u2019s row'
        : 'tap to choose a job') + '</div></div>' + nbkH + panelH + '</div>';
"""
sub(OLD_RAIL, NEW_RAIL)

# 4. clicks: the bar opens/shuts the panel, the X puts the job back, arming a job shuts the panel
sub(r"""      var uch = e.target.closest('.uch[data-pid]');
      if(uch){
        if(ro()){ roTell(); return; }   /* 1416: nothing arms for a field user */""",
r"""      var ntg = e.target.closest('[data-needtog]');   /* 1519: the Needs-a-crew bar */
      if(ntg){ needOpen = !needOpen; if(!needOpen) needQ = ''; render(); return; }
      var ncl = e.target.closest('[data-needclr]');   /* 1519: put the booking-in-hand job back */
      if(ncl){ armed = null; render(); return; }
      var uch = e.target.closest('.uch[data-pid]');
      if(uch){
        if(ro()){ roTell(); return; }   /* 1416: nothing arms for a field user */""")
sub(r"""        armed = upid; armedMove = null; render();
        return;""", r"""        armed = upid; armedMove = null; needOpen = false; needQ = ''; render();   /* 1519: choosing a job shuts the dropdown */
        return;""")

# 5. typing in the search filters the rows in place (no re-render, so the keyboard stays up)
sub(r"""    el.addEventListener('click', function(e){
      var f = e.target.closest('.dspfilt .fc');""", r"""    el.addEventListener('input', function(e){   /* 1519: filter the Needs-a-crew dropdown in place */
      var q = e.target && e.target.closest ? e.target.closest('.nq') : null;
      if(!q) return;
      needQ = q.value || '';
      var k = needQ.toLowerCase().trim(), n = 0, rows = el.querySelectorAll('.npanel .nlist .uch');
      Array.prototype.forEach.call(rows, function(r){
        var show = !k || (r.getAttribute('data-q') || '').indexOf(k) >= 0;
        if(show){ r.removeAttribute('hidden'); n++; } else r.setAttribute('hidden', '');
      });
      var cnt = el.querySelector('.npanel .ncount');
      if(cnt) cnt.textContent = n + ' of ' + rows.length + ' jobs';
    });
    el.addEventListener('click', function(e){
      var f = e.target.closest('.dspfilt .fc');""")

# 6. stamp + changelog
sub("v2026-12-04 build 1518<button", "v2026-12-06 build 1519<button")
sub("  { b: 1518, d:'2026-12-04',", "  { b: 1519, d:'2026-12-06', t:'Crew Dispatch: Needs a crew is a dropdown', s:'The long wall of job chips at the top of <b>Crew Dispatch</b> is now one line: <b>Needs a crew (36)</b> with a chevron. Tap it and the jobs open in a list with a search box (type a name or an address). Tap a job and the list closes; the job sits next to the bar as <b>Booking</b> with an \\u2715 to put it back, and the crew grid is right there to tap a day. Tap that job again for the full picker, as before. Nothing about booking itself changed.' },\n  { b: 1518, d:'2026-12-04',")
s = s.replace('\r\n', '\n')
save('index.html', s)
print('patched 1519')
