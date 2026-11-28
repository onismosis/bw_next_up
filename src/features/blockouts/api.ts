import { supabase } from '@/lib/supabase'
import type { Tables, Inserts, Updates } from '@/lib/supabase'

export type Blockout = Tables<'blockouts'>

export type BlockoutWithVolunteer = Blockout & {
  volunteers: { name: string } | null
}

export async function getBlockoutsByVolunteer(volunteerId: number): Promise<Blockout[]> {
  const { data, error } = await supabase
    .from('blockouts')
    .select('*')
    .eq('volunteer_id', volunteerId)
    .order('start_date')
  if (error) throw error
  return data
}

export async function getAllBlockouts(): Promise<BlockoutWithVolunteer[]> {
  const { data, error } = await supabase
    .from('blockouts')
    .select('*, volunteers(name)')
    .order('start_date', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return data as unknown as BlockoutWithVolunteer[]
}

export async function getBlockoutsOnDate(date: string): Promise<Blockout[]> {
  const { data, error } = await supabase
    .from('blockouts')
    .select('*')
    .lte('start_date', date)
    .gte('end_date', date)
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
