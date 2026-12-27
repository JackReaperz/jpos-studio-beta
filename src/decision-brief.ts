import { Decimal } from "decimal.js";
import { dailyEstimate } from "./money";
import { resolveOptionDisplayLabels } from "./mpos-parser";
import { fmtRm, getTerminology, visibleProposal } from "./proposal-renderer";
import type { DocLang, OptionItem, ProposalState } from "./types";

export type TakafulConceptId =
  | "medical"
  | "income_ci"
  | "family_hibah"
  | "legacy_wealth"
  | "savings_edu";

export type ObjectionId =
  | "budget_tight"
  | "company_medical"
  | "medical_enough"
  | "still_young"
  | "cash_value"
  | "claim_speed"
  | "existing_plan"
  | "claim_approval"
  | "cancel_early"
  | "shariah_regulation";

export type DiffPolarity = "good" | "bad" | "neutral";

export interface DiffRowEntry {
  rowIdx: number;
  label: string;
  fromVal: string;
  toVal: string;
  deltaText: string;
  polarity: DiffPolarity;
  kind: "cost" | "benefit" | "cash_value";
}

export interface SemanticDiffSummary {
  lang: DocLang;
  fromIdx: number;
  toIdx: number;
  fromLabel: string;
  toLabel: string;
  monthlyFromMyr: number;
  monthlyToMyr: number;
  monthlyFromStr: string;
  monthlyToStr: string;
  monthlyDeltaText: string;
  dailyDeltaText: string;
  monthlyPolarity: DiffPolarity;
  rows: DiffRowEntry[];
  allRows: DiffRowEntry[];
  hiddenSameCount: number;
}

export type MatrixRowKind = "cost" | "cash_value" | "meta" | "benefit";

export interface PlanStrengthCard {
  id: "medical" | "ci" | "family" | "accidental" | "waiver" | "cash_value";
  kicker: string;
  title: string;
  headline: string;
  oneLiner: string;
}

export interface PriorityFlowStep {
  stepNum: number;
  tag: string;
  question: string;
  actionCue: string;
}

export interface SpotlightDeltaChip {
  kind: "benefit" | "cash_value" | "cost";
  label: string;
  deltaText: string;
  tone: "positive" | "neutral" | "cost";
}

export interface SpotlightDeltaData {
  lang: DocLang;
  targetIdx: number;
  baselineIdx: number;
  targetLabel: string;
  baselineLabel: string;
  monthlyMyr: number;
  dailyStr: string;
  monthlyDiffMyr: number;
  dailyDiffStr: string;
  monthlyDeltaLabel: string;
  dailyDeltaLabel: string;
  chips: SpotlightDeltaChip[];
  sameRowCount: number;
  changingRowCount: number;
}

export interface ObjectionQA {
  id: ObjectionId;
  shortLabel: string;
  question: string;
  answer: string;
}

export interface DecisionBriefData {
  lang: DocLang;
  productLine: "takaful" | "conventional";
  clientName: string;
  clientAge: number | string;
  advisorName: string;
  agencyPhone: string;
  planName: string;
  heroIdx: number;
  heroLabel: string;
  monthlyMyr: number;
  annualMyr: number;
  dailyMyr: string;
  concepts: TakafulConceptId[];
  conceptBadges: string[];
  strengths: PlanStrengthCard[];
  flowchartTitle: string;
  flowchartSteps: PriorityFlowStep[];
  allObjections: ObjectionQA[];
  defaultObjectionIds: ObjectionId[];
  selectedObjections: ObjectionQA[];
  briefIntroLine: string;
  spouseGreeting: string;
  spouseWhyShortlisted: string;
  nextStepPrompt: string;
  disclaimer: string;
}

function noEmDash(s: string): string {
  return s.replace(/[\u2013\u2014]/g, "-");
}

