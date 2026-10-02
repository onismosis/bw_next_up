import { describe, expect, it } from 'vitest'
import { getYouTubeThumbnailCandidates, getYouTubeVideoId } from './youtube'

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
