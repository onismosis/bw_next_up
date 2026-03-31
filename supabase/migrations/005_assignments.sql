-- Migration 005: assignments table
create table assignments (
  id            bigint generated always as identity primary key,
  event_id      bigint references events(id) on delete cascade,
  volunteer_id  bigint references volunteers(id) on delete cascade,
  role          text not null check (role in ('Lead','BGV','Instrumentalist')),
  created_at    timestamptz default now(),
  unique (event_id, volunteer_id, role)
);

alter table assignments enable row level security;

create policy "assignments_select" on assignments for select using (true);
create policy "assignments_admin_insert" on assignments for insert
  with check (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
create policy "assignments_admin_delete" on assignments for delete
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
