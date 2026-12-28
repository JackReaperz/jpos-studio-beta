# JPOS Studio Beta - Patch Notes

## Patch v5.0.0-alpha.7 (2026-12-29) - "PDPA Lockdown: Even Sneaky ICs Don't Slip Past"

### Fixed
- **Tighter NRIC Masking Everywhere:** Upgraded local IC scrubbing to catch jammed prefixes (like `NRIC000000000000`), slash separators (`000000/00/0000`), and sneaky non-breaking spaces that PDFs love to hide between digits.
- **Partial Client Names Masked in Debug Reports:** Exporting a redacted layout report now masks individual name words (like a surname appearing alone in a PDF header) without touching everyday Takaful terms like `Basic`, `Plan`, or `Rider`.
- **Deeper Scrubbing on Shared Client Links:** Client emails, phone numbers, and certificate numbers typed into custom `Why We Picked This Plan` bullets, matrix cells, banners, or meeting slots are now scrubbed automatically before encryption - while keeping your own advisor footer contact intact.

### Quality of Life
- **Scrubbed Realistic Examples from Patch Notes:** Replaced realistic-looking IC and phone examples in older patch notes with clearly fake placeholders (`YYMMDD XX XXXX` and `Alex Tan · 012-000 0000`) and softened old technical notes into plain English.

*Under the Hood:* Added an automated PDPA guard to our pre-release hygiene check that refuses to pass if a valid-date Malaysian NRIC, personal mobile number, or real email address ever sneaks into code or documentation.

---

## Patch v5.0.0-alpha.6 (2026-12-29) - "Spring Cleaning Day"

### Quality of Life
- **Lighter, Snappier App:** Cleared out over 1,400 lines of retired first-generation Story code that had been sitting around collecting dust ever since the interactive Storyboard took over. Every single Storyboard feature, sketch, and bill calculator stays untouched.
- **Cleaner Free vs. Beta Roadmap:** Updated our internal release checklist so official free-edition parser fixes stay neatly separated from Beta presentation features.

*Under the Hood:* Less unused code means faster builds, quicker page loads on iPad Safari, and fewer surprises when backporting parser fixes.

---

## Patch v5.0.0-alpha.5 (2026-12-29) - "The Calm Storyboard Overhaul"

### New & Improved
- **Respectful 3-Beat Story Copy (EN & BM):** Rewrote all 5 Storyboard journeys - Family Bills, Hospital Savings, Recovery & Care Costs, Debt Shield, and Wealth & Legacy - in warm, everyday Malaysian English and natural Bahasa Melayu. Each story now flows calmly from normal daily life, to the real human weight behind an unexpected bill, to one clear daily figure that unlocks peace of mind (with `Non-Guaranteed` / `Tidak Dijamin` clearly marked wherever projected cash value appears).
- **Magazine-Clean Visual Breathing Room:** Added calmer spacing and subtle mood shifts across frames - neutral slate for everyday life, soft amber on the shortfall box (no more screaming alarm-red), and crisp emerald when the protection steps in.
- **Minimal 4-Dot Progress & Thumb-Friendly iPad Controls:** Swapped the heavy top progress bar for a quiet 4-dot tracker and bumped `Back` and `Next` buttons up to a generous 44px height for effortless one-thumb tapping across a cafe table.

*Under the Hood:* Smooth 220ms transitions run on pure browser styling with zero heavy animation libraries, and automatically calm down if a device has Reduce Motion turned on.

---

## Patch v5.0.0-alpha.4 (2026-12-29) - "Charts That Actually Match the Plan"

### New & Improved
- **Smart 3-Mode Decision Charts:** No more showing a cash-value chart on a pure medical card and pretending it makes sense. The app now automatically picks the visual that best explains the plan you uploaded:
  - `Medical Inflation` for Evo Signature, Evolusi, and Shield plans - shows how a RM100,000 hospital bill grows at an illustrative 12%/yr against a typical RM100k company card versus your plan's annual limit.
  - `Day-1 Leverage` for Hibah, CI, and debt-protection plans like Chinta, Yaqeen, and Inspirasi - compares Year-1 contribution side by side with Day-1 instant family protection and how many years it would take to save manually.
  - `Cash Value` for Majestik, Nova, and Mega Plus plans with cash value tables - keeps the interactive age scrubber and crossover badge.
