-- Migration 004: events table
create table events (
  id         bigint generated always as identity primary key,
  date       date not null,
  name       text not null,
  created_at timestamptz default now()
);

alter table events enable row level security;

create policy "events_select" on events for select using (true);
create policy "events_admin_insert" on events for insert
  with check (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
create policy "events_admin_update" on events for update
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
create policy "events_admin_delete" on events for delete
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
