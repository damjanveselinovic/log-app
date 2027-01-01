"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LazyPhotoViewer as PhotoViewer } from "@/components/photos/LazyPhotoViewer";
import { ChevronLeftIcon, MapPinIcon } from "@/components/ui/icons";
import { calendarDayHref } from "@/components/viz/MonthGrid";
import { formatDayMonth } from "@/lib/dates";
import type { DayPhoto } from "@/lib/photos";
import { LazyPhotoMap } from "./LazyMap";

/** Full-screen photo map with floating controls, Maps-style. */
export function PhotoMapScreen({
  photos,
  withoutLocation,
  title,
  backHref,
  backLabel = "Back to Calendar",
  allHref,
}: {
  photos: DayPhoto[];
  withoutLocation: number;
  title: string;
  backHref: string;
  backLabel?: string;
  allHref: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<{ photos: DayPhoto[]; start: number } | null>(null);
  const glass = "bg-surface/80 shadow-card backdrop-blur-bar backdrop-saturate-150";
  const sameDay = open && open.photos.every((p) => p.date === open.photos[0].date) ? open.photos[0].date : null;

  return (
    <div
      className={`fixed inset-0 bg-bg ${
        photos.length === 0 || withoutLocation > 0
          ? "[--map-controls-bottom:calc(env(safe-area-inset-bottom)+var(--nav-height)+5.5rem)]"
          : "[--map-controls-bottom:calc(env(safe-area-inset-bottom)+var(--nav-height)+0.5rem)]"
      }`}
    >
      <LazyPhotoMap photos={photos} onOpen={(group, start) => setOpen({ photos: group, start })} className="absolute inset-0" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <Link
          href={backHref}
          aria-label={backLabel}
          className={`pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-full text-accent active:scale-95 ${glass}`}
        >
          <ChevronLeftIcon size={22} />
        </Link>
        <div className={`pointer-events-auto min-w-0 flex-1 rounded-[1.375rem] px-4 py-2 ${glass}`}>
          <h1 className="text-headline font-semibold break-words">{title}</h1>
          <p className="text-footnote text-label-2">
            {photos.length === 0 ? "No photos on the map" : `${photos.length} ${photos.length === 1 ? "photo" : "photos"}`}
          </p>
        </div>
        {allHref && (
          <Link
            href={allHref}
            className={`pointer-events-auto flex h-11 shrink-0 items-center rounded-full px-4 text-subhead font-semibold text-accent active:scale-95 ${glass}`}
          >
            All
          </Link>
        )}
      </div>

      {(photos.length === 0 || withoutLocation > 0) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3 pb-[calc(env(safe-area-inset-bottom)+var(--nav-height)+0.75rem)]">
          <p className={`pointer-events-auto mx-auto flex max-w-md items-start gap-2.5 rounded-2xl px-4 py-3 text-footnote text-label-2 ${glass}`}>
            <MapPinIcon size={18} className="mt-px shrink-0 text-label-3" />
            <span className="min-w-0 break-words">
              {withoutLocation > 0
                ? `${withoutLocation} ${withoutLocation === 1 ? "photo has" : "photos have"} no location yet. Open one from Today or the Calendar and tap Add Location.`
                : "Photos you add with a location will appear here."}
            </span>
          </p>
        </div>
      )}

      {open && (
        <PhotoViewer
          photos={open.photos}
          start={open.start}
          label={sameDay ? `Photos from ${formatDayMonth(sameDay)}` : "Photos here"}
          openHref={sameDay ? calendarDayHref(sameDay) : undefined}
          onClose={() => setOpen(null)}
          onPhotoChange={() => router.refresh()}
        />
      )}
    </div>
  );
}
