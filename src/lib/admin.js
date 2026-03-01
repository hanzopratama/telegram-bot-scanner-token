import { cfg } from "./config.js";

export function parseAdminIds() {
  const raw = String(cfg.ADMIN_TELEGRAM_IDS || "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => String(Number(s)))
    .filter((s) => s !== "NaN");
}

export function isAdminConfigured() {
  return parseAdminIds().length > 0;
}

export function isUserAllowedByEnv(userId) {
  const admins = parseAdminIds();
  if (admins.length === 0) return true;
  if (userId === undefined || userId === null) return false;
  return admins.includes(String(userId));
}

export function requireAdminForGroupAction(ctx) {
  const chatType = ctx.chat?.type || "private";
  const isGroup = chatType === "group" || chatType === "supergroup";

  if (!isGroup) return { ok: true, reason: "not_group" };

  const admins = parseAdminIds();
  if (admins.length === 0) return { ok: true, reason: "admin_not_configured" };

  const uid = ctx.from?.id;
  if (!uid) return { ok: false, reason: "no_user" };

  return isUserAllowedByEnv(uid)
    ? { ok: true, reason: "allowed" }
    : { ok: false, reason: "not_admin" };
}
