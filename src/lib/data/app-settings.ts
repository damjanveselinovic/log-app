import "server-only";
import { inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { appSettings } from "@/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { sanitizeAvatar } from "@/lib/avatar";
import { DEFAULT_GOALS, GOAL_LIMITS, type AvatarConfig, type Goals } from "@/lib/settings";

const goal = (k: keyof Goals) => z.number().int().min(GOAL_LIMITS[k].min).max(GOAL_LIMITS[k].max);
export const goalsSchema = z.object({ steps: goal("steps"), calories: goal("calories"), proteinG: goal("proteinG") });

/** Goals and avatar, with defaults for anything missing or invalid. */
export async function getAppSettings(): Promise<{ goals: Goals; avatar: AvatarConfig }> {
  await requireAuth();
  const rows = await getDb()
    .select()
    .from(appSettings)
    .where(inArray(appSettings.key, ["goals", "avatar"]));
  const value = (key: string) => rows.find((r) => r.key === key)?.value;

  const goals = goalsSchema.partial().safeParse(value("goals"));
  return {
    goals: { ...DEFAULT_GOALS, ...(goals.success ? goals.data : {}) },
    avatar: sanitizeAvatar(value("avatar")),
  };
}
