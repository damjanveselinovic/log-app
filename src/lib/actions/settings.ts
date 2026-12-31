"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { z } from "zod";
import { getDb } from "@/db";
import { exercises, expenseCategories, people, trackerOptions, trackers } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { CATEGORY_COLORS, LIMITS, type ActionResult, type TrackerType } from "@/lib/day";
import { HUES } from "@/lib/metrics";
import { upsertExercise, upsertPerson } from "@/lib/server/day-writes";

/*
 * Settings: custom trackers and the reusable lists (people, expense categories,
 * exercises). Things are archived (hidden) rather than deleted, so history stays
 * intact; only an archived tracker can be deleted for good.
 */

const cleanName = (raw: unknown) => String(raw ?? "").trim().replace(/\s+/g, " ");

/** Postgres unique violation → a readable message. */
function isDuplicate(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

async function run<T extends object>(label: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, ...(await fn()) };
  } catch (err) {
    if (isDuplicate(err)) return { ok: false, error: "That name is already used." };
    console.error(`[settings:${label}]`, err);
    return { ok: false, error: "Couldn't save that. Check your connection and try again." };
  }
}

// ─── Trackers ────────────────────────────────────────────────────────────────

const trackerFields = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(LIMITS.trackerName, "That name is too long."),
  unit: z.string().trim().max(LIMITS.trackerUnit, "That unit is too long.").nullable(),
  goal: z.number().finite().min(-LIMITS.trackerNumber).max(LIMITS.trackerNumber).nullable(),
  color: z.enum(HUES),
});

const newTrackerSchema = trackerFields.extend({
  type: z.enum(["boolean", "number", "scale", "multi_select", "text"]),
  options: z
    .array(z.string().trim().min(1).max(LIMITS.optionLabel))
    .max(LIMITS.trackerOptions)
    .default([]),
});

export type NewTrackerInput = z.input<typeof newTrackerSchema>;
export type TrackerFieldsInput = z.input<typeof trackerFields>;

const firstError = (error: z.ZodError) => error.issues[0]?.message ?? "Some values are invalid.";

/** Unit and goal only make sense for number trackers. */
function forType<T extends { unit: string | null; goal: number | null }>(type: TrackerType, fields: T): T {
  return type === "number" ? { ...fields, unit: fields.unit || null } : { ...fields, unit: null, goal: null };
}

