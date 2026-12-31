import { createHash, timingSafeEqual } from "node:crypto";

/** Constant-time string comparison (hashing first makes the lengths equal). */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(input: string): boolean {
  const expected = process.env.APP_PASSWORD;
  if (!expected) throw new Error("APP_PASSWORD is not set");
  return safeEqual(input, expected);
}

/** Validates an `Authorization: Bearer <token>` header against SYNC_TOKEN. */
export function checkSyncToken(authorization: string | null): boolean {
  const expected = process.env.SYNC_TOKEN;
  if (!expected || expected.length < 24) throw new Error("SYNC_TOKEN must be set to at least 24 characters");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  return !!match && safeEqual(match[1].trim(), expected);
}
