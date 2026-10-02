-- Playlists group songs for an event or a service set.
-- The /songs page is public, so playlist curation is open to everyone;
-- tighten these policies if playlists ever become admin-managed only.
create table public.playlists (
  id bigint generated always as identity primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.playlist_songs (
  playlist_id bigint not null references public.playlists(id) on delete cascade,
  song_id bigint not null references public.songs(id) on delete cascade,
  position int not null default 0,
  primary key (playlist_id, song_id)
);

alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;

create policy "playlists_select" on public.playlists for select using (true);
create policy "playlists_insert" on public.playlists for insert with check (true);
create policy "playlists_update" on public.playlists for update using (true);
create policy "playlists_delete" on public.playlists for delete using (true);

create policy "playlist_songs_select" on public.playlist_songs for select using (true);
create policy "playlist_songs_insert" on public.playlist_songs for insert with check (true);
create policy "playlist_songs_update" on public.playlist_songs for update using (true);
create policy "playlist_songs_delete" on public.playlist_songs for delete using (true);
