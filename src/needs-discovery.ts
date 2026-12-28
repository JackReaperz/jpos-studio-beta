import { Decimal } from "decimal.js";
import { esc } from "./html-utils";
import { fmtRm } from "./proposal-renderer";
import type { StoryPriorityId } from "./storyboard-model";
import type { NeedsDiscoveryInput, ProposalState } from "./types";

export const DEFAULT_NEEDS_DISCOVERY: NeedsDiscoveryInput = {
  monthly_bills_myr: 5000,
  runway_years: 5,
  total_debts_myr: 250000,
  recovery_buffer_myr: 120000,
  existing_cover_myr: 0,
};

export interface NeedsGapResult {
  incomeRunwayNeed: number;
  totalNeed: number;
  existingCover: number;
  unprotectedGap: number;
  coveredPct: number;
  topPriority: StoryPriorityId;
}

export function computeNeedsGap(input: NeedsDiscoveryInput): NeedsGapResult {
  const monthly = new Decimal(Math.max(0, Number(input.monthly_bills_myr) || 0));
  const years = new Decimal(Math.max(1, Number(input.runway_years) || 5));
  const debts = new Decimal(Math.max(0, Number(input.total_debts_myr) || 0));
  const recovery = new Decimal(Math.max(0, Number(input.recovery_buffer_myr) || 0));
  const existing = new Decimal(Math.max(0, Number(input.existing_cover_myr) || 0));

  const runwayDec = monthly.times(12).times(years);
  const totalDec = runwayDec.plus(debts).plus(recovery);
  const gapDec = Decimal.max(0, totalDec.minus(existing));

  const incomeRunwayNeed = runwayDec.toDecimalPlaces(0).toNumber();
  const totalNeed = totalDec.toDecimalPlaces(0).toNumber();
  const existingCover = existing.toDecimalPlaces(0).toNumber();
  const unprotectedGap = gapDec.toDecimalPlaces(0).toNumber();
  const coveredPct =
    totalNeed > 0 ? Math.min(100, Math.round(existing.dividedBy(totalDec).times(100).toNumber())) : 100;

  const debtNum = debts.toNumber();
  const recNum = recovery.toNumber();
  let topPriority: StoryPriorityId = "family_bills";
  if (debtNum > incomeRunwayNeed && debtNum >= recNum) {
    topPriority = "debt_shield";
  } else if (recNum > incomeRunwayNeed && recNum > debtNum) {
    topPriority = "income_recovery";
  }

  return {
    incomeRunwayNeed,
    totalNeed,
    existingCover,
    unprotectedGap,
    coveredPct,
    topPriority,
  };
}

export function getDiscoveryTargetForPriority(input: NeedsDiscoveryInput, priority: StoryPriorityId): number {
  if (priority === "debt_shield") return Math.max(0, Number(input.total_debts_myr) || 0);
  if (priority === "income_recovery") return Math.max(0, Number(input.recovery_buffer_myr) || 0);
  return Math.max(0, Number(input.monthly_bills_myr) || 0);
}

