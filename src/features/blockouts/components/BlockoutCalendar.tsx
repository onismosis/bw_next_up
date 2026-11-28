import { useState, type ReactNode } from 'react'
import { localDateKey } from '@/shared/date'
import type { Blockout, BlockoutWithVolunteer } from '../api'

type CalendarBlockout = Blockout & Partial<Pick<BlockoutWithVolunteer, 'volunteers'>>

const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function BlockoutCalendar({
  blockouts,
  actions,
  focusBlockout = null,
}: {
  blockouts: CalendarBlockout[]
  focusBlockout?: Blockout | null
  actions?: (blockout: Blockout) => ReactNode
}) {
  const [month, setMonth] = useState(() => new Date())
  const [selected, setSelected] = useState<string | null>(null)
  const [showPast, setShowPast] = useState(false)
  const today = localDateKey()
  const [lastFocused, setLastFocused] = useState<Blockout | null>(null)
  if (focusBlockout && focusBlockout !== lastFocused) {
    setLastFocused(focusBlockout)
    setMonth(new Date(`${focusBlockout.start_date}T00:00:00`))
    setSelected(focusBlockout.start_date)
    if (focusBlockout.end_date < today) setShowPast(true)
  }
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const first = new Date(year, monthIndex, 1)
  const last = new Date(year, monthIndex + 1, 0)
  const visible = blockouts.filter((blockout) => showPast || blockout.end_date >= today)
  const activeOn = (date: string) =>
    visible.filter((blockout) => blockout.start_date <= date && blockout.end_date >= date)

  const changeMonth = (offset: number) => {
    setMonth(new Date(year, monthIndex + offset, 1))
    setSelected(null)
  }

  const entries = selected
    ? activeOn(selected)
    : visible.filter(
        (blockout) =>
          blockout.start_date <= localDateKey(last) && blockout.end_date >= localDateKey(first),
      )

  return (
    <section className="space-y-3" aria-label="Blockout calendar">
      <label className="flex min-h-11 items-center gap-2 text-sm text-warm-green-950">
        <input
          type="checkbox"
          checked={showPast}
          onChange={(event) => {
            setShowPast(event.target.checked)
            setSelected(null)
          }}
        />
        Show past blockouts
      </label>
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          className="size-11 rounded-lg hover:bg-white"
          onClick={() => {
            changeMonth(-1)
          }}
        >
          ‹
        </button>
        <h2 className="font-semibold">
          {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </h2>
        <button
          type="button"
          aria-label="Next month"
          className="size-11 rounded-lg hover:bg-white"
          onClick={() => {
            changeMonth(1)
          }}
        >
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-warm-green-950/15">
        {dayLabels.map((label) => (
          <span key={label} className="bg-warm-green-cream py-2 text-center text-xs">
            {label}
          </span>
        ))}
        {Array.from({ length: first.getDay() }, (_, index) => (
          <span key={index} aria-hidden="true" className="bg-white" />
        ))}
        {Array.from({ length: last.getDate() }, (_, index) => {
          const day = index + 1
          const date = localDateKey(new Date(year, monthIndex, day))
          const entries = activeOn(date)
          const preview = entries
            .map((entry) => [entry.volunteers?.name, entry.reason].filter(Boolean).join(' · '))
            .filter(Boolean)
            .join('\n')
          return (
            <button
              type="button"
              key={date}
              aria-label={`${date}, ${String(entries.length)} ${entries.length === 1 ? 'blockout' : 'blockouts'}`}
              aria-pressed={selected === date}
              aria-current={date === today ? 'date' : undefined}
              title={preview || undefined}
              onClick={() => {
                setSelected(selected === date ? null : date)
              }}
              className={`flex min-h-12 flex-col items-center justify-center text-sm focus-visible:z-10 aria-pressed:inset-ring-2 aria-pressed:inset-ring-warm-green-950 ${entries.length === 0 ? 'bg-white' : entries.every((entry) => entry.end_date < today) ? 'bg-warm-green-600/15' : 'bg-cool-teal/25 text-cool-pine-950'}`}
            >
              {day}
              {entries.length > 0 && <span className="text-xs">{entries.length}</span>}
            </button>
          )
        })}
      </div>
      <p className="flex flex-wrap gap-3 text-xs text-warm-green-800">
        <span className="rounded bg-cool-teal/25 px-2 py-1">Current and upcoming</span>
        {showPast && <span className="rounded bg-warm-green-600/15 px-2 py-1">Expired</span>}
      </p>
      <h3 className="text-sm font-semibold">{selected ?? 'Blockouts this month'}</h3>
      <div className="space-y-2" aria-live="polite">
        {entries.length === 0 && (
          <p className="text-sm text-warm-green-800/70">No blockouts for this period.</p>
        )}
        {entries.map((entry) => (
          <article
            key={entry.id}
            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-warm-green-950/15 bg-white p-3"
          >
            <div className="min-w-0 wrap-anywhere">
              {entry.volunteers && <p className="font-medium">{entry.volunteers.name}</p>}
              <p className="text-sm">
                {entry.start_date}
                {entry.end_date !== entry.start_date ? ` → ${entry.end_date}` : ''}
              </p>
              {entry.reason && <p className="text-sm text-warm-green-800">{entry.reason}</p>}
            </div>
            {actions?.(entry)}
          </article>
        ))}
      </div>
    </section>
  )
}
