"use client";

import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LocationArrowIcon } from "@/components/ui/icons";
import "./photo-map.css";
import { currentPosition, lastPlace } from "@/lib/client/photo-location";
import type { PhotoLocation } from "@/lib/photos";

const BELGRADE: PhotoLocation = { lat: 44.8176, lng: 20.4633 };

/**
 * Full-screen place picker: move the map so the pin sits on the place, then
 * Done. Starts at `initial`, else the last place you chose, else Belgrade.
 */
export default function MapPicker({
  initial,
  title = "Choose Location",
  onPick,
  onCancel,
}: {
  initial?: PhotoLocation | null;
  title?: string;
  onPick: (location: PhotoLocation) => void;
  onCancel: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [moving, setMoving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;
    const start = initial ?? lastPlace();
    void (async () => {
      try {
        const [{ addCompactAttribution, loadMaplibre }, { currentMapTheme, mapStyle }] = await Promise.all([
          import("@/lib/client/map/maplibre"),
          import("@/lib/client/map/style"),
        ]);
        const maplibre = await loadMaplibre();
        if (cancelled) return;
        const at = start ?? BELGRADE;
        map = new maplibre.Map({
          container: el,
          style: mapStyle(currentMapTheme()),
          center: [at.lng, at.lat],
          zoom: start ? 15 : 11,
          maxZoom: 19,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
        map.touchZoomRotate.disableRotation();
        addCompactAttribution(maplibre, map);
        map.on("movestart", () => setMoving(true));
        map.on("moveend", () => setMoving(false));
        map.once("load", () => setReady(true));
        mapRef.current = map;
      } catch {
        if (!cancelled) setError("The map couldn't load. Check your connection.");
      }
    })();
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
    // The start point is read once, when the picker opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Escape cancels; the page behind doesn't scroll.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = overflow;
    };
  }, [onCancel]);

  const locate = async () => {
    setError(null);
    setLocating(true);
    try {
      const here = await currentPosition();
      mapRef.current?.flyTo({ center: [here.lng, here.lat], zoom: 16, duration: 600 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't find your location.");
    } finally {
      setLocating(false);
    }
  };

  const done = () => {
    const center = mapRef.current?.getCenter();
    if (center) onPick({ lat: center.lat, lng: center.wrap().lng });
  };

  const bar = "flex h-11 items-center rounded-full bg-surface/85 px-4 text-body font-semibold shadow-card backdrop-blur-bar";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[70] bg-bg [--map-controls-bottom:calc(env(safe-area-inset-bottom)+6.25rem)] motion-safe:animate-fade"
    >
      {/* MapLibre makes its container position: relative, so it gets a positioned wrapper. */}
      <div className="absolute inset-0">
        <div ref={container} className="size-full" />
      </div>

      {/* The pin, fixed in the middle; its tip marks the spot. Lifts while the map moves. */}
      <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full">
        <svg
          width="38"
          height="50"
          viewBox="0 0 38 50"
          className={`drop-shadow-[0_4px_6px_rgb(0_0_0/0.35)] transition-transform duration-150 ${moving ? "-translate-y-2" : ""}`}
        >
          <path d="M19 49C19 49 3 30.5 3 18a16 16 0 0 1 32 0c0 12.5-16 31-16 31z" fill="#ff3b30" stroke="#fff" strokeWidth="2.5" />
          <circle cx="19" cy="18" r="6" fill="#fff" />
        </svg>
      </div>
      <span
        aria-hidden
        className={`pointer-events-none absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/35 blur-[1px] transition-opacity ${moving ? "opacity-100" : "opacity-60"}`}
      />

      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <button type="button" onClick={onCancel} className={`${bar} text-accent active:opacity-70`}>
          Cancel
        </button>
        <p className="min-w-0 truncate rounded-full bg-surface/85 px-3 py-1.5 text-subhead font-semibold shadow-card backdrop-blur-bar">
          {title}
        </p>
        <button
          type="button"
          onClick={done}
          disabled={!ready}
          className={`${bar} bg-accent! text-accent-contrast active:opacity-80 disabled:opacity-50`}
        >
          Done
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-end gap-3 px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <button
          type="button"
          onClick={() => void locate()}
          disabled={locating}
          aria-label="Go to my location"
          className="flex size-12 items-center justify-center rounded-full bg-surface/90 text-accent shadow-card backdrop-blur-bar active:scale-95 disabled:opacity-60"
        >
          <LocationArrowIcon size={22} className={locating ? "animate-pulse" : undefined} />
        </button>
        <p className="self-stretch rounded-2xl bg-surface/90 px-4 py-3 text-center text-footnote text-label-2 shadow-card backdrop-blur-bar">
          {error ?? "Move the map to put the pin on the place. Pinch to zoom."}
        </p>
      </div>
    </div>,
    document.body,
  );
}
