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

test("buildEmotionalStory builds 3 human priority choices, prospect-first labels, and zero internal jargon", () => {
  const fam = buildEmotionalStory(structuredClone(SAMPLE_STATE), "family_bills");
  assert.equal(fam.choices.length, 3);
  assert.equal(fam.activePriority, "family_bills");
  assert.match(fam.withLine, /Hibah Takaful/i);
  assert.equal(fam.reframeKicker, "WHAT THIS COSTS PER DAY");
  assert.equal(fam.contrastKicker, "WHEN THE BILL ARRIVES");
  assert.doesNotMatch(JSON.stringify(fam), /QUIET REFRAME|TWO DIFFERENT TOMORROWS|BLUF|SPOUSE LEAVE-BEHIND/i);
  assert.ok(fam.bridgeRowIndices.length >= 1);

  const med = buildEmotionalStory(structuredClone(SAMPLE_STATE), "hospital_savings");
  assert.equal(med.activePriority, "hospital_savings");
  assert.match(med.momentHeadline, /hospital/i);

  const ci = buildEmotionalStory(structuredClone(SAMPLE_STATE), "income_recovery");
  assert.equal(ci.activePriority, "income_recovery");
  assert.match(ci.momentHeadline, /medical card pays the hospital/i);
});

test("detectBillIcon auto-matches EN and BM custom bill labels", () => {
  assert.equal(detectBillIcon("Housing Loan"), "home");
  assert.equal(detectBillIcon("Sewa Rumah"), "home");
  assert.equal(detectBillIcon("Daycare"), "kids");
  assert.equal(detectBillIcon("Taska Anak"), "kids");
  assert.equal(detectBillIcon("MRI Scan"), "medicine");
  assert.equal(detectBillIcon("Kereta Proton"), "car");
  assert.equal(detectBillIcon("Ibu Ayah"), "parents");
  assert.equal(detectBillIcon("Random Expense"), "receipt");
});

test("computeBillImpact calculates coverage, runway months, and shortfall across options", () => {
  const state = structuredClone(SAMPLE_STATE);
  const presets = getBillPresets("family_bills", "en");
  const preset5k = presets[1];
  const optA = computeBillImpact("family_bills", preset5k.items, state.options[0], state, 0);
  const optB = computeBillImpact("family_bills", preset5k.items, state.options[1], state, 1);
  assert.equal(optA.monthlyOrInvoiceTotal, 5000);
  assert.equal(optA.exposureTargetMyr, 300000);
  assert.ok(optB.coverMyr >= optA.coverMyr);
  assert.ok(optB.monthsCovered >= optA.monthsCovered);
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
  const data = buildEmotionalStory(conv, "family_bills");
  assert.match(data.withLine, /Direct nomination/i);
  assert.doesNotMatch(data.withLine, /Hibah|Faraid/i);

  const bm: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    product_line: "takaful",
    doc_lang: "bm",
  };
  const bmData = buildEmotionalStory(bm, "family_bills");
  assert.match(bmData.bridgeQuestion, /RM.*\/hari/);
  assert.match(bmData.withLine, /Hibah Takaful/i);
});

test("renderEmotionalStepHtml renders interactive mock-up bill on step 2 with presets and custom input", () => {
  const state = structuredClone(SAMPLE_STATE);
  const data = buildEmotionalStory(state, "family_bills");
  const presets = getBillPresets("family_bills", "en");
  const frame2 = renderEmotionalStepHtml(data, 2, "next", {
    state,
    items: presets[1].items,
    activePresetId: presets[1].id,
  });
  assert.match(frame2, /sb-bill-receipt/);
  assert.match(frame2, /data-sb-preset="/);
  assert.match(frame2, /id="sb-custom-label"/);
  assert.match(frame2, /sb-bill-icon/);
  assert.match(frame2, /sb-contrast-without/);
  assert.match(frame2, /sb-contrast-with/);
});
