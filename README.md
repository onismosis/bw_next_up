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
owns API caching and persists the public song library and playlists in IndexedDB.
Member data stays in memory while an approved account has the app open.
This lets refetches after saving a song or roster assignment read fresh server data.
Assignment changes also invalidate the member schedule and scheduling tally.

After deploying a service-worker change, existing installations must accept the
**Update available → Reload** prompt once to activate the new worker. Subsequent
saves should update the page without a manual refresh.

## Scheduling and member profiles

- **My Schedule** includes today and future events, ordered by event date. "Today"
  uses the member's local calendar date, not the UTC date.
- When several events share a date, click the individual event to manage its roster.
- A volunteer can serve in multiple roles at the same event; each volunteer/role
  combination can be assigned only once.
- Assignment availability must load before assigning a volunteer. Failed blockout
  lookups show **Retry availability**, rather than treating the volunteer as available.
  Known blockouts still require an explicit **Assign anyway** confirmation.
- Members without a vocal part can be saved with **None**, including instrumentalists.
- **Sign out** returns to the login page rather than leaving a protected screen open.

## Song editing and tally reports

Overlapping song-editor grants retain access until the latest active grant expires.
Revoking one grant does not revoke other active grants. The default grant deadline
is the upcoming Sunday at 23:59 in the administrator's local timezone.

Tally role filters apply to both displayed totals and ranking. Reports require a
complete date range with the start on or before the end; invalid ranges show a
validation message instead of a misleading zero-assignment report.

## Membership approval

Google and Apple sign-in create a pending request for new accounts. Admins review
requests under **Members → Membership requests**. Existing linked volunteers keep
access. A decline is visible when the applicant checks their status. Leave
**Notify applicant** unchecked to skip the push and any future email for that decision.

### Hosted rollout status

- The linked Supabase project has applied `20261128000000_native_schedule` and
  `20261128000100_native_push`. The membership migration remains pending.
- Vercel has the required web environment variables in Production and Preview.
  Apply the membership migration and release the matching web build together.
- The linked Supabase project has no staging branch. The hosted Edge Functions,
  notification webhook, and APNs and browser push secrets were absent during
  rollout verification. Web push display also requires service-worker handlers.

Apply the native schedule and push migrations before the membership migration.
Coordinate the migration and `ios-push` deployment in staging, then release both
clients. Once configured, the APNs secrets and cron job serve both membership and schedule pushes.
To enable the browser push webhook, set a random Edge Function secret
named `WEB_PUSH_WEBHOOK_SECRET` and add the same value as the `x-webhook-secret`
header on the `notification_log` INSERT webhook before deploying `send-push`.
Check the service-only `notification_events`, `notification_event_recipients`,
and `ios_deliveries` tables and the worker logs when investigating delivery.
Future email consumers can use event and recipient IDs as their idempotency key.

On a fresh database, have the trusted first admin sign in with a verified OAuth
email. As the database owner, seed their approved volunteer profile with an
explicit `admin` role. Replace the example UUID with their verified auth user ID.

```sql
with first_admin as (
  insert into public.volunteers (auth_id, name, email, role)
  select id, coalesce(raw_user_meta_data->>'full_name', email), email, 'admin'
  from auth.users
  where id = '00000000-0000-0000-0000-000000000000'
    and email_confirmed_at is not null
  returning id, auth_id
)
update membership_private.requests as request
set status = 'approved', reviewed_at = now(), reviewer = first_admin.auth_id,
    approved_volunteer_id = first_admin.id
from first_admin
where request.account = first_admin.auth_id and request.status in ('pending', 'declined');
```

Run `supabase/tests/membership.sql` and `supabase/tests/native_schedule.sql`
against a disposable migrated database before release.

## TODO

### iOS push setup

- [ ] Set up the Apple Developer account and team.
- [ ] Register the app and widget identifiers and enable Push Notifications for the app identifier.
- [ ] Create the APNs signing key and configure it in Supabase.
- [ ] Install a signed build on a physical iPhone and verify push delivery before rollout.
