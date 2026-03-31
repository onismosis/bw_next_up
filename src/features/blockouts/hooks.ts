import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { createBlockout, deleteBlockout, getBlockoutsByVolunteer, updateBlockout } from './api'
import type { Updates } from '@/lib/supabase'

export function useMyBlockouts(volunteerId: number) {
  return useQuery({
    queryKey: queryKeys.blockouts.byVolunteer(volunteerId),
    queryFn: () => getBlockoutsByVolunteer(volunteerId),
    enabled: volunteerId > 0,
  })
}

export function useCreateBlockout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createBlockout,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.blockouts.byVolunteer(data.volunteer_id),
      })
    },
  })
}

export function useUpdateBlockout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Omit<Updates<'blockouts'>, 'id'> }) =>
      updateBlockout(id, patch),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.blockouts.byVolunteer(data.volunteer_id),
      })
    },
  })
}

export function useDeleteBlockout(volunteerId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteBlockout,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.blockouts.byVolunteer(volunteerId),
      })
    },
  })
}
