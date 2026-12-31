/*
 * The metric registry: one list describing everything that can be charted.
 * Calendar and Stats only loop over this list, so a new metric (or, in phase 4,
 * a custom tracker) shows up everywhere by being added here.
 * Client-safe: no server imports.
 */

import type { TrackerDef, TrackerType } from "./day";
import { DEFAULT_GOALS, type Goals } from "./settings";

/** The validated categorical palette, in its fixed order (tokens.css defines each per theme). */
export const HUES = ["blue", "orange", "aqua", "yellow", "magenta", "green", "violet", "red"] as const;
export type HueName = (typeof HUES)[number];

export const isHueName = (value: string): value is HueName => (HUES as readonly string[]).includes(value);

/** CSS color for a hue (defined per theme in tokens.css). */
export const hueVar = (hue: HueName) => `var(--hue-${hue})`;

export type MetricKind =
  | "boolean" // yes / no
  | "scale" // 1–10
  | "count" // whole numbers where 0 means "none" (coffee, people)
  | "number" // amounts (calories, steps, money…)
  | "text"; // written something (memory) → logged or not

/** A day's value for one metric. Text metrics are reduced to "has text". */
export type MetricValue = number | boolean | null;

export type ValueFormat =
  | { style: "int"; unit?: string }
  | { style: "decimal"; unit?: string }
  | { style: "rsd" }
  | { style: "duration" };

/** Compact per-day record used by Calendar and Stats (serializable). */
export type DayRecord = {
  date: string;
  gym: boolean | null;
  mood: number | null;
  energy: number | null;
  coffeeCups: number | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  moneySpentRsd: number | null;
  chilledAtHome: boolean | null;
  steps: number | null;
  screenTimeMinutes: number | null;
  peopleCount: number;
  /** Memory text written or at least one photo. */
  hasMemory: boolean;
  memoryWritten: boolean;
  photoCount: number;
  /**
   * Custom tracker values by tracker id: yes/no, a number, the count of options
   * picked (multiple choice) or true for written text. Missing = not filled in.
   */
  trackers: Record<string, MetricValue>;
};

export type Metric = {
  id: string;
  label: string;
  group: string;
  kind: MetricKind;
  hue: HueName;
  format: ValueFormat;
  /** How a period is summarised: total (money, coffee) or daily average (mood, steps). */
  aggregate: "sum" | "avg";
  /** Target value: full intensity in calendars and the bar for the streak, if `streak.test` uses it. */
  goal?: number;
  /** Value that counts as full intensity when there is no goal. Default: the period's max. */
  fullAt?: number;
  streak?: { label: string; test: (value: MetricValue) => boolean };
  get: (day: DayRecord) => MetricValue;
  /** Set for custom trackers. */
  tracker?: { id: number; type: TrackerType };
};

export const GROUPS = [
  "Wellbeing",
  "Habits",
  "Nutrition",
  "Money",
  "Social",
  "Activity",
  "Trackers",
  "Memory",
] as const;

const logged = (v: MetricValue) => v !== null;

/** "10k-step days in a row" for a 10,000 goal; "7,500-step days" otherwise. */
function stepStreak(goal: number): NonNullable<Metric["streak"]> {
  const short = goal % 1000 === 0 ? `${goal / 1000}k` : goal.toLocaleString("en-US");
  return { label: `${short}-step days in a row`, test: (v) => typeof v === "number" && v >= goal };
}

