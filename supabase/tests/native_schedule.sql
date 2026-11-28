-- Run on a disposable migrated database. All fixture data is rolled back.
begin;
set local plpgsql.check_asserts = on;
do $$
declare account uuid:=gen_random_uuid(); other_account uuid:=gen_random_uuid();
 member bigint; other_member bigint; ev bigint; first_role bigint; second_role bigint; reader uuid;
 item jsonb; due int; fixture_token text:=replace(gen_random_uuid()::text,'-','');
begin
 insert into auth.users(id,email,raw_user_meta_data) values(account,account||'@example.test','{}'),(other_account,other_account||'@example.test','{}');
 -- Fixtures are already-approved members.
 insert into public.volunteers(auth_id,name,email)
 values(account,'Schedule member',account||'@example.test') returning id into member;
 insert into public.volunteers(auth_id,name,email)
 values(other_account,'Other member',other_account||'@example.test') returning id into other_member;
 perform set_config('request.jwt.claim.sub',account::text,true);
 insert into public.events(name,date,time) values('Sunday service',current_date+1,'09:00 am') returning id into ev;
 perform public.configure_ios_push(fixture_token,true,true);
 insert into public.assignments(event_id,volunteer_id,role) values(ev,member,'Lead') returning id into first_role;
 insert into public.assignments(event_id,volunteer_id,role) values(ev,member,'BGV') returning id into second_role;
 insert into public.rehearsals(event_id,starts_at) values(ev,now()+interval '23 hours 59 minutes');
 item:=public.member_agenda(current_date)->'events'->0;
 assert (item->>'id')::bigint=ev and jsonb_array_length(item->'roles')=2 and jsonb_array_length(item->'rehearsals')=1;
 reader:=public.issue_widget_reader();
 assert (public.widget_schedule(reader,current_date)->0->>'pending')::int=2;
 select count(*) into due from public.claim_ios_deliveries() j where j.token=fixture_token and j.body='Rehearsal for Sunday service starts tomorrow.';
 assert due=1,'A volunteer with two roles must receive one reminder';
 assert not exists(select from public.claim_ios_deliveries() j where j.event_id=ev),'Leased deliveries must not be reclaimed';
 perform public.member_rsvp(first_role,'declined','Away');
 perform public.member_rsvp(second_role,'accepted','');
 assert (public.widget_schedule(reader,current_date)->0->>'pending')::int=0;
 perform public.member_rsvp(second_role,'declined','Away');
 update public.ios_deliveries set available_at=now() where event_id=ev;
 assert not exists(select from public.claim_ios_deliveries() j where j.event_id=ev and j.body like '%starts tomorrow.'),'Declined reminders must be canceled';
 perform public.revoke_widget_reader(reader);
 assert public.widget_schedule(reader,current_date)='[]'::jsonb;
 perform set_config('request.jwt.claim.sub',other_account::text,true);
 assert public.member_agenda(current_date)->'events'='[]'::jsonb;
 begin
   perform public.member_rsvp(first_role,'accepted','');
   raise exception 'Cross-member RSVP succeeded';
 exception when raise_exception then
   if sqlerrm<>'Assignment unavailable' then raise; end if;
 end;
 assert public.church_instant('2026-11-01','01:30') is null;
 assert public.church_instant('2026-03-08','02:30') is null;
 assert public.church_instant('2026-11-29','9') is null;
 assert public.church_instant('2026-11-29','09:00 am')='2026-11-29 14:00Z'::timestamptz;
end $$;
rollback;
