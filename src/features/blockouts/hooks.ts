import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import {
  createBlockout,
  deleteBlockout,
  getAllBlockouts,
  getBlockoutsOnDate,
  getBlockoutsByVolunteer,
  updateBlockout,
} from './api'
import type { Updates } from '@/lib/supabase'

export function useMyBlockouts(volunteerId: number) {
  return useQuery({
    queryKey: queryKeys.blockouts.byVolunteer(volunteerId),
    queryFn: () => getBlockoutsByVolunteer(volunteerId),
    enabled: volunteerId > 0,
  })
}

export function useAllBlockouts() {
  return useQuery({
    queryKey: queryKeys.blockouts.all(),
    queryFn: getAllBlockouts,
  })
}

export function useBlockoutsOnDate(date: string) {
  return useQuery({
    queryKey: ['blockouts', 'date', date],
    queryFn: () => getBlockoutsOnDate(date),
  })
}

export function useCreateBlockout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createBlockout,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.blockouts.all() }),
  })
}

export function useUpdateBlockout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Omit<Updates<'blockouts'>, 'id'> }) =>
      updateBlockout(id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.blockouts.all() }),
  })
}

export function useDeleteBlockout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteBlockout,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.blockouts.all() }),
  })
}
