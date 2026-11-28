import { expect, test, type Page } from '@playwright/test'
import {
  installAuth,
  memberVolunteer,
  mockSupabaseRest,
  openNotifications,
  type Row,
} from './helpers'

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 27, 12))
})

const event = {
  id: 3,
  date: '2026-12-06',
  name: 'Sunday Worship',
  created_at: '2026-11-01T00:00:00Z',
}

const bandmate = {
  ...memberVolunteer,
  id: 8,
  auth_id: 'auth-bandmate',
  name: 'Sam Strings',
  email: 'sam@example.com',
  vocal_parts: [],
  instruments: ['Violin'],
}

const myAssignment: Row = {
  id: 11,
  event_id: event.id,
  volunteer_id: memberVolunteer.id,
  role: 'BGV',
  status: 'pending',
  response_reason: null,
  created_at: '2026-11-01T00:00:00Z',
}

const bandmateAssignment: Row = {
  id: 12,
  event_id: event.id,
  volunteer_id: bandmate.id,
  role: 'Instrumentalist',
  status: 'accepted',
  response_reason: null,
  created_at: '2026-11-01T00:00:00Z',
}

const notification: Row = {
  id: 1,
  volunteer_id: memberVolunteer.id,
  type: 'assignment',
  title: 'New assignment',
  message:
    'You have been scheduled for Sunday Worship on 2026-12-06 as BGV. Your part: Alto. Squad: Mia Member (BGV, Alto), Sam Strings (Instrumentalist, Violin)',
  link: '/member/schedule',
  event_id: event.id,
  assignment_id: 11,
  read: false,
  created_at: '2026-11-01T00:00:00Z',
}

function backend(page: Page) {
  return mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }, bandmate],
    events: [event],
    assignments: [myAssignment, bandmateAssignment],
    notification_log: [notification],
  })
}

test('an assignment notification shows what, when, own part and the squad', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  backend(page)

  await page.goto('/member/schedule')
  await openNotifications(page)
  await page.getByRole('button', { name: 'View assignment' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Hide assignment details' })).toBeFocused()

  await expect(page.getByText('New assignment').first()).toBeVisible()
  await expect(page.getByText('What:').locator('..').getByText('Sunday Worship')).toBeVisible()
  await expect(page.getByText('When:').locator('..').getByText('2026-12-06')).toBeVisible()
  await expect(
    page.getByText('Your part:').locator('..').getByText('BGV · Alto', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Sam Strings — Instrumentalist · Violin')).toBeVisible()
  await expect(page.getByText('Mia Member — BGV · Alto')).toBeVisible()
})

test('a member can accept straight from the notification', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = backend(page)

  await page.goto('/member/schedule')
  await openNotifications(page)
  await page.getByRole('button', { name: 'View assignment' }).click()
  await page
    .getByRole('dialog', { name: 'Notifications' })
    .getByRole('button', { name: 'Accept' })
    .click()
  await expect(page.getByText('Assignment accepted.')).toBeVisible()

  await page
    .getByRole('dialog', { name: 'Notifications' })
    .getByRole('button', { name: 'Close' })
    .click()

  // The schedule reflects the response...
  await expect(page.locator('main').getByText('Accepted')).toBeVisible()
  expect(state.assignments.find((row) => row.id === 11)).toMatchObject({
    status: 'accepted',
    response_reason: null,
  })

  // ...and the notification is removed.
  await openNotifications(page)
  await expect(page.locator('[data-assignment-notification]')).toHaveCount(0)
  await expect(page.getByText('No notifications.')).toBeVisible()
})

test('a member can decline with a reason straight from the notification', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = backend(page)

  await page.goto('/member/schedule')
  await openNotifications(page)
  await page.getByRole('button', { name: 'View assignment' }).click()
  await page
    .locator('[data-assignment-notification]')
    .getByRole('button', { name: 'Decline' })
    .click()
  await page.getByLabel('Reason for declining').fill('Family trip that weekend')
  await page.getByRole('button', { name: 'Send decline' }).click()

  await page
    .getByRole('dialog', { name: 'Notifications' })
    .getByRole('button', { name: 'Close' })
    .click()
  await expect(page.locator('main').getByText('Declined')).toBeVisible()
  expect(state.assignments.find((row) => row.id === 11)).toMatchObject({
    status: 'declined',
    response_reason: 'Family trip that weekend',
  })

  await openNotifications(page)
  await expect(page.locator('[data-assignment-notification]')).toHaveCount(0)
})

test('a plain notification still renders without assignment details', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }],
    notification_log: [
      {
        id: 2,
        volunteer_id: memberVolunteer.id,
        type: 'reminder',
        title: 'Service reminder',
        message: 'You serve this Sunday.',
        link: '/member/schedule',
        event_id: null,
        assignment_id: null,
        read: false,
        created_at: '2026-11-01T00:00:00Z',
      },
    ],
  })

  await page.goto('/member/schedule')
  await openNotifications(page)

  await expect(page.getByText('Service reminder')).toBeVisible()
  await expect(page.getByText('You serve this Sunday.')).toBeVisible()
})