export const BUILT_IN_METRICS: Metric[] = [
  {
    id: "mood",
    label: "Mood",
    group: "Wellbeing",
    kind: "scale",
    hue: "violet",
    format: { style: "decimal" },
    aggregate: "avg",
    streak: { label: "Logged in a row", test: logged },
    get: (d) => d.mood,
  },
  {
    id: "energy",
    label: "Energy",
    group: "Wellbeing",
    kind: "scale",
    hue: "violet",
    format: { style: "decimal" },
    aggregate: "avg",
    get: (d) => d.energy,
  },
  {
    id: "gym",
    label: "Gym",
    group: "Habits",
    kind: "boolean",
    hue: "orange",
    format: { style: "int" },
    aggregate: "sum",
    streak: { label: "Gym days in a row", test: (v) => v === true },
    get: (d) => d.gym,
  },
  {
    id: "coffee",
    label: "Coffee",
    group: "Habits",
    kind: "count",
    hue: "orange",
    format: { style: "int", unit: "cups" },
    aggregate: "sum",
    fullAt: 4,
    streak: { label: "Coffee-free days in a row", test: (v) => v === 0 },
    get: (d) => d.coffeeCups,
  },
  {
    id: "calories",
    label: "Calories",
    group: "Nutrition",
    kind: "number",
    hue: "aqua",
    format: { style: "int", unit: "kcal" },
    aggregate: "avg",
    get: (d) => d.calories,
  },
  {
    id: "protein",
    label: "Protein",
    group: "Nutrition",
    kind: "number",
    hue: "aqua",
    format: { style: "int", unit: "g" },
    aggregate: "avg",
    get: (d) => d.proteinG,
  },
  {
    id: "carbs",
    label: "Carbs",
    group: "Nutrition",
    kind: "number",
    hue: "aqua",
    format: { style: "int", unit: "g" },
    aggregate: "avg",
    get: (d) => d.carbsG,
  },
  {
    id: "fat",
    label: "Fat",
    group: "Nutrition",
    kind: "number",
    hue: "aqua",
    format: { style: "int", unit: "g" },
    aggregate: "avg",
    get: (d) => d.fatG,
  },
  {
    id: "money",
    label: "Money spent",
    group: "Money",
    kind: "number",
    hue: "green",
    format: { style: "rsd" },
    aggregate: "sum",
    streak: { label: "No-spend days in a row", test: (v) => v === 0 },
    get: (d) => d.moneySpentRsd,
  },
  {
    id: "people",
    label: "People seen",
    group: "Social",
    kind: "count",
    hue: "magenta",
    format: { style: "int", unit: "people" },
    aggregate: "avg",
    fullAt: 4,
    // Someone picked → that count. Nobody picked but "chilled at home" answered → 0.
    get: (d) => (d.peopleCount > 0 ? d.peopleCount : d.chilledAtHome !== null ? 0 : null),
  },
  {
    id: "home",
    label: "Chilled at home",
    group: "Social",
    kind: "boolean",
    hue: "magenta",
    format: { style: "int" },
    aggregate: "sum",
    get: (d) => d.chilledAtHome,
  },
  {
    id: "steps",
    label: "Steps",
    group: "Activity",
    kind: "number",
    hue: "blue",
    format: { style: "int" },
    aggregate: "avg",
    goal: DEFAULT_GOALS.steps,
    streak: stepStreak(DEFAULT_GOALS.steps),
    get: (d) => d.steps,
  },
  {
    id: "screen",
    label: "Screen time",
    group: "Activity",
    kind: "number",
    hue: "blue",
    format: { style: "duration" },
    aggregate: "avg",
    get: (d) => d.screenTimeMinutes,
  },
  {
    id: "memory",
    label: "Memory",
    group: "Memory",
    kind: "text",
    hue: "yellow",
    format: { style: "int" },
    aggregate: "sum",
    streak: { label: "Days written in a row", test: (v) => v === true },
    get: (d) => (d.hasMemory ? true : null),
  },
];

/** A custom tracker as a metric, so Calendar and Stats treat it like a built-in one. */
export function trackerMetric(t: TrackerDef): Metric {
  const hue = isHueName(t.color) ? t.color : "blue";
  const get = (d: DayRecord) => d.trackers[String(t.id)] ?? null;
  const base = { id: `tracker-${t.id}`, label: t.name, group: "Trackers", hue, get, tracker: { id: t.id, type: t.type } };

  switch (t.type) {
    case "boolean":
      return {
        ...base,
        kind: "boolean",
        format: { style: "int" },
        aggregate: "sum",
        streak: { label: "Yes in a row", test: (v) => v === true },
      };
    case "scale":
      return {
        ...base,
        kind: "scale",
        format: { style: "decimal" },
        aggregate: "avg",
        streak: { label: "Logged in a row", test: logged },
      };
    case "number":
      return {
        ...base,
        kind: "number",
        format: { style: "decimal", unit: t.unit ?? undefined },
        aggregate: "avg",
        goal: t.goal ?? undefined,
        streak: t.goal
          ? { label: "Goal reached in a row", test: (v) => typeof v === "number" && v >= (t.goal as number) }
          : { label: "Logged in a row", test: logged },
      };
    case "multi_select":
      return {
        ...base,
        kind: "count",
        format: { style: "decimal", unit: "picked" },
        aggregate: "avg",
        fullAt: Math.max(1, Math.min(4, t.options.filter((o) => !o.archived).length)),
        streak: { label: "Logged in a row", test: logged },
      };
    case "text":
      return {
        ...base,
        kind: "text",
        format: { style: "int" },
        aggregate: "sum",
        streak: { label: "Written in a row", test: (v) => v === true },
      };
  }
}

