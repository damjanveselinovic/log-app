import Link from "next/link";
import type { ReactNode } from "react";
import { PhotoGrid } from "@/components/photos/PhotoGrid";
import { buttonClasses } from "@/components/ui/Button";
import { Duration, DurationText } from "@/components/ui/Duration";
import { Card, Section } from "@/components/ui/Card";
import { SwipeCards } from "@/components/ui/SwipeCards";
import { HeatCell } from "@/components/viz/HeatCell";
import { MonthGrid } from "@/components/viz/MonthGrid";
import { MemoryMonthGrid } from "./MemoryMonthGrid";
import { eachDay, formatDayMonth, formatMonthShort, periodRange, weekdayIndex } from "@/lib/dates";
import { nutritionSummary } from "@/lib/day";
import {
  cellState,
  formatMetricValue,
  formatValue,
  groupMetrics,
  intensityReference,
  type Metric,
} from "@/lib/metrics";
import { periodHref } from "@/lib/period-params";
import type { DayPhoto } from "@/lib/photos";
import { dayHref } from "@/lib/routes";
import { isTripDay, type Trip } from "@/lib/trips";
import { summarize, valueOn, type RecordMap } from "@/lib/stats";

type ViewProps = { metrics: Metric[]; records: RecordMap; start: string; end: string; today: string };

function referenceFor(metric: Metric, records: RecordMap, dates: string[]) {
  return intensityReference(
    metric,
    dates.map((d) => valueOn(metric, records, d)),
  );
}

/** One-line summary under a calendar: "12 days", "avg 7.2", "total 12.4K RSD". */
function summaryText(metric: Metric, records: RecordMap, dates: string[], today: string): string {
  const s = summarize(metric, records, dates, today);
  if (!s.logged) return "Nothing logged yet";
  if (metric.kind === "boolean" || metric.kind === "text") return `${s.yes} ${s.yes === 1 ? "day" : "days"}`;
  if (metric.aggregate === "sum") return `Total ${formatValue(metric.format, s.total, { compact: true })}`;
  return `Average ${formatValue(metric.format, s.average ?? 0)}`;
}

const slidesOf = (metrics: Metric[]) => metrics.map((m) => ({ id: m.id, label: m.label, hue: m.hue }));

type Group = ReturnType<typeof groupMetrics>[number];

/** Calendar groups with Memory first: it sits at the top of every calendar view. */
export function calendarGroups(metrics: Metric[]): { memory: Group | null; rest: Group[] } {
  const groups = groupMetrics(metrics);
  return { memory: groups.find((g) => g.group === "Memory") ?? null, rest: groups.filter((g) => g.group !== "Memory") };
}

function memoryFirst(metrics: Metric[]): Group[] {
  const { memory, rest } = calendarGroups(metrics);
  return memory ? [memory, ...rest] : rest;
}

/**
 * Groups as swipeable cards: one slide per metric. Every card has its group
 * heading and stretches to its grid row, so side-by-side cards line up.
 */
function GroupCards({
  groups,
  renderSlide,
  action,
}: {
  groups: Group[];
  renderSlide: (metric: Metric) => ReactNode;
  /** Shown beside the group heading (e.g. "View on map" for Memory). */
  action?: ReactNode;
}) {
  if (!groups.length) return null;
  return (
    <div className="grid animate-enter gap-x-4 md:grid-cols-2">
      {groups.map((g) => (
        <Section key={g.group} title={g.group} action={action} className="flex flex-col">
          <SwipeCards label={g.group} slides={slidesOf(g.metrics)}>
            {g.metrics.map((metric) => (
              <div key={metric.id}>{renderSlide(metric)}</div>
            ))}
          </SwipeCards>
        </Section>
      ))}
    </div>
  );
}

// ─── Month: a mini calendar per metric ───────────────────────────────────────

type MonthProps = ViewProps & {
  groups: Group[];
  photosByDay: Record<string, DayPhoto[]>;
  action?: ReactNode;
  /** Trips in the month: marked under their days in the Memory calendar. */
  trips?: Trip[];
};

/** Month cards for the given groups. The Memory calendar shows photo thumbnails. */
export function MonthView({ groups, records, start, end, today, photosByDay, action, trips = [] }: MonthProps) {
  const dates = eachDay(start, end);
  return (
    <GroupCards
      groups={groups}
      action={action}
      renderSlide={(metric) => (
        <>
          <div className="mx-auto max-w-72">
            {metric.id === "memory" ? (
              <MemoryMonthGrid
                hue={metric.hue}
                offset={weekdayIndex(start)}
                days={dates.map((date) => {
                  const future = date > today;
                  const trip = trips.find((t) => isTripDay(t, date));
                  return {
                    date,
                    label: formatDayMonth(date),
                    state: cellState(metric, future ? null : valueOn(metric, records, date), 1),
                    photos: photosByDay[date] ?? [],
                    future,
                    isToday: date === today,
                    trip: trip ? { name: trip.name, start: date === trip.startDate, end: date === trip.endDate } : null,
                  };
                })}
              />
            ) : (
              <MonthGrid
                metric={metric}
                records={records}
                start={start}
                end={end}
                today={today}
                reference={referenceFor(metric, records, dates)}
              />
            )}
          </div>
          <p className="mt-3 text-center text-footnote text-label-2">
            <DurationText text={summaryText(metric, records, dates, today)} />
          </p>
        </>
      )}
    />
  );
}