const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function renderNeedsDiscoveryView(
  container: HTMLElement,
  state: ProposalState,
  callbacks: { onApplyToProposal: (input: NeedsDiscoveryInput, topPriority: StoryPriorityId) => void },
): void {
  const isBm = state.doc_lang === "bm";
  const draft: NeedsDiscoveryInput = {
    ...DEFAULT_NEEDS_DISCOVERY,
    ...(state.needs_discovery || {}),
  };

  const priorityLabel = (p: StoryPriorityId) => {
    if (p === "debt_shield") return isBm ? "Perlindungan Hutang Keluarga" : "Clearing Family Debts";
    if (p === "income_recovery") return isBm ? "Dana Pemulihan & Penjagaan" : "Recovery & Care Buffer";
    return isBm ? "Bil Bulanan Keluarga" : "Monthly Family Bills";
  };

  container.innerHTML = `<section class="needs-discovery-wrap" lang="${isBm ? "ms" : "en"}">
    <header class="nd-header">
      <div class="nd-kicker">${isBm ? "SEMAKAN 60 SAAT · 100% LUAR TALIAN" : "60-SECOND CHECK · 100% OFFLINE"}</div>
      <h2 class="nd-title">${isBm ? "Berapa Jumlah Perlindungan Yang Keluarga Anda Perlukan?" : "How Much Cushion Does Your Family Really Need?"}</h2>
      <p class="nd-sub">${
        isBm
          ? "Laras 4 pelaras mudah di bawah untuk melihat jumlah keperluan sebenar dan jurang yang masih terbuka."
          : "Drag the 4 simple sliders below to see your household total and any gap left uncovered."
      }</p>
    </header>

    <div class="nd-grid">
      <div class="nd-sliders">
        <div class="needs-slider-card">
          <div class="nd-slider-top">
            <label for="nd-bills">${isBm ? "1. Bil Bulanan Keluarga" : "1. Monthly Family Bills"}</label>
            <strong class="nd-slider-val" data-nd-val="bills"></strong>
          </div>
          <input id="nd-bills" type="range" class="nd-range" min="2000" max="15000" step="500" value="${draft.monthly_bills_myr}" data-nd-input="monthly_bills_myr" />
          <div class="nd-runway-row">
            <span class="nd-runway-lbl">${isBm ? "Tempoh sokongan:" : "Support runway:"}</span>
            <div class="nd-runway-pills" role="group" aria-label="${isBm ? "Tempoh tahun" : "Runway years"}">
              ${[3, 5, 10]
                .map(
                  (yr) =>
                    `<button type="button" class="nd-pill ${draft.runway_years === yr ? "is-active" : ""}" data-nd-runway="${yr}">${yr} ${isBm ? "thn" : "yrs"}</button>`,
                )
                .join("")}
            </div>
            <span class="nd-runway-total" data-nd-val="runway"></span>
          </div>
        </div>

        <div class="needs-slider-card">
          <div class="nd-slider-top">
            <label for="nd-debts">${isBm ? "2. Hutang Untuk Dilangsaikan (Rumah / Kereta / Pinjaman)" : "2. Debts to Clear (Home / Car / Loans)"}</label>
            <strong class="nd-slider-val" data-nd-val="debts"></strong>
          </div>
          <input id="nd-debts" type="range" class="nd-range" min="0" max="1500000" step="25000" value="${draft.total_debts_myr}" data-nd-input="total_debts_myr" />
        </div>

        <div class="needs-slider-card">
          <div class="nd-slider-top">
            <label for="nd-recovery">${isBm ? "3. Dana Pemulihan & Penjagaan (CI / Hospital)" : "3. Recovery & Care Buffer (CI / Hospital)"}</label>
            <strong class="nd-slider-val" data-nd-val="recovery"></strong>
          </div>
          <input id="nd-recovery" type="range" class="nd-range" min="0" max="300000" step="10000" value="${draft.recovery_buffer_myr}" data-nd-input="recovery_buffer_myr" />
        </div>

        <div class="needs-slider-card">
          <div class="nd-slider-top">
            <label for="nd-existing">${isBm ? "4. Perlindungan Yang Sudah Ada" : "4. Protection You Already Have"}</label>
            <strong class="nd-slider-val" data-nd-val="existing"></strong>
          </div>
          <input id="nd-existing" type="range" class="nd-range" min="0" max="1000000" step="25000" value="${draft.existing_cover_myr}" data-nd-input="existing_cover_myr" />
        </div>
      </div>

      <aside class="needs-gap-meter" aria-live="polite">
        <div class="nd-ring-wrap">
          <svg class="nd-ring-svg" viewBox="0 0 120 120" width="132" height="132" aria-hidden="true">
            <circle class="nd-ring-track" cx="60" cy="60" r="${RING_RADIUS}" />
            <circle class="nd-ring-fill" cx="60" cy="60" r="${RING_RADIUS}" stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(1)}" stroke-dashoffset="${RING_CIRCUMFERENCE.toFixed(1)}" data-nd-ring />
          </svg>
          <div class="nd-ring-center">
            <strong data-nd-pct>0%</strong>
            <span>${isBm ? "Dilindungi" : "Covered"}</span>
          </div>
        </div>

        <div class="nd-meter-stats">
          <div class="nd-stat-row">
            <span>${isBm ? "Jumlah Keperluan" : "Total Protection Need"}</span>
            <strong data-nd-stat="total"></strong>
          </div>
          <div class="nd-stat-row is-covered">
            <span>${isBm ? "Sudah Ada" : "Already Covered"}</span>
            <strong data-nd-stat="covered"></strong>
          </div>
          <div class="nd-stat-row is-gap">
            <span>${isBm ? "Jurang Belum Dilindungi" : "Unprotected Gap"}</span>
            <strong data-nd-stat="gap"></strong>
          </div>
        </div>

        <div class="nd-priority-chip">
          <span>${isBm ? "Keutamaan Utama:" : "Top Priority:"}</span>
          <strong data-nd-priority></strong>
        </div>

        <button type="button" class="nd-apply-btn" data-nd-apply>
          ${esc(isBm ? "Guna untuk Storyboard & Sebut Harga" : "Apply to Storyboard & Quote")}
        </button>
      </aside>
    </div>
  </section>`;

  const billsVal = container.querySelector<HTMLElement>("[data-nd-val='bills']");
  const runwayVal = container.querySelector<HTMLElement>("[data-nd-val='runway']");
  const debtsVal = container.querySelector<HTMLElement>("[data-nd-val='debts']");
  const recoveryVal = container.querySelector<HTMLElement>("[data-nd-val='recovery']");
  const existingVal = container.querySelector<HTMLElement>("[data-nd-val='existing']");
  const ringEl = container.querySelector<SVGCircleElement>("[data-nd-ring]");
  const pctEl = container.querySelector<HTMLElement>("[data-nd-pct]");
  const totalEl = container.querySelector<HTMLElement>("[data-nd-stat='total']");
  const coveredEl = container.querySelector<HTMLElement>("[data-nd-stat='covered']");
  const gapEl = container.querySelector<HTMLElement>("[data-nd-stat='gap']");
  const priorityEl = container.querySelector<HTMLElement>("[data-nd-priority]");

  const syncUi = () => {
    const gap = computeNeedsGap(draft);
    if (billsVal) billsVal.textContent = `${fmtRm(draft.monthly_bills_myr)}/${isBm ? "bln" : "mo"}`;
    if (runwayVal) runwayVal.textContent = `${fmtRm(gap.incomeRunwayNeed)}`;
    if (debtsVal) debtsVal.textContent = fmtRm(draft.total_debts_myr);
    if (recoveryVal) recoveryVal.textContent = fmtRm(draft.recovery_buffer_myr);
    if (existingVal) existingVal.textContent = fmtRm(draft.existing_cover_myr);
    if (pctEl) pctEl.textContent = `${gap.coveredPct}%`;
    if (totalEl) totalEl.textContent = fmtRm(gap.totalNeed);
    if (coveredEl) coveredEl.textContent = fmtRm(gap.existingCover);
    if (gapEl) gapEl.textContent = fmtRm(gap.unprotectedGap);
    if (priorityEl) priorityEl.textContent = priorityLabel(gap.topPriority);
    if (ringEl) {
      const offset = RING_CIRCUMFERENCE * (1 - gap.coveredPct / 100);
      ringEl.setAttribute("stroke-dashoffset", offset.toFixed(1));
    }
  };

  container.querySelectorAll<HTMLInputElement>("[data-nd-input]").forEach((input) => {
    input.addEventListener("input", () => {
      const key = input.dataset.ndInput as keyof NeedsDiscoveryInput;
      draft[key] = Number(input.value) || 0;
      syncUi();
    });
  });

  container.querySelectorAll<HTMLButtonElement>("[data-nd-runway]").forEach((btn) => {
    btn.addEventListener("click", () => {
      draft.runway_years = Number(btn.dataset.ndRunway) || 5;
      container.querySelectorAll<HTMLButtonElement>("[data-nd-runway]").forEach((b) => {
        b.classList.toggle("is-active", Number(b.dataset.ndRunway) === draft.runway_years);
      });
      syncUi();
    });
  });

  container.querySelector<HTMLButtonElement>("[data-nd-apply]")?.addEventListener("click", () => {
    const snapshot: NeedsDiscoveryInput = { ...draft };
    const gap = computeNeedsGap(snapshot);
    state.needs_discovery = snapshot;
    callbacks.onApplyToProposal(snapshot, gap.topPriority);
  });

  syncUi();
}
