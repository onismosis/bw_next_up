import type { Session } from '@/types/app.types'
import { supabase } from '@/lib/supabase'
import type { Tables } from '@/lib/supabase'

export type Volunteer = Tables<'volunteers'>

export async function getCurrentVolunteer(authId: string): Promise<Volunteer | null> {
  const { data, error } = await supabase
    .from('volunteers')
    .select('*')
    .eq('auth_id', authId)
    .maybeSingle()

  if (error) throw error
  return data
}

type Membership = { status: 'approved'; volunteer: Volunteer } | { status: 'pending' | 'declined' }

export async function resolveMembership(account: string): Promise<Session> {
  // Existing approved profiles can use the normal RLS-protected read.
  let volunteer = await getCurrentVolunteer(account)
  if (!volunteer) {
    const { data, error } = await supabase.rpc('resolve_membership')
    if (error) {
      return {
        status: 'error',
        message:
          error.code === '22023' ? error.message : 'Could not check your membership. Try again.',
      }
    }
    const membership = data as unknown as Membership
    if (membership.status !== 'approved') return { status: membership.status }
    volunteer = membership.volunteer
  }

  if (volunteer.auth_id !== account) throw new Error('The signed-in account changed')
  return {
    status: 'authenticated',
    volunteerId: volunteer.id,
    role: volunteer.role,
    name: volunteer.name,
    grantedUntil: volunteer.song_editor_granted_until,
  }
}

export function membershipHome(session: Session): string {
  if (session.status === 'authenticated') {
    return session.role === 'admin' ? '/admin/roster' : '/member/schedule'
  }
  return session.status === 'guest' ? '/login' : '/membership'
}

export function membershipDestination(session: Session, next: string | null): string {
  if (session.status === 'authenticated' && next?.startsWith('/member/')) return next
  if (
    session.status === 'authenticated' &&
    session.role === 'admin' &&
    next?.startsWith('/admin/')
  ) {
    return next
  }
  return membershipHome(session)
}
