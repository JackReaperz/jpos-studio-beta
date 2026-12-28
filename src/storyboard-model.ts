import { Decimal } from "decimal.js";
import { extractCiLumpSum } from "./decision-brief";
import { dailyEstimate, parseMoney } from "./money";
import { resolveOptionDisplayLabels } from "./mpos-parser";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import type { StoryArtKey } from "./story-art";
import type { DocLang, OptionItem, ProposalState } from "./types";

export type StoryPriorityId =
  | "family_bills"
  | "hospital_savings"
  | "income_recovery"
  | "debt_shield"
  | "wealth_legacy";

export type BillIconKind =
  | "home"
  | "car"
  | "food"
  | "kids"
  | "parents"
  | "utilities"
  | "hospital"
  | "surgery"
  | "medicine"
  | "salary"
  | "loan"
  | "wheelchair"
  | "caregiver"
  | "rehab"
  | "education"
  | "retirement"
  | "receipt";

export interface BillLineItem {
  id: string;
  label: string;
  amountMyr: number;
}

export interface BillPreset {
  id: string;
  label: string;
  items: BillLineItem[];
  sourceNote?: string;
}

export interface BillImpactSummary {
  priority: StoryPriorityId;
  mode: "invoice" | "runway" | "debt" | "wealth";
  monthlyOrInvoiceTotal: number;
  exposureTargetMyr: number;
  windowMonths: number;
  coverMyr: number;
  coveredMyr: number;
  shortfallMyr: number;
  surplusMyr: number;
  pct: number;
  monthsCovered: number;
  manualYears: number;
  projectedCashValueText: string;
  projectedCashValueLabel: string;
  coverSourceLabel: string;
  fallbackNote: string;
  withoutShortfallLabel: string;
  withShortfallLabel: string;
  compareHint: string;
}

export interface PriorityChoice {
  id: StoryPriorityId;
  kicker: string;
  title: string;
  sub: string;
  artKey: StoryArtKey;
  isSuggested: boolean;
}

export interface GhostOptionRef {
  index: number;
  label: string;
  monthlyMyr: number;
  dailyMyr: string;
  isHero: boolean;
  isRecommended: boolean;
}

export interface NarrativeBeatCopy {
  calmBaseline: string;
  pauseWeight: string;
  quietReliefHeadline: string;
  cashValueTag?: string;
}

export interface EmotionalStoryData {
  lang: DocLang;
  productLine: "takaful" | "conventional";
  clientName: string;
  planName: string;
  heroIndex: number;
  heroLabel: string;
  monthlyMyr: number;
  annualMyr: number;
  dailyMyr: string;
  suggestedPriority: StoryPriorityId;
  activePriority: StoryPriorityId;
  choices: PriorityChoice[];
  ghostOptions: GhostOptionRef[];
  momentKicker: string;
  momentHeadline: string;
  momentSub: string;
  momentArt: StoryArtKey;
  contrastKicker: string;
  contrastArt: StoryArtKey;
  withoutBadge: string;
  withoutHeadline: string;
  withoutLine: string;
  withBadge: string;
  withHeadline: string;
  withLine: string;
  reframeKicker: string;
  reframeAnchorLabel: string;
  reframeAnchorValue: string;
  reframeDailyLine: string;
  reframeRelatable: string;
  bridgeQuestion: string;
  bridgeSub: string;
  bridgeCta: string;
  bridgeRowIndices: number[];
  disclaimer: string;
  beats: NarrativeBeatCopy;
}

export function detectBillIcon(label: string): BillIconKind {
  const s = String(label || "").toLowerCase();
  if (/wheelchair|kerusi\s*roda|ramp|grab\s*bar|home\s*bed|katil|modif|ubah\s*suai/i.test(s)) return "wheelchair";
  if (/caregiv|nurse|jururawat|penjaga|attendant|helper|maid/i.test(s)) return "caregiver";
  if (/physio|rehab|terapi|fisioterapi|supplement|special\s*nutrition|susu\s*khas|\btcm\b|herba/i.test(s)) return "rehab";
  if (/\bedu|uni\b|universit|college|kolej|pendidikan|biasiswa|scholarship/i.test(s)) return "education";
  if (/retire|persaraan|pencen|legacy|warisan|estate|hibah|reserve|simpanan/i.test(s)) return "retirement";
  if (/housing|house|home|mortgage|rent|rumah|sewa|condo|pinjaman\s*rumah/i.test(s)) return "home";
  if (/\bcar\b|kereta|petrol|fuel|toll|transport|motor/i.test(s)) return "car";
  if (/food|grocer|makan|dapur|barang\s*dapur|meal/i.test(s)) return "food";
  if (/kid|child|school|tuition|daycare|taska|anak|sekolah|nursery|baby|susu/i.test(s)) return "kids";
  if (/parent|\bmom\b|\bmum\b|\bdad\b|\bibu\b|ayah|\bmak\b|bapa|allowance/i.test(s)) return "parents";
  if (/utilit|electric|water|\btnb\b|wifi|internet|phone|bil\s*api|\bair\b|unifi/i.test(s)) return "utilities";
  if (/surg|operat|pembedahan|icu|\bot\b|procedure|anest/i.test(s)) return "surgery";
  if (/med|drug|chemo|mri|scan|lab|ubat|rawatan|specialist|pakar|doctor/i.test(s)) return "medicine";
  if (/hospital|ward|room|bilik|wad|admission/i.test(s)) return "hospital";
  if (/salary|income|gaji|paycheck|business|bisnes|pendapatan/i.test(s)) return "salary";
  if (/loan|debt|credit|card|hutang|ptptn|personal\s*loan|kad\s*kredit|facility/i.test(s)) return "loan";
  return "receipt";
}

export function renderBillIconSvg(kind: BillIconKind): string {
  const paths: Record<BillIconKind, string> = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-5h5v5"/>',
    car: '<path d="M5 17h14M6 17l1.5-5h9l1.5 5"/><rect x="4" y="13" width="16" height="4" rx="1"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/>',
    food: '<path d="M4 11h16a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6Z"/><path d="M7 7c0 1.2 1 2 1 3M12 6c0 1.2 1 2 1 3M17 7c0 1.2 1 2 1 3"/>',
    kids: '<circle cx="12" cy="7" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2"/>',
    parents: '<circle cx="8.5" cy="8" r="2.5"/><circle cx="15.5" cy="8" r="2.5"/><path d="M4 20v-1.5a4.5 4.5 0 0 1 9 0V20M11 20v-1.5a4.5 4.5 0 0 1 9 0V20"/>',
    utilities: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
    hospital: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
    surgery: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>',
    medicine: '<rect x="4" y="8" width="16" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="m10 9 4 6"/>',
    salary: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    loan: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
    wheelchair: '<circle cx="10" cy="4" r="1.5"/><path d="M10 8v5h5l2 5"/><circle cx="9" cy="17" r="4"/>',
    caregiver: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
    rehab: '<path d="M3 12h4l2-4 4 8 2-4h6"/>',
    education: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>',
    retirement: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  };
  return `<svg class="sb-bill-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`;
}

