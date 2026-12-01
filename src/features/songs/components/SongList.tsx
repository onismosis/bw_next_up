import { useState } from 'react'
import type { SongWithLinks } from '../api'
import { SongCard } from './SongCard'
import { SongForm } from './SongForm'
import { PlaylistSection } from './PlaylistSection'
import { useCreateSong, useDeleteSong, useUpdateSong } from '../hooks'
import type { SongFormValues } from '../schemas'

interface Props {
  songs: SongWithLinks[]
  canEdit: boolean
  canEditPlaylists: boolean
  grantedUntil?: string | null
}

export function SongList({ songs, canEdit, canEditPlaylists }: Props) {
  const [section, setSection] = useState<'Library' | 'Playlists'>('Library')
  const [search, setSearch] = useState('')
  const searchTerm = search.trim().toLocaleLowerCase()
  const filtered = songs.filter((song) =>
    [song.title, song.artist].some((value) => value?.toLocaleLowerCase().includes(searchTerm)),
  )
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<SongWithLinks | null>(null)

  const createSong = useCreateSong()
  const updateSong = useUpdateSong()
  const deleteSong = useDeleteSong()

  const handleCreate = (data: SongFormValues) => {
    createSong.mutate(data, {
      onSuccess: () => {
        setAdding(false)
      },
    })
  }

  const handleUpdate = (song: SongWithLinks, { title, artist, lyrics, links }: SongFormValues) => {
    updateSong.mutate(
      {
        id: song.id,
        patch: { title, artist: artist ?? null, lyrics: lyrics ?? null },
        links,
      },
      {
        onSuccess: () => {
          setEditing(null)
        },
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Song collection">
        {(['Library', 'Playlists'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={section === option}
            onClick={() => {
              setSection(option)
            }}
            className="min-h-11 rounded-lg border border-warm-green-950/15 bg-white px-4 text-sm font-medium aria-pressed:bg-warm-green-600 aria-pressed:text-white"
          >
            {option}
          </button>
        ))}
      </div>
      {section === 'Library' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              aria-label="Search songs"
              placeholder="Search by song or artist…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
              }}
              className="min-h-11 min-w-0 flex-[1_1_12rem] rounded-lg border border-warm-green-950/15 bg-white px-3 text-base"
            />
            {canEdit && (
              <button
                onClick={() => {
                  setAdding(true)
                }}
                className="min-h-11 rounded-lg bg-warm-green-600 px-3 text-sm font-medium text-white hover:bg-warm-green-800"
              >
                + Add Song
              </button>
            )}
          </div>
          {filtered.length === 0 && (
            <p className="text-sm text-warm-green-800/70">
              {searchTerm ? 'No matching songs.' : 'No songs in the list yet.'}
            </p>
          )}

          {filtered.map((song) => (
            <SongCard
              key={song.id}
              song={song}
              canEdit={canEdit}
              onEdit={() => {
                setEditing(song)
              }}
              onDelete={() => {
                if (!window.confirm(`Delete "${song.title}"? This cannot be undone.`)) {
                  return
                }
                deleteSong.mutate(song.id)
              }}
            />
          ))}
        </div>
      )}

      {adding && (
        <SongForm
          onSubmit={handleCreate}
          isPending={createSong.isPending}
          onClose={() => {
            setAdding(false)
          }}
        />
      )}

      {editing && (
        <SongForm
          existing={editing}
          onSubmit={(data) => {
            handleUpdate(editing, data)
          }}
          isPending={updateSong.isPending}
          onClose={() => {
            setEditing(null)
          }}
        />
      )}

      {section === 'Playlists' && <PlaylistSection songs={songs} canEdit={canEditPlaylists} />}
    </div>
  )
}
