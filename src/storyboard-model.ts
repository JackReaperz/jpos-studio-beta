import { Decimal } from "decimal.js";
import { dailyEstimate } from "./money";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import type { DocLang, OptionItem, ProposalState } from "./types";

export interface GhostOptionScale {
  index: number;
  label: string;
  monthlyMyr: number;
  dailyMyr: string;
  shieldMyr: number;
  shieldText: string;
  isHero: boolean;
  isRecommended: boolean;
  relativePct: number;
}

export interface UnfoldingLayer {
  id: string;
  badge: string;
  title: string;
  value: string;
  accent: "teal" | "amber" | "emerald" | "indigo";
  matrixRowIdx: number | null;
}

export interface TimelinePoint {
  year: number;
  age: number;
  label: string;
  primaryMyr: number;
  secondaryMyr: number;
  primaryLabel: string;
  secondaryLabel: string;
  note?: string;
}

export type TimelineMode = "cash_value" | "medical_inflation" | "horizon";

export interface StoryboardData {
  lang: DocLang;
  productLine: "takaful" | "conventional";
  clientName: string;
  clientAge: number;
  planName: string;
  paymentTerm: string;
  coverageTerm: string;
  heroIndex: number;
  heroLabel: string;
  monthlyMyr: number;
  annualMyr: number;
  dailyMyr: string;
  sumCoveredMyr: number;
  medicalLimitText: string;
  medicalLimitMyr: number;
  medicalDeductible: string;
  headlineShieldMyr: number;
  headlineShieldText: string;
  headlineShieldLabel: string;
  scaleMultiple: number;
  ghostOptions: GhostOptionScale[];
  layers: UnfoldingLayer[];
  timelineMode: TimelineMode;
  timelineTitle: string;
  timelineSubtitle: string;
  timelinePoints: TimelinePoint[];
  timelineDisclaimer: string;
  bridgeRowIndices: number[];
  advisorName: string;
}

