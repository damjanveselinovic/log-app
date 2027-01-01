"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { CheckIcon } from "@/components/ui/icons";
import { saveAvatar } from "@/lib/actions/app-settings";
import { AVATAR_CHOICES, avatarDataUri } from "@/lib/avatar";
import { cx } from "@/lib/cx";
import { AVATAR_BACKGROUNDS, type AvatarConfig } from "@/lib/settings";

type Part = keyof AvatarConfig;
type Picker = { part: Part; title: string; kind: "style" | "color" | "background"; footer?: string };
type Category = { id: string; label: string; pick: (c: AvatarConfig) => Picker[] };

const CATEGORIES: Category[] = [
  {
    id: "face",
    label: "Face",
    pick: () => [
      { part: "skin", title: "Skin tone", kind: "color" },
      { part: "head", title: "Face shape", kind: "style" },
      { part: "freckles", title: "Freckles", kind: "style" },
    ],
  },
  {
    id: "hair",
    label: "Hair",
    pick: () => [
      { part: "hair", title: "Style", kind: "style" },
      { part: "hairColor", title: "Color", kind: "color" },
      { part: "flowers", title: "Flowers", kind: "style" },
    ],
  },
  { id: "eyes", label: "Eyes", pick: () => [{ part: "eyes", title: "Eyes", kind: "style" }] },
  { id: "eyebrows", label: "Brows", pick: () => [{ part: "eyebrows", title: "Eyebrows", kind: "style" }] },
  { id: "nose", label: "Nose", pick: () => [{ part: "nose", title: "Nose", kind: "style" }] },
  { id: "mouth", label: "Mouth", pick: () => [{ part: "mouth", title: "Mouth", kind: "style" }] },
  {
    id: "glasses",
    label: "Glasses",
    pick: (c) => [
      { part: "glasses", title: "Glasses", kind: "style" },
      ...(c.glasses === "none" ? [] : [{ part: "glassesColor", title: "Frame color", kind: "color" } as Picker]),
    ],
  },
  {
    id: "beard",
    label: "Beard",
    pick: () => [{ part: "beard", title: "Beard", kind: "style", footer: "A beard takes your hair color." }],
  },
  {
    id: "earrings",
    label: "Earrings",
    pick: (c) => [
      { part: "earrings", title: "Earrings", kind: "style" },
      ...(c.earrings === "none" ? [] : [{ part: "earringsColor", title: "Color", kind: "color" } as Picker]),
    ],
  },
  { id: "background", label: "Background", pick: () => [{ part: "background", title: "Background", kind: "background" }] },
];

/**
 * Thumbnails of small features zoom onto them: scale, then the point (in % of
 * the image) that ends up in the middle of the circle.
 */
const FOCUS: Partial<Record<Part, { scale: number; x: number; y: number }>> = {
  eyes: { scale: 1.75, x: 56, y: 50 },
  eyebrows: { scale: 1.75, x: 56, y: 46 },
  glasses: { scale: 1.65, x: 56, y: 50 },
  nose: { scale: 1.9, x: 56, y: 56 },
  mouth: { scale: 1.75, x: 55, y: 60 },
  freckles: { scale: 1.75, x: 56, y: 54 },
  beard: { scale: 1.3, x: 54, y: 62 },
  earrings: { scale: 1.5, x: 46, y: 60 },
  flowers: { scale: 1.45, x: 44, y: 44 },
};

const gradient = (key: string) => {
  const bg = AVATAR_BACKGROUNDS[key];
  return bg ? `linear-gradient(160deg, ${bg.from}, ${bg.to})` : undefined;
};

const pickOne = <T,>(options: readonly T[]) => options[Math.floor(Math.random() * options.length)];

