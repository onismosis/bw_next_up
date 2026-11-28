/* @vitest-environment jsdom */

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Event } from '../api'
import { AssignDialog } from './AssignDialog'

const event: Event = {
  id: 3,
  name: 'Evening Worship',
  date: '2026-10-04',
  time: '06:30 pm',
  created_at: '2026-09-30T00:00:00Z',
}

vi.mock('@/features/members/hooks', () => ({
  useVolunteers: () => ({
    data: [
      { id: 5, name: 'Common Member', vocal_parts: ['Alto'], instruments: [] },
      { id: 6, name: 'Free Member', vocal_parts: ['Alto'], instruments: [] },
    ],
  }),
}))

vi.mock('@/features/blockouts/hooks', () => ({
  useBlockoutsOnDate: () => ({
    data: [],
    isPending: false,
    isSuccess: true,
    isError: false,
    refetch: vi.fn(),
  }),
}))

vi.mock('../hooks', () => ({
  useAssignmentsByDate: () => ({
    data: [{ id: 42, event_id: 99, volunteer_id: 5 }],
  }),
  useCreateAssignment: () => ({ mutate: vi.fn(), isPending: false }),
}))

afterEach(cleanup)

describe('AssignDialog same-day scheduling', () => {
  it('flags members already scheduled for another event on the same day', () => {
    render(<AssignDialog event={event} existingAssignments={[]} onClose={vi.fn()} />)

    const commonRow = screen.getByText('Common Member').closest('li')
    expect(commonRow?.textContent).toContain('Also scheduled today')

    const freeRow = screen.getByText('Free Member').closest('li')
    expect(freeRow?.textContent).not.toContain('Also scheduled today')
  })
})
