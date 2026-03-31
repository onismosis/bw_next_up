# Song Lists

## Deployment Baseline

- **Frontend hosting:** Vercel serves the song list UI, lyrics views, and editor experience.
- **Backend platform:** Supabase stores songs and links, applies RLS for admin or temporary editor access, and syncs the latest list across devices.
- **Operational flow:** Song edits are written directly from the Vercel-hosted client to Supabase; there is no separate custom API tier for song CRUD.

## User Stories

### US-1: As a user, I want to view songs in a list with links to Spotify, YouTube, Apple Music, or any URL so I can prepare for events.

- **Acceptance Criteria:**
  - Can view songs and their links.
  - Each song can have multiple links (type: Spotify, YouTube, Apple Music, Other).

### US-2: As a user, I want to open song links in the appropriate app or browser.

- **Acceptance Criteria:**
  - Links open in new tab or app as appropriate.

### US-3: As an admin, I want full control to add, edit, and delete songs and lyrics.

- **Acceptance Criteria:**
  - Admin can add, edit, and remove songs at any time.
  - Admin can add/edit lyrics text for each song.

### US-4: As a member with temporary "Song Editor" permission, I want to add and edit songs and lyrics while my permission is active.

- **Acceptance Criteria:**
  - When `songEditorGrantedUntil` is in the future, the member sees Add/Edit/Delete buttons on the Song List page.
  - A banner reads "Song editing enabled — expires [date]".
  - When the permission has expired, Add/Edit/Delete controls are hidden and mutations are blocked.
  - See [Admin & Member Pages](../admin-member-pages/admin-member-pages.md) US-3 and US-5 for grant management details.

### US-5: As a user, I want to view lyrics for a song so I can follow along during practice or service.

- **Acceptance Criteria:**
  - Each song has an optional `lyrics` field (multiline text).
  - Tapping a song expands to show lyrics below the links.
  - Lyrics display preserves line breaks and formatting.

## Technical Wireframe (Markdown)

```
[ Song List ]  (admin or granted editor)
|--------------------------------------------|
|  🎵 Song editing enabled — expires Apr 6   |
|--------------------------------------------|
|  [ + Add Song ]                            |
|--------------------------------------------|
|  Title: Amazing Grace                      |
|  Artist: John Newton                       |
|  Links: [Spotify] [YouTube]                |
|  ▶ Show Lyrics                             |
|  [Edit] [Delete]                           |
|--------------------------------------------|
|  Title: How Great Is Our God               |
|  Artist: Chris Tomlin                      |
|  Links: [Apple Music] [YouTube]            |
|  ▼ Lyrics:                                 |
|  The splendor of the King...               |
|  [Edit] [Delete]                           |
|--------------------------------------------|

[ Song List ]  (read-only member)
|--------------------------------------------|
|  Title: Amazing Grace                      |
|  Artist: John Newton                       |
|  Links: [Spotify] [YouTube]                |
|  ▶ Show Lyrics                             |
|--------------------------------------------|
```

## Architecture Note

Songs are stored in **Supabase Postgres**. Song-editor permission is enforced via RLS by checking `volunteers.song_editor_granted_until > now()` or `role = 'admin'`.

## Data Model (Supabase Postgres)

### `songs`

```sql
create table songs (
  id         bigint generated always as identity primary key,
  title      text not null,
  artist     text,
  lyrics     text,
  created_at timestamptz default now()
);
```

### `song_links`

```sql
create table song_links (
  id       bigint generated always as identity primary key,
  song_id  bigint references songs(id) on delete cascade,
  type     text not null check (type in ('Spotify','YouTube','Apple Music','Other')),
  url      text not null
);
```

### RLS

```sql
alter table songs enable row level security;
create policy "songs_select" on songs for select using (true);

-- Admins can always mutate
create policy "songs_admin_mutate" on songs for all
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));

-- Granted editors can insert/update/delete while permission is active
create policy "songs_editor_mutate" on songs for all
  using (exists (
    select 1 from volunteers
    where auth_id = auth.uid()
      and song_editor_granted_until > now()
  ));

-- Same pattern for song_links
alter table song_links enable row level security;
create policy "song_links_select" on song_links for select using (true);
create policy "song_links_admin_mutate" on song_links for all
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
create policy "song_links_editor_mutate" on song_links for all
  using (exists (
    select 1 from volunteers
    where auth_id = auth.uid()
      and song_editor_granted_until > now()
  ));
```

## Edge Cases

- Duplicate songs
- Invalid or broken links
- Temporary permission expires while the user is mid-edit — prompt save/discard
- Lyrics field is empty — hide the "Show Lyrics" toggle
- Network error on save — show retry toast with the pending data preserved in component state.

## Adversarial Notes

- Validate URLs on the client and via a Postgres check constraint (basic format validation)
- Prevent malicious links
- Permission check enforced by RLS on every mutation — even if the UI is tricked into showing edit controls, the DB will reject the write
- Sanitise lyrics input to prevent script injection in rendered text
