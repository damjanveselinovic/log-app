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

/**
 * Client IP for rate limits. On Vercel, x-vercel-forwarded-for is set by the
 * platform (a client can't supply its own), and Vercel also overwrites
 * x-real-ip and x-forwarded-for. The fallbacks only matter in local development.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const first = (name: string) => h.get(name)?.split(",")[0]?.trim() || null;
  return first("x-vercel-forwarded-for") ?? first("x-real-ip") ?? first("x-forwarded-for") ?? "unknown";
}
