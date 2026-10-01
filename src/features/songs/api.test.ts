/* @vitest-environment jsdom */

import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { grantSongEditor, revokeSongEditor, type SongEditorGrant } from './api'

vi.mock('@/lib/env', () => ({
  env: {
    VITE_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    VITE_PUBLIC_SUPABASE_ANON_KEY: 'test-key',
  },
}))

const endpoint = 'https://test.supabase.co/rest/v1'
const earlier = '2026-10-04T23:59:00.000Z'
const later = '2026-10-11T23:59:00.000Z'
let grants: SongEditorGrant[]
let permissionUpdates: unknown[]

function grant(id: number, expiresAt: string): SongEditorGrant {
  return {
    id,
    volunteer_id: 2,
    granted_by: 1,
    granted_at: '2026-09-30T12:00:00.000Z',
    expires_at: expiresAt,
    revoked_at: null,
  }
}

const server = setupServer(
  http.post(`${endpoint}/song_editor_grants`, async ({ request }) => {
    const payload = (await request.json()) as Pick<
      SongEditorGrant,
      'volunteer_id' | 'granted_by' | 'expires_at'
    >
    grants.push({ ...grant(grants.length + 1, payload.expires_at), ...payload })
    return new HttpResponse(null, { status: 201 })
  }),
  http.patch(`${endpoint}/song_editor_grants`, async ({ request }) => {
    const id = new URL(request.url).searchParams.get('id')
    const payload = (await request.json()) as Pick<SongEditorGrant, 'revoked_at'>
    grants = grants.map((entry) =>
      `eq.${String(entry.id)}` === id ? { ...entry, ...payload } : entry,
    )
    return new HttpResponse(null, { status: 204 })
  }),
  http.get(`${endpoint}/song_editor_grants`, ({ request }) => {
    const params = new URL(request.url).searchParams
    expect(params.get('volunteer_id')).toBe('eq.2')
    expect(params.get('revoked_at')).toBe('is.null')
    expect(params.get('expires_at')).toBe(`gt.${new Date().toISOString()}`)
    expect(params.get('order')).toBe('expires_at.desc')
    expect(params.get('limit')).toBe('1')
    const active = grants
      .filter(
        (entry) =>
          entry.volunteer_id === 2 && !entry.revoked_at && new Date(entry.expires_at) > new Date(),
      )
      .sort((a, b) => b.expires_at.localeCompare(a.expires_at))
    return HttpResponse.json(active.slice(0, 1).map(({ expires_at }) => ({ expires_at })))
  }),
  http.patch(`${endpoint}/volunteers`, async ({ request }) => {
    expect(new URL(request.url).searchParams.get('id')).toBe('eq.2')
    permissionUpdates.push(await request.json())
    return new HttpResponse(null, { status: 204 })
  }),
)

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})
afterAll(() => {
  server.close()
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-09-30T12:00:00.000Z'))
  grants = []
  permissionUpdates = []
})
afterEach(() => {
  server.resetHandlers()
  vi.useRealTimers()
})

describe('effective song editor permission', () => {
  it('extends permission when a later grant is added', async () => {
    grants = [grant(1, earlier)]
    await grantSongEditor(2, later, 1)
    expect(permissionUpdates).toEqual([{ song_editor_granted_until: later }])
  })

  it('does not shorten an existing longer grant when another grant is added', async () => {
    grants = [grant(1, later)]
    await grantSongEditor(2, earlier, 1)
    expect(permissionUpdates).toEqual([{ song_editor_granted_until: later }])
  })

  it.each([
    { revokedId: 1, remainingExpiry: later },
    { revokedId: 2, remainingExpiry: earlier },
  ])(
    'preserves remaining access when revoking grant $revokedId',
    async ({ revokedId, remainingExpiry }) => {
      grants = [grant(1, earlier), grant(2, later)]
      await revokeSongEditor(revokedId, 2)
      expect(grants.find((entry) => entry.id === revokedId)?.revoked_at).not.toBeNull()
      expect(permissionUpdates).toEqual([{ song_editor_granted_until: remainingExpiry }])
    },
  )

  it('clears permission when no active grant remains for the member', async () => {
    grants = [
      grant(1, earlier),
      grant(2, '2026-09-01T00:00:00.000Z'),
      { ...grant(3, later), revoked_at: '2026-09-29T00:00:00.000Z' },
      { ...grant(4, later), volunteer_id: 3 },
    ]
    await revokeSongEditor(1, 2)
    expect(permissionUpdates).toEqual([{ song_editor_granted_until: null }])
  })

  it('rejects a malformed expiry response without updating permission', async () => {
    grants = [grant(1, earlier), grant(2, later)]
    server.use(
      http.get(`${endpoint}/song_editor_grants`, () => HttpResponse.json([{ expires_at: 123 }])),
    )
    await expect(revokeSongEditor(1, 2)).rejects.toMatchObject({ name: 'ZodError' })
    expect(permissionUpdates).toEqual([])
  })

  it('does not clear permission if remaining grants cannot be read', async () => {
    grants = [grant(1, earlier), grant(2, later)]
    server.use(
      http.get(`${endpoint}/song_editor_grants`, () =>
        HttpResponse.json({ message: 'Grant lookup failed' }, { status: 500 }),
      ),
    )
    await expect(revokeSongEditor(1, 2)).rejects.toMatchObject({ message: 'Grant lookup failed' })
    expect(permissionUpdates).toEqual([])
  })
})
