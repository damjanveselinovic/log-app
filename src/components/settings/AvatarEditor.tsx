"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { CheckIcon } from "@/components/ui/icons";
import { saveAvatar } from "@/lib/actions/app-settings";
import { AVATAR_CHOICES, avatarDataUri, partLabel } from "@/lib/avatar";
import { cx } from "@/lib/cx";
import { AVATAR_BACKGROUNDS, type AvatarConfig } from "@/lib/settings";

type Part = keyof AvatarConfig;

/** Tops drawn in the hat color instead of the hair color. */
const HEADWEAR = new Set(["hat", "hijab", "turban", "winterHat02", "winterHat03", "winterHat04", "winterHat1"]);

type Category = {
  id: string;
  label: string;
  /** Style pickers (thumbnails) and color pickers (swatches) shown for this category. */
  pick: (c: AvatarConfig) => { part: Part; title: string; kind: "style" | "color" | "background" }[];
  /** Zoom thumbnails onto the face for small features. */
  zoom?: boolean;
};

const CATEGORIES: Category[] = [
  { id: "skin", label: "Skin", pick: () => [{ part: "skin", title: "Skin tone", kind: "color" }] },
  {
    id: "hair",
    label: "Hair",
    pick: (c) => [
      { part: "top", title: "Style", kind: "style" },
      ...(c.top === "none"
        ? []
        : HEADWEAR.has(c.top)
          ? [{ part: "hatColor" as Part, title: "Color", kind: "color" as const }]
          : [{ part: "hairColor" as Part, title: "Color", kind: "color" as const }]),
    ],
  },
  { id: "eyes", label: "Eyes", zoom: true, pick: () => [{ part: "eyes", title: "Eyes", kind: "style" }] },
  { id: "eyebrows", label: "Eyebrows", zoom: true, pick: () => [{ part: "eyebrows", title: "Eyebrows", kind: "style" }] },
  { id: "mouth", label: "Mouth", zoom: true, pick: () => [{ part: "mouth", title: "Mouth", kind: "style" }] },
  {
    id: "glasses",
    label: "Glasses",
    zoom: true,
    pick: (c) => [
      { part: "glasses", title: "Glasses", kind: "style" },
      ...(c.glasses === "none" ? [] : [{ part: "glassesColor" as Part, title: "Frame color", kind: "color" as const }]),
    ],
  },
  {
    id: "facialHair",
    label: "Facial hair",
    zoom: true,
    pick: (c) => [
      { part: "facialHair", title: "Facial hair", kind: "style" },
      ...(c.facialHair === "none" ? [] : [{ part: "facialHairColor" as Part, title: "Color", kind: "color" as const }]),
    ],
  },
  {
    id: "clothes",
    label: "Clothes",
    pick: (c) => [
      { part: "clothes", title: "Clothes", kind: "style" },
      { part: "clothesColor", title: "Color", kind: "color" },
      ...(c.clothes === "graphicShirt" ? [{ part: "clothesGraphic" as Part, title: "Print", kind: "style" as const }] : []),
    ],
  },
  { id: "background", label: "Background", pick: () => [{ part: "background", title: "Background", kind: "background" }] },
];

const gradient = (key: string) => {
  const bg = AVATAR_BACKGROUNDS[key];
  return bg ? `linear-gradient(160deg, ${bg.from}, ${bg.to})` : undefined;
};

