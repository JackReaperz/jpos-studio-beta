import { getDiffRowIndices, getObjectionBank, type ObjectionId } from "./decision-brief";
import {
  buildSpotlightChipsHtml,
  exportSpouseSheetPdf,
  exportSpouseSheetPng,
  renderLifeBriefView,
  renderSpouseSheetModal,
} from "./decision-brief-ui";
import type { ProposalState } from "./types";

export type PresentViewMode = "matrix" | "brief" | "storyboard";
export type PreviewClarityMode = "matrix" | "brief";

export interface ClarityState {
  spotlightColIdx: number | null;
  baselineColIdx: number;
  diffsOnly: boolean;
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
    c.diffsOnly = !c.diffsOnly;
    return c.diffsOnly;
  }

  function applyMatrixDecorations(host: HTMLElement | null): void {
    if (!host) return;
    const state = getState();
    ensureValidIndices(state);

    // 1. Column Spotlight & Dimming
    host.querySelectorAll<HTMLElement>("[data-col-idx]:not([data-merged])").forEach((cell) => {
      const focused = c.spotlightColIdx !== null && Number(cell.dataset.colIdx) === c.spotlightColIdx;
      cell.classList.toggle("is-spotlight-col", focused);
      cell.classList.toggle("is-dimmed-col", c.spotlightColIdx !== null && !focused);
    });

    // 2. Storyboard Bridge Teal Row Highlights
    const bridgeSet = new Set(c.bridgeHighlightRows);
    host.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((tr) => {
      const cell = tr.querySelector<HTMLElement>("td[data-row-idx]");
      const idx = cell ? Number(cell.dataset.rowIdx) : -1;
      tr.classList.toggle("is-story-bridge-row", bridgeSet.has(idx));
    });

    // 3. Diffs Only Row Dimming (Apple/Stripe visual diff)
    const diffPair: [number, number] | undefined =
      c.spotlightColIdx !== null && visibleOptions(state).length >= 2
        ? [c.spotlightColIdx, c.baselineColIdx]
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

  function openSpouseModal(backdrop: HTMLElement | null): void {
    if (!backdrop) return;
    const state = getState();
    ensureValidIndices(state);
    if (c.spouseObjections.length === 0) {
      c.spouseObjections = getObjectionBank(state, c.briefHeroIdx).defaults;
    }
    const draw = () => {
      renderSpouseSheetModal(backdrop, getState(), c.briefHeroIdx, c.spouseObjections, {
        onChangeHero: (idx) => {
          c.briefHeroIdx = idx;
          draw();
        },
        onToggleObjection: (id) => {
          if (c.spouseObjections.includes(id)) {
            if (c.spouseObjections.length > 1) {
              c.spouseObjections = c.spouseObjections.filter((x) => x !== id);
            }
          } else {
            // Strictly max 2 active spouse questions (low cognitive load)
            c.spouseObjections = [...c.spouseObjections, id].slice(-2);
          }
          draw();
        },
        onExportPng: () => {
          exportSpouseSheetPng(getState(), c.briefHeroIdx, c.spouseObjections).catch(() => {});
        },
        onExportPdf: () => {
          exportSpouseSheetPdf(getState(), c.briefHeroIdx, c.spouseObjections);
        },
        onClose: () => backdrop.classList.add("hidden"),
      });
    };
    draw();
  }

  function resetOnOpenPresent(): void {
    const state = getState();
    c.spotlightColIdx = null;
    c.bridgeHighlightRows = [];
    c.briefHeroIdx = defaultHeroIdx(state);
    c.baselineColIdx = c.briefHeroIdx > 0 ? c.briefHeroIdx - 1 : 0;
    c.spouseObjections = getObjectionBank(state, c.briefHeroIdx).defaults;
    c.presentMode = "matrix";
  }

  return {
    state: c,
    toggleSpotlightColumn,
    cycleBaseline,
    clearSpotlight,
    toggleDiffsOnly,
    applyMatrixDecorations,
    renderSpotlightCard,
    renderBriefInto,
    openSpouseModal,
    resetOnOpenPresent,
    defaultHeroIdx,
  };
}

export type ClarityController = ReturnType<typeof createClarityController>;
