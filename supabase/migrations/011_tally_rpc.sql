-- Migration 011: Tally RPC
create or replace function get_tally(start_date date, end_date date)
returns table (
  id                    bigint,
  name                  text,
  lead_count            bigint,
  bgv_count             bigint,
  instrumentalist_count bigint,
  total                 bigint
)
language sql
security definer
as $$
  select
    v.id,
    v.name,
    count(e.id) filter (where a.role = 'Lead') as lead_count,
    count(e.id) filter (where a.role = 'BGV') as bgv_count,
    count(e.id) filter (where a.role = 'Instrumentalist') as instrumentalist_count,
    count(e.id) as total
  from volunteers v
  left join assignments a on a.volunteer_id = v.id
  left join events e
    on e.id = a.event_id
   and e.date between start_date and end_date
  where (
    exists (
      select 1
      from volunteers
      where auth_id = auth.uid() and role = 'admin'
    )
    or v.auth_id = auth.uid()
  )
  group by v.id, v.name
  order by total desc;
$$;
