"use server";

import { z } from "zod";
import { getDb } from "@/db";
import { requireAuth } from "@/lib/auth/server";
import { isIsoDate, logicalDate } from "@/lib/dates";
import { LIMITS, type ActionResult, type PersonOption, type SaveDayInput } from "@/lib/day";
import { TRIP_LIMITS } from "@/lib/trips";
import { InvalidChangeError, upsertExercise, upsertPerson, writeDayChanges } from "@/lib/server/day-writes";

const int = (min: number, max: number) => z.number().int().min(min).max(max).nullable();
// Euros on a trip; stored with two decimals (the server rounds to cents).
const eur = z.number().finite().min(0).max(TRIP_LIMITS.moneyEur).nullable();

const fieldsSchema = z
  .object({
    gym: z.boolean().nullable(),
    calories: int(0, LIMITS.calories),
    proteinG: int(0, LIMITS.macroG),
    carbsG: int(0, LIMITS.macroG),
    fatG: int(0, LIMITS.macroG),
    mood: int(1, 10),
    energy: int(1, 10),
    coffeeCups: int(0, LIMITS.coffeeCups),
    moneySpentRsd: int(0, LIMITS.moneyRsd),
    moneySpentEur: eur,
    chilledAtHome: z.boolean().nullable(),
    steps: int(0, LIMITS.steps),
    screenTimeMinutes: int(0, LIMITS.screenTimeMinutes),
    memoryText: z.string().max(LIMITS.memoryText).nullable(),
  })
  .partial()
  .strict();

const saveDaySchema = z
  .object({
    date: z.string().refine(isIsoDate, "Invalid date"),
    fields: fieldsSchema.optional(),
    peopleIds: z.array(z.number().int().positive()).max(500).optional(),
    expenses: z
      .array(
        z
          .object({
            amountRsd: z.number().int().min(0).max(LIMITS.moneyRsd),
            // Optional: unsaved changes kept on the phone from before euros existed have none.
            amountEur: eur.optional(),
            categoryId: z.number().int().positive().nullable(),
            note: z.string().max(LIMITS.expenseNote).nullable(),
          })
          .strict(),
      )
      .max(LIMITS.expenseItems)
      .optional(),
    workout: z
      .array(
        z
          .object({
            exerciseId: z.number().int().positive(),
            sets: z
              .array(
                z
                  .object({
                    reps: int(0, LIMITS.reps),
                    // Stored as numeric(6,2): Postgres rounds to 0.01 kg.
                    weightKg: z.number().min(0).max(LIMITS.weightKg).nullable(),
                  })
                  .strict(),
              )
              .max(LIMITS.workoutSets),
          })
          .strict(),
      )
      .max(LIMITS.workoutExercises)
      .optional(),
    // Type-specific checks (scale 1–10, valid option ids…) happen in writeDayChanges.
    trackers: z
      .record(
        z.string().regex(/^\d+$/),
        z
          .union([
            z.boolean(),
            z.number(),
            z.string().max(LIMITS.trackerText),
            z.array(z.number().int().positive()).max(LIMITS.trackerOptions),
          ])
          .nullable(),
      )
      .refine((r) => Object.keys(r).length <= 100, "Too many trackers")
      .optional(),
  })
  .strict();

/** Autosave endpoint for the day editor. */
export async function saveDay(input: SaveDayInput): Promise<ActionResult> {
  await requireAuth();

  const parsed = saveDaySchema.safeParse(input);
  if (!parsed.success) {
    console.error("[saveDay] invalid input", z.treeifyError(parsed.error));
    return { ok: false, error: "Some values are invalid and weren't saved." };
  }
  if (parsed.data.date > logicalDate()) {
    return { ok: false, error: "Future days can't be edited." };
  }

  try {
    const { expenses, ...changes } = parsed.data;
    await writeDayChanges(getDb(), {
      ...changes,
      ...(expenses && { expenses: expenses.map((e) => ({ ...e, amountEur: e.amountEur ?? null })) }),
    });
    return { ok: true };
  } catch (err) {
    console.error("[saveDay]", err);
    if (err instanceof InvalidChangeError) {
      return { ok: false, error: "Some values are invalid and weren't saved." };
    }
    return { ok: false, error: "The server couldn't save your changes." };
  }
}

/** Adds someone to the reusable people list (or returns the existing person with that name). */
export async function createPerson(
  rawName: string,
): Promise<ActionResult<{ person: PersonOption }>> {
  await requireAuth();

  const name = String(rawName ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Enter a name." };
  if (name.length > LIMITS.personName) return { ok: false, error: "That name is too long." };

  try {
    return { ok: true, person: await upsertPerson(getDb(), name) };
  } catch (err) {
    console.error("[createPerson]", err);
    return { ok: false, error: "Couldn't add that person. Check your connection." };
  }
}

/** Adds an exercise to the reusable list (or returns the existing one with that name). */
export async function createExercise(
  rawName: string,
): Promise<ActionResult<{ exercise: { id: number; name: string } }>> {
  await requireAuth();

  const name = String(rawName ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Enter a name." };
  if (name.length > LIMITS.exerciseName) return { ok: false, error: "That name is too long." };

  try {
    return { ok: true, exercise: await upsertExercise(getDb(), name) };
  } catch (err) {
    console.error("[createExercise]", err);
    return { ok: false, error: "Couldn't add that exercise. Check your connection." };
  }
}
