function normList(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, 50);
}

function textIncludesAny(hay, needles) {
  const t = String(hay || "").toLowerCase();
  for (const n of needles) {
    const k = String(n || "").toLowerCase();
    if (!k) continue;
    if (t.includes(k)) return true;
  }
  return false;
}

export function applyChatFilters(token, settings) {
  const f = settings?.filters || {};

  const includeKeywords = normList(f.includeKeywords);
  const excludeKeywords = normList(f.excludeKeywords);
  const ageMinutes = Number(f.ageMinutes || 0);

  const title = `${token?.name || ""} ${token?.symbol || ""}`.trim();

  if (excludeKeywords.length > 0 && textIncludesAny(title, excludeKeywords)) {
    return { ok: false, reason: "excluded_keyword" };
  }

  if (includeKeywords.length > 0 && !textIncludesAny(title, includeKeywords)) {
    return { ok: false, reason: "missing_include_keyword" };
  }

  if (Number.isFinite(ageMinutes) && ageMinutes > 0) {
    const discoveredAt = token?.discoveredAt ? new Date(token.discoveredAt) : null;
    const ageMs = discoveredAt ? Date.now() - discoveredAt.getTime() : 0;
    if (ageMs > ageMinutes * 60 * 1000) {
      return { ok: false, reason: "too_old" };
    }
  }

  // Optional liquidity/marketcap: only filter if the source provided numbers.
  const minLiq = f.minLiquidity;
  if (minLiq !== null && minLiq !== undefined) {
    const tliq = token?.liquidity;
    if (typeof tliq === "number" && Number.isFinite(Number(minLiq)) && tliq < Number(minLiq)) {
      return { ok: false, reason: "min_liquidity" };
    }
  }

  const minMc = f.minMarketcap ?? f.minMarketcap;
  if (minMc !== null && minMc !== undefined) {
    const tmc = token?.marketcap;
    if (typeof tmc === "number" && Number.isFinite(Number(minMc)) && tmc < Number(minMc)) {
      return { ok: false, reason: "min_marketcap" };
    }
  }

  return { ok: true, reason: "allowed" };
}
