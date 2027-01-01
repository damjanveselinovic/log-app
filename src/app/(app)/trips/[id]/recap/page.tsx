import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LazyTripRecap, StoryPlaceholder } from "@/components/trips/LazyTripRecap";
import { getTrip, getTripRecap } from "@/lib/data/trips";
import { logicalDate } from "@/lib/dates";
import { tripStatus } from "@/lib/trips";

/*
 * A trip's recap, as a full-screen story. Built from the trip's days when it's
 * opened, so it's always current (and viewable any time once the trip starts).
 * ?from=today: closing goes back to Today instead of the trip.
 */

export default function TripRecapPage({ params, searchParams }: PageProps<"/trips/[id]/recap">) {
  return (
    <Suspense fallback={<StoryPlaceholder />}>
      <Recap params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Recap({
  params,
  searchParams,
}: {
  params: PageProps<"/trips/[id]/recap">["params"];
  searchParams: PageProps<"/trips/[id]/recap">["searchParams"];
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  await connection();
  const trip = /^\d+$/.test(id) ? await getTrip(Number(id)) : null;
  if (!trip) notFound();
  const today = logicalDate();
  if (tripStatus(trip, today) === "upcoming") redirect(`/trips/${trip.id}`);

  const recap = await getTripRecap(trip);
  return <LazyTripRecap recap={recap} today={today} closeHref={query.from === "today" ? "/" : `/trips/${trip.id}`} />;
}
