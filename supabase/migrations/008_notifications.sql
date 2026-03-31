-- Migration 008: notification_settings and notification_log
create table notification_settings (
  id                    bigint generated always as identity primary key,
  volunteer_id          bigint references volunteers(id) on delete cascade unique,
  enabled               boolean default false,
  reminder_time_minutes int default 60,
  notify_on_assignment  boolean default true,
  notify_on_blockout    boolean default false,
  push_subscription     jsonb
);

alter table notification_settings enable row level security;

create policy "ns_select_own" on notification_settings for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "ns_upsert_own" on notification_settings for all
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));


create table notification_log (
  id           bigint generated always as identity primary key,
  volunteer_id bigint references volunteers(id) on delete cascade,
  type         text not null check (type in ('reminder','assignment','blockout_alert')),
  title        text not null,
  message      text not null,
  link         text,
  read         boolean default false,
  created_at   timestamptz default now()
);

alter table notification_log enable row level security;

create policy "nl_select_own" on notification_log for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "nl_update_own" on notification_log for update
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
