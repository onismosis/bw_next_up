-- Match the UI default before a member has ever saved notification settings.
-- Replace the existing trigger function without creating or changing preference rows;
-- an explicit assignment opt-out must continue to suppress in-app notifications.
create or replace function public.notify_on_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(
    (
      select ns.notify_on_assignment
      from public.notification_settings ns
      where ns.volunteer_id = new.volunteer_id
    ),
    true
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
