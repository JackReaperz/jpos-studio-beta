import {
  buildDecisionBrief,
  buildSpotlightDelta,
  type DecisionBriefData,
  type ObjectionId,
} from "./decision-brief";
import { download } from "./download";
import { fmtRm, preparePrintRoot, visibleProposal } from "./proposal-renderer";
import type { ProposalState } from "./types";

function esc(v: unknown): string {
  return String(v === null || v === undefined ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Renders the compact, low-text Floating Spotlight Card content
 * (shared identically between Live Preview and Present Mode).
 * Preserves "Est. RMX.XX/day" (or BM "Anggaran RMX.XX/hari") for Playwright & UX clarity.
 */
export function buildSpotlightChipsHtml(
  state: ProposalState,
  targetIdx: number,
  baselineIdx: number,
): string {
  const delta = buildSpotlightDelta(state, targetIdx, baselineIdx);
  if (!delta) return "";
  const isBm = delta.lang === "bm";
  const visible = visibleProposal(state);
  const hasMultiple = visible.options.length >= 2;
  const estText = isBm
    ? `${esc(delta.targetLabel)} · Anggaran RM${esc(delta.dailyStr)}/hari`
    : `${esc(delta.targetLabel)} · Est. RM${esc(delta.dailyStr)}/day`;

  const baselineOptions = hasMultiple
    ? visible.options
        .map((o, idx) => ({ o, idx }))
        .filter(({ idx }) => idx !== delta.targetIdx)
    : [];

  const compareSelectHtml =
    hasMultiple && baselineOptions.length > 0
      ? `<button type="button" class="sp-vs-pill" data-spotlight-cycle="1" title="${isBm ? "Tukar opsyen perbandingan" : "Cycle comparison baseline"}">vs ${esc(delta.baselineLabel.split(" - ")[0].trim())} &#8644;</button>`
      : "";

  const priceChipHtml =
    hasMultiple && delta.monthlyDiffMyr !== 0
      ? `<span class="sp-delta-chip is-cost">${esc(delta.monthlyDeltaLabel)}</span>`
      : "";

  const chipsHtml = delta.chips
    .slice(0, priceChipHtml ? 3 : 4)
    .map(
      (c) =>
        `<span class="sp-delta-chip is-${c.kind === "cost" ? "cost" : c.tone}">${esc(c.label)}: <strong>${esc(c.deltaText)}</strong></span>`,
    )
    .join("");

  return `<div class="sp-spot-main">
    <span class="sp-spot-title">${estText}</span>
    ${compareSelectHtml}
    ${hasMultiple ? `<div class="sp-spot-chips">${priceChipHtml}${chipsHtml}</div>` : ""}
  </div>`;
}

/**
 * Airy, 4-block 1-Page Spouse Summary written directly to the spouse ("the last 20%").
 * Zero internal/sales-playbook labels, reads cleanly in ~20s on WhatsApp.
 */
export function buildSpouseSheetHtml(
  state: ProposalState,
  heroIdx?: number,
  selectedObjectionIds?: ObjectionId[],
): string {
  const brief: DecisionBriefData = buildDecisionBrief(state, heroIdx, selectedObjectionIds);
  const isBm = brief.lang === "bm";

  return `<article class="spouse-sheet" lang="${isBm ? "ms" : "en"}">
    <!-- BLOCK 1: SPOUSE-ADDRESSED HEADER & WARM CONTEXT -->
    <header class="sp-header">
      <div class="sp-head-left">
        <div class="sp-kicker">ICON LEGACY · ${isBm ? "RINGKASAN UNTUK DIKONGSI DI RUMAH" : "A QUICK SUMMARY TO SHARE AT HOME"}</div>
        <h2 class="sp-title">${esc(brief.clientName)}${brief.clientAge ? ` (${brief.clientAge})` : ""} · ${esc(brief.planName)}</h2>
        <div class="sp-badges">
          <span class="sp-badge-opt">${esc(brief.heroLabel)}</span>
          ${brief.conceptBadges.map((b) => `<span class="sp-badge-concept">${esc(b)}</span>`).join("")}
        </div>
      </div>
      <div class="sp-head-price">
        <span class="sp-price-kicker">${isBm ? "ANGGARAN HARIAN" : "DAILY ESTIMATE"}</span>
        <strong class="sp-price-daily">RM${esc(brief.dailyMyr)}<span>/${isBm ? "hari" : "day"}</span></strong>
        <span class="sp-price-mo">${esc(fmtRm(brief.monthlyMyr))}/${isBm ? "bln" : "mo"}</span>
      </div>
    </header>

    <div class="sp-greeting-banner">
      <p class="sp-greeting-text">${esc(brief.spouseGreeting)}</p>
      <p class="sp-shortlist-line">${esc(brief.spouseWhyShortlisted)}</p>
    </div>

    <!-- BLOCK 2: TOP 3 ACTUAL PLAN STRENGTHS -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "1. APA YANG PELAN INI LINDUNGI UNTUK KELUARGA ANDA" : "1. WHAT THIS PROTECTS FOR YOUR HOUSEHOLD"}</div>
      <div class="sp-outcomes-grid sp-cols-${Math.max(1, brief.strengths.length)}">
        ${brief.strengths
          .map(
            (s) => `<div class="sp-outcome-card is-covered">
              <span class="sp-o-kicker">${esc(s.kicker)}</span>
              <h3 class="sp-o-title">${esc(s.title)}</h3>
              <strong class="sp-o-val">${esc(s.headline)}</strong>
              <p class="sp-o-detail">${esc(s.oneLiner)}</p>
            </div>`,
          )
          .join("")}
      </div>
    </section>

    <!-- BLOCK 3: 2 HONEST QUESTIONS YOU MIGHT BE WONDERING -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "2. DUA SOALAN YANG MUNGKIN ANDA TERFIKIR" : "2. TWO QUESTIONS YOU MIGHT BE WONDERING"}</div>
      <div class="sp-qa-grid sp-qa-two">
        ${brief.selectedObjections
          .map(
            (qa) => `<div class="sp-qa-item">
              <strong class="sp-qa-q">Q: ${esc(qa.question)}</strong>
              <p class="sp-qa-a">${esc(qa.answer)}</p>
            </div>`,
          )
          .join("")}
      </div>
    </section>

    <!-- BLOCK 4: ZERO-PRESSURE NEXT STEP + COMPLIANCE FOOTER -->
    <footer class="sp-footer">
      <div class="sp-next-step">
        <strong>${isBm ? "Bila Anda Sedia:" : "Whenever You're Both Ready:"}</strong>
        <span>${esc(brief.nextStepPrompt)}</span>
      </div>
      <div class="sp-foot-meta">
        <strong>${esc(brief.advisorName)}${brief.agencyPhone ? ` · ${esc(brief.agencyPhone)}` : ""}</strong>
        <p class="sp-foot-disc">${esc(brief.disclaimer)}</p>
      </div>
    </footer>
  </article>`;
}

export async function exportSpouseSheetPng(
  state: ProposalState,
  heroIdx?: number,
  selectedObjectionIds?: ObjectionId[],
): Promise<void> {
  const { snapdom } = await import("@zumer/snapdom");
  const width = 1080;
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;background:#FFFFFF;`;
  host.innerHTML = buildSpouseSheetHtml(state, heroIdx, selectedObjectionIds);
  document.body.append(host);
  try {
    const card = host.querySelector<HTMLElement>(".spouse-sheet")!;
    await document.fonts.ready;
    const image = await snapdom(card, { width, dpr: 1, embedFonts: true });
    const blob = await image.toBlob({ type: "png" });
    download(blob, { ...state, plan_name: `${state.plan_name || "JPOS"}-Spouse-Sheet` }, "png");
  } finally {
    host.remove();
  }
}

export function exportSpouseSheetPdf(
  state: ProposalState,
  heroIdx?: number,
  selectedObjectionIds?: ObjectionId[],
): void {
  const printRoot = document.getElementById("print-root");
  if (!printRoot) return;
  const previousHtml = printRoot.innerHTML;
  printRoot.innerHTML = `<div class="spouse-print-wrap">${buildSpouseSheetHtml(state, heroIdx, selectedObjectionIds)}</div>`;
  document.body.classList.add("printing-spouse-sheet");
  const restore = () => {
    document.body.classList.remove("printing-spouse-sheet");
    printRoot.innerHTML = previousHtml || "";
    preparePrintRoot(state);
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  window.print();
  window.setTimeout(() => {
    if (document.body.classList.contains("printing-spouse-sheet")) restore();
  }, 1500);
}

export interface LifeBriefCallbacks {
  onSelectHero: (idx: number) => void;
  onOpenSpouse: () => void;
  onBackToMatrix: () => void;
  compactMode?: boolean;
}

/**
 * Prospect-first Life Brief (At a Glance).
 * Zero internal/sales jargon; subtle numbered flow makes it effortless to read together.
 */
export function renderLifeBriefView(
  host: HTMLElement,
  state: ProposalState,
  heroIdx: number,
  callbacks: LifeBriefCallbacks,
): void {
  const visible = visibleProposal(state);
  const brief = buildDecisionBrief(state, heroIdx);
  const isBm = brief.lang === "bm";
  const hasMultiple = visible.options.length >= 2;

  host.innerHTML = `<div class="lb-shell ${callbacks.compactMode ? "is-compact" : ""}">
    <div class="lb-top-bar">
      <div>
        <div class="lb-kicker">${isBm ? "GAMBARAN RINGKAS" : "AT A GLANCE"} · ${esc(brief.planName)}</div>
        <h2 class="lb-title">${esc(brief.clientName)} · ${esc(brief.heroLabel)}</h2>
        <p class="lb-intro-line">${esc(brief.briefIntroLine)}</p>
      </div>
      <div class="lb-top-right">
        <div class="lb-price-badge">
          <strong>RM${esc(brief.dailyMyr)}<span>/${isBm ? "hari" : "day"}</span></strong>
          <small>${esc(fmtRm(brief.monthlyMyr))}/${isBm ? "bln" : "mo"}</small>
        </div>
      </div>
    </div>

    <div class="lb-controls-row">
      ${
        hasMultiple
          ? `<div class="lb-opt-pills" role="group" aria-label="Select Option">
              ${visible.options
                .map(
                  (o, i) =>
                    `<button type="button" class="lb-opt-pill ${i === brief.heroIdx ? "is-active" : ""}" data-lb-opt="${i}">
                      ${esc(o.label.split(" - ")[0].trim())}${o.recommended ? " ★" : ""} · ${esc(fmtRm(o.monthly_myr))}
                    </button>`,
                )
                .join("")}
            </div>`
          : `<div class="lb-concept-chips">${brief.conceptBadges.map((b) => `<span class="lb-concept-chip">${esc(b)}</span>`).join("")}</div>`
      }
      <div class="lb-inline-actions">
        <button type="button" class="lb-act-btn is-amber" data-lb-action="spouse">${isBm ? "Kongsi di Rumah" : "Summary for Home"}</button>
        <button type="button" class="lb-act-btn" data-lb-action="matrix">${isBm ? "Matriks" : "Matrix"}</button>
      </div>
    </div>

    <div class="lb-flow-section">
      <div class="lb-section-cue">${isBm ? "1. APA YANG PELAN INI LINDUNGI" : "1. WHAT THIS COVERS"}</div>
      <div class="lb-outcomes-grid lb-cols-${Math.max(1, brief.strengths.length)}">
        ${brief.strengths
          .map(
            (s) => `<article class="lb-card is-covered">
              <span class="lb-card-kicker">${esc(s.kicker)}</span>
              <h3 class="lb-card-title">${esc(s.title)}</h3>
              <div class="lb-card-val">${esc(s.headline)}</div>
              <p class="lb-card-detail">${esc(s.oneLiner)}</p>
            </article>`,
          )
          .join("")}
      </div>
    </div>

    <section class="lb-flow-panel">
      <div class="lb-flow-head">
        <span class="lb-kicker">2. ${esc(isBm ? "SEMAKAN KEUTAMAAN KELUARGA" : "QUICK FAMILY PRIORITY CHECK")}</span>
        <div class="lb-concept-chips">
          ${brief.conceptBadges.map((b) => `<span class="lb-concept-chip">${esc(b)}</span>`).join("")}
        </div>
      </div>
      <div class="lb-flow-steps">
        ${brief.flowchartSteps
          .map(
            (s) => `<div class="lb-step-card">
              <div class="lb-step-top">
                <span class="lb-step-num">${s.stepNum}</span>
                <span class="lb-step-tag">${esc(s.tag)}</span>
              </div>
              <p class="lb-step-q">${esc(s.question)}</p>
              <div class="lb-step-cue">${esc(s.actionCue)}</div>
            </div>`,
          )
          .join("")}
      </div>
    </section>
  </div>`;

  host.querySelectorAll<HTMLButtonElement>("[data-lb-opt]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onSelectHero(Number(btn.dataset.lbOpt) || 0));
  });
  host.querySelector<HTMLButtonElement>("[data-lb-action='spouse']")?.addEventListener("click", callbacks.onOpenSpouse);
  host.querySelector<HTMLButtonElement>("[data-lb-action='matrix']")?.addEventListener("click", callbacks.onBackToMatrix);
}

/**
 * Full-page Share-at-Home / Spouse Summary view (replaces pop-up modal).
 * Works identically inside Live Preview and Present Mode.
 */
export function renderSpousePageView(
  host: HTMLElement,
  state: ProposalState,
  heroIdx: number,
  selectedObjections: ObjectionId[],
  callbacks: {
    onChangeHero: (idx: number) => void;
    onToggleObjection: (id: ObjectionId) => void;
    onExportPng: () => void;
    onExportPdf: () => void;
    onBackToMatrix: () => void;
    compactMode?: boolean;
  },
): void {
  const visible = visibleProposal(state);
  const brief = buildDecisionBrief(state, heroIdx, selectedObjections);
  const isBm = brief.lang === "bm";
  const activeSet = new Set(brief.selectedObjections.map((o) => o.id));

  host.innerHTML = `<div class="lb-shell sp-page-shell ${callbacks.compactMode ? "is-compact" : ""}">
    <div class="sp-page-bar">
      <div>
        <div class="lb-kicker">${isBm ? "RINGKASAN UNTUK DIKONGSI DI RUMAH" : "SUMMARY TO SHARE AT HOME"}</div>
        <h2 class="lb-title">${isBm ? "Helaian Pasangan 1-Halaman" : "1-Page Summary for Your Partner"}</h2>
      </div>
      <div class="pm-head-actions">
        <button type="button" class="lb-act-btn is-amber" data-sp-export="png">${isBm ? "PNG WhatsApp" : "WhatsApp PNG"}</button>
        <button type="button" class="lb-act-btn is-teal" data-sp-export="pdf">${isBm ? "PDF 1-Halaman" : "1-Page PDF"}</button>
        <button type="button" class="lb-act-btn" data-sp-back="1">${isBm ? "Matriks" : "Matrix"}</button>
      </div>
    </div>

    <div class="pm-spouse-controls">
      ${
        visible.options.length > 1
          ? `<div class="pm-ctrl-group">
              <span class="pm-ctrl-lbl">${isBm ? "Opsyen Disenarai Pendek:" : "Shortlisted Option:"}</span>
              <div class="pm-chip-row">
                ${visible.options
                  .map(
                    (o, i) =>
                      `<button type="button" class="pm-chip ${i === brief.heroIdx ? "is-active" : ""}" data-sp-opt="${i}">${esc(o.label.split(" - ")[0].trim())}</button>`,
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }
      <div class="pm-ctrl-group">
        <span class="pm-ctrl-lbl">${isBm ? "Pilih 2 Soalan Utama:" : "Pick 2 Questions to Include:"}</span>
        <div class="pm-chip-row">
          ${brief.allObjections
            .map(
              (qa) =>
                `<button type="button" class="pm-chip ${activeSet.has(qa.id) ? "is-active" : ""}" data-sp-obj="${qa.id}">${esc(qa.shortLabel)}</button>`,
            )
            .join("")}
        </div>
      </div>
    </div>

    <div class="sp-page-card-frame">
      ${buildSpouseSheetHtml(state, brief.heroIdx, brief.selectedObjections.map((o) => o.id))}
    </div>
  </div>`;

  host.querySelector<HTMLButtonElement>("[data-sp-back]")?.addEventListener("click", callbacks.onBackToMatrix);
  host.querySelector<HTMLButtonElement>("[data-sp-export='png']")?.addEventListener("click", callbacks.onExportPng);
  host.querySelector<HTMLButtonElement>("[data-sp-export='pdf']")?.addEventListener("click", callbacks.onExportPdf);
  host.querySelectorAll<HTMLButtonElement>("[data-sp-opt]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onChangeHero(Number(btn.dataset.spOpt) || 0));
  });
  host.querySelectorAll<HTMLButtonElement>("[data-sp-obj]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onToggleObjection(btn.dataset.spObj as ObjectionId));
  });
}
