import { useState } from 'react'
import { SongForm } from '@/features/songs/components/SongForm'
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
        className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Songs & Playlists — {event.name}</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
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
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === 'songs' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            Songs
          </button>
          <button
            role="tab"
            aria-selected={tab === 'playlists'}
            onClick={() => {
              setTab('playlists')
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === 'playlists' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            Playlists
          </button>
        </div>

        {tab === 'songs' && (
          <div className="space-y-2" data-testid="event-songs-tab">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{eventSongs.length} attached to this event</p>
              <button
                onClick={() => {
                  setCreatingSong(true)
                }}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                + New Song
              </button>
            </div>

            {songs.map((song) => {
              const attached = attachedSongIds.has(song.id)
              return (
                <div
                  key={song.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{song.title}</p>
                    {song.artist && <p className="text-xs text-slate-500">{song.artist}</p>}
                  </div>
                  <button
                    onClick={() => {
                      if (attached) {
                        removeSong.mutate(song.id)
                      } else {
                        addSong.mutate(song.id)
                      }
                    }}
                    disabled={addSong.isPending || removeSong.isPending}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                      attached
                        ? 'bg-green-100 text-green-700 hover:bg-red-100 hover:text-red-700'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {attached ? '✓ Added — remove?' : 'Add'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {tab === 'playlists' && (
          <div className="space-y-2" data-testid="event-playlists-tab">
            <p className="text-sm text-slate-500">{eventPlaylists.length} attached to this event</p>

            {playlists.map((playlist) => {
              const attached = attachedPlaylistIds.has(playlist.id)
              return (
                <div
                  key={playlist.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{playlist.name}</p>
                    <p className="text-xs text-slate-500">
                      {playlist.playlist_songs.length}{' '}
                      {playlist.playlist_songs.length === 1 ? 'song' : 'songs'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (attached) {
                        removePlaylist.mutate(playlist.id)
                      } else {
                        addPlaylist.mutate(playlist.id)
                      }
                    }}
                    disabled={addPlaylist.isPending || removePlaylist.isPending}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                      attached
                        ? 'bg-green-100 text-green-700 hover:bg-red-100 hover:text-red-700'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {attached ? '✓ Added — remove?' : 'Add'}
                  </button>
                </div>
              )
            })}

            <div className="flex gap-2 border-t border-slate-100 pt-3">
              <input
                value={newPlaylistName}
                onChange={(e) => {
                  setNewPlaylistName(e.target.value)
                }}
                placeholder={defaultPlaylistName(playlists)}
                aria-label="New playlist name"
                className="flex-1 rounded-md border border-slate-200 px-3 py-1.5 text-sm placeholder:text-slate-400"
              />
              <button
                onClick={handleCreatePlaylist}
                disabled={createPlaylist.isPending}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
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
