import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

// Opt-in real PostgreSQL tests. Requires local Unix-socket Docker and a cached
// postgres:17-alpine image. Each run owns a disposable, network-isolated database.
// NOTIFICATION_SQL_TESTS=1 pnpm exec vitest run src/features/notifications/assignment-defaults.test.ts
const migrations = fileURLToPath(new URL('../../../supabase/migrations/', import.meta.url))
const correction = join(migrations, '20260930234500_default_assignment_notifications.sql')
let dockerHost = ''
let containerId = ''

function docker(args: string[], input = '') {
  return execFileSync('docker', ['--host', dockerHost, ...args], {
    encoding: 'utf8',
    input,
    timeout: 15000,
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()
}

function sql(statement: string) {
  return docker(
    [
      'exec',
      '-i',
      containerId,
      'psql',
      '-X',
      '-qAt',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    statement,
  )
}

function applyCorrection() {
  // Running before the corrective file exists tests the historical behavior.
  if (existsSync(correction)) sql(readFileSync(correction, 'utf8'))
}

function assignMember() {
  sql("insert into public.assignments (event_id, volunteer_id, role) values (1, 2, 'BGV');")
}

describe.skipIf(process.env.NOTIFICATION_SQL_TESTS !== '1')(
  'assignment notification defaults in PostgreSQL',
  () => {
    beforeAll(async () => {
      dockerHost = execFileSync(
        'docker',
        ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'],
        {
          encoding: 'utf8',
          timeout: 10000,
        },
      ).trim()
      if (!dockerHost.startsWith('unix://'))
        throw new Error('SQL tests require a local Unix-socket Docker daemon')
      containerId = docker([
        'run',
        '--detach',
        '--rm',
        '--pull=never',
        '--network=none',
        '--label',
        'bw-next-up.test=assignment-defaults',
        '--tmpfs',
        '/var/lib/postgresql/data',
        '-e',
        'POSTGRES_HOST_AUTH_METHOD=trust',
        'postgres:17-alpine',
      ])
      let ready = false
      for (let attempt = 0; attempt < 50; attempt += 1) {
        try {
          docker(['exec', containerId, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'])
          ready = true
          break
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 200))
        }
      }
      if (!ready) throw new Error('Isolated PostgreSQL did not become ready')
      console.info('Notification SQL regression PostgreSQL version:', sql('show server_version;'))

      // Supabase supplies auth.users/auth.uid in deployment. Stub only that external
      // schema; execute the repository migrations and trigger bodies unchanged.
      sql(
        "create schema auth; create table auth.users (id uuid primary key, email text not null, raw_user_meta_data jsonb default '{}'::jsonb); create function auth.uid() returns uuid language sql as 'select null::uuid';",
      )
      for (const name of readdirSync(migrations)
        .filter((name) => name.endsWith('.sql'))
        .sort()) {
        if (join(migrations, name) !== correction) sql(readFileSync(join(migrations, name), 'utf8'))
      }
    }, 60000)

    afterAll(() => {
      if (containerId) docker(['rm', '--force', containerId])
    })

    beforeEach(() => {
      sql(readFileSync(join(migrations, '013_fix_trigger_search_paths.sql'), 'utf8'))
      sql(
        "truncate public.events, auth.users restart identity cascade; insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'admin@example.test'), ('22222222-2222-4222-8222-222222222222', 'member@example.test'); insert into public.events (name, date) values ('Sunday Worship', '2026-10-04');",
      )
    })

    it('notifies a newly registered member before they ever visit settings', () => {
      expect(sql('select role from public.volunteers where id = 2;')).toBe('member')
      expect(sql('select count(*) from public.notification_settings where volunteer_id = 2;')).toBe(
        '0',
      )

      applyCorrection()
      assignMember()

      expect(sql('select count(*) from public.notification_log where volunteer_id = 2;')).toBe('1')
      expect(
        sql(
          'select type, title, message, link from public.notification_log where volunteer_id = 2;',
        ),
      ).toBe(
        'assignment|New assignment|You have been scheduled for Sunday Worship on 2026-10-04 as BGV|/member/schedule',
      )
      expect(sql('select count(*) from public.notification_settings where volunteer_id = 2;')).toBe(
        '0',
      )
    })

    it('preserves an explicit assignment opt-out', () => {
      sql(
        'insert into public.notification_settings (volunteer_id, notify_on_assignment) values (2, false);',
      )
      applyCorrection()
      assignMember()
      expect(sql('select count(*) from public.notification_log;')).toBe('0')
      expect(
        sql(
          'select notify_on_assignment from public.notification_settings where volunteer_id = 2;',
        ),
      ).toBe('f')
    })

    it('delivers exactly one in-app assignment after reapplying with browser push disabled', () => {
      sql(
        'insert into public.notification_settings (volunteer_id, enabled, notify_on_assignment) values (2, false, true);',
      )
      applyCorrection()
      applyCorrection()
      assignMember()
      expect(sql('select count(*) from public.notification_log where volunteer_id = 2;')).toBe('1')
    })

    it('preserves every existing preference field when the correction is reapplied', () => {
      sql(
        "insert into public.notification_settings (volunteer_id, enabled, reminder_time_minutes, notify_on_assignment, notify_on_blockout, push_subscription) values (2, true, 1440, false, true, jsonb_build_object('endpoint', 'https://example.invalid/push'));",
      )
      const before = sql(
        'select row_to_json(ns) from public.notification_settings ns where volunteer_id = 2;',
      )
      applyCorrection()
      applyCorrection()
      expect(
        sql('select row_to_json(ns) from public.notification_settings ns where volunteer_id = 2;'),
      ).toBe(before)
      assignMember()
      expect(sql('select count(*) from public.notification_log;')).toBe('0')
    })
  },
)
