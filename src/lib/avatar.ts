import { Avatar, Style } from "@dicebear/core/lite";
import definition from "@dicebear/styles/avataaars.json";
import { AVATAR_BACKGROUNDS, DEFAULT_AVATAR, type AvatarConfig } from "./settings";

/*
 * Avatar rendering with DiceBear, fully local (no network).
 * Style: "Avataaars" by Pablo Stanley, free for personal and commercial use
 * (https://avataaars.com/), via @dicebear/styles. Code: MIT.
 * Client-safe, but the style definition is ~180 KB: Today renders on the
 * server; only the avatar editor loads it in the browser.
 */

type Definition = {
  components: Record<string, { variants: Record<string, unknown> }>;
  colors: Record<string, { values: string[] }>;
};
const def = definition as unknown as Definition;

let style: Style<unknown> | undefined;
const getStyle = () => (style ??= new Style(definition as never));

const variantsOf = (component: string) => Object.keys(def.components[component]?.variants ?? {});
const colorsOf = (name: string) => (def.colors[name]?.values ?? []).map((c) => c.replace("#", "").toLowerCase());

/** Everything the editor can offer, straight from the style definition. */
export const AVATAR_CHOICES = {
  skin: colorsOf("skin"),
  top: ["none", ...variantsOf("top")],
  hairColor: colorsOf("hair"),
  hatColor: colorsOf("hat"),
  eyes: variantsOf("eyes"),
  eyebrows: variantsOf("eyebrows"),
  mouth: variantsOf("mouth"),
  glasses: ["none", ...variantsOf("accessories")],
  glassesColor: colorsOf("accessories"),
  facialHair: ["none", ...variantsOf("facialHair")],
  facialHairColor: colorsOf("facialHair"),
  clothes: variantsOf("clothes"),
  clothesColor: colorsOf("clothes"),
  clothesGraphic: variantsOf("clothesGraphic"),
  background: Object.keys(AVATAR_BACKGROUNDS),
} satisfies Record<keyof AvatarConfig, string[]>;

/** Keeps only valid values; anything unknown falls back to the default. */
export function sanitizeAvatar(input: unknown): AvatarConfig {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_AVATAR };
  for (const key of Object.keys(AVATAR_CHOICES) as (keyof AvatarConfig)[]) {
    const value = raw[key];
    if (typeof value === "string" && AVATAR_CHOICES[key].includes(value)) out[key] = value;
  }
  return out;
}

/** The avatar as an SVG string (transparent background; the circle backdrop is CSS). */
export function avatarSvg(config: AvatarConfig): string {
  const c = config;
  // Every random part is pinned, so the same config always draws the same face.
  return new Avatar(getStyle(), {
    seed: "log",
    topProbability: c.top === "none" ? 0 : 100,
    ...(c.top !== "none" && { topVariant: c.top }),
    hairColor: [c.hairColor],
    hatColor: [c.hatColor],
    skinColor: [c.skin],
    eyesVariant: c.eyes,
    eyebrowsVariant: c.eyebrows,
    mouthVariant: c.mouth,
    noseVariant: "default",
    accessoriesProbability: c.glasses === "none" ? 0 : 100,
    ...(c.glasses !== "none" && { accessoriesVariant: c.glasses }),
    accessoriesColor: [c.glassesColor],
    facialHairProbability: c.facialHair === "none" ? 0 : 100,
    ...(c.facialHair !== "none" && { facialHairVariant: c.facialHair }),
    facialHairColor: [c.facialHairColor],
    clothesVariant: c.clothes,
    clothesColor: [c.clothesColor],
    clothesGraphicVariant: c.clothesGraphic,
    // No random SVG ids: each avatar is its own <img>, and the server and
    // browser must draw byte-identical images (hydration).
    idRandomization: false,
  } as never).toString();
}

export function avatarDataUri(config: AvatarConfig): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(avatarSvg(config))}`;
}

/** Readable labels for variant names: "shortFlat" → "Short flat". */
export function partLabel(value: string): string {
  if (value === "none") return "None";
  const words = value.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/0*(\d+)/g, " $1").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1).replace(/\s+/g, " ");
}
