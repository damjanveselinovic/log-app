import Link from "next/link";
import { PlaneIcon } from "@/components/ui/icons";
import { formatTripDates, type Trip } from "@/lib/trips";

/** The trips in the calendar's period, as links: "✈ Paris · 12 – 16 Mar". */
export function TripChips({ trips, today }: { trips: Trip[]; today: string }) {
  if (!trips.length) return null;
  return (
    <ul aria-label="Trips" className="mb-5 flex animate-enter flex-wrap gap-2">
      {trips.map((trip) => (
        <li key={trip.id} className="max-w-full">
          <Link
            href={`/trips/${trip.id}`}
            className="flex min-h-9 max-w-full items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1.5 text-subhead font-medium text-accent active:opacity-60"
          >
            <PlaneIcon size={15} className="shrink-0" />
            <span className="min-w-0 break-words">
              {trip.name} <span className="font-normal opacity-80">· {formatTripDates(trip, today)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
