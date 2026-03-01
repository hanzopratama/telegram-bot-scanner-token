Pump Token Scout adalah bot Telegram berbasis grammY yang memindai token SOL baru dari pump.fun dan mengirim notifikasi ke chat berdasarkan konfigurasi per chat.

Fitur utama
1) Menu utama interaktif (inline keyboard): Scan Now, Auto Scan, Filters, Watchlist, Alerts, Status
2) Auto-scan per chat dengan interval 15/30/60/120 detik
3) Filter per chat: include/exclude keywords, age window (5/15/60 menit), dan placeholder min liquidity/marketcap (aman walau data tidak tersedia)
4) Watchlist per chat: add/remove/list mint address
5) Alerts per chat: on/off, mode Ringkas/Lengkap, throttle notifikasi
6) Dedup token global (MongoDB) agar token yang sama tidak dikirim berulang
7) Logging produksi: startup sanity, setiap fetch scan, polling cycle, dan fallback kirim pesan

Arsitektur singkat
1) src/index.js: boot + env sanity + start long polling via @grammyjs/runner
2) src/bot.js: wiring bot, commands loader, menu callback handlers, register feature modules
3) src/services/pumpScanner.js: fetch + parse feed pump.fun menjadi model token standar
4) src/services/polling.js: loop global untuk chat yang auto-scan aktif
5) src/services/repo.js: akses MongoDB collections (chat_settings, watchlists, dedup_tokens) dengan update safety
6) src/ui/messages.js dan src/ui/keyboards.js: konsistensi tampilan pesan (HTML) + inline keyboard

Setup cepat
1) Install dependencies
   npm run install:root
2) Buat .env (lihat .env.sample)
3) Jalankan dev
   npm run dev
4) Jalankan production
   npm run start

Environment variables
1) TELEGRAM_BOT_TOKEN (required)
2) MONGODB_URI (optional tapi sangat disarankan untuk dedup + settings). Jika kosong, bot tetap jalan tetapi:
   a) auto-scan dimatikan
   b) dedup hanya in-memory
3) PUMP_FUN_ENDPOINT (optional). Jika kosong, bot memakai default aman dan akan log bahwa default dipakai.
4) ADMIN_TELEGRAM_IDS (optional). Jika diisi, aksi tertentu di grup (mis. Auto Scan On/Off) hanya untuk admin.

Commands
1) /start
   Membuka menu utama dan menampilkan ringkasan.
2) /help
   Panduan lengkap penggunaan menu dan catatan anti-spam.
3) /reset
   Reset konfigurasi chat ini (filters, watchlist, alerts, autoscan) ke default.

Troubleshooting
1) Bot tidak jalan dan exit
   Pastikan TELEGRAM_BOT_TOKEN terisi.
2) Auto Scan tidak bisa diaktifkan
   Pastikan MONGODB_URI terisi. Bot sengaja menonaktifkan autoscan tanpa DB agar tidak “lupa” state saat restart.
3) Tidak ada token terdeteksi
   Cek PUMP_FUN_ENDPOINT dan format responsnya. Scanner dibuat defensif, tapi feed sumber bisa berubah.
4) Konflik polling 409
   Bot otomatis backoff dan retry.
