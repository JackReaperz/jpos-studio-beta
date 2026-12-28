# JPOS Studio Beta - Patch Notes

## Patch v5.0.0-alpha.6 (2026-12-29) - "Dead Code Cleanup & Release Boundary Audit"

### Removed & Updated
- **[PRO-TRIAL] Removed Unused Legacy v1 Story Code:** Deleted 1,420 lines of unused v1 story files (`src/story-engine.ts`, `src/story-renderer.ts`, `tests/story.test.ts`) fully superseded by `src/storyboard-model.ts` and `src/storyboard-player.ts` (kept `src/story-art.ts`), and removed `story-engine.ts` from `LEGACY_LARGE_FILES` in `scripts/hygiene-check.mjs`.
- **[CORE] Updated Release Boundary (`docs/RELEASE_BOUNDARY.md`):** Added `src/chart-modes.ts`, `src/decision-brief.ts`, and `src/clarity-controller.ts` to Section 2 (`[PRO-TRIAL]`), marked the entire `src/decision-brief-ui.ts` module as `[PRO-TRIAL]`, and removed the deleted v1 story filenames.

---

## Patch v5.0.0-alpha.5 (2026-12-29) - "[PRO-TRIAL] Storyboard Narrative Beat & Visual Restraint Overhaul"

### Improved
- **[PRO-TRIAL] Calm 3-Beat Narrative Copy (`src/storyboard-model.ts`):** Added `buildNarrativeBeatCopy()` across all 5 priorities (`family_bills`, `hospital_savings`, `income_recovery`, `debt_shield`, `wealth_legacy`) in natural Malaysian English and Bahasa Melayu - pairing a grounded normal-life baseline, a respectful pause-weight line, and a single focal-number quiet-relief headline (with clear `Non-Guaranteed` / `Tidak Dijamin` tags whenever projected cash value is shown).
- **[PRO-TRIAL] Visual Restraint & iPad Pacing (`src/storyboard-player.ts` & `src/styles.css`):** Replaced the top progress bar with a minimal 4-dot indicator, added generous vertical breathing room and subtle tension-to-release surfaces (calm slate -> warm amber shortfall focus -> crisp emerald relief), enforced `44px` minimum height on iPad `Back` / `Next` buttons, and added `220ms ease-out` transitions honoring `prefers-reduced-motion: reduce`.

---

## Patch v5.0.0-alpha.4 (2026-12-29) - "[PRO-TRIAL] Smart 3-Mode Decision Charts"

### New & Improved
- **[PRO-TRIAL] Smart 3-Mode Chart Math & Auto-Detection (`src/chart-modes.ts`):** Added pure `Decimal`-powered chart builders and `detectBestChartMode()` so each plan automatically opens in its most persuasive visual mode: `Medical Inflation` for Evo Signature / Evolusi / Shield medical plans, `Cash Value` for Majestik / Nova / Mega Plus plans with cash value projections, and `Day-1 Leverage` for Hibah / CI / Debt plans like Chinta, Yaqeen, and Inspirasi.
- **[PRO-TRIAL] 3-Mode Decision Chart Upgrade (`src/timeline-chart.ts` & `src/styles.css`):** Registered tree-shaken `BarController` / `BarElement` alongside existing line components, added 38px+ touch-friendly mode switcher pills (`Medical Inflation`, `Day-1 Leverage`, `Cash Value`), Storytelling-with-Data action headlines in EN and BM, illustrative 12%/yr medical inflation curve vs. RM100k company card, horizontal Day-1 leverage bar chart, and guaranteed `chart.destroy()` cleanup on every mode or option switch.
- **[PRO-TRIAL] Universal Life Brief Chart Slot (`src/decision-brief-ui.ts`):** Enabled the Decision Chart mount slot whenever any option is loaded so medical-only and 0-cash-value protection plans also render their optimal chart automatically.

---

## Patch v5.0.0-alpha.3 (2026-12-29) - "Realistic Malaysian Storyboard Benchmarks & Core/Pro Boundary"

### Improved
- **[PRO-TRIAL] Realistic Malaysian Storyboard Presets (`src/storyboard-model.ts`):** Rebalanced all 3 Critical Illness recovery presets (`RM60k`, `RM120k`, `RM220k`) so bed/wheelchair gear stays under RM10k while lost income, private rehab (RM150-RM280/session), and caregiver costs carry realistic Malaysian weights. Updated `family_bills` preset labels to EPF Belanjawanku Klang Valley life stages (`Single w/ Car · RM3k/mo`, `Married Couple · RM5k/mo`, `Family (2 Kids) · RM8k/mo`).
- **[PRO-TRIAL] Live Benchmark Citations (`src/storyboard-player.ts`):** Added subtle `sourceNote` captions right below the Storyboard Frame 2 receipt for Family Bills (EPF Belanjawanku), CI Recovery (Malaysian private rehab), Hospital Savings (15%-16% medical inflation & RM100k+/yr targeted cancer care), and Wealth & Legacy (EPF 2026-2028 Basic & Adequate Savings benchmarks).
- **[CORE] Official Core vs. Pro Release Boundary (`docs/RELEASE_BOUNDARY.md`):** Documented the exact file boundary between `[CORE]` modules safe to backport into Official Free `jpos-studio` and `[PRO-TRIAL]` presentation/share modules, along with a 3-step cherry-pick checklist.

---

## Patch v5.0.0-alpha.2 (2026-12-28) - "Red-Team Security, Trust & iPad Polish Pass"

