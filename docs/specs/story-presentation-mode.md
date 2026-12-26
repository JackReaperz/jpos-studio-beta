# Spec: JPOS Story Presentation Mode (Value-First Storytelling Engine)

## Problem Statement

When a Malaysian Great Eastern Takaful or Life advisor sits down with a client (or sends a quotation over WhatsApp), a standard MPOS PDF or comparison matrix presents accurate numbers, riders, and cash values, yet still feels like a technical sales sheet. Clients rarely make protection decisions from spreadsheets alone:

1. **Logical tables trigger sales resistance:** Seeing monthly contributions, sum covered, and multi-column comparisons right away makes clients evaluate the plan as a monthly expense rather than a family lifeline.
2. **Numbers lack emotional context:** "RM 500,000 sum covered" or "RM 1,500,000 annual medical limit" feels abstract until it is mirrored against the client's actual monthly household commitments, dependents, and private hospital reality in Malaysia.
3. **The "let me ask my spouse" drop-off:** Even when an advisor explains the value well in a live meeting, the client goes home with only a dry quotation table. Without the story that created the "aha" moment, the spouse sees only the monthly cost and stalls or declines.
4. **Double-entry friction:** Existing pre-quote storytelling tools use generic placeholder numbers instead of the client's real decoded MPOS quotation, forcing advisors to either re-enter numbers manually or jump between disconnected apps.

## Solution

Add a **Story Presentation Mode** directly inside JPOS Studio so an advisor drops a Great Eastern MPOS PDF once and gets **both** the emotional **Guided 5-Act Mirror Story** and the logical **JPOS Comparison Matrix Proof Sheet**, 100% offline and PDPA-safe.

After decoding the MPOS PDF, JPOS automatically matches the best Malaysian story archetype from the plan's structure and weaves the client's real quotation numbers (name, age, monthly contribution/premium, sum covered, medical limit, deductible, riders, cash values, and recommended option) into a warm, non-pushy 5-act narrative. With just two optional human inputs (monthly family commitments and who the client is protecting), the advisor can run a live tap-through **Present Mode** on iPad, laptop, or Zoom where the client sees a vivid **"Without Plan vs With Your Plan"** split reveal and convinces themselves through their own reality before ever seeing the quotation matrix at the end.

With one tap, the advisor can then export a **"Spouse-Ready" Story Pack** (a multi-page visual Story PDF ending with the JPOS Matrix proof sheet, plus vertical WhatsApp Story PNG cards) so the client can share the exact same emotional clarity with their spouse at home.

## User Stories

