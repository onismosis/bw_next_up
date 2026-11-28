import { redirect } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { membershipHome, resolveMembership } from './api'

async function requireAccess(request: Request, admin: boolean) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    const url = new URL(request.url)
    const next = url.pathname + url.search + url.hash
    return redirect(`/login?${new URLSearchParams({ next }).toString()}`)
  }

  const membership = await resolveMembership(user.id)
  if (membership.status !== 'authenticated') return redirect('/membership')
  if (admin && membership.role !== 'admin') return redirect(membershipHome(membership))

  return null
}

interface LoaderArgs {
  request: Request
}

export const requireMemberLoader = ({ request }: LoaderArgs) => requireAccess(request, false)
export const requireAdminLoader = ({ request }: LoaderArgs) => requireAccess(request, true)
