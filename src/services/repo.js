import { getDb } from "../lib/db.js";
import { logError, safeErr } from "../lib/log.js";

const COL_SETTINGS = "chat_settings";
const COL_WATCHLISTS = "watchlists";
const COL_DEDUP = "dedup_tokens";

export function defaultChatSettings(chatId) {
  return {
    chatId: String(chatId),
    autoScanEnabled: false,
    intervalSeconds: 60,
    filters: {
      includeKeywords: [],
      excludeKeywords: [],
      ageMinutes: 15,
      minLiquidity: null,
      minMarketcap: null,
    },
    alerts: {
      enabled: true,
      mode: "compact",
      throttleSeconds: 15,
    },
    lastScanAt: null,
  };
}

export async function upsertChatSettings(mongoUri, chatId, patch) {
  const db = await getDb(mongoUri);
  if (!db) return null;

  const mutable = { ...patch };
  delete mutable._id;
  delete mutable.createdAt;

  try {
    await db.collection(COL_SETTINGS).updateOne(
      { chatId: String(chatId) },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: { ...mutable, updatedAt: new Date() },
      },
      { upsert: true },
    );

    return await getChatSettings(db, chatId);
  } catch (e) {
    logError("db op failed", {
      col: COL_SETTINGS,
      op: "updateOne(upsert)",
      err: safeErr(e),
    });
    return null;
  }
}

export async function getChatSettings(dbOrUri, chatId) {
  const db = typeof dbOrUri === "string" ? await getDb(dbOrUri) : dbOrUri;
  if (!db) return null;

  try {
    return await db.collection(COL_SETTINGS).findOne({ chatId: String(chatId) });
  } catch (e) {
    logError("db op failed", {
      col: COL_SETTINGS,
      op: "findOne",
      err: safeErr(e),
    });
    return null;
  }
}

export async function ensureChatSettings(mongoUri, chatId) {
  const existing = await getChatSettings(mongoUri, chatId);
  if (existing) return existing;

  return await upsertChatSettings(mongoUri, chatId, defaultChatSettings(chatId));
}

export async function listAutoScanChats(mongoUri, now = new Date()) {
  const db = await getDb(mongoUri);
  if (!db) return [];

  try {
    const rows = await db
      .collection(COL_SETTINGS)
      .find({ autoScanEnabled: true })
      .limit(5000)
      .toArray();

    return rows;
  } catch (e) {
    logError("db op failed", {
      col: COL_SETTINGS,
      op: "find(autoScanEnabled)",
      err: safeErr(e),
    });
    return [];
  }
}

export async function setLastScanAt(mongoUri, chatId, dt) {
  return await upsertChatSettings(mongoUri, chatId, { lastScanAt: dt });
}

export async function watchlistAdd(mongoUri, chatId, mint) {
  const db = await getDb(mongoUri);
  if (!db) return { ok: false, reason: "no_db" };

  try {
    await db.collection(COL_WATCHLISTS).updateOne(
      { chatId: String(chatId), mint: String(mint) },
      {
        $setOnInsert: { },
        $set: { updatedAt: new Date() },
      },
      { upsert: true },
    );
    return { ok: true };
  } catch (e) {
    logError("db op failed", {
      col: COL_WATCHLISTS,
      op: "updateOne(upsert)",
      err: safeErr(e),
    });
    return { ok: false, reason: "db_error" };
  }
}

export async function watchlistRemove(mongoUri, chatId, mint) {
  const db = await getDb(mongoUri);
  if (!db) return { ok: false, reason: "no_db" };

  try {
    await db
      .collection(COL_WATCHLISTS)
      .deleteOne({ chatId: String(chatId), mint: String(mint) });
    return { ok: true };
  } catch (e) {
    logError("db op failed", {
      col: COL_WATCHLISTS,
      op: "deleteOne",
      err: safeErr(e),
    });
    return { ok: false, reason: "db_error" };
  }
}

export async function watchlistList(mongoUri, chatId, limit = 200) {
  const db = await getDb(mongoUri);
  if (!db) return [];

  try {
    const rows = await db
      .collection(COL_WATCHLISTS)
      .find({ chatId: String(chatId) })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .toArray();

    return rows.map((r) => r.mint).filter(Boolean);
  } catch (e) {
    logError("db op failed", {
      col: COL_WATCHLISTS,
      op: "find",
      err: safeErr(e),
    });
    return [];
  }
}

export async function dedupTouch(mongoUri, mint, seenAt = new Date()) {
  const db = await getDb(mongoUri);
  if (!db) return { ok: false, deduped: false, reason: "no_db" };

  try {
    const res = await db.collection(COL_DEDUP).updateOne(
      { mint: String(mint) },
      {
        $setOnInsert: { firstSeenAt: seenAt },
        $set: { lastSeenAt: seenAt, updatedAt: new Date() },
      },
      { upsert: true },
    );

    const isFirst = !!res.upsertedId;
    return { ok: true, deduped: !isFirst };
  } catch (e) {
    logError("db op failed", {
      col: COL_DEDUP,
      op: "updateOne(upsert)",
      err: safeErr(e),
    });
    return { ok: false, deduped: false, reason: "db_error" };
  }
}
