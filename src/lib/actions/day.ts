"use server";

import { z } from "zod";
import { getDb } from "@/db";
import { requireAuth } from "@/lib/auth/server";
import { isIsoDate, logicalDate } from "@/lib/dates";
import { LIMITS, type ActionResult, type PersonOption, type SaveDayInput } from "@/lib/day";
import { upsertPerson, writeDayChanges } from "@/lib/server/day-writes";

const int = (min: number, max: number) => z.number().int().min(min).max(max).nullable();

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
            categoryId: z.number().int().positive().nullable(),
            note: z.string().max(LIMITS.expenseNote).nullable(),
          })
          .strict(),
      )
      .max(LIMITS.expenseItems)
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
    await writeDayChanges(getDb(), parsed.data);
    return { ok: true };
  } catch (err) {
    console.error("[saveDay]", err);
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
