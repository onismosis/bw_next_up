import { supabase } from '@/lib/supabase'
import type { Tables, Updates } from '@/lib/supabase'

export type Volunteer = Tables<'volunteers'>

// Rows persisted by older clients (or served before the multi-part migration)
// may still carry a single `vocal_part` and no `vocal_parts` array.
type LegacyVolunteer = Omit<Volunteer, 'vocal_parts'> & {
  vocal_parts?: string[] | null
  vocal_part?: string | null
}

interface VocalPartSource {
  vocal_parts?: string[] | null
  vocal_part?: string | null
}

export function volunteerVocalParts(volunteer: VocalPartSource): string[] {
  if (volunteer.vocal_parts) return volunteer.vocal_parts
  return volunteer.vocal_part ? [volunteer.vocal_part] : []
}

function normalizeVolunteer(row: LegacyVolunteer): Volunteer {
  return { ...row, vocal_parts: volunteerVocalParts(row) } as Volunteer
}

export async function getVolunteers(): Promise<Volunteer[]> {
  const { data, error } = await supabase.from('volunteers').select('*').order('name')
  if (error) throw error
  return (data as unknown as LegacyVolunteer[]).map(normalizeVolunteer)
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
