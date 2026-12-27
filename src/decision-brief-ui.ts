import {
  buildDecisionBrief,
  buildSemanticDiff,
  buildSpotlightDelta,
  type DecisionBriefData,
  type ObjectionId,
  type PlanStrengthCard,
} from "./decision-brief";
import { download } from "./download";
import { resolveOptionDisplayLabels } from "./mpos-parser";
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
 * Dual-Coding inline SVG icons (100% offline, PNG & Print-safe).
 * Pairs each protection pillar with a distinct visual symbol for faster memory recall.
 */
export function renderStrengthIconSvg(id: PlanStrengthCard["id"]): string {
  const paths: Record<PlanStrengthCard["id"], string> = {
    medical: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 8v6M9 11h6"/>',
    ci: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/><path d="M3 12h4l2-3 3 6 2-3h4"/>',
    family: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M12 16s-3-1.8-3-3.6a1.7 1.7 0 0 1 3-1 1.7 1.7 0 0 1 3 1c0 1.8-3 3.6-3 3.6Z"/>',
    accidental: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M13 7l-3 5h3l-1 5 4-6h-3l0-4Z"/>',
    waiver: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    cash_value: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  };
  return `<svg class="dc-icon-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id]}</svg>`;
}

const GREETING_ICON_SVG =
  '<svg class="sp-greet-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';

const QA_ICON_SVG =
  '<svg class="sp-qa-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>';

/**
 * Compact, low-text Floating Spotlight Card content
 * (shared identically between Live Preview and Present Mode).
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

  const compareSelectHtml = hasMultiple
    ? `<button type="button" class="sp-vs-pill" data-spotlight-cycle="1" title="${isBm ? "Tukar opsyen perbandingan" : "Cycle comparison baseline"}">vs ${esc(delta.baselineLabel)} &#8644;</button>`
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
 * Floating Semantic Diff Card (From -> To with Green = positive for customer, Red = negative/cost up).
 */