- **Instant Mode Switching & Action Headlines:** Tap `Medical Inflation`, `Day-1 Leverage`, or `Cash Value` anytime to compare angles live, backed by clear takeaway headlines in EN and BM.
- **Charts for Every Quote:** Even medical-only or zero-cash-value quotes now display their optimal visual chart automatically inside `Brief`.

*Under the Hood:* Every chart mode cleans up its previous canvas memory before redrawing so iPad Safari stays buttery smooth no matter how many times you flip between options.

---

## Patch v5.0.0-alpha.3 (2026-12-29) - "Real Malaysian Numbers, Not Made-Up Ones"

### New & Improved
- **Realistic Malaysian CI Recovery Presets:** Rebalanced the `RM60k`, `RM120k`, and `RM220k` Critical Illness recovery presets so a home hospital bed and wheelchair stay realistically under RM10,000, while lost income, private rehab (RM150-RM280/session), and caregiver support carry their real Malaysian weight.
- **EPF Belanjawanku Life-Stage Presets:** Updated monthly Family Bills buttons to match familiar Klang Valley benchmarks (`Single w/ Car · RM3k/mo`, `Married Couple · RM5k/mo`, `Family (2 Kids) · RM8k/mo`).
- **Subtle Source Citations Right Below the Receipt:** Prospects and skeptical spouses can now see the real Malaysian references tucked neatly under the Storyboard receipt (EPF Belanjawanku, Malaysian private rehab estimates, 15%-16% medical inflation, and EPF 2026-2028 retirement benchmarks).

*Under the Hood:* Also established a clear internal boundary between free core parser improvements and Beta presentation tools so bug fixes can ship to everyone faster.

---

## Patch v5.0.0-alpha.2 (2026-12-28) - "The Skeptical Spouse & Security Patch"

### Fixed
- **Cleaner "Why We Picked This Plan" Copy:** Fixed awkward repeated wording like `+Included (Included)` and made sure Discovery summaries stay 100% honest about partial coverage (showing exactly how much is covered and how much gap remains instead of over-claiming).
- **Stronger Privacy Scrubbing on Shared Links:** Expanded NRIC masking to catch space-separated ICs (`YYMMDD XX XXXX`) alongside hyphenated and compact ones, and automatically strips emails, Malaysian phone numbers, and certificate numbers from notes before creating a share link.
- **Clearer PDF Error Messages:** Uploading a scanned photo PDF with no selectable text, a locked PDF, or a broken 0-page file now displays a clear error code and plain next step instead of leaving you guessing.
- **0-Rider Plans & Honorific-Safe Batch Imports:** Traditional 0-rider plans like i-Great Inspirasi and i-Great Yaqeen now capture their basic sum covered reliably, honorifics like `MR`, `PUAN`, or `DR` no longer break multi-PDF name matching, and comparing a Takaful plan against a Conventional plan now shows a gentle warning instead of blocking your import.
- **iPad Safari Memory & View-Ping Reliability:** Fixed a subtle canvas leak when clients switched tabs in shared links and ensured closing a Safari tab still records the final reading time cleanly.

### Quality of Life
- **Bigger iPad Touch Targets & Safer Defaults:** Enforced comfortable 38px+ button heights across pills, defaulted non-crossover cash value timelines to Year 10 or Year 20 with an honest early-years surrender note, tightened 1-page `Spouse Page` print spacing, and added a friendly prompt if `Discovery` is opened before loading a quote.

*Under the Hood:* Tightened server origin checks on share links and separated tiny anonymous view counters from the encrypted proposal blob so reading stats stay fast and cheap.

---

## Patch v5.0.0-alpha.1 (2026-12-28) - "Zero-Knowledge Client Share Links"

