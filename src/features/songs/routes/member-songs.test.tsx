/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SongWithLinks } from '../api'
import MemberSongsPage from './member-songs'
import PublicSongsPage from './public-songs'

let session: { status: string; grantedUntil?: string | null }
const song: SongWithLinks = {
  id: 1,
  title: 'Practice Song',
  artist: 'Test Artist',
  lyrics: 'First line\nSecond line',
  created_at: '2026-09-30T00:00:00.000Z',
  song_links: [{ id: 1, song_id: 1, type: 'YouTube', url: 'https://example.com/practice' }],
}
vi.mock('@/features/auth/hooks', () => ({ useSession: () => session }))
vi.mock('../hooks', () => ({
  useSongs: () => ({ data: [song], isLoading: false }),
  useCreateSong: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateSong: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteSong: () => ({ mutate: vi.fn(), isPending: false }),
  usePlaylists: () => ({ data: [], isLoading: false }),
  useCreatePlaylist: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePlaylist: () => ({ mutate: vi.fn(), isPending: false }),
  useAddSongToPlaylist: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveSongFromPlaylist: () => ({ mutate: vi.fn(), isPending: false }),
}))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-09-30T12:00:00.000Z'))
  session = { status: 'unauthenticated' }
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('public and member song library workflows', () => {
  it('lets public visitors read songs, open links, and expand lyrics without editing', () => {
    render(
      <MemoryRouter>
        <PublicSongsPage />
      </MemoryRouter>,
    )
    expect(screen.getByText(song.title)).toBeTruthy()
    expect(screen.getByText(song.artist ?? '')).toBeTruthy()
    const link = screen.getByRole('link', { name: 'YouTube' })
    expect(link.getAttribute('href')).toBe('https://example.com/practice')
    expect(link.getAttribute('target')).toBe('_blank')
    fireEvent.click(screen.getByRole('button', { name: /Show Lyrics/ }))
    expect(screen.getByText(/First line/).textContent).toBe(song.lyrics)
    expect(screen.queryByRole('button', { name: /Add Song|Edit|Delete/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login')
  })

  it.each([null, '2026-09-29T12:00:00.000Z', '2026-09-30T12:00:00.000Z'])(
    'keeps a member read-only when their grant is %s',
    (grantedUntil) => {
      session = { status: 'authenticated', grantedUntil }
      render(<MemberSongsPage />)
      expect(screen.getByText(song.title)).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Add Song|Edit|Delete/ })).toBeNull()
      expect(screen.queryByText(/Song editing enabled/)).toBeNull()
    },
  )

  it('lets a member with an active grant open both create and edit forms', () => {
    session = { status: 'authenticated', grantedUntil: '2026-10-04T23:59:00.000Z' }
    render(<MemberSongsPage />)
    expect(screen.getByText(/Song editing enabled/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '+ Add Song' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByDisplayValue(song.title)).toBeTruthy()
    expect(screen.getByDisplayValue('https://example.com/practice')).toBeTruthy()
  })
})
