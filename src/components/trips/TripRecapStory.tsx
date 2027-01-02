"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { LazyPhotoViewer as PhotoViewer } from "@/components/photos/LazyPhotoViewer";
import {
  daySlide,
  listSlide,
  mapSlide,
  moodSlide,
  numberSlide,
  peopleSlide,
  photosSlide,
  screenTimeSlide,
  summarySlide,
} from "@/components/story/common";
import { compact, oneDecimal, plural, versusPercent, versusPoints, whole } from "@/components/story/format";
import { Caption, gradient, Kicker, PhotoBackdrop, Rise, SlideBody } from "@/components/story/slides";
import Story, { type StorySlide } from "@/components/story/Story";
import { PlaneIcon } from "@/components/ui/icons";
import { formatDayMonth, formatLongDate } from "@/lib/dates";
import { formatRsd } from "@/lib/day";
import { hasLocation, type DayPhoto } from "@/lib/photos";
import type { TripRecap } from "@/lib/recap";
import { formatEur, formatTripDates, formatTripLength, tripDayNumber, tripLength } from "@/lib/trips";
import { markRecapSeen } from "@/components/story/RecapCards";

/*
 * A trip's recap as a story. Slides without enough data are left out; the
 * cover and the closing summary are always there.
 */

const USUAL = "your usual day";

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
  const inEuros = !!money && money.totalEur !== null && money.eurDays === money.days;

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

  if (steps) {
    slides.push(
      numberSlide({
        id: "steps",
        hue: ["green", "aqua"],
        kicker: "You walked",
        value: whole.format(steps.total),
        unit: "steps",
        caption: steps.days > 1 ? `${whole.format(steps.average)} a day on average` : undefined,
        versus: versusPercent(steps.average, steps.usual, USUAL),
        note: steps.usual !== null ? `Usually ${whole.format(steps.usual)} a day` : undefined,
      }),
    );
  }
  if (steps?.best) {
    slides.push(
      daySlide({
        id: "best-day",
        kicker: "Most active day",
        title: formatLongDate(steps.best.date, today),
        value: whole.format(steps.best.steps),
        unit: "steps",
        caption: `Day ${tripDayNumber(trip, steps.best.date)} of the trip`,
        photo: steps.best.photo,
      }),
    );
  }
  if (photos.length > 0) slides.push(photosSlide({ photos, title: `Moments from ${trip.name}` }));
  if (located.length > 0) {
    slides.push(
      mapSlide({
        photos: located,
        kicker: "Where you went",
        detail: `${plural(located.length, "photo")} on the map · pinch to zoom`,
        mapHref: `/map?trip=${trip.id}`,
        onOpen: (group, start) => setViewer({ photos: group, start }),
      }),
    );
  }
  if (people.length > 0) slides.push(peopleSlide({ people, allDays: recap.days }));
  if (mood) {
    slides.push(
      moodSlide({
        average: mood.average,
        versus: versusPoints(mood.average, mood.usual, USUAL),
        energy: mood.energy,
        best: mood.best ? `Best day: ${formatDayMonth(mood.best.date)} (${mood.best.mood}/10)` : null,
      }),
    );
  }
  if (money) {
    const rate = trip.eurRate;
    const amount = (rsd: number) => (inEuros && rate ? formatEur(Math.round(rsd / rate)) : formatRsd(rsd));
    const caption = [inEuros && `≈ ${formatRsd(money.totalRsd)}`, money.days > 1 && `${amount(money.totalRsd / money.days)} a day`]
      .filter(Boolean)
      .join(" · ");
    slides.push(
      listSlide({
        id: "money",
        hue: ["yellow", "orange"],
        kicker: "You spent",
        value: inEuros ? formatEur(money.totalEur!) : whole.format(money.totalRsd),
        unit: inEuros ? undefined : "RSD",
        caption: caption || undefined,
        rows: money.categories.slice(0, 3).map((c) => ({ label: c.label, value: amount(c.value) })),
      }),
    );
  }
  if (screenTime) {
    slides.push(
      screenTimeSlide({
        average: screenTime.average,
        diff: screenTime.usual !== null ? Math.round(screenTime.average - screenTime.usual) : null,
        noun: USUAL,
        less: `More time for ${trip.name}.`,
      }),
    );
  }

  slides.push(
    summarySlide({
      kicker: soFar ? "So far on" : "That was",
      title: trip.name,
      empty:
        recap.loggedDays === 0 && photos.length === 0
          ? "Nothing logged on this trip yet. Days you log and photos you add will show up here."
          : null,
      tiles: [
        { label: soFar ? "Days so far" : "Days", value: whole.format(recap.days) },
        steps && { label: "Steps a day", value: whole.format(steps.average) },
        photos.length > 0 && { label: "Photos", value: whole.format(photos.length) },
        money && { label: "Spent", value: inEuros ? formatEur(money.totalEur!) : `${compact.format(money.totalRsd)} RSD` },
        mood && { label: "Mood", value: `${oneDecimal.format(mood.average)}/10` },
        people.length > 0 && { label: "People", value: whole.format(people.length) },
      ].filter((t): t is { label: string; value: string } => !!t),
    }),
  );

  return (
    <>
      <Story slides={slides} label={`${trip.name} Recap`} onClose={close} paused={viewer !== null} />
      {viewer && (
        <PhotoViewer photos={viewer.photos} start={viewer.start} label={`Photos from ${trip.name}`} onClose={() => setViewer(null)} />
      )}
    </>
  );
}
