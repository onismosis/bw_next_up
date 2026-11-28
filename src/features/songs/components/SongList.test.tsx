/* @vitest-environment jsdom */

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SongWithLinks } from '../api'
import { SongList } from './SongList'

const createMutate = vi.fn()
const updateMutate = vi.fn()
const deleteMutate = vi.fn()

vi.mock('../hooks', () => ({
  useCreateSong: () => ({ mutate: createMutate, isPending: false }),
  useUpdateSong: () => ({ mutate: updateMutate, isPending: false }),
  useDeleteSong: () => ({ mutate: deleteMutate, isPending: false }),
  usePlaylists: () => ({ data: [], isLoading: false }),
  useCreatePlaylist: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePlaylist: () => ({ mutate: vi.fn(), isPending: false }),
  useAddSongToPlaylist: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveSongFromPlaylist: () => ({ mutate: vi.fn(), isPending: false }),
}))

const song: SongWithLinks = {
  id: 1,
  title: 'Free Indeed',
  artist: 'Timothy Reddick',
  lyrics: null,
  created_at: '2026-04-24T00:00:00.000Z',
  song_links: [],
}

describe('SongList', () => {
  beforeEach(() => {
    createMutate.mockReset()
    updateMutate.mockReset()
    deleteMutate.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('does not delete when confirmation is cancelled', async () => {
    const user = userEvent.setup()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)

    render(<SongList songs={[song]} canEdit={true} canEditPlaylists={true} />)

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(confirmSpy).toHaveBeenCalledWith('Delete "Free Indeed"? This cannot be undone.')
    expect(deleteMutate).not.toHaveBeenCalled()

    confirmSpy.mockRestore()
  })

  it('deletes when confirmation is accepted', async () => {
    const user = userEvent.setup()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<SongList songs={[song]} canEdit={true} canEditPlaylists={true} />)

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(deleteMutate).toHaveBeenCalledWith(1)

    confirmSpy.mockRestore()
  })
})
