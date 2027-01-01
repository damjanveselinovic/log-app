import "server-only";
import { and, asc, count, desc, eq, gte, isNotNull, isNull, lte, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { dayPeople, dayPhotos, days, expenseCategories, expenses, people, trackerOptions, trackerValues } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import type { DayRecord, MetricValue } from "@/lib/metrics";
import { photoColumns, toDayPhoto } from "@/lib/data/photo-rows";
import type { DayPhoto } from "@/lib/photos";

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
  // Written out with table names: Drizzle prints columns unqualified in single-table selects,
  // and an unqualified "id" inside these subqueries would bind to the inner table.
  peopleCount: sql<number>`(select count(*)::int from day_people dp where dp.day_id = "days"."id")`,
  memoryWritten: sql<boolean>`(coalesce(length(trim(${days.memoryText})), 0) > 0)`,
  photoCount: sql<number>`(select count(*)::int from day_photos ph where ph.day_id = "days"."id")`,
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
  return rows.map((r) => ({
    ...r,
    hasMemory: r.memoryWritten || r.photoCount > 0,
    trackers: byDate.get(r.date) ?? {},
  }));
}

export type RankedRow = { label: string; value: number };

/**
 * Option counts for every multiple-choice tracker at once, by tracker id, so
 * Stats needn't wait for the tracker list before asking.
 */
export async function getAllOptionCounts(start: string, end: string): Promise<Map<number, RankedRow[]>> {
  await requireAuth();
  const { rows } = await getDb().execute<{ tracker_id: number; label: string; n: number }>(sql`
    select v.tracker_id, o.label, count(*)::int as n
    from ${trackerValues} v
    join ${days} d on d.id = v.day_id
    cross join lateral unnest(v.value_options) as picked(option_id)
    join ${trackerOptions} o on o.id = picked.option_id
    where d.date between ${start} and ${end}
    group by v.tracker_id, o.id, o.label
    order by v.tracker_id, n desc, o.label
  `);
  const byTracker = new Map<number, RankedRow[]>();
  for (const r of rows) {
    const id = Number(r.tracker_id);
    byTracker.set(id, [...(byTracker.get(id) ?? []), { label: r.label, value: Number(r.n) }]);
  }
  return byTracker;
}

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

/** Every photo in a range, by date, oldest first within a day (calendar month view). */
export async function getPhotosByDay(start: string, end: string): Promise<Record<string, DayPhoto[]>> {
  await requireAuth();
  const rows = await getDb()
    .select({ date: days.date, ...photoColumns })
    .from(dayPhotos)
    .innerJoin(days, eq(days.id, dayPhotos.dayId))
    .where(inRange(start, end))
    .orderBy(days.date, asc(dayPhotos.createdAt), asc(dayPhotos.id));
  const byDay: Record<string, DayPhoto[]> = {};
  for (const r of rows) (byDay[r.date] ??= []).push(toDayPhoto(r, r.date));
  return byDay;
}

/** The first photo of each day in a range (for Year in Pixels), by date. */
export async function getPhotoCovers(start: string, end: string): Promise<Record<string, DayPhoto>> {
  await requireAuth();
  const rows = await getDb()
    .selectDistinctOn([days.date], { date: days.date, id: dayPhotos.id, thumbKey: dayPhotos.thumbKey })
    .from(dayPhotos)
    .innerJoin(days, eq(days.id, dayPhotos.dayId))
    .where(inRange(start, end))
    .orderBy(days.date, asc(dayPhotos.createdAt), asc(dayPhotos.id));
  return Object.fromEntries(rows.map((r) => [r.date, { id: r.id, thumb: r.thumbKey !== null }]));
}

/**
 * Photos with a location, oldest first (the photo map), plus how many photos in
 * the same range have none. No range = every photo.
 */
export async function getLocatedPhotos(
  start?: string,
  end?: string,
): Promise<{ photos: DayPhoto[]; withoutLocation: number }> {
  await requireAuth();
  const db = getDb();
  const [rows, [missing]] = await Promise.all([
    db
      .select({ date: days.date, ...photoColumns })
      .from(dayPhotos)
      .innerJoin(days, eq(days.id, dayPhotos.dayId))
      .where(and(inRange(start, end), isNotNull(dayPhotos.lat)))
      .orderBy(days.date, asc(dayPhotos.createdAt), asc(dayPhotos.id)),
    db
      .select({ n: count() })
      .from(dayPhotos)
      .innerJoin(days, eq(days.id, dayPhotos.dayId))
      .where(and(inRange(start, end), isNull(dayPhotos.lat))),
  ]);
  return { photos: rows.map((r) => toDayPhoto(r, r.date)), withoutLocation: Number(missing?.n ?? 0) };
}
