import { buildSemanticDiff, getDiffRowIndices, getObjectionBank, type ObjectionId } from "./decision-brief";
import {
  buildSpotlightChipsHtml,
  exportSpouseSheetPdf,
  exportSpouseSheetPng,
  renderFloatingDiffCard,
  renderLifeBriefView,
  renderSpousePageView,
} from "./decision-brief-ui";
import type { ProposalState } from "./types";

export type PresentViewMode = "discovery" | "matrix" | "brief" | "storyboard" | "spouse";
export type PreviewClarityMode = "matrix" | "brief" | "spouse";

export interface ClarityState {
  spotlightColIdx: number | null;
  baselineColIdx: number;
  diffsOnly: boolean;
  diffFromIdx: number;
  diffToIdx: number;
  presentMode: PresentViewMode;
  previewMode: PreviewClarityMode;
  briefHeroIdx: number;
  spouseObjections: ObjectionId[];
  bridgeHighlightRows: number[];
}

export function createClarityController(getState: () => ProposalState) {
  const c: ClarityState = {
    spotlightColIdx: null,
    baselineColIdx: 0,
    diffsOnly: false,
    diffFromIdx: 0,
    diffToIdx: 1,
    presentMode: "matrix",
    previewMode: "matrix",
    briefHeroIdx: 0,
    spouseObjections: [],
    bridgeHighlightRows: [],
  };

  function visibleOptions(state: ProposalState) {
    return state.options.filter((o) => !o.hidden);
  }

  function defaultHeroIdx(state: ProposalState): number {
    const vis = visibleOptions(state);
    const rec = vis.findIndex((o) => o.recommended);
    return rec >= 0 ? rec : 0;
  }

  function ensureValidIndices(state: ProposalState): void {
    const count = visibleOptions(state).length;
    if (count === 0) {
      c.spotlightColIdx = null;
      c.baselineColIdx = 0;
      c.briefHeroIdx = 0;
      return;
    }
    if (c.spotlightColIdx !== null && c.spotlightColIdx >= count) {
      c.spotlightColIdx = null;
    }
    if (c.briefHeroIdx >= count) {
      c.briefHeroIdx = defaultHeroIdx(state);
    }
    if (c.baselineColIdx >= count) {
      c.baselineColIdx = 0;
    }
    if (c.spotlightColIdx !== null && count >= 2 && c.baselineColIdx === c.spotlightColIdx) {
      c.baselineColIdx = c.spotlightColIdx === 0 ? 1 : 0;
    }
    if (count >= 2) {
      if (c.diffFromIdx >= count) c.diffFromIdx = 0;
      if (c.diffToIdx >= count || c.diffToIdx === c.diffFromIdx) {
        c.diffToIdx = c.diffFromIdx === 0 ? 1 : 0;
      }
    }
  }

  function toggleSpotlightColumn(idx: number): void {
    const state = getState();
    const count = visibleOptions(state).length;
    if (idx < 0 || idx >= count) return;
    if (c.spotlightColIdx === idx) {
      c.spotlightColIdx = null;
    } else {
      c.spotlightColIdx = idx;
      if (count >= 2 && c.baselineColIdx === idx) {
        c.baselineColIdx = idx === 0 ? 1 : 0;
      }
    }
  }

  function cycleBaseline(): void {
    const state = getState();
    const count = visibleOptions(state).length;
    if (count < 2 || c.spotlightColIdx === null) return;
    let next = (c.baselineColIdx + 1) % count;
    if (next === c.spotlightColIdx) next = (next + 1) % count;
    c.baselineColIdx = next;
  }

  function clearSpotlight(): void {
    c.spotlightColIdx = null;
  }

  function toggleDiffsOnly(): boolean {
    const state = getState();
    ensureValidIndices(state);
    c.diffsOnly = !c.diffsOnly;
    if (c.diffsOnly && visibleOptions(state).length >= 2 && c.diffFromIdx === c.diffToIdx) {
      c.diffFromIdx = 0;
      c.diffToIdx = 1;
    }
    return c.diffsOnly;
  }

  function setDiffPair(fromIdx: number, toIdx: number): void {
    c.diffFromIdx = fromIdx;
    c.diffToIdx = toIdx;
    ensureValidIndices(getState());
  }

  function swapDiffPair(): void {
    const prevFrom = c.diffFromIdx;
    c.diffFromIdx = c.diffToIdx;
    c.diffToIdx = prevFrom;
    ensureValidIndices(getState());
  }

  function applyMatrixDecorations(host: HTMLElement | null): void {
    if (!host) return;
    const state = getState();
    ensureValidIndices(state);

    // Clean up any previously injected inline Before-vs-After badges, daily callout & classes
    host.querySelectorAll(".mx-diff-role-badge, .mx-diff-delta, .mx-daily-callout").forEach((n) => n.remove());
    host
      .querySelectorAll<HTMLElement>(
        ".is-diff-from-col, .is-diff-to-col, .is-diff-other-col, .is-diff-cell-before, .is-diff-cell-after, .is-diff-good, .is-diff-bad, .is-diff-neutral",
      )
      .forEach((n) => {
        n.classList.remove(
          "is-diff-from-col",
          "is-diff-to-col",
          "is-diff-other-col",
          "is-diff-cell-before",
          "is-diff-cell-after",
          "is-diff-good",
          "is-diff-bad",
          "is-diff-neutral",
        );
      });
    const sheetEl = host.querySelector<HTMLElement>(".proposal-sheet");
    const activeDiff =
      c.diffsOnly && visibleOptions(state).length >= 2
        ? buildSemanticDiff(state, c.diffFromIdx, c.diffToIdx)
        : null;
    sheetEl?.classList.toggle("is-diff-mode", Boolean(activeDiff));

    host.querySelectorAll<HTMLElement>("[data-col-idx]:not([data-merged])").forEach((cell) => {
      const colIdx = Number(cell.dataset.colIdx);
      const focused = c.spotlightColIdx !== null && colIdx === c.spotlightColIdx;
      cell.classList.toggle("is-spotlight-col", focused);
      cell.classList.toggle("is-dimmed-col", c.spotlightColIdx !== null && !focused);
      if (activeDiff) {
        cell.classList.toggle("is-diff-from-col", colIdx === activeDiff.fromIdx);
        cell.classList.toggle("is-diff-to-col", colIdx === activeDiff.toIdx);
        cell.classList.toggle("is-diff-other-col", colIdx !== activeDiff.fromIdx && colIdx !== activeDiff.toIdx);
      }
    });

    const bridgeSet = new Set(c.bridgeHighlightRows);
    host.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((tr) => {
      const cell = tr.querySelector<HTMLElement>("td[data-row-idx]");
      const idx = cell ? Number(cell.dataset.rowIdx) : -1;
      tr.classList.toggle("is-story-bridge-row", bridgeSet.has(idx));
    });

    const diffPair: [number, number] | undefined =
      visibleOptions(state).length >= 2
        ? c.diffsOnly
          ? [c.diffFromIdx, c.diffToIdx]
          : c.spotlightColIdx !== null
            ? [c.spotlightColIdx, c.baselineColIdx]
            : undefined
        : undefined;
    const identicalSet = c.diffsOnly ? new Set(getDiffRowIndices(state, diffPair).identical) : null;
    const rowDiffMap = activeDiff ? new Map(activeDiff.allRows.map((r) => [r.rowIdx, r])) : null;
    const isBm = state.doc_lang === "bm";

    // Inject calm Daily Cost Estimate callout right above the tapped column's price header
    if (c.spotlightColIdx !== null) {
      const spotTh = host.querySelector<HTMLElement>(`thead th[data-col-idx="${c.spotlightColIdx}"]`);
      const calloutHtml = buildSpotlightChipsHtml(state, c.spotlightColIdx, c.baselineColIdx);
      if (spotTh && calloutHtml) {
        const callout = document.createElement("div");
        callout.className = "mx-daily-callout";
        callout.dataset.colIdx = String(c.spotlightColIdx);
        callout.setAttribute("role", "status");
        callout.innerHTML = calloutHtml;
        spotTh.prepend(callout);
      }
    }

    // Inject BEFORE / AFTER header badges + monthly price delta directly on the matrix table
    if (activeDiff) {
      const fromTh = host.querySelector<HTMLElement>(`thead th[data-col-idx="${activeDiff.fromIdx}"]`);
      const toTh = host.querySelector<HTMLElement>(`thead th[data-col-idx="${activeDiff.toIdx}"]`);
      if (fromTh) {
        const badge = document.createElement("div");
        badge.className = "mx-diff-role-badge is-before";
        badge.textContent = isBm ? "SEBELUM" : "BEFORE";
        fromTh.prepend(badge);
      }
      if (toTh) {
        const badge = document.createElement("div");
        badge.className = `mx-diff-role-badge is-after is-${activeDiff.monthlyPolarity}`;
        const priceSuffix =
          activeDiff.monthlyDeltaText && activeDiff.monthlyDeltaText !== "Same" && activeDiff.monthlyDeltaText !== "Sama"
            ? ` · ${activeDiff.monthlyDeltaText}`
            : "";
        badge.textContent = `${isBm ? "SELEPAS" : "AFTER"}${priceSuffix}`;
        toTh.prepend(badge);
      }
    }

    host.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((tr) => {
      const cell = tr.querySelector<HTMLElement>("td[data-row-idx]");
      if (!cell) {
        tr.classList.remove("is-diff-identical-row");
        return;
      }
      const idx = Number(cell.dataset.rowIdx);
      tr.classList.toggle("is-diff-identical-row", Boolean(identicalSet && identicalSet.has(idx)));

      if (activeDiff && rowDiffMap && rowDiffMap.has(idx)) {
        const entry = rowDiffMap.get(idx)!;
        const fromTd = tr.querySelector<HTMLElement>(`td[data-col-idx="${activeDiff.fromIdx}"]:not([data-merged])`);
        const toTd = tr.querySelector<HTMLElement>(`td[data-col-idx="${activeDiff.toIdx}"]:not([data-merged])`);
        if (fromTd) {
          fromTd.classList.add("is-diff-cell-before");
        }
        if (toTd) {
          toTd.classList.add("is-diff-cell-after", `is-diff-${entry.polarity}`);
          const pill = document.createElement("span");
          pill.className = `mx-diff-delta is-${entry.polarity}`;
          pill.textContent = entry.deltaText;
          toTd.appendChild(pill);
        }
      }
    });
  }

  function renderSpotlightCard(target: HTMLElement | null): void {
    if (!target) return;
    // Daily Cost Estimate now renders directly above the tapped column's price header (.mx-daily-callout)
    target.hidden = true;
    target.dataset.colIdx = "";
    target.innerHTML = "";
  }

  function renderDiffCardInto(
    host: HTMLElement | null,
    opts: { show: boolean; onClose: () => void; onUpdate: () => void },
  ): void {
    if (!host) return;
    const state = getState();
    ensureValidIndices(state);
    if (!opts.show || !c.diffsOnly || visibleOptions(state).length < 2) {
      host.classList.add("hidden");
      host.innerHTML = "";
      return;
    }
    renderFloatingDiffCard(host, state, c.diffFromIdx, c.diffToIdx, {
      onChangePair: (from, to) => {
        setDiffPair(from, to);
        opts.onUpdate();
      },
      onSwap: () => {
        swapDiffPair();
        opts.onUpdate();
      },
      onClose: opts.onClose,
    });
  }

  function renderBriefInto(
    host: HTMLElement | null,
    opts: { compactMode?: boolean; onOpenSpouse: () => void; onBackToMatrix: () => void },
  ): void {
    if (!host) return;
    const state = getState();
    ensureValidIndices(state);
    renderLifeBriefView(host, state, c.briefHeroIdx, {
      compactMode: opts.compactMode,
      onSelectHero: (idx) => {
        c.briefHeroIdx = idx;
        renderBriefInto(host, opts);
      },
      onOpenSpouse: opts.onOpenSpouse,
      onBackToMatrix: opts.onBackToMatrix,
    });
  }

  function renderSpouseInto(
    host: HTMLElement | null,
    opts: { compactMode?: boolean; onBackToMatrix: () => void; dropdownOpen?: boolean },
  ): void {
    if (!host) return;
    const state = getState();
    ensureValidIndices(state);
    if (c.spouseObjections.length === 0) {
      c.spouseObjections = getObjectionBank(state, c.briefHeroIdx).defaults;
    }
    renderSpousePageView(host, state, c.briefHeroIdx, c.spouseObjections, {
      compactMode: opts.compactMode,
      dropdownOpen: opts.dropdownOpen,
      onChangeHero: (idx) => {
        c.briefHeroIdx = idx;
        renderSpouseInto(host, { ...opts, dropdownOpen: false });
      },
      onToggleObjection: (id, keepDropdownOpen) => {
        if (c.spouseObjections.includes(id)) {
          if (c.spouseObjections.length > 1) {
            c.spouseObjections = c.spouseObjections.filter((x) => x !== id);
          }
        } else if (c.spouseObjections.length < 4) {
          c.spouseObjections = [...c.spouseObjections, id];
        }
        renderSpouseInto(host, { ...opts, dropdownOpen: keepDropdownOpen });
      },
      onExportPng: () => {
        exportSpouseSheetPng(getState(), c.briefHeroIdx, c.spouseObjections).catch(() => {});
      },
      onExportPdf: () => {
        exportSpouseSheetPdf(getState(), c.briefHeroIdx, c.spouseObjections);
      },
      onBackToMatrix: opts.onBackToMatrix,
    });
  }

  function resetOnOpenPresent(): void {
    const state = getState();
    c.spotlightColIdx = null;
    c.bridgeHighlightRows = [];
    c.briefHeroIdx = defaultHeroIdx(state);
    c.baselineColIdx = c.briefHeroIdx > 0 ? c.briefHeroIdx - 1 : 0;
    c.diffFromIdx = 0;
    c.diffToIdx = c.briefHeroIdx > 0 ? c.briefHeroIdx : 1;
    c.spouseObjections = getObjectionBank(state, c.briefHeroIdx).defaults;
    c.presentMode = "matrix";
  }

  return {
    state: c,
    toggleSpotlightColumn,
    cycleBaseline,
    clearSpotlight,
    toggleDiffsOnly,
    setDiffPair,
    swapDiffPair,
    applyMatrixDecorations,
    renderSpotlightCard,
    renderDiffCardInto,
    renderBriefInto,
    renderSpouseInto,
    resetOnOpenPresent,
    defaultHeroIdx,
  };
}

export type ClarityController = ReturnType<typeof createClarityController>;
