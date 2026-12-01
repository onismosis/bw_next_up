/* @vitest-environment jsdom */

import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session as AppSession } from '@/types/app.types'
import { resolveMembership } from './api'
import { useInitAuth } from './hooks'
import { useAuthStore } from './store'

const { getSession, onAuthStateChange, unsubscribe, replace } = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  unsubscribe: vi.fn(),
  replace: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession, onAuthStateChange } },
}))
vi.mock('./api', () => ({ resolveMembership: vi.fn() }))

const user: User = {
  id: 'member-auth-id',
  aud: 'authenticated',
  email: 'alex@example.test',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-09-30T00:00:00Z',
}
const volunteer = {
  status: 'authenticated',
  volunteerId: 7,
  name: 'Alex',
  role: 'member',
  grantedUntil: null,
} satisfies AppSession
let authListener: (event: AuthChangeEvent, session: Session | null) => void

describe('auth session lifecycle', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('location', { replace })
    useAuthStore.setState({ session: { status: 'loading' } })
    getSession.mockResolvedValue({ data: { session: { user } }, error: null })
    vi.mocked(resolveMembership).mockResolvedValue(volunteer)
    onAuthStateChange.mockImplementation((listener: typeof authListener) => {
      authListener = listener
      return { data: { subscription: { unsubscribe } } }
    })
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    useAuthStore.setState({ session: { status: 'loading' } })
  })

  it.each(['admin', 'member'] as const)(
    'restores an authenticated %s without redirecting',
    async (role) => {
      vi.mocked(resolveMembership).mockResolvedValue({ ...volunteer, role })
      renderHook(() => {
        useInitAuth()
      })

      await waitFor(() => {
        expect(useAuthStore.getState().session).toEqual({
          status: 'authenticated',
          volunteerId: volunteer.volunteerId,
          role,
          name: volunteer.name,
          grantedUntil: null,
        })
      })
      expect(replace).not.toHaveBeenCalled()
    },
  )

  it('leaves the protected application for login after an explicit sign-out', async () => {
    renderHook(() => {
      useInitAuth()
    })
    await waitFor(() => {
      expect(useAuthStore.getState().session.status).toBe('authenticated')
    })

    act(() => {
      authListener('SIGNED_OUT', null)
    })

    expect(useAuthStore.getState().session).toEqual({ status: 'guest' })
    expect(replace).toHaveBeenCalledExactlyOnceWith('/login')
  })

  it('keeps the public guest experience accessible during session initialization', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null })
    renderHook(() => {
      useInitAuth()
    })
    await waitFor(() => {
      expect(useAuthStore.getState().session.status).toBe('guest')
    })

    act(() => {
      authListener('INITIAL_SESSION', null)
    })

    expect(resolveMembership).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it.each(['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED'] as const)(
    'defers profile resolution until after the %s callback returns',
    async (event) => {
      vi.useFakeTimers()
      getSession.mockResolvedValue({ data: { session: null }, error: null })
      await act(async () => {
        renderHook(() => {
          useInitAuth()
        })
        await Promise.resolve()
      })
      const session: Session = {
        access_token: 'test-only-access-token',
        refresh_token: 'test-only-refresh-token',
        token_type: 'bearer',
        expires_in: 3600,
        user,
      }

      act(() => {
        authListener(event, session)
      })

      // Profile requests perform their own getSession call. They must not start
      // while the SDK is dispatching an event under its session lock.
      expect(resolveMembership).not.toHaveBeenCalled()
      await act(async () => {
        await vi.runOnlyPendingTimersAsync()
      })
      expect(resolveMembership).toHaveBeenCalledExactlyOnceWith(user.id)
      expect(useAuthStore.getState().session.status).toBe('authenticated')
    },
  )

  it('cancels deferred profile work when the auth initializer unmounts', async () => {
    vi.useFakeTimers()
    getSession.mockResolvedValue({ data: { session: null }, error: null })
    const { unmount } = renderHook(() => {
      useInitAuth()
    })
    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      authListener('SIGNED_IN', {
        access_token: 'test-only-access-token',
        refresh_token: 'test-only-refresh-token',
        token_type: 'bearer',
        expires_in: 3600,
        user,
      })
    })
    unmount()
    await act(async () => {
      await vi.runOnlyPendingTimersAsync()
    })

    expect(resolveMembership).not.toHaveBeenCalled()
    expect(useAuthStore.getState().session.status).toBe('guest')
  })

  it('unsubscribes from auth events when unmounted', async () => {
    const { unmount } = renderHook(() => {
      useInitAuth()
    })
    await waitFor(() => {
      expect(useAuthStore.getState().session.status).toBe('authenticated')
    })

    unmount()

    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})
