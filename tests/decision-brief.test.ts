import { describe, expect, it } from "vitest";
import {
  buildDecisionBrief,
  buildPlanStrengths,
  buildSemanticDiff,
  buildSpotlightDelta,
  classifyMatrixRow,
  extractCiLumpSum,
  getDiffRowIndices,
  getObjectionBank,
} from "../src/decision-brief";
import { buildSpouseSheetHtml } from "../src/decision-brief-ui";
import { SAMPLE_STATE } from "../src/sample";
import type { ProposalState } from "../src/types";

function makeMegaPlusFixture(): ProposalState {
  return {
    ...structuredClone(SAMPLE_STATE),
    product_line: "takaful",
    plan_name: "i-Great Mega Plus",
    client_name: "Arif Bin Aljafri",
    age: 38,
    payment_term: "10-Year Pay",
    options: [
      {
        label: "Option A - Core",
        plan_name: "i-Great Mega Plus",
        sum_covered_myr: 300000,
        monthly_myr: 200,
        annual_myr: 2400,
        recommended: false,
      },
      {
        label: "Option B - Plus",
        plan_name: "i-Great Mega Plus",
        sum_covered_myr: 300000,
        monthly_myr: 266.7,
        annual_myr: 3200.4,
        recommended: true,
      },
    ],
    matrix_rows: [
      { section: "Plan Overview", label: "Term of Contribution", values: ["10 Years", "10 Years"] },
      { section: "Plan Overview", label: "Total Contribution", values: ["RM24,000", "RM32,004"] },
      { section: "Protection & Benefits", label: "Death or TPD (Hibah)", values: ["RM300,000", "RM300,000"] },
      { section: "Protection & Benefits", label: "Accidental Death - Outside Malaysia", values: ["RM900,000 (300%)", "RM900,000 (300%)"] },
      { section: "Protection & Benefits", label: "Waiver of Contribution (CI / TPD)", values: ["✓ Included", "✓ Included"] },
      { section: "Projected Cash Value (Scenario Y) (Non-Guaranteed)", label: "Year 5 Cash Value", values: ["RM7,638", "RM11,364"] },
      { section: "Projected Cash Value (Scenario Y) (Non-Guaranteed)", label: "Year 20 Cash Value", values: ["RM10,047", "RM23,965"] },
    ],
  };
}

