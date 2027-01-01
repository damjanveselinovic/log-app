/*
 * Database writes for a day. No auth here: callers (Server Actions, the sync API)
 * check auth and validate input first. Kept free of Next.js imports so the
 * logic can be exercised from scripts.
 */
import { and, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Db } from "@/db";
import { dayPeople, dayPhotos, days, expenses, people, trackerOptions, trackers, trackerValues, trips } from "@/db/schema";
import {
  LIMITS,
  sumExpenses,
  sumExpensesEur,
  type DayFields,
  type ExpenseInput,
  type PersonOption,
  type TrackerValue,
  type WorkoutInput,
} from "@/lib/day";
import { eurToRsd, roundCents } from "@/lib/trips";
import { PHOTOS_PER_DAY, type LocationSource, type PhotoLocation } from "@/lib/photos";

export type DayChanges = {
  date: string;
  fields?: Partial<DayFields>;
  peopleIds?: number[];
  expenses?: ExpenseInput[];
  workout?: WorkoutInput[];
  trackers?: Record<string, TrackerValue | null>;
  /** Set by the sync API: when the iPhone Shortcut last wrote this day. */
  syncedAt?: Date;
};

/** Input that passed the schema but doesn't fit the stored data (e.g. a value of the wrong type). */
export class InvalidChangeError extends Error {}

type TrackerColumns = {
  valueBool: boolean | null;
  valueNum: number | null;
  valueText: string | null;
  valueOptions: number[] | null;
};

/** Checks each value against its tracker's type and maps it to the matching column. */
async function trackerRows(
  db: Db,
  values: Record<string, TrackerValue | null>,
): Promise<{ trackerId: number; columns: TrackerColumns | null }[]> {
  const ids = Object.keys(values).map(Number);
  if (!ids.length) return [];
  const [defs, options] = await Promise.all([
    db.select({ id: trackers.id, type: trackers.type }).from(trackers).where(inArray(trackers.id, ids)),
    db
      .select({ id: trackerOptions.id, trackerId: trackerOptions.trackerId })
      .from(trackerOptions)
      .where(inArray(trackerOptions.trackerId, ids)),
  ]);
  const typeOf = new Map(defs.map((d) => [d.id, d.type]));

  return ids.map((trackerId) => {
    const value = values[String(trackerId)];
    const type = typeOf.get(trackerId);
    if (!type) throw new InvalidChangeError(`Unknown tracker ${trackerId}`);
    if (value === null) return { trackerId, columns: null };

    const empty: TrackerColumns = { valueBool: null, valueNum: null, valueText: null, valueOptions: null };
    const fail = () => {
      throw new InvalidChangeError(`Invalid value for tracker ${trackerId} (${type})`);
    };
    switch (type) {
      case "boolean":
        if (typeof value !== "boolean") fail();
        return { trackerId, columns: { ...empty, valueBool: value as boolean } };
      case "scale":
        if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 10) fail();
        return { trackerId, columns: { ...empty, valueNum: value as number } };
      case "number":
        if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > LIMITS.trackerNumber) fail();
        return { trackerId, columns: { ...empty, valueNum: value as number } };
      case "text": {
        if (typeof value !== "string") fail();
        const text = (value as string).trim();
        // Blank text means "not filled in".
        return { trackerId, columns: text ? { ...empty, valueText: text.slice(0, LIMITS.trackerText) } : null };
      }
      case "multi_select": {
        if (!Array.isArray(value)) fail();
        const valid = new Set(options.filter((o) => o.trackerId === trackerId).map((o) => o.id));
        const picked = [...new Set(value as number[])];
        if (picked.some((id) => !valid.has(id))) fail();
        // An empty selection is a real answer ("none of these"), so it is stored.
        return { trackerId, columns: { ...empty, valueOptions: picked } };
      }
    }
  });
}

/**
 * Replaces a day's workout in one statement (so it is atomic on its own): the old
 * exercises are deleted (their sets cascade) and the new ones inserted with their
 * sets, matched up by position.
 */
