import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildTimelineSeries, pickDefaultTimelineIndex } from "../src/timeline-chart";
import type { OptionItem } from "../src/types";

function makeOption(allCashValues: OptionItem["all_cash_values"]): OptionItem {
  return {
    label: "Majestik",
    plan_name: "i-Great Majestik",
    sum_covered_myr: 100000,
    monthly_myr: 500,
    annual_myr: 6000,
    recommended: true,
    all_cash_values: allCashValues,
  };
}

describe("v4.4.0-alpha.2 Timeline Chart Series (Paid vs. Projected Cash Value)", () => {
  it("sorts unsorted all_cash_values rows ascending by year and computes crossover accurately", () => {
    const opt = makeOption([
      { year: 20, age: 50, total_paid_myr: 120000, low_scenario_myr: 108000, high_scenario_myr: 145000 },
      { year: 5, age: 35, total_paid_myr: 30000, low_scenario_myr: 18000, high_scenario_myr: 22000 },
      { year: 18, age: 48, total_paid_myr: 108000, low_scenario_myr: 95000, high_scenario_myr: 112000 },
      { year: 10, age: 40, total_paid_myr: 60000, low_scenario_myr: 45000, high_scenario_myr: 54000 },
    ]);

    const series = buildTimelineSeries(opt);
    expect(series.hasData).toBe(true);
    expect(series.points.map((p) => p.year)).toEqual([5, 10, 18, 20]);
    expect(series.crossover).toEqual({
      year: 18,
      age: 48,
      totalPaid: 108000,
      highValue: 112000,
    });
    expect(series.peakHighValue).toBe(145000);
    expect(series.finalTotalPaid).toBe(120000);
    expect(series.points[2].netDeltaHigh).toBe(4000);
  });

  it("returns crossover: null when projected cash value never reaches total paid", () => {
    const opt = makeOption([
      { year: 5, age: 35, total_paid_myr: 15000, low_scenario_myr: 4000, high_scenario_myr: 6000 },
      { year: 10, age: 40, total_paid_myr: 30000, low_scenario_myr: 12000, high_scenario_myr: 18000 },
      { year: 20, age: 50, total_paid_myr: 60000, low_scenario_myr: 25000, high_scenario_myr: 42000 },
    ]);

    const series = buildTimelineSeries(opt);
    expect(series.hasData).toBe(true);
    expect(series.crossover).toBeNull();
    expect(series.peakHighValue).toBe(42000);
    expect(series.finalTotalPaid).toBe(60000);
    // Defaults to Year 10 (index 1), not final year (index 2)
    expect(pickDefaultTimelineIndex(series.points, series.crossover)).toBe(1);
  });

  it("handles empty all_cash_values gracefully without throwing", () => {
    const empty = buildTimelineSeries(makeOption([]));
    expect(empty.hasData).toBe(false);
    expect(empty.points).toEqual([]);
    expect(empty.crossover).toBeNull();
    expect(empty.peakHighValue).toBe(0);
    expect(empty.finalTotalPaid).toBe(0);

    const missing = buildTimelineSeries(makeOption(undefined));
    expect(missing.hasData).toBe(false);
  });

  it("contains zero em dashes in src/timeline-chart.ts", () => {
    const source = readFileSync(resolve(process.cwd(), "src/timeline-chart.ts"), "utf-8");
    expect(source).not.toContain("\u2014");
  });
});
