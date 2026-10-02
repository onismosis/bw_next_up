/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SongWithLinks } from '../api'
import { SongCard } from './SongCard'

const noop = vi.fn()

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ thumbnail_url: 'https://i.scdn.co/image/spotify-cover' }),
      }),
    ),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const song: SongWithLinks = {
  id: 1,
  title: 'Free Indeed',
  artist: 'Timothy Reddick',
  lyrics: null,
  created_at: '2026-04-24T00:00:00.000Z',
  song_links: [
    { id: 1, song_id: 1, type: 'Spotify', url: 'https://open.spotify.com/track/xyz' },
    { id: 2, song_id: 1, type: 'YouTube', url: 'https://www.youtube.com/watch?v=abc123' },
  ],
}

function renderCard(overrides: Partial<SongWithLinks> = {}) {
  return render(
    <SongCard song={{ ...song, ...overrides }} canEdit={false} onEdit={noop} onDelete={noop} />,
  )
}

describe('SongCard YouTube thumbnail', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows the max resolution thumbnail for a YouTube link', () => {
    renderCard()
    const thumb = screen.getByTestId('youtube-thumbnail')
    expect(thumb.getAttribute('src')).toBe('https://img.youtube.com/vi/abc123/maxresdefault.jpg')
    expect(thumb.getAttribute('alt')).toBe('Free Indeed video thumbnail')
  })

  it('falls back to the high quality thumbnail when max resolution fails', () => {
    renderCard()
    const thumb = screen.getByTestId('youtube-thumbnail')
    fireEvent.error(thumb)
    expect(thumb.getAttribute('src')).toBe('https://img.youtube.com/vi/abc123/hqdefault.jpg')
  })

  it('hides the thumbnail when every candidate fails', () => {
    renderCard()
    const thumb = screen.getByTestId('youtube-thumbnail')
    fireEvent.error(thumb)
    fireEvent.error(thumb)
    expect(screen.queryByTestId('youtube-thumbnail')).toBeNull()
  })

  it('shows a Spotify thumbnail when the song has no YouTube link', async () => {
    renderCard({
      song_links: [
        { id: 1, song_id: 1, type: 'Spotify', url: 'https://open.spotify.com/track/xyz' },
      ],
    })
    expect(screen.queryByTestId('youtube-thumbnail')).toBeNull()
    const thumb = await screen.findByTestId('spotify-thumbnail')
    expect(thumb.getAttribute('src')).toBe('https://i.scdn.co/image/spotify-cover')
    expect(thumb.getAttribute('alt')).toBe('Free Indeed album art')
  })

  it('prefers the YouTube thumbnail when both links exist', async () => {
    renderCard()
    expect(screen.getByTestId('youtube-thumbnail')).toBeTruthy()
    await waitFor(() => {
      expect(screen.queryByTestId('spotify-thumbnail')).toBeNull()
    })
  })
})

describe('SongCard clickable card', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('opens the first song link when the card is clicked', () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)
    renderCard()

    fireEvent.click(screen.getByRole('link', { name: 'Open Free Indeed' }))

    expect(open).toHaveBeenCalledWith(
      'https://open.spotify.com/track/xyz',
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('does not open a link when a tag is clicked', () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)
    renderCard()

    fireEvent.click(screen.getByRole('link', { name: 'YouTube' }))

    expect(open).not.toHaveBeenCalled()
  })

  it('does not open a link when an action button is clicked', () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)
    const onRemove = vi.fn()
    render(
      <SongCard song={song} canEdit={false} onEdit={noop} onDelete={noop} onRemove={onRemove} />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))

    expect(open).not.toHaveBeenCalled()
    expect(onRemove).toHaveBeenCalled()
  })

  it('is not clickable when the song has no links', () => {
    renderCard({ song_links: [] })
    expect(screen.queryByRole('link', { name: 'Open Free Indeed' })).toBeNull()
  })
})