function replaceWorkout(db: Db, dayId: number, workout: WorkoutInput[]) {
  const exerciseRows = workout.map((ex, i) => ({ exercise_id: ex.exerciseId, ord: i }));
  const setRows = workout.flatMap((ex, i) =>
    ex.sets.map((s, j) => ({ ex_ord: i, ord: j, reps: s.reps, weight_kg: s.weightKg })),
  );
  return db.execute(sql`
    with removed as (
      delete from workout_exercises where day_id = ${dayId}
    ),
    added as (
      insert into workout_exercises (day_id, exercise_id, sort_order)
      select ${dayId}, x.exercise_id, x.ord
      from jsonb_to_recordset(${JSON.stringify(exerciseRows)}::jsonb) as x(exercise_id int, ord int)
      returning id, sort_order
    )
    insert into workout_sets (workout_exercise_id, reps, weight_kg, sort_order)
    select added.id, s.reps, s.weight_kg, s.ord
    from added
    join jsonb_to_recordset(${JSON.stringify(setRows)}::jsonb)
      as s(ex_ord int, ord int, reps smallint, weight_kg numeric) on s.ex_ord = added.sort_order
  `);
}

/** Dinars for 1 euro on the trip that includes `date`, or null (no trip, or no rate). */
async function tripRateOn(db: Db, date: string): Promise<number | null> {
  const [row] = await db
    .select({ rate: trips.eurRate })
    .from(trips)
    .where(and(lte(trips.startDate, date), gte(trips.endDate, date)))
    .limit(1);
  return row?.rate ?? null;
}

/**
 * Applies changes to one day. Creates the day if needed (never twice: `date` is
 * unique and this is an upsert). Lists replace what is stored. Everything after
 * the upsert (people, expense items with the total, workout, tracker values) is
 * written in one batch, which Neon runs as one transaction.
 * Idempotent, so a failed save can safely be retried.
 */
