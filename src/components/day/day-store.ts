import {
  sumExpenses,
  sumExpensesEur,
  toExpenseInputs,
  toWorkoutInputs,
  type ActionResult,
  type DayDraft,
  type DayFields,
  type DayPatch,
  type ExpenseDraft,
  type SaveDayInput,
  type TrackerValue,
  type WorkoutExerciseDraft,
} from "@/lib/day";

/*
 * Client-side store for one day's editor.
 *
 * - Edits update the draft immediately, and are merged into a pending patch.
 * - The pending patch is saved after a short debounce, one request at a time;
 *   edits made while a save is in flight go into the next one.
 * - A failed save keeps the patch (newer edits win), shows an error and retries
 *   on demand, when the connection returns, or on the next edit.
 * - The pending patch is mirrored to localStorage, so unsaved input survives
 *   closing the app; it is restored and re-sent on the next visit.
 */

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export type DayState = {
  draft: DayDraft;
  status: SaveStatus;
  error: string | null;
  /** Bumped on every successful save (re-triggers the "Saved" indicator). */
  savedAt: number;
};

export const DEBOUNCE = { tap: 350, typing: 800 } as const;

const STORAGE_PREFIX = "log:unsaved:";

let keyCounter = 0;
/** A unique React key for a row created on this device (expense item, exercise, set). */
export function newKey(): string {
  keyCounter += 1;
  return `new-${Date.now().toString(36)}-${keyCounter}`;
}
export const newExpenseKey = newKey;

function mergePatch(older: DayPatch, newer: DayPatch): DayPatch {
  const merged: DayPatch = {};
  if (older.fields || newer.fields) merged.fields = { ...older.fields, ...newer.fields };
  const peopleIds = newer.peopleIds ?? older.peopleIds;
  if (peopleIds) merged.peopleIds = peopleIds;
  const expenses = newer.expenses ?? older.expenses;
  if (expenses) merged.expenses = expenses;
  const workout = newer.workout ?? older.workout;
  if (workout) merged.workout = workout;
  if (older.trackers || newer.trackers) merged.trackers = { ...older.trackers, ...newer.trackers };
  return merged;
}

function isEmptyPatch(patch: DayPatch): boolean {
  return (
    (!patch.fields || Object.keys(patch.fields).length === 0) &&
    !patch.peopleIds &&
    !patch.expenses &&
    !patch.workout &&
    (!patch.trackers || Object.keys(patch.trackers).length === 0)
  );
}

function applyTrackers(
  current: Record<string, TrackerValue>,
  changes: Record<string, TrackerValue | null>,
): Record<string, TrackerValue> {
  const next = { ...current };
  for (const [id, value] of Object.entries(changes)) {
    if (value === null) delete next[id];
    else next[id] = value;
  }
  return next;
}

function applyPatch(draft: DayDraft, patch: DayPatch): DayDraft {
  return {
    fields: { ...draft.fields, ...patch.fields },
    peopleIds: patch.peopleIds ?? draft.peopleIds,
    expenses: patch.expenses
      ? patch.expenses.map((e) => ({
          key: newExpenseKey(),
          amountRsd: e.amountRsd,
          // Unsaved changes stored before euro amounts existed have none.
          amountEur: e.amountEur ?? null,
          categoryId: e.categoryId,
          note: e.note ?? "",
        }))
      : draft.expenses,
    workout: patch.workout
      ? patch.workout.map((ex) => ({
          key: newKey(),
          exerciseId: ex.exerciseId,
          sets: ex.sets.map((s) => ({ key: newKey(), ...s })),
        }))
      : draft.workout,
    trackers: patch.trackers ? applyTrackers(draft.trackers, patch.trackers) : draft.trackers,
  };
}

type Sender = (input: SaveDayInput) => Promise<ActionResult>;

