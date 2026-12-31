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

## Conventions

- NULL means "not filled in"; `false` / `0` is a real answer.
- Multi-statement writes use `db.batch([...])` (neon-http has no interactive transactions).
- Every Server Action, data loader and Route Handler re-checks auth; the proxy is only the first gate.