### Fixed
- **Zero-Knowledge Share Worker Hardening (`worker/share-api.ts`):** Removed the `"*"` CORS wildcard in favor of an explicit `ALLOWED_ORIGINS` allowlist (`403` for unrecognized write origins), added optional `SHARE_WRITE_KEY` write protection, and split KV storage into `blob:<id>` (written once) and `stats:<id>` (tiny counter JSON) so anonymous pings never rewrite encrypted payloads.
- **Expanded PDPA Scrubbing (`src/pdf-engine.ts` & `src/share-crypto.ts`):** Extended `redactNric()` to catch space-separated NRICs (`880101 14 5566`) alongside hyphenated and compact forms, and scrubbed emails, Malaysian phone numbers, and certificate/policy IDs from free-text fields before encrypting share payloads.
- **Reason Why Copy & Honest Coverage Framing (`src/reason-why.ts`):** Fixed duplicated boolean/multi-line diff strings (`+Included (Included)`) and updated Discovery bullets to state exact coverage vs. target (`Covers RMX of your RMY protection target (RMZ gap remaining)`).
- **Safari Memory Leak & Beacon Reliability (`src/share-client.ts` & `src/decision-brief-ui.ts`):** Exported `cleanupTimelineForHost()` to destroy Chart.js instances on every client viewer tab switch and added `pagehide` beacon support for iOS/iPad Safari.
- **Error Catalogue & 0-Rider Parser Wiring (`src/mpos-parser.ts` & `src/import.ts`):** Wired `[JPOS-PDF-001]`, `[JPOS-PDF-002]` (scanned empty-text PDF), and `[JPOS-PDF-003]` into PDF parsing, added a Basic Plan fallback for 0-rider traditional plans (`0754` Inspirasi / `4001` Yaqeen), stripped honorifics when matching client names in batches, and allowed non-blocking Takaful vs. Conventional batch comparisons.

### Improved
- **iPad Touch Targets, Timeline Default & Spouse Print Fit (`src/styles.css`, `src/timeline-chart.ts`, `src/main.ts`):** Enforced `min-height: 38px` on iPad pill/action buttons, defaulted non-crossover timelines to Year 10/20 with an early-years surrender note, tightened 1-page Spouse PDF print spacing, and added a clean prompt if Discovery is opened on an empty workspace.

---

## Patch v5.0.0-alpha.1 (2026-12-28) - "Zero-Knowledge Shareable Client Links & View Tracking"

### New & Improved
- **Zero-Knowledge Browser Encryption (`src/share-crypto.ts`):** Scrubs NRIC numbers via `redactNric()` and strips `raw_preview` / debug fields before compressing with `fflate` and encrypting locally with Web Crypto `AES-GCM` (256-bit). The decryption key stays strictly in the URL `#k=` fragment and is never transmitted to any server.
- **Free-Tier Cloudflare Worker API (`worker/share-api.ts` & `worker/wrangler.toml`):** Added a lightweight Cloudflare KV Worker (`JPOS_SHARES`) with `POST /api/shares` (auto-expiring in 14 days by default, max 30 days, 512KB cap), `GET /api/shares/:id`, anonymous `POST /api/shares/:id/ping` (`{ tab, seconds }` only, zero PII/IP), and bearer-protected `GET /api/shares/:id/stats`, plus a 3-step deployment guide in `docs/SHARE_SETUP.md`.
- **Read-Only Client Viewer & Agent Link Activity (`src/share-client.ts`):** Opening `?share=<id>#k=<key>` decrypts locally into a clean read-only client view (`Matrix | Brief | Story | Spouse`) with anonymous tab-time beacons. Agents get a `Share Link` popover in the top toolbar to copy WhatsApp-ready links and refresh anonymous view stats (`Opened 3x · Spouse Page 48s · Matrix 32s`), while offline GitHub Pages mode continues working cleanly when `VITE_SHARE_API_URL` is unset.

---

## Patch v4.4.0-alpha.3 (2026-12-28) - "60-Second iPad Needs Discovery -> Storyboard Bridge"

### New & Improved
- **60-Second iPad Needs Discovery (`src/needs-discovery.ts`):** Added a 100% offline, PDPA-safe interactive discovery screen accessible from the top toolbar (`Discovery`) and Present Mode HUD (`Discovery | Matrix | Brief | Story | Spouse`) with 4 thumb-friendly sliders (`Monthly Family Bills` with `3 / 5 / 10 yrs` runway pills, `Debts to Clear`, `Recovery & Care Buffer`, and `Protection You Already Have`) plus a live inline SVG Gap Ring (`Covered` vs `Unprotected Gap`).
- **One-Tap Bridge into Storyboard Frame 2:** Tapping `Apply to Storyboard & Quote` saves the prospect's numbers into `state.needs_discovery`, automatically picks their largest priority bucket (`family_bills`, `debt_shield`, or `income_recovery`), seeds Storyboard Frame 2 with their exact RM target, and jumps straight into the live receipt comparison.
- **Reason Why Card Personalization:** `buildReasonWhySummary()` now references the client's own discovery monthly bills and total protection target / gap in both EN and BM whenever `state.needs_discovery` has an unprotected gap.

---

## Patch v4.4.0-alpha.2 (2026-12-28) - "Interactive Touch Timeline Chart (Paid vs. Cash Value)"

### New & Improved
- **Interactive Touch Timeline Chart (`src/timeline-chart.ts`):** Added a tree-shaken Chart.js (`4.6.4`) timeline chart inside Life Brief (Live Preview & Present Mode) comparing **Total Paid** against **Projected Cash Value - Scenario Y (Non-Guaranteed)** with an optional toggle for **Conservative - Scenario X (Non-Guaranteed)**.
- **Crossover Badge & Live 3-Metric Readout:** Automatically pins the first year where projected Scenario Y cash value reaches or exceeds Total Paid (`Crossover at Age X (Yr Y) · Non-Guaranteed` / `Titik Pulang Modal pada Umur X (Thn Y) · Tidak Dijamin`) and updates Age/Year, Total Paid So Far, and Projected Cash Value + Net Delta live as you drag.
- **iPad-Friendly Age Scrubber & Memory Cleanup:** Added a thumb-friendly range slider right below the chart (auto-hidden in `@media print`) and guaranteed `chart.destroy()` cleanup before every re-mount or view switch to prevent iPad Safari canvas leaks.

