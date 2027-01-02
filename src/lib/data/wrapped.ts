import "server-only";
import { and, asc, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { dayPhotos, days, exercises, workoutExercises } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { getAppSettings } from "@/lib/data/app-settings";
import { photoColumns, toDayPhoto } from "@/lib/data/photo-rows";
import { getDayRecords, getSpendingByCategory, getTopPeople } from "@/lib/data/records";
import { getTrackers } from "@/lib/data/trackers";
import { getTripsInRange } from "@/lib/data/trips";
import { eachDay, logicalDate, weekdayIndex } from "@/lib/dates";
import { getMetrics, type DayRecord } from "@/lib/metrics";
import { hasLocation, type DayPhoto } from "@/lib/photos";
import { MIN_USUAL_DAYS, type PeriodAverage, type RecordId, type WrappedRecap } from "@/lib/recap";
import { computeStreaks, isLogged, toRecordMap, valueOn } from "@/lib/stats";
import { WRAPPED_MIN_DAYS, type WrappedPeriod } from "@/lib/wrapped";

const WEEKDAYS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
/** Earlier days needed before a period's best can be called an all-time record. */
const RECORD_HISTORY_DAYS = 30;

const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const numbers = (rows: DayRecord[], get: (d: DayRecord) => number | null) =>
  rows.flatMap((d) => {
    const v = get(d);
    return v === null ? [] : [v];
  });

function periodAverage(rows: DayRecord[], previous: DayRecord[], get: (d: DayRecord) => number | null): PeriodAverage | null {
  const values = numbers(rows, get);
  const average = avg(values);
  if (average === null) return null;
  const before = numbers(previous, get);
  return { average, days: values.length, previous: before.length >= MIN_USUAL_DAYS ? avg(before) : null };
}

/** How many days of a period have anything logged (to decide whether to offer its Wrapped). */
export async function countLoggedDays(start: string, end: string): Promise<number> {
  await requireAuth();
  const { rows } = await getDb().execute<{ n: number }>(sql`
    select count(*)::int as n from ${days} d
    where d.date between ${start} and ${end}
      and (d.steps is not null or d.mood is not null or d.energy is not null or d.gym is not null
        or d.calories is not null or d.money_spent_rsd is not null or d.coffee_cups is not null
        or d.screen_time_minutes is not null or d.chilled_at_home is not null
        or coalesce(length(trim(d.memory_text)), 0) > 0
        or exists (select 1 from day_photos p where p.day_id = d.id))
  `);
  return Number(rows[0]?.n ?? 0);
}

/** Periods (from a list) with enough logged days for a Wrapped. */
export async function withEnoughData<T extends WrappedPeriod>(periods: T[]): Promise<T[]> {
  const counts = await Promise.all(periods.map((p) => countLoggedDays(p.start, p.end)));
  return periods.filter((_, i) => counts[i] >= WRAPPED_MIN_DAYS);
}

/**
 * Everything a month's or year's Wrapped shows. All queries in parallel: every
 * day record (for the period before it and all-time records), photos, people,
 * spending, trips and the favourite exercise.
 */
export async function getWrapped(period: WrappedPeriod): Promise<WrappedRecap> {
  await requireAuth();
  const db = getDb();
  const today = logicalDate();
  const { start } = period;
  const end = period.end > today ? today : period.end;

  const [allRecords, trackers, settings, photoRows, people, categories, trips, [topExercise]] = await Promise.all([
    getDayRecords(),
    getTrackers(),
    getAppSettings(),
    db
      .select({ date: days.date, ...photoColumns })
      .from(dayPhotos)
      .innerJoin(days, eq(days.id, dayPhotos.dayId))
      .where(and(gte(days.date, start), lte(days.date, end)))
      .orderBy(asc(days.date), asc(dayPhotos.createdAt), asc(dayPhotos.id)),
    getTopPeople(start, end, 5),
    getSpendingByCategory(start, end),
    getTripsInRange(start, end),
    db
      .select({ name: exercises.name, n: count() })
      .from(workoutExercises)
      .innerJoin(days, eq(days.id, workoutExercises.dayId))
      .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
      .where(and(gte(days.date, start), lte(days.date, end)))
      .groupBy(exercises.id, exercises.name)
      .orderBy(desc(count()), asc(exercises.name))
      .limit(1),
  ]);

  const metrics = getMetrics(trackers, settings.goals);
  const map = toRecordMap(allRecords);
  const rows = allRecords.filter((r) => r.date >= start && r.date <= end);
  const previous = allRecords.filter((r) => r.date >= period.previous.start && r.date <= period.previous.end);
  const before = allRecords.filter((r) => r.date < start);
  const dates = eachDay(start, end);
  const logged = rows.filter((r) => isLogged(metrics, r));

  const photos = photoRows.map((r) => toDayPhoto(r, r.date));
  const perDay = new Map<string, DayPhoto[]>();
  for (const p of photos) perDay.set(p.date!, [...(perDay.get(p.date!) ?? []), p]);
  const busiest = [...perDay.values()].reduce<DayPhoto[] | null>((a, b) => (a === null || b.length > a.length ? b : a), null);
  const located = photos.filter(hasLocation);

  // Steps, mood, screen time, money: averages over days that have them.
  const steps = periodAverage(rows, previous, (d) => d.steps);
  const bestSteps = rows.reduce<DayRecord | null>((b, d) => (d.steps !== null && (!b || d.steps > (b.steps ?? 0)) ? d : b), null);
  const mood = periodAverage(rows, previous, (d) => d.mood);
  const bestMood = rows.reduce<DayRecord | null>((b, d) => (d.mood !== null && (!b || d.mood > (b.mood ?? 0)) ? d : b), null);
  const money = periodAverage(rows, previous, (d) => d.moneySpentRsd);
  const gymDays = rows.filter((d) => d.gym === true).length;
  const coffee = numbers(rows, (d) => d.coffeeCups);

  // The weekday with the best mood, when it clearly stands out.
  let bestWeekday: string | null = null;
  if (mood && mood.days >= 14) {
    const byDay = WEEKDAYS.map((_, i) => numbers(rows.filter((d) => weekdayIndex(d.date) === i), (d) => d.mood));
    const averages = byDay.map((v) => (v.length >= 2 ? avg(v) : null));
    const top = averages.reduce<number>((best, a, i) => (a !== null && (averages[best] === null || a > averages[best]!) ? i : best), 0);
    if (averages[top] !== null && averages[top]! - mood.average >= 0.3) bestWeekday = WEEKDAYS[top];
  }

  // Longest runs in the period (those with their own rule; "logged in a row" is the days slide).
  const streaks = metrics
    .filter((m) => m.streak && m.streak.label !== "Logged in a row")
    .map((m) => ({
      label: m.tracker ? `${m.label}: ${m.streak!.label.toLowerCase()}` : m.streak!.label,
      days: computeStreaks(m.streak!.test, (d) => valueOn(m, map, d), start, end).best,
    }))
    .filter((s) => s.days >= 3)
    .sort((a, b) => b.days - a.days)
    .slice(0, 3);
  const loggingStreak = computeStreaks((v) => v === true, (d) => (isLogged(metrics, map.get(d)) ? true : null), start, end).best;

  // Bests of the period, and whether any earlier day beat them.
  const record = (id: RecordId, get: (d: DayRecord) => number | null, min = 1) => {
    const best = rows.reduce<DayRecord | null>((b, d) => {
      const v = get(d);
      return v !== null && v >= min && (!b || v > (get(b) ?? 0)) ? d : b;
    }, null);
    if (!best) return [];
    const value = get(best)!;
    const earlier = numbers(before, get);
    return [{ id, value, date: best.date, allTime: earlier.length >= RECORD_HISTORY_DAYS && value > Math.max(...earlier) }];
  };
  const records = [
    ...record("steps", (d) => d.steps, 1000),
    ...record("mood", (d) => d.mood, 8),
    ...record("people", (d) => d.peopleCount, 2),
    ...record("coffee", (d) => d.coffeeCups, 2),
    ...record("money", (d) => d.moneySpentRsd, 1),
  ];

  // Year: each month's average mood (or steps, without enough mood).
  let months: WrappedRecap["months"] = null;
  if (period.kind === "year") {
    const monthly = (get: (d: DayRecord) => number | null) =>
      Array.from({ length: 12 }, (_, i) => {
        const key = `${start.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`;
        const values = numbers(rows.filter((d) => d.date.startsWith(key)), get);
        return { key, value: values.length >= 3 ? avg(values) : null };
      });
    const byMood = monthly((d) => d.mood);
    const bySteps = monthly((d) => d.steps);
    const filled = (list: { value: number | null }[]) => list.filter((m) => m.value !== null).length;
    if (filled(byMood) >= 3) months = { metric: "mood", values: byMood };
    else if (filled(bySteps) >= 3) months = { metric: "steps", values: bySteps };
  }

  return {
    period,
    status: period.end > today ? "current" : "past",
    days: dates.length,
    loggedDays: logged.length,
    loggingStreak,
    steps: steps && {
      ...steps,
      total: numbers(rows, (d) => d.steps).reduce((a, b) => a + b, 0),
      best: bestSteps && steps.days >= 3 ? { date: bestSteps.date, steps: bestSteps.steps!, photo: perDay.get(bestSteps.date)?.[0] ?? null } : null,
    },
    mood: mood && {
      ...mood,
      energy: avg(numbers(rows, (d) => d.energy)),
      best: bestMood && mood.days >= 3 ? { date: bestMood.date, mood: bestMood.mood! } : null,
      bestWeekday,
    },
    screenTime: periodAverage(rows, previous, (d) => d.screenTimeMinutes),
    money: money && { ...money, total: numbers(rows, (d) => d.moneySpentRsd).reduce((a, b) => a + b, 0), categories },
    gym: gymDays
      ? {
          days: gymDays,
          previous: numbers(previous, (d) => (d.gym === null ? null : 1)).length >= MIN_USUAL_DAYS ? previous.filter((d) => d.gym === true).length : null,
          topExercise: topExercise?.name ?? null,
        }
      : null,
    coffee: coffee.length ? coffee.reduce((a, b) => a + b, 0) : null,
    memories: rows.filter((d) => d.memoryWritten).length,
    people,
    photos,
    cover: busiest?.[0] ?? null,
    places: {
      count: new Set(located.map((p) => `${Math.round(p.lat * 10)},${Math.round(p.lng * 10)}`)).size,
      trips: trips.map(({ id, name, startDate, endDate }) => ({ id, name, startDate, endDate })),
    },
    streaks,
    records,
    months,
  };
}
