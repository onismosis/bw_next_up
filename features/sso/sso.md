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
  - On first sign-in with a verified email, an account without an approved volunteer profile creates one pending membership request.
  - The account keeps its Supabase session and can check its request status while an admin reviews it.

### US-2: As a user, I want to log out so my session is terminated.

- **Acceptance Criteria:**
  - `supabase.auth.signOut()` clears the session JWT.
  - The app redirects to the login screen.

### US-3. Admins review membership requests

- An operator seeds the first admin’s volunteer profile using the verified account ID. See the [membership setup](../../README.md#membership-approval).
- Admins see requests under **Members → Membership requests** and can approve or decline each request.
- Approving adds a member profile or links an unclaimed roster profile with the same verified email. Admins can promote an approved member from the Members page.
- **Notify applicant** defaults to off for declines. Applicants can see a decline when checking status, and an admin can later approve a declined request.

### US-4. Signed-in users see the experience for their membership

- Existing linked volunteer profiles retain their roles. Admins see the admin routes and members see the member routes.
- Pending and declined applicants see their request status and can sign out or check again.
- Guests and applicants can read public songs and playlists. Playlist edits require membership approval.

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

### Membership access

`resolve_membership()` returns the caller’s membership status. In Supabase, RLS
requires a linked, approved volunteer profile for access to member tables and
reserves profile changes and reviews for admins. Requests and notification
events are maintained server-side. Browser route guards mirror those decisions.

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
