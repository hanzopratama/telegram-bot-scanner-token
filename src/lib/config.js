export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,

  MONGODB_URI: process.env.MONGODB_URI || "",

  PUMP_FUN_ENDPOINT:
    process.env.PUMP_FUN_ENDPOINT || "https://example.invalid/pumpfun-feed",

  ADMIN_TELEGRAM_IDS: process.env.ADMIN_TELEGRAM_IDS || "",

  SCAN_MAX_RESULTS: Number(process.env.SCAN_MAX_RESULTS || 5),
  DEFAULT_ALERT_THROTTLE_SECONDS: Number(
    process.env.DEFAULT_ALERT_THROTTLE_SECONDS || 15,
  ),
  POLL_LOOP_TICK_SECONDS: Number(process.env.POLL_LOOP_TICK_SECONDS || 5),
  PUMP_FETCH_TIMEOUT_MS: Number(process.env.PUMP_FETCH_TIMEOUT_MS || 15_000),
};
