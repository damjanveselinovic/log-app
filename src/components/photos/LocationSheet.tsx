"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LazyMapPicker } from "@/components/map/LazyMap";
import { currentPosition, savePhotoLocation } from "@/lib/client/photo-location";
import { cx } from "@/lib/cx";
import type { PhotoLocation } from "@/lib/photos";

/**
 * Asks where photos were taken, as an iOS-style action sheet:
 * - mode "missing": after adding photos that have no location (one answer for the whole batch)
 * - mode "edit": change or remove the location of one existing photo
 * Saves through the API and reports the result with `onSaved` (null = removed).
 */
export function LocationSheet({
  ids,
  mode,
  current,
  onSaved,
  onClose,
}: {
  ids: number[];
  mode: "missing" | "edit";
  current?: PhotoLocation | null;
  onSaved: (location: PhotoLocation | null) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<null | "device" | "map" | "remove">(null);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [closing, setClosing] = useState(false);
  const firstButton = useRef<HTMLButtonElement>(null);
  const count = ids.length;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    firstButton.current?.focus();
    return () => opener?.focus?.();
  }, []);

  const close = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onClose();
    else setClosing(true);
  };

  const save = async (location: PhotoLocation | null, source: "device" | "map", kind: "device" | "map" | "remove") => {
    setBusy(kind);
    setError(null);
    try {
      const saved = await savePhotoLocation(ids, location, source);
      onSaved(saved);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the location.");
    } finally {
      setBusy(null);
    }
  };

  const pickCurrent = async () => {
    setBusy("device");
    setError(null);
    try {
      const here = await currentPosition();
      await save(here, "device", "device");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't find your location.");
      setBusy(null);
    }
  };

  const photos = count === 1 ? "this photo" : `these ${count} photos`;
  const title = mode === "missing" ? (count === 1 ? "Add a location?" : `Add a location to ${count} photos?`) : "Photo location";
  const message =
    mode === "missing"
      ? `${count === 1 ? "This photo has" : "These photos have"} no location. iPhone often removes it when photos are added from a web page (in the photo picker, Options → Location keeps it).`
      : current
        ? "Move it, or remove it."
        : `Where was ${photos} taken?`;

  const row =
    "flex min-h-14 w-full items-center justify-center px-4 py-3 text-center text-[1.0625rem] transition-colors active:bg-fill disabled:opacity-50";

  return (
    <>
      {createPortal(
        <div
          className="fixed inset-0 z-[60] flex flex-col justify-end"
          onKeyDown={(e) => e.key === "Escape" && close()}
        >
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={close}
            className={cx("absolute inset-0 bg-black/40", closing ? "animate-backdrop-out" : "animate-backdrop-in")}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-sheet-title"
            onAnimationEnd={(e) => closing && e.target === e.currentTarget && onClose()}
            className={cx(
              "relative mx-auto w-full max-w-lg space-y-2 px-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] will-change-transform",
              closing ? "animate-dialog-out" : "animate-dialog-in",
            )}
          >
            <div className="divide-y divide-separator overflow-hidden rounded-[0.875rem] bg-surface-2/95 backdrop-blur-bar">
              <div className="px-5 py-3.5 text-center">
                <p id="location-sheet-title" className="text-footnote font-semibold text-label-2">
                  {title}
                </p>
                <p className="mt-1 text-footnote text-label-2">{message}</p>
                {error && (
                  <p role="alert" className="mt-2 text-footnote text-danger">
                    {error}
                  </p>
                )}
              </div>
              <button ref={firstButton} type="button" disabled={busy !== null} onClick={() => void pickCurrent()} className={cx(row, "text-accent")}>
                {busy === "device" ? "Finding your location…" : "Use Current Location"}
              </button>
              <button type="button" disabled={busy !== null} onClick={() => setPicking(true)} className={cx(row, "text-accent")}>
                {busy === "map" ? "Saving…" : current ? "Move on Map" : "Choose on Map"}
              </button>
              {mode === "edit" && current && (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void save(null, "map", "remove")}
                  className={cx(row, "text-danger")}
                >
                  {busy === "remove" ? "Removing…" : "Remove Location"}
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={close}
              className={cx(row, "rounded-[0.875rem] bg-surface-2 font-semibold text-accent")}
            >
              {mode === "missing" ? "Skip" : "Cancel"}
            </button>
          </div>
        </div>,
        document.body,
      )}
      {picking && (
        <LazyMapPicker
          initial={current}
          title={count > 1 ? `Location of ${count} photos` : "Choose Location"}
          onCancel={() => setPicking(false)}
          onPick={(location) => {
            setPicking(false);
            void save(location, "map", "map");
          }}
        />
      )}
    </>
  );
}
