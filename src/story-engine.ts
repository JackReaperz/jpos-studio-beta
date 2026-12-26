import { Decimal } from "decimal.js";
import { dailyEstimate } from "./money";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import { artKeyForAct, type StoryArtKey } from "./story-art";
import type {
  DocLang,
  OptionItem,
  ProposalState,
  ResolvedStoryArchetype,
  StoryArchetypeId,
  StoryPathView,
} from "./types";

export interface StoryStat {
  label: string;
  value: string;
  tone?: "neutral" | "warn" | "good" | "amber";
}

export interface StoryComparisonSide {
  heading: string;
  badge: string;
  headline: string;
  points: string[];
}

export interface StoryAct {
  actNumber: 1 | 2 | 3 | 4 | 5;
  kicker: string;
  title: string;
  subtitle: string;
  narrative: string;
  artKey: StoryArtKey;
  stats: StoryStat[];
  withoutPlan?: StoryComparisonSide;
  withPlan?: StoryComparisonSide;
  reflectionPrompt: string;
  showMatrixProof?: boolean;
}

export interface StoryDeck {
  archetype: ResolvedStoryArchetype;
  archetypeRequested: StoryArchetypeId;
  archetypeLabel: string;
  lang: DocLang;
  productLine: "takaful" | "conventional";
  clientName: string;
  clientAge: number | "";
  protectingLabel: string;
  monthlyCommitmentsMyr: number;
  activeOptionIndex: number;
  activeOptionLabel: string;
  planName: string;
  monthlyMyr: number;
  annualMyr: number;
  dailyMyr: string;
  sumCoveredMyr: number;
  medicalAnnualLimit: string;
  medicalDeductible: string;
  pathView: StoryPathView;
  acts: [StoryAct, StoryAct, StoryAct, StoryAct, StoryAct];
  disclaimer: string;
  advisorName: string;
  agencyPhone: string;
}

