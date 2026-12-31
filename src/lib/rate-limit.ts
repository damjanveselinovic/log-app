import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";

/*
 * Fixed-window rate limiting stored in Postgres, because serverless functions
 * keep no memory between requests. One atomic upsert per check.
 */

export type RateLimitResult = { ok: boolean; count: number; retryAfterSeconds: number };

export const LIMITS = {
  /** Login attempts per IP. */
  loginPerIp: { limit: 5, windowSeconds: 15 * 60 },
  /** Login attempts from all IPs together (guards against distributed guessing). */
  loginGlobal: { limit: 50, windowSeconds: 60 * 60 },
  /** Sync API calls (single user, single token). */
  sync: { limit: 120, windowSeconds: 60 * 60 },
} as const;

export async function consumeRateLimit(
  key: string,
  { limit, windowSeconds }: { limit: number; windowSeconds: number },
): Promise<RateLimitResult> {
  const db = getDb();
  const window = sql`make_interval(secs => ${windowSeconds})`;
  const { rows } = await db.execute<{ count: number; retry_after: number }>(sql`
    insert into rate_limits (key, count, window_start)
    values (${key}, 1, now())
    on conflict (key) do update set
      count = case when rate_limits.window_start <= now() - ${window}
                   then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start <= now() - ${window}
                          then now() else rate_limits.window_start end
    returning count,
      greatest(0, ceil(extract(epoch from (window_start + ${window} - now()))))::int as retry_after
  `);

  // Occasionally clear out stale counters.
  if (Math.random() < 0.02) {
    await db.execute(sql`delete from rate_limits where window_start < now() - interval '2 days'`);
  }

  const row = rows[0];
  const count = Number(row.count);
  return { ok: count <= limit, count, retryAfterSeconds: Number(row.retry_after) };
}

export async function resetRateLimit(key: string): Promise<void> {
  await getDb().delete(rateLimits).where(eq(rateLimits.key, key));
}

export function formatRetryAfter(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}
