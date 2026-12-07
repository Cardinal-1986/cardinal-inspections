"""Build 1525 - Perch, one tap from the CRM header.

Theo, 6 Dec: "Can you make it easier to get to perch from crm". Perch was two doors deep: the
drawer row (data-nav="perch") and the Photo Album's Open in Perch (galPerchBtn). One camera
button now sits in the header bar every CRM screen shares, beside the search lens, built the same
idempotent way as the lens (cr-hd2 ensureRibbon). Its link is galPerchBtn's: the open client
(currentProject) in Perch, else Perch's home; same tab, as the drawer row does.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)

sub("""  _bar.appendChild(_lens);
}
""", """  _bar.appendChild(_lens);
}
/* 1525 (Theo: "make it easier to get to perch from crm"): Perch, one tap from every
   CRM screen. Same idempotent shape as the lens; the link is the Photo Album's Open in
   Perch (galPerchBtn): the open client in Perch, else Perch's home. Same tab, as the
   drawer row does. */
if(_bar && !document.getElementById('cr-hd2-perch')){
  var _perch = document.createElement('a');
  _perch.id = 'cr-hd2-perch';
  _perch.className = 'cr-ib';
  _perch.href = window.CR_PERCH_URL || '/perch/';
  _perch.title = 'Open Perch';
  _perch.setAttribute('aria-label', 'Open Perch');
  _perch.innerHTML = window.CardinalIcons.get('camera');
  _perch.onclick = function(){
    _perch.href = (window.CR_PERCH_URL || '/perch/') + (currentProject && currentProject.id ? '?p=' + encodeURIComponent(currentProject.id) : '');
  };
  _bar.insertBefore(_perch, document.getElementById('cr-hd2-lens'));
}
""")

sub("""#cr-hd2-bar #cr-hd2-lens,
#cr-hd2-bar .cr-ins-theme{ order:10; }
#cr-hd2-bar #cr-hd2-lens .cri{ width:18px; height:18px; }""",
"""#cr-hd2-bar #cr-hd2-lens,
#cr-hd2-bar #cr-hd2-perch,
#cr-hd2-bar .cr-ins-theme{ order:10; }
#cr-hd2-bar #cr-hd2-lens .cri,
#cr-hd2-bar #cr-hd2-perch .cri{ width:18px; height:18px; }
/* 1525: a phone in a browser tab keeps the menu and + in the bar, so with Perch added the
   portal name had 76px and was cut ("Commu"). There the light/dark switch steps out of the
   bar; Menu > Appearance is the switch on a phone. The installed app (+ and menu in the
   bottom bar) and every computer keep it in the bar. */
@media (max-width:430px){ body:not(.standalone) #cr-hd2-bar #cr-dark-toggle{ display:none; } }
/* 1525: not on the client-facing Blackout screens. On a computer the Showcase and OC Colors
   sit under the header, so the bar stays in view there; Perch is a staff door. */
body:has(#cr-show.open, #cr-occ:not([style*="none"])) #cr-hd2-bar #cr-hd2-perch{ display:none; }""")

sub("v2026-12-06 build 1524<button", "v2026-12-06 build 1525<button")
sub("  { b: 1524, d:'2026-12-06',", "  { b: 1525, d:'2026-12-06', t:'Perch is one tap from the top bar', s:'A camera button now sits in the top bar of every CRM screen, beside Search, on a phone and on a computer. On a client\\u2019s page it opens that client in Perch; anywhere else it opens Perch\\u2019s home. The menu\\u2019s Perch row and the Photo Album\\u2019s Open in Perch still work.' },\n  { b: 1524, d:'2026-12-06',")
save('index.html', s)
print('patched 1525')
