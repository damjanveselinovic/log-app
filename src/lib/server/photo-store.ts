import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

/*
 * Where photo bytes live.
 * - On Vercel: a private Vercel Blob store connected to the project. Connecting it
 *   sets BLOB_STORE_ID, and the SDK authenticates with Vercel's rotating OIDC token.
 * - On a laptop with BLOB_READ_WRITE_TOKEN set: the same store, remotely (optional).
 * - Local development without either: files in .data/photos (git-ignored).
 * Never public: the store is private (blobs have no public URL) and the only way
 * in is the authenticated /api/photos route, which streams the bytes itself.
 */

export type PhotoStore = {
  put(key: string, bytes: ArrayBuffer): Promise<void>;
  get(key: string): Promise<ArrayBuffer | null>;
  delete(key: string): Promise<void>;
};

/** Keys are "<yyyy-mm-dd>/<id>.jpg" or "<id>.t.jpg" (built by the server); anything else is refused. */
function checkKey(key: string): string {
  if (!/^\d{4}-\d{2}-\d{2}\/[a-z0-9]+(\.t)?\.jpg$/.test(key)) throw new Error("Invalid photo key");
  return key;
}

const blobConfigured = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

const vercelBlobStore: PhotoStore = {
  put: async (key, bytes) => {
    await put(checkKey(key), bytes, {
      access: "private",
      contentType: "image/jpeg",
      addRandomSuffix: false, // the key already has a random id
      allowOverwrite: false,
      cacheControlMaxAge: 60 * 60 * 24 * 365, // keys are never reused
    });
  },
  get: async (key) => {
    const result = await get(checkKey(key), { access: "private" });
    if (!result || result.statusCode !== 200) return null;
    return new Response(result.stream).arrayBuffer();
  },
  delete: (key) => del(checkKey(key)),
};

const LOCAL_DIR = path.join(process.cwd(), ".data", "photos");
const localPath = (key: string) => path.join(LOCAL_DIR, ...checkKey(key).split("/"));

const localStore: PhotoStore = {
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

export function getPhotoStore(): PhotoStore {
  if (blobConfigured()) return vercelBlobStore;
  if (process.env.NODE_ENV !== "production") return localStore;
  throw new Error("Photo storage unavailable: connect a private Vercel Blob store to the project.");
}
