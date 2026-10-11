import { useState } from 'react'
import { volunteerVocalParts, type Volunteer } from '../api'
import { useDeleteVolunteer } from '../hooks'
import { MemberEditDialog } from './MemberEditDialog'
import { RoleToggle } from './RoleToggle'

interface Props {
  volunteer: Volunteer
}

export function MemberCard({ volunteer }: Props) {
  const [editing, setEditing] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const deleteVolunteer = useDeleteVolunteer()
  const vocalParts = volunteerVocalParts(volunteer)

  const handleDelete = () => {
    setDeleteError(null)
    if (
      !window.confirm(
        `Delete ${volunteer.name}? Their assignments and blockouts will also be removed.`,
      )
    ) {
      return
    }
    deleteVolunteer.mutate(volunteer.id, {
      onError: (error) => {
        setDeleteError(error instanceof Error ? error.message : 'Failed to delete member')
      },
    })
  }

  return (
    <div className="rounded-lg border border-warm-green-950/15 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-start gap-3 sm:items-center">
          {volunteer.avatar_url ? (
            <img
              src={volunteer.avatar_url}
              alt={volunteer.name}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warm-green-600/20 text-sm font-medium text-warm-green-800">
              {volunteer.name[0]?.toUpperCase() ?? '?'}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-medium text-warm-green-950">{volunteer.name}</p>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  volunteer.role === 'admin'
                    ? 'bg-cool-teal/20 text-cool-pine-800'
                    : 'bg-warm-green-600/10 text-warm-green-800'
                }`}
              >
                {volunteer.role}
              </span>
            </div>
            <p className="text-sm text-warm-green-800/70">
              {vocalParts.length > 0 ? vocalParts.join(', ') : '—'} ·{' '}
              {volunteer.instruments.length > 0
                ? volunteer.instruments.join(', ')
                : 'No instruments'}
            </p>
            {deleteError && <p className="text-xs text-burgundy-900">{deleteError}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:shrink-0">
          <button
            onClick={() => {
              setEditing(true)
            }}
            className="text-sm text-warm-green-600 hover:text-warm-green-800"
          >
            Edit
          </button>

          <button
            onClick={handleDelete}
            disabled={deleteVolunteer.isPending}
            className="text-sm text-burgundy-900/70 hover:text-burgundy-900 disabled:opacity-40"
          >
            Delete
          </button>

          <RoleToggle volunteer={volunteer} />
        </div>
      </div>

      {editing && (
        <MemberEditDialog
          volunteer={volunteer}
          onClose={() => {
            setEditing(false)
          }}
        />
      )}
    </div>
  )
}
