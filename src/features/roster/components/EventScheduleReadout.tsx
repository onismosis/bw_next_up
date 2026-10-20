import type { AssignmentStatus } from '../api'
import { formatRespondedAt } from '../time'
import { AssignmentResponseControls } from './AssignmentResponseControls'
import { AssignmentStatusBadge } from './AssignmentStatusBadge'
import type { CalendarEvent } from './CalendarGrid'

export interface ScheduleEntry {
  id: number
  volunteerId: number
  volunteerName: string
  role: string
  part: string | null
  instrument: string | null
  status: AssignmentStatus
  responseReason?: string | null
  respondedAt?: string | null
}

interface Teammate {
  id: number
  name: string
  entries: ScheduleEntry[]
}

function groupByVolunteer(entries: ScheduleEntry[]): Teammate[] {
  const byId = new Map<number, Teammate>()
  for (const entry of entries) {
    let teammate = byId.get(entry.volunteerId)
    if (!teammate) {
      teammate = { id: entry.volunteerId, name: entry.volunteerName, entries: [] }
      byId.set(entry.volunteerId, teammate)
    }
    teammate.entries.push(entry)
  }
  return [...byId.values()]
}

export function EventScheduleReadout({
  event,
  entries,
  selfVolunteerId,
  canRespond = false,
  onClose,
}: {
  event: CalendarEvent
  entries: ScheduleEntry[]
  selfVolunteerId?: number
  /** When true, the member's own entry shows accept/decline controls. */
  canRespond?: boolean
  onClose: () => void
}) {
  const teammates = groupByVolunteer(entries)

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-3"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-semibold text-warm-green-950">{event.name}</h2>
            <p className="text-sm text-warm-green-800/70">
              {event.date}
              {event.time ? ` · ${event.time}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="text-warm-green-800/50 hover:text-warm-green-800">
            ✕
          </button>
        </div>

        <div className="max-h-[60vh] space-y-2 overflow-y-auto">
          {teammates.length === 0 && (
            <p className="text-sm text-warm-green-800/70">No volunteers scheduled yet.</p>
          )}
          {teammates.map((teammate) => {
            const isSelf = teammate.id === selfVolunteerId
            return (
              <div
                key={teammate.id}
                className={`rounded-lg border px-3 py-2 ${
                  isSelf
                    ? 'border-warm-green-600/40 bg-warm-green-600/10'
                    : 'border-warm-green-950/10 bg-warm-green-cream'
                }`}
              >
                <p className="text-sm font-medium text-warm-green-950">
                  {teammate.name}
                  {isSelf ? ' (you)' : ''}
                </p>
                <div className="mt-1 space-y-1">
                  {teammate.entries.map((entry) => (
                    <div key={entry.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm text-warm-green-800">
                          {entry.role}
                          {entry.part ? ` · ${entry.part}` : ''}
                          {entry.instrument ? ` · ${entry.instrument}` : ''}
                        </p>
                        <AssignmentStatusBadge status={entry.status} />
                      </div>
                      {entry.status === 'declined' && entry.responseReason && (
                        <p className="text-xs italic text-burgundy-900">“{entry.responseReason}”</p>
                      )}
                      {entry.respondedAt && (
                        <p className="text-xs text-warm-green-800/70">
                          Responded {formatRespondedAt(entry.respondedAt)}
                        </p>
                      )}
                      {isSelf && canRespond && (
                        <div className="pt-1">
                          <AssignmentResponseControls
                            assignmentId={entry.id}
                            eventId={event.id}
                            status={entry.status}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
