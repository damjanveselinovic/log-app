import { connection } from "next/server";
import { Suspense } from "react";
import { TripForm } from "@/components/trips/TripForm";
import { Page, PageHeader } from "@/components/ui/Page";
import { getTrips } from "@/lib/data/trips";
import { logicalDate } from "@/lib/dates";

export default function NewTripPage() {
  return (
    <Page>
      <PageHeader title="New Trip" back={{ href: "/trips", label: "Trips" }} />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="h-96 animate-fade rounded-card bg-surface" />}>
        <NewTrip />
      </Suspense>
    </Page>
  );
}

async function NewTrip() {
  await connection();
  // The rate of the latest trip that had one: usually still about right.
  const latestRate = (await getTrips()).find((t) => t.eurRate !== null)?.eurRate ?? null;
  return <TripForm today={logicalDate()} suggestedRate={latestRate} />;
}
