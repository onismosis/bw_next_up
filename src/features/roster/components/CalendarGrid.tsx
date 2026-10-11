import { useState } from 'react'

export interface CalendarEvent {
  id: number
  date: string
  name: string
  time: string | null
}

interface Props<T extends CalendarEvent> {
  events: T[]
  onSelectDay?: (date: string, dayEvents: T[]) => void
  onSelectEvent: (event: T) => void
  onCreateEvent?: (date: string) => void
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay()
}

function toDateString(year: number, month: number, day: number) {
  return `${String(year)}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function CalendarGrid<T extends CalendarEvent>({
  events,
  onSelectDay,
  onSelectEvent,
  onCreateEvent,
}: Props<T>) {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())

  const daysInMonth = getDaysInMonth(year, month)
  const firstDay = getFirstDayOfMonth(year, month)

  const eventsByDate: Record<string, T[]> = {}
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
          const dateStr = toDateString(year, month, day)
          const dayEvents = eventsByDate[dateStr] ?? []

          return (
            <div
              key={dateStr}
              className={`group relative min-h-[80px] bg-white p-1 ${onSelectDay ? 'cursor-pointer hover:bg-warm-green-cream' : ''}`}
              onClick={() => {
                onSelectDay?.(dateStr, dayEvents)
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-warm-green-800">{day}</span>
                {onCreateEvent && (
                  <button
                    type="button"
                    aria-label={`Add event on ${dateStr}`}
                    className="-m-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xl leading-none text-warm-green-800/60 transition-colors hover:bg-warm-green-600/15 hover:text-warm-green-800 focus:bg-warm-green-600/15 focus:text-warm-green-800"
                    onClick={(clickEvent) => {
                      clickEvent.stopPropagation()
                      onCreateEvent(dateStr)
                    }}
                  >
                    +
                  </button>
                )}
              </div>
              {dayEvents.map((e) => (
                <button
                  type="button"
                  key={e.id}
                  className="mt-1 block w-full rounded bg-warm-green-600/15 px-1 py-0.5 text-left text-xs text-warm-green-800 hover:bg-warm-green-600/25"
                  onClick={(clickEvent) => {
                    clickEvent.stopPropagation()
                    onSelectEvent(e)
                  }}
                >
                  <span className="block truncate">{e.name}</span>
                  {e.time && (
                    <span className="block text-[10px] text-warm-green-800/70">{e.time}</span>
                  )}
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
