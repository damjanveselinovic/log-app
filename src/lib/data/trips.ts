import "server-only";
import { and, asc, desc, eq, gte, lte, max } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db";
import { dayPhotos, days, trips } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { addDays, eachDay, logicalDate } from "@/lib/dates";
import { photoColumns, toDayPhoto } from "@/lib/data/photo-rows";
import { getSpendingByCategory, getTopPeople } from "@/lib/data/records";
import type { DayPhoto } from "@/lib/photos";
import { MIN_USUAL_DAYS, type DailyAverage, type TripRecap } from "@/lib/recap";
import { isTripDay, tripStatus, type Trip } from "@/lib/trips";

const tripColumns = {
  id: trips.id,
  name: trips.name,
  startDate: trips.startDate,
  endDate: trips.endDate,
  eurRate: trips.eurRate,
};

/** Every trip, latest first. */
export async function getTrips(): Promise<Trip[]> {
  await requireAuth();
  return getDb().select(tripColumns).from(trips).orderBy(desc(trips.startDate));
}

export async function getTrip(id: number): Promise<Trip | null> {
  await requireAuth();
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const [row] = await getDb().select(tripColumns).from(trips).where(eq(trips.id, id));
  return row ?? null;
}

/**
 * The last day of the latest trip, or null. Per request (React cache), since the
 * Calendar's controls and content both ask.
 */
export const getLastTripEnd = cache(async (): Promise<string | null> => {
  await requireAuth();
  const [row] = await getDb().select({ end: max(trips.endDate) }).from(trips);
  return row?.end ?? null;
});

/** Trips that overlap a date range (inclusive), in date order. */
export async function getTripsInRange(start: string, end: string): Promise<Trip[]> {
  await requireAuth();
  return getDb()
    .select(tripColumns)
    .from(trips)
    .where(and(lte(trips.startDate, end), gte(trips.endDate, start)))
    .orderBy(asc(trips.startDate));
}

/** The trip that includes `date`, plus those that ended up to `daysBefore` days earlier. */
export function getTripsAround(date: string, daysBefore: number): Promise<Trip[]> {
  return getTripsInRange(addDays(date, -daysBefore), date);
}

// ─── Recap ───────────────────────────────────────────────────────────────────

/** Ordinary days a trip is compared with: the 90 days before it. */
const USUAL_WINDOW = 90;

function average(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

function dailyAverage(tripValues: number[], usualValues: number[]): DailyAverage | null {
  const avg = average(tripValues);
  if (avg === null) return null;
  return {
    average: avg,
    days: tripValues.length,
    usual: usualValues.length >= MIN_USUAL_DAYS ? average(usualValues) : null,
  };
}

/**
 * Everything a trip's recap shows, from its days so far. Five queries in
 * parallel: days (the trip and the 90 days before), earlier trips (left out of
 * "usual"), photos, people and spending by category.
 */
export async function getTripRecap(trip: Trip): Promise<TripRecap> {
  await requireAuth();
  const db = getDb();
  const today = logicalDate();
  const status = tripStatus(trip, today);
  const start = trip.startDate;
  const end = status === "current" ? today : trip.endDate;
  const usualStart = addDays(start, -USUAL_WINDOW);

  const [dayRows, otherTrips, photoRows, people, categories] = await Promise.all([
    db
      .select({
        date: days.date,
        steps: days.steps,
        mood: days.mood,
        energy: days.energy,
        screenTimeMinutes: days.screenTimeMinutes,
        moneySpentRsd: days.moneySpentRsd,
        moneySpentEur: days.moneySpentEur,
      })
      .from(days)
      .where(and(gte(days.date, usualStart), lte(days.date, end)))
      .orderBy(asc(days.date)),
    getTripsInRange(usualStart, addDays(start, -1)),
    db
      .select({ date: days.date, ...photoColumns })
      .from(dayPhotos)
      .innerJoin(days, eq(days.id, dayPhotos.dayId))
      .where(and(gte(days.date, start), lte(days.date, end)))
      .orderBy(asc(days.date), asc(dayPhotos.createdAt), asc(dayPhotos.id)),
    getTopPeople(start, end, 8),
    getSpendingByCategory(start, end),
  ]);

  const photos = photoRows.map((r) => toDayPhoto(r, r.date));
  const onTrip = dayRows.filter((d) => d.date >= start);
  const usual = dayRows.filter((d) => d.date < start && !otherTrips.some((t) => isTripDay(t, d.date)));
  const values = <K extends "steps" | "mood" | "energy" | "screenTimeMinutes">(rows: typeof dayRows, key: K) =>
    rows.flatMap((d) => (d[key] === null ? [] : [d[key] as number]));

  const stepsAvg = dailyAverage(values(onTrip, "steps"), values(usual, "steps"));
  const bestSteps = onTrip.reduce<(typeof onTrip)[number] | null>(
    (best, d) => (d.steps !== null && (best === null || d.steps > (best.steps ?? 0)) ? d : best),
    null,
  );
  const moodAvg = dailyAverage(values(onTrip, "mood"), values(usual, "mood"));
  const bestMood = onTrip.reduce<(typeof onTrip)[number] | null>(
    (best, d) => (d.mood !== null && (best === null || d.mood > (best.mood ?? 0)) ? d : best),
    null,
  );
  const moneyDays = onTrip.filter((d) => d.moneySpentRsd !== null);
  const eurDays = onTrip.filter((d) => d.moneySpentEur !== null);

  // The cover: the first photo of the day with the most photos.
  const perDay = new Map<string, DayPhoto[]>();
  for (const p of photos) perDay.set(p.date!, [...(perDay.get(p.date!) ?? []), p]);
  const busiest = [...perDay.values()].reduce<DayPhoto[] | null>((a, b) => (a === null || b.length > a.length ? b : a), null);

  return {
    trip,
    status,
    days: eachDay(start, end).length,
    loggedDays: onTrip.length,
    steps: stepsAvg && {
      ...stepsAvg,
      total: values(onTrip, "steps").reduce((a, b) => a + b, 0),
      best:
        bestSteps && bestSteps.steps !== null && stepsAvg.days > 1
          ? { date: bestSteps.date, steps: bestSteps.steps, photo: perDay.get(bestSteps.date)?.[0] ?? null }
          : null,
    },
    mood: moodAvg && {
      ...moodAvg,
      best: bestMood && bestMood.mood !== null && moodAvg.days > 1 ? { date: bestMood.date, mood: bestMood.mood } : null,
      energy: average(values(onTrip, "energy")),
    },
    screenTime: dailyAverage(values(onTrip, "screenTimeMinutes"), values(usual, "screenTimeMinutes")),
    money: moneyDays.length
      ? {
          totalRsd: moneyDays.reduce((sum, d) => sum + (d.moneySpentRsd ?? 0), 0),
          totalEur: eurDays.length ? Math.round(eurDays.reduce((sum, d) => sum + (d.moneySpentEur ?? 0) * 100, 0)) / 100 : null,
          days: moneyDays.length,
          eurDays: eurDays.length,
          categories: categories.filter((c) => c.value > 0),
        }
      : null,
    people,
    photos,
    cover: busiest?.[0] ?? null,
  };
}