1. As a Malaysian Takaful or Life advisor, I want to drop a client's MPOS PDF into JPOS once and switch seamlessly between Matrix View and Story Presentation Mode, so that I never have to re-type client quotation numbers into a second app.
2. As an advisor, I want JPOS to automatically select the best-fitting story archetype from the decoded MPOS plan (Breadwinner / Hibah Estate Shield, Medical Card & Hospital Inflation Reality, Critical Illness Income Freeze, or Legacy & Wealth Preservation), so that my presentation is immediately relevant with zero setup time.
3. As an advisor, I want to switch between the 4 flagship story archetypes in one tap, so that I can reframe the same quotation around what the client cares about most during the conversation.
4. As an advisor, I want to enter just two optional human context inputs (monthly household commitments in RM and who the client is protecting, such as spouse, kids, or parents) with sensible defaults if left blank, so that the story mirrors the client's real life without slowing down the meeting.
5. As a client sitting across from an advisor, I want to see a calm, 5-act story (1. Today's Life, 2. The Unexpected Shock, 3. The Gap Without a Shield, 4. The Shield With Your Plan, 5. The Choice & Proof) instead of a sales pitch, so that I can reach my own conclusion without feeling pressured.
6. As a client, I want Act 3 and Act 4 to show a clear "Without Plan vs With Your Plan" side-by-side (or toggleable) visual contrast using my actual monthly commitments and my actual quoted coverage, so that I can immediately see how many years of runway or how much hospital bill shock is protected.
7. As a client, I want the story to feel warm and human - combining clean editorial typography with warm hand-drawn Malaysian sketchbook scene illustrations rather than sterile corporate stock photos - so that it feels empathetic and grounded in real Malaysian life.
8. As an advisor using an iPad, laptop, or screen share, I want a distraction-free fullscreen Present Mode with simple next/previous navigation, keyboard arrow support, touch swipe support, and a progress indicator, so that I can guide the conversation naturally at the client's pace.
9. As an advisor with a multi-option JPOS comparison (e.g., Option A Basic vs Option B Balanced vs Option C Comprehensive), I want Story Mode to spotlight the recommended option by default while letting me switch which option drives the story numbers, so that the narrative aligns with my recommendation.
10. As a client who wants to verify the numbers after the story resonates, I want the final act (Act 5) to transition smoothly into the familiar JPOS Comparison Matrix as the calm logical proof sheet, so that emotional clarity and factual transparency sit together.
11. As a client who says "let me discuss with my spouse first", I want the advisor to send me a 1-tap "Spouse-Ready" Story Pack (a clean multi-page Story PDF ending with the Matrix proof sheet, or bite-sized WhatsApp Story PNG cards), so that my spouse understands the "why" before seeing the monthly RM figure.
12. As a Takaful-only or Dual-License advisor, I want Story Mode to automatically inherit JPOS's product line (`takaful` vs `conventional`), locking all story copy to accurate terminology (*Sumbangan / Hibah Takaful / Faraid / Manfaat* vs *Premium / Nomination / Estate / Benefits*), so that I never mix Takaful and Conventional terms in front of a client.
13. As an advisor serving both English-speaking and Malay-speaking Malaysian families, I want Story Mode to automatically inherit JPOS's EN / BM language toggle with natural everyday Malaysian phrasing (not robotic literal translation), so that every client feels understood in their own language.
14. As a compliance-conscious Great Eastern advisor, I want all cash value, maturity booster, and Legacy/Majestik story beats to automatically carry honest non-guaranteed BNM/MTA disclaimers and pass JPOS's existing compliance checker, so that my story presentations stay compliant.
15. As a privacy-conscious advisor, I want all story generation, illustration rendering, PDF printing, and PNG card exports to run 100% locally in the browser with zero server uploads, so that client MPOS data remains strictly PDPA-safe and works offline on iPad.
16. As an advisor returning to a client draft later, I want my chosen story archetype and the two optional client context inputs to persist alongside the JPOS proposal draft in local storage, so that I do not lose my setup if I close the tab.
17. As an advisor, I want to hide or show my advisor contact footer / agency branding consistently with JPOS's existing branding toggle, so that exported Story Packs match my agency presentation style.
18. As an advisor demonstrating a Medical Card plan, I want Act 2 and Act 3 to contrast realistic Malaysian private hospital inflation against a typical company medical card cap or out-of-pocket savings drain, then show the client's quoted annual limit and deductible in Act 4, so that they understand why personal coverage matters before health changes.
19. As an advisor demonstrating a Critical Illness rider or plan, I want the story to highlight that a medical card pays the hospital while CI income protection pays the mortgage, groceries, and family bills during 2 to 3 years of recovery, so that clients stop confusing medical cards with income replacement.
20. As an advisor demonstrating a Breadwinner / Hibah plan, I want the story to translate the quoted sum covered into concrete months/years of family runway (based on monthly commitments) and contrast frozen estate / Faraid waiting time against instant Hibah / nomination liquidity, so that the sum covered feels tangible.
21. As an advisor demonstrating a Majestik / Legacy / Savings plan, I want the story to frame long-term disciplined saving, illustrated milestone checkpoints, and legacy continuity clearly (explicitly separating total paid vs illustrated low/high scenarios), so that clients see long-term value without misleading return promises.

## Implementation Decisions

### Architecture & Module Boundaries
- **Lives directly inside JPOS Studio:** Story Presentation Mode is a peer view alongside the existing Matrix Proposal Preview, powered by the exact same decoded quotation state (`ProposalState`) and local draft persistence. No separate login, backend, or secondary PDF upload is introduced.
- **Single Pure Story Model Builder:** Introduce a deterministic, side-effect-free story builder module that accepts the current `ProposalState` plus a small optional `StoryContext` object and outputs a complete `StoryDeck` structure (selected archetype, 5 ordered acts, computed Path A vs Path B metrics, localized copy in EN/BM, Takaful/Conventional terminology, illustration scene keys, and compliance disclaimers).
- **Auto-Archetype Detection with 1-Tap Override:** The story builder inspects the active/recommended option's plan theme, medical annual limit, riders (e.g., critical illness riders), and Majestik/cash-value metadata to pick a default archetype:
  - Majestik / wealth-accumulation focus -> **Legacy & Wealth Preservation**
  - Medical-dominant plan (annual medical limit present, low/no standalone income sum covered) -> **Medical Card & Hospital Inflation Reality**
  - Critical Illness rider focus or explicit CI plan -> **Critical Illness Income Freeze**
  - Default / Hibah / Signature / Evolusi / income protection -> **Breadwinner / Hibah Estate Shield**
  - Advisors can override the auto-detected archetype at any time via a 1-tap switcher without mutating the underlying quotation numbers.
- **Minimal Human Context Schema (`StoryContext`):** Extend the persisted proposal draft schema (with backwards-compatible optional defaults so all existing saved drafts validate cleanly) to store:
  - `archetype`: `"auto" | "breadwinner" | "medical" | "ci_freeze" | "legacy"`
  - `monthly_commitments_myr`: optional number (defaults to a sensible Malaysian household baseline derived from plan scale if omitted)
  - `protecting_label`: optional short text (e.g., `"Wife & 2 kids"`, `"Parents"`, `"Self & family"`)
  - `active_option_index`: optional index (defaults to the recommended visible option)
  - `path_view`: `"both" | "without" | "with"` for controlling the Act 3 / Act 4 reveal state during live presentation
- **Deterministic Financial Math:** All runway calculations (e.g., years/months of household expenses covered by `sum_covered_myr`, daily/monthly cost framing from `monthly_myr`, hospital inflation gap comparisons, and total-paid vs illustrated milestone comparisons) use the existing `Decimal.js` money utilities to avoid floating-point drift.

### Visual System & Art Direction
- **Editorial Storyboard + Warm Sketchbook Art:**
  - Layout, typography (`Manrope` + `Inter` + `JetBrains Mono`), 1px hairlines, and Deep Teal + Warm Amber accents stay strictly aligned with JPOS Studio's Stitch Editorial standard.
  - Each of the 4 flagship archetypes uses dedicated, warm hand-drawn indie Malaysian sketchbook scene artwork (Carl Richards *Behavior Gap* emotional charm) bundled locally as lightweight offline assets (SVG or compressed raster assets inside the PWA bundle) so Story Mode works 100% offline with zero external image fetches.
- **Live Present Mode:**
  - Fullscreen overlay / dedicated presentation view with touch-swipe and keyboard navigation (Left/Right arrows, Escape to exit), a 5-act step progress bar, and an interactive `"Without Plan" | "Compare Both" | "With Your Plan"` reveal toggle on Acts 3 and 4.
  - Act 5 includes a 1-tap button to reveal the embedded JPOS Comparison Matrix Proof Sheet right inside the flow.

### Spouse-Ready Story Pack Exports
- **Story PDF Export:** Generates a clean, print-ready multi-page Story Presentation document (using the browser print/PDF pipeline consistent with JPOS's existing PDF output) containing the 5 personalized story acts followed by the JPOS Comparison Matrix as the final proof page.
- **WhatsApp Story PNG Cards Export:** Renders a set of mobile-friendly vertical story cards (4:5 or 9:16 aspect ratio) offline using JPOS's existing `@zumer/snapdom` dependency, downloadable as individual PNGs or a single batch so advisors can forward them cleanly on WhatsApp.

### Language, Terminology & Compliance Guardrails
- **Bilingual & Dual-License Parity:** Every story beat, label, and disclaimer supports both `en` and `bm` via JPOS's existing `i18next` localization layer and strictly separates `takaful` vs `conventional` terminology.
- **Compliance Integration:** Story text and disclaimers run through JPOS's existing compliance checker rules. Any mention of cash values, maturity boosters, or investment-linked projections explicitly labels figures as *non-guaranteed illustrations* and avoids prohibited guarantee claims.
- **100% Offline & PDPA-Safe:** All story state, rendering, and exports remain strictly client-side in the browser and service worker cache.

## Testing Decisions

- **What Makes a Good Test Here:** Tests should verify external behavior and user-visible invariants rather than internal CSS class names or DOM implementation details:
  1. Given a decoded quotation (`ProposalState`), does the Story Builder choose the expected archetype, compute exact financial runway/gap numbers, and preserve backwards compatibility for older drafts?
  2. Does switching between `en`/`bm` and `takaful`/`conventional` produce accurate, non-mixed terminology and required non-guaranteed disclaimers?
  3. Does the rendered Present Mode and Export HTML contain the client's real numbers, all 5 acts, the Without vs With contrast, and zero compliance violations?
  4. In a real browser, can a user open Story Mode, navigate across all 5 acts, toggle the Without/With split, and trigger Story Pack export without runtime errors or layout overflow?
- **Primary Testing Seams (Highest Level):**
  1. **Story Model Builder & Draft Schema Seam (Unit tests via Vitest):** Test `ProposalState` + `StoryContext` -> `StoryDeck` across all 4 archetypes, EN/BM, Takaful/Conventional, missing optional inputs, multi-option switching, and Valibot schema round-tripping.
  2. **Story Renderer & Compliance Seam (Unit tests via Vitest):** Test rendered HTML output for Present Mode, Story PDF, and WhatsApp cards against client figures, localized strings, and JPOS's compliance validator.
  3. **End-to-End Presentation Seam (Browser test via Playwright):** Extend JPOS's existing Playwright browser smoke suite to verify entering Story Mode on desktop and mobile viewports, stepping through Acts 1 to 5, toggling Path A / Both / Path B, and verifying zero console errors.
- **Prior Art in Codebase:** Follow the exact patterns already established in JPOS Studio's Vitest proposal/schema/localization/export tests and its Playwright browser verification script.

## Out of Scope

- **Cloud hosting, user accounts, or server-side PDF processing:** Everything remains 100% offline/local-first for PDPA compliance.
- **Live shareable client URLs with embedded personal data:** To protect client PDPA privacy for real MPOS quotations, sharing happens via exported Story PDFs or WhatsApp PNG cards rather than putting client names and policy figures into URL query strings.
- **Custom drag-and-drop scene authoring / 15+ beat library:** v1 ships with the 4 curated Malaysian flagship archetypes; custom scene builders are deferred to a future iteration.
- **Audio narration or video (MP4) rendering:** v1 focuses on instant interactive Present Mode, Story PDF, and WhatsApp PNG cards.
- **Replacing the JPOS Matrix or Word (`.docx`) exporter:** Existing Matrix PDF and `.docx` workflows remain untouched and fully supported.

## Further Notes

- **Art Asset Synergy:** The warm hand-drawn Malaysian sketchbook visual language established in `AdvisoryKit` (Carl Richards *Behavior Gap* style) serves as the direct aesthetic reference for the 4 archetypes' scene illustrations.
- **Zero-Regression Priority:** Existing MPOS PDF decoding, quote editing, A4 Matrix PDF printing, and `.docx` export must remain completely intact and unaffected when Story Mode is added.
- **Recommended Build Order for Implementation:**
  1. Schema extension (`StoryContext` with backwards-compatible defaults) + Pure Story Model Builder + Vitest unit tests (TDD).
  2. 4 Flagship Archetype localized copy (EN/BM x Takaful/Conventional) + Compliance verification tests.
  3. Warm sketchbook scene assets + Live Present Mode UI with Without/With split reveal.
  4. Spouse-Ready Story Pack exports (Story PDF + `snapdom` WhatsApp PNG cards) + Playwright desktop/mobile verification.
