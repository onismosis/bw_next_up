import { useState } from 'react'
import { SongForm } from '@/features/songs/components/SongForm'
import { SongCard } from '@/features/songs/components/SongCard'
import type { SongFormValues } from '@/features/songs/schemas'
import { defaultPlaylistName } from '@/features/songs/playlist-utils'
import { useCreatePlaylist, useCreateSong, usePlaylists, useSongs } from '@/features/songs/hooks'
import type { Event } from '../api'
import {
  useAddPlaylistToEvent,
  useAddSongToEvent,
  useEventPlaylists,
  useEventSongs,
  useRemovePlaylistFromEvent,
  useRemoveSongFromEvent,
} from '../hooks'

type Tab = 'songs' | 'playlists'

interface Props {
  event: Event
  onClose: () => void
}

export function EventMusicDialog({ event, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('songs')
  const [creatingSong, setCreatingSong] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [songQuery, setSongQuery] = useState('')
  const [playlistQuery, setPlaylistQuery] = useState('')
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<number | null>(null)

  const { data: songs = [] } = useSongs()
  const { data: playlists = [] } = usePlaylists()
  const { data: eventSongs = [] } = useEventSongs(event.id)
  const { data: eventPlaylists = [] } = useEventPlaylists(event.id)

  const createSong = useCreateSong()
  const createPlaylist = useCreatePlaylist()
  const addSong = useAddSongToEvent(event.id)
  const removeSong = useRemoveSongFromEvent(event.id)
  const addPlaylist = useAddPlaylistToEvent(event.id)
  const removePlaylist = useRemovePlaylistFromEvent(event.id)

  const attachedSongIds = new Set(eventSongs.map((entry) => entry.song_id))
  const attachedPlaylistIds = new Set(eventPlaylists.map((entry) => entry.playlist_id))

  const normalizedSongQuery = songQuery.trim().toLowerCase()
  const songResults = normalizedSongQuery
    ? songs.filter(
        (song) =>
          !attachedSongIds.has(song.id) &&
          (song.title.toLowerCase().includes(normalizedSongQuery) ||
            (song.artist?.toLowerCase().includes(normalizedSongQuery) ?? false)),
      )
    : []

  const normalizedPlaylistQuery = playlistQuery.trim().toLowerCase()
  const playlistResults = normalizedPlaylistQuery
    ? playlists.filter(
        (playlist) =>
          !attachedPlaylistIds.has(playlist.id) &&
          playlist.name.toLowerCase().includes(normalizedPlaylistQuery),
      )
    : []

  const handleCreateSong = (data: SongFormValues) => {
    createSong.mutate(data, {
      onSuccess: (song) => {
        setCreatingSong(false)
        addSong.mutate(song.id)
      },
    })
  }

  const handleCreatePlaylist = () => {
    const name = newPlaylistName.trim() || defaultPlaylistName(playlists)
    createPlaylist.mutate(name, {
      onSuccess: (playlist) => {
        setNewPlaylistName('')
        addPlaylist.mutate(playlist.id)
      },
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Songs and playlists for ${event.name}`}
        className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-warm-green-950">
            Songs & Playlists — {event.name}
          </h2>
          <button
            onClick={onClose}
            className="text-warm-green-800/50 hover:text-warm-green-800"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="flex gap-2" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'songs'}
            onClick={() => {
              setTab('songs')
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === 'songs' ? 'bg-warm-green-600 text-white' : 'bg-warm-green-600/10 text-warm-green-800 hover:bg-warm-green-600/20'}`}
          >
            Songs
          </button>
          <button
            role="tab"
            aria-selected={tab === 'playlists'}
            onClick={() => {
              setTab('playlists')
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === 'playlists' ? 'bg-warm-green-600 text-white' : 'bg-warm-green-600/10 text-warm-green-800 hover:bg-warm-green-600/20'}`}
          >
            Playlists
          </button>
        </div>

        {tab === 'songs' && (
          <div className="space-y-3" data-testid="event-songs-tab">
            <div className="flex items-center justify-between">
              <p className="text-sm text-warm-green-800/70">
                {eventSongs.length} attached to this event
              </p>
              <button
                onClick={() => {
                  setCreatingSong(true)
                }}
                className="rounded-lg bg-warm-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-warm-green-800"
              >
                + New Song
              </button>
            </div>

            {eventSongs.length === 0 && (
              <p className="text-sm text-warm-green-800/70">No songs attached to this event yet.</p>
            )}

            <div className="space-y-2">
              {eventSongs.map((entry) =>
                entry.songs ? (
                  <SongCard
                    key={entry.song_id}
                    song={entry.songs}
                    onRemove={() => {
                      removeSong.mutate(entry.song_id)
                    }}
                    removeLabel="Remove"
                  />
                ) : null,
              )}
            </div>

            <div className="space-y-2 border-t border-warm-green-950/10 pt-3">
              <input
                value={songQuery}
                onChange={(e) => {
                  setSongQuery(e.target.value)
                }}
                placeholder="Search songs to add…"
                aria-label="Search songs to add"
                className="w-full rounded-lg border border-warm-green-950/15 px-3 py-1.5 text-sm placeholder:text-warm-green-800/50"
              />
              {normalizedSongQuery && (
                <div className="space-y-2">
                  {songResults.length === 0 && (
                    <p className="text-sm text-warm-green-800/70">No matching songs.</p>
                  )}
                  {songResults.map((song) => (
                    <div
                      key={song.id}
                      className="flex items-center justify-between rounded-lg border border-warm-green-950/10 bg-warm-green-cream px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-warm-green-950">{song.title}</p>
                        {song.artist && (
                          <p className="text-xs text-warm-green-800/70">{song.artist}</p>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          addSong.mutate(song.id)
                        }}
                        disabled={addSong.isPending}
                        className="rounded-lg bg-warm-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-warm-green-800 disabled:opacity-50"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'playlists' && (
          <div className="space-y-3" data-testid="event-playlists-tab">
            <p className="text-sm text-warm-green-800/70">
              {eventPlaylists.length} attached to this event
            </p>

            {eventPlaylists.length === 0 && (
              <p className="text-sm text-warm-green-800/70">
                No playlists attached to this event yet.
              </p>
            )}

            <div className="space-y-2">
              {eventPlaylists.map((entry) => {
                const playlist = playlists.find((p) => p.id === entry.playlist_id)
                const playlistSongs = playlist?.playlist_songs ?? []
                const expanded = expandedPlaylistId === entry.playlist_id
                const name = entry.playlists?.name ?? playlist?.name ?? 'Unknown playlist'
                return (
                  <div
                    key={entry.playlist_id}
                    className="rounded-lg border border-warm-green-950/10 bg-warm-green-cream px-3 py-2"
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedPlaylistId(expanded ? null : entry.playlist_id)
                        }}
                        aria-expanded={expanded}
                        aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`}
                        className="text-left"
                      >
                        <p className="text-sm font-medium text-warm-green-950">
                          {expanded ? '▾ ' : '▸ '}
                          {name}
                        </p>
                        <p className="text-xs text-warm-green-800/70">
                          {playlistSongs.length} {playlistSongs.length === 1 ? 'song' : 'songs'}
                        </p>
                      </button>
                      <button
                        onClick={() => {
                          removePlaylist.mutate(entry.playlist_id)
                        }}
                        disabled={removePlaylist.isPending}
                        className="rounded-lg bg-burgundy-900/10 px-2.5 py-1 text-xs font-medium text-burgundy-900 hover:bg-burgundy-900/15 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>

                    {expanded && (
                      <div className="mt-2 space-y-1 border-t border-warm-green-950/15 pt-2">
                        {playlistSongs.length === 0 && (
                          <p className="px-2 text-xs text-warm-green-800/70">
                            No songs in this playlist.
                          </p>
                        )}
                        {playlistSongs.map((entrySong) => {
                          const song = songs.find((s) => s.id === entrySong.song_id)
                          const primaryLink = song?.song_links[0]
                          const title = entrySong.songs?.title ?? song?.title ?? 'Unknown song'
                          const artist = entrySong.songs?.artist ?? song?.artist
                          const label = (
                            <span className="text-sm text-warm-green-800">
                              {title}
                              {artist ? (
                                <span className="text-warm-green-800/50"> · {artist}</span>
                              ) : null}
                            </span>
                          )
                          return primaryLink ? (
                            <a
                              key={entrySong.song_id}
                              href={primaryLink.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block rounded px-2 py-1 hover:bg-white"
                            >
                              {label}
                            </a>
                          ) : (
                            <div key={entrySong.song_id} className="px-2 py-1">
                              {label}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="space-y-2 border-t border-warm-green-950/10 pt-3">
              <input
                value={playlistQuery}
                onChange={(e) => {
                  setPlaylistQuery(e.target.value)
                }}
                placeholder="Search playlists to add…"
                aria-label="Search playlists to add"
                className="w-full rounded-lg border border-warm-green-950/15 px-3 py-1.5 text-sm placeholder:text-warm-green-800/50"
              />
              {normalizedPlaylistQuery && (
                <div className="space-y-2">
                  {playlistResults.length === 0 && (
                    <p className="text-sm text-warm-green-800/70">No matching playlists.</p>
                  )}
                  {playlistResults.map((playlist) => (
                    <div
                      key={playlist.id}
                      className="flex items-center justify-between rounded-lg border border-warm-green-950/10 bg-warm-green-cream px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-warm-green-950">{playlist.name}</p>
                        <p className="text-xs text-warm-green-800/70">
                          {playlist.playlist_songs.length}{' '}
                          {playlist.playlist_songs.length === 1 ? 'song' : 'songs'}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          addPlaylist.mutate(playlist.id)
                        }}
                        disabled={addPlaylist.isPending}
                        className="rounded-lg bg-warm-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-warm-green-800 disabled:opacity-50"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2 border-t border-warm-green-950/10 pt-3">
              <input
                value={newPlaylistName}
                onChange={(e) => {
                  setNewPlaylistName(e.target.value)
                }}
                placeholder={defaultPlaylistName(playlists)}
                aria-label="New playlist name"
                className="flex-1 rounded-lg border border-warm-green-950/15 px-3 py-1.5 text-sm placeholder:text-warm-green-800/50"
              />
              <button
                onClick={handleCreatePlaylist}
                disabled={createPlaylist.isPending}
                className="rounded-lg bg-warm-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-warm-green-800 disabled:opacity-50"
              >
                + New Playlist
              </button>
            </div>
          </div>
        )}
      </div>

      {creatingSong && (
        <SongForm
          onSubmit={handleCreateSong}
          isPending={createSong.isPending}
          onClose={() => {
            setCreatingSong(false)
          }}
        />
      )}
    </div>
  )
}
