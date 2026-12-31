"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { consumeRateLimit, formatRetryAfter, LIMITS, resetRateLimit } from "@/lib/rate-limit";
import { checkPassword } from "./secrets";
import { clientIp } from "./server";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "./session";

export type LoginState = { error: string | null };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = formData.get("password");
  if (typeof password !== "string" || password.length === 0) {
    return { error: "Enter your password." };
  }

  const ipKey = `login:ip:${await clientIp()}`;

  try {
    // Count every attempt up front; checking before incrementing would let parallel requests slip through.
    const [perIp, global] = await Promise.all([
      consumeRateLimit(ipKey, LIMITS.loginPerIp),
      consumeRateLimit("login:global", LIMITS.loginGlobal),
    ]);
    const blocked = [perIp, global].filter((r) => !r.ok);
    if (blocked.length) {
      const wait = Math.max(...blocked.map((r) => r.retryAfterSeconds));
      return { error: `Too many attempts. Try again in ${formatRetryAfter(wait)}.` };
    }

    if (!checkPassword(password)) {
      return { error: "Incorrect password." };
    }

    await resetRateLimit(ipKey);
    (await cookies()).set(SESSION_COOKIE, await signSession(), sessionCookieOptions);
  } catch (err) {
    console.error("[login]", err);
    return { error: "Can't sign in right now. Check the server configuration and database." };
  }

  redirect("/");
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
