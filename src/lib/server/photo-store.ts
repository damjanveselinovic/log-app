import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getStore, type Store } from "@netlify/blobs";

/*
 * Where photo bytes live.
 * - On Netlify: a Netlify Blobs store named "photos" (the runtime provides access).
 * - Elsewhere with NETLIFY_SITE_ID + NETLIFY_BLOBS_TOKEN set: the same store, remotely.
 * - Local development without those: files in .data/photos (git-ignored).
 * Never public: the only way in is the authenticated /api/photos route.
 */

export type PhotoStore = {
  put(key: string, bytes: ArrayBuffer): Promise<void>;
  get(key: string): Promise<ArrayBuffer | null>;
  delete(key: string): Promise<void>;
};

function netlifyStore(): Store | null {
  const siteID = process.env.NETLIFY_SITE_ID;
  const token = process.env.NETLIFY_BLOBS_TOKEN;
  try {
    return siteID && token
      ? getStore({ name: "photos", siteID, token, consistency: "strong" })
      : getStore({ name: "photos", consistency: "strong" });
  } catch {
    return null; // No Blobs environment (e.g. `next dev` on a laptop).
  }
}

const LOCAL_DIR = path.join(process.cwd(), ".data", "photos");

/** Keys are "<yyyy-mm-dd>/<id>.jpg" or "<id>.t.jpg" (built by the server); anything else is refused. */
function localPath(key: string): string {
  if (!/^\d{4}-\d{2}-\d{2}\/[a-z0-9]+(\.t)?\.jpg$/.test(key)) throw new Error("Invalid photo key");
  return path.join(LOCAL_DIR, ...key.split("/"));
}

let cached: PhotoStore | undefined;

export function getPhotoStore(): PhotoStore {
  if (cached) return cached;
  const blobs = netlifyStore();

  if (blobs) {
    cached = {
      put: async (key, bytes) => {
        await blobs.set(key, bytes);
      },
      get: async (key) => (await blobs.get(key, { type: "arrayBuffer" })) ?? null,
      delete: (key) => blobs.delete(key),
    };
  } else if (process.env.NODE_ENV !== "production") {
    cached = {
      put: async (key, bytes) => {
        const file = localPath(key);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, Buffer.from(bytes));
      },
      get: async (key) => {
        try {
          const buf = await readFile(localPath(key));
          return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
        } catch {
          return null;
        }
      },
      delete: (key) => rm(localPath(key), { force: true }),
    };
  } else {
    throw new Error("Photo storage unavailable: Netlify Blobs isn't configured.");
  }
  return cached;
}
