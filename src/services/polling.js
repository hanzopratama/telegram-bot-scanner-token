import { cfg } from "../lib/config.js";
import { logError, logInfo, safeErr } from "../lib/log.js";
import { listAutoScanChats, setLastScanAt, ensureChatSettings, watchlistList } from "./repo.js";
import { scanPumpFun } from "./pumpScanner.js";
import { applyChatFilters } from "./filterEngine.js";
import { isDuplicateToken } from "./dedup.js";
import { tokensSummaryHtml, plainFallbackText } from "../ui/messages.js";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const lastNotifyAt = new Map();

function shouldThrottle(chatId, throttleSeconds) {
  const t = Number(throttleSeconds || 0);
  if (!Number.isFinite(t) || t <= 0) return false;
  const last = lastNotifyAt.get(String(chatId)) || 0;
  const now = Date.now();
  if (now - last < t * 1000) return true;
  lastNotifyAt.set(String(chatId), now);
  return false;
}

async function sendHtmlWithFallback(bot, chatId, html, fallbackPlain) {
  try {
    await bot.api.sendMessage(chatId, html, {
      parse_mode: "HTML",
      disable_web_page_preview: true,
    });
    logInfo("sendMessage ok", { chatId: String(chatId) });
    return { ok: true };
  } catch (e) {
    logError("sendMessage failed", { chatId: String(chatId), err: safeErr(e) });
    try {
      await bot.api.sendMessage(chatId, fallbackPlain, {
        disable_web_page_preview: true,
      });
      logWarn("sendMessage fallback used", { chatId: String(chatId) });
      return { ok: true, fallback: true };
    } catch (e2) {
      logError("sendMessage fallback failed", { chatId: String(chatId), err: safeErr(e2) });
      return { ok: false };
    }
  }
}

function dueForScan(settings) {
  const interval = Number(settings?.intervalSeconds || 60);
  const last = settings?.lastScanAt ? new Date(settings.lastScanAt).getTime() : 0;
  const now = Date.now();
  return now - last >= interval * 1000;
}

let pollingStarted = false;

export function startPollingLoop(bot) {
  if (pollingStarted) return;
  pollingStarted = true;

  logInfo("polling loop start", { tickSeconds: cfg.POLL_LOOP_TICK_SECONDS });

  let cycles = 0;

  (async () => {
    while (true) {
      cycles++;
      const tickMs = Math.max(2, Number(cfg.POLL_LOOP_TICK_SECONDS || 5)) * 1000;

      try {
        if (!cfg.MONGODB_URI) {
          if (cycles % 12 === 0) {
            logInfo("polling skipped (no db)", { mongo: false });
          }
          await sleep(tickMs);
          continue;
        }

        const chats = await listAutoScanChats(cfg.MONGODB_URI);
        logInfo("polling cycle", { chats: chats.length });

        if (chats.length === 0) {
          await sleep(tickMs);
          continue;
        }

        const scan = await scanPumpFun({ maxResults: cfg.SCAN_MAX_RESULTS });
        if (!scan.ok) {
          await sleep(tickMs);
          continue;
        }

        for (const st of chats) {
          const chatId = st.chatId;
          const settings = await ensureChatSettings(cfg.MONGODB_URI, chatId);
          if (!settings?.autoScanEnabled) continue;
          if (!dueForScan(settings)) continue;

          const throttleSeconds = settings?.alerts?.throttleSeconds ?? cfg.DEFAULT_ALERT_THROTTLE_SECONDS;
          if (shouldThrottle(chatId, throttleSeconds)) continue;

          const mode = String(settings?.alerts?.mode || "compact");
          const alertsEnabled = settings?.alerts?.enabled !== false;
          if (!alertsEnabled) continue;

          const out = [];
          for (const t of scan.items) {
            const ded = await isDuplicateToken({
              mongoUri: cfg.MONGODB_URI,
              mint: t.mint,
              seenAt: t.discoveredAt || new Date(),
            });
            if (ded.deduped) continue;

            const decision = applyChatFilters(t, settings);
            if (!decision.ok) continue;

            out.push(t);
            if (out.length >= Number(cfg.SCAN_MAX_RESULTS || 5)) break;
          }

          if (out.length > 0) {
            const html = tokensSummaryHtml(out, scan.total, mode === "full" ? "full" : "compact");
            await sendHtmlWithFallback(
              bot,
              chatId,
              html,
              plainFallbackText(html),
            );
          }

          await setLastScanAt(cfg.MONGODB_URI, chatId, new Date());
        }

        if (cycles % 12 === 0) {
          const m = process.memoryUsage();
          logInfo("mem", {
            rssMB: Math.round(m.rss / 1e6),
            heapUsedMB: Math.round(m.heapUsed / 1e6),
          });
        }
      } catch (e) {
        logError("polling cycle failed", { err: safeErr(e) });
      }

      await sleep(tickMs);
    }
  })();
}
