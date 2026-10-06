import { useState } from 'react'
import { AssignmentStatusBadge } from '@/features/roster/components/AssignmentStatusBadge'
import { useRespondToAssignment } from '@/features/roster/hooks'
import type { NotificationLogEntry } from '../api'
import { useAssignmentDetail } from '../hooks'

function describePart(
  part: string | null,
  instrument: string | null,
  vocalParts: string[],
  instruments: string[],
): string {
  if (part) return part
  if (instrument) return instrument
  if (vocalParts.length > 0) return vocalParts.join(', ')
  if (instruments.length > 0) return instruments.join(', ')
  return 'Part to be confirmed'
}

interface Props {
  notification: NotificationLogEntry
  onMarkRead: () => void
  onDelete: () => void
}

export function AssignmentNotification({ notification, onMarkRead, onDelete }: Props) {
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const assignmentId = notification.assignment_id ?? 0
  const { data: detail, isLoading } = useAssignmentDetail(assignmentId)
  const respond = useRespondToAssignment(detail?.assignment.events?.id ?? 0)

  if (isLoading || !detail) {
    return (
      <div className="border-b border-warm-green-950/5 px-4 py-3">
        <p className="text-sm font-medium text-warm-green-950">{notification.title}</p>
        <p className="mt-0.5 text-xs text-warm-green-800/70">{notification.message}</p>
        <p className="mt-1 text-xs text-warm-green-800/50">Loading event details…</p>
      </div>
    )
  }

  const { assignment, squad } = detail
  const myPart = describePart(
    assignment.part,
    assignment.instrument,
    assignment.volunteers?.vocal_parts ?? [],
    assignment.volunteers?.instruments ?? [],
  )

  const respondWith = (status: 'accepted' | 'declined', withReason?: string) => {
    respond.mutate(
      { id: assignment.id, status, reason: withReason },
      {
        onSuccess: () => {
          setDeclining(false)
          setReason('')
        },
      },
    )
  }

  return (
    <div
      className={`border-b border-warm-green-950/5 px-4 py-3 ${notification.read ? 'opacity-60' : ''}`}
      data-assignment-notification={assignment.id}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-warm-green-950">{notification.title}</p>
          <p className="mt-0.5 text-xs text-warm-green-800/70">{notification.message}</p>

          <div className="mt-2 rounded-lg bg-warm-green-cream p-2 text-xs text-warm-green-800">
            <p>
              <span className="font-medium text-warm-green-800">What:</span>{' '}
              <span data-testid="event-name">{assignment.events?.name}</span>
            </p>
            <p>
              <span className="font-medium text-warm-green-800">When:</span>{' '}
              <span data-testid="event-date">{assignment.events?.date}</span>
            </p>
            <p>
              <span className="font-medium text-warm-green-800">Your part:</span>{' '}
              <span>
                {assignment.role} · {myPart}
              </span>
            </p>
            <p className="mt-1">
              <span className="font-medium text-warm-green-800">Squad:</span>
            </p>
            <ul className="mt-0.5 space-y-0.5">
              {squad.map((member) => (
                <li key={member.id}>
                  {member.volunteers?.name ?? 'Unknown'} — {member.role} ·{' '}
                  {describePart(
                    member.part,
                    member.instrument,
                    member.volunteers?.vocal_parts ?? [],
                    member.volunteers?.instruments ?? [],
                  )}
                </li>
              ))}
            </ul>
          </div>

          {assignment.status === 'declined' && assignment.response_reason && (
            <p className="mt-1 text-xs italic text-burgundy-900">“{assignment.response_reason}”</p>
          )}
        </div>
        <div className="flex flex-shrink-0 flex-col items-end gap-1">
          <AssignmentStatusBadge status={assignment.status} />
          {!notification.read && (
            <button
              onClick={onMarkRead}
              className="text-xs text-warm-green-600 hover:text-warm-green-800"
            >
              Mark read
            </button>
          )}
          <button
            onClick={onDelete}
            aria-label={`Delete notification: ${notification.title}`}
            className="text-xs text-burgundy-900/70 hover:text-burgundy-900"
          >
            Delete
          </button>
        </div>
      </div>

      {assignment.status === 'pending' && (
        <div className="mt-2 space-y-2">
          <div className="flex gap-2">
            <button
              onClick={() => {
                respondWith('accepted')
              }}
              disabled={respond.isPending}
              className="rounded-lg bg-cool-pine-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-cool-pine-950 disabled:opacity-50"
            >
              Accept
            </button>
            <button
              onClick={() => {
                setDeclining(true)
              }}
              disabled={respond.isPending}
              className="rounded-lg border border-burgundy-900/30 px-2.5 py-1 text-xs font-medium text-burgundy-900 hover:bg-burgundy-900/10 disabled:opacity-50"
            >
              Decline
            </button>
          </div>
          {declining && (
            <div className="space-y-1.5">
              <textarea
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                }}
                rows={2}
                placeholder="Reason for declining (optional)"
                aria-label="Reason for declining"
                className="w-full rounded-lg border border-warm-green-950/15 px-2 py-1.5 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setDeclining(false)
                    setReason('')
                  }}
                  className="rounded-lg border border-warm-green-950/15 px-2 py-1 text-xs text-warm-green-800 hover:bg-warm-green-cream"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    respondWith('declined', reason.trim() || undefined)
                  }}
                  disabled={respond.isPending}
                  className="rounded-lg bg-burgundy-900 px-2 py-1 text-xs font-medium text-white hover:bg-burgundy-maroon disabled:opacity-50"
                >
                  Send decline
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
