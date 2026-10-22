import { useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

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
  /**
   * When provided, hovering or keyboard-focusing an event reveals the returned
   * node in a floating card. Used by the member calendar for accept/decline.
   */
  renderEventActions?: (event: T) => ReactNode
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
  renderEventActions,
}: Props<T>) {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [hovered, setHovered] = useState<{
    eventId: number
    top: number
    left: number
    width: number
  } | null>(null)
  const closeTimer = useRef<number | undefined>(undefined)

  const openActions = (event: T, el: HTMLElement) => {
    if (!renderEventActions) return
    window.clearTimeout(closeTimer.current)
    const rect = el.getBoundingClientRect()
    const width = Math.min(260, window.innerWidth - 16)
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
    setHovered({ eventId: event.id, top: rect.bottom + 4, left, width })
  }

  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      setHovered(null)
    }, 140)
  }

  const cancelClose = () => {
    window.clearTimeout(closeTimer.current)
  }

  const hoveredEvent = hovered ? events.find((event) => event.id === hovered.eventId) : undefined
  // Resolve before the portal so a card may opt out per event (e.g. no own
  // assignment on that event) without leaving an empty floating box.
  const hoveredActions =
    renderEventActions && hoveredEvent ? renderEventActions(hoveredEvent) : null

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
                <div
                  key={e.id}
                  className="relative"
                  onMouseEnter={(hoverEvent) => {
                    openActions(e, hoverEvent.currentTarget)
                  }}
                  onMouseLeave={scheduleClose}
                  onFocus={(focusEvent) => {
                    openActions(e, focusEvent.currentTarget)
                  }}
                  onBlur={scheduleClose}
                >
                  <button
                    type="button"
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
                </div>
              ))}
            </div>
          )
        })}
      </div>

      {hoveredActions &&
        hovered &&
        createPortal(
          <div
            className="fixed z-50 rounded-xl border border-warm-green-950/15 bg-white p-3 shadow-xl"
            style={{ top: hovered.top, left: hovered.left, width: hovered.width }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            onFocus={cancelClose}
            onBlur={scheduleClose}
          >
            {hoveredActions}
          </div>,
          document.body,
        )}
    </div>
  )
}
