# Block Out Dates

## Deployment Baseline

- **Frontend hosting:** Vercel serves the member blockout UI as part of the deployed SPA.
- **Backend platform:** Supabase stores blockouts in Postgres and enforces ownership with RLS.
- **Operational flow:** Blockout writes hit Supabase directly from the Vercel-hosted client; admin alert fan-out is handled by Supabase triggers/webhooks rather than by custom Vercel server code.

## User Stories

### US-1: As a volunteer, I want to set dates when I am unavailable, with a reason, so I am not scheduled then.

- **Acceptance Criteria:**
  - Can add, edit, and remove block out dates.
  - Each block out date requires a reason.
  - Block out dates are respected in scheduling.
  - Members can only manage their own blockouts (scoped by `volunteerId`).

### US-2: As an admin, I want to be notified when a member adds or edits a blockout so I can adjust the roster proactively.

- **Acceptance Criteria:**
  - When a member creates or modifies a blockout, a notification entry is generated for every admin who has opted into blockout alerts (see [Notifications](../notifications/notifications.md) US-4).
  - Notification includes the member's name, blockout dates, and reason.

## Technical Wireframe (Markdown)

```
[ Block Out Dates — Member View ]
|-----------------------------|
|  [ + Add Block Out Date ]   |
|-----------------------------|
|  Date: [2026-03-15]         |
|  Reason: [Vacation]         |
|  [Edit] [Delete]            |
|-----------------------------|
```

## Architecture Note

Blockouts are stored in **Supabase Postgres**. When a member inserts/updates a blockout, a Supabase **database webhook** (or Postgres trigger + `pg_notify`) fires to create notification rows for opted-in admins.

## Data Model (Supabase Postgres)

### `blockouts`

```sql
create table blockouts (
  id            bigint generated always as identity primary key,
  volunteer_id  bigint references volunteers(id) on delete cascade,
  start_date    date not null,
  end_date      date not null,
  reason        text not null,
  created_at    timestamptz default now(),
  check (end_date >= start_date)
);
```

### RLS

```sql
alter table blockouts enable row level security;
-- Members can read only their own blockouts
create policy "blockouts_select_own" on blockouts for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
-- Admins can read all blockouts
create policy "blockouts_select_admin" on blockouts for select
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
-- Members can insert/update/delete only their own
create policy "blockouts_insert_own" on blockouts for insert
  with check (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "blockouts_update_own" on blockouts for update
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "blockouts_delete_own" on blockouts for delete
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
```

## Edge Cases

- Overlapping block out dates
- Block out date overlaps with existing assignment — warn admin, but do not auto-unassign.
- Member tries to view/edit another member's blockouts — denied by RLS.

## Adversarial Notes

- Prevent volunteers from blocking out all dates (warn if excessive)
- Require reason for every block out
- `volunteer_id` ownership enforced by RLS — no client-side check needed, but UI should still scope queries for performance.
