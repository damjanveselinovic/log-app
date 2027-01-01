import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { clientIp } from "@/lib/auth/server";
import { checkSyncToken } from "@/lib/auth/secrets";
import { addDays, isIsoDate, logicalDate } from "@/lib/dates";
import { LIMITS } from "@/lib/day";
import { LIMITS as RATE_LIMITS, consumeRateLimit } from "@/lib/rate-limit";
import { writeDayChanges } from "@/lib/server/day-writes";

/*
 * Sync API for the iPhone Shortcut (steps and screen time).
 * Auth: `Authorization: Bearer <SYNC_TOKEN>` (no session cookie; the proxy lets
 * this path through and the token is checked here).
 *
 *   GET  /api/sync → { ok, today }: checks the token (for setting up the Shortcut)
 *   POST /api/sync → JSON body, every field optional:
 *     date               "yyyy-mm-dd"; defaults to the logical day (day ends at 03:00)
 *     steps              number (or numeric text), rounded
 *     screenTimeMinutes  number, or screenTimeSeconds
 *   Only the fields sent are written; the day's other values stay as they are.
 */

const json = (body: object, status = 200, headers?: HeadersInit) => Response.json(body, { status, headers });

/** A number, or text that is only a number ("8432", "8432.0"). Anything else is refused. */
const numeric = z.preprocess(
  (v) => (typeof v === "string" && /^\s*\d+(\.\d+)?\s*$/.test(v) ? Number(v) : v),
  z.number().finite().nonnegative(),
);

const body = z
  .object({
    date: z.string().refine(isIsoDate, "date must be yyyy-mm-dd").optional(),
    steps: numeric.optional(),
    screenTimeMinutes: numeric.optional(),
    screenTimeSeconds: numeric.optional(),
  })
  .strict();

/** Rate limit per IP, then the token. Returns an error response, or null when the request may go on. */
async function guard(request: NextRequest): Promise<Response | null> {
  const limited = await consumeRateLimit(`sync:${await clientIp()}`, RATE_LIMITS.sync);
  if (!limited.ok) {
    return json({ error: "Too many requests. Try again later." }, 429, {
      "Retry-After": String(limited.retryAfterSeconds),
    });
  }
  let valid: boolean;
  try {
    valid = checkSyncToken(request.headers.get("authorization"));
  } catch (err) {
    console.error("[sync]", err);
    return json({ error: "Sync isn't configured on the server (SYNC_TOKEN)." }, 503);
  }
  return valid ? null : json({ error: "Invalid or missing token." }, 401, { "WWW-Authenticate": "Bearer" });
}

export async function GET(request: NextRequest) {
  const denied = await guard(request);
  if (denied) return denied;
  return json({ ok: true, today: logicalDate() });
}

export async function POST(request: NextRequest) {
  const denied = await guard(request);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: "The body must be JSON, e.g. {\"steps\": 8432, \"screenTimeMinutes\": 135}." }, 400);
  }
  const parsed = body.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path.join(".") || "body";
    return json({ error: issue.code === "unrecognized_keys" ? `Unknown field: ${issue.keys.join(", ")}` : `Invalid ${field}: ${issue.message}` }, 400);
  }
  const input = parsed.data;

  const today = logicalDate();
  const date = input.date ?? today;
  // The Shortcut may send the calendar date shortly after midnight, which is one day ahead of the logical day.
  if (date > addDays(today, 1)) return json({ error: "That date is in the future." }, 400);

  const fields: { steps?: number; screenTimeMinutes?: number } = {};
  if (input.steps !== undefined) {
    const steps = Math.round(input.steps);
    if (steps > LIMITS.steps) return json({ error: `steps must be at most ${LIMITS.steps}.` }, 400);
    fields.steps = steps;
  }
  const minutes =
    input.screenTimeMinutes ?? (input.screenTimeSeconds !== undefined ? input.screenTimeSeconds / 60 : undefined);
  if (minutes !== undefined) {
    const rounded = Math.round(minutes);
    if (rounded > LIMITS.screenTimeMinutes) return json({ error: "Screen time can't be more than 24 hours." }, 400);
    fields.screenTimeMinutes = rounded;
  }
  if (!Object.keys(fields).length) {
    return json({ error: "Nothing to save: send steps and/or screenTimeMinutes." }, 400);
  }

  try {
    await writeDayChanges(getDb(), { date, fields, syncedAt: new Date() });
  } catch (err) {
    console.error("[sync] write failed", err);
    return json({ error: "Couldn't save. Try again." }, 500);
  }
  return json({ ok: true, date, saved: fields });
}
