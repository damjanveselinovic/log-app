/*
 * Pure statistics over DayRecords: totals, averages, streaks, chart series.
 * No I/O, so it can be tested directly.
 */
import { addDays, eachDay, formatMonthShort, type Period } from "./dates";
import type { DayRecord, Metric, MetricValue } from "./metrics";

export type RecordMap = Map<string, DayRecord>;

export function toRecordMap(records: DayRecord[]): RecordMap {
  return new Map(records.map((r) => [r.date, r]));
}

export function valueOn(metric: Metric, records: RecordMap, date: string): MetricValue {
  const record = records.get(date);
  return record ? metric.get(record) : null;
}

// ─── Summary for a period ────────────────────────────────────────────────────

export type MetricSummary = {
  /** Days in the period with a value. */
  logged: number;
  /** Days in the period up to today (the denominator for "x of n days"). */
  elapsed: number;
  /** boolean / text: days answered yes (or written). */
  yes: number;
  /** numeric: sum of values, mean per logged day, and the highest day. */
  total: number;
  average: number | null;
  max: { value: number; date: string } | null;
};

export function summarize(metric: Metric, records: RecordMap, dates: string[], today: string): MetricSummary {
  let logged = 0;
  let yes = 0;
  let total = 0;
  let max: MetricSummary["max"] = null;
  let elapsed = 0;

  for (const date of dates) {
    if (date > today) continue;
    elapsed++;
    const v = valueOn(metric, records, date);
    if (v === null) continue;
    logged++;
    if (typeof v === "boolean") {
      if (v) yes++;
    } else {
      total += v;
      if (!max || v > max.value) max = { value: v, date };
    }
  }

  const numeric = metric.kind !== "boolean" && metric.kind !== "text";
  return {
    logged,
    elapsed,
    yes,
    total,
    average: numeric && logged ? total / logged : null,
    max,
  };
}

// ─── Streaks (all-time) ──────────────────────────────────────────────────────

export type Streaks = { current: number; best: number };

/**
 * Consecutive days passing `test`. The current streak counts back from today; if
 * today isn't filled in yet it starts from yesterday, so an unfinished day doesn't
 * break it.
 */
export function computeStreaks(
  test: (value: MetricValue) => boolean,
  get: (date: string) => MetricValue,
  firstDate: string | null,
  today: string,
): Streaks {
  if (!firstDate) return { current: 0, best: 0 };

  let current = 0;
  let d = get(today) === null ? addDays(today, -1) : today;
  while (d >= firstDate && test(get(d))) {
    current++;
    d = addDays(d, -1);
  }

  let best = 0;
  let run = 0;
  for (const date of eachDay(firstDate, today)) {
    if (test(get(date))) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return { current, best: Math.max(best, current) };
}

export function metricStreaks(metric: Metric, records: RecordMap, firstDate: string | null, today: string): Streaks | null {
  if (!metric.streak) return null;
  return computeStreaks(metric.streak.test, (date) => valueOn(metric, records, date), firstDate, today);
}

/** True when any metric has a value that day. */
export function isLogged(metrics: Metric[], record: DayRecord | undefined): boolean {
  return !!record && metrics.some((m) => m.get(record) !== null);
}

// ─── Chart series ────────────────────────────────────────────────────────────

export type SeriesPoint = { key: string; label: string; value: number | null };

/**
 * Week and month: one point per day. Year: one point per month, aggregated like
 * the metric (total or average; yes-count for boolean / text).
 */
export function chartSeries(
  metric: Metric,
  records: RecordMap,
  period: Exclude<Period, "day">,
  dates: string[],
  today: string,
): SeriesPoint[] {
  const countable = metric.kind === "boolean" || metric.kind === "text";

  if (period !== "year") {
    return dates.map((date) => {
      const v = date > today ? null : valueOn(metric, records, date);
      return {
        key: date,
        label: date,
        value: v === null ? null : typeof v === "boolean" ? (v ? 1 : 0) : v,
      };
    });
  }

  const byMonth = new Map<string, string[]>();
  for (const date of dates) {
    const month = date.slice(0, 7);
    byMonth.set(month, [...(byMonth.get(month) ?? []), date]);
  }
  return [...byMonth.entries()].map(([month, monthDates]) => {
    const s = summarize(metric, records, monthDates, today);
    const value = s.logged === 0 ? null : countable ? s.yes : metric.aggregate === "sum" ? s.total : s.average;
    return { key: month, label: formatMonthShort(`${month}-01`), value };
  });
}
