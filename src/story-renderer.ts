import { buildSummarySheetHtml, preparePrintRoot, visibleProposal } from "./proposal-renderer";
import { renderStorySketch } from "./story-art";
import { buildStoryDeck, type StoryAct, type StoryDeck } from "./story-engine";
import { download } from "./download";
import type { ProposalState, StoryArchetypeId, StoryPathView } from "./types";

function esc(v: unknown): string {
  return String(v === null || v === undefined ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildStoryActHtml(deck: StoryDeck, act: StoryAct, pathView: StoryPathView): string {
  const isBm = deck.lang === "bm";
  const hasCompare = Boolean(act.withoutPlan && act.withPlan);
  const showWithout = pathView === "both" || pathView === "without";
  const showWith = pathView === "both" || pathView === "with";

  const statsHtml = act.stats
    .map(
      (s) => `<div class="story-stat story-stat-${s.tone || "neutral"}">
        <span class="story-stat-lbl">${esc(s.label)}</span>
        <strong class="story-stat-val">${esc(s.value)}</strong>
      </div>`,
    )
    .join("");

  const compareHtml = hasCompare
    ? `<div class="story-compare-wrap">
        <div class="story-path-bar" role="group" aria-label="${isBm ? "Paparan Perbandingan" : "Comparison View"}">
          <button type="button" class="story-path-btn ${pathView === "without" ? "active" : ""}" data-story-path="without">${isBm ? "Tanpa Pelan" : "Without Plan"}</button>
          <button type="button" class="story-path-btn ${pathView === "both" ? "active" : ""}" data-story-path="both">${isBm ? "Banding Kedua-dua" : "Compare Both"}</button>
          <button type="button" class="story-path-btn ${pathView === "with" ? "active" : ""}" data-story-path="with">${isBm ? "Dengan Pelan Anda" : "With Your Plan"}</button>
        </div>
        <div class="story-compare-grid ${pathView === "both" ? "is-split" : "is-single"}">
          ${
            showWithout && act.withoutPlan
              ? `<section class="story-side story-side-without">
                  <div class="story-side-head">
                    <span class="story-badge story-badge-warn">${esc(act.withoutPlan.badge)}</span>
                    <h4>${esc(act.withoutPlan.heading)}</h4>
                  </div>
                  <div class="story-side-headline">${esc(act.withoutPlan.headline)}</div>
                  <ul>${act.withoutPlan.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
                </section>`
              : ""
          }
          ${
            showWith && act.withPlan
              ? `<section class="story-side story-side-with">
                  <div class="story-side-head">
                    <span class="story-badge story-badge-good">${esc(act.withPlan.badge)}</span>
                    <h4>${esc(act.withPlan.heading)}</h4>
                  </div>
                  <div class="story-side-headline">${esc(act.withPlan.headline)}</div>
                  <ul>${act.withPlan.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
                </section>`
              : ""
          }
        </div>
      </div>`
    : "";

  const proofCtaHtml = act.showMatrixProof
    ? `<div class="story-proof-cta">
        <button type="button" class="btn btn-primary" data-story-action="reveal-matrix">${isBm ? "Buka Matriks Perbandingan Penuh" : "Reveal Quotation Matrix Proof"}</button>
        <button type="button" class="btn btn-amber" data-story-action="export-story-pdf">${isBm ? "Eksport PDF Pek Pasangan" : "Export Spouse Story PDF"}</button>
        <button type="button" class="btn" data-story-action="export-story-png">${isBm ? "Kad Cerita WhatsApp (PNG)" : "WhatsApp Story Card (PNG)"}</button>
      </div>`
    : "";

  return `<article class="story-act-card" data-act="${act.actNumber}">
    <div class="story-act-top">
      <div class="story-act-copy">
        <div class="story-kicker">${esc(act.kicker)}</div>
        <h3 class="story-title">${esc(act.title)}</h3>
        <p class="story-subtitle">${esc(act.subtitle)}</p>
        <p class="story-narrative">${esc(act.narrative)}</p>
        <div class="story-stats-row">${statsHtml}</div>
      </div>
      <div class="story-act-art">
        ${renderStorySketch(act.artKey)}
      </div>
    </div>
    ${compareHtml}
    <div class="story-reflection">
      <span class="story-reflection-tag">${isBm ? "SOALAN RENUNGAN" : "PAUSE & REFLECT"}</span>
      <p>${esc(act.reflectionPrompt)}</p>
    </div>
    ${proofCtaHtml}
  </article>`;
}

export function buildStoryPrintHtml(state: ProposalState): string {
  const deck = buildStoryDeck(state);
  const isBm = deck.lang === "bm";
  const pages = deck.acts
    .map(
      (act) => `<section class="story-print-page">
        <header class="story-print-header">
          <div>
            <span class="story-print-kicker">JPOS STORY PRESENTATION · ${esc(deck.archetypeLabel)}</span>
            <div class="story-print-client">${esc(deck.clientName)}${deck.clientAge ? ` (${isBm ? "Umur" : "Age"} ${deck.clientAge})` : ""} · ${esc(deck.planName)} (${esc(deck.activeOptionLabel)})</div>
          </div>
          <span class="story-print-step">${act.actNumber} / 5</span>
        </header>
        ${buildStoryActHtml(deck, act, "both")}
        <footer class="story-print-footer">
          <span>${esc(deck.advisorName)}${deck.agencyPhone ? ` · ${esc(deck.agencyPhone)}` : ""}</span>
          <span>${esc(deck.disclaimer)}</span>
        </footer>
      </section>`,
    )
    .join("");

  const matrixProofPage = `<section class="story-print-matrix-page">
    ${buildSummarySheetHtml(state)}
  </section>`;

  return `<div class="story-print-bundle">${pages}${matrixProofPage}</div>`;
}

export function buildWhatsAppStoryCardHtml(state: ProposalState): string {
  const deck = buildStoryDeck(state);
  const isBm = deck.lang === "bm";
  const act3 = deck.acts[2];
  const act4 = deck.acts[3];
  return `<article class="story-wa-card" lang="${isBm ? "ms" : "en"}">
    <header class="story-wa-head">
      <div class="story-wa-kicker">ICON LEGACY · ${esc(deck.archetypeLabel.toUpperCase())}</div>
      <h2>${esc(deck.clientName)} · ${esc(deck.planName)}</h2>
      <p>${isBm ? `Melindungi ${esc(deck.protectingLabel)} dengan komitmen ${esc(deck.activeOptionLabel)}` : `Protecting ${esc(deck.protectingLabel)} with ${esc(deck.activeOptionLabel)}`}</p>
    </header>
    <div class="story-wa-art">${renderStorySketch(act3.artKey)}</div>
    <div class="story-wa-contrast">
      <div class="story-wa-box story-wa-without">
        <span class="story-badge story-badge-warn">${esc(act3.withoutPlan?.badge || "")}</span>
        <strong>${esc(act3.withoutPlan?.headline || "")}</strong>
        <ul>${(act3.withoutPlan?.points || []).slice(0, 2).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      </div>
      <div class="story-wa-box story-wa-with">
        <span class="story-badge story-badge-good">${esc(act3.withPlan?.badge || "")}</span>
        <strong>${esc(act3.withPlan?.headline || "")}</strong>
        <ul>${(act3.withPlan?.points || []).slice(0, 2).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      </div>
    </div>
    <div class="story-wa-cost">
      <div>
        <span>${isBm ? "Anggaran Harian" : "Daily Estimate"}</span>
        <strong>RM ${esc(deck.dailyMyr)}/day</strong>
      </div>
      <div>
        <span>${isBm ? "Bulanan" : "Monthly"}</span>
        <strong>${esc(act4.stats[1]?.value || "")}</strong>
      </div>
      <div>
        <span>${esc(act4.stats[2]?.label || "")}</span>
        <strong>${esc(act4.stats[2]?.value || "")}</strong>
      </div>
    </div>
    <footer class="story-wa-foot">
      <strong>${esc(deck.advisorName)}${deck.agencyPhone ? ` · ${esc(deck.agencyPhone)}` : ""}</strong>
      <p>${esc(deck.disclaimer)}</p>
    </footer>
  </article>`;
}

export function exportStoryPdf(state: ProposalState): void {
  const printRoot = document.getElementById("print-root");
  if (!printRoot) return;
  const previousHtml = printRoot.innerHTML;
  printRoot.innerHTML = buildStoryPrintHtml(state);
  document.body.classList.add("printing-story-pack");
  const restore = () => {
    document.body.classList.remove("printing-story-pack");
    printRoot.innerHTML = previousHtml || "";
    preparePrintRoot(state);
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  window.print();
  // Fallback restore in case afterprint does not fire in some headless/mobile browsers
  window.setTimeout(() => {
    if (document.body.classList.contains("printing-story-pack")) restore();
  }, 1500);
}

export async function exportStoryWhatsAppCard(state: ProposalState): Promise<void> {
  const { snapdom } = await import("@zumer/snapdom");
  const width = 1080;
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;`;
  host.innerHTML = buildWhatsAppStoryCardHtml(state);
  document.body.append(host);
  try {
    const card = host.querySelector<HTMLElement>(".story-wa-card")!;
    await document.fonts.ready;
    const image = await snapdom(card, { width, dpr: 1, embedFonts: true });
    const blob = await image.toBlob({ type: "png" });
    download(blob, { ...state, plan_name: `${state.plan_name || "JPOS"}-Story-Card` }, "png");
  } finally {
    host.remove();
  }
}

export interface StoryWorkspaceCallbacks {
  onStoryChange: () => void;
  onOpenStoryPresent: () => void;
  onRevealMatrix: () => void;
  onExportStoryPdf: () => void;
  onExportStoryPng: () => void;
}

const ARCHETYPE_OPTIONS: Array<{ id: StoryArchetypeId; labelEn: string; labelBm: string }> = [
  { id: "auto", labelEn: "Auto Match", labelBm: "Auto Padan" },
  { id: "breadwinner", labelEn: "Breadwinner / Hibah", labelBm: "Pelindung / Hibah" },
  { id: "medical", labelEn: "Medical Reality", labelBm: "Realiti Hospital" },
  { id: "ci_freeze", labelEn: "CI Income Freeze", labelBm: "Pendapatan CI" },
  { id: "legacy", labelEn: "Legacy / Majestik", labelBm: "Warisan / Majestik" },
];

export function renderStoryWorkspace(
  host: HTMLElement,
  state: ProposalState,
  activeActIdx: number,
  setActiveActIdx: (idx: number) => void,
  callbacks: StoryWorkspaceCallbacks,
): void {
  const deck = buildStoryDeck(state);
  const isBm = deck.lang === "bm";
  const clampedIdx = Math.max(0, Math.min(4, activeActIdx));
  const act = deck.acts[clampedIdx];
  const visible = visibleProposal(state);
  const story = state.story || {};
  const currentArch: StoryArchetypeId = story.archetype ?? "auto";

  host.innerHTML = `<div class="story-workspace">
    <div class="story-controls-bar">
      <div class="story-arch-pills" role="group" aria-label="Story Archetype">
        ${ARCHETYPE_OPTIONS.map(
          (a) =>
            `<button type="button" class="story-pill ${currentArch === a.id ? "active" : ""}" data-story-arch="${a.id}">${isBm ? a.labelBm : a.labelEn}</button>`,
        ).join("")}
      </div>
      <div class="story-actions-row">
        <button type="button" class="btn btn-present btn-sm" data-story-action="open-present">${isBm ? "Bentang Cerita (Skrin Penuh)" : "Present Story"}</button>
        <button type="button" class="btn btn-amber btn-sm" data-story-action="export-story-pdf">${isBm ? "PDF Pek Pasangan" : "Spouse Story PDF"}</button>
        <button type="button" class="btn btn-primary btn-sm" data-story-action="export-story-png">${isBm ? "Kad WhatsApp PNG" : "WhatsApp Card PNG"}</button>
      </div>
    </div>

    <div class="story-inputs-strip">
      <div class="story-input-field">
        <label for="f-story-commitments">${isBm ? "Komitmen Bulanan Keluarga (RM)" : "Monthly Family Commitments (RM)"}</label>
        <input type="number" id="f-story-commitments" min="500" step="250" placeholder="4500" value="${esc(story.monthly_commitments_myr ?? "")}" />
      </div>
      <div class="story-input-field">
        <label for="f-story-protecting">${isBm ? "Siapa Yang Anda Lindungi?" : "Who Are You Protecting?"}</label>
        <input type="text" id="f-story-protecting" placeholder="${isBm ? "cth. Isteri & 2 anak" : "e.g. Wife & 2 kids"}" value="${esc(story.protecting_label ?? "")}" />
      </div>
      ${
        visible.options.length > 1
          ? `<div class="story-input-field">
              <label for="f-story-option">${isBm ? "Pilihan Fokus Cerita" : "Story Spotlight Option"}</label>
              <select id="f-story-option">
                ${visible.options
                  .map(
                    (o, i) =>
                      `<option value="${i}" ${i === deck.activeOptionIndex ? "selected" : ""}>${esc(o.label)}${o.recommended ? " ★" : ""}</option>`,
                  )
                  .join("")}
              </select>
            </div>`
          : ""
      }
    </div>

    <div class="story-nav-strip">
      <button type="button" class="btn btn-sm" data-story-nav="prev" ${clampedIdx === 0 ? "disabled" : ""}>&#8592; ${isBm ? "Sebelum" : "Back"}</button>
      <div class="story-dots" role="tablist">
        ${deck.acts
          .map(
            (a, i) =>
              `<button type="button" class="story-dot ${i === clampedIdx ? "active" : ""}" data-story-goto="${i}" role="tab" aria-selected="${i === clampedIdx}">${isBm ? `Babak ${a.actNumber}` : `Act ${a.actNumber}`}</button>`,
          )
          .join("")}
      </div>
      <button type="button" class="btn btn-sm btn-primary" data-story-nav="next" ${clampedIdx === 4 ? "disabled" : ""}>${isBm ? "Seterusnya" : "Next"} &#8594;</button>
    </div>

    <div class="story-stage-card">
      ${buildStoryActHtml(deck, act, deck.pathView)}
    </div>

    <p class="story-disclaimer-line">${esc(deck.disclaimer)}</p>
  </div>`;

  // Bind controls cleanly
  host.querySelectorAll<HTMLButtonElement>("[data-story-arch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.story = { ...(state.story || {}), archetype: btn.dataset.storyArch as StoryArchetypeId };
      callbacks.onStoryChange();
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-story-path]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.story = { ...(state.story || {}), path_view: btn.dataset.storyPath as StoryPathView };
      callbacks.onStoryChange();
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-story-goto]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setActiveActIdx(Number(btn.dataset.storyGoto) || 0);
      callbacks.onStoryChange();
    });
  });

  host.querySelector<HTMLButtonElement>("[data-story-nav='prev']")?.addEventListener("click", () => {
    if (clampedIdx > 0) {
      setActiveActIdx(clampedIdx - 1);
      callbacks.onStoryChange();
    }
  });
  host.querySelector<HTMLButtonElement>("[data-story-nav='next']")?.addEventListener("click", () => {
    if (clampedIdx < 4) {
      setActiveActIdx(clampedIdx + 1);
      callbacks.onStoryChange();
    }
  });

  const commitInput = host.querySelector<HTMLInputElement>("#f-story-commitments");
  commitInput?.addEventListener("change", () => {
    const val = commitInput.value.trim();
    state.story = { ...(state.story || {}), monthly_commitments_myr: val === "" ? "" : Number(val) };
    callbacks.onStoryChange();
  });

  const protectInput = host.querySelector<HTMLInputElement>("#f-story-protecting");
  protectInput?.addEventListener("change", () => {
    state.story = { ...(state.story || {}), protecting_label: protectInput.value.trim() };
    callbacks.onStoryChange();
  });

  const optSelect = host.querySelector<HTMLSelectElement>("#f-story-option");
  optSelect?.addEventListener("change", () => {
    state.story = { ...(state.story || {}), active_option_index: Number(optSelect.value) || 0 };
    callbacks.onStoryChange();
  });

  host.querySelectorAll<HTMLButtonElement>("[data-story-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.storyAction;
      if (action === "open-present") callbacks.onOpenStoryPresent();
      else if (action === "reveal-matrix") callbacks.onRevealMatrix();
      else if (action === "export-story-pdf") callbacks.onExportStoryPdf();
      else if (action === "export-story-png") callbacks.onExportStoryPng();
    });
  });
}
