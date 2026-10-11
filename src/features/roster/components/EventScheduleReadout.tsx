import type { AssignmentStatus } from '../api'
import { AssignmentStatusBadge } from './AssignmentStatusBadge'
import type { CalendarEvent } from './CalendarGrid'

export interface ScheduleEntry {
  id: number
  role: string
  part: string | null
  instrument: string | null
  status: AssignmentStatus
}

export function EventScheduleReadout({
  event,
  entries,
  onClose,
}: {
  event: CalendarEvent
  entries: ScheduleEntry[]
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-3"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-semibold text-warm-green-950">{event.name}</h2>
            <p className="text-sm text-warm-green-800/70">
              {event.date}
              {event.time ? ` · ${event.time}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="text-warm-green-800/50 hover:text-warm-green-800">
            ✕
          </button>
        </div>
        <div className="space-y-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between rounded-lg border border-warm-green-950/10 bg-warm-green-cream px-3 py-2"
            >
              <p className="text-sm text-warm-green-800">
                {entry.role}
                {entry.part ? ` · ${entry.part}` : ''}
                {entry.instrument ? ` · ${entry.instrument}` : ''}
              </p>
              <AssignmentStatusBadge status={entry.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
