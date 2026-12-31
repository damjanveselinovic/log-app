import { connection } from "next/server";
import { Suspense } from "react";
import { DaySkeleton, DayView } from "@/components/day/DayView";
import { Page } from "@/components/ui/Page";
import { logicalDate } from "@/lib/dates";

export default function TodayPage() {
  return (
    <Page>
      <Suspense fallback={<DaySkeleton />}>
        <Today />
      </Suspense>
    </Page>
  );
}

async function Today() {
  await connection();
  const today = logicalDate();
  return <DayView date={today} today={today} />;
}
