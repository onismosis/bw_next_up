-- Migration 007: songs, song_links, song_editor_grants
create table songs (
  id         bigint generated always as identity primary key,
  title      text not null,
  artist     text,
  lyrics     text,
  created_at timestamptz default now()
);

alter table songs enable row level security;

create policy "songs_select" on songs for select using (true);
create policy "songs_admin_mutate" on songs for all
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
create policy "songs_editor_mutate" on songs for all
  using (exists (
    select 1 from volunteers
    where auth_id = auth.uid()
      and song_editor_granted_until > now()
  ));

create table song_links (
  id      bigint generated always as identity primary key,
  song_id bigint references songs(id) on delete cascade,
  type    text not null check (type in ('Spotify','YouTube','Apple Music','Other')),
  url     text not null check (url ~* '^https?://')
);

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

create table song_editor_grants (
  id           bigint generated always as identity primary key,
  volunteer_id bigint references volunteers(id) on delete cascade,
  granted_by   bigint references volunteers(id),
  granted_at   timestamptz default now(),
  expires_at   timestamptz not null,
  revoked_at   timestamptz
);

alter table song_editor_grants enable row level security;

create policy "seg_admin" on song_editor_grants for all
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
create policy "seg_read_own" on song_editor_grants for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
