import { useMemo, useState } from 'react'
import { useSession } from '@/features/auth/hooks'
import type { AssignmentStatus } from '../api'
import { useAssignments, useMyAssignments } from '../hooks'
import type { MyAssignment } from '../hooks'
import { formatRespondedAt } from '../time'
import { AssignmentResponseControls } from '../components/AssignmentResponseControls'
import { AssignmentStatusBadge } from '../components/AssignmentStatusBadge'
import { CalendarGrid, type CalendarEvent } from '../components/CalendarGrid'
import { EventScheduleReadout } from '../components/EventScheduleReadout'

interface MemberEventAssignment {
  id: number
  role: string
  part: string | null
  instrument: string | null
  status: AssignmentStatus
}

interface MemberCalendarEvent extends CalendarEvent {
  assignments: MemberEventAssignment[]
}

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

export default function MemberSchedulePage() {
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const { data: assignments = [], isLoading } = useMyAssignments(volunteerId)
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)

  const scheduledEvents = useMemo(() => {
    const byId = new Map<number, MemberCalendarEvent>()
    for (const assignment of assignments) {
      const event = assignment.events
      if (!event) continue
      let entry = byId.get(event.id)
      if (!entry) {
        entry = {
          id: event.id,
          date: event.date,
          name: event.name,
          time: event.time,
          assignments: [],
        }
        byId.set(event.id, entry)
      }
      entry.assignments.push({
        id: assignment.id,
        role: assignment.role,
        part: assignment.part,
        instrument: assignment.instrument,
        status: assignment.status,
      })
    }
    return [...byId.values()]
  }, [assignments])

  const selectedAssignments = useAssignments(selectedEvent?.id ?? 0)

  if (session.status === 'loading') return null
  if (session.status === 'guest') return <p className="text-warm-green-800/70">Not signed in.</p>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-warm-green-950">My Schedule</h1>
        <div className="flex rounded-lg border border-warm-green-950/15 bg-white p-0.5 text-sm">
          {(['list', 'calendar'] as const).map((option) => (
            <button
              key={option}
              onClick={() => {
                setView(option)
              }}
              className={`rounded-md px-3 py-1 font-medium capitalize ${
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

      {!isLoading && view === 'list' && (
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

      {!isLoading && view === 'calendar' && (
        <>
          {scheduledEvents.length === 0 && (
            <p className="text-sm text-warm-green-800/70">
              You have no scheduled events to show on the calendar.
            </p>
          )}
          <CalendarGrid
            events={scheduledEvents}
            onSelectEvent={setSelectedEvent}
            renderEventActions={(event) => (
              <div className="space-y-2">
                <p className="text-xs font-medium text-warm-green-950">{event.name}</p>
                {event.assignments.map((a) => (
                  <div key={a.id} className="space-y-1">
                    <p className="text-xs text-warm-green-800">
                      {a.role}
                      {a.part ? ` · ${a.part}` : ''}
                      {a.instrument ? ` · ${a.instrument}` : ''}
                    </p>
                    <AssignmentResponseControls
                      assignmentId={a.id}
                      eventId={event.id}
                      status={a.status}
                      compact
                    />
                  </div>
                ))}
              </div>
            )}
          />
        </>
      )}

      {selectedEvent && (
        <EventScheduleReadout
          event={selectedEvent}
          selfVolunteerId={volunteerId}
          canRespond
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
