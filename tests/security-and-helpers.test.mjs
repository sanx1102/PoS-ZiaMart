import test from "node:test";
import assert from "node:assert/strict";

process.env.SESSION_SECRET = "test-session-secret-minimum-32-chars!!";

const {
  computePasswordVersion,
  signSessionToken,
  verifySessionToken,
} = await import("../src/lib/session-token.js");
const {
  checkRateLimit,
  recordRateLimitFailure,
  resetRateLimit,
} = await import("../src/lib/rate-limit.js");
const {
  normalizeIdempotencyKey,
  runWithIdempotency,
} = await import("../src/lib/idempotency.js");
const {
  buildBackupHeaderLines,
  escapeCsvCell,
  escapeSqlString,
  toCsvRow,
} = await import("../src/lib/export-helpers.js");
const { sanitizeIntegerInput } = await import("../src/lib/utils.js");
const { normalizePaperSize } = await import("../src/lib/receipt.js");

test("session-token signs, verifies, and invalidates when password hash changes", async () => {
  const pv1 = await computePasswordVersion("$2b$10$hashPertama");
  const pv2 = await computePasswordVersion("$2b$10$hashKedua");
  assert.notEqual(pv1, pv2);

  const token = await signSessionToken({ userId: 2, role: "KASIR", pv: pv1 });
  const payload = await verifySessionToken(token);
  assert.equal(payload.userId, 2);
  assert.equal(payload.role, "KASIR");
  assert.equal(payload.pv, pv1);
  assert.notEqual(payload.pv, pv2);

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(await verifySessionToken(tampered), null);
});

test("rate-limit blocks after maxAttempts and resets cleanly", () => {
  const key = "login:127.0.0.1:kasir1";
  resetRateLimit(key);

  for (let i = 0; i < 3; i += 1) {
    const check = checkRateLimit(key, { windowMs: 60_000, maxAttempts: 3 });
    assert.equal(check.allowed, true);
    recordRateLimitFailure(key, { windowMs: 60_000 });
  }

  const blocked = checkRateLimit(key, { windowMs: 60_000, maxAttempts: 3 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  resetRateLimit(key);
  assert.equal(checkRateLimit(key, { windowMs: 60_000, maxAttempts: 3 }).allowed, true);
});

test("idempotency deduplicates successful runs and allows retry after error", async () => {
  const validKey = normalizeIdempotencyKey("tx-req-12345678");
  assert.equal(validKey, "tx-req-12345678");
  assert.equal(normalizeIdempotencyKey("short"), null);
  assert.equal(normalizeIdempotencyKey("bad key with spaces"), null);

  let callCount = 0;
  const scope = `test:tx:${Date.now()}`;

  const first = await runWithIdempotency(scope, async () => {
    callCount += 1;
    return { no_faktur: "TRX-1" };
  });
  const second = await runWithIdempotency(scope, async () => {
    callCount += 1;
    return { no_faktur: "TRX-2" };
  });

  assert.equal(callCount, 1);
  assert.equal(first.replayed, false);
  assert.equal(second.replayed, true);
  assert.equal(second.value.no_faktur, "TRX-1");

  const errorScope = `test:err:${Date.now()}`;
  await assert.rejects(() =>
    runWithIdempotency(errorScope, async () => {
      throw new Error("Stok habis");
    })
  );
  const retryAfterErr = await runWithIdempotency(errorScope, async () => ({ ok: true }));
  assert.equal(retryAfterErr.replayed, false);
  assert.equal(retryAfterErr.value.ok, true);
});

test("export-helpers escape CSV formulas (including tab/CR) and enforce UTC timezone in SQL header", () => {
  assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell("\tcmd"), "'\tcmd");
  assert.equal(escapeCsvCell("\rcmd"), "\"'\rcmd\"");
  assert.equal(toCsvRow(["Roti, Kue", "10000"]), "\"Roti, Kue\",10000");

  assert.equal(escapeSqlString("Zia's Mart\nBar"), "'Zia\\'s Mart\\nBar'");

  const header = buildBackupHeaderLines(new Date("2026-12-28T12:00:00.000Z"));
  assert.ok(header.includes("SET TIME_ZONE = '+00:00';"));
});

test("utils and receipt helpers sanitize integer input and normalize paper size", () => {
  assert.equal(sanitizeIntegerInput("00500a"), "500");
  assert.equal(sanitizeIntegerInput("0"), "0");
  assert.equal(normalizePaperSize("80mm"), "80mm");
  assert.equal(normalizePaperSize("invalid"), "58mm");
});
