"""perch 35: the window checklist's card design "A+C" and the gaps closed. Run on the perch 35 branch (perch 33 block in).
Replaces the perch 33 CSS and JS blocks whole (from their opening comment to the next section's), and counts the
window checklist in ckLists. Exact-match, each asserted once; LF kept."""
import io, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..', '..', 'perch', 'index.html')
s = io.open(P, encoding='utf-8', newline='').read()
assert '\r\n' not in s
rd = lambda n: io.open(os.path.join(HERE, n), encoding='utf-8', newline='').read().replace('\r\n', '\n')

def cut(s, a, b, new):
    assert s.count(a) == 1, a[:60]; i = s.index(a); j = s.index(b, i); return s[:i] + new + s[j:]
def sub(s, a, b):
    assert s.count(a) == 1, a[:80]; return s.replace(a, b)

s = cut(s, '/* perch 33: the window checklist. One card per window;', '.jtrade{', rd('perch35.css'))
s = cut(s, '/* perch 33: THE WINDOW CHECKLIST (deck page 8', '/* the shot "N shots missing" pointed at', rd('perch35_block.js'))
s = sub(s, """  if(c.general && c.general.roof) out.push({ kind: 'crm', key: 'general', label: 'General inspection checklist', done: true, at: c.general.completed_at || '' });
  return out;""", """  if(c.general && c.general.roof) out.push({ kind: 'crm', key: 'general', label: 'General inspection checklist', done: true, at: c.general.completed_at || '' });
  var wl = p ? winList(p, out) : null; if(wl) out.push(wl);   /* perch 35: done = every window has a photo, a room and a measured size */
  return out;""")
s = sub(s, "'<p class=\"cknote\">Shot lists start when a job is scheduled. Inspection checklists come from the Cardinal app.</p>'",
        "'<p class=\"cknote\">Shot lists start when a job is scheduled. Inspection checklists come from the Cardinal app. A window checklist is done when every window has a photo, a room and a measured size.</p>'")
io.open(P, 'w', encoding='utf-8', newline='\n').write(s)
print('ok', P)
