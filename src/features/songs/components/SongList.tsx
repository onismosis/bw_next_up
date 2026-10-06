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
  grantedUntil?: string | null
}

export function SongList({ songs, canEdit }: Props) {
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
      {canEdit && (
        <button
          onClick={() => {
            setAdding(true)
          }}
          className="rounded-lg bg-warm-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-warm-green-800"
        >
          + Add Song
        </button>
      )}

      {songs.length === 0 && (
        <p className="text-sm text-warm-green-800/70">No songs in the list yet.</p>
      )}

      {songs.map((song) => (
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

      <PlaylistSection songs={songs} />
    </div>
  )
}
