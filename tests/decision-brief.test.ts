import { describe, expect, it } from "vitest";
import {
  buildDecisionBrief,
  buildOptionGapComparison,
  detectPlanConcepts,
  getObjectionBank,
} from "../src/decision-brief";
import { buildSpouseSheetHtml } from "../src/decision-brief-ui";
import { SAMPLE_STATE } from "../src/sample";

describe("Decision Brief & Spouse Decision Sheet (v4.2.0-beta.4)", () => {
  it("builds 3 real-life outcomes and all-concept priority flowchart with zero em dashes", () => {
    const brief = buildDecisionBrief(SAMPLE_STATE);
    expect(brief.outcomes).toHaveLength(3);
    expect(brief.flowchartSteps).toHaveLength(3);
    expect(brief.selectedObjections).toHaveLength(3);
    expect(brief.conceptBadges.length).toBeGreaterThan(0);

    const html = buildSpouseSheetHtml(SAMPLE_STATE);
    expect(html).not.toContain("—");
    expect(html).toContain("1-PAGE FAMILY DECISION SHEET");
    expect(html).toContain("THREE QUESTIONS YOUR SPOUSE MIGHT ASK");
  });

  it("computes What's Different price delta, gains, and give-ups cleanly", () => {
    const gap = buildOptionGapComparison(SAMPLE_STATE, 0, 1);
    expect(gap).not.toBeNull();
    expect(gap!.monthlyDiffMyr).toBeGreaterThan(0);
    expect(gap!.gains.length).toBeGreaterThan(0);
    expect(gap!.giveUps.length).toBeGreaterThan(0);
  });

  it("strictly separates Takaful vs Conventional terminology in Spouse Objections", () => {
    const takafulBank = getObjectionBank({ ...SAMPLE_STATE, product_line: "takaful" }, 1);
    const takafulClaim = takafulBank.all.find((o) => o.id === "claim_speed")!;
    expect(takafulClaim.answer).toContain("Hibah Takaful");
    expect(takafulClaim.answer).not.toContain("Direct Nomination");

    const convBank = getObjectionBank({ ...SAMPLE_STATE, product_line: "conventional" }, 1);
    const convClaim = convBank.all.find((o) => o.id === "claim_speed")!;
    expect(convClaim.answer).toContain("Direct Nomination");
    expect(convClaim.answer).not.toContain("Hibah");
  });

  it("supports BM localization and escapes HTML in Spouse Sheet", () => {
    const bmState = {
      ...SAMPLE_STATE,
      doc_lang: "bm" as const,
      client_name: "Ali & <Siti>",
    };
    const html = buildSpouseSheetHtml(bmState);
    expect(html).toContain("Ali &amp; &lt;Siti&gt;");
    expect(html).toContain("RINGKASAN KEPUTUSAN 1-HALAMAN");
    expect(html).toContain("TIGA SOALAN YANG PASANGAN ANDA MUNGKIN TANYA");
  });

  it("detects medical concept when medical rider is present", () => {
    const medState = structuredClone(SAMPLE_STATE);
    medState.options[0].medical_annual_limit = "RM 1,500,000";
    const concepts = detectPlanConcepts(medState, 0);
    expect(concepts).toContain("medical");
  });
});
