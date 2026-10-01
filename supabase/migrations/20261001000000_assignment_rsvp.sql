-- Availability acknowledgment for roster assignments.
-- Every assignment starts as 'pending' until the added member responds;
-- a decline should capture the reason so admins see why someone stepped out.
alter table public.assignments
  add column if not exists status text not null default 'pending',
  add column if not exists response_reason text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'assignments_status_check'
  ) then
    alter table public.assignments
      add constraint assignments_status_check
      check (status in ('pending', 'accepted', 'declined'));
  end if;
end;
$$;