export class DayStore {
  private state: DayState;
  private readonly serverState: DayState;
  private pending: DayPatch = {};
  /** The patch currently being sent, if any. */
  private sending: DayPatch | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly date: string,
    initial: DayDraft,
    private readonly send: Sender,
  ) {
    this.serverState = { draft: initial, status: "idle", error: null, savedAt: 0 };
    this.state = this.serverState;
  }

  // ── useSyncExternalStore API ──
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.state;
  getServerSnapshot = () => this.serverState;

  private setState(next: Partial<DayState>) {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((l) => l());
  }

  // ── Edits ──
  setFields(fields: Partial<DayFields>, delay: number = DEBOUNCE.tap) {
    this.setState({ draft: { ...this.state.draft, fields: { ...this.state.draft.fields, ...fields } } });
    this.queue({ fields }, delay);
  }

  setPeople(peopleIds: number[]) {
    this.setState({ draft: { ...this.state.draft, peopleIds } });
    this.queue({ peopleIds }, DEBOUNCE.tap);
  }

  setExpenses(expenses: ExpenseDraft[], delay: number = DEBOUNCE.typing) {
    const inputs = toExpenseInputs(expenses);
    const hadItems = toExpenseInputs(this.state.draft.expenses).length > 0;

    if (!inputs.length && !hadItems) {
      // Only blank items so far: nothing to save yet, and a typed total stays as it is.
      this.setState({ draft: { ...this.state.draft, expenses } });
      return;
    }

    // With items, the total is their sum. Removing the last item clears the total.
    // On a trip, the euro total too (when every item is in euros).
    const moneySpentRsd = inputs.length ? sumExpenses(inputs) : null;
    const moneySpentEur = sumExpensesEur(inputs);
    this.setState({
      draft: { ...this.state.draft, expenses, fields: { ...this.state.draft.fields, moneySpentRsd, moneySpentEur } },
    });
    this.queue({ expenses: inputs, fields: { moneySpentRsd, moneySpentEur } }, delay);
  }

  /** Replaces the workout. Adding the first exercise also answers "Gym" with yes. */
  setWorkout(workout: WorkoutExerciseDraft[], delay: number = DEBOUNCE.typing) {
    const { draft } = this.state;
    const answerGym = workout.length > 0 && draft.fields.gym === null;
    this.setState({
      draft: { ...draft, workout, fields: answerGym ? { ...draft.fields, gym: true } : draft.fields },
    });
    this.queue({ workout: toWorkoutInputs(workout), ...(answerGym && { fields: { gym: true } }) }, delay);
  }

  /** Sets one custom tracker's value; null clears it. */
  setTracker(id: number, value: TrackerValue | null, delay: number = DEBOUNCE.tap) {
    const key = String(id);
    const { draft } = this.state;
    this.setState({ draft: { ...draft, trackers: applyTrackers(draft.trackers, { [key]: value }) } });
    this.queue({ trackers: { [key]: value } }, delay);
  }

  // ── Saving ──
  private queue(patch: DayPatch, delay: number) {
    this.pending = mergePatch(this.pending, patch);
    this.persist();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  flush = async (): Promise<void> => {
    clearTimeout(this.timer);
    if (this.sending || isEmptyPatch(this.pending)) return;

    const sending = this.pending;
    this.sending = sending;
    this.pending = {};
    this.setState({ status: "saving" });

    let result: ActionResult;
    try {
      result = await this.send({ date: this.date, ...sending });
    } catch {
      result = {
        ok: false,
        error:
          typeof navigator !== "undefined" && !navigator.onLine
            ? "You're offline. Your changes are kept on this device."
            : "Couldn't reach the server. Your changes are kept on this device.",
      };
    }
    this.sending = null;

    if (result.ok) {
      this.persist();
      if (isEmptyPatch(this.pending)) {
        this.setState({ status: "saved", error: null, savedAt: Date.now() });
      } else {
        void this.flush();
      }
    } else {
      this.pending = mergePatch(sending, this.pending);
      this.persist();
      this.setState({ status: "error", error: result.error });
    }
  };

  // ── Local backup of unsaved changes ──
  private get storageKey() {
    return STORAGE_PREFIX + this.date;
  }

  /** Backs up everything not yet confirmed by the server, including a save in flight. */
  private persist() {
    try {
      const unsaved = mergePatch(this.sending ?? {}, this.pending);
      if (isEmptyPatch(unsaved)) localStorage.removeItem(this.storageKey);
      else localStorage.setItem(this.storageKey, JSON.stringify(unsaved));
    } catch {
      // Storage full or unavailable (e.g. private mode): nothing else to do.
    }
  }

  /** Re-applies and re-sends changes that weren't saved last time. Call once on mount. */
  restoreUnsaved() {
    let stored: DayPatch | null = null;
    try {
      const raw = localStorage.getItem(this.storageKey);
      stored = raw ? (JSON.parse(raw) as DayPatch) : null;
    } catch {
      stored = null;
    }
    if (!stored || isEmptyPatch(stored)) return;
    this.pending = mergePatch(stored, this.pending);
    this.setState({ draft: applyPatch(this.state.draft, stored) });
    void this.flush();
  }
}
