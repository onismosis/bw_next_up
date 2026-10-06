import { useState } from 'react'
import { DateRangePicker } from '../components/DateRangePicker'
import { TallyTable } from '../components/TallyTable'
import { useTally } from '../hooks'
import { getDateRangeError } from '../dateRange'

function getMonthBounds() {
  const now = new Date()
  const start = `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const end = `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return { start, end }
}

export default function AdminTallyPage() {
  const defaults = getMonthBounds()
  const [startDate, setStartDate] = useState(defaults.start)
  const [endDate, setEndDate] = useState(defaults.end)

  const rangeError = getDateRangeError(startDate, endDate)
  const { data: rows = [], isLoading, error } = useTally(startDate, endDate)

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-warm-green-950">Scheduling Tally</h1>

      <DateRangePicker
        startDate={startDate}
        endDate={endDate}
        onChange={(s, e) => {
          setStartDate(s)
          setEndDate(e)
        }}
      />

      {rangeError && (
        <p role="alert" className="text-burgundy-900">
          {rangeError}
        </p>
      )}
      {!rangeError && isLoading && <p className="text-warm-green-800/70">Loading…</p>}
      {!rangeError && error && <p className="text-burgundy-900">Failed to load tally.</p>}
      {!rangeError && !isLoading && <TallyTable rows={rows} />}
    </div>
  )
}
