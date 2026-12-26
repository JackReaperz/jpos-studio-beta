import { fmtRm } from "./proposal-renderer";
import { renderStorySketch } from "./story-art";
import { buildEmotionalStory, type EmotionalStoryData, type StoryPriorityId } from "./storyboard-model";
import type { ProposalState } from "./types";

function esc(v: unknown): string {
  return String(v === null || v === undefined ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Step 0 = Priority Picker (client chooses what matters most -> self-persuasion!)
// Steps 1..4 = 4 tailored emotional story frames -> Curiosity Bridge into Matrix
export function renderEmotionalStepHtml(
  data: EmotionalStoryData,
  stepIdx: number,
  dir: "next" | "prev" = "next",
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
      <p class="sb-minimal-sub">${isBm ? "Pilih satu untuk lihat ceritanya." : "Tap one - no right or wrong answer."}</p>
      <div class="sb-choice-grid">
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
    return `<div class="sb-scene sb-story-card ${dirClass}" data-step="1">
      <div class="sb-story-art-hero">${renderStorySketch(data.momentArt)}</div>
      <div class="sb-kicker">${esc(data.momentKicker)}</div>
      <h2 class="sb-story-headline">${esc(data.momentHeadline)}</h2>
      <p class="sb-story-sub">${esc(data.momentSub)}</p>
    </div>`;
  }

  if (stepIdx === 2) {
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
    return `<div class="sb-scene sb-story-card ${dirClass}" data-step="3">
      <div class="sb-kicker">${esc(data.reframeKicker)}</div>
      <div class="sb-reframe-anchor">
        <span>${esc(data.reframeAnchorLabel)}</span>
        <strong>${esc(data.reframeAnchorValue)}</strong>
      </div>
      <div class="sb-reframe-divider"></div>
      <div class="sb-reframe-daily">
        <span class="sb-daily-pill">RM ${esc(data.dailyMyr)} / ${isBm ? "hari" : "day"}</span>
        <span class="sb-daily-mo">${fmtRm(data.monthlyMyr)}/${isBm ? "bulan" : "month"}</span>
      </div>
      <h3 class="sb-reframe-line">${esc(data.reframeDailyLine)}</h3>
      <p class="sb-story-sub">${esc(data.reframeRelatable)}</p>
    </div>`;
  }

  // Step 4: The Curiosity Bridge (Zeigarnik Open Loop -> Matrix with glowing rows)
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

export interface StoryboardController {
  open: (state: ProposalState) => void;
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
  let stepIdx = 0; // 0 = Priority Picker, 1..4 = Story Frames
  let chosenPriority: StoryPriorityId | undefined = undefined;
  let heroOverride: number | undefined = undefined;
  let lastDir: "next" | "prev" = "next";
  let autoPlay = false;
  let autoTimer: number | null = null;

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
    }, 5000);
    render();
  }

  function render(): void {
    if (!active || !currentState) return;
    const data = buildEmotionalStory(currentState, chosenPriority, heroOverride);
    const isBm = data.lang === "bm";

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
      <div class="sb-progress-bar" aria-hidden="true">
        ${[0, 1, 2, 3, 4]
          .map(
            (i) =>
              `<button type="button" class="sb-seg ${i < stepIdx ? "is-done" : ""} ${i === stepIdx ? "is-current" : ""}" data-sb-goto="${i}" aria-label="Step ${i + 1}"><span class="sb-seg-fill"></span></button>`,
          )
          .join("")}
      </div>
      ${optPills}
      <div class="sb-viewport">
        ${renderEmotionalStepHtml(data, stepIdx, lastDir)}
      </div>
      ${
        stepIdx > 0
          ? `<div class="sb-inline-nav">
              <button type="button" class="ph-btn" data-sb-nav="prev">← ${isBm ? "Sebelum" : "Back"}</button>
              <button type="button" class="ph-btn ${autoPlay ? "sb-auto-on" : ""}" data-sb-nav="autoplay">${autoPlay ? (isBm ? "⏸ Jeda" : "⏸ Pause") : isBm ? "▶ Auto-Main" : "▶ Auto-Play"}</button>
              <button type="button" class="ph-btn ph-next" data-sb-nav="next">${
                stepIdx === 4
                  ? isBm
                    ? "Lihat Jadual →"
                    : "Open Table →"
                  : isBm
                    ? "Seterusnya →"
                    : "Next →"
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
    open(state: ProposalState) {
      currentState = state;
      active = true;
      stepIdx = 0;
      chosenPriority = undefined;
      heroOverride = undefined;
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
