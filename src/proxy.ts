import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { wakeDatabase } from "@/lib/server/db-wake";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  shouldRefresh,
  signSession,
  verifySession,
} from "@/lib/auth/session";

/*
 * Guards every page, API route and photo. Exceptions:
 * - /login, which signs you in
 * - /api/sync, which checks its own bearer token in the route
 * - PWA files the OS fetches without cookies (manifest, icons)
 * Server Actions and Route Handlers check the session again themselves.
 */

const PUBLIC_PATHS = new Set(["/login", "/api/sync", "/manifest.webmanifest", "/robots.txt"]);

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const { pathname } = request.nextUrl;
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Signed in: start waking the database now, in parallel with the page starting up.
  const wake = wakeDatabase();
  if (wake) event.waitUntil(wake);

  const response = NextResponse.next();
  if (shouldRefresh(session.issuedAt)) {
    response.cookies.set(SESSION_COOKIE, await signSession(), sessionCookieOptions);
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except build assets and public icons.
    "/((?!_next/static|_next/image|favicon.ico|icons/|apple-touch-icon).*)",
  ],
};
