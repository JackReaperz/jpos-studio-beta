import { test } from "vitest";
import assert from "node:assert/strict";
import { SAMPLE_STATE } from "../src/sample";
import { buildEmotionalStory } from "../src/storyboard-model";
import { renderEmotionalStepHtml } from "../src/storyboard-player";
import type { ProposalState } from "../src/types";

test("buildEmotionalStory builds 3 human priority choices and tailors copy + bridge rows to chosen priority", () => {
  const fam = buildEmotionalStory(structuredClone(SAMPLE_STATE), "family_bills");
  assert.equal(fam.choices.length, 3);
  assert.equal(fam.activePriority, "family_bills");
  assert.match(fam.withLine, /Hibah Takaful/i);
  assert.ok(fam.bridgeRowIndices.length >= 1);

  const med = buildEmotionalStory(structuredClone(SAMPLE_STATE), "hospital_savings");
  assert.equal(med.activePriority, "hospital_savings");
  assert.match(med.momentHeadline, /hospital/i);

  const ci = buildEmotionalStory(structuredClone(SAMPLE_STATE), "income_recovery");
  assert.equal(ci.activePriority, "income_recovery");
  assert.match(ci.momentHeadline, /medical card pays the hospital/i);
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
  assert.match(bmData.bridgeQuestion, /RM .*\/hari/);
  assert.match(bmData.withLine, /Hibah Takaful/i);
});

test("renderEmotionalStepHtml renders Picker (step 0) and all 4 story frames cleanly with SVG sketchbook art", () => {
  const data = buildEmotionalStory(structuredClone(SAMPLE_STATE), "family_bills");
  const picker = renderEmotionalStepHtml(data, 0);
  assert.match(picker, /data-sb-pick="family_bills"/);
  assert.match(picker, /data-sb-pick="hospital_savings"/);
  assert.match(picker, /data-sb-pick="income_recovery"/);

  const frame1 = renderEmotionalStepHtml(data, 1);
  assert.match(frame1, /<svg /);
  const frame2 = renderEmotionalStepHtml(data, 2);
  assert.match(frame2, /sb-contrast-without/);
  assert.match(frame2, /sb-contrast-with/);
  const frame3 = renderEmotionalStepHtml(data, 3);
  assert.match(frame3, /sb-daily-pill/);
  const frame4 = renderEmotionalStepHtml(data, 4);
  assert.match(frame4, /data-sb-action="bridge-matrix"/);
});