export function AvatarEditor({ initial }: { initial: AvatarConfig }) {
  const router = useRouter();
  const [config, setConfig] = useState(initial);
  const [categoryId, setCategoryId] = useState("hair");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentinel, stuck] = useStuck();

  const category = CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[0];
  const preview = useMemo(() => avatarDataUri(config), [config]);
  const changed = JSON.stringify(config) !== JSON.stringify(initial);
  const set = (part: Part, value: string) => setConfig((c) => ({ ...c, [part]: value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await saveAvatar(config);
      if (!result.ok) return setError(result.error);
      router.push("/");
      router.refresh();
    } catch {
      setError("Couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const shuffle = () => {
    setConfig((c) => {
      const next = { ...c };
      for (const part of Object.keys(AVATAR_CHOICES) as Part[]) next[part] = pickOne(AVATAR_CHOICES[part]);
      // Keep it friendly: a smile, and extras only now and then.
      next.mouth = pickOne(AVATAR_CHOICES.mouth.filter((m) => m.startsWith("happy")));
      const maybe = (part: Part, chance: number) => {
        if (Math.random() >= chance) next[part] = "none";
        else if (next[part] === "none") next[part] = AVATAR_CHOICES[part][1];
      };
      maybe("glasses", 0.25);
      maybe("beard", 0.15);
      maybe("earrings", 0.2);
      maybe("freckles", 0.25);
      maybe("flowers", 0.1);
      next.background = c.background;
      return next;
    });
  };

  return (
    <div>
      {/* Stays in view while you scroll the choices, so every tap shows on the face.
          Clear at rest; a blurred bar once the choices scroll underneath (like iOS). */}
      <div ref={sentinel} aria-hidden className="h-px" />
      <div
        className={cx(
          "sticky top-[env(safe-area-inset-top)] z-20 -mx-(--page-gutter) mb-4 border-b px-(--page-gutter) pt-2 transition-colors duration-200",
          stuck ? "border-separator bg-bar backdrop-blur-bar backdrop-saturate-150" : "border-transparent",
        )}
      >
        <div className="flex items-center gap-4">
          <div
            className="size-28 shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)]"
            style={{ backgroundImage: gradient(config.background) }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Your avatar" width={112} height={112} className="size-full" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Button onClick={() => void save()} disabled={busy || !changed}>
              {busy ? "Saving…" : "Save avatar"}
            </Button>
            <Button variant="secondary" onClick={shuffle} disabled={busy}>
              Shuffle
            </Button>
          </div>
        </div>
        {error && (
          <p role="alert" className="pt-2 text-footnote text-danger">
            {error}
          </p>
        )}

        {/* Categories scroll sideways on narrow screens; every label stays whole. */}
        <div
          role="tablist"
          aria-label="Avatar part"
          className="-mx-(--page-gutter) flex snap-x scroll-px-(--page-gutter) gap-2 overflow-x-auto px-(--page-gutter) py-3 [scrollbar-width:none]"
        >
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === category.id}
              onClick={() => setCategoryId(c.id)}
              className={cx(
                "min-h-9 shrink-0 snap-start rounded-full px-4 py-1.5 text-subhead font-medium whitespace-nowrap transition-colors",
                c.id === category.id ? "bg-label text-bg" : "bg-fill text-label active:bg-fill-strong",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" aria-label={category.label} key={category.id} className="motion-safe:animate-fade">
        {category.pick(config).map(({ part, title, kind, footer }) => (
          <Section key={part} title={title} footer={footer}>
            <Card className="p-3">
              {kind === "style" ? (
                <StylePicker part={part} title={title} config={config} onPick={(v) => set(part, v)} />
              ) : (
                <SwatchPicker part={part} title={title} value={config[part]} background={kind === "background"} onPick={(v) => set(part, v)} />
              )}
            </Card>
          </Section>
        ))}
      </div>
    </div>
  );
}

/** True once the sticky panel right after the sentinel is pinned to the top. */
function useStuck() {
  const sentinel = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(false);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    // The panel pins below the safe area, so the sentinel leaves the viewport that much later.
    const top = parseFloat(getComputedStyle(el.nextElementSibling ?? el).top) || 0;
    const observer = new IntersectionObserver(([entry]) => setValue(!entry.isIntersecting), {
      rootMargin: `${-Math.ceil(top)}px 0px 0px 0px`,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [sentinel, value] as const;
}

/** Every option for one part, each drawn on your current avatar. */
function StylePicker({
  part,
  title,
  config,
  onPick,
}: {
  part: Part;
  title: string;
  config: AvatarConfig;
  onPick: (value: string) => void;
}) {
  // Thumbnails only change when something other than this part changes.
  const others = JSON.stringify({ ...config, [part]: null });
  const thumbs = useMemo(() => {
    const base = JSON.parse(others) as AvatarConfig;
    return AVATAR_CHOICES[part].map((value) => ({ value, src: avatarDataUri({ ...base, [part]: value }) }));
  }, [part, others]);
  const focus = FOCUS[part];
  const count = thumbs.filter((t) => t.value !== "none").length;

  return (
    <div role="radiogroup" aria-label={title} className="grid grid-cols-4 gap-2.5 min-[440px]:grid-cols-5">
      {thumbs.map(({ value, src }) => {
        const selected = config[part] === value;
        const number = thumbs.filter((t) => t.value !== "none").findIndex((t) => t.value === value) + 1;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={value === "none" ? "None" : `${title} ${number} of ${count}`}
            onClick={() => onPick(value)}
            className={cx(
              "relative block aspect-square overflow-hidden rounded-full transition-transform active:scale-95",
              selected ? "ring-[2.5px] ring-accent ring-offset-2 ring-offset-surface" : "shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)]",
            )}
            style={{ backgroundImage: gradient(config.background) }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full"
              style={focus && { transform: `scale(${focus.scale}) translate(${50 - focus.x}%, ${50 - focus.y}%)` }}
            />
            {value === "none" && (
              <span className="absolute inset-x-0 bottom-[14%] mx-auto w-fit rounded-full bg-black/55 px-2 py-0.5 text-[0.6875rem] leading-4 font-semibold text-white">
                None
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function SwatchPicker({
  part,
  title,
  value,
  background,
  onPick,
}: {
  part: Part;
  title: string;
  value: string;
  background: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={title} className="flex flex-wrap gap-1">
      {AVATAR_CHOICES[part].map((option, i) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={background ? AVATAR_BACKGROUNDS[option]?.label : `${title} ${i + 1}`}
            onClick={() => onPick(option)}
            className="flex size-11 items-center justify-center rounded-full active:scale-90"
          >
            <span
              className={cx(
                "flex size-8 items-center justify-center rounded-full shadow-[inset_0_0_0_1px_rgb(128_128_128/0.35)] transition",
                selected && "ring-2 ring-label ring-offset-2 ring-offset-surface",
              )}
              style={background ? { backgroundImage: gradient(option) } : { background: `#${option}` }}
            >
              {selected && (
                <CheckIcon
                  size={14}
                  strokeWidth={3}
                  className={
                    background || /^[def]/.test(option)
                      ? "text-black/70"
                      : "text-white drop-shadow-[0_0_1.5px_rgb(0_0_0/0.6)]"
                  }
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
