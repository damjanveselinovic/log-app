/*
 * Weekly recap and insights for Stats. Pure functions over day records.
 * Insights compare two kinds of days ("gym days" vs "other days"). They describe
 * what tends to happen together in your own logs; the wording never claims that
 * one thing causes another.
 * Client-safe.
 */

import { addDays, weekdayIndex } from "./dates";
import { formatValue, type DayRecord } from "./metrics";
import type { Goals } from "./settings";

const formatDuration = (minutes: number) => formatValue({ style: "duration" }, minutes);
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const numbers = (records: DayRecord[], get: (d: DayRecord) => number | null) =>
  records.map(get).filter((v): v is number => v !== null);

// ─── Weekly recap ────────────────────────────────────────────────────────────

export type WeekStats = {
  start: string;
  end: string;
  daysLogged: number;
  gymDays: number;
  avgSteps: number | null;
  avgMood: number | null;
  /** Total spent; null when no day of the week had money filled in. */
  spent: number | null;
  topPerson: { name: string; days: number } | null;
};

export function weekStats(
  records: DayRecord[],
  start: string,
  topPerson: { label: string; value: number } | undefined,
): WeekStats {
  const end = addDays(start, 6);
  const week = records.filter((r) => r.date >= start && r.date <= end);
  const money = numbers(week, (d) => d.moneySpentRsd);
  return {
    start,
    end,
    daysLogged: week.length,
    gymDays: week.filter((d) => d.gym === true).length,
    avgSteps: mean(numbers(week, (d) => d.steps)),
    avgMood: mean(numbers(week, (d) => d.mood)),
    spent: money.length ? money.reduce((a, b) => a + b, 0) : null,
    topPerson: topPerson ? { name: topPerson.label, days: topPerson.value } : null,
  };
}

// ─── Insights ────────────────────────────────────────────────────────────────

/** Days needed on each side before a comparison is shown. */
export const MIN_DAYS_PER_SIDE = 5;

export type Insight = {
  id: string;
  /** Short headline, e.g. "Mood tends to be higher on gym days". */
  title: string;
  /** What is compared, used for the bars ("Mood (1–10)"). */
  measure: string;
  sides: [InsightSide, InsightSide];
  /** Size of the difference relative to the spread, used to rank insights. */
  strength: number;
};
export type InsightSide = { label: string; value: number; display: string; days: number };

type Comparison = {
  id: string;
  measure: string;
  /** Headline when side A is higher, and when it is lower. */
  higher: string;
  lower: string;
  value: (d: DayRecord) => number | null;
  /** Which side a day belongs to (null = neither). */
  side: (d: DayRecord) => "a" | "b" | null;
  labels: [string, string];
  /** Smallest difference worth mentioning. */
  minDiff: (a: number, b: number) => boolean;
  format: (value: number) => string;
};

const oneDecimal = (v: number) => v.toFixed(1);
const scaleDiff = (a: number, b: number) => Math.abs(a - b) >= 0.5;

function compare(records: DayRecord[], c: Comparison): Insight | null {
  const a: number[] = [];
  const b: number[] = [];
  for (const d of records) {
    const v = c.value(d);
    const s = c.side(d);
    if (v === null || s === null) continue;
    (s === "a" ? a : b).push(v);
  }
  if (a.length < MIN_DAYS_PER_SIDE || b.length < MIN_DAYS_PER_SIDE) return null;
  const ma = mean(a) as number;
  const mb = mean(b) as number;
  if (!c.minDiff(ma, mb)) return null;

  const all = [...a, ...b];
  const m = mean(all) as number;
  const sd = Math.sqrt(all.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, all.length - 1)) || 1;
  return {
    id: c.id,
    title: ma > mb ? c.higher : c.lower,
    measure: c.measure,
    sides: [
      { label: c.labels[0], value: ma, display: c.format(ma), days: a.length },
      { label: c.labels[1], value: mb, display: c.format(mb), days: b.length },
    ],
    strength: Math.abs(ma - mb) / sd,
  };
}

const WEEKDAYS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];

/** The weekday whose mood stands out most, if every weekday has enough entries. */
function moodByWeekday(records: DayRecord[]): Insight | null {
  const byDay: number[][] = WEEKDAYS.map(() => []);
  for (const d of records) if (d.mood !== null) byDay[weekdayIndex(d.date)].push(d.mood);
  if (byDay.some((list) => list.length < 3)) return null;

  const means = byDay.map((list) => mean(list) as number);
  const best = means.indexOf(Math.max(...means));
  const others = byDay.flatMap((list, i) => (i === best ? [] : list));
  const rest = mean(others) as number;
  if (means[best] - rest < 0.5) return null;

  const all = byDay.flat();
  const m = mean(all) as number;
  const sd = Math.sqrt(all.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, all.length - 1)) || 1;
  return {
    id: "mood-weekday",
    title: `Mood tends to be highest on ${WEEKDAYS[best]}`,
    measure: "Mood (1–10)",
    sides: [
      { label: WEEKDAYS[best], value: means[best], display: oneDecimal(means[best]), days: byDay[best].length },
      { label: "Other days", value: rest, display: oneDecimal(rest), days: others.length },
    ],
    strength: (means[best] - rest) / sd,
  };
}

