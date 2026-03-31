-- Migration 009: Assignment notification trigger
create or replace function notify_on_assignment()
returns trigger language plpgsql security definer as $$
begin
  if exists (
    select 1 from notification_settings
    where volunteer_id = NEW.volunteer_id and notify_on_assignment = true
  ) then
    insert into notification_log (volunteer_id, type, title, message, link)
    select
      NEW.volunteer_id,
      'assignment',
      'New assignment',
      format('You have been scheduled for %s on %s as %s', e.name, e.date, NEW.role),
      '/member/schedule'
    from events e where e.id = NEW.event_id;
  end if;
  return NEW;
end;
$$;

create trigger trg_assignment_notify
  after insert on assignments
  for each row execute function notify_on_assignment();
