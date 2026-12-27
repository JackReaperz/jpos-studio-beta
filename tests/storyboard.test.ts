import { test } from "vitest";
import assert from "node:assert/strict";
import { buildComparisonMatrix } from "../src/mpos-parser";
import { SAMPLE_STATE } from "../src/sample";
import {
  buildEmotionalStory,
  computeBillImpact,
  detectBillIcon,
  getBillPresets,
} from "../src/storyboard-model";
import { renderEmotionalStepHtml } from "../src/storyboard-player";
import type { ProposalState } from "../src/types";

test("buildEmotionalStory builds all 5 concepts, prospect-first labels, and zero internal jargon", () => {
  const fam = buildEmotionalStory(structuredClone(SAMPLE_STATE), "family_bills");
  assert.equal(fam.choices.length, 5);
  assert.deepEqual(
    fam.choices.map((c) => c.id),
    ["family_bills", "hospital_savings", "income_recovery", "debt_shield", "wealth_legacy"],
  );
  assert.match(fam.withLine, /Hibah Takaful/i);
  assert.equal(fam.reframeKicker, "WHAT THIS COSTS PER DAY");
  assert.doesNotMatch(JSON.stringify(fam), /QUIET REFRAME|TWO DIFFERENT TOMORROWS|BLUF|SPOUSE LEAVE-BEHIND/i);
  assert.doesNotMatch(JSON.stringify(fam), /[\u2013\u2014]/);

  const ci = buildEmotionalStory(structuredClone(SAMPLE_STATE), "income_recovery");
  assert.match(ci.momentHeadline, /medical cards stop at the hospital door/i);

  const debt = buildEmotionalStory(structuredClone(SAMPLE_STATE), "debt_shield");
  assert.match(debt.momentHeadline, /loan payments/i);

  const wealth = buildEmotionalStory(structuredClone(SAMPLE_STATE), "wealth_legacy");
  assert.match(wealth.momentHeadline, /decades/i);
});

test("detectBillIcon auto-matches EN, BM, CI care, debt, and wealth bill labels", () => {
  assert.equal(detectBillIcon("Housing Loan"), "home");
  assert.equal(detectBillIcon("Sewa Rumah"), "home");
  assert.equal(detectBillIcon("Daycare"), "kids");
  assert.equal(detectBillIcon("Taska Anak"), "kids");
  assert.equal(detectBillIcon("MRI Scan"), "medicine");
  assert.equal(detectBillIcon("Kereta Proton"), "car");
  assert.equal(detectBillIcon("Ibu Ayah"), "parents");
  assert.equal(detectBillIcon("Motorized Wheelchair"), "wheelchair");
  assert.equal(detectBillIcon("Private Caregiver"), "caregiver");
  assert.equal(detectBillIcon("Physiotherapy"), "rehab");
  assert.equal(detectBillIcon("Child Education"), "education");
  assert.equal(detectBillIcon("Retirement Fund"), "retirement");
  assert.equal(detectBillIcon("Random Expense"), "receipt");
});

test("computeBillImpact handles family bills, CI lifestyle recovery, debt surplus/shortfall, and wealth manual years", () => {
  const state = structuredClone(SAMPLE_STATE);

  // Debt shield: RM350k cover vs RM250k debt -> RM100k surplus!
  const debt250 = getBillPresets("debt_shield", "en")[0];
  const debtSurplus = computeBillImpact("debt_shield", debt250.items, state.options[1], state, 1);
  assert.equal(debtSurplus.mode, "debt");
  assert.equal(debtSurplus.shortfallMyr, 0);
  assert.equal(debtSurplus.surplusMyr, 100000);
  assert.match(debtSurplus.withShortfallLabel, /surplus/i);

  // Debt shield: RM250k cover vs RM450k debt -> RM200k shortfall
  const debt450 = getBillPresets("debt_shield", "en")[1];
  const debtGap = computeBillImpact("debt_shield", debt450.items, state.options[0], state, 0);
  assert.equal(debtGap.shortfallMyr, 200000);

  // Wealth & legacy: calculates manual savings years & surfaces non-guaranteed cash value
  const wl250 = getBillPresets("wealth_legacy", "en")[1];
  const wl = computeBillImpact("wealth_legacy", wl250.items, state.options[1], state, 1);
  assert.equal(wl.mode, "wealth");
  assert.ok(wl.manualYears > 10);
  assert.ok(wl.projectedCashValueText.length > 0);
  assert.match(wl.projectedCashValueLabel, /Non-Guaranteed/i);

  // CI Lifestyle Recovery uses real CI lump sum (never Waiver)
  const ci120 = getBillPresets("income_recovery", "en")[1];
  const ci = computeBillImpact("income_recovery", ci120.items, state.options[1], state, 1);
  assert.equal(ci.mode, "invoice");
  assert.equal(ci.exposureTargetMyr, 120000);
});

test("buildComparisonMatrix omits internal Balancer funding rider", () => {
  const matrix = buildComparisonMatrix(
    [
      {
        label: "Option A",
        plan_name: "i-Great Mega Plus",
        sum_covered_myr: 300000,
        monthly_myr: 200,
        annual_myr: 2400,
        recommended: true,
        riders: [
          { name: "Balancer", sum_covered_myr: "", monthly_myr: 265.05, annual_myr: 3180.6 },
          { name: "i-Provider Plus", sum_covered_myr: "", monthly_myr: "", annual_myr: "" },
        ],
      },
    ],
    "takaful",
    "20 Years",
    true,
  );
  assert.ok(!matrix.some((r) => /balancer/i.test(r.label)));
});

test("buildEmotionalStory respects conventional terminology and BM localization", () => {
  const conv: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    product_line: "conventional",
    doc_lang: "en",
  };
  const data = buildEmotionalStory(conv, "debt_shield");
  assert.match(data.withLine, /Direct nomination/i);
  assert.doesNotMatch(data.withLine, /Hibah|Faraid/i);

  const bm: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    product_line: "takaful",
    doc_lang: "bm",
  };
  const bmData = buildEmotionalStory(bm, "wealth_legacy");
  assert.match(bmData.bridgeQuestion, /RM.*\/hari/);
  assert.match(bmData.withLine, /Hibah Takaful/i);
});

test("renderEmotionalStepHtml renders 5-card picker on step 0 and wealth cash value note on step 2", () => {
  const state = structuredClone(SAMPLE_STATE);
  const data = buildEmotionalStory(state, "wealth_legacy");
  const picker = renderEmotionalStepHtml(data, 0);
  assert.match(picker, /sb-choice-five/);
  assert.match(picker, /data-sb-pick="debt_shield"/);
  assert.match(picker, /data-sb-pick="wealth_legacy"/);

  const presets = getBillPresets("wealth_legacy", "en");
  const frame2 = renderEmotionalStepHtml(data, 2, "next", {
    state,
    items: presets[1].items,
    activePresetId: presets[1].id,
  });
  assert.match(frame2, /sb-cv-note/);
  assert.match(frame2, /Non-Guaranteed/i);
});
