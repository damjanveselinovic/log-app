"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "@/components/ui/icons";
import { photoUrl, type DayPhoto } from "@/lib/photos";

/**
 * Full-screen photo viewer: swipe sideways between photos (scroll snap),
 * arrow keys and buttons on a laptop, Escape or ✕ to close. Focus returns
 * to whatever opened it.
 */
export function PhotoViewer({
  photos,
  start,
  label,
  onClose,
}: {
  photos: DayPhoto[];
  start: number;
  label: string;
  onClose: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(start);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const el = scroller.current;
    if (el) el.scrollTo({ left: start * el.clientWidth, behavior: "instant" });
    closeButton.current?.focus();
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = overflow;
      opener?.focus();
    };
  }, [start]);

  const go = (to: number) => {
    const el = scroller.current;
    if (!el) return;
    const next = Math.max(0, Math.min(photos.length - 1, to));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white motion-safe:animate-fade"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <p aria-live="polite" className="text-subhead text-white/75 tabular-nums">
          {photos.length > 1 ? `${index + 1} of ${photos.length}` : label}
        </p>
        <button
          ref={closeButton}
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex size-11 items-center justify-center rounded-full bg-white/15 transition active:scale-90"
        >
          <XIcon size={20} />
        </button>
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none]"
      >
        {photos.map((photo, i) => (
          <div key={photo.id} className="flex w-full shrink-0 snap-center items-center justify-center p-2">
            {/* Authenticated, never-changing URL: no next/image optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl(photo)}
              alt={`${label}, photo ${i + 1} of ${photos.length}`}
              loading={Math.abs(i - start) <= 1 ? "eager" : "lazy"}
              className="max-h-full max-w-full rounded-control object-contain"
            />
          </div>
        ))}
      </div>

      {photos.length > 1 && (
        <div className="hidden justify-center gap-3 pb-6 [@media(pointer:fine)]:flex">
          <button
            type="button"
            aria-label="Previous photo"
            disabled={index === 0}
            onClick={() => go(index - 1)}
            className="flex size-11 items-center justify-center rounded-full bg-white/15 disabled:opacity-30"
          >
            <ChevronLeftIcon size={20} />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            disabled={index === photos.length - 1}
            onClick={() => go(index + 1)}
            className="flex size-11 items-center justify-center rounded-full bg-white/15 disabled:opacity-30"
          >
            <ChevronRightIcon size={20} />
          </button>
        </div>
      )}
      <div className="pb-[env(safe-area-inset-bottom)]" />
    </div>
  );
}
