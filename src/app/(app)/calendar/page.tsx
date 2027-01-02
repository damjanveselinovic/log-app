import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { calendarGroups, DayValues, MonthView, YearView } from "@/components/calendar/CalendarViews";
import { YearInPixels } from "@/components/calendar/YearInPixels";
import { TripChips } from "@/components/calendar/TripChips";
import { MapIcon, PlaneIcon } from "@/components/ui/icons";
import { Page, PageHeader } from "@/components/ui/Page";
import { HeatLegend } from "@/components/viz/HeatCell";
import { PeriodControls } from "@/components/viz/PeriodControls";
import { getAppSettings } from "@/lib/data/app-settings";
import { getDayMemory } from "@/lib/data/day";
import { getDayRecords, getPhotoCovers, getPhotosByDay } from "@/lib/data/records";
import { getTrackers } from "@/lib/data/trackers";
import { getLastTripEnd, getTripsInRange } from "@/lib/data/trips";
import { isTripDay } from "@/lib/trips";
import { eachDay, logicalDate, periodLabel, periodRange, shiftPeriod } from "@/lib/dates";
import { getMetrics } from "@/lib/metrics";
import { parseAnchor, parsePeriod, periodHref } from "@/lib/period-params";
import { toRecordMap } from "@/lib/stats";

const VIEWS = [
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
] as const;
type View = (typeof VIEWS)[number]["value"];
type SearchParams = PageProps<"/calendar">["searchParams"];

export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <Page wide>
      <PageHeader
        title="Calendar"
        action={
          <Link
            href="/trips"
            className="flex h-9 items-center gap-1.5 rounded-full bg-fill px-3.5 text-subhead font-semibold text-accent active:scale-95"
          >
            <PlaneIcon size={16} />
            Trips
          </Link>
        }
      />
      {/* The controls need no data, so they show at once; the cards stream in below. */}
      <Suspense fallback={<ControlsSkeleton />}>
        <CalendarControls searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<GridSkeleton />}>
        <CalendarContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function resolvePeriod(searchParams: SearchParams) {
  const params = await searchParams;
  await connection();
  const today = logicalDate();
  const view = parsePeriod<View>(params.view, ["day", "month", "year"], "month");
  // Months and years can go ahead as far as the latest upcoming trip; days stop at today.
  const lastTrip = view === "day" ? null : await getLastTripEnd();
  const limit = lastTrip && lastTrip > today ? lastTrip : today;
  const anchor = parseAnchor(params.date, view, today, limit);
  return { today, view, anchor, limit };
}

async function CalendarControls({ searchParams }: { searchParams: SearchParams }) {
  const { today, view, anchor, limit } = await resolvePeriod(searchParams);
  const isCurrent = periodRange(view, today).start === periodRange(view, anchor).start;
  const next = shiftPeriod(view, anchor, 1);
  const switchAnchor = isCurrent ? today : anchor;

  return (
    <PeriodControls
      views={[...VIEWS]}
      view={view}
      viewHrefs={{
        day: periodHref("/calendar", "day", switchAnchor, today),
        month: periodHref("/calendar", "month", switchAnchor, today),
        year: periodHref("/calendar", "year", switchAnchor, today),
      }}
      label={periodLabel(view, anchor, today)}
      prevHref={periodHref("/calendar", view, shiftPeriod(view, anchor, -1), today)}
      nextHref={next <= limit ? periodHref("/calendar", view, next, today) : null}
      currentHref={isCurrent ? null : periodHref("/calendar", view, today, today)}
    />
  );
}

async function CalendarContent({ searchParams }: { searchParams: SearchParams }) {
  const { today, view, anchor } = await resolvePeriod(searchParams);

  // The day view also loads its month, so square intensities match the month view.
  const month = periodRange("month", anchor);
  const { start, end } = view === "day" ? month : periodRange(view, anchor);
  const [recordList, trackers, memory, settings, covers, photosByDay, trips] = await Promise.all([
    getDayRecords(start, end),
    getTrackers(),
    view === "day" ? getDayMemory(anchor) : null,
    getAppSettings(),
    view === "year" ? getPhotoCovers(start, end) : null,
    view === "month" ? getPhotosByDay(start, end) : null,
    getTripsInRange(start, end),
  ]);
  const records = toRecordMap(recordList);
  const metrics = getMetrics(trackers, settings.goals);
  const mood = metrics.find((m) => m.id === "mood");

  if (view === "day") {
    return (
      <>
        <TripChips trips={trips.filter((t) => isTripDay(t, anchor))} today={today} />
        <DayValues
          metrics={metrics}
          records={records}
          date={anchor}
          today={today}
          monthRecordsDates={eachDay(month.start, month.end)}
          memory={memory}
        />
      </>
    );
  }

  // Memory sits at the very top; the legend explains the squares of the cards below it.
  const { memory: memoryGroup, rest } = calendarGroups(metrics);
  const viewProps = { metrics, records, start, end, today };
  const legend = (
    <div className="mb-4 px-1">
      <HeatLegend />
    </div>
  );
  // "View on map" once the period has photos.
  const hasPhotos = view === "month" ? Object.keys(photosByDay ?? {}).length > 0 : Object.keys(covers ?? {}).length > 0;
  const mapLink = hasPhotos ? (
    <Link
      href={periodHref("/map", view, anchor, today)}
      className="-my-2 flex min-h-11 items-center gap-1 text-footnote font-medium text-accent active:opacity-60"
    >
      <MapIcon size={15} strokeWidth={2} />
      View on map
    </Link>
  ) : undefined;

  // A period that hasn't started: only its trips (nothing else can be logged yet).
  if (start > today) {
    return (
      <>
        <TripChips trips={trips} today={today} />
        {view === "month" && memoryGroup && <MonthView {...viewProps} groups={[memoryGroup]} photosByDay={{}} trips={trips} />}
        <p className="px-4 text-subhead text-label-2">
          {trips.length ? "Upcoming trips are marked here. Everything else fills in as the days come." : "Nothing planned yet."}
        </p>
      </>
    );
  }

  return view === "month" ? (
    <>
      <TripChips trips={trips} today={today} />
      {memoryGroup && (
        <MonthView {...viewProps} groups={[memoryGroup]} photosByDay={photosByDay ?? {}} action={mapLink} trips={trips} />
      )}
      {legend}
      <MonthView {...viewProps} groups={rest} photosByDay={{}} />
    </>
  ) : (
    <>
      <TripChips trips={trips} today={today} />
      {memoryGroup && <YearView {...viewProps} groups={[memoryGroup]} action={mapLink} />}
      {mood && covers && (
        <YearInPixels year={Number(start.slice(0, 4))} today={today} records={records} covers={covers} mood={mood} />
      )}
      {legend}
      <YearView {...viewProps} groups={rest} />
    </>
  );
}

function ControlsSkeleton() {
  return (
    <div aria-hidden className="animate-fade">
      <div className="mb-3 h-9 rounded-segment bg-fill" />
      <div className="mb-6 h-10 rounded-full bg-fill/60" />
    </div>
  );
}

function GridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade">
      <div className="mb-8">
        <div className="mx-4 mb-2 h-3 w-20 rounded bg-fill" />
        <div className="h-72 rounded-card bg-surface" />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-72 rounded-card bg-surface" />
        ))}
      </div>
    </div>
  );
}
