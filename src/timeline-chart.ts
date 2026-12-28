import {
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartDataset,
} from "chart.js";
import { Decimal } from "decimal.js";
import { esc } from "./html-utils";
import { resolveOptionDisplayLabels } from "./mpos-parser";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import type { OptionItem, ProposalState } from "./types";

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend);

export interface TimelinePoint { year: number; age: number; totalPaid: number; lowValue: number; highValue: number; netDeltaHigh: number; }
export interface TimelineCrossover { year: number; age: number; totalPaid: number; highValue: number; }
export interface TimelineSeries { hasData: boolean; points: TimelinePoint[]; crossover: TimelineCrossover | null; peakHighValue: number; finalTotalPaid: number; }

export function buildTimelineSeries(opt: OptionItem): TimelineSeries {
  const raw = Array.isArray(opt.all_cash_values) ? opt.all_cash_values : [];
  if (raw.length === 0) {
    return { hasData: false, points: [], crossover: null, peakHighValue: 0, finalTotalPaid: 0 };
  }

  const sorted = [...raw].sort((a, b) => Number(a.year) - Number(b.year));
  let crossover: TimelineCrossover | null = null;
  let peakHighValue = 0;

  const points: TimelinePoint[] = sorted.map((row) => {
    const totalPaid = Number(row.total_paid_myr || 0);
    const lowValue = Number(row.low_scenario_myr || 0);
    const highValue = Number(row.high_scenario_myr || 0);
    const netDeltaHigh = new Decimal(highValue).minus(totalPaid).toDecimalPlaces(2).toNumber();
    if (highValue > peakHighValue) peakHighValue = highValue;
    if (!crossover && totalPaid > 0 && highValue >= totalPaid) {
      crossover = { year: row.year, age: row.age, totalPaid, highValue };
    }
    return { year: row.year, age: row.age, totalPaid, lowValue, highValue, netDeltaHigh };
  });

  const finalTotalPaid = points[points.length - 1]?.totalPaid ?? 0;
  return { hasData: true, points, crossover, peakHighValue, finalTotalPaid };
}

export function pickDefaultTimelineIndex(points: TimelinePoint[], crossover: TimelineCrossover | null): number {
  if (points.length === 0) return 0;
  if (crossover) {
    const idx = points.findIndex((p) => p.year === crossover.year);
    if (idx >= 0) return idx;
  }
  const yr10 = points.findIndex((p) => p.year === 10);
  if (yr10 >= 0) return yr10;
  const yr20 = points.findIndex((p) => p.year === 20);
  if (yr20 >= 0) return yr20;
  return Math.floor((points.length - 1) / 2);
}

function formatAxisRm(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `RM${(val / 1_000_000).toFixed(1)}m`;
  if (abs >= 1_000) return `RM${Math.round(val / 1_000)}k`;
  return `RM${Math.round(val)}`;
}

