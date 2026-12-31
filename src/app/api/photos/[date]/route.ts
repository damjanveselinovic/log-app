import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { days } from "@/db/schema";
import { unauthorizedResponse } from "@/lib/auth/server";
import { isIsoDate, logicalDate } from "@/lib/dates";
import { LIMITS } from "@/lib/day";
import { photoVersion } from "@/lib/photos";
import { setDayPhoto } from "@/lib/server/day-writes";
import { getPhotoStore } from "@/lib/server/photo-store";

/*
 * One photo per day.
 *   GET    → the JPEG (owner only; the URL carries ?v=<version>, so it can be cached for good)
 *   POST   → replace it (body: the compressed JPEG bytes)
 *   DELETE → remove it
 */

const json = (body: object, status = 200) => Response.json(body, { status });

async function currentKey(date: string): Promise<string | null> {
  const [row] = await getDb().select({ key: days.photoKey }).from(days).where(eq(days.date, date));
  return row?.key ?? null;
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/photos/[date]">) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  const { date } = await ctx.params;
  if (!isIsoDate(date)) return json({ error: "Invalid date" }, 400);

  const key = await currentKey(date);
  const bytes = key ? await getPhotoStore().get(key) : null;
  if (!key || !bytes) return json({ error: "No photo" }, 404);

  const current = request.nextUrl.searchParams.get("v") === photoVersion(key);
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
      // A versioned URL never changes content; an unversioned one may.
      "Cache-Control": current ? "private, max-age=31536000, immutable" : "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/photos/[date]">) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  const { date } = await ctx.params;
  if (!isIsoDate(date)) return json({ error: "Invalid date" }, 400);
  if (date > logicalDate()) return json({ error: "Future days can't be edited." }, 400);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > LIMITS.photoBytes) return json({ error: "That photo is too large." }, 413);

  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength) return json({ error: "No photo received." }, 400);
  if (bytes.byteLength > LIMITS.photoBytes) return json({ error: "That photo is too large." }, 413);
  // JPEG files start with FF D8 FF (the app always uploads JPEG).
  const head = new Uint8Array(bytes, 0, 3);
  if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) {
    return json({ error: "That file isn't a JPEG photo." }, 415);
  }

  const store = getPhotoStore();
  const key = `${date}/${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}.jpg`;
  try {
    await store.put(key, bytes);
  } catch (err) {
    console.error("[photos] upload failed", err);
    return json({ error: "Couldn't store the photo." }, 502);
  }

  let previous: string | null;
  try {
    previous = await setDayPhoto(getDb(), date, key);
  } catch (err) {
    console.error("[photos] database update failed", err);
    await store.delete(key).catch(() => {});
    return json({ error: "Couldn't save the photo." }, 500);
  }
  if (previous && previous !== key) {
    await store.delete(previous).catch((err) => console.error("[photos] old photo not deleted", err));
  }
  return json({ photo: photoVersion(key) });
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/photos/[date]">) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  const { date } = await ctx.params;
  if (!isIsoDate(date)) return json({ error: "Invalid date" }, 400);

  const key = await currentKey(date);
  if (!key) return json({ ok: true });
  try {
    await setDayPhoto(getDb(), date, null);
  } catch (err) {
    console.error("[photos] delete failed", err);
    return json({ error: "Couldn't remove the photo." }, 500);
  }
  await getPhotoStore()
    .delete(key)
    .catch((err) => console.error("[photos] file not deleted", err));
  return json({ ok: true });
}
