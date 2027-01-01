import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { ChevronRightIcon, PlaneIcon, PlusIcon } from "@/components/ui/icons";
import { Page, PageHeader } from "@/components/ui/Page";
import { cx } from "@/lib/cx";
import { getTrips } from "@/lib/data/trips";
import { diffDays, logicalDate } from "@/lib/dates";
import { formatRate, formatTripDates, formatTripLength, tripDayNumber, tripLength, tripStatus, type Trip } from "@/lib/trips";

export default function TripsPage() {
  return (
    <Page>
      <PageHeader
        title="Trips"
        back={{ href: "/calendar", label: "Calendar" }}
        action={
          <Link
            href="/trips/new"
            aria-label="New Trip"
            className="flex size-10 items-center justify-center rounded-full bg-fill text-accent active:scale-90"
          >
            <PlusIcon size={20} />
          </Link>
        }
      />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="h-40 animate-fade rounded-card bg-surface" />}>
        <TripList />
      </Suspense>
    </Page>
  );
}

async function TripList() {
  await connection();
  const today = logicalDate();
  const trips = await getTrips();

  if (!trips.length) {
    return (
      <Section footer="Its days are marked in the Calendar, money on them is entered in euros, and when it ends you get a recap.">
        <Card className="flex flex-col items-center px-6 py-8 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-accent/15 text-accent">
            <PlaneIcon size={28} />
          </span>
          <p className="mt-3 text-headline font-semibold">No trips yet</p>
          <p className="mt-1 text-subhead text-label-2">Add one now, even months ahead.</p>
          <Link href="/trips/new" className={buttonClasses({ className: "mt-5" })}>
            New Trip
          </Link>
        </Card>
      </Section>
    );
  }

  const current = trips.filter((t) => tripStatus(t, today) === "current");
  // Soonest first for upcoming; latest first for past.
  const upcoming = trips.filter((t) => tripStatus(t, today) === "upcoming").reverse();
  const past = trips.filter((t) => tripStatus(t, today) === "past");

  return (
    <>
      {[
        { title: "Now", list: current },
        { title: "Upcoming", list: upcoming },
        { title: "Past", list: past },
      ].map(
        ({ title, list }) =>
          list.length > 0 && (
            <Section key={title} title={title}>
              <Card divided>
                {list.map((trip) => (
                  <TripRow key={trip.id} trip={trip} today={today} />
                ))}
              </Card>
            </Section>
          ),
      )}
    </>
  );
}

function TripRow({ trip, today }: { trip: Trip; today: string }) {
  const status = tripStatus(trip, today);
  const until = diffDays(today, trip.startDate);
  const detail = [
    formatTripDates(trip, today),
    status === "current"
      ? `Day ${tripDayNumber(trip, today)} of ${tripLength(trip)}`
      : status === "upcoming"
        ? until === 1
          ? "Tomorrow"
          : `In ${until} days`
        : formatTripLength(trip),
  ].join(" · ");

  return (
    <Link href={`/trips/${trip.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2.5 active:bg-fill">
      <span
        className={cx(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          status === "current" ? "bg-accent text-accent-contrast" : "bg-fill text-accent",
        )}
      >
        <PlaneIcon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-medium break-words">{trip.name}</span>
        <span className="block text-footnote break-words text-label-2">{detail}</span>
        {trip.eurRate !== null && (
          <span className="block text-footnote break-words text-label-3">{formatRate(trip.eurRate)}</span>
        )}
      </span>
      <ChevronRightIcon size={18} className="shrink-0 text-label-3" />
    </Link>
  );
}
