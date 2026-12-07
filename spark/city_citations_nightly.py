#!/usr/bin/env python3
"""City citations nightly loader (build 1529 follow-up; Theo, 7 Dec 2026: "Yes" to a nightly update).

Refreshes public.city_citations from the cities' own public lists:
  * Huber Heights - the monthly Violation Report PDFs on hhoh.org (Zoning Department page)
  * Dayton        - the Accela incidents map layer (open exterior cases)
New Carlisle is NOT here: its site sits behind a Cloudflare bot check, and we do not get round those.

What it does each run:
  1. Builds the current list from each city. Only address, date, problem, status and case number are
     read. Owner names, complainant names, phones and emails are never requested or kept.
  2. Upserts the open ones (on ukey). Rows a rep marked "Not a fit" stay hidden: dismissed_at is never sent.
  3. Hides rows the city has closed: dismissed_by = 'city: closed'. For Dayton that is a case no longer in the
     open set; for Huber Heights it is a case whose latest report says Compliant / Closed / No Violation.
     If a city's fetch fails or comes back suspiciously small, that city is left alone (nothing closed).

Writes go through PostgREST with the service key read from an env file (never printed):
  CITATIONS_ENV (default ~/cardinal-inspections/spark/.env, the Visualizer worker's own file) with SUPABASE_URL
  and SUPABASE_SERVICE_KEY (SUPABASE_SERVICE_ROLE_KEY also accepted).

  python3 city_citations_nightly.py --dry     # fetch + parse, print counts, write nothing
  python3 city_citations_nightly.py           # the nightly run
Needs: Python 3.9+, pypdf.
"""
import argparse, datetime, io, json, os, re, sys, urllib.parse, urllib.request

UA = {'User-Agent': 'Mozilla/5.0 (Cardinal citations loader)'}
HH_PAGE = 'https://www.hhoh.org/349/Zoning-Department'
DAYTON = 'https://maps.daytonohio.gov/gisservices/rest/services/Accela_UPDATES/AccelaIncidents_UPDATE/MapServer/0/query'
DAYTON_DESCS = ['HOUSE STRUCTURE DETERIORATED', 'EXTERIOR STRUCTURE PROBLEMS/DETERIORATED', 'EXTERIOR INSPECTION',
                'GARAGE SHED ACCESSORY STRUCTURE DETERIOR...']
DAYTON_OPEN = ('OPEN', 'ACTIVE', 'EXTENSION GRANTED')
HH_WANT = re.compile(r'ROOF|SIDING|GUTTER|SOFFIT|EXTERIOR|PAINT', re.I)
HH_OPEN = ('Open', 'Pending')
MIN_DAYTON = 50          # fewer open Dayton cases than this = treat the fetch as broken, close nothing
MONTHS = {m: i for i, m in enumerate(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
                                      'September', 'October', 'November', 'December'], 1)}


def get(url, timeout=60):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()


def title(a):
    out = []
    for w in re.sub(r'\s+', ' ', a.strip()).split(' '):
        if re.fullmatch(r'(N|S|E|W|NE|NW|SE|SW)', w) or re.fullmatch(r'\d+[A-Z]?', w): out.append(w)
        elif re.fullmatch(r'\d+(ST|ND|RD|TH)', w): out.append(w.lower())
        else: out.append(w.capitalize())
    return ' '.join(out)


def month_end(label):
    m = re.match(r'([A-Za-z]+)-(\d{4})', label)
    mo, y = MONTHS[m.group(1).capitalize()], int(m.group(2))
    return (datetime.date(y + (mo == 12), mo % 12 + 1, 1) - datetime.timedelta(days=1)).isoformat()


def hh_kind(v):
    v = v.upper()
    return 'roof' if 'ROOF' in v else 'gutters' if 'GUTTER' in v else 'siding' if 'SIDING' in v else 'exterior'


# ---------------------------------------------------------------- Huber Heights
HH_ROW = re.compile(r"^([A-Z/ ,&'-]{4,60}?)\s+(\d{1,2}/\d{1,2}/\d{4})\s+(Open|Compliant|Pending|No\s*\n?Violation|To Cutter|Closed|[A-Za-z ]{2,20}?)\s+(.+?)\s+([A-Z]{1,2}-?\d?[A-Z]?)\s*$", re.M)


