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
      <Suspense fallback={<div className="h-40 animate-fade rounded-card bg-surface" aria-busy="true" aria-label="Loading" />}>
        <Achievements />
      </Suspense>
    </Page>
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
