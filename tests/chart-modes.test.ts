import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildDay1LeverageData,
  buildLeverageHeadline,
  buildMedicalHeadline,
  buildMedicalInflationSeries,
  detectBestChartMode,
} from "../src/chart-modes";
import { SAMPLE_STATE } from "../src/sample";
import type { OptionItem, ProposalState } from "../src/types";

function makeState(planName: string, planTheme: ProposalState["plan_theme"], opt: OptionItem): ProposalState {
  return {
    ...structuredClone(SAMPLE_STATE),
    plan_name: planName,
    plan_theme: planTheme,
    options: [opt],
    matrix_rows: [],
  };
}

describe("v5.0.0-alpha.4 Smart 3-Mode Decision Charts", () => {
  it("detectBestChartMode picks medical_inflation for Evo Signature, cash_crossover for Majestik/Mega Plus, and day1_leverage for Chinta/Yaqeen/Inspirasi", () => {
    const evoOpt: OptionItem = {
      label: "Evo Signature",
      plan_name: "i-Great Evo",
      plan_theme: "signature",
      sum_covered_myr: 50000,
      monthly_myr: 320,
      annual_myr: 3840,
      medical_annual_limit: "RM2,000,000",
      recommended: true,
    };
    const evoState = makeState("i-Great Evo", "signature", evoOpt);
    expect(detectBestChartMode(evoOpt, evoState, 0)).toBe("medical_inflation");

    const majestikOpt: OptionItem = {
      label: "Majestik",
      plan_name: "i-Great Majestik",
      plan_theme: "majestik",
      sum_covered_myr: 100000,
      monthly_myr: 500,
      annual_myr: 6000,
      recommended: true,
      all_cash_values: [
        { year: 10, age: 40, total_paid_myr: 60000, low_scenario_myr: 48000, high_scenario_myr: 56000 },
        { year: 20, age: 50, total_paid_myr: 120000, low_scenario_myr: 112000, high_scenario_myr: 145000 },
      ],
    };
    const majestikState = makeState("i-Great Majestik", "majestik", majestikOpt);
    expect(detectBestChartMode(majestikOpt, majestikState, 0)).toBe("cash_crossover");

    const megaOpt: OptionItem = {
      ...majestikOpt,
      label: "Mega Plus",
      plan_name: "i-Great Mega Plus",
      plan_theme: "megaplus",
    };
    const megaState = makeState("i-Great Mega Plus", "megaplus", megaOpt);
    expect(detectBestChartMode(megaOpt, megaState, 0)).toBe("cash_crossover");

    const yaqeenOpt: OptionItem = {
      label: "Yaqeen",
      plan_name: "i-Great Yaqeen",
      plan_theme: "chinta",
      sum_covered_myr: 300000,
      monthly_myr: 180,
      annual_myr: 2160,
      recommended: true,
    };
    const yaqeenState = makeState("i-Great Yaqeen", "chinta", yaqeenOpt);
    expect(detectBestChartMode(yaqeenOpt, yaqeenState, 0)).toBe("day1_leverage");

    const inspirasiOpt: OptionItem = {
      label: "Inspirasi",
      plan_name: "i-Great Inspirasi",
      sum_covered_myr: 250000,
      monthly_myr: 160,
      annual_myr: 1920,
      recommended: true,
    };
    const inspirasiState = makeState("i-Great Inspirasi", "auto", inspirasiOpt);
    expect(detectBestChartMode(inspirasiOpt, inspirasiState, 0)).toBe("day1_leverage");
  });

  it("buildMedicalInflationSeries accurately computes Year 10 (310585) and Year 15 (547357) with Decimal", () => {
    const series = buildMedicalInflationSeries(2000000, 100000, 12, 15);
    expect(series.years).toHaveLength(16);
    expect(series.projectedBills[0]).toBe(100000);
    expect(series.year10Bill).toBe(310585);
    expect(series.year15Bill).toBe(547357);
    expect(series.companyCardLimit).toBe(100000);
    expect(series.planLimit).toBe(2000000);
    expect(series.breakevenCompanyYear).toBe(1);

    expect(buildMedicalHeadline(series, "en")).toContain("RM310,585");
    expect(buildMedicalHeadline(series, "bm")).toContain("RM310,585");
  });

  it("buildDay1LeverageData computes exact multiplier and manual saving years without dividing by zero", () => {
    const opt: OptionItem = {
      label: "Chinta",
      sum_covered_myr: 300000,
      monthly_myr: 383.33,
      annual_myr: 4600,
      recommended: true,
    };
    const lev = buildDay1LeverageData(opt);
    expect(lev.annualContributionMyr).toBe(4600);
    expect(lev.day1EstateMyr).toBe(300000);
    expect(lev.multiplier).toBe(65.2);
    expect(lev.yearsToSaveManually).toBe(66);
    expect(buildLeverageHeadline(lev, "en")).toContain("RM65.2");
    expect(buildLeverageHeadline(lev, "bm")).toContain("66 tahun");

    const zeroOpt: OptionItem = {
      label: "Empty",
      sum_covered_myr: 300000,
      monthly_myr: 0,
      annual_myr: 0,
      recommended: false,
    };
    const zeroLev = buildDay1LeverageData(zeroOpt);
    expect(zeroLev.multiplier).toBe(0);
    expect(zeroLev.yearsToSaveManually).toBe(0);
    expect(Number.isFinite(zeroLev.multiplier)).toBe(true);
  });

  it("contains zero em dashes in src/chart-modes.ts and src/timeline-chart.ts", () => {
    const modesSrc = readFileSync(resolve(process.cwd(), "src/chart-modes.ts"), "utf-8");
    const timelineSrc = readFileSync(resolve(process.cwd(), "src/timeline-chart.ts"), "utf-8");
    expect(modesSrc).not.toContain("\u2014");
    expect(timelineSrc).not.toContain("\u2014");
  });
});
