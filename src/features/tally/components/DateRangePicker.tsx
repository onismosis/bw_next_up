interface Props {
  startDate: string
  endDate: string
  onChange: (start: string, end: string) => void
}

export function DateRangePicker({ startDate, endDate, onChange }: Props) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="date"
        value={startDate}
        onChange={(e) => {
          onChange(e.target.value, endDate)
        }}
        className="rounded-md border border-slate-200 px-3 py-1.5 text-sm"
      />
      <span className="text-slate-400">→</span>
      <input
        type="date"
        value={endDate}
        onChange={(e) => {
          onChange(startDate, e.target.value)
        }}
        className="rounded-md border border-slate-200 px-3 py-1.5 text-sm"
      />
    </div>
  )
}
