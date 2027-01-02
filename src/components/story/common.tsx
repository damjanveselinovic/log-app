"use client";

/*
 * Slides shared by trip recaps and Log Wrapped. Each builder returns a
 * StorySlide; the story decides which ones it has enough data for.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import { LazyPhotoMap } from "@/components/map/LazyMap";
import { Duration, DurationText } from "@/components/ui/Duration";
import { ChevronRightIcon, MapIcon } from "@/components/ui/icons";
import type { HueName } from "@/lib/metrics";
import { photoUrl, type DayPhoto } from "@/lib/photos";
import type { Ranked } from "@/lib/recap";
import { formatMinutes, oneDecimal, plural, spread, type Versus } from "./format";
import { Big, Caption, ComparePill, gradient, Headline, Kicker, PhotoBackdrop, RankList, Rise, SlideBody, StatTile } from "./slides";
import type { StorySlide } from "./Story";

const Compare = ({ versus, i }: { versus: Versus | null; i: number }) =>
  versus && (
    <Rise i={i}>
      <ComparePill direction={versus.direction}>
        <DurationText text={versus.text} />
      </ComparePill>
    </Rise>
  );

/** A headline number with a kicker, an optional caption, comparison and note. */
export function numberSlide({
  id,
  hue,
  kicker,
  value,
  unit,
  caption,
  versus,
  note,
  extra,
}: {
  id: string;
  hue: [HueName, HueName];
  kicker: string;
  value: ReactNode;
  unit?: string;
  caption?: ReactNode;
  versus?: Versus | null;
  note?: ReactNode;
  extra?: ReactNode;
}): StorySlide {
  return {
    id,
    background: gradient(...hue),
    content: (
      <SlideBody>
        <Rise i={0}>
          <Kicker>{kicker}</Kicker>
        </Rise>
        <Rise i={1}>
          <Big unit={unit}>{value}</Big>
        </Rise>
        {caption && (
          <Rise i={2}>
            <Caption>{caption}</Caption>
          </Rise>
        )}
        <Compare versus={versus ?? null} i={3} />
        {note && (
          <Rise i={4}>
            <p className="mt-2 text-subhead break-words opacity-80">{note}</p>
          </Rise>
        )}
        {extra}
      </SlideBody>
    ),
  };
}

/** A single day: over its photo when it has one. */
export function daySlide({
  id,
  kicker,
  title,
  value,
  unit,
  caption,
  photo,
  hue = ["orange", "red"],
}: {
  id: string;
  kicker: string;
  title: string;
  value: ReactNode;
  unit?: string;
  caption?: ReactNode;
  photo: DayPhoto | null;
  hue?: [HueName, HueName];
}): StorySlide {
  return {
    id,
    background: photo ? "#000" : gradient(...hue),
    content: (
      <>
        {photo && <PhotoBackdrop photo={photo} />}
        <SlideBody align={photo ? "end" : "center"}>
          <Rise i={0}>
            <Kicker>{kicker}</Kicker>
          </Rise>
          <Rise i={1}>
            <Headline>{title}</Headline>
          </Rise>
          <Rise i={2}>
            <Big unit={unit}>{value}</Big>
          </Rise>
          {caption && (
            <Rise i={3}>
              <Caption>{caption}</Caption>
            </Rise>
          )}
        </SlideBody>
      </>
    ),
  };
}

