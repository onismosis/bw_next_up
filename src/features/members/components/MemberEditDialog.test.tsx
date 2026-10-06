/* @vitest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/queryKeys'
import { updateVolunteer, type Volunteer } from '../api'
import { MemberEditDialog } from './MemberEditDialog'

vi.mock('../api', () => ({
  getVolunteers: vi.fn(),
  updateVolunteer: vi.fn(),
  promoteToAdmin: vi.fn(),
  demoteToMember: vi.fn(),
}))

const volunteer: Volunteer = {
  id: 7,
  auth_id: 'member-auth-id',
  name: 'Alex',
  email: 'alex@example.test',
  avatar_url: null,
  role: 'member',
  vocal_parts: [],
  instruments: [],
  contact: null,
  song_editor_granted_until: null,
  created_at: '2026-09-30T00:00:00Z',
}

let queryClient: QueryClient
const onClose = vi.fn()

function renderEditor(member: Volunteer = volunteer) {
  queryClient.setQueryData(queryKeys.volunteers.all(), [member])
  render(
    <QueryClientProvider client={queryClient}>
      <MemberEditDialog volunteer={member} onClose={onClose} />
    </QueryClientProvider>,
  )
}

describe('member profile editing', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    vi.mocked(updateVolunteer).mockImplementation((id, patch) =>
      Promise.resolve({
        ...volunteer,
        ...patch,
        id,
      }),
    )
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
  })

  it('saves instruments and contact for a member whose vocal part is None', async () => {
    const user = userEvent.setup()
    renderEditor()

    await user.click(screen.getByRole('checkbox', { name: 'Keyboard' }))
    await user.type(screen.getByRole('textbox'), '  555-0100  ')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateVolunteer).toHaveBeenCalledWith(volunteer.id, {
        vocal_parts: [],
        instruments: ['Keyboard'],
        contact: '555-0100',
      })
    })
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
    expect(queryClient.getQueryState(queryKeys.volunteers.all())?.isInvalidated).toBe(true)
  })

  it('clears an existing vocal part without losing instruments or contact', async () => {
    const user = userEvent.setup()
    renderEditor({
      ...volunteer,
      vocal_parts: ['Alto'],
      instruments: ['Bass'],
      contact: '555-0101',
    })

    await user.click(screen.getByRole('checkbox', { name: 'Alto' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateVolunteer).toHaveBeenCalledWith(volunteer.id, {
        vocal_parts: [],
        instruments: ['Bass'],
        contact: '555-0101',
      })
    })
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })

  it('supports selecting multiple vocal parts and removes all instrument tags', async () => {
    const user = userEvent.setup()
    renderEditor({ ...volunteer, vocal_parts: ['Alto'], instruments: ['Bass'] })

    await user.click(screen.getByRole('checkbox', { name: 'Tenor' }))
    await user.click(screen.getByRole('checkbox', { name: 'Bass' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateVolunteer).toHaveBeenCalledWith(volunteer.id, {
        vocal_parts: ['Alto', 'Tenor'],
        instruments: [],
        contact: '',
      })
    })
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })

  it('still rejects contact details longer than 200 characters', async () => {
    const user = userEvent.setup()
    renderEditor({ ...volunteer, vocal_parts: ['Alto'] })

    await user.type(screen.getByRole('textbox'), 'x'.repeat(201))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/200/)).toBeTruthy()
    expect(updateVolunteer).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })
})
