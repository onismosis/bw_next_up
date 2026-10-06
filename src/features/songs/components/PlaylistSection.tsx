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
}

function PlaylistForm({
  placeholder,
  onCreate,
  isPending,
  onClose,
}: {
  placeholder: string
  onCreate: (name: string) => void
  isPending: boolean
  onClose: () => void
}) {
  const [name, setName] = useState('')

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New playlist"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4"
      >
        <h2 className="text-lg font-semibold text-warm-green-950">New Playlist</h2>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
          }}
          placeholder={placeholder}
          aria-label="Playlist name"
          className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm placeholder:text-warm-green-800/50"
        />
        <p className="text-xs text-warm-green-800/50">
          Leave empty to use the suggested name “{placeholder}”.
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm text-warm-green-800 hover:bg-warm-green-cream"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onCreate(name.trim() || placeholder)
            }}
            disabled={isPending}
            className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800 disabled:opacity-50"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  )
}

export function PlaylistSection({ songs }: Props) {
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
        <button
          onClick={() => {
            setCreating(true)
          }}
          className="rounded-lg bg-warm-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-warm-green-800"
        >
          + New Playlist
        </button>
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
                className="text-left"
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
              <button
                onClick={() => {
                  if (!window.confirm(`Delete "${playlist.name}"? This cannot be undone.`)) {
                    return
                  }
                  deletePlaylist.mutate(playlist.id)
                }}
                className="text-sm text-burgundy-900 hover:text-burgundy-900"
              >
                Delete
              </button>
            </div>

            {expanded === playlist.id && (
              <div className="mt-3 space-y-2 border-t border-warm-green-950/10 pt-3">
                {playlist.playlist_songs.length === 0 && (
                  <p className="text-sm text-warm-green-800/70">No songs in this playlist yet.</p>
                )}
                {playlist.playlist_songs.map((entry) => (
                  <div key={entry.song_id} className="flex items-center justify-between gap-2">
                    <p className="text-sm text-warm-green-800">
                      {entry.songs?.title ?? 'Unknown song'}
                      {entry.songs?.artist ? (
                        <span className="text-warm-green-800/50"> · {entry.songs.artist}</span>
                      ) : null}
                    </p>
                    <button
                      onClick={() => {
                        removeSong.mutate({ playlistId: playlist.id, songId: entry.song_id })
                      }}
                      className="text-xs text-burgundy-900/80 hover:text-burgundy-900"
                      aria-label={`Remove ${entry.songs?.title ?? 'song'} from ${playlist.name}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}

                <select
                  value=""
                  aria-label={`Add song to ${playlist.name}`}
                  onChange={(e) => {
                    const songId = Number(e.target.value)
                    if (songId > 0) addSong.mutate({ playlistId: playlist.id, songId })
                  }}
                  className="w-full rounded-lg border border-warm-green-950/15 px-3 py-1.5 text-sm"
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
              </div>
            )}
          </div>
        ))}
      </div>

      {creating && (
        <PlaylistForm
          placeholder={placeholder}
          isPending={createPlaylist.isPending}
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
