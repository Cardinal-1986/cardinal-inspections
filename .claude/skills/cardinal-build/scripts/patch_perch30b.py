"""perch 30b (8 Dec 2026, Theo: "Put it into PERCH not company cam" + "Also add if the jobs were completed, invoices and
crew labor into perch"): on Perch's CompanyCam jobs (perch 30), Theo and Joan see the matched name, phone(s), email,
completed month, invoices and crew labor. Read straight from public.cc_job_contacts / public.cc_job_records with the
signed-in user's client; the database's rule (is_admin) does the gating, and nobody else even asks."""
import io, sys

P = 'perch/index.html'
src = io.open(P, encoding='utf-8', newline='').read()
assert '\r\n' not in src


def sub(s, old, new, n=1):
    c = s.count(old)
    assert c == n, (c, old[:80])
    return s.replace(old, new)


src = sub(src, 'var PERCH_BUILD = "perch 30 · CompanyCam jobs, and CompanyCam photos on Past jobs · 2026-12-07";',
          'var PERCH_BUILD = "perch 30b · names, phones, completed, invoices and crew labor on CompanyCam jobs · 2026-12-08";')

src = sub(src, '.binnote{margin:0 0 12px;color:var(--muted);font-size:14px}\n',
          '.binnote{margin:0 0 12px;color:var(--muted);font-size:14px}\n'
          '/* perch 30b: a CompanyCam job\'s records, Theo and Joan only */\n'
          '.cci{margin:4px 0 14px;padding:12px 14px}.cci h2{font-size:15px;margin:0 0 2px}.cci .ccwho{margin:0 0 8px;color:var(--muted);font-size:12px}\n'
          '.cci .ccirow{margin:8px 0 0;font-size:15px;line-height:1.4}.cci .ccirow>b{display:block;font-size:12px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.03em}\n'
          '.cci .ccirow a{color:inherit;font-weight:600}.cci small{display:block;color:var(--muted);font-size:12px;line-height:1.35}.ccsub2{display:block;color:var(--muted);font-size:12px;margin-top:2px}\n')

# the list: ask for the new rows' records (Theo and Joan only), and show a short line under each row
src = sub(src, "    CCL.next = j.next == null ? null : +j.next; CCL.err = '';\n",
          "    CCL.next = j.next == null ? null : +j.next; CCL.err = '';\n"
          "    cciLoad((j.jobs || []).map(function(x){ return x && x.id; }).filter(Boolean));   /* perch 30b: Theo and Joan only */\n")

src = sub(src, "    '<span class=\"pmid\"><b>' + esc(ccJobLabel(x)) + '</b><small>' + esc(sub) + '</small></span>' + ICON.chev + '</button>';\n",
          "    '<span class=\"pmid\"><b>' + esc(ccJobLabel(x)) + '</b><small>' + esc(sub) + '</small>' + cciRowLine(x) + '</span>' + ICON.chev + '</button>';\n")

# the job page: the records card above the photos
src = sub(src, "    ccSecHtml({ id: 'ccj:' + S.ccj.id }) + '</main>' + tabbar();\n}\n",
          "    cciHtml(S.ccj.id) + ccSecHtml({ id: 'ccj:' + S.ccj.id }) + '</main>' + tabbar();\n"
          "  cciLoad([S.ccj.id]);   /* perch 30b */\n}\n"
          + io.open(sys.argv[1], encoding='utf-8').read())

io.open(P, 'w', encoding='utf-8', newline='\n').write(src)
print('ok')
