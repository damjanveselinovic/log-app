import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { unauthorizedResponse } from "@/lib/auth/server";
import { isIsoDate, logicalDate } from "@/lib/dates";
import { LIMITS } from "@/lib/day";
import { PHOTOS_PER_DAY } from "@/lib/photos";
import { addDayPhoto } from "@/lib/server/day-writes";
import { getPhotoStore } from "@/lib/server/photo-store";

/*
 * POST /api/photos: add a photo to a day (owner only).
 * multipart/form-data with `date` (yyyy-mm-dd), `photo` (the compressed JPEG)
 * and `thumb` (its small square JPEG). Returns { photo: { id, thumb } }.
 * Each photo is served and deleted at /api/photos/<id>.
 */

const json = (body: object, status = 200) => Response.json(body, { status });
const THUMB_BYTES = 512 * 1024;

const isJpeg = (bytes: ArrayBuffer) => {
  const head = new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength));
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
};

export async function POST(request: NextRequest) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > LIMITS.photoBytes + THUMB_BYTES + 64 * 1024) return json({ error: "That photo is too large." }, 413);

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
  if (photo.size > LIMITS.photoBytes) return json({ error: "That photo is too large." }, 413);
  if (thumb !== null && (!(thumb instanceof Blob) || thumb.size > THUMB_BYTES)) {
    return json({ error: "That thumbnail is invalid." }, 400);
  }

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
    photoId = await addDayPhoto(getDb(), date, key, thumbKey);
  } catch (err) {
    console.error("[photos] database update failed", err);
    await removeFiles();
    return json({ error: "Couldn't save the photo." }, 500);
  }
  if (photoId === null) {
    await removeFiles();
    return json({ error: `A day can hold up to ${PHOTOS_PER_DAY} photos.` }, 409);
  }
  return json({ photo: { id: photoId, thumb: thumbKey !== null } });
}
