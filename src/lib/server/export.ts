import "server-only";
import { asc } from "drizzle-orm";
import type { Db } from "@/db";
import {
  dayPhotos,
  days,
  exercises,
  expenseCategories,
  expenses,
  people,
  trackerOptions,
  trackers,
  trips,
  workoutExercises,
  workoutSets,
} from "@/db/schema";
import { normalizeTakenAt } from "@/lib/data/photo-rows";
import { formatSet } from "@/lib/day";

/*
 * Data export. JSON is complete (for backups); CSV is one row per day (for
 * spreadsheets). Names are resolved, so the files read on their own.
 * Photo files aren't included: each day lists its photos (when added, when and
 * where taken, and the signed-in download path).
 */

type ExportValue = boolean | number | string | string[] | null;

export async function buildExport(db: Db) {
  const [dayRows, peopleRows, categoryRows, exerciseRows, trackerRows, optionRows, tripRows] = await Promise.all([
    db.query.days.findMany({
      orderBy: [asc(days.date)],
      with: {
        people: { columns: { personId: true } },
        expenses: { orderBy: [asc(expenses.sortOrder), asc(expenses.id)] },
        workoutExercises: {
          orderBy: [asc(workoutExercises.sortOrder), asc(workoutExercises.id)],
          with: { sets: { orderBy: [asc(workoutSets.sortOrder), asc(workoutSets.id)] } },
        },
        trackerValues: true,
        photos: { orderBy: [asc(dayPhotos.createdAt), asc(dayPhotos.id)] },
      },
    }),
    db.select().from(people).orderBy(asc(people.name)),
    db.select().from(expenseCategories).orderBy(asc(expenseCategories.sortOrder)),
    db.select().from(exercises).orderBy(asc(exercises.name)),
    db.select().from(trackers).orderBy(asc(trackers.sortOrder), asc(trackers.id)),
    db.select().from(trackerOptions).orderBy(asc(trackerOptions.sortOrder), asc(trackerOptions.id)),
    db.select().from(trips).orderBy(asc(trips.startDate)),
  ]);

  const personName = new Map(peopleRows.map((p) => [p.id, p.name]));
  const categoryName = new Map(categoryRows.map((c) => [c.id, c.name]));
  const exerciseName = new Map(exerciseRows.map((e) => [e.id, e.name]));
  const optionLabel = new Map(optionRows.map((o) => [o.id, o.label]));

  const exportedDays = dayRows.map((d) => {
    const trackerValues: Record<string, ExportValue> = {};
    for (const v of d.trackerValues) {
      trackerValues[String(v.trackerId)] = v.valueOptions
        ? v.valueOptions.map((id) => optionLabel.get(id) ?? `#${id}`)
        : (v.valueBool ?? v.valueNum ?? v.valueText ?? null);
    }
    return {
      date: d.date,
      gym: d.gym,
      mood: d.mood,
      energy: d.energy,
      coffeeCups: d.coffeeCups,
      calories: d.calories,
      proteinG: d.proteinG,
      carbsG: d.carbsG,
      fatG: d.fatG,
      moneySpentRsd: d.moneySpentRsd,
      moneySpentEur: d.moneySpentEur,
      trip: tripRows.find((t) => d.date >= t.startDate && d.date <= t.endDate)?.name ?? null,
      expenses: d.expenses.map((e) => ({
        amountRsd: e.amountRsd,
        amountEur: e.amountEur,
        category: e.categoryId ? (categoryName.get(e.categoryId) ?? null) : null,
        note: e.note,
      })),
      people: d.people.map((p) => personName.get(p.personId) ?? `#${p.personId}`),
      chilledAtHome: d.chilledAtHome,
      steps: d.steps,
      screenTimeMinutes: d.screenTimeMinutes,
      syncedAt: d.syncedAt?.toISOString() ?? null,
      workout: d.workoutExercises.map((we) => ({
        exercise: exerciseName.get(we.exerciseId) ?? `#${we.exerciseId}`,
        sets: we.sets.map((s) => ({ reps: s.reps, weightKg: s.weightKg })),
      })),
      trackers: trackerValues,
      memoryText: d.memoryText,
      photos: d.photos.map((p) => ({
        id: p.id,
        addedAt: p.createdAt.toISOString(),
        takenAt: normalizeTakenAt(p.takenAt),
        location: p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng, source: p.locationSource } : null,
        url: `/api/photos/${p.id}`,
      })),
    };
  });

  return {
    app: "Log",
    formatVersion: 4,
    exportedAt: new Date().toISOString(),
    trackers: trackerRows.map((t) => ({
      id: t.id,
      name: t.name,
      type: t.type,
      unit: t.unit,
      goal: t.goal,
      color: t.color,
      hidden: t.archived,
      options: optionRows
        .filter((o) => o.trackerId === t.id)
        .map((o) => ({ id: o.id, label: o.label, hidden: o.archived })),
    })),
    people: peopleRows.map((p) => ({ name: p.name, hidden: p.archived })),
    expenseCategories: categoryRows.map((c) => ({ name: c.name, color: c.color, hidden: c.archived })),
    exercises: exerciseRows.map((e) => ({ name: e.name, hidden: e.archived })),
    trips: tripRows.map((t) => ({ name: t.name, startDate: t.startDate, endDate: t.endDate, eurRate: t.eurRate })),
    days: exportedDays,
  };
}

