import { connection } from "next/server";
import { Suspense } from "react";
import { DayValues, MonthView, YearView } from "@/components/calendar/CalendarViews";
import { YearInPixels } from "@/components/calendar/YearInPixels";
import { Page, PageHeader } from "@/components/ui/Page";
import { HeatLegend } from "@/components/viz/HeatCell";
import { PeriodControls } from "@/components/viz/PeriodControls";
import { getAppSettings } from "@/lib/data/app-settings";
import { getDayMemory } from "@/lib/data/day";
import { getDayRecords, getPhotoCovers } from "@/lib/data/records";
import { getTrackers } from "@/lib/data/trackers";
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

export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <Page wide>
      <PageHeader title="Calendar" />
      <Suspense fallback={<GridSkeleton />}>
        <CalendarContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function CalendarContent({ searchParams }: { searchParams: PageProps<"/calendar">["searchParams"] }) {
  const params = await searchParams;
  await connection();
  const today = logicalDate();
  const view = parsePeriod<View>(params.view, ["day", "month", "year"], "month");
  const anchor = parseAnchor(params.date, view, today);
  const isCurrent = periodRange(view, today).start === periodRange(view, anchor).start;

  // The day view also loads its month, so square intensities match the month view.
  const month = periodRange("month", anchor);
  const { start, end } = view === "day" ? month : periodRange(view, anchor);
  const [recordList, trackers, memory, settings, covers] = await Promise.all([
    getDayRecords(start, end),
    getTrackers(),
    view === "day" ? getDayMemory(anchor) : null,
    getAppSettings(),
    view === "year" ? getPhotoCovers(start, end) : null,
  ]);
  const records = toRecordMap(recordList);
  const metrics = getMetrics(trackers, settings.goals);
  const mood = metrics.find((m) => m.id === "mood");

  const next = shiftPeriod(view, anchor, 1);
  const switchAnchor = isCurrent ? today : anchor;

  return (
    <>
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
        nextHref={next <= today ? periodHref("/calendar", view, next, today) : null}
        currentHref={isCurrent ? null : periodHref("/calendar", view, today, today)}
      />

      {view === "day" ? (
        <DayValues
          metrics={metrics}
          records={records}
          date={anchor}
          today={today}
          monthRecordsDates={eachDay(month.start, month.end)}
          memory={memory}
        />
      ) : (
        <>
          <div className="mb-4 px-1">
            <HeatLegend />
          </div>
          {view === "month" ? (
            <MonthView metrics={metrics} records={records} start={start} end={end} today={today} />
          ) : (
            <>
              {mood && covers && (
                <YearInPixels
                  year={Number(start.slice(0, 4))}
                  today={today}
                  records={records}
                  covers={covers}
                  mood={mood}
                />
              )}
              <YearView metrics={metrics} records={records} start={start} end={end} today={today} />
            </>
          )}
        </>
      )}
    </>
  );
}

function GridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade">
      <div className="mb-3 h-9 rounded-segment bg-fill" />
      <div className="mb-6 h-10 rounded-full bg-fill/60" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-44 rounded-card bg-surface" />
        ))}
      </div>
    </div>
  );
}
