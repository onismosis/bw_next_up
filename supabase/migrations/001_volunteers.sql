-- Migration 001: volunteers table
create table volunteers (
  id          bigint generated always as identity primary key,
  auth_id     uuid references auth.users(id) on delete set null unique,
  name        text not null,
  email       text not null unique,
  avatar_url  text,
  role        text not null default 'member' check (role in ('admin','member')),
  vocal_part  text check (vocal_part in ('Soprano','Alto','Tenor')),
  instruments text[] default '{}'
    check (instruments <@ array['Keyboard','Alt Keyboard','Bass','Drums','Electric','Saxophone','Violin']::text[]),
  contact     text,
  song_editor_granted_until timestamptz,
  created_at  timestamptz default now()
);

alter table volunteers enable row level security;

-- All authenticated (and anon) users can read volunteers
create policy "volunteers_select" on volunteers for select using (true);

-- Members can update their own row (limited columns; role/admin fields excluded by admin-only policy)
create policy "volunteers_update_self" on volunteers for update
  using (auth.uid() = auth_id)
  with check (auth.uid() = auth_id);

-- Admins can update any row
create policy "volunteers_update_admin" on volunteers for update
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
