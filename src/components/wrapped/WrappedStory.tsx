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
import { markRecapSeen } from "@/components/story/RecapCards";
import { Big, Caption, gradient, Headline, Kicker, PhotoBackdrop, Rise, SlideBody } from "@/components/story/slides";
import Story, { type StorySlide } from "@/components/story/Story";
import { cx } from "@/lib/cx";
import { formatDayMonth, formatLongDate } from "@/lib/dates";
import { formatRsd } from "@/lib/day";
import { hasLocation, type DayPhoto } from "@/lib/photos";
import type { RecordId, WrappedRecap } from "@/lib/recap";
import { formatTripDates } from "@/lib/trips";

/*
 * Log Wrapped: a month or a year as a story, Spotify-Wrapped style. Only
 * slides with enough data are shown; the cover and the highlights always are.
 */

const monthShort = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const monthLong = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
const monthOf = (key: string, format = monthLong) => format.format(new Date(`${key}-01T00:00:00Z`));

const RECORD_LABEL: Record<RecordId, string> = {
  steps: "Most steps in a day",
  mood: "Best mood",
  people: "Most people in a day",
  coffee: "Most coffee in a day",
  money: "Biggest spending day",
};

function recordValue(id: RecordId, value: number) {
  switch (id) {
    case "steps":
      return whole.format(value);
    case "mood":
      return `${value}/10`;
    case "people":
      return plural(value, "person", "people");
    case "coffee":
      return plural(value, "cup");
    case "money":
      return formatRsd(value);
  }
}