export function AvatarEditor({ initial }: { initial: AvatarConfig }) {
  const router = useRouter();
  const [config, setConfig] = useState(initial);
  const [categoryId, setCategoryId] = useState("hair");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    const any = (part: Part) => {
      const options = AVATAR_CHOICES[part];
      return options[Math.floor(Math.random() * options.length)];
    };
    setConfig((c) => {
      const next = { ...c };
      for (const part of Object.keys(AVATAR_CHOICES) as Part[]) next[part] = any(part);
      // Keep it friendly: mostly no glasses or beard, and a pleasant face.
      if (Math.random() < 0.6) next.glasses = "none";
      if (Math.random() < 0.7) next.facialHair = "none";
      next.eyes = ["default", "happy", "wink", "side", "squint"][Math.floor(Math.random() * 5)];
      next.mouth = ["default", "smile", "twinkle", "serious"][Math.floor(Math.random() * 4)];
      return next;
    });
  };

  return (
    <div>
      <div className="mb-6 flex flex-col items-center gap-4">
        <div
          key={preview}
          className="size-40 overflow-hidden rounded-full shadow-[0_8px_30px_-10px_rgb(0_0_0/0.5)] motion-safe:animate-pop"
          style={{ backgroundImage: gradient(config.background) }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Your avatar" width={160} height={160} className="size-full" />
        </div>
        <div className="flex w-full flex-wrap justify-center gap-3">
          <Button variant="secondary" onClick={shuffle} disabled={busy}>
            Shuffle
          </Button>
          <Button onClick={() => void save()} disabled={busy || !changed}>
            {busy ? "Saving…" : "Save avatar"}
          </Button>
        </div>
        {error && (
          <p role="alert" className="px-4 text-center text-footnote text-danger">
            {error}
          </p>
        )}
      </div>

      {/* Categories scroll sideways on narrow screens; every label stays whole. */}
      <div
        role="tablist"
        aria-label="Avatar part"
        className="-mx-(--page-gutter) mb-4 flex snap-x scroll-px-(--page-gutter) gap-2 overflow-x-auto px-(--page-gutter) pb-1 [scrollbar-width:none]"
      >
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === category.id}
            onClick={() => setCategoryId(c.id)}
            className={cx(
              "min-h-9 shrink-0 snap-start rounded-full px-4 py-1.5 text-subhead font-medium whitespace-nowrap transition",
              c.id === category.id ? "bg-label text-bg" : "bg-fill text-label active:bg-fill-strong",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={category.label} key={category.id} className="motion-safe:animate-fade">
        {category.pick(config).map(({ part, title, kind }) => (
          <Section key={part} title={title}>
            <Card className="p-3">
              {kind === "style" ? (
                <StylePicker part={part} config={config} zoom={category.zoom} onPick={(v) => set(part, v)} />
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

/** Every option for one part, each drawn on your current avatar. */
function StylePicker({
  part,
  config,
  zoom,
  onPick,
}: {
  part: Part;
  config: AvatarConfig;
  zoom?: boolean;
  onPick: (value: string) => void;
}) {
  // Thumbnails only change when something other than this part changes.
  const others = JSON.stringify({ ...config, [part]: null });
  const thumbs = useMemo(() => {
    const base = JSON.parse(others) as AvatarConfig;
    return AVATAR_CHOICES[part].map((value) => ({ value, src: avatarDataUri({ ...base, [part]: value }) }));
  }, [part, others]);

  return (
    <div role="radiogroup" aria-label={partLabel(part)} className="grid grid-cols-3 gap-2 min-[400px]:grid-cols-4">
      {thumbs.map(({ value, src }) => {
        const selected = config[part] === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onPick(value)}
            className={cx(
              "flex flex-col items-center gap-1 rounded-[0.875rem] p-1.5 transition active:scale-95",
              selected ? "bg-accent/15 ring-2 ring-accent" : "active:bg-fill",
            )}
          >
            <span
              className="block aspect-square w-full overflow-hidden rounded-full"
              style={{ backgroundImage: gradient(config.background) }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                loading="lazy"
                className={cx("size-full", zoom && "origin-[50%_42%] scale-[1.9]")}
              />
            </span>
            <span className="text-caption break-words text-label-2">{partLabel(value)}</span>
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
      {AVATAR_CHOICES[part].map((option) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={background ? AVATAR_BACKGROUNDS[option]?.label : `#${option}`}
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
              {selected && <CheckIcon size={14} strokeWidth={3} className="text-white drop-shadow-[0_0_1.5px_rgb(0_0_0/0.7)]" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
