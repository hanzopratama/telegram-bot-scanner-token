function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function welcomeHtml({ miniWarning = "" } = {}) {
  const w = miniWarning ? `\n\n<i>${esc(miniWarning)}</i>` : "";
  return (
    `<b>Pump Token Scout</b>\n` +
    `Pantau token SOL baru dari pump.fun dan dapatkan notifikasi dengan filter per chat.\n\n` +
    `<b>Menu Utama</b> gunakan tombol di bawah untuk scan, atur auto-scan, filter, watchlist, dan alerts.` +
    w
  );
}

export function helpHtml() {
  return (
    `<b>Bantuan Pump Token Scout</b>\n\n` +
    `<b>Menu Utama</b>\n` +
    `Scan Now: scan 1x dan kirim beberapa token terbaru.\n` +
    `Auto Scan: aktif/nonaktif + interval 15/30/60/120 detik (tersimpan per chat).\n` +
    `Filters: include/exclude keywords, age window, dan opsi min liquidity/marketcap (jika data tersedia).\n` +
    `Watchlist: simpan mint address yang ingin dipantau.\n` +
    `Alerts: on/off, mode Ringkas/Lengkap, throttle (jeda minimal notifikasi).\n` +
    `Status: lihat konfigurasi chat saat ini.\n\n` +
    `<b>Cara aktifkan Auto Scan</b>\n` +
    `Buka Auto Scan lalu pilih ON dan interval.\n\n` +
    `<b>Catatan anti-spam</b>\n` +
    `Gunakan throttle dan filter supaya chat tidak banjir. Di grup, jika ADMIN_TELEGRAM_IDS diatur, hanya admin yang boleh mengaktifkan Auto Scan.`
  );
}

export function statusHtml(settings, watchCount) {
  const s = settings || {};
  const f = s.filters || {};
  const a = s.alerts || {};

  const include = Array.isArray(f.includeKeywords) ? f.includeKeywords.join(", ") : "";
  const exclude = Array.isArray(f.excludeKeywords) ? f.excludeKeywords.join(", ") : "";

  const lastScan = s.lastScanAt ? new Date(s.lastScanAt).toLocaleString() : "(belum ada)";

  return (
    `<b>Status</b>\n\n` +
    `<b>Auto Scan</b>: ${s.autoScanEnabled ? "ON" : "OFF"}\n` +
    `<b>Interval</b>: ${Number(s.intervalSeconds || 60)} detik\n` +
    `<b>Alerts</b>: ${a.enabled === false ? "OFF" : "ON"}\n` +
    `<b>Mode</b>: ${esc(String(a.mode || "compact"))}\n` +
    `<b>Throttle</b>: ${Number(a.throttleSeconds || 15)} detik\n\n` +
    `<b>Filters</b>\n` +
    `<b>Include</b>: ${esc(include || "(none)")}\n` +
    `<b>Exclude</b>: ${esc(exclude || "(none)")}\n` +
    `<b>Age window</b>: ${Number(f.ageMinutes || 15)} menit\n` +
    `<b>Min liquidity</b>: ${f.minLiquidity === null || f.minLiquidity === undefined ? "not available" : esc(String(f.minLiquidity))}\n` +
    `<b>Min marketcap</b>: ${f.minMarketcap === null || f.minMarketcap === undefined ? "not available" : esc(String(f.minMarketcap))}\n\n` +
    `<b>Watchlist</b>: ${Number(watchCount || 0)} item\n` +
    `<b>Last scan</b>: ${esc(lastScan)}`
  );
}

export function tokensSummaryHtml(tokens, totalFound, mode = "compact") {
  const items = Array.isArray(tokens) ? tokens : [];
  const head = `<b>Hasil Scan</b>\nTotal terdeteksi: ${Number(totalFound || items.length)}\nTerkirim: ${items.length}`;

  if (items.length === 0) return head + `\n\nTidak ada token baru yang cocok filter.`;

  const lines = items.map((t, i) => {
    const name = esc(t.name || "(unknown)");
    const sym = esc(t.symbol || "?");
    const mint = esc(t.mint || "");
    const pump = esc(t?.links?.pump || "");
    const exp = esc(t?.links?.explorer || "");

    if (mode === "full") {
      return (
        `\n\n<b>${i + 1}) ${name} (${sym})</b>\n` +
        `<b>Mint</b>: <code>${mint}</code>\n` +
        (pump ? `<b>pump.fun</b>: ${pump}\n` : "") +
        (exp ? `<b>Explorer</b>: ${exp}` : "")
      );
    }

    return (
      `\n\n<b>${i + 1}) ${name} (${sym})</b>\n` +
      `<code>${mint}</code>\n` +
      (pump ? `${pump}` : "")
    );
  });

  return head + lines.join("");
}

export function plainFallbackText(s) {
  return String(s || "").replace(/<[^>]+>/g, "").slice(0, 3500);
}
