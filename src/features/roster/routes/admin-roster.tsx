import { localDateKey } from '@/shared/date'
import { useMemo, useState } from 'react'
import { AdminView } from '@/app/layouts/AdminView'
import { useSession } from '@/features/auth/hooks'
import { useVolunteers } from '@/features/members/hooks'
import { BlockoutsDialog } from '@/features/blockouts/components/BlockoutsDialog'
import { useAssignments, useVolunteerSchedule } from '../hooks'
import { AssignmentHoverCard, type HoverAssignment } from '../components/AssignmentHoverCard'
import { CalendarView } from '../components/CalendarView'
import { CalendarGrid, type CalendarEvent } from '../components/CalendarGrid'
import { EventScheduleReadout } from '../components/EventScheduleReadout'
import MemberSchedulePage from './member-schedule'

interface MemberCalendarEvent extends CalendarEvent {
  assignments: HoverAssignment[]
}

export default function AdminRosterPage() {
  return (
    <AdminView
      title="Schedule"
      mine={<MemberSchedulePage personalView />}
      team={<TeamSchedule />}
    />
  )
}

function TeamSchedule() {
  const session = useSession()
  const adminId = session.status === 'authenticated' ? session.volunteerId : 0
  const { data: volunteers = [] } = useVolunteers()

  const [memberView, setMemberView] = useState(false)
  const [targetId, setTargetId] = useState<number | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const [managingBlockouts, setManagingBlockouts] = useState(false)

  const viewingId = targetId ?? adminId
  const { data: schedule = [] } = useVolunteerSchedule(memberView ? viewingId : 0)
  // Responding from the roster is limited to the admin's own schedule.
  const canRespond = memberView && viewingId === adminId

  const scheduledEvents = useMemo(() => {
    const byId = new Map<number, MemberCalendarEvent>()
    for (const assignment of schedule) {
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
  }, [schedule])

  const selectedAssignments = useAssignments(selectedEvent?.id ?? 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          onClick={() => {
            setManagingBlockouts(true)
          }}
          className="min-h-11 rounded-lg border border-warm-green-950/15 px-3 text-sm font-medium text-warm-green-800 hover:bg-warm-green-cream"
        >
          Block out dates
        </button>
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-warm-green-800">
          <input
            type="checkbox"
            checked={memberView}
            onChange={(e) => {
              setMemberView(e.target.checked)
            }}
          />
          Member view
        </label>
      </div>

      {memberView ? (
        <div className="space-y-3">
          <p className="text-sm text-warm-green-800/70">
            Showing only the days this member is scheduled.{' '}
            {canRespond ? 'You can respond to your own assignments here.' : 'Read-only preview.'}
          </p>
          <select
            aria-label="View member schedule"
            value={viewingId}
            onChange={(e) => {
              setTargetId(Number(e.target.value))
            }}
            className="rounded-lg border border-warm-green-950/15 bg-white px-3 py-2 text-sm"
          >
            {volunteers.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id === adminId ? `${v.name} (you)` : v.name}
              </option>
            ))}
          </select>

          {scheduledEvents.length === 0 && (
            <p className="text-sm text-warm-green-800/70">No scheduled events for this member.</p>
          )}

          <CalendarGrid
            events={scheduledEvents}
            mobileAgenda
            onSelectEvent={setSelectedEvent}
            renderEventActions={
              canRespond
                ? (event) =>
                    event.date >= localDateKey() && (
                      <AssignmentHoverCard
                        eventName={event.name}
                        eventId={event.id}
                        assignments={event.assignments}
                      />
                    )
                : undefined
            }
          />
        </div>
      ) : (
        <CalendarView />
      )}

      {selectedEvent && (
        <EventScheduleReadout
          event={selectedEvent}
          selfVolunteerId={viewingId}
          canRespond={canRespond && selectedEvent.date >= localDateKey()}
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
      {managingBlockouts && (
        <BlockoutsDialog
          volunteerId={adminId}
          onClose={() => {
            setManagingBlockouts(false)
          }}
        />
      )}
    </div>
  )
}
