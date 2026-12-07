-- Build 1534 — the full house page (Theo, 7 Dec 2026: "Build it"; design = round 10).
--
-- house_facts gains one column, sheet: the roof sheet for that lead, measured from the State of Ohio's public lidar
-- (squares, pitch, ridge/hip/valley/eave/rake, chimneys, trees, roof facing) plus the drawing (SVG) and a small
-- State of Ohio aerial photo of the roof. Measurements only: NO names. Read and write rules are the table's own
-- (1533): a rep reads a row only for a lead the projects rules already let them see; only admins write.
--
-- facts also gains keys (no schema change, it is jsonb): money (last sale, deed type, seller a person or a company,
-- county value at the sale, one-story sales nearby), occupancy (owner-occupied, homestead, rental registration from
-- the Treasurer's tax roll), tornado, flood (FEMA zone). No owner or seller names are kept.
--
-- Run BEFORE the index.html change. Idempotent. The data itself is loaded separately (outside the repo: it carries
-- client addresses). The app still works before this runs: it reads the rest and says the roof sheet is not made yet.

alter table public.house_facts add column if not exists sheet jsonb;

-- To undo: alter table public.house_facts drop column if exists sheet;
