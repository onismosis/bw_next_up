import { expect, test } from '@playwright/test'
import { mockSupabaseRest } from './helpers'

// 1x1 transparent PNG
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

const song = {
  id: 1,
  title: 'Free Indeed',
  artist: 'Timothy Reddick',
  lyrics: null,
  created_at: '2026-04-24T00:00:00.000Z',
  song_links: [
    { id: 2, song_id: 1, type: 'YouTube', url: 'https://www.youtube.com/watch?v=abc123' },
  ],
}

test('a YouTube song shows a thumbnail, falling back from maxres to hq', async ({ page }) => {
  const requested: string[] = []
  // Max resolution does not exist for this video; the app must fall back.
  await page.route('**/img.youtube.com/vi/abc123/*', (route) => {
    requested.push(route.request().url())
    if (route.request().url().includes('maxresdefault')) {
      return route.fulfill({ status: 404 })
    }
    return route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL })
  })
  mockSupabaseRest(page, { songs: [song], song_links: song.song_links })

  await page.goto('/songs')

  const thumbnail = page.getByTestId('youtube-thumbnail')
  await expect(thumbnail).toBeVisible()
  await expect.poll(() => requested.some((url) => url.includes('maxresdefault.jpg'))).toBe(true)
  await expect(thumbnail).toHaveAttribute('src', /hqdefault\.jpg/)
})

test('a song without a YouTube link shows no thumbnail', async ({ page }) => {
  mockSupabaseRest(page, {
    songs: [
      {
        id: 2,
        title: 'Spotify Only',
        artist: null,
        lyrics: null,
        created_at: '2026-04-24T00:00:00.000Z',
      },
    ],
    song_links: [{ id: 3, song_id: 2, type: 'Spotify', url: 'https://open.spotify.com/track/xyz' }],
  })

  await page.goto('/songs')

  await expect(page.getByText('Spotify Only')).toBeVisible()
  await expect(page.getByTestId('youtube-thumbnail')).toHaveCount(0)
})
