import "server-only";
import { and, asc, count, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { dayPeople, days, expenseCategories, expenses, people, trackerOptions, trackerValues } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import type { DayRecord, MetricValue } from "@/lib/metrics";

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
  const db = getDb();
  const [rows, values] = await Promise.all([
    db.select(recordColumns).from(days).where(inRange(start, end)).orderBy(asc(days.date)),
    db
      .select({
        date: days.date,
        trackerId: trackerValues.trackerId,
        valueBool: trackerValues.valueBool,
        valueNum: trackerValues.valueNum,
        valueText: trackerValues.valueText,
        valueOptions: trackerValues.valueOptions,
      })
      .from(trackerValues)
      .innerJoin(days, eq(days.id, trackerValues.dayId))
      .where(inRange(start, end)),
  ]);

  // One metric value per tracker: options → how many were picked, text → written.
  const byDate = new Map<string, Record<string, MetricValue>>();
  for (const v of values) {
    const value: MetricValue =
      v.valueOptions !== null
        ? v.valueOptions.length
        : v.valueBool !== null
          ? v.valueBool
          : v.valueNum !== null
            ? v.valueNum
            : v.valueText?.trim()
              ? true
              : null;
    if (value === null) continue;
    const record = byDate.get(v.date) ?? {};
    record[String(v.trackerId)] = value;
    byDate.set(v.date, record);
  }
  return rows.map((r) => ({ ...r, trackers: byDate.get(r.date) ?? {} }));
}

/** How often each option of a multiple-choice tracker was picked in a range, most first. */
export async function getOptionCounts(trackerId: number, start: string, end: string): Promise<RankedRow[]> {
  await requireAuth();
  const { rows } = await getDb().execute<{ label: string; n: number }>(sql`
    select o.label, count(*)::int as n
    from ${trackerValues} v
    join ${days} d on d.id = v.day_id
    cross join lateral unnest(v.value_options) as picked(option_id)
    join ${trackerOptions} o on o.id = picked.option_id
    where v.tracker_id = ${trackerId} and d.date between ${start} and ${end}
    group by o.id, o.label
    order by n desc, o.label
  `);
  return rows.map((r) => ({ label: r.label, value: Number(r.n) }));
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
