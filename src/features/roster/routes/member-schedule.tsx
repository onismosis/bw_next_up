import { useMemo, useState } from 'react'
import { useSession } from '@/features/auth/hooks'
import { localDateKey } from '@/shared/date'
import { useAssignments, useMyAssignments } from '../hooks'
import type { MyAssignment } from '../hooks'
import { formatRespondedAt } from '../time'
import { AssignmentResponseControls } from '../components/AssignmentResponseControls'
import { AssignmentStatusBadge } from '../components/AssignmentStatusBadge'
import { CalendarGrid, type CalendarEvent } from '../components/CalendarGrid'
import { EventScheduleReadout } from '../components/EventScheduleReadout'

function ScheduleCard({ assignment }: { assignment: MyAssignment }) {
  return (
    <div
      className="rounded-lg border border-warm-green-950/15 bg-white p-4"
      data-assignment-id={assignment.id}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium text-warm-green-950">
            {assignment.events?.name ?? 'Unknown event'}
          </p>
          <p className="text-sm text-warm-green-800/70">
            {assignment.events?.date}
            {assignment.events?.time ? ` · ${assignment.events.time}` : ''} · {assignment.role}
            {assignment.part ? ` · ${assignment.part}` : ''}
            {assignment.instrument ? ` · ${assignment.instrument}` : ''}
          </p>
          {assignment.status === 'declined' && assignment.response_reason && (
            <p className="mt-0.5 text-xs italic text-burgundy-900">
              “{assignment.response_reason}”
            </p>
          )}
          {assignment.responded_at && (
            <p className="mt-0.5 text-xs text-warm-green-800/70">
              Responded {formatRespondedAt(assignment.responded_at)}
            </p>
          )}
        </div>
        <AssignmentStatusBadge status={assignment.status} />
      </div>

      <div className="mt-3">
        <AssignmentResponseControls
          assignmentId={assignment.id}
          eventId={assignment.events?.id ?? 0}
          status={assignment.status}
        />
      </div>
    </div>
  )
}

export default function MemberSchedulePage({ personalView = false }: { personalView?: boolean }) {
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const {
    data: assignments,
    isLoading,
    isError,
    isPaused,
  } = useMyAssignments(volunteerId, view === 'calendar' ? month : undefined)

  const scheduledEvents = useMemo(() => {
    const byId = new Map<number, CalendarEvent>()
    for (const assignment of assignments ?? []) {
      const event = assignment.events
      if (!event) continue
      const previous = byId.get(event.id)?.responseStatus
      // Keep outstanding responses visible when the member has multiple roles.
      if (!previous || previous === 'accepted' || assignment.status === 'pending') {
        byId.set(event.id, { ...event, responseStatus: assignment.status })
      }
    }
    return [...byId.values()]
  }, [assignments])

  const selectedAssignments = useAssignments(selectedEvent?.id ?? 0)

  if (session.status === 'loading') return null
  if (session.status === 'guest') return <p className="text-warm-green-800/70">Not signed in.</p>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!personalView && <h1 className="text-xl font-bold text-warm-green-950">My Schedule</h1>}
        <div className="ml-auto flex rounded-lg border border-warm-green-950/15 bg-white p-0.5 text-sm">
          {(['list', 'calendar'] as const).map((option) => (
            <button
              key={option}
              aria-pressed={view === option}
              onClick={() => {
                setView(option)
              }}
              className={`rounded-md min-h-11 px-3 font-medium capitalize ${
                view === option
                  ? 'bg-warm-green-600 text-white'
                  : 'text-warm-green-800 hover:bg-warm-green-cream'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-warm-green-800/70">Loading…</p>}

      {isPaused && !assignments && (
        <p role="status">No saved assignments for this view. Reconnect to load them.</p>
      )}
      {isError && (
        <p role="alert">
          {assignments
            ? 'Could not refresh assignments. Showing saved results.'
            : 'Could not load assignments.'}
        </p>
      )}

      {view === 'list' && assignments && (
        <>
          {assignments.length === 0 && (
            <p className="text-sm text-warm-green-800/70">No upcoming assignments.</p>
          )}
          <div className="space-y-2">
            {assignments.map((a) => (
              <ScheduleCard key={a.id} assignment={a} />
            ))}
          </div>
        </>
      )}

      {view === 'calendar' && (
        <>
          <CalendarGrid
            events={scheduledEvents}
            mobileAgenda
            visibleMonth={month}
            onMonthChange={setMonth}
            onSelectEvent={setSelectedEvent}
          />
          {assignments && scheduledEvents.length === 0 && (
            <p className="text-sm text-warm-green-800/70">No assignments this month.</p>
          )}
        </>
      )}

      {selectedEvent && (
        <EventScheduleReadout
          event={selectedEvent}
          selfVolunteerId={volunteerId}
          canRespond={selectedEvent.date >= localDateKey()}
          collapseTeam={personalView}
          isLoading={selectedAssignments.isLoading}
          isError={selectedAssignments.isError}
          entries={
            selectedAssignments.data?.map((a) => ({
              id: a.id,
              volunteerId: a.volunteer_id,
              volunteerName: a.volunteers.name,
              role: a.role,
              part: a.part,
              instrument: a.instrument,
              status: a.status,
              responseReason: a.response_reason,
              respondedAt: a.responded_at,
            })) ?? []
          }
          onClose={() => {
            setSelectedEvent(null)
          }}
        />
      )}
    </div>
  )
}
