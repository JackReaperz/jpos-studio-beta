import { get as idbGet, set as idbSet } from "idb-keyval";
import { buildSpouseSheetHtml, cleanupTimelineForHost, renderLifeBriefView } from "./decision-brief-ui";
import { esc } from "./html-utils";
import { buildSummarySheetHtml } from "./proposal-renderer";
import { decryptSharePayload, encryptSharePayload } from "./share-crypto";
import { createStoryboardController, type StoryboardController } from "./storyboard-player";
import type { ProposalState } from "./types";

export type ShareTrackTab = "matrix" | "brief" | "story" | "spouse" | "timeline";
export interface SavedShareLink { shareId: string; ownerToken: string; label: string; url: string; createdAt: string; expiresAt: string; }
export interface ShareStatsResponse { views: number; lastViewedAt: string | null; tabSeconds: Partial<Record<ShareTrackTab, number>>; expiresAt: string; }

const SHARE_STORE_KEY = "jpos_share_links_v1";
export const getShareApiUrl = () => String(import.meta.env.VITE_SHARE_API_URL || "").trim().replace(/\/+$/, "");

export function parseShareFromLocation(): { shareId: string; keyB64Url: string } | null {
  const params = new URLSearchParams(window.location.search);
  const shareId = (params.get("share") || "").trim();
  const hashMatch = window.location.hash.match(/(?:^|[#&])k=([A-Za-z0-9_-]+)/);
  if (!shareId || !hashMatch) return null;
  return { shareId, keyB64Url: hashMatch[1] };
}

export function formatShareStatsLine(stats: ShareStatsResponse): string {
  const parts = [`Opened ${stats.views}x`];
  const labels: Array<[ShareTrackTab, string]> = [["spouse", "Spouse Page"], ["matrix", "Matrix"], ["brief", "Life Brief"], ["story", "Storyboard"], ["timeline", "Timeline"]];
  for (const [tab, name] of labels) {
    const secs = Math.round(Number(stats.tabSeconds?.[tab] || 0));
    if (secs > 0) parts.push(`${name} ${secs}s`);
  }
  return parts.join(" · ");
}

function sendAnonymousPing(apiUrl: string, shareId: string, tab: ShareTrackTab, seconds: number, isOpen = false): void {
  if (!apiUrl || !shareId) return;
  const payload = JSON.stringify({ tab, seconds: Math.max(1, Math.min(3600, Math.round(seconds))), isOpen });
  const endpoint = `${apiUrl}/api/shares/${encodeURIComponent(shareId)}/ping`;
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon(endpoint, blob)) return;
  }
  void fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
}

export async function tryMountSharedClientView(root: HTMLElement): Promise<boolean> {
  const parsed = parseShareFromLocation();
  if (!parsed) return false;

  document.body.classList.add("is-share-viewer");
  root.classList.remove("hidden");
  const apiUrl = getShareApiUrl();
  if (!apiUrl) {
    root.innerHTML = `<div class="share-viewer-msg"><h2>Live Share Endpoint Not Configured</h2><p>Set <code>VITE_SHARE_API_URL</code> per <code>docs/SHARE_SETUP.md</code> to view shared links.</p></div>`;
    return true;
  }

  root.innerHTML = `<div class="share-viewer-msg"><p>Decrypting your personal proposal locally...</p></div>`;

  let state: ProposalState;
  try {
    const res = await fetch(`${apiUrl}/api/shares/${encodeURIComponent(parsed.shareId)}`);
    if (!res.ok) throw new Error(res.status === 404 ? "This share link has expired or could not be found." : "Unable to load shared proposal.");
    const data = (await res.json()) as { ciphertextB64: string; ivB64: string };
    state = await decryptSharePayload(data.ciphertextB64, data.ivB64, parsed.keyB64Url);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid or expired decryption key.";
    root.innerHTML = `<div class="share-viewer-msg"><h2>Unable to Open Proposal</h2><p>${esc(msg)}</p></div>`;
    return true;
  }

  const isBm = state.doc_lang === "bm";
  let activeTab: ShareTrackTab = "matrix";
  let tabStartedAt = Date.now();
  let heroIdx = Math.max(0, state.options.findIndex((o) => o.recommended));
  let storyCtrl: StoryboardController | null = null;

  sendAnonymousPing(apiUrl, parsed.shareId, activeTab, 1, true);

  const flushTabTime = () => {
    const elapsed = Math.max(1, Math.round((Date.now() - tabStartedAt) / 1000));
    sendAnonymousPing(apiUrl, parsed.shareId, activeTab, elapsed, false);
    tabStartedAt = Date.now();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushTabTime();
    else tabStartedAt = Date.now();
  });
  window.addEventListener("pagehide", flushTabTime);

  root.innerHTML = `<div class="share-viewer-shell">
    <header class="share-viewer-bar">
      <div class="share-viewer-brand"><strong>${esc(state.client_name || "Proposal")}</strong> · ${esc(state.plan_name || "Great Eastern")}</div>
      <nav class="share-viewer-tabs" role="tablist">
        <button type="button" class="sv-tab is-active" data-sv-tab="matrix">${isBm ? "Matriks" : "Matrix"}</button>
        <button type="button" class="sv-tab" data-sv-tab="brief">${isBm ? "Ringkasan" : "Brief"}</button>
        <button type="button" class="sv-tab" data-sv-tab="story">${isBm ? "Cerita" : "Story"}</button>
        <button type="button" class="sv-tab" data-sv-tab="spouse">${isBm ? "Pasangan" : "Spouse"}</button>
      </nav>
    </header>
    <main class="share-viewer-body" data-sv-body></main>
  </div>`;

  const bodyEl = root.querySelector<HTMLElement>("[data-sv-body]")!;
  const renderTab = (tab: ShareTrackTab) => {
    if (tab !== activeTab) {
      flushTabTime();
      activeTab = tab;
    }
    cleanupTimelineForHost(bodyEl);
    storyCtrl?.close();
    root.querySelectorAll<HTMLButtonElement>("[data-sv-tab]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.svTab === tab);
    });
    if (tab === "matrix") {
      bodyEl.innerHTML = `<div class="sv-sheet-wrap">${buildSummarySheetHtml(state)}</div>`;
    } else if (tab === "brief") {
      renderLifeBriefView(bodyEl, state, heroIdx, {
        onSelectHero: (idx) => { heroIdx = idx; renderTab("brief"); },
        onOpenSpouse: () => renderTab("spouse"),
        onBackToMatrix: () => renderTab("matrix"),
      });
    } else if (tab === "story") {
      storyCtrl = createStoryboardController(bodyEl, () => renderTab("matrix"));
      storyCtrl.open(state);
    } else {
      bodyEl.innerHTML = `<div class="sv-sheet-wrap">${buildSpouseSheetHtml(state, heroIdx)}</div>`;
    }
  };

  root.querySelectorAll<HTMLButtonElement>("[data-sv-tab]").forEach((btn) => {
    btn.addEventListener("click", () => renderTab((btn.dataset.svTab as ShareTrackTab) || "matrix"));
  });
  renderTab("matrix");
  return true;
}