function toNum(v: number | string | "" | null | undefined): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const cleaned = v.replace(/[^0-9.]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function findActiveOption(state: ProposalState): { option: OptionItem; index: number } {
  const visible = visibleProposal(state);
  const requested = state.story?.active_option_index;
  if (typeof requested === "number" && requested >= 0 && requested < visible.options.length) {
    return { option: visible.options[requested], index: requested };
  }
  const recIdx = visible.options.findIndex((o) => o.recommended);
  const idx = recIdx >= 0 ? recIdx : 0;
  return { option: visible.options[idx], index: idx };
}

function hasCiRider(option: OptionItem, state: ProposalState): boolean {
  const riders = option.riders?.length ? option.riders : state.riders || [];
  if (riders.some((r) => /critical\s*illness|\bci\b|penyakit\s*kritikal|early\s*ci|crisis/i.test(r.name))) {
    return true;
  }
  return state.matrix_rows.some((r) => /critical\s*illness|\bci\b|penyakit\s*kritikal/i.test(r.label));
}

function extractMedicalLimit(option: OptionItem, state: ProposalState, optIdx: number): string {
  if (option.medical_annual_limit && option.medical_annual_limit !== "-") return option.medical_annual_limit;
  const row = state.matrix_rows.find((r) => /annual\s*limit|had\s*tahunan|medical/i.test(r.label));
  const val = row?.values[optIdx];
  return val && val !== "-" ? val : "";
}

function extractDeductible(option: OptionItem, state: ProposalState, optIdx: number): string {
  if (option.medical_deductible && option.medical_deductible !== "-") return option.medical_deductible;
  const row = state.matrix_rows.find((r) => /deductible|deduktibel/i.test(r.label));
  const val = row?.values[optIdx];
  return val && val !== "-" ? val : "";
}

function extractCiCoverMyr(option: OptionItem, state: ProposalState, fallbackSum: number): number {
  const riders = option.riders?.length ? option.riders : state.riders || [];
  const ci = riders.find((r) => /critical\s*illness|\bci\b|penyakit\s*kritikal|early\s*ci|crisis/i.test(r.name));
  const val = toNum(ci?.sum_covered_myr);
  return val > 0 ? val : fallbackSum;
}

export function resolveArchetype(
  state: ProposalState,
  override?: StoryArchetypeId,
): ResolvedStoryArchetype {
  const req = override ?? state.story?.archetype ?? "auto";
  if (req !== "auto") return req;

  const { option, index } = findActiveOption(state);
  const theme = option.plan_theme || state.plan_theme;
  const planText = `${option.plan_name || ""} ${state.plan_name || ""}`.toLowerCase();

  if (theme === "majestik" || /majestik|yaqeen|legacy|wealth|saver/i.test(planText) || option.majestik_meta) {
    return "legacy";
  }

  const medLimit = extractMedicalLimit(option, state, index);
  const sumCovered = toNum(option.sum_covered_myr);
  if (medLimit && (sumCovered === 0 || sumCovered <= 100000 || /medi|shield|evolusi|signature/i.test(planText))) {
    return "medical";
  }

  if (hasCiRider(option, state) && sumCovered < 250000) {
    return "ci_freeze";
  }

  return "breadwinner";
}

export function getArchetypeLabel(archetype: ResolvedStoryArchetype, lang: DocLang, isTakaful: boolean): string {
  if (lang === "bm") {
    switch (archetype) {
      case "breadwinner":
        return isTakaful ? "Pelindung Keluarga & Hibah" : "Pelindung Pendapatan Keluarga";
      case "medical":
        return "Realiti Kos Hospital & Kad Perubatan";
      case "ci_freeze":
        return "Pendapatan Terhenti (Penyakit Kritikal)";
      case "legacy":
        return "Warisan & Simpanan Berdisiplin";
    }
  }
  switch (archetype) {
    case "breadwinner":
      return isTakaful ? "Breadwinner & Hibah Shield" : "Breadwinner & Family Income Shield";
    case "medical":
      return "Medical Card & Hospital Inflation Reality";
    case "ci_freeze":
      return "Critical Illness Income Freeze";
    case "legacy":
      return "Legacy & Wealth Preservation";
  }
}

function formatRunway(sumMyr: number, monthlyCommitments: number, lang: DocLang): { months: number; yearsText: string } {
  if (sumMyr <= 0 || monthlyCommitments <= 0) {
    return { months: 0, yearsText: lang === "bm" ? "0 tahun" : "0 years" };
  }
  const months = new Decimal(sumMyr).dividedBy(monthlyCommitments).toDecimalPlaces(0, Decimal.ROUND_DOWN).toNumber();
  const years = new Decimal(sumMyr).dividedBy(new Decimal(monthlyCommitments).times(12)).toDecimalPlaces(1).toNumber();
  const yearsText = lang === "bm" ? `${years} tahun (${months} bulan)` : `${years} years (${months} months)`;
  return { months, yearsText };
}

export function buildStoryDeck(state: ProposalState): StoryDeck {
  const lang: DocLang = state.doc_lang === "bm" ? "bm" : "en";
  const isBm = lang === "bm";
  const isTakaful = state.product_line !== "conventional";
  const { option, index } = findActiveOption(state);
  const archetypeRequested: StoryArchetypeId = state.story?.archetype ?? "auto";
  const archetype = resolveArchetype(state, archetypeRequested);
  const pathView: StoryPathView = state.story?.path_view ?? "both";

  const clientName = (state.client_name || "").trim() || (isBm ? "Anda" : "You");
  const protectingLabel =
    (state.story?.protecting_label || "").trim() ||
    (isBm ? "keluarga tersayang" : "the people who count on you");

  const monthlyMyr = toNum(option.monthly_myr);
  const annualMyr = toNum(option.annual_myr) || new Decimal(monthlyMyr).times(12).toDecimalPlaces(2).toNumber();
  const dailyMyr = dailyEstimate(annualMyr) || "0.00";
  const sumCoveredMyr = toNum(option.sum_covered_myr);
  const planName = (option.plan_name || state.plan_name || "Great Eastern Plan").trim();
  const medicalAnnualLimit = extractMedicalLimit(option, state, index) || (isBm ? "Rujuk Matriks" : "See Matrix");
  const medicalDeductible = extractDeductible(option, state, index) || (isBm ? "Standard" : "Standard");

  const rawCommit = toNum(state.story?.monthly_commitments_myr);
  const monthlyCommitmentsMyr = rawCommit > 0 ? rawCommit : 4500;
  const runway = formatRunway(sumCoveredMyr, monthlyCommitmentsMyr, lang);
  const ciCoverMyr = extractCiCoverMyr(option, state, sumCoveredMyr);
  const ciRunway = formatRunway(ciCoverMyr, monthlyCommitmentsMyr, lang);

  // Terminology tokens strictly locked to Takaful vs Conventional
  const payTermWord = isTakaful
    ? isBm
      ? "sumbangan"
      : "contribution"
    : isBm
      ? "premium"
      : "premium";
  const planNoun = isTakaful
    ? isBm
      ? "sijil Takaful"
      : "Takaful certificate"
    : isBm
      ? "polisi insurans"
      : "insurance policy";
  const estateWord = isTakaful
    ? isBm
      ? "Hibah Takaful (pantas & di luar pembekuan Faraid)"
      : "Hibah Takaful (direct payout outside frozen Faraid probate)"
    : isBm
      ? "Penamaan Terus (pampasan pantas kepada keluarga)"
      : "Direct Nomination (fast liquidity outside frozen estate probate)";
  const frozenWord = isTakaful
    ? isBm
      ? "Akaun dibekukan sementara urusan Faraid & pusaka (6 hingga 24 bulan)"
      : "Accounts frozen during Faraid & estate administration (6 to 24 months)"
    : isBm
      ? "Akaun dibekukan sementara urusan pusaka & mahkamah (6 hingga 24 bulan)"
      : "Accounts frozen during probate & estate administration (6 to 24 months)";

  const milestones = option.cash_value_projection?.length
    ? option.cash_value_projection
    : state.cash_value_projection || [];
  const lastMilestone = milestones.length > 0 ? milestones[milestones.length - 1] : null;
  const tenYearCash = new Decimal(monthlyCommitmentsMyr).times(12).times(2).toNumber(); // 2-year recovery cost
  const hospitalShockMyr = 120000;

  let acts: [StoryAct, StoryAct, StoryAct, StoryAct, StoryAct];

  if (archetype === "medical") {
    acts = [
      {
        actNumber: 1,
        kicker: isBm ? "BABAK 1 · REALITI HARI INI" : "ACT 1 · TODAY'S REALITY",
        title: isBm
          ? `${clientName}, simpanan anda dibina bertahun-tahun.`
          : `${clientName}, your savings took years of hard work to build.`,
        subtitle: isBm
          ? `Komitmen bulanan ${fmtRm(monthlyCommitmentsMyr)} untuk ${protectingLabel}.`
          : `${fmtRm(monthlyCommitmentsMyr)}/month keeping life moving for ${protectingLabel}.`,
        narrative: isBm
          ? `Setiap bulan, anda bekerja keras memastikan bil rumah, keluarga, dan simpanan masa depan ${protectingLabel} sentiasa teratur. Selagi badan sihat, semuanya rasa terkawal.`
          : `Every month, you work hard to keep bills paid and savings growing for ${protectingLabel}. While health is on your side, everything feels steady and under control.`,
        artKey: artKeyForAct("medical", 1),
        stats: [
          { label: isBm ? "Komitmen Bulanan" : "Monthly Commitments", value: fmtRm(monthlyCommitmentsMyr), tone: "neutral" },
          { label: isBm ? "Yang Dilindungi" : "Protecting", value: protectingLabel, tone: "good" },
        ],
        reflectionPrompt: isBm
          ? "Soalan ringkas: Berapa lama masa diambil untuk kumpul simpanan kecemasan anda hari ini?"
          : "Quick thought: How many years did it take to build the savings sitting in your account today?",
      },
      {
        actNumber: 2,
        kicker: isBm ? "BABAK 2 · KEJUTAN HOSPITAL SWASTA" : "ACT 2 · THE UNEXPECTED ADMISSION",
        title: isBm
          ? "Satu kemasukan hospital swasta boleh ubah segalanya."
          : "One private hospital admission can erase years of saving.",
        subtitle: isBm
          ? "Inflasi perubatan Malaysia meningkat sekitar 12% hingga 15% setahun."
          : "Malaysian private medical inflation climbs roughly 12% to 15% every year.",
        narrative: isBm
          ? `Pembedahan jantung, kanser, atau kemalangan serius di hospital swasta Malaysia mudah mencecah ${fmtRm(hospitalShockMyr)} atau lebih. Kad perubatan syarikat pula ada had tahunan dan hilang sebaik sahaja anda bertukar kerja atau bersara.`
          : `A major surgery, cancer treatment, or serious accident at a Malaysian private hospital can easily reach ${fmtRm(hospitalShockMyr)} or more. Company medical cards often carry tight caps and disappear the day you switch jobs or retire.`,
        artKey: artKeyForAct("medical", 2),
        stats: [
          { label: isBm ? "Anggaran Bil Kritikal" : "Typical Major Bill", value: `${fmtRm(hospitalShockMyr)}+`, tone: "warn" },
          { label: isBm ? "Inflasi Perubatan MY" : "MY Medical Inflation", value: "12% - 15% / yr", tone: "amber" },
        ],
        reflectionPrompt: isBm
          ? "Jika bil RM 120,000 sampai minggu depan, dari akaun mana bayaran itu akan keluar?"
          : "If a RM 120,000 hospital bill arrived next week, which account would have to pay it?",
      },
      {
        actNumber: 3,
        kicker: isBm ? "BABAK 3 · JURANG SEBENAR" : "ACT 3 · THE REAL GAP",
        title: isBm
          ? "Simpanan peribadi vs Perisai Perubatan."
          : "Personal savings vs a dedicated Medical Shield.",
        subtitle: isBm
          ? "Lihat perbezaan apabila bil besar tiba secara mengejut."
          : "See what happens to your life savings the moment a major bill hits.",
        narrative: isBm
          ? "Tanpa had perubatan peribadi yang mencukupi, hospital tetap perlu dibayar dahulu. Pilihan yang tinggal hanyalah mengorek simpanan, menjual aset, atau menunggu giliran panjang."
          : "Without a strong personal medical limit, the hospital still needs payment. The only fallback left is draining personal savings, liquidating investments, or delaying care.",
        artKey: artKeyForAct("medical", 3),
        stats: [
          { label: isBm ? "Had Tahunan Pelan Ini" : "Quoted Annual Limit", value: medicalAnnualLimit, tone: "good" },
          { label: isBm ? "Deduktibel" : "Deductible", value: medicalDeductible, tone: "neutral" },
        ],
        withoutPlan: {
          heading: isBm ? "Tanpa Perisai Peribadi" : "Without Personal Shield",
          badge: isBm ? "RISIKO SIMPANAN" : "SAVINGS AT RISK",
          headline: isBm ? `Bayar sendiri sehingga ${fmtRm(hospitalShockMyr)}+` : `Out-of-pocket hit of ${fmtRm(hospitalShockMyr)}+`,
          points: isBm
            ? [
                "Simpanan bertahun-tahun habis dalam beberapa minggu.",
                "Bergantung pada kad syarikat yang terhad & tidak kekal.",
                "Tekanan kewangan tambahan ketika sepatutnya fokus sembuh.",
              ]
            : [
                "Years of hard-earned savings drained in weeks.",
                "Reliance on a rented company card that stops when employment ends.",
                "Financial stress piled on top of a medical emergency.",
              ],
        },
        withPlan: {
          heading: isBm ? `Dengan ${option.label}` : `With ${option.label}`,
          badge: isBm ? "SIMPANAN TERJAGA" : "SAVINGS PROTECTED",
          headline: isBm ? `Had Tahunan ${medicalAnnualLimit}` : `${medicalAnnualLimit} Annual Limit`,
          points: isBm
            ? [
                `Hospital dibayar melalui ${planNoun} (${planName}).`,
                `Deduktibel jelas: ${medicalDeductible}.`,
                `Hanya sekitar RM ${dailyMyr}/hari (${fmtRm(monthlyMyr)}/bulan) untuk lindungi simpanan anda.`,
              ]
            : [
                `Hospital bills handled by your ${planNoun} (${planName}).`,
                `Clear deductible structure: ${medicalDeductible}.`,
                `Around RM ${dailyMyr}/day (${fmtRm(monthlyMyr)}/month) to ring-fence your life savings.`,
              ],
        },
        reflectionPrompt: isBm
          ? "Mana lebih tenang - bayar sedikit setiap bulan yang dirancang, atau bayar bil besar secara mengejut?"
          : "Which feels calmer - a small planned monthly amount, or an unplanned six-figure hospital bill?",
      },
      {
        actNumber: 4,
        kicker: isBm ? "BABAK 4 · PERISAI ANDA" : "ACT 4 · YOUR SHIELD IN NUMBERS",
        title: isBm
          ? `Tukar risiko besar kepada ${payTermWord} kecil RM ${dailyMyr}/hari.`
          : `Trade a huge unknown bill for RM ${dailyMyr}/day.`,
        subtitle: isBm
          ? `${planName} - ${option.label}`
          : `${planName} - ${option.label}`,
        narrative: isBm
          ? `Dengan ${payTermWord} ${fmtRm(monthlyMyr)} sebulan (${fmtRm(annualMyr)} setahun), anda memindahkan risiko bil hospital besar daripada poket sendiri kepada perisai perubatan yang ikut anda walaupun bertukar kerjaya.`
          : `For a planned ${payTermWord} of ${fmtRm(monthlyMyr)}/month (${fmtRm(annualMyr)}/year), you transfer catastrophic hospital risk off your family's shoulders into a personal shield that stays with you across every career move.`,
        artKey: artKeyForAct("medical", 4),
        stats: [
          { label: isBm ? "Anggaran Harian" : "Daily Estimate", value: `RM ${dailyMyr}/day`, tone: "amber" },
          { label: isBm ? "Bulanan" : "Monthly", value: fmtRm(monthlyMyr), tone: "good" },
          { label: isBm ? "Had Tahunan" : "Annual Limit", value: medicalAnnualLimit, tone: "good" },
        ],
        withoutPlan: {
          heading: isBm ? "Jika Tangguh" : "If You Wait",
          badge: isBm ? "RISIKO KESIHATAN" : "HEALTH RISK",
          headline: isBm ? "Rekod kesihatan boleh berubah bila-bila" : "Health eligibility can change overnight",
          points: isBm
            ? ["Penyakit sedia ada tidak lagi dilindungi selepas didiagnosis.", "Kadar meningkat setiap kali umur bertambah."]
            : ["Once a condition is diagnosed, it is usually excluded.", "Rates climb with every birthday."],
        },
        withPlan: {
          heading: isBm ? "Kunci Semasa Sihat" : "Lock In While Healthy",
          badge: isBm ? "TERJAMIN MASUK" : "LOCKED IN",
          headline: isBm ? `${fmtRm(monthlyMyr)}/bulan - simpanan kekal selamat` : `${fmtRm(monthlyMyr)}/month - savings stay intact`,
          points: isBm
            ? [`Had perubatan ${medicalAnnualLimit} bersedia bila diperlukan.`, "Keluarga tidak perlu risau tentang kos bilik & rawatan."]
            : [`${medicalAnnualLimit} medical limit standing by when needed.`, "Your family focuses on recovery, not hospital invoices."],
        },
        reflectionPrompt: isBm
          ? "Jika hari ini kesihatan masih lulus penuh, adakah angka RM/hari ini masuk akal untuk bajet anda?"
          : "While your health still qualifies cleanly today, does this RM/day figure feel comfortable for your budget?",
      },
      {
        actNumber: 5,
        kicker: isBm ? "BABAK 5 · KEPUTUSAN & BUKTI" : "ACT 5 · YOUR CHOICE & PROOF",
        title: isBm
          ? "Bukan tentang membeli pelan - ini tentang menjaga ketenangan anda."
          : "This isn't about buying a plan - it's about protecting your peace.",
        subtitle: isBm
          ? "Semak semua angka penuh dalam Matriks Perbandingan di bawah."
          : "Verify every exact figure side by side in the Comparison Matrix below.",
        narrative: isBm
          ? `Anda sudah nampak ceritanya. Sekarang mari semak fakta penuh pelan ${planName} (${option.label}) supaya anda dan pasangan boleh buat keputusan dengan tenang dan yakin.`
          : `Now that the story is clear, let's verify the exact facts of ${planName} (${option.label}) side by side so you and your family can decide with complete confidence.`,
        artKey: artKeyForAct("medical", 5),
        stats: [
          { label: isBm ? "Pelan Disyorkan" : "Spotlight Option", value: option.label, tone: "good" },
          { label: isBm ? "Sumbangan / Premium" : isTakaful ? "Contribution" : "Premium", value: `${fmtRm(monthlyMyr)}/mo`, tone: "amber" },
          { label: isBm ? "Had Perubatan" : "Medical Limit", value: medicalAnnualLimit, tone: "good" },
        ],
        reflectionPrompt: isBm
          ? "Sedia untuk lihat Matriks Perbandingan penuh bersama-sama?"
          : "Ready to open the full Comparison Matrix proof sheet together?",
        showMatrixProof: true,
      },
    ];
  } else if (archetype === "ci_freeze") {
    acts = [
      {
        actNumber: 1,
        kicker: isBm ? "BABAK 1 · ENJIN PENDAPATAN" : "ACT 1 · THE INCOME ENGINE",
        title: isBm
          ? `${clientName}, pendapatan bulanan anda menggerakkan seluruh rumah.`
          : `${clientName}, your monthly income powers everything at home.`,
        subtitle: isBm
          ? `${fmtRm(monthlyCommitmentsMyr)}/bulan diperlukan secara konsisten untuk ${protectingLabel}.`
          : `${fmtRm(monthlyCommitmentsMyr)}/month keeps life running smoothly for ${protectingLabel}.`,
        narrative: isBm
          ? `Ansuran rumah, kereta, bil utiliti, dan keperluan ${protectingLabel} bergantung pada satu enjin utama: keupayaan anda untuk bekerja dan menjana pendapatan setiap bulan.`
          : `The mortgage, car, groceries, and everyday comfort of ${protectingLabel} all depend on one engine: your ability to earn a paycheck every single month.`,
        artKey: artKeyForAct("ci_freeze", 1),
        stats: [
          { label: isBm ? "Komitmen Bulanan" : "Monthly Bills", value: fmtRm(monthlyCommitmentsMyr), tone: "neutral" },
          { label: isBm ? "Kos 2 Tahun Pemulihan" : "2-Year Recovery Need", value: fmtRm(tenYearCash), tone: "amber" },
        ],
        reflectionPrompt: isBm
          ? "Jika gaji terhenti 24 bulan untuk rawatan, siapa yang akan membayar bil rumah?"
          : "If your paycheck stopped for 24 months while you recover, who pays the house bills?",
      },
      {
        actNumber: 2,
        kicker: isBm ? "BABAK 2 · SALAH FAHAM BIASA" : "ACT 2 · THE HIDDEN BLIND SPOT",
        title: isBm
          ? "Kad perubatan bayar hospital. Siapa bayar bil rumah?"
          : "Your medical card pays the hospital. Who pays the mortgage?",
        subtitle: isBm
          ? "Ramai yang terselamat daripada penyakit kritikal - tetapi kewangan lumpuh."
          : "Modern medicine helps more people survive critical illness - recovery still takes 2 to 3 years.",
        narrative: isBm
          ? "Apabila penyakit kritikal menyerang, kad perubatan menyelesaikan bil hospital. Namun bank, bil elektrik, susu anak, dan kos penjagaan di rumah tetap berjalan walaupun anda cuti tanpa gaji."
          : "When a critical illness strikes, your medical card settles the hospital bill. Yet the bank mortgage, groceries, school fees, and home recovery costs never pause while you are on unpaid medical leave.",
        artKey: artKeyForAct("ci_freeze", 2),
        stats: [
          { label: isBm ? "Tempoh Pemulihan Biasa" : "Typical Recovery", value: isBm ? "2 - 3 tahun" : "2 - 3 years", tone: "warn" },
          { label: isBm ? "Jurang 24 Bulan" : "24-Month Bill Load", value: fmtRm(tenYearCash), tone: "warn" },
        ],
        reflectionPrompt: isBm
          ? "Bolehkah seseorang sembuh dengan tenang jika setiap bulan risau tentang ansuran rumah?"
          : "Can anyone truly focus on healing if every month is a battle to pay the bills?",
      },
      {
        actNumber: 3,
        kicker: isBm ? "BABAK 3 · BANDINGAN DUA JALAN" : "ACT 3 · TWO VERY DIFFERENT RECOVERIES",
        title: isBm
          ? "Pulih dalam tekanan vs Pulih dengan kusyen tunai."
          : "Recovering in panic vs recovering with cash runway.",
        subtitle: isBm
          ? "Perbezaan nyata apabila dana tunai sekaligus masuk ke akaun anda."
          : "The real difference when a lump-sum payout lands directly in your account.",
        narrative: isBm
          ? "Dana Penyakit Kritikal dibayar terus kepada anda - bukan kepada hospital. Anda bebas menggunakannya untuk menggantikan gaji, membayar komitmen bulanan, atau mendapatkan rawatan tambahan."
          : "Critical Illness cover pays cash directly to you - not the hospital. You control every ringgit: replacing your paycheck, keeping bills paid, and giving yourself time to heal properly.",
        artKey: artKeyForAct("ci_freeze", 3),
        stats: [
          { label: isBm ? "Dana Tunai Dilindungi" : "Lump-Sum Cushion", value: fmtRm(ciCoverMyr), tone: "good" },
          { label: isBm ? "Tempoh Kusyen Komitmen" : "Bills Runway", value: ciRunway.yearsText, tone: "good" },
        ],
        withoutPlan: {
          heading: isBm ? "Tanpa Perlindungan Pendapatan CI" : "Without CI Income Cushion",
          badge: isBm ? "GAJI TERHENTI" : "INCOME FROZEN",
          headline: isBm ? `Perlu cari ${fmtRm(tenYearCash)} sendiri untuk 2 tahun` : `Must self-fund ${fmtRm(tenYearCash)} over 2 years`,
          points: isBm
            ? [
                "Terpaksa kembali bekerja terlalu awal sebelum benar-benar pulih.",
                "Simpanan persaraan dan aset keluarga terpaksa dicairkan.",
              ]
            : [
                "Forced back to work too early before full recovery.",
                "Retirement savings and family assets liquidated under stress.",
              ],
        },
        withPlan: {
          heading: isBm ? `Dengan ${option.label}` : `With ${option.label}`,
          badge: isBm ? "FOKUS SEMBUH" : "PROTECTED RECOVERY",
          headline: isBm ? `${fmtRm(ciCoverMyr)} tunai terus (~${ciRunway.yearsText} bil)` : `${fmtRm(ciCoverMyr)} cash cushion (~${ciRunway.yearsText} of bills)`,
          points: isBm
            ? [
                "Bayaran sekaligus terus ke akaun anda untuk ganti gaji.",
                `Komitmen ${fmtRm(monthlyCommitmentsMyr)}/bulan untuk ${protectingLabel} terus berjalan.`,
              ]
            : [
                "Lump-sum cash paid directly to you to replace lost income.",
                `${fmtRm(monthlyCommitmentsMyr)}/month commitments for ${protectingLabel} stay paid.`,
              ],
        },
        reflectionPrompt: isBm
          ? `Berapa besar kelegaan jika ${ciRunway.yearsText} komitmen rumah sudah ditampung siap-siap?`
          : `How much lighter would recovery feel knowing ${ciRunway.yearsText} of household bills are already covered?`,
      },
      {
        actNumber: 4,
        kicker: isBm ? "BABAK 4 · KOS SEBENAR KETENANGAN" : "ACT 4 · THE REAL COST OF PEACE",
        title: isBm
          ? `Lindungi pendapatan anda dengan RM ${dailyMyr}/hari.`
          : `Protect your recovery runway for RM ${dailyMyr}/day.`,
        subtitle: isBm ? `${planName} - ${option.label}` : `${planName} - ${option.label}`,
        narrative: isBm
          ? `Dengan ${payTermWord} terancang ${fmtRm(monthlyMyr)}/bulan, anda membeli masa untuk sembuh tanpa mengorbankan gaya hidup ${protectingLabel}.`
          : `For a planned ${payTermWord} of ${fmtRm(monthlyMyr)}/month, you buy yourself the dignity and time to heal without sacrificing ${protectingLabel}'s stability.`,
        artKey: artKeyForAct("ci_freeze", 4),
        stats: [
          { label: isBm ? "Anggaran Harian" : "Daily Estimate", value: `RM ${dailyMyr}/day`, tone: "amber" },
          { label: isBm ? "Bulanan" : "Monthly", value: fmtRm(monthlyMyr), tone: "good" },
          { label: isBm ? "Kusyen Tunai" : "Cash Cushion", value: fmtRm(ciCoverMyr), tone: "good" },
        ],
        withoutPlan: {
          heading: isBm ? "Harap Simpanan Sendiri" : "Self-Insure From Savings",
          badge: isBm ? "BERISIKO" : "FRAGILE",
          headline: isBm ? "Satu diagnosis boleh hapus simpanan bertahun" : "One diagnosis can wipe out years of saving",
          points: isBm
            ? ["Simpanan kecemasan biasanya hanya bertahan 3 hingga 6 bulan."]
            : ["Most emergency funds only last 3 to 6 months."],
        },
        withPlan: {
          heading: isBm ? "Kunci Kusyen Pendapatan" : "Lock In Income Cushion",
          badge: isBm ? "TERATUR" : "RESILIENT",
          headline: isBm ? `${ciRunway.yearsText} ketenangan untuk ${fmtRm(monthlyMyr)}/bulan` : `${ciRunway.yearsText} of breathing room for ${fmtRm(monthlyMyr)}/month`,
          points: isBm
            ? ["Gaji sementara terjamin walaupun perlu berehat panjang."]
            : ["Your household keeps running even if you need extended rest."],
        },
        reflectionPrompt: isBm
          ? "Adakah ini perlindungan yang anda mahu ada sebelum apa-apa berlaku?"
          : "Is this the kind of cushion you would want in place before anything happens?",
      },
      {
        actNumber: 5,
        kicker: isBm ? "BABAK 5 · KEPUTUSAN & BUKTI" : "ACT 5 · YOUR CHOICE & PROOF",
        title: isBm
          ? "Sembuh dengan tenang, bukan dengan risau bil."
          : "Heal with peace of mind, not with financial panic.",
        subtitle: isBm
          ? "Semak butiran penuh dalam Matriks Perbandingan di bawah."
          : "Review every exact rider and figure in the Comparison Matrix below.",
        narrative: isBm
          ? `Semua angka sebenar untuk ${planName} (${option.label}) ada dalam helaian bukti di bawah untuk anda semak bersama pasangan.`
          : `Every exact figure for ${planName} (${option.label}) is laid out transparently in the proof sheet below for you and your family to review.`,
        artKey: artKeyForAct("ci_freeze", 5),
        stats: [
          { label: isBm ? "Pilihan" : "Option", value: option.label, tone: "good" },
          { label: isBm ? "Bulanan" : "Monthly", value: fmtRm(monthlyMyr), tone: "amber" },
          { label: isBm ? "Kusyen Tunai" : "Cash Cushion", value: fmtRm(ciCoverMyr), tone: "good" },
        ],
        reflectionPrompt: isBm
          ? "Mari kita semak Matriks Perbandingan penuh sekarang."
          : "Let's walk through the full Comparison Matrix together.",
        showMatrixProof: true,
      },
    ];
  } else if (archetype === "legacy") {
    const paidLabel = lastMilestone ? fmtRm(lastMilestone.total_paid_myr) : fmtRm(new Decimal(annualMyr).times(20).toNumber());
    const highLabel = lastMilestone ? fmtRm(lastMilestone.high_scenario_myr) : fmtRm(sumCoveredMyr);
    const lowLabel = lastMilestone ? fmtRm(lastMilestone.low_scenario_myr) : fmtRm(sumCoveredMyr);
    const milestoneLabel = lastMilestone?.milestone || (isBm ? "Tempoh Matang" : "Maturity Milestone");

    acts = [
      {
        actNumber: 1,
        kicker: isBm ? "BABAK 1 · VISI JANGKA PANJANG" : "ACT 1 · THE LONG-TERM VISION",
        title: isBm
          ? `${clientName}, kekayaan sebenar dibina dengan disiplin, bukan nasib.`
          : `${clientName}, lasting wealth is built with quiet discipline, not luck.`,
        subtitle: isBm
          ? `Membina asas masa depan dan warisan bersih untuk ${protectingLabel}.`
          : `Building structured milestones and a clean legacy for ${protectingLabel}.`,
        narrative: isBm
          ? `Ramai orang bekerja keras berpuluh tahun, tetapi tanpa struktur simpanan dan perlindungan yang jelas, wang mudah bocor kepada perbelanjaan harian dan inflasi.`
          : `Many people earn well for decades, yet without a structured savings and protection vehicle, idle cash quietly leaks into everyday spending and inflation.`,
        artKey: artKeyForAct("legacy", 1),
        stats: [
          { label: isBm ? "Komitmen Bulanan Pelan" : "Planned Monthly Allocation", value: fmtRm(monthlyMyr), tone: "good" },
          { label: isBm ? "Untuk" : "Dedicated For", value: protectingLabel, tone: "amber" },
        ],
        reflectionPrompt: isBm
          ? "10 hingga 20 tahun dari sekarang, apakah satu perkara yang anda mahu sudah tersedia untuk keluarga?"
          : "10 to 20 years from now, what is the one milestone you want already secured for your family?",
      },
      {
        actNumber: 2,
        kicker: isBm ? "BABAK 2 · HAKISAN MASA" : "ACT 2 · THE QUIET DRIFT",
        title: isBm
          ? "Tanpa sistem, wang yang 'nanti nak simpan' jarang kekal."
          : "Without a system, 'I'll save what's left' rarely stays saved.",
        subtitle: isBm
          ? "Simpanan biasa tiada perlindungan segera jika sesuatu berlaku di pertengahan jalan."
          : "Ordinary savings also have zero instant protection if life interrupts halfway.",
        narrative: isBm
          ? "Jika anda menyimpan sendiri di bank dan sesuatu berlaku pada tahun ke-2, keluarga hanya menerima baki kecil yang sempat disimpan - malah akaun boleh dibekukan sementara urusan pusaka."
          : "If you save alone in a bank account and life interrupts in year 2, your family only gets whatever little was saved so far - and accounts can be frozen during estate administration.",
        artKey: artKeyForAct("legacy", 2),
        stats: [
          { label: isBm ? "Perlindungan Serta-Merta" : "Instant Protection", value: fmtRm(sumCoveredMyr), tone: "good" },
          { label: isBm ? "Titik Semakan" : "Checkpoint", value: milestoneLabel, tone: "neutral" },
        ],
        reflectionPrompt: isBm
          ? "Bukankah lebih bijak jika simpanan anda juga membawa perisai segera dari hari pertama?"
          : "Wouldn't it be smarter if your long-term savings also carried an instant shield from day one?",
      },
      {
        actNumber: 3,
        kicker: isBm ? "BABAK 3 · DUA PENDEKATAN" : "ACT 3 · DRIFT VS STRUCTURE",
        title: isBm
          ? "Simpanan terbiar vs Pelan Warisan Berstruktur."
          : "Unstructured cash vs a Structured Legacy Plan.",
        subtitle: isBm
          ? "Angka unjuran nilai tunai adalah ilustrasi tidak dijamin (rujuk Jadual Manfaat)."
          : "Projected cash values are non-guaranteed illustrations (see Benefit Illustration).",
        narrative: isBm
          ? `Dengan ${planName}, setiap ${payTermWord} membina disiplin jangka panjang sambil meletakkan perlindungan ${fmtRm(sumCoveredMyr)} serta-merta untuk ${protectingLabel}.`
          : `With ${planName}, each planned ${payTermWord} builds disciplined long-term value while locking in ${fmtRm(sumCoveredMyr)} of immediate protection for ${protectingLabel}.`,
        artKey: artKeyForAct("legacy", 3),
        stats: [
          { label: isBm ? `Jumlah Dibayar (${milestoneLabel})` : `Total Paid (${milestoneLabel})`, value: paidLabel, tone: "neutral" },
          { label: isBm ? "Ilustrasi Rendah - Tinggi*" : "Illustrated Low - High*", value: `${lowLabel} - ${highLabel}`, tone: "amber" },
        ],
        withoutPlan: {
          heading: isBm ? "Simpan Sendiri Tanpa Struktur" : "Unstructured Saving",
          badge: isBm ? "TIADA PERISAI" : "NO SHIELD",
          headline: isBm ? "Tiada perlindungan segera & mudah terpakai" : "Easy to dip into & zero instant estate multiplier",
          points: isBm
            ? [
                "Mudah dikeluarkan untuk kehendak jangka pendek.",
                frozenWord,
              ]
            : [
                "Easy to dip into whenever short-term wants pop up.",
                frozenWord,
              ],
        },
        withPlan: {
          heading: isBm ? `Dengan ${option.label}` : `With ${option.label}`,
          badge: isBm ? "DISIPLIN + WARISAN" : "DISCIPLINE + LEGACY",
          headline: isBm ? `Perlindungan ${fmtRm(sumCoveredMyr)} + Nilai Ilustrasi*` : `${fmtRm(sumCoveredMyr)} Shield + Illustrated Value*`,
          points: isBm
            ? [
                `${estateWord}.`,
                `Ilustrasi ${milestoneLabel} (tidak dijamin): ${lowLabel} (Senario X) hingga ${highLabel} (Senario Y).`,
              ]
            : [
                `${estateWord}.`,
                `${milestoneLabel} non-guaranteed illustration: ${lowLabel} (Low) to ${highLabel} (High).`,
              ],
        },
        reflectionPrompt: isBm
          ? "Adakah struktur gabungan perlindungan + disiplin jangka panjang ini menepati matlamat anda?"
          : "Does combining immediate protection with structured long-term discipline match what you want to build?",
      },
      {
        actNumber: 4,
        kicker: isBm ? "BABAK 4 · KOMITMEN TERKAWAL" : "ACT 4 · CONTROLLED COMMITMENT",
        title: isBm
          ? `RM ${dailyMyr}/hari untuk legasi yang teratur.`
          : `RM ${dailyMyr}/day toward an intentional legacy.`,
        subtitle: isBm ? `${planName} - ${option.label}` : `${planName} - ${option.label}`,
        narrative: isBm
          ? `Anda mengasingkan ${fmtRm(monthlyMyr)}/bulan (${fmtRm(annualMyr)}/tahun) secara automatik supaya masa depan ${protectingLabel} terbina secara konsisten tanpa mengganggu aliran tunai harian.`
          : `You set aside ${fmtRm(monthlyMyr)}/month (${fmtRm(annualMyr)}/year) intentionally so ${protectingLabel}'s future grows steadily without straining today's cashflow.`,
        artKey: artKeyForAct("legacy", 4),
        stats: [
          { label: isBm ? "Anggaran Harian" : "Daily Estimate", value: `RM ${dailyMyr}/day`, tone: "amber" },
          { label: isBm ? "Bulanan" : "Monthly", value: fmtRm(monthlyMyr), tone: "good" },
          { label: isBm ? "Jumlah Dilindungi" : "Sum Covered", value: fmtRm(sumCoveredMyr), tone: "good" },
        ],
        withoutPlan: {
          heading: isBm ? "Tunggu 'Masa Sesuai'" : "Wait For 'Later'",
          badge: isBm ? "MASA BERLALU" : "TIME LOST",
          headline: isBm ? "Setiap tahun berlalu mengurangkan tempoh matang" : "Every delayed year shrinks your compounding horizon",
          points: isBm
            ? ["Tempoh simpanan menjadi lebih pendek dengan komitmen bulanan lebih tinggi."]
            : ["Shorter horizon means higher monthly effort later for the same goal."],
        },
        withPlan: {
          heading: isBm ? "Mula Hari Ini" : "Start Quietly Today",
          badge: isBm ? "BERDISIPLIN" : "INTENTIONAL",
          headline: isBm ? `${fmtRm(monthlyMyr)}/bulan - terlindung dari Hari 1` : `${fmtRm(monthlyMyr)}/month - protected from Day 1`,
          points: isBm
            ? ["Perlindungan serta-merta + semakan nilai tunai tidak dijamin yang telus."]
            : ["Day-1 protection plus transparent non-guaranteed milestone checkpoints."],
        },
        reflectionPrompt: isBm
          ? "Nota: Nilai tunai unjuran tidak dijamin dan bergantung pada prestasi dana. Adakah komitmen bulanan ini selesa untuk jangka panjang?"
          : "Note: Projected cash values are non-guaranteed and depend on fund performance. Does this monthly allocation feel comfortable long term?",
      },
      {
        actNumber: 5,
        kicker: isBm ? "BABAK 5 · KEPUTUSAN & BUKTI" : "ACT 5 · YOUR CHOICE & PROOF",
        title: isBm
          ? "Bina warisan yang jelas dan telus hari ini."
          : "Build a clear, transparent legacy today.",
        subtitle: isBm
          ? "Semak jadual penuh dan unjuran Senario X/Y dalam Matriks di bawah."
          : "Review the full schedule and Low/High illustrations in the Matrix below.",
        narrative: isBm
          ? `Mari semak keseluruhan fakta ${planName} (${option.label}) bersama-sama supaya setiap keputusan dibuat berdasarkan angka yang jelas.`
          : `Let's review every exact number of ${planName} (${option.label}) together so your decision rests on full clarity.`,
        artKey: artKeyForAct("legacy", 5),
        stats: [
          { label: isBm ? "Pilihan" : "Option", value: option.label, tone: "good" },
          { label: isBm ? "Bulanan" : "Monthly", value: fmtRm(monthlyMyr), tone: "amber" },
          { label: isBm ? "Jumlah Dilindungi" : "Sum Covered", value: fmtRm(sumCoveredMyr), tone: "good" },
        ],
        reflectionPrompt: isBm
          ? "Sedia untuk semak Matriks Perbandingan penuh bersama?"
          : "Ready to open the full Comparison Matrix proof sheet?",
        showMatrixProof: true,
      },
    ];
  } else {
    // Default flagship: Breadwinner / Hibah Estate Shield
    acts = [
      {
        actNumber: 1,
        kicker: isBm ? "BABAK 1 · KEHIDUPAN HARI INI" : "ACT 1 · TODAY'S LIFE",
        title: isBm
          ? `${clientName}, anda adalah tonggak ketenangan ${protectingLabel}.`
          : `${clientName}, you are the quiet pillar holding up ${protectingLabel}.`,
        subtitle: isBm
          ? `Komitmen keluarga sekitar ${fmtRm(monthlyCommitmentsMyr)} setiap bulan berjalan lancar kerana anda.`
          : `Around ${fmtRm(monthlyCommitmentsMyr)}/month keeps home life steady because you show up every day.`,
        narrative: isBm
          ? `Setiap bulan, ${protectingLabel} tidak perlu risau tentang bumbung rumah, makanan di atas meja, atau yuran sekolah. Semua itu berjalan lancar kerana satu perkara: anda masih ada dan masih mampu bekerja.`
          : `Every month, ${protectingLabel} don't have to worry about the roof over their heads, groceries on the table, or school fees. Everything runs smoothly for one simple reason: you are here.`,
        artKey: artKeyForAct("breadwinner", 1),
        stats: [
          { label: isBm ? "Komitmen Bulanan" : "Monthly Commitments", value: fmtRm(monthlyCommitmentsMyr), tone: "neutral" },
          { label: isBm ? "Komitmen Setahun" : "Yearly Household Need", value: fmtRm(new Decimal(monthlyCommitmentsMyr).times(12).toNumber()), tone: "amber" },
        ],
        reflectionPrompt: isBm
          ? `Jika anda ditakdirkan tiada esok, berapa bulan ${protectingLabel} boleh bertahan dengan tunai di tangan sekarang?`
          : `If you couldn't come home tomorrow, how many months could ${protectingLabel} keep going on cash in hand today?`,
      },
      {
        actNumber: 2,
        kicker: isBm ? "BABAK 2 · UJIAN TANPA AMARAN" : "ACT 2 · THE UNEXPECTED SHOCK",
        title: isBm
          ? "Pendapatan berhenti hari ini. Komitmen rumah tetap jalan esok."
          : "The paycheck stops today. The bills still arrive tomorrow.",
        subtitle: isBm
          ? "Di Malaysia, isu sebenar bukan sekadar kesedihan - tetapi kecairan tunai segera."
          : "In Malaysia, the real crisis isn't just grief - it's immediate cashflow and frozen accounts.",
        narrative: isBm
          ? `Apabila pencari nafkah pergi atau hilang upaya kekal, gaji terhenti serta-merta. Pada masa yang sama, ${frozenWord.toLowerCase()}. Keluarga terpaksa berhadapan dengan bil bulanan ${fmtRm(monthlyCommitmentsMyr)} tanpa akses pantas kepada aset.`
          : `When a breadwinner passes on or suffers total permanent disability, income stops overnight. At the exact same moment, ${frozenWord.toLowerCase()}. Your family still faces ${fmtRm(monthlyCommitmentsMyr)}/month with no fast liquidity.`,
        artKey: artKeyForAct("breadwinner", 2),
        stats: [
          { label: isBm ? "Tempoh Pembekuan Biasa" : "Typical Estate Freeze", value: isBm ? "6 - 24 bulan" : "6 - 24 months", tone: "warn" },
          { label: isBm ? "Beban Bil 1 Tahun" : "1-Year Bills Needed", value: fmtRm(new Decimal(monthlyCommitmentsMyr).times(12).toNumber()), tone: "warn" },
        ],
        reflectionPrompt: isBm
          ? "Siapa yang akan menanggung komitmen bulanan keluarga sementara urusan pusaka berjalan?"
          : "Who would cover the family's monthly bills while estate paperwork drags on?",
      },
      {
        actNumber: 3,
        kicker: isBm ? "BABAK 3 · DUA JALAN BERBEZA" : "ACT 3 · WITHOUT PLAN VS WITH YOUR PLAN",
        title: isBm
          ? `Bandingkan masa depan ${protectingLabel} dalam dua senario.`
          : `Compare ${protectingLabel}'s reality in two scenarios.`,
        subtitle: isBm
          ? `Angka sebenar daripada sebut harga ${planName} anda.`
          : `Real numbers straight from your ${planName} quotation.`,
        narrative: isBm
          ? `Perbezaan antara terkapai-kapai mencari bantuan dengan berdiri bermaruah hanyalah satu persediaan ringkas yang dibuat semasa anda masih sihat hari ini.`
          : `The difference between scrambling for help and standing with dignity comes down to one calm decision made while you are healthy today.`,
        artKey: artKeyForAct("breadwinner", 3),
        stats: [
          { label: isBm ? "Dana Perlindungan" : "Protection Fund", value: fmtRm(sumCoveredMyr), tone: "good" },
          { label: isBm ? "Tempoh Bertahan Keluarga" : "Family Runway", value: runway.yearsText, tone: "good" },
        ],
        withoutPlan: {
          heading: isBm ? "Tanpa Perisai Pendapatan" : "Without an Income Shield",
          badge: isBm ? "KELUARGA TERDEDAH" : "FAMILY EXPOSED",
          headline: isBm ? `Jurang ${fmtRm(monthlyCommitmentsMyr)}/bulan serta-merta` : `Immediate ${fmtRm(monthlyCommitmentsMyr)}/month gap`,
          points: isBm
            ? [
                frozenWord,
                "Pasangan terpaksa menjual aset atau meminjam untuk tampung kos hidup.",
                "Gaya hidup dan pendidikan anak-anak terpaksa dikorbankan.",
              ]
            : [
                frozenWord,
                "Spouse forced to sell assets quickly or borrow to keep up with bills.",
                "Children's routines and education plans disrupted during grief.",
              ],
        },
        withPlan: {
          heading: isBm ? `Dengan ${option.label}` : `With ${option.label}`,
          badge: isBm ? "KELUARGA TERLINDUNG" : "FAMILY PROTECTED",
          headline: isBm ? `${fmtRm(sumCoveredMyr)} = ${runway.yearsText} ketenangan` : `${fmtRm(sumCoveredMyr)} = ${runway.yearsText} of runway`,
          points: isBm
            ? [
                `${estateWord}.`,
                `Menampung komitmen ${fmtRm(monthlyCommitmentsMyr)}/bulan selama ${runway.yearsText}.`,
                "Keluarga ada ruang dan masa untuk membina semula hidup dengan bermaruah.",
              ]
            : [
                `${estateWord}.`,
                `Replaces ${fmtRm(monthlyCommitmentsMyr)}/month of household bills for ${runway.yearsText}.`,
                "Gives your family time, dignity, and breathing room to rebuild.",
              ],
        },
        reflectionPrompt: isBm
          ? `Jika anda di tempat ${protectingLabel}, jalan mana yang anda mahu mereka lalui?`
          : `If you stood in ${protectingLabel}'s shoes, which path would you want waiting for them?`,
      },
      {
        actNumber: 4,
        kicker: isBm ? "BABAK 4 · HARGA SEBENAR KASIH SAYANG" : "ACT 4 · THE REAL COST OF PROTECTING THEM",
        title: isBm
          ? `RM ${dailyMyr}/hari untuk pastikan ${protectingLabel} tidak pernah terputus bekalan.`
          : `RM ${dailyMyr}/day so ${protectingLabel} never have to scramble.`,
        subtitle: isBm ? `${planName} - ${option.label}` : `${planName} - ${option.label}`,
        narrative: isBm
          ? `Dengan ${payTermWord} ${fmtRm(monthlyMyr)}/bulan (${fmtRm(annualMyr)}/tahun), anda mencipta dana segera ${fmtRm(sumCoveredMyr)} dari hari pertama ${planNoun} berkuat kuasa - sesuatu yang mengambil masa bertahun-tahun untuk dikumpul secara tunai.`
          : `For a planned ${payTermWord} of ${fmtRm(monthlyMyr)}/month (${fmtRm(annualMyr)}/year), you create an instant ${fmtRm(sumCoveredMyr)} safety net from day one - an amount that would otherwise take decades to save in cash.`,
        artKey: artKeyForAct("breadwinner", 4),
        stats: [
          { label: isBm ? "Anggaran Harian" : "Daily Estimate", value: `RM ${dailyMyr}/day`, tone: "amber" },
          { label: isBm ? "Bulanan" : "Monthly", value: fmtRm(monthlyMyr), tone: "good" },
          { label: isBm ? "Tempoh Bertahan" : "Family Runway", value: runway.yearsText, tone: "good" },
        ],
        withoutPlan: {
          heading: isBm ? "Simpan Sendiri RM 250-500/bln" : "Try To Save It Yourself",
          badge: isBm ? "LAMBAT" : "TAKES DECADES",
          headline: isBm ? "Ambil 30+ tahun untuk kumpul dana sama" : "Takes decades to accumulate the same fund",
          points: isBm
            ? ["Tiada jaminan masa yang cukup sebelum ujian tiba."]
            : ["No guarantee life gives you 30 uninterrupted years to save it."],
        },
        withPlan: {
          heading: isBm ? "Wujudkan Dana Hari Pertama" : "Create The Fund On Day 1",
          badge: isBm ? "SERTA-MERTA" : "INSTANT SHIELD",
          headline: isBm ? `${fmtRm(sumCoveredMyr)} sedia untuk ${fmtRm(monthlyMyr)}/bulan` : `${fmtRm(sumCoveredMyr)} ready for ${fmtRm(monthlyMyr)}/month`,
          points: isBm
            ? [`${estateWord}.`]
            : [`${estateWord}.`],
        },
        reflectionPrompt: isBm
          ? `Untuk RM ${dailyMyr} sehari, adakah ini hadiah ketenangan paling bermakna yang boleh anda kunci hari ini?`
          : `At RM ${dailyMyr} a day, does this feel like a fair trade for ${runway.yearsText} of security for ${protectingLabel}?`,
      },
      {
        actNumber: 5,
        kicker: isBm ? "BABAK 5 · KEPUTUSAN & BUKTI" : "ACT 5 · YOUR CHOICE & PROOF",
        title: isBm
          ? "Anda tidak membeli angka - anda menjaga masa depan mereka."
          : "You're not buying a policy - you're protecting their tomorrow.",
        subtitle: isBm
          ? "Semak semua angka penuh secara telus dalam Matriks Perbandingan di bawah."
          : "Review every exact number transparently in the Comparison Matrix below.",
        narrative: isBm
          ? `Sekarang anda sudah melihat sebabnya. Di bawah adalah Matriks Perbandingan lengkap untuk ${planName} supaya anda dan pasangan boleh semak setiap manfaat dan angka dengan tenang.`
          : `Now that the 'why' is crystal clear, the full Comparison Matrix for ${planName} is right below so you and your spouse can verify every single figure calmly.`,
        artKey: artKeyForAct("breadwinner", 5),
        stats: [
          { label: isBm ? "Pelan Disyorkan" : "Spotlight Option", value: option.label, tone: "good" },
          { label: isBm ? "Bulanan" : "Monthly", value: fmtRm(monthlyMyr), tone: "amber" },
          { label: isBm ? "Dana Keluarga" : "Family Fund", value: fmtRm(sumCoveredMyr), tone: "good" },
        ],
        reflectionPrompt: isBm
          ? "Sedia untuk buka Matriks Perbandingan penuh atau eksport Pek Cerita untuk pasangan?"
          : "Ready to reveal the full Comparison Matrix or export the Spouse-Ready Story Pack?",
        showMatrixProof: true,
      },
    ];
  }

  const disclaimer = isBm
    ? `Ilustrasi pendidikan sahaja. Segala nilai tunai unjuran atau manfaat tidak dijamin tertakluk kepada prestasi dana sebenar dan terma ${planNoun} rasmi Great Eastern. Tiada data pelanggan dimuat naik ke pelayan (100% luar talian & patuh PDPA).`
    : `Educational story illustration only. Any projected cash values or non-guaranteed benefits depend on actual fund performance and official Great Eastern ${planNoun} terms. Zero client data is uploaded to any server (100% offline & PDPA-safe).`;

  return {
    archetype,
    archetypeRequested,
    archetypeLabel: getArchetypeLabel(archetype, lang, isTakaful),
    lang,
    productLine: isTakaful ? "takaful" : "conventional",
    clientName,
    clientAge: state.age,
    protectingLabel,
    monthlyCommitmentsMyr,
    activeOptionIndex: index,
    activeOptionLabel: option.label,
    planName,
    monthlyMyr,
    annualMyr,
    dailyMyr,
    sumCoveredMyr,
    medicalAnnualLimit,
    medicalDeductible,
    pathView,
    acts,
    disclaimer,
    advisorName: (state.advisor_name || "").trim() || (isBm ? "Perunding Icon Legacy" : "Icon Legacy Advisor"),
    agencyPhone: (state.agency_phone || "").trim(),
  };
}
