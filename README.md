# Log

Personal daily-tracking PWA. Next.js 16 (App Router, Cache Components), TypeScript,
Tailwind v4, Neon Postgres + Drizzle, Netlify.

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
| `npm run dev`         | Dev server                                         |
| `npm run build`       | Production build                                   |
| `npm run lint`        | ESLint                                             |
| `npm run typecheck`   | TypeScript                                         |
| `npm run db:generate` | New SQL migration after editing `src/db/schema.ts` |
| `npm run db:migrate`  | Apply migrations                                   |
| `npm run db:seed`     | Seed default data                                  |
| `npm run db:studio`   | Browse the database                                |

## Where things live

- `src/styles/tokens.css`: **all design tokens** (colors per theme, type scale, radii, spacing, motion)
- `src/components/ui/`: shared UI primitives (Card, Section, ListRow, Button, TextField, SegmentedControl, Page)
- `src/db/schema.ts`: database schema; migrations in `drizzle/`
- `src/proxy.ts`: auth guard for every route (except `/login`, `/api/sync` and PWA files)
- `src/lib/auth/`: session cookie (JWT), password and sync-token checks, login/logout actions
- `src/lib/rate-limit.ts`: Postgres-backed rate limits (login, sync)
- `src/lib/dates.ts`: logical day (Europe/Belgrade, day starts at 03:00), weeks/months/years
- `src/lib/metrics.ts`: **metric registry**: every chartable value (label, hue, format, streak rule); Calendar and Stats only loop over it
- `src/lib/stats.ts`: totals, averages, streaks, chart series (pure functions)
- `src/lib/day.ts`: shared types and limits for a day (fields, workout, custom tracker values)
- `src/lib/server/day-writes.ts`: all writes for a day (one batch = one transaction), adding and removing photos
- `src/components/day/`: the Today editor, the workout sheet, the photos field, On this day, and the autosave store
- `src/components/photos/`: photo grid and full-screen viewer (editor, calendar, memories)
- `src/lib/actions/settings.ts`: custom trackers, people, categories and exercises
- `src/app/api/photos`: owner-only photo upload (`POST`, photo + thumbnail); `/api/photos/[id]`: download (`?size=thumb`) and delete
- `src/lib/server/photo-store.ts`: photo storage (Netlify Blobs; `.data/photos` in local development)
- `src/app/api/export/[format]`: JSON / CSV export (`/api/export/json`, `/api/export/csv`)
- `src/lib/settings.ts`, `src/lib/data/app-settings.ts`, `src/lib/actions/app-settings.ts`: goals and avatar (`app_settings` table)
- `src/lib/avatar.ts`: avatar drawing with DiceBear ("Avataaars" by Pablo Stanley), fully local
- `src/lib/insights.ts`: weekly recap and insights for Stats (comparisons need 5+ days per side; never worded as causes)
- `src/lib/achievements.ts` + `src/components/achievements/`: achievements computed from your logs, with original badge artwork
- `src/components/calendar/YearInPixels.tsx`: Year in Pixels (Calendar → Year)
- `src/lib/server/fun-facts.ts`: "Fun fact of the day" from Wikipedia's "On this day" (cached a day, grim topics filtered out)

## Conventions

- NULL means "not filled in"; `false` / `0` is a real answer.
- Multi-statement writes use `db.batch([...])` (neon-http has no interactive transactions).
- Every Server Action, data loader and Route Handler re-checks auth; the proxy is only the first gate.
- Custom trackers become metrics (`trackerMetric` in `src/lib/metrics.ts`), so Calendar and Stats need no changes for them.
- Photos are compressed to JPEG on the device (max 1600 px, plus a 192 px square thumbnail) before upload; the server only accepts JPEG. Up to 12 per day.
