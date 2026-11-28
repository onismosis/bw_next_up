/* @vitest-environment jsdom */

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/queryKeys'
import { ASSIGNMENT_ROLES } from '@/constants'
import type { Blockout } from '@/features/blockouts/api'
import {
  createAssignment,
  deleteAssignment,
  deleteEvent,
  getAssignmentsWithVolunteers,
} from '../api'
import type { AssignmentWithVolunteer, Event } from '../api'
import { EventDetailPanel } from './EventDetailPanel'

vi.mock('../api', () => ({
  createAssignment: vi.fn(),
  deleteAssignment: vi.fn(),
  deleteEvent: vi.fn(),
  getAssignmentsWithVolunteers: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    channel: () => ({
      on: () => ({ subscribe: () => ({}) }),
    }),
    removeChannel: vi.fn(),
  },
}))

const { availability } = vi.hoisted(() => ({
  availability: {
    blockouts: [] as Blockout[],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  },
}))

vi.mock('@/features/members/hooks', () => ({
  useVolunteers: () => ({
    data: [{ id: 7, name: 'Alex', vocal_parts: ['Alto'], instruments: ['Keyboard'] }],
  }),
}))

vi.mock('@/features/blockouts/hooks', () => ({
  useBlockoutsOnDate: () => ({
    data: availability.blockouts,
    isSuccess: !availability.isPending && !availability.isError,
    ...availability,
  }),
}))

const event: Event = {
  id: 3,
  name: 'Sunday Worship',
  date: '2026-10-04',
  time: null,
  created_at: '2026-09-30T00:00:00Z',
}
const assignment: AssignmentWithVolunteer = {
  id: 11,
  event_id: event.id,
  volunteer_id: 7,
  role: 'BGV',
  part: 'Alto',
  instrument: null,
  status: 'pending',
  response_reason: null,
  responded_at: null,
  created_at: '2026-09-30T00:00:00Z',
  volunteers: { name: 'Alex', vocal_parts: ['Alto'], instruments: ['Keyboard'] },
}

function Roster() {
  const [open, setOpen] = useState(true)
  return open ? (
    <EventDetailPanel
      event={event}
      onClose={() => {
        setOpen(false)
      }}
    />
  ) : null
}

let queryClient: QueryClient

function renderRoster(assignments: AssignmentWithVolunteer[] = []) {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  queryClient.setQueryData(queryKeys.assignments.byEvent(event.id), assignments)
  queryClient.setQueryData(queryKeys.assignments.byVolunteer(7), [])
  queryClient.setQueryData(queryKeys.tally('2026-10-01', '2026-10-31'), [])
  render(
    <QueryClientProvider client={queryClient}>
      <Roster />
    </QueryClientProvider>,
  )
}

