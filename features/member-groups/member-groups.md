# Member Groups — Parts & Instruments

## Deployment Baseline

- **Frontend hosting:** Vercel serves the member management UI and cached read views.
- **Backend platform:** Supabase stores `vocal_part` and `instruments`, and RLS ensures only admins can update them.
- **Environment wiring:** Vercel production and preview deployments should target the appropriate Supabase environment so member edits and grouping changes do not leak into production unintentionally.

## User Stories

### US-1: As an admin, I want to assign each member a vocal part (Soprano, Alto, Tenor) so I can filter and schedule by section.

- **Acceptance Criteria:**
  - Each member profile includes an optional `vocalPart` field (Soprano | Alto | Tenor | None).
  - Admin can set or change a member's vocal part from the member management screen.
  - Roster view supports filtering/grouping by vocal part.

### US-2: As an admin, I want to tag members with the instruments they play so I can build balanced line-ups.

- **Acceptance Criteria:**
  - Each member profile includes an `instruments` list (multi-select).
  - Supported instruments: Keyboard, Alt Keyboard, Bass, Drums, Electric, Saxophone, Violin.
  - A member can have zero or more instruments.
  - Admin can add/remove instrument tags from any member.

### US-3: As a scheduler, I want to view members grouped by part or instrument so I can quickly find the right person.

- **Acceptance Criteria:**
  - Member list can be toggled between "All", "By Vocal Part", and "By Instrument" views.
  - Each group heading shows the count of available members.
  - Members with blockout conflicts are visually dimmed within the group.

### US-4: As a member, I want to see my own part and instrument tags on my profile so I know how I'm categorised.

- **Acceptance Criteria:**
  - Member page displays the assigned vocal part and instruments (read-only for non-admins).

## Technical Wireframe (Markdown)

```
[ Member List — Group View ]
|--------------------------------------|
| [All] [By Part ▾] [By Instrument ▾] |
|--------------------------------------|
|                                      |
|  ── Soprano (3) ──────────────────── |
|  🟢 Alice Johnson     Keyboard      |
|  🟢 Fiona Carter      Violin        |
|  🔴 Grace Lee         —             |
|                                      |
|  ── Alto (2) ────────────────────── |
|  🟢 Carol Williams    Saxophone     |
|  🟢 Hannah Perez      —             |
|                                      |
|  ── Tenor (2) ───────────────────── |
|  🟢 Bob Smith         Drums, Bass   |
|  🟢 David Brown       Electric      |
|--------------------------------------|
```

## Data Model (Supabase Postgres)

### `volunteers` (relevant columns — see sso.md for full DDL)

```sql
-- vocal_part  text check (vocal_part in ('Soprano','Alto','Tenor'))
-- instruments text[] default '{}'
```

The `instruments` array is validated on the client and by an RLS-wrapped Postgres function that checks each element against the allowed set.

### Constants (client-side)

```ts
export const VOCAL_PARTS = ['Soprano', 'Alto', 'Tenor']
export const INSTRUMENTS = [
  'Keyboard',
  'Alt Keyboard',
  'Bass',
  'Drums',
  'Electric',
  'Saxophone',
  'Violin',
]
```

### RLS

- Volunteers are readable by all authenticated users (`volunteers_select` policy).
- Only admins can update `vocal_part` and `instruments` for any volunteer (`volunteers_update_admin` policy).
- Members can view but not update these fields on other volunteers.

## Edge Cases

- Member has no vocal part or instruments assigned — appears in an "Unassigned" group.
- Instrument list changes in a future version — add a DB migration; existing values are preserved.
- Two members share the same name — ensure ID-based lookup, not name-based.
- Offline — cached member list still shows groups from last sync.

## Adversarial Notes

- Only admins can edit member groupings; members see read-only tags — enforced by RLS.
- Validate that `vocal_part` is one of the allowed enum values — Postgres `CHECK` constraint.
- Validate that every entry in `instruments` is from the allowed set — client-side + Postgres trigger.
- Prevent large-scale bulk-reassignment without confirmation — client-side confirm dialog.
