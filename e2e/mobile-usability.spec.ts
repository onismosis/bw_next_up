/// <reference lib="dom" />

import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  adminVolunteer,
  installAuth,
  memberVolunteer,
  mockSupabaseRest,
  openNotifications,
} from './helpers'

test.use({ viewport: { width: 390, height: 660 }, hasTouch: true })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 27, 12))
})

async function expectContained(page: Page, target: Locator) {
  await expect(target).toBeVisible()
  const bounds = await target.boundingBox()
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('The phone viewport was not configured')
  expect(bounds?.x).toBeGreaterThanOrEqual(0)
  expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(viewport.width)
  expect((bounds?.y ?? 0) + (bounds?.height ?? 0)).toBeLessThanOrEqual(viewport.height)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
}

test('a long phone inbox scrolls and filters independently', async ({ page }, testInfo) => {
  await installAuth(page, memberVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }],
    notification_log: Array.from({ length: 35 }, (_, index) => ({
      id: index + 1,
      volunteer_id: memberVolunteer.id,
      type: 'reminder',
      title: `Service reminder ${String(index + 1)}`,
      message: 'Please check the updated rehearsal time before Sunday.',
      event_id: null,
      assignment_id: null,
      read: index % 2 === 0,
      created_at: '2026-11-27T10:00:00Z',
    })),
  })
  await page.goto('/member/schedule')
  const dialog = await openNotifications(page)
  await expect(dialog.getByRole('article')).toHaveCount(35)
  await expectContained(page, dialog)
  await dialog.getByRole('article').last().scrollIntoViewIfNeeded()
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport()
  await dialog.getByLabel(/Unread only/).check()
  await expect(dialog.getByRole('article')).toHaveCount(17)
  await page.screenshot({ path: testInfo.outputPath('inbox.png') })
})

test('the phone volunteer picker can search and override a blockout', async ({
  page,
}, testInfo) => {
  await installAuth(page, adminVolunteer)
  const event = { id: 3, name: 'Sunday Worship', date: '2026-11-29' }
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }, { ...memberVolunteer }],
    events: [event],
    assignments: [],
    blockouts: [],
  })
  await page.goto('/admin/roster')
  await page.getByRole('button', { name: 'Sunday Worship' }).click()
  await page.getByRole('button', { name: '+ Assign Volunteer' }).click()
  const picker = page.getByRole('dialog', { name: /Assign Volunteer/ })
  await picker.getByRole('searchbox').fill(memberVolunteer.name)
  await expect(picker.getByRole('listitem')).toHaveCount(1)
  const assign = picker.getByRole('button', { name: 'Assign', exact: true })
  await expect(assign).toBeEnabled()
  await expect(picker.getByText('Blocked out')).toHaveCount(0)
  state.blockouts.push({
    id: 1,
    volunteer_id: memberVolunteer.id,
    start_date: '2026-11-28',
    end_date: event.date,
    reason: 'Travelling',
  })
  await assign.click()
  const confirm = page.getByRole('dialog', { name: 'Confirm blockout override' })
  await expect(confirm).toBeVisible()
  expect(state.assignments).toHaveLength(0)
  await page.keyboard.press('Escape')
  await expect(confirm).toBeHidden()
  await expect(picker.getByText('Blocked out')).toBeVisible()
  await expectContained(page, picker)
  await page.screenshot({ path: testInfo.outputPath('volunteer-picker.png') })
  await picker.getByRole('button', { name: 'Assign', exact: true }).click()
  await confirm.getByRole('button', { name: 'Assign anyway' }).click()
  await expect(picker).toBeHidden()
  expect(state.assignments[0]?.volunteer_id).toBe(memberVolunteer.id)
})

test('a blockout spanning months stays visible and expired entries are opt-in', async ({
  page,
}, testInfo) => {
  await installAuth(page, memberVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }],
    blockouts: [
      {
        id: 1,
        volunteer_id: memberVolunteer.id,
        start_date: '2026-11-03',
        end_date: '2026-11-10',
        reason: 'Past trip',
      },
      {
        id: 2,
        volunteer_id: memberVolunteer.id,
        start_date: '2026-11-26',
        end_date: '2026-12-02',
        reason: 'Family visit',
      },
    ],
  })
  await page.goto('/member/blockouts')
  await expect(page.getByText('Family visit')).toBeVisible()
  await expect(page.getByText('Past trip')).toHaveCount(0)
  await page.getByLabel('Show past blockouts').check()
  await page.getByRole('button', { name: '2026-11-10, 1 blockout' }).click()
  await expect(page.getByText('Past trip')).toBeVisible()
  await page.getByRole('button', { name: 'Next month' }).click()
  await page.getByRole('button', { name: '2026-12-02, 1 blockout' }).click()
  await expect(page.getByText('Family visit')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('blockout-calendar.png') })
})

test('the phone song library wraps long titles and filters by artist', async ({
  page,
}, testInfo) => {
  const title = 'You are the pillar that holds my life Master Jesus'
  mockSupabaseRest(page, {
    songs: [
      { id: 1, title, artist: 'Nathaniel Bassey', lyrics: 'Lyrics for the rehearsal' },
      { id: 2, title: 'Another song', artist: 'Another artist', lyrics: null },
    ],
    song_links: [],
    playlists: [],
  })
  await page.goto('/songs')
  await page.getByRole('searchbox', { name: 'Search songs' }).fill('bassey')
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText('Another song')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show Lyrics' }).click()
  await expect(page.getByText('Lyrics for the rehearsal')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.screenshot({ path: testInfo.outputPath('song-library.png') })
  await page.getByRole('button', { name: 'Playlists' }).click()
  await expect(page.getByRole('region', { name: 'Playlists' })).toBeVisible()
})

test('a failed blockout save stays visible and a successful retry opens its date', async ({
  page,
}) => {
  await installAuth(page, memberVolunteer)
  mockSupabaseRest(page, { volunteers: [{ ...memberVolunteer }], blockouts: [] })
  let failSave = true
  await page.route('**/rest/v1/blockouts*', async (route) => {
    if (failSave && route.request().method() === 'POST') {
      await route.fulfill({ status: 500, json: { message: 'Save failed' } })
    } else {
      await route.fallback()
    }
  })
  await page.goto('/member/blockouts')
  await page.getByRole('button', { name: '+ Add Blockout' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add Blockout' })
  await dialog.getByLabel('Start Date').fill('2026-12-07')
  await dialog.getByLabel('End Date').fill('2026-12-08')
  await dialog.getByLabel('Reason').fill('Away for rehearsal')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Could not save the blockout. Try again.')
  failSave = false
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('heading', { name: 'December 2026' })).toBeVisible()
  await expect(page.getByRole('button', { name: '2026-12-07, 1 blockout' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText('Away for rehearsal')).toBeVisible()
})

test('a failed playlist save shows an error inside the form', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  mockSupabaseRest(page, { songs: [], playlists: [], volunteers: [{ ...memberVolunteer }] })
  await page.route('**/rest/v1/playlists*', async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ status: 500, json: { message: 'Save failed' } })
    } else {
      await route.fallback()
    }
  })
  await page.goto('/songs')
  await page.getByRole('button', { name: 'Playlists' }).click()
  await page.getByRole('button', { name: '+ New Playlist' }).click()
  const dialog = page.getByRole('dialog', { name: 'New Playlist' })
  await dialog.getByLabel('Playlist name').fill('Sunday set')
  await dialog.getByRole('button', { name: 'Create' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Could not create the playlist. Try again.')
  await expect(dialog.getByLabel('Playlist name')).toHaveValue('Sunday set')
})
