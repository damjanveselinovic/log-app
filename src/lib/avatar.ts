import { Avatar, Style } from "@dicebear/core/lite";
import definition from "@dicebear/styles/lorelei.json";
import { AVATAR_BACKGROUNDS, AVATAR_COLORS, DEFAULT_AVATAR, type AvatarConfig } from "./settings";

/*
 * Avatar rendering with DiceBear, fully local (no network).
 * Style: "Lorelei" by Lisa Wischofsky, CC0 1.0 (public domain), via
 * @dicebear/styles. Code: MIT. The style itself is black line art; skin, hair
 * and accessory colors are our own palettes (AVATAR_COLORS).
 * Client-safe, but the style definition is ~120 KB: Today renders on the
 * server; only the avatar editor loads it in the browser.
 */

type Definition = { components: Record<string, { variants: Record<string, unknown> }> };
const def = definition as unknown as Definition;

let style: Style<unknown> | undefined;
const getStyle = () => (style ??= new Style(definition as never));

const variantsOf = (component: string) => Object.keys(def.components[component]?.variants ?? {});

/** Everything the editor can offer. Optional parts start with "none". */
export const AVATAR_CHOICES = {
  skin: AVATAR_COLORS.skin,
  head: variantsOf("head"),
  freckles: ["none", ...variantsOf("freckles")],
  hair: variantsOf("hair"),
  hairColor: AVATAR_COLORS.hair,
  flowers: ["none", ...variantsOf("hairAccessories")],
  eyes: variantsOf("eyes"),
  eyebrows: variantsOf("eyebrows"),
  nose: variantsOf("nose"),
  mouth: variantsOf("mouth"),
  glasses: ["none", ...variantsOf("glasses")],
  glassesColor: AVATAR_COLORS.glasses,
  beard: ["none", ...variantsOf("beard")],
  earrings: ["none", ...variantsOf("earrings")],
  earringsColor: AVATAR_COLORS.earrings,
  background: Object.keys(AVATAR_BACKGROUNDS),
} satisfies Record<keyof AvatarConfig, string[]>;

/**
 * Keeps only valid values; anything unknown falls back to the default. This is
 * also the migration from the old "Avataaars" avatar: its part names don't
 * exist in this style, so only the background carries over.
 */
export function sanitizeAvatar(input: unknown): AvatarConfig {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_AVATAR };
  for (const key of Object.keys(AVATAR_CHOICES) as (keyof AvatarConfig)[]) {
    const value = raw[key];
    if (typeof value === "string" && AVATAR_CHOICES[key].includes(value)) out[key] = value;
  }
  return out;
}

/** An optional part: drawn with this variant, or not at all. */
const optional = (name: string, value: string) =>
  value === "none" ? { [`${name}Probability`]: 0 } : { [`${name}Probability`]: 100, [`${name}Variant`]: value };

/** The avatar as an SVG string (transparent background; the circle backdrop is CSS). */
export function avatarSvg(config: AvatarConfig): string {
  const c = config;
  // Every random part is pinned, so the same config always draws the same face.
  return new Avatar(getStyle(), {
    seed: "log",
    skinColor: [c.skin],
    headVariant: c.head,
    ...optional("freckles", c.freckles),
    hairVariant: c.hair,
    hairColor: [c.hairColor],
    ...optional("hairAccessories", c.flowers),
    eyesVariant: c.eyes,
    eyebrowsVariant: c.eyebrows,
    noseVariant: c.nose,
    mouthVariant: c.mouth,
    ...optional("glasses", c.glasses),
    glassesColor: [c.glassesColor],
    ...optional("beard", c.beard),
    ...optional("earrings", c.earrings),
    earringsColor: [c.earringsColor],
    // No random SVG ids: each avatar is its own <img>, and the server and
    // browser must draw byte-identical images (hydration).
    idRandomization: false,
  } as never).toString();
}

export function avatarDataUri(config: AvatarConfig): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(avatarSvg(config))}`;
}
