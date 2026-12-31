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
