import { test } from "vitest";
import assert from "node:assert/strict";
import { SAMPLE_STATE } from "../src/sample";
import { buildStoryboardData } from "../src/storyboard-model";
import type { ProposalState } from "../src/types";

test("buildStoryboardData needs zero manual inputs and extracts scale, ghost options, layers, and bridge rows", () => {
  const data = buildStoryboardData(structuredClone(SAMPLE_STATE));
  assert.equal(data.clientName, SAMPLE_STATE.client_name);
  assert.equal(data.heroIndex, 1); // Option B - Balanced (recommended)
  assert.equal(data.ghostOptions.length, 3);
  assert.equal(data.ghostOptions[1].isHero, true);
  assert.ok(data.scaleMultiple > 0);
  assert.ok(data.layers.length >= 2);
  assert.ok(data.bridgeRowIndices.length >= 2);
  assert.equal(data.timelineMode, "cash_value");
  assert.ok(data.timelinePoints.length >= 2);
  assert.match(data.timelineDisclaimer, /non-guaranteed/i);
});

test("buildStoryboardData switches to 12% medical inflation timeline when no cash values exist on a medical plan", () => {
  const medOnly: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    cash_value_projection: [],
    options: [
      {
        ...structuredClone(SAMPLE_STATE.options[0]),
        sum_covered_myr: 50000,
        medical_annual_limit: "RM 1,500,000",
        cash_value_projection: [],
        all_cash_values: [],
      },
    ],
    matrix_rows: SAMPLE_STATE.matrix_rows
      .filter((r) => !/cash value/i.test(r.section))
      .map((r) => ({ ...r, values: [r.values[0]] })),
  };
  const data = buildStoryboardData(medOnly);
  assert.equal(data.timelineMode, "medical_inflation");
  assert.equal(data.timelinePoints.length, 6);
  assert.ok(data.timelinePoints[5].secondaryMyr > data.timelinePoints[0].secondaryMyr);
});

test("buildStoryboardData switches to clean horizon timeline when neither cash values nor medical limit exist", () => {
  const pureTerm: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    doc_lang: "bm",
    cash_value_projection: [],
    options: [
      {
        ...structuredClone(SAMPLE_STATE.options[0]),
        sum_covered_myr: 500000,
        medical_annual_limit: "",
        cash_value_projection: [],
        all_cash_values: [],
      },
    ],
    matrix_rows: [
      { section: "Protection & Benefits", label: "Death / TPD", values: ["RM 500,000"] },
    ],
  };
  const data = buildStoryboardData(pureTerm);
  assert.equal(data.timelineMode, "horizon");
  assert.equal(data.lang, "bm");
  assert.equal(data.layers.length, 1);
  assert.deepEqual(data.bridgeRowIndices, [0]);
});
