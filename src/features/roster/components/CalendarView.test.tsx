/* @vitest-environment jsdom */

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Event } from '../api'
import { CalendarView } from './CalendarView'

const events: Event[] = [
  { id: 1, date: '2026-10-04', name: 'Morning Worship', created_at: '2026-09-30T00:00:00Z' },
  { id: 2, date: '2026-10-04', name: 'Evening Worship', created_at: '2026-09-30T00:00:00Z' },
]

vi.mock('../hooks', () => ({
  useEvents: () => ({ data: events }),
  useCreateEvent: () => ({ mutate: vi.fn() }),
}))

vi.mock('./EventDetailPanel', () => ({
  EventDetailPanel: ({ event }: { event: Event }) => (
    <div role="dialog">Selected: {event.name}</div>
  ),
}))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 1, 12))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('calendar event selection', () => {
  it.each(events)('opens the clicked event: $name', async (event) => {
    const user = userEvent.setup()
    render(<CalendarView />)

    await user.click(screen.getByText(event.name))

    expect(screen.getByRole('dialog').textContent).toBe(`Selected: ${event.name}`)
  })

  it('still opens event creation on an empty date', async () => {
    const user = userEvent.setup()
    render(<CalendarView />)

    await user.click(screen.getByText('5'))

    expect(screen.getByRole('dialog').textContent).toContain('New Event')
    expect(screen.getByRole('dialog').textContent).toContain('2026-10-05')
  })
})
