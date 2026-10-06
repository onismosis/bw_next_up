import { useEffect, useState } from 'react'
import type { Event } from '../api'
import { useEvents, useCreateEvent } from '../hooks'
import { EventDetailPanel } from './EventDetailPanel'

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay()
}

export function CalendarView() {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [creatingForDate, setCreatingForDate] = useState<string | null>(null)

  const { data: events = [] } = useEvents()
  const createEvent = useCreateEvent()

  const daysInMonth = getDaysInMonth(year, month)
  const firstDay = getFirstDayOfMonth(year, month)

  const eventsByDate: Record<string, Event[]> = {}
  for (const event of events) {
    ;(eventsByDate[event.date] ??= []).push(event)
  }

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11)
      setYear(year - 1)
    } else setMonth(month - 1)
  }
  const nextMonth = () => {
    if (month === 11) {
      setMonth(0)
      setYear(year + 1)
    } else setMonth(month + 1)
  }

  const monthLabel = new Date(year, month).toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  })
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={prevMonth} className="rounded p-1 hover:bg-warm-green-600/10">
          ‹
        </button>
        <h2 className="text-lg font-semibold text-warm-green-950">{monthLabel}</h2>
        <button onClick={nextMonth} className="rounded p-1 hover:bg-warm-green-600/10">
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-px bg-warm-green-600/20 rounded-lg overflow-hidden">
        {dayLabels.map((d) => (
          <div
            key={d}
            className="bg-warm-green-cream py-2 text-center text-xs font-medium text-warm-green-800/70"
          >
            {d}
          </div>
        ))}

        {Array.from({ length: firstDay }, (_, i) => (
          <div key={`empty-${String(i)}`} className="bg-white min-h-[80px]" />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1
          const dateStr = `${String(year)}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const dayEvents = eventsByDate[dateStr] ?? []

          return (
            <div
              key={dateStr}
              className="min-h-[80px] bg-white p-1 cursor-pointer hover:bg-warm-green-cream"
              onClick={() => {
                if (dayEvents.length > 0) {
                  setSelectedEvent(dayEvents[0] ?? null)
                } else {
                  setCreatingForDate(dateStr)
                }
              }}
            >
              <span className="text-sm text-warm-green-800">{day}</span>
              {dayEvents.map((e) => (
                <button
                  type="button"
                  key={e.id}
                  className="mt-1 block w-full rounded bg-warm-green-600/15 px-1 py-0.5 text-left text-xs text-warm-green-800 truncate"
                  onClick={(clickEvent) => {
                    clickEvent.stopPropagation()
                    setSelectedEvent(e)
                  }}
                >
                  {e.name}
                </button>
              ))}
            </div>
          )
        })}
      </div>

      {creatingForDate && (
        <CreateEventDialog
          date={creatingForDate}
          onClose={() => {
            setCreatingForDate(null)
          }}
          onCreate={(name) => {
            createEvent.mutate(
              { date: creatingForDate, name },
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

      {selectedEvent && (
        <EventDetailPanel
          event={selectedEvent}
          onClose={() => {
            setSelectedEvent(null)
          }}
        />
      )}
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
  onCreate: (name: string) => void
}) {
  const [name, setName] = useState('')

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
        <h2 className="text-lg font-semibold">New Event — {date}</h2>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
          }}
          placeholder="Event name"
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
              if (name.trim()) onCreate(name.trim())
            }}
            className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  )
}
