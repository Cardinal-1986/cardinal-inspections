"""Build 1549 - the Pre-Install Guide is no longer emailed automatically.

Theo, 29 Dec 2026: "The pre roof checklist in the crm. With it auto sending, it could cause issues."
Shown the five sends so far (two looked wrong: a job still at Prospect, and a windows job that was
tagged Roofing) and the plan, he said "yes".

Since 1111 a build day booked (adb.create) or a job attached to one (adb.update) emailed the client
the guide with no confirm. The fix is removal only: the two call sites go. The guide's own
"Email to client" button on the job page is untouched, so the office sends it by hand once the
date is real. autoOnAppointment stays exported (old gates call it) but nothing in the app calls it.

  python patch_1549.py      run from the repo root; writes index.html in place
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import patch_lib as pl
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
PATH = os.path.join(ROOT, 'index.html')
src = pl.load(PATH).replace('\r\n', '\n')
orig = src
assert '1549: the Pre-Install Guide is sent by hand' not in src, 'already applied'

# 1. adb.create - a new build day no longer emails the client
OLD = ("      __apptNotifyBooked(fields, false);     /* 1382 \u2014 the booker and the rep, fire-and-forget */\n"
       "      /* 1111: email the client the Pre-Install Guide when a roof build day is booked. */\n"
       "      try{ if(window.__apptEmailPreInstallGuide) window.__apptEmailPreInstallGuide(fields); }catch(_g){}\n")
NEW = ("      __apptNotifyBooked(fields, false);     /* 1382 \u2014 the booker and the rep, fire-and-forget */\n"
       "      /* 1549: the Pre-Install Guide is sent by hand (Email to client on the job), never on booking. */\n")
src = pl.sub(src, OLD, NEW)

# 2. adb.update - attaching a job to a build day no longer emails the client
OLD = ("    /* 1111: same for a job attached to an existing build day. */\n"
       "    try{ if(fields.project_id && window.__apptEmailPreInstallGuide) window.__apptEmailPreInstallGuide(merged); }catch(_g){}\n")
src = pl.sub(src, OLD, "")

# 3. comments that describe the old behaviour
OLD = ("  /* ONLY what changed \u2014 a patch carrying project_id means \"a job was attached\"\n"
       "     to adb.update, which buzzes production and offers the Pre-Install Guide */\n")
NEW = ("  /* ONLY what changed \u2014 a patch carrying project_id means \"a job was attached\"\n"
       "     to adb.update, which buzzes production */\n")
src = pl.sub(src, OLD, NEW)
OLD = ("  /* 1111: manual re-send of the Pre-Install Guide (auto-sends on scheduling; this\n"
       "     covers a job scheduled before the feature shipped, and re-sends). Roofing only. */\n")
NEW = ("  /* 1111: send of the Pre-Install Guide. Since 1549 this button is the ONLY way it is\n"
       "     sent (it no longer goes out on scheduling). Roofing only. */\n")
src = pl.sub(src, OLD, NEW)

# 4. the app stamp and the changelog
assert src.count('v2026-12-28 build 1548<button') == 1
src = src.replace('v2026-12-28 build 1548<button', 'v2026-12-29 build 1549<button')
m = list(re.finditer(r"\n( *)\{ b: ?1548,", src))
assert len(m) == 1, len(m)
ENTRY = ("\n" + m[0].group(1) + "{ b: 1549, d:'2026-12-29', t:'The Pre-Install Guide waits for you', "
         "s:'Booking a build day, or putting a job on one, no longer emails the client the Pre-Install Guide by itself. "
         "Send it when the date is real with <b>Email to client</b> on the job page.' },")
src = src[:m[0].start()] + ENTRY + src[m[0].start():]

pl.write_atomic(PATH, src)
b = open(PATH, 'rb').read()
if b.count(b'\r\n'):
    open(PATH, 'wb').write(b.replace(b'\r\n', b'\n'))
print('1549 written:', len(orig), '->', len(src))
