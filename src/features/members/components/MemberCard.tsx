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
    <div className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-4">
      {volunteer.avatar_url ? (
        <img
          src={volunteer.avatar_url}
          alt={volunteer.name}
          className="h-9 w-9 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-sm font-medium text-slate-600">
          {volunteer.name[0]?.toUpperCase() ?? '?'}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-900">{volunteer.name}</p>
        <p className="text-sm text-slate-500">
          {volunteer.vocal_part ?? '—'} ·{' '}
          {volunteer.instruments.length > 0 ? volunteer.instruments.join(', ') : 'No instruments'}
        </p>
      </div>

      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
          volunteer.role === 'admin'
            ? 'bg-purple-100 text-purple-700'
            : 'bg-slate-100 text-slate-600'
        }`}
      >
        {volunteer.role}
      </span>

      <button
        onClick={() => {
          setEditing(true)
        }}
        className="text-sm text-blue-600 hover:text-blue-700"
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