export function renderFloatingDiffCard(
  host: HTMLElement,
  state: ProposalState,
  fromIdx: number,
  toIdx: number,
  callbacks: {
    onChangePair: (from: number, to: number) => void;
    onSwap: () => void;
    onClose: () => void;
  },
): void {
  const visible = visibleProposal(state);
  const diff = buildSemanticDiff(state, fromIdx, toIdx);
  if (!diff) {
    host.classList.add("hidden");
    host.innerHTML = "";
    return;
  }
  const isBm = diff.lang === "bm";
  host.classList.remove("hidden");

  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
  const optsHtml = (selected: number) =>
    visible.options
      .map(
        (o, i) =>
          `<option value="${i}" ${i === selected ? "selected" : ""}>${esc(displayLabels[i] || o.label)} (${esc(fmtRm(o.monthly_myr))})</option>`,
      )
      .join("");

  const rowsHtml = diff.rows.length
    ? diff.rows
        .map(
          (r) => `<div class="fdc-row">
            <span class="fdc-lbl">${esc(r.label)}</span>
            <span class="fdc-vals">${esc(r.fromVal)} &rarr; ${esc(r.toVal)}</span>
            <span class="fdc-pill is-${r.polarity}">${esc(r.deltaText)}</span>
          </div>`,
        )
        .join("")
    : `<div class="fdc-empty">${isBm ? "Tiada perubahan manfaat lain." : "No other row differences."}</div>`;

  host.innerHTML = `<div class="fdc-head" data-fdc-drag="1" title="${isBm ? "Seret untuk alih" : "Drag to move"}">
      <span class="fdc-title"><span class="fdc-grip" aria-hidden="true">&#8942;&#8942;</span> ${isBm ? "PERBEZAAN PELAN" : "PLAN DIFFERENCE"}</span>
      <div class="fdc-head-btns">
        <button type="button" class="fdc-swap" data-fdc-swap="1" title="${isBm ? "Tukar arah" : "Swap plans"}">&#8644;</button>
        <button type="button" class="fdc-close" data-fdc-close="1" aria-label="Close">&times;</button>
      </div>
    </div>
    <div class="fdc-selectors">
      <select class="fdc-select" data-fdc-from="1" aria-label="From plan">${optsHtml(diff.fromIdx)}</select>
      <span class="fdc-arrow">&rarr;</span>
      <select class="fdc-select" data-fdc-to="1" aria-label="To plan">${optsHtml(diff.toIdx)}</select>
    </div>
    <div class="fdc-price-row">
      <span class="fdc-lbl">${isBm ? "Bulanan" : "Monthly"}</span>
      <span class="fdc-vals">${esc(diff.monthlyFromStr)} &rarr; ${esc(diff.monthlyToStr)}</span>
      <span class="fdc-pill is-${diff.monthlyPolarity}"><span>${esc(diff.monthlyDeltaText)}</span>${diff.dailyDeltaText ? `<small>${esc(diff.dailyDeltaText)}</small>` : ""}</span>
    </div>
    <div class="fdc-rows">${rowsHtml}</div>
    <div class="fdc-foot">${
      isBm
        ? `${diff.hiddenSameCount} baris sama dimalapkan · Hijau = kelebihan pelanggan`
        : `${diff.hiddenSameCount} same rows dimmed · Green = better for you`
    }</div>
    <div class="fdc-resize-handle" data-fdc-resize="1" title="${isBm ? "Seret untuk ubah saiz" : "Drag to resize"}" aria-hidden="true"></div>`;

  // Restore persisted user drag position & size (clamped to current viewport)
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (host.dataset.dragWidth) {
    const w = Math.max(260, Math.min(vw - 16, Number(host.dataset.dragWidth)));
    host.style.width = `${w}px`;
  }
  if (host.dataset.dragHeight) {
    const h = Math.max(180, Math.min(vh - 24, Number(host.dataset.dragHeight)));
    host.style.height = `${h}px`;
  }
  if (host.dataset.dragLeft && host.dataset.dragTop) {
    const rect = host.getBoundingClientRect();
    const clampedL = Math.max(8, Math.min(vw - Math.max(rect.width, 260) - 8, Number(host.dataset.dragLeft)));
    const clampedT = Math.max(8, Math.min(vh - Math.max(rect.height, 140) - 8, Number(host.dataset.dragTop)));
    host.style.left = `${clampedL}px`;
    host.style.top = `${clampedT}px`;
    host.style.right = "auto";
    host.style.bottom = "auto";
  }

  // Pointer drag-to-move on header
  const dragHead = host.querySelector<HTMLElement>("[data-fdc-drag]");
  dragHead?.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button, select, input")) return;
    e.preventDefault();
    const rect = host.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origLeft = rect.left;
    const origTop = rect.top;
    host.style.left = `${origLeft}px`;
    host.style.top = `${origTop}px`;
    host.style.right = "auto";
    host.style.bottom = "auto";
    host.classList.add("is-dragging");
    dragHead.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const maxL = Math.max(8, window.innerWidth - rect.width - 8);
      const maxT = Math.max(8, window.innerHeight - rect.height - 8);
      const nextL = Math.max(8, Math.min(maxL, origLeft + (ev.clientX - startX)));
      const nextT = Math.max(8, Math.min(maxT, origTop + (ev.clientY - startY)));
      host.style.left = `${nextL}px`;
      host.style.top = `${nextT}px`;
      host.dataset.dragLeft = String(Math.round(nextL));
      host.dataset.dragTop = String(Math.round(nextT));
    };
    const onUp = () => {
      host.classList.remove("is-dragging");
      dragHead.removeEventListener("pointermove", onMove);
      dragHead.removeEventListener("pointerup", onUp);
      dragHead.removeEventListener("pointercancel", onUp);
    };
    dragHead.addEventListener("pointermove", onMove);
    dragHead.addEventListener("pointerup", onUp);
    dragHead.addEventListener("pointercancel", onUp);
  });

  // Pointer corner resize handle (mouse + touch)
  const resizeHandle = host.querySelector<HTMLElement>("[data-fdc-resize]");
  resizeHandle?.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = host.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = rect.width;
    const origH = rect.height;
    host.style.left = `${rect.left}px`;
    host.style.top = `${rect.top}px`;
    host.style.right = "auto";
    host.style.bottom = "auto";
    host.dataset.dragLeft = String(Math.round(rect.left));
    host.dataset.dragTop = String(Math.round(rect.top));
    host.classList.add("is-resizing");
    resizeHandle.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const maxW = Math.min(640, window.innerWidth - rect.left - 8);
      const maxH = Math.min(640, window.innerHeight - rect.top - 8);
      const nextW = Math.max(260, Math.min(maxW, origW + (ev.clientX - startX)));
      const nextH = Math.max(180, Math.min(maxH, origH + (ev.clientY - startY)));
      host.style.width = `${nextW}px`;
      host.style.height = `${nextH}px`;
      host.dataset.dragWidth = String(Math.round(nextW));
      host.dataset.dragHeight = String(Math.round(nextH));
    };
    const onUp = () => {
      host.classList.remove("is-resizing");
      resizeHandle.removeEventListener("pointermove", onMove);
      resizeHandle.removeEventListener("pointerup", onUp);
      resizeHandle.removeEventListener("pointercancel", onUp);
    };
    resizeHandle.addEventListener("pointermove", onMove);
    resizeHandle.addEventListener("pointerup", onUp);
    resizeHandle.addEventListener("pointercancel", onUp);
  });

  const selFrom = host.querySelector<HTMLSelectElement>("[data-fdc-from]");
  const selTo = host.querySelector<HTMLSelectElement>("[data-fdc-to]");
  selFrom?.addEventListener("change", () =>
    callbacks.onChangePair(Number(selFrom.value), Number(selTo?.value ?? diff.toIdx)),
  );
  selTo?.addEventListener("change", () =>
    callbacks.onChangePair(Number(selFrom?.value ?? diff.fromIdx), Number(selTo.value)),
  );
  host.querySelector<HTMLButtonElement>("[data-fdc-swap]")?.addEventListener("click", callbacks.onSwap);
  host.querySelector<HTMLButtonElement>("[data-fdc-close]")?.addEventListener("click", callbacks.onClose);
}

