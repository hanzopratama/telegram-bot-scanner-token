import { ensureChatSettings } from "../services/repo.js";
import { mainMenuKb } from "../ui/keyboards.js";
import { welcomeHtml, plainFallbackText } from "../ui/messages.js";
import { cfg } from "../lib/config.js";
import { logError, logInfo, safeErr } from "../lib/log.js";

export default function register(bot) {
  bot.command("start", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    if (cfg.MONGODB_URI) {
      await ensureChatSettings(cfg.MONGODB_URI, chatId);
    }

    const html = welcomeHtml();
    try {
      await ctx.reply(html, {
        parse_mode: "HTML",
        reply_markup: mainMenuKb(),
        disable_web_page_preview: true,
      });
      logInfo("start ok", { chatId: String(chatId) });
    } catch (e) {
      logError("start failed", { chatId: String(chatId), err: safeErr(e) });
      await ctx.reply(plainFallbackText(html), {
        reply_markup: mainMenuKb(),
        disable_web_page_preview: true,
      });
    }
  });
}
