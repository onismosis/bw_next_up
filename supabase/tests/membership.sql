-- Run as the database owner against a disposable migrated database.
begin;
set local plpgsql.check_asserts = on;

do $$
declare
  admin uuid := gen_random_uuid();
  applicant uuid := gen_random_uuid();
  other_applicant uuid := gen_random_uuid();
  admin_profile bigint;
  pending_id uuid;
  other_id uuid;
  schedule_id bigint;
  playlist bigint;
  widget uuid;
  revised_email text := 'revised-' || gen_random_uuid() || '@example.test';
  admin_token text := replace(gen_random_uuid()::text, '-', '');
  applicant_token text := replace(gen_random_uuid()::text, '-', '');
  other_token text := replace(gen_random_uuid()::text, '-', '');
begin
  insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
  select id, id || '@example.test', now(), jsonb_build_object('full_name', label)
  from (values (admin, 'Fixture Admin'), (applicant, 'Applicant'), (other_applicant, 'Other Applicant')) as users(id,label);
  assert not exists(select from public.volunteers where auth_id in (admin, applicant, other_applicant));
  insert into public.volunteers(auth_id,name,email,role)
  values(admin,'Fixture Admin',admin || '@example.test','admin') returning id into admin_profile;
  insert into public.events(date,name) values(current_date+1,'Fixture service') returning id into schedule_id;
  insert into public.playlists(name) values('Fixture playlist') returning id into playlist;

  perform set_config('request.jwt.claim.sub','',true);
  set local role anon;
  assert exists(select from public.playlists where id=playlist);
  assert not exists(select from public.events where id=schedule_id);
  begin
    insert into public.playlists(name) values('Guest write');
    raise exception 'Guest playlist write succeeded';
  exception when insufficient_privilege then null;
  end;
  reset role;

  perform set_config('request.jwt.claim.sub',admin::text,true);
  set local role authenticated;
  assert public.resolve_membership()->>'status' = 'approved';
  perform public.configure_ios_push(admin_token,true,true);
  reset role;

  perform set_config('request.jwt.claim.sub',applicant::text,true);
  set local role authenticated;
  assert public.resolve_membership()->>'status' = 'pending';
  assert public.resolve_membership()->>'status' = 'pending';
  assert public.member_agenda(current_date) is null;
  assert not exists(select from public.events where id=schedule_id);
  assert not exists(select from public.volunteers where id=admin_profile);
  begin
    perform public.issue_widget_reader();
    raise exception 'Applicant issued a widget credential';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.list_membership_requests('pending', 0);
    raise exception 'Applicant read the review list';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.decide_membership_request(gen_random_uuid(),'pending','unused@example.test','approved');
    raise exception 'Applicant approved a request';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from public.notification_events;
    raise exception 'Applicant read the outbox';
  exception when insufficient_privilege then null;
  end;
  assert not has_function_privilege(current_user,
    'membership_private.emit_notification(text,uuid,uuid[])', 'EXECUTE');
  perform public.configure_ios_push(applicant_token,true,true);
  reset role;

  select id into pending_id from membership_private.requests where account=applicant;
  assert (select count(*) from public.notification_events where subject_id=pending_id)=1;
  assert (select count(*) from public.notification_log where volunteer_id=admin_profile and type='membership_requested')=1;
  set local role service_role;
  assert (select count(*) from public.claim_ios_deliveries() where token=admin_token and target='membership_review')=1;
  assert not exists(select from public.claim_ios_deliveries() where token=admin_token);
  reset role;

  perform set_config('request.jwt.claim.sub',other_applicant::text,true);
  assert public.resolve_membership()->>'status' = 'pending';
  select id into other_id from membership_private.requests where account=other_applicant;

  perform set_config('request.jwt.claim.sub',admin::text,true);
  set local role authenticated;
  assert exists(select from public.list_membership_requests('pending', 0) where id=pending_id);
  assert public.decide_membership_request(pending_id,'pending',applicant || '@example.test','declined',false) = 'declined';
  assert public.decide_membership_request(pending_id,'pending',applicant || '@example.test','declined',true) = 'declined';
  assert public.decide_membership_request(other_id,'pending',other_applicant || '@example.test','declined',true) = 'declined';
  begin
    perform public.decide_membership_request(pending_id,'pending',applicant || '@example.test','approved');
    raise exception 'Stale approval succeeded';
  exception when serialization_failure then null;
  end;
  reset role;
  assert not exists(select from public.notification_events where subject_id=pending_id and kind='membership.declined');
  assert exists(select from public.notification_events where subject_id=other_id and kind='membership.declined');

  -- Registration can finish after the decision (the system prompt is asynchronous).
  perform set_config('request.jwt.claim.sub',other_applicant::text,true);
  set local role authenticated;
  assert public.resolve_membership()->>'status' = 'declined';
  perform public.configure_ios_push(other_token,true,true);
  assert public.member_agenda(current_date) is null;
  reset role;
  set local role service_role;
  assert exists(select from public.claim_ios_deliveries()
    where token=other_token and target='membership_status' and body like '%declined%');
  assert not exists(select from public.claim_ios_deliveries() where token=applicant_token);
  reset role;

  perform set_config('request.jwt.claim.sub',applicant::text,true);
  assert public.resolve_membership()->>'status' = 'declined';
  update auth.users set email = revised_email where id = applicant;
  assert public.resolve_membership()->>'status' = 'declined';
  perform set_config('request.jwt.claim.sub',admin::text,true);
  begin
    perform public.decide_membership_request(pending_id,'declined',applicant || '@example.test','approved');
    raise exception 'Approval succeeded for an email the admin did not review';
  exception when serialization_failure then null;
  end;
  assert public.decide_membership_request(pending_id,'declined',revised_email,'approved') = 'approved';
  assert public.decide_membership_request(pending_id,'declined',revised_email,'approved') = 'approved';

  perform set_config('request.jwt.claim.sub',applicant::text,true);
  set local role authenticated;
  assert public.resolve_membership()->'volunteer'->>'role' = 'member';
  assert exists(select from public.events where id=schedule_id);
  insert into public.playlists(name) values('Member write');
  widget := public.issue_widget_reader();
  assert exists(select from public.notification_log where type='membership_approved');
  reset role;

  set local role service_role;
  assert (select count(*) from public.claim_ios_deliveries() where token=applicant_token and target='membership_status')=1;
  assert not exists(select from public.claim_ios_deliveries() where token=applicant_token);
  reset role;

  perform public.configure_ios_push(applicant_token,true,false);
  perform public.configure_ios_push(applicant_token,true,true);
  set local role service_role;
  assert not exists(select from public.claim_ios_deliveries() where token=applicant_token),
    'Re-registering a token must not redeliver a membership decision';
  reset role;

  delete from public.volunteers where auth_id=applicant;
  assert not exists(select from public.widget_readers where credential=widget);
  assert not exists(select from public.ios_devices where account=applicant);
  assert public.resolve_membership()->>'status' = 'pending';
  assert exists(select from membership_private.requests where account=applicant and id<>pending_id and status='pending');

  with historical_accounts as (
    insert into auth.users(id)
    select gen_random_uuid() from generate_series(1, 26)
    returning id
  )
  insert into membership_private.requests(account, name, email, status, requested_at)
  select id, 'Historical decline', id || '@example.test', 'declined', now() - interval '1 day'
  from historical_accounts;
  perform set_config('request.jwt.claim.sub',admin::text,true);
  set local role authenticated;
  assert (select count(*) from public.list_membership_requests('declined', 0)) = 25;
  assert exists(select from public.list_membership_requests('declined', 25));
  assert exists(select from public.list_membership_requests('pending', 0) where email=revised_email);
  reset role;
end
$$;

rollback;
