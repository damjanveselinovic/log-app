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
} as const;

/** An expense item as stored / sent to the server. */
export type ExpenseInput = {
  amountRsd: number;
  categoryId: number | null;
  note: string | null;
};

/** An expense item while editing (amount may still be empty). */
export type ExpenseDraft = {
  key: string;
  amountRsd: number | null;
  categoryId: number | null;
  note: string;
};

export type DayDraft = {
  fields: DayFields;
  peopleIds: number[];
  expenses: ExpenseDraft[];
};

/** A set of unsaved changes. Lists are sent whole (they replace what's stored). */
export type DayPatch = {
  fields?: Partial<DayFields>;
  peopleIds?: number[];
  expenses?: ExpenseInput[];
};

export type SaveDayInput = DayPatch & { date: string };

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export type PersonOption = { id: number; name: string; archived: boolean };
export type CategoryOption = { id: number; name: string; color: string };

export function sumExpenses(items: { amountRsd: number | null }[]): number {
  return items.reduce((total, item) => total + (item.amountRsd ?? 0), 0);
}

/** Items that are complete enough to save. */
export function toExpenseInputs(items: ExpenseDraft[]): ExpenseInput[] {
  return items
    .filter((item) => item.amountRsd !== null)
    .map((item) => ({
      amountRsd: item.amountRsd as number,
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
