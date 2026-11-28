/* @vitest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/queryKeys'
import type { PlaylistWithSongs, SongWithLinks } from '../api'
import { createPlaylist } from '../api'
import { PlaylistSection } from './PlaylistSection'

vi.mock('../api', async () => {
  const original = await import('../api')
  return {
    ...original,
    createPlaylist: vi.fn(),
    deletePlaylist: vi.fn(),
    addSongToPlaylist: vi.fn(),
    removeSongFromPlaylist: vi.fn(),
    getPlaylists: vi.fn(),
  }
})

import { getPlaylists } from '../api'

const songs: SongWithLinks[] = [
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

function playlistWith(entry: { id: number; name: string; songIds: number[] }): PlaylistWithSongs {
  return {
    id: entry.id,
    name: entry.name,
    created_at: '2026-01-01T00:00:00Z',
    playlist_songs: entry.songIds.map((songId) => ({
      playlist_id: entry.id,
      song_id: songId,
      position: 0,
      songs: songs.find((song) => song.id === songId) ?? null,
    })),
  }
}

let queryClient: QueryClient

function renderSection(playlists: PlaylistWithSongs[] = []) {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  queryClient.setQueryData(queryKeys.playlists.all(), playlists)
  queryClient.setQueryData(queryKeys.songs.all(), songs)
  render(
    <QueryClientProvider client={queryClient}>
      <PlaylistSection songs={songs} canEdit />
    </QueryClientProvider>,
  )
}

describe('PlaylistSection', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getPlaylists).mockResolvedValue([])
    vi.mocked(createPlaylist).mockImplementation((name: string) =>
      Promise.resolve({
        id: 99,
        name,
        created_at: '2026-01-01T00:00:00Z',
      }),
    )
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
  })

  it('suggests the next playlist-n as a greyed-out default', async () => {
    renderSection([playlistWith({ id: 1, name: 'playlist-1', songIds: [] })])

    await userEvent.setup().click(screen.getByRole('button', { name: '+ New Playlist' }))

    const input = screen.getByLabelText('Playlist name')
    expect(input.getAttribute('placeholder')).toBe('playlist-2')
    expect(input.getAttribute('placeholder')).toBeTruthy()
  })

  it('creates a playlist with the default name when left empty', async () => {
    const user = userEvent.setup()
    renderSection()

    await user.click(screen.getByRole('button', { name: '+ New Playlist' }))
    await user.click(screen.getByRole('button', { name: 'Create' }))

    expect(createPlaylist).toHaveBeenCalledWith('playlist-1', expect.anything())
  })

  it('creates a playlist with the typed name when provided', async () => {
    const user = userEvent.setup()
    renderSection()

    await user.click(screen.getByRole('button', { name: '+ New Playlist' }))
    await user.type(screen.getByLabelText('Playlist name'), 'Sunday Set')
    await user.click(screen.getByRole('button', { name: 'Create' }))

    expect(createPlaylist).toHaveBeenCalledWith('Sunday Set', expect.anything())
  })

  it('lists playlists with their song count', async () => {
    renderSection([playlistWith({ id: 1, name: 'Sunday Set', songIds: [1, 2] })])

    expect(await screen.findByText('2 songs')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Sunday Set/ })).toBeTruthy()
  })

  it('adds an existing song to a playlist', async () => {
    const { addSongToPlaylist } = await import('../api')
    vi.mocked(addSongToPlaylist).mockResolvedValue()
    const user = userEvent.setup()
    renderSection([playlistWith({ id: 1, name: 'Sunday Set', songIds: [1] })])

    await user.click(await screen.findByRole('button', { name: /Sunday Set/ }))
    await user.selectOptions(screen.getByLabelText('Add song to Sunday Set'), '2')

    expect(addSongToPlaylist).toHaveBeenCalledWith(1, 2)
  })

  it('removes a song from a playlist', async () => {
    const { removeSongFromPlaylist } = await import('../api')
    vi.mocked(removeSongFromPlaylist).mockResolvedValue()
    const user = userEvent.setup()
    renderSection([playlistWith({ id: 1, name: 'Sunday Set', songIds: [1] })])

    await user.click(await screen.findByRole('button', { name: /Sunday Set/ }))
    await user.click(screen.getByRole('button', { name: 'Remove Amazing Grace from Sunday Set' }))

    expect(removeSongFromPlaylist).toHaveBeenCalledWith(1, 1)
  })

  it('deletes a playlist after confirmation', async () => {
    const { deletePlaylist } = await import('../api')
    vi.mocked(deletePlaylist).mockResolvedValue()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderSection([playlistWith({ id: 1, name: 'Sunday Set', songIds: [] })])

    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    expect(deletePlaylist).toHaveBeenCalledWith(1, expect.anything())
  })
})
