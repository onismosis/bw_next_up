import { localDateKey } from '@/shared/date'
import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { supabase, type Tables } from '@/lib/supabase'
import {
  addPlaylistToEvent,
  addSongToEvent,
  createAssignment,
  createEvent,
  deleteAssignment,
  deleteEvent,
  getAssignmentsByDate,
  getAssignmentsByVolunteer,
  getAssignmentsWithVolunteers,
  getEventPlaylists,
  getEventSongs,
  getEvents,
  removePlaylistFromEvent,
  removeSongFromEvent,
  respondToAssignment,
} from './api'
import type { AssignmentStatus } from './api'

async function invalidateAssignmentViews(queryClient: QueryClient, eventId: number) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.assignments.byEvent(eventId) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.assignments.byIdPrefix() }),
    queryClient.invalidateQueries({ queryKey: ['assignments', 'volunteer'] }),
    queryClient.invalidateQueries({ queryKey: ['assignments', 'date'] }),
    queryClient.invalidateQueries({ queryKey: ['tally'] }),
  ])
}

export function useEvents() {
  return useQuery({
    queryKey: queryKeys.events.all(),
    queryFn: getEvents,
  })
}

export function useCreateEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createEvent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all() })
    },
  })
}

export function useDeleteEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteEvent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.assignments.byIdPrefix() })
      void queryClient.invalidateQueries({ queryKey: ['assignments', 'volunteer'] })
      void queryClient.invalidateQueries({ queryKey: ['tally'] })
    },
  })
}

export function useAssignments(eventId: number) {
  return useQuery({
    queryKey: queryKeys.assignments.byEvent(eventId),
    queryFn: () => getAssignmentsWithVolunteers(eventId),
    enabled: eventId > 0,
  })
}

export function useCreateAssignment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createAssignment,
    onSuccess: (_, variables) => invalidateAssignmentViews(queryClient, variables.event_id),
  })
}

export function useDeleteAssignment(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteAssignment,
    onSuccess: () => invalidateAssignmentViews(queryClient, eventId),
  })
}

export function useRespondToAssignment(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: number
      status: AssignmentStatus
      reason?: string | undefined
    }) => respondToAssignment(id, status, reason),
    onSuccess: () => {
      void invalidateAssignmentViews(queryClient, eventId)
      // The responded assignment's notification is deleted server-side, so the
      // bell must refetch to drop it immediately.
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useAssignmentRealtime(eventId: number) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (eventId <= 0) return

    const channel = supabase
      .channel(`assignments:event_id=eq.${String(eventId)}`)
      .on<Tables<'assignments'>>(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'assignments',
          filter: `event_id=eq.${String(eventId)}`,
        },
        () => {
          void invalidateAssignmentViews(queryClient, eventId)
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [eventId, queryClient])
}

export type MyAssignment = Tables<'assignments'> & {
  events: { id: number; date: string; name: string; time: string | null } | null
}

export function useMyAssignments(volunteerId: number, month?: Date) {
  const today = localDateKey()
  const start = month ? localDateKey(month) : today
  const end = month ? localDateKey(new Date(month.getFullYear(), month.getMonth() + 1, 1)) : null
  return useQuery({
    queryKey: month
      ? [...queryKeys.assignments.byVolunteer(volunteerId), start, end]
      : queryKeys.assignments.byVolunteer(volunteerId),
    ...(!month && {
      select: (assignments: MyAssignment[]) =>
        assignments.filter((assignment) => assignment.events && assignment.events.date >= today),
    }),
    queryFn: async () => {
      const query = supabase
        .from('assignments')
        .select('*, events!inner(id, date, name, time)')
        .eq('volunteer_id', volunteerId)
        .gte('events.date', start)
        .order('events(date)', { ascending: true })
      if (end) query.lt('events.date', end)
      const { data, error } = await query
      if (error) throw error
      return data as MyAssignment[]
    },
    enabled: volunteerId > 0,
  })
}

// Admin "member view" shows a member's whole schedule, past and future, so the
// calendar can render every day they have been scheduled.
export function useVolunteerSchedule(volunteerId: number) {
  return useQuery({
    queryKey: queryKeys.assignments.byVolunteerSchedule(volunteerId),
    queryFn: () => getAssignmentsByVolunteer(volunteerId),
    enabled: volunteerId > 0,
  })
}

export function useAssignmentsByDate(date: string) {
  return useQuery({
    queryKey: queryKeys.assignments.byDate(date),
    queryFn: () => getAssignmentsByDate(date),
    enabled: date !== '',
  })
}

export function useEventSongs(eventId: number) {
  return useQuery({
    queryKey: queryKeys.events.songs(eventId),
    queryFn: () => getEventSongs(eventId),
    enabled: eventId > 0,
  })
}

export function useAddSongToEvent(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (songId: number) => addSongToEvent(eventId, songId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.songs(eventId) })
    },
  })
}

export function useRemoveSongFromEvent(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (songId: number) => removeSongFromEvent(eventId, songId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.songs(eventId) })
    },
  })
}

export function useEventPlaylists(eventId: number) {
  return useQuery({
    queryKey: queryKeys.events.playlists(eventId),
    queryFn: () => getEventPlaylists(eventId),
    enabled: eventId > 0,
  })
}

export function useAddPlaylistToEvent(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (playlistId: number) => addPlaylistToEvent(eventId, playlistId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.playlists(eventId) })
    },
  })
}

export function useRemovePlaylistFromEvent(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (playlistId: number) => removePlaylistFromEvent(eventId, playlistId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.playlists(eventId) })
    },
  })
}
