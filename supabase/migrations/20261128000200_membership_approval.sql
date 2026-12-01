drop trigger if exists trg_auth_user_created on auth.users;
drop function if exists public.handle_auth_user_created();
drop trigger if exists trg_first_admin on public.volunteers;
drop function if exists public.handle_new_volunteer();

create schema if not exists membership_private;
revoke all on schema membership_private from public;
grant usage on schema membership_private to authenticated;

create function membership_private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.volunteers where auth_id = auth.uid())
$$;
create function membership_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.volunteers where auth_id = auth.uid() and role = 'admin')
$$;
revoke all on function membership_private.is_member(), membership_private.is_admin() from public;
grant execute on function membership_private.is_member(), membership_private.is_admin() to authenticated;

drop policy volunteers_select on public.volunteers;
drop policy volunteers_update_self on public.volunteers;
drop policy volunteers_update_admin on public.volunteers;
drop policy volunteers_delete_admin on public.volunteers;
create policy volunteers_select on public.volunteers for select to authenticated
  using ((select membership_private.is_member()));
create policy volunteers_update_admin on public.volunteers for update to authenticated
  using ((select membership_private.is_admin()));
create policy volunteers_delete_admin on public.volunteers for delete to authenticated
  using ((select membership_private.is_admin()));
revoke insert, update on public.volunteers from anon, authenticated;
grant update (name, avatar_url, role, vocal_parts, instruments, contact, song_editor_granted_until)
  on public.volunteers to authenticated;

drop policy events_select on public.events;
create policy events_select on public.events for select to authenticated using ((select membership_private.is_member()));
drop policy assignments_select on public.assignments;
create policy assignments_select on public.assignments for select to authenticated using ((select membership_private.is_member()));

drop policy event_songs_select on public.event_songs;
drop policy event_songs_insert on public.event_songs;
drop policy event_songs_delete on public.event_songs;
drop policy event_playlists_select on public.event_playlists;
drop policy event_playlists_insert on public.event_playlists;
drop policy event_playlists_delete on public.event_playlists;
create policy event_songs_select on public.event_songs for select to authenticated using ((select membership_private.is_member()));
create policy event_songs_admin on public.event_songs for all to authenticated using ((select membership_private.is_admin()));
create policy event_playlists_select on public.event_playlists for select to authenticated using ((select membership_private.is_member()));
create policy event_playlists_admin on public.event_playlists for all to authenticated using ((select membership_private.is_admin()));

drop policy playlists_insert on public.playlists;
drop policy playlists_update on public.playlists;
drop policy playlists_delete on public.playlists;
drop policy playlist_songs_insert on public.playlist_songs;
drop policy playlist_songs_update on public.playlist_songs;
drop policy playlist_songs_delete on public.playlist_songs;
create policy playlists_member_write on public.playlists for all to authenticated using ((select membership_private.is_member()));
create policy playlist_songs_member_write on public.playlist_songs for all to authenticated using ((select membership_private.is_member()));

-- The web inbox already prunes its own rows through RLS. The global sweep is for cron.
revoke execute on function public.delete_past_event_notifications() from public, anon, authenticated;

create or replace function public.issue_widget_reader() returns uuid
language plpgsql security definer set search_path = '' as $$
declare reader uuid;
begin
  if not membership_private.is_member() then raise exception 'Membership required' using errcode = '42501'; end if;
  insert into public.widget_readers(account) values (auth.uid()) returning credential into reader;
  return reader;
end
$$;

create function membership_private.remove_member_credentials() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.widget_readers where account = old.auth_id;
  delete from public.ios_devices where account = old.auth_id;
  return old;
end
$$;
create trigger remove_member_credentials after delete or update of auth_id on public.volunteers
  for each row when (old.auth_id is not null)
  execute function membership_private.remove_member_credentials();

