/* @vitest-environment jsdom */

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  teammates: [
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
      volunteers: { name: 'Admin', vocal_parts: [], instruments: [] },
    },
    {
      id: 2,
      event_id: 3,
      volunteer_id: 10,
      role: 'Instrumentalist',
      part: null,
      instrument: 'Drums',
      status: 'pending',
      response_reason: null,
      created_at: '2026-09-30T00:00:00Z',
      volunteers: { name: 'Bob', vocal_parts: [], instruments: ['Drums'] },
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
  useMyAssignments: () => ({ data: [] }),
  useVolunteerSchedule: () => ({ data: mocks.schedule }),
  useAssignments: () => ({ data: mocks.teammates }),
  useRespondToAssignment: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/features/blockouts/hooks', () => ({
  useMyBlockouts: () => ({ data: [], isLoading: false }),
  useCreateBlockout: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateBlockout: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteBlockout: () => ({ mutate: vi.fn(), isPending: false }),
}))

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 1, 12))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('admin roster member view', () => {
  it('shows only the selected member schedule when the toggle is on', async () => {
    const user = userEvent.setup()
    render(<AdminRosterPage />, { wrapper: MemoryRouter })

    expect(screen.queryByLabelText('View member schedule')).toBeNull()

    await user.click(screen.getByLabelText('Member view'))

    expect(screen.getByLabelText('View member schedule')).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Admin (you)' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Bob' })).toBeTruthy()
    expect(screen.getAllByText('Sunday Worship')).not.toHaveLength(0)
  })

  it('shows every teammate and their roles when a member event is selected', async () => {
    const user = userEvent.setup()
    render(<AdminRosterPage />, { wrapper: MemoryRouter })

    await user.click(screen.getByLabelText('Member view'))
    await user.click(screen.getByRole('button', { name: /^Sunday Worship(?!.*2026-10-04)/ }))

    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Admin')
    expect(dialog.textContent).toContain('Bob')
    expect(dialog.textContent).toContain('BGV')
    expect(dialog.textContent).toContain('Drums')
  })

  it('lets the admin respond to their own assignment from the member view', async () => {
    const user = userEvent.setup()
    render(<AdminRosterPage />, { wrapper: MemoryRouter })

    await user.click(screen.getByLabelText('Member view'))
    await user.hover(screen.getByRole('button', { name: /^Sunday Worship(?!.*2026-10-04)/ }))

    expect(await screen.findByRole('button', { name: 'Change response' })).toBeTruthy()
  })

  it('keeps another member read-only in the member view', async () => {
    const user = userEvent.setup()
    render(<AdminRosterPage />, { wrapper: MemoryRouter })

    await user.click(screen.getByLabelText('Member view'))
    await user.selectOptions(screen.getByLabelText('View member schedule'), '10')
    await user.hover(screen.getByRole('button', { name: /^Sunday Worship(?!.*2026-10-04)/ }))

    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Change response' })).toBeNull()

    await user.click(screen.getByRole('button', { name: /^Sunday Worship(?!.*2026-10-04)/ }))
    expect(screen.getByRole('dialog').textContent).toContain('Bob')
  })

  it('lets an admin manage their own blockouts from the roster view', async () => {
    const user = userEvent.setup()
    render(<AdminRosterPage />, { wrapper: MemoryRouter })

    await user.click(screen.getByRole('button', { name: 'Block out dates' }))

    expect(screen.getByRole('dialog').textContent).toContain('My Blockouts')
    expect(screen.getByRole('button', { name: '+ Add Blockout' })).toBeTruthy()
  })
})
