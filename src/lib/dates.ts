/*
 * All app dates are plain "YYYY-MM-DD" strings for a *logical* day in Europe/Belgrade.
 * A logical day runs from 03:00 to 03:00, so anything logged before 3am
 * belongs to the previous day.
 */

export const APP_TIME_ZONE = "Europe/Belgrade";
export const DAY_START_HOUR = 3;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const belgradeParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

/** The logical date ("YYYY-MM-DD") for a moment in time. Defaults to now. */
export function logicalDate(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    belgradeParts.formatToParts(now).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  const calendarDate = `${parts.year}-${parts.month}-${parts.day}`;
  // Uses the Belgrade wall-clock hour, so DST changes are handled correctly.
  return Number(parts.hour) < DAY_START_HOUR ? addDays(calendarDate, -1) : calendarDate;
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function toUtcDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: string, amount: number): string {
  const dt = toUtcDate(iso);
  dt.setUTCDate(dt.getUTCDate() + amount);
  return dt.toISOString().slice(0, 10);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((toUtcDate(b).getTime() - toUtcDate(a).getTime()) / 86_400_000);
}

const longFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const longFormatWithYear = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// ─── Periods (weeks start on Monday) ─────────────────────────────────────────

export type Period = "day" | "week" | "month" | "year";

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(iso: string): number {
  return (toUtcDate(iso).getUTCDay() + 6) % 7;
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

/** First and last day (inclusive) of the period containing `anchor`. */
export function periodRange(period: Period, anchor: string): { start: string; end: string } {
  const [y, m] = anchor.split("-").map(Number);
  switch (period) {
    case "day":
      return { start: anchor, end: anchor };
    case "week": {
      const start = addDays(anchor, -weekdayIndex(anchor));
      return { start, end: addDays(start, 6) };
    }
    case "month":
      return {
        start: `${anchor.slice(0, 7)}-01`,
        end: `${anchor.slice(0, 7)}-${String(daysInMonth(y, m)).padStart(2, "0")}`,
      };
    case "year":
      return { start: `${y}-01-01`, end: `${y}-12-31` };
  }
}

/** The start of the period `n` periods away from the one containing `anchor`. */
export function shiftPeriod(period: Period, anchor: string, n: number): string {
  const { start } = periodRange(period, anchor);
  const [y, m] = start.split("-").map(Number);
  switch (period) {
    case "day":
      return addDays(start, n);
    case "week":
      return addDays(start, 7 * n);
    case "month": {
      const dt = new Date(Date.UTC(y, m - 1 + n, 1));
      return dt.toISOString().slice(0, 10);
    }
    case "year":
      return `${y + n}-01-01`;
  }
}

/** Every date from start to end, inclusive. */
export function eachDay(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

const monthYearFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const dayMonthFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayMonthLongFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const monthShortFormat = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const weekdayShortFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

export function periodLabel(period: Period, anchor: string, today: string): string {
  const { start, end } = periodRange(period, anchor);
  switch (period) {
    case "day":
      return formatLongDate(anchor, today);
    case "week": {
      const sameYear = start.slice(0, 4) === end.slice(0, 4);
      const endLabel = dayMonthFormat.format(toUtcDate(end));
      return `${dayMonthFormat.format(toUtcDate(start))} – ${endLabel}${sameYear && end.slice(0, 4) === today.slice(0, 4) ? "" : ` ${end.slice(0, 4)}`}`;
    }
    case "month":
      return monthYearFormat.format(toUtcDate(start));
    case "year":
      return start.slice(0, 4);
  }
}

/** "Dec" */
/** "31 December" */
export function formatDayMonthLong(iso: string): string {
  return dayMonthLongFormat.format(toUtcDate(iso));
}

export function formatMonthShort(iso: string): string {
  return monthShortFormat.format(toUtcDate(iso));
}

/** "Mon" */
export function formatWeekdayShort(iso: string): string {
  return weekdayShortFormat.format(toUtcDate(iso));
}

/** "3 Dec" */
export function formatDayMonth(iso: string): string {
  return dayMonthFormat.format(toUtcDate(iso));
}

const shortFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const shortFormatWithYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "Today", "Yesterday", or "28 Dec" (with the year when it isn't the current one). */
export function formatDayTitle(iso: string, today: string): string {
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return (sameYear ? shortFormat : shortFormatWithYear).format(toUtcDate(iso));
}

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: APP_TIME_ZONE,
});

/** "08:15" in Belgrade time, for a timestamp. */
export function formatTime(timestamp: string | Date): string {
  return timeFormat.format(new Date(timestamp));
}

/** "Thursday, 31 December" (adds the year when it isn't the current one). */
export function formatLongDate(iso: string, today: string = logicalDate()): string {
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return (sameYear ? longFormat : longFormatWithYear).format(toUtcDate(iso));
}
