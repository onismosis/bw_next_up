import { supabase } from '@/lib/supabase'
import type { Tables, Updates } from '@/lib/supabase'

export type Volunteer = Tables<'volunteers'>

export async function getVolunteers(): Promise<Volunteer[]> {
  const { data, error } = await supabase.from('volunteers').select('*').order('name')
  if (error) throw error
  return data
}

export async function updateVolunteer(
  id: number,
  patch: Omit<Updates<'volunteers'>, 'id'>,
): Promise<Volunteer> {
  const { data, error } = await supabase
    .from('volunteers')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function promoteToAdmin(id: number): Promise<void> {
  const { error } = await supabase.from('volunteers').update({ role: 'admin' }).eq('id', id)
  if (error) throw error
}

export async function deleteVolunteer(id: number): Promise<void> {
  const { error } = await supabase.from('volunteers').delete().eq('id', id)
  if (error) throw error
}

export async function demoteToMember(id: number): Promise<void> {
  const { error } = await supabase.from('volunteers').update({ role: 'member' }).eq('id', id)
  if (error) throw error
}
