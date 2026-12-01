import { useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CircleCheck, CircleX, Clock } from 'lucide-react'
import type { AssignmentStatus } from '../api'

const responseIcons = {
  accepted: { Icon: CircleCheck, color: 'text-cool-pine-800', label: 'Accepted' },
  declined: { Icon: CircleX, color: 'text-burgundy-900', label: 'Declined' },
  pending: { Icon: Clock, color: 'text-accent-ochre', label: 'Pending' },
}

export interface CalendarEvent {
  id: number
  date: string
  name: string
  time: string | null
  responseStatus?: AssignmentStatus
}

interface Props<T extends CalendarEvent> {
  events: T[]
  mobileAgenda?: boolean
  visibleMonth?: Date
  onMonthChange?: (month: Date) => void
  onSelectDay?: (date: string, dayEvents: T[]) => void
  onSelectEvent: (event: T) => void
  onCreateEvent?: (date: string) => void
  /**
   * When provided, hovering or keyboard-focusing an event reveals the returned
   * node in a floating card. Used by the member calendar for accept/decline.
   */
  renderEventActions?: ((event: T) => ReactNode) | undefined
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
  mobileAgenda = false,
  visibleMonth,
  onMonthChange,
  onSelectDay,
  onSelectEvent,
  onCreateEvent,
  renderEventActions,
}: Props<T>) {
  const calendarId = useId()
  const today = new Date()
  const [internalMonth, setInternalMonth] = useState(today)
  const currentMonth = visibleMonth ?? internalMonth
  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [hovered, setHovered] = useState<{
    eventId: number
    top: number
    left: number
    width: number
  } | null>(null)
  const closeTimer = useRef<number | undefined>(undefined)

  const openActions = (event: T, el: HTMLElement) => {
    if (!renderEventActions || !window.matchMedia('(hover: hover) and (pointer: fine)').matches)
      return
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

  const monthPrefix = toDateString(year, month, 1).slice(0, 7)
  const monthEvents = events.filter((event) => event.date.startsWith(monthPrefix))
  const eventsByDate: Record<string, T[]> = {}
  for (const event of monthEvents) {
    ;(eventsByDate[event.date] ??= []).push(event)
  }

  const changeMonth = (offset: number) => {
    const next = new Date(year, month + offset, 1)
    setHovered(null)
    setSelectedDate(null)
    setInternalMonth(next)
    onMonthChange?.(next)
  }

  const monthLabel = new Date(year, month).toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  })
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          aria-label="Previous month"
          onClick={() => {
            changeMonth(-1)
          }}
          className="size-11 rounded hover:bg-warm-green-600/10"
        >
          ‹
        </button>
        <h2 className="text-lg font-semibold text-warm-green-950">{monthLabel}</h2>
        <button
          aria-label="Next month"
          onClick={() => {
            changeMonth(1)
          }}
          className="size-11 rounded hover:bg-warm-green-600/10"
        >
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
          <div
            key={`empty-${String(i)}`}
            className={mobileAgenda ? 'bg-white min-h-12 sm:min-h-20' : 'bg-white min-h-20'}
          />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1
          const dateStr = toDateString(year, month, day)
          const dayEvents = eventsByDate[dateStr] ?? []
          const responseEvents = dayEvents.filter(
            (event): event is T & { responseStatus: AssignmentStatus } =>
              event.responseStatus !== undefined,
          )
          const responsesId = responseEvents.length ? `${calendarId}-${dateStr}` : undefined

          return (
            <div
              key={dateStr}
              className={`group relative min-w-0 bg-white ${mobileAgenda ? 'min-h-12 sm:min-h-20 sm:p-1' : 'min-h-20 p-1'} ${onSelectDay ? 'cursor-pointer hover:bg-warm-green-cream' : ''}`}
              onClick={() => {
                onSelectDay?.(dateStr, dayEvents)
              }}
            >
              {mobileAgenda && (
                <button
                  type="button"
                  className="flex min-h-12 w-full flex-col items-center justify-center text-sm aria-pressed:bg-warm-green-600/20 sm:hidden"
                  aria-label={`${dateStr}, ${String(dayEvents.length)} ${dayEvents.length === 1 ? 'event' : 'events'}`}
                  aria-describedby={responsesId}
                  aria-pressed={dateStr === selectedDate}
                  onClick={() => {
                    setSelectedDate(dateStr === selectedDate ? null : dateStr)
                  }}
                >
                  {day}
                  {dayEvents.length > 0 && (
                    <span className="text-xs font-semibold text-cool-pine-800">
                      {dayEvents.length}
                    </span>
                  )}
                </button>
              )}
              <div
                className={`items-center justify-between ${mobileAgenda ? 'hidden sm:flex' : 'flex'}`}
              >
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
              {responsesId && (
                <div className="flex flex-wrap justify-center gap-0.5 px-0.5 pb-1 sm:justify-start sm:px-0">
                  <span id={responsesId} className="sr-only">
                    {responseEvents
                      .map(
                        (event) => `${event.name}: ${responseIcons[event.responseStatus].label}.`,
                      )
                      .join(' ')}
                  </span>
                  {responseEvents.map((event) => {
                    const { Icon, color, label } = responseIcons[event.responseStatus]
                    return (
                      <span key={event.id} title={`${event.name}: ${label}`}>
                        <Icon aria-hidden="true" className={`size-3.5 ${color}`} />
                      </span>
                    )
                  })}
                </div>
              )}
              {dayEvents.map((e) => (
                <div
                  key={e.id}
                  className={mobileAgenda ? 'relative hidden sm:block' : 'relative'}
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
                      setHovered(null)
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

      {mobileAgenda && (
        <section className="space-y-2 sm:hidden" aria-label="Calendar agenda">
          <h3 className="text-sm font-semibold">{selectedDate ?? 'Events this month'}</h3>
          {(selectedDate ? (eventsByDate[selectedDate] ?? []) : monthEvents).map((event) => (
            <button
              key={event.id}
              type="button"
              onClick={() => {
                onSelectEvent(event)
              }}
              className="block min-h-11 w-full wrap-anywhere rounded-lg border border-warm-green-950/15 bg-white px-3 py-2 text-left"
            >
              <span className="block font-medium">{event.name}</span>
              <span className="block text-sm text-warm-green-800">
                {event.date}
                {event.time ? ` · ${event.time}` : ''}
              </span>
            </button>
          ))}
          {selectedDate && !eventsByDate[selectedDate]?.length && (
            <p className="text-sm">No events on this date.</p>
          )}
        </section>
      )}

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
