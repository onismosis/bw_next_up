import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { getLinkInfo } from './link-info'

const server = setupServer(
  http.get('https://open.spotify.com/oembed', () =>
    HttpResponse.json({ title: 'Free Indeed', thumbnail_url: 'https://i.scdn.co/image/abc123' }),
  ),
  http.get('https://www.youtube.com/oembed', () =>
    HttpResponse.json({ title: 'Free Indeed (Live)', author_name: 'Timothy Reddick' }),
  ),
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

describe('getLinkInfo', () => {
  it('resolves Spotify links to a title with no author', async () => {
    await expect(getLinkInfo('https://open.spotify.com/track/abc123')).resolves.toEqual({
      title: 'Free Indeed',
      author: null,
    })
  })

  it('resolves YouTube links to a title and channel', async () => {
    await expect(getLinkInfo('https://www.youtube.com/watch?v=abc123')).resolves.toEqual({
      title: 'Free Indeed (Live)',
      author: 'Timothy Reddick',
    })
  })

  it('returns null for unsupported URLs', async () => {
    await expect(getLinkInfo('https://example.com/song')).resolves.toBeNull()
  })
})
