"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { DecimalInput } from "@/components/ui/DecimalInput";
import { PlusIcon, XIcon } from "@/components/ui/icons";
import { NumberInput } from "@/components/ui/NumberInput";
import { createExercise } from "@/lib/actions/day";
import { formatDayMonth, formatLongDate } from "@/lib/dates";
import {
  LIMITS,
  formatSet,
  workoutSummary,
  type ExerciseOption,
  type SetDraft,
  type WorkoutExerciseDraft,
} from "@/lib/day";
import { DEBOUNCE, newKey, type DayStore } from "./day-store";

/**
 * Full-screen workout editor: exercises, each with sets of reps × kg. Opened from
 * the Gym row on Today; every change autosaves with the rest of the day.
 */
export function WorkoutSheet({
  date,
  today,
  workout,
  exercises,
  store,
  onExerciseCreated,
  onClose,
}: {
  date: string;
  today: string;
  workout: WorkoutExerciseDraft[];
  exercises: ExerciseOption[];
  store: DayStore;
  onExerciseCreated: (exercise: ExerciseOption) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const byId = new Map(exercises.map((e) => [e.id, e]));

  // Lock the page behind the sheet, move focus into it, close on Escape.
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    headingRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Always edit the latest draft: a request may have finished in between.
  const current = () => store.getSnapshot().draft.workout;
  const update = (key: string, change: (ex: WorkoutExerciseDraft) => WorkoutExerciseDraft, delay?: number) =>
    store.setWorkout(
      current().map((ex) => (ex.key === key ? change(ex) : ex)),
      delay,
    );

  const addExercise = (exercise: ExerciseOption) =>
    store.setWorkout(
      [...current(), { key: newKey(), exerciseId: exercise.id, sets: [{ key: newKey(), reps: null, weightKg: null }] }],
      DEBOUNCE.tap,
    );

  const summary = workoutSummary(workout);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex animate-sheet flex-col bg-bg"
    >
      <header className="border-b border-separator bg-bar pt-[env(safe-area-inset-top)] backdrop-blur-bar">
        <div className="mx-auto flex min-h-14 max-w-page items-center gap-3 px-gutter py-2">
          <div className="min-w-0 flex-1">
            <p className="text-footnote font-semibold tracking-wide break-words text-label-2 uppercase">
              {formatLongDate(date, today)}
            </p>
            <h2 id={titleId} ref={headingRef} tabIndex={-1} className="text-title font-bold outline-none">
              Workout
            </h2>
          </div>
          <Button variant="primary" size="sm" onClick={onClose} className="shrink-0 px-4">
            Done
          </Button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-page space-y-4 px-gutter pt-4 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
          {summary && <p className="px-1 text-footnote text-label-2">{summary}</p>}

          {workout.map((ex) => (
            <ExerciseCard
              key={ex.key}
              exercise={ex}
              option={byId.get(ex.exerciseId)}
              onChange={(change, delay) => update(ex.key, change, delay)}
              onRemove={() => {
                const filled = ex.sets.some((s) => s.reps !== null || s.weightKg !== null);
                const name = byId.get(ex.exerciseId)?.name ?? "this exercise";
                if (filled && !window.confirm(`Remove ${name} and its sets?`)) return;
                store.setWorkout(
                  current().filter((e) => e.key !== ex.key),
                  DEBOUNCE.tap,
                );
              }}
            />
          ))}

          {workout.length < LIMITS.workoutExercises && (
            <ExercisePicker
              exercises={exercises}
              exclude={new Set(workout.map((ex) => ex.exerciseId))}
              onPick={addExercise}
              onCreated={(exercise) => {
                onExerciseCreated(exercise);
                addExercise(exercise);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── One exercise with its sets ──────────────────────────────────────────────

function ExerciseCard({
  exercise,
  option,
  onChange,
  onRemove,
}: {
  exercise: WorkoutExerciseDraft;
  option: ExerciseOption | undefined;
  onChange: (change: (ex: WorkoutExerciseDraft) => WorkoutExerciseDraft, delay?: number) => void;
  onRemove: () => void;
}) {
  const last = option?.last;
  const anyFilled = exercise.sets.some((s) => s.reps !== null || s.weightKg !== null);

  const setSet = (key: string, change: Partial<SetDraft>) =>
    onChange((ex) => ({ ...ex, sets: ex.sets.map((s) => (s.key === key ? { ...s, ...change } : s)) }));

  const addSet = () =>
    onChange(
      (ex) => {
        // A new set repeats the one before it, so a straight set is one tap.
        const prev = ex.sets.at(-1);
        const next = prev && (prev.reps !== null || prev.weightKg !== null) ? prev : null;
        return {
          ...ex,
          sets: [...ex.sets, { key: newKey(), reps: next?.reps ?? null, weightKg: next?.weightKg ?? null }],
        };
      },
      DEBOUNCE.tap,
    );

  const copyLast = () =>
    last &&
    onChange(
      (ex) => ({ ...ex, sets: last.sets.map((s) => ({ key: newKey(), ...s })) }),
      DEBOUNCE.tap,
    );

  return (
    <Card>
      <div className="flex items-start gap-2 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-headline break-words">{option?.name ?? "Exercise"}</h3>
          {last && (
            <p className="mt-0.5 text-footnote break-words text-label-2">
              Last time, {formatDayMonth(last.date)}: {last.sets.map(formatSet).join(" · ") || "no sets"}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label={`Remove ${option?.name ?? "exercise"}`}
          onClick={onRemove}
          className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-label-3 active:bg-fill active:text-danger"
        >
          <XIcon size={18} />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-[2.5rem_1fr_auto_1fr_2.5rem] items-center gap-x-2 px-4 text-caption text-label-2">
        <span>Set</span>
        <span className="text-center">Reps</span>
        <span />
        <span className="text-center">kg</span>
        <span />
      </div>

      <ol className="px-4">
        {exercise.sets.map((set, i) => {
          const hint = last?.sets[i];
          return (
            <li key={set.key} className="grid grid-cols-[2.5rem_1fr_auto_1fr_2.5rem] items-center gap-x-2 py-1">
              <span className="text-subhead text-label-2 tabular-nums">{i + 1}</span>
              {/* The filled box is the wrapper: the inputs themselves stay transparent. */}
              <span className="flex h-10 items-center rounded-[0.625rem] bg-fill px-2">
                <NumberInput
                  aria-label={`Set ${i + 1} reps`}
                  value={set.reps}
                  max={LIMITS.reps}
                  placeholder={hint?.reps != null ? String(hint.reps) : "–"}
                  align="center"
                  className="h-full w-full"
                  onValueChange={(reps) => setSet(set.key, { reps })}
                />
              </span>
              <span aria-hidden className="text-subhead text-label-3">
                ×
              </span>
              <span className="flex h-10 items-center rounded-[0.625rem] bg-fill px-2">
                <DecimalInput
                  aria-label={`Set ${i + 1} weight in kg`}
                  value={set.weightKg}
                  max={LIMITS.weightKg}
                  placeholder={hint?.weightKg != null ? String(hint.weightKg) : "–"}
                  align="center"
                  className="h-full w-full"
                  onValueChange={(weightKg) => setSet(set.key, { weightKg })}
                />
              </span>
              <button
                type="button"
                aria-label={`Remove set ${i + 1}`}
                onClick={() => onChange((ex) => ({ ...ex, sets: ex.sets.filter((s) => s.key !== set.key) }), DEBOUNCE.tap)}
                className="flex size-10 items-center justify-center rounded-full text-label-3 active:bg-fill active:text-danger"
              >
                <XIcon size={16} />
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap gap-2 px-4 pt-1 pb-3">
        {exercise.sets.length < LIMITS.workoutSets && (
          <Button variant="secondary" size="sm" onClick={addSet}>
            <PlusIcon size={16} /> Add set
          </Button>
        )}
        {last && last.sets.length > 0 && !anyFilled && (
          <Button variant="plain" size="sm" onClick={copyLast}>
            Copy last time
          </Button>
        )}
      </div>
    </Card>
  );
}

// ─── Adding an exercise ──────────────────────────────────────────────────────

function ExercisePicker({
  exercises,
  exclude,
  onPick,
  onCreated,
}: {
  exercises: ExerciseOption[];
  exclude: Set<number>;
  onPick: (exercise: ExerciseOption) => void;
  onCreated: (exercise: ExerciseOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = query.trim().replace(/\s+/g, " ");
  const q = name.toLowerCase();
  // Most-used first (the server's order); archived ones only when searched for by name.
  const matches = exercises
    .filter((e) => !exclude.has(e.id) && (q ? e.name.toLowerCase().includes(q) : !e.archived))
    .slice(0, q ? 20 : 12);
  const exact = exercises.find((e) => e.name.toLowerCase() === q);

  const close = () => {
    setOpen(false);
    setQuery("");
    setError(null);
  };

  const pick = (exercise: ExerciseOption) => {
    onPick(exercise);
    close();
  };

  const create = async () => {
    if (!name || busy) return;
    if (exact) return pick(exact);
    setBusy(true);
    setError(null);
    try {
      const result = await createExercise(name);
      if (!result.ok) return setError(result.error);
      onCreated({ ...result.exercise, archived: false, last: null });
      close();
    } catch {
      setError("Couldn't add that exercise. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <Button variant="secondary" size="lg" className="w-full" onClick={() => setOpen(true)}>
        <PlusIcon size={20} /> Add exercise
      </Button>
    );
  }

  return (
    <Card className="p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          aria-label="Exercise name"
          value={query}
          maxLength={LIMITS.exerciseName}
          placeholder="Search or add an exercise"
          enterKeyHint="done"
          autoCapitalize="words"
          autoComplete="off"
          autoFocus
          disabled={busy}
          onChange={(e) => setQuery(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-[0.625rem] bg-fill px-3 text-body text-label outline-none ring-accent placeholder:text-label-3 focus:ring-2"
        />
        <Button variant="plain" size="sm" onClick={close}>
          Cancel
        </Button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {matches.map((e) => (
          <Chip key={e.id} onClick={() => pick(e)}>
            {e.name}
          </Chip>
        ))}
        {name && !exact && (
          <Chip onClick={() => void create()} disabled={busy} className="flex items-center gap-1 text-accent">
            <PlusIcon size={16} /> Add “{name}”
          </Chip>
        )}
        {!matches.length && !name && (
          <p className="text-subhead text-label-2">Type a name, like “Bench press”, to add your first exercise.</p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-footnote text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
