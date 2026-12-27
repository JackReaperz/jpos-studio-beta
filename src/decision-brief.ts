import { Decimal } from "decimal.js";
import { dailyEstimate } from "./money";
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
  | "claim_speed";

export interface LifeOutcomeCard {
  id: "hospital" | "ci" | "family";
  kicker: string;
  title: string;
  headline: string;
  detail: string;
  isCovered: boolean;
}

export interface PriorityFlowStep {
  stepNum: number;
  tag: string;
  question: string;
  ifNo: string;
  ifYes: string;
}

export interface GapUpgradeItem {
  label: string;
  fromVal: string;
  toVal: string;
  summary: string;
}

export interface OptionGapComparison {
  leftIdx: number;
  rightIdx: number;
  leftLabel: string;
  rightLabel: string;
  cheaperIdx: number;
  higherIdx: number;
  cheaperLabel: string;
  higherLabel: string;
  monthlyDiffMyr: number;
  dailyDiffStr: string;
  gains: GapUpgradeItem[];
  giveUps: string[];
  sameCount: number;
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
  outcomes: LifeOutcomeCard[];
  flowchartTitle: string;
  flowchartSubtitle: string;
  flowchartSteps: PriorityFlowStep[];
  runnerUpGap: OptionGapComparison | null;
  allObjections: ObjectionQA[];
  defaultObjectionIds: ObjectionId[];
  selectedObjections: ObjectionQA[];
  disclaimer: string;
}

function parseMoney(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v !== "string") return 0;
  const s = v.trim();
  if (!s || s === "-" || s === "—") return 0;
  const million = s.match(/([\d,.]+)\s*(?:mil|million|m\b|juta)/i);
  if (million) {
    const n = Number(million[1].replace(/,/g, ""));
    return Number.isFinite(n) ? Math.round(n * 1_000_000) : 0;
  }
  const cleaned = s.replace(/[^0-9.]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function cleanVal(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s || s === "-" || s === "—" || s === "N/A") return "";
  return s;
}

function isIncludedVal(v: string): boolean {
  return /included|termasuk|yes|ya|✓|✔|unlimited|tiada had/i.test(v);
}

function findRowValue(state: ProposalState, colIdx: number, pattern: RegExp): string {
  const row = state.matrix_rows.find((r) => pattern.test(r.label));
  if (!row) return "";
  return cleanVal(row.values[colIdx]);
}

function extractMedicalText(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const direct = cleanVal(opt.medical_annual_limit);
  if (direct) return direct;
  return findRowValue(state, colIdx, /annual\s*limit|had\s*tahunan|medical|perubatan/i);
}

function extractRoomBoard(state: ProposalState, colIdx: number): string {
  return findRowValue(state, colIdx, /room\s*(?:&|and)?\s*board|bilik/i);
}

function extractCiText(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const fromRow = findRowValue(state, colIdx, /critical\s*illness|penyakit\s*kritikal|\bci\b/i);
  if (fromRow) return fromRow;
  const riders = opt.riders?.length ? opt.riders : state.riders || [];
  const ci = riders.find((r) => /critical\s*illness|\bci\b|penyakit\s*kritikal|crisis/i.test(r.name));
  return ci?.sum_covered_myr ? fmtRm(ci.sum_covered_myr) : "";
}

function extractEarlyCiText(state: ProposalState, colIdx: number): string {
  return findRowValue(state, colIdx, /early\s*(?:lifetime\s*)?ci|awal|peringkat\s*awal/i);
}

function extractWaiverText(state: ProposalState, colIdx: number): string {
  return findRowValue(state, colIdx, /waiver|pengecualian/i);
}

function extractDeathText(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const fromRow = findRowValue(state, colIdx, /death|kematian|tpd|hilang\s*upaya|sum\s*(?:covered|assured)/i);
  if (fromRow) return fromRow;
  const num = parseMoney(opt.sum_covered_myr);
  return num > 0 ? fmtRm(num) : "";
}