export function getBillPresets(priority: StoryPriorityId, lang: DocLang): BillPreset[] {
  const isBm = lang === "bm";
  if (priority === "hospital_savings") {
    const hospitalNote = isBm
      ? "Rujukan: Inflasi perubatan Malaysia 15%-16% setahun & anggaran rawatan kanser sasaran swasta RM100k+/thn."
      : "Ref: Malaysia 15%-16% annual medical inflation & RM100k+/yr private targeted cancer care estimates.";
    return [
      {
        id: "hosp-50k",
        label: "RM50k",
        sourceNote: hospitalNote,
        items: [
          { id: "h1", label: isBm ? "Pembedahan & Pakar" : "Surgery & Specialist", amountMyr: 25000 },
          { id: "h2", label: isBm ? "Wad Swasta" : "Private Ward", amountMyr: 12000 },
          { id: "h3", label: isBm ? "Ubat, MRI & Ujian" : "MRI, Lab & Medication", amountMyr: 9000 },
          { id: "h4", label: isBm ? "Rawatan Susulan" : "Follow-Up Care", amountMyr: 4000 },
        ],
      },
      {
        id: "hosp-85k",
        label: "RM85k",
        sourceNote: hospitalNote,
        items: [
          { id: "h1", label: isBm ? "Pembedahan & Pakar" : "Surgery & Specialist", amountMyr: 42000 },
          { id: "h2", label: isBm ? "Wad Swasta & ICU" : "Private Ward & ICU", amountMyr: 18000 },
          { id: "h3", label: isBm ? "Imbasan, Ujian & Ubat" : "Scans, Lab & Medication", amountMyr: 16000 },
          { id: "h4", label: isBm ? "Pemulihan & Susulan" : "Follow-Up Recovery", amountMyr: 9000 },
        ],
      },
      {
        id: "hosp-150k",
        label: "RM150k",
        sourceNote: hospitalNote,
        items: [
          { id: "h1", label: isBm ? "Pembedahan Pakar Utama" : "Major Surgery & Specialist", amountMyr: 72000 },
          { id: "h2", label: isBm ? "ICU & Wad Swasta" : "ICU & Private Ward", amountMyr: 36000 },
          { id: "h3", label: isBm ? "Rawatan & Ubat Khas" : "Specialist Medication", amountMyr: 28000 },
          { id: "h4", label: isBm ? "Rehabilitasi" : "Rehab & Follow-Up", amountMyr: 14000 },
        ],
      },
    ];
  }

  // Critical Illness Lifestyle & Care Recovery (based on Malaysian post-stroke / cancer out-of-pocket benchmarks)
  if (priority === "income_recovery") {
    const ciNote = isBm
      ? "Rujukan: Kos rehab swasta Malaysia (RM150-RM280/sesi) & penjagaan luar wad."
      : "Ref: Malaysia private stroke/cancer rehab (RM150-RM280/session) & out-of-pocket care estimates.";
    return [
      {
        id: "ci-60k",
        label: "RM60k",
        sourceNote: ciNote,
        items: [
          { id: "c1", label: isBm ? "Gaji Terjejas / Cuti Pasangan" : "Lost Income / Spouse Time Off", amountMyr: 28000 },
          { id: "c2", label: isBm ? "Fisioterapi & Rehab Swasta" : "Private Rehab & Physio", amountMyr: 14000 },
          { id: "c3", label: isBm ? "Penjaga Sambilan & Nutrisi Khas" : "Part-Time Caregiver & Nutrition", amountMyr: 10000 },
          { id: "c4", label: isBm ? "Katil Hospital & Kerusi Roda" : "Home Hospital Bed & Wheelchair", amountMyr: 4500 },
          { id: "c5", label: isBm ? "Palang Keselamatan & Pengangkutan" : "Bathroom Grab Bars & Travel", amountMyr: 3500 },
        ],
      },
      {
        id: "ci-120k",
        label: "RM120k",
        sourceNote: ciNote,
        items: [
          { id: "c1", label: isBm ? "Hilang Pendapatan & Cuti Pasangan" : "Lost Income & Spouse Unpaid Leave", amountMyr: 58000 },
          { id: "c2", label: isBm ? "Rehab Swasta & Terapi Susulan" : "Private Rehab & Follow-Up Therapy", amountMyr: 26000 },
          { id: "c3", label: isBm ? "Penjaga & Susu / Nutrisi Khas" : "Caregiver & Special Nutrition", amountMyr: 22000 },
          { id: "c4", label: isBm ? "Katil Bermotor, Kerusi Roda & Alatan" : "Motorized Bed, Wheelchair & Gear", amountMyr: 6500 },
          { id: "c5", label: isBm ? "Ubah Suai Keselamatan & Ulang-Alik" : "Home Safety Mods & Hospital Travel", amountMyr: 7500 },
        ],
      },
      {
        id: "ci-220k",
        label: "RM220k",
        sourceNote: ciNote,
        items: [
          { id: "c1", label: isBm ? "Penampan Pendapatan & Pasangan (2 Thn)" : "2-Year Income & Spouse Wage Buffer", amountMyr: 105000 },
          { id: "c2", label: isBm ? "Penjaga Sepenuh Masa (2 Thn)" : "Full-Time Caregiver (2 Yrs)", amountMyr: 54000 },
          { id: "c3", label: isBm ? "Rehab Swasta & Suplemen Berterusan" : "Ongoing Private Rehab & Supplements", amountMyr: 38000 },
          { id: "c4", label: isBm ? "Katil Hospital & Alatan Mobiliti" : "Mobility Gear & Home Hospital Bed", amountMyr: 9000 },
          { id: "c5", label: isBm ? "Ubah Suai Rumah & Logistik Pakar" : "Home Accessibility & Specialist Travel", amountMyr: 14000 },
        ],
      },
    ];
  }

  // Debt Cancellation / Liability Shield
  if (priority === "debt_shield") {
    return [
      {
        id: "debt-250k",
        label: "RM250k",
        items: [
          { id: "d1", label: isBm ? "Pinjaman Rumah" : "Home Mortgage", amountMyr: 180000 },
          { id: "d2", label: isBm ? "Pinjaman Kereta" : "Car Loan", amountMyr: 45000 },
          { id: "d3", label: isBm ? "Kad Kredit & Peribadi" : "Personal & Credit Cards", amountMyr: 25000 },
        ],
      },
      {
        id: "debt-450k",
        label: "RM450k",
        items: [
          { id: "d1", label: isBm ? "Pinjaman Rumah" : "Home Mortgage", amountMyr: 320000 },
          { id: "d2", label: isBm ? "Pinjaman Kereta" : "Car Loan", amountMyr: 75000 },
          { id: "d3", label: isBm ? "Pinjaman Bisnes / Peribadi" : "Business / Personal Loan", amountMyr: 35000 },
          { id: "d4", label: isBm ? "Kad Kredit & PTPTN" : "Credit Cards & PTPTN", amountMyr: 20000 },
        ],
      },
      {
        id: "debt-800k",
        label: "RM800k",
        items: [
          { id: "d1", label: isBm ? "Pinjaman Rumah" : "Home Mortgage", amountMyr: 550000 },
          { id: "d2", label: isBm ? "Pinjaman Kereta" : "Car Loans", amountMyr: 120000 },
          { id: "d3", label: isBm ? "Kemudahan Bisnes" : "Business Loan Facility", amountMyr: 90000 },
          { id: "d4", label: isBm ? "Kad Kredit & Lain-Lain" : "Cards & Misc Loans", amountMyr: 40000 },
        ],
      },
    ];
  }

  // Wealth & Legacy Building
  if (priority === "wealth_legacy") {
    const wealthNote = isBm
      ? "Rujukan: Simpanan Asas KWSP 2026-2028 (RM290k-RM390k) & penanda aras Simpanan Mencukupi (RM650k pada umur 60)."
      : "Ref: EPF 2026-2028 Basic Savings (RM290k-RM390k) & Adequate Savings benchmark (RM650k at age 60).";
    return [
      {
        id: "wl-100k",
        label: "RM100k",
        sourceNote: wealthNote,
        items: [
          { id: "w1", label: isBm ? "Dana Pendidikan Anak" : "Child Education Fund", amountMyr: 50000 },
          { id: "w2", label: isBm ? "Simpanan Kecemasan" : "Emergency Reserve", amountMyr: 30000 },
          { id: "w3", label: isBm ? "Warisan Keluarga" : "Family Legacy Gift", amountMyr: 20000 },
        ],
      },
      {
        id: "wl-250k",
        label: "RM250k",
        sourceNote: wealthNote,
        items: [
          { id: "w1", label: isBm ? "Dana Pendidikan Anak" : "Child Education Fund", amountMyr: 100000 },
          { id: "w2", label: isBm ? "Kusyen Persaraan" : "Retirement Cushion", amountMyr: 90000 },
          { id: "w3", label: isBm ? "Warisan / Hibah Keluarga" : "Estate & Legacy Fund", amountMyr: 60000 },
        ],
      },
      {
        id: "wl-500k",
        label: "RM500k",
        sourceNote: wealthNote,
        items: [
          { id: "w1", label: isBm ? "Dana Pendidikan Anak" : "Child Education Fund", amountMyr: 180000 },
          { id: "w2", label: isBm ? "Kusyen Persaraan" : "Retirement Cushion", amountMyr: 170000 },
          { id: "w3", label: isBm ? "Warisan / Harta Keluarga" : "Estate & Legacy Gift", amountMyr: 150000 },
        ],
      },
    ];
  }

  // family_bills (default household monthly bills aligned to EPF Belanjawanku Klang Valley)
  const familyNote = isBm
    ? "Rujukan: Panduan Belanjawanku KWSP Lembah Klang (Bujang RM2,800 · Pasangan RM4,970 · 2 Anak RM7,440)."
    : "Ref: EPF Belanjawanku Klang Valley guide (Single w/ Car RM2,800 · Couple RM4,970 · 2 Kids RM7,440).";
  return [
    {
      id: "fam-3k",
      label: isBm ? "Bujang (Kereta) · RM3k/bln" : "Single w/ Car · RM3k/mo",
      sourceNote: familyNote,
      items: [
        { id: "f1", label: isBm ? "Rumah / Sewa" : "Housing / Rent", amountMyr: 1200 },
        { id: "f2", label: isBm ? "Dapur & Makan" : "Groceries & Meals", amountMyr: 750 },
        { id: "f3", label: isBm ? "Kereta & Pengangkutan" : "Car & Transport", amountMyr: 500 },
        { id: "f4", label: isBm ? "Ibu Ayah / Anak" : "Parents / Kids", amountMyr: 300 },
        { id: "f5", label: isBm ? "Utiliti & Telefon" : "Utilities & Phone", amountMyr: 250 },
      ],
    },
    {
      id: "fam-5k",
      label: isBm ? "Pasangan Berkahwin · RM5k/bln" : "Married Couple · RM5k/mo",
      sourceNote: familyNote,
      items: [
        { id: "f1", label: isBm ? "Rumah / Sewa" : "Housing / Rent", amountMyr: 2000 },
        { id: "f2", label: isBm ? "Dapur & Makan" : "Groceries & Meals", amountMyr: 1100 },
        { id: "f3", label: isBm ? "Kereta & Pengangkutan" : "Car & Transport", amountMyr: 800 },
        { id: "f4", label: isBm ? "Anak / Ibu Ayah" : "Kids / Parents", amountMyr: 700 },
        { id: "f5", label: isBm ? "Utiliti & Telefon" : "Utilities & Phone", amountMyr: 400 },
      ],
    },
    {
      id: "fam-8k",
      label: isBm ? "Keluarga (2 Anak) · RM8k/bln" : "Family (2 Kids) · RM8k/mo",
      sourceNote: familyNote,
      items: [
        { id: "f1", label: isBm ? "Pinjaman Rumah" : "Home Mortgage", amountMyr: 3000 },
        { id: "f2", label: isBm ? "Dapur & Makan" : "Groceries & Meals", amountMyr: 1800 },
        { id: "f3", label: isBm ? "Kereta & Petrol" : "Car & Transport", amountMyr: 1300 },
        { id: "f4", label: isBm ? "Anak & Sekolah" : "Kids & School", amountMyr: 1300 },
        { id: "f5", label: isBm ? "Utiliti & WiFi" : "Utilities & WiFi", amountMyr: 600 },
      ],
    },
  ];
}

