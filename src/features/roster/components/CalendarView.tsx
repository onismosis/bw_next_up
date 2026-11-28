import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSession } from '@/features/auth/hooks'
import type { Event } from '../api'
import { useEvents, useCreateEvent, useMyAssignments } from '../hooks'
import { formatEventTime } from '../time'
import { AssignmentHoverCard, type HoverAssignment } from './AssignmentHoverCard'
import { CalendarGrid } from './CalendarGrid'
import { EventDetailPanel } from './EventDetailPanel'

type CalendarEventWithMine = Event & { assignments: HoverAssignment[] }

export function CalendarView() {
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [creatingForDate, setCreatingForDate] = useState<string | null>(null)
  const [dayEvents, setDayEvents] = useState<{ date: string; events: Event[] } | null>(null)

  const { data: events = [] } = useEvents()
  const createEvent = useCreateEvent()

  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const { data: myAssignments = [] } = useMyAssignments(volunteerId)

  // Admins are volunteers too: attach their own assignment(s) to each event so
  // the calendar can offer accept/decline for the events they serve.
  const eventsWithMine = useMemo<CalendarEventWithMine[]>(() => {
    const byEvent = new Map<number, HoverAssignment[]>()
    for (const assignment of myAssignments) {
      const event = assignment.events
      if (!event) continue
      const entries = byEvent.get(event.id) ?? []
      entries.push({
        id: assignment.id,
        role: assignment.role,
        part: assignment.part,
        instrument: assignment.instrument,
        status: assignment.status,
      })
      byEvent.set(event.id, entries)
    }
    return events.map((event) => ({ ...event, assignments: byEvent.get(event.id) ?? [] }))
  }, [events, myAssignments])

  return (
    <div className="space-y-4">
      <CalendarGrid
        events={eventsWithMine}
        onSelectDay={(date, eventsOnDay) => {
          if (eventsOnDay.length === 1 && eventsOnDay[0]) {
            setSelectedEvent(eventsOnDay[0])
          } else if (eventsOnDay.length > 1) {
            setDayEvents({ date, events: eventsOnDay })
          } else {
            setCreatingForDate(date)
          }
        }}
        onSelectEvent={setSelectedEvent}
        onCreateEvent={setCreatingForDate}
        renderEventActions={(event) =>
          event.assignments.length === 0 ? null : (
            <AssignmentHoverCard
              eventName={event.name}
              eventId={event.id}
              assignments={event.assignments}
            />
          )
        }
      />

      {creatingForDate && (
        <CreateEventDialog
          date={creatingForDate}
          onClose={() => {
            setCreatingForDate(null)
          }}
          onCreate={(name, time) => {
            createEvent.mutate(
              { date: creatingForDate, name, time: time || null },
              {
                onSuccess: (evt) => {
                  setCreatingForDate(null)
                  setSelectedEvent(evt)
                },
              },
            )
          }}
        />
      )}

      {dayEvents && (
        <DayEventsDialog
          date={dayEvents.date}
          events={dayEvents.events}
          onClose={() => {
            setDayEvents(null)
          }}
          onSelect={(evt) => {
            setDayEvents(null)
            setSelectedEvent(evt)
          }}
          onCreate={() => {
            const date = dayEvents.date
            setDayEvents(null)
            setCreatingForDate(date)
          }}
        />
      )}

      {selectedEvent && (
        <EventDetailPanel
          event={selectedEvent}
          selfVolunteerId={volunteerId}
          onClose={() => {
            setSelectedEvent(null)
          }}
        />
      )}
    </div>
  )
}

function DialogShell({ children, onClose }: { children: ReactNode; onClose: () => void }) {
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
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4"
      >
        {children}
      </div>
    </div>
  )
}

function CreateEventDialog({
  date,
  onClose,
  onCreate,
}: {
  date: string
  onClose: () => void
  onCreate: (name: string, time: string) => void
}) {
  const [name, setName] = useState('')
  const [time, setTime] = useState('')

  return (
    <DialogShell onClose={onClose}>
      <h2 className="text-lg font-semibold">New Event — {date}</h2>
      <input
        value={name}
        onChange={(e) => {
          setName(e.target.value)
        }}
        placeholder="Event name"
        aria-label="Event name"
        className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
      />
      <input
        value={time}
        onChange={(e) => {
          setTime(e.target.value)
        }}
        onBlur={() => {
          setTime(formatEventTime(time))
        }}
        placeholder="Time (optional) e.g. 9:00 am"
        aria-label="Event time"
        inputMode="text"
        className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
      />
      <div className="flex justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm text-warm-green-800 hover:bg-warm-green-cream"
        >
          Cancel
        </button>
        <button
          onClick={() => {
            if (name.trim()) onCreate(name.trim(), formatEventTime(time))
          }}
          className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800"
        >
          Create
        </button>
      </div>
    </DialogShell>
  )
}

function DayEventsDialog({
  date,
  events,
  onClose,
  onSelect,
  onCreate,
}: {
  date: string
  events: Event[]
  onClose: () => void
  onSelect: (event: Event) => void
  onCreate: () => void
}) {
  return (
    <DialogShell onClose={onClose}>
      <h2 className="text-lg font-semibold">Events — {date}</h2>
      <div className="space-y-2">
        {events.map((e) => (
          <button
            key={e.id}
            onClick={() => {
              onSelect(e)
            }}
            className="flex w-full items-center justify-between rounded-lg border border-warm-green-950/15 px-3 py-2 text-left text-sm hover:bg-warm-green-cream"
          >
            <span className="font-medium text-warm-green-950">{e.name}</span>
            {e.time && <span className="text-xs text-warm-green-800/70">{e.time}</span>}
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm text-warm-green-800 hover:bg-warm-green-cream"
        >
          Close
        </button>
        <button
          onClick={onCreate}
          className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800"
        >
          + Add event
        </button>
      </div>
    </DialogShell>
  )
}
