export function buildBotProfile() {
  return [
    "Pump Token Scout: bot Telegram untuk memindai token SOL baru dari pump.fun dan mengirim notifikasi ke chat.",
    "Commands publik: /start (menu utama), /help (panduan), /reset (reset konfigurasi chat).",
    "Fitur: menu interaktif (Scan Now, Auto Scan, Filters, Watchlist, Alerts, Status).",
    "Aturan: Auto Scan dan pengaturan lain tersimpan per chat. Jika ADMIN_TELEGRAM_IDS diset, mengaktifkan Auto Scan di grup hanya untuk admin.",
  ].join("\n");
}
