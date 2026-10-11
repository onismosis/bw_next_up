import { useMemo, useState } from 'react'
import { useSession } from '@/features/auth/hooks'
import type { AssignmentStatus } from '../api'
import { useAssignments, useMyAssignments, useRespondToAssignment } from '../hooks'
import type { MyAssignment } from '../hooks'
import { AssignmentStatusBadge } from '../components/AssignmentStatusBadge'
import { CalendarGrid, type CalendarEvent } from '../components/CalendarGrid'
import { EventScheduleReadout } from '../components/EventScheduleReadout'

function ScheduleCard({ assignment }: { assignment: MyAssignment }) {
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const respond = useRespondToAssignment(assignment.events?.id ?? 0)

  const respondWith = (status: AssignmentStatus, withReason?: string) => {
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
        </div>
        <AssignmentStatusBadge status={assignment.status} />
      </div>

      {assignment.status === 'pending' && (
        <div className="mt-3 space-y-2">
          <div className="flex gap-2">
            <button
              onClick={() => {
                respondWith('accepted')
              }}
              disabled={respond.isPending}
              className="rounded-lg bg-cool-pine-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-cool-pine-950 disabled:opacity-50"
            >
              Accept
            </button>
            <button
              onClick={() => {
                setDeclining(true)
              }}
              disabled={respond.isPending}
              className="rounded-lg border border-burgundy-900/30 px-3 py-1.5 text-sm font-medium text-burgundy-900 hover:bg-burgundy-900/10 disabled:opacity-50"
            >
              Decline
            </button>
          </div>
          {declining && (
            <div className="space-y-2">
              <textarea
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                }}
                rows={2}
                placeholder="Reason for declining (optional)"
                aria-label="Reason for declining"
                className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setDeclining(false)
                    setReason('')
                  }}
                  className="rounded-lg border border-warm-green-950/15 px-3 py-1.5 text-sm text-warm-green-800 hover:bg-warm-green-cream"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    respondWith('declined', reason.trim() || undefined)
                  }}
                  disabled={respond.isPending}
                  className="rounded-lg bg-burgundy-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-burgundy-maroon disabled:opacity-50"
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

export default function MemberSchedulePage() {
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const { data: assignments = [], isLoading } = useMyAssignments(volunteerId)
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)

  const scheduledEvents = useMemo(() => {
    const byId = new Map<number, CalendarEvent>()
    for (const assignment of assignments) {
      const event = assignment.events
      if (!event) continue
      if (!byId.has(event.id)) {
        byId.set(event.id, { id: event.id, date: event.date, name: event.name, time: event.time })
      }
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
          <CalendarGrid events={scheduledEvents} onSelectEvent={setSelectedEvent} />
        </>
      )}

      {selectedEvent && (
        <EventScheduleReadout
          event={selectedEvent}
          selfVolunteerId={volunteerId}
          entries={
            selectedAssignments.data?.map((a) => ({
              id: a.id,
              volunteerId: a.volunteer_id,
              volunteerName: a.volunteers.name,
              role: a.role,
              part: a.part,
              instrument: a.instrument,
              status: a.status,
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