---

## Patch v4.4.0-alpha.1 (2026-12-28) - "Auto-Generated 'Why We Picked This Plan' Card"

### New & Improved
- **Auto-Generated "Why We Picked This Plan" Card (`src/reason-why.ts`):** Added a concise 2-to-3 bullet summary card directly on the Spouse Page (Live Preview, Present Mode, 1-Page Spouse PDF, and WhatsApp PNG) in both English (`Why We Picked This Plan`) and Bahasa Melayu (`Kenapa Pelan Ini Dipilih`).
- **Real RM Trade-Offs & Value Anchors:** Uses `buildSemanticDiff()` to highlight exact annual/monthly savings (for budget-friendly picks) or daily upgrade cost plus added coverage (for higher-tier picks), paired with the hero plan's core protection limit and built-in safeguard (Waiver, deductible structure, or clearly labeled Non-Guaranteed cash value).
- **Custom Override Ready:** Added optional `reason_why_override?: string[]` to `ProposalState` so custom advisor edits stay preserved cleanly while keeping older saved proposals 100% compatible.
- **1-Page Print Safe:** Styled `.reason-why-card` with compact `@media print` rules (`break-inside: avoid`) so the Spouse Summary stays comfortably on a single A4 page.

---

## Patch v4.3.0-beta.8 (2026-12-28) - "Evo Signature Dual Deductible, R&B 20% Escalator, Medical Table Completeness & Error Catalogue"

### Fixed
- **Evo Signature Dual Deductible (`TGJ` vs `Non-TGJ`):** Widened the PDS deductible scan window to 90 characters, continued scanning full PDS pages for both TGJ and Non-TGJ amounts before breaking early on Signature plans, and normalized single RM500 Signature deductibles to `RM500 @ TGJ Hospital` / `RM1,000 @ Non-TGJ Hospital` while preserving explicit pairs and `Zero Deductible`.

### New & Improved
- **Room & Board 20% / 5-Year Escalator & Max R&B Cap:** Added structured medical metadata in `src/data/product-catalog.json` for `i-Medi Signature` and `i-Medi Evolusi`. Comparison matrix cells now show `(Increases by 20% every 5 yrs subject to no claims)` and `Max R&B = RM.../Day` (2x base R&B).
- **Complete Medical Table Details:** Automatically appends `No Lifetime Limit` under `Annual Limit`, inserts the `Outpatient Benefits` row (`5% co-takaful up to RM500/cert yr @ GE Panel Clinics for 12 Specified Illnesses`) right below `Deductible`, and displays `(Auto Extension Until Age 100)` on Signature/Evolusi plans maturing at Age 80.
- **Centralized Error Catalogue (`src/error-catalog.ts` & `docs/ERROR_CATALOG.md`):** Added structured `JPOS-PDF-*`, `JPOS-PARSE-*`, and `JPOS-EXP-*` error codes with `formatCatalogError(code, detail?)` and a quick-reference troubleshooting table.

---

## Patch v4.3.0-beta.7 (2026-12-28) - "Catalog Parser Wiring, Shared Utils & Auto Hygiene Guard"

### Fixed
- **Plan-Code Rider Hijack Prevention:** Removed the 7 base plan codes (`0738`, `0754`, `0758`, `0764`, `4001`, `4004`, `4005`) from the `basic_death_tpd` rider entry so combined strings like `"0738 - J184 Medi Evolusi 200"` always resolve to the actual medical rider (`medical_evolusi`) instead of Basic Death/TPD.
- **Longest-Code-First Matching:** Multi-token rider codes such as `"J89 T ELCI"` now match before shorter substrings like `"J89"`, preventing early-stage CI riders from being misclassified as standard accelerating CI.

### New & Improved
- **Catalog Plan Lookup Wired into MPOS Parser:** Connected `matchPlanFromCatalog()` into `src/mpos-parser.ts` so plan codes and shorthand names (like `0754` / `Inspirasi` -> `i-Great Inspirasi` and `4001` / `Yaqeen` -> `i-Great Yaqeen`) resolve cleanly to canonical plan names while keeping Evo, Mega Plus, Nova, Majestik, and Chinta behavior unchanged.
- **Shared Utility Modules:** Consolidated copy-pasted `esc()` and `escAttr()` helpers into `src/html-utils.ts`, moved `parseMoney()` into `src/money.ts`, deduplicated `matchCatalogItem<T>()` in `src/product-catalog.ts`, and removed the duplicate `translateSectionLabel()` from `src/proposal-renderer.ts`.
- **Automatic Local Hygiene Guard (`npm run check:hygiene`):** Added a fast zero-dependency script (`scripts/hygiene-check.mjs`) and `.agents/rules/code-hygiene.md` to catch duplicate top-level helpers, accidental em dashes, and oversized new files before every release.

---

## Patch v4.3.0-beta.6 (2026-12-27) - "Product-Name Columns, Inline Table Diffs, Moveable Diff Card & Name Formatting"

