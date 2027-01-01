/*
 * Trips: a name and an inclusive range of calendar days. With a rate, money on
 * those days is entered in euros and also stored as dinars, so stats stay in RSD.
 * Client-safe.
 */

import { addDays, diffDays } from "./dates";

export type Trip = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  /** Dinars for 1 euro; null = money stays in dinars on this trip. */
  eurRate: number | null;
};

export const TRIP_LIMITS = {
  name: 60,
  /** Longest trip, in days. */
  days: 366,
  maxRate: 100_000,
  moneyEur: 1_000_000,
} as const;

export type TripStatus = "upcoming" | "current" | "past";

export function tripStatus(trip: Pick<Trip, "startDate" | "endDate">, today: string): TripStatus {
  if (today < trip.startDate) return "upcoming";
  if (today > trip.endDate) return "past";
  return "current";
}

/** Number of days, both ends included. */
export const tripLength = (trip: Pick<Trip, "startDate" | "endDate">) => diffDays(trip.startDate, trip.endDate) + 1;

/** 1 for the first day of the trip. */
export const tripDayNumber = (trip: Pick<Trip, "startDate">, date: string) => diffDays(trip.startDate, date) + 1;

export const isTripDay = (trip: Pick<Trip, "startDate" | "endDate">, date: string) =>
  date >= trip.startDate && date <= trip.endDate;

/** How long ago a trip may have ended and still offer its recap on Today. */
export const RECAP_FRESH_DAYS = 7;
export const recapIsFresh = (trip: Pick<Trip, "endDate">, today: string) =>
  trip.endDate < today && trip.endDate >= addDays(today, -RECAP_FRESH_DAYS);

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

/**
 * "12 – 16 Mar", "28 Mar – 2 Apr", "30 Dec 2026 – 2 Jan 2027", "14 Jul" for one day.
 * The year is added when the trip isn't in the current one.
 */
export function formatTripDates(trip: Pick<Trip, "startDate" | "endDate">, today: string): string {
  const { startDate: s, endDate: e } = trip;
  const sameYear = s.slice(0, 4) === e.slice(0, 4);
  const showYear = !sameYear || s.slice(0, 4) !== today.slice(0, 4);
  const year = (iso: string) => (showYear ? ` ${iso.slice(0, 4)}` : "");
  if (s === e) return `${dayMonth.format(utc(s))}${year(s)}`;
  if (s.slice(0, 7) === e.slice(0, 7)) return `${Number(s.slice(8))} – ${dayMonth.format(utc(e))}${year(e)}`;
  return sameYear
    ? `${dayMonth.format(utc(s))} – ${dayMonth.format(utc(e))}${year(e)}`
    : `${dayMonth.format(utc(s))}${year(s)} – ${dayMonth.format(utc(e))}${year(e)}`;
}

/** "5 days", "1 day". */
export const formatTripLength = (trip: Pick<Trip, "startDate" | "endDate">) => {
  const n = tripLength(trip);
  return `${n} ${n === 1 ? "day" : "days"}`;
};

/** Euros → whole dinars at a rate (how every euro amount is stored as RSD). */
export const eurToRsd = (eur: number, rate: number) => Math.round(eur * rate);

/** Rounds to cents (numeric(12,2) keeps two decimals). */
export const roundCents = (value: number) => Math.round(value * 100) / 100;

const eurWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });

/** "€45", "€45.50". */
export function formatEur(amount: number): string {
  return Number.isInteger(amount) ? eurWhole.format(amount) : eurCents.format(amount);
}

const rateFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
/** "1 EUR = 117.2 RSD". */
export const formatRate = (rate: number) => `1 EUR = ${rateFormat.format(rate)} RSD`;
