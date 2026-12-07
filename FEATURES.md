- Filters cleaned up (Theo, 7 Dec, "like Perch"): one scrolling row; problem chips show counts and hide when empty; city chips follow a divider and tap again for all cities; subtitle reads "N houses, best doors first"; the long note is one short line under the row.

## Build 1533 — House report on every lead

- **Where:** a **House report** tile in the job menu (Sell row) on every client. `data-jm="house"` has its own router branch to `CardinalCitations.openHouse(pr)`; it is not a tab.
- **What:** the house screen from 1532 in client mode, over the client page, Back returns to it. Four questions (storm, roof age, our jobs nearby, rough size), More detail (county card, hail in 2 years, our jobs nearby, roof sheet line), Map. **No door score, no score parts, no knock buttons, no new-owner question** (Theo 7 Dec: company, phone and referral leads get the house facts and roof sheet, never a score or knocks).
- **Data:** `house_facts` (house_facts.sql), one row per lead, read only where the rep's own projects rules already show that lead. Worked out on the office PC by `roof-sheet/house_batch.py` + `house_load.py` (outside the repo: addresses). First run 7 Dec: 167 open leads (Lead + Prospect), 163 found, 110 with a Montgomery County card.
- **Not yet:** a new lead gets no report until the batch runs again (the Spark job is not built); only Montgomery County has county cards; the roof sheet is still a placeholder line.
- **Gate:** `gate_1533.js` (22 checks; RED on 1532).
