/*
 * Day photos: one per day, always a JPEG compressed on the device before upload.
 * Stored under the key "<date>/<random id>.jpg"; a new upload gets a new id, so
 * the id doubles as a cache-busting version in the photo's URL.
 * Client-safe.
 */

/** The random part of a photo key ("2026-12-31/k3j9x2.jpg" → "k3j9x2"). */
export function photoVersion(key: string): string {
  return key.split("/").pop()?.replace(/\.jpg$/, "") ?? key;
}

/** URL of a day's photo. Served only to the signed-in owner. */
export function photoUrl(date: string, version: string): string {
  return `/api/photos/${date}?v=${encodeURIComponent(version)}`;
}

/** Longest side after compression, and JPEG quality. ~250–600 KB for a phone photo. */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_QUALITY = 0.82;
