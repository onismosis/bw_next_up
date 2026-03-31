-- Migration 012: on_auth_user_created trigger
-- Automatically inserts a volunteers row when a new auth user is created
create or replace function handle_auth_user_created()
returns trigger language plpgsql security definer as $$
begin
  insert into volunteers (auth_id, name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.email,
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (auth_id) do nothing;
  return new;
end;
$$;

create trigger trg_auth_user_created
  after insert on auth.users
  for each row execute function handle_auth_user_created();


-- pg_cron: daily reminder job (runs at 08:00 UTC)
-- Requires pg_cron extension to be enabled in Supabase dashboard first.
-- select cron.schedule(
--   'daily-reminders',
--   '0 8 * * *',
--   $$
--   insert into notification_log (volunteer_id, type, title, message, link)
--   select a.volunteer_id, 'reminder',
--     'Upcoming assignment',
--     format('Reminder: %s on %s as %s', e.name, e.date, a.role),
--     '/member/schedule'
--   from assignments a
--   join events e on e.id = a.event_id
--   join notification_settings ns on ns.volunteer_id = a.volunteer_id
--   where e.date = current_date + 1
--     and ns.enabled = true;
--   $$
-- );
