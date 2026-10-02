-- Songs and playlists attached to a roster event (the event set list).
create table public.event_songs (
  event_id bigint not null references public.events(id) on delete cascade,
  song_id bigint not null references public.songs(id) on delete cascade,
  primary key (event_id, song_id)
);

create table public.event_playlists (
  event_id bigint not null references public.events(id) on delete cascade,
  playlist_id bigint not null references public.playlists(id) on delete cascade,
  primary key (event_id, playlist_id)
);

alter table public.event_songs enable row level security;
alter table public.event_playlists enable row level security;

create policy "event_songs_select" on public.event_songs for select using (true);
create policy "event_songs_insert" on public.event_songs for insert with check (true);
create policy "event_songs_delete" on public.event_songs for delete using (true);

create policy "event_playlists_select" on public.event_playlists for select using (true);
create policy "event_playlists_insert" on public.event_playlists for insert with check (true);
create policy "event_playlists_delete" on public.event_playlists for delete using (true);