function findRowIndices(state: ProposalState, patterns: RegExp[]): number[] {
  const out = new Set<number>();
  state.matrix_rows.forEach((row, idx) => {
    if (patterns.some((p) => p.test(row.label) || p.test(row.section))) {
      out.add(idx);
    }
  });
  return Array.from(out).sort((a, b) => a - b);
}

function extractMedicalLimitText(opt: OptionItem, state: ProposalState, colIdx: number): string {
  if (opt.medical_annual_limit && opt.medical_annual_limit !== "-") return opt.medical_annual_limit;
  const idx = state.matrix_rows.findIndex((r) => /annual\s*limit|had\s*tahunan/i.test(r.label));
  if (idx >= 0) {
    const v = state.matrix_rows[idx]?.values[colIdx];
    if (v && v !== "-") return v;
  }
  return "";
}

function extractBestCashValue(
  state: ProposalState,
  opt: OptionItem,
  colIdx: number,
  isBm: boolean,
): { text: string; label: string } {
  let bestAmt = 0;
  let bestText = "";
  let bestLabel = "";
  let bestYr = -1;
  state.matrix_rows.forEach((row) => {
    if (!/cash\s*value|nilai\s*tunai|surrender|maturity\s*value/i.test(row.label)) return;
    const raw = String(row.values[colIdx] || "").trim();
    const amt = parseMoney(raw);
    const yrMatch = row.label.match(/(?:year|tahun)\s*(\d+)/i);
    const yr = yrMatch ? Number(yrMatch[1]) : 999;
    if (amt > 0 && (yr > bestYr || (yr === bestYr && amt > bestAmt))) {
      bestYr = yr;
      bestAmt = amt;
      bestText = raw;
      bestLabel = yr < 999 ? (isBm ? `Unjuran Tahun ${yr} (Tidak Dijamin)` : `Projected Year ${yr} (Non-Guaranteed)`) : row.label;
    }
  });
  if (!bestText && opt.majestik_meta?.maturity_total_high_myr) {
    bestText = fmtRm(opt.majestik_meta.maturity_total_high_myr);
    bestLabel = isBm ? "Unjuran Matang (Tidak Dijamin)" : "Projected Maturity (Non-Guaranteed)";
  }
  return { text: bestText, label: bestLabel };
}