export default function WrappedStory({ recap, today, closeHref }: { recap: WrappedRecap; today: string; closeHref: string }) {
  const router = useRouter();
  const [viewer, setViewer] = useState<{ photos: DayPhoto[]; start: number } | null>(null);
  const { period, steps, mood, screenTime, money, gym, people, photos, cover, places, streaks, records, months } = recap;
  const located = photos.filter(hasLocation);
  const soFar = recap.status === "current";
  const year = period.kind === "year";
  // Days an average needs before its slide is shown.
  const min = year ? 7 : 3;
  const noun = period.previous.noun;

  const close = useCallback(() => {
    markRecapSeen(`wrapped:${period.key}`);
    router.replace(closeHref);
  }, [router, closeHref, period.key]);

  const slides: StorySlide[] = [];

  // ── Cover ──
  slides.push({
    id: "cover",
    duration: 5,
    background: cover ? "#000" : gradient("violet", "blue"),
    content: (
      <>
        {cover && <PhotoBackdrop photo={cover} />}
        {!cover && (
          <span
            aria-hidden
            className="pointer-events-none absolute -top-6 -right-6 text-[11rem] leading-none font-black tracking-tighter text-white/10 tabular-nums"
          >
            {year ? period.key : monthOf(period.key, monthShort)}
          </span>
        )}
        <SlideBody align="end">
          <Rise i={0}>
            <Kicker>{soFar ? "Log Wrapped · so far" : "Log Wrapped"}</Kicker>
          </Rise>
          <Rise i={1}>
            <h1 className="mt-1 text-[clamp(2.75rem,14vw,4.5rem)] leading-[1.02] font-bold tracking-tight break-words">
              Your {period.name}
            </h1>
          </Rise>
          <Rise i={2}>
            <Caption>
              {recap.loggedDays ? `${plural(recap.loggedDays, "day")} logged` : "Nothing logged yet"}
              {photos.length > 0 && ` · ${plural(photos.length, "photo")}`}
            </Caption>
          </Rise>
        </SlideBody>
      </>
    ),
  });

  if (recap.loggedDays > 0) {
    slides.push(
      numberSlide({
        id: "days",
        hue: ["blue", "violet"],
        kicker: "You showed up",
        value: whole.format(recap.loggedDays),
        unit: `of ${recap.days} days`,
        caption: recap.loggedDays === recap.days ? "Every single day." : undefined,
        note: recap.loggingStreak >= 2 ? `Longest run: ${recap.loggingStreak} days in a row` : undefined,
      }),
    );
  }

  if (steps && steps.days >= min) {
    slides.push(
      numberSlide({
        id: "steps",
        hue: ["green", "aqua"],
        kicker: "You walked",
        value: whole.format(steps.total),
        unit: "steps",
        caption: `${whole.format(steps.average)} a day on average`,
        versus: versusPercent(steps.average, steps.previous, noun),
      }),
    );
    if (steps.best) {
      slides.push(
        daySlide({
          id: "best-day",
          kicker: "Most active day",
          title: formatLongDate(steps.best.date, today),
          value: whole.format(steps.best.steps),
          unit: "steps",
          photo: steps.best.photo,
        }),
      );
    }
  }

  if (mood && mood.days >= min) {
    slides.push(
      moodSlide({
        average: mood.average,
        versus: versusPoints(mood.average, mood.previous, noun),
        energy: mood.energy,
        best: mood.bestWeekday
          ? `Your best days: ${mood.bestWeekday}`
          : mood.best
            ? `Best day: ${formatDayMonth(mood.best.date)} (${mood.best.mood}/10)`
            : null,
      }),
    );
  }

  if (months) {
    const values = months.values.map((m) => m.value ?? 0);
    const top = values.indexOf(Math.max(...values));
    const scale = months.metric === "mood" ? 10 : Math.max(...values);
    const format = (v: number) => (months.metric === "mood" ? oneDecimal.format(v) : compact.format(v));
    slides.push({
      id: "months",
      background: gradient("violet", "magenta"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>Month by month</Kicker>
          </Rise>
          <Rise i={1}>
            <Headline>
              {months.metric === "mood" ? "Happiest month" : "Most active month"}: {monthOf(months.values[top].key)}
            </Headline>
          </Rise>
          <Rise i={2}>
            <Caption>
              {months.metric === "mood" ? `Average mood ${format(values[top])} / 10` : `${whole.format(values[top])} steps a day`}
            </Caption>
          </Rise>
          <Rise i={3}>
            <div aria-hidden className="mt-8 flex h-44 items-end gap-1.5">
              {months.values.map((m, i) => (
                <div key={m.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                  {i === top && <span className="text-caption font-semibold tabular-nums">{format(values[i])}</span>}
                  <span
                    className={cx("w-full rounded-t-[4px]", i === top ? "bg-white" : "bg-white/35", m.value === null && "bg-white/10")}
                    style={{ height: m.value === null ? "3px" : `${Math.max(4, (values[i] / scale) * 100)}%` }}
                  />
                  <span className="text-caption font-semibold opacity-75">{monthOf(m.key, monthShort).slice(0, 1)}</span>
                </div>
              ))}
            </div>
            <ul className="sr-only">
              {months.values.map((m) => (
                <li key={m.key}>
                  {monthOf(m.key)}: {m.value === null ? "not enough data" : format(m.value)}
                </li>
              ))}
            </ul>
          </Rise>
        </SlideBody>
      ),
    });
  }

  if (photos.length >= 3) slides.push(photosSlide({ photos, title: `Your ${period.name} in pictures` }));

  const tripNames = places.trips.map((t) => t.name).join(", ");
  if (located.length >= 2) {
    slides.push(
      mapSlide({
        photos: located,
        kicker: places.count > 1 ? `${places.count} places` : "Where you were",
        detail: places.trips.length ? `Trips: ${tripNames}` : `${plural(located.length, "photo")} on the map`,
        mapHref: year ? `/map?view=year&date=${period.start}` : `/map?view=month&date=${period.start}`,
        onOpen: (group, start) => setViewer({ photos: group, start }),
      }),
    );
  } else if (places.trips.length > 0) {
    slides.push(
      listSlide({
        id: "trips",
        hue: ["aqua", "blue"],
        kicker: "You travelled",
        value: whole.format(places.trips.length),
        unit: places.trips.length === 1 ? "trip" : "trips",
        rows: places.trips.slice(0, 4).map((t) => ({ label: t.name, value: formatTripDates(t, today) })),
        stacked: true,
      }),
    );
  }

  if (people.length > 0) slides.push(peopleSlide({ people, allDays: recap.days, kicker: "Your people" }));

  if (streaks.length > 0) {
    const [first, ...rest] = streaks;
    slides.push({
      id: "streaks",
      background: gradient("orange", "red"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>Streaks</Kicker>
          </Rise>
          <Rise i={1}>
            <Big unit="days">{first.days}</Big>
          </Rise>
          <Rise i={2}>
            <Caption>{first.label}</Caption>
          </Rise>
          {rest.map((s, i) => (
            <Rise key={s.label} i={3 + i} className="mt-4 flex items-baseline justify-between gap-3 border-t border-white/20 pt-4">
              <span className="min-w-0 text-headline font-medium break-words">{s.label}</span>
              <span className="shrink-0 text-title font-bold tabular-nums">{s.days}</span>
            </Rise>
          ))}
        </SlideBody>
      ),
    });
  }

  if (records.length >= 2) {
    slides.push({
      id: "records",
      background: gradient("yellow", "red"),
      content: (
        <SlideBody>
          <Rise i={0}>
            <Kicker>Records</Kicker>
          </Rise>
          <Rise i={1}>
            <Headline>Your bests</Headline>
          </Rise>
          <ul className="mt-5 space-y-3">
            {records.map((r, i) => (
              <li key={r.id}>
                <Rise i={2 + i * 0.6} className="rounded-2xl bg-white/14 px-4 py-3 backdrop-blur">
                  <p className="text-footnote font-semibold break-words uppercase opacity-80">
                    {RECORD_LABEL[r.id]} · {formatDayMonth(r.date)}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-title font-bold tabular-nums">
                    {recordValue(r.id, r.value)}
                    {r.allTime && (
                      <span className="rounded-full bg-white px-2 py-0.5 text-caption font-bold tracking-wide text-black uppercase">
                        All-time best
                      </span>
                    )}
                  </p>
                </Rise>
              </li>
            ))}
          </ul>
        </SlideBody>
      ),
    });
  }

  if (money && money.days >= min) {
    slides.push(
      listSlide({
        id: "money",
        hue: ["yellow", "orange"],
        kicker: "You spent",
        value: whole.format(money.total),
        unit: "RSD",
        caption: `${formatRsd(money.average)} a day`,
        rows: money.categories.slice(0, 3).map((c) => ({ label: c.label, value: formatRsd(c.value) })),
      }),
    );
  }

  if (screenTime && screenTime.days >= min) {
    slides.push(
      screenTimeSlide({
        average: screenTime.average,
        diff: screenTime.previous !== null ? Math.round(screenTime.average - screenTime.previous) : null,
        noun,
      }),
    );
  }

  if (gym && gym.days >= 2) {
    slides.push(
      numberSlide({
        id: "gym",
        hue: ["orange", "yellow"],
        kicker: "Workouts",
        value: whole.format(gym.days),
        unit: "gym days",
        caption: gym.topExercise ? `Most done: ${gym.topExercise}` : undefined,
        versus: gym.previous !== null ? versusPercent(gym.days, gym.previous, noun) : null,
      }),
    );
  }

  slides.push(
    summarySlide({
      kicker: soFar ? "So far in" : "That was",
      title: period.label,
      empty: recap.loggedDays === 0 && photos.length === 0 ? "Nothing logged yet. Days you log will show up here." : null,
      tiles: [
        { label: "Days logged", value: whole.format(recap.loggedDays) },
        steps && { label: "Steps a day", value: whole.format(steps.average) },
        mood && { label: "Mood", value: `${oneDecimal.format(mood.average)}/10` },
        photos.length > 0 && { label: "Photos", value: whole.format(photos.length) },
        people.length > 0 && { label: "Top person", value: people[0].label },
        money && { label: "Spent", value: `${compact.format(money.total)} RSD` },
        places.count > 1 && { label: "Places", value: whole.format(places.count) },
        recap.memories > 0 && { label: "Memories", value: whole.format(recap.memories) },
      ]
        .filter((t): t is { label: string; value: string } => !!t)
        .slice(0, 6),
    }),
  );

  return (
    <>
      <Story slides={slides} label={`${period.label} Wrapped`} onClose={close} paused={viewer !== null} />
      {viewer && <PhotoViewer photos={viewer.photos} start={viewer.start} label="Photos here" onClose={() => setViewer(null)} />}
    </>
  );
}
