import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { computeNeedsGap, DEFAULT_NEEDS_DISCOVERY, getDiscoveryTargetForPriority } from "../src/needs-discovery";
import { buildReasonWhySummary } from "../src/reason-why";
import { SAMPLE_STATE } from "../src/sample";
import type { ProposalState } from "../src/types";

describe("v4.4.0-alpha.3 60-Second iPad Needs Discovery", () => {
  it("computes exact gap math with Decimal and clamps negative gaps to 0", () => {
    const gap = computeNeedsGap(DEFAULT_NEEDS_DISCOVERY);
    // 5000 * 12 * 5 = 300,000 + 250,000 + 120,000 = 670,000
    expect(gap.incomeRunwayNeed).toBe(300000);
    expect(gap.totalNeed).toBe(670000);
    expect(gap.existingCover).toBe(0);
    expect(gap.unprotectedGap).toBe(670000);
    expect(gap.coveredPct).toBe(0);
    expect(gap.topPriority).toBe("family_bills");

    const overCovered = computeNeedsGap({
      monthly_bills_myr: 3000,
      runway_years: 3,
      total_debts_myr: 50000,
      recovery_buffer_myr: 40000,
      existing_cover_myr: 500000,
    });
    expect(overCovered.totalNeed).toBe(198000);
    expect(overCovered.unprotectedGap).toBe(0);
    expect(overCovered.coveredPct).toBe(100);
  });

  it("switches topPriority accurately between family_bills, debt_shield, and income_recovery", () => {
    const debtFirst = computeNeedsGap({
      monthly_bills_myr: 4000,
      runway_years: 5, // 240,000
      total_debts_myr: 600000,
      recovery_buffer_myr: 100000,
      existing_cover_myr: 50000,
    });
    expect(debtFirst.topPriority).toBe("debt_shield");
    expect(getDiscoveryTargetForPriority({
      monthly_bills_myr: 4000,
      runway_years: 5,
      total_debts_myr: 600000,
      recovery_buffer_myr: 100000,
      existing_cover_myr: 50000,
    }, "debt_shield")).toBe(600000);

    const recoveryFirst = computeNeedsGap({
      monthly_bills_myr: 2000,
      runway_years: 3, // 72,000
      total_debts_myr: 50000,
      recovery_buffer_myr: 250000,
      existing_cover_myr: 0,
    });
    expect(recoveryFirst.topPriority).toBe("income_recovery");

    const billsFirst = computeNeedsGap({
      monthly_bills_myr: 8000,
      runway_years: 10, // 960,000
      total_debts_myr: 300000,
      recovery_buffer_myr: 120000,
      existing_cover_myr: 100000,
    });
    expect(billsFirst.topPriority).toBe("family_bills");
  });

  it("enriches buildReasonWhySummary with Needs Discovery targets in both EN and BM", () => {
    const discovery = {
      monthly_bills_myr: 5000,
      runway_years: 5,
      total_debts_myr: 250000,
      recovery_buffer_myr: 120000,
      existing_cover_myr: 70000,
    };

    const enState: ProposalState = { ...SAMPLE_STATE, doc_lang: "en", needs_discovery: discovery };
    const en = buildReasonWhySummary(enState, 0);
    expect(en.bullets.join(" ")).toContain("RM5,000/mo");
    expect(en.bullets.join(" ")).toContain("RM670,000");
    expect(en.bullets.join(" ")).toContain("RM420,000");
    expect(en.bullets.join(" ")).not.toContain("\u2014");

    const bmState: ProposalState = { ...SAMPLE_STATE, doc_lang: "bm", needs_discovery: discovery };
    const bm = buildReasonWhySummary(bmState, 0);
    expect(bm.bullets.join(" ")).toContain("RM5,000/bln");
    expect(bm.bullets.join(" ")).toContain("RM670,000");
    expect(bm.bullets.join(" ")).toContain("RM420,000");
    expect(bm.bullets.join(" ")).not.toContain("\u2014");
  });

  it("contains zero em dashes in src/needs-discovery.ts", () => {
    const source = readFileSync(resolve(process.cwd(), "src/needs-discovery.ts"), "utf-8");
    expect(source).not.toContain("\u2014");
  });
});
