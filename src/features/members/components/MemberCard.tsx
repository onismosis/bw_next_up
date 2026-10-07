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
    <div className="flex items-center gap-4 rounded-lg border border-warm-green-950/15 bg-white p-4">
      {volunteer.avatar_url ? (
        <img
          src={volunteer.avatar_url}
          alt={volunteer.name}
          className="h-9 w-9 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-warm-green-600/20 text-sm font-medium text-warm-green-800">
          {volunteer.name[0]?.toUpperCase() ?? '?'}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="font-medium text-warm-green-950">{volunteer.name}</p>
        <p className="text-sm text-warm-green-800/70">
          {vocalParts.length > 0 ? vocalParts.join(', ') : '—'} ·{' '}
          {volunteer.instruments.length > 0 ? volunteer.instruments.join(', ') : 'No instruments'}
        </p>
        {deleteError && <p className="text-xs text-burgundy-900">{deleteError}</p>}
      </div>

      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
          volunteer.role === 'admin'
            ? 'bg-cool-teal/20 text-cool-pine-800'
            : 'bg-warm-green-600/10 text-warm-green-800'
        }`}
      >
        {volunteer.role}
      </span>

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
