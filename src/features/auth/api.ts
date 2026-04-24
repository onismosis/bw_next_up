import type { User } from '@supabase/supabase-js'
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

export async function upsertVolunteer(
  authId: string,
  name: string,
  email: string,
  avatarUrl: string | null,
): Promise<Volunteer> {
  const { data, error } = await supabase
    .from('volunteers')
    .upsert({ auth_id: authId, name, email, avatar_url: avatarUrl }, { onConflict: 'auth_id' })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function ensureVolunteer(authUser: User): Promise<Volunteer> {
  const existingVolunteer = await getCurrentVolunteer(authUser.id)
  if (existingVolunteer) return existingVolunteer

  const fullName =
    typeof authUser.user_metadata.full_name === 'string' ? authUser.user_metadata.full_name : null
  const avatarUrl =
    typeof authUser.user_metadata.avatar_url === 'string' ? authUser.user_metadata.avatar_url : null
  const email = authUser.email ?? null

  if (!email) {
    throw new Error('Authenticated user is missing an email address')
  }

  return upsertVolunteer(authUser.id, fullName ?? email, email, avatarUrl)
}
