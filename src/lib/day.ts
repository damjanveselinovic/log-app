/*
 * Shared (client + server) types for editing a day.
 * NULL always means "not filled in".
 */

export type DayFields = {
  gym: boolean | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  mood: number | null;
  energy: number | null;
  coffeeCups: number | null;
  moneySpentRsd: number | null;
  /** The total as entered in euros on a trip (moneySpentRsd is then its dinar value). */
  moneySpentEur: number | null;
  chilledAtHome: boolean | null;
  steps: number | null;
  screenTimeMinutes: number | null;
  memoryText: string | null;
};

export const EMPTY_FIELDS: DayFields = {
  gym: null,
  calories: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  mood: null,
  energy: null,
  coffeeCups: null,
  moneySpentRsd: null,
  moneySpentEur: null,
  chilledAtHome: null,
  steps: null,
  screenTimeMinutes: null,
  memoryText: null,
};

/** Upper bounds, shared by inputs (client) and validation (server). */
export const LIMITS = {
  calories: 20_000,
  macroG: 2_000,
  coffeeCups: 30,
  moneyRsd: 100_000_000,
  steps: 200_000,
  screenTimeMinutes: 1_440,
  memoryText: 10_000,
  expenseNote: 200,
  expenseItems: 100,
  personName: 60,
  exerciseName: 60,
  workoutExercises: 30,
  workoutSets: 30,
  reps: 1_000,
  weightKg: 1_000,
  trackerName: 40,
  trackerUnit: 12,
  trackerText: 2_000,
  trackerNumber: 1_000_000_000,
  trackerOptions: 30,
  optionLabel: 40,
  categoryName: 40,
} as const;

// ─── Gym ─────────────────────────────────────────────────────────────────────

export type SetInput = { reps: number | null; weightKg: number | null };
/** One exercise of a workout as stored / sent to the server. */
export type WorkoutInput = { exerciseId: number; sets: SetInput[] };

export type SetDraft = SetInput & { key: string };
export type WorkoutExerciseDraft = { key: string; exerciseId: number; sets: SetDraft[] };

export type ExerciseOption = {
  id: number;
  name: string;
  archived: boolean;
  /** The most recent earlier workout with this exercise, for the "last time" hint. */
  last: { date: string; sets: SetInput[] } | null;
};

/** Sets with at least one number are saved; blank rows stay in the editor only. */
export function toWorkoutInputs(workout: WorkoutExerciseDraft[]): WorkoutInput[] {
  return workout.map((ex) => ({
    exerciseId: ex.exerciseId,
    sets: ex.sets
      .filter((s) => s.reps !== null || s.weightKg !== null)
      .map(({ reps, weightKg }) => ({ reps, weightKg })),
  }));
}

const kg = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
export const formatKg = (value: number) => `${kg.format(value)} kg`;

/** "8 × 60 kg", "8 reps", "60 kg". */
export function formatSet(set: SetInput): string {
  if (set.reps !== null && set.weightKg !== null) return `${set.reps} × ${formatKg(set.weightKg)}`;
  if (set.reps !== null) return `${set.reps} reps`;
  if (set.weightKg !== null) return formatKg(set.weightKg);
  return "–";
}

/** "3 exercises · 11 sets", or null for an empty workout. */
export function workoutSummary(workout: { sets: SetInput[] }[]): string | null {
  if (!workout.length) return null;
  const sets = workout.reduce(
    (n, ex) => n + ex.sets.filter((s) => s.reps !== null || s.weightKg !== null).length,
    0,
  );
  const exercises = `${workout.length} ${workout.length === 1 ? "exercise" : "exercises"}`;
  return sets ? `${exercises} · ${sets} ${sets === 1 ? "set" : "sets"}` : exercises;
}

// ─── Custom trackers ─────────────────────────────────────────────────────────

export type TrackerType = "boolean" | "number" | "scale" | "multi_select" | "text";
/** boolean → yes/no, number/scale → number, text → string, multi_select → option ids. */
export type TrackerValue = boolean | number | string | number[];

