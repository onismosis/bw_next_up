/* @vitest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getTally } from '../api'
import AdminTallyPage from './admin-tally'

vi.mock('../api', () => ({ getTally: vi.fn() }))
const getTallyMock = vi.mocked(getTally)
const rows = [
  { id: 1, name: 'Test Member', lead_count: 2, bgv_count: 1, instrumentalist_count: 0, total: 3 },
]
let client: QueryClient

function renderPage() {
  const result = render(
    <QueryClientProvider client={client}>
      <AdminTallyPage />
    </QueryClientProvider>,
  )
  const dates = result.container.querySelectorAll('input[type="date"]')
  const start = dates[0]
  const end = dates[1]
  if (!start || !end) throw new Error('Date range fields missing')
  return { start, end }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 8, 30, 12))
  getTallyMock.mockReset().mockResolvedValue(rows)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})
afterEach(() => {
  cleanup()
  client.clear()
  vi.useRealTimers()
})

describe('tally date ranges', () => {
  it('defaults to the complete current local month', async () => {
    renderPage()
    await screen.findByText('Test Member')
    expect(getTallyMock).toHaveBeenCalledWith('2026-09-01', '2026-09-30')
  })

  it('does not query or display a report for a reversed range and recovers when corrected', async () => {
    const { start, end } = renderPage()
    await screen.findByText('Test Member')
    getTallyMock.mockClear()
    fireEvent.change(start, { target: { value: '2026-10-01' } })
    await waitFor(() => {
      expect(screen.queryByRole('table')).toBeNull()
    })
    expect(screen.getByRole('alert').textContent).toMatch(/start date.*on or before.*end date/i)
    expect(getTallyMock).not.toHaveBeenCalled()

    fireEvent.change(end, { target: { value: '2026-10-31' } })
    await screen.findByText('Test Member')
    expect(getTallyMock).toHaveBeenCalledWith('2026-10-01', '2026-10-31')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('hides the report while either date is cleared without making an empty-date request', async () => {
    const { end } = renderPage()
    await screen.findByText('Test Member')
    getTallyMock.mockClear()
    fireEvent.change(end, { target: { value: '' } })
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('alert').textContent).toMatch(/select.*start.*end date/i)
    expect(getTallyMock).not.toHaveBeenCalled()
  })

  it('allows a same-day inclusive range', async () => {
    const { start } = renderPage()
    await screen.findByText('Test Member')
    fireEvent.change(start, { target: { value: '2026-09-30' } })
    await waitFor(() => {
      expect(getTallyMock).toHaveBeenCalledWith('2026-09-30', '2026-09-30')
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
