import { fmtRm } from "./proposal-renderer";
import { buildStoryboardData, type StoryboardData } from "./storyboard-model";
import type { ProposalState } from "./types";

function esc(v: unknown): string {
  return String(v === null || v === undefined ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildTimelineSvg(data: StoryboardData, activePointIdx: number): string {
  const pts = data.timelinePoints;
  if (pts.length === 0) return "";
  const W = 680;
  const H = 220;
  const padL = 46;
  const padR = 30;
  const padT = 26;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxVal = Math.max(1, ...pts.map((p) => Math.max(p.primaryMyr, p.secondaryMyr)));
  const xOf = (i: number) =>
    pts.length === 1 ? padL + plotW / 2 : padL + (i / (pts.length - 1)) * plotW;
  const yOf = (val: number) => padT + plotH - (Math.max(0, val) / maxVal) * plotH;

  const primaryCoords = pts.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.primaryMyr).toFixed(1)}`);
  const secondaryCoords = pts.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.secondaryMyr).toFixed(1)}`);

  const primaryPath = `M ${primaryCoords.join(" L ")}`;
  const secondaryPath = `M ${secondaryCoords.join(" L ")}`;
  const areaPath = `${primaryPath} L ${xOf(pts.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L ${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const gridLines = [0.25, 0.5, 0.75, 1]
    .map((frac) => {
      const y = (padT + plotH - frac * plotH).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.18)" stroke-dasharray="3 4" />`;
    })
    .join("");

  const nodes = pts
    .map((p, i) => {
      const cx = xOf(i).toFixed(1);
      const cy = yOf(p.primaryMyr).toFixed(1);
      const isSelected = i === activePointIdx;
      return `<g class="sb-node ${isSelected ? "is-active" : ""}" data-sb-point="${i}" tabindex="0" role="button" aria-label="${esc(p.label)}">
        <circle class="sb-node-halo" cx="${cx}" cy="${cy}" r="${isSelected ? 12 : 7}" fill="${isSelected ? "rgba(245,158,11,0.28)" : "transparent"}" />
        <circle class="sb-node-dot" cx="${cx}" cy="${cy}" r="${isSelected ? 6 : 4.5}" fill="${isSelected ? "#F59E0B" : "#14B8A6"}" stroke="#0B1316" stroke-width="2" />
        <text class="sb-node-lbl" x="${cx}" y="${H - 12}" text-anchor="middle" font-size="11" font-family="JetBrains Mono, monospace" fill="${isSelected ? "#FDE68A" : "#94A3B8"}" font-weight="${isSelected ? "800" : "600"}">${esc(p.label)}</text>
      </g>`;
    })
    .join("");

  const secondaryColor = data.timelineMode === "medical_inflation" ? "#F87171" : "#94A3B8";

  return `<svg class="sb-curve-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sbAreaGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#14B8A6" stop-opacity="0.32" />
        <stop offset="100%" stop-color="#14B8A6" stop-opacity="0.02" />
      </linearGradient>
    </defs>
    ${gridLines}
    <path d="${areaPath}" fill="url(#sbAreaGrad)" class="sb-anim-fade" />
    <path d="${secondaryPath}" fill="none" stroke="${secondaryColor}" stroke-width="2.2" stroke-dasharray="6 5" class="sb-anim-draw" />
    <path d="${primaryPath}" fill="none" stroke="#14B8A6" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" class="sb-anim-draw" />
    ${nodes}
  </svg>`;
}

