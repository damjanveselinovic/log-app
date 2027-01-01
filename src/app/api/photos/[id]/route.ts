import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { dayPhotos } from "@/db/schema";
import { unauthorizedResponse } from "@/lib/auth/server";
import { removeDayPhoto } from "@/lib/server/day-writes";
import { getPhotoStore } from "@/lib/server/photo-store";

/*
 * One photo, by id (owner only).
 *   GET    → the JPEG; ?size=thumb → its small square thumbnail (or the full photo if it has none)
 *   DELETE → remove it and its files
 * Photo rows never change, so responses are cached for good.
 */

const json = (body: object, status = 200) => Response.json(body, { status });
const parseId = (raw: string) => (/^\d{1,9}$/.test(raw) ? Number(raw) : null);

export async function GET(request: NextRequest, ctx: RouteContext<"/api/photos/[id]">) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  const id = parseId((await ctx.params).id);
  if (id === null) return json({ error: "Invalid photo" }, 400);

  const [row] = await getDb()
    .select({ key: dayPhotos.key, thumbKey: dayPhotos.thumbKey })
    .from(dayPhotos)
    .where(eq(dayPhotos.id, id));
  if (!row) return json({ error: "No photo" }, 404);

  const wantsThumb = request.nextUrl.searchParams.get("size") === "thumb";
  let bytes: ArrayBuffer | null;
  try {
    bytes = await getPhotoStore().get(wantsThumb && row.thumbKey ? row.thumbKey : row.key);
  } catch (err) {
    console.error("[photos] read failed", err);
    return json({ error: "Couldn't load the photo." }, 502);
  }
  if (!bytes) return json({ error: "No photo" }, 404);

  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/photos/[id]">) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  const id = parseId((await ctx.params).id);
  if (id === null) return json({ error: "Invalid photo" }, 400);

  let removed: Awaited<ReturnType<typeof removeDayPhoto>>;
  try {
    removed = await removeDayPhoto(getDb(), id);
  } catch (err) {
    console.error("[photos] delete failed", err);
    return json({ error: "Couldn't remove the photo." }, 500);
  }
  if (removed) {
    const store = getPhotoStore();
    await Promise.all([store.delete(removed.key), removed.thumbKey ? store.delete(removed.thumbKey) : null]).catch(
      (err) => console.error("[photos] files not deleted", err),
    );
  }
  return json({ ok: true });
}
