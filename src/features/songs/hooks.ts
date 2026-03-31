import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import {
  createSong,
  createSongLink,
  deleteSong,
  deleteSongLink,
  getActiveGrants,
  getSongs,
  grantSongEditor,
  revokeSongEditor,
  updateSong,
} from './api'
import type { Updates } from '@/lib/supabase'

export function useSongs() {
  return useQuery({ queryKey: queryKeys.songs.all(), queryFn: getSongs })
}

export function useCreateSong() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createSong,
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.songs.all() }),
  })
}

export function useUpdateSong() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Omit<Updates<'songs'>, 'id'> }) =>
      updateSong(id, patch),
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.songs.all() }),
  })
}

export function useDeleteSong() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteSong,
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.songs.all() }),
  })
}

export function useCreateSongLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createSongLink,
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.songs.all() }),
  })
}

export function useDeleteSongLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteSongLink,
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.songs.all() }),
  })
}

export function useActiveGrants() {
  return useQuery({ queryKey: queryKeys.songs.grants(), queryFn: getActiveGrants })
}

export function useGrantEditor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ volunteerId, expiresAt }: { volunteerId: number; expiresAt: string }) =>
      grantSongEditor(volunteerId, expiresAt),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.songs.grants() })
      void qc.invalidateQueries({ queryKey: queryKeys.volunteers.all() })
    },
  })
}

export function useRevokeEditor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ grantId, volunteerId }: { grantId: number; volunteerId: number }) =>
      revokeSongEditor(grantId, volunteerId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.songs.grants() })
      void qc.invalidateQueries({ queryKey: queryKeys.volunteers.all() })
    },
  })
}
