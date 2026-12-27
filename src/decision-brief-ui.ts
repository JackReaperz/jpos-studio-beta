import {
  buildDecisionBrief,
  buildOptionGapComparison,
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

export function buildSpouseSheetHtml(
  state: ProposalState,
  heroIdx?: number,
  selectedObjectionIds?: ObjectionId[],
): string {
  const brief: DecisionBriefData = buildDecisionBrief(state, heroIdx, selectedObjectionIds);
  const isBm = brief.lang === "bm";
  const gap = brief.runnerUpGap;
  const whyLine = gap
    ? gap.higherIdx === brief.heroIdx
      ? isBm
        ? `Berbanding ${gap.cheaperLabel}, tambahan RM${gap.monthlyDiffMyr.toFixed(2)}/bln (~RM${gap.dailyDiffStr}/hari) membuka: ${gap.gains
            .slice(0, 2)
            .map((g) => g.label)
            .join(" + ")}.`
        : `Compared to ${gap.cheaperLabel}, an extra RM${gap.monthlyDiffMyr.toFixed(2)}/mo (~RM${gap.dailyDiffStr}/day) unlocks: ${gap.gains
            .slice(0, 2)
            .map((g) => g.label)
            .join(" + ")}.`
      : isBm
        ? `Pilihan bajet paling selesa - jimat RM${gap.monthlyDiffMyr.toFixed(2)}/bln berbanding ${gap.higherLabel} sambil mengunci perlindungan teras.`
        : `Most comfortable starting tier - saves RM${gap.monthlyDiffMyr.toFixed(2)}/mo vs ${gap.higherLabel} while locking core protection.`
    : isBm
      ? `Direka khas untuk ${brief.clientName} supaya perlindungan utama terkunci pada komitmen harian yang selesa.`
      : `Structured for ${brief.clientName} to lock core family protection at a comfortable daily commitment.`;

  return `<article class="spouse-sheet" lang="${isBm ? "ms" : "en"}">
    <!-- BLOCK 1: HEADER -->
    <header class="sp-header">
      <div class="sp-head-left">
        <div class="sp-kicker">ICON LEGACY · ${isBm ? "RINGKASAN KEPUTUSAN 1-HALAMAN" : "1-PAGE FAMILY DECISION SHEET"}</div>
        <h2 class="sp-title">${esc(brief.clientName)}${brief.clientAge ? ` (${isBm ? "Umur" : "Age"} ${esc(brief.clientAge)})` : ""} · ${esc(brief.planName)}</h2>
        <div class="sp-badges">
          <span class="sp-badge-opt">${esc(brief.heroLabel)}</span>
          ${brief.conceptBadges.map((b) => `<span class="sp-badge-concept">${esc(b)}</span>`).join("")}
        </div>
      </div>
      <div class="sp-head-price">
        <span class="sp-price-kicker">${isBm ? "ANGGARAN HARIAN" : "DAILY ESTIMATE"}</span>
        <strong class="sp-price-daily">RM ${esc(brief.dailyMyr)}<span>/${isBm ? "hari" : "day"}</span></strong>
        <span class="sp-price-mo">${esc(fmtRm(brief.monthlyMyr))}/${isBm ? "bln" : "mo"}</span>
      </div>
    </header>

    <!-- BLOCK 2: 3 REAL-LIFE OUTCOMES -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "1. APA YANG PELAN INI BUAT DALAM 3 SITUASI SEBENAR" : "1. WHAT THIS PLAN DOES IN 3 REAL-LIFE SITUATIONS"}</div>
      <div class="sp-outcomes-grid">
        ${brief.outcomes
          .map(
            (o) => `<div class="sp-outcome-card ${o.isCovered ? "is-covered" : "is-muted"}">
              <span class="sp-o-kicker">${esc(o.kicker)}</span>
              <h3 class="sp-o-title">${esc(o.title)}</h3>
              <strong class="sp-o-val">${esc(o.headline)}</strong>
              <p class="sp-o-detail">${esc(o.detail)}</p>
            </div>`,
          )
          .join("")}
      </div>
    </section>

    <!-- BLOCK 3: WHY THIS OPTION -->
    <section class="sp-why-strip">
      <strong>${isBm ? "Kenapa Pilihan Ini:" : "Why This Option:"}</strong>
      <span>${esc(whyLine)}</span>
    </section>

    <!-- BLOCK 4: 3-STEP PRIORITY FLOWCHART -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "2. SEMAKAN KEUTAMAAN 3 LANGKAH (BAJET & KEPERLUAN)" : "2. 3-STEP PRIORITY CHECK (BUDGET & NEED)"}</div>
      <div class="sp-flow-grid">
        ${brief.flowchartSteps
          .map(
            (s) => `<div class="sp-flow-step">
              <div class="sp-flow-head">
                <span class="sp-flow-num">${s.stepNum}</span>
                <span class="sp-flow-tag">${esc(s.tag)}</span>
              </div>
              <p class="sp-flow-q">${esc(s.question)}</p>
              <div class="sp-flow-branches">
                <span class="sp-b-no"><strong>${isBm ? "Jika Tidak:" : "If No:"}</strong> ${esc(s.ifNo)}</span>
              </div>
            </div>`,
          )
          .join("")}
      </div>
    </section>

    <!-- BLOCK 5: 3 QUESTIONS YOUR SPOUSE MIGHT ASK + COMPLIANCE FOOTER -->
    <section class="sp-section">
      <div class="sp-sec-label">${isBm ? "3. TIGA SOALAN YANG PASANGAN ANDA MUNGKIN TANYA" : "3. THREE QUESTIONS YOUR SPOUSE MIGHT ASK"}</div>
      <div class="sp-qa-grid">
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

    <footer class="sp-footer">
      <div class="sp-foot-advisor">
        <strong>${esc(brief.advisorName)}</strong>${brief.agencyPhone ? ` · ${esc(brief.agencyPhone)}` : ""}
      </div>
      <p class="sp-foot-disc">${esc(brief.disclaimer)}</p>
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
  onOpenDiff: () => void;
  onOpenSpouse: () => void;
  onBackToMatrix: () => void;
}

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

  host.innerHTML = `<div class="lb-shell">
    <div class="lb-top-bar">
      <div>
        <div class="lb-kicker">${isBm ? "RINGKASAN SITUASI SEBENAR" : "PLAIN-ENGLISH LIFE BRIEF"} · ${esc(brief.planName)}</div>
        <h2 class="lb-title">${isBm ? `Apa Yang Pelan Ini Lindungi Untuk ${esc(brief.clientName)}` : `What This Plan Protects for ${esc(brief.clientName)}`}</h2>
      </div>
      <div class="lb-price-badge">
        <strong>RM ${esc(brief.dailyMyr)}<span>/${isBm ? "hari" : "day"}</span></strong>
        <small>${esc(fmtRm(brief.monthlyMyr))}/${isBm ? "bln" : "mo"}</small>
      </div>
    </div>

    ${
      hasMultiple
        ? `<div class="lb-opt-pills" role="group" aria-label="Select Option">
            ${visible.options
              .map(
                (o, i) =>
                  `<button type="button" class="lb-opt-pill ${i === brief.heroIdx ? "is-active" : ""}" data-lb-opt="${i}">
                    ${esc(o.label)}${o.recommended ? " ★" : ""} · ${esc(fmtRm(o.monthly_myr))}/${isBm ? "bln" : "mo"}
                  </button>`,
              )
              .join("")}
          </div>`
        : ""
    }

    <div class="lb-outcomes-grid">
      ${brief.outcomes
        .map(
          (o) => `<article class="lb-card ${o.isCovered ? "is-covered" : "is-muted"}">
            <span class="lb-card-kicker">${esc(o.kicker)}</span>
            <h3 class="lb-card-title">${esc(o.title)}</h3>
            <div class="lb-card-val">${esc(o.headline)}</div>
            <p class="lb-card-detail">${esc(o.detail)}</p>
          </article>`,
        )
        .join("")}
    </div>

    <section class="lb-flow-panel">
      <div class="lb-flow-head">
        <div>
          <div class="lb-kicker">${esc(brief.flowchartTitle)}</div>
          <p class="lb-flow-sub">${esc(brief.flowchartSubtitle)}</p>
        </div>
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
              <div class="lb-step-paths">
                <div class="lb-path-no"><strong>${isBm ? "Tidak ->" : "No ->"}</strong> ${esc(s.ifNo)}</div>
                <div class="lb-path-yes"><strong>${isBm ? "Ya ->" : "Yes ->"}</strong> ${esc(s.ifYes)}</div>
              </div>
            </div>`,
          )
          .join("")}
      </div>
    </section>

    <div class="lb-actions">
      ${
        hasMultiple
          ? `<button type="button" class="ph-btn ph-diff" data-lb-action="diff">${isBm ? "Apa Bezanya?" : "What's Different?"}</button>`
          : ""
      }
      <button type="button" class="ph-btn ph-spouse" data-lb-action="spouse">${isBm ? "Helaian Pasangan (1-Halaman)" : "1-Page Spouse Sheet"}</button>
      <button type="button" class="ph-btn" data-lb-action="matrix">${isBm ? "Kembali ke Matriks Penuh" : "Back to Full Matrix"}</button>
    </div>
  </div>`;

  host.querySelectorAll<HTMLButtonElement>("[data-lb-opt]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onSelectHero(Number(btn.dataset.lbOpt) || 0));
  });
  host.querySelector<HTMLButtonElement>("[data-lb-action='diff']")?.addEventListener("click", callbacks.onOpenDiff);
  host.querySelector<HTMLButtonElement>("[data-lb-action='spouse']")?.addEventListener("click", callbacks.onOpenSpouse);
  host.querySelector<HTMLButtonElement>("[data-lb-action='matrix']")?.addEventListener("click", callbacks.onBackToMatrix);
}

