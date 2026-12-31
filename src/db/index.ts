import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/*
 * Neon over HTTP: one round trip per query, ideal for serverless functions.
 * There are no interactive transactions on this driver. When several writes must
 * succeed or fail together, use `db.batch([...])`: Neon runs the batch as a
 * single non-interactive transaction.
 */

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle(neon(url), { schema, casing: "snake_case" });
}

export type Db = ReturnType<typeof createDb>;

let instance: Db | undefined;

/** Lazily created so builds and static pages never need a database. */
export function getDb(): Db {
  instance ??= createDb();
  return instance;
}

export { schema };
