import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/*
 * Conventions
 * - Column names are camelCase here and snake_case in Postgres (casing: "snake_case").
 * - Every tracked value is nullable: NULL = "not filled in", false / 0 = an actual "no" / zero.
 * - Reusable lists (people, categories, exercises, options) are archived, never deleted,
 *   so history stays intact.
 */

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

// ─── Days ────────────────────────────────────────────────────────────────────

export const days = pgTable(
  "days",
  {
    id: serial().primaryKey(),
    /** Logical day in Europe/Belgrade (a day runs 03:00 → 03:00). */
    date: date({ mode: "string" }).notNull().unique(),

    gym: boolean(),

    calories: integer(),
    proteinG: integer(),
    carbsG: integer(),
    fatG: integer(),

    mood: smallint(),
    energy: smallint(),

    coffeeCups: smallint(),

    /** Total spent. When expense items exist it is kept equal to their sum. */
    moneySpentRsd: integer(),
    /**
     * The same total as entered in euros on a trip (moneySpentRsd then holds its
     * dinar value at the trip's rate). NULL when it was entered in dinars.
     */
    moneySpentEur: numeric({ precision: 12, scale: 2, mode: "number" }),

    chilledAtHome: boolean(),

    steps: integer(),
    screenTimeMinutes: integer(),
    /** Last time the sync API touched this day. */
    syncedAt: timestamp({ withTimezone: true }),

    memoryText: text(),

    ...timestamps,
  },
  (t) => [
    check("days_mood_range", sql`${t.mood} between 1 and 10`),
    check("days_energy_range", sql`${t.energy} between 1 and 10`),
    check("days_coffee_nonneg", sql`${t.coffeeCups} >= 0`),
    check("days_calories_nonneg", sql`${t.calories} >= 0`),
    check("days_protein_nonneg", sql`${t.proteinG} >= 0`),
    check("days_carbs_nonneg", sql`${t.carbsG} >= 0`),
    check("days_fat_nonneg", sql`${t.fatG} >= 0`),
    check("days_money_nonneg", sql`${t.moneySpentRsd} >= 0`),
    check("days_money_eur_nonneg", sql`${t.moneySpentEur} >= 0`),
    check("days_steps_nonneg", sql`${t.steps} >= 0`),
    check("days_screen_time_range", sql`${t.screenTimeMinutes} between 0 and 1440`),
  ],
);

/**
 * Photos of a day (several per day). Bytes live in the photo store under `key`
 * (the full JPEG, ≤1600 px) and `thumbKey` (a small square JPEG for grids; NULL
 * for photos uploaded before thumbnails existed). Rows are never edited, so the
 * id is also a safe cache key.
 */
export const dayPhotos = pgTable(
  "day_photos",
  {
    id: serial().primaryKey(),
    dayId: integer()
      .notNull()
      .references(() => days.id, { onDelete: "cascade" }),
    key: text().notNull().unique(),
    thumbKey: text(),
    /** When the photo was taken, as the camera's local wall-clock time (EXIF has no time zone). */
    takenAt: timestamp({ mode: "string" }),
    /** Where it was taken (WGS84 degrees). Both set or both null. */
    lat: doublePrecision(),
    lng: doublePrecision(),
    /** "photo" = from the photo's own GPS data, "device" = current location, "map" = picked on a map. */
    locationSource: text(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("day_photos_day_idx").on(t.dayId),
    check(
      "day_photos_location_valid",
      sql`(${t.lat} is null) = (${t.lng} is null) and (${t.lat} is null or (${t.lat} between -90 and 90 and ${t.lng} between -180 and 180))`,
    ),
  ],
);

// ─── Social ──────────────────────────────────────────────────────────────────

export const people = pgTable(
  "people",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    archived: boolean().default(false).notNull(),
    sortOrder: integer().default(0).notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [uniqueIndex("people_name_lower_idx").on(sql`lower(${t.name})`)],
);

export const dayPeople = pgTable(
  "day_people",
  {
    dayId: integer()
      .notNull()
      .references(() => days.id, { onDelete: "cascade" }),
    personId: integer()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.dayId, t.personId] }),
    index("day_people_person_idx").on(t.personId),
  ],
);

// ─── Money ───────────────────────────────────────────────────────────────────

