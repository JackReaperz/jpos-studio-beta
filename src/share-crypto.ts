import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import { redactNric } from "./pdf-engine";
import type { ProposalState } from "./types";

export interface EncryptedSharePayload {
  ciphertextB64: string;
  ivB64: string;
  keyB64Url: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64url.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function scrubString(val: unknown): string {
  return redactNric(String(val ?? ""));
}

function scrubFreeText(val: unknown): string {
  return redactNric(String(val ?? ""))
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED-EMAIL]")
    .replace(/(?:\+?60|0)1\d[\s-]?\d{3,4}[\s-]?\d{3,4}/g, "[REDACTED-PHONE]")
    .replace(/(?:\+?60|0)[2-9]\d?[\s-]?\d{3,4}[\s-]?\d{3,4}/g, "[REDACTED-PHONE]")
    .replace(/\b(?:pol(?:icy)?|cert(?:ificate)?|proposal|ref(?:erence)?)[\s#:.-]*[A-Z0-9-]{6,}\b/gi, "[REDACTED-ID]");
}

function scrubDeep<T>(value: T, mode: "free" | "nric" = "free"): T {
  if (typeof value === "string") return (mode === "free" ? scrubFreeText(value) : scrubString(value)) as T;
  if (Array.isArray(value)) return value.map((item) => scrubDeep(item, mode)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "raw_preview" || k === "debug_meta" || k === "parse_warnings" || k === "detected_rules") {
        continue;
      }
      out[k] = scrubDeep(v, mode);
    }
    return out as T;
  }
  return value;
}

export function sanitizeProposalForShare(state: ProposalState): ProposalState {
  const safe: ProposalState = {
    orientation: state.orientation,
    doc_lang: state.doc_lang || "en",
    client_name: scrubFreeText(state.client_name),
    age: state.age,
    gender: scrubString(state.gender),
    smoker: scrubString(state.smoker),
    occupation_class: scrubString(state.occupation_class),
    product_line: state.product_line,
    plan_name: scrubString(state.plan_name),
    plan_theme: state.plan_theme,
    ...(state.is_multi_plan !== undefined ? { is_multi_plan: state.is_multi_plan } : {}),
    ...(state.comparison_title ? { comparison_title: scrubString(state.comparison_title) } : {}),
    ...(state.plan_type_label ? { plan_type_label: scrubString(state.plan_type_label) } : {}),
    payment_term: scrubString(state.payment_term),
    coverage_term: scrubString(state.coverage_term),
    illustration_date: scrubString(state.illustration_date),
    meeting_slot_en: scrubFreeText(state.meeting_slot_en),
    meeting_slot_bm: scrubFreeText(state.meeting_slot_bm),
    ...(state.advisor_name ? { advisor_name: scrubString(state.advisor_name) } : {}),
    ...(state.show_prepared_by !== undefined ? { show_prepared_by: state.show_prepared_by } : {}),
    ...(state.concept_frame_key ? { concept_frame_key: state.concept_frame_key } : {}),
    advisor_note: scrubFreeText(state.advisor_note),
    ...(state.advisor_note_bm ? { advisor_note_bm: scrubFreeText(state.advisor_note_bm) } : {}),
    campaign_banner: scrubFreeText(state.campaign_banner),
    campaign_banner_bm: scrubFreeText(state.campaign_banner_bm),
    ...(state.show_branding !== undefined ? { show_branding: state.show_branding } : {}),
    ...(state.show_pillars !== undefined ? { show_pillars: state.show_pillars } : {}),
    ...(state.agency_phone ? { agency_phone: scrubString(state.agency_phone) } : {}),
    ...(state.agency_address ? { agency_address: scrubString(state.agency_address) } : {}),
    ...(state.custom_ge_logo ? { custom_ge_logo: state.custom_ge_logo } : {}),
    ...(state.custom_il_logo ? { custom_il_logo: state.custom_il_logo } : {}),
    ...(state.show_cash_value !== undefined ? { show_cash_value: state.show_cash_value } : {}),
    ...(state.cash_value_years ? { cash_value_years: state.cash_value_years } : {}),
    custom_fields: (state.custom_fields || []).map((cf) => ({
      label: scrubFreeText(cf.label),
      value: scrubFreeText(cf.value),
    })),
    options: scrubDeep(state.options || []),
    matrix_rows: scrubDeep(state.matrix_rows || []),
    ...(state.cash_value_projection ? { cash_value_projection: scrubDeep(state.cash_value_projection) } : {}),
    ...(state.needs_discovery ? { needs_discovery: scrubDeep(state.needs_discovery) } : {}),
    ...(state.reason_why_override ? { reason_why_override: scrubDeep(state.reason_why_override) } : {}),
    ...(state.story ? { story: scrubDeep(state.story) } : {}),
  };
  return safe;
}

export async function encryptSharePayload(state: ProposalState): Promise<EncryptedSharePayload> {
  const sanitized = sanitizeProposalForShare(state);
  const compressed = gzipSync(strToU8(JSON.stringify(sanitized)));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await globalThis.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    compressed as BufferSource,
  );
  const rawKey = new Uint8Array(await globalThis.crypto.subtle.exportKey("raw", key));

  return {
    ciphertextB64: toBase64Url(new Uint8Array(cipherBuf)),
    ivB64: toBase64Url(iv),
    keyB64Url: toBase64Url(rawKey),
  };
}

export async function decryptSharePayload(
  ciphertextB64: string,
  ivB64: string,
  keyB64Url: string,
): Promise<ProposalState> {
  const rawKey = fromBase64Url(keyB64Url);
  const iv = fromBase64Url(ivB64);
  const ciphertext = fromBase64Url(ciphertextB64);

  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    rawKey as BufferSource,
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    ciphertext as BufferSource,
  );
  const jsonText = strFromU8(gunzipSync(new Uint8Array(plainBuf)));
  return JSON.parse(jsonText) as ProposalState;
}
