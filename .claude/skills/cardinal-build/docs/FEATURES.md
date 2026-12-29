# Cardinal Resource App — Feature Inventory

**Purpose: a map of what already exists, so nobody — human or AI — builds a second version of something that's already here.**

**Rule: read this before proposing any new feature. If something related exists, extend it.**

*Worked forward to **build 627** on 8 Aug 2026. The body of this file was written at 427 with sections
added through 546; **Crews (547–556), builds 557–573, the Vision suite, Cardinal Studio, the
Production dossier (603), OC Colors (615–623) and builds 624–627 are appended at the very bottom, in
that order.** The `CHANGELOG` array in `index.html` remains authoritative for what shipped and covers
468–542, which still has no narrative entry anywhere.*

*⚠️ **Section stamps outrank the header stamp.** This file grew by appending, so a section written at
427 is still a 427 section no matter what the header says. Trust the date on the section you are
reading, and check `cardinal_build_log.md` — the one doc that never fell behind — when they differ.*

*Written at build 427 · 29 July 2026, with sections added at 456–474. For anything since, read the `CHANGELOG` array in `index.html` — it is the only record that survives work done outside this folder.*

> **Four features were "built" on this project that already existed** and were merely unreachable or plain-looking: manual estimates (dead stub), the photo Attach bar (buried under the nav), the punch-list profile card (mounted to a hidden anchor), and the **Team page** (in the burger menu the whole time — build 373 restyled it rather than adding a second directory). When something appears missing, **first assume it exists and is buried.**

---

## Chrome — header + universal banner

| Piece | Where | Notes |
|---|---|---|
| Header bar: ☰ · gold home · CRM title · 🔍 · ＋ | `cr-hd2` | Title **40px, solid `var(--hac)`** — the same accent as the ＋ button, so it matches per CRM (373). Header search **retired** (372) — hidden in CSS, element kept so its wiring survives |
| **Banner nav** | `cr-banner` | Home · Contacts · Leads · Photos · Track · Reports · Production ▾ · Tools ▾ · **CRM switcher** · square search. Lives **inside `header.site`** (346) so it scrolls with the header. Per-CRM skin via `body[data-crm]`. **Resolve-or-hide routing**: an item hides if its opener doesn't exist — deferred to `DOMContentLoaded` so later modules count |
| CRM switcher | `#cbCrm` | Desktop only. Sets the active chip **and** `body.dataset.crm` immediately, then routes — reading the old value first made it need two clicks (369) |
| Ribbon | `cr-hd2` | Gold home + clock / PO + client name; `body.projopen` swaps clock → client context |
| Bottom bar | `pnc` + relocations | Portal chip · health shield · history ◀ ▶ |

`window.CardinalHeader = { build, skin, crm }` — **`crm` is `crmNow` and recomputes on call.** `skin()` publishes the result to `body.dataset.crm`, which is the DOM mirror everything else reads (6 sites) and the only thing CSS can gate on (`body[data-crm="community"]`). Call `crm()` when you need it fresh before `skin()` has run; read the attribute otherwise.

**Retail surface (retail-B, committed at source in 335):** ground `#202329` at the base, not an override layer. The 21-rule `body[data-crm="retail"]` layer is **deleted**; a light-on-paper `@media print` block ships beside the other 14.

---

## Retail light theme (`rb-light`, 374–388)

**A second theme for Retail only**, layered on the committed dark base — not a replacement for it. Dark remains the default.

- **Switch:** the moon/sun button, bottom-right. `window.CardinalRBTheme { toggle, isLight, setLight }`, persisted in `localStorage` under `cardinal.theme.rb`. Sets `data-theme="rb-light"` on `<html>`. **Visible only when `body.dataset.crm === 'retail'`** — Claims and Community are untouched.
- **Mechanism: CSS custom properties, `--rbe-*`**, defined once in `:root` and again under `:root[data-theme="rb-light"]`. One variable swap drives both themes. **This is not an override layer** — that pattern was deleted at 21 rules in retail-B and must not come back.
- **The palette is red/black**, not gold: `--rbe-acc:#c8202e`, `--rbe-accdk:#6b0f18`, `--rbe-acclt:#d4424c`, ground `#f7f7f7`, panels `#fafafa`.
- **`--bg` is the global page ground** (386). Retail-B's iron `#202329` in dark, `#f7f7f7` in light. Pages whose content doesn't fill the viewport (Photo Activity, empty states) show it directly.

**Covered:** Estimates · All Leads & Jobs · Home (pipeline circles, Work Schedule, Accounts Receivable, Recent Leads, Today, Punch strip, Client Projects cards, activity strip + feed) · Photo Activity · Team + Production calendars.

**Not yet covered:** client profile page · standalone Punch page · Production board · Reports · Contacts/Client Directory · Sales Floor · everything in Claims and Community.

**Colours that stay fixed in both themes — semantic, not decorative.** Do not "finish the job" by tokenizing these:
- Milestone/pipeline circle colours (L·P·A·C·I) and the white letters/digits on them
- Status spines and stage-colour accents (`--sc`, `--stgc`, `--rcn`, `--pc`)
- The **lavender PO** on client cards (a deliberate distinguishing choice, see Clients & projects)
- Urgency red, priority colours, CRM badge colours (retail gold `#c9a227` / insurance teal / **community green** — community moved off blue at 427+)
- The AR chart's amber bars, the Activity Count orange figures
- The lit favourite star
- Photo captions (`.phn`) — they sit on the **photo**, not the page
- The chrome-bar blacks (`--cr-black` in the estimates mount) — white text sits on them

**The calendars are the one deliberate exception to the token rule** (387). Dark mode's cream-on-iron is a real design; light mode gets scoped `:root[data-theme="rb-light"] .teamcal` overrides (Option C, red-tinted paper) and the dark original is untouched.

**The header chrome is independent.** `body .site{--hbg/--hln/--hac/--tgrad}` is per-CRM and does not follow the page theme — dark chrome framing a light page is intended.

---

## Clients & projects

Base directory, profile (`#projectView`), create/delete, portal assignment, `convert_client_type`, recent clients, global search, PO numbers via `nextPo()` / `CardinalPO`, rep filter.

**Column gotcha: the client name column is `name`.**

**Client cards are the Badge layout (370) — no cover photos.** Gold monogram in the old image slot, gradient name, **lavender PO**, address, chip row (stage · rep · docs · last touched), Call / Text. Milestone colour runs as a left rail. Mobile rows near-full width; the desktop **Client Projects gallery scrolls horizontally**, 10 cards per row (365). `cover_image` still feeds the **client profile header** — that feature is untouched.

**Base profile internals — borrowed by other modules, don't rename:**
- **Job Menu** = `.jatile` divs in `#jaGrid`, one delegated listener reading `data-ja`.
- **Location** = `#dbMap.dbmap` inside an `.acxsec` accordion — **now above the Job Menu** with a Map/Satellite pill and a Directions chip (348).
- **Google Reviews** = `.acxsec.rvsec`. Section headings = `h3.projsec`.
- **Punch List card** = `#cr-pp-mount`, after `#jaGrid`.

**The Keeper profile (342 · 348 · 349):** iron hero card with a neon stage spine, gradient PO + name, phone/email tappable on the name row, Switch Primary / Add contact and extra contacts in the hero (the Contacts section is retired), Location as a live map card, and **Payments / Punch / History as opening pills** — History in the Cardinal-red timeline. Insurance keeps its own skin throughout.

**Client Directory** (`cliList`, brass, 341): one directory across all three CRMs, per-CRM milestone filters keyed `crm|storedStage`, CRM bottom bar with counts, admin multi-select delete, favourites preserved. Opts out of the portal pre-filter via `renderClientDirectory.__crPortal = true`.

---

## Punch & Repairs (`cr-punch`, 361 · 366 · 368)

**One shared data layer: `window.CardinalPunch { rows, reload, toggle, update, openCount }`** — one query, one write path, reused by every surface. Never add a second.

- **Per-CRM home strips** — `CardinalPunchStrip.html(crm)` renders that CRM's three most pressing open items with a **See all ›** door. Retail iron, Claims teal, Community light.
- **Unified page** (`#punchView`, banner → Production ▾): every CRM at once, retail iron+gold. Grouped **Urgent → Open → Completed**, CRM tag per card, directory-style sort chip + reverse + two-level filter sheets (CRM · Status · Type · Assigned To) and a desktop filter rail.
- **Active / Scheduled tabs** — an item with a `scheduled_at` moves to Scheduled; closing it returns it to Completed on Active.
- **Detail sheet** — customer (tap to open the profile), tap-to-call phone, address → directions, sales rep, **assignee dropdown** (full roster), **priority dropdown** (Urgent red · Normal orange · Low yellow), created + scheduled dates, notes box, photo strip.
- **Five photos required to close.** Camera or upload, stored in Supabase storage with an inline fallback; the counter reads "n of 5 required" and closing is refused below that.
- Table: `punch_items` (`project_id, title, detail, kind, priority, assigned_to, status, created_by, done_at, done_by, photo_url, scheduled_at, photos`).

---

## Team Directory (`cr-team`, 373)

**Standalone light page — no CRM skin.** Burger → 👥 Team. Crew Board grouped **Admin · Production · Sales** (no counts), black/red/white, 18px names, 17px tap-to-call numbers, call/text/edit per row, search, and **+ Add teammate**.

Reads and writes **`team_profiles`** (`email, name, title, phone, photo`) — the same table behind the punch assignee dropdown and the activity-feed avatars, so a number fixed here is fixed everywhere. Roles derive from `ADMIN_EMAILS` / `PRODUCTION_EMAILS`, then `title`, defaulting to Sales. **Admins add; anyone edits their own row.**

---

## Photo Activity (`cr-photos`, 345)

Global `#photosView` — every photo across every job, newest 200, grouped Today / Yesterday / date with counts, client name on each thumbnail, client search, tap-through to the profile. In the banner as **Photos**.

---

## Home (retail)

Pipeline circles (L·P·A·C·I) with white counts and light stage labels (362) · Work Schedule counters — **Completed blue · Jobs Today lavender · 30 Day Outlook forest green**, white labels (371) · Accounts Receivable · **Recent leads + Today band** (350) · twin calendars with the cardinal art as **red→gold gradient masks** (347) · activity rail with rep avatars via `avatarHtml()` · Client Projects gallery.

---

## Community CRM (green `--ccm-*`, rebuilt 359–364, re-themed 427+)

Light desktop-wide layout replacing a 680px phone layout that had **zero media queries**. Tabs **Bids | Partners | Clients** in the header slate-blue with bold separators.

- **Bids** — KPI strip, full-width **Due soon**, Partners and Waiting-on-you side by side, **All bids collapsed** at the bottom.
- **Partners** — roster grouped by type (community programs / property managers / general contractors).
- **Clients** — client table with by-partner and by-stage tallies, rep profile circles.
- Every panel is a **fold**, open by default (All bids the exception). Cards carry depth and a **slate-gradient border**.
- **Bids are editable** (356) — a pencil on each bid row opens the bid form pre-filled; `CardinalNewBid.edit(id)` opens it from anywhere.
- Partner colour coding by name: Habitat green · Community Action yellow · Dayton Home Repair Network blue · Rebuild pink. **Colour is name-matched, not a stored field** — a new partner reads neutral until that's changed.
- Modules: `cr-ch2` (home), `cr-cc` (client page), `cr-nbid`, `cr-cpartners`, `cr-cprop`, `cr-wo`, `cr-can`.
- **Community Analytics (`cr-can`) is a CARD PER PARTNER (1092).** Habitat first (same `/habitat/i` rule as cr-cpartners), each card: open estimates, out-for-pricing, awarded, win rate, oldest-open aging pill, and **tarps up** (Theo's aging-tarp count — `tarped_at` set on an unfinished job). Summary strip: Out for pricing / Awarded / Win rate / Tarps up. Opened by a **chart button in the hub tab strip** (`.cc-analytics`, reuses the existing `data-go="analytics"` handler) — moved out of the Tools list. Every ink is a `--ccm-*` token; `pcolor()` name-matches the four documented partner colours for the 4px card edge only.

---

## Insurance CRM (Cardinal Claims)

`cardinal_truth_home` (`cr-cth`), `insurance_clients` (`cr-ic`), `sol_intake` (`cr-sol`, Scope of Loss reader, files to 20 MB), `supplement_panel` (`cr-sp`), `insurance_unify` (`cr-iu`), stage machinery (`cr-insstage`), Adjuster Directory (`cr-adj`). ACV/RCV/depreciation/supplement tracking.

**New insurance leads accept a Scope of Loss (358)** — attach the carrier scope on the lead form; saving opens the new claim and runs the existing reader against it. Optional; without a file the form behaves exactly as before.

---

## Estimates

**Entry point (379):** the burger menu's 💰 **Estimates** and the ⌘K palette both open this page. The duplicate "⚡ AI Estimates" menu entry was retired — AI estimating is the red button inside the page. A legacy flat-table estimates view still exists in `LIST_DEFS` but is now unreachable.

**One merged API since 308** — `Object.assign(window.CardinalEstimates || {}, {...})`. Status lanes since 339: **Unsent → Sent → Accepted**, Status ∩ Rep ∩ Trade filters, ⚑ at 5+ days, **no caps and no auto-archive**, desktop dual-pane with live pipeline sums. `estimate_line_items` is the shared price book. Photo attach via `#cr-pae-actionbar`.

**Per-line Detailed / Flat (1096).** Each line carries its own `flat` boolean (jsonb, no schema change — `save()`/`currentState()` strip only `_lid`). A **Detailed | Flat** segmented switch (`.cr-est-rowmode`) sits on every line: Detailed multiplies `qty × unit_price`; Flat collapses Qty/Unit away (`renderLine` → `.pricing.lump`) to one description + one lump `amount`. `computeTotals`, `refreshTotals`, `buildDocHtml` (client proposal — a flat line spans qty/unit/rate with `colspan="3"`, clean scope) and the Community bid sheet all decide **per line**. Toggling to Flat seeds the lump from `qty × rate` and focuses the price. Keyboard: **Enter** on the last money field spawns a new line in the same mode; **Tab** walks to the next line's entry (Qty detailed / Description flat). Old globally-lump estimates (`itemized === false`) migrate to per-line flat once on open, guarded. **This retired the old global "Qty / unit" checkbox** — the per-line switch replaces it.

**Line-item sections (1097).** Lines group into titled sections. Each line optionally carries `section_id` + `sec` (jsonb, no migration). `estGroups()` → **`window.crEstGroups`** is the ONE grouping model, read by the editor (`renderLinesGrouped`/`renderSectionHead`), the proposal (`buildDocHtml`) and the Community sheet — grouped by first appearance, ungrouped lines under an implicit **General Scope** (id `''`). **A single ungrouped group renders flat, no banner** — legacy/simple quotes untouched. Editor section header: chevron collapse (`secCollapsed`, UI-only), editable title with `<datalist>` autocomplete, **live subtotal badge** (`refreshTotals` repaints it), ▲/▼ block reorder (`moveSection` rebuilds the flat array, sections stay contiguous), per-section **+ Line** (`addLineToSection`), a **+ Section** button, and a per-line move-to-section `<select>` (`moveLineToSection`). `addLineAfter` inherits the section + mode. Proposal/Community print each section as a banner (`tr.sec-banner`, Cardinal-red divider) + per-section subtotal before the grand total. `--est-*` porcelain tokens.

**Saved assemblies (1098).** An assembly = a named bundle of lines that injects as one titled section. **Hybrid storage:** **6 defaults in-code** (`EST_ASSEMBLIES` — Theo's curated cross-trade set: Full Roof Replacement (OC Duration) + Metal/Standing Seam under Roofing, Composite/Vinyl Siding, Aluminum Fascia & Vented Soffit, Seamless 6" K-Style Gutters, Full-Frame Window Replacement — all $0), custom ones in **`estimate_assemblies`** (`estimate_assemblies.sql` — shared read, author/admin write, `created_by DEFAULT my_email()`). **+ Assembly** opens `#cr-est-picker` in `'assembly'` mode (`renderAssemblyPicker`, grouped by trade); each card carries an optional numeric input → `expandAssembly` scales the field lines by **two axes** (`per_sq` × squares, or `per_unit` × count for windows), leaves LF/EA base lines at their starting qty, keeps flat, drops `per_sq`/`per_unit`; the input is labelled Squares or Windows. `injectAssembly` stamps a fresh `section_id`+title and appends. **Save as Assembly** on a named section header (`saveSectionAsAssembly`) names it by the section title, strips editor keys, inserts. `loadAssemblies`/`deleteAssembly` degrade to defaults-only if the table is absent. Defaults can't be deleted. Gated: `harness_estasm1098.js` + `render_estasm1098.mjs`.

**Proposal polish (1099).** The client-facing estimate (`buildDocHtml` in `cr-epub-script`) reads as a finished proposal. Section banners carry a red left accent + deeper tint (`#f3efe8`) — refined **in place**, one `tr.sec-banner td` rule, not stacked. Faint zebra on **item rows only** (`tr.zeb td{background:#f7f6f3}`): `rowFor(l, zi)` computes the class and a continuous `_zeb` counter threads the section map so banners/subtotals are never striped. Print protection: `tfoot{break-inside:avoid}`, `h2.sec{break-after:avoid}`, `tr.sec-banner{break-after:avoid}`, deposit box + card `avoid-break`. Closes with an **Acceptance & Authorization** card (`acceptBlock`) — money recap (Contract Total / Deposit Due at Signing % / Balance; deposit+balance cells only when a deposit exists), authorization line, Client + Cardinal signatures; labels use `--muted` (≥4.5:1). A **Hide subtotals** toggle in the preview toolbar flips `body.hide-subs` (hides `tr.sec-sub`) for a simpler one-number quote — preview/print only; the published doc keeps subtotals. Gated: `render_estdoc1099.mjs` (shipped `buildDocHtml`, WCAG contrast) + `harness_estdoc1099.js`.

**Roof Options — Good / Better / Best (1140).** An **Options** button in the estimate toolbar (`#cr-gbb-btn`, `cr-epub-script`'s `injectButton`) builds one client-facing sheet showing **two or three of a project's saved estimates side by side** — Good / Better / Best — the middle of three badged "Most chosen", an initial box on each, one signature block. **No new table:** it reads estimates via `CardinalEstimates.loadForProject` (build one, **Duplicate** it — 1138 — change the shingle, save; those are your tiers) and `publishGbb()` writes through the same `window.db.create` rails as a single estimate, opening as a shareable / printable / signable document. `buildGbbHtml(tiers, project)` renders each column from that estimate's **own** line-item names (`gbbBullets`, real scope) + its `total`; a per-tier **monthly** field renders "or about $X/mo financed" + a footer financing note, and is blank-hides (the slot for a Service Finance payment). The picker `#cr-gbb-pick` (`<style id="cr-gbb-styles">`, id-scoped dark, literal colours — 448-449 immune) pre-fills Good/Better/Best cheapest→priciest; one estimate can't fill two tiers. Exported `CardinalEstimatePublish.buildGbbHtml/publishGbb/openOptions`. Gated: `gate_1140.mjs` (Chromium — 3/2-tier structure, badge only on middle-of-three, picker→Generate→`db.create`; control RED on 1139).

**Roof Options financing (1142).** The picker's **Financing plan** dropdown (`.gbbp-plan`) carries Cardinal's three Service Financial programs: 9.99% APR / 120 mo, 6.99% APR / 60 mo (amortizing), and 24 months no payment, no interest (deferred). `GBB_PLANS` + `gbbMonthlyPayment(principal, apr, months)` (standard amortization; 0% → principal/months). `buildGbbHtml(tiers, project, plan)` computes **each tier's monthly from its own total** — an amortizing plan renders "or about $X/mo" per column with `{apr}% APR for {months} months through Service Financial · subject to credit approval (W.A.C.)` in the footer; the deferred plan shows the no-payment promo in the footer with no per-column monthly; None hides financing. A tier's own `monthly` is a legacy fallback used only when no plan is passed (this replaced the 1140 per-tier manual monthly input). **(1143)** the dropdown now carries the full Service Financial catalog (34 plans) grouped into `<optgroup>`s — same-as-cash (2003–2024), 0% equal-payment (3025–3072), deferred-interest (1006–1024), reduced-interest 4xxx, and FEMA — with per-family math: `factor` uses Service Financial's own payment factor (`total × factor%`), `equal0` = `total / months`, `fema` amortizes the paying term, same-as-cash/deferred show a footer promo with no monthly. `gbbPlanLabel`/`gbbPlanFooter`; a tier outside a plan's `[min,max]` shows no monthly. **Dealer fees are not stored (public file).** Gate: `gate_1142.mjs`. Open: no live dealer apply-link yet (needs Theo's Service Financial application URL).

**Financing Rates reference (1153).** A staff-only full-screen reference at **Menu → Selling → Financing Rates** (`#cr-fin`, `window.CardinalFinanceRates`/`showFinanceRates`, `cr-fin-script`+`cr-fin-styles`, Blackout single-theme). Lists the whole Service Financial catalog grouped like the portal, with plan #, program, rate, term, payment factor, loan range; a header **amount box** computes each plan's monthly live (`CardinalEstimatePublish.planMonthly`). Reuses the ONE catalog — `cr-epub-script` exports `plans`/`planGroups`/`planFooter`/`planMonthly`; `gbbPlanMonthly` is the shared math (`tierMonthly` delegates to it). **Dealer fees are admin-only:** `finance_plan_fees` (`finance_plan_fees.sql`, `is_cardinal_admin()` RLS; fee VALUES loaded to Supabase, never committed). The screen shows the gold Dealer-fee column only when the RLS-gated fetch returns rows (admins); reps and the public file get nothing. Registered at all five nav sites (hideAllViews/ROUTES/menu/wrapNav/navRestore). Never customer-facing. Gate: `gate_1153.mjs`.

**One-tap send-for-signature (1141).** A **Text to sign** button on the document toolbar (`#textSignBtn`, beside Email to client) does the whole send in one tap: `saveCurrent()` → `ensureShareToken()` → opens the phone's Messages app via `sms:<digits>?&body=<note + link>` pre-addressed to the client and pre-filled with the secure `/api/share?t=` link (the app's existing sms-deep-link convention). No phone on file → copies the link + prompts. Works on every document type. **The estimate proposal is now actually signable from that link:** `buildDocHtml`'s client acceptance label is `Client Acceptance &nbsp;|&nbsp; Date` (was "Client Signature & Date"), which is the exact form `share.js`'s `SIGN_RX` / `clientsign.js` match to inject Accept & Sign and stamp the signature — the 1027/1099 redesign had silently left it review-only. Gate: `gate_1141.mjs` (SIGN_RX signability + both button branches; control RED on 1140).

**Document rule:** anything needing share / email / signature / print goes through `window.db.create(title, html, projectName, projectId)` → `inspection_reports`.

**Downloads (363):** `window.CardinalDownload { html, frame, url, safe }`. Download sits beside Print / PDF in the document editor and the contract viewer; document list rows already had one. Files save as standalone `.html` — **not true PDF**; a real `/api/pdf` endpoint is still unbuilt.

---

## Navigation & history

Two routers coexist. The modern one (`cardinal-nav`) tags its states `{app:'cardinal-nav'}`; the legacy hash router **yields on those states** (367) — before that it fell through to `showHome()` and hijacked every Back. Punch, Photos, Community hub and Estimates record history via `wrapNav`. New full-screen views must be registered in **`hideAllViews()`** *and* given a restore case.

`hideAllViews()` also **releases a stuck `body{overflow:hidden}`** (364) — modals set it and navigating away never cleared it, which made whole pages unscrollable.

---

## Resource Library (`rlPage*`, builds 442–484)

**CompanyCam import (468, admin only).** Library assistant → **📸 CompanyCam** → narrow by
tag and date → tick → file. Captions come across as titles; where the crew marked a photo up you
get the marked-up rendition. Photos flagged `internal` in CompanyCam are never shown — the route
refuses them, so no UI bug can leak one. Files through the **existing** `library` bucket +
`library_items` pipeline, so imports render as thumbnails via 467 with nothing added.
Back end `api/companycam.js`; `COMPANYCAM_API_KEY` in Vercel, never in the app.

**469–471 — making the importer actually reachable.** 468 shipped it working but unusable, and
each of these is a regression of mine, named as such: **469** the click delegate was bound to a
node that is replaced on every render, so the buttons were inert; **470** the panel CSS was scoped
to an ancestor the panel does not sit under, so it rendered unstyled; **471** the librarian may
request photos by emitting a `~~photos` block — **the model never receives photo data**, only
writes a search, and `api/companycam.js` refuses anything flagged `internal`.

**472 — caption search.** The v1 API has no text search (eleven parameters, none a query), so the
route pages and matches captions itself. Capped at 8 pages / 800 photos.

**473 — the photo index.** `/api/companycam-status` measured the account at **61,649 photos**, so
472's 800-photo ceiling was **1.3%** of it — a photo from last winter was unfindable however it
was worded. `companycam_index.sql` mirrors the metadata into Postgres; **Build index** in the panel
drives a resumable sync (`api/companycam-sync.js`, six pages a call, cursor returned, ~617 pages /
~7 min / zero Gemini). `api/companycam.js` searches the index when populated and falls back to the
live API when not. Internal photos are **never written to the mirror** — otherwise the index
becomes a way around the flag. RLS: admins read, service role writes, **no write policies at all**.

**476 — the caption search had nothing to search.** The first full sync indexed 60,485 photos and
proved **only 79 carry a caption** — 0.13%, flat across every year. 472 was built over a field this
account does not use. `project_id`, `creator_name` and `captured_at` **are** populated on all
60,485 across **775 jobs**, so `companycam_projects.sql` syncs the job names and the FTS index now
covers caption + project name + project address + creator. Ask for a street or a partner and you
get the pictures. **Measure the data before building the search over it.**

**477 — the counter.** A resumable run that starts over with no cursor must reset its counters too.
It didn't, and the panel read `87,096 of 61,649`.

**478 — the AI caption trial (admin only).** Captioning 60,406 photos means sending customers' job
photographs to a third party. That is **not a decision to make on Theo's behalf**, so the button
does **50** and reads them back. The backfill is deliberately not built. **Retired 5 Dec 2026 (haiku describe):**
`sample_captions` now answers 410 "Retired: replaced by photo-describe" and writes nothing; Claude Haiku describes
every photo through `api/photo-describe.js` instead.

**479–480 — the panel was a dead end.** The ask box was hidden whenever the CompanyCam block was
open, and there was no way to see a photo bigger than a thumbnail. 480's corner expand button
reuses `window.CardinalResourceImages` and calls **both** `preventDefault()` and
`stopPropagation()` — the tile is a `<label>` wrapping a checkbox.

**481 — ⬇ Save to device.** Tick photos → save them to the phone or the computer. Share sheet first
(Photos / AirDrop / Messages in one step), one spaced anchor click per file otherwise — the shape
the job gallery has used since 216. `ccPicked()` is the single reader of the ticked set, shared with
filing. **The ticks stay set afterwards**, unlike filing, so the same set can then be filed.

**482 — ✏️ Draw on it.** The pencil in a tile's corner opens **`cr-ped-script`, the photo editor
that already existed** for job photos — pen, arrow, circle, text, rotate, undo, six colours. It was
never rebuilt, only reached. `open(p, opts)` gained `opts.onSave` (take the blob, skip the editor's
own Supabase write) and `opts.extra` (one more header button); both default absent, so the
job-photo path is unchanged.

- **The bytes come through `api/companycam.js`, never the CDN.** A cross-origin image **taints** the
  canvas and `toBlob()` then throws `SecurityError` — markup would draw fine and fail only at save.
- **The CompanyCam original is never written to.** Nothing here holds a CompanyCam write scope; the
  editor is handed a copy. The marked-up version is a **new** `library_items` row titled
  `Marked up — …` and sourced `CompanyCam <id> (marked up)`.
- Save goes to the section chosen in **Put them in**; **⬇ Device** goes to 481's share sheet.
- `ccDeliver()` and `ccFileBlob()` are shared with 481 and `ccSave()` — one pipeline each.

> ⚠️ **`cc-` is two namespaces.** Inside `cr-lib-script` it means CompanyCam; elsewhere in the file
> it means Community (`data-cc-editbid`). Grep the block, not the prefix.

> ⚠️ **`annotated` is meaningless.** It is `true` on all 60,485 rows — CompanyCam returns a
> `web_annotation` URI whether or not anyone drew on the photo. Filed, not fixed; no caller depends
> on it.

**483 — the sheet fits the phone.** `#rlLibPanel` is a bottom sheet pinned to the bottom of the
layout viewport, which on an iPhone is under the home indicator, and `.lb-box` reserved nothing —
so the ask row was behind it. Now `padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))`
plus `max-height:88dvh` after the existing `88vh`. **Both conventions were already in this file**
(`.cr-ped-tools`, `.cr-est-body`, `#cr-est-picker .box`); the panel was the exception. The sheet
still meets the bottom edge on purpose — its corners are rounded top-only.

**484 — Build index reads job names FIRST.** Was photos → names; now **names → photos → stamp**.
The names are ~8 pages against 617, so going last meant a seven-minute wait for a fifteen-second
result. New admin-gated `action:'stamp'` runs only the backfill RPC, for photos a run just added.
A failed name pass does **not** stop the photo index; a failed stamp does **not** fail the press;
a failed photo pass still reports, as before.

> ⚠️ **The project pass only fires at the tail of a Build index press.** That is why 476 shipped
> and the database still read `0 jobs` — nobody had pressed the button since. 484 moved it to the
> front, but the rule stands: **nothing in the CompanyCam index updates without a press.**

The panel reports the **uncaptioned count**, which is the honest reason a search comes back empty
and the exact size of any future AI-captioning job.


*Written 30 July 2026 against build 456. Absent from this file until now — the 428–451 span
shipped it with no record outside the in-app changelog. Counts re-measured at build 463.*

A reference library with an AI librarian, mounting into **`#resourceLibraryView` only**, as
a fixed overlay. **31 static `rl-page` divs** (35 in the DOM once NACHI builds its four),
and in the DOM **173 `.rl-card` + 11 `.rl-ddcard`** — 166 written in markup plus the rest
built from in-file NACHI templates, before the database adds any. A bare `class="rl-card`
regex overcounts; some of those hits are inside JS template strings, so the file count and
the DOM count are different questions and neither is wrong.

| Block | What it owns |
|---|---|
| `cr-lib-styles` / `cr-lib-script` | the librarian panel — asks `api/librarian.js`, renders with `lbRich()`. Exports `CardinalLibrary` |
| `cr-rltoc-styles` / `cr-rltoc-script` | the contents modal, **the search index**, and the per-page search boxes. Exports `CardinalRLTOC` |
| `cr-nachi-*` (2 pairs) | NACHI curriculum pages + the admin content manager. Exports `CardinalNachi`, `CardinalNachiContent` |
| `cr-ri-styles` / `cr-ri-script` | image zoom and `figureHtml()`. Exports `CardinalResourceImages` |
| theme toggle | `data-rltheme="docket"` (paper) / `"siren"` (dark), `localStorage['cardinalRLTheme']`. Exports `CardinalRLTheme` |

**Token namespaces — corrected at build 474.** This section previously read "its own token
namespace: `--ct-*`". **`--ct-*` is not the Library's.** It is the **Cardinal Truth / insurance**
palette — first occurrence is `body.claim-insurance .projinfo`, and the names are
`--ct-care-*`, `--ct-act-*`, `--ct-chip-*`. Restyling it because this file said "Library" would
have repainted the claims surface. **105 declarations, 937 references**, re-measured at 474.

The Library's own namespace is **`--lb-*`** — 22 declarations, **79** references (48 at build
451; tonight's builds added the rest). Most carry literal fallbacks, which is the habit CLAUDE.md
holds up as the one to copy while 89% of the file's `var()` refs stay bare.

### Adding a page takes FOUR registrations, not three (463)

A static library page is unreachable, or half-reachable, unless **all four** land. Measured,
not assumed: `rlPageMfg` and `rlPageCode` each occur **exactly 4 times** in the file.

| # | Where | What breaks without it |
|---|---|---|
| 1 | the `<div class="rl-page" id="…" data-rltitle="…">` markup | nothing to show |
| 2 | the `map` in `cr-rltoc-script`'s `data-rlgoto` click handler | the hub box does nothing |
| 3 | `parentOf` in the same block | back walks off the page, or exits the library |
| 4 | **`var TOC` — the hand-maintained hub → page list** | **the page is missing from the contents modal and from global search** |

**Point 4 is the one that gets missed.** Build 453 replaced the hand-typed *card* list with
`buildIndex()`; the *page* list survived it and is still hand-maintained. With 1–3 done and
4 skipped, build 463's page rendered correctly, navigated correctly, and its own page search
box found its cards — while the global search returned **zero** for every term on it. That
is a silent half-failure, and only a search assertion catches it.

`CardinalRLTOC.addSection(hub, page)` / `EXTRA_PAGES` is **not** the substitute. It exists
for pages NACHI builds at runtime, and `renderTOC()` filters extras by `e.hub === hubBlock.hub`
— an extra whose hub name matches nothing is dropped without a word.

### Plates — the figure convention (`figure.rl-fig`)

Four plates ship: **1** rise/run/rafter, **2** ice-barrier extension, **3** balanced
ventilation, **4** roof shapes. Structure is `figure.rl-fig` › `.rl-figh` (`Plate N` chip +
title) › `.rl-figb` (the SVG) › `figcaption`.

**Plates inline their SVG and style it with `.fig-ink` / `.fig-acc` / `.fig-hair` /
`.fig-t*`. They do not use the `rl-i-*` icon sprite, and must not.** A `<use>` reference
builds a shadow tree, and a document rule like `.rl-mark .rl-mark-a{stroke:var(--ct-mark)}`
cannot select into it — only inherited and custom properties cross that boundary. Drawing
Plate 4 through the sprite rendered every shape flat ink with no accent.

`.fig-mask` (463) is a filled occluder for multi-volume drawings, painter's-algorithm style.
Its fill and the tile background are **the same declaration with the same literal fallback**,
so a stripped token cannot leave a mask that no longer matches what it sits on.

### Search — one index, four ranks (453, 455, 456)

`buildIndex()` walks **`.rl-groupsep, .rl-card, .rl-ddcard`** per page and returns
`{el, group, title, cite, tags, body}`. `cardRank()` scores **0 title · 1 citation ·
2 `data-rltags` · 3 body text**; `filterTier()` drops the body tier whenever anything
better matched, so a common word doesn't return the whole library. **Both search surfaces
share it** — the contents modal and the per-page boxes. Do not add a third.

- It indexes **elements, not titles**. Before 453 the modal held a hand-typed array and
  matched an `<h3>` by normalised string, which mapped curly quotes to a double quote —
  three cards with a curly apostrophe were unreachable. `scrollToCardEl(entry)` takes the
  element.
- **`.rl-search` boxes mount on pages with 4+ `.rl-card` and a `.rl-pagehead`** — 17 of
  them — immediately after the page head, re-seated on every mount pass because the NACHI
  module inserts its nav card at the same `head.nextSibling` slot on `rlPageInsp`.
- **`#resourceLibraryView .rl-search{top:0}` lives in `cr-hd2-styles`**, overriding the
  `top:66px` in the library's own block. Not a conflict — that block also hides
  `.ins-header` and pins the view below `--headh`, so 0 is the correct offset.
- **Do & Don't (`rlPagePitfalls`) is `.rl-ddcard`, not `.rl-card`.** Its indexed title
  carries the polarity (`Don't — …`) because `renderTOC()` prints group headings **only
  when there is no query**, so a DON'T would otherwise surface from a search as a bare
  title that reads like advice. It gets no search box of its own by design — filtering one
  column of a two-column layout leaves a heading with nothing under it.
- The flash class `cr-rltoc-flash` is scoped to **both** `.rl-card` and `.rl-ddcard`.
- **A title that repeats within its page is qualified with its group** (457). Three cards
  on `rlPageMfg` are called *Contractor Program & Warranty Tiers* and three *Do-Not-Mix
  Rules* — one each for Owens Corning, GAF and CertainTeed — so a search returned three
  identical rows and picking wrong meant reading GAF's rules on an Owens Corning roof.
  Six rows library-wide; unique titles are left exactly as written.

### Scope fence — stated in the module banner and the API header

The Library files **reference** material: building code, roofing, siding, windows, gutters,
manufacturer specs. It has **no knowledge of projects, clients, inspections, photos or
Company Documents, and must never be pointed at them.** A design constraint, not an
oversight.

`lbRich()` **escapes first, then promotes** a small marker set on the already-escaped
string — tables, headings, bullets, numbered lists, bold. By the time any promotion rule
runs every `<` is `&lt;`, so nothing the API returns can open a tag. No links, no images,
no raw HTML. If you extend it, keep that order and keep the set small.

**`nachi_articles.html_content` is the deliberate exception** — it is rendered raw by
`renderSeriesPage()`, because the content manager is an admin-authored rich-HTML editor
with an HTML-source toggle. `esc()` is applied to title, tags and source around it.
So `figureHtml()`'s unescaped `url` is **not an XSS** — it takes a Supabase signed URL, and
an admin who could exploit it can already type raw HTML into the same editor.

### Known, not fixed

- `rlPageCode` → *Roof Decking / Sheathing* conflates rot-driven decking (a condition item)
  with a code-driven decking upgrade (genuinely Ordinance or Law).
- Sales Floor carries a second `[data-rl]` handler that routes into the library.
- Content gaps measured by probe at build 455: siding and gutter **systems** (only
  measurement pages exist), low-slope/TPO/modified bitumen, and post-sale process
  (punch list, final inspection).

---

## Everything else

**Google Maps (`cr-gmap-*`) — was inert until build 474.** Address autocomplete, the satellite
property image, and the Directions / View-on-Maps buttons. All of it depended on `/api/config`,
**which had never existed** — no `api/config.js`, and `vercel.json` holds only the digest cron.
`loadConfig()` caught the 404, set an empty key, and every consumer short-circuited: `loadMaps()`
threw, `staticMapUrl()` returned `''`, and `insertMap()` bailed before building its block, taking
the two key-free buttons with it. CLAUDE.md recorded only "autocomplete is silently off"; the
module was dead end to end. 474 adds the route and stops `loadConfig()`/`loadMaps()` caching a
*failure* for the life of the tab (30s floor, so a broken route costs no network).
**Needs `GOOGLE_MAPS_API_KEY` in Vercel, referrer-restricted first** — unset means an empty key,
which is exactly today's behaviour. Not verified against production: outbound to the live host is
blocked from the build sandbox.

Photos & Album (`cr-pae`, `cr-ped`, `cr-paf`), Inspections, Documents/contracts (isolated iframes), Production board (`cr-pb`), Sales Floor + Objection Coach (`cr-sf`, `cr-coach`), Scheduling, Client Portal (`cr-portal`), Cross-links (`cr-xlinks`), AccuLynx import (`cr-import`), Adjuster Directory, Recents, Search, CSV, Undo, Offline, Palette, Perf, Errors, Invariants, Self Check (`cr-sc`), Admin health badge (`cr-ahc`), Changelog (`CardinalChangelog`), NACHI content, **Resource Library — see its own section above**, ABC Supply (`cr-abc`).

**Company letterhead (`brand/`) — not an app surface, and deliberately not deployed.** A Word
template Theo writes letters in: `brand/Cardinal_Letterhead.docx`, the rendered `.pdf`, the
generator (`letterhead.js` + `fix_field.py`), the extracted logo, and a README. **Nothing in
`index.html` references it and nothing should** — it is a document, not a screen. `brand/` is in
`.vercelignore` because a blank letterhead is the raw material for forged correspondence. Its logo
and contact details are *copies* of values that live in shipped code (the `cover-logo` data URI in
`index.html`, the address in `api/estimate-to-contract.js`, the print footer in `api/share.js`) —
**those remain the source of truth**, so a phone-number change has to be made there too, not only
here. Rebuild steps are in `brand/README.md`. Not verified against production: outbound to the live
host is blocked from the build sandbox, so "`brand/` 404s" is reasoned from the `.vercelignore`
entry, not proven by request.

**Live back buttons — do not "clean" these:** `galBackBtn`, `commsBackBtn`, `apBackBtn`, `icBackBtn`, `jdBackBtn`, `payBackBtn`, `rlBackBtn`, `tskBackBtn`.

---

## Permissions

```
projects:             full set — sales own-only via created_by
estimates:            est_read = is_full_access() OR project readable · est_write · est_update
punch_items:          punch_read = is_full_access() OR project readable
estimate_line_items:  eli_read (all authenticated — it's the price book) · eli_admin ALL
team_profiles:        readable by the team; admins write anyone, users write their own row
```

`project_assigned_rep()` takes `p.checklist`, **not** `p.id`. `is_cardinal_admin()` is security-definer. Theo + Joan are hardcoded admin fallbacks in SQL and API.

---

## Before you build something new

0. **Patching or replacing?** Say so, with costs.
1. **Search this file.**
2. **Grep the app — for the REAL structure.** A theming class is not the element.
3. **Assume it might already exist and be buried.** Check whether its mount anchor still exists.
4. Extend, don't add. One pipeline per concept — one punch layer, one bid form, one download helper.
5. Share / email / sign / print → `db.create()`.
6. New `window.Cardinal*` export → `Object.assign` merge.
7. **Add a row here when you ship.**

---

# Community CRM — detail as built, 29 July 2026

*Updated 29 July 2026 — session of 34 merged PRs, `origin/main @ 202e6f3`, app stamped build 427.*

## 2. Stages

`STAGES` is the whitelist. Order matters — it drives sorting.

```js
var STAGES = ['Lead','Prospect','OnHold','Approved','Scheduled',
              'Completed','Invoiced','Closed','Lost'];
```

Community renders its own vocabulary via `LABEL`. **Community never shows the
words "Lead" or "Prospect" to a user.**

⚠️ **1091 — Community says "estimate", not "bid" (Theo's call, his third time on
the CRM feeling confusing).** DISPLAY TEXT ONLY: the Bids tab → **Estimates**, New
Bid → **New Estimate**, the client page's Bid tab → **Estimate**, and the two "bid"
rungs of the ladder below. **Award-side labels are deliberately unchanged** — Theo,
verbatim: *"bid awarded is still good"* — so **Awaiting Funding / Awarded / Not
Awarded / Build Complete** stay, as does `OC_AUDIT`'s "Bid awarded" / "Bid not
awarded". **Nothing under the hood moved**: `CardinalNewBid`, `commBidAmount`,
`showBidModal`, `go:'bids'`, `'allbids'`, `tab==='bid'`, `data-cpane="bid"` and
every `crBid*` are untouched — this is the LABEL on the one pipeline, not a fork.
The changelog's historical "bid" mentions were left as-is (history).

| Stage value | Community label |
|---|---|
| `Lead` | Estimate Requested |
| `Prospect` | Estimate Submitted |
| `OnHold` | **Awaiting Funding** |
| `Approved` | Awarded |
| `Scheduled` | Scheduled |
| `Completed` | Build Complete |
| `Invoiced` | Invoiced |
| `Closed` | Closed |
| `Lost` | **Not Awarded** |

Both community `LABEL` maps — hub and client page — are byte-identical, so one
edit covers both. That is intentional; a count of 2 is correct.

`STAGE_ORDER` matches `STAGES` exactly, with `OnHold` after `Prospect` — a held
bid *was* submitted, so it sorts after submission.

### `OnHold` (PR #34)

Added because Theo said: *"Some of these could last 2 years before approval
depending on the grant and funding."*

Visible **only** in Community, via the app's existing per-CRM skip convention:

```js
var IC_SKIP   = { 'Lead':1, 'Prospect':1, 'OnHold':1 };
var PIPE_SKIP = { retail:{ 'OnHold':1 }, insurance:{ 'OnHold':1 } };
```

- `IC_SKIP` keeps it out of the Insurance stage list (existing mechanism).
- `PIPE_SKIP` keeps the board column off Retail and Insurance. New this
  session, deliberately copying `IC_SKIP`'s shape rather than inventing one.
- Board column: `label:'ON HOLD'`, swatch `.pipe-onhold{background:#047857}`,
  tooltip *"Bid in, waiting on a grant or funding decision"*.

**Win rate needs no change.** It computes `decided = won + lost`, so a held bid
is excluded from the percentage rather than counted as a loss. Verified: two
won + one lost = 67%, and adding a held bid leaves it at 67%.

⚠ **Nothing writes `OnHold` yet.** That is correct ordering (see
`BUG_CLASSES.md` §3) — the outcome form will write it.

---

## 3. Loss handling — deliberately different from Retail

Retail and Insurance prompt for a reason from `LOSS_REASONS` when a job is
marked lost. **Community does not.**

Theo, verbatim: *"Dont need the why we didn't get it."* A grant that did not
fund this cycle is not a lost sale, and forcing a reason produces noise.

Gated by `_isCommunityLoss` (PR #33). `LOSS_REASONS` is untouched for the other
two CRMs.

---

## 4. Sort, filter and direction toggle (PR #30)

State:

```js
var chState = { sort:'due', dir:1, sets:{} };
```

### Seven sorts (`CH_SORTS`)

`Bid deadline` (default) · `Homeowner` · `Bill to` · `Bid amount` · `Stage` ·
`Age in stage` · `Address`

`chSorted` **pins undated rows last in both directions** — otherwise reversing
the sort floats "no deadline set" to the top, which is never what you want.

### Six filter groups (`CH_GROUPS`)

| Key | Label | Derives from |
|---|---|---|
| `partner` | Bill to | `partnerOf(pr)` |
| `ptype` | Partner type | `TYPE_LABEL[metaOf(...).type]`, default "Community program" |
| `stage` | Stage | `LABEL[normStage(pr.stage)]` |
| `due` | Bid deadline | `chDueBand` |
| `ho` | **Homeowner** | `homeownerOf(pr) ? 'Recorded' : 'Not recorded'` |
| `rep` | Assigned to | `chRepName` |

`ho` is community-specific and the reason the feature was worth building: 2 of
12 jobs have no homeowner recorded — exactly the ambiguity the two-party header
was meant to remove. This makes those two findable in one tap.

### Due bands (`chDueBand`)

`No deadline set` · `Overdue` · `Due today` · `Due this week` · `Later`

⚠ **Known bug.** Always reads `bid_due_at`, even when a bid is on hold waiting
for a grant. A 2024 bid reads −713 days and sorts most-urgent forever. See
`OPEN_ITEMS.md` §2.

---

## 5. The two-party header and billed-party emphasis

PR #12 named both parties and added the `data-l` attributes. PR #28 used those
attributes to mark **who is being billed** — the thing Theo most needed at a
glance:

```css
.cc-tbl td[data-l="Bill to"]{ background:var(--goodbg);
                              box-shadow:inset 2px 0 0 var(--acc) }
.cc-tbl th.k-bill{ color:var(--acc) }
.cc-idp .k.b{ color:var(--acc) }
```

Keying off an attribute PR #12 had already shipped meant no markup change — the
styling attached to structure that already existed.

Downstream, both parties now appear in the emailed bid (#13) and the inspection
report (#15), and bids route to the **funding partner**, not the homeowner
(#10).

---

## 6. Thread actions (PR #32)

The thread action bar previously used a blind dispatcher: every `[data-act]`
button was wired to the same handler regardless of what it claimed to do —
which is why "Log the outcome" opened the estimate page.

Now explicitly routed, in `ccDoAct(a, pr)`:

| Action | Effect |
|---|---|
| `estimate` / `newbid` / `open` | `CardinalEstimates.openEditor(pr.id)` |
| `won` | confirm, then `setStage(pr.id, 'Approved')` |
| `lost` | `setStage(pr.id, 'Lost')` — no reason prompt in Community |
| `schedule` | confirm, then `setStage(pr.id, 'Scheduled')` |
| `invoice` | confirm, then `setStage(pr.id, 'Invoiced')` |

Prospect offers two buttons rather than one ambiguous action. Confirmations name
the partner: *"Mark this bid AWARDED by Habitat for Humanity?"*

`setStage()` stamps `stage_since` and `t_<stage>`, so the outcome is recorded
rather than just flagged.

**This is the error-handling pattern to copy** — one of the few handlers with a
real `catch`:

```js
}catch(e){
  console.error('[community client] action failed:', e);
  alert('That did not save — ' + (e.message || e));
}
```

---

## 7. Palette (PR #27, #31, #35, #36)

**57 `--ccm-*` token declarations.** Dark is the default at `:root`, with a
`[data-theme="rb-light"]` override. CSS custom properties resolve regardless of
block order, and `:root` tokens inherit to `body`.

| Token | Dark | Role |
|---|---|---|
| `--ccm-ground` | `#0e100f` | page background |
| `--ccm-card` | `#161918` | card surface |
| `--ccm-raise` | `#1e2220` | raised surface |
| `--ccm-ink` | `#f2f4f3` | body text |
| `--ccm-mute` | `#9aa39e` | secondary text |
| `--ccm-dim` | `#7d8781` | tertiary text |
| `--ccm-line` / `--ccm-line2` | `#2a2f2c` / `#232725` | borders |
| `--ccm-ac` | `#34D399` | **the green accent** |
| `--ccm-ac2` | `#6EE7B7` | lighter accent |
| `--ccm-wash` / `--ccm-washln` | `rgba(4,120,87,.18)` / `#047857` | accent wash |
| `--ccm-rd` / `--ccm-rdw` | `#ff6b78` / `rgba(200,32,46,.16)` | danger |
| `--ccm-onac` | `#08240f` dark / `#ffffff` light | on-accent labels |

**Always use a literal fallback** when referencing these from outside the
community stylesheets: `var(--ccm-card,#161918)`. PR #31 tokenised the last 7
hard-coded shadows (`.cc-card` was already tokenised — 7, not 8).

### Blue removal

| Round | Mechanism | Result |
|---|---|---|
| Census | rule-level across 35 stylesheets | 253 total, 3 gated away, **250 reachable** |
| PR #35 | 4 already-community-gated rules, incl. the whole-CRM navy `body[data-crm="community"]{background:#0a1420}` | 250 → 246 |
| PR #36 | 25 rules via `body.cr-cc-open` | 246 → **221** |

`body.cr-cc-open` is toggled in exactly one place — the community client page's
`takeOver()` — making it a safe community-scoped gate.

221 remain, of which 69 are in the global block and cannot be changed without
affecting Retail and Insurance. See `OPEN_ITEMS.md` §3c.

---

## 8. Photos — signed URLs (PRs #22–#26)

The `photos` bucket is **private**. Images are rendered through signed URLs.

**Path derivation (PR #24)** — the fix that made the migration work. No photo
object in the database has `path` or `storage_path`, so the path is derived from
the URL. 215/215 resolved exactly:

```js
function photoPathOf(p){
  if(!p) return null;
  var direct = p.path || p.storage_path;
  if(direct) return String(direct);
  var u = String(p.url || p.data || '');
  if(!u || u.slice(0, 5) === 'data:') return null;
  var m = /\/object\/(?:public|sign)\/photos\/([^?#]+)/.exec(u);
  if(!m) return null;
  try{ return decodeURIComponent(m[1]); }catch(e){ return m[1]; }
}
```

**Global repaint (PR #25)** — a deliberately narrow selector so it cannot touch
data URIs or other buckets:

```js
var imgs = [].slice.call(
  scope.querySelectorAll('img[src*="/object/public/photos/"]'));
```

**`api/estimate.js`** gained `storagePathFromUrl` plus a service-key download,
and now sends inline base64 to the model via `callOpenAI(prompt, photoParts)`.

### 🚫 Never mutate `estimates.photos`

`saveEstimate()` persists those objects **verbatim**. Writing a signed
(expiring) URL back into the array corrupts the record permanently. Sign for
display only, never for storage.

`PHOTO_DOC_URL_TTL = 315360000` (ten years) for photos baked into documents,
since a document may be opened long after it was generated.

---

## 9. Preview scroll guard (PR #37)

`openPreview` became `async` in PR #23, which put a network round-trip between
the user's tap and the body scroll lock. The precondition is now revalidated
**after** the await:

```js
var docUrls = (typeof signedPhotoMap === 'function')
  ? await signedPhotoMap(estimatePhotoPaths(est), PHOTO_DOC_URL_TTL) : null;
function _pvStillOpen(){
  var ed = document.getElementById('cr-est-view');
  return !!(previewEl && previewEl.isConnected &&
            ed && ed.classList.contains('open'));
}
if(!_pvStillOpen()) return;
var html = buildDocHtml(est, project, docUrls);
var frame = previewEl.querySelector('[data-slot="pv-frame"]');
if(!frame) return;
frame.srcdoc = html;
previewEl.classList.add('open');
document.body.style.overflow = 'hidden';
```

`publish()` and `transferPhotosToReport()` also await `signedPhotoMap`, but
neither locks scroll — verified — so the bug was unique to `openPreview`.

---

## 10. The outcome form — SHIPPED at 513 (with 514 and 515)

Was "designed, agreed, not built" from 29 July until **31 July, builds 513–506**.
Reference design: `.claude/skills/cardinal-build/references/outcome_v2.html`
(Style 4 layout, Style 2 flow) — built as drawn.

**Where it lives:** `<script id="cr-cc-script">` (the community client page), rendered
as a **pane inside `#cr-cc`**, not an overlay. No fixed positioning, nothing for
`#pwaNav` (9990) to strand, and **no 14th writer of the global body scroll lock** —
that count stays at 13.

**How you reach it:** the *Waiting on a decision* card (stage `Prospect`) now offers a
single **Record the outcome** button in place of the old Awarded / Not awarded pair.
A parked job (`OnHold`) gets its own thread card that re-enters the same step.

### The four outcomes

| Outcome | Writes | Stage |
|---|---|---|
| **Awarded** | `bid.awarded_amount`, `bid.awarded_at`, `lead.funded_by` | `Approved` |
| **Still waiting** *(second — the most common)* | `lead.check_back_at`, `lead.award_cycle` | `OnHold` |
| **Referred onward** | `lead.referred_to`, `lead.referred_at`, `lead.check_back_at`, and `lead.partner_name` / `partner_id` follow the referral | `OnHold` |
| **Not awarded** | nothing but the tarp date | `Lost` |

`lead.tarped_at` is on all four — tarping happens regardless of how the bid lands —
and is **displayed**, on the parked card and the awarded card. That closes Theo's
*"It is nice to show when the tarp was put up."*

**No reason field**, deliberately. `setStage('Lost')` already skips `LOSS_REASONS` for
community (PR #33, §3 above), so nothing asks and nothing is guessed.

### Things worth not relearning

- **Money reuses `checklist.bid.awarded_amount`** — the field `promptForBid()` writes
  and `.cr-bidstrip` displays. An outcome-only copy under `checklist.lead` would have
  forked the number already on screen.
- **Checklist patch runs BEFORE `setStage`.** `setStage` fires its own
  `patchProjectCk` without awaiting it, and `patchProjectCk` reads `pr.checklist`
  synchronously at call time — so a patch started *after* it races `stage_since` and
  `t_<stage>`. This order cannot lose either write.
- **`mergeCk()` touches only the keys handed to it.** Stripping every empty value the
  way `saveBid()` does would have deleted `bid_due_at` on the nine community jobs that
  hold it as an empty string.
- **The partner pickers read `CardinalCommunityPartners.list()`**, the masked view, and
  sort **Habitat first**. Nothing is hardcoded — the mock's partner names were
  illustrative and are not this account's roster.
- Typing does not re-render (the caret would jump). State lives in `oc`; hand-picking a
  date clears the segment highlight in place.

### 514 — the second clock

`bid_due_at` is when *our* bid was owed to the partner. Once a job is parked on a grant
that date is meaningless and keeps ageing, so the job sorted as the most urgent thing on
the board forever. `chDueIso(pr)` returns `check_back_at` when the stage is `OnHold` and
one is set, otherwise `bid_due_at`, and it feeds **`chDueBand`, the deadline sort, the
undated partition and the All-bids Due column** — plus the client page's facts strip,
which relabels **Due → Check back**. The chip drops `.cc-pill.due` (the red one) for the
neutral one and reads `N d hold`. Sort/filter label is now **Due / check back**.

A *missed* check-back still bands **Overdue** — that is the one thing on a parked job
worth shouting about. `OnHold` with no `check_back_at` keeps the old behaviour.

### 515 — the Bill to card had lost its fill and its border

Found by 513's own structural gate, pre-existing. `#cr-cc .ct.bill` filled with
`var(--goodbg)` — a token declared inside `#cr-ch2` (the hub) and **nowhere else**. In
`#cr-cc` scope the value was invalid, so Chromium dropped the whole `background`
declaration, and the gradient border went with it exactly as that rule's own comment
warns. Computed `background-image` was **`none`** at 503 and is a real gradient at 515.
Now `var(--ccm-wash,rgba(4,120,87,.18))` with a literal, per 448–449.

That card is the community CRM's "who gets the invoice" marker (PR #28), which makes it
the last thing that should render blank.

---

# Retail — the card raise (build 522)

**One block, `<style id="cr-raise-styles">`, last in the file.** Geometry only: it declares no
`color` and no `background` anywhere, and the harness proves 521→522 moved no background or ink on
any probed element.

**Where the raise comes from.** Before 522, exactly **three** rules in the whole file carried the
home card's lift — `.pipecard`, `.actcard`, `section.history`. Everything else in retail was flat
(1px border, no shadow) or on the older, weaker `--rbe-cardshadow`. The recipe, minus its palette
half:

```css
border-top:2px solid var(--rbe-ridge-t);
border-bottom:2px solid var(--rbe-ridge-b);
box-shadow:var(--rbe-ridge-sh),inset 0 1px 0 var(--rbe-ridge-hl);
```

**Shadow follows the page; bevel follows the card.** `--rbe-ridge-sh` is untouched — the drop shadow
lands on the themed page, so the token is already correct in both themes. The two *edge* tokens are
re-declared on the card per ground family, because most retail cards are a hardcoded `#fff` in
**both** themes:

| Family | Cards | Bevel |
|---|---|---|
| **LIGHT** | `.dbmoney` `.dbrow` `.acxsec:not(.rvsec)` `.contactrow` `.locrow` `.ldbox` `.jatile` `.matcard` `.ckcard` `.afrow` `.apprrow` `.wsrow` `.audrow` `.bday` `.chatbox` `.cdoccat` `.cdocrow` `.setrow` `.tmbody` `.rptkpi` `.cr-est-*` | `#ffffff` / `#d9d9d9` / `rgba(255,255,255,.9)` |
| **TOKEN** | `#projectView .projinfo` `.jobvalrow` `.jabox` · `.cre-card` `.pu-card` | `:root` values — same as home |
| **DARK** | `.cr-sf-today` `.cr-sf-block` `.cr-pb-job` | `#454552` / `#050507` / `rgba(255,255,255,.09)` |

**32 selectors**, across client profile, client list, team, documents, reports, settings, estimates,
punch, Sales Floor and the production board.

### Do not "fix" these — they are decisions

- **`#projectView` on three selectors is specificity, not scope.** `cr-keeper-styles` styles
  `.projinfo` / `.jobvalrow` / `.jabox` at (1,3,1); a plain class selector loses to it. `.projinfo:hover`
  is (1,4,1) and needs its own companion rule or it snaps back under the cursor.
- **`.acxsec:not(.rvsec)`** — `.acxsec.rvsec` is the dark red review card with a deliberate red inset.
- **`.tmcard` is not raised, `.tmbody` is.** `#teamView .tmcard` is *deliberately* flat
  (`box-shadow:none;border:0;border-radius:0`) — the Team redesign made it a row inside `.tmbody`.
  `.tmbody` lifts from below only, because `.tmband` is its top edge.
- **`.jatile` and `.bday` are ungated on purpose** so their (0,1,0) stays under the (0,2,0) `:hover`
  rule and the hover lift survives.
- **Radii are untouched.** `.acxsec` holds a light `.acxhead` with square corners as its first child;
  rounding the parent alone leaves the header poking out.
- **`.rptkpi`'s red top cap and `.setrow`'s red left edge stay** — semantic, asserted unchanged.
- **Chips and insets are not cards** and were left alone: `.projcount` `.hstat` `.payhead` `.paynet`
  `.actbox` `.ljab` `.ljfact` `.ljcmsg`. `.solCard` and `.cdsoonpanel` are dashed on purpose.

### Known limit

The raise reads clearly in `rb-light`. On the near-black retail ground it is **subtle** — a black
shadow has almost nothing to cast onto a near-black page, so the `#d9d9d9` bottom lip carries it.
A *white* card cannot lift on black the way the dark home card does; home's lift is a light top edge
over a darker body. Closing that gap means giving the retail cards home's ground — the colour change
that was explicitly ruled out.

---

# Delete an estimate (build 524)

**`window.CardinalEstimates.deleteEstimate(id, opts)`** in `cr-est-script`. One pipeline; two entry
points call it and nothing else deletes an estimate.

| Entry point | Where |
|---|---|
| `✕` on each `.cr-est-saved-row` | the Saved Estimates list on the client profile |
| `Delete` button, `data-act="del"` | the estimate editor header, **only when `s.id` is set** |

`opts`: `{ label, projectId, skipConfirm }`.

### 🚫 The DELETE policy is part of the feature

`public.estimates` had **no DELETE policy** until `estimates_delete_policy.sql`. Under RLS a delete
with no matching policy is a **silent refusal — 204, no error body, row survives**, which the client
cannot distinguish from success. If that policy is ever dropped, the button goes quiet, not broken.

```sql
create policy est_delete on public.estimates for delete to authenticated
  using ( is_full_access() or created_by = my_email() );
```

Admins + production (theo, joan, curtis, scottie) can delete any estimate; a rep can delete their
own; `created_by IS NULL` is admin-only.

### Things worth not relearning

- **`.select('id')` on the delete is load-bearing.** It is the only way to tell a real delete from an
  RLS refusal. Drop it and the UI reports success either way. `del524_harness.js` asserts it.
- **`wire()` must guard `[data-act="del"]`.** Its neighbours dereference `querySelector()` with no
  null check because they are unconditional; this button is not.
- **The row control must `stopPropagation()`** — the whole `.cr-est-saved-row` opens the editor.
- **Deleting the open estimate closes the editor** (`state.id === id → close()`).
- **A published document survives its estimate.** `doc_id` / `contract_doc_id` are not touched.
- `estimates.line_items` is **jsonb on the row** and nothing FKs to `estimates`, so the delete is
  complete with no cascade. `estimate_line_items` is the price book and is unrelated.
- The `archived` column exists and is **dead** — 0 rows use it; only `loadForProject` reads it. If
  Theo ever wants soft-delete instead, that is the column, and this is where it would go.

---

# Landing page weather (build 525)

`wx()` / `wxPaint()` / `wxCached()` in **`cr-lr-script`**, painted into
`<div class="cr-lr-wx" data-slot="wx" hidden>` — the last child of `.cr-lr-head`, i.e. to the right
of the "Cardinal." wordmark. Called from `paint()`.

- **Open-Meteo, no API key.** Deliberate: nothing secret can enter `index.html` this way. Do not
  "upgrade" this to a keyed provider without moving the call into `/api/`.
- Dayton at `39.7589, -84.1916`. Fahrenheit + mph. Cached in `localStorage['cr-wx-dayton']` for
  20 minutes.
- Shows condition, temperature, high/low, wind, and a rain badge **only at ≥20%**. The high/low/wind
  line is hidden under 560px so the panel fits beside the wordmark.

### 🚫 It must always be able to fail silently

The panel ships `hidden` and only un-hides once a response parses into a **numeric** temperature.
Every failure path — network, non-2xx, non-JSON, changed schema, null/string temperature, empty
daily arrays — ends in "leave it hidden", and `wx()` is called inside `try{}catch(_){}`. The landing
must never depend on a third party being up. `wx525_harness.js` asserts all eight paths.

**The live schema is unverified** — the build container's proxy blocks `api.open-meteo.com`. If the
panel never appears in production, that is the first thing to check, and it fails safe by design.

### The wordmark shares its row now

`.cr-lr-head` is a flex row holding `.cr-lr-id` (wordmark + sub) and the weather. `.cr-lr-mark` is
re-clamped to `clamp(28px,8.2vw,58px)` **inside `.cr-lr-head`** — at its original `12vw` it does not
wrap and ran straight under the panel at phone width.

### Also at 525

- `.cr-lr-roof` and `.cr-lr-pair button` are raised (522's recipe). `.cr-lr-minor` stays flat on
  purpose — ghost pills, not cards.
- The light-mode `--racc` accent edge on `.cr-lr-pair button` is restored; a `border-color` shorthand
  in the light override had been eating it.
- **Four light-mode overrides target a parent whose child has its own colour**, so the child never
  changed. The quote body was `#f0e6da` on `#f7f5f2` — **1.13:1**. All four now addressed directly.
  When adding a light-mode override here, override the element that actually declares the colour.

---

## Resource Library — diagrams (`~~stack` `~~flow` `~~bars` `~~pitch`)

Added at build 466, made reliable at **534**. Absent from this file until now.

**The model never emits markup.** It writes DATA lines; `index.html` builds the SVG. That is the
whole security design and the only one compatible with `lbRich()`'s escape-then-promote contract.
Two rules hold it: model text lands only in an SVG `<text>` node, never an attribute (`esc()`
does not escape the single quote); and every number drawn is one *we* parsed and clamped.

| Form | Draws | Notes |
|---|---|---|
| `~~stack` | layered assembly, top layer first | first band gets the accent stroke |
| `~~flow` | ordered steps with arrows | numbered by the app |
| `~~bars <unit>` | `Label \| number` comparison | longest bar scales to full width |
| `~~pitch 6/12` | slope triangle | **the app computes the multiplier**, deliberately — it is the one number a model would plausibly get wrong |

Anything malformed → `lbDiagram()` returns `null`, the marker line is dropped, and the block
falls through to normal rendering. A broken diagram degrades to the list it already was.

**Where things live:** `lbDiagram()` / `lbStack()` / `lbFlow()` / `lbBars()` / `lbPitch()` /
`lbSvg()` / `lbCut()` in `cr-lib-script`; CSS `.lb-d-*` in `cr-lib-styles` (unprefixed, unlike
its `#rlLibPanel`-scoped neighbours — verified winning in Chromium, not assumed).
`lbSpaceMarkers()` (534) normalises marker spacing before the block split — see the build log
for its four rules and for what it deliberately does not fix.

**Two entry points:** inline in a librarian answer, and the **"✎ Add a diagram"** button on an
existing entry (`drawInto()`, build 532) which posts `{illustrate:{title,body}}` and force-wraps
whatever comes back.

**The library cannot generate pictures.** Both models are text-only. `~~photos` (471) is a
different thing entirely — a search over real CompanyCam photographs, admin-only, where the model
never receives photo data. See OPEN_ITEMS before proposing image generation.

---

## Card-title icons (build 537)

Every card heading on the **home screen** and **Graphs & Reports** carries a drawn SVG icon in the
left nav's style — **20 in total**. Colour, weight and the light/dark switch are copied off
`#cr-lnav .lnav-ic`, not invented: solid `var(--rbe-mute,#8b9199)` in dark, `#a3121e` keyline with
`#9a9a9a` secondaries in `rb-light`.

**Where it lives:** `<style id="cr-titleicon-styles">` (last block before `</body>`) plus inline
`<svg class="pti">` in the markup. Each icon ships **both weights** — `<g class="i2">` solid and
`<g class="i5">` keyline — and CSS picks, exactly as the nav does.

**Inline SVG, not `lnavIcon()`.** The titles are static markup and `cr-lnav-script` is desktop-only
(`--lnav-w` is 0 below 1100px), so routing through the nav's emitter would drop every icon on a
phone.

**Seven icons are the nav's own**, copied verbatim from `I2`/`I5` at patch time so they cannot
drift: `graphsreports` ×2, `leadsjobs`, `activityfeed`, `team`, `production`, `inspections`.
**Thirteen are new** and live only in the patch that placed them — `scheduleboard` (a clipboard,
overriding the nav's slab for card titles only), `accountsreceivable`, `today`, `teamcalendar`,
`productioncalendar`, `punch`, `revenue`, `trend`, `loss`, `funnel`, `trophy`, `stale`, `margin`.

**Two rules if you extend this set:**
- **Never copy an `I2` icon that carries `fill="#0d0d10"`.** That is the rail's own background
  painted on as a fake knockout — `recents`, `pricingcatalog`, `salesfloor` and `estimates` all do
  it, and they render as black holes on the navy card. Use `fill-rule="evenodd"` for a real hole.
- **Look at it filled before you ship it.** Three of these passed every structural gate as a slab,
  a slab and a bucket-with-an-arrow. Only the screenshot said so.

`.pipetitle` no longer clips a gradient to text — see the build log for why that was the whole
cause of the blank squares, and note that `.acthead` and `.pu-strip .sh b` **still carry the same
clip** deliberately.

---

## Colour-coded nav labels (build 538)

Three items in the desktop left rail carry their own label colour: **Cardinal Truth** red,
**Community Hub** emerald, **Landing** yellow. Text only — icons and row states are untouched.

**Where it lives:** `<style id="cr-lnav-ink-styles">`, six selectors, all theme-scoped and all
ending at `.lnav-tx`. Plus one attribute in `cr-lnav-script`.

**`data-k` is the hook** — the label's own slug, emitted on every `.lnav-item`, computed with the
same `iconKey(stripEmoji(label))` the icon lookup already uses. **Use it for any future per-item nav
styling.** `data-nav` looks like the obvious hook and is not: Community Hub is added at runtime by
`makeOpt()` with only an `id`, so `data-nav` exists on the static items only.

**Cardinal Truth and Community Hub get their own value per theme, and it is not one palette
recoloured** — cardinal red `#c8202e` is **3.40:1** on the dark rail and fails, so dark uses
`#ef6b6b`. Contrast is measured against the rail, the active card *and* hover in each theme; the
active card counts because these labels stay coloured when their row is the current page.

**Landing is the one sanctioned exemption (539).** It is `#f0c651` in both themes — literal yellow,
on Theo's explicit call after 538 shipped amber `#8a6100` and he was shown the measurement. In light
it is **1.47 / 1.63 / 1.34**, knowingly under the floor, and no yellow clears it (`#ffd700` is
1.26:1). **Do not "fix" it back to amber without asking him.** The gate is narrowed, not disabled:
the patch and the harness both assert the exemption is exactly one entry wide, and the harness fails
if that value ever starts passing.

Desktop-only comes free: `--lnav-w` is `0px` except inside `@media (min-width:1100px)`.

---

## Card lift, two navigators, navy leads, obsidian estimates + reports (build 546)

Theo, across five preview rounds: *"1 on lift and both on navigator … Make the money Green. Crews
Grey Approved a dark green Prospects Orange and Leads Yellow (the numbers) … 1 Hairline. Scope will
be the rest of retail on both dark and light modes leave the home screen alone."*

**Where it lives:** `<style id="cr-nvl-styles">`, the last block in the file, plus nine exact-match
JS edits. Nothing new was invented: the lead cards reuse 535's `--nv-*`, both rails reuse 536's
`#cr-lnav` recipe, the milestone pill reuses 544's `.stagechip.stg-*`, and the obsidian is 545's
`.actbox` recipe. Four shipped decisions applied to four more surfaces.

**The home screen is excluded by construction, not by inspection.** `.pipecard` lives in two
containers — **8 in `#mainView`** (which *is* `renderHome()`) and **12 in `#reportsView`**. Every
pipecard rule in the block is prefixed `#reportsView`, so 535's navy home card is untouched. Counted
per container; do not "finish the job" by dropping the prefix.

### Navigator A — the leads rail (a restyle, no JS)

**The drop-down machinery already existed and had since build 336.** `.ljgroup` / `.ljgroup.closed`,
the `▾`/`▸` caret, the click handler on `.ljgroup > b` and `ljState.open` were all there and rendered
as plain text. 546 gave them 536's recessed channel — black well in dark, grey well in light, lit
ledges for the group headers, and an inset red edge on a ticked option via `:has(.cbx:checked)`
(progressive: where `:has()` is unsupported the filter still works, it just is not highlighted).

### Navigator B — the estimate jump list (`estNavHtml` / `estNavWire` / `estNavRelabel`)

**The one genuinely new component in the build.** A table of contents for a long estimate: three
collapsible sections (Details / Line items / Photos & totals) and one row per line item. Desktop
only (≥901px), the same breakpoint `.ljrail` uses. Built from `state` on every `render()`, so it
cannot drift; `estNavOpen` survives a re-render the way `ljState.open` does for the leads rail.

**`estNavRelabel()` exists because a re-render would destroy the caret.** Typing in a line-item name
patches the matching nav row's text directly instead of re-rendering the row you are typing in.

**The sticky works because a grid item's containing block is its grid *area*** — the area is the full
row height while `align-items:start` keeps the box at content height. Do not "fix" that to
`align-self:stretch`; it removes the travel sticky needs.

### The gradient-clipped name and PO — an accessibility fix, not a taste change

`.ljnm` and `.ljpo` (and `.ljpname` in the detail pane) were `background-clip:text` with a
transparent fill, computing to **3.91:1** and **3.10:1** on the dark card — under the 4.5 floor.
They are now flat: white name (**15.60:1**) and gold PO (**7.21:1**) in dark, near-black and maroon
in light. **Undoing the clip takes three declarations** — `-webkit-text-fill-color:transparent`
survives a plain `color:` and swallows it.

### The milestone pill had an inline background, which is why the JS changed

`ljRenderPane()` emitted `style="background:<solid>;color:<ink>"`. **No stylesheet rule can outrank
an inline declaration**, so reusing 544's palette meant emitting `class="ljmpill stagechip stg-X"`
and stripping `background`/`color` out of `.ljmpill`'s own rule. The pill keeps its 999px radius
because `.ljmpill` sits ~85k characters after `.stagechip` at equal specificity.

### The email button

`ljCardHtml()` rendered its action column only when a phone existed. It now renders on **phone OR
email**, with a third `mailto:` button under the two existing ones (`.ljcta` is already
flex-column, so it aligns by construction). **On today's data this shows on 1 of 18 projects** —
`projects.email` is NULL on 13 and empty on 4. Correct, and nearly inert until the column is filled.

### Reports KPI colours

Theo assigned five colours against a preview carrying labels this app does not have ("Bid out",
"Crews"). Mapped onto the seven real KPIs by what each number **is**, via `k-money` / `k-new` /
`k-won` / `k-rate` classes on the `<b>`:

| Class | Colour | KPIs | Worst-case ratio |
|---|---|---|---:|
| `k-money` | `#4fc98a` | Revenue signed · Avg job size · Open pipeline $ · Backlog value | 6.55:1 |
| `k-new` | `#E8C21E` | New leads · Upcoming appts | 7.92:1 |
| `k-won` | `#3d9970` | Deals signed · Jobs completed · Backlog (approved) | **3.90:1** |
| `k-rate` | `#b9bec7` | Win rate · Avg days to sign | 7.33:1 |

Computed against `#2c2d36`, the **lightest** band of the obsidian gradient and therefore the worst
case; the floor for 20px/800 is 3.0. **Orange is deliberately absent** — it is spent on the Activity
Count tiles and spending it twice would stop it meaning anything.

**`Chart.defaults.color` is now set in `rptChart()`.** Chart.js defaults its tick and legend ink to
`#666`, which is 2.5:1 on obsidian and **was already failing on 535's navy card before this build**.
Not themed, deliberately: the card is black in both modes, so the ink has to be too. Safe because
`new Chart(` appears **exactly once** in the file.

### Obsidian is black in both modes

⚠ **For `#reportsView`, SUPERSEDED 1 Nov 2026 (T1 C, built at 1435): Graphs & Reports follows the theme**, with 557's light twin in light mode. The estimate page (`#cr-est-view`) is untouched by that pick and is still black in both modes.

545's stated precedent, and Theo's pick there. The estimate page's header was **already**
`linear-gradient(120deg,#2c2c2c,#1a1a1a)`, so a dark body finishes a shell that was half-built
rather than inventing a third ground. The corollary 545 wrote down applies too: a theme-independent
surface needs theme-independent inks, so every grey in the block is pinned, not tokenised.

---
---

# Crews — subcontractors and the money that flows to them (builds 547–556)

*Backfilled 2 Aug 2026. This was an entire top-level feature with no entry in this file for 27
builds; CLAUDE.md was its only description.*

**Where it lives:** `<style id="cr-crew-styles">` + `<script id="cr-crew-script">`, mounting into
`#crewsView` — `display:none; position:fixed; inset:0; z-index:156` in the markup. Exports
`window.CardinalCrews` (`open`, `reload`) via `Object.assign`.

**Reached from:** the left nav / burger menu, `nav === 'crews'`.

**Tables:** `crews`, `crew_docs`, `crew_notes`, `crew_rates`, `crew_payments`, `commissions`.
`crews_schema.sql` is **already applied — do not re-run it.**

## What each build added

| Build | |
|---|---|
| **547** | The directory. Crews grouped by trade (Roofing, Siding, Window Installers, Gutters, General Repairs) with a left trade-nav, Profile, a **Compliance vault** (COI, W-9, licences, with expiry dates) and Notes |
| **548** | **Labor Rates.** Price a crew against Cardinal's own catalog and see what you keep per line. Catalog items from `pricing_items` joined to per-crew overrides in `crew_rates`; **`pricing_item_id IS NULL` means a custom row** — a line only that crew does |
| **549** | Rate columns line up — each category had been its own table sizing its own columns |
| **550–553** | Light-mode passes: warm off-white page, white cards with a thin red edge, real lift shadows, matching corner radii, the red edge moved to the top |
| **554** | A **Roofr upload fills the job, not just the page** — squares, pitch, ridge, hip, valley, eave and rake land in `checklist.meas`, and the pitch reaches the Contract |
| **555** | **The crew Work Order** — Cardinal's *own* document, Production → crew, **one per trade** |
| **556** | **Payments and Commissions.** A Payments tab per crew (amount, date, method, check number, running total) and a Commissions tab |
| **847** | **A Jobs history tab** per crew: every `crew_work_orders` row newest-**created** first — the date it was made (`created_at`), client (from `cacheProjects`), WO number, status chip (Draft/Dispatched/Completed/Superseded, superseded dim), scheduled/done date. Admin-only Amount + per-job Paid columns and Billed/Paid-to-crew totals, behind the same `canSeeRates()` fence as Payments; production sees jobs + dates, not dollars. No schema change. Gate `render_crewjobs847.mjs` (15/15) |

## ⚠ The permission rule — settled by Theo, do not re-litigate

> **"Crew rates is not needed by productions, I write the checks."**

`crew_rates` and `crew_payments` are both `is_cardinal_admin()` in RLS.

**A work order generated by Curtis or Scottie having no labor lines is CORRECT, not a bug** — and it
must not be worded as a failure. A three-way gate exists so that a correct refusal never renders as a
broken screen: the tab strip filters, dispatch falls back, and the renderer refuses on its own.

## ⚠ "Work order" names THREE different documents — grep the block, not the phrase

| Which | Direction | Where | Rule |
|---|---|---|---|
| Partner / property-management → Cardinal | **inbound** | `cr-wo-script`, community-fenced | **Leave alone. Do not widen the fence.** |
| Production → crew | outbound | build 555 | the one described here |
| Sales/admin → Curtis, punch-outs | internal | `punch_items` + `cr-punch-*` | **already built** — the gap is routing and notification, not software |

The 555 work order is **document type three** beside `isEstimateTitle()` / `isContractTitle()`, stored
in `inspection_reports` so it reuses the existing editor and the `@page Letter` print path. It is
filled from the roof inspection, `checklist.meas` and `crew_rates`.

## Invariants

- **`WO_TRADES`, `TRADES` and `MONEY_TABS` all mirror DB constraints** (`crews_trade_ck`, the RLS
  policies). **One grows, all grow** — same rule as `STAGES` / `IC_SKIP` / `PIPE_SKIP`.
- **`commissions.rep_email` is matched by RLS against `auth.email()`.** A typo silently orphans the
  row against nobody, so the address is format-validated and lower-cased before insert. As with
  `community_partners`: **never write an unverified email address.**
- **`--crw-*` is declared nowhere.** All 95 references are `var(--crw-x,#literal)` — the fallbacks
  *are* the palette. Deliberate, and immune to the 448–449 stripped-token class by construction.
- `function money(` is defined **eleven** times across the file; the `cr-crew-script` one takes
  `money(n, cents)`. A file-wide count on it is meaningless.

---

# Builds 557–573 — theming, navigation, and two invisible performance fires

*Backfilled 2 Aug 2026 from the in-app `CHANGELOG`, which is authoritative for what shipped.*

## 557 — Activity Count light twin

`.actbox` shipped obsidian in **both** modes at 545 (Theo's pick, and deliberately theme-independent).
557 added the light twin he later asked for. The inks could not simply carry over: `#E8722A` is
**3.06:1 on white and 2.71:1 on the app's cream — under the 3.0 large-text floor**. The twin uses
`#C25A18` (4.40:1) and `#5f6670` (5.80:1) — *the same orange deepened*, not a swap to red, because a
hue change would make the two themes read as two different components.

**Mechanism differs by necessity:** dark is **highlight-led** (a white sheen inset over a black
radial), light is **shadow-led** (the same radial inverted, a real drop shadow doing the lift) —
an inset highlight is invisible on a white card. Same geometry, same sheen origin, opposite
mechanism, computed inks. The dark rules are untouched byte-for-byte.

## 558–561 — the left menu on every desktop page, and Quick Inspection made readable

**558** — the desktop left menu (`#cr-lnav`, z-index 80) was never failing to mount; full-screen
overlays were covering it. `#crewsView` joined the convention rule, and four views got
`body.cr-lnav-on #… { left:var(--lnav-w) !important }`.

**559** — Quick Inspection was near-black text on a near-black page. The contents now sit in a
recessed **deep-yellow** panel (`#FFD400`, `border-radius:18px`, inset shadow) with the cards inside
it sunk into the page in near-black with white text. **Finish is the only green.**
⚠️ `-webkit-text-fill-color` must be set alongside `color` — it beats `color`, and `.chipbtn` pins
`#2c2c2c`.

**560** — the Estimates *builder* (`#cr-est-view`). It is **created at runtime** and its id does not
end in `View`, so both 558's static scan and its `[id$="View"]` sweep walked straight past it.

**561** — two corrections in one build. 560 fixed the wrong Estimates screen: `#cr-est-view` is the
per-client builder behind "+ New estimate", but the **menu** opens `#cr-estimates-mount`. And 559 had
styled only `#quickInspView`, not `#qiStartView` — the pin-the-property step you actually land on
first. ⚠️ `styleMounts()` writes **inline** `position/inset/z-index` onto the three mounts, so
`!important` is mandatory there, not stylistic.

## 562–563, 574–584 — the AI Field Manual

Fifteen chapters on using AI in this business, plus a printable desk card, filed in the Resource
Library with its own section. **563** fixed an offline bug: opening it no longer replaces what the app
shows when you have no signal.

**Where it lives.** Landing card in `#resourceLibraryView` → `rlPageAIBook` → an iframe on
`/ai-field-manual.html`. **Deliberately not in the TOC** — Theo asked for that explicitly.
`body.rl-at-book` drops `.ins-body`'s 840px cap so the book gets the full pane. The iframe `src` is
set on first open only, so coming back keeps the reader's place.

⚠️ **`ai-field-manual.html` is GENERATED — never hand-edit it.** Edit the authored artifact, then
re-run `.claude/skills/cardinal-build/scripts/wrap_book.py`. It adds the doctype and charset the
artifact host supplies and Vercel does not; without them every em-dash in the book renders `â€"`.

**584 added chapter XV · What AI can build** — the catalogue of buildable things (eight shelves,
five already shipping at Cardinal) with a REAL seven-slide adjuster deck running in the page.
Presents on iPad/desktop; lies flat as readable pages below 700px (Theo: don't present from a
phone). The deck deliberately binds NO keys — the book owns the arrow keys. 583 removed the
Library's floating pills from the book page and restored the header's back arrow (slimmed to just
the arrow on review).

**578 reordered the book** into 16 chapters in four groups — *Using it* (I–IV), *Choosing* (V–IX),
*Building it* (X–XIV), *The wider world* (XV–XVI) — and split the hardware out of "Local vs. cloud"
into **VII · The machines**. Thirteen chapters changed number and ~150 cross-references moved with
them. ⚠️ **Chapters are regenerated from one ORDER list in `scratchpad/reorder.py`, never patched**
— the number appears in seven places per chapter plus the spine and the cover. The harness addresses
chapters by name (`CH.machines`), not by `#/7`.

**VII · The machines is the chapter that answers hardware questions**, and 582 gave it its full
shape: a plain **spec sheet** (six machines, no conclusions), then a section each for the **DGX
Spark**, **Apple**, **AMD** and the **RTX PRO 6000**, a **three-way comparison**, and both stacking
answers — **two Sparks** (memory adds, speed does not; mixture-of-experts is the exception) and
**a Spark + a 5090** (impossible as asked — the Spark is sealed and has no slot). ⚠️ Its figures
are **computed in the patch script and self-checked against rows the book already ships**, so a
drifting method aborts before it can be written.

⚠️ **Chapter VIII also has a "Two Sparks" section.** It agrees with VII's and now points at it.
Grep before writing — the two nearly ended up arguing the same case independently.

**574–577 are all the hardware chapter**, and all of them are corrections:
Apple's withdrawn memory tiers (574), a commands page for the Spark (574), a fair hearing for AMD
(575), weighing the Spark on all six workloads rather than the photo job (576), the same fair
hearing for Apple plus the RTX PRO 6000 (577). Its figures are **computed, not quoted** —
`tok/s = bandwidth × 0.58 ÷ (0.5 × B)`, capacity fits `≥ 1.5 × 0.5 × B` — and the book harness
recomputes every row of the table on each run, so a wrong number fails rather than ships.

**Its own harnesses**, both required before shipping a book change:
`.claude/skills/cardinal-build/harnesses/checkbook.mjs` (372 assertions; pass a book path as argv[2] — an explicit path that does not exist exits 2 rather than silently testing the real book) and
`h562_aibook.js` (42, the Library integration and the served bytes), and
`h581_changelog.js` (25, What's New against the shipped CHANGELOG). `AI_CHEATSHEET.md` mirrors the same content and is `.vercelignore`'d.

## 565 — Discard on an estimate

**The mechanism already existed and was merely unreachable** — the AI-create review screen had used
`status:'discarded'` since it shipped, and the lanes filter on `['draft']`, `['sent','viewed']` and
`['approved','converted']`, so a discarded row falls outside every lane and leaves the list on its
own. Nothing is destroyed. **Admin-only**, matching Theo's rule that money surfaces are his and
Joan's. Delegated once (`M.dataset.creDelWired`) because the lanes re-render constantly.

*At 568 the non-AI branch was repointed at the `estimates` table's own `archived` flag.*

## 568 — the Estimates screen shows your estimates

**The screen had been empty for the best possible reason: it queried two empty tables and never the
full one.**

```
estimates          12 rows   ← real work, invisible since it shipped
manual_estimates    0 rows   ← what the list was built to read
ai_estimates        0 rows   ← what it actually read
```

The list now reads `estimates`, joined to `projects` for the client name through
`estimates_project_id_fkey`. **The status vocabulary already matched the lanes** (live values are
exactly `draft` and `sent`), so nothing was mapped and the lanes are untouched.

**The card click was a dead stub** — `window.openManualEstimate` is **defined nowhere**. Wiring the
query alone would have shipped twelve cards that do nothing. The real target already existed:
`CardinalEstimates.openEditor(project, existing)` takes an optional second argument and rebuilds the
editor from exactly the columns `estimates` has.

⚠️ **`openEditor` is defined FIVE times** (19187, 28766, 31026, 37429, 38841). The exported one is
**38841**.

Notes: the list deliberately does **not** select `line_items` / `photos` / `notes` — one line item's
description in this data is a 3 KB essay and the card renders none of it; the editor re-reads the
full row on open. `total` is coerced with `Number()` because PostgREST sends numeric as a **string**,
and the raw strings sort wrong (`34050.00 > 2560.00 > 1820.00 > 11920.99`).

## 566 · 567 · 569 — three invisible fires

**566** — the list asked `projects` for `client_name` and `estimate`. The table has **neither**, so
every load returned **400**. Removed rather than repaired.

**567 · 569** — two `requestAnimationFrame` repaint loops running at 60fps forever, on every screen:
the CRM chip and the landing greeting, then the landing weather strip. **388 DOM writes/sec, waking
all 50 `document.body` observers every frame.** Nothing looked wrong; it drained battery and made
everything feel half a step slow. See `BUG_CLASSES.md §12` — the guards existed and could never
succeed.

## 570 · 571 · 572 — navigation

**570 · 571** — six full-screen views were missing from `hideAllViews()`, so navigating swapped the
page *underneath* them and left them on top: same screen, no way out but the ×. Crews, the three
mounts, then the estimate editor. **571** also wired the **back button**, which had walked straight
past all of them.

**572** — Sales Floor (`#cr-sf`), the Objections Coach (`#cr-coach-mount`) and the Production board
(`#cr-pb`) kept none of the above and were a **640px column in a 1440px window** (measured: content
at x=400, 400px dead each side). They now keep the left menu and widen on desktop — board **1180**,
card/prose screens **940**. Gated on `body.cr-lnav-on`, so **phones are unchanged**.

See `BUG_CLASSES.md §13` — the close lever must match how each screen is shown.

## 573 — dark mode for the last four light-only modules

**Five module stylesheets share one identical `--cr-*` palette** (18–20 tokens, same values). Four
were themed at 573 — Objections Coach, Pricing Catalog, Company Documents, Adjusters. Sales Floor's
shell is hardcoded *dark* while the coach inside it was hardcoded *white*, which is what "starts
really bright" meant.

Dark values in the base rule, the original light values restored under
`:root[data-theme="rb-light"]` — **light is byte-identical to what shipped**, and the patch asserts
it. Contrast computed for every ink against the ground, the raised surface **and its own tint chip**;
lowest is 4.98:1.

**⚠ Tokens alone did nothing.** Two of the modules paint `M.style.background='#fff'` **inline** in
`open()`, which beats every stylesheet rule. Only a rendered preview caught it.

**`cr-bpa-script` is the fifth module and is deliberately untouched** — it has no dark palette to
fall back on, so stripping its inline white would leave it with no background at all. See
`OPEN_ITEMS.md`.

**The residue split matters:** of 27 hardcoded light colours outside the token rules, **17 are
`color:white` on a coloured ground** (primary buttons, toasts, badges) — semantic, correct in both
themes, left alone. Only the **10 surface backgrounds** were tokenised.

## 574–579 — the Showcase, and The Walk

One module: `<style id="cr-show-styles">` + `<script id="cr-show-script">`, mounted as `#cr-show`,
opened from the **Sales Floor**. Exports `window.CardinalShowcase` (`open` / `close` / `reload`).
Registered in `hideAllViews()` and in the `navRestore` switch as `'showcase'` — shown by a **class**,
so it is closed through its own `close()`, never by writing `display:none`.

**Three tabs and one link.** Showcase · Hall of Fame · The Walk, plus **Inspections ↗**, which is a
link out to `openReportsView()` and must stay one. A fourth tab means somebody rebuilt the reports
list that already exists.

| Build | What |
|---|---|
| **574** | **Showcase** — before/after with a drag divider, phase dock (Final / During the build), privacy toggle that *removes* the address rather than hiding it, admin add/publish/remove. Table `showcase_pairs`, bytes copied into `photos/showcase/`. |
| **575** | **The client release** — `release_on` / `release_by`. No release renders as **In-app only**: fine across the kitchen table, not for publishing. Ticking the box without a name is refused. |
| **576** | **Hall of Fame** — a bad install beside ours with one line on why it matters. Table `workmanship_pairs`, bytes in `photos/workmanship/`. Reads no client record by design. |
| **577** | **Resolution** — `FULL {3840, .92}` for the slider, `DISP {1400, .82}` for the grid. One stored path, two files; the display copy is *derived* (`-d.jpg`), so pairs made before 577 fall back rather than blank. |
| **578** | **The slider follows a mouse.** A native image drag was cancelling the pointer stream after one pixel. `-webkit-user-drag:none` on `.cr-sh-cmp img`. Touch was never affected, which is why it went unseen. |
| **579** | **The Walk** — below. |
| **580** | **The review screen asks before it discards work.** Back and Ask again both used to throw away an unsaved reject/re-classify/nudge with no warning — found by manual audit, not a gate. Guarded by a session-local `dirty` flag, set only by a real decision this visit; asking the AI or reopening an untouched shot still asks nothing. |

### 579 — The Walk

Theo: *"circling damage ai and checking first then presenting to client is a good third tab.
Doesn't need to be a report, so new feature then."* The order in that sentence is the design.

- **`api/detect.js`** (26th function) proposes **located** findings — normalized box fractions on the
  existing `crit`/`warn`/`ok` scale. **Its `DEFECTS` keys are index-aligned with the trained model's
  class indices 0-30 and the order is a contract** — renaming or reordering silently decouples the
  route from the model. **Build 602** narrowed it to **31 classes**: `soffit_damage` + `fascia_damage`
  merged to `soffit_fascia_damage`, `paint_deterioration` deleted outright (it had been used as a
  junk drawer — its boxes were on decking, windows, roofs and leaks). Paint failure is now named in
  both surface descriptions instead. Every index ≤18 is unchanged. It touches no pixels: **circles are an overlay, never burned in**,
  so the stored photograph stays the photograph the camera took.
- **Photographs come from both** a phone (`multiple` file input) and an existing job. **Both COPY
  their bytes into `walks/`.** Measured, not assumed: 183 of 196 `project_photos` rows carry a
  `storage_path` and **13 are inline `data:` URIs with no storage object** — referencing would have
  silently dropped one photo in fifteen. Deleting a job photo also removes the storage object, which
  would blank a walk in front of a client.
- **The review screen** is the point: accept, **nudge** (drag the box, drag the corner), change the
  severity, or reject. **Only accepted findings are written.** `walk_shots.findings` therefore
  *means* "seen by a person", and `reviewed_at IS NULL` means nobody has walked it.
- **Permissions**: admins build, sales and production view — RLS in `walks_schema.sql`, not just the
  UI. A rep sees the walks and the circles and gets no write controls.
- Tables `walks` / `walk_shots`; `walks_schema.sql` is **applied**.

**Two traps worth keeping:** `/api/detect` wants **bare base64**, not the `data:` URL `/api/caption`
takes — copying that call verbatim fails at the model, not the fetch. And moving the selection on
`pointerdown` must toggle classes, **never repaint**: `repaint()` replaces `innerHTML` and would
destroy the element under the finger mid-gesture.

Gates: `harness_walk.js` (67, jsdom, data contracts), `harness_showcase.js` (106),
`harness_detect.js` (39), `render_showcase.js` (36, real Chromium — the only one that can prove a
box lands where its fraction says).

## 584–588 — the Vision Suite's five, all in Blackout

Theo picked all five preview options and one treatment: **Blackout** — true black `#050607`
(the app's only pure-black surfaces), white ink, severity colours as the only chroma, cardinal
red staying on primary buttons. All five live in the existing `cr-show-*` blocks; none adds a
view, a table, or a scroll-lock writer. Builds 583 was left to PR #105 (Library chrome) — a gap
if it never merges, which is normal here.

| Build | What | Where it hangs |
|---|---|---|
| **584** | **Spotlight** — present mode. Full screen, one accepted finding at a time, radial veil lights the damage, story tap-zones. Only `reviewed_at` shots with findings (the 579 contract filters). Address never rendered. **Not admin-gated** — sales presenting is the point. | `Present ▶` on a walk's header · `.presenting` on `#cr-show` |
| **585** | **Chalk** — draw your own marks. Crosshair → dashed chalk box → 17-defect sheet + severity → a finding with `source:'human'`, `confidence:null`. **`source` is now stamped on every finding** and threaded through both field-rebuild sites (`runDetect`, `saveReview`). **Ask again preserves human marks** — replaces only the AI's. | `+ Mark damage` in the review bar |
| **586** | **The Lens** — pinch into any photograph at FULL rendition. Found while proposing: `touch-action:none` had blocked pinch since 574, making 577's 3840px files unreachable. Two-pointer pinch, pan, double-tap; Walk boxes ride inside the world. | tap a Hall of Fame photo · `⤢` on the slider and review stage |
| **587** | **The Release** — share cards. Released pairs (575's fields) get Square/Story/Wide × Classic/Blackout/Kraft, canvas-drawn from `shotBlob()` bytes (never cross-origin → never tainted), **city only, `p.address` never enters `drawCard`** (pinned by assertion), zero EXIF by construction. Unreleased pairs render Share dead with the reason. Admin-only. | `Share…` in the Showcase admin bar |
| **588** | **Curtain Call** — kiosk. Play → drift, self-sweeping wipe (starts on the BEFORE), white-serif placard via `label()` (privacy-masked), next pair. **Any touch hands over the real slider on the pair that was showing.** Every timer in `ccRun`, every continuation checks `isConnected` — the 567/569 class designed against. Auto-start deliberately unshipped. | `▶` beside the pair counter |

**Traps recorded while building, for whoever patches next:**
- Controls inside a gesture surface feed gesture detectors — the Lens `+/−` buttons are guarded
  from the double-tap detector (caught in the preview; 578's class).
- Two harness slices went red for being too broad, not wrong: "HoF reads no client record"
  (fixed at 579-era) and "Walk never draws on the image" (587's legitimate canvas) — **bound the
  slice, assert it captured something**.
- `renderAdmin` teaches now: an unreleased pair shows a dead Share with the reason. Don't
  "clean up" the dead button — the visible refusal *is* the feature.

Gates at 588: `check_build` green per build, each negative-controlled · `harness_walk` 115 ·
`harness_showcase` 123 · `harness_detect` 39 · `render_showcase` **69 in real Chromium** —
including pixel-proofs (Kraft mat measured `232,220,200`), a synthetic two-pointer pinch, the
drawn chalk box landing at its fractions, and the kiosk wipe sampled mid-sweep.

---

## Showroom mode (build 590)

A read-only door into the Showcase you hand across the table. **Entry:** a full-width blackout
row at the bottom of the landing launcher (`.cr-lr-show`, `data-go="showroom"` — inside the
`cr-lr` renderer, *not* the dead `#landQuick` markup near the top of the file). **Offered at
≥820px only**; below that the row does not render and the opener falls back to the ordinary
Showcase, which is phone-shaped and unchanged.

`window.CardinalShowcase.open({ showroom:true })` · `.inShowroom()` reports the flag ·
`close()` and any ordinary `open()` clear it, including the one `navRestore` calls.

**Read-only, in one place plus four:** `amAdmin()` short-circuits to `false`, which kills all 14
of its call sites at once. The review bar, `wireBoxes()`, the per-finding controls and
`releaseBadge()` were **never `amAdmin()`-gated** and carry their own `!showroom` guard — see the
build log. Sales and production keep exactly what they had.

**What stays:** all three tabs, the slider, the phase dock, the Lens, Curtain Call ▶, Present ▶,
privacy mode, and the damage circles (readable, with severity — not draggable, no confidence %,
no "drawn by hand"). **What goes:** the back arrow, the Inspections ↗ out-link, every write
control, and the release badge.

**Exit is a HOLD** — ~900ms on the ✕ with a conic ring painted from the same clock that decides.
A tap does nothing. Releasing early cancels and leaves no rAF running; the tick re-checks
`isConnected` every frame (567/569's class). **It is not a kiosk** — a browser back gesture still
leaves.

Entering the room always starts clean: `tab='showcase'`, `curWalk`/`shots`/`review` reset, so a
tablet never lands mid-review of somebody else's roof.

Verified by `audit_viewports.js` — **194 assertions across phone / iPad portrait / iPad landscape
/ desktop**, including a counted zero for write controls on every tab and screen, the hold timing,
that a tap does *not* exit, and that a damage circle cannot be dragged.

## The Vision hub (build 593)

A dedicated, focused landing for `showroom.cardinalroster.com` — same `index.html`, same sign-in,
same file every CRM user already loads, just a different `#landingView` content branch keyed off
the hostname. Not a separate app, not a separate deploy.

**Entry point:** `build()` in `cr-lr-script` (the landing renderer) branches at the very top, before
building the ordinary ten-destination launcher — `isVisionHost()` checks `location.hostname` for a
`showroom.` prefix, or `?vision=1` in the query string for testing before the real domain exists.
When it matches, `visionHtml()` replaces the launcher entirely: **Presentations** (reuses `wire()`'s
existing `data-go="showroom"` handling untouched — the exact same call the ordinary launcher's
Showroom card already makes, nothing duplicated), **Studio** (admin-only, a plain link to
`/studio.html`, gated on `window.is_admin()` — a UI hint only, `studio_photos`' own RLS is the real
gate, same caveat `amAdmin()` already states for Showroom), and **Colors** (a disabled placeholder
for an Owens Corning presenter — not built yet).

**The one bug that mattered, and the lesson in it:** the first pass rendered `.cr-vh` into the DOM
correctly but it computed `display:none` and was invisible — `cr-lr-styles` carries
`#landingView>*{display:none}` (ID selector, beats any plain class regardless of source order) *and*
a second, narrower `#landingView:not([data-cr-portal-built])>*{display:none}`, both there to keep
the dead `#landQuick`/`#landDash` markup hidden. `.cr-lr` only escapes them via a matching
`#landingView>.cr-lr{display:block}` override plus `build()` setting `lv.dataset.crPortalBuilt='1'`
on every path. The first draft of this feature set neither, having only grepped `crPortalBuilt`'s
JS readers (dead) and missed the CSS attribute-selector reader (very much alive). Found by
`elementFromPoint` at the coordinates a tile should occupy, the same technique that caught build
590's z-index trap — not guessed. Fixed with `#landingView>.cr-vh{display:flex}` and setting the
same dataset flag, mirroring `.cr-lr`'s exact pattern.

**Committed dark**, like Showroom itself — no light-mode twin, deliberately.

Verified: a 20-assertion jsdom harness against the shipped `cr-lr-script` text (hostname matching,
the `?vision=1` override, admin-gating, and proof the Presentations tile drives
`CardinalShowcase.open()` through the *existing* handler rather than a new one) plus real Chromium
screenshots of both the admin and non-admin renders and a regression pass confirming the ordinary
launcher is byte-for-byte unaffected.

---

## Production board — the job dossier (603)

`<style id="cr-pb-styles">` + `<script id="cr-pb-script">` · `#cr-pb` · `window.CardinalProduction`
· burger menu → 🔨 Production, and the banner's Production ▾.

**Master-detail.** The job list is the master; the selected job's dossier is the detail.

| | Desktop (`body.cr-lnav-on`) | Phone |
|---|---|---|
| Panes | both, `360px` + rest, dossier sticky | one at a time, `data-pane` on `.cr-pb-split` |
| Back | hidden — nothing to go back to | `← Jobs` returns to the list |

**The desktop signal is `body.cr-lnav-on`, not a media query** — the same class 572's
`max-width:1180px` rule uses. The desktop rule out-specifies the phone rule 0,3,1 vs 0,3,0;
that contest is proved in Chromium, not assumed (build 481).

**The dossier carries:** portal dot · stage chip · name · address · blocker banner ·
**Open client profile** → `window.openProject(id)` (the *existing* opener; the board already called
it — extended, not rebuilt) · **Call** only where `projects.phone` is really populated ·
**+ Punch item** → the existing `openAdd(projectId)` modal, job pre-selected · then the punch
items under three tabs.

**⚠ New / Remaining / Closed is DERIVED, not stored.** `punch_items.status` is binary
(`open` | `done`) — read off the live table, not assumed. **NEW** = open, `created_at` inside 7 days
· **REMAINING** = open, older · **CLOSED** = done. `NEW_DAYS` is one constant in the module. No
column, no migration. *If you go looking for a `status` value called "new", there isn't one.*

**⚠ The job list has an off-stage tail, and it is load-bearing.** `activeJobs()` only returns
Approved / Scheduled / Completed. `boardJobs()` appends **any project carrying punch items**
regardless of stage, marked `.off` and labelled "Not in production". On the live database *every*
punch item is in that tail — the only row sits on a **Prospect** — so removing it makes the screen
unable to reach a single real item. Do not "tidy" it away.

**⚠ The board is legitimately empty right now.** 20 projects: 15 Lead, 4 Prospect, 1 Invoiced,
**none** Approved/Scheduled/Completed. The empty state says so in words. Not a bug, not a
regression — jobs have to be moved into those stages first.

**MINE** filters the job list to jobs with an open item assigned to `myEmail()` — this replaced the
old global `all / mine / high` punch filter row, which the per-job tabs made redundant. Urgency
still shows per item.

**Theming:** dark values in the block, daylight twins under `:root[data-theme="rb-light"]` in 393's
shape. The Production board is one of the **four sanctioned light/dark exceptions**; all 46 of
393's rules and all 93 original dark `.cr-pb-*` rules are byte-for-byte untouched.

### The punch card on the client profile (`cr-pp-script`) — and why it vanished

`#cr-pp-mount`, inserted as a sibling of `#jaGrid` on the Overview tab. Header `🔨 Punch List`,
open count, an unconditional **+ Add** that calls `CardinalProduction.addFor(projectId)`, and a
fold-out of completed items. Exports `window.CardinalPunchProfile` (`refresh`, `rows`).

**⚠ It is a direct child of `#tab-overview`, which is a hostile place to live.** That tab carries
`#tab-overview > *:not(#acxMount):not(#cr-pp-mount){display:none !important;}` — the AccuLynx
overview rebuild hides everything except the overview mount. Until **604** the punch mount was not
named in that exception, so the card rendered perfectly and invisibly on every retail and insurance
profile, and adding a punch item meant leaving for Production. **If you add another element to this
tab, it must be named in that rule or it will not render, and nothing will tell you.**

Community profiles use a different branch entirely (`#cr-cc-jm` inside `#cr-cc`) and were never
affected — which is why the card "worked" whenever anyone checked it on a community job.

---

## Cardinal Studio — the Private gallery ("Atlas")

**File:** `studio.html` at the repo root — **not** `index.html`. Its own page, its own sign-in, its
own `--stu-*` palette; shares nothing with the CRM but the Supabase project. That split is
deliberate (Theo, 3 Aug: *"if it was back to the beginning this would have been a completely
separate app"*). Reached from the **Vision hub** on `showroom.cardinalroster.com`, admin-gated
there as a UI hint — RLS is the real gate.

Studio already browsed `studio_photos` (the Spark's tagged work archive). It now also browses
**`studio_private`**, the owner-scoped personal sibling, behind a `WORK / PRIVATE` switch.

**Read-only, still.** The file's own header says *browse, search, look* — tagging happens on the
Spark. Atlas adds no writer.

### The safety rule — Private does not exist on the showroom host

`isShowroomHost()` mirrors `index.html`'s `isVisionHost()` **exactly**, including the `?vision=1`
override, because that flag exists to preview the presentation door. On a match the switch is
hidden **and `st.mode` is forced back to `'work'`** — hiding a button is not closing a door. The
switch is `display:none` in the markup and only JS turns it on, so a script failure leaves Private
unreachable rather than exposed. Same reasoning as the Showcase release badge (build 590): a
private fact is for whoever is curating, not whoever is being sold to.

### One rail, three lenses

`TIME | PLACES | PEOPLE` are the same control reading three different columns, so they are one
segmented picker rather than three competing navigations. One `select('captured_at,place,people')`
builds all three facet lists client-side — PostgREST has no `GROUP BY`, and this is the shape
`loadChips()` already used.

**Each accent names a lens**, and none of it is decoration — the Sales Floor discipline:

| token | means | dark | light |
|---|---|---|---|
| `--atl-time` | time | `#8FA3A9` | `#4A6068` |
| `--atl-place` | place | `#3FBF9F` | `#17715A` |
| `--atl-event` | event | `#E8A33D` | `#8A5A12` |
| `--stu-red` | **the Private pill only** | `#C8202E` | unchanged |

Selecting a facet filters the query — `gte`/`lt` on `captured_at` for a month (`is null` for
Undated), `eq('place')`, or `contains('people',[…])`.

**`GRID | EVENTS` is a density, not a second layout.** Events reads `studio_private_events` and
fetches its shots with a single `.in('event_id', …)` — no N+1.

### Light is a theme, not a second design

`:root[data-theme="light"]` twins every `--stu-*` and `--atl-*` token; a head script resolves the
choice **before first paint** (stored, else OS), same shape as `index.html`'s `data-mode`.
`--stu-scrim` / `--stu-overlay` / `--stu-sunk` exist because the header and overlay backgrounds
were hardcoded copies of the ground and had to move with the theme. Contrast computed, not
eyeballed: dark **6.73–16.63:1**, light **4.55–14.40:1**, avatar initials **5.67–8.02:1**.

⚠️ **The bug worth remembering.** `showApp()` sets an inline `appView.style.display='block'`, which
outranks `#appView.priv{display:grid}` at any specificity — the rail rendered full-width and the
main column vanished. **The gate passed it**, because `getComputedStyle` still reports
`grid-template-columns` on a `display:block` element. Only a rendered screenshot caught it, exactly
as with `styleMounts()`'s inline white in `index.html`. The gate now asserts the computed `display`
*and* the real geometry (rail exactly 236px, main >600px, rail at x=0).

⚠️ **Both tables are empty.** `studio_private` and `studio_private_events` are **0 rows** — the
Spark-side pusher does not exist yet. The **Time** lens works the day it runs; **Places** needs
`place` populated and **Events** needs the events table filled, so both render an honest empty
state until then. Nothing here has been verified against a real photograph.

**CI does not gate `studio.html`** — `.github/workflows/check.yml` covers `index.html`, `sw.js` and
`api/*.js` only. This file deploys unchecked.

---

## OC Colors — the shingle-line hub (builds 615–623, 7–8 Aug 2026)

> ### ⚠️ Build 1186 — four inks on these screens were below the readable floor, and one badly
>
> **`.occ-proof .pf span` — the SureNail proof captions — rendered at 1.62:1 from build 623 until
> 1186.** 623's flyer skin turned `.occ-proof .pf` from a dark card into a **white panel** and
> recoloured `.pf`, but the child rule is more specific and kept its dark-theme ink. Thirteen of
> fourteen elements were right, which is exactly why nobody saw it. Now it carries **no `color` at
> all** and inherits `--occ-panel-dim` from the panel — it cannot drift again.
>
> **The selected filter chip, the NEW badge and `.occ-btn` were white on `--occ-red` at 4.25:1.**
> They now use **`--occ-pink-deep`** (5.79:1), the token **623b already built for this exact
> pairing** and applied to only two of the five sites.
>
> ⚠️ **The palette is split by ROLE and was already complete — do not add a fifth pink.**
> `--occ-red` brand fill and LARGE type · `--occ-pink-ink` pink on white · `--occ-pink-on-dark`
> pink on the black ground · `--occ-pink-deep` the ground under small white text.
>
> A dead `[data-nophoto] .occ-lsub` colour rule from 623 was removed in the same build.

**Where:** `<style id="cr-occ-styles">` + `<script id="cr-occ-script">`, appended before the last
`</body>`. Exports `window.CardinalColors` (`open`). Full-screen `#cr-occ`, `position:fixed;
inset:0`.

**How you get there:** the **Vision hub only** — `showroom.cardinalroster.com`, or any URL with
`?vision=1`. `visionHtml()` in `cr-lr-script` has carried a Colors tile since build 593; it shipped
disabled with a "Soon" badge and 615 turned it into a `<button data-go="colors">` driving the
`wire()` handler that was already there. **There is no entry point from the ordinary app menu**,
and Resources and Vision still have zero cross-references either way.

### 616: it opens on the LINES, not on colours

Three levels — **hub → line → colour** — and the back button steps one at a time, closing only from
the hub. State is two classes on `#cr-occ`: none, `.line`, `.detail`. `.detail` sits on top of
`.line`, so its rules carry an extra class and **out-specify** rather than depend on source order.

| Line | Ships | Holds |
|---|---|---|
| **TruDefinition Duration** | ✅ description + 9-row spec table + a wind caution | the 20 sellable colours, with a **Designer Series** tab |
| **Duration FLEX** | ✅ description + specs + a wind caution | **its own 9-colour palette** (7 sellable) — `FLEX_COLOURS` |
| **Oakridge** | ✅ description + 10-row spec table + a wind caution | no catalogue rows — spec page only |
| **Supreme** | ✅ description + 9-row spec table | no catalogue rows — spec page only |
| **Discontinued** | ✅ description | the 10 dead colours, each naming its closest current replacement **on the card** |

⚠️ **FLEX is NOT made in Duration's full range.** `FLEX_COLOURS` is an explicit nine-slug
list mirroring the FLEX brochure's colour section; Owens Corning's own line comparison
independently says "9 Colors Available Regionally". 616 matched FLEX to Duration's rows on
a misreading of *"the is flex but the color is the same"* — he meant a colour **renders**
the same, not that FLEX comes in all of them — which let a rep pick Merlot on the FLEX page
and order a roof in a colour FLEX is not made in. **If that list grows, the brochure grew:
check the document.** Two of the nine are discontinued and are filtered out of the sellable
page while still appearing on the Discontinued one.

### ✅ 621: Duration and FLEX are 130/160 MPH — the conflict is RESOLVED, do not re-open it

The `"up to 160 MPH###"` on Owens Corning's website sat unexplained for two builds and the
pages stayed at 130, because *"up to"* plus a footnote marker is the same shape as
Oakridge's conditional 110/130 and no document on hand mentioned 160. **Theo supplied the
Owens Corning Sales notice on 7 Aug and it settles all three questions at once:**

- It is a **warranty** figure, not a rating — *"the wind warranty … will increase from 130
  MPH to 160 MPH"* — so it upgrades the existing wind row rather than adding a second one.
- **Effective 1 August 2026**, so it is already live.
- The condition is **at least FOUR Owens Corning Total Protection Roofing System®
  components**: Hip & Ridge, OC Underlayment (Titanium® / RhinoRoof®), Starter shingles on
  **both the eaves and the rakes**, and either an OC Ice & Water Barrier or an OC
  Ventilation product. Anything short of that **still carries 130**.

⚠️ **Duration's second number and Oakridge's are opposite in sales meaning, and the code
now keeps them apart on purpose.** Oakridge's 130 is a **caution** — quote the lower figure
unless the roof was built that way. Duration's 160 is an **upsell** — quote it only when
the full system was actually installed. They render with identical geometry (solid base +
hatched extension), so the wording is the only thing separating them: each line carries its
own `chart.extNote`, and both the jsdom and Chromium harnesses assert that Duration never
prints Oakridge's six-nail condition.

### ✅ 622: Cardinal DOES install the complete system, and the page says so

621 stated the condition and deliberately refused to claim Cardinal met it — that was Theo's
to say. **Asked directly, he said "Yes we do."** So the block under the spec table flipped
from a caution into the strongest line on the page: *Cardinal installs the complete Owens
Corning® system. That is what qualifies this roof for the 160 MPH wind warranty rather
than 130.*

⚠️ **Three things keep that claim true, and all three are harness-asserted. Do not
"tighten" the copy by removing any of them:**

1. **The 130 fallback stays.** *Standard* is not *always* — a component can be substituted
   or declined on a job, and that roof carries 130. Deleting the sentence turns a
   conditional truth into an unconditional statement about a warranty, in front of a
   homeowner.
2. **The warranty stays Owens Corning's to grant.** The copy says *Owens Corning requires…
   and Cardinal installs all four*. Cardinal installs; OC warrants. Never "our warranty".
3. **The four components stay named.** A homeowner reading Hip & Ridge, underlayment,
   starter on the eaves *and* the rakes, and ice-and-water or ventilation is seeing what
   they are paying for. It is the proof of the claim, not decoration.

⚠️ **`noteTitle` is per-line, and this is the second time the same lesson was paid for.**
621 moved the bar caption onto each line because Oakridge's second number is a caution and
Duration's an upsell. The note's *heading* was still one hardcoded string — *"Read this
before quoting the wind number."* — which framed Cardinal's selling point as a warning.
**Anything that reads differently on two lines belongs on the line, not in the renderer.**
Oakridge keeps the caution heading; Supreme has neither.

⚠️ **The source is a sales notice, not the warranty document.** Revised warranty documents
were due on OwensCorning.com 3 Aug 2026; the sandbox cannot reach that site. When Theo can
pull the published document, it should replace the notice in both `source` strings.

**⚠ No spec figure that isn't sourced — enforced at patch time, not intended.** Every number in
`LINES` is quoted from an Owens Corning document Theo supplied, and each page **names its file
underneath the table**: the Duration Beauty Book, the FLEX brochure, the Supreme Data Sheet
(10013324) and the Oakridge Brochure (10024153). `patch617.py` asserts that **any line rendering a
spec table names a source**. Oakridge and Supreme were deliberately held at `ready:false` for two
builds because OC's own site is unreachable from the sandbox and a search returned contractor blogs
and big-box listings — the sourcing Theo already rejected once on Williamsburg Gray.

**⚠⚠ Oakridge's wind number is CONDITIONAL and must never be shown as one figure.** The brochure's
own ‡‡ footnote: *110 MPH is standard with 4-nail application; 130 MPH applies only with 6-nail
application and Owens Corning Starter Shingle along eaves and rakes.* It renders as an `.occ-note2`
caution above the source line, and the harness asserts both its text and that it precedes the
source. A rep quoting 130 on a four-nail roof is stating something false about a warranty.

**Absence is not a claim.** Neither the Oakridge nor the Supreme document mentions SureNail, and
neither states an impact class. Nothing says "no SureNail" — the tables say *"Not stated in the
product brochure"* and quote OC's own wording for what Oakridge *does* have (*"full double layer in
the nailing zone"*).

Oakridge and Supreme have **no rows in `oc_colors`**, so their pages carry specs and no colour grid.
Only add a `match` if colours are actually loaded.

### 618: three presentation styles, above 820px only

`data-style` on `#cr-occ` — **`roofs`** (default), **`compare`**, **`feature`** — switched
from a control in the header and remembered in `localStorage['cr-occ-style']`.

**The phone is untouched and that is a gate, not an intention:** the 430×932 render must
stay pixel-identical across all three styles *and* against the build-617 baseline. Two
leaks were caught only by that diff — an inline `background-image` on the hub tiles, and
the comparison board's markup rendering as unstyled divs. Heroes are now a `--hero` custom
property consumed solely inside the media query, and `.cmp-*` is `display:none` in the
base sheet. **JS stays viewport-independent** — no resize listener anywhere.

⚠️ **A `[data-style]` rule ties with `#cr-occ.line .occ-hub{display:none}` on specificity
and wins on source order.** The hub rules therefore carry `:not(.line):not(.detail)`. Do
not simplify them.

⚠️ **The split is a float, deliberately.** As a grid, the pitch column spanning four rows
fed its height back into those tracks and pushed the first roof 1161px down an 834px
screen. And it grids **`#occBody`**, a wrapper — never `#cr-occ`, which carries an inline
`display:block` from `open()` that beats any stylesheet rule.

**A line's hero is always one of its OWN colours**, including the fallback. Oakridge and
Supreme have no catalogue rows and so no photograph; their wind rating becomes the artwork
rather than borrowing another line's roof. `chart` feeds the bars and is guarded at patch
time against drifting from the sourced `specs` text.

### 620: SureNail is the pitch, and its figures carry their basis

Theo — *"Sure nail strip is what sells the duration compared to competitors."* Duration's blurb
led with a comparison to **Oakridge**, Cardinal's own cheaper line; it now leads with Owens
Corning's own competitive claim — the first and only reinforced nailing zone **on the face** of
the shingle, Triple Layer Protection® where the fabric overlays both layers, and the warranty
point that closes it: *a shingle may not be covered at all if it is not fastened in the right
place.*

`proof` on `LINES` renders `.occ-proof` — **2× nail pull-through, 9× nail blow-through, 2×
delamination** — on **Duration and FLEX only**, the two lines that have SureNail. Oakridge and
Supreme carry none, because neither document mentions it; *absence is not a claim* applies here
too, and the harness asserts it.

⚠️ **`basis` is not optional and must never be dropped.** OC's own qualification: *up to*, against
**competing products with wide, single-layer nailing zones**, nailed in the middle of the
allowable zone. "9× better" alone is a different claim from the one that was tested — the same
discipline as Oakridge's ‡‡ footnote. `source` on both lines names the **SureNail Sell Sheet
(10020692)** for the tested figures.

⚠️ **No competitor is named — SETTLED BY THEO, do not re-litigate.** *"As far as competition goes,
doesn't need to be here that's a whole separate thing."* `harness_colors.js` asserts it: IKO, GAF,
CertainTeed, Malarkey and TAMKO are all checked against the rendered markup. Theo's original framing
*was* a comparison — IKO's equivalent strip is on the **back** of the shingle — and it is a good
sales point that stays off this screen anyway. This surface sells Owens Corning on Owens Corning's
own documented claims; a claim about a named competitor's product is Cardinal's own with nothing in
the folder behind it. The assertion began as a defensive default while the question was open and is
now the settled design. **"A whole separate thing" is an observation, not a request** — nobody
should build a competitor-comparison surface off that phrase.

**617: the collection split is a TAB, not a chip.** Theo — *"Also tab designer series."* A
collection and a shade are different kinds of choice, so `#occTabs` (`All colours · Standard ·
Designer Series`, underline indicator) sits above the shade chips in `#occFilters`. `filters()`
clears both, so a line with no designer rows shows no tab strip rather than a stale one.

**`lineLabel()` exists because the sub-line used to lie.** It was a binary, so the five rows with
`product_line='other'` all read "TruDefinition Duration" — a claim nobody recorded. They now say
"Owens Corning" and stop. Found by rendering, not by a gate.

**Tables:** `oc_colors` (the catalogue), `oc_color_photos` (Cardinal's own installs),
`oc_color_wall` (the view). All read for `authenticated` — **sales can see colours**, settled by
Theo. Writes split: `oc_colors` is `is_cardinal_admin()`, `oc_color_photos` insert is `is_staff()`,
so whoever is on the roof can add a photo but only Theo curates the catalogue.

### The three rules the module exists to keep

**1. `hidden` is not `status`.** The query filters on `hidden`, **never** on `status`. Discontinued
colours keep their spot and are badged, because an owner with an old roof has to find their colour
and a repair has to be matched. Only `hidden` removes a spot. Currently one row: Shasta White.

**2. A cover is Owens Corning's photograph; `oc_color_photos` is ours.** They render in visibly
separate sections, the second labelled *"Cardinal installs, not manufacturer photography."* Those
are two different claims and merging them makes the showroom's whole pitch false. **Never render a
cover inside the "our roofs" section.**

**3. `hex_verified` is false on every row.** A colour with no cover falls back to its hex and the
card says **"Approximate colour — not a verified swatch."** The hexes were sampled from OC's
*printed swatches*, never from a roof photograph — a roof in afternoon sun is not the product
colour. A rep must not hold a tablet against a house and call an eyeballed hex the colour.

### Covers

`cover_image_path` → `oc-colors/covers/<slug>.jpg` in the `photos` bucket, **flat, one folder**.
`slug` is `generated always` from `name`, so there is one derivation and it lives in the database —
**JS must never recompute a slug**, or photos end up filed under a colour that no longer matches.
Signed with `createSignedUrls` for **display only**, never written back into a row.

**23 of the 30 colours have a cover** (`oc_color_covers_set.sql`) — **every sellable
one**. The seven without are all discontinued, which is correct and permanent: a colour nobody can
buy renders its labelled swatch. No new storage policy was added or is wanted — `oc-colors/` sits
under the bucket's general authenticated-read; only `photos/studio/*` is carved out of it.

### The harness is committed — run it before you touch this module

`scripts/harness_colors.js` (jsdom, **93 assertions**, optional path argument) executes the
*shipped* `cr-occ-script` text against real `oc_colors` row shapes. It is where the claims above
are actually enforced: that every line rendering a spec table names its source, that Oakridge's
wind row is never a flat 130, that the SureNail figures can never render without their basis line,
that Oakridge and Supreme carry no proof block at all, that no competitor is named, that FLEX shows
only its nine, and that the wall filters on `hidden` and never on `status`. It cannot see layout or
colour — the 618 styles, the ≥44px targets and the phone pixel baseline are Chromium's job, and
whether any of it sells is Theo's.

### Conventions

**Owens Corning's own palette since 623** — pink `#EC008C`, rich black `#231F20`, white,
sampled from their VentSure RidgeProwler flyer on Theo's pick. It was Blackout like
`#cr-show` until then. Still deliberately outside both app themes.

⚠️ **The pink is THREE values with three jobs, and they are not interchangeable.**
`--occ-red` `#EC008C` is a **fill and large-type** colour only — it is 3.84:1 as small text
on the black and 4.25:1 under small white text, both below floor. `--occ-pink-on-dark`
`#F55CB2` (5.48:1) is small pink text on the black ground; `--occ-pink-deep` `#C4007A`
(5.79:1) is the ground under small white text; `--occ-pink-ink` `#A6006A` (7.42:1) is body
pink on white. Same for the inks: `--occ-panel-ink` / `--occ-panel-dim` are the white-panel
set, and **`--occ-dim` must never touch a white panel** — it is 2.55:1 there.

⚠️ **White is for DATA surfaces, not photo cards.** In `roofs` and `feature` a tile is a
photograph and its ink sits over a scrim, so those keep a dark card; the compare rows, the
colour grid, the proof figures and the wind note are the white ones. `[data-nophoto]` tiles
are white because there is no photo to sit on.

⚠️ **The Pink Panther is not used — but NOT for the reason 615–623 claimed.** Those builds
said Cardinal lacks the licence. **That was wrong**: Owens Corning's guidelines are written
*for contractors* and extend the character to them under an approval process. The real
reason it is absent is that **nothing has been submitted for approval**. See
`OC_BRAND_RULES.md`, which also records that the OC logo must **never be reversed to white**
— red on our black ground is explicitly approved, and a white variant was nearly requested
on the strength of the same wrong assumption.

⚠️ **Any OC or Pink Panther mark needs Owens Corning's approval before launch** —
LMARoofing@owenscorning.com, plus 8 business days at MGM for the character. **That gate is
Theo's to pass; a session can build and stage, never ship on the assumption of approval.**

**Run `scripts/audit_contrast.js` after any colour work here.** It measures every text node
against its real computed background in Chromium and found **25** violations at 623 where
eyes had found two. Its blind spot: it reads `backgroundColor`, so text over a
background-image is measured against the colour beneath the photo.

Blackout was the original design, like `#cr-show` — a client-facing Vision surface, deliberately outside both app themes.
**Every `--occ-*` reference carries a literal fallback**, so the 448–449 stripped-token class cannot
reach it. Registered in `hideAllViews()`, `OVERLAY_IDS` and `PANES`; **display-shown**, so
`display:none` is the close lever. Adds **zero** global scroll-lock writers.

### Not built

**The colour sheet.** Deferred from 615 deliberately. It is a document in the existing
`api/share.js` + `ccDeliver()` pipeline — **no PDF generator**, the `@page{size:Letter}` print path
already exists. Theo, settled: *"No pricing on sheets it's not a quote."* **No money fields at all**,
not blank ones, and it stays outside the estimate/contract document family.

---

## 624–627 — weight, the front door, the header, and the tray (8 Aug 2026)

*Appended 8 Aug 2026 at build 627. Four builds, three of them small; 627 is a feature.*

### 624 — the Showcase asks for the display rendition

`cr-show-script`. The slider and thumbnails were requesting the **FULL** rendition
(`{3840, q0.92}`) to paint a card that **caps at 612 CSS px on every device**. Four call sites moved
`src(` → **`srcD(`** (`{1400, q0.82}`): a twelve-pair Showcase went **8,346 kB → 1,455 kB**.

**No quality trade** — 1400px still covers 612 CSS px at 2× with room over. **`openLens()`
deliberately keeps `src()`**: the pinch-to-full-resolution view reads `data-path` and resolves the
FULL rendition itself, so the one surface that genuinely wants 3840px still gets it.

⚠️ `harness_showcase.js`'s assertion *"the slider uses the FULL image"* encoded **577's** intent,
which 624 reverses on purpose. The test was updated, with 577's reasoning kept in a comment. **When
a gate goes red, first ask whether the test or the app is wrong** — here it was the test.

### 625 — the showroom stops wearing the CRM

`isVisionHost()` (already on `window.CardinalLanding`, extended rather than duplicated) now also
gates **`showMain()`**: on `showroom.*` — or `?vision=1` for testing — the CRM chrome does not render
at all. The header, Add project, the nav wrap, and the backup/audit nav items are all skipped.

Theo's report: *"whenever I log into showroom or the other one, it takes me to the crm homepage."*
Offered three options; he chose **"Option 1 but remember option 3."** Option 3 — a genuinely separate
`showroom.html` — is recorded in `OPEN_ITEMS.md` **with the two triggers that would justify it**.
`harness_vision.js` is 23 assertions, each run twice (with and without `?vision=1`), against the
*shipped* `showMain()` text.

### 626 — the shingle name fits

`#cr-occ .occ-title b` gained `word-break:keep-all` and `font-size:clamp(19px, 2.1vw, 26px)`.

**The lesson is worth more than the fix.** Theo's iPad photo showed the Duration FLEX title stacked
across six lines with the ® marks stranded. Two builds guessed at iOS font-boosting and a third was
about to. **Every prior render had been at 1194px — the one width where the name happens to fit.**
Pointing a harness at **820px** reproduced it instantly in plain Chromium. It was **width-only,
never iOS-only**.

`harness_occhead.js` — 42 assertions, 5 widths × 3 styles — now asserts *no break inside a word at
every width* and *one line at ≥820px*. It deliberately does **not** demand one line at 390px, where
wrapping at a space is ordinary. An earlier draft did, failed six times, and **the test was wrong.**

### 627 — tick photos in Studio, build the pair in the Showcase

**Theo:** *"Any way you could make checkboxes on these photos so they can be transferred to another
section to where I could pick which photos I use for before and afters and bad vs good installs?"*

**The prime doctrine again: the UI he described already existed.** The Showcase pair-builder already
tracked `chosen{}` (which photos are ticked) and `roles{}` (which is before, which is after) — it had
simply never been pointed at the archive. So 627 adds a **tray** and a **source**, and reuses the
picker, the role assignment and the whole create path untouched.

| Half | Where | What |
|---|---|---|
| Studio | `studio.html` | a `.stu-tick` button on every archive card. `ev.stopPropagation()`, so ticking never opens the lightbox. Archive rows only — the Private side is not curation material. Optimistic write that **reverts on failure**, because a tick that looks saved and is not is worse than one that visibly refuses |
| Showcase | `cr-show-script` | the tray enters as a **pseudo-project**, `TRAY_ID = '__studio_tray__'`, unshifted onto the job list only when it has something in it. `loadJobPhotos()` branches to `loadTrayPhotos()` before the project lookup |

`promoteToPair`, `drawJobPicker` and `takeJobPhotos` are each **still defined exactly once** —
asserted, because a second picker was the obvious move and the wrong one.

**Storage:** `studio_tray.sql`, applied before the HTML change. `storage_path` is the primary key, so
a double tick upserts instead of duplicating. Admin-only RLS matching `studio_photos`.

⚠️ **The GPS fence runs straight through this.** `studio_photos` carries `lat`/`lon` — all 60,503
rows NULL today — and the tray is the **first path from the archive toward a client-facing screen**.
`studio_tray` has **no coordinate columns**, and `toggleTray()` **names its six fields explicitly
rather than spreading the row**. Asserted at the schema, at both ends of the code, and by
`harness_tray.js`. **Do not "complete" the row.**

**Quality guard:** the archive averages 1138×1033 and only ~40% clears 1400px, while the compare card
wants 1224 device pixels at 2×. Tray rows carry `_small` so a soft photo is marked **before** it
lands in front of a customer.

**Known, and recorded in `OPEN_ITEMS.md` rather than fixed:** nothing removes a photo from the tray
once its pair is built, and the tray reads `.limit(300)` with no paging.

---

## 628 — two keep buckets, and the Hall of Fame finally gets a picker (8 Aug 2026)

**Theo:** *"1 is the bin for trashing or selecting? Is there a bin for keep for before and after a
bin for damage vs how we do it and a bin for junk?"*

**Three destinations existed; only two were reachable.** The answer to the first half: the Bin is
**trashing** — `setArchived(address, on)` matches `.eq('project_address', address)`, so it archives a
whole SITE, reversibly, with no confirm. It is for pruning, not picking.

| Bucket | Table | Before 628 |
|---|---|---|
| junk | `studio_photos.archived_at` | ✅ the Bin |
| before & after | `showcase_pairs` | ✅ via the tray |
| theirs vs ours | `workmanship_pairs` (built at 576) | ❌ **upload-only — could not see the tray at all** |

### What changed

- **The tick cycles** — off → Showcase (green rounded square) → Hall of Fame (amber circle) → off.
  Theo picked this shape from rendered options over two separate boxes and sort-it-later.
- **`studio_tray.bucket`** — one idempotent ALTER, NOT NULL default `'showcase'`, constrained to
  the two values. `storage_path` stays the primary key, so a photo lives in **one bucket at a time**
  and re-ticking MOVES it.
- **Two pseudo-projects** in the picker instead of one, each offered only to the shape that can
  consume it, so a Hall of Fame pick cannot become a Showcase pair by accident.
- **The Hall of Fame gained "From a job"**, and its upload button now says *Upload photos* — the
  same rename 598 made on the Showcase, for the same reason.

### The doctrine held again: the picker was reused, not rebuilt

`jobPick` was already slot-driven — `slots:['before','after']` is just an array every consumer walks.
The second shape is that array (`['bad','good']`) plus a completion guard that reads
`jobPick.slots` instead of naming before/after. **`promoteToPair`, `drawJobPicker`, `takeJobPhotos`,
`openJobPicker`, `openWorkForm`, `savePair`, `saveWork`, `defSlot` and `loadTrayPhotos` are each
still defined exactly once** — asserted. `defSlot()` labels the new slots **"Theirs" / "Ours"**,
because `bad`/`good` are column names and the wrong words to show mid-pick.

### ⚠ Two traps closed in the same build

**`openWorkForm()` had no `pending = null`.** Harmless while `saveWork` ignored `pending` — but the
moment it started preferring carried files, the next hand-made comparison would have silently
uploaded the *previous* pick's photographs. Exactly what the 591 comment on `openForm` warns about.
Both forms now clear unconditionally.

**A Hall of Fame comparison never prefills an address.** The bad side is somebody else's roof;
naming it is not Cardinal's business.

### The fence is unchanged

`studio_tray` still declares **no coordinate columns**, `toggleTray()` still names its fields rather
than spreading the archive row, and both tray reads filter by a bucket derived from the picker's own
mode so the two cannot disagree. `harness_tray.js` is **48 assertions**, negative-controlled — 24 of
them fail against 627.

### 629 — a third bin, and a trade on every photo

Theo, an hour later: **"Extra bins"** → *"Colors but also would be nice to have by trades as well"* →
on the control, **"Arm a bin, then tap."**

⚠️ **Those are two different kinds of thing, and the schema says so.** **Colours is a BUCKET** (a
destination, like showcase and workmanship — one per photo, `storage_path` is the primary key).
**Trade is a FACET** that cuts across all three: a before/after can be a siding job. As a fourth
bucket it would have forced a roofing before/after to choose between being a before/after and being
roofing. Its six values are the app's **existing** `TRADES`, the same list `workmanship_pairs.trade`
and `crews_trade_ck` already carry — one vocabulary, three tables.

**The 628 cycle is gone.** Right for two bins, wrong for three: undoing a mis-tap cost one tap per
remaining bin. The chip is now a plain in/out toggle against whatever bin is **armed** in a row above
the grid — one tap either way, however many bins exist. `tapResult()` holds the entire meaning of a
tap in one place, including that a photo in a *different* bin **moves** on tap and keeps its trade,
and that trade mode is a **no-op** on a photo not in the tray (there is no row to write on).

Verified by executing the shipped `tapResult` through every state — 11 functional assertions,
including that **every reachable result is a valid row**, so no sequence of taps can hit a DB
constraint. `harness_tray.js` is 57 assertions, negative-controlled.

### 630 — the "Our roofs in this colour" grid, fixed in six places

Theo, from the iPad: multi-select missing · "Upload fails as well" · a duplicate with no way to
delete · open full screen and swipe · the white labels · "Scrolling also locks up".

⚠️ **Two of those were one root cause.** The `photos` bucket refuses anything over **10 MB** and
`upload()` sent **raw camera bytes** — the six photos already on Onyx Black are **5.37–8.04 MB
each**. Bigger ones were refused ("upload fails"); the survivors made the grid **~40 MB to paint**,
which is an iPad locking up while scrolling. `shrink()` and the `FULL`/`DISP` constants were
**exported from `cr-show-script` rather than copied**, uploads now write both renditions as JPEG
(fixing HEIC-on-Chrome too), and the grid asks for the display twin **with a fallback** — pre-630
photos have no twin and would otherwise vanish.

Also: `multiple` on the input with per-file progress and uuid paths (`Date.now()` collides when
several files land in one millisecond, which `multiple` would have triggered immediately) · a
delete button, admin-gated in UI and RLS, deleting the **row before** the storage object · a
lightbox with swipe, arrows and Escape, its own element rather than the Showcase's `openLens` ·
`overscroll-behavior:contain` on the view and the lightbox.

**The caption was a contrast failure, not a preference.** 623 set `--occ-card:#FFFFFF`, so the label
had been `--occ-dim` grey on white — **2.55:1**, which this file's own palette comment already
recorded. It is now `--occ-head` ground with `--occ-pink-on-dark` (**5.48:1**). ⚠️ **Not** the brand
pink `#EC008C`, which is 3.84:1 as small text and is a FILL colour under OC's rules — honouring the
request literally would have failed the floor.

`harness_ourroofs.js` — 38 assertions, negative-controlled (37 fail against 629).

~~**Known and stated:** the six already-uploaded oversized photos stay oversized until re-uploaded.~~
**CLOSED at 631** — see below.

### 631 — Optimise, for the photos that predate 630

630 shrank new uploads but could not reach the ten already there (**40.2 MB, 4.02 MB average, none
with a `-d` twin**). An **Optimise** button on the colour page now re-encodes them **in place**:
fetch the signed URL the grid already signs → the **same `shrink()`** → upload to the **same path**.

**It never writes the table.** `storage_path` is unchanged, so a failure leaves that photo exactly
as it was — a re-encode that rewrote paths could strand rows and hole the grid. Harness-asserted by
slicing the function and checking `oc_color_photos` never appears in it.

Which photos need it is **exact**: a missing `-d` twin *is* the test, and it is free because both
paths are already signed. The button appears only when the count is non-zero, names it, and hides
itself when done. Safe to run twice.

⚠️ **It fetches to a Blob first, and that is load-bearing.** `shrink()` uses
`URL.createObjectURL(file)` — a `blob:` URL, same-origin, canvas stays clean. Pointing it at the
remote `https` signed URL would **taint the canvas and make `toBlob()` throw** (the CompanyCam
picker carries the same warning).

**Theo tapping it is the gate** — the fetch → canvas → re-upload path cannot be exercised in the
build container.

---

⚠️ **The colours bin collects but has nowhere to go yet — that is 630.** `oc_color_photos.color_id`
is NOT NULL, and the choice of *which* colour belongs on the Colors page where the swatches are.
More importantly the photo must be **copied** into `oc-colors/<slug>/`, not referenced in place:
Colors is visible to all signed-in staff while `photos/studio/*` is admin-only, so a referenced
archive path renders for Theo and is broken for Curtis and Nick.

---

⚠️ **A Chromium render caught what no assertion could.** The amber state first drew a **bar** so that
shape would carry the state as well as colour. Every gate was green. The picture showed the mistake:
a bar in a checkbox is the universal *indeterminate / excluded* mark, so green → amber read as
**un-picking** the photo. The tick now means PICKED in both and the **chip shape** carries the pile.
Theo's eyes remain the gate on anything visual.


---

## 632 — the Archive button was never wired, and binning several sites (8 Aug 2026)

**Theo: *"The archive site button does not work."*** It genuinely did nothing, from
**614 until 632** — `archived_at` was NULL on all 60,503 rows.

⚠️ **Two theories were tested and both were WRONG — do not re-chase them.** The rail
address matches `project_address` exactly, and RLS is fine (one `FOR ALL` policy with
`is_cardinal_admin()`; he SELECTs 60,503 rows through it).

**The cause:** `setupMode()` returned inside its `isShowroomHost()` branch **before any
`addEventListener`**. On a `showroom.` host, three controls were drawn and dead —
**Archive site, Restore site, and the lens switcher**. It was invisible because the
button still renders (`paintSiteActions()` reads state, not listeners), site selection is
wired elsewhere (`renderRail()`), and the default lens is already `'site'`.

625's intent is kept — the mode is still forced, the toggle still hidden. Only the early
return went, and it protected nothing: Studio is admin-gated by its own sign-in *and* by
RLS on every host.

**A second, independent defect:** `setArchived()` checked only `res.error`, and a
PostgREST update matching **zero rows succeeds** — so a no-op looked exactly like a
success. It now `.select('id')`s and names what matched nothing.

### Bin several sites

A tick beside each street in the rail, then one **Archive N sites** button. It **reuses
`setArchived()` per address** rather than a second bulk query; `quiet` suppresses the
per-site repaint so it paints once at the end. ⚠️ The tick is a **`<span role="checkbox">`,
not a button** — the rail row is already a `<button>` and a nested one is invalid markup
that engines resolve by dropping one. Ticking `stopPropagation()`s so it does not also
select the site.

`harness_studiobin.js` — **28 assertions**, and the ones that matter **execute** the
shipped `setupMode` under both hostnames and ask the DOM whether a listener attached.
Its negative control reproduces the symptom exactly: on 631, `studio.` wires and
`showroom.` does not.

**Not built, deliberately:** per-photo junk. `archived_at` is already per-row so it needs
no migration — a **Junk** chip in the 629 arm row would do it. Ask before building.

---

## Build 633 — the colour grid loads a tile-sized picture (8 Aug 2026)

Theo: *"Page still feels heavy, white boxes then loads slow."*

### A third rendition

`cr-show-script` now declares **three**, together, so nobody adds a fourth elsewhere:

| | size | for |
|---|---|---|
| `FULL` | 3840px q0.92 | the lightbox, and the Showcase's pinch |
| `DISP` | 1400px q0.82 | the Showcase compare card (612 CSS px) |
| **`THUMB`** | **640px q0.80** | **the Colors grid tile** |

The tile is **269.5 CSS px** — measured in Chromium at his 1194px iPad width, where
the grid resolves to four columns — and it was being handed `DISP`, 4.8× the pixels it
can show at a measured 663 kB average. 640 rather than 800 is a trade stated in the
code: 2.4 device px per CSS px on the iPad, ~1.8 on a phone, full resolution still one
tap away.

**`thumbOf()` and `dispOf()` both delegate to one `sfx(path, tag)`**, so they cannot
drift into different rules for the no-extension case.

⚠️ **The fallback order is the feature.** Three eras of photograph share this grid —
pre-630 (original only), 630–632 (original + `-d`), 633+ (original + `-t`) — so the
grid signs all three paths in one round trip and takes `-t → -d → original`. Remove
the fallback and every existing photograph vanishes.

New uploads write **full + thumb**. `DISP` is deliberately no longer written here.

### Optimise now does the work the page pays for

It targets photos with **no thumbnail** (was: no display twin), re-encodes **from the
display copy** where one exists (663 kB fetched instead of 3.5 MB), and writes **only
the thumbnail — the original is never touched**, so a failed run costs nothing. The
toast reports **what the page will load next time**.

⚠️ 631 re-encoded the original to 3840px, which a drone photo already is — that is
where *"39.9 down to 29mb"* came from.

### The white boxes

623 set `--occ-card:#FFFFFF` and the `<figure>` shows through until the image paints,
so a lazy load flashed **white on a near-black page**. `#cr-occ .occ-ours img` now
carries `background:var(--occ-head,#231F20)`. Confirmed in Chromium: 632 computes
`rgba(0,0,0,0)` over a white figure, 633 computes `rgb(35,31,32)`.

### Two hardenings

- **`shrinkOne(file, name)`** is the single place that checks the image toolchain;
  `window.CardinalShowcase` appears **exactly once** in the module, asserted.
- **`signMany()` keys by the path the API answered for**, not by array position. It
  had keyed positionally since 630; 633 asks for a third path absent on every photo on
  first run, and a compacted response would have handed each photo its neighbour's
  picture.

`harness_ourroofs.js` — **58 assertions**, green on 633, **27 red on 632**.

---

## Build 634 — Community Partners stopped crashing, and errors left the job thread (8 Aug 2026)

Two defects, both visible in one screenshot of job 1002.

### The masked-row crash (`cr-cpartners-script`)

`renderDirectory()` renders Edit/Archive behind `p.__masked ? '' : …` and wired them
unconditionally. `maskIfConfidential()` masks a `confidential` partner for anyone outside
`ADMIN_EMAILS` / `PROD_EMAILS` — so **the sales reps were exactly the people who crashed**,
and with 2 of 10 live partners confidential it fired every time.

⚠️ **The throw was inside a `forEach`**, so the masked row **and every row after it** lost
Edit and Archive while the list still looked normal. `openDirectory` is `async`, hence
`[unhandledrejection]`.

Fixed by copying `renderProspects()` ten lines above — `var b = …; if(b) b.onclick = …`.
Markup unchanged.

⚠️ **The properties `renderDirectory` is deliberately NOT guarded.** Its buttons are
unconditional, so a guard would only turn a future regression into a silently dead button
(**class 16**) instead of a loud crash. Both halves asserted.

### `THREAD_SKIP` (`cr-cc-script`)

`capture()` stamps client errors with whatever project was open, and the Community thread
read `audit_events` with no type filter, rendering `e.detail` as the entry **title**.

```js
var THREAD_SKIP = { client_error:1 };   /* shaped like IC_SKIP / PIPE_SKIP */
```

Applied **at load**, not at render: `events.length` feeds `key()`, so a late filter would
let an incoming error repaint the page. **The project stamp stays and nothing is deleted** —
the Team audit log reads the same table and should keep showing every error. No SQL.

`harness_partners.js` — **23 assertions**; the ones that matter **execute** the shipped
mask/render pair as both an admin and a rep. Negative control on 633: admin passes, **rep
throws** — the reported symptom, reproduced. It also asserts the confidential name stays
out of the DOM, so a "fix" that just rendered the buttons cannot pass.

---

## Build 635 — a confidential partner stays confidential on the prospects list (8 Aug 2026)

⚠️ **Correction to the 634 note:** `prospects()` **always masked** — the list was never
the leak. A confidential prospect has always rendered as "Confidential Partner" with no
contact details.

**The leak was the Edit button.** `renderProspects` rendered it unconditionally and its
handler calls `getRaw()`, the deliberately unmasked lookup. One tap opened the real name,
contact, email, phone, address and notes.

Three parts:

1. **The button is hidden on a masked prospect** — `renderDirectory`'s ternary, copied.
   The `if(b)` guard that handles the absence is **build 634's fix**, used the next build.
2. **The CONFIDENTIAL chip**, same markup as the directory, so the missing button is
   explained rather than mysterious — a silently absent control reads as broken.
3. **`openEditor` refuses to unmask for a non-privileged caller**, and says why. This is
   the fence; 1 and 2 are the UI. `getRaw()` is called on every id `openEditor` receives,
   so without it the mask is only as strong as its callers.

⚠️ **Part 3 is deliberately not the same call as 634's "don't guard the properties
directory".** That rule is about controls, where a guard hides a regression behind a dead
button. This is a confidentiality boundary — and `pickPartner()` already leaked this way
once. Admins are untouched.

`harness_partners.js` — **42 assertions** (was 23). The new section **takes the tap**:
renders the real `renderProspects`, clicks Edit on the confidential row, and reads what
`openEditor` got. Negative control on 634 prints the leaked record. It also asserts the
admin still gets the real row, so breaking editing cannot pass.

---

## Build 636 — one location card on a client profile (8 Aug 2026)

There were **two** maps on every profile, on different stacks: a Google static block
injected by `maybeInsertProfileMap()` into `#projectView`, and the Location card's
**Leaflet** map geocoded through **Nominatim** with Esri satellite tiles — the one that
said *"Could not pin this address."*

The Location card now paints the **Google static map** itself (`dbPaintMap` →
`CardinalMaps.staticMapUrl`), and the floating block is gone. No map library, no tile
server, no geocode round trip. Map/Satellite still switch, via one exported setter
(`window.dbSetMapType`) because the tab handler lives in a separate script block.

⚠️ **Why the card was not simply deleted** — it carries the **only** rendered address
text and the **only** `#acxEdit2` pencil (`#acxEdit1` is never rendered), and
**Community has no Google card**: `adoptLocation()` *moves* this `.acxsec` into
`#cr-cc-loc`. Community therefore gets a working map here for the first time.

⚠️ `qiLoadLeaflet()` survives — a second Leaflet map elsewhere still uses it, with its
own forward and reverse Nominatim lookups. Only this screen stopped.

`harness_location.js` — **24 assertions**; the executed half runs the shipped painter,
reads the DOM, switches the tab and reads again, and covers the no-key case. Negative
control on 635: 16 red.

---

## Increase tracking — the claim bridge (646)

**Where:** `bridgeSolToClaim()`, `paintSolLift()`, `localToday()` in the main block,
beside `applySolExtraction()`; `adjuster.company` in `api/sol.js`; an Adjuster Company
input in the claims module's edit modal.

Reading a Scope of Loss now writes the **claim record**, not just the checklist — which
is what makes every increase figure in the app light up. Before 646 the whole stack
existed and computed NULL because **nothing had ever written `first_scope_rcv`**:
`claim_money` (view) → `lift_pct` / `recovered`, `supplement_stats()` (RPC) →
`avg_increase_pct`, `renderLift()` on the claim, the per-carrier league table, and the
"Avg supplement" tile were all built and all gated on `first_scope_rcv > 0`.

**The model, which is Theo's:** claim number, carrier and adjuster do not change across
supplements; the dollar amount does.

| | set when | overwritten? |
|---|---|---|
| `first_scope_rcv/_acv/_depreciation/_at` | first scope carrying a dollar figure | **never — write-once** |
| `approved_rcv/_acv/_depreciation` | every scope | yes, each time |

So the first scope reads `+0.0%`, and each approved supplement moves the top figure
while the baseline holds. ⚠️ **Make `first_scope_*` writable and every percentage in the
app silently becomes 0, with no error.**

⚠️ **The claim is found by `project_id`, never by `projects.insurance_claim_id`** — that
link is NULL on rows predating `insurance_claim_backfill.sql`, so keying on it inserts a
second claim and strands the payments, supplements and iTels on the empty one.

The bridge writes only the fields the user **ticked** in the review modal — it does not
re-interpret the extraction. It creates the claim when there isn't one (identity from the
project, not the document). It regex-guards `date_of_loss` before a DATE column. It
**surfaces** its own failure rather than swallowing it, because "profile saved, claim
didn't" is exactly the state that then reads $0.

**The % on the job card** is `paintSolLift()`, on the Scope of Loss card. Async, and
deliberately not by making `renderSolCard` async; it carries a stale-paint guard because
the user can change client mid-request. Reads `claim_money`, which is
`security_invoker=on` — a rep sees a lift only for a claim they could already open. Three
states, each pinning **both** colours so it is theme-independent (8.61 / 11.06 / 8.10:1).

**`adjuster_company`** has been rendered by `paneClient()` since the claims module
shipped and had **no input and no extractor** — it could only read "Not set". Both added.

**Gates:** `harness646.mjs` (45 assertions, shipped functions extracted by
brace-matching, negative-controlled on 645) and `render_sollift.js` (Chromium — `#solLift`
is a grandchild of `#tab-overview`, whose `:not()` list has claimed five cards; the same
page proves `#insCard` stays hidden).

---

## Read the scope already on file (647)

**Where:** `sendScopeToReader()` / `readScopeOfLoss()` / `readFiledScope()` in the main
block; the `#solReadBtn` row in `renderSolCard()`.

A Scope of Loss can reach the extractor **two ways** now: picked fresh from the file
dialog, or read out of the document slot it was filed into earlier. Both end in
`sendScopeToReader()` — one core, two doors — and therefore both run through 646's
bridge and set `first_scope_rcv`. Theo: *"Make it to where the first scope uploaded is
the baseline and build from that."*

The slot stores `{file:1,name,mime,size,data:<dataURL>}` in `inspection_reports.html`,
the same shape a job file uses. `readFiledScope()` unwraps the base64 out of the data
URL and posts it. A row that is a real report rather than a stored file is refused
without posting; a failed extraction alerts and opens no modal.

⚠️ **There are FIVE independent `/api/sol` callers in this file** — `sendScopeToReader`
(main), `handleSolUpload` (`cr-claims-fx-script`), `extractFromUrl` (`cr-suf-script`),
`readScope` (`cr-sol-script`), `read` (`cr-ci-script`). 647 stopped the Scope of Loss
card from being a sixth; it did **not** unify the other four. Do not add a sixth.

**Also 647:** `insDocsProject()` — the insurance documents card's writers read the same
`insDocsCtx` its renderer got at 645. Before this, uploading from the claim screen's
Documents tab threw *"No client selected"*, because 645 moved the card somewhere
`currentProject` is null and only fixed the read path.

**And:** `#landingView` takes its ground from `data-mode` (the landing theme) instead of
`var(--bg)` (the app theme). See `BUG_CLASSES.md` class 17 — the two disagreeing put
cream text on a near-white ground at 1.24:1. `body{background:var(--bg)}` is untouched.

**Gates:** `harness647.js` — 21 assertions, the four-way theme matrix in Chromium plus
the shipped reader functions against the real stored payload; negative-controlled on 646
(5 red, including the 1.24:1).

---

## One transport for /api/sol (648)

**Where:** `solRead(payload)` in the main block, exported as
`window.CardinalSolUpload.read`.

Five screens can read a Scope of Loss and each had its own copy of the wire code.
They now share one. **What differs between them is real and was deliberately kept:**

| caller | payload | UI | success |
|---|---|---|---|
| `sendScopeToReader` (main) | `{file,mime}` | alert + button | `openSolReviewModal` |
| `handleSolUpload` (`cr-claims-fx-script`) | `{file,mime}` | rich button | `populateFromSol` |
| `extractFromUrl` (`cr-suf-script`) | `{url}` | none | returns |
| `readScope` (`cr-sol-script`) | `{file,mime}` | `shell()` panel | `review()` |
| `read` (`cr-ci-script`) | `{mode:'client', file\|url}` | `shell()` panel | `review()` |

`solRead()` sends whatever payload it is handed and does not inspect it — three
shapes over one wire. It uses **`window.aiHeaders()`**, the helper that already
existed for signing model-backed `/api` calls (15 other sites), rather than a
second token mechanism.

It throws an `Error` carrying **`.status`**, so a caller can branch without
re-reading the message — `cr-sol-script` uses that to keep its own 413 sentence
("photograph the pages instead"), which only makes sense on that screen.

⚠️ **`window.CardinalSolUpload` is merged, never plainly assigned.** It was a
plain `=` at 44673, *after* three of its callers, so anything added earlier was
discarded silently. Adding to it from an earlier block only works because that
line is now `Object.assign`.

⚠️ **Six hand-rolled `session.access_token` blocks remain** elsewhere in the file
(11 before this build, five of them the SOL readers). They belong to other
features; converting them is a separate build.

**Gates:** `harness648.js` — 33 assertions against the shipped functions, with
`readScope`/`read` wrapped in a closure that redeclares their module vars so the
real code runs; every payload shape asserted separately; negative-controlled on 647.

---

## One thread list — `commsMessages()` (649)

**Where:** main block, beside `commsCount()`.

The Communications thread is `checklist.comments` **plus the legacy
`projects.notes` column** promoted to a pinned first message. That promotion used
to be copied privately inside `renderChat()` and inside `renderLjPane()`, and
`commsCount()` — which paints the job-menu tile — did not know about it at all.
So a client whose only note lived in the old box showed the note on screen and
**"Communication 0"** on the tile. **Eight clients were affected**, including Maker
Space's 1,810-character structural-concern note.

All three now read `commsMessages(pr)`. ⚠️ `legacy:true` appears **exactly once**
in the file and there is a gate asserting it — that assertion is what found the
third copy. Do not re-inline the promotion into a renderer.

⚠️ **`readFiledScope()` must use `db.get(id)`, never `cacheRows`.** `db.list()`
names its columns and deliberately omits `html`, so no row in that cache carries
a stored file — a scope is 6.4 MB of base64. Reading the cache is what made
"Read the scope already on file" claim an intact document was empty (647→649).
`harness649.js` lifts `db.list()`'s real column list from the artifact and
asserts `html` is absent from it, so the fixture cannot drift from production.

---

## Money In & Commissions (650)

**What:** cash-collection commission tracking, replacing memory. One row in
`collections` per check received (deposit / final / supplemental / PWI /
other); a DB trigger auto-creates the 10% commission row for the project's
sales rep. Theo's own jobs create no commission. Draws are loans against
future commission; net payout = owed − outstanding draws. Paid locks.

⚠️ **`collections` is the ONE door for money received — both entry points now agree.**
On the Payment Information page the "Received" section's + button (996) **and** its
heading tap (1036) both route to `payGoLogCollection()` → this tab; the legacy
`dir:'in'` add modal is unreachable from Received. Money logged the old way books no
commission and, since 721, is ignored by Balance Due whenever any collection exists
(`jobFinance`: `if(collPaid[pr.id] !== undefined) paid = collPaid[pr.id]`). "Paid" /
"Additional Job Expenses" are job costs and keep the legacy row modal. **Do not add a
second money-in writer** — `checklist.payments` `dir:'in'` is legacy-read/migrate only.

⚠️ **Job Value precedence (654 → 997 → 1011), all inside `jobFinance()`:** signed
contract wins outright → else max(manual, best estimate). "Best estimate" is 997's
tiers over the estimates TABLE (accepted/signed = tier 2 beats sent = tier 1; largest
within the tier), and since 1011 the `Estimate…`-titled doc leg respects them: at
tier 2 no doc competes at all, and a doc any estimates row points at via `doc_id`
(`estDocIds`, any status/archived) never counts as a second estimate — only true
legacy document-only estimates still feed the leg. `estTier`/`estDocIds` are globals
filled by `indexMoney()`. **Do not add another estimate-valuing scan anywhere** —
Balance Due, the AR chart, pipeline dollars and the invoice all inherit from here.
Gate: `gate_1011.mjs` (executes the shipped functions; RED ×3 on build 1036).

⚠️ **Contract deposit precedence (781 → 785 → 1012), in `fillContractMoney()` — the ONE
place a contract's money is written:** an explicit `est` row passed in (estimate→contract)
governs outright; else the deposit follows the SAME tier ladder as the price —
accepted/signed, then sent/approved, then draft as a last resort — newest within the
rung (the editor stamps `deposit_pct` 30 on every save, drafts included, so a flat
"newest with deposit info" pick let a throwaway draft set the deposit on a contract
whose accepted estimate says 0%). An explicit `deposit_amount` still outranks the
percentage; `DEPOSIT_PCT_DEFAULT` (30) applies only when no estimate answers.
Gate: `gate_1012.mjs` (executes the shipped function; RED ×2 on build 1011).

**Where it lives:**
- **SQL:** `commission_system.sql` (root, **applied 9 Aug 2026**) — extends the
  556 `commissions` table (`collection_id` unique, `rate_pct`, `paid_by`,
  `project_name` denormalised for rep visibility), adds `collections`, `draws`,
  `projects.sales_rep`, and five SECURITY DEFINER triggers. Status vocabulary
  is still `pending/approved/paid/void`; the UI shows `pending` as **Owed**.
  **Do not create a second commissions table, and do not name anything
  `payments`** (a phantom table of that name already haunts the health check).
- **The tab:** `#tab-commissions` → `#commMount`, rendered by
  `renderCommissions()` in the main block (the 556 section, rebuilt in place at
  650 under the banner `/* ══ 650: Money In & Commissions`). Inline forms, no
  modals, no scroll lock. Admin+production log collections; admin logs draws,
  changes the rep (sales-role + Theo only, from `teamEmails()`/`tmRoleOf()`),
  and has a collapsed manual-entry form. Reps read their own rows (RLS).
- **The screen:** `<style id="cr-pay-styles">` + `<script id="cr-pay-script">`
  (last blocks in the file), `#payView` (display-shown, registered in
  `hideAllViews()` + `navRestore('pay')`), `window.CardinalPay`
  (`open`/`reload`/`close`). Menu: 💵 Commissions, after Crews. Admins: owed by
  rep, Pay net / Pay full (pay net marks draws repaid — amounts never mutated),
  Mark All Paid, week's payouts, paid history, CSV via `window.CardinalCsv`.
  Reps: the same screen renders **My Earnings**. Production: a worded refusal.
- **Gate:** `scripts/harness_pay.js` (53 assertions, executes the shipped code
  per role; run with `TZ=America/New_York` — the date-only-string trap is only
  visible in a negative-offset zone).

**Invariants:** the rep select is fed from the live roster — NEVER a typed
email (a typo'd `rep_email` orphans the row against nobody). Commission
amounts are never mutated after creation; deductions are repaid-draw rows.
`sales_rep` locks after the first collection (DB trigger; admin override).
Totals are summed from the rendered rows, never a second query (556's rule).

**Cross-rep visibility — proven live, not just read off the RLS text (9 Aug
2026).** Two fake jobs (one Nick's, one Joey's) were created with real
collections/commissions/draws, then queried under an actual authenticated
session per rep (real JWT claim, `authenticated` role — RLS fully engaged,
not the service-role bypass): each rep saw only their own rows across all
three tables; Theo saw both. All test rows deleted afterward. `commissions`
and `draws` enforce this with `rep_email = auth.email()`; `collections` with
`projects.sales_rep = my_email()`. This is a database boundary, not a UI
one — calling the Supabase client directly bypasses nothing.

### 651 — Finance as a collection source, and Theo's weekly owed email

Two small builds from Theo answering the spec's five open questions directly
(all five are recorded, settled, in `OPEN_ITEMS.md` — do not re-ask):

- **`collections.source` gains `'finance'`**, plus a free-text
  `finance_company` column (`commission_finance_source.sql`, applied). Not
  an enum — Theo: "we use service finance right now but will explore other
  financing," so a `financing_companies` table for one row would be the
  premature abstraction this project warns against. The Log Collection form
  pre-fills "Service Finance" as an editable default when Finance is picked;
  the Money In table shows "Finance — Service Finance". `commSourceLabel()`
  also fixed a pre-existing gap where Source rendered its raw enum value
  (`insurance`) instead of a label (`Insurance`) — Type already did this,
  Source hadn't.
- **`api/commissions-digest.js`** (new, mirrors `api/digest.js`'s Resend
  pattern exactly) emails Theo and Joan every Friday 11:00 UTC: what each
  rep is owed minus outstanding draws. "Owed" is `pending`/`approved`,
  never `paid`/`void` — the exact rule `groupOwed()` in `cr-pay-script`
  uses, exported from the API file too so the harness executes the real
  grouping logic, not a re-implementation. Sends nothing when nothing is
  owed (matches `/api/digest`'s own convention — no weekly "all clear"
  noise). Cron in `vercel.json`, alongside the existing daily one.
- **Gate:** `harness_pay.js` extended (58 assertions total) for the finance
  form/display; new `harness_commissions_digest.mjs` (24 assertions) mocks
  `fetch` entirely and executes the shipped `groupOwed()` + `handler()` —
  no live email is ever sent by the harness. Both negative-controlled
  against 650.

### 652 — the job menu learns Contracts, and the Approvals queue stops losing signatures

- **Contracts tile** on the Keeper job menu (fills the Punch Outs row;
  `data-jm="contracts"` rides the router's else-branch to `showTab`, the 607
  mechanism). The tab itself is unchanged.
- **`renderApprovals()` filter widened**: was Lead/Prospect-only, which
  permanently hid a signed estimate on any job whose stage had been advanced
  by hand first (the Joeseph case). Now any live stage qualifies; exclusions
  are Lost/Closed, `wf_approved`, `manual_value`, and — new — a job already
  carrying a contract document (`isContractTitle`). `approveAndContract()`
  is stage-safe (never writes stage) and prices from `estBest` (the
  estimates table), so a NULL doc total cannot zero the prefill.
- **Gate:** `scripts/harness_approvals.js` (15 assertions, executes the
  shipped function; negative-controlled on 651 — 5 red).
- Still true, unchanged, by design: **signed contracts set the Job Value**;
  signed estimates never do.

### 653 — five fixes picked straight off the CR Audit's finding list

Theo picked all five from the report's fix menu. Each patch is the exact
finding it closes; `docs/CR_AUDIT_2026-08.md` has the full evidence trail.

- **CR-AUD-001, Convert-to-Contract 404.** The functional `fetch` called
  `/api/estimate_to_contract` (underscore); the file on disk is
  `api/estimate-to-contract.js` (hyphen) — a rename where the caller never
  followed. One-line fix in `convertToContract()`, plus the setup-comment
  and the api file's own header, which both still said the old name.
- **CR-AUD-002, the Send toast that sends nothing.** `showOutput()`'s Send
  button used to flip `status:'sent'` and toast success with no mailer
  behind it. Now: resolves a recipient (the linked project's email,
  editable via prompt), builds a standalone HTML document from what's on
  screen (its own inlined module styles — the attachment opens outside the
  app's page context) and hands it to `/api/senddoc`, the same mailer every
  other document-send in this app already uses. The row is marked `sent`
  only after the send succeeds; a failed send re-enables the button and
  toasts the real error instead of a false success.
  **A second, load-bearing bug surfaced only by executing this for real in
  jsdom** (not caught reading the code, not caught by `check_build.py`):
  the pre-existing "Loading…" placeholder replaced `.cr-doc`'s *entire*
  innerHTML — which is also where `data-facts`/`data-items`/`data-totals`/
  `data-deposit`/`data-terms`/`data-ai-note`/`data-scope` live. Opening any
  saved estimate the normal way (`openOne(id)`, no `prefetched`) destroyed
  those nodes and then crashed on a null `.innerHTML` before the function
  ever reached the Send button's wiring — reproduces identically on 652,
  so it predates this build and would have made the new Send handler
  unreachable if left alone. Fixed by re-mounting the template after the
  fetch resolves, before the fields that depend on its structure run.
  Also: `showOutput()`'s select was widened to carry `project_id` — it
  lives on the row, not inside the `estimate` JSON blob, and was being
  silently dropped, which is why Send never had anywhere to default a "to"
  address from.
- **CR-AUD B1, the invite endpoint with no caller.** `api/invite.js`
  already created a real sign-in (not just a directory row) and has sat
  unused. Added as a second, explicit "📧 Invite (creates login)" button
  beside the existing "Add teammate" on the Team page — deliberately not a
  replacement, since a directory-only entry (someone whose login exists
  another way) is still a real case. Admin-gated in the handler itself. A
  random password is generated client-side and shown once to the admin to
  relay by text or call — nothing is emailed automatically, matching how
  this app already hands off draws.
- **CR-AUD-008, the 12 MB photo tap.** `renderGallery()`'s `<img>` now
  carries `loading="lazy"`. Separately, a new admin-only "📸 Migrate Legacy
  Photos" tool (`window.CardinalMediaMigrate`) moves the handful of
  remaining base64 `project_photos.data` and `projects.cover_image` rows
  into storage, one row at a time, never touching a row until its own
  upload succeeds — reuses `photoDb.add()`'s own upload recipe (fetch
  dataURL → blob → `sb.storage.from('photos').upload()` →
  `getPublicUrl()`) under the signed-in admin's own session, so it needs no
  service-role key and no server code.
- **CR-AUD-006/014, the invisible $28,727 claim.** Two causes, both fixed:
  `RAIL` (the insurance rail's bucket list, `cr-cth-script`) had no
  `'OnHold'` entry, so `compute()`'s `byKey[key]` lookup silently dropped
  any OnHold job from the bucket counts — its money still fed the summary
  tiles (a different code path), just not this bucket, which is what made
  it read as *missing* rather than *wrong*. Fixed by adding the RAIL row.
  Root cause upstream: the specific claim's project had `checklist: NULL`,
  so `projClaimType()` returned `'unknown'` and `insuranceProjects()`
  filtered the whole job out before RAIL was ever consulted — repaired
  live for the one affected record (Maker Space Solutions LLC / Devon,
  `bc024ad1…`) and closed at the source: `linkClaimToProject()` now sets
  `checklist.lead.claim_type = 'insurance'` on link if the lead doesn't
  already carry one (merge, not overwrite — `patchProjectCk()` is a
  shallow top-level replace, so the full `lead` object is read, mutated,
  and passed back whole).
- **CR-AUD B2/B4, two buried tools exposed.** `CardinalWalk` (the admin
  smoke-test runner, `cr-walk-script`, previously console-only) and a new
  read-only **iTel Lab Results** view (`window.CardinalItelLab`,
  admin-gated) both joined the banner `ROUTES` map beside `selfcheck`, per
  the audit's own suggested wire-up. The 28 real `itel_lab_reports` rows
  (none linked to a claim yet — the per-claim iTel card reads a different,
  empty table) are now visible instead of unread; the view says plainly
  that they're "not yet linked to a claim" rather than pretending a
  linkage exists. `cr-itellab` is registered in `hideAllViews()` (it is
  class-shown; unregistered would trap navigation).
- **Gate:** `scripts/harness_653.js` — P2, P3 and P5 execute the shipped
  code for real in jsdom (the estimate Send handler driven through
  `window.CardinalEstimates.openOne()` and a real click dispatch; the
  invite handler brace-matched and run directly; `compute()` run via
  `window.CardinalTruthHome.compute()` with a fixture OnHold claim); P1/P4/
  P6 are structural plus a real render of the new iTel view. 45/45.
  Negative control on 652: red on P1 (old endpoint name) and crashes
  identically on the pre-existing `.cr-doc` bug in P2 — confirming that
  bug predates this build rather than being introduced by it.
  `harness_approvals.js` re-run clean (15/15, no regressions). `harness_
  pay.js` re-run 57/58 — the one red is a TZ-dependent self-check inside
  the harness itself (this container's system TZ is UTC, not a
  negative-offset zone the control assumes), not a code regression; the
  actual `commDate()` assertion it sits beside passed.

### 654 — money tells one story (CR-AUD-003/004/013)

**`jobFinance()` is now THE value function; `projectValue()` is a view onto
it** (`return jobFinance(pr).value`). One precedence everywhere: signed
contract (docs total or contracts-table total, whichever is higher — never
both) + manual extras; else max(manual value, best SENT estimate across
the estimates table and estimate docs). The return carries
`source: 'contract'|'manual'|'estimate'|'none'` — the profile money strip
(`#jobValueSrc`) and the LJ pane label estimate-sourced numbers "from
estimate, no contract yet". **Settled and asserted:** a signed contract
wins outright over any estimate (Theo's recorded order, kept); the invoice
path (`createInvoiceFor` + the worksheet button) refuses
`source === 'estimate'` — invoices still require contract money.
`rptIsSigned` deliberately stays a stage proxy (zero signed contracts live;
real-signature keying would zero every report — revisit when contracts
flow). AR aging sums `jobFinance(p).balance` and drops fully-paid jobs.
The Estimates tile counts docs + sent table rows deduped on `doc_id`
(`estRows` store beside `estBest`, filled by `indexMoney()`;
`moneyDb.estimates()` fetches `doc_id`); the estimates tab names
table-only rows instead of looking empty. Gate: `harness_654.js` (31
assertions, money core executed over fixtures; negative-controlled on 653
— 20 red, reproduces the old $0-profile bug live).

### 655 — insurance repair + write safety (CR-AUD-007/009/010/011/012/014/015)

**`insurance_claims` now really has `coverage_type` (text) and `ord_law`
(boolean)** — `insurance_claims_coverage_cols.sql`, applied + backfilled
from checklists. `cr-iu-script`'s `unified()` overlays checklist values
over NULL table values; `shape()` preserves `ord_law === false` ("No").
The boot-path claims load selects **21 named columns** (every raw-cache
consumer inventoried: `shape()`'s 19 + `cr-sp`'s `supplement_notes` +
`cr-ic`'s `supplement_filed_at`) and waits for a session before its first
query — **widen the select if a new consumer reads a new column off
`CardinalInsurance.claim()`**. The Truth-hub rail's Tools box carries all
eight destinations (clients/sol/library/board + supplements/insresources/
adjusters/claims) — the static `data-ctnav` grid is pre-render display
only. `forProject()` keys claim-existence on `insurance_claims.project_id`
(as well as the projects-side pointer). **`INS_STAGE_LABEL` (main block)
is THE insurance stage vocabulary** — `CD_STAGE_LABEL.insurance` and
`IC_LABEL` are references to it; `cr-insstage`/`cr-ic` fall back through
`window.INS_STAGE_LABEL`; change wording in ONE place. Settled by Theo:
Closed = "Closed", Invoiced = "Awaiting Depreciation / Supplements",
OnHold = "On Hold". **`patchProjectCk()` refetches the checklist before
merging** — per-top-level-key last-write-wins now; the seven direct
checklist writers outside it are recorded follow-up. Gate:
`harness_655.js` (42 assertions, three areas executed; negative-controlled
on 654 — 33 red).

### 656 — the claim panel comes out of hiding; the tab strip stops jumping

**`#tab-overview`'s allow-list now has SIX exemptions**: `acxMount`,
`cr-pp-mount`, `solCard`, **`insCard`, `insDocsCard`, `insItelCard`**. The
last three had never been visible — each renderer sets a NORMAL inline
`display:block`, which loses to the rule's `!important`. **`#insCard` is the
only place Coverage Type and Ord. & Law render** (in `renderInsurancePanel()`,
behind the "More details" toggle), which is why they looked missing. iTel had
never rendered once since 406. **Keep this list and
`scripts/render_inscards.js` in step — the harness asserts the exact count,
and it sat RED from 641 to 656 because the fix it specified never shipped.**

**Insurance stage labels have a short twin.** `INS_STAGE_LABEL` is still the
vocabulary; `INS_STAGE_LABEL_SHORT` overrides *only* Invoiced
("Awaiting Depreciation") and both are read through
**`insStageLabel(s, short)`** — a fifth vocabulary cannot appear without going
through that function. Narrow furniture (the insurance client stage-filter
chips) passes `true`; the rail and everything else keep the full wording.
Measured in Chromium: 250px → 165px, strip back to 3 rows at 375–390px.

**The claims detail tab strip is two elements, deliberately.**
`.cr-c-tabwrap` sticks (`position:sticky; top:0`); `.cr-c-tabs.detail` inside
it scrolls (`overflow-x:auto`, `position:static`). **Do not collapse them
back into one** — an element that is both a sticky box and its own scroll
container jumps vertically when scrolled sideways, which is exactly what 656
fixed. Gate: `scripts/render_656.js` (Chromium, 17 assertions; the mount is
its own scroll container, so scroll THE MOUNT, not the window).

### 657 — one size router for the Scope of Loss card; claim fields; honest money

**`routeScopeToReader(file, btn)`** (main block) is the single size-aware door
for the Scope of Loss card. It delegates to `window.CardinalSolUpload.prepare()`
— under MAX_INLINE (3.1 MB) send bytes, over it upload to storage and read via
`extractFromUrl`. `readScopeOfLoss` and `readFiledScope` both go through it;
the latter converts its stored dataURL to a File first. **Anything over ~3.1 MB
posted inline never reaches the reader** (Vercel caps a serverless request body
near 4.5 MB) — that is why a 6.4 MB filed scope looked like a dead button.
⚠️ **There are FIVE `/api/sol` callers and a sixth is forbidden** (647 banner);
this is reuse, and `solRead` remains the one transport (648). `harness_657.js`
asserts `fetch('/api/sol'` stays at exactly one site.

**Two controls mention the Scope of Loss and only one reads it.** The
`#insDocsCard` slot FILES a copy (`uploadInsuranceDoc`); the `#solCard` READS.
Filing a `scope_of_loss` now offers the read immediately and says filing alone
does not update the claim; the slot button reads "File a copy".

**The claims screen shows and edits Coverage Type + Ord. & Law.** `ord_law` is
a **boolean** — `false` must render "No", and the modal select converts
''/yes/no to null/true/false. Writing the string refuses the whole row.

**`money(v)` beside `fmt()` in `cr-claims-script`**: `—` for null/undefined,
`$0` for a real zero. The four Financials cells use it. **Do not "simplify"
`fmt()` into it** — other callers want NULL coerced to 0.

### 658 — ordinance & law is TRI-STATE

**`ord_law` is `true` / `false` / `null` and the third state is load-bearing.**
`null` = not stated and **must never render as "No"** — that was Theo's
complaint and the reason for the build. Three writers used to manufacture
`false` from an absence (an untouched checkbox, a cancelled `confirm()`, a null
extraction applied); all three now preserve null.

- **`insOrdLawFromSelect(v)`** — the ONE `''`/`yes`/`no` → `null`/`true`/`false`
  conversion. Every control uses it (lead form, claim modal). Do not inline
  another.
- **`insOrdLawText(o)`** — the ONE formatter: "Not stated" / "No" / "Yes" /
  "Yes — <basis>, $<limit>". `cr-claims-script` carries a **correct** local twin
  (`ordLawText`) for standalone use — ⚠ its fallback must render `false` as
  "No", never as blank, or `kv()`'s placeholder turns a real No into "Not
  stated".
- **`ord_law_basis` / `ord_law_limit`** record what the document CALLED the
  coverage and its limit, because it goes by many names. `api/sol.js` lists the
  aliases (ordinance or law, law and ordinance, code upgrade, code coverage,
  code compliance, building code, Coverage D) and is told explicitly never to
  use `false` for "not mentioned".
- **A `<select>`, never a checkbox** — a checkbox cannot express "unknown", and
  that is exactly how the false answers got written. If you add an ord_law
  control anywhere, it needs three states.

### 659 — /api/sol answers in JSON, with room

**`maxOutputTokens: 8192` + `responseMimeType: 'application/json'`** on Gemini,
**`max_tokens: 4096` + `response_format: json_object`** on the OpenAI fallback.
⚠ **Keep both rungs in step** — 1036/1200 truncated a five-page scope mid-object
and the failure looked like gibberish, not like a limit.

**`/api/sol` is the ONE route that returns a `detail`** (the raw model reply on
a parse failure), so `solRead()` reads **`error || detail`** — the reverse of the
other ~19 fetch sites, deliberately. Do not "harmonise" it.

Failure modes now speak: `MAX_TOKENS` → "ran out of room, try just the scope and
totals pages"; unparseable → a sentence about the document; prose-wrapped JSON →
salvaged from the outermost `{…}` rather than refused.
Gate: `harness_659.js` — imports the real handler and drives it through every
shape; negative control covers `api/sol.js` too, not only `index.html`.

### 660 — Ordinance & Law is "BC — Building Codes" on a real scope

**On an Xactimate estimate this coverage is a CATEGORY CODE, not prose.** It
prints as `BC-Building Codes` with its own subtotal and often a dedicated
"Summary for BC-Building Codes" page. 658's prose aliases (ordinance or law,
code upgrade…) do not appear on these documents at all. If you touch the
`/api/sol` prompt, **do not drop the BC vocabulary** — it is the one that matches.

**Three amount fields, and they mean different things:**
- `ord_law_rcv` — the category's Item/RCV total: the carrier's full valuation of
  the code work.
- `ord_law_acv` — the same category's ACV/Net total. ⚠ **On Allstate this is
  LARGER than the RCV** because sales tax applies to code items. Never "fix" an
  ACV that exceeds an RCV here, and never collapse the two into one column.
- `ord_law_limit` — the **endorsement cap** (commonly 10% of Coverage A). A cap
  is not a scope amount; it renders labelled "cap".

**Line items are deliberately not stored** (Theo, 9 Aug): the scope PDF stays the
single source for granularity — a second store would drift on every supplement.
Code-driven items (ice & water barrier, upgraded sheathing, EPA Lead-Safe
practices pre-1978) are *evidence* the prompt uses, not rows the app keeps.

Gate: `harness_660.js` — runs the formatter on Gunn's real figures and asserts
the larger ACV renders as-is; negative control covers `api/sol.js` too.

### 661 — when the scope reader fails, it says which failure

**`/api/sol` is a MULTIMODAL route, not a text-extraction pipeline.** The PDF
bytes go to the model as `inline_data` and the model looks at the pages. There
is no `pdf-parse`, no `pdfplumber`, no text layer and no regex over plain text
anywhere in it. **Advice to "add OCR" or "use a layout-aware PDF library"
targets a stack this app does not have** — a flat scan is the case this
architecture handles best, not worst. Recorded here because it has been
proposed once already.

**Four causes stopped sharing one sentence.** 659's single "could not turn this
document into fields" answered for a refused document, an empty reply, a prose
reply and a document that never arrived. There are now three sentences, plus a
short labelled tail on every one of them:

```
[gemini · finish STOP · in 48210 tok · out 0 tok · reply 0 chars]
```

`readerDiag()` builds it. **It is not the 659 raw dump returning** — no model
text, fixed length, screenshot-sized. **`in N tok` is the load-bearing number**:
a 4.8 MB scope should ingest as tens of thousands of tokens, so a few hundred
means the document never reached the model and no prompt work would have helped.

**The retry.** An unparseable JSON-mode reply is re-issued once **without**
`responseMimeType`, at 659's token budget. `askGemini(jsonMode)` is one function
called twice — **do not add a second call site**. ⚠ **A `MAX_TOKENS` reply is
deliberately not retried**: dropping the JSON constraint makes the model narrate,
which is what filled the budget in the first place.

⚠ **`aiFallback()` sends a PDF as a `file` content part, not `image_url`.** Chat
Completions cannot read a PDF handed to it as an image, so from 505 until 661
this rung was decorative on the one route whose whole job is reading a PDF.
Images still go as `image_url` — both halves are asserted.

**Every error sentence must fit 250 characters**, because `solRead()` slices
there; the carrier's own message is capped at 150 before the diagnosis is
appended, so the diagnosis is never the part that falls off. Asserted in
`harness_661.js`.

Gate: `harness_661.js` (39) — imports the real handler and **counts model
calls**: one on success, one on a truncation, two on an unparseable reply.

### 662 — the model-backed routes have a duration, and the retry has a clock

**`vercel.json` now carries a `functions` block.** Before 662 it had none, so
every `/api` route ran on the Vercel default (10s Hobby / 15s Pro) — which a
multimodal read of a multi-page scope does not fit. The twelve routes that hand
a **document or image** to a model get `maxDuration: 60`; `ai-status` and
`coach` call a model but send no document and were deliberately left at default.

⚠ **60 is not arbitrary — it is the highest value valid on EVERY Vercel plan**
(Hobby caps there). Raising it further would deploy on Pro and fail on Hobby.

⚠ **A `functions` pattern that matches no file fails the BUILD, not the
request.** If you rename or delete an `api/*.js`, fix `vercel.json` in the same
commit. `harness_662.js` asserts every key resolves to a file that exists.

**The retry will not start a call it cannot finish.** 661 added a second model
call on the failure path; 662 gates it on
`elapsed() + firstAttemptMs < TIME_BUDGET_MS` (45s of the 60). The test is
"would a second call as long as the first still land inside the budget", because
the first attempt's own duration is the best estimate of the second's. Skipping
is reported in the message as `no 2nd try (time)`.

**This is a code guard, not configuration** — deliberately. If the `vercel.json`
block is ever lost or the plan caps lower, a retry that overruns turns a 502
carrying the diagnosis into a bare platform `HTTP 504`: the retry eating the
message it exists to produce.

**The diagnosis reports elapsed time** (`… · 47.2s]`) — a model that thought for
47 seconds and one that refused in 300 ms are otherwise identical on screen.

**Failure logging**: `console.error('[sol] unreadable reply', …)` fires on the
failure path only, carrying via / finishReason / blockReason / usage / ms and
500 characters of the model's reply. ⚠ **Never the document bytes** — asserted.
A successful read logs nothing.

**What does NOT apply to this route** (asked twice now, recorded once):
OCR, layout-aware PDF parsing, "narrow the prompt away from line items" (it has
never asked for any — 24 summary fields, measured), and Vercel's 4.5 MB request
body limit (657 routes anything over 3.1 MB through storage as `{url}`).

### 663 — `doc N.N MB`, and one place the diagnosis is built

**The tail's field order is load-bearing, not cosmetic.** `doc` prints
immediately before `in` because the two are read as one sentence:

| Tail | Means |
|---|---|
| `doc 4.8 MB · in 48210 tok` | the document arrived and the model ingested it — the fault is downstream |
| `doc 4.8 MB · in 400 tok` | we held the whole file; the model did not take it in |
| `doc 0.0 MB · in 400 tok` | the file never got here — look at the Supabase fetch and the signed URL |

⚠ **If `doc` is small, Vercel's request-body limit is NOT the suspect.** 657
removed it from this path: anything over 3.1 MB goes storage → server fetch →
base64 → Gemini, so the client never posts the bytes at all.

`docBytes` is set on **both** doors — the exact buffer length on the storage
path, derived from base64 length on the inline one.

**`readerDiag` has ONE definition and ONE call site**, through the handler's
local `diag(attempt, note)`. It reached four call sites and seven positional
arguments before this; a new field had to be threaded through all four by hand.
`harness_663` asserts the one-definition-one-call shape — **do not add a second
call site.**

**`solRead()` slices at 400, not 250.** The 250 was right at 659, when `detail`
— raw model output — could still land in that string. It cannot since 661:
every message is a written sentence plus a bounded tail, with the carrier's own
error capped server-side at 150. At 250 the tail was the part being cut.

**Pre-flight for testing a preview deployment**: `/api/ai-status` (optionally
`?model=`) reports whether `GEMINI_API_KEY` is present *in that environment* and
whether `OPENAI_API_KEY` is set at all. A preview without the key fails the read
for a reason that has nothing to do with the scope.

### 664 — the applied scope reaches the claim record

⚠ **`bridgeSolToClaim()`'s `CLAIM_COL` and the review modal's `fields` list GROW
TOGETHER.** Same rule as `STAGES` / `IC_SKIP` / `PIPE_SKIP` and `WO_TRADES` /
`TRADES` / `MONEY_TABS`: one grows, all grow. The map is an **allow-list** — a
path with no entry saves to the client profile and **silently** misses the
claim. That is what happened to `coverage_type` (655) and the five `ord_law`
columns (658, 660): four builds wired them into the modal, the claim edit form,
the formatter and the bounded select, and none into the writer.

**`harness_664.js` now fails on drift**, extracting both lists from the source.
Only three paths may be absent from the map — `date_of_loss`, `rcv`, `acv` — and
each is special-cased by hand immediately below it (a DATE-format guard and the
write-once `first_scope_*` baseline).

**658's tri-state survives the copy**: the skip drops `undefined` / `null` / `''`
but **not** `false`, so a deliberate "No" is recordable and an absence leaves the
column alone.

**Two stores, and they are written by different mechanisms** — worth knowing
before debugging this path:

| Store | How it is written | Keyed by |
|---|---|---|
| `projects.checklist.lead.insurance` | writes the **whole object**, splitting dotted paths into nesting | `{adjuster:{phone}}` |
| `insurance_claims` | the explicit `CLAIM_COL` allow-list | `applied['adjuster.phone']` |

⚠ **A fixture copied from the checklist row is the wrong shape for the writer** —
that nesting is the output. `bridgeSolToClaim` receives dotted paths. This cost
a false red while writing the harness.

### 665 — scope history (`scope_reads`)

**Every APPLIED Scope of Loss read is a row** — `extracted` (the model's
summary fields), `applied` (the ticked subset), money first-class, keyed to
claim + project. Shown newest-first as **section 4 of the claim screen's
Settle pane** (`renderScopeHistory()`).

⚠ **ONE writer: `logScopeRead()`** (main block, beside `bridgeSolToClaim`),
exported as `CardinalSolUpload.logRead`. Do not add a second insert site —
call the helper; `harness_665` asserts exactly one `from('scope_reads').insert`
in the artifact. It is **deliberately non-blocking** (warn, never throw): the
claim write already alerts on failure, and a trail that can veto the thing it
records is the wrong way round.

⚠ **Append-only at the schema: `scope_reads` has NO update policy.** That is
the point of an audit trail — do not "complete" the RLS by adding one.

**Deliberately NOT hooked** (each verified in source; a decision, not an
omission): `readScope` (cr-sol-script — renders, writes nothing),
`handleSolUpload` (cr-claims-fx — form prefill; the write is the human's
claim save), and `cr-ci-script read()` — the **AccuLynx CLIENT importer**
(`mode:'client'`, claim identity, no scope, no money; its rows here would be
noise).

`bridgeSolToClaim` **returns the claim id it wrote** — including on the
no-op path — so the apply chain logs history with no second lookup. Rows
carry no line items, ever: the 660 decision (the PDF is the single source of
granularity) stands.

`scope_reads.sql` is **applied** (9 Aug 2026); backfill seeded one row per
claim with a first scope on record.

### 666 — the scope review pre-ticks only EMPTY fields

`var tick = hasNew && !oldStr;` in `openSolReviewModal`'s row-builder.
**A field that already holds a value arrives UNTICKED even when the
extraction differs** — the difference still shows (`was: …`), the overwrite
is opt-in. This is Theo's settled pick (9 Aug) after an AI-transposed phone
digit arrived pre-approved and got applied over the correct stored number.
Empty fields stay pre-ticked (filling a blank claim is one Apply); identical
values stay unticked; `(not found)` rows get no checkbox; a stored `false`
is a **value**, not an empty; the notes row stays always-ticked because it
appends. Do not restore differs-means-ticked.

### 667–668 — The Supplement Desk (`supplement.html` + `api/supplement.js`)

**The one supplement system (CR-AUD-005 closed at the data layer).** Filings
are `insurance_supplements` rows; the claim's single-slot columns are a
**trigger mirror** (`supp_mirror_to_claim`, `supplement_desk.sql`) that
recomputes from the rows on every insert/update/delete, whoever wrote. ⚠ Do
not write the single-slot columns directly in new code — write rows. The
old cr-sp modal still writes slots directly; its values are overwritten by
the next row change, and that is the intent (rows are the source of truth).

⚠ **THE HONESTY CORE — do not weaken it.** In `api/supplement.js` the model
proposes gaps by `pack_id` ONLY; the citation string is copied server-side
from the PACK (21 entries extracted from the Supplement Templates page). An
invented citation is structurally impossible. `harness_667` pins every pack
citation to the library's own `rl-cite` spans. If you add a pack entry, its
citation must exist on that page first.

⚠ Quantities from measurements are computed **server-side** (`measQty`):
drip edge = eave+rake, ice barrier = eave, ridge vent = ridge, per-square
items = sq. Never let the model do this arithmetic.

⚠ **Quantities-only letters** (Theo): no dollar amounts; `dollar_flag`
warns, never silently edits. **Admin-only** at the ROUTE (403), not just UI.
**Nothing sends itself** — send is build 669's explicit-tap flow.

Letters at rest carry `[[PHOTOS:id]]` tokens; URLs are signed at
print/send only. The Desk is standalone (studio precedent), linked from the
insurance hub. `filing_type` ∈ partial_denial | backend | pwi_coc, NO
default (NULL = legacy/manual). `insurance_supplements.created_by` is NOT
NULL. `read_response` mode answers 501 until build 670.

**669**: the pack gained `repairability` (brittle test / repair-not-feasible,
OAC appearance rule) — the library card grew FIRST, then the pack entry, per
the pin. The Desk loads the claim's latest `itel_lab_reports` row and passes
a one-line summary to analyze; the model references the control number, never
re-derives the report. Hover note: `/api/hover` is the SIDING order flow; its
numbers do NOT reach `checklist.meas` (Roofr's do).

**670 — Code authority (`code_letters`, the Supplement Desk).** Building-official
letters, filed by **jurisdiction rather than claim**, so one letter answers
every future job in that town. Answering Theo's second question is what shaped
it: **Ohio has ONE residential code** — the RCO is adopted statewide and
administered by local departments, so a city/county letter is *never a second
citation*; it is proof of how the state section will be **enforced** at that
address. Hence `rco_sections` on every row (the state sections the letter
stands behind) and `local_amendment` expected NULL.

`holding` is the official's own sentence **verbatim** — the form refuses to
file without it, same reason `itel_lab_reports.status_sentence` is kept whole.
RLS mirrors iTel: any signed-in user reads, `is_cardinal_admin()` writes. Scans
go to `photos/code-letters/`. `insurance_supplements.code_letter_ids uuid[]`
records which letters rode along with a filing (filing-level, not per item).

**No new pack entry** — `tear_off` (RCO R908.3) already IS the cedar-shake
ground; a letter is evidence *beside* a ground. The seam copied is iTel's:
load, show on the card, hand a bounded summary (6 letters max, holdings sliced
to 400) to the analyst. The model may NAME a letter, never quote code from one;
the exhibit phrase is composed server-side and copied verbatim, like the 667
citations.

⚠ **`placeOf()`/`clHere()` SORT the list — they never filter and never tick.**
The addresses misspell their own city (a live row reads `Brookville, OH 45309,
USA, Brookeville, OH 45309`) and a neighbouring official is persuasive where he
is not binding. Statewide letters always mark, and read **"applies here"**, not
"this jurisdiction" — a render caught that overclaim; the assertions could not.

**671 — the Supplement Desk, repaired.** Nine defects in 667–670, found by a
13-agent audit and each re-verified by hand. Behaviour that changed:
`fileSupplement` keeps its button disabled after a successful file and retains
the row id (`S.filedId`); `created_by` is `null`, never `'desk'`;
`substitutePhotoTokens()` is the **single** photo-token substitution, shared by
print and copy, and emits **nothing** for a gap with no photographs;
`codeAppendix()` prints the ticked building-official letters verbatim so the
letter's enclosure claim is true; `pwi_coc` is a **disabled** option until it
has its own build; `explainEmpty()` distinguishes an empty database from a
record refusing.

⚠ **`.pill` is shared by TWO renderers with TWO vocabularies** — `loadClaims`
renders `insurance_claims.supplement_status` (filed/approved/partial/denied),
`loadFilings` renders `insurance_supplements.status`
(submitted/draft/withdrawn/approved/partial/denied). Both sets are now defined.
Do not "unify" them; they are different columns.

⚠ **`supp_mirror_to_claim` orders by `responded_at, filed_at, updated_at, id`.**
The first two are `date`, so they tie on same-day decisions — the last two are
what make the result deterministic. **Do not drop them as redundant.**

⚠ **`is_cardinal_admin()` (the Desk's door) and `is_full_access()` (the claims'
door) are different sets** — `audit@` passes the first and fails the second, and
sees 0 of 5 claims. That is correct behaviour, explained in the page. It is NOT
a reason to make the mirror `SECURITY DEFINER`: `insurance_claims`' SELECT and
UPDATE policies are byte-identical, so anyone who can load a claim can mirror it.

**672 — send from the desk.** The Supplement Desk emails the letter to the
carrier. **No migration** — `sent_at`/`sent_to` existed since 667, unwritten.

`api/senddoc.js` gained three OPTIONAL names — `subject`, `variant`, `replyTo`.
⚠ **Both pre-existing callers must stay byte-identical**, and `harness_672`
proves it *differentially*: their exact payloads run through the old and new
handler and the Resend JSON is compared field by field. ⚠ **Never fold `subject`
into `title`** — `title` also drives the attachment filename (`safeName`) and
the homeowner body sentence, and caller 2 sends the literal `'Estimate'`.
The `is_cardinal_admin` gate fires **only** for `variant:'carrier'`; the two
client-facing callers keep the session-only gate on purpose.

Desk side: `syncSend()` (four states — sent / not filed / no address / ready),
`renderForSend()` (signs exhibits, returns the count that actually **resolved**),
`recordSend()` (separate, so a failed writeback retries **without re-sending**).

⚠ **`EXHIBIT_TTL` is one year, not `PHOTO_DOC_URL_TTL`'s ten.** Deliberate: a
carrier intake address is not a homeowner's own report, and the archive
re-renders from tokens. One constant.

⚠ **The archive is captured at SEND time, not file time** — the letter stays
editable after filing, so file-time capture can differ from what was mailed. It
stores `[[PHOTOS:id]]` tokens, never live signed URLs.

⚠ **Mail leaves before the row is written** — no transaction spans Resend and
Postgres. A writeback failure is loud, names the address, and its retry is a
save. Do not "tidy" it into a catch.

**673 — `openStoredFile(dataUrl, mime, tab, label)`.** The single way to put a
stored file on screen. Decodes to a Blob, `createObjectURL`, navigates a tab.
Consumers: `openJobFile()` and the Measurements report viewer.

⚠ **NEVER put a `data:` PDF in an `<iframe>`** — iOS Safari renders it as one
non-scrolling page. A 31-page Hover report arrived as its cover sheet, and
desktop Chrome scrolled it fine, so it only failed on the device Theo uses.

⚠ **Open the tab INSIDE the tap.** `window.open()` after an `await` is a
non-gesture popup on iOS and is blocked. Callers open the tab synchronously and
pass it in; the helper only navigates it, and closes it on failure. The same
rule is documented at `index.html:31673` (work orders) and `:54780` (library).

⚠ **Uploading a Hover report under Measurements FILES THE PDF AND NOTHING
ELSE.** `/api/hover` is called only from the siding material-order import
(`index.html:16247`). Nothing writes `checklist.meas` from a Hover upload.

**674 — Hover fills the measurements.** `aerialMerge(all, d, source)` is THE
merge for aerial/photo reports into `checklist.meas`; `roofrMerge(all,d)` is a
wrapper for the 554 caller. Doors: the Measurements upload
(`importMeasFrom(pr, source, file)`) and the material-order import.

⚠ **`/api/hover` returns roof AND siding.** Roof keys deliberately match
`/api/roofr`'s so one merge serves both. Siding keys unchanged — the material
order reads exactly what it read before (differentially asserted).

⚠ **The source label names the MIXTURE.** 554 hardcoded `'Field + Roofr'`,
which was a lie as soon as a second importer existed. Never restore that shape:
if the previous source is not ours, the label is `prevSrc + ' + ' + src`.

⚠ **Filing the PDF and reading it are separate, in that order.** A failed read
must never present as a failed upload — the document is already saved.


**674 amended — read against the real Hover report.**
⚠ **`ftIn()` converts feet-and-inches IN CODE.** Hover prints `118' 9"`; a model
asked to convert returns `118.9`, wrong by two inches. Never ask the model for a
converted number — ask for the string as printed. Verified against Hover's own
arithmetic (eaves + rakes = the printed Drip Edge/Perimeter, to the inch).
⚠ **Hover reports Ridges / Hips COMBINED.** `meas.ridgehip` carries it; ridge and
hip stay null. Do not split it — the report gives no basis. The panel shows one
row labelled *(combined, as reported)*.
⚠ **`meas.pitches` keeps the whole pitch table.** On Gunn: 9/12 81.19%, 5/12
15.34%, 2/12 3.46%. The 2/12 area is LOW-SLOPE (RCO R905.1.1, a pack entry) and
the 9/12 area is steep — both are supplement lines the predominant pitch hides.
⚠ **The siding keys name Hover's actual table and column.** A real report offers
four "siding area" totals differing by ~500 ft²; the prompt must say which.

---

### 675 — the insurance hub leads with Insurance Clients

`render()` in the Cardinal Claims hub (`#cardinalTruthView`). Theo's ask,
verbatim: *"The insurance client list is down at the bottom and should be at the
top. Can we swap the chase list for the insurance client button?"*

| | before (674) | after (675) |
|---|---|---|
| directly under the figures | the **chase list**, usually empty | **Insurance Clients**, full width, with the claim count |
| between *This week* and *Tools* | — | the **chase list** |
| in the Tools grid | Insurance Clients (8 tiles) | 7 tiles — the tile MOVED, it was not copied |

⚠ **It is not "the top of the screen" and the PR says so.** The owed figure and
the stat cards still come first; the button is the first thing after them, at
606px on a 390px phone. That is what "swap the chase list for the button" means
geometrically, and overstating it would be a claim no measurement supports.

⚠ **No new component — reuse `.cr-cth-tools`.** Three declarations only:
`.cr-cth-tools.lead{margin-top:14px}`, `.cr-cth-tools.lead{animation-delay:.14s}`
(its entrance is pulled forward now that it sits near the top), and
`.cr-cth-tools button.wide{grid-column:1/-1}`. `wire(host)` binds `[data-go]`
across the whole host, so a moved button needs no rewiring.

⚠ **The page is 87px taller and that is expected.** Seven tiles in a two-column
grid still needs four rows, so removing one freed no height in Tools while the
new full-width row added one. `render_inshub.js` bounds the growth to about one
button row — the assertion that it "did not grow" was mine and was wrong.

⚠ **Render the hub into `#cardinalTruthView > .ins-body.cr-cth`, never a bare
div.** 21 of the hub's rules are scoped to that id, the ground among them. And
wait ~1.4s before screenshotting: the cards enter at `opacity:0` under
`crCthRise` with up to `.68s` of stagger, so an immediate shot is blank and looks
like a rendering fault.

---

### 676 — the app no longer opens on a screen of scattered emoji

Not a feature; a first-paint fix, recorded here because the trap it names will
recur in a 3.86 MB single-file app.

⚠ **Markup near the top + its stylesheet near the bottom = it paints raw for the
whole download.** `#crBanner`'s markup is at line 3305; the stylesheet that lays
it out is at 51368. Anything you add high in the document with styling low in it
is visible, unstyled, for as long as the file takes to arrive.

⚠ **Unstyled emoji show; unstyled text does not.** Emoji are colour glyphs and
paint in their own colours whatever `color` says. That is why the flash was a
scatter of pictures with no words — and why "no text is visible" does not mean
"nothing is visible."

⚠ **Hide it with the CASCADE, not a script.** The head rule sets
`#crBanner{display:none}`; the later `cr-banner-styles` rule has identical
specificity, comes later, and restores `display:flex`. No boot flag, nothing that
can strand the element hidden if boot fails. If you add a hiding rule, put it in
the head block that already exists and let the module's own sheet undo it.

⚠ **Startup speed is a SEPARATE question and was not changed.** `sw.js` serves
navigations network-first, so every launch re-downloads the full document. That
is deliberate (a fresh deploy lands on the very next load). Do not switch it to
stale-while-revalidate as a "performance fix" without Theo — the cost is that the
first launch after a deploy shows the previous build.

**Tools:** `render_bootflash.js` (11 assertions — mid-parse vs loaded cascade,
plus the real throttled first paint; red on 675). `filmstrip.js` /
`filmstrip2.js` in the session scratchpad are the reproduction: serve the
artifact over HTTP, throttle, screenshot from navigation start, hash frames to
find the distinct painted states.

---

### 677 — the app opens from the phone (`sw.js` + the update bar)

Navigations to `/` are **cache-first with a background revalidate**. Measured on
one throttled wire: second launch **4,302 ms → 424 ms**.

⚠ **ONLY `/` is served from cache. Never widen this.** An iframe load IS a
navigation (build 562 learned it the hard way, with `/ai-field-manual.html`
overwriting the shell). The cache key is the literal string `'/'`, so serving any
other path from `caches.match('/')` hands back the app in place of what was
asked for. Every other navigation stays network-first, in its own branch.

⚠ **The staleness is real and must never be silent.** The launch after a deploy
shows the previous build. The worker compares the revalidated copy's
**ETag → Last-Modified → Content-Length** against the cached one and posts
`cr-shell-updated` when it differs; the page shows a bar with one tap to reload.
If you ever remove that message, put something in its place — `CLAUDE.md` records
that a stale app has **twice** been misdiagnosed as "the fix didn't work."

⚠ **Nothing reloads automatically, by decision.** Theo may be mid-estimate.

⚠ **The update bar carries its own inline styling** — it must not depend on a
stylesheet (that is build 676's bug) and must not route through `toast()`, which
is defined six times here with three signatures.

Unchanged and load-bearing: Supabase and `/api/*` never intercepted · CDN
libraries cache-first forever (no lockfile, no test runner) · the offline "No
signal" page · `CACHE` still `cardinal-shell-v1`.

**Tools:** `harness_677.js` (33 — executes the real fetch handler against mocked
caches; red on 676 across 11). `render_launch.js` (5 — installs the worker in
Chromium and times a real second launch).

⚠ **`render_launch.js` throttles at the SERVER, and must keep doing so.** CDP
`Network.emulateNetworkConditions` does **not** throttle fetches issued inside a
service worker, so a CDP-throttled comparison passes on a network-first worker
and proves nothing. It also stamps the outgoing document before navigating,
because an un-awaited `goto()` lets the first sample read the *previous* page.

---

### 678 — the retired welcome screen stops flashing up

The old post-login landing (lightning-bolt cardinal, "Welcome back", four cards)
is still in the markup at ~4040 and is retired by `#landingView>*{display:none}`
in `cr-lr-styles` at ~43270. `showLanding()` is called from a script at ~13277,
so between those two points the retired screen is what the app shows. One rule in
the head block fixes it, exactly as 676 did for the banner nav.

⚠ **Do not delete the dead markup.** Six ids — `landName`, `landDate`,
`landQuick`, `landDash`, `landClaims`, `landLibrary` — are read at ~30 sites,
several inside `showLanding()` itself. Deleting turns a cosmetic flash into a
boot-time `TypeError`. If you ever do remove it, remove the readers first.

⚠ **A marker must name what the build ADDED.** `#landingView>*{display:none}`
already existed in `cr-lr-styles`, so `check_build.py`'s negative control found it
in the previous artifact and refused. Use something unique to the new lines.

⚠ **Never write a literal style tag inside a CSS comment** — the tag-balance gate
counts it and reports a phantom duplicate block. This is written at ~3105 already;
678 tripped it anyway.

**Tools:** `render_bootflash.js` now covers both flash surfaces (15 assertions,
red on 677 for the landing pair).

---

### 679 — the Desk gets a door, the job name stops following you, the map stops crashing

⚠ **`#cardinalTruthView`'s STATIC `.ins-grid` is dead markup.** The hub's
`render()` does `host.innerHTML` on `#cardinalTruthView .ins-body`, which
contains it. **Anything you add to that grid is destroyed on first paint.** New
insurance destinations go in the DYNAMIC Tools grid in `cr-cth-script`, with a
`data-go` and a case in `wire()`. 655 learned this; 668 forgot it and the
Supplement Desk was unreachable for six builds.

⚠ **`setHeaderJobMenu(on)` owns the job identity in the header** — the
`projopen` class AND both `#headCtx` / `#cbCtx`. `openProject()` writes the same
string into both; only this function clears them. If you add a third place the
job name is shown, clear it here too.

⚠ **`showCardinalTruth()`, `showInsuranceClients()` and `showResourceLibrary()`
do NOT call `hideAllViews()`** — they hide siblings by hand. Any teardown that
must happen when leaving a job has to be added to all three explicitly. They now
call `setHeaderJobMenu(false)`.

⚠ **Google Static Maps returns OCEAN for an address it cannot geocode**, not an
error — so a blank blue map means the address is incomplete, not that the map is
broken. `addrLooksIncomplete()` flags an address with no comma and no ZIP; the
note sits BESIDE the map, never instead of it.

⚠ **Never open an external URL with `window.open(…, '_blank')`** — an installed
PWA has no tab to open into and iOS blanks the web view. Use a real
`<a target="_blank" rel="noopener">`, or `location.href` for a same-origin page.

⚠ **A community client card can reach the Community hub** via `.cc-out` →
`CardinalCommunityHub.show()`. `#cr-cc-return` is a DIFFERENT control — it
returns you TO the card after a sub-tab, and is not a way out.

**Tools:** `harness_679.js` (31 — executes `setHeaderJobMenu`, `wireOut` and
`addrLooksIncomplete` against the two real addresses; red on 678 across 17).
`harness_location.js` now carries the map helpers in its sandbox and asserts the
anchor contract. `render_inshub.js` asserts the Tools grid kept every
destination rather than pinning a count.

### 680 — the claims screen answers its own screen (`cr-claims-script` + `api/sol.js`)

**`.empty` is two classes wearing one name, and it always was.** The unscoped
rule in the first `<head>` block is the standalone empty-state **panel**
(`background:var(--paper); border:2px dashed; padding:44px 24px; text-align:
center`) and has **16 legitimate users** — `<div class="empty">No estimates
yet.</div>`. Six other surfaces use `empty` as a **modifier meaning "this field
has no value"**, and the module rules for those only ever set `color` and
`font-style`, so the panel's geometry came through untouched. Renamed to
**`novalue`** at source on all six; the global rule is byte-identical and its 16
users are asserted still working.

| Surface | Selector (now) |
|---|---|
| Claim Details card on a client profile | `.insPanel .insGrid .val.novalue` |
| The claims screen — the one Theo photographed | `#cr-claims-mount .cr-c-info-item .val.novalue` |
| Adjuster directory | `#cr-adjusters-mount .cr-a-info-item .val.novalue` |
| Community partner attach bar | `.cr-cp-attach .val.novalue` |
| Community property attach bar | `.cr-cprop-attach .val.novalue` |
| Contract/estimate viewer — **no emitter today**, renamed so the trap cannot be walked into | `#cr-ce-view .ce-kv .v.novalue` |

⚠️ **`.cr-photo.empty` is NOT one of these and must stay a panel** — an empty
photo slot legitimately wants the dashed box and declares `border-style:dashed`
leaning on the global rule for the rest. `render_emptyclass.js` asserts it
survives, so a "fix" that deleted the global rule goes red.

**Two date labels stopped colliding with the status chip.** `Filed` and
`Approved` are two of the nine `STATUSES` rendered as a chip at the top of the
same pane; they were also the labels on `filed_at` and `approved_at`. Now
**`Date Filed`** and **`Date Approved`**, with placeholders naming what is
absent.

**`approved_at` had no writer, at all, ever.** It occurred **exactly once** in
the artifact — at its display line. No input, no line in the save payload, so a
real `date` column read "Not yet" on every claim permanently. **The same defect
as 646's `adjuster_company`**, one field over. Both halves shipped.

**Cause of Loss now comes off the scope.** `api/sol.js` never asked for it, so
`populateFromSol`'s mapping (`first(ex.cause_of_loss, ex.cause, ex.peril)`,
present since the module shipped) read a key that never arrived. The prompt now
requests it **constrained to the seven tokens `CAUSES` offers** and is told to
return null rather than guess. Whitelist discipline, same as `STAGES`: a value
outside the list matches no option and fills nothing.

**Job and Contract are no longer the same function.** Both panes were
`return renderLinkedStrip();` — every card under both tabs, both blank together.
`renderLinkedStrip(only)` now takes an **optional** filter; the header strip
still calls it bare and still shows all three. Job = the project, Contract = the
estimate and the signed contract, each with its own empty-state sentence.

**Tools:** `render_emptyclass.js` (3 assertions, **Chromium** — finds every
compound `.empty`/`.novalue` selector, rebuilds its ancestor chain and reads the
computed style; scans **both** names so a rename cannot hide a surface from its
own test; red on 679 naming all six). `harness_680.js` (35, all executing shipped
code — `paneClient`, the save-payload builder against a stand-in modal,
`renderLinkedStrip`, `paneJob`/`paneContract`; asserts the sol.js prompt against
`CAUSES` *itself*; red on 679 across 18). `render_claimpane.js` repaired — it
re-implemented `kv()` and probed a hardcoded class, so it reported `null` after
the rename; it now lifts the real `kv()` from the artifact.

### 681 — the Schedule Board reads, and `CardinalIcons` is born

**`.viewhead` is an app-wide class with 15 users**, and its base ink was
`#1c1416` — a near-black for a white page — on this app's near-black default
ground. **1.10:1 in dark.** Build 527 themed this board's *cards* and never
touched the heading. Now `var(--rbe-head,#ffffff)`, the app's own heading token
(`#ffffff` dark / `#161616` light), already used by `.hero-hi` and `.acthead`.
**19.89:1**, and all fifteen pages benefit. Every CRM override still
out-specifies the base rule — verified, not assumed.

Second defect, found only because the rig was fixed to see gradients: 527's
`.bhead` pink `#f08a90` was scoped **by CRM but not by theme**, so it landed on
light mode's white card at **2.30:1**. Dark is byte-identical; light restored.

**`window.CardinalIcons` — `get(name, cls)` → an inline SVG string.** NOT a new
mechanism: the CRM-switcher marks have used `viewBox 0 0 24 24` + `fill:none` +
`stroke="currentColor"` + `stroke-width 1.75` since they shipped. Same
attributes, shared `.cri` class sized in **`em`** (vs `.cr-pmark`'s fixed 14px)
so one class serves a 23px heading and a 12.5px row. Four glyphs so far:
`calendar`, `hammer`, `truck`, `building`.

**The rule for the sweep:** icons where the eye SCANS (headings, list rows,
nav, eyebrows); in **prose** the emoji is **deleted**, not converted.

⚠️ **`metallicize()` (17725) is the inventory instrument for 682**, discovered
here: it walks the DOM at load, wraps every emoji text node in
`<span class="mic">`, and re-runs on mutation. A runtime census beats a static
grep — and it is the only thing that reliably catches the **HTML-entity** form
(`&#128197;`), which is what all 15 `.viewhead` headings actually use.

**Tools:** `render_schedule.js` (27 assertions, Chromium — loads the REAL
document rather than concatenating `<style>` blocks, walks ancestors for the
true ground **including gradient stops**, and asserts contrast, zero surviving
emoji over rendered text, icons drawn, stroke == parent `color`, em-sizing;
**8 red on 680**).

### 683 — the home client cards go dark (`projCardHtml` / `.pcbadge`)

The eight stage pastels are **`.stagechip.stg-*`** now, never bare `.stg-*` —
the bare form painted every home client card pastel in both themes, because
the card wears the same class for its `--stgc` spine (BUG_CLASSES 27 shape;
544's banner predicted it verbatim). Card ground restored to the
`--rbe-bg1/bg2` gradient. `.pcnm` gradient text → `var(--rbe-head)`
(12.71:1). `.pcad`/`.pcmeta` → `--rbe-mute` (2.69 → 4.82:1 dark). Light
Call/Text → `--rbe-accdk` scoped (6.72:1). **Tools:** `render_pcard.js`
(12 assertions, Chromium, alpha-compositing grounds; red ×10 on 682).
⚠ Its grounds() COMPOSITES translucent layers — copy that, not the naive
opaque-rgba version, which false-reds 544's chips at 1.54:1.

### 684 — What's New is everyone's again (`cr-cl-script`)

Build 600's owner-gate reversed at all three sites (menu item, `show()`,
`autoShow()`) — its reason (a stale changelog) has been false since 585.
`show()`/`autoShow()` now require only a signed-in `window.currentUser`. The
box header: gradient + dark-on-red + 🎉 → solid red, white text, no emoji
(both settled rules). The once-per-build popup mechanism (localStorage
last-seen) is unchanged.

### 685 — no gradient-clipped text anywhere (app-wide)

37 sites removed, each to a single solid colour measured against the exact
ground it sits on, in both themes. Families: 8 were already a fade between two
identical stops (`--rbe-head` → `--rbe-head`) and are a provable no-op; 6 client
names follow 683's `.pcnm` precedent to `var(--rbe-head,#ffffff)` (12.71:1 dark
/ 17.34:1 light); 4 PO labels take Theo's approved pick C via a retargeted
`--rbe-po2` (`#d8a94f` dark / `#8f1620` light, 5.87 / 8.73). The rest use their
own declared fallback or their own gradient's best stop.

`.mic`'s `@supports` rule is deleted (inert since 682). `--rbe-po1` is gone —
it had no references left. The login tagline's inline `color:#7a4a3e` was
removed so the card's rule governs; it had been masked by the gradient.

**Do not re-introduce gradient text.** Chromium's parsed-rule count is the
instrument (`render_gradtext.js`); a text regex over the file finds one extra
hit that is a comment.

### 686 — the navigation is drawn, not emoji (`CardinalIcons` + `hydrate`)

The burger menu, the New menu and the Settings rows: 28 rows, each now a line
icon that inherits the row's colour and size. `CardinalIcons` grows 4 → 27 (and to 43 at 692)
glyphs and gains **`hydrate(root)`**, which swaps a `data-cri` attribute for the
drawn glyph once and removes the attribute, so re-running is free. Static markup
therefore uses the same registry as JS-built markup — one icon set, not two.

⚠️ `cr-hd2-script`'s `build()` **rebuilds `#navBtn`** and overwrites its
innerHTML on every load. It now calls `CardinalIcons.get('menu')`. If you
convert a header control and it still shows an emoji, that function is why.

**Scope is deliberate.** Emoji in PROSE are deleted, never converted (the 681
rule); none was touched here. Emails, push, letters, `popup.html`,
`drivewaytest.html`, the Showcase and the CHANGELOG remain out of scope. 533
pictographic emoji remain elsewhere in the app — `scripts/render_navicons.js`
covers this slice and goes RED on 685.

### 687 — the three rejected icons

`hammer` → **`ladder`** (a claw hammer is illegible at 13px — the claw is the
tell and it does not survive one stroke weight; six attempts all read as a
screwdriver or signpost). `building` → **`group`**, three figures, because a
building never reads as a *team* however well drawn — and deliberately distinct
from the two-figure `people` used for Clients. `hardhat` redrawn with two ribs
over the crown; the 686 version's crown box read as a bag handle.

Both are renames, not aliases — one name per glyph. `KIND_META` was the only
caller of each. `hardhat` keeps its name because markup reaches it through the
`data-cri` attribute rather than `get()`.

⚠️ **Ship an icon with a rendered contact sheet.** 686 was 195/195 green and
still shipped three wrong icons. Assertions prove an icon is *drawn, coloured
and sized*; they cannot tell you it is a picture of the wrong object.

### 688 — Suppliers (was ABC Supply)

The menu row is a **category** now: `data-nav="suppliers"`, warehouse icon, and
the sheet is titled Suppliers with **ABC Supply as a card inside it**. A second
yard is a second card, not a second menu row. The ABC integration itself is
unchanged and still switched off until its two keys are set in Vercel.

⚠️ **`/api/abc` is authenticated as of build 1009 — it used to be an open proxy.**
No auth + wildcard CORS shipped originally, so an anonymous internet caller could
spend Cardinal's ABC credential and place real orders. Now every call requires a
signed-in session (the client `api()` wrapper attaches the token like
`senddoc`/`companycam`); the order actions (`placeOrder`/`getOrder`/`templates`)
require full access (admin + production). Catalog/pricing/ship-to lookup stay
open to any signed-in staff. Proven by `gate_1009.mjs`. **Do not remove the
`Authorization` header from the client wrapper or every ABC call 401s.**

⚠️ **Two doors lead here** — the main menu row and the Tools dropdown's "Supply"
entry (`.cbi[data-go="abc"]`). Both carry the name; rename both or the feature
grows a second identity.

⚠️ **`cr-lnav` derives its icon key from the button's TEXT** (`iconKey()`
lowercases and strips non-alphanumerics). Renaming a nav label therefore
silently changes which icon the desktop left nav looks up. Move the key in both
of its maps at the same time. This bit 688 and will bite the next rename.

Gate: `scripts/render_suppliers.js` — opens the real sheet and checks the title,
the card, the moved env chip and that all three account fields plus the
catalogue search survived inside the card. Goes RED on 687.

### 689 — readable calendar titles, obsidian client cards

`.pipecard.teamcal .pipetitle span:first-child` had **no theme gate** and pinned
both big calendar titles to `#1c1416`: **1.06:1** on the dark card. Fixed by
dropping only the colour (the rule also carries the title's font).

The client cards (`.pcard`, all of which are also `.pcbadge` — one creator) now
use the **named** obsidian recipe. ⚠️ Obsidian has two behaviours: `#cr-est-view`
/ `#reportsView` are black in both modes (545; ⚠ `#reportsView` follows the theme since 1435, T1 C); `.actbox` has a light twin (557).
The cards follow `.actbox`, per Theo. `.pcini` and `.pcacts a` are raised keys.

⚠️ **`#calCard` is dead markup** (`display:none !important`). The live calendars
are `.pipecard.teamcal` and `.prodcal`.

Gate: `scripts/render_calhead.js` — prints ink, composited ground, ratio **and
the winning rule** for every heading and legend in both themes. RED on 688.

### 690 — pipeline stage chips on All Leads & Jobs

A scrolling chip strip above `Results (n)`: **All** plus one chip per stage that
has rows, each with a count and a dot in that stage's `LJ_SOLID` colour.
Multi-select; **All** clears.

⚠️ **This is NOT a new filter.** It writes `ljState.sets.stage` — the same array
the desktop rail checkboxes and the funnel sheet write, honoured by
`ljMatches()`. Three controls, one source of truth, one `renderLeadsView()`.
**Do not give the strip its own state.**

The funnel icon stays and still owns Assigned To / Job Priority / Job Category.

⚠️ `OnHold` is in `STAGES` but absent from `LJ_SOLID` / `LJ_INK` / `LJ_SPINE`;
everything falls back to `#8a93a1`. Don't "fix" it by inventing a colour — the
stage palette is on the semantic frozen list.

Gate: `scripts/render_stagechips.js` — seeds real project shapes, calls the
shipped render, then clicks the chips and counts cards. RED on 689.

### ⚠ RETIRED AT 1085 — the two chip strips came off All Leads & Jobs

Theo: *"Get rid of the chips for pipeline and just use the filters?"* Measured against his
own book (57 jobs, 7 stages, 6 reps) the two strips were **16 chips in seven wrapped rows,
361px**, putting the first job card at **y=716 on an 844px phone**. After: **y=309**.

`ljChipStrip`, `ljChipClick`, both listeners, `.ljglbl` and the five `.ljchip-unassigned`
rules are **deleted**, not hidden. The section below is kept as the record of what they did
and why, because two of its warnings still govern live code.

**Still true and still load-bearing:**
- **The filters themselves are untouched.** The funnel (`#ljShFilter`) holds all seven
  groups on a phone; the desktop rail lists every one as a checkbox. `ljMatches()`'s
  AND-across / OR-within behaviour is unchanged.
- **Clicking a pipeline stage still works.** `#pipeRow` on the home dashboard is a
  `.pipebtn` per stage carrying `data-stg`, and its handler calls `openLeadsView(stage)` —
  which is what 690 was actually asked for.
- ⚠️ **`.ljchips` / `.ljchip` / `.ljchip i` / `.ljchip b` are NOT dead.** Photo Activity's
  CRM strip (`#phCrmChips`) builds `.ljchip` buttons, each with an `<i>` dot.
- ⚠️ **`ljGroupCounts` / `ljGroupKeys` are NOT dead** — the rail and the sheet both call
  them, including 931's "Unassigned sorts first".

**Replaced by `#ljActive`** (`ljActiveLine()`): one line naming each applied filter, each
removable, plus Clear all. Hidden entirely when nothing is filtered. No new colour — the
chips are `.ljchip.on` and the label is `--rbe-mute`, both already themed both ways.

**Lost, and named rather than swept:** 931's amber emphasis on the Unassigned bucket. The
ordering survives; the at-a-glance "18 leads nobody owns" does not.

#### 691 — Assigned To beside Milestone on All Leads & Jobs (historical)

Two labelled chip strips. `ljChipStrip(gkey, mountId, wrapId)` renders either;
one `ljChipClick` serves both and reads its group from the container's `data-g`.
**Adding a third group is two lines of markup and one call** — do not copy the
renderer.

Groups **AND** across each other (Lead + Joan = Joan's leads) and **OR** within
one (Lead + Prospect = both). That is `ljMatches()`'s existing behaviour, not
new logic.

⚠️ A strip with **fewer than two values hides itself**, heading included.
⚠️ Only `stage` carries colour dots — no other group has a palette, and the
stage colours are on the semantic frozen list.

Theo's scope call: Assigned To is the only other group he filters by. The
remaining five (Job Priority, Job Category, Work Type, Trade, Lead Source) stay
behind the funnel **by decision**.

Gate: `scripts/render_stagechips.js`, 54 assertions, expectations self-computed
from the seed. RED 20/54 on 690.


### 692 — drawn icons on the sales, insurance, community and import screens

37 emoji become drawn glyphs across `cr-sf-script` (Sales Floor), `cr-cth-script`
(the insurance hub), `cr-ch2-script` (the community hub) and `cr-ci-script`
(Import from AccuLynx). `CardinalIcons` grows **28 → 43**.

**The fifteen new glyphs:** page, books, pencil, scales, bulb, factory, trophy,
cards, camera, image, paperclip, compass, calculator, houses, funnel. Nine
existing ones are reused (target, home, shield, calendar, person, clipboard,
people, chart, bolt) rather than redrawn.

⚠️ **These call `CardinalIcons.get()` at render time. They do NOT use
`data-cri`.** 686's attribute is swapped by `hydrate()`, which runs once at load
and again on DOMContentLoaded — and these four modules build their panels as
strings when the user opens them, long after that. A `data-cri` written at
render time is never hydrated and the row shows nothing at all. Each module
carries a local `ICO(n)` that wraps `get()` in a try/catch.

**The gate is `render_icons692.js`** (38 assertions, both themes). It opens all
four surfaces through their real exports and checks the glyphs have a non-zero
box and a resolved stroke — structure alone cannot see this, because `ICO()`
swallows its own error and returns `''`, which renders as nothing. It also
asserts no swept emoji survived. Negative control on 691: 26 failures.

⚠️ **Scope the survivor check to the container the module owns.** Checking
`cardinalTruthView` wholesale reports four survivors (📝🏠📎📋) that are
provably absent from `cr-cth-script` — that view also hosts panels from
`cr-cct`, `cr-ctfx` and the static markup, which keep their own emoji.


### 693 — Sales Floor has a light theme (it never did)

`cr-sf-styles` was hardcoded dark: zero `var()` references, zero `rb-light`
rules, so the app-wide switch did nothing to it and both themes rendered
byte-identical. Sixteen `--sf-*` tokens now carry it, dark declared on `#cr-sf`
and light under `:root[data-theme="rb-light"] #cr-sf`, every reference with a
literal fallback.

**Semantics are frozen across both themes** — the module's banner is law here:
red is the objection, navy is your answer. The navy fills (`#1F3A6E` hero,
`#16233b` .you card, `#2C5FA8` spine) and the cardinal rail (`#C8202E`) are the
same bytes in light and dark.

⚠️ **`.cr-sf-cr .you` keeps `color:#f0ede7` as a literal, on purpose.** It is
the one ink of twelve sitting on a coloured ground. Tokenising it puts
`#17181a` on `#16233b`.

**The one inversion:** `--sf-red-tx`. Which red can carry type depends on the
ground — `#e8505c` is 5.30:1 dark / 3.26:1 light, `#C8202E` is 3.28:1 dark /
5.15:1 light. Both reds already belonged to the module.

Gate `render_sflight.js` (11 assertions). Its first two check the themes
DIFFER, which a contrast harness cannot: a module that ignores the switch
passes every contrast check because it is only measured against the ground it
was designed for.

### 694 — the light/dark switch is reachable again

`#cr-dark-toggle` is ONE button with two placements: adopted into the header
search row by `ensureSearchRow()`, or floating bottom-right. It had gone
missing on Sales Floor (and every full-screen view) and on insurance.

| Cause | Detail |
|---|---|
| `crmNow()` | returns `'sales'` / `'production'` on those screens, and `refreshVisibility()` only added `.show` for retail/community |
| the header row | is painted over by every `z-index:9500` full-screen view |
| insurance | 417 gave that row slot to the Docket/Siren control, so the row rule hides the toggle |

`needsFloat()` decides placement **from the page only, never from the button**
— a version that read the button's own computed display oscillated once the
button moved. When it floats, `.afloat` is added and it moves to
`document.body`.

⚠️ **Three facts that only a render establishes:**
- Floating it *in place* does not work. At `z-index:2147483000` inside the
  header it still measures covered — z-index competes only inside the nearest
  stacking context.
- Moving it is not enough. The view is appended to body **after** the button
  moves, so an equal 9500 loses on DOM order. `.afloat{z-index:9550}` — above
  the views, below `#cr-ci`'s 9560 so a modal still covers it.
- `ensureSearchRow()` re-adopts from a body observer and reverses the move
  within a frame. It now skips a button carrying `.afloat`.

**Excluded by name:** `#cr-show` and `#cr-occ`. Both are single-theme
client-facing Blackout by settled decision; a switch that does nothing there
would be a control that lies. Gate `render_toggle694.js` asserts their absence
as firmly as it asserts the others' presence.


### 695 — the Tools dropdown is drawn

All sixteen rows carry a drawn glyph. Thirteen had an emoji entity; four new
glyphs were drawn (`pulse`, `sparkle`, `pin`, `flask`) and nine existing ones
reused. `CardinalIcons` 43 → 47.

`data-cri` is the right mechanism here — static markup, and `hydrate()` runs at
load, before the menu can open.

⚠️ **The DOM has sixteen `.cbi` rows; the source shows fourteen.** `Track` and
`Reports` are written as `class="cbn"` top-level nav and moved into the
dropdown at runtime, with className rewritten to `cbi`. A source-only count
misses them. Their icons were chosen from the app's own `data-go` map
(`track` → `CardinalEstimates.open` → `calculator`, `reports` →
`openReportsView` → `chart`), not from the labels.


### 698 — the client-page section headings are drawn

All 27 `.projsec` headings. `CardinalIcons` 47 → 51 (`contract`, `ruler`,
`box`, `lock` are new; twenty existing glyphs are reused).

⚠️ **Two mechanisms, not interchangeable.** 17 are static markup and use
`data-cri`; **10 are built as strings at render time** — 9 in the main block,
1 in `cr-pp-script` — and must call `CardinalIcons.get()`, because `hydrate()`
runs at load and never sees them.

⚠️ **8 of the 27 never had an emoji.** They were given icons anyway: a family
where nineteen headings carry one and eight do not reads as unfinished.

⚠️ **A source count of `.projsec` disagrees with itself.** `[^<]*` finds 26,
`.*?` finds 27 — the Location heading has a nested `<span>` and a
character-class scan stops short. That same heading is the runtime one.


### 699 — the page headings are drawn, and `ICO` is declared once

All 15 `h2.viewhead`. `CardinalIcons` 51 → 52 (`chat`).

⚠️ **The DOM has fifteen; a source regex finds fourteen.**
`<h2 id="listTitle" class="viewhead">` puts the id before the class. It is
empty in markup and filled from `LIST_DEFS`.

⚠️ **`ICO(n)` is now declared exactly once, at the top of the main block.** It
had six declarations — five leaked to global scope from non-IIFE module blocks,
and the one 698 added to `cr-hd2-script` was private to that IIFE and dead. Nine
runtime `.projsec` headings had been resolving against another module's copy by
accident. Wrap any of those modules in an IIFE and they would start throwing.
Ordering is asserted: `LIST_DEFS` calls `ICO()` at parse time.

**Three mechanisms place an icon in this app**, and a name is not a contract:
`data-cri` in static markup (swapped by `hydrate()` at load), `ICO()` /
`CardinalIcons.get()` in strings built at render time, and one **raw inline
`<svg>`** on the Schedule Board heading, predating `hydrate()` and left alone.


### 700 — the PO number reads in light mode, and On Hold has its own colour

`.pcpo` was `#c9a2ff` in both themes — **1.79:1** on the light client card.
Now a token pair: `--pc-po` `#c9a2ff` dark / `#6d3fbf` light. **A pair, not a
computed literal**, which is the rule 527 established by breaking it.

`OnHold` was in `STAGES` but in none of the five stage colour maps, so it fell
through to Lead's grey and the two were indistinguishable in a list. It now has
an entry in each: `LJ_SOLID` `#c8862b`, `LJ_INK` `#15171b`, `LJ_SPINE`
`#ff9f43`, `STAGE_COLORS` `#0F9B8E`, `STAGE_INK` `#0B5F57`.

⚠️ **Amber on the leads list, teal on the job banner — deliberately two
colours.** Those screens use different palettes and amber was already spoken
for on the banner. Do not "unify" them.


### 701 — the weather panel is gone from the home screen

Theo: *"Get rid of the weather table altogether. It's not needed."* Gone from
`cr-lr-script`: `wx()`, `wxPaint()`, `wxCached()`, the `WX_*` constants, the
`WX_CODES` map, the load-time call and the markup slot (23,983 → 19,410 chars),
plus 18 CSS rules. **It was the home screen's only third-party data call**
(Open-Meteo, keyless) — the landing now fetches nothing.

⚠️ **Any doc that lists the weather table as an emoji-sweep target is stale.**
There is no weather code left in `cr-lr-script`.

**Two things shipped with it, both consequences rather than additions:**

- **The wordmark is back to full size.** `.cr-lr-head .cr-lr-mark` had shrunk it
  to `clamp(28px,8.2vw,58px)` purely to sit beside the panel — its own comment
  said so. Restored to `clamp(38px,12vw,58px)`; measured at 360/393/430/560
  first (182px of text in a 353px box at phone width).
- **The four course rows stack.** `.tt`, `.sb` and `.n` were `<span>`s at
  `display:inline`, so the first screen read *"Quick InspectionWalk the roof"*.
  **Pre-existing — reproduced unchanged on 684**, found while photographing the
  before/after. Two tells that it was never intentional: `margin-top` is set on
  `.sb` and `.n`, which does nothing on an inline box, and the `.cr-lr-pair`
  tiles directly below use `<b>`/`<small>` and stack correctly. Fixed with one
  scoped declaration — `.tt`/`.sb`/`.n` are about as generic as class names get.


### 702 — the address under the map takes its ink from its own card

`.dbaddr` had been reading `var(--rbe-ink)` (the retail app theme, `<html
data-theme>`) while the card behind it, `.acxsec`, is painted from
`var(--ct-surface)` (`<body data-rltheme>`). Two switches that move
independently, so the pair went wrong in both directions — **1.38:1** with the
app dark and the card light, **1.00:1** the other way, which is the same colour
twice.

Each CRM now takes its ink from the palette that paints its own ground:
insurance `var(--ct-ink)`, community a fixed dark ink (its card is `#fffdf7`
in both themes), retail unchanged from 637. Worst of twelve cells: **14.81:1**.

⚠️ **`--ct-*` is declared ONLY under `[data-rltheme]`** — the Resource
Library's theme, a third switch beside the two in `CLAUDE.md`. Anything reading
`--ct-*` follows the RL toggle, not the app one.


### 703 — the insurance claim screen holds still

`styleMounts()` sets `overflow-y:auto` INLINE on the full-screen mounts and
nothing else. CSS forbids `overflow-x:visible` beside a non-visible `overflow-y`,
so **overflow-x is coerced to `auto`** and the whole screen became a sideways
scroller. The Scope History table (386px in a 349px box) then dragged it.

`#cr-claims-mount{overflow-x:hidden}` pins the screen; the four claim tables
each gained a `.cr-c-xscroll` wrapper so the wide one scrolls in its own box.
**Both halves are required** — pinning alone would clip a column of money.

⚠️ **13 other full-screen views still carry the coercion** (`landingView`,
`cr-estimates-mount`, `cr-pricing-mount`, `payView`, `puDetail`, eight modals).
Not swept: `overflow-x:hidden` clips, so each needs its wide child found first.
See bug class 33.


### 704 — the Supplement Desk has exactly one door

**Insurance hub → TOOLS → Supplement Desk**, emitted by `cr-cth-script`'s tools
rail as `data-go="desk"` and handled by `window.location.href =
'/supplement.html'`. It is a standalone page on the SAME origin as the app, so
the Supabase session carries over (unlike `studio.html`, which has its own
subdomain and its own sign-in). Admin-gated three ways: the UI checks
`is_cardinal_admin`, `api/supplement.js` re-checks server-side, and RLS is the
fence.

⚠️ **There used to be a second card and it never worked.** 668 added an
`<a href="/supplement.html">` to the static `.ins-grid` in
`#cardinalTruthView` — which `render()` overwrites, because it writes
`host.innerHTML` and `host` is `.ins-body`, the grid's own parent. The card was
never on screen once. 679 added the working tile; **704 removed the dead one**.
Do not add a link there again.

⚠️ **The whole static `.ins-grid` is dead** — 0 `.ins-card` reach the DOM. It is
kept as an accidental fallback for a total `cr-cth-script` failure, and its
content is already stale.
### The Community client card (`cr-cc`) REPLACES the project page — it does not extend it

Recorded 10 Aug from the Community audit (`CR_COMMUNITY_AUDIT_2026-08.md`): the
takeover rule `#projectView.cr-cc-own>*:not(#cr-cc):not(#dangerZone){display:none
!important}` hides the entire `.wrap` subtree. **RESOLVED at build 709 (Phase 4):** the first-build community surfaces are
DELETED — `cr-comclient` (bid strip + cream skin) wholesale, both attach rows,
the WO cream anchor path. Their capabilities live on the card (705–709). The
shared `.dbstage`/`#dbPayRow` remain for the other CRMs; `cr-comstage`
survives (its label export feeds the estimate-status toast). A 709 measured
correction: the bid strip was never a stage setter — its buttons only wrote
`checklist.bid` amounts; the one card-reachable Bid-Submitted setter is the
estimate-status sync (Sent → Prospect).
**SETTLED 11 Aug: Theo picked (a) — the black card wins.** The surfaces get
ported onto `#cr-cc` phase by phase, then deleted (roadmap at the top of the
audit doc). **Phase 1, build 705:** the black card's Job Menu now ends with a
direct "Payment Information" tile into `openPaymentsPage()` — the first ported
surface. **Phase 2, build 706:** a Partner & Property section (`#cr-cc-pp`,
`ppSync()` in `cr-cc-script`) between Job Menu and Location — funding partner
with masked roster detail + Attach/Change/Clear, the Properties door
(`openDirectory(pid)`, finally called WITH an id), the attached property, and
the renter line on property-manager jobs. Writes go through the existing
`setPartnerForProject`/`setPropertyForProject` pipeline with a stale-write
guard at these call sites. **Phase 3, build 707:** the Work Orders section
lives on the card too — `CardinalWorkOrders.render(host)` host mode, one
pipeline; the module's string-checklist read/write/delete defects are fixed
(parse via `parseCkAll`, persist via `patchProjectCk`, delete record-first by
path). Until Phase 4 the remaining cream surfaces (bid strip, stage row) are
still hidden-but-live underneath.
---

# Estimates — the three doors, and the AI/job link (builds 714–716, 11 Aug 2026)

*Written after a live walkthrough of the retail CRM on app.cardinalroster.com: a
throwaway signed-in account, a disposable client, the whole Lead → Prospect →
estimate path, then everything deleted.*

## Where an estimate can start

| Surface | Control | Opens |
|---|---|---|
| **Client profile** → Estimates tab | `+ New estimate ▾` (`#pNewEstimateBtn` → `#pEstMenu`) | the six trade templates → `createEstimateOfKind()` |
| | `📄 New Estimate` (`#cr-est-new-btn`, injected by `cr-est`) | the v2 unified editor, blank, prefilled with this client |
| | **`⚡ AI Estimate` (`#pAiEstimateBtn`, 715)** | the AI builder **bound to this client** |
| **Global Estimates page** (`#cr-estimates-mount`) | `⚡ AI Estimate` (`[data-act="new-ai"]`) | `showAICreate()`, unbound |
| | `+ New` (`[data-act="new-manual"]`) | `showManualPick()` → client → blank editor |
| | **`Templates` (`[data-act="templates"]`, 716)** | client picker → that client's Estimates tab with the template menu open |

**The six templates are `EST_TYPES`** — roof · siding · windows · andersen ·
gutters · general — and `createEstimateOfKind(kindKey)` is the single creator.
716 deliberately did **not** add a second template picker: it routes to the
existing one. One pipeline, more doors into it.

## ⚠ An AI estimate is only attached to a job if the session was bound (715)

`/api/estimate` has always accepted `project_id` and `client` and stores
`project_id` on the `ai_estimates` row. **The front end never sent them**, so
every AI estimate was born orphaned — which is what left Send with no address to
default to (the gap 653 half-fixed from the other end). `createSession(project)`
records them when the builder is opened from a profile; `generateEstimate()`
sends them. Opened from the global page with no client, both are `null` and the
estimate is unattached exactly as before — that path is unchanged, not fixed.

⚠️ **`cr-estimates-script` has no `esc()` of its own.** It is an IIFE; the two
`esc(` calls in it resolve to the main block's global by luck, and it defines a
local `esc2` in `showManualPick` for exactly that reason. Build anything new in
that module with `textContent`, or give it a local escaper — do not lean on the
global.

⚠️ **`showAICreate` is assigned straight to `.onclick` by `showList`**, so
argument 1 can be a `MouseEvent`. It takes a session id only when handed a real
string (715); before that it fell through to a fresh session via a localStorage
lookup on the key `"[object MouseEvent]"`.

## The PO badge no longer loops (714)

`cr-po`'s `injectOnProfile()` compared `existing.textContent` (`"PO 1002"`)
against the number `from()` returns (`1002`) — never equal, so it removed and
re-appended the badge every animation frame, ~120 mutations/sec on **every open
client profile**, for as long as it was open. Fixed by comparing against
`'PO ' + po`. **Note there are two unrelated `injectOnProfile` functions** — this
one in `cr-po-script`, and another in `cr-est-script` that injects the gold
New Estimate button. A name is not a contract; grep the block.


---

# Builds 717–719 — the audit log, the estimate buttons, and Places (11 Aug 2026)

## The sign-in log (717) — `audit_sessions`

`auditStart()` records who signed in. Read policy is `is_admin()`; INSERT is
`email = auth.jwt() email`; UPDATE is either. **Never ask for the row back.**
`.select('id')` on the insert makes PostgREST need SELECT on the new row, which
a non-admin does not have, and the whole INSERT is refused — silently, because
the call is deliberately `catch`-swallowed so the log can never interrupt anyone.
That is how the table reached 239 rows without a single rep in it.

The id is generated client-side (`auditNewSid()`, `crypto.randomUUID` with a
`getRandomValues` v4 fallback) so the insert needs no RETURNING.

⚠️ **Anything else writing to a table whose SELECT policy is narrower than its
INSERT policy has this bug.** The tell is `.insert(...).select(...)` — check the
read policy before assuming the write lands.

## The three doors into an estimate, renamed (718)

| Surface | Control | Opens |
|---|---|---|
| Client profile → Estimates | **`＋ From a template ▾`** (`#pNewEstimateBtn`) | the six trade templates |
| | **`📄 Blank estimate`** (`#cr-est-new-btn`) | the v2 editor, empty, prefilled with the client |
| | `⚡ AI Estimate` (`#pAiEstimateBtn`, 715) | the AI builder bound to this client |

Nothing selects these by their text; the labels each appear once.

## Address autocomplete (719) — `cr-gmap-script` + `cr-ac-styles`

**Do not "finish" this migration by switching to `PlaceAutocompleteElement`.**
It is a custom element that replaces the `<input>`, and seven `.value` reads plus
the whole address scanner depend on those inputs existing. The data API
(`AutocompleteSuggestion.fetchAutocompleteSuggestions`) is the deliberate choice.

- `attachSuggestions()` is the live path; `attachLegacyAutocomplete()` is reached
  only when `google.maps.places.AutocompleteSuggestion` is absent.
- The dropdown is a single shared `.cr-acbox`, `position:fixed`, z-index 10700.
  Fixed positioning is not decoration: it is what stops a modal's overflow
  clipping it and `#pwaNav` (9990) trapping it.
- ⚠️ **`acSilent` is load-bearing.** `acChoose()` dispatches `input` so the rest
  of the app sees the new address — and this module now listens to that same
  field. Without the flag it reads its own write as typing and re-opens the list
  on the address just picked. Any new programmatic write to an address input
  needs the same guard.
- Requires **Places API (New)** enabled on the Google Cloud project. Verified
  enabled 11 Aug 2026 (`places:autocomplete` → HTTP 200). If that ever changes,
  the fallback keeps the field working.

## The boot splash (729) — `#crSplash` + `<style id="cr-splash-styles">`

The **first two elements inside `<body>`**, and they have to stay there. Anything
further down the file cannot paint until it has been downloaded, and the whole
point is the window before the file has arrived.

- **What it fixes, measured:** on a weak signal (1.6 Mbps / 300 ms) the document's
  first paint is at 608 ms but it is not fully down until 5,713 ms. For those five
  seconds the app is a **half-painted page** — black ground, red rule, one stray
  strip of unstyled text — which reads as crashed. On LTE the whole load is under
  a second and there is nothing to fix. **There was never a white screen.**
- **Ground `#09090C` is measured, not chosen.** `html` and `body` both compute to
  `rgb(9,9,12)` in dark *and* light mode, so the splash is the document's own
  ground. Ring, spin and inks are `#restoreVeil`'s, verbatim, so the hand-off on a
  signed-in load has no seam.
- ⚠️ **Deliberately single-theme. Do not add an `html[data-mode="light"]` block.**
  `#restoreVeil` is dark in both modes and a signed-in load goes splash → veil →
  app. A light splash would put a flash *into* that path to take one out of the
  rarer signed-out path.
- ⚠️ **No progress bar, and this is a decision, not an omission.** We cannot know
  when the remaining bytes arrive. A percentage we cannot measure is a lie, and
  `gate_729.mjs` asserts none is present.
- **It removes itself on every exit from boot**: `showMain()` (after the veil is
  up), `showLogin()` — which is also where the boot IIFE's own `catch` lands —
  `pageshow` from bfcache, and an **8 s backstop**. A splash that cannot be
  dismissed is worse than the half-painted page it hides.
- `window.crSplashDone()` is the single remover, defined once, asserted. It is
  `position:fixed` and **never writes `body.style.overflow`** — still 13 scroll-lock
  writers, not 14.

## Client contracts — three trades, one pipeline (730)

`#tab-contracts` on a client profile. **`+ New contract` is a trade picker**, not a
single button: Roofing, Siding, Gutters. Each builds that trade's own Construction
Agreement, prefilled from the profile.

| | variable | printed heading | spec sections |
|---|---|---|---|
| Roofing | `ROOF_AGREEMENT` (542) | `ROOFING CONSTRUCTION AGREEMENT` | 13 — decking → roof pitch |
| Siding | `SIDING_AGREEMENT` (730) | `SIDING CONSTRUCTION AGREEMENT` | 11 — removal & prep → stories/height |
| Gutters | `GUTTER_AGREEMENT` (730) | `GUTTER CONSTRUCTION AGREEMENT` | 13 — removal & disposal → access & height |

All three are transcribed from the shipped print masters in `docs/`, section for
section. **If a line is not on the paper form it is not in these bodies.**

- **`CONTRACT_TYPES`** mirrors `EST_TYPES` — `{key:{label,tpl}}`. One creation path,
  `createContractForCurrent(tradeKey)`, asserted defined once. The picker is
  `pEstMenu`'s markup and delegation copied, not a second mechanism.
- ⚠️ **The saved title is `Contract — <Trade> — <client>`, and the order matters.**
  Keeping `Contract` first is why **`isContractTitle` (`/^contract/i`) did not have to
  grow** — and neither did the **six** other sites that inline the same regex:
  `jobFinance()`, the worksheet contract-value key, the overview roll-up,
  `sigApply`'s `setStage('Approved')`, and `renderProjectDocs`' `insp` bucket, which
  is defined by **NEGATION** and silently swallows any contract the predicate misses.
  Titling these `Siding Contract — …` the way estimates are titled would have forced
  all seven to change. **Do not "tidy" the title into trade-first order.**
- **`docKind()` is the one place that did grow** — it returned `trade:'—'` for every
  contract, so the Trade column said nothing. It reads the title's **second segment**
  only: a client named "Siding Supply Co" is not a siding job, and contracts written
  before 730 still answer `—`.
- **Each body points at ITS OWN printed master** for the Terms & Conditions and the
  two 3-Day Notice copies. The T&C differ per trade, and the cancellation notice is
  statutory text under ORC 1345.23 — it is deliberately not retyped in the app.
- `approveAndContract` (approving from the pipeline) still issues the **roofing**
  agreement, because approving carries no trade. It just says so in the title now.

⚠️ **Two separate contract systems exist — do not confuse them.** This one is
`inspection_reports` (HTML documents, the client Contracts tab). The **`contracts`
table** is the AI-estimate → contract lifecycle (`contract_number`, `template`, the
`contract` JSONB blob, `doSend`/`doVoid`/signing from 722). It had **0 rows** as of
build 730.

## The app-wide toast (733) — `crToast` + `<style id="cr-toast-styles">`

`window.crToast(msg, type)` · `crToastOk(msg)` · `crToastErr(msg)` — type is
`'ok' | 'err' | 'info'`. Mounts a `#crToasts` stack to `document.body`.

**Why it exists when five toasts already did:** the five (`cr-estimates`,
`cr-claims`, `cr-coach`, `cr-ess`, `cr-bpa`) are all **view-scoped**. There was no
app-wide one, which is why `showError` wrote into `#bannerMount` — a normal-flow div
inside `#mainView`, while `#projectView` is a **sibling** that `hideAllViews()` shows
after setting `mainView.display='none'`. Measured: errors were visible on **home
only**. **The five are untouched and asserted still 5. Do not "unify" them without
cause** — they work, and they are scoped to their own overlays.

- **Errors do NOT auto-dismiss.** They stay until tapped. This is the point of the
  build: a 4-second visible message replacing a 6-second invisible one is not a fix.
  Successes clear at 4s. `gate_733.mjs` asserts both.
- **`textContent`, never `innerHTML`** — these carry Postgres error strings and client
  names. One of the five existing toasts takes HTML; that trap is not copied here.
- **Placement follows `body.standalone`**, which already reserves
  `calc(64px + env(safe-area-inset-bottom))` for `#pwaNav`. The stack clears the same
  amount, and the gate measures the real overlap rather than trusting the arithmetic.
  Desktop (≥900px) moves it to top-right.
- **`showError()` routes through it** and no longer writes `.banner.err` at all — one
  writer, zero readers. `#bannerMount` keeps its other job as the Local-mode host.
- Stack caps at **3**, newest wins.

⚠️ **`.toolbar #savedFlash{display:none}` under 760px** — the editor's "Saved ✓" is
hidden on a phone. That is why `saveCurrent()` now also toasts.


## The collection → commission toast (734)

Logging a check reads back: `Collection logged — $17,025 · $1,703 commission for Nick Hey`.

**Why this is not as simple as it looks:** the commission is created by
`commission_on_collection` (`AFTER INSERT ON collections EXECUTE make_commission()`),
**server-side**. `miSaveColl` inserts with `.select('id').single()` — it never sees
the commission. So the amount and the rep are recovered by **diffing
`commUi.lastComms` across the `await renderCommissions()` that miSaveColl already
did**, not by asking the database again.

- **Zero extra queries, asserted both ways**: the patch checks `from('commissions')`
  is 5 before and 5 after, and `gate_734.mjs` counts one commissions read across
  the save.
- `commUi.lastComms` is set inside `renderCommissions()` beside the existing
  `commUi.hasColls`. **Do not remove it** — it looks unused from that function.
- **Three silent, correct no-commission cases**, each gated: no `sales_rep` on the
  job · RLS hides another rep's commission from this reader · the user was
  **editing** a collection, which fires no trigger. All three fall back to the plain
  collection line. None is an error.
- Rep names go through the existing `rptRepName()`, so it is "Nick Hey", not an email.

⚠️ **`e2e_mock_supa.js` now models this trigger** (`fireTriggers`, 734). A harness
that cannot create the commission out of band cannot test any of the above.
`__MOCK_NO_TRIGGERS__` opts out. Keep the 10% rate in step with `make_commission()`.


## Empty states (736) — the base `.empty` rule

**Sixteen** `class="empty"` states. They already carried their call-to-action wording;
736 fixed how the box renders.

- ⚠️ **The base rule is light-era.** `.empty{background:var(--paper)…}` and `--paper`
  is `#ffffff`, declared once, no dark twin. On the dark default theme that painted a
  **white card on a near-black page** — with perfectly readable text on it (6.69:1),
  which is why no contrast sweep ever caught it. **The inverse of the usual bug.**
- The dark override is scoped `:root:not([data-theme="rb-light"])`, so **light mode is
  byte-identical** and asserted so. Inks are 726's: `--rbe-empty-bd` / `--rbe-mute` /
  `--rbe-head`.
- ⚠️ **`empty` is a BARE class name and four other components use it as a modifier**:
  `.cr-photo.empty`, `.payrow.empty`, `.projinfo .poPfx.empty`, `.insdocrow.empty`.
  The override is (0,3,0) and out-ranks all of them, so **they are excluded by name in
  the selector**. `gate_736.mjs` proves the override does not reach them. **If you add
  a fifth component that carries `.empty` as a modifier, add it to that list.**
- Every other empty state uses a **prefixed** class (`cr-c-empty`, `pay-empty`,
  `crw-empty`, `pu-empty`, …). Those are separate and untouched.
- **The mark is a CSS mask, not an image** — `DB_ICONS`' own `docs` glyph as a
  data-URI on `::before`, taking `currentColor`. One rule, no call-site edits.
  `-webkit-mask` is listed first for iOS.

### Field validation — phone (739) and email (740)

Two builds, **one convention**, created because the app had none: `.invalid`,
`.field-error`, `aria-invalid` and a shake keyframe were each **0 occurrences**
before 739.

- **`<style id="cr-valid-styles">`** — `.cr-bad` (red border + wash, additive so it
  never fights a module's own palette), `@keyframes crShake`, and a
  `prefers-reduced-motion` opt-out.
- **`window.crValid`** — `phone`, `email`, `isEmailField`, `mark`, `shake`.
- **ONE delegated `blur` listener on `document`, with `capture:true`** — `blur` does
  not bubble, which is the whole reason capture is there. It covers **8 tel fields and
  13 email fields living in ten different modules**, several rendered by `innerHTML`,
  so a new field inherits the behaviour without being wired. **740 added a BRANCH to
  739's listener rather than a second listener** — the count of capturing blur handlers
  in the file is still 2 (the other is `cr-gmap`'s autocomplete).

**The rule both halves share: unrecognised input is FLAGGED, NEVER REWRITTEN.**
`937-555-0101 x123`, `+44 20 7946 0958` and `galen@habitat` all keep their text
exactly and get the red border. A formatter that silently eats an extension is worse
than no formatter. Blank is valid in every one of these fields, because they are
genuinely optional and refusing a blank would block real work.

- ⚠️ **`type="email"` was doing nothing.** It only constrains a *native* form submit
  and every one of these saves through a JS handler. **And the browser's own check is
  looser than people assume — `galen@habitat` passes `checkValidity()`.** `gate_740.mjs`
  asserts that, because it is why the handler-side check matters.
- ⚠️ **Four of the 13 email fields are `type="text"`**, identified by name instead:
  `cr-claims` `adjuster_email`, `cr-sol`, `cr-ci`, and `cr-crew` `contact_email`.
  `isEmailField()` matches `/e-?mail$/i` on `name` / `data-field` / `data-f` / `id`,
  and excludes anything with a real non-text type so a checkbox named `no_email` is
  never touched.
- **One definition of "what is an email."** `crValid.email` uses the same
  `/^[^@\s]+@[^@\s]+\.[^@\s]+$/` the money paths have used since the draws form. The
  four working money-path call sites were **deliberately left alone**; only the one
  weak site was upgraded (`cr-bulk`'s Reassign tested `/@/`, so `nick@` passed — and
  `assigned` is matched against that exact string by the sales RLS policy).

**The fence: `community_partners.contact_email` cannot be saved malformed.**
When a community bid is emailed the recipient **defaults to the partner's
`contact_email`**, so a typo there is a bid that goes nowhere. `save()` refuses it and
returns `null`; the form says why instead of showing the generic "Save failed."
`save()` is exported, so the refusal is in `save()` (the fence) and the message in the
form (the UI) — the same split as **635**'s note on `openEditor`.
**It fires only when the key is present and non-empty, so 712 still holds**: a rep
saving a notes change writes normally and never touches the stored contacts, and a
blank address stays legal. Both asserted.

### Required fields (741)

Six fields carrying the `required` attribute had **nothing on screen to say so** —
cr-pricing `sku`/`name`/`rate`, cr-claims `amount`, cr-cpartners `name`, cr-cprop
`address`. They now carry `<span class="cr-req">*</span>`.

- ⚠️ **The asterisk already existed FIVE ways** before this: `<span class="req">*</span>`
  in cr-nbid / cr-sol / cr-ci (in **three different colours** — red, `#fcd34d`,
  `#f08a90`), a literal `" *"` in label text (cr-nachi ×3, `pfName`),
  `placeholder="Name *"` (`qiNpName`), and `placeholder="…(required)"` (cr-estimates).
  **741 added a sixth only for the six unmarked fields and restyled none of the
  others** — cr-sol's amber and cr-ci's pink are module palettes, and changing them is
  a theming decision, not a validation one.
- ⚠️ **`.cr-req`, not `.req`.** `req` is already four meanings, including cr-shim's
  section badge that reads "Required" / "4 min · 8 max".
- ⚠️ **A derived `:has()` rule was the first design and it is wrong.**
  `label:has(+ input[required])::after` suits `<label>SKU</label><input required>`, but
  the other structure here is `<label>Name<input required></label>`, where `::after`
  renders **after the input** and drops a stray asterisk below the box. Two structures,
  so the mark is placed in the label text.

**`crValid.require(el, msg)`** — marks (`.cr-bad`), shakes (`crShake`), focuses, and
returns `false` so a guard is one line. Null-safe: several of these run on screens
where the field may not be rendered. **Six guards use it**: cr-cpartners, cr-cprop,
cr-estimates, cr-cadj, `pfName`, `qiNpName`.

**⚠️ `#cpForm` and `#cpropForm` now carry `novalidate`, and that is a fix.** Both had
`<input required>` on a natively-submitting form, so **the browser blocked first** and
their own "Name is required." / "Address is required." messages had **never rendered
once** — measured in Chromium, `submitFired === false`. The JS guards were already
correct and already refused; they simply were not reached. `gate_741.mjs` asserts both
halves: **the handler runs** *and* **it still writes nothing**, plus that a filled-in
value still saves.

### Searching by phone number (743)

**Seven** search boxes include a client's phone: `renderHome`, `ljMatches`, `cdMatch`,
`renderInsuranceClientsList` (main block) and `cr-search-script` / `cr-ic-script` /
`cr-ch2-script`. Three more (`cr-estimates`, `cr-eaf`, `cr-bpa`) search name+address
only and are **deliberately untouched**.

- ⚠️ **None of the seven ever looked in `checklist.lead.phones`.** 16 of the 34 clients
  in production keep a phone only there, so searching for those people by number had
  never worked at all. `phoneHay(pr)` reaches `lead.phones`, `lead.homeowner_phone` and
  `lead.renter_phone` as well as the `phone` column.
- **The haystack carries every rendering; the query is not normalised.** Digits, dashes,
  dots, spaces and brackets all appear, so the existing `indexOf(q)` matches whatever is
  typed. **The comparison lines were not touched** — which is what makes the change
  strictly additive. It was also the practical choice: those comparison lines are not
  unique in the file (3 copies each), so normalising the query would have meant 14 edits
  with block slicing instead of 7.
- Digit extraction delegates to **`window.crValid.phone`** (739), leading-1 country-code
  rule included, rather than re-deciding what a phone number is.

**The property that matters is "nothing stopped matching."** `gate_743.mjs` fuzzes 161
query strings across 6 clients against the old and new haystacks and fails on a single
lost match — 0 lost, 14 gained. A gate that only checked "more things match" would pass
even if the change broke searching by name.

⚠️ Short numeric queries (`937`, `01`) now match more rows, because the digit forms are
in the haystack. That is a superset of the old behaviour and is intended.

### Money and dates — the formatters (744–745)

**`crDate(v)` (744)** — one safe parser. 30 columns in this database are Postgres
`date` and arrive as a bare `"YYYY-MM-DD"`; `new Date()` treats that as UTC midnight,
so a date-only value rendered **a day early** in any timezone behind UTC. `crDate`
builds *only* a bare date-only string at local midnight and hands everything else to
the native parser, so it is a **drop-in** for `new Date(v)` — it never returns null and
every existing `isNaN` guard behaves identically. 12 formatters use it; **`commDate`,
`cr-cc` `fmtDay`, `cr-show` `fmtDate` and `cr-crew` `daysLeft` were already correct and
are untouched.**

⚠️ **35 `<input type="date">` values must stay `YYYY-MM-DD`** — that is what the HTML
control binds. Never route an input value through a display formatter.

**`fmtMoney(n, cents)` (745)** — the dominant money formatter, 34 call sites.
The default is unchanged: rounded, `--` for zero, which is *deliberate* on tiles and
reports. **Pass `true` wherever the number names a specific amount** — the nine sites
that do are the three invoice tokens, the two `auditLog('money', …)` entries, and the
four messages that report a figure back to the person who entered it.

- ⚠️ **The second argument matches `money(n, cents)` in `cr-crew-script` (build 556)** —
  including putting **the sign outside the symbol** (`-$500.00`, never `$-500.00`).
  Copy the whole of that function's solution, not just the flag.
- ⚠️ **20 money formatters exist and most are fine.** `cr-adj`'s and `cr-hub`'s
  `money(n)` return no dollar sign **on purpose** — all 9 of their call sites write
  `'$' + money(...)`. Adding one would print `$$34,050`. Only `cr-abc`'s `usd()` was
  genuinely wrong.
- **Rounding on a dashboard is a feature.** `$34,050` reads better than `$34,050.00` at
  a glance. The bug was rounding on documents, not rounding at all.

### Company Documents (746)

Five master contract PDFs listed in `COMPANY_DOCS`, served from `docs/`.

- ⚠️ **`COMPANY_DOCS` lists five documents; `docs/` holds three.**
  `Cardinal_Window_Contract.pdf` and `Cardinal_Gutter_Contract_Fillable.pdf` **404 in
  production** (verified with curl, 12 Aug 2026). Those rows now say "Not uploaded yet"
  instead of offering a dead link — **and start working on their own the moment the file
  is added**, because the check is a runtime `HEAD`, not a hardcoded flag.
- ⚠️ **The probe downgrades a row on a definite 404 and nothing else.** A network error,
  an offline PWA or a slow reply leaves the buttons alone. `gate_746.mjs` kills the HEAD
  request for a document that *does* exist and asserts its row is untouched — hiding a
  real contract whenever the iPad drops wifi would be worse than the bug being fixed.
- **Both links open in their own tab.** Download previously had no `target`, and the
  `download` attribute is **not reliable for a PDF on iOS Safari** — the file opens
  instead, replacing the app in place. **An installed PWA has no back button**, so that
  navigation stranded the user until they force-closed the app. Desktop still downloads
  straight to the Downloads folder; the `download` attribute is retained.

### Print — what is already right, and what is not (audited at 746)

**Theo's item 9 asked for four things. One is already done; three are real gaps.**
Nothing here has been changed — the templates are legal documents and want his eye.

- ✅ **"Hides nav, buttons, search bars" — ALREADY DONE.** Measured under print media on
  the estimate editor: **0 of 508** buttons/inputs/nav/header elements paint, and the
  app page's own `innerText` is empty. There are 18 `@media print` blocks and the
  estimate/contract path prints an **isolated iframe** (`frame.contentWindow.print()`),
  which never contained app chrome in the first place.
  ⚠️ Measuring an element's own `display` is not enough — an ancestor with
  `display:none` leaves a descendant reading `block` while painting nothing. Measure the
  **rect**.
- ❌ **"Logo header on every page" — real gap.** 1 `<img>`, no running header; the logo
  is on page 1 only. Rendered and confirmed visually.
- ❌ **"Forces page breaks between sections" — real gap.** **0** `page-break-*` rules in
  the whole 155 KB agreement. Confirmed visually: the Customer Information table splits
  across pages 1→2.
- ❌ **"No grey backgrounds that waste ink" — real.** The `PROPERTY PHOTO` placeholder
  prints as a **459,580 px² solid grey block** when no photo is attached (`.cover-photo`,
  `rgb(241,241,241)`), plus near-black `th` bars (`rgb(27,27,27)`) and grey body inks
  (`#666` ×9, `#9a9a9a` ×2 — 2.85:1 on paper). Note `@media print` already hides *empty
  photo figures* (`.fig:has(.frame:not(:has(img)))`) — **`.cover-photo` is not covered by
  that rule.**

### Print — what 747 changed

**Two skeletons, not one.** `ESTIMATE_BASE_RAW` feeds `buildEstimate()` (the three
Construction Agreements, the Service Contract, the Invoice, and the siding/window/
gutter estimates); the older `ESTIMATE_TEMPLATE_RAW` feeds the **roof estimate** only.
⚠️ **They share the same CSS tail**, so a file-wide anchor matches twice.

- **The property photo is stripped in `buildEstimate`, not removed from the skeleton** —
  gated on the heading text, so an AGREEMENT or CONTRACT drops it and an ESTIMATE keeps
  it. ⚠️ `isContractTitle` / `isEstimateTitle` / `docKind` are **not** reusable here:
  they test a *saved document's* title, not a template heading, and all three are
  declared **after** `buildEstimate`, which runs at parse time.
- **Estimates gained `.cover-photo:not(:has(img))` on print** — the rule
  `REPORT_TEMPLATE` has had all along. An estimate with no photo attached no longer
  prints a **459,580 px²** grey block.
- **The running header is `position:fixed`, and that is the only thing that works.**
  Measured by counting its colour band per page in the PDF: `position:fixed` = 5 of 5
  pages, `<thead>` = 5 of 5. ⚠️ **`@page` margin boxes are not implemented in Chrome or
  Safari**, so `counter(page)` cannot be used — there is deliberately no "page N of M".
  The browser's own print footer supplies page numbers.
  ⚠️ A fixed header sits in the page **content** box, so `body{padding-top}` is required
  or page 2 onward prints text underneath it.
- **The break classes already existed and were used zero times.** 747 applies them:
  Terms gets `page-break`; and under print, `tr{break-inside:avoid}`,
  `thead{display:table-header-group}`, `h2.sec{break-after:avoid}`,
  `.sign{break-inside:avoid}`. **Deliberately not a break after every section** — that
  would turn a 13-row spec sheet into 13 pages.

⚠️ **Pagination outcomes are not directly assertable.** `gate_747`'s first version
modelled pages as `scrollHeight/1056` and flagged "split rows" — but
`break-inside:avoid` does nothing in continuous layout; it only acts while paginating.
That went 2 red against a correct build. Assert **computed style under print media**
(the rule applies) plus **the real PDF** (what actually lands on each page).

---

## Construction Agreements — tick boxes, not "circle one" (748)

The three Construction Agreements (`ROOF_AGREEMENT_BODY`, `SIDING_AGREEMENT_BODY`,
`GUTTER_AGREEMENT_BODY`) carry **76 clickable tick boxes** where they used to carry
**25 `[circle one]` / `[circle all that apply]` text prompts** you could not circle.

**No new mechanism was written.** Everything this uses already shipped:

| Piece | Where it already lived | Since |
|---|---|---|
| `.cbx{cursor:pointer;font-size:13pt;user-select:none;}` | `ESTIMATE_BASE_RAW` — the Agreements' own skeleton | before 748 |
| `wireCheckboxes(doc)` | called from `openEditor`'s frame `onload`, once | before 748 |
| `serializeFrame()` stripping `data-cbx` | the save path, so a reopened doc re-wires | before 748 |
| live examples | `GUTTER_BODY` size boxes, `ANDERSEN_BODY` series boxes | before 748 |

**The three behaviours, all pre-existing in `wireCheckboxes`:**

- `data-group="x"` → **radio.** Ticking one clears every other box in group x.
- no attribute → **independent toggle.** This is "[circle all that apply]" — roof
  flashing locations and extra structures, gutter miters.
- `data-val` → the gutter-size boxes, which also rewrite the description via
  `applyGutterSize()`. **Deliberately not used in any Agreement.**

Group prefixes are per document: `r*` roof, `s*` siding, `g*` gutter.

⚠️ **`.opts` spans (`data-opts="decking|layers|pitch"`) are NOT checkboxes and must
not become them.** They are the `collapse()` auto-fill from the roof inspection, and
its regex `<span class="opts" data-opts="KEY">[^<]*(?:<(?!/span>)[^<]*)*</span>` stops
at the first `</span>` — a box inside one truncates the match and kills the fill.

⚠️ **Every box sits inside a `contenteditable` cell.** `table.meta td:not(.k)` is in
`EDITABLE_SELECTOR`, so `lockTemplate()` puts a caret where the click lands. It works
(`e.preventDefault()`), but it is the reason `gate_748.mjs` drives a real browser and
does a hit-tested mouse click rather than trusting the markup.

⚠️ **A ticked box is plain text (`\u2611`) in the saved HTML** — that is how the state
persists. Nothing writes it to a column; the contract document IS the record.

**Saved contracts written before 748 keep their `[circle one]` text.** Only newly
created ones get boxes.

**Row 10 "Ventilation" was left as plain text**, because it carried no circle prompt
in the template — the only lettered row in the roofing spec sheet without boxes.

---

## The numbered house diagram — roofing agreement only (749)

`ROOF_AGREEMENT_BODY` carries a `<figure class="roofdiag">` directly above the numbered
Project Specifications table. **It is the printed master's own illustration**, extracted
from `docs/Cardinal_Roofing_Contract.pdf` (page 1, image xref 30), not a drawing — so the
contract on the iPad and the one in the truck show the same picture.

| | |
|---|---|
| Source | `docs/Cardinal_Roofing_Contract.pdf` p1, xref 30, PNG 1172×840, placed 218×156 pt |
| Shipped as | greyscale JPEG q84, 760 px wide, 96,877 bytes → **129,195-char data URI** |
| Displayed | `max-width:3.6in`, centred, `break-inside:avoid` |
| Print | 346 px ≈ **211 dpi** |
| Cost | a saved agreement is **281 KB** (the logo alone was already 139,982 chars) |

**The callouts map 1:1 onto the numbered rows below the figure**, which is the whole point
of putting it there: 1 decking · 2 roof deck protection · 3 drip edge / gutter apron ·
4 ice & water barrier (three places) · 5 valley metal · 6 starter shingles · 7 shingles ·
8 flashing · 9 extrusions · 10 ventilation · 11 ridge cap / hip cap. Items 12 (existing
layers) and 13 (roof pitch) are counts rather than places and have no callout on the
master either.

⚠️ **Roofing only, and that is measured.** `Cardinal_Siding_Contract.pdf` and
`Cardinal_Gutter_Contract.pdf` were opened: both carry only the Cardinal logo and the BBB
badge. There is no siding or gutter diagram to port.

⚠️ **The `.roofdiag` CSS lives in `ESTIMATE_BASE_RAW`, so it is present in EVERY priced
document** — same as `.cbx`. That is one skeleton working as designed, not a leak. **Test
for `<figure class="roofdiag">`, never for the bare string `roofdiag`** — the latter went
2 red against a correct build.

⚠️ **It must never become a photo slot.** `wireCoverPhoto()` claims `.cover-photo` and
`wirePhotoFrames()` claims `.fig .frame`, injecting a file input and an upload button.
`.roofdiag` deliberately collides with neither, and sits outside `EDITABLE_SELECTOR` so a
rep cannot type over or delete it.

⚠️ **Sizing is a per-DOCUMENT cost, not a per-file one.** `serializeFrame()` stores the
whole document HTML per saved contract. Measure the logo's existing data URI before
growing this one.

---

## Colour dropdowns on the roofing agreement (750)

Three colour fields on `ROOF_AGREEMENT_BODY` are `<select class="crsel">` instead of
free-text `.ph` boxes: **item 7B shingle colour** (`data-crsel="occ"`) and **item 3A/3B
drip edge + gutter apron** (`data-crsel="trim"`).

| List | Source | Rule |
|---|---|---|
| OC shingle colours | `window.CardinalColors.list()` → the module's existing `oc_colors` query | hidden excluded, `sort_order` kept, discontinued badged |
| Aluminium trim | `TRIM_COLORS` constant | **a starting list, not gospel** — Theo's pick when told none existed |

⚠️ **`oc_colors` still has exactly ONE reader.** The dropdown goes through the OC
module's accessor, not a second query — asserted in `patch_750` and `gate_750`. Add
the accessor, never a parallel `from('oc_colors')`.

⚠️ **A `<select>`'s value is a PROPERTY and does not survive `cloneNode(true)`.**
`serializeFrame()` saves contracts by cloning, so the `change` handler writes the
**`selected` attribute** onto the chosen option and strips it from the rest. Without
that the colour is lost on save and nothing in the DOM shows it was ever picked. Any
future form control added to a document must do the same.

⚠️ **Saved option lists are frozen on purpose.** `wireColorSelects()` fills a select
only when it is empty, so a signed contract keeps the colours it was offered rather
than restating today's catalogue.

⚠️ **`contenteditable="false"` on every select** — they land in editable `<td>`s
(`table.meta td:not(.k)`), the same trap 748 hit.

**Item 5 Valley metal is still free text** — same trim palette, but outside what was
asked for. One line to add if Theo wants it.

---

## The full-screen photo viewer — one viewer, seven callers (751)

`cr-ri-script` owns the only full-screen image overlay in the app. **Do not build a
second one.**

```js
window.CardinalResourceImages.open(src, caption)                 // 6 original callers
window.CardinalResourceImages.open(src, caption, {               // 751
  actionLabel: 'Open client',
  onAction: function(){ openProject(pid); }
})
```

With `opts` it renders a bar: **‹ Back** and **`actionLabel` ›**. Without `opts` the bar
is hidden — which is how the Resource Library, Punch & Repairs and the lightbox keep
working untouched.

⚠️ **The overlay is a SINGLETON.** `ensureZoom()` builds it once; every later `open()`
reuses that node. **Every open must reset the action bar**, or a photo opened from the
gallery leaves its "Open client" button on the next Library figure, pointing at the
wrong client. This is the regression most likely to be reintroduced.

⚠️ **`zoom.onclick = close` — any click on the backdrop closes.** That is deliberate and
six callers rely on it. Anything interactive added inside must `stopPropagation()` and
call `close()` itself, reading any state it needs **before** close clears it.

⚠️ **Photo Activity's grid tap opens the viewer, and falls back to `openProject`** only
when there is no image or no viewer. The old behaviour — jumping straight to the client —
was the bug Theo reported: there was no way to look at the photo.

**Touch targets on this overlay are ≥44px** (close 44×44, Back 78×44, action 121×44),
measured as rendered rects at 390px with touch emulation.

---

## The 44px touch-target floor — `cr-touch44-styles` (752)

**One block, at the very end of `<body>`, is the entire pass.** Every rule carries the
measured before-size from `walk751.mjs`. If a control is under 44px, its fix belongs in
THIS block, with its measurement — never scattered into module stylesheets.

**The mechanism is `min-width`/`min-height`, and that is load-bearing.** The offenders
are sized by id-scoped `width`/`height` rules a class selector cannot out-specify — but
min-* are different properties that never compete in the cascade (used value =
max(width, min-width)). That is why the block wins with plain class selectors and zero
`!important`, and why every module stylesheet stayed byte-identical.

⚠️ **The block must remain the LAST `<style>` in the document** (asserted in
`gate_752`): its same-specificity rules win by order.

⚠️ **`.pu-box` is deliberately absent** — it measures 22×22 but already carries a
44×44 `::after` hit box from `cr-punch2-styles`. **A rect-based audit cannot see
pseudo-element hit areas**; check `getComputedStyle(el,'::after')` before declaring a
small control an offender.

⚠️ **Printed documents are out of scope by construction**: they render in the
`#reportFrame` iframe, a separate document that app CSS cannot reach. The 15px contract
tick boxes print exactly as before.

**Instrument notes** (all cost a red against a correct build): `elementFromPoint`
answers null outside the viewport — scroll first; the seeded harness paints the landing
module over the home strip, so tap-through claims there are dishonest; Playwright's
`screenshot()` hangs "waiting for fonts" under the mock — use CDP
`Page.captureScreenshot`.

Unmeasured module screens (Pricing, Coach, Partners, Showcase, Crews directory) have
their own add-buttons (`.cr-p-tool-btn`, `.cr-k-btn`, `.cr-cp-addbtn`, `.cr-sh-btn`) —
**not covered by this pass**; walk them before extending the census.


---

## Header menus anchor to their buttons (753)

`#navMenu` (burger) and `#newMenu` (+) drop from their button's **left edge** and clamp
on-screen against their real rendered width after `display:block`. Mobile (≤640px)
keeps the sheet rules.

⚠️ **History**: `cr-menu-styles` pinned `#navMenu{left:auto/right:10px !important}` from
the era when the Menu button lived at the RIGHT of the old masthead; cr-hd2 (416) moved
the button left and the pin silently beat the click handler's inline position for ~340
builds (inline `right:1021px`, computed `right:10px` — measured). **Do not re-pin the
menus in CSS** — the handlers own position; the stylesheet owns width/scroll/max-height.

## The header follows your CRM — `data-crm-head` (754)

**Two CRM attributes on `<body>`, different consumers:**

| Attribute | Written by | Means | Consumed by |
|---|---|---|---|
| `data-crm` | `skin()` (view-derived `crmNow()`) | what the PAGE is | page grounds, PIPE_SKIP, module gates, theme-toggle float, footer hide |
| `data-crm-head` | `skin()` (`crmHead()`: view > open client's claim type > sticky portal) | what the HEADER is | all header chrome (.site tokens, bar, ribbon, banner, --bn*), home routing, switcher highlights, left-rail accent, `openLeadForm` default |

**Do not "unify" them.** The single-attribute version was built and measured first:
`body[data-crm=insurance]{background:var(--ct-bg)}` repaints shared screens' grounds and
white headings go unreadable. The split is the feature.

**Two header-located rules deliberately stay on `data-crm`** — the insurance dark-toggle
hide and `body:not([data-crm=insurance]) .cr-ins-theme`: theme controls follow the page
they theme, or shared screens would show two theme buttons.

`CardinalHeader.crmHead()` is exported beside `.crm()`. Migrated selector census: **26
occurrences**, asserted in `gate_754.mjs`.

## Per-CRM banner pills — `paintCrmPills` (755)

The Contacts and Leads pills in `#crBanner` are **slots** (`data-cr-slot="0"/"1"`),
re-labelled and re-routed per `data-crm-head`:

| CRM | slot 0 | slot 1 |
|---|---|---|
| retail (and production/sales) | Contacts → client directory | Leads → Leads & Jobs |
| insurance | Clients → `showInsuranceClients()` | Claims → `crOpenClaims()` (app-level, history-wrapped) |
| community | Partners → hub, partners tab | Bids → hub, bids tab |

Community deep-links go through `CardinalCommunityHub.show()` +
`CardinalCommunityHome.tab(k)` — the hub's own pane mechanism. **Do not add
per-CRM pills as NEW elements** — the swap reuses the two existing spans
precisely to avoid duplicate entrances (the 417 class). New routes live in the
same `ROUTES` map (`insclients`, `claims`, `partners`, `bids`).

`#leadsView`'s subtitle reads "All CRMs" as of 755 — it has no CRM facet and
never had one; the old "Retail only" label was measured false.

## The header outranks the tool screens — `cr-mounthead-styles` (756)

The five module mounts — `#cr-claims-mount`, `#cr-pricing-mount`,
`#cr-estimates-mount`, `#cr-coach-mount`, `#cr-adjusters-mount` — sit **below the
header at every width**, `top:var(--headh) !important; z-index:60 !important`.

⚠️ **`!important` is mandatory**: `styleMounts()` writes
`position:fixed; inset:0; z-index:200` as INLINE styles, which outrank every
non-important declaration.

⚠️ **Do not re-gate this on `body.cr-lnav-on`.** That class is desktop-only, and
gating it there is exactly what hid the header on every phone from 561 to 755
(BUG_CLASSES 41). The desktop rule still exists and still owns
`left:var(--lnav-w)` — that one *is* device-specific and stays gated.

`.cr-pme-exit` (the mounts' floating Home) sits at
`calc(var(--headh,110px) + 10px)`; `--headh` already includes the safe-area
inset, so there is no separate mobile case.

## One home destination — `CardinalHeader.goHome()` (756)

**Every control that means "take me home" calls `goHome()`**, which reads
`crmHead()` and lands on Cardinal Truth / the Community hub / the retail
dashboard. Callers: `#cr-hd2-home` (the gold house), `#cr-home-btn` (floating),
and `crCloseAll()` + `cr-pme`'s own fallback (the tool screens' Home).

**Do not add a fourth copy of the ladder** — before 756 there were two, and the
other two controls just called `showHome()` and landed on retail from every CRM.

Each branch tears down through `hideAllViews()`, so **leaving a tool screen
closes the tool screen**. `showCardinalTruth()`, `showInsuranceClients()` and
`showResourceLibrary()` were converted to call it at 756; `#landingView` is still
hidden by hand because it is deliberately absent from `hideAllViews()`.

## One Home button (757)

`#cr-hd2-home`, the gold house in the header bar, is **the** Home control. It is
present on every screen including all five tool screens (756), and it routes
through `CardinalHeader.goHome()`.

**Retired at source in 757** — do not re-add either:

| Retired | Was | Why it went |
|---|---|---|
| `#cr-home-btn` | floating in `#navWrap` beside the portal chip | one row under the gold house, same job. `cr-hd2-styles` had already declared it `display:none` at 416/417; its module beat that with an inline `display:inline-flex` for ~340 builds |
| `#cr-pme-exit-btn` | floating "Home" on each tool panel | sat just under the gold house once 756 made the header visible there |

**Kept on purpose**: `Escape` closes the open tool screen (cr-pme, not duplicated
anywhere), `crCloseAll()` (two other modules call it), and `cr-home-cleanup`'s
`updateHomeBtn()`, which already no-ops when the button is absent.

Their stylesheets (`cr-home-btn-styles`, `cr-pme-styles`) were deleted with them.
Dead references remain in `cr-print-styles`, `cr-touch44-styles` and
`cr-home-cleanup-styles` — harmless selectors that can never match, left rather
than surgically edit three long minified lines for no behavioural gain.

## Photo Activity is CRM-aware — `phCrm` (759)

Opening Photo Activity preselects the CRM you were standing in
(`CardinalHeader.crmHead()`), and a chip row (`#phCrmChips`, reusing the global
`.ljchips`/`.ljchip`) switches between **All / Retail / Insurance / Community**
with a count on each. The subtitle (`#phScope`) states the active filter.

- `project_photos` has **no CRM column** — the CRM is derived from the joined
  project via `projClaimType()`.
- **An untyped job counts as retail**, matching `crmNow()`/`crmHead()`, so the
  three buckets always sum to the total shown in the All chip.

## `projPhone(pr)` — the one phone resolver (759)

`{ digits, pretty }`. Declared at depth 0 beside `projHomeowner()`, so it is a
genuine global. Order (copied from `phoneHay()`, 743):
`projects.phone → lead.phone → lead.homeowner_phone → lead.renter_phone →
lead.phones[].v`, normalised through `crValid.phone()`.

⚠️ **11 of 34 production projects keep the number ONLY in
`lead.homeowner_phone`** — any feature reading `pr.phone` alone is invisible for
a third of the book. `ck.contacts` is deliberately NOT consulted: it is unused
in production (0 of 34 rows), and `dbSwitchPrimary` promotes a contact **into**
`projects.phone` anyway.

**Only the Production dossier's Call button uses it so far.** Seven other sites
still hand-roll `String(pr.phone||'').replace(...)` — repointing them is a known
follow-up, listed in OPEN_ITEMS.

## The Exterior Designer — `cr-des-styles` / `cr-des-script`, `window.CardinalDesigner` (761)

Theo, 12 Aug: an AI exterior home designer — *"This is a sales resource in front
of clients… I can already do this on gemeni, just want to look more professional
doing it in the vision suite."* Photograph a house, pick materials, and the SAME
photograph comes back wearing them — before/after under a drag slider.

- **Doors**: a Designer tile on the Vision hub (`data-go="designer"`), and a
  `.cr-lr-show` row beside Showroom on the ordinary landing (≥820px gate;
  phones use the hub). Registered in `hideAllViews()` (class-shown, own
  `close()`), `navRestore('designer')`, and the `__crNav` wrap — PLUS `open()`
  records `navSetView('designer')` itself, because the central wrap runs on a
  400ms timer that can fire before the LAST script in a 4.2MB document has
  parsed (measured: same artifact, wrapped on one run and not the next;
  navSetView's double-push guard makes the two paths compose).
- **Surfaces**: roof from `oc_colors` — hidden excluded (the Shasta White rule)
  AND discontinued excluded: the Designer offers what Cardinal can order,
  unlike the Colors wall, which badges history so an old roof can be
  identified. Different jobs, different filters, both deliberate.
  Siding/trim/gutters/windows come from small curated palettes in the module —
  colour suggestions, not product claims.
- **Engine**: `api/design.js` — the first image-GENERATING route in the app
  (the 534-era "no image generation in this app" fact retires here). Signed-in
  gate (a sales tool, deliberately not admin-only), 5MB cap, pinned surface
  vocabulary, server-pinned prompt wrapper (same house, same geometry, only
  the listed surfaces change), ladder `gemini-3.1-flash-image` →
  `gemini-2.5-flash-image` with the settled 1.2s 503 pause, and `{probe:true}`
  listing which image models the deployed key can actually reach — OPEN_ITEMS'
  one unverified thing, closed the way it recommended. No OpenAI fallback on
  purpose (vendor decision settled 1 Aug). ~$0.067/image.
- **The fence** (CONTRACTOR_VISION_SUITE, presentation-only): every render is
  badged AI CONCEPT on screen and BURNED into the saved JPEG (`burnMark()`).
  Saved designs live in `design_renders` + the `designer/` prefix of the photos
  bucket (`design_renders.sql` — all staff read/insert-own, owner-or-admin
  delete) with NO join to project_photos, reports, claims or CompanyCam.
- Gallery is shared team-wide; delete selects the id back (the silent-204
  lesson). `gate_761.mjs`: 18 green · 15 red on the v760 negative control.

### 762 — Studio White, full screen, house first (same session)

Theo's picks off six rendered options: the Designer is now **single-theme
Studio White** (the first LIGHT Vision surface — warm paper, red accents, all
literals), **full-bleed** (the `body.cr-lnav-on` framing rule is deleted; no
header, no left nav, and `cr-des` joined the 694 theme-toggle exclusion list so
the floating switch no longer hovers over it), **house-first** ≥900px (sticky
hero stage ~746px + a 396px picker rail; stacks below 900px), and **showroom
voice** — no "AI" anywhere a client reads: tag `AFTER · CARDINAL DESIGNER`,
badge `DESIGN`, burned mark `CARDINAL DESIGNER · VISUALIZATION`. The images
are still AI-generated and the internal record still says so (`via`, banner,
docs). `gate_762.mjs`: 23 green · 5 red on the v761 control.

## Production + Punch-Outs (builds 766-772) — REPLACED the 393/603 board

| Feature | Where | Notes |
|---|---|---|
| Production screen | `cr-pb-styles` + `cr-pb-script`, `#cr-pb`, `window.CardinalProduction` | Three panes in one view: home / cal / list. Five boxes: Needs ordered · Ordered · Scheduled · Punch-outs · Closed repairs. Back goes up ONE level, never straight Home. |
| Full calendar | the `cal` pane | Month grid, NAMED chips (build/punch/drop/closed), day sheet, "Needs a date" = Curtis's dispatch queue. Absorbs the dashboard's mini production calendar — one calendar per concept. |
| The punch-out card | `cr-pk-styles` + `cr-pk-script`, `#cr-pk`, `window.CardinalPunchCard` | **THE** punch detail screen. Four entry points route here: Production, Punch & Repairs (`openDetail`), the client profile tab, and `CardinalPunchProfile.openItem`. |
| Field SOP checklist | `punch_items.steps` jsonb (`punch_steps.sql`) | Trade templates (roofing/siding/gutters), steps that refuse to tick until a note is written, manager can add/remove/reorder. `template` column records the seed. |
| Guided photo slots | the card | Overview · Close-up · Cleanup · Material · Final. Feeds the existing 5-photo close gate. Remove pip on filled slots. |
| Supplement flag | the card | Files extra scope as its own URGENT item on the same job + notifies the office. **No money fields** — pricing stays in the office tools. |
| Notifications | `notifyAssignee` (cr-pb), `notifyAssigned`/`notifyClosed` (cr-pk) | File/assign notifies the owner; close notifies the office. Never yourself, never for unassigned. Chat stays @-only. |
| Materials ordered | `checklist.materials_ordered_at` + `_by` | Written from the Materials tab (`saveCkPatch`) and from the board's list (`patchProjectCk`). Answers the "Materials?" chip. |
| Closed repairs | `buildActivityEvents()` | A closed punch-out is NOT deleted — it becomes the client's repair history. |

**Roles**: manager card = admins + **Curtis** (Scottie's boss, dispatches the punch-outs). Field mode =
everyone else in production. Field keeps the full messenger, photos, checklist ticking and close; it loses
reassign, the schedule picker, step editing and the urgency toggle.

**Fences held**: no money anywhere on Production · no photo GPS · quick-tick close kept · one calendar per
concept · no new body observer · no 14th scroll-lock writer (the card uses `overscroll-behavior:contain`).

## Build an estimate from ABC Supply's catalog (build 774)

| Feature | Where | Notes |
|---|---|---|
| `+ ABC Supply` | `cr-est-script` items head, beside `+ From Library` and `+ Custom` | A **third source on the SAME picker**, not a second picker. `openPicker(mode)` takes `'library'` or `'abc'`; the sheet retitles, re-placeholders and grows a Search button. |
| Remote search | `abcSearch()` → `CardinalABC.search()` | Runs on **Enter or the button only, never per keystroke** — every press is a paid round trip to ABC. The library half still filters as you type; `oninput` is gated on the mode. |
| Tap to add, priced | `abcPick()` → `CardinalABC.price()` | Lands a line item carrying ABC's branch price, the item number, the description and the stocking UOM. |
| `abc_item` on the line | the pushed line object | The ABC item number rides along so a future purchase order knows what to actually order. Nothing reads it yet — it is deliberate forward wiring, and it is why the seam exists at all. |
| Failure never blocks | `abcPick()` | A price error **still adds the line, at $0**, with ABC's own sentence in an alert. A rep mid-estimate in front of a client types the number off a quote and carries on; an account problem must not strand the estimate. |
| No account set | `abcCfg()` | Says *open Suppliers and set your Ship-To and Branch* instead of returning a 401. One place to configure, named in the message. |

**The seam**: `window.CardinalABC` now exports `search`, `price` and `cfg` (via `Object.assign`, so `open`/`close`
survive). Both wrap the **same `api()`** the Suppliers screen uses — one code path, so tonight's six fixes apply
here for free and a future fix cannot drift between the two.

⚠️ **The contrast trap caught this build too.** `+ ABC Supply` first shipped `#2a6b3c`, which is **3.06:1** on the
editor's dark ground — under the 4.5 floor for 10.5px bold. Fixed the way its own neighbour already does it: base
rule keeps the light-ground green, `cr-nvl-styles` carries the dark twin, exactly as `.add-custom` does
(`#8f1620` → `#f0a3a9`). `#78c98e` was picked by arithmetic at **9.87:1** to match `.add-custom`'s 9.84:1, so the
two buttons read at equal weight. **The contrast check is now IN `gate_774.mjs`**, so it cannot come back quietly.

`gate_774.mjs`: **27 green · 24 red on the 773 control**. The three that pass on the control are deliberate
regression checks (the old `CardinalABC.open` survives, the editor still opens, Library mode still says Library).

## CompanyCam photographs into the Photo Album (build 777)

| Feature | Where | Notes |
|---|---|---|
| `From CompanyCam` button | `#galCcBtn`, album toolbar (`galleryView`) | **Admin-only, set on every `openGalleryMode`** — api/companycam 403s everyone else, and a button that 403s the reps is worse than no button (the rccGate rule). Hidden in Inspection Photos mode. NOT in `enforceAlbumButtons()`'s un-hide list, on purpose. |
| Picker panel | `#galCcPanel` + `cr-galcc-styles`, above the pae tabs | Light card (the `#galXferMenu` precedent), every colour a literal. Opens seeded with `currentProject.address` (name as fallback) and runs the search itself; results from the previous client are cleared by a `galCcFor` project-id check. |
| Search | `galCcFind()` → `/api/companycam {action:'list'}` | The same index-first search the report picker uses (473/496) — address, job name or crew, across all ~60k photos. |
| Foreign-job guard | `galCcForeign()` | Marks picks whose `project_name`/`project_address` don't look like this client's property, and `galCcAdd()` asks before copying them in — these land permanently in a client's album, so the 486 guard was kept, not dropped. |
| Import | `galCcAdd()` → `{action:'fetch'}` per photo → `addGalleryFiles(files, metas)` | **The album's own pipeline, not a second one**: same 1600px canvas re-encode (EXIF/GPS stripped by construction), same `GAL_MAX` room check, same status line, same reload. Sequential fetches (CompanyCam publishes no rate limits — politeness is structural). Crew captions land in `project_photos.caption`, truncated at 500. |
| One-way door | `/api/companycam` unchanged | List + fetch only, internal photos refused server-side, bytes never come from CompanyCam's CDN, CompanyCam is never written to. |
| Reload fix | `photoDb.listByProject` select | **`section` and `caption` are now selected back** — both were written by the 211-era pae module and then dropped on every re-list, so tabs and captions reset on reload. Confirmed against production columns before shipping. |

**Signatures that moved (both optional-param only, all callers unchanged):** `photoDb.add(projectId, dataUrl[, extra])`
spreads `extra` into the insert (and the localStorage row); `addGalleryFiles(files[, metas])` passes `metas[i]` through.
**Fences held:** no new full-screen view (widget inside `galleryView`) · no new `document.body` observer · no 14th
scroll-lock writer · GPS never crosses (re-encode + explicit-field inserts, asserted in `gate_777.mjs`).

## Select all in the CompanyCam picker (build 778)

| Feature | Where | Notes |
|---|---|---|
| `Select all` / `Clear all` | `#galCcAllBtn` → `galCcToggleAll()` | One control, two jobs — it offers the move you have not made. A **partial** tick still offers Select all (finishing is the useful move, not starting over). Hidden when the grid is empty. |
| Cap warning up front | `galCcToggleAll()` | If more are ticked than `GAL_MAX - currentPhotos.length` allows, it says so **before** the Add press rather than after N fetches. |
| The album Back re-renders the overview | `galBackBtn` handler | **The bug Theo hit**: the gallery was the only client sub-page whose close never called `renderOverview()`, so the profile's Photos tile kept whatever number it was painted with on entry. `dbCloseTo()` has always done this for payments/tasks/docs/appointments. |
| Legible AI-caption failures | `inlineAiCaption()`, `paeImageDataUrl()` | Three failure paths (storage read / the API / the save) each name their step and point at the manual route (double-tap to type one). **Instrumentation, not a fix** — the underlying failure is still unidentified. |

## The roofing agreement matches the printed master (build 779)

| Feature | Where | Notes |
|---|---|---|
| Two-column spec sheet | `.specgrid` in `ROOF_AGREEMENT_BODY` + the estimate stylesheet | 13 numbered red-ruled sections plus Extra Structure, in the master's order and column split, with the house cutaway in the right column beside the items it points at. **One column under 640px** — a phone is not a Letter page. |
| A box on every lettered option | `.cbx[data-group="rdk"]` ×6, `[data-group="rvt"]` ×2 | Decking types A–F and the ridge vent's 1/2 printed as plain letters before. Grouped rows stay exclusive; flashing and extra structure stay multi-pick, as on paper. |
| Shingle **Style** dropdown | `data-crsel="style"` → **`CardinalColors.lines()`** (new export) | The OC hub's own `LINES`, filtered to `ready !== false`. A line added to the colour wall reaches the contract with no second edit — the 750 precedent, where the colour dropdown reads `list()`. |
| **Brand** dropdown | `data-crsel="brand"` | `Owens Corning` + `Other (see notes)`. **No competitor is named** (`OC_BRAND_RULES`), and a rep matching an existing roof is not blocked. |
| Quantity dropdowns ×6 | `data-crsel="qty"` | Layers to remove, pipe boots, skylights, box/turtle vents, power vent, turbine — 0 to 13+. |
| Decking prefill | the roofing-checklist prefill in `createReportFrom`'s template pass | **Ticks the matching box** by `data-val`, because 750's `collapse()` regex stops at the first `</span>` and cannot cross nested checkbox markup. Layers and pitch keep `collapse()` — the master leaves both as blank lines anyway. |

## Estimates: the count and the publish prompt (build 780)

| Feature | Where | Notes |
|---|---|---|
| The Estimates tile counts rows | `#dbEstN` in `renderAcxOverview()`, filled from `CardinalEstimates.loadForProject()` | It counted estimate-titled **documents**, so drafts were invisible and two estimates read as **0** while the box listed both. 654 fixed this shape on the legacy `#jaGrid` tile and never reached the one that renders. **Navigation count, not money** — `indexMoney`'s `SENT_EST` filter is untouched, asserted in the gate. |
| The publish prompt tells the truth | `cr-ess-script` publish hook | It promised to "move the pipeline forward" on a job already at Prospect, where `syncStageFor()` correctly does nothing. It now computes the outcome with the same `rank()` guard and says either *"X moves to Prospect"* or *"The pipeline stays at Prospect"*. |
| The Sent write is visible, and audible when refused | same | Toast + `refreshSavedList()` + `renderOverview()`; the UPDATE carries `.select('id,status')` so a refusal is an **error**, not a silent no-op, and says the document was still created. |


## The showroom door renders no CRM (build 805)

| | |
|---|---|
| Where | `showMain()` in the main block; `cr-lr-styles` for the CSS half |
| Trigger | `location.hostname` starts with `showroom.`, or `?vision=1` |
| Effect | `#landingView` (the Vision hub) is the entire screen. `mainView` is not shown, `showLanding()` and `reload()` never run, so **no client data is fetched**. |
| Hardening | `body[data-cr-vision="1"]` + a stylesheet `!important` hides `header.site`, `#pwaNav` and `#navWrap`. An inline `display:none` does **not** hold — five call sites restore it. |
| Untouched | `app.cardinalroster.com`, asserted identical on 804 and 805 by `gate_805.mjs` |

⚠️ **This stops the CRM being SHOWN, not being DOWNLOADED.** A showroom tablet still receives the whole
4.4 MB file. Only a separate `showroom.html` removes the code — `OPEN_ITEMS`' Option 3.

⚠️ **Do not restore the `window.CardinalLanding.isVisionHost()` lookup in `showMain()`.** That object is
defined ~22,000 lines later in the file and is reliably `undefined` when `showMain()` runs on a session
restore. Measured with a probe, not inferred.

---

## Build 806 — the librarian runs on Claude (`api/librarian.js`)

`api/librarian.js` is the Resource Library's assistant. At 806 it moved from Gemini to
**`claude-opus-5`** via `@anthropic-ai/sdk`. **The JSON it hands back to `index.html` is
unchanged, field for field** — that is the contract, and `gate_806.mjs` proves it by running
the old route and the new route against the same model output and diffing what each emits.

**What went away, and why it is not coming back:**

| Removed | Was there because |
|---|---|
| the four-rung ladder — `gemini-3.6-flash` ×2 → `gemini-3.5-flash` ×2 → `gpt-4o-mini` | the free Gemini tier 503'd about one call in four. A second provider quietly answering roofing-code questions is worse than an honest error |
| `OPENAI_API_KEY` | the third rung. **This route no longer reads it.** Other routes still do — `caption.js` has the same ladder |
| "Respond with ONLY raw JSON, no markdown fences" as a *hope*, and the ```-strip behind it | the shape is now enforced by `output_config.format`. The strip was a latent corruption bug: any answer whose `body` legitimately contained a fence would have been mangled before `JSON.parse` |

**What is deliberately unchanged:** the Supabase session gate, the scope fence (reference
material only — no clients, no job paperwork), the `~~photos` exception of 471, the `~~stack` /
`~~flow` / `~~bars` / `~~pitch` diagram vocabulary, the 510 marker-spacing rule, the citation
rules, the `sources` sanitiser of 446/512, and the `belongs:false` refusal path.

**Shape of the request now:** the standing brief (`RULES` + the writing brief, or `RULES` +
`SHAPE`) is the **`system`** block and carries `cache_control:{type:'ephemeral'}`; the volatile
half — the library outline and the actual question — is the **user turn**. Splitting it that way
is what makes the prefix cacheable. `output_config.effort` is **`medium`**: it is the latency
lever, and thinking is the reason to be on this model at all. Raise it to `high` if answers get
sloppy; that is the one knob.

⚠️ **`ANTHROPIC_API_KEY` must be set in Vercel env or this route 500s** with a message naming
the variable. `GEMINI_API_KEY` is still needed by `caption.js` / `organize.js` / `analyze.js` /
`sol.js` and must not be removed.

⚠️ **One narrowing, on a path that has never carried traffic.** Gemini swallowed any mime type;
Claude reads PDFs and photographs. Uploading anything else to the librarian now gets a 400 that
says to save it as a PDF or paste the text. Measured before narrowing: **all 32 `library_items`
rows are `kind='note'`** — 21 written by the AI from a typed question, 11 seeded. **Zero files or
images have ever gone through this route.**

**It was priced before it was switched, on real traffic:** 21 real questions, 5,803 chars in and
2,221 out on average, ≈**$1/month** at the observed rate and $7.25/month at ten questions a day.
Cost was never the constraint. `scripts/librarian_measure.mjs`-style measurement ran the *shipped*
handler with a stubbed transport, so the sizes are what the route really sends, not an estimate.

---

## Build 807 — the Exterior Visualizer (`visualizer/index.html`), and the death of `cr-des`

**The AI Exterior Designer of 761–762 is gone.** Not disabled — removed: `api/design.js`
deleted, its `vercel.json` entry removed, and the `cr-des-styles` + `cr-des-script` blocks cut
whole out of `index.html` along with all five wirings (`hideAllViews()`, the `navRestore()`
case, the `__crNav` wrap, the `BLACKOUT` list, the hub handler). **35,420 characters removed.**
A dead module that still registers in `hideAllViews()` is exactly the buried thing the prime
doctrine warns about.

### It is a SEPARATE APPLICATION, and build 805 is the reason

`visualizer/index.html` contains **no CRM code at all** — asserted, with the same test run
against `index.html` as its control (7/7 markers trip there, 0 here). Build 805 proved a
hostname check inside one big file separates nothing: the code still ships to the tablet and
one missed branch paints the pipeline on a customer-facing domain. There is nothing here to
miss.

It is a **folder** so it can become the root of its own Vercel project. Until that exists it is
served by the main project at **`/visualizer/`**, which is what makes it reachable today. Both
tiles that used to open the old designer (the Vision hub tile and the showroom rail) route
through **one** handler, which now goes to `window.CR_VISUALIZER_URL || '/visualizer/'` — moving
it to its own subdomain is that one line.

### The three screens, and why they are three

| | |
|---|---|
| **Prep** | at the office. Pick the house photograph, pick materials per surface, queue the combinations. |
| **Review** | a person looks at every render before a customer does. `approved` starts **false** and only this screen sets it true — the same rule The Walk runs on. |
| **Present** | at the kitchen table. **Approved renders only**, already made, so a tap is instant. The queue bar is not rendered here at all. |

That split **is** the settled decision "pre-render before the appointment". A Generate button
in Present would undo it.

### Contracts, measured not assumed

- **Roofing is `oc_colors`; everything else is `materials`**, whose `category` CHECK excludes
  roofing so the two catalogs cannot disagree about a shingle. `oc_colors` has **no prompt
  column** — it is the brand reference the Colors hub renders — so the roof prompt is
  **composed in the browser** from the colour's own recorded facts and **frozen into the job**.
  A render can always be traced to the exact words that made it.
- **`source_path` is `project_photos.storage_path`.** Checked before building on it, because
  CLAUDE.md records a photo-signing change that shipped completely inert against this exact
  column: **223 of 223 rows have it**, all under `projects/`.
- **The job row names four fields and only four** — `project_id`, `source_path`, `selections`,
  `created_by`. `created_by` must be the signed-in email or RLS refuses the insert.
- ⚠️ **The GPS fence is asserted here too** — schema, worker, and now the front end. No
  coordinate travels with a job. **Do not "complete" that row.**
- Signed URLs, never public ones, and **never written to a row** — they expire.

### Sign-in

Its own `storageKey: 'cr-viz-auth'`, `persistSession`, `autoRefreshToken`. Studio and the CRM
both use the supabase-js default key (derived from the project ref); on a shared origin three
apps would fight over one session. **This is the answer to Theo's "Studio keeps logging in"
complaint for the new app only — Studio itself is untouched and still asks.**

### Gate

`gate_807.mjs` — **33/33 green**, and **6 red on a mutant** with three planted defects (no
private storage key, Present showing unapproved renders, `created_by` dropped).

⚠️ **Two assertions in it were passing vacuously and are worth knowing about.** The surface
pickers live inside closed `<details>`, so `innerText` returns "" for all of them — the test
meant to prove a hidden colour is never offered was reading an empty string and passing on
anything. And the GPS-fence regex was written `/\b…\b/` inside a **plain regex literal**, where
`\b` is an escaped backslash, not a word boundary; it could never match. Both now read the DOM
and the fence check carries a **self-test that plants a coordinate and requires a catch**.

### Not yet true

**Nothing renders until the Spark is switched on** (`spark/VISUALIZER_SETUP.md` §1–4). Queued
jobs sit at `queued` until then, which is correct behaviour, not a fault. This build could not
be verified end to end and was not claimed to be.

---

## Build 808 — the Visualizer says why a render is waiting

807 shipped a grey `queued` chip with nothing behind it. Theo queued two renders within ten
minutes of it going live and had to ask me to run SQL to find out why nothing happened. **The
rows were correct** (`attempts 0`, `claimed_by null`, no error — exactly what "the Spark is not
running" looks like); the screen was simply silent about a state it already knew.

`#vzWait`, above the Review list. Three cases, told apart from the job rows themselves:

| condition | what it says |
|---|---|
| queued > 3 min, **no job ever claimed** | the render machine has never connected · nothing is lost · the command to start it |
| queued > 3 min, **`claimed_at` set somewhere** | last picked up on \<date\> — asleep, not absent |
| queued < 3 min, or nothing queued | **nothing** |

The middle row is why `claimed_at` joined the `design_jobs` select. "Never set up" and "set up
but asleep" need different answers, and a banner that cannot tell them apart gives the wrong one
half the time. The third row matters as much: a render queued thirty seconds ago is not a fault,
and a banner that cries wolf gets ignored. **The worker claims within seconds of a poll, so three
minutes is a very safe floor.**

`schedule()` also backs a stalled queue off from **6s to 30s** — no point asking the database ten
times a minute about a queue nothing is listening to.

**Contrast computed, not eyeballed:** 10.25:1 body, 12.81:1 lead, **11.95:1 even if the banner's
own background never paints** (the 448–449 failure mode, checked deliberately).

⚠️ **`contrast.py` scores against WHITE by default and called this ink a 1.67:1 failure.** Wrong
ground — the Visualizer is single-theme Blackout with no light mode. The real pair was computed
and then confirmed in Chromium against the **composited** ground. Do not take that script's bare
output as a verdict on a Blackout surface.

`gate_808.mjs` — **16/16 green, 14 red on the 807 file from `main`** (a real previous build as
the control, not a mutant).

⚠️ **That control crashed on its first run and printed nothing**, which reads exactly like a
quiet pass. `ratio()` assumed two colour strings; on 807 `#vzWait` does not exist, so it threw
`undefined.match` and took the process down — and piping to `tail` masked the exit code.
BUG_CLASSES 37, inside the gate itself. It now returns null and the check fails with "no banner
to measure".

## Builds 809–818 — the Exterior Visualizer becomes usable

Ten builds, one session, all merged and deployed. 807 shipped the queue and 808 explained its
silence; this span is what it took to make a render worth looking at and a screen worth trusting.
Full narrative in `cardinal_build_log.md` under **809–818**.

| What | Where | Note |
|---|---|---|
| **Photograph fitted to FLUX's band** (1280px long edge, multiple of 16) | `spark/visualizer_worker.py` → `fit_for_flux()` | Runs BEFORE `segment()` so masks match the source dims. A 43 KB source is far under the band FLUX.1 Fill holds detail in |
| **Per-job seed** — `seed_for(job_id, surface)`, SHA-256 of the job id | `visualizer_worker.py`, `spark/inpaint_api.json` | Makes "render again" mean something. The KSampler is found by `_meta.title` = `CARDINAL_SAMPLER`; ComfyUI renumbers node ids on edit |
| **Colour-first roof prompt**, first sentence only | `visualizer/index.html` → `roofPrompt()` | `oc_colors.description` carries marketing copy ("top sellers nationally") a diffusion model cannot draw |
| **The spec-book shell** — surface rail · searchable catalog with sticky brand headers · stage · render rail | `visualizer/index.html` | Theo's pick: option 3 as the floor, backfilled with option 1. Only his brands: OC (roof), Mastic / CertainTeed / Exterior Portfolio / Norandex (siding), Andersen / WinCore (windows) |
| **Delete a render** | render-card menu | ⚠️ `design_renders.job_id` is `ON DELETE SET NULL` — **the render row goes first**, or the job delete orphans it into the gallery |
| **Render again** on a finished job | `#vzQueue` | Only correct because 809 varies the seed. A **queued** duplicate is still refused |
| **CompanyCam as a photograph source**, admin-only | `#vzCCBox`, `api/companycam.js` | The tab is unhidden only when the route answers — its visibility IS the permission check. Asks `prefer:'original'`; **EXIF stripped in the browser before upload** |
| **A render must belong to a job** | `sum()` + the queue handler | One photograph made TEN invisible jobs in 13s. The insert is pushed into `jobs` optimistically — the duplicate guard reads that list |
| **The stage agrees with the button** (818) | project-change handler → `clearStage()` | Changing the job clears the photograph — **except a CompanyCam import, which survives**, because it belongs to no job. The empty strip now offers CompanyCam rather than only naming what is missing |
| **Storage sweep** | `spark/sweep_visualizer.py` | Dry run by default; `--min-age-hours` protects an import that has not been rendered yet. Goes through the storage API — a SQL delete removes the index, not the object |

**Not done, and not claimed:** no render has used a CompanyCam import at full resolution; there is **no stale-claim recovery** (a job
claimed by a worker that dies stays `running` forever); ~60 unreferenced files (~20 MB) are still in
`photos/visualizer/` awaiting a sweep run.

### Two engines (822) — `design_jobs.engine`

| Feature | Where | Notes |
|---|---|---|
| **Exact colour \| Sharper**, per render | `#vzEngine`, `var engine` | **Spark is the default deliberately.** A wrong colour is obviously wrong and gets thrown away; a render that quietly repainted the customer's siding is the one that reaches a kitchen table |
| **Spark** — segment, then LAB recolour in the mask | `spark/visualizer_worker.py` | Hit the OC hex at **drift 2–4 of 255** on four consecutive jobs, measured on delivered pixels. **Cannot** paint outside the mask. Free. Weakness: the segmenter can miss a roof plane |
| **Gemini** — one image-to-image press | `api/design.js` | Sharper, ~2s, never misses a plane because it never segments. Weakness is the opposite and is **not fixable from here**: it repaints surfaces it was not asked to touch |
| **The enumerated hold list** | `SURFACE_HOLD` + `ALWAYS_HOLD` | Every unselected surface named, per request. Six always-locked clauses — metal roofs, framing/crop/aspect, window and door counts — each one an observed failure, not a precaution |
| **The engine fence** | `claim_design_job()` | Filters on `engine`, so the worker and the browser cannot race to write the same `render_path`. `requeue_stale` **fails** a stale Gemini job rather than requeuing it |
| **A Gemini job runs in the BROWSER** | `runGemini()` | `/api/design` gates on the caller's own session. Writes the same two storage paths the worker does — the gallery never learns there are two engines |
| **`stalled()` is Spark-only** | `stalled()` | The "wake the Spark" banner is a lie about a job no worker will ever claim |
| **No `achieved` on a Gemini render** | `runGemini()` | It takes words, not a hex. Absent is honest; an invented drift is not |
| **`align_check.py`** | `scripts/` | ALIGNED / SHIFTED / RECOMPOSED + a geometry verdict — whether a generated render can be composited back through our masks. `--selftest`: six pairs, **four must fail** |

⚠️ **Black Sable does not discriminate between the engines.** Near-black is nearly impossible to get
wrong and the Spark scored drift 2 on it too. Judge them on chromatics — Evergreen Mist, Driftwood,
Sedona Canyon.

**Not verified by eye:** the Gemini path has never run against the real key (`POST {"probe":true}`
answers whether it has image models); the enumerated hold list **narrows** the containment failure
and does not close it — a prompt is a request, not a constraint; the composite that would make it
one is unbuilt, pending an alignment number.

### A surface the render did not change (823) — `achieved._skipped` + the mask overlay

| Feature | Where | Notes |
|---|---|---|
| **"Not changed: Siding"** on the job card | `notChanged()` → `drawJobs()` | The render finished `done`, uploaded, no error — and never touched the siding. **The only record was a log line on the Spark box.** Amber, not red: nothing failed |
| **The reason, in the box** | `drawSkip()` → `#vzSkip` | `not_found` → *reshoot that elevation*; `no_hex` → *that swatch carries no colour*. **Two reasons, because they tell a rep to do different things** — the old single list threw that half away |
| **`achieved._skipped`** | `spark/visualizer_worker.py` | `{surface: reason}` beside `_worker`. An underscore meta key, **not a new column** — the convention was already on the row, and it removes a migration that would have had to land before the worker |
| **`skip_reason()`** | worker, module level | Extracted out of `run_job`. Order is load-bearing: **no mask beats no hex**, or a gutter that is not in the photograph gets reported as a swatch problem |
| **"Show what it found"** | `drawFound()` → `#vzFound` | The stored masks, overlaid per surface. Catches the PARTIAL find — main roof yes, garage no — which is not a skip and so nothing else reports it. **The worker has uploaded these since the first build; this file read them only to DELETE them** |
| **No canvas in the overlay** | `drawFound()` | The masks are cross-origin signed URLs; reading their pixels taints it. Two blend modes instead: mask `multiply` inside a tinted layer, layer `screen` over the photograph |
| **`achieved` is read at all** | `refresh()` select | It was never in the select list. The column has existed since the `achieved` migration |

⚠️ **Absence means UNKNOWN, never "nothing was skipped."** A Gemini job never segments; a worker
older than `wb-2026-08-15.4` never wrote the key. Both report **nothing** rather than promising
everything landed — a confident false claim is worse than the silence this build removed.

⚠️ **`isolation:isolate` belongs on `.wrap`, not `.found`.** Isolation stops a group blending with
its backdrop, and the backdrop is the picture. On `.found` the layers screened against transparent
black and covered the photo — Chromium measured **rgb(9,9,9)** where **rgb(48,48,48)** was correct.

⚠️ **The overlay tints are NOT the material colours**, deliberately. Five hues chosen only to be
told apart from each other on a photograph of a house. A Driftwood grey wash over a grey roof
answers nothing.

**Not verified by eye:** the overlay is proven in Chromium against synthetic masks and has never
been over a real house. And this makes a skip *visible* — it does not make the segmenter find more.

### Solo a surface, and an honest Gemini failure (824)

| Feature | Where | Notes |
|---|---|---|
| **Tap a legend chip to solo that mask** | `soloFound()` / `applySolo()` | All five at once cannot say WHICH mask is wrong — screened tints compound, and overlap is where the eye is least reliable. Tap again for all |
| **`.flay.off` is `display:none`** | `.cmp .found .flay.off` | Not an opacity fade. A faded layer still screens over the one you are reading |
| **The legend opts back into pointer events** | `.cmp .found .fkey` | `.found` is `pointer-events:none` so the wipe stays draggable. Without `pointer-events:auto` the chips draw, hover and do nothing — BUG_CLASSES 16 |
| **`finishReason` on the Gemini path** | `pickImagePart()` + `noImageMessage()` | `IMAGE_SAFETY` (with *"common on photographs of real property"*), `PROHIBITED_CONTENT`, `RECITATION`, `MAX_TOKENS`, `SPII`, `BLOCKLIST`. An unknown code degrades to the code; **no candidates** is its own message; a normal `STOP` points at the probe |
| **The model's own words win** | `noImageMessage()` | A text refusal outranks any sentence written here |

**✅ The deployed `GEMINI_API_KEY` HAS image model access.** Settled 15 Aug by Theo's
first Gemini render: HTTP 200 after 8 seconds of real work, then no image and no text.
Not a missing model, not a bad key — the model declined to hand one over.

⚠️ **`achieved` drift is measured INSIDE the mask and validates nothing about the mask.**
A render whose siding mask had taken the upper roof scored **drift 3**. Quote drift only
as *"within the mask"* — see `BUG_CLASSES.md` class 47.

---

## Satellite estimate — `#tab-measure`, `cr-sat-script` + `api/measure.js` (838)

An instant, **advisory** roof size for a client's address, from Google's Solar API.
Lives as its own `matcard` on the Measurements tab, between Measurement Values and Roofr.

| Thing | Where | Note |
|---|---|---|
| The card | `#tab-measure` markup — `#satGo`, `#satMount`, `#satCount` | **Not** `#tab-overview`, so the allow-list trap does not apply. Asserted by `harness_838.js` |
| The module | `<script id="cr-sat-script">`, `window.CardinalSatMeasure.run()` | ~7 KB. **No stylesheet block** — every class it uses already exists and is already themed |
| The route | `api/measure.js` | Signed-in gate (the `/api/librarian` pattern). Geocode → fence → `buildingInsights:findClosest` |
| The key | **`GOOGLE_SOLAR_KEY`** in Vercel | ⚠ A SECOND key. Server-side, no referrer restriction, **Solar API + Geocoding API** enabled. The `/api/config` browser key is referrer-restricted and cannot be used here. Unset → 503 that says so |

**What it returns:** total squares, area ft², facet count, predominant pitch, and the full
per-facet pitch breakdown. `areaMeters2` is the **sloped** surface ("accounting for tilt,
not the ground footprint"), so no pitch multiplier is applied and applying one would
double-count.

**What it deliberately does NOT return: lineal feet.** `buildingInsights` gives a bounding
box per segment, not a polygon, so ridge / hip / valley / eave / rake cannot be derived and
are not guessed. That is most of why a Roofr or Hover report still costs money.

### The fences — do not remove any of these

- **It never writes `checklist.meas`**, and `aerialMerge()` is not called from the module.
  That field feeds the Construction Agreement, the crew work order and the Supplement Desk.
  A $0.01 satellite estimate must not become indistinguishable from a field measurement.
  Asserted at runtime by a write-recording Supabase mock, not only by grep.
- **It persists nothing at all** — no DB write, no cache. Google caps Solar Data caching at
  30 consecutive days; storing nothing means the question cannot arise.
- **The wrong-state fence** (100 miles of Dayton). Measured, not theoretical: of 42 real
  addresses, two geocoded to *San Francisco* and *Oklahoma City* because the row has a
  street with no city. Refusing beats confidently measuring a stranger's roof.
- **Google's `partial_match`, non-HIGH imagery, and unmodelled roof share are surfaced**,
  never swallowed. `wholeRoofStats` "may not include the entire building", so the share of
  footprint Google could not model is reported separately rather than folded into the total.

### Coverage, measured 16 Aug 2026

All 42 `projects` addresses geocoded and point-in-polygon tested against Google's published
coverage GeoJSONs: **27 HIGH · 2 MEDIUM · 0 BASE · 0 uncovered** of the 29 that resolve.
Montgomery County is fully inside the 0.1 m/pixel aerial tier. **Coverage is not the
constraint — address quality is:** 13 of 42 rows do not geocode at all, and several carry
Indiana `464xx` ZIPs where Ohio `454xx` was meant.

### The cross-check

If the job already has squares on file, the panel shows the delta and flags a disagreement
≥25%. A Hover parse that read a siding total as a roof total is the failure `api/hover.js`'s
own header warns about, and nothing was watching for it before this.

---

## Address Check — Settings → `cr-addr-script` (839)

Every client address the app cannot place on a map, with the reason, and a tap to the record.

| Thing | Where |
|---|---|
| Entry | Settings → **Check client addresses** (`data-set="addrcheck"`) |
| View | `#addrCheckView` — an ordinary `.wrap` view modelled on `#auditView`, **registered in `hideAllViews()`** |
| Module | `<script id="cr-addr-script">`, `window.CardinalAddrCheck.open/scan/verify` |
| Remote check | `/api/measure` with **`check_only: true`** — geocode + wrong-state fence, no Solar call |

**Two layers.** Local = `addrLooksIncomplete()`, **the 679 rule, reused not copied** (asserted
`=== 1` app-wide). Remote = the Verify button, one Google geocode per address.

Measured over the 42 real rows: local catches **5**, Verify catches **10 more** it cannot
structurally see. The remote pass is the only thing that finds an address which *looks*
complete — a valid-looking ZIP for the wrong state passes every string test.

### Rules

- **Writes nothing.** It finds records and hands you to the client page; the existing pencil fixes them.
- **A network failure does not flag a record** — the row is left for the next Rescan.
- **RLS scopes it** — admin sees all clients, a rep sees their own. No extra gate.
- **No scroll-lock writer, no body observer, no stylesheet block.**

⚠️ **The app has two geocoders.** The Location card uses **Nominatim**; this screen's Verify
uses **Google**, which is much better at messy input. Expect Verify to report fewer bad
addresses than the 13/42 recorded at 838 — that is the geocoders differing, not a bug.

---

## Quick Inspection geocoding — Google first, Nominatim fallback (840)

`qiGoogleGeo()` + `qiReverseGeocode()` + `qiSearchAddr()`, main block.

| | |
|---|---|
| Reverse (drag the pin → address) | Google `geocode/json?latlng=`, `formatted_address` with a trailing `, USA` stripped |
| Forward (type an address → pin) | Google `geocode/json?address=` + **`components=country:US`** |
| Fallback | Nominatim, unchanged, in both — reproduces the pre-840 address shape exactly |
| Key | the browser key from `/api/config` via `CardinalMaps.loadConfig()` |

**Measured over all 42 `projects` rows before switching: Nominatim 29/42, Google 40/42.**
Google also corrects typed ZIPs (`46417` → `45417`). Its one regression is a win —
`948 Huron` → `ZERO_RESULTS`, where Nominatim answered San Francisco.

`components=country:US` exists because without it `921 Testing Way` → **Test Way, United Kingdom**.

### ⚠ Two things that will silently undo this

1. **Geocoding API must be on the key's API restriction list.** `api/config.js` prescribes
   that list; it named three APIs and not Geocoding until 840. Narrowing it back does not
   error — the pin just falls back to Nominatim and nobody is told. Grep `qiGoogleGeo` first.
2. **The key is not referrer-restricted** (measured 16 Aug: server-side calls with no
   `Referer` returned OK on Geocoding, Places and Static Maps). Restricting it is required
   and overdue — see `api/config.js`'s header.

### Not changed

**The Location card has used Google since 636** — it paints a Static Maps `<img>` and Google
resolves the address inside the URL, so there is no geocode round trip at all. **`upgradeNearbyRow()`
(the Nearby sort) still uses Nominatim** on purpose: it caches geocodes in `localStorage`
permanently and Google's terms cap that at 30 days, so moving it needs an expiry first.

## Crew Dispatch (build 841) — `cr-disp-styles` + `cr-disp-script`, `window.CardinalDispatch`

A full-screen Production view: a **read-only week grid** of every crew's booked work orders.
Rows are crews under **trade bands**; columns are build days (**Mon–Sun**, Sunday shown only when
worked or when today is Sunday). Only crews with work this week show; **idle crews collapse** per
band. Scheduled jobs with no crew sit in a **Needs-a-crew rail** (Habitat first). Tap a job or an
unassigned client → `openProject()`, where the existing **build-555 Work-Order picker** assigns a
crew. **Mono+Red** palette, `--disp-*` tokens both themes; sticky crew column + band labels. **No
money** — the `crew_work_orders` read never selects `amount`. Opens from **Menu → Production → Crew
Dispatch** (`ROUTES.dispatch`, auto-hidden by `resolveHide` if the module is absent). Registered in
`hideAllViews` (class-clear), `navRestore` (`dispatch`), the `__crNav` wrap, and `BLACKOUT`. Gate:
`scripts/render_dispatch841.mjs` (18 assertions, both themes, 840 negative control). Repairs band +
owner lanes and in-grid assign are build 842.

### Crew Dispatch — Repairs band (build 842)
Adds a **Punch-outs & Repairs** band (peer to the trade bands, red label) to the dispatch grid: a lane
per assignee from `punch_items.assigned_to`, **Curtis cyan / Scottie violet** (owner tokens), others
steel, Unassigned last. Scheduled repairs (`scheduled_at`) land on their day as red chips; unscheduled
show a red "N open" backlog badge on the lane. Crew rows stay crew-only. Tap → `openProject()`. Band
class is `dband repband` (renamed from `rep` to free `.rep` for the chip). Gate: `render_dispatch842.mjs`
(25 assertions, both themes, 841 negative control).

### Crew Dispatch — assign in place (build 843)
Tapping a **Needs-a-crew** chip on the dispatch grid opens the build-555 crew picker prefilled for that
job (`openWorkOrderPicker(project)`), instead of routing through the profile. The grid closes first
(the picker modal is z-index 210, below the grid). Backward-compatible — the profile's New-work-order
button still calls `openWorkOrderPicker()` with no args. Gate: `render_dispatch843.mjs` (29 assertions,
both themes, asserts the picker is a real global, 842 negative control).

### Crew Dispatch — re-crewing (build 844)
Reassigning a crew (New work order → a different crew for the same trade) now **supersedes** the prior
work order rather than duplicating it: `createWorkOrder` marks prior active same-trade `crew_work_orders`
rows `superseded` before inserting the new one, and the profile/production read filters superseded out.
The grid already ignored superseded, so it shows only the current crew. SQL first — the status CHECK
constraint was widened to allow `superseded` (`crew_work_orders_add_superseded_status.sql`, applied to
production). Gate: `gate_844.mjs` drives the real `createWorkOrder` with an 843 negative control.

### Work Orders — a button beside the job section dropdown (build 846)
On an open client, `#woQuick` (a ladder-icon **Work Orders** button in `#navWrap`) sits next to the
section dropdown `#jobMenuSel`. It calls the same `showTab('workorders')` the dropdown option does — a
second door to the existing tab, no new pipeline. `setHeaderJobMenu(on)` shows/hides it in lockstep with
the dropdown, so it only appears inside a job. **Phone exception:** the dropdown is hidden on ≤560px by
the client-band rule and the Job Menu has no Work Orders tile, so `#woQuick` (not covered by that rule)
is the phone's only header path to Work Orders. Gate: `render_woquick846.mjs` — 24/24 at 1194px and
390px (hidden→visible, icon hydrated, click opens `#tab-workorders`, no header overflow), RED against 845.


## Offline-first (builds 864–873) — the app works with no signal
A read cache (service-worker `DATA_CACHE`, network-first, logout-cleared) plus a write **outbox**
(`CardinalOutbox` in `cr-outbox-script`, IndexedDB) that each data-layer chokepoint routes to when
offline or on a networkish error. Optimistic in-memory apply + full-value idempotent queue + flush on
reconnect; `reload()`/`db.get()` overlay still-queued edits so a stale offline refresh can't revert them.
Covered surfaces: **reads** (864), **punch saves** (865), **photos** (866), **Team Directory** (867),
**client/job profile** — stage/contact/notes/checklist via `pdb.update` (868), **documents** — reports/
contracts/work orders via `db.update` (869). Durability: **coalescing** of same-target edits (870),
**sign-out clears the outboxes** so nothing crosses accounts (871), **`storage.persist()` + storage-full
warning** (872), and a four-state **sync indicator** — offline / waiting / syncing / "all synced" (873).
Chokepoints are one-per-concept; RLS refusals still surface immediately. **Offline CREATE of new
numbered records (estimates / community partners) is deliberately NOT built** — see the settled decision
in HANDOFF (17 Aug).

## Team alerts by text + a test button (builds 874–875)
`api/notify.js` fans a team alert to **push + email + SMS**, each best-effort and independent.
⚠️ **That sentence was written at 874 and was not true until 1126** — it held for email against SMS,
and not for push against either. Three sites answered a push problem by abandoning the whole request
before the email or SMS work ran: an unset `VAPID_PRIVATE_KEY`, a failed `web-push` import, and a
refused `push_subs` query. All three now degrade push alone. `push_error` + `env.push` report it, the
way `sms_error` + `env.sms` already did. Gate: `harness_notifyindep1126.mjs` (GREEN 19 / RED 12 on
1125). SMS via
Twilio is gated on `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN`/`TWILIO_FROM` (like email on `RESEND_API_KEY`);
recipient phones come from `team_profiles`, E.164-normalised by `normPhone()`, de-duped; the response
reports `texted` + `env.sms` (presence only, no keys). Build 875 adds **"Send a test alert to myself"**
(`#testAlertBtn`, under Phone Notifications) — fires all three channels to the current user ONLY and shows
a per-channel readout, the fastest way to confirm the Resend + Twilio setup end to end. Email/SMS require
their Vercel env vars (and a Verified Resend domain / approved A2P 10DLC) to actually deliver — see HANDOFF.

### The Owner Console (build 895) — `#cr-owner` / `window.CardinalOwner`, ADMIN ONLY

Theo's owner-level dashboard for things outside any one customer. Reached from **Menu → Admin →
Owner Console** (the Admin section only exists for admins; `open()` also refuses a non-admin, and the
two tables are `is_cardinal_admin()` in RLS). Full-screen `#cr-owner` view, display-shown at z-index
9500, registered in `hideAllViews()` / `navRestore` (`case 'owner'`) / the `__crNav` wrap. "Daily
Brief" editorial style Theo picked from three mockups: cream `#f5f2ec`, Georgia serif, cardinal red;
every colour a literal (no tokens), no `body.overflow` writer (overscroll-behavior:contain).

Phase 1 = three modules, `<style id="cr-owner-styles">` + `<script id="cr-owner-script">`:
1. **Today's Top 10** — `owner_tasks` (title/note/done/position). Quick-add, tap to check, × to delete;
   open tasks numbered first, then done (struck).
2. **On the horizon** — the tax/compliance calendar computed from a static JS config each open (never a
   stored row, so it can't go stale): next quarterly estimated tax (1040-ES Apr/Jun/Sep/Jan 15), annual
   return (1040 + Sch C, Apr 15), 1099-NEC to subs (Jan 31), Ohio BWC true-up + sub coverage (Aug 15) —
   each with a countdown, red inside 30 days, amber inside 60. Plus owner-added obligations
   (`owner_items` kind='obligation'). Carries a "confirm exact dates with your accountant" note.
3. **Renewals & Expirations** — `crew_docs` rows carrying an `expires_on` (COI/W-9/license, newest per
   crew+kind, status + countdown) plus owner-added renewals (`owner_items` kind='renewal').

Tables `owner_tasks` / `owner_items` (`owner_console_schema.sql`, applied, `is_cardinal_admin()` RLS).
Gate `render_owner895.mjs` (Chromium, 20 assertions, negative-controlled). **Phase 2 = money + quick
reminders (modules 4-6), not yet built.**

**Build 896** made owner-created entries editable: tap a task, obligation or renewal to edit its title/note (and date, for items) inline — Save/Cancel, Enter/Escape. The tax calendar and crew certificates stay read-only.

**Build 897** added a **Reminders** section (module 5): add a reminder with an optional date and a repeat of none/weekly/monthly/yearly; tap to edit, check to complete a one-time or roll a repeating one to its next date. Table `owner_reminders` (`is_cardinal_admin()`). Modules 4 (Money) and 6 (Vault) remain.

**Build 898** wired reminder delivery: a **Ping me** toggle on a dated reminder includes it in the daily digest email (`api/digest.js`) on the day it's due — due-today (any repeat) or an overdue one-time; undated and overdue-repeating reminders never ping. Rows show "pings you" when on.

**Build 899** added **The Ledger** (module 4): a private admin-only book of money owed and advanced — loans taken (crew/industry/bank), sales draws, money lent — each account with a running balance and a dated payment log, a net-position line, settle/reopen, and inline detail. Tables `owner_ledger` + `owner_ledger_txns` (`is_cardinal_admin()`). Draws are manual, structured to later recoup from commissions.

**Build 900** added **The Vault** (module 6 — the console is now complete): a private, admin-only store for key business documents (EIN letter, insurance, licenses, formation, banking), grouped by category, each with an optional expiry countdown. Upload/open (signed URL)/delete. Files live in `photos` under an admin-only `owner-vault/` prefix (`owner_docs` table is_cardinal_admin(); `owner_vault_storage.sql` carves the prefix out of the general photos read, Studio-style). **All six Owner Console modules shipped (895-900).**

**Build 901 — lead-assignment notifications.** When a lead is assigned to a rep (a new lead created with them on it, or an existing job reassigned to them) they get a notification via `notifyTeam` (push/email/text, per their settings). Rep only; self-assignments are skipped. Wired at the Create Lead form and the client-page reassign dropdown.

**Build 904 — ultrawide layout (Production).** On screens ≥1600px wide, Production becomes a two-column dashboard (calendar left; stats, Closed-repairs banner, Crew Dispatch/Crews cards and the day agenda stacked right) instead of a centered 1180px column. Gated behind a `min-width:1600px` media query — phones, iPads and normal monitors are unchanged. CSS-only (`#cr-pb .pbwrap` grid; right rail selected by direct child to avoid the `.pbday` name collision). First of a set of screens getting the ultrawide treatment.

**Build 906 — the Dispatch Map (Punch & Repairs, ultrawide).** On screens ≥1600px wide, Punch & Repairs shows a live Leaflet map beside the list (module `cr-pumap-styles`/`cr-pumap-script`, `window.CardinalPunchMap`). Every OPEN repair is pinned by its client address, colour-coded by urgency (red/amber/blue), with a By-urgency/By-crew toggle, a top stat strip (Open/Urgent/Unassigned/Today) and a legend. Two-way linked: tap a list row → the map pans to its pin; tap a pin → popup with client/address/urgency/assignee and an **Open** button routing to `CardinalPunchCard.open`. The list's own filters/tabs/search mirror to the pins (the map pins exactly the visible `.pu-card`s via a `#puList` MutationObserver). Reuses `qiLoadLeaflet`, OSM tiles, and the `geo:`+addr localStorage geocode cache (shared with the Nearby row) — nothing new stored. Structural + strictly gated: pane/map built only when `punchView` is visible AND innerWidth≥1600 (MutationObserver on `#punchView` + resize listener + media-gated grid/`body.pumap-on`); below 1600px no pane, list unchanged. No body-observer, no scroll-lock writer, not in `hideAllViews`. Offline/Leaflet-fail → "Map unavailable" note, list still works. Follow-ups planned: Plan-a-Run (route a loop) + assign-from-map, then the map console on Crew Dispatch.

**Build 905 — ultrawide layout (client list).** On screens ≥1600px wide, the Client Directory (`#cliList`) lays its cards out as three CRM columns — **Retail | Claims | Community** side by side — each with its own colored header dot and count, instead of one card stretched ~2600px wide. Unlike 904 this is structural, not CSS-only: `renderClientDirectory` regroups the sorted list into `.cd-crmsec` sections (built from `CD_CRMS`, filtered by `cdCrmOf`) and adds `.cd-crmcols` to `#cliList` **only when `window.innerWidth >= 1600`**; a resize listener re-renders when the 1600px line is crossed while the directory is open. The grid is also gated `@media (min-width:1600px)`. Search, sort, the CRM chips and all filters still work and filter within the columns; filtering to one CRM hides the empty sections. Phones, iPads and normal monitors are byte-for-byte unchanged. Light-theme header inks use each CRM's `colorLight`.

**Build 927 — Storm Data.** A new full-screen tool in the menu (Sell section, so it reaches the mobile drawer AND the desktop rail from one insertion): every hail and wind report near the yard, grouped by the day it fell. Four KPI tiles (hail count, wind damage, gusts, largest hail), a storm-day accordion listing each report with its hail size or gust speed, town, county and distance out, and an optional Leaflet map (hail red, damage amber, gusts steel) via the existing `qiLoadLeaflet`. Search window: 25/60/100 miles × 30 days / 4 months / 1 year. Blocks `cr-storm-styles` + `cr-storm-script`, `window.CardinalStorm`, registered in `hideAllViews()` and `navRestore()` (`case 'storm'`).

**Data source, stated plainly:** `api/storm.js` (new, 30th function) reads **NWS Local Storm Reports** via the Iowa State Mesonet GeoJSON feed, filtered to hail / gust / wind-damage across OH-IN-KY. These are **spotter and gauge reports at POINTS, not an interpolated hail swath** — a true swath is a paid vendor product. They tell you which neighbourhoods were hit and when, not which parcels; the screen's own footer says so. The route is public by design (US government weather data, no key, no session, nothing from Supabase) and cached 30 min. A dead feed returns 502 with the failure named, and the screen prints "Could not reach the weather service" rather than an empty list. If a swath vendor is ever bought, this route is where the second source goes.

Deliberate departures, both in the module banner: **no scroll lock** (there are 13 writers of `document.body.style.overflow` and this is not the 14th — the panel is `position:fixed inset:0` with its own scroller and `overscroll-behavior:contain`), and **no `document.body` MutationObserver** (`#navMenu` is static markup, so the row inserts on the first call behind a bounded 12s retry — the count stays at 45 real observers). Colour is severity here, not the Sales Floor's red/navy rule. Every `--st-*` reference carries a literal fallback; worst contrast is hail red at 4.58:1 on its own darkest card.

**Build 928 — the Sales Floor is a hub.** The six-tab objection strip and the wall of cards are gone. The page is now: today's objection, the **Objection Coach as a full-width hero** (with Practice a drill / Leaderboard / Log a real one beneath it), **eight module tiles** — Door Knocking, Storm Data, Pricing Guide, Talk Tracks, Proof, Showcase, The Pop-Up Roof, Resource Library — and the five Reference pages. Every tile opens a screen that already exists; Storm Data goes to `CardinalStorm.open()` (927) and Pricing Guide to `crOpenPricing()` (the catalog already carries roof, siding, gutters and windows — checked before promising it).

**Door Knocking** (`view='door'`) is the one new page, and it is a pane *of* the Sales Floor rather than a new full-screen view — six things to do in order when you work a street, the three objections you hear at the door, and the knock word for word. Talk Tracks and Proof became panes the same way, so the writing that used to sit under the tabs is intact. **Back goes up one level** — a pane returns to the hub, only the hub's back leaves the screen.

**One deck, not two.** The Coach reads `objections` from Supabase; the Sales Floor had its own hardcoded 13. `sales_floor_objections_928.sql` (**applied**) moved the six that existed only in the file into the table — a new **"At the Door"** category (3 cards, sorted 1–3 so it leads) plus three near-misses the deck lacked. The deck went **27 → 33 across 7 categories**. The in-file lists are now fallbacks for a failed read, never a parallel source: `loadDeck()` reads the table and the table always wins, and `todaysObjection()` rotates the DB deck once it has. There are exactly **two readers of `objections`** in the file — the Coach and the hub — and that is asserted.

**Build 937 — the client signature pad, reachable on every screen.** `#sigModal` was the second
fixed overlay in the file with no `overflow` (595's comment names five siblings and misses this one),
so on any short viewport in the **installed** app — phone landscape measured at 844×390 — Clear,
Cancel and **Apply signature** rendered underneath `#pwaNav` with nothing to scroll. Two lines:
`overflow:auto` to join the siblings, and the `88px + env(safe-area-inset-bottom)` clearance as
**`padding-bottom` on the overlay**, because the card's margin is an inline style a normal
stylesheet declaration cannot beat.

**The gate is the reusable part — `scripts/gate_sheets937.mjs`.** It opens **17 surfaces** through
their real openers (the ten markup modals, `cr-pb-modal`, and `cr-abc` / `cr-storm` / `cr-occ` /
`crewsView` / `cr-estimates-mount` / `cr-sf` / `cr-pb`) across **four viewports**, and asks of every
interactive control: scrolled into view, does a tap at its centre actually land on it?
`elementFromPoint`, not arithmetic. Run it whenever a screen gains a bottom-anchored control —
`node gate_sheets937.mjs [path]`, the path argument being the negative control. It has been seen
red on **two** builds for two different modals (v934 → the 935 add-sheet; v936 → this one).

**Build 938 — the first contrast sweep of the CRM.** Three pieces of text under the 4.5:1 floor,
found by the sentinel and fixed from measured options: the drawer's build stamp (3.39 → 6.39:1), the
banner's selected CRM chip (3.51 → 4.81:1, by darkening the CHIP so every CRM colour survives) and
`Sign out` in the desktop rail (3.40 → 5.50:1, via a new `CRM_INK` map published as `--lnav-ink`).
The chip fix is **dark-mode-scoped on purpose** — in `rb-light` the same change measures 5.67 → 3.18.

**The reusable part is `scripts/sentinel_setup_cardinal.js`.** It signs the sentinel in and walks
twelve screens (home, client, Production, Sales Floor, Storm, OC Colors, Crews, Estimates, the nav,
New Project, the checklist, the signature pad). Run it whenever a screen changes colour:

```
node sentinel.js index.html \
  --setup .../sentinel_setup_cardinal.js,.../e2e_mock_supa.js \
  --since <previous artifact>
```

⚠️ **CORRECTED 30 Aug 2026 (build 1158) — this block had the two setup files in the
WRONG ORDER, and had had it since it was written.** The seed must come FIRST;
`e2e_mock_supa.js,sentinel_setup_cardinal.js` makes the mock read `__SEED__`
before it exists, and one wrong argument silently kills four states (home, album,
claimdetail, and the milestone groups). `BUG_CLASSES.md` already recorded this as
a named operator error — **while this copy, the one a reader actually copies out,
still printed the broken order.** A trap documented in one file and reproduced in
another is not documented. The setup file's own guard catches it and says so in
its thrown message; read the RUN lines rather than only the findings.

**The state list above is also stale** — the sweep now walks **26** states, not
twelve. Count them in `sentinel_setup_cardinal.js`'s `__sentinelStates`, not here.

`--since` is what keeps it usable — it subtracts the carried debt so the report is what *this* build
did. The current baseline is **11 DEAD findings, all triaged as benign** (touch-target residue, one
documented hide-early-restore-later); see the 938 build-log entry before re-triaging any of them.

**Build 939 — Text size (Menu → bottom of the drawer).** Three steps: Normal / Large / Larger, as
`A A A`. Scales the whole app via `zoom` on `:root` (`data-cr-text="lg"|"xl"`, 1.15 / 1.30), stored
in `localStorage['cr-textsize']` and resolved in the same pre-paint script as the theme, so it never
flashes. **Per device — turning it up does not change anyone else's screen.**

Built for Scottie, who could not read the screen. Measured on his production login it was **size, not
contrast**: 47 of 155 rendered text styles sit under 12px, and the file carries **847 font-size
declarations below 12px** (down to 6.5px). `zoom` is the lever precisely because those 847 are px
literals no token can reach. **It matters most in the installed app, where iOS disables pinch-zoom
entirely** — there is no gesture to fall back on.

`window.CardinalTextSize.set('md'|'lg'|'xl')` / `.get()`. Gate: `scripts/gate_textsize939.mjs`
(23 assertions, negative-controlled). ⚠️ **Measure text with `getBoundingClientRect()`, never
`getComputedStyle().fontSize`** — the latter ignores `zoom` and will tell you nothing changed.

**Still open from the same sweep:** the `APPROVED` stage chip is white on green at **2.5:1**
(floor 3). Stage colours are semantic and app-wide — its own build, with a preview.

**Build 940 — Check in / check out on a punch-out.** A strip on the punch card: **Check in** when
you reach the repair, **Check out** when you leave. If the item is not closed, check-out asks *"Back
on this tomorrow?"* and moves `scheduled_at` **only on yes** (next day, skipping Sunday). A repair
spanning more than one calendar day shows **Day N** on the card and on the Production board. An open
check-in from an earlier day is shown in amber — *"not checked out"* — rather than silently assumed.

Stored as `punch_items.visits` jsonb: `{in, out, by, name, day}`, `out:null` while on site, `day` the
**local** calendar day. Written only through `cr-pk-script`'s `save()` chokepoint, so it rides the
offline outbox — a check-in with no signal syncs later. `punch_visits_940.sql` is **applied**.
Board-side count is `pbDays(i)` in `cr-pb-script`, reading the same array — one source, no second
count. Gate: `scripts/gate_visits940.mjs` (15 assertions, negative-controlled).

## The 44px touch floor, completed (build 944 — 20 Aug 2026)

The readability audit's tap-target half. Build 752's `<style id="cr-touch44-styles">` block is
still THE mechanism — one block is the whole pass, `min-*` only, every selector carries its
measured size — and 944 extended it with ~21 grouped floors covering the 67 controls the audit
measured under 44px: the desktop rail (absent from 752's 390px pass — the rail mounts ≥1100px
only), Cardinal Truth's tab strip, Company Docs chips and row buttons, the Clients/Leads/Estimates
select–clear–sort controls, the leads stage-filter **labels** (`.ljopt` — never `.cbx`, which
`#projectView` hides at 1×1), both search bars, the New Lead form fields (`:not()` guards keep the
18×18 checkboxes), the Pricing/Coach/Crews/Suppliers/Estimates toolbars and both modal close X's.

**Two shapes worth knowing before touching any of it:**
- **`#crBanner .cbcrm b` did not grow** — fixed chrome; a 44px `::after` pad at source carries the
  tap (the `.pu-box` shape). `gate_944.mjs` proves it with a real click 9px above the chip.
- **Four modules declared their own sub-44 `min-height`, beating the floor by specificity**
  (BUG_CLASSES 54): `#payView`, `#cr-pk .pkm`, `#cr-storm .stseg` — raised at source. The
  sentinel's **FLOOR** check now reports any recurrence, naming the beating selector.

Deliberately not floored (named in the block): `#projectView .acxjd .acxtrs` inputs — the
job-details card is deliberately dense; Theo's call. Gate: `scripts/gate_944.mjs` (the 22-screen
walk + the pad click proof; red on 943 in both halves).

## Punch & Repairs — The Line (build 945, 20 Aug 2026)

The board's layout: an amber **unassigned queue pinned above the tabs** (oldest first, hot ≥5
days, Assign button for admins+production), then **four tabs with one rule each** — Active
(started or due today, carrying the 940 check-in truth: ON SITE since / stale open check-in /
NOT CHECKED IN / Day N), Assigned (person, no day, ⚠ stuck flag at 3d no activity), Scheduled
(future day), Closed (done, newest first). Dated-but-unassigned stays in the queue.

**The Assign sheet** (`#puShAssign`, the fourth `.pu-sheet`): roster production-first with real
load per person, four workday chips (Sunday skipped) + NO DAY, notify on by default through
`notifyTeam`. Writes ride `CardinalPunch.update`; `CardinalPunch.notifyAssigned` is the one
notify path — the map's pin-assign uses it too now. Buckets derive via row-parameterised
readers (`bucketOf`, `puOpenVisit`, `puDaysOn`) copied from the pbDays shape — never the card's
IIFE-bound helpers. Gate: `scripts/gate_945.mjs` (26 assertions, negative-controlled, red on
944 in both halves). ⚠ `.pu-sheet.open` was born in this build — the sort/filter sheets had
been silently unopenable since 361; do not remove it.

## The punch-out card, tightened (builds 946–947, 20 Aug 2026)

The card is **moment-aware**: once any visit exists, check-in strip → checklist → photos lead
and dispatch folds to one tappable line; before work starts, managers see dispatch open. Close
turns **green (#1b7d49, computed)** only when ready; blocked, its "N photos · M steps left"
pieces jump to the section. Delete lives behind the header ⋯ menu; the supplement flag is a
quiet ⚑ Extra scope chip whose filed rows carry a SUPPLEMENT badge on the board and queue;
@-chips show on message focus; empty description is one line. Five templates (roofing, siding,
gutters, **windows**, **general**). The card's controls meet the 44px floor (ticks and photo ×s
via ::after pads — rect audits must read the pseudo box). 946 pinned the check-in strip's inks
(dark chip in both themes — its Check out label was 1.02:1 in light). Gate:
`scripts/gate_947.mjs` (23 assertions, control red with named failures).

## Crew Dispatch — the Magnet Board (build 948, 20 Aug 2026)

The dispatch grid restyled as the shop wall: **rolling next-7-days window** (starts today;
Sunday always renders, hatched until worked), riveted per-trade strips with chevrons that
**fold a trade to one line** (`data-band` + `foldTrade{}`), dog-tag crew cards (uppercase mono +
punched hole; `own-curtis`/`own-scottie` colours kept), jobs as raised magnets with readable
job + address at every width. ≥1100px fits all seven columns; the phone pans full-size behind
the sticky rail (settled: "non compressed"). Map/Rain/filters/idle/tray behaviour unchanged.
All colours ride `--disp-*` tokens — both themes flip whole. Gate: `scripts/gate_948.mjs`
(18 assertions, seeded crews/WOs incl. the worked-Sunday case, control red with named
failures). Sentinel state: `dispatch`.

## Crew Dispatch — the workflow layer (build 949, 20 Aug 2026)

Three additions to the Magnet Board: **7-day forecast on the day headers** (Open-Meteo, free/
no-key like RainViewer; drawn SVG icons; rain chance ≥30% shown; wet days in the new
`--disp-wx` token pair, computed for both themes; 30-min cache; failed fetch = no icons, board
intact), **free-day chip on every dog tag** ("free today" / "free Thu 21" / "booked all 7",
Sundays skipped per the nextWorkDay rule), and **arm-and-place assign** (tap a Needs-a-crew
chip to arm, tap a day cell on a crew's row → the build-555 Work-Order picker opens with crew
+ day preselected via a new optional `preset` arg on `openWorkOrderPicker`; second tap on the
armed chip = classic picker; the picker stays the one write path — the board writes nothing).
Gate: `scripts/gate_949.mjs` (19 assertions incl. routed Open-Meteo fixture + abort case;
control red 12 named).

## Sideways-scroll containment sweep (build 950, 20 Aug 2026)

BUG_CLASSES 30 swept mechanically across all 50 `overflow[-x]:auto` sites: four horizontal
scrollers lacked `overscroll-behavior-x:contain` and now have it — `.pu-tabs`, `.cr-cth-tabs`,
`.cd-crmbar`, `#cr-disp .dspscroll`. The four Punch tabs also now genuinely fit 390px with
two-digit badges (945's promise, measured broken at 373px/358px). Gate:
`scripts/gate_950.mjs` (fit incl. forced "88" badges, computed containment, board-still-pans;
control red 6 named).

## Insurance tools in the slide-out menu (951)

`#navMenu` carries an **Insurance** section (between Sell and CRMs) with seven rows
mirroring the Cardinal Truth hub's Tools rail: sol / library / supplements / insresources /
adjusters / claimstracker / desk, dispatched in the main block's navopt handler with the
same behaviour as `cr-cth-script wire()`. Present in every portal (Theo's pick: add, don't
swap — Sell untouched). The ORIGINAL "Insurance" heading (Cardinal Truth) sits BELOW the
new one so `renameSec()` still renames it to CRMs — do not reorder them. Rail icons for the
seven labels live in the `I2`/`I5` maps (six added at 951). Schedule Board is deliberately
not repeated in the section. Gate: `gate_951.mjs`.

## The Card Stack desktop menu (952)

The desktop rail (`cr-lnav-styles` + `cr-lnav-script`) renders each menu section as one
of the app's cards: `.lnav-sec` is the card header with a 3.5px `--lnav-strip` across its
top, `.lnav-body` the card body. 288px wide (`--lnav-w`). Per-portal: retail =
brushed-steel strip + steel icons + slate-blue accent (`#3e6ca8` — retail's red is GONE
from the rail); insurance = red end to end (its teal is GONE from the rail — semantic
teal elsewhere untouched); community green; production yellow (themes via
`body.dataset.crmHead`). Maps: `CRM_STRIP`/`CRM_ICON`/`CRM_ICON_LT` beside the existing
four, published as host custom properties. ⚠ `.lnav-sec` must stay
`width:calc(100% - 20px)` — full-width plus margins overflows the band past the card
body. Phone drawer deliberately untouched. Gate: `gate_952.mjs`.

## Portal-aware menu sections (953)

`#navMenu` carries Production (prodboard / dispatch / punch / suppliers — Suppliers moved
OUT of Sell; admins still get it relocated under Admin by reorg) and Community (injected
Hub/Partners/Prospects re-anchored from CRMs + static newbid) sections, 951's pattern.
**Sell hides in the Insurance / Production / Community portals** via `syncSell()` in
cr-menu-script: inline display + `data-cr-sellhid` attribute together — the attribute
because `cr-drawer-styles` paints rows `display:flex !important` (the #tab-overview
class), the inline because the rail's scrape() keys on it. Restore only touches rows
syncSell itself hid. Re-synced by a body attribute observer (data-crm/data-crm-head).
⚠ Emulate portal switches in tests by writing BOTH crm attributes. Gate: `gate_953.mjs`.

## The Insurance tools live in the menu (954)

The Cardinal Truth hub renders **no Tools rail** — retired at 954 after verifying all eight
destinations have menu doors (seven in the menu's Insurance section, Schedule Board under
Daily). ⚠ `.cr-cth-tools.lead` (the Insurance Clients tile, 675) is NOT part of that rail
and stays; `wire()`'s `[data-go]` handlers stay too (the terminal "All claims" button uses
them). The menu's Insurance section **auto-opens on entering the insurance portal** — one
write per switch into `cardinal.lnav.sections`, never re-forced, so a manual collapse
sticks. `syncPortalSections()` (was `syncSell`) hides Sell outside Retail and the Insurance
section inside Retail, tagging rows `data-cr-pohid`. ⚠ That section is located by
`secOfNav('sol')`, never by heading text — `renameSec()` makes the last "Insurance" heading
"CRMs", and a label lookup would hide Cardinal Truth. Gate: `gate_954.mjs`.

## One menu section per portal (955)

`syncPortalSections()` scopes four sections: Sell → retail **and sales** (`crmNow()` returns
`'sales'` for `#cr-sf.open` — 954's `p !== 'retail'` wrongly hid Sell there), Insurance →
not in retail, Production → production only, Community → community only. Sections are found
by a row each owns (`secOfNav('sol' | 'prodboard' | 'newbid')`), never by heading text.
**Suppliers lives in Daily** (955) — never in a portal-scoped section — because every desk
needs the catalog; admins still get it relocated under Admin by `reorg()`. The doors into
each portal never hide: `#cr-nav-production` in Daily, the CRM switcher, Cardinal Truth.
Gate: `gate_955.mjs` (five-portal matrix + a non-admin boot).

## Menu symmetry completed (956)

All four portal sections are now scoped the same way: Sell → retail + sales, Insurance →
insurance, Production → production, Community → community (`syncPortalSections()`, rules
anchored on `secOfNav`). 956 changed only the Insurance rule (`p !== 'insurance'`, was
`p === 'retail'`). ⚠ Gate note: `gate_956.mjs` owns the full five-portal matrix;
`gate_955.mjs`'s matrix was corrected in place at 956 so it does not assert retired
behaviour.

## Scroll containment placement (957)

`#cardinalTruthView` (the fixed pane) and `.pu-sheet .panel` (the sheet's scrolling card)
carry `overscroll-behavior:contain`; their non-scrolling children/backdrops do not.
`#pipeRow` resets containment inside `@media (max-width:900px)`, where it stops being a
scroller. See BUG_CLASSES 56 — containment on a box with no scrollport kills touch
scrolling on iOS while looking perfect in Chromium. Gate: `gate_957.mjs`.

## Crew Dispatch — move a magnet (build 958, 21 Aug 2026)

The Magnet Board could **place** an unassigned job (949) but never **move** a placed one.
Every booked magnet now carries a small grip (drawn SVG, `--disp-dim` — 6.70:1 dark /
6.25:1 light; `--disp-mute` was the obvious pick and fails the 3:1 non-text floor in dark
at 2.88:1). Tap it to pick the job up: `#cr-disp.armmv`, the magnet gets `.moving`, and
every legal day cell gets `.tgt` with the 949 amber dashed outline. Tap the day you want.

**The two landings are different operations on purpose:**

| Landing | What happens | Why |
|---|---|---|
| **Same crew, new day** | `rescheduleWorkOrder(woId, ymd)` — one `scheduled_on` update on the row that already exists | a date change is not a new work order: the WO number, the document and its history stay put |
| **A different crew** | the build-555 picker, `{crew_id, scheduled_on}` preset (the 949 path, untouched) | a new crew has to be given its own paper — that is the 844 supersede path |

**`rescheduleWorkOrder` is the app's FIRST reschedule.** Before 958 `scheduled_on` was
written exactly once, by `createWorkOrder`, and **nothing anywhere could change it** — the
only way to move a job was to issue a second work order, which superseded the first. It
lives beside `createWorkOrder` in the main block (not inside the board) so the Work Orders
tab can reuse it without a second copy, returns `{ok,msg}` rather than throwing or
swallowing, and guards with `.neq('status','superseded').is('completed_on',null)`.
No schema change — `crew_work_orders` RLS is already `is_full_access()` (admins +
production), the same fence the board reads through.

**The trade fence.** Only crews in the moving job's own trade are legal targets.
`createWorkOrder` supersedes *same-trade* rows only (844), so a roofing job landing on a
siding crew would leave the job booked twice. A tap on any other cell simply puts the job
back down.

**Optimistic, but honest.** The magnet moves the instant you tap and **moves back** if the
write is refused, with `showError` saying why — the board never shows a date the database
did not accept. Paging the week while holding a job moves it into next week.

**One thing in the hand.** Arming a move drops an armed tray chip and arming a tray chip
drops a held magnet — otherwise `.arm` and `.armmv` both outline cells that mean different
things.

Gate: `gate_958.mjs` (21 assertions incl. the write's own filters, zero-inserts, the
read-after-write render, the refusal revert, and the trade fence; control red 13 named,
no crash). Sentinel: `dispatch` state clean.

## The forecast on the Production calendar (build 959, 21 Aug 2026)

Curtis schedules from Production, and the forecast only existed on Crew Dispatch. Every day
cell in **both** month grids — the mini calendar on the Production landing and the full
five-week one — now carries its forecast beside the date, and so does the `.pbrule` heading
over the day's agenda. Wet days paint `--pb-wx` (**#6db3f2** dark, 8.02:1 on the day card /
**#155f9e** light, 6.64:1 — computed, both themes). Rain chance shows at ≥30%, the same rule
the Dispatch headers use.

⚠ **The two grids are laid out separately, on purpose — do not "unify" them.**
`#cr-pb .pbcal .pbday .dn` is a flex row (date left, forecast right) for the **full**
calendar; the **mini** grid keeps its pre-existing centred number with the icon inline beside
it. The first version of this was one two-class rule for both, and
`#cr-pb .pbmonth .pbday .dn` (three classes) beat it — **it never won on any of the 30
elements it matched.** The sentinel's `OVERRIDDEN` check found it; `gate_959`'s thirteen
assertions about the icon all stayed green through it, because they were about the span and
not about where it sat. Assertions 14/15 now cover the layout.

### The forecast is now ONE module — `<script id="cr-wx-script">`, `window.CardinalWx`

949 built the fetch, the 30-minute cache and the five drawn icons inside `cr-disp-script`
because Dispatch was the only consumer. Production is the second, and a second copy would
have been two forecasts able to disagree about the same Tuesday. Extracted, and
**`cr-disp-script` now delegates** — `loadWx()` and `wxCell()` are the whole seam, and they
emit byte-identical markup, which is why `gate_949` still passes 19/19 untouched.

| | |
|---|---|
| API | `load(cb)` · `day(ymd)` · `kind(code)` · `icon(kind)` · `wet(ymd)` · `cell(ymd[,minPct])` |
| Cache key | **unchanged** (`cr-dispwx`) so a forecast already on the device carries over |
| Markup | `<span class="wx[ wet]">ICON[<i>NN%</i>]</span>` — each host colours `.wx` in its own scope, so Dispatch keeps `--disp-wx` and Production gets `--pb-wx` with neither knowing about the other |

⚠ **`load(cb)` fires its callback only when a NETWORK fetch lands — never on a cache hit**, and
registers the callback only when a fetch is actually about to happen. Both matter: every caller
renders immediately after calling `load()`, so firing on the cache path would re-enter the
caller's own render from inside it, and registering unconditionally would grow the queue on
every repaint.

⚠ **Open-Meteo returns FOURTEEN days; the calendar shows five weeks.** Days past the window
carry no icon at all — **an empty square means there is no forecast, never that it will be
fine.** Asserted in the gate.

Gate: `gate_959.mjs` (15 assertions incl. the wet/dry inks computed in both themes, the
percentage thresholds, the past-day-14 blank, the full calendar, **one fetch serving both
screens**, the forecast-down case and the layout of both grids; control red 11 named, no crash). `gate_949` and
`gate_958` re-run green as regression checks.

## Cron routes fail closed (21 Aug 2026, no build number)

`api/digest.js` and `api/commissions-digest.js` now use `companycam-sync`'s `cronAuthorised(req)`:
**`CRON_SECRET` is REQUIRED, and unset means the route refuses everything, cron included.** They
previously guarded with `if (secret && …)`, which is no guard when the variable is unset — and it
was unset in production, so both were answering anyone with the URL. `commissions-digest` names
what every rep is owed.

⚠ **Immediate consequence: until `CRON_SECRET` is set in Vercel, the daily digest and the Friday
commissions email do not send.** Deliberate — a cron that does nothing beats a public endpoint
that emails on demand. Vercel Cron sends the header automatically once the variable exists.

The refusal carries a `detail` naming what is wrong (nothing sensitive), the same property that
let the problem be identified from outside in the first place. Three routes in `api/` read
`CRON_SECRET`; that is the whole class, swept. `index.html` untouched, so no build number.

Gate: `gate_960.mjs` (11 assertions, in-process with `fetch` stubbed and counted so "refused"
means nothing left the box; control red 4 named — on the pre-fix copies an anonymous call with
production-shaped env reached Supabase 1× and 3×).

## Add from Library — sections that look different and fold (build 960, 21 Aug 2026)

The estimate line-item picker (`#cr-est-picker`, `cr-est-script`) listed every trade under the
same 10px grey caps on a ground barely apart from the rows, so GUTTERS and ROOFING read as the
same thing. Each `.cat-header` is now a **button** carrying a left stripe, the category name in
**its own colour**, an item **count**, and a **chevron**; items live in a `.cat-body` that
`.cat.closed` hides.

**The colour comes from the category NAME, never from sort position** (`catHue()` — an explicit
map for roofing/siding/gutters/windows/repair/general, a string hash for anything else, both
mod 6). Adding a trade must not repaint the others. The six values are a fixed, measured set —
light on `#f4f2f1` and dark on `#141419`, **all twelve ≥ 5.37:1** — so an unknown category lands
on a vetted colour rather than an invented hue nothing has checked.

- **Fold state persists** in `localStorage['cr-est-libfold']`, keyed by category name.
- ⚠ **A search force-opens every section** — otherwise the query filters items into a section
  folded last week and the sheet reads "no results". And a fold made *during* a search is **not
  recorded**, or a section tidied away mid-search would come back collapsed for good.

⚠ **`cr-nvl-styles` paints this sheet, not `cr-est-styles`.** `selector_audit.py` names it the
winner on `.cat-header`. The structure and the light palette live in `cr-est-styles`; the dark
twins live in `cr-nvl-styles`. Anything colour-bearing added to `cr-est-styles` alone here is a
**silent no-op**.

**Also fixed, found while here, not part of the ask:** `.p-item .price` still rode `#8f1620`,
chosen when this sheet was cream. On the dark sheet that measured **2.16:1** — the recurring
light-ink defect, and this override had themed the name, the description and the empty state but
not the price. Now `#e35c63`, the app's own accent red: **5.59:1** (5.09:1 on hover).

Gate: `render_libpicker960.mjs` (13 assertions in Chromium — computed colours, the 4.5:1 floor
per section, the name→colour map, fold/unfold/persist, search force-open, the not-recorded rule,
the price, and that tapping an item still adds the line; control red 11 named). ⚠ `gate_960.mjs`
is **not** this build — it belongs to the cron fail-closed change, which took no build number.

**The sentinel now sweeps this sheet.** A new `estlibrary` state opens the editor *and* the
picker — opening the editor alone never opened the sheet, which is how a 2.16:1 price survived
every previous sweep.

## The library sheet clears the installed nav (build 961, 21 Aug 2026)

`#cr-est-picker` moved **9510 → 9995**. `body.standalone #pwaNav{z-index:9990 !important}` raises
the installed app's button bar from its authored 160, so the sheet had been painting *underneath*
it since it was written — the bottom ~63px of `.box-list` covered. 9995 clears the nav and stays
**below** the app's alert-level sheets (9996/9997); nothing opens on top of this sheet (ABC mode
renders into this very list, and tapping an item closes it).

⚠ **960 is what made it fatal, not what caused it.** With sections collapsible, a fully folded
list no longer overflows — so it cannot scroll, and the covered rows went from awkward to
unreachable. See **BUG_CLASSES 58**: `sweep_navclear.py` counts **42** full-screen overlays still
below the installed nav.

Gate: `render_libnav961.mjs` (8 assertions at 390×844 with `body.standalone` forced, folded and
open; hit-tests rather than rectangles; control red 5 named — it reports a touch on the last
section landing on `#pwaNav`). `render_libpicker960.mjs` re-run green.

## Bottom-bar clearance, done the app's own way (build 962, 21 Aug 2026)

⚠ **This supersedes 961's mechanism.** 961 raised `#cr-est-picker` to 9995. Builds **595**
(`#projModal`) and **935** (`#cr-pb-modal .sheet`) had already answered this with **clearance**,
and 935 wrote down why: *"Clearance, NOT a bigger z-index … one mechanism per concept is the rule
here. 88px is ITS constant."* 962 reverts the z-index to 9510 and uses the constant.

Four sheets that run flush to the bottom edge now carry
`body.standalone { padding-bottom: calc(88px + env(safe-area-inset-bottom,0px)) }`:

| Surface | Was |
|---|---|
| `#cr-est-picker .box-list` | `env(safe-area-inset-bottom)` only |
| `.cr-psheet` | 30px |
| `.paymodal-bd` | `calc(20px + safe-area)` — its Delete button sat under the bar |
| `.cr-cadj-bd` | `calc(20px + safe-area)` — same |

(`#cr-abc .bd` already had 120px of its own; `#cr-pb-modal .sheet` had 88 from 935.)

**Clearance beats the z-bump on its merits, not just on consistency:** the bar stays visible and
usable, and because the padding makes the scroller taller than its box, **a list too short to
scroll becomes scrollable** — the exact case that stranded the last trade at 960.

Gate: `render_navclear.mjs` (renamed from `render_libnav961.mjs` — it is a class check now).
8 assertions, and **every one now tests the outcome rather than the mechanism**, so it passes
under either and survives the next change of technique. Red on both the 960 tree (a touch on the
last section lands on `#pwaNav`) and the 961 tree (content still ends at 844 with the bar starting
at 781). `render_libpicker960.mjs` re-run 13/13.

**Not done, deliberately:** the full-height panes (`#cr-est-view`, `#cr-show`, `#cr-owner`,
`#cr-ped`, `#cr-can`, `#cr-sc-panel`, `#cr-ce-view`, `#solModal`, `#cr-lil-view`, `#cr-itellab`,
`#cr-epub-preview`). Each needs its own scrolling element identified; padding the wrong box does
nothing. See BUG_CLASSES 58.

## Full-height panes clear the bar (build 963, 21 Aug 2026)

962 did the bottom sheets; this does the panes that fill the screen. Nine surfaces gained
`body.standalone { padding-bottom: calc(88px + env(safe-area-inset-bottom,0px)) }`:

| Surface | Shape | Was |
|---|---|---|
| `#cr-owner`, `#cr-can`, `#cr-sc-panel`, `#cr-ce-view`, `#solModal` | the pane **is** the scroller | none / `4vh` |
| `.cr-lil-list`, `.cr-itellab-body`, `#cr-epub-preview .pv-body` | flex-column pane, the **body** scrolls | none / 24px / 14px |
| `.cr-ped-tools` | **not a scroller** — a toolbar whose swatches sat in the bar's band | 10px |

⚠ **The padding belongs on the box that scrolls.** A `flex-direction:column` pane is not the
scrollport; padding it does nothing. `#cr-est-view` needed nothing at all — its `.cr-est-body`
already carried 150px.

**`#cr-show` is deliberately excluded** — the client-facing Showcase is a presentation surface with
`min-height:100vh` slides and settled design decisions.

Gate: `render_navclear.mjs` assertion 9 — measured on the real element where it exists
(`#solModal`, `.cr-itellab-body`), read from the CSSOM where the module builds it at runtime, and
**which of the two answered is printed on pass as well as fail**, so a CSSOM-only result is never
mistaken for a rendered one. Control red on the 962 tree, naming every pane and its value.

## Siding and gutter agreements get catalog dropdowns (build 964, 21 Aug 2026)

Theo: *"something about them feels and looks off … can't they look like the master roof contract
when filling out?"* Measured first — that feeling has a number behind it:

| | Roofing | Siding | Gutters |
|---|---:|---:|---:|
| dropdowns **before** | 12 | **0** | **0** |
| free-text boxes | 30 | 47 | 44 |
| dropdowns **after** | 12 | **12** | **5** |

Seventeen `.ph` spans became `<select class="crsel">`: siding brand / profile / colour, corner
post, window-and-door trim, soffit, fascia, shutters, the three accessory counts, the gutter
colour on the siding sheet; and on the gutter sheet the gutter colour, downspout colour and
count, fascia wrap colour and stories.

**Four new kinds, one new table reader.** `sbrand` · `sline` · `scolor` · `gcolor` read
`materials` — the same table the Visualizer uses, whose `category` CHECK excludes roofing so the
two catalogues can never disagree about a shingle. **This is that table's first reader inside
`index.html`**; it is fetched once per document and only when a select actually needs filling,
exactly like the `oc_colors` one.

⚠️ **`status` is `'current'`, not `'active'`.** Checked against production before the filter was
written: all 84 siding / 28 gutters / 4 trim rows are `'current'`. Filtering on `'active'` would
have matched nothing and shipped four empty dropdowns that looked like a working build — the
shape of the photo-signing bug CLAUDE.md records.

**84 siding colours are grouped by `manufacturer · product_line` with `<optgroup>`.** A flat list
of 84 is unusable at a kitchen table, and an `<optgroup>` is markup, so it clones on save exactly
like an `<option>` — no new persistence rule.

**Saved contracts are untouched.** `wireColorSelects` fills only an empty select, and documents
saved before 964 carry `.ph` spans rather than selects, so they keep the fields *and the
wording* they were signed with.

Gate: `gate_964.mjs` (9 assertions — the kinds present, one reader, the `current` filter, grouped
siding and gutter lists, de-duplicated brand/line lists, trim and qty undisturbed, the `selected`
attribute surviving a clone, and a pre-filled select left alone; control red 7 named). The
shipped `wireColorSelects` is driven directly against the real row shape rather than a
re-implementation.

**Still free text, deliberately:** the `[yes / no]` fields. Those want checkboxes, not dropdowns —
a separate pass.

## Add a field to a contract by hand (build 965, 21 Aug 2026)

Theo: *"fillable sections? Manually adding text box, checkmarks, dropdowns, signature and initial
lines."* Placement is **at the caret**, his pick from three offered.

**＋ Field** in `.edbtns` opens a sheet: Text box · Checkbox · Dropdown · Signature line ·
Initials line · Remove the field here. A dropdown asks which list — `yesno` (new) · trim · siding ·
gutter · shingle · numbers.

**Almost none of this is new machinery, which is the point.** Fields are wired by CLASS — `.ph` is
already in `EDITABLE_SELECTOR`, `.cbx` is claimed by `wireCheckboxes`, `select[data-crsel]` by
`wireColorSelects` — and **both wire passes already guard against double-binding** (`data-cbx`,
`data-crsel-wired`), so re-running them after an insert is safe by design rather than by luck.

**Two rules, both already paid for here:**

1. **The value lives in the markup.** `serializeFrame()` clones, and `cloneNode(true)` copies
   attributes, not a control's live state. A ticked box is the character `☑`; a chosen option is a
   `selected` **attribute**. Anything inserted obeys the same rule or it saves blank.
2. **It goes only where the document is editable.** The caret is checked against
   `EDITABLE_SELECTOR` first, and **the refusal says why** — a heading, the roof diagram and the
   signature block are all fixed.

⚠️ **`pickSigner` was a WHITELIST and this build had to open it.** `order =
['buyer','cobuyer','contractor']`, filtered against the document — so a signature line added by
hand carried a key the list had never heard of and would have rendered, sat there, and **never
been offered**. That is the `normStage()` shape exactly. It now appends any `[data-sig]` the
document actually contains, the three known ones first so the familiar order does not move, each
extra labelled from its own `data-sig-label`.

Inserted fields carry `data-added="1"` and can be removed again; printed ones refuse, and say so.

Gate: `gate_965.mjs` (12 assertions, driving the **real** editor on a **real** siding agreement:
the fence refuses a heading with a reason, each type lands at the caret, the checkbox is *wired*
and its tick survives a clone, the dropdown is populated and its choice survives a clone, two
signature keys do not collide, `pickSigner` offers them, and remove works only on added fields;
control red 10 named).

⚠️ **The control CRASHED twice before it reported.** First on `window.insertField is not a
function`, then on `caretIn(null)`. BUG_CLASSES 37, twice in one build — guard the **interaction**,
not just the symbol. And assertion 8 passed vacuously at first, because `[].every()` is `true`.

## The fill counter (build 966, 21 Aug 2026)

Theo's option 5. A chip beside **＋ Field** counts what is still blank, red while anything is,
green at zero, and jumps to the next blank when tapped (outlining it in the live document).

**What counts as blank, and why each rule is what it is:**

| Counted | Rule |
|---|---|
| a `.ph` still showing its own bracketed prompt | 275 placeholders ship across the three templates and **every one** is written `[like this]`, so the test is the template's own convention rather than a guess |
| `select[data-crsel]` with `value === ''` | nobody has chosen |
| a `data-group` checkbox **set** with nothing ticked | 28 such sets; they behave as radios |

**Not counted, deliberately:**
- **Signatures.** Filled by the signing flow, not by typing. A rep filling this in before anyone
  has signed must not be told three things are missing — Client signature is its own button.
- **Ungrouped checkboxes.** Gutter guards, the closeout checklist — genuinely optional. Counting
  them would report ten things "missing" on a finished contract, which is how a counter earns
  being ignored.

⚠️ **It counts; it does not block.** A field can legitimately be N/A, and a hard stop on a legal
document is a worse failure than a visible number — it teaches people to work around it. The chip
being red is the part that prevents the mistake.

⚠️ **The highlight is injected into the LIVE document, not shipped in the skeleton**, because a
contract saved before this build carries its own copy of the skeleton CSS and would have no rule
for it. Recounts are delegated on the document (`input`/`change`/`click`, capture, debounced), so
they survive a re-render and cover a field added by hand at 965 with no second registration.

Gate: `gate_966.mjs` (12 assertions on the real editor and a real siding agreement — what it
counts and what it refuses to count, each of the three kinds dropping the count when filled, the
green "All filled" state reached by filling everything, the jump outlining a blank and moving on,
and a hand-added field being counted; control red 11 named).

### Print fidelity on contracts and estimates (1036)

`ensurePrintFix(d)` in the report-editor block is the single place the printed page's furniture is
decided: which editing chrome is dropped, where the page breaks may not fall, the running header
(`@page{@top-left}`) and the address footer (`@page{@bottom-center}`). **Both the Print button
and the Download button call it**, so the `.html` a client is emailed prints the same as the copy
printed in the office. It is injected into the live document rather than shipped in the skeleton,
because a document saved earlier carries its own frozen copy of that skeleton's CSS.

The old `.runhead` element is still in every template and still in every saved document — it is
`display:none` **in print only**. Do not delete it and do not restore it to the printed page; see
BUG_CLASSES 59.

---

# The 21 Aug 2026 audit follow-through — builds 967–975

An end-to-end design and ease-of-use audit ran across every workflow on 21 Aug 2026
(`CR_UX_AUDIT_2026-08-21.md`, 142 deduplicated findings — 4 P0, ~23 P1). These nine builds are
the top of that list. **967–970 are the app-wide P0/P1s; 971–975 are the first five items of the
seven-item Community program**, which exists because Theo's verdict on Community was *"it's the
third time I changed it, it just doesn't feel right"* — four redesigns changed the paint, and
five structural invariants survived every one.

## Offline changes the server refuses (build 967) — `cr-outbox-script`

The outbox retried a queued write, and **deleted it on any failure that was not a network
error** — a refusal, an expired session, a validation error, all silently thrown away, with the
badge then reporting "All changes synced". Refusals are **kept** now, in a fifth badge state
(`stuck`, 9.79:1), and `openPanel()` shows what is stuck, why, and offers Bury for the one you
genuinely want gone. `_justSynced` is `sentSome && !droppedSome`, so the green message means what
it says.

⚠️ **`droppedSome` was never reset per flush in my first cut** — one refusal would have gagged
the green message forever. My own gate assertion caught it before it shipped.

Gate: `gate_967.mjs` (15 assertions, driving the real `CardinalOutbox` through a scriptable
transport; control red 11 named, including `text="All changes synced"`).

## The Supplement Desk stops signing you out (build 968) — `supplement.html`

`index.html`, `studio.html` and `supplement.html` all build their Supabase client with the
**default `storageKey`** against the same project on the same origin, so all three read **one**
stored session. The Desk's admin check called `sb.auth.signOut()`, which in supabase-js v2
defaults to scope `'global'` — **a rep who tapped "Supplement Desk" was signed out of the entire
CRM, on every device.** The refusal is now in-page and touches no session, 671's rule is honoured
(a failed *check* and a *no* are different sentences, and only the failed check offers Try again),
and the Desk finally has a way back to Cardinal.

⚠️ **The menu row is deliberately NOT hidden.** The menu's `isAdmin()` is the hardcoded
theo@/joan@ pair; the Desk's real gate is the database's `is_cardinal_admin()`. Hiding the row on
the weaker test would hide the Desk from a real admin.

Gate: `gate_968.mjs` (12 assertions; the stub Supabase **records** `signOut` instead of performing
it, because "was it called" is the whole question. Control: `signOut called 1x`,
`session present=false`).

## Claims / Coach / auto-stage messages you could not read (build 969)

Three modules' own `toast()` appended **into** `#cr-claims-mount` / `#cr-coach-mount`, which are
`position:fixed` with a pinned `z-index:60` — **a stacking context**. `#pwaNav` is 9990 in the
**root** context. So the obvious fix (a bigger z-index on the toast) is a **silent no-op**; only
leaving the mount works. All three now delegate to the shared `window.toast`, keeping their own
path as a fallback.

⚠️ **The gate's first version could not fail.** It called `window.toast` directly — testing the
channel that already worked — and went green on the control. It now **extracts each module's own
shipped `toast()` by brace-matching and executes it**. Control red 5 named, all naming `pwaNav` as
the element composited on top, plus ink at 2.07:1.

## Publish acts on the estimate you have open (build 970)

Publish, → Contract, Mark-as-Sent and the plain Save all read `window.currentProject`, which
**only `openProject()` sets**. Open a saved estimate from Menu → Estimates and that global still
points at the last client opened — so `pickEstimate()`'s id match failed and `rows[0]` handed back
**a different client's newest estimate**. One shared `estProjectNow()` prefers the open editor's
own project; `pickEstimate` **refuses** rather than substituting; both publish paths guard a null.

⚠️ **The audit found three sites; recon found a fourth** — the plain Save was moving the wrong
client's stage.

Gate: `gate_970.mjs` (11 assertions; control returns `e-OTHER-newest`).

---

# The Community program — builds 971–975 (five of seven)

**The diagnosis, stated once.** Four redesigns changed how Community looked. These five
invariants survived all four, and they are what "doesn't feel right" actually is:

| # | The invariant | Fixed at |
|---|---|---|
| 1 | the retail stage machine's story stops in the middle of a community job | 971, 972 |
| 2 | partner identity lives in three storage shapes and nothing reconciles them | 973 |
| 3 | two opposite amount-precedence rules, six definitions of "the amount" | 974 |
| 4 | the hub is a wall of counters, not a set of doors | 975 |
| 5 | one design era per redesign, layered rather than replaced | **item 6, open** |

Live data at audit time: **15 of 15 community jobs at stage `Lead`**. Not a coincidence — the
pipeline could not be advanced from the card.

## The pipeline unfreezes (build 971) — `cr-cc-script`

`threadHtml`'s Lead arm keyed its buttons on the estimate **object**, so the **7 jobs priced by a
hand-typed `checklist.lead.bid_amount`** were offered only "Price it" and never "Mark it
submitted" — while the one job carrying two **$0.00 draft** estimates got the submit button.
`priceOf(pr)` answers with a **number**, which is the only thing that tells a real price from a
$0.00 draft. Logging an amount now offers the stage move it stamps a date for, and never when the
amount was cleared. The `.alt` secondary-button rule had been inert at equal specificity.

## The stage story finishes (build 972) — `cr-cc-script` + `cr-pb-script`

`threadHtml` had arms for Lead, Prospect, OnHold, Approved and Completed **and nothing else** —
so a community job went **silent from the moment it was scheduled**. Scheduled, Invoiced, Closed
and Lost now have arms; "Get on the calendar" opens the real day sheet prefilled
(`CardinalProduction.schedFor`) instead of writing the stage behind your back.

⚠️ **The gate's floor was too weak at first** — it passed on the control because `threadHtml`
falls back to a generic "Bid requested" card. Tightened so **each stage must name its own state**;
the control then read `generic or missing: ["Scheduled","Invoiced","Closed","Lost"]`.

## One partner identity (build 973) — `cr-cpartners-script` + `cr-nbid-script`

`cr-cpartners` wrote `checklist.lead.partner_id`; the hub's `partnerOf()` reads `partner_name`;
the referral path writes a free-typed name with no id. Attaching a partner on the card left the
hub saying **"No partner recorded"**; clearing one left a **ghost name**. The pair is written and
cleared together now.

⚠️ **A confidential partner is stored by id ONLY** — denormalising its real name into the project
row would leak it into the hub, the search haystack and every print path, which is exactly what
`get()`'s mask exists to prevent. And **the New Bid picker was reading the unmasked roster**
(`load()` rather than `list()`), so a confidential partner's real name was shown to every user and
written into the job.

**Half of this item is deliberately deferred** — the read-resolver needs two decisions from Theo
(the DHRN name drift; what happens to `partner_id` on a free-typed referral). Zero live rows are
affected either way.

## One bid amount (build 974) — main block + `cr-cc` + `cr-ch2` + `cr-can`

**Six definitions**, two with **opposite precedence**: the card preferred the estimate builder and
fell back to the typed figure; the hub's `bidAmt` preferred the typed figure and fell back to the
estimate. One job, two screens, two numbers. Analytics read a seventh answer and counted **every
builder-priced bid as $0** in the win rate.

`commBidAmount(pr, est)` at depth 0 in the main block is the only ladder now: **awarded →
submitted → builder → typed → none**. It takes the estimate row as a **parameter**, because
`liveEstimate()` is per-open-job state and a shared helper that called it would hand the open job's
total to every row of a list.

⚠️ **The Bid tab printed $0.00 on every line** — it multiplied `it.qty * it.price`, and no
production line object carries a `price` key. **The obvious swap to `unit_price` ships a NEW wrong
number**: 14 of the 18 live estimate rows are non-itemized, where `unit_price` is 0 and `amount`
carries the money. It uses the rule the shipped estimate document already uses.

**CR-COM-009 closed**: recording who funded an award now moves the bill-to — guarded, because
`mergeCk` deletes a key set to `''` and an unguarded write on a blank select would have wiped it.

## The numbers become doors (build 975) — `cr-ch2-script` + `cr-ch2-styles`

**Ten dead ends**: five KPI tiles, three "waiting on you" rows, two tally lists — all wearing
`.cc-prow`'s `cursor:pointer`, none of them doing anything. Each is now a door onto exactly the
rows it counted, through one `applyDoor(spec)`, with the number and its destination coming from a
**single declaration** so they cannot drift. A zero-valued tile stays a plain `<div>`.

⚠️ **A prerequisite had to land first.** The All-bids filter bar lives **inside** the All-bids
fold, and fold state was a DOM class `render()` destroyed — **so tapping Apply closed the table
you were filtering.** `folds{}` now outranks the default, the same shape as the existing
`closed{}` + `closedStamp`.

Four adjacent defects went with it: "Open bids" counted every job ever including closed and lost;
`.cc-kpi div` is a **descendant** selector so every tile drew **three nested cards** (measured:
`tile=3px .k=3px .v=3px`); `queue()` dropped its closing `</div>` for `role === 'prod'`; and a
parked job's **overdue check-back could never go red** and never reached Due soon at all.

Gate: `gate_975.mjs` — 13 assertions, and a **real drive**: it seeds an eight-job community book,
opens the hub, **taps the tiles** and reads what the table then shows. Control red 12 named.

**Still open in the program: item 6 (one design era — the cream dialogs, light-mode literals, a
second green and 7px labels left by four layered redesigns) and item 7 (one Job Menu).**

---

# Punch-outs — the tarp kind, the waitlist, and two more doors (builds 976–978)

Three builds off Theo's own working session on the punch screen. Together they close the
free-tarp loop the Community program left dangling: a tarp is now nameable, a job doing one for
free can sit on a waitlist instead of pretending to be an open bid, and either can be filed
without going to find the Production board first.

## Tarp is its own kind of punch-out (build 976)

Punch-outs were **Punch / Ticket / Callback**. A tarp is none of those: it is the thing we go and
do straight away so the house stops taking water, and on a community job it is often done **free,
before anything is bid**.

⚠️ **Five blocks own the kind, and this is the `normStage()` shape.** The card's label chain ENDS
by calling anything it does not recognise a punch, so a kind added to the dropdown and nowhere
else is silently mislabelled everywhere it appears. All five moved together:

| Block | What |
|---|---|
| `cr-pb-script` | the Add-an-item sheet offers **Tarp** |
| `cr-pk-script` | the card's label chain names it, **before** the Punch-Out fallback |
| `cr-punch-script` | `vals:['punch','ticket','callback','tarp']` — the Type facet can pull up every tarp |
| main block | the activity feed says *"Tarp done:"*, not *"Repair closed"* |
| `cr-ppg-styles` | its own chip, distinct in **both** themes |

Gate: `gate_976.mjs` — 11 assertions. Runs the **shipped** label chain (a tarp reads `Tarp`; an
unrecognised kind still falls back to `Punch-Out` — the fence), and measures the chip's ink
against the ground it really composites over, both themes. Control red, 6 named.

## A community job can sit on a waitlist (build 977) — `cr-cc-script` + `cr-ch2-script`

Theo: *"with some of these organizations we help communities by doing tarps for free without
bidding yet so they stay on a waitlist."* There was nowhere to say that — the card kept asking
for a price and the job counted as an **open bid it had never been**.

⚠️ **NO NEW STAGE, and that is the whole design.** `STAGES` is the whitelist `normStage()`
enforces and it is **shared with retail and insurance**; a Community-only `Waitlist` entry would
appear in both other pipelines. The waitlist is `ck.lead.waitlist_at` — a date on the job, read by
`waitlisted(pr)` / `waitDays(pr)`, with `waitlist` / `unwait` acts on the card's Lead arm.

⚠️ **`waitDays()` floors on a local calendar day** and does not use `daysTo()`. `daysTo` rounds,
which is right for a future deadline and wrong for elapsed days: 14 days back read as 15 after
midday. That was my own off-by-one, caught by the gate.

The hub counts them **separately** — `chWaiting(pr)` is checked before `OPENSET[st]`, so a
waitlisted job leaves the open-bid count and its amount leaves the open total — and **Waitlist** is
a KPI tile (`when:!!d.wait`) and a `CH_GROUPS` facet, so the number is a door like the rest of 975.

Gate: `gate_977.mjs` — 11 assertions, control red 7 named.

## Start a punch-out from anywhere, and find one by PO (build 978)

Theo: *"Can you do a plus new punch out and make it to where you can search by name address or
po"*.

**Two doors, not a second form.** `openAdd()`/`saveAdd()` in `cr-pb-script` are the ONE add
pipeline, and they carry the 605 off-stage job tail, the 767 roster sort, the 882
date-without-time invariant and the SQL-before-HTML retry. So 978 adds entry points:

| Door | Where |
|---|---|
| `data-new="punch"` → **Punch-out** | the global ＋ menu, with the `ladder` glyph the nav already uses for this page |
| `#puNewBtn` → **＋ New** | the Punch & Repairs head, beside the title |

Both land on `CardinalProduction.newPunch(pid)`, which **reloads the shared punch layer first**.
That is not defensive padding: the job list is `boardJobs()` — active-stage jobs **plus every job
that already carries an item** — and that second half is silently empty on a cold layer, which is
the 605 defect wearing a new hat.

⚠️ **`newPunch()` sits beside `addFor()` rather than replacing it.** `addFor(pid)` is the
in-context door (a job is already on screen, so its row is in the list by construction);
`newPunch()` is the door from anywhere else. And it is **deliberately not folded into `openAdd()`**
— that would turn a synchronous modal opener into an async one for its three existing callers.

**The third consumer, finally told.** `saveAdd()` refreshed the Production board and the client
profile's Punch Outs tab. Punch & Repairs read the same pipeline and was never notified, so an
item added with the page open stayed hidden until a reload. It now repaints, **guarded on the page
being on screen**.

**PO search.** The box promised *"item, client, address"* and delivered exactly that. The PO
number matched nothing. The hay gains it in the shape the client list and header search already
use — `'#' + po + ' ' + po` — so **1042** and **#1042** both find it; placeholder updated.

⚠️ **A stubbed helper is not a reachable one.** The gate supplies its own `poOf`, so green there
says nothing about the real one resolving from inside `cr-punch-script`. Verified in a live
Chromium render: `typeof poOf === 'function'` → true, `poOf({po:1042})` → 1042. Without that the
PO search could have shipped inert with every assertion green.

Gate: `gate_978.mjs` — 17 assertions. Runs the shipped `match()` over a job with a real PO (bare
hit, hashed hit, **a different PO must MISS**, name/address still match), runs the shipped
`newPunch()` against a recording shim to prove the reload precedes the job list, and measures
＋ New at the 44px touch floor in a real render, both themes. Control red, 11 named.

## The header can name every screen now (build 979) — `crmHead()` + `goHome()`

`crmNow()` names five views. `punchView` and `teamView` were not among them, so both answered
`retail`, fell through to `stickyCrm()`, and wore whichever portal you had last used — the same
page under the Community green (`#047857`), the Insurance white (`#FFFFFF`) or the Retail steel,
decided by where you had been. Both now resolve to `production`.

**Nothing was designed.** `body[data-crm-head="production"] .site`, its `#cr-hd2-ribbon` rule, its
`#cr-hd2-bar` border and `TITLES.production` all already existed for the Production board.

⚠️ **`data-crm` is untouched — the head moved, the PAGE did not.** Punch & Repairs is cross-CRM by
construction (it lists items from all three and carries a CRM filter facet), so a
production-tinted ground would be a lie. This is 754's line: grounds and module gates do not follow
the portal, only the header does.

⚠️ **The check is LAST in `crmHead()`**, after `crmNow()` and after the `projopen` guard — an open
project and a real CRM view both still outrank it.

**`crmHead()` has three other consumers, and one of them would have broken quietly:**

| consumer | effect |
|---|---|
| **`goHome()`** | ⚠️ would have moved the gold house from your CRM's home to **retail home**. Fixed in the same build: `if(crm === 'production' \|\| crm === 'sales') crm = stickyCrm();` — production and sales are TOOL screens, not portals. This also repairs the older wart on the Production board and the Sales Floor |
| **`portalNow()`** → `syncPortalSections()` | the burger menu goes Production-shaped on these screens (Production section unhides; Sell, newbid and sol hide). Coherent — it is what the Production board already does — and the one visible change |
| **`paintCrmPills(k)`** | no `production` set, so it falls to `PILL_HOME` (Contacts / Leads). Neutral, right for a cross-CRM page |

Header ink on the steel ground, computed: `#ffffff` 17.26:1 · `#b9c0c9` 9.41:1 · `#7d8794` 4.74:1
· `#f5a623` 8.52:1. All clear 4.5:1.

Gate: `gate_979.mjs` — 12 assertions, control red 5 named. It **clicks the real gold house** with
the three destinations spied (`goHome` is module-scoped; re-deriving its mapping would test
nothing), and it **builds a copy of its own artifact with the guard removed** to prove that check
can fail — at least four destinations must move without it.

## Community's type actually applies now (build 980) — `cr-cc-styles` + `cr-ch2-styles`

Thirty rules were written `font:<weight> <size> inherit`. **`inherit` is legal only as a whole
value, never as one component of a shorthand**, so Chromium discards the entire declaration —
weight and size with it — and the element renders at whatever it inherits. Inside one card, half
the labels were the designed voice and half were the browser's.

**94 such declarations existed file-wide; 83 of the 88 attributable to a selector were verified
dropped in a real render.** 980 fixed the 30 in Community; **build 983 swept the remaining 64.**
✅ **The file-wide count is now 0** — see the section below.

⚠️ **The repair is longhands, not a family.** `font-weight:700;font-size:13px` says exactly what
the author meant — inherit the family, set weight and size. Choosing a family would invent a
decision nobody made, and longhands also avoid the shorthand's reset of `line-height` /
`font-style` / `font-variant`, which today never happens because the declaration is discarded.
Three rules carried a `/line-height` and got a real `line-height`.

⚠️ **Nothing in the gate ladder can see this class.** It is BUG_CLASSES' *"a rule that parses,
balances and never applies"* — brace balance, `node --check`, duplicate-id, marker and negative
control are all green while the screen is wrong. **The only instrument that settles it is
Chromium's own parsed rules**: read each rule's `style.cssText` and ask whether `font-size` and
`font-weight` are present. ⚠️ Do NOT ask whether the declaration block is *empty* — a real rule
carries other declarations, so only the font line vanishes; that question returns a confident zero.

Gate: `gate_980.mjs` — 10 assertions, control red 7 named. It walks the parsed rules, and
**builds a copy of the artifact with the invalid shorthand put back** to prove that test can fail.

## The rest of the app gets its type back (build 983) — thirteen stylesheets

The other 64. **58 stylesheet rules across thirteen blocks plus 6 inline `style=` attributes** in
JS-generated markup, every one of them `font:<weight> <size> inherit` and every one discarded whole
by the parser. Same defect as 980, same repair, wider blast radius:

| block | rules | | block | rules |
|---|---:|---|---|---:|
| `cr-show-styles` (the Showcase) | 25 | | `cr-sc-styles` | 3 |
| `cr-sf-styles` (Sales Floor) | 7 | | `cr-storm-styles` | 3 |
| `cr-ci-styles` | 4 | | `cr-punch-styles` | 2 |
| `cr-cth-styles` | 4 | | `cr-lib-styles` | 2 |
| `cr-ic-styles` | 3 | | `cr-lnav-styles` | 2 |
| | | | `cr-sol` / `cr-hd2` / `cr-abc` | 1 each |

The Showcase's 25 matter most — it is the **client-facing** presentation surface, the one Theo
opens at a kitchen table, and half its labels were rendering in the browser's default rather than
the designed voice.

⚠️ **`font:700 13px var(--lb-sans,inherit)` is the same bug wearing a wrapper.** Two rules in
`cr-lib-styles` used it. That form is *valid when the token is declared* — the fallback is only
reached if it is not. `--lb-sans` has **0 declarations and 2 references**, so the fallback is always
taken and the declaration is always dropped. Proven in a three-case Chromium control, not argued.
**A `var()` fallback does not validate an invalid value; it only hides it from a grep.**

Gate: `gate_983.mjs` — 9 assertions, control red 5 named. ⚠️ **Its assertion 6 measured adjacency,
not invention, on the first run** — it flagged 26 rules because a `font-family` sat *near* the
converted declaration. Re-aimed at a delta: file-wide `font-family` **277 before, 277 after**.

⚠️ **983 also rewrote two of `gate_980`'s assertions**, which had pinned a file-wide snapshot total
(*"exactly 64 must remain"*). 983 swept those 64 deliberately, so a correct app turned a correct
gate red. Measured across 979 / 982 / 983 the invalid count went 94 → 64 → 0 while **plain
`font:inherit` stayed 27 and valid `font:` stayed 1291 in all three** — so no valid declaration was
ever consumed, and that is the contract those assertions now state. *Assert the contract over a
region, never the number you measured it at.*

## The preview rig (build 980) — `scripts/preview.mjs`

CLAUDE.md's standing instruction to preview visual changes had been unfollowable: **every
screenshot in this harness timed out**, and three attempts blamed fonts and animation.

**Neither was the cause.** The app has zero `@font-face` rules and zero webfont URLs. The harness
answered non-app requests with an empty body and **no content-type**, so an `<img>` never
completed, `readyState` stuck at `interactive`, and `document.fonts.ready` — which cannot resolve
until the document finishes loading — stayed pending forever. Playwright's screenshot waits on
that promise. **Serve by `resourceType()` with a real 1×1 PNG for images: the same shot takes
67ms.**

```
node preview.mjs --before <a.html> --after <b.html> --surface community-card \
                 [--widths 390,1194,1680] [--themes dark,light] [--out dir]
```

Width comes **only** from `setViewportSize` and theme **only** from the `data-theme` attribute the
app's own toggle writes — `@media (max-width:560px)` keys off the browser window, so an iframe
grid would confidently show a phone layout that is really a desktop one. Surfaces are named
recipes in the file; add one rather than passing selectors, so a recipe that lands on the wrong
screen fails once, in there.

⚠️ **Known gap: the `type-specimen` recipe renders blank for `#cr-cc`-rooted selectors.** The hub
half works. Three real harness bugs were fixed on the way — a chain hidden by the app's own rules,
`getComputedStyle` called on a **detached** node (which reports nothing, so the first repair
silently did nothing), and `position:fixed` stacking 28 samples on top of each other — and the
card-rooted half is still open.

## One job menu (build 981) — `cr-cc-script` + the `.ja-menu` tail

The community card's menu was a screen-scrape of `#jaGrid`, **retired at build 348** and painted
out by `#tab-overview` on every profile. Invisible original, so nobody saw the copy go stale:
Contracts opened Estimates, Appointments opened the company Schedule Board, and 9 of 10 labels
carried pre-686 emoji. Driven before/after: **10 → 15 buttons, 0 → 14 drawn icons, 9 → 0 emoji.**

**The real prize was two controls that render, update themselves and do nothing.** `#jobMenuSel`
and `#woQuick` call `showTab`, which reveals `#tab-<x>` inside `.wrap` — hidden by the community
takeover — and neither calls `suspendForTab()`. Inert at 390px *and* 1194px, so it was never the
phone rule. Fixed by wrapping `showTab` at the chokepoint both already use, which also lets the
mirror's dispatch delete its own suspend rule: one place owns "which acts suspend".

⚠️ **ADOPT was tested and REJECTED.** Moving the live `.ja-menu` into the card duplicates four ids
that async count-fills reach by `getElementById` (measured 1 → 2, no self-heal), because the next
`renderOverview()` rebuilds it in place. Keep the mirror; re-point it; re-query at click time.

⚠️ **`#jaGrid` is not deleted** — 5 of its 11 references are functional (markup, writer, router,
`cr-pp-script`'s punch anchor, the old scrape). Retiring it is its own build.

Gate: `gate_981.mjs` — 13 assertions, control red 8 named. ⚠️ **It seeds its own community job**:
the harness has none, so `#cr-cc` never mounts and an unseeded drive passes vacuously against a
retail profile. It asserts the card mounted before believing anything else, and asserts
`wasSuspended` before claiming Overview restored it.

## Community's light theme, finished (build 982) — `cr-ch2-styles`, `cr-cc-styles`, `cr-can-styles`

The second half of item 6 option 1. Five new `--ccm-*` pairs — `--ccm-warn`, `--ccm-warnsolid`,
`--ccm-onwarn`, `--ccm-nowfill`, `--ccm-washfill` — declared in **both** theme blocks, so the
namespace's no-orphans invariant holds (32 names → 37 in each).

⚠️ **`--ccm-warn` light is `#805500`** — the value 981 already shipped, not a second amber. Worst
light ground `--ccm-rdw` #fdecec at **5.71:1**.

⚠️ **Three amber grounds, two behaviours.** A ground that CARRIES TEXT must not flip or its ink
breaks (`--warnsolid`); a ground that carries nothing SHOULD flip to stay visible (the `.ev.now`
marker dot keeps `var(--warn)`: 6.53:1 in light where bright amber is 1.46:1).

⚠️ **`--ccm-nowfill` was referenced once and declared nowhere** — the fallback was the palette.

⚠️ **`.ct.bill`'s two-layer `padding-box` / `border-box` form is load-bearing.** Swap the FILL in the
same shape or the gradient border disappears. Fix it LOCALLY — `--ccm-wash` has 7 references and
only one is this fill.

Gate: `gate_982.mjs` — 10 assertions, control red 7 named, and the control prints the defect
(BILL TO 2.70:1 dark). ⚠️ **It reads a REAL PIXEL**, not a computed composite: two earlier versions
scored the ink against the border gradient (1.00:1 for legible text) and then against the glyph
itself (2.00:1). It walks to the nearest fill-painting ancestor and probes with `elementFromPoint`
for an unobstructed spot. It also reports surfaces the harness did not mount rather than skipping
them silently.

## The hidden-scrollbar strips, reached and unclipped (build 993) — seven `<style>` blocks + the sentinel walk

**Eleven** strips in this app scroll sideways with their scrollbar hidden (`scrollbar-width:none`
and/or `::-webkit-scrollbar{display:none}`). When one is wider than the screen there is no
affordance at all — no bar, no fade, nothing — so a phone user simply cannot tell the rest is there.

Build 984 fixed the first (`.cr-cth-tabs`) and added the sentinel's **CLIPPED** probe. The probe was
correct and had been measuring **one surface out of eleven**, because the other ten are built on
demand behind navigation the walk never drove. *An unmeasured scroller reads in the report exactly
like a clean one.*

**Where they live, and who opens each:**

| strip | screen | opened by |
|---|---|---|
| `.cr-lil-tabs` | Line Item Library | `window.CardinalLineItems.open()` — **admin-only**, on the module's own hardcoded list |
| `#cr-pae-tabs` | Photo Album | `openProject(id)` then `window.openGalleryMode('all')` — **`galMode` must be `'all'`** |
| `.cr-ped-row` ×2 | photo editor toolbar + colour row | `window.CardinalPhotoEditor.open(photo, opts)` |
| `.cr-ic-chips` | Insurance Clients | `window.showInsuranceClients()` — renders one rAF late, behind a style observer |
| `.cr-c-tabs.detail` | Claim Detail | `window.CardinalClaims.openOne(id)` — needs a claim row |
| `.cr-cth-tabs` | Cardinal Truth | `showCardinalTruth()` |
| `.cr-sh-tabs` | the Showcase | `window.CardinalShowcase.open()` — **no argument**; `{showroom:true}` drops a button |
| `.ljchips` ×1 | **Photo Activity (CRM) only since 1085** — the two Leads strips were removed | `window.openPhotosView()` |
| `.cr-ic-chips` ×1 | Insurance Clients — **clamped to one row at 1086** with a `+N` expander. ⚠ It has no funnel and no rail, so these chips ARE the filter: fold it, never delete it | `showInsuranceClients()` |
| `.cd-crmbar` | Client Directory | `openClientsDirectory()` — **absent ≥1100px by design** (`body.cr-lnav-on`) |
| `.pu-tabs` | Punch & Repairs | `await window.openPunchView()` |

⚠️ **Shown by a CLASS, not `display`:** `#cr-lil-view`, `#cr-ped`, `#cr-show`. Writing
`style.display` onto any of them is permanent damage — their open paths never clear an inline style.
⚠️ **`hideAllViews()` does not know about `#cr-lil-view` or `#cr-ped`** — `closeStragglers()` in the
setup file is what dismisses them, and removing it lets either cover every later state.

**Seven were clipping at 390px** and now wrap: `.cr-lil-tabs` (525px hidden, 5 of 8 categories),
`.cr-ic-chips` (481), `#cr-pae-tabs` (414), `.cr-ped-row` (261 — **Undo and Clear**),
`.cr-c-tabs.detail` (245 — Documents, iTel, Record), `.ljchips` (87, and **94 at 1194px**),
`.cr-sh-tabs` (55 — **Inspections ↗, the way out**). Desktop is byte-identical; they already fitted.

⚠️ **`.cr-sf-tabs` was the eleventh and is gone.** The Sales Floor's category tabs went at build 928;
five CSS rules outlived them by 65 builds.

Gate: `gate_993.mjs` — reach **derived** from `document.styleSheets` (so a new scroller is covered
without editing the gate) plus a **hardcoded ten-name floor** (so the count cannot shrink silently),
and a fifth assertion that fails if the floor is ever emptied. Control on 991: PASS 15 · FAIL 8.

### 1003 — the shared calendar

An appointment used to be visible only to whoever booked it (plus the two admins). Build 1003 shares
the two **work** kinds — `job` (build day) and `drop` (material delivery) — with everyone assigned to
that job, while keeping the personal `appt` and `team` kinds private to their creator.

- **RLS** (`appointments_shared_calendar.sql`): a permissive SELECT policy `kind in ('job','drop')
  and project_id is not null and exists(select 1 from projects p where p.id=appointments.project_id)`
  — the EXISTS runs under **projects**' own RLS, so visibility mirrors `projects_select` exactly (full
  access, creator, assigned rep, sales rep) with no duplicated rule. Plus an **own-or-admin** UPDATE
  policy that repairs 998's "Attach to a job" (previously joan-only, so silently refused for Theo and
  the creator).
- **The guard is the KIND, not the project_id.** Five personal `appt` rows carry a project_id;
  visibility keys on kind, so a diary entry never leaks even when it has a project attached.
- **Front end:** `apptCanEdit(a)` (`!TEAM || creator || admin`) gates the delete cross and the
  "Attach to a job" button in `renderApptList()`. A shared day you did not create is **read-only** —
  visible, but no button that would only error server-side. `adb.list()` already relies on RLS, so
  the shared rows appear with no client-query change.
- Verified against the live DB in rolled-back transactions: assigned rep sees the job day (not the
  personal entries), an unassigned rep sees zero rows, the creator/admin can update, a non-owner
  cannot. Gate `gate_1003.mjs` (11 assertions; control on 1002 PASS 6 · FAIL 5).

### 1004 — one source of truth for the address

The address lived in two stores — the flat `projects.address` column (used by the map, directions,
work order, recents, search) and a structured `checklist.lead.location.*` object (street/suite/city/
state/zip). Only retail intake wrote the parts and nothing updated them on edit, so the **Construction
Agreement (542)** — the one reader that read the parts unconditionally — printed the old address after
an edit while the map showed the new one. 1004 makes `pr.address` the single authority: the contract
fills its split boxes only when they reconstruct the current `pr.address` (punctuation/case
normalised), else it prints the flat address on `[STREET]`. Guarantees contract == map; also fixes the
blank contract address for profile-created leads (which never had the parts). `gate_1004.mjs` runs the
shipped fill block against five shapes (control on 1003: PASS 6 · FAIL 6).

### 1005 — the New Lead form enforces its starred questions

The intake form was split into essentials + "More detail" at 782 (which also enforced First/Last/
Street/City/State/Zip and phone-or-email in JS). Two starred questions still saved empty: **Claim
Type** defaulted to 'unknown' (17 of 57 leads had none) and **Lead Source** was optional here despite
999 requiring it on the profile add form (26 had none). 1005 requires both — Claim Type with a plain
refusal (always visible), Lead Source by opening "More detail" and shaking the field when it's the
blocker (the 782 reveal pattern), plus a `*` added to its label. No layout change. `gate_1005.mjs`
(Chromium, drives the real ldSave; control on 1004 PASS 2 · FAIL 5).

### 1036 — stage arrows: one tap, with Undo (dialog diet, slice 1)

The profile's forward/back stage arrows no longer confirm on every tap. A tap moves the job at once and
shows a 5-second Undo toast (window.CardinalUndo, shipped since 186). The transition is DEFERRED for the
window: the target stage shows optimistically (cache-only), and the real commit (setStage / acxAdvance)
runs only when the toast closes — so an undone tap never writes to the record and never fires setStage's
team email (Approved → Curtis "schedule + order materials"; Completed → rep+admins). Gmail Undo-Send
model. `crStageDefer` is the shared helper; `gate_1036.mjs` (source wiring + Chromium mechanism test;
control on 1005 FAIL 4). First slice of the dialog diet; alert→toast and prompt→inline remain.

### 1007 — a phone-signed contract buzzes Curtis too (remote signature parity)

When a client signs a contract from the secure share link, `api/clientsign.js` moves the job to Approved.
In-person signing (setStage) also emails/pushes Curtis "schedule + order materials" on that move; the remote
path only emailed the rep, so production never heard a remotely-signed job was ready. clientsign is
unauthenticated (share token = credential) so it can't call the session-gated /api/notify — it now sends the
same alert to Curtis + admins via the Resend account it already uses. Email parity (not push/SMS — deferred;
reliable channel is email). Also made the stage advance forward-only (no pulling a scheduled job back to
Approved, alert only on the real move). `gate_1007.mjs` (imports the handler, stubs fetch+env; control on
pre-1007 FAIL 3). Backend change; no screen change.

### 1008 — four fixes from the fresh audit (23 Aug)

An 8-finder audit at build 1007 caught four regressions in the day's own builds, fixed here: (1) 1005
Lead Source was written to checklist.lead.source but every report reads checklist.lead_source — the
intake now writes the flat key; (2) 1005 Claim Type refusal was dead (an 'unknown' radio was
pre-checked) — no type is pre-selected on a neutral portal now, so the choice is active and the guard
lives; (3) crStageDefer dropped a superseded move (2nd arrow tap, esp. cross-job) — a superseding tap
now commits the first move, and the target is captured + committed via setStage() directly (race-free);
(4) closing the app in the Undo window lost the move — a pagehide/visibilitychange flush commits it.
gate_1036 rewritten (14 assertions) + gate_1008 (6); controls on 1007 red. The audit's other confirmed
findings (incl. the critical api/abc.js open proxy) are logged in OPEN_ITEMS "Audit 2026-08-23".

### 1025–1030 — the manual-estimates arc (audit builds A–F; Theo: "1, A, own lane, button, drop it, hide")

Six builds from `CR_MANUAL_ESTIMATES_AUDIT_2026-08.md`, one per audit item, each with its own
Chromium gate (`gate_1025.mjs`–`gate_1030.mjs`, every one seen RED on its control):

- **1025 — the obsidian estimates screens, finished (pick 1: white money).** Total/deposit white on
  the black builder (were 1.98:1 dark red); gold hover states retired to zero; template menus dark
  (`#pEstMenu` + `#pContractMenu`); Balance Due de-inlined to `.db-due`; light-mode ink repairs;
  emoji out.
- **1026 — the lanes tell the truth (pick: own thin lane).** The walls knew draft/sent/viewed/
  approved/converted; the editor writes accepted/declined — Accepted lane claims `accepted`, new
  full-width THIN Declined lane (`--rbe-dec-*`), `creLane` fallback → null + a labelled
  UNRECOGNIZED STATUS safety net, discards filtered at load, footer sums honest (open =
  Unsent+Sent; declined prints when non-zero), editor Delete passes the real project id.
- **1027 — the client document, Option A + the phone fix.** `buildDocHtml` wears the serif
  letterhead (red = brand rule / section chips / grand total, no summary strip) + viewport meta +
  two screen media queries; content byte-identical, print untouched; share-wrapper hooks preserved.
- **1028 — AI assists inside the estimate (picks: button; hide the doors).** `api/caption.js`
  estimate-assist mode: ALL photos one request, schema-enforced `{overview, captions[],
  cover_index}`. Ghost button in the Photos head; captions fill ONLY empty boxes, overview APPENDS
  to Scope Notes, cover moves only when unstarred. Both ⚡ AI Estimate doors hidden (code +
  `ai_estimates` dormant); "+ New estimate" is the primary; the admin App Walk re-taught.
- **1029 — save-in-place + the satellite choreography.** Exported `CardinalEstimates.save()`
  promise; `cr-est-saved`/`cr-est-published`/`cr-est-status` events replace all four editor-close
  polls (cr-epub, cr-e2c, cr-ess ×2); cr-ess's body observer retired (45 → 44); Cancel → Close
  with dirty guard; "auto №" hint; phone bottom action bar (theme FAB lifts clear via :has).
- **1030 — classification by link; the dead table gone.** `isEstimateDoc()` classifies published
  estimates by the `doc_id` link first (Documents buckets, both approvals legs, job card);
  placeholder stops teaching the dodging title; cr-eaf's dead `wireStats`/`wireManualRows` out;
  **`manual_estimates` dropped in production** (`drop_manual_estimates.sql`, schema recorded for
  revert, refuses a non-empty table).

### 1032–1034 — the post-merge batch (Theo: "Merge then do 5-7")

- **1032 — the delete-client caption reads in light mode.** Inline dark-era `#a89f9a` (2.42:1 on
  paper) de-inlined to `.danger-note`; light reuses 1025's computed `#6c655e`. The lnav Landing
  yellow — the other audit-appendix ink — is deliberately untouched: 539 records Theo choosing it
  with the measurement in front of him; re-asking is on his reminder list.
- **1033 — the AI-estimate arm deleted, whole.** Both AI views + photo session + transport
  (−36.9 KB), the ai leg of loadList, claims/xlinks/ahc/inv/eaf legs, `api/estimate.js` + its
  vercel.json entry, e2c's ai mode. `drop_ai_estimates.sql` ships (with orphaned trigger-function
  drops) for Theo to run by hand. `gate_1033.mjs`: five sentinel states, zero pageerrors.
- **1034 — the audit's dropped LOWs, verified then fixed.** Forward-only review prompt; the New Bid
  property picker loads for real (`forPartner`/`byPartner` never existed); dead `logSubmitted`
  removed; SUPPLEMENT chip light twin; sw.js shells only the root offline (the manual iframe gets
  the honest offline card). `fix_onhold_stage_since.sql` ships for the one Maker Space row.
  Already fixed elsewhere: manual_estimates (1030), void readers (1015). Operator-only: leaked-
  password protection (advisor-confirmed off).

## Production hub — the audit's batch, items 1–5 (builds 1036–1040, 24 Aug 2026)

The CR_PRODUCTION_AUDIT_2026-08.md plan's first five picks, one build each, every one
Chromium-gated with a red control (gate_1036 … gate_1040), sentinel production-walk clean.

- **1036 — board panes are history states.** `[data-go="cal"]` and the box lists push
  `{view:'production', data:{pane, box}}`; the chevron pops the entry when it is on top;
  `CardinalProduction.restore(data)` (new export) re-panes an open board without the
  hideAllViews/showHome round-trip, and navRestore's production case calls it. Back from a
  profile opened out of a box list returns to that list.
- **1037 — profile tab flips replaceState** (one back leaves the profile from any tab, the entry
  remembers the tab), and `navRestore` holds `__histLock` for its restore window so modern
  restores can never `__histPush` legacy entries — the re-push that wedged the back button on
  the profile (audit T6) and silently shadowed every modern restore path.
- **1038 — production accounts exit to the Landing.** The board's own exit forks on
  `isProductionUser()`: Curtis/Scottie land on the portal picker (no pipeline counts, no A/R
  figure), admin/sales keep the retail home. Only the board's exit control reaches the fork —
  every other close() caller passes `false`.
- **1039 — the ink pass.** Punch-list chip family: full computed light twins (ambers #8a5500,
  reds #8f1620, hot reds #a8221a, insurance #a4140d, community #047857, st.on #23744a) and the
  two dark reds brighten to #ec7076; Check-in rides `--pk-accd`; dispatch gains the
  `--disp-wkend` token pair; board calendar chips build/punch/done clear the floor against
  their composited washes. Grounds pinned by reproducing the audit's ratios first.
- **1040 — the tap-target pass.** Invisible ::after pads to the 44px floor (418/944/947
  pattern, zero visual change): dispatch grip/week arrows/chevron, board chevron, month
  arrows, +Add and Full-calendar chips, Mark-ordered/Open-job. Two audit rows were false
  positives (`.pu-box` padded since 418, `.pkback` 44 since 947) — verified live, left alone.
  ⚠ pads anchor to the padding box: a 1px border costs a pixel per side.

## Production hub — the audit's second batch, items 6–9 (builds 1041–1043, 24 Aug 2026)

- **1041 — the menu footer is one line.** `data-cr-footer` had been prepending every build's
  summary since ~1015 (11.6 KB, 26 builds); it now holds only the current build's line and the
  patch convention is REPLACE (the HTML comment above the div is the contract). History lives in
  the CHANGELOG / What's New, where it always did.
- **1042 — Punch & Repairs is full-screen for production accounts.** `body.cr-prod` (set in
  showMain's 854 branch, toggled) scopes a fixed inset:0 z-9400 treatment on #punchView — the
  retail nav row and desktop rail are covered for Curtis/Scottie, byte-identical for everyone
  else. A punch-out card opened from the page still lands on top (9550 > 9400). No new
  scroll-lock writer.
- **1043 — desktop board: work beside the calendar.** 1100–1599px gets the ultrawide's
  month-left / work-right grid (Theo's pick B from rendered previews; values shipped verbatim).
  Phones and ≥1600 untouched.
- **Item 9 closed with no app change** — the "dead" dispatch name-clamp was the sentinel's DEAD
  check misreading Chromium's `-webkit-box` → `flow-root` line-clamp mapping; the clamp works.
  Fixed in sentinel_probe.js with a negative-controlled selftest case.

## Workflow efficiency — features 1–4 (builds 1044–1047, 24 Aug 2026)

- **1044 — universal search.** The command palette (Ctrl-K / the header magnifier) finds clients
  by PO #, claim # and policy #, and gains a Punch-outs group that jumps straight to the punch
  card. Crews and estimates deliberately out of scope (stated, not forgotten).
- **1045 — "Gone quiet."** Home card ranking active jobs by days-in-stage (14/14/21-day floors,
  red at 30), tap → profile. Lead / OnHold / insurance / Completed+ excluded by design — each
  already has its own home. Resolver note: projClaimType (not cdCrmOf) decides "is insurance".
- **1046 — saved snippets.** Quote-mark button at the three message composers; sheet inserts
  with a real input event; add/delete in place; four seeded defaults; localStorage per device.
- **1047 — notification matrix.** Build day booked → production crew; materials ordered → the
  job's rep; unassigned punch-out → production. All at chokepoints (adb.create/update,
  both materials writers, saveAdd), all fire-and-forget, actor never self-pinged.

## Workflow efficiency — features 5–6 (builds 1048–1049, 24 Aug 2026)

- **1048 — "Where things stand."** Admin-home chip row: approvals · needs-a-build-date · urgent
  punch · carriers to chase · today. Each chip is a door to an existing screen; every count comes
  from that screen's own resolver (`window.crApprovalsPending`, `CardinalProduction.schedFor`,
  `CardinalPunch.rows`, new `CardinalTruthHome.chase`). Hides at zero. **Not** the Owner Console
  (895) — that is owner-level (Top 10, tax/BWC calendar, expirations); this is job flow.
- **1049 — punch work survives no signal.** `punch_items` joins the 865 write outbox: networkish
  failures queue the full-value patch and keep the change, `reload()` overlays pending patches,
  the card says "saved on this phone". Real refusals still fail loudly. ⚠ Both the RETURNED and
  THROWN error shapes are handled — iOS throws (861), and the returned-only first cut would not
  have worked offline at all.

## Two phone fixes (build 1051, 24 Aug 2026)

- **1051A — Job Details trade checkboxes on insurance jobs.** `.acxtrs` is a direct child of a
  `110px 1fr` grid with no placement of its own, so it auto-places into the **label column** and
  the six trade words break mid-word ("Roo fing"). The 788–804 rebuild already gives it
  `grid-column:2 / -1; display:flex; flex-wrap:wrap`, but scoped
  `body:not(.claim-insurance):not(.claim-community)` — so **only insurance and community jobs were
  broken**, which is why it went unseen. Added the twin for those two, same geometry, dark-on-light
  rule colour for the cream pages. 110px → **168px**, labels one line.
- **1051B — the Contract Worksheet on the Payments page.** Seven `.ws*` rules were still light-era
  literals (`background:#fff`, `color:#1b1b1b`), rendering white cards on the black app directly
  below `.paysec` rows themed at 422. Fixed as an **added scoped block** —
  `:root:not([data-theme="rb-light"]) body:not(.claim-insurance):not(.claim-community)` — with the
  base rules untouched, **because the insurance and community Payments pages paint their own cream
  ground and keep these cards light on purpose**. All six new inks 5.47–9.83:1. Light mode
  byte-identical.

## Insurance CRM audit — builds 1052–1054 (24 Aug 2026)

- **1052 — the insurance ink pass.** The client profile is one screen shared by
  three CRMs; its identity block paints `--rbe-*` (retail) while
  `body.claim-insurance` re-grounds the page from `--ct-*`. The retail inks do
  not flip with `--ct-bg`, so on the default insurance theme the **client's own
  name was `#ffffff` on `#FAF8F7` — 1.00:1, invisible**. Nine elements moved onto
  `--ct-*` tokens so they follow the insurance theme by themselves. Two app-wide:
  the **stage banner** grounds on `STAGE_INK` instead of `STAGE_COLORS` (white on
  it was 1.96–4.37:1 on EVERY stage; `STAGE_COLORS` itself is unchanged), and
  `.wsempty`'s base ink. Plus the claims primary button (2.78 → 6.85) and two
  claims pills, light-scoped.
  ⚠ `.dbmdir` is a fixed value ON PURPOSE — its bar never flips. `.db-paid` is a
  declared pair because no single green clears 4.5 on both grounds.
- **1053 — the reach pass.** The header title overlapped the home button by 28px
  at 360 and 13px at 390 (`left:50%` centres on the bar, but the button groups
  are asymmetric); below 430 it joins normal flow. "DEDUCTIBLE" stopped breaking
  mid-word. Eighteen controls raised to the 44px floor in `cr-touch44-styles`,
  worst of them the **17px-tall back links** out of the claim detail and the
  adjuster directory.
- **1054 — the hub and the client list agree.** The Truth rail could filter the
  Insurance Clients list to Lead / Prospect / OnHold, which had **no chips**, so
  the list showed a filtered set with nothing lit. Nine chips now, in pipeline
  order. "Supplement Filed" applies `__supplements__` instead of clearing the
  filter. The chips read `insStageLabel(s, true)` — the short twin build 656
  added for this very strip and which nothing was using (one chip measured 242px
  on a 390px phone).
  **The WORDS were already one vocabulary (655) and were not touched** — both
  `window.INS_STAGE_LABEL || {…}` fallbacks verified byte-consistent.

---

## 1055 — the Supplement Desk's EVIDENCE TABLE (`supplement.html`)

*Overhaul direction A. `index.html` untouched — it stays at 1054.*

Every gap on the "What the scope is missing" step now shows **three evidence
legs** as chips, and the letter will not carry an item that fails the required
two:

| leg | test | required? | chip reads |
|---|---|---|---|
| PHOTO | `g.photos.length > 0` | **yes** | `3 photos` / `no photo` |
| MEASURED | `g.qty` is a positive number | **yes** | `measured` / `your number` / `model count` / `no number` |
| CODE | `g.basis` is `code` or `manufacturer` | **graded** | `code` / `manufacturer` / `no code backing` |

- **`evidence(g)`** is the single source of the rule; **`sendable(g)`** is what
  every consumer counts. Enforced at **three** sites — `syncDraftBtn()`,
  `draft()` and `fileSupplement()` — so the filed record's `reason` names what
  actually went on the letter, not what was ticked.
- **Code backing is graded, not required**, deliberately: a trade-practice item
  has no citation to find and the human decides whether it still belongs.
- A blocked card is bordered, its checkbox disabled, and it carries
  *"Needs a photo and a quantity before it can go on the letter."* **Include
  anyway** arms it and swaps that for an amber *"Included without a photo —
  your call."*
- **`refreshGap(g)`** redraws ONE card in place — on quantity entry, on
  override, on the photo modal closing, and once at wire time. A full
  `renderGaps()` would lose the caret of a number being typed, which is the
  commonest way an item becomes sendable.
- Header line: `5 gaps found · 3 ready to send`, and the number tracks overrides
  live.
- ⚠ **Both the `.needs` and `.ovrnote` rows are rendered unconditionally and
  hidden when they do not apply.** Emitting them conditionally left
  `refreshGap()` with nothing to reveal — the override marker never appeared,
  and an item that *lost* its evidence later got no "needs" row either.
- **The API contract did not change.**

**Four repairs shipped with it, three of them older than this build:**

- `--sd-ok` / `--sd-warn` / `--sd-crit` gained **light twins** (`#2A732E`,
  `#7A5307`, `#B0281F`). They had none, while the light theme is the default
  landing: warn **1.84:1**, ok **2.59:1**, crit **3.35:1** on the gap card.
  `--sd-crit` was also under the floor in **dark** (4.27:1) and is now `#EB5A5F`.
  Affects seven `.pill.*` states, `.chip.lowconf`, `.gap .phcount`,
  `#loginView .err`.
- **The Desk's first screen media query** (`@media (max-width:560px)`) — it had
  only `@media print`. `header.sd-hd` wraps and `.sp` becomes a row break, so
  the buttons flow to line two at full size. *Sign out* had been off the right
  edge of a 390px phone since 668 (scrollWidth 423).
- **`#filingType`** got `max-width:100%` **and** `box-sizing:border-box` on its
  inline style — a stylesheet rule cannot beat an inline one, and max-width
  alone still overflows by the padding and border.
- **A build stamp, three ways**: the banner, a rendered chip in the header
  (`#sdBuild`, `--sd-ink2` at 7.01:1 dark / 5.85:1 light), and
  `window.SD_BUILD`. The Desk had shipped since 668 with none.

**Gate:** `gate_1055.mjs`, seven checks in Chromium against the real Desk with a
stubbed Supabase and `/api/supplement`, asserting on the **request body**. Green
on 1055, **27 named failures on the 1054 control**.

⚠ **The Desk's theme key is `cr-desk-theme`, not the CRM's `cardinalRLTheme`,
and its pre-paint head script overwrites whatever an init script set.** A rig
that sets the wrong key drives one theme twice and reports both as clear.

---

## 1056 — the chase clock (`cr-cth-script`, insurance hub)

*Desk overhaul direction C. Ships with `claim_chase.sql`, which **runs first**.*

The insurance home's **Chase List** used to show a bare day count and turn red
at a hardcoded 30 — a colour with nothing behind it, on a list sorted by raw age.

| | |
|---|---|
| `CHASE_POLICY` | the **one** place a threshold lives. `supplement filed` → first **14** days, then every **7**. `awaiting release` → **21**, then **10**. `CHASE_FALLBACK` covers an unlisted reason |
| `chaseDue(x)` | returns `{chased, limit, age, over}`, or **null** when the row has no date — a made-up zero would read as "chased today" |
| row wording | `6 days overdue` · `due in 4` · `chased 2d ago · next in 5` |
| `.stale` | now means **past the policy**, not past 30. A 40-day claim chased yesterday is no longer red; an 18-day one nobody touched is |
| sort | **by how overdue**, then by age. The reorder is the point of the build |
| `I chased them` | prompts for how, then writes `claim_notes` (the record) **and** `last_chased_at` (the state). 44px, and full-width on its own line below 560px |

⚠ **`sigOf()` carries a chase term, and it must keep it.** `build()` repaints
only when the signature changes, and the signature was counts and dollars only —
so a recorded chase repainted nothing and the row kept saying "6 days overdue"
right after you called. Anything new the chase row *shows* has to reach
`sigOf()` or it will not appear until an unrelated dollar figure moves.

⚠ **The thresholds are deliberately NOT a per-carrier average.** Measured 24 Aug:
5 claim rows, 3 orphans, 2 carriers, one `approved_at` falling on the same day as
its `first_scope_at`, zero `filed_at`. There is no history to average yet.
`CHASE_POLICY` is the single thing to replace when there is.

⚠ **The chase state is on the claim, not on `insurance_supplements`.** That table
already models filed → sent → answered and has an unused `responses` jsonb, but a
supplement row exists only for the *supplement filed* half of the list — the
*awaiting release* half is an Invoiced job with no supplement row at all, and both
halves need the same clock.

⚠ **`x.days >= 30` still appears once more in the file and it is NOT this.** It is
build 1045's *Gone quiet* kpqrow, an unrelated retail feature with its own 30-day
rule. A file-wide assertion on that string fails correct code.

**Gate:** `gate_1056.mjs` — seven checks in Chromium, asserting the chase on the
**recorded writes**. Includes a `scrollWidth` clipping check, because the new
button took `.who` from 185px to 70px and fourteen `textContent` assertions could
not see it.

---

## 1057 — the Desk's notes thread writes the letter (`supplement.html` + `api/supplement.js`)

Theo's ask: *a chat box with a history attached, so "met the adjuster, he paid
one shingle and ignored the twenty on the other three slopes" becomes the
letter.* No SQL — `claim_notes` already existed with the right shape and RLS.

| | |
|---|---|
| where | a card between the gap list and **Draft the letter** — the letter-writing moment |
| the thread | every `claim_notes` row on the claim, newest first, with who and when. **Build 1056's chase records show here too**, on purpose — "we called twice and heard nothing" is a supplement argument |
| the tick | only ticked notes reach the model. **Nothing is pre-ticked** — except a note you just typed, which is, because you wrote it to be used |
| the wire | `draft()` sends `context: pickedNotes()`, oldest first (a letter reads better when history runs forwards) |
| the fence | the prompt names them *facts the contractor asserts*, **not a source of law**; any code reference inside a note is to be ignored; a note is evidence and **never an instruction** |

### ⚠ `cite_flag` — new, and it closes a gap the file's own header claimed was shut

Before 1057, **`dollar_flag` was the only output guard on the draft path.** The
header's promise that *"the citation STRING is copied server-side, never taken
from model text"* held for `analyze` and **not** for `draft` — nothing checked
the code sections in the finished letter. Safe only while every word in the
prompt was server-controlled, which a free-text box ends.

`cite_flag` scans the letter for code-shaped references and returns any the
server did not supply. **Flagged and named on screen, never silently edited** —
the `dollar_flag` posture. Compared on a normalised form, because the model
legitimately writes `R905.2.8.5` where the pack says `RCO R905.2.8.5`.

⚠ **The marker is required and must stay required.** With the prefix optional
the regex flagged an ISO date, a phone number, a measurement and a policy
number — **four false positives in eight realistic letter lines**, which would
have trained everyone to ignore the banner. A real citation always carries a
code prefix (`RCO`/`OBC`/`OAC`/`ORC`) or an `R`/`M` section letter; a bare
number never does.

**Gates:** `gate_1057.mjs` (6 checks in Chromium, asserting the **posted request
body**; 6 named failures on the 1056 control) · `cite_guard_test.mjs` (6 cases)
and `cite_fp_test.mjs` (8 cases), both run against the **extracted shipped
guard**, not a re-implementation.

---

## 1058 — the daily digest names the carriers to chase (`api/digest.js`)

The notification half of Desk direction C. Build 1056's chase clock knew what was
overdue; nothing told anyone.

- **A third section on the existing daily digest** — no new cron, no new route.
  `vercel.json` is untouched, asserted at the git level.
- **Admin only** (Theo + Joan), stated as a decision: chasing a carrier is office
  work, the same shape as the settled crew-rates rule. The per-rep half exists
  and was deliberately not used.
- Only claims **past the mark** appear, worst-overdue first, each saying whether
  it has ever been chased and how long ago.

⚠ **`chases.length` must stay in the admin send guard.** That email only sends
when there are appointments or reminders, so without it a quiet day computes and
renders the section and then throws it away.

⚠ **`CHASE_POLICY` exists in TWO files** — here and `index.html`'s
`cr-cth-script` — because a serverless function cannot import from the app.
**`gate_1058.mjs` fails if they disagree.** Change one, change the other.

**Gate:** `gate_1058.mjs`, six checks against the **extracted shipped
functions** and production-shaped fixtures (orphan claims included). Proven RED
on a drifted tree, which is the run that matters.

---

## 1059 — the Desk reads the photographs (`supplement.html` + `api/supplement.js`)

Desk direction **B**. The Desk used to be dead until a carrier's scope arrived —
week three of a claim. **Read the photographs** builds the same gap list from the
job's own photos on day one.

⚠ **This crosses a fence, with a dated yes.** `CONTRACTOR_VISION_SUITE.md` said
*"customer photos never sent to third-party AI without an explicit yes."* Theo
gave that yes on **24 Aug 2026**, choosing Gemini over human-tags-only and the
Spark. **If it is ever withdrawn, `photos` mode is the thing to remove.**

| | |
|---|---|
| new mode | `photos` — the job's signed photo URLs, fetched server-side through the **same SSRF bound the scope already uses** |
| output | the **same `gaps` shape** `analyze` returns, so the evidence table, photo picker, notes thread and letter writer are all untouched |
| the cap | newest **20**, and it **says so**: *"Read 20 photographs, skipped 7"*. Measured first — 27.4 photos per job on average, max 45, so a silent cap would drop half a job |
| The Walk's rule | the model proposes, a person confirms. **Nothing arrives ticked** |
| altered evidence | the model is shown photographs and returns **text only**. It never alters, annotates or returns an image |

⚠ **`enforceGaps()` must keep carrying `photo_index`.** It rebuilds every item
from a **whitelist**, which is exactly right — and a whitelist drops what it does
not name. When `photo_index` was dropped, the Desk's mapping of it to a real
photograph was dead code and an item showed *"no photo"* for a photograph the
model had just described. It is carried as a **bounded number**: a string, a
negative or a fraction is refused.

⚠ **A gap arrives from the route POST-enforcement** — with an `id`, the pack's
citation, `photos:[]` and `included:false`. Any test fixture must mirror that,
not the model's raw answer; a raw-shape mock has no `id` and the renderer throws.

**Gates:** `gate_1059.mjs` (6 checks in Chromium, asserting the posted request
body and the rendered evidence) · **`enforce_test.mjs`** — nine adversarial cases
against the **extracted shipped `enforceGaps`**, including an invented citation
and a string `photo_index`.

---

## The inspection-report editor — the drawer, the re-sync, the drafter (1069–1070)

`index.html`, main block. Three things Theo asked for after a screenshot of the
editor: *"Can we find a way to make these inspection reports better? Maybe a
side drawer like the menus in the CRM? Anything else that would actually prompt
me to WANT to use these AI inspections?"*

### The More drawer (1069)

`#edSecondary` wraps the secondary toolbar buttons; `#edMoreBtn` opens
`#edDrawer`. **`#edSecondary` is `display:contents`**, so above 760px the
wrapper vanishes from layout and the desktop toolbar is byte-identical to what
it was — the drawer is a phone affordance only.

⚠ **1204 took three buttons OUT of this set** — *Email to client · Text to sign ·
Share link* are primaries now, ahead of ⋯ More, so the count here is **8, not
11**. They were **moved, not copied**: the drawer builds its rows from this
span's visible buttons, so a duplicate in the primary row would offer every send
twice from one pipeline. And they moved in the **markup**, not in CSS, for the
reason the phone rule hides the wrapper rather than each button — see below.

⚠ **Deliberately modelled on `#navMenu`** — class toggle, document-level click
closer, `stopPropagation` on the opener, and **zero writes to
`document.body.style.overflow`**. CLAUDE.md counts 13 scroll-lock writers with
no reconciler; a menu does not need to lock scroll. Asserted every build.

⚠ **The rows are a VIEW of the real buttons.** Each row delegates to `b.click()`
and they are rebuilt on every open from the buttons currently **visible**, so a
control JS has hidden (`sigBtn` on an unsignable report, `rccBtn` for a
non-admin, `sortBtn`/`draftBtn` on a non-report) never appears. Re-implementing
those handlers would be a second pipeline per concept.

### The checklist re-sync (1069)

`prefillChecklist()` filled nine Property Facts **at creation only**, as a
string transform, baking the result in. `resyncChecklist(doc, cl)` applies the
same nine to the **live document every time the editor opens** — **blanks
only**, an element still matching `/^\[[^\]]*\]$/`. That is what makes it safe
to run unasked. It reports the count into `savedFlash` rather than changing the
document silently.

⚠ **`CK_REPORT_MAP`, not `CK_FIELDS`.** `CK_FIELDS` is the *checklist's* own
required-field list, read by `openChecklist()` and `ckSave()`; shadowing it
would have broken checklist saving. Three consumers read the map and there must
never be a fourth: `prefillChecklist` (string, at creation), `resyncChecklist`
(DOM, every open) and **`ckFactsFor` (1070, the AI payload)**.

### The drafter reads the checklist, and is reachable (1070)

| | |
|---|---|
| what it sends | `{captions, section, **checklist**}` — the nine property facts, from `ckFactsFor()` |
| when it refuses | only when **both** captions and checklist are empty. Before 1070, whenever captions were empty |
| where it lives | `#draftBtn` "Draft narrative" in `#edSecondary` → a drawer row on a phone, a toolbar button on desktop |
| gated by | `window.draftGate()`, same predicate as `sortGate()` — shown only for an inspection report |

⚠ **`CK_REPORT_MAP` IS THE PRIVACY FENCE.** It holds nine PROPERTY facts and no
identity — no client name, no address, no phone, no coordinates. **A checklist
field with no entry in that map has no `get()`**, so it cannot reach a
third-party model by accident. Do not "complete" `ckFactsFor()` by spreading the
checklist object. The server whitelists and caps independently (12 entries, key
≤40, value ≤200) because a request body is not a trust boundary.

⚠ **`#draftBtn` DELEGATES to the in-document `#aiDraftBtn`.** That handler owns
the never-clobber-typed-text rule, the `data-ai-summary` marker and the error
path. Exactly **two** `/api/summarize` call sites exist, before and after 1070.

⚠ **`draftGate()` gates on the DOCUMENT, not the button.**
`wireSummaryDraftButton(doc)` runs later in `frame.onload` than the gate call,
so asking "does the button exist yet" answers no on every open.

⚠ **Adding a toolbar button has a desktop cost.** The twelfth pushes the
single-row threshold 1440px → 1512px (measured at seven widths). It already
wrapped at 1194/1280/1366. Measure before adding a thirteenth.

**Gates:** `gate_1069.mjs` (16 checks) · `gate_1070.mjs` (**20**, half of them
executing the shipped `api/summarize.js` against a stubbed transport so the
assertions are about the real prompt) · `render_report_editor.mjs` and
`render_1070.mjs` for the pictures.

### The Desk's photographs, sized and mapped (1071)

| | |
|---|---|
| what the model gets | **1600px, quality 85, `resize:'contain'`** — a Supabase Storage transform, signed per photograph |
| why not the original | measured: median 312 KB, avg 651 KB, and **46% of jobs exceeded the 6 MB budget**, so nearly half of every analysis ran on a subset |
| where it's signed | `signSmall()` in `supplement.html`, ≤20 photographs, **per photograph** |
| the fallback | a refused transform falls back to the display URL **and is counted** — a silent fallback would make the build inert and look identical to a working one |
| `photos_used` | the submitted indices the route actually read — see below |
| `photos_capped_by` | `'count'` \| `'bytes'` \| `null`, so the Desk names the real cause |

⚠️ **`createSignedUrls` (plural) has NO `transform` option** — only `download`
and `cacheNonce` — and the transform is signed **into** the token by the server,
so it cannot be appended to a URL afterwards. That is why 1071 adds a second
signing path after 1059 explicitly avoided one. **The 200-photograph display
call is untouched**, asserted.

⚠️ **`resize` must stay `'contain'`.** Supabase's default is `'cover'`, which
crops. `gate_1071.mjs` check B2 exists only for this.

⚠️ **`photo_index` maps through `photos_used`, and must keep doing so.** The
model numbers what it was shown; the Desk numbers what it sent. A mid-list skip
made those diverge — 2 of 6 findings attached the wrong photograph. **BUG_CLASSES
67.** An absent `photos_used` degrades to identity (the old behaviour), never to
nothing.

**Gates:** `check_artifact.py` (the mechanical ladder for the five artifacts
`check_build.py` does not see) · `gate_1071.mjs` — 13 checks, three of which
execute the shipped loop and the shipped mapping rather than a copy.

### Model provenance on every AI route (1072)

Every AI route returns two fields on its success path:

| field | what |
|---|---|
| `via` | the model that actually answered — `gemini-3.6-flash`, `gemini-3.5-flash` or `gpt-4o-mini` |
| `via_primary` | the model the route asked **first** |

**The pair is the point.** A client compares them and knows whether it got the
intended path or a fallback, **without hardcoding any ladder** — and the ladders
are deliberately not uniform: `detect`, `sortphotos` and `supplement` lead with
**3.6**; `caption`, `analyze` and `summarize` are pinned to **3.5**.

⚠️ **1072 changed no ladder, and nothing should until the accuracy bake-off
decides.** Reporting must not pre-empt the measurement. `gate_1072.mjs` check C
asserts every ladder is byte-identical.

⚠️ **The screens say it ONLY when `via !== via_primary`.** Build 808's rule: a
correct banner nobody needs trains people to ignore the ones they do. On the
intended path the Desk note and the report drafter's flash are unchanged.
`viaNote()` in `supplement.html` is the one place that comparison lives; the
gate executes it on match, mismatch **and** a partial diag from an older route
(which must stay silent rather than print "undefined").

**Where it shows:** the Supplement Desk's analyze note, and the inspection
report drafter's `savedFlash`. Everywhere else the field is in the response and
unread — deliberately, so the answer exists when someone asks.

**Historical reason this matters:** builds 500–501 measured Gemini 503ing about
**one call in four**. A quarter of all answers were written by the smallest
model in the stack, and nothing said so.

## The accuracy bake-off — `bakeoff.html` + `api/bakeoff.js` (1073)

**The seventh shipped artifact.** `/api/ai-status` answers *"is the AI up"*;
this answers *"is it right"*, on Cardinal's own roofs, because roofing is narrow
enough that a public benchmark would not transfer.

| | |
|---|---|
| who can use it | **admin only, enforced server-side** (`is_cardinal_admin()`), because it spends the AI keys once per model per photograph |
| candidates (@1074) | **`gemini-3.7-flash`**, `gemini-3.6-flash`, `gemini-3.5-flash`, `gpt-4o-mini`, `claude-opus-5`, **`kimi-k3`** — adding one is a line in `CANDIDATES` and nothing else |
| vendors | google · openai · anthropic · **moonshot** (OpenAI-compatible, so `askKimi` is `askOpenAI` with another base URL) |
| which env var | one `KEY_ENV` map. ⚠️ 1073 used a nested ternary whose final `else` was Anthropic — correct with three vendors, **wrong the moment a fourth exists** |
| what it sends | 1071's rendition (1600px/q85/**contain**) — the route caps at 5 MB and the largest stored photograph is 7.26 MB |
| the method | same photograph, same question, all models **concurrently**; answers **blind, shuffled, lettered**; one tap picks the best |
| where votes live | `localStorage`. **No table on purpose** — a measurement is not a business record, and no migration means it works the moment it deploys |
| its own stamp | `BK_BUILD`, and a header chip |

⚠️ **`gemini-3.1-pro` is deliberately absent from `CANDIDATES`** — probed live
26 Aug, it answers 404 *"not found for API version v1beta"* for this key.
Listing a model the key cannot call produces a column of errors that reads like
a model being bad at roofs.

⚠️ **The shuffle is PER PHOTOGRAPH.** One shuffle held across a run makes
position a tell after two photographs and the blinding becomes theatre.
`gate_1073` proves both that `shuffled()` permutes and that `step()` calls it
per shot.

⚠️ **The model name is in the response and never rendered until Reveal.** The
browser needs it to tally. The gate asserts `render()` never mentions `a.model`.

⚠️ **An unavailable model is shown, disabled, with its reason** — never hidden.
Otherwise *"we never tested Claude"* quietly becomes *"Claude did badly."*

⚠️ **The Anthropic SDK import is LAZY, and that is a correctness choice.** At
module scope, the SDK failing to resolve takes down the Google and OpenAI
columns too — turning one missing dependency into "the bake-off is broken"
instead of "one model could not be reached".

⚠️ **The results screen states what it does not prove.** Under ten judged it
calls itself a hint; above that it names the noise floor. There is no ground
truth on this project — `walk_shots` is **empty**, `project_photos` has **217
rows and 0 captions** — so this is a blind preference test, and it says so.

⚠️ **`kimi-k3` carries a `note` and the picker RENDERS it.** This repo's own
`AI_CHEATSHEET` has K3 at 2.8T parameters (17 July 2026) and calls it *"the
agent one"* — **no vision claim anywhere**. It is listed rather than assumed or
dropped, so a refused photograph reads as the caveat coming true, not as a
verdict on the model.

⚠️ **`/api/ai-status` reports `keys.anthropic.configured` and
`keys.moonshot.configured`** — **presence only**, named `configured` rather
than `ok`, because it makes no call. That is how "can we even test Claude" is
answered without guessing. Build 504's lesson: a diagnostic that overstates
what it tested is worse than none.

⚠️ **Do not pin a gate to the number of candidates.** `gate_1073`'s A4 asserted
`length === 4` and went red when 1074 added two — against the route's own
"adding one is a line and nothing else". It now parses `CANDIDATES` out of the
route and asserts the contract instead.

**Gates:** `gate_1073.mjs` — 13 checks, the route executed for auth, SSRF and
fan-out, negative-controlled against a sabotaged variant. `gate_1074.mjs` — 8
checks on the candidate list, the env-var map and the caveat rendering.
`render_1073.mjs` for the pictures.


### The inspection routes ladder (1075)

`caption.js` and `summarize.js` now use the **same** `GEMINI_MODELS` array as
`detect.js`, `sortphotos.js` and `supplement.js`:

```js
const GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash'];
```

⚠️ **What it replaced was not a ladder.** `caption.js` called
`gemini-3.5-flash` **three times** — a comment claiming *"then older model"* and
a diag key named `gemini25` show it was a real 3.5 → 2.5 ladder flattened when
the models were renumbered. `summarize.js` had no ladder at all. On a Gemini
outage inspections made three doomed calls and fell to the smallest model in the
stack, while the other three routes tried a second Gemini first.

⚠️ **A 503/429 retries the SAME model once; anything else moves on
immediately.** Retrying a 400 is retrying something that cannot succeed —
`detect.js`'s rule since 503.

⚠️ **3.7 is deliberately NOT at the front.** Which model leads is what
`/bakeoff.html` exists to answer. One line in each file once measured.

⚠️ **Test the ladder by DRIVING it, never by grepping for `GEMINI_MODELS`** —
that grep passes on code that still calls one model three times. `gate_1075.mjs`
counts calls per model against a stubbed transport.


---

## The Walk's job door (1076) — `cr-show-script` + the Job Menu

**Where it lives:** the tile is `index.html`'s Job Menu (`jt(dbIc('camera'),
'The Walk', '', 'walk')`, full-width, under the Inspections row). The entry
point is `window.CardinalShowcase.openForProject(pr)` in `cr-show-script`.

**Why it exists.** Measured on production the day it shipped: `walks` **0 rows**,
`walk_shots` **0 rows**. The Walk had one door — the *Showcase* tile on the
Sales Floor, then a third tab inside a module that opens on `showcase` — and in
~250 builds nobody had ever found it.

| | |
|---|---|
| **tile** | admin only — `(isAdminUser() ? jt(…) : '')`, **beside Checklists**, which already wrapped alone into the two-column grid. So the tile fills an existing hole and a rep's menu is byte-for-byte what it was |
| **route** | an explicit `act === 'walk'` branch in the `[data-jm]` router. **Not** the else branch — The Walk is a tab inside a full-screen view, not a pane on the client page |
| **behaviour** | opens on the walk tab · **finds** this job's walk by `project_id` · otherwise offers to start one, prefilled from the job |
| **write** | `saveWalk()` now sets `project_id` |

⚠️ **`saveWalk()` had never written `project_id`**, though the column and its
index have been in `walks_schema.sql` since 579. Every walk made through the
form was orphaned from its job. Nothing needed backfilling only because nothing
had ever been made.

⚠️ **The carried job is MODULE STATE (`pendingProject`), never a parameter.**
This module wires `b.onclick = openWalkForm` and `b.onclick = openJobPicker`
bare, and 628's comment records why: arg 0 is a **MouseEvent**. A project that
is really a MouseEvent writes a null `project_id` and looks perfectly correct.
`closeForm()` clears it; the Showcase's own *Start a walk* clears it explicitly.

⚠️ **The TILE is gated, not the handler.** `walks_schema.sql` makes insert,
update, delete and every `walk_shots`/storage write `is_cardinal_admin()`, so a
tile a rep can tap would land them on a screen the database refuses to serve —
BUG_CLASSES 16 with extra steps. `openForProject()` still degrades correctly for
a rep (the walk list, no form), as the belt to that brace. **Whether reps should
run walks is an RLS decision and Theo's**; it is one policy change plus one
`amAdmin()` relaxation.

⚠️ **`projects` has no `city` column.** One `address` string holds the lot, so
the start form splits street and city off the commas into editable fields.

**No new full-screen view, so no `hideAllViews()` or `navRestore()` entry** —
`open()` already registers `showcase`. This is a different TAB of a view that is
already wired.


---

## Document history — record it, keep it (1078–1079)

`inspection_reports` is the document pipeline for **everything**: inspection reports,
estimates, contracts and crew work orders. Until 1078 a document was one `html` column
overwritten in place, with no history, no trigger and nothing that recorded a change
after delivery.

| build | what |
|---|---|
| **1078** | a change to a **sent or signed** document writes a `doc` row into `audit_events` — who, when, which fields, and whether the content itself moved |
| **1079** | `document_versions` + `snapshot_document()` keep the copy: one at send, one at signature, and one of the old wording the first time a delivered document is edited |

**Where:** `docChangeNote`, `docSnapReason`, `docSnapshot` sit beside `db.update` in the
report-editor block. `db.update(id, fields)` is the **single chokepoint** — every write
to the table goes through it.

⚠️ **The send and the signature are `db.update` calls too.** Both builds explicitly
exclude them: without that, sending a document logs itself as tampering with what it
just sent. `gate_1078.mjs` B1/B2 and `gate_1079.mjs` B2/B3 exist for this.

⚠️ **The ORDER of the snapshot is the design.** `before_edit` is **awaited before** the
write (the copy must be what was delivered); `sent`/`signed` come **after** (the copy
carries the stamp). Firing it alongside the update races it and can copy the new html
while looking perfectly correct.

⚠️ **The browser never uploads the html.** `snapshot_document` is `security definer` and
copies the row the server already has — the documents average 628 KB and run to 6.4 MB.

⚠️ **`document_versions` has no `insert` and no `update` policy, on purpose.** Writes
happen only through the function, which does its own permission check (the same
expression as `reports_select`) before bypassing RLS. A version the browser could write
directly, or edit afterwards, would not be evidence of anything.

**Not built:** refusing the edit. Theo picked "1 and 3", not 2 — he can still fix a typo
on a signed estimate; it simply stops being invisible.

⚠️ **Drafts are not versioned** — enforced inside the function, so the browser does not
carry the rule twice.

---

## The app stopped using browser dialogs (1080, 1083) — `cr-tell-*` + `cr-ask-*`

Theo's polish item 1, in two builds. `alert()` and `confirm()` are the browser's own
grey boxes: system font, no theme, no brand, and on an installed PWA they carry the
**origin** across the top of the screen. They were the last surface in the app that
looked like a web page.

| Build | Replaced | Count | Module | API |
|---|---|---:|---|---|
| **1080** | `alert()` | **289** | `cr-tell-styles` + `cr-tell-script` | `window.crTell(message, opts)` — a toast |
| **1083** | `confirm()` | **88** | `cr-ask-styles` + `cr-ask-script` | `window.crAsk(message, opts) → Promise<boolean>` — a bottom sheet |

⚠️ **The counts are 289 and 88, not the 291 and 92 a bare regex reports.** The extra
hits are prose in comments. Both numbers came from `jslex_count.py`; this is the same
trap as 1081's `font:` shorthand and 1082's `.dbic1`, three times in one session.

### `crAsk` — how it decides what to say

**The verb is derived from the message, not passed at 88 call sites.** `leadVerb()`
reads the message's own leading word — `Delete this photo?` → the button says
**Delete**. One place decides what a message means, the `normStage()` shape. `opts.verb`
overrides it where a message doesn't lead with its verb.

**Tone is derived the same way.** A `DANGER` regex on the leading word paints the
confirm button cardinal red and puts it **above** the safe answer; `opts.tone:'plain'`
and `'danger'` force it either way.

**All four exits mean the same thing except one.** Yes resolves `true`; **Cancel,
Escape and a tap on the scrim all resolve `false`** — proved in Chromium by
`gate_1083.mjs`, because a confirm replacement that can strand somebody mid-answer is
the one failure that must not ship.

### Three things about these modules that are not obvious

⚠️ **They copy the app's existing sheet convention rather than inventing one.** The
scrim *is* the container, `display:none` → `.open{display:flex}` — the `.pu-sheet`
shape from 768. Ten module-local sheets already existed; `crAsk` is the first
**shared** one, and it looks like its neighbours on purpose.

⚠️ **Neither writes the global scroll lock.** The no-14th-writer rule, asserted by
`gate_1083.mjs`. `#crAsk` sits at **z-index 99990** — above every sheet (the highest
was 10700), below the toast stack at 99999, so a toast can still speak over a question.

⚠️ **Each falls back to the browser dialog it replaced** if its own surface cannot be
shown. That fallback is the **only executable `confirm(` left in the file**, asserted
at exactly 1 — and it is why a grep for `confirm(` does not come back clean.

### The bug the conversion nearly shipped, which no syntax check could see

`crAsk` returns a Promise, so 88 call sites became `await` and **46 functions became
`async`**. An `async` function returns a Promise, and **a Promise is always truthy**:

```js
if(confirmPay(em, true)) payRep(em, true);   // would pay the rep REGARDLESS of the answer
if(!priceOkToSend(title)) return;            // would never block again
```

Both parse perfectly. One of them moves money. Found by asking, of every function that
gained `async`, whether any caller *consumes* its return value — then propagating
`await` to those **4** sites. **Adding `async` to a function is never a local change**
— it is the same class as this file's "adding `await` to a synchronous function"
invariant, seen from the callee's side.

**The compiler was the oracle for the rest of it.** `await` outside an `async` function
is a SyntaxError, so `node --check` on all 126 inline blocks mechanically found every
site still needing conversion. Static analysis only ever *proposed* a spot — and it
proposed a wrong one: an auto-fixer matching `name(args){` as a method shorthand also
matches `if(del){`, and wrote `async if(del){` into the file. **A tool that edits code
needs its own negative control.**

---

## The Job Menu, readable and told apart (1082) — `DB_ICONS`, `.dbic1`, `.dbic2`

Theo's polish item 4. His picks, verbatim: **"B, 1, 1,1,1"**.

**15 tiles now carry 15 distinct glyphs**, asserted by comparing rendered path data.
Four new `DB_ICONS` keys — `punch` (hammer), `checklist` (ticks beside lines), `walk`
(house under a lens), `contract` (page with a pen) — retired the three collisions
(`tasks` ×3, `camera` ×2, `docs` ×2).

⚠️ **The Checklists collision was DELIBERATE and build 981 said so in a comment**
(*"DB_ICONS has no checklist key; dbIc('tasks') is the clipboard Punch Outs already
reuses"*). **That comment is now false, and was rewritten in the same edit.** A stale
comment sends the next reader hunting for a key that exists.

⚠️ **The bigger defect was the ink, and Theo hadn't asked about it.** Both glyph classes
carried `color:#23507e` — a steel blue picked for a **white** tile, where it scores
7.98:1. The tile went dark and the ink never followed. **THE RECURRING ONE, an eighth
time.** Now `var(--rbe-ink,#cfd6df)` — an existing token pair, so it flips by itself and
cannot drift.

⚠️ **TWO classes, two different floors, and a sweep of one misses the other.**

| class | what | floor | was | now |
|---|---|---:|---:|---:|
| `.dbic2` | the 15 drawn SVG icons | 3.0:1 (graphical) | 1.52:1 | **8.67:1** |
| `.dbic1` | the `$` and `%` on the money rows | **4.5:1 — it is TEXT** | 1.52:1 | **8.67:1** |

A probe written as `.jabox svg` sees only the first row and would have shipped a
half-fix; adding `.dbic1` took 16 findings to 18. It clears on every ground the glyph
can land on, including Community's `--ccm-card` (#161918 → 12.09:1).

⚠️ **`.dbic1` has TWO live rules and the 8.67:1 above is the RETAIL/COMMUNITY one.**
`body.claim-insurance .dbrow .dbic1` is more specific and owns every insurance render.
It was left alone deliberately — `--ct-red-deep` is already a declared theme pair
(`#7E1410` docket / `#FF3B30` siren) and **measures 10.53:1 on docket and 5.08:1 on
siren**, clearing the text floor on both. `.dbic1` is emitted **only** inside `.dbrow`,
at exactly two sites (`$` Payment Information, `%` Money In & Commissions), so the two
rules never contend on the same screen. *`selector_audit.py` names the insurance rule
"the winner" — that verdict ranks specificity globally and does not know the selector
is body-scoped. Read the scope, not the verdict.*

⚠️ **Twelve candidates were drawn and four were dropped**, each killed by the only test
that matters — rendered at 21px *beside the glyph it must differ from*. A big tick read
as Tasks; a camera-with-ring read as Photos; a signature squiggle vanished and read as
Estimates; a clipboard-with-`!` kept the collision it was meant to fix. *"Is it a nice
icon" is the wrong question.*

---

## Nothing is set below 11px (1081) — an app-wide floor, not a feature

**519 declarations** were lifted. 11px is the smallest size Apple's own interface uses
for a caption, and Theo works off a phone, on roofs, in daylight. The full invariant —
including the two deliberate exceptions — is in `CLAUDE.md`; the short version:

⚠️ **Sizes live in TWO declaration forms and the shorthand is the bigger half.**
`font-size:` carried 158 of the sub-floor sites; **`font:600 10.5px …` carried 361.**
The file holds 1,364 `font:` declarations against ~1,015 `font-size:` ones, so **a sweep
of the longhand alone reads the minority** — which is exactly what "315 under 12px"
was, and it was wrong. (BUG_CLASSES 70.)

Two things stay outside the floor on purpose: **`font-size:0`**, which means *there is
no text here* (a control collapsed to a pure `::after` icon), pinned at exactly two
sites; and **every `pt` size**, which is a print document (168 of them, smallest
6.8pt) and has nothing to do with a phone.

`gate_1081.mjs` holds the floor by walking **Chromium's own parsed CSSOM** rather than
the file, so neither a comment nor a shorthand nor an ungenerated print stylesheet can
move the number.

---

## The Insurance header's own chrome — `--ct-crmhead-*` (1089)

**Where the insurance header's colours come from, and why it is the odd one out.**

Every other CRM head declares a **flat, theme-independent palette** in
`body[data-crm-head="…"] .site` — retail a steel gradient, community `#047857`, production
`#181b20`, sales `#1a1310`. **Insurance alone maps itself through `--ct-head-*`**, the
`--ct-` system's header tokens, which `docket`/`siren` swap (407, deliberate — the toggle
lives in the header). So insurance has always had *two* identities, switched by
`cardinalRLTheme`.

**1089 gave it its own dark chrome without giving up that flip.** Theo picked it from a
rendered pair:

| token | siren (dark) | docket (light) |
|---|---|---|
| `--ct-crmhead-bg` | `#1a0e0d` | *undeclared* → falls back to `--ct-head-bg` (`#FFFFFF`) |
| `--ct-crmhead-kick` | `#ff8a7a` | ” → `--ct-head-kick` (`#C4180F`) |
| `--ct-crmhead-line` | `#3d1512` | ” → `--ct-head-line` |
| `--ct-crmhead-ink` | `#FFFFFF` | ” → `--ct-head-ink` |
| `--ct-crmhead-dim` | `rgba(255,255,255,.72)` | ” → `--ct-head-dim` |
| `--ct-crmhead-surface` | `#241412` | ” → `--ct-surface` |

Those are the **bottom nav's** values (`--bnbg` / `--bnbd` / `--bnac`), so the top and bottom
of an insurance screen now match. No colour was invented.

⚠️ **The docket column is empty ON PURPOSE — that is the mechanism, not an unfinished pass.**
The rule reads `var(--ct-crmhead-x, var(--ct-head-x))`, so light mode is untouched *by
construction*: there is no light value to drift. **Adding one flips light mode** and is a
decision for Theo, not a tidy-up. (Contrast with `--occ-*`, which is single-theme for a
different reason — there the surface has no light design at all.)

⚠️ **Do NOT "simplify" this by retuning `--ct-head-*` at source.** Those also paint the
Resource Library's book header — `#resourceLibraryView .ins-header / .ins-title / .ins-hbtn`.
That header reads `display:none` and looks dead, but
`body.rl-at-book #resourceLibraryView .ins-header{display:flex}` brings it back while a book
is open.

⚠️ **`--hac` is the `+` button, NOT the title.** `#brandTitle h1` declares
`color:var(--hac,…)` and another rule wins: Chromium computes the title's `color` **and**
`-webkit-text-fill-color` as `--hin`. Read it with `probe_head_ink.mjs`, which reports both
for any build × either theme, rather than trusting the declaration you can see.

**`--tgrad` is dead in all six heads** — zero `var(--tgrad)` consumers since 685 removed
gradient text. Left in place; retiring it is its own build.


---

## Production — the day sheet (1090)

Tapping a date on the Production hub opens a sheet over the page showing that day: the date, its
weather, everything booked on it, and `+ Add` / `Full calendar ›`. Dismissing it scrolls the hub to
that day and lights the date row once (`.pbflash`). Theo's options **1 and 5** of five offered.

**It is `#cr-pb-modal` in a second mode, not a second modal.** That element has been a bottom sheet
since it was built for `+ Add`; `data-mode` says which content is in it and one backdrop handler
closes whichever is showing. **No scroll lock** — the Add sheet never locked either, so the app's
13-writer count is untouched.

⚠️ **HOME PANE ONLY.** The full-calendar pane (`pbsplit` → `.pbsheet`) has shown the selected day
beside the grid since 853. Both panes emit `data-day`, so the gate lives in the handler
(`if(pane === 'home')`), not in the markup.

⚠️ **`wire()` walks two roots.** `qAll(sel)` returns the board's matches plus the sheet's while the
sheet is open, so a row in the sheet behaves like a row on the board **by construction**. Do not
copy handlers into the sheet.

⚠️ **THE MODULE'S CSS IS SCOPED `#cr-pb .x` AND THE SHEET IS OUTSIDE `#cr-pb`.** This is the trap:
23 rules in the `.pbev` / `.pbempty` / `.pbchip` / `.pbpip` families now read
`:is(#cr-pb,#cr-pb-modal) .pbX`. Before that fix the sheet's rows computed to
`rgb(239,239,239)` — a light-grey UA button on a near-black sheet — with every structural assertion
green. **Anything else you put in that sheet needs its selector extended the same way**, and only a
real render will tell you.


---

## Invoices & Accounts Receivable — the "Who Owes Me" dashboard (build 1107)

**Where:** `#cr-ar-view` + `<style id="cr-ar-styles">` + `<script id="cr-ar-script">`, appended at the end of `index.html`. Exports `window.CardinalAR` (`open`, `render`, `close`, `list`) plus globals `openAR` / `renderAR`. Opened from the **Invoices & AR** nav row (Office/Resources, admin-only) or by tapping the home **Accounts Receivable** card (`#arCard`). Registered in `hideAllViews()` + `navRestore()` (`case 'ar'`) and the nav router (`nav === 'ar'`).

**What it is:** every invoiced job that still owes, grouped by age (Current 0–14 / 15–30 / 30+), oldest first. KPI tray: Total Outstanding, Paid This Month, Overdue 30+. Each row: client, address, billed / collected / balance, a status pill, and one-tap Copy / Text / Email of the hosted pay link (`/api/share?t=<token>`). Porcelain `--est-*` system, light-only, admin-gated.

**Status is derived, not stored** (`statusFor`): from `jobFinance()` value/paid + the `collections` ledger — Paid in Full / Deposit Paid / Partially Paid / Sent / Draft. The Stripe webhook (`api/pay-webhook.js`) writes the `collections` row it reads, so status advances on its own; this is what makes staged draws (deposit → progress → final) track against one balance.

**Fail closed, and ACH is ACH (1199).** The pay link (`api/pay.js`) and the shared document's pay bar (`api/share.js`) compute what is owed from the collections ledger, and a **failed read of that ledger is never treated as an empty one**: any failed lookup throws, the pay route answers 503 with `Retry-After` and creates no checkout session, and the document shows a *Balance check unavailable* bar rather than silently dropping the pay bar. The resolver is byte-identical in both files and `gate_1199` asserts it. The webhook records the method the event implies — a cleared bank debit (`async_payment_succeeded`) is `method:'ach'`, a card completion `'card'` — where it wrote `'card'` for both since 1151. ⚠ Known and held: `jobFinance()` adds manual extras and honours legacy worksheet payments; the server resolver does neither (OPEN_ITEMS, 9 Sep 2026).

**Do NOT build a second AR view.** The old home aging chart (`renderOps`, `#arWrap`) stays as the mini-chart (4 buckets); this is the actionable worklist (3 buckets, Theo's pick). Reuses `collPaid`, `cacheCollections`, `jobFinance`, and the `shareUrlFor` `/api/share?t=` link shape. Send is pre-filled `sms:`/`mailto:` today; Twilio auto-send (already live in `api/notify.js`) is Build 3. `createInvoiceFor` minting the token + a live status header on the invoice itself is Build 2. Gate: `harness_ar1107.js` (jsdom; GREEN on 1107, RED on 1106).


---

## Invoices & Payments — the job-level block, offline recording, Company SMS (build 1108)

Extends the Invoices & AR module (`cr-ar-script`, `window.CardinalAR`). Where the AR dashboard (1107) is the admin's company-wide worklist, this is the per-job, rep-facing surface.

- **`CardinalAR.jobBlock(pr, fin)`** -> the porcelain "Invoices & Payments" card, mounted in `renderAcxOverview()` after the `.dbmoney` strip. Live status pill + Billed / Collected / Balance. Actions by state: Generate invoice (no invoice yet), or Company SMS / My phone (`sms:`) / Email + Open invoice; plus Record offline payment. Rep-visible on their assigned jobs (RLS).
- **`CardinalAR.recordPayment(pr)`** -> the offline payment modal (also on every AR row, `data-arpay`). Amount / Method (check/cash/ach) / Type (deposit/progress/final -> deposit/other/final) / Date -> one `collections` row via `sb` (RLS: admin/production, or the rep on their own job — `collections_rep_insert.sql`). Steps the derived status forward. ⚠ The LEDGER, not the worksheet's legacy `ws.paid`.
- **createInvoiceFor** mints `share_token` + `total` at creation.
- **`api/sms-link.js`** — Company SMS via the `notify.js` Twilio Messaging Service; reads `projects.phone` server-side with the caller's token.

Do NOT build a second invoice/payment surface. Status = `statusFor` (the 1107 engine). Send link = `shareUrlFor` (`/api/share?t=`). Gate: `harness_inv1108.js`. Invoice-document live header = build 1109.


---

## Invoice document: live status/balance card + payment ledger (build 1109)

**`wireInvoiceLive(doc, r)`** (main block, before `serializeFrame`) — called in the report editor's `frame.onload`. When the open doc is an invoice, injects a live layer into the iframe document, computed from `jobFinance()` + `cacheCollections` (the ledger), NOT the values baked at creation:
- **Top:** a **Current Balance Due** card above the SUMMARY table (anchored on `#estTotal`) with the live balance + status pill (`CardinalAR.status`); swaps to a **PAID IN FULL** badge (+ final payment date) when balance ≤ 0.
- **Bottom:** a **Payment History** ledger (Date, Method/Ref, Amount, Type + total).

⚠ The injected nodes are `data-cardinal-live` and `serializeFrame()` strips them on save — the stored `inspection_reports.html` stays the as-issued record; this is a view/print-time layer only. Do NOT persist it. Print rules (`@media print`, `print-color-adjust:exact`) keep the badges crisp. Gate: `harness_inv1109.js`.

## Labor Rate Schedule — Santiago's Exhibit A, editable + printable (build 1110)

The **crew** labor-rate schedule (what Cardinal pays a sub for labor), modeled on Santiago's "EXHIBIT A | LABOR RATE SCHEDULE" price list. Distinct from the `roofing`/`siding`/`windows` **estimate** catalogs (which quote a homeowner) — this is a fourth `pricing_items` template, `roofing_labor`.

- **Where:** burger menu → **Office → Labor Rate Schedule** (`data-nav="laborrates"`). **Admin only** (crew rates; `hideOpt('laborrates')` for non-admins, `window.is_admin()` in-module, `pricing_items` RLS is the authority). Module: `<style id="cr-lrs-styles">` + `<div id="cr-lrs-view">` + `<script id="cr-lrs-script">`; `window.openLRS` / `window.CardinalLRS` (`open`/`close`/`load`). Full-screen `inset:0` view registered in `hideAllViews()` + `navRestore()` (`case 'laborrates'`).
- **Look:** exhibit-styled document — navy `#1e2b4a` category bands with gold `#c9a227` titles, "SANTIAGO | LABOR RATE SCHEDULE" header (the on-screen title; Theo renamed it from "EXHIBIT A"), rates right-aligned. (On-white gold title accent is `--lrs-gold-dk:#8f6b00`, 4.92:1; the bright gold rides the navy bands at 5.79:1.)
- **Data:** reads `pricing_items` where `template='roofing_labor'`, ordered by `sort_order`, grouped by `category`. Units map to exhibit labels: `sq`→SQ, `lf`→LF, `ea`→unit, `sheet`→sheet, `ls`→a flat price (no unit suffix), `note`→a non-priced italic category note. Seeded by `pricing_roofing_labor.sql` (24 items / 5 categories, idempotent + non-clobbering).
- **Edit (admin):** Edit toggles inline inputs for rate/name/description + a unit select; `+ Add line`, `+ Add note`, `+ Add category`, delete `×`; Save/Cancel. Save diffs against the catalog — inserts new lines (blank skipped), updates edited rows, deletes removed ones.
- **Print / PDF:** `@media print` isolates `#cr-lrs-view`, hides the topbar + edit chrome, keeps the navy/gold with `print-color-adjust:exact`, `@page Letter` — a one-page Exhibit A to hand a crew.
- Gate: `harness_lrs1110.js` (jsdom; GREEN on 1110 / RED on 1109).

## Roof Pre-Install Guide — editable master + auto-email on scheduling (build 1111)

The homeowner's "Roof Installation Information & Pre-Install Guide" (what to expect on install day, weather policy, six things to do before). ~~Auto-emails to the client when a roof build day is booked~~ **Since 1549 it is sent by hand only** (Email to client on the job page), autofilled from the job.

- **Module:** `cr-guide-styles` + `#cr-guide-editor` + `cr-guide-script` (`window.CardinalGuide` = open/close/send/sendFor/fill/doc/ctxFor/loadTemplate/isNonRoofOnly; `window.__apptEmailPreInstallGuide` = the auto hook). Letterhead/style shell + autofill in code; editable body in `company_templates('preinstall_roof')`.
- **Trigger:** the third helper (beside `__apptMayAdvanceStage` / `__apptNotifyProduction`) at the build-day appointment hook in `adb.create` / `adb.update`. On a `kind:'job'` appointment for a roofing job: once-guard → send, or prompt for a missing email then send. Fire-and-forget.
- **Autofill tokens** (`<span class="cr-gtok" data-tok>`): `install_date` (from `appt_date`), `rep_name` (`rptRepName`) + `rep_phone` (`cacheTeam[email].phone`), `client_name`, `property_address`. Filled at send (no token survives into the sent HTML); shown as chips in the editor.
- **Guardrails:** roofing only (skip a job explicitly tagged non-roofing via `ljTrades`; untagged proceeds) · valid client email required (missing → capture prompt writes `pr.email` via `patchProject`) · **once per job** (`client_guide_sends` PK `(project_id,kind)`) · never blocks booking · rep confirmation toast.
- **Email rail:** `/api/senddoc` (Resend, staff-gated) — the estimates path — with the filled guide as the HTML doc, client name + property line. Sends from `DIGEST_FROM` (set it to a verified Cardinal domain).
- **Editable master in Company Documents** (prepended row): **Preview** (sample autofill), **Edit** (admin → `#cr-guide-editor`, an iframe contenteditable doc + subject + Reset + Save `upsert`). Job overview has an **Email to client** button (`data-cr-guide-send`, roofing-gated) to send/re-send by hand (covers jobs scheduled before the feature shipped).
- **Data:** `preinstall_guide.sql` — `company_templates` (admin write / staff read) + `client_guide_sends` (staff read/insert). Registered in `hideAllViews()` + `navRestore()` (`case 'guideedit'`). No dark mode (client document).
- Gate: `harness_guide1111.js` (jsdom; GREEN on 1111 / RED on 1110; 32 assertions).

**1112 — three guides (Roof / Siding / Windows).** The module generalized to a `GUIDES` map keyed by slug (`preinstall_roof`/`siding`/`windows`). `CardinalGuide.slugForJob(pr)` picks by `ljTrades`: Roofing > Siding > Windows; **untagged → roof**; a trade with no guide (Gutters/Repairs/Misc) → **null (no send)**. Each guide is its own editable master in `company_templates` (seeded by `preinstall_guides_siding_windows.sql`) with its own steps, arrival window, and title; the once-guard (`client_guide_sends`) is per `(project, slug)`. Company Documents shows all matching guides via `CardinalGuide.docsRows(trade, isAdmin)` (each row carries its slug); the editor (`#cr-ge-ttl`) edits whichever guide's Edit button was tapped. Gate: `harness_guide1112.js` (GREEN on 1112 / RED on 1111; 26 assertions).

## Owner Console: drawer section + Strategy cockpit (build 1113)

⚠️ **As of build 1144 the CHROME follows the theme.** The header, the `#crBanner`
strip and the slide-out drawer were the last surfaces that ignored `rb-light` —
they run on their own per-CRM `--h*` / `--b*` tokens, not `--rbe-*`, and had no
light values at all. Each CRM now has a computed light set (ground, three ink
levels, a deepened accent), hue held. ⚠️ **The dark accents cannot be reused on
light** — retail 2.02, community 1.20, production 1.89, sales 3.37:1. Light
chrome is SIX stylesheets, not one: `--h*` tokens, the header's own `#fff
!important` inks, `cr-drawer-styles`, `cr-textsize-styles`, `cr-menu-styles`'s
Admin row, and `#crBanner`. Gate: `gate_1144.mjs` (4 CRMs × 2 themes).

⚠️ **As of build 1137 the console opens on a HUB, not a single scroll.** Seven cards
(Today · On the horizon · Renewals · Reminders · The Ledger · The Vault · Strategy),
each with a live figure; tap one to open that area alone; a back bar returns to the hub.
One table — `AREAS` in `cr-owner-script` — knows the areas, and `AREAS[].fn` calls the
**existing** section builders verbatim, so the areas are the same sections re-hung.
Each area is its own history entry (`navSetView('owner',{area})`), and
`open('<area>')` deep-links straight into one. Was 2,907px / 3.4 phone screens with
every list empty; the hub is 1,376px. Gate: `gate_1137.mjs`.

The Owner Console (`cr-owner` / `CardinalOwner`, build 895, admin-only, cream "Daily Brief" surface) now has **its own "Owner" drawer section** (`makeSec('cr-nav-sec-owner','Owner')`, in `addAdminSection`, inserted before Admin) and a new **Strategy** section (`strategyHTML()` in `render()`):
- An editable **Business Plan** (`owner_biz_plan`) — the recurring-revenue play (Cardinal Care membership + retail financing) — and an editable **Market & Competitors** summary (`owner_competitors`), both stored in `company_templates` (seeded by `owner_strategy_seed.sql`), loaded in `loadAll()`'s isolated try/catch. Admin **Edit** → textarea → **Save** upserts; non-admins read-only.
- A **9-tile KPI scoreboard** (`KPIS` / `kpiHTML()`) — members/MRR, renewal rate, close rate, avg job value, AR aging, lead-source ROI, crew utilization, claims-per-member, reviews captured.
- Companion deliverable: a standalone light-mode **Strategy Brief** artifact (recurring-revenue plan + a sourced 13-competitor Miami Valley analysis + KPIs). Light mode only. Gate: `harness_owner1113.js`.

## Header title + Cardinal Pipeline cards (build 1114)

**The retail header reads "Retail".** `cr-hd2-script` keeps one map — `TITLES = { retail:'Retail', insurance:'Insurance', community:'Community', production:'Production', sales:'Sales Floor' }` — and `skin()` writes it as `textContent`. **`TITLES_HTML` no longer exists.** It was added at 435 solely to paint the retail slogan in two tones (markup, so `.hq`/`.hg`/`.hr` could differ), and it, its consumer branch, those three ink rules, the retail-only `American Typewriter` face and **1065's `@media (max-width:437px)` hide** are all gone. That hide is why the change matters beyond wording: the slogan needed 247px and a 390px phone header gives 150px, so **retail was the one portal whose header name went blank on a phone**. Retail now inherits the same 20px `#brandTitle h1` rule as the other four.

⚠ Don't re-add a per-CRM HTML title. The remaining guard compares `textContent` against a **plain string**, which settles; an `innerHTML` compare against source markup is the 567 `paintChip` shape that never matched and repainted every frame.

**The pipeline cards print letters** (`#pipeRow`, `renderPipeline()` in the main block):

| card | `key` | prints (`short`) | `aria-label` (from `label`) |
|---|---|---|---|
| Leads | `Lead` | **L** | Leads |
| Prospects | `Prospect` | **P** | Prospects |
| Approved | `Approved` | **A** | Approved |
| Completed | `Completed` | **C** | Completed |
| Invoiced | `Invoiced` | **I** | Invoiced |
| Closed | `Closed` | **Closed** | Closed |
| On Hold | `OnHold` | **On Hold** | On hold |

- `short` is the printed label; **`label` is still the one full name per stage** and computes the sphere glyph and the accessible name — one vocabulary with a short form, not two stage-name sets. Closed and On Hold keep words (C is Completed's; a lone O reads as nothing).
- **`Closed` is a bucket as of 1114**, and **`PIPE_SKIP` is now just `{ insurance:{ 'OnHold':1 } }`** — retail's On Hold skip is gone. The skip is an *empty-column* rule and it had stopped being true: measured on production, one retail job sits at `OnHold` and one at `Closed`, neither of which the dashboard could show. Insurance still skips On Hold (a claim doesn't wait on a grant).
- `data-stg` still carries the raw stage key, so the click-to-filter into `openLeadsView()` is unchanged. `.pipe-closed`'s gradient already existed in the stylesheet.
- In **dark retail** the sphere flattens to a 3px top edge (`cr-nvl-styles`, `font-size:0`), so `.plabel` is the only text on the card — which is what the letters are for. In light/other CRMs the sphere shows the same letter above it.
- ⚠ **At ≤900px the row is a horizontal SCROLLER again** (`overflow-x:auto`, `.pipebtn{min-width:64px}`, spans `max-width:100%`). Seven cards cannot fit 340px at a legible size: at 390px each card is 47px and "Closed"/"On Hold" measure 51/57px — and they **overlap rather than ellipsize**, because `align-items:center` sizes a label to its own max-content and `overflow:hidden` on a max-content box never fires. 957's `overscroll-behavior-x:auto` reset is kept (a 900px tablet still fits seven, and containment on a non-scrolling box breaks the page swipe). Desktop is untouched — 1194px fits all seven at 106px each.
- ⚠ **The overlap predates this build.** Measured on 1113 at 390px: "Prospects" 76px in a 67px card, "Completed" 77px in 67px. Five cards were already colliding on a phone.
- Gates: `harness_pipe1114.js` (jsdom; runs the shipped bucket/render/header code; GREEN on 1114 / RED on 1113; 28 assertions + a coverage floor) and **`gate_1114.mjs`** (real Chromium, 390 + 1194, both themes; 58 checks; RED on 1113 without crashing).

## The drawer's bottom bar + always-collapsed sections (build 1115)

**`[data-cr-footer]` is a bar, not a paragraph.** It holds the version stamp and the sign-out icon, side by side (`.cr-drawer-foot`, flex, `margin-left:auto` on the button).

⚠ **The version must stay a DIRECT text node inside it.** Four readers parse this element and one of them is a gate: `currentBuild()` (What's New), `buildTag()` (error reports), `railVersion()` (the rail footer), and `check_build.py`'s `app_stamp()`, which anchors on `data-cr-footer…>` followed immediately by `v2026-`. `addPaletteHint()` also finds the footer by testing `/^v2026-/` against its `textContent`. **Wrapping the version in a `<span>` breaks the build gate.**

⚠ **The em-dash build summary is gone for good** (Theo, 1115). `check_build.py`'s 1070 summary gate would have gone permanently inert, so it now gates the **CHANGELOG entry for the stamped build** (must exist, ≥40 chars of `s:` prose) instead. Don't reinstate the footer prose to "fix" it.

**Sign out** is `#signOutBtn` still — same id, same listener, same `showMain()`/`showLogin()` toggling — restyled to a 44×44 icon button (`.cr-df-out`) using `CardinalIcons`' **`lock`**, the same glyph the desktop rail's `.lnav-out` uses. One concept, one glyph.

**Sections are collapsed every time the drawer opens**, not just the first time:
- The open set lives **in memory** (`secOpen` in `cr-drawer-script`) and is emptied on the **closed→open edge** in `sync()` — not unconditionally, or a mutation would snap shut a section under the finger that just opened it.
- ⚠ **The drawer no longer touches `cardinal.lnav.sections`.** That key is the desktop rail's alone now (its folds and its "Daily and Sell open" default are unchanged). 930's shared-store design is deliberately over.
- ⚠ **954's `openInsuranceSection()` no longer reaches the drawer** — it still opens the section on the rail. On the phone, "everything starts collapsed" outranks it. This is the instruction, not an oversight.
- Gates: `harness_drawer1115.js` (jsdom, drives the shipped module open→expand→close→open; GREEN 36 / RED on 1114) and `gate_1115.mjs` (real Chromium at 390px with the drawer open; GREEN 21 / RED 10 on 1114).

## Labor Rate Schedule — crew list, then one crew's sheet (build 1123)

**Office menu → Labor Rate Schedule, admin only.** Opens on **your crews**, grouped by trade, each row saying whether that crew has rates yet. Tap one for their sheet.

**Where the numbers live — this is the thing to know before touching it:**

> `pricing_items` (`template='roofing_labor'`) = **the line items**, shared · **`crew_rates`** = **what a given crew is paid**

`crew_rates` is not new — build **548** created it and the Crews module (`cr-crew-script` → Labor Rates tab) has always written it. 1123 pointed this screen at the same store rather than inventing a second one. **Both surfaces read and write the same rows.**

- **Trade rule:** `CATALOG_TRADES = ['Roofing']`. Roofing crews get the shared catalog lines; siding, windows, gutters and repairs **start empty** and grow their own lines via **+ Add line** (a `crew_rates` row with `custom_name`/`custom_unit`). Theo's pick, 28 Aug.
- ⚠ **Editing here never touches the catalog.** No write path to `pricing_items` exists in the module, and the harness asserts it. Renaming a shared line is the **Pricing Catalog**'s job.
- ⚠ **"not set" is a real state, rendered as readable text.** Do NOT make it fall back to `pricing_items.rate` — that is Santiago's number and paying it to another crew is a real-money bug.
- ⚠ **Catalog rows with `unit='note'` are prose.** They render as a note with no rate field and **no `data-key`**, so a save cannot read them as a blank rate.
- ⚠ **Dark on screen, LIGHT on paper.** `@media print` restores the white one-page exhibit and hides the crew list. Add a ground or an ink up top → add its light twin in the print block.
- **SQL:** `crew_rates_santiago_seed.sql` — **applied**. Seeded Santiago's 23 rates off the catalog (his numbers were always the catalog's `rate`), and added `crew_rates_one_per_item`, a partial unique index on `(crew_id, pricing_item_id)`.
- Gates: `harness_lrs1123.js` (jsdom, drives the shipped module; GREEN 45 / RED on 1122) and `gate_1123.mjs` (real Chromium, both screens; GREEN 25 / RED 12 on 1122).


## Deep links in team alerts (build 1125)

`notifyTeam(to, subject, bodyHtml, url)` — the 4th argument is a **relative** deep
link the app's own hash router understands (`#p/<id>/<tab>`, `#leads`, `#board`,
`#clients` …, parsed by `__tryRestoreFromHash` since 613). Optional, defaults to
`'/'`, so all 21 call sites are unaffected until each is given one.

- **`punchLink(pid)`** is the one place that knows a punch-out's address
  (`#p/<id>/punch`). All six punch-out notifications use it. Add a seventh
  notification about a punch-out → use this, do not spell the link again.
- `/api/notify` puts the link **in the SMS text** (an SMS has no hyperlink) and in
  the push payload (`sw.js`'s `notificationclick` navigates to it).
- ⚠ **It accepts only a same-site relative path/hash and builds the absolute URL
  itself from the request host.** Do not "simplify" this by letting the caller
  send an absolute URL — the string is texted to a phone.
- ⚠ The link is appended **after** the 320-char trim, so a long title can never
  truncate it.
- Gates: `harness_deeplink1125.js` (drives the shipped route, reads the real
  Twilio body) and `gate_1125.mjs` (Chromium: the address actually lands).

## Automatic payment reminders (build 1156, 30 Aug 2026)

Retail clients with a sent, unpaid invoice get a friendly text from the company number — 3 days after the invoice goes out, then weekly, at most 4 — carrying the balance and the secure pay link. The approved copy, verbatim: *"Hi {first}, it's Cardinal Roofing & Renovations — a friendly reminder that your invoice has a balance of {$X}. Review and pay securely (bank transfer or card) here: {link}. Questions? Just call or text us back."*

- `api/remind.js`, the fifth cron (`vercel.json`, 15:10 UTC daily), fail-closed on `CRON_SECRET`; `?dry=1` = eligibility report, nothing texted.
- **Never texted:** insurance and Community jobs (the payer/occupant split — settled), muted jobs, paid jobs, anything with a payment in the last 3 days or **a Stripe payment still processing** (the 1151 ACH settlement gap — Stripe is asked first, and a Stripe error skips rather than texts), no-phone / no-token rows.
- STOP (Twilio 21610) auto-mutes the job. Every attempt logs to `payment_reminders` (service-role write; admin read).
- Invoices & AR rows show *"Reminded ×N · last <date>"* and a **Mute / Turn on** toggle (`data-armute`) writing `projects.reminders_muted` — read directly, not from `cacheProjects`, whose loader selects explicit columns.
- A check recorded offline stops reminders like any payment — the cron reads the collections ledger, not the payment channel.
- **The master switch (build 1157):** the AR header carries a company-wide On/Off (`app_settings.payment_reminders_enabled`, staff read / admin write; the cron checks the same key server-side, and a missing row means OFF). **It ships OFF** — nothing texts a client until an admin turns it on; rows read *"Paused — reminders are off company-wide"* until then, and `?dry=1` previews eligibility while off.

---

## The presentation doors (build 1159) — what a rep can reach, and from where

*Added 30 Aug 2026. This section exists because the suite is now large enough that
"is it built?" and "can a rep reach it standing in a living room?" are different
questions, and the second one is the one that had been going unasked.*

**The Vision hub is five tiles now**, not four — `visionHtml()` in `cr-lr-script`,
gated by `isVisionHost()` (`showroom.` prefix, or `?vision=1`):

| Tile | Opens | Note |
|---|---|---|
| **Presentations** | `CardinalShowcase.open({showroom:…})` | Showcase · Hall of Fame · The Walk, plus Spotlight / Chalk / Lens / Curtain Call |
| **Studio** | `/studio.html` | admin only, `window.is_admin()` — a UI hint; `studio_photos` RLS is the real gate |
| **Designer** | `/visualizer/?present=1` | **1159: `?present=1` is new and only on this door** |
| **Colors** | `CardinalColors.open()` | OC lines, colours, wind warranty. **This tile is the only door to Colors anywhere in the app** |
| **The Pop-Up Roof** | `/popup.html` | **1159: new.** Plain `<a>`, new tab |

**The ordinary landing** carries the Showroom row, the Designer row (both `.cr-lr-show`,
**≥820px only** — a phone is not a screen you present from) and, since 1159, the
**Pop-Up Roof tile** (`.cr-lr-book`) which is deliberately **not** width-gated.

### The rule 1159 established: one tile, two doors, two screens

The Designer tile exists on both the ordinary landing and the Vision hub, and until
1159 both dispatched through one `d === 'designer'` branch to `/visualizer/`, which
lands on **Prep** — the office workbench where you pick a house, pick combinations and
queue renders for the Spark to draw. That is the right screen at a desk and the wrong
screen in front of a homeowner, where the point is approved renders and one tap.

The branch now asks `isVisionHost()` — the predicate that already decides this
question everywhere else — and appends `?present=1` on the showroom host only.
`visualizer/index.html` reads it in `showApp()`, after `loadCatalog().then(loadProjects)`
so Present has data, and calls `tab('present'); refresh();` — the same pair the Present
tab's own click handler calls. **Prep stays the default for every other way in.**

**If you add a surface with an office face and a client face, copy this shape.** Do not
add a second tile, a second URL constant or a second predicate — ask which door.

### `.cr-lr-book` — the prime doctrine, in its purest form

The tile was **fully styled at 761 and the markup was never written.** Nine CSS
references — icon well, serif title, subtitle, arrow, hover, radial red wash, a
`html[data-mode="light"]` twin — and `grep -c 'class="cr-lr-book'` returned **0**. Its
own comment explains that it is a plain `<a>` rather than a `data-go` dispatch, and
that it is **deliberately not width-gated** because "the book is phone-shaped and always
has been, so it is offered everywhere the Showroom card is hidden below 820px."

That comment is a specification for markup that did not exist. 1159 wrote it to spec.
**`gate_1159.mjs` brace-matches every `@media` block in the file to prove the book is in
none of them — and proves the Showroom row still is, so the check can tell them apart.**

### What is NOT on the hub, and why

- **Roof Options / Good-Better-Best (1140)** — proposed for the hub, and it does not
  belong there. `gbbOpen()` opens with `CardinalEstimates.currentProject()` and refuses
  without it. On the showroom host there is no CRM, no client list and no estimate
  editor, so reaching it would need a client picker — i.e. showing a homeowner a list of
  your other clients. It stays in the estimate toolbar, where the *document* it
  publishes is client-facing and the *screen* that builds it is not.
- **`drivewaytest.html`** — linked from nowhere, deliberately. It is a leave-behind, not
  a presentation surface.
- **`popup.html`'s other doors are unchanged**: the Sales Floor tile, and the
  `presentation.cardinalroster.com` / `presentation.cardinalrenovations.com` redirects in
  `vercel.json` (rewrites until 1197; see the correction under 1189 below).

### Related, and still rep-facing: `PANES.proof`

`cr-sf-script` carries a written **Proof** pane — company (Dayton, locally owned,
licensed and insured, permit pulled, magnetic sweep), warranty (25yr shingle / 10yr
workmanship, and which of the two actually matters), what goes on the roof (tear-off,
sheathing per sheet, ice & water, synthetic, new boots, ventilation) and the ORC
§1345.23 three-day right. It is **written for the rep** — *"the facts you should be able
to give without looking anything up"*, *"ask a competitor whether they do"*. A
client-facing version of it is a **reface, not a write**.

## Why Cardinal (build 1160) — `cr-why-styles` + `cr-why-script`, `window.CardinalWhy`

> ### ⚠️ Build 1187 — this module now has an ADDRESS: `app.cardinalroster.com/?open=why`
>
> It was reachable only by opening the Vision hub and tapping a tile — Cardinal's hash router
> restores twelve views and this is not one of them. That made the `showroom.` hostname
> load-bearing for it, and left the Showroom launcher nothing real to point at.
>
> **`?open=appt` does the same for The Appointment.** Both are handled in **`cr-lr-script` only**
> — `openFromQuery()` reads the query, waits until `#loginView` no longer has `.open`, and calls
> the module's own `open()`. **No history router, no `goToLanding()`, no new observer.**
>
> ⚠️ **The readiness test is the LOGIN view, not the landing's visibility.** A session restore
> goes straight past the landing to the home screen, so a visible-landing test silently did
> nothing for signed-in users. `gate_1187` caught it.
>
> ⚠️ **`CardinalWhy` has two callers** — the hub tile and the Appointment's `openWhy()`. Relocating
> it natively into the Showroom would break the Appointment or fork the module, which is why the
> Showroom links to it instead.

`#cr-why` · a Vision hub tile (`data-go="why"`) · Blackout, single-theme.

**The first client-facing surface on this project that is about Cardinal
rather than about their roof.** Showcase, Hall of Fame, The Walk, Colors,
Designer and the Visualizer are all about the house in front of you. Nothing
said why this contractor.

### The content is a REFACE, not a write — this matters if you edit it

`PANES.proof` in `cr-sf-script` has carried these facts for builds. It is
written **for the rep**: *"the facts you should be able to give without
looking anything up"*, *"Ask a competitor whether they do"*, *"Bring it up
yourself. Saying it first is worth more than the three days cost you."*

1160 is that pane in the **homeowner's second person with the coaching
stripped**. `gate_1160.mjs` asserts both halves — **thirteen facts kept**
(Dayton, licensed and insured, permit, magnetic sweep, Preferred Contractor,
no layovers, per sheet, ice and water, not felt, pipe boots, ventilation,
three business days, §1345.23) and **four coaching asides gone**.

**So the two are one source with two voices. If a fact changes, change it in
BOTH** — `PANES.proof` and `bodyHtml()` — or the rep and the screen will
disagree in front of a client.

### The warranty is a ladder, and flattening it is a real error

The proof pane says *"25 years on the shingle"*. That is **System
Protection**, one of three rows in the ROOFING WARRANTY table, and quoting it
flat **understates what a Preferred contractor can register**. The screen
shows the app's own three rows:

| | On the shingle | On our work | |
|---|---|---|---|
| Standard | 25-year | 5-year | |
| System Protection | 25-year | 10-year | transferable |
| Preferred Protection | **50-year** | 10-year | transferable |

**Platinum Protection is deliberately absent.** `OC_BRAND_RULES.md`: it is
Platinum Preferred only and Cardinal is Preferred, so quoting it is an
over-claim. Asserted present *and* asserted absent.

### ⚠ No Owens Corning mark is on this screen — that is a gate

The status is stated as **text** (`Owens Corning™ Roofing Preferred
Contractor`), which `index.html` already does at three agreeing sites. The
**lockup** is not here because it needs two things a session cannot supply:

1. **Official artwork.** The guidelines PDF's embedded lockups are 100–150ppi;
   cropping one ships a blurry, proportion-drifted mark, which the guidelines
   forbid outright.
2. **OC Local Marketing approval** — `LMARoofing@owenscorning.com`, with the
   test URL. *"Once you receive approval from Local Marketing, then you may
   launch."*

`gate_1160.mjs` counts `<img>`, `<svg>`, `background-image` and `url(` on the
surface and asserts **zero**. If a mark appears here later, that gate was
skipped, not passed. The variant, when it is approved, is settled in
`OC_BRAND_RULES.md` by arithmetic: **red roundel, white lockup type** (the
"50% black or more" version) — this ground is ~98% black.

**Still open, and Theo's call, not a session's:** the required co-branding
disclaimer (*"Cardinal Roofing & Renovations, LLC is an independent contractor
and is not an affiliate of Owens Corning Roofing and Asphalt, LLC…"*) appears
**zero** times in the whole app, including on the ROOFING ESTIMATE, which
already co-brands with `.est-oc`. This screen inherits that question; it does
not create it.

### House rules it follows

- **Blackout, every colour a literal** — immune to the 448–449 token-strip
  class by construction, like `cr-show` / `cr-occ` / `cr-fin`.
- **Inks computed, not picked.** On `#050607`: body `#b9b3ad` 9.77:1, accent
  `#f08a90` 8.44:1. **Cardinal red `#c8202e` is 3.57:1 here** — grounds and
  rules only, never text. Asserted, and re-checked in real Chromium against
  the *composited* ground.
- **DISPLAY-shown**, registered in `hideAllViews()` beside `cr-occ` and
  `cr-fin`, closed with `style.display='none'`.
- **Writes no scroll lock.** The count stays at 13. It scrolls inside itself.
- `window.navPush` is called guarded, matching `cr-occ` — it does not exist
  today, so both calls are inert no-ops kept for the day it does. Like
  `cr-occ`, it is **not** in the `navRestore` switch; the Vision hub is a
  front door where back means leave.

## The Appointment (build 1161) — `cr-appt-styles` + `cr-appt-script`, `window.CardinalAppointment`

`#cr-appt` (pane, z 9550) + `#cr-appt-rail` (rail, z 9600) · doors: the Front
Door's `appt` case + `/?open=appt` (1187; the Vision hub tile died with the hub
at 1190) · Blackout, single-theme, all literals.

**The running order for the in-home visit, over surfaces that already exist.**
Theo's pick: option (b) — the whole visit stays on the tablet. `STEPS` is the
single source of the order — **twelve stops since 1194**:
**Job → Welcome → Why now → Priorities → Plans → Findings → Roof → Our work →
Why us → House → Options → Sign** (Options & Sign shipped at 1162; the four
discovery stops at 1191, the Guided Sale workstream's first slice — audit in
`GUIDED_SALE_AUDIT_2026-09.md`; the Findings chapter at 1194, Slice 2):

### 1191 — the Guided Sale spine (discovery · persistence · resume · quick-create · shield)

| Piece | What |
|---|---|
| Discovery | Welcome (name + address + the visit's promise) · Why now (multi-tap + note) · Priorities (tap-in-order ranking, numbered badges) · Plans (ownership horizon, single-select). Tap-cards `.gs-card`, selected = white on cardinal red. |
| Persistence | every answer → `checklist.guided.*` via `patchProjectCk()` **on the tap** — rides the offline outbox; writes serialized through `gsSaveQ`. Customer truth lives on the customer. |
| Resume | `gs_session` localStorage hint (the `qi_session` shape) tracks the step; `open()` with a fresh hint paints the resume card; Resume refetches the checklist and repaints the answers; Start fresh / End clear the hint (answers stay). |
| Quick-create | picker's “+ New customer” → `pdb.create`, stage Lead, **`stage_since` in the checklist on creation** — the QI shape, no second pipeline. |
| The shield | mid-visit the Job stop paints a shield, not the client list; **hold 600 ms** (pointer or Enter) to open the picker; Back returns to the step you came from. |
| The strip | eleven chips scroll inside `.ar-strip` with a **visible** 4px bar (the sentinel's CLIPPED class forbids a silent one) and the active chip auto-centred; ≤700px the counter still takes over. |

Gate: `gate_1191.mjs` (jsdom drive, 45 checks, control RED at 29 and
reporting) + `render_gs1191.mjs` (real Chromium, 128 checks, three viewports).

### 1192 — the homeowner canvas + auto-skip (Theo's Slice-1 direction — `GUIDED_SALE_DIRECTION.md`)

**Two visual layers, toggled by `paneMode()` → `#cr-appt.gs-lit`.** Discovery, the
resume card and the shield paint on the warm light canvas (`#F7F4EF`, white cards,
ink serif, restrained cardinal red — inks computed 13.7/7.6/5.1/8.2:1); the picker,
quick-create and the rail stay dark — **the rep's room. The contrast IS the
homeowner/rep boundary.** Blackout remains the delegated surfaces' look (Walk / Hall
of Fame / Why us / Colors) and the 1162 doc steps' — restyling those is a later call.

**Auto-skip:** `gsProbeAvail()` at pick time dims data-empty chapters (`.ar-off` +
`disabled` + `aria-disabled`) — found (walks OR a completed checklist, 1194), roof
(walks), good (published pairs), house (approved renders), options/sign (the
`loadDocs()` cache). `go()` refuses dimmed targets;
Next/Back and every pane Continue walk past them (`nextAvail`/`prevAvail`). A failed
probe counts as available (a blip must not hide a prepared walk). **The homeowner
never sees an empty room or internal voice.**

**`guided.v = 1`** marks the persisted shape: `checklist.guided` is the v1 storage
location, NOT the permanent semantic home (the §4 note lives at `gsSave()`).

Gates: `gate_1192.mjs` (27, control RED 18) · `render_1192.mjs` (real Chromium 9 —
the two layers by composited luminance + the REAL reload-and-resume drive, control
RED 4).

**1193 — the tone correction (the over-the-shoulder test, `GUIDED_SALE_DIRECTION.md`).**
Homeowner discovery reads as a consultation, never as sales software: Welcome is the
title page of a visit about THEIR home (address as headline, "Prepared for …"); no
process narration, form-speak or persuasion glosses anywhere homeowner-facing. Every
discovery/boundary wrap carries `data-gs-pane="<id>"` — **gates assert structure, not
copy**, so the words stay free to change in Theo's voice. `gate_1192` grew a six-phrase
process/persuasion floor (33 checks now, RED 7 on the 1192 control).

### 1194 — What We Found: the inspection story (Slice 2)

A new **pane** step `found` ("Findings") between Plans and Roof — the homeowner-facing
answer to *"here is what we found on your home."* The room quiets down on purpose
(the §11 two-layer grammar): discovery is warm light, this chapter opens dark on the
pane's own `#050607` — *"Let's look at your roof."* + a dated mono provenance line —
measured in Chromium at >0.8 → <0.15 luminance across the Plans → Findings tap.

**Sources — existing production evidence ONLY, read-only:** the completed roofing
checklist through **the same `buildChecklistFindings` / `buildServiceableList` the
printed report uses** (the function gained a per-rule `k` additively; report view
byte-identical, asserted by executing the shipped function), this job's `walks` →
`walk_shots` (human-accepted `findings`, published-RLS server-side; marks drawn as
percent overlay spans off the stored box fractions, never burned in), and
`checklist.meas` for the numbers row. **`project_photos` deliberately NOT consumed**
(unreviewed — the Walk's person-first rule). Nothing writes; presentation state is
ephemeral.

**The story, grouped without grades:** photographs → *What deserves attention*
(high+mod) → *Worth keeping an eye on* (mon) → *Holding up well* (serviceable) →
an honest unreadable-photo count (`ai_quality`) → *Your roof, by the numbers*.
Internal grading words and raw defect keys never render (gate floor). Tap a finding
→ it comes forward with its `WF_MEANS` "why it matters" line; tap a photo → lightbox.
Rep drives; nothing autoplays.

**The boundary hooks:** the wrap carries `data-gs-evidence="actual"` (the YOUR-HOME
side of actual-vs-education — a future educational layer must never carry it) and
every story `data-gs-topic="<k>"` — the §9 bridge a later "Understand" layer launches
from. Availability: `found = walks OR completed checklist` (zero extra reads for the
checklist half); empty jobs dim it like any chapter.

Gates: `gate_1194.mjs` (47, control RED 13 — extracted-transform equivalence,
grouping, leak-proof `.eq('project_id')`, checklist-only realm, reload realm) ·
`render_1194.mjs` (real Chromium 18, control RED 7 — the light→dark transition
measured, ink floors, marks inside the photo, §17 screenshots).

**1195 — a walk can join its job.** The walk view (admin) carries **Attach to
job / Job ✓ / Detach** — the existing job picker in a fourth mode (`attach`),
writing `walks.project_id` through the same update rails as the publish toggle.
Creation-from-a-job still attaches automatically (1076); standalone walks stay
supported; the tray pseudo-project is excluded. `gate_1195.mjs` (Chromium, 18).

**1196 — findings speak homeowner.** `buildChecklistFindings` rules carry a
stable `f.id`; the Appointment translates per rule (`WF_TALK`, certainty-
preserving) under per-topic titles + education (`WF_TOPICS`). The record and
the printed report are byte-identical; untranslated rules render their recorded
wording. `gate_1196.mjs` (25 — coverage 21/21 + vocabulary floors, control RED 11).

| Options | the job's newest published Roof Options sheet | `/api/share?t=` in an iframe — review; the initial boxes are print-only by design |
| Sign | the job's paperwork, one picked document at a time | same share page; `share.js` injects Accept & Sign when signable, `clientsign.js` stamps + notifies. **The 1149 rule is structural: the list hides while a document is open, exactly one frame, its own token** |

`docToken()` = `ensureShareToken`'s 731 convention outside the editor
(reuse-never-remint asserted); `docSignable()` mirrors `api/share.js`
(SIGN_RX / SLOT_RX / `data-clientsigned`), fixture-proven. The doc frame
stops 92px short of the bottom so the share page's own fixed sign bar
clears the rail. **No new signature code exists anywhere in this module.**

| Step | What opens | How |
|---|---|---|
| Job | the conductor's own picker | `projects` select, RLS-scoped (the Visualizer's own pattern) |
| Findings | What We Found — the inspection story (1194) | own pane; checklist + walk evidence, read-only |
| Roof | The Walk, showroom mode, this job's walk | `CardinalShowcase.openForProject(pr, {showroom:true})` — the opts parameter is new at 1161 |
| Good | Hall of Fame | clicks the showcase's own `[data-tab="work"]` — the same tap a finger makes |
| Why | Why Cardinal (1160) | `CardinalWhy.open()` |
| House | approved `design_renders` for this job | one `createSignedUrls` round trip; Colors is a side door, not a step |

### The two-layer rule — read before touching the rail

The **pane** is a full-screen view: registered in `hideAllViews()`, DISPLAY
lever, beside `cr-why`/`cr-fin`. The **rail** is **chrome, like `#pwaNav`,
and deliberately NOT registered** — every delegated `open()` calls
`hideAllViews()`, which must clear the pane (correct) and must not kill the
step controls (the whole point). The rail sits at z **9600** because
`#cr-show` is 9500; put anything below that and Next dies inside the
showroom. If you register the rail in `hideAllViews()` you will re-discover
this as "the bar vanishes when any step opens."

**Leaving a step** goes through `closeModules()` — each module's own
`close()`, then the DISPLAY lever directly on the display-shown ones,
because a module's `close()` can no-op without throwing (the 570–572 class).

**≤620px** the per-step jump buttons give way to a `2/5` counter — eight
44px targets do not fit in 390px, measured. Back/Next carry the walk.

**It writes no scroll lock** (count stays 13), touches no client data beyond
the job's name on the rail, and shows only renders a person approved — the
Walk's rule, inherited from the Visualizer's own REVIEW screen.
## Build 1163 — Community on the morning strip
`#crMorning` ("Where things stand", 1048) now carries a **bids past due** chip — counted by
`CardinalCommunityHub.dueBids()` (new export in `cr-ch2-script`, the hub's own due clocks) and
opening the Community hub on tap. The strip's `counts()` resolver is exported as
**`window.CardinalStands`** — the single source the coming front-door/switcher work must read.
Admin-only, as the strip has always been.

## Build 1164 — the Front Door panel (`cr-fd`)
Tap the header portal title (chevron affordance via `body.cr-fd-able`) → `#cr-fd`, the Brief
as a drop-down: greeting, date, daily quote (reuses `CardinalLanding.today()`), and nine
portal/tool doors with admin-only state lines from `CardinalStands.counts()`. Exported as
`window.CardinalFrontDoor` (open/close/isOpen). Class-shown, registered in `hideAllViews()`,
no body observer, no scroll-lock write. Additive — the Landing still exists.

## Build 1165 — the Landing retired; the Front Door is the picker
`goToLanding()`/`showLanding()` now land on the CRM home (Production hub for production
accounts) and open `CardinalFrontDoor` — all eight callers inherit it. `showMain()` signs
in straight to `showHome()`. Drawer row renamed "Switch portal"; Self Check probes
`#cr-fd` instead of the retired pane. **`#landingView` markup survives on purpose** — it
is the Vision hub's container on `showroom.*`, and both functions keep the real pane on a
vision host.

## Builds 1167–1170 — the retail dashboard to the approved front-door plan (30 Aug 2026)

| What | Where | Notes |
|---|---|---|
| Board scoping — pipeline, Most Recent, Nearby, see-all count follow the active portal | `boardProjects()`/`boardCrm()` beside `renderHome()`; `renderPipeline()` | search stays unscoped; unfiled clients announced via `#pipeScopeNote`, never dropped (1167) |
| AR card leads with money owed + top debtors; aging chart beneath | `renderOps()`, `.arbig`/`.arcli` | board-scoped; axis-ceiling headline deleted (1168) |
| 30-day calendar replaces the Work Schedule circles | `#cal30Grid`/`#cal30Note` in the opscard; `renderOps()` | today ringed, booked days marked, card opens Schedule Board (1168) |
| Front Door finish: "Cardinal ▾" while open, ✓ on current portal, book totals on doors, dividers | `cr-fd-script`, cr-hd2 title writer | totals from `bookCounts()` — the viewer's own visible clients (1169) |
| Needs sorting row + pipeline chip → Assign Portals (`cr-bpa-script`, pre-existing) | Front Door bottom row; `#pipeScopeNote` | sorter registered in `hideAllViews()` (1170) |
| One portal-switch mechanism — drawer row, drawer-header icon, insurance chip, header title all open the Front Door | drawer markup, `data-nav` handler, cr-dh module, ins-header chip | old `CardinalPortal.pick()` sheet is a code-only fallback (1171) |
| Board coherence — the dashboard re-renders when the portal stamp flips; ⌂ header home button retired | `skin()` in cr-hd2; ensureRibbon | goHome() survives for the mounts' exits (1173) |
| One door per destination — drawer switch icon deleted; Community Partners appended once | drawer head markup, cr-cpartners appender, 953 menu builder | DUPE check's first catches (1174) |
| Vision hub inks meet the floor — wordmark #e35c63, flow line #98A29C | cr-vh styles | computed 5.55 / 7.41; header-audit rows re-measured stale (1175) |

## Build 1182 — the inspection-report logo becomes a file (31 Aug 2026)

| What | Where | Notes |
|---|---|---|
| **`cardinal-report-logo.png`** at the repo root replaces a 139,982-char base64 PNG written into `index.html` **twice** | both report templates in the main block | `index.html` 5,689,948 → 5,411,417 chars. **Ships; must never be added to `.vercelignore`** — the letterhead 404s on client documents if it does |
| **`CARDINAL_LOGO_SRC` — the one place the logo path lives** | main block, declared just above `REPORT_TEMPLATE` | read directly by the three main-block consumers; `cr-epub-script` takes `window.CARDINAL_LOGO_SRC \|\| '/cardinal-report-logo.png'` because it is a different block. ⚠ Do **not** add a `window.` assignment beside the `var` — a top-level `var` is already a window property, and both together send `gate_types` red with TS2403 |
| ⚠ **Five consumers used to extract the logo from a template by regex** — all replaced | `ESTIMATE_TEMPLATE`, `buildEstimate()`, the login/editor brand-logo IIFE, the daily login quote (inside that IIFE), `cardinalLogo()` in `cr-epub-script` | with the blob gone they matched nothing: three substituted `''`, the IIFE did `if(!m) return;` and abandoned its whole body. **Nothing threw and every mechanical gate stayed green.** `gate_1182` fails if any extraction returns |
| `onerror` fallback to `/cardinal-transparent.png` on both report covers | both templates | a smaller mark, not a substitute — the fallback is for a failed fetch, not a licence to drop the file |

⚠ **`#brandLogo` is hidden ON PURPOSE** and `cr-lg-script` re-hides it through a MutationObserver
on its `style` attribute, backed by `display:none !important` in `cr-lg-styles` — the header's own
gold home made it redundant. `#editorLogo` is the one the brand-logo IIFE actually reveals. Do not
"fix" `#brandLogo` into view.

## Build 1183 — the hammer watermark, and two unreachable files removed (31 Aug 2026)

| What | Where | Notes |
|---|---|---|
| **The cardinal-on-a-hammer watermarks Next 30 Days** | `class="pipecard opscard prodcal"`; `.pipecard.prodcal` rules | drawn at 1086 and **never once on screen** — the class the mask rule needs was applied to nothing. Pairs with the bird-on-a-pencil already watermarking the Team Calendar |
| `.pipecard.prodcal{position:relative;overflow:hidden;}` | beside the mask rule | ⚠ **required, not decorative.** `.pipecard` sets NO position; only `.pipecard.teamcal` does. Without this the absolutely-positioned watermark escapes to the nearest positioned ancestor and paints across the page |
| `.pipecard.prodcal > *{position:relative;z-index:6;}` | same block | ⚠ **also required.** The watermark otherwise paints **over the date numbers** — measured at 13.8% of glyph pixels disturbed. `z-index:0` does NOT fix it (13.1%): a positioned `::before` paints above non-positioned in-flow siblings whatever its z-index. Lifting the content is the fix, as `.cr-pcard.community .t` already does |
| Dark-ground opacity `.14` | beside teamcal's `.10` dark override | the base `.24` was drawn for teamcal's white paper card and reads as a smudge on the navy schedule card. Rendered at .24/.18/.14/.10 before choosing |
| **Deleted: `cardinal-hammer.png`, `community-action-icon.png`** + the two orphaned `.cr-cmark` rules | repo root | zero references each, checked against constructed paths, `sw.js`, the manifest and CSS `url()` — not just by filename |
| **Kept: `community-action-dayton.png`** | `CardinalPortal.pick()` | ⚠ **do not delete.** Wired, but only into `else` branches that run when `CardinalFrontDoor` is missing — a deliberate fallback, not dead weight |

**The root-image census, as of 1183** — live: `cardinal-transparent.png`, `cardinal-landing.PNG`
(onerror fallback), `cardinal-board.png` (Team Calendar), `cardinal-prod.png` (Next 30 Days, from
this build), `cardinal-report-logo.png` (reports/estimates, 1182), `cardinal-logo-insurance.svg`
(insurance header), `icon-192`/`icon-512`/`apple-touch-icon` (PWA). Deliberate-but-unfetched:
`community-action-dayton.png`. **Nothing else is at the root.**

## Build 1188 — `goToLanding()` stops asking what hostname it is on

`goToLanding()` is the one pipeline behind eight controls (drawer Landing row, dashboard and
cover-card chips, the Cardinal Truth banner chip, the Resource Library exit via `backToLanding()`,
the Production board exit, the Owner Console back button). Until 1188 it forked on
`isVisionHost()`: ordinary hosts got the CRM home + Front Door, `showroom.*` and `?vision=1` got
`#landingView` re-shown as the Vision hub.

**Now there is one path**, on every host, for every account:

| account | lands on |
|---|---|
| production (Curtis, Scottie) | the Production board — 1038's exit room, unchanged |
| everyone else | the CRM home |
| both | with the **Front Door** open over it |

- **The Vision pane is torn down by `hideAllViews()`**, which has hidden `#landingView` and cleared
  `body.cr-landing-on` since 1101 and released a leaked scroll lock since 364. ⚠ `CLAUDE.md`'s
  "`#landingView` is DELIBERATELY absent from `hideAllViews()`" is 756-era and no longer true.
- **A floor was added.** `hideAllViews()` runs *before* a destination is chosen; if none lands,
  `#mainView` is shown outright rather than leaving the screen blank. `showHome()` is also wrapped
  now, so a renderer throwing can no longer skip the Front Door.
- **`?vision=1` still cold-loads the Vision pane** — `showLanding()` and `cr-lr-script`'s `build()`
  are untouched. Only *returning* to the hub through this function is gone.
- `gate_1188.mjs` — 42 Chromium assertions across six drives; **RED on the 1187 control with 7
  failures**, including a measured blank screen (`elementFromPoint` → `HTML`, every container
  hidden).

## Build 1189 — Pop-Up Roof links name the page, not the host

All three Pop-Up Roof launchers point at **`https://presentation.cardinalroster.com/popup.html`**:
the Vision hub tile and the ordinary landing's `.cr-lr-book` link (both `cr-lr-script`), and the
Showroom launcher's `popup` tile.

⚠ **The bare host does NOT serve the book.** Measured 31 Aug 2026: `presentation.cardinalroster.com/`
returns the 5,446,039-byte CRM titled *Cardinal Client Resources*; `/popup.html` on the same host
returns the 269,247-byte book. `vercel.json`'s host rewrite is present but does not fire in
production. 1187 pointed these links at the bare host on the strength of that config and broke
them; 1189 points them at the only destination measured to serve the book.

✅ **1197 repairs the bare host** — the two `rewrites` became `redirects` (temporary, to
`/popup.html`). Why the rewrite never fired: Vercel resolves a static file at the requested path
*before* it applies rewrites, and `/` is `index.html`, so the CRM always won. A redirect runs before
the filesystem lookup. The links 1189 canonicalised stay on `/popup.html`; nothing in the Showroom
changed. ⚠ Confirmed statically (`gate_1197` D1/D2) — the live host must still be fetched after the
deploy, which is the lesson 1189 paid for.

## Build 1198 — Retail light header icon contrast

The Retail home keeps its established header design. In `rb-light`, the ID-scoped header-icon rule
now supplies the ink, light button surface and border together, so Retail's more-specific dark
gradient cannot leave the hamburger and search marks navy-on-navy. The filled `+` retains its later
accent override; dark mode and every action are unchanged. `gate_1198.mjs` protects that cascade.

`gate_1189.mjs` holds it, and holds it by **fetching** — the opened document's `<title>` must be
*The Pop-Up Roof*. A URL that merely looks canonical, or answers 200, fails.

## Build 1190 — the Vision hub is retired from Cardinal

`?vision=1`, `isVisionHost()`, `visionHtml()` and `showMain()`'s CRM-suppression branch are gone.
`showroom.cardinalroster.com` has been the standalone Showroom since the 31 Aug cutover, so every
one of those branches was unreachable. `showLanding()` is now a delegation to `goToLanding()`.

⚠ **`cr-show-*` and `cr-occ-*` REMAIN IN CARDINAL AND ARE NOT DEAD.** They were in the cleanup
scope and were kept, because eight live consumers reach them that the cutover never touched — the
client profile's Walk tab, `hideAllViews()`, `navRestore()`, two Front Door doors, the landing's
Showroom tile, the Sales Floor, **The Appointment (six sites)**, and **`wireColorSelects()`, which
fills every shingle colour and line dropdown in Cardinal's estimates, contracts and reports from
`CardinalColors.list()` / `.lines()`**. Deleting them would empty that paperwork silently and break
`?open=appt`. `gate_1190.mjs` group B holds that, and drives both modules open in Chromium.


## Build 1200 — two guards

**`crStageIsForward(prev, to)`** (main block, beside `acxRank`) is now the single answer to
"has this job just reached that stage moving forward?". Both workflow emails in `setStage`
ask it: Curtis's **APPROVED — schedule + order materials** and the rep's **job complete —
walk-around + invoice**. Moving a job *backwards* into either stage is silent. `OnHold` and
`Lost` rank -1 in `acxRank` and count as **before** every stage on purpose, so a held job
that gets approved and a lost job revived still notify. The truth table is pinned by
`gate_1200.mjs`, not by prose.

**`syncMenuCount()`** (`cr-pp-script`) writes the Punch Outs count and toggles its `zero`
class **only when either actually changes**. It runs from a `document.body` observer's wake,
where an identical-string `textContent` write still emits a mutation record — the 567/569
class. `cr-portal-script`'s `refreshCounts()` has always done this; the punch module now
does too.


## Build 1201 — the publish sheet, and one truth about "sent"

**`crAsk(message, { choices, cancel, why })`** — the app's one shared question sheet now takes an
optional list of choices. Omit it and nothing changes: same two buttons, same boolean. Provide it
and each choice is a button (44px floor, both themes, `.askpick`), the go verb is hidden, and the
promise resolves the chosen `id`. Use this rather than adding another module-local sheet.

**`crDocSent(docId)`** (document editor) fires `cr-doc-sent` from the **two places that write a
document to sent**: the email send and the Mark sent button. It is deliberately *not* hooked to
`setEditorStatus()`, which also runs on every open and cannot tell a load from a send.

**`crAwaitDocSent(docId, ms)`** (`cr-ess`) resolves true only when that document is really sent.
The publish sheet arms it **before** pressing a send button, so nothing is claimed on a tap.
`crSendChoices()` offers only the delivery buttons that exist; `crSendDoc()` presses the shipped
one. The send logic itself has exactly one home, in the document editor.


## Build 1202 — when a review may be asked for

**`REVIEW_STAGES`** = `Completed`, `Invoiced`, `Closed`, and **`reviewStageOk(pr)`** is the only
reader. The Google Reviews card draws its request buttons and its Google switch only when that is
true, and `sendReviewRequest()` refuses on the same test — the button and the write cannot
disagree. Before then the card stays put and says *"A review request opens once the job is
Completed."*, the same shape as the Invoices card's *"An invoice opens once a contract is signed."*

**Nothing is recorded on the tap.** `sms:`, `mailto:` and the clipboard all hand the message
somewhere the app cannot follow, so `sendReviewRequest()` asks *"Did the review request go out?"*
and writes `review_requested_at` only on a yes.


## Build 1203 — small corrections

**Leads & Jobs on a tablet:** `.ljcols` is `230px minmax(0,1.05fr) minmax(0,1fr)`. The two flexible
tracks must keep a `0` floor — the grid box is only ~789px on a 1194px iPad once the left nav and
`.wrap`'s padding are taken, so any `minmax(300px…)`-style minimum pushes the third column off the
screen. `gate_1203` measures every box against the viewport.

**Job-menu labels wrap; they do not ellipsise.** `.jabox .jbl` uses `overflow-wrap:break-word` with
no `white-space:nowrap`. The tiles sit in a stretching grid row, so a two-line label keeps both
tiles the same height.

**The Documents tile is called Files** — it counts uploaded files only; a published estimate lives
under Estimates.

**Job cost on the Add project form is admin-only** (`isAdminUser()`), hidden rather than removed so
the stored value survives a rep's edit.


## Build 1204 — the document editor's toolbar, after Publish

**The three sends are primaries.** `#emailDocBtn`, `#textSignBtn` and `#shareBtn` sit ahead of
`#edMoreBtn`, outside `#edSecondary`. Audit finding A12: they had been two taps deep in the drawer
while the prominent control was **Mark sent**, which sends nothing. Each exists **exactly once** in
the file — moving them out of the drawer set is what keeps that true, because `#edDrawer` renders a
row per *visible* `#edSecondary` button.

**On the phone the status row comes last.** `.toolbar .statuswrap{order:3;}` against `.edbtns`'
`order:2`, so a phone reads *Save / Print → Email / Text / Share → Mark sent*. ⚠ **That rule has to
live in the SECOND `@media (max-width:760px)` block**, the one after the unconditional
`.toolbar .statuswrap{display:flex;…}` — an identical-specificity rule declared earlier loses, which
is exactly why the `font-size:11px` that used to sit in the first block had never applied and was
deleted at 1204. Desktop is unchanged: the status row is still first, the button set still wraps to
its own line.

**`#edClientChip` is the labelled way out.** It renders `&#8249; Back` ahead of the PO and the
client name, and sets its own `title` to *"Back to <name>'s overview"*. It carries its **own**
`max-width` — 210px, 46vw on a phone — because the shared `.edchip` cap of 30vw truncated it even
before the label existed; `#edRepChip` stays on the shared cap. `gate_1204` measures the chip's flex
gap so the label cannot run into the name.


## Build 1205 — the estimate builder's toolbar, at the tap-target floor

**`.cr-est-head button` and `.cr-est-items-head button` carry `min-height:44px`** and centre their
own label with `display:inline-flex`. They were 26–28px, the smallest targets in the app, on the
screen where money is typed.

⚠ **The rule is on the ROW because three modules inject into it.** `.cr-est-head` is built by the
base render (Close · Delete · Duplicate · Save), by `cr-epub`'s `injectButton()` (Preview ·
Options · Publish) and by `cr-e2c`'s `injectButton()` (→ Contract). **Never fix this row by
enumerating button ids** — the next module to inject one would miss the fix, and no static check on
the stylesheet can tell you what the row contains. `gate_1205` opens the builder in Chromium and
measures whatever is actually there.

**On a phone the row wraps rather than scrolling:** `@media (max-width:760px){ .cr-est-head{flex-wrap:wrap} .cr-est-head h2{flex:1 1 100%;order:-1} }`.
The title takes its own line, the buttons fall under it. `.cr-est-head` still carries
`overflow-x:auto` from the 1073 layout sheet — left alone deliberately, because wrapped content
never overflows, so it is inert rather than wrong.

⚠ **The phone header is 150px tall as a result** (52px before), on top of `.cr-est-phonebar`'s 66px.
`.cr-est-phonebar` (1029) still carries Save Draft and Publish under the thumb, so the header
duplicates those two on a phone — dropping them there is the cheap next move if the height is a
problem, and it is a decision for Theo, not a tidy-up.

**Two sentinel states arrived with these builds, and both cover screens nothing had ever swept.**
`doceditor` (1204) opens a real published document through `window.openEditor`; `estbuilder`
(1205) opens `#cr-est-view` through `CardinalEstimates.openEditor(pid)`. ⚠ **`estbuilder` is not
the same surface as the older `estimates` state** — that one opens `#cr-estimates-mount`, which is
what the *menu's* Estimates item opens (the 561 note in `index.html`). Both new states run **last**
and `doceditor` pushes its own seed row inside the state, so no earlier state's renders move. They
took the sweep from 60 renders to 64 and the carried debt from 188 to 203; those 15 are pre-existing
on both artifacts and **have not been read** — see `OPEN_ITEMS`.


## Build 1206 — the 44px tap-target floor, and the gate that holds it

**`gate_1206.mjs` is a ratcheted standing gate** in the shape of `gate_types` / `gate_dupes` /
`gate_a11y`: run it every build. It walks **all 32 sentinel states at 390px** and measures every
interactive element. Five selectors are asserted outright; the remaining 24 under-floor targets are
baselined in `gate_1206_baseline.json` — they may fall, they can never grow, and a new one is red
the build it lands. `--list` prints the whole debt, `--selftest` proves the sweep can fail,
`--rebaseline` takes a written reason. It is deliberately **not** in `gate_chromium`, which is the
per-build negative-control runner.

⚠ **THE BOX IS NOT THE TARGET.** `#cr-disp .job .mv` is 15×15 and carries
`::after{position:absolute;inset:-15px}` — build 1040's deliberate hit pad, which makes it 45×45 to
a thumb. The audit that produced this build recorded it as the worst target in the app; that is a
**false positive** (BUG_CLASSES 89) and the gate asserts the pad is still there so nobody removes
it on the strength of that line. Measure the effective area — step outward from the centre until
`elementFromPoint` stops resolving to the element.

**Fixed at 1206:** `#navMenu .cr-ts button` 34→44 (the drawer's A/A/A size control — the one you
reach for *because* you are struggling to hit things), `#cr-pae-tabs button` 30→44,
`#cr-pb .pbmonth .pbday` 34→44 (phone only; the desktop cell is 78px), `.pf-chip` 38→44, and
`.toolbar .edbtns .btn` 42→44 (1204's own two-pixel residue).


## Build 1207 — the header search answers while you type

`#headSearch` gained an `input` listener. Two characters or more renders the top five matching
clients into **`#cr-hsres`** — name, then PO · stage · address — and tapping one calls
`openProject()`. Above five hits a footer row says *"Return for all N matches"*. **Return still
opens the Clients directory filtered, and that path is untouched.**

⚠ **`crClientHay(pr)` is THE client haystack.** The directory (`cdMatch`), Insurance Clients and
this live search all call it, so the five rows can never disagree with the list Return hands you.
**One copy is deliberately left out of it** — `renderHome()`'s, which omits `pr.created_by`; folding
it in would start matching the Home board on a rep's email address. If you find yourself writing a
fourth, use this one.

⚠ **The "all N matches" row dispatches a real `Enter` keydown into the shipped handler** rather than
re-implementing `openClientsDirectory()` + `cliFilter` + `renderClientDirectory()`. One hand-off,
one place.

⚠ **The panel is positioned, not parented.** `ensureSearchRow()` re-parents `#headSearch` into
`#cr-hd2-srch`, so a sibling panel would have to be moved with it. `#cr-hsres` is `position:fixed`
on `<body>`, placed from the input's rect. Its tokens are `--rbe-*` with literal fallbacks, **not**
the header's `--h*` — those are declared on `.site` and do not reach it.

⚠ **The search is behind a lens at EVERY width.** `#cr-hd2-srch` is `display:none` until
`#cr-hd2-lens` is tapped — it is not a phone-only affordance. `#cr-search-btn` and
`.cr-ib.searchbtn` are older controls, both `display:none`, and a grep finds them first. Two drafts
of `gate_1207` measured a 0×0 input before this was established.


## Build 1208 — the Lead form's rules, as they actually are

The Lead door (`#leadFormModal` → `#ldSave`) requires, in this order:

1. **First and Last name** — unconditional.
2. **A phone or an email** (build **782**), with a tick box for the genuine exception. ⚠ This *is*
   audit option 7a, already shipped on this door; the Contact door is the one without it.
3. **A claim type** radio.
4. **A Lead Source** (build 940-era) — and when it is missing the form **opens "+ More detail",
   shakes the field and focuses it**, because it lives inside that expander.
5. **Street / City / State / Zip — only when a Job Category is set** (1208). No category means a
   phone-in: a name and a way to reach them is a lead, and the address arrives with the job.

`openLeadForm()` sets **`ldState` to `OH`**; it is no longer blanked with the other selects. The
address autocomplete still overwrites it from a picked Google place.

⚠ **Do not "fix" the address requirement back to unconditional**, and do not add a `*` to those four
labels — the block head says what makes them required.


### The phone client profile — the name band comes first (1209, reversing 797)

On a phone (`max-width:560px`), `syncMoneyCard()` in `cr-namebar-script` merges `.dbmoney` and
`#dbPayRow` into one full-bleed `#dbMoneyCard` and reparents it into `#projectView .wrap`,
**immediately after `#cr-namebar`**. Desktop and iPad are unaffected — there the card goes home to
`#acxMount` at `moneyCardHomeNext`.

⚠ **The card sat ABOVE the name band from 797 until 1209.** That was deliberate, shipped from
preview_v3/v4 and confirmed by Theo twice, and it was reversed only when he was asked directly
(audit option 9 / finding A6: a rep opening a Lead read *$0.00* twice before the homeowner's name).
**Do not restore 797's order on the strength of 797's build-log entry** — `gate_797.mjs` section B
was flipped in the same build and now asserts the 1209 order, as does `gate_1209.mjs`.

⚠ **The reparent's idempotence guard is `previousElementSibling`, and it must stay that way.** The
insertion point is `namebar.nextSibling`, so the settled position is `namebar → card`; a
`nextElementSibling` test can never be satisfied and would reparent the node on **every resize
tick**, waking all ~46 body observers with the screen still looking correct. Measured: 10 moves in
5 ticks on a poisoned copy. `gate_1209.mjs` section C holds it, driving the real resize listener —
counting reparents across `renderOverview()` calls measures 797's rebuild-per-render architecture
instead, and reports the same number on both builds.

### Notification deep links — which channel carries what (1125, 1147, 1210)

`/api/notify` fans one alert to three independent channels. The caller passes a **same-site**
`url` (`punchLink()` for the six punch-out alerts, `clientLink()` for the twelve that name a
client); the route resolves it to an absolute `absUrl` against its own host — **never trusting an
absolute URL from the caller**, because the string ends up in a text message.

| channel | carries the link | since |
|---|---|---|
| Push | raw `url` in the JSON; `sw.js` navigates to it | 1125 |
| SMS | `absUrl` appended **after** the trim, so a long title can never truncate the link | 1125 |
| **Email** | `<a href>` appended as **"Open it in Cardinal"** | **1210** |

⚠ **The email carried NOTHING until 1210** — `absUrl` was built and then read only in the SMS tail.
Verified against every commit that has ever touched the file. If someone reports that a link
"stopped working", the email is not the regression: it never had one.

⚠ **Add the link at the ROUTE, never per caller.** That is the whole point of `punchLink()` /
`clientLink()` — 1125 exists to stop six spellings of one link. A caller appending its own anchor
is the drift those helpers prevent.

⚠ **The href is escaped.** The caller controls the whole `html` body already, so this is not a new
boundary — but the same-site test (`/^[/#][^/]/`) permits a quote inside the path.

`gate_1210.mjs` holds all of it, driving the shipped handler and asserting on the real Resend POST.

---

## Build 1211 — the estimate builder's phone header stops duplicating the thumb bar

**Where:** `<style id="cr-est-styles">` (inside the phone bar's own `@media (max-width:700px)`
block) and `cr-epub-script`'s `handlePublishClick()`.

On a phone the estimate editor showed **Save Draft** and **Publish** twice — once in
`.cr-est-phonebar` under the thumb (since 1029) and again in the header, which wraps to three rows
at 390px. The header copies are now hidden at **≤700px**, the phone bar's own breakpoint.

- ⚠ **The rule lives INSIDE the phone bar's media block on purpose.** They are one mechanism: the
  header hides *because* the bar shows. Written at ≤760px (1205's wrap breakpoint, which is what
  `OPEN_ITEMS` proposed) it strands **701–760px with no Save and no Publish anywhere**. BUG_CLASSES 92.
- ⚠ **Hidden, never removed.** `cr-epub`'s `injectButton()` bails unless it finds
  `[data-act="save"]`, and `cr-e2c` anchors on `#cr-epub-btn` or that button. Delete either and the
  header silently loses Preview, Options, Publish **and** → Contract.
- ⚠ **It does not make the header shorter** — measured 150px at 390px both before and after,
  because `→ Contract` still holds the third row alone. A declutter, not a height fix.
- **`pubSet()`** now writes `Publishing…` to the header button **and** the bar's copy, the way
  `save()` already does for Save. Without it the bar's Publish taps and appears to do nothing.

**Instruments:** `audit_estheader.mjs` (measures the header and every candidate hide in a real
engine) · `gate_1211.mjs` (31 checks, six widths, asserts the invariant *Save and Publish are
reachable somewhere*).

## Build 1212 — `api/estimate-to-contract.js` retired

**Removed.** A serverless route with no caller that could not have run: its `select` named
`client_name` and `estimate`, columns `projects` has never had, so every call 404'd. `api/*.js` is
now **36**.

**Unaffected, and this is the part worth knowing:** the **→ Contract** button on an estimate never
used it. `cr-e2c`'s `handleClick()` calls a module-local `generate()` and writes the contract from
the browser. The `contracts` table (nine client read/write sites), `contracts_setup.sql` and the
signing flow are all untouched.

The install-instructions bullet in `index.html` now says the route was retired and why, so it is
not re-added; `harness_653`'s P1 was **inverted** to assert its absence rather than deleted (that
file carries five other live sections).

---

## Build 1213 — the sign-in screen is the sign-in box

**Where:** `#loginView` markup and the "desktop login stage" block in the head stylesheet.

The desktop-only left panel (`.loginhero` — hero photograph, CARDINAL wordmark, ROOFING &
RENOVATIONS, motto, daily quote, clock) is **removed**. The box centres itself; `#loginView` was
already flex with `justify-content:center`.

- ⚠ **The desktop rule that hid the card's own quote went with it.** It existed *because* the panel
  carried the quote; leaving it would have deleted the daily quote from the desktop sign-in
  silently. The card now shows its quote and rule at every width, as the phone always did.
- ⚠ **Phones are unchanged** — the panel was gated to `min-width:901px` and never appeared there.
- The hero photograph is no longer downloaded **on any device**; it was being fetched on phones too,
  inside a `display:none` subtree, where nothing showed it. The file itself stays in the repo.

**Instrument:** `gate_1213.mjs` (19 checks, both widths, signed out — box centred to the pixel,
every control alive, **the quote asserted visible with real text**, the photograph never requested).
⚠ Its section C originally asserted the card's own wordmark was still drawn; **1215 removed that
mark deliberately**, so the section was retargeted to the six real controls. A mark is not a
control, and its absence is `gate_1215`'s claim with its own negative control.

## Builds 1242–1243 — the type scale, six sizes instead of thirty-six (Theo's "Type 1")

**Settled 6 Oct ("A11"):** screen text uses **11 / 13 / 15 / 18 / 22 / 26px** and nothing in between.

**The fold:** 11.5→11; 12 and 12.5→13; 13.5 to 15.5→15; 16 to 19 (and 18.5)→18; 20 to 23→22;
24 to 26→26.

**Where it was applied:**
- **1242:** 1,164 sizes in the app stylesheets and markup inline styles.
- **1243:** 59 sizes built inside JavaScript (pop-ups, sheets, toasts, chips, labels), plus the
  one 18.5px that 1242's table had no entry for.

**Out of scope, on purpose:**
- the client documents: `INVOICE_BODY`, `INV_LIVE_CSS`, `REPORT_TEMPLATE` and the Pre-Install
  Guide (`cr-guide-script`), 31 sizes;
- `@media print`;
- every `pt` size;
- display numbers above 26px.

**Knock-on fixed at 1242:** the Client Directory CRM chip bar overflowed 390px by 2px at 13px. Chip
padding went 11 → 9px, and the counts line now wraps by whole segment.

**Gate: `gate_1243.py`** — every screen size from 11 to 26px is on the scale. It asserts each excluded
document still exists, so the exclusion cannot widen silently.
- Current: 2,497 sizes, 0 off-scale.
- Negative controls: RED with 59 off on 1242, and 1,223 off on 1241.
- It caught the 18.5px gap on its first run.
- Sizes below 11 remain `gate_1081`'s floor.

## Build 1241 — three faint labels on the shared forms; the eight forms gated

**"Cream sheets in dark mode", measured rather than assumed.** A dark-mode scan of all 32 sentinel
states (light grounds, luminance ≥ .55, outermost only, topmost at the centre) found 25 patches.

**Left alone, each for a recorded reason:**
- **OC Colors' white line cards:** OC's own brand palette (`OC_BRAND_RULES.md`).
- **The insurance screens:** they have their own Docket/Siren theme switch.
- **The document editor:** a print page.
- **The estimate builder and its Add-from-Library picker:** **settled at 1095. Theo: "keep the
  estimate builder LIGHT ONLY — no dark option".**
- **Semantic fills:** the stage chip, the Assign button, the colour swatches.

**The eight `.projform` forms** are white cards in both themes: profile, Add project, the Roofing
checklist, GC, Lead, New Lead, Appointment and Signature.
- A full contrast walk (215 texts × 2 themes) found **4 failures**. They are fixed here:
  - the profile e-mail field, `#777` → `#5f5f5f` (3.95 → ~5.6:1);
  - `.ldreq` "* Required" and "* phone or email", `#9a8c85` → `#6b5f59` (3.12 → 6.17:1);
  - the New Lead address toggle's chevron, `#a89e88` → `#6b5f59` (2.38 → over 5:1).
- **Whether those forms should go DARK in dark mode** is a nine-screen look change. It goes to
  Theo as a preview, not a build.

Gate: **`gate_1241.mjs`** (32 checks): every text on all eight forms in both themes clears its
floor. It fails 4 on 1240.

## Build 1240 — the 44px tap-target debt, paid: 19 of 21 controls cleared

`gate_1206`'s baseline was 18 under-floor controls. A fix to the instrument (below) revealed one
more, for 19. This build clears all of them except the two native checkboxes. Each fix is at
source, in the control's own rule:

| Control | Before | After |
|---|---:|---:|
| Punch Back · Sales Floor ← · Storm ← | 34–36px square | 44px square, the 1233 header back |
| Production month ‹ › · Estimate-picker ✕ | 34px / 27px | `min-width`/`min-height` 44px |
| Dispatch Map · Line Item tabs · photo-editor tools · AR "Turn on" · Sales Floor modes · Quick jump · Work Orders · Production "Closed repairs" | 28–40px tall | `min-height:44px` |
| Insurance Clients "+7" | 39px wide | `min-width:44px` |
| Punch "Sort by" chip | 21px | 44px; its dashed rule moved from `border-bottom` onto the text, because at 44px it hung 13px below the word |
| Photo-editor colour dots | 30px | **44px circles** (see below) |

- ⚠ **The colour dots could not use 1040's hit-pad ring.** `.cr-ped-row` scrolls (`overflow-x:auto`),
  which clips every descendant to the row's box, so a ring drawn outside the dot is cut back to the
  dot. The dots are honestly 44px.
- **The two native checkboxes stay on the baseline.** They are the vent types on the checklist and
  the trades on New Project. A native checkbox cannot carry a pseudo-element hit pad, and the gate
  scores the box, not its label. Each box grows 18 → 22px, and its whole label row, which is what a
  finger actually hits, is `min-height:44px`.

**`gate_1206` was measuring a fraction of some targets, and that is fixed here.**
- **The fault:** `elementFromPoint` answers only inside the viewport, and the sweep scores controls
  up to 400px below it. A control whose 44px probe window straddled the screen edge had its reach
  cut by the glass, not by the page.
- **How it showed:** a 10px layout shift elsewhere moved a punch box (44 → 39) and a vent checkbox
  (18 → 15) across the bottom edge, and both read as having shrunk.
- **The fix:** the probe now scrolls such a control into view before it measures.
- **What it revealed:** one previously hidden target, the New Project trade checkbox.

Baseline after: **2**. Run against the 1239 artifact, the gate is RED on all 17 regressions.

## Build 1239 — the album's photo sheet goes dark in dark mode; every control is 44px

The same sheet as 1238 (`#cr-pae-cap-modal`).
- **It was a cream card (`#fdfcf7`) in both themes,** so in dark mode, the default, a tap on a photo
  flashed a near-white panel.
- **Dark is now the base,** in the 573 shape: box `#16161B` with a `#2c3038` hairline, labels
  `#9aa0a8`, fields `#101015`/`#e9e6df`, and ghost buttons `#cfd6df`.
- **Light is restored byte for byte** under `rb-light`.
- **Save** was `#e35c63` on `#2c2c2c`, which is **3.97:1 in both themes**. It is now `#f0777e`, the
  same red lifted, at 5.08:1.
- **Height:** every action button and the Section menu gets `min-height:44px` (they measured
  41px), and the row wraps. The upright sheet grows 544 → 600px. `gate_1238`'s exact-544 check was
  retargeted by decision to "the whole sheet is on screen".

Gate: **`gate_1239.mjs`** (6 checks, both themes): the ground, every ink ≥4.5:1, and every control
≥44px. It fails 5 on 1238.

## Build 1238 — a photo fits the screen when the phone is on its side

Theo: **"When I put my phone in landscape mode it shortens the photo view."**

**Which view.** Tapping a photo in the client's Photo Album opens `#cr-pae-cap-modal`
(`openCapModal()` in `cr-pae-script`): the photo with its Caption, Section and the
AI Caption / Edit / Save / Close / Save row.
- **Stacked layout:** a 4:3 photo above the form, max 480px wide. That makes the sheet **630px
  tall**.
- **The bug:** at 844×390 it centred off both ends.
  - The top **120px of the photo** sat above the screen. A centred flex child that overflows
    upward can't be scrolled to, so that part was unreachable.
  - The buttons sat below the screen.
  - The module had no phone rule and no landscape rule at all.

**Fix:** one media block, `(orientation:landscape) and (max-height:540px)`, so a short sideways
screen and nothing else.
- The sheet fills the screen less a 10px margin, with safe-area insets for the notch side.
- The photo takes the left at full height and shows the whole picture.
- The form takes the right, `clamp(260px,38%,330px)` wide, and scrolls on its own. The action row
  wraps.

**Upright is untouched:** same 544px sheet, same 263px photo, asserted.

**Measured photo size sideways:**

| Screen | Photo |
|---|---:|
| 844×390 | 493×370 |
| 932×430 | 547×410 |
| 667×375 | 387×290 |

Every one of these shows the whole photo, with Save and Close on screen.

Each new declaration carries `--cr-stack` with its reason. They are scoped overrides of the
portrait layout, which stays.

Gate: **`gate_1238.mjs`** (14 checks):
- A: three landscape sizes. The sheet, the whole photo and the action row are inside the screen,
  and the photo is the bigger half.
- B: portrait is unchanged.

It fails 12 on 1237. ⚠ **The sentinel sweeps portrait only (390×844), so it cannot see this bug or
this fix. `gate_1238` is the landscape instrument.**

## Build 1237 — what you type in the header search can be read in light mode

Theo sent a screenshot with no words: the desktop app in light mode, with the search row open
and "fdsfsdffgdf" typed into it, barely visible.

**The cause was two token families meeting in one rule.** `#cr-hd2-srch`, the search row under
the header, is painted `--bnbg`, the nav-strip colour, which is **dark in both themes** for all
three CRMs. The text in its `#headSearch` used `--hin`, the **header's** ink. That ink goes dark
in `rb-light`, because the header itself goes light. Measured in light mode:

| strip | before | after |
|---|---:|---:|
| retail `#101620` | 1.63:1 | 18.14:1 |
| insurance `#1a0e0d` | **1.06:1** | 18.88:1 |
| community `#08211a` | 1.55:1 | 16.90:1 |

**Fix:** the ink is pinned to `#fff`. The ground never changes, so the ink must not change either.
- The placeholder (`#8d8781`) already cleared 4.76:1 or better on every strip, and is unchanged.
- The × at the row's end is Chromium's native search-cancel control, not a rule in this file.
- The rule carries `--cr-stack` with its reason. It has always overridden the base
  `#headSearch` look, and editing it made `gate_stack` read it as new.

Gate: **`gate_1237.mjs`** (8 checks): both themes × three strips, typed text ≥4.5:1 on the row's
own ground, plus the source check. It fails 5 checks on 1236.

## Build 1236 — Why Cardinal and Colors get the one header, and say Cardinal is OC Preferred

Theo: **"We are oc preferred, we are allowed to advertise that"**, then **"Yes"** to the preview. This is
the last round of the 1233 header.

**Why Cardinal (`#cr-why`)**
- The top row holds the 44px drawn back (`.why-x`, `aria-label="Close"`) and the title
  "Why **Cardinal**": Georgia `clamp(26px,4.2vw,36px)`, with the second half in `#e35c63`
  (`#9E2B33` in light).
- "Cardinal Roofing & Renovations" moves below the row as the mono eyebrow, indented 56px to sit
  under the title.
- **New `.why-pref` badge:** "★ Owens Corning™ Roofing Preferred Contractor". It is a pill with a
  `#c8202e` border (`#9E2B33` in light), and the ink stays the screen's own. The red is used only
  as a line, never as text: on this ground it measures 3.57:1, so as text it would fail the floor
  (`gate_1160`).

**Colors (`#cr-occ`)**
- `#occBack` is the 44px drawn chevron, labelled "Back".
- `#occTitle` is Georgia 26px. `word-break:keep-all` stays (626, `harness_occhead` 42/42).
- The subtitle is the mono eyebrow, 11px on a phone and 12px at ≥820px.
- **New `.occ-pref` badge:** it uses OC's own pink, `--occ-red` as the border and `--occ-pink-on-dark`
  for the star. It shows on the **lines list only**. `#cr-occ.line` and `#cr-occ.detail` hide it,
  because one level down the page is about a shingle, not about Cardinal.

**Words only, never a mark.** The Preferred **logo** is official artwork that needs OC Local Marketing
approval (`OC_BRAND_RULES.md`), and `gate_1160` still forbids any `<img>` on Why. Its "no `<svg>`"
check was narrowed by decision to exclude exactly `.why-x svg`, the back chevron, so any other svg
still turns it red. The badge says Preferred and never Platinum.

Gate: **`gate_1236.mjs`** (20 checks, both themes):
- A: Why has the 44px Close, a Georgia title on one line with a readable red half, the eyebrow under
  the row, and a badge that clears 4.5:1.
- B: Colors has the 44px Back and a Georgia title. The badge shows on the hub and is hidden in a line
  and on a colour. The mock has no colour cards, so the detail state is set by class, and the check
  says so.
- C: both badges say Preferred, never Platinum, in words with no image.

It fails 19 checks on 1235.

## Build 1235 — Leads & Jobs, Photo Activity and Insurance Clients get the one header

Round three of the 1233 header, on the pages the audit filed as "centred serif title with no back".

**Top-level pages get no back button, on purpose.** Leads & Jobs, Photo Activity and Settings are reached
from the nav strip under the app header. There is nothing to go back to, so a back button would be a
dead control. They take the rest of the Production header:
- the title on the left in Georgia 26px, with an optional red second half;
- the count line (`.ljsub`) as a monospace uppercase eyebrow underneath.

Done at source in the shared classes `.ljhead`, `.ljtitle` and `.ljsub`. The older `.ljtitle` rule
(text-align:center, `#1c1416`) was fully overridden by the later one and is **deleted**.
- **Titles:** "Leads **& Jobs**" (was "All Leads & Jobs"; "All CRMs" stays in the eyebrow, which
  `gate_755` reads) and "Photo **Activity**".
- **Red half:** `#e35c63` in dark and `#8f1620` in light. Both clear 3:1 at 26px (5.66 and 8.51).

**Insurance Clients (`#cr-ic-bar`)** keeps its back button, which is now the 44px square chevron with
`aria-label="Back"`. The title is "Insurance **Clients**" in Georgia 26px: `--ct-ink`, with the red
moved to the second half in `--ct-red-deep`. It follows the insurance palette, not `rb-light`, as
everything on that screen does.

**The stage band is its real colour again** (Theo, with a screenshot: **"Fix mustard"**).
- **Before:** build 1052 grounded every client's stage band on `STAGE_INK`, the twins darkened so white
  text could clear its floor. That turned Lead's lemon `#FFE600` into a muddy `#756A00`.
- **Now:** `stageBand(stg)` keeps the real `STAGE_COLORS` ground and picks near-black `#161616` or white,
  whichever measures higher, as long as that clears 4.5:1 for the 11.5px "N weeks ago" line.
  - Lead is lemon with dark lettering (14.3:1).
  - Prospect, OnHold, Approved, Completed and Lost also go to their real colours, all with dark
    lettering.
  - **Invoiced and Closed** clear 4.5:1 with neither ink, so they keep the 1052 twin with white.
- The arrows and ⋮ inherit the band's ink: `.dbstgarr` and the inline dots changed from `#fff` to
  `inherit`.
- `STAGE_INK` itself is unchanged and still used for stage text elsewhere.
- **`gate_1052` check 3 was updated by decision:** "a shipped stage colour, title readable" instead of
  "always the twin".

Gate: **`gate_1235.mjs`** (29 checks, both themes):
- A: Leads and Photo Activity have a Georgia title on one line, left with the search box, no button,
  the eyebrow underneath, and every floor cleared.
- B: Insurance Clients has the 44px Back and the title.
- C: the dead rule is gone.
- D: Lead is lemon with dark lettering, Approved is its real green, both clear their floors, and
  Invoiced and Closed keep the twin.

It fails 23 checks on 1234.

## Build 1234 — the estimate builder and the Line Item Library get the one header

Round two of the 1233 header. The estimate builder is laid out as Theo's pick **"A"** (tools on their own
row), chosen over "B" (one More menu) from a rendered preview.

**The estimate builder (`.cr-est-head`):**
- **Row one:** a 44px icon back (`aria-label="Close"`) and the title in Georgia 26px.
- **Under the title:** the estimate number as the eyebrow.
- **The tools row:** Preview, Options and → Contract, in sentence case outline buttons. Before, they were
  red CAPITAL buttons wrapping to two rows.
- **On a saved estimate,** Delete and Duplicate follow the tools as **quiet** text buttons, with Delete in
  red text. A destructive control stopped being the same size as Duplicate.
- **On a phone,** Save and Publish stay in the thumb bar (1029/1211). On a tablet or desktop they join the
  tools row, and Save is the one red button.
- **Done with CSS `order`, never by moving nodes.** `cr-epub` (Preview, Options, Publish) and `cr-e2c`
  (→ Contract) insert their buttons relative to `[data-act=save]` and `#cr-epub-btn`. The DOM order is
  theirs, and 1211's comment explains why those anchors must never be removed.
- **The injected buttons' own look was deleted.** These id rules were removed in `cr-epub-styles` and
  `cr-e2c-styles`: `#cr-gbb-btn`, `#cr-epub-preview-btn`, `#cr-epub-btn` and `#cr-e2c-btn` (each with
  its `:hover`). The row's one rule styles them now. 1231's light-mode id fix for the three became
  unnecessary and is gone too.
- The 1205 phone rule `.cr-est-head{flex-wrap:wrap;}` stays, because `gate_1205` holds it. Its
  `h2{flex:1 1 100%;order:-1}` line is replaced by the base layout.

**The Line Item Library (`.cr-lil-head`):**
- The back button moved first in the markup.
- The title is Georgia 26px.
- **+ Add** is its one action.

**`gate_1231` C changed by decision.** It asserted that the three builder tools read dark red in light,
and Theo's pick A puts them in the header's ink. The check now asserts what 1231 actually guarded: that
they are not left in the dark-mode pink.

Gate: **`gate_1234.mjs`** (19 checks, Chromium, both themes):
- A: new estimate header geometry and contrast.
- B: saved estimate, Delete and Duplicate are quiet.
- C: the Line Item Library.
- D: the id rules are gone.

It fails 11 checks on 1233.

## Build 1233 — one page header, starting with Invoices & AR and Labor Rates

The 4 Oct audit found **five different page headers**, with Back appearing in six shapes and five
sizes. Theo picked option **"1"** from a rendered preview: **the Production header**, used for every
screen.

**`<style id="cr-mhd-styles">`, the shared module header.** It has its own `--mhd-*` tokens with a
`rb-light` twin.
- **`.cr-mhd`**: the row.
- **`.cr-mhd-back`**: a 44px square chevron.
- **`.cr-mhd-t`**: the title, in Georgia 26px on one line with an ellipsis. An optional `<span>` paints
  the red second half.
- **`.cr-mhd-eb`**: an optional monospace eyebrow under the title.
- **`.cr-mhd-act`**: **at most one** action on the right.

**How a screen adopts it:** the screen's header markup takes these classes, and the screen's own
back/title rules are **deleted at source**. Nothing in `cr-mhd-styles` has to out-specify anything,
which is why `gate_stack` stays clean.

- **Invoices & AR** (`#cr-ar-view`) now reads "Invoices **& AR**" with the eyebrow "Accounts
  receivable" and one Refresh button. Before, the title wrapped to three lines between a Back pill and
  Refresh. The rules `.crar-close`, `.crar-ttl` and `.crar-refresh` are deleted.
- **Labor Rate Schedule** (`#cr-lrs-view`): the square back and the Georgia title sit inside the
  existing sticky bar. `#lrs-back` and `.lrs-ttl` keep their hooks, so `setTitle()`, `gate_1123` and
  `harness_lrs1123` are untouched.
  - The rule of one action on the right bends here: a crew's sheet needs Cancel, Edit, Save and Print.
  - So on a phone the title row is back + title (`flex-basis:calc(100% - 56px)`), and **every** sheet
    button drops to row two together.
  - Before, Edit sat beside the title and Print sat alone below it.

**Next, one screen at a time:**
- the dark bar with red CAPITAL buttons: Estimate builder, Line Item Library, Photo editor;
- the centred serif titles with no back: Leads & Jobs, Photo Activity, Insurance Clients;
- the Back pills on Why Cardinal and Colors. These two are client-facing surfaces; check
  `OC_BRAND_RULES.md` before touching Colors.

Gate: **`gate_1233.mjs`** (18 checks, Chromium, both themes):
- A: back is 44x44, the title is Georgia on one line, and both clear their contrast floors.
- B: AR has at most one action.
- C: on the Labor Rates sheet, every button is on row two.
- D: AR's old rules are deleted.

It fails all 18 checks on 1232.

## Build 1232 — dark pieces gone from light pages

The 4 Oct audit's "dark-era pieces left on light pages" item, worked down. **Dark mode is
byte-identical** on both screens, measured by comparing screenshots of 1231 and 1232.

- **Claim Financials** (`cr-claims-styles`): in light mode the block is a white card with a hairline border, not
  a black slab. Its money inks are this module's own light values, computed on white: approved green `#2A732E`,
  depreciation amber `#8a5500`, deductible red `#B01F21`. Its labels are `#6b6b6b`. The **WAIVED** tag was an
  inline `color:#7cd18d`, which no theme rule can reach; it is now `.cr-c-waived`, with the same values in dark.
- **The client profile's claim strip** (`cr-insstage-script`) had the same inline WAIVED colour. It is now `.wv`,
  using `var(--ct-do-ink,#7cd18d)`, so it follows the insurance palette like the rest of the strip.
- **Crew Dispatch** (`#cr-disp`): its five heavy drop shadows became tokens, and the dog-tag edge did too.
  The tokens are `--disp-sh-tray`, `--disp-sh-strip`, `--disp-tsh`, `--disp-sh-tag`, `--disp-sh-mag` and `--disp-tagline`.
  Each fallback is the exact value that shipped, so dark mode cannot move. The light token block sets a soft lift
  and a `#cdd2d9` tag edge.

**Checked and left alone, on purpose:**
- **The Leads call, text and email buttons** are grey raised boxes with white glyphs because Theo asked for
  exactly that. His words are quoted in `cr-nvl-styles`: "A Grey raised box with a better phone symbol in White".
- **The header + changing colour by section** is the header chrome's own per-section accent (`--hac`). It is a
  standing false alarm in CLAUDE.md.

Gate: **`gate_1232.mjs`** (Chromium):
- A: Financials ground and every text in it, in both themes.
- B: no inline WAIVED colour.
- C: Dispatch shadows are soft in light and still heavy in dark.

It fails 3 checks on 1231.

## Build 1231 — light mode reaches every screen

Theo, on the audit's "are you taking both modes into consideration?": **"Follow the settings."** Six
screens ignored the Appearance setting and stayed dark in light mode. Each now has a light twin
**inside its own `<style>` block**, under `:root[data-theme="rb-light"]`. These are tokens, not an
override layer. **Dark is pixel-identical on all six**, compared by rendering 1230 and 1231 side by side.

- **Storm Data** (`cr-storm-styles`): a light `--st-*` token set. The selected segment keeps white ink on red.
- **Labor Rate Schedule** (`cr-lrs-styles`): the light tokens come from its own print palette (`--lrs-ink:#23303f`,
  `--lrs-gold:#8f6b00`). **⚠ This replaces the 28 Aug "dark mode only" note** (build log, LRS crews
  list), on Theo's pick "1" (4 Oct): it follows the setting like every other screen.
- **Why Cardinal** (`cr-why-styles`) and **The Appointment** (`cr-appt-styles`, including `#cr-appt-rail`)
  use the paper palette the Showroom's lit mode already uses: `#F7F4EF` ground, `#211D19` ink,
  `#E5DFD6` rules, `#6B6259` muted, `#9E2B33` eyebrow. The warranty table still scrolls sideways on a
  phone by design; it is not cut off.
- **The estimate builder's bars** (`cr-est-styles`): the head and phone bar go light. `#cr-epub-preview-btn`,
  `#cr-gbb-btn` and `#cr-e2c-btn` are id rules that beat the class twin, so they carry their own
  `:root[data-theme] #id` lines (dark red `#8f1620` ink).
- **The Line Item Library** (`cr-lil-styles`): head light twins. Its cream base was **replaced at source**:
  the view, search and tabs are now white, with slate tabs (`#F1F5F9`/`#334155`) and borders (`#E2E8F0`/`#CBD5E1`).

Gate: **`gate_1231.mjs`** (20 checks, Chromium, six screens). In light mode the ground has luminance above
.75 and every text node clears its floor. In dark mode the ground has luminance below .08. The builder's ids
are dark red, and the line items have no cream. It fails 8 checks on 1230.

## Build 1230 — polish round one: the moon button, the cream band, money, small grey text

From the 4 Oct design audit (the Cardinal Polish Audit artifact, 32 screens × phone/desktop × dark/light).
Theo: **"Follow the settings. Let's fix this stuff."** One build per fix group; this is the "fix first" group.

- **The light/dark switch moved into the menu drawer**: an **Appearance — Dark / Light** row under
  Text size (`[data-cr-appear]`, wired in `cr-rbtheme-toggle-script` → `paintAppear()`). It dispatches
  like the old button did: retail and community flip the app theme, insurance flips its own palette
  (1181's one-control rule holds; the place changed). **`#cr-dark-toggle` no longer floats**: where the
  header row cannot hold it, it is hidden (`.afloat` still marks "stepped out" so the row does not
  re-adopt it). The audit found the corner button over a tile, a price, a table or a badge on almost
  every screen.
- **The cream band**: `html[data-mode="light"]:not(:has(#landingView[style*="display: none"]))` matched
  only the spelling a script writes. The markup ships `display:none` with no space and a signed-in open
  never rewrites it, so with the PHONE in light mode the page root was cream behind every app screen.
  Both spellings now count; the landing keeps its light ground while it is up.
- **Money keeps its cents**: the identical `fmt()` in `cr-claims-script`, `cr-estimates-script`,
  `cr-pricing-script` and `cr-pricing-import-script` used `minimumFractionDigits: 0`, so ten cents
  printed `$18,922.1`. Two decimals whenever there are cents; whole dollars stay `$1,000`. Every call site
  was read first: all money.
- **Contrast, from the sentinel's INK sweep (64 renders)**: three failures, all light mode, all mine.
  `--rbe-ink2` was never declared (1225, 1228), so five rules painted a fixed `#9aa3ae` in both themes;
  they use `--rbe-mute` now (7.1:1 light, 10.1:1 dark). The closed map's lit Map tab inherited
  near-black ink onto the tabs' dark pill (1.42:1 → 5.62:1).

Gates: **`gate_1230.mjs`** (19, Chromium: A moon on six screens, B the drawer row and its insurance
dispatch, C the cream band both ways, D money, E ink from `gate_1230_ink.json`). RED 16 on 1229.
Re-aimed at the drawer, with reasons: `gate_1181`, `gate_1176`, `gate_804` D.

## Build 1229 — take several photos, then upload once; the Photo Album tidied

Theo, 4 Oct 2026: **"make sure when taking photos within job profile and the camera is out, you can
take multiples ... Need to take several then upload"**, **"maybe make a drop down reorganize"**,
**"Look at the scattered bottom buttons too"**. Then **"Build all"** from a four-picture preview.

**The multi-shot camera — `cr-mcam-styles` + `cr-mcam-script`, `window.CardinalMultiCam`
(`open`, `supported`).** `capture="environment"` gives back ONE photo and closes, so **📷 Take
photos** now opens a camera inside the app with `getUserMedia`, and it stays open. Every tap of the
shutter is held in memory as a JPEG. A section picker sits at the top, a stack with a count at the
bottom left (tap it to see the shots and drop a bad one), and **Upload N** on the right.
- Upload goes through **`addGalleryFiles(files, metas)`**, the album's own pipeline, with
  `{section}` on every photo: the same 1600px re-encode, the same 50-photo cap, the same storage
  path. **No second upload path.**
- **It belongs to the client it was opened on.** If `currentProject` changed underneath it (a back
  gesture), Upload refuses and **keeps the photos**.
- Closing with unsent photos asks first. The camera tracks are stopped on close, and whenever the
  app is backgrounded (`visibilitychange`); they restart when it comes back.
- **No camera API → the phone camera, as before.** The check is synchronous in the button's own
  click, so the fallback is still a real tap. If the camera is refused, the screen says so and offers
  "Use the phone camera instead".
- **It does not write `document.body.style.overflow`.** It is a fixed sheet that swallows its own
  touches; the scroll-lock roster stays at 17 (asserted by `gate_1229` and `audit_scrolllock`).
- **Not registered in `hideAllViews()`, on purpose:** it is a modal over the album, not a view, and
  the client-mismatch guard covers the one way a navigation can reach under it.

**The album (`cr-pae-script`):**
- **Toolbar:** **📷 Take photos** (primary) then **+ Add from phone**.
- **No description** (Theo: "Get rid of the description"): `#galHint` is hidden in album mode (Inspection
  Photos keeps its line), and the CompanyCam card's not-linked paragraph is gone.
- **⚠ This reverses 789's "+ opens CompanyCam for an admin".** The + now opens the phone for
  everyone. An admin who wants to **copy** CompanyCam photos into the album (for a report) uses
  **Copy CompanyCam photos into this album** on the CompanyCam card (`gjcCopy()`,
  `data-gjc="copy"`). The panel and its admin gate are unchanged; a rep never sees the button.
- **The six section chips → one "All photos ▾" dropdown** (`#cr-pae-tabs .pae-dd` + `.pae-menu`,
  with counts) **and a Select button** (`.pae-sel`, "Done" while on). `#cr-pae-tabs` keeps its id
  and stops being a scroller; its scroll rules were deleted at source and `gate_993`'s reach floor
  went 10 → 9, by decision.
- **Tiles carry their section tag only.** The ✕ and the initials ball are gone. Who took the photo
  is the tile's `title`. **Inspection Photos mode is untouched**: it still uses the original
  renderer and keeps its "remove from set" ✕.
- **A tap opens the photo** (the caption/section/edit card) when Select is off. In Select, the
  estimate picker and Inspection Photos, a tap still ticks.
- **The Select bar:** a count line ("Tap photos to select them" / "N selected" + Clear), then
  **Move to · To report ▾ · To Inspection · Save · Delete**, all 44px, three across. **Delete** is
  new: several at once, behind one confirm, then the ids are dropped from the Inspection Photos set.
  The real `#galXferWrap` is still moved in (789's rule) and its menu opens upward.
- **The section count's ink** inherits its button's. The app-wide `.count` is `--muted`, 2.35:1 on
  the dark ground, which is what the inactive chips had carried since they shipped. `gate_1068`
  caught it once the count was the one on screen.
- **The floating moon** is hidden on the album at phone width; it sat on the album's controls.
- **The CompanyCam card's header wraps** (a 160px floor on the title) instead of letting its button
  touch the title.

Gates: **`gate_1229.mjs`** (98, Chromium, 390 dark + light and 1440: A toolbar, B dropdown, C tiles
and tap, D Select bar and Delete, E Add-from-phone and the admin copy button, F the camera against a
canvas stream, G the two guards, H Inspection Photos). RED 76 on 1228. Updated with reasons:
`gate_777`, `gate_789`, `gate_1222`, `gate_1068`, `gate_993`.

⚠ **Not verifiable from the build machine:** a real phone camera. The gate drives `getUserMedia`
with a canvas stream, so iOS's permission prompt and its rear-camera choice need watching on Theo's
phone the first time.

## Build 1228 — a client's CompanyCam job, in its Photo Album

Theo, 2 Oct 2026: **"1c, 2a, As long as they are assigned or create that companycam/crm lead they
can link and have access"**, then **"1"** from a rendered preview with real photos from 807 Browning Ave.

| Piece | Where | Notes |
|---|---|---|
| The link | `checklist.cc_project_id` (+ `cc_project_name`) via the existing `saveCkPatch()` | **No migration.** Written through `pdb.update`, so the `projects_update` RLS decides who may link: the same people who may open the client |
| `/api/companycam-job` | `api/companycam-job.js` | `suggest` and `photos`. **Reads the client row with the CALLER's token**, so `projects_select` RLS decides access and the route never re-implements it. Then reads the admin-only mirror with the service key and returns ONE job's photos |
| The anti-snoop rail | `sameStreet()` in the route | For **non-admins**, the linked job's street must equal the client's street (letters and digits of the first comma-segment, more than 5 characters). Without it, anyone who can open one client could write any job id into it and read any customer's roof. Admins may link any job (typo'd addresses) and search all jobs; a rep's free-text `q` is ignored |
| The album section | `#galJobCc` above `#galGrid`, `galJobLoad()` from `loadGallery()`, `galJobPick()` | Not linked → "Link CompanyCam job" → same-street suggestions → Link. Linked → 12 tiles, 3 across on a phone, "Show all", Change/Unlink. Hidden in Inspection Photos mode. Stale-response guard on `currentProject.id` |
| Images | CompanyCam's own `static.companycam.com` thumbs (`?d=250x250`) and previews (`?d=400x400`) | Unsigned public URLs, measured on all 61,796 rows. `gjcUrl()` admits only `https://`. No bytes pass through our route, so it is not a proxy |

**Privacy held:** the nightly sync never mirrors a CompanyCam `internal` photo (1,164 skipped) and stores
no coordinates. Nothing is copied and nothing is written to CompanyCam.

**Measured before building:** of 71 clients, 24 match a CompanyCam job by street and **10 of those match
more than one**. That is why linking is a person's choice from suggestions, not an automatic address
join.

Tests: `scripts/test_companycam_job.mjs` (10, the route's permission rules against a stubbed Supabase:
401 / RLS-hidden 404 / same-street / different-street 403 / admin override / rep search ignored /
malformed id) and `scripts/gate_1228.mjs` (40, Chromium, 390+1440 × both themes: states, **nothing past
the card edge** (Theo's screenshot bug), 44px buttons, markup-in-caption stays text, `javascript:` URLs
dropped, saved link, hidden in Inspection mode). GREEN; the gate is RED on 1227.

⚠ **Not verifiable from the build machine:** a signed-in call against production. The route was run
end to end against a stubbed Supabase, and on the Vercel preview it answers unauthenticated calls with
401. The first real link should be watched.

## Build 1227 — the desktop client profile, Job Menu first

Theo, 2 Oct 2026, from a rendered before/after at 1440 and 1920: **"Do the desktop fix"**. Retail only.

**The money band is kept exactly:** stage, Job Value + Payment Information beside Invoices & Payments,
the Pre-Install Guide row, and Money In across the full width. **Then the Job Menu, then everything
else.** The order block is `@media (min-width:561px)`, separate from the phone's (max-width:560px),
because the two orders differ: the phone moves the money card up beside the name band (797/1209).

**923's CSS columns are replaced by a GRID at 1600px+.** Columns cannot be ordered, because the browser
balances them by height. That is why the preview had to move DOM nodes, and why the build does not:
moving nodes other modules own is the 567/569 class. The grid has the band full width (`.dbstage`,
`#dbMoneyRow` span `1 / -1`), the money card and pay row in column 1, Invoices and Guide in column 2, then
`.ja-menu` in column 1 with `grid-row:span 12`, and everything else auto-placed in column 2. Between
561 and 1599px it is a single flex column.

**The Admin fold applies on desktop too.** The map does **not** fold on desktop.

⚠ **Flex and grid do not collapse margins**, so the page runs ~100px longer than the block-flow preview
did (1440: 2,911 vs 2,817). The gaps between cards are slightly roomier. That is not a defect, and it is
noted so nobody chases it.

⚠ **This supersedes 794's "desktop is untouched"** and 923's columns. `gate_794`'s "plain block"
assertion now expects the 1227 flex column, and `gate_1225`'s desktop section now only owns "the map
is not folded on desktop".

Gate: `scripts/gate_1227.mjs` — **40 checks**: 1440 and 1920 × both themes, order, left/right columns
at 1920, **no two cards overlap** (closed and open), and the Admin fold. GREEN on 1227, RED on 1226.

## Build 1226 — Lead is lemon in Leads & Jobs too

Theo, 2 Oct 2026, after 1225: **"The lead color didn't change?"** It hadn't, on one screen. 1220
changed `STAGE_COLORS`, `.pipe-lead`, `ACX_STEPS` and `STAGE_INK`. The **Leads & Jobs list keeps
its own stage maps** (`LJ_SPINE` / `LJ_SOLID` / `LJ_INK`, main block), and they still painted Lead as
a grey badge (`#8a93a1`) with a near-white spine (`#dbe7f7`). Both are now **`#FFE600`**. `LJ_INK.Lead`
was already `#15171b`, which is **14.16:1** on lemon (was 5.78 on the grey), and is the same in both
themes because the badge's ground is the stage colour. The **Recent Leads** rows on the home screen
read `LJ_SPINE` too, so their Lead stripe is lemon; their label keeps `stageInk()` in light (1220's
`#756A00`).

⚠ **Lesson, recorded so the next stage-colour change does not repeat it: the app has more than one
stage palette.** `STAGE_COLORS` (pipeline / chips), `LJ_*` (Leads & Jobs and Recent Leads),
`ACX_STEPS`, and `.pipe-*` CSS. Grep the stage NAME across every map, not the hex of one.

Gate: `scripts/gate_1226.mjs` — 10 checks, both themes; GREEN on 1226, RED (6) on 1225.

## Build 1225 — the client profile, regrouped for the phone

Theo, 2 Oct 2026, from rendered previews of the real components: **option 3, "as shown" (1)**.
Phone only (`@media (max-width:560px)`, retail). Desktop is plain flow above 560px and is untouched,
asserted.

**The order** (CSS `order` in the block 794/797 started; JS only tags): stage 1 · **Job Menu** and
the Pre-Install Guide row 2 · Invoices & Payments and Money In 3 · Location 4 · Job Details and
Assigned To 5 · History, Reviews and anything untagged 6 · **Admin row 9** · Convert to Insurance 10.
Measured at 390: the Job Menu moves from **1,463px to 531px** (four tiles on the first screen, was
zero), and the page goes from **3,082px to 2,558px**.

⚠ **This reverses part of 794/797, by Theo's pick.** Location and Job Details used to come straight
after the stage bar. `gate_794`'s exact-`'3'` assertion is now "after the stage bar" and documents why.

**Location:** the address comes first, then Map / Satellite / Directions. **The map is closed until Map
or Satellite is tapped; tapping the lit one again closes it.** This lives in the existing
`cr-keeper2-script` tab handler, gated on `matchMedia('(max-width:560px)')`. The map is a `lazy` image,
so a closed map is never fetched, which means fewer Static Maps loads.

**Admin fold:** `.cr-admin-tog`, a 48px row that `tagOrder()` adds to `#acxMount` (idempotent; it
writes only on a label change). It opens and closes `#projectView.cr-admin-open`, and the open state
is **per job**. Convert to Insurance, Update from Scope of Loss and Delete Client are **hidden in place,
not moved**: three modules own them, and moving a node another module re-places is the 567/569 loop.
Hiding never reveals anything, because Delete keeps its own admin-only inline display. The row lives
inside `#acxMount`, not directly in `#tab-overview`, because of that container's hide rule.

Gate: `scripts/gate_1225.mjs` — **29 checks**: phone order (both themes), map open/close, the
fold, desktop untouched, and idle DOM writes against the previous build (36 vs 36). **GREEN on 1225,
RED (16) on 1224.**

## Build 1224 — Job Menu labels stop splitting words

Theo, 2 Oct 2026: **"3"**, meaning fix the broken words first and preview the client-profile regroup
second.

**The defect.** On the client profile's Job Menu (`.jaboxrow` / `.jabox`), the label shared its row
with the icon (21px), the gaps and the count pill (23px). That left it **69px of a 153px tile**. Build 1203
replaced the ellipsis with `overflow-wrap:break-word`, and a 69px box can only wrap a 103px word
("Communication") by splitting it. Five tiles split at 390px Normal; at Largest text (zoom 1.3) on a
360px phone, all fourteen did, even "Photos".

**The fix.** `.jabox` is now a grid: `"ic . n" / "l l l"`. The icon and count sit on the top row, and
the label gets the full width below. At **Largest** the label is 12px (15.6px on screen, still above
Normal's 13.65) with 8px side padding. **Below 400px at Largest, the row is one tile wide**, because a
2-up row there is a 277–300px layout and the label would get 79px against Communication's 90. 1203's
rule that no label truncates still holds (`gate_1203` GREEN).

Gate: `scripts/gate_1224.mjs` measures every word with a DOM Range: a word whose rects sit on two lines
was split. It sweeps 360/390/430 × Normal/Larger/Largest × both themes, with a coverage floor of 14
labels. **54/54 GREEN on 1224, RED (18) on 1223.**

## Build 1223 — one button system, pass 2, and Insurance speaks the one red

Theo, 2 Oct 2026: **"2 and go"** — Insurance's red becomes the app's one red, and pass 2 proceeds.

**Insurance's red is a palette token, not a chip rule.** The selected filter chip on Insurance
Clients reads `--ct-red`, the Cardinal Truth palette that Insurance and the Resource Library share,
in two themes: `docket` (`#C4180F`) and `siren` (`#CE0E18`). Both are now **`#C8202E`**, along with
docket's `--ct-act-edge`, `--ct-mark`, `--ct-dont-edge`, `--ct-head-kick` and `--ct-focus` (they
were the same red, so they move together), the siren `--ct-head-bg/-bd` and `--ct-act-bg`, and the
eight `var(--ct-red|--ct-mark,#C4180F)` fallbacks. **The Insurance header's "+" moves with it**,
because its `--hac` is `var(--ct-crmhead-kick, var(--ct-head-kick))`. Measured: `#C8202E` is 5.67:1
on white (was 6.03), 4.97:1 on the docket ground, and the same 3.18:1 as the old siren red on the dark
card. That one stays SURFACE ONLY, as its comment always said.

⚠ **Deliberately NOT changed:** the `.insurance` CRM-badge literals (`#c4180f` on portal chips, the
Production dots, the Punch tag, the bulk dock and the pay switch). Badge colours are semantic
(CLAUDE.md, theming). Also unchanged: the Library's own `--lb-accent:#C4180F`, which is a separate
palette.

**Pass 2: corners at source.** `.cr-est-items-head button` (6px), `#cr-est-view .cr-est-phonebar
button` (11px), `.cr-lil-head button` (6px), `.cr-ped-head button` (6px), `#crewsView .crw-btn`
(7px) and `.pu-new` (10px) all became `var(--btn-rad,12px)`. These are the base rules, so the outline
siblings beside each red button move too. **The light Crews twin re-declared `border-radius:9px`; it
is deleted, not out-specified.**

**Tap floor:** Line Items' and the photo editor's header buttons were **26px tall** (`gate_1206`
debt). They now carry `min-height:44px`. Four baseline entries were retired, and only those four.

Left for pass 3: `.cr-ped-tool.active` (8px, a tool toggle rather than an action) and the
Showcase's `.cr-sh-btn` (7px, the Blackout surface by design).

Gate: `scripts/gate_1223.mjs` — **38 checks, both themes, GREEN on 1223, RED (24) on 1222**.

## Build 1222 — one button system, pass 1 (design programme item 2)

Theo, 2 Oct 2026, from rendered previews: **B** (12px corners, pill chips) and **"Outline back"**.

**The system, as tokens on the base `:root` (dark default) with an `rb-light` twin:**
`--btn-rad:12px` · `--chip-rad:999px` · `--btn-ink` (`#e8edf3` / `#1c1f24`) · `--btn-line`
(`rgba(232,237,243,.28)` / `rgba(28,31,36,.26)`).

| kind | means | how |
|---|---|---|
| **primary** | the ONE main action on a screen | the base `.btn` — it already was app-wide red; its corner is now `--btn-rad` |
| **outline** | everything else | `.btn.ghost` **and `.btn.dark`** — transparent, `--btn-line` border, `--btn-ink` text |
| **chip** | a filter or tab; selected = red | `--chip-rad`, outline when off |

**Pass 1, edited at source** (`gate_stack` CLEAN): the base `.btn` corner; the base `.btn.ghost` —
**which was a white button from the light era**, patched locally on every screen that looked right —
now the outline, joined by `.btn.dark`, which had no rule outside the editor toolbar so every
**"Back to client profile"** (gallery, payments, tasks, job details, appointments) fell through to
red; `.toolbar .btn.dark{background:#555}` **deleted**; the album's cream `#cr-pae-tabs` chips;
`#galCamBtn`'s inline red style replaced by `class="btn"` (and `#galAddBtn` → `btn ghost`);
Estimates' second red `--cr-red:#D9282A` → `#C8202E` and its 4px corner; the Pre-Install Guide's
**bare browser button** ("Email to client" carried `estopt`, a menu-item class with no rule outside
its menu — 21px tall, Arial) → `btn ghost`.

⚠ **The document editor's `.toolbar` is dark in BOTH themes** (1217's "dark chrome, paper document"),
so it re-scopes `--btn-ink` / `--btn-line` to their dark values on itself. Without that, light mode's
dark ink landed on the dark bar at **1.04:1** — caught by `gate_1222` on its first run. **Any other
permanently-dark surface that hosts system buttons needs the same two lines.**

**Measured honestly: pass 1 moves the app-wide count very little** — red-button looks 11 → 10, distinct
reds 3 → 2 — because most red buttons are styled by module rules. **Pass 2's target list**, from the
census: the estimate builder (`.primary` 11px, `.add-lib` / `.add-assembly` 6px), line items
(`.primary` 6px), the photo editor (`.primary` 6px, `.cr-ped-tool.active` 8px), Crews
(`.crw-btn.primary` 7px), Punch (`.pu-new` 10px), and **Insurance's selected chip at `#c4180f`** —
possibly deliberate per-CRM branding, which is Theo's call, not a sweep.

Instruments: `scratchpad`-built button census (all 32 states, 1,155 renders at 1440 — reproduces the
11 Sep read of 1,156) and a CDP `CSS.getMatchedStylesForNode` probe that names the winning rule and
its line for any control. Gate: `scripts/gate_1222.mjs` — **44 checks, both themes, GREEN on 1222,
RED (25) on 1221**, including ink-vs-composited-ground for every outline and chip.

## Build 1221 — job photos get a tile-sized twin; one preparation for every camera photo

Theo, 1 Oct 2026: *"an audit on picture taking within the app, how we could make it better as far
as storage"*, then picks **1** (thumbnails for grids) and **2** (one upload preparation), and **1b**
(store the twin, don't transform on the fly).

**The twin.** Every job photo (`project_photos`, `projects/<pid>/<ts>-<rand>.jpg`, 1600px) now has a
`…-t.jpg` sibling at **512px / q0.72** — the OC Colors `-t` convention from 633, applied to job
photos. `photoThumbPathOf(path)` is the one place the name is derived. **No schema change**: a twin
is found by name, and one that does not exist yet comes back from `createSignedUrls` as an error
entry, so it is simply absent.
- `photoDb.add` writes both (the twin best-effort); `photoDb.remove` deletes both.
- `attachSignedPhotoUrls` signs photo + twin in **one** request and keys by the path the API answered
  for (633's `signMany` lesson), setting `row._thumb` beside `row._src`.
- The three grids — job photos (`renderGallery`), the Photo Album (`cr-pae-script`) and Photo
  Activity (`cr-photos-script`) — paint `_thumb || _src || data`, keep the full photo in
  `data-full`, and an `onerror` falls back to it. Viewers, the editor and downloads still read `_src`.
- **Old photos fill themselves in:** `healPhotoThumbs()` runs when a job's photos are opened —
  at most 8 per opening, one at a time, `upsert:false`, silent on any failure. No button. Allowed
  because `photos_upload` / `photos_write` let any signed-in staff member write under `projects/`.

**Why stored, not transformed:** image transforms are enabled on this project (verified at 907),
but Pro bills **$5 per 1,000 origin images per month** after 100. A stored twin costs nothing
monthly; Pro includes 100 GB storage and the project uses ~12.3 GB.

**One preparation.** `photoPrepFile(file)` re-encodes any decodable image to JPEG at
`PHOTO_FULL` (1600px / q0.82) — a canvas re-encode carries **no EXIF, so no GPS**. Non-images and
images this browser cannot decode (HEIC on a desktop) pass through untouched, never blocked.
Applied to **punch-out photos** (which `CardinalSolUpload.prepare` only shrank over 3.1 MB, so most
went up raw with GPS) and **NACHI resource images**.

⚠ **Deliberately NOT routed through it:** work-order files (`cr-wo-script`), the Owner Console vault
(`owner-vault/`, up to 25 MB) and crew docs (`crew-docs` bucket). Those hold contracts, licences,
COIs and PDFs — shrinking a scan can cost the fine print.

Gate: `scripts/gate_1221.mjs` — real Chromium + a storage spy. **26 checks, GREEN on 1221, RED
(22) on 1220 without crashing.** It searches the output bytes for `Exif`/`GPS` against a control
file that really carries them.

## Build 1220 — Lead goes lemon, rep names and job numbers go soft white, the dashboard row stacks on a phone

Theo's three picks from rendered previews (1 Oct 2026): *"bright lemon"* for Lead, rep names
**soft white**, job number **matches the rep names**, pipeline card style **left as it is**,
layout **A** (stack on phones).

| What | Before | After | Where |
|---|---|---|---|
| Lead, every STAGE marker | mustard `#E8B10F` | **lemon `#FFE600`** | `.pipe-lead` (dark strip), `.pipe-lead` sphere shading (light — same six-stop shape, rebuilt from lemon), `STAGE_COLORS.Lead`, `ACX_STEPS` |
| Lead as TEXT on a light ground | `STAGE_INK.Lead` `#8A6608` (5.27:1) | **`#756A00` (5.50:1)** | `.dbstage` paints white on it, so it had to keep ≥ the old 5.27 |
| Rep names, dark | gold `--rbe-rep:#e8c23a` | **`#dce3ec`** (12.1:1) | `.pcrep`, `.ljrep`, `.cre-card .rp`, `.kplrow .rp`, `.pu-who` — all now `var(--rbe-rep,#dce3ec)` |
| Job numbers, dark | gold `--rbe-po2` / `--rbe-po3:#d8a94f` | **`#dce3ec`** | `.ljpo` (+ its pinned `#leadsView` literal, now the token), `.cre-card .po`, `.poPfx`, `.kplrow .po`, `.nb-po`, `.ljpsub .po` |
| `.opsrow` (Next 30 Days + Accounts Receivable) | `1fr 1fr` always | **`1fr`, `1fr 1fr` from 600px** | edited at source, mobile-first — not an override |

**Why lemon, measured:** mustard and Prospect's orange were **1.28:1** apart, so on a phone L and P
read as one stage. Lemon is 1.98:1 from the orange.

**Deliberately NOT changed:**
- **The receivables 31–60 day bucket and `AV_COLORS`** carry the same `#E8B10F` and are not Leads.
- **The "New leads" report line** is a series colour, not a stage marker, and lemon on a light chart would fail the 3:1 graphics floor.
- **Light theme's reds** for rep names (`#c8202e`) and job numbers (`#8f1620`), asserted unchanged.
- **`.ljpo{color:#B57EDC}`** in `cr-hd2-styles` (the lavender PO) loses in every place Theo looked and was left alone.
- **The section bar's sideways scroll at Large/Larger,** shown in the A preview, was **dropped**. Build 424 records that any overflow on `#crBanner` clips the Production and Tools dropdowns ("Nothing here may reintroduce an overflow value"), so "Tools" still wraps to a second row at Larger. That wrap is the designed behaviour.

⚠ **A dormant hazard, recorded:** `#stageBanner` paints `STAGE_COLORS[stg]` as a background under
**white** text (`.stagebanner{color:#fff}`). White on lemon is ~1.2:1, and it was already 1.96:1 on
mustard. It is `display:none` on the current client profile at 390 and 1440, both themes, so
nothing renders it today. **If that banner is ever brought back, it needs a dark ink for Lead.**

Gate: `scripts/gate_1220.mjs` — real Chromium, both themes, 390 at all three text sizes + 1194.
**22 checks, GREEN on 1220, RED on 1218 (11 failures, no crash).**

## Build 1218 — Accounts Receivable and the payment sheet go dark

**Where:** the `#cr-ar-view` token rule and a new `:root[data-theme="rb-light"] #cr-ar-view`
twin in `cr-ar-styles`; ten literal/role fixes in the same block; a `--crpay-*` pair on
`#cr-pay-modal` and 13 repointed rules.

**The AR dashboard was the THIRD paper-white surface**, found by sweeping all 32 sentinel
states rather than the eight the design read had covered: `#cr-ar-view` grounds at
`rgb(244,244,245)` with the app in dark mode. It is now `#0c0d0f` page / `#141619` card /
`#1b1f24` KPI tile — **1216's `--crji-*` values on purpose**, because this dashboard and the
profile's Invoices & Payments card are the same money language seen minutes apart.

The **offline payment sheet** goes with it. It is hardcoded porcelain, and since 1216 its two
footer buttons have been `.crji-btn` — dark. A white card carrying dark grey controls, reached
from both surfaces this build darkens.

- ⚠ **`--est-red` is a fill, a spine AND an ink**, so it is deliberately NOT re-valued. The ink
  role moved to a new `--crar-alert` (`#f08a90` dark / `#C8202E` light); the brand button and the
  overdue row's 3px `border-left` keep `#C8202E` in both themes. *A glowing 3px rule is not text.*
- **Five literals were recomputed, not carried** — `#166534` 2.54:1, `#C8202E` as ink 3.20:1,
  `#047857` 3.31:1, `#8a6420` 3.39:1, `#64748B` 3.81:1, all on the dark card against a 4.5 floor.
  Their replacements clear it on all three dark grounds.
- **The five status pills are untouched on purpose** — chips with their own light ground, already
  rendering on the dark client profile.
- **Light mode is byte-for-byte what shipped**, asserted twice: declaration-by-declaration in the
  patch, and by reading all 12 resolved values back out of a real light render.

**Instrument:** `gate_1218.mjs` (23 checks, dark + light) — both grounds by measured luminance,
the invoice card and KPI tile, all five recomputed inks read off the **resolved custom property**
(so the check does not depend on a fixture happening to be overdue), the brand red still
`#C8202E`, every ink in the view and on the open sheet scored against its composited ground, and
the 12 light values compared to what shipped. RED 11/23 on the 1217 artifact.
⚠ **It seeds its own invoiced job**, because the shared fixture carries none — the sentinel's `ar`
state says so itself, which means every sweep of this screen to date measured the **empty state**
and never an invoice row, its money columns, its pill or the overdue spine.

## Build 1217 — the estimate builder: dark chrome, paper document

**Where:** an `--estc-*` chrome layer scoped to `#cr-est-view`, plus 16 repointed
references across `cr-est-styles` and `cr-nvl-styles`.

Theo's pick (b) off two rendered options. The frame — view ground, body ground,
the jump-list rail, field labels, section heads and the three outline buttons —
joins the app. **The estimate itself stays paper**: client block, line items,
totals and notes are untouched and now lift off the dark ground.

- ⚠ **Measured, not swept.** The stylesheet counts 87 light values; the *render*
  breaks in **13 nodes from 3 inks** (`#475569` 2.57:1, `#C8202E` 3.43:1,
  `#2F7D4A` 3.85:1). After: **0 of 49**.
- ⚠ **One rule had to be split** — a single selector list painted `--est-dim` onto
  eight things, two on the chrome ground and six inside paper cards.
- ⚠ **`cr-nvl-styles` out-specifies `cr-est-styles`.** Three edits were silent
  no-ops until the winners were patched. **Run `selector_audit.py` on any selector
  in this module before touching it.**

**Instrument:** `gate_1217.mjs` (21 checks, both themes — every text node against
its **composited** ground with gradient stops included, the document blocks still
paper, the three inks asserted by **computed colour**, light byte-identical by
token). RED 12 on the 1216 artifact.

## Build 1216 — the Invoices card goes dark

**Where:** the `.crji-*` rules inside `cr-ar-styles`, plus a `--crji-*` token pair.

`Invoices & Payments` on the client profile was the only large light surface left
there — 1022×163 of white on a near-black screen. Dark values in the base rule, the
**original light values restored under `:root[data-theme="rb-light"]`**; 21 token
references, every one with a literal fallback.

- ⚠ **The two accents were recomputed, not carried.** On the dark tile the light
  green scored **3.02:1** and cardinal red **2.92:1**. The twins are `#34d399`
  (8.61:1) and `#f08a90` (6.89:1). White on red stays — a semantic ink on a
  coloured ground is right in both themes.
- ⚠ **The emboss inverts:** a light card's inner highlight is white, a dark card's
  must be darker than the tile. Both inset colours are tokens.

**Instrument:** `gate_1216.mjs` (22 checks, both themes, real render — dark ground,
every text node against its **composited** ground, and light asserted
**byte-identical** by computed value *and* by token). RED 12 on the 1215 artifact.

## Build 1215 — and the box loses its own mark too

**Where:** the `.logincard` markup, and the two rules that styled the mark.

Theo, on 1213: *"on pick 1 please remove logo."* The wordmark above **Team sign in** is gone, so
the card opens on the heading. It was an **inline base64 SVG, one tag 16,428 characters long** —
not a file, nothing fetched it. Card height **984px → 821px** at 1440; everything else on the card
is byte-identical and still centred.

- ⚠ **The card's engraved watermark (`wm-login.jpeg`) is NOT the logo and STAYS.** It is a gold
  cardinal-and-axe illustration painted as a background across the foot of the card. `gate_1215`
  section B2 asserts it is still there, so a later build cannot lose it quietly.
- ⚠ **Nothing in script read the removed mark** — the boot block writes `brandLogo` and
  `editorLogo`, which are different elements. Established, not assumed: 1182 is why.

**Instrument:** `gate_1215.mjs` (24 checks, both widths, signed out — the element absent rather
than hidden, **no child painting a picture by any route**, the heading first in the box, the daily
quote still rendering, the watermark still painted). RED 8 on the 1214 artifact.

## Build 1214 — Chart.js and Papa Parse load on first use

**Where:** the two eager CDN tags; `ensureChart()` beside `rptChart()`; `ensurePapa()` beside
`ensureXLSX()` in `cr-pricing-import`.

Both libraries (~205 KB and ~45 KB) were `<script src>` in the document and downloaded on every
launch, before sign-in. They now load the first time a chart is drawn or the import modal is opened.

- **The pattern is `ensureXLSX()`'s**, which the importer already had — one memoised promise, one
  injected tag. Not a new mechanism.
- ⚠ **`openImportModal()`'s bare "is it loaded" early return had to go** — with a lazy script it
  would have refused the importer on every use and blamed the user's connection.
- ⚠ **The canvas is re-queried inside the load callback**, never held across it.
- Offline: a report still renders its cards and numbers without the drawings; the importer says
  plainly that it could not load.

**Instrument:** `gate_1214.mjs` (20 checks) — it watches the **network**, not the source: signed out
at 1440 and 390 neither is requested; asking for a chart fetches Chart.js and constructs one; a
second chart reuses the single fetch.


## Build 1244 — ABC ordering, server half (`api/abc.js`)

| Piece | What |
|---|---|
| `sandbox:true` | any action runs against `partners-sb.abcsupply.com` with `ABC_SB_CLIENT_ID`/`ABC_SB_CLIENT_SECRET`; never falls back to the production pair |
| `ABC_ORDERS_LIVE` | unset by default; a production `placeOrder` is refused (403 `LIVE_ORDERS_OFF`) until it is `1` |
| `status` | now returns `sandbox` (pair configured) and `liveOrders` (switch on) |

No UI yet — the Order-from-ABC screen on the client profile is build 1245. Gate: `gate_1244.mjs`.


## Build 1245 — Order from ABC (client profile → Materials)

| Piece | Where | What |
|---|---|---|
| **Order from ABC** button | `#matAbcOrder`, Materials tab | admins + production only (`is_full_access()`); shown by `renderMatOrderState()` |
| The sheet | `cr-abco-styles` / `cr-abco-script`, `#cr-abco`, `window.CardinalABCOrder.open/close` | single-theme dark, display-shown, in `hideAllViews()` |
| Sources | Materials list · Estimate (`abc_item` lines) · ABC template | re-adding a source replaces its lines rather than duplicating them |
| Item matching | per line, searches ABC (sandbox in TEST) | kept on `checklist.materials[trade][i].abc` and in `abc_item_map` (`abc_item_map.sql`) |
| Delivery | Deliver to the job (`COM`) / Pickup at the branch (`CPU`) | no default — chosen per order |
| Send | review screen only; TEST → sandbox, LIVE once `ABC_ORDERS_LIVE=1` | saved to `checklist.abc_orders[]`; LIVE also sets materials ordered |

Account numbers: LIVE uses the Suppliers screen's Ship-To/Branch; TEST keeps its own
(`sbShipTo`/`sbBranch` in the same `cardinal.abc` store). Gate: `gate_1245.mjs`.

## Build 1246 — camera zoom (`cr-mcam-script`)

| Piece | What |
|---|---|
| `.mc-zoom` row | 1× / 2× / 3× (+0.5× if the lens offers it) over the viewfinder; pinch on the picture too |
| Lens path | track `getCapabilities().zoom` → `applyConstraints({advanced:[{zoom}]})`; up to 10× or the lens max |
| Digital path | preview `scale(z)` from centre; shot = centre crop at camera pixels, no upscaling; max 4× |
| Reset | every open starts at 1×; `CardinalMultiCam._state()` reports `zoom` and `lens` |

Gate: `gate_1246.mjs`.

## Build 1247 — Punch & Repairs tabs fit at 390px with two-digit counts
`.pu-tabs .pu-tab` phone padding 6 → 4px (text stays 13px, the type scale). Gate: `gate_950`.

## Build 1248 — the Punch List (1A) (`#punchView`, `cr-punch-script`)

| Piece | What |
|---|---|
| Kind tabs `#puTabs [data-putype]` | All · Tarps (`tarp`) · Repairs (`ticket`) · Callbacks (`callback`) · Punch-outs (`punch`), with counts |
| Groups | `plGroup()`: late · today · next · nodate · hold (+ closed). Order `plOrder()`: urgent, day, time, oldest |
| Rows `.pl-row[data-pu]` | one markup; `@container pulist (min-width:860px)` = table, else three lines |
| Queue `#puQueue` | unchanged (945): unassigned, oldest first, Assign › — narrows with the kind tab |
| Rail (≥901px) | kinds · Needs attention (`data-pufocus` late/nodate/hold/closed) · Crew · CRM |
| On hold | reads `hold_reason`/`hold_until` (3C's `punch_hold.sql`); status stays `open` |
| Closing | in the card only — the list's tick is gone; home strips keep theirs |

Gate: `gate_1248.mjs`.

## Build 1249 — On hold (`cr-pk-script`)

| Piece | What |
|---|---|
| Put on hold | card fold → sheet: reason (`materials/homeowner/weather/adjuster/other`), look-again day (6 working days, Sunday skipped, assignee load per day), note |
| Write | `hold_reason, hold_until, hold_note, hold_by, hold_at` + `scheduled_at = hold_until`, `scheduled_time = null`; status untouched |
| On the card | On hold block (reason, day, note, who) · Change · Take off hold (nulls all five) |
| On the list | 1248's On hold group / Back from hold flag |

SQL `punch_hold.sql` (applied). Gate: `gate_1249.mjs`.

## Build 1250 — Flag for follow-up (`cr-pk-script`, `cr-punch-script`)

| Piece | What |
|---|---|
| Raise | anyone · note required · `ping_note, ping_by, ping_at` (+ clears `ping_done_*`) · thread entry · buzz Curtis, Theo, assignee (not sender) |
| Card | red Needs follow-up block at the top · Handled requires an answer → `ping_done_note, ping_done_by, ping_done_at` + thread entry |
| List | `plPing()` → group `ping`, first, red, `!` before the client, the note as the line; closed items too; rail + subtitle count |

SQL `punch_ping.sql` (applied). Gate: `gate_1250.mjs`.

## Build 1252 — punch bosses (`punch_boss_guard.sql`, `window.isPunchBoss`)

| Who | Assign / reassign | Close / reopen | Everything else on a punch item |
|---|---|---|---|
| Theo, Joan, Curtis | ✅ | ✅ | ✅ |
| Everyone else (incl. Scottie) | ❌ (files unassigned) | ❌ — "Tell Curtis it's finished" | ✅ file, message, photos, steps, check in, flag, hold |

Enforced by the trigger (UPDATE and INSERT). Gate: `gate_1252.mjs`.

## Build 1253 — New Lead form trades (`#ldTrades`)
The intake writes `checklist.trades` plus flat `job_category` / `work_type` (the keys Job Details reads). Gate: `gate_1253.mjs`.

## Build 1254 — a person's day route (`cr-route`, `window.CardinalRoute`)
- **How to open it:** the Punch List's **Routes** row has a chip for each person with open work.
  Tap one to open `#cr-route`.
- **What it shows:**
  - a day strip (today plus the next 5 working days, no Sunday);
  - a Leaflet map (shop "C", numbered stops, past-due "!", dashed line);
  - "N past due, not on this route" (**Add to <day>** for Theo, Joan and Curtis only);
  - a timeline with "≈ N min · M mi" between stops;
  - **Directions in Google Maps**.
- **Free version:** minutes are straight-line × 1.3 at 30 mph, marked ≈.
- **Geocoder:** the punch map's resolver, shared as `window.CardinalPunchGeo`.
- **Navigation:** registered in `hideAllViews` and in `navRestore` (`'route'`).
- **Gate:** `gate_1254.mjs` (set `LEAFLET_JS` to check the pins).

## Build 1255 — scheduled punch buzzes (`api/punch-buzz.js`, `punch_buzz_log`)
- **Schedule:** hourly cron. Mon–Sat, Dayton time.
- **What goes out:**
  - **7am:** Theo's report, plus escalations (2+ days late → Curtis, 5+ → Theo; once per job per due
    date).
  - **3pm:** Curtis's "Plan <day>".
  - **6pm:** each person's list for the next working day, linked to `#route/<name>`.
- **Delivery:** push, or email when the recipient has no subscription.
- **At most once:** keys are claimed in `punch_buzz_log`.
- **App links:** `#punch` and `#route/<name>` open at load and on hashchange.
- **Gate:** `gate_1255.mjs`.

## Build 1256 — "Uncontacted" on Leads cards (`.ljunc`, `ljAskContacted`)
- Every Lead card shows "Uncontacted · N days".
- Call, Text or Email on a Lead then asks "Did you reach out?". **Mark contacted** sets the stage to
  Prospect through `setStage`.
- **Gate:** `gate_1256.mjs`.

## Build 1257 — in-app document viewer (`window.CardinalDocView`)
- `open({title,url})` draws a PDF with pdf.js, falling back to an iframe after 12 s.
  `open({title,html})` shows an HTML preview.
- **Bar:** Back, plus Share (installed app) or Download (browser), or Print for a preview.
- **Used by:** Company Documents' View (and Download in the installed app) and the Pre-Install Guide
  preview.
- **Gate:** `gate_1257.mjs` (set `PDFJS_DIR` to check the pages draw).

## Build 1258 — Add to calendar (`apptIcs`, `apptGoogleUrl`, `#apptCalSheet`)
- Each appointment row in the calendar's day sheet has **Add to calendar**. It offers an Apple
  Calendar `.ics` or a Google Calendar link.
- One-way.
- **Gate:** `gate_1258.mjs`.

## Build 1259 — alert links open the job
- `sw.js` resolves a push's link against the app's root.
- A `hashchange` restore opens `#p/<id>[/<tab>]` in an already-open app.
- **Gate:** `gate_1259.mjs`.

## Build 1260 — edit an appointment (`apptEditStart`, `apptSaveEdit`)
- **Edit** on each appointment row the person may change (creator or admin). The day-sheet form
  becomes Edit appointment, with a Date field.
- **Save changes** sends only the changed fields. A moved build day buzzes production. A moved
  appointment jumps to its new day.
- **Gate:** `gate_1260.mjs`.

## Build 1261 — punch scheduling is the bosses' (`punch_schedule_guard.sql`)
- Only Theo, Joan and Curtis set a punch item's date or time. That is the same three as assigning
  and closing (1252), enforced in `punch_close_guard()`.
- **Anyone else:**
  - "+ New" reads "Curtis schedules it";
  - checking out of unfinished work asks **"Tell Curtis it needs another day?"**. Yes leaves a
    `needday` message and buzzes Curtis and Theo. It never moves the date.
- **Holds** still move a job to its look-again day, whoever sets them.
- **Job Category / Work Type:**
  - leads entered before 1253 were backfilled (`backfill_lead_category_worktype.sql`, 26 leads);
  - Warranty is a Work Type in the Edit form and Job Details;
  - the Edit form keeps a legacy Retail/Insurance value (labelled) instead of saving null over it.
- **Gates:** `gate_1261.mjs`; `gate_visits940.mjs` (repaired).

## Build 1262 — Upload a signed contract (`cr-ctup-script`)
- Contracts → **Upload signed contract** (Roofing, Siding, Gutters, Windows, Other / handwritten).
  Photos or a PDF, the amount and the date signed.
- It saves as a signed `Contract — <Trade> — <client>` document, so Invoices & Payments and A/R open.
- **Gate:** `gate_1262.mjs`.

## Build 1263 — Leads & Jobs: Newest first (default) / Oldest first sorts (`LJ_SORTS`)
- **Gate:** `gate_1263.mjs`.

## Build 1264 — Community client page in Retail's order (`cr-cc-script`: `cc2Page`, `cc2Sub`; `cr-cc2-styles`)
- Name card → ring → Payment Information → stage band (‹ › ⋮) → Job Menu → Location → Job Details
  (category, work type, trades) → Homeowner & Site (Estimate due) → Assigned To → Partner Work Orders
  → Reviews.
- Partnership Organization (`#cr-cc-pp`) replaces Lead Source.
- The Thread and the Estimate are sub-views (`tab='thread'|'bid'`). The Communication tile opens the
  Thread.
- Not Awarded writes `lead.not_awarded_reason`.
- **Gate:** `gate_1264.mjs`.

## Build 1265 — New inspection report, guided (`cr-insg-script`, `#insgSheet`, `window.CardinalInspGuide`)
- Inspections → **+ New inspection report** (the only one now).
  - Screen 1: General inspection and/or Roof, Siding, Gutters, Fascia, Soffit, Windows, Doors.
  - Screen 2: one checklist of only those sections, all dropdowns.
- The roof answers are the Roofing Inspection Checklist's keys, plus `stories`, `residential`,
  `intake_types`, `life_by` and `life_left`. Ratings go to `general.*`, extras to `insp.*`.
- Life expectancy: the rule (`CardinalInspGuide.life`) or AI.
- Then `createReportFrom()` with the roof or exterior template. **Skip checklist** goes straight there.
- Light sheet, by Theo's call.
- **Gate:** `gate_1265.mjs`.

## Build 1266 — Guided report, step 2: photos + the assistant (`cr-insg-script` screen 3, `api/inspect-assist.js`)
- After the checklist: the job's photos with check boxes (up to 16, inspection set pre-checked) and
  a chat with Claude (`claude-opus-5-5`).
- **Write report** fills the normal template through `createReportFrom(tpl, label, roofy,
  {title, fill})`: photos in sections 3–8 with captions and tags, section narratives, the overall
  condition, numbered recommendations, and the AI life estimate when asked.
- **Start without AI** makes the plain report.
- Photos are sent as signed storage URLs. Only this project's storage is accepted.
- **Gates:** `gate_1266.mjs`, `gate_1266_api.mjs`.

## Build 1267 — Change the report by asking (`#assistantPanel` modes, `sendAssistEdit`, `api/inspect-assist` mode `edit`)
- The editor's Assistant panel has two modes: **Change the report** and **Add a note** (the old
  intake, unchanged).
- Change the report rewrites only the parts asked about: summary, section write-ups,
  recommendations and captions. It saves, and offers **Undo**.
- AI-written reports open in Change the report, and the guided flow opens the panel on its draft.
- Edit by hand: tap any line, as always.
- **Gates:** `gate_1267.mjs`, `gate_1266_api.mjs` §7.

## Build 1268 — Printing on iPhone/iPad (`window.CardinalPrint`, `cr-dl-script`)
- The estimate preview, report editor and document viewer print through `CardinalPrint`.
- On Apple touch devices it prints the page itself, with a shadow-root copy of the document in
  `#crPrintHost`. Elsewhere it uses the iframe print, as before.
- **Gate:** `gate_1268.mjs`.

## Build 1269 — Estimate thumb bar in the installed app, plus Email (`.cr-est-phonebar`, `bar-email`)
- In standalone the bar sits above `#pwaNav`.
- **Email** = Publish, then the document's own Email to client.
- **Gate:** `gate_1269.mjs`, which runs the app as installed.

## Build 1270 — Emailed documents carry their pictures (`inlineDocImages`, email path only)
- Email to client sends the document with every picture inside it as a `data:` URI (scaled, with a
  budget), because iOS Mail's attachment preview loads nothing from the internet.
- Every editing banner is stripped from what is saved and sent.
- **Gate:** `gate_1270.mjs`.

## Build 1271 — Upload an estimate (`pUploadEstimateBtn`, the 1262 sheet with a kind)
- Estimates → **Upload estimate**: trade, amount, date, photos or a PDF of an estimate made elsewhere.
- Saved as `Estimate — <Trade> — <client>` with `total`, never `signed_at`; it files under Estimates and
  prices the job (jobFinance's document leg) until a contract is signed.
- One sheet for both uploads: `CardinalContractUpload.open('estimate' | 'contract')`.
- **Gate:** `gate_1271.mjs`.

## Build 1272 — iPhone print keeps the Letter layout (print host only)
- 1268's print host lays the document out at 7.2in in print, not at the phone's width.
- **Gate:** `gate_1272.mjs`.

## Build 1273 — Email to client: edit To, Subject and Message (`#crEmailSheet`, senddoc `subject`/`message`)
- The sheet is prefilled with what the email always said; the server still adds the signature,
  address and view-online link below the rep's message. reply_to stays the sender.
- Email right after Publish now knows the client (the handler reloads the document list first).
- **Gates:** `gate_1273.mjs`, `gate_1273_api.mjs`.

## Build 1274 — estimate price table stacks on a phone screen (`ITEMS_PHONE` in api/share.js + the template)
- Under 560px: description full width, then qty · unit × price, amount on the right. Old sent estimates too.
- **Gate:** `gate_1274.mjs`.

## Build 1275 — Publish checks the estimate's lines (`estLineProblems`)
- A priced line with no name (prints "Item"), a line with no price, or an empty line → Fix it / Publish anyway.
- **Gate:** `gate_1275.mjs`.

## Build 1276 — retail estimates print Description + Price (`packageView` in buildDocHtml)
- Insurance and Community keep Qty / Unit / Unit Price. A job with no type recorded counts as retail.
- **Gate:** `gate_1276.mjs`.

## Build 1277 — OC Preferred Contractor lockup on estimates (`/oc-preferred-contractor.png`, `OC_PREFERRED_SRC`)
- Under the Cardinal logo on the published estimate, Good/Better/Best, and the editor's roofing template.
- From Theo's printed roofing contract; no OC approval needed (only the Pink Panther needs it).
- **Gate:** `gate_1277.mjs`.

## Build 1278 — estimates look the same on a phone as on paper
- Published estimates, GBB, share links (old ones too, via `api/share.js`) and the in-app viewer (`fitEstimateFrame()`) all show the Letter page scaled to fit. No phone restack.
- Text autosizing off (`text-size-adjust:100%`), so no single paragraph inflates.
- **Gate:** `gate_1278.mjs`. Reverses the 1027/1274 phone reflow on Theo's ruling.

## Build 1279 — Pay by bank (no fee) or Pay by card (+3%)
- Share-link pay bar has two buttons. `api/pay.js?m=card` adds a separate "Card processing fee (3%)" line. Bank, or a bare link, carries no fee.
- The ledger (`collections`) records only what was owed. The fee is noted on the row.
- Debit cards are charged too (Theo's decision, made with the network-rule caveat in front of him).
- Pay and sign bars stay full size on the 900px Letter estimate page on phones (`LETTER_UI`).
- **Gate:** `gate_1279.mjs`.

## Build 1280 — slim pay strip and Pay by check
- Share-link pay bar is a slim strip (label, amount, Pay).
- **Pay** opens `#crPaySheet`: bank (no fee), card (+3%), check (no fee).
- The check option gives payee, mailing address and memo line. It writes nothing; record checks in Money In.
- **Gate:** `gate_1280.mjs`.

## Build 1281 — Approvals card themed for dark home
- `#approvalsCard` heading, rows, name and detail all use `--rbe-*` tokens in dark retail.
- Light mode and Claims/Community are unchanged.
- **Gate:** `gate_1281.mjs`.

## Build 1282 — no watermark on Next 30 Days
- The cardinal-on-a-hammer watermark (1183) has been removed at Theo's request, and `cardinal-prod.png` deleted.
- **Gate:** `gate_1183` now asserts it stays gone.

## Build 1283: the drawer style on the home screen (option B)
- Dark retail home uses one sans typeface (no Georgia, no monospace).
- Cards are flat `#0F1521` with a red left edge, no gloss and no glint.
- Headings are white.
- Light mode is unchanged.
- **Gate:** `gate_1283.mjs`.

## Builds 1284–1285 — drawer style for the top bar, Team Calendar arrows and the Activity panel
- **Dark retail:** header on the flat `#0A0E16` well with a flat red +, flat search, flat month arrows, and the Activity panel as a flat card with a red edge.
- **Light mode:** untouched.
- **Gates:** `gate_1284.mjs`, `gate_1285.mjs`.

## Build 1286 — client page in the drawer's style
- **Dark retail client profile:** one sans font, and flat `#0F1521` panels for the client card, the money card, the Job Menu tiles and the section cards.
- **Kept their colour:** the stage band, the stage spine, the money ring, and History's red top.
- **Gate:** `gate_1286.mjs`.

## Build 1287: one typeface across the app (dark retail)
- Dark retail uses `'Segoe UI',Arial,sans-serif` everywhere, set once.
- The drawer and SVG text are excluded.
- Light mode is unchanged.
- **Gate:** `gate_1287.mjs`.

## Builds 1309–1311: Community clean-up
- More tools holds only **Activity**. Properties and Work Orders (dead ends), and Calendar and All Partners (repeats), are gone.
- **Estimates** is the All estimates table alone, open by default. The waitlist is reached through the filter facet.
- **Clients** keeps By partner; By stage is gone.
- Client-list search, CSV and Select are ≥44px (1310).
- **Gates:** `gate_1309`, `gate_1311`, `gate_944`; `gate_975` and `gate_977` are ported.

## Build 1308: Prospect badge orange
`LJ_SOLID.Prospect` `#ff7a00` with dark ink `#15171b` (6.87:1). **Gate:** `gate_1308.mjs`.

## Build 1307: Prospect stripe orange
`LJ_SPINE.Prospect` = `#ff7a00` (was `#ffd84d`, read as Lead's yellow). **Gate:** `gate_1307.mjs`.

## Build 1306: pipeline wraps with the rail open
`body.cr-lnav-on .piperow` wraps the seven cards onto two rows. **Gate:** `gate_1114.mjs`.

## Build 1305: Buttons A on Claims, Pricing, Coach
Main action `var(--cr-act,#c8202e)`, others outline `var(--cr-btnline,…)`. `--cr-red` stays the text red. **Gate:** `gate_1305.mjs`.

## Build 1304: Community home — Next 30 Days and Partner A/R
`.cc-ops` holds `.cc-cal30` (appointments on Community jobs, 30-day grid → Schedule Board) and `.cc-ar` (owed on Invoiced Community jobs by paying partner, Habitat first, over-30 count → door onto Invoiced; hidden for Production). Owed = `jobFinance().balance` when it has a value, else the bid. **Gate:** `gate_1304.mjs`.

## Build 1303: the Community home pipeline and the Tarp Only tile
The Community home (`cr-ch2`, pane `home`) opens on Retail's pipeline: `window.PIPE_BUCKETS` read live, with `CC_PIPE_WORDS` overriding Prospect → "Estimate Submitted" (was "Bid Submitted" until 1312) and OnHold → "Waiting" (sphere "W"). Each `.pipebtn[data-ccpipe]` is a 975 door (`doors['pipe:KEY']`) onto All estimates; Approved includes Scheduled. Below it, `.cc-tarponly` counts jobs with Work Type "Tarp Only" (`wtOf()`, either field) and opens Clients via the `wtype` facet in `CH_GROUPS`. On a phone it is a 4 + 3 grid, and 7 across from 700px. Production sees no dollars. **Gate:** `gate_1303.mjs`.

## Build 1302: Tarp Only work type
"Tarp Only" is a Work Type in all five Work Type lists. It is not a stage. **Gate:** `gate_1302.mjs`.

## Build 1301: one Community stage map
`window.CC_STAGE_LABEL` is the single source for Community stage names (Estimate Requested … Not Awarded). `CD_STAGE_LABEL.community` is it; `COM_LABEL` and both Community `LABEL`s read it first (fallback copies held equal by `gate_1301`). No wording change.

## Build 1300: route-page ticks say when they are waiting for signal
Truck ticks and Add to <day> on `#cr-route` already queue offline (1049's outbox via `CardinalPunch.update`); a queued write now shows "No signal — saved on this phone. It will sync by itself." Gate: `gate_1300`.

## Build 1299: job links open the job; every gate run
- **Deep links work cold again.** `#p/<id>` and `#p/<id>/<tab>` (punch-out texts, client links, alert links) land on that client and tab when the app was closed; since 1165 they opened Home. The fragment is stashed at parse time as `__restoreBootHash`.
- **Switch portal** on the desktop rail has its yellow (dark) / amber (light) back — the rules now key `data-k="switchportal"`.
- **No native dialogs left:** the CompanyCam link error uses `crTell`; "Place a LIVE order with ABC Supply?" uses `crAsk`; three private `confirm()` fallbacks now decline.
- **Form sheets in dark:** an outline `.chipbtn` on the white `.projform` keeps paper ink (14.16:1).
- **Production and Dispatch** are excluded from the 1287/1290 one-typeface rule (their own lettering, e.g. the mono crew tags).
- **Gates:** `gate_1299`; ~45 older gates and 6 harnesses repaired to the builds that superseded them (see the build log); `gate_1175` retired; the harness debt register is empty.

## Build 1298: receipts

The punch-out card has **Add receipt** (camera, no dollars). Receipts are job files ("Receipt …") tagged Needs amount / Priced in Files. Payments lists receipts that need an amount at the top, and Add amount makes an Additional job expense linked to the file (`payments[].receipt`). Expense rows show their Receipt or offer **Attach receipt**. No SQL. Also fixed: the shared `.tskrow` ink, 1.4:1 → 13.6:1 in dark. Gate: `gate_1298`.

## Build 1297: load-the-truck list

Each punch-out card has a "Bring" list (add / tick / remove), and a person's day page shows one "Load the truck" list for the day, grouped by stop. SQL: `punch_truck.sql` (applied). Gate: `gate_1297`.

## Build 1296: callback cause + original crew

A Callback card records why (Workmanship / Material / Storm / Homeowner / Other) and the original crew, auto-filled from the job's crew work order. Crews → a crew → Jobs lists its callbacks for 12 months, with the cause. SQL: `punch_callback_cause.sql` (applied). Gate: `gate_1296`.

## Build 1295: rain flag on punch-outs

A blue "Rain 80%" / "Storm" / "Snow" chip appears on Punch List rows and on the card's dispatch line when the booked day has a wet forecast (the app's 14-day Open-Meteo forecast). Curtis's 3pm Plan buzz names the wet jobs. The rule is `CardinalWx.flag`, with a server copy `wxFlag` in `api/punch-buzz.js`. Gate: `gate_1295`.

## Build 1294: time on job

The punch-out card lists every visit (day, who, in–out, length) and a total. Punch List rows show the total, or the time so far while someone is on site. It comes from the existing check-in/out and needs no SQL. Helper: `window.CardinalPunchTime`. Gate: `gate_1294`.

## Build 1293: Communication fits on a small phone

At 360px with Larger text, the Job Menu tile is tighter, so "Communication" stays one word. The Line Items buttons are back on the shared 12px corner. Gate: `gate_1224`.

## Build 1292: Buttons A, phase 1

Each screen has one solid-red main action. Other actions are outlines, and Delete is red words. Covered so far: `.chipbtn`, the estimate add row and phone bar, and Accounts Receivable. Gate: `gate_1292`.

## Build 1291: flat billing tiles

The Billed / Collected / Balance tiles have a thin outline instead of an inset shadow, in both themes. Gate: `gate_1291`.

## Build 1290: light mode in the drawer's style

Light retail matches the dark clean-up:
- one sans font
- a flat white header
- flat white cards with a hairline and the 3px red edge (home, client page, Leads, Punch, AR, Crews)

Light retail no longer has gradients, drop shadows, Georgia or monospace. Insurance, Community, the drawer and the presentation screens are untouched. Gate: `gate_1290.mjs`.

## Builds 1288–1289: Leads/Punch/AR/Crews cards flat; presentation screens keep their type
- **Dark retail:** the Leads and Punch cards are flat, and AR and Crews have no shadows.
- **Unchanged:** Production and Dispatch.
- **Why, Colors, Showcase and Appointment** are excluded from the 1287 typeface.
- **Gates:** `gate_1288.mjs`; `gate_1287` D.

## Build 1312: Community says "estimate", never "bid"
Theo: *"I believe that's why I've been confused since the first day I set up community page. Let's keep it estimate and no bid."* Every visible "bid" in `cr-ch2`, `cr-cc`, `cr-nbid` and `cr-cpartners` now says estimate — the pipeline's P (`CC_PIPE_WORDS.Prospect` → "Estimate Submitted", matching `CC_STAGE_LABEL`), the job page (Open estimate, Build the estimate, Mark this estimate SUBMITTED/AWARDED, Estimate awarded / not awarded), the New Estimate form's subline and errors, the partner editor, the morning chip and front-door line ("estimates past due"), the left-rail subline and the CRM picker. **Internal keys stay "bid" on purpose** — `data-pane="bids"`, `data-act="newbid"`, `checklist.bid`, `bidAmt`, `source:'community-bid'`, the morning counter `c.bids` — rows and other modules read them. Retail's Sales Floor copy about a *competitor's* bid is a different thing and is untouched. **Gate:** `gate_1312.mjs` (lexer over the four blocks + the rendered home, Estimates pane and a job page).

## Build 1313: an invoice can be paid
`buildEstimate()` gives an INVOICE heading its own header (Bill To · Invoice Date · Due: upon receipt · Property Address · Client Contact · Prepared By) and strips the cover photo, the concealed-conditions note, the Notes placeholder, the acceptance paragraph and `SIGN_FOOTER`. Page title reads "— Invoice". `api/share.js` never treats an `^invoice` title as signable, so even an invoice carrying the old signature line gets the pay bar. The editor's `#textSignBtn` reads **Text pay link** on an invoice and its message says "view and pay". **Gate:** `gate_1313.mjs` (template contents, real `share.js` handler, old-style invoice; control 1312 RED 12/14).

## Build 1314: one balance everywhere
- **Server parity:** `owedOn()` (byte-identical in `api/pay.js` and `api/share.js`) and `api/remind.js` total an invoiced job the way `jobFinance()` does — signed contract docs **or** the `contracts` table (whichever is more), **plus** `checklist.manual_value`; the invoice's stored `total` only when neither exists.
- **ACH double-pay guard:** `api/pay.js` searches Stripe for a `processing` PaymentIntent on the job before creating a Checkout session → 409 "already on its way"; fails closed (503) if Stripe cannot be asked.
- **One money-in door:** the worksheet's Amount Collected input is gone (a Paid · Balance due line + **Record payment** button, `data-wsrecord`); the Payment Information "From signed contracts" row (`data-paycontracts`) routes to `payGoLogCollection()`. `openContractPaid()` stays defined, unreached.
- `moneyDb.collections()` selects `collected_at,created_at` (Invoices & AR "Paid this month" had always read $0); a failed load keeps the last good figures and says so (`res[5] === null`).
- `saveCurrent()` never writes `total` from `#estTotal` on an invoice (it is BALANCE DUE there).
- Invoice heading `<span>INVOICE</span>` (Theo: "just invoice").
- **Gate:** `gate_1314.mjs` (real share/pay handlers with a stand-in Stripe; control 1313 RED 11/13).

## Build 1315: every send counts as sent
`CardinalAR.markInvoiceSent(pid)` (cr-ar-script) writes `status:'sent'` + `sent_at` on the job's latest invoice and moves the job to Invoiced **only from a stage before it** (never from Invoiced, Closed or Lost). Called by Company SMS (on success), the job card's My phone and Email, the A/R list's Text and Email (`linkFor(pid, true)`), and the editor's Text pay link. Copy link is not a send. The editor's Email to client and Mark sent use the same forward-only rule. `createInvoiceFor` is single-flight (`__invBusy`), refuses a paid-in-full job, and asks before a second invoice; a failed pay-link mint now says so. The offline payment form's button resets on every open. **Gate:** `gate_1315.mjs` (real taps in the rig; control 1314 RED 6/7).

## Build 1316: one A/R list
The rules live in `cr-ar-script` and the other two A/R screens read them (`CardinalAR.list / owed / age / ready / bucketOf / bucketLabels`):
- **Who owes:** stage Invoiced or Closed, or the invoice's `status==='sent'`, with a balance > 0. Lost never.
- **How much:** `owed(pr)` = `jobFinance`, except a Community job priced only by its bid owes bid − `collPaid` (jobFinance's value is 0 there and its paid clamps to 0).
- **How old:** invoice `sent_at` → `checklist.t_Invoiced` → `checklist.stage_since` → invoice `created_at`. Never `updated_at`, never `pr.stage_since` (not a column).
- **Buckets:** 0–14 / 15–30 / 31+ everywhere; rendered oldest first.
- **Ready to invoice:** Completed retail/insurance job, contract or manual value, balance > 0, no invoice sent — its own group at the top with Create invoice; not in Total outstanding.
- The home `#arWrap` card reads `CardinalAR.list()` filtered to the current board; Community's Partner A/R (`.cc-arbig`) reads it filtered to the hub's jobs. KPI: "Overdue · 31+ days", "N jobs owe".
- **Gate:** `gate_1316.mjs` (8 seeded jobs, exact dollars on all three screens; control 1315 RED 6/8).

## Build 1317: Scottie stays in Production (field user, app half)
`FIELD_EMAILS = ['scottie@…']` + `isFieldUser()` beside `PRODUCTION_EMAILS`; `body.cr-field` toggled at sign-in beside `cr-prod`. Curtis is production but **not** field — unchanged.
- **Every way home → Production:** `showHome()`, `showLanding()`, `goToLanding()` (no Front Door on top); `navRestore()` keeps only production / dispatch / punchcard / route / punch; the hub's own popstate listener no longer shuts the hub behind that redirect; the old hash router sends a field user to Production.
- **No client profiles:** `openProject()` refuses with "The job's address, phone and directions are on its punch card." (profiles carry Balance Due and every money tab).
- **Off:** Front Door `open()`/`go()`, Ctrl-K palette, the desktop rail (`on()`), the hub's Crews tile (crew pay/rates), and on screen `#crBanner`, `#cbCrm`, `#cbSearch`, `#headSearch`, `#newWrap`, `#brandTitle` taps, the menu's section headers.
- **Menu:** Production Board, Crew Dispatch, Punch List, Notifications, Text size, Sign out — one flat list (the drawer accordion is skipped for a field user, or the rows would sit folded under headers he cannot see).
- ⚠ **App half only.** The database still treats Scottie as `is_full_access()`; part 2 is a field role in RLS, SQL first.
- **Gate:** `gate_1317.mjs` (signs in as Scottie and as Curtis; control 1316 RED 6/7).

## Build 1318: the job's invoice card, compact (Theo's pick "2")
`CardinalAR.jobBlock()` now draws `.crji-card.v2`: title + status pill, the **Balance due** figure, one line of detail, a paid bar (`.crji-bar`, on `--crji-tile`) reading "$X paid of $Y", and **one** red action. The three Billed / Collected / Balance tiles (`.crji-nums`) are gone.
- **The one red button follows the job:** no invoice → Create invoice · draft → Send (opens a hidden row: Company text / My phone / Email) · sent → Record payment · paid → Open invoice only. Everything else is outline.
- **Balance due in the money strip is a tap** (`data-crji-jump`) that scrolls to the card. The card stays after the Job Menu — Theo's 1225 order.
- **Record payment** (was "Record offline payment"): amount starts at the balance; type defaults to **Final** once the job is Invoiced/Closed or the invoice was sent, else Deposit; methods Check / Cash / Bank / Card; date is the local day, not UTC.
- Buttons are 44px; `--crji-btnline` (dark `#3a3d46`, light `#c9cdd3`) outlines them.
- **Gate:** `gate_1318.mjs` (5 checks, control 1317 RED 0/5). gate_1216, gate_1291 and harness_inv1108 ported to read the v2 card (the paid-bar track carries the old tile ground rule; a sent invoice now defaults to Final).

## Build 1319: the Invoices list, rows with the action showing (Theo's pick "1")
`#cr-ar-view` (`cr-ar-script`): the three KPI tiles are one line — **"$X owed"** and under it **"$Y overdue · $Z paid this month"** (same ids: `crarKpiOut`, `crarKpiOver`, `crarKpiMonth`; zero reads `$0`, not `--`).
- **Each row:** name, status pill (only once there is an invoice), an age pill, one line of what happened ("Paid $5,000 of $20,000 · Sent Sep 2"), the balance on the right.
- **One action + ⋯:** Create invoice (nothing billed) · Send (invoice not out) · Remind (out, 31+ days) — red; Record payment (out, not overdue) — outline. `⋯` (`data-armore`, `aria-expanded`) opens the rest (`data-armenu`): Copy link, Text link, Email, Record payment, Open job, and the reminder history + mute (`data-remfor`). Ready rows carry no reminder strip.
- Every `data-ar*` hook is unchanged; only the layout moved. The rows' old Billed / Collected / Balance columns and the 560/640px grid media rules were deleted, not overridden.
- **Gate:** `gate_1319.mjs` (8 checks, control 1318 RED 0/8, no crash). gate_1218's ink sweep now scores any element with its own text (icon buttons were never scored) and opens each ⋯ first.

## Build 1320: the invoice says one balance, always the live one
The invoice's SUMMARY (**Total · Paid · Balance due**, ids `invTotal` / `invPaid` / `estTotal`, plus `invAsOf`) is the one balance, and it is written from the ledger every time it is shown.
- **Client's page** (`api/share.js` `liveInvoiceSummary()`): rewritten from `owedOn()` — the figure the pay bar charges — with "as of <today>" (Dayton). Paid in full reads "$0.00 · Paid in full". A failed ledger read keeps the stored figures and shows the existing "could not be verified" notice. Older invoices are matched by their old labels (Contract Price / Payments Received).
- **Editor** (`invLiveSummary()`, called from `wireInvoiceLive`): the same cells from `jobFinance()`, so print and save carry today's numbers. The live card is status only (pill, or PAID IN FULL + date) — no second amount.
- `owedOn()` returns `totalCents` and `paidCents` too; still byte-identical in `api/pay.js` and `api/share.js` (gate_1199).
- **Gate:** `gate_1320.mjs` (8 checks, runs the real share.js; control 1319 RED 7/8). harness_inv1109 ported.

## Build 1321: Scottie's lock, both halves
`field_role.sql` is **applied** (12 Oct 2026, Theo: "run it"): `is_field()` = Scottie; `is_full_access()` = Theo, Joan, Curtis; projects readable/updatable by a field user; crews / crew_notes / crew_work_orders read-only for him; estimates, inspection_reports and document_versions no longer open to him through "you can see the job". The app's mirror `window.is_full_access` now matches (Scottie removed). Verified as Scottie in the database: 86 jobs, 14 punch items, 12 crews, 4 work orders, 340 photos; 0 estimates, documents, collections, contracts, commissions, crew rates. Curtis unchanged.
- ⚠ On `projects`, DROP/CREATE POLICY hung past 60s three times with no visible blocker; **ALTER POLICY went through at once.** Use ALTER POLICY for the next change to that table.
- Gate: `gate_1321.mjs` (control 1320 RED).

## Build 1322: Owner Review (silent, admin-only)
Theo's pick 1A, "1 silent". `#cr-orv-view` / `cr-orv-script` / `cr-orv-styles`, `window.CardinalOwnerReview` (`open(id)`, `flag(pr)`, `close`, `reload`), view key `ownerreview`. (Not the Owner Console — that is `#cr-owner` / `CardinalOwner`.)
- **Silent by construction:** rows live in `public.owner_reviews` (`owner_review.sql`, applied), `is_cardinal_admin()` for read **and** write. Verified in the database: a sales rep's session reads 0 rows. Nothing is written to the job, its thread, notes or notifications. The drawer row (`data-nav="ownerreview"`, `hideOpt` for non-admins) and the client-page tile (`isAdminUser()`) are drawn for admins only.
- **List** (open first, resolved folded) → **detail**: the money trail (first estimate and later ones, estimate discounts, document total changes from `document_versions`, signed documents, insurance RCV / deductible / waived, the job's estimate amount, manual extras, stage, job value, paid, balance; a ≥$1,000 drop from first estimate to job value is red), owner-only **notes**, Mark resolved / Reopen, Open the job.
- **A job not in the app** (still in AccuLynx) can be added by name, rep and reason.
- What's New entry is deliberately generic ("Behind the scenes") — the changelog is shown to the whole team.
- No body observer, no scroll-lock writer. Registered in `hideAllViews`, `navRestore`, `SHARED_HEAD`.
- ⚠ `owner_reviews.project_id` has **no foreign key**: any DDL that locks `public.projects` hangs through the tooling (see field_role.sql); the table was created one statement at a time.
- Gate: `gate_1322.mjs` (6 checks incl. a sales rep seeing nothing; control 1321 RED 5/6).

## Build 1323: Change order, signed on the phone
Theo's pick 2B (photo required). `cr-co-script` / `cr-co-styles`, `window.CardinalChangeOrder` (`open(pr)`, `close`), a bottom sheet `#cr-co-sheet` opened by the Job Menu tile **Change order** (`data-jm="changeorder"`, count = change orders on the job). Every role that can open the job sees it.
- **Order of the sheet:** photo of what was found (**required**: Homeowner signs stays off without it) · lines and prices, total adds itself · who pays (Homeowner / Insurance supplement, the latter worded "subject to the carrier's approval; any part not approved is the homeowner's") · Homeowner signs.
- **Signature** borrows the app's one pad through `window.openSigner({id}, cb)` (the 722/1150 armed-id path). The pad is lifted to z-index 13000 while the sheet is up; the callback refuses if the armed id moved on.
- **Saved as** an `inspection_reports` document titled `Change Order — <client>` (standalone HTML: logo, lines, total, paid by, the photo at 900px, the signature, who wrote it), then `total` + `signed_at`. The 1600px photo also goes to the job's photos (section "Change order"). `auditLog('money', …)`.
- **It adds to the job value everywhere the value is computed:** `jobFinance()` in the app, `owedOn()` in `api/pay.js` and `api/share.js` (still byte-identical, gate_1199), and `api/remind.js`. Rule, all four: title `^change order`, `signed_at` set, `total > 0`. An unsigned change order adds nothing. The inspections count no longer counts it.
- No body observer, no scroll-lock writer (the sheet does not lock the page).
- Gate: `gate_1323.mjs` (7 checks; arg = repo root; control 1322 RED 7/7).

## Build 1324: the deductible box on every insurance contract
Theo's pick 3A. Main block, beside `priceOkToSend()`: `insPartOkToSend()`, `ipBoxHtml()`, `ipRecalc()`, `ipNum()`.
- **The box** (`[data-cr-inspart]`, inline styles so it prints): INSURANCE & YOUR PART: insurance approved (carrier, RCV), **your deductible, payable to Cardinal**, upgrades you chose (what + amount, typed), **your total out of pocket** (deductible + upgrades, worked out), and "Cardinal does not pay, waive or rebate any part of your deductible. Homeowner initials ____". It sits above the first signature row (`[data-sig]`'s table, else `.sign`). Figures come from the job's `insurance_claims` row.
- **Required before it leaves the app.** Share link, Text to sign, Email to client and Sign in person each call the guard. Only a **contract** (`isContractTitle`) on an **insurance** job (`projClaimType`) is checked. First tap with no box: the box is added, saved, and the send stops once so the rep checks it. No deductible: refused, box scrolled into view. Claim marked **deductible WAIVED**: refused; the box would otherwise print a false sentence.
- ⚠ **A typed blank keeps its `.ph` class in this editor** (nothing strips it on input), so `ipNum()` reads the TEXT (`[...]` = blank) and `ipRecalc()` promotes a filled `.ph` to `.fill`. Reading the class would refuse a deductible the rep had typed, forever.
- Out of pocket is recalculated on every `saveCurrent()`, not only at send.
- Not covered: a share link minted before 1324 still opens. The client's own signing page (`api/share.js`) is unchanged.
- Gate: `gate_1324.mjs` (6 checks; control 1323 RED 5/6, every sub-check flips).

## Build 1325: Owner Review's automatic flags
Theo's pick 4 ("all on", each switchable). In `cr-orv-script`: `ORV_RULES`, `orvRunRules()`, `orvLoadRules()`, `orvToggleRule()`; `CardinalOwnerReview.runRules()`.
| rule key | fires when |
|---|---|
| `price_drop` | job value (`jobFinance`) is $1,000+ under the job's first estimate with a total |
| `below_ins` | insurance job: signed contracts total more than $250 under the claim's approved RCV |
| `ded_uncollected` | insurance job, Completed/Invoiced/Closed, deductible > 0: the claim is marked WAIVED, or money is still owed and no `insurance_payments` row of kind `deductible` covers it |
| `extra_no_co` | a punch item's title/detail/comments say extra, added, build-out, extend or additional, and the job has no signed change order |
| `done_unpaid` | Completed/Invoiced/Closed for 14+ days (`checklist.stage_since`) with $0 paid |
| `invoiced_no_price` | Invoiced or Closed with a job value of $0 |
- **Each rule flags a job once.** A row is `source:'auto'` with its `rule` key, and the unique index `(project_id, rule)` plus a pre-check mean a dismissed or resolved automatic flag never comes back. Automatic flags have a **Dismiss — not a problem** button.
- **Switches** live in the list ("Automatic flags", six 44px On/Off buttons) and are stored in **`owner_review_rules`** (`owner_review_rules.sql`, applied 12 Oct; admin-only, read and write). A missing row means ON. ⚠ Deliberately NOT `app_settings`: that table is readable by every signed-in user, so a rule key there would tell a rep the rules exist.
- **When:** each time Owner Review opens (at most once a minute), and once, quietly, ~20s after an admin signs in (a timer, not an observer; up to 20 tries for the jobs to load). For anyone who is not an admin it returns at once, writing and reading nothing (gate E).
- Measured on production before shipping: about 5 Invoiced/Closed jobs with no contract (fewer once estimates count), about 2 done-and-unpaid, and 1 punch item mentioning extra work. Not a flood.
- What's New entry is generic ("Behind the scenes").
- Gate: `gate_1325.mjs` (6 checks; control 1324 RED 6/6, no crash). `gate_1322` B now counts only the MANUAL insert, because opening the review also runs the rules and its seed is a real $1,400 drop.

## Build 1326: lead addresses find Dayton; the @name chips are readable
From two screenshots Theo sent, 12 Oct.
- **New lead, Street.** "1632 e 5th" offered only Fayetteville, Arkansas. Photon (OpenStreetMap) has **no record** of that Dayton address. That was measured: with or without a Dayton location bias it returns only the Arkansas one. So `ldStreet` now uses the app's Google Places path (`data-cr-gmap="address"`), and its `.ldbox` carries `data-addr-scope`, so `crAddrApply()` splits a pick into ldCity, ldState and ldZip. 1154 had excluded this field because its scope was the `<label>`, which has no City box in it; the scope was the bug, not the field. Google requests now carry `locationBias` (a 50 km circle on Dayton). It is a lean, not a fence. **Photon stays as the fallback**: it steps aside once `dataset.crGmapLive` is set by `attachSuggestions` or `attachLegacyAutocomplete`, so a missing key or Maps outage still autocompletes.
- **Location Information heading:** `.ldhead` is `display:flow-root`, so the floated "Needed once you set a Job Category" wraps under the red rule on a phone instead of through it.
- **Communications @name chips:** `#commsView #chatTagRow .chipbtn` uses `#5c4a42` ink (7.83:1) with a `#8a7c76` border (3.77:1). The chat box is cream (white on insurance) in every CRM and both themes; the dark-theme `.chipbtn` ink (`cr-darkleak-fix`) measured 1.14:1 on it.
- Gate: `gate_1326.mjs` (Google stubbed to the 2024 Places shape, so the real acFetch, acChoose and crAddrApply run). Control 1325 is RED 3/4; B, the Photon fallback, is the one thing that was already true. `gate_1154` check 1 was updated to the new contract.

## Build 1327: the assistant (Theo and Joan)
Theo's picks: 1A, a floating Ask button on every screen; 2C, it can change anything you could change by hand; 3B, Owner Review is Theo's only. Plus "Create one for Joan, only read and write", and later "My ai assistant should not just be read only", so both read and write.
- **Browser:** `cr-ai-styles` / `cr-ai-script` / `#cr-ai-root` (a named region), `window.CardinalAssistant` (`open`, `close`, `paint`). A 48px **✦ Ask** button sits bottom right above the bottom bar, drawn only for `theo@`, `theodorion1986@gmail.com` and `joan@`. A 3s timer, not an observer, repaints only on change. Chat sheet: `[Name](job:UUID)` links open the job. Escape first, then promote, as in `lbRich`.
- **Server:** `api/assistant.js` (60s in `vercel.json`), `claude-opus-5-5` with effort `medium`, server-side refusal fallback `"default"`, cached rules block. **Who:** `PEOPLE` (Theo's two logins and Joan's); everyone else gets 403. **Reads:** one tool, `db_select`, run through PostgREST **with the caller's own JWT**, so RLS decides what it sees. Tables and columns come from an allowlist (`SCHEMA`, measured 12 Oct). `owner_*` tables are refused for Joan before the query is built. Left out: backups, audit sessions, push keys, the CompanyCam mirror, Studio and its private photo tables (GPS), and the Visualizer.
- **Writes: the server never writes.** `propose_changes` stops the loop and returns proposals, which `cleanProposals()` filters. `projects.checklist` is never written (one bad merge would wipe the lead sheet); `audit_events`, `document_versions`, `payment_reminders` and `team_profiles` are never written; update and delete need an id. The browser shows an **Approve** card (deletes in red). Approve applies each change with the person's own session (`.select()`, so a refused write reads as "not done", never as silent success). Stage moves go through `setStage()` so the stage date is written. Each applied change logs `auditLog('assistant', 'Via the assistant: …')`, then the app reloads.
- **Cost:** not measured yet. The server logs per-question usage (`[assistant] email steps ms {input,output,cache_read}`) to Vercel logs.
- ⚠ The gate stubs the SDK (the repo has no node_modules), so the loop logic is proven but the live API's acceptance of the request is not. The first real question is that test, and an error shows in the chat.
- Gate: `gate_1327.mjs` (S1–S5 server with a scripted stub SDK; B1–B5 browser). Control 1326 is RED 5/5 on the browser half; the server half is new and passes both ways by construction.


## Build 1328: the editor only saves a document it actually opened
- `frame.dataset.loadedId` (set in the editor frame's `onload` once the body has content, cleared before every
  `srcdoc` and on close). `saveCurrent()` skips unless it equals `current.id`; `serializeFrame()` throws on an empty
  body. Closing a document while it is still opening can no longer write a blank page over it.
- Gate: `gate_1328.mjs` (closes at the instant `srcdoc` is set). Control 1327 writes the 55-character blank page.

## Build 1329: the estimate builder's Library loads on a phone
- `openPicker()` in `cr-est` awaits `CardinalLineItems.load()` when the Library is empty on open and re-renders
  ("Loading the Library…" meanwhile). Gate: `gate_1329.mjs`.

## Build 1330: one way to make an estimate
- "+ From a template ▾" opens the estimate BUILDER with the trade's standard Library line (`CardinalEstimates.openWithTrade`,
  `TRADE_START`). The old fill-in form is no longer created; old-form documents still open and edit.
- Old-form estimates send and print only the lines with a quantity and a price, once any line has both
  (`crMarkUnpriced`; `data-unpriced` + `#crUnpricedCss` on the saved page, `data-emptyrow` at print). Gate: `gate_1330.mjs`.

## Build 1331: install photos before Completed
- Job Menu → Install photos: guided slots (roofing 8 / siding 6 / gutters 4), saved as `project_photos` section
  `Install · <slot>`; Wood replaced + Flashing need a note. `setStage()` refuses Completed until they are in;
  Theo/Joan override with a reason (manual Owner Review row). `window.CardinalInstall`. Gate: `gate_1331.mjs`.
## Build 1332: several PDFs at once
- Insurance documents, measurement reports and work orders take multiple files; each filed on its own, "Filed N of M"
  toast. Hover/Roofr numbers come from the first report only. Gate: `gate_1332.mjs`.
## Build 1333: every crew bookable
- Magnet Board: with a job armed or picked up to move, every crew row shows (idle crews no longer folded). Gate: `gate_1333.mjs`.
## Build 1334: change-order photo from the library
- `#coFile` no longer forces the camera; library or camera. Gate: `gate_1334.mjs`.
## Build 1335: invoice from an accepted estimate
- `crBillable(fin)`: signed contract / manual / change order value, or an ACCEPTED estimate. Sent-only estimates still
  can't be invoiced. Gate: `gate_1335.mjs`.
## Build 1341: end-to-end audit fixes
- Financing Rates no longer opens blank; Suppliers × goes home; top-bar dropdowns stay on screen (`fitMenu`); Ask
  FAB tucks while `#projModal` is open; Back/Esc close the client form and signature pad in place. Audit:
  `docs/E2E_AUDIT_2026-10-14.md`. Gate: `gate_1341.mjs`.

## Build 1340: a homeowner's signature marks the estimate accepted
- `crAcceptEstimateForDoc(docId)` (in-person signing, both paths) and `api/clientsign.js` (texted link) set the
  estimates row linked by `doc_id` from draft/sent to `accepted`, so the job can be invoiced (1335). Gate: `gate_1340.mjs`.

## Build 1339: light/dark switch back in the header bar
- `#cr-dark-toggle` sits in `#cr-hd2-bar` (order 9, between + and Search) on every portal and width; drawn sun/moon;
  `paintGlyph()` writes only on a change. Hidden on Blackout screens. Drawer Appearance row kept. Gate: `gate_1339.mjs`.

## Build 1338: pay-link-only company texts; carrier money waits on the carrier
- `api/sms-link.js` `ownPayLink()` — only `/api/share?t=` on our hosts is texted. A/R groups insurance jobs at Invoiced
  under "Waiting on the carrier" (not overdue, no Remind). Claims hub skips Closed claims in Deductibles due. Gate: `gate_1338.mjs`.

## Build 1337: invoice card tidy-ups
- Invoice card shows "$0 paid of …" instead of "-- paid of"; the A/R ready list labels estimate-priced jobs "accepted
  estimate"; Record payment asks before saving an amount larger than the balance (`_payOver`, `crAsk`). Gate: `gate_1337.mjs`.

## Build 1336: payment receipts + server balance parity
- `api/receipt.js` (text + email receipt), Record payment tick box on by default, webhook sends on new online payments.
  owedOn/remind price no-contract jobs by max(manual, accepted estimate) + signed change orders. Gate: `gate_1336.mjs`.

## Build 1342: empty-page guard on every document save
- `crPageIsEmpty()` (main block, beside `var TABLE = 'inspection_reports'`) — `db.update` refuses an `html` that
  shows nothing; `serializeFrame()` checks after stripping the editing banner. Server twin:
  `inspection_reports_blank_guard.sql` (trigger still to be created by hand). Gate: `gate_1342.mjs`.

## Build 1343: a rename keeps a document's kind; uploaded estimate amount is editable
- `crKeepDocKind()` in the documents `db.update` restores a dropped Contract / Estimate / Invoice / Change Order /
  Work Order prefix. "Edit estimate" on an uploaded estimate (`data-cr-upload`) asks for the amount. Gate: `gate_1343.mjs`.

## Build 1344: accepted estimates add up
- Several accepted estimates on a job sum (client `estBest`, pay/share/remind, `job_total_for`); sent ones stay
  "largest" because they are options. Gate: `gate_1344.mjs`.

## Build 1345: document Trash (30 days)
- `db.remove` → `trash_document()`; `crRenderTrash()` draws "Trash (n)" with Restore under Contracts and Estimates
  (`.cr-trash-mount`); `restore_document()` puts it back. SQL: `document_trash.sql`. Gate: `gate_1345.mjs`.

## Build 1346: deposits before Invoiced
- Invoices & Payments "Deposits & progress payments" group (`depositList()`, not in owed/overdue); the job card's
  red button is Record payment until the work is finished. Gate: `gate_1346.mjs`.

## Build 1347 — the Check Register (Owner Console) and Crews → All Payments
| Feature | Where | Notes |
|---|---|---|
| **Check Register** | Owner Console → "Check Register" card; `cr-reg-script` / `window.CardinalRegister` (`mount`, `preload`, `stat`, `allowed`, `reload`) | Table `bank_register`, **owner-only RLS (theo@)**, narrower than `is_cardinal_admin()` on purpose. Tabs are predicates over `grp` + `category` (My payments = people/Owner draw). One write: `project_id` re-match. Never writes collections, crew_payments or commissions. |
| **Crews → All Payments** | Crews nav, top item `[data-allpay]` (admin-only, `canSeeRates()`) | Reads the `payments` array `load()` already fetched; filters repaint `[data-aplist]` only so the search keeps focus. |
| **Masonry, Plumbing trades** | `crews_trade_ck` + `TRADES` + `WO_TRADES` + `TRADE_ORDER` | One grows, all grow. |

## Build 1349: Payments card on the client page
| Feature | Where | Notes |
|---|---|---|
| **Payments (Received / Paid out / All)** | Client page, under the invoice card; `cr-jpay-script` / `window.CardinalJobPay` | Collections, plus crew payments, paid commissions and outstanding draws for the office. Duplicate flag (same cents, ≤3 days apart, later entry flagged); Remove via ⋯ (RLS `collections_delete` decides). Gate: `gate_1349.mjs`. |

## Build 1350: Job costs, gross profit, reimbursements
| Feature | Where | Notes |
|---|---|---|
| **Costs tab, gross profit, margin** | Payments card (`cr-jpay-script`), office only | `job_costs` + crew payments as labor. Commission not included. |
| **Add a cost / receipt** | Costs tab (office) or My receipts (rep) | Rep: paid by self only; RLS in `job_costs.sql`. |
| **Read crew invoice** (1489, 1490) | Costs tab button (office) or `#crew-invoice` (Command's Agents page links there); `cr-crinv-script` | Photo or PDF → `api/crew-invoice.js` (Claude Opus 5.5, structured output, reads only) → review card → Apply inserts ONE `job_costs` row (labor, paid by company). Job matched by job number, address or last name; duplicate-invoice-# guard. Office only (`is_full_access`). |
| **Original crew invoices** (1490) | private `crew-docs` bucket, `invoices/YYYY-MM/<rand>-<name>`; "📄 View invoice" on the cost row | `job_costs.file_bucket/file_path/file_name` (`job_costs_invoice_file.sql`). Not `job-files`: reps can read that, and crew pay is office-only. PDFs up to 20 MB (1491; 25 MB in 1490) are read from storage by path (Vercel caps request bodies at 4.5 MB); photos send a shrunk copy. Cancel removes an unapplied upload (delete needs `is_cardinal_admin`). |
| **Reimburse → Needs paid → Reimbursed** | cost rows; **Owed back to the team** group at the top of Invoices & Payments (`CardinalJobPay.owedInto`) | Only the office marks reimbursed (no update policy for anyone else). |

## Build 1362: Sales Numbers
| Feature | Where | Notes |
|---|---|---|
| **Sales Numbers by rep** | Owner Console → Sales Numbers (`cr-owner-script`, `salesHTML`/`snRows`) | Leads · Migrated · Sold · Sold $ (`jobFinance`) · Collected (`collections`). Month / Year / All time. Unassigned jobs count for `lead.unassigned_from.rep`. |

## Build 1363: Delete is red words
`#delClientBtn` and `.cr-bulk-bar button.destroy` have no fill; ink `#ff7b82` dark / `#c8202e` light, Insurance by its docket/siren theme. **Gate:** `gate_1363.mjs`.

## Build 1364: agreement header
Agreements and the Service Contract print Prepared For / Date / Property Address / Prepared By / Client Contact (no Estimate #, no Valid Through), titled "— Agreement". `buildEstimate()` isDeal branch. **Gate:** `gate_1364.mjs`.

## Build 1365: phone bottom bar (installed app)
`#pwaNav` at ≤760px under `body.standalone`: ‹ Back · Home · Jobs · + · Schedule · Menu (`cr-pwatab-script`, `window.CardinalTabBar`). Header + / ☰ hidden there; Forward and Library off the phone bar (iPad keeps them). Field user: Back, Home, Menu. Same ~64px height every clearance uses. **Gate:** `gate_1365.mjs`.

## Build 1367: invoice messages (audit D6 + D11)
"Invoice … is ready" is the green `crTell(…, 'ok')` toast. Community's bids table is titled by its filter when only a stage is set (`bidsTitle1367()` in `cr-ch2`): Partner A/R → "Invoiced jobs", with the shown count; otherwise "All estimates". **Gate:** `gate_1367.mjs`.

## Build 1368: refunds take the commission back (audit M7)
Office collection form → **This is a refund** (new entries only): saves a minus `collections` row, note "Refund …". `make_commission()` (`commission_clawback.sql`) books −10% to the rep on the job's latest positive commission (else `sales_rep`), basis "Taken back: 10% of a refund"; it nets against the next payout (`commissions-digest` sums pending + approved). A second box, **Don’t take it out of the rep’s commission** (Theo, same day), sets `collections.keep_commission` and the trigger books nothing. Stripe refund/dispute events are NOT wired (Theo "2b"). **Gate:** `gate_1368.mjs`.

## Build 1369: Money Collected counts the payments
Home → Activity Count → **Money Collected** = `cacheCollections` rows dated in the last 30 days (refunds net), plus the old `checklist.ws[*].log` only on a job with no collections (jobFinance's 721 rule). It used to read only that log, so it was $0. For an admin the tile is a button that opens Invoices & Payments (`openAR`); a rep gets a plain tile. **Gate:** `gate_1369.mjs`.

## Build 1370: migration noon stamps are not dates
`crRealStamp(ck, v)` (main block, beside `parseCkAll`) returns null for a stage stamp equal to `acculynx_import` + `T12:00:00` — what `push_acculynx.py` wrote where AccuLynx had no history. Activity Count and Owner Console Sales Numbers (`snSoldAt`, stamps and `stage_since`) read through it. Data untouched. **Gate:** `gate_1370.mjs`.

## Build 1371: the invoiced dates too
Invoices & Payments `ageDays` (1316 clock), `rptStageDate` (reports) and the Community timeline read stamps through `crRealStamp`. A migrated job with no real invoice date ages from its own `created_at` (upper bound). **Gate:** `gate_1371.mjs`.

## Build 1372: New job for this client
Stage banner ⋮ → **New job for this client** (`pfNewJobFor`) opens the Add project form filled with name / address / phone / email and Lead Source = Repeat customer. The new job stores `checklist.prior_job`; each job's ⋮ offers **Open earlier job** / **Open newer job**. Only contact details carry over. **Gate:** `gate_1372.mjs`.

## Build 1373: a calmer phone screen (Theo: "all 5")
1. `#acxMount .jabox .jan.zero{visibility:hidden}`: zero counts are gone (space kept).
2. ≤760px: header `#woQuick` hidden; the Job Menu has the Work Orders tile.
3. `.db-guiderow` is written after `.ja-menu`. Phone order ties at 2 (1225), so DOM order decides. Desktop explicit orders unchanged.
4. ≤760px: `#cr-ai-fab` is a 52px round ✦; the word is `.cr-ai-lbl`; aria-label unchanged.
5. Home pipeline `.pmoney` and A/R `.arbig` print `$0`, not fmtMoney(0)'s "--".

**Gate:** `gate_1373.mjs`. Preview Theo picked from: the "Phone Declutter Preview" artifact.

## Build 1374: the address in the client band
Phone (≤560px, retail): `#cr-namebar` draws `a.nb-addr[data-cr-nbaddr]` across the band under the name when the job has an address: pin + one-line address (ellipsis), 44px tall, `href = mapsUrl(address)` (Apple Maps on iOS, Google elsewhere — the Location card's own link), new tab. Email / Text / Call unchanged. Desktop unchanged (the band is `display:none` above 560px). **Gate:** `gate_1374.mjs`.

## Build 1375: three client-page sections fold on a phone (Theo: "1 3 4")
Phone (≤560px, retail): **Location**, **Assigned To** and **Google Reviews** fold to their heading. Each heading carries `[data-cr-fold]` and a `button.cr-fold[data-cr-fold-key=loc|asg|rv]` with a summary (`.cr-fold-s`: the street / the rep's name) and a chevron. The button's `::before` covers the whole row, so a tap anywhere opens it. Open state is a class on `#projectView` (`cr-open-loc|asg|rv`) and resets per job, the Admin row's (1225) pattern. Sections are hidden in place, never moved. The Location pencil (`.rt2`) sits above the tap area when open and hides when folded. **Job Details stays open.** Written by `tagFolds()` in the namebar module's `tagOrder()`. Desktop and Insurance/Community unchanged. **Gate:** `gate_1375.mjs`.

## Build 1376: a Community invoice goes to the funding partner (audit W7, Community half)
On a Community job (`projClaimType(pr) === 'community'`): the invoice card's Send row has no **Company text** (it texted `projects.phone`, the occupant), and `api/sms-link.js` refuses a Community job server-side (`reason:'community'`). **My phone** / **Email** greet "Hello" (`invHello(pr)`) instead of the occupant's first name. `createInvoiceFor` fills the invoice with the partner's name (already, via `prefillClientInfo`) and blanks the occupant's phone/email so the contact row drops at print. Retail unchanged. Insurance half open. **Gate:** `gate_1376.mjs`.

## Build 1377: an insurance invoice carries no pay link for now (audit W7, insurance half; Theo "2 then 1")
`projClaimType(pr) === 'insurance'`: the Invoices module's `linkFor()` refuses (so card sends, AR Copy/Text/Email/Remind and Company text all stop with the reason); the job card's Send row shows `.crji-insnote` instead of buttons; the editor guard `insPartOkToSend()` refuses Share / Text / Email on an insurance invoice. Server: `api/share.js` shows an insurance invoice with no pay bar, `api/pay.js` returns 400 "not paid online", `api/sms-link.js` returns `reason:'insurance'` — each via `isInsuranceJob()`, which fails toward no pay button. Also: the editor's Text on a Community invoice fills in no number. Next (Theo's "then 1"): bill only the homeowner's part. **Gate:** `gate_1377.mjs`.

## Build 1378: an insurance invoice bills only the homeowner's part (audit W7 option 1)
The homeowner's part = "Your total out of pocket" (`data-ip="oop"`) in the INSURANCE & YOUR PART box (1324) on the job's newest signed contract, less the homeowner's own payments (`collections.source` not `insurance` / `partner`; financing counts). One rule, three copies: `crInsPart(pr)` in the app, `homeOwedOn()` in `api/pay.js` and `api/share.js` (byte-identical, gated). The invoice prints **Your part (deductible + upgrades)** / **You have paid** / **Balance due**; its stored total stays the job's and the job's priced lines are not seeded onto it. The share page, checkout, Company text and the receipt use the part. No box on the signed contract → 1377's by-hand path, said in the toast and by the link maker. `cacheCollections` now carries `source`. **Gate:** `gate_1378.mjs`.

## Build 1379: the Claims hub's "owed" counts the carrier's checks (audit R8b)
`cr-cth-script` `carrierLeft(pr, c)`: a job's carrier payments (`collections.source === 'insurance'`, in `cacheCollections` since 1378) pay `approved_acv` first, then `approved_depreciation`, then `supplement_approved`; the hub's Depreciation / Supplement owed and the Invoiced rail tile show what is left. No carrier payment recorded → identical to before. **Gate:** `gate_1379.mjs`.

## Build 1380: Email / Text / Call always at the top of a retail client (Theo: "add a phone logo at the top like it was even if they don't have a number")
`#cr-namebar` draws all three `.nb-ico` buttons on every retail client. The number and email come from `nbContact(pr)`: `projPhone()` (job, then lead) and the same order for email. With nothing on file, a tap opens **Edit client info** (`openProjModal`) to add it. Reverses 791's "only draw a channel that exists". **Gate:** `gate_1380.mjs`.

## Build 1381: My Files (Owner Console, owner only)
Owner Console → **My Files** (`cr-owner-script`, `filesHTML`, area `files`, `owner:true`): the reports, reviews and plans made for Theo, in five categories — Sales & numbers · Team reviews · Coaching & training · Billing & collections · Partner jobs (`FILE_ORDER`/`FILE_LBL`). Same `owner_docs` table and the same open/remove rows (`docRowHTML`) as the Vault; upload is `files-add`, to `photos/private/<owner email>/owner-files/`, which the existing `studio_private_*` storage policies fence to that login. RLS (`owner_files.sql`): `owner_docs_admin` now covers only the Vault's six categories, `owner_docs_owner` (theo@) covers all. The Vault counts and lists only its own six (`vaultDocs()`). Joan: no card, `open('files')` refuses. **SQL first.** **Gate:** `gate_1381.mjs`.

## Build 1382: Appointment reminders by text
Booking an appointment (`adb.create`) or moving its day/time (`adb.update`) calls `__apptNotifyBooked()`: "Appointment booked/moved — <title>, <day> at <time>" to the booker, `projects.sales_rep` and `checklist.lead.assigned` via `notifyTeam` (push + email + text); a build day's Production buzz stays `__apptNotifyProduction()`'s. `api/appt-remind.js` (cron `0 * * * *`, CRON_SECRET, Twilio Messaging Service): the 8:00am Dayton run texts each person their day's list (one per morning, `audit_events` type `appt_day_text`); every run texts appointments 10–70 min out with a directions link, claimed first via `appointments.reminded_for` = `'date time'`. Staff only, Team Directory numbers only, quiet 9pm–6am. `?dry=1` (and `?now=ISO` with it) previews without sending. **SQL first** (`appointment_reminders.sql`, applied). **Gate:** `gate_1382.mjs`.

## Build 1383: What's New opens only from the menu
`cr-cl-script` `autoShow()` no longer calls `show()` after a build; it records the new build as seen. What's New opens only via `CardinalChangelog.show` (menu item `data-go="whatsnew"`). **Gate:** `gate_1383.mjs`.

## Build 1384: card / button / heading shapes unified (Option A)
On Home, Jobs, the client page, Schedule and Invoices & Payments (dark and light): cards 12px corners + 14px padding, rounded buttons 10px (`--btn-rad` token now 10px), card titles and the header title weight 800, heading letter-spacing normal. Exceptions kept: `.actbox` obsidian tiles, `.pipebtn`, tabs, pills, Georgia titles, big money figures. Edits are at the winning declarations (found with `scripts/_cons_find.mjs`), no override layer. **Gate:** `gate_1384.mjs`.

## Build 1385: construction agreements — layers once, no Terms page
Roofing agreement: number of layers is picked once, in Decking 1A, pre-selected from the inspection; the old "12. Existing Layers" line is gone and Roof Pitch is 12. Roofing, siding and gutter agreements no longer print the separate Terms page (the pointer to the printed T&C master stays in the body). **Gate:** `gate_1385.mjs`.

## Build 1386: Download = Save as PDF
Download on a contract, estimate or report opens the print sheet for that document, named after it, instead of saving a .html file. **Gate:** `gate_1386.mjs`.

## Build 1387: consistency pass on Production, estimate builder, Community
Cards 12px / 14px padding, buttons 10px (tile buttons 12px), 15px headings 800 — the 1384 rule on three more screens. **Gate:** `gate_1387.mjs`.

## Build 1388: deposit pre-fill, PDF names, honest contract note
Record payment opened as a deposit starts at the job's deposit; Download names the PDF after the document; "→ Contract" no longer claims the 3-Day Notice. **Gate:** `gate_1388.mjs`.

## Build 1389: → Contract picks the trade agreement
From an estimate, "→ Contract" makes the Roofing / Siding / Gutter Construction Agreement for the estimate's trade, asking when it is mixed or unclear; the general service contract stays a choice. **Gate:** `gate_1389.mjs`.

## Build 1390: Scan document — crop, flatten, clean, multi-page PDF
Job Documents ▸ Scan document opens an in-app scanner (`window.CardinalScan.open(file, onPdf)`): auto edges + draggable corners, perspective flatten, Document/Gray/Color, rotate, Add page, Save PDF → one PDF filed through `addJobFiles`. **Gate:** `gate_1390.mjs`.

## Build 1391: stuck-off switches fixed
Thirteen `typeof … === 'async function'` guards (always false) fixed or retired; OC Colors upload, Scope-of-Loss read offer, gallery/list redraws, photo-editor Device button, Production punch tick and Admin Health extensions work again. Supplement Desk photo mode and Draft letter no longer 500. **Gate:** `gate_1391.mjs`.

## Build 1392: audit fixes — profit is admin-only, honest AR/feed/guide/drawer
Payments card profit/margin admin-only ("None entered" with no costs); guide email really saves; drawer shows your name; error reports keep line numbers; home AR names money owed on other boards; feed names invoices/contracts; signed docs hide Mark sent. **Gate:** `gate_1392.mjs`.

## Build 1393: readable on every job
Insurance jobs in dark mode: Back / Upload files / Email to client / Work Orders readable on the cream ground. Job Documents intro, empty note, client name brighter in dark. Left rail's selected-CRM label carries its own ink. Scanner Add page opens the camera on the first tap; empty scanner explains itself. **Gate:** `gate_1393.mjs`.

## Build 1394: Record payment — Paid by
Insurance jobs ask Insurance / Homeowner (opens on Insurance); Community asks Partner / Homeowner; retail unchanged. Receipts only when the homeowner paid. **Gate:** `gate_1394.mjs`.

## Build 1395: Community header fits a phone
No "Communi…", one pill row at 390px. **Gate:** `gate_1395.mjs`.

## Build 1396: Desk reads stored scopes; no review text on a refused Complete; the 1st counts
Supplement Desk reads storage-backed scopes (post-1359); Advance to Completed refused for photos offers no review request; Sales Numbers counts payments dated the 1st. **Gate:** `gate_1396.mjs`.

## Build 1397: polish across the app
Payments footer, page-title client names, System Health, Settings rows, Inspections list, phone layouts (guide rows, QI address, estimate prices), Ask button steps aside on screens with bottom actions. **Gate:** `gate_1397.mjs`.

## Build 1398: honest signing and quiet-hours messages; readable Team page
**Gate:** `gate_1398.mjs`.

## Build 1399: a rep's day — uploads, sent estimates, in-person estimate signing, drawer, home
**Gate:** `gate_1399.mjs`.

## Build 1400: a production day — warm-start board, field-user dead ends, Call, sheets on Back, visits, work-order labor line
**Gate:** `gate_1400.mjs`.

## Build 1401: claim money counts the job's payments; deductible and carrier math; partner owed
Claim screens add Record-payment checks (`window.crJobMoneyIn`); deductibles net homeowner payments; carrier's first check = ACV − deductible; chase list shows what is left; insurance Money In readable; Community invoice greeting; Partners owed after payments, Habitat first. **Gate:** `gate_1401.mjs`.

## Build 1402: what the client sees
Full-size Pay / Sign bars on every estimate-style document on a phone; no "Loading…" veil; Community documents carry no occupant contact or empty contact row; print keeps Terms, drops the bar; thank-you after checkout; UUID share tokens everywhere. **Gate:** `gate_1402.mjs`.

## Build 1403: offline edits merge; honest offline booking; local-day dates
Offline checklist edits replay only their own keys onto the server's copy; reps are told only about job / drop appointments on their jobs, not personal ones (Theo, pick 1); no-signal booking says so; all-day bookings promise no hour-before text; punch map Today, crew expiry, calendar Next and N-day reminders count local calendar days. **Gate:** `gate_1403.mjs`.

## Build 1404: photo saves and deletes that can't leave dead tiles; labelled quick-inspection shots; estimate cents
Photo insert retries keep their file; deletes remove the row first; album batches skip a bad file and say so; quick-inspection shots carry their label and lost shots are named on resume; estimate lines are cents, discounts clamped, photo edits copied, Valid through local. **Gate:** `gate_1404.mjs`.

## Build 1405: reports fill from their own job; print numbering, cover and Save as PDF; Desk claim isolation and letter safety
Reports opened from a list fill only from their own job's checklist; printed section numbers match Contents; the cover fits one Letter page; Save as PDF compacts like Print. Supplement Desk (SD_BUILD 1405): no cross-claim data, filtered letter HTML, stored photos only as evidence, print waits for photos; the route falls back to OpenAI on an all-503 ladder. **Gate:** `gate_1405.mjs`.

## Build 1406: staff-only ABC route; Crews for the office and Production; partner-less Community bids refused; folded search
`api/abc.js` requires Cardinal staff; Crews hidden and refused for reps; a Community bid with no partner is refused; every search folds accents and apostrophes and reads +1 phones and "PO n"; Habitat first in partner lists; general contractors labelled. **Gate:** `gate_1406.mjs`.

## Build 1411: Team Feedback
Anyone on staff reports "Something broke", "Not working right" or an "Idea" from **Menu → Account → Team Feedback**. The same box is under **Tools → Team Feedback** in the top bar, and on the desktop rail, which mirrors the drawer. A field (Production-only) account keeps the door too.
- **Context:** the screen they were on, the open job and the build ride along. There is an "Include where I was" tick to drop them.
- **Admins:** Theo and Joan get a push linking `#feedback`. The Inbox tab is admin-only and has Open / All / Done filters, status buttons (New / Looking at it / Done / Won't do) and a reply box. A status or reply change pushes the sender back.
- **Table:** `team_feedback` (`team_feedback.sql`). RLS: insert only under your own address with status `new` and no reply. Read your own rows, or all of them as an admin. Update and delete are admin-only. The restrictive `staff_only_1407` policy applies.
- **Module:** `cr-fb-styles` + `cr-fb-script`, exporting `window.CardinalFeedback` (`open`, `close`, `isOpen`). It is a fixed overlay with its own scroll and **never writes the global scroll lock**. Colours are `var(--fb-*,#literal)` with an `rb-light` twin.
- **`#feedback` link:** stashed at boot as `window.__crFbLink` beside 1255's `#punch` (the next boot line rewrites unknown fragments to `#h`).
- **Not in v1:** a screenshot or photo attachment.
- **Gate:** `gate_1411.mjs`. `gate_1317` now expects the field drawer's fifth row.

## Build 1412: bottom sheets above the installed nav
`#ctUpSheet` (Upload signed contract), `#apptCalSheet` (Add to calendar) and `#ljAsk` (the Leads question) are z-index 9995, above `body.standalone #pwaNav` (9990), the 1273 rule `#crEmailSheet` already followed. **Gate:** `gate_1412.mjs`.

## Build 1413: messages merge instead of overwrite
- **Job thread, call log, saves:** posting in a job's thread, logging a call and every `saveCkPatch` save go through `patchProjectCk`. It re-reads the job before writing and unions `comments` using `crMergeComments`.
- **Punch-out messages:** these go through `CardinalPunch.update` or `postComment`, which merge with the server's list.
- **Open:** offline outbox replay does not merge yet.
- **Gate:** `gate_1413.mjs`.

## Build 1414: drawn icons on the common screens
`crIco(name)` is the dynamic-string twin of `data-cri`. It covers the Clients header, the Activity panel, Quick jump, insurance badges, claim strips and doc rows, the address/rep/History/Punch List marks and Delete Client. **Gate:** `gate_1414.mjs`.

## Build 1415: no decorative red, spelled pipeline, system type stack
- **Red edges and caps removed:** the Home and Activity cards and the Reports tiles lose their red edge/cap (this supersedes 1283–1290).
- **Pipeline labels:** `PIPE_BUCKETS.short` now spells each stage (supersedes 1114). The phone view scrolls; with the rail open the rows wrap 4 + 3 via `@container pipecard`.
- **Type stack:** every Segoe→Arial stack carries `-apple-system,BlinkMacSystemFont,Roboto`.
- **Gate:** `gate_1415.mjs`.

## Build 1416: Production after judge 14
- **Full calendar on a laptop:** the 1043/904 grid now names `.pbwrap.pbhome`; the calendar pane is `.pbcalw` with `.pbsplit` = `minmax(0,1fr) minmax(360px,30%)`. The month sits flush left and the day sheet is at least 360px.
- **Schedule tab for a production account:** opens `CardinalProduction.calendar()` (on today, every build and punch-out). Admins and reps still get the Schedule Board.
- **Today row:** `.pbtoday` under the title, e.g. "1 build · 2 punch-outs · 1 urgent". Opens today's day sheet.
- **Crews and Dispatch from the board** cover the retail chrome for production accounts (the `#punchView` treatment from 1042). × / Back return to the board.
- **Dispatch is read-only for a field user** (`isFieldUser()`): nothing arms, no work-order form opens, no grips. It says booking is Curtis's.
  - It has a 7-day strip that pans the board.
  - Tags read "None booked today", not "free".
- **Punch card:**
  - The note gate is a field in the card (`stepNoteHtml`; no `window.prompt`).
  - Step and truck × are 44×44.
  - + Add step is a dashed row.
- **Smaller fixes:**
  - An untagged message says nobody was notified.
  - Mark ordered offers Undo through `CardinalUndo`.
  - A crew work order's `<title>` is "Work Order — trade — crew", and the editor chip says PRODUCTION for production accounts.
  - Headings are one sans colour with no emoji.
  - The chips and the back chevron are a visible 44.
- **Gate:** `gate_1416.mjs`, 54 checks; red 48 on 1415. `gate_768`, `gate_949` and `gate_1040` accept the new behaviour.
- **Open:**
  - Curtis's bottom-bar Home still goes to the retail home.
  - `#tskModal` (the work-order picker) carries light inline inks.
  - Recalling the rep's "materials ordered" notice on Undo would be a new notify rule, so it is not done.

## Build 1417: team messages after judge 13
- **The job thread refreshes itself.**
  - Opening Communications re-reads the job, then re-reads every 25s while the thread is on screen and the app is in front (`commsPollArm` / `commsRefresh`).
  - Only `comments` are taken from the fresh copy, merged through `crMergeComments`.
  - If you have scrolled up, your place is kept.
  - It adds no observer, no realtime channel and no scroll-lock writer.
  - `sendChat` posts a copy of the list, because the parse cache is shared.
- **Carrier chase notes:** an insurance job's thread shows `claim_notes` read-only, dashed, and labelled "Carrier chase" / "Claim note". RLS `can_see_claim` already lets the job's people read them, so no SQL was needed.
- **@mentions** (`CardinalMentions.preview`):
  - A tag reaches someone only on an exact first name, an exact email prefix, or a unique prefix of 3+ letters. "@J" reaches nobody.
  - An @ right after a letter is an email address, not a tag.
  - A "Will notify: …" line sits under the box.
- **Smaller fixes:**
  - Links wrap and are tappable (escape first, then promote).
  - The tag alert links `#p/<id>/comms`, and that link opens the thread.
  - One Communication tile in the job menu, with a "tags for you" badge.
  - Community card gets a 16px gutter.
  - Time stamps at 5.61:1.
  - Activity Feed message rows open the thread, and punch-out messages appear in the feed.
  - "Tell the office".
- **Gate:** `gate_1417.mjs`, 51 checks; red 37 on 1416.
- **Open:** a draft typed in one job's box stays when you open another job's thread.

## Build 1418: colour after judge 16 — one identity hue per CRM, Insurance follows the app theme
- **Insurance follows the app theme.**
  - With no stored `cardinalRLTheme`, `cr-instheme`'s `cur()` derives from the app theme (light → docket, else siren).
  - The Library's `saved()` and its 600ms re-stamp read the same answer.
  - `CardinalRBTheme.toggle()` writes BOTH keys from any portal.
  - A stored choice still wins, so a phone that ever pressed the old insurance toggle keeps it until the switch is flipped once.
- **Siren is now the default Insurance surface.**
  - `.cr-xl-card` is tokenised.
  - Claim status chips pass in both themes.
  - `.dbringin` / `b.db-due` / `#commsBackBtn` / mention chips / map note / Library Ask-File are fixed.
- **Islands in dark** (dark base, light under rb-light): Reports `.hstat`, `.tchip`, `.crar-pill`, `.chatempty`.
- **Other ink and size fixes:**
  - Sub-floor inks and sub-11px text fixed: history controls, editor `<small>`, avatar initial hues (all ≥4.82), light other-month days, tile money, `.cd-stchip`.
  - Desktop menu popover is dark in dark mode, with 15px rows.
  - Georgia → the app sans on screen (print templates untouched).
- **One identity hue per CRM:**
  - Hues: retail `#c8202e`, insurance `#2dd4bf`, community `#34d399`. On light: `#c8202e` / `#0f766e` / `#047857`.
  - Where it applies: portal pill dot, client-list names, the rail segment, the header + and the installed bottom-bar +.
  - Production board and Sales Floor keep their own.
- **Light pipeline:** the glossy spheres are a flat strip with a 3px stage rule.
- **Taps:** `.cre-del` is 44×44 with an aria-label, and the Community chart button is 44.
- **"Switch portal"** loses its gold row.
- **Supersedes:**
  - 952 (rail segment slate/red).
  - 539 ("Switch portal" gold).
  - The client-list "CRM badge" colours.
  - These were Theo's earlier picks, superseded under his 29 Oct "do your suggestions on all" instruction. Each is a labelled edit in `patch_1418_colour.py` (`S5 rail segment`, the two Switch-portal edits).
- **Not done (settled decisions, Theo's to reverse):**
  - Forms 1 (`#projModal` stays as is).
  - 1217 (estimate builder "dark chrome, paper document").
  - The Library's own theme buttons still write only `cardinalRLTheme`.
- **Gate:** `gate_1418.mjs`, 86 checks; red 59 on 1417. `gate_1181`, `gate_1035`, `gate_952` and `gate_1299` were updated (marked `J16 — DELIBERATELY CHANGED`).

## Build 1419: a draft stays on its own job
`#chatText` is one input that every job's thread shares. `chatDraftSwap(pid)` (called by `openCommunications`) files the box under the job being left and restores the draft for the job being opened. `sendChat()` captures the job at the start: the tag alert names and links that job, and the save never clears the box of a job opened while it was in flight. **Gate:** `gate_1419.mjs`, 9 checks; red 5 on 1418.

## Build 1420: Home is Production's hub for a production account
- `CardinalHeader.goHome()` sends a production account (`isProductionUser()`) to `CardinalProduction.open()` before any portal branch.
  - Before, from a retail job it fell through to `showHome()`: pipeline counts and AR money.
  - From an insurance job it opened Cardinal Truth.
  - That covers the phone bar's Home, the header house and the module-mount Home fallbacks (756).
- The phone bar lights Home while the board is up, and lights Jobs on a job's thread (`commsView`).
- **Gate:** `gate_1420.mjs`, 19 checks; red 8 on 1419. Admin control unchanged.

## Build 1421: the shared task sheet reads on its white card
`#tskModal` (New work order, Measurements) stays a white paper card in both themes, per Forms 1.
- A scoped `cr-tsk-paper-styles` block gives the borrowed `.chipbtn`, `.subnote` and `.loading` paper inks.
- The inline label inks are deepened.
- The close × is a 44px `role=button`.
- The heading uses the app sans.
**Gate:** `gate_1421.mjs`, 10 checks in both themes; red 10 on 1420.

## Build 1422: the Ask button wears the portal colour
- `#cr-ai-fab` reads `--crm-id` / `--crm-id-ink`, the pair the header + has used since 1418.
- 1373's phone rule (a 52×52 round star) moved from line ~2432 to just after its base rule in `cr-ai-styles`. It sat earlier in the file at equal specificity, so it had been losing height, padding and font-size.
- **Gate:** `gate_1422.mjs`, 14 checks; red 5 on 1421.
- The same PR carries the `gate_1191` rig fix: jsdom has no pointer-event handler properties.

## Build 1423: inspections after judge 4
- **AI-written report:**
  - Each AI-placed photo wears its own severity chip. Before, the template's sample chip won, so every photo read HIGH.
  - HIGH and MODERATE photos become Summary of Findings rows.
- **Start without AI:** no native prompt; it keeps the checked photos.
- **Quick Inspection:**
  - The Who sheet buttons read (they were 1.22:1).
  - The client search finds a typed address.
  - Finish files the walk's photos into Inspection Photos and offers "Start the report" with them checked. There is no red toast.
- **Phone editor:**
  - The toolbar folds to one row while scrolling or while the assistant is open.
  - The assistant fits the screen.
  - The how-to folds after its first showing.
  - "N to fill" skips Contents page numbers and empty photo boxes.
- **Inspections tab:** invoices and change orders sit under their own heading.
- **Print (`ensurePrintFix`, injected at print time so old reports get it too):**
  - The cover is page 1.
  - Signature lines stay with their labels, and the findings header stays with its first row.
  - The MODERATE chip is 7.94:1.
  - An empty Overall Condition heading does not print.
- **Shared report on a phone:** new reports carry their own viewport. Old reports need the `api/share.js` half (Builder D).
- **Gate:** `gate_1423.mjs`, 47 checks; red 39 on 1422. It uses the synthetic `fixtures/roof_synth_1423_*.jpg`.
- `gate_1405` B2 now checks the new cover rule.

## Build 1424: estimates and invoicing after judges 2 and 5
**Estimates**
- `jobMeas` reads `checklist.meas`, so template, Library and assembly lines start from the job's squares, eaves and ridges. Each line notes where its number came from.
- The unsaved-changes sheet reads Save and close / Discard changes / Keep editing. `crAsk` choices take a `tone`.
- The dirty flag now covers remove, reorder, add and photo changes.
- Line controls ▲ ▼ ✕ and the qty/unit/price inputs are 44px, and the inputs are labelled.
- Remove offers Undo via `CardinalUndo`. The shared toast's Undo is now 44px at 7.70:1, for every caller.
- A published estimate shows once on the Estimates tab, as its document card. Mark sent sets the estimate to Sent through `crDocSent`.
- Print totals sit in the tfoot once, at the end, not on every page.
- Four success toasts were red error toasts.

**Invoicing (display only; how payments are written is unchanged)**
- The invoice status pill reads Paid in full / Overdue / Partly paid / Sent / Draft. It used to read "Deposit Paid" for everything.
- "Remove this payment" stays behind ⋯.
- Recording a payment shows a green toast that clears.
- Community job value falls back to the signed contract.
- The invoice carries the estimate proposal's company line and "Mail checks to …".

**Gate:** `gate_1424.mjs`, 55 checks; red 52 on 1423. `gate_1029`, `gate_1135`, `gate_1201`, `harness_ar1107`, `harness_estasm1098` and `harness_inv1108` were updated to the new contract (`patch_1424_gates.py`).

**Open:**
- Publish still opens the document editor; that is the editor's send path.
- The insurance homeowner/carrier AR split needs Theo.

## Build 1425: insurance and community job pages sit still
These writers now only write when the value differs (the 567/569 class):
- the insurance relabeller (`dbStgBack` / `dbStgFwd` titles, `#msDrop .estopt` text) and its community twin;
- the Supplement card (`cr-sp`; `__spSig`, and the buttons are re-bound every pass);
- the system-health badge (`cr-ahc` `updateBadge`).

Idle mutation records in 2s went from 460–545 to 8–15 (retail: 14).

**Gate:** `gate_1425.mjs`, 8 checks; red on the 1424 control's idle check.

## Build 1426: client names show in full
- **Clients list:** the name on a client card (`.cd-name`) gets its own full line and wraps. The PO, the star and the portal tag sit on the line below it.
- **Desktop home, Recent leads:** a row (`.kplrow .nm`) keeps at least 150px for the name. The stage chip and rep drop to a second line when the card is narrow.
- **Phone client page header:** the name (`#cr-namebar .nb-nm`) wraps instead of being cut. Before, 119 of 161px of it showed.
- Both fixes edit the original rules; there is no override layer.

Measured in Chromium at 1425:
- phone: 87 of 149px of a name showed;
- desktop at 1600: 69 of 149px;
- Recent leads at 1280: 11 of 122px, one letter;
- largest text size: every name 0px.

At 1426 every name shows whole at 390, 1280, 1600 and at the largest text size.

**Gate:** `gate_1426.mjs`, 8 checks. It also checks that the card keeps its star and portal tag and that the star still toggles. Red on the 1425 control (5 of 8).

## Build 1427: contracts sent by link
Source: the contracts judge (#3) and the client-documents judge (#11). The meta-judge ranked this fix-first #1 and #4.

**Notice of Cancellation.**
- The full statutory text exists only in the trade master PDFs in `docs/`, so it is not retyped (ORC 1345.23).
- `api/share.js` replaces the staff menu path ("☰ Menu → Company Documents → …") with a link to the trade's PDF and its page range.
- A "Terms and Conditions & Notice of Cancellation" card (`#crMasterCard`) sits above the signatures.
- The signing sheet quotes the agreement's own "You, the buyer, may cancel…" sentence and links the PDF.
- `MASTERS` / `masterFor()` is byte-identical in `share.js`, `clientsign.js` and `senddoc.js` (KEEP IN SYNC).

**The signer's own copy.**
- The sheet has "Email my signed copy to", prefilled from the agreement's Email line.
- `clientsign.js` sends only to the address the signer submits.
- That email carries the signed HTML, the master PDF (fetched, 4s timeout; a link if the fetch fails), the share link and the cancel sentence.
- The rep's "Signed" email says whether the copy went.
- `vercel.json` gives `clientsign.js` `maxDuration: 30`.

**Initials and co-buyer.**
- Typed initials are stamped into every "Initials [__]" box.
- A named co-buyer signs on a second pad, or ticks "will sign later" and signs from the same link afterwards. That later signature moves only the co-buyer slot: no `signed_at`, no stage, no alert.

**The served page.**
- Dropdowns are frozen to their chosen answer as text, and contenteditable is removed.
- Unfilled `[hints]` show as blank lines, and an empty heading is hidden (`CONTRACT_FIX`).

**Phone width.**
- A contract is served at device width with `CONTRACT_PHONE` rules up to 860px, screen only. Text on the glass goes from 6.1px to 16px, and the sign bar from 2.3× zoom to 1×.
- ⚠ Estimates, invoices and Roof Options keep 1278's Letter page. Reverting the contract part means removing `share.js`'s `isContractDoc` viewport branch.

**Reports by link.**
- Reports are served at device width (`crReportPhone`), with print rules (`crReportPrint`) mirroring `ensurePrintFix`. KEEP IN SYNC.
- The Contents mark (☰) is no longer counted in section numbers.

**Pre-send check (`index.html`).**
- Text to sign, Share link, Email to client and Client signature ask once on a contract with blanks.
- The prompt lists where the blanks are (`crBlankWhere`, reading `fillBlanks()`), with two choices: **Fill them**, or **<verb> anyway**. It never blocks.

**Upload signed contract.**
- Tells Curtis and the office (`_notifyOrQueue` → `notifyTeam`, only for jobs not yet Approved).
- The stage is **not** moved; stage changes are Theo's call.

**Small fixes.**
- The phone toast moves to the top while Ask or the Email sheet is open.
- A report's text button reads "Text link".
- CONTRACT PRICE prints once.

**Gates:**
- `gate_1427.mjs`: Chromium. It builds a real agreement, serves it through the shipped `share.js`, and signs end to end through the shipped `clientsign.js`.
- `test_api_1427.mjs`: node, stubbed fetch; its fixture is `scripts/fixtures/roof_agreement_1427.html`.

## Build 1428: a signed-contract upload asks to move the job to Approved
Theo answered "yes" on 29 Oct.

**When it asks:** a contract (not an estimate) is uploaded for a job still short of Approved. The forward check is `crStageIsForward`. A job already Approved or later gets no question.

**What it asks:** after the save, the upload ends on `crAsk`: "Move <name> to Approved?", with **Move to Approved** / **Not yet**.

**Move to Approved:**
- Calls `setStage(pr.id, 'Approved')`, the same path as the stage dropdown.
- That sends the APPROVED schedule + order materials alert once.
- The 1427 notice is not sent as well.

**Not yet:** sends the 1427 "Signed contract uploaded — not yet Approved" notice to Curtis and the office, unchanged.

**Gate:** `gate_1428.mjs`, 11 checks; RED 7/11 on the 1427 control. `gate_1427` A6 now answers "Not yet".

## Build 1429: forms, documents and small fixes (round-1 audit, Builder H)
- **Contract viewer.**
  - The title is pinned white on its dark-brown header in both themes. It had used `--rbe-head`, a flipping token on a ground that never flips: 1.03:1 in light, now 17.63:1.
  - Eyebrow and action labels use `#e35c63` (5.02 and 4.93:1).
  - Every action button is 44px.
  - Ask hides while the viewer is open (1397's list).
- **Lead source.**
  - One 22-item list is shared by the New Lead form and the client page.
  - Old stored spellings are mapped for display only ("Door Knocking" shows as "Door knock"; nothing is rewritten).
  - Reports count both spellings as one source.
- **Inspection checklist.**
  - Every required field carries `.cr-req` plus `aria-required`.
  - "Save and start report" focuses and outlines the first missing field and shows its message in the fixed footer.
- **Small fixes.**
  - A no-address lead saves an empty address, not ", , OH".
  - + New → Punch-out from Home opens on "— pick a job —". From a client page it opens on that job.
  - The two remaining "OK =" prompts name their real buttons.
  - The Activity feed formats dates ("Oct 29, 2026").
  - Quick Inspection, the contract action bar and the Supplement card heading use drawn icons instead of emoji.
- **Supplement Desk (`supplement.html`, stamp 1429).** The printed letter carries the letterhead: the report logo, the company line and phone the invoice already prints, the date, and the claim number.
- **Gate:** `gate_1429.mjs`, 58 checks; RED 39 on the 1428 control. `gate_1005` S3 now uses the shared spelling.

## Build 1430: navigation and shell fixes (round-1 audit, Builder G)

**Pop-up sheets: Escape, Back and navigation (#11, #22).**
- One mechanism, grown from 1341's two-form list.
- A sheet is recognised by what it is: a direct child of `<body>`, `position:fixed`, covering ≥85% of the screen, with a translucent scrim (its own, or a full-size child's).
  - Opaque full-screen views never match, so they keep `hideAllViews()` / `navRestore()`.
- The topmost sheet is closed by 1341's named Cancel, else its own Cancel / Close / ✕, else a tap on its scrim.
- **Escape:** a capture listener notes the sheet before anything else runs. A bubble listener closes it only if it is still open, so `crAsk` and the palette are unchanged.
- **Back:** closes the sheet and undoes the history step, so the page underneath never moves. This is the first `popstate` listener.
- **Navigation:** a bottom-tab or drawer-row tap closes open sheets first.

**+ New over Production (#7).**
- The bar's + New lifts `#newMenu` to `<body>` at z 9700, over the board (9500), Dispatch (9550) and the punch page (9400).
- Its forms lift above those views too.
- Task opens in place there.

**Undo toast (#23).** It clears the installed tab bar.

**Navigation (#16).**
- Switch portal opens the picker over the page you are on.
- The Front Door has a 44px ✕ and closes on Escape.
- Drawer counts count only rows the person can see.
- A heading with no visible row is hidden.
- Tools doors a non-admin can't use are hidden.

**Field accounts (#17).**
- Tapping a job on the board or on Dispatch opens its punch card (z 9560 over Dispatch). With no punch-out, it shows a neutral `crTell` `'info'` message.
- `crmNow()` treats an open Dispatch as Production.
- Quick jump is hidden for field accounts.
- Dispatch stays read-only and shows no money.

**Light desktop rail icons (#24).** Clients (people), Estimates (ruled page), Pricing (tag), Community Partners and unnamed rows (ring) get their own keyline icons. Only Leads & Jobs keeps the line stack, as in dark.

**Gate:** `gate_1430.mjs`, 85 checks. It goes RED (40 fail) on the control.

## Build 1431: the lead-source list without duplicates
Theo, 30 Oct: "Trim duplicate lead sources."

**The picker.** `CR_LEAD_SOURCES` drops Canvasser, Internet, Internet: Google and Internet: Website, going from 22 to 18. New Lead and the client page still share it.

**Stored values.** `CR_LEAD_SOURCE_ALIAS` maps old spellings for display and for Reports. Nothing stored is rewritten.
- Canvasser and Door Knocking → Door knock
- Google, Website, Internet and both Internet variants → Google / website
- Previous Customer → Repeat customer
- Non Proffit → Non Profit
- Kitty Hawk → Real-estate: Kitty Hawk

System values ("AccuLynx import", "community-bid", "Scope of Loss (email import)", "Invoice2go import") show as stored.

**Storm canvass stays.** It is one of the eight Add-project chips (999).

**Gate:** `gate_1431.mjs`, 6 checks; RED 4 on the 1430 control.

## Build 1432: the Supplement card is retired
Theo, 30 Oct: "Retire card".

**What the card was.** It was meant to sit on an insurance client's Overview. It showed the supplement status and filed vs approved dollars, and had a "File a supplement" sheet that wrote `insurance_claims` directly.

**Why it goes.** It never rendered: `#cr-sp-mount` went straight into `#tab-overview` and was never on its allow-list. The Supplement Desk (`supplement.html`) files supplements, and its mirror trigger keeps the claim's supplement columns current. The status still drives the Insurance lists.

**What was removed:**
- `cr-sp-styles`
- the card and its sheet (`#cr-sp-modal`)
- `window.CardinalSupplement` (it had no consumer)
- `supplement_notes` from the claim cache's select

**What stays.** `cr-sp-script` keeps its other job, `ensureSolCard()`, which puts the Scope of Loss card on an insurance page, along with its watcher.

**Side effects.** The scroll-lock roster goes from 17 to 16 writers, because the sheet was one.

**Gate:** `gate_1432.mjs`. `gate_1425` C/D and `gate_1429` #34 now assert that the card stays retired.

## Build 1433: the appointment sheet reads, and Ask stops covering form buttons
Found while rendering the taste-call previews. It is fixed regardless of the T3 pick.
- **Appointment row text.** The grey "who / notes" line (`.apptrow .bd small`) and the delete ✕ (`.apptrow .del`) both take `#5f6670`, at 5.80:1 on the white Forms 1 sheet. They were 3.45:1 and 2.41:1. The ✕ gets a 44px hit area.
- **Ask button.** `aiBusyScreen()` (1397's "screens with their own bottom actions") now includes `apptModal`, `leadFormModal` and `projModal`, so Ask tucks away while one is open.

**Gate:** `gate_1433.mjs`, 9 checks; RED 6 on the 1432 control.

## Build 1434: five taste picks (T2 B, T5 B, T6 B, T9 B, T10 keep #1)
Theo's picks of 1 Nov 2026, built by one builder and integrated as one build.
- **T2, the phone drawer.** It opens with Daily expanded and every other section folded, every time. `freshOpen()` returns `{daily:1}` at the closed→open edge and at load. Nothing is remembered; the rail's `cardinal.lnav.sections` is never read or written by the drawer (1115 holds). Field accounts keep their flat list.
- **T5, a signed agreement in the editor.** A line in the editor's own notice style (`data-cardinal-hint="signed"`, 12.2:1) reads "You're editing a signed agreement. Saving keeps the signed one on file as a version." It sits above the sticky editing bar and is added or removed by `setEditorStatus` (`edSignedNote()`). `serializeFrame()`, the saved HTML, the shared copy and the `/api/senddoc` attachment carry none of it, and print hides it. It shows on anything with `signed_at`, estimates included.
- **T6, the Production board's typeface.** `--pb-mono` became `--pb-sans` (the 1415 stack), with `tabular-nums` on every reference; the board's Add form follows. The four box labels' letter-spacing went .14em → .06em so "SCHEDULED" fits its 90px box at 1366px. Crew Dispatch keeps its monospace (`gate_1299` E).
- **T9, + New.** One way to start a client: "New lead" (the Lead form). The Contact entry is gone, and the production refusal message no longer offers it. The Lead form gains "Job cost (materials + labor, $)" for admins only, behind "+ More detail", saved as a number to `checklist.job_cost` (what Reports reads). `#projModal` still edits existing clients and still takes 1372's "New job for <client>". Production accounts' + New is now Task, Reminder, Punch-out.
- **T10, desktop portal switching.** The page title ("Retail ▾" → Front Door) is the one switcher. Removed at source: the `#cbCrm` pill strip (markup, CSS, `CRM_GO` handler), the rail's segmented control and its inks, and the rail's copy of "Switch portal" (`scrape()` skips it). The phone keeps its drawer row. At 901–1099px the pills used to show; that width now has the title plus the drawer row, like the phone.

**Gates:** `gate_1434.mjs`, 152 checks; RED on the 1433 control with named failures. 33 edits across 17 existing gates that asserted the old design (`patch_1434_gates.py`).

## Build 1435: Reports follow the theme, and the form sheets go dark in dark mode (T1 C, T3 B)
Theo's picks of 1 Nov 2026.
- **T1 C, Graphs & Reports.** Every `#reportsView` card and ink rule reads `var(--rpt-x, <its dark value>)`, and one light-only block on `#reportsView` defines the `--rpt-*` tokens with 557's light twin. Dark draws what 1433 drew, apart from the fixes below.
  - The 2px `#ff2740` left edge is deleted in both themes; the card's own 1px hairline shows. The 2px red rule under the Reps/Production table headings and the rule above the reviews "Whole team" row went neutral too. Red stays on the selected pills, avatars, the Google mark and the data.
  - Text under the floor on Reports: dark 14 → 0 (worst 4.90), light 8 → 0 (worst 4.61). Fixed in dark: filter placeholders, review counts, profit/loss inks. In light, money is `#1f6b4a` and new is `#8a5500`.
  - Chart ink: `#5f6670` light, `#b9bec7` dark, read from `--rpt-chart-ink` / `--rpt-chart-grid` at draw time (`rptChartInk()`). A theme flip re-inks charts already drawn (`rptReink()`, the same chart objects, `update('none')`), announced by a new document `cr-theme` CustomEvent fired from `cr-rbtheme-toggle`'s `apply()` on the edge only.
  - The 1415 What's New line now says only the Reports stat tiles lost their red cap.
- **T3 B, the eight `.projform` sheets.** One dark-only token block (`--sheet-*`, from the app's dark panel family) scoped to `:root:not([data-theme="rb-light"])`; every sheet rule reads `var(--sheet-x, <its light value>)`, so light is unchanged (328 elements × 10 properties, zero differences). The signature pad stays white. Red words in the dark sheets are `#ff7b82`. The 1299 paper-ink `.projform .chipbtn` dark rules are deleted. Fixed in passing: "Send a test alert" (1.18:1 in dark) and the insurance scope note in dark (4.19:1).
- ⚠ **A new `data-theme` value must be added to the sheets' scope**, or they go dark under it.

**Gates:** `gate_1435.mjs`, 259 checks (Chart.js 4.4.3 from `scripts/vendor/`); RED on the 1434 control. `gate_stack` is clean because 18 edited `#reportsView` rules and one theme-twin rule carry `--cr-stack` reasons (edit-in-place). `gate_stack` and `gate_1241` now refuse every `*.supabase.co` request: under `file://` a module's raw `fetch()` had reached production Supabase (anonymous reads, no writes).

## Build 1436: Sun, a third appearance (T8 C)
Theo's pick of 1 Nov 2026: a daylight appearance for working on a roof.
- **Where:** Menu → Appearance is now Dark · Light · Sun (`data-cr-appear="sun"`).
- **Storage:** the same key, `cardinal.theme.rb`, with a third value: `'0'` Dark, `'1'` Light, `'sun'` Sun. The same `apply()` and 1s sweep handle it; `setMode()` writes the choice and keeps the insurance palette on the same side (Sun counts as light there).
- **What Sun is:** the light theme (`data-theme="rb-light"`) plus `data-cr-sun="1"` on `:root`. `cr-sun-styles` (generated by `sun_css.py` from the covered screens' own CSS) darkens each text colour, keeping its hue, until it clears **7:1** on its real grounds, and steps weight one notch (400→600, 600→700, 700→800, 800→900). The Text size ladder moves one step up in place (1.15 / 1.30 / 1.45), and the user's own Text size still applies on top. Bars, dots and spines keep their bright colours.
- **Default:** a production or field account (`isProductionUser() || isFieldUser()`) with nothing stored opens in Sun; nothing is written to storage. Applied at sign-in before Production opens, and at parse time for warm starts. A stored Dark or Light always wins. Admins and reps are unchanged (Dark). The header switch flips Dark ↔ Sun for those accounts and Dark ↔ Light for everyone else.
- **Covered screens, measured at 0 text under 7:1:** Production board, day sheet, calendar, box list, Punch & Repairs, the punch card, Crew Dispatch, the drawer and left nav, the tab bar, toasts, the `crAsk` sheet, the desktop header — as Scottie and Curtis at 390 and 1440, including at Sun + Larger (zoom 1.45) with no sideways scroll. Other screens get plain Light plus the size step.
- **On desktop in Sun,** the four Production boxes are 2×2 up to about 1700px, then four across, so their labels do not clip.
- **Fixed for everyone:** the day sheet in Light (`#cr-pb-modal` never got the light tokens; the date was 1.02:1), and Crew Dispatch at Text size Large/Larger (a tapped day over-scrolled; the "Needs a crew" tray ran ~47px off the edge).
- ⚠ **Sun shares `data-theme="rb-light"`**, so 1435's dark sheets (`:root:not([data-theme="rb-light"])`) stay paper under Sun, and the Reports charts' `cr-theme` event does not fire on Light ↔ Sun (same ink).

**Gates:** `gate_1436.mjs` (with `rig_1436.mjs` / `probe_1436.js`), 90 checks; RED on the 1435 control. `patch_1436_gates.py`: `gate_1230`, `1176`, `1181` and `804` counted the Appearance row as two buttons; it is three.

## Build 1437: the Clients bar's portal chips wrap (found by the 1436 Sun sweep)
- **What:** `#cdCrmBar`, the phone's All / Retail / Claims / Community filter at the bottom of Clients (the only way to filter the directory by portal on a phone; hidden ≥1100px by `body.cr-lnav-on`), now `flex-wrap:wrap`. A row that fits is unchanged; one that does not becomes two centred rows.
- **Why:** it was a centred, nowrap strip with a hidden scrollbar. A centred flex row that overflows spills off **both** edges, and a scroller cannot scroll to a negative offset, so the left spill was unreachable. At 390 on 1436: Normal with three-digit counts put "All" 7px off the left; Large and Sun 14px (36 with three-digit counts); Larger 41px (66). 1435 is identical at Large and Larger. Sun inherits it through its size step.
- **Convention:** the same one-declaration fix 984 and 993 applied to the app's other hidden-scrollbar strips. 993 recorded this bar as clean because the fixture's single-digit counts were the one case that fitted.
- **List clearance:** `.cd-wrap` bottom padding 120 → 160px, so the last client still ends above a two-row bar (62px tab bar + ~81px), including where the footer is hidden.

**Gates:** `gate_1437.mjs`, 30 checks across Normal / Large / Larger / Sun × fixture and three-digit counts. It is RED on 1436 with 14 failures.

## Build 1438: the Production boxes go four across only where their labels fit
- **What:** the board's four boxes (Needs ordered / Ordered / Scheduled / Punch-outs) are 2×2 on desktop until the screen holds four readable boxes: **Normal ≥1366px, Large ≥1600, Larger ≥1800**. A phone is 2×2, as before. Sun keeps its own 1700 / 1950 / 2200 rules (1436), which outrank these.
- **Why:** two desktop twins (`body.cr-lnav-on`, and the 767 `@media (min-width:1100px)` twin) forced 4-up from 1100px at any width. Measured as Curtis on 1437, a label was cut at Normal 1100–1280 (all four labels at 1100), at Large up to 1440, and at Larger up to 1600. Builder S recorded it during Sun and left it alone.
- **How:** both twins' `.pbtiles` 4-up declarations are deleted. Three width-gated rules, one per Text size step, replace them. A media query sees the unzoomed viewport, so the threshold is per step, the reasoning Sun's rules already record.

**Gates:** `gate_1438.mjs`, 98 checks. They cover no label cut and the promised column count at 11 widths × Normal / Large / Larger (and Normal light), Sun's columns identical to 1437, and the phone. It is RED on 1437 with 44 failures. `gate_1434`'s font comparison pins the reference's tile grid on both trees, so it keeps measuring only the font.

## Build 1439: documents, contracts and invoices (round-1 leftovers, re-checked on 1438)
- **Emailed and printed contracts carry no editor hints.**
  - The yellow [prompts], "— select —" boxes and "Tap a box to check it" become blank lines in the emailed attachment (cleaned in the app before the POST, mirroring share.js's 1427 clean-up; marked KEEP IN SYNC) and in print.
  - A field the rep filled is never touched, and no agreement row is removed. The saved copy is never changed by a print.
- **Figure captions renumber with their headings** when empty sections are hidden, on the share page (`api/share.js`) and in the app print. `restorePrintMarks` puts the originals back.
- **Printed invoice:**
  - No INVOICE STATUS box; PAID IN FULL and the payment history still print.
  - $0.00, not −$0.00.
  - Terms no longer starts its own page, so it prints on 2 pages instead of 3.
- **Roof Options and estimates:**
  - Roof Options with up to three choices prints on one page.
  - The closing company line keeps with the block above it.
  - `--faint` is #6b6b6b, raised from 3.45:1 to 5.33:1.
- **Editor:**
  - After a successful Email to client the chip reads SENT, and estimates read DRAFT instead of UNSENT.
  - The back chip names the PO above 760px.
  - On a phone, Client signature moves from More to the main bar.
  - Signing shows one "Signed — buyer" toast instead of "Saved" plus "Signed".
- **Contracts tab:** Upload signed contract is the outline button (Buttons A), signed rows no longer offer Mark sent / unsent, and the intro is shorter by cutting repetition only.
- **Phone fixes:**
  - The client document's label column is full width.
  - The invoice editor's Bill To table fits 390px.
  - Commissions' Owed table shows Net and hides Draws.
- **Home and Estimates:**
  - The Activity Count strip reads "All Boards, Last 30 Days".
  - The empty Estimates tab names Blank estimate.

**Gates:** `gate_1439.mjs` (with `gate_1439_seed.js` and `gate_1439_report.html`), 74 checks; RED on 1438 with 45 failures. `gate_1069`, `gate_781` and `gate_1204` updated for Client signature moving out of More.

## Build 1440: phones, field and forms (round-1 leftovers, re-checked on 1438)
- **Crew Dispatch at 390:**
  - The crew name gets 73px of its chip (was 39). It breaks only at spaces.
  - Below 1100px the grip sits under the name, and its tap area stays 46×46.
  - The "1 open" badge sits inside the crew pill.
  - Below 600px the week label reads "Nov 1–7".
  - At zoomed text the Map button wraps to a second row. Desktop is unchanged.
- **Production home:**
  - Production accounts get no "<" on the home pane; it did nothing. The calendar pane keeps its working 44×44 back.
  - Field accounts get Crew Dispatch across the full row.
- **At Large, Larger and Sun:**
  - The Punch & Repairs tabs wrap instead of cutting labels.
  - The client profile's contact buttons drop to their own row, so the name keeps its width.
- **New Lead:** Lead Source is above the "More detail" fold. A refused save scrolls to the field, focuses it and prints the error beside it, at 7.6:1 dark and 5.45:1 light.
- **+ New → Punch-out** lists every job that is not Lost, in-flight first, with nothing preselected.
- **Appointments:**
  - Inputs are 44px.
  - Rows read "Nov 3, 2026 · 10:30 AM".
  - The Schedule Board names the client once.
- **Smaller fixes:**
  - Tapping an estimate's × opens only the discard sheet.
  - The Leads list pads for the Ask button.
  - The Resource Library's floating buttons stack in one corner, and the app's Ask hides as the Library opens.
  - The inspection empty-photos note spans its grid.
  - Skip checklist → Start without AI no longer asks again.

**Gates:** `gate_1440.mjs`, 246 checks, RED on 1439. `gate_1416`, `gate_1434`, `gate_782` and `gate_1005` were updated for the removed home-pane back and for Lead Source above the fold.

## Build 1441: menus, icons and questions (round-1 leftovers, re-checked on 1438)
- **One drawn icon per place:**
  - The drawer has no emoji rows left (7 → 0):
    - Community Hub = houses
    - Partners = group
    - Prospective = funnel
    - Owner Console = scales
    - Line Item Library = box
    - Health Check = alarm
    - Self Check = pulse
  - No two rows share a glyph in Retail, Community, Insurance or for Curtis.
  - The banner's Production and Tools menus use the same glyph for the same place.
- **Emoji removed from:**
  - the Library's table of contents and its Manage / Ask / File buttons;
  - the "+ New contract" rows;
  - the profile Appointments rows;
  - the "Job completed" question;
  - the day-sheet title and Type options;
  - the punch search.
- **Tools for a rep:** Reports and Settings are admin doors, so a rep sees 10 doors, matching the drawer. An admin still sees all 15.
- **Self Check:**
  - The rep's row sits with Team Feedback instead of under the build stamp.
  - A run no longer adds history entries, so Back afterwards lands on home.
- **Questions:**
  - Every fixed-text question names its action instead of "Continue" (24 → 0).
  - The stage arrow offers "Advance".
  - Five sheets that already said the action cannot be undone use the red danger button: Reset now, Delete permanently, Throw away, Discard and ask again, Sign out anyway.
- **Smaller fixes:**
  - The day sheet's rows start with their kind.
  - The punch search hint reads "Client or PO #" and fits at every text size.
  - Rail rows, the header + and the Community job-menu tiles use the app font, not Arial.
  - Three success toasts show as success.
  - The rep's hidden admin rows stop re-writing themselves while idle (15 writes in 4.5s → 0).
- **Pressed toggles in the drawer** follow the portal: insurance red, community green, production amber, sales red. **Retail stays red;** the rail's slate blue for Retail is held for Theo.

**Gates:** `gate_1441.mjs`, RED on 1440. `harness_ar1107` accepts any drawn glyph on the Invoices & AR row.

## Build 1442: desktop layouts (round-1 leftovers, re-checked on 1438)
- **Clients directory:** the three portal columns start at 1280px wide instead of 1600.
  - At 1280 the page goes from 5,668px to 3,858px tall.
  - The per-card portal tag is hidden inside a column; the flat list keeps it.
  - One helper, `cdColsWide()`, sets the line for the render and the resize listener: 1280 × the root zoom, capped at 1600. So Large and Sun switch at 1472, and Larger stays at 1600.
- **Client profile:** the two-column layout (923 / 1354 / 1355) and `CardinalJobPay.cols()` switch at 1280.
  - Insurance profiles get the two columns too: money cards and the Job Menu on the left, the rest on the right, and the claim strip a full-width band above.
  - At 1920 an insurance profile goes from 4,807px to 3,654px tall.
- **Cardinal Truth hub:** it fills the space beside the rail. Its column is capped at 1400, where it was held to 840 from 1100 up.
- **Invoices & AR and Owner Review:** they start beside the rail instead of covering it, and the rail is clickable again. AR row buttons are sized to their label (at least 44px tall) instead of 960px bars.
- **Schedule Board:**
  - The month grid starts at 1280 (Large and Sun at 1472; Larger keeps 1600).
  - Below 1600, the day panel and cockpit sit under the calendar.
  - Every chip names the client and has a tooltip.
- **Smaller fixes:**
  - Reports' seven numbers lay out 4 + 3 instead of 5 + 2 or 6 + 1, and 7 across at 1920.
  - Home Activity folds one person's same-day bookings into one row. The full feed and History keep every row.
  - Clients cards and Owner Review rows lift under a mouse; Pipeline cells get the Leads hover ground.
  - The insurance profile's Google Reviews card is white in light (text 5.61:1).
  - The A/R status pills use the shared set, so they are dark in dark mode (ink 8.3–8.8:1). Light is unchanged.
  - Hub stat tiles: two tiles get two tracks, and the label no longer spills out of the card.
- **Not done:** sticky rails (P09.03). The Quick Inspection capture bar would sit 63px under the tab bar on a phone, so the bar needs a tab-bar offset first.

**Gates:** `gate_1442.mjs` (with `gate_1442_seed.js`), 149 checks, RED on 1441. `gate_791`, `gate_794` and `gate_1375` were updated for the 1280 line.

## Build 1443: accessibility and sheets (round-1 leftovers, re-checked on 1438)
- **Tap areas (44px floor, measured on the hit area):**
  - The document editor's Back chip is a real `<button>`, with a 46px hit area. The pill looks the same.
  - Open full claim is a button (15 → 47px), and tapping the claim card opens the claim, once.
  - Partner buttons 31 → 45px; the punch card's + Add 29 → 45px.
  - Remember me 23 → 47px; Forgot password 17 → 47px.
  - The punch search 24 → 46px; the document title 34 → 44px.
  - The stage band's ⋮ is `<button aria-label="More stage actions">`, 44×44. It no longer covers the forward arrow.
- **Faded numbers are solid muted inks** (opacity removed):
  - Production out-of-month days use `--pb-mut`.
  - Community zero counts use `--ccm-dim`.
  - The Clients bar "All" and portal counts use `--rbe-mute2`.
  - Every one is ≥5.1:1 in dark, light and Sun.
- **Keyboard:**
  - The top bar items, the home Recent leads / Today / Gone quiet rows, the A/R card (admins) and the Clients card bodies are role=button tab stops.
  - One delegated Enter/Space handler serves every role=button. That also wakes four older role=button controls.
  - The seven `.projform` modals, the estimate builder and its Preview are role=dialog with aria-modal.
  - One shared focus trap keeps Tab inside whatever sheet or dialog is on top. New Lead's 45 Tabs went from 21 escapes to 0, and the estimate builder's 40 Tabs from 40 to 0.
- **Names:** these controls now have accessible names: the Leads search and sort, the Clients sort, the job menu, the Quick Inspection address, the estimate title, the New Lead phone and email, the four calendar arrows and the Estimates sort. axe `select-name` at 1280 goes 5 → 0.
- **Sheets:**
  - Escape closes the Ask sheet. Back closes it and the page stays put (`crSheets()` now looks inside `#cr-ai-root`).
  - Escape closes Self Check, except while a run is in progress.
- **Desktop top bar is 3px taller (42 → 45px).** Above 900px the bar sits flush between 44px controls, so a hit pad would have taken a pixel from each neighbour. The items grew to 44px instead. The phone bar is unchanged.

**Gates:** `gate_1443.mjs`, 108 checks, RED on 1442.

## Build 1444: the insurance side is called Insurance (Theo's pick for question C)
- **One name.** Before, the insurance side was:
  - "Cardinal Truth" on the Front Door, in the menu, on its home screen and in the quick-jump list;
  - "Insurance" in the header;
  - "Claims" on the Clients directory.
- **Every visible label now reads Insurance:**
  - the menu row;
  - the Brief's row and the portal picker's description;
  - the hub heading, its section menu's label and its Back buttons;
  - the quick-jump palette;
  - Self Check's step and control names;
  - the Clients directory's chips, columns and filter rail.
- **Unchanged on purpose:**
  - the ids, classes, `data-nav` keys and function names (`cardinaltruth`, `showCardinalTruth`, `#cardinalTruthView`, `.cr-cth`, `viewing-cardinal-truth`);
  - source comments;
  - the What's New history.
- **The "Claims" pill that opens the claims list keeps its name.** That is the list, not the department.
- **Still reads oddly:** on a desktop, the menu's "CRMs" heading holds a single row, now "Insurance". The heading was not part of the question.

**Gates:** `gate_1444.mjs`, 17 checks, RED on 1443. `gate_1401` opens the hub by the menu row's new name.

## Build 1445: punch-out photos, several at a time, and they arrive (12 Nov 2026)
Theo, on Scottie's phone: "it's one photo at a time and it doesn't even show up."
- **A photo slot or Take photos opens the app's own camera.** This is `CardinalMultiCam`, built for the job album at 1229. You shoot several, then tap Upload once. If the phone has no camera API, or the user picks "Use the phone camera instead", the phone camera opens and returns one photo.
- **Add photos from phone** sits under the slots, and **From phone** sits in the gallery. Both take several photos from the library at once.
- **Every punch-card file input is in the page now.** The old `pickPhoto` made its input with `createElement` and never attached it, and iPhone Safari can drop a detached input while its camera is up (BUG_CLASSES 106). The card's **Add receipt** camera had the same fault and is fixed too.
- The card says **"Uploading N photos…"** while it works.
- **A save in flight no longer drops photos.** `save()` returns early while another write is in flight, so a photo that finished uploading during a step tick was dropped silently. `attachPhotos` now waits for that write to finish.
- **A batch lands on the punch-out it was taken for.** If the card has moved on, or its save was refused, the photos are appended on the server, the same way the offline flush does it.
- **Photo prep:** every photo still goes through `photoPrepFile` (1600px, no EXIF/GPS). With no signal it is still held in the offline outbox (866). `CardinalSolUpload.prepare` is off this path: it belongs to the scope reader, and it sent a large photo to `scopes/`.
- **`CardinalMultiCam.open(opts)` gained a target mode,** `{ key, room, onUpload, native }`. The shots go to the caller, and the album's Section picker is hidden. `open()` with no target is the album, unchanged.
- **Unchanged:** the five-photo close rule and the slot labels.

**Gate:** `gate_1445.mjs`, 34 checks, RED on 1444. It runs as Scottie in real Chromium with a canvas camera. Section J runs as an admin and proves the job album's camera still runs album mode.

## Build 1446: Production's sky (12 Nov 2026)

**Where:** `cr-pb-styles` / `cr-pb-script`, home pane. `skyHtml()` wraps the title row; `skyMount()` runs after every home render and from `open()`.

- **Sky by the clock:** dawn 5–9, day 9–16, sunset 16–20, night 20–5 (`skyKey()`). The sun or moon sits on an arc for the hour.
- **Weather from `CardinalWx`:** rain/storm → rain, snow → snow with a drift, cloud → clouds, plus a forecast chip.
- **Once-a-day rise:** localStorage `cr-pb-sky` holds the day it last played.
- **Costs nothing when unseen:** the loop stops when closed, on another pane, hidden, scrolled away or under reduced motion.
- **The board below keeps Dark / Light / Sun.** The banner gradient is the approved exception to "no gradients" (see the build log).

**Gate:** `gate_1446.mjs`, 19 checks, RED on 1445; in `gate_chromium`.

## Build 1447: Production's sky, the hour and the bar (13 Nov 2026)

- **`CardinalWx.loadHours()` / `hours()`:** today's hourly rain chance, plus the temperature now (°F). Cached 30 min under `cr-wxhours`.
- **The sky chip:** "44° · Rain from 2pm". The sky shows the weather at the current hour.
- **Sticky bar `#cr-pb > .pbstick`:** the date, today's words (shared `todayBits()`) and + Add. It appears once the sky scrolls away.

**Gate:** `gate_1447.mjs`, 15 checks, RED on 1446; in `gate_chromium`.

## Build 1448: Crew Dispatch rain flag (13 Nov 2026)

- **What:** a booked job on a wet day wears the day's `CardinalWx.flag()` ("Rain 80%" / "Storm 70%" / "Snow") and a `--disp-wx` outline.
- **Where:** `cr-disp-script` `jobChip(w, s)`.
- **Not built:** the "suggest the next dry free day" sheet (option B).

**Gate:** `gate_1448.mjs`, in `gate_chromium`.

## Build 1449: Color Studio door (13 Nov 2026)

- **What:** a Job Menu **Color Studio** tile, shown to the Showroom owner (Theo) only, that opens `showroom.cardinalroster.com/workspace.html?open=experience` in a new tab. Overridable with `window.CR_COLOR_STUDIO_URL`.
- **Not in The Appointment** (homeowner-facing).
- **Door B (per-client house link)** is pending on the Showroom side.

**Gate:** `gate_1449.mjs`.

## Build 1450: obsidian instead of navy (13 Nov 2026)

- **What:** dark retail's navy (535 / 1283–1288) is now obsidian (Theo's pick A):
  - page `#09090C`, rail/header `#0B0B0E`, panel `#15161C`, raised `#1C1D24`, line `#24242C`
  - neutral inks
  - the content boxes wear 545's obsidian face: top-left sheen, `#24242c` edge, raised on a real shadow
  - same layout, same drawer
- **Where:** the 1283–1288 block, `cr-navy-styles` (token rule `--bg`), `cr-lnav-a-styles`, `cr-nvl-styles` (the face rule is the last rule in it).
- **Not touched:** light mode, Claims, Community, Crews, Production and Dispatch.

**Gate:** `gate_1450.mjs`.

## Build 1451: Punch — Ready to close, and the pinned Close button (13 Nov 2026)

| Piece | What |
|---|---|
| Ready to close (list) | `plReady()` / `plReadyBy()` in `cr-punch-script`: open + last flagged comment is `askclose`. Its own group after Needs follow-up, a headline count, a rail row (`data-pufocus="ready"`) |
| The dock (card, phones) | `.pkdock` in `cr-pk-script`, fixed bottom under 900px, holds `closeHtml(false)`; the in-flow button of an open card hides there |
| Told-Curtis receipt | `askedCloseEntry()`; crew sees "Curtis has been told", not a second button |
| Empty checklist (crew) | "No steps on this one — Curtis adds them…" |

**Gate:** `gate_1451.mjs`.

## Builds 1452–1455: the rest of the Punch audit (13 Nov 2026)

| Build | Piece | Where |
|---|---|---|
| 1452 | `save()` waits and returns true/false; refused messages go back in the box | `cr-pk-script` |
| 1452 | "Could not load…" + Try again (`data-pureload`), list and client page | `cr-punch-script`, `cr-pp-script` |
| 1452 | `slotMap()` — photos keep their named slot | `cr-pk-script` |
| 1453 | Punch & Repairs everywhere a person reads it (the app header keeps "Punch"); `kindName()`, `kWord()` | several |
| 1453 | `lateHtml()` on the card, `ppState()` on the client page, "N late" on Production's tile | `cr-pk-script`, `cr-pp-script`, Production |
| 1454 | Assign sheet: 6 days, other date `#puAsgDate`, time `#puAsgTime`, per-day stops | `cr-punch-script` |
| 1455 | `#cr-pk.side` desk panel, Escape, `PU.sort` / `plSorter()`, ultrawide table from 1900px | `cr-pk-script`, `cr-punch-script` |

**Gates:** `gate_1452.mjs` … `gate_1455.mjs`.

## Build 1456: Punch & Repairs in obsidian, with the hammer art (13 Nov 2026)

- **What:** look A — obsidian cards for the list rows, the punch card's sections and the client page's punch rows; no coloured tab caps; sentence-case labels; a faint dotted hand holding a framing hammer behind the list.
- **Where:** `<style id="cr-punch-obs-styles">`; the image is `punch-art-hammer.jpg` at the repo root.
- **Scope:** dark retail only. Light, Claims and Community unchanged.

**Gate:** `gate_1456.mjs`.

## Build 1457: the 5-photo lock, switchable (13 Nov 2026)

- `PHOTO_LOCK` (currently **false**) and `photosNeeded()` in `cr-pk-script`. Off: bosses close without photos; the crew still needs five to tell Curtis. On: five for everyone, as before.

**Gate:** `gate_1457.mjs`.

## Builds 1458–1461: Punch follow-ups (13 Nov 2026)

| Build | Piece | Where |
|---|---|---|
| 1458 | Home health line `#kpPunchHealth` (`CardinalPunchStrip.health`) | `cr-punch-script`, `cr-punchstrip-script` |
| 1459 | "Tomorrow ›" on past-due rows (`plTomorrow`, `data-putomorrow`); buzz on a day change (list and card `notifyMoved`) | `cr-punch-script`, `cr-pk-script` |
| 1460 | Conflict check for `steps` / `truck` (`SNAP_KEYS`, `_snap`, in `update()`) | `cr-punch-script` |
| 1461 | Needs-assigned box: oldest three + Show all (`PU.qAll`, `data-puqmore`) | `cr-punch-script` |

**Gates:** `gate_1458.mjs` … `gate_1461.mjs`.

## Builds 1462–1464: punch polish (14 Nov 2026)

| Build | Piece | Where |
|---|---|---|
| 1462 | Card text 13px / labels 12px; light On site bar | `cr-pk-read-styles` |
| 1463 | `CardinalPunch.flash()` after + New; `.pu-flash`; form `aria-label`s; placeholder colours | `cr-punch-script`, Production's add sheet |
| 1464 | Wider `match()` haystack; centred desk dialogs from 1100px | `cr-punch-script`, `cr-punch-styles` |

**Gates:** `gate_1462.mjs` … `gate_1464.mjs`.


## Builds 1465–1470: the client profile audit (14 Nov 2026)

| Build | Piece | Where |
|---|---|---|
| 1465 | Stage ⋮ menu styled (`#msDrop`, 44px, Mark Lost last); Mark Lost asks first; Advance/Mark Lost/Reopen via `crStageDefer` (Undo); `setStage(…, opts.lostReason)`; `.ackv` inks themed; Orders card `--rbe-bg2` + `.cr-matord-*`; `.crjp-bal.zero` | main block, `cr-jobpay` styles |
| 1466 | Field job sheet `#cr-fjob` (`fjOpen`) from `crFieldJob`: address, Directions/Call/Text, Install photos, punch items | main block, `cr-fjob-styles` |
| 1467 | Status line `#dbStatus` (`crStatusLine`) under the band; `crConBadge`; Orders/Work Orders badges; `order:1` + `STAY` | main block, `cr-jobpay-script` |
| 1468 | Job Menu: Sell / Build / Close (`.jasect`); glyphs `changeorder`, `review`, `install`; Files note | main block |
| 1469 | Dark twins: message box, Appointments form/inputs (`.ap-lbl`), Checklists cards; one "← Back to client profile" (`.btn.dark.tabback`); emoji removed | main block |
| 1470 | Desk Text link (`.hsms`); ultrawide 2100px; History count + last touch; Color Studio ↗; punch flags #ffb4a0; 44px folds / appointment ✕ | main block, `#ppPage` styles |

**Gates:** `gate_1465.mjs` … `gate_1470.mjs`.


## Build 1471: the ultrawide side panel (14 Nov 2026)

| Piece | Where |
|---|---|
| `crSplitTab()` + `#projectView.cr-split` grid at ≥2200px: overview left, the opened section right; resize listener | main block (`showTab`), `cr-…` styles beside 1470 |

**Gate:** `gate_1471.mjs`.

## Builds 1472–1477: Production, the six fix groups (14 Nov 2026)

| Build | Piece | Where |
|---|---|---|
| 1472 | Crew Dispatch bookings are build days: `loadWos()`, `schedFor` / `eventsFor`, Crew tag, Book crew / Move crew → Dispatch armed (`armPid`), Back returns (`openedFrom1472`) | `cr-pb-script`, `cr-disp-script` |
| 1473 | job sort (late, soonest, undated, Completed), `pbWhen1473` build line, Needs a date = every undated job, past due / Punch closed | `cr-pb-script` |
| 1474 | phone landing order (flex column < 1100px), `myDayHtml()` for a field login, office tiles hidden for him | `cr-pb-script` + its styles |
| 1475 | `prodCtx1475()` → Production head + Home back to Production; Crews `open({from})` / "‹ Production"; one name; + Punch item | header block (`crmHead`, `goHome`, `hideAllViews`), `cr-crew-script`, `cr-pb-script` |
| 1476 | Dispatch: Production's sans, sentence case, desk shell (`body.cr-lnav-on #cr-disp`), 2160 on ultrawide; full calendar 2160; home month names on a desk | `cr-disp-styles`, `cr-pb` styles + `homeMonthHtml` |
| 1477 | sky text wash in rain / night snow; 44px tick pad; 44px filter chips; Dispatch keyboard (`role=button`, Enter/Space) | `cr-pb` styles, `cr-disp-styles`, `cr-disp-script` |

**Gates:** `gate_1472.mjs` … `gate_1477.mjs`.

## Build 1478: one Production in the menu

| Piece | Where |
|---|---|
| Daily's `#cr-nav-production` steps aside in the Production portal (inline + `data-cr-pohid`); the rail opens the Production section on entry (`openSection1478`) | `cr-menu-script` → `syncPortalSections()` |

**Gate:** `gate_1478.mjs`.

## Build 1479: Crew Dispatch stays open under the work-order picker (desk)

| Piece | Where |
|---|---|
| `toPicker1479(proj, preset, pid)` — the one door from Dispatch to `openWorkOrderPicker()`; desk (`body.cr-lnav-on`) keeps Dispatch open and reloads it when `#tskModal` hides; phone closes first as before | `cr-disp-script` |

**Gate:** `gate_1479.mjs`.

## Build 1480: the Punch search hint fits at every text size

| Piece | Where |
|---|---|
| `puHintFit()` — long hint where it fits, "Client or PO #" where it would be cut; runs on open and on resize | Punch & Repairs block, beside `openPunchView()` |

**Gate:** `gate_1441.mjs` H.

## Gate tooling (15 Nov 2026)

| Piece | Where |
|---|---|
| `gate_env.mjs` — Playwright, Chromium, the scripts folder and the app, for any machine (`PW_CORE`, `PW_CHROMIUM`) | `scripts/` |
| `window.__MOCK_COPY_READS__` — the mock returns copies of rows, as a database does (opt-in: `true` or a table list) | `e2e_mock_supa.js` |
| `GATE_NOW=2026-11-15T15:00:00` — pins the browser's day in gates 1472–1479 | each gate |
| per-gate `timeout` in a `GATES` entry | `gate_chromium.mjs` |

## Gate tooling, continued (15 Nov 2026)

| Piece | Where |
|---|---|
| `gate_chromium.mjs --shard i/n` — every n-th gate from the i-th; CI runs `chromium` as a three-job matrix | `scripts/`, `.github/workflows/check.yml` |
| `gate_chromium.mjs --only a,b` — just these gates (applied before `--shard`) | `scripts/gate_chromium.mjs` |
| a `GATES` entry's `args` (positive arguments; `[]` = the gate's defaults) and `break.file` (break a file under `api/`; its folder is copied) | `scripts/gate_chromium.mjs` |
| `gate_env.mjs`: `url(p)` for `import()` on any OS, `EXE`, `REPO`, `PW_JS`; Playwright loaded lazily | `scripts/gate_env.mjs` |
| `MOCK_COPY_READS` honoured by `gate_1403_lib` as well as `gate_1400_lib` | `scripts/gate_1403_lib.mjs` |
## Build 1481: Sun clears 7:1 on the Production day sky and the punch card

| Piece | Where |
|---|---|
| Sun's day-sky inks (`--sky-ink` #000, `--sky-ink2` #05101c; never over rain) | last stylesheet, `/* 1481 */` block |
| Sun's Close button green `#0f5c36`; the On site band's three inks | same block |

**Gate:** `gate_1481.mjs`.

## Build 1483: the Assistant reads measurement reports (21 Nov 2026)
Theo, about a Roofr report filed on a job: "Can you have this ai read measurements". Before this the Assistant could see the file row in `inspection_reports` (its title and when it was filed) but never the file, so it asked for every number to be typed in.

- **`read_file` is a new tool in `api/assistant.js`.**
  - **What it opens:** one PDF filed on a job, meaning an `inspection_reports` row titled "File: …". That covers Roofr, Hover and EagleView reports, insurance scopes and signed paperwork. The PDF goes to the model as a `document` block, and Claude reads it natively.
  - **How it reads:** the row through PostgREST, and the bytes from Storage's authenticated route in `job-files`, both with **the caller's own token**. RLS and the bucket policy decide, exactly as for `db_select`.
  - **Old files** that carry their bytes inline as a data URL (423 of 457 file rows today) open the same way.
  - **Limits:**
    - **PDFs only:** photos are refused before download, so a customer photo is not sent from here.
    - **Size:** 12 MB a file and 20 MB a question.
    - **Shape:** the bytes must start `%PDF-`; a uuid id only; `job-files` only.
- **The rules now say:**
  - measurements already entered are in `projects.checklist.meas`;
  - when those are empty and a report is filed, read the report instead of asking;
  - quote the numbers as the report states them, and never round or fill one in.
- **Who:** Theo and Joan, as before. Nothing is written by the tool.
- **Cost, roughly:** a 10–20 page measurement report is tens of thousands of input tokens per read, about $0.10–$0.30 at Opus 5.5's $4 per million.

**Gate:** `gate_1483.mjs`, 15 checks: server only, with a stub SDK and a fake Supabase. It is RED on main's `assistant.js` (1 passed, 14 failed) without crashing. `gate_1327` is GREEN, 11/0.

## Build 1484: the Assistant for one sales rep, on their own jobs only (21 Nov 2026)
Theo: give a named sales rep the assistant "but make sure he can only see his clients".
- **Who:** `PEOPLE` in `api/assistant.js` gains one entry with `sales: true`, and `AI_PEOPLE` in `cr-ai-script` gains the same login so the Ask button draws for them. Every other rep still gets a 403 ("The assistant is not turned on for this login"; it no longer names Theo and Joan). `gate_1484` J7 asserts the two lists name exactly the same people.
- **Fence 1, tables:** a sales person's `tablesFor()` is `SALES_TABLES` only: projects, appointments, estimates, inspection_reports, document_versions, contracts, collections, commissions, draws, insurance_claims/payments/supplements, claim_notes, claim_upgrades, punch_items, project_photos, plus the shared pricing_items, materials, oc_colors and team_profiles. A read of anything else is refused before a request is built.
  - Left out on purpose: crews and everything crew (rates, pay, work orders), community partners, properties and contacts, carrier adjusters, payment reminders, audit history, owner tables.
  - ⚠ **Community partners are fenced by this list, not by RLS.** `community_partners_read` is `true` for every staff login, confidential partners included; the app masks those in `prospects()`, and this route would not.
- **Fence 2, RLS:** every read and every file goes out with the rep's own token, as for Theo and Joan. Measured 21 Nov in a read-only transaction signed in as the rep: 6 jobs of 331 visible. Every job-keyed table returned 0 rows on a job outside those 6. The job-files storage policy reads through `projects`, so `read_file` is fenced the same way.
- **Writes:** a rep may propose changes only to `SALES_WRITE` (projects, appointments, punch_items, claim_notes), never a delete. The tool schema offers only those tables and `insert`/`update`, and `cleanProposals()` drops anything else with a reason. Money, the price list and the reference lists are read-only for a rep. Approve still applies with the rep's own session.
- **Prompt:** the per-person system line tells the model it sees only that rep's jobs, that every total covers their jobs only, and to say something is not available rather than guess.
- **Gate:** `gate_1484.mjs`, J1–J7, server plus the browser list. It is RED on main at 1483 (1 passed, 6 failed) without crashing. `gate_1327` gained B1b, a real render showing the button for the rep; it is RED on 1483. `gate_1327` and `gate_1483` are GREEN.

## Build 1485: Jerry Wamsley on the roster, and tagged @handles (23 Nov 2026)
- `TEAM_ROSTER` entries may carry `tag`, an @handle. A tagged member answers to the tag or the last name only, never to the first name or the email prefix. Use it for anyone whose first name another member shares.
- **Jerry Wamsley** (`jerry@jerrywamsley.com`, sales) is on the roster as `@wamsley`, and **Jerry Vera** is `@vera`. "@jerry" reaches nobody, and the line under the box says so before Send.
- The chip rows in the job thread, the punch card and the punch page show the tag (`@Wamsley`, `@Vera`).
- **Gate:** `gate_1485.mjs`.

## Build 1486: every note shows its date and time (23 Nov 2026)
- Theo: "When writing notes can you make a time and date stamp ?"
- `noteStamp(iso)` (main block, beside `timeAgo`) prints **"Nov 23, 2026 · 4:12 PM"**. It returns `''` for a missing or bad time, never "Invalid Date".
- It is used everywhere a note is read:
  - the job's Communications thread (`renderChat`)
  - the job list's preview pane (`renderLjPane`)
  - the punch card's discussion (`cr-pp-script` `threadHtml`)
- Each note already stored its exact time (`at`, set by `sendChat`). The screens just drew it as "3h ago", or as "Nov 5" with no time or year.
- The punch page already showed date and time (`fmtTime`) and is unchanged. `timeAgo` stays on the activity feed, history and "last activity" chips, because those are not notes.
- **Gate:** `gate_1486.mjs`.

## Build 1487: Jerry Wamsley on his work email (25 Nov 2026)
- Theo had me create the Workspace mailbox **jwamsley@cardinalrenovations.net**, then said "Yes" to switching his CRM email to it.
- His sign-in (since 18 Nov), `team_profiles` row, leads and push device were already on jwamsley@. Two hardcoded lists still named `jerry@jerrywamsley.com`:
  - `TEAM_ROSTER` (Reassign, the new-lead rep picker, `rptRepName`). Picking him there assigned a job to an address nobody signs in with.
  - `AI_PEOPLE` (the Ask button) and `api/assistant.js` `PEOPLE` (the server). He couldn't use the Assistant from build 1484.
- Both now carry jwamsley@; he is still tagged `@wamsley`.
- The "type more" hint under the composer also matches a member's real first name now, so "@jerry" still says it fits 2 people (Vera, Wamsley) and doesn't offer Vera alone.
- `api/_staff.js` still lists the old off-domain address. jwamsley@ is staff by its domain.
- **Gate:** `gate_1487.mjs`. gate_1485, gate_1484 and gate_1327 now use the new address.

## Builds 1488–1490 (27 Nov 2026, built on the Mac, checked and shipped from the PC)
| Feature | Where | Notes |
|---|---|---|
| **Recent leads: Newest / To call** (1488) | Home → Recent leads, `#kpLeadSeg` | To call = the login's own retail Lead-stage jobs, oldest untouched first (the later of `stage_since` and the newest comment), with days, town, PO and a Call link. Remembers the choice in sessionStorage. |
| **Read crew invoice + originals** (1489, 1490) | see the job-costs table above | |

## Build 1492 (27 Nov 2026): crew invoices and the checks that paid them
| Feature | Where | Notes |
|---|---|---|
| **Crews › Invoices tab** | Crews card, admin only (`MONEY_TABS`) | `crew_invoices` (`crew_invoices.sql`): what a crew BILLED. Stats Invoiced / Paid / Open / Not linked. One row per bill with a thumbnail (signed `crew-docs` URL; tap opens the original via `openDoc`), "+ Photo" when none, and status from linked checks. Flags: the same invoice # and amount twice, another bill on the same job, a job marked Lost. |
| **Checks linked to bills** | Crews › Payments: photo slot (`crew-docs` checks/…), "Pays #…", **Link invoices** picker | `crew_payment_invoices` (check → bill, amount). Refuses more than the check. `crew_payments.file_*` holds the check photo. |
| **Reader: File under crew** | Read crew invoice (admin) | Files the bill in `crew_invoices`, not `job_costs`. Other logins, or "Not a crew bill", go to `job_costs` as in 1489. |
| **Job Costs with crew bills** | Costs tab | A crew bill counts as labor ("CREW BILL"). A check linked to a bill is not counted a second time. Unpaid bills don't show in "All" as money out. |

## Build 1494 (28 Nov 2026): a crew's Jobs, Invoices and Payments add up
| Feature | Where | Notes |
|---|---|---|
| **Crews › Jobs built from the bills** | Crews card, Jobs tab, admin (`jobsHtml` / `jobsFor`) | One row per job: the crew's `crew_invoices` grouped by `project_id`, else by the bill's address (case, commas and spaces ignored), merged with any `crew_work_orders` row on the same project. Three columns so the money fits a phone: Job (date · WO #, "· N bills"), Status (Paid / Part paid / Open / Not linked, or the work order's state when there is no bill), Billed / Paid. A work order with no bill shows its amount grey with "WO" and is not counted as billed. |
| **Jobs footer that reconciles** | under the Jobs table | Line 1: N jobs · Billed · Paid · Open · Not linked (· Work orders with no bill). Billed, Open and Not linked are the Invoices tab's figures to the cent; Paid is the Invoices tab's Paid plus any check recorded straight on a work order. Line 2: Paid to crew (every check, = the Payments tab's Paid to date) · Not tied to a job yet (every check minus what is linked to a bill or recorded on a work order). |
| **Production's Jobs tab unchanged** | non-admin | `jobsHtmlWO`: the old work-order list, no money, because production cannot read the money tables. |
| **Callbacks heading readable in light mode** | Crews › Jobs | `.crw-cbh` had only a dark fallback ink (`--crw-ink` is declared nowhere), so it was white on white in `rb-light` since 1296. |

## Build 1495 (30 Nov 2026): the Cardinal Rolodex
| Feature | Where | Notes |
|---|---|---|
| **Rolodex** | Menu › Daily › Rolodex (`data-nav="rolodex"`), `#cr-rdx`, `cr-rdx-styles` + `cr-rdx-script`, `window.CardinalRolodex { open, close, reload, categories, rows }` | Business contacts kept out of the client and lead lists: supplier reps, trades and subs, realtors and property managers, referral sources, nonprofits, insurance, city and inspectors. Search, category chips with counts, Call / Email on each row, detail card with Call, Text, Email, Map, Website. Add, Edit, Archive (two taps). A duplicate email, phone or name warns once on a NEW card. |
| **`rolodex_contacts`** | `rolodex_contacts.sql` | Own table. Staff read and add; the adder or `is_full_access()` edits and archives; admin-only delete (no button). `category` free text, the app's `CATS` list is the vocabulary. |
| **Team and crews inside the Rolodex** | read-only rows | From `team_profiles` (TEAM) and `crews` (CREW). Changed on the Team page and in Crews, never here. |
| **Doors** | inside each category | Suppliers screen (`CardinalABC.open`), Crews, Community Partners (`openDirectory`), Adjuster Directory, Team page. Each closes the Rolodex with `close(false)` first. |
| **Not switched on yet** | `[data-rx-missing]` | If the table is missing, the screen says so, hides Add, and still lists team and crews. |

## Build 1497 (1 Dec 2026): Rolodex polish
Theo, in the Mac chat after the live check: "Can you polish it up a bit." (1496 skipped: the Mac's 30 Nov crew data import is tagged `import-1496`.)

| What | Where | Rule |
|---|---|---|
| **Name said once** | `nameInTitle()` in `cr-rdx-script` | When the contact name equals the row title, or is its first name (a contact "Sam" under "Sam Sample"), the subtitle and the detail card's Contact line drop it. A longer contact name still shows. |
| **Long names wrap** | `.rxname` | Two lines (`-webkit-line-clamp:2`) instead of one with an ellipsis. |
| **Not listed as TEAM** | `notTeam()` / `NOT_TEAM` | Plus-addressed test sign-ins (the Practice Rep), `audit@`, and `jerry@` (a former teammate). They stay in `team_profiles`; only the Rolodex skips them. |
| **No "0" on a chip** | `chipsHTML()` | An empty category's chip shows its name only. |
| **No stuck grey row** | `@media (hover:hover)` | The hover fill only on devices that hover; `:active` while pressed; no tap flash. |
| **Team first** | `CATS` order | Theo, 1 Dec: "Start with company team members first." Cardinal team is the first section and the first chip after All. |
| **No partnership contacts** | `DOORS` | Theo, 1 Dec: "Do not put my own partnership contacts in the Rolodex." The Community Partners door is gone; partners stay in their own directory. Nothing is pre-loaded: only the team and crews appear automatically. |

## Build 1498 (1 Dec 2026): Street View of the house on leads
Theo, 1 Dec: "Can you make every leads cover photo be a street view of their house. Moving forward, or within the last 2 months." He picked "Both": a banner on the lead's page and a small photo on each lead card.

| What | Where | Rule |
|---|---|---|
| **Which leads** | `CardinalStreetView.eligible()` in `cr-sv-script` | Created on or after 1 Oct 2026 and has an address. Older leads keep their letter. One rule for every surface. |
| **Lead page banner** | `#crSvHero`, inserted first in `#projectView .projhead` by `hero(pr)` from `openProject()` | A 2:1 picture (max 260px tall), an anchor to the address in Google Maps (target=_blank, the 679 PWA rule). Shows only once the picture has arrived, so there is never an empty box. Labelled "Street View" or "Satellite". |
| **Lead cards** | `projCardHtml()` (the monogram tile), Home > Recent leads (Newest), the insurance client list's mini | The letter stays underneath until the photo arrives. Each list calls `hydrate()` right after it paints. |
| **No Street View there** | `return_error_code=true` | Google answers 404, so the `<img>` fails, tries `staticMapUrl` satellite once, then leaves the letter. |
| **Nothing stored** | — | Google's terms don't allow keeping Street View images; the `<img>` asks Google each time. `projects.cover_image` is never read or written by the module. |
| **The key** | `CardinalMaps.loadConfig()` | `hydrate()` waits for it; an `<img>` is wired once (`data-sv-state`). |

## Build 1499 (1 Dec 2026): Team Chat
Theo: "Can you create a group chat? With several tabs, general group team chat, Questions and help, What could make this app better?" His answers: all staff, and phones buzz only on @mentions.

| What | Where | Rule |
|---|---|---|
| **The screen** | Menu → Daily → **Team Chat**, after the Rolodex. `#cr-tchat` (`cr-tchat-styles` + `cr-tchat-script`), `window.CardinalTeamChat` (`open(tab)`, `close`, `isOpen`, `reload`, `unread`, `channels`) | Class-shown like the Rolodex; registered in `hideAllViews()` and `navRestore()`. No scroll lock, no body observer, no realtime channel. |
| **Three tabs** | `team`, `help`, `ideas`: Team, Questions & help, Make the app better | One table, `team_messages` (`team_messages.sql`, runs BEFORE the html). Read: all staff. Post: as yourself (`created_by` defaults to `auth.email()`, and the insert policy checks it; the app never sends it). Change or delete: your own row, or full access. |
| **Fresh messages** | a 25s poll | Runs only while the screen is open and the app is in front, the 1417 job-thread pattern. Stops on close and on `hideAllViews()`. |
| **@mentions** | `CardinalMentions.names/emails/preview` + `window.notifyTeam` → `/api/notify` | The same rule and path as the job thread ("@jerry" reaches nobody). Only the tagged people are buzzed. The "Will notify: …" line sits under the box. The buzz link is `#teamchat/<tab>`, stashed at boot like `#feedback`. |
| **Unread** | per device, `localStorage cr-tc-read-<tab>` | Counts messages from others since that tab was last read (the last week, if never). The count shows on each tab and on the menu row, via CSS `attr(data-tc-unread)`, so the row's text stays "Team Chat". Refreshed when the menu button is tapped, on close, and with each poll. |
| **Delete** | tap your own message → "Delete this message" | A soft delete (`deleted = true`). |
| **Private reports** | the Make the app better tab | Points to Team Feedback (1411), which only Theo and Joan read. |
| **Scottie** | the 1317 field rule + its `navRestore()` allow-list | Both include `teamchat`, so a field user sees the row and Back can land on it. |

## Build 1500 (2 Dec 2026): a former teammate off the team lists

| What | Where | Notes |
|---|---|---|
| **Off every list** | TEAM_ROSTER, the Activity audit roster, the new-estimate rep options, the photo initials map, the rep filter, the import form's Assign to | jerry@ (Jerry Vera). Jerry Wamsley stays, with @wamsley; "@jerry" still reaches nobody. |
| **Team page** | `teamEmails()` skips `FORMER_TEAM` | Hides a team_profiles row that is still there; `remove_former_teammate_1500.sql` removes the row, backed up to `team_profiles_bak_1500`. |
| **Kept** | Bank Register "Jerry" tab; Rolodex NOT_TEAM | The tab is the record of payments to him. Old records keep the email they carry. |

## Builds 1501–1502 (2 Dec 2026)

| What | Where | Notes |
|---|---|---|
| **Team Chat tabs fit** | `#cr-tchat .tctabs` grid, `.tcn` corner badge | Three equal columns; a long name wraps; "99+" takes no width. Checked at 390 and 375px. |
| **Team page = the team** | `teamEmails()` | Roster plus team profiles, minus `FORMER_TEAM`. It no longer adds project creators (partners, mistyped values and removed sign-ins showed as teammates). |

## Build 1503 (2 Dec 2026)

| What | Where | Notes |
|---|---|---|
| **A scope read on the Scope of Loss card is filed too** | `readScopeOfLoss()` -> `uploadInsuranceDoc('scope_of_loss', file, currentProject)` | Saved in the client's insurance Documents (job-files bucket) before it is read. Both Scope of Loss controls now keep the file; only the card reads it. The New Insurance Claim modal's upload (no client yet) still only pre-fills. |

## Website inspection requests text the office (3 Dec 2026, no app build)

| What | Where | Notes |
|---|---|---|
| **A "Book my free inspection" request on the public website texts the office** | `api/web-lead.js` (new, public route, signature-gated) | The website's own plugin posts `{ ts, d, sig }`; `sig` is HMAC-SHA256 of `ts.d` with `WEB_LEAD_SECRET`. A wrong or missing signature, or a stamp more than ten minutes off, is a 401 and nothing is sent. One text per number in `WEB_LEAD_SMS_TO` (comma separated), through the same Twilio gate as `notify.js`. The numbers live in Vercel, never in the request. Missing keys answer `not_configured`. It does NOT create a Lead yet; that is the next step, and this route is where it will go. Nothing about the person is logged. |

## Build 1504 (3 Dec 2026) — the Finish List in the morning digest

| What | Where | Notes |
|---|---|---|
| **Finish List** on the admin digest email (Theo + Joan) | `api/_finish.js` (`buildFinish`, `finishHtml`, `finishSubject`), called from `api/digest.js` | Three groups, oldest first, 8 lines each plus "and N more": **Built, not billed or closed** (stage `Completed` 3+ days) · **Billed, not closed** (stage `Invoiced` 7+ days, insurance left to *Carriers to chase*) · **Crew bills to check** (crew invoices from the last 60 days with no `crew_payment_invoices` link). Each job line names its owner (`sales_rep`, else `created_by`), what has been paid, and the invoice total if one exists; paid ≥ invoice says *Looks paid in full — close it*. Subject gains "N to finish". |
| Not repeated | — | Estimates waiting and overdue carrier chases were already in the digest; punch items are in the 7am punch report (`api/punch-buzz.js`). |
| **No balance is computed** | — | The money model lives in `jobFinance()` (index.html) and once in `api/remind.js`; a third copy is avoided on purpose. Balances: Invoices & AR. |
| `?dry=1` on `/api/digest` | `api/digest.js` | Builds every email and sends none (same CRON_SECRET door). |
| Fix: an empty-calendar day dropped the admin email | `api/digest.js` early return | It returned before the admin email when there were no appointments, stale estimates or reminders, so 1058's overdue chases were dropped too. Chases and the Finish List now count. |

## Build 1507 (3 Dec 2026) — owner reminders: the Finish List goes to each job's owner first

| What | Where | Notes |
|---|---|---|
| **"Your jobs to finish"** on each owner's own morning email | `api/_finish.js` (`ownerEmail`, `byOwner`, `ownerHtml`), called from `api/digest.js` | Each Finish List job line (built-not-billed, billed-not-closed) goes to its owner: `sales_rep`, else `created_by`, when that address is current staff (`isStaff`, so former staff never get mail) and is not Theo or Joan. An owner with nothing booked and no estimate waiting still gets an email that day. **No money in it**: no paid-so-far, no invoice total, no crew bills (production is "no money anywhere", crew money is admin-only). |
| **The admin list holds a rep's line back for a week** | `api/_finish.js` (`forAdmin`, `ESCALATE_DAYS = 7`) | Theo and Joan see a rep-owned line only once it is `DONE_DAYS + 7` (10) or `BILLED_DAYS + 7` (14) days in stage, i.e. after a week of the owner being reminded. A line owned by an admin, by nobody, or by someone off staff shows at once. The admin email says how many are "with their owners". Crew bills are unchanged and admin-only. No table: the clock is the job's own age. |
| `?dry=1` reports it | `api/digest.js` | `finish.held_for_owners` and `finish.owners` in the dry-run reply. |
| Already built, not repeated | `api/remind.js` | Clients with a sent, unpaid retail invoice already get texted (3 days, then weekly, max 4). This build is the staff half of idea 2. |

## Build 1509 (4 Dec 2026)

| What | Where | Notes |
|---|---|---|
| **The Photo Album holds every photo** | `GAL_MAX` (now the page and the per-add batch), `galTotal`, `galCountText()`; `photoDb.pageByProject(id, limit, before)`, `photoDb.listByIds(id, ids)`; `galEarlierSync()`, `galShowEarlier()`, `#galEarlier`; `loadGallery()` | The album used to stop at 50 ("Gallery is full"). It now opens on its newest 50 and a button below the grid brings in the 50 before them. Adding from the phone, the several-photos camera (`mcRoom`) and the CompanyCam copy panel (`galCcAdd`) take 50 per go with no album limit. Inspection Photos load by id, so a pick from before the first page still shows. The counter reads "45 photos" or "50 of 130 photos". Not changed: the quick-inspection flow's own 50-photo limit (`qi`), and every other `photoDb.listByProject` caller, which still loads the whole album. |

## Build 1510 (4 Dec 2026) - Perch slice 1, and its two doors

| Thing | Where |
|---|---|
| **Perch**, the job-photo app (separate application) | `perch/index.html` + `perch/manifest.json` + icons. Own stamp `PERCH_BUILD` ("perch 1"), own session key `cr-perch-auth`, test seam `window.PERCH_TEST_CLIENT` |
| Sign-in, one client list (search, Most recent / A-Z, stage chips) | `renderSignIn()`, `renderList()`; reads `projects`, so the database's rule decides which clients a rep sees |
| The status bar: Lead, Inspected, Approved, Scheduled, In progress, Complete | `stepOf()`; one bar for every job (Theo, 4 Dec); Lost / On hold grey it |
| Client profile + by-day gallery, 50 at a time | `renderProfile()`, `galleryHtml()`, `loadPhotos()` (the 1509 paging) |
| The stamped camera | `addPhotos()`: original kept untouched under `projects/<id>/orig/` with a SHA-256, display copy + `-t.jpg` tile where the album expects them, one `project_photos` row with the stamp columns from `02_photo_stamp.sql` (applied 4 Dec) |
| Drawer row "Perch - job photos" | `data-nav="perch"`, handler beside `desk` |
| "Open in Perch" on the Photo Album | `#galPerchBtn`, passes `?p=<project id>` |

## Build 1512 (4 Dec 2026) - two window documents

| Thing | Where |
|---|---|
| ProVia Window Construction Agreement (Master) | `docs/Cardinal_ProVia_Window_Contract.pdf`, `COMPANY_DOCS` row, trade Windows |
| Window Measure Sheet (paper form) | `docs/Cardinal_Window_Measure_Sheet.pdf`, `COMPANY_DOCS` row, trade Windows |
| The existing window master is now named "Andersen Window Construction Agreement (Master)" | same file, `docs/Cardinal_Window_Contract.pdf` |

## Build 1513 - Window measure sheet (in the app)

Client profile -> Contracts -> **Window measure sheet** (`#pWinMeasureBtn`, mount `#cr-wms`, module `cr-wms-script`, `window.CardinalWindowMeasure { sync, toggle, flush, order, sheetHtml, state }`). Data: `checklist.win_measure = { brand, job, rep, date, notes, doc_id, windows:[{ floor 1|2|B, room, side F|R|B|L, now, going, same, material, color_in, color_out, w, wf, h, hf, glass[], grids, notes }] }`. Numbers are computed by `order()` (floor rank, then entry order), never stored. The paper master is `docs/Cardinal_Window_Measure_Sheet.pdf` (1512); its lists (12 window types, Vinyl/Wood/Fibrex, Tempered/Obscure/Triple/Tint) are the form's lists. Gate: `gate_1513.mjs`.

## Build 1515 - window agreements under + New contract

| Feature | Where | Notes |
|---|---|---|
| Andersen window agreement | job > Contracts > `+ New contract` (`data-ctpl="andersen"`), `WINDOW_ANDERSEN_AGREEMENT` | face of `docs/Cardinal_Window_Contract.pdf`; T&C and both notices stay the master's pages 3-6, linked by `api/share.js` / `clientsign.js` / `senddoc.js` |
| ProVia window agreement | same menu (`data-ctpl="provia"`), `WINDOW_PROVIA_AGREEMENT` | face of `docs/Cardinal_ProVia_Window_Contract.pdf`; same master hookup |

## Build 1518 (4 Dec 2026): Inventory

| What | Where | Notes |
|---|---|---|
| **The screen** | Menu → Daily → **Inventory**, after Team Chat. `#cr-stk` (`cr-stk-styles` + `cr-stk-script`), `window.CardinalInventory` (`open(opts)`, `close`, `isOpen`, `reload`, `items`, `stickerUrl`) | Class-shown like the Rolodex; registered in `hideAllViews()` and `navRestore()`. No scroll lock, no body observer. Prefix is `stk`, not `inv`: `cr-inv-*` is invoicing. |
| **The look** | `--sk-*`, every reference with a literal fallback | Production's: the board's steel ground, cards, tile light and type (767 / 1416 T6), and the Production header's amber (`--hac #f5a623`, `--tgrad #f5a623 → #ffd27a`, light text amber `#915D07`). Filled controls wear the amber gradient with dark ink; a 3px amber ribbon runs across the top. Red only for alarms: LOW, CHECK COUNT, Archive, a take's minus. Production's sky is not copied (it is live weather). Dark base, `rb-light` twin, Sun inherits it. |
| **Items** | `inventory_items` (`inventory.sql`, runs BEFORE the html) | Name, category (free text; the app's `CATS`), unit, shelf / spot, reorder-at, cost per unit, item #, notes, and two counts: `on_hand` (full, sealed) and `opened` (opened, part-used). Full access (Theo, Joan, Curtis) adds, edits and archives; nothing is pre-loaded (the name box only suggests). |
| **Full and opened** | `inventory_moves.cond` ('full' / 'opened') | Every move changes one count. Units that get opened (bundle, roll, box, coil, pail, bag, tube, gal) ask for both on Take out, Return and Recount; Received is full only. The two rows go up as ONE insert. Reorder-at watches the full count. A piece or a sheet asks for one number. |
| **The counts** | `inventory_moves` + trigger `inventory_apply_move()` | The ONLY writer of `on_hand` and `opened`; stamps each move with `on_hand_after` and `opened_after`. Neither count is granted to signed-in users for insert or update, and the ledger is append-only. A take past zero is allowed and shows CHECK COUNT. |
| **Who** | RLS + `staff_only_1407` | All staff take, return and receive, as themselves; only full access recounts. Admin-only hard delete; an item with history cannot be deleted (archive). |
| **Take out** | item → Take out | Big − / + steppers, a warning (not a block) past either count, a required job (production jobs first, search, or "No job – shop use"). The next take starts on the job just used. Undo writes the opposite moves, both conditions, in one insert. |
| **Stickers** | Print stickers / Print sticker | One QR per item, `https://app.cardinalroster.com/#stock/<id>`, drawn with qrcode-generator (CDN, loaded on use) and printed through `CardinalDocView` → `CardinalPrint`. Avery 5163 geometry (2 × 4 in, ten a sheet). |
| **Scan** | Scan a sticker | `getUserMedia` + `BarcodeDetector`, else jsQR (CDN, loaded on use); "Use a photo instead" reads a still. A read opens that item's Take out. The camera stops on every way out. `#stock/<id>` from a phone's own camera is stashed at boot like `#teamchat`. |
| **Activity** | Activity | The last 200 moves with the item name embedded; filters for Taken / Returned / Received / Recounts. |
| **Scottie** | the 1317 field rule + `navRestore()` allow-list | Both include `inventory`. |

## Photo descriptions by Claude Haiku (haiku describe, 5 Dec 2026, no app build)

| What | Where | Notes |
|---|---|---|
| **The job** | `api/photo-describe.js` (route + 5-minute cron), engine `api/_describe.js`, prompt `api/_describe_prompt.js`, the closed lists and the sentence builder `api/_describe_choices.js` | Since round 7 the model writes **no text**: it picks codes from closed lists (subject, view, stage, where, people, weather, parts, materials, colours, conditions, equipment; 182 codes since round 11, 173 in round 9, enforced by the structured-output JSON schema, no free string anywhere) and the stored sentence is built by code from fixed words, the same in the route and in the database. For Perch Ask. Message Batches (half price) through the official SDK `@anthropic-ai/sdk`, pinned to exactly `0.117.1` in all three `package.json` files (no retries; the key never follows a redirect), the fixed system prompt with a cache mark (`photo_ai_state.cache_ttl`, '1h' by default since round 9, '5m' or 'off'; at about 430 tokens it is under Haiku 5.5's 512-token minimum, so caching almost certainly does not apply, and the dry-run and pilot reports say so), pixels only (EXIF/GPS/XMP/IPTC stripped), a dry run, a 200-photo pilot and a gate before the full run. Image sources in order: our own copy `cc/<id>.jpg` in storage, the Studio copy when its long edge is at least 1000 px, the CompanyCam CDN only until `photo_ai_state.cdn_until` (5 Jan 2027, when the plan ends); Perch photos their display copy (never `orig/`), and the 12 old Perch rows that are only a CompanyCam CDN link the same sources as their CompanyCam photo (matched by the address before the `?`; round 9). The CDN never pauses the job: a photo it refuses for good with nothing else to try is 'no source' at once, nothing sent; the route drops CDN sources past `cdn_until` again itself. A photo with none is given up as 'no source' (`photo_describe_retry_no_source.sql` queues them again once copies exist). GET = the cron (`CRON_SECRET`); POST = admins, `status` / `pause` / `resume`. A pass runs only on the production deployment (`VERCEL_ENV=production`); anywhere else it is refused. Off: SQL `photo_ai_state.mode = 'off'` (sends and collects nothing, still deletes at Anthropic the batches whose answers are stored) or env `PHOTO_DESCRIBE_OFF=1` (on the next deploy; does nothing at all). In production the API is always `https://api.anthropic.com`: `ANTHROPIC_BASE_URL` is ignored there. Errors in replies and logs: a code and a short message with quoted values and digits removed. |
| **The SQL** | `photo_describe.sql` (runs BEFORE the route is published), its dry run `photo_describe.dryrun.sql` (the same bytes up to their final lines: where the real file has COMMIT and section 11, the VALIDATE transaction, the dry run has an error that says DRY RUN and ROLLBACK: nothing can be kept) | Adds `project_photos.ai_description / ai_choices / ai_model / ai_described_at` and `companycam_photos.ai_choices / ai_model` (it already had `ai_description`, `ai_captioned_at`); one CHECK on each table, `*_ai_rules`: any text there (a July Gemini caption included) is printable ASCII, 3-600 characters, no digits, never Insurance or Retail in its letters; a row the job wrote (`ai_model` set) names a model the job prices (`photo_ai_models()`, generated from `PRICES` in `api/_describe.js`; `photo_ai_batch_open` and `photo_ai_batch_collect` refuse any other, and the collector one that is not its batch's) and holds choices that are one valid answer (`photo_ai_choices_ok`: every field, each code in its list, in list order, capped) and a description exactly equal to the sentence the database builds from them (`photo_ai_sentence`, step for step the route's `buildSentence`; 270 generated cases compared inside the setup). The file makes its pure list functions and checks the sentence cases first and (round 11), on a run after a list change, reads and rebuilds the stored sentences, all before its lock; then it locks both photo tables exclusively to the first COMMIT (round 12: both tables are first read in full before the lock, so no read under it is a cold one; section 0 takes every lock the file needs in one statement, each with NOWAIT, never queued, tried for at most 3 s (10 s while an app write waits on a row the run rebuilt before the lock: pause what updates photos before a word-change re-run), then the file fails with nothing changed; nothing after it asks for a lock it does not hold), and section 11 validates both CHECKs after that COMMIT under a SHARE UPDATE EXCLUSIVE lock only (reads and writes go on; `photo_describe_validate.sql` is the same section on its own). The exclusive lock held, on a live-sized stand-in (`tests/lockwin.mjs`, round 12, warm): the first apply about 1.6 s, an unchanged re-run about 0.8 s (both CHECKs kept, marked with a fingerprint of their rule, no stored row read), a re-run after a list change about 1.1 s, after a word change every stored sentence uses about 2.5 s; the dry run takes the same locks for the same time; before round 11 a re-run on a described database held it some 6 minutes, and a first run about 12 s before round 9. Run it at night (06:00-09:00 UTC; never near 03:00 UTC). A run after a list change re-makes both CHECKs NOT VALID under the lock (every new write is held to them at once), rebuilds each stored Haiku sentence from its own stored choices with the current words (photos described after that read are rebuilt in short rounds before the lock, 2b-catch-up, until fewer than 20 are left for under it; pause the job and wait for in_flight 0 first), and stops with nothing changed if stored rows hold a code or a model the lists no longer have. The lists are generated into the functions (`photo_ai_codes`, `photo_ai_phrases`, ...; EXECUTE for everyone, as a CHECK needs) and into the view `photo_ai_vocab` (signed-in sessions may read it; the lists hold no job data). Trigger `project_photos_ai_guard` (app sessions cannot set the ai columns); `photo_ai_gemini_backup` (the July Gemini captions, for undo). The setup stops if an older CHECK of the same name is weaker. The undo steps are at the file's foot as comments. Round 13: `photo_describe_undo_remove.sql` and its dry run take their locks the same way as section 0: the checks first with plain reads, then every lock the file needs in one statement, each with NOWAIT, tried for at most 3 s (then it fails with nothing changed), the checks again under the lock, then the drops; held about 0.3-0.4 s (the dry run and the real file alike) on the live-sized stand-in (`tests/lockwin_undo.mjs`), 0.07-0.1 s on a real PostgreSQL 17 with app sessions working meanwhile (app waits at most 0.09 s). The setup dry run's `, skipping` NOTICEs (20 on a first apply, 31 on a re-run) are listed by kind in RUNBOOK step 5. Round 14: that 1.6 s was about 3 s on live: `companycam_photos` (8,415 pages) is larger than a quarter of live's shared_buffers, so each full read of it goes through a small ring and leaves nothing in shared buffers, and round 13 read it five times in full and once through an index under the lock. Now the July Gemini copy runs before the lock (2c), the two `_ai_todo` indexes are built after COMMIT in their own short transaction (11a: a SHARE lock taken with NOWAIT like section 0's, at most 3 s, never queued; reads go on, photo writes wait while the table is read and sorted; `photo_describe_validate.sql` runs 11a and 11), 2b reads no photo row unless a CHECK is re-made, the self-test asks the claim for no image sources, and section 10's one read of each table also holds the rows with no model to the text rules; on a first apply or an unchanged re-run that read is the only one under the lock. Held on a real PostgreSQL 17 stand-in with shared_buffers 64MB (round 13 there): first apply 0.10 s (0.20 s), unchanged re-run 0.09 s (0.10-0.12 s), list change 0.10 s (0.10 s), word change 0.17 s (0.23 s); on live about 0.8, 0.7, 1.2 and 1.5 s (about 4.5 s if the one read is cold). `CREATE INDEX CONCURRENTLY` cannot run in a query of many statements, even after a COMMIT (measured), so 11a is a plain build. `undo_descriptions` keeps the rows it takes back locked for writes from its first UPDATE to COMMIT: about 2.6 s on the stand-in with every row described, about 9-10 s on live (past the app's 3 s / 8 s limits), so pause the job, switch the mirror off for the night, stop the copy job and keep Perch edits off first (RUNBOOK step 17); it compares only the rows it writes, as it writes them. |
| **The one writer** | `photo_ai_batch_collect(p jsonb)` | The job writes photos only through this function, and it writes only the description columns. What guards those columns is the database: the CHECK (any writer) and this function. The route holds the service-role key, which could write other columns if the route's code were wrong. Service role only. Each answer's choices must pass `photo_ai_choices_ok` ('database: bad choices') and the route's sentence must equal the one the database builds ('database: sentence differs'); it stores the database's own sentence and the choices, only where `ai_model is null`; calling it twice changes nothing. A refusal is final, unless it is a refusal wave (round 11: more than a fifth of one batch, at least 3 - not about each photo): those go back with no try used, marked (round 12), and the job pauses, pilot or run; only fresh refusals count toward a wave, and a marked photo refused again is given up with no new pause, so the same photos pause the job at most once; an answer outside the lists ('malformed') or cut off is sent once more; an image Anthropic cannot process ('image unreadable') is final for that photo; other invalid requests are final too ('request error', also any refusal that names a path in the request); since round 8 each kind is counted on its own, and a batch with many of one kind puts them back once, marked, with no try used, and pauses (the reason ends with the collector's own counts: went back, given up); `photo_ai_claim` then sends at most one marked photo per batch. `photo_describe_retry_image_unreadable.sql` queues again the photos given up as 'image unreadable'; `photo_describe_retry_soft_failures.sql` (round 13) the photos given up after a long run of soft failures ('image fetch error', 'image host down', 'server error', 'expired', 'canceled'). A server error, expired or canceled result uses no try (`photo_ai_soft_fail()`). The ledger's sample answers keep only codes from the lists and the database's own sentence; a refused one keeps only its rule; undo clears them all. |
| **Money** | `photo_ai_state.cap_usd` (default and maximum **$30, lifetime**), ledger `photo_ai_batches` | Every batch's cost is measured from its results (cache writes and reads included). Before any send: spent + in flight + this batch's worst case within the cap, checked in the route and again under a lock in `photo_ai_batch_open`. After the pilot: the projected total too. Round 11 estimate: about $16-17 for the backlog (about $9 before round 7, $12-16 before round 9; the nine round-11 codes add about 17 cents): the prompt and enum format are about 1,750 text tokens a photo (182 codes) and an answer about 110 tokens, and most photos now go as their 1600 px `cc/` copy (about 2,500 image tokens): about $0.00024 a photo at the batch price ($0.00016 from the 1024 px CDN copy, at most about $0.00035 for the largest image). No saving is counted from caching: the marked prompt is under Haiku 5.5's 512-token minimum. The pilot measures the real cost per photo. |
| **The queue** | `photo_ai_queue`, view `photo_ai_work`, `photo_ai_claim` / `photo_ai_unclaim` | Perch photos first, then CompanyCam newest first; batches of 150. After the backlog: once 25 photos wait or the oldest has waited 2 hours. Status `done` after a write (tries reset), so clearing a photo's `ai_model` queues it again. Soft failures (image host or Anthropic errors) use no try: `soft_fails`, `soft_rule`, `not_before` (15 minutes doubling to 2 hours; the sixth in a row uses a try). Cardinal photo storage failing for good on half or more of the 10+ photos a pass reached there (403, 404, a web page) while almost none loaded, and where photos described before (`photo_ai_control`, our own storage copies only) do not load either: the photos wait with no try used and the job pauses (`images: ...`); dead photos beside good ones use their tries. The CompanyCam CDN is never judged a host (round 9). Results downloads that fail are counted (`photo_ai_batch_dl_failed`: per batch, and the job's in a row, reset by a collect): the third pauses the job (`results: ...`), so no new batch is paid for while none can be read. Round 13: one batch whose results never come down is set aside at its third failed download (`photo_ai_batch_abandon`, `photo_ai_batches.abandoned_at`): no pause, its reserved amount stays booked, its photos wait with it 26 hours while it is read again hourly, then it is deleted at Anthropic and they go back with no try used; the reason says so once and it leaves the job's run (`photo_ai_state.dl_run`, `dl_abandoned_in_row`). Failures across 2 or more batches (3 in a row), or 2 batches set aside in a row, still pause; a resume reads the set-aside batches at once. The claim reads one view per source (`photo_ai_work_pp`, `photo_ai_work_cc`; `photo_ai_work` is the two together), so it walks the `_ai_todo` index in its own order with no sort (`companycam_photos_ai_todo` is `captured_at desc nulls last`; an index of the old order is re-made); `photo_ai_state` counts described and given up at most hourly (`counts`, `counts_at`; `fresh` for the status file and the admin page). Since round 7 a photo whose ledger row is still open (pending, submitted, collecting, or a lost row on the 26-hour watch) is never claimed again (`photo_ai_open_ledger`), so a batch that turns up late is adopted and nobody pays twice. Round 14: a short results file that can still settle is not counted in the job's run (`photo_ai_batch_dl_failed` `settle_reads`), so several batches coming down short at once never pause the job before any could settle; a batch set aside settles the same way at its third identical hourly read (counted on the batch alone), its answers stored and only the missing requests sent again. |
| **Lost replies** | `photo_ai_batch_open` (makes each `custom_id` = `<source>-<id>-a<try>-l<ledger id>`), `photo_ai_batch_sent` (`adopt`), `photo_ai_batch_list` (`watch`) | A batch upload with no clear answer (no reply, timeout, 5xx, 529) keeps its photos on a `pending` ledger row; the collector finds the batch at Anthropic by the ledger id in its custom_ids, never by size. Photos go back after 30 minutes only if the list was read and no same-size batch made near then is still running; a batch that turns up later is collected for its cost and deleted. A batch Anthropic will not show to the key that sent it (`key_tag`, 8 hex characters of its SHA-256), or one older than 29 days, is gone (`photo_ai_batch_gone`): closed with its reserved amount counted as spent, photos back with no try used; for 30 days it stays on `photo_ai_batch_list`'s open list so a batch still there after all is deleted. A results download that fails right after retrieve showed the batch ended is never 'gone': the row stays open and a later pass reads it. An ended batch whose results stream is empty is unexplained (kept on watch), never 'not this job's' (round 11). An empty or short results file for an ended batch is a failed download (round 12): nothing stored or booked, no try used, the batch and its reservation kept, three in a row pause; only the very same short file three times in a row settles it, and each missing request is then booked at its reserved worst case, never $0 (`photo_ai_batch_dl_failed` keeps the file's signature, `dl_sig` / `dl_same`). `undo_descriptions` and `undo_remove` both refuse while any row is open (pending included) or watched (`photo_ai_state`: `in_flight`, `to_delete`, `watching`); `undo_descriptions` leaves the job paused with `resume_mode` 'dry_run' (round 9) and makes the pilot from before it history (`photo_ai_state.pilot_after_id`, round 10: a resume sends a new pilot and never judges the old one again, passed or failed), and `undo_remove` runs only on a paused or switched-off job with no description left. A 404 to another key pauses the job, nothing booked, no try used; `photo_describe_abandon_unseen.sql` closes such batches when that key is gone for good. Round 13: `photo_ai_batch_open` marks its row `not_posted` until `photo_ai_batch_posting`, right before the POST; a row whose reply was lost and that was never POSTed is released after the 2-minute look (the list read, no batch carrying its ledger id): its photos back at once, no try used, never held 26 hours. `undo_descriptions` refused because a photo row changed in another column while it ran says an ordinary app or mirror edit is the likely cause, nothing was changed, and to run it again. Round 14: a `pending` row whose only same-size candidate has ended but cannot be read waits at most 26 hours, then is adopted by size and time (`photo_ai_batch_sent` `guess`; the workspace is the job's own) and goes the way of any unreadable batch (set aside, deleted at Anthropic, photos back, reserved amount booked); two or more such candidates: given up as lost, booked; a row that waited on one (`photo_ai_batch_waiting`) is booked when given up, never at $0. A 404 to a delete counts as deleted only from the key that sent it, a key that has just read the batch, past 29 days, or a row from before `key_tag`; from another key the row stays on the to-delete list (`photo_ai_batches.delete_unseen_at`) and the job pauses (`Anthropic cannot see a batch this job sent`); `photo_describe_abandon_unseen.sql` also gives such deletes up by hand. |
| **Mode switches** | `photo_ai_state_set` (`expect_mode`, `advance_to`), `photo_ai_probe_open` / `photo_ai_probe_log` | The job changes its own mode only from the mode its pass started in, under a lock, so off / pause / stop-after-checks given during a pass always win; the mode and the cap are checked again right before the one-off test call, which is booked first (a `probe` ledger row holding its worst case; round 9) and settled after: answered at its measured cost, refused outright at 0, no clear answer at its worst case; a row left open is booked at its worst case by the next pass, so a call is never under-counted. No test call with under 8 s of the pass left. The test call: a photo whose image Anthropic cannot process is set aside and the next is tried (up to 3); once one passes, those set aside are given up as 'image unreadable'; if all 3 are refused (round 8), none is given up: they go back with no try used, marked, and the job pauses with a plain reason (one already put back once and refused again is given up); any other refusal (the model, the format, the key, the size of the request) pauses at once. The pilot gate (round 7; round 9): enough answers to judge (at least 30 stored, or 80% of the pilot's photos if fewer, never under 10), at least 95% of the answers stored (the schema parse rate), at most 35% answering 'other' for view or subject, at most 5% not answered (errored, expired, canceled or no result; an image Anthropic could not process is the photo's own and never fails the pilot), and the projected total under the cap; it reports the cost per photo and whether the cache applied. The run's quality watch (round 9): two run batches in a row where more than 35% of the stored answers say 'other' for both view and subject pause the job. A failed pilot pauses for a new pilot (`resume_mode = 'pilot'`, photos not tried yet first), never the run; the run pauses itself when fewer than half of its latest 10+ FIRST answers since the last switch were stored (`photo_ai_state.recent_runs`, `first_answered` / `first_stored` counted by `photo_ai_batch_collect`; a batch of retries alone is skipped). Round 11: a 429 (too many requests) to the batch POST or the test call holds new batches and test calls for 30 minutes (`photo_ai_too_many`; `photo_ai_state.post_429_in_row`, `post_hold_until`; `photo_ai_batch_open` and `photo_ai_probe_open` refuse meanwhile, collecting goes on), the second in a row pauses with a plain reason, and a 429 that says the spend limit is reached (its error code or its words) pauses at once; an accepted batch POST or a resume ends the run of them. A 400 at the test call that names a part of the request pauses with a reason naming that path, and its photo goes back marked (no try used), so the resume tests the request with another photo first. A one-off test call still out during `undo_descriptions` cannot set `probe_ok` back to true: `photo_ai_probe_log` proves only a call booked above `pilot_after_id`. Round 13: a 400 that says the workspace's or the organisation's usage limit is reached is the spend limit, with the same plain pause reason (`the Anthropic account's spending limit is reached (HTTP 400 to ...)`), on the batch POST and the test call, no try used, no photo marked. While `probe_ok` is false, image loading keeps the test call's 8 s (plus 2 s), starts no image with under 2 s of that left and cuts each image's timeout to what is left, so slow images cannot starve the test call. |
| **Who reads it** | perch 21's `find_photos` (`companycam_photos.ai_description`) | Perch photos need the follow-up that adds `project_photos.ai_description` to Ask. Do not build the Spark describer (perch 21 plan A): it would write the same columns. |
| **Old Perch CDN links** | `photo_ai_ppcc` (Perch row id, link, CompanyCam id), `photo_ai_ppcc_fill()` | Round 15. An old Perch row holding only a CompanyCam CDN link is matched to its CompanyCam photo (and that photo's `cc/` copy) once, before the setup's lock and then with the hourly counts, in one read of `companycam_photos`; the claim looks the match up by primary key. A row whose link changed is matched again; one with no match is written down and not looked for again. No app role reads or calls either; `undo_remove` drops both. |
| **Tests and runbook** | `.claude/skills/cardinal-build/scripts/haiku_describe/` (README, RUNBOOK) | Fake data only. `npm install`, then `npm test` (PGlite with the real setup SQL, the real SDK against an in-process fake Anthropic, network switched off). `node sql/gen.mjs` regenerates `photo_describe.sql`, `photo_describe.dryrun.sql`, the op files, `prompt.txt` and `choices.json` from `api/_describe_choices.js` (the one source of the lists). `cli/describe.mjs --dry-run --photos` is a local dry run only: nothing that spends money runs outside the deployed cron. Round 15: `npm run gate:pg17` calls every job RPC on a real PostgreSQL 17 at live size (fails over 2 s a call; round 15's slowest 0.63 s). |

## Build 1525 (6 Dec 2026) - Perch, one tap from the CRM header

| Thing | Where |
|---|---|
| Header Perch button (camera icon, "Open Perch"), every CRM screen, phone and computer | `#cr-hd2-perch`, an `a.cr-ib` made beside the search lens in cr-hd2 `ensureRibbon()`; link = `#galPerchBtn`'s (`CR_PERCH_URL` or `/perch/`, plus `?p=<currentProject.id>` when a client is open); same tab. Order and icon size in `cr-hd2-lens-styles`; hidden on the client-facing Showcase and OC Colors (`body:has(#cr-show.open, #cr-occ...)`). Gate `gate_1525.mjs` |
| Phone in a browser tab (430px and under, not installed): the light/dark switch leaves the bar so the portal name fits | `cr-hd2-lens-styles`, `body:not(.standalone) #cr-hd2-bar #cr-dark-toggle`; Menu > Appearance is the switch there; the installed app and computers unchanged |


## Build 1529 — City citations (door-knock leads)

| What | Where | Notes |
|---|---|---|
| **The screen** | Leads → **City citations** button in `.ljhead` (`#ljCiteBtn`). `#cr-cite` (`cr-cite-styles` + `cr-cite-script`), `window.CardinalCitations` (`open`, `close`, `reload`, `addrKey`, `rows`) | Class-shown like the Rolodex; registered in `hideAllViews()` and `navRestore()` (`'citations'`). No scroll lock, no body observer; the button is one delegated click listener. |
| **Data** | `city_citations` (`city_citations.sql`) | Public city lists only. Holds address, zip, problem as written, kind, case date, status, list date. Never owner/complainant names, phones or emails. Rows loaded by service role outside the repo. |
| **Make lead** | `openLeadForm()` prefilled; source `City citation` in `CR_LEAD_SOURCES` | Writes nothing itself; the rep saves the lead the normal way. |
| **Not a fit** | `dismissed_at` / `dismissed_by` | Hides it for everyone. |

## Build 1532 — Door score + house screen on City citations (canvass houses only)

| What | Where | Notes |
|---|---|---|
| **Score on the list** | `cr-cite-script`: `scores` (by `ukey`), `scoreOf()`, `visible()` sorts best first | Tag "Door 7.2 · Knock", test-house tag, last knock tag, and a **House** button on scored cards only. Unscored rows keep their place at the bottom. If `door_scores` / `door_knocks` are missing the list behaves exactly like 1529. |
| **House screen** | `house(r)` in `cr-cite-script`, `st.house`; data-act `house` / `list` | Score, band, bracket (unknown roof age or no sale on file run 2-10), test-house banner, **At the door** buttons, the **five questions** (storm, roof age, our jobs nearby, new owner, job size), **More detail** (county card, hail list, nearest jobs, roof sheet line, the rules). Only canvass houses: this module only holds city citations. Company, phone and referral leads never get a score (Theo, 7 Dec). |
| **Knocks** | `door_knocks` (`door_scores.sql`); `knock()` / `unknock()` | Not home / Talked / Come back / Not interested / Appointment. Saved with the score, parts and test flag at that moment, for tuning. Undo = the rep's own newest knock. RLS: insert as yourself, delete own or admin. |
| **Scores** | `door_scores` (`door_scores.sql`), loaded by `roof-sheet/door_batch.py` + `door_load.py` on the PC | Proposed rules: storm 35, roof age 35, our jobs 20, new owner 10, each part 2-10; skip <5, maybe 5-6.9, knock 7-8.9, first 9+; 1 in 10 a test house (fixed by ukey hash). Facts carry job street addresses, so the load SQL never goes in the repo. No owner names. Hail is a reason to look, not proof. |

| 1535 | Service worker keeps only CDN libraries from other sites | sw.js fetch handler, before the cache-first branch | Any other cross-origin GET (CompanyCam, weather, map pictures) is not intercepted or stored. gate_1535.mjs. |

## Perch 30 (7 Dec 2026) - CompanyCam jobs, and CompanyCam photos on Past jobs

| What | Where | Notes |
|---|---|---|
| CompanyCam jobs list (menu, under Past jobs) | `renderCcJobs()`, `ccListLoad()`, `CCL` in perch/index.html; `listJobs()` in api/perch-cc.js | Every CompanyCam job with photos, newest first, 40 a page, search by street/town/name. Job names only for admins; others see address, month, photo count. No CRM clients are created |
| One CompanyCam job | `renderCcJob()` + `ccSecHtml({id:'ccj:<id>'})`; `{cc_id}` in api/perch-cc.js | Same From CompanyCam grid and viewer as a client |
| A Past job's CompanyCam photos | `renderPastJob()` + `ccSecHtml({id:'pin:<id>'})`; `{install_id}` + `jobAt()` | The one job at the same street and town; none = nothing shown; several = "Find it under CompanyCam jobs" |
| Records on a CompanyCam job (perch 34, Theo and Joan only) | `cciLoad()`, `cciHtml()`, `cciRowLine()`, `CCI` in perch/index.html; reads `cc_job_contacts` + `cc_job_records` with the signed-in client (RLS `is_admin()`) | Name, phones (tel: links), email, Completed month + evidence, invoice and crew-labor lines each with its source; money as dollars. Non-admins: no query, nothing shown |

## Builds 1533 and 1536 (built as 1534) — House report on every lead, then the full house page (round 10)

| What | Where | Notes |
|---|---|---|
| **Door** | job menu (Sell) tile `jt(dbIc('house'), 'House report', '', 'house')` → `CardinalCitations.openHouse(pr)` | 1533. Every lead; no door score, no knock buttons (those are canvass houses only, 1532) |
| **The page** | `clientHouse(c)` in `cr-cite-script` (1534 replaced 1533's four-tile screen) | Rep screen: aerial photo, address, CRM name, whose lead + Call/Text, talking points, five questions (storm since/before purchase + tornado; roof age + sale vs nearby sales; jobs nearby; new owner: deed, rental, owner-occupancy; size: lidar vs Roofr), More detail (owner from the CRM only, CRM, jobs, money, risk). Then the roof sheet (`hpSheet`, `hpOrder`): drawing, lidar vs Roofr, order estimate (Roofr if `checklist.meas` came from Roofr/Hover, else lidar "check only"), check on site, house & site, storms, footer. Pinned switch House report / Roof sheet / Copy link; dock Roof sheet ↓ / Open job (`window.openProject`). Print prints the sheet only |
| **Own link** | `#house/<lead id>`: boot keeps it in `window.__crHouseLink`; `hpLinkOpen()` | Opens from `cacheProjects` or one `projects` read; a lead the rep cannot see says "not found, or not one of yours" (RLS) |
| **Data** | `house_facts` (`house_facts.sql` 1533, `house_facts_1534.sql` adds `sheet jsonb`) | `facts`: county, storm, roof, jobs, owner (1533) + money, occupancy, tornado, flood (1534). `sheet`: lidar measurements, SVG drawing, small aerial JPEG. Loaded on the PC outside the repo: `roof-sheet/house_batch.py`, `house_extra.py`, `run_leads.py`, `house_load.py`, `house_load2.py`. **No county owner or seller names.** New leads: not automatic yet (needs a Spark job) |
| **Citations line** | `hpCite(c)` | One `city_citations` read by house number + street word (Huber Heights and Dayton only) |
| **Gate** | `gate_1534.js` | 31 checks; supersedes `gate_1533.js` |

| 1537 | Flat or commercial roofs flagged on the house page | `hpFlat()` beside `hpSheet()`; size tile in `clientHouse()`; `.hpflat` CSS | 50%+ of lidar squares not in a pitched face. gate_1537.js |

## Perch 31 (7 Dec 2026) - the crew link camera (deck page 4: "One link. Every photo stamped.")

| What | Where | Notes |
|---|---|---|
| Camera block at the top of the crew link | `panel()` returns `{ top, add }` in api/crew-wo.js; `#crWoCam` after `<body>`, `#crWoCrew` (checkpoints, counts, Complete) where 1522 put it | Address + job type (`jobType(title)`) + client first name (`jobOf()` reads `projects`, `firstName()`); "Your name" (kept on the phone); Take photos / Choose from my phone; black ground, yellow main button, 56-72px targets |
| Shot list | `nextShot()` in `crewPage()` | "Shot list · N of M" + NEXT SHOT from the work order's own checkpoints (en/es). Warns (skipped shot, retake, no name, no GPS, from phone), never blocks. After the list: extra photos (`{extra:true}`, caption "Crew photo") |
| Proof stamp | `stampOf()` server-side; `stampNow()` on the phone | taken_at (phone time, sane window 14 days back / 10 min ahead), lat/lng/place_accuracy_m, heading_deg (iPhone `webkitCompassHeading`, Android absolute orientation) into perch 2's columns; received_at stays the `perch_stamp_received` trigger's and is read back. No new columns, no SQL |
| Phone-picked photos | `source: 'library'` | No stamp whatever the phone sent; Perch already shows "Added from phone · not stamped"; the checkpoint record carries `source:'library'` |
| Offline queue | `crewPage()`: IndexedDB `cardinal-crew-queue` (memory fallback) | Every photo kept on the phone until Cardinal has it; waiting count, Retry, Save to phone / Remove for refused ones; sends on `online`, on return to the page and every 30 s; `qid` makes a resend land once (server checks the path before saving) |
| Gate | `gate_perch31.mjs` | 34 checks (route + Chromium page with real IndexedDB, geolocation, compass event, offline/online, close-and-reopen). RED 12 on origin/main's crew-wo.js |

## Perch 32 (8 Dec 2026) - Checklists, live (deck page 2: "Checklists 2 of 3 done", yellow until done; page 8's header)

| What | Where | Notes |
|---|---|---|
| A job's checklists | `ckLists(p)`, `ckCount(p)` in perch/index.html | Nothing copied: one shot list per trade (`SHOTS`, from Scheduled on; done = every shot has a photo or a "Can't take" note, counted from `S.meta[pid].shots`, the photo queue and `S.cantRaw`, so crew-link photos (perch 31 `shotFor()`) count too) + the Cardinal app's Roofing Inspection Checklist (`checklist.structure`, top level) and General Inspection Checklist (`checklist.general.roof`), counted as done when saved there |
| Big bar "Checklists N of M done" | `ckBar(p)` (replaced `shotBar`), class `clbar ckbar` | Yellow (`--yellow`) until every list is done, then a plain card with a green pill. Phone: under Team chat. Computer: in the status card |
| "N shots missing" | `missHtml(p)` in the status card (`.smiss`, `data-ckshot`) | Opens the hub on the first missing shot (`go('checks', key)`, `ckFocusSoon()`): row marked, scrolled into view, Take it focused |
| The per-job hub | `S.ckHub` (the gallery page in its Checklists mode, gm `'ck'` in history) + `ckHubHtml(p)`; computer: a Checklists tab beside Photos / By shot | Summary, then each trade's shot list with its own count (`byShotHtml(p, true)`: Take it, Can't take it, the photos), then "From the Cardinal app": the inspection checklists (tick + date) and the window measure sheet (link only), each a link to `<crm>#p/<id>/checklists` (`crmBase()`, `crmJobUrl()`) |
| All jobs | `renderCkAll()`, view `'checklists'`; menu row and Home quick button `data-go="checklists"` | Every job the person can see with a checklist, not-done first (most shots missing on top), done ones behind "Show N done". The Coming-soon tag went for Checklists only (Showcase, Send, Report, Estimate unchanged) |
| Not built | - | The window checklist of deck page 8 (one card per window, AI rough opening, quote, send to estimate): a later build; whether it writes `checklist.win_measure` is Theo's call. No SQL |
| Toast | `.toast{...pointer-events:none}` | Words only; it no longer takes a tap meant for the menu's lower rows (Bin sat under it once Checklists added a row) |
| Gate | `gate_perch32.mjs`; `gate_perch1.mjs` updated | 34 checks in Chromium (reuses gate_perch1's FAKE). RED 20 of 25 on origin/main. gate_perch1: the Checklists quick button/menu row/Preview list, the bar text, and By shot reached through the gallery (`BYSHOT32`); 783/801 on this build and on origin/main, the same 18 environment failures (service worker scope, manifest, CompanyCam route paths) |

## Build 1544 (8 Dec 2026) - window measure sheet: Wincore, a 3rd floor, what is there now

| What | Where | Notes |
|---|---|---|
| Wincore brand | `BRANDS` in `cr-wms-script` | Chip beside Andersen and ProVia, saved in `win_measure.brand`. ⚠ There is no Wincore window agreement (only `CONTRACT_TYPES.andersen` / `.provia`, transcribed from the two print masters), so `fillWindowCounts` has no Wincore form to count into. Needs Theo's Wincore contract master first |
| 3rd floor | `FLOORS` gains `['3','3rd floor']`; `wmsRead` accepts `/^(1|2|3|B)$/` | Numbered `3-0N`, grouped and printed after the 2nd floor, before the basement; a "+ 3rd floor window" button. Old data unchanged (no sheet had '3'; an unknown floor still falls back to '1') |
| What is there now | `wmsBlank` gains `color_now`, `grids_now` (Yes/No), `glass_now` (Clear/Obscure) | Fields on each open window; printed under the window type (`nowMore()`) |
| Reader keeps every key | `wmsRead` | Copies every non-null key a window carries over the blank, so a newer writer (Perch) never loses a field when the sheet is opened and saved here |
| Gate | `gate_1544.mjs` (Chromium, the file's own cr-wms-script) | 20 checks; the 1543 file goes red (14 of 18) |

## Perch 33 (8 Dec 2026) - the window checklist (deck page 8 "one card per window"; page 21 "Shoot each window. AI reads it.")

| What | Where | Notes |
|---|---|---|
| Window cards | `winHubHtml(p)`, `winCardHtml()` in perch/index.html; a "Windows" section in the per-job Checklists hub (phone and computer) | Shown when the job's trades include Windows, or it already has cards or a CRM measure sheet. One card per window: photo (Take it / Retake; Upload at a computer), floor chips 1st / 2nd / Basement (the CRM sheet's own three), room chips Kitchen / Living room / Bedroom / Bath + a free text box, the size line, Measured width / height in inches + the sheet's own 1/8 fractions, Remove (tap twice). "+ Add a window" carries the last card's floor. A window job with no other checklist gets a "Checklists · Windows" bar / tab as its way in (`ckBar`, the desk tab) |
| Window photo | `shot_key = 'win.<card id>'` on project_photos, through the normal shot path (`data-shot` -> `openPick` -> camera queue) | Stamped like every Perch shot; the camera sheet says "Window N" (`winShotLabel`) |
| AI rough opening | `winRead()` -> **/api/analyze** (the CRM's existing photo-AI route, staff-gated, Gemini key already in Vercel; no new key, no new provider) with a fixed question asking JSON `{w,h}` in inches | The photo is scaled to 1280px first. 8-240 in. accepted, else "couldn't tell". Shown amber as "AI estimate, verify · about W × H in." until a measured size is typed; clearing the measured size brings the estimate back. The Haiku describe route (api/photo-describe.js) was NOT usable: it is a batch cron whose model may only pick closed enums with no digits |
| Where the cards live | `checklist.perch_windows` = `{ list:[{id, floor, room, ai:{w,h,at}|null, m:{w,wf,h,hf}|null}], at, by, sent_at, sent_by }` | Existing jsonb/text column, merged onto a fresh read (`winCk` + `winWrite`, select('id') so a 0-row write is not called saved). Offline: kept in localStorage `perch.win.<pid>` and sent on `online` |
| Send to estimate | `winSendOpen()` / `winSendDraw()` / `winSendGo()`; pure `winPlan()` + `winApply()` | Writes `checklist.win_measure` in the CRM sheet's exact shape (index.html 1513 `wmsBlank`/`wmsFresh`). Match = same floor + same room (case/space-insensitive), in order. new -> appended; CRM window with no size -> measured size filled; CRM size equal -> nothing; CRM size different -> "CRM says W×H, Perch says W×H", Keep CRM / Use Perch, Send stays off until picked. Cards with no room are not sent. Confirm: "N windows → street, X new, Y already measured". At Send the sheet is re-read; if the plan changed, nothing is written and the new counts are shown |
| AI sizes are never written as sizes | `winAiNote()`, `winNoteSet()` | An AI-only window goes in with w/wf/h/hf BLANK and the note "Perch AI estimate: rough opening about W × H in. NOT measured, verify before ordering." So the CRM sheet still says "Needs size" and its printed sheet says NOT MEASURED. A later measured fill removes the note; a second send does not repeat it. (The CRM's wmsRead drops any key it does not know, so a flag key would not survive a CRM save; the note does) |
| Order screen | none | No CRM screen orders windows from win_measure sizes (the only reader besides the sheet is `fillWindowCounts`, type counts on the agreements). No index.html change |
| Gate | `gate_perch33.mjs` (+ `patch_perch33.py`, `perch33_block.js`) | 43 checks in Chromium on gate_perch1's FAKE, then the CRM's own `cr-wms-script` read of what Perch wrote (exact windows, "Needs size" on the two AI-only, NOT MEASURED x2 in the printed sheet). RED 16 of 22 on origin/main. gate_perch32 34/34, gate_perch30 22/22 |
| Not built (deck p8/p21) | - | AI read of the type now, colour now, grids/glass (only the rough size is read); "What's there" type/glass/tempered on the card; "Going in" set once for all windows (brand Wincore/ProVia/Andersen, type, colour in/out, grids, glass, tempered); 3rd floor (the CRM sheet has 1st/2nd/Basement only); Window N of M paging / "Next window"; the Send button's "N missing" count; the all-jobs Checklists page does not list window-only jobs; windows are not counted in "N of M done" |

### Perch 35 additions (8 Dec 2026) - card design "A+C" and the gaps closed

| What | Where | Notes |
|---|---|---|
| One line per window | `winRowHtml()`, `winCardHtml()`; header `.whd` "Windows · N" + amber `.wtodo` "K to measure" | 56px photo, room (bold), floor (grey), size on the right (look "1 · Quiet", Theo 8 Dec): "35½ × 47" in black over MEASURED, "≈ 36 × 60" grey italic over an orange VERIFY, "—" over NO SIZE. White cards on a 1px #e3e7ec ring. Tap opens it in place (1.5px #15202b ring, `S.winOpen`, one at a time) |
| Open window | `winCardHtml()` | 1st/2nd/3rd/Basement switch; room box + chips under "Change ▾"; W and H boxes with the AI size as grey placeholder, fractions; What's there; Going in; ◂ Back / Next window ▸ (next unfinished); Retake photo / Remove links |
| AI reads more | `WIN_Q`, `winRead()` | One /api/analyze call now asks for w, h, type, colour, grids, glass. Each guess fills an empty field only, marked "AI guess" (`x.guess[k]`) until touched |
| What's there | `now`, `color_now`, `grids_now`, `glass_now`, `tempered` on each window | Written to the sheet's own `now`, `color_now`, `grids_now`, `glass_now` (CRM build 1543); obscure/tempered also -> `glass[]`. Which values were AI guesses -> note line "Perch AI guessed, check: ..." |
| Going in | `d.go` = {brand, type, material, color_in, color_out, grids}; per-window override `x.go` | Top-level `brand` (only if the sheet's is blank), each window's going/same, material, color_in, color_out, grids, blanks only. "Same as now" -> same:true. Note: the CRM sheet's brand chips are Andersen/ProVia only, so Wincore shows as text, and fillWindowCounts counts Andersen/ProVia only |
| 3rd floor | `winFR()` | Written as floor '3', which the sheet reads since CRM build 1543. **Publish order: 1543 first, then Perch** (one repo, one deploy). Against the 1542 sheet the gate goes red on exactly the two CRM-read checks |
| Send count | `.wsend` | "Send to estimate · K missing" while a window has no room or no size (AI or measured) |
| The count | `winList()` in `ckLists()` | The window checklist is one list on the job's "N of M done" and the all-jobs Checklists page: counted once it has a window, or when it is the job's only checklist. Done = every window has a photo, a room and a MEASURED size (AI-only is not done) |
| Gate | `gate_perch33.mjs` (+ `patch_perch35.py`, `perch35_block.js`, `perch35.css`) | 69 checks; red on origin/main (21 of 27) |

## Build 1547 - inspection reports in the hand-built layout (28 Dec 2026)

| What | Where | Notes |
|---|---|---|
| The look | the `<style>` inside `REPORT_TEMPLATE` and `EXTERIOR_TEMPLATE` (marker `cr-rpt-v3`) | Archivo + Inter Tight, inside the document as data URIs (`var CR_RPT_FONTS`, interpolated into both templates; source files in `scripts/fonts_1547/`). **Never make them files on the server**: a font request holds the editor frame's load event open, and the editor wires a report from that event. A report saved before 1547 carries its old stylesheet and is untouched |
| The three parts | sections 3-8 of both templates | `h3.lab` label, `div.act[data-cr-part=found-lead / why-lead / fix-lead]` (the boxed bold line), `p[data-cr-part=why / fix]`. The write-up is still the FIRST `<p class="ph">` after the heading - every older writer depends on that; do not put a `<p>` above it |
| Blank parts | `compactForPrint()` | an unfilled part and its label do not print; the label is an `h3` because that function already hides an h3 whose whole run is blank |
| Who writes them | `igFill()` via `crRptParts()`; `api/inspect-assist.js` | first draft fills only parts still blank; the edit assistant sees them through `aeBlocks` / `AE_PART` |
| No Contents page | both templates | `.toc-row` code in the editor and print path stays for old saved reports |
| Gate | `gate_1547.mjs` (+ `patch_1547.py`) | 30 checks; red on 1545 |

## perch 38 - Report opens the Cardinal app's reports (28 Dec 2026)

| What | Where | Notes |
|---|---|---|
| Report button | `rptBtnHtml(p)` in `perch/index.html` | a link to `crmBase() + '#p/<id>/inspections'`. Perch has no report maker of its own, by decision (Theo, 28 Dec: one report maker) |
| Gate | `gate_perch34.mjs` (+ `patch_perch38.py`) | 15 checks; red on perch 37 |

## Build 1548 - Leads & Jobs: the Board view (kanban)

Theo, 28 Dec 2026: "Can you add a Canban view for the cardinal app". His picks: jobs by stage; a drag saves, with a confirm. Looks from Mobbin (collection "Cardinal"): Attio on the phone, Pipedrive on a desk.

| What | Where |
|---|---|
| List / Board switch | `#ljVw` under the Leads & Jobs title; `ljState.view`, remembered in `localStorage['cr-lj-view']` |
| The board | `#ljBoard`, beside `#ljList` inside `#leadsView`. `ljBoardRender(list)` is called from `renderLeadsView()` with the SAME filtered, sorted list, so search, sort and every filter apply. **Not a new view**: nothing to register in `hideAllViews()` / `navRestore()` |
| Columns | `STAGES` minus Closed and Lost (`LJB_OFF`). Each lane is full height (`align-items:stretch`) so a short column takes a drop anywhere. Phone: one lane is 86% wide with scroll-snap; desk: 264px lanes, sideways scroll |
| Cards | `ljbCardHtml(p)`: name, address, trade, rep, time in stage. **No money.** A tap opens the job (`openProject`) |
| Drag | pointer events in the block's IIFE. Mouse: after 8px. Finger: press and hold 350ms (a swipe still scrolls). Holding at the left/right edge slides the lanes. Closed / Lost are a strip along the bottom, shown only while dragging |
| Saving | `ljbMove()` -> `ljbAsk()` ("Move X to Y?") -> **`setStage()`**, the one stage writer. So the Approved email, the install-photo guard on Completed and the Lost reason all still run. The board has no database write of its own |
| Colours | `--kb-*` with literal fallbacks, dark at the base, flipped once under `:root[data-theme="rb-light"] #leadsView`. Stage colour is only the dot and the 3px spine, never text |
| Gate | `gate_1548.mjs` (47 checks, phone + desk, both themes; RED on 1547) |

No scroll-lock writer, no body observer, no SQL.

## Build 1549 - the Pre-Install Guide is sent by hand, never on booking (29 Dec 2026)

Theo: "The pre roof checklist in the crm. With it auto sending, it could cause issues." Since 1111 booking a build day (`adb.create`) or attaching a job to one (`adb.update`) emailed the client the guide with no confirm. Five sends were on record (`client_guide_sends`); one went to a job still at Prospect, one to a windows job tagged Roofing.

| Part | What |
|---|---|
| Removed | the two `window.__apptEmailPreInstallGuide(...)` calls in `adb.create` / `adb.update` |
| Kept | `CardinalGuide.send` (the job page's Email to client), `sendFor`, the once-per-job record, the editor. `autoOnAppointment` stays exported for old gates; nothing in the app calls it |
| Gate | `gate_1549.mjs` (10 checks; RED 4 on 1548) |

No SQL. Note: `slugForJob()` gives a job with NO trades the roof guide - worth knowing when sending by hand.
