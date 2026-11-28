import { expect, test, type Page } from '@playwright/test'
import {
  adminVolunteer,
  goToCalendarMonth,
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

const memberAssignment: Row = {
  id: 11,
  event_id: event.id,
  volunteer_id: memberVolunteer.id,
  role: 'BGV',
  part: 'Alto',
  instrument: null,
  status: 'pending',
  response_reason: null,
  responded_at: null,
  created_at: '2026-11-01T00:00:00Z',
}

const assignmentNotification: Row = {
  id: 1,
  volunteer_id: memberVolunteer.id,
  type: 'assignment',
  title: 'New assignment',
  message: 'You have been scheduled for Sunday Worship on 2026-12-06 as BGV.',
  link: '/member/schedule',
  event_id: event.id,
  assignment_id: 11,
  read: false,
  created_at: '2026-11-01T00:00:00Z',
}

function memberBackend(page: Page, assignments: Row[] = [memberAssignment]) {
  return mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }],
    events: [event],
    assignments,
    notification_log: [{ ...assignmentNotification }],
  })
}

test('a member can accept from the calendar event dialog, clearing the notification', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 660 })
  await installAuth(page, memberVolunteer)
  const state = memberBackend(page)

  await page.goto('/member/schedule')
  await page.getByRole('button', { name: 'calendar' }).click()
  await goToCalendarMonth(page, event.date)
  await page.getByRole('button', { name: /Sunday Worship/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()

  await expect(page.getByRole('dialog').getByText('Assignment accepted.')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('assignment-response.png') })
  expect(state.assignments.find((row) => row.id === 11)).toMatchObject({ status: 'accepted' })
  expect(state.notification_log ?? []).toHaveLength(0)
})

test('a member can decline with a reason from the calendar event dialog', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = memberBackend(page)

  await page.goto('/member/schedule')
  await page.getByRole('button', { name: 'calendar' }).click()
  await goToCalendarMonth(page, event.date)
  await page.getByRole('button', { name: /Sunday Worship/ }).click()
  await page.getByRole('button', { name: 'Decline' }).click()
  await page.getByLabel('Reason for declining').fill('Family trip that weekend')
  await page.getByRole('button', { name: 'Send decline' }).click()

  await expect(page.getByText('Response recorded as declined.')).toBeVisible()
  expect(state.assignments.find((row) => row.id === 11)).toMatchObject({
    status: 'declined',
    response_reason: 'Family trip that weekend',
  })
})

test('a member can respond from the opened event readout', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = memberBackend(page)

  await page.goto('/member/schedule')
  await page.getByRole('button', { name: 'calendar' }).click()
  await goToCalendarMonth(page, event.date)
  await page.getByRole('button', { name: /Sunday Worship/ }).click()

  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Accept' }).click()

  await expect(page.getByText('Assignment accepted.')).toBeVisible()
  expect(state.assignments.find((row) => row.id === 11)).toMatchObject({ status: 'accepted' })
})

test('a member can change a recorded response from the list card', async ({ page }) => {
  await installAuth(page, memberVolunteer)
  const state = memberBackend(page, [
    { ...memberAssignment, status: 'accepted', responded_at: '2026-11-01T10:00:05Z' },
  ])

  await page.goto('/member/schedule')
  await page.getByRole('button', { name: 'Change response' }).click()
  await page.getByRole('button', { name: 'Decline' }).click()
  await expect(page.getByText('Change from Accepted to Declined?')).toBeVisible()
  await page.getByLabel('Reason for declining').fill('Away for a wedding')
  await page.getByRole('button', { name: 'Confirm change' }).click()

  await expect(page.getByText('Response recorded as declined.')).toBeVisible()
  expect(state.assignments[0]).toMatchObject({
    status: 'declined',
    response_reason: 'Away for a wedding',
  })
})

test('an admin can accept from the Roster calendar for their own assignment', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }, { ...memberVolunteer }],
    events: [event],
    assignments: [{ ...memberAssignment, volunteer_id: adminVolunteer.id }],
  })

  await page.goto('/admin/roster')
  await goToCalendarMonth(page, event.date)
  await page.getByRole('button', { name: /Sunday Worship/ }).hover()
  await page.getByRole('button', { name: 'Accept' }).click()

  await expect(page.getByText('Assignment accepted.')).toBeVisible()
  expect(state.assignments[0]).toMatchObject({ status: 'accepted' })
})

test('the admin Member view responds only for the admin themselves', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }, { ...memberVolunteer }],
    events: [event],
    assignments: [
      { ...memberAssignment, volunteer_id: adminVolunteer.id },
      { ...memberAssignment, id: 12, volunteer_id: memberVolunteer.id },
    ],
  })

  await page.goto('/admin/roster')
  await page.getByLabel('Member view').check()
  await goToCalendarMonth(page, event.date)
  await page.getByRole('button', { name: /Sunday Worship/ }).hover()
  await expect(page.getByRole('button', { name: 'Accept' })).toBeVisible()

  await page.getByLabel('View member schedule').selectOption(String(memberVolunteer.id))
  await page.getByRole('button', { name: /Sunday Worship/ }).hover()
  await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(0)
})

test('an admin sees a response alert without member accept/decline controls', async ({ page }) => {
  await installAuth(page, adminVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }],
    events: [event],
    notification_log: [
      {
        id: 5,
        volunteer_id: adminVolunteer.id,
        type: 'assignment_response',
        title: 'Assignment response',
        message: 'Mia Member declined Sunday Worship on 2026-12-06. Reason: Away',
        link: '/admin/roster',
        event_id: event.id,
        assignment_id: null,
        subject_volunteer_id: memberVolunteer.id,
        read: false,
        created_at: '2026-11-01T00:00:00Z',
      },
    ],
  })

  await page.goto('/admin/roster')
  await openNotifications(page)

  await expect(page.getByText('Assignment response', { exact: true })).toBeVisible()
  await expect(page.getByText(/Mia Member declined/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(0)
})

test('the phone calendar opens a historical assignment as read-only', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await installAuth(page, memberVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...memberVolunteer }],
    events: [{ ...event, date: '2026-10-04' }],
    assignments: [{ ...memberAssignment, status: 'accepted' }],
  })
  await page.goto('/member/schedule')
  await expect(page.getByText('No upcoming assignments.')).toBeVisible()
  await page.getByRole('button', { name: 'calendar' }).click()
  await goToCalendarMonth(page, '2026-10-04')
  await page.getByRole('button', { name: '2026-10-04, 1 event' }).click()
  await page.getByRole('button', { name: /Sunday Worship/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Sunday Worship' })
  await expect(dialog.getByText('Accepted')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Change response' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: /Sunday Worship/ })).toBeFocused()
})