function resolveCoverAmountForPriority(
  priority: StoryPriorityId,
  opt: OptionItem,
  state: ProposalState,
  colIdx: number,
  isBm: boolean,
): { amount: number; sourceLabel: string; fallbackNote: string } {
  const baseSum = parseMoney(opt.sum_covered_myr);
  if (priority === "hospital_savings") {
    const medText = extractMedicalLimitText(opt, state, colIdx);
    const medAmt = parseMoney(medText);
    if (medAmt > 0) {
      return {
        amount: medAmt,
        sourceLabel: isBm ? `Had Tahunan ${medText}` : `Annual Limit ${medText}`,
        fallbackNote: "",
      };
    }
    return {
      amount: baseSum,
      sourceLabel: isBm ? `Pampasan Tunai ${fmtRm(baseSum)}` : `Cash Cover ${fmtRm(baseSum)}`,
      fallbackNote: isBm
        ? "Tiada kad perubatan dalam pelan ini - dikira guna pampasan tunai asas."
        : "No medical rider in this quote - illustrated using base cash cover.",
    };
  }
  if (priority === "income_recovery") {
    const ciText = extractCiLumpSum(state, opt, colIdx);
    const ciAmt = parseMoney(ciText);
    if (ciAmt > 0) {
      return {
        amount: ciAmt,
        sourceLabel: isBm ? `Tunai CI ${ciText}` : `CI Lump Sum ${ciText}`,
        fallbackNote: "",
      };
    }
    return {
      amount: baseSum,
      sourceLabel: isBm ? `Perlindungan Asas ${fmtRm(baseSum)}` : `Base Cover ${fmtRm(baseSum)}`,
      fallbackNote: isBm
        ? "Tiada rider CI berasingan - dikira guna perlindungan asas sebagai rujukan."
        : "No separate CI rider - shown using base protection as reference.",
    };
  }
  if (priority === "debt_shield") {
    const isTakaful = state.product_line !== "conventional";
    return {
      amount: baseSum,
      sourceLabel: isTakaful
        ? isBm
          ? `Hibah Takaful ${fmtRm(baseSum)}`
          : `Hibah Takaful ${fmtRm(baseSum)}`
        : isBm
          ? `Penamaan Terus ${fmtRm(baseSum)}`
          : `Direct Nomination ${fmtRm(baseSum)}`,
      fallbackNote: "",
    };
  }
  if (priority === "wealth_legacy") {
    return {
      amount: baseSum,
      sourceLabel: isBm ? `Nilai Harta Hari Pertama ${fmtRm(baseSum)}` : `Day-1 Estate Value ${fmtRm(baseSum)}`,
      fallbackNote: "",
    };
  }
  return {
    amount: baseSum,
    sourceLabel: isBm ? `Dana Keluarga ${fmtRm(baseSum)}` : `Family Cover ${fmtRm(baseSum)}`,
    fallbackNote: "",
  };
}

