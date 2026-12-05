import io
# perch 13, third part: the build log section. Sample values only: the repo is public.
# Run from the worktree root: python -X utf8 -I .claude/skills/cardinal-build/scripts/patch_perch13c.py
NBSP, CR = chr(0xA0), chr(13)
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace(CR + '\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)

LOG = '.claude/skills/cardinal-build/docs/cardinal_build_log.md'
b = load(LOG).rstrip('\n')
assert b.count('## perch 12 (4 Dec 2026)') == 1 and b.count('## perch 13 (4 Dec 2026)') == 0
assert b.count(NBSP) == 1, b.count(NBSP)
b += """

## perch 13 (4 Dec 2026) - past jobs
- Theo, 3 Dec, on the deck's "Installs" pages 16-17: "yes to all". Seven pieces, phone and computer layouts both.
- Past jobs: the installs list (`past_installs`) is read the first time it is needed (the menu, Past jobs, To OK, the map's Finished roofs, Show a customer, a client page), never at start-up, and stays its own list; nothing is added to the clients. A "Past jobs" row with its count under Show off. The list searches street or town, filters by trade (All, Roof, Siding, Gutters, Windows) and by colour (a sheet of the colours present, with counts; the chip leads the row so a phone always shows it). A row shows the finished photo, or a tile tinted with the colour, street, town, month and year, colour and trade. A past job: the photos, Installed, the colour and where it came from (supplier order, the shingle wrapper, the office, or by eye), the trade's facts, Directions, and Open client when its address matched a client. At a computer the list is a card grid and a job is photos left, facts right. The read names no private column, and not `rep` (it can carry a former partner's name).
- Names and pay: `is_perch_admin()` is asked once after sign-in and only decides whether the closed "Admin details" button is drawn (lock, "Theo and Joan only"); it is not the wide/full-access flag. `past_installs_private` is asked for only when an admin taps it, never before, never opened by itself; the database is what refuses everyone else. Not reachable from Show a customer.
- Show a customer: on a client not yet Complete, in the status card (phone) and the right-hand panel (computer). Colour chips of roofs that have a finished photo cleared for customers, the client's own colour first; roofs in that colour nearest the client's house (not the phone), street, town, distance and month, a 48px Directions button, and Compare where a before and after from the same spot are both cleared. "Street and photos only. No names, no prices." No way into the past-job page. A client with no location is told so.
- Before and after: a dark sheet, the before photo clipped over the after by a slider (arrow keys work, 44px thumb, a round handle on the line), dated labels, the colour and its source underneath; Esc or the close button.
- Map: a "Finished roofs" chip pins every past roof with a location, filled with its colour (grey with a dashed ring and "Colour not on record" when there is none), a Colour sheet filters them, each pin takes taps on a clear 44px circle, and the card shows street, town, month, colour, Directions and Open, never a name. The other chips are unchanged.
- To OK opens (Checklists and Showcase stay Soon): "Needs a finished photo" lists CRM jobs that reached Complete on or after 4 Dec (from their completed, invoiced or closed time) with no After photo, each with Ask crew (posts "Needs a finished photo" in the job chat through the chat's own insert) and Add from library (opens the client with After on and the photo library straight away); a closed section counts the past jobs without a finished photo; a line says spoken notes and AI guesses land here later.
- A client's colour: "Roof colour: ... · from the supplier order" with a link to the finished job, when a past job is linked to that client.
- Measured 4 Dec (SELECT only): both tables exist with every column Perch reads, and both hold 0 rows, so until the import runs Past jobs reads "No past jobs loaded yet." and the map's Finished roofs is empty.
- Second part, from the screenshots: the Colour chip had been off the right edge of a phone; the photo strip snapped its first photo to the screen edge; Compare squeezed street names on a phone (now a round 48px button with the same spoken name); the compare handle and colour line; the dashed ring for no colour.
- gate_perch1.mjs 155 -> 200 checks against sample rows (sample streets, a sample crew and invoice); To OK's Soon check now checks it is gone, and the menu check lists Past jobs. On perch 12 (29190a5) the new checks report red without crashing (153/162). Not run: real rows, real photos (no `past-installs/` files yet), a real phone, Theo's monitor.
"""
assert b.count(NBSP) == 1 and CR not in b
save(LOG, b)
print('log', len(b))
