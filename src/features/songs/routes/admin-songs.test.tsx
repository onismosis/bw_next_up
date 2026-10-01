/* @vitest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SongWithLinks } from '../api'
import AdminSongsPage from './admin-songs'

vi.mock('@/lib/env', () => ({
  env: {
    VITE_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    VITE_PUBLIC_SUPABASE_ANON_KEY: 'test-key',
  },
}))

const endpoint = 'https://test.supabase.co/rest/v1'
const song: SongWithLinks = {
  id: 1,
  title: 'New Song',
  artist: 'Test Artist',
  lyrics: null,
  created_at: '2026-09-30T00:00:00Z',
  song_links: [],
}
let songs: SongWithLinks[]
let reads: number
let queryClient: QueryClient

const server = setupServer(
  http.get(`${endpoint}/songs`, ({ request }) => {
    reads += 1
    const id = new URL(request.url).searchParams.get('id')
    return HttpResponse.json(id ? songs.find((entry) => `eq.${String(entry.id)}` === id) : songs)
  }),
  http.post(`${endpoint}/songs`, async ({ request }) => {
    const payload: unknown = await request.json()
    expect(payload).toEqual({ title: song.title, artist: song.artist, lyrics: '' })
    songs = [{ ...song }]
    return HttpResponse.json(song)
  }),
  http.patch(`${endpoint}/songs`, async ({ request }) => {
    const payload: unknown = await request.json()
    expect(payload).toEqual({ title: 'Updated Song', artist: song.artist, lyrics: '' })
    const updated = { ...song, title: 'Updated Song' }
    songs = [updated]
    return HttpResponse.json(updated)
  }),
  http.delete(`${endpoint}/song_links`, () => new HttpResponse(null, { status: 204 })),
  http.delete(`${endpoint}/songs`, () => {
    songs = []
    return new HttpResponse(null, { status: 204 })
  }),
)

function renderPage() {
  render(
    <QueryClientProvider client={queryClient}>
      <AdminSongsPage />
    </QueryClientProvider>,
  )
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})
afterAll(() => {
  server.close()
})
beforeEach(() => {
  songs = []
  reads = 0
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})
afterEach(() => {
  cleanup()
  queryClient.clear()
  server.resetHandlers()
  vi.restoreAllMocks()
})

describe('song saves with live queries', () => {
  it('shows a newly saved song and keeps it visible after the list refetches', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })
    await user.click(screen.getByRole('button', { name: '+ Add Song' }))
    const fields = within(screen.getByRole('dialog')).getAllByRole('textbox')
    const title = fields[0]
    const artist = fields[1]
    if (!title || !artist) throw new Error('Song form fields are missing')
    await user.type(title, song.title)
    await user.type(artist, song.artist ?? '')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByText(song.title)
    await waitFor(() => {
      expect(reads).toBeGreaterThanOrEqual(3)
      expect(queryClient.isFetching()).toBe(0)
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(screen.getByText(song.title)).toBeTruthy()
  })

  it('shows an edited song after saving and refetching without a page reload', async () => {
    songs = [{ ...song }]
    const user = userEvent.setup()
    renderPage()
    await screen.findByText(song.title)
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const title = screen.getByDisplayValue(song.title)
    await user.clear(title)
    await user.type(title, 'Updated Song')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByText('Updated Song')
    await waitFor(() => {
      expect(reads).toBeGreaterThanOrEqual(3)
      expect(queryClient.isFetching()).toBe(0)
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(screen.queryByText(song.title)).toBeNull()
  })

  it('removes a deleted song without a page reload', async () => {
    songs = [{ ...song }]
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderPage()
    await screen.findByText(song.title)
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await screen.findByText('No songs in the list yet.')
    await waitFor(() => {
      expect(reads).toBeGreaterThanOrEqual(2)
      expect(queryClient.isFetching()).toBe(0)
    })
    expect(screen.queryByText(song.title)).toBeNull()
  })
})
