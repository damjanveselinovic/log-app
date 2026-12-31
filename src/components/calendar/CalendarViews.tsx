import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { SwipeCards } from "@/components/ui/SwipeCards";
import { HeatCell } from "@/components/viz/HeatCell";
import { MonthGrid } from "@/components/viz/MonthGrid";
import { eachDay, formatDayMonth, formatMonthShort, periodRange } from "@/lib/dates";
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
import { photoUrl } from "@/lib/photos";
import { dayHref } from "@/lib/routes";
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

/**
 * Groups as swipeable cards: one slide per metric. Every card has its group
 * heading and stretches to its grid row, so side-by-side cards line up.
 */
function GroupCards({
  metrics,
  renderSlide,
}: {
  metrics: Metric[];
  renderSlide: (metric: Metric) => ReactNode;
}) {
  return (
    <div className="grid animate-enter gap-x-4 md:grid-cols-2">
      {groupMetrics(metrics).map((g) => (
        <Section key={g.group} title={g.group} className="flex flex-col">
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

export function MonthView({ metrics, records, start, end, today }: ViewProps) {
  const dates = eachDay(start, end);
  return (
    <GroupCards
      metrics={metrics}
      renderSlide={(metric) => (
        <>
          <div className="mx-auto max-w-72">
            <MonthGrid
              metric={metric}
              records={records}
              start={start}
              end={end}
              today={today}
              reference={referenceFor(metric, records, dates)}
            />
          </div>
          <p className="mt-3 text-center text-footnote text-label-2">
            {summaryText(metric, records, dates, today)}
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

export function YearView(props: ViewProps) {
  const dates = eachDay(props.start, props.end);
  return (
    <GroupCards
      metrics={props.metrics}
      renderSlide={(metric) => (
        <>
          <YearGrid {...props} metric={metric} />
          <p className="mt-3 text-center text-footnote text-label-2">
            {summaryText(metric, props.records, dates, props.today)}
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
  memory: { text: string | null; photo: string | null } | null;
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
        <span className="shrink-0 text-right text-body text-label-2">{formatMetricValue(metric, value)}</span>
      </div>
    );
  };

  return (
    <div className="animate-enter">
      {!record && (
        <p className="mb-6 px-4 text-subhead text-label-2">Nothing was logged on {formatDayMonth(date)}.</p>
      )}
      <div className="grid gap-x-4 md:grid-cols-2">
      {groupMetrics(metrics).map((g) => {
        const nutrition = g.metrics.every((m) => NUTRITION_IDS.has(m.id));
        const calories = g.metrics.find((m) => m.id === "calories");
        const showMemory = g.group === "Memory" && (memory?.text || memory?.photo);
        return (
          <Section key={g.group} title={g.group} className="flex flex-col">
            <Card divided className="flex-1">
              {showMemory ? (
                // The memory itself, not just "Written".
                <div className="space-y-3 p-4">
                  {memory?.photo && (
                    // Authenticated, versioned URL; next/image would proxy it through the optimizer without the cookie.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl(date, memory.photo)}
                      alt={`Photo from ${formatDayMonth(date)}`}
                      className="max-h-96 w-full rounded-control object-cover"
                    />
                  )}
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