export function renderWhatsDifferentModal(
  backdrop: HTMLElement,
  state: ProposalState,
  leftIdx: number,
  rightIdx: number,
  onChangePair: (l: number, r: number) => void,
  onClose: () => void,
): void {
  const visible = visibleProposal(state);
  const isBm = state.doc_lang === "bm";
  const gap = buildOptionGapComparison(state, leftIdx, rightIdx);
  if (!gap) {
    backdrop.classList.add("hidden");
    return;
  }

  backdrop.classList.remove("hidden");
  backdrop.innerHTML = `<div class="pm-card pm-diff-card">
    <div class="pm-head">
      <div>
        <div class="lb-kicker">${isBm ? "PERBANDINGAN JURANG SEBENAR" : "PLAIN-ENGLISH GAP COMPARISON"}</div>
        <h3 class="pm-title">${isBm ? "Apa Sebenarnya Yang Berbeza?" : "What's Actually Different?"}</h3>
      </div>
      <button type="button" class="ph-btn" data-pm-close="1">${isBm ? "Tutup" : "Close"}</button>
    </div>

    <div class="pm-pair-bar">
      <select class="pm-select" id="pm-diff-left" aria-label="First option">
        ${visible.options.map((o, i) => `<option value="${i}" ${i === gap.leftIdx ? "selected" : ""}>${esc(o.label)} (${esc(fmtRm(o.monthly_myr))}/mo)</option>`).join("")}
      </select>
      <span class="pm-vs">VS</span>
      <select class="pm-select" id="pm-diff-right" aria-label="Second option">
        ${visible.options.map((o, i) => `<option value="${i}" ${i === gap.rightIdx ? "selected" : ""}>${esc(o.label)} (${esc(fmtRm(o.monthly_myr))}/mo)</option>`).join("")}
      </select>
    </div>

    <div class="pm-delta-banner">
      <div>
        <span class="pm-delta-lbl">${isBm ? `Beza Harga (${gap.higherLabel} vs ${gap.cheaperLabel})` : `Price Difference (${gap.higherLabel} vs ${gap.cheaperLabel})`}</span>
        <strong class="pm-delta-val">+${esc(fmtRm(gap.monthlyDiffMyr))}/${isBm ? "bln" : "mo"}</strong>
      </div>
      <div class="pm-delta-daily">+RM ${esc(gap.dailyDiffStr)}/${isBm ? "hari" : "day"}</div>
    </div>

    <div class="pm-gap-grid">
      <section class="pm-gap-box pm-gap-gain">
        <div class="pm-gap-kicker">${isBm ? `APA YANG ANDA DAPAT (${gap.higherLabel})` : `WHAT YOU GAIN (${gap.higherLabel})`}</div>
        ${
          gap.gains.length
            ? `<ul>${gap.gains.map((g) => `<li><strong>${esc(g.label)}:</strong> ${esc(g.summary)}</li>`).join("")}</ul>`
            : `<p>${isBm ? "Tiada perbezaan manfaat dikesan dalam matriks." : "No benefit differences detected in the matrix."}</p>`
        }
      </section>
      <section class="pm-gap-box pm-gap-giveup">
        <div class="pm-gap-kicker">${isBm ? `APA YANG ANDA LEPASKAN (${gap.cheaperLabel})` : `WHAT YOU GIVE UP (${gap.cheaperLabel})`}</div>
        ${
          gap.giveUps.length
            ? `<ul>${gap.giveUps.map((u) => `<li>${esc(u)}</li>`).join("")}</ul>`
            : `<p>${isBm ? "Kedua-dua pilihan berkongsi struktur manfaat asas yang sama." : "Both options share the same core benefit rows."}</p>`
        }
      </section>
    </div>

    <div class="pm-foot-note">
      ${
        isBm
          ? `${gap.sameCount} baris manfaat yang sama disembunyikan supaya anda fokus pada perbezaan sebenar.`
          : `${gap.sameCount} identical rows hidden so you can focus only on what changes.`
      }
    </div>
  </div>`;

  backdrop.querySelector<HTMLButtonElement>("[data-pm-close]")?.addEventListener("click", onClose);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) onClose();
  });
  const selL = backdrop.querySelector<HTMLSelectElement>("#pm-diff-left");
  const selR = backdrop.querySelector<HTMLSelectElement>("#pm-diff-right");
  selL?.addEventListener("change", () => onChangePair(Number(selL.value), Number(selR?.value ?? gap.rightIdx)));
  selR?.addEventListener("change", () => onChangePair(Number(selL?.value ?? gap.leftIdx), Number(selR.value)));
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
        <h3 class="pm-title">${isBm ? "Helaian Keputusan 1-Halaman" : "1-Page Spouse Decision Sheet"}</h3>
      </div>
      <div class="pm-head-actions">
        <button type="button" class="ph-btn ph-spouse" data-sp-export="png">${isBm ? "Muat Turun PNG WhatsApp" : "Download WhatsApp PNG"}</button>
        <button type="button" class="ph-btn ph-diff" data-sp-export="pdf">${isBm ? "Cetak / PDF 1-Halaman" : "Print / 1-Page PDF"}</button>
        <button type="button" class="ph-btn" data-pm-close="1">${isBm ? "Tutup" : "Close"}</button>
      </div>
    </div>

    <div class="pm-spouse-controls">
      ${
        visible.options.length > 1
          ? `<div class="pm-ctrl-group">
              <span class="pm-ctrl-lbl">${isBm ? "Opsyen Pilihan:" : "Featured Option:"}</span>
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
        <span class="pm-ctrl-lbl">${isBm ? "Pilih 3 Soalan Pasangan (Ketik untuk tukar):" : "Pick 3 Spouse Questions (Tap to swap):"}</span>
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
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) callbacks.onClose();
  });
  backdrop.querySelector<HTMLButtonElement>("[data-sp-export='png']")?.addEventListener("click", callbacks.onExportPng);
  backdrop.querySelector<HTMLButtonElement>("[data-sp-export='pdf']")?.addEventListener("click", callbacks.onExportPdf);
  backdrop.querySelectorAll<HTMLButtonElement>("[data-sp-opt]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onChangeHero(Number(btn.dataset.spOpt) || 0));
  });
  backdrop.querySelectorAll<HTMLButtonElement>("[data-sp-obj]").forEach((btn) => {
    btn.addEventListener("click", () => callbacks.onToggleObjection(btn.dataset.spObj as ObjectionId));
  });
}
