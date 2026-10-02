/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SongForm } from './SongForm'

describe('SongForm link metadata autofill', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('defaults the source to YouTube and shows the URL field first', () => {
    render(<SongForm onSubmit={vi.fn()} isPending={false} onClose={vi.fn()} />)

    const url = screen.getByPlaceholderText('https://...')
    const source = screen.getByRole('combobox')
    expect(source.value).toBe('YouTube')
    expect(url.compareDocumentPosition(screen.getByLabelText('Title *'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('debounces then fills title and author from a YouTube URL', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ title: 'Free Indeed', author_name: 'Timothy Reddick' }),
        }),
      ),
    )

    render(<SongForm onSubmit={vi.fn()} isPending={false} onClose={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://www.youtube.com/watch?v=abc123' },
    })

    const title = screen.getByLabelText('Title *')
    const artist = screen.getByLabelText('Artist')

    expect(title.value).toBe('')
    expect(fetch).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(300)

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(
      'https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabc123&format=json',
    )
    expect(title.value).toBe('Free Indeed')
    expect(artist.value).toBe('Timothy Reddick')
  })

  it('does not call the lookup before the debounce elapses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve({ title: 'Free Indeed' }) }),
      ),
    )

    render(<SongForm onSubmit={vi.fn()} isPending={false} onClose={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://open.spotify.com/track/abc123' },
    })

    await vi.advanceTimersByTimeAsync(299)
    expect(fetch).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('fills only the title from a Spotify URL, leaving the artist untouched', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve({ title: 'Free Indeed' }) }),
      ),
    )

    render(<SongForm onSubmit={vi.fn()} isPending={false} onClose={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://open.spotify.com/track/abc123' },
    })

    await vi.advanceTimersByTimeAsync(300)

    const title = screen.getByLabelText('Title *')
    const artist = screen.getByLabelText('Artist')

    expect(title.value).toBe('Free Indeed')
    expect(artist.value).toBe('')
  })

  it('does not overwrite a title the user already entered', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ title: 'From oEmbed', author_name: 'Someone' }),
        }),
      ),
    )

    render(<SongForm onSubmit={vi.fn()} isPending={false} onClose={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'My Title' } })
    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://youtu.be/abc123' },
    })

    await vi.advanceTimersByTimeAsync(300)

    expect(fetch).toHaveBeenCalled()
    expect(screen.getByLabelText('Title *').value).toBe('My Title')
  })

  it('submits without blank link rows', async () => {
    vi.useRealTimers()
    const onSubmit = vi.fn()
    render(<SongForm onSubmit={onSubmit} isPending={false} onClose={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'My Title' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'My Title', links: [] }),
      )
    })
  })
})
