import { eachDay, formatDayMonth, weekdayIndex } from "@/lib/dates";
import { cellState, formatMetricValue, type Metric } from "@/lib/metrics";
import { valueOn, type RecordMap } from "@/lib/stats";
import { HeatCell } from "./HeatCell";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export const calendarDayHref = (date: string) => `/calendar?view=day&date=${date}`;

/** Monday-first grid of squares for one metric over a month (or a week). */
export function MonthGrid({
  metric,
  records,
  start,
  end,
  today,
  reference,
  linkDays = true,
  showWeekdays = true,
}: {
  metric: Metric;
  records: RecordMap;
  start: string;
  end: string;
  today: string;
  reference: number;
  linkDays?: boolean;
  showWeekdays?: boolean;
}) {
  const dates = eachDay(start, end);
  const offset = weekdayIndex(start);

  return (
    <div className="grid grid-cols-7 gap-[3px]">
      {showWeekdays &&
        WEEKDAYS.map((d, i) => (
          <span key={i} aria-hidden className="pb-0.5 text-center text-[0.5625rem] leading-3 font-medium text-label-3">
            {d}
          </span>
        ))}
      {Array.from({ length: offset }, (_, i) => (
        <span key={`blank-${i}`} aria-hidden />
      ))}
      {dates.map((date) => {
        const future = date > today;
        const value = future ? null : valueOn(metric, records, date);
        return (
          <HeatCell
            key={date}
            state={cellState(metric, value, reference)}
            hue={metric.hue}
            isToday={date === today}
            future={future}
            href={linkDays ? calendarDayHref(date) : undefined}
            label={`${metric.label}, ${formatDayMonth(date)}: ${formatMetricValue(metric, value)}`}
          />
        );
      })}
    </div>
  );
}
