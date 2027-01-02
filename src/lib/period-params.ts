import { isIsoDate, periodRange, type Period } from "./dates";

type Param = string | string[] | undefined;

const first = (p: Param) => (Array.isArray(p) ? p[0] : p);

/** Reads ?view= / ?range= safely, falling back to a default. */
export function parsePeriod<T extends Period>(param: Param, allowed: readonly T[], fallback: T): T {
  const value = first(param);
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * Reads ?date=, normalised to the start of its period and never after `max`
 * (today, unless the caller allows later dates, e.g. up to an upcoming trip).
 */
export function parseAnchor(param: Param, period: Period, today: string, max: string = today): string {
  const value = first(param);
  const date = isIsoDate(value) && value <= (max > today ? max : today) ? value : today;
  return period === "day" ? date : periodRange(period, date).start;
}

export function periodHref(basePath: string, period: Period, anchor: string, today: string): string {
  const isCurrent = periodRange(period, today).start === periodRange(period, anchor).start;
  const params = new URLSearchParams({ view: period });
  if (!isCurrent) params.set("date", anchor);
  return `${basePath}?${params}`;
}
