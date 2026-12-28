import { Decimal } from "decimal.js";
import { parseMoney } from "./money";
import { fmtRm } from "./proposal-renderer";
import type { DocLang, OptionItem, ProposalState } from "./types";

export type ChartModeId = "medical_inflation" | "day1_leverage" | "cash_crossover";

export interface MedicalLimitInfo {
  limitMyr: number;
  limitLabel: string;
  noLifetimeLimit: boolean;
}

export interface MedicalInflationSeries {
  years: number[];
  projectedBills: number[];
  companyCardLimit: number;
  planLimit: number;
  year10Bill: number;
  year15Bill: number;
  breakevenCompanyYear: number | null;
  baseBillMyr: number;
  ratePct: number;
}

export interface Day1LeverageData {
  annualContributionMyr: number;
  day1EstateMyr: number;
  multiplier: number;
  yearsToSaveManually: number;
}

export function resolveOptionMedicalLimit(
  opt: OptionItem,
  state: ProposalState,
  optIdx: number,
): MedicalLimitInfo {
  const planText = `${opt.plan_name || ""} ${state.plan_name || ""}`.toLowerCase();
  const theme = opt.plan_theme || state.plan_theme;
  const noLifetimeLimit =
    theme === "signature" ||
    theme === "evolusi" ||
    /signature|evolusi/i.test(planText);

  let rawLimit = String(opt.medical_annual_limit || "").trim();
  if (!rawLimit || rawLimit === "-") {
    const row = state.matrix_rows.find((r) => /annual\s*limit|had\s*tahunan/i.test(r.label));
    if (row) {
      const cell = String(row.values[optIdx] || "").trim();
      if (cell && cell !== "-") {
        rawLimit = cell.split("\n")[0].trim();
      }
    }
  }

  const limitMyr = parseMoney(rawLimit);
  if (limitMyr > 0) {
    return {
      limitMyr,
      limitLabel: fmtRm(limitMyr),
      noLifetimeLimit,
    };
  }

  return {
    limitMyr: 0,
    limitLabel: "-",
    noLifetimeLimit: false,
  };
}

export function detectBestChartMode(
  opt: OptionItem,
  state: ProposalState,
  optIdx: number,
): ChartModeId {
  const planText = `${opt.plan_name || ""} ${state.plan_name || ""}`.toLowerCase();
  const theme = opt.plan_theme || state.plan_theme;
  const hasCashValues = (opt.all_cash_values?.length ?? 0) > 0;

  const isWealthPlan =
    theme === "majestik" ||
    theme === "nova" ||
    theme === "megaplus" ||
    /majestik|nova|mega\s*plus/i.test(planText);

  if (isWealthPlan && hasCashValues) {
    return "cash_crossover";
  }

  const medInfo = resolveOptionMedicalLimit(opt, state, optIdx);
  const isMedicalTheme = theme === "signature" || theme === "evolusi" || theme === "shield";
  if (medInfo.limitMyr > 0 || (isMedicalTheme && /medi|signature|evolusi|shield/i.test(planText))) {
    return "medical_inflation";
  }

  return "day1_leverage";
}

export function buildMedicalInflationSeries(
  annualLimitMyr: number,
  baseBillMyr = 100000,
  ratePct = 12,
  years = 15,
): MedicalInflationSeries {
  const totalYears = Math.max(1, Math.round(years));
  const companyCardLimit = 100000;
  const planLimit = Math.max(0, Number(annualLimitMyr) || 0);
  const baseDec = new Decimal(Math.max(0, baseBillMyr));
  const factor = new Decimal(1).plus(new Decimal(ratePct).div(100));

  const yearList: number[] = [];
  const projectedBills: number[] = [];
  let breakevenCompanyYear: number | null = null;

  for (let y = 0; y <= totalYears; y++) {
    const bill = baseDec.mul(factor.pow(y)).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
    yearList.push(y);
    projectedBills.push(bill);
    if (breakevenCompanyYear === null && bill > companyCardLimit) {
      breakevenCompanyYear = y;
    }
  }

  const year10Bill = projectedBills[Math.min(10, totalYears)] ?? projectedBills[projectedBills.length - 1];
  const year15Bill = projectedBills[Math.min(15, totalYears)] ?? projectedBills[projectedBills.length - 1];

  return {
    years: yearList,
    projectedBills,
    companyCardLimit,
    planLimit,
    year10Bill,
    year15Bill,
    breakevenCompanyYear,
    baseBillMyr,
    ratePct,
  };
}

export function buildMedicalHeadline(data: MedicalInflationSeries, lang: DocLang): string {
  if (lang === "bm") {
    return `Pada inflasi perubatan ${data.ratePct}%/thn, bil ${fmtRm(data.baseBillMyr)} mencecah ${fmtRm(data.year10Bill)} dalam 10 tahun`;
  }
  return `At ${data.ratePct}%/yr medical inflation, a ${fmtRm(data.baseBillMyr)} bill hits ${fmtRm(data.year10Bill)} in 10 years`;
}

export function buildDay1LeverageData(opt: OptionItem): Day1LeverageData {
  const annualRaw = parseMoney(opt.annual_myr);
  const monthlyRaw = parseMoney(opt.monthly_myr);
  const annualContributionMyr =
    annualRaw > 0
      ? annualRaw
      : monthlyRaw > 0
        ? new Decimal(monthlyRaw).mul(12).toDecimalPlaces(2).toNumber()
        : 0;
  const day1EstateMyr = parseMoney(opt.sum_covered_myr);

  if (annualContributionMyr <= 0 || day1EstateMyr <= 0) {
    return {
      annualContributionMyr,
      day1EstateMyr,
      multiplier: 0,
      yearsToSaveManually: 0,
    };
  }

  const ratio = new Decimal(day1EstateMyr).div(annualContributionMyr);
  return {
    annualContributionMyr,
    day1EstateMyr,
    multiplier: ratio.toDecimalPlaces(1).toNumber(),
    yearsToSaveManually: ratio.ceil().toNumber(),
  };
}

export function buildLeverageHeadline(data: Day1LeverageData, lang: DocLang): string {
  if (data.multiplier <= 0) {
    return lang === "bm"
      ? "Perlindungan terjamin Hari Pertama berbanding caruman Tahun 1"
      : "Day-1 guaranteed protection compared against Year-1 contribution";
  }
  const multLabel = Number.isInteger(data.multiplier) ? data.multiplier.toFixed(0) : data.multiplier.toFixed(1);
  if (lang === "bm") {
    return `RM1/thn membuka RM${multLabel} perlindungan keluarga Hari Pertama (berbanding ${data.yearsToSaveManually} tahun menabung sendiri)`;
  }
  return `RM1/yr unlocks RM${multLabel} of Day-1 family protection (vs. ${data.yearsToSaveManually} years to save manually)`;
}
