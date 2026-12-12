# NutriPlan

A meal planner that works immediately in an anonymous in-memory mode. An optional Supabase connection adds email/password sessions, Google sign-in, PostgreSQL persistence, and row-level security so each account sees only its own profile, plans, saved meals, and grocery review.

## Optional Supabase setup

The deployed app remains usable without these variables. Connect Supabase when account-based persistence is ready to be enabled.

1. Create a project at [supabase.com](https://supabase.com).
2. In **Project settings → API**, copy the project URL and publishable key.
3. Copy `.env.example` to `.env.local` and replace the placeholder values.
4. Open the Supabase SQL editor and run `supabase/migrations/20260816000000_initial.sql`.
5. In **Authentication → URL configuration**, set the Site URL to your deployed URL (or `http://localhost:3000`) and allow `http://localhost:3000/auth/callback` for local development.

Email/password registration works immediately. To show functional Google sign-in, enable Google under **Authentication → Providers** and add the Google credentials Supabase requests. The button can remain in the UI before that provider is enabled, but Supabase will report that it is unavailable.

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and complete onboarding.

### What survives a reload

- **Without Supabase**, nothing does: every change lives in browser memory only, and a reload starts again from onboarding.
- **With Supabase configured and signed in**, a reload restores the profile, the latest plan with its seed and stage (draft plans reopen review, approved plans reopen the app), saved meals, and the grocery items removed from that plan.
- **Always temporary**: the open page, the selected day or meal, and copy or save notices.
- **Grocery removals** belong to one plan. Regenerating or editing the plan clears them. They are keyed by ingredient, aisle and unit, not quantity, so a removal stays applied when portions change that item's total.

## Database changes

`db/schema.ts` is the Drizzle model. Generate a migration with:

```bash
npm run db:generate
```

The checked-in Supabase migration is the deployable source for the initial schema and includes the required row-level-security policies.

## Deploy

Import this repository into Vercel and push the main branch to deploy the anonymous experience. To enable accounts, add the same two environment variables and update Supabase's Site URL and redirect allow-list to the production domain.

Free Supabase projects can pause after a low-activity week. The Vercel configuration calls `/api/cron/supabase-keepalive` daily and makes three lightweight database reads. Add a random `CRON_SECRET` of at least 16 characters to the Vercel project's **Production** environment before deploying; Vercel automatically sends it to authenticate each cron invocation. The route returns `502` if any probe fails, which makes failures visible in the cron's runtime logs.

## Local Instacart Playwright agent

The grocery page can hand the reviewed list to the companion in [`instacart-agent`](./instacart-agent). The companion runs only on the user’s computer at `127.0.0.1:4545`, owns a dedicated visible Chromium profile, searches the selected local store, adds best-effort product matches, and stops on the cart page. Checkout and payment always remain manual. The app detects the user’s operating system and links directly to its versioned installer.

Each computer needs one approved local installation because a website cannot silently install or launch native software. That installer brings its own private Node.js runtime and Playwright Chromium browser, starts the agent immediately, and configures automatic startup at login. See [`instacart-agent/README.md`](./instacart-agent/README.md) for setup, security boundaries, and development commands.

The production frontend origin and local development origins are allowed by default. Override the exact allowlist when self-hosting:

```bash
ALLOWED_ORIGINS=http://localhost:3000,https://your-app.example npm run serve
```
