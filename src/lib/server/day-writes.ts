/*
 * Database writes for a day. No auth here: callers (Server Actions, the sync API)
 * check auth and validate input first. Kept free of Next.js imports so the
 * logic can be exercised from scripts.
 */
import { eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Db } from "@/db";
import { dayPeople, days, expenses, people } from "@/db/schema";
import type { DayFields, ExpenseInput, PersonOption } from "@/lib/day";

export type DayChanges = {
  date: string;
  fields?: Partial<DayFields>;
  peopleIds?: number[];
  expenses?: ExpenseInput[];
};

/**
 * Applies changes to one day. Creates the day if needed (never twice: `date` is
 * unique and this is an upsert). Lists replace what is stored. Expense items and
 * the daily total are written in one batch, which Neon runs as one transaction.
 * Idempotent, so a failed save can safely be retried.
 */
export async function writeDayChanges(db: Db, changes: DayChanges): Promise<{ dayId: number }> {
  const { date, fields = {}, peopleIds, expenses: items } = changes;

  // With items, the total is derived from them and written together with them.
  const { moneySpentRsd: manualTotal, ...otherFields } = fields;
  const dayFields = items ? otherFields : fields;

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
    const total = items.length
      ? items.reduce((sum, item) => sum + item.amountRsd, 0)
      : (manualTotal ?? null);
    ops.push(
      db.update(days).set({ moneySpentRsd: total, updatedAt: new Date() }).where(eq(days.id, dayId)),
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
