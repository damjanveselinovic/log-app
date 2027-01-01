/*
 * Recaps: what a trip (and later a month or year) looked like, as plain data
 * the story slides are drawn from. Client-safe.
 */

import type { DayPhoto } from "./photos";
import type { Trip, TripStatus } from "./trips";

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

/** Days an average needs before it's compared or shown. */
export const MIN_USUAL_DAYS = 5;

/** +34 → "34% more than usual"; null when there's nothing to compare with. */
export function comparePercent(value: number, usual: number | null): number | null {
  if (usual === null || usual <= 0) return null;
  return Math.round(((value - usual) / usual) * 100);
}
