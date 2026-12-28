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
  assert.match(frame2, /sb-source-note/);
});

test("income_recovery presets sum exactly to RM60k/RM120k/RM220k with realistic Malaysia equipment caps", () => {
  for (const lang of ["en", "bm"] as const) {
    const presets = getBillPresets("income_recovery", lang);
    assert.equal(presets.length, 3);
    const expectedTotals = [60000, 120000, 220000];
    presets.forEach((preset, idx) => {
      const total = preset.items.reduce((sum, item) => sum + item.amountMyr, 0);
      assert.equal(total, expectedTotals[idx], `${preset.id} (${lang}) should sum to ${expectedTotals[idx]}`);
      assert.ok(preset.sourceNote && preset.sourceNote.length > 0, `${preset.id} (${lang}) should include sourceNote`);
      for (const item of preset.items) {
        if (/bed|katil|wheelchair|kerusi\s*roda/i.test(item.label)) {
          assert.ok(
            item.amountMyr <= 10000,
            `${preset.id} (${lang}) equipment item "${item.label}" (${item.amountMyr}) must not exceed RM10,000`,
          );
        }
      }
    });
  }
});

test("family_bills presets include EPF Belanjawanku sourceNote in EN and BM and zero em dashes", async () => {
  const { readFileSync } = await import("node:fs");
  const enFam = getBillPresets("family_bills", "en");
  const bmFam = getBillPresets("family_bills", "bm");

  assert.equal(enFam.length, 3);
  assert.equal(bmFam.length, 3);
  assert.deepEqual(
    enFam.map((p) => p.items.reduce((s, x) => s + x.amountMyr, 0)),
    [3000, 5000, 8000],
  );
  enFam.forEach((p) => {
    assert.match(p.sourceNote || "", /EPF Belanjawanku/i);
  });
  bmFam.forEach((p) => {
    assert.match(p.sourceNote || "", /Belanjawanku KWSP/i);
  });

  const modelSrc = readFileSync(new URL("../src/storyboard-model.ts", import.meta.url), "utf8");
  const boundaryDoc = readFileSync(new URL("../docs/RELEASE_BOUNDARY.md", import.meta.url), "utf8");
  assert.ok(!modelSrc.includes("\u2014"), "src/storyboard-model.ts must contain zero em dashes");
  assert.ok(!boundaryDoc.includes("\u2014"), "docs/RELEASE_BOUNDARY.md must contain zero em dashes");
});

test("all 5 priorities generate calm EN and BM narrative beats with zero meta-labels or em dashes", async () => {
  const { readFileSync } = await import("node:fs");
  const priorities = [
    "family_bills",
    "hospital_savings",
    "income_recovery",
    "debt_shield",
    "wealth_legacy",
  ] as const;

  for (const lang of ["en", "bm"] as const) {
    for (const priority of priorities) {
      const state: ProposalState = {
        ...structuredClone(SAMPLE_STATE),
        doc_lang: lang,
      };
      const story = buildEmotionalStory(state, priority);
      assert.ok(story.beats.calmBaseline.length > 10);
      assert.ok(story.beats.pauseWeight.length > 10);
      assert.ok(story.beats.quietReliefHeadline.length > 10);

      const serialized = JSON.stringify(story.beats);
      assert.doesNotMatch(serialized, /\bundefined\b|\bNaN\b/);
      assert.doesNotMatch(serialized, /Beat 1|What Is|Disruption|StoryBrand|Call to Action/i);
      assert.ok(!serialized.includes("\u2014"), "Narrative beats must not contain em dashes");
    }
  }

  const playerSrc = readFileSync(new URL("../src/storyboard-player.ts", import.meta.url), "utf8");
  const changelogSrc = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
  assert.ok(!playerSrc.includes("\u2014"), "src/storyboard-player.ts must contain zero em dashes");
  assert.ok(!changelogSrc.includes("\u2014"), "CHANGELOG.md must contain zero em dashes");
});
