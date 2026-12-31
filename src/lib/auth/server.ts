import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession } from "./session";

/*
 * Defense in depth: proxy.ts already guards every route, but each Server Action,
 * data loader and Route Handler checks the session again itself.
 */

export async function isAuthenticated(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return (await verifySession(token)) !== null;
}

/** For Server Components and Server Actions: redirects to /login when signed out. */
export async function requireAuth(): Promise<void> {
  if (!(await isAuthenticated())) redirect("/login");
}

/** For Route Handlers: returns a 401 response when signed out, otherwise null. */
export async function unauthorizedResponse(): Promise<Response | null> {
  return (await isAuthenticated())
    ? null
    : Response.json({ error: "Unauthorized" }, { status: 401 });
}

/** Best-effort client IP. Netlify sets x-nf-client-connection-ip, which clients can't spoof. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-nf-client-connection-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "unknown"
  );
}
