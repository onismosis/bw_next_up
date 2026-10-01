import { useEffect, useState } from 'react'
import { useSession } from '@/features/auth/hooks'
import { useVolunteers } from '@/features/members/hooks'
import { useActiveGrants, useGrantEditor, useRevokeEditor } from '../hooks'

interface Props {
  onClose: () => void
}

function getDefaultExpiry() {
  const now = new Date()
  const daysUntilSunday = (7 - now.getDay()) % 7 || 7
  const sunday = new Date(now)
  sunday.setDate(now.getDate() + daysUntilSunday)
  sunday.setHours(23, 59, 0, 0)
  // datetime-local expects local wall-clock fields, not an ISO UTC timestamp.
  const date = [sunday.getFullYear(), sunday.getMonth() + 1, sunday.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')
  return `${date}T23:59`
}

export function GrantEditorDialog({ onClose }: Props) {
  const session = useSession()
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<number | null>(null)
  const [expiresAt, setExpiresAt] = useState(getDefaultExpiry())

  const { data: volunteers = [] } = useVolunteers()
  const { data: grants = [] } = useActiveGrants()
  const grantMutation = useGrantEditor()
  const revokeMutation = useRevokeEditor()

  const members = volunteers.filter((v) => v.role === 'member')

  const volunteerById = new Map(volunteers.map((v) => [v.id, v]))
  const grantedBy = session.status === 'authenticated' ? session.volunteerId : 0

  const handleGrant = () => {
    if (!selectedVolunteerId || grantedBy <= 0) return
    grantMutation.mutate(
      {
        volunteerId: selectedVolunteerId,
        expiresAt: new Date(expiresAt).toISOString(),
        grantedBy,
      },
      {
        onSuccess: () => {
          setSelectedVolunteerId(null)
        },
      },
    )
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Grant Song Editor</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Member</label>
            <select
              value={selectedVolunteerId ?? ''}
              onChange={(e) => {
                setSelectedVolunteerId(Number(e.target.value))
              }}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select member…</option>
              {members.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Expires</label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => {
                setExpiresAt(e.target.value)
              }}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <button
            onClick={handleGrant}
            disabled={!selectedVolunteerId || grantMutation.isPending}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Grant
          </button>
        </div>

        {grants.length > 0 && (
          <div className="border-t border-slate-100 pt-4 space-y-2">
            <p className="text-sm font-medium text-slate-700">Active Grants</p>
            {grants.map((g) => {
              const volunteer = volunteerById.get(g.volunteer_id)
              return (
                <div key={g.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">
                    {volunteer?.name ?? `#${String(g.volunteer_id)}`} — expires{' '}
                    {new Date(g.expires_at).toLocaleDateString()}
                  </span>
                  <button
                    onClick={() => {
                      revokeMutation.mutate({ grantId: g.id, volunteerId: g.volunteer_id })
                    }}
                    disabled={revokeMutation.isPending}
                    className="text-xs text-red-500 hover:text-red-700 disabled:opacity-40"
                  >
                    Revoke
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
