/* @vitest-environment jsdom */

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Volunteer } from '../api'
import { useDeleteVolunteer, useDemoteToMember, usePromoteToAdmin } from '../hooks'
import { MemberCard } from './MemberCard'

vi.mock('../hooks', () => ({
  useDeleteVolunteer: vi.fn(),
  usePromoteToAdmin: vi.fn(),
  useDemoteToMember: vi.fn(),
}))

const volunteer: Volunteer = {
  id: 7,
  auth_id: 'member-auth-id',
  name: 'Alex',
  email: 'alex@example.test',
  avatar_url: null,
  role: 'member',
  vocal_parts: ['Alto'],
  instruments: ['Keyboard'],
  contact: null,
  song_editor_granted_until: null,
  created_at: '2026-09-30T00:00:00Z',
}

const deleteMutate = vi.fn()

describe('member deletion', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useDeleteVolunteer).mockReturnValue({
      mutate: deleteMutate,
      isPending: false,
    } as unknown as ReturnType<typeof useDeleteVolunteer>)
    vi.mocked(usePromoteToAdmin).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof usePromoteToAdmin>)
    vi.mocked(useDemoteToMember).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useDemoteToMember>)
  })

  afterEach(() => {
    cleanup()
  })

  it('deletes a member after confirmation', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<MemberCard volunteer={volunteer} />)

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(window.confirm).toHaveBeenCalledOnce()
    expect(deleteMutate).toHaveBeenCalledWith(volunteer.id, expect.anything())
  })

  it('keeps the member when deletion is cancelled', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<MemberCard volunteer={volunteer} />)

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(deleteMutate).not.toHaveBeenCalled()
  })

  it('renders a row cached before the multi-part migration without crashing', () => {
    const legacy = {
      ...volunteer,
      vocal_parts: undefined,
      vocal_part: 'Soprano',
    } as unknown as Volunteer

    render(<MemberCard volunteer={legacy} />)

    expect(screen.getByText('Alex')).toBeTruthy()
    expect(screen.getByText(/Soprano/)).toBeTruthy()
  })
})
