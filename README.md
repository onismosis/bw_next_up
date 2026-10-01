# BW Next Up

This is a WIP roster builder that is firstly to serve the Builders Church Worship team and replace the paid solution previously used (\*cough s\*\*vice app).

Built using Vite, React and TypeScript with Supabase Auth, PostgreSQL, Realtime, and a Deno Edge Function.

## Architecture

Open [the editable architecture diagram](docs/architecture.drawio) in VS Code with the
`hediet.vscode-drawio` extension, or in draw.io Desktop. Use the page tabs to explore:

1. **System overview** — UI roles, static hosting, browser state/cache, Supabase services, and database tables.
2. **SSO and data access** — Google/Apple OAuth, session and volunteer resolution, route guards, REST/RPC, and database authorization.
3. **Notifications and realtime** — database triggers, in-app updates, subscriptions, and the Web Push delivery path.

PNG previews: [overview](docs/architecture-overview.png),
[SSO and data access](docs/architecture-auth.png),
[notifications and realtime](docs/architecture-notifications.png).

The diagrams reflect checked-in code, not a verified live deployment. Dashed amber paths identify
external setup or incomplete wiring: the push webhook is not configured in this repository,
custom service-worker push/display handlers are absent, and the reminder cron SQL is only a
commented example. Realtime publication and OAuth provider configuration also require deployment
setup. Vercel hosting is documented in the repository guidance.

Source entry points: [router](src/app/router.tsx), [auth callback](src/features/auth/routes/callback.tsx),
[Supabase client](src/lib/supabase.ts), [query cache](src/lib/queryClient.ts),
[PWA configuration](vite.config.ts), [database migrations](supabase/migrations/),
and [send-push function](supabase/functions/send-push/index.ts).

## Data freshness and offline access

The service worker caches the app shell, not Supabase API responses. TanStack Query
owns API caching and persists previously loaded data in IndexedDB for offline access.
This lets refetches after saving a song or roster assignment read fresh server data.
Assignment changes also invalidate the member schedule and scheduling tally.

After deploying a service-worker change, existing installations must accept the
**Update available → Reload** prompt once to activate the new worker. Subsequent
saves should update the page without a manual refresh.