/** Up to 9 photos spread over the period (4 or fewer shown large). */
export function photosSlide({ photos, title }: { photos: DayPhoto[]; title: string }): StorySlide {
  const shown = photos.length <= 4 ? photos : spread(photos, 9);
  const big = shown.length <= 4;
  return {
    id: "photos",
    duration: 7,
    background: "#0c0c0e",
    content: (
      <SlideBody align="start">
        <Rise i={0}>
          <Kicker>{plural(photos.length, "photo")}</Kicker>
        </Rise>
        <Rise i={1}>
          <Headline>{title}</Headline>
        </Rise>
        <div className={`mt-6 grid gap-1.5 ${big && shown.length === 1 ? "grid-cols-1" : big ? "grid-cols-2" : "grid-cols-3"}`}>
          {shown.map((photo, i) => (
            <Rise
              key={photo.id}
              i={2 + i * 0.5}
              className={`overflow-hidden rounded-xl bg-white/10 ${shown.length === 1 ? "aspect-[4/5]" : "aspect-square"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(photo, big ? "full" : "thumb")} alt="" decoding="async" className="size-full object-cover" />
            </Rise>
          ))}
        </div>
        {photos.length > shown.length && (
          <Rise i={7}>
            <p className="mt-3 text-subhead opacity-75">and {plural(photos.length - shown.length, "more")}</p>
          </Rise>
        )}
      </SlideBody>
    ),
  };
}

/** The located photos on a live map (pan and pinch; taps don't move the story), with Open Map and Next. */
export function mapSlide({
  photos,
  kicker,
  detail,
  mapHref,
  onOpen,
}: {
  photos: DayPhoto[];
  kicker: string;
  detail: string;
  mapHref: string;
  onOpen: (photos: DayPhoto[], start: number) => void;
}): StorySlide {
  return {
    id: "map",
    duration: 12,
    interactive: true,
    background: "#000",
    content: ({ next }) => (
      <div className="absolute inset-0 [--map-controls-bottom:calc(env(safe-area-inset-bottom)+5.75rem)]">
        <LazyPhotoMap photos={photos} onOpen={onOpen} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-x-0 top-0 px-4 pt-[calc(max(env(safe-area-inset-top),0.75rem)+4rem)]">
          <div className="w-fit max-w-full rounded-2xl bg-black/55 px-4 py-2.5 backdrop-blur-bar">
            <Kicker>{kicker}</Kicker>
            <p className="text-subhead font-medium break-words opacity-90">{detail}</p>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <Link
            href={mapHref}
            className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-black/60 px-4 text-headline font-semibold backdrop-blur-bar active:scale-[0.97]"
          >
            <MapIcon size={18} className="shrink-0" />
            Open Map
          </Link>
          <button
            type="button"
            onClick={next}
            className="flex h-12 shrink-0 items-center gap-1 rounded-full bg-white px-5 text-headline font-semibold text-black active:scale-[0.97]"
          >
            Next
            <ChevronRightIcon size={18} />
          </button>
        </div>
      </div>
    ),
  };
}

/** People by days together: one name large, or a top 5. */
export function peopleSlide({ people, allDays, kicker = "Who you were with" }: { people: Ranked[]; allDays: number; kicker?: string }): StorySlide {
  const [first] = people;
  return {
    id: "people",
    background: gradient("magenta", "red"),
    content: (
      <SlideBody>
        <Rise i={0}>
          <Kicker>{kicker}</Kicker>
        </Rise>
        {people.length === 1 ? (
          <>
            <Rise i={1}>
              <Headline>{first.label}</Headline>
            </Rise>
            <Rise i={2}>
              <Caption>{first.value === allDays ? "Every single day" : `${plural(first.value, "day")} together`}</Caption>
            </Rise>
          </>
        ) : (
          <RankList rows={people.slice(0, 5).map((p) => ({ label: p.label, value: plural(p.value, "day") }))} />
        )}
      </SlideBody>
    ),
  };
}

/** Mood on a 1–10 scale, with energy and the best day. */
export function moodSlide({
  average,
  versus,
  energy,
  best,
}: {
  average: number;
  versus: Versus | null;
  energy: number | null;
  best: string | null;
}): StorySlide {
  return numberSlide({
    id: "mood",
    hue: ["violet", "blue"],
    kicker: "Your mood",
    value: oneDecimal.format(average),
    unit: "/ 10",
    versus,
    caption: energy !== null ? `Energy ${oneDecimal.format(energy)} / 10` : undefined,
    note: best,
  });
}

/** Screen time per day; `diff` is minutes against the comparison (negative = less). */
export function screenTimeSlide({
  average,
  diff,
  noun,
  less,
}: {
  average: number;
  diff: number | null;
  noun: string;
  /** Said when it was clearly less. */
  less?: string;
}): StorySlide {
  const versus: Versus | null =
    diff === null
      ? null
      : Math.abs(diff) < 5
        ? { direction: "same", text: `About the same as ${noun}` }
        : { direction: diff > 0 ? "up" : "down", text: `${formatMinutes(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than ${noun}` };
  return numberSlide({
    id: "screen-time",
    hue: ["blue", "aqua"],
    kicker: "Screen time",
    value: <Duration minutes={average} />,
    unit: "a day",
    versus,
    caption: diff !== null && diff <= -5 ? less : undefined,
  });
}

/** Label / value rows under a headline number: ranked (money by category), or a plain list with the value under each label (trips). */
export function listSlide({
  id,
  hue,
  kicker,
  value,
  unit,
  caption,
  rows,
  stacked = false,
}: {
  id: string;
  hue: [HueName, HueName];
  kicker: string;
  value: ReactNode;
  unit?: string;
  caption?: ReactNode;
  rows: { label: string; value: string }[];
  stacked?: boolean;
}): StorySlide {
  return numberSlide({ id, hue, kicker, value, unit, caption, extra: rows.length > 0 && <RankList rows={rows} stacked={stacked} /> });
}

/** The closing slide: stat tiles, Watch Again and Done. */
export function summarySlide({
  kicker,
  title,
  tiles,
  empty,
}: {
  kicker: string;
  title: string;
  tiles: { label: string; value: string }[];
  /** Shown instead of the tiles when there's nothing to sum up. */
  empty: string | null;
}): StorySlide {
  return {
    id: "summary",
    duration: 8,
    background: gradient("violet", "magenta"),
    content: ({ restart, close }) => (
      <SlideBody>
        <Rise i={0}>
          <Kicker>{kicker}</Kicker>
        </Rise>
        <Rise i={1}>
          <Headline>{title}</Headline>
        </Rise>
        {empty ? (
          <Rise i={2}>
            <Caption>{empty}</Caption>
          </Rise>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-2">
            {tiles.map((t, i) => (
              <Rise key={t.label} i={2 + i * 0.5}>
                <StatTile label={t.label} value={t.value} />
              </Rise>
            ))}
          </div>
        )}
        <Rise i={6} className="mt-8 flex gap-2">
          <button
            type="button"
            onClick={restart}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-white/20 px-4 text-headline font-semibold backdrop-blur active:scale-[0.97]"
          >
            Watch Again
          </button>
          <button
            type="button"
            onClick={close}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-white px-4 text-headline font-semibold text-black active:scale-[0.97]"
          >
            Done
          </button>
        </Rise>
      </SlideBody>
    ),
  };
}
