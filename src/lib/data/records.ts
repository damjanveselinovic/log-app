import "server-only";
import { and, asc, count, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { dayPeople, days, expenseCategories, expenses, people } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import type { DayRecord } from "@/lib/metrics";

const recordColumns = {
  date: days.date,
  gym: days.gym,
  mood: days.mood,
  energy: days.energy,
  coffeeCups: days.coffeeCups,
  calories: days.calories,
  proteinG: days.proteinG,
  carbsG: days.carbsG,
  fatG: days.fatG,
  moneySpentRsd: days.moneySpentRsd,
  chilledAtHome: days.chilledAtHome,
  steps: days.steps,
  screenTimeMinutes: days.screenTimeMinutes,
  peopleCount: sql<number>`(select count(*)::int from ${dayPeople} where ${dayPeople.dayId} = ${days.id})`,
  hasMemory: sql<boolean>`(coalesce(length(trim(${days.memoryText})), 0) > 0 or ${days.photoKey} is not null)`,
};

function inRange(start?: string, end?: string): SQL | undefined {
  return and(start ? gte(days.date, start) : undefined, end ? lte(days.date, end) : undefined);
}

/** Day records between two dates (inclusive); omit both for all time. */
export async function getDayRecords(start?: string, end?: string): Promise<DayRecord[]> {
  await requireAuth();
  return getDb().select(recordColumns).from(days).where(inRange(start, end)).orderBy(asc(days.date));
}

export type RankedRow = { label: string; value: number };

/** Spending per category in a range, largest first. */
export async function getSpendingByCategory(start: string, end: string): Promise<RankedRow[]> {
  await requireAuth();
  const total = sql<number>`sum(${expenses.amountRsd})::int`;
  const rows = await getDb()
    .select({ name: expenseCategories.name, total })
    .from(expenses)
    .innerJoin(days, eq(days.id, expenses.dayId))
    .leftJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
    .where(inRange(start, end))
    .groupBy(expenseCategories.name)
    .orderBy(desc(total));
  return rows.map((r) => ({ label: r.name ?? "No category", value: Number(r.total) }));
}

/** People seen most often in a range (number of days). */
export async function getTopPeople(start: string, end: string, limit = 5): Promise<RankedRow[]> {
  await requireAuth();
  const daysSeen = count(dayPeople.dayId);
  const rows = await getDb()
    .select({ name: people.name, days: daysSeen })
    .from(dayPeople)
    .innerJoin(days, eq(days.id, dayPeople.dayId))
    .innerJoin(people, eq(people.id, dayPeople.personId))
    .where(inRange(start, end))
    .groupBy(people.id, people.name)
    .orderBy(desc(daysSeen), asc(people.name))
    .limit(limit);
  return rows.map((r) => ({ label: r.name, value: Number(r.days) }));
}
