/* @vitest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const noop = vi.fn()
import { queryKeys } from '@/lib/queryKeys'
import type { Event } from '../api'
import {
  addPlaylistToEvent,
  addSongToEvent,
  getEventPlaylists,
  getEventSongs,
  removeSongFromEvent,
} from '../api'
import { EventMusicDialog } from './EventMusicDialog'

vi.mock('../api', () => ({
  addSongToEvent: vi.fn(),
  removeSongFromEvent: vi.fn(),
  addPlaylistToEvent: vi.fn(),
  removePlaylistFromEvent: vi.fn(),
  getEventSongs: vi.fn(),
  getEventPlaylists: vi.fn(),
}))

vi.mock('@/features/songs/api', async () => {
  const actual = await import('@/features/songs/api')
  return {
    ...actual,
    createSong: vi.fn(),
    createPlaylist: vi.fn(),
    getPlaylists: vi.fn(),
    getSongs: vi.fn(),
  }
})

import { createPlaylist, getSongs } from '@/features/songs/api'

const event: Event = {
  id: 3,
  name: 'Sunday Worship',
  date: '2026-12-06',
  created_at: '2026-11-01T00:00:00Z',
}

const songs = [
  {
    id: 1,
    title: 'Amazing Grace',
    artist: null,
    lyrics: null,
    created_at: '2026-01-01T00:00:00Z',
    song_links: [],
  },
  {
    id: 2,
    title: 'Blessed Be',
    artist: null,
    lyrics: null,
    created_at: '2026-01-01T00:00:00Z',
    song_links: [],
  },
]

const playlists = [
  {
    id: 10,
    name: 'Sunday Set',
    created_at: '2026-01-01T00:00:00Z',
    playlist_songs: [],
  },
]

let queryClient: QueryClient

function renderDialog() {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  queryClient.setQueryData(queryKeys.songs.all(), songs)
  queryClient.setQueryData(queryKeys.playlists.all(), playlists)
  render(
    <QueryClientProvider client={queryClient}>
      <EventMusicDialog event={event} onClose={noop} />
    </QueryClientProvider>,
  )
}

describe('EventMusicDialog', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getEventSongs).mockResolvedValue([])
    vi.mocked(getEventPlaylists).mockResolvedValue([])
    vi.mocked(getSongs).mockResolvedValue(songs)
    vi.mocked(addSongToEvent).mockResolvedValue()
    vi.mocked(addPlaylistToEvent).mockResolvedValue()
    vi.mocked(removeSongFromEvent).mockResolvedValue()
    vi.mocked(createPlaylist).mockResolvedValue({
      id: 20,
      name: 'playlist-1',
      created_at: '2026-01-01T00:00:00Z',
    })
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
  })

  it('lists the song library with add actions', async () => {
    renderDialog()

    expect(await screen.findByText('Amazing Grace')).toBeTruthy()
    expect(screen.getByText('Blessed Be')).toBeTruthy()
    const addButtons = screen.getAllByRole('button', { name: 'Add' })
    expect(addButtons.length).toBeGreaterThanOrEqual(2)
  })

  it('marks songs already attached to the event', async () => {
    vi.mocked(getEventSongs).mockResolvedValue([{ song_id: 1, songs: null }])
    renderDialog()

    expect(await screen.findByText('✓ Added — remove?')).toBeTruthy()
  })

  it('adds an existing song to the event', async () => {
    const user = userEvent.setup()
    renderDialog()

    const addButton = (await screen.findAllByRole('button', { name: 'Add' }))[0]
    if (!addButton) throw new Error('Add button missing')
    await user.click(addButton)

    await waitFor(() => {
      expect(addSongToEvent).toHaveBeenCalledWith(3, 1)
    })
  })

  it('creates a new song and attaches it to the event', async () => {
    const { createSong } = await import('@/features/songs/api')
    vi.mocked(createSong).mockResolvedValue({
      id: 30,
      title: 'New Song',
      artist: null,
      lyrics: null,
      created_at: '2026-01-01T00:00:00Z',
      song_links: [],
    })
    const user = userEvent.setup()
    renderDialog()

    await user.click(await screen.findByRole('button', { name: '+ New Song' }))
    // SongForm's Title input is the first textbox in the dialog.
    const titleBox = screen.getAllByRole('textbox')[0]
    if (!titleBox) throw new Error('Title input missing')
    await user.type(titleBox, 'New Song')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(createSong).toHaveBeenCalled()
    })
    await waitFor(() => {
      expect(addSongToEvent).toHaveBeenCalledWith(3, 30)
    })
  })

  it('removes an attached song', async () => {
    vi.mocked(getEventSongs).mockResolvedValue([{ song_id: 1, songs: null }])
    const user = userEvent.setup()
    renderDialog()

    await user.click(await screen.findByRole('button', { name: '✓ Added — remove?' }))

    await waitFor(() => {
      expect(removeSongFromEvent).toHaveBeenCalledWith(3, 1)
    })
  })

  it('adds an existing playlist on the playlists tab', async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.click(screen.getByRole('tab', { name: 'Playlists' }))
    await user.click(await screen.findByRole('button', { name: 'Add' }))

    await waitFor(() => {
      expect(addPlaylistToEvent).toHaveBeenCalledWith(3, 10)
    })
  })

  it('creates a new playlist with the default name and attaches it', async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.click(screen.getByRole('tab', { name: 'Playlists' }))
    const nameInput = screen.getByLabelText('New playlist name')
    // One playlist exists ("Sunday Set"), so the increment continues at 2.
    expect(nameInput.getAttribute('placeholder')).toBe('playlist-2')
    await user.click(screen.getByRole('button', { name: '+ New Playlist' }))

    await waitFor(() => {
      expect(createPlaylist).toHaveBeenCalledWith('playlist-2', expect.anything())
    })
    await waitFor(() => {
      expect(addPlaylistToEvent).toHaveBeenCalledWith(3, 20)
    })
  })
})
