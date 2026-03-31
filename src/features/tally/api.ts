import { supabase } from '@/lib/supabase'

export interface TallyRow {
  id: number
  name: string
  lead_count: number
  bgv_count: number
  instrumentalist_count: number
  total: number
}

export async function getTally(startDate: string, endDate: string): Promise<TallyRow[]> {
  const { data, error } = await supabase.rpc('get_tally', {
    start_date: startDate,
    end_date: endDate,
  })
  if (error) throw error
  return data as TallyRow[]
}