describe('roster assignment flow', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    availability.blockouts = []
    availability.isPending = false
    availability.isError = false
    availability.refetch.mockImplementation(() =>
      Promise.resolve({ isSuccess: !availability.isError, data: availability.blockouts }),
    )
    vi.mocked(getAssignmentsWithVolunteers).mockResolvedValue([])
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
    vi.restoreAllMocks()
  })

  it.each(ASSIGNMENT_ROLES)(
    'assigns a %s without closing the event panel or refreshing',
    async (role) => {
      const user = userEvent.setup()
      vi.mocked(createAssignment).mockResolvedValue({ ...assignment, role })
      vi.mocked(getAssignmentsWithVolunteers).mockResolvedValue([{ ...assignment, role }])
      renderRoster()

      await user.click(screen.getByRole('button', { name: '+ Assign Volunteer' }))
      await user.click(screen.getByRole('radio', { name: role }))
      expect(screen.getAllByRole('dialog')).toHaveLength(2)
      await user.click(screen.getByRole('button', { name: 'Assign' }))

      expect(createAssignment).toHaveBeenCalledWith(
        {
          event_id: event.id,
          volunteer_id: 7,
          role,
          part: role === 'Instrumentalist' ? null : 'Alto',
          instrument: role === 'Instrumentalist' ? 'Keyboard' : null,
        },
        expect.anything(),
      )
      await waitFor(() => {
        expect(screen.getAllByRole('dialog')).toHaveLength(1)
      })
      expect(await screen.findByText('Alex')).toBeTruthy()
      expect(screen.getByText(role)).toBeTruthy()
      expect(queryClient.getQueryState(queryKeys.assignments.byVolunteer(7))?.isInvalidated).toBe(
        true,
      )
      expect(
        queryClient.getQueryState(queryKeys.tally('2026-10-01', '2026-10-31'))?.isInvalidated,
      ).toBe(true)
    },
  )

  it('keeps the picker open when filtering and only dismisses the picker on its backdrop', async () => {
    const user = userEvent.setup()
    renderRoster()
    await user.click(screen.getByRole('button', { name: '+ Assign Volunteer' }))
    await user.selectOptions(screen.getByDisplayValue('All Parts'), 'Alto')
    await user.selectOptions(screen.getByDisplayValue('All Instruments'), 'Keyboard')
    expect(screen.getAllByRole('dialog')).toHaveLength(2)

    const backdrop = screen.getByRole('dialog', { name: /Assign Volunteer/ })
    await user.click(backdrop)
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByText(event.name)).toBeTruthy()
  })

  it('requires confirmation for a blockout and keeps the parent panel open', async () => {
    const user = userEvent.setup()
    availability.blockouts = [
      {
        id: 1,
        volunteer_id: 7,
        start_date: event.date,
        end_date: event.date,
        reason: 'Away',
        created_at: event.created_at,
      },
    ]
    vi.mocked(createAssignment).mockResolvedValue(assignment)
    vi.mocked(getAssignmentsWithVolunteers).mockResolvedValue([assignment])
    renderRoster()

    await user.click(screen.getByRole('button', { name: '+ Assign Volunteer' }))
    await user.click(screen.getByRole('button', { name: 'Assign' }))
    expect(createAssignment).not.toHaveBeenCalled()
    expect(screen.getAllByRole('dialog')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Assign anyway' }))
    await waitFor(() => {
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
    })
    expect(await screen.findByText('Alex')).toBeTruthy()
  })

  it('refreshes the roster, member schedule and tally after removal', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(deleteAssignment).mockResolvedValue()
    renderRoster([assignment])

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await screen.findByText('No volunteers assigned yet.')
    expect(queryClient.getQueryState(queryKeys.assignments.byVolunteer(7))?.isInvalidated).toBe(
      true,
    )
    expect(
      queryClient.getQueryState(queryKeys.tally('2026-10-01', '2026-10-31'))?.isInvalidated,
    ).toBe(true)
  })

  it('allows an existing singer to also serve as an instrumentalist without duplicating a role', async () => {
    const user = userEvent.setup()
    vi.mocked(createAssignment).mockResolvedValue({
      ...assignment,
      id: 12,
      role: 'Instrumentalist',
    })
    vi.mocked(getAssignmentsWithVolunteers).mockResolvedValue([
      assignment,
      { ...assignment, id: 12, role: 'Instrumentalist' },
    ])
    renderRoster([assignment])

    await user.click(screen.getByRole('button', { name: '+ Assign Volunteer' }))
    expect(screen.queryByRole('button', { name: 'Assign' })).toBeNull()
    expect(screen.getByText('Assigned')).toBeTruthy()

    await user.click(screen.getByRole('radio', { name: 'Instrumentalist' }))
    await user.click(screen.getByRole('button', { name: 'Assign' }))

    expect(createAssignment).toHaveBeenCalledWith(
      {
        event_id: event.id,
        volunteer_id: 7,
        role: 'Instrumentalist',
        part: null,
        instrument: 'Keyboard',
      },
      expect.anything(),
    )
    await waitFor(() => {
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
    })
    expect(screen.getByText('BGV')).toBeTruthy()
    expect(screen.getByText('Instrumentalist')).toBeTruthy()
  })

  it('does not treat a failed availability lookup as permission to assign', async () => {
    const user = userEvent.setup()
    availability.isError = true
    renderRoster()

    await user.click(screen.getByRole('button', { name: '+ Assign Volunteer' }))

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Assign' }).disabled).toBe(true)
    expect(screen.getByRole('alert').textContent).toContain('Availability unavailable')
    await user.click(screen.getByRole('button', { name: 'Retry availability' }))
    expect(availability.refetch).toHaveBeenCalledOnce()
    expect(createAssignment).not.toHaveBeenCalled()
  })

  it('waits for availability before offering an assignment', async () => {
    const user = userEvent.setup()
    availability.isPending = true
    renderRoster()

    await user.click(screen.getByRole('button', { name: '+ Assign Volunteer' }))

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Assign' }).disabled).toBe(true)
    expect(screen.getByText('Checking availability…')).toBeTruthy()
    expect(createAssignment).not.toHaveBeenCalled()
  })

  it('shows new assignments as pending acknowledgment', async () => {
    renderRoster([assignment])

    expect(await screen.findByText('Alex')).toBeTruthy()
    expect(screen.getByText('Pending')).toBeTruthy()
  })

  it('shows the decline reason alongside a declined assignment', async () => {
    renderRoster([
      {
        ...assignment,
        status: 'declined',
        response_reason: 'Family trip that weekend',
      },
    ])

    expect(await screen.findByText('Declined')).toBeTruthy()
    expect(screen.getByText('“Family trip that weekend”')).toBeTruthy()
  })

  it('shows accepted assignments without a decline reason', async () => {
    renderRoster([{ ...assignment, status: 'accepted' }])

    expect(await screen.findByText('Accepted')).toBeTruthy()
    expect(screen.queryByText('Pending')).toBeNull()
  })

  it('deletes the event after confirmation and closes the panel', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(deleteEvent).mockResolvedValue()
    const panel = { open: true }
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    queryClient.setQueryData(queryKeys.assignments.byEvent(event.id), [assignment])
    queryClient.setQueryData(queryKeys.events.all(), [event])
    render(
      <QueryClientProvider client={queryClient}>
        {panel.open ? (
          <EventDetailPanel
            event={event}
            onClose={() => {
              panel.open = false
            }}
          />
        ) : null}
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Delete Event' }))

    expect(deleteEvent).toHaveBeenCalledWith(event.id, expect.anything())
    await waitFor(() => {
      expect(panel.open).toBe(false)
    })
    expect(queryClient.getQueryState(queryKeys.events.all())?.isInvalidated).toBe(true)
  })

  it('keeps the event when deletion is cancelled', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderRoster([assignment])

    await user.click(await screen.findByRole('button', { name: 'Delete Event' }))

    expect(deleteEvent).not.toHaveBeenCalled()
    expect(screen.getByText(event.name)).toBeTruthy()
  })
})
