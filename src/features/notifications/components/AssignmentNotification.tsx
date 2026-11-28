import { localDateKey } from '@/shared/date'
import { AssignmentStatusBadge } from '@/features/roster/components/AssignmentStatusBadge'
import { AssignmentResponseControls } from '@/features/roster/components/AssignmentResponseControls'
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
  onResponded?: (message: string) => void
}

export function AssignmentNotification({ notification, onMarkRead, onDelete, onResponded }: Props) {
  const {
    data: detail,
    isLoading,
    isError,
    refetch,
  } = useAssignmentDetail(notification.assignment_id ?? 0)
  if (isLoading)
    return (
      <p role="status" className="px-4 py-3 text-sm">
        Loading event details…
      </p>
    )
  if (isError || !detail) {
    return (
      <div className="space-y-2 px-4 py-3 text-sm">
        <p role="alert">Could not load assignment details.</p>
        <button
          type="button"
          className="min-h-11 underline"
          onClick={() => {
            void refetch()
          }}
        >
          Retry
        </button>
        <button type="button" className="ml-4 min-h-11 text-burgundy-900" onClick={onDelete}>
          Delete
        </button>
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

  return (
    <div
      className={`border-b border-warm-green-950/5 px-4 py-3 ${notification.read ? 'opacity-60' : ''}`}
      data-assignment-notification={assignment.id}
    >
      <div className="space-y-2">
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
        <div className="flex flex-wrap items-center gap-3">
          <AssignmentStatusBadge status={assignment.status} />
          {!notification.read && (
            <button
              onClick={onMarkRead}
              className="min-h-11 text-sm text-warm-green-600 hover:text-warm-green-800"
            >
              Mark read
            </button>
          )}
          <button
            onClick={onDelete}
            aria-label={`Delete notification: ${notification.title}`}
            className="min-h-11 text-sm text-burgundy-900/70 hover:text-burgundy-900"
          >
            Delete
          </button>
        </div>
      </div>

      {assignment.status === 'pending' &&
        assignment.events &&
        assignment.events.date >= localDateKey() && (
          <div className="mt-2">
            <AssignmentResponseControls
              assignmentId={assignment.id}
              eventId={assignment.events.id}
              status={assignment.status}
              inlineFeedback
              {...(onResponded && { onResponded })}
            />
          </div>
        )}
    </div>
  )
}
