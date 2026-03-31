import { supabase } from '@/lib/supabase'
import type { Tables, Inserts, Updates } from '@/lib/supabase'

export type Blockout = Tables<'blockouts'>

export async function getBlockoutsByVolunteer(volunteerId: number): Promise<Blockout[]> {
  const { data, error } = await supabase
    .from('blockouts')
    .select('*')
    .eq('volunteer_id', volunteerId)
    .order('start_date')
  if (error) throw error
  return data
}

export async function createBlockout(
  payload: Omit<Inserts<'blockouts'>, 'id' | 'created_at'>,
): Promise<Blockout> {
  const { data, error } = await supabase.from('blockouts').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function updateBlockout(
  id: number,
  patch: Omit<Updates<'blockouts'>, 'id'>,
): Promise<Blockout> {
  const { data, error } = await supabase
    .from('blockouts')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteBlockout(id: number): Promise<void> {
  const { error } = await supabase.from('blockouts').delete().eq('id', id)
  if (error) throw error
}
