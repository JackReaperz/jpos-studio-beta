interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface Env {
  JPOS_SHARES: KVNamespaceLike;
  ALLOWED_ORIGINS?: string;
  SHARE_WRITE_KEY?: string;
}

type ShareTab = "matrix" | "brief" | "story" | "spouse" | "timeline";

interface StoredBlobRecord {
  ciphertextB64: string;
  ivB64: string;
  ownerToken: string;
  expiresAt: string;
}

interface StoredStatsRecord {
  views: number;
  lastViewedAt: string | null;
  tabSeconds: Record<ShareTab, number>;
  expiresAt: string;
}

const VALID_TABS = new Set<ShareTab>(["matrix", "brief", "story", "spouse", "timeline"]);
const MAX_PAYLOAD_BYTES = 512 * 1024;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const DEFAULT_ALLOWED_ORIGINS = [
  "https://jackreaperz.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
];

function randomId(len: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let out = "";
  for (let i = 0; i < len; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function getAllowedOrigins(env: Env): Set<string> {
  const raw = String(env.ALLOWED_ORIGINS || "").trim();
  if (!raw) return new Set(DEFAULT_ALLOWED_ORIGINS);
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  );
}

function isOriginAllowed(origin: string | null, env: Env): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, "");
  return getAllowedOrigins(env).has(normalized);
}

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Share-Write-Key",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  if (origin && isOriginAllowed(origin, env)) {
    headers["Access-Control-Allow-Origin"] = origin.trim().replace(/\/+$/, "");
  }
  return headers;
}

function jsonResponse(body: unknown, status: number, origin: string | null, env: Env): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin, env) },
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
      if (origin && !isOriginAllowed(origin, env)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    // POST /api/shares
    if (request.method === "POST" && path === "/api/shares") {
      if (origin && !isOriginAllowed(origin, env)) {
        return jsonResponse({ error: "Origin not allowed" }, 403, origin, env);
      }
      if (env.SHARE_WRITE_KEY) {
        const keyHdr = request.headers.get("X-Share-Write-Key") || "";
        const bearer = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
        if (keyHdr !== env.SHARE_WRITE_KEY && bearer !== env.SHARE_WRITE_KEY) {
          return jsonResponse({ error: "Unauthorized write key" }, 401, origin, env);
        }
      }
      const rawText = await request.text();
      if (rawText.length > MAX_PAYLOAD_BYTES) {
        return jsonResponse({ error: "Payload exceeds 512KB limit" }, 413, origin, env);
      }
      let body: { ciphertextB64?: string; ivB64?: string; ttlDays?: number };
      try {
        body = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400, origin, env);
      }
      if (!body.ciphertextB64 || !body.ivB64) {
        return jsonResponse({ error: "Missing ciphertextB64 or ivB64" }, 400, origin, env);
      }
      const ttlDays = Math.max(1, Math.min(30, Math.round(Number(body.ttlDays) || 14)));
      const expirationTtl = ttlDays * 86400;
      const shareId = randomId(10);
      const ownerToken = randomId(24);
      const expiresAt = new Date(Date.now() + expirationTtl * 1000).toISOString();

      const blobRecord: StoredBlobRecord = {
        ciphertextB64: body.ciphertextB64,
        ivB64: body.ivB64,
        ownerToken,
        expiresAt,
      };
      const statsRecord: StoredStatsRecord = {
        views: 0,
        lastViewedAt: null,
        tabSeconds: { matrix: 0, brief: 0, story: 0, spouse: 0, timeline: 0 },
        expiresAt,
      };
      await Promise.all([
        env.JPOS_SHARES.put(`blob:${shareId}`, JSON.stringify(blobRecord), { expirationTtl }),
        env.JPOS_SHARES.put(`stats:${shareId}`, JSON.stringify(statsRecord), { expirationTtl }),
      ]);
      return jsonResponse({ shareId, ownerToken, expiresAt }, 201, origin, env);
    }

    // GET /api/shares/:id
    const getMatch = path.match(/^\/api\/shares\/([A-Za-z0-9_-]{6,24})$/);
    if (request.method === "GET" && getMatch) {
      const raw = await env.JPOS_SHARES.get(`blob:${getMatch[1]}`);
      if (!raw) return jsonResponse({ error: "Share not found or expired" }, 404, origin, env);
      const rec = JSON.parse(raw) as StoredBlobRecord;
      return jsonResponse({ ciphertextB64: rec.ciphertextB64, ivB64: rec.ivB64, expiresAt: rec.expiresAt }, 200, origin, env);
    }

    // POST /api/shares/:id/ping
    const pingMatch = path.match(/^\/api\/shares\/([A-Za-z0-9_-]{6,24})\/ping$/);
    if (request.method === "POST" && pingMatch) {
      if (origin && !isOriginAllowed(origin, env)) {
        return jsonResponse({ error: "Origin not allowed" }, 403, origin, env);
      }
      const shareId = pingMatch[1];
      const rawStats = await env.JPOS_SHARES.get(`stats:${shareId}`);
      if (!rawStats) return jsonResponse({ error: "Share not found or expired" }, 404, origin, env);
      const stats = JSON.parse(rawStats) as StoredStatsRecord;
      let body: { tab?: string; seconds?: number; isOpen?: boolean };
      try {
        body = JSON.parse(await request.text());
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400, origin, env);
      }
      const tab = VALID_TABS.has(body.tab as ShareTab) ? (body.tab as ShareTab) : "matrix";
      const secs = Math.max(1, Math.min(3600, Math.round(Number(body.seconds) || 1)));
      if (body.isOpen || stats.views === 0) stats.views += 1;
      stats.tabSeconds[tab] = (stats.tabSeconds[tab] || 0) + secs;
      stats.lastViewedAt = new Date().toISOString();
      await env.JPOS_SHARES.put(`stats:${shareId}`, JSON.stringify(stats), {
        expirationTtl: remainingTtlSeconds(stats.expiresAt),
      });
      return jsonResponse({ ok: true }, 200, origin, env);
    }

    // GET /api/shares/:id/stats
    const statsMatch = path.match(/^\/api\/shares\/([A-Za-z0-9_-]{6,24})\/stats$/);
    if (request.method === "GET" && statsMatch) {
      const shareId = statsMatch[1];
      const [rawBlob, rawStats] = await Promise.all([
        env.JPOS_SHARES.get(`blob:${shareId}`),
        env.JPOS_SHARES.get(`stats:${shareId}`),
      ]);
      if (!rawBlob || !rawStats) return jsonResponse({ error: "Share not found or expired" }, 404, origin, env);
      const blob = JSON.parse(rawBlob) as StoredBlobRecord;
      const auth = request.headers.get("Authorization") || "";
      if (auth !== `Bearer ${blob.ownerToken}`) {
        return jsonResponse({ error: "Unauthorized" }, 401, origin, env);
      }
      const stats = JSON.parse(rawStats) as StoredStatsRecord;
      return jsonResponse(stats, 200, origin, env);
    }

    return jsonResponse({ error: "Not found" }, 404, origin, env);
  },
};
