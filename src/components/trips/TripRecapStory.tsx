"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { LazyPhotoMap } from "@/components/map/LazyMap";
import { LazyPhotoViewer as PhotoViewer } from "@/components/photos/LazyPhotoViewer";
import Story, { type StorySlide } from "@/components/story/Story";
import {
  Big,
  Caption,
  ComparePill,
  gradient,
  Headline,
  Kicker,
  PhotoBackdrop,
  RankList,
  Rise,
  SlideBody,
  StatTile,
} from "@/components/story/slides";
import { Duration, DurationText } from "@/components/ui/Duration";
import { ChevronRightIcon, MapIcon, PlaneIcon } from "@/components/ui/icons";
import { formatDayMonth, formatLongDate } from "@/lib/dates";
import { formatRsd } from "@/lib/day";
import { hasLocation, photoUrl, type DayPhoto } from "@/lib/photos";
import { comparePercent, type TripRecap } from "@/lib/recap";
import { formatEur, formatTripDates, formatTripLength, tripDayNumber, tripLength } from "@/lib/trips";
import { markRecapSeen } from "./TripRecapCard";

/*
 * A trip's recap as a story. Slides without enough data are left out; the
 * cover and the closing summary are always there.
 */

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const oneDecimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plural = (n: number, one: string, many = `${one}s`) => `${whole.format(n)} ${n === 1 ? one : many}`;

/** "34% more than your usual day" / "12% less…" / "About the same as your usual day". */
function versusUsual(value: number, usual: number | null, noun = "your usual day") {
  const pct = comparePercent(value, usual);
  if (pct === null) return null;
  if (Math.abs(pct) < 5) return { direction: "same" as const, text: `About the same as ${noun}` };
  return { direction: pct > 0 ? ("up" as const) : ("down" as const), text: `${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} than ${noun}` };
}

