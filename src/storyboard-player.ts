import { esc } from "./html-utils";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import { renderStorySketch } from "./story-art";
import {
  buildEmotionalStory,
  computeBillImpact,
  detectBillIcon,
  getBillPresets,
  renderBillIconSvg,
  type BillLineItem,
  type EmotionalStoryData,
  type StoryPriorityId,
} from "./storyboard-model";
import type { ProposalState } from "./types";

function renderBillFrameHtml(
  data: EmotionalStoryData,
  state: ProposalState,
  billItems: BillLineItem[],
  activePresetId: string,
  dirClass: string,
): string {
  const isBm = data.lang === "bm";
  const visible = visibleProposal(state);
  const heroOpt = visible.options[data.heroIndex] || visible.options[0];
  const presets = getBillPresets(data.activePriority, data.lang);
  const activePreset = presets.find((p) => p.id === activePresetId);
  const impact = computeBillImpact(data.activePriority, billItems, heroOpt, visible, data.heroIndex);

  const billHeading =
    data.activePriority === "hospital_savings"
      ? isBm
        ? "Contoh Bil Hospital Swasta"
        : "Sample Private Hospital Bill"
      : data.activePriority === "income_recovery"
        ? isBm
          ? "Kos Penjagaan & Pemulihan di Rumah"
          : "Post-Diagnosis Lifestyle & Care Bill"
        : data.activePriority === "debt_shield"
          ? isBm
            ? "Senarai Hutang Keluarga"
            : "Household Debt Ledger"
          : data.activePriority === "wealth_legacy"
            ? isBm
              ? "Matlamat Harta & Warisan"
              : "Family Wealth & Legacy Goals"
            : isBm
              ? "Bil Bulanan Rumah Tangga (5 Thn)"
              : "Monthly Household Bills (5 Yr)";

  const totalLabel =
    impact.mode === "runway"
      ? isBm
        ? "Jumlah Sebulan"
        : "Monthly Total"
      : impact.mode === "debt"
        ? isBm
          ? "Jumlah Hutang"
          : "Total Debt"
        : impact.mode === "wealth"
          ? isBm
            ? "Sasaran Harta"
            : "Goal Target"
          : isBm
            ? "Jumlah Bil"
            : "Total Bill";

  const exposureLabel =
    impact.mode === "runway"
      ? isBm
        ? `${fmtRm(impact.exposureTargetMyr)} (${impact.windowMonths} bln)`
        : `${fmtRm(impact.exposureTargetMyr)} (${impact.windowMonths} mo)`
      : fmtRm(impact.exposureTargetMyr);

  const runwayLine =
    impact.mode === "runway" && impact.monthlyOrInvoiceTotal > 0
      ? isBm
        ? `Tahan ${impact.monthsCovered} bulan (${(impact.monthsCovered / 12).toFixed(1)} tahun)`
        : `Covers ${impact.monthsCovered} months (${(impact.monthsCovered / 12).toFixed(1)} yrs)`
      : impact.mode === "debt"
        ? impact.surplusMyr > 0
          ? isBm
            ? `100% + Baki ${fmtRm(impact.surplusMyr)}`
            : `100% + ${fmtRm(impact.surplusMyr)} surplus`
          : isBm
            ? `${impact.pct}% hutang diselesaikan`
            : `${impact.pct}% of debts cleared`
        : impact.mode === "wealth"
          ? isBm
            ? `${impact.pct}% terkunci Hari 1`
            : `${impact.pct}% locked on Day 1`
          : isBm
            ? `${impact.pct}% daripada jumlah bil ini`
            : `${impact.pct}% of this bill covered`;

  return `<div class="sb-scene sb-story-card sb-bill-scene sb-scene-pause ${dirClass}" data-step="2">
    <div class="sb-kicker">${esc(data.contrastKicker)}</div>
    <p class="sb-pause-weight">${esc(data.beats.pauseWeight)}</p>
    <div class="sb-bill-layout">
      <!-- LEFT: Interactive Mock-Up Bill Receipt -->
      <section class="sb-bill-receipt" aria-label="${esc(billHeading)}">
        <div class="sb-bill-head">
          <strong>${esc(billHeading)}</strong>
          <div class="sb-preset-chips">
            ${presets
              .map(
                (p) =>
                  `<button type="button" class="sb-preset-chip ${activePresetId === p.id ? "is-active" : ""}" data-sb-preset="${p.id}">${esc(p.label)}</button>`,
              )
              .join("")}
          </div>
        </div>

        <ul class="sb-bill-list">
          ${billItems
            .map(
              (item) => `<li class="sb-bill-row" data-bill-id="${esc(item.id)}">
                <span class="sb-bill-icon-wrap">${renderBillIconSvg(detectBillIcon(item.label))}</span>
                <span class="sb-bill-lbl">${esc(item.label)}</span>
                <strong class="sb-bill-amt">${fmtRm(item.amountMyr)}</strong>
                <button type="button" class="sb-bill-del" data-sb-del="${esc(item.id)}" aria-label="Remove ${esc(item.label)}">&times;</button>
              </li>`,
            )
            .join("")}
        </ul>

        <div class="sb-bill-total-row">
          <span>${esc(totalLabel)}</span>
          <strong>${fmtRm(impact.monthlyOrInvoiceTotal)}</strong>
        </div>

        <div class="sb-bill-add">
          <span id="sb-custom-icon-preview" class="sb-bill-icon-wrap">${renderBillIconSvg("receipt")}</span>
          <input type="text" id="sb-custom-label" placeholder="${isBm ? "Tambah bil (cth. Taska, Kereta)" : "Add bill (e.g. Daycare, Car, MRI)"}" />
          <input type="number" id="sb-custom-amt" min="0" step="50" placeholder="RM" />
          <button type="button" id="sb-custom-add-btn" class="sb-add-btn">+</button>
        </div>
        ${
          activePreset?.sourceNote
            ? `<p class="sb-source-note" style="margin:8px 2px 0;font-size:11px;line-height:1.45;color:#64748b;">${esc(activePreset.sourceNote)}</p>`
            : ""
        }
      </section>

      <!-- RIGHT: Side-by-Side Calculation Cards -->
      <section class="sb-calc-stack">
        <div class="sb-calc-target">
          <span>${isBm ? "Anggaran Keperluan" : "Estimated Need"}</span>
          <strong>${esc(exposureLabel)}</strong>
        </div>

        <div class="sb-contrast-box sb-contrast-without">
          <span class="sb-c-badge sb-c-warn">${esc(data.withoutBadge)}</span>
          <div class="sb-calc-nums">
            <strong>${isBm ? "RM0 dilindungi" : "RM0 covered"}</strong>
            <span class="sb-shortfall-red">${isBm ? "Jurang" : "Shortfall"}: ${fmtRm(impact.exposureTargetMyr)}</span>
          </div>
          <p>${esc(impact.withoutShortfallLabel)}</p>
        </div>

        <div class="sb-contrast-box sb-contrast-with">
          <span class="sb-c-badge sb-c-good">${esc(data.withBadge)}</span>
          <div class="sb-calc-nums">
            <strong>${fmtRm(impact.coveredMyr)} ${isBm ? "dilindungi" : "covered"}</strong>
            <span class="sb-runway-tag">${esc(runwayLine)}</span>
          </div>
          <div class="sb-calc-bar"><span style="width:${impact.pct}%"></span></div>
          <p>${esc(impact.withShortfallLabel)} · <span class="sb-src-note">${esc(impact.coverSourceLabel)}</span></p>
          ${
            impact.mode === "wealth" && impact.projectedCashValueText
              ? `<p class="sb-cv-note">${esc(impact.projectedCashValueLabel)}: <strong>${esc(impact.projectedCashValueText)}</strong></p>`
              : ""
          }
          ${impact.fallbackNote ? `<p class="sb-fallback-note">${esc(impact.fallbackNote)}</p>` : ""}
        </div>

        ${impact.compareHint ? `<div class="sb-compare-hint">${esc(impact.compareHint)}</div>` : ""}
      </section>
    </div>
  </div>`;
}

