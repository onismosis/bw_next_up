import { expect, test, type Page } from '@playwright/test'
import { installAuth, memberVolunteer, mockSupabaseRest } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 27, 12))
})

const event = {
  id: 3,
  date: '2026-12-06',
  name: 'Sunday Worship',
  created_at: '2026-11-01T00:00:00Z',
}

const pendingAssignment = {
  id: 11,
  event_id: event.id,
  volunteer_id: memberVolunteer.id,
  role: 'BGV',
  status: 'pending',
  response_reason: null,
  created_at: '2026-11-01T00:00:00Z',
}

function memberBackend(page: Page) {
  return mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }],
    events: [event],
    assignments: [{ ...pendingAssignment }],
  })
}

test('a newly added member sees their assignment as pending until they respond', async ({
  page,
}) => {
  await installAuth(page, memberVolunteer)
  memberBackend(page)

  await page.goto('/member/schedule')

  await expect(page.getByText('Sunday Worship')).toBeVisible()
  await expect(page.getByText('Pending')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Decline' })).toBeVisible()
})

test('acknowledging with Accepted records the response', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = memberBackend(page)

  await page.goto('/member/schedule')
  await page.getByRole('button', { name: 'Accept' }).click()

  await expect(page.getByText('Accepted', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Decline' })).toBeHidden()
  expect(state.assignments[0]).toMatchObject({ status: 'accepted', response_reason: null })
})

test('declining requires and stores a reason', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = memberBackend(page)

  await page.goto('/member/schedule')
  await page.getByRole('button', { name: 'Decline' }).click()
  await page.getByLabel('Reason for declining').fill('Family trip that weekend')
  await page.getByRole('button', { name: 'Send decline' }).click()

  await expect(page.getByText('Declined', { exact: true })).toBeVisible()
  expect(state.assignments[0]).toMatchObject({
    status: 'declined',
    response_reason: 'Family trip that weekend',
  })
})

test('a recorded decline shows its reason on the schedule', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }],
    events: [event],
    assignments: [
      { ...pendingAssignment, status: 'declined', response_reason: 'Family trip that weekend' },
    ],
  })

  await page.goto('/member/schedule')

  await expect(page.getByText('Declined')).toBeVisible()
  await expect(page.getByText('“Family trip that weekend”')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept' })).toBeHidden()
})
