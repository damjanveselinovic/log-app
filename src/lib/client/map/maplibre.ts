import "maplibre-gl/dist/maplibre-gl.css";

/*
 * MapLibre GL (~280 KB gzipped) is only loaded when a map is opened: import
 * this module with `await import(...)`, never statically from a page.
 */

let loading: Promise<typeof import("maplibre-gl")> | null = null;

export function loadMaplibre() {
  loading ??= import("maplibre-gl").then((maplibre) => {
    // Served from public/ (scripts/copy-map-worker.mjs); the version keeps caches honest.
    maplibre.setWorkerUrl(`/vendor/maplibre-gl-worker.mjs?v=${maplibre.getVersion()}`);
    return maplibre;
  });
  return loading;
}

/**
 * The required map credits (OpenFreeMap, OpenMapTiles, OpenStreetMap) as a small
 * "i" button in the bottom-left corner that expands when tapped, instead of a
 * bar across the screen.
 */
export function addCompactAttribution(maplibre: typeof import("maplibre-gl"), map: import("maplibre-gl").Map) {
  map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-left");
  map.once("load", () => {
    map.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
  });
}
