/* @vitest-environment jsdom */

import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/queryKeys'
import type { AssignmentStatus, Event } from '../api'
import { useRespondToAssignment } from '../hooks'
import MemberSchedulePage from './member-schedule'

vi.mock('../api', () => ({
  respondToAssignment: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    channel: () => ({
      on: () => ({ subscribe: () => ({}) }),
    }),
    removeChannel: vi.fn(),
  },
}))

vi.mock('@/features/auth/hooks', () => ({
  useSession: () => ({
    status: 'authenticated',
    volunteerId: 7,
    role: 'member',
    name: 'Alex',
    grantedUntil: null,
  }),
}))

vi.mock('../hooks', async () => {
  const original = await import('../hooks')
  return {
    ...original,
    useRespondToAssignment: vi.fn(),
  }
})
const respondMutation = vi.mocked(useRespondToAssignment)

const event: Event = {
  id: 3,
  name: 'Sunday Worship',
  date: '2026-10-04',
  time: null,
  created_at: '2026-09-30T00:00:00Z',
}

function makeAssignment(
  overrides: Partial<{
    status: AssignmentStatus
    response_reason: string | null
    responded_at: string | null
  }> = {},
) {
  return {
    id: 11,
    event_id: event.id,
    volunteer_id: 7,
    role: 'BGV' as const,
    part: null,
    instrument: null,
    status: 'pending' as AssignmentStatus,
    response_reason: null,
    responded_at: null,
    created_at: '2026-09-30T00:00:00Z',
    events: { id: event.id, date: event.date, name: event.name, time: event.time },
    ...overrides,
  }
}

let queryClient: QueryClient

function renderPage(assignments = [makeAssignment()]) {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  queryClient.setQueryData(queryKeys.assignments.byVolunteer(7), assignments)
  queryClient.setQueryData(
    [...queryKeys.assignments.byVolunteer(7), '2026-10-01', '2026-11-01'],
    assignments,
  )
  queryClient.setQueryData(queryKeys.assignments.byEvent(event.id), [
    makeAssignmentWithVolunteer({ id: 11, volunteerId: 7, name: 'Alex', role: 'BGV' }),
    makeAssignmentWithVolunteer({
      id: 12,
      volunteerId: 8,
      name: 'Jordan',
      role: 'Lead',
      part: 'Alto',
      status: 'accepted',
    }),
  ])
  render(
    <QueryClientProvider client={queryClient}>
      <MemberSchedulePage />
    </QueryClientProvider>,
  )
}

function makeAssignmentWithVolunteer({
  id,
  volunteerId,
  name,
  role,
  part = null,
  instrument = null,
  status = 'pending' as AssignmentStatus,
}: {
  id: number
  volunteerId: number
  name: string
  role: string
  part?: string | null
  instrument?: string | null
  status?: AssignmentStatus
}) {
  return {
    id,
    event_id: event.id,
    volunteer_id: volunteerId,
    role,
    part,
    instrument,
    status,
    response_reason: null,
    created_at: '2026-09-30T00:00:00Z',
    volunteers: { name, vocal_parts: [], instruments: [] },
  }
}