export function computeBillImpact(
  priority: StoryPriorityId,
  items: BillLineItem[],
  opt: OptionItem,
  state: ProposalState,
  colIdx: number,
): BillImpactSummary {
  const visible = visibleProposal(state);
  const isBm = state.doc_lang === "bm";
  const total = items.reduce((sum, item) => sum + Math.max(0, Number(item.amountMyr) || 0), 0);
  const mode: BillImpactSummary["mode"] =
    priority === "debt_shield"
      ? "debt"
      : priority === "wealth_legacy"
        ? "wealth"
        : priority === "family_bills"
          ? "runway"
          : "invoice";
  const windowMonths = priority === "family_bills" ? 60 : 1;
  const exposureTargetMyr = mode === "runway" ? total * windowMonths : total;

  const { amount: coverMyr, sourceLabel, fallbackNote } = resolveCoverAmountForPriority(
    priority,
    opt,
    visible,
    colIdx,
    isBm,
  );
  const coveredMyr = Math.min(exposureTargetMyr, Math.max(0, coverMyr));
  const shortfallMyr = Math.max(0, exposureTargetMyr - coveredMyr);
  const surplusMyr = Math.max(0, coverMyr - exposureTargetMyr);
  const pct = exposureTargetMyr > 0 ? Math.min(100, Math.round((coveredMyr / exposureTargetMyr) * 100)) : 100;
  const monthsCovered = mode === "runway" && total > 0 ? Math.floor(coverMyr / total) : 0;

  const annualMyr = parseMoney(opt.annual_myr) || parseMoney(opt.monthly_myr) * 12;
  const manualYears =
    mode === "wealth" && annualMyr > 0 ? Math.round((exposureTargetMyr / annualMyr) * 10) / 10 : 0;
  const cvInfo = mode === "wealth" ? extractBestCashValue(visible, opt, colIdx, isBm) : { text: "", label: "" };

  let withoutShortfallLabel = isBm
    ? `Datang dari: Simpanan, KWSP, Kad Kredit atau Pinjaman Keluarga`
    : `Comes from: Savings, EPF, Credit Cards, or Family Loans`;
  let withShortfallLabel = "";

  if (mode === "debt") {
    withoutShortfallLabel = isBm
      ? `Keluarga terpaksa tanggung baki hutang atau jual aset`
      : `Family inherits repayments or may need to sell assets`;
    withShortfallLabel =
      shortfallMyr === 0
        ? surplusMyr > 0
          ? isBm
            ? `Hutang selesai 100% · Baki +${fmtRm(surplusMyr)} untuk keluarga`
            : `100% debts cleared · +${fmtRm(surplusMyr)} surplus left for family`
          : isBm
            ? `Hutang selesai 100% dari Hari 1`
            : `100% of listed debts cleared on Day 1`
        : isBm
          ? `Baki hutang ${fmtRm(shortfallMyr)} perlu pelan tambahan`
          : `Remaining ${fmtRm(shortfallMyr)} debt still open`;
  } else if (mode === "wealth") {
    withoutShortfallLabel = isBm
      ? `Menyimpan sendiri perlukan ~${manualYears} tahun (tanpa gangguan)`
      : `Saving manually takes ~${manualYears} yrs (if nothing interrupts)`;
    withShortfallLabel =
      shortfallMyr === 0
        ? isBm
          ? `Matlamat warisan ${fmtRm(exposureTargetMyr)} terkunci dari Hari 1`
          : `Full ${fmtRm(exposureTargetMyr)} goal locked from Day 1`
        : isBm
          ? `Jurang ${fmtRm(shortfallMyr)} jika matlamat penuh ingin dikunci awal`
          : `${fmtRm(shortfallMyr)} gap to lock the full goal immediately`;
  } else if (priority === "income_recovery") {
    withoutShortfallLabel = isBm
      ? `Simpanan, gaji pasangan & pinjaman peribadi jadi benteng terakhir`
      : `Savings, spouse income & personal loans carry the care bills`;
    withShortfallLabel =
      shortfallMyr === 0
        ? isBm
          ? `RM0 jurang - kos pemulihan di rumah terkawal`
          : `RM0 shortfall - home recovery costs covered`
        : isBm
          ? `Baki ${fmtRm(shortfallMyr)} datang dari simpanan keluarga`
          : `Remaining ${fmtRm(shortfallMyr)} comes from family savings`;
  } else {
    withShortfallLabel =
      shortfallMyr === 0
        ? isBm
          ? `RM0 jurang - simpanan anda kekal utuh`
          : `RM0 shortfall - savings stay intact`
        : isBm
          ? `Baki ${fmtRm(shortfallMyr)} ditampung simpanan sendiri`
          : `Remaining ${fmtRm(shortfallMyr)} comes from savings`;
  }

  let compareHint = "";
  if (visible.options.length >= 2) {
    let bestOtherIdx = -1;
    let bestOtherAmt = -1;
    visible.options.forEach((other, idx) => {
      if (idx === colIdx) return;
      const amt = resolveCoverAmountForPriority(priority, other, visible, idx, isBm).amount;
      if (amt > bestOtherAmt) {
        bestOtherAmt = amt;
        bestOtherIdx = idx;
      }
    });
    if (bestOtherIdx >= 0 && bestOtherAmt !== coverMyr) {
      const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
      const otherLabel = displayLabels[bestOtherIdx] || visible.options[bestOtherIdx].label;
      const curLabel = displayLabels[colIdx] || opt.label;
      const diff = bestOtherAmt - coverMyr;
      if (diff > 0) {
        compareHint = isBm
          ? `Ketik ${otherLabel} di atas untuk lihat tambahan +${fmtRm(diff)} perlindungan.`
          : `Tap ${otherLabel} above to see +${fmtRm(diff)} more coverage here.`;
      } else {
        compareHint = isBm
          ? `${curLabel} memberi +${fmtRm(Math.abs(diff))} lebih perlindungan berbanding ${otherLabel}.`
          : `${curLabel} covers +${fmtRm(Math.abs(diff))} more than ${otherLabel} here.`;
      }
    }
  }

  return {
    priority,
    mode,
    monthlyOrInvoiceTotal: total,
    exposureTargetMyr,
    windowMonths,
    coverMyr,
    coveredMyr,
    shortfallMyr,
    surplusMyr,
    pct,
    monthsCovered,
    manualYears,
    projectedCashValueText: cvInfo.text,
    projectedCashValueLabel: cvInfo.label,
    coverSourceLabel: sourceLabel,
    fallbackNote,
    withoutShortfallLabel,
    withShortfallLabel,
    compareHint,
  };
}

export function detectSuggestedPriority(state: ProposalState, hero: OptionItem, heroIdx: number): StoryPriorityId {
  const medText = extractMedicalLimitText(hero, state, heroIdx);
  const medMyr = parseMoney(medText);
  const sumMyr = parseMoney(hero.sum_covered_myr);
  const planText = `${hero.plan_name || ""} ${state.plan_name || ""}`.toLowerCase();
  const hasCi = Boolean(extractCiLumpSum(state, hero, heroIdx));

  if (medMyr > 0 && (sumMyr <= 100000 || /medi|shield|evolusi|signature/i.test(planText))) {
    return "hospital_savings";
  }
  if (/majestik|mega\s*plus|legacy|chinta|yaqeen|nova/i.test(planText)) {
    return "wealth_legacy";
  }
  if (hasCi && sumMyr >= 100000 && !medText) return "income_recovery";
  if (sumMyr >= 500000) return "debt_shield";
  return "family_bills";
}

function relatableDailyAnchor(dailyNum: number, isBm: boolean): string {
  if (dailyNum <= 5) {
    return isBm ? "Lebih kurang segelas kopi tarik setiap hari." : "Roughly one teh tarik or kopi a day.";
  }
  if (dailyNum <= 10) {
    return isBm ? "Kurang daripada kos satu makan tengah hari biasa." : "Less than one casual weekday lunch.";
  }
  if (dailyNum <= 16) {
    return isBm ? "Lebih kurang satu set makan tengah hari di pejabat." : "About one weekday lunch set.";
  }
  if (dailyNum <= 25) {
    return isBm ? "Lebih kurang belanja makan luar sekeluarga seminggu sekali." : "About one cafe meal and coffee a day.";
  }
  return isBm
    ? "Menukar sebahagian kecil pendapatan harian menjadi perlindungan pasti."
    : "Turning a slice of daily cashflow into guaranteed family backup.";
}

