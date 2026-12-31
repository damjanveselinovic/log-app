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
 * Avatar (DiceBear "avataaars" style, rendered locally). Part values are the
 * style's variant names, or "none" for optional parts; colors are hex without "#".
 * `background` is one of AVATAR_BACKGROUNDS.
 */
export type AvatarConfig = {
  skin: string;
  top: string;
  hairColor: string;
  hatColor: string;
  eyes: string;
  eyebrows: string;
  mouth: string;
  glasses: string;
  glassesColor: string;
  facialHair: string;
  facialHairColor: string;
  clothes: string;
  clothesColor: string;
  clothesGraphic: string;
  background: string;
};

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: "edb98a",
  top: "shortFlat",
  hairColor: "4a312c",
  hatColor: "3c4f5c",
  eyes: "happy",
  eyebrows: "defaultNatural",
  mouth: "smile",
  glasses: "none",
  glassesColor: "262e33",
  facialHair: "none",
  facialHairColor: "4a312c",
  clothes: "hoodie",
  clothesColor: "5199e4",
  clothesGraphic: "bear",
  background: "sky",
};

/** Soft circular backdrops behind the avatar (Memoji-like), each a two-stop gradient. */
export const AVATAR_BACKGROUNDS: Record<string, { label: string; from: string; to: string }> = {
  sky: { label: "Sky", from: "#7fc8ff", to: "#3a8dde" },
  mint: { label: "Mint", from: "#9ff0c9", to: "#2fb985" },
  peach: { label: "Peach", from: "#ffd3a8", to: "#ff9466" },
  lilac: { label: "Lilac", from: "#d9c8ff", to: "#8f6ee8" },
  rose: { label: "Rose", from: "#ffc2d6", to: "#f0668f" },
  sun: { label: "Sun", from: "#fff0a3", to: "#f5b82e" },
  graphite: { label: "Graphite", from: "#8e8e93", to: "#48484a" },
};
