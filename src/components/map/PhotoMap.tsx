"use client";

import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { hasLocation, photoUrl, type DayPhoto } from "@/lib/photos";
import "./photo-map.css";

/*
 * The photo map: photo thumbnails as pins, grouped into clusters that split as
 * you zoom in (Photos-app style: the cluster shows its first photo and a count).
 * Tap a pin to open its photos; tap a cluster to zoom into it, or, once you
 * can't zoom further (photos taken at the same spot), to open them all.
 * MapLibre is loaded on demand (see LazyPhotoMap).
 */

const SOURCE = "photos";
const MAX_ZOOM = 18;

type Props = {
  photos: DayPhoto[];
  onOpen: (photos: DayPhoto[], start: number) => void;
  className?: string;
};

type Feature = GeoJSON.Feature<GeoJSON.Point, { i: number }>;

function toGeoJson(photos: DayPhoto[]): GeoJSON.FeatureCollection<GeoJSON.Point, { i: number }> {
  return {
    type: "FeatureCollection",
    features: photos.flatMap((p, i): Feature[] =>
      hasLocation(p) ? [{ type: "Feature", geometry: { type: "Point", coordinates: [p.lng, p.lat] }, properties: { i } }] : [],
    ),
  };
}

export default function PhotoMap({ photos, onOpen, className }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const photosRef = useRef(photos);
  const onOpenRef = useRef(onOpen);
  const [failed, setFailed] = useState(false);
  // Pins on the map now, and every pin made so far (by cluster id or photo index).
  const markers = useRef({ shown: new Map<string, Marker>(), cache: new Map<string, Marker>() });

  useEffect(() => {
    photosRef.current = photos;
    onOpenRef.current = onOpen;
  });

  // Create the map once.
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;
    let themeObserver: MutationObserver | null = null;
    const { shown, cache } = markers.current;

    void (async () => {
      try {
        const [{ addCompactAttribution, loadMaplibre }, { currentMapTheme, mapStyle }] = await Promise.all([
          import("@/lib/client/map/maplibre"),
          import("@/lib/client/map/style"),
        ]);
        const maplibre = await loadMaplibre();
        if (cancelled) return;

        const located = photosRef.current.filter(hasLocation);
        map = new maplibre.Map({
          container: el,
          style: mapStyle(currentMapTheme()),
          center: located.length ? [located[0].lng, located[0].lat] : [20.4633, 44.8176],
          zoom: located.length ? 12 : 4,
          maxZoom: MAX_ZOOM,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          fadeDuration: 150,
        });
        map.touchZoomRotate.disableRotation();
        addCompactAttribution(maplibre, map);
        map.keyboard.disableRotation();
        mapRef.current = map;
        fit(map, photosRef.current, false);

        // Follow the app's light/dark theme, keeping the photo source.
        themeObserver = new MutationObserver(() => {
          map?.setStyle(mapStyle(currentMapTheme()), {
            transformStyle: (previous, next) => ({
              ...next,
              sources: { ...next.sources, ...(previous?.sources[SOURCE] && { [SOURCE]: previous.sources[SOURCE] }) },
              layers: [...next.layers, ...(previous?.layers.filter((l) => l.id.startsWith(SOURCE)) ?? [])],
            }),
          });
        });
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

        map.on("load", () => {
          if (!map) return;
          map.addSource(SOURCE, {
            type: "geojson",
            data: toGeoJson(photosRef.current),
            cluster: true,
            clusterRadius: 52,
            clusterMaxZoom: MAX_ZOOM,
            // The cluster's cover: its earliest photo.
            clusterProperties: { first: ["min", ["get", "i"]] },
          });
          // Invisible layer so the source's features are rendered (and queryable) at every zoom.
          map.addLayer({ id: `${SOURCE}-points`, type: "circle", source: SOURCE, paint: { "circle-radius": 0, "circle-opacity": 0 } });
        });

        const update = () => {
          if (!map || !map.getSource(SOURCE) || !map.isSourceLoaded(SOURCE)) return;
          const next = new Set<string>();
          for (const f of map.querySourceFeatures(SOURCE)) {
            const props = f.properties as { cluster?: boolean; cluster_id?: number; point_count?: number; first?: number; i?: number };
            const key = props.cluster ? `c${props.cluster_id}` : `p${props.i}`;
            if (next.has(key)) continue;
            next.add(key);
            let marker = cache.get(key);
            if (!marker) {
              const index = props.cluster ? (props.first ?? 0) : (props.i ?? 0);
              const photo = photosRef.current[index];
              if (!photo) continue;
              const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
              const node = pinElement(photo, props.cluster ? (props.point_count ?? 0) : 1);
              node.addEventListener("click", (event) => {
                event.stopPropagation();
                void openPin(props);
              });
              marker = new maplibre.Marker({ element: node, anchor: "bottom" }).setLngLat(coords);
              cache.set(key, marker);
            }
            if (!shown.has(key)) {
              marker.addTo(map);
              shown.set(key, marker);
            }
          }
          for (const [key, marker] of shown) {
            if (!next.has(key)) {
              marker.remove();
              shown.delete(key);
            }
          }
        };

        const openPin = async (props: { cluster?: boolean; cluster_id?: number; point_count?: number; i?: number }) => {
          if (!map) return;
          const all = photosRef.current;
          if (!props.cluster) {
            const photo = all[props.i ?? -1];
            if (photo) onOpenRef.current([photo], 0);
            return;
          }
          const source = map.getSource<GeoJSONSource>(SOURCE);
          if (!source || props.cluster_id === undefined) return;
          const zoom = await source.getClusterExpansionZoom(props.cluster_id);
          const leaves = await source.getClusterLeaves(props.cluster_id, props.point_count ?? 100, 0);
          const indices = leaves.map((l) => (l.properties as { i: number }).i).sort((a, b) => a - b);
          const group = indices.map((i) => all[i]).filter(Boolean);
          if (zoom <= MAX_ZOOM && zoom > map.getZoom() + 0.25) {
            // Zoom in to where the cluster splits, framing its photos.
            const bounds = new maplibre.LngLatBounds();
            for (const p of group) if (hasLocation(p)) bounds.extend([p.lng, p.lat]);
            map.fitBounds(bounds, { padding: 90, maxZoom: zoom, duration: reducedMotion() ? 0 : 450 });
          } else {
            onOpenRef.current(group, 0);
          }
        };

        map.on("render", update);
        map.on("error", (e) => console.warn("[map]", e.error?.message ?? e));
      } catch (err) {
        console.error("[map] failed to load", err);
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      themeObserver?.disconnect();
      shown.clear();
      cache.clear();
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  // New photo data (e.g. a location was edited): update the pins without recreating the map.
  useEffect(() => {
    const map = mapRef.current;
    const source = map?.getSource<GeoJSONSource>(SOURCE);
    if (!map || !source) return;
    // Pins are cached by cluster id / photo index, which the new data may change: start fresh.
    const { shown, cache } = markers.current;
    for (const marker of shown.values()) marker.remove();
    shown.clear();
    cache.clear();
    void source.setData(toGeoJson(photos));
  }, [photos]);

  return (
    <div className={className}>
      <div ref={container} className="size-full" />
      {failed && (
        <p role="alert" className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-subhead text-label-2">
          The map couldn&apos;t load. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

/** Frame every located photo. */
function fit(map: MapLibreMap, photos: DayPhoto[], animate: boolean) {
  const located = photos.filter(hasLocation);
  if (located.length === 0) return;
  if (located.length === 1) {
    map.jumpTo({ center: [located[0].lng, located[0].lat], zoom: 14 });
    return;
  }
  let [west, south, east, north] = [180, 90, -180, -90];
  for (const p of located) {
    west = Math.min(west, p.lng);
    east = Math.max(east, p.lng);
    south = Math.min(south, p.lat);
    north = Math.max(north, p.lat);
  }
  map.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    { padding: { top: 120, bottom: 140, left: 60, right: 60 }, maxZoom: 15, animate },
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A photo pin: a rounded thumbnail in a white frame with a little pointer, plus a count for clusters. */
function pinElement(photo: DayPhoto, count: number): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "photo-pin";
  button.setAttribute("aria-label", count > 1 ? `${count} photos here` : "Photo here");
  const img = document.createElement("img");
  img.src = photoUrl(photo, "thumb");
  img.alt = "";
  img.decoding = "async";
  img.draggable = false;
  button.append(img);
  if (count > 1) {
    const badge = document.createElement("span");
    badge.className = "photo-pin-count";
    badge.textContent = count > 999 ? "999+" : String(count);
    button.append(badge);
  }
  return button;
}