function extractCashValueText(state: ProposalState, colIdx: number): string {
  const rows = state.matrix_rows.filter((r) => /cash\s*value|nilai\s*tunai|year\s*\d+|tahun\s*\d+/i.test(r.label));
  if (!rows.length) return "";
  const last = rows[rows.length - 1];
  const val = cleanVal(last.values[colIdx]);
  return val ? `${last.label}: ${val}` : "";
}

export function detectPlanConcepts(state: ProposalState, heroIdx: number): TakafulConceptId[] {
  const visible = visibleProposal(state);
  const opt = visible.options[heroIdx] || visible.options[0];
  if (!opt) return ["family_hibah"];

  const concepts: TakafulConceptId[] = [];
  const planText = `${opt.plan_name || ""} ${state.plan_name || ""}`.toLowerCase();
  const medText = extractMedicalText(visible, opt, heroIdx);
  const ciText = extractCiText(visible, opt, heroIdx);
  const deathMyr = parseMoney(extractDeathText(visible, opt, heroIdx) || opt.sum_covered_myr);
  const hasCv = Boolean(extractCashValueText(visible, heroIdx));

  if (medText || /medi|shield|evolusi|signature|hospital/i.test(planText)) {
    concepts.push("medical");
  }
  if (ciText || /ci|critical|income/i.test(planText)) {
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

export function buildOptionGapComparison(
  state: ProposalState,
  leftIdx: number,
  rightIdx: number,
): OptionGapComparison | null {
  const visible = visibleProposal(state);
  if (visible.options.length < 2) return null;
  const safeLeft = Math.max(0, Math.min(visible.options.length - 1, leftIdx));
  let safeRight = Math.max(0, Math.min(visible.options.length - 1, rightIdx));
  if (safeLeft === safeRight) {
    safeRight = safeLeft === 0 ? 1 : 0;
  }

  const optL = visible.options[safeLeft];
  const optR = visible.options[safeRight];
  const lMonth = Number(optL.monthly_myr || 0);
  const rMonth = Number(optR.monthly_myr || 0);
  const cheaperIdx = lMonth <= rMonth ? safeLeft : safeRight;
  const higherIdx = lMonth <= rMonth ? safeRight : safeLeft;
  const cheaperOpt = visible.options[cheaperIdx];
  const higherOpt = visible.options[higherIdx];

  const monthlyDiff = new Decimal(higherOpt.monthly_myr || 0)
    .minus(cheaperOpt.monthly_myr || 0)
    .abs()
    .toDecimalPlaces(2)
    .toNumber();
  const annualDiff = new Decimal(higherOpt.annual_myr || monthlyDiff * 12)
    .minus(cheaperOpt.annual_myr || 0)
    .abs()
    .toNumber();
  const dailyDiffStr = dailyEstimate(annualDiff > 0 ? annualDiff : monthlyDiff * 12) || "0.00";

  const isBm = state.doc_lang === "bm";
  const gains: GapUpgradeItem[] = [];
  const giveUps: string[] = [];
  let sameCount = 0;

  visible.matrix_rows.forEach((row) => {
    const lowVal = cleanVal(row.values[cheaperIdx]);
    const highVal = cleanVal(row.values[higherIdx]);
    if (lowVal === highVal) {
      sameCount++;
      return;
    }
    if (!lowVal && highVal) {
      gains.push({
        label: row.label,
        fromVal: isBm ? "Tiada" : "Not included",
        toVal: highVal,
        summary: isBm ? `Membuka manfaat ${row.label}: ${highVal}` : `Unlocks ${row.label}: ${highVal}`,
      });
      giveUps.push(isBm ? `Tiada ${row.label} dalam ${cheaperOpt.label}` : `No ${row.label} in ${cheaperOpt.label}`);
      return;
    }
    if (lowVal && !highVal) {
      gains.push({
        label: row.label,
        fromVal: lowVal,
        toVal: isBm ? "Tiada" : "Not included",
        summary: isBm ? `${cheaperOpt.label} ada ${row.label} (${lowVal})` : `${cheaperOpt.label} includes ${row.label} (${lowVal})`,
      });
      return;
    }

    const lowNum = parseMoney(lowVal);
    const highNum = parseMoney(highVal);
    if (lowNum > 0 && highNum > 0 && highNum !== lowNum) {
      const delta = highNum - lowNum;
      if (delta > 0) {
        gains.push({
          label: row.label,
          fromVal: lowVal,
          toVal: highVal,
          summary: isBm
            ? `${row.label}: naik +${fmtRm(delta)} (daripada ${lowVal} ke ${highVal})`
            : `${row.label}: +${fmtRm(delta)} higher (${lowVal} -> ${highVal})`,
        });
        giveUps.push(
          isBm
            ? `${fmtRm(delta)} kurang perlindungan untuk ${row.label}`
            : `${fmtRm(delta)} smaller cushion on ${row.label}`,
        );
      } else {
        gains.push({
          label: row.label,
          fromVal: lowVal,
          toVal: highVal,
          summary: `${row.label}: ${lowVal} -> ${highVal}`,
        });
      }
      return;
    }

    if (isIncludedVal(highVal) && !isIncludedVal(lowVal)) {
      gains.push({
        label: row.label,
        fromVal: lowVal || (isBm ? "Tiada" : "Not included"),
        toVal: highVal,
        summary: isBm ? `Termasuk ${row.label}` : `Unlocks ${row.label} (${highVal})`,
      });
      giveUps.push(isBm ? `Tiada ${row.label}` : `Gives up ${row.label}`);
      return;
    }

    gains.push({
      label: row.label,
      fromVal: lowVal,
      toVal: highVal,
      summary: `${row.label}: ${lowVal} -> ${highVal}`,
    });
  });

  return {
    leftIdx: safeLeft,
    rightIdx: safeRight,
    leftLabel: optL.label,
    rightLabel: optR.label,
    cheaperIdx,
    higherIdx,
    cheaperLabel: cheaperOpt.label,
    higherLabel: higherOpt.label,
    monthlyDiffMyr: monthlyDiff,
    dailyDiffStr,
    gains: gains.slice(0, 8),
    giveUps: giveUps.slice(0, 5),
    sameCount,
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
  const payTerm = isTakaful ? (isBm ? "sumbangan" : "contribution") : isBm ? "premium" : "premium";
  const certTerm = isTakaful ? (isBm ? "sijil" : "certificate") : isBm ? "polisi" : "policy";
  const payoutTerm = isTakaful ? "Hibah Takaful" : isBm ? "Penamaan Langsung" : "Direct Nomination";
  const medText = opt ? extractMedicalText(visible, opt, heroIdx) : "";
  const concepts = detectPlanConcepts(visible, heroIdx);

  const all: ObjectionQA[] = [
    {
      id: "budget_tight",
      shortLabel: isBm ? "Bajet Ketat Nanti" : "Budget Gets Tight",
      question: isBm
        ? `Bagaimana jika bajet bulanan kami ketat pada masa depan?`
        : `What if our monthly budget gets tight later?`,
      answer: isBm
        ? `Anda tidak perlu bermula besar. Kita boleh pilih opsyen asas yang selesa hari ini, atau semak semula ${payTerm} serta manfaat ${certTerm} mengikut fasa hidup anda nanti.`
        : `You do not need to overstretch. We can start with the comfortable option today, and review or adjust your ${certTerm} benefits later as your cashflow changes.`,
    },
    {
      id: "company_medical",
      shortLabel: isBm ? "Kad Syarikat" : "Company Medical Card",
      question: isBm
        ? "Saya sudah ada kad perubatan syarikat - perlu ke pelan sendiri?"
        : "I already have a company medical card - do I still need a personal plan?",
      answer: isBm
        ? "Faedah syarikat biasanya berhenti apabila bertukar kerja atau bersara, dan had tahunannya terhad. Pelan peribadi mengunci kelayakan kesihatan anda hari ini supaya keluarga tetap dilindungi."
        : "Company benefits usually end if you change jobs or retire, and often carry lower annual limits. A personal plan locks in your health eligibility today so your protection stays with you.",
    },
    {
      id: "medical_enough",
      shortLabel: isBm ? "Had Hospital Swasta" : "Private Hospital Limit",
      question: isBm
        ? "Adakah had perubatan ini cukup untuk bil hospital swasta sekarang?"
        : "Is this medical limit really enough for private hospital bills?",
      answer: medText
        ? isBm
          ? `Pelan ini menyediakan had tahunan ${medText} untuk menampung kos rawatan hospital swasta yang semakin meningkat tanpa menghabiskan simpanan keluarga.`
          : `This plan carries an annual limit of ${medText}, structured to absorb rising Malaysian private hospital bills without draining your household savings.`
        : isBm
          ? "Pelan ini fokus kepada pampasan tunai terus kepada keluarga atau semasa sakit kritikal. Jika perlukan kad perubatan, kita boleh padankan rider hospital secara berasingan."
          : "This quote focuses on lump-sum cash protection for income or family bills. If you also need a hospital card, we can pair a medical rider separately.",
    },
    {
      id: "still_young",
      shortLabel: isBm ? "Tunggu Tahun Depan" : "Wait Until Later",
      question: isBm
        ? "Saya masih muda dan sihat - boleh tunggu setahun dua lagi?"
        : "I am still young and healthy - can we wait a year or two?",
      answer: isBm
        ? `Kadar ${payTerm} dikira ikut umur hari jadi berikutnya, dan lebih penting lagi: kita memohon dengan tahap kesihatan, bukan sekadar wang. Bermula awal mengunci kadar lebih rendah.`
        : `Rates increase with age next birthday, and more importantly: we qualify with our health, not just our wallet. Starting while healthy locks in lower ${payTerm}s.`,
    },
    {
      id: "cash_value",
      shortLabel: isBm ? "Nilai Tunai Dijamin?" : "Cash Value Guaranteed?",
      question: isBm
        ? "Adakah unjuran nilai tunai dalam jadual ini dijamin?"
        : "Is the projected cash value shown in the table guaranteed?",
      answer: isBm
        ? "Jawapan jujur: Tidak. Nilai tunai pelan berkaitan pelaburan (ILTP/ILP) adalah unjuran ilustrasi dan tidak dijamin. Tujuan utama pelan ini ialah perlindungan segera jika perkara tidak dijangka berlaku."
        : "Honest answer: No. Projected investment-linked cash values are illustrative and non-guaranteed. The core job of this plan is immediate protection when life interrupts.",
    },
    {
      id: "claim_speed",
      shortLabel: isBm ? "Kelajuan Pampasan" : "Family Payout Speed",
      question: isBm
        ? "Jika berlaku kematian, adakah duit pampasan akan beku?"
        : "If something happens to me, will the payout get stuck in estate probate?",
      answer: isTakaful
        ? isBm
          ? `Dengan penamaan ${payoutTerm}, pampasan dibayar terus kepada penerima dinamakan tanpa melalui proses Faraid atau pembekuan harta pusaka yang panjang.`
          : `With ${payoutTerm}, the payout goes directly to your named beneficiary outside Faraid distribution and lengthy estate freezes, so family bills stay paid.`
        : isBm
          ? `Dengan ${payoutTerm} (Akta Perkhidmatan Kewangan), pampasan polisi dibayar terus kepada penama tanpa menunggu proses surat kuasa pusaka yang panjang.`
          : `With ${payoutTerm} under the Financial Services Act, policy proceeds are paid directly to your named beneficiary without waiting for lengthy probate.`,
    },
  ];

  // Smart auto-pick top 3 based on the actual plan concepts
  const defaults: ObjectionId[] = [];
  if (concepts.includes("medical")) {
    defaults.push("company_medical", "medical_enough", "budget_tight");
  } else if (concepts.includes("savings_edu")) {
    defaults.push("cash_value", "budget_tight", "claim_speed");
  } else {
    defaults.push("budget_tight", "claim_speed", "cash_value");
  }

  return { all, defaults };
}

function buildPriorityFlowchart(
  state: ProposalState,
  concepts: TakafulConceptId[],
  dailyMyr: string,
): { title: string; subtitle: string; steps: PriorityFlowStep[] } {
  const isBm = state.doc_lang === "bm";
  const hasMedical = concepts.includes("medical");
  const hasCi = concepts.includes("income_ci");
  const hasLegacy = concepts.includes("legacy_wealth") || concepts.includes("family_hibah");
  const hasSavings = concepts.includes("savings_edu");

  const title = isBm
    ? "Semakan Keutamaan 3 Langkah (Jika Bajet Rasa Ketat)"
    : "3-Step Priority Check (When Budget Feels Tight)";
  const subtitle = isBm
    ? "Jangan teka - semak apa yang sudah dilindungi hari ini supaya kita mula dengan yang paling penting dahulu."
    : "No pressure to buy everything - check what is already covered today so you protect the biggest gap first.";

  const step1: PriorityFlowStep = hasMedical
    ? {
        stepNum: 1,
        tag: isBm ? "BIL HOSPITAL" : "HOSPITAL SHOCK",
        question: isBm
          ? "Jika bil hospital swasta RM50,000 datang bulan ini, cukupkah simpanan tunai tanpa meminjam?"
          : "If a sudden RM50,000 hospital bill arrives this month, can cash savings absorb it without debt?",
        ifNo: isBm ? "Keutamaan #1: Kunci perisai hospital dahulu." : "Priority #1: Lock medical shield first.",
        ifYes: isBm ? "Bagus - terus ke Langkah 2." : "Great - move to Step 2.",
      }
    : {
        stepNum: 1,
        tag: isBm ? "BIL KELUARGA" : "FAMILY BILLS",
        question: isBm
          ? "Jika gaji terhenti esok, berapa bulan keluarga boleh bayar rumah, kereta & belanja harian?"
          : "If your income stops tomorrow, how many months can your household pay rent, loans, and groceries?",
        ifNo: isBm ? "Keutamaan #1: Bina dana kecemasan keluarga dahulu." : "Priority #1: Lock family cash cushion first.",
        ifYes: isBm ? "Bagus - terus ke Langkah 2." : "Great - move to Step 2.",
      };

  const step2: PriorityFlowStep = hasCi
    ? {
        stepNum: 2,
        tag: isBm ? "SAKIT KRITIKAL" : "INCOME RECOVERY",
        question: isBm
          ? "Jika didiagnosis sakit kritikal dan perlu rehat 12 bulan, siapa ganti gaji bulanan?"
          : "If diagnosed with a critical illness and needing 12 months off work, what replaces your monthly paycheck?",
        ifNo: isBm ? "Keutamaan #2: Lindungi pendapatan pemulihan." : "Priority #2: Protect recovery income.",
        ifYes: isBm ? "Stabil - terus ke Langkah 3." : "Covered - move to Step 3.",
      }
    : hasLegacy
      ? {
          stepNum: 2,
          tag: isBm ? "HUTANG & WARISAN" : "DEBT & LEGACY",
          question: isBm
            ? "Jika berlaku perkara tidak dijangka, adakah hutang selesai dan keluarga ada tunai segera?"
            : "If the unexpected happens, are loans cleared and does your family have immediate liquid cash?",
          ifNo: isBm ? "Keutamaan #2: Kunci perlindungan warisan/hutang." : "Priority #2: Lock debt & legacy shield.",
          ifYes: isBm ? "Stabil - terus ke Langkah 3." : "Covered - move to Step 3.",
        }
      : {
          stepNum: 2,
          tag: isBm ? "MATLAMAT MASA DEPAN" : "FUTURE MILESTONE",
          question: isBm
            ? "Adakah tabung pendidikan anak atau persaraan sedang berkembang secara konsisten?"
            : "Is your child's education or retirement fund growing steadily without getting raided?",
          ifNo: isBm ? "Keutamaan #2: Asingkan tabung matlamat tetap." : "Priority #2: Ring-fence a dedicated fund.",
          ifYes: isBm ? "Stabil - terus ke Langkah 3." : "On track - move to Step 3.",
        };

  const step3: PriorityFlowStep = {
    stepNum: 3,
    tag: hasSavings
      ? isBm
        ? "MULA IKUT MAMPU"
        : "START COMFORTABLY"
      : isBm
        ? "BAJET HARI INI"
        : "TODAY'S BUDGET",
    question: isBm
      ? `Bolehkah ketepikan sekitar RM${dailyMyr}/hari (harga makan tengah hari) untuk tutup jurang utama dahulu?`
      : `Can your household set aside ~RM${dailyMyr}/day (about a weekday meal) to close the #1 gap first?`,
    ifNo: isBm
      ? "Tiada masalah - pilih opsyen asas lebih kecil dahulu, jangan tunggu sehingga tidak layak."
      : "No problem - start with a smaller core tier today rather than waiting until health changes.",
    ifYes: isBm
      ? "Sedia untuk mula dengan pelan yang selesa hari ini."
      : "Ready to lock in a comfortable shield today.",
  };

  return { title, subtitle, steps: [step1, step2, step3] };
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
    medical: { en: "Medical Shield", bm: "Perisai Perubatan" },
    income_ci: { en: "Income & CI Protection", bm: "Perlindungan Pendapatan & CI" },
    family_hibah: { en: isTakaful ? "Family Hibah" : "Family Protection", bm: isTakaful ? "Hibah Keluarga" : "Perlindungan Keluarga" },
    legacy_wealth: { en: isTakaful ? "Wealth & Legacy Hibah" : "Wealth & Legacy", bm: isTakaful ? "Warisan & Hibah" : "Warisan & Harta" },
    savings_edu: { en: "Long-Term Cash Value", bm: "Nilai Tunai Jangka Panjang" },
  };
  const conceptBadges = concepts.map((c) => (isBm ? badgeMap[c].bm : badgeMap[c].en));

  const medText = hero ? extractMedicalText(visible, hero, heroIdx) : "";
  const rbText = hero ? extractRoomBoard(visible, heroIdx) : "";
  const ciText = hero ? extractCiText(visible, hero, heroIdx) : "";
  const earlyCiText = extractEarlyCiText(visible, heroIdx);
  const waiverText = extractWaiverText(visible, heroIdx);
  const deathText = hero ? extractDeathText(visible, hero, heroIdx) : "";

  const payWordEn = isTakaful ? "contribution" : "premium";
  const payWordBm = isTakaful ? "sumbangan" : "premium";

  const outcomes: LifeOutcomeCard[] = [
    {
      id: "hospital",
      kicker: isBm ? "SITUASI 1 · HOSPITAL" : "SCENARIO 1 · HOSPITALIZED",
      title: isBm ? "Jika Dimasukkan ke Hospital" : "If Hospitalized",
      headline: medText || (isBm ? "Tiada Rider Hospital dalam Pelan Ini" : "Not Included in This Quote"),
      detail: medText
        ? isBm
          ? `Had tahunan ${medText}${rbText ? ` · Bilik ${rbText}` : ""} membantu bayar bil hospital swasta tanpa korek simpanan.`
          : `Annual limit ${medText}${rbText ? ` · Room & Board ${rbText}` : ""} absorbs private hospital bills so savings stay intact.`
        : isBm
          ? "Pelan ini fokus pada pampasan tunai (Hibah / CI). Boleh ditambah kad perubatan jika diperlukan."
          : "This quote focuses on cash lump-sum protection (Income / Family). A medical rider can be paired separately if needed.",
      isCovered: Boolean(medText),
    },
    {
      id: "ci",
      kicker: isBm ? "SITUASI 2 · SAKIT KRITIKAL" : "SCENARIO 2 · CRITICAL ILLNESS",
      title: isBm ? "Jika Didiagnosis Sakit Kritikal" : "If Diagnosed Critical Illness",
      headline: ciText || (isBm ? "Tiada Rider CI dalam Pelan Ini" : "No Separate CI Rider"),
      detail: ciText
        ? isBm
          ? `Tunai sekaligus ${ciText}${earlyCiText ? ` (Termasuk CI Awal: ${earlyCiText})` : ""}${waiverText && isIncludedVal(waiverText) ? ` · ${payWordBm} masa depan dikecualikan.` : " untuk ganti gaji semasa pemulihan."}`
          : `${ciText} lump sum${earlyCiText ? ` (Early CI: ${earlyCiText})` : ""}${waiverText && isIncludedVal(waiverText) ? ` · Future ${payWordEn}s waived.` : " to replace income while you recover."}`
        : isBm
          ? "Fokus pelan ini adalah perlindungan asas / perubatan. Rider sakit kritikal boleh ditambah untuk ganti gaji."
          : "This quote focuses on base protection / medical. A CI rider can be added if you want cash for recovery time off work.",
      isCovered: Boolean(ciText),
    },
    {
      id: "family",
      kicker: isBm ? "SITUASI 3 · KELUARGA / TPD" : "SCENARIO 3 · GONE TOO SOON / TPD",
      title: isBm ? "Jika Tiada Lagi / Hilang Upaya Kekal" : "If Gone Too Soon / TPD",
      headline: deathText || (isBm ? "Rujuk Jadual Manfaat" : "See Matrix Breakdown"),
      detail: isTakaful
        ? isBm
          ? `Pampasan ${deathText || "asas"} dibayar terus melalui Hibah Takaful untuk bantu keluarga bayar komitmen & sara hidup.`
          : `${deathText || "Base"} paid directly via Hibah Takaful (outside Faraid freeze) so your family can clear debts and keep daily life running.`
        : isBm
          ? `Pampasan ${deathText || "asas"} dibayar terus melalui Penamaan Langsung kepada keluarga untuk komitmen dan sara hidup.`
          : `${deathText || "Base"} paid directly via Direct Nomination so your family can settle commitments without waiting for probate.`,
      isCovered: Boolean(deathText),
    },
  ];

  // Runner-up comparison for "Why This Option"
  let runnerUpGap: OptionGapComparison | null = null;
  if (visible.options.length >= 2) {
    const compareIdx = heroIdx > 0 ? heroIdx - 1 : 1;
    runnerUpGap = buildOptionGapComparison(visible, compareIdx, heroIdx);
  }

  const flowchart = buildPriorityFlowchart(visible, concepts, dailyMyr);
  const bank = getObjectionBank(visible, heroIdx);
  const chosenIds =
    selectedObjectionIds && selectedObjectionIds.length > 0 ? selectedObjectionIds : bank.defaults;
  const selectedObjections = chosenIds
    .map((id) => bank.all.find((o) => o.id === id))
    .filter((o): o is ObjectionQA => Boolean(o))
    .slice(0, 3);

  const disclaimer = isBm
    ? `Ilustrasi pendidikan oleh ${state.advisor_name || "Perunding Icon Legacy"} (${terms.operator}). Manfaat sebenar tertakluk kepada pengunderaitan & PDS rasmi. Nilai tunai ILTP/ILP tidak dijamin.`
    : `Educational illustration prepared by ${state.advisor_name || "Icon Legacy Advisor"} (${terms.operator}). Actual benefits depend on underwriting & official PDS. Projected ILTP/ILP cash values are non-guaranteed.`;

  return {
    lang: state.doc_lang ?? "en",
    productLine: state.product_line,
    clientName: state.client_name || (isBm ? "Pelanggan" : "Client"),
    clientAge: state.age ?? "",
    advisorName: state.advisor_name || "Icon Legacy Advisor",
    agencyPhone: state.agency_phone || "",
    planName: hero?.plan_name || state.plan_name || "Great Eastern Plan",
    heroIdx,
    heroLabel: hero?.label || "Option 1",
    monthlyMyr,
    annualMyr,
    dailyMyr,
    concepts,
    conceptBadges,
    outcomes,
    flowchartTitle: flowchart.title,
    flowchartSubtitle: flowchart.subtitle,
    flowchartSteps: flowchart.steps,
    runnerUpGap,
    allObjections: bank.all,
    defaultObjectionIds: bank.defaults,
    selectedObjections,
    disclaimer,
  };
}
