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
 * Airy, 4-block BLUF 1-Page Spouse Decision Sheet (reads in ~20s on WhatsApp).
 * Blocks: (1) BLUF Header + RM/day, (2) Top 3 Actual Plan Strengths,
 * (3) 2 Tailored Spouse Q&As, (4) Clear Next Step + Honest Footer.
 */
export function buildSpouseSheetHtml(
  state: ProposalState,
  heroIdx?: number,
  selectedObjectionIds?: ObjectionId[],
): string {
  const brief: DecisionBriefData = buildDecisionBrief(state, heroIdx, selectedObjectionIds);
  const isBm = brief.lang === "bm";

  return `<article class="spouse-sheet" lang="${isBm ? "ms" : "en"}">
    <!-- BLOCK 1: BLUF HEADER -->
    <header class="sp-header">
      <div class="sp-head-left">
        <div class="sp-kicker">ICON LEGACY · ${isBm ? "RINGKASAN 1-HALAMAN" : "1-PAGE FAMILY SUMMARY"}</div>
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

    <!-- BLOCK 2: TOP 3 ACTUAL PLAN STRENGTHS -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "APA YANG PELAN INI LINDUNGI" : "WHAT THIS PLAN ACTUALLY PROTECTS"}</div>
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

    <!-- BLOCK 3: 2 TAILORED SPOUSE Q&AS -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "2 SOALAN YANG PASANGAN MUNGKIN TANYA" : "2 QUESTIONS YOUR SPOUSE MIGHT ASK"}</div>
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

    <!-- BLOCK 4: EXPLICIT NEXT STEP + COMPLIANCE FOOTER -->
    <footer class="sp-footer">
      <div class="sp-next-step">
        <strong>${isBm ? "Langkah Seterusnya:" : "Next Step:"}</strong>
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
 * Compact BLUF Life Brief (4-7 cognitive chunks max, fits cleanly on screen).
 * Shared by both Live Preview and Present Mode.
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
        <div class="lb-kicker">${isBm ? "RINGKASAN BLUF" : "BLUF LIFE BRIEF"} · ${esc(brief.planName)}</div>
        <h2 class="lb-title">${esc(brief.clientName)} · ${esc(brief.heroLabel)}</h2>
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
        <button type="button" class="lb-act-btn is-amber" data-lb-action="spouse">${isBm ? "Helaian Pasangan" : "Spouse Sheet"}</button>
        <button type="button" class="lb-act-btn" data-lb-action="matrix">${isBm ? "Matriks" : "Matrix"}</button>
      </div>
    </div>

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

    <section class="lb-flow-panel">
      <div class="lb-flow-head">
        <span class="lb-kicker">${esc(brief.flowchartTitle)}</span>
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

export function renderSpouseSheetModal(
  backdrop: HTMLElement,
  state: ProposalState,
  heroIdx: number,
  selectedObjections: ObjectionId[],
  callbacks: {
    onChangeHero: (idx: number) => void;
    onToggleObjection: (id: ObjectionId) => void;
    onExportPng: () => void;
    onExportPdf: () => void;
    onClose: () => void;
  },
): void {
  const visible = visibleProposal(state);
  const brief = buildDecisionBrief(state, heroIdx, selectedObjections);
  const isBm = brief.lang === "bm";
  const activeSet = new Set(brief.selectedObjections.map((o) => o.id));

  backdrop.classList.remove("hidden");
  backdrop.innerHTML = `<div class="pm-card pm-spouse-card">
    <div class="pm-head">
      <div>
        <div class="lb-kicker">${isBm ? "PEK PASANGAN · SEDIA WHATSAPP" : "SPOUSE LEAVE-BEHIND · WHATSAPP READY"}</div>
        <h3 class="pm-title">${isBm ? "Ringkasan Keputusan 1-Halaman" : "1-Page Spouse Decision Sheet"}</h3>
      </div>
      <div class="pm-head-actions">
        <button type="button" class="ph-btn ph-spouse" data-sp-export="png">${isBm ? "PNG WhatsApp" : "WhatsApp PNG"}</button>
        <button type="button" class="ph-btn ph-diff" data-sp-export="pdf">${isBm ? "PDF 1-Halaman" : "1-Page PDF"}</button>
        <button type="button" class="ph-btn" data-pm-close="1">${isBm ? "Tutup" : "Close"}</button>
      </div>
    </div>

    <div class="pm-spouse-controls">
      ${
        visible.options.length > 1
          ? `<div class="pm-ctrl-group">
              <span class="pm-ctrl-lbl">${isBm ? "Opsyen:" : "Option:"}</span>
              <div class="pm-chip-row">
                ${visible.options
                  .map(
                    (o, i) =>
                      `<button type="button" class="pm-chip ${i === brief.heroIdx ? "is-active" : ""}" data-sp-opt="${i}">${esc(o.label)}</button>`,
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }
      <div class="pm-ctrl-group">
        <span class="pm-ctrl-lbl">${isBm ? "Pilih 2 Soalan Pasangan:" : "Pick 2 Spouse Questions:"}</span>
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

    <div class="pm-spouse-preview">
      ${buildSpouseSheetHtml(state, brief.heroIdx, brief.selectedObjections.map((o) => o.id))}
    </div>
  </div>`;

  backdrop.querySelector<HTMLButtonElement>("[data-pm-close]")?.addEventListener("click", callbacks.onClose);
  backdrop.onclick = (e) => {
    if (e.target === backdrop) callbacks.onClose();
  };
  backdrop.querySelector<HTMLButtonElement>("[data-sp-export='png']")?.addEventListener("click", callbacks.onExportPng);
  backdrop.querySelector<HTMLButtonElement>("[data-sp-export='pdf']")?.addEventListener("click", callbacks.onExportPdf);
  backdrop.querySelectorAll<HTMLButtonElement>("[data-sp-opt]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onChangeHero(Number(btn.dataset.spOpt) || 0));
  });
  backdrop.querySelectorAll<HTMLButtonElement>("[data-sp-obj]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onToggleObjection(btn.dataset.spObj as ObjectionId));
  });
}
