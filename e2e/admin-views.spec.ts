import { expect, test } from '@playwright/test'
import { adminVolunteer, installAuth, memberVolunteer, mockSupabaseRest } from './helpers'

test.use({ viewport: { width: 390, height: 660 }, hasTouch: true })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 27, 12))
  await installAuth(page, adminVolunteer)
})

test('the admin personal schedule shows their assignments and a collapsed team roster', async ({
  page,
}) => {
  const upcoming = { id: 3, date: '2026-11-29', name: 'Sunday Worship' }
  const past = { id: 4, date: '2026-10-04', name: 'Past Worship' }
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }, { ...memberVolunteer }],
    events: [upcoming, past, { id: 5, date: '2026-11-28', name: 'Team Practice' }],
    assignments: [
      {
        id: 10,
        event_id: upcoming.id,
        volunteer_id: memberVolunteer.id,
        role: 'Lead',
        status: 'pending',
      },
      {
        id: 11,
        event_id: upcoming.id,
        volunteer_id: adminVolunteer.id,
        role: 'BGV',
        part: 'Alto',
        status: 'pending',
      },
      {
        id: 12,
        event_id: past.id,
        volunteer_id: adminVolunteer.id,
        role: 'BGV',
        status: 'accepted',
      },
    ],
  })

  await page.goto('/admin/roster?view=invalid')
  const views = page.getByRole('navigation', { name: 'Schedule view' })
  await expect(views.getByRole('link', { name: 'Team' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('button', { name: 'Team Practice' })).toBeVisible()
  await views.getByRole('link', { name: 'Mine' }).click()
  await expect(page).toHaveURL(/\/admin\/roster\?view=mine$/)
  await expect(page.getByRole('link', { name: 'Members' })).toBeVisible()
  await expect(page.getByText('Sunday Worship', { exact: true })).toBeVisible()
  await expect(page.getByText('Team Practice', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Past Worship', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(views.getByRole('link', { name: 'Mine' })).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect(views.getByRole('link', { name: 'Team' })).toHaveAttribute('aria-current', 'page')
  await page.goForward()

  await page.getByRole('button', { name: 'Calendar' }).click()
  await page.getByRole('button', { name: /Sunday Worship/ }).click()
  const upcomingDialog = page.getByRole('dialog', { name: 'Sunday Worship' })
  await expect(upcomingDialog.getByText('BGV · Alto')).toBeVisible()
  await expect(upcomingDialog.getByText(memberVolunteer.name)).toBeHidden()
  await upcomingDialog.getByText('Team roster').press('Enter')
  await expect(upcomingDialog.getByText(memberVolunteer.name)).toBeVisible()
  await expect(upcomingDialog.getByRole('button', { name: 'Accept' })).toHaveCount(1)
  await upcomingDialog.getByRole('button', { name: 'Accept' }).click()
  await expect(upcomingDialog.getByText('Assignment accepted.')).toBeVisible()
  expect(state.assignments.find((row) => row.id === 11)?.status).toBe('accepted')
  await upcomingDialog.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('button', { name: 'Previous month' }).click()
  await page.getByRole('button', { name: /Past Worship/ }).click()
  const pastDialog = page.getByRole('dialog', { name: 'Past Worship' })
  await expect(pastDialog.getByText(`${adminVolunteer.name} (you)`)).toBeVisible()
  await expect(pastDialog.getByRole('button', { name: 'Change response' })).toHaveCount(0)
})

test('admin blockouts default to Team independently and Mine can manage personal dates', async ({
  page,
}) => {
  const state = mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }, { ...memberVolunteer }],
    blockouts: [
      {
        id: 1,
        volunteer_id: adminVolunteer.id,
        start_date: '2026-11-27',
        end_date: '2026-11-28',
        reason: 'My vacation',
      },
      {
        id: 2,
        volunteer_id: memberVolunteer.id,
        start_date: '2026-11-29',
        end_date: '2026-11-29',
        reason: 'Team vacation',
      },
      {
        id: 3,
        volunteer_id: adminVolunteer.id,
        start_date: '2026-11-03',
        end_date: '2026-11-03',
        reason: 'Past vacation',
      },
    ],
  })
  await page.goto('/member/schedule')
  await expect(page).toHaveURL(/\/admin\/roster\?view=mine$/)
  await page.getByRole('link', { name: 'Blockouts' }).click()
  const views = page.getByRole('navigation', { name: 'Blockouts view' })
  await expect(views.getByRole('link', { name: 'Team' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByText(memberVolunteer.name)).toBeVisible()
  await expect(page.getByText('Past vacation')).toHaveCount(0)
  await page.getByLabel('Show past blockouts').check()
  await expect(page.getByText('Past vacation')).toBeVisible()

  await page.goto('/member/blockouts')
  await expect(page).toHaveURL(/\/admin\/blockouts\?view=mine$/)
  await expect(views.getByRole('link', { name: 'Mine' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByText('My vacation')).toBeVisible()
  await expect(page.getByText('Team vacation')).toHaveCount(0)
  await expect(page.getByText('Past vacation')).toHaveCount(0)
  await page.getByLabel('Show past blockouts').check()
  await expect(page.getByText('Past vacation')).toBeVisible()
  await page.getByRole('button', { name: '+ Add Blockout' }).click()
  const add = page.getByRole('dialog', { name: 'Add Blockout' })
  await add.getByLabel('Start Date').fill('2026-11-30')
  await add.getByLabel('End Date').fill('2026-11-30')
  await add.getByLabel('Reason').fill('Personal trip')
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Personal trip')).toBeVisible()
  expect(state.blockouts.find((row) => row.reason === 'Personal trip')?.volunteer_id).toBe(
    adminVolunteer.id,
  )

  await page.getByRole('button', { name: 'Edit' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit Blockout' })
  await edit.getByLabel('Reason').fill('Updated trip')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Updated trip')).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Updated trip')).toHaveCount(0)
})
