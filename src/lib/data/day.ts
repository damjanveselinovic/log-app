import "server-only";
import { asc, count, desc, eq, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import {
  dayPeople,
  days,
  exercises,
  expenseCategories,
  expenses,
  people,
  trackerValues,
  workoutExercises,
  workoutSets,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { getTrackers } from "@/lib/data/trackers";
import {
  EMPTY_FIELDS,
  type CategoryOption,
  type DayDraft,
  type DayFields,
  type ExerciseOption,
  type PersonOption,
  type TrackerDef,
  type TrackerValue,
} from "@/lib/day";
import { photoVersion } from "@/lib/photos";

export type DayEditorData = {
  draft: DayDraft;
  people: PersonOption[];
  categories: CategoryOption[];
  exercises: ExerciseOption[];
  trackers: TrackerDef[];
  /** Changes whenever the photo is replaced (cache-busting part of its URL), or null. */
  photo: string | null;
  syncedAt: string | null;
};

/** Exercises, most used first, each with the sets of its latest workout before `date`. */
async function getExerciseOptions(date: string): Promise<ExerciseOption[]> {
  const db = getDb();
  const uses = count(workoutExercises.id);
  const [list, latest] = await Promise.all([
    db
      .select({ id: exercises.id, name: exercises.name, archived: exercises.archived })
      .from(exercises)
      .leftJoin(workoutExercises, eq(workoutExercises.exerciseId, exercises.id))
      .groupBy(exercises.id)
      .orderBy(desc(uses), asc(exercises.name)),
    db
      .selectDistinctOn([workoutExercises.exerciseId], {
        exerciseId: workoutExercises.exerciseId,
        workoutExerciseId: workoutExercises.id,
        date: days.date,
      })
      .from(workoutExercises)
      .innerJoin(days, eq(days.id, workoutExercises.dayId))
      .where(lt(days.date, date))
      .orderBy(workoutExercises.exerciseId, desc(days.date), desc(workoutExercises.id)),
  ]);

  const sets = latest.length
    ? await db
        .select({
          workoutExerciseId: workoutSets.workoutExerciseId,
          reps: workoutSets.reps,
          weightKg: workoutSets.weightKg,
        })
        .from(workoutSets)
        .where(
          inArray(
            workoutSets.workoutExerciseId,
            latest.map((l) => l.workoutExerciseId),
          ),
        )
        .orderBy(asc(workoutSets.sortOrder), asc(workoutSets.id))
    : [];

  const lastByExercise = new Map(
    latest.map((l) => [
      l.exerciseId,
      {
        date: l.date,
        sets: sets
          .filter((s) => s.workoutExerciseId === l.workoutExerciseId)
          .map((s) => ({ reps: s.reps, weightKg: s.weightKg })),
      },
    ]),
  );
  return list.map((e) => ({ ...e, last: lastByExercise.get(e.id) ?? null }));
}

function trackerValueOf(row: typeof trackerValues.$inferSelect): TrackerValue | null {
  return row.valueOptions ?? row.valueBool ?? row.valueNum ?? row.valueText ?? null;
}

export async function getDayEditorData(date: string): Promise<DayEditorData> {
  await requireAuth();
  const db = getDb();

  const [day, peopleRows, categoryRows, exerciseOptions, trackerDefs] = await Promise.all([
    db.query.days.findFirst({
      where: eq(days.date, date),
      with: {
        people: { columns: { personId: true } },
        expenses: { orderBy: [asc(expenses.sortOrder), asc(expenses.id)] },
        workoutExercises: {
          orderBy: [asc(workoutExercises.sortOrder), asc(workoutExercises.id)],
          with: { sets: { orderBy: [asc(workoutSets.sortOrder), asc(workoutSets.id)] } },
        },
        trackerValues: true,
      },
    }),
    // Most-seen people first, so the usual suspects are one tap away.
    db
      .select({ id: people.id, name: people.name, archived: people.archived })
      .from(people)
      .leftJoin(dayPeople, eq(dayPeople.personId, people.id))
      .groupBy(people.id)
      .orderBy(desc(count(dayPeople.dayId)), asc(people.sortOrder), asc(people.name)),
    db
      .select({
        id: expenseCategories.id,
        name: expenseCategories.name,
        color: expenseCategories.color,
      })
      .from(expenseCategories)
      .where(eq(expenseCategories.archived, false))
      .orderBy(asc(expenseCategories.sortOrder), asc(expenseCategories.name)),
    getExerciseOptions(date),
    getTrackers(),
  ]);

  const fields: DayFields = day
    ? {
        gym: day.gym,
        calories: day.calories,
        proteinG: day.proteinG,
        carbsG: day.carbsG,
        fatG: day.fatG,
        mood: day.mood,
        energy: day.energy,
        coffeeCups: day.coffeeCups,
        moneySpentRsd: day.moneySpentRsd,
        chilledAtHome: day.chilledAtHome,
        steps: day.steps,
        screenTimeMinutes: day.screenTimeMinutes,
        memoryText: day.memoryText,
      }
    : EMPTY_FIELDS;

  const trackerDraft: Record<string, TrackerValue> = {};
  for (const row of day?.trackerValues ?? []) {
    const value = trackerValueOf(row);
    if (value !== null) trackerDraft[String(row.trackerId)] = value;
  }

  return {
    draft: {
      fields,
      peopleIds: day?.people.map((p) => p.personId) ?? [],
      expenses:
        day?.expenses.map((e) => ({
          key: `db-${e.id}`,
          amountRsd: e.amountRsd,
          categoryId: e.categoryId,
          note: e.note ?? "",
        })) ?? [],
      workout:
        day?.workoutExercises.map((we) => ({
          key: `db-${we.id}`,
          exerciseId: we.exerciseId,
          sets: we.sets.map((s) => ({ key: `db-${s.id}`, reps: s.reps, weightKg: s.weightKg })),
        })) ?? [],
      trackers: trackerDraft,
    },
    people: peopleRows,
    categories: categoryRows,
    exercises: exerciseOptions,
    trackers: trackerDefs,
    photo: day?.photoKey ? photoVersion(day.photoKey) : null,
    syncedAt: day?.syncedAt?.toISOString() ?? null,
  };
}

/** Memory text and photo of one day, for the calendar's day view. */
export async function getDayMemory(date: string): Promise<{ text: string | null; photo: string | null }> {
  await requireAuth();
  const [row] = await getDb()
    .select({ text: days.memoryText, photoKey: days.photoKey })
    .from(days)
    .where(eq(days.date, date));
  return { text: row?.text?.trim() || null, photo: row?.photoKey ? photoVersion(row.photoKey) : null };
}
