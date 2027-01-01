/*
 * Day photos: several per day, always JPEGs made on the device before upload
 * (the full photo plus a small square thumbnail for grids).
 * Stored under "<date>/<random id>.jpg" and "<date>/<random id>.t.jpg".
 * Client-safe.
 */

/** A photo as the UI sees it. `thumb` is false for photos uploaded before thumbnails existed. */
export type DayPhoto = { id: number; thumb: boolean };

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
