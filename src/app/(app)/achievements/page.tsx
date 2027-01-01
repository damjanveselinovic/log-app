import { connection } from "next/server";
import { Suspense } from "react";
import { AchievementsView } from "@/components/achievements/AchievementsView";
import { Page, PageHeader } from "@/components/ui/Page";
import { computeAchievements } from "@/lib/achievements";
import { getAppSettings } from "@/lib/data/app-settings";
import { getDayRecords } from "@/lib/data/records";
import { getTrackers } from "@/lib/data/trackers";
import { logicalDate } from "@/lib/dates";
import { getMetrics } from "@/lib/metrics";
import { isLogged } from "@/lib/stats";

export default function AchievementsPage() {
  return (
    <Page wide>
      <PageHeader title="Achievements" />
      <Suspense fallback={<AchievementsSkeleton />}>
        <Achievements />
      </Suspense>
    </Page>
  );
}

/** Shaped like the page: the summary card, then badge sections. */
function AchievementsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade">
      <div className="mb-8 h-28 rounded-card bg-surface" />
      {[0, 1].map((i) => (
        <div key={i} className="mb-8">
          <div className="mx-4 mb-2 h-3 w-28 rounded bg-fill" />
          <div className="grid grid-cols-3 gap-1 rounded-card bg-surface p-2 sm:grid-cols-4 md:grid-cols-6">
            {Array.from({ length: 6 }, (_, j) => (
              <div key={j} className="flex flex-col items-center gap-2 px-1 pt-3 pb-2.5">
                <div className="size-[76px] rounded-full bg-fill" />
                <div className="h-3 w-14 rounded bg-fill" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

async function Achievements() {
  await connection();
  const today = logicalDate();
  const [records, trackers, settings] = await Promise.all([getDayRecords(), getTrackers(), getAppSettings()]);
  const metrics = getMetrics(trackers, settings.goals);
  const achievements = computeAchievements(records, settings.goals, today, (d) => isLogged(metrics, d));
  return <AchievementsView achievements={achievements} today={today} />;
}
