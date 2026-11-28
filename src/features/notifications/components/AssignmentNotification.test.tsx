/* @vitest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/queryKeys'
import type { NotificationLogEntry } from '../api'
import { AssignmentNotification } from './AssignmentNotification'

vi.mock('@/features/notifications/api', () => ({
  getAssignmentDetail: vi.fn(),
}))

vi.mock('@/features/roster/api', () => ({
  respondToAssignment: vi.fn(),
}))

import { getAssignmentDetail } from '@/features/notifications/api'
import { respondToAssignment } from '@/features/roster/api'

const notification: NotificationLogEntry = {
  id: 1,
  volunteer_id: 7,
  type: 'assignment',
  title: 'New assignment',
  message:
    'You have been scheduled for Sunday Worship on 2026-12-06 as BGV. Your part: Alto. Squad: Mia Member (BGV, Alto), Sam Strings (Instrumentalist, Violin)',
  link: '/member/schedule',
  event_id: 3,
  assignment_id: 11,
  subject_volunteer_id: null,
  read: false,
  created_at: '2026-11-01T00:00:00Z',
}

const detail = {
  assignment: {
    id: 11,
    event_id: 3,
    volunteer_id: 7,
    role: 'BGV' as const,
    part: 'Alto',
    instrument: null,
    status: 'pending' as const,
    response_reason: null,
    responded_at: null,
    created_at: '2026-11-01T00:00:00Z',
    events: { id: 3, date: '2026-12-06', name: 'Sunday Worship' },
    volunteers: { name: 'Mia Member', vocal_parts: ['Alto'], instruments: [] },
  },
  squad: [
    {
      id: 11,
      event_id: 3,
      volunteer_id: 7,
      role: 'BGV' as const,
      part: 'Alto',
      instrument: null,
      status: 'pending' as const,
      response_reason: null,
      responded_at: null,
      created_at: '2026-11-01T00:00:00Z',
      volunteers: { name: 'Mia Member', vocal_parts: ['Alto'], instruments: [] },
    },
    {
      id: 12,
      event_id: 3,
      volunteer_id: 8,
      role: 'Instrumentalist' as const,
      part: null,
      instrument: 'Violin',
      status: 'accepted' as const,
      response_reason: null,
      responded_at: null,
      created_at: '2026-11-01T00:00:00Z',
      volunteers: { name: 'Sam Strings', vocal_parts: [], instruments: ['Violin'] },
    },
  ],
}

let queryClient: QueryClient

function renderCard(notificationEntry = notification, seededDetail: typeof detail | null = detail) {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  if (seededDetail) {
    queryClient.setQueryData(
      queryKeys.assignments.byId(notificationEntry.assignment_id ?? 0),
      seededDetail,
    )
  }
  return render(
    <QueryClientProvider client={queryClient}>
      <AssignmentNotification
        notification={notificationEntry}
        onMarkRead={vi.fn()}
        onDelete={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

describe('assignment notification card', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.setSystemTime(new Date(2026, 10, 27, 12))
    vi.mocked(getAssignmentDetail).mockResolvedValue(detail)
    vi.mocked(respondToAssignment).mockResolvedValue({
      ...detail.assignment,
      status: 'accepted',
    })
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
    vi.useRealTimers()
  })

  it('shows the event details, own part and the rest of the squad', async () => {
    renderCard()

    expect(await screen.findByText('New assignment')).toBeTruthy()
    expect(screen.getByText('Sunday Worship')).toBeTruthy()
    expect(screen.getByText('2026-12-06')).toBeTruthy()
    expect(screen.getByText('BGV · Alto')).toBeTruthy()
    expect(screen.getByText('Sam Strings — Instrumentalist · Violin')).toBeTruthy()
    expect(screen.getByText('Mia Member — BGV · Alto')).toBeTruthy()
  })

  it('offers an RSVP while the assignment is pending', async () => {
    renderCard()

    expect(await screen.findByRole('button', { name: 'Accept' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Decline' })).toBeTruthy()
    expect(screen.getByText('Pending')).toBeTruthy()
  })

  it('deletes the notification when the delete action is used', async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    queryClient.setQueryData(queryKeys.assignments.byId(11), detail)
    render(
      <QueryClientProvider client={queryClient}>
        <AssignmentNotification
          notification={notification}
          onMarkRead={vi.fn()}
          onDelete={onDelete}
        />
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: /Delete/ }))
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('responds with accepted straight from the notification', async () => {
    const user = userEvent.setup()
    renderCard()

    await user.click(await screen.findByRole('button', { name: 'Accept' }))

    await waitFor(() => {
      expect(respondToAssignment).toHaveBeenCalledWith(11, 'accepted', undefined)
    })
    // The seeded detail is invalidated and refetched after the response.
    await waitFor(() => {
      expect(getAssignmentDetail).toHaveBeenCalledTimes(1)
    })
  })

  it('collects a reason when declining from the notification', async () => {
    const user = userEvent.setup()
    renderCard()

    await user.click(await screen.findByRole('button', { name: 'Decline' }))
    await user.type(screen.getByLabelText('Reason for declining'), 'Away that weekend')
    await user.click(screen.getByRole('button', { name: 'Send decline' }))

    await waitFor(() => {
      expect(respondToAssignment).toHaveBeenCalledWith(11, 'declined', 'Away that weekend')
    })
  })

  it('hides the RSVP once a response has been recorded', async () => {
    vi.mocked(getAssignmentDetail).mockResolvedValue({
      ...detail,
      assignment: { ...detail.assignment, status: 'declined', response_reason: 'Family trip' },
    })
    renderCard(notification, null)

    expect(await screen.findByText('Declined')).toBeTruthy()
    expect(screen.getByText('“Family trip”')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull()
  })

  it('loads details from the server when not cached', async () => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <AssignmentNotification
          notification={notification}
          onMarkRead={vi.fn()}
          onDelete={vi.fn()}
        />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Sunday Worship')).toBeTruthy()
    expect(getAssignmentDetail).toHaveBeenCalledWith(11)
  })
})
