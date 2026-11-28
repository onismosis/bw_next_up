import { useState } from 'react'
import { useSongs } from '../hooks'
import { SongList } from '../components/SongList'
import { GrantEditorDialog } from '../components/GrantEditorDialog'

export default function AdminSongsPage() {
  const { data: songs = [], isLoading } = useSongs()
  const [showGrant, setShowGrant] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-warm-green-950">Songs</h1>
        <button
          onClick={() => {
            setShowGrant(true)
          }}
          className="rounded-lg border border-warm-green-950/15 px-3 py-1.5 text-sm text-warm-green-800 hover:bg-warm-green-cream"
        >
          Grant Editor
        </button>
      </div>

      {isLoading && <p className="text-warm-green-800/70">Loading…</p>}
      <SongList songs={songs} canEdit={true} canEditPlaylists={true} />

      {showGrant && (
        <GrantEditorDialog
          onClose={() => {
            setShowGrant(false)
          }}
        />
      )}
    </div>
  )
}
