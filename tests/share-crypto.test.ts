import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { redactNric } from "../src/pdf-engine";
import { decryptSharePayload, encryptSharePayload, sanitizeProposalForShare } from "../src/share-crypto";
import { formatShareStatsLine } from "../src/share-client";
import { SAMPLE_STATE } from "../src/sample";
import type { ProposalState } from "../src/types";

describe("v5.0.0-alpha.1 Zero-Knowledge Encrypted Shareable Links", () => {
  it("strips NRIC patterns (hyphen, space, compact, jammed, slash), emails, phones, policy IDs, and raw_preview", () => {
    expect(redactNric("000000 00 0000")).toBe("[NRIC-REDACTED-PDPA]");
    expect(redactNric("000000-00-0000")).toBe("[NRIC-REDACTED-PDPA]");
    expect(redactNric("000000000000")).toBe("[NRIC-REDACTED-PDPA]");
    expect(redactNric("NRIC000000000000")).toBe("NRIC[NRIC-REDACTED-PDPA]");
    expect(redactNric("IC000000-00-0000")).toBe("IC[NRIC-REDACTED-PDPA]");
    expect(redactNric("000000/00/0000")).toBe("[NRIC-REDACTED-PDPA]");
    expect(redactNric("000000\u00A000\u00A00000")).toBe("[NRIC-REDACTED-PDPA]");

    const dirty: ProposalState = {
      ...SAMPLE_STATE,
      client_name: "Ahmad Razak (000000 00 0000)",
      advisor_note: "Contact ahmad@example.com or +6012-3456789, Policy #POL99887766, NRIC 990000000000.",
      agency_phone: "012-000 0000",
      custom_fields: [{ label: "Ref", value: "Cert 1234567890 / 019-8877665 / test@mail.my" }],
      reason_why_override: ["Send update to client@example.com or 013-9988776 for Policy #POL445566."],
      matrix_rows: [
        {
          section: "Basic",
          label: "Notes",
          values: ["Cert #CRT998877 / client2@example.com / 017-2233445"],
        },
      ],
      raw_preview: "SENSITIVE RAW PDF DUMP 000000-00-0000",
      parse_warnings: ["internal warning"],
    };

    const sanitized = sanitizeProposalForShare(dirty);
    const serialized = JSON.stringify(sanitized);

    expect(sanitized.raw_preview).toBeUndefined();
    expect(sanitized.parse_warnings).toBeUndefined();
    expect(sanitized.agency_phone).toBe("012-000 0000");
    expect(serialized).not.toContain("000000 00 0000");
    expect(serialized).not.toContain("990000000000");
    expect(serialized).not.toContain("ahmad@example.com");
    expect(serialized).not.toContain("client@example.com");
    expect(serialized).not.toContain("client2@example.com");
    expect(serialized).not.toContain("test@mail.my");
    expect(serialized).not.toContain("+6012-3456789");
    expect(serialized).not.toContain("019-8877665");
    expect(serialized).not.toContain("013-9988776");
    expect(serialized).not.toContain("017-2233445");
    expect(serialized).not.toContain("POL99887766");
    expect(serialized).not.toContain("POL445566");
    expect(serialized).not.toContain("CRT998877");
    expect(serialized).not.toContain("SENSITIVE RAW PDF DUMP");
    expect(sanitized.options.length).toBe(SAMPLE_STATE.options.length);
  });

  it("round-trips encryptSharePayload -> decryptSharePayload identically and rejects wrong keys", async () => {
    const input: ProposalState = {
      ...SAMPLE_STATE,
      client_name: "Siti Aminah",
      reason_why_override: ["Fits RM300/mo budget.", "Covers RM2,000,000/yr medical."],
    };

    const expected = sanitizeProposalForShare(input);
    const encrypted = await encryptSharePayload(input);

    expect(encrypted.ciphertextB64.length).toBeGreaterThan(20);
    expect(encrypted.ivB64.length).toBeGreaterThan(10);
    expect(encrypted.keyB64Url.length).toBeGreaterThan(30);
    expect(encrypted.ciphertextB64).not.toContain("Siti Aminah");

    const decrypted = await decryptSharePayload(encrypted.ciphertextB64, encrypted.ivB64, encrypted.keyB64Url);
    expect(decrypted).toEqual(expected);

    // Wrong key must reject cleanly
    const tamperedKey = (encrypted.keyB64Url[0] === "A" ? "B" : "A") + encrypted.keyB64Url.slice(1);
    await expect(
      decryptSharePayload(encrypted.ciphertextB64, encrypted.ivB64, tamperedKey),
    ).rejects.toThrow();
  });

  it("formats anonymous view stats line cleanly", () => {
    const line = formatShareStatsLine({
      views: 3,
      lastViewedAt: "2026-12-28T06:00:00Z",
      tabSeconds: { spouse: 48, matrix: 32, brief: 0 },
      expiresAt: "2027-01-11T06:00:00Z",
    });
    expect(line).toBe("Opened 3x · Spouse Page 48s · Matrix 32s");
  });

  it("ensures zero em dashes in share-crypto, share-client, worker/share-api, and docs/SHARE_SETUP.md", () => {
    const paths = [
      "src/share-crypto.ts",
      "src/share-client.ts",
      "worker/share-api.ts",
      "docs/SHARE_SETUP.md",
    ];
    for (const rel of paths) {
      const content = readFileSync(resolve(process.cwd(), rel), "utf-8");
      expect(content).not.toContain("\u2014");
    }
  });
});
