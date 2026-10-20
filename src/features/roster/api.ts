import { supabase } from '@/lib/supabase'
import type { Tables, Inserts } from '@/lib/supabase'
import type { SongWithLinks } from '@/features/songs/api'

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
      responded_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error

  // Once answered the member no longer needs their own assignment alert. Scoped
  // to type='assignment' so admins' response alerts are never touched (RLS would
  // block those anyway).
  const { error: deleteError } = await supabase
    .from('notification_log')
    .delete()
    .eq('assignment_id', id)
    .eq('type', 'assignment')
  if (deleteError) throw deleteError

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
  payload: Pick<
    Inserts<'assignments'>,
    'event_id' | 'volunteer_id' | 'role' | 'part' | 'instrument'
  >,
): Promise<Assignment> {
  const { data, error } = await supabase.from('assignments').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function deleteAssignment(id: number): Promise<void> {
  const { error } = await supabase.from('assignments').delete().eq('id', id)
  if (error) throw error
}

export type AssignmentWithEventDate = Assignment & {
  events: { id: number; date: string } | null
}

export async function getAssignmentsByDate(date: string): Promise<AssignmentWithEventDate[]> {
  const { data, error } = await supabase
    .from('assignments')
    .select('*, events!inner(id, date)')
    .eq('events.date', date)
  if (error) throw error
  return data as AssignmentWithEventDate[]
}

export type AssignmentWithEvent = Assignment & {
  events: CalendarEventSummary | null
}

export interface CalendarEventSummary {
  id: number
  date: string
  name: string
  time: string | null
  created_at: string
}

export async function getAssignmentsByVolunteer(
  volunteerId: number,
): Promise<AssignmentWithEvent[]> {
  const { data, error } = await supabase
    .from('assignments')
    .select('*, events!inner(id, date, name, time, created_at)')
    .eq('volunteer_id', volunteerId)
    .order('events(date)', { ascending: true })
  if (error) throw error
  return data as AssignmentWithEvent[]
}

export type AssignmentWithVolunteer = Assignment & {
  volunteers: { name: string; vocal_parts: string[]; instruments: string[] }
}

export async function getAssignmentsWithVolunteers(
  eventId: number,
): Promise<AssignmentWithVolunteer[]> {
  const { data, error } = await supabase
    .from('assignments')
    .select('*, volunteers(name, vocal_parts, instruments)')
    .eq('event_id', eventId)
  if (error) throw error
  return data as AssignmentWithVolunteer[]
}

export interface EventSongEntry {
  song_id: number
  songs: SongWithLinks | null
}

export interface EventPlaylistEntry {
  playlist_id: number
  playlists: { id: number; name: string; created_at: string } | null
}

export async function getEventSongs(eventId: number): Promise<EventSongEntry[]> {
  const { data, error } = await supabase
    .from('event_songs')
    .select('*, songs(*, song_links(*))')
    .eq('event_id', eventId)
  if (error) throw error
  return data as EventSongEntry[]
}

export async function addSongToEvent(eventId: number, songId: number): Promise<void> {
  const { error } = await supabase
    .from('event_songs')
    .insert({ event_id: eventId, song_id: songId })
  if (error) throw error
}

export async function removeSongFromEvent(eventId: number, songId: number): Promise<void> {
  const { error } = await supabase
    .from('event_songs')
    .delete()
    .eq('event_id', eventId)
    .eq('song_id', songId)
  if (error) throw error
}

export async function getEventPlaylists(eventId: number): Promise<EventPlaylistEntry[]> {
  const { data, error } = await supabase
    .from('event_playlists')
    .select('*, playlists(id, name, created_at)')
    .eq('event_id', eventId)
  if (error) throw error
  return data as EventPlaylistEntry[]
}

export async function addPlaylistToEvent(eventId: number, playlistId: number): Promise<void> {
  const { error } = await supabase
    .from('event_playlists')
    .insert({ event_id: eventId, playlist_id: playlistId })
  if (error) throw error
}

export async function removePlaylistFromEvent(eventId: number, playlistId: number): Promise<void> {
  const { error } = await supabase
    .from('event_playlists')
    .delete()
    .eq('event_id', eventId)
    .eq('playlist_id', playlistId)
  if (error) throw error
}
