import { sql } from "drizzle-orm";
import { dayPhotos } from "@/db/schema";
import type { DayPhoto } from "@/lib/photos";

/*
 * One way to read a photo row into what the UI sees (DayPhoto), shared by
 * every query that lists photos.
 */

/** Columns for `db.select({...})`. */
export const photoColumns = {
  id: dayPhotos.id,
  thumbKey: dayPhotos.thumbKey,
  takenAt: dayPhotos.takenAt,
  lat: dayPhotos.lat,
  lng: dayPhotos.lng,
};

/** Columns for relational queries (`with: { photos: { columns } }`). */
export const photoRelationColumns = { id: true, thumbKey: true, takenAt: true, lat: true, lng: true } as const;

/** The same fields as JSON, for raw SQL that aggregates photos (`json_agg(...)`); `p` is day_photos, `d` days. */
export const photoJson = sql`json_build_object(
  'id', p.id,
  'thumb', p.thumb_key is not null,
  'date', d.date::text,
  'takenAt', to_char(p.taken_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
  'lat', p.lat,
  'lng', p.lng
)`;

type Row = {
  id: number;
  thumbKey: string | null;
  takenAt?: string | null;
  lat?: number | null;
  lng?: number | null;
};

/** Postgres gives "2026-03-12 14:05:33(.123)"; the UI uses "2026-03-12T14:05:33". */
export const normalizeTakenAt = (value: string | null | undefined) =>
  value ? value.replace(" ", "T").slice(0, 19) : null;

export function toDayPhoto(row: Row, date?: string): DayPhoto {
  return {
    id: row.id,
    thumb: row.thumbKey !== null,
    ...(date && { date }),
    takenAt: normalizeTakenAt(row.takenAt),
    lat: row.lat ?? null,
    lng: row.lng ?? null,
  };
}
