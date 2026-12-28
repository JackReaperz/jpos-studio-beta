import { describe, expect, it } from "vitest";
import { buildReasonWhySummary, renderReasonWhyCardHtml } from "../src/reason-why";
import { buildSpouseSheetHtml } from "../src/decision-brief-ui";
import { SAMPLE_STATE } from "../src/sample";
import type { ProposalState } from "../src/types";

function makeTwoOptionState(overrides: Partial<ProposalState> = {}): ProposalState {
  return {
    ...SAMPLE_STATE,
    doc_lang: "en",
    client_name: "Ahmad Razak",
    plan_name: "i-Great Evo",
    options: [
      {
        label: "Evo 1",
        plan_name: "i-Great Evo (i-Medi Evolusi)",
        plan_theme: "evolusi",
        sum_covered_myr: 200000,
        monthly_myr: 250,
        annual_myr: 3000,
        medical_annual_limit: "RM2,000,000",
        medical_deductible: "RM500 / Certificate Year",
        recommended: true,
        riders: [
          { name: "T MEEV200 - i-Medi Evolusi", sum_covered_myr: 200, monthly_myr: 120, annual_myr: 1440 },
          { name: "T PCI - Waiver of Contribution", sum_covered_myr: "", monthly_myr: 18, annual_myr: 216 },
        ],
      },
      {
        label: "Evo 2",
        plan_name: "i-Great Evo (i-Medi Signature)",
        plan_theme: "signature",
        sum_covered_myr: 250000,
        monthly_myr: 350,
        annual_myr: 4200,
        medical_annual_limit: "RM2,500,000",
        medical_deductible: "RM500 @ TGJ Hospital\nRM1,000 @ Non-TGJ Hospital",
        recommended: false,
        riders: [
          { name: "T MESI250 - i-Medi Signature", sum_covered_myr: 250, monthly_myr: 180, annual_myr: 2160 },
          { name: "J89 T LCI - Lifetime Critical Illness", sum_covered_myr: 50000, monthly_myr: 40, annual_myr: 480 },
          { name: "T PCI - Waiver of Contribution", sum_covered_myr: "", monthly_myr: 22, annual_myr: 264 },
        ],
      },
    ],
    matrix_rows: [
      {
        section: "Protection & Benefits",
        label: "Death or Total Permanent Disability",
        values: ["RM200,000", "RM250,000"],
      },
      {
        section: "Protection & Benefits",
        label: "Critical Illness Coverage (50 Illnesses)",
        values: ["", "RM50,000"],
      },
      {
        section: "Protection & Benefits",
        label: "Room & Board",
        values: ["RM200 R&B/Day", "RM250 R&B/Day"],
      },
      {
        section: "Protection & Benefits",
        label: "Deductible",
        values: ["RM500 / Certificate Year", "RM500 @ TGJ Hospital\nRM1,000 @ Non-TGJ Hospital"],
      },
      {
        section: "Protection & Benefits",
        label: "Annual Limit",
        values: ["RM2,000,000\nNo Lifetime Limit", "RM2,500,000\nNo Lifetime Limit"],
      },
      {
        section: "Protection & Benefits",
        label: "Waiver of Contribution (CI / TPD)",
        values: ["Included", "Included"],
      },
    ],
    ...overrides,
  };
}

