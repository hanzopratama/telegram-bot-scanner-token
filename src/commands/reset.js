import { cfg } from "../lib/config.js";
import { logError, logInfo, safeErr } from "../lib/log.js";
import { ensureChatSettings, upsertChatSettings, defaultChatSettings } from "../services/repo.js";

export default function register(bot) {
  bot.command("reset", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    if (!cfg.MONGODB_URI) {
      return ctx.reply("Reset butuh database (MONGODB_URI). Saat ini DB belum dikonfigurasi.");
    }

    try {
      await ensureChatSettings(cfg.MONGODB_URI, chatId);
      await upsertChatSettings(cfg.MONGODB_URI, chatId, defaultChatSettings(chatId));
      await ctx.reply("Konfigurasi chat sudah di-reset ke default.");
      logInfo("reset ok", { chatId: String(chatId) });
    } catch (e) {
      logError("reset failed", { chatId: String(chatId), err: safeErr(e) });
      await ctx.reply("Gagal reset konfigurasi. Coba lagi sebentar.");
    }
  });
}
