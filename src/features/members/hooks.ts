import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import {
  demoteToMember,
  deleteVolunteer,
  getVolunteers,
  promoteToAdmin,
  updateVolunteer,
} from './api'
import type { Updates } from '@/lib/supabase'

export function useVolunteers() {
  return useQuery({
    queryKey: queryKeys.volunteers.all(),
    queryFn: getVolunteers,
  })
}

export function useUpdateVolunteer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Omit<Updates<'volunteers'>, 'id'> }) =>
      updateVolunteer(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.volunteers.all() })
    },
  })
}

export function usePromoteToAdmin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: promoteToAdmin,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.volunteers.all() })
    },
  })
}

export function useDemoteToMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: demoteToMember,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.volunteers.all() })
    },
  })
}

export function useDeleteVolunteer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteVolunteer,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.volunteers.all() })
    },
  })
}