// ─── Year: 12 rows (months) × 31 columns (days) per metric ───────────────────

function YearGrid({ metric, records, start, end, today }: ViewProps & { metric: Metric }) {
  const reference = referenceFor(metric, records, eachDay(start, end));
  const year = Number(start.slice(0, 4));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}-01`);
  const rowClass = "grid items-center gap-[2px] [grid-template-columns:0.875rem_repeat(31,minmax(0,1fr))]";

  return (
    <div className="space-y-[3px]">
      {months.map((monthStart) => {
        const cells = (
          <>
            <span className="text-[0.5625rem] leading-none font-medium text-label-3">
              {formatMonthShort(monthStart).slice(0, 1)}
            </span>
            {eachDay(monthStart, periodRange("month", monthStart).end).map((date) => {
              const future = date > today;
              const value = future ? null : valueOn(metric, records, date);
              return (
                <HeatCell
                  key={date}
                  state={cellState(metric, value, reference)}
                  hue={metric.hue}
                  isToday={date === today}
                  future={future}
                  className="rounded-[2px]"
                />
              );
            })}
          </>
        );
        return monthStart > today ? (
          <div key={monthStart} className={rowClass}>
            {cells}
          </div>
        ) : (
          <Link
            key={monthStart}
            href={periodHref("/calendar", "month", monthStart, today)}
            prefetch={false}
            aria-label={`${metric.label}, ${formatMonthShort(monthStart)} ${year}: open month`}
            className={`${rowClass} rounded-[3px] active:bg-fill`}
          >
            {cells}
          </Link>
        );
      })}
    </div>
  );
}

export function YearView({ groups, action, ...props }: ViewProps & { groups: Group[]; action?: ReactNode }) {
  const dates = eachDay(props.start, props.end);
  return (
    <GroupCards
      groups={groups}
      action={action}
      renderSlide={(metric) => (
        <>
          <YearGrid {...props} metric={metric} />
          <p className="mt-3 text-center text-footnote text-label-2">
            <DurationText text={summaryText(metric, props.records, dates, props.today)} />
          </p>
        </>
      )}
    />
  );
}

// ─── Day: every metric's value for one date ──────────────────────────────────

const NUTRITION_IDS = new Set(["calories", "protein", "carbs", "fat"]);

export function DayValues({
  metrics,
  records,
  date,
  today,
  monthRecordsDates,
  memory,
}: {
  metrics: Metric[];
  records: RecordMap;
  date: string;
  today: string;
  /** Dates of the surrounding month, so intensities match the month view. */
  monthRecordsDates: string[];
  memory: { text: string | null; photos: DayPhoto[] } | null;
}) {
  const record = records.get(date);

  const row = (metric: Metric) => {
    const value = valueOn(metric, records, date);
    return (
      <div key={metric.id} className="flex min-h-12 items-center gap-3 px-4 py-2.5">
        <HeatCell
          state={cellState(metric, value, referenceFor(metric, records, monthRecordsDates))}
          hue={metric.hue}
          className="size-5 shrink-0"
        />
        <span className="min-w-0 flex-1 text-body break-words">{metric.label}</span>
        <span className="shrink-0 text-right text-body text-label-2">
          {metric.format.style === "duration" && typeof value === "number" ? (
            <Duration minutes={value} />
          ) : (
            formatMetricValue(metric, value)
          )}
        </span>
      </div>
    );
  };

  return (
    <div className="animate-enter">
      {!record && (
        <p className="mb-6 px-4 text-subhead text-label-2">Nothing was logged on {formatDayMonth(date)}.</p>
      )}
      <div className="grid gap-x-4 md:grid-cols-2">
      {memoryFirst(metrics).map((g) => {
        const nutrition = g.metrics.every((m) => NUTRITION_IDS.has(m.id));
        const calories = g.metrics.find((m) => m.id === "calories");
        const showMemory = g.group === "Memory" && (memory?.text || memory?.photos.length);
        return (
          <Section key={g.group} title={g.group} className="flex flex-col">
            <Card divided className="flex-1">
              {showMemory ? (
                // The memory itself, not just "Written".
                <div className="space-y-3 p-4">
                  {memory && <PhotoGrid photos={memory.photos} label={`Photos from ${formatDayMonth(date)}`} />}
                  {memory?.text && <p className="text-body break-words whitespace-pre-wrap">{memory.text}</p>}
                </div>
              ) : nutrition && calories ? (
                // Nutrition is one item: a single summary row.
                <div className="flex min-h-12 items-center gap-3 px-4 py-2.5">
                  <HeatCell
                    state={cellState(
                      calories,
                      valueOn(calories, records, date),
                      referenceFor(calories, records, monthRecordsDates),
                    )}
                    hue={calories.hue}
                    className="size-5 shrink-0"
                  />
                  {/* Two lines: the summary ("2,300 kcal · P 140 · C 250 · F 70") is too long to sit beside the label. */}
                  <span className="min-w-0 flex-1">
                    <span className="block text-body">Calories &amp; macros</span>
                    <span className="block text-subhead break-words text-label-2">
                      {(record && nutritionSummary(record)) ?? "–"}
                    </span>
                  </span>
                </div>
              ) : (
                g.metrics.map(row)
              )}
            </Card>
          </Section>
        );
      })}
      </div>
      <Link href={dayHref(date, today)} className={buttonClasses({ size: "lg", className: "w-full md:mx-auto md:flex md:max-w-page" })}>
        Edit this day
      </Link>
    </div>
  );
}
