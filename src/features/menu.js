import { cfg } from "../lib/config.js";
import { logError, logInfo, safeErr, logWarn } from "../lib/log.js";
import {
  ensureChatSettings,
  upsertChatSettings,
  watchlistAdd,
  watchlistRemove,
  watchlistList,
} from "../services/repo.js";
import { scanPumpFun } from "../services/pumpScanner.js";
import { applyChatFilters } from "../services/filterEngine.js";
import { isDuplicateToken } from "../services/dedup.js";
import {
  mainMenuKb,
  autoScanKb,
  filtersKb,
  ageWindowKb,
  alertsKb,
  watchlistKb,
  backToMenuKb,
} from "../ui/keyboards.js";
import {
  welcomeHtml,
  statusHtml,
  tokensSummaryHtml,
  plainFallbackText,
} from "../ui/messages.js";
import { requireAdminForGroupAction } from "../lib/admin.js";

const awaitingText = new Map();

function key(chatId, userId) {
  return `${String(chatId)}:${String(userId)}`;
}

function parseCommaKeywords(s) {
  return String(s || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 50);
}

function looksLikeMint(s) {
  const t = String(s || "").trim();
  if (!t) return false;
  if (t.length < 20 || t.length > 60) return false;
  return true;
}

async function editOrSend(ctx, html, kb) {
  try {
    if (ctx.callbackQuery?.message) {
      await ctx.editMessageText(html, {
        parse_mode: "HTML",
        reply_markup: kb,
        disable_web_page_preview: true,
      });
    } else {
      await ctx.reply(html, {
        parse_mode: "HTML",
        reply_markup: kb,
        disable_web_page_preview: true,
      });
    }
  } catch (e) {
    logWarn("edit/send failed, using fallback", { err: safeErr(e) });
    const fb = plainFallbackText(html);
    if (ctx.callbackQuery?.message) {
      await ctx.editMessageText(fb, { reply_markup: kb, disable_web_page_preview: true });
    } else {
      await ctx.reply(fb, { reply_markup: kb, disable_web_page_preview: true });
    }
  }
}