function parseMoney(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v !== "string") return 0;
  const s = v.trim();
  if (!s || s === "-") return 0;
  const million = s.match(/([\d,.]+)\s*(?:mil|million|m\b|juta)/i);
  if (million) {
    const n = Number(million[1].replace(/,/g, ""));
    return Number.isFinite(n) ? Math.round(n * 1_000_000) : 0;
  }
  const cleaned = s.replace(/[^0-9.]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function findRowIndex(state: ProposalState, pattern: RegExp): number | null {
  const idx = state.matrix_rows.findIndex((r) => pattern.test(r.label) || pattern.test(r.section));
  return idx >= 0 ? idx : null;
}

function extractMedicalLimitText(opt: OptionItem, state: ProposalState, colIdx: number): string {
  if (opt.medical_annual_limit && opt.medical_annual_limit !== "-") return opt.medical_annual_limit;
  const idx = findRowIndex(state, /annual\s*limit|had\s*tahunan/i);
  if (idx !== null) {
    const v = state.matrix_rows[idx]?.values[colIdx];
    if (v && v !== "-") return v;
  }
  return "";
}

function extractDeductibleText(opt: OptionItem, state: ProposalState, colIdx: number): string {
  if (opt.medical_deductible && opt.medical_deductible !== "-") return opt.medical_deductible;
  const idx = findRowIndex(state, /deductible|deduktibel/i);
  if (idx !== null) {
    const v = state.matrix_rows[idx]?.values[colIdx];
    if (v && v !== "-") return v;
  }
  return "";
}

function buildTimeline(
  opt: OptionItem,
  state: ProposalState,
  clientAge: number,
  annualMyr: number,
  sumCoveredMyr: number,
  medicalLimitMyr: number,
  lang: DocLang,
): { mode: TimelineMode; title: string; subtitle: string; points: TimelinePoint[]; disclaimer: string } {
  const isBm = lang === "bm";
  const allCv = opt.all_cash_values || [];
  const proj = opt.cash_value_projection?.length ? opt.cash_value_projection : state.cash_value_projection || [];

  // Mode A: Real MPOS Cash Values
  if (allCv.length >= 2) {
    const step = allCv.length > 8 ? Math.max(1, Math.floor(allCv.length / 6)) : 1;
    const sampled = allCv.filter((_, i) => i === 0 || i === allCv.length - 1 || i % step === 0).slice(0, 7);
    return {
      mode: "cash_value",
      title: isBm ? "Garis Masa Nilai Ilustrasi" : "Your Age Timeline Curve",
      subtitle: isBm
        ? "Jumlah dibayar vs unjuran nilai tunai (tidak dijamin)"
        : "Total paid vs illustrated value across your ages",
      points: sampled.map((r) => ({
        year: r.year,
        age: r.age || clientAge + r.year,
        label: `${isBm ? "Umur" : "Age"} ${r.age || clientAge + r.year}`,
        primaryMyr: r.high_scenario_myr,
        secondaryMyr: r.total_paid_myr,
        primaryLabel: isBm ? "Ilustrasi Tinggi*" : "Illustrated High*",
        secondaryLabel: isBm ? "Jumlah Dibayar" : "Total Paid",
        note: `${isBm ? "Thn" : "Yr"} ${r.year}`,
      })),
      disclaimer: isBm
        ? "*Unjuran nilai tunai adalah ilustrasi tidak dijamin dan tertakluk kepada prestasi dana sebenar."
        : "*Projected cash values are non-guaranteed illustrations and depend on actual fund performance.",
    };
  }

  if (proj.length >= 2) {
    return {
      mode: "cash_value",
      title: isBm ? "Garis Masa Nilai Ilustrasi" : "Your Age Timeline Curve",
      subtitle: isBm
        ? "Jumlah dibayar vs unjuran nilai tunai (tidak dijamin)"
        : "Total paid vs illustrated value at key milestones",
      points: proj.map((m, idx) => {
        const yrMatch = m.milestone.match(/(\d+)/);
        const year = yrMatch ? Number(yrMatch[1]) : (idx + 1) * 10;
        const age = clientAge + year;
        return {
          year,
          age,
          label: `${isBm ? "Umur" : "Age"} ${age}`,
          primaryMyr: m.high_scenario_myr,
          secondaryMyr: m.total_paid_myr,
          primaryLabel: isBm ? "Ilustrasi Tinggi*" : "Illustrated High*",
          secondaryLabel: isBm ? "Jumlah Dibayar" : "Total Paid",
          note: m.milestone,
        };
      }),
      disclaimer: isBm
        ? "*Unjuran nilai tunai adalah ilustrasi tidak dijamin dan tertakluk kepada prestasi dana sebenar."
        : "*Projected cash values are non-guaranteed illustrations and depend on actual fund performance.",
    };
  }

  // Mode B: Medical Inflation Curve + Protection Horizon (12% MY inflation)
  if (medicalLimitMyr > 0) {
    const horizons = [0, 5, 10, 15, 20, 25];
    const baseBill = 45000; // Realistic MY private major procedure today
    return {
      mode: "medical_inflation",
      title: isBm ? "Inflasi Hospital 12% vs Perisai Anda" : "12% Medical Inflation vs Your Shield",
      subtitle: isBm
        ? "Kos rawatan swasta meningkat setiap tahun - perisai anda kekal di atas"
        : "Private hospital bills compound yearly while your shield stays ahead",
      points: horizons.map((yr) => {
        const age = clientAge + yr;
        const inflatedBill = new Decimal(baseBill).times(new Decimal(1.12).pow(yr)).round().toNumber();
        return {
          year: yr,
          age,
          label: `${isBm ? "Umur" : "Age"} ${age}`,
          primaryMyr: medicalLimitMyr,
          secondaryMyr: inflatedBill,
          primaryLabel: isBm ? "Had Tahunan Anda" : "Your Annual Limit",
          secondaryLabel: isBm ? "Anggaran Bil (+12%/thn)" : "Est. Bill (+12%/yr)",
          note: age >= 60 && age < 65 ? (isBm ? "Persaraan / 60" : "Age 60 Milestone") : yr === 0 ? (isBm ? "Hari Ini" : "Today") : `+${yr}${isBm ? "t" : "y"}`,
        };
      }),
      disclaimer: isBm
        ? "*Anggaran inflasi perubatan 12%/tahun adalah untuk ilustrasi pendidikan sahaja."
        : "*12%/year medical inflation curve is for educational illustration only.",
    };
  }

  // Mode C: Clean Protection Horizon Timeline
  const covYears = opt.coverage_term_years || 30;
  const payYears = opt.payment_term_years || covYears;
  const steps = [0, Math.round(covYears * 0.25), Math.round(covYears * 0.5), Math.min(payYears, covYears), covYears]
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .sort((a, b) => a - b);

  return {
    mode: "horizon",
    title: isBm ? "Garis Masa Perlindungan Anda" : "Your Protection Horizon",
    subtitle: isBm
      ? "Perlindungan berterusan merentas fasa utama kehidupan"
      : "Continuous protection across every milestone ahead",
    points: steps.map((yr) => {
      const age = clientAge + yr;
      const cumulativePaid = new Decimal(annualMyr).times(Math.min(yr, payYears)).round().toNumber();
      return {
        year: yr,
        age,
        label: `${isBm ? "Umur" : "Age"} ${age}`,
        primaryMyr: sumCoveredMyr,
        secondaryMyr: cumulativePaid,
        primaryLabel: isBm ? "Perlindungan" : "Protection Cover",
        secondaryLabel: isBm ? "Jumlah Bayaran" : "Cumulative Paid",
        note: yr === 0 ? (isBm ? "Mula" : "Start") : `${isBm ? "Thn" : "Yr"} ${yr}`,
      };
    }),
    disclaimer: isBm
      ? "Ilustrasi pendidikan berdasarkan terma pelan yang dinyatakan dalam sebut harga MPOS."
      : "Educational illustration based on the coverage terms parsed from your MPOS quotation.",
  };
}

export function buildStoryboardData(state: ProposalState, requestedHeroIdx?: number): StoryboardData {
  const visible = visibleProposal(state);
  const lang: DocLang = state.doc_lang === "bm" ? "bm" : "en";
  const isBm = lang === "bm";
  const isTakaful = state.product_line !== "conventional";

  const recIdx = visible.options.findIndex((o) => o.recommended);
  const heroIndex =
    typeof requestedHeroIdx === "number" && requestedHeroIdx >= 0 && requestedHeroIdx < visible.options.length
      ? requestedHeroIdx
      : recIdx >= 0
        ? recIdx
        : 0;

  const hero = visible.options[heroIndex];
  const clientName = (state.client_name || "").trim() || (isBm ? "Anda" : "You");
  const clientAge = typeof state.age === "number" && state.age > 0 ? state.age : 32;
  const planName = (hero.plan_name || state.plan_name || "Great Eastern Plan").trim();
  const monthlyMyr = parseMoney(hero.monthly_myr);
  const annualMyr = parseMoney(hero.annual_myr) || new Decimal(monthlyMyr).times(12).toDecimalPlaces(2).toNumber();
  const dailyMyr = dailyEstimate(annualMyr) || "0.00";
  const sumCoveredMyr = parseMoney(hero.sum_covered_myr);
  const medicalLimitText = extractMedicalLimitText(hero, visible, heroIndex);
  const medicalLimitMyr = parseMoney(medicalLimitText);
  const medicalDeductible = extractDeductibleText(hero, visible, heroIndex);

  const useMedicalHeadline = medicalLimitMyr > sumCoveredMyr && medicalLimitMyr > 0;
  const headlineShieldMyr = useMedicalHeadline ? medicalLimitMyr : sumCoveredMyr || medicalLimitMyr;
  const headlineShieldText = useMedicalHeadline ? medicalLimitText : fmtRm(headlineShieldMyr);
  const headlineShieldLabel = useMedicalHeadline
    ? isBm
      ? "Had Perubatan Tahunan"
      : "Annual Medical Shield"
    : isTakaful
      ? isBm
        ? "Dana Perlindungan Hibah"
        : "Takaful Protection Shield"
      : isBm
        ? "Dana Perlindungan Keluarga"
        : "Family Protection Shield";

  const dailyNum = Number(dailyMyr) || 1;
  const scaleMultiple = headlineShieldMyr > 0 ? Math.round(headlineShieldMyr / dailyNum) : 0;

  // Tasteful ghost comparisons across all visible options
  const rawOptionShields = visible.options.map((o, i) => {
    const sc = parseMoney(o.sum_covered_myr);
    const ml = parseMoney(extractMedicalLimitText(o, visible, i));
    return Math.max(sc, ml, parseMoney(o.monthly_myr));
  });
  const maxShield = Math.max(1, ...rawOptionShields);

  const ghostOptions: GhostOptionScale[] = visible.options.map((o, i) => {
    const m = parseMoney(o.monthly_myr);
    const a = parseMoney(o.annual_myr) || m * 12;
    const sc = parseMoney(o.sum_covered_myr);
    const mlText = extractMedicalLimitText(o, visible, i);
    const ml = parseMoney(mlText);
    const val = useMedicalHeadline && ml > 0 ? ml : sc || ml;
    return {
      index: i,
      label: o.label,
      monthlyMyr: m,
      dailyMyr: dailyEstimate(a) || "0.00",
      shieldMyr: val,
      shieldText: useMedicalHeadline && mlText ? mlText : fmtRm(val),
      isHero: i === heroIndex,
      isRecommended: o.recommended,
      relativePct: Math.max(18, Math.round((rawOptionShields[i] / maxShield) * 100)),
    };
  });

  // Scene 3: Unfolding Layers directly from parsed MPOS data + matrix row indices for Scene 5 Bridge
  const layers: UnfoldingLayer[] = [];
  const bridgeRowSet = new Set<number>();

  const deathRowIdx = findRowIndex(visible, /death|tpd|sum\s*covered|kematian|hilang\s*upaya/i);
  if (sumCoveredMyr > 0) {
    if (deathRowIdx !== null) bridgeRowSet.add(deathRowIdx);
    layers.push({
      id: "base-cover",
      badge: isTakaful ? (isBm ? "LAPISAN 1 · HIBAH" : "LAYER 1 · HIBAH") : isBm ? "LAPISAN 1 · ASAS" : "LAYER 1 · BASE",
      title: isTakaful
        ? isBm
          ? "Perlindungan Nyawa & TPD"
          : "Life & TPD Protection"
        : isBm
          ? "Perlindungan Asas & TPD"
          : "Basic Sum Assured & TPD",
      value: fmtRm(sumCoveredMyr),
      accent: "teal",
      matrixRowIdx: deathRowIdx,
    });
  }

  const medRowIdx = findRowIndex(visible, /annual\s*limit|had\s*tahunan/i);
  const dedRowIdx = findRowIndex(visible, /deductible|deduktibel/i);
  if (medicalLimitText) {
    if (medRowIdx !== null) bridgeRowSet.add(medRowIdx);
    if (dedRowIdx !== null) bridgeRowSet.add(dedRowIdx);
    layers.push({
      id: "medical-shield",
      badge: isBm ? "LAPISAN 2 · PERUBATAN" : "LAYER 2 · MEDICAL",
      title: isBm ? "Perisai Hospital Swasta" : "Private Hospital Shield",
      value: medicalDeductible ? `${medicalLimitText} · ${medicalDeductible}` : medicalLimitText,
      accent: "emerald",
      matrixRowIdx: medRowIdx,
    });
  }

  // Add up to 2 additional meaningful protection/rider rows from the matrix
  const extraAccents: Array<"amber" | "indigo"> = ["amber", "indigo"];
  let extraCount = 0;
  visible.matrix_rows.forEach((row, idx) => {
    if (extraCount >= 2) return;
    if (bridgeRowSet.has(idx)) return;
    if (/plan\s*overview|cash\s*value|nilai\s*tunai|scenario/i.test(row.section)) return;
    const val = row.values[heroIndex];
    if (!val || val === "-" || /^n\/a$/i.test(val.trim())) return;
    bridgeRowSet.add(idx);
    layers.push({
      id: `layer-row-${idx}`,
      badge: `${isBm ? "LAPISAN" : "LAYER"} ${layers.length + 1}`,
      title: row.label,
      value: val,
      accent: extraAccents[extraCount % extraAccents.length],
      matrixRowIdx: idx,
    });
    extraCount++;
  });

  // Also tag cash-value rows in bridgeRowSet so Scene 5 highlights them too
  visible.matrix_rows.forEach((row, idx) => {
    if (/cash\s*value|nilai\s*tunai|scenario/i.test(row.section)) {
      bridgeRowSet.add(idx);
    }
  });

  const timeline = buildTimeline(hero, visible, clientAge, annualMyr, sumCoveredMyr, medicalLimitMyr, lang);

  return {
    lang,
    productLine: isTakaful ? "takaful" : "conventional",
    clientName,
    clientAge,
    planName,
    paymentTerm: hero.payment_term || state.payment_term || "",
    coverageTerm: hero.coverage_term || state.coverage_term || "",
    heroIndex,
    heroLabel: hero.label,
    monthlyMyr,
    annualMyr,
    dailyMyr,
    sumCoveredMyr,
    medicalLimitText,
    medicalLimitMyr,
    medicalDeductible,
    headlineShieldMyr,
    headlineShieldText,
    headlineShieldLabel,
    scaleMultiple,
    ghostOptions,
    layers,
    timelineMode: timeline.mode,
    timelineTitle: timeline.title,
    timelineSubtitle: timeline.subtitle,
    timelinePoints: timeline.points,
    timelineDisclaimer: timeline.disclaimer,
    bridgeRowIndices: Array.from(bridgeRowSet).sort((a, b) => a - b),
    advisorName: (state.advisor_name || "").trim() || (isBm ? "Perunding Icon Legacy" : "Icon Legacy Advisor"),
  };
}