export function mountTimelineChart(
  container: HTMLElement,
  state: ProposalState,
  initialOptIdx = 0,
): () => void {
  const visible = visibleProposal(state);
  const isBm = state.doc_lang === "bm";
  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);

  let activeOptIdx = Math.max(0, Math.min(visible.options.length - 1, initialOptIdx));
  let showConservative = false;
  let activeChart: Chart<"line", number[], string> | null = null;

  const destroyChart = () => {
    if (activeChart) {
      activeChart.destroy();
      activeChart = null;
    }
  };

  const render = () => {
    destroyChart();
    const opt = visible.options[activeOptIdx];
    const series = opt ? buildTimelineSeries(opt) : buildTimelineSeries({ label: "", sum_covered_myr: 0, monthly_myr: 0, annual_myr: 0, recommended: false });

    const switcherHtml =
      visible.options.length > 1
        ? `<div class="timeline-opt-pills" role="group" aria-label="${isBm ? "Pilih Pelan" : "Select Plan"}">
            ${visible.options
              .map(
                (o, i) =>
                  `<button type="button" class="timeline-opt-pill ${i === activeOptIdx ? "is-active" : ""}" data-tl-opt="${i}">${esc(displayLabels[i] || o.label)}</button>`,
              )
              .join("")}
          </div>`
        : "";

    if (!series.hasData) {
      container.innerHTML = `<section class="timeline-chart-card">
        <div class="timeline-head">
          <div>
            <div class="timeline-kicker">${isBm ? "GARIS MASA NILAI TUNAI (TIDAK DIJAMIN)" : "CASH VALUE TIMELINE (NON-GUARANTEED)"}</div>
            <h3 class="timeline-title">${isBm ? "Jumlah Caruman vs. Nilai Tunai Unjuran" : "Total Paid vs. Projected Cash Value"}</h3>
          </div>
          ${switcherHtml}
        </div>
        <p class="timeline-empty">${
          isBm
            ? "Tiada jadual unjuran nilai tunai bagi opsyen ini. Pilih opsyen lain atau muat naik ilustrasi MPOS yang mempunyai jadual nilai tunai."
            : "No projected cash value table is available for this option. Switch options or upload an MPOS illustration with cash value projections."
        }</p>
      </section>`;
      container.querySelectorAll<HTMLButtonElement>("[data-tl-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeOptIdx = Number(btn.dataset.tlOpt) || 0;
          render();
        });
      });
      return;
    }

    const defaultIdx = pickDefaultTimelineIndex(series.points, series.crossover);
    let activeIdx = defaultIdx;

    const crossoverHtml = series.crossover
      ? `<div class="timeline-crossover-badge">${
          isBm
            ? `Titik Pulang Modal pada Umur ${series.crossover.age} (Thn ${series.crossover.year}) · Tidak Dijamin`
            : `Crossover at Age ${series.crossover.age} (Yr ${series.crossover.year}) · Non-Guaranteed`
        }</div>`
      : "";

    const firstPt = series.points[0];
    const lastPt = series.points[series.points.length - 1];

    container.innerHTML = `<section class="timeline-chart-card">
      <div class="timeline-head">
        <div>
          <div class="timeline-kicker">${isBm ? "GARIS MASA NILAI TUNAI · TIDAK DIJAMIN" : "CASH VALUE TIMELINE · NON-GUARANTEED"}</div>
          <h3 class="timeline-title">${isBm ? "Jumlah Caruman vs. Nilai Tunai Unjuran" : "Total Paid vs. Projected Cash Value"}</h3>
        </div>
        <div class="timeline-head-controls">
          ${switcherHtml}
          <label class="timeline-toggle">
            <input type="checkbox" data-tl-conservative ${showConservative ? "checked" : ""} />
            <span>${isBm ? "Tunjuk Konservatif (Senario X)" : "Show Conservative (Scenario X)"}</span>
          </label>
        </div>
      </div>

      ${crossoverHtml}

      <div class="timeline-readout" data-tl-readout>
        <div class="timeline-metric">
          <span class="timeline-metric-lbl">${isBm ? "Umur / Tahun Sijil" : "Age / Policy Year"}</span>
          <strong class="timeline-metric-val" data-tl-age></strong>
        </div>
        <div class="timeline-metric">
          <span class="timeline-metric-lbl">${isBm ? "Jumlah Caruman Setakat Ini" : "Total Paid So Far"}</span>
          <strong class="timeline-metric-val" data-tl-paid></strong>
        </div>
        <div class="timeline-metric is-highlight">
          <span class="timeline-metric-lbl">${isBm ? "Nilai Tunai Unjuran (Tidak Dijamin)" : "Projected Cash Value (Non-Guaranteed)"}</span>
          <div class="timeline-metric-row">
            <strong class="timeline-metric-val" data-tl-val></strong>
            <span class="timeline-delta-chip" data-tl-delta></span>
          </div>
        </div>
      </div>

      <div class="timeline-canvas-wrap">
        <canvas data-tl-canvas></canvas>
      </div>

      <div class="timeline-scrubber-wrap">
        <div class="timeline-scrubber-ends">
          <span>${isBm ? `Umur ${firstPt.age} (Thn ${firstPt.year})` : `Age ${firstPt.age} (Yr ${firstPt.year})`}</span>
          <span>${isBm ? "Seret untuk semak setiap tahun" : "Drag to inspect any year"}</span>
          <span>${isBm ? `Umur ${lastPt.age} (Thn ${lastPt.year})` : `Age ${lastPt.age} (Yr ${lastPt.year})`}</span>
        </div>
        <input type="range" class="timeline-scrubber" min="0" max="${series.points.length - 1}" value="${activeIdx}" aria-label="${isBm ? "Laras umur dan tahun polisi" : "Scrub age and policy year"}" data-tl-slider />
      </div>

      <p class="timeline-trust-note">${
        isBm
          ? "Nota: Nilai serahan tahun awal (Tahun 1-10) lazimnya lebih rendah daripada jumlah caruman."
          : "Note: Early years (Year 1-10) surrender value is typically lower than total paid."
      }</p>

      <p class="timeline-footnote">${
        isBm
          ? "Nilai tunai unjuran adalah Tidak Dijamin (Senario X / Y mengikut ilustrasi MPOS)."
          : "Projected cash values are Non-Guaranteed (Scenario X / Y per MPOS illustration)."
      }</p>
    </section>`;

    const ageEl = container.querySelector<HTMLElement>("[data-tl-age]");
    const paidEl = container.querySelector<HTMLElement>("[data-tl-paid]");
    const valEl = container.querySelector<HTMLElement>("[data-tl-val]");
    const deltaEl = container.querySelector<HTMLElement>("[data-tl-delta]");
    const slider = container.querySelector<HTMLInputElement>("[data-tl-slider]");
    const canvas = container.querySelector<HTMLCanvasElement>("[data-tl-canvas]");

    const makePointRadii = (selectedIdx: number) =>
      series.points.map((pt, i) => {
        if (i === selectedIdx) return 6;
        if (series.crossover && pt.year === series.crossover.year) return 4;
        return 0;
      });

    const updateReadout = (idx: number) => {
      const pt = series.points[idx];
      if (!pt) return;
      if (ageEl) ageEl.textContent = isBm ? `Umur ${pt.age} · Tahun ${pt.year}` : `Age ${pt.age} · Year ${pt.year}`;
      if (paidEl) paidEl.textContent = fmtRm(pt.totalPaid);
      if (valEl) valEl.textContent = fmtRm(pt.highValue);
      if (deltaEl) {
        const sign = pt.netDeltaHigh >= 0 ? "+" : "-";
        deltaEl.textContent = `${sign}${fmtRm(Math.abs(pt.netDeltaHigh))}`;
        deltaEl.className = `timeline-delta-chip ${pt.netDeltaHigh >= 0 ? "is-pos" : "is-neg"}`;
      }
      if (activeChart) {
        const radii = makePointRadii(idx);
        activeChart.data.datasets.forEach((ds) => {
          ds.pointRadius = radii;
        });
        activeChart.update("none");
      }
    };

    if (canvas) {
      const labels = series.points.map((p) => (isBm ? `Umur ${p.age}` : `Age ${p.age}`));
      const datasets: ChartDataset<"line", number[]>[] = [
        {
          label: isBm ? "Jumlah Caruman" : "Total Paid",
          data: series.points.map((p) => p.totalPaid),
          borderColor: "#64748B",
          backgroundColor: "transparent",
          borderDash: [6, 4],
          borderWidth: 2,
          tension: 0.25,
          pointRadius: makePointRadii(activeIdx),
          pointBackgroundColor: "#475569",
          fill: false,
        },
        {
          label: isBm ? "Nilai Tunai Unjuran - Senario Y (Tidak Dijamin)" : "Projected Cash Value - Scenario Y (Non-Guaranteed)",
          data: series.points.map((p) => p.highValue),
          borderColor: "#0E7C66",
          backgroundColor: "rgba(14, 124, 102, 0.14)",
          borderWidth: 2.5,
          tension: 0.3,
          pointRadius: makePointRadii(activeIdx),
          pointBackgroundColor: "#0E7C66",
          fill: true,
        },
      ];
      if (showConservative) {
        datasets.push({
          label: isBm ? "Konservatif - Senario X (Tidak Dijamin)" : "Conservative - Scenario X (Non-Guaranteed)",
          data: series.points.map((p) => p.lowValue),
          borderColor: "#C5922E",
          backgroundColor: "transparent",
          borderWidth: 1.8,
          borderDash: [3, 3],
          tension: 0.3,
          pointRadius: makePointRadii(activeIdx),
          pointBackgroundColor: "#C5922E",
          fill: false,
        });
      }

      activeChart = new Chart<"line", number[], string>(canvas, {
        type: "line",
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 12, usePointStyle: false, font: { size: 11 } } },
            tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtRm(ctx.parsed.y ?? 0)}` } },
          },
          scales: {
            x: { ticks: { maxTicksLimit: 7, font: { size: 11 } }, grid: { display: false } },
            y: { beginAtZero: true, ticks: { font: { size: 11 }, callback: (v) => formatAxisRm(Number(v)) } },
          },
        },
      });
    }

    updateReadout(activeIdx);

    slider?.addEventListener("input", () => {
      activeIdx = Math.max(0, Math.min(series.points.length - 1, Number(slider.value) || 0));
      updateReadout(activeIdx);
    });

    container.querySelector<HTMLInputElement>("[data-tl-conservative]")?.addEventListener("change", (ev) => {
      showConservative = (ev.target as HTMLInputElement).checked;
      render();
    });

    container.querySelectorAll<HTMLButtonElement>("[data-tl-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeOptIdx = Number(btn.dataset.tlOpt) || 0;
        render();
      });
    });
  };

  render();
  return destroyChart;
}
