import "dotenv/config";

import { run } from "@grammyjs/runner";
import { cfg } from "./lib/config.js";
import { logError, logInfo, safeErr } from "./lib/log.js";

process.on("unhandledRejection", (r) => {
  logError("unhandledRejection", { err: safeErr(r) });
  process.exit(1);
});
process.on("uncaughtException", (e) => {
  logError("uncaughtException", { err: safeErr(e) });
  process.exit(1);
});

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function boot() {
  logInfo("boot start", {
    platform: "telegram",
    telegramTokenSet: !!cfg.TELEGRAM_BOT_TOKEN,
    mongoSet: !!cfg.MONGODB_URI,
    pumpEndpointSet: !!process.env.PUMP_FUN_ENDPOINT,
  });

  if (!cfg.TELEGRAM_BOT_TOKEN) {
    console.error(
      "TELEGRAM_BOT_TOKEN is required. Add it to your environment and redeploy.",
    );
    process.exit(1);
  }

  const { createBot, wireBot } = await import("./bot.js");
  const { startPollingLoop } = await import("./services/polling.js");

  const bot = createBot(cfg.TELEGRAM_BOT_TOKEN);

  try {
    await bot.init();
  } catch (e) {
    logError("bot.init failed", { err: safeErr(e) });
  }

  await wireBot(bot);

  try {
    await bot.api.setMyCommands([
      { command: "start", description: "Welcome & menu" },
      { command: "help", description: "Panduan penggunaan" },
      { command: "reset", description: "Reset konfigurasi chat" },
    ]);
  } catch (e) {
    logError("setMyCommands failed", { err: safeErr(e) });
  }

  bot.catch((err) => {
    logError("bot error", {
      err: safeErr(err?.error || err),
      updateId: err?.ctx?.update?.update_id,
    });
  });

  // Start auto-scan polling loop (safe even if DB missing: it will skip)
  startPollingLoop(bot);

  // Long polling with conflict tolerance
  let backoffMs = 2000;
  while (true) {
    try {
      logInfo("polling start", {});
      await bot.api.deleteWebhook({ drop_pending_updates: true });

      const runner = run(bot, { concurrency: 1 });
      await runner.task();

      logInfo("runner stopped", {});
      backoffMs = 2000;
    } catch (e) {
      const msg = safeErr(e);
      const is409 = String(msg || "").includes("409") || String(msg || "").includes("Conflict");

      logError("polling failed", { err: msg, is409 });

      await sleep(backoffMs);
      backoffMs = Math.min(20000, Math.floor(backoffMs * 1.7));
      continue;
    }
  }
}

boot().catch((e) => {
  logError("boot failed", { err: safeErr(e) });
  process.exit(1);
});
