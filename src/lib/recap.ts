/*
 * Recaps: what a trip, a month or a year (Log Wrapped) looked like, as plain data
 * the story slides are drawn from. Client-safe.
 */

import type { DayPhoto } from "./photos";
import type { Trip, TripStatus } from "./trips";
import type { WrappedPeriod } from "./wrapped";

export type Ranked = { label: string; value: number };

/** Something measured per day: the average over days that have it, against a usual day. */
export type DailyAverage = {
  average: number;
  /** Days that have a value. */
  days: number;
  /** The average on ordinary days (the 90 days before, trips left out); null without enough of them. */
  usual: number | null;
};

export type TripRecap = {
  trip: Trip;
  status: TripStatus;
  /** Trip days so far (all of them once it has ended). */
  days: number;
  /** Days with anything logged. */
  loggedDays: number;
  steps: (DailyAverage & { total: number; best: { date: string; steps: number; photo: DayPhoto | null } | null }) | null;
  mood: (DailyAverage & { best: { date: string; mood: number } | null; energy: number | null }) | null;
  screenTime: DailyAverage | null;
  money: {
    totalRsd: number;
    /** Euros as entered on the trip's days (null when none were entered in euros). */
    totalEur: number | null;
    /** Days with money logged, and how many of them in euros. */
    days: number;
    eurDays: number;
    categories: Ranked[];
  } | null;
  /** People, by days together. */
  people: Ranked[];
  /** Every photo of the trip, oldest first. */
  photos: DayPhoto[];
  /** The photo the story opens with. */
  cover: DayPhoto | null;
};

/** A period average and the same average for the period before (null without enough days). */
export type PeriodAverage = { average: number; days: number; previous: number | null };

export type RecordId = "steps" | "mood" | "people" | "money" | "coffee";

export type WrappedRecap = {
  period: WrappedPeriod;
  status: "current" | "past";
  /** Days of the period so far. */
  days: number;
  loggedDays: number;
  /** Longest run of logged days in the period. */
  loggingStreak: number;
  steps: (PeriodAverage & { total: number; best: { date: string; steps: number; photo: DayPhoto | null } | null }) | null;
  mood: (PeriodAverage & { energy: number | null; best: { date: string; mood: number } | null; bestWeekday: string | null }) | null;
  screenTime: PeriodAverage | null;
  money: (PeriodAverage & { total: number; categories: Ranked[] }) | null;
  gym: { days: number; previous: number | null; topExercise: string | null } | null;
  coffee: number | null;
  memories: number;
  people: Ranked[];
  photos: DayPhoto[];
  cover: DayPhoto | null;
  /** Distinct places (~10 km apart) among located photos, and the trips in the period. */
  places: { count: number; trips: { id: number; name: string; startDate: string; endDate: string }[] };
  /** Longest runs in the period ("Gym days in a row"), best first. */
  streaks: { label: string; days: number }[];
  /** The period's bests; allTime when no earlier day beat it. */
  records: { id: RecordId; value: number; date: string; allTime: boolean }[];
  /** Year only: each month's average mood (or steps). */
  months: { metric: "mood" | "steps"; values: { key: string; value: number | null }[] } | null;
};

/** Days an average needs before it's compared or shown. */
export const MIN_USUAL_DAYS = 5;

/** +34 → "34% more than usual"; null when there's nothing to compare with. */
export function comparePercent(value: number, usual: number | null): number | null {
  if (usual === null || usual <= 0) return null;
  return Math.round(((value - usual) / usual) * 100);
}