export function registerMenu(bot) {
  bot.on("callback_query:data", async (ctx) => {
    const data = String(ctx.callbackQuery?.data || "");
    if (!data) return;

    try {
      await ctx.answerCallbackQuery();
    } catch {}

    const chatId = ctx.chat?.id;
    const userId = ctx.from?.id;
    if (!chatId || !userId) return;

    if (cfg.MONGODB_URI) {
      await ensureChatSettings(cfg.MONGODB_URI, chatId);
    }

    const settings = cfg.MONGODB_URI ? await ensureChatSettings(cfg.MONGODB_URI, chatId) : null;

    if (data === "menu:home") {
      return editOrSend(ctx, welcomeHtml(), mainMenuKb());
    }

    if (data === "menu:scan") {
      const scan = await scanPumpFun({ maxResults: cfg.SCAN_MAX_RESULTS });
      if (!scan.ok) {
        return editOrSend(
          ctx,
          `<b>Scan Now</b>\n\nGagal mengambil data dari feed. Coba lagi sebentar.`,
          mainMenuKb(),
        );
      }

      const out = [];
      const eff = settings || {
        filters: { includeKeywords: [], excludeKeywords: [], ageMinutes: 15 },
        alerts: { mode: "compact" },
      };

      for (const t of scan.items) {
        const decision = applyChatFilters(t, eff);
        if (!decision.ok) continue;
        out.push(t);
        if (out.length >= Number(cfg.SCAN_MAX_RESULTS || 5)) break;
      }

      const html = tokensSummaryHtml(out, scan.total, eff?.alerts?.mode === "full" ? "full" : "compact");
      return editOrSend(ctx, html, mainMenuKb());
    }

    if (data === "menu:auto") {
      if (!cfg.MONGODB_URI) {
        return editOrSend(
          ctx,
          `<b>Auto Scan</b>\n\nAuto-scan butuh database (MONGODB_URI). Saat ini DB belum dikonfigurasi.`,
          mainMenuKb(),
        );
      }
      return editOrSend(ctx, `<b>Auto Scan</b>\n\nAtur ON/OFF dan interval.`, autoScanKb(settings));
    }

    if (data === "auto:on" || data === "auto:off") {
      if (!cfg.MONGODB_URI) return;

      const guard = requireAdminForGroupAction(ctx);
      if (!guard.ok) {
        return editOrSend(
          ctx,
          `<b>Auto Scan</b>\n\nAksi ini dibatasi untuk admin (ADMIN_TELEGRAM_IDS).`,
          mainMenuKb(),
        );
      }

      const enable = data === "auto:on";
      const updated = await upsertChatSettings(cfg.MONGODB_URI, chatId, { autoScanEnabled: enable });
      return editOrSend(ctx, `<b>Auto Scan</b>\n\nStatus: ${enable ? "ON" : "OFF"}`, autoScanKb(updated));
    }

    if (data.startsWith("auto:int:")) {
      if (!cfg.MONGODB_URI) return;

      const guard = requireAdminForGroupAction(ctx);
      if (!guard.ok) {
        return editOrSend(
          ctx,
          `<b>Auto Scan</b>\n\nAksi ini dibatasi untuk admin (ADMIN_TELEGRAM_IDS).`,
          mainMenuKb(),
        );
      }

      const secs = Number(data.split(":").pop());
      const allowed = [15, 30, 60, 120];
      const v = allowed.includes(secs) ? secs : 60;
      const updated = await upsertChatSettings(cfg.MONGODB_URI, chatId, { intervalSeconds: v });
      return editOrSend(ctx, `<b>Auto Scan</b>\n\nInterval diset ke ${v} detik.`, autoScanKb(updated));
    }

    if (data === "menu:filters") {
      return editOrSend(ctx, `<b>Filters</b>\n\nPilih opsi di bawah.`, filtersKb());
    }

    if (data === "filters:include") {
      awaitingText.set(key(chatId, userId), { kind: "include" });
      return editOrSend(
        ctx,
        `<b>Include keywords</b>\n\nKirim kata kunci dipisah koma. Contoh: cat, dog, pepe`,
        backToMenuKb(),
      );
    }

    if (data === "filters:exclude") {
      awaitingText.set(key(chatId, userId), { kind: "exclude" });
      return editOrSend(
        ctx,
        `<b>Exclude keywords</b>\n\nKirim kata kunci dipisah koma. Contoh: rug, scam`,
        backToMenuKb(),
      );
    }

    if (data === "filters:age") {
      const cur = settings?.filters?.ageMinutes ?? 15;
      return editOrSend(ctx, `<b>Age window</b>\n\nPilih rentang waktu token terbaru.`, ageWindowKb(cur));
    }

    if (data.startsWith("filters:age:")) {
      if (!cfg.MONGODB_URI) {
        return editOrSend(ctx, `<b>Filters</b>\n\nButuh database (MONGODB_URI).`, mainMenuKb());
      }
      const mins = Number(data.split(":").pop());
      const allowed = [5, 15, 60];
      const v = allowed.includes(mins) ? mins : 15;
      const updated = await upsertChatSettings(cfg.MONGODB_URI, chatId, {
        filters: { ...settings.filters, ageMinutes: v },
      });
      return editOrSend(ctx, `<b>Age window</b>\n\nDiset ke ${v} menit.`, ageWindowKb(updated?.filters?.ageMinutes));
    }

    if (data === "filters:minliq" || data === "filters:minmc") {
      return editOrSend(
        ctx,
        `<b>Filters</b>\n\nOpsi ini hanya aktif jika feed mengirim data angka liquidity/marketcap. Saat ini bot akan aman dan tidak crash.`,
        filtersKb(),
      );
    }

    if (data === "menu:watch") {
      return editOrSend(ctx, `<b>Watchlist</b>\n\nTambah/hapus/list mint address.`, watchlistKb());
    }

    if (data === "watch:add") {
      awaitingText.set(key(chatId, userId), { kind: "watch_add" });
      return editOrSend(
        ctx,
        `<b>Watchlist Add</b>\n\nKirim mint address yang mau ditambahkan.`,
        backToMenuKb(),
      );
    }

    if (data === "watch:remove") {
      awaitingText.set(key(chatId, userId), { kind: "watch_remove" });
      return editOrSend(
        ctx,
        `<b>Watchlist Remove</b>\n\nKirim mint address yang mau dihapus.`,
        backToMenuKb(),
      );
    }

    if (data === "watch:list") {
      if (!cfg.MONGODB_URI) {
        return editOrSend(ctx, `<b>Watchlist</b>\n\nButuh database (MONGODB_URI).`, mainMenuKb());
      }
      const items = await watchlistList(cfg.MONGODB_URI, chatId, 100);
      const body = items.length
        ? items.map((m, i) => `${i + 1}) <code>${m}</code>`).join("\n")
        : "(kosong)";
      return editOrSend(ctx, `<b>Watchlist</b>\n\n${body}`, watchlistKb());
    }

    if (data === "menu:alerts") {
      if (!cfg.MONGODB_URI) {
        return editOrSend(
          ctx,
          `<b>Alerts</b>\n\nPengaturan alerts butuh database (MONGODB_URI).`,
          mainMenuKb(),
        );
      }
      return editOrSend(ctx, `<b>Alerts</b>\n\nAtur on/off, mode, dan throttle.`, alertsKb(settings));
    }

    if (data === "alerts:on" || data === "alerts:off") {
      if (!cfg.MONGODB_URI) return;
      const enabled = data === "alerts:on";
      const updated = await upsertChatSettings(cfg.MONGODB_URI, chatId, {
        alerts: { ...settings.alerts, enabled },
      });
      return editOrSend(ctx, `<b>Alerts</b>\n\nStatus: ${enabled ? "ON" : "OFF"}`, alertsKb(updated));
    }

    if (data.startsWith("alerts:mode:")) {
      if (!cfg.MONGODB_URI) return;
      const mode = data.split(":").pop();
      const v = mode === "full" ? "full" : "compact";
      const updated = await upsertChatSettings(cfg.MONGODB_URI, chatId, {
        alerts: { ...settings.alerts, mode: v },
      });
      return editOrSend(ctx, `<b>Alerts</b>\n\nMode diset ke ${v}.`, alertsKb(updated));
    }

    if (data.startsWith("alerts:th:")) {
      if (!cfg.MONGODB_URI) return;
      const secs = Number(data.split(":").pop());
      const allowed = [10, 15, 30];
      const v = allowed.includes(secs) ? secs : 15;
      const updated = await upsertChatSettings(cfg.MONGODB_URI, chatId, {
        alerts: { ...settings.alerts, throttleSeconds: v },
      });
      return editOrSend(ctx, `<b>Alerts</b>\n\nThrottle diset ke ${v} detik.`, alertsKb(updated));
    }

    if (data === "menu:status") {
      if (!cfg.MONGODB_URI) {
        return editOrSend(
          ctx,
          `<b>Status</b>\n\nDB belum dikonfigurasi (MONGODB_URI kosong).`,
          mainMenuKb(),
        );
      }
      const list = await watchlistList(cfg.MONGODB_URI, chatId, 1000);
      return editOrSend(ctx, statusHtml(settings, list.length), mainMenuKb());
    }

    return;
  });

  bot.on("message:text", async (ctx, next) => {
    const raw = String(ctx.message?.text || "");
    if (raw.startsWith("/")) return next();

    const chatId = ctx.chat?.id;
    const userId = ctx.from?.id;
    if (!chatId || !userId) return next();

    const k = key(chatId, userId);
    const pending = awaitingText.get(k);
    if (!pending) return next();

    awaitingText.delete(k);

    if (!cfg.MONGODB_URI) {
      return ctx.reply("Fitur ini butuh database (MONGODB_URI). Saat ini DB belum dikonfigurasi.");
    }

    const settings = await ensureChatSettings(cfg.MONGODB_URI, chatId);

    try {
      if (pending.kind === "include") {
        const words = parseCommaKeywords(raw);
        await upsertChatSettings(cfg.MONGODB_URI, chatId, {
          filters: { ...settings.filters, includeKeywords: words },
        });
        return ctx.reply("Include keywords sudah disimpan.", { reply_markup: mainMenuKb() });
      }

      if (pending.kind === "exclude") {
        const words = parseCommaKeywords(raw);
        await upsertChatSettings(cfg.MONGODB_URI, chatId, {
          filters: { ...settings.filters, excludeKeywords: words },
        });
        return ctx.reply("Exclude keywords sudah disimpan.", { reply_markup: mainMenuKb() });
      }

      if (pending.kind === "watch_add") {
        const mint = raw.trim();
        if (!looksLikeMint(mint)) {
          return ctx.reply("Mint address terlihat tidak valid. Coba kirim lagi.", { reply_markup: mainMenuKb() });
        }
        const r = await watchlistAdd(cfg.MONGODB_URI, chatId, mint);
        return ctx.reply(r.ok ? "Ditambahkan ke watchlist." : "Gagal menambah watchlist.", {
          reply_markup: mainMenuKb(),
        });
      }

      if (pending.kind === "watch_remove") {
        const mint = raw.trim();
        if (!looksLikeMint(mint)) {
          return ctx.reply("Mint address terlihat tidak valid. Coba kirim lagi.", { reply_markup: mainMenuKb() });
        }
        const r = await watchlistRemove(cfg.MONGODB_URI, chatId, mint);
        return ctx.reply(r.ok ? "Dihapus dari watchlist." : "Gagal hapus watchlist.", {
          reply_markup: mainMenuKb(),
        });
      }

      return ctx.reply("Input tidak dikenali.");
    } catch (e) {
      logError("menu awaitingText handler failed", { err: safeErr(e) });
      return ctx.reply("Gagal memproses input. Coba lagi.");
    }
  });
}
