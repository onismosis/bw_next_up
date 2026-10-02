-- Assignment notifications carry the full event picture so a member can decide
-- straight from the notification: what the event is, when it happens, their own
-- part, and the rest of the squad with their instruments/parts.
alter table public.notification_log
  add column if not exists event_id bigint references public.events(id) on delete set null,
  add column if not exists assignment_id bigint references public.assignments(id) on delete set null;

create or replace function public.notify_on_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  my_part text;
  squad_text text;
begin
  if not coalesce(
    (
      select ns.notify_on_assignment
      from public.notification_settings ns
      where ns.volunteer_id = new.volunteer_id
    ),
    true
  ) then
    return new;
  end if;

  select
    case
      when v.vocal_part is not null then v.vocal_part
      when coalesce(array_length(v.instruments, 1), 0) > 0 then array_to_string(v.instruments, ', ')
      else 'to be confirmed'
    end
  into my_part
  from public.volunteers v
  where v.id = new.volunteer_id;

  select string_agg(
      v.name
      || ' (' || a.role
      || case
        when v.vocal_part is not null then ', ' || v.vocal_part
        when coalesce(array_length(v.instruments, 1), 0) > 0
          then ', ' || array_to_string(v.instruments, ', ')
        else ''
      end
      || ')',
      ', '
      order by a.id
    )
  into squad_text
  from public.assignments a
  join public.volunteers v on v.id = a.volunteer_id
  where a.event_id = new.event_id;

  insert into public.notification_log (volunteer_id, type, title, message, link, event_id, assignment_id)
  select
    new.volunteer_id,
    'assignment',
    'New assignment',
    format(
      'You have been scheduled for %s on %s as %s. Your part: %s. Squad: %s',
      e.name,
      e.date,
      new.role,
      my_part,
      coalesce(squad_text, 'to be confirmed')
    ),
    '/member/schedule',
    new.event_id,
    new.id
  from public.events e
  where e.id = new.event_id;

  return new;
end;
$$;
