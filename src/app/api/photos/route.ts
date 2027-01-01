import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { unauthorizedResponse } from "@/lib/auth/server";
import { isIsoDate, logicalDate } from "@/lib/dates";
import {
  isValidLocation,
  isValidTakenAt,
  LOCATION_SOURCES,
  PHOTO_MAX_BYTES,
  PHOTOS_PER_DAY,
  THUMB_MAX_BYTES,
  UPLOAD_MAX_BYTES,
  type LocationSource,
} from "@/lib/photos";
import { addDayPhoto, setPhotosLocation, type PhotoMeta } from "@/lib/server/day-writes";
import { getPhotoStore } from "@/lib/server/photo-store";

/*
 * POST /api/photos: add a photo to a day (owner only).
 * multipart/form-data with `date` (yyyy-mm-dd), `photo` (the compressed JPEG)
 * and `thumb` (its small square JPEG), plus what the device read from the
 * original file before compressing it (the stored JPEG has no metadata):
 * optional `takenAt` ("yyyy-mm-ddThh:mm:ss") and `lat`/`lng`. Invalid metadata
 * is dropped, not refused. Returns { photo: DayPhoto }.
 * Each photo is served and deleted at /api/photos/<id>.
 *
 * PATCH /api/photos: set or remove the location of photos (owner only).
 * JSON { ids: number[], location: { lat, lng } | null, source?: "device" | "map" }.
 */

const json = (body: object, status = 200) => Response.json(body, { status });

const isJpeg = (bytes: ArrayBuffer) => {
  const head = new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength));
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
};

export async function POST(request: NextRequest) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > UPLOAD_MAX_BYTES) return json({ error: "That photo is too large." }, 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "No photo received." }, 400);
  }
  const date = form.get("date");
  const photo = form.get("photo");
  const thumb = form.get("thumb");
  if (typeof date !== "string" || !isIsoDate(date)) return json({ error: "Invalid date" }, 400);
  if (date > logicalDate()) return json({ error: "Future days can't be edited." }, 400);
  if (!(photo instanceof Blob) || !photo.size) return json({ error: "No photo received." }, 400);
  if (photo.size > PHOTO_MAX_BYTES) return json({ error: "That photo is too large." }, 413);
  if (thumb !== null && (!(thumb instanceof Blob) || thumb.size > THUMB_MAX_BYTES)) {
    return json({ error: "That thumbnail is invalid." }, 400);
  }

  const meta = readMeta(form);

  const photoBytes = await photo.arrayBuffer();
  const thumbBytes = thumb instanceof Blob && thumb.size ? await thumb.arrayBuffer() : null;
  // The app always uploads JPEG (files start with FF D8 FF).
  if (!isJpeg(photoBytes) || (thumbBytes && !isJpeg(thumbBytes))) {
    return json({ error: "That file isn't a JPEG photo." }, 415);
  }

  const store = getPhotoStore();
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const key = `${date}/${id}.jpg`;
  const thumbKey = thumbBytes ? `${date}/${id}.t.jpg` : null;
  const removeFiles = () =>
    Promise.all([store.delete(key), thumbKey ? store.delete(thumbKey) : null]).catch((err) =>
      console.error("[photos] cleanup failed", err),
    );

  try {
    await store.put(key, photoBytes);
    if (thumbKey && thumbBytes) await store.put(thumbKey, thumbBytes);
  } catch (err) {
    console.error("[photos] upload failed", err);
    await removeFiles();
    return json({ error: "Couldn't store the photo." }, 502);
  }

  let photoId: number | null;
  try {
    photoId = await addDayPhoto(getDb(), date, key, thumbKey, meta);
  } catch (err) {
    console.error("[photos] database update failed", err);
    await removeFiles();
    return json({ error: "Couldn't save the photo." }, 500);
  }
  if (photoId === null) {
    await removeFiles();
    return json({ error: `A day can hold up to ${PHOTOS_PER_DAY} photos.` }, 409);
  }
  return json({
    photo: {
      id: photoId,
      thumb: thumbKey !== null,
      date,
      takenAt: meta.takenAt,
      lat: meta.location?.lat ?? null,
      lng: meta.location?.lng ?? null,
    },
  });
}

function readMeta(form: FormData): PhotoMeta {
  const takenAt = form.get("takenAt");
  const lat = Number(form.get("lat") ?? NaN);
  const lng = Number(form.get("lng") ?? NaN);
  return {
    takenAt: isValidTakenAt(takenAt) ? takenAt : null,
    location: isValidLocation(lat, lng) ? { lat: round(lat), lng: round(lng) } : null,
  };
}

/** ~1 cm is plenty; keeps stored numbers tidy. */
const round = (degrees: number) => Math.round(degrees * 1e7) / 1e7;

const MAX_IDS = 200;

export async function PATCH(request: NextRequest) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;

  let body: { ids?: unknown; location?: unknown; source?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const ids = body.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_IDS || !ids.every((id) => Number.isInteger(id) && id > 0)) {
    return json({ error: "Invalid photos" }, 400);
  }

  let location: { lat: number; lng: number } | null = null;
  let source: LocationSource | null = null;
  if (body.location !== null) {
    const { lat, lng } = (body.location ?? {}) as { lat?: unknown; lng?: unknown };
    if (!isValidLocation(lat, lng)) return json({ error: "Invalid location" }, 400);
    location = { lat: round(lat as number), lng: round(lng as number) };
    source = LOCATION_SOURCES.includes(body.source as LocationSource) ? (body.source as LocationSource) : "map";
  }

  try {
    const updated = await setPhotosLocation(getDb(), [...new Set(ids as number[])], location, source);
    return json({ ok: true, updated, location });
  } catch (err) {
    console.error("[photos] location update failed", err);
    return json({ error: "Couldn't save the location." }, 500);
  }
}
