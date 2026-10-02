/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

    fireEvent.click(screen.getByText('+ Add Link'))
    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://www.youtube.com/watch?v=abc123' },
    })

    const title = screen.getAllByRole('textbox')[0] as HTMLInputElement
    const artist = screen.getAllByRole('textbox')[1] as HTMLInputElement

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

    fireEvent.click(screen.getByText('+ Add Link'))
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

    fireEvent.click(screen.getByText('+ Add Link'))
    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://open.spotify.com/track/abc123' },
    })

    await vi.advanceTimersByTimeAsync(300)

    const title = screen.getAllByRole('textbox')[0] as HTMLInputElement
    const artist = screen.getAllByRole('textbox')[1] as HTMLInputElement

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

    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'My Title' } })
    fireEvent.click(screen.getByText('+ Add Link'))
    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://youtu.be/abc123' },
    })

    await vi.advanceTimersByTimeAsync(300)

    expect(fetch).toHaveBeenCalled()
    const title = screen.getAllByRole('textbox')[0] as HTMLInputElement
    expect(title.value).toBe('My Title')
  })
})
