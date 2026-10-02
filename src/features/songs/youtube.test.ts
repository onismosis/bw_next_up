import { afterEach, describe, expect, it, vi } from 'vitest'
import { getYouTubeInfo, getYouTubeThumbnailCandidates, getYouTubeVideoId } from './youtube'

describe('getYouTubeVideoId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtube.com/watch?v=abc123&t=30s', 'abc123'],
    ['https://youtu.be/abc123', 'abc123'],
    ['https://www.youtube.com/embed/abc123', 'abc123'],
    ['https://www.youtube.com/shorts/abc123', 'abc123'],
    ['https://www.youtube.com/live/abc123', 'abc123'],
    ['https://www.youtube-nocookie.com/embed/abc123', 'abc123'],
    ['http://youtube.com/watch?v=abc123', 'abc123'],
  ])('extracts the id from %s', (url, expected) => {
    expect(getYouTubeVideoId(url)).toBe(expected)
  })

  it.each([
    ['https://open.spotify.com/track/abc123'],
    ['https://example.com/watch?v=abc123'],
    ['https://youtu.be.notyoutube.com/watch?v=abc123'],
    ['not a url'],
    [''],
  ])('returns null for %s', (url) => {
    expect(getYouTubeVideoId(url)).toBeNull()
  })
})

describe('getYouTubeThumbnailCandidates', () => {
  it('tries max resolution first and falls back to high quality', () => {
    expect(getYouTubeThumbnailCandidates('abc123')).toEqual([
      'https://img.youtube.com/vi/abc123/maxresdefault.jpg',
      'https://img.youtube.com/vi/abc123/hqdefault.jpg',
    ])
  })
})

describe('getYouTubeInfo', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the title and channel name from the oEmbed response', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ title: 'Free Indeed', author_name: 'Timothy Reddick' }),
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getYouTubeInfo('https://www.youtube.com/watch?v=abc123')).resolves.toEqual({
      title: 'Free Indeed',
      author: 'Timothy Reddick',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabc123&format=json',
      { signal: undefined },
    )
  })

  it('returns null without fetching for non-YouTube URLs', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(getYouTubeInfo('https://open.spotify.com/track/abc123')).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('throws when the video is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) })),
    )

    await expect(getYouTubeInfo('https://youtu.be/abc123')).rejects.toThrow(
      'YouTube oEmbed request failed',
    )
  })
})