export function buildNarrativeBeatCopy(
  priority: StoryPriorityId,
  params: {
    lang: DocLang;
    baselineAmountMyr: number;
    shieldLabel: string;
    dailyMyr: string;
    projectedCashValueText?: string;
  },
): NarrativeBeatCopy {
  const isBm = params.lang === "bm";
  const baseAmt = fmtRm(params.baselineAmountMyr);
  const { shieldLabel, dailyMyr, projectedCashValueText } = params;

  if (priority === "hospital_savings") {
    return {
      calmBaseline: isBm
        ? "Hari ini, simpanan anda dibina sedikit demi sedikit untuk masa depan keluarga."
        : "Right now, your savings grow quietly month by month for your family's future.",
      pauseWeight: isBm
        ? `Ia jarang sekali hanya soal bil ${baseAmt} - ia tentang melihat simpanan bertahun susut dalam seminggu.`
        : `It is rarely just the ${baseAmt} bill - it is watching years of family savings disappear in one week.`,
      quietReliefHeadline: isBm
        ? `Dengan RM${dailyMyr}/hari, ${shieldLabel} melindungi simpanan keluarga anda dahulu`
        : `For RM${dailyMyr}/day, ${shieldLabel} steps in before your savings get touched`,
    };
  }

  if (priority === "income_recovery") {
    return {
      calmBaseline: isBm
        ? "Hari ini, kesihatan dan pendapatan anda menggerakkan seluruh isi rumah setiap hari."
        : "Right now, your health and income carry the household forward every day.",
      pauseWeight: isBm
        ? "Kad perubatan membayar bil hospital, bukan 12 bulan pemulihan dan kos penjagaan di rumah."
        : "Medical cards pay the hospital, not the 12 months of recovery and family bills at home.",
      quietReliefHeadline: isBm
        ? `Dengan RM${dailyMyr}/hari, ${shieldLabel} memberi tunai untuk fokus pemulihan di rumah`
        : `For RM${dailyMyr}/day, ${shieldLabel} gives you cash to focus on healing at home`,
    };
  }

  if (priority === "debt_shield") {
    return {
      calmBaseline: isBm
        ? "Hari ini, setiap ansuran membina rumah dan aset untuk orang tersayang."
        : "Right now, every installment builds a home and assets for the people you love.",
      pauseWeight: isBm
        ? `Tiada siapa mahu meninggalkan baki pinjaman ${baseAmt} untuk ditanggung keluarga bersendirian.`
        : `No one wants to leave a ${baseAmt} mortgage behind for the people they love to figure out alone.`,
      quietReliefHeadline: isBm
        ? `Dengan RM${dailyMyr}/hari, ${shieldLabel} melangsaikan hutang supaya aset kekal milik keluarga`
        : `For RM${dailyMyr}/day, ${shieldLabel} clears listed debts so your family keeps the assets`,
    };
  }

  if (priority === "wealth_legacy") {
    const cashValueTag = projectedCashValueText
      ? isBm
        ? `Unjuran nilai tunai: ${projectedCashValueText} (Tidak Dijamin)`
        : `Projected cash value: ${projectedCashValueText} (Non-Guaranteed)`
      : undefined;
    return {
      calmBaseline: isBm
        ? "Hari ini, anda sedang membina asas pendidikan anak, persaraan, dan warisan keluarga."
        : "Right now, you are laying the groundwork for education, retirement, and a lasting family legacy.",
      pauseWeight: isBm
        ? `Mengumpul ${baseAmt} sendiri perlukan disiplin bertahun tanpa gangguan - satu ujian boleh memendekkannya.`
        : `Building ${baseAmt} by hand takes years of uninterrupted discipline - one pause can cut that runway short.`,
      quietReliefHeadline: isBm
        ? `Dengan RM${dailyMyr}/hari, ${shieldLabel} mengunci nilai warisan Hari Pertama sambil membina nilai jangka panjang`
        : `For RM${dailyMyr}/day, ${shieldLabel} locks in your Day-1 estate while building long-term value`,
      cashValueTag,
    };
  }

  return {
    calmBaseline: isBm
      ? `Hari ini, rumah tangga berjalan tenang dengan ${baseAmt} sebulan.`
      : `Right now, home runs smoothly on ${baseAmt} a month.`,
    pauseWeight: isBm
      ? "Ia bukan sekadar bil bulanan - ia tentang mengekalkan rentak hidup keluarga tanpa keputusan tergesa-gesa."
      : "It is not just the monthly bills - it is keeping your family's routine steady without rushing hard choices.",
    quietReliefHeadline: isBm
      ? `Dengan RM${dailyMyr}/hari, ${shieldLabel} sedia menampung bil rumah dengan tenang`
      : `For RM${dailyMyr}/day, ${shieldLabel} steps in to keep home bills paid calmly`,
  };
}

