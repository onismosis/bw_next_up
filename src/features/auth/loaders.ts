import { redirect } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { getCurrentVolunteer } from './api'

export async function requireAdminLoader() {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return redirect('/login')

  const volunteer = await getCurrentVolunteer(user.id)

  if (volunteer?.role !== 'admin') return redirect('/login')

  return null
}

export async function requireMemberLoader() {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return redirect('/login')

  const volunteer = await getCurrentVolunteer(user.id)

  if (!volunteer) return redirect('/login')

  return { role: volunteer.role }
}
