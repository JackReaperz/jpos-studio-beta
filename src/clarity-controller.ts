import { getDiffRowIndices, getObjectionBank, type ObjectionId } from "./decision-brief";
import {
  buildSpotlightChipsHtml,
  exportSpouseSheetPdf,
  exportSpouseSheetPng,
  renderFloatingDiffCard,
  renderLifeBriefView,
  renderSpousePageView,
} from "./decision-brief-ui";
import type { ProposalState } from "./types";

export type PresentViewMode = "matrix" | "brief" | "storyboard" | "spouse";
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

    host.querySelectorAll<HTMLElement>("[data-col-idx]:not([data-merged])").forEach((cell) => {
      const focused = c.spotlightColIdx !== null && Number(cell.dataset.colIdx) === c.spotlightColIdx;
      cell.classList.toggle("is-spotlight-col", focused);
      cell.classList.toggle("is-dimmed-col", c.spotlightColIdx !== null && !focused);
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
    host.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((tr) => {
      const cell = tr.querySelector<HTMLElement>("td[data-row-idx]");
      if (!cell) {
        tr.classList.remove("is-diff-identical-row");
        return;
      }
      const idx = Number(cell.dataset.rowIdx);
      tr.classList.toggle("is-diff-identical-row", Boolean(identicalSet && identicalSet.has(idx)));
    });
  }

  function renderSpotlightCard(target: HTMLElement | null): void {
    if (!target) return;
    const state = getState();
    ensureValidIndices(state);
    if (c.spotlightColIdx === null) {
      target.hidden = true;
      target.dataset.colIdx = "";
      target.innerHTML = "";
      return;
    }
    target.hidden = false;
    target.dataset.colIdx = String(c.spotlightColIdx);
    target.innerHTML = buildSpotlightChipsHtml(state, c.spotlightColIdx, c.baselineColIdx);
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
