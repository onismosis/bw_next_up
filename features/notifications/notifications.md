# Push Notifications

## Deployment Baseline

- **Frontend hosting:** Vercel serves the PWA shell, service worker, and notification settings UI.
- **Backend platform:** Supabase owns notification persistence, Realtime subscriptions, cron scheduling, and Edge Function push delivery.
- **Secret placement:** Public client keys live in Vercel env vars; private push credentials and any service-role secrets stay in Supabase secrets, not in the frontend deployment.

## Architecture Note

Notifications use a hybrid approach:

- **In-app notifications** are stored in the `notification_log` table in **Supabase Postgres** and delivered in real-time via **Supabase Realtime** subscriptions. When an admin creates an assignment or a member adds a blockout, a Postgres trigger inserts rows into `notification_log` for the relevant recipients.
- **Browser push notifications** use the **Web Push API** with a VAPID key pair. The push subscription endpoint is stored per-volunteer in Supabase. A **Supabase Edge Function** sends push payloads when notification rows are created.
- **Upcoming-event reminders** are scheduled via a **Supabase cron job** (`pg_cron`) that runs daily, checks events within the reminder window, and inserts reminder notification rows + triggers push.

## User Stories

### US-1: As a user, I want to receive reminders for upcoming events so I don't miss my assignments.

- **Acceptance Criteria:**
  - User can opt-in to push notifications (browser permission prompt).
  - A daily Supabase cron job evaluates upcoming assignments within the user's configured `reminder_time` window and creates notification rows.
  - A Supabase Edge Function sends push notifications to subscribers.

### US-2: As a user, I want to manage notification preferences so I control what I receive.

- **Acceptance Criteria:**
  - Can enable/disable push notifications.
  - Can test notification delivery.
  - Preferences stored in `notification_settings` table (per-volunteer).

### US-3: As a member, I want to be notified when I am scheduled for an event so I know about my assignment promptly.

- **Acceptance Criteria:**
  - When an admin inserts a row into `assignments`, a Postgres trigger inserts a notification into `notification_log` for that volunteer.
  - If the member's app is open, the in-app notification appears instantly via Supabase Realtime.
  - If the member has push enabled, a Supabase Edge Function sends a push notification.
  - Notification includes the event name, date, and assigned role (Lead, BGV, Instrumentalist).
  - Notification links to the member's "My Schedule" page.
  - Members can opt out of assignment notifications independently of reminder notifications.

### US-4: As an admin, I want the option to be notified when any member adds a blockout date so I can adjust the roster proactively.

- **Acceptance Criteria:**
  - Each admin user has a toggle: "Notify me when a member adds a blockout".
  - When a blockout row is inserted/updated, a Postgres trigger checks `notification_settings` for all admins with `notify_on_blockout = true` and inserts notification rows.
  - The Edge Function sends push notifications to those admins.
  - Notification includes the member's name, the blockout dates, and the reason.
  - This preference is per-admin — each admin can enable/disable independently.

### US-5: As an admin, I want to know when a member declines or changes an answer so I can re-cover the slot.

- **Acceptance Criteria:**
  - Members can accept/decline from the calendar hover card, the event readout, the list card, and the assignment notification, and can change an existing answer any time before the event.
  - Once a member responds, their own assignment notification is removed.
  - A Postgres trigger on `assignments` update inserts an `assignment_response` alert for every admin with `notify_on_response` (default on) on a decline and on any change to an existing response; a first accept stays quiet.
  - Repeated flips coalesce into one alert per member + event.
  - The alert names the member, event, old → new status, and any decline reason, and links to `/admin/roster`.

## Technical Wireframe (Markdown)