### New & Improved
- **One-Tap `Share Link` for WhatsApp:** Send clients a clean, read-only web link (`Matrix | Brief | Story | Spouse`) they can open on their phone or show their spouse at home - without any editor clutter or PDF pinching.
- **Privacy-First End-to-End Encryption:** Your client's NRIC and raw PDF text are stripped first, then the proposal is encrypted right inside your browser before anything leaves your device. The unlock key lives only in the link's `#k=` fragment, so the server never sees your client's numbers. Links auto-expire after 14 days (up to 30 days max).
- **Anonymous `Link Activity` Tracker:** Tap to refresh and see a simple, privacy-friendly summary like `Opened 3x · Spouse Page 48s · Matrix 32s` - no cookies, no IP logging, and no personal tracking. Offline mode keeps working normally even when sharing is not configured.

*Under the Hood:* Uses your browser's built-in 256-bit AES-GCM encryption paired with a lightweight free-tier cloud relay that only ever stores scrambled gibberish and anonymous tab seconds.

---

## Patch v4.4.0-alpha.3 (2026-12-28) - "60-Second iPad Needs Discovery"

### New & Improved
- **Hand Over the iPad (`Discovery`):** Added a 60-second interactive discovery screen in both the top bar and Present Mode (`Discovery | Matrix | Brief | Story | Spouse`). Clients slide 4 big thumb-friendly bars - Monthly Family Bills (with `3 / 5 / 10 yrs` runway buttons), Debts to Clear, Recovery & Care Buffer, and Protection You Already Have - while a live Gap Ring shows what is covered versus exposed.
- **One-Tap Bridge to Storyboard:** Tapping `Apply to Storyboard & Quote` automatically picks the client's biggest gap, loads their exact RM target straight into the Storyboard receipt, and jumps right into the visual comparison.
- **Personalized "Why We Picked This Plan":** When a client completes Discovery, the `Spouse Page` summary automatically reflects their own monthly bills and protection target in EN or BM.

*Under the Hood:* Runs 100% offline with exact decimal math so there is zero rounding drift and zero client data ever sent over the internet.

---

## Patch v4.4.0-alpha.2 (2026-12-28) - "Touch-Friendly Paid vs. Cash Value Timeline"

### New & Improved
- **Interactive Cash Value Timeline:** Added a smooth line chart inside `Brief` (in both Live Preview and Present Mode) comparing **Total Paid** against **Projected Cash Value - Scenario Y (Non-Guaranteed)**, with an optional checkbox to overlay **Conservative - Scenario X (Non-Guaranteed)**.
- **Automatic Crossover Pin & Live Readout:** Spots the exact age and policy year where projected Scenario Y cash value catches up to Total Paid (`Crossover at Age X (Yr Y) · Non-Guaranteed`) and updates Age/Year, Total Paid, and Net Difference live as you drag.
- **One-Finger iPad Scrubber:** Drag the wide slider beneath the chart to inspect any policy year effortlessly without hunting for tiny hover tooltips. The slider neatly hides itself when printing to PDF.

*Under the Hood:* Bundles only the lean chart pieces needed for lines and tooltips so the app stays light and responsive on older iPads.

---

## Patch v4.4.0-alpha.1 (2026-12-28) - "The 'Why We Picked This Plan' Card"

### New & Improved
- **Instant Spouse-Ready Rationale:** Added an auto-generated **Why We Picked This Plan** (`Kenapa Pelan Ini Dipilih` in BM) card right on the `Spouse Page` - appearing automatically in Live Preview, Present Mode, 1-Page Spouse PDF, and WhatsApp PNG.
- **Real RM Trade-Offs, Zero Fluff:** Automatically summarizes 2 to 3 concrete takeaways using your actual quoted numbers: exact yearly savings (or daily upgrade cost plus added cover), core protection limit, and a built-in safeguard like Waiver or deductible structure.
- **Fits Cleanly on One A4 Page:** Styled tightly for print so the full Spouse Summary still lands cleanly on a single page without awkward page splits.