### New & Improved
- **Product-Name Column Labels (`Evo 1`, `Evo 2`, `Nova 1`, `Nova 2`, `Chinta`):** Replaced generic `Option A / B / C / D` auto-labels with short product names so you and clients can scan plans instantly (unique plans show as `Chinta`; duplicates auto-number as `Evo 1`, `Evo 2`).
- **Auto-Capitalized Client Names & Title-Case Honorifics:** Extracted PDF client names now auto-capitalize cleanly (`ahmad razak` / `AHMAD RAZAK` -> `Ahmad Razak`, keeping `bin` / `binti` / `a/l` lowercase) and convert ALL-CAPS honorifics (`MR`, `MRS`, `ENCIK`, `PUAN`, `DR`, etc.) to normal first-letter capitalization (`Mr`, `Mrs`, `Encik`).
- **Moveable & Resizable Plan Difference Window:** Drag the `PLAN DIFFERENCE` header bar anywhere on screen (mouse or touch) and resize from the bottom-right corner handle so it never covers the matrix or skin.
- **High-Contrast Inline "Before vs After" Table Diffs:** Turning on `Diffs Only` now tags the compared columns with **BEFORE** and **AFTER** header badges (including the monthly delta) and highlights every changed `AFTER` cell directly inside the matrix with bright green/red delta badges matching the Plan Difference card.

### Fixed
- **Present Mode Daily Cost Breakdown Restored:** Moved `#present-daily` outside `.present-hud`'s horizontal scroll container so tapping any plan column in Present Mode reliably displays the floating daily cost estimate and delta chips again.

---

## Patch v4.3.0-beta.5 (2026-12-27) - "Full GETB Plan & Rider Code Catalog"

### New & Improved
- **All 7 Great Eastern Takaful Base Plans Mapped (`product-catalog.json` v4.3.0):** Added structured plan definitions and a new `matchPlanFromCatalog()` lookup for `i-Great Evo` (`0738`), `i-Great Inspirasi` (`0754`), `i-Great Nova` (`0758`), `i-Great Mega Plus` (`0764`), `i-Great Yaqeen` (`4001`), `i-Great Majestik` (`4004`), and `i-Great Chinta` (`4005`) with entry age bounds, payment terms, and product types.
- **Full Internal GETB `J`/`A` Rider Codes & Dependency Metadata:** Added internal codes (`J200`, `J201`, `J183`, `J184`, `J187`, `J190`, `J107`, `J135`, `J79`, `J99`, `J137`, `J113`, `J42`, `J98`, `J138`, `J112`, `A402`, `J125`, `J126`, `J96`, `J97`, `J407`, `J169`, `J72`, `J139`), 6 distinct new rider entries (`Shield Step Up 150`, `CI Unit-Deducting`, `Contributor Plus`, `Provider Assist`, `Contributor Assist`, `Protection Booster`), `requires_codes` / `replaces_codes` relationships, `requires_payer` / `unit_deducting` flags, and `commission_profile` tagging.
- **Dev Note:** Schema validation in `src/product-catalog.ts` now validates `plans`, rider dependencies, and `commission_profile` via Valibot while keeping `matchRiderFromCatalog()` 100% backwards-compatible.

---

## Patch v4.3.0-beta.4 (2026-12-27) - "UI/PDF Boundary Fixes & 5 Evidence-Backed Storyboard Concepts"

### New & Improved
- **Expanded Storyboard to 5 Malaysian Concepts (Step 0 -> Live Frame 2 Math):**
  - **1. My Family's Bills** (`RM3k / RM5k / RM8k/mo` - 5-year household runway).
  - **2. My Hospital Savings** (`RM50k / RM85k / RM150k` - private hospital invoice).
  - **3. Recovery & Care Costs (Critical Illness Lifestyle)** (`RM60k / RM120k / RM220k`): Based on Malaysian post-stroke & cancer out-of-pocket studies (Galen Centre / NIH Malaysia) covering Caregivers & Spouse Lost Wages, Wheelchairs & Home Beds, Home Ramps & Grab Bars, Private Physio, and Outpatient Travel that medical cards do not pay.
  - **4. My Family's Debts (Debt Shield)** (`RM250k / RM450k / RM800k`): Household Debt Ledger showing % cleared on Day 1 and any **Surplus Left for Family**.
  - **5. Future Wealth & Legacy** (`RM100k / RM250k / RM500k`): Compares **Years to Save Manually** vs **Day-1 Estate Value** + highest-year Projected Cash Value (explicitly marked Non-Guaranteed).
- **5 New Auto-Detected Bill Icons:** Added offline inline SVGs for `wheelchair`, `caregiver`, `rehab`, `education`, and `retirement`.

### Fixed
- **`JPOS BETA` Top-Left Pill Badge:** Auto-width single-line pill so text no longer wraps tightly inside a circle.
- **`PLAN DIFFERENCE` Floating Card Overflow:** Stacked monthly & daily delta inside `.fdc-pill` and locked `overflow: hidden; box-sizing: border-box;` so wide amounts like `+RM315.85/mo` never poke past the right border.
- **Spouse Summary PDF Print Mismatch:** Scoped mobile stacking rules strictly to `@media screen and (max-width: 780px)` and locked A4 3-column / 2-column grid parity inside `@media print` so printed PDF matches the on-screen preview 1-for-1 on a single page.
- **Spouse Summary & Cash Value Copy Polish:** Cleaned `"lock If Diagnosed CI (RM350,000)"` -> `"lock RM350,000 Critical Illness protection"`, and stopped `"Regular Monthly"` from prefixing Cash Value card titles.

---

## Patch v4.3.0-beta.3 (2026-12-27) - "Floating Green/Red Diffs, 10-Objection Checklist & Dual-Coding Icons"

### New & Improved
- **Floating Semantic Diff Card (`Diffs Only`):** Turning on `Diffs Only` on the Matrix (in both Live Preview and Present Mode) now opens a compact **Plan Difference** floating card showing `From -> To` with customer-perspective **Green / Red polarity**:
  - Lower price / savings = **Green**; higher price / cost = **Red**.
  - Higher coverage / added benefit = **Green**; lower coverage / removed benefit = **Red**.
  - Includes 1-tap `From` / `To` plan selectors and a swap button (`⇄`) while dimming identical rows on the Matrix.
