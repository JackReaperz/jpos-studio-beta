import { Decimal } from "decimal.js";
import { buildSemanticDiff, extractCiLumpSum, extractWaiver } from "./decision-brief";
import { esc } from "./html-utils";
import { dailyEstimate, parseMoney } from "./money";
import { computeNeedsGap } from "./needs-discovery";
import { fmtRm, visibleProposal } from "./proposal-renderer";
import type { OptionItem, ProposalState } from "./types";

export interface ReasonWhySummary {
  heading: string;
  bullets: string[];
}

const REASON_ICON_SVG =
  '<svg class="reason-why-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';

function cleanLine(text: string): string {
  return String(text || "")
    .replace(/\u2014/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function getOptionAnnual(opt: OptionItem): number {
  const ann = Number(opt.annual_myr || 0);
  if (ann > 0) return ann;
  const mo = Number(opt.monthly_myr || 0);
  return mo > 0 ? new Decimal(mo).times(12).toDecimalPlaces(2).toNumber() : 0;
}

function getMedicalLimit(state: ProposalState, opt: OptionItem, colIdx: number): { limit: string; noLifetime: boolean } {
  const row = state.matrix_rows.find((r) => /annual\s+limit/i.test(r.label));
  const raw = String(row?.values?.[colIdx] || opt.medical_annual_limit || "").trim();
  if (!raw || raw === "-" || raw === "N/A") return { limit: "", noLifetime: false };
  const firstLine = raw.split("\n")[0].trim();
  const amount = parseMoney(firstLine);
  if (amount <= 0) return { limit: "", noLifetime: false };
  const noLifetime = /no\s+lifetime\s+limit/i.test(raw) || /signature|evolusi/i.test(`${opt.plan_name || ""} ${opt.plan_theme || ""}`);
  return { limit: fmtRm(amount), noLifetime };
}

function getDeductibleText(state: ProposalState, opt: OptionItem, colIdx: number): string {
  const row = state.matrix_rows.find((r) => /^deductible/i.test(r.label.trim()));
  const raw = String(row?.values?.[colIdx] || opt.medical_deductible || "").trim();
  if (!raw || raw === "-" || raw === "N/A") return "";
  return raw.replace(/\s*\n\s*/g, " / ");
}

function getProjectedCashValue(state: ProposalState, opt: OptionItem, colIdx: number): { year: number; value: string } | null {
  const proj = opt.cash_value_projection || [];
  if (proj.length > 0) {
    const yr20 = proj.find((p) => /\b20\b/.test(p.milestone)) || proj[proj.length - 1];
    const amt = Number(yr20.high_scenario_myr || yr20.low_scenario_myr || 0);
    const yrMatch = yr20.milestone.match(/(\d+)/);
    if (amt > 0 && yrMatch) return { year: Number(yrMatch[1]), value: fmtRm(amt) };
  }
  const cvRows = state.matrix_rows
    .map((r) => {
      const m = r.label.match(/Year\s+(\d+)\s+(?:Cash|Surrender)\s+Value/i);
      if (!m) return null;
      const amt = parseMoney(r.values?.[colIdx]);
      return amt > 0 ? { year: Number(m[1]), value: fmtRm(amt) } : null;
    })
    .filter((x): x is { year: number; value: string } => Boolean(x));
  if (cvRows.length === 0) return null;
  return cvRows.find((r) => r.year === 20) || cvRows[cvRows.length - 1];
}

function pickPeerIndex(options: OptionItem[], heroIdx: number): number {
  const heroMo = Number(options[heroIdx]?.monthly_myr || 0);
  let bestMoreExpIdx = -1;
  let maxSavings = 0;
  let bestCheaperIdx = -1;
  let minExtra = Infinity;

  options.forEach((opt, i) => {
    if (i === heroIdx) return;
    const mo = Number(opt.monthly_myr || 0);
    if (mo > heroMo && mo - heroMo > maxSavings) {
      maxSavings = mo - heroMo;
      bestMoreExpIdx = i;
    } else if (mo < heroMo && heroMo - mo < minExtra) {
      minExtra = heroMo - mo;
      bestCheaperIdx = i;
    }
  });

  if (bestMoreExpIdx !== -1) return bestMoreExpIdx;
  if (bestCheaperIdx !== -1) return bestCheaperIdx;
  return heroIdx === 0 ? 1 : 0;
}

export function buildReasonWhySummary(state: ProposalState, heroIdx: number): ReasonWhySummary {
  const isBm = state.doc_lang === "bm";
  const heading = isBm ? "Kenapa Pelan Ini Dipilih" : "Why We Picked This Plan";

  if (Array.isArray(state.reason_why_override)) {
    const custom = state.reason_why_override.map(cleanLine).filter(Boolean).slice(0, 3);
    if (custom.length > 0) {
      return { heading, bullets: custom };
    }
  }

  const visible = visibleProposal(state);
  if (visible.options.length === 0) return { heading, bullets: [] };

  const idx = Math.max(0, Math.min(visible.options.length - 1, heroIdx));
  const hero = visible.options[idx];
  const heroMo = Number(hero.monthly_myr || 0);
  const heroAnn = getOptionAnnual(hero);
  const dailyStr = dailyEstimate(heroAnn) || "0.00";
  const bullets: string[] = [];

  // 1. Budget / Value Trade-off
  if (visible.options.length >= 2) {
    const peerIdx = pickPeerIndex(visible.options, idx);
    const peer = visible.options[peerIdx];
    const diff = buildSemanticDiff(visible, peerIdx, idx);
    const peerMo = Number(peer.monthly_myr || 0);
    const peerAnn = getOptionAnnual(peer);
    const peerLabel = diff?.fromLabel || peer.label || `Option ${peerIdx + 1}`;

    if (heroMo < peerMo) {
      const annSave = new Decimal(peerAnn).minus(heroAnn).abs().toDecimalPlaces(2).toNumber();
      const moSave = new Decimal(peerMo).minus(heroMo).abs().toDecimalPlaces(2).toNumber();
      bullets.push(
        isBm
          ? `Jimat ${fmtRm(annSave)}/thn (${fmtRm(moSave)}/bln) berbanding ${peerLabel} sambil mengekalkan komitmen bulanan pada ${fmtRm(heroMo)}/bln.`
          : `Saves ${fmtRm(annSave)}/yr (${fmtRm(moSave)}/mo) vs ${peerLabel} while keeping your monthly commitment at ${fmtRm(heroMo)}/mo.`,
      );
    } else if (heroMo > peerMo) {
      const moExtra = new Decimal(heroMo).minus(peerMo).abs().toDecimalPlaces(2).toNumber();
      const annExtra = new Decimal(heroAnn).minus(peerAnn).abs().toNumber();
      const dailyExtra = dailyEstimate(annExtra > 0 ? annExtra : moExtra * 12) || "0.00";
      const topGain = diff?.rows.find((r) => r.polarity === "good" && r.kind === "benefit");
      if (topGain) {
        const firstToLine = cleanLine(topGain.toVal.split("\n")[0] || "");
        const firstDeltaLine = cleanLine(topGain.deltaText.split("\n")[0] || "");
        const isBooleanDelta = /^(?:\+?(?:Included|Added|Ada|Termasuk)|Changed|Berbeza)$/i.test(firstDeltaLine);
        if (isBooleanDelta) {
          bullets.push(
            isBm
              ? `Dengan +${fmtRm(moExtra)}/bln (RM${dailyExtra}/hari) berbanding ${peerLabel}, menambah ${topGain.label}.`
              : `For +${fmtRm(moExtra)}/mo (RM${dailyExtra}/day) vs ${peerLabel}, adds ${topGain.label}.`,
          );
        } else {
          const detailSuffix = firstToLine && !firstDeltaLine.includes(firstToLine) ? ` (${firstToLine})` : "";
          bullets.push(
            isBm
              ? `Dengan +${fmtRm(moExtra)}/bln (RM${dailyExtra}/hari) berbanding ${peerLabel}, menambah ${firstDeltaLine} untuk ${topGain.label}${detailSuffix}.`
              : `For +${fmtRm(moExtra)}/mo (RM${dailyExtra}/day) vs ${peerLabel}, adds ${firstDeltaLine} in ${topGain.label}${detailSuffix}.`,
          );
        }
      } else {
        bullets.push(
          isBm
            ? `Dengan +${fmtRm(moExtra)}/bln (RM${dailyExtra}/hari) berbanding ${peerLabel}, memberi perlindungan jangka panjang lebih kukuh pada ${fmtRm(heroMo)}/bln.`
            : `For +${fmtRm(moExtra)}/mo (RM${dailyExtra}/day) vs ${peerLabel}, steps up to stronger long-term coverage at ${fmtRm(heroMo)}/mo.`,
        );
      }
    } else {
      bullets.push(
        isBm
          ? `Sama bajet dengan ${peerLabel} pada ${fmtRm(heroMo)}/bln (RM${dailyStr}/hari) dengan struktur manfaat yang lebih seimbang.`
          : `Matches ${peerLabel} at ${fmtRm(heroMo)}/mo (RM${dailyStr}/day) with a well-balanced protection mix.`,
      );
    }
  } else if (heroMo > 0) {
    bullets.push(
      isBm
        ? `Komitmen bulanan yang terurus pada ${fmtRm(heroMo)}/bln (sekitar RM${dailyStr}/hari) untuk perlindungan keluarga yang konsisten.`
        : `Keeps your commitment manageable at ${fmtRm(heroMo)}/mo (about RM${dailyStr}/day) for steady household protection.`,
    );
  }

  // 2. Core Protection Anchor
  const med = getMedicalLimit(visible, hero, idx);
  const sumCovered = Number(hero.sum_covered_myr || 0);
  const ciStr = extractCiLumpSum(visible, hero, idx);
  let usedFamilyAnchor = false;

  if (med.limit) {
    bullets.push(
      isBm
        ? `Mengunci perlindungan perubatan ${med.limit}/thn${med.noLifetime ? " (Tiada Had Seumur Hidup)" : ""} supaya bil hospital tidak mengikis simpanan anda.`
        : `Locks in ${med.limit}/yr medical protection${med.noLifetime ? " (No Lifetime Limit)" : ""} so hospital bills do not drain your savings.`,
    );
  } else if (sumCovered > 0) {
    usedFamilyAnchor = true;
    bullets.push(
      isBm
        ? `Menyediakan perlindungan keluarga segera ${fmtRm(sumCovered)} bermula Hari Pertama.`
        : `Secures ${fmtRm(sumCovered)} immediate family protection from Day 1.`,
    );
  } else if (ciStr) {
    bullets.push(
      isBm
        ? `Menyediakan tunai Penyakit Kritikal ${ciStr} untuk menyokong keluarga jika sakit kritikal berlaku.`
        : `Provides ${ciStr} Critical Illness cash support if serious illness interrupts income.`,
    );
  }

  // 3. Built-in Cushion / Practical Edge (or tailored Needs Discovery target when present)
  const nd = state.needs_discovery;
  const ndGap = nd ? computeNeedsGap(nd) : null;
  const waiver = extractWaiver(visible, idx);
  const ded = getDeductibleText(visible, hero, idx);
  const cv = getProjectedCashValue(visible, hero, idx);

  if (nd && ndGap && ndGap.unprotectedGap > 0) {
    const heroCover = Math.max(0, sumCovered);
    if (heroCover >= ndGap.totalNeed && ndGap.totalNeed > 0) {
      bullets.push(
        isBm
          ? `Menutup sepenuhnya sasaran perlindungan ${fmtRm(ndGap.totalNeed)} (bil keluarga ${fmtRm(nd.monthly_bills_myr)}/bln) bermula Hari Pertama.`
          : `Covers your full ${fmtRm(ndGap.totalNeed)} protection target (${fmtRm(nd.monthly_bills_myr)}/mo family bills) from Day 1.`,
      );
    } else if (heroCover > 0) {
      const remaining = Math.max(0, ndGap.totalNeed - heroCover);
      bullets.push(
        isBm
          ? `Menutup ${fmtRm(heroCover)} daripada sasaran perlindungan ${fmtRm(ndGap.totalNeed)} (baki jurang ${fmtRm(remaining)}; bil keluarga ${fmtRm(nd.monthly_bills_myr)}/bln).`
          : `Covers ${fmtRm(heroCover)} of your ${fmtRm(ndGap.totalNeed)} protection target (${fmtRm(remaining)} gap remaining; ${fmtRm(nd.monthly_bills_myr)}/mo family bills).`,
      );
    } else {
      bullets.push(
        isBm
          ? `Disemak mengikut bil keluarga ${fmtRm(nd.monthly_bills_myr)}/bln dan sasaran perlindungan ${fmtRm(ndGap.totalNeed)} (jurang ${fmtRm(ndGap.unprotectedGap)} untuk ditutup).`
          : `Benchmarked against your ${fmtRm(nd.monthly_bills_myr)}/mo family bills and ${fmtRm(ndGap.totalNeed)} protection target (${fmtRm(ndGap.unprotectedGap)} gap to close).`,
      );
    }
  } else if (waiver) {
    bullets.push(
      isBm
        ? "Termasuk Pengecualian Sumbangan supaya pelan terus aktif walaupun sakit kritikal atau hilang upaya menjejaskan pendapatan."
        : "Includes Waiver of Contribution so the plan keeps running even if critical illness or disability stops income.",
    );
  } else if (ded) {
    bullets.push(
      isBm
        ? `Struktur deduktibel yang jelas (${ded}) membantu mengekalkan caruman jangka panjang yang berpatutan.`
        : `Clear deductible structure (${ded}) keeps your long-term contributions efficient.`,
    );
  } else if (ciStr && med.limit) {
    bullets.push(
      isBm
        ? `Menambah dana tunai Penyakit Kritikal ${ciStr} untuk kos pemulihan dan bil rumah di luar hospital.`
        : `Adds ${ciStr} Critical Illness cash support for recovery and household bills outside the hospital.`,
    );
  } else if (cv) {
    bullets.push(
      isBm
        ? `Membina anggaran nilai tunai Tahun ${cv.year} sebanyak ${cv.value} (Tidak Dijamin) sebagai sandaran jangka panjang.`
        : `Builds an estimated ${cv.value} projected Year ${cv.year} cash value (Non-Guaranteed) as a long-term buffer.`,
    );
  } else if (!usedFamilyAnchor && sumCovered > 0) {
    bullets.push(
      isBm
        ? `Menyediakan perlindungan asas ${fmtRm(sumCovered)} untuk kelangsungan keluarga dari Hari Pertama.`
        : `Includes ${fmtRm(sumCovered)} immediate family protection from Day 1.`,
    );
  }

  return { heading, bullets: bullets.map(cleanLine).slice(0, 3) };
}

export function renderReasonWhyCardHtml(summary: ReasonWhySummary): string {
  if (!summary.bullets.length) return "";
  return `<section class="reason-why-card" aria-label="${esc(summary.heading)}">
    <div class="reason-why-head">
      <span class="reason-why-badge">${REASON_ICON_SVG}</span>
      <h3 class="reason-why-title">${esc(summary.heading)}</h3>
    </div>
    <ul class="reason-why-list">
      ${summary.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}
    </ul>
  </section>`;
}