function parseMoney(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v !== "string") return 0;
  const s = v.trim();
  if (!s || s === "-" || s === "\u2014" || s === "\u2013") return 0;
  const million = s.match(/([\d,.]+)\s*(?:mil|million|m\b|juta)/i);
  if (million) {
    const n = Number(million[1].replace(/,/g, ""));
    return Number.isFinite(n) ? Math.round(n * 1_000_000) : 0;
  }
  const rmMatch = s.match(/(?:RM\s*)?([\d,]+(?:\.\d+)?)/i);
  if (!rmMatch) return 0;
  const n = Number(rmMatch[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function formatCompactRm(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `RM${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}m`;
  }
  if (abs >= 10_000) {
    const val = abs / 1_000;
    return `RM${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}k`;
  }
  return fmtRm(Math.round(abs));
}

function shortRowLabel(label: string): string {
  const trimmed = noEmDash(label).trim();
  const yrMatch = trimmed.match(/^(?:Year|Tahun)\s*(\d+)\s*(?:Cash\s*Value|Nilai\s*Tunai)/i);
  if (yrMatch) return `Yr ${yrMatch[1]} CV`;
  if (/total\s*(?:contribution|premium|paid)|jumlah\s*(?:sumbangan|premium)/i.test(trimmed)) {
    return /premium/i.test(trimmed) ? "Total Premium" : "Total Contribution";
  }
  if (/waiver|pengecualian/i.test(trimmed)) return "Waiver";
  if (/accidental\s*death.*outside/i.test(trimmed)) return "Acc. Death (300%)";
  if (/accidental\s*death.*public/i.test(trimmed)) return "Acc. Death (200%)";
  if (/accidental\s*death/i.test(trimmed)) return "Acc. Death";
  if (/death.*tpd|death\s*or\s*tpd|kematian/i.test(trimmed)) return "Death / TPD";
  if (/early.*(?:ci|critical)/i.test(trimmed)) return "Early CI";
  if (/critical\s*illness|penyakit\s*kritikal|\bci\b/i.test(trimmed)) return "CI Cover";
  if (/annual\s*limit|had\s*tahunan/i.test(trimmed)) return "Annual Limit";
  if (/room.*board|bilik/i.test(trimmed)) return "Room & Board";
  return trimmed.length > 22 ? trimmed.slice(0, 20).trimEnd() + "..." : trimmed;
}

function cleanVal(v: unknown): string {
  const s = noEmDash(String(v ?? "")).trim();
  if (!s || s === "-" || s === "N/A") return "";
  return s;
}

function isIncludedVal(v: string): boolean {
  return /included|termasuk|yes|ya|✓|✔|unlimited|tiada had/i.test(v);
}

function isBooleanOnlyVal(v: string): boolean {
  const cleaned = v.replace(/[✓✔\s]/g, "").toLowerCase();
  return /^(included|termasuk|yes|ya|no|tidak|optional|pilihan|na|n\/a)$/.test(cleaned);
}

function findRowValue(state: ProposalState, colIdx: number, pattern: RegExp, exclude?: RegExp): string {
  const row = state.matrix_rows.find(
    (r) => pattern.test(r.label) && !(exclude && exclude.test(r.label)),
  );
  if (!row) return "";
  return cleanVal(row.values[colIdx]);
}

function extractMedicalText(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const direct = cleanVal(opt.medical_annual_limit);
  if (direct) return direct;
  return findRowValue(
    state,
    colIdx,
    /annual\s*limit|had\s*tahunan|medical\s*limit/i,
    /deductible|deduktibel|co-?pay|ko-?takaful/i,
  );
}

function extractRoomBoard(state: ProposalState, colIdx: number): string {
  return findRowValue(state, colIdx, /room\s*(?:&|and)?\s*board|bilik/i);
}

/**
 * Strictly extracts a monetary Critical Illness lump-sum benefit.
 * NEVER matches Waiver of Contribution / Premium (CI / TPD) rows or boolean "Included" text.
 */
export function extractCiLumpSum(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const ciRows = state.matrix_rows.filter(
    (r) =>
      !/waiver|pengecualian/i.test(r.label) &&
      /critical\s*illness|penyakit\s*kritikal|\bci\b/i.test(r.label),
  );
  for (const row of ciRows) {
    const val = cleanVal(row.values[colIdx]);
    if (!val || isBooleanOnlyVal(val)) continue;
    if (parseMoney(val) > 0) return val;
  }
  const riders = opt.riders?.length ? opt.riders : state.riders || [];
  const ciRider = riders.find(
    (r) =>
      !/waiver|pengecualian/i.test(r.name) &&
      /critical\s*illness|\bci\b|penyakit\s*kritikal|crisis/i.test(r.name),
  );
  const riderAmt = parseMoney(ciRider?.sum_covered_myr);
  if (riderAmt > 0) return fmtRm(riderAmt);
  return "";
}

function extractEarlyCiLumpSum(state: ProposalState, colIdx: number): string {
  const val = findRowValue(
    state,
    colIdx,
    /early\s*(?:lifetime\s*)?(?:ci|critical)|peringkat\s*awal/i,
    /waiver|pengecualian|cap/i,
  );
  if (!val || isBooleanOnlyVal(val) || parseMoney(val) <= 0) return "";
  return val;
}

export function extractWaiver(state: ProposalState, colIdx: number): string {
  const val = findRowValue(state, colIdx, /waiver|pengecualian/i);
  if (!val) return "";
  return isIncludedVal(val) ? val : "";
}

export function extractAccidentalDeath(
  state: ProposalState,
  colIdx: number,
): { headline: string; label: string; amount: number } | null {
  let best: { headline: string; label: string; amount: number } | null = null;
  state.matrix_rows.forEach((row) => {
    if (!/accidental\s*death|kematian\s*kemalangan|accident/i.test(row.label)) return;
    const raw = cleanVal(row.values[colIdx]);
    if (!raw) return;
    const amount = parseMoney(raw);
    if (amount <= 0) return;
    if (!best || amount > best.amount) {
      best = { headline: raw, label: row.label, amount };
    }
  });
  return best;
}

function extractDeathText(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const fromRow = findRowValue(
    state,
    colIdx,
    /(?:death|kematian|tpd|hilang\s*upaya|sum\s*(?:covered|assured))/i,
    /accidental|kemalangan|waiver|pengecualian|khairat|compassionate/i,
  );
  if (fromRow && !isBooleanOnlyVal(fromRow) && parseMoney(fromRow) > 0) return fromRow;
  const num = parseMoney(opt.sum_covered_myr);
  return num > 0 ? fmtRm(num) : "";
}

function extractCashValueHighlight(
  state: ProposalState,
  opt: OptionItem,
  colIdx: number,
): { label: string; value: string; amount: number; yearNum: number } | null {
  let best: { label: string; value: string; amount: number; yearNum: number } | null = null;
  state.matrix_rows.forEach((row) => {
    if (!/cash\s*value|nilai\s*tunai|surrender|serahan|maturity\s*value|nilai\s*matang/i.test(row.label)) {
      return;
    }
    const raw = cleanVal(row.values[colIdx]);
    if (!raw) return;
    const amount = parseMoney(raw);
    if (amount <= 0) return;
    const yrMatch = row.label.match(/(?:year|tahun)\s*(\d+)/i);
    const yearNum = yrMatch ? Number(yrMatch[1]) : 999;
    if (!best || yearNum > best.yearNum || (yearNum === best.yearNum && amount > best.amount)) {
      best = { label: noEmDash(row.label), value: raw, amount, yearNum };
    }
  });
  if (best) return best;
  const metaHigh = opt.majestik_meta?.maturity_total_high_myr;
  if (metaHigh && metaHigh > 0) {
    return {
      label: "Maturity Projection",
      value: fmtRm(metaHigh),
      amount: metaHigh,
      yearNum: 999,
    };
  }
  return null;
}

function extractPayTermShort(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const fromRow = findRowValue(state, colIdx, /term\s*of\s*(?:contribution|premium)|tempoh\s*bayaran/i);
  if (fromRow) return fromRow;
  return cleanVal(opt.payment_term || state.payment_term);
}

/**
 * Strict row classifier so Cost increases (Total Contribution, Balancer)
 * are NEVER mislabeled as Benefit gains or "smaller cushion".
 */
export function classifyMatrixRow(label: string, section = ""): MatrixRowKind {
  const l = label.trim();
  const s = section.trim();
  if (/waiver|pengecualian/i.test(l)) return "benefit";
  if (
    /cash\s*value|nilai\s*tunai|surrender|serahan|maturity\s*(?:value|booster|total)|nilai\s*matang/i.test(
      `${s} ${l}`,
    ) &&
    !/maturity\s*age|umur\s*matang|plan\s*maturity/i.test(l)
  ) {
    return "cash_value";
  }
  if (
    /total\s*(?:contribution|premium|paid)|jumlah\s*(?:sumbangan|premium|bayaran)|balancer|monthly\s*(?:contribution|premium)|annual\s*(?:contribution|premium)/i.test(
      l,
    )
  ) {
    return "cost";
  }
  if (
    /term\s*of|plan\s*maturity|maturity\s*age|tempoh|umur\s*matang|pay\s*mode|payment\s*term/i.test(l)
  ) {
    return "meta";
  }
  return "benefit";
}

export function detectPlanConcepts(state: ProposalState, heroIdx: number): TakafulConceptId[] {
  const visible = visibleProposal(state);
  const opt = visible.options[heroIdx] || visible.options[0];
  if (!opt) return ["family_hibah"];

  const concepts: TakafulConceptId[] = [];
  const planText = `${opt.plan_name || ""} ${state.plan_name || ""}`.toLowerCase();
  const medText = extractMedicalText(visible, opt, heroIdx);
  const ciText = extractCiLumpSum(visible, opt, heroIdx);
  const deathMyr = parseMoney(extractDeathText(visible, opt, heroIdx) || opt.sum_covered_myr);
  const hasCv = Boolean(extractCashValueHighlight(visible, opt, heroIdx));

  if (medText || /medi|shield|evolusi|signature|hospital/i.test(planText)) {
    concepts.push("medical");
  }
  if (ciText) {
    concepts.push("income_ci");
  }
  if (deathMyr >= 500_000 || /majestik|mega\s*plus|legacy|hibah|estate/i.test(planText)) {
    concepts.push("legacy_wealth");
  } else if (deathMyr > 0) {
    concepts.push("family_hibah");
  }
  if (hasCv || /chinta|yaqeen|nova|education|pendidikan|retire|persaraan|saving/i.test(planText)) {
    concepts.push("savings_edu");
  }
  if (!concepts.length) concepts.push("family_hibah");
  return concepts;
}

/**
 * Dynamic Top-3 Actual Plan Strengths: surfaces ONLY benefits that actually exist
 * on the quoted option. Zero "Not Included" filler cards.
 */
export function buildPlanStrengths(state: ProposalState, heroIdx: number): PlanStrengthCard[] {
  const visible = visibleProposal(state);
  const opt = visible.options[heroIdx] || visible.options[0];
  if (!opt) return [];

  const isBm = state.doc_lang === "bm";
  const isTakaful = state.product_line === "takaful";
  const payWordEn = isTakaful ? "contributions" : "premiums";
  const payWordBm = isTakaful ? "sumbangan" : "premium";

  const strengths: PlanStrengthCard[] = [];
  const medText = extractMedicalText(visible, opt, heroIdx);
  const rbText = extractRoomBoard(visible, heroIdx);
  const ciText = extractCiLumpSum(visible, opt, heroIdx);
  const earlyCiText = extractEarlyCiLumpSum(visible, heroIdx);
  const deathText = extractDeathText(visible, opt, heroIdx);
  const accDeath = extractAccidentalDeath(visible, heroIdx);
  const waiverVal = extractWaiver(visible, heroIdx);
  const cvBest = extractCashValueHighlight(visible, opt, heroIdx);
  const payTerm = extractPayTermShort(visible, opt, heroIdx);
  const limitedPayTerm = /\d+\s*(?:year|yr|tahun)/i.test(payTerm) ? payTerm : "";

  // 1. Medical Shield (only if present)
  if (medText) {
    strengths.push({
      id: "medical",
      kicker: isBm ? "PERISAI HOSPITAL" : "MEDICAL SHIELD",
      title: isBm ? "Bil Hospital Swasta" : "If Hospitalized",
      headline: medText,
      oneLiner: isBm
        ? `Had tahunan${rbText ? ` · Bilik ${rbText}` : ""} untuk lindungi simpanan keluarga.`
        : `Annual limit${rbText ? ` · ${rbText} R&B` : ""} so savings stay untouched.`,
    });
  }

  // 2. Critical Illness Lump Sum (only if real RM payout, never Waiver)
  if (ciText) {
    strengths.push({
      id: "ci",
      kicker: isBm ? "SAKIT KRITIKAL" : "CRITICAL ILLNESS",
      title: isBm ? "Ganti Gaji Pemulihan" : "If Diagnosed CI",
      headline: ciText,
      oneLiner: isBm
        ? `Tunai sekaligus${earlyCiText ? ` + CI Awal ${earlyCiText}` : ""} semasa fasa pemulihan.`
        : `Lump-sum cash${earlyCiText ? ` + Early CI ${earlyCiText}` : ""} while you recover.`,
    });
  }

  // 3. Family Hibah / Death & TPD
  if (deathText) {
    strengths.push({
      id: "family",
      kicker: isTakaful ? (isBm ? "HIBAH KELUARGA" : "HIBAH TAKAFUL") : isBm ? "PENAMAAN TERUS" : "DIRECT NOMINATION",
      title: isBm ? "Kematian / TPD" : "Death or TPD",
      headline: deathText,
      oneLiner: isTakaful
        ? isBm
          ? "Dibayar terus kepada waris dinamakan tanpa beku Faraid."
          : "Paid directly to your named beneficiary outside Faraid."
        : isBm
          ? "Dibayar terus kepada penama tanpa proses pusaka panjang."
          : "Paid directly to your nominee without lengthy probate.",
    });
  }

  // 4. Accidental Death Multiplier (e.g. i-Great Mega Plus up to 300%)
  if (accDeath && strengths.length < 3) {
    strengths.push({
      id: "accidental",
      kicker: isBm ? "KEMALANGAN" : "ACCIDENTAL DEATH",
      title: isBm ? "Pampasan Gandaan" : "Accidental Payout",
      headline: isBm ? `Hingga ${formatCompactRm(accDeath.amount)}` : `Up to ${formatCompactRm(accDeath.amount)}`,
      oneLiner: isBm
        ? `${accDeath.headline} untuk kejadian luar jangka.`
        : `${accDeath.headline} for accidental coverage.`,
    });
  }

  // 5. Waiver of Contribution / Premium (paired with Pay Term if known)
  if (waiverVal && strengths.length < 3 && !cvBest) {
    strengths.push({
      id: "waiver",
      kicker: isBm ? "PENGECUALIAN BAYARAN" : "WAIVER BENEFIT",
      title: isBm
        ? `${limitedPayTerm ? limitedPayTerm + " · " : ""}Percuma Jika CI/TPD`
        : `${limitedPayTerm ? limitedPayTerm + " · " : ""}Waived If CI/TPD`,
      headline: isBm ? "Termasuk" : "Included",
      oneLiner: isBm
        ? `Jika sakit kritikal atau TPD, ${payWordBm} masa depan dikecualikan.`
        : `Future ${payWordEn} waived automatically if diagnosed CI or TPD.`,
    });
  }

  // 6. Highest-Year Cash Value (with Waiver note when both exist!)
  if (cvBest && strengths.length < 3) {
    const shortYr = cvBest.label.match(/(?:year|tahun)\s*(\d+)/i);
    const yrTag = shortYr ? (isBm ? `Tahun ${shortYr[1]}` : `Year ${shortYr[1]}`) : cvBest.label;
    const waiverTail = waiverVal
      ? isBm
        ? ` · Termasuk Waiver ${payWordBm}.`
        : ` · Includes CI/TPD Waiver.`
      : isBm
        ? " (Unjuran, tidak dijamin)."
        : " (Projected, non-guaranteed).";
    strengths.push({
      id: "cash_value",
      kicker: isBm ? "NILAI TUNAI (TIDAK DIJAMIN)" : "CASH VALUE (NON-GUARANTEED)",
      title: waiverVal
        ? isBm
          ? `${limitedPayTerm ? limitedPayTerm + " · " : ""}${yrTag} + Waiver`
          : `${limitedPayTerm ? limitedPayTerm + " · " : ""}${yrTag} + Waiver`
        : isBm
          ? `Unjuran ${yrTag}`
          : `Projected ${yrTag}`,
      headline: cvBest.value,
      oneLiner: isBm
        ? `Anggaran tunai ${yrTag.toLowerCase()}${waiverTail}`
        : `Non-guaranteed ${yrTag.toLowerCase()} value${waiverTail}`,
    });
  }

  // Fallback for Waiver if cash value wasn't present or room remains
  if (waiverVal && strengths.length < 3 && !strengths.some((s) => s.id === "waiver")) {
    strengths.push({
      id: "waiver",
      kicker: isBm ? "PENGECUALIAN BAYARAN" : "WAIVER BENEFIT",
      title: isBm ? "Pengecualian CI / TPD" : "Waiver on CI / TPD",
      headline: isBm ? "Termasuk" : "Included",
      oneLiner: isBm
        ? `Jika sakit kritikal atau TPD, ${payWordBm} dikecualikan.`
        : `Future ${payWordEn} waived if diagnosed CI or TPD.`,
    });
  }

  return strengths.slice(0, 3);
}

/**
 * Returns row indices grouped by whether values match or differ across
 * visible columns (or an explicit [target, baseline] pair).
 */
export function getDiffRowIndices(
  state: ProposalState,
  compareCols?: [number, number],
): { identical: number[]; changing: number[] } {
  const visible = visibleProposal(state);
  const identical: number[] = [];
  const changing: number[] = [];
  if (visible.options.length < 2) {
    visible.matrix_rows.forEach((_, idx) => changing.push(idx));
    return { identical, changing };
  }

  visible.matrix_rows.forEach((row, idx) => {
    if (row.merge_same) {
      identical.push(idx);
      return;
    }
    const vals = compareCols
      ? [cleanVal(row.values[compareCols[0]]), cleanVal(row.values[compareCols[1]])]
      : visible.options.map((_, cIdx) => cleanVal(row.values[cIdx]));
    const first = vals[0];
    const allSame = vals.every((v) => v === first);
    if (allSame) identical.push(idx);
    else changing.push(idx);
  });

  return { identical, changing };
}

/**
 * Compact, low-text numeric delta engine for the Floating Spotlight Card
 * (Apple / Stripe / Wise pattern). Max 4 chips, zero prose sentences,
 * zero duplicate labels, strict Cost vs Benefit classification.
 */
export function buildSpotlightDelta(
  state: ProposalState,
  targetIdx: number,
  baselineIdx: number,
): SpotlightDeltaData | null {
  const visible = visibleProposal(state);
  if (visible.options.length === 0) return null;
  const isBm = state.doc_lang === "bm";
  const safeTarget = Math.max(0, Math.min(visible.options.length - 1, targetIdx));
  let safeBase = Math.max(0, Math.min(visible.options.length - 1, baselineIdx));
  if (visible.options.length >= 2 && safeBase === safeTarget) {
    safeBase = safeTarget === 0 ? 1 : 0;
  }

  const targetOpt = visible.options[safeTarget];
  const baseOpt = visible.options[safeBase];
  const tMonthly = Number(targetOpt.monthly_myr || 0);
  const tAnnual = Number(targetOpt.annual_myr || tMonthly * 12);
  const dailyStr = dailyEstimate(tAnnual) || "0.00";

  const bMonthly = Number(baseOpt.monthly_myr || 0);
  const bAnnual = Number(baseOpt.annual_myr || bMonthly * 12);
  const monthlyDiffMyr = new Decimal(tMonthly).minus(bMonthly).toDecimalPlaces(2).toNumber();
  const annualDiffAbs = new Decimal(tAnnual).minus(bAnnual).abs().toNumber();
  const dailyDiffAbs = dailyEstimate(annualDiffAbs > 0 ? annualDiffAbs : Math.abs(monthlyDiffMyr) * 12) || "0.00";
  const sign = monthlyDiffMyr > 0 ? "+" : monthlyDiffMyr < 0 ? "-" : "";
  const monthlyDeltaLabel =
    monthlyDiffMyr === 0
      ? isBm
        ? "Harga sama"
        : "Same price"
      : `${sign}${fmtRm(Math.abs(monthlyDiffMyr))}/${isBm ? "bln" : "mo"}`;
  const dailyDeltaLabel =
    monthlyDiffMyr === 0 ? "" : `${sign}RM${dailyDiffAbs}/${isBm ? "hari" : "day"}`;

  const benefitChips: SpotlightDeltaChip[] = [];
  const cvCandidates: Array<{ yearNum: number; chip: SpotlightDeltaChip }> = [];
  const costChips: SpotlightDeltaChip[] = [];
  let sameRowCount = 0;
  let changingRowCount = 0;

  if (visible.options.length >= 2) {
    visible.matrix_rows.forEach((row) => {
      if (row.merge_same || /\bbalancer\b/i.test(row.label)) {
        sameRowCount++;
        return;
      }
      const bVal = cleanVal(row.values[safeBase]);
      const tVal = cleanVal(row.values[safeTarget]);
      if (bVal === tVal) {
        sameRowCount++;
        return;
      }
      changingRowCount++;
      const kind = classifyMatrixRow(row.label, row.section);
      if (kind === "meta") return;

      const label = shortRowLabel(row.label);
      const bNum = parseMoney(bVal);
      const tNum = parseMoney(tVal);

      if (kind === "benefit") {
        if (!bVal && tVal) {
          benefitChips.push({
            kind: "benefit",
            label,
            deltaText: isBm ? `+Ada` : `+Included`,
            tone: "positive",
          });
        } else if (bVal && !tVal) {
          benefitChips.push({
            kind: "benefit",
            label,
            deltaText: isBm ? `-Tiada` : `-Removed`,
            tone: "neutral",
          });
        } else if (bNum > 0 && tNum > 0 && tNum !== bNum) {
          const d = tNum - bNum;
          benefitChips.push({
            kind: "benefit",
            label,
            deltaText: `${d > 0 ? "+" : "-"}${formatCompactRm(d)}`,
            tone: d > 0 ? "positive" : "neutral",
          });
        } else if (isIncludedVal(tVal) && !isIncludedVal(bVal)) {
          benefitChips.push({
            kind: "benefit",
            label,
            deltaText: isBm ? `+Termasuk` : `+Included`,
            tone: "positive",
          });
        } else if (isIncludedVal(bVal) && !isIncludedVal(tVal)) {
          benefitChips.push({
            kind: "benefit",
            label,
            deltaText: isBm ? `-Tiada` : `-None`,
            tone: "neutral",
          });
        }
        return;
      }

      if (kind === "cash_value") {
        const yrMatch = row.label.match(/(?:year|tahun)\s*(\d+)/i);
        const yearNum = yrMatch ? Number(yrMatch[1]) : 999;
        if (bNum > 0 && tNum > 0 && tNum !== bNum) {
          const d = tNum - bNum;
          const mult = tNum / bNum;
          const multStr = d > 0 && mult >= 1.25 && mult < 10 ? ` · ${mult.toFixed(1)}x` : "";
          cvCandidates.push({
            yearNum,
            chip: {
              kind: "cash_value",
              label,
              deltaText: `${d > 0 ? "+" : "-"}${formatCompactRm(d)}${multStr}`,
              tone: d > 0 ? "positive" : "neutral",
            },
          });
        } else if (!bVal && tVal) {
          cvCandidates.push({
            yearNum,
            chip: {
              kind: "cash_value",
              label,
              deltaText: `+${tVal}`,
              tone: "positive",
            },
          });
        }
        return;
      }

      if (kind === "cost") {
        if (bNum > 0 && tNum > 0 && tNum !== bNum) {
          const d = tNum - bNum;
          const text =
            d > 0
              ? `+${formatCompactRm(d)}`
              : isBm
                ? `Jimat ${formatCompactRm(d)}`
                : `Saves ${formatCompactRm(d)}`;
          costChips.push({
            kind: "cost",
            label,
            deltaText: text,
            tone: "cost",
          });
        } else if (!bVal && tVal) {
          costChips.push({
            kind: "cost",
            label,
            deltaText: tVal,
            tone: "cost",
          });
        } else if (bVal && !tVal) {
          costChips.push({
            kind: "cost",
            label,
            deltaText: isBm ? "Tiada" : "RM0",
            tone: "cost",
          });
        }
      }
    });
  }

  // Sort cash value chips newest/highest year first, keep top 1-2 to stay scannable
  cvCandidates.sort((a, b) => b.yearNum - a.yearNum);
  const topCv = cvCandidates.slice(0, benefitChips.length >= 2 ? 1 : 2).map((c) => c.chip);

  // Deduplicate by label and cap at 4 chips total: Benefits -> Cash Value -> Cost
  const seen = new Set<string>();
  const chips: SpotlightDeltaChip[] = [];
  for (const c of [...benefitChips.slice(0, 2), ...topCv, ...costChips.slice(0, 1)]) {
    if (seen.has(c.label)) continue;
    seen.add(c.label);
    chips.push(c);
    if (chips.length >= 4) break;
  }

  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
  return {
    lang: state.doc_lang ?? "en",
    targetIdx: safeTarget,
    baselineIdx: safeBase,
    targetLabel: noEmDash(displayLabels[safeTarget] || targetOpt.label),
    baselineLabel: noEmDash(displayLabels[safeBase] || baseOpt.label),
    monthlyMyr: tMonthly,
    dailyStr,
    monthlyDiffMyr,
    dailyDiffStr: dailyDiffAbs,
    monthlyDeltaLabel,
    dailyDeltaLabel,
    chips,
    sameRowCount,
    changingRowCount,
  };
}

/**
 * Customer-perspective semantic diff engine (From -> To with Green/Red polarity).
 * Price / Cost: lower = "good" (green), higher = "bad" (red).
 * Benefits / Cash Value: higher / included = "good" (green), lower / removed = "bad" (red).
 */
export function buildSemanticDiff(
  state: ProposalState,
  fromIdxInput: number,
  toIdxInput: number,
): SemanticDiffSummary | null {
  const visible = visibleProposal(state);
  if (visible.options.length < 2) return null;
  const isBm = state.doc_lang === "bm";
  const fromIdx = Math.max(0, Math.min(visible.options.length - 1, fromIdxInput));
  let toIdx = Math.max(0, Math.min(visible.options.length - 1, toIdxInput));
  if (toIdx === fromIdx) {
    toIdx = fromIdx === 0 ? 1 : 0;
  }

  const fromOpt = visible.options[fromIdx];
  const toOpt = visible.options[toIdx];
  const monthlyFromMyr = Number(fromOpt.monthly_myr || 0);
  const monthlyToMyr = Number(toOpt.monthly_myr || 0);
  const mDiff = new Decimal(monthlyToMyr).minus(monthlyFromMyr).toDecimalPlaces(2).toNumber();
  const aFrom = Number(fromOpt.annual_myr || monthlyFromMyr * 12);
  const aTo = Number(toOpt.annual_myr || monthlyToMyr * 12);
  const aDiffAbs = new Decimal(aTo).minus(aFrom).abs().toNumber();
  const dAbs = dailyEstimate(aDiffAbs > 0 ? aDiffAbs : Math.abs(mDiff) * 12) || "0.00";

  const monthlyPolarity: DiffPolarity = mDiff < 0 ? "good" : mDiff > 0 ? "bad" : "neutral";
  const mSign = mDiff > 0 ? "+" : mDiff < 0 ? "-" : "";
  const monthlyDeltaText =
    mDiff === 0
      ? isBm
        ? "Sama"
        : "Same"
      : `${mSign}${fmtRm(Math.abs(mDiff))}/${isBm ? "bln" : "mo"}`;
  const dailyDeltaText = mDiff === 0 ? "" : `${mSign}RM${dAbs}/${isBm ? "hari" : "day"}`;

  const benefitRows: DiffRowEntry[] = [];
  const cvRows: Array<{ yearNum: number; entry: DiffRowEntry }> = [];
  const costRows: DiffRowEntry[] = [];
  let hiddenSameCount = 0;

  visible.matrix_rows.forEach((row, rowIdx) => {
    if (row.merge_same || /\bbalancer\b/i.test(row.label)) {
      hiddenSameCount++;
      return;
    }
    const fVal = cleanVal(row.values[fromIdx]);
    const tVal = cleanVal(row.values[toIdx]);
    if (fVal === tVal) {
      hiddenSameCount++;
      return;
    }
    const kind = classifyMatrixRow(row.label, row.section);
    if (kind === "meta") return;

    const label = shortRowLabel(row.label);
    const fNum = parseMoney(fVal);
    const tNum = parseMoney(tVal);
    const fromDisplay = fVal || (isBm ? "Tiada" : "None");
    const toDisplay = tVal || (isBm ? "Tiada" : "None");

    if (kind === "cost") {
      if (fNum > 0 && tNum > 0 && fNum !== tNum) {
        const d = tNum - fNum;
        costRows.push({
          rowIdx,
          label,
          fromVal: fromDisplay,
          toVal: toDisplay,
          deltaText: `${d > 0 ? "+" : "-"}${formatCompactRm(d)}`,
          polarity: d < 0 ? "good" : "bad",
          kind: "cost",
        });
      }
      return;
    }

    if (kind === "cash_value") {
      const yrMatch = row.label.match(/(?:year|tahun)\s*(\d+)/i);
      const yearNum = yrMatch ? Number(yrMatch[1]) : 999;
      if (fNum > 0 && tNum > 0 && fNum !== tNum) {
        const d = tNum - fNum;
        cvRows.push({
          yearNum,
          entry: {
            rowIdx,
            label,
            fromVal: fromDisplay,
            toVal: toDisplay,
            deltaText: `${d > 0 ? "+" : "-"}${formatCompactRm(d)}`,
            polarity: d > 0 ? "good" : "bad",
            kind: "cash_value",
          },
        });
      } else if (!fVal && tVal) {
        cvRows.push({
          yearNum,
          entry: {
            rowIdx,
            label,
            fromVal: fromDisplay,
            toVal: toDisplay,
            deltaText: `+${tVal}`,
            polarity: "good",
            kind: "cash_value",
          },
        });
      } else if (fVal && !tVal) {
        cvRows.push({
          yearNum,
          entry: {
            rowIdx,
            label,
            fromVal: fromDisplay,
            toVal: toDisplay,
            deltaText: `-${fVal}`,
            polarity: "bad",
            kind: "cash_value",
          },
        });
      }
      return;
    }

    // Benefit rows
    if (!fVal && tVal) {
      benefitRows.push({
        rowIdx,
        label,
        fromVal: fromDisplay,
        toVal: toDisplay,
        deltaText: isBm ? "+Ada" : "+Added",
        polarity: "good",
        kind: "benefit",
      });
    } else if (fVal && !tVal) {
      benefitRows.push({
        rowIdx,
        label,
        fromVal: fromDisplay,
        toVal: toDisplay,
        deltaText: isBm ? "-Tiada" : "-Removed",
        polarity: "bad",
        kind: "benefit",
      });
    } else if (fNum > 0 && tNum > 0 && fNum !== tNum) {
      const d = tNum - fNum;
      benefitRows.push({
        rowIdx,
        label,
        fromVal: fromDisplay,
        toVal: toDisplay,
        deltaText: `${d > 0 ? "+" : "-"}${formatCompactRm(d)}`,
        polarity: d > 0 ? "good" : "bad",
        kind: "benefit",
      });
    } else if (isIncludedVal(tVal) && !isIncludedVal(fVal)) {
      benefitRows.push({
        rowIdx,
        label,
        fromVal: fromDisplay,
        toVal: toDisplay,
        deltaText: isBm ? "+Termasuk" : "+Included",
        polarity: "good",
        kind: "benefit",
      });
    } else if (isIncludedVal(fVal) && !isIncludedVal(tVal)) {
      benefitRows.push({
        rowIdx,
        label,
        fromVal: fromDisplay,
        toVal: toDisplay,
        deltaText: isBm ? "-Tiada" : "-Removed",
        polarity: "bad",
        kind: "benefit",
      });
    } else {
      benefitRows.push({
        rowIdx,
        label,
        fromVal: fromDisplay,
        toVal: toDisplay,
        deltaText: isBm ? "Berbeza" : "Changed",
        polarity: "neutral",
        kind: "benefit",
      });
    }
  });

  cvRows.sort((a, b) => b.yearNum - a.yearNum);
  const allRows: DiffRowEntry[] = [...benefitRows, ...cvRows.map((x) => x.entry), ...costRows];
  const seen = new Set<string>();
  const rows: DiffRowEntry[] = [];
  for (const r of allRows) {
    if (seen.has(r.label)) continue;
    seen.add(r.label);
    rows.push(r);
    if (rows.length >= 6) break;
  }

  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
  return {
    lang: state.doc_lang ?? "en",
    fromIdx,
    toIdx,
    fromLabel: noEmDash(displayLabels[fromIdx] || fromOpt.label),
    toLabel: noEmDash(displayLabels[toIdx] || toOpt.label),
    monthlyFromMyr,
    monthlyToMyr,
    monthlyFromStr: fmtRm(monthlyFromMyr),
    monthlyToStr: fmtRm(monthlyToMyr),
    monthlyDeltaText,
    dailyDeltaText,
    monthlyPolarity,
    rows,
    allRows,
    hiddenSameCount,
  };
}

export function getObjectionBank(
  state: ProposalState,
  heroIdx: number,
): { all: ObjectionQA[]; defaults: ObjectionId[] } {
  const visible = visibleProposal(state);
  const opt = visible.options[heroIdx] || visible.options[0];
  const isBm = state.doc_lang === "bm";
  const isTakaful = state.product_line === "takaful";
  const payTerm = isTakaful ? (isBm ? "sumbangan" : "contribution") : "premium";
  const certTerm = isTakaful ? (isBm ? "sijil" : "certificate") : isBm ? "polisi" : "policy";
  const payoutTerm = isTakaful ? "Hibah Takaful" : isBm ? "Penamaan Langsung" : "Direct Nomination";
  const medText = opt ? extractMedicalText(visible, opt, heroIdx) : "";
  const concepts = detectPlanConcepts(visible, heroIdx);

  const all: ObjectionQA[] = [
    {
      id: "budget_tight",
      shortLabel: isBm ? "Bajet Ketat" : "Budget Tight",
      question: isBm ? "Kalau bajet ketat nanti macam mana?" : "What if our budget gets tight later?",
      answer: isBm
        ? `Kita boleh mula dengan opsyen selesa hari ini, dan semak semula ${certTerm} bila aliran tunai berubah.`
        : `Start with a comfortable tier today. Your ${certTerm} can be reviewed later if cashflow shifts.`,
    },
    {
      id: "company_medical",
      shortLabel: isBm ? "Kad Syarikat" : "Company Card",
      question: isBm ? "Dah ada kad syarikat - perlu sendiri?" : "We have a company card - why add one?",
      answer: isBm
        ? "Faedah syarikat tamat bila tukar kerja atau bersara. Pelan sendiri mengunci kelayakan kesihatan anda hari ini."
        : "Company cover stops when you switch jobs or retire. A personal plan locks in health eligibility now.",
    },
    {
      id: "medical_enough",
      shortLabel: isBm ? "Had Hospital" : "Hospital Limit",
      question: isBm ? "Cukup ke had untuk hospital swasta?" : "Is this enough for private hospital bills?",
      answer: medText
        ? isBm
          ? `Had tahunan ${medText} membantu tampung bil hospital swasta tanpa korek simpanan.`
          : `${medText} annual limit is sized to absorb rising private hospital bills without draining savings.`
        : isBm
          ? "Pelan ini fokus pada tunai pampasan (Hibah / Nilai Tunai). Kad perubatan boleh dipadan berasingan."
          : "This quote focuses on cash payout protection. A medical card can be paired separately if needed.",
    },
    {
      id: "still_young",
      shortLabel: isBm ? "Tunggu Dulu" : "Wait Until Later",
      question: isBm ? "Masih sihat - boleh tunggu tahun depan?" : "Still healthy - can we wait a year?",
      answer: isBm
        ? `Kadar ${payTerm} naik ikut umur, dan kita memohon dengan kesihatan hari ini, bukan sekadar bajet.`
        : `Rates rise with age next birthday, and we qualify with today's health, not just our wallet.`,
    },
    {
      id: "cash_value",
      shortLabel: isBm ? "Nilai Tunai?" : "Cash Value?",
      question: isBm ? "Adakah nilai tunai ini dijamin?" : "Is the projected cash value guaranteed?",
      answer: isBm
        ? "Tidak. Nilai tunai ILTP/ILP adalah unjuran ilustrasi tidak dijamin. Fokus utama ialah perlindungan segera."
        : "No. Investment-linked cash values are illustrative and non-guaranteed. Core value is immediate protection.",
    },
    {
      id: "claim_speed",
      shortLabel: isBm ? "Pampasan Beku?" : "Payout Speed",
      question: isBm ? "Adakah duit pampasan akan beku?" : "Will the payout get frozen in estate probate?",
      answer: isTakaful
        ? isBm
          ? `Dengan ${payoutTerm}, pampasan dibayar terus kepada penerima dinamakan tanpa melalui beku Faraid.`
          : `With ${payoutTerm}, proceeds pay directly to your named beneficiary outside Faraid estate freezes.`
        : isBm
          ? `Dengan ${payoutTerm}, pampasan dibayar terus kepada penama tanpa menunggu proses pusaka panjang.`
          : `With ${payoutTerm}, proceeds pay directly to your nominee without waiting for lengthy probate.`,
    },
    {
      id: "existing_plan",
      shortLabel: isBm ? "Sudah Ada Pelan" : "Existing Plan",
      question: isBm
        ? "Kami sudah ada pelan lama - perlu semak ke?"
        : "We already have an older plan - why review or add?",
      answer: isBm
        ? "Pelan lama mungkin masih bagus dikekalkan. Kita hanya semak jurang kos rawatan atau komitmen terkini supaya keluarga benar-benar cukup dilindungi."
        : "Good older plans should stay untouched. We simply check for gaps against today's hospital costs and commitments so nothing falls short.",
    },
    {
      id: "claim_approval",
      shortLabel: isBm ? "Proses Tuntutan" : "Claim Process",
      question: isBm
        ? "Senang ke nak tuntut bila keluarga perlukan?"
        : "Are claims actually smooth when a family needs them?",
      answer: isBm
        ? "Kuncinya ialah pengisytiharan kesihatan yang tepat dari awal. Bila semuanya jujur, proses hospital panel dan tuntutan berjalan lancar bersama bantuan perunding."
        : "Honest health disclosure up front is the key. With clean records, panel hospital admissions and claims move smoothly with your advisor handling paperwork.",
    },
    {
      id: "cancel_early",
      shortLabel: isBm ? "Batal Awal?" : "Cancel Early?",
      question: isBm
        ? "Bagaimana jika kami tukar fikiran atau berhenti awal?"
        : "What if we change our mind or stop early?",
      answer: isBm
        ? `Ada tempoh bertenang 15 hari selepas ${certTerm} diterima. Namun untuk pelan berkaitan pelaburan, penamatan awal mungkin memulangkan nilai kurang daripada jumlah dibayar.`
        : `There is a 15-day free-look period after receiving your ${certTerm}. Just note that early surrender on investment-linked plans may return less than total ${payTerm}s paid.`,
    },
    {
      id: "shariah_regulation",
      shortLabel: isTakaful ? (isBm ? "Patuh Syariah?" : "Shariah?") : isBm ? "Kawal Selia BNM" : "BNM & PIDM",
      question: isTakaful
        ? isBm
          ? "Adakah pelan ini patuh Syariah?"
          : "Is this plan Shariah-compliant?"
        : isBm
          ? "Adakah polisi ini dilindungi dan dikawal selia?"
          : "Is this policy safely regulated?",
      answer: isTakaful
        ? isBm
          ? "Ya. Great Eastern Takaful dikawal selia oleh Bank Negara Malaysia (BNM) dengan Jawatankuasa Syariah bebas berasaskan perkongsian risiko Tabarru'."
          : "Yes. Great Eastern Takaful is regulated by Bank Negara Malaysia (BNM) and overseen by an independent Shariah Committee using mutual Tabarru' risk-sharing."
        : isBm
          ? "Ya. Great Eastern Life Malaysia dilesenkan dan dikawal selia oleh Bank Negara Malaysia (BNM) serta tertakluk kepada perlindungan PIDM mengikut had ditetapkan."
          : "Yes. Great Eastern Life Malaysia is licensed and regulated by Bank Negara Malaysia (BNM) and covered under PIDM (TIPS) subject to applicable limits.",
    },
  ];

  const defaults: ObjectionId[] = concepts.includes("medical")
    ? ["company_medical", "budget_tight"]
    : concepts.includes("savings_edu")
      ? ["cash_value", "budget_tight"]
      : ["budget_tight", "claim_speed"];

  return { all, defaults };
}

function buildCompactPriorityStrip(
  state: ProposalState,
  concepts: TakafulConceptId[],
  dailyMyr: string,
): { title: string; steps: PriorityFlowStep[] } {
  const isBm = state.doc_lang === "bm";
  const hasMedical = concepts.includes("medical");
  const hasCi = concepts.includes("income_ci");
  const hasLegacy = concepts.includes("legacy_wealth") || concepts.includes("family_hibah");

  const title = isBm ? "SEMAKAN KEUTAMAAN 3 LANGKAH" : "3-STEP PRIORITY CHECK";

  const step1: PriorityFlowStep = hasMedical
    ? {
        stepNum: 1,
        tag: isBm ? "HOSPITAL" : "HOSPITAL",
        question: isBm ? "Simpanan cukup untuk bil RM50k?" : "Can savings absorb a RM50k bill?",
        actionCue: isBm ? "Tidak -> Kunci perisai hospital" : "No -> Lock medical first",
      }
    : {
        stepNum: 1,
        tag: isBm ? "BIL KELUARGA" : "FAMILY BILLS",
        question: isBm ? "Keluarga bertahan 6 bulan tanpa gaji?" : "Can family cover 6 mo without income?",
        actionCue: isBm ? "Tidak -> Kunci dana tunai" : "No -> Lock cash cushion",
      };

  const step2: PriorityFlowStep = hasCi
    ? {
        stepNum: 2,
        tag: isBm ? "PENDAPATAN" : "RECOVERY",
        question: isBm ? "Ada ganti gaji 12 bulan jika CI?" : "12 mo paycheck backup if CI hits?",
        actionCue: isBm ? "Tidak -> Tambah pelan CI" : "No -> Protect income",
      }
    : hasLegacy
      ? {
          stepNum: 2,
          tag: isBm ? "WARISAN / HUTANG" : "DEBT & LEGACY",
          question: isBm ? "Hutang selesai & tunai segera tersedia?" : "Loans cleared & fast family cash?",
          actionCue: isBm ? "Tidak -> Kunci Hibah/perlindungan" : "No -> Lock legacy shield",
        }
      : {
          stepNum: 2,
          tag: isBm ? "MATLAMAT" : "MILESTONE",
          question: isBm ? "Tabung pendidikan / persaraan terkawal?" : "Education / retirement fund ring-fenced?",
          actionCue: isBm ? "Tidak -> Asingkan simpanan" : "No -> Ring-fence a fund",
        };

  const step3: PriorityFlowStep = {
    stepNum: 3,
    tag: isBm ? "BAJET" : "BUDGET",
    question: isBm ? `Selesa RM${dailyMyr}/hari sekarang?` : `Comfortable at ~RM${dailyMyr}/day?`,
    actionCue: isBm ? "Tidak -> Mula opsyen asas" : "No -> Start smaller tier",
  };

  return { title, steps: [step1, step2, step3] };
}

export function buildDecisionBrief(
  state: ProposalState,
  heroIdxInput?: number,
  selectedObjectionIds?: ObjectionId[],
): DecisionBriefData {
  const visible = visibleProposal(state);
  const isBm = state.doc_lang === "bm";
  const isTakaful = state.product_line === "takaful";
  const terms = getTerminology(state.product_line);

  const recIdx = visible.options.findIndex((o) => o.recommended);
  const defaultHero = recIdx >= 0 ? recIdx : 0;
  const heroIdx =
    typeof heroIdxInput === "number" && heroIdxInput >= 0 && heroIdxInput < visible.options.length
      ? heroIdxInput
      : defaultHero;
  const hero = visible.options[heroIdx] || visible.options[0];
  const monthlyMyr = Number(hero?.monthly_myr || 0);
  const annualMyr = Number(hero?.annual_myr || monthlyMyr * 12);
  const dailyMyr = dailyEstimate(annualMyr) || "0.00";

  const concepts = detectPlanConcepts(visible, heroIdx);
  const badgeMap: Record<TakafulConceptId, { en: string; bm: string }> = {
    medical: { en: "Medical", bm: "Perubatan" },
    income_ci: { en: "Income / CI", bm: "Pendapatan / CI" },
    family_hibah: { en: isTakaful ? "Family Hibah" : "Family Cover", bm: isTakaful ? "Hibah Keluarga" : "Perlindungan" },
    legacy_wealth: { en: isTakaful ? "Legacy Hibah" : "Legacy", bm: isTakaful ? "Warisan Hibah" : "Warisan" },
    savings_edu: { en: "Cash Value", bm: "Nilai Tunai" },
  };
  const conceptBadges = concepts.map((c) => (isBm ? badgeMap[c].bm : badgeMap[c].en));

  const strengths = buildPlanStrengths(visible, heroIdx);
  const flowchart = buildCompactPriorityStrip(visible, concepts, dailyMyr);
  const bank = getObjectionBank(visible, heroIdx);
  const chosenIds =
    selectedObjectionIds && selectedObjectionIds.length > 0 ? selectedObjectionIds : bank.defaults;
  const selectedObjections = chosenIds
    .map((id) => bank.all.find((o) => o.id === id))
    .filter((o): o is ObjectionQA => Boolean(o))
    .slice(0, 4);

  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
  const advisorShort = noEmDash(state.advisor_name || (isBm ? "Perunding" : "Advisor"));
  const clientSafe = noEmDash(state.client_name || (isBm ? "Pelanggan" : "Client"));
  const planSafe = noEmDash(hero?.plan_name || state.plan_name || "Great Eastern Plan");
  const heroLabelSafe = noEmDash(displayLabels[heroIdx] || hero?.label || "Plan 1");
  const optLabels = displayLabels
    .slice(0, 3)
    .map((lbl) => noEmDash(lbl))
    .join(" / ");
  const briefIntroLine = isBm
    ? `Jika ujian berlaku esok, ini cara ${planSafe} melindungi ${clientSafe} dan keluarga.`
    : `If life interrupts tomorrow, here is how ${planSafe} steps in for ${clientSafe}.`;
  const spouseGreeting = isBm
    ? `Hai - ${clientSafe} dan saya telah menyemak beberapa pilihan hari ini untuk melindungi keluarga. Ini ringkasan 1 minit tentang pilihan yang disenarai pendek supaya anda berdua boleh berbincang dengan tenang.`
    : `Hi - ${clientSafe} and I walked through a few options today to protect the household. Here is a 1-minute summary of what was shortlisted and why, so you both can decide comfortably together.`;
  const topStrength = strengths[0];
  const strengthLabelMap: Record<PlanStrengthCard["id"], { en: string; bm: string }> = {
    medical: { en: "medical protection", bm: "perlindungan perubatan" },
    ci: { en: "Critical Illness protection", bm: "perlindungan Penyakit Kritikal" },
    family: { en: isTakaful ? "Hibah family protection" : "family protection", bm: isTakaful ? "perlindungan Hibah keluarga" : "perlindungan keluarga" },
    accidental: { en: "accidental protection", bm: "perlindungan kemalangan" },
    waiver: { en: "contribution waiver protection", bm: "perlindungan pengecualian bayaran" },
    cash_value: { en: "long-term cash value", bm: "nilai tunai jangka panjang" },
  };
  const primaryHighlight = topStrength
    ? isBm
      ? `${strengthLabelMap[topStrength.id].bm} (${topStrength.headline})`
      : `${topStrength.headline} ${strengthLabelMap[topStrength.id].en}`
    : isBm
      ? "perlindungan asas keluarga"
      : "core family protection";
  const spouseWhyShortlisted = isBm
    ? `Disenarai pendek: ${heroLabelSafe} pada RM${dailyMyr}/hari (${fmtRm(monthlyMyr)}/bln) untuk mengunci ${primaryHighlight} dengan selesa mengikut aliran tunai bulanan.`
    : `Shortlisted ${heroLabelSafe} at RM${dailyMyr}/day (${fmtRm(monthlyMyr)}/mo) to lock ${primaryHighlight} comfortably within monthly cashflow.`;
  const nextStepPrompt = isBm
    ? `Balas ${optLabels || "pilihan anda"} atau hantar 1 soalan kepada ${advisorShort} bila-bila masa - tiada tekanan.`
    : `Reply ${optLabels || "your preferred option"}, or send ${advisorShort} 1 question anytime - zero pressure.`;

  const disclaimer = noEmDash(
    isBm
      ? `Ilustrasi oleh ${advisorShort} (${terms.operator}). Tertakluk pengunderaitan & PDS rasmi. Nilai tunai ILTP/ILP tidak dijamin.`
      : `Illustration by ${advisorShort} (${terms.operator}). Subject to underwriting & official PDS. Projected ILTP/ILP cash values are non-guaranteed.`,
  );

  return {
    lang: state.doc_lang ?? "en",
    productLine: state.product_line,
    clientName: clientSafe,
    clientAge: state.age ?? "",
    advisorName: advisorShort,
    agencyPhone: noEmDash(state.agency_phone || ""),
    planName: planSafe,
    heroIdx,
    heroLabel: heroLabelSafe,
    monthlyMyr,
    annualMyr,
    dailyMyr,
    concepts,
    conceptBadges,
    strengths,
    flowchartTitle: flowchart.title,
    flowchartSteps: flowchart.steps,
    allObjections: bank.all,
    defaultObjectionIds: bank.defaults,
    selectedObjections,
    briefIntroLine,
    spouseGreeting,
    spouseWhyShortlisted,
    nextStepPrompt,
    disclaimer,
  };
}