/**
 * Airy 1-Page Spouse Summary written directly to the partner with Dual-Coding icons.
 * Supports 1 to 4 tailored questions smoothly (1/2/3/2x2 grid).
 */
export function buildSpouseSheetHtml(
  state: ProposalState,
  heroIdx?: number,
  selectedObjectionIds?: ObjectionId[],
): string {
  const brief: DecisionBriefData = buildDecisionBrief(state, heroIdx, selectedObjectionIds);
  const isBm = brief.lang === "bm";
  const qCount = Math.max(1, brief.selectedObjections.length);
  const numWordsEn = ["ONE", "TWO", "THREE", "FOUR"];
  const numWordsBm = ["SATU", "DUA", "TIGA", "EMPAT"];
  const qLabel = isBm
    ? `2. ${numWordsBm[qCount - 1] || qCount} SOALAN YANG MUNGKIN ANDA TERFIKIR`
    : `2. ${numWordsEn[qCount - 1] || qCount} ${qCount === 1 ? "QUESTION" : "QUESTIONS"} YOU MIGHT BE WONDERING`;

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
      <div class="sp-greet-row">
        <span class="sp-greet-icon-badge">${GREETING_ICON_SVG}</span>
        <div>
          <p class="sp-greeting-text">${esc(brief.spouseGreeting)}</p>
          <p class="sp-shortlist-line">${esc(brief.spouseWhyShortlisted)}</p>
        </div>
      </div>
    </div>

    <!-- BLOCK 2: TOP 3 ACTUAL PLAN STRENGTHS (DUAL-CODING ICONS) -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "1. APA YANG PELAN INI LINDUNGI UNTUK KELUARGA ANDA" : "1. WHAT THIS PROTECTS FOR YOUR HOUSEHOLD"}</div>
      <div class="sp-outcomes-grid sp-cols-${Math.max(1, brief.strengths.length)}">
        ${brief.strengths
          .map(
            (s) => `<div class="sp-outcome-card is-covered">
              <div class="dc-card-top">
                <span class="dc-icon-badge">${renderStrengthIconSvg(s.id)}</span>
                <span class="sp-o-kicker">${esc(s.kicker)}</span>
              </div>
              <h3 class="sp-o-title">${esc(s.title)}</h3>
              <strong class="sp-o-val">${esc(s.headline)}</strong>
              <p class="sp-o-detail">${esc(s.oneLiner)}</p>
            </div>`,
          )
          .join("")}
      </div>
    </section>

    <!-- BLOCK 3: 1 TO 4 TAILORED QUESTIONS -->
    <section class="sp-section">
      <div class="sp-sec-label">${qLabel}</div>
      <div class="sp-qa-grid sp-qa-count-${Math.min(4, qCount)}">
        ${brief.selectedObjections
          .map(
            (qa) => `<div class="sp-qa-item">
              <div class="sp-qa-head">
                <span class="sp-qa-icon-wrap">${QA_ICON_SVG}</span>
                <strong class="sp-qa-q">${esc(qa.question)}</strong>
              </div>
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
 * Prospect-first Life Brief (At a Glance) with Dual-Coding icons.
 */
export function renderLifeBriefView(
  host: HTMLElement,
  state: ProposalState,
  heroIdx: number,
  callbacks: LifeBriefCallbacks,
): void {
  const visible = visibleProposal(state);
  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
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
                      ${esc(displayLabels[i] || o.label)}${o.recommended ? " ★" : ""} · ${esc(fmtRm(o.monthly_myr))}
                    </button>`,
                )
                .join("")}
            </div>`
          : `<div class="lb-concept-chips">${brief.conceptBadges.map((b) => `<span class="lb-concept-chip">${esc(b)}</span>`).join("")}</div>`
      }
      <div class="lb-inline-actions">
        <button type="button" class="lb-act-btn is-teal" data-lb-action="spouse">${isBm ? "Kongsi di Rumah" : "Summary for Home"}</button>
        <button type="button" class="lb-act-btn" data-lb-action="matrix">${isBm ? "Matriks" : "Matrix"}</button>
      </div>
    </div>

    <div class="lb-flow-section">
      <div class="lb-section-cue">${isBm ? "1. APA YANG PELAN INI LINDUNGI" : "1. WHAT THIS COVERS"}</div>
      <div class="lb-outcomes-grid lb-cols-${Math.max(1, brief.strengths.length)}">
        ${brief.strengths
          .map(
            (s) => `<article class="lb-card is-covered">
              <div class="dc-card-top">
                <span class="dc-icon-badge is-dark">${renderStrengthIconSvg(s.id)}</span>
                <span class="lb-card-kicker">${esc(s.kicker)}</span>
              </div>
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
 * Full-page Share-at-Home / Spouse Summary view with 10-question Multi-Select Checklist Dropdown.
 * Preserves dropdown open state across checkbox toggles so multiple questions can be picked effortlessly.
 */
