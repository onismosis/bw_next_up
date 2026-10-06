-- Members can delete their own notifications, and notifications attached to an
-- event that has already happened are pruned automatically.

drop policy if exists "nl_delete_own" on notification_log;
create policy "nl_delete_own" on notification_log for delete
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));

create or replace function public.delete_past_event_notifications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  delete from public.notification_log nl
  using public.events e
  where nl.event_id = e.id
    and e.date < current_date;
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.delete_past_event_notifications() from public;
grant execute on function public.delete_past_event_notifications() to authenticated;

-- Schedule the sweep when pg_cron is available (Supabase production). The
-- client also prunes on load, so this is best-effort for local development.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'delete-past-event-notifications',
      '15 3 * * *',
      $cron$select public.delete_past_event_notifications();$cron$
    );
  end if;
exception when others then
  null;
end;
$$;
