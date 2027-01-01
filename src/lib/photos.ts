/*
 * Day photos: several per day, always JPEGs made on the device before upload
 * (the full photo plus a small square thumbnail for grids).
 * Stored under "<date>/<random id>.jpg" and "<date>/<random id>.t.jpg".
 * Client-safe.
 */

/**
 * A photo as the UI sees it. `thumb` is false for photos uploaded before
 * thumbnails existed. `date` is the day it belongs to; `takenAt` the capture
 * time from the photo itself ("yyyy-mm-ddThh:mm:ss", local wall-clock time);
 * `lat`/`lng` where it was taken. Lists that don't need them leave them out.
 */
export type DayPhoto = {
  id: number;
  thumb: boolean;
  date?: string;
  takenAt?: string | null;
  lat?: number | null;
  lng?: number | null;
};

export type PhotoLocation = { lat: number; lng: number };
export type LocationSource = "photo" | "device" | "map";
export const LOCATION_SOURCES: readonly LocationSource[] = ["photo", "device", "map"];

export const hasLocation = (p: DayPhoto): p is DayPhoto & PhotoLocation =>
  typeof p.lat === "number" && typeof p.lng === "number";

/** A valid WGS84 point (and not the 0,0 that broken GPS data sometimes gives). */
export function isValidLocation(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/** "2026-03-12T14:05:33": a plausible capture time (not in the future, not before 1900). */
export function isValidTakenAt(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const time = Date.parse(`${value}Z`);
  return year >= 1900 && Number.isFinite(time) && time < Date.now() + 2 * 86_400_000;
}

/** URL of a photo (or its thumbnail). Served only to the signed-in owner; never changes, so cached for good. */
export function photoUrl(photo: DayPhoto, size: "full" | "thumb" = "full"): string {
  return size === "thumb" && photo.thumb ? `/api/photos/${photo.id}?size=thumb` : `/api/photos/${photo.id}`;
}

/** Longest side after compression, and JPEG quality. ~250–600 KB for a phone photo. */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_QUALITY = 0.82;

/** Thumbnails: a centered square, small enough that a full year of them loads fast (~5–10 KB each). */
export const THUMB_SIDE = 192;
export const THUMB_QUALITY = 0.72;

/**
 * Upload size caps. Vercel Functions refuse request bodies over 4.5 MB, so one
 * upload (photo + thumbnail + form overhead) must stay below that: 3.5 MiB +
 * 512 KiB + 64 KiB ≈ 4.26 MB. A compressed photo is far smaller; if one isn't,
 * the device re-encodes it at a lower quality.
 */
export const PHOTO_MAX_BYTES = 3.5 * 1024 * 1024;
export const THUMB_MAX_BYTES = 512 * 1024;
export const UPLOAD_MAX_BYTES = PHOTO_MAX_BYTES + THUMB_MAX_BYTES + 64 * 1024;

/** Most photos one day can hold. */
export const PHOTOS_PER_DAY = 12;

/**
 * When a photo was taken, for the viewer's overlay: "12 March 2026" and
 * "Thursday · 14:05". Without a capture time, the day it belongs to (no time).
 */
export function photoWhen(photo: DayPhoto): { date: string; detail: string } | null {
  const source = photo.takenAt ?? (photo.date ? `${photo.date}T12:00:00` : null);
  if (!source) return null;
  // Wall-clock time: format it as-is (UTC in, UTC out), never shifted to the viewer's time zone.
  const at = new Date(`${source}Z`);
  if (Number.isNaN(at.getTime())) return null;
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(at);
  const weekday = part({ weekday: "long" });
  return {
    date: part({ day: "numeric", month: "long", year: "numeric" }),
    detail: photo.takenAt ? `${weekday} · ${part({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}` : weekday,
  };
}
