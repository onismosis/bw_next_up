/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Rehearsals } from './Rehearsals'

const db = vi.hoisted(() => ({
  rpc: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  order: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: db.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ order: db.order }) }),
      insert: db.insert,
      update: db.update,
      delete: db.remove,
    }),
  },
}))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

function open(rows: { id: number; starts_at: string }[] = []) {
  db.order.mockResolvedValue({ data: rows, error: null })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Rehearsals eventId={7} />
    </QueryClientProvider>,
  )
}

it('keeps an ambiguous time editable without creating a rehearsal', async () => {
  open()
  db.rpc.mockResolvedValue({ data: null, error: null })
  const input = screen.getByLabelText('Rehearsal start in Toronto')
  fireEvent.change(input, { target: { value: '2026-11-01T01:30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add rehearsal' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('unambiguous Toronto time')
  expect(db.insert).not.toHaveBeenCalled()
  expect(input).toHaveValue('2026-11-01T01:30')
})

it('reschedules the selected rehearsal using the server-resolved Toronto instant', async () => {
  open([{ id: 12, starts_at: '2026-11-29T14:00:00Z' }])
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  const input = screen.getByLabelText('Rehearsal start in Toronto')
  expect(input).toHaveValue('2026-11-29T09:00')
  fireEvent.change(input, { target: { value: '2026-11-29T10:00' } })
  db.rpc.mockResolvedValue({ data: '2026-11-29T15:00:00Z', error: null })
  const eq = vi.fn(() => ({ select: () => ({ single: () => Promise.resolve({ error: null }) }) }))
  db.update.mockReturnValue({ eq })
  fireEvent.click(screen.getByRole('button', { name: 'Save rehearsal' }))
  await waitFor(() => {
    expect(eq).toHaveBeenCalledWith('id', 12)
  })
  expect(db.rpc).toHaveBeenCalledWith('church_instant', { day: '2026-11-29', clock: '10:00' })
  expect(db.update).toHaveBeenCalledWith({ starts_at: '2026-11-29T15:00:00Z' })
})
