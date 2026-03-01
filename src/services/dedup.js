import { dedupTouch } from "./repo.js";

const mem = new Map();
const MEM_MAX = 5000;

function memTouch(mint) {
  const k = String(mint || "");
  if (!k) return { deduped: false };

  if (mem.has(k)) {
    mem.set(k, Date.now());
    return { deduped: true };
  }

  mem.set(k, Date.now());

  if (mem.size > MEM_MAX) {
    const entries = [...mem.entries()].sort((a, b) => a[1] - b[1]);
    for (let i = 0; i < Math.ceil(MEM_MAX * 0.1); i++) {
      const e = entries[i];
      if (e) mem.delete(e[0]);
    }
  }

  return { deduped: false };
}

export async function isDuplicateToken({ mongoUri, mint, seenAt }) {
  const m = memTouch(mint);
  if (m.deduped) return { deduped: true, via: "memory" };

  if (!mongoUri) return { deduped: false, via: "memory_only" };

  const res = await dedupTouch(mongoUri, mint, seenAt);
  if (!res?.ok) return { deduped: false, via: "db_error" };
  return { deduped: !!res.deduped, via: "db" };
}