function fakeMutation(mutate: ReturnType<typeof vi.fn>) {
  return {
    mutate,
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useRespondToAssignment>
}

describe('member schedule RSVP', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.setSystemTime(new Date(2026, 9, 1, 12))
    respondMutation.mockReturnValue(fakeMutation(vi.fn()))
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
    vi.useRealTimers()
  })

  it('offers an acknowledgment choice while the assignment is pending', async () => {
    renderPage()

    expect(await screen.findByText('Sunday Worship')).toBeTruthy()
    expect(screen.getByText('Pending')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Decline' })).toBeTruthy()
  })

  it('shows one calendar response per event on the same day, including multi-role events', async () => {
    const pending = makeAssignment()
    renderPage([
      pending,
      { ...pending, id: 12, status: 'accepted' },
      {
        ...pending,
        id: 13,
        event_id: 4,
        status: 'declined',
        events: { ...pending.events, id: 4, name: 'Evening Service' },
      },
      {
        ...pending,
        id: 14,
        event_id: 5,
        status: 'accepted',
        events: { ...pending.events, id: 5, name: 'Rehearsal' },
      },
    ])

    await userEvent.setup().click(screen.getByRole('button', { name: 'calendar' }))

    expect(
      screen.getByRole('button', {
        name: '2026-10-04, 3 events',
        description: 'Sunday Worship: Pending. Evening Service: Declined. Rehearsal: Accepted.',
      }),
    ).toBeTruthy()
    expect(screen.getAllByTitle('Sunday Worship: Pending')).toHaveLength(1)
  })

  it('shows cached upcoming assignments offline after the local date changes', async () => {
    const upcoming = makeAssignment()
    const elapsed = {
      ...makeAssignment(),
      id: 12,
      events: { ...upcoming.events, name: 'Previous service', date: '2026-10-01' },
    }
    vi.setSystemTime(new Date(2026, 9, 2, 12))
    onlineManager.setOnline(false)
    try {
      renderPage([elapsed, upcoming])
      expect(await screen.findByText('Sunday Worship')).toBeTruthy()
      expect(screen.queryByText('Previous service')).toBeNull()
    } finally {
      onlineManager.setOnline(true)
    }
  })

  it('marks the assignment as accepted', async () => {
    const mutate = vi.fn()
    respondMutation.mockReturnValue(fakeMutation(mutate))
    renderPage()

    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Accept' }))

    expect(mutate).toHaveBeenCalledWith(
      { id: 11, status: 'accepted', reason: undefined },
      expect.anything(),
    )
  })

  it('sends a decline with the entered reason', async () => {
    const mutate = vi.fn()
    respondMutation.mockReturnValue(fakeMutation(mutate))
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Decline' }))
    await user.type(screen.getByLabelText('Reason for declining'), 'Away for a wedding')
    await user.click(screen.getByRole('button', { name: 'Send decline' }))

    expect(mutate).toHaveBeenCalledWith(
      { id: 11, status: 'declined', reason: 'Away for a wedding' },
      expect.anything(),
    )
  })

  it('allows declining without a reason', async () => {
    const mutate = vi.fn()
    respondMutation.mockReturnValue(fakeMutation(mutate))
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Decline' }))
    await user.click(screen.getByRole('button', { name: 'Send decline' }))

    expect(mutate).toHaveBeenCalledWith(
      { id: 11, status: 'declined', reason: undefined },
      expect.anything(),
    )
  })

  it('hides the choice once a response has been recorded', async () => {
    renderPage([makeAssignment({ status: 'accepted' })])

    expect(await screen.findByText('Accepted')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull()
  })

  it('shows the recorded decline reason', async () => {
    renderPage([makeAssignment({ status: 'declined', response_reason: 'Family trip' })])

    expect(await screen.findByText('Declined')).toBeTruthy()
    expect(screen.getByText('“Family trip”')).toBeTruthy()
  })

  it('renders scheduled events on the member calendar view', async () => {
    renderPage()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'calendar' }))
    await user.click(screen.getByRole('button', { name: /^Sunday Worship(?: 09:00 am)?$/ }))

    expect(screen.getByRole('dialog').textContent).toContain('BGV')
  })

  it('shows every teammate and their roles when an event is selected', async () => {
    renderPage()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'calendar' }))
    await user.click(screen.getByRole('button', { name: /^Sunday Worship(?: 09:00 am)?$/ }))

    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Alex')
    expect(dialog.textContent).toContain('(you)')
    expect(dialog.textContent).toContain('Jordan')
    expect(dialog.textContent).toContain('Lead')
    expect(dialog.textContent).toContain('Alto')
  })

  it('offers accept/decline on the (you) block of the readout', async () => {
    renderPage()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'calendar' }))
    await user.click(screen.getByRole('button', { name: /^Sunday Worship(?: 09:00 am)?$/ }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Accept' })).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Decline' })).toBeTruthy()
  })

  it('confirms before changing an existing response', async () => {
    const mutate = vi.fn()
    respondMutation.mockReturnValue(fakeMutation(mutate))
    renderPage([makeAssignment({ status: 'accepted', responded_at: '2026-10-04T23:30:05Z' })])

    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Change response' }))
    await user.click(screen.getByRole('button', { name: 'Decline' }))

    expect(screen.getByText('Change from Accepted to Declined?')).toBeTruthy()
    await user.type(screen.getByLabelText('Reason for declining'), 'Trip')
    await user.click(screen.getByRole('button', { name: 'Confirm change' }))

    expect(mutate).toHaveBeenCalledWith(
      { id: 11, status: 'declined', reason: 'Trip' },
      expect.anything(),
    )
  })

  it('shows when a response was recorded', async () => {
    renderPage([makeAssignment({ status: 'accepted', responded_at: '2026-10-04T23:30:05Z' })])

    expect(await screen.findByText(/Responded/)).toBeTruthy()
  })
})
