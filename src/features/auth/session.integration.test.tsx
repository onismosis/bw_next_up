/* @vitest-environment jsdom */

import { Buffer } from 'node:buffer'
import { StrictMode } from 'react'
import { createClient, processLock, type SupabaseClient, type User } from '@supabase/supabase-js'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Database } from '@/types/database.types'
import { getCurrentVolunteer, type Volunteer } from './api'
import { useInitAuth } from './hooks'
import { requireAdminLoader } from './loaders'
import { useAuthStore } from './store'

const sdk = vi.hoisted(() => ({ client: undefined as SupabaseClient<Database> | undefined }))
vi.mock('@/lib/supabase', () => ({
  get supabase() {
    if (!sdk.client) throw new Error('Test client has not been initialized')
    return sdk.client
  },
}))

const user: User = {
  id: '11111111-1111-4111-8111-111111111111',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'alex@example.test',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-09-30T00:00:00Z',
}
const volunteer: Volunteer = {
  id: 7,
  auth_id: user.id,
  name: 'Alex',
  email: 'alex@example.test',
  avatar_url: null,
  role: 'admin',
  vocal_parts: [],
  instruments: [],
  contact: null,
  song_editor_granted_until: null,
  created_at: user.created_at,
}
const storageKey = 'sb-auth-lock-regression-auth-token'
const storedValues = new Map<string, string>()
const storage = {
  getItem: (key: string) => storedValues.get(key) ?? null,
  setItem: (key: string, value: string) => {
    storedValues.set(key, value)
  },
  removeItem: (key: string) => {
    storedValues.delete(key)
  },
}

function makeToken(expiresAt: number) {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return [
    encode({ alg: 'HS256', typ: 'JWT' }),
    encode({ sub: user.id, aud: user.aud, role: user.role, exp: expiresAt }),
    Buffer.from('test-signature').toString('base64url'),
  ].join('.')
}

describe('seeded protected-page initialization with the real Supabase SDK', () => {
  afterEach(async () => {
    cleanup()
    await sdk.client?.auth.stopAutoRefresh()
    await sdk.client?.realtime.disconnect()
    storedValues.clear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    useAuthStore.setState({ session: { status: 'loading' } })
  })

  it('finishes auth, profile reads, and the admin loader under StrictMode without a lock stall', async () => {
    // Only browser storage and HTTP are substituted; auth event dispatch,
    // getSession, lock queuing, and PostgREST access-token lookup are the real SDK.
    vi.stubGlobal('BroadcastChannel', undefined)
    vi.stubGlobal('localStorage', storage)
    const warning = vi.spyOn(console, 'warn')
    const expiresAt = Math.floor(Date.now() / 1000) + 3600
    storage.setItem(
      storageKey,
      JSON.stringify({
        access_token: makeToken(expiresAt),
        refresh_token: 'test-only-refresh',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: expiresAt,
        user,
      }),
    )
    const requests: string[] = []
    const mockFetch: typeof fetch = (input) => {
      const url = new URL(input instanceof Request ? input.url : String(input))
      requests.push(url.pathname)
      if (url.origin !== 'http://auth.example.test') throw new Error('Unexpected request origin')
      if (url.pathname === '/auth/v1/user') return Promise.resolve(Response.json(user))
      if (url.pathname === '/rest/v1/volunteers') return Promise.resolve(Response.json([volunteer]))
      throw new Error('Unexpected request: ' + url.pathname)
    }
    sdk.client = createClient<Database>('http://auth.example.test', 'test-only', {
      auth: {
        storage,
        storageKey,
        persistSession: true,
        autoRefreshToken: false,
        lock: processLock,
      },
      global: { fetch: mockFetch },
    })

    renderHook(
      () => {
        useInitAuth()
      },
      { wrapper: StrictMode },
    )
    await expect(
      requireAdminLoader({ request: new Request('http://app.test/admin/roster') }),
    ).resolves.toBeNull()
    await waitFor(() => {
      expect(useAuthStore.getState().session).toEqual({
        status: 'authenticated',
        volunteerId: volunteer.id,
        role: 'admin',
        name: volunteer.name,
        grantedUntil: null,
      })
    })
    await expect(getCurrentVolunteer(user.id)).resolves.toEqual(volunteer)
    expect(requests).toContain('/auth/v1/user')
    expect(requests.filter((path) => path === '/rest/v1/volunteers').length).toBeGreaterThan(1)
    expect(
      warning.mock.calls.some((args) => /lock.*(timed out|not released)/i.test(String(args[0]))),
    ).toBe(false)
  }, 4000)
})