export async function writeDayChanges(db: Db, changes: DayChanges): Promise<{ dayId: number }> {
  const { date, fields = {}, peopleIds, expenses: rawItems, workout, trackers: trackerChanges, syncedAt } = changes;
  const { moneySpentRsd: manualRsd, moneySpentEur: manualEur, ...otherFields } = fields;
  const moneyTouched = "moneySpentRsd" in fields || "moneySpentEur" in fields;
  const hasEuros = (manualEur ?? null) !== null || !!rawItems?.some((item) => (item.amountEur ?? null) !== null);

  // Validate tracker values (and find the trip's rate for euro amounts) before touching anything.
  const [trackerWrites, rate] = await Promise.all([
    trackerChanges ? trackerRows(db, trackerChanges) : [],
    hasEuros ? tripRateOn(db, date) : null,
  ]);

  // A euro amount is stored with its dinar value at the trip's rate, the server's
  // (so a page open since the rate changed can't store the old one). Without a
  // rate (the trip was removed or changed), the dinar value sent is kept.
  const money = (eur: number | null | undefined, rsd: number | null) => {
    if (eur === null || eur === undefined) return { eur: null, rsd };
    const cents = roundCents(eur);
    return { eur: cents, rsd: rate ? eurToRsd(cents, rate) : rsd };
  };
  const items = rawItems?.map((item) => {
    const { eur, rsd } = money(item.amountEur, item.amountRsd);
    return { ...item, amountEur: eur, amountRsd: rsd ?? item.amountRsd };
  });
  // A total typed without items. Entering it in dinars clears the euro amount.
  const manual = money(manualEur, manualRsd ?? null);

  // With items, the total is derived from them and written together with them.
  const dayFields = {
    ...otherFields,
    ...(!items && moneyTouched && { moneySpentRsd: manual.rsd, moneySpentEur: manual.eur }),
    ...(syncedAt && { syncedAt }),
  };

  const [{ id: dayId }] = await db
    .insert(days)
    .values({ date, ...dayFields })
    .onConflictDoUpdate({ target: days.date, set: { ...dayFields, updatedAt: new Date() } })
    .returning({ id: days.id });

  const ops: BatchItem<"pg">[] = [];

  if (peopleIds) {
    ops.push(db.delete(dayPeople).where(eq(dayPeople.dayId, dayId)));
    const unique = [...new Set(peopleIds)];
    if (unique.length) {
      ops.push(db.insert(dayPeople).values(unique.map((personId) => ({ dayId, personId }))));
    }
  }

  if (items) {
    ops.push(db.delete(expenses).where(eq(expenses.dayId, dayId)));
    if (items.length) {
      ops.push(db.insert(expenses).values(items.map((item, i) => ({ ...item, dayId, sortOrder: i }))));
    }
    const total = items.length ? sumExpenses(items) : manual.rsd;
    const totalEur = items.length ? sumExpensesEur(items) : manual.eur;
    ops.push(
      db
        .update(days)
        .set({ moneySpentRsd: total, moneySpentEur: totalEur, updatedAt: new Date() })
        .where(eq(days.id, dayId)),
    );
  }

  if (workout) ops.push(replaceWorkout(db, dayId, workout));

  for (const { trackerId, columns } of trackerWrites) {
    const where = and(eq(trackerValues.trackerId, trackerId), eq(trackerValues.dayId, dayId));
    ops.push(
      columns
        ? db
            .insert(trackerValues)
            .values({ trackerId, dayId, ...columns })
            .onConflictDoUpdate({
              target: [trackerValues.trackerId, trackerValues.dayId],
              set: { ...columns, updatedAt: new Date() },
            })
        : db.delete(trackerValues).where(where),
    );
  }

  if (ops.length) {
    await db.batch(ops as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  }
  return { dayId };
}

/**
 * Adds someone to the people list. Names are unique case-insensitively
 * (index on lower(name)): an existing person is returned, and un-archived.
 */
export async function upsertPerson(db: Db, name: string): Promise<PersonOption> {
  const { rows } = await db.execute<PersonOption>(sql`
    insert into ${people} (name) values (${name})
    on conflict ((lower(name))) do update set archived = false
    returning id, name, archived
  `);
  return rows[0];
}

/**
 * Adds a stored photo to a day (creating the day if needed), unless the day
 * already holds PHOTOS_PER_DAY. One statement. Returns the new photo id, or
 * null when the day is full (the caller then deletes the uploaded files).
 */
/** What the device read from the photo before compressing it (already validated). */
export type PhotoMeta = { takenAt: string | null; location: PhotoLocation | null };

export async function addDayPhoto(
  db: Db,
  date: string,
  key: string,
  thumbKey: string | null,
  meta: PhotoMeta = { takenAt: null, location: null },
): Promise<number | null> {
  const { takenAt, location } = meta;
  const { rows } = await db.execute<{ id: number }>(sql`
    with d as (
      insert into days (date) values (${date})
      on conflict (date) do update set updated_at = now()
      returning id
    )
    insert into day_photos (day_id, key, thumb_key, taken_at, lat, lng, location_source)
    select d.id, ${key}, ${thumbKey}, ${takenAt}, ${location?.lat ?? null}, ${location?.lng ?? null},
      ${location ? "photo" : null}
    from d
    where (select count(*) from day_photos p where p.day_id = d.id) < ${PHOTOS_PER_DAY}
    returning id
  `);
  return rows[0]?.id ?? null;
}

/** Removes a photo row. Returns its file keys so the caller can delete the files, or null if it didn't exist. */
export async function removeDayPhoto(db: Db, id: number): Promise<{ key: string; thumbKey: string | null } | null> {
  const { rows } = await db.execute<{ key: string; thumb_key: string | null }>(sql`
    delete from day_photos where id = ${id} returning key, thumb_key
  `);
  return rows[0] ? { key: rows[0].key, thumbKey: rows[0].thumb_key } : null;
}

/** Adds an exercise to the reusable list, or returns (and un-archives) the one with that name. */
export async function upsertExercise(db: Db, name: string): Promise<{ id: number; name: string }> {
  const { rows } = await db.execute<{ id: number; name: string }>(sql`
    insert into exercises (name) values (${name})
    on conflict ((lower(name))) do update set archived = false
    returning id, name
  `);
  return rows[0];
}

/** Sets (or, with null, removes) the location of some photos. Returns how many rows changed. */
export async function setPhotosLocation(
  db: Db,
  ids: number[],
  location: PhotoLocation | null,
  source: LocationSource | null,
): Promise<number> {
  if (ids.length === 0) return 0;
  const changed = await db
    .update(dayPhotos)
    .set({ lat: location?.lat ?? null, lng: location?.lng ?? null, locationSource: location ? source : null })
    .where(inArray(dayPhotos.id, ids))
    .returning({ id: dayPhotos.id });
  return changed.length;
}