// Step 0 = Priority Picker
// Steps 1..4 = Story Frames (Step 2 = Interactive Mock-Up Bill & Side-by-Side Math)
export function renderEmotionalStepHtml(
  data: EmotionalStoryData,
  stepIdx: number,
  dir: "next" | "prev" = "next",
  billOpts?: { state: ProposalState; items: BillLineItem[]; activePresetId: string },
): string {
  const isBm = data.lang === "bm";
  const dirClass = dir === "prev" ? "sb-dir-prev" : "sb-dir-next";

  if (stepIdx === 0) {
    return `<div class="sb-scene sb-picker-scene ${dirClass}" data-step="0">
      <div class="sb-kicker">${isBm ? "SEBELUM KITA LIHAT ANGKA" : "BEFORE WE LOOK AT NUMBERS"}</div>
      <h2 class="sb-picker-title">${
        isBm
          ? `${esc(data.clientName)}, jika ujian berlaku tahun depan, perkara mana paling merisaukan anda?`
          : `${esc(data.clientName)}, if life threw a curveball next year, what would worry you most?`
      }</h2>
      <p class="sb-minimal-sub">${isBm ? "Pilih satu untuk lihat simulasinya." : "Tap one - no right or wrong answer."}</p>
      <div class="sb-choice-grid sb-choice-five">
        ${data.choices
          .map(
            (c) => `<button type="button" class="sb-choice-card ${c.isSuggested ? "is-suggested" : ""}" data-sb-pick="${c.id}">
              <div class="sb-choice-art">${renderStorySketch(c.artKey)}</div>
              <div class="sb-choice-body">
                <div class="sb-choice-top">
                  <span class="sb-choice-kicker">${esc(c.kicker)}</span>
                  ${c.isSuggested ? `<span class="sb-match-tag">${isBm ? "SEPADAN PELAN" : "MATCHES PLAN"}</span>` : ""}
                </div>
                <strong class="sb-choice-title">${esc(c.title)}</strong>
                <p class="sb-choice-sub">${esc(c.sub)}</p>
              </div>
            </button>`,
          )
          .join("")}
      </div>
    </div>`;
  }

  if (stepIdx === 1) {
    return `<div class="sb-scene sb-story-card sb-scene-calm ${dirClass}" data-step="1">
      <div class="sb-story-art-hero">${renderStorySketch(data.momentArt)}</div>
      <div class="sb-kicker">${esc(data.momentKicker)}</div>
      <p class="sb-calm-baseline">${esc(data.beats.calmBaseline)}</p>
      <h2 class="sb-story-headline">${esc(data.momentHeadline)}</h2>
      <p class="sb-story-sub">${esc(data.momentSub)}</p>
    </div>`;
  }

  if (stepIdx === 2) {
    if (billOpts) {
      return renderBillFrameHtml(data, billOpts.state, billOpts.items, billOpts.activePresetId, dirClass);
    }
    return `<div class="sb-scene sb-story-card ${dirClass}" data-step="2">
      <div class="sb-kicker">${esc(data.contrastKicker)}</div>
      <div class="sb-story-art-wide">${renderStorySketch(data.contrastArt)}</div>
      <div class="sb-contrast-split">
        <div class="sb-contrast-box sb-contrast-without">
          <span class="sb-c-badge sb-c-warn">${esc(data.withoutBadge)}</span>
          <strong>${esc(data.withoutHeadline)}</strong>
          <p>${esc(data.withoutLine)}</p>
        </div>
        <div class="sb-contrast-box sb-contrast-with">
          <span class="sb-c-badge sb-c-good">${esc(data.withBadge)}</span>
          <strong>${esc(data.withHeadline)}</strong>
          <p>${esc(data.withLine)}</p>
        </div>
      </div>
    </div>`;
  }

  if (stepIdx === 3) {
    return `<div class="sb-scene sb-story-card sb-scene-relief ${dirClass}" data-step="3">
      <div class="sb-kicker">${esc(data.reframeKicker)}</div>
      <div class="sb-reframe-anchor">
        <span>${esc(data.reframeAnchorLabel)}</span>
        <strong>${esc(data.reframeAnchorValue)}</strong>
      </div>
      <div class="sb-reframe-divider"></div>
      <div class="sb-reframe-daily">
        <span class="sb-daily-pill">RM${esc(data.dailyMyr)} / ${isBm ? "hari" : "day"}</span>
        <span class="sb-daily-mo">${fmtRm(data.monthlyMyr)}/${isBm ? "bulan" : "month"}</span>
      </div>
      <h3 class="sb-reframe-line">${esc(data.beats.quietReliefHeadline)}</h3>
      <p class="sb-story-sub">${esc(data.reframeRelatable)}</p>
      ${data.beats.cashValueTag ? `<p class="sb-cv-tag">${esc(data.beats.cashValueTag)}</p>` : ""}
    </div>`;
  }

  return `<div class="sb-scene sb-story-card ${dirClass}" data-step="4">
    <div class="sb-kicker">${isBm ? "SEMAK DENGAN TENANG" : "SEE IT ON PAPER"}</div>
    <h2 class="sb-story-headline">${esc(data.bridgeQuestion)}</h2>
    <p class="sb-story-sub">${esc(data.bridgeSub)}</p>
    <button type="button" class="sb-bridge-cta" data-sb-action="bridge-matrix">
      ${esc(data.bridgeCta)}
    </button>
    <div class="sb-tiny-disclaimer">${esc(data.disclaimer)}</div>
  </div>`;
}