*Under the Hood:* Compares your shortlisted option against the rest of the quote automatically while still supporting custom advisor overrides on saved proposals.

---

## Patch v4.3.0-beta.8 (2026-12-28) - "Evo Signature Medical Table Completeness"

### Fixed
- **Evo Signature Dual Deductible Restored:** Fixed cases where only one deductible amount appeared on Signature quotes. The decoder now scans full Product Disclosure Sheet pages and displays both `RM500 @ TGJ Hospital` and `RM1,000 @ Non-TGJ Hospital` cleanly (while still respecting `Zero Deductible` when quoted).

### New & Improved
- **Room & Board 20% / 5-Year Escalator & Max Cap:** Medical tables for i-Medi Signature and i-Medi Evolusi now automatically show `(Increases by 20% every 5 yrs subject to no claims)` and the 2x `Max R&B` cap right under the daily rate.
- **Complete Medical Details:** Automatically adds `No Lifetime Limit` under `Annual Limit`, inserts an `Outpatient Benefits` row (`5% co-takaful up to RM500/cert yr @ GE Panel Clinics for 12 Specified Illnesses`) right below `Deductible`, and notes `(Auto Extension Until Age 100)` when coverage matures at Age 80.
- **Structured Error Codes:** Introduced clear, searchable error codes for PDF, parser, and export issues so troubleshooting takes seconds instead of guesswork.

*Under the Hood:* Medical benefit notes and escalator rules now live in the declarative product catalog so future Great Eastern plan tweaks take a tiny data update instead of rewriting parser logic.

---

## Patch v4.3.0-beta.7 (2026-12-28) - "No More Plan-Code Hijacks"

### Fixed
- **Stopped Base Plan Codes from Hijacking Medical Riders:** Previously, a combined rider line starting with `0738` could accidentally get matched as Basic Death/TPD instead of i-Medi Evolusi. Base plan codes now stay strictly in the plan list where they belong.
- **Smarter Multi-Word Rider Matching:** Longer rider codes like `J89 T ELCI` now match before shorter codes like `J89`, preventing early-stage Critical Illness riders from getting mixed up with standard accelerating CI.

### New & Improved
- **Cleaner Plan Name Recognition:** Shorthand plan codes and names like `0754` / `Inspirasi` and `4001` / `Yaqeen` now resolve automatically to their official full plan names (`i-Great Inspirasi`, `i-Great Yaqeen`).

*Under the Hood:* Consolidated repeated money and text helpers into shared utilities and added a sub-second automated hygiene guard to catch duplicate code and formatting slips before every release.

---

## Patch v4.3.0-beta.6 (2026-12-27) - "Product-Name Columns & Drag-Anywhere Diffs"

### New & Improved
- **Instant Product-Name Headers (`Evo 1`, `Evo 2`, `Chinta`):** Replaced generic `Option A / B / C` column labels with short product names so clients can tell plans apart at a glance (duplicates auto-number cleanly as `Evo 1`, `Evo 2`).
- **Polite Client Name Formatting:** ALL-CAPS or lowercase PDF names now auto-capitalize cleanly (`AHMAD BIN RAZAK` -> `Ahmad bin Razak`), and honorifics like `MR`, `ENCIK`, or `PUAN` format neatly as `Mr`, `Encik`, `Puan`.
- **Moveable & Resizable `PLAN DIFFERENCE` Window:** Drag the Plan Difference card anywhere on screen by its header bar and resize it from the bottom-right corner so it never sits on top of the number you are pointing at.
- **Inline Before vs. After Table Highlights:** Turning on `Diffs Only` now badges the compared columns with `BEFORE` and `AFTER` headers (including the monthly difference) and drops crisp green/red delta tags right inside changed cells.

### Fixed
- **Present Mode Daily Cost Popup Restored:** Tapping any plan column in Present Mode once again floats the daily cost breakdown cleanly above the bottom toolbar instead of getting clipped inside the scroll bar.

*Under the Hood:* Moved the daily cost popup outside the horizontal scroll container and upgraded the floating diff card to support both mouse and touch pointer dragging.

