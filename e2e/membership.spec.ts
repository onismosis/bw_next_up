import { expect, test } from '@playwright/test'
import {
  adminVolunteer,
  installAuth,
  memberVolunteer,
  mockSupabaseRest,
  openNotifications,
  SUPABASE_URL,
} from './helpers'

const rpc = (name: string) => `${SUPABASE_URL}/rest/v1/rpc/${name}`
const requested_at = '2026-11-27T12:00:00Z'
const request = {
  id: 'request-1',
  name: 'Alex Applicant',
  email: 'applicant@example.test',
  requested_at,
  reviewed_at: null,
}

test('applicants stay signed in without member access and can check their decision', async ({
  page,
}) => {
  await installAuth(page, memberVolunteer)
  const state = mockSupabaseRest(page, { volunteers: [] })
  let status = 'pending'
  await page.route(rpc('resolve_membership'), (route) => route.fulfill({ json: { status } }))

  await page.goto('/member/schedule')
  await expect(page).toHaveURL(/\/membership$/)
  await expect(page.getByRole('heading', { name: 'Request received' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'My Schedule' })).toHaveCount(0)

  status = 'declined'
  await page.getByRole('button', { name: 'Check status' }).click()
  await expect(page.getByRole('heading', { name: 'Request declined' })).toBeVisible()

  status = 'approved'
  state.volunteers.push({ ...memberVolunteer })
  await page.getByRole('button', { name: 'Check status' }).click()
  await expect(page).toHaveURL(/\/member\/schedule$/)
  await expect(page.getByRole('link', { name: 'My Schedule' })).toBeVisible()
})

test('admin reviews a request from the bell, declines silently by default, and can reconsider', async ({
  page,
}) => {
  await installAuth(page, adminVolunteer)
  mockSupabaseRest(page, {
    volunteers: [{ ...adminVolunteer }],
    notification_log: [
      {
        id: 1,
        volunteer_id: adminVolunteer.id,
        title: 'New membership request',
        type: 'membership_requested',
        message: 'A new applicant is waiting for review.',
        read: false,
        created_at: requested_at,
        link: '/admin/members#membership-requests',
      },
    ],
  })
  let status = 'pending'
  const decisions: unknown[] = []
  const listCalls: string[] = []
  await page.route(rpc('list_membership_requests'), (route) => {
    const payload = route.request().postDataJSON() as { request_status: string }
    listCalls.push(payload.request_status)
    return route.fulfill({
      json: status === payload.request_status ? [{ ...request, status }] : [],
    })
  })
  await page.route(rpc('decide_membership_request'), (route) => {
    const payload = route.request().postDataJSON() as { decision: string }
    decisions.push(payload)
    status = payload.decision
    return route.fulfill({ json: status })
  })

  await page.goto('/admin/roster')
  const bell = await openNotifications(page)
  await bell.getByRole('link', { name: 'Review membership requests' }).click()
  await expect(page).toHaveURL(/\/admin\/members#membership-requests$/)
  await page.getByRole('button', { name: 'Decline Alex Applicant' }).click()
  const decline = page.getByRole('dialog', { name: 'Decline membership?' })
  await expect(decline.getByLabel('Notify applicant')).not.toBeChecked()
  await decline.getByRole('button', { name: 'Decline', exact: true }).click()
  await expect(page.getByText('Request declined.')).toBeVisible()
  expect(decisions[0]).toMatchObject({
    expected_status: 'pending',
    expected_email: request.email,
    decision: 'declined',
    notify_applicant: false,
  })

  expect(listCalls).not.toContain('declined')
  await page.getByText('Declined requests', { exact: true }).click()
  await page.getByRole('button', { name: 'Approve Alex Applicant' }).click()
  await page
    .getByRole('dialog', { name: 'Approve membership?' })
    .getByRole('button', { name: 'Approve', exact: true })
    .click()
  await expect(page.getByText('Membership approved.')).toBeVisible()
  expect(decisions[1]).toMatchObject({ expected_status: 'declined', decision: 'approved' })
})