export function initAgentShareControls(getState: () => ProposalState): void {
  const detailsEl = document.getElementById("share-activity-menu") as HTMLDetailsElement | null;
  const panelEl = document.getElementById("share-activity-panel");
  if (!detailsEl || !panelEl) return;

  const renderPanel = async (statusMsg = "", statsById: Record<string, string> = {}) => {
    const apiUrl = getShareApiUrl();
    const links = ((await idbGet<SavedShareLink[]>(SHARE_STORE_KEY)) || []).slice(0, 8);

    panelEl.innerHTML = `<div class="sa-wrap">
      <div class="sa-head">
        <strong>Zero-Knowledge Live Link</strong>
        <span class="sa-sub">AES-GCM encrypted in browser · Auto-expires in 14 days</span>
      </div>
      ${
        apiUrl
          ? `<button type="button" class="btn btn-primary sa-create-btn" data-sa-create>Create & Copy Live Link</button>`
          : `<p class="sa-note">Offline mode active. To enable live share links & anonymous view tracking, deploy the free Cloudflare Worker in <code>docs/SHARE_SETUP.md</code> and set <code>VITE_SHARE_API_URL</code>.</p>`
      }
      ${statusMsg ? `<p class="sa-status">${esc(statusMsg)}</p>` : ""}
      ${
        links.length > 0
          ? `<div class="sa-list">
              ${links
                .map(
                  (lk) => `<div class="sa-item">
                    <div class="sa-item-top">
                      <strong>${esc(lk.label)}</strong>
                      <div class="sa-item-acts">
                        <button type="button" class="sa-mini-btn" data-sa-copy="${esc(lk.url)}">Copy</button>
                        ${apiUrl ? `<button type="button" class="sa-mini-btn" data-sa-refresh="${esc(lk.shareId)}">Refresh</button>` : ""}
                      </div>
                    </div>
                    <div class="sa-item-stats">${esc(statsById[lk.shareId] || `Expires ${lk.expiresAt.slice(0, 10)}`)}</div>
                  </div>`,
                )
                .join("")}
            </div>`
          : ""
      }
    </div>`;

    panelEl.querySelector<HTMLButtonElement>("[data-sa-create]")?.addEventListener("click", async () => {
      try {
        const state = getState();
        const enc = await encryptSharePayload(state);
        const res = await fetch(`${apiUrl}/api/shares`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ciphertextB64: enc.ciphertextB64, ivB64: enc.ivB64, ttlDays: 14 }),
        });
        if (!res.ok) throw new Error("Failed to publish encrypted snapshot.");
        const created = (await res.json()) as { shareId: string; ownerToken: string; expiresAt: string };
        const url = `${window.location.origin}${window.location.pathname}?share=${encodeURIComponent(created.shareId)}#k=${enc.keyB64Url}`;
        const entry: SavedShareLink = { shareId: created.shareId, ownerToken: created.ownerToken, label: `${state.client_name || "Client"} · ${state.plan_name || "Quote"}`, url, createdAt: new Date().toISOString(), expiresAt: created.expiresAt };
        await idbSet(SHARE_STORE_KEY, [entry, ...links.filter((l) => l.shareId !== entry.shareId)].slice(0, 12));
        await navigator.clipboard?.writeText(url).catch(() => {});
        await renderPanel("Live link created & copied for WhatsApp.", statsById);
      } catch (err) {
        await renderPanel(err instanceof Error ? err.message : "Could not create link.", statsById);
      }
    });

    panelEl.querySelectorAll<HTMLButtonElement>("[data-sa-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard?.writeText(btn.dataset.saCopy || "").catch(() => {});
        await renderPanel("Share link copied to clipboard.", statsById);
      });
    });

    panelEl.querySelectorAll<HTMLButtonElement>("[data-sa-refresh]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const target = links.find((l) => l.shareId === btn.dataset.saRefresh);
        if (!target || !apiUrl) return;
        try {
          const res = await fetch(`${apiUrl}/api/shares/${encodeURIComponent(target.shareId)}/stats`, {
            headers: { Authorization: `Bearer ${target.ownerToken}` },
          });
          if (!res.ok) throw new Error("Expired or unavailable");
          const stats = (await res.json()) as ShareStatsResponse;
          statsById[target.shareId] = formatShareStatsLine(stats);
          await renderPanel("", statsById);
        } catch {
          statsById[target.shareId] = "Stats unavailable or link expired";
          await renderPanel("", statsById);
        }
      });
    });
  };

  detailsEl.addEventListener("toggle", () => {
    if (detailsEl.open) void renderPanel();
  });
}
