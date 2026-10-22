import type { AssignmentStatus } from '../api'
import { AssignmentResponseControls } from './AssignmentResponseControls'

export interface HoverAssignment {
  id: number
  role: string
  part: string | null
  instrument: string | null
  status: AssignmentStatus
}

/**
 * Calendar hover card content: the event name plus accept/decline (and change)
 * for each of the member's own assignments in that event.
 */
export function AssignmentHoverCard({
  eventName,
  eventId,
  assignments,
}: {
  eventName: string
  eventId: number
  assignments: HoverAssignment[]
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-warm-green-950">{eventName}</p>
      {assignments.map((a) => (
        <div key={a.id} className="space-y-1">
          <p className="text-xs text-warm-green-800">
            {a.role}
            {a.part ? ` · ${a.part}` : ''}
            {a.instrument ? ` · ${a.instrument}` : ''}
          </p>
          <AssignmentResponseControls
            assignmentId={a.id}
            eventId={eventId}
            status={a.status}
            compact
          />
        </div>
      ))}
    </div>
  )
}
