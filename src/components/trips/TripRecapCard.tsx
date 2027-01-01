"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { PlayIcon, XIcon } from "@/components/ui/icons";
import { formatTripDates, type Trip } from "@/lib/trips";

/*
 * "Your Paris Recap is ready": on Today for a week after a trip ends, until
 * it's watched or dismissed (remembered on this device).
 */

const KEY = "log:recaps-seen";
const listeners = new Set<() => void>();

function seenIds(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

/** Marks a trip's recap as seen, so Today stops offering it. */
export function markRecapSeen(id: number) {
  try {
    const ids = new Set(seenIds().split(",").filter(Boolean));
    ids.add(String(id));
    localStorage.setItem(KEY, [...ids].slice(-50).join(","));
  } catch {
    // Private mode: the card just stays until the week is over.
  }
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function TripRecapCards({ trips, today }: { trips: Trip[]; today: string }) {
  // On the server (and the first paint) nothing is seen yet; "*" hides every card until then.
  const seen = useSyncExternalStore(subscribe, seenIds, () => "*");
  const ids = new Set(seen.split(","));
  const fresh = seen === "*" ? [] : trips.filter((t) => !ids.has(String(t.id)));
  if (!fresh.length) return null;

  return (
    <div className="mb-8 space-y-3">
      {fresh.map((trip) => (
        <div
          key={trip.id}
          className="relative animate-enter overflow-hidden rounded-card bg-[image:var(--gradient-recap)] text-white shadow-card"
        >
          <Link
            href={`/trips/${trip.id}/recap?from=today`}
            onClick={() => markRecapSeen(trip.id)}
            className="flex min-h-20 items-center gap-4 py-4 pr-14 pl-4 active:opacity-80"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/25 backdrop-blur">
              <PlayIcon size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-footnote font-semibold tracking-wide uppercase opacity-85">
                Your recap is ready
              </span>
              <span className="block text-title font-bold break-words">{trip.name} Recap</span>
              <span className="block text-subhead opacity-85">{formatTripDates(trip, today)}</span>
            </span>
          </Link>
          <button
            type="button"
            aria-label={`Dismiss ${trip.name} Recap`}
            onClick={() => markRecapSeen(trip.id)}
            className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full text-white/85 active:bg-white/15"
          >
            <XIcon size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}
