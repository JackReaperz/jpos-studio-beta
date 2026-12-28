interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface Env {
  JPOS_SHARES: KVNamespaceLike;
}

type ShareTab = "matrix" | "brief" | "story" | "spouse" | "timeline";

interface StoredShareRecord {
  ciphertextB64: string;
  ivB64: string;
  ownerToken: string;
  expiresAt: string;
  views: number;
  lastViewedAt: string | null;
  tabSeconds: Record<ShareTab, number>;
}

const VALID_TABS = new Set<ShareTab>(["matrix", "brief", "story", "spouse", "timeline"]);
const MAX_PAYLOAD_BYTES = 512 * 1024;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function randomId(len: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let out = "";
  for (let i = 0; i < len; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allow =
    origin &&
    /^https:\/\/[a-z0-9-]+\.(?:github\.io|pages\.dev)$|^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(origin)
      ? origin
      : "*";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Cache-Control": "no-store",
  };
}

function jsonResponse(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

function remainingTtlSeconds(expiresAt: string): number {
  const ms = Date.parse(expiresAt) - Date.now();
  return Math.max(60, Math.ceil(ms / 1000));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    // POST /api/shares
    if (request.method === "POST" && path === "/api/shares") {
      const rawText = await request.text();
      if (rawText.length > MAX_PAYLOAD_BYTES) {
        return jsonResponse({ error: "Payload exceeds 512KB limit" }, 413, origin);
      }
      let body: { ciphertextB64?: string; ivB64?: string; ttlDays?: number };
      try {
        body = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400, origin);
      }
      if (!body.ciphertextB64 || !body.ivB64) {
        return jsonResponse({ error: "Missing ciphertextB64 or ivB64" }, 400, origin);
      }
      const ttlDays = Math.max(1, Math.min(30, Math.round(Number(body.ttlDays) || 14)));
      const expirationTtl = ttlDays * 86400;
      const shareId = randomId(10);
      const ownerToken = randomId(24);
      const expiresAt = new Date(Date.now() + expirationTtl * 1000).toISOString();

      const record: StoredShareRecord = {
        ciphertextB64: body.ciphertextB64,
        ivB64: body.ivB64,
        ownerToken,
        expiresAt,
        views: 0,
        lastViewedAt: null,
        tabSeconds: { matrix: 0, brief: 0, story: 0, spouse: 0, timeline: 0 },
      };
      await env.JPOS_SHARES.put(shareId, JSON.stringify(record), { expirationTtl });
      return jsonResponse({ shareId, ownerToken, expiresAt }, 201, origin);
    }

    // GET /api/shares/:id
    const getMatch = path.match(/^\/api\/shares\/([A-Za-z0-9_-]{6,24})$/);
    if (request.method === "GET" && getMatch) {
      const raw = await env.JPOS_SHARES.get(getMatch[1]);
      if (!raw) return jsonResponse({ error: "Share not found or expired" }, 404, origin);
      const rec = JSON.parse(raw) as StoredShareRecord;
      return jsonResponse({ ciphertextB64: rec.ciphertextB64, ivB64: rec.ivB64, expiresAt: rec.expiresAt }, 200, origin);
    }

    // POST /api/shares/:id/ping
    const pingMatch = path.match(/^\/api\/shares\/([A-Za-z0-9_-]{6,24})\/ping$/);
    if (request.method === "POST" && pingMatch) {
      const shareId = pingMatch[1];
      const raw = await env.JPOS_SHARES.get(shareId);
      if (!raw) return jsonResponse({ error: "Share not found or expired" }, 404, origin);
      const rec = JSON.parse(raw) as StoredShareRecord;
      let body: { tab?: string; seconds?: number; isOpen?: boolean };
      try {
        body = JSON.parse(await request.text());
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400, origin);
      }
      const tab = VALID_TABS.has(body.tab as ShareTab) ? (body.tab as ShareTab) : "matrix";
      const secs = Math.max(1, Math.min(3600, Math.round(Number(body.seconds) || 1)));
      if (body.isOpen || rec.views === 0) rec.views += 1;
      rec.tabSeconds[tab] = (rec.tabSeconds[tab] || 0) + secs;
      rec.lastViewedAt = new Date().toISOString();
      await env.JPOS_SHARES.put(shareId, JSON.stringify(rec), {
        expirationTtl: remainingTtlSeconds(rec.expiresAt),
      });
      return jsonResponse({ ok: true }, 200, origin);
    }

    // GET /api/shares/:id/stats
    const statsMatch = path.match(/^\/api\/shares\/([A-Za-z0-9_-]{6,24})\/stats$/);
    if (request.method === "GET" && statsMatch) {
      const raw = await env.JPOS_SHARES.get(statsMatch[1]);
      if (!raw) return jsonResponse({ error: "Share not found or expired" }, 404, origin);
      const rec = JSON.parse(raw) as StoredShareRecord;
      const auth = request.headers.get("Authorization") || "";
      if (auth !== `Bearer ${rec.ownerToken}`) {
        return jsonResponse({ error: "Unauthorized" }, 401, origin);
      }
      return jsonResponse(
        { views: rec.views, lastViewedAt: rec.lastViewedAt, tabSeconds: rec.tabSeconds, expiresAt: rec.expiresAt },
        200,
        origin,
      );
    }

    return jsonResponse({ error: "Not found" }, 404, origin);
  },
};
