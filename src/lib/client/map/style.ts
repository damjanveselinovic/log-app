import type { StyleSpecification } from "maplibre-gl";

/*
 * A clean, Apple-Maps-like map style on OpenFreeMap's free vector tiles
 * (OpenMapTiles schema, no API key): warm paper land, soft blue water, gentle
 * green parks, white streets, yellow highways, quiet labels, no clutter (no
 * shops, no icons). A light and a dark variant, chosen with the app theme.
 */

export type MapTheme = "light" | "dark";

const PALETTES = {
  light: {
    land: "#f5f3ee",
    residential: "#efece6",
    park: "#cfe8bc",
    wood: "#d6ebc8",
    grass: "#e0efd3",
    sand: "#f2ead5",
    ice: "#f4f8fb",
    water: "#a7d3f2",
    waterLabel: "#3f7fb8",
    building: "#e8e4dc",
    buildingOutline: "#dcd7cd",
    minor: "#ffffff",
    minorCasing: "#e3dfd6",
    major: "#ffffff",
    majorCasing: "#d8d2c5",
    highway: "#f9cf6f",
    highwayCasing: "#e6ac45",
    path: "#d6d1c6",
    rail: "#cfcac1",
    runway: "#e4e1da",
    border: "#b5aec2",
    borderState: "#d0cadb",
    label: "#2c2c30",
    labelSoft: "#6e6e73",
    halo: "rgba(255,255,255,0.92)",
  },
  dark: {
    land: "#1f1f22",
    residential: "#232327",
    park: "#1d3325",
    wood: "#1e2f23",
    grass: "#212c22",
    sand: "#2a2823",
    ice: "#2a2d31",
    water: "#15283d",
    waterLabel: "#6f9fd4",
    building: "#2b2b2f",
    buildingOutline: "#343439",
    minor: "#38383c",
    minorCasing: "#2a2a2e",
    major: "#48484d",
    majorCasing: "#2f2f33",
    highway: "#8c6d36",
    highwayCasing: "#6d5328",
    path: "#3a3a3e",
    rail: "#3d3d42",
    runway: "#333337",
    border: "#6b6478",
    borderState: "#4a4553",
    label: "#ececf1",
    labelSoft: "#a1a1a8",
    halo: "rgba(28,28,30,0.92)",
  },
} as const;

const SOURCE = "openmaptiles";
const FONT_REGULAR = ["Noto Sans Regular"];
const FONT_BOLD = ["Noto Sans Bold"];
const FONT_ITALIC = ["Noto Sans Italic"];
const NAME = ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]];

const line = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
const polygon = ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false];
const roadClass = (classes: string[]) => ["all", line, ["match", ["get", "class"], classes, true, false]];
/** Line width that grows with zoom, Apple-style (thin when far, generous when close). */
const width = (stops: [number, number][]) => ["interpolate", ["exponential", 1.5], ["zoom"], ...stops.flat()];

