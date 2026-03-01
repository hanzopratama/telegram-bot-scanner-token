Bot ini memindai token SOL baru dari pump.fun dan mengirim notifikasi ke chat Telegram.

Cara setup
1) Buat bot di BotFather, ambil token.
2) Isi environment variables sesuai .env.sample.
3) Jalankan:
   1) npm run install:root
   2) npm run dev

Perintah publik
1) /start
   Menampilkan welcome, ringkasan singkat, dan tombol Menu Utama.
2) /help
   Menjelaskan semua menu: Scan Now, Auto Scan, Filters, Watchlist, Alerts, Status.
3) /reset
   Reset konfigurasi chat ini ke default.

Menu utama
1) Scan Now
   Jalankan scan 1x dan kirim maksimal 5 token terbaru yang lolos filter, plus total item yang terdeteksi.
2) Auto Scan
   1) On/Off
   2) Pilih interval 15/30/60/120 detik
   Disimpan per chat.
3) Filters
   1) Include keywords: daftar kata kunci (pisah dengan koma)
   2) Exclude keywords: daftar kata kunci (pisah dengan koma)
   3) Age window: hanya token yang ditemukan dalam 5/15/60 menit terakhir
   4) Min liquidity / Min marketcap: bila data tidak tersedia dari sumber, bot menampilkan status “not available” dan tidak crash.
4) Watchlist
   1) Add mint address
   2) Remove mint address
   3) List watchlist
   Validasi ringan: tidak kosong dan panjang wajar.
5) Alerts
   1) On/Off
   2) Mode: Ringkas atau Lengkap
   3) Throttle: jeda minimal antar notifikasi per chat
6) Status
   Menampilkan status konfigurasi chat saat ini dan last scan time.

Catatan anti-spam
1) Gunakan throttle alerts untuk membatasi notifikasi.
2) Di grup, jika ADMIN_TELEGRAM_IDS diisi, hanya admin yang boleh mengaktifkan Auto Scan.

Environment variables
1) TELEGRAM_BOT_TOKEN (wajib)
2) MONGODB_URI (opsional, tapi direkomendasikan)
3) PUMP_FUN_ENDPOINT (opsional)
4) ADMIN_TELEGRAM_IDS (opsional)

Koleksi MongoDB
1) chat_settings
2) watchlists
3) dedup_tokens

Troubleshooting cepat
1) Jika MONGODB_URI kosong: bot tetap berjalan, tapi autoscan dimatikan.
2) Jika endpoint feed berubah: perbarui PUMP_FUN_ENDPOINT.
3) Lihat logs untuk detail: startup sanity, scan fetch start/success/fail, polling cycle.