- **10-Question Malaysian Objection Bank + Multi-Select Checklist Dropdown:** Expanded Spouse Summary objections from 6 to 10 (adding *Existing Plan*, *Claim Process*, *Cancel Early / 15-day Free-Look*, and *Shariah Compliance* for Takaful / *BNM & PIDM Regulation* for Conventional) inside a clean multi-select checklist dropdown (`Questions (N selected)`) with inline removable active tags. Supports **1 to 4** questions smoothly with adaptive 1 / 2 / 3 / 2x2 grid layouts.
- **Dual-Coding Inline SVG Icons:** Added crisp, offline SVG icons to every protection card on both **Life Brief** and **Spouse Summary**, plus warm partner-greeting and Q&A icons to boost visual memory recall on WhatsApp PNG and 1-Page PDF exports.

### Changed
- **Button Color Hygiene:** Removed gold styling from `Spouse Page` / `Spouse` view switches so gold stays strictly reserved for **Export** actions (`Word`, `WhatsApp PNG`, `1-Page PDF`).
- **Context-Aware `Diffs Only`:** Automatically hides `Diffs Only` whenever you leave the `Matrix` view (hidden on `Life Brief`, `Story`, `Spouse`, and single-option quotes).

---

## Patch v4.3.0-beta.2 (2026-12-27) - "Full-Page Spouse Summary & Mock-Up Bill Storyboard"

### New & Improved
- **Interactive Mock-Up Bill Storyboard (Frame 2):** Replaced abstract comparison cards with a crisp Malaysian mock-up bill/invoice receipt featuring **1-tap lifestyle presets** (`RM3k / RM5k / RM8k/mo`, `RM50k / RM85k / RM150k`, `RM4k / RM6k / RM10k/mo`), **custom bill typing with live auto-detected SVG icons** (home, car, food, kids, parents, utilities, surgery, medicine, hospital, salary, loan, receipt), and **live side-by-side calculation cards** (*Covered* vs *Shortfall* + where the gap comes from) that update instantly when switching Option A / B / C.
- **Full-Page Spouse Summary (Written Directly to the Partner):** Promoted Spouse Sheet out of a pop-up modal into its own clean **4th full page** (`Matrix | Brief | Story | Spouse`) in both Live Preview and Present Mode, addressed warmly *to the spouse* so it captures the final 20% of the family decision naturally.

### Changed
- **Zero Internal/Sales Labels Exposed:** Replaced all meta headings with natural prospect-facing language (`"BLUF LIFE BRIEF"` -> `"AT A GLANCE"`, `"THE QUIET REFRAME"` -> `"WHAT THIS COSTS PER DAY"`, `"SPOUSE LEAVE-BEHIND"` -> `"SUMMARY TO SHARE AT HOME"`, `"TWO DIFFERENT TOMORROWS"` -> `"WHEN THE BILL ARRIVES"`).
- **Clearer Life Brief Flow:** Added a natural 1-line framing sentence and subtle numbered section cues (`1. WHAT THIS COVERS` -> `2. QUICK FAMILY PRIORITY CHECK`) so prospects and agents immediately know how to walk through it together.

### Fixed
- **Hidden `Balancer` Rider on `i-Great Mega Plus`:** Filtered out the internal `Balancer` funding rider from comparison matrices and spotlight delta chips automatically.

---

## Patch v4.3.0-beta.1 (2026-12-27) - "Upstream v4.2.1 Sync + Unified Clarity & Visual Diff"

### New & Improved
- **Full Upstream Sync (`jpos-studio` v4.2.1, `3127d4a`):** Brought all 6 office releases (`v4.1.2` through `v4.2.1`) into `jpos-studio-beta`: universal MPOS parser, `product-catalog.json`, PDF parsing progress bar, Force Refresh / iPad PWA stale-CSS self-heal, full EN/BM editor sync, Word export fixes, 2-date WhatsApp close builder, and safe-area padding.
- **Unified Live Preview + Present Mode Clarity Controller (`src/clarity-controller.ts`):** Tap-to-Spotlight Floating Card, `Diffs Only` row dimming, **Life Brief**, and **1-Page Spouse Decision Sheet** share one controller and behave identically in both Live Preview and Present Mode (Quick Edit stays 100% protected).
- **Low-Text Floating Spotlight Card:** Tapping any column shows `Est. RMX.XX/day`, a 1-tap `vs [Option]` baseline switcher, and up to 4 short numeric delta chips with strict **Cost vs Benefit** row classification (`Total Contribution` / `Balancer` are never mislabeled as benefit gains or "smaller cushion").
- **`Diffs Only` Matrix Toggle:** Dims identical rows to 28% opacity in both Live Preview and Present Mode so changing figures pop immediately.
- **Visible Sun / Moon Theme Toggle:** Direct icon button in the top bar.

### Changed
- **BLUF + SBAR Life Brief:** Shows ONLY the top 3 actual strengths of the quoted plan (zero "Not Included" filler cards) plus a compact 1-row 3-step Priority Check adapting across all Takaful and Life concepts.
- **Airy 4-Block 1-Page Spouse Decision Sheet (WhatsApp PNG + 1-Page PDF):** Compressed to 4 clean blocks: (1) BLUF Header + `RM/day`, (2) Top 3 Actual Plan Strengths, (3) 2 tailored spouse Q&As (1-tap swap from 6-objection bank), and (4) 1 clear Next Step + honest compliance footer.

### Fixed
- **Waiver vs Critical Illness Extraction Bug:** `Waiver of Contribution (CI / TPD) = Included` is never misread as a CI lump-sum payout. `i-Great Mega Plus` now surfaces Hibah Death/TPD, Accidental Death up to 300%, and Year 20 Cash Value + Waiver.
- **Present Mode HUD & Bottom Cut-Off:** Locked `.present-hud` to a single non-wrapping row and added proper bottom clearance in `#present-stage`, `#present-brief-host`, and `fitScale` so nothing overlaps the footer, 6-pillar strip, or action buttons.
- **Storyboard Teal Bridge Highlight:** Distinct Icon Legacy Teal (`#00A9B5`) row highlight with crisp dark-teal `#073640` white-text label cells and top-right bridge banner (never covering the logo).

