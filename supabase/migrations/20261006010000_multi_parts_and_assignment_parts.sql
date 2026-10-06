-- Volunteers can hold multiple vocal parts, mirroring how they already hold
-- multiple instruments. Assignments now also record the specific part or
-- instrument that a volunteer was scheduled for.

alter table public.volunteers
  add column if not exists vocal_parts text[] not null default '{}';

update public.volunteers
  set vocal_parts = array[vocal_part]
  where vocal_part is not null
    and coalesce(array_length(vocal_parts, 1), 0) = 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'volunteers_vocal_parts_check'
  ) then
    alter table public.volunteers
      add constraint volunteers_vocal_parts_check
      check (vocal_parts <@ array['Soprano', 'Alto', 'Tenor']::text[]);
  end if;
end;
$$;

alter table public.volunteers drop column if exists vocal_part;

alter table public.assignments
  add column if not exists part text,
  add column if not exists instrument text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'assignments_part_check'
  ) then
    alter table public.assignments
      add constraint assignments_part_check
      check (part is null or part in ('Soprano', 'Alto', 'Tenor'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'assignments_instrument_check'
  ) then
    alter table public.assignments
      add constraint assignments_instrument_check
      check (
        instrument is null
        or instrument in (
          'Keyboard', 'Alt Keyboard', 'Bass', 'Drums', 'Electric', 'Saxophone', 'Violin'
        )
      );
  end if;
end;
$$;

-- Assignment notifications describe the scheduled part/instrument first, then
-- fall back to the member's profile for older rows that predate this change.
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

  my_part := coalesce(new.part, new.instrument, 'to be confirmed');

  select string_agg(
      v.name
      || ' (' || a.role
      || case
        when a.part is not null then ', ' || a.part
        when a.instrument is not null then ', ' || a.instrument
        when coalesce(array_length(v.vocal_parts, 1), 0) > 0
          then ', ' || array_to_string(v.vocal_parts, ', ')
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