export async function createTracker(input: NewTrackerInput): Promise<ActionResult<{ id: number }>> {
  await requireAuth();
  const parsed = newTrackerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { options, type, ...fields } = parsed.data;
  if (type === "multi_select" && !options.length) {
    return { ok: false, error: "Add at least one option." };
  }

  return run("createTracker", async () => {
    const db = getDb();
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(max(${trackers.sortOrder}), -1)::int + 1` })
      .from(trackers);
    const [row] = await db
      .insert(trackers)
      .values({ ...forType(type, fields), type, sortOrder: next })
      .returning({ id: trackers.id });
    const labels = [...new Map(options.map((o) => [o.toLowerCase(), o])).values()];
    if (type === "multi_select" && labels.length) {
      await db.insert(trackerOptions).values(labels.map((label, i) => ({ trackerId: row.id, label, sortOrder: i })));
    }
    return { id: row.id };
  });
}

export async function updateTracker(id: number, input: TrackerFieldsInput): Promise<ActionResult> {
  await requireAuth();
  const parsed = trackerFields.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  return run("updateTracker", async () => {
    const db = getDb();
    const [current] = await db.select({ type: trackers.type }).from(trackers).where(eq(trackers.id, id));
    if (!current) throw new Error("Tracker not found");
    await db.update(trackers).set(forType(current.type, parsed.data)).where(eq(trackers.id, id));
    return {};
  });
}

export async function setTrackerArchived(id: number, archived: boolean): Promise<ActionResult> {
  await requireAuth();
  return run("archiveTracker", async () => {
    await getDb().update(trackers).set({ archived }).where(eq(trackers.id, id));
    return {};
  });
}

/** Deletes a tracker and all its values. Only allowed once it is archived, as a safety step. */
export async function deleteTracker(id: number): Promise<ActionResult> {
  await requireAuth();
  return run("deleteTracker", async () => {
    const deleted = await getDb()
      .delete(trackers)
      .where(and(eq(trackers.id, id), eq(trackers.archived, true)))
      .returning({ id: trackers.id });
    if (!deleted.length) throw new Error("Only hidden trackers can be deleted");
    return {};
  });
}

/** Moves a tracker one place up or down in the display order. */
export async function moveTracker(id: number, direction: -1 | 1): Promise<ActionResult> {
  await requireAuth();
  return run("moveTracker", async () => {
    const db = getDb();
    const list = await db
      .select({ id: trackers.id })
      .from(trackers)
      .orderBy(asc(trackers.sortOrder), asc(trackers.id));
    const from = list.findIndex((t) => t.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= list.length) return {};
    [list[from], list[to]] = [list[to], list[from]];
    const updates: BatchItem<"pg">[] = list.map((t, i) =>
      db.update(trackers).set({ sortOrder: i }).where(eq(trackers.id, t.id)),
    );
    await db.batch(updates as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
    return {};
  });
}

export async function addTrackerOption(
  trackerId: number,
  rawLabel: string,
): Promise<ActionResult<{ option: { id: number; label: string; archived: boolean } }>> {
  await requireAuth();
  const label = cleanName(rawLabel);
  if (!label) return { ok: false, error: "Enter an option." };
  if (label.length > LIMITS.optionLabel) return { ok: false, error: "That option is too long." };

  return run("addOption", async () => {
    const db = getDb();
    const existing = await db
      .select({ id: trackerOptions.id, label: trackerOptions.label, sortOrder: trackerOptions.sortOrder })
      .from(trackerOptions)
      .where(eq(trackerOptions.trackerId, trackerId));
    if (existing.length >= LIMITS.trackerOptions) throw new Error("Too many options");
    const same = existing.find((o) => o.label.toLowerCase() === label.toLowerCase());
    if (same) {
      await db.update(trackerOptions).set({ archived: false }).where(eq(trackerOptions.id, same.id));
      return { option: { id: same.id, label: same.label, archived: false } };
    }
    const [row] = await db
      .insert(trackerOptions)
      .values({ trackerId, label, sortOrder: Math.max(-1, ...existing.map((o) => o.sortOrder)) + 1 })
      .returning({ id: trackerOptions.id, label: trackerOptions.label, archived: trackerOptions.archived });
    return { option: row };
  });
}

export async function updateTrackerOption(
  id: number,
  change: { label?: string; archived?: boolean },
): Promise<ActionResult> {
  await requireAuth();
  const set: { label?: string; archived?: boolean } = {};
  if (change.label !== undefined) {
    const label = cleanName(change.label);
    if (!label) return { ok: false, error: "Enter an option." };
    if (label.length > LIMITS.optionLabel) return { ok: false, error: "That option is too long." };
    set.label = label;
  }
  if (change.archived !== undefined) set.archived = Boolean(change.archived);
  if (!Object.keys(set).length) return { ok: true };

  return run("updateOption", async () => {
    await getDb().update(trackerOptions).set(set).where(eq(trackerOptions.id, id));
    return {};
  });
}

// ─── People, expense categories, exercises ───────────────────────────────────

export type ListKind = "people" | "categories" | "exercises";
export type ListItem = { id: number; name: string; archived: boolean; color?: string };

const tables = { people, categories: expenseCategories, exercises } as const;
const nameLimit: Record<ListKind, number> = {
  people: LIMITS.personName,
  categories: LIMITS.categoryName,
  exercises: LIMITS.exerciseName,
};

function checkName(kind: ListKind, raw: string): string | { error: string } {
  const name = cleanName(raw);
  if (!name) return { error: "Enter a name." };
  if (name.length > nameLimit[kind]) return { error: "That name is too long." };
  return name;
}

export async function createListItem(kind: ListKind, rawName: string): Promise<ActionResult<{ item: ListItem }>> {
  await requireAuth();
  const name = checkName(kind, rawName);
  if (typeof name !== "string") return { ok: false, ...name };

  return run("createListItem", async () => {
    const db = getDb();
    if (kind === "people") return { item: await upsertPerson(db, name) };
    if (kind === "exercises") return { item: { ...(await upsertExercise(db, name)), archived: false } };
    const { rows } = await db.execute<ListItem>(sql`
      insert into expense_categories (name, color, sort_order)
      values (${name}, ${CATEGORY_COLORS[CATEGORY_COLORS.length - 1]},
              (select coalesce(max(sort_order), -1) + 1 from expense_categories))
      on conflict ((lower(name))) do update set archived = false
      returning id, name, archived, color
    `);
    return { item: rows[0] };
  });
}

export async function updateListItem(
  kind: ListKind,
  id: number,
  change: { name?: string; archived?: boolean; color?: string },
): Promise<ActionResult> {
  await requireAuth();
  const set: { name?: string; archived?: boolean; color?: string } = {};
  if (change.name !== undefined) {
    const name = checkName(kind, change.name);
    if (typeof name !== "string") return { ok: false, ...name };
    set.name = name;
  }
  if (change.archived !== undefined) set.archived = Boolean(change.archived);
  if (change.color !== undefined) {
    if (kind !== "categories" || !(CATEGORY_COLORS as readonly string[]).includes(change.color)) {
      return { ok: false, error: "Pick one of the colors." };
    }
    set.color = change.color;
  }
  if (!Object.keys(set).length) return { ok: true };

  return run("updateListItem", async () => {
    const table = tables[kind];
    await getDb().update(table).set(set).where(eq(table.id, id));
    return {};
  });
}
