/* @vitest-environment jsdom */

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AdminRosterPage from './admin-roster'

const mocks = vi.hoisted(() => ({
  schedule: [
    {
      id: 1,
      event_id: 3,
      volunteer_id: 9,
      role: 'BGV',
      part: null,
      instrument: null,
      status: 'accepted',
      response_reason: null,
      created_at: '2026-09-30T00:00:00Z',
      events: {
        id: 3,
        date: '2026-10-04',
        name: 'Sunday Worship',
        time: '09:00 am',
        created_at: '2026-09-30T00:00:00Z',
      },
    },
  ],
}))

vi.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ status: 'authenticated', volunteerId: 9, role: 'admin', name: 'Admin' }),
}))

vi.mock('@/features/members/hooks', () => ({
  useVolunteers: () => ({
    data: [
      { id: 9, name: 'Admin', role: 'admin' },
      { id: 10, name: 'Bob', role: 'member' },
    ],
  }),
}))

vi.mock('../hooks', () => ({
  useEvents: () => ({ data: [] }),
  useCreateEvent: () => ({ mutate: vi.fn(), isPending: false }),
  useVolunteerSchedule: () => ({ data: mocks.schedule }),
}))

afterEach(cleanup)

describe('admin roster member view', () => {
  it('shows only the selected member schedule when the toggle is on', async () => {
    const user = userEvent.setup()
    render(<AdminRosterPage />)

    expect(screen.queryByLabelText('View member schedule')).toBeNull()

    await user.click(screen.getByLabelText('Member view'))

    expect(screen.getByLabelText('View member schedule')).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Admin (you)' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Bob' })).toBeTruthy()
    expect(screen.getByText('Sunday Worship')).toBeTruthy()
  })
})