export type ExportData = Awaited<ReturnType<typeof buildExport>>;

// ─── CSV ─────────────────────────────────────────────────────────────────────

/**
 * One CSV cell. Text that a spreadsheet would run as a formula (= + - @ or a
 * control character at the start) is prefixed with an apostrophe.
 */
function cell(value: ExportValue | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "number") return String(value);
  let text = Array.isArray(value) ? value.join("; ") : value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n;]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(data: ExportData): string {
  // Tracker columns by name; a repeated name gets its id so columns stay distinct.
  const names = data.trackers.map((t) => t.name);
  const trackerColumns = data.trackers.map((t) => ({
    id: String(t.id),
    header: names.filter((n) => n === t.name).length > 1 ? `${t.name} (#${t.id})` : t.name,
  }));

  const header = [
    "date",
    "gym",
    "workout",
    "mood",
    "energy",
    "coffee_cups",
    "calories",
    "protein_g",
    "carbs_g",
    "fat_g",
    "money_spent_rsd",
    "money_spent_eur",
    "expense_items",
    "trip",
    "people",
    "chilled_at_home",
    "steps",
    "screen_time_minutes",
    ...trackerColumns.map((c) => c.header),
    "memory",
    "photos",
    "photo_locations",
  ];

  const rows = data.days.map((d) => [
    d.date,
    d.gym,
    d.workout.map((w) => `${w.exercise}: ${w.sets.map(formatSet).join(", ") || "no sets"}`).join(" | ") || null,
    d.mood,
    d.energy,
    d.coffeeCups,
    d.calories,
    d.proteinG,
    d.carbsG,
    d.fatG,
    d.moneySpentRsd,
    d.moneySpentEur,
    d.expenses
      .map((e) => [e.amountEur !== null ? `${e.amountEur} EUR (${e.amountRsd} RSD)` : `${e.amountRsd} RSD`, e.category, e.note].filter(Boolean).join(" "))
      .join(" | ") || null,
    d.trip,
    d.people.length ? d.people : null,
    d.chilledAtHome,
    d.steps,
    d.screenTimeMinutes,
    ...trackerColumns.map((c) => d.trackers[c.id]),
    d.memoryText,
    d.photos.length,
    d.photos.map((p) => (p.location ? `${p.location.lat.toFixed(5)} ${p.location.lng.toFixed(5)}` : null)).filter((x) => x !== null).join(" | ") || null,
  ]);

  // BOM: Excel then reads the file as UTF-8 (names like "Đoković" stay intact).
  return "\uFEFF" + [header.map(cell), ...rows.map((r) => r.map(cell))].map((r) => r.join(",")).join("\r\n") + "\r\n";
}