export const expenseCategories = pgTable(
  "expense_categories",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    color: text().notNull(),
    archived: boolean().default(false).notNull(),
    sortOrder: integer().default(0).notNull(),
  },
  (t) => [uniqueIndex("expense_categories_name_lower_idx").on(sql`lower(${t.name})`)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: serial().primaryKey(),
    dayId: integer()
      .notNull()
      .references(() => days.id, { onDelete: "cascade" }),
    /** Always set: what stats count. For a euro amount, its dinar value at the trip's rate. */
    amountRsd: integer().notNull(),
    /** The amount as entered in euros on a trip; NULL when entered in dinars. */
    amountEur: numeric({ precision: 12, scale: 2, mode: "number" }),
    categoryId: integer().references(() => expenseCategories.id, { onDelete: "set null" }),
    note: text(),
    sortOrder: integer().default(0).notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("expenses_day_idx").on(t.dayId),
    check("expenses_amount_nonneg", sql`${t.amountRsd} >= 0`),
    check("expenses_amount_eur_nonneg", sql`${t.amountEur} >= 0`),
  ],
);

// ─── Trips ───────────────────────────────────────────────────────────────────

/**
 * A trip: a name and a date range (inclusive, logical days; trips may be in the
 * future and never overlap). With a rate, money on its days is entered in euros.
 */
export const trips = pgTable(
  "trips",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    startDate: date({ mode: "string" }).notNull(),
    endDate: date({ mode: "string" }).notNull(),
    /** Dinars for 1 euro on this trip. NULL = money stays in dinars. */
    eurRate: numeric({ precision: 10, scale: 4, mode: "number" }),
    ...timestamps,
  },
  (t) => [
    index("trips_dates_idx").on(t.startDate, t.endDate),
    check("trips_dates_order", sql`${t.endDate} >= ${t.startDate}`),
    check("trips_rate_positive", sql`${t.eurRate} > 0`),
  ],
);

// ─── Gym ─────────────────────────────────────────────────────────────────────

export const exercises = pgTable(
  "exercises",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    archived: boolean().default(false).notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [uniqueIndex("exercises_name_lower_idx").on(sql`lower(${t.name})`)],
);

export const workoutExercises = pgTable(
  "workout_exercises",
  {
    id: serial().primaryKey(),
    dayId: integer()
      .notNull()
      .references(() => days.id, { onDelete: "cascade" }),
    exerciseId: integer()
      .notNull()
      .references(() => exercises.id),
    sortOrder: integer().default(0).notNull(),
    note: text(),
  },
  (t) => [index("workout_exercises_day_idx").on(t.dayId)],
);

export const workoutSets = pgTable(
  "workout_sets",
  {
    id: serial().primaryKey(),
    workoutExerciseId: integer()
      .notNull()
      .references(() => workoutExercises.id, { onDelete: "cascade" }),
    reps: smallint(),
    weightKg: numeric({ precision: 6, scale: 2, mode: "number" }),
    sortOrder: integer().default(0).notNull(),
  },
  (t) => [
    index("workout_sets_exercise_idx").on(t.workoutExerciseId),
    check("workout_sets_reps_nonneg", sql`${t.reps} >= 0`),
    check("workout_sets_weight_nonneg", sql`${t.weightKg} >= 0`),
  ],
);

// ─── Custom trackers ─────────────────────────────────────────────────────────

export const trackerType = pgEnum("tracker_type", [
  "boolean",
  "number",
  "scale",
  "multi_select",
  "text",
]);

export const trackers = pgTable("trackers", {
  id: serial().primaryKey(),
  name: text().notNull(),
  type: trackerType().notNull(),
  unit: text(),
  icon: text(),
  color: text(),
  /** Number trackers: daily target, also the "full intensity" value in calendars. */
  goal: numeric({ mode: "number" }),
  archived: boolean().default(false).notNull(),
  sortOrder: integer().default(0).notNull(),
  createdAt: timestamps.createdAt,
});

export const trackerOptions = pgTable(
  "tracker_options",
  {
    id: serial().primaryKey(),
    trackerId: integer()
      .notNull()
      .references(() => trackers.id, { onDelete: "cascade" }),
    label: text().notNull(),
    color: text(),
    archived: boolean().default(false).notNull(),
    sortOrder: integer().default(0).notNull(),
  },
  (t) => [index("tracker_options_tracker_idx").on(t.trackerId)],
);

