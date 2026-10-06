import { useState } from 'react'
import type { Volunteer } from '../api'
import { MemberEditDialog } from './MemberEditDialog'
import { RoleToggle } from './RoleToggle'

interface Props {
  volunteer: Volunteer
}

export function MemberCard({ volunteer }: Props) {
  const [editing, setEditing] = useState(false)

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
          {volunteer.vocal_parts.length > 0 ? volunteer.vocal_parts.join(', ') : '—'} ·{' '}
          {volunteer.instruments.length > 0 ? volunteer.instruments.join(', ') : 'No instruments'}
        </p>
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
