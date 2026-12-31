import Link from "next/link";
import { Card, Section } from "@/components/ui/Card";
import { HeatCell } from "@/components/viz/HeatCell";
import { daysInMonth, formatDayMonth, formatMonthShort } from "@/lib/dates";
import { cellState, intensityReference, type Metric } from "@/lib/metrics";
import { periodHref } from "@/lib/period-params";
import { photoUrl, type DayPhoto } from "@/lib/photos";
import { valueOn, type RecordMap } from "@/lib/stats";

/**
 * Year in Pixels: months across, days 1–31 down. A day with a photo shows its
 * thumbnail; otherwise its mood as a shade of the mood hue. Tap a day to open it.
 */
export function YearInPixels({
  year,
  today,
  records,
  covers,
  mood,
}: {
  year: number;
  today: string;
  records: RecordMap;
  covers: Record<string, DayPhoto>;
  mood: Metric;
}) {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const iso = (m: number, d: number) => `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const allDates = months.flatMap((m) => Array.from({ length: daysInMonth(year, m) }, (_, i) => iso(m, i + 1)));
  const reference = intensityReference(
    mood,
    allDates.map((d) => valueOn(mood, records, d)),
  );
  const photoDays = allDates.filter((d) => covers[d]).length;
  const columns = "[grid-template-columns:1.25rem_repeat(12,minmax(0,1fr))]";

  return (
    <Section
      title="Year in Pixels"
      footer={
        photoDays
          ? `${photoDays} ${photoDays === 1 ? "day" : "days"} with photos. Other days show your mood.`
          : "Days with photos show them here. Other days show your mood."
      }
    >
      <Card className="p-3 sm:p-4">
        <div className="mx-auto max-w-[36rem]">
          <div className={`mb-1 grid gap-[2px] ${columns}`} aria-hidden>
            <span />
            {months.map((m) => (
              <span key={m} className="text-center text-[0.625rem] font-medium text-label-3">
                {formatMonthShort(iso(m, 1)).slice(0, 1)}
              </span>
            ))}
          </div>
          <div className="space-y-[2px]">
            {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
              <div key={day} className={`grid items-center gap-[2px] ${columns}`}>
                <span className="text-[0.5625rem] leading-none text-label-3 tabular-nums" aria-hidden>
                  {day === 1 || day % 5 === 0 ? day : ""}
                </span>
                {months.map((m) => {
                  if (day > daysInMonth(year, m)) return <span key={m} />;
                  const date = iso(m, day);
                  const future = date > today;
                  const cover = covers[date];
                  const href = periodHref("/calendar", "day", date, today);
                  if (cover && !future) {
                    return (
                      <Link
                        key={m}
                        href={href}
                        prefetch={false}
                        aria-label={`${formatDayMonth(date)}: photo`}
                        className="block aspect-square overflow-hidden rounded-[22%] bg-fill transition active:scale-90"
                      >
                        {/* Small thumbnail (192 px), lazy: a full year stays light. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photoUrl(cover, "thumb")} alt="" loading="lazy" className="size-full object-cover" />
                      </Link>
                    );
                  }
                  const value = future ? null : valueOn(mood, records, date);
                  return (
                    <HeatCell
                      key={m}
                      state={cellState(mood, value, reference)}
                      hue={mood.hue}
                      isToday={date === today}
                      future={future}
                      href={href}
                      label={`${formatDayMonth(date)}: ${value === null ? "nothing logged" : `mood ${value}`}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </Section>
  );
}
