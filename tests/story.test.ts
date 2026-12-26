import { test } from "vitest";
import assert from "node:assert/strict";
import { parse, safeParse } from "valibot";
import { SAMPLE_STATE } from "../src/sample";
import { proposalSchema } from "../src/model";
import { buildStoryDeck, resolveArchetype } from "../src/story-engine";
import { renderStorySketch } from "../src/story-art";
import type { ProposalState } from "../src/types";

test("proposalSchema stays backwards-compatible with drafts without story and validates drafts with story", () => {
  const withoutStory = structuredClone(SAMPLE_STATE);
  delete withoutStory.story;
  assert.equal(safeParse(proposalSchema, withoutStory).success, true);

  const withStory: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    story: {
      archetype: "breadwinner",
      monthly_commitments_myr: 5000,
      protecting_label: "Wife & 2 kids",
      active_option_index: 1,
      path_view: "both",
    },
  };
  assert.deepEqual(parse(proposalSchema, withStory).story, withStory.story);
});

test("buildStoryDeck auto-selects recommended option and computes exact runway math", () => {
  const state: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    doc_lang: "en",
    product_line: "takaful",
    story: {
      archetype: "breadwinner",
      monthly_commitments_myr: 5000,
      protecting_label: "Aisyah & 2 kids",
    },
  };
  const deck = buildStoryDeck(state);
  assert.equal(deck.acts.length, 5);
  assert.equal(deck.archetype, "breadwinner");
  assert.equal(deck.protectingLabel, "Aisyah & 2 kids");
  assert.ok(deck.dailyMyr.length > 0);
  // Act 3 must include both Without Plan and With Plan comparison sides
  assert.ok(deck.acts[2].withoutPlan);
  assert.ok(deck.acts[2].withPlan);
  assert.equal(deck.acts[4].showMatrixProof, true);
  // Takaful terminology strictly preserved (Hibah / Faraid / contribution, never conventional premium)
  assert.match(deck.acts[2].withPlan!.points.join(" "), /Hibah Takaful/i);
  assert.match(deck.acts[3].narrative, /contribution/i);
  assert.doesNotMatch(deck.acts[3].narrative, /\bpremium\b/i);
});

test("conventional product line uses Nomination and Premium instead of Hibah and Faraid", () => {
  const state: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    doc_lang: "en",
    product_line: "conventional",
    story: { archetype: "breadwinner", monthly_commitments_myr: 4000 },
  };
  const deck = buildStoryDeck(state);
  assert.match(deck.acts[2].withPlan!.points.join(" "), /Direct Nomination/i);
  assert.doesNotMatch(deck.acts[2].withPlan!.points.join(" "), /Hibah|Faraid/i);
  assert.match(deck.acts[3].narrative, /premium/i);
});

test("BM localization switches all 5 acts and disclaimer cleanly into natural Bahasa Melayu", () => {
  const state: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    doc_lang: "bm",
    product_line: "takaful",
    story: { archetype: "medical", monthly_commitments_myr: 4500 },
  };
  const deck = buildStoryDeck(state);
  assert.equal(deck.lang, "bm");
  assert.match(deck.acts[0].kicker, /BABAK 1/);
  assert.match(deck.acts[4].kicker, /BABAK 5/);
  assert.match(deck.disclaimer, /tidak dijamin/i);
  assert.match(deck.disclaimer, /PDPA/i);
});

test("resolveArchetype auto-detects legacy for Majestik plans and medical for medical-dominant plans", () => {
  const majestikState: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    plan_name: "i-Great Majestik",
    plan_theme: "majestik",
    options: [
      {
        ...structuredClone(SAMPLE_STATE.options[0]),
        plan_name: "i-Great Majestik",
        plan_theme: "majestik",
      },
    ],
    matrix_rows: SAMPLE_STATE.matrix_rows.map((r) => ({ ...r, values: [r.values[0]] })),
  };
  assert.equal(resolveArchetype(majestikState), "legacy");

  const deckLegacy = buildStoryDeck(majestikState);
  assert.equal(deckLegacy.archetype, "legacy");
  assert.match(deckLegacy.disclaimer, /non-guaranteed/i);

  const medicalState: ProposalState = {
    ...structuredClone(SAMPLE_STATE),
    plan_name: "i-Great Evo (i-Medi Signature)",
    plan_theme: "signature",
    options: [
      {
        ...structuredClone(SAMPLE_STATE.options[0]),
        sum_covered_myr: 50000,
        medical_annual_limit: "RM 1,500,000",
        plan_theme: "signature",
      },
    ],
    matrix_rows: SAMPLE_STATE.matrix_rows.map((r) => ({ ...r, values: [r.values[0]] })),
  };
  assert.equal(resolveArchetype(medicalState), "medical");
});

test("all 4 archetypes render valid offline SVG sketchbook illustrations across all 5 acts", () => {
  for (const arch of ["breadwinner", "medical", "ci_freeze", "legacy"] as const) {
    const deck = buildStoryDeck({
      ...structuredClone(SAMPLE_STATE),
      story: { archetype: arch },
    });
    assert.equal(deck.acts.length, 5);
    for (const act of deck.acts) {
      const svg = renderStorySketch(act.artKey);
      assert.match(svg, /^<svg /);
      assert.match(svg, /<\/svg>$/);
    }
  }
});

import { buildStoryPrintHtml, buildWhatsAppStoryCardHtml } from "../src/story-renderer";

test("Spouse Story PDF HTML renders all 5 acts plus the JPOS Matrix proof sheet", () => {
  const html = buildStoryPrintHtml({
    ...structuredClone(SAMPLE_STATE),
    story: { archetype: "breadwinner", monthly_commitments_myr: 5000, protecting_label: "Wife & 2 kids" },
  });
  assert.equal((html.match(/class="story-print-page"/g) || []).length, 5);
  assert.match(html, /class="story-print-matrix-page"/);
  assert.match(html, /Wife &amp; 2 kids/);
  assert.match(html, /PDPA/i);
});

test("WhatsApp Story PNG Card HTML includes client details, Without vs With contrast, and disclaimer", () => {
  const html = buildWhatsAppStoryCardHtml({
    ...structuredClone(SAMPLE_STATE),
    doc_lang: "bm",
    story: { archetype: "medical", monthly_commitments_myr: 4500, protecting_label: "Isteri & anak" },
  });
  assert.match(html, /class="story-wa-card"/);
  assert.match(html, /story-wa-without/);
  assert.match(html, /story-wa-with/);
  assert.match(html, /Isteri &amp; anak/);
  assert.match(html, /tidak dijamin/i);
});
