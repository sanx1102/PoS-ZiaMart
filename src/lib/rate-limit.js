const rateLimitStore = new Map();

function pruneExpired(now, windowMs, maxEntries) {
  for (const [key, entry] of rateLimitStore.entries()) {
    entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs);
    if (entry.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }
  while (rateLimitStore.size > maxEntries) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey === undefined) break;
    rateLimitStore.delete(oldestKey);
  }
}

export function getClientIp(request) {
  const forwarded = request?.headers?.get?.("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request?.headers?.get?.("x-real-ip")?.trim();
  return realIp || "local";
}

/**
 * Memeriksa apakah kunci masih berada dalam batas percobaan pada jendela waktu aktif.
 */
export function checkRateLimit(key, { windowMs = 5 * 60 * 1000, maxAttempts = 10 } = {}) {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry) {
    return { allowed: true, remaining: maxAttempts, retryAfterSeconds: 0 };
  }

  entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs);
  if (entry.timestamps.length === 0) {
    rateLimitStore.delete(key);
    return { allowed: true, remaining: maxAttempts, retryAfterSeconds: 0 };
  }

  if (entry.timestamps.length >= maxAttempts) {
    const oldest = entry.timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - entry.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function recordRateLimitFailure(
  key,
  { windowMs = 5 * 60 * 1000, maxEntries = 500 } = {}
) {
  const now = Date.now();
  pruneExpired(now, windowMs, maxEntries);
  const existing = rateLimitStore.get(key) || { timestamps: [] };
  existing.timestamps.push(now);
  rateLimitStore.set(key, existing);
}

export function resetRateLimit(key) {
  rateLimitStore.delete(key);
}