---

## Patch v4.3.0-beta.5 (2026-12-27) - "All 7 GETB Plans & Internal Rider Codes"

### New & Improved
- **Full 7-Plan Great Eastern Takaful Catalog:** Mapped all 7 core GETB plans - i-Great Evo (`0738`), i-Great Inspirasi (`0754`), i-Great Nova (`0758`), i-Great Mega Plus (`0764`), i-Great Yaqeen (`4001`), i-Great Majestik (`4004`), and i-Great Chinta (`4005`) - with entry ages, payment terms, and product types.
- **Complete Internal `J`/`A` Rider Codes:** Added 25+ internal Great Eastern rider codes and 6 new rider definitions (including Shield Step Up 150, CI Unit-Deducting, Contributor Plus, Provider Assist, Contributor Assist, and Protection Booster) along with rider dependency and replacement rules.

*Under the Hood:* Every plan and rider entry is checked automatically by a local schema validator on startup so typos or malformed rules can never sneak into the catalog.

---

## Patch v4.3.0-beta.4 (2026-12-27) - "5 Malaysian Storyboard Journeys & Crisp Print Parity"

### New & Improved
- **5 Evidence-Backed Storyboard Concepts:** Expanded the Storyboard picker from 3 to 5 everyday Malaysian journeys with live receipt math:
  - **1. My Family's Bills** (`RM3k / RM5k / RM8k/mo` over a 5-year household runway).
  - **2. My Hospital Savings** (`RM50k / RM85k / RM150k` private hospital invoice).
  - **3. Recovery & Care Costs** (`RM60k / RM120k / RM220k` covering caregivers, mobility gear, home safety mods, private physio, and travel that medical cards skip).
  - **4. My Family's Debts** (`RM250k / RM450k / RM800k` household debt ledger showing % cleared on Day 1 and any surplus left for family).
  - **5. Future Wealth & Legacy** (`RM100k / RM250k / RM500k` comparing years to save manually against Day-1 estate value plus Non-Guaranteed projected cash value).
- **5 New Auto-Detected Bill Icons:** Typing custom items like wheelchair, caregiver, rehab, education, or retirement now lights up matching hand-crafted icons automatically.

### Fixed
- **Spouse PDF Print Parity:** Fixed a layout mismatch where printed 1-Page Spouse PDFs stacked columns like a phone screen instead of matching the clean 2- and 3-column desktop preview.
- **Tidy Badges & Cleaner Copy:** Fixed the `JPOS BETA` top-left badge wrapping awkwardly, stopped wide monthly deltas like `+RM315.85/mo` from poking past the `PLAN DIFFERENCE` card border, and polished awkward CI and Cash Value labels.

*Under the Hood:* Scoped mobile column stacking strictly to small screens so print mode always preserves exact A4 grid geometry.

---

## Patch v4.3.0-beta.3 (2026-12-27) - "Green/Red Plan Diffs & 10-Question Spouse Bank"

### New & Improved
- **Customer-First `PLAN DIFFERENCE` Card:** Switching on `Diffs Only` opens a compact floating card comparing any two plans (`From -> To`) using intuitive **Green = better for the client** / **Red = higher cost or less cover** badges, complete with a 1-tap swap button (`⇄`).
- **10-Question Malaysian Objection Bank:** Expanded `Spouse Page` Q&As from 6 to 10 (adding Existing Plan, Claim Process, 15-Day Free-Look / Cancel Early, and Shariah Compliance / BNM & PIDM Regulation) inside a tidy multi-select checklist (`Questions (N selected)`). Pick 1 to 4 questions and the layout adapts smoothly.
- **Dual-Coding Visual Icons:** Added crisp offline icons to every protection card on `Brief` and `Spouse Page`, making WhatsApp PNG and 1-Page PDF summaries far easier for busy spouses to scan.

