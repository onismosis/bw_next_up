import { useState } from 'react'
import type { Blockout } from '../api'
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
  const deleteBlockout = useDeleteBlockout(volunteerId)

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

      {blockouts.length === 0 && (
        <p className="text-sm text-warm-green-800/70">No blockouts set.</p>
      )}

      <div className="space-y-2">
        {blockouts.map((b) => (
          <div
            key={b.id}
            className="flex items-start justify-between rounded-lg border border-warm-green-950/15 bg-white p-4"
          >
            <div>
              <p className="font-medium text-warm-green-950">
                {b.start_date}
                {b.end_date !== b.start_date ? ` → ${b.end_date}` : ''}
              </p>
              <p className="text-sm text-warm-green-800/70">{b.reason}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setEditing(b)
                }}
                className="text-sm text-warm-green-600 hover:text-warm-green-800"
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
                className="text-sm text-burgundy-900 hover:text-burgundy-900 disabled:opacity-40"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {adding && (
        <BlockoutForm
          volunteerId={volunteerId}
          onClose={() => {
            setAdding(false)
          }}
        />
      )}
      {editing && (
        <BlockoutForm
          volunteerId={volunteerId}
          existing={editing}
          onClose={() => {
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
