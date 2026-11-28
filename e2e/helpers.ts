import type { Page } from '@playwright/test'

export const SUPABASE_URL = 'https://mock.supabase.co'
export const AUTH_TOKEN_KEY = 'sb-mock-auth-token'

export interface VolunteerRow {
  id: number
  auth_id: string | null
  name: string
  email: string
  avatar_url: string | null
  role: 'admin' | 'member'
  vocal_parts: ('Soprano' | 'Alto' | 'Tenor')[]
  instruments: string[]
  contact: string | null
  song_editor_granted_until: string | null
  created_at: string
}

export const adminVolunteer: VolunteerRow = {
  id: 1,
  auth_id: 'auth-admin',
  name: 'Ada Admin',
  email: 'ada@example.com',
  avatar_url: null,
  role: 'admin',
  vocal_parts: [],
  instruments: [],
  contact: null,
  song_editor_granted_until: null,
  created_at: '2026-01-01T00:00:00Z',
}

export const memberVolunteer: VolunteerRow = {
  id: 7,
  auth_id: 'auth-member',
  name: 'Mia Member',
  email: 'mia@example.com',
  avatar_url: null,
  role: 'member',
  vocal_parts: ['Alto'],
  instruments: ['Keyboard'],
  contact: null,
  song_editor_granted_until: null,
  created_at: '2026-01-01T00:00:00Z',
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** Navigates the roster calendar to the month of the given YYYY-MM-DD date. */
export async function goToCalendarMonth(page: Page, date: string) {
  const [year, month] = date.split('-')
  const label = `${MONTH_NAMES[Number(month) - 1]} ${year}`
  for (let i = 0; i < 12; i++) {
    const heading = page.getByRole('heading', { level: 2, name: label })
    if (await heading.isVisible().catch(() => false)) return
    const current = await page
      .getByRole('heading', { level: 2, name: new RegExp(MONTH_NAMES.join('|')) })
      .textContent()
    const previous = new Date(`1 ${current ?? ''}`) > new Date(`1 ${label}`)
    await page.getByRole('button', { name: previous ? 'Previous month' : 'Next month' }).click()
  }
  throw new Error(`Calendar month ${label} not reachable`)
}

/** Opens the notification dropdown if it is not already open. */
export async function openNotifications(page: Page) {
  const dropdown = page.getByRole('dialog', { name: 'Notifications' })
  if (!(await dropdown.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Notifications' }).click()
  }
  return dropdown
}

/** Installs a fake Supabase session in localStorage before app scripts run. */
export async function installAuth(page: Page, volunteer: VolunteerRow) {
  await page.addInitScript(
    ({ key, volunteer }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          access_token: 'fake-access-token',
          refresh_token: 'fake-refresh-token',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: {
            id: volunteer.auth_id,
            aud: 'authenticated',
            role: 'authenticated',
            email: volunteer.email,
            user_metadata: { full_name: volunteer.name },
            app_metadata: {},
          },
        }),
      )
    },
    { key: AUTH_TOKEN_KEY, volunteer },
  )
  await page.route(`${SUPABASE_URL}/auth/v1/user`, (route) =>
    route.fulfill({
      json: {
        id: volunteer.auth_id,
        aud: 'authenticated',
        role: 'authenticated',
        email: volunteer.email,
        user_metadata: { full_name: volunteer.name, avatar_url: null },
        app_metadata: {},
        created_at: volunteer.created_at,
      },
    }),
  )
}

export type Row = Record<string, unknown> & { id?: number }

export type TableFixture = Record<string, Row[]>

export interface Relation {
  /** FK column on the current table pointing at the related table (one) or vice versa (many). */
  column: string
  table: string
  kind: 'one' | 'many'
  /** Relations available on the related table, for nested embeds. */
  relations?: Record<string, Relation>
}

const VOLUNTEERS_RELATIONS = {
  volunteers: { column: 'volunteer_id', table: 'volunteers', kind: 'one' },
  events: { column: 'event_id', table: 'events', kind: 'one' },
} satisfies Record<string, Relation>

