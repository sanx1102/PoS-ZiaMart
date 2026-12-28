const completedStore = new Map();
const inFlightStore = new Map();

function pruneCompleted(now, maxEntries = 300) {
  for (const [key, entry] of completedStore.entries()) {
    if (entry.expiresAt <= now) {
      completedStore.delete(key);
    }
  }
  while (completedStore.size > maxEntries) {
    const oldestKey = completedStore.keys().next().value;
    if (oldestKey === undefined) break;
    completedStore.delete(oldestKey);
  }
}

export function normalizeIdempotencyKey(rawKey) {
  if (rawKey === undefined || rawKey === null) return null;
  const trimmed = String(rawKey).trim();
  if (!trimmed) return null;
  if (!/^[a-zA-Z0-9_.:-]{8,128}$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Mencegah eksekusi ganda transaksi akibat double-submit atau retry jaringan.
 * Error tidak di-cache agar kasir dapat memperbaiki input dan mencoba ulang.
 */
export async function runWithIdempotency(
  scopeKey,
  fn,
  { ttlMs = 5 * 60 * 1000 } = {}
) {
  if (!scopeKey) {
    const value = await fn();
    return { replayed: false, value };
  }

  const now = Date.now();
  pruneCompleted(now);

  const cached = completedStore.get(scopeKey);
  if (cached && cached.expiresAt > now) {
    return { replayed: true, value: cached.value };
  }

  if (inFlightStore.has(scopeKey)) {
    const value = await inFlightStore.get(scopeKey);
    return { replayed: true, value };
  }

  const execution = (async () => {
    const value = await fn();
    completedStore.set(scopeKey, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
    return value;
  })();

  inFlightStore.set(scopeKey, execution);
  try {
    const value = await execution;
    return { replayed: false, value };
  } finally {
    inFlightStore.delete(scopeKey);
  }
}
