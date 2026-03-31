-- Migration 006: blockouts table
create table blockouts (
  id            bigint generated always as identity primary key,
  volunteer_id  bigint references volunteers(id) on delete cascade,
  start_date    date not null,
  end_date      date not null,
  reason        text not null,
  created_at    timestamptz default now(),
  check (end_date >= start_date)
);

alter table blockouts enable row level security;

-- Members can read only their own
create policy "blockouts_select_own" on blockouts for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
-- Admins can read all
create policy "blockouts_select_admin" on blockouts for select
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
-- Members can insert/update/delete only their own
create policy "blockouts_insert_own" on blockouts for insert
  with check (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "blockouts_update_own" on blockouts for update
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "blockouts_delete_own" on blockouts for delete
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
