import { Decimal } from "decimal.js";
import { dailyEstimate } from "./money";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import type { StoryArtKey } from "./story-art";
import type { DocLang, OptionItem, ProposalState } from "./types";

export type StoryPriorityId = "family_bills" | "hospital_savings" | "income_recovery";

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
  // Frame 1: The Quiet Moment (Availability Heuristic + Loss Aversion)
  momentKicker: string;
  momentHeadline: string;
  momentSub: string;
  momentArt: StoryArtKey;
  // Frame 2: Two Different Tomorrows (Contrast Effect)
  contrastKicker: string;
  contrastArt: StoryArtKey;
  withoutBadge: string;
  withoutHeadline: string;
  withoutLine: string;
  withBadge: string;
  withHeadline: string;
  withLine: string;
  // Frame 3: The Reframe (Anchoring + Mental Accounting)
  reframeKicker: string;
  reframeAnchorLabel: string;
  reframeAnchorValue: string;
  reframeDailyLine: string;
  reframeRelatable: string;
  // Frame 4: The Curiosity Bridge (Zeigarnik Open Loop)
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
  const cleaned = s.replace(/[^0-9.]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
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

function extractCiCoverMyr(opt: OptionItem, state: ProposalState, fallbackSum: number): number {
  const riders = opt.riders?.length ? opt.riders : state.riders || [];
  const ci = riders.find((r) => /critical\s*illness|\bci\b|penyakit\s*kritikal|crisis/i.test(r.name));
  const val = parseMoney(ci?.sum_covered_myr);
  return val > 0 ? val : fallbackSum;
}

export function detectSuggestedPriority(state: ProposalState, hero: OptionItem, heroIdx: number): StoryPriorityId {
  const medText = extractMedicalLimitText(hero, state, heroIdx);
  const medMyr = parseMoney(medText);
  const sumMyr = parseMoney(hero.sum_covered_myr);
  const planText = `${hero.plan_name || ""} ${state.plan_name || ""}`.toLowerCase();

  if (medMyr > 0 && (sumMyr <= 100000 || /medi|shield|evolusi|signature/i.test(planText))) {
    return "hospital_savings";
  }
  const hasCi =
    (hero.riders || state.riders || []).some((r) => /critical\s*illness|\bci\b|penyakit\s*kritikal/i.test(r.name)) ||
    state.matrix_rows.some((r) => /critical\s*illness|\bci\b|penyakit\s*kritikal/i.test(r.label));
  if (hasCi && sumMyr > 0 && sumMyr < 250000) {
    return "income_recovery";
  }
  return "family_bills";
}

function relatableDailyAnchor(dailyNum: number, isBm: boolean): string {
  if (dailyNum <= 6) return isBm ? "Lebih murah daripada secawan kopi harian." : "Less than a daily cup of coffee.";
  if (dailyNum <= 15) return isBm ? "Sekitar harga satu hidangan makan tengah hari." : "Roughly the price of one weekday lunch.";
  if (dailyNum <= 25) return isBm ? "Sekitar harga satu makan malam ringkas di kafe." : "Roughly the cost of one casual café meal.";
  return isBm ? "Sebahagian kecil bajet harian yang dirancang." : "A small, planned slice of your daily budget.";
}

export function buildEmotionalStory(
  state: ProposalState,
  chosenPriority?: StoryPriorityId,
  requestedHeroIdx?: number,
): EmotionalStoryData {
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
  const planName = (hero.plan_name || state.plan_name || "Great Eastern Plan").trim();
  const monthlyMyr = parseMoney(hero.monthly_myr);
  const annualMyr = parseMoney(hero.annual_myr) || new Decimal(monthlyMyr).times(12).toDecimalPlaces(2).toNumber();
  const dailyMyr = dailyEstimate(annualMyr) || "0.00";
  const dailyNum = Number(dailyMyr) || 0;
  const sumCoveredMyr = parseMoney(hero.sum_covered_myr);
  const medLimitText = extractMedicalLimitText(hero, visible, heroIndex);
  const ciCoverMyr = extractCiCoverMyr(hero, visible, sumCoveredMyr);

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
    momentKicker = isBm ? "DETIK JAM 2 PAGI" : "THE 2 AM MOMENT";
    momentHeadline = isBm
      ? `${clientName}, satu bil hospital swasta tidak menunggu simpanan anda cukup.`
      : `${clientName}, a private hospital counter doesn't wait until you're ready.`;
    momentSub = isBm
      ? "Simpanan yang dikumpul bertahun-tahun boleh susut dalam satu minggu kemasukan."
      : "Savings built quietly over years can vanish in one unexpected admission.";
    momentArt = "medical-shock";

    contrastKicker = isBm ? "DUA HARI ESOK YANG BERBEZA" : "TWO DIFFERENT TOMORROWS";
    contrastArt = "medical-gap";
    withoutBadge = isBm ? "TANPA PERISAI PERIBADI" : "WITHOUT PERSONAL SHIELD";
    withoutHeadline = isBm ? "Simpanan sendiri jadi benteng terakhir" : "Your own savings take the hit";
    withoutLine = isBm
      ? "Kad syarikat ada had dan hilang sebaik sahaja bertukar kerja atau bersara."
      : "Company cards carry caps and disappear the day you change jobs or retire.";
    withBadge = isBm ? `DENGAN ${hero.label.toUpperCase()}` : `WITH ${hero.label.toUpperCase()}`;
    withHeadline = isBm ? `Perisai ${shieldVal} sedia hadapi bil` : `${shieldVal} shield steps in first`;
    withLine = isBm
      ? "Simpanan peribadi anda kekal utuh - fokus penuh pada kesembuhan."
      : "Your hard-earned savings stay untouched while you focus on healing.";

    reframeAnchorLabel = isBm ? "Perisai Hospital Anda" : "Your Hospital Shield";
    reframeAnchorValue = shieldVal;
    bridgeRowIndices = findRowIndices(visible, [/annual\s*limit|had\s*tahunan|deductible|deduktibel|medical|room|hospital/i]);
  } else if (activePriority === "income_recovery") {
    const cushionVal = fmtRm(ciCoverMyr || sumCoveredMyr);
    momentKicker = isBm ? "SALAH FAHAM PALING BESAR" : "THE QUIET BLIND SPOT";
    momentHeadline = isBm
      ? `${clientName}, kad perubatan bayar hospital. Siapa bayar bil rumah?`
      : `${clientName}, your medical card pays the hospital. Who pays the house bills?`;
    momentSub = isBm
      ? "Apabila penyakit kritikal memaksa anda berehat 2 tahun, ansuran bank tetap berjalan."
      : "When recovery forces you off work for 2 years, the mortgage and groceries never pause.";
    momentArt = "ci-shock";

    contrastKicker = isBm ? "DUA CARA PEMULIHAN" : "TWO VERY DIFFERENT RECOVERIES";
    contrastArt = "ci-gap";
    withoutBadge = isBm ? "TANPA KUSYEN GAJI" : "WITHOUT INCOME CUSHION";
    withoutHeadline = isBm ? "Pulih dalam tekanan wang" : "Forced back to work too soon";
    withoutLine = isBm
      ? "Simpanan kecemasan habis cepat - terpaksa bekerja semula sebelum pulih sepenuhnya."
      : "Emergency cash drains fast, piling money stress on top of recovery.";
    withBadge = isBm ? `DENGAN ${hero.label.toUpperCase()}` : `WITH ${hero.label.toUpperCase()}`;
    withHeadline = isBm ? `${cushionVal} tunai terus ke akaun anda` : `${cushionVal} cash directly to you`;
    withLine = isBm
      ? "Anda kawal setiap ringgit untuk ganti gaji sementara dan sembuh dengan tenang."
      : "You control every ringgit to keep household bills paid while you heal calmly.";

    reframeAnchorLabel = isBm ? "Kusyen Tunai Pemulihan" : "Your Recovery Cash Cushion";
    reframeAnchorValue = cushionVal;
    bridgeRowIndices = findRowIndices(visible, [/critical\s*illness|\bci\b|penyakit\s*kritikal|death|tpd|sum\s*covered/i]);
  } else {
    const fundVal = fmtRm(sumCoveredMyr);
    momentKicker = isBm ? "REALITI YANG JARANG DIBINCANG" : "THE QUIET TRUTH";
    momentHeadline = isBm
      ? `${clientName}, gaji boleh berhenti hari ini. Komitmen rumah tetap sampai esok.`
      : `${clientName}, the paycheck can stop today. The bills still arrive tomorrow.`;
    momentSub = isBm
      ? "Semua keselesaan di rumah berjalan lancar hari ini kerana satu perkara: anda masih ada."
      : "Everything at home runs smoothly today for one quiet reason: you are here.";
    momentArt = "breadwinner-shock";

    contrastKicker = isBm ? "DUA HARI ESOK YANG BERBEZA" : "TWO DIFFERENT TOMORROWS";
    contrastArt = "breadwinner-gap";
    withoutBadge = isBm ? "TANPA PERISAI KELUARGA" : "WITHOUT FAMILY SHIELD";
    withoutHeadline = isBm ? "Keluarga hadapi jurang tunai serta-merta" : "Family scrambles while accounts freeze";
    withoutLine = frozenLine;
    withBadge = isBm ? `DENGAN ${hero.label.toUpperCase()}` : `WITH ${hero.label.toUpperCase()}`;
    withHeadline = isBm ? `${fundVal} ketenangan sedia dari Hari 1` : `${fundVal} lifeline ready from Day 1`;
    withLine = estateLine;

    reframeAnchorLabel = isBm ? "Dana Perlindungan Keluarga" : "Your Family Lifeline";
    reframeAnchorValue = fundVal;
    bridgeRowIndices = findRowIndices(visible, [/death|tpd|sum\s*covered|kematian|khairat|hibah|cash\s*value/i]);
  }

  // Fallback so Scene 4 bridge always highlights at least the top meaningful rows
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
    reframeKicker: isBm ? "PERSPEKTIF SEBENAR" : "THE QUIET REFRAME",
    reframeAnchorLabel,
    reframeAnchorValue,
    reframeDailyLine: isBm
      ? `Bukan ${reframeAnchorValue} dari poket anda. Hanya RM ${dailyMyr}/hari.`
      : `Not ${reframeAnchorValue} out of pocket. Just RM ${dailyMyr}/day.`,
    reframeRelatable: relatableDailyAnchor(dailyNum, isBm),
    bridgeQuestion: isBm
      ? `Ingin tahu bagaimana RM ${dailyMyr}/hari melindungi semua ini secara terperinci?`
      : `Curious how RM ${dailyMyr}/day actually covers all of this on paper?`,
    bridgeSub: isBm
      ? `Kami sudah tandakan ${bridgeRowIndices.length} baris utama dalam jadual sebut harga anda supaya mudah disemak bersama.`
      : `We've spotlighted the exact ${bridgeRowIndices.length} rows behind this story inside your live quotation table.`,
    bridgeCta: isBm ? "Lihat Pecahan Penuh →" : "Show Me How It Works →",
    bridgeRowIndices,
    disclaimer: isBm
      ? `Ilustrasi cerita pendidikan sahaja berdasarkan sebut harga MPOS. Tertakluk kepada terma rasmi ${planNoun} Great Eastern.`
      : `Educational story illustration based on your MPOS quotation. Subject to official Great Eastern ${planNoun} terms.`,
  };
}
