-- Migration 002: First-admin trigger
-- Auto-promote the first inserted volunteer to admin
create or replace function handle_new_volunteer()
returns trigger language plpgsql security definer as $$
begin
  if (select count(*) from volunteers where role = 'admin') = 0 then
    new.role := 'admin';
  end if;
  return new;
end;
$$;

create trigger trg_first_admin
  before insert on volunteers
  for each row execute function handle_new_volunteer();
