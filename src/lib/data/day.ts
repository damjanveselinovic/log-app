import "server-only";
import { asc, count, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  dayPeople,
  dayPhotos,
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
  type SetInput,
  type TrackerDef,
  type TrackerValue,
} from "@/lib/day";
import { photoJson, photoRelationColumns, toDayPhoto } from "@/lib/data/photo-rows";
import type { DayPhoto } from "@/lib/photos";
import { getTripsAround } from "@/lib/data/trips";
import { isTripDay, RECAP_FRESH_DAYS, type Trip } from "@/lib/trips";

export type DayEditorData = {
  draft: DayDraft;
  people: PersonOption[];
  categories: CategoryOption[];
  exercises: ExerciseOption[];
  trackers: TrackerDef[];
  /** The day's photos, oldest first. */
  photos: DayPhoto[];
  syncedAt: string | null;
  /** The trip this day belongs to. */
  trip: Trip | null;
  /** Trips that ended in the week before this day (their recap is offered on Today). */
  recentTrips: Trip[];
};

/**
 * Exercises, most used first, each with the sets of its latest workout before `date`.
 * Two queries in parallel (the latest sets come back already grouped), no second round trip.
 */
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
    db.execute<{ exercise_id: number; date: string; sets: SetInput[] }>(sql`
      select distinct on (we.exercise_id) we.exercise_id, d.date::text as date,
        coalesce(
          (select json_agg(json_build_object('reps', s.reps, 'weightKg', s.weight_kg::float8) order by s.sort_order, s.id)
           from ${workoutSets} s where s.workout_exercise_id = we.id),
          '[]'
        ) as sets
      from ${workoutExercises} we
      join ${days} d on d.id = we.day_id
      where d.date < ${date}
      order by we.exercise_id, d.date desc, we.id desc
    `),
  ]);

  const lastByExercise = new Map(latest.rows.map((l) => [Number(l.exercise_id), { date: l.date, sets: l.sets }]));
  return list.map((e) => ({ ...e, last: lastByExercise.get(e.id) ?? null }));
}

function trackerValueOf(row: typeof trackerValues.$inferSelect): TrackerValue | null {
  return row.valueOptions ?? row.valueBool ?? row.valueNum ?? row.valueText ?? null;
}

export async function getDayEditorData(date: string): Promise<DayEditorData> {
  await requireAuth();
  const db = getDb();

  const [day, peopleRows, categoryRows, exerciseOptions, trackerDefs, nearbyTrips] = await Promise.all([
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
        photos: { columns: photoRelationColumns, orderBy: [asc(dayPhotos.createdAt), asc(dayPhotos.id)] },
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
    getTripsAround(date, RECAP_FRESH_DAYS),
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
        moneySpentEur: day.moneySpentEur,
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
          amountEur: e.amountEur,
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
    photos: day?.photos.map((p) => toDayPhoto(p, date)) ?? [],
    syncedAt: day?.syncedAt?.toISOString() ?? null,
    trip: nearbyTrips.find((t) => isTripDay(t, date)) ?? null,
    recentTrips: nearbyTrips.filter((t) => t.endDate < date),
  };
}

/** Memory text and photos of one day, for the calendar's day view. */
export async function getDayMemory(date: string): Promise<{ text: string | null; photos: DayPhoto[] }> {
  await requireAuth();
  const row = await getDb().query.days.findFirst({
    where: eq(days.date, date),
    columns: { memoryText: true },
    with: { photos: { columns: photoRelationColumns, orderBy: [asc(dayPhotos.createdAt), asc(dayPhotos.id)] } },
  });
  return {
    text: row?.memoryText?.trim() || null,
    photos: row?.photos.map((p) => toDayPhoto(p, date)) ?? [],
  };
}

export type PastMemory = { date: string; yearsAgo: number; text: string | null; photos: DayPhoto[] };

/**
 * "On this day": earlier years' entries for the same calendar day that have a
 * memory or photos, most recent first. On 28 February of a non-leap year,
 * 29 February entries count too.
 */
export async function getOnThisDay(date: string): Promise<PastMemory[]> {
  await requireAuth();
  const [year, month, day] = date.split("-").map(Number);
  const monthDays = [date.slice(5)];
  const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  if (month === 2 && day === 28 && !leap(year)) monthDays.push("02-29");

  const { rows } = await getDb().execute<{ date: string; text: string | null; photos: DayPhoto[] }>(sql`
    select d.date::text as date, nullif(trim(d.memory_text), '') as text,
      coalesce(
        json_agg(${photoJson} order by p.created_at, p.id)
          filter (where p.id is not null),
        '[]'
      ) as photos
    from ${days} d
    left join ${dayPhotos} p on p.day_id = d.id
    where to_char(d.date, 'MM-DD') in (${sql.join(monthDays.map((m) => sql`${m}`), sql`, `)})
      and d.date < ${date}
    group by d.id
    having coalesce(length(trim(d.memory_text)), 0) > 0 or count(p.id) > 0
    order by d.date desc
    limit 10
  `);
  return rows.map((r) => ({
    date: r.date,
    yearsAgo: year - Number(r.date.slice(0, 4)),
    text: r.text,
    photos: r.photos,
  }));
}