export function renderSpousePageView(
  host: HTMLElement,
  state: ProposalState,
  heroIdx: number,
  selectedObjections: ObjectionId[],
  callbacks: {
    onChangeHero: (idx: number) => void;
    onToggleObjection: (id: ObjectionId, keepDropdownOpen: boolean) => void;
    onExportPng: () => void;
    onExportPdf: () => void;
    onBackToMatrix: () => void;
    compactMode?: boolean;
    dropdownOpen?: boolean;
  },
): void {
  const visible = visibleProposal(state);
  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
  const brief = buildDecisionBrief(state, heroIdx, selectedObjections);
  const isBm = brief.lang === "bm";
  const activeIds = brief.selectedObjections.map((o) => o.id);
  const activeSet = new Set(activeIds);

  host.innerHTML = `<div class="lb-shell sp-page-shell ${callbacks.compactMode ? "is-compact" : ""}">
    <div class="sp-page-bar">
      <div>
        <div class="lb-kicker">${isBm ? "RINGKASAN UNTUK DIKONGSI DI RUMAH" : "SUMMARY TO SHARE AT HOME"}</div>
        <h2 class="lb-title">${isBm ? "Helaian Pasangan 1-Halaman" : "1-Page Summary for Your Partner"}</h2>
      </div>
      <div class="pm-head-actions">
        <button type="button" class="lb-act-btn is-amber" data-sp-export="png">${isBm ? "PNG WhatsApp" : "WhatsApp PNG"}</button>
        <button type="button" class="lb-act-btn is-amber" data-sp-export="pdf">${isBm ? "PDF 1-Halaman" : "1-Page PDF"}</button>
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
                      `<button type="button" class="pm-chip ${i === brief.heroIdx ? "is-active" : ""}" data-sp-opt="${i}">${esc(displayLabels[i] || o.label)}</button>`,
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }

      <div class="pm-ctrl-group sp-multi-group">
        <span class="pm-ctrl-lbl">${isBm ? "Soalan Disertakan (1 hingga 4):" : "Questions Included (1 to 4):"}</span>
        <div class="sp-multi-wrap">
          <details class="sp-multi-dd" ${callbacks.dropdownOpen ? "open" : ""}>
            <summary class="sp-dd-trigger">
              ${isBm ? `Pilih Soalan (${activeIds.length} dipilih)` : `Questions (${activeIds.length} selected)`} &#9662;
            </summary>
            <div class="sp-dd-panel">
              <div class="sp-dd-hint">${isBm ? "2 hingga 3 paling cepat dibaca di WhatsApp (maksimum 4)." : "2 to 3 reads fastest on WhatsApp (up to 4 max)."}</div>
              ${brief.allObjections
                .map((qa) => {
                  const checked = activeSet.has(qa.id);
                  const disabled = !checked && activeIds.length >= 4;
                  return `<label class="sp-check-item ${disabled ? "is-disabled" : ""}">
                    <input type="checkbox" data-sp-obj="${qa.id}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""} />
                    <span><strong>${esc(qa.shortLabel)}</strong><small>${esc(qa.question)}</small></span>
                  </label>`;
                })
                .join("")}
            </div>
          </details>
          <div class="sp-active-tags">
            ${brief.selectedObjections
              .map(
                (qa) =>
                  `<button type="button" class="sp-active-tag" data-sp-remove-obj="${qa.id}" title="${isBm ? "Buang soalan" : "Remove question"}">${esc(qa.shortLabel)} &times;</button>`,
              )
              .join("")}
          </div>
        </div>
      </div>
    </div>

    <div class="sp-page-card-frame">
      ${buildSpouseSheetHtml(state, brief.heroIdx, activeIds)}
    </div>
  </div>`;

  host.querySelector<HTMLButtonElement>("[data-sp-back]")?.addEventListener("click", callbacks.onBackToMatrix);
  host.querySelector<HTMLButtonElement>("[data-sp-export='png']")?.addEventListener("click", callbacks.onExportPng);
  host.querySelector<HTMLButtonElement>("[data-sp-export='pdf']")?.addEventListener("click", callbacks.onExportPdf);
  host.querySelectorAll<HTMLButtonElement>("[data-sp-opt]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onChangeHero(Number(btn.dataset.spOpt) || 0));
  });
  host.querySelectorAll<HTMLInputElement>("[data-sp-obj]").forEach((chk) => {
    chk.addEventListener("change", () =>
      callbacks.onToggleObjection(chk.dataset.spObj as ObjectionId, true),
    );
  });
  host.querySelectorAll<HTMLButtonElement>("[data-sp-remove-obj]").forEach((btn) => {
    btn.addEventListener("click", () =>
      callbacks.onToggleObjection(btn.dataset.spRemoveObj as ObjectionId, false),
    );
  });
}