---

## Patch v4.2.1 (2026-12-24) - "iPad Home Screen PWA Hotfix"

### New & Improved
- **1-Tap "Force Refresh / Check Update"**: Added a dedicated refresh option inside the `...` menu so iPad Home Screen PWA users (without a browser refresh bar) can check for updates anytime while preserving their autosaved draft.
- **Auto-Update on iPad Resume**: Waking the Home Screen app from the background now quietly checks for new releases and reloads cleanly when idle (or shows a `Tap to Update` banner if you have active edits).

### Bug Fixes
- **Fixed Unstyled HTML / Broken CSS on iPad Home Screen PWAs**: Navigations now fetch fresh `index.html` over the network first (with offline cache fallback), and a loop-guarded stylesheet recovery script self-heals any stale cache automatically.
  - *Dev Note*: Serving `index.html` Cache-First while deleting older hashed asset caches on Service Worker activation caused standalone iPad PWAs to request deleted `.css` and `.js` hashes.
- **Fixed iPad Status Bar Overlapping Top `JPOS` Logo**: Added `env(safe-area-inset-top)` padding to `.topbar-wrap` so the floating header sits cleanly below the clock and status bar in standalone mode.

---

## Patch v4.2.0 (2026-12-24) - "Universal MPOS Parser, Product Catalog & Trap Detection"

### New & Improved
- **Universal MPOS Parser with Zero-Drop Rider Pass-Through**: New or unlisted riders are never silently dropped. Any unrecognized rider code flows straight into the comparison matrix with its raw name, term, sum covered, and contribution, flagged with a subtle `Unmapped` pill in Step 4 so you can review or rename it on the spot (never shown on exported PDF, Word, or PNG).
- **Declarative Product Catalog (`product-catalog.json`) + Fuzzy Rider Matching**: Powered by Valibot schema validation and local `Fuse.js` fuzzy matching to recognize messy rider code variants (like `J89 T LCI`, `T-LCI`, or `Early Lifetime CI`) offline across Great Eastern Takaful and Conventional plans.
- **Automatic Keyword & Trap Detection**: Single-pass scanner inspects every page of your uploaded MPOS PDFs for **Accelerated CI**, **Early CI Cap**, **Juvenile Lien**, **Deductible / Co-Takaful**, and **Promo / Campaign** clauses, auto-populating bilingual Step 5 warning notes, an `"Auto-Detected from PDF"` chip summary, and feeding detected promo/product signals into the Poster and Nano Banana brief.
- **PDPA-Safe `?debug=1` Layout Inspector**: Appending `?debug=1` to the URL unlocks a local `Debug: Export Redacted Layout JSON` button in Step 1 that exports table header coordinates, rider match confidence scores, and triggered rule IDs with strict PII scrubbing (client names, NRIC, DOB, phones, emails, policy numbers, and addresses stripped).

### Technical / Dev Notes
- Built a 3-layer offline parsing architecture: Layer 1 dynamic Benefit Table extraction + zero-drop pass-through, Layer 2 Valibot-validated `product-catalog.json` with `Fuse.js`, and Layer 3 zero-dependency Aho-Corasick single-pass keyword automaton.

### Coming Next
- **v5.0 Free/Plus Modes & Dedicated Wealth Storyboard**: Purpose-built cashflow storyboard layout for `i-Great Majestik` and savings plans, plus streamlined advisor tiers.

---

## Patch v4.1.5 (2026-12-24) - "Word Match, Larger Poster & 2-Date WhatsApp Close"

### New & Improved
- **Enlarged Offline WhatsApp PNG Preview + Lightbox**: Stacked the WhatsApp PNG tab vertically so the poster renders large and crisp at ~700px-960px wide, with an `Expand Preview` / click-to-zoom lightbox right above the Nano Banana brief.
- **Editable WhatsApp Pitches + 2-Date Appointment Close Builder**: Replaced the old EN/BM slot text inputs with a compact 2-option date/time/location builder (`DD/MM/YYYY`, quick-fill chips for `Zoom`, `Google Meet`, `Coffee`, `Office`, and 3 localized EN/BM closing styles). Both EN and BM pitch boxes are now directly editable textareas with `Reset` buttons.
- **Stacked Step 5 Custom Notes Cards**: Custom notes (`Early CI Cap`, `Accelerated CI Note`, and `+ Add Note`) now stack cleanly into a full-width title bar on top and a 3-row resizable textarea below so long notes never clip.
- **Full EN / BM Sync in Step 4 Editor & Suffixes**: Toggling `EN | BM` now translates Step 4 section headers, benefit labels, option column names (`PILIHAN A`, `PILIHAN B`), and `/mo` -> `/bln`, `/yr` -> `/thn` suffixes (including `Balancer` rows) across the editor, preview, PDF, Word, Poster, and WhatsApp pitches.

### Bug Fixes
- **Matched Word (`.docx`) Letterhead, Header Prices & Included Cells to Live Preview**: Preserved exact PNG logo aspect ratios, cleaned up option header `/mo` and `/bln` spacing, and rendered `✓ Included` / `✓ Termasuk` on a clean cell background instead of flooding the whole cell green.
  - *Dev Note*: Hardcoded logo dimensions stretched the PNG aspect ratio, tight paragraph spacing cramped `/mo` runs, and green cell shading on `Included` diverged from the clean badge style in the live preview.