export function mapStyle(theme: MapTheme): StyleSpecification {
  const c = PALETTES[theme];
  const layers: unknown[] = [
    { id: "background", type: "background", paint: { "background-color": c.land } },
    {
      id: "landuse-residential",
      type: "fill",
      source: SOURCE,
      "source-layer": "landuse",
      minzoom: 10,
      filter: ["match", ["get", "class"], ["residential", "suburb", "neighbourhood"], true, false],
      paint: { "fill-color": c.residential, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 10, 0, 12, 1] },
    },
    {
      id: "landcover",
      type: "fill",
      source: SOURCE,
      "source-layer": "landcover",
      filter: ["all", polygon, ["match", ["get", "class"], ["wood", "grass", "sand", "ice", "wetland"], true, false]],
      paint: {
        "fill-color": ["match", ["get", "class"], "wood", c.wood, "sand", c.sand, "ice", c.ice, c.grass],
        "fill-antialias": false,
      },
    },
    {
      id: "park",
      type: "fill",
      source: SOURCE,
      "source-layer": "park",
      paint: { "fill-color": c.park, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 9, 1] },
    },
    {
      id: "water",
      type: "fill",
      source: SOURCE,
      "source-layer": "water",
      filter: ["all", polygon, ["!=", ["get", "brunnel"], "tunnel"]],
      paint: { "fill-color": c.water, "fill-antialias": false },
    },
    {
      id: "waterway-river",
      type: "line",
      source: SOURCE,
      "source-layer": "waterway",
      filter: ["all", line, ["==", ["get", "class"], "river"], ["!=", ["get", "brunnel"], "tunnel"]],
      layout: { "line-cap": "round" },
      paint: { "line-color": c.water, "line-width": width([[8, 1], [14, 4], [18, 12]]) },
    },
    {
      id: "waterway-stream",
      type: "line",
      source: SOURCE,
      "source-layer": "waterway",
      minzoom: 12,
      filter: ["all", line, ["!=", ["get", "class"], "river"], ["!=", ["get", "brunnel"], "tunnel"]],
      layout: { "line-cap": "round" },
      paint: { "line-color": c.water, "line-width": width([[12, 0.5], [18, 3]]) },
    },
    {
      id: "aeroway",
      type: "fill",
      source: SOURCE,
      "source-layer": "aeroway",
      minzoom: 11,
      filter: polygon,
      paint: { "fill-color": c.runway },
    },
    {
      id: "building",
      type: "fill",
      source: SOURCE,
      "source-layer": "building",
      minzoom: 14,
      paint: {
        "fill-color": c.building,
        "fill-outline-color": c.buildingOutline,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, 1],
      },
    },
    // Roads: casings first, then fills, minor to major, so junctions draw cleanly.
    {
      id: "road-path",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 15,
      filter: roadClass(["path"]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.path, "line-width": width([[15, 0.8], [18, 2]]), "line-dasharray": [2, 1.5] },
    },
    {
      id: "road-minor-casing",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 13,
      filter: roadClass(["minor", "service", "track"]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.minorCasing, "line-width": width([[13, 1.5], [16, 6], [19, 20]]) },
    },
    {
      id: "road-major-casing",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 8,
      filter: roadClass(["primary", "secondary", "tertiary"]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.majorCasing, "line-width": width([[8, 0.8], [12, 3], [16, 11], [19, 30]]) },
    },
    {
      id: "road-highway-casing",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 5,
      filter: roadClass(["motorway", "trunk"]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.highwayCasing, "line-width": width([[5, 0.8], [10, 3], [14, 8], [19, 34]]) },
    },
    {
      id: "road-minor",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 13,
      filter: roadClass(["minor", "service", "track"]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.minor, "line-width": width([[13, 0.6], [16, 4.5], [19, 17]]) },
    },
    {
      id: "road-major",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 8,
      filter: roadClass(["primary", "secondary", "tertiary"]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.major, "line-width": width([[8, 0.4], [12, 2], [16, 9], [19, 26]]) },
    },
    {
      id: "road-highway",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 5,
      filter: roadClass(["motorway", "trunk"]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.highway, "line-width": width([[5, 0.4], [10, 2], [14, 6], [19, 30]]) },
    },
    {
      id: "rail",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 12,
      filter: roadClass(["rail", "transit"]),
      paint: { "line-color": c.rail, "line-width": width([[12, 0.6], [18, 2.5]]), "line-dasharray": [3, 2] },
    },
    {
      id: "border-state",
      type: "line",
      source: SOURCE,
      "source-layer": "boundary",
      minzoom: 4,
      filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": c.borderState, "line-width": width([[4, 0.5], [12, 1.5]]), "line-dasharray": [2, 2] },
    },
    {
      id: "border-country",
      type: "line",
      source: SOURCE,
      "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": c.border, "line-width": width([[2, 0.6], [10, 2]]) },
    },
    // Labels.
    ...(["point", "line"] as const).map((placement) => ({
      id: `label-water-${placement}`,
      type: "symbol",
      source: SOURCE,
      "source-layer": "water_name",
      filter: placement === "line" ? line : ["!", line],
      layout: {
        "text-field": NAME,
        "text-font": FONT_ITALIC,
        "text-size": ["interpolate", ["linear"], ["zoom"], 3, 11, 12, 14],
        "symbol-placement": placement,
        "text-max-width": 6,
        "text-letter-spacing": 0.05,
      },
      paint: { "text-color": c.waterLabel, "text-halo-color": c.halo, "text-halo-width": 1 },
    })),
    {
      id: "label-road",
      type: "symbol",
      source: SOURCE,
      "source-layer": "transportation_name",
      minzoom: 13,
      filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"], true, false],
      layout: {
        "text-field": NAME,
        "text-font": FONT_REGULAR,
        "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 18, 14],
        "symbol-placement": "line",
        "text-rotation-alignment": "map",
      },
      paint: { "text-color": c.labelSoft, "text-halo-color": c.halo, "text-halo-width": 1.5 },
    },
    {
      id: "label-neighbourhood",
      type: "symbol",
      source: SOURCE,
      "source-layer": "place",
      minzoom: 12,
      filter: ["match", ["get", "class"], ["suburb", "quarter", "neighbourhood", "hamlet"], true, false],
      layout: {
        "text-field": NAME,
        "text-font": FONT_BOLD,
        "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 16, 13],
        "text-transform": "uppercase",
        "text-letter-spacing": 0.08,
        "text-max-width": 7,
      },
      paint: { "text-color": c.labelSoft, "text-halo-color": c.halo, "text-halo-width": 1.2 },
    },
    {
      id: "label-village",
      type: "symbol",
      source: SOURCE,
      "source-layer": "place",
      minzoom: 10,
      filter: ["match", ["get", "class"], ["village"], true, false],
      layout: { "text-field": NAME, "text-font": FONT_REGULAR, "text-size": 12, "text-max-width": 8 },
      paint: { "text-color": c.label, "text-halo-color": c.halo, "text-halo-width": 1.2 },
    },
    {
      id: "label-town",
      type: "symbol",
      source: SOURCE,
      "source-layer": "place",
      minzoom: 7,
      filter: ["match", ["get", "class"], ["town"], true, false],
      layout: {
        "text-field": NAME,
        "text-font": FONT_REGULAR,
        "text-size": ["interpolate", ["linear"], ["zoom"], 7, 11, 13, 15],
        "text-max-width": 8,
      },
      paint: { "text-color": c.label, "text-halo-color": c.halo, "text-halo-width": 1.2 },
    },
    {
      id: "label-city",
      type: "symbol",
      source: SOURCE,
      "source-layer": "place",
      minzoom: 3,
      maxzoom: 15,
      filter: ["match", ["get", "class"], ["city"], true, false],
      layout: {
        "text-field": NAME,
        "text-font": FONT_BOLD,
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11, 8, 14, 12, 18],
        "text-max-width": 8,
        "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
      },
      paint: { "text-color": c.label, "text-halo-color": c.halo, "text-halo-width": 1.4 },
    },
    {
      id: "label-state",
      type: "symbol",
      source: SOURCE,
      "source-layer": "place",
      minzoom: 5,
      maxzoom: 8,
      filter: ["match", ["get", "class"], ["state"], true, false],
      layout: {
        "text-field": NAME,
        "text-font": FONT_REGULAR,
        "text-size": 11,
        "text-transform": "uppercase",
        "text-letter-spacing": 0.1,
        "text-max-width": 8,
      },
      paint: { "text-color": c.labelSoft, "text-halo-color": c.halo, "text-halo-width": 1 },
    },
    {
      id: "label-country",
      type: "symbol",
      source: SOURCE,
      "source-layer": "place",
      maxzoom: 9,
      filter: ["match", ["get", "class"], ["country"], true, false],
      layout: {
        "text-field": NAME,
        "text-font": FONT_BOLD,
        "text-size": ["interpolate", ["linear"], ["zoom"], 2, 11, 6, 15],
        "text-max-width": 7,
        "text-letter-spacing": 0.04,
      },
      paint: { "text-color": c.labelSoft, "text-halo-color": c.halo, "text-halo-width": 1.4 },
    },
  ];

  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      [SOURCE]: {
        type: "vector",
        url: "https://tiles.openfreemap.org/planet",
        attribution:
          '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> · Data <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>',
      },
    },
    layers: layers as StyleSpecification["layers"],
  };
}

/** Matches the app's theme (the data-theme attribute on <html>). */
export function currentMapTheme(): MapTheme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}
