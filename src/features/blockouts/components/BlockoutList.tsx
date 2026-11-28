import { useState } from 'react'
import type { Blockout } from '../api'
import { BlockoutCalendar } from './BlockoutCalendar'
import { useDeleteBlockout } from '../hooks'
import { BlockoutForm } from './BlockoutForm.tsx'

interface Props {
  blockouts: Blockout[]
  volunteerId: number
  showHeading?: boolean
}

export function BlockoutList({ blockouts, volunteerId, showHeading = true }: Props) {
  const [editing, setEditing] = useState<Blockout | null>(null)
  const [adding, setAdding] = useState(false)
  const [savedBlockout, setSavedBlockout] = useState<Blockout | null>(null)
  const deleteBlockout = useDeleteBlockout()

  const onSaved = (blockout: Blockout) => {
    setSavedBlockout(blockout)
    setAdding(false)
    setEditing(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        {showHeading ? (
          <h2 className="text-lg font-semibold text-warm-green-950">My Blockouts</h2>
        ) : (
          <span />
        )}
        <button
          onClick={() => {
            setAdding(true)
          }}
          className="rounded-lg bg-warm-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-warm-green-800"
        >
          + Add Blockout
        </button>
      </div>

      <BlockoutCalendar
        blockouts={blockouts}
        focusBlockout={savedBlockout}
        actions={(b) => (
          <div className="flex gap-2">
            <button
              onClick={() => {
                setEditing(b)
              }}
              className="min-h-11 px-2 text-sm text-warm-green-600 hover:text-warm-green-800"
            >
              Edit
            </button>
            <button
              onClick={() => {
                if (!window.confirm('Delete this blockout? This cannot be undone.')) {
                  return
                }
                deleteBlockout.mutate(b.id)
              }}
              disabled={deleteBlockout.isPending}
              className="min-h-11 px-2 text-sm text-burgundy-900 hover:text-burgundy-900 disabled:opacity-40"
            >
              Delete
            </button>
          </div>
        )}
      />

      {adding && (
        <BlockoutForm
          volunteerId={volunteerId}
          onSaved={onSaved}
          onClose={() => {
            setAdding(false)
          }}
        />
      )}
      {editing && (
        <BlockoutForm
          volunteerId={volunteerId}
          onSaved={onSaved}
          existing={editing}
          onClose={() => {
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
