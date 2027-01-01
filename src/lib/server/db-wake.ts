import { neon } from "@neondatabase/serverless";

/*
 * Neon's free compute suspends after 5 idle minutes; the first query after that
 * waits ~0.9 s for it to start. The proxy calls this on signed-in requests so the
 * database starts waking while the page's own server function is still starting,
 * instead of after it. At most once a minute per server instance, fire and forget.
 */

const EVERY_MS = 60_000;
let lastWake = 0;

/** Starts waking the database; resolves when it answered (never rejects). Null when throttled. */
export function wakeDatabase(): Promise<void> | null {
  const url = process.env.DATABASE_URL;
  const now = Date.now();
  if (!url || now - lastWake < EVERY_MS) return null;
  lastWake = now;
  return neon(url)`select 1`.then(
    () => undefined,
    () => undefined,
  );
}