### Quality of Life
- **Cleaner Button Colors & Smart Visibility:** Reserved gold buttons strictly for exports (`Word`, `WhatsApp PNG`, `1-Page PDF`) and automatically hid `Diffs Only` whenever you leave the `Matrix` tab or only have one option loaded.

*Under the Hood:* Every icon is drawn with lightweight inline vector strokes so exports stay razor-sharp at any zoom level with zero external image requests.

---

## Patch v4.3.0-beta.2 (2026-12-27) - "Interactive Mock-Up Bill & Full-Page Spouse Summary"

### New & Improved
- **Interactive Mock-Up Bill Storyboard:** Replaced static comparison boxes with a live Malaysian mock-up bill receipt featuring 1-tap presets, custom line-item typing with auto-detected icons, and instant side-by-side **Covered vs. Shortfall** math that updates as you flip between plans.
- **Dedicated `Spouse Page` Tab:** Promoted the Spouse Summary out of a cramped pop-up into its own full page (`Matrix | Brief | Story | Spouse`) written warmly directly to the partner at home.
- **Plain Human Headings Everywhere:** Stripped out internal sales acronyms in favor of warm, natural headings (`AT A GLANCE`, `WHAT THIS COSTS PER DAY`, `SUMMARY TO SHARE AT HOME`, `WHEN THE BILL ARRIVES`) and added clear numbered cues inside `Brief`.

### Fixed
- **Hidden Internal `Balancer` Rider:** Automatically filtered out the internal `Balancer` funding rider on i-Great Mega Plus from comparison tables and delta chips so clients only see real benefits.

*Under the Hood:* Custom receipt items stay preserved per scenario even when you switch between Option A, B, and C mid-conversation.

---

## Patch v4.3.0-beta.1 (2026-12-27) - "Beta Launch: Clarity Suite & Present Mode Upgrade"

### New & Improved
- **Synced All Official v4.2.1 Upgrades:** Brought the complete official parser, product catalog, PDF progress bar, iPad PWA self-heal, full EN/BM editor sync, Word export fixes, and 2-date WhatsApp close builder into the new Beta workspace.
- **Unified Live Preview & Present Mode:** Tap-to-Spotlight daily cost cards, `Diffs Only` row dimming (28% opacity on identical rows), `Brief`, and `Spouse Page` now work identically in both Live Preview and fullscreen Present Mode without ever getting in the way of Quick Edit.
- **Low-Text Spotlight Card:** Tapping any column shows `Est. RMX.XX/day`, a 1-tap `vs` baseline switcher, and up to 4 crisp numeric delta chips that never confuse higher contributions with benefit gains.
- **Focused `Brief` & 4-Block `Spouse Page`:** Highlights only the top 3 real strengths of the quoted plan (no empty "Not Included" filler cards) plus a quick 3-step Priority Check and a clean 1-page shareable Spouse Sheet.
- **Direct Sun / Moon Theme Toggle:** Added a one-tap theme button right in the top bar.

### Fixed
- **Waiver Never Misread as Critical Illness Cash:** Fixed a bug where `Waiver of Contribution = Included` could be mistaken for a CI lump-sum payout; i-Great Mega Plus now accurately highlights Hibah Death/TPD, Accidental Death up to 300%, and Year-20 Cash Value + Waiver.
- **No More Cut-Off Footers in Present Mode:** Locked the bottom Present Mode toolbar to one clean row with proper bottom clearance so footers and action buttons never overlap.
- **Clearer Storyboard Table Highlight:** Highlighted bridged matrix rows in crisp Icon Legacy Teal without covering the letterhead logo.

*Under the Hood:* Built a single shared presentation controller so Live Preview and Present Mode stay 100% in sync from one source of truth.

---

## Patch v4.2.1 (2026-12-24) - "iPad Home Screen PWA Hotfix"

### New & Improved
- **1-Tap "Force Refresh / Check Update"**: Added a dedicated refresh option inside the `...` menu so iPad Home Screen PWA users (without a browser refresh bar) can check for updates anytime while preserving their autosaved draft.
- **Auto-Update on iPad Resume**: Waking the Home Screen app from the background now quietly checks for new releases and reloads cleanly when idle (or shows a `Tap to Update` banner if you have active edits).

