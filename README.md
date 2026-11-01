# Housekeeper

A calm, mobile-first web app for roommates sharing chores: fair rotation, reminders and a shared view of what's done.

- **Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Supabase (Auth + Postgres), Resend, Vercel.
- **Product decisions:** see [`docs/decisions.md`](docs/decisions.md).

## Local setup (from a clean checkout)

Requirements: Node.js 22+ and npm.

```bash
npm install
cp .env.example .env.local   # then fill in your DEVELOPMENT Supabase values
npm run dev                  # http://localhost:3000
```

Supabase keys are in the Supabase dashboard of your **dev** project, under *Project Settings → API*.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Production build |
| `npm run check:bundle` | After a build: fails if a server secret appears in browser JS |
| `npm run ci` | All of the above, as CI runs it |

## Environment variables

See [`.env.example`](.env.example). Rules:

- `NEXT_PUBLIC_*` values are shipped to the browser. Only the Supabase URL, the **anon** key and the app URL may be public.
- Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET`) are read only through
  `src/lib/env.server.ts`, which imports `server-only`. Importing it from a client component fails the build.
- The privileged Supabase client (`src/lib/supabase/admin.ts`) bypasses row-level security. Only use it in
  the cron job and invite acceptance.
- Keep **separate** Supabase projects and env values for development and production.

## Deploying to Vercel

1. Import the GitHub repository at <https://vercel.com/new>. The framework is detected automatically.
2. Under *Settings → Environment Variables*, add the variables from `.env.example`:
   - **Preview** and **Development**: values from the **dev** Supabase project.
   - **Production**: values from the **prod** Supabase project (create it in Chunk 6).
   - Set `NEXT_PUBLIC_APP_URL` to the deployment's URL.
3. Each pull request now gets a preview deployment; GitHub Actions runs `npm run ci` on it.

## Project layout

```
src/
  app/
    (app)/today | household | settings   the three main screens
    (app)/layout.tsx                      shell: header + phone tab bar / desktop top bar
  components/                             shared UI
  lib/
    config.ts                             product defaults (timezone, overdue time)
    time.ts                               timezone-safe date helpers (+ tests)
    env.ts / env.server.ts                validated env vars (public / server-only)
    supabase/client|server|admin.ts       Supabase clients
supabase/                                 Supabase CLI config; migrations go in supabase/migrations
docs/decisions.md                         product decisions
```

## Build plan status

- [x] **Chunk 0:** foundation (this commit). Remaining for its gate: connect Vercel and confirm a green preview.
- [ ] Chunk 1: auth, household creation, invitations
- [ ] Chunk 2: chore definitions and starter onboarding
- [ ] Chunk 3: fair rotation engine
- [ ] Chunk 4: daily roommate workflow
- [ ] Chunk 5: reminders and operational safety
- [ ] Chunk 6: release hardening and beta
