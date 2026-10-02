-- RSVP: allow a member to respond to their own assignment.
-- Without an UPDATE policy, RLS silently filtered the update to 0 rows,
-- making PostgREST return PGRST116 (HTTP 406) on the `.single()` select.
create policy "assignments_respond_own" on assignments for update
  using (
    exists (
      select 1 from volunteers v
      where v.id = volunteer_id and v.auth_id = auth.uid()
    )
    or exists (
      select 1 from volunteers where auth_id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from volunteers v
      where v.id = volunteer_id and v.auth_id = auth.uid()
    )
    or exists (
      select 1 from volunteers where auth_id = auth.uid() and role = 'admin'
    )
  );