export const trackerValues = pgTable(
  "tracker_values",
  {
    id: serial().primaryKey(),
    trackerId: integer()
      .notNull()
      .references(() => trackers.id, { onDelete: "cascade" }),
    dayId: integer()
      .notNull()
      .references(() => days.id, { onDelete: "cascade" }),
    valueBool: boolean(),
    valueNum: numeric({ mode: "number" }),
    valueText: text(),
    valueOptions: integer().array(),
    updatedAt: timestamps.updatedAt,
  },
  (t) => [
    unique("tracker_values_tracker_day_uq").on(t.trackerId, t.dayId),
    index("tracker_values_day_idx").on(t.dayId),
  ],
);

// ─── App settings ────────────────────────────────────────────────────────────

/** Small settings documents by key: "goals", "avatar". Validated in code on read and write. */
export const appSettings = pgTable("app_settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: timestamps.updatedAt,
});

// ─── Rate limiting ───────────────────────────────────────────────────────────

/** Fixed-window counters, e.g. "login:ip:1.2.3.4" or "sync". */
export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  count: integer().notNull(),
  windowStart: timestamp({ withTimezone: true }).notNull(),
});

/**
 * "Fun fact of the day", already filtered, per calendar day ("12-31"). Wikipedia's
 * feed for a date doesn't change, so it's fetched once and read from here after,
 * on every server instance, instead of a ~1 MB download per cold start.
 */
export const funFacts = pgTable("fun_facts", {
  monthDay: text().primaryKey(),
  facts: jsonb().notNull(),
  fetchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

// ─── Relations (for db.query.* with `with`) ──────────────────────────────────

export const daysRelations = relations(days, ({ many }) => ({
  photos: many(dayPhotos),
  people: many(dayPeople),
  expenses: many(expenses),
  workoutExercises: many(workoutExercises),
  trackerValues: many(trackerValues),
}));

export const dayPhotosRelations = relations(dayPhotos, ({ one }) => ({
  day: one(days, { fields: [dayPhotos.dayId], references: [days.id] }),
}));

export const peopleRelations = relations(people, ({ many }) => ({
  days: many(dayPeople),
}));

export const dayPeopleRelations = relations(dayPeople, ({ one }) => ({
  day: one(days, { fields: [dayPeople.dayId], references: [days.id] }),
  person: one(people, { fields: [dayPeople.personId], references: [people.id] }),
}));

export const expenseCategoriesRelations = relations(expenseCategories, ({ many }) => ({
  expenses: many(expenses),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  day: one(days, { fields: [expenses.dayId], references: [days.id] }),
  category: one(expenseCategories, {
    fields: [expenses.categoryId],
    references: [expenseCategories.id],
  }),
}));

export const exercisesRelations = relations(exercises, ({ many }) => ({
  workoutExercises: many(workoutExercises),
}));

export const workoutExercisesRelations = relations(workoutExercises, ({ one, many }) => ({
  day: one(days, { fields: [workoutExercises.dayId], references: [days.id] }),
  exercise: one(exercises, {
    fields: [workoutExercises.exerciseId],
    references: [exercises.id],
  }),
  sets: many(workoutSets),
}));

export const workoutSetsRelations = relations(workoutSets, ({ one }) => ({
  workoutExercise: one(workoutExercises, {
    fields: [workoutSets.workoutExerciseId],
    references: [workoutExercises.id],
  }),
}));

export const trackersRelations = relations(trackers, ({ many }) => ({
  options: many(trackerOptions),
  values: many(trackerValues),
}));

export const trackerOptionsRelations = relations(trackerOptions, ({ one }) => ({
  tracker: one(trackers, { fields: [trackerOptions.trackerId], references: [trackers.id] }),
}));

export const trackerValuesRelations = relations(trackerValues, ({ one }) => ({
  tracker: one(trackers, { fields: [trackerValues.trackerId], references: [trackers.id] }),
  day: one(days, { fields: [trackerValues.dayId], references: [days.id] }),
}));

export type Day = typeof days.$inferSelect;
export type Person = typeof people.$inferSelect;
export type ExpenseCategory = typeof expenseCategories.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type TripRow = typeof trips.$inferSelect;
export type Tracker = typeof trackers.$inferSelect;
export type TrackerOption = typeof trackerOptions.$inferSelect;
export type TrackerValue = typeof trackerValues.$inferSelect;
export type TrackerType = (typeof trackerType.enumValues)[number];
