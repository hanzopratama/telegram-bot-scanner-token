import { InlineKeyboard } from "grammy";

export function mainMenuKb() {
  return new InlineKeyboard()
    .text("Scan Now", "menu:scan")
    .text("Auto Scan", "menu:auto")
    .row()
    .text("Filters", "menu:filters")
    .text("Watchlist", "menu:watch")
    .row()
    .text("Alerts", "menu:alerts")
    .text("Status", "menu:status");
}

export function backToMenuKb() {
  return new InlineKeyboard().text("Back", "menu:home");
}

export function autoScanKb(settings) {
  const enabled = !!settings?.autoScanEnabled;
  const interval = Number(settings?.intervalSeconds || 60);

  const kb = new InlineKeyboard();
  kb.text(enabled ? "Auto: ON" : "Auto: OFF", enabled ? "auto:off" : "auto:on");
  kb.row();

  const opts = [15, 30, 60, 120];
  for (const s of opts) {
    const label = interval === s ? `Interval: ${s}s ✓` : `Interval: ${s}s`;
    kb.text(label, `auto:int:${s}`);
    kb.row();
  }

  kb.text("Back", "menu:home");
  return kb;
}

export function filtersKb() {
  const kb = new InlineKeyboard();
  kb.text("Include keywords", "filters:include").row();
  kb.text("Exclude keywords", "filters:exclude").row();
  kb.text("Age window", "filters:age").row();
  kb.text("Min liquidity", "filters:minliq").row();
  kb.text("Min marketcap", "filters:minmc").row();
  kb.text("Back", "menu:home");
  return kb;
}

export function ageWindowKb(current) {
  const kb = new InlineKeyboard();
  const opts = [5, 15, 60];
  for (const m of opts) {
    const label = Number(current) === m ? `${m} menit ✓` : `${m} menit`;
    kb.text(label, `filters:age:${m}`).row();
  }
  kb.text("Back", "menu:filters");
  return kb;
}

export function alertsKb(settings) {
  const enabled = settings?.alerts?.enabled !== false;
  const mode = String(settings?.alerts?.mode || "compact");
  const throttle = Number(settings?.alerts?.throttleSeconds || 15);

  const kb = new InlineKeyboard();
  kb.text(enabled ? "Alerts: ON" : "Alerts: OFF", enabled ? "alerts:off" : "alerts:on");
  kb.row();

  kb.text(mode === "compact" ? "Mode: Ringkas ✓" : "Mode: Ringkas", "alerts:mode:compact");
  kb.text(mode === "full" ? "Mode: Lengkap ✓" : "Mode: Lengkap", "alerts:mode:full");
  kb.row();

  const opts = [10, 15, 30];
  for (const s of opts) {
    const label = throttle === s ? `Throttle: ${s}s ✓` : `Throttle: ${s}s`;
    kb.text(label, `alerts:th:${s}`).row();
  }

  kb.text("Back", "menu:home");
  return kb;
}

export function watchlistKb() {
  const kb = new InlineKeyboard();
  kb.text("Add", "watch:add").text("Remove", "watch:remove").row();
  kb.text("List", "watch:list").row();
  kb.text("Back", "menu:home");
  return kb;
}
