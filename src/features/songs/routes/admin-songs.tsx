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
        <h1 className="text-xl font-bold text-slate-900">Songs</h1>
        <button
          onClick={() => {
            setShowGrant(true)
          }}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
        >
          Grant Editor
        </button>
      </div>

      {isLoading && <p className="text-slate-500">Loading…</p>}
      <SongList songs={songs} canEdit={true} />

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
