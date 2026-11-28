import { Modal } from '@/shared/ui/Modal'
import { useState } from 'react'
import { defaultPlaylistName } from '../playlist-utils'
import type { PlaylistWithSongs, SongWithLinks } from '../api'
import {
  useAddSongToPlaylist,
  useCreatePlaylist,
  useDeletePlaylist,
  usePlaylists,
  useRemoveSongFromPlaylist,
} from '../hooks'

interface Props {
  songs: SongWithLinks[]
  canEdit: boolean
}

function PlaylistForm({
  placeholder,
  onCreate,
  isPending,
  isError,
  onClose,
}: {
  placeholder: string
  onCreate: (name: string) => void
  isPending: boolean
  isError: boolean
  onClose: () => void
}) {
  const [name, setName] = useState('')

  return (
    <Modal title="New Playlist" onClose={onClose}>
      <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4">
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
          }}
          placeholder={placeholder}
          aria-label="Playlist name"
          className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base placeholder:text-warm-green-800/50"
        />
        <p className="text-xs text-warm-green-800/50">
          Leave empty to use the suggested name “{placeholder}”.
        </p>
        {isError && (
          <p role="alert" className="text-sm text-burgundy-900">
            Could not create the playlist. Try again.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg border border-warm-green-950/15 min-h-11 px-4 text-sm text-warm-green-800 hover:bg-warm-green-cream"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onCreate(name.trim() || placeholder)
            }}
            disabled={isPending}
            className="rounded-lg bg-warm-green-600 min-h-11 px-4 text-sm font-medium text-white hover:bg-warm-green-800 disabled:opacity-50"
          >
            Create
          </button>
        </div>
      </div>
    </Modal>
  )
}

export function PlaylistSection({ songs, canEdit }: Props) {
  const [creating, setCreating] = useState(false)
  const [expanded, setExpanded] = useState<number | null>(null)
  const { data: playlists = [] } = usePlaylists()
  const createPlaylist = useCreatePlaylist()
  const deletePlaylist = useDeletePlaylist()
  const addSong = useAddSongToPlaylist()
  const removeSong = useRemoveSongFromPlaylist()

  const placeholder = defaultPlaylistName(playlists)

  return (
    <section className="space-y-3" aria-label="Playlists">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-warm-green-950">Playlists</h2>
        {canEdit && (
          <button
            onClick={() => {
              createPlaylist.reset()
              setCreating(true)
            }}
            className="min-h-11 rounded-lg bg-warm-green-600 px-3 text-sm font-medium text-white hover:bg-warm-green-800"
          >
            + New Playlist
          </button>
        )}
      </div>

      {playlists.length === 0 && (
        <p className="text-sm text-warm-green-800/70">No playlists yet.</p>
      )}

      <div className="space-y-2">
        {playlists.map((playlist: PlaylistWithSongs) => (
          <div
            key={playlist.id}
            className="rounded-lg border border-warm-green-950/15 bg-white p-4"
            data-playlist-id={playlist.id}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  setExpanded(expanded === playlist.id ? null : playlist.id)
                }}
                aria-expanded={expanded === playlist.id}
                className="min-h-11 min-w-0 wrap-anywhere text-left"
              >
                <p className="font-medium text-warm-green-950">
                  {expanded === playlist.id ? '▾ ' : '▸ '}
                  {playlist.name}
                </p>
                <p className="text-xs text-warm-green-800/70">
                  {playlist.playlist_songs.length}{' '}
                  {playlist.playlist_songs.length === 1 ? 'song' : 'songs'}
                </p>
              </button>
              {canEdit && (
                <button
                  onClick={() => {
                    if (!window.confirm(`Delete "${playlist.name}"? This cannot be undone.`)) {
                      return
                    }
                    deletePlaylist.mutate(playlist.id)
                  }}
                  className="min-h-11 shrink-0 px-2 text-sm text-burgundy-900 hover:text-burgundy-900"
                >
                  Delete
                </button>
              )}
            </div>

            {expanded === playlist.id && (
              <div className="mt-3 space-y-2 border-t border-warm-green-950/10 pt-3">
                {playlist.playlist_songs.length === 0 && (
                  <p className="text-sm text-warm-green-800/70">No songs in this playlist yet.</p>
                )}
                {playlist.playlist_songs.map((entry) => (
                  <div key={entry.song_id} className="flex items-center justify-between gap-2">
                    <p className="min-w-0 wrap-anywhere text-sm text-warm-green-800">
                      {entry.songs?.title ?? 'Unknown song'}
                      {entry.songs?.artist ? (
                        <span className="text-warm-green-800/50"> · {entry.songs.artist}</span>
                      ) : null}
                    </p>
                    {canEdit && (
                      <button
                        onClick={() => {
                          removeSong.mutate({ playlistId: playlist.id, songId: entry.song_id })
                        }}
                        className="min-h-11 shrink-0 px-2 text-sm text-burgundy-900/80 hover:text-burgundy-900"
                        aria-label={`Remove ${entry.songs?.title ?? 'song'} from ${playlist.name}`}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}

                {canEdit && (
                  <select
                    value=""
                    aria-label={`Add song to ${playlist.name}`}
                    onChange={(e) => {
                      const songId = Number(e.target.value)
                      if (songId > 0) addSong.mutate({ playlistId: playlist.id, songId })
                    }}
                    className="min-h-11 w-full rounded-lg border border-warm-green-950/15 px-3 text-base"
                  >
                    <option value="">+ Add a song…</option>
                    {songs
                      .filter((song) => !playlist.playlist_songs.some((p) => p.song_id === song.id))
                      .map((song) => (
                        <option key={song.id} value={song.id}>
                          {song.title}
                        </option>
                      ))}
                  </select>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {canEdit && creating && (
        <PlaylistForm
          placeholder={placeholder}
          isPending={createPlaylist.isPending}
          isError={createPlaylist.isError}
          onClose={() => {
            setCreating(false)
          }}
          onCreate={(name) => {
            createPlaylist.mutate(name, {
              onSuccess: () => {
                setCreating(false)
              },
            })
          }}
        />
      )}
    </section>
  )
}
