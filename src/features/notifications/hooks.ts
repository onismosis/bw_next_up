import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { supabase, type Tables } from '@/lib/supabase'
import {
  deleteNotification,
  deletePastEventNotifications,
  getAssignmentDetail,
  getNotificationLog,
  getNotificationSettings,
  markAsRead,
  upsertNotificationSettings,
} from './api'

export function useAssignmentDetail(assignmentId: number) {
  return useQuery({
    queryKey: queryKeys.assignments.byId(assignmentId),
    queryFn: () => getAssignmentDetail(assignmentId),
    enabled: assignmentId > 0,
  })
}

export function useNotificationLog(volunteerId: number) {
  return useQuery({
    queryKey: queryKeys.notifications.log(volunteerId),
    queryFn: async () => {
      await deletePastEventNotifications(volunteerId)
      return getNotificationLog(volunteerId)
    },
    enabled: volunteerId > 0,
  })
}

export function useNotificationSettings(volunteerId: number) {
  return useQuery({
    queryKey: queryKeys.notifications.settings(volunteerId),
    queryFn: () => getNotificationSettings(volunteerId),
    enabled: volunteerId > 0,
  })
}

export function useMarkAsRead(volunteerId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: markAsRead,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.notifications.log(volunteerId) })
    },
  })
}

export function useDeleteNotification(volunteerId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteNotification,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.notifications.log(volunteerId) })
    },
  })
}

export function useUpsertSettings(volunteerId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Parameters<typeof upsertNotificationSettings>[1]) =>
      upsertNotificationSettings(volunteerId, patch),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: queryKeys.notifications.settings(volunteerId),
      })
    },
  })
}

export function useNotificationRealtime(volunteerId: number) {
  const qc = useQueryClient()

  useEffect(() => {
    if (volunteerId <= 0) return

    const channel = supabase
      .channel(`notification_log:volunteer_id=eq.${String(volunteerId)}`)
      .on<Tables<'notification_log'>>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notification_log',
          filter: `volunteer_id=eq.${String(volunteerId)}`,
        },
        () => {
          void qc.invalidateQueries({
            queryKey: queryKeys.notifications.log(volunteerId),
          })
        },
      )
      .on<Tables<'notification_log'>>(
        'postgres_changes',
        // Unfiltered: DELETE payloads may only carry the primary key, so an
        // equality filter would silently drop them. A refetch is cheap.
        { event: 'DELETE', schema: 'public', table: 'notification_log' },
        () => {
          void qc.invalidateQueries({
            queryKey: queryKeys.notifications.log(volunteerId),
          })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [volunteerId, qc])
}
