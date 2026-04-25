-- Migration 013: Fix search_path on all trigger functions
-- All four functions were missing set search_path = public, causing auth-schema
-- triggers to fail with "relation does not exist".
-- Also hardens handle_auth_user_created to link pre-existing volunteer rows
-- matched by email instead of always attempting a fresh insert.

-- 1. Auth → volunteers trigger (critical: fires from auth schema context)
create or replace function public.handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Link an existing volunteer row that matches by email but has no auth_id yet.
  -- This handles the case where an admin pre-created the volunteer record.
  update public.volunteers
  set
    auth_id    = new.id,
    name       = coalesce(new.raw_user_meta_data->>'full_name', name, new.email),
    avatar_url = coalesce(new.raw_user_meta_data->>'avatar_url', avatar_url)
  where lower(email) = lower(new.email)
    and auth_id is null;

  -- Only insert a fresh row if no existing row was linked above.
  if not found then
    insert into public.volunteers (auth_id, name, email, avatar_url)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'full_name', new.email),
      new.email,
      new.raw_user_meta_data->>'avatar_url'
    )
    on conflict (auth_id) do nothing;
  end if;

  return new;
end;
$$;

-- 2. First-admin trigger (fires on public.volunteers, low-risk but fix for correctness)
create or replace function public.handle_new_volunteer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.volunteers where role = 'admin') = 0 then
    new.role := 'admin';
  end if;
  return new;
end;
$$;

-- 3. Assignment notification trigger
create or replace function public.notify_on_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.notification_settings
    where volunteer_id = new.volunteer_id and notify_on_assignment = true
  ) then
    insert into public.notification_log (volunteer_id, type, title, message, link)
    select
      new.volunteer_id,
      'assignment',
      'New assignment',
      format('You have been scheduled for %s on %s as %s', e.name, e.date, new.role),
      '/member/schedule'
    from public.events e where e.id = new.event_id;
  end if;
  return new;
end;
$$;

-- 4. Blockout admin notification trigger
create or replace function public.notify_admins_on_blockout()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  select name into v_name from public.volunteers where id = new.volunteer_id;

  insert into public.notification_log (volunteer_id, type, title, message, link)
  select
    ns.volunteer_id,
    'blockout_alert',
    'Blockout added',
    format('%s blocked out %s to %s: %s', v_name, new.start_date, new.end_date, new.reason),
    '/admin/roster'
  from public.notification_settings ns
  join public.volunteers v on v.id = ns.volunteer_id
  where v.role = 'admin' and ns.notify_on_blockout = true;

  return new;
end;
$$;