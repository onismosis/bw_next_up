-- Members may change an assignment response any time before the event. Beyond
-- the member's own delete of their assignment notification, admins are alerted
-- on declines and on changes to an already-answered assignment (not on a first
-- accept). Alerts coalesce to the latest per member + event.

alter table public.assignments
  add column if not exists responded_at timestamptz;

alter table public.notification_log
  add column if not exists subject_volunteer_id bigint
    references public.volunteers(id) on delete cascade;

alter table public.notification_log
  drop constraint if exists notification_log_type_check;

alter table public.notification_log
  add constraint notification_log_type_check
  check (type in ('reminder', 'assignment', 'blockout_alert', 'assignment_response'));

-- Unlike blockout alerts (opt-in, requires a settings row), response alerts
-- default on, so a row-less admin is still notified until they opt out.
alter table public.notification_settings
  add column if not exists notify_on_response boolean not null default true;

create or replace function public.notify_admins_on_assignment_response()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  member_name text;
  ev_name text;
  ev_date date;
  verb text;
  was_clause text;
  reason_text text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  -- First accept is not worth an admin alert; declines and any change are.
  if new.status <> 'declined' and old.status = 'pending' then
    return new;
  end if;

  select name into member_name from public.volunteers where id = new.volunteer_id;
  select name, date into ev_name, ev_date from public.events where id = new.event_id;

  verb := case when new.status = 'declined' then 'declined' else 'accepted' end;
  was_clause := case
    when old.status <> 'pending' then format(' (was %s)', old.status)
    else ''
  end;
  reason_text := case
    when new.status = 'declined' and new.response_reason is not null
      then format(' Reason: %s', new.response_reason)
    else ''
  end;

  -- Keep only the latest alert per member + event instead of piling up flips.
  delete from public.notification_log
  where type = 'assignment_response'
    and event_id = new.event_id
    and subject_volunteer_id = new.volunteer_id;

  insert into public.notification_log
    (volunteer_id, type, title, message, link, event_id, subject_volunteer_id)
  select
    v.id,
    'assignment_response',
    'Assignment response',
    format('%s %s %s on %s%s.%s', member_name, verb, ev_name, ev_date, was_clause, reason_text),
    '/admin/roster',
    new.event_id,
    new.volunteer_id
  from public.volunteers v
  left join public.notification_settings ns on ns.volunteer_id = v.id
  where v.role = 'admin'
    and coalesce(ns.notify_on_response, true);

  return new;
end;
$$;

drop trigger if exists trg_assignment_response_notify on public.assignments;
create trigger trg_assignment_response_notify
  after update on public.assignments
  for each row execute function public.notify_admins_on_assignment_response();
