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

## Instacart store and cart review

The grocery page uses the integrated [`instacart-agent`](./instacart-agent) companion through authenticated server actions and a private per-user sandbox. Start the private browser, sign in, set your delivery address, then find and check the selected store. Add the reviewed grocery list, inspect the matched and skipped results, and open **Review cart in Instacart** to verify products, sizes, quantities, prices, and dietary suitability. Checkout and payment remain manual.

The original PR #1 proposed store selection, adding groceries, and displaying matching results through browser requests directly to a local companion. Those capabilities are now provided by `InstacartAgentPanel` and `instacart-sandbox-actions.ts`, with package-quantity matching, authenticated sandbox ownership, restricted egress, private viewer credentials, pause, and disconnect-and-erase. This reconciliation retains that PR's ancestry and review intent without restoring direct frontend `/stores` or `/add` requests, its one-package-per-item assumption, or `NEXT_PUBLIC_INSTACART_AGENT_URL`.

Local installers and loopback endpoints remain development tools, not the production setup path. See the companion README for the current security boundaries. No store search or cart modification happens until the user explicitly starts that workflow; NutriPlan never submits checkout.
