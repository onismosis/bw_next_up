/* @vitest-environment jsdom */

import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMyAssignments, useRespondToAssignment } from './hooks'

vi.mock('@/lib/env', () => ({
  env: {
    VITE_PUBLIC_SUPABASE_URL: 'https://supabase.test',
    VITE_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
  },
}))

const server = setupServer()
let queryClient: QueryClient
let requestUrl: URL | undefined

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})
afterAll(() => {
  server.close()
})

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  requestUrl = undefined
  server.use(
    http.get('https://supabase.test/rest/v1/assignments', ({ request }) => {
      requestUrl = new URL(request.url)
      return HttpResponse.json([])
    }),
    http.delete('https://supabase.test/rest/v1/notification_log', () => HttpResponse.json([])),
  )
})

afterEach(() => {
  cleanup()
  queryClient.clear()
  server.resetHandlers()
  vi.useRealTimers()
})

describe('member schedule query', () => {
  it('filters out assignments whose events are in the past, not just their embedded event', async () => {
    const { result } = renderHook(() => useMyAssignments(7), { wrapper })
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(requestUrl?.searchParams.get('volunteer_id')).toBe('eq.7')
    expect(requestUrl?.searchParams.get('select')).toBe('*,events!inner(id,date,name,time)')
  })

  it('orders the assignments themselves by event date', async () => {
    const { result } = renderHook(() => useMyAssignments(7), { wrapper })
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(requestUrl?.searchParams.get('order')).toBe('events(date).asc')
    expect(requestUrl?.searchParams.has('events.order')).toBe(false)
  })

  it('keeps today included until midnight in the member local calendar', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 9, 4, 23, 30))

    const { result } = renderHook(() => useMyAssignments(7), { wrapper })
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(requestUrl?.searchParams.get('events.date')).toBe('gte.2026-10-04')
  })

  it('preserves server failures as query errors', async () => {
    server.use(
      http.get('https://supabase.test/rest/v1/assignments', () =>
        HttpResponse.json({ message: 'Schedule unavailable' }, { status: 500 }),
      ),
    )
    const { result } = renderHook(() => useMyAssignments(7), { wrapper })
    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(result.current.error).toMatchObject({ message: 'Schedule unavailable' })
  })
})

describe('assignment RSVP mutation', () => {
  it('patches the status and clears the reason when accepting', async () => {
    let patchUrl: URL | undefined
    let patchBody: unknown
    server.use(
      http.patch('https://supabase.test/rest/v1/assignments', async ({ request }) => {
        patchUrl = new URL(request.url)
        patchBody = await request.json()
        return HttpResponse.json([])
      }),
    )

    const { result } = renderHook(() => useRespondToAssignment(3), { wrapper })
    await result.current.mutateAsync({ id: 11, status: 'accepted' })

    expect(patchUrl?.searchParams.get('id')).toBe('eq.11')
    expect(patchBody).toMatchObject({ status: 'accepted', response_reason: null })
    expect(typeof (patchBody as { responded_at?: unknown }).responded_at).toBe('string')
  })

  it('persists the decline reason when declining', async () => {
    let patchBody: unknown
    server.use(
      http.patch('https://supabase.test/rest/v1/assignments', async ({ request }) => {
        patchBody = await request.json()
        return HttpResponse.json([])
      }),
    )

    const { result } = renderHook(() => useRespondToAssignment(3), { wrapper })
    queryClient.setQueryData(['assignments', 'volunteer', 7], [])
    await result.current.mutateAsync({ id: 11, status: 'declined', reason: 'Away that weekend' })

    expect(patchBody).toMatchObject({
      status: 'declined',
      response_reason: 'Away that weekend',
    })
    expect(typeof (patchBody as { responded_at?: unknown }).responded_at).toBe('string')
    await waitFor(() => {
      expect(queryClient.getQueryState(['assignments', 'volunteer', 7])?.isInvalidated).toBe(true)
    })
  })
})