describe("v4.4.0-alpha.1 Auto-Generated 'Why We Picked This Plan' Card", () => {
  it("shows exact annual/monthly savings when hero option is cheaper and daily cost + added benefit when upgraded", () => {
    const state = makeTwoOptionState();

    // Cheaper hero option (Evo 1: RM250/mo vs Evo 2: RM350/mo -> saves RM1,200/yr)
    const cheaper = buildReasonWhySummary(state, 0);
    expect(cheaper.heading).toBe("Why We Picked This Plan");
    expect(cheaper.bullets.length).toBe(3);
    expect(cheaper.bullets[0]).toContain("RM1,200");
    expect(cheaper.bullets[0]).toContain("RM100");
    expect(cheaper.bullets[0]).toContain("RM250");
    expect(cheaper.bullets[1]).toContain("RM2,000,000");
    expect(cheaper.bullets[1]).toContain("No Lifetime Limit");
    expect(cheaper.bullets[2]).toContain("Waiver of Contribution");

    // Upgraded hero option (Evo 2: +RM100/mo, RM3.29/day, adds benefit)
    const upgraded = buildReasonWhySummary(state, 1);
    expect(upgraded.bullets.length).toBe(3);
    expect(upgraded.bullets[0]).toContain("+RM100");
    expect(upgraded.bullets[0]).toContain("/day");
    expect(upgraded.bullets[0]).toContain("RM50");
    expect(upgraded.bullets[1]).toContain("RM2,500,000");
  });

  it("handles single-option quotes cleanly with 2 to 3 concrete bullets", () => {
    const base = makeTwoOptionState();
    const singleState: ProposalState = {
      ...base,
      options: [base.options[0]],
      matrix_rows: base.matrix_rows.map((r) => ({ ...r, values: [r.values[0]] })),
    };

    const summary = buildReasonWhySummary(singleState, 0);
    expect(summary.bullets.length).toBeGreaterThanOrEqual(2);
    expect(summary.bullets.length).toBeLessThanOrEqual(3);
    expect(summary.bullets.join(" ")).toContain("RM250");
    expect(summary.bullets.join(" ")).toContain("RM2,000,000");
    expect(summary.bullets.join(" ")).not.toMatch(/undefined|NaN|\u2014/);
  });

  it("outputs natural EN and BM copy with real RM values, zero undefined/NaN, and zero em dashes", () => {
    const enState = makeTwoOptionState({ doc_lang: "en" });
    const bmState = makeTwoOptionState({ doc_lang: "bm" });

    const en = buildReasonWhySummary(enState, 0);
    const bm = buildReasonWhySummary(bmState, 0);

    expect(en.heading).toBe("Why We Picked This Plan");
    expect(bm.heading).toBe("Kenapa Pelan Ini Dipilih");

    for (const text of [...en.bullets, ...bm.bullets, renderReasonWhyCardHtml(en), renderReasonWhyCardHtml(bm)]) {
      expect(text).not.toContain("undefined");
      expect(text).not.toContain("NaN");
      expect(text).not.toContain("\u2014");
    }
    expect(bm.bullets[0]).toContain("RM1,200");
    expect(bm.bullets[1]).toContain("RM2,000,000");
  });

  it("respects custom reason_why_override when present", () => {
    const state = makeTwoOptionState({
      reason_why_override: [
        "Fits comfortably inside our RM300 monthly household budget.",
        "Covers private hospital bills up to RM2,000,000 every year.",
      ],
    });

    const summary = buildReasonWhySummary(state, 0);
    expect(summary.bullets).toEqual([
      "Fits comfortably inside our RM300 monthly household budget.",
      "Covers private hospital bills up to RM2,000,000 every year.",
    ]);
  });

  it("renders .reason-why-card inside buildSpouseSheetHtml in both EN and BM", () => {
    const enHtml = buildSpouseSheetHtml(makeTwoOptionState({ doc_lang: "en" }), 0);
    expect(enHtml).toContain("reason-why-card");
    expect(enHtml).toContain("Why We Picked This Plan");
    expect(enHtml).not.toContain("\u2014");

    const bmHtml = buildSpouseSheetHtml(makeTwoOptionState({ doc_lang: "bm" }), 0);
    expect(bmHtml).toContain("reason-why-card");
    expect(bmHtml).toContain("Kenapa Pelan Ini Dipilih");
    expect(bmHtml).not.toContain("\u2014");
  });

  it("avoids '+Included (Included)' duplication and frames partial Discovery coverage honestly", () => {
    const base = makeTwoOptionState();
    const boolDiffState: ProposalState = {
      ...base,
      matrix_rows: [
        { section: "Protection & Benefits", label: "Waiver of Contribution (CI / TPD)", values: ["", "Included"] },
        { section: "Protection & Benefits", label: "Room & Board", values: ["RM200 R&B/Day", "RM250 R&B/Day\n(Increases by 20% every 5 yrs subject to no claims)\nMax R&B = RM500/Day"] },
      ],
      needs_discovery: {
        monthly_bills_myr: 5000,
        runway_years: 5,
        total_debts_myr: 250000,
        recovery_buffer_myr: 120000,
        existing_cover_myr: 0,
      },
    };

    const upgraded = buildReasonWhySummary(boolDiffState, 1);
    expect(upgraded.bullets[0]).not.toContain("+Included");
    expect(upgraded.bullets[0]).not.toContain("(Included)");
    expect(upgraded.bullets[0]).toContain("Waiver");
    expect(upgraded.bullets[2]).toContain("Covers RM250,000 of your RM670,000 protection target");
    expect(upgraded.bullets[2]).toContain("RM420,000 gap remaining");
  });
});
