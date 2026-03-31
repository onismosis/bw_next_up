-- Migration 010: Blockout admin notification trigger
create or replace function notify_admins_on_blockout()
returns trigger language plpgsql security definer as $$
declare
  v_name text;
begin
  select name into v_name from volunteers where id = NEW.volunteer_id;

  insert into notification_log (volunteer_id, type, title, message, link)
  select
    ns.volunteer_id,
    'blockout_alert',
    'Blockout added',
    format('%s blocked out %s to %s: %s', v_name, NEW.start_date, NEW.end_date, NEW.reason),
    '/admin/roster'
  from notification_settings ns
  join volunteers v on v.id = ns.volunteer_id
  where v.role = 'admin' and ns.notify_on_blockout = true;

  return NEW;
end;
$$;

create trigger trg_blockout_notify
  after insert or update on blockouts
  for each row execute function notify_admins_on_blockout();
