-- Resolve only explicit clock times. A missing or repeated DST hour needs a leader's decision.
create function public.church_instant(day date, clock text) returns timestamptz
language plpgsql stable strict set search_path = '' as $$
declare wall timestamp; instant timestamptz;
begin
  if trim(clock) !~* '^(([0]?[1-9]|1[0-2]):[0-5][0-9] *(am|pm)|([01][0-9]|2[0-3]):[0-5][0-9])$' then return null; end if;
  wall := day + trim(clock)::time;
  instant := wall at time zone 'America/Toronto';
  if instant at time zone 'America/Toronto' <> wall or
     (instant - interval '1 hour') at time zone 'America/Toronto' = wall or
     (instant + interval '1 hour') at time zone 'America/Toronto' = wall then return null; end if;
  return instant;
end $$;

alter table public.events add column starts_at timestamptz;
create function public.set_event_instant() returns trigger language plpgsql set search_path = '' as $$
begin new.starts_at := public.church_instant(new.date,new.time); return new; end $$;
create trigger set_event_instant before insert or update of date,time on public.events
for each row execute function public.set_event_instant();
update public.events set starts_at = public.church_instant(date,time) where time is not null;

create table public.rehearsals (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events on delete cascade,
  starts_at timestamptz not null,
  unique(event_id,starts_at)
);
alter table public.rehearsals enable row level security;
create policy rehearsal_admin on public.rehearsals for all to authenticated using
(exists(select from public.volunteers where auth_id=auth.uid() and role='admin'));
create policy rehearsal_member on public.rehearsals for select to authenticated using
(exists(select from public.assignments a join public.volunteers v on a.volunteer_id=v.id
where a.event_id=rehearsals.event_id and v.auth_id=auth.uid()));

create function public.member_agenda(local_day date) returns jsonb language sql stable security invoker set search_path = public as $$
select jsonb_build_object('member',v.id,'events',coalesce((
select jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'day',e.date,'time',e.time,'start',extract(epoch from e.starts_at),
'roles',(select jsonb_agg(jsonb_build_object('id',a.id,'role',a.role,'part',a.part,'instrument',a.instrument,'name',m.name,
'mine',m.id=v.id,'status',a.status) order by a.id) from assignments a join volunteers m on m.id=a.volunteer_id where a.event_id=e.id),
'rehearsals',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'start',extract(epoch from r.starts_at)) order by r.starts_at)
from rehearsals r where r.event_id=e.id),'[]'),
'songs',coalesce((select jsonb_agg(s.title order by s.title) from songs s where s.id in
(select song_id from event_songs where event_id=e.id union select ps.song_id from event_playlists ep join playlist_songs ps using(playlist_id) where ep.event_id=e.id)),'[]'))
order by e.date,e.starts_at nulls last,e.id) from events e where e.date>=local_day and exists
(select from assignments a where a.event_id=e.id and a.volunteer_id=v.id)), '[]'))
from volunteers v where v.auth_id=auth.uid()
$$;
revoke all on function public.member_agenda(date) from public;
grant execute on function public.member_agenda(date) to authenticated;

create function public.member_rsvp(assignment bigint, answer text, reason text, member_zone text default 'America/Toronto') returns void language plpgsql
set search_path = public as $$
begin
 if answer is null or answer not in ('accepted','declined') then raise exception 'Invalid response'; end if;
 update assignments a set status=answer, response_reason=case when answer='declined' then nullif(trim(reason),'') end, responded_at=now()
 from volunteers v,events e where a.id=assignment and v.id=a.volunteer_id and v.auth_id=auth.uid() and e.id=a.event_id
 and e.date >= (now() at time zone member_zone)::date;
 if not found then raise exception 'Assignment unavailable'; end if;
 delete from notification_log where assignment_id=assignment and type='assignment' and volunteer_id in(select id from volunteers where auth_id=auth.uid());
end $$;

-- A widget can refresh its small read-only projection without storing an OAuth refresh token.
create table public.widget_readers (
 credential uuid primary key default gen_random_uuid(), account uuid not null references auth.users on delete cascade
);
alter table public.widget_readers enable row level security;
revoke all on public.widget_readers from public, anon, authenticated;
create function public.issue_widget_reader() returns uuid language sql security definer set search_path = '' as $$
 insert into public.widget_readers(account) values(auth.uid()) returning credential
$$;
create function public.revoke_widget_reader(reader uuid) returns void language sql security definer set search_path = '' as $$
 delete from public.widget_readers where credential=reader and account=auth.uid()
$$;
revoke all on function public.issue_widget_reader(),public.revoke_widget_reader(uuid) from public;
grant execute on function public.issue_widget_reader(),public.revoke_widget_reader(uuid) to authenticated;

create function public.widget_schedule(reader uuid,local_day date) returns jsonb language sql stable security definer set search_path = '' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'day',e.date,'time',e.time,'start',extract(epoch from e.starts_at),
'pending',a.pending,'attending',a.attending,'rehearsals',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'start',extract(epoch from r.starts_at)) order by r.starts_at)
from public.rehearsals r where r.event_id=e.id),'[]')) order by e.date,e.starts_at nulls last,e.id),'[]')
from public.events e join (select x.event_id,count(*) filter(where x.status='pending') pending,bool_or(x.status<>'declined') attending
from public.widget_readers w join public.volunteers v on v.auth_id=w.account join public.assignments x on x.volunteer_id=v.id
where w.credential=reader group by x.event_id) a on a.event_id=e.id where e.date>=greatest(local_day,(now() at time zone 'UTC')::date-1)
$$;
grant execute on function public.widget_schedule(uuid,date) to anon,authenticated;
