-- Migration 003: Last-admin guard
-- Prevent demoting the last admin
create or replace function guard_last_admin()
returns trigger language plpgsql as $$
begin
  if old.role = 'admin' and new.role <> 'admin' then
    if (select count(*) from volunteers where role = 'admin' and id <> old.id) = 0 then
      raise exception 'Cannot demote the last admin';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_last_admin
  before update on volunteers
  for each row execute function guard_last_admin();
