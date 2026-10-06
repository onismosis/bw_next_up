import { useState } from 'react'
import type { Volunteer } from '../api'
import { useDemoteToMember, usePromoteToAdmin } from '../hooks'

interface Props {
  volunteer: Volunteer
}

export function RoleToggle({ volunteer }: Props) {
  const [error, setError] = useState<string | null>(null)
  const promote = usePromoteToAdmin()
  const demote = useDemoteToMember()

  const isPending = promote.isPending || demote.isPending

  const handleToggle = () => {
    setError(null)
    if (volunteer.role === 'admin') {
      demote.mutate(volunteer.id, {
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Cannot demote the last admin')
        },
      })
    } else {
      promote.mutate(volunteer.id, {
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Failed to promote')
        },
      })
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={handleToggle}
        disabled={isPending}
        className="text-xs text-warm-green-800/50 hover:text-warm-green-800 disabled:opacity-40"
      >
        {volunteer.role === 'admin' ? 'Make member' : 'Make admin'}
      </button>
      {error && <p className="text-xs text-burgundy-900">{error}</p>}
    </div>
  )
}