/** All metrics in display order: built-in ones (with your goals), then active custom trackers. */
export function getMetrics(trackers: TrackerDef[] = [], goals: Goals = DEFAULT_GOALS): Metric[] {
  const builtIn = BUILT_IN_METRICS.map((m) =>
    m.id === "steps" ? { ...m, goal: goals.steps, streak: stepStreak(goals.steps) } : m,
  );
  return [...builtIn, ...trackers.filter((t) => !t.archived).map(trackerMetric)];
}

/** Metrics grouped for display (one swipeable card per group), in GROUPS order. */
export function groupMetrics(metrics: Metric[]): { group: string; metrics: Metric[] }[] {
  const order = [...GROUPS, ...new Set(metrics.map((m) => m.group))].filter((g, i, all) => all.indexOf(g) === i);
  return order
    .map((group) => ({ group, metrics: metrics.filter((m) => m.group === group) }))
    .filter((g) => g.metrics.length > 0);
}

// ─── Formatting ──────────────────────────────────────────────────────────────

const intFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/**
 * A value split into number and unit, for big-number tiles that show the unit
 * in the caption: { value: "2,300", unit: "kcal" }. Durations keep their h/m inline.
 */
export function formatParts(
  format: ValueFormat,
  value: number,
  { compact = false } = {},
): { value: string; unit?: string } {
  const whole = () => (compact ? compactFormat.format(value) : intFormat.format(Math.round(value)));
  switch (format.style) {
    case "rsd":
      return { value: whole(), unit: "RSD" };
    case "duration": {
      const total = Math.round(value);
      const h = Math.floor(total / 60);
      const m = total % 60;
      return { value: h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m` };
    }
    case "decimal":
      return { value: decimalFormat.format(value), unit: format.unit };
    case "int":
      return { value: whole(), unit: format.unit };
  }
}

export function formatValue(format: ValueFormat, value: number, options: { compact?: boolean } = {}): string {
  const { value: number, unit } = formatParts(format, value, options);
  return unit ? `${number} ${unit}` : number;
}

/** A day's value as text: "Yes", "No", "7", "2 cups", "Written", "–". */
export function formatMetricValue(metric: Pick<Metric, "kind" | "format">, value: MetricValue): string {
  if (value === null) return "–";
  if (typeof value === "boolean") {
    if (metric.kind === "text") return value ? "Written" : "–";
    return value ? "Yes" : "No";
  }
  return formatValue(metric.format, value);
}

// ─── Calendar intensity ──────────────────────────────────────────────────────

/** What a calendar square shows: hollow (not filled in), gray ("no" / zero), or a level 1–4. */
export type CellState = "empty" | "no" | 1 | 2 | 3 | 4;

/** The value that maps to full intensity for this metric over a set of days. */
export function intensityReference(metric: Metric, values: MetricValue[]): number {
  if (metric.goal) return metric.goal;
  if (metric.fullAt) return metric.fullAt;
  const max = Math.max(0, ...values.filter((v): v is number => typeof v === "number"));
  return max || 1;
}

export function cellState(metric: Metric, value: MetricValue, reference: number): CellState {
  if (value === null) return "empty";
  if (typeof value === "boolean") return value ? 4 : "no";
  if (metric.kind === "scale") return Math.min(4, Math.max(1, Math.ceil(value / 2.5))) as CellState;
  if (value <= 0) return "no";
  const ratio = value / reference;
  return ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 3 : 4;
}
