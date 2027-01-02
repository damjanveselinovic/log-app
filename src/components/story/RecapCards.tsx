"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { PlayIcon, XIcon } from "@/components/ui/icons";

/*
 * "Your recap is ready" cards on Today (a trip that just ended, last month's or
 * last year's Wrapped), until watched or dismissed (remembered on this device).
 */

export type RecapOffer = {
  /** Remembered when seen: a trip's id ("12") or "wrapped:2026-12". */
  key: string;
  href: string;
  kicker: string;
  title: string;
  subtitle: string;
};

const KEY = "log:recaps-seen";
const listeners = new Set<() => void>();

function seenKeys(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

/** Marks a recap as seen, so Today stops offering it. */
export function markRecapSeen(key: string | number) {
  try {
    const keys = new Set(seenKeys().split(",").filter(Boolean));
    keys.add(String(key));
    localStorage.setItem(KEY, [...keys].slice(-50).join(","));
  } catch {
    // Private mode: the card just stays until its week is over.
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

export function RecapCards({ offers }: { offers: RecapOffer[] }) {
  // On the server (and the first paint) nothing is known yet; "*" hides every card until then.
  const seen = useSyncExternalStore(subscribe, seenKeys, () => "*");
  const keys = new Set(seen.split(","));
  const fresh = seen === "*" ? [] : offers.filter((o) => !keys.has(o.key));
  if (!fresh.length) return null;

  return (
    <div className="mb-8 space-y-3">
      {fresh.map((offer) => (
        <div
          key={offer.key}
          className="relative animate-enter overflow-hidden rounded-card bg-[image:var(--gradient-recap)] text-white shadow-card"
        >
          <Link
            href={offer.href}
            onClick={() => markRecapSeen(offer.key)}
            className="flex min-h-20 items-center gap-4 py-4 pr-14 pl-4 active:opacity-80"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/25 backdrop-blur">
              <PlayIcon size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-footnote font-semibold tracking-wide uppercase opacity-85">{offer.kicker}</span>
              <span className="block text-title font-bold break-words">{offer.title}</span>
              <span className="block text-subhead opacity-85">{offer.subtitle}</span>
            </span>
          </Link>
          <button
            type="button"
            aria-label={`Dismiss ${offer.title}`}
            onClick={() => markRecapSeen(offer.key)}
            className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full text-white/85 active:bg-white/15"
          >
            <XIcon size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}