export default function TripRecapStory({
  recap,
  today,
  closeHref,
}: {
  recap: TripRecap;
  today: string;
  /** Where closing goes (the trip, or Today when opened from there). */
  closeHref: string;
}) {
  const router = useRouter();
  const [viewer, setViewer] = useState<{ photos: DayPhoto[]; start: number } | null>(null);
  const { trip, steps, mood, screenTime, money, people, photos, cover } = recap;
  const located = photos.filter(hasLocation);
  const soFar = recap.status === "current";

  const close = useCallback(() => {
    markRecapSeen(trip.id);
    router.replace(closeHref);
  }, [router, closeHref, trip.id]);

  const slides: StorySlide[] = [];

  // ── Cover ──
  const highlights = [
    photos.length > 0 && plural(photos.length, "photo"),
    people.length > 0 && plural(people.length, "person", "people"),
    steps && `${compact.format(steps.total)} steps`,
  ].filter(Boolean);
  slides.push({
    id: "cover",
    duration: 5,
    background: cover ? "#000" : gradient("blue", "violet"),
    content: (
      <>
        {cover && <PhotoBackdrop photo={cover} />}
        <SlideBody align="end">
          {!cover && (
            <Rise i={0} className="mb-auto pt-8">
              <PlaneIcon size={64} strokeWidth={1.4} className="opacity-90" />
            </Rise>
          )}
          <Rise i={0}>
            <Kicker>{soFar ? "Your trip so far" : "Trip recap"}</Kicker>
          </Rise>
          <Rise i={1}>
            <h1 className="mt-1 text-[clamp(2.75rem,14vw,4.5rem)] leading-[1.02] font-bold tracking-tight break-words">
              {trip.name}
            </h1>
          </Rise>
          <Rise i={2}>
            <Caption>
              {formatTripDates(trip, today)} · {soFar ? `Day ${recap.days} of ${tripLength(trip)}` : formatTripLength(trip)}
            </Caption>
          </Rise>
          {highlights.length > 0 && (
            <Rise i={3}>
              <p className="mt-1 text-subhead font-medium opacity-80">{highlights.join(" · ")}</p>
            </Rise>
          )}
        </SlideBody>
      </>
    ),
  });

  // ── Steps ──
  if (steps) {
    const vs = steps.days > 0 ? versusUsual(steps.average, steps.usual) : null;
    slides.push({
      id: "steps",
      background: gradient("green", "aqua"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>You walked</Kicker>
          </Rise>
          <Rise i={1}>
            <Big unit="steps">{whole.format(steps.total)}</Big>
          </Rise>
          {steps.days > 1 && (
            <Rise i={2}>
              <Caption>{whole.format(steps.average)} a day on average</Caption>
            </Rise>
          )}
          {vs && steps.usual !== null && (
            <Rise i={3}>
              <ComparePill direction={vs.direction}>{vs.text}</ComparePill>
              <p className="mt-2 text-subhead opacity-75">Usually {whole.format(steps.usual)} a day</p>
            </Rise>
          )}
        </SlideBody>
      ),
    });
  }

  // ── Most active day ──
  if (steps?.best) {
    const { best } = steps;
    slides.push({
      id: "best-day",
      background: best.photo ? "#000" : gradient("orange", "red"),
      content: (
        <>
          {best.photo && <PhotoBackdrop photo={best.photo} />}
          <SlideBody align={best.photo ? "end" : "center"}>
            <Rise i={0}>
              <Kicker>Most active day</Kicker>
            </Rise>
            <Rise i={1}>
              <Headline>{formatLongDate(best.date, today)}</Headline>
            </Rise>
            <Rise i={2}>
              <Big unit="steps">{whole.format(best.steps)}</Big>
            </Rise>
            <Rise i={3}>
              <Caption>Day {tripDayNumber(trip, best.date)} of the trip</Caption>
            </Rise>
          </SlideBody>
        </>
      ),
    });
  }

  // ── Photos ──
  if (photos.length > 0) {
    const shown = photos.length <= 4 ? photos : spread(photos, 9);
    const big = shown.length <= 4;
    slides.push({
      id: "photos",
      duration: 7,
      background: "#0c0c0e",
      content: (
        <SlideBody align="start">
          <Rise i={0}>
            <Kicker>{plural(photos.length, "photo")}</Kicker>
          </Rise>
          <Rise i={1}>
            <Headline>Moments from {trip.name}</Headline>
          </Rise>
          <div className={`mt-6 grid gap-1.5 ${big && shown.length === 1 ? "grid-cols-1" : big ? "grid-cols-2" : "grid-cols-3"}`}>
            {shown.map((photo, i) => (
              <Rise key={photo.id} i={2 + i * 0.5} className={`overflow-hidden rounded-xl bg-white/10 ${shown.length === 1 ? "aspect-[4/5]" : "aspect-square"}`}>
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
    });
  }

  // ── Map ──
  if (located.length > 0) {
    slides.push({
      id: "map",
      duration: 12,
      interactive: true,
      background: "#000",
      content: ({ next }) => (
        <div className="absolute inset-0 [--map-controls-bottom:calc(env(safe-area-inset-bottom)+5.75rem)]">
          <LazyPhotoMap photos={located} onOpen={(group, start) => setViewer({ photos: group, start })} className="absolute inset-0" />
          <div className="pointer-events-none absolute inset-x-0 top-0 px-4 pt-[calc(max(env(safe-area-inset-top),0.75rem)+4rem)]">
            <div className="w-fit max-w-full rounded-2xl bg-black/55 px-4 py-2.5 backdrop-blur-bar">
              <Kicker>Where you went</Kicker>
              <p className="text-subhead font-medium opacity-90">
                {plural(located.length, "photo")} on the map · pinch to zoom
              </p>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
            <Link
              href={`/map?trip=${trip.id}`}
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
    });
  }

  // ── People ──
  if (people.length > 0) {
    const [first] = people;
    slides.push({
      id: "people",
      background: gradient("magenta", "red"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>Who you were with</Kicker>
          </Rise>
          {people.length === 1 ? (
            <>
              <Rise i={1}>
                <Headline>{first.label}</Headline>
              </Rise>
              <Rise i={2}>
                <Caption>
                  {first.value === recap.days ? "Every day of the trip" : `${plural(first.value, "day")} together`}
                </Caption>
              </Rise>
            </>
          ) : (
            <RankList rows={people.slice(0, 5).map((p) => ({ label: p.label, value: plural(p.value, "day") }))} />
          )}
        </SlideBody>
      ),
    });
  }

  // ── Mood ──
  if (mood) {
    const diff = mood.usual !== null ? mood.average - mood.usual : null;
    slides.push({
      id: "mood",
      background: gradient("violet", "blue"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>Your mood</Kicker>
          </Rise>
          <Rise i={1}>
            <Big unit="/ 10">{oneDecimal.format(mood.average)}</Big>
          </Rise>
          {diff !== null && (
            <Rise i={2}>
              <ComparePill direction={Math.abs(diff) < 0.3 ? "same" : diff > 0 ? "up" : "down"}>
                {Math.abs(diff) < 0.3
                  ? "About the same as your usual day"
                  : `${oneDecimal.format(Math.abs(diff))} ${diff > 0 ? "higher" : "lower"} than your usual day`}
              </ComparePill>
            </Rise>
          )}
          {mood.energy !== null && (
            <Rise i={3}>
              <Caption>Energy {oneDecimal.format(mood.energy)} / 10</Caption>
            </Rise>
          )}
          {mood.best && (
            <Rise i={4}>
              <p className="mt-2 text-subhead opacity-80">
                Best day: {formatDayMonth(mood.best.date)} ({mood.best.mood}/10)
              </p>
            </Rise>
          )}
        </SlideBody>
      ),
    });
  }

  // ── Money ──
  if (money) {
    const rate = trip.eurRate;
    const inEuros = money.totalEur !== null && money.eurDays === money.days;
    const amount = (rsd: number) => (inEuros && rate ? formatEur(Math.round(rsd / rate)) : formatRsd(rsd));
    slides.push({
      id: "money",
      background: gradient("yellow", "orange"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>You spent</Kicker>
          </Rise>
          <Rise i={1}>
            {inEuros ? <Big>{formatEur(money.totalEur!)}</Big> : <Big unit="RSD">{whole.format(money.totalRsd)}</Big>}
          </Rise>
          <Rise i={2}>
            <Caption>
              {inEuros ? `≈ ${formatRsd(money.totalRsd)}` : null}
              {inEuros && money.days > 1 ? " · " : null}
              {money.days > 1 && `${amount(money.totalRsd / money.days)} a day`}
            </Caption>
          </Rise>
          {money.categories.length > 0 && (
            <RankList rows={money.categories.slice(0, 3).map((c) => ({ label: c.label, value: amount(c.value) }))} />
          )}
        </SlideBody>
      ),
    });
  }

  // ── Screen time ──
  if (screenTime) {
    const diff = screenTime.usual !== null ? Math.round(screenTime.average - screenTime.usual) : null;
    slides.push({
      id: "screen-time",
      background: gradient("blue", "aqua"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>Screen time</Kicker>
          </Rise>
          <Rise i={1}>
            <Big unit="a day">
              <Duration minutes={screenTime.average} />
            </Big>
          </Rise>
          {diff !== null && (
            <Rise i={2}>
              <ComparePill direction={Math.abs(diff) < 5 ? "same" : diff > 0 ? "up" : "down"}>
                {Math.abs(diff) < 5 ? (
                  "About the same as your usual day"
                ) : (
                  <DurationText text={`${formatMinutes(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than your usual day`} />
                )}
              </ComparePill>
            </Rise>
          )}
          {diff !== null && diff <= -5 && (
            <Rise i={3}>
              <Caption>More time for {trip.name}.</Caption>
            </Rise>
          )}
        </SlideBody>
      ),
    });
  }

  // ── Summary ──
  const tiles = [
    { label: soFar ? "Days so far" : "Days", value: whole.format(recap.days) },
    steps && { label: "Steps a day", value: whole.format(steps.average) },
    photos.length > 0 && { label: "Photos", value: whole.format(photos.length) },
    money && {
      label: "Spent",
      value: money.totalEur !== null && money.eurDays === money.days ? formatEur(money.totalEur) : compact.format(money.totalRsd) + " RSD",
    },
    mood && { label: "Mood", value: `${oneDecimal.format(mood.average)}/10` },
    people.length > 0 && { label: "People", value: whole.format(people.length) },
  ].filter((t): t is { label: string; value: string } => !!t);
  slides.push({
    id: "summary",
    duration: 8,
    background: gradient("violet", "magenta"),
    content: ({ restart, close: done }) => (
      <SlideBody>
        <Rise i={0}>
          <Kicker>{soFar ? "So far on" : "That was"}</Kicker>
        </Rise>
        <Rise i={1}>
          <Headline>{trip.name}</Headline>
        </Rise>
        {recap.loggedDays === 0 && photos.length === 0 ? (
          <Rise i={2}>
            <Caption>Nothing logged on this trip yet. Days you log and photos you add will show up here.</Caption>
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
            onClick={done}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-white px-4 text-headline font-semibold text-black active:scale-[0.97]"
          >
            Done
          </button>
        </Rise>
      </SlideBody>
    ),
  });

  return (
    <>
      <Story slides={slides} label={`${trip.name} Recap`} onClose={close} paused={viewer !== null} />
      {viewer && (
        <PhotoViewer
          photos={viewer.photos}
          start={viewer.start}
          label={`Photos from ${trip.name}`}
          onClose={() => setViewer(null)}
        />
      )}
    </>
  );
}

/** "1h 5m" / "42m", for DurationText. */
function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

/** Up to `n` photos spread evenly over the whole list (the trip from start to end). */
function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  return Array.from({ length: n }, (_, i) => items[Math.round((i * (items.length - 1)) / (n - 1))]);
}
