import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

// Opt-in real PostgreSQL tests for the admin response-alert trigger. Requires
// local Unix-socket Docker and a cached postgres:17-alpine image.
// NOTIFICATION_SQL_TESTS=1 pnpm exec vitest run src/features/notifications/assignment-response.test.ts
const migrations = fileURLToPath(new URL('../../../supabase/migrations/', import.meta.url))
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

function assignMember() {
  sql("insert into public.assignments (event_id, volunteer_id, role) values (1, 2, 'BGV');")
}

function adminResponseCount() {
  return sql(
    "select count(*) from public.notification_log where type = 'assignment_response' and volunteer_id = 1;",
  )
}

describe.skipIf(process.env.NOTIFICATION_SQL_TESTS !== '1')(
  'assignment response alerts in PostgreSQL',
  () => {
    beforeAll(async () => {
      dockerHost = execFileSync(
        'docker',
        ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'],
        { encoding: 'utf8', timeout: 10000 },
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
        'bw-next-up.test=assignment-response',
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

      sql(
        "create schema auth; create table auth.users (id uuid primary key, email text not null, raw_user_meta_data jsonb default '{}'::jsonb); create function auth.uid() returns uuid language sql as 'select null::uuid';",
      )
      for (const name of readdirSync(migrations)
        .filter((name) => name.endsWith('.sql'))
        .sort()) {
        sql(readFileSync(join(migrations, name), 'utf8'))
      }
    }, 60000)

    afterAll(() => {
      if (containerId) docker(['rm', '--force', containerId])
    })

    beforeEach(() => {
      sql("create or replace function auth.uid() returns uuid language sql as 'select null::uuid';")
      sql(
        "truncate public.events, auth.users restart identity cascade; insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'admin@example.test'), ('22222222-2222-4222-8222-222222222222', 'member@example.test'); insert into public.events (name, date) values ('Sunday Worship', '2026-10-04');",
      )
    })

    it('stays quiet on a first accept', () => {
      assignMember()
      sql("update public.assignments set status = 'accepted' where volunteer_id = 2;")
      expect(adminResponseCount()).toBe('0')
    })

    it('alerts admins on a first decline, with the reason', () => {
      assignMember()
      sql(
        "update public.assignments set status = 'declined', response_reason = 'Away' where volunteer_id = 2;",
      )
      expect(adminResponseCount()).toBe('1')
      expect(
        sql("select message from public.notification_log where type = 'assignment_response';"),
      ).toBe('member@example.test declined Sunday Worship on 2026-10-04. Reason: Away')
    })

    it('alerts admins when an existing response changes', () => {
      assignMember()
      sql("update public.assignments set status = 'accepted' where volunteer_id = 2;")
      sql("update public.assignments set status = 'declined' where volunteer_id = 2;")
      expect(adminResponseCount()).toBe('1')
      expect(
        sql("select message from public.notification_log where type = 'assignment_response';"),
      ).toBe('member@example.test declined Sunday Worship on 2026-10-04 (was accepted).')
    })

    it('coalesces repeated flips into one alert per member and event', () => {
      assignMember()
      sql("update public.assignments set status = 'accepted' where volunteer_id = 2;")
      sql("update public.assignments set status = 'declined' where volunteer_id = 2;")
      sql("update public.assignments set status = 'accepted' where volunteer_id = 2;")
      expect(adminResponseCount()).toBe('1')
      expect(
        sql("select message from public.notification_log where type = 'assignment_response';"),
      ).toBe('member@example.test accepted Sunday Worship on 2026-10-04 (was declined).')
    })

    it('notifies a row-less admin by default', () => {
      expect(sql('select count(*) from public.notification_settings where volunteer_id = 1;')).toBe(
        '0',
      )
      assignMember()
      sql("update public.assignments set status = 'declined' where volunteer_id = 2;")
      expect(adminResponseCount()).toBe('1')
    })

    it('honours an admin opt-out', () => {
      sql(
        'insert into public.notification_settings (volunteer_id, notify_on_response) values (1, false);',
      )
      assignMember()
      sql("update public.assignments set status = 'declined' where volunteer_id = 2;")
      expect(adminResponseCount()).toBe('0')
    })

    it('skips the admin who recorded the response', () => {
      // Pretend the admin (volunteer 1) is the caller recording their own answer.
      sql(
        "create or replace function auth.uid() returns uuid language sql as 'select ''11111111-1111-4111-8111-111111111111''::uuid';",
      )
      // Admin 1 is the volunteer responding to their own assignment.
      sql("insert into public.assignments (event_id, volunteer_id, role) values (1, 1, 'BGV');")
      sql("update public.assignments set status = 'declined' where volunteer_id = 1;")
      expect(adminResponseCount()).toBe('0')
    })
  },
)
