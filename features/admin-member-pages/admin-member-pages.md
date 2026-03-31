# Admin & Member Pages — Role-Based Access

## Deployment Baseline

- **Frontend hosting:** Vercel serves the SPA, admin/member routes, and preview deployments.
- **Backend platform:** Supabase provides Auth, Postgres, RLS, Realtime, and Edge Functions.
- **Environment wiring:** Vercel env vars must point at the correct Supabase project for each environment, and Supabase Auth redirect URLs must include the Vercel production domain plus any approved preview or staging domains.

## User Stories

### US-1: As an admin, I want a dedicated admin login flow so only authorised users can access scheduling and management features.

- **Acceptance Criteria:**
  - After SSO login, the system checks the user's `role` field.
  - Users with `role === 'admin'` see the full admin navigation (Roster scheduling, Member management, Tally, Song list management).
  - Users with `role === 'member'` see the member navigation (My Schedule, My Blockouts, Song Lists — read-only unless granted).
  - Unauthenticated users are redirected to the login screen.

### US-2: As an admin, I want to schedule any member for any event so I can build the weekly roster.

- **Acceptance Criteria:**
  - Admin Roster view allows selecting an event and assigning members with a role (Lead, BGV, Instrumentalist).
  - Search/filter members by name, vocal part, or instrument while assigning.
  - Assignments respect blockout dates — show a warning if a conflict exists but allow override with confirmation.

### US-3: As an admin, I want to grant a member temporary permission to add song lists and lyrics so that week's lead can prepare the set.

- **Acceptance Criteria:**
  - Admin can select a member and toggle "Song Editor" permission on/off.
  - Permission includes an optional expiry date (defaults to end of the current week: Sunday 23:59).
  - While active, the member sees an editable Song List page.
  - When the permission expires or is revoked, the member's Song List returns to read-only.
  - Admin can see a list of all currently-granted song editor permissions and revoke any.

### US-4: As a member, I want a personal page where I can see my upcoming schedule and manage my blockouts.

- **Acceptance Criteria:**
  - "My Schedule" shows a list of upcoming events the member is assigned to, with date, event name, and role.
  - "My Blockouts" shows the blockout management UI scoped to the logged-in member.
  - Member cannot see or modify other members' schedules or blockouts.

### US-5: As a member with temporary "Song Editor" permission, I want to add songs and lyrics to the song list for the upcoming event.

- **Acceptance Criteria:**
  - Song List page becomes editable (add/edit/delete songs) while permission is active.
  - A banner at the top reads "Song editing enabled — expires [date]".
  - After expiry, the page reverts to read-only; in-progress unsaved work prompts a save-or-discard dialog before locking.

## Technical Wireframe (Markdown)

### Admin View

```
[ Admin Dashboard ]
|----------------------------------------------|
| ☰  Roster | Members | Tally | Songs | ⚙️     |
|----------------------------------------------|
|                                              |
|  [ Upcoming Events ]                         |
|  2026-04-05 Sunday Service — 4 assigned      |
|  2026-04-12 Sunday Service — 2 assigned      |
|                                              |
|  [ Quick Actions ]                           |
|  [+ Create Event]  [Grant Song Editor]       |
|----------------------------------------------|
```

### Member View

```
[ Member Home ]
|----------------------------------------------|
| ☰  My Schedule | Blockouts | Songs | ⚙️      |
|----------------------------------------------|
|                                              |
|  [ My Upcoming Schedule ]                    |
|  2026-04-05 — Sunday Service — BGV           |
|  2026-04-12 — Sunday Service — Lead          |
|                                              |
|  [ My Blockouts ]                            |
|  [+ Add Blockout]                            |
|  2026-04-19 — Family event [Edit] [Delete]   |
|----------------------------------------------|
```

### Grant Song Editor Dialog

```
[ Grant Song Editor Permission ]
|----------------------------------------------|
|  Member: [ ▾ Select member ]                 |
|  Expires: [ 2026-04-06 23:59 ]  (auto-fill)  |
|  [Grant]  [Cancel]                           |
|----------------------------------------------|
|                                              |
|  Active Grants:                              |
|  Alice Johnson — expires 2026-04-06  [Revoke]|
|----------------------------------------------|
```

## Architecture Note

Role-based access is enforced at two layers:

1. **Supabase RLS** — every table has policies that check `volunteers.role` via `auth.uid()`. Even if the client-side UI is bypassed, the database rejects unauthorised writes.
2. **Client-side routing** — the Vite SPA checks the user's role from the Supabase session and renders the appropriate navigation/pages. This is a UX convenience, not a security boundary.

Song-editor temporary grants are enforced by the `volunteers.song_editor_granted_until` column, checked in RLS policies on the `songs` and `song_links` tables.

## Data Model (Supabase Postgres)

### `volunteers` (relevant fields)

```sql
-- See sso.md for full DDL
-- role: 'admin' | 'member'
-- song_editor_granted_until: timestamptz | null
```

### `song_editor_grants` (audit log)

```sql
create table song_editor_grants (
  id            bigint generated always as identity primary key,
  volunteer_id  bigint references volunteers(id) on delete cascade,
  granted_by    bigint references volunteers(id),
  granted_at    timestamptz default now(),
  expires_at    timestamptz not null,
  revoked_at    timestamptz
);
```

### RLS

```sql
alter table song_editor_grants enable row level security;
-- Admins can read/write all grants
create policy "seg_admin" on song_editor_grants for all
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
-- Members can read their own grants
create policy "seg_read_own" on song_editor_grants for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
```

## Edge Cases

- Admin demotes themselves — Postgres function raises exception if they are the last admin.
- Temporary song permission expires mid-edit — prompt save/discard before locking.
- Member logs in on a new device — role and permissions are in Supabase, so they sync automatically.
- Guest users — read-only access to public song lists only, no schedule visibility (unauthenticated RLS policies).
- Network loss while granting permission — Supabase client returns an error; show retry toast.

## Adversarial Notes

- Role checks enforced by RLS on every DB operation — even if client UI is tampered with.
- `song_editor_granted_until` is checked by RLS `using (... and song_editor_granted_until > now())` on every song mutation.
- Prevent admins from granting permissions to non-existent member IDs — foreign key constraint.
- Log all grant/revoke actions in `song_editor_grants` for auditability.
- Admin promotion/demotion requires RLS policy that only admins can update the `role` column.