const RELATIONS: Record<string, Record<string, Relation>> = {
  assignments: VOLUNTEERS_RELATIONS,
  blockouts: { volunteers: VOLUNTEERS_RELATIONS.volunteers },
  events: {},
  songs: {
    song_links: { column: 'song_id', table: 'song_links', kind: 'many' },
  },
  playlists: {
    playlist_songs: {
      column: 'playlist_id',
      table: 'playlist_songs',
      kind: 'many',
      relations: {
        songs: { column: 'song_id', table: 'songs', kind: 'one' },
      },
    },
  },
  event_songs: {
    songs: { column: 'song_id', table: 'songs', kind: 'one' },
  },
  event_playlists: {
    playlists: { column: 'playlist_id', table: 'playlists', kind: 'one' },
  },
  playlist_songs: {
    songs: { column: 'song_id', table: 'songs', kind: 'one' },
  },
}

/**
 * Minimal in-memory emulation of the PostgREST surface the app uses:
 * GET (with embedded resources and dotted filters), POST, PATCH and DELETE
 * with `col=op.value` filters on /rest/v1/:table.
 * Returns the live state so specs can assert on stored rows.
 */
export function mockSupabaseRest(page: Page, fixtures: TableFixture) {
  const state: TableFixture = {}
  for (const [table, rows] of Object.entries(fixtures)) {
    state[table] = rows.map((row) => ({ ...row }))
  }

  const embedValue = (
    row: Row,
    path: string[],
    relations: Record<string, Relation> | undefined,
  ): unknown => {
    const [head, ...rest] = path
    const relation = relations?.[head]
    if (!relation) {
      // Scalar column on the current embed level (e.g. events.date).
      return row[head]
    }
    const rows = state[relation.table] ?? []
    if (relation.kind === 'one') {
      const related = rows.find((candidate) => candidate.id === row[relation.column])
      if (!related) return undefined
      return rest.length === 0 ? related : embedValue(related, rest, relation.relations)
    }
    const related = rows.filter((candidate) => candidate[relation.column] === row.id)
    return related
  }

  const parseValue = (raw: string): unknown => {
    if (raw === 'null') return null
    if (raw === 'true') return true
    if (raw === 'false') return false
    const numeric = Number(raw)
    return Number.isNaN(numeric) ? raw : numeric
  }

  const filter = (rows: Row[], table: string, params: URLSearchParams): Row[] =>
    rows.filter((row) => {
      for (const [key, rawValue] of params.entries()) {
        if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(key)) continue
        const dot = rawValue.indexOf('.')
        if (dot === -1) return false
        const op = rawValue.slice(0, dot)
        const rawExpected = rawValue.slice(dot + 1)

        let actual: unknown
        let present = true
        if (key.includes('.')) {
          actual = embedValue(row, key.split('.'), RELATIONS[table])
          if (actual === undefined) present = false
        } else {
          actual = row[key]
        }

        switch (op) {
          case 'eq':
            if (!present || String(actual) !== rawExpected) return false
            break
          case 'gte':
            if (!present || !(String(actual) >= rawExpected)) return false
            break
          case 'gt':
            if (!present || !(String(actual) > rawExpected)) return false
            break
          case 'lte':
            if (!present || !(String(actual) <= rawExpected)) return false
            break
          case 'lt':
            if (!present || !(String(actual) < rawExpected)) return false
            break
          case 'is':
            if (!present || actual !== parseValue(rawExpected)) return false
            break
          case 'in': {
            const candidates = rawExpected
              .slice(1, -1)
              .split(',')
              .map((entry) => entry.trim())
            if (!candidates.includes(String(actual))) return false
            break
          }
          default:
            return false
        }
      }
      return true
    })

  const selectIncludes = (select: string, name: string): boolean =>
    new RegExp(`(^|[,(])\\s*${name}\\s*[!(,]`).test(select)

  const expand = (row: Row, table: string, select: string): Row => {
    const relations: Record<string, Relation> | undefined = RELATIONS[table]
    if (!relations) return { ...row }
    const result: Row = { ...row }
    for (const [name, relation] of Object.entries(relations)) {
      if (!selectIncludes(select, name)) continue
      const relatedRows = state[relation.table] ?? []
      const nested = new RegExp(`${name}(?:!\\w+)?\\(([^)]*)\\)`).exec(select)?.[1] ?? ''
      if (relation.kind === 'one') {
        const related = relatedRows.find((candidate) => candidate.id === row[relation.column])
        result[name] = related ? expand(related, relation.table, nested) : null
      } else {
        result[name] = relatedRows
          .filter((candidate) => candidate[relation.column] === row.id)
          .map((candidate) => (nested ? expand(candidate, relation.table, nested) : candidate))
      }
    }
    return result
  }

  const sortRows = (rows: Row[], params: URLSearchParams): Row[] => {
    const order = params.get('order')
    if (!order) return rows
    const [columnSpec, direction] = order.split('.')
    // Supports plain columns and embedded order such as events(date).
    const embedMatch = /^(\w+)\((\w+)\)$/.exec(columnSpec)
    const asText = (value: unknown): string =>
      typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
        ? String(value)
        : ''
    const value = (row: Row): string => {
      if (embedMatch) {
        const embed = row[embedMatch[1]] as Row | null
        return embed ? asText(embed[embedMatch[2]]) : ''
      }
      return asText(row[columnSpec])
    }
    return [...rows].sort((a, b) => {
      const av = value(a)
      const bv = value(b)
      return direction === 'desc' ? bv.localeCompare(av) : av.localeCompare(bv)
    })
  }

  page.route(`${SUPABASE_URL}/rest/v1/**`, async (route) => {
    const request = route.request()
    const rawUrl = request.url()
    const url = new URL(rawUrl)
    const table = url.pathname.replace('/rest/v1/', '').split('/')[0]
    const rows = state[table] ?? (state[table] = [])
    const method = request.method()
    const select = url.searchParams.get('select') ?? ''
    // `.single()`/`.maybeSingle()` rely on the server unwrapping rows to an
    // object via the PostgREST object Accept header.
    const wantsObject = (request.headers().accept ?? '').includes(
      'application/vnd.pgrst.object+json',
    )
    const fulfillRows = (result: Row[]): ReturnType<typeof route.fulfill> => {
      if (!wantsObject) return route.fulfill({ json: result })
      if (result.length === 1) return route.fulfill({ json: result[0] })
      return route.fulfill({
        status: 406,
        json: {
          code: 'PGRST116',
          message: 'JSON object requested, multiple (or no) rows returned',
        },
      })
    }

    if (method === 'GET') {
      const innerJoin = selectIncludes(select, 'events!inner') || select.includes('!inner')
      let result = filter(rows, table, url.searchParams)
      if (innerJoin) {
        result = result.filter((row) =>
          select
            .split(',')
            .filter((part) => part.includes('!inner'))
            .every((part) => {
              const name = part.trim().split('!')[0]
              const relations: Record<string, Relation> | undefined = RELATIONS[table]
              const relation = relations?.[name]
              if (!relation) return row[name] != null
              return (
                (state[relation.table] ?? []).find(
                  (candidate) => candidate.id === row[relation.column],
                ) != null
              )
            }),
        )
      }
      result = sortRows(result, url.searchParams)
      const limit = url.searchParams.get('limit')
      if (limit) result = result.slice(0, Number(limit))
      const expanded = result.map((row) => (select ? expand(row, table, select) : { ...row }))
      return fulfillRows(expanded)
    }

    if (method === 'POST') {
      const body = request.postDataJSON() as Row | Row[]
      const inserted = Array.isArray(body) ? body : [body]
      for (const entry of inserted) {
        rows.push({
          ...entry,
          id: entry.id ?? Math.max(0, ...rows.map((r) => r.id ?? 0)) + 1,
          created_at: entry.created_at ?? new Date().toISOString(),
        })
      }
      const created = rows
        .slice(-inserted.length)
        .map((row) => (select ? expand(row, table, select) : { ...row }))
      return fulfillRows(created)
    }

    const matching = filter(rows, table, url.searchParams)
    if (method === 'PATCH') {
      const body = request.postDataJSON() as Row
      for (const row of matching) Object.assign(row, body)
      return fulfillRows(matching.map((row) => (select ? expand(row, table, select) : { ...row })))
    }
    if (method === 'DELETE') {
      state[table] = rows.filter((row) => !matching.includes(row))
      return route.fulfill({ json: [] })
    }
    return route.fulfill({ status: 405, json: { message: 'unsupported' } })
  })

  // Realtime is not emulated; fail the websocket fast so channels error quietly.
  page.route('wss://mock.supabase.co/**', (route) => route.abort())

  return state
}