### Bug Fixes
- **Fixed Unstyled HTML / Broken CSS on iPad Home Screen PWAs**: Navigations now fetch the freshest app page over the network first (with offline cache fallback), and a loop-guarded stylesheet recovery script self-heals any stale cache automatically.
  - *Dev Note*: Serving the cached startup page first while clearing older stylesheet caches during updates previously caused standalone iPad PWAs to request retired styles.
- **Fixed iPad Status Bar Overlapping Top `JPOS` Logo**: Added `env(safe-area-inset-top)` padding to `.topbar-wrap` so the floating header sits cleanly below the clock and status bar in standalone mode.

---

## Patch v4.2.0 (2026-12-24) - "Universal MPOS Parser, Product Catalog & Trap Detection"

### New & Improved
- **Universal MPOS Parser with Zero-Drop Rider Pass-Through**: New or unlisted riders are never silently dropped. Any unrecognized rider code flows straight into the comparison matrix with its raw name, term, sum covered, and contribution, flagged with a subtle `Unmapped` pill in Step 4 so you can review or rename it on the spot (never shown on exported PDF, Word, or PNG).
- **Declarative Product Catalog + Fuzzy Rider Matching**: Powered by local schema validation and fuzzy matching to recognize messy rider code variants (like `J89 T LCI`, `T-LCI`, or `Early Lifetime CI`) offline across Great Eastern Takaful and Conventional plans.
- **Automatic Keyword & Trap Detection**: Single-pass scanner inspects every page of your uploaded MPOS PDFs for **Accelerated CI**, **Early CI Cap**, **Juvenile Lien**, **Deductible / Co-Takaful**, and **Promo / Campaign** clauses, auto-populating bilingual Step 5 warning notes, an `"Auto-Detected from PDF"` chip summary, and feeding detected promo/product signals into the Poster and Nano Banana brief.
- **PDPA-Safe `?debug=1` Layout Inspector**: Appending `?debug=1` to the URL unlocks a local `Debug: Export Redacted Layout JSON` button in Step 1 that exports table header coordinates, rider match confidence scores, and triggered rule IDs with strict PII scrubbing (client names, NRIC, DOB, phones, emails, policy numbers, and addresses stripped).

### Technical / Dev Notes
- Built a 3-layer offline parsing architecture: dynamic Benefit Table extraction with zero-drop pass-through, a validated local product catalog with fuzzy matching, and a single-pass keyword scanner.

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
- **Optional "Prepared by:" Toggle**: Prefer just `Alex Tan · 012-000 0000` instead of `Prepared by: Alex Tan · 012-000 0000`? Toggle it on or off in Step 2 (switches to `Disediakan oleh:` in BM).
- **Full Bahasa Malaysia (BM) Translation**: Flipping to BM now translates benefit row labels, gender, occupation class, payment mode, option headers, cash value rows, standard note labels, and active Concept Frame advice (with optional custom BM advice).
- **Smart Cash Value Year Feedback**: Typing custom years now tells you right away if a year is invalid or does not exist in the uploaded PDF (and shows which years are available).

### Bug Fixes
- **Fixed Template Color Themes snapping back**: You can now freely switch color palettes on both single-plan and multi-plan comparisons without the app overriding your choice (including on iPadOS/Safari and the WhatsApp PNG poster).
  - *Dev Note*: Multi-plan rendering previously reset the selected palette on every redraw, and dropdown listeners only watched typing events instead of change events.
- **Fixed Child Medical Plans assuming Age 80 instead of Age 25**: Juvenile MPOS PDFs (like 19-year child plans) now read the child's actual coverage term, store per-rider terms, and note shorter medical rider maturity ages in the matrix.
  - *Dev Note*: Multi-line Basic Plan labels and merged `"Coverage Term"` headers previously caused the benefit table decoder to miss `19` and fall back to the full certificate term, and Page 2 could grab the parent's details instead of the Person Covered block.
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
