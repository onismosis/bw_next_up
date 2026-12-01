import { expect, test } from '@playwright/test'
import { installAuth, memberVolunteer, mockSupabaseRest } from './helpers'

const songs = [
  { id: 1, title: 'Amazing Grace', artist: null, lyrics: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 2, title: 'Blessed Be', artist: null, lyrics: null, created_at: '2026-01-01T00:00:00Z' },
]

test('the songs page supports creating playlists', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = mockSupabaseRest(page, {
    songs,
    playlists: [],
    playlist_songs: [],
    volunteers: [{ ...memberVolunteer }],
  })

  await page.goto('/songs')
  await page.getByRole('button', { name: 'Playlists' }).click()

  await page.getByRole('button', { name: '+ New Playlist' }).click()

  // The name input suggests the next playlist-n greyed out as its placeholder.
  const nameInput = page.getByLabel('Playlist name')
  await expect(nameInput).toHaveAttribute('placeholder', 'playlist-1')

  // Leaving the name empty uses the default.
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText('playlist-1')).toBeVisible()
  await expect.poll(() => state.playlists[0]?.name).toBe('playlist-1')

  // The next suggestion increments.
  await page.getByRole('button', { name: '+ New Playlist' }).click()
  await expect(nameInput).toHaveAttribute('placeholder', 'playlist-2')
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText('playlist-2')).toBeVisible()
  await expect.poll(() => state.playlists[1]?.name).toBe('playlist-2')
})

test('a typed name wins over the default and songs can be added to the playlist', async ({
  page,
}) => {
  await installAuth(page, memberVolunteer)
  const state = mockSupabaseRest(page, {
    songs,
    playlists: [],
    playlist_songs: [],
    volunteers: [{ ...memberVolunteer }],
  })

  await page.goto('/songs')
  await page.getByRole('button', { name: 'Playlists' }).click()
  await page.getByRole('button', { name: '+ New Playlist' }).click()
  await page.getByLabel('Playlist name').fill('Sunday Set')
  await page.getByRole('button', { name: 'Create' }).click()

  await expect(page.getByText('Sunday Set')).toBeVisible()
  expect(state.playlists[0]).toMatchObject({ name: 'Sunday Set' })

  await page.getByRole('button', { name: /Sunday Set/ }).click()
  await page.getByLabel('Add song to Sunday Set').selectOption('1')

  await expect(
    page.locator('[data-playlist-id] p').filter({ hasText: 'Amazing Grace' }),
  ).toBeVisible()
  await expect.poll(() => state.playlist_songs[0]).toMatchObject({ playlist_id: 1, song_id: 1 })
})

test('guests can browse existing playlists without editing', async ({ page }) => {
  mockSupabaseRest(page, {
    songs,
    playlists: [{ id: 1, name: 'Sunday Set' }],
    playlist_songs: [{ playlist_id: 1, song_id: 1, position: 0 }],
  })
  await page.goto('/songs')
  await page.getByRole('button', { name: 'Playlists' }).click()
  await page.getByRole('button', { name: /Sunday Set/ }).click()
  await expect(page.getByText('Amazing Grace')).toBeVisible()
  await expect(page.getByRole('button', { name: '+ New Playlist' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0)
  await expect(page.getByLabel('Add song to Sunday Set')).toHaveCount(0)
})
