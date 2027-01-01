/*
 * App settings stored in the app_settings table: daily goals and the avatar.
 * Client-safe (types, defaults, limits).
 */

/** Daily goals for the activity rings (steps also drives the Steps metric). */
export type Goals = { steps: number; calories: number; proteinG: number };

export const DEFAULT_GOALS: Goals = { steps: 10_000, calories: 2_200, proteinG: 140 };

export const GOAL_LIMITS = {
  steps: { min: 500, max: 100_000, step: 500, unit: "steps" },
  calories: { min: 500, max: 10_000, step: 50, unit: "kcal" },
  proteinG: { min: 10, max: 500, step: 5, unit: "g" },
} as const;

/**
 * Avatar (DiceBear "Lorelei" style, rendered locally). Part values are the
 * style's variant names, or "none" for optional parts; colors are hex without
 * "#", from AVATAR_COLORS. `background` is one of AVATAR_BACKGROUNDS.
 */
export type AvatarConfig = {
  skin: string;
  head: string;
  freckles: string;
  hair: string;
  hairColor: string;
  flowers: string;
  eyes: string;
  eyebrows: string;
  nose: string;
  mouth: string;
  glasses: string;
  glassesColor: string;
  beard: string;
  earrings: string;
  earringsColor: string;
  background: string;
};

/** Color palettes for the parts the line-art style lets us tint. */
export const AVATAR_COLORS = {
  skin: ["ffffff", "fbe8da", "f3d3ba", "e2b48f", "c68d66", "9b6647", "6a432e"],
  hair: ["000000", "2f2320", "5a3c2b", "8a5a3b", "c4955e", "e0c78f", "a8432e", "8e8e93", "d9d6d0"],
  glasses: ["000000", "5a3c2b", "8e8e93", "c9a23f", "a8432e", "2f5fb3"],
  earrings: ["d4a93c", "c0c0c6", "000000", "ece6da"],
};

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: "f3d3ba",
  head: "variant01",
  freckles: "none",
  hair: "variant03",
  hairColor: "2f2320",
  flowers: "none",
  eyes: "variant01",
  eyebrows: "variant01",
  nose: "variant01",
  mouth: "happy01",
  glasses: "none",
  glassesColor: "000000",
  beard: "none",
  earrings: "none",
  earringsColor: "d4a93c",
  background: "sky",
};

/** Soft circular backdrops behind the avatar: pale tints, each a gentle two-stop gradient. */
export const AVATAR_BACKGROUNDS: Record<string, { label: string; from: string; to: string }> = {
  sky: { label: "Sky", from: "#e6f1ff", to: "#c7defc" },
  mint: { label: "Mint", from: "#e2f7ed", to: "#bde9d3" },
  peach: { label: "Peach", from: "#ffede0", to: "#fdd3b6" },
  lilac: { label: "Lilac", from: "#f0ebff", to: "#d8cdfb" },
  rose: { label: "Rose", from: "#ffe9f0", to: "#fcc9d8" },
  sun: { label: "Sun", from: "#fff7d6", to: "#fbe39d" },
  graphite: { label: "Mist", from: "#f2f2f5", to: "#d6d6dc" },
};