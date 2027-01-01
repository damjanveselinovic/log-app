"use client";

import { useState } from "react";
import { cx } from "@/lib/cx";
import { photoUrl, type DayPhoto } from "@/lib/photos";
import { LazyPhotoViewer as PhotoViewer } from "./LazyPhotoViewer";

/** Square thumbnails; tapping one opens the full-screen viewer. Read-only. */
export function PhotoGrid({ photos, label, className }: { photos: DayPhoto[]; label: string; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (photos.length === 0) return null;

  return (
    <>
      <ul className={cx("grid grid-cols-3 gap-1.5 sm:grid-cols-4", className)}>
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo ${i + 1} of ${photos.length}`}
              className="block aspect-square w-full overflow-hidden rounded-[0.625rem] bg-fill transition active:scale-[0.97]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(photo, "thumb")} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <PhotoViewer photos={photos} start={open} label={label} onClose={() => setOpen(null)} />}
    </>
  );
}