/** Insights with enough data behind them, strongest first (at most `limit`). */
export function computeInsights(records: DayRecord[], goals: Goals, limit = 4): Insight[] {
  const screen = numbers(records, (d) => d.screenTimeMinutes).sort((x, y) => x - y);
  const screenMedian = screen.length ? screen[Math.floor(screen.length / 2)] : null;
  const sawPeople = (d: DayRecord) => (d.peopleCount > 0 ? "a" : d.chilledAtHome !== null ? "b" : null);
  const gym = (d: DayRecord) => (d.gym === true ? "a" : d.gym === false ? "b" : null);
  const steps = goals.steps.toLocaleString("en-US");

  const comparisons: Comparison[] = [
    {
      id: "mood-gym",
      measure: "Mood (1–10)",
      higher: "Mood tends to be higher on gym days",
      lower: "Mood tends to be lower on gym days",
      value: (d) => d.mood,
      side: gym,
      labels: ["Gym days", "Other days"],
      minDiff: scaleDiff,
      format: oneDecimal,
    },
    {
      id: "energy-gym",
      measure: "Energy (1–10)",
      higher: "Energy tends to be higher on gym days",
      lower: "Energy tends to be lower on gym days",
      value: (d) => d.energy,
      side: gym,
      labels: ["Gym days", "Other days"],
      minDiff: scaleDiff,
      format: oneDecimal,
    },
    {
      id: "mood-steps",
      measure: "Mood (1–10)",
      higher: `Mood tends to be higher on ${steps}-step days`,
      lower: `Mood tends to be lower on ${steps}-step days`,
      value: (d) => d.mood,
      side: (d) => (d.steps === null ? null : d.steps >= goals.steps ? "a" : "b"),
      labels: [`${steps}+ steps`, "Fewer steps"],
      minDiff: scaleDiff,
      format: oneDecimal,
    },
    {
      id: "mood-people",
      measure: "Mood (1–10)",
      higher: "Mood tends to be higher on days you see people",
      lower: "Mood tends to be lower on days you see people",
      value: (d) => d.mood,
      side: sawPeople,
      labels: ["Saw someone", "Saw no one"],
      minDiff: scaleDiff,
      format: oneDecimal,
    },
    {
      id: "energy-coffee",
      measure: "Energy (1–10)",
      higher: "Energy tends to be higher on days with coffee",
      lower: "Energy tends to be lower on days with coffee",
      value: (d) => d.energy,
      side: (d) => (d.coffeeCups === null ? null : d.coffeeCups > 0 ? "a" : "b"),
      labels: ["With coffee", "No coffee"],
      minDiff: scaleDiff,
      format: oneDecimal,
    },
    ...(screenMedian !== null
      ? [
          {
            id: "mood-screen",
            measure: "Mood (1–10)",
            higher: "Mood tends to be higher on days with more screen time",
            lower: "Mood tends to be lower on days with more screen time",
            value: (d: DayRecord) => d.mood,
            side: (d: DayRecord) =>
              d.screenTimeMinutes === null ? null : d.screenTimeMinutes > screenMedian ? ("a" as const) : ("b" as const),
            labels: [`Over ${formatDuration(screenMedian)}`, `${formatDuration(screenMedian)} or less`] as [string, string],
            minDiff: scaleDiff,
            format: oneDecimal,
          },
        ]
      : []),
    {
      id: "money-people",
      measure: "Money spent per day",
      higher: "You tend to spend more on days you see people",
      lower: "You tend to spend less on days you see people",
      value: (d) => d.moneySpentRsd,
      side: sawPeople,
      labels: ["Saw someone", "Saw no one"],
      // At least 500 RSD and a quarter apart, so small noise isn't reported.
      minDiff: (a, b) => Math.abs(a - b) >= 500 && Math.abs(a - b) >= 0.25 * Math.max(a, b),
      format: (v) => formatValue({ style: "rsd" }, Math.round(v)),
    },
  ];

  return [...comparisons.map((c) => compare(records, c)), moodByWeekday(records)]
    .filter((i): i is Insight => i !== null)
    .sort((x, y) => y.strength - x.strength)
    .slice(0, limit);
}
