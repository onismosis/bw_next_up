import { Modal } from '@/shared/ui/Modal'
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
  collapseTeam = false,
  onClose,
  isLoading,
  isError,
}: {
  event: CalendarEvent
  entries: ScheduleEntry[]
  selfVolunteerId?: number
  /** When true, the member's own entry shows accept/decline controls. */
  canRespond?: boolean
  collapseTeam?: boolean
  onClose: () => void
  isLoading?: boolean
  isError?: boolean
}) {
  const teammates = groupByVolunteer(entries)
  if (canRespond) {
    teammates.sort((a, b) => Number(b.id === selfVolunteerId) - Number(a.id === selfVolunteerId))
  }

  const self = collapseTeam
    ? teammates.find((teammate) => teammate.id === selfVolunteerId)
    : undefined
  const team = self ? teammates.filter((teammate) => teammate !== self) : teammates

  const renderTeammate = (teammate: Teammate) => {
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
        <p className="wrap-anywhere text-sm font-medium text-warm-green-950">
          {teammate.name}
          {isSelf ? ' (you)' : ''}
        </p>
        <div className="mt-1 space-y-1">
          {teammate.entries.map((entry) => (
            <div key={entry.id} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                    inlineFeedback
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <Modal title={event.name} onClose={onClose}>
      <p className="px-4 pt-3 text-sm text-warm-green-800/70">
        {event.date}
        {event.time ? ` · ${event.time}` : ''}
      </p>
      <div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain p-4">
        {isLoading && <p role="status">Loading schedule…</p>}
        {isError && <p role="alert">Could not load the schedule.</p>}
        {!isLoading && !isError && teammates.length === 0 && (
          <p className="text-sm text-warm-green-800/70">No volunteers scheduled yet.</p>
        )}
        {self && renderTeammate(self)}
        {collapseTeam && team.length > 0 ? (
          <details className="rounded-lg border border-warm-green-950/15 px-3">
            <summary className="cursor-pointer rounded-md text-sm font-medium leading-11 text-warm-green-800">
              Team roster
            </summary>
            <div className="space-y-2 pb-3">{team.map(renderTeammate)}</div>
          </details>
        ) : (
          team.map(renderTeammate)
        )}
      </div>
    </Modal>
  )
}
