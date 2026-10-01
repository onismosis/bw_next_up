/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GrantEditorDialog } from './GrantEditorDialog'

const grantMutate = vi.fn()
vi.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ status: 'authenticated', volunteerId: 1 }),
}))
vi.mock('@/features/members/hooks', () => ({
  useVolunteers: () => ({ data: [{ id: 2, name: 'Test Member', role: 'member' }] }),
}))
vi.mock('../hooks', () => ({
  useActiveGrants: () => ({ data: [] }),
  useGrantEditor: () => ({ mutate: grantMutate, isPending: false }),
  useRevokeEditor: () => ({ mutate: vi.fn(), isPending: false }),
}))

beforeEach(() => {
  grantMutate.mockReset()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 8, 30, 12))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('default editor expiry in the admin local timezone', () => {
  it.each([
    {
      now: new Date(2026, 9, 31, 12),
      expected: '2026-11-01T23:59',
      deadline: new Date(2026, 10, 1, 23, 59),
    },
    {
      now: new Date(2026, 11, 31, 12),
      expected: '2027-01-03T23:59',
      deadline: new Date(2027, 0, 3, 23, 59),
    },
    {
      now: new Date(2026, 9, 4, 12),
      expected: '2026-10-11T23:59',
      deadline: new Date(2026, 9, 11, 23, 59),
    },
  ])(
    'keeps local Sunday $expected across calendar/offset boundaries',
    ({ now, expected, deadline }) => {
      vi.setSystemTime(now)
      const { container } = render(<GrantEditorDialog onClose={vi.fn()} />)
      const input = container.querySelector<HTMLInputElement>('input[type="datetime-local"]')
      expect(input?.value).toBe(expected)
      fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } })
      fireEvent.click(screen.getByRole('button', { name: 'Grant' }))
      expect(grantMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          expiresAt: deadline.toISOString(),
        }),
        expect.any(Object),
      )
    },
  )

  it('displays next Sunday at 23:59, not its UTC clock time', () => {
    const { container } = render(<GrantEditorDialog onClose={vi.fn()} />)
    const input = container.querySelector<HTMLInputElement>('input[type="datetime-local"]')
    expect(input?.value).toBe('2026-10-04T23:59')
  })

  it('submits the intended local Sunday deadline as a UTC instant', () => {
    render(<GrantEditorDialog onClose={vi.fn()} />)
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Grant' }))
    expect(grantMutate).toHaveBeenCalledWith(
      {
        volunteerId: 2,
        grantedBy: 1,
        expiresAt: new Date(2026, 9, 4, 23, 59).toISOString(),
      },
      expect.any(Object),
    )
  })

  it('preserves an explicitly chosen local deadline', () => {
    const { container } = render(<GrantEditorDialog onClose={vi.fn()} />)
    const input = container.querySelector('input[type="datetime-local"]')
    if (!input) throw new Error('Expiry field missing')
    fireEvent.change(input, { target: { value: '2026-10-08T18:30' } })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Grant' }))
    expect(grantMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        expiresAt: new Date(2026, 9, 8, 18, 30).toISOString(),
      }),
      expect.any(Object),
    )
  })
})