- **Translated BM Option Tier Names in WhatsApp Pitches**: `Core`, `Balanced`, `Enhanced`, and `Max Shield` now translate cleanly to `Teras`, `Seimbang`, `Dipertingkat`, and `Perlindungan Maksimum` in BM WhatsApp messages.

### Coming Next
- **v4.2 Universal Parser & Keyword Detection**: Automatic detection for new and unlisted Great Eastern plans, plus smart warning strips (such as Accelerated CI and Juvenile Lien).

---

## Patch v4.1.4 (2026-12-24) - "Word Grid Lock, Draft Recovery & Storytelling"

### New & Improved
- **Clean Refresh with Non-Intrusive Draft Recovery**: Refreshing the page now opens a clean workspace instead of auto-loading your previous client table, while silently saving drafts in IndexedDB and offering a dismissible `Restore Draft` / `Dismiss` banner at the top of Step 1.
- **Hero Story Card WhatsApp PNG Poster**: Redesigned the offline PNG poster into a clean editorial story card with a Plan + Life-Application headline, optional promo ribbon, 3 Life-Impact Highlight Cards, and a horizontal price-chip strip that handles 1 to 5 options cleanly in both Portrait and Landscape.
- **Dynamic Life-Application Nano Banana Brief**: The 1-click image prompt now detects Plan Archetype (Medical Shield, Wealth & Legacy, Income & CI, Child Milestone, or Universal Life), active Concept Frame, and promo keywords to write an editorial visual brief instead of duplicating the comparison table.
- **5 WhatsApp Pitch Templates (EN & BM)**: Switch between **Warm Follow-Up**, **Cold Blast**, **Hot Closer**, **Warm Reconnect**, and **Mini-Table** right inside the WhatsApp Pitches tab, all populated with live RM figures, detected promos, and your advisor contact.

### Bug Fixes
- **Fixed Word (`.docx`) Table Columns Collapsing to 1-Character Slivers**: All exported Word tables now lock balanced widths across 1 to 5 options in both Portrait and Landscape A4.
  - *Dev Note*: `docx/html` omitted `<w:tblLayout w:type="fixed"/>` and balanced `<w:tblGrid>` / `<w:tcW>` widths, causing Microsoft Word to auto-shrink Option A and Option C; Word exports now build native OOXML fixed-layout tables directly.

### Coming Next
- **v4.2 Universal Parser & Keyword Detection**: Automatic detection for new and unlisted Great Eastern plans, plus smart warning strips (such as Accelerated CI and Juvenile Lien).

---

## Patch v4.1.3 (2026-12-24) - "Word Polish, Patch Notes & Faster Workflow"

### New & Improved
- **In-App "What's New" Patch Notes**: Open full Steam-style patch notes anytime from the `...` More menu or by clicking the `JPOS Studio · v4.1.3` version label.
- **Live PDF Parsing Progress Bar**: Step 1 now shows a sleek progress bar while the local PDF engine loads, decodes each file (`Decoding PDF X of Y`), and builds your comparison matrix.
- **Tidier Stacked Step 4 Matrix Cards**: Benefit rows now stack into two clean lines (drag handle, section pill, and delete button on top; full-width bold Benefit Name below) so long labels like `Term of Contribution` never get clipped on desktop or iPad Split View.
- **Single Taller Best Advice Box with EN/BM Switch & Clear**: Step 5 now uses one taller, resizable textarea with a compact `EN | BM` pill toggle and a one-tap `Clear` button instead of two stacked boxes.
- **1-Tap Early CI Cap & Accelerated CI Notes**: Added `+ Early CI Cap` and `+ Accelerated CI Note` quick-insert buttons in Step 5 with duplicate protection and full Bahasa Malaysia translation for both labels and standard wording.

### Bug Fixes
- **Fixed Unreadable Dark Text & Stacked Layout in Word (`.docx`) Exports**: Feature column labels now stay crisp white on dark teal/theme cells, and the top branding strip, client metadata bar, full-width shaded plan banner, and 6-pillar footer all render side by side instead of stacking vertically.
  - *Dev Note*: `docx/html` ignores CSS Flexbox and Grid and did not inherit the feature-column text color, so Word exports now use borderless HTML table layouts and explicit `color` rules on `.feat-col` and `.sheet-plan-banner`.

---

## Patch v4.1.2 (2026-12-24) - "Themes, Kids & Full BM"

### New & Improved
- **Advisor Name on Exports**: Your name now shows up right next to your phone number on the A4 PDF, PNG Poster, and Word (.docx) sheet.
- **Optional "Prepared by:" Toggle**: Prefer just `Jayhan Aidi · 011-16941993` instead of `Prepared by: Jayhan Aidi · 011-16941993`? Toggle it on or off in Step 2 (switches to `Disediakan oleh:` in BM).
- **Full Bahasa Malaysia (BM) Translation**: Flipping to BM now translates benefit row labels, gender, occupation class, payment mode, option headers, cash value rows, standard note labels, and active Concept Frame advice (with optional custom BM advice).
- **Smart Cash Value Year Feedback**: Typing custom years now tells you right away if a year is invalid or does not exist in the uploaded PDF (and shows which years are available).

### Bug Fixes
- **Fixed Template Color Themes snapping back**: You can now freely switch color palettes on both single-plan and multi-plan comparisons without the app overriding your choice (including on iPadOS/Safari and the WhatsApp PNG poster).
  - *Dev Note*: `visiblePlan()` was hardcoding the theme back to `"multi"` on every redraw and `<select>` bindings only listened to `"input"` instead of `"change"`.
- **Fixed Child Medical Plans assuming Age 80 instead of Age 25**: Juvenile MPOS PDFs (like 19-year child plans) now read the child's actual coverage term, store per-rider terms, and note shorter medical rider maturity ages in the matrix.
  - *Dev Note*: Multi-line Basic Plan labels and merged `"Coverage Term"` headers caused `parseBenefitTable()` to miss `19` and fall back to the full certificate term, and Page 2 could grab the parent's details instead of the Person Covered block.
