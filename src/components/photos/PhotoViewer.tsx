"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeftIcon, ChevronRightIcon, MapPinIcon, XIcon } from "@/components/ui/icons";
import { hasLocation, photoUrl, photoWhen, type DayPhoto } from "@/lib/photos";
import { LocationSheet } from "./LocationSheet";
import { ZoomableImage } from "./ZoomableImage";

/**
 * Full-screen photo viewer: swipe sideways between photos (scroll snap), pinch
 * or tap a photo to enlarge it, arrow keys and buttons on a laptop, Escape or ✕
 * to close. Focus returns to whatever opened it. Rendered into <body> (a portal),
 * so no animated or swipeable container it's opened from can box it in.
 * Shows when each photo was taken (an overlay, never drawn into the image) and
 * lets you add, move or remove its location.
 */
export function PhotoViewer({
  photos,
  start,
  label,
  onClose,
  openHref,
  onPhotoChange,
}: {
  photos: DayPhoto[];
  start: number;
  label: string;
  onClose: () => void;
  /** Optional link to the photos' day (calendar). */
  openHref?: string;
  /** A photo's location changed. Without it, the page's data is refreshed instead. */
  onPhotoChange?: (photo: DayPhoto) => void;
}) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [items, setItems] = useState(photos);
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const [editing, setEditing] = useState<DayPhoto | null>(null);
  const current = items[Math.min(index, items.length - 1)];
  const when = current ? photoWhen(current) : null;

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
    const next = Math.max(0, Math.min(items.length - 1, to));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white motion-safe:animate-fade"
      onKeyDown={(e) => {
        if (editing) return;
        if (e.key === "Escape") onClose();
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <p aria-live="polite" className="min-w-0 text-subhead break-words text-white/75 tabular-nums">
          {items.length > 1 ? `${index + 1} of ${items.length}` : label}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {openHref && (
            <Link
              href={openHref}
              prefetch={false}
              className="flex h-11 items-center rounded-full bg-white/15 px-4 text-subhead font-semibold transition active:scale-95"
            >
              Open day
            </Link>
          )}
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
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className={`relative flex min-h-0 flex-1 snap-x snap-mandatory overscroll-contain [scrollbar-width:none] ${zoomed ? "overflow-x-hidden" : "overflow-x-auto"}`}
      >
        {items.map((photo, i) => (
          <div key={photo.id} className="flex w-full shrink-0 snap-center items-center justify-center p-2">
            <ZoomableImage
              src={photoUrl(photo)}
              alt={`${label}, photo ${i + 1} of ${items.length}`}
              eager={Math.abs(i - start) <= 1}
              active={i === index}
              onZoomChange={setZoomed}
            />
          </div>
        ))}
      </div>

      {/* When and where: over the photo, out of the way while zoomed in. */}
      {current && (
        <div
          className={`pointer-events-none relative z-10 -mt-24 flex items-end justify-between gap-3 bg-linear-to-t from-black/55 to-transparent px-4 pt-10 pb-3 transition-opacity duration-200 ${zoomed ? "opacity-0" : "opacity-100"}`}
        >
          <p aria-live="polite" className="min-w-0 break-words [text-shadow:0_1px_3px_rgb(0_0_0/0.5)]">
            {when && (
              <>
                <span className="block text-subhead font-semibold">{when.date}</span>
                <span className="block text-footnote text-white/75">{when.detail}</span>
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => setEditing(current)}
            disabled={zoomed}
            aria-label={hasLocation(current) ? "Photo location: change or remove" : "Add a location to this photo"}
            className="pointer-events-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white/18 px-3.5 text-footnote font-semibold backdrop-blur-md transition active:scale-95"
          >
            <MapPinIcon size={16} strokeWidth={2.2} className={hasLocation(current) ? "fill-white/90 text-white" : undefined} />
            {hasLocation(current) ? "Location" : "Add Location"}
          </button>
        </div>
      )}

      {editing && (
        <LocationSheet
          ids={[editing.id]}
          mode="edit"
          current={hasLocation(editing) ? { lat: editing.lat, lng: editing.lng } : null}
          onClose={() => setEditing(null)}
          onSaved={(location) => {
            const updated = { ...editing, lat: location?.lat ?? null, lng: location?.lng ?? null };
            setItems((list) => list.map((p) => (p.id === updated.id ? updated : p)));
            if (onPhotoChange) onPhotoChange(updated);
            else router.refresh();
          }}
        />
      )}

      {items.length > 1 && (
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
            disabled={index === items.length - 1}
            onClick={() => go(index + 1)}
            className="flex size-11 items-center justify-center rounded-full bg-white/15 disabled:opacity-30"
          >
            <ChevronRightIcon size={20} />
          </button>
        </div>
      )}
      <div className="pb-[env(safe-area-inset-bottom)]" />
    </div>,
    document.body,
  );
}
