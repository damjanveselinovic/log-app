/*
 * Log Wrapped: a month's or a year's recap. Periods are keyed "2026-12" (a
 * month) or "2026" (a year), as in /wrapped/2026-12. Client-safe.
 */

import { addDays, isIsoDate, periodRange, shiftPeriod } from "./dates";

export type WrappedKind = "month" | "year";

export type WrappedPeriod = {
  kind: WrappedKind;
  key: string;
  start: string;
  end: string;
  /** "December 2026" / "2026". */
  label: string;
  /** "December" / "2026": "Your December". */
  name: string;
  /** The period before, for comparisons. */
  previous: { start: string; end: string; noun: string };
};

const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });

function build(kind: WrappedKind, start: string, today: string): WrappedPeriod {
  const { end } = periodRange(kind, start);
  const prevStart = shiftPeriod(kind, start, -1);
  const year = start.slice(0, 4);
  const month = monthName.format(new Date(`${start}T00:00:00Z`));
  // Drop the year from a month in the current year ("December", not "December 2026").
  const name = kind === "year" ? year : month;
  return {
    kind,
    key: kind === "year" ? year : start.slice(0, 7),
    start,
    end,
    label: kind === "year" ? year : `${month} ${year}`,
    name: kind === "month" && year !== today.slice(0, 4) ? `${month} ${year}` : name,
    previous: { ...periodRange(kind, prevStart), noun: kind === "year" ? "last year" : "last month" },
  };
}

/** "2026-12" or "2026" → the period, or null if it's invalid or hasn't started. */
export function parseWrappedKey(key: string, today: string): WrappedPeriod | null {
  if (/^\d{4}$/.test(key)) {
    const start = `${key}-01-01`;
    return Number(key) >= 1900 && start <= today ? build("year", start, today) : null;
  }
  if (/^\d{4}-\d{2}$/.test(key)) {
    const start = `${key}-01`;
    return isIsoDate(start) && Number(key.slice(0, 4)) >= 1900 && start <= today ? build("month", start, today) : null;
  }
  return null;
}

export function wrappedPeriod(kind: WrappedKind, anchor: string, today: string): WrappedPeriod {
  return build(kind, periodRange(kind, anchor).start, today);
}

export const wrappedHref = (period: Pick<WrappedPeriod, "key">) => `/wrapped/${period.key}`;

/**
 * Wrapped offered on Today: last month's during the first week of a month, and
 * last year's during the first two weeks of January.
 */
export function wrappedOffers(today: string): WrappedPeriod[] {
  const day = Number(today.slice(8, 10));
  const offers: WrappedPeriod[] = [];
  if (day <= 7) offers.push(wrappedPeriod("month", addDays(periodRange("month", today).start, -1), today));
  if (today.slice(5, 7) === "01" && day <= 14) offers.push(wrappedPeriod("year", `${Number(today.slice(0, 4)) - 1}-01-01`, today));
  return offers;
}

/** Days with enough logging for a period's Wrapped to be worth offering. */
export const WRAPPED_MIN_DAYS = 3;