export interface StoryboardSeed {
  priority: StoryPriorityId;
  targetAmount?: number;
}

export interface StoryboardController {
  open: (state: ProposalState, seed?: StoryboardSeed) => void;
  close: () => void;
  refresh: (state: ProposalState) => void;
  isOpen: () => boolean;
}

export function createStoryboardController(
  hostEl: HTMLElement,
  onBridgeToMatrix: (heroColIdx: number, highlightRowIndices: number[]) => void,
): StoryboardController {
  let active = false;
  let currentState: ProposalState | null = null;
  let stepIdx = 0;
  let chosenPriority: StoryPriorityId | undefined = undefined;
  let heroOverride: number | undefined = undefined;
  let lastDir: "next" | "prev" = "next";
  let autoPlay = false;
  let autoTimer: number | null = null;

  // Per-priority bill state (preserves custom items while switching options!)
  let billItemsByPriority: Partial<Record<StoryPriorityId, BillLineItem[]>> = {};
  let activePresetByPriority: Partial<Record<StoryPriorityId, string>> = {};

  function getActiveBillState(priority: StoryPriorityId, lang: "en" | "bm"): { items: BillLineItem[]; presetId: string } {
    const existing = billItemsByPriority[priority];
    if (existing && existing.length > 0) {
      return { items: existing, presetId: activePresetByPriority[priority] || "" };
    }
    const presets = getBillPresets(priority, lang);
    const defaultPreset = presets[1] || presets[0];
    billItemsByPriority[priority] = defaultPreset.items.map((x) => ({ ...x }));
    activePresetByPriority[priority] = defaultPreset.id;
    return { items: billItemsByPriority[priority]!, presetId: defaultPreset.id };
  }

  function stopAuto(): void {
    autoPlay = false;
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function startAuto(): void {
    stopAuto();
    if (stepIdx === 0) stepIdx = 1;
    autoPlay = true;
    autoTimer = window.setInterval(() => {
      if (!active) {
        stopAuto();
        return;
      }
      if (stepIdx < 4) {
        lastDir = "next";
        stepIdx += 1;
        render();
      } else {
        stopAuto();
        render();
      }
    }, 5500);
    render();
  }

  function render(): void {
    if (!active || !currentState) return;
    const data = buildEmotionalStory(currentState, chosenPriority, heroOverride);
    const isBm = data.lang === "bm";
    const billState = getActiveBillState(data.activePriority, data.lang);

    const optPills =
      stepIdx > 0 && data.ghostOptions.length > 1
        ? `<div class="sb-opt-pills">
            ${data.ghostOptions
              .map(
                (o) =>
                  `<button type="button" class="sb-opt-pill ${o.isHero ? "active" : ""}" data-sb-hero="${o.index}">${esc(o.label)}${o.isRecommended ? " ★" : ""}</button>`,
              )
              .join("")}
          </div>`
        : "";

    hostEl.innerHTML = `<div class="sb-shell ${autoPlay ? "is-autoplay" : ""}">
      ${
        stepIdx > 0
          ? `<div class="sb-dots" role="tablist" aria-label="${isBm ? "Kemajuan Cerita" : "Story Progress"}">
              ${[1, 2, 3, 4]
                .map(
                  (i) =>
                    `<button type="button" class="sb-dot ${i < stepIdx ? "is-done" : ""} ${i === stepIdx ? "is-current" : ""}" data-sb-goto="${i}" aria-label="Frame ${i} of 4"></button>`,
                )
                .join("")}
            </div>`
          : ""
      }
      ${optPills}
      <div class="sb-viewport">
        ${renderEmotionalStepHtml(data, stepIdx, lastDir, {
          state: currentState,
          items: billState.items,
          activePresetId: billState.presetId,
        })}
      </div>
      ${
        stepIdx > 0
          ? `<div class="sb-inline-nav">
              <button type="button" class="ph-btn" data-sb-nav="prev">&larr; ${isBm ? "Sebelum" : "Back"}</button>
              <button type="button" class="ph-btn ${autoPlay ? "sb-auto-on" : ""}" data-sb-nav="autoplay">${autoPlay ? (isBm ? "Pause" : "Pause") : isBm ? "Auto-Main" : "Auto-Play"}</button>
              <button type="button" class="ph-btn ph-next" data-sb-nav="next">${
                stepIdx === 4
                  ? isBm
                    ? "Lihat Jadual ->"
                    : "Open Table ->"
                  : isBm
                    ? "Seterusnya ->"
                    : "Next ->"
              }</button>
            </div>`
          : ""
      }
    </div>`;

    hostEl.querySelectorAll<HTMLButtonElement>("[data-sb-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAuto();
        chosenPriority = btn.dataset.sbPick as StoryPriorityId;
        lastDir = "next";
        stepIdx = 1;
        render();
      });
    });

    hostEl.querySelectorAll<HTMLButtonElement>("[data-sb-goto]").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAuto();
        const target = Number(btn.dataset.sbGoto) || 0;
        lastDir = target < stepIdx ? "prev" : "next";
        stepIdx = target;
        render();
      });
    });

    hostEl.querySelectorAll<HTMLElement>("[data-sb-hero]").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAuto();
        heroOverride = Number(btn.dataset.sbHero);
        render();
      });
    });

    // Bill preset chips
    hostEl.querySelectorAll<HTMLButtonElement>("[data-sb-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAuto();
        const presetId = btn.dataset.sbPreset || "";
        const preset = getBillPresets(data.activePriority, data.lang).find((p) => p.id === presetId);
        if (preset) {
          billItemsByPriority[data.activePriority] = preset.items.map((x) => ({ ...x }));
          activePresetByPriority[data.activePriority] = preset.id;
          render();
        }
      });
    });

    // Remove bill line item
    hostEl.querySelectorAll<HTMLButtonElement>("[data-sb-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAuto();
        const id = btn.dataset.sbDel;
        const list = billItemsByPriority[data.activePriority] || [];
        billItemsByPriority[data.activePriority] = list.filter((item) => item.id !== id);
        activePresetByPriority[data.activePriority] = "";
        render();
      });
    });

    // Custom bill input with live auto-detected icon preview
    const customLabel = hostEl.querySelector<HTMLInputElement>("#sb-custom-label");
    const customAmt = hostEl.querySelector<HTMLInputElement>("#sb-custom-amt");
    const iconPreview = hostEl.querySelector<HTMLElement>("#sb-custom-icon-preview");
    const addBtn = hostEl.querySelector<HTMLButtonElement>("#sb-custom-add-btn");

    const addCustomItem = () => {
      if (!customLabel || !customAmt) return;
      const lbl = customLabel.value.trim();
      const amt = Math.round(Number(customAmt.value));
      if (!lbl || !Number.isFinite(amt) || amt <= 0) return;
      stopAuto();
      const list = billItemsByPriority[data.activePriority] || [];
      list.push({ id: `c-${Date.now()}`, label: lbl, amountMyr: amt });
      billItemsByPriority[data.activePriority] = list;
      activePresetByPriority[data.activePriority] = "";
      render();
    };

    customLabel?.addEventListener("focus", stopAuto);
    customAmt?.addEventListener("focus", stopAuto);
    customLabel?.addEventListener("input", () => {
      if (iconPreview) {
        iconPreview.innerHTML = renderBillIconSvg(detectBillIcon(customLabel.value));
      }
    });
    customAmt?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addCustomItem();
      }
    });
    customLabel?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        customAmt?.focus();
      }
    });
    addBtn?.addEventListener("click", addCustomItem);

    hostEl.querySelector<HTMLButtonElement>("[data-sb-nav='prev']")?.addEventListener("click", () => {
      stopAuto();
      if (stepIdx > 0) {
        lastDir = "prev";
        stepIdx -= 1;
        render();
      }
    });

    hostEl.querySelector<HTMLButtonElement>("[data-sb-nav='next']")?.addEventListener("click", () => {
      stopAuto();
      if (stepIdx < 4) {
        lastDir = "next";
        stepIdx += 1;
        render();
      } else {
        onBridgeToMatrix(data.heroIndex, data.bridgeRowIndices);
      }
    });

    hostEl.querySelector<HTMLButtonElement>("[data-sb-nav='autoplay']")?.addEventListener("click", () => {
      if (autoPlay) {
        stopAuto();
        render();
      } else {
        if (stepIdx === 4) stepIdx = 1;
        startAuto();
      }
    });

    hostEl.querySelector<HTMLButtonElement>("[data-sb-action='bridge-matrix']")?.addEventListener("click", () => {
      stopAuto();
      onBridgeToMatrix(data.heroIndex, data.bridgeRowIndices);
    });
  }

  document.addEventListener("keydown", (e) => {
    if (!active || !currentState) return;
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.key === "ArrowRight") {
      stopAuto();
      if (stepIdx < 4) {
        lastDir = "next";
        stepIdx += 1;
        render();
      } else {
        const data = buildEmotionalStory(currentState, chosenPriority, heroOverride);
        onBridgeToMatrix(data.heroIndex, data.bridgeRowIndices);
      }
    } else if (e.key === "ArrowLeft" && stepIdx > 0) {
      stopAuto();
      lastDir = "prev";
      stepIdx -= 1;
      render();
    }
  });

  let swipeX = 0;
  hostEl.addEventListener(
    "touchstart",
    (e) => {
      swipeX = e.changedTouches[0]?.clientX ?? 0;
    },
    { passive: true },
  );
  hostEl.addEventListener(
    "touchend",
    (e) => {
      if (!active || !currentState || stepIdx === 0) return;
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      const dx = (e.changedTouches[0]?.clientX ?? 0) - swipeX;
      if (Math.abs(dx) < 55) return;
      stopAuto();
      if (dx < 0 && stepIdx < 4) {
        lastDir = "next";
        stepIdx += 1;
        render();
      } else if (dx > 0 && stepIdx > 0) {
        lastDir = "prev";
        stepIdx -= 1;
        render();
      }
    },
    { passive: true },
  );

  return {
    open(state: ProposalState, seed?: StoryboardSeed) {
      currentState = state;
      active = true;
      stepIdx = seed?.priority ? 2 : 0;
      chosenPriority = seed?.priority;
      heroOverride = undefined;
      billItemsByPriority = {};
      activePresetByPriority = {};
      if (seed?.priority && seed.targetAmount && seed.targetAmount > 0) {
        const isBm = state.doc_lang === "bm";
        const label =
          seed.priority === "debt_shield"
            ? isBm ? "Jumlah Hutang Keluarga" : "Household Debts to Clear"
            : seed.priority === "income_recovery"
              ? isBm ? "Dana Pemulihan & Penjagaan" : "Recovery & Care Buffer"
              : isBm ? "Bil Bulanan Keluarga" : "Monthly Family Bills";
        billItemsByPriority[seed.priority] = [
          { id: "nd-seed", label, amountMyr: seed.targetAmount },
        ];
        activePresetByPriority[seed.priority] = "custom";
      }
      lastDir = "next";
      stopAuto();
      render();
    },
    close() {
      active = false;
      stopAuto();
      hostEl.innerHTML = "";
    },
    refresh(state: ProposalState) {
      currentState = state;
      if (active) render();
    },
    isOpen() {
      return active;
    },
  };
}