def parse_hh_pdf(data, label):
    import pypdf
    t = '\n'.join((p.extract_text() or '') for p in pypdf.PdfReader(io.BytesIO(data)).pages)
    t = re.sub(r'\n(?=[A-Z0-9 ]{1,25}\n)', ' ', t)          # glue wrapped address pieces
    rows = []
    for m in HH_ROW.finditer(t):
        v, d, s, a, _z = [x.strip() for x in m.groups()]
        v = re.sub(r'\s+', ' ', re.sub(r'DOWNSPOUT\s+S\b', 'DOWNSPOUTS', v))
        if not HH_WANT.search(v): continue
        mo, dd, y = d.split('/')
        addr = title(a)
        rows.append(dict(ukey='hh|' + addr.lower() + '|' + v[:6].lower(), city='Huber Heights', case_no=None,
                         address=addr, zip=None, problem=v, kind=hh_kind(v), case_date='%s-%02d-%02d' % (y, int(mo), int(dd)),
                         status=re.sub(r'\s+', ' ', s), list_date=month_end(label),
                         source='hhoh.org Zoning Department monthly Violation Report (' + label + ')'))
    return rows


def fetch_hh(log):
    page = get(HH_PAGE).decode('utf-8', 'replace')
    links = sorted(set(re.findall(r'/DocumentCenter/View/(\d+)/Monthly-Violation-Report-([A-Za-z]+-\d{4})', page)))
    latest = {}
    for vid, label in links:
        try:
            rows = parse_hh_pdf(get('https://www.hhoh.org/DocumentCenter/View/%s/Monthly-Violation-Report-%s' % (vid, label)), label)
        except Exception as e:
            log('hh: %s failed: %s' % (label, e)); continue
        for r in rows:          # the newest report (then the newest case date) decides each house's status
            k = (r['list_date'], r['case_date'])
            if r['ukey'] not in latest or k >= (latest[r['ukey']]['list_date'], latest[r['ukey']]['case_date']):
                latest[r['ukey']] = r
    log('hh: %d reports, %d exterior cases' % (len(links), len(latest)))
    if not links: raise RuntimeError('no Monthly-Violation-Report links on the Zoning Department page')
    openr = [r for r in latest.values() if r['status'] in HH_OPEN]
    closed = [r['ukey'] for r in latest.values() if r['status'] not in HH_OPEN]
    return openr, closed


# ---------------------------------------------------------------- Dayton
def fetch_dayton(log):
    where = "DESCRIPTION IN (%s) AND STATUS IN (%s)" % (
        ','.join("'" + d.replace("'", "''") + "'" for d in DAYTON_DESCS), ','.join("'%s'" % s for s in DAYTON_OPEN))
    feats, off = [], 0
    while True:
        qs = urllib.parse.urlencode(dict(where=where, outFields='COMPLAINT_NO,ADDRESS,RECORD_DATE,DESCRIPTION,STATUS',
                                         returnGeometry='false', f='json', resultOffset=off, resultRecordCount=1000,
                                         orderByFields='RECORD_DATE'))
        j = json.loads(get(DAYTON + '?' + qs))
        if 'error' in j: raise RuntimeError('dayton: %s' % j['error'])
        f = j.get('features', [])
        feats += f
        if len(f) < 1000: break
        off += 1000
    maxd = max((x['attributes'].get('RECORD_DATE') or 0) for x in feats) if feats else 0
    list_date = datetime.datetime.fromtimestamp(maxd / 1000, datetime.timezone.utc).date().isoformat() if maxd else None
    rows, seen = [], set()
    for x in feats:
        a = x['attributes']
        if not a.get('ADDRESS') or not a.get('COMPLAINT_NO') or a['COMPLAINT_NO'] in seen: continue
        seen.add(a['COMPLAINT_NO'])
        cd = datetime.datetime.fromtimestamp(a['RECORD_DATE'] / 1000, datetime.timezone.utc).date().isoformat() if a.get('RECORD_DATE') else None
        rows.append(dict(ukey='dayton|' + a['COMPLAINT_NO'], city='Dayton', case_no=a['COMPLAINT_NO'],
                         address=title(a['ADDRESS']), zip=None, problem=a['DESCRIPTION'].replace('DETERIOR...', 'DETERIORATED'),
                         kind='exterior', case_date=cd, status=a['STATUS'], list_date=list_date,
                         source='City of Dayton Accela incidents map layer (AccelaIncidents_UPDATE)'))
    log('dayton: %d open exterior cases, newest %s' % (len(rows), list_date))
    return rows


