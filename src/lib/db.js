import { MongoClient } from "mongodb";
import { logError, logInfo, safeErr } from "./log.js";

let _client = null;
let _db = null;
let _ensured = false;

export async function getDb(mongoUri) {
  if (!mongoUri) return null;
  if (_db) return _db;

  try {
    _client = new MongoClient(mongoUri, {
      maxPoolSize: 5,
      ignoreUndefined: true,
    });
    await _client.connect();
    _db = _client.db();

    logInfo("db connected", { mongo: true });

    if (!_ensured) {
      _ensured = true;
      await ensureIndexes(_db);
    }

    return _db;
  } catch (e) {
    logError("db connect failed", { err: safeErr(e) });
    _db = null;
    return null;
  }
}

async function ensureIndexes(db) {
  try {
    await db
      .collection("chat_settings")
      .createIndex({ chatId: 1 }, { unique: true });

    await db
      .collection("watchlists")
      .createIndex({ chatId: 1, mint: 1 }, { unique: true });

    await db.collection("watchlists").createIndex({ chatId: 1 });

    await db
      .collection("dedup_tokens")
      .createIndex({ mint: 1 }, { unique: true });

    await db
      .collection("dedup_tokens")
      .createIndex({ lastSeenAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 });

    await db
      .collection("chat_settings")
      .createIndex({ autoScanEnabled: 1 });
  } catch (e) {
    logError("db ensureIndexes failed", { err: safeErr(e) });
  }
}