- **Fixed Cash Value Year Presets wiping edits or dropping rows**: Applying custom years now keeps your manual edits, deduplicates and sorts numbers, replaces old/BM/Majestik cash value rows cleanly, and keeps missing year rows visible as `"-"`.

---

## Patch v4.1.1 (2026-12-23) - "Stability & Offline Polish"

### New & Improved
- **Safer Quote Saving**: Saving a quote with an existing title now auto-names it `(2)` instead of silently overwriting your older client quote.
- **Storage & Guest Mode Notices**: Added clear inline warnings if browser storage is full or if you try to save while in Guest Mode.
- **Bilingual A4 Overflow Dialog**: Replaced the harsh browser popup with a clean in-app EN/BM modal when a table is too tall for one A4 page.
- **Faster Offline Updates**: New app updates now activate cleanly in the background and show a reload notice.

### Bug Fixes
- **Fixed Locked PDF Batch Skip**: Clicking **Skip** on a locked PDF no longer traps you when unlocked PDFs were uploaded in the same batch. Non-password file errors now show a proper `"Failed to open"` badge instead of `"Wrong password"`.
- **Fixed Stuck PDF Engine After Offline Hiccup**: If the PDF engine fails to load once, retrying now works without refreshing the whole tab.
  - *Dev Note*: The failed WASM loader was being cached in memory, and passwords were stored in a shared variable instead of passed per file.
- **Lighter App Download**: Removed ~168 KB of unused duplicate logo files and locked all 12 package versions so future builds stay predictable.

---

## Patch v4.1.0 (2026-12-22) - "Profiles, Quick Edit & Precision Parsing"

### New & Improved
- **Agent Profiles & Shared PC Mode**: Switch between multiple advisors (each with their own Name, Phone, Address, Logos, and Quotes Library) or launch a clean Guest session on shared agency computers.
- **Batch Password Unlock**: Drop multiple password-protected MPOS PDFs at once and unlock them together in one dialog without storing passwords on disk.
- **Quick Edit & Resizable Split Pane**: Tap cells directly on the live preview to edit them in place, and drag the center divider to resize the editor and preview panes on desktop or iPad.
- **Interactive Help & Quick Tour**: Added a 4-tab onboarding guide with a one-click sample quote loader for new advisors.
- **A4 Print Overflow Protection**: Dense 4-plan and 5-plan comparisons automatically compact spacing first and warn you before exporting an incomplete PDF page.

### Bug Fixes
- **Fixed Split MPOS Contributions & Wrapped Majestik Totals**: Contribution rows split across lines or columns now parse as complete amounts and cross-check against printed totals.
  - *Dev Note*: Ambiguous Benefit Table cells and wrapped Majestik Basic Plan totals previously let partial figures slip through without validation.
- **Fixed Deductible Parser & Consistent Manual Edits**: Deductible strings now extract cleanly from MPOS riders, editing amounts keeps matrix rows in sync, and recommendations stay explicit instead of auto-guessing.

---

## Patch v4.0.1 (2026-12-21) - "Presenter Spotlight & Offline Exports"

### New & Improved
- **Offline WhatsApp PNG Poster & Word (.docx) Export**: Generate shareable 4:5 / 16:9 PNG posters and editable Word documents directly in the browser with zero cloud uploads.
- **Presenter Spotlight & Daily Cost Pill**: Tap any option column in Present Mode to highlight it in place and show its `RM/day` estimate to clients.
- **Printed Majestik Account Reading & Live Headings**: Reads actual printed Majestik surrender accounts and refreshes comparison headings live as columns change.

### Bug Fixes
- **Aligned Preview & Print Gridlines**: Softened matrix gridlines and matched screen preview spacing to A4 print output.
- **Validated MPOS Imports**: Added schema validation on imported quotes so malformed PDF data never corrupts the active proposal.

---

## Patch v4.0.0 (2026-12-21) - "TypeScript + PDF Oxide WASM & iPad Present Mode"

### New & Improved
- **Next-Gen Offline Engine**: Migrated the studio to TypeScript, Vite, and local PDF Oxide WASM for fast, private MPOS PDF decoding with zero hidden fallbacks.
- **iPad Present Mode & Pinch-to-Zoom**: Fullscreen client presentation overlay with Panzoom, live EN/BM and Portrait/Landscape toggles, and a slim top toolbar.
- **Multi-Plan Comparison & Luxury Themes**: Compare up to 5 different plans side by side with per-column colors, Evo Signature vs Evolusi auto-detection, Hide Column, and Append PDF (`+ Add Col`).
- **Drag-and-Drop Reordering & Offline Quotes Library**: Reorder option columns and matrix rows via SortableJS and store client quotes offline in IndexedDB.

### Bug Fixes
- **Fixed Signature R&B/Deductible & Plan Name Leak**: Restored `MESI250` Room & Board and Deductible parsing, stopped plan names from leaking across columns, and split Accidental Death rows cleanly.

---

## Patch v3.0.0 (2026-12-21) - "Takaful Parser & Visual Overhaul"

### New & Improved
- **7 Plan Themes & B&W Printability**: Added dedicated color palettes for Great Eastern Takaful plans with crisp contrast even on monochrome office printers.
- **6-Pillar Advisory Footer & Viewport-Locked Split**: Added the Icon Legacy 6-pillar advisory strip and locked the desktop workspace into independent scrollable editor and preview panes.

---

## Patch v1.0.0 (2026-12-18) - "Initial Launch"

### New & Improved
- **JPOS Quotation Studio PWA**: Launched the offline-first Great Eastern MPOS PDF decoder and side-by-side client proposal generator with zero API cost and PDPA-safe local processing.
