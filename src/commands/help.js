import { helpHtml, plainFallbackText } from "../ui/messages.js";
import { mainMenuKb } from "../ui/keyboards.js";
import { logError, logInfo, safeErr } from "../lib/log.js";

export default function register(bot) {
  bot.command("help", async (ctx) => {
    const chatId = ctx.chat?.id;
    const html = helpHtml();
    try {
      await ctx.reply(html, {
        parse_mode: "HTML",
        reply_markup: mainMenuKb(),
        disable_web_page_preview: true,
      });
      logInfo("help ok", { chatId: chatId ? String(chatId) : "" });
    } catch (e) {
      logError("help failed", { err: safeErr(e) });
      await ctx.reply(plainFallbackText(html), {
        reply_markup: mainMenuKb(),
        disable_web_page_preview: true,
      });
    }
  });
}