create table membership_private.requests (
  id uuid primary key default gen_random_uuid(),
  account uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer uuid references auth.users(id) on delete set null,
  approved_volunteer_id bigint references public.volunteers(id) on delete set null,
  notify_applicant boolean not null default false
);
create unique index membership_one_unapproved_request on membership_private.requests(account)
  where status in ('pending', 'declined');

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  version integer not null default 1,
  subject_id uuid not null,
  occurred_at timestamptz not null default now(),
  unique (kind, subject_id)
);
create index notification_events_occurred_at on public.notification_events(occurred_at);
create table public.notification_event_recipients (
  event_id uuid not null references public.notification_events(id) on delete cascade,
  account uuid not null references auth.users(id) on delete cascade,
  primary key (event_id, account)
);
alter table public.notification_events enable row level security;
alter table public.notification_event_recipients enable row level security;
revoke all on public.notification_events, public.notification_event_recipients from public, anon, authenticated;
grant select on public.notification_events, public.notification_event_recipients to service_role;

alter table public.notification_log drop constraint notification_log_type_check;
alter table public.notification_log add constraint notification_log_type_check
  check (type in ('reminder', 'assignment', 'blockout_alert', 'assignment_response', 'membership_requested', 'membership_approved'));

create function membership_private.emit_notification(kind text, subject_id uuid, recipients uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare emitted uuid;
begin
  insert into public.notification_events (kind, subject_id) values (kind, subject_id)
  on conflict on constraint notification_events_kind_subject_id_key do nothing returning id into emitted;
  if emitted is null then return; end if;

  insert into public.notification_event_recipients (event_id, account)
  select emitted, account from unnest(recipients) as account on conflict do nothing;

  if kind = 'membership.requested' then
    insert into public.notification_log (volunteer_id, type, title, message, link)
    select v.id, 'membership_requested', 'New membership request',
      'A new applicant is waiting for review.', '/admin/members#membership-requests'
    from public.volunteers v where v.auth_id = any(recipients);
  elsif kind = 'membership.approved' then
    insert into public.notification_log (volunteer_id, type, title, message, link)
    select v.id, 'membership_approved', 'Membership approved',
      'You now have access to BW Next Up.', null
    from public.volunteers v where v.auth_id = any(recipients);
  end if;
end
$$;

revoke execute on function membership_private.emit_notification(text, uuid, uuid[])
  from public, anon, authenticated;

create function public.resolve_membership() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  account_id uuid := auth.uid();
  identity auth.users%rowtype;
  profile public.volunteers%rowtype;
  request membership_private.requests%rowtype;
begin
  if account_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into identity from auth.users where id = account_id for update;
  if not found then raise exception 'Sign in required' using errcode = '42501'; end if;

  select * into profile from public.volunteers where auth_id = account_id;
  if found then
    return jsonb_build_object('status', 'approved', 'volunteer', to_jsonb(profile));
  end if;

  select * into request from membership_private.requests
  where account = account_id and status in ('pending', 'declined');
  if not found then
    if identity.email_confirmed_at is null or nullif(trim(identity.email), '') is null then
      raise exception 'A verified email address is required to request membership' using errcode = '22023';
    end if;
    insert into membership_private.requests (account, name, email)
    values (account_id, left(coalesce(nullif(trim(identity.raw_user_meta_data->>'full_name'), ''), identity.email), 200), identity.email)
    returning * into request;
    perform membership_private.emit_notification('membership.requested', request.id,
      array(select auth_id from public.volunteers where role = 'admin' and auth_id is not null));
  elsif identity.email_confirmed_at is not null and nullif(trim(identity.email), '') is not null
    and identity.email is distinct from request.email then
    update membership_private.requests set email = identity.email where id = request.id;
  end if;
  return jsonb_build_object('status', request.status);
end
$$;

create function public.list_membership_requests(request_status text, page_offset integer)
returns table (id uuid, name text, email text, status text, requested_at timestamptz, reviewed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not membership_private.is_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  return query select r.id, r.name, r.email, r.status, r.requested_at, r.reviewed_at
    from membership_private.requests r where r.status = request_status and r.status in ('pending', 'declined')
      and not exists (select from public.volunteers v where v.auth_id = r.account)
    order by r.requested_at, r.id limit 25 offset greatest(page_offset, 0);
end
$$;

create function public.decide_membership_request(
  request_id uuid, expected_status text, expected_email text, decision text, notify_applicant boolean default false
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  request membership_private.requests%rowtype;
  identity auth.users%rowtype;
  matching_profile bigint;
  matches bigint;
begin
  if not membership_private.is_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  if decision is null or decision not in ('approved', 'declined') or expected_status is null
    or expected_status not in ('pending', 'declined') or (decision = 'declined' and expected_status <> 'pending') then
    raise exception 'Invalid membership decision' using errcode = '22023';
  end if;

  select * into request from membership_private.requests where id = request_id;
  if not found then raise exception 'Membership request is unavailable' using errcode = '22023'; end if;
  select * into identity from auth.users where id = request.account for update;
  select * into request from membership_private.requests where id = request_id for update;
  if not found then raise exception 'Membership request is unavailable' using errcode = '22023'; end if;
  if request.email is distinct from expected_email then
    raise exception 'The applicant email changed. Close this dialog and reopen the request to review the new address.' using errcode = '40001';
  end if;
  if request.status = decision then return request.status; end if;
  if request.status <> expected_status then
    raise exception 'This request has already been reviewed. Refresh the list and try again.' using errcode = '40001';
  end if;

  if decision = 'approved' then
    if identity.email_confirmed_at is null or lower(identity.email) is distinct from lower(request.email) then
      raise exception 'The applicant’s verified email changed. Ask them to check their status and review the refreshed request.';
    end if;
    -- Serialize legacy roster linking and reject ambiguous or occupied email matches.
    perform pg_advisory_xact_lock(hashtextextended(lower(identity.email), 0));
    select count(*), min(v.id) into matches, matching_profile
    from public.volunteers v where lower(v.email) = lower(identity.email);
    if matches > 1 or exists (
      select from public.volunteers v where v.id = matching_profile
      and ((v.auth_id is not null and v.auth_id <> request.account) or v.role = 'admin')
    ) then
      raise exception 'This email conflicts with an existing roster profile. Resolve the profile before approving.';
    end if;
    if matching_profile is null then
      insert into public.volunteers (auth_id, name, email, avatar_url, role)
      values (request.account, request.name, identity.email, identity.raw_user_meta_data->>'avatar_url', 'member')
      returning id into matching_profile;
    else
      update public.volunteers set auth_id = request.account where id = matching_profile;
    end if;
  end if;
  update membership_private.requests
  set status = decision, reviewed_at = now(), reviewer = auth.uid(), approved_volunteer_id = matching_profile,
      notify_applicant = decision = 'approved' or coalesce(decide_membership_request.notify_applicant, false)
  where id = request.id;
  if decision = 'approved' or coalesce(notify_applicant, false) then
    perform membership_private.emit_notification('membership.' || decision, request.id, array[request.account]);
  end if;
  return decision;
end
$$;

revoke all on function public.resolve_membership(), public.list_membership_requests(text, integer),
  public.decide_membership_request(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.resolve_membership(), public.list_membership_requests(text, integer),
  public.decide_membership_request(uuid, text, text, text, boolean) to authenticated;

create or replace function public.configure_ios_push(device_token text, development boolean, enabled boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
 if auth.uid() is null or device_token is null or development is null or enabled is null or device_token !~ '^[0-9a-f]{32,255}$' then raise exception 'Invalid registration'; end if;
 if enabled then
   if not membership_private.is_member() and not exists (
     select from membership_private.requests where account = auth.uid() and status in ('pending', 'declined')
   ) then raise exception 'Membership request required' using errcode = '42501'; end if;
   -- Drop old deliveries when a device changes accounts.
   delete from ios_devices where token=device_token and sandbox=development and account<>auth.uid();
   insert into ios_devices(account,token,sandbox) values(auth.uid(),device_token,development) on conflict do nothing;
 else
   delete from ios_devices where account=auth.uid() and token=device_token and sandbox=development;
 end if;
end $$;
revoke all on function public.configure_ios_push(text,boolean,boolean) from public;
grant execute on function public.configure_ios_push(text,boolean,boolean) to authenticated;

-- Scheduling jobs retain their existing event IDs and claim semantics.
grant usage on schema membership_private to service_role;
grant select on membership_private.requests to service_role;
alter table public.ios_deliveries alter column event_id drop not null;
alter table public.ios_deliveries add column notification_event_id uuid
  references public.notification_events(id) on delete cascade;
alter table public.ios_deliveries add constraint ios_delivery_subject
  check (num_nonnulls(event_id, notification_event_id) = 1);

-- Retain membership send attempts across device unregister and re-register.
create table membership_private.ios_membership_receipts (
  event_id uuid not null references public.notification_events(id) on delete cascade,
  account uuid not null references auth.users(id) on delete cascade,
  token_hash text not null,
  sandbox boolean not null,
  expires_at timestamptz not null,
  primary key (event_id, account, token_hash, sandbox)
);
create index ios_membership_receipts_expiration
  on membership_private.ios_membership_receipts(expires_at);
grant select, insert, delete on membership_private.ios_membership_receipts to service_role;

drop function public.claim_ios_deliveries();
create function public.claim_ios_deliveries() returns table(job uuid, receipt uuid, token text,sandbox boolean,event_id bigint,body text,attempts int,target text,expires_at timestamptz)
language plpgsql set search_path=public as $$
begin
 -- Serialize the membership fan-out and receipt write across overlapping workers.
 perform pg_advisory_xact_lock(hashtextextended('ios_membership_deliveries', 0));
 delete from membership_private.ios_membership_receipts r where r.expires_at <= now();
 -- Build per-device jobs from recent events, including devices that finish registering
 -- just after a review. The event-and-device unique key survives worker retries.
 insert into ios_deliveries(device,body,unique_key,notification_event_id)
 select d.id, case e.kind
    when 'membership.requested' then 'A new membership request is waiting for review.'
    when 'membership.approved' then 'Your BW Next Up membership was approved.'
    else 'Your BW Next Up membership request was declined.'
  end, 'notification/' || e.id, e.id
 from notification_events e
 join notification_event_recipients r on r.event_id=e.id
 join ios_devices d on d.account=r.account
 where e.occurred_at > now()-interval '24 hours'
   and e.kind in ('membership.requested','membership.approved','membership.declined')
   and not exists (
     select from membership_private.ios_membership_receipts receipt
     where receipt.event_id=e.id and receipt.account=d.account
       and receipt.token_hash=encode(sha256(convert_to(d.token, 'UTF8')), 'hex')
       and receipt.sandbox=d.sandbox
   )
 on conflict do nothing;
 update ios_deliveries j set finished=true
 from notification_events e, ios_devices d
 where j.notification_event_id=e.id and j.device=d.id and not j.finished and (
   e.occurred_at <= now()-interval '24 hours'
   or not exists (
     select from membership_private.requests r
     where r.id=e.subject_id and (
       (e.kind='membership.requested' and r.status='pending'
         and not exists (select from volunteers v where v.auth_id=r.account) and exists (
         select from volunteers v where v.auth_id=d.account and v.role='admin'
       ))
       or (e.kind='membership.approved' and r.status='approved' and r.account=d.account and exists (
         select from volunteers v where v.auth_id=d.account and v.id=r.approved_volunteer_id
       ))
       or (e.kind='membership.declined' and r.status='declined' and r.account=d.account and r.notify_applicant)
     )
   )
 );
 delete from ios_deliveries where finished and available_at < now()-interval '7 days';
 -- A queued assignment or update can become irrelevant while the worker is offline.
 update ios_deliveries j set finished=true
 where not j.finished and j.notification_event_id is null and not j.event_canceled and not exists (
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
 ), receipts as (
 insert into membership_private.ios_membership_receipts (event_id, account, token_hash, sandbox, expires_at)
 select e.id, d.account, encode(sha256(convert_to(d.token, 'UTF8')), 'hex'), d.sandbox,
   e.occurred_at + interval '24 hours'
 from claimed c join ios_devices d on d.id=c.device
 join notification_events e on e.id=c.notification_event_id
 on conflict do nothing
 ) select c.id,c.lease,d.token,d.sandbox,c.event_id,c.body,c.attempts,
   case when e.kind='membership.requested' then 'membership_review'
        when e.id is not null then 'membership_status' end,
   e.occurred_at + interval '24 hours'
 from claimed c join ios_devices d on d.id=c.device
 left join notification_events e on e.id=c.notification_event_id;
end $$;
revoke all on function public.claim_ios_deliveries() from public,anon,authenticated;
grant execute on function public.claim_ios_deliveries() to service_role;


-- The bell subscribes to existing inbox rows through Supabase Realtime.
do $$
begin
  if exists (select from pg_publication where pubname = 'supabase_realtime' and not puballtables)
    and not exists (
      select from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notification_log'
    )
  then
    alter publication supabase_realtime add table public.notification_log;
  end if;
end
$$;
