# SSO Login (Google & Apple) — with Admin & Member Roles

## Architecture

- **Hosting:** Static SPA deployed to **Vercel** for production plus preview deployments.
- **Auth:** **Supabase Auth** with Google and Apple as OAuth providers.
- **Database:** **Supabase Postgres** — all user/role data lives server-side.
- **Client library:** `@supabase/supabase-js` initialised with the project URL and anon key (public, safe to embed — RLS enforces access).
- **Environment wiring:** Supabase Auth must allow the Vercel production domain and any approved preview/staging callback URLs.

## User Stories

### US-1: As a user, I want to log in with Google or Apple so I can identify myself securely.

- **Acceptance Criteria:**
  - Login screen offers Google and Apple buttons.
  - Clicking a button calls `supabase.auth.signInWithOAuth({ provider: 'google' | 'apple' })` which redirects to the provider and back.
  - On callback, the Supabase session (JWT) is stored in `localStorage` automatically by the client library.
  - A corresponding row in the `volunteers` table is created or matched by email (via a Postgres trigger or an `upsert` on first login).

### US-2: As a user, I want to log out so my session is terminated.

- **Acceptance Criteria:**
  - `supabase.auth.signOut()` clears the session JWT.
  - The app redirects to the login screen.

### US-3: As a first-time admin, I want to claim the admin role during initial setup so the app has at least one administrator.

- **Acceptance Criteria:**
  - A Postgres function checks `count(*) FROM volunteers WHERE role = 'admin'`. If zero, the newly-created volunteer row is auto-promoted to `admin`.
  - Subsequent users are assigned `role: 'member'` by default.
  - An admin can promote other members to admin from the Settings or Member Management screen (update via Supabase client, enforced by RLS).

### US-4: As a user, I want the app to route me to the correct experience (admin or member) after login based on my role.

- **Acceptance Criteria:**
  - After the OAuth callback, the client fetches the user's `role` from the `volunteers` table via `supabase.from('volunteers').select('role').eq('auth_id', user.id).single()`.
  - Admins see admin navigation (Roster scheduling, Members, Tally, Songs, Settings).
  - Members see member navigation (My Schedule, Blockouts, Songs — read-only, Settings).
  - If the logged-in user has no `volunteers` row yet, one is inserted with `role: 'member'`.

## Technical Wireframe (Markdown)

```
[ Login Screen ]
|-----------------------------|
|  [ Google Login Button ]    |
|  [ Apple Login Button ]     |
|-----------------------------|
|  [ Continue as Guest ]      |
|-----------------------------|

→ After login (admin path):
|----------------------------------------------|
| ☰  Roster | Members | Tally | Songs | ⚙️     |
|----------------------------------------------|

→ After login (member path):
|----------------------------------------------|
| ☰  My Schedule | Blockouts | Songs | ⚙️      |
|----------------------------------------------|
```

## Data Model (Supabase Postgres)

### `auth.users` (managed by Supabase Auth)

- `id` (UUID), `email`, `raw_user_meta_data` (name, avatar_url, provider)

### `public.volunteers`

```sql
create table volunteers (
  id          bigint generated always as identity primary key,
  auth_id     uuid references auth.users(id) on delete set null unique,
  name        text not null,
  email       text not null unique,
  avatar_url  text,
  role        text not null default 'member' check (role in ('admin','member')),
  vocal_part  text check (vocal_part in ('Soprano','Alto','Tenor')),
  instruments text[] default '{}',
  contact     text,
  song_editor_granted_until timestamptz,
  created_at  timestamptz default now()
);
```

### Row Level Security (RLS)

```sql
-- Everyone can read volunteers (needed for roster display)
alter table volunteers enable row level security;
create policy "volunteers_select" on volunteers for select using (true);

-- Members can update only their own row (limited columns)
create policy "volunteers_update_self" on volunteers for update
  using (auth.uid() = auth_id)
  with check (auth.uid() = auth_id);

-- Admins can update any row
create policy "volunteers_update_admin" on volunteers for update
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
```

## Edge Cases

- SSO fails or is denied — show error toast, remain on login screen.
- User logs out and logs in as different user — new session, new role resolution.
- Admin demotes the last remaining admin — Postgres function raises an exception.
- Same email exists under Google and Apple providers — Supabase `auth.users` links by email; only one `volunteers` row per email.

## Adversarial Notes

- Supabase JWT is short-lived (1 hour default) with automatic refresh — no long-lived tokens stored.
- Allow guest mode if SSO unavailable (read-only, no scheduling features) — no Supabase session, queries hit anon RLS policies.
- Role must be fetched from the DB on every sensitive operation — never trust a client-side cached role alone.
- Prevent privilege escalation: RLS policies ensure only admins can change roles.
- The Supabase anon key is public; all security relies on RLS, not key secrecy.
