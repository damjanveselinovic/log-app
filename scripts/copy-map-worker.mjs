// Copies MapLibre's web worker into public/, so the browser can load it by URL.
// (MapLibre 6 looks for the worker next to its own script, which bundling moves.)
// Runs before `next dev` and `next build` (see package.json); the copy is not committed.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("maplibre-gl/package.json"));
const { version } = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
const outDir = join(import.meta.dirname, "..", "public", "vendor");
mkdirSync(outDir, { recursive: true });
copyFileSync(join(pkgDir, "dist", "maplibre-gl-worker.mjs"), join(outDir, "maplibre-gl-worker.mjs"));
console.log(`maplibre-gl worker ${version} → public/vendor/maplibre-gl-worker.mjs`);
