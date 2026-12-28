import {
  BarController,
  BarElement,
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
import {
  buildDay1LeverageData,
  buildLeverageHeadline,
  buildMedicalHeadline,
  buildMedicalInflationSeries,
  detectBestChartMode,
  resolveOptionMedicalLimit,
  type ChartModeId,
} from "./chart-modes";
import { esc } from "./html-utils";
import { resolveOptionDisplayLabels } from "./mpos-parser";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import type { OptionItem, ProposalState } from "./types";

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend,
);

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
  const lang = state.doc_lang === "bm" ? "bm" : "en";
  const isBm = lang === "bm";
  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);

  let activeOptIdx = Math.max(0, Math.min(visible.options.length - 1, initialOptIdx));
  const initialOpt = visible.options[activeOptIdx];
  let activeMode: ChartModeId = initialOpt
    ? detectBestChartMode(initialOpt, visible, activeOptIdx)
    : "day1_leverage";
  let showConservative = false;
  let activeChart: Chart<"line" | "bar", number[], string> | null = null;

  const destroyChart = () => {
    if (activeChart) {
      activeChart.destroy();
      activeChart = null;
    }
  };

  const renderModePills = (): string => {
    const modes: Array<{ id: ChartModeId; label: string }> = [
      { id: "medical_inflation", label: isBm ? "Inflasi Perubatan" : "Medical Inflation" },
      { id: "day1_leverage", label: isBm ? "Gandaan Hari 1" : "Day-1 Leverage" },
      { id: "cash_crossover", label: isBm ? "Nilai Tunai" : "Cash Value" },
    ];
    return `<div class="chart-mode-pills" role="tablist" aria-label="${isBm ? "Mod Carta" : "Chart Mode"}">
      ${modes
        .map(
          (m) =>
            `<button type="button" role="tab" aria-selected="${m.id === activeMode}" class="chart-mode-pill ${m.id === activeMode ? "is-active" : ""}" data-tl-mode="${m.id}">${esc(m.label)}</button>`,
        )
        .join("")}
    </div>`;
  };

  const renderOptionSwitcher = (): string =>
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

  const bindCommonEvents = () => {
    container.querySelectorAll<HTMLButtonElement>("[data-tl-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.tlMode as ChartModeId;
        if (nextMode && nextMode !== activeMode) {
          activeMode = nextMode;
          render();
        }
      });
    });
    container.querySelectorAll<HTMLButtonElement>("[data-tl-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeOptIdx = Number(btn.dataset.tlOpt) || 0;
        render();
      });
    });
  };

  const renderMedicalMode = (opt: OptionItem) => {
    const medInfo = resolveOptionMedicalLimit(opt, visible, activeOptIdx);
    const medSeries = buildMedicalInflationSeries(medInfo.limitMyr, 100000, 12, 15);
    const headline = buildMedicalHeadline(medSeries, lang);
    const planLimitDisplay =
      medInfo.limitMyr > 0
        ? `${medInfo.limitLabel}${medInfo.noLifetimeLimit ? (isBm ? " · Tiada Had Seumur Hidup" : " · No Lifetime Limit") : ""}`
        : isBm
          ? "Tiada Kad Perubatan"
          : "No Medical Card";

    container.innerHTML = `<section class="timeline-chart-card">
      <div class="timeline-head">
        <div>
          <div class="timeline-kicker">${isBm ? "UNJURAN INFLASI PERUBATAN · ILUSTRASI 12%/THN" : "MEDICAL INFLATION · ILLUSTRATIVE 12%/YR"}</div>
          <h3 class="chart-takeaway-headline">${esc(headline)}</h3>
        </div>
        <div class="timeline-head-controls">${renderOptionSwitcher()}</div>
      </div>

      ${renderModePills()}

      <div class="timeline-readout chart-leverage-readout">
        <div class="timeline-metric">
          <span class="timeline-metric-lbl">${isBm ? "Unjuran Bil Tahun 10" : "Year-10 Projected Bill"}</span>
          <strong class="timeline-metric-val">${esc(fmtRm(medSeries.year10Bill))}</strong>
        </div>
        <div class="timeline-metric">
          <span class="timeline-metric-lbl">${isBm ? "Kad Syarikat Biasa" : "Typical Company Card"}</span>
          <strong class="timeline-metric-val">${esc(fmtRm(medSeries.companyCardLimit))}</strong>
        </div>
        <div class="timeline-metric is-highlight">
          <span class="timeline-metric-lbl">${isBm ? "Had Tahunan Pelan Anda" : "Your Plan Annual Limit"}</span>
          <strong class="timeline-metric-val">${esc(planLimitDisplay)}</strong>
        </div>
      </div>

      <div class="timeline-canvas-wrap">
        <canvas data-tl-canvas></canvas>
      </div>

      <p class="timeline-footnote">${
        isBm
          ? "Unjuran ilustrasi inflasi perubatan 12%/thn (kadar pasaran Malaysia 2026 sekitar 15%-16%). Bil hospital sebenar berbeza."
          : "Illustrative 12%/yr medical inflation projection (Malaysia 2026 headline ~15%-16%). Actual hospital bills vary."
      }</p>
    </section>`;

    const canvas = container.querySelector<HTMLCanvasElement>("[data-tl-canvas]");
    if (canvas) {
      const labels = medSeries.years.map((y) => (isBm ? `Thn ${y}` : `Yr ${y}`));
      activeChart = new Chart<"line", number[], string>(canvas, {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: isBm ? "Unjuran Bil Hospital (12%/thn)" : "Projected Hospital Bill (12%/yr)",
              data: medSeries.projectedBills,
              borderColor: "#D97706",
              backgroundColor: "rgba(217, 119, 6, 0.14)",
              borderWidth: 2.5,
              tension: 0.28,
              pointRadius: medSeries.years.map((y) => (y === 0 || y === 10 || y === 15 ? 4 : 0)),
              pointBackgroundColor: "#B45309",
              fill: true,
            },
            {
              label: isBm ? "Had Kad Syarikat Biasa (RM100k)" : "Typical RM100k Company Card",
              data: medSeries.years.map(() => medSeries.companyCardLimit),
              borderColor: "#64748B",
              backgroundColor: "transparent",
              borderDash: [6, 4],
              borderWidth: 2,
              pointRadius: 0,
              fill: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } },
            tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtRm(ctx.parsed.y ?? 0)}` } },
          },
          scales: {
            x: { ticks: { maxTicksLimit: 8, font: { size: 11 } }, grid: { display: false } },
            y: { beginAtZero: true, ticks: { font: { size: 11 }, callback: (v) => formatAxisRm(Number(v)) } },
          },
        },
      });
    }
    bindCommonEvents();
  };

  const renderLeverageMode = (opt: OptionItem) => {
    const lev = buildDay1LeverageData(opt);
    const headline = buildLeverageHeadline(lev, lang);

    container.innerHTML = `<section class="timeline-chart-card">
      <div class="timeline-head">
        <div>
          <div class="timeline-kicker">${isBm ? "GANDAAN PERLINDUNGAN HARI PERTAMA" : "DAY-1 PROTECTION LEVERAGE"}</div>
          <h3 class="chart-takeaway-headline">${esc(headline)}</h3>
        </div>
        <div class="timeline-head-controls">${renderOptionSwitcher()}</div>
      </div>

      ${renderModePills()}

      <div class="timeline-readout chart-leverage-readout">
        <div class="timeline-metric">
          <span class="timeline-metric-lbl">${isBm ? "Caruman Tahun 1" : "Year-1 Contribution"}</span>
          <strong class="timeline-metric-val">${esc(fmtRm(lev.annualContributionMyr))}</strong>
        </div>
        <div class="timeline-metric is-highlight">
          <span class="timeline-metric-lbl">${isBm ? "Dana Segera Hari Pertama" : "Day-1 Instant Estate"}</span>
          <strong class="timeline-metric-val">${esc(fmtRm(lev.day1EstateMyr))}</strong>
        </div>
        <div class="timeline-metric">
          <span class="timeline-metric-lbl">${isBm ? "Masa Menabung Sendiri" : "Manual Saving Time"}</span>
          <strong class="timeline-metric-val">${
            lev.yearsToSaveManually > 0
              ? isBm
                ? `${lev.yearsToSaveManually} Tahun`
                : `${lev.yearsToSaveManually} Years`
              : "-"
          }</strong>
        </div>
      </div>

      <div class="timeline-canvas-wrap">
        <canvas data-tl-canvas></canvas>
      </div>

      <p class="timeline-footnote">${
        isBm
          ? "Perbandingan caruman tahunan asas dengan jumlah perlindungan asas daripada Hari Pertama (tertakluk kepada terma sijil)."
          : "Compares Year-1 annual contribution against guaranteed Day-1 basic sum covered (subject to policy/certificate terms)."
      }</p>
    </section>`;

    const canvas = container.querySelector<HTMLCanvasElement>("[data-tl-canvas]");
    if (canvas) {
      activeChart = new Chart<"bar", number[], string>(canvas, {
        type: "bar",
        data: {
          labels: [
            isBm ? "Caruman Tahun 1" : "Year-1 Contribution",
            isBm ? "Perlindungan Terjamin Hari 1" : "Day-1 Guaranteed Protection",
          ],
          datasets: [
            {
              label: isBm ? "Jumlah (RM)" : "Amount (RM)",
              data: [lev.annualContributionMyr, lev.day1EstateMyr],
              backgroundColor: ["#64748B", "#0E7C66"],
              borderRadius: 8,
              barThickness: 32,
            },
          ],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: (ctx) => fmtRm(ctx.parsed.x ?? 0) } },
          },
          scales: {
            x: { beginAtZero: true, ticks: { font: { size: 11 }, callback: (v) => formatAxisRm(Number(v)) } },
            y: { ticks: { font: { size: 11.5, weight: "bold" } }, grid: { display: false } },
          },
        },
      });
    }
    bindCommonEvents();
  };

  const renderCashMode = (opt: OptionItem) => {
    const series = buildTimelineSeries(opt);
    if (!series.hasData) {
      container.innerHTML = `<section class="timeline-chart-card">
        <div class="timeline-head">
          <div>
            <div class="timeline-kicker">${isBm ? "GARIS MASA NILAI TUNAI (TIDAK DIJAMIN)" : "CASH VALUE TIMELINE (NON-GUARANTEED)"}</div>
            <h3 class="timeline-title">${isBm ? "Jumlah Caruman vs. Nilai Tunai Unjuran" : "Total Paid vs. Projected Cash Value"}</h3>
          </div>
          <div class="timeline-head-controls">${renderOptionSwitcher()}</div>
        </div>
        ${renderModePills()}
        <p class="timeline-empty">${
          isBm
            ? "Tiada jadual unjuran nilai tunai bagi opsyen ini. Pilih mod Inflasi Perubatan atau Gandaan Hari 1 di atas."
            : "No projected cash value table is available for this option. Switch to Medical Inflation or Day-1 Leverage above."
        }</p>
      </section>`;
      bindCommonEvents();
      return;
    }

    let activeIdx = pickDefaultTimelineIndex(series.points, series.crossover);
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
          ${renderOptionSwitcher()}
          <label class="timeline-toggle">
            <input type="checkbox" data-tl-conservative ${showConservative ? "checked" : ""} />
            <span>${isBm ? "Tunjuk Konservatif (Senario X)" : "Show Conservative (Scenario X)"}</span>
          </label>
        </div>
      </div>

      ${renderModePills()}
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
          (ds as ChartDataset<"line", number[]>).pointRadius = radii;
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

    bindCommonEvents();
  };

  const render = () => {
    destroyChart();
    const opt = visible.options[activeOptIdx] || {
      label: "",
      sum_covered_myr: 0,
      monthly_myr: 0,
      annual_myr: 0,
      recommended: false,
    };

    if (activeMode === "medical_inflation") {
      renderMedicalMode(opt);
    } else if (activeMode === "day1_leverage") {
      renderLeverageMode(opt);
    } else {
      renderCashMode(opt);
    }
  };

  render();
  return destroyChart;
}