describe("v4.3.0-beta.1 Decision Brief, Visual Spotlight & Spouse Sheet", () => {
  it("never misreads Waiver of Contribution (CI / TPD) as a Critical Illness lump sum", () => {
    const mega = makeMegaPlusFixture();
    const ci = extractCiLumpSum(mega, mega.options[0], 0);
    expect(ci).toBe("");

    const strengths = buildPlanStrengths(mega, 0);
    expect(strengths).toHaveLength(3);
    expect(strengths.map((s) => s.id)).toEqual(["family", "accidental", "cash_value"]);
    const joined = JSON.stringify(strengths);
    expect(joined).not.toMatch(/Not Included|Included lump sum/i);
    expect(joined).toContain("RM300,000");
    expect(joined).toContain("RM900k");
    expect(joined).toContain("RM10,047");
    expect(joined).toContain("Waiver");
  });

  it("classifies Cost vs Benefit rows strictly and avoids duplicate labels or 'smaller cushion'", () => {
    expect(classifyMatrixRow("Total Contribution")).toBe("cost");
    expect(classifyMatrixRow("Balancer")).toBe("cost");
    expect(classifyMatrixRow("Waiver of Contribution (CI / TPD)")).toBe("benefit");
    expect(classifyMatrixRow("Year 20 Cash Value")).toBe("cash_value");
    expect(classifyMatrixRow("Term of Contribution")).toBe("meta");

    const mega = makeMegaPlusFixture();
    const up = buildSpotlightDelta(mega, 1, 0)!;
    expect(up.monthlyDeltaLabel).toBe("+RM66.70/mo");
    expect(up.chips.length).toBeLessThanOrEqual(4);
    const costChip = up.chips.find((c) => c.kind === "cost");
    expect(costChip).toBeDefined();
    expect(costChip!.tone).toBe("cost");
    expect(costChip!.label).toBe("Total Contribution");
    expect(costChip!.deltaText).toBe("+RM8,004");

    const down = buildSpotlightDelta(mega, 0, 1)!;
    const downCost = down.chips.find((c) => c.kind === "cost");
    expect(downCost!.deltaText).toContain("Saves");
    expect(JSON.stringify(down)).not.toMatch(/smaller cushion/i);
  });

  it("computes identical vs changing rows for Diffs Only dimming", () => {
    const mega = makeMegaPlusFixture();
    const diffs = getDiffRowIndices(mega);
    expect(diffs.identical).toContain(0); // Term of Contribution
    expect(diffs.identical).toContain(2); // Death or TPD
    expect(diffs.changing).toContain(1); // Total Contribution
    expect(diffs.changing).toContain(6); // Year 20 Cash Value
  });

  it("renders airy 4-block Spouse Sheet with 2 Q&As, Takaful/Conventional separation, and zero em dashes", () => {
    const mega = makeMegaPlusFixture();
    const brief = buildDecisionBrief(mega, 1);
    expect(brief.selectedObjections).toHaveLength(2);
    expect(brief.strengths).toHaveLength(3);
    expect(brief.spouseWhyShortlisted).not.toMatch(/lock If Diagnosed/i);

    const html = buildSpouseSheetHtml(mega, 1);
    expect(html).not.toMatch(/[\u2013\u2014]/);
    expect(html).not.toMatch(/BLUF|QUIET REFRAME|SPOUSE LEAVE-BEHIND|TWO DIFFERENT TOMORROWS/i);
    expect(html).toContain("TWO QUESTIONS YOU MIGHT BE WONDERING");
    expect(html).toContain("Whenever You're Both Ready:");
    expect(html).toContain("walked through a few options today");
    expect(html).not.toContain("Not Included in This Quote");

    const takClaim = getObjectionBank({ ...mega, product_line: "takaful" }, 1).all.find((o) => o.id === "claim_speed")!;
    expect(takClaim.answer).toContain("Hibah Takaful");
    expect(takClaim.answer).not.toContain("Direct Nomination");

    const convClaim = getObjectionBank({ ...mega, product_line: "conventional" }, 1).all.find((o) => o.id === "claim_speed")!;
    expect(convClaim.answer).toContain("Direct Nomination");
    expect(convClaim.answer).not.toContain("Hibah");
  });

  it("ignores Balancer rows in spotlight delta chips", () => {
    const mega = makeMegaPlusFixture();
    mega.matrix_rows.push({
      section: "Protection & Benefits",
      label: "Balancer",
      values: ["-", "RM265.05/mo"],
    });
    const delta = buildSpotlightDelta(mega, 1, 0)!;
    expect(JSON.stringify(delta.chips)).not.toMatch(/balancer/i);
  });

  it("supports BM localization and HTML escaping in Spouse Sheet", () => {
    const bmState = {
      ...makeMegaPlusFixture(),
      doc_lang: "bm" as const,
      client_name: "Ali & <Siti>",
    };
    const html = buildSpouseSheetHtml(bmState, 0);
    expect(html).toContain("Ali &amp; &lt;Siti&gt;");
    expect(html).toContain("RINGKASAN UNTUK DIKONGSI DI RUMAH");
    expect(html).toContain("DUA SOALAN YANG MUNGKIN ANDA TERFIKIR");
    expect(html).toContain("Bila Anda Sedia:");
  });

  it("computes bidirectional Green/Red semantic diffs from customer perspective", () => {
    const mega = makeMegaPlusFixture();
    // Upgrading Option A (RM200) -> Option B (RM266.70): price RED (bad), cash value GREEN (good)
    const up = buildSemanticDiff(mega, 0, 1)!;
    expect(up.monthlyPolarity).toBe("bad");
    expect(up.monthlyDeltaText).toBe("+RM66.70/mo");
    const upCv = up.rows.find((r) => r.label === "Yr 20 CV")!;
    expect(upCv.polarity).toBe("good");
    const upCost = up.rows.find((r) => r.label === "Total Contribution")!;
    expect(upCost.polarity).toBe("bad");

    // Downgrading Option B (RM266.70) -> Option A (RM200): price GREEN (good), cash value RED (bad)
    const down = buildSemanticDiff(mega, 1, 0)!;
    expect(down.monthlyPolarity).toBe("good");
    expect(down.monthlyDeltaText).toBe("-RM66.70/mo");
    const downCv = down.rows.find((r) => r.label === "Yr 20 CV")!;
    expect(downCv.polarity).toBe("bad");
    const downCost = down.rows.find((r) => r.label === "Total Contribution")!;
    expect(downCost.polarity).toBe("good");
  });

  it("supports 10-objection bank (Takaful Shariah vs Conventional PIDM), 4 selected Q&As, and Dual-Coding SVG icons", () => {
    const tak = makeMegaPlusFixture();
    const takBank = getObjectionBank(tak, 0);
    expect(takBank.all).toHaveLength(10);
    const shariah = takBank.all.find((o) => o.id === "shariah_regulation")!;
    expect(shariah.answer).toContain("Shariah");
    expect(shariah.answer).not.toContain("PIDM");

    const convBank = getObjectionBank({ ...tak, product_line: "conventional" }, 0);
    expect(convBank.all).toHaveLength(10);
    const pidm = convBank.all.find((o) => o.id === "shariah_regulation")!;
    expect(pidm.answer).toContain("PIDM");
    expect(pidm.answer).not.toContain("Shariah");

    const html4 = buildSpouseSheetHtml(tak, 1, [
      "budget_tight",
      "claim_approval",
      "cancel_early",
      "shariah_regulation",
    ]);
    expect(html4).toContain("sp-qa-count-4");
    expect(html4).toContain("FOUR QUESTIONS YOU MIGHT BE WONDERING");
    expect(html4).toContain("dc-icon-svg");
    expect(html4).toContain("sp-greet-icon");
    expect(html4).not.toMatch(/[\u2013\u2014]/);
  });
});
