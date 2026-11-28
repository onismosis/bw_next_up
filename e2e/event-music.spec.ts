import { expect, test } from '@playwright/test'
import {
  adminVolunteer,
  goToCalendarMonth,
  installAuth,
  mockSupabaseRest,
  type Row,
} from './helpers'

const event: Row = {
  id: 3,
  date: '2026-12-06',
  name: 'Sunday Worship',
  created_at: '2026-11-01T00:00:00Z',
}

const songs = [
  { id: 1, title: 'Amazing Grace', artist: null, lyrics: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 2, title: 'Blessed Be', artist: null, lyrics: null, created_at: '2026-01-01T00:00:00Z' },
]

const playlists = [{ id: 10, name: 'playlist-1', created_at: '2026-01-01T00:00:00Z' }]

test('an admin can add an existing song to an event from the modal', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }],
    events: [event],
    songs,
    song_links: [],
    playlists,
    playlist_songs: [],
    event_songs: [],
    event_playlists: [],
    assignments: [],
    notification_log: [],
  })

  await page.goto('/admin/roster')
  await goToCalendarMonth(page, '2026-12-06')
  await page.getByRole('button', { name: 'Sunday Worship' }).click()
  await page.getByRole('button', { name: /Songs & Playlists/ }).click()

  const dialog = page.getByRole('dialog', { name: /Songs and playlists for Sunday Worship/ })
  await dialog.getByRole('textbox', { name: 'Search songs to add' }).fill('Amazing Grace')
  await expect(dialog.getByText('Amazing Grace')).toBeVisible()

  await dialog.getByRole('button', { name: 'Add', exact: true }).first().click()

  await expect(dialog.getByText('1 attached to this event')).toBeVisible()
  await expect.poll(() => state.event_songs[0]).toMatchObject({ event_id: 3, song_id: 1 })
})

test('an admin can create a new playlist and attach it to the event', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }],
    events: [event],
    songs,
    song_links: [],
    playlists: [],
    playlist_songs: [],
    event_songs: [],
    event_playlists: [],
    assignments: [],
    notification_log: [],
  })

  await page.goto('/admin/roster')
  await goToCalendarMonth(page, '2026-12-06')
  await page.getByRole('button', { name: 'Sunday Worship' }).click()
  await page.getByRole('button', { name: /Songs & Playlists/ }).click()

  const dialog = page.getByRole('dialog', { name: /Songs and playlists for Sunday Worship/ })
  await dialog.getByRole('tab', { name: 'Playlists' }).click()

  const nameInput = dialog.getByLabel('New playlist name')
  await expect(nameInput).toHaveAttribute('placeholder', 'playlist-1')
  await dialog.getByRole('button', { name: '+ New Playlist' }).click()

  await expect(dialog.getByText('playlist-1')).toBeVisible()
  await expect.poll(() => state.playlists[0]?.name).toBe('playlist-1')
  await expect.poll(() => state.event_playlists[0]).toMatchObject({ event_id: 3, playlist_id: 1 })
})

test('an admin can create a new song and attach it to the event', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }],
    events: [event],
    songs: [],
    song_links: [],
    playlists: [],
    playlist_songs: [],
    event_songs: [],
    event_playlists: [],
    assignments: [],
    notification_log: [],
  })

  await page.goto('/admin/roster')
  await goToCalendarMonth(page, '2026-12-06')
  await page.getByRole('button', { name: 'Sunday Worship' }).click()
  await page.getByRole('button', { name: /Songs & Playlists/ }).click()

  const dialog = page.getByRole('dialog', { name: /Songs and playlists for Sunday Worship/ })
  await dialog.getByRole('button', { name: '+ New Song' }).click()

  const songDialog = page.getByRole('dialog').filter({ hasText: 'Add Song' })
  await songDialog.getByRole('textbox', { name: 'Title' }).fill('New Song')
  await songDialog.getByRole('button', { name: 'Save' }).click()

  await expect(dialog.getByText('New Song')).toBeVisible()
  await expect.poll(() => state.songs.some((song) => song.title === 'New Song')).toBe(true)
  await expect.poll(() => state.event_songs[0]).toMatchObject({ event_id: 3 })
})
