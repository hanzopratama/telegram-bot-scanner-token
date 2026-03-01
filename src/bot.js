import { Bot } from "grammy";
import { registerCommands } from "./commands/loader.js";
import { registerMenu } from "./features/menu.js";

export function createBot(token) {
  const bot = new Bot(token);

  // Commands must be registered before any catch-all handlers.
  // Commands are registered via loader in src/index.js (after bot.init()).
  // Menu handlers are separate and registered here.
  registerMenu(bot);

  // No AI catch-all in this project.
  return bot;
}

export async function wireBot(bot) {
  await registerCommands(bot);
}
