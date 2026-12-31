import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { trackerOptions, trackers } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import type { TrackerDef } from "@/lib/day";
import { isHueName } from "@/lib/metrics";

/** Custom trackers in display order. Archived ones are left out unless asked for. */
export async function getTrackers({ includeArchived = false } = {}): Promise<TrackerDef[]> {
  await requireAuth();
  const db = getDb();
  const [rows, options] = await Promise.all([
    db
      .select()
      .from(trackers)
      .where(includeArchived ? undefined : eq(trackers.archived, false))
      .orderBy(asc(trackers.sortOrder), asc(trackers.id)),
    db.select().from(trackerOptions).orderBy(asc(trackerOptions.sortOrder), asc(trackerOptions.id)),
  ]);

  return rows.map((t) => ({
    id: t.id,
    name: t.name,
    type: t.type,
    unit: t.unit,
    goal: t.goal,
    color: t.color && isHueName(t.color) ? t.color : "blue",
    archived: t.archived,
    options: options
      .filter((o) => o.trackerId === t.id)
      .map((o) => ({ id: o.id, label: o.label, archived: o.archived })),
  }));
}