```
[ Notification Settings ]
|-----------------------------------------------|
|  [ Enable Push Notifications ]                |
|  [ Test Notification ]                        |
|-----------------------------------------------|
|  Notification Types:                          |
|  [✓] Upcoming event reminders                 |
|  [✓] Assignment notifications (when scheduled)|
|  [ ] Blockout alerts (admin only)             |
|-----------------------------------------------|
|  Reminder lead time: [ 60 min ▾ ]             |
|-----------------------------------------------|

[ In-App Notification Bell ]
|-----------------------------------------------|
|  🔔 (3)                                       |
|-----------------------------------------------|
|  • You've been scheduled for Sunday Service   |
|    Apr 5 — BGV            2 min ago    [Mark] |
|  • Alice added a blockout: Apr 19             |
|    Reason: Family event   10 min ago   [Mark] |
|  • Reminder: Mid-Week Worship tomorrow        |
|    Apr 2 — Lead           1 hr ago     [Mark] |
|-----------------------------------------------|
```

## Data Model (Supabase Postgres)

### `notification_settings`

```sql
create table notification_settings (
  id                    bigint generated always as identity primary key,
  volunteer_id          bigint references volunteers(id) on delete cascade unique,
  enabled               boolean default false,
  reminder_time_minutes int default 60,
  notify_on_assignment  boolean default true,
  notify_on_blockout    boolean default false,
  notify_on_response    boolean default true,   -- admins: alert on declines/response changes
  push_subscription     jsonb   -- Web Push API subscription object
);
```

### `notification_log`

```sql
create table notification_log (
  id            bigint generated always as identity primary key,
  volunteer_id  bigint references volunteers(id) on delete cascade,
  type          text not null check (type in ('reminder','assignment','blockout_alert','assignment_response')),
  title         text not null,
  message       text not null,
  link          text,            -- deep-link path e.g. '/my-schedule'
  read          boolean default false,
  created_at    timestamptz default now()
);
```

`notification_log` also carries `event_id`, `assignment_id`, and `subject_volunteer_id`
(the member a `assignment_response` alert is about, used to coalesce repeated flips).

### RLS

```sql
alter table notification_settings enable row level security;
create policy "ns_select_own" on notification_settings for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "ns_update_own" on notification_settings for update
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));

alter table notification_log enable row level security;
create policy "nl_select_own" on notification_log for select
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
create policy "nl_update_own" on notification_log for update
  using (volunteer_id = (select id from volunteers where auth_id = auth.uid()));
```

### Postgres Trigger (assignment notification)

```sql
create or replace function notify_on_assignment()
returns trigger as $$
begin
  insert into notification_log (volunteer_id, type, title, message, link)
  select NEW.volunteer_id, 'assignment',
    'New assignment',
    format('You have been scheduled for %s on %s as %s',
      e.name, e.date, NEW.role),
    '/my-schedule'
  from events e where e.id = NEW.event_id;
  return NEW;
end;
$$ language plpgsql security definer;

create trigger trg_assignment_notify
  after insert on assignments
  for each row execute function notify_on_assignment();
```

### Supabase Edge Function (push delivery)

An Edge Function (`send-push`) listens to `notification_log` inserts via a database webhook and calls the Web Push API to deliver browser notifications.

## Edge Cases

- User denies notification permission — in-app notifications still work (bell icon), only push is disabled.
- Device/browser does not support push notifications — fall back to in-app only.
- Admin opts into blockout alerts but there are many blockout changes in quick succession — the Postgres trigger creates one row per change; the Edge Function can debounce by batching notifications created within a 30-second window.
- Member is assigned and then immediately unassigned — a follow-up trigger marks the original notification as read/cancelled.

## Adversarial Notes

- Prevent notification spam — rate-limit push sends in the Edge Function.
- Respect user opt-out — check `notification_settings` in the trigger before inserting.
- Blockout alert notifications must not leak the blockout reason to non-admin users — RLS restricts `notification_log` reads to the owner.
- Assignment notifications should only be sent once per assignment action — enforced by the trigger running on `INSERT`, not on `UPDATE`.
- Validate that only admins can toggle the blockout alert preference — RLS + check constraint.
- VAPID private key stored as a Supabase secret (environment variable), never exposed to the client.
