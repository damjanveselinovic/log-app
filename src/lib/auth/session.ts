import { jwtVerify, SignJWT } from "jose";

/*
 * Stateless session: a signed JWT in an httpOnly cookie.
 * No next/headers imports here, so this module also works inside proxy.ts.
 * To sign out every device, change SESSION_SECRET.
 */

export const SESSION_COOKIE = "log_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year
/** Re-issue the cookie when it is older than this, so an active session never expires. */
const REFRESH_AFTER_SECONDS = 60 * 60 * 24 * 7;

const SUBJECT = "owner";

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(SUBJECT)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<{ issuedAt: number } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
      subject: SUBJECT,
    });
    return { issuedAt: payload.iat ?? 0 };
  } catch {
    return null;
  }
}

export function shouldRefresh(issuedAt: number): boolean {
  return Date.now() / 1000 - issuedAt > REFRESH_AFTER_SECONDS;
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};
