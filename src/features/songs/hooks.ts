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
import type { SongFormValues } from './schemas'
import type { SongWithLinks } from './api'

function sortSongs(songs: SongWithLinks[]) {
  return [...songs].sort((left, right) => left.title.localeCompare(right.title))
}

export function useSongs() {
  return useQuery({ queryKey: queryKeys.songs.all(), queryFn: getSongs, staleTime: 0 })
}

export function useCreateSong() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ title, artist, lyrics, links }: SongFormValues) =>
      createSong({ title, artist: artist ?? null, lyrics: lyrics ?? null }, links),
    onSuccess: (song) => {
      qc.setQueryData<SongWithLinks[]>(queryKeys.songs.all(), (current) =>
        sortSongs([...(current ?? []).filter((entry) => entry.id !== song.id), song]),
      )
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.songs.all() })
    },
  })
}

export function useUpdateSong() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      patch,
      links,
    }: {
      id: number
      patch: Omit<Updates<'songs'>, 'id'>
      links: SongFormValues['links']
    }) => updateSong(id, patch, links),
    onSuccess: (song) => {
      qc.setQueryData<SongWithLinks[]>(queryKeys.songs.all(), (current) =>
        sortSongs([...(current ?? []).filter((entry) => entry.id !== song.id), song]),
      )
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.songs.all() })
    },
  })
}

export function useDeleteSong() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteSong,
    onSuccess: (_, deletedId) => {
      qc.setQueryData<SongWithLinks[]>(queryKeys.songs.all(), (current) =>
        (current ?? []).filter((song) => song.id !== deletedId),
      )
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.songs.all() })
    },
  })
}

export function useCreateSongLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createSongLink,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.songs.all() })
    },
  })
}

export function useDeleteSongLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteSongLink,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.songs.all() })
    },
  })
}

export function useActiveGrants() {
  return useQuery({ queryKey: queryKeys.songs.grants(), queryFn: getActiveGrants })
}

export function useGrantEditor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      volunteerId,
      expiresAt,
      grantedBy,
    }: {
      volunteerId: number
      expiresAt: string
      grantedBy: number
    }) => grantSongEditor(volunteerId, expiresAt, grantedBy),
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
