import { cfg } from "../lib/config.js";
import { logError, logInfo, safeErr } from "../lib/log.js";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function withTimeout(ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return { ctrl, clear: () => clearTimeout(t) };
}

function clampScanMax(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return 5;
  return Math.max(1, Math.min(v, 25));
}

function pickMint(obj) {
  return (
    obj?.mint ||
    obj?.mintAddress ||
    obj?.tokenMint ||
    obj?.address ||
    obj?.token_address ||
    ""
  );
}

function pickName(obj) {
  return obj?.name || obj?.tokenName || obj?.token_name || "";
}

function pickSymbol(obj) {
  return obj?.symbol || obj?.ticker || obj?.tokenSymbol || obj?.token_symbol || "";
}

function pumpLink(mint) {
  if (!mint) return "";
  return `https://pump.fun/${encodeURIComponent(String(mint))}`;
}

function explorerLink(mint) {
  if (!mint) return "";
  return `https://solscan.io/token/${encodeURIComponent(String(mint))}`;
}

function normalizeItem(item, now) {
  const mint = String(pickMint(item) || "").trim();
  if (!mint) return null;

  const name = String(pickName(item) || "").trim();
  const symbol = String(pickSymbol(item) || "").trim();

  const tsRaw = item?.discoveredAt || item?.createdAt || item?.time || item?.timestamp;
  const discoveredAt = tsRaw ? new Date(tsRaw) : now;

  return {
    name: name || "(unknown)",
    symbol: symbol || "?",
    mint,
    discoveredAt,
    links: {
      pump: pumpLink(mint),
      explorer: explorerLink(mint),
    },
    raw: undefined,
    liquidity: item?.liquidity ?? null,
    marketcap: item?.marketcap ?? item?.marketCap ?? null,
  };
}

function parseFeedJson(json) {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.items)) return json.items;
  if (Array.isArray(json?.result)) return json.result;
  return [];
}

export async function scanPumpFun({ maxResults } = {}) {
  const endpoint = String(cfg.PUMP_FUN_ENDPOINT || "").trim();
  const usingDefault = !process.env.PUMP_FUN_ENDPOINT;

  const now = new Date();
  const limit = clampScanMax(maxResults ?? cfg.SCAN_MAX_RESULTS);

  logInfo("pump scan start", {
    endpointSet: !!process.env.PUMP_FUN_ENDPOINT,
    usingDefault,
    limit,
  });

  const timeoutMs = Number(cfg.PUMP_FETCH_TIMEOUT_MS || 15_000);
  const { ctrl, clear } = withTimeout(timeoutMs);

  try {
    const r = await fetch(endpoint, {
      method: "GET",
      headers: { "User-Agent": "PumpTokenScout/1.0" },
      signal: ctrl.signal,
    });

    const txt = await r.text();
    let json = null;
    try {
      json = JSON.parse(txt);
    } catch {
      json = null;
    }

    if (!r.ok) {
      logError("pump scan failed", { status: r.status, body: txt.slice(0, 300) });
      return { ok: false, items: [], total: 0, error: `HTTP_${r.status}` };
    }

    const arr = parseFeedJson(json);
    const normalized = [];
    for (const it of arr) {
      const n = normalizeItem(it, now);
      if (n) normalized.push(n);
      if (normalized.length >= limit) break;
    }

    logInfo("pump scan success", { total: arr.length, normalized: normalized.length });
    return { ok: true, items: normalized, total: arr.length, error: null };
  } catch (e) {
    const msg = e?.name === "AbortError" ? "TIMEOUT" : safeErr(e);
    logError("pump scan exception", { err: msg });
    await sleep(150);
    return { ok: false, items: [], total: 0, error: msg };
  } finally {
    clear();
  }
}
