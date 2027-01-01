import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TripForm } from "@/components/trips/TripForm";
import { Card, Section } from "@/components/ui/Card";
import { ChevronRightIcon, MapIcon, PlaneIcon, PlayIcon } from "@/components/ui/icons";
import { Page, PageHeader } from "@/components/ui/Page";
import { getTrip } from "@/lib/data/trips";
import { diffDays, logicalDate } from "@/lib/dates";
import { formatTripDates, formatTripLength, tripDayNumber, tripLength, tripStatus } from "@/lib/trips";

export default function TripPage({ params }: PageProps<"/trips/[id]">) {
  return (
    <Page>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="mt-24 h-96 animate-fade rounded-card bg-surface" />}>
        <TripDetail params={params} />
      </Suspense>
    </Page>
  );
}

async function TripDetail({ params }: { params: PageProps<"/trips/[id]">["params"] }) {
  const { id } = await params;
  await connection();
  const trip = /^\d+$/.test(id) ? await getTrip(Number(id)) : null;
  if (!trip) notFound();

  const today = logicalDate();
  const status = tripStatus(trip, today);
  const until = diffDays(today, trip.startDate);

  return (
    <>
      <PageHeader
        title={trip.name}
        overline={`${formatTripDates(trip, today)} · ${formatTripLength(trip)}`}
        back={{ href: "/trips", label: "Trips" }}
      />

      {status === "upcoming" ? (
        <Section footer="Its days are already marked in the Calendar. The recap starts once the trip does.">
          <Card className="flex items-center gap-3 px-4 py-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
              <PlaneIcon size={20} />
            </span>
            <span className="min-w-0 flex-1 text-body font-medium">
              {until === 1 ? "Starts tomorrow" : `Starts in ${until} days`}
            </span>
          </Card>
        </Section>
      ) : (
        <Section>
          <Link
            href={`/trips/${trip.id}/recap`}
            className="flex min-h-24 items-center gap-4 rounded-card bg-[image:var(--gradient-recap)] p-4 text-white shadow-card transition active:scale-[0.98]"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/25">
              <PlayIcon size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-title font-bold break-words">
                {status === "current" ? "Recap So Far" : `${trip.name} Recap`}
              </span>
              <span className="block text-subhead opacity-90">
                {status === "current"
                  ? `Day ${tripDayNumber(trip, today)} of ${tripLength(trip)} · the full recap comes when it ends`
                  : "Steps, photos, places, people, mood and money"}
              </span>
            </span>
            <ChevronRightIcon size={20} className="shrink-0 opacity-80" />
          </Link>
          <Card className="mt-3">
            <Link href={`/map?trip=${trip.id}`} className="flex min-h-13 items-center gap-3 px-4 py-2 active:bg-fill">
              <MapIcon size={20} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 text-body">Photos on the Map</span>
              <ChevronRightIcon size={18} className="shrink-0 text-label-3" />
            </Link>
          </Card>
        </Section>
      )}

      <TripForm trip={trip} today={today} />
    </>
  );
}