export function buildEmotionalStory(
  state: ProposalState,
  chosenPriority?: StoryPriorityId,
  heroIdxOverride?: number,
): EmotionalStoryData {
  const visible = visibleProposal(state);
  const lang: DocLang = state.doc_lang === "bm" ? "bm" : "en";
  const isBm = lang === "bm";
  const isTakaful = state.product_line !== "conventional";
  const clientName = state.client_name?.trim() || (isBm ? "Anda" : "You");
  const planName = visible.plan_name || (isTakaful ? "Great Eastern Takaful" : "Great Eastern Life");

  const recIdx = visible.options.findIndex((o) => o.recommended);
  const defaultHero = recIdx >= 0 ? recIdx : 0;
  const heroIndex =
    typeof heroIdxOverride === "number" && heroIdxOverride >= 0 && heroIdxOverride < visible.options.length
      ? heroIdxOverride
      : defaultHero;
  const hero = visible.options[heroIndex] || visible.options[0];

  const monthlyMyr = parseMoney(hero.monthly_myr);
  const annualMyr = parseMoney(hero.annual_myr) || new Decimal(monthlyMyr).mul(12).toNumber();
  const dailyMyr = dailyEstimate(annualMyr) || "0.00";
  const dailyNum = Number(dailyMyr) || 0;
  const sumCoveredMyr = parseMoney(hero.sum_covered_myr);
  const medLimitText = extractMedicalLimitText(hero, visible, heroIndex);
  const ciCoverMyr = parseMoney(extractCiLumpSum(visible, hero, heroIndex));

  const suggestedPriority = detectSuggestedPriority(visible, hero, heroIndex);
  const activePriority = chosenPriority ?? suggestedPriority;

  const displayLabels = resolveOptionDisplayLabels(visible.options, visible.plan_name);
  const heroDisplayLabel = displayLabels[heroIndex] || hero.label;
  const ghostOptions: GhostOptionRef[] = visible.options.map((o, i) => {
    const m = parseMoney(o.monthly_myr);
    const a = parseMoney(o.annual_myr) || m * 12;
    return {
      index: i,
      label: displayLabels[i] || o.label,
      monthlyMyr: m,
      dailyMyr: dailyEstimate(a) || "0.00",
      isHero: i === heroIndex,
      isRecommended: o.recommended,
    };
  });

  const choices: PriorityChoice[] = [
    {
      id: "family_bills",
      kicker: isBm ? "KELUARGA" : "FAMILY",
      title: isBm ? "Komitmen Rumah & Keluarga" : "My Family's Bills",
      sub: isBm ? "Pastikan bil bulanan rumah terus berjalan jika saya tiada." : "Keep home bills paid if my income stops tomorrow.",
      artKey: "breadwinner-life",
      isSuggested: suggestedPriority === "family_bills",
    },
    {
      id: "hospital_savings",
      kicker: isBm ? "SIMPANAN" : "SAVINGS",
      title: isBm ? "Simpanan & Bil Hospital" : "My Hospital Savings",
      sub: isBm ? "Jangan biarkan satu bil swasta habiskan simpanan bertahun." : "Stop one hospital bill from wiping years of savings.",
      artKey: "medical-life",
      isSuggested: suggestedPriority === "hospital_savings",
    },
    {
      id: "income_recovery",
      kicker: isBm ? "SAKIT KRITIKAL" : "CI LIFESTYLE",
      title: isBm ? "Penjaga & Kos Pemulihan" : "Recovery & Care Costs",
      sub: isBm ? "Kerusi roda, penjaga & ubah suai rumah yang kad tidak bayar." : "Caregivers, wheelchairs & home mods medical cards skip.",
      artKey: "ci-life",
      isSuggested: suggestedPriority === "income_recovery",
    },
    {
      id: "debt_shield",
      kicker: isBm ? "PERISAI HUTANG" : "DEBT SHIELD",
      title: isBm ? "Hutang & Pinjaman" : "My Family's Debts",
      sub: isBm ? "Selesaikan rumah, kereta & pinjaman dari Hari 1." : "Clear mortgage, car & loans so family inherits assets.",
      artKey: "breadwinner-gap",
      isSuggested: suggestedPriority === "debt_shield",
    },
    {
      id: "wealth_legacy",
      kicker: isBm ? "WARISAN & HARTA" : "WEALTH & LEGACY",
      title: isBm ? "Harta & Warisan Masa Depan" : "Future Wealth & Legacy",
      sub: isBm ? "Kunci dana pendidikan, persaraan & warisan lebih awal." : "Lock Day-1 estate value while building future cash value.",
      artKey: "legacy-life",
      isSuggested: suggestedPriority === "wealth_legacy",
    },
  ];

  const estateLine = isTakaful
    ? isBm
      ? "Hibah Takaful terus kepada keluarga tanpa menunggu pembekuan Faraid."
      : "Hibah Takaful goes straight to your family, outside frozen Faraid probate."
    : isBm
      ? "Penamaan terus memberi tunai segera tanpa menunggu urusan pusaka."
      : "Direct nomination delivers fast cash outside frozen estate probate.";

  const frozenLine = isTakaful
    ? isBm
      ? "Akaun dibekukan 6 hingga 24 bulan sementara urusan Faraid berjalan."
      : "Accounts stay frozen 6 to 24 months while Faraid paperwork clears."
    : isBm
      ? "Akaun dibekukan 6 hingga 24 bulan sementara urusan pusaka berjalan."
      : "Accounts stay frozen 6 to 24 months while probate paperwork clears.";

  let momentKicker = "";
  let momentHeadline = "";
  let momentSub = "";
  let momentArt: StoryArtKey = "breadwinner-shock";
  let contrastKicker = isBm ? "BILA BIL SAMPAI" : "WHEN THE BILL ARRIVES";
  let contrastArt: StoryArtKey = "breadwinner-gap";
  let withoutBadge = isBm ? "TANPA PELAN" : "WITHOUT COVER";
  let withoutHeadline = "";
  let withoutLine = "";
  let withBadge = isBm ? `DENGAN ${heroDisplayLabel.toUpperCase()}` : `WITH ${heroDisplayLabel.toUpperCase()}`;
  let withHeadline = "";
  let withLine = "";
  let reframeAnchorLabel = "";
  let reframeAnchorValue = "";
  let bridgeRowIndices: number[] = [];

  if (activePriority === "hospital_savings") {
    const shieldVal = medLimitText || fmtRm(sumCoveredMyr);
    momentKicker = isBm ? "REALITI HOSPITAL SWASTA" : "THE 2 AM MOMENT";
    momentHeadline = isBm
      ? `${clientName}, satu bil hospital swasta tidak menunggu simpanan anda cukup.`
      : `${clientName}, a private hospital counter doesn't wait until you're ready.`;
    momentSub = isBm
      ? "Simpanan yang dikumpul bertahun-tahun boleh susut dalam satu minggu kemasukan."
      : "Savings built quietly over years can vanish in one unexpected admission.";
    momentArt = "medical-shock";
    contrastArt = "medical-gap";
    withoutBadge = isBm ? "TANPA PELAN PERIBADI" : "WITHOUT COVER";
    withoutHeadline = isBm ? "Simpanan sendiri jadi benteng terakhir" : "Your savings take the hit";
    withoutLine = isBm
      ? "Kad syarikat ada had dan tamat bila bertukar kerja atau bersara."
      : "Company cards carry caps and end when you switch jobs or retire.";
    withHeadline = isBm ? `Perisai ${shieldVal} sedia hadapi bil` : `${shieldVal} steps in first`;
    withLine = isBm ? "Simpanan peribadi anda kekal utuh." : "Your savings stay untouched while you heal.";
    reframeAnchorLabel = isBm ? "Perisai Hospital Anda" : "Your Hospital Shield";
    reframeAnchorValue = shieldVal;
    bridgeRowIndices = findRowIndices(visible, [/annual\s*limit|had\s*tahunan|deductible|deduktibel|medical|room|hospital/i]);
  } else if (activePriority === "income_recovery") {
    const cushionVal = fmtRm(ciCoverMyr || sumCoveredMyr);
    momentKicker = isBm ? "KOS SEBENAR SELEPAS DISCAJ" : "AFTER THE HOSPITAL BILL";
    momentHeadline = isBm
      ? `${clientName}, kad perubatan tamat di pintu hospital. Hidup baru bermula di rumah.`
      : `${clientName}, medical cards stop at the hospital door. Life at home changes overnight.`;
    momentSub = isBm
      ? "Kajian Malaysia menunjukkan penjaga, kerusi roda, ubah suai rumah dan fisioterapi jadi kos paling berat."
      : "Malaysian studies show caregivers, wheelchairs, home ramps, and rehab often outlast the hospital stay.";
    momentArt = "ci-shock";
    contrastKicker = isBm ? "KOS GAYA HIDUP PEMULIHAN" : "LIFESTYLE RECOVERY COSTS";
    contrastArt = "ci-gap";
    withoutBadge = isBm ? "TANPA TUNAI PEMULIHAN" : "WITHOUT COVER";
    withoutHeadline = isBm ? "Simpanan & gaji pasangan terbeban" : "Savings & spouse wages carry the load";
    withoutLine = isBm
      ? "Kerusi roda, katil hospital rumah dan penjaga dibayar terus dari poket sendiri."
      : "Wheelchairs, home beds, and caregivers come directly out of family savings.";
    withHeadline = isBm ? `${cushionVal} tunai terus ke akaun anda` : `${cushionVal} cash directly to you`;
    withLine = isBm
      ? "Guna mengikut keperluan sebenar pemulihan di rumah."
      : "Spend it on caregivers, home setup, and recovery calmly.";
    reframeAnchorLabel = isBm ? "Dana Pemulihan Gaya Hidup" : "Your Lifestyle Recovery Fund";
    reframeAnchorValue = cushionVal;
    bridgeRowIndices = findRowIndices(visible, [/critical\s*illness|\bci\b|penyakit\s*kritikal|death|tpd|sum\s*covered/i]);
  } else if (activePriority === "debt_shield") {
    const fundVal = fmtRm(sumCoveredMyr);
    momentKicker = isBm ? "HUTANG TIDAK HILANG" : "DEBTS DON'T DISAPPEAR";
    momentHeadline = isBm
      ? `${clientName}, aset diberi kepada keluarga. Bagaimana dengan hutangnya?`
      : `${clientName}, assets go to your family. So do the loan payments.`;
    momentSub = isBm
      ? "Pinjaman rumah, kereta dan bisnes tetap menuntut bayaran bulanan walaupun gaji sudah berhenti."
      : "Mortgages, car loans, and business facilities keep billing even after the paycheck stops.";
    momentArt = "breadwinner-shock";
    contrastKicker = isBm ? "PENYELESAIAN HUTANG" : "DEBT CLEARANCE CHECK";
    contrastArt = "breadwinner-gap";
    withoutHeadline = isBm ? "Keluarga mungkin terpaksa jual aset" : "Family may have to sell assets";
    withoutLine = frozenLine;
    withHeadline = isBm ? `${fundVal} sedia langsai hutang` : `${fundVal} clears loans on Day 1`;
    withLine = estateLine;
    reframeAnchorLabel = isBm ? "Perisai Bebas Hutang" : "Your Debt Clearance Shield";
    reframeAnchorValue = fundVal;
    bridgeRowIndices = findRowIndices(visible, [/death|tpd|sum\s*covered|kematian|khairat|hibah/i]);
  } else if (activePriority === "wealth_legacy") {
    const fundVal = fmtRm(sumCoveredMyr);
    momentKicker = isBm ? "MASA VS HARTA" : "TIME VS CERTAINTY";
    momentHeadline = isBm
      ? `${clientName}, menyimpan RM250k sendiri perlukan masa berpuluh tahun.`
      : `${clientName}, building a lasting estate by hand takes decades.`;
    momentSub = isBm
      ? "Satu keputusan hari ini mengunci nilai warisan serta-merta sambil membina nilai tunai jangka panjang."
      : "One decision today locks your Day-1 estate value immediately while building projected cash value.";
    momentArt = "legacy-shock";
    contrastKicker = isBm ? "PERBANDINGAN MATLAMAT HARTA" : "WEALTH & LEGACY CHECK";
    contrastArt = "legacy-gap";
    withoutHeadline = isBm ? "Hanya terkumpul jika masa mengizinkan" : "Only grows if time allows";
    withoutLine = isBm
      ? "Jika ujian datang awal, simpanan terhenti di separuh jalan."
      : "If life interrupts early, manual saving stops halfway.";
    withHeadline = isBm ? `${fundVal} terkunci dari Hari Pertama` : `${fundVal} locked from Day 1`;
    withLine = estateLine;
    reframeAnchorLabel = isBm ? "Nilai Warisan Hari Pertama" : "Day-1 Estate Value";
    reframeAnchorValue = fundVal;
    bridgeRowIndices = findRowIndices(visible, [/death|tpd|cash\s*value|nilai\s*tunai|maturity|matang/i]);
  } else {
    const fundVal = fmtRm(sumCoveredMyr);
    momentKicker = isBm ? "REALITI HARIAN" : "EVERYDAY REALITY";
    momentHeadline = isBm
      ? `${clientName}, gaji boleh berhenti hari ini. Komitmen rumah tetap sampai esok.`
      : `${clientName}, the paycheck can stop today. The bills still arrive tomorrow.`;
    momentSub = isBm
      ? "Semua keselesaan di rumah berjalan lancar hari ini kerana satu perkara: anda masih ada."
      : "Everything at home runs smoothly today for one simple reason: you are here.";
    momentArt = "breadwinner-shock";
    contrastArt = "breadwinner-gap";
    withoutBadge = isBm ? "TANPA PELAN KELUARGA" : "WITHOUT COVER";
    withoutHeadline = isBm ? "Keluarga hadapi jurang tunai serta-merta" : "Family scrambles while accounts freeze";
    withoutLine = frozenLine;
    withHeadline = isBm ? `${fundVal} ketenangan sedia dari Hari 1` : `${fundVal} lifeline ready from Day 1`;
    withLine = estateLine;
    reframeAnchorLabel = isBm ? "Dana Perlindungan Keluarga" : "Your Family Lifeline";
    reframeAnchorValue = fundVal;
    bridgeRowIndices = findRowIndices(visible, [/death|tpd|sum\s*covered|kematian|khairat|hibah|cash\s*value/i]);
  }

  if (bridgeRowIndices.length === 0 && visible.matrix_rows.length > 0) {
    bridgeRowIndices = visible.matrix_rows.slice(0, Math.min(3, visible.matrix_rows.length)).map((_, i) => i);
  }

  const planNoun = isTakaful ? (isBm ? "sijil Takaful" : "Takaful certificate") : isBm ? "polisi insurans" : "insurance policy";
  const baselineAmountMyr =
    activePriority === "hospital_savings"
      ? 85000
      : activePriority === "income_recovery"
        ? state.needs_discovery?.recovery_buffer_myr || 120000
        : activePriority === "debt_shield"
          ? state.needs_discovery?.total_debts_myr || 250000
          : activePriority === "wealth_legacy"
            ? 250000
            : state.needs_discovery?.monthly_bills_myr || 5000;
  const bestCash = activePriority === "wealth_legacy" ? extractBestCashValue(visible, hero, heroIndex, isBm) : { text: "", label: "" };
  const beats = buildNarrativeBeatCopy(activePriority, {
    lang,
    baselineAmountMyr,
    shieldLabel: reframeAnchorValue,
    dailyMyr,
    projectedCashValueText: bestCash.text || undefined,
  });

  return {
    lang,
    productLine: isTakaful ? "takaful" : "conventional",
    clientName,
    planName,
    heroIndex,
    heroLabel: heroDisplayLabel,
    monthlyMyr,
    annualMyr,
    dailyMyr,
    suggestedPriority,
    activePriority,
    choices,
    ghostOptions,
    momentKicker,
    momentHeadline,
    momentSub,
    momentArt,
    contrastKicker,
    contrastArt,
    withoutBadge,
    withoutHeadline,
    withoutLine,
    withBadge,
    withHeadline,
    withLine,
    reframeKicker: isBm ? "KOS SEHARI SEBENAR" : "WHAT THIS COSTS PER DAY",
    reframeAnchorLabel,
    reframeAnchorValue,
    reframeDailyLine: isBm
      ? `Bukan ${reframeAnchorValue} dari poket anda. Hanya RM${dailyMyr}/hari.`
      : `Not ${reframeAnchorValue} out of pocket. Just RM${dailyMyr}/day.`,
    reframeRelatable: relatableDailyAnchor(dailyNum, isBm),
    bridgeQuestion: isBm
      ? `Ingin tahu bagaimana RM${dailyMyr}/hari melindungi semua ini secara terperinci?`
      : `Want to see how RM${dailyMyr}/day covers all of this on paper?`,
    bridgeSub: isBm
      ? `Kami sudah tandakan ${bridgeRowIndices.length} baris utama dalam jadual sebut harga anda supaya mudah disemak bersama.`
      : `We've highlighted the exact ${bridgeRowIndices.length} rows behind this inside your live quotation table.`,
    bridgeCta: isBm ? "Lihat Jadual Perbandingan ->" : "View Side-by-Side Matrix ->",
    bridgeRowIndices,
    disclaimer: isBm
      ? `Ilustrasi cerita pendidikan sahaja berdasarkan sebut harga MPOS. Tertakluk kepada terma rasmi ${planNoun} Great Eastern.`
      : `Educational story illustration based on your MPOS quotation. Subject to official Great Eastern ${planNoun} terms.`,
    beats,
  };
}