# ---------------------------------------------------------------- database
class DB:
    def __init__(self, envfile):
        env = {}
        for line in open(os.path.expanduser(envfile)):
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                k, v = line.split('=', 1); env[k.strip()] = v.strip().strip('"').strip("'")
        self.url = env['SUPABASE_URL'].rstrip('/') + '/rest/v1/city_citations'
        key = env.get('SUPABASE_SERVICE_KEY') or env['SUPABASE_SERVICE_ROLE_KEY']
        self.h = {'apikey': key, 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'}

    def call(self, method, qs='', body=None, prefer=None):
        h = dict(self.h)
        if prefer: h['Prefer'] = prefer
        req = urllib.request.Request(self.url + qs, method=method, headers=h,
                                     data=None if body is None else json.dumps(body).encode())
        r = urllib.request.urlopen(req, timeout=120).read()
        return json.loads(r) if r else None

    def open_keys(self, city):
        rows = self.call('GET', '?select=ukey&dismissed_at=is.null&city=eq.' + urllib.parse.quote(city))
        return {r['ukey'] for r in rows}

    def upsert(self, rows):
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        for i in range(0, len(rows), 200):
            chunk = [dict(r, updated_at=now) for r in rows[i:i + 200]]
            self.call('POST', '?on_conflict=ukey', chunk, 'resolution=merge-duplicates,return=minimal')

    def close(self, ukeys):
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        ukeys = sorted(ukeys)
        for i in range(0, len(ukeys), 100):
            part = ukeys[i:i + 100]
            inlist = ','.join('"' + k.replace('"', '\\"') + '"' for k in part)
            self.call('PATCH', '?dismissed_at=is.null&ukey=in.(' + urllib.parse.quote(inlist, safe=',"()') + ')',
                      {'dismissed_at': now, 'dismissed_by': 'city: closed', 'updated_at': now}, 'return=minimal')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry', action='store_true', help='fetch and parse only; write nothing')
    ap.add_argument('--env', default=os.environ.get('CITATIONS_ENV', '~/cardinal-inspections/spark/.env'))
    a = ap.parse_args()
    stamp = datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
    log = lambda m: print('[%s] %s' % (stamp, m), flush=True)
    db = None if a.dry else DB(a.env)
    summary, failed = [], False
    # Huber Heights
    try:
        hh_open, hh_closed = fetch_hh(log)
        if a.dry:
            summary.append('hh open %d, closed-by-city %d' % (len(hh_open), len(hh_closed)))
        else:
            have = db.open_keys('Huber Heights')
            db.upsert(hh_open)
            shut = have & set(hh_closed)
            if shut: db.close(shut)
            summary.append('hh upserted %d (new %d), closed %d' % (len(hh_open), len({r['ukey'] for r in hh_open} - have), len(shut)))
    except Exception as e:
        failed = True; log('hh FAILED, left alone: %s' % e)
    # Dayton
    try:
        day = fetch_dayton(log)
        if len(day) < MIN_DAYTON: raise RuntimeError('only %d open cases; looks broken' % len(day))
        if a.dry:
            summary.append('dayton open %d' % len(day))
        else:
            have = db.open_keys('Dayton')
            db.upsert(day)
            shut = have - {r['ukey'] for r in day}
            if shut: db.close(shut)
            summary.append('dayton upserted %d (new %d), closed %d' % (len(day), len({r['ukey'] for r in day} - have), len(shut)))
    except Exception as e:
        failed = True; log('dayton FAILED, left alone: %s' % e)
    log(('DRY ' if a.dry else '') + '; '.join(summary))
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
