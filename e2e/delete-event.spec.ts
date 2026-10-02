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

const assignment: Row = {
  id: 11,
  event_id: 3,
  volunteer_id: adminVolunteer.id,
  role: 'BGV',
  status: 'pending',
  response_reason: null,
  created_at: '2026-11-01T00:00:00Z',
}

test('an admin can delete an event from the roster page', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }],
    events: [event],
    assignments: [assignment],
    notification_log: [],
  })

  await page.goto('/admin/roster')
  await goToCalendarMonth(page, '2026-12-06')

  // Open the event from the calendar.
  await page.getByRole('button', { name: 'Sunday Worship' }).click()
  await expect(page.getByRole('button', { name: 'Delete Event' })).toBeVisible()

  page.on('dialog', (dialog) => {
    void dialog.accept()
  })
  await page.getByRole('button', { name: 'Delete Event' }).click()

  await expect(page.getByRole('button', { name: 'Sunday Worship' })).toBeHidden()
  expect(state.events).toHaveLength(0)
})

test('cancelling the confirmation keeps the event', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }],
    events: [event],
    assignments: [assignment],
    notification_log: [],
  })

  await page.goto('/admin/roster')
  await goToCalendarMonth(page, '2026-12-06')
  await page.getByRole('button', { name: 'Sunday Worship' }).click()

  page.on('dialog', (dialog) => {
    void dialog.dismiss()
  })
  await page.getByRole('button', { name: 'Delete Event' }).click()

  await expect(page.getByRole('button', { name: 'Sunday Worship' })).toBeVisible()
  expect(state.events).toHaveLength(1)
})
