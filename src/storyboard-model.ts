import { Decimal } from "decimal.js";
import { extractCiLumpSum } from "./decision-brief";
import { dailyEstimate } from "./money";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import type { StoryArtKey } from "./story-art";
import type { DocLang, OptionItem, ProposalState } from "./types";

export type StoryPriorityId = "family_bills" | "hospital_savings" | "income_recovery";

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
}

export interface BillImpactSummary {
  priority: StoryPriorityId;
  mode: "invoice" | "runway";
  monthlyOrInvoiceTotal: number;
  exposureTargetMyr: number;
  windowMonths: number;
  coverMyr: number;
  coveredMyr: number;
  shortfallMyr: number;
  pct: number;
  monthsCovered: number;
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
  const rmMatch = s.match(/(?:RM\s*)?([\d,]+(?:\.\d+)?)/i);
  if (!rmMatch) return 0;
  const n = Number(rmMatch[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export function detectBillIcon(label: string): BillIconKind {
  const s = String(label || "").toLowerCase();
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
  if (/loan|debt|credit|card|hutang|ptptn|personal\s*loan|kad\s*kredit/i.test(s)) return "loan";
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
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  };
  return `<svg class="sb-bill-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`;
}

export function getBillPresets(priority: StoryPriorityId, lang: DocLang): BillPreset[] {
  const isBm = lang === "bm";
  if (priority === "hospital_savings") {
    return [
      {
        id: "hosp-50k",
        label: "RM50k",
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
        items: [
          { id: "h1", label: isBm ? "Pembedahan Pakar Utama" : "Major Surgery & Specialist", amountMyr: 72000 },
          { id: "h2", label: isBm ? "ICU & Wad Swasta" : "ICU & Private Ward", amountMyr: 36000 },
          { id: "h3", label: isBm ? "Rawatan & Ubat Khas" : "Specialist Medication", amountMyr: 28000 },
          { id: "h4", label: isBm ? "Rehabilitasi" : "Rehab & Follow-Up", amountMyr: 14000 },
        ],
      },
    ];
  }

  if (priority === "income_recovery") {
    return [
      {
        id: "inc-4k",
        label: isBm ? "RM4k/bln" : "RM4k/mo",
        items: [
          { id: "i1", label: isBm ? "Rumah / Sewa" : "Home Mortgage / Rent", amountMyr: 1500 },
          { id: "i2", label: isBm ? "Dapur & Makan" : "Groceries & Meals", amountMyr: 1000 },
          { id: "i3", label: isBm ? "Kereta & Pinjaman" : "Car & Loans", amountMyr: 800 },
          { id: "i4", label: isBm ? "Keluarga & Utiliti" : "Kids & Utilities", amountMyr: 700 },
        ],
      },
      {
        id: "inc-6k",
        label: isBm ? "RM6k/bln" : "RM6k/mo",
        items: [
          { id: "i1", label: isBm ? "Rumah / Sewa" : "Home Mortgage / Rent", amountMyr: 2200 },
          { id: "i2", label: isBm ? "Dapur & Makan" : "Groceries & Meals", amountMyr: 1400 },
          { id: "i3", label: isBm ? "Kereta & Pinjaman" : "Car & Loans", amountMyr: 1100 },
          { id: "i4", label: isBm ? "Anak & Sekolah" : "Kids & School", amountMyr: 900 },
          { id: "i5", label: isBm ? "Utiliti & Telefon" : "Utilities & Phone", amountMyr: 400 },
        ],
      },
      {
        id: "inc-10k",
        label: isBm ? "RM10k/bln" : "RM10k/mo",
        items: [
          { id: "i1", label: isBm ? "Pinjaman Rumah" : "Home Mortgage", amountMyr: 3600 },
          { id: "i2", label: isBm ? "Dapur & Gaya Hidup" : "Groceries & Household", amountMyr: 2200 },
          { id: "i3", label: isBm ? "Kereta & Hutang" : "Cars & Loans", amountMyr: 1900 },
          { id: "i4", label: isBm ? "Anak & Ibu Ayah" : "Kids & Parents", amountMyr: 1700 },
          { id: "i5", label: isBm ? "Utiliti & Internet" : "Utilities & WiFi", amountMyr: 600 },
        ],
      },
    ];
  }

  // family_bills (default household monthly bills)
  return [
    {
      id: "fam-3k",
      label: isBm ? "RM3k/bln" : "RM3k/mo",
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
      label: isBm ? "RM5k/bln" : "RM5k/mo",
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
      label: isBm ? "RM8k/bln" : "RM8k/mo",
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
  const mode = priority === "hospital_savings" ? "invoice" : "runway";
  const windowMonths = priority === "family_bills" ? 60 : priority === "income_recovery" ? 24 : 1;
  const exposureTargetMyr = mode === "invoice" ? total : total * windowMonths;

  const { amount: coverMyr, sourceLabel, fallbackNote } = resolveCoverAmountForPriority(
    priority,
    opt,
    visible,
    colIdx,
    isBm,
  );
  const coveredMyr = Math.min(exposureTargetMyr, Math.max(0, coverMyr));
  const shortfallMyr = Math.max(0, exposureTargetMyr - coveredMyr);
  const pct = exposureTargetMyr > 0 ? Math.min(100, Math.round((coveredMyr / exposureTargetMyr) * 100)) : 100;
  const monthsCovered = mode === "runway" && total > 0 ? Math.floor(coverMyr / total) : 0;

  const withoutShortfallLabel = isBm
    ? `Datang dari: Simpanan, KWSP, Kad Kredit atau Pinjaman Keluarga`
    : `Comes from: Savings, EPF, Credit Cards, or Family Loans`;

  const withShortfallLabel =
    shortfallMyr === 0
      ? isBm
        ? `RM0 jurang - simpanan anda kekal utuh`
        : `RM0 shortfall - savings stay intact`
      : isBm
        ? `Baki ${fmtRm(shortfallMyr)} ditampung simpanan sendiri`
        : `Remaining ${fmtRm(shortfallMyr)} comes from savings`;

  // Subtle comparison hint against another quoted option if available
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
      const otherLabel = visible.options[bestOtherIdx].label.split(" - ")[0].trim();
      const diff = bestOtherAmt - coverMyr;
      if (diff > 0) {
        compareHint = isBm
          ? `Ketik ${otherLabel} di atas untuk lihat tambahan +${fmtRm(diff)} perlindungan.`
          : `Tap ${otherLabel} above to see +${fmtRm(diff)} more coverage on this bill.`;
      } else {
        compareHint = isBm
          ? `${opt.label.split(" - ")[0].trim()} memberi +${fmtRm(Math.abs(diff))} lebih perlindungan berbanding ${otherLabel}.`
          : `${opt.label.split(" - ")[0].trim()} covers +${fmtRm(Math.abs(diff))} more than ${otherLabel} here.`;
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
    pct,
    monthsCovered,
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

  if (medMyr > 0 && (sumMyr <= 100000 || /medi|shield|evolusi|signature/i.test(planText))) {
    return "hospital_savings";
  }
  const hasCi = Boolean(extractCiLumpSum(state, hero, heroIdx));
  if (hasCi && sumMyr >= 100000 && !medText) return "income_recovery";
  return "family_bills";
}

function relatableDailyAnchor(dailyNum: number, isBm: boolean): string {
  if (dailyNum <= 5) {
    return isBm
      ? "Lebih kurang segelas kopi tarik setiap hari."
      : "Roughly one teh tarik or kopi a day.";
  }
  if (dailyNum <= 10) {
    return isBm
      ? "Kurang daripada kos satu makan tengah hari biasa."
      : "Less than one casual weekday lunch.";
  }
  if (dailyNum <= 16) {
    return isBm
      ? "Lebih kurang satu set makan tengah hari di pejabat."
      : "About one weekday lunch set.";
  }
  if (dailyNum <= 25) {
    return isBm
      ? "Lebih kurang belanja makan luar sekeluarga seminggu sekali."
      : "About one café meal and coffee a day.";
  }
  return isBm
    ? "Menukar sebahagian kecil pendapatan harian menjadi perlindungan pasti."
    : "Turning a slice of daily cashflow into guaranteed family backup.";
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

  const ghostOptions: GhostOptionRef[] = visible.options.map((o, i) => {
    const m = parseMoney(o.monthly_myr);
    const a = parseMoney(o.annual_myr) || m * 12;
    return {
      index: i,
      label: o.label,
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
      sub: isBm
        ? "Pastikan rumah & keluarga tidak terputus bekalan jika saya tiada."
        : "Make sure the home & bills never stop if I'm suddenly gone.",
      artKey: "breadwinner-life",
      isSuggested: suggestedPriority === "family_bills",
    },
    {
      id: "hospital_savings",
      kicker: isBm ? "SIMPANAN" : "SAVINGS",
      title: isBm ? "Simpanan & Bil Hospital" : "My Hospital Savings",
      sub: isBm
        ? "Jangan biarkan satu bil hospital swasta hapuskan simpanan bertahun."
        : "Don't let one private hospital bill wipe out years of saving.",
      artKey: "medical-life",
      isSuggested: suggestedPriority === "hospital_savings",
    },
    {
      id: "income_recovery",
      kicker: isBm ? "PENDAPATAN" : "INCOME",
      title: isBm ? "Gaji Ketika Pemulihan" : "My Monthly Income",
      sub: isBm
        ? "Kad perubatan bayar hospital - siapa bayar bil rumah semasa saya pulih?"
        : "Medical card pays the hospital - who pays the mortgage while I heal?",
      artKey: "ci-life",
      isSuggested: suggestedPriority === "income_recovery",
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
  let contrastKicker = "";
  let contrastArt: StoryArtKey = "breadwinner-gap";
  let withoutBadge = "";
  let withoutHeadline = "";
  let withoutLine = "";
  let withBadge = "";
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

    contrastKicker = isBm ? "BILA BIL SAMPAI" : "WHEN THE BILL ARRIVES";
    contrastArt = "medical-gap";
    withoutBadge = isBm ? "TANPA PELAN PERIBADI" : "WITHOUT COVER";
    withoutHeadline = isBm ? "Simpanan sendiri jadi benteng terakhir" : "Your savings take the hit";
    withoutLine = isBm
      ? "Kad syarikat ada had dan tamat bila bertukar kerja atau bersara."
      : "Company cards carry caps and end when you switch jobs or retire.";
    withBadge = isBm ? `DENGAN ${hero.label.toUpperCase()}` : `WITH ${hero.label.toUpperCase()}`;
    withHeadline = isBm ? `Perisai ${shieldVal} sedia hadapi bil` : `${shieldVal} steps in first`;
    withLine = isBm
      ? "Simpanan peribadi anda kekal utuh - fokus penuh pada kesembuhan."
      : "Your savings stay untouched while you focus on healing.";

    reframeAnchorLabel = isBm ? "Perisai Hospital Anda" : "Your Hospital Shield";
    reframeAnchorValue = shieldVal;
    bridgeRowIndices = findRowIndices(visible, [/annual\s*limit|had\s*tahunan|deductible|deduktibel|medical|room|hospital/i]);
  } else if (activePriority === "income_recovery") {
    const cushionVal = fmtRm(ciCoverMyr || sumCoveredMyr);
    momentKicker = isBm ? "PERKARA YANG SERING TERLEPAS PANDANG" : "A COMMON BLIND SPOT";
    momentHeadline = isBm
      ? `${clientName}, kad perubatan bayar hospital. Siapa bayar bil rumah?`
      : `${clientName}, your medical card pays the hospital. Who pays the house bills?`;
    momentSub = isBm
      ? "Apabila penyakit kritikal memaksa anda berehat 2 tahun, ansuran bank tetap berjalan."
      : "When recovery forces you off work for 2 years, the mortgage and groceries never pause.";
    momentArt = "ci-shock";

    contrastKicker = isBm ? "BILA BIL SAMPAI" : "WHEN THE BILL ARRIVES";
    contrastArt = "ci-gap";
    withoutBadge = isBm ? "TANPA PELAN PENGGANTI GAJI" : "WITHOUT COVER";
    withoutHeadline = isBm ? "Pulih dalam tekanan wang" : "Savings drain while recovering";
    withoutLine = isBm
      ? "Simpanan kecemasan habis cepat - terpaksa bekerja sebelum pulih sepenuhnya."
      : "Emergency cash drains fast, piling money stress onto recovery.";
    withBadge = isBm ? `DENGAN ${hero.label.toUpperCase()}` : `WITH ${hero.label.toUpperCase()}`;
    withHeadline = isBm ? `${cushionVal} tunai terus ke akaun anda` : `${cushionVal} cash directly to you`;
    withLine = isBm
      ? "Anda kawal setiap ringgit untuk ganti gaji sementara dan sembuh dengan tenang."
      : "Keep household bills paid calmly while you heal.";

    reframeAnchorLabel = isBm ? "Kusyen Tunai Pemulihan" : "Your Recovery Cash Cushion";
    reframeAnchorValue = cushionVal;
    bridgeRowIndices = findRowIndices(visible, [/critical\s*illness|\bci\b|penyakit\s*kritikal|death|tpd|sum\s*covered/i]);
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

    contrastKicker = isBm ? "BILA BIL SAMPAI" : "WHEN THE BILL ARRIVES";
    contrastArt = "breadwinner-gap";
    withoutBadge = isBm ? "TANPA PELAN KELUARGA" : "WITHOUT COVER";
    withoutHeadline = isBm ? "Keluarga hadapi jurang tunai serta-merta" : "Family scrambles while accounts freeze";
    withoutLine = frozenLine;
    withBadge = isBm ? `DENGAN ${hero.label.toUpperCase()}` : `WITH ${hero.label.toUpperCase()}`;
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

  return {
    lang,
    productLine: isTakaful ? "takaful" : "conventional",
    clientName,
    planName,
    heroIndex,
    heroLabel: hero.label,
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
    bridgeCta: isBm ? "Lihat Pecahan Penuh ->" : "Show Me How It Works ->",
    bridgeRowIndices,
    disclaimer: isBm
      ? `Ilustrasi cerita pendidikan sahaja berdasarkan sebut harga MPOS. Tertakluk kepada terma rasmi ${planNoun} Great Eastern.`
      : `Educational story illustration based on your MPOS quotation. Subject to official Great Eastern ${planNoun} terms.`,
  };
}
