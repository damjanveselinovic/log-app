import "server-only";
import { asc, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dayPeople, days, expenseCategories, expenses, people } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import {
  EMPTY_FIELDS,
  type CategoryOption,
  type DayDraft,
  type DayFields,
  type PersonOption,
} from "@/lib/day";

export type DayEditorData = {
  draft: DayDraft;
  people: PersonOption[];
  categories: CategoryOption[];
  syncedAt: string | null;
};

export async function getDayEditorData(date: string): Promise<DayEditorData> {
  await requireAuth();
  const db = getDb();

  const [day, peopleRows, categoryRows] = await Promise.all([
    db.query.days.findFirst({
      where: eq(days.date, date),
      with: {
        people: { columns: { personId: true } },
        expenses: { orderBy: [asc(expenses.sortOrder), asc(expenses.id)] },
      },
    }),
    // Most-seen people first, so the usual suspects are one tap away.
    db
      .select({ id: people.id, name: people.name, archived: people.archived })
      .from(people)
      .leftJoin(dayPeople, eq(dayPeople.personId, people.id))
      .groupBy(people.id)
      .orderBy(desc(count(dayPeople.dayId)), asc(people.sortOrder), asc(people.name)),
    db
      .select({
        id: expenseCategories.id,
        name: expenseCategories.name,
        color: expenseCategories.color,
      })
      .from(expenseCategories)
      .where(eq(expenseCategories.archived, false))
      .orderBy(asc(expenseCategories.sortOrder), asc(expenseCategories.name)),
  ]);

  const fields: DayFields = day
    ? {
        gym: day.gym,
        calories: day.calories,
        proteinG: day.proteinG,
        carbsG: day.carbsG,
        fatG: day.fatG,
        mood: day.mood,
        energy: day.energy,
        coffeeCups: day.coffeeCups,
        moneySpentRsd: day.moneySpentRsd,
        chilledAtHome: day.chilledAtHome,
        steps: day.steps,
        screenTimeMinutes: day.screenTimeMinutes,
        memoryText: day.memoryText,
      }
    : EMPTY_FIELDS;

  return {
    draft: {
      fields,
      peopleIds: day?.people.map((p) => p.personId) ?? [],
      expenses:
        day?.expenses.map((e) => ({
          key: `db-${e.id}`,
          amountRsd: e.amountRsd,
          categoryId: e.categoryId,
          note: e.note ?? "",
        })) ?? [],
    },
    people: peopleRows,
    categories: categoryRows,
    syncedAt: day?.syncedAt?.toISOString() ?? null,
  };
}
