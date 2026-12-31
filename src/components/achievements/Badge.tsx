import { useId, type ReactNode } from "react";
import type { BadgeCategory } from "@/lib/achievements";
import { cx } from "@/lib/cx";

/*
 * Medal artwork, drawn here as SVG (original designs): every category has its
 * own shape and metal, with a glyph and the milestone number on the face.
 * Locked badges render as a flat, quiet silhouette.
 */

type Art = {
  /** Rim and face gradients: [top, bottom]. */
  rim: [string, string];
  face: [string, string];
  shape: (fill: string, props?: { stroke?: string; strokeWidth?: number }) => ReactNode;
  glyph: ReactNode;
};

const polygon = (points: number, outer: number, inner = outer, rotate = -90) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rotate + (i * 180) / points) * Math.PI) / 180;
    return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

const HEXAGON = polygon(3, 47, 47, -90);
const OCTAGON = polygon(4, 47, 47, -67.5);
const SUNBURST = polygon(20, 48, 44.5);
const SHIELD = "M50 3 L89 15 V47 C89 72 73 89 50 97 C27 89 11 72 11 47 V15 Z";

const ART: Record<BadgeCategory, Art> = {
  gym: {
    rim: ["#ffc387", "#c8460f"],
    face: ["#ff9a52", "#d4520f"],
    shape: (fill, p) => <polygon points={HEXAGON} fill={fill} strokeLinejoin="round" {...p} />,
    glyph: <path d="M-7 0h14M-10 -4v8M-7 -6v12M10 -4v8M7 -6v12" />,
  },
  steps: {
    rim: ["#a9dcff", "#1b62c4"],
    face: ["#5fb2ff", "#1d6fd6"],
    shape: (fill, p) => <polygon points={SUNBURST} fill={fill} strokeLinejoin="round" {...p} />,
    // Two footprints (sole + heel), filled.
    glyph: (
      <g fill="currentColor" stroke="none">
        <ellipse cx="-4.6" cy="-4" rx="3" ry="4.6" transform="rotate(-10 -4.6 -4)" />
        <ellipse cx="-5.4" cy="4.4" rx="2.2" ry="2.4" />
        <ellipse cx="4.6" cy="-6.5" rx="3" ry="4.6" transform="rotate(10 4.6 -6.5)" />
        <ellipse cx="5.4" cy="1.9" rx="2.2" ry="2.4" />
      </g>
    ),
  },
  logging: {
    rim: ["#dacfff", "#5a3bd1"],
    face: ["#a28cff", "#6143e0"],
    shape: (fill, p) => <path d={SHIELD} fill={fill} strokeLinejoin="round" {...p} />,
    glyph: <path d="M-7 0.5l4.5 4.5L7.5 -5.5" />,
  },
  money: {
    rim: ["#a6f5b8", "#0a7d27"],
    face: ["#4fd277", "#0e9637"],
    shape: (fill, p) => <polygon points={OCTAGON} fill={fill} strokeLinejoin="round" {...p} />,
    glyph: (
      <>
        <circle r="7.5" />
        <path d="M-5.3 5.3L5.3 -5.3" />
      </>
    ),
  },
  memories: {
    rim: ["#ffeaa0", "#c07f00"],
    face: ["#ffd54d", "#dd9a06"],
    shape: (fill, p) => (
      <rect x="18" y="18" width="64" height="64" rx="15" transform="rotate(45 50 50)" fill={fill} {...p} />
    ),
    glyph: <path d="M-6 6l2.5-.6 9-9a1.8 1.8 0 0 0-2.5-2.5l-9 9z M-7 8h14" />,
  },
  photos: {
    rim: ["#ffc6dc", "#c2255f"],
    face: ["#ff86b3", "#d6336f"],
    shape: (fill, p) => (
      <g fill={fill} {...p}>
        <circle cx="50" cy="50" r="39" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * 30 * Math.PI) / 180;
          // Rounded: server and browser must print identical numbers (hydration).
          return <circle key={i} cx={(50 + 37 * Math.cos(a)).toFixed(2)} cy={(50 + 37 * Math.sin(a)).toFixed(2)} r="10.5" />;
        })}
      </g>
    ),
    glyph: (
      <>
        <rect x="-8" y="-5" width="16" height="11" rx="2.5" />
        <circle cy="0.5" r="3" />
        <path d="M-3 -5l1.5 -2.5h3L3 -5" />
      </>
    ),
  },
};

export function Badge({
  category,
  milestone,
  earned,
  size = 88,
  className,
}: {
  category: BadgeCategory;
  milestone: number;
  earned: boolean;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const art = ART[category];
  const id = (name: string) => `${uid}-${name}`;
  const label = String(milestone);
  const fontSize = label.length >= 3 ? 22 : 28;
  const inset = "translate(50 50) scale(0.8) translate(-50 -50)";

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className={cx("overflow-visible", className)}>
      <defs>
        <linearGradient id={id("rim")} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor={earned ? art.rim[0] : "var(--badge-locked-1)"} />
          <stop offset="1" stopColor={earned ? art.rim[1] : "var(--badge-locked-2)"} />
        </linearGradient>
        <linearGradient id={id("face")} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={earned ? art.face[0] : "var(--badge-locked-2)"} />
          <stop offset="1" stopColor={earned ? art.face[1] : "var(--badge-locked-1)"} />
        </linearGradient>
        <linearGradient id={id("shine")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id("clip")}>{art.shape("#000")}</clipPath>
      </defs>

      {/* Rim, a drop shadow under the face, the face, then a soft top shine. */}
      {earned && <g opacity="0.35" transform="translate(0 2.5)">{art.shape("#000")}</g>}
      {art.shape(`url(#${id("rim")})`)}
      <g transform={inset}>
        {art.shape(`url(#${id("face")})`, {
          stroke: earned ? "rgb(255 255 255 / 0.35)" : "none",
          strokeWidth: 1.5,
        })}
      </g>
      {earned && (
        <g clipPath={`url(#${id("clip")})`}>
          <ellipse cx="50" cy="16" rx="58" ry="34" fill={`url(#${id("shine")})`} />
        </g>
      )}

      <g
        transform="translate(50 33)"
        fill="none"
        color={earned ? "#fff" : "var(--badge-locked-ink)"}
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {art.glyph}
      </g>
      <text
        x="50"
        y="67"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={fontSize}
        fontWeight="800"
        letterSpacing="-0.5"
        fill={earned ? "#fff" : "var(--badge-locked-ink)"}
        style={{ fontFamily: "inherit", fontVariantNumeric: "tabular-nums" }}
        className={earned ? "[paint-order:stroke] [stroke:rgb(0_0_0/0.12)] [stroke-width:2px]" : undefined}
      >
        {label}
      </text>
    </svg>
  );
}
