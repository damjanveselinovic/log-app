"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { trips } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { isIsoDate, logicalDate } from "@/lib/dates";
import type { ActionResult } from "@/lib/day";
import { applyTripRate, findOverlap } from "@/lib/server/trip-writes";
import { formatTripDates, TRIP_LIMITS, tripLength } from "@/lib/trips";

const tripSchema = z
  .object({
    name: z
      .string()
      .transform((s) => s.trim().replace(/\s+/g, " "))
      .pipe(z.string().min(1, "Enter a name.").max(TRIP_LIMITS.name, "That name is too long.")),
    startDate: z.string().refine(isIsoDate, "Pick a start date."),
    endDate: z.string().refine(isIsoDate, "Pick an end date."),
    eurRate: z
      .number()
      .finite()
      .gt(0, "The exchange rate must be above 0.")
      .max(TRIP_LIMITS.maxRate, "That exchange rate is too high.")
      .transform((r) => Math.round(r * 10_000) / 10_000)
      .nullable(),
  })
  .strict()
  .refine((t) => t.endDate >= t.startDate, { message: "The trip can't end before it starts.", path: ["endDate"] })
  .refine((t) => tripLength(t) <= TRIP_LIMITS.days, { message: `A trip can be at most ${TRIP_LIMITS.days} days.` });

export type TripInput = z.input<typeof tripSchema>;

const validId = (id: unknown) => typeof id === "number" && Number.isSafeInteger(id) && id > 0;
const firstError = (error: z.ZodError) => error.issues[0]?.message ?? "Some values are invalid.";

async function validate(input: TripInput, exceptId?: number) {
  const parsed = tripSchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) } as const;
  const overlap = await findOverlap(getDb(), parsed.data, exceptId);
  if (overlap) {
    return { error: `Those dates overlap “${overlap.name}” (${formatTripDates(overlap, logicalDate())}).` } as const;
  }
  return { data: parsed.data } as const;
}

const failed = (label: string, err: unknown): ActionResult<never> => {
  console.error(`[trips:${label}]`, err);
  return { ok: false, error: "Couldn't save the trip. Check your connection and try again." };
};

export async function createTrip(input: TripInput): Promise<ActionResult<{ id: number }>> {
  await requireAuth();
  try {
    const result = await validate(input);
    if ("error" in result) return { ok: false, error: result.error as string };
    const db = getDb();
    const [row] = await db.insert(trips).values(result.data).returning({ id: trips.id });
    // Money already logged in euros on those days (a trip added afterwards) gets this rate.
    await applyTripRate(db, result.data);
    return { ok: true, id: row.id };
  } catch (err) {
    return failed("create", err);
  }
}

export async function updateTrip(id: number, input: TripInput): Promise<ActionResult> {
  await requireAuth();
  if (!validId(id)) return { ok: false, error: "That trip no longer exists." };
  try {
    const result = await validate(input, id);
    if ("error" in result) return { ok: false, error: result.error as string };
    const db = getDb();
    const [row] = await db
      .update(trips)
      .set({ ...result.data, updatedAt: new Date() })
      .where(eq(trips.id, id))
      .returning({ id: trips.id });
    if (!row) return { ok: false, error: "That trip no longer exists." };
    await applyTripRate(db, result.data);
    return { ok: true };
  } catch (err) {
    return failed("update", err);
  }
}

/** Deletes a trip. Money logged on it keeps both its euro and dinar amounts. */
export async function deleteTrip(id: number): Promise<ActionResult> {
  await requireAuth();
  if (!validId(id)) return { ok: false, error: "That trip no longer exists." };
  try {
    await getDb().delete(trips).where(eq(trips.id, id));
    return { ok: true };
  } catch (err) {
    return failed("delete", err);
  }
}
