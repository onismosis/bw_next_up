# Volunteer Roster & Scheduling

## Deployment Baseline

- **Frontend hosting:** Vercel serves the calendar UI, assignment flows, and preview builds for stakeholder review.
- **Backend platform:** Supabase stores events and assignments, enforces RLS, and broadcasts realtime assignment updates.
- **Operational flow:** The Vercel-hosted client talks directly to Supabase; there is no separate custom application server for roster CRUD.

## User Stories

### US-1: As a scheduler, I want to view a calendar of upcoming events so I can see which volunteers are assigned.

- **Acceptance Criteria:**
  - Calendar view displays all scheduled events.
  - Each event shows assigned volunteers and their roles (Lead, BGV, Instrumentalist).

### US-2: As a scheduler, I want to assign volunteers to events with a specific role so I can build a roster.

- **Acceptance Criteria:**
  - Can select an event and assign one or more volunteers.
  - Each assignment requires a role: Lead, BGV, or Instrumentalist.
  - Prevents assignment if volunteer is blocked out (warning with admin override).
  - Assignments are stored in the `assignments` table (see Scheduling Tally feature).

### US-3: As a volunteer, I want to see my upcoming assignments so I know when I'm scheduled.

- **Acceptance Criteria:**
  - Volunteer view lists all upcoming assignments with event name, date, and role.

### US-4: As a scheduler, I want to filter available volunteers by vocal part or instrument while assigning, so I can quickly find the right person.

- **Acceptance Criteria:**
  - Assignment dialog includes filter dropdowns for vocal part and instrument.
  - Filtered list updates in real time.
  - Members already assigned to this event are marked.

### US-5: As an admin, I want to see scheduling tally stats inline on the assignment dialog so I can balance workload.

- **Acceptance Criteria:**
  - Next to each volunteer's name, show their total assignment count for the current month.
  - Visually highlight volunteers who have been scheduled the most or the least.

## Technical Wireframe (Markdown)

```
[ Calendar View ]
|-------------------------------------------------|
|  <  March 2026   >                              |
|-------------------------------------------------|
| Su Mo Tu We Th Fr Sa                            |
| .. ..  1  2  3  4  5                            |
|  6  7  8  9 10 11 12                            |
| ...                                             |
|-------------------------------------------------|
| [Event Details Panel]                            |
|  - Date: 2026-03-10                             |
|  - Event: Sunday Service                        |
|  - Assigned:                                    |
|    • Alice Johnson — Lead                       |
|    • Bob Smith — BGV                            |
|    • Carol Williams — Instrumentalist (Drums)   |
|  - [+ Assign Volunteer]                         |
|-------------------------------------------------|

[ Assign Volunteer Dialog ]
|-------------------------------------------------|
| Filter: Part [ ▾ All ] Instrument [ ▾ All ]     |
|-------------------------------------------------|
| Name              | Part   | Instr.  | # Sched  |
|-------------------|--------|---------|----------|
| ○ David Brown     | Tenor  | Electric|    2     |
| ○ Fiona Carter    | Soprano| Violin  |    5     |
| ...               |        |         |          |
|-------------------------------------------------|
| Role: ( ) Lead ( ) BGV (•) Instrumentalist      |
| [Assign]  [Cancel]                              |
|-------------------------------------------------|
```

## Architecture Note

All roster data is stored in **Supabase Postgres** and accessed via the Supabase JS client. Real-time subscriptions (`supabase.channel('events')`) push live updates when assignments change so all connected admins see changes instantly.

## Data Model (Supabase Postgres)

### `events`

```sql
create table events (
  id         bigint generated always as identity primary key,
  date       date not null,
  name       text not null,
  created_at timestamptz default now()
);
```

### `assignments`

```sql
create table assignments (
  id            bigint generated always as identity primary key,
  event_id      bigint references events(id) on delete cascade,
  volunteer_id  bigint references volunteers(id) on delete cascade,
  role          text not null check (role in ('Lead','BGV','Instrumentalist')),
  created_at    timestamptz default now(),
  unique (event_id, volunteer_id, role)
);
```

### RLS

```sql
alter table events enable row level security;
create policy "events_select" on events for select using (true);
create policy "events_admin_insert" on events for insert
  with check (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));

alter table assignments enable row level security;
create policy "assignments_select" on assignments for select using (true);
create policy "assignments_admin_insert" on assignments for insert
  with check (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
create policy "assignments_admin_delete" on assignments for delete
  using (exists (select 1 from volunteers where auth_id = auth.uid() and role = 'admin'));
```

## Edge Cases

- Volunteer assigned to overlapping events
- Volunteer assigned during block out — warn but allow admin override
- No volunteers available for an event
- Multiple roles for the same volunteer on the same event (e.g. Lead and Instrumentalist)
- Network loss during assignment — the mutation fails, the UI shows a retry state, and no partial assignment is assumed until Supabase confirms the write.

## Adversarial Notes

- Prevent double-booking (same volunteer + same event + same role) — enforced by unique constraint
- Validate all assignments against block out dates
- Only admins can create/edit/delete assignments — enforced by RLS
- Members can only view their own assignments (or all, if public visibility is desired — configurable via RLS)
