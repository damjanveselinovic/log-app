/*
 * Database writes for trips. No auth here (the Server Actions check it); free
 * of Next.js imports so scripts can exercise it.
 */
import { and, gte, lte, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { trips } from "@/db/schema";
import type { Trip } from "@/lib/trips";

export type TripFields = Omit<Trip, "id">;

/** Another trip that shares a day with this range, if any. */
export async function findOverlap(db: Db, fields: Pick<Trip, "startDate" | "endDate">, exceptId?: number) {
  const [row] = await db
    .select({ id: trips.id, name: trips.name, startDate: trips.startDate, endDate: trips.endDate })
    .from(trips)
    .where(
      and(
        lte(trips.startDate, fields.endDate),
        gte(trips.endDate, fields.startDate),
        exceptId !== undefined ? ne(trips.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Gives every euro amount on the trip's days its dinar value at the trip's
 * rate, and their days' totals, in one transaction. Idempotent, so it simply
 * runs after every save of a trip with a rate (a corrected rate, or days that
 * joined the trip, are then counted at that rate). Amounts entered in dinars
 * aren't touched.
 */
export async function applyTripRate(db: Db, trip: Pick<Trip, "startDate" | "endDate" | "eurRate">) {
  if (!trip.eurRate) return;
  const { startDate: start, endDate: end, eurRate: rate } = trip;
  await db.batch([
    db.execute(sql`
      update expenses e set amount_rsd = round(e.amount_eur * ${rate}::numeric)::int
      from days d
      where d.id = e.day_id and d.date between ${start} and ${end} and e.amount_eur is not null
    `),
    db.execute(sql`
      update days d set
        money_spent_rsd = case
          when exists (select 1 from expenses x where x.day_id = d.id)
            then (select sum(x.amount_rsd)::int from expenses x where x.day_id = d.id)
          else round(d.money_spent_eur * ${rate}::numeric)::int
        end,
        updated_at = now()
      where d.date between ${start} and ${end}
        and (d.money_spent_eur is not null
          or exists (select 1 from expenses x where x.day_id = d.id and x.amount_eur is not null))
    `),
  ]);
}