/** A custom tracker as the client sees it (Today, Calendar, Stats, Settings). */
export type TrackerDef = {
  id: number;
  name: string;
  type: TrackerType;
  unit: string | null;
  goal: number | null;
  /** A HueName from the chart palette. */
  color: string;
  archived: boolean;
  options: { id: number; label: string; archived: boolean }[];
};

/** Colors offered for expense categories (the seeded ones use these). */
export const CATEGORY_COLORS = [
  "#FF9F0A",
  "#30D158",
  "#AC8E68",
  "#BF5AF2",
  "#64D2FF",
  "#FF375F",
  "#0A84FF",
  "#FF453A",
  "#8E8E93",
] as const;

export const TRACKER_TYPES: { value: TrackerType; label: string; hint: string }[] = [
  { value: "boolean", label: "Yes / no", hint: "Did it happen today?" },
  { value: "number", label: "Number", hint: "An amount, with an optional unit and goal" },
  { value: "scale", label: "1–10", hint: "A rating, like mood" },
  { value: "multi_select", label: "Multiple choice", hint: "Pick any of your own options" },
  { value: "text", label: "Text", hint: "A short note" },
];

/** An expense item as stored / sent to the server. */
export type ExpenseInput = {
  amountRsd: number;
  /** Set when entered in euros on a trip; amountRsd is then its dinar value. */
  amountEur: number | null;
  categoryId: number | null;
  note: string | null;
};

/** An expense item while editing (amount may still be empty). */
export type ExpenseDraft = {
  key: string;
  amountRsd: number | null;
  amountEur: number | null;
  categoryId: number | null;
  note: string;
};

export type DayDraft = {
  fields: DayFields;
  peopleIds: number[];
  expenses: ExpenseDraft[];
  workout: WorkoutExerciseDraft[];
  /** Custom tracker values by tracker id; a missing id means "not filled in". */
  trackers: Record<string, TrackerValue>;
};

/**
 * A set of unsaved changes. Lists are sent whole (they replace what's stored);
 * tracker values are per tracker, and null clears one.
 */
export type DayPatch = {
  fields?: Partial<DayFields>;
  peopleIds?: number[];
  expenses?: ExpenseInput[];
  workout?: WorkoutInput[];
  trackers?: Record<string, TrackerValue | null>;
};

export type SaveDayInput = DayPatch & { date: string };

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export type PersonOption = { id: number; name: string; archived: boolean };
export type CategoryOption = { id: number; name: string; color: string };

export function sumExpenses(items: { amountRsd: number | null }[]): number {
  return items.reduce((total, item) => total + (item.amountRsd ?? 0), 0);
}

/** The euro total of items, or null unless every item was entered in euros. */
export function sumExpensesEur(items: { amountEur: number | null }[]): number | null {
  if (!items.length || items.some((item) => item.amountEur === null)) return null;
  return Math.round(items.reduce((total, item) => total + (item.amountEur ?? 0) * 100, 0)) / 100;
}

/** Items that are complete enough to save. */
export function toExpenseInputs(items: ExpenseDraft[]): ExpenseInput[] {
  return items
    .filter((item) => item.amountRsd !== null)
    .map((item) => ({
      amountRsd: item.amountRsd as number,
      amountEur: item.amountEur,
      categoryId: item.categoryId,
      note: item.note.trim() || null,
    }));
}

const nutritionNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "2,300 kcal · P 140 · C 250 · F 70" with only the filled parts, or null when none are. */
export function nutritionSummary(n: {
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}): string | null {
  const parts = [
    n.calories !== null && `${nutritionNumber.format(n.calories)} kcal`,
    n.proteinG !== null && `P ${nutritionNumber.format(n.proteinG)}`,
    n.carbsG !== null && `C ${nutritionNumber.format(n.carbsG)}`,
    n.fatG !== null && `F ${nutritionNumber.format(n.fatG)}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

const rsd = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export function formatRsd(amount: number): string {
  return `${rsd.format(amount)} RSD`;
}
