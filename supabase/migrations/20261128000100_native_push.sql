create table public.ios_devices (
 id uuid primary key default gen_random_uuid(),
 account uuid not null references auth.users on delete cascade,
 token text not null, sandbox boolean not null,
 unique(token,sandbox)
);
alter table public.ios_devices enable row level security;
revoke all on public.ios_devices from public,anon,authenticated;

create function public.configure_ios_push(device_token text, development boolean, enabled boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
 if auth.uid() is null or device_token !~ '^[0-9a-f]{32,255}$' then raise exception 'Invalid registration'; end if;
 if enabled then
   -- Drop old deliveries when a device changes accounts.
   delete from ios_devices where token=device_token and sandbox=development and account<>auth.uid();
   insert into ios_devices(account,token,sandbox) values(auth.uid(),device_token,development) on conflict do nothing;
 else
   delete from ios_devices where account=auth.uid() and token=device_token and sandbox=development;
 end if;
end $$;
revoke all on function public.configure_ios_push(text,boolean,boolean) from public;
grant execute on function public.configure_ios_push(text,boolean,boolean) to authenticated;

create table public.ios_deliveries (
 id uuid primary key default gen_random_uuid(), device uuid not null references public.ios_devices on delete cascade,
 assignment_id bigint references public.assignments(id) on delete cascade, event_canceled boolean not null default false,
 event_id bigint not null, body text not null, unique_key text not null, rehearsal bigint, reminder_at timestamptz,
 available_at timestamptz not null default now(), lease uuid, attempts int not null default 0, finished boolean not null default false,
 unique(device,unique_key)
);
alter table public.ios_deliveries enable row level security;
revoke all on public.ios_deliveries from public,anon,authenticated;
create index ios_due on public.ios_deliveries(available_at) where not finished;

create function public.queue_ios_change() returns trigger language plpgsql security definer set search_path = public as $$
declare ev bigint; member bigint; assignment bigint; msg text; delivery_key text := gen_random_uuid()::text;
begin
 if tg_table_name='assignments' then
   ev:=new.event_id; member:=new.volunteer_id; assignment:=new.id; msg:='You have a new assignment.';
 elsif tg_table_name='events' then
   ev:=old.id;
   if tg_op='DELETE' then msg:=old.name || ' was canceled.';
   else msg:=new.name || ' was updated.'; end if;
 else
   ev:=case when tg_op='DELETE' then old.event_id else new.event_id end;
   msg:=case tg_op when 'DELETE' then 'A rehearsal was canceled.' when 'UPDATE' then 'Your rehearsal time changed.' else 'A rehearsal was scheduled.' end;
 end if;
 insert into ios_deliveries(device,event_id,body,unique_key,assignment_id,event_canceled)
 select distinct d.id,ev,msg,delivery_key,assignment,(tg_table_name='events' and tg_op='DELETE') from ios_devices d join volunteers v on v.auth_id=d.account
 join assignments a on a.volunteer_id=v.id and a.event_id=ev
 where (member is null or v.id=member) and a.status<>'declined';
 if tg_op='DELETE' then return old; end if; return new;
end $$;
create trigger ios_assignment after insert on public.assignments for each row execute function public.queue_ios_change();
create trigger ios_event before delete on public.events for each row execute function public.queue_ios_change();
create trigger ios_event_edit after update on public.events for each row when
((old.name,old.date,old.time) is distinct from (new.name,new.date,new.time)) execute function public.queue_ios_change();
create trigger ios_rehearsal after insert or update or delete on public.rehearsals for each row execute function public.queue_ios_change();

create view public.ios_reminders with (security_invoker=true) as
select distinct d.id device,e.id event_id, r.rehearsal,r.starts_at,
concat('remind/',e.id,'/',coalesce(r.rehearsal,0),'/',extract(epoch from r.starts_at)) unique_key,
case when r.rehearsal is null then e.name else 'Rehearsal for ' || e.name end || ' starts tomorrow.' body
from public.events e join lateral (
 select null::bigint rehearsal,e.starts_at union all select id,starts_at from public.rehearsals where event_id=e.id
) r on true join public.assignments a on a.event_id=e.id and a.status<>'declined'
join public.volunteers v on v.id=a.volunteer_id join public.ios_devices d on d.account=v.auth_id
where r.starts_at between now()+interval '23 hours' and now()+interval '24 hours';
revoke all on public.ios_reminders from public,authenticated,anon;

create function public.claim_ios_deliveries() returns table(job uuid, receipt uuid, token text,sandbox boolean,event_id bigint,body text,attempts int)
language plpgsql set search_path=public as $$
begin
 delete from ios_deliveries where finished and available_at < now()-interval '7 days';
 -- A queued assignment or update can become irrelevant while the worker is offline.
 update ios_deliveries j set finished=true
 where not j.finished and not j.event_canceled and not exists (
   select from ios_devices d join volunteers v on v.auth_id=d.account
   join assignments a on a.volunteer_id=v.id
   where d.id=j.device and a.event_id=j.event_id and a.status<>'declined'
   and (j.assignment_id is null or a.id=j.assignment_id)
 );
 insert into ios_deliveries(device,event_id,rehearsal,reminder_at,unique_key,body)
 select r.device,r.event_id,r.rehearsal,r.starts_at,r.unique_key,r.body from ios_reminders r on conflict do nothing;
 update ios_deliveries j set finished=true where not finished and reminder_at is not null and
 not exists(select from ios_reminders r where r.device=j.device and r.unique_key=j.unique_key);
 return query with due as (
 select j.id from ios_deliveries j where not finished and available_at<=now() order by available_at limit 40 for update skip locked
 ), claimed as (
 update ios_deliveries j set lease=gen_random_uuid(), available_at=now()+interval '3 minutes',attempts=j.attempts+1
 from due where j.id=due.id returning j.*
 ) select c.id,c.lease,d.token,d.sandbox,c.event_id,c.body,c.attempts from claimed c join ios_devices d on d.id=c.device;
end $$;
revoke all on function public.claim_ios_deliveries() from public,anon,authenticated;
grant execute on function public.claim_ios_deliveries() to service_role;

grant select,update,insert,delete on public.ios_devices,public.ios_deliveries to service_role;
grant select on public.ios_reminders to service_role;
