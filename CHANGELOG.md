# Changelog - JPOS Studio Beta

All notable changes to the **JPOS Beta Prototype** (`jpos-studio-beta`) are tracked here so we always know what is in testing versus what is live for office agents (`jpos-studio`).

Format follows [Keep a Changelog](https://keepachangelog.com/) with Semantic Versioning (`major.minor.patch-beta.N`).

---

## [4.2.0-beta.3] - 2026-12-26

### Changed
- **Marketing Psychology Redesign (Human Story > Chart Generator):** Replaced the cold data/chart frames with a warm, illustrated, self-persuasion flow:
  - **Step 0 (1-Tap Human Priority Picker - IKEA Effect & Commitment):** The client taps what worries them most (*My Family's Bills*, *My Hospital Savings*, or *My Monthly Income*) with a subtle `MATCHES PLAN` indicator tied to their parsed MPOS PDF.
  - **Frame 1 (The Quiet Moment - Availability Heuristic & Loss Aversion):** Warm hand-drawn Malaysian sketchbook scene of that exact life moment (no product jargon).
  - **Frame 2 (Two Different Tomorrows - Contrast Effect):** Clean side-by-side visual contrast of unprotected reality vs. their real quoted shield (`RM Sum Covered` / `RM Medical Limit` / `CI Cushion`).
  - **Frame 3 (The Quiet Reframe - Anchoring & Mental Accounting):** Anchors on the big shield first, then reframes the plan into a relatable daily amount (`RM X/day` - e.g. roughly one weekday lunch).
  - **Frame 4 (The Curiosity Bridge - Zeigarnik Open Loop):** Invites the client to inspect how `RM X/day` covers everything on paper, opening the live JPOS Matrix with the exact story rows glowing in warm amber.

---

## [4.2.0-beta.2] - 2026-12-26

### Added
- **1-Tap Storyboard Shortcut:** Added a dedicated `Storyboard` button right next to `Present` in the top bar for instant 1-tap entry into the 5-scene visual presentation.
- **Directional Scene Transitions:** Forward navigation glides left-to-right; Back navigation glides right-to-left.
- **Reduced-Motion & iPad Touch Ergonomics:** Added full `@media (prefers-reduced-motion: reduce)` handling (pauses pulsing loops while keeping the static amber Scene 5 matrix row highlight) plus `touch-action: manipulation` and tactile `:active` press feedback on all Storyboard tap targets.

### Changed
- **Sleek Storyboard-Only Beta UI:** Removed the older text-heavy `Story Mode (5-Act)` tab so testers see one clean, visual-first experience inside Present Mode.
- **GPU-Composited Auto-Play Bar:** Upgraded Auto-Play progress fill from layout `width` animation to GPU `transform: scaleX()` for smooth 60fps playback on iPad 9th Gen.
- **Snappier Scene 3 Layer Unfold:** Removed double container animation on Scene 3 and tightened layer stagger to `50ms` (`< 250ms` total).

### Fixed
- **iPad Scene 4 Scrubber Drag Bug:** Fixed an issue where dragging the age timeline slider re-rendered the DOM mid-drag and broke continuous touch scrubbing on iPad Safari. Age checkpoint taps and slider scrubbing now update SVG nodes and readout chips in place without redrawing the curve.

---

## [4.2.0-beta.1] - 2026-12-26

### Added
- **Personal Storyboard Mode (Inside iPad Present Mode):** Zero-input, 5-scene visual presentation powered directly by parsed Great Eastern MPOS PDF figures (offline-first, PDPA-safe):
  1. **Scene 1 - Starting Point:** Client name, age, and plan title with a subtle halo.
  2. **Scene 2 - Visual Scale:** Daily coin (`RM/day`) expanding into the headline Protection Shield (`×` scale ratio) plus subtle ghost comparison bars for multi-option quotes.
  3. **Scene 3 - Unfolding Protection Layers:** Stacked Base Cover, Medical Shield, and parsed riders.
  4. **Scene 4 - Interactive Age Timeline Curve:** Auto-adapts across 3 modes:
     - Total Paid vs Illustrated Cash Value *(Non-Guaranteed)* when cash values exist,
     - 12% Malaysian Medical Inflation vs Annual Medical Limit for medical-only plans,
     - Clean Protection Horizon for pure term plans.
  5. **Scene 5 - Curiosity Bridge:** Transitions straight into the live JPOS Matrix with the hero column spotlighted and a warm amber highlight pulsing on the exact rows shown in the story.
- **Playback Controls:** Tap-to-advance / swipe by default + 1-tap Auto-Play / Pause + live EN / BM toggle + 1-tap Option Switcher pills.
- **Safe Beta Sandbox Repo:** Separated `jpos-studio-beta` (`JPOS BETA` header badge) from live office `jpos-studio`.

---

## [4.1.1] - Office Live Baseline (`JackReaperz/jpos-studio`)

- Offline Great Eastern MPOS PDF Decoder (`pdf-oxide-wasm`), 1-to-5 Option Comparison Matrix, 1-Page A4 PDF & Word (`.docx`) export, iPad Present Mode with Tap-to-Spotlight & RM/day estimate, Offline Quotes Library, Shared PC Mode, and EN/BM + Takaful/Conventional compliance support.
