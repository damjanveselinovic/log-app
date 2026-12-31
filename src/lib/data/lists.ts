import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dayPeople, exercises, expenseCategories, expenses, people, workoutExercises } from "@/db/schema";
import type { ListItem, ListKind } from "@/lib/actions/settings";
import { requireAuth } from "@/lib/auth/server";

export type ListItemWithUse = ListItem & { uses: number };

/** A reusable list for Settings, alphabetical (categories in their own order), with usage counts. */
export async function getListItems(kind: ListKind): Promise<ListItemWithUse[]> {
  await requireAuth();
  const db = getDb();

  if (kind === "people") {
    const uses = count(dayPeople.dayId);
    const rows = await db
      .select({ id: people.id, name: people.name, archived: people.archived, uses })
      .from(people)
      .leftJoin(dayPeople, eq(dayPeople.personId, people.id))
      .groupBy(people.id)
      .orderBy(asc(people.name));
    return rows.map((r) => ({ ...r, uses: Number(r.uses) }));
  }

  if (kind === "exercises") {
    const uses = count(workoutExercises.id);
    const rows = await db
      .select({ id: exercises.id, name: exercises.name, archived: exercises.archived, uses })
      .from(exercises)
      .leftJoin(workoutExercises, eq(workoutExercises.exerciseId, exercises.id))
      .groupBy(exercises.id)
      .orderBy(asc(exercises.name));
    return rows.map((r) => ({ ...r, uses: Number(r.uses) }));
  }

  const uses = count(expenses.id);
  const rows = await db
    .select({
      id: expenseCategories.id,
      name: expenseCategories.name,
      archived: expenseCategories.archived,
      color: expenseCategories.color,
      uses,
    })
    .from(expenseCategories)
    .leftJoin(expenses, eq(expenses.categoryId, expenseCategories.id))
    .groupBy(expenseCategories.id)
    .orderBy(asc(expenseCategories.sortOrder), asc(expenseCategories.name));
  return rows.map((r) => ({ ...r, uses: Number(r.uses) }));
}
