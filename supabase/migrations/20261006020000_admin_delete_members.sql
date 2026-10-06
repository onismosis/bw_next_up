-- Admins can remove members from the roster. The guard stops the last admin
-- from deleting themselves (or being deleted) and locking everyone out.

create or replace function public.guard_last_admin_delete()
returns trigger
language plpgsql
as $$
begin
  if old.role = 'admin'
    and (select count(*) from public.volunteers where role = 'admin' and id <> old.id) = 0
  then
    raise exception 'Cannot delete the last admin';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_last_admin_delete on public.volunteers;
create trigger trg_last_admin_delete
  before delete on public.volunteers
  for each row execute function public.guard_last_admin_delete();

drop policy if exists "volunteers_delete_admin" on public.volunteers;
create policy "volunteers_delete_admin" on public.volunteers for delete
  using (exists (select 1 from public.volunteers v where v.auth_id = auth.uid() and v.role = 'admin'));
