import { getDayEditorData } from "@/lib/data/day";
import { DayEditor } from "./DayEditor";

/** Loads one day and renders its editor. Used by "/" (today) and "/day/[date]". */
export async function DayView({ date, today }: { date: string; today: string }) {
  const data = await getDayEditorData(date);
  return <DayEditor key={date} date={date} today={today} data={data} />;
}

/** Placeholder while the day loads. */
export function DaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade">
      <div className="mb-6 pt-3">
        <div className="h-5 w-48 rounded bg-fill" />
        <div className="mt-2 h-10 w-36 rounded-lg bg-fill" />
      </div>
      {[160, 112, 216, 112].map((height, i) => (
        <div key={i} className="mb-8">
          <div className="mx-4 mb-2 h-3 w-24 rounded bg-fill" />
          <div className="rounded-card bg-surface" style={{ height }} />
        </div>
      ))}
    </div>
  );
}
