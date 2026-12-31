import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DaySkeleton, DayView } from "@/components/day/DayView";
import { Page } from "@/components/ui/Page";
import { isIsoDate, logicalDate } from "@/lib/dates";

export default function DayPage({ params }: PageProps<"/day/[date]">) {
  return (
    <Page>
      <Suspense fallback={<DaySkeleton />}>
        <PastDay params={params} />
      </Suspense>
    </Page>
  );
}

async function PastDay({ params }: { params: PageProps<"/day/[date]">["params"] }) {
  const { date } = await params;
  if (!isIsoDate(date)) notFound();

  await connection();
  const today = logicalDate();
  // Today lives at "/", and future days can't be edited.
  if (date >= today) redirect("/");

  return <DayView date={date} today={today} />;
}