export function renderStoryboardSceneHtml(
  data: StoryboardData,
  sceneIdx: number,
  timelineIdx: number,
  dir: "next" | "prev" = "next",
): string {
  const isBm = data.lang === "bm";
  const clampedScene = Math.max(0, Math.min(4, sceneIdx));
  const dirClass = dir === "prev" ? "sb-dir-prev" : "sb-dir-next";

  if (clampedScene === 0) {
    return `<div class="sb-scene sb-scene-1 ${dirClass}" data-scene="1">
      <div class="sb-halo"></div>
      <div class="sb-kicker">${isBm ? "RINGKASAN VISUAL PERIBADI" : "PERSONAL PROTECTION STORY"}</div>
      <h2 class="sb-hero-title">${esc(data.clientName)}</h2>
      <div class="sb-age-row">
        <span class="sb-chip">${isBm ? `Umur ${data.clientAge}` : `Age ${data.clientAge}`}</span>
        <span class="sb-chip sb-chip-teal">${esc(data.planName)}</span>
        ${data.coverageTerm ? `<span class="sb-chip">${esc(data.coverageTerm)}</span>` : ""}
      </div>
      <p class="sb-minimal-line">${isBm ? "Satu gambaran ringkas sebelum angka penuh." : "Five quiet visuals before the full breakdown."}</p>
    </div>`;
  }

  if (clampedScene === 1) {
    const ghostHtml =
      data.ghostOptions.length > 1
        ? `<div class="sb-ghost-strip">
            ${data.ghostOptions
              .map(
                (g) => `<button type="button" class="sb-ghost-row ${g.isHero ? "is-hero" : ""}" data-sb-hero="${g.index}">
                  <span class="sb-ghost-lbl">${esc(g.label)}${g.isRecommended ? " ★" : ""}</span>
                  <span class="sb-ghost-track"><span class="sb-ghost-fill" style="width:${g.relativePct}%"></span></span>
                  <span class="sb-ghost-val">RM ${esc(g.dailyMyr)}/d</span>
                </button>`,
              )
              .join("")}
          </div>`
        : "";

    return `<div class="sb-scene sb-scene-2 ${dirClass}" data-scene="2">
      <div class="sb-kicker">${isBm ? "SKALA PERLINDUNGAN" : "VISUAL SCALE"}</div>
      <div class="sb-scale-stage">
        <div class="sb-coin-box">
          <span class="sb-micro-lbl">${isBm ? "SEHARI" : "PER DAY"}</span>
          <div class="sb-coin-circle">RM ${esc(data.dailyMyr)}</div>
          <span class="sb-sub-val">${fmtRm(data.monthlyMyr)}/${isBm ? "bln" : "mo"}</span>
        </div>
        <div class="sb-scale-arrow">
          <span class="sb-ratio-pill">${data.scaleMultiple > 0 ? `${data.scaleMultiple.toLocaleString()}×` : "→"}</span>
          <div class="sb-arrow-line"></div>
        </div>
        <div class="sb-shield-box">
          <span class="sb-micro-lbl">${esc(data.headlineShieldLabel)}</span>
          <div class="sb-shield-val">${esc(data.headlineShieldText)}</div>
          <span class="sb-sub-val">${esc(data.heroLabel)}</span>
        </div>
      </div>
      ${ghostHtml}
    </div>`;
  }

  if (clampedScene === 2) {
    return `<div class="sb-scene sb-scene-3" data-scene="3">
      <div class="sb-kicker">${isBm ? "LAPISAN PERLINDUNGAN ANDA" : "UNFOLDING PROTECTION LAYERS"}</div>
      <h3 class="sb-scene-head">${esc(data.heroLabel)}</h3>
      <div class="sb-layers-stack">
        ${data.layers
          .map(
            (layer, i) => `<div class="sb-layer sb-layer-${layer.accent}" style="--layer-delay:${i * 50}ms">
              <div class="sb-layer-left">
                <span class="sb-layer-badge">${esc(layer.badge)}</span>
                <strong class="sb-layer-title">${esc(layer.title)}</strong>
              </div>
              <div class="sb-layer-val">${esc(layer.value)}</div>
            </div>`,
          )
          .join("")}
      </div>
    </div>`;
  }

  if (clampedScene === 3) {
    const pts = data.timelinePoints;
    const safePtIdx = Math.max(0, Math.min(pts.length - 1, timelineIdx));
    const pt = pts[safePtIdx];
    return `<div class="sb-scene sb-scene-4 ${dirClass}" data-scene="4">
      <div class="sb-kicker">${esc(data.timelineTitle)}</div>
      <p class="sb-minimal-sub">${esc(data.timelineSubtitle)}</p>
      <div class="sb-curve-wrap">
        ${buildTimelineSvg(data, safePtIdx)}
      </div>
      ${
        pt
          ? `<div class="sb-point-readout">
              <div class="sb-ro-chip">
                <span id="sb-ro-note">${esc(pt.note || pt.label)}</span>
                <strong id="sb-ro-age">${esc(pt.label)}</strong>
              </div>
              <div class="sb-ro-chip sb-ro-secondary">
                <span id="sb-ro-sec-lbl">${esc(pt.secondaryLabel)}</span>
                <strong id="sb-ro-sec-val">${fmtRm(pt.secondaryMyr)}</strong>
              </div>
              <div class="sb-ro-chip sb-ro-primary">
                <span id="sb-ro-pri-lbl">${esc(pt.primaryLabel)}</span>
                <strong id="sb-ro-pri-val">${fmtRm(pt.primaryMyr)}</strong>
              </div>
            </div>`
          : ""
      }
      ${
        pts.length > 1
          ? `<input type="range" class="sb-scrubber" min="0" max="${pts.length - 1}" step="1" value="${safePtIdx}" aria-label="${isBm ? "Pilih umur" : "Select age checkpoint"}" />`
          : ""
      }
      <div class="sb-tiny-disclaimer">${esc(data.timelineDisclaimer)}</div>
    </div>`;
  }

  // Scene 5: Curiosity Bridge straight into the live Matrix
  return `<div class="sb-scene sb-scene-5 ${dirClass}" data-scene="5">
    <div class="sb-kicker">${isBm ? "LANGKAH SETERUSNYA" : "THE FULL BREAKDOWN"}</div>
    <h2 class="sb-bridge-title">${isBm ? "Mahu lihat angka penuh di sebalik cerita ini?" : "Want to see every exact figure behind this story?"}</h2>
    <p class="sb-minimal-sub">${
      isBm
        ? `Kami telah tandakan ${data.bridgeRowIndices.length} baris utama dalam Matriks Perbandingan untuk anda semak bersama.`
        : `We've spotlighted the exact ${data.bridgeRowIndices.length} rows from your story inside the live quotation table.`
    }</p>
    <button type="button" class="sb-bridge-cta" data-sb-action="bridge-matrix">
      ${isBm ? "Buka Matriks & Sorot Baris Cerita →" : "Inspect Full Breakdown →"}
    </button>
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
  let sceneIdx = 0;
  let lastDir: "next" | "prev" = "next";
  let timelineIdx = 2;
  let heroOverride: number | undefined = undefined;
  let autoPlay = false;
  let autoTimer: number | null = null;

  function stopAuto(updateButtonOnly = false): void {
    const wasPlaying = autoPlay;
    autoPlay = false;
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    if (updateButtonOnly && wasPlaying) {
      hostEl.querySelector(".sb-shell")?.classList.remove("is-autoplay");
      const autoBtn = hostEl.querySelector<HTMLButtonElement>("[data-sb-nav='autoplay']");
      if (autoBtn) {
        autoBtn.classList.remove("sb-auto-on");
        autoBtn.textContent = currentState?.doc_lang === "bm" ? "▶ Auto-Main" : "▶ Auto-Play";
      }
    }
  }

  function startAuto(): void {
    stopAuto();
    autoPlay = true;
    autoTimer = window.setInterval(() => {
      if (!active) {
        stopAuto();
        return;
      }
      if (sceneIdx < 4) {
        lastDir = "next";
        sceneIdx += 1;
        render();
      } else {
        stopAuto();
        render();
      }
    }, 4500);
    render();
  }

  function updateTimelineInPlace(data: StoryboardData, nextIdx: number): void {
    const pts = data.timelinePoints;
    if (pts.length === 0) return;
    timelineIdx = Math.max(0, Math.min(pts.length - 1, nextIdx));
    const pt = pts[timelineIdx];
    stopAuto(true);

    hostEl.querySelectorAll<SVGGElement>("[data-sb-point]").forEach((node) => {
      const idx = Number(node.dataset.sbPoint);
      const isSelected = idx === timelineIdx;
      node.classList.toggle("is-active", isSelected);
      const halo = node.querySelector<SVGCircleElement>(".sb-node-halo");
      const dot = node.querySelector<SVGCircleElement>(".sb-node-dot");
      const lbl = node.querySelector<SVGTextElement>(".sb-node-lbl");
      if (halo) {
        halo.setAttribute("r", isSelected ? "12" : "7");
        halo.setAttribute("fill", isSelected ? "rgba(245,158,11,0.28)" : "transparent");
      }
      if (dot) {
        dot.setAttribute("r", isSelected ? "6" : "4.5");
        dot.setAttribute("fill", isSelected ? "#F59E0B" : "#14B8A6");
      }
      if (lbl) {
        lbl.setAttribute("fill", isSelected ? "#FDE68A" : "#94A3B8");
        lbl.setAttribute("font-weight", isSelected ? "800" : "600");
      }
    });

    const noteEl = hostEl.querySelector("#sb-ro-note");
    const ageEl = hostEl.querySelector("#sb-ro-age");
    const secVal = hostEl.querySelector("#sb-ro-sec-val");
    const priVal = hostEl.querySelector("#sb-ro-pri-val");
    if (noteEl) noteEl.textContent = pt.note || pt.label;
    if (ageEl) ageEl.textContent = pt.label;
    if (secVal) secVal.textContent = fmtRm(pt.secondaryMyr);
    if (priVal) priVal.textContent = fmtRm(pt.primaryMyr);

    const scrubber = hostEl.querySelector<HTMLInputElement>(".sb-scrubber");
    if (scrubber && Number(scrubber.value) !== timelineIdx) {
      scrubber.value = String(timelineIdx);
    }
  }

  function render(): void {
    if (!active || !currentState) return;
    const data = buildStoryboardData(currentState, heroOverride);
    const isBm = data.lang === "bm";
    if (timelineIdx >= data.timelinePoints.length) {
      timelineIdx = Math.max(0, data.timelinePoints.length - 1);
    }

    const optPills =
      data.ghostOptions.length > 1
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
              `<button type="button" class="sb-seg ${i < sceneIdx ? "is-done" : ""} ${i === sceneIdx ? "is-current" : ""}" data-sb-goto="${i}" aria-label="Scene ${i + 1}"><span class="sb-seg-fill"></span></button>`,
          )
          .join("")}
      </div>
      ${optPills}
      <div class="sb-viewport">
        ${renderStoryboardSceneHtml(data, sceneIdx, timelineIdx, lastDir)}
      </div>
      <div class="sb-inline-nav">
        <button type="button" class="ph-btn" data-sb-nav="prev" ${sceneIdx === 0 ? "disabled" : ""}>← ${isBm ? "Sebelum" : "Back"}</button>
        <button type="button" class="ph-btn ${autoPlay ? "sb-auto-on" : ""}" data-sb-nav="autoplay">${autoPlay ? (isBm ? "⏸ Jeda" : "⏸ Pause") : isBm ? "▶ Auto-Main" : "▶ Auto-Play"}</button>
        <button type="button" class="ph-btn ph-next" data-sb-nav="next">${
          sceneIdx === 4
            ? isBm
              ? "Lihat Matriks →"
              : "Open Matrix →"
            : isBm
              ? "Seterusnya →"
              : "Next →"
        }</button>
      </div>
    </div>`;

    hostEl.querySelectorAll<HTMLButtonElement>("[data-sb-goto]").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAuto();
        const target = Number(btn.dataset.sbGoto) || 0;
        lastDir = target < sceneIdx ? "prev" : "next";
        sceneIdx = target;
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

    // In-place Scene 4 updates: never destroy the slider or redraw the SVG curve mid-interaction
    hostEl.querySelectorAll<HTMLElement>("[data-sb-point]").forEach((node) => {
      node.addEventListener("click", () => {
        updateTimelineInPlace(data, Number(node.dataset.sbPoint) || 0);
      });
    });

    const scrubber = hostEl.querySelector<HTMLInputElement>(".sb-scrubber");
    scrubber?.addEventListener("input", () => {
      updateTimelineInPlace(data, Number(scrubber.value) || 0);
    });

    hostEl.querySelector<HTMLButtonElement>("[data-sb-nav='prev']")?.addEventListener("click", () => {
      stopAuto();
      if (sceneIdx > 0) {
        lastDir = "prev";
        sceneIdx -= 1;
        render();
      }
    });

    hostEl.querySelector<HTMLButtonElement>("[data-sb-nav='next']")?.addEventListener("click", () => {
      stopAuto();
      if (sceneIdx < 4) {
        lastDir = "next";
        sceneIdx += 1;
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
        if (sceneIdx === 4) sceneIdx = 0;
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
      if (sceneIdx < 4) {
        lastDir = "next";
        sceneIdx += 1;
        render();
      } else {
        const data = buildStoryboardData(currentState, heroOverride);
        onBridgeToMatrix(data.heroIndex, data.bridgeRowIndices);
      }
    } else if (e.key === "ArrowLeft") {
      stopAuto();
      if (sceneIdx > 0) {
        lastDir = "prev";
        sceneIdx -= 1;
        render();
      }
    } else if (e.key === " ") {
      e.preventDefault();
      if (autoPlay) {
        stopAuto();
        render();
      } else {
        startAuto();
      }
    }
  });

  let swipeX = 0;
  hostEl.addEventListener(
    "touchstart",
    (e) => {
      if ((e.target as HTMLElement)?.closest(".sb-scrubber")) return;
      swipeX = e.changedTouches[0]?.clientX ?? 0;
    },
    { passive: true },
  );
  hostEl.addEventListener(
    "touchend",
    (e) => {
      if (!active || !currentState) return;
      if ((e.target as HTMLElement)?.closest(".sb-scrubber")) return;
      const dx = (e.changedTouches[0]?.clientX ?? 0) - swipeX;
      if (Math.abs(dx) < 55) return;
      stopAuto();
      if (dx < 0 && sceneIdx < 4) {
        lastDir = "next";
        sceneIdx += 1;
        render();
      } else if (dx > 0 && sceneIdx > 0) {
        lastDir = "prev";
        sceneIdx -= 1;
        render();
      }
    },
    { passive: true },
  );

  return {
    open(state: ProposalState) {
      currentState = state;
      active = true;
      sceneIdx = 0;
      lastDir = "next";
      timelineIdx = 2;
      heroOverride = undefined;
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
