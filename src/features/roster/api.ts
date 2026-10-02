import { supabase } from '@/lib/supabase'
import type { Tables, Inserts } from '@/lib/supabase'

export type Event = Tables<'events'>
export type Assignment = Tables<'assignments'>
export type AssignmentStatus = Assignment['status']

export async function respondToAssignment(
  id: number,
  status: AssignmentStatus,
  reason?: string,
): Promise<Assignment> {
  const { data, error } = await supabase
    .from('assignments')
    .update({
      status,
      response_reason: status === 'declined' ? (reason ?? null) : null,
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getEvents(): Promise<Event[]> {
  const { data, error } = await supabase.from('events').select('*').order('date')
  if (error) throw error
  return data
}

export async function createEvent(
  payload: Omit<Inserts<'events'>, 'id' | 'created_at'>,
): Promise<Event> {
  const { data, error } = await supabase.from('events').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function deleteEvent(id: number): Promise<void> {
  const { error } = await supabase.from('events').delete().eq('id', id)
  if (error) throw error
}

export async function getAssignmentsByEvent(eventId: number): Promise<Assignment[]> {
  const { data, error } = await supabase.from('assignments').select('*').eq('event_id', eventId)
  if (error) throw error
  return data
}

export async function createAssignment(
  payload: Pick<Inserts<'assignments'>, 'event_id' | 'volunteer_id' | 'role'>,
): Promise<Assignment> {
  const { data, error } = await supabase.from('assignments').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function deleteAssignment(id: number): Promise<void> {
  const { error } = await supabase.from('assignments').delete().eq('id', id)
  if (error) throw error
}

export type AssignmentWithVolunteer = Assignment & {
  volunteers: { name: string; vocal_part: string | null; instruments: string[] }
}

export async function getAssignmentsWithVolunteers(
  eventId: number,
): Promise<AssignmentWithVolunteer[]> {
  const { data, error } = await supabase
    .from('assignments')
    .select('*, volunteers(name, vocal_part, instruments)')
    .eq('event_id', eventId)
  if (error) throw error
  return data as AssignmentWithVolunteer[]
}
