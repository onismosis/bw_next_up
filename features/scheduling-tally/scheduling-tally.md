# Scheduling Tally & Role Tracking

## Deployment Baseline

- **Frontend hosting:** Vercel serves the tally UI for admins and members.
- **Backend platform:** Supabase executes tally RPCs/views in Postgres and returns the aggregated result to the client.
- **Caching model:** The Vercel-hosted client may persist the most recent tally response in IndexedDB for offline read-only viewing, but the authoritative tally is always computed in Supabase.

## User Stories

### US-1: As an admin, I want to see how many times each member has been scheduled over a date range so I can distribute load fairly.

- **Acceptance Criteria:**
  - A "Tally" view shows each member alongside their total scheduled count for the selected range.
  - Default range is the current month; user can pick a custom range.
  - List is sortable by count (ascending/descending) and by name.

### US-2: As an admin, I want to see which role a member filled for each assignment (Lead, BGV, Instrumentalist) so I can track role distribution.

- **Acceptance Criteria:**
  - Every event assignment records a `role` field (Lead | BGV | Instrumentalist).
  - The tally view breaks down counts per role, e.g. "Alice — Lead: 3, BGV: 5, Instrumentalist: 1".
  - Role is required when assigning a member to an event.

### US-3: As an admin, I want to filter the tally by role so I can see at a glance who has led the most or the least.

- **Acceptance Criteria:**
  - Filter chips for "All", "Lead", "BGV", "Instrumentalist" across the top of the tally view.
  - Selecting a filter updates counts to show only that role's totals.

### US-4: As a member, I want to see my own scheduling history and role breakdown so I know how often I've served.

- **Acceptance Criteria:**
  - Member page shows a personal tally section with date-range picker.
  - Shows total count and per-role breakdown.

## Technical Wireframe (Markdown)

```
[ Scheduling Tally ]
|----------------------------------------------------|
| Date Range: [ 2026-01-01 ] → [ 2026-03-31 ]  [Go] |
|----------------------------------------------------|
| Filter: [All] [Lead] [BGV] [Instrumentalist]       |
|----------------------------------------------------|
| Name              | Lead | BGV | Instr. | Total    |
|-------------------|------|-----|--------|----------|
| Alice Johnson     |   3  |  5  |   1    |    9     |
| Bob Smith         |   0  |  2  |   7    |    9     |
| Carol Williams    |   2  |  4  |   0    |    6     |
| David Brown       |   1  |  1  |   3    |    5     |
|----------------------------------------------------|
| Sorted by: [Total ▾]                               |
|----------------------------------------------------|
```

## Architecture Note

Tally queries run against the `assignments` table in **Supabase Postgres** joined with `events` and `volunteers`. For performance, a Postgres **view** or **materialised view** can aggregate counts if the dataset grows large.

## Data Model (Supabase Postgres)

### `assignments` (see roster.md for full DDL)

```sql
-- id, event_id, volunteer_id, role, created_at
-- unique (event_id, volunteer_id, role)
```

### Tally query (example)

```sql
select
  v.id,
  v.name,
  count(*) filter (where a.role = 'Lead') as lead_count,
  count(*) filter (where a.role = 'BGV') as bgv_count,
  count(*) filter (where a.role = 'Instrumentalist') as instrumentalist_count,
  count(*) as total
from volunteers v
left join assignments a on a.volunteer_id = v.id
left join events e on e.id = a.event_id
where e.date between :start_date and :end_date
group by v.id, v.name
order by total desc;
```

This can be exposed as a Postgres function (`get_tally(start_date, end_date)`) callable via `supabase.rpc('get_tally', { start_date, end_date })`.

### RLS

- Admins can call the tally function and see all volunteers.
- Members can call the same function but the result is filtered to only their own row (enforced inside the function via `auth.uid()` check).

### Constants

```ts
export const ASSIGNMENT_ROLES = ['Lead', 'BGV', 'Instrumentalist']
```

## Implementation Note

The first implementation stores scheduling relationships in the normalized `assignments` table from day one.

## Edge Cases

- Member was assigned but the event was later deleted — `on delete cascade` on `assignments.event_id` automatically cleans up orphaned records.
- Member had multiple roles in the same event (e.g. Lead + Instrumentalist) — unique constraint is per (event, volunteer, role), so multiple rows are allowed.
- Zero-count members should still appear in the tally — `LEFT JOIN` ensures this.
- Network error while loading tally — show the last cached result from the IndexedDB-backed query cache with a "stale data" indicator.

## Adversarial Notes

- Tally data is read-only for non-admin users (they only see their own stats) — enforced by the Postgres function.
- Prevent role values outside the allowed set — `CHECK` constraint on `assignments.role`.
- Large date ranges may produce many rows — the Postgres function handles aggregation server-side; the client only receives the summary. Pagination not needed for aggregated data.
