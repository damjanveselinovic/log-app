"use server";

import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { appSettings } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { AVATAR_CHOICES } from "@/lib/avatar";
import { goalsSchema } from "@/lib/data/app-settings";
import type { ActionResult } from "@/lib/day";
import type { AvatarConfig, Goals } from "@/lib/settings";

async function save(key: string, value: object) {
  await getDb()
    .insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: sql`now()` } });
}

export async function saveGoals(input: Goals): Promise<ActionResult> {
  await requireAuth();
  const parsed = goalsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Goals must be whole numbers within the allowed range." };
  try {
    await save("goals", parsed.data);
    return { ok: true };
  } catch (err) {
    console.error("[saveGoals]", err);
    return { ok: false, error: "Couldn't save your goals. Check your connection." };
  }
}

export async function saveAvatar(input: AvatarConfig): Promise<ActionResult> {
  await requireAuth();
  const raw = (input ?? {}) as Record<string, unknown>;
  const keys = Object.keys(AVATAR_CHOICES) as (keyof AvatarConfig)[];
  // Every part must be one of the style's own options; extra keys are refused.
  const valid =
    Object.keys(raw).every((k) => (keys as string[]).includes(k)) &&
    keys.every((k) => typeof raw[k] === "string" && AVATAR_CHOICES[k].includes(raw[k] as string));
  if (!valid) return { ok: false, error: "That avatar has an unknown option." };
  try {
    await save("avatar", raw);
    return { ok: true };
  } catch (err) {
    console.error("[saveAvatar]", err);
    return { ok: false, error: "Couldn't save your avatar. Check your connection." };
  }
}
