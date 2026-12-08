"""1546: the three /api routes hand a Wincore agreement's buyer the Wincore master's pages 3-6.
The MASTERS block stays byte-identical across share.js, clientsign.js and senddoc.js. LF kept."""
import io, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
API = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..', '..', 'api')
EDITS = [
    ("  provia: { href: '/docs/Cardinal_ProVia_Window_Contract.pdf', page: 3, pages: '3\\u20136', name: 'ProVia Window Construction Agreement' }\n};",
     "  provia: { href: '/docs/Cardinal_ProVia_Window_Contract.pdf', page: 3, pages: '3\\u20136', name: 'ProVia Window Construction Agreement' },\n"
     "  wincore: { href: '/docs/Cardinal_Wincore_Window_Contract.pdf', page: 3, pages: '3\\u20136', name: 'Wincore Window Construction Agreement' }   /* 1546 */\n};"),
    ("(ROOFING|SIDING|GUTTER|ANDERSEN WINDOW|PROVIA WINDOW)\\s+CONSTRUCTION", "(ROOFING|SIDING|GUTTER|ANDERSEN WINDOW|PROVIA WINDOW|WINCORE WINDOW)\\s+CONSTRUCTION"),
    ("Windows\\s*(?:&#8594;|\\u2192)\\s*(Andersen|ProVia)\\b", "Windows\\s*(?:&#8594;|\\u2192)\\s*(Andersen|ProVia|Wincore)\\b"),
    ("/* 1515: the two window agreements */", "/* 1515: the window agreements (1546: Wincore the third) */"),
]
for f in ('share.js', 'clientsign.js', 'senddoc.js'):
    p = os.path.join(API, f)
    s = io.open(p, encoding='utf-8', newline='').read()
    assert '\r\n' not in s, f
    for a, b in EDITS:
        assert s.count(a) == 1, (f, s.count(a), a[:70])
        s = s.replace(a, b)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('ok', f)
