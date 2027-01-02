# Log

Personal daily-tracking PWA. Next.js 16 (App Router, Cache Components), TypeScript,
Tailwind v4, Neon Postgres + Drizzle, Vercel (Hobby) with Vercel Blob for photos.

## Setup

1. Fill in `.env.local` (see the comments in the file). `.env.example` is the blank template.
2. `npm install`
3. `npm run db:migrate`: creates the tables in Neon
4. `npm run db:seed`: adds default expense categories (safe to re-run)
5. `npm run dev`, then open http://localhost:3000

Generate random secrets with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Scripts

| Script                | What it does                                       |
| --------------------- | -------------------------------------------------- |
| `npm run dev`         | Dev server (first copies MapLibre's worker to `public/vendor/`) |
| `npm run build`       | Production build (same copy step)                  |
| `npm run lint`        | ESLint                                             |
| `npm run typecheck`   | TypeScript                                         |
| `npm run db:generate` | New SQL migration after editing `src/db/schema.ts` |
| `npm run db:migrate`  | Apply migrations                                   |
| `npm run db:seed`     | Seed default data                                  |
| `npm run db:studio`   | Browse the database                                |

## Deploying (Vercel)

Vercel builds from the GitHub repo on every push to `main` (framework preset
Next.js, default build settings). `vercel.json` pins functions to `fra1`
(Frankfurt), next to the Neon database (`eu-central-1`); Hobby allows one region.

- **Environment variables** (Project → Settings → Environment Variables, never in
  git): `DATABASE_URL`, `APP_PASSWORD`, `SESSION_SECRET`, `SYNC_TOKEN`.
- **Photos**: a Vercel Blob store created with **Private** access (it can't be
  changed later) and connected to the project. Connecting adds `BLOB_STORE_ID`;
  the SDK then authenticates with Vercel's short-lived OIDC token, so there is no
  long-lived storage secret. Blobs have no public URL: `/api/photos/<id>` checks
  the session and streams the bytes. Hobby includes 1 GB of Blob storage.
- **Uploads**: Vercel Functions accept request bodies up to 4.5 MB, so the server
  caps a photo at 3.5 MiB and its thumbnail at 512 KiB (`src/lib/photos.ts`).
  Photos compressed on the device are usually 250–600 KB; a larger one is
  re-encoded at a lower quality before upload.
- **Rate limits** key on `x-vercel-forwarded-for`, which Vercel sets and clients
  can't spoof.
- **Security headers** come from `next.config.ts`. Location access is allowed for
  this site only (`geolocation=(self)`), for "Use Current Location" on photos; it
  works over HTTPS (Vercel) and on localhost, not over plain http on the LAN.
- Migrations aren't run by the build: run `npm run db:migrate` locally before
  deploying a change that adds one.

Local development needs none of the Blob setup: photos go to `.data/photos`. To use
the real store from a laptop instead, set `BLOB_READ_WRITE_TOKEN` in `.env.local`
(create the token in the store's settings).

## Sync API (iPhone Shortcut)

`POST /api/sync` with `Authorization: Bearer <SYNC_TOKEN>` and a JSON body; every
field is optional and only the fields sent are written:

```json
{ "date": "2026-12-31", "steps": 8432, "screenTimeMinutes": 135 }
```

- `date` defaults to today (the calendar day in Europe/Belgrade); a later date is refused
- `screenTimeSeconds` may be sent instead of `screenTimeMinutes`
- numbers may also be sent as plain numeric text (`"8432.0"`)
- `GET /api/sync` with the token returns `{ ok, today }`, to test the setup
- 120 requests per hour per IP; errors come back as `{ "error": "…" }`

## Dependency audit

`npm audit --omit=dev` reports 0 vulnerabilities. The remaining moderate
advisory (esbuild ≤0.24 dev server, GHSA-67mh-4wv8-2f99) comes only through
`drizzle-kit` → `@esbuild-kit`, a dev tool that never starts esbuild's server and
isn't deployed. `npm audit fix --force` would downgrade drizzle-kit to 0.18, so
it isn't applied; revisit when drizzle-kit 1.0 is stable.

## Where things live

- `src/styles/tokens.css`: **all design tokens** (colors per theme, type scale, radii, spacing, motion)
- `src/components/ui/`: shared UI primitives (Card, Section, ListRow, Button, TextField, SegmentedControl, Page)
- `src/db/schema.ts`: database schema; migrations in `drizzle/`
- `src/proxy.ts`: auth guard for every route (except `/login`, `/api/sync` and PWA files)
- `src/app/api/sync`: the Shortcut's sync endpoint (bearer token, rate limited)
- `src/app/manifest.ts`, `public/icons/`: PWA manifest and icons (`icon.svg` is the source)
- `src/lib/auth/`: session cookie (JWT), password and sync-token checks, login/logout actions
- `src/lib/rate-limit.ts`: Postgres-backed rate limits (login, sync)
- `src/lib/dates.ts`: the app's day (Europe/Belgrade calendar day, midnight to midnight), weeks/months/years
- `src/lib/metrics.ts`: **metric registry**: every chartable value (label, hue, format, streak rule); Calendar and Stats only loop over it
- `src/lib/stats.ts`: totals, averages, streaks, chart series (pure functions)
- `src/lib/day.ts`: shared types and limits for a day (fields, workout, custom tracker values)
- `src/lib/server/day-writes.ts`: all writes for a day (one batch = one transaction), adding and removing photos
- `src/components/day/`: the Today editor, the workout sheet, the photos field, On this day, and the autosave store
- `src/components/photos/`: photo grid, full-screen viewer (swipe, pinch/tap zoom, date overlay, location button; loaded on demand) and the location sheet
- `src/lib/client/photo-meta.ts`: reads capture time and GPS from a photo's EXIF on the device, before compression (exifr "lite")
- `src/lib/client/photo-location.ts`: save a location, current position, last place chosen
- `src/components/map/`: photo map (thumbnail pins, clustering) and the place picker; MapLibre GL loaded only when a map opens
- `src/lib/client/map/style.ts`: the Apple-Maps-like light and dark map styles on OpenFreeMap vector tiles (no API key)
- `src/app/(app)/map`: "View on map" (`?view=month|year&date=…`, `?trip=…` or `?view=all`)
- `src/lib/trips.ts`, `src/lib/data/trips.ts`, `src/lib/actions/trips.ts`, `src/lib/server/trip-writes.ts`: trips (dates, euro rate, no overlaps) and their recap data
- `src/app/(app)/trips`, `src/components/trips/`: trip list and form (Calendar → Trips), the recap story (`/trips/[id]/recap`)
- `src/components/story/`: the full-screen story player (progress bars, tap/swipe/hold, keys), slide building blocks shared by trip recaps and Log Wrapped (`common.tsx`), and the "ready to watch" cards on Today (`RecapCards.tsx`); the player loads only when a story opens
- `src/lib/wrapped.ts`, `src/lib/data/wrapped.ts`, `src/components/wrapped/`: Log Wrapped, a month's or year's story (`/wrapped/2026-12`, `/wrapped/2026`), computed when opened. Offered on Today in the first week of a month (and the first two weeks of January for the year) and from Stats → Month / Year, once a period has 3+ logged days; a slide appears only when it has enough data
- `src/components/calendar/TripChips.tsx`: trips in the Calendar (trip days are also marked under the Memory month). The Calendar's month and year views go ahead as far as the last upcoming trip
- `scripts/copy-map-worker.mjs`: copies MapLibre's web worker to `public/vendor/` before dev and build (not committed)
- `src/components/calendar/MemoryMonthGrid.tsx`: the Memory month with photo thumbnails
- `src/components/ui/Duration.tsx`, `DurationInput.tsx`: screen time as "5h 49m" with small units, and its input
- `src/components/viz/LazyBarChart.tsx`: charts drawn only when scrolled into view
- `src/components/nav/RefreshOnReturn.tsx`: fresh data when you come back to the app (after a sync)
- `src/lib/server/db-wake.ts`: wakes Neon as soon as a signed-in request arrives
- `src/lib/actions/settings.ts`: custom trackers, people, categories and exercises
- `src/app/api/photos`: owner-only photo upload (`POST`, photo + thumbnail); `/api/photos/[id]`: download (`?size=thumb`) and delete
- `src/lib/server/photo-store.ts`: photo storage (private Vercel Blob; `.data/photos` in local development)
- `src/app/api/export/[format]`: JSON / CSV export (`/api/export/json`, `/api/export/csv`)
- `src/lib/settings.ts`, `src/lib/data/app-settings.ts`, `src/lib/actions/app-settings.ts`: goals and avatar (`app_settings` table)
- `src/lib/avatar.ts`: avatar drawing with DiceBear ("Lorelei" by Lisa Wischofsky, CC0), fully local
- `src/lib/insights.ts`: weekly recap and insights for Stats (comparisons need 5+ days per side; never worded as causes)
- `src/lib/achievements.ts` + `src/components/achievements/`: achievements computed from your logs, with original badge artwork
- `src/components/calendar/YearInPixels.tsx`: Year in Pixels (Calendar → Year)
- `src/lib/server/fun-facts.ts`: "Fun fact of the day" from Wikipedia's "On this day", stored per calendar day in the `fun_facts` table (tomorrow's is fetched in advance; grim topics filtered out)

## Conventions

- NULL means "not filled in"; `false` / `0` is a real answer.
- Multi-statement writes use `db.batch([...])` (neon-http has no interactive transactions).
- Every Server Action, data loader and Route Handler re-checks auth; the proxy is only the first gate.
- Custom trackers become metrics (`trackerMetric` in `src/lib/metrics.ts`), so Calendar and Stats need no changes for them.
- Photos are compressed to JPEG on the device (max 1600 px, plus a 192 px square thumbnail) before upload; the server only accepts JPEG. Up to 12 per day.
- On a trip with a rate, money is entered in euros and stored twice: `amount_eur` / `money_spent_eur` as entered and `amount_rsd` / `money_spent_rsd` at the trip's rate, so stats stay in RSD. The server converts with the rate it has; changing a trip's rate (or dates) recalculates the dinar values of its euro amounts. Deleting a trip keeps both amounts.
- Stored photos carry no metadata. Capture time (camera wall-clock, no time zone) and location live in `day_photos` (`taken_at`, `lat`, `lng`, `location_source`: photo / device / map).

## Credits

- Avatar art: "Lorelei" by Lisa Wischofsky (CC0), via DiceBear (MIT)
- Maps: MapLibre GL JS (BSD-3-Clause); tiles and fonts from OpenFreeMap; map data © OpenMapTiles, © OpenStreetMap contributors (shown in the map's "i" button)
- EXIF reading: exifr (MIT)
- Plane icon: path from Lucide (ISC)
