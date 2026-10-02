import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { getSpotifyInfo, getSpotifyThumbnail, isSpotifyUrl } from './spotify'

const server = setupServer(
  http.get('https://open.spotify.com/oembed', ({ request }) => {
    const target = new URL(request.url).searchParams.get('url')
    if (target === 'https://open.spotify.com/track/missing') {
      return new HttpResponse(null, { status: 404 })
    }
    return HttpResponse.json({
      title: 'Free Indeed',
      thumbnail_url: 'https://i.scdn.co/image/abc123',
    })
  }),
)

beforeAll(() => {
  server.listen()
})

afterEach(() => {
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})

describe('isSpotifyUrl', () => {
  it.each([
    'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
    'https://open.spotify.com/album/abc123',
    'http://open.spotify.com/playlist/abc123',
  ])('accepts %s', (url) => {
    expect(isSpotifyUrl(url)).toBe(true)
  })

  it.each([
    ['https://example.com/track/abc123'],
    ['https://open.spotify.com.evil.com/track/abc123'],
    ['https://www.youtube.com/watch?v=abc123'],
    ['not a url'],
    [''],
  ])('rejects %s', (url) => {
    expect(isSpotifyUrl(url)).toBe(false)
  })
})

describe('getSpotifyThumbnail', () => {
  it('returns the thumbnail URL from the oEmbed response', async () => {
    await expect(
      getSpotifyThumbnail('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'),
    ).resolves.toBe('https://i.scdn.co/image/abc123')
  })

  it('returns null without fetching for non-Spotify URLs', async () => {
    await expect(getSpotifyThumbnail('https://example.com/track/abc123')).resolves.toBeNull()
  })

  it('throws when the oEmbed request fails', async () => {
    await expect(getSpotifyThumbnail('https://open.spotify.com/track/missing')).rejects.toThrow(
      'Spotify oEmbed request failed',
    )
  })
})

describe('getSpotifyInfo', () => {
  it('returns the title and a null author from the oEmbed response', async () => {
    await expect(
      getSpotifyInfo('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'),
    ).resolves.toEqual({ title: 'Free Indeed', author: null })
  })

  it('returns null without fetching for non-Spotify URLs', async () => {
    await expect(getSpotifyInfo('https://example.com/track/abc123')).resolves.toBeNull()
  })

  it('throws when the resource is unavailable', async () => {
    await expect(getSpotifyInfo('https://open.spotify.com/track/missing')).rejects.toThrow(
      'Spotify oEmbed request failed',
    )
  })
})
